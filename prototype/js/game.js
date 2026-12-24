// Simulation : plongeurs, objets, aspirateur, convoyeur, objets géants, crabes.
// update(dt) ne dessine rien : les tests l'appellent directement, sans rendu.
'use strict';

const G = {
  mode: 'lobby', seed: 0, time: 0, N: 1, credits: 0, owned: {}, total: 1, cleared: 0, combo: 0, comboT: 0, shake: 0, stats: null, contracts: [],
  opts: { o2: true, events: true, quality: true, sfx: .8, music: .5, manual: false },
  vac: { power: 2, max: 3, tank: [], cap: 30, fullT: 0, hose: 62 }, comp: { cat: {}, idle: 0, press: 0 },
  lvl(id) { return this.owned[id] || 0; }, get clean() { return this.cleared / this.total; },
};
let starting = false, items = [], giants = [], players = [], crabs = [];
const popups = [], joined = [];
const nozzle = { pos: V(-12, .7, BASE_Z - 5), dir: V(0, 0, -1), holder: null, on: false, clog: 0, sucking: false };
/** Pseudo du joueur (obligatoire pour plonger). Texte brut : passer par esc() avant tout innerHTML. */
const pname = i => (joined[i] && joined[i].name) || 'Plongeur';
const NORTH = V(0, 0, -1);

const capacity = () => [2, 4, 6, 9][G.lvl('sac')], grabRange = () => 2.4 * [1, 1.6, 2.2][G.lvl('pince')];
const maxO2 = () => 100 * (1 + .5 * G.lvl('o2')), speed = () => 9 * (1 + .15 * G.lvl('palmes'));
const price = u => { const l = G.lvl(u.id); return Math.round(u.cost * Math.pow(2.4, l) * (u.perso ? [1, 1, .85, .75, .75][G.N] : 1) / 5) * 5; };
const inBelt = p => p.x > BELT.x0 && p.x < BELT.x1 && Math.abs(p.z - BELT.z) < 1.2;
function applyUpgrades() { const v = G.vac; v.max = 3 + G.lvl('turbo'); v.cap = [30, 50, 80][G.lvl('cuve')]; v.hose = [62, 78, 100][G.lvl('cuve')]; v.power = Math.min(v.power, v.max); while (crabs.length < G.lvl('crabe')) makeCrab(crabs.length); }

// ---------- Mise en place d'une zone ----------
function makeItem(k, x, z, y) { const t = TYPES[k], it = { k, t, r: t.r, pos: V(x, y === undefined ? t.r + rnd(3) : y, z), vel: V(), state: 'free', spin: rnd(6), sc: rnd(.9, 1.15) }; items.push(it); return it; }
function bonusItem(k, x, z, y) { const old = items.find(i => i.k === k && i.state === 'gone'); if (old) { old.state = 'free'; old.pos.set(x, y, z); old.vel.set(0, 0, 0); old.life = old.val = undefined; old.thrown = null; old.by = old.part = null; old.forced = old.jamOk = false; return old; } return items.filter(i => i.k === k).length < TYPES[k].bonus ? makeItem(k, x, z, y) : null; }
/** net : zone décrite par l'hôte d'une partie en réseau (voir net.js), au lieu d'objets tirés au hasard. */
function loadZone(i, net) {
  const z = ZONES[i]; G.zi = i; G.seed = net ? net.seed : 1 + Math.floor(Math.random() * 2e9);
  items = []; giants.forEach(g => { freeTree(g.m); g.L.kill(); }); giants = []; popups.splice(0).forEach(p => p.L.kill()); if (decor) decor.cuts.forEach(c => c.L && c.L.kill());
  seeded(G.seed, () => buildZone(z)); const dens = G.mode === 'lobby' && !players.length && !starting ? 1 : DENSITY[G.N - 1];
  if (net) net.items.forEach(([k, sc]) => { makeItem(k, 0, 0, 0).sc = sc; }); else for (const [k, n] of Object.entries(z.items)) for (let j = 0; j < Math.round(n * dens); j++) { const [px, pz] = z.piles[Math.floor(rnd(z.piles.length))], a = rnd(TAU), d = Math.sqrt(rnd()) * 8; makeItem(k, clamp(px + Math.cos(a) * d, -36, 36), clamp(pz + Math.sin(a) * d, -36, 21), undefined); }
  for (const d of z.giants) { const [m, y, h] = GIANTS[d.kind](); scene.add(m); m.rotation.y = rnd(-.4, .4); const g = { ...d, m, y, h, pos: V(d.x, y, d.z), vel: V(), who: new Set(), alive: true, vis: 0 }; g.L = label('', () => g.alive && seen(g.pos, 13) ? V(g.pos.x, g.pos.y + g.h / 2 + .8, g.pos.z) : null, { cls: 'big' }); giants.push(g); }
  for (const c of decor.cuts) c.L = label('', () => c.alive && (c.soft ? c.hit : seen(c.pos, c.r + 8)) ? V(c.x, c.kind === 'epave' ? 6 : 4.4, c.z) : null, { cls: 'big' });
  G.total = items.length + giants.length + decor.cuts.reduce((s, c) => s + (c.give && !c.soft ? c.give[1] : 0), 0);
  G.cleared = G.time = G.combo = G.comboT = 0; G.vac.tank = []; G.vac.power = 2; G.comp = { cat: {}, idle: 0, press: 0 }; BELT.jam = null;
  Object.assign(nozzle, { holder: null, on: false, clog: 0, sucking: false }); nozzle.pos.set(-12, .7, BASE_Z - 5);
  G.stats = { lots: 0, octo: 0, broken: 0, vac: 0, bestCombo: 0, dunk: 0, fastGiant: 0, half: 0, sucked: 0, kelp: 0, whale: 0, cubes: 0, sold: 0, crab: 0 };
  Events.reset(); updateGrime(items, 0, 1); if (!net) for (let k = 0; k < 40; k++) physics(.03);
}
function erasePlayer(p) { freeTree(p.g); p.L.kill(); if (p.H) p.H.kill(); }
function clearPlayers() { players.forEach(erasePlayer); players = []; Net.locate(); crabs.forEach(c => freeTree(c.m)); crabs = []; }
function startZone(i) {
  Net.tidy(); G.N = Math.max(1, joined.length); starting = true; clearPlayers();
  loadZone(i); joined.forEach((s, k) => makePlayer(k, s)); applyUpgrades(); starting = false;
  const pool = CONTRACTS.filter(c => (!c.multi || G.N > 1) && (!c.needs || c.needs(G)) && !(c.id === 'poulpe' && !G.opts.events)); G.contracts = [];
  while (G.contracts.length < 3) { const c = pool.splice(Math.floor(rnd(pool.length)), 1)[0]; G.contracts.push({ c, v: 0, ok: false, ko: false }); }
  G.mode = 'play'; Sound.music = zone.music; Sound.step = 0; UI.radio(RADIO[zone.id], true); UI.start();
}

