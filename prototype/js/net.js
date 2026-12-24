// Partie sur plusieurs PC du même réseau. L'hôte (le jeu Windows) calcule toute la partie ; les invités lui envoient leurs touches
// et affichent ce qu'il décrit, à chaque image ou presque. La progression reste celle de l'hôte.
// Rien de ce qui arrive d'un autre PC n'est utilisé tel quel : nombres bornés, numéros vérifiés, textes coupés et affichés comme du texte.
'use strict';

const num = (v, min, max, d = 0) => typeof v === 'number' && v >= min && v <= max ? v : d, int = (v, min, max, d = 0) => Math.round(num(v, min, max, d));
const arr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
// Sans caractères de contrôle ni d'inversion du sens de lecture.
const text = (v, n) => typeof v === 'string' ? v.slice(0, 500).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, n) : '';
const place = (v, max = 60) => { const a = arr(v, 3); return V(num(a[0], -max, max), num(a[1], -max, max), num(a[2], -max, max)); };
const SOURCE = /^(kb[01]|touch0|gp[0-9])$/, seatOf = s => ({ kind: s.slice(0, -1), i: +s.slice(-1) });
const KINDS = Object.keys(TYPES), CATK = Object.keys(CATS), EVK = Object.keys(EV), MAX_ITEMS = 2000, PORT = 8800;
// L'invité a-t-il les mêmes règles que l'hôte ? Une application pas encore à jour serait refusée avec un message clair.
const RULES = (() => { let h = 1; for (const c of JSON.stringify([TYPES, ZONES, UPG, CONTRACTS.map(c => c.id), EVK])) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return `1:${h}`; })();

// Ce que l'hôte voit et entend pendant le calcul, rejoué chez les invités.
const WAVES = ['sine', 'triangle', 'square', 'sawtooth'];
const FX = {
  tone: a => Sound.tone(num(a[0], 20, 2e4, 440), num(a[1], .01, 3, .08), WAVES.includes(a[2]) ? a[2] : 'sine', num(a[3], 0, .5, .12), num(a[4], -5000, 5000), num(a[5], 0, 3)),
  hiss: a => Sound.hiss(num(a[0], .01, 3, .3), num(a[1], 20, 2e4, 800), num(a[2], .001, .6, .2), num(a[3], 20, 2e4, 200)),
  jingle: () => Sound.jingle(), fanfare: () => Sound.fanfare(), boom: () => Sound.boom(), honk: a => Sound.honk(int(a[0], 0, 3)),
  toast: a => UI.toast(text(a[0], 120)), radio: a => UI.radio(arr(a[0], 3).map(t => text(t, 200)).filter(Boolean), a[1] === true),
  popup: a => popup(text(a[0], 24), place(a[1]), ['hot', 'huge'].includes(a[2]) ? a[2] : ''), gainPop: a => gainPop(int(a[0], 0, 1e6), place(a[1]), a[2] === true),
  burst: a => burst(place(a[0]), int(a[1], 0, 100), int(a[2], 0, 0xffffff, 0xffffff), num(a[3], 0, 20, 7), num(a[4], 0, 1, .16)), puff: a => puff(place(a[0]), int(a[1], 0, 70), num(a[2], 0, 20, 4), num(a[3], 0, 1, .25)),
};
const pack = v => v && v.isVector3 ? [v.x, v.y, v.z].map(n => +n.toFixed(2)) : typeof v === 'number' ? +v.toFixed(3) : v;
/** f, notée pour les invités pendant le calcul ; les fonctions qu'elle appelle ne le sont pas. */
const shared = (name, f) => function (...a) { const l = Net.rec; if (!l) return f.apply(this, a); if (l.length < 80) l.push([name, ...a.map(pack)]); Net.rec = null; try { return f.apply(this, a); } finally { Net.rec = l; } };

// États d'un objet, par numéro. 6 : dans le tuyau, pas encore visible. 7 : bonus qui va disparaître.
const STATES = ['gone', 'free', 'held', 'tank', 'belt', 'octo', 'belt', 'free'], unseen = c => c === 0 || c === 3 || c === 6;
const stateOf = it => it.state === 'belt' && !it.vis ? 6 : it.state === 'free' && it.life < 3 ? 7 : STATES.indexOf(it.state);

// Pourquoi l'hôte a coupé : numéro de fermeture d'une connexion WebSocket.
const CUT = { 1013: 'La partie est complète pour l’instant.', 1001: 'L’hôte a fermé la partie.' };

