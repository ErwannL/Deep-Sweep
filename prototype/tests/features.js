// Usage : node tests/features.js — vérifie chaque mécanique isolément, puis les menus au clavier.
const { open } = require('./common'); let bad = 0; const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? '  ok  ' : ' ÉCHEC', n, ok ? '' : JSON.stringify(info)); };
const mech = async () => {
  const { browser, page, errors } = await open();
  const T = await page.evaluate(() => {
    const d = __ds, r = [], G = d.G, ok = (n, c, i) => r.push([n, !!c, i]), idle = { x: 0, z: 0, grab: false, act: false, honk: false };
    const setup = (z, n = 1) => { d.joined.length = 0; for (let i = 0; i < n; i++) d.joined.push({ kind: 'gp', i: 90 + i }); d.startZone(z); d.Events.t = 1e9; d.players.forEach(p => { p.ai = () => ({ ...idle, ...p.cmd }); }); };
    const tap = (p, k) => { p.cmd = { [k]: true }; d.step(1); p.cmd = {}; d.step(1); }, put = (p, x, z) => { p.pos.set(x, 1.6, z); p.vel.set(0, 0, 0); }, clear = () => d.items.forEach(i => { i.pos.set(-34, 1, -34); }), take = (k, n) => d.items.filter(i => i.k === k && i.state === 'free').slice(0, n);
    setup(0); let p = d.players[0]; const a = take('pneu', 1)[0]; put(p, 0, 10); a.pos.set(1, 1, 10); d.items.filter(i => i !== a && d.dXZ(i.pos, p.pos) < 5).forEach(i => i.pos.set(-34, 1, -34)); tap(p, 'grab'); ok('ramasser', p.held.includes(a), p.held.length);
    put(p, 14, 26); const c0 = G.credits; tap(p, 'grab'); ok('vendre au comptoir', G.credits === c0 + 8 && G.cleared === 1, G.credits);
    G.owned.sac = 3; const three = take('canette', 3); three.forEach(i => { i.state = 'held'; p.held.push(i); }); put(p, 14, 26); const c1 = G.credits; tap(p, 'grab'); ok('lot trié ×1,5', G.stats.lots === 1 && G.credits - c1 === 6, G.credits - c1);
    const th = take('canette', 1)[0]; th.state = 'held'; p.held.push(th); put(p, 14, 19); p.face.set(0, 0, 1); tap(p, 'act'); d.step(40); ok('lancer sur le comptoir', G.stats.dunk === 1, [th.state, th.pos]);
    put(p, 0, 0); p.vel.set(0, 0, 0); p.cmd = {}; const x0 = p.pos.clone(); p.dashCd = 0; tap(p, 'act'); d.step(8); ok('coup de palmes', d.dXZ(x0, p.pos) > 2, d.dXZ(x0, p.pos));
    // Aspirateur, bouchon, explosion de vase, cuve, tapis, compacteur
    setup(0); p = d.players[0]; clear(); d.nozzle.holder = p; put(p, 0, 0); p.face.set(0, 0, -1); const cad = take('caddie', 1)[0]; cad.pos.set(0, 1, -4); tap(p, 'act'); d.step(40); ok('caddie bouche le tuyau', d.nozzle.clog === 3, d.nozzle.clog); tap(p, 'act'); tap(p, 'act'); tap(p, 'act'); ok('déboucher en 3 coups', d.nozzle.clog === 0 && d.nozzle.on); d.step(40); ok('le caddie passe ensuite', cad.state === 'tank' || cad.state === 'belt', cad.state);
    G.owned.turbo = 2; G.vac.max = 5; G.vac.power = 5; const vs = take('vase', 1)[0]; put(p, 0, 0); p.face.set(0, 0, -1); vs.pos.set(0, 1, -4); d.step(40); ok('vase cassé à puissance 5', G.stats.broken === 1 && vs.state === 'gone', vs.state);
    G.owned.compact = 1; G.vac.power = 2; const six = take('canette', 6); six.forEach((i, k) => { i.state = 'tank'; G.vac.tank.push(i); }); d.nozzle.on = false; d.step(420); ok('Bob vide la cuve', !G.vac.tank.length); if (d.BELT.jam) { d.BELT.jam.jamOk = true; d.BELT.jam = null; } d.step(500); ok('compacteur → cube vendu', G.stats.cubes >= 1, G.stats);
    // Coopération
    setup(0, 2); let [q, s] = d.players; clear(); G.vac.max = 5; G.vac.power = 5; d.nozzle.holder = q; d.nozzle.on = true; put(q, 0, 0); q.face.set(0, 0, -1); put(s, 0, -5); d.step(40); ok('collègue aspiré', G.stats.sucked === 1);
    setup(0, 2); [q, s] = d.players; put(q, 0, 0); put(s, 1.5, 0); s.o2 = .01; d.step(3); ok('panne d’air → K.O.', s.ko > 0); put(q, 1.5, 1); tap(q, 'grab'); ok('secourir un collègue', s.ko === 0 && s.o2 > 40, s.o2);
    const g = d.giants[0]; put(q, g.pos.x - 3, g.pos.z); put(s, g.pos.x + 3, g.pos.z); d.items.forEach(i => { if (d.dXZ(i.pos, g.pos) < 9) i.pos.set(-34, 1, -5); }); tap(q, 'grab'); tap(s, 'grab'); ok('porter à deux', g.who.size === 2, [g.who.size, q.opt && q.opt[2]]); for (let i = 0; i < 1500 && g.alive; i++) { const w = { x: Math.sign(14 - g.pos.x) * .5, z: 1 }; q.cmd = s.cmd = w; q.o2 = s.o2 = 90; d.step(1); } ok('livrer un objet géant', !g.alive && !q.handle && !s.handle && G.credits >= 250);
    // Découpe et chaînes
    setup(1); p = d.players[0]; const cut = d.decor.cuts[2], n0 = d.items.length; put(p, cut.x, cut.z + cut.r + 1); p.cmd = { act: true }; d.step(200); ok('découper une épave', !cut.alive && d.items.length === n0 + 8, cut.hp); p.cmd = {};
    setup(3); p = d.players[0]; const na = d.giants[0]; ok('Nautilette enchaînée', d.locked(na)); d.decor.cuts.forEach(c => { d.Events.angler.pos.set(-30, 2, -30); d.Events.angler.flee = 60; put(p, c.x, c.z + 2.2); p.cmd = { act: true }; p.o2 = 99; d.step(100); p.cmd = {}; }); ok('chaînes coupées → libre', !d.locked(na), d.decor.cuts.map(c => c.hp));
    d.Events.angler.flee = 0; put(p, 0, 0); d.Events.angler.pos.set(4, 2, 0); p.dashCd = 0; p.o2 = 90; d.step(40); ok('la baudroie mord', p.o2 < 75, p.o2); d.Events.angler.flee = 0; p.stun = 0; put(p, 0, 0); d.Events.angler.pos.set(3, 2, 0); p.face.set(1, 0, 0); p.dashCd = 0; tap(p, 'act'); d.step(5); ok('foncer dessus la fait fuir', d.Events.angler.flee > 15, d.Events.angler.flee);
    // Événements
    setup(0, 2); p = d.players[0]; for (const id of Object.keys(EV)) { let e = null; try { d.Events.start(id); d.step(60); d.draw(.03); if (id === 'concours') ok('concours : catégorie choisie', !!d.Events.boost); if (id === 'poulpe') { const o = d.Events.cur; p.held.length = 0; put(p, o.pos.x, o.pos.z); p.stun = 0; tap(p, 'grab'); ok('attraper le poulpe', G.stats.octo === 1 && !d.Events.cur && !d.items.some(i => i.state === 'octo')); d.Events.t = 1e9; } d.players.forEach(p => { p.o2 = 90; }); d.step(2100); d.Events.t = 1e9; } catch (x) { e = x.stack; } ok('événement ' + id, !e && !d.Events.cur && !d.Events.boost, e); }
    ok('aucune position invalide', d.items.every(i => isFinite(i.pos.x + i.pos.y + i.pos.z)));
    // Densité
    setup(0, 1); const t1 = G.total; setup(0, 4); ok('zone plus chargée à quatre', G.total > t1 * 1.6, [t1, G.total]);
    return r;
  });
  T.forEach(t => check(...t)); check('mécaniques : aucune erreur JavaScript', !errors.length, errors); await browser.close();
};
const menus = async () => {
  const { browser, page, errors } = await open({ manual: false, viewport: { width: 640, height: 400 } }), k = (c, ms = 130) => page.keyboard.press(c, { delay: ms }), ev = f => page.evaluate(f), until = f => page.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
  await k('f', 250); check('J1 rejoint avec F', await until(() => __ds.joined.length === 1)); await k('Enter', 250); check('J2 rejoint avec Entrée', await until(() => __ds.joined.length === 2)); await k('d', 200); check('zone verrouillée non sélectionnable', await ev(() => __ds.UI.sel === 0));
  await k(' '); check('plonger avec Espace', await until(() => __ds.G.mode === 'play' && __ds.players.length === 2)); const z0 = await ev(() => __ds.players[0].pos.z); await page.keyboard.down('w'); check('J1 nage', await page.waitForFunction(z => __ds.players[0].pos.z < z - .5, z0, { timeout: 15000 }).then(() => true, () => false)); await page.keyboard.up('w');
  await k('Escape'); check('pause', await until(() => __ds.G.mode === 'pause')); await k('Escape'); check('reprise', await until(() => __ds.G.mode === 'play'));
  await k('Escape'); await page.click('[data-a=opts]'); await page.click('#o-o2'); check('option oxygène', await ev(() => __ds.G.opts.o2 === false)); await page.click('[data-a=close]'); check('retour à la pause', await ev(() => __ds.G.mode === 'pause' && !!document.querySelector('[data-a=resume]'))); await page.click('[data-a=resume]');
  await ev(() => { const d = __ds; d.G.credits = 777; d.items.forEach(i => { i.state = 'gone'; }); d.G.cleared = d.G.total; }); check('écran de fin', await page.waitForSelector('[data-a=next]', { timeout: 40000 }).then(() => true, () => false)); check('étoiles enregistrées', await ev(() => JSON.parse(localStorage.deepsweep).stars.lagon >= 1));
  await page.reload(); await page.waitForFunction(() => window.__ds); check('sauvegarde relue : crédits et zone 2', await ev(() => __ds.G.credits >= 777 && __ds.Save.unlocked(1) && !__ds.Save.unlocked(2) && __ds.UI.sel === 1 && __ds.G.opts.o2 === false));
  await page.click('#bOpt'); await page.click('[data-a=wipe]'); await page.click('[data-a=wipe]'); check('effacer la sauvegarde', await ev(() => __ds.G.credits === 0 && !__ds.Save.unlocked(1) && __ds.G.mode === 'lobby')); check('menus : aucune erreur JavaScript', !errors.length, errors); await browser.close();
};
Promise.all([mech(), menus()]).then(() => { console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0); });