// ---------- Plongeurs ----------
function makePlayer(idx, input) {
  const g = new THREE.Group(), b = new THREE.Group(), c = COLORS[idx], dk = new THREE.Color(c).multiplyScalar(.55).getHex(); g.add(b);
  b.add(solid([[sph(.62, 14, 12), c, 0, -.1, 0, 0, 0, 0, 1, 1.15, .92], [tor(.5, .1, 8, 18), dk, 0, .38, 0, Math.PI / 2], [box(.9, .18, .8), dk, 0, -.35, 0], [box(.22, .24, .12), 0xffe9c4, 0, -.35, .56], [cyl(.24, .24, .9), 0xffc21a, .26, .02, -.62], [cyl(.24, .24, .9), 0xffc21a, -.26, .02, -.62], [cyl(.1, .1, .3), 0x3b4a57, 0, .5, -.6, 0, 0, Math.PI / 2, 1, 2.4, 1]]));
  const head = new THREE.Group(); head.position.y = .86; b.add(head);
  head.add(solid([[sph(.64, 18, 14), 0xf4f7f8], [tor(.43, .1, 8, 22), c, 0, .02, .43], [cyl(.16, .16, .2), c, .62, 0, 0, 0, 0, Math.PI / 2], [cyl(.16, .16, .2), c, -.62, 0, 0, 0, 0, Math.PI / 2], [cyl(.09, .12, .3), 0x3b4a57, 0, .68], [sph(.16, 10, 8), 0xfff2a8, 0, .55, .38], [cyl(.42, .42, .1, 22), 0x0d3a4c, 0, .02, .47, Math.PI / 2]]));
  const eyes = [-.16, .16].map(x => { const e = new THREE.Group(); e.position.set(x, .05, .55); e.add(solid([[sph(.13, 10, 8), 0xffffff, 0, 0, 0, 0, 0, 0, 1, 1.25, .5], [sph(.065, 8, 6), 0x0b1c24, 0, 0, .06]], MATGLOW, false)); head.add(e); return e; });
  const limb = (x, y, parts) => { const l = new THREE.Group(); l.position.set(x, y, 0); l.add(solid(parts)); b.add(l); return l; };
  const arms = [-1, 1].map(s => limb(s * .6, .15, [[cyl(.15, .17, .6), c, 0, -.25], [sph(.2, 8, 7), 0xffe9c4, 0, -.6]]));
  const legs = [-1, 1].map(s => limb(s * .26, -.7, [[cyl(.18, .16, .5), dk, 0, -.2], [box(.42, .1, .95), 0xffe9c4, 0, -.48, .26]]));
  const p = { idx, input, g, b, head, eyes, arms, legs, pos: V((idx - (G.N - 1) / 2) * 3, 1.6, BASE_Z - 7), vel: V(), face: NORTH.clone(), intent: V(), held: [], handle: null, stun: 0, ko: 0, o2: maxO2(), dash: 0, dashCd: 0, cut: null, pg: false, pa: false, ph: false, kick: 0, tilt: 0, st: { sold: 0, sucked: 0, broken: 0, ko: 0, dist: 0 } };
  if (zone.dark) { p.lamp = new THREE.SpotLight(0xe6f6ff, [230, 420, 800][G.lvl('lampe')], [22, 32, 46][G.lvl('lampe')], [.55, .66, .8][G.lvl('lampe')], .55, 1.25); p.lamp.position.set(0, 2.6, -.5); p.lamp.target.position.set(0, -1, 7); g.add(p.lamp, p.lamp.target); const h = new THREE.PointLight(COLORS[idx], 7, 9, 1.4); h.position.y = 2; g.add(h); }
  scene.add(g); p.L = label(pname(idx), () => V(p.pos.x, p.pos.y + 2, p.pos.z), { cls: 'who' }); p.L.d.style.setProperty('--c', hex(c)); players.push(p); Net.locate(); return p;
}
function near(pos, r) { return players.some(p => dXZ(p.pos, pos) < r); }
/** Plongeurs que cet écran suit : tous sur un même PC, seulement ceux d'ici en réseau. */
const here = () => Net.role && Net.locals.length ? Net.locals : players;
const seen = (pos, r) => here().some(p => dXZ(p.pos, pos) < r);
function release(p, spill) {
  if (nozzle.holder === p) { nozzle.holder = null; nozzle.on = false; }
  if (p.handle) { p.handle.who.delete(p); p.handle = null; }
  if (spill) { for (const it of p.held) { it.state = 'free'; it.vel.set(rnd(-4, 4), 3, rnd(-4, 4)); it.thrown = null; } p.held = []; }
}
function hurt(p, t, why) { if (p.stun > 0 || p.ko > 0) return false; release(p, true); p.stun = t; Sound.tone(420, .35, 'sine', .14, -260); if (why) UI.toast(why); return true; }

// ---------- Ventes ----------
function popup(txt, at, cls) { const p = { p: at.clone(), life: 1.3 }; p.L = label(txt, () => p.p, { cls: 'pop ' + (cls || '') }); popups.push(p); }
// Ventes rapprochées au même endroit : une seule étiquette qui grossit, sinon elles s'empilent et ne se lisent plus.
let lastPop = null;
function gainPop(v, at, hot) {
  const q = lastPop; if (q && popups.includes(q) && G.time >= q.t0 && G.time - q.t0 < 1.1 && dXZ(q.p, at) < 5) { q.sum += v; q.hot = q.hot || hot; q.p.y = at.y; q.life = 1.3; q.L.set(`+${q.sum} ₡`); q.L.d.classList.toggle('hot', q.hot); return; }
  popup(`+${v} ₡`, at, hot ? 'hot' : ''); lastPop = Object.assign(popups[popups.length - 1], { t0: G.time, sum: v, hot });
}
/** who : le vendeur. Un cube compacté (it.part) est partagé entre ceux qui l'ont rempli. */
function sell(it, at, who, mult = 1) {
  let v = (it.val === undefined ? it.t.val : it.val) * mult; const ev = Events.boost === it.t.cat; if (ev) v *= 3; v = Math.round(v);
  G.combo++; G.comboT = 1.6; G.stats.bestCombo = Math.max(G.stats.bestCombo, G.combo); G.stats.sold++; G.credits += v; if (it.part) it.part.forEach((x, p) => { p.st.sold += v * x; }); else if (who) who.st.sold += v; if (it.k === 'cube') G.stats.cubes++;
  Sound.tone(440 * Math.pow(2, Math.min(G.combo, 28) / 14), .09, 'triangle', .09); gainPop(v, at, ev || mult > 1); burst(at, 4, 0xffd94a, 4, .11); clearItem(it);
}
function clearItem(it) { if (it.state === 'gone') return; it.state = 'gone'; if (!it.t.bonus) { G.cleared++; if (!G.stats.half && G.clean >= .5) G.stats.half = 1; } }
function sellHeld(p) {
  const same = p.held.length > 2 && p.held.every(i => i.t.cat === p.held[0].t.cat), at = COMPTOIR.clone().setY(3.6);
  if (same) { G.stats.lots++; UI.toast(`Lot de ${CATS[p.held[0].t.cat].nom} : ×1,5`); Sound.jingle(); }
  p.held.forEach((it, i) => { at.x = COMPTOIR.x + (i - p.held.length / 2) * .8; sell(it, at, p, same ? 1.5 : 1); }); p.held = [];
}