const Net = {
  role: '',                                     // '' : seul ou à plusieurs sur ce PC, 'host', 'guest'
  locals: [], locate() { this.locals = players.filter(p => p.input.kind !== 'net'); },
  open(i) { return this.role === 'guest' ? !!(this.mask >> i & 1) : Save.unlocked(i); },
  /** Changer de fenêtre ne met pas la partie en pause quand des amis y jouent. */
  goesOn() { if (this.role === 'guest') { if (this.live) this.input(); return true; } return this.role === 'host' && joined.some(j => j.kind === 'net' && !j.gone); },
  run(dt) { if (this.role === 'guest') return this.tick(dt); this.rec = this.peers.size ? this.fx : null; update(dt); this.rec = null; },
  start() {
    for (const k of ['tone', 'hiss', 'jingle', 'fanfare', 'boom', 'honk']) Sound[k] = shared(k, Sound[k]);
    for (const k of ['toast', 'radio']) UI[k] = shared(k, UI[k]);
    burst = shared('burst', burst); puff = shared('puff', puff); popup = shared('popup', popup); gainPop = shared('gainPop', gainPop);
    if (window.appli && appli.reseau) appli.reseau.ecouter((type, id, t) => this.link(type, id, t));
    if (location.search === '?salon' && location.protocol === 'http:') this.join(location.host);
  },

  // ---------- Hôte ----------
  peers: new Map(), fx: [], rec: null, sent: '', seed: 0, was: '', at: 0, count: 0, where: [],
  async host() {
    const r = await appli.reseau.heberger(); if (r.erreur) return UI.tip(r.erreur);
    this.role = 'host'; this.where = r.adresses; this.sent = this.was = ''; this.seed = 0; UI.drawLobby();
  },
  unhost() { this.tell(0, { t: 'bye', why: 'fin' }); appli.reseau.quitter(); for (const id of [...this.peers.keys()]) this.gone(id); this.role = ''; this.locate(); UI.drawLobby(); },
  tell(id, o, droppable = false) { appli.reseau.envoyer(id, typeof o === 'string' ? o : JSON.stringify(o), droppable); },
  link(type, id, t) {
    if (this.role === 'guest') { if (type === 'message') this.hear(t); else if (type === 'coupe') this.lost(CUT[t]); return; }
    if (this.role !== 'host') return;
    if (type === 'arrive') this.welcome(id); else if (type === 'part') this.gone(id); else if (type === 'retard') { if (this.inside() && this.seed === G.seed) this.tell(id, this.zone()); } else if (type === 'message') this.asked(id, t);
  },
  /** Qui ne se présente pas, ou ne prend jamais de place, ne garde pas une connexion. */
  welcome(id) {
    const c = { id, seats: new Map(), ok: false, came: false, moves: 8, at: performance.now() }; this.peers.set(id, c); const out = why => { if (this.peers.get(id) === c) this.dismiss(id, why); };
    setTimeout(() => { if (!c.ok) out('absent'); }, 5000); setTimeout(() => { if (!c.came) out('absent'); }, 20000);
  },
  /** Prendre et rendre sa place redessine l'accueil de tous : quelques fois de suite, puis une par seconde. */
  mayMove(c) { const now = performance.now(); c.moves = Math.min(8, c.moves + (now - c.at) / 1000); c.at = now; if (c.moves < 1) return false; c.moves--; return true; },
  nameOf: j => j.name || 'Choisit son pseudo…',
  /** Pseudos des autres, sans refaire les boutons : on peut être en train de cliquer dessus. */
  names() { joined.forEach((j, i) => { const b = j.kind === 'net' && $('slots').children[i] && $('slots').children[i].querySelector('b'); if (b) b.textContent = this.nameOf(j); }); },
  /** Message d'un invité. */
  asked(id, t) {
    const c = this.peers.get(id); let m; try { m = JSON.parse(t); } catch (e) { return; } if (!c || !m || typeof m !== 'object') return;
    if (!c.ok) {
      if (m.t !== 'hello') return; if (m.v !== RULES) return this.dismiss(id, 'version');
      c.ok = true; this.tell(id, { t: 'hi', id }); this.tell(id, this.room()); if (this.inside() && this.seed === G.seed) { this.flush(true); this.tell(id, this.zone()); } return;
    }
    if (m.t === 'in') { for (const l of arr(m.i, 4)) { const e = arr(l, 4), s = c.seats.get(e[0]); if (s) { const b = int(e[3], 0, 7); s.in = { x: num(e[1], -1, 1), z: num(e[2], -1, 1), b, tap: (s.in ? s.in.tap : 0) | b, at: performance.now() }; } } return; }
    if (typeof m.s !== 'string' || !SOURCE.test(m.s)) return; const s = c.seats.get(m.s), name = text(m.name, 12);
    if (m.t === 'join' && !s) { if (this.mayMove(c)) this.seat(c, m.s, name); } else if (m.t === 'name' && s) { if (name || G.mode === 'lobby') s.name = name; if (G.mode === 'lobby') this.names(); } else if (m.t === 'leave' && s && G.mode === 'lobby' && this.mayMove(c)) { c.seats.delete(m.s); joined.splice(joined.indexOf(s), 1); UI.drawLobby(); }
  },
  inside: () => G.mode === 'play' || G.mode === 'pause',
  seat(c, src, name) {
    let k = joined.findIndex(j => j.gone); if (k < 0) k = joined.length; if (k >= 4) return this.tell(c.id, { t: 'full' }); c.came = true;
    // En pleine plongée, personne n'attend un pseudo.
    if (!name && G.mode !== 'lobby') name = PSEUDOS.filter(n => !joined.some(j => j.name === n))[0];
    const s = joined[k] = { kind: 'net', i: `${c.id}:${src}`, src, c: c.id, name }; c.seats.set(src, s);
    if (G.mode === 'lobby') { Sound.honk(k); UI.drawLobby(); } else if (this.inside()) { makePlayer(k, s); G.N = players.length; UI.cards(); this.say(`${name} rejoint la plongée`); }
  },
  say(t) { UI.toast(t); if (this.peers.size) this.fx.push(['toast', t]); },
  /** Un ami est parti : son plongeur aussi, et ce qu'il portait retombe. */
  gone(id) {
    const c = this.peers.get(id); if (!c) return; this.peers.delete(id); if (!c.seats.size) return;
    for (const s of c.seats.values()) { s.gone = true; const k = players.findIndex(p => p.input === s); if (k >= 0 && this.inside()) { release(players[k], true); erasePlayer(players[k]); players.splice(k, 1); this.locate(); G.N = Math.max(1, players.length); UI.cards(); this.say(`${s.name} est parti`); } }
    if (G.mode === 'lobby') { this.tidy(); UI.drawLobby(); }
  },
  tidy() { for (let i = joined.length - 1; i >= 0; i--) if (joined[i].gone) joined.splice(i, 1); },
  kick(s) { this.dismiss(s.c, 'retire', true); },
  dismiss(id, why, ban = false) { appli.reseau.exclure(id, JSON.stringify({ t: 'bye', why }), ban); this.gone(id); },
  removable() { const l = joined.map((j, i) => j.kind === 'net' && !j.gone ? `<button data-a="net-kick" data-i="${i}">Retirer ${esc(j.name)}</button>` : '').join(''); return l && `<div class="row" style="margin-top:12px">${l}</div>`; },
  /** Touches d'un invité. Muet depuis une demi-seconde (Wi-Fi perdu) : son plongeur s'arrête. */
  read(s) { const i = s.in; if (!i || performance.now() - i.at > 500) return NONE; const b = i.b | i.tap; i.tap = 0; return { x: i.x, z: i.z, grab: !!(b & 1), act: !!(b & 2), honk: !!(b & 4) }; },

  room() { return JSON.stringify({ t: 'room', mode: G.mode, zi: G.mode === 'lobby' ? UI.sel : G.zi, open: ZONES.reduce((m, z, i) => m | Save.unlocked(i) << i, 0), air: G.opts.o2, seats: joined.map(j => [j.name || '', j.kind === 'net' ? j.c : 0, j.src || '']) }); },
  zone() { return { t: 'zone', zi: G.zi, seed: G.seed, items: this.kinds(0), goals: G.contracts.map(k => CONTRACTS.indexOf(k.c)), s: this.state(true) }; },
  kinds(from) { return items.slice(from, this.count).map(it => [KINDS.indexOf(it.k), Math.round(it.sc * 100)]); },
  /** La partie en nombres entiers. all : tout, pour qui arrive ; sinon ce qui a changé depuis le dernier envoi. */
  state(all) {
    const q = Math.round, v = G.vac, n = nozzle, e = Events.cur, a = Events.angler, s = { t: 's' }, moved = [], cuts = [];
    items.forEach((it, i) => {
      if (i >= this.count) return; const c = stateOf(it), h = unseen(c), x = h ? 0 : q(it.pos.x * 20), y = h ? 0 : q(it.pos.y * 20), z = h ? 0 : q(it.pos.z * 20), l = it.net;
      if (all || !l || l[0] !== c || l[1] !== x || l[2] !== y || l[3] !== z) { moved.push(i, c, x, y, z); it.net = [c, x, y, z]; }
    });
    decor.cuts.forEach((c, i) => { const l = [i, +c.alive, q(Math.max(0, c.hp) * 10), q(c.grow * 100)], k = l.join(); if (all || c.net !== k) { cuts.push(l); c.net = k; } });
    s.g = [q(G.time * 100), q(G.credits), G.cleared, G.total, G.combo, v.power, v.tank.length, q(G.comp.press * 100), q(G.shake * 100), BELT.jam ? items.indexOf(BELT.jam) : -1];
    s.n = [n.holder ? n.holder.idx : -1, +n.on, n.clog, +n.sucking, q(n.pos.x * 100), q(n.pos.y * 100), q(n.pos.z * 100), q(Math.atan2(n.dir.x, n.dir.z) * 100)];
    s.p = players.map(p => [p.idx, q(p.pos.x * 100), q(p.pos.y * 100), q(p.pos.z * 100), q(Math.atan2(p.face.x, p.face.z) * 100), q(p.vel.x * 10), q(p.vel.z * 10), p.held.length, +!!p.cut | (p.dash > 0) << 1, q(p.stun * 10), q(p.ko * 10), q(p.o2 * 10), p.handle ? giants.indexOf(p.handle) : -1]);
    s.i = moved; if (cuts.length) s.c = cuts; s.a = giants.map(g => [+g.alive, q(g.pos.x * 100), q(g.pos.y * 100), q(g.pos.z * 100), q(g.m.rotation.y * 100)]);
    s.o = UPG.map(u => G.lvl(u.id)); s.k = G.contracts.map(k => [Math.floor(k.v), k.ok ? 1 : k.ko ? 2 : 0]); if (crabs.length) s.r = crabs.map(c => [q(c.pos.x * 100), q(c.pos.z * 100), q(c.m.rotation.y * 100)]);
    if (decor.geysers.length) s.q = decor.geysers.map(g => q(g.t * 100)); if (a) s.l = [a.pos.x, a.pos.y, a.pos.z, a.m.rotation.y].map(x => q(x * 100)); if (e) s.e = [EVK.indexOf(e.id), q(e.left * 100), CATK.indexOf(Events.boost), ...(e.net ? e.net().map(x => q(x * 100)) : [])];
    return s;
  },
  /** À chaque image de l'hôte : ce qui a changé part vers les invités. */
  flush(now = false) {
    if (this.role !== 'host' || !this.peers.size) { this.fx.length = 0; this.was = G.mode; return; }
    const r = this.room(); if (r !== this.sent) { this.sent = r; this.tell(0, r); }
    if (this.inside() && this.seed !== G.seed) { this.seed = G.seed; this.count = Math.min(items.length, MAX_ITEMS); this.tell(0, this.zone()); }
    else if (this.seed === G.seed && (now || (G.mode === 'play' && performance.now() - this.at >= 15) || (this.was === 'play' && G.mode !== 'play' && G.mode !== 'lobby'))) {
      const from = this.count; this.count = Math.min(items.length, MAX_ITEMS); const s = this.state(false); if (this.count > from) { s.m = this.kinds(from); s.m0 = from; }
      if (this.fx.length) s.f = this.fx.splice(0); this.at = performance.now(); this.tell(0, s, true);
    }
    if (G.mode === 'outro' && this.was !== 'outro') { const { stars, tgt, record } = G.result; this.tell(0, { t: 'end', stars, tgt, record: !!record, time: G.time, credits: G.credits, sucked: G.stats.sucked, st: players.map(p => [p.idx, Math.round(p.st.sold), p.st.sucked, p.st.broken, p.st.ko]) }); }
    this.was = G.mode;
  },

  // ---------- Invité ----------
  id: 0, live: false, halted: false, paused: false, air: true, mask: 1, moving: new Set(), seq: 0, t0: 0, gap: 33, grT: 0, watch: 0, heard: 0, shape: '', last: '', lastB: '', lastAt: 0, send: null, shut: null, wanted: [],
  async join(address) {
    const a = /^\s*(?:http:\/\/)?([\w.-]{1,200})(?::(\d{1,5}))?(?:\/.*)?\s*$/i.exec(address); if (!a) return UI.tip('Cette adresse est incomplète. Recopiez celle affichée chez l’hôte, par exemple 192.168.1.12:8800.');
    const at = `${a[1]}:${a[2] || PORT}`; try { localStorage.setItem('deepsweep-ami', at); } catch (e) { /* adresse à retaper */ }
    if (window.appli && appli.reseau) { UI.tip('Connexion à la partie…'); const r = await appli.reseau.rejoindre(at); if (r.erreur) return UI.tip(r.erreur); return this.enter(t => appli.reseau.envoyer(0, t, false), () => appli.reseau.quitter()); }
    // Le navigateur affiche le jeu donné par l'hôte : la page change d'adresse, sauf si elle vient déjà de là.
    if (at !== location.host) { location.href = `http://${at}/`; return; }
    const ws = new WebSocket(`ws://${at}/salon`), fail = setTimeout(() => ws.close(), 8000); let ok = false; UI.tip('Connexion à la partie…');
    ws.onopen = () => { ok = true; clearTimeout(fail); this.enter(t => { if (ws.readyState === 1) ws.send(t); }, () => { ws.onclose = null; ws.close(); }); };
    ws.onmessage = e => this.hear(e.data); ws.onclose = e => { clearTimeout(fail); if (ok) this.lost(CUT[e.code]); else UI.tip('La partie ne répond pas. L’hôte l’a peut-être fermée.'); };
  },
  enter(send, shut) {
    Save.write(); this.wanted = joined.filter(j => j.kind !== 'net').map(j => ({ ...j })); joined.length = 0; Object.assign(this, { role: 'guest', send, shut, id: 0, live: false, halted: false, mask: 1, last: '', shape: '', gap: 33, heard: performance.now() });
    // L'hôte donne signe de vie toutes les 2,5 s. Un PC éteint ou un Wi-Fi perdu ne ferme pas la connexion.
    clearInterval(this.watch); this.watch = setInterval(() => { if (performance.now() - this.heard > 9000) this.lost('L’hôte ne répond plus. « Plusieurs PC » permet de revenir.'); }, 1000);
    G.owned = {}; this.ask({ t: 'hello', v: RULES }); UI.sel = 0; UI.lobby();
  },
  ask(o) { if (this.role === 'guest') this.send(JSON.stringify(o)); },
  lost(why = 'La connexion avec l’hôte est coupée. « Plusieurs PC » permet de revenir.') {
    if (this.role !== 'guest') return; const own = joined.filter(j => j.kind !== 'net'); clearInterval(this.watch); this.shut(); this.role = ''; this.live = false; this.moving.clear(); Events.stop(); joined.length = 0; joined.push(...own.map(({ kind, i, name }) => ({ kind, i, name })));
    G.owned = Save.d.owned; G.credits = Save.d.credits; G.vac.max = 3; UI.back = null; { let i = 0; while (i + 1 < ZONES.length && Save.unlocked(i + 1)) i++; UI.sel = i; } UI.lobby(); applyUpgrades(); UI.tip(why);
  },
  /** Message de l'hôte. Un message abîmé est ignoré, le suivant remet les choses en place. */
  hear(t) {
    let m; try { m = JSON.parse(t); } catch (e) { return; } if (this.role !== 'guest' || !m || typeof m !== 'object') return; this.heard = performance.now();
    try {
      if (m.t === 'hi') { this.id = int(m.id, 1, 1e9); const l = this.wanted.length ? this.wanted : [coarse() ? { kind: 'touch', i: 0 } : { kind: 'kb', i: 0 }]; for (const j of l) { const n = j.name || Save.d.names[j.kind + j.i]; this.ask({ t: 'join', s: j.kind + j.i, name: typeof n === 'string' ? n : '' }); } }
      else if (m.t === 'room') this.arrange(m); else if (m.t === 'zone') this.dive(m); else if (m.t === 's') { if (this.live && G.mode === 'play') this.apply(m, false); } else if (m.t === 'end') this.finish(m);
      else if (m.t === 'full') UI.tip('La partie est complète : quatre plongeurs au maximum.');
      else if (m.t === 'bye') this.lost({ version: 'Vos deux jeux n’ont pas la même version. Fermez-les et relancez-les tous les deux, puis réessayez.', retire: 'L’hôte vous a retiré de la partie.', fin: 'L’hôte a fermé la partie.', absent: 'La partie est complète pour l’instant.' }[m.why]);
    } catch (e) { console.warn('Message réseau ignoré', e); }
  },
  arrange(m) {
    const own = new Map(joined.map(j => [j.kind + j.i, j.name])), first = !joined.length, zi = int(m.zi, 0, ZONES.length - 1); this.mask = int(m.open, 0, 31, 1) | 1 << zi; this.air = m.air !== false; joined.length = 0;
    for (const l of arr(m.seats, 4)) { const [name, owner, src] = arr(l, 3), n = text(name, 12); if (owner === this.id && typeof src === 'string' && SOURCE.test(src)) joined.push({ ...seatOf(src), name: own.get(src) || n }); else joined.push({ kind: 'net', i: joined.length, name: n, host: owner === 0 }); }
    for (const p of players) { p.input = joined[p.idx] || p.input; p.L.set(pname(p.idx)); } this.locate();
    const shape = [m.mode, zi, this.mask, ...joined.map(j => j.kind + j.i + !!j.host)].join(), same = shape === this.shape; this.shape = shape;
    if (same && G.mode === 'lobby') this.names(); else if (m.mode === 'lobby') {
      if (G.mode !== 'lobby') { this.live = false; Events.stop(); UI.sel = zi; UI.lobby(); } else if (UI.sel !== zi) UI.pick(zi, true); else UI.drawLobby();
      if (first && joined.length) UI.tip('Vous êtes dans la partie. Votre pseudo s’écrit sur votre place.');
      const no = joined.findIndex(j => j.kind !== 'net' && !j.name); if (no >= 0 && first) $('name-' + no).focus();
    } else if (G.mode === 'lobby') { UI.drawLobby(); if (!this.live && m.mode !== 'play' && m.mode !== 'pause') UI.tip('Une plongée se termine : vous serez de la prochaine.'); }
    this.paused = m.mode === 'pause'; if (this.live) this.halt();
  },
  halt() { if (this.paused === this.halted) return; this.halted = this.paused; if (this.halted) this.menu(); else if (!$('panel').hidden) UI.close(); },
  /** L'hôte plonge, ou nous arrivons en pleine plongée. */
  dive(m) {
    const kinds = arr(m.items, MAX_ITEMS).map(l => this.kind(l)), seed = int(m.seed, 1, 2e9, 1), zi = int(m.zi, 0, ZONES.length - 1);
    if (this.live && G.mode === 'play' && seed === G.seed && kinds.length >= items.length) { kinds.slice(items.length).forEach(([k, sc]) => { makeItem(k, 0, 0, 0).sc = sc; }); return this.apply(m.s, true); }
    clearPlayers(); Events.stop(); this.moving.clear(); this.halted = false; G.N = 1; loadZone(zi, { seed, items: kinds }); for (const o of [nozzle, ...giants]) this.aim(o, o.pos.x, o.pos.y, o.pos.z, true); for (const g of giants) g.turn = g.m.rotation.y;
    G.contracts = arr(m.goals, 3).map(i => ({ c: CONTRACTS[int(i, 0, CONTRACTS.length - 1)], v: 0, ok: false, ko: false })); G.mode = 'play'; this.live = true; this.t0 = 0; this.apply(m.s, true);
    Sound.music = zone.music; Sound.step = 0; UI.back = null; UI.radio(RADIO[zone.id], true); UI.start(); if (document.activeElement) document.activeElement.blur(); this.halt();
  },
  kind(l) { const a = arr(l, 2); return [KINDS[int(a[0], 0, KINDS.length - 1)], num(a[1], 50, 150, 100) / 100]; },
  /** Va vers une position reçue d'ici le prochain envoi. */
  aim(o, x, y, z, snap) { o.from = o.from || V(); o.to = (o.to || V()).set(x, y, z); if (snap || o.pos.distanceToSquared(o.to) > 60) o.pos.copy(o.to); o.from.copy(o.pos); },
  apply(s, all) {
    if (!s || typeof s !== 'object') return; const now = performance.now(); if (this.t0 && !all) this.gap = lerp(this.gap, clamp(now - this.t0, 10, 150), .1); this.t0 = now; this.seq++;
    const c = (v, max = 60) => num(v, -max * 100, max * 100) / 100, g = arr(s.g, 10), v = G.vac, n = nozzle, T = num(g[0], 0, 1e8) / 100, tank = int(g[6], 0, 80);
    G.time = all || Math.abs(T - G.time) > .5 ? T : lerp(G.time, T, .1); G.credits = int(g[1], 0, 1e9); G.total = int(g[3], 1, 1e5, 1); G.cleared = int(g[2], 0, G.total); G.combo = int(g[4], 0, 1e5); v.power = int(g[5], 1, 5, 2); G.comp.press = num(g[7], 0, 100) / 100; G.shake = Math.max(G.shake, num(g[8], 0, 100) / 100);
    // Améliorations
    const o = arr(s.o, UPG.length); if (all || UPG.some((u, i) => G.lvl(u.id) !== int(o[i], 0, u.max))) { G.owned = {}; UPG.forEach((u, i) => { G.owned[u.id] = int(o[i], 0, u.max); }); applyUpgrades(); }
    // Plongeurs
    const list = arr(s.p, 4).map(l => arr(l, 13)).filter(l => [0, 1, 2, 3].includes(l[0])), before = players.map(p => p.idx).join();
    for (const p of players) if (!list.some(l => l[0] === p.idx)) erasePlayer(p); players = players.filter(p => list.some(l => l[0] === p.idx)); G.N = Math.max(1, list.length);
    for (const l of list) {
      let p = players.find(p => p.idx === l[0]); const born = !p; if (born) p = makePlayer(l[0], joined[l[0]] || { kind: 'net', i: l[0], name: '' }); this.aim(p, c(l[1]), c(l[2]), c(l[3]), all || born);
      p.angle = c(l[4], 7); if (all || born) p.face.set(Math.sin(p.angle), 0, Math.cos(p.angle)); p.vel.set(num(l[5], -500, 500) / 10, 0, num(l[6], -500, 500) / 10); p.held.length = int(l[7], 0, 9); const f = int(l[8], 0, 3); p.cut = f & 1 ? decor.cuts : null; p.dash = f & 2 ? .1 : 0; p.stun = num(l[9], 0, 100) / 10; p.ko = num(l[10], 0, 100) / 10; p.o2 = num(l[11], -100, 2500) / 10; p.handle = giants[int(l[12], -1, 9, -1)] || null;
    }
    if (players.map(p => p.idx).join() !== before) { players.sort((a, b) => a.idx - b.idx); this.locate(); UI.cards(); tuneLamps(); }
    // Buse, cuve, tapis
    const N = arr(s.n, 8), h = int(N[0], -1, 3, -1); n.holder = players.find(p => p.idx === h) || null; n.on = N[1] === 1; n.clog = int(N[2], 0, 3); n.sucking = N[3] === 1; n.R = suckRange(); this.aim(n, c(N[4]), c(N[5]), c(N[6]), all); if (!n.holder) { const a = c(N[7], 7); n.dir.set(Math.sin(a), 0, Math.cos(a)); }
    if (tank > v.tank.length) n.bulge = 1; else if (v.tank.length && !tank) Base.arm.userData.t = .5; v.tank.length = tank;
    // Objets
    if (s.m0 === items.length) for (const l of arr(s.m, MAX_ITEMS - items.length)) { const [t, sc] = this.kind(l), it = makeItem(t, 0, 0, 0); it.sc = sc; it.state = 'gone'; }
    const d = arr(s.i, MAX_ITEMS * 5), dt = this.gap / 1000;
    for (let k = 0; k + 4 < d.length; k += 5) {
      const it = items[int(d[k], 0, MAX_ITEMS, -1)], e = int(d[k + 1], 0, 7); if (!it) continue; const old = it.state === 'gone' || it.state === 'tank' || (it.state === 'belt' && !it.vis); it.state = STATES[e]; it.vis = e !== 6; it.life = e === 7 ? it.life || 3 : undefined; it.seq = this.seq; if (unseen(e)) continue;
      this.aim(it, num(d[k + 2], -1200, 1200) / 20, num(d[k + 3], -1200, 1200) / 20, num(d[k + 4], -1200, 1200) / 20, all || old); it.vel.copy(it.to).sub(it.pos).divideScalar(dt); this.moving.add(it);
    }
    for (const it of this.moving) if (it.seq !== this.seq) { it.pos.copy(it.to); it.vel.set(0, 0, 0); this.moving.delete(it); }
    BELT.jam = items[int(g[9], -1, MAX_ITEMS, -1)] || null;
    // Décor : épaves, algues, objets géants, geysers, crabes
    for (const l of arr(s.c, 20)) {
      const [i, alive, hp, grow] = arr(l, 4), k = decor.cuts[int(i, 0, 99, 99)]; if (!k) continue; const y = alive === 1, life = num(hp, 0, k.max * 10) / 10; if (y && life < k.hp) k.hit = .15; k.hp = life; k.grow = num(grow, 0, 100) / 100;
      if (y !== k.alive) { k.alive = k.m.visible = y; k.hit = 0; }
    }
    arr(s.a, 9).forEach((l, i) => {
      const g = giants[i], a = arr(l, 5), y = a[0] === 1; if (!g) return; this.aim(g, c(a[1]), c(a[2]), c(a[3]), all); g.turn = c(a[4], 1e4); if (all) g.m.rotation.y = g.turn; g.vis = clamp(g.to.y - g.y, 0, 3);
      if (g.alive && !y) { g.alive = false; if (g.whale) { g.m.userData.net.visible = false; if (all) g.m.visible = false; else g.away = .01; } else g.m.visible = false; }
    });
    arr(s.q, 20).forEach((t, i) => { const g = decor.geysers[i]; if (!g) return; const n = num(t, -100, 2000) / 100; if (!all && g.t < 1 && n > 5) Events.geyserJet(g); g.t = n; });
    arr(s.r, crabs.length).forEach((l, i) => { const k = crabs[i], a = arr(l, 3); this.aim(k, c(a[0]), 0, c(a[1]), all); k.turn = c(a[2], 1e4); });
    if (Events.angler && Array.isArray(s.l)) { const a = Events.angler; this.aim(a, c(s.l[0]), c(s.l[1]), c(s.l[2]), all); a.turn = c(s.l[3], 1e4); }
    this.follow(arr(s.e, 60)); arr(s.k, 3).forEach((l, i) => { const k = G.contracts[i], a = arr(l, 2); if (k) { k.v = int(a[0], 0, k.c.n); k.ok = a[1] === 1; k.ko = a[1] === 2; } });
    if (!document.hidden) for (const f of arr(s.f, 90)) if (Array.isArray(f) && typeof f[0] === 'string' && Object.hasOwn(FX, f[0])) FX[f[0]](f.slice(1, 8));
  },
  /** Événement en cours chez l'hôte. */
  follow(e) {
    const id = e.length ? EVK[int(e[0], 0, EVK.length - 1)] : null, E = Events; if (E.cur && E.cur.id !== id) E.stop(); if (!id) return; const fresh = !E.cur;
    if (fresh) { const k = E.cur = Object.create(EV[id]); k.id = id; k.left = k.dur; k.begin(); } const k = E.cur; k.left = num(e[1], 0, 6e3) / 100; E.boost = CATK[int(e[2], -1, CATK.length - 1, -1)] || null;
    if (k.net) { const size = k.net().length, d = arr(e.slice(3), size).map(x => num(x, -6000, 6000) / 100); if (d.length === size) { k.a = fresh ? d : k.b; k.b = d; k.sync(k.a); } }
  },
  tick(dt) {
    this.input(); if (this.halted) return; G.time += dt; const u = clamp((performance.now() - this.t0) / (this.gap * 1.2), 0, 1), k = 1 - Math.pow(1e-6, dt), n = nozzle;
    for (const it of this.moving) it.pos.lerpVectors(it.from, it.to, u); for (const it of items) if (it.life !== undefined) it.life = Math.max(.05, it.life - dt);
    for (const p of players) { p.pos.lerpVectors(p.from, p.to, u); p.face.lerp(tv.set(Math.sin(p.angle), 0, Math.cos(p.angle)), k); if (p.face.lengthSq() < .01) p.face.set(Math.sin(p.angle), 0, Math.cos(p.angle)); p.face.normalize(); }
    for (const p of here()) p.opt = p.stun <= 0 && p.ko <= 0 ? grabOption(p) : null;
    if (n.holder) aimNozzle(n.holder); else n.pos.lerpVectors(n.from, n.to, u); if (n.sucking) suckBubbles(dt);
    for (const g of giants) if (g.alive) { g.pos.lerpVectors(g.from, g.to, u); g.m.rotation.y = lerp(g.m.rotation.y, g.turn, k); giantLabel(g, players.filter(p => p.handle === g).length); }
    for (const c of crabs) if (c.to) { const go = c.pos.distanceToSquared(c.to) > 1e-4; c.pos.lerpVectors(c.from, c.to, u); c.m.position.set(c.pos.x, go ? Math.abs(Math.sin(G.time * 11 + c.i)) * .18 : 0, c.pos.z); c.m.rotation.y = lerp(c.m.rotation.y, c.turn, k); }
    for (const g of decor.geysers) { g.t -= dt; Events.geyserLook(g); } const a = Events.angler; if (a && a.to) { a.pos.lerpVectors(a.from, a.to, u); let d = a.turn - a.m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.m.rotation.y += d * k; }
    const e = Events.cur; if (e) { e.left -= dt; if (e.b) e.sync(e.a.map((x, i) => lerp(x, e.b[i], u))); if (e.look) e.look(dt); }
    BELT.off = (BELT.off || 0) + beltSpeed() * dt; cutLabels(dt); if ((this.grT -= dt) <= 0) { this.grT = .15; updateGrime(items, G.clean, .16); }
    Sound.energy = lerp(Sound.energy, clamp(G.clean * .6 + (n.sucking ? .25 : 0) + G.combo * .02, 0, 1), dt * .5);
  },
  /** Nos touches, dès qu'elles changent, et dix fois par seconde pour dire que nous sommes là. */
  input() {
    const busy = !$('panel').hidden, now = performance.now(), l = joined.filter(j => j.kind !== 'net').map(j => { const i = busy ? NONE : readInput(j); return [j.kind + j.i, +i.x.toFixed(2), +i.z.toFixed(2), i.grab | i.act << 1 | i.honk << 2]; });
    const s = JSON.stringify(l), b = l.map(e => e[3]).join(); if (b === this.lastB && now - this.lastAt < (s === this.last ? 100 : 15)) return; this.last = s; this.lastB = b; this.lastAt = now; this.ask({ t: 'in', i: l });
  },
  finish(m) {
    if (!this.live) return; players.forEach(p => { p.held.length = 0; p.handle = null; }); nozzle.holder = null; nozzle.on = nozzle.sucking = false; Events.stop(); G.cleared = G.total; G.time = num(m.time, 0, 1e6); G.credits = int(m.credits, 0, 1e9); G.stats.sucked = int(m.sucked, 0, 1e4);
    for (const l of arr(m.st, 4)) { const a = arr(l, 5), p = players.find(p => p.idx === a[0]); if (p) Object.assign(p.st, { sold: int(a[1], 0, 1e9), sucked: int(a[2], 0, 1e4), broken: int(a[3], 0, 1e4), ko: int(a[4], 0, 1e4) }); }
    G.result = { stars: int(m.stars, 1, 3, 1), tgt: num(m.tgt, 0, 1e5), record: m.record === true }; UI.back = null; $('panel').hidden = true; this.live = false; this.halted = false; Sound.vacuum(0); G.mode = 'outro'; G.outT = 0;
  },

  // ---------- Menus ----------
  menu() { UI.panel(`<h2>${this.halted ? 'Pause' : 'Menu'}</h2><p>${this.halted ? 'L’hôte a mis la partie en pause.' : 'La partie continue pour les autres.'}</p><h3>Contrats</h3><ul>${UI.contracts()}</ul><div class="row">${this.halted ? '' : '<button class="go" data-a="resume">Reprendre</button>'}<button data-a="help">Commandes</button><button data-a="opts">Options</button><button data-a="net-quit">Quitter la partie</button></div>`, this.halted ? null : () => {}); },
  panel() {
    let last = ''; try { last = text(localStorage.getItem('deepsweep-ami'), 60); } catch (e) { /* idem */ } const app = window.appli && appli.reseau, at = location.search === '?salon' ? location.host : last;
    const field = `<label for="net-ad">Adresse de la partie<input id="net-ad" maxlength="60" autocomplete="off" spellcheck="false" placeholder="192.168.1.12:${PORT}" value="${esc(at)}"></label>`;
    // Application plus ancienne que les fichiers du jeu, qu'elle reprend toute seule.
    if (window.appli && !app) UI.panel('<h2>Plusieurs PC</h2><p>Votre jeu Windows doit d’abord se mettre à jour. Laissez-le ouvert une minute, fermez-le, puis relancez-le.</p><button class="go" data-a="close">Fermer</button>', () => {});
    else if (this.role) UI.panel(`<h2>Plusieurs PC</h2>${this.role === 'host' ? this.invite() + '<div class="row"><button class="go" data-a="close">Continuer</button><button data-a="net-unhost">Fermer la partie</button></div>' : '<p>Vous jouez chez un ami. Il choisit la zone et lance la plongée.</p><div class="row"><button class="go" data-a="close">Continuer</button><button data-a="net-quit">Quitter la partie</button></div>'}`, () => {});
    else UI.panel(`<h2>Plusieurs PC</h2>${app ? '<p>Tous les PC doivent être sur le même réseau (même box).</p><p><b>Héberger</b> : votre progression sert à tout le monde. Si Windows demande une autorisation, acceptez : sans elle, vos amis ne trouvent pas la partie. N’hébergez que sur un réseau de confiance, comme chez vous.</p><button class="go" data-a="net-host">Héberger</button><p style="margin-top:20px"><b>Rejoindre</b> : écrivez l’adresse affichée chez votre ami.</p>' : '<p>Un seul d’entre vous a besoin du jeu Windows : il ouvre « Plusieurs PC » et choisit « Héberger ». Les autres, sur le même réseau (même box), écrivent ici l’adresse affichée chez lui.</p>'}${field}<div class="row"><button ${app ? '' : 'class="go" '}data-a="net-join">Rejoindre</button><button data-a="close">Fermer</button></div>`, () => {});
    const f = $('net-ad'); if (f) f.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); this.act('join'); } else if (e.code === 'Escape') { e.preventDefault(); f.blur(); UI.close(); } });
  },
  invite() { const [a, ...l] = this.where.map(esc); return a ? `<p>Partie ouverte. Sur un autre PC du même réseau, ouvrez <b class="ad">http://${a}</b> dans un navigateur, ou écrivez cette adresse dans « Plusieurs PC » du jeu Windows.</p>${l.length ? `<p class="min">Autres adresses de ce PC : ${l.join(', ')}</p>` : ''}` : '<p>Ce PC n’est relié à aucun réseau.</p>'; },
  drawBar() { const e = $('salle'); e.hidden = !this.role; if (this.role) e.innerHTML = this.role === 'host' ? this.invite() + '<button data-a="net-unhost">Fermer la partie</button>' : '<p>Vous jouez chez un ami. Il choisit la zone et lance la plongée.</p><button data-a="net-quit">Quitter la partie</button>'; },
  act(a, el) { if (a === 'kick') { const s = joined[+el.dataset.i]; if (s && s.kind === 'net' && !s.gone) this.kick(s); G.mode = 'play'; UI.pause(); return; } const f = $('net-ad'), v = f ? f.value : ''; UI.back = null; $('panel').hidden = true; if (a === 'host') this.host(); else if (a === 'unhost') this.unhost(); else if (a === 'join') this.join(v); else if (a === 'quit') this.lost('Vous avez quitté la partie.'); },
};
/** Oxygène limité ? C'est l'hôte qui règle. */
const airOn = () => Net.role === 'guest' ? Net.air : G.opts.o2;
$('salle').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) UI.act(b.dataset.a, b); });
