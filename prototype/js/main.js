// Boucle principale : dessine l'état de la simulation et anime la caméra.
'use strict';

let camInit = false, wall = 0;
const camAt = V(), camPos = V(), UPV = V(0, 1, 0), dv = V(), OBJ = new THREE.Object3D();
label('Comptoir', () => seen(COMPTOIR, 13) ? V(COMPTOIR.x, 6, COMPTOIR.z) : null, { cls: 'sign' });
const tankL = label('', () => players.length ? V(TANK.x, 6.6, TANK.z) : null, { cls: 'sign' });
label('Vider la cuve', () => seen(LEVER, 8) && !seen(LEVER, 2.6) ? V(LEVER.x, 3.2, LEVER.z) : null, { cls: 'sign' });
label('Puissance', () => seen(CONSOLE, 8) && !seen(CONSOLE, 2.8) ? V(CONSOLE.x, 2.6, CONSOLE.z) : null, { cls: 'sign' });
label('Aspirateur', () => players.length && !nozzle.holder && !seen(nozzle.pos, 2.8) ? V(nozzle.pos.x, 2.6, nozzle.pos.z) : null, { cls: 'sign' });
let lastItem = null; const findL = label('Il en reste ici', () => lastItem ? V(lastItem.x, lastItem.y + 2, lastItem.z) : null, { cls: 'find', clamp: true });

function applyOpts() { Sound.vol.sfx = G.opts.sfx; Sound.vol.music = G.opts.music; Sound.apply(); if (Post.on !== G.opts.quality) { Post.on = G.opts.quality; renderer.shadowMap.enabled = Post.on; sun.castShadow = Post.on; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); resize(); } }