// ---------- Interactions ----------
/** Ce que « attraper » ferait maintenant : [priorité, action, libellé]. Sert aussi à afficher l'aide. */
function grabOption(p) {
  if (nozzle.holder === p) return [0, () => release(p), 'Lâcher la buse'];
  if (p.handle) return [0, () => release(p), 'Lâcher'];
  const o = [], d = v => dXZ(p.pos, v), empty = !p.held.length;
  for (const q of players) if (q !== p && q.ko > 0 && d(q.pos) < 3.2) o.push([-9, () => { q.ko = 0; q.o2 = maxO2() * .5; puff(q.pos, 14); Sound.jingle(); UI.toast(`${pname(p.idx)} a sauvé ${pname(q.idx)}`); }, 'Secourir']);
  Events.grabs(p, o);
  if (BELT.jam && d(BELT.jam.pos) < 3.4) o.push([d(BELT.jam.pos) - 3, () => { BELT.jam.jamOk = true; BELT.jam = null; Sound.tone(300, .15, 'square', .08, 300); }, 'Débloquer le tapis']);
  if (p.held.length && d(COMPTOIR) < 4.8) o.push([-1, () => sellHeld(p), 'Vendre']);
  if (d(LEVER) < 2.6) o.push([d(LEVER), dumpTank, 'Vider la cuve']);
  for (const q of pads) if (d(q.p) < 1.9) o.push([d(q.p) - .5, () => buy(q.u), 'Acheter']);
  if (empty && !nozzle.holder && d(nozzle.pos) < 2.8) o.push([d(nozzle.pos) - .6, () => { nozzle.holder = p; }, 'Prendre la buse']);
  if (empty) for (const g of giants) if (g.alive && d(g.pos) < 4.2) o.push([d(g.pos) - 2, () => { if (locked(g)) { UI.toast(g.whale ? 'Coupez les trois filets pour la libérer' : 'Il faut d’abord couper les chaînes'); return; } g.who.add(p); p.handle = g; Sound.tone(180, .15, 'square', .06); }, 'Porter']);
  if (p.held.length < capacity()) { let best = null, bd = grabRange() + .3; for (const it of items) if (it.state === 'free') { const x = d(it.pos) - it.r * .4; if (x < bd) { bd = x; best = it; } } if (best) o.push([bd + .2, () => { best.state = 'held'; p.held.push(best); Sound.tone(620 + p.held.length * 70, .07, 'sine', .1, 220); puff(best.pos, 3, 1.5, .12); }, best.t.nom, best]); }
  if (!o.length) return empty ? null : [0, () => { for (const it of p.held.splice(0)) drop(it, p, false); }, 'Poser', null, true];
  return o.sort((a, b) => a[0] - b[0])[0];
}
const locked = g => g.chains && decor.cuts.some(c => (c.kind === 'chaine' || c.kind === 'filet') && c.alive);
/** Touffe d'algues assez haute pour gêner à cet endroit, sinon undefined. */
const kelpAt = pos => decor.cuts.find(c => c.soft && c.alive && c.grow > .5 && dXZ(pos, c.pos) < c.r);
function cutTarget(p) { if (p.held.length || p.handle || nozzle.holder === p) return null; let b = null, bd = 2.6; for (const c of decor.cuts) if (c.alive) { const d = dXZ(p.pos, c.pos) - c.r; if (d < bd && (!c.soft || d < .6)) { bd = d; b = c; } } return b; }
function onAct(p) {
  if (nozzle.holder === p) {
    if (nozzle.clog > 0) { nozzle.clog--; Sound.tone(nozzle.clog ? 160 : 600, .12, 'square', .09); puff(nozzle.pos, 5, 2); if (!nozzle.clog) UI.toast('Tuyau débouché'); return; }
    nozzle.on = !nozzle.on; Sound.tone(nozzle.on ? 240 : 180, .12, 'square', .05, nozzle.on ? 120 : -80); return;
  }
  if (dXZ(p.pos, CONSOLE) < 2.8) { const v = G.vac; v.power = v.power % v.max + 1; Sound.tone(200 + v.power * 90, .1, 'square', .06); UI.toast(`Puissance ${v.power}` + (v.power >= 4 ? ' : attention aux collègues' : '')); return; }
  if (p.held.length) { drop(p.held.pop(), p, true); Sound.tone(300, .12, 'sine', .1, 260); return; }
  if (cutTarget(p) || p.handle || p.dashCd > 0) return;
  p.dash = .22; p.dashCd = .9; p.o2 -= 1.5; p.vel.addScaledVector(p.face, 20 + 3 * G.lvl('palmes')); puff(p.pos, 9, 2.5); Sound.hiss(.22, 1400, .12);
}
function drop(it, p, thrown) { it.state = 'free'; it.pos.copy(p.pos).addScaledVector(p.face, 1.3); it.pos.y += .5; it.vel.copy(p.face).multiplyScalar(thrown ? 21 : 2); it.vel.y = thrown ? 3.4 : 0; it.thrown = thrown ? p : null; }
function dumpTank() {
  const v = G.vac; if (!v.tank.length) { UI.toast('La cuve est vide'); return false; }
  v.tank.forEach((it, i) => { it.state = 'belt'; it.bx = BELT.x0 - i * .42; it.jamOk = false; }); v.tank = []; v.fullT = 0; Base.arm.userData.t = .5; Sound.hiss(.5, 700, .25); Sound.tone(140, .2, 'square', .08); return true;
}
function tuneLamps() { const l = G.lvl('lampe'); for (const p of players) if (p.lamp) { p.lamp.intensity = [230, 420, 800][l]; p.lamp.distance = [22, 32, 46][l]; p.lamp.angle = [.55, .66, .8][l]; } }
function buy(u) {
  const l = G.lvl(u.id); if (l >= u.max) { UI.toast(`${u.nom} : niveau maximum`); return; }
  const c = price(u); if (G.credits < c) { UI.toast(`Il manque ${Math.ceil(c - G.credits)} ₡`); Sound.tone(160, .2, 'square', .06, -40); return; }
  G.credits -= c; G.owned[u.id] = l + 1; applyUpgrades(); UI.toast(`${u.nom} : ${u.desc[l]}`); Sound.jingle(); const pd = pads.find(q => q.u === u); burst(pd.p.clone().setY(1), 26, 0xffd94a, 8);
  if (u.id === 'o2') players.forEach(p => p.o2 = maxO2()); if (u.id === 'lampe') tuneLamps(); Save.write();
}

