// Partie sur plusieurs PC du même réseau. L'hôte ouvre un petit serveur : il donne les fichiers du jeu aux navigateurs, et relie chaque ami à la page de l'hôte.
// Ici on ne fait que transporter des textes, en nombre et en taille limités. C'est la page (prototype/js/net.js) qui contrôle ce qu'ils disent.
const http = require('node:http'), os = require('node:os'), path = require('node:path'), { WebSocket, WebSocketServer } = require('ws');

const PORT = 8800, LIMITES = {
  amis: 8, parAdresse: 4,         // amis à la fois, en tout et par PC
  prises: 64, prisesParAdresse: 16, // connexions ouvertes, fichiers du jeu compris
  arrivees: 6, uneToutesLes: 2000, // un PC qui entre et sort en boucle attend son tour (ms)
  message: 1024,                  // octets d'un message d'ami (ses touches, son pseudo)
  parSeconde: 100, reserve: 200,  // messages d'un ami
  retard: 64 * 1024,              // retard d'un ami au-delà duquel on saute des images de la partie
  coupe: 8 * 1024 * 1024,         // retard au-delà duquel on le déconnecte
  battement: 2500,                // un ami muet pendant trois battements est parti (PC en veille, Wi-Fi perdu) ; il apprend au même rythme que l'hôte est là
  hote: 4 * 1024 * 1024,          // octets d'un message de l'hôte
};
const VIRTUEL = /hamachi|zerotier|tailscale|radmin|virtualbox|vmware|vethernet|wsl|docker|vpn|wireguard|bluetooth|^(tun|tap|br-|veth)/i;
/** Adresses de ce PC, celle de la box en premier. */
function adresses(cartes = os.networkInterfaces()) {
  const l = Object.entries(cartes).flatMap(([nom, l]) => l.filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => ({ ip: i.address, rang: (VIRTUEL.test(nom) ? 4 : 0) + (i.address.startsWith('192.168.') ? 0 : i.address.startsWith('10.') ? 1 : 2) })));
  return [...new Set(l.sort((a, b) => a.rang - b.rang).map(i => i.ip))];
}
/** « 192.168.1.12:8800 », avec ou sans http:// et le reste d'une adresse de navigateur ; null si ce n'en est pas une. */
function lireAdresse(t) {
  if (typeof t !== 'string') return null; const m = /^\s*(?:http:\/\/)?([a-z0-9_-]+(?:\.[a-z0-9_-]+)*)(?::(\d{1,5}))?(?:\/\S*)?\s*$/i.exec(t.slice(0, 300)), port = m && +(m[2] || PORT);
  return m && port > 0 && port < 65536 ? { hote: m[1], port } : null;
}
// Une adresse en chiffres ou un nom du réseau local. Un nom de domaine d'internet qui mènerait ici serait un piège (« DNS rebinding ») : refusé.
const HOTE = /^(\d{1,3}(\.\d{1,3}){3}|[a-z0-9_-]+(\.local)?)(:\d{1,5})?$/i;
const hoteOk = r => HOTE.test(r.headers.host || '');
// Une page ouverte ailleurs ne peut pas entrer dans la partie. L'application, elle, n'annonce pas d'origine.
const origineOk = r => r.headers.origin === undefined || r.headers.origin === 'http://' + r.headers.host;
const entetes = hote => ({ 'content-security-policy': `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src ws://${hote}; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' });

/** fichier(chemin) : contenu d'un fichier du jeu, ou null ; recu(type, id, texte) : ce qui arrive, pour la page. */
function creerSalon({ fichier, types, recu, log = () => {}, limites = {}, port = PORT }) {
  const L = { ...LIMITES, ...limites }, amis = new Map(); let srv = null, wss = null, battement = null, suivant = 1, lien = null;
  const lus = new Map(), retires = new Set(), venues = new Map(), prises = new Map();   // fichiers du jeu ; par adresse : retirés par l'hôte, arrivées récentes, connexions

  async function repondre(req, res) {
    if (!hoteOk(req)) { res.writeHead(403); return res.end(); } if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let u, f; try { u = new URL(req.url, 'http://x'); f = decodeURIComponent(u.pathname).slice(1); } catch { res.writeHead(400); return res.end(); }
    // « ?salon » dit à la page qu'elle vient d'un hôte : elle rejoint aussitôt sa partie.
    if (!f && u.search !== '?salon') { res.writeHead(302, { location: '/?salon', 'cache-control': 'no-store' }); return res.end(); }
    // Lu une seule fois : mille demandes ne coûtent pas mille copies en mémoire.
    f = f || 'index.html'; let b = lus.get(f); if (!b) { b = await fichier(f); if (!b) { res.writeHead(404); return res.end(); } lus.set(f, b); }
    res.writeHead(200, { connection: 'close', ...entetes(req.headers.host), 'content-type': types[path.extname(f)] || 'text/plain; charset=utf-8', 'content-length': b.length }); res.end(req.method === 'HEAD' ? undefined : b);
  }
  /** Une adresse a droit à quelques arrivées d'affilée, puis à une de temps en temps. */
  function sonTour(ip) {
    const t = Date.now(), v = venues.get(ip) || { reste: L.arrivees, t }; v.reste = Math.min(L.arrivees, v.reste + (t - v.t) / L.uneToutesLes); v.t = t;
    if (venues.size > 500) venues.clear(); venues.set(ip, v); if (v.reste < 1) return false; v.reste--; return true;
  }
  function accueillir(ws, req) {
    ws.on('error', () => {});   // trame invalide : ws ferme la connexion, la partie continue
    const ip = req.socket.remoteAddress; if (amis.size >= L.amis || [...amis.values()].filter(a => a.ip === ip).length >= L.parAdresse) return ws.close(1013);
    const id = suivant++; let reste = L.reserve, avant = Date.now(); amis.set(id, ws); ws.ip = ip; ws.prise = req.socket; ws.muet = 0; ws.on('pong', () => { ws.muet = 0; });
    ws.on('message', (d, binaire) => {
      const t = Date.now(); reste = Math.min(L.reserve, reste + (t - avant) / 1000 * L.parSeconde) - 1; avant = t; if (reste < 0 || binaire) return ws.terminate();
      if (amis.get(id) === ws) recu('message', id, String(d));
    });
    ws.on('close', () => { if (amis.get(id) === ws) { amis.delete(id); recu('part', id); } }); recu('arrive', id); log('salon : un ami arrive');
  }

  function quitter() {
    if (lien) { const l = lien; lien = null; l.terminate(); }
    if (srv) { clearInterval(battement); for (const ws of amis.values()) { ws.close(1001); setTimeout(() => ws.terminate(), 1000).unref(); } amis.clear(); wss.close(); srv.close(); srv.closeAllConnections(); srv = wss = null; lus.clear(); retires.clear(); venues.clear(); prises.clear(); log('salon : fermé'); }
  }
  /** Ouvre la partie aux autres PC : { adresses } ou { erreur }. */
  async function heberger() {
    quitter(); const s = http.createServer((q, r) => { repondre(q, r).catch(() => { r.destroy(); }); }); s.headersTimeout = 10000; s.requestTimeout = 15000; s.timeout = 15000; s.maxConnections = L.prises; s.maxRequestsPerSocket = 1;
    s.on('connection', c => {
      const ip = c.remoteAddress, n = (prises.get(ip) || 0) + 1; if (n > L.prisesParAdresse) return c.destroy(); prises.set(ip, n); c.on('close', () => { const n = prises.get(ip) - 1; if (n > 0) prises.set(ip, n); else prises.delete(ip); });
      // Lire un fichier du jeu goutte à goutte ne garde pas une place : une minute au plus. Un ami entré dans la partie n'est pas concerné.
      setTimeout(() => { if (![...amis.values()].some(a => a.prise === c)) c.destroy(); }, 60000).unref();
    });
    let p = port; const ouvert = await new Promise(ok => {
      s.on('error', e => { if (e.code === 'EADDRINUSE' && p < port + 9) s.listen(++p, '0.0.0.0'); else { log('salon : ' + e.message); ok(false); } }); s.on('listening', () => ok(true)); s.listen(p, '0.0.0.0');
    });
    if (!ouvert) return { erreur: 'Impossible d’ouvrir la partie sur ce PC. Redémarrez-le, puis réessayez.' };
    srv = s; p = s.address().port; wss = new WebSocketServer({ server: s, path: '/salon', maxPayload: L.message, perMessageDeflate: false, verifyClient: ({ req }) => hoteOk(req) && origineOk(req) && !retires.has(req.socket.remoteAddress) && sonTour(req.socket.remoteAddress) }); wss.on('error', () => {}); wss.on('connection', accueillir);
    battement = setInterval(() => { for (const ws of amis.values()) if (ws.muet++ < 3) { ws.ping(); if (ws.readyState === 1 && ws.bufferedAmount < L.retard) ws.send('{"t":"la"}'); } else ws.terminate(); }, L.battement); battement.unref();
    log(`salon : ouvert, port ${p}`); return { port: p, adresses: adresses().map(a => `${a}:${p}`) };
  }
  /** Entre dans la partie d'un ami : { ok } ou { erreur }. */
  function rejoindre(adresse) {
    quitter(); const a = lireAdresse(adresse); if (!a) return Promise.resolve({ erreur: 'Cette adresse est incomplète. Recopiez celle affichée chez l’hôte.' });
    return new Promise(ok => {
      const ws = lien = new WebSocket(`ws://${a.hote}:${a.port}/salon`, { handshakeTimeout: 8000, maxPayload: L.hote, perMessageDeflate: false }); let ouvert = false;
      ws.on('open', () => { ouvert = true; ok({ ok: true }); }); ws.on('message', (d, binaire) => { if (lien === ws && !binaire) recu('message', 0, String(d)); });
      ws.on('error', e => { log('salon : ' + (e.code || e.message)); ok({ erreur: 'Personne ne répond à cette adresse. Vérifiez que votre ami a cliqué sur « Héberger », que vous êtes sur le même réseau, et que Windows autorise Deep Sweep chez lui.' }); });
      ws.on('close', c => { ok({ erreur: 'Votre ami a refusé la connexion.' }); if (lien === ws) { lien = null; if (ouvert) recu('coupe', 0, String(c)); } });
    });
  }
  /** id 0 : tout le monde, ou l'hôte si nous sommes chez lui. perissable : image de la partie, sautée pour un ami en retard. */
  function envoyer(id, texte, perissable = false) {
    if (typeof texte !== 'string') return; if (lien) { if (lien.readyState === 1) lien.send(texte); return; }
    for (const [i, ws] of id ? [[id, amis.get(id)]] : amis) {
      if (!ws || ws.readyState !== 1) continue; if (ws.bufferedAmount > L.coupe) { ws.terminate(); continue; }
      if (perissable && (ws.perdu ? ws.bufferedAmount > L.retard / 8 : ws.bufferedAmount > L.retard)) { ws.perdu = true; continue; }
      if (perissable && ws.perdu) { ws.perdu = false; recu('retard', i); }   // il a rattrapé : la page lui renvoie tout
      ws.send(texte);
    }
  }
  /** Ferme la porte à un ami, après un dernier message. bannir : retiré par l'hôte, ce PC ne revient pas avant une nouvelle partie. */
  function exclure(id, message, bannir = false) { const ws = amis.get(id); if (!ws) return; amis.delete(id); if (bannir) retires.add(ws.ip); if (typeof message === 'string' && ws.readyState === 1) ws.send(message); ws.close(1000); setTimeout(() => ws.terminate(), 1000).unref(); }
  return { heberger, rejoindre, envoyer, exclure, quitter };
}
module.exports = { creerSalon, lireAdresse, adresses, PORT };
