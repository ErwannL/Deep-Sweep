// Ouvre le jeu dans Chromium, Firefox ou WebKit (NAV=firefox, NAV=webkit) et injecte des bots qui jouent avec les mêmes entrées qu'un humain.
const playwright = require('playwright'), path = require('path'), NAV = process.env.NAV || 'chromium';
const LAUNCH = { chromium: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }, firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true } }, webkit: {} };
exports.NAV = NAV;
exports.open = async (opts = {}) => {
  const browser = await playwright[NAV].launch(LAUNCH[NAV]);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...opts }), errors = [];
  page.on('pageerror', e => errors.push(e.stack || String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (opts.manual !== false) await page.addInitScript(() => { window.__dsTest = true; });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForFunction(() => window.__ds);
  return { browser, page, errors };
};
exports.bots = () => {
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