// ---------- Mises à jour ----------
function updatePlayers(dt) {
  const T = G.time;
  for (const p of players) {
    const i = p.ai ? p.ai(p) : readInput(p.input), can = p.stun <= 0 && p.ko <= 0;
    p.stun = Math.max(0, p.stun - dt); p.dash = Math.max(0, p.dash - dt); p.dashCd = Math.max(0, p.dashCd - dt);
    if (can) { if (i.grab && !p.pg) { const o = grabOption(p); if (o) o[1](); } if (i.act && !p.pa) onAct(p); }
    if (i.honk && !p.ph) { Sound.honk(p.idx); popup('Ohé !', V(p.pos.x, p.pos.y + 2.4, p.pos.z), 'hot'); puff(p.pos, 8, 2); }
    // Découpe
    p.cut = can && i.act ? cutTarget(p) : null;
    if (p.cut) { const c = p.cut; c.hit = .15; c.hp -= dt * 10 * (1 + .25 * (players.filter(q => q.cut === c).length - 1)); p.face.set(c.x - p.pos.x, 0, c.z - p.pos.z).normalize(); if (Math.random() < dt * 40) burst(V(p.pos.x + p.face.x * 1.4, 1.6, p.pos.z + p.face.z * 1.4), 2, 0xffc04a, 7, .1); if (Math.random() < dt * 14) Sound.tone(rnd(900, 1700), .05, 'sawtooth', .025); if (c.hp <= 0) breakCut(c); }
    p.pg = i.grab; p.pa = i.act; p.ph = i.honk;
    let ix = i.x, iz = i.z; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    p.intent.set(can ? ix : 0, 0, can ? iz : 0);
    let s = speed(); if (p.handle || !can || p.cut) s = 0; if (nozzle.holder === p) s *= .6; s /= 1 + .06 * p.held.length;
    const kelp = kelpAt(p.pos); if (kelp && !p.dash) s *= .45; if (kelp && !p.kelp && T > (p.kelpT || 0)) { p.kelpT = T + 25; UI.toast(`${pname(p.idx)} s’emmêle : maintenez « action » pour couper`); } p.kelp = !!kelp;
    if (l > .1 && can) { p.vel.x += ix * s * dt * 5.5; p.vel.z += iz * s * dt * 5.5; if (!p.cut) p.face.lerp(tv.set(ix, 0, iz).normalize(), 1 - Math.pow(.0001, dt)); if (p.face.lengthSq() < .01) p.face.set(ix, 0, iz); p.face.normalize(); }
    for (const c of zone.currents) if (p.pos.z > c.z0 && p.pos.z < c.z1) p.vel.x += c.fx * .5 * dt;
    p.vel.multiplyScalar(Math.pow(.02, dt)); p.st.dist += Math.hypot(p.vel.x, p.vel.z) * dt; p.pos.addScaledVector(p.vel, dt); p.pos.y = lerp(p.pos.y, (p.ko > 0 ? 4 : 1.6) + Math.sin(T * 2 + p.idx) * .15, 1 - Math.pow(.05, dt));
    p.pos.x = clamp(p.pos.x, -ARENA, ARENA); p.pos.z = clamp(p.pos.z, -ARENA, SOUTH - 1); if (!p.handle) collide(p.pos, .7);
    if (nozzle.holder === p) { const d = dXZ(p.pos, TANK), H = G.vac.hose; if (d > H) { p.pos.x = TANK.x + (p.pos.x - TANK.x) * H / d; p.pos.z = TANK.z + (p.pos.z - TANK.z) * H / d; if (!p.hoseMsg) { p.hoseMsg = true; UI.toast('Tuyau tendu au maximum'); } } else if (d < H - 3) p.hoseMsg = false; }
    // Oxygène
    if (p.ko > 0) { p.ko -= dt; if (p.ko <= 0) { p.pos.set(rnd(-3, 3), 1.6, BASE_Z - 6); p.vel.set(0, 0, 0); p.o2 = maxO2(); puff(p.pos, 16); } }
    else {
      const safe = p.pos.z > BASE_Z - 7 || zone.bubbles.some(b => Math.hypot(p.pos.x - b[0], p.pos.z - b[1]) < 3.2); const lava = (zone.lava || []).some(b => Math.hypot(p.pos.x - b[0], p.pos.z - b[1]) < b[2] + .5);
      if (safe || !G.opts.o2) p.o2 = Math.min(maxO2(), p.o2 + 55 * dt); else p.o2 -= dt * (lava ? 14 : 1); if (lava && Math.random() < dt * 20) puff(p.pos, 1);
      if (p.o2 < 20 && Math.floor(p.o2 / 3) !== Math.floor((p.o2 + dt) / 3)) Sound.tone(880, .08, 'square', .05);
      if (p.o2 <= 0) { release(p, true); p.ko = G.N > 1 ? 8 : 2.5; p.st.ko++; UI.toast(G.N > 1 ? `${pname(p.idx)} est à sec : « attraper » pour secourir` : 'À sec ! Retour à la base'); Sound.tone(500, .9, 'sine', .15, -420); puff(p.pos, 24); }
    }
    p.held.forEach((it, k) => { const a = k * 2.4 + T * .6, r = k ? .55 : 0; it.pos.lerp(tv.set(p.pos.x + Math.cos(a) * r, p.pos.y + 2.1 + Math.floor(k / 3) * .8, p.pos.z + Math.sin(a) * r), 1 - Math.pow(.0005, dt)); });
    p.opt = can ? grabOption(p) : null;
  }
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) { const a = players[i], b = players[j], d = dXZ(a.pos, b.pos); if (d < 1.4 && d > 0 && !a.handle && !b.handle) { const k = (1.4 - d) / 2 / d, x = (a.pos.x - b.pos.x) * k, z = (a.pos.z - b.pos.z) * k; a.pos.x += x; a.pos.z += z; b.pos.x -= x; b.pos.z -= z; if (a.dash) b.vel.addScaledVector(a.face, 9); if (b.dash) a.vel.addScaledVector(b.face, 9); } }
}
function solids(f) { for (const c of decor.cuts) if (c.alive && !c.soft) f(c.x, c.z, c.r); if (zone.volcano) f(zone.volcano.x, zone.volcano.z, zone.volcano.r); f(TANK.x, TANK.z, 2.4); }
function collide(p, r) { solids((x, z, R) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = R + r; if (d < m) { const k = d > .01 ? m / d : 1; p.x = x + (d > .01 ? dx * k : m); p.z = z + dz * k; } }); }
function breakCut(c) {
  c.alive = false; c.m.visible = false;
  if (c.soft) { c.wait = 28 + 40 * G.clean; c.hit = 0; G.stats.kelp++; puff(c.pos.clone().setY(2), 24, 5, .3); burst(c.pos.clone().setY(2), 26, 0x9ccc3a, 8); Sound.hiss(.25, 900, .15); for (let i = 0; i < c.give[1]; i++) { const it = bonusItem(c.give[0], c.x + rnd(-1.5, 1.5), c.z + rnd(-1.5, 1.5), rnd(1, 3)); if (it) it.life = 45; } return; }
  c.L.kill(); G.shake = .8; Sound.boom(); puff(c.pos.clone().setY(2), 60, 8, .4); burst(c.pos.clone().setY(2), 40, 0xffc04a, 12);
  if (c.give) { for (let i = 0; i < c.give[1]; i++) { const it = makeItem(c.give[0], c.x + rnd(-c.r, c.r) * .7, c.z + rnd(-c.r, c.r) * .7, rnd(1, 5)); it.vel.set(rnd(-8, 8), rnd(2, 7), rnd(-8, 8)); } UI.toast(`${c.nom} : en morceaux`); }
  else { const g = giants.find(g => g.chains), net = c.kind === 'filet'; if (locked(g)) UI.toast(net ? 'Filet coupé' : 'Chaîne coupée'); else if (g.whale) freeWhale(g); else UI.toast('La Nautilette est libre !'); }
}
/** La baleine ne se vend pas : une fois libre, elle paie sa prime et s'en va (animation dans draw). */
function freeWhale(g) {
  g.alive = false; g.away = .01; g.m.userData.net.visible = false; G.credits += g.val; G.cleared++; G.stats.whale = 1; if (!G.stats.half && G.clean >= .5) G.stats.half = 1;
  popup(`+${g.val} ₡`, g.pos.clone().setY(6), 'huge'); burst(g.pos.clone().setY(3), 70, 0x9fe8ff, 12, .22); puff(g.pos, 50, 7, .4); G.shake = .5; Sound.fanfare(); Sound.tone(150, 1.6, 'sine', .18, 160); UI.toast('La baleine est libre !');
}
/** Repousse des algues. Elle s'arrête quand la zone est presque propre, pour ne pas cacher les derniers déchets. */
function updateKelp(dt) {
  for (const c of decor.cuts) if (c.soft) {
    if (c.alive) c.grow = Math.min(1, c.grow + dt / 10);
    else if (G.clean < .9 && (c.wait -= dt) <= 0) { c.alive = c.m.visible = true; c.hp = c.max; c.grow = .05; }
  }
}
function giantLabel(g, n) { const need = Math.min(g.need, G.N); g.L.set(locked(g) ? `${g.nom} · ${g.whale ? 'coupez les filets' : 'enchaînée'}` : `${g.nom} · ${n}/${need} porteur${need > 1 ? 's' : ''} · ${g.val} ₡`); }
function updateGiants(dt) {
  for (const g of giants) {
    if (!g.alive) continue; const n = g.who.size, need = Math.min(g.need, G.N), dir = V(); for (const p of g.who) dir.add(p.intent); if (n) dir.divideScalar(n);
    let f = n ? Math.min(1, n / need) * (.4 + .6 * Math.min(1, n / g.need)) : 0; f = Math.min(1.1, f * (1 + .4 * G.lvl('ballons')));
    let dis = 0; for (const p of g.who) if (p.intent.lengthSq() > .1) dis += Math.max(0, .8 - p.intent.dot(dir)); g.m.rotation.y += dis * dt * 1.4;
    if (n && kelpAt(g.pos)) f *= .55; g.vel.addScaledVector(dir, f * 34 * dt); g.vel.multiplyScalar(Math.pow(.02, dt)); g.pos.addScaledVector(g.vel, dt); g.pos.x = clamp(g.pos.x, -ARENA + 1, ARENA - 1); g.pos.z = clamp(g.pos.z, -ARENA + 1, SOUTH - 2); if (n) collide(g.pos, 1.6);
    g.vis = lerp(g.vis, n ? .9 + G.lvl('ballons') * .5 + Math.sin(G.time * 3) * .12 : 0, 1 - Math.pow(.02, dt)); g.pos.y = g.y + g.vis;
    let k = 0; for (const p of g.who) { const a = k++ / n * TAU + g.m.rotation.y; p.pos.x = g.pos.x + Math.cos(a) * 3; p.pos.z = g.pos.z + Math.sin(a) * 3; p.face.set(g.pos.x - p.pos.x, 0, g.pos.z - p.pos.z).normalize(); }
    if (n && g.vel.lengthSq() > 4 && Math.random() < dt * 10) puff(tv.set(g.pos.x, .4, g.pos.z), 1, 2);
    giantLabel(g, n);
    if (dXZ(g.pos, COMPTOIR) < 6) {
      g.alive = false; g.m.visible = false; for (const p of g.who) { p.handle = null; p.st.sold += g.val / n; } g.who.clear(); G.credits += g.val; G.cleared++; if (G.time < 240) G.stats.fastGiant = 1; if (!G.stats.half && G.clean >= .5) G.stats.half = 1;
      popup(`+${g.val} ₡`, COMPTOIR.clone().setY(5), 'huge'); burst(COMPTOIR.clone().setY(3), 90, 0xffd94a, 14, .22); G.shake = .5; Sound.fanfare(); UI.toast(`${g.nom} : livraison réussie`);
    }
  }
}
function aimNozzle(h) { const n = nozzle; n.dir.copy(h.face); n.pos.copy(h.pos).addScaledVector(h.face, 1.6); n.pos.y = h.pos.y - .2; }
const suckRange = () => 2.9 + G.vac.power * 1.05;
function suckBubbles(dt) { const n = nozzle, R = n.R; if (Math.random() < dt * 26) { const a = rnd(-.5, .5), d = rnd(R * .4, R), x = n.dir.x * Math.cos(a) - n.dir.z * Math.sin(a), z = n.dir.z * Math.cos(a) + n.dir.x * Math.sin(a); Bub.add(n.pos.x + x * d, rnd(.4, 2.4), n.pos.z + z * d, -x * 14, 0, -z * 14, .1, .5); } }
function updateVacuum(dt) {
  const v = G.vac, n = nozzle, h = n.holder, full = v.tank.length >= v.cap; if (h) aimNozzle(h); else n.pos.y = Math.max(.7, n.pos.y - dt * 2);
  n.sucking = !!(h && n.on && !n.clog && !full);
  if (n.sucking && kelpAt(n.pos)) { n.kelp = (n.kelp || 0) + dt; if (n.kelp > 3) { n.kelp = 0; n.clog = 3; n.sucking = false; UI.toast('Algues dans la buse : tapez « action » trois fois'); Sound.tone(110, .35, 'square', .1); } } else n.kelp = Math.max(0, (n.kelp || 0) - dt);
  const R = n.R = suckRange();
  if (n.sucking) {
    for (const it of items) {
      if (it.state !== 'free') continue; const dx = it.pos.x - n.pos.x, dy = (it.pos.y - n.pos.y) * .6, dz = it.pos.z - n.pos.z, d = Math.hypot(dx, dy, dz) || .01; if (d > R + 1) continue; if ((dx * n.dir.x + dz * n.dir.z) / d < .35 && d > 1.6) continue;
      const a = -(v.power * 6 + 9) * dt * (1.5 - d / (R + 1)) / d; it.vel.x += dx * a; it.vel.y += dy * a; it.vel.z += dz * a;
      if (d < 1.35) {
        if (it.t.clog && !it.forced) { it.forced = true; n.clog = 3; it.vel.set(0, 0, 0); UI.toast(it.t.nom + ' coincé : tapez « action » trois fois'); Sound.tone(110, .35, 'square', .1); break; }
        if (it.t.fragile && v.power >= 4) { clearItem(it); G.stats.broken++; h.st.broken++; burst(it.pos, 18, 0xffd94a, 8); Sound.tone(1200, .25, 'sawtooth', .07, -1000); UI.toast(`${it.t.nom} en miettes : trop puissant`); continue; }
        if (it.t.boom && v.power >= 4) { it.boomT = (it.boomT || 0) + 1; if (it.boomT === 1) { blast(it.pos, 9, 16); UI.toast('Baril instable : baissez la puissance'); break; } }
        it.state = 'tank'; it.by = h; v.tank.push(it); G.stats.vac++; n.bulge = 1; if (G.time - (v.last || 0) > .05) { v.last = G.time; Sound.tone(180 + rnd(90), .07, 'sine', .08, 420); }
        if (v.tank.length >= v.cap) { v.fullT = 0; UI.toast('Cuve pleine : tirez le levier'); Sound.tone(700, .2, 'square', .06); break; }
      }
    }
    if (v.power >= 4) for (const p of players) { if (p === h || p.stun > 0 || p.handle || p.ko > 0) continue; const d = dXZ(p.pos, n.pos); if (d > R) continue; const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z; if (dx * n.dir.x + dz * n.dir.z < 0) continue; const a = -(v.power - 3) * 22 * dt / Math.max(d, .1); p.vel.x += dx * a; p.vel.z += dz * a; if (d < 1.7) { release(p, true); p.pos.set(TANK.x + rnd(-1, 1), 5, TANK.z - 3.5); p.vel.set(rnd(-5, 5), 0, -16); p.stun = 1.6; h.st.sucked++; G.stats.sucked++; UI.toast(`${pname(p.idx)} : recyclage réussi`); Sound.tone(500, .7, 'sine', .2, -420); puff(p.pos, 20); } }
    suckBubbles(dt);
  }
  // Bob vide la cuve quand personne ne s'en charge.
  if (v.tank.length) { v.fullT += dt; if (!near(LEVER, 2.8) && v.fullT > (full ? 2.5 : !n.on || v.tank.length > 12 ? 5 : 10)) dumpTank(); } else v.fullT = 0;
}
function blast(at, R, pow) { for (const it of items) if (it.state === 'free') { const d = Math.max(.5, dXZ(it.pos, at)); if (d < R) { const k = pow * (1 - d / R) / d; it.vel.x += (it.pos.x - at.x) * k; it.vel.z += (it.pos.z - at.z) * k; it.vel.y += pow * .5 * (1 - d / R); } } for (const p of players) { const d = Math.max(.5, dXZ(p.pos, at)); if (d < R * .7 && p.ko <= 0) { p.vel.x += (p.pos.x - at.x) / d * pow; p.vel.z += (p.pos.z - at.z) / d * pow; hurt(p, .7); } } G.shake = Math.max(G.shake, .6); Sound.boom(); puff(tv.copy(at).setY(1), 40, 9, .35); }
const beltSpeed = () => [3.4, 6.8, 10][G.lvl('tapis')] * (BELT.jam ? 0 : 1);
function updateBelt(dt) {
  const v = beltSpeed(), c = G.comp, lv = G.lvl('compact'); BELT.off = (BELT.off || 0) + v * dt; c.idle += dt; c.press = Math.max(0, c.press - dt * 3);
  for (const it of items) {
    if (it.state !== 'belt') continue; const was = it.bx; it.bx += v * dt;
    if (it.t.clog && !BELT.jam && !it.jamOk && was < -1 && it.bx >= -1) { it.jamOk = Math.random() < .35; if (!it.jamOk) { BELT.jam = it; UI.toast(`${it.t.nom} coincé : le tapis est bloqué`); Sound.tone(130, .4, 'square', .09); } }
    it.pos.set(Math.max(BELT.x0 - .4, it.bx), it.bx < BELT.x0 ? 1 : .55 + it.r * .8, BELT.z + Math.sin(it.spin * 7) * .4); it.vis = it.bx > BELT.x0 - .6;
    if (lv && it.k !== 'cube' && !it.t.fragile && it.t.cat !== 'precieux' && was < CX && it.bx >= CX) { (c.cat[it.t.cat] = c.cat[it.t.cat] || []).push([it.t.val, it.by]); c.idle = 0; clearItem(it); if (c.cat[it.t.cat].length >= 6) emitCube(it.t.cat, lv > 1 ? 2 : 1.5); continue; }
    if (it.bx >= BELT.x1) sell(it, COMPTOIR.clone().setY(3.6).add(V(rnd(-1, 1), 0, 0)), it.by);
  }
  if (c.idle > 4) for (const k in c.cat) if (c.cat[k].length) emitCube(k, 1);
}
function emitCube(cat, mult) { const a = G.comp.cat[cat], it = bonusItem('cube', CX, BELT.z, 1); G.comp.cat[cat] = []; const tot = a.reduce((s, [v]) => s + v, 0), val = Math.round(tot * mult), part = new Map(); for (const [v, p] of a) if (p) part.set(p, (part.get(p) || 0) + v / tot); if (!it) { G.credits += val; return; } it.state = 'belt'; it.bx = CX + .1; it.jamOk = true; it.val = val; it.part = part; G.comp.press = 1; Sound.tone(90, .14, 'square', .14, -30); G.shake = Math.max(G.shake, .08); }

