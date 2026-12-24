// Directeur d'événements : annoncés par la radio, courts, toujours rentables pour qui réagit.
'use strict';

const Events = {
  cur: null, t: 60, last: null, boost: null, list: [], angler: null,
  reset() {
    this.stop(); this.t = rnd(40, 60); this.last = null; if (this.angler) { freeTree(this.angler.m); this.angler = null; }
    if (zone.angler) { const m = new THREE.Group(); m.add(solid([[sph(1.5, 16, 12), 0x39304d, 0, 0, 0, 0, 0, 0, .85, 1, 1.25], [cone(.9, 1.6, 5), 0x4d3f66, 0, .1, -2.2, -Math.PI / 2, 0, 0, .35, 1, 1.2], [sph(1.1, 14, 8), 0x130d1c, 0, -.35, .95, 0, 0, 0, .95, .5, .8], ...Array.from({ length: 9 }, (_, i) => [cone(.1, .6, 4), 0xf4f1e0, -.8 + i * .2, i % 2 ? -.65 : -.05, 1.72 - Math.abs(i - 4) * .08, i % 2 ? 0 : Math.PI]), [sph(.22, 8, 6), 0xf4f1e0, .75, .6, 1], [sph(.22, 8, 6), 0xf4f1e0, -.75, .6, 1], [sph(.11, 6, 5), 0x111111, .82, .62, 1.18], [sph(.11, 6, 5), 0x111111, -.82, .62, 1.18], [cyl(.06, .08, 1.8), 0x4d3f66, 0, 1.9, .6, .7]])); const l = solid([[sph(.34, 12, 8), 0x9dffea]], toon({ glow: 3 }), false); l.position.set(0, 2.4, 1.6); m.add(l); const pl = new THREE.PointLight(0x7dffe0, 50, 16, 1.4); pl.position.copy(l.position); m.add(pl); scene.add(m); m.position.set(0, 3, -30); this.angler = { m, pos: m.position, flee: 12, dir: 0 }; }
  },
  stop() { if (this.cur) { this.cur.end && this.cur.end(); this.cur = null; } this.boost = null; },
  start(id) { this.stop(); const e = EV[id]; this.last = id; this.cur = Object.create(e); this.cur.id = id; this.cur.left = e.dur; this.cur.begin(); UI.radio([e.radio], true); Sound.tone(660, .16, 'square', .05); Sound.tone(880, .2, 'square', .05, 0, .18); },
  update(dt) {
    if (this.cur) { const c = this.cur; c.left -= dt; c.tick(dt); if (this.cur === c && (c.left <= 0 || c.done)) this.stop(); }
    else if (G.opts.events && G.clean < .93 && (this.t -= dt) <= 0) { const k = Object.keys(EV).filter(k => k !== this.last && (!EV[k].ok || EV[k].ok())); this.start(k[Math.floor(rnd(k.length))]); this.t = Math.max(38, 75 - 8 * G.N) + rnd(25); }
    for (const g of decor.geysers) {
      g.t -= dt; this.geyserLook(g);
      if (g.t < 2.5 && Math.random() < dt * 25) puff(tv.set(g.x, .8, g.z), 1, 1.5, .2);
      if (g.t <= 0) { g.t = rnd(9, 17); blast(V(g.x, 0, g.z), 6, 17); this.geyserJet(g); burst(tv.set(g.x, 1, g.z), 24, 0xff7a2d, 12); }
    }
    this.updateAngler(dt);
  },
  geyserLook(g) { const w = clamp(1 - g.t / 2.5, 0, 1); g.mat.color.setRGB(.3 + w * 2, .1 + w * .5, .05); g.ring.material.opacity = w * .8; g.ring.scale.setScalar(.4 + w * .6); },
  geyserJet(g) { for (let i = 0; i < 34; i++) Bub.add(g.x + rnd(-.5, .5), 1, g.z + rnd(-.5, .5), rnd(-2, 2), rnd(12, 30), rnd(-2, 2), rnd(.15, .5), rnd(.8, 1.8)); },
  updateAngler(dt) {
    const a = this.angler; if (!a) return; a.flee -= dt; let gx, gz, sp;
    let t = null, bd = 32; for (const p of players) if (p.ko <= 0 && p.pos.z < BASE_Z - 9) { const mate = players.some(q => q !== p && q.ko <= 0 && dXZ(p.pos, q.pos) < 6), d = dXZ(p.pos, a.pos) + (mate ? 12 : 0); if (d < bd) { bd = d; t = p; } }
    if (a.flee > 0 || !t) { a.dir += rnd(-1.5, 1.5) * dt; gx = a.pos.x + Math.sin(a.dir); gz = a.pos.z + Math.cos(a.dir); if (Math.abs(a.pos.x) > 34 || a.pos.z < -34 || a.pos.z > 12) { gx = 0; gz = -12; a.dir = Math.atan2(-a.pos.x, -12 - a.pos.z); } sp = a.flee > 8 ? 10 : 3.5; } else { gx = t.pos.x; gz = t.pos.z; sp = 5.6; }
    const dx = gx - a.pos.x, dz = gz - a.pos.z, d = Math.hypot(dx, dz) || 1; a.pos.x += dx / d * sp * dt; a.pos.z += dz / d * sp * dt; a.pos.y = 2.3 + Math.sin(G.time * 1.7) * .3; const r = Math.atan2(dx, dz); let dr = r - a.m.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); a.m.rotation.y += dr * Math.min(1, dt * 4);
    if (t && a.flee <= 0 && dXZ(t.pos, a.pos) < 2.4) { if (t.dash > 0 || t.dashCd > .5) this.scare(t); else if (hurt(t, 1, `${pname(t.idx)} s'est fait croquer son air`)) { t.o2 -= maxO2() * .25; a.flee = 13; G.shake = .4; puff(t.pos, 22); } }
  },
  scare(p) { const a = this.angler; a.flee = 24; a.dir = Math.atan2(a.pos.x - p.pos.x, a.pos.z - p.pos.z); G.credits += 40; popup('+40 ₡', a.pos.clone().setY(5), 'hot'); burst(a.pos, 26, 0x7dffe0, 9); Sound.tone(900, .3, 'sawtooth', .07, -700); UI.toast('La baudroie prend la fuite'); },
  grabs(p, o) { if (this.cur && this.cur.grab) this.cur.grab(p, o); },
};

