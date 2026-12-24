// Essais de l'application, sans Windows : mise à jour des fichiers du jeu, mise à jour de l'application, puis la fenêtre elle-même.
// npm test (sous Linux sans écran : xvfb-run -a npm test)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url), { creerContenu, lire, duJeu, empreinte } = require('./contenu.cjs'), { creerMaj, lireVersion, plusRecent } = require('./maj.cjs'), { lireAdresse, adresses } = require('./salon.cjs');
const T = mkdtempSync(join(tmpdir(), 'deep-sweep-')), JEU = join(import.meta.dirname, '../prototype'), dire = t => console.log('ok  ' + t);
process.on('exit', () => rmSync(T, { recursive: true, force: true }));

// ---------- Fichiers du jeu ----------
{
  for (const f of ['index.html', 'js/ui.js', 'css/style.css', 'vendor/three.min.js', 'vendor/three-LICENSE']) assert(duJeu(f), f);
  for (const f of ['README.md', 'tests/common.js', '../main.cjs', 'js/../../main.cjs', 'js/..', 'C:/x', '/etc/passwd', 'choix.json', '']) assert(!duJeu(f), f);
  const LIVRE = join(T, 'livre'); for (const f of lire(JEU).fichiers) cpSync(join(JEU, f.chemin), join(LIVRE, f.chemin));
  // Faux GitHub : un dossier, dont on change les fichiers.
  const DEPOT = join(T, 'depot'); cpSync(LIVRE, DEPOT, { recursive: true }); let demandes = [], abimer = null, panne = false, vDepot = '2.4.0';
  const telecharger = async url => {
    demandes.push(url); if (panne) throw new Error('hors ligne'); if (url.includes('api.github.com')) return Response.json({ sha: 'a'.repeat(40), truncated: false, tree: [...lire(DEPOT).fichiers.map(f => ({ type: 'blob', path: 'prototype/' + f.chemin, sha: f.sha, size: 10 })), { type: 'blob', path: 'site/index.html', sha: 'b'.repeat(40), size: 1 }, { type: 'blob', path: 'prototype/tests/x.js', sha: 'b'.repeat(40), size: 1 }] });
    if (url.endsWith('/site/VERSION')) return new Response(vDepot + '\n'); const f = url.split('/prototype/')[1]; return new Response(f === abimer ? 'abîmé' : readFileSync(join(DEPOT, f)));
  };
  const cache = join(T, 'cache'), ouvrir = (livre = LIVRE) => creerContenu({ version: '2.4.0', livre, cache, telecharger }), texte = async (c, f) => String(await c.fichier(f));
  let c = ouvrir(); await c.reprendre(); assert.equal(demandes.length, 1); dire('mêmes fichiers que le dépôt : rien n\'est téléchargé');

  writeFileSync(join(DEPOT, 'js/ui.js'), '// version 2'); const avant = c.id; vDepot = '2.3.1'; await c.reprendre(); c.choisir(); assert.equal(c.id, avant); vDepot = '2.4.0'; dire('application en avance sur le dépôt : ses fichiers restent');
  demandes = []; await c.reprendre();
  assert.equal(demandes.length, 3); assert.equal(c.id, avant); assert.notEqual(await texte(c, 'js/ui.js'), '// version 2'); c.choisir(); assert.equal(await texte(c, 'js/ui.js'), '// version 2'); assert.equal(await texte(c, 'js/game.js'), readFileSync(join(JEU, 'js/game.js'), 'utf8'));
  dire('un fichier change : lui seul est téléchargé, et la page déjà ouverte ne change pas'); const v2 = c.id;
  c = ouvrir(); assert.equal(c.id, v2); panne = true; await assert.rejects(c.reprendre()); assert.equal(c.id, v2); panne = false; dire('relancé, même hors ligne : la dernière version reste');

  writeFileSync(join(DEPOT, 'js/ui.js'), '// version 3'); abimer = 'js/ui.js'; await assert.rejects(c.reprendre(), /abîmé/); assert.equal(ouvrir().id, v2); abimer = null; dire('fichier abîmé pendant le téléchargement : refusé');
  await c.reprendre(); c.choisir(); const v3 = c.id; assert.deepEqual(readdirSync(cache).filter(f => f !== 'choix.json').sort(), [v2, v3].sort()); c = ouvrir(); assert.equal(c.id, v3); c.demarre();

  writeFileSync(join(cache, v3, 'js/ui.js'), 'modifié'); assert.equal(ouvrir().id, avant); dire('version reprise modifiée sur le disque : on revient aux fichiers livrés'); writeFileSync(join(cache, v3, 'js/ui.js'), '// version 3');

  c = ouvrir(); assert(c.reculer()); c.choisir(); assert.equal(c.id, avant); c.demarre(); await c.reprendre(); c.choisir(); assert.equal(c.id, avant); c = ouvrir(); assert.equal(c.id, avant); await c.reprendre(); c.choisir(); assert.equal(c.id, avant); dire('version qui ne démarre pas : refusée, même au lancement suivant');
  writeFileSync(join(DEPOT, 'js/ui.js'), '// version 4'); await c.reprendre(); c.choisir(); assert.equal(await texte(c, 'js/ui.js'), '// version 4'); dire('… et la suivante est reprise');
  c = ouvrir(); assert(c.reculer()); c.choisir(); assert(!c.reculer()); assert.notEqual(ouvrir().id, avant); dire('rien ne démarre (pas de 3D) : la version reprise n\'est pas accusée');

  const NEUF = join(T, 'neuf'); cpSync(DEPOT, NEUF, { recursive: true }); writeFileSync(join(NEUF, 'js/ui.js'), '// version 5'); assert.equal(ouvrir(NEUF).id, lire(NEUF).id); dire('application plus récente : ses fichiers passent avant ceux repris');
  cpSync(join(LIVRE, 'js/ui.js'), join(DEPOT, 'js/ui.js')); c = ouvrir(); await c.reprendre(); c.choisir(); assert.equal(c.id, avant); assert.equal(ouvrir().id, avant); dire('retour en arrière sur le dépôt : suivi aussi');
  assert.equal(empreinte(Buffer.from('')), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
}

// ---------- Application ----------
{
  assert(plusRecent('2.4.0', '0.5.0') && plusRecent('2.10.0', '2.9.9') && !plusRecent('2.4.0', '2.4.0') && !plusRecent('2.3.9', '2.4.0'));
  const EXE = Buffer.alloc(1_200_000, 7), sha = createHash('sha256').update(EXE).digest('hex'), url = 'https://github.com/ErwannL/Deep-Sweep/releases/download/v9.0.0/Deep-Sweep.exe';
  const fiche = (o = {}) => ({ tag_name: 'v9.0.0', assets: [{ name: 'Deep-Sweep.exe', size: EXE.length, digest: 'sha256:' + sha, browser_download_url: url, ...o }] });
  assert(lireVersion(fiche())); for (const o of [{ digest: null }, { digest: 'md5:00' }, { size: 10 }, { browser_download_url: 'https://exemple.com/Deep-Sweep.exe' }]) assert.equal(lireVersion(fiche(o)), null); assert.equal(lireVersion({ message: 'rate limit' }), null); dire('fiche de version incomplète ou étrangère : ignorée');
  let corps = EXE, r = fiche(), lances = [], telecharges = 0; const dossier = join(T, 'maj');
  const neuf = (version = '2.4.0') => creerMaj({ version, dossier, lancer: (f, a) => { lances.push([f, a]); return { on() {}, unref() {} }; }, telecharger: async u => u.includes('api.github.com') ? Response.json(r) : (telecharges++, new Response(corps)) });
  let m = neuf(); corps = Buffer.alloc(EXE.length, 8); await assert.rejects(m.preparer(), /SHA-256/); assert(!m.installer()); assert.deepEqual(readdirSync(dossier), []); dire('installateur abîmé : effacé, jamais lancé');
  corps = Buffer.alloc(EXE.length + 1, 7); await assert.rejects(m.preparer()); assert(!m.installer()); corps = EXE;
  assert(await m.preparer()); assert(m.installer()); assert(!m.installer()); assert.deepEqual(lances, [[join(dossier, 'Deep-Sweep-9.0.0.exe'), ['/S']]]); dire('installateur contrôlé : lancé une fois, à la fermeture');
  telecharges = 0; for (let i = 0; i < 2; i++) { m = neuf(); assert(await m.preparer()); assert(m.installer()); } assert.equal(telecharges, 0); m = neuf(); assert(!await m.preparer()); assert(!m.installer()); const hier = JSON.parse(readFileSync(join(dossier, 'essais.json'), 'utf8')); writeFileSync(join(dossier, 'essais.json'), JSON.stringify({ ...hier, le: hier.le - 9e7 })); m = neuf(); assert(await m.preparer()); dire('installateur bloqué par Windows : trois essais par jour, sans retélécharger');
  assert(!await neuf('9.0.0').preparer()); assert(!existsSync(dossier)); dire('application à jour : le téléchargement est effacé');
}

// ---------- Adresses d'une partie sur plusieurs PC (la partie elle-même : prototype/tests/reseau.js) ----------
{
  for (const [t, a] of [['192.168.1.12:8800', '192.168.1.12:8800'], [' http://192.168.1.12:8801/?salon ', '192.168.1.12:8801'], ['192.168.1.12', '192.168.1.12:8800'], ['pc-de-max', 'pc-de-max:8800']]) { const r = lireAdresse(t); assert.equal(`${r.hote}:${r.port}`, a); }
  for (const t of ['', 'http://', '192.168.1.12:0', '192.168.1.12:99999', 'a b', 'x@y:80', 'https://exemple.com', 'ws://x', '[::1]:80', '../x', null, {}]) assert.equal(lireAdresse(t), null, String(t));
  const c = (address, o = {}) => [{ family: 'IPv4', internal: false, address, ...o }]; assert.deepEqual(adresses({ 'vEthernet (WSL)': c('192.168.80.1'), Tailscale: c('100.70.1.2'), lo: c('127.0.0.1', { internal: true }), 'Wi-Fi': c('192.168.1.12'), Ethernet: c('169.254.3.4') }), ['192.168.1.12', '192.168.80.1', '100.70.1.2']); dire('adresse d\'une partie : celle de la box en premier');
}

// ---------- Fenêtre ----------
const cdp = async (port, page) => { // un seul onglet : on parle directement à la page
  for (let i = 0; i < 100; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), t = l.find(t => t.type === 'page' && t.url.startsWith('jeu://')); if (t) { const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = non; }); let n = 0; const att = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); att.get(m.id)?.(m); }; ws.onclose = () => att.forEach(ok => ok({ result: { result: {} } }));
    const envoyer = (method, params = {}) => new Promise(ok => { att.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
    return { envoyer, dans: async (expression, geste = false) => { const r = (await envoyer('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: geste })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }, touche: async (key, code, vk) => { for (const type of ['rawKeyDown', 'keyUp']) await envoyer('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk }); } }; } } catch { /* pas encore ouvert */ } await new Promise(r => setTimeout(r, 200)); }
  throw new Error('la fenêtre ne s\'ouvre pas');
};
{
  const PROFIL = join(T, 'profil'), attendre = ms => new Promise(r => setTimeout(r, ms)); mkdirSync(PROFIL);
  const ouvrir = async (port, profil = PROFIL) => { const p = spawn(require('electron'), ['.', `--user-data-dir=${profil}`, `--remote-debugging-port=${port}`, ...(process.platform === 'linux' ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])], { cwd: import.meta.dirname, stdio: 'ignore' }), fin = new Promise(r => p.on('exit', r)), w = await cdp(port); for (let i = 0; i < 100 && !await w.dans('!!window.__ds'); i++) await attendre(200); return { ...w, p, fin }; };
  let w = await ouvrir(9451);
  assert.equal(await w.dans('__ds.G.mode'), 'lobby'); assert.equal(await w.dans('document.title'), 'Deep Sweep'); assert.equal(await w.dans('typeof require + typeof process'), 'undefinedundefined'); dire('le jeu démarre, sans accès à l\'ordinateur');
  assert.equal(await w.dans('fetch("https://example.com").then(() => "ouvert", () => "fermé")'), 'fermé'); assert.equal(await w.dans('fetch("jeu://deep-sweep/choix.json").then(r => r.status, () => 404)'), 404);
  assert.equal(await w.dans('$("bQuit").hidden'), false); assert.equal(await w.dans('appli.plein()'), true); await w.dans('UI.options(); $("o-plein").click()', true); await attendre(800); assert.equal(await w.dans('appli.plein()'), false); dire('option « Plein écran »');
  await w.dans('UI.close(); UI.join({ kind: "kb", i: 0 }); UI.rename(joined[0], "Essai"); UI.dive(0); 1'); assert.equal(await w.dans('__ds.G.mode'), 'play'); await w.touche('Escape', 'Escape', 27); assert.equal(await w.dans('__ds.G.mode'), 'pause'); dire('Échap met en pause');
  await w.dans('UI.close(); G.credits = 321; keys.ControlRight = true; appli.quitter(); 1').catch(() => {}); assert.equal(await Promise.race([w.fin, attendre(8000).then(() => 'bloqué')]), 0); dire('« Quitter » ferme, même en pleine partie');
  w = await ouvrir(9452); assert.equal(await w.dans('__ds.G.credits'), 321); assert.equal(await w.dans('Save.d.names.kb0'), 'Essai'); assert.equal(await w.dans('appli.plein()'), false); dire('progression et réglage de la fenêtre retrouvés');
  await w.dans('G.credits = 654; Save.write(); 1'); await attendre(6500); w.p.kill('SIGKILL'); await w.fin; w = await ouvrir(9453); assert.equal(await w.dans('__ds.G.credits'), 654); dire('application coupée net : la progression est sur le disque');
  await w.dans('UI.join({ kind: "kb", i: 0 }); UI.dive(0); G.credits = 987; 1'); await attendre(11500); w.p.kill('SIGKILL'); await w.fin; for (const d of ['Local Storage', 'WebStorage']) rmSync(join(PROFIL, d), { recursive: true, force: true }); w = await ouvrir(9454); assert.equal(await w.dans('__ds.G.credits'), 987); dire('PC coupé en pleine partie et base de Chromium perdue : crédits de la zone retrouvés');
  const deux = spawn(require('electron'), ['.', `--user-data-dir=${PROFIL}`, '--no-sandbox'], { cwd: import.meta.dirname, stdio: 'ignore' }); assert.equal(await Promise.race([new Promise(r => deux.on('exit', r)), attendre(8000).then(() => 'ouvert')]), 0); dire('deuxième lancement : il ramène la fenêtre déjà ouverte');
  // Deux applications, comme sur deux PC : l'une héberge, l'autre rejoint à l'adresse affichée.
  {
    const jusqua = async (w, t) => { for (let i = 0; i < 150; i++) { if (await w.dans(t)) return; await attendre(200); } assert.fail(t + ' : ' + await w.dans('$("tip").textContent + " " + JSON.stringify(joined) + G.mode')); }, AMI = join(T, 'ami'); mkdirSync(AMI); const a = await ouvrir(9455, AMI); for (const x of [w, a]) await x.dans('G.opts.quality = false; G.opts.manual = true; applyOpts(); 1');
    await a.dans('Net.join("127.0.0.1:8809"); 1'); await jusqua(a, '/Personne ne répond/.test($("tip").textContent)'); assert.equal(await a.dans('Net.role'), ''); dire('adresse où personne n\'héberge : message clair');
    await w.dans('UI.join({ kind: "kb", i: 0 }); UI.rename(joined[0], "Zoé"); Net.panel(); document.querySelector("[data-a=net-host]").click(); 1'); await jusqua(w, 'Net.role === "host"'); const ou = await w.dans('$("salle").innerText.match(/http:\\/\\/([\\d.:]+)/)[1]');
    await a.dans(`Net.panel(); $("net-ad").value = "${ou}"; document.querySelector("[data-a=net-join]").click(); 1`); await jusqua(a, 'Net.role === "guest" && joined.length === 2'); await a.dans('UI.rename(joined[1], "Max"); 1'); await jusqua(w, 'joined[1].name === "Max"'); dire(`rejoindre depuis une autre application, à l'adresse affichée (${ou})`);
    await w.dans('UI.dive(0); 1'); await jusqua(a, 'G.mode === "play" && players.length === 2'); const z = await w.dans('players[1].pos.z'); await a.dans('keys.KeyW = true; 1'); await jusqua(w, `players[1].pos.z < ${z} - 3`); await a.dans('keys.KeyW = false; 1'); assert.equal(await a.dans('Net.locals.length === 1 && Net.locals[0].idx'), 1); dire('l\'ami nage, l\'hôte le voit');
    assert.equal(await a.dans('fetch("http://' + ou + '/").then(() => "ouvert", () => "fermé")'), 'fermé'); dire('la page n\'a toujours pas accès au réseau');
    await w.dans('UI.pause(); UI.act("quit"); 1'); await jusqua(a, 'G.mode === "lobby"'); a.p.kill('SIGKILL'); await a.fin; await jusqua(w, 'joined.length === 1'); dire('application de l\'ami coupée net : sa place se libère'); assert.equal(await w.dans('Save.d.credits'), 987);
  }
  w.dans('appli.quitter()').catch(() => {}); await w.fin; const j = readFileSync(join(PROFIL, 'journal.txt'), 'utf8'); assert(!/erreur|promesse|arrêtée|page :|impossible/.test(j), j);
}
console.log('Tous les essais passent.');