const grid = new Map(), key = (x, z) => (Math.floor(x / 2) + 64) * 256 + Math.floor(z / 2) + 64;
function physics(dt) {
  const mag = G.lvl('aimant'), mr = mag * 4 + 2, dr = Math.pow(.15, dt), fr = Math.pow(.02, dt), kd = Math.pow(.12, dt), kelp = decor.cuts.filter(c => c.soft && c.alive && c.grow > .5); grid.clear();
  for (const it of items) {
    if (it.state !== 'free') continue; const p = it.pos, v = it.vel, t = it.t;
    if (it.life !== undefined && (it.life -= dt) <= 0) { it.state = 'gone'; continue; }
    if (t.float) v.y += (t.float + Math.sin(G.time * .8 + it.sc * 40) * .5 - p.y) * 3 * dt; else v.y -= t.sink * 7 * dt;
    for (const c of zone.currents) if (p.z > c.z0 && p.z < c.z1) v.x += c.fx * dt * (t.float ? 1.4 : p.y > it.r + .3 ? 1 : .25);
    for (const b of zone.bubbles) if (Math.hypot(p.x - b[0], p.z - b[1]) < 2) { v.y += 11 * dt; v.x += (p.x - b[0]) * dt * 3; v.z += (p.z - b[1]) * dt * 3; }
    if (mag && t.cat === 'metal') for (const q of players) { const dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz); if (d < mr && d > 1.8 && nozzle.holder !== q) { v.x += dx / d * 26 * dt; v.z += dz / d * 26 * dt; } }
    for (const c of kelp) if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 < c.r * c.r) { v.x *= kd; v.z *= kd; }
    v.multiplyScalar(dr); const s = v.length(); if (s > 34) v.multiplyScalar(34 / s); p.addScaledVector(v, dt);
    if (p.y < it.r) { p.y = it.r; if (v.y < 0) v.y *= -.3; v.x *= fr; v.z *= fr; } if (p.y > 12) { p.y = 12; v.y = 0; }
    if (Math.abs(p.x) > ARENA - 1) { p.x = Math.sign(p.x) * (ARENA - 1); v.x *= -.5; } if (p.z < 1 - ARENA) { p.z = 1 - ARENA; v.z *= -.5; } if (p.z > SOUTH - 2) { p.z = SOUTH - 2; v.z *= -.5; }
    collide(p, it.r * .8);
    if (G.mode === 'play') {
      if (Math.abs(p.x - COMPTOIR.x) < 3.2 && Math.abs(p.z - COMPTOIR.z) < 2.6 && p.y < 5) { if (it.thrown) G.stats.dunk++; sell(it, tv.copy(COMPTOIR).setY(3.8).clone(), it.thrown); continue; }
      if (inBelt(p) && p.y < 1.8 + it.r) { it.state = 'belt'; it.bx = p.x; it.by = it.thrown; it.jamOk = false; continue; }
    }
    const k = key(p.x, p.z), a = grid.get(k); if (a) a.push(it); else grid.set(k, [it]);
  }
  for (const [k, a] of grid) for (const o of [0, 1, 256, 257, 255]) { const b = o ? grid.get(k + o) : a; if (!b) continue; for (let i = 0; i < a.length; i++) for (let j = o ? 0 : i + 1; j < b.length; j++) { const A = a[i], B = b[j], dx = A.pos.x - B.pos.x, dy = A.pos.y - B.pos.y, dz = A.pos.z - B.pos.z, rr = (A.r + B.r) * .92, d2 = dx * dx + dy * dy + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), q = (rr - d) / d * .4; A.pos.x += dx * q; A.pos.y += dy * q; A.pos.z += dz * q; B.pos.x -= dx * q; B.pos.y -= dy * q; B.pos.z -= dz * q; } } }
  for (const p of players) if (p.ko <= 0) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = grid.get(key(p.pos.x + i * 2, p.pos.z + j * 2)); if (a) for (const it of a) { const dx = it.pos.x - p.pos.x, dz = it.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d < it.r + .7 && d > 0 && it.pos.y < 3.4) { const f = p.dash ? 60 : 14; it.vel.x += dx / d * f * dt * 4; it.vel.z += dz / d * f * dt * 4; } } }
}