function drawItems() {
  const n = {}; for (const k in itemMesh) n[k] = 0;
  for (const it of items) {
    if (it.state === 'gone' || it.state === 'tank' || (it.state === 'belt' && !it.vis) || n[it.k] >= ITEM_MAX) continue;
    const s = it.sc * (it.life !== undefined && it.life < 3 ? .6 + .4 * Math.sin(it.life * 14) : 1), b = it.state === 'belt'; Q.setFromEuler(EU.set(b ? 0 : it.spin * .7, it.spin, b ? 0 : it.spin * .3)); itemMesh[it.k].setMatrixAt(n[it.k]++, M4.compose(it.pos, Q, S3.setScalar(s)));
  }
  for (const k in itemMesh) { itemMesh[k].count = n[k]; itemMesh[k].instanceMatrix.needsUpdate = true; }
  // Derniers déchets : une colonne de lumière les signale.
  const left = G.mode === 'play' && G.total - G.cleared <= 14 ? items.filter(i => i.state === 'free' && !i.t.bonus) : []; let c = 0; for (const it of left.slice(0, 14)) beacon.setMatrixAt(c++, M4.makeTranslation(it.pos.x, 7, it.pos.z)); beacon.count = c; beacon.instanceMatrix.needsUpdate = true;
  lastItem = null; if (left.length && players.length) { let b = 1e9; for (const it of left) { const d = dXZ(it.pos, here()[0].pos); if (d < b) { b = d; lastItem = it.pos; } } if (b < 6) lastItem = null; }
}
function drawPlayers(dt, t) {
  for (const p of players) {
    const sp = Math.hypot(p.vel.x, p.vel.z); p.kick += dt * (3 + sp * 1.5); p.tilt = lerp(p.tilt, clamp(sp / 10, 0, 1) * (p.held.length ? .5 : .95), 1 - Math.pow(.01, dt));
    p.g.position.copy(p.pos); let d = Math.atan2(p.face.x, p.face.z) - p.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.g.rotation.y += d * (1 - Math.pow(.00002, dt)); p.b.rotation.set(p.tilt, 0, p.stun > 0 ? t * 13 : p.ko > 0 ? Math.sin(t * 2) * .5 + 2.6 : -clamp(d, -.5, .5)); p.head.rotation.x = -p.tilt * .7; const sq = p.dash > 0 ? .82 : 1; p.b.scale.set(sq, 1 / sq, sq);
    p.legs.forEach((l, i) => { l.rotation.x = Math.sin(p.kick + i * Math.PI) * (.25 + clamp(sp / 12, 0, .6)); }); const up = p.held.length ? 2.8 : p.handle || p.cut || nozzle.holder === p ? 1.4 : 0;
    p.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = lerp(a.rotation.x, p.stun > 0 ? Math.sin(t * 25 + i * 2) * 2 : -up + (up ? 0 : Math.sin(p.kick * .6 + i * Math.PI) * .5), .25); a.rotation.z = s * (up ? .15 : .45); });
    const bl = (t * .37 + p.idx * .3) % 1 > .965 ? .1 : p.stun > 0 || p.ko > 0 || (airOn() && p.o2 < 20) ? 1.35 : 1; p.eyes.forEach((e, i) => { e.scale.set(p.stun > 0 ? 1.2 : 1, bl, 1); e.rotation.z = p.stun > 0 ? t * 10 : p.cut || p.handle ? (i ? 1 : -1) * .5 : 0; });
    if (Math.random() < dt * (1 + sp * .25)) bubble(p.pos.x, p.pos.y + 1.4, p.pos.z, .1);
  }
}
function drawBase(dt, t) {
  const v = G.vac, f = v.tank.length / v.cap, B = Base; B.fill.visible = f > 0; B.fill.scale.y = lerp(B.fill.scale.y, .05 + f * 3.4, .12); B.fill.rotation.y += dt * (nozzle.sucking ? 2 : .1); B.arm.userData.t = Math.max(0, (B.arm.userData.t || 0) - dt); B.arm.rotation.z = lerp(B.arm.rotation.z, B.arm.userData.t > 0 ? .7 : -.6, .25); B.needle.rotation.y = 1.3 - (v.power - 1) / 4 * 2.6 + (nozzle.sucking ? Math.sin(t * 40) * .06 : 0);
  for (let i = 0; i < 16; i++) B.stripes.setMatrixAt(i, M4.makeTranslation(BELT.x0 + ((i * B.L / 16 + (BELT.off || 0)) % B.L), .52, BELT.z)); B.stripes.instanceMatrix.needsUpdate = true;
  B.comp.visible = B.press.visible = G.lvl('compact') > 0; B.press.position.y = 2.1 - Math.sin(Math.min(1, G.comp.press) * Math.PI) * .9;
  const want = v.tank.length && !near(LEVER, 2.8) ? LEVER : CONSOLE, bx = want.x + (want === LEVER ? 1.5 : 2), bz = want.z + .3; B.bob.position.x = lerp(B.bob.position.x, bx, dt * 2.5); B.bob.position.z = lerp(B.bob.position.z, bz, dt * 2.5); B.bob.position.y = Math.abs(Math.sin(t * 5)) * .12; B.bob.rotation.y = -.7 + Math.sin(t * .8) * .4;
  tankL.set(`Cuve ${v.tank.length}/${v.cap}${f >= 1 ? ' : pleine' : ''}`);
  for (const p of pads) { const l = G.lvl(p.u.id), mx = l >= p.u.max, c = price(p.u), ok = !mx && G.credits >= c, nr = seen(p.p, 4.2); p.m.material.color.set(mx ? 0x5d7680 : ok ? 0xf0b31c : 0xb8754f); p.m.position.y = ok ? Math.sin(t * 3 + p.p.x) * .06 + .05 : 0; p.L.set(!players.length || !seen(p.p, 17) ? '' : nr ? `${p.u.nom}${mx ? ' : niveau max' : ` · ${c} ₡\n${p.u.desc[l]}`}` : mx ? '' : `${p.u.nom} ${c} ₡`); p.L.d.classList.toggle('ok', ok); }
}
function drawHose(dt, t) {
  const a = rope[0].p.set(TANK.x, 1.6, TANK.z - 2.8), b = rope[ROPE - 1].p, n = nozzle; b.copy(n.pos).addScaledVector(n.dir, -.9); const seg = Math.max(9, a.distanceTo(b) * 1.07) / (ROPE - 1), k = Math.pow(.05, dt);
  for (let i = 1; i < ROPE - 1; i++) { const r = rope[i]; dv.copy(r.p).sub(r.o).multiplyScalar(k); r.o.copy(r.p); r.p.add(dv); r.p.y -= 5 * dt * dt * 8; if (n.sucking) r.p.y += Math.sin(t * 30 + i) * .012; }
  for (let q = 0; q < 14; q++) for (let i = 0; i < ROPE - 1; i++) { const A = rope[i].p, B = rope[i + 1].p; dv.copy(B).sub(A); const l = dv.length() || .001; dv.multiplyScalar((l - seg) / l * .5); if (i > 0) A.add(dv); if (i < ROPE - 2) B.sub(dv); if (i > 0 && A.y < .28) A.y = .28; if (q === 13 && i === 0) rope[0].p.set(TANK.x, 1.6, TANK.z - 2.8); }
  for (let i = 0; i < ROPE - 1; i++) { const A = rope[i].p, B = rope[i + 1].p; dv.copy(B).sub(A); const l = dv.length(); Q.setFromUnitVectors(UPV, dv.normalize()); const w = 1 + (n.sucking ? Math.max(0, Math.sin(i * .9 + t * 14)) * .4 : 0) + (n.clog && i > ROPE - 5 ? .9 : 0); hoseM.setMatrixAt(i, M4.compose(P3.copy(A).add(B).multiplyScalar(.5), Q, S3.set(w, l * 1.06, w))); } hoseM.instanceMatrix.needsUpdate = true;
  n.bulge = Math.max(0, (n.bulge || 0) - dt * 6); nozM.position.copy(n.pos); if (n.sucking) nozM.position.addScaledVector(n.dir, Math.sin(t * 45) * .03 * G.vac.power); nozM.quaternion.setFromUnitVectors(dv.set(0, -1, 0), n.dir); nozM.scale.setScalar(1 + n.bulge * .16);
  suckM.visible = n.sucking; if (n.sucking) { const R = n.R; suckM.scale.set(R * .62, R, R * .62); suckM.position.copy(n.pos).addScaledVector(n.dir, R / 2 + .4); suckM.quaternion.setFromUnitVectors(dv.set(0, -1, 0), n.dir); } Sound.vacuum(n.sucking && G.mode === 'play' && !Net.halted ? G.vac.power : 0);
}
function moveCamera(dt, t) {
  let px, py, pz, ax, ay, az;
  if (G.mode === 'lobby') { const a = t * .06 + .5; px = Math.sin(a) * 30; py = 13; pz = 2 + Math.cos(a) * 30; ax = 0; ay = 3; az = -4; }
  else if (G.mode === 'outro' || G.mode === 'end') { const a = (G.outA = (G.outA || 0) + dt * .16); px = Math.sin(a) * 34; py = 15; pz = 4 + Math.cos(a) * 34; ax = 0; ay = 2; az = 0; }
  else { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of here()) { x0 = Math.min(x0, p.pos.x); x1 = Math.max(x1, p.pos.x); z0 = Math.min(z0, p.pos.z); z1 = Math.max(z1, p.pos.z); } const s = Math.max((x1 - x0) / Math.min(2, camera.aspect) * 1.05, (z1 - z0) * 1.15), D = clamp(21 + s * .85 + (camera.aspect < 1 ? 7 : 0), 21, 82); ax = (x0 + x1) / 2; az = (z0 + z1) / 2 - 1.5 + clamp((z0 + z1) / 2 - 24, 0, 6) * .5; ay = 1; px = ax; py = D * .8; pz = az + D * .68; G.outA = 0; scene.fog.near = D + 14; scene.fog.far = D + 78; }
  if (G.mode !== 'play' && G.mode !== 'pause') { scene.fog.near = 30; scene.fog.far = 100; }
  const k = camInit ? 1 - Math.pow(G.mode === 'play' ? .015 : .15, dt) : 1; camInit = true; camPos.lerp(dv.set(px, py, pz), k); camAt.lerp(dv.set(ax, ay, az), k); G.shake = Math.max(0, G.shake - dt * 1.6); const q = G.shake * G.shake * 1.3; camera.position.set(camPos.x + rnd(-q, q), camPos.y + rnd(-q, q), camPos.z + rnd(-q, q)); camera.lookAt(camAt);
  const S = clamp(camera.position.distanceTo(camAt) * 1.1, 26, 62), c = sun.shadow.camera; sun.target.position.copy(camAt); sun.position.set(camAt.x + 14, 46, camAt.z + 16); if (Math.abs(c.right - S) > 2) { c.left = c.bottom = -S; c.right = c.top = S; c.updateProjectionMatrix(); }
}
function draw(dt, show = true) {
  wall += dt; const t = wall; U.uTime.value = t;
  for (const it of items) if (it.state === 'free' || it.state === 'held') it.spin += dt * Math.min(2.5, it.vel.length() * .6 + (it.t.float ? .25 : 0)) * (it.state === 'held' ? .3 : 1);
  drawItems(); drawPlayers(dt, t); drawBase(dt, t); drawHose(dt, t); drawDecor(t, G.mode === 'lobby' ? .75 : G.clean); for (const g of giants) if (g.alive) g.m.position.copy(g.pos), g.m.rotation.z = Math.sin(t * 2) * .05 * g.vis;
    else if (g.away) { g.away += dt; const a = g.away; g.m.position.set(g.pos.x + Math.sin(a * .8) * 4, g.y + a * a * .35, g.pos.z + a * 2.2); g.m.rotation.set(-Math.min(.6, a * .2), g.m.rotation.y, Math.sin(a * 2) * .15); if (Math.random() < dt * 20) bubble(g.m.position.x, g.m.position.y, g.m.position.z, .3); if (a > 9) { g.away = 0; g.m.visible = false; } }
  for (const c of decor.cuts) if (c.alive) c.m.position.set(c.x + (c.hit ? rnd(-.07, .07) : 0), 0, c.z + (c.hit ? rnd(-.07, .07) : 0)), c.soft && c.m.scale.set(1, c.grow, 1);
  for (const b of zone.bubbles) if (Math.random() < dt * 14) bubble(b[0] + rnd(-1, 1), .4, b[1] + rnd(-1, 1), .22, 2.6); if (zone.volcano && Math.random() < dt * 12) Spk.add(zone.volcano.x + rnd(-1.5, 1.5), 9, zone.volcano.z + rnd(-1.5, 1.5), rnd(-3, 3), rnd(6, 13), rnd(-3, 3), rnd(.08, .22), rnd(1, 2.4), 0xff8a2d);
  Bub.update(dt); Spk.update(dt); snow.step(dt);
  for (let i = popups.length - 1; i >= 0; i--) { const p = popups[i]; p.life -= dt; p.p.y += dt * 2.4; p.L.d.style.opacity = Math.min(1, p.life * 2.5); if (p.life <= 0) { p.L.kill(); popups.splice(i, 1); } }
  moveCamera(dt, t); camera.updateMatrixWorld(); drawLabels(G.mode === 'play' || G.mode === 'pause'); if (show) Post.render();
}
let lastT = performance.now(), lastFrame = lastT, slow = 0;
function loop(now) { requestAnimationFrame(loop); lastFrame = performance.now(); turn(now, true); }
// Fenêtre réduite ou cachée : le navigateur ne demande presque plus d'images. L'hôte continue sans dessiner, ses amis jouent encore.
setInterval(() => { const now = performance.now(); if (now - lastFrame > 100 && Net.role === 'host' && Net.peers.size) turn(now, false); }, 15);
function turn(now, show) {
  const raw = (now - lastT) / 1000; lastT = now; const dt = clamp(raw, .001, .05);
  if (window.__dsTest) return;
  UI.nav(); if (G.mode === 'play') Net.run(dt);
  if (G.mode === 'outro') { G.outT += dt; updateGrime(items, 1.2, .03); if (Math.random() < dt * 5) burst(V(rnd(-20, 20), rnd(3, 9), rnd(-20, 20)), 18, COLORS[Math.floor(rnd(4))], 7, .2); if (G.outT > 5.5) UI.end(); }
  if (G.mode === 'lobby') { G.lobT = (G.lobT || 0) - dt; if (G.lobT <= 0) { G.lobT = .2; updateGrime([], 1, .1); } for (let i = 0; i < 1; i++) physics(dt); }
  // Machine trop lente : on coupe une fois les effets coûteux.
  if (G.mode === 'play' && Post.on && !G.opts.manual) { slow = raw > .04 ? slow + 1 : Math.max(0, slow - 2); if (slow > 120) { slow = 0; G.opts.quality = false; G.opts.manual = true; applyOpts(); UI.toast('Effets réduits pour rester fluide'); } }
  UI.tick(dt); garderAllume(G.mode === 'play'); Sound.tick(); draw(dt, show); Net.flush(); Tap.endFrame();
}
Save.load(); applyOpts(); resize(); applyUpgrades(); { let i = 0; while (i + 1 < ZONES.length && Save.unlocked(i + 1)) i++; UI.sel = i; } UI.lobby(); Net.start(); requestAnimationFrame(loop);
window.__ds = { G, Events, Save, UI, step(n, dt = 1 / 30) { for (let i = 0; i < n && G.mode === 'play'; i++) update(dt); }, draw, get players() { return players; }, get items() { return items; }, get giants() { return giants; }, get decor() { return decor; }, nozzle, BELT, V, dXZ, COMPTOIR, joined, startZone, grabOption, cutTarget, kelpAt, locked, price, buy };
