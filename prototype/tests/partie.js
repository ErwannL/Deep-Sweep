// Usage : node tests/partie.js <joueurs 1|2> <chrome|msedge> [url] [secondes max]
// Partie en temps réel, au clavier, dans un vrai navigateur : mesure la fluidité et suit la zone jusqu'au bilan. Laisser la fenêtre au premier plan.
const { chromium } = require(process.env.PWC || 'playwright-core'), fs = require('fs'), os = require('os'), path = require('path');
const N = +process.argv[2] || 1, CH = process.argv[3] || 'chrome', URL0 = process.argv[4] || 'https://games.unicorn-geological.ts.net:10000/deep-sweep/jouer/', MAX = +process.argv[5] || 480;
const bots = () => {
  const d = window.__ds, far = 1e9;
  const go = (p, t, stop = 1) => { const x = t.x - p.pos.x, z = t.z - p.pos.z, l = Math.hypot(x, z) || 1; if (l < stop) return { x: 0, z: 0 };
    // Contourne les obstacles : si on n'avance plus, on part de côté un moment.
    p.b0 = p.b0 || { x: p.pos.x, z: p.pos.z, t: 0, s: 0 }; const b = p.b0; if (d.G.time - b.t > .7) { if (Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 1) { b.s = 1.4; b.d = Math.random() < .5 ? -1 : 1; } b.x = p.pos.x; b.z = p.pos.z; b.t = d.G.time; } if (b.s > 0) { b.s -= 1 / 30; return { x: -z / l * b.d + x / l * .2, z: x / l * b.d + z / l * .2 }; } return { x: x / l, z: z / l }; };
  const near = (p, list, f = () => 0) => { let b = null, bs = far; for (const o of list) { const s = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) + f(o); if (s < bs) { bs = s; b = o; } } return b; };
  window.botFor = role => p => {
    const G = d.G, o = { x: 0, z: 0, grab: false, act: false }, tap = !p.lastTap; p.lastTap = false; const press = k => { if (tap) { o[k] = true; p.lastTap = true; } };
    if (p.pos.z > 20) for (const id of ['sac', 'turbo', 'palmes', 'cuve', 'o2', 'tapis', 'crabe', 'ballons', 'compact', 'pince', 'aimant', 'lampe']) { const u = UPG.find(u => u.id === id); if ((G.owned[id] || 0) < u.max && G.credits >= d.price(u)) d.buy(u); }
    if (p.air || (p.o2 < 28 && G.opts.o2)) { p.air = p.o2 < 90; if (p.handle) { return { ...o, ...go(p, d.COMPTOIR) }; } return { ...o, ...go(p, { x: p.pos.x * .8, z: 25 }) }; }
    if (d.BELT.jam && (role === 'vac' || G.N === 1)) { if (d.nozzle.holder === p) press('grab'); else if (Math.hypot(p.pos.x - d.BELT.jam.pos.x, p.pos.z - 27) < 1.5) press('grab'); return { ...o, ...go(p, { x: d.BELT.jam.pos.x, z: 27 }) }; }
    if (p.handle) return { ...o, ...go(p, d.COMPTOIR) };
    const free = d.items.filter(i => i.state === 'free' && !i.t.bonus), cuts = d.decor.cuts.filter(c => c.alive && !c.soft), gi = d.giants.filter(g => g.alive && !d.locked(g)), H = G.vac.hose - 3, tank = { x: -14, z: 30 };
    const reach = free.filter(i => Math.hypot(i.pos.x - tank.x, i.pos.z - tank.z) < H + 3);
    // Emmêlé et mains vides : on coupe les algues.
    { const c = d.cutTarget(p); if (c && c.soft && d.kelpAt(p.pos)) { o.act = true; return o; } }
    if (role === 'vac' && reach.length > 5) {
      if (d.nozzle.holder !== p) { if (p.held.length) { press('act'); return o; } if (Math.hypot(p.pos.x - d.nozzle.pos.x, p.pos.z - d.nozzle.pos.z) < 2.2) press('grab'); return { ...o, ...go(p, d.nozzle.pos) }; }
      if (d.nozzle.clog || !d.nozzle.on) press('act'); const t = near(p, reach); return { ...o, ...go(p, t.pos, 1.6) };
    }
    if (d.nozzle.holder === p) { press('grab'); return o; }
    const full = p.held.length >= [2, 4, 6, 9][G.owned.sac || 0];
    if (p.held.length && (full || !free.length)) { if (Math.hypot(p.pos.x - 14, p.pos.z - 30) < 4) press('grab'); return { ...o, ...go(p, d.COMPTOIR) }; }
    if (!p.held.length && role !== 'vac' && cuts.length && (free.length < 60 || p.idx === 1)) { const c = near(p, cuts); if (d.cutTarget(p) === c) o.act = true; return { ...o, ...go(p, c.pos, c.r + 1.5) }; }
    if (!p.held.length && gi.length && (free.length < 40 || p.idx > 0)) { const g = d.giants.filter(g => g.alive && !d.locked(g))[0]; if (Math.hypot(p.pos.x - g.pos.x, p.pos.z - g.pos.z) < 3.6) { const q = d.grabOption(p); if (q && q[2] !== 'Porter') { press('grab'); if (q[3]) return o; } else press('grab'); } return { ...o, ...go(p, g.pos, 2.6) }; }
    if (!p.held.length && cuts.length) { const c = near(p, cuts); if (d.cutTarget(p) === c) o.act = true; return { ...o, ...go(p, c.pos, c.r + 1.5) }; }
    const t = near(p, free, i => d.players.some(q => q !== p && q.tgt === i) ? 25 : 0); p.tgt = t; if (!t) return { ...o, ...go(p, { x: 0, z: 22 }) }; if (Math.hypot(p.pos.x - t.pos.x, p.pos.z - t.pos.z) < 2) press('grab'); return { ...o, ...go(p, t.pos) };
  };
};