// ---------- Crabes Pinçou ----------
function makeCrab(i) { const parts = [[sph(.8, 14, 10), 0xff5a36, 0, .8, 0, 0, 0, 0, 1.25, .65, 1], [box(1.1, .3, .7), 0xffc21a, 0, 1.3, -.1], ...[-1, 1].flatMap(s => [[cyl(.07, .07, .5), 0xff5a36, s * .3, 1.4, .5], [sph(.17, 8, 6), 0xffffff, s * .3, 1.7, .5], [sph(.08, 6, 5), 0x111111, s * .3, 1.72, .64], [sph(.4, 10, 8), 0xff7a50, s * 1.3, .9, .7, 0, 0, 0, 1, .7, 1.2], ...[0, 1, 2].map(k => [cyl(.09, .05, .9), 0xc93a1c, s * 1.05, .4, -.4 + k * .4, 0, 0, s * .8])])]; const m = solid(parts); scene.add(m); crabs.push({ m, pos: V(-4 + i * 4, 0, BASE_Z - 4), load: [], tgt: null, i }); }
function updateCrabs(dt) {
  for (const c of crabs) {
    let goal; if (c.tgt && c.tgt.state !== 'free') c.tgt = null;
    if (c.load.length < 3 && !c.tgt) { let bs = 1e9; for (const it of items) if (it.state === 'free' && !it.t.clog && !crabs.some(o => o.tgt === it)) { const d = dXZ(it.pos, c.pos); if (d < bs) { bs = d; c.tgt = it; } } }
    if (c.tgt && c.load.length < 3) { goal = c.tgt.pos; if (dXZ(goal, c.pos) < 1.6) { c.tgt.state = 'held'; c.load.push(c.tgt); c.tgt = null; } }
    else if (c.load.length) { goal = tv.set(clamp(c.pos.x, -8, 2), 0, BELT.z - 2).clone(); if (dXZ(goal, c.pos) < .8) { c.load.forEach((it, k) => { it.state = 'belt'; it.bx = c.pos.x + k * .7; it.jamOk = true; }); G.stats.crab += c.load.length; c.load = []; } }
    if (goal) { const dx = goal.x - c.pos.x, dz = goal.z - c.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, 3.8 * dt); c.pos.x += dx / d * s; c.pos.z += dz / d * s; collide(c.pos, 1); c.m.rotation.y = lerp(c.m.rotation.y, Math.atan2(dx, dz) + Math.PI / 2, .1); c.m.position.y = Math.abs(Math.sin(G.time * 11 + c.i)) * .18; } c.m.position.x = c.pos.x; c.m.position.z = c.pos.z;
    c.load.forEach((it, k) => it.pos.set(c.pos.x, 2 + k * .7, c.pos.z));
  }
}