// tick : simulation, chez l'hôte seulement. look : ce qui se voit, sur chaque PC. net et sync : ce qu'un invité doit savoir (nombres).
const EV = {
  poulpe: {
    titre: 'Poulpe voleur', radio: 'Un poulpe se sert dans MES affaires. Attrapez-le !', dur: 60, ok: () => items.some(i => i.state === 'free' && i.t.val >= 4 && !i.t.bonus),
    begin() {
      const c = 0xb044e0, p = [[sph(1, 16, 12), c, 0, .8, -.1, 0, 0, 0, 1, 1.25, 1], [box(1.1, .12, .3), 0x1c1026, 0, 1.15, .85, .1]]; for (const s of [-1, 1]) p.push([sph(.24, 10, 8), 0xffffff, s * .36, 1.1, .85], [sph(.11, 6, 5), 0x111111, s * .36, 1.08, 1.05]); const m = solid(p); this.legs = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU, l = new THREE.Group(), q = solid([[cyl(.2, .06, 1.5, 7), 0x8f2fc0, 0, -.7], [sph(.12, 6, 5), 0xf0b6ff, 0, -1.35]]); l.add(q); l.position.set(Math.cos(a) * .6, .1, Math.sin(a) * .6); l.rotation.y = -a; m.add(l); return l; });
      this.m = m; scene.add(m); const a = rnd(Math.PI); this.pos = V(Math.cos(a) * 36, 2, -Math.abs(Math.sin(a)) * 36); this.loot = []; this.flee = false; this.L = label('Voleur !', () => V(this.pos.x, this.pos.y + 2.8, this.pos.z), { cls: 'alert', clamp: true });
    },
    tick(dt) {
      let g; if (!this.flee) { let b = null, bs = -1e9; for (const it of items) if (it.state === 'free' && !it.t.bonus) { const s = it.t.val * 1.5 - dXZ(it.pos, this.pos); if (s > bs) { bs = s; b = it; } } if (!b || this.loot.length > 3) this.flee = true; else { g = b.pos; if (dXZ(g, this.pos) < 1.6) { b.state = 'octo'; this.loot.push(b); Sound.tone(700, .1, 'sine', .08, -300); } } }
      if (this.flee) { if (!this.exit) { this.exit = V(this.pos.x > 0 ? 35 : -35, 0, clamp(this.pos.z, -34, 14)); } g = this.exit; if (dXZ(g, this.pos) < 1.2) { UI.toast('Le poulpe a caché son butin au bord'); this.done = true; return; } }
      const dx = g.x - this.pos.x, dz = g.z - this.pos.z, d = Math.hypot(dx, dz) || 1, s = this.flee ? 6 : 7; this.pos.x += dx / d * s * dt; this.pos.z += dz / d * s * dt; this.pos.y = 2 + Math.sin(G.time * 5) * .4; this.m.rotation.y = Math.atan2(dx, dz); this.look();
      this.loot.forEach((it, i) => it.pos.set(this.pos.x + Math.cos(G.time * 3 + i * 1.6), this.pos.y + 2, this.pos.z + Math.sin(G.time * 3 + i * 1.6)));
      for (const p of players) if (p.dash > 0 && dXZ(p.pos, this.pos) < 2) { this.caught(p); return; }
    },
    look() { this.m.position.copy(this.pos); this.m.scale.set(1 + Math.sin(G.time * 8) * .06, 1 - Math.sin(G.time * 8) * .08, 1 + Math.sin(G.time * 8) * .06); this.legs.forEach((l, i) => l.rotation.z = .5 + Math.sin(G.time * 8 + i) * .35); },
    net() { return [this.pos.x, this.pos.y, this.pos.z, this.m.rotation.y]; }, sync(a) { this.pos.set(a[0], a[1], a[2]); this.m.rotation.y = a[3]; },
    grab(p, o) { if (dXZ(p.pos, this.pos) < 3.4) o.push([-8, () => this.caught(p), 'Attraper le voleur']); },
    caught(p) { if (this.done) return; this.done = true; const v = 40 * (1 + G.zi); G.stats.octo++; G.credits += v; p.st.sold += v; popup(`+${v} ₡`, this.pos.clone().setY(4), 'hot'); burst(this.pos, 40, 0x2a1038, 10, .3); UI.toast(`${pname(p.idx)} a eu le voleur`); Sound.jingle(); },
    end() { for (const it of this.loot) if (it.state === 'octo') { it.state = 'free'; it.pos.set(clamp(this.pos.x + rnd(-1.5, 1.5), -36, 36), 2, clamp(this.pos.z + rnd(-1.5, 1.5), -36, 40)); it.vel.set(rnd(-3, 3), 3, rnd(-3, 3)); } freeTree(this.m); this.L.kill(); },
  },
  tourbillon: {
    titre: 'Tourbillon', radio: 'Un tourbillon ! Il range mieux que vous. Profitez-en.', dur: 16,
    begin() { this.x = rnd(-22, 22); this.z = rnd(-24, 10); this.m = new THREE.Mesh(new THREE.CylinderGeometry(6, 1, 13, 32, 1, true), new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u;uniform float uTime;void main(){u=uv;vec3 p=position;p.x+=sin(uTime*2.+p.y*.4)*.7;p.z+=cos(uTime*2.+p.y*.4)*.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 u;uniform float uTime;void main(){float s=smoothstep(.3,1.,sin((u.x*4.-u.y*2.+uTime*1.6)*6.28318)*.5+.5);gl_FragColor=vec4(.85,1.,1.,s*.35*smoothstep(0.,.15,u.y)*smoothstep(1.,.6,u.y));}' })); this.m.userData.ownMat = true; this.m.position.set(this.x, 6.4, this.z); scene.add(this.m); },
    look(dt) { this.m.rotation.y -= dt * 3; if (Math.random() < dt * 30) { const a = rnd(TAU); Bub.add(this.x + Math.cos(a) * 4, .5, this.z + Math.sin(a) * 4, -Math.sin(a) * 9, 5, Math.cos(a) * 9, .16, 1.4); } },
    net() { return [this.x, this.z]; }, sync(a) { this.x = a[0]; this.z = a[1]; this.m.position.set(this.x, 6.4, this.z); },
    tick(dt) { this.look(dt); const pull = (p, v, k) => { const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz); if (d < 22 && d > 1.5) { const f = k * dt * (1.3 - d / 22) / d; v.x += (dx - dz * .8) * f; v.z += (dz + dx * .8) * f; return true; } }; for (const it of items) if (it.state === 'free' && pull(it.pos, it.vel, 34) && it.pos.y < 3) it.vel.y += 9 * dt; for (const p of players) if (!p.handle) pull(p.pos, p.vel, 14); },
    end() { freeTree(this.m); },
  },
  concours: {
    get titre() { return `${CATS[Events.boost || 'metal'].nom} ×3`; }, radio: 'Concours ! Une catégorie vaut le triple. Regardez en haut, puis courez.', dur: 40,
    ok: () => items.filter(i => i.state === 'free').length > 25,
    begin() { const n = {}; for (const it of items) if (it.state === 'free') n[it.t.cat] = (n[it.t.cat] || 0) + 1; const k = Object.keys(n).filter(c => n[c] > 5); Events.boost = k[Math.floor(rnd(k.length))] || Object.keys(n)[0]; }, tick() {},
  },
  pieces: {
    titre: 'Pluie de pièces', radio: "Un galion se vide au-dessus de vous. C'est à moi, mais je partage.", dur: 26, begin() { this.n = 0; this.x = rnd(-16, 16); this.z = rnd(-16, 12); },
    tick(dt) { if (this.left > 14 && this.n < 45 && Math.random() < dt * 6) { const it = bonusItem('piece', clamp(this.x + rnd(-12, 12), -35, 35), clamp(this.z + rnd(-12, 12), -35, 22), 11.5); if (it) { it.life = 24; this.n++; Sound.tone(rnd(1400, 2200), .08, 'triangle', .03); } } },
  },
  meduses: {
    titre: 'Banc de méduses', radio: "Des méduses. Ça pique, mais ça s'aspire. 15 crédits pièce.", dur: 28,
    begin() { this.dir = rnd() < .5 ? -1 : 1; this.mat = toon({ glow: 1.1, rim: 1 }, { transparent: true, opacity: .75 }); this.j = Array.from({ length: 9 }, (_, i) => { const m = solid([[new THREE.SphereGeometry(.8, 14, 8, 0, TAU, 0, Math.PI / 2), 0xff8ad8], [tor(.72, .1, 6, 16), 0xffffff, 0, 0, 0, Math.PI / 2], ...[0, 1, 2, 3, 4, 5].map(k => [cyl(.05, .02, 1.4, 5), 0xffc4ee, Math.cos(k * TAU / 6) * .45, -.7, Math.sin(k * TAU / 6) * .45])], this.mat, false); scene.add(m); m.position.set(-this.dir * (36 + rnd(8)), 2.3, -26 + i * 5 + rnd(-2, 2)); return { m, p: m.position, o: rnd(6), on: true }; }); },
    look() { for (const j of this.j) { const s = 1 + Math.sin(G.time * 4 + j.o) * .12; j.m.visible = j.on; j.m.scale.set(s, 2 - s, s); } },
    net() { return this.j.flatMap(j => [+j.on, j.p.x, j.p.y, j.p.z]); }, sync(a) { this.j.forEach((j, i) => { j.on = a[i * 4] === 1; j.p.set(a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]); }); },
    tick(dt) { this.look(); for (const j of this.j) { if (!j.on) continue; j.p.x += this.dir * dt * 3.1; j.p.y = 2.3 + Math.sin(G.time * 2 + j.o) * .5; j.p.z += Math.sin(G.time * .7 + j.o) * dt; const n = nozzle; if (n.sucking) { const d = dXZ(j.p, n.pos), dx = j.p.x - n.pos.x, dz = j.p.z - n.pos.z; if (d < n.R && dx * n.dir.x + dz * n.dir.z > 0) { j.p.x -= dx / d * 11 * dt; j.p.z -= dz / d * 11 * dt; if (d < 1.6) { j.on = j.m.visible = false; G.credits += 15; popup('+15 ₡', n.pos.clone().setY(3.5), 'hot'); Sound.tone(520, .1, 'sine', .1, 300); continue; } } } for (const p of players) if (dXZ(p.pos, j.p) < 1.4 && hurt(p, .8, `${pname(p.idx)} a touché une méduse`)) burst(p.pos, 16, 0xfff36b, 8); } },
    end() { this.j.forEach(j => freeTree(j.m)); this.mat.dispose(); },
  },
  tempete: {
    titre: 'Tempête', radio: 'Avis de tempête. Accrochez ce à quoi vous tenez.', dur: 14,
    begin() { const a = rnd(TAU); this.w = V(Math.cos(a), 0, Math.sin(a)); this.o = snow.wind.clone(); },
    force() { return Math.sin(clamp(this.left / 14, 0, 1) * Math.PI); },
    look() { const k = this.force(); snow.wind.set(this.w.x * 26 * k + this.o.x, -.25, this.w.z * 26 * k); },
    net() { return [this.w.x, this.w.z]; }, sync(a) { this.w.set(a[0], 0, a[1]); },
    tick(dt) { this.look(); const k = this.force(), g = k * (8 + Math.sin(G.time * 3) * 5); for (const it of items) if (it.state === 'free') { it.vel.x += this.w.x * g * dt * 1.5; it.vel.z += this.w.z * g * dt * 1.5; if (it.pos.y < 1.2) it.vel.y += k * 9 * dt; } for (const p of players) p.vel.addScaledVector(this.w, g * dt * .6); G.shake = Math.max(G.shake, k * .1); if (Math.random() < dt * 3) Sound.hiss(.8, 500, .06 * k + .001); },
    end() { snow.wind.copy(this.o); },
  },
};