const pilote = roles => {
  // Le bot décide, mais il joue par de vrais évènements clavier, comme un joueur.
  const M = [{ u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', g: 'KeyF', a: 'KeyG' }, { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', g: 'Enter', a: 'ShiftRight' }], bas = {};
  const met = (c, v) => { if (!!bas[c] !== !!v) { bas[c] = v; dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { code: c, bubbles: true, cancelable: true })); } };
  const S = window.stat = { dt: [], pauses: 0, t0: performance.now(), stop: false }, bot = roles.map(r => botFor(r)); let l = 0;
  const f = now => { if (S.stop) return; if (l) S.dt.push(now - l); l = now; const G = __ds.G;
    if (G.mode === 'pause') { S.pauses++; for (const c in bas) bas[c] = false; __ds.UI.close(); l = 0; }
    if (G.mode === 'play') __ds.players.forEach((p, i) => { const o = bot[i](p), m = M[i]; met(m.u, o.z < -.38); met(m.d, o.z > .38); met(m.l, o.x < -.38); met(m.r, o.x > .38); met(m.g, o.grab); met(m.a, o.act); });
    requestAnimationFrame(f); }; requestAnimationFrame(f);
};
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-profil-')), out = process.env.OUT || '.', opt = { headless: !!process.env.HEADLESS, viewport: { width: 1280, height: 720 }, args: (process.env.ARGS || '').split(' ').filter(Boolean) }; if (CH !== 'local') opt.channel = CH;
  const c = await chromium.launchPersistentContext(dir, opt), p = c.pages()[0] || await c.newPage(), err = []; p.on('pageerror', e => err.push(String(e.stack || e))); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  const R = { joueurs: N, navigateur: CH }; await p.goto(URL0); await p.waitForFunction(() => window.__ds); await p.bringToFront();
  R.carte = await p.evaluate(() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); });
  // Inscription et premiers gestes avec le vrai clavier.
  await p.keyboard.press('KeyF', { delay: 120 }); await p.waitForFunction(() => joined.length === 1); await p.fill('#name-0', 'Erwann'); await p.keyboard.press('Escape');
  if (N > 1) { await p.keyboard.press('Enter', { delay: 120 }); await p.waitForFunction(() => joined.length === 2); await p.fill('#name-1', 'Ami'); await p.keyboard.press('Escape'); }
  await p.screenshot({ path: path.join(out, `web-${N}j-accueil.png`) }); await p.keyboard.press('Space'); await p.waitForFunction(() => __ds.G.mode === 'play');
  const z = await p.evaluate(() => __ds.players.map(q => q.pos.z)); await p.keyboard.down('KeyW'); if (N > 1) await p.keyboard.down('ArrowUp'); await p.waitForTimeout(700); await p.keyboard.up('KeyW'); await p.keyboard.up('ArrowUp');
  R.nageAuVraiClavier = await p.evaluate(z => __ds.players.map((q, i) => +(z[i] - q.pos.z).toFixed(1)), z); R.son = await p.evaluate(() => Sound.ctx && Sound.ctx.state);
  if (N > 1) { await p.keyboard.down('ControlRight'); for (const k of ['KeyS', 'KeyD', 'KeyF', 'KeyH']) await p.keyboard.press(k, { delay: 60 }); await p.keyboard.up('ControlRight'); await p.waitForTimeout(300); R.apresCtrlDroite = await p.evaluate(() => __ds.G.mode); }
  await p.evaluate(bots); await p.evaluate(pilote, N > 1 ? ['vac', 'main'] : ['vac']); const mem = () => p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null); R.memoireDebutMo = await mem();
  const t0 = Date.now(); let s, vu = false; for (;;) { await p.waitForTimeout(1000); s = await p.evaluate(() => ({ mode: __ds.G.mode, pct: Math.round(__ds.G.clean * 100), t: Math.round(__ds.G.time), cr: Math.round(__ds.G.credits) })); if (!vu && s.pct >= 30) { vu = true; await p.screenshot({ path: path.join(out, `web-${N}j-jeu.png`) }); } if (s.mode === 'end' || (Date.now() - t0) / 1000 > MAX) break; }
  R.fin = s; R.memoireFinMo = await mem(); R.dureeReelleS = Math.round((Date.now() - t0) / 1000); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, `web-${N}j-fin.png`) });
  Object.assign(R, await p.evaluate(() => { stat.stop = true; const d = stat.dt.slice(5).sort((a, b) => a - b), q = x => +d[Math.floor(d.length * x)].toFixed(1); return { images: d.length, ips: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), msMedian: q(.5), ms99: q(.99), msPire: +d[d.length - 1].toFixed(1), plusDe50ms: d.filter(x => x > 50).length, pauses: stat.pauses, effetsGardes: __ds.G.opts.quality, invalide: __ds.items.some(i => !isFinite(i.pos.x + i.pos.y + i.pos.z)) }; }));
  R.erreurs = err; if (s.mode === 'end' && process.env.SUITE !== '0') { await p.click('[data-a=next]'); await p.waitForTimeout(1500); R.zoneSuivante = await p.evaluate(() => [__ds.G.mode, __ds.G.zi]); await p.reload(); await p.waitForFunction(() => window.__ds); R.sauvegardeRelue = await p.evaluate(() => [__ds.G.credits, __ds.Save.d.stars]); }
  console.log(JSON.stringify(R, null, 1)); await c.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
})().catch(e => { console.log('ÉCHEC', String(e.stack || e).slice(0, 1500)); process.exit(1); });