function cutLabels(dt) { for (const c of decor.cuts) if (c.alive) { c.hit = Math.max(0, c.hit - dt); c.L.set(`${c.nom} · ${Math.ceil(c.hp / c.max * 100)} %`); } }
function update(dt) {
  G.time += dt; updateKelp(dt); updatePlayers(dt); updateGiants(dt); updateVacuum(dt); updateBelt(dt); updateCrabs(dt); physics(dt); Events.update(dt);
  cutLabels(dt);
  if ((G.comboT -= dt) <= 0) G.combo = 0; G.grT = (G.grT || 0) - dt; if (G.grT <= 0) { G.grT = .15; updateGrime(items, G.clean, .16); }
  Sound.energy = lerp(Sound.energy, clamp(G.clean * .6 + (nozzle.sucking ? .25 : 0) + G.combo * .02, 0, 1), dt * .5);
  for (const k of G.contracts) if (!k.ok && !k.ko) { k.v = Math.min(k.c.n, k.c.get(G.stats, G.cleared >= G.total)); if (k.v >= k.c.n) { k.ok = true; G.credits += k.c.pay * (1 + G.zi); UI.toast(`Contrat rempli : +${k.c.pay * (1 + G.zi)} ₡`); Sound.jingle(); } else if (k.c.fail && k.c.fail(G.stats, G.time)) k.ko = true; }
  if (G.cleared >= G.total) finish();
}
function finish() {
  for (const k in G.comp.cat) G.credits += G.comp.cat[k].reduce((a, [v]) => a + v, 0); for (const it of items) if (it.k === 'cube' && it.state !== 'gone') { G.credits += it.val || 0; it.state = 'gone'; } G.comp.cat = {};
  G.credits = Math.round(G.credits); players.forEach(p => release(p, true)); Events.stop(); G.mode = 'outro'; G.outT = 0;
  const tgt = zone.time * (G.N === 1 ? 1.25 : 1), stars = 1 + (G.time <= tgt) + (G.contracts.every(c => c.ok)), s = Save.d; G.result = { stars, tgt, record: !s.best[zone.id] || G.time < s.best[zone.id] };
  s.stars[zone.id] = Math.max(s.stars[zone.id] || 0, stars); if (G.result.record) s.best[zone.id] = Math.round(G.time); Save.write(); Sound.fanfare(); Sound.vacuum(0); UI.radio(['Propre. Je n’ai rien à redire, et ça m’agace.']);
}

// ---------- Sauvegarde (navigateur) ----------
const Save = {
  d: { v: 2, credits: 0, owned: {}, stars: {}, best: {}, opts: {}, names: {}, open: {} },
  load() {
    // La sauvegarde peut être abîmée ou modifiée à la main : on ne reprend que ce qu'on connaît, du bon type et borné.
    const obj = o => o && typeof o === 'object' ? o : {}, num = (x, max) => typeof x === 'number' ? clamp(x, 0, max) : 0, D = this.d, O = G.opts;
    try {
      const s = JSON.parse(this.raw = localStorage.getItem('deepsweep'));
      if (s && s.v === 2) {
        const [owned, stars, best, open, names, opts] = [s.owned, s.stars, s.best, s.open, s.names, s.opts].map(obj); D.credits = Math.round(num(s.credits, 1e9));
        for (const u of UPG) { const l = Math.floor(num(owned[u.id], u.max)); if (l) D.owned[u.id] = l; }
        for (const { id } of ZONES) { const e = Math.floor(num(stars[id], 3)), b = num(best[id], 1e6); if (e) D.stars[id] = e; if (b) D.best[id] = b; if (open[id]) D.open[id] = true; }
        if (open !== s.open) D.open = { volcan: !!D.stars.cimetiere, fosse: !!D.stars.volcan };
        for (const k in names) if (typeof names[k] === 'string') D.names[k] = names[k].slice(0, 12);
        for (const k in O) if (typeof opts[k] === typeof O[k]) O[k] = typeof O[k] === 'number' ? num(opts[k], 1) : opts[k];
      }
    } catch (e) { /* stockage indisponible ou illisible : on joue sans sauvegarde */ }
    G.credits = D.credits; G.owned = D.owned; D.opts = O;
  },
  // Chez un ami, G décrit la partie de l'hôte : la nôtre ne bouge pas.
  write() { if (Net.role !== 'guest') { this.d.credits = Math.round(G.credits); this.d.owned = G.owned; } try { const r = JSON.stringify(this.d); localStorage.setItem('deepsweep', r); this.raw = r; } catch (e) { /* idem */ } },
  // Page fermée en pleine zone : comme « Quitter », les crédits restent et la zone est à refaire. raw : on n'écrase pas ce qu'un autre onglet a enregistré depuis.
  leave() { if (G.mode === 'play' || G.mode === 'pause') try { if (localStorage.getItem('deepsweep') === this.raw) this.write(); } catch (e) { /* idem */ } },
  reset() { this.d.credits = G.credits = 0; this.d.owned = G.owned = {}; this.d.stars = {}; this.d.best = {}; this.d.open = {}; G.vac.max = 3; this.write(); },
  // open : zones déjà ouvertes avant l'ajout de la Forêt d'Algues, qu'une ancienne sauvegarde ne doit pas perdre.
  unlocked(i) { return i === 0 || !!this.d.stars[ZONES[i - 1].id] || !!this.d.open[ZONES[i].id]; },
};
// Sur téléphone, une appli balayée ne prévient qu'au passage en arrière-plan. PC éteint d'un coup : rien ne prévient, on enregistre aussi pendant la partie.
setInterval(() => Save.leave(), 5000);
addEventListener('pagehide', () => Save.leave()); addEventListener('visibilitychange', () => { if (document.hidden) Save.leave(); });
