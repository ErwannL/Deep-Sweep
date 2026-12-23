// Modèles 3D, base et décor des zones.
'use strict';

// ---------- Modèles des objets ----------
const MODELS = {
  canette: () => fuse([[cyl(.25, .25, .66), 0xe8433f], [cyl(.255, .255, .16), 0xffffff, 0, .02], [cyl(.21, .25, .08), 0xd7dee4, 0, .37], [cyl(.25, .21, .08), 0xd7dee4, 0, -.37]]),
  bouteille: () => fuse([[lathe([[0, -.6], [.27, -.6], [.29, -.4], [.24, -.1], [.29, .2], [.1, .5], [.1, .66], [0, .66]]), 0x3fce8b], [cyl(.13, .13, .14), 0xffffff, 0, .7], [cyl(.285, .285, .26), 0x1f9bd8, 0, .02]]),
  tong: () => fuse([[box(.42, .1, 1), 0xff7ab8], [box(.46, .07, 1.04), 0xffffff, 0, -.08], [tor(.2, .045, 6, 10, Math.PI), 0x3a5cff, 0, .03, -.05]]),
  ferraille: () => fuse([[box(.9, .12, .6), 0xc4622d, 0, -.1, 0, .2, 0, .3], [cyl(.13, .13, 1.1), 0x8a5a44, .1, .1, 0, 1.2, .3, 0], [tor(.26, .09), 0xa7afb5, -.15, .16, .1, .5, .4, 0]]),
  boulon: () => fuse([[cyl(.36, .36, .24, 6), 0xaab4bb, 0, .28], [cyl(.17, .17, .66), 0x8b969e, 0, -.12], [tor(.18, .03, 5, 10), 0x6b757c, 0, -.2, 0, Math.PI / 2], [tor(.18, .03, 5, 10), 0x6b757c, 0, -.34, 0, Math.PI / 2]]),
  pneu: () => fuse([[tor(.55, .25, 9, 20), 0x2b2f36], [cyl(.3, .3, .2), 0xb9c2c9, 0, 0, 0, Math.PI / 2], [cyl(.12, .12, .24), 0xe8433f, 0, 0, 0, Math.PI / 2]]),
  caddie: () => { const p = [], c = 0xc3ced6; for (let i = 0; i < 6; i++) { const x = -.75 + i * .3; p.push([box(.05, .8, .05), c, x, 0, .5], [box(.05, .8, .05), c, x, 0, -.5], [box(.05, .05, 1), c, x, -.4, 0]); } for (const y of [-.4, 0, .4]) p.push([box(1.6, .06, .06), c, 0, y, .5], [box(1.6, .06, .06), c, 0, y, -.5], [box(.06, .06, 1), c, .78, y, 0], [box(.06, .06, 1), c, -.78, y, 0]); p.push([box(.12, .12, 1.1), 0xff5a36, -.95, .5, 0]); for (const x of [-.6, .6]) for (const z of [-.4, .4]) p.push([cyl(.14, .14, .1), 0x2b2f36, x, -.65, z, Math.PI / 2]); return fuse(p); },
  helice: () => { const p = [[sph(.24), 0xe0b04a]]; for (let i = 0; i < 4; i++) { const a = i * TAU / 4; p.push([sph(.4, 10, 8), 0xd1943a, Math.cos(a) * .55, 0, Math.sin(a) * .55, .5, -a, 0, 1.15, .16, .62]); } return fuse(p); },
  plaque: () => { const p = [[box(1.4, .12, 1), 0x9c4f33], [box(1.42, .06, .25), 0x5d7d86, 0, .05, .2]]; for (const x of [-.55, 0, .55]) for (const z of [-.38, .38]) p.push([sph(.07, 6, 5), 0xd9a58b, x, .08, z]); return fuse(p); },
  hublot: () => fuse([[tor(.42, .14, 8, 18), 0xf2b632], [cyl(.4, .4, .06, 18), 0x9fe8ff, 0, 0, 0, Math.PI / 2], ...[0, 1, 2, 3, 4, 5].map(i => [sph(.07, 6, 5), 0xfff0b0, Math.cos(i * TAU / 6) * .42, Math.sin(i * TAU / 6) * .42, .13])]),
  vase: () => fuse([[lathe([[0, -.6], [.24, -.6], [.2, -.5], [.44, -.1], [.38, .2], [.16, .4], [.26, .58], [.2, .56]], 16), 0xffc93c], [tor(.425, .035, 6, 18), 0x2f6fd6, 0, -.05, 0, Math.PI / 2], [tor(.31, .03, 6, 18), 0xe8433f, 0, .27, 0, Math.PI / 2]]),
  amphore: () => fuse([[lathe([[0, -.8], [.12, -.75], [.42, .05], [.36, .35], [.14, .5], [.14, .72], [.22, .78]], 16), 0xe08a4c], [tor(.18, .045, 6, 12), 0xb5602c, .27, .52], [tor(.18, .045, 6, 12), 0xb5602c, -.27, .52], [cyl(.425, .4, .1, 16), 0x3a2b2b, 0, .02]]),
  baril: () => fuse([[cyl(.5, .5, 1.2, 14), 0xf08a1d], ...[-.55, 0, .55].map(y => [tor(.51, .05, 6, 18), 0x3b3b42, 0, y, 0, Math.PI / 2]), [cyl(.512, .512, .28, 14), 0x23232a, 0, .27], [cyl(.516, .516, .1, 14), 0xffd21f, 0, .27]]),
  flotteur: () => fuse([[sph(.45, 14, 10), 0xff6b2d], [tor(.45, .06, 6, 18), 0xffffff, 0, 0, 0, Math.PI / 2], [cyl(.08, .08, .3), 0x3b4a57, 0, .5], [tor(.13, .04, 6, 10), 0xd9c27a, 0, .72]]),
  filet: () => { const p = [[sph(.34, 8, 6), 0x2f8f83, 0, -.1, 0, 0, 0, 0, 1.3, .7, 1.1]]; for (let i = 0; i < 5; i++) p.push([tor(.5, .045, 5, 12), i % 2 ? 0x3fb8a6 : 0x1f6f68, 0, 0, 0, i * .63, i * 1.1, 0, 1, .8, 1]); p.push([sph(.14, 8, 6), 0xff8a2a, .45, .15, .1], [sph(.14, 8, 6), 0xff8a2a, -.35, .2, -.25]); return fuse(p); },
  algue: () => fuse([...[0, 1, 2, 3, 4].map(i => [sph(.5, 8, 5), i % 2 ? 0x5f9a2e : 0x86b93a, Math.cos(i * 1.26) * .15, (i - 2) * .12, Math.sin(i * 1.26) * .15, 0, i * .7, .15, 1.3, .22, .6]), [tor(.33, .07, 6, 14), 0xd9c27a, 0, 0, 0, 0, Math.PI / 2, 0, 1.3, 1.3, 1]]),
  obsidienne: () => fuse([[ico(.5), 0x3b3350, 0, 0, 0, .4, .2, 0, 1, .8, 1.1], [ico(.28), 0x5a4d80, .3, .12, .1]]),
  minerai: () => fuse([[ico(.5), 0x6d5a58, 0, 0, 0, 0, .3, .2, 1, .85, 1], [ico(.18), 0xffa63d, .3, .25, .15], [ico(.15), 0xffa63d, -.3, .2, .25], [ico(.16), 0xffc06a, .05, .3, -.33]]),
  cristal: () => fuse([[cone(.2, 1.1, 6), 0xff7ae0, 0, .15], [cone(.15, .8, 6), 0xffa6ee, .25, 0, .05, 0, 0, -.5], [cone(.14, .7, 6), 0xd65cff, -.24, 0, .08, .2, 0, .5], [ico(.24), 0x7a4a8a, 0, -.35]]),
  geode: () => fuse([[new THREE.SphereGeometry(.7, 12, 9, 0, TAU, Math.PI / 2, Math.PI / 2), 0x83716b, 0, .1], [cyl(.6, .3, .12, 12), 0x9d5cff, 0, .08], ...[0, 1, 2, 3, 4].map(i => [cone(.12, .4, 5), i % 2 ? 0xc79bff : 0xeed3ff, Math.cos(i * TAU / 5) * .3, .25, Math.sin(i * TAU / 5) * .3])]),
  os: () => fuse([[cyl(.12, .12, .8, 8), 0xf1ead6], ...[-1, 1].flatMap(s => [[sph(.17, 8, 6), 0xfffaf0, .11, s * .42], [sph(.17, 8, 6), 0xfffaf0, -.11, s * .42]])]),
  perle: () => fuse([[sph(.34, 16, 12), 0x9b8cff, 0, .1], [new THREE.SphereGeometry(.56, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), 0xd9c9d6, 0, .08, 0, 0, 0, 0, 1, .5, 1]]),
  relique: () => fuse([[ico(.42), 0x39ffd0, 0, .25], [cyl(.3, .45, .2, 6), 0xd9a520, 0, -.35], [tor(.48, .06, 6, 20), 0xffd94a, 0, .25, 0, .5, 0, 0]]),
  piece: () => fuse([[cyl(.4, .4, .1, 16), 0xffd02e, 0, 0, 0, Math.PI / 2], [cyl(.28, .28, .13, 16), 0xffe98a, 0, 0, 0, Math.PI / 2]]),
  cube: () => fuse([[box(1.05, 1.05, 1.05), 0x7f97a5], [box(1.12, .2, 1.12), 0xff6b35], [box(.2, 1.12, 1.12), 0xff6b35], [box(.6, .3, .1), 0xe8433f, .1, .3, .53], [box(.3, .4, .1), 0x3fce8b, -.3, -.25, .53]]),
};

const GIANTS = {
  coffre: () => [solid([[box(3, 1.4, 2), 0x8a4f2a, 0, -.3], [cyl(1, 1, 3, 14), 0xa86234, 0, .4, 0, 0, 0, Math.PI / 2, 1, 1, 1], ...[-1.2, 0, 1.2].map(x => [cyl(1.05, 1.05, .22, 14), 0xf2b632, x, .4, 0, 0, 0, Math.PI / 2]), ...[-1.2, 0, 1.2].map(x => [box(.22, 1.45, 2.08), 0xf2b632, x, -.3]), [box(.5, .6, .2), 0xffe06b, 0, .2, 1.05]]), 1.05, 2.4],
  cygne: () => [solid([[sph(1.6, 16, 12), 0xffffff, 0, -.2, 0, 0, 0, 0, 1.1, .7, 1.5], [box(1.6, .5, 1.8), 0xff7ab8, 0, .6, -.2], [cyl(.3, .4, 2.4), 0xffffff, 0, 1.6, 1.7, -.25], [sph(.55), 0xffffff, 0, 2.9, 1.6], [cone(.25, .8), 0xff8a1f, 0, 2.8, 2.3, Math.PI / 2], [sph(.1, 6, 6), 0x111111, .4, 3.05, 1.9], [sph(.1, 6, 6), 0x111111, -.4, 3.05, 1.9], [sph(1, 12, 8), 0xeef6ff, 1.5, .2, -.4, 0, 0, .3, .4, .7, 1.4], [sph(1, 12, 8), 0xeef6ff, -1.5, .2, -.4, 0, 0, -.3, .4, .7, 1.4]]), 1.4, 4],
  ancre: () => [solid([[cyl(.3, .3, 4.4), 0x55656f, 0, .3], [cyl(.24, .24, 2.6), 0x6b7c87, 0, 1.8, 0, 0, 0, Math.PI / 2], [tor(.5, .16), 0x8a9aa5, 0, 2.8], [tor(1.7, .32, 8, 20, Math.PI), 0x55656f, 0, -.3, 0, 0, 0, Math.PI], [cone(.55, 1, 4), 0x6b7c87, 1.7, 0, 0, 0, 0, -.1], [cone(.55, 1, 4), 0x6b7c87, -1.7, 0, 0, 0, 0, .1]]), 2.1, 4.8],
  cloche: () => [solid([[lathe([[1.6, -1.4], [1.35, -1], [1, .2], [.75, 1], [0, 1.35]], 20), 0xe5a92f], [tor(1.55, .14, 8, 22), 0xffd15c, 0, -1.35, 0, Math.PI / 2], [tor(1.05, .07, 6, 22), 0xffd15c, 0, .1, 0, Math.PI / 2], [tor(.35, .12), 0x7b5a22, 0, 1.6], [sph(.35), 0x7b5a22, 0, -1.4]]), 1.7, 3.6],
  geodeG: () => { const p = [[new THREE.SphereGeometry(2.2, 16, 12, 0, TAU, Math.PI / 2, Math.PI / 2), 0x6f6066, 0, .3], [cyl(1.95, 1, .4, 16), 0x7a35d9, 0, .2]]; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * 1.6; p.push([cone(.3, 1.5 - r * .3, 5), i % 3 ? 0xb985ff : 0xf3dcff, Math.cos(a) * r, .8, Math.sin(a) * r, Math.sin(a) * r * .25, 0, -Math.cos(a) * r * .25]); } return [solid(p, MATGLOW), 1.9, 3.2]; },
  tiki: () => [solid([[box(2.6, 3.8, 2.2), 0x6a5a58], [box(2.9, .5, 2.5), 0x87736e, 0, 1.7], [box(2.9, .4, 2.5), 0x87736e, 0, -1.8], [box(.6, 1.4, .7), 0x87736e, 0, .1, 1.2], [box(.6, .35, .2), 0xff7a2d, .7, .75, 1.1], [box(.6, .35, .2), 0xff7a2d, -.7, .75, 1.1], [box(1.6, .5, .2), 0x2a1f22, 0, -1.1, 1.1], ...[-.5, 0, .5].map(x => [box(.25, .25, .25), 0xfff3d6, x, -1, 1.15])]), 1.95, 4],
  casier: () => { const p = [[box(3.2, .25, 2.2), 0x8a5a34, 0, -1]]; for (const x of [-1.5, -.5, .5, 1.5]) p.push([tor(1.05, .1, 6, 14, Math.PI), 0xa86f3e, x, -.9, 0, 0, Math.PI / 2, 0]); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; p.push([box(3.2, .1, .1), 0xc08a50, 0, -.9 + Math.sin(a) * 1.08, Math.cos(a) * 1.08]); } p.push([sph(.5, 10, 8), 0xe8433f, .2, -.5, 0, 0, 0, 0, 1.6, .6, .8], [sph(.28, 8, 6), 0xff6a50, 1.1, -.4, .4], [sph(.28, 8, 6), 0xff6a50, 1.1, -.4, -.4], [sph(.4, 12, 8), 0xffc21a, -1, .7, .6]); return [solid(p), 1.2, 2.4]; },
  baleine: () => {
    const b = 0x3f7fb5, m = solid([[sph(2.3, 22, 16), b, 0, 0, 0, 0, 0, 0, 1, .85, 1.75], [sph(2.2, 20, 12), 0xe8f2f5, 0, -.35, .35, 0, 0, 0, .93, .75, 1.6], [cone(1.1, 3.4, 12), b, 0, .25, -4.4, -Math.PI / 2 - .12, 0, 0, 1, 1, .8], ...[-1, 1].flatMap(s => [[sph(1, 12, 8), 0x346d9c, s * 1.1, .6, -6, 0, s * -.5, 0, 1.3, .16, .65], [sph(1, 12, 8), 0x346d9c, s * 2.5, -.6, .8, 0, s * .5, s * -.35, 1.25, .16, .6], [sph(.3, 10, 8), 0xffffff, s * 1.75, .35, 2.35], [sph(.17, 8, 6), 0x10222e, s * 1.93, .37, 2.5]]), [cyl(.22, .28, .16), 0x2c5c85, 0, 1.95, .8]]);
    const net = []; for (let i = 0; i < 6; i++) { const z = -2.6 + i * 1.05, r = 2.36 * Math.sqrt(1 - (z / 4.1) ** 2); net.push([tor(r, .07, 5, 22), 0x1f6f68, 0, 0, z, 0, 0, 0, 1, .87, 1]); } for (let i = 0; i < 7; i++) net.push([tor(2.36, .06, 5, 26), 0x2f8f83, 0, 0, 0, 0, Math.PI / 2, i * Math.PI / 7, 1.75, .9, 1]);
    const n = solid(net); m.add(n); m.userData.net = n; return [m, 2.2, 4.4];
  },
  nautilette: () => [solid([[sph(2, 20, 14), 0xf2c230, 0, 0, 0, 0, 0, 0, 1, .95, 2], [cyl(.9, 1.1, 1.3), 0xe0a81c, 0, 2.2, .3], [cyl(.95, .95, .2), 0xc2402e, 0, 2.9, .3], [cyl(.12, .12, 1.4), 0x7a858c, .4, 3.4, .3], [box(.5, .2, .2), 0x7a858c, .4, 4.05, .45], [sph(1.05, 16, 12), 0x9fe8ff, 0, .2, 3.1], [tor(1.05, .16, 8, 22), 0xc2402e, 0, .2, 3.15], ...[1.3, -.3].flatMap(z => [-1, 1].map(s => [tor(.42, .11, 6, 16), 0xc2402e, s * 1.88, .2, z, 0, Math.PI / 2])), [box(3.6, .16, 1), 0xc2402e, 0, 0, -3.2], [box(.16, 3, 1), 0xc2402e, 0, .2, -3.2], ...[0, 1, 2].map(i => [box(.35, 1.7, .12), 0xd9a520, 0, 0, -4.2, 0, 0, i * 1.05])]), 2.1, 5.4],
};

function wreckMesh() {
  const p = [], rust = [0x7a4030, 0x8f4e36, 0x5b5f5e, 0x6d3a2f];
  for (let i = 0; i < 8; i++) { const z = -4.6 + i * 1.3, w = 2.6 * Math.sqrt(1 - Math.pow((z - .3) / 6.4, 2)); p.push([tor(w, .16, 6, 14, Math.PI), 0x4b3230, 0, 2.6, z, 0, 0, Math.PI]); for (let k = 0; k < 7; k++) { if (rnd() < .16) continue; const a = Math.PI + (k + .5) / 7 * Math.PI; p.push([box(w * .46, .12, 1.26), rust[Math.floor(rnd(4))], Math.cos(a) * w, 2.6 + Math.sin(a) * w, z, 0, 0, a + Math.PI / 2]); } }
  p.push([box(3.6, .16, 5), 0x6b4a34, 0, 2.5, -1], [box(2, 1.8, 2.2), 0xd8cdb4, 0, 3.4, -2.2], [box(2.3, .2, 2.5), 0xc2402e, 0, 4.4, -2.2], [cyl(.45, .5, 1.6), 0xc2402e, 0, 5.2, -2.6], [cyl(.47, .47, .3), 0xffffff, 0, 5.4, -2.6], [cyl(.12, .18, 5), 0x6b4a34, .2, 4.4, 2.2, .3, 0, .2], [box(.5, .5, .1), 0x9fe8ff, .5, 3.6, -1.08], [box(.5, .5, .1), 0x9fe8ff, -.5, 3.6, -1.08]);
  const m = solid(p); m.rotation.z = .22; const g = new THREE.Group(); g.add(m); return g;
}
// Algues : la hauteur suit la repousse. Matériau partagé, jamais libéré.
const KELPMAT = toon({ sway: .014, rim: .5, glow: .06 }, { side: THREE.DoubleSide });
const kelpGeo = () => { const p = [[cyl(.06, .12, 6, 6), 0x6b7a22, 0, 3]]; for (let i = 0; i < 11; i++) { const a = i * 2.4, y = .5 + i * .52; p.push([sph(.55, 6, 4), i % 3 ? 0x7fa82c : 0xb7b534, Math.cos(a) * .5, y, Math.sin(a) * .5, 0, -a, .55, 1.15, .1, .38], [sph(.11, 6, 5), 0xf0c84a, Math.cos(a) * .12, y - .1, Math.sin(a) * .12]); } return fuse(p); };
/** Bouquet d'algues : spots = [[x, z, échelle, hauteur]]. */
function kelpMesh(spots) { const m = new THREE.InstancedMesh(kelpGeo(), KELPMAT, spots.length); spots.forEach(([x, z, s, h], i) => m.setMatrixAt(i, M4.compose(P3.set(x, 0, z), Q.setFromEuler(EU.set(0, rnd(TAU), 0)), S3.set(s, h, s)))); m.castShadow = true; m.frustumCulled = false; return m; }
const CUTMESH = {
  algue: () => kelpMesh(Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 11) * 2.7; return [Math.cos(a) * r, Math.sin(a) * r, rnd(.8, 1.1), rnd(.55, .85)]; })),
  filet: () => { const p = [[cyl(.9, 1.2, .5), 0x5f6b48, 0, .2], [cyl(.12, .16, 4), 0x6b4a34, 0, 2]]; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; for (const s of [-1, 1]) p.push([cyl(.04, .04, 3.6, 5), s > 0 ? 0x2f8f83 : 0x1f6f68, Math.cos(a) * .62, 1.95, Math.sin(a) * .62, Math.sin(a) * -.32, 0, Math.cos(a) * .32 + s * .1]); } for (const [y, r] of [[.6, 1.15], [1.5, .85], [2.5, .55]]) p.push([tor(r, .05, 5, 16), 0x3fb8a6, 0, y, 0, Math.PI / 2]); p.push([sph(.32, 10, 8), 0xff8a2a, 0, 4.1], [sph(.22, 8, 6), 0xff8a2a, .9, .9, .3], [sph(.22, 8, 6), 0xff8a2a, -.8, 1, -.4]); return solid(p); },
  epave: wreckMesh,
  roche: () => { const p = [[ico(3, 1), 0x4b3c44, 0, .6, 0, 0, 0, 0, 1, .8, 1]]; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.4 + (i % 3) * .5; p.push([cone(.32, 1.8, 5), i % 2 ? 0xff7ae0 : 0xd65cff, Math.cos(a) * r, 2.3, Math.sin(a) * r, Math.sin(a) * .5, 0, -Math.cos(a) * .5]); } return solid(p, MATGLOW); },
  chaine: () => { const p = [[cyl(1, 1.3, .7), 0x4a5560, 0, .3]]; for (let i = 0; i < 6; i++) p.push([tor(.34, .11, 6, 12), 0x8496a5, 0, .9 + i * .52, 0, 0, i % 2 ? Math.PI / 2 : 0, 0, 1, 1.25, 1]); return solid(p); },
};

// ---------- Base ----------
const COMPTOIR = V(14, 0, BASE_Z), TANK = V(-14, 0, BASE_Z), LEVER = V(-10.2, 0, BASE_Z + 3), CONSOLE = V(-17.6, 0, BASE_Z + 3.6);
const BELT = { x0: TANK.x + 2.4, x1: COMPTOIR.x - 2.2, z: BASE_Z, jam: null }, CX = 6;
const Base = (() => {
  const g = new THREE.Group(); scene.add(g);
  // Ponton
  const deck = []; for (let i = 0; i < 19; i++) deck.push([box(2.5, .16, 17), i % 2 ? 0xb98a5c : 0xa87a4e, -23.4 + i * 2.6, .02, BASE_Z + 4.5]);
  for (let i = 0; i < 24; i++) deck.push([box(1.05, .18, .5), i % 2 ? 0xffd21f : 0x23282e, -24 + i * 2.05, .04, BASE_Z - 4.3]);
  g.add(solid(deck));
  // Comptoir de vente
  const stall = [[box(5, 1.7, 3), 0xd9543a, 0, .85], [box(5.4, .25, 3.4), 0xffe9c4, 0, 1.8], ...[-1, 1].flatMap(s => [[cyl(.12, .12, 3.4), 0xffffff, s * 2.4, 3.2, -1.3], [cyl(.12, .12, 3.4), 0xffffff, s * 2.4, 3.2, 1.3]])];
  for (let i = 0; i < 8; i++) stall.push([box(.72, .14, 4.2), i % 2 ? 0xffffff : 0xff5a36, -2.52 + i * .72, 4.9, 0, .16]);
  stall.push([box(1.1, .7, .8), 0x2f6fd6, 1.4, 2.25, .3], [box(.9, .4, .1), 0xbdf7c0, 1.4, 2.35, .75], [cyl(.5, .4, .3), 0xf2b632, -1.2, 2.05, .4], ...[0, 1, 2].map(i => [cyl(.3, .3, .1), 0xffd94a, -1.2, 2.25 + i * .1, .4]));
  const stallM = solid(stall); stallM.position.copy(COMPTOIR); g.add(stallM);
  // Cuve
  const tank = solid([[cyl(2.3, 2.5, .8, 20), 0x3b4a57, 0, .4], [cyl(2.3, 2.3, .5, 20), 0xff6b35, 0, 4.5], [sph(2.3, 20, 10), 0xff6b35, 0, 4.7, 0, 0, 0, 0, 1, .35, 1], [cyl(.5, .5, 1), 0x3b4a57, 0, 5.6], ...[0, 1, 2, 3].map(i => [box(.3, 4, .3), 0x3b4a57, Math.cos(i * TAU / 4 + .78) * 2.25, 2.5, Math.sin(i * TAU / 4 + .78) * 2.25]), [cyl(.5, .5, 1.4), 0x3b4a57, 2.2, 1, 0, 0, 0, Math.PI / 2], [cyl(.42, .42, 1), 0x3b4a57, 0, 1.6, -2.4, Math.PI / 2]]);
  tank.position.copy(TANK); g.add(tank);
  const glass = new THREE.Mesh(cyl(2.05, 2.05, 3.7, 24), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .16, depthWrite: false })); glass.position.set(TANK.x, 2.6, TANK.z);
  const fill = solid([[cyl(1.9, 1.9, 1, 20), 0x7a6a3f, 0, .5], ...Array.from({ length: 16 }, (_, i) => [ico(.35), [0xe8433f, 0x3fce8b, 0xffc93c, 0x2b2f36][i % 4], Math.cos(i * 2.4) * Math.sqrt(i / 16) * 1.6, 1, Math.sin(i * 2.4) * Math.sqrt(i / 16) * 1.6])]); fill.position.set(TANK.x, .8, TANK.z);
  g.add(fill, glass);
  // Levier et console
  const lev = solid([[box(1.1, .6, .9), 0x3b4a57, 0, .3]]); lev.position.copy(LEVER); g.add(lev);
  const arm = solid([[cyl(.1, .1, 1.7), 0xd7dee4, 0, .85], [sph(.28), 0xff3b3b, 0, 1.8]]); arm.position.set(LEVER.x, .6, LEVER.z); arm.rotation.z = -.6; g.add(arm);
  const con = solid([[box(1.9, 1.2, 1), 0x2f6fd6, 0, .6], [box(1.9, .12, 1.1), 0xffe9c4, 0, 1.3, 0, .3], [cyl(.4, .4, .1, 18), 0xffffff, 0, 1.42, .05, .3]]); con.position.copy(CONSOLE); g.add(con);
  const needle = solid([[box(.07, .06, .34), 0xff3b3b, 0, 0, -.14]]); needle.position.set(CONSOLE.x, 1.5, CONSOLE.z + .05); g.add(needle);
  // Convoyeur
  const L = BELT.x1 - BELT.x0, mid = (BELT.x0 + BELT.x1) / 2, bp = [[box(L, .3, 1.9), 0x2b323a, 0, .35]];
  for (const s of [-1, 1]) bp.push([box(L, .5, .18), 0xffc21a, 0, .4, s * 1.05]); for (let i = 0; i < 6; i++) bp.push([box(.3, .4, 2), 0x3b4a57, -L / 2 + 1.6 + i * (L - 3) / 5, .15]);
  const belt = solid(bp); belt.position.set(mid, 0, BELT.z); g.add(belt);
  const stripes = new THREE.InstancedMesh(fuse([[box(.22, .06, 1.8), 0x6a7884]]), MAT, 16); stripes.frustumCulled = false; g.add(stripes);
  // Compacteur (visible une fois acheté)
  const comp = solid([[box(2.4, .5, 3.4), 0x3b4a57, 0, 2.6], [box(.4, 2.6, 3.2), 0xff6b35, -1.1, 1.5, 0], [box(.4, 2.6, 3.2), 0xff6b35, 1.1, 1.5, 0], [cyl(.35, .35, 1.1), 0xd7dee4, 0, 3.3, .8], [cyl(.35, .35, 1.1), 0xd7dee4, 0, 3.3, -.8]]); comp.position.set(CX, 0, BELT.z); g.add(comp);
  const press = solid([[box(1.7, .7, 1.7), 0xffc21a], [cyl(.2, .2, 1.4), 0xd7dee4, 0, .9]]); press.position.set(CX, 2.1, BELT.z); g.add(press);
  // Bob le robot
  const bob = new THREE.Group(), bobB = solid([[box(1, 1.1, .8), 0xf2f5f7, 0, .95], [box(.8, .55, .7), 0x3fc8ff, 0, 1.75], [cyl(.05, .05, .5), 0x3b4a57, 0, 2.2], [sph(.13, 8, 6), 0xff3b3b, 0, 2.5], [cyl(.35, .45, .4), 0x3b4a57, 0, .25], [box(.5, .3, .05), 0xffc21a, 0, 1, .42], [sph(.12, 8, 6), 0x10222e, .19, 1.78, .35], [sph(.12, 8, 6), 0x10222e, -.19, 1.78, .35]]); bob.add(bobB); bob.position.set(CONSOLE.x + 1.8, 0, CONSOLE.z); g.add(bob);
  // Fanions
  const flags = [[cyl(.14, .18, 6), 0xffffff, -23, 3, BASE_Z - 3], [cyl(.14, .18, 6), 0xffffff, 23, 3, BASE_Z - 3]];
  for (let i = 1; i < 23; i++) { const x = -23 + i * 2, y = 5.9 - Math.sin(i / 23 * Math.PI) * 1.6; flags.push([cone(.42, .8, 3), [0xff4f6d, 0xffc21a, 0x3fc8ff, 0x86e84a][i % 4], x, y, BASE_Z - 3, Math.PI]); }
  g.add(solid(flags));
  const lamps = [-10, 10].map(x => { const l = new THREE.PointLight(0xffd9a0, 0, 34, 1.3); l.position.set(x, 7, BASE_Z + 1); g.add(l); return l; });
  return { g, fill, arm, needle, stripes, comp, press, bob, lamps, L };
})();

// Pastilles d'amélioration
const pads = UPG.map((u, i) => {
  const p = V(-13.75 + (i % 6) * 5.5, 0, BASE_Z + (i < 6 ? 7.2 : 11.6)), m = solid([[cyl(1.3, 1.45, .3, 20), 0xffffff, 0, .15], [cyl(1.05, 1.05, .36, 20), 0xffffff, 0, .16]], toon({ rim: .6 })); m.position.copy(p); m.castShadow = false; Base.g.add(m);
  return { u, p, m, L: label('', () => V(p.x, 1.1, p.z), { cls: 'pad' }) };
});

// ---------- Tuyau ----------
const ROPE = 34, rope = Array.from({ length: ROPE }, (_, i) => ({ p: V(-14 + i * .1, 1, 27), o: V(-14 + i * .1, 1, 27) }));
const hoseM = new THREE.InstancedMesh(fuse([[cyl(.24, .24, 1, 9), 0xff8a2a], [cyl(.29, .29, .16, 9), 0x3b2a22, 0, .3], [cyl(.29, .29, .16, 9), 0x3b2a22, 0, -.2]]), MAT, ROPE - 1); hoseM.frustumCulled = false; hoseM.castShadow = true; scene.add(hoseM);
const nozM = solid([[cyl(.28, .75, 1.2, 14), 0xff6b35, 0, -.1], [tor(.74, .1, 8, 18), 0xffe9c4, 0, -.7, 0, Math.PI / 2], [cyl(.32, .32, .4), 0x2b323a, 0, .6], [box(.15, .5, .6), 0x2b323a, 0, .3, .45]]); scene.add(nozM);
const suckM = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 6, true), new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float uTime;varying vec2 u;void main(){float s=smoothstep(.55,1.,sin((u.x*6.+u.y*2.5+uTime*3.)*6.28318)*.5+.5);gl_FragColor=vec4(.55,.95,1.,(s*.3+.05)*smoothstep(0.,.5,u.y));}',
})); scene.add(suckM);

// ---------- Objets : une seule InstancedMesh par type ----------
const itemMesh = {}, ITEM_MAX = 220;
for (const [k, t] of Object.entries(TYPES)) {
  const mat = toon({ glow: t.glow || 0, rim: .55 }), m = new THREE.InstancedMesh(MODELS[k](), mat, ITEM_MAX);
  m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; scene.add(m); itemMesh[k] = m;
}
const beacon = new THREE.InstancedMesh(cyl(.35, .35, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe45c, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }), 14); beacon.frustumCulled = false; scene.add(beacon);

// ---------- Décor de zone ----------
let zoneRoot = null, zone = null, decor = null;
const colD = new THREE.Color(), colC = new THREE.Color();
function buildZone(z) {
  if (zoneRoot) freeTree(zoneRoot);
  zone = z; zoneRoot = new THREE.Group(); scene.add(zoneRoot); const K = z.look, own = m => (m.userData.ownMat = true, m);
  const D = decor = { corals: [], geysers: [], cur: [], cuts: [] };
  hemi.intensity = K.hemi; sun.intensity = K.sun; U.uCaus.value = K.caustic; Post.mix.uniforms.dk.value = z.dark ? .7 : 0;
  hemi.color.set(z.dark ? 0x5f9ad0 : K.hemiC || 0xd8faff); sun.color.set(K.sunC || 0xfff3d6);
  Base.lamps.forEach(l => l.intensity = z.dark ? 95 : z.id === 'volcan' ? 40 : 0);

  // Fond : plat dans l'arène, dunes puis falaises au-delà.
  const fg = new THREE.PlaneGeometry(190, 190, 95, 95); fg.rotateX(-Math.PI / 2); fg.translate(0, 0, 4); const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getZ(i), out = Math.max(Math.abs(x) - ARENA - 2, -y - ARENA - 2, y - SOUTH - 2, 0); fp.setY(i, (Math.sin(x * .35) * Math.cos(y * .3) * .12 - .06) + Math.min(out * .55, 16) + (out > 1 ? Math.sin(x * .5 + y * .7) * 1.2 : 0)); }
  fg.computeVertexNormals();
  const fm = new THREE.MeshLambertMaterial({ color: 0xffffff }); fm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { cD: { value: new THREE.Color(K.floorD) }, cC: { value: new THREE.Color(K.floorC) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}uniform vec3 cD,cC;
      float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float n1=ns(vW.xz*.55),n2=ns(vW.xz*2.3);float gr=texture2D(uGrime,(vec2(vW.x,vW.z-4.)+${GSIZE / 2}.)/${GSIZE}.).r;
      gr=smoothstep(.12,.75,gr+(n1-.5)*.35+(n2-.5)*.15);
      float rp=sin((vW.x*.6+vW.z)*2.6+n1*5.)*.5+.5;
      vec3 cl=cC*(.9+.1*rp+.08*n2),di=cD*(.72+.5*n1*n2+.12*n2);diffuseColor.rgb=mix(cl,di,gr);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb+=gl_FragColor.rgb*caus(vW.xz)*uCaus*(1.-.6*gr);');
  };
  const floor = own(new THREE.Mesh(fg, fm)); floor.receiveShadow = true; zoneRoot.add(floor);

  const free = (x, y, r) => Math.abs(x) < 25 && y > BASE_Z - 7 ? false : !(z.cuts || []).some(c => Math.hypot(x - c.x, y - c.z) < c.r + r) && !(z.volcano && Math.hypot(x - z.volcano.x, y - z.volcano.z) < z.volcano.r + 3 + r) && !(z.lava || []).some(l => Math.hypot(x - l[0], y - l[1]) < l[2] + r) && !z.giants.some(g => Math.hypot(x - g.x, y - g.z) < 4);
  const spot = r => { for (let i = 0; i < 40; i++) { const x = rnd(-ARENA, ARENA), y = rnd(-ARENA, 40); if (free(x, y, r)) return [x, y]; } return null; };
  // Rochers de bordure
  const rk = new THREE.Color(K.rock), rocks = [];
  for (let i = 0; i < 70; i++) { const s = Math.floor(rnd(4)), t = rnd(-46, 46), o = rnd(3, 9), x = s === 0 ? -ARENA - o : s === 1 ? ARENA + o : t, y = s < 2 ? t + 4 : s === 2 ? -ARENA - o : SOUTH + o; rocks.push([ico(rnd(1.4, 4), 1), rk.clone().multiplyScalar(rnd(.75, 1.2)).getHex(), x, rnd(0, 1.5) + Math.max(0, o - 4) * .5, y, rnd(3), rnd(3), 0, 1, rnd(.7, 1.6), 1]); }
  zoneRoot.add(solid(rocks, MATDECO));
  // Algues géantes en bordure, hors du terrain et jamais devant la caméra (côté sud).
  if (z.kelp) zoneRoot.add(kelpMesh(Array.from({ length: 110 }, (_, i) => { const o = rnd(1.5, 11), t = rnd(-46, 24), s = i % 3; return [s === 0 ? -ARENA - o : s === 1 ? ARENA + o : rnd(-46, 46), s < 2 ? t : -ARENA - o, rnd(1.2, 1.9), rnd(1.5, 2.6)]; })));
  // Coraux qui poussent quand le sol est propre
  const shapes = [
    c => { const p = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6, l = .3 + (i % 3) * .12; p.push([cyl(.08, .15, 1.5, 6), c, Math.cos(a) * l * .9, .7, Math.sin(a) * l * .9, Math.sin(a) * .5, 0, -Math.cos(a) * .5], [sph(.15, 6, 5), 0xffffff, Math.cos(a) * l * 2.05, 1.42, Math.sin(a) * l * 2.05]); } return fuse(p); },
    c => fuse([[sph(.8, 12, 8), c, 0, .35, 0, 0, 0, 0, 1, .7, 1], ...[0, 1, 2].map(i => [tor(.3 + i * .22, .05, 5, 16), 0xffffff, 0, .86 - i * .17, 0, Math.PI / 2])]),
    c => fuse([0, 1, 2, 3, 4].map(i => { const a = i * TAU / 5, h = .8 + (i % 3) * .5; return [lathe([[.14, 0], [.2, h * .6], [.3, h], [.18, h]], 8), c, Math.cos(a) * .35, 0, Math.sin(a) * .35]; })),
    c => fuse([[cyl(.1, .16, .5, 6), c, 0, .2], [cyl(1, 1, .1, 14, 1), c, 0, 1.1, 0, Math.PI / 2, 0, 0, 1, 1, .85], ...[-.6, -.3, 0, .3, .6].map(x => [box(.05, 1.5, .14), 0xffffff, x, 1.05])]),
  ];
  const cg = toon({ grime: .95, glow: z.dark ? .55 : 0, rim: .4 });
  shapes.forEach((f, s) => { const n = 26, m = own(new THREE.InstancedMesh(f(K.coral[s % K.coral.length]), cg, n)); m.castShadow = true; m.frustumCulled = false; const list = []; for (let i = 0; i < n; i++) { const c = spot(1); if (c) list.push({ x: c[0], z: c[1], s: rnd(.6, 1.35), r: rnd(TAU), g: .35 }); } m.count = list.length; D.corals.push({ m, list }); zoneRoot.add(m); });
  // Herbiers
  { const blade = new THREE.PlaneGeometry(.2, 1.7, 1, 4); blade.translate(0, .85, 0); const bp = blade.attributes.position; for (let i = 0; i < bp.count; i++) bp.setX(i, bp.getX(i) * (1 - bp.getY(i) / 2)); const cols = []; const c0 = new THREE.Color(K.grass).multiplyScalar(.45), c1 = new THREE.Color(K.grass); for (let i = 0; i < bp.count; i++) { colD.copy(c0).lerp(c1, bp.getY(i) / 1.7); cols.push(colD.r, colD.g, colD.b); } blade.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const N = 1700, m = own(new THREE.InstancedMesh(blade, toon({ grime: .9, sway: .16, rim: 0, glow: z.dark ? .4 : .05 }, { side: THREE.DoubleSide }), N)); let k = 0; for (let t = 0; t < 70 && k < N; t++) { const c = spot(1.5); if (!c) continue; for (let i = 0; i < 26 && k < N; i++) { const a = rnd(TAU), d = Math.sqrt(rnd()) * 2.6, s = rnd(.6, 1.4); Q.setFromEuler(EU.set(0, rnd(TAU), 0)); m.setMatrixAt(k++, M4.compose(P3.set(c[0] + Math.cos(a) * d, -.05, c[1] + Math.sin(a) * d), Q, S3.set(1.2, s, 1.2))); } } m.count = k; m.frustumCulled = false; zoneRoot.add(m); }
  // Poissons : reviennent avec la propreté
  { const fc = [0xffa23f, 0x3fc8ff, 0xff4f6d, 0xfff04a]; const m = own(new THREE.InstancedMesh(fuse([[sph(.3, 8, 6), 0xffffff, 0, 0, 0, 0, 0, 0, .5, .8, 1.5], [cone(.26, .42, 4), 0xffffff, 0, 0, -.58, Math.PI / 2, 0, 0, .4, 1, 1], [sph(.06, 5, 4), 0x111111, .13, .06, .28], [sph(.06, 5, 4), 0x111111, -.13, .06, .28]]), toon({ rim: .6, glow: z.dark ? .5 : 0 }), 150)); m.frustumCulled = false;
    D.fish = { m, list: Array.from({ length: 150 }, (_, i) => { const sc = Math.floor(i / 15); m.setColorAt(i, colD.set(fc[sc % 4])); return { sc, a: rnd(-.35, .35), r: rnd(-1.6, 1.6), y: rnd(-1, 1), s: rnd(.7, 1.3) }; }), schools: Array.from({ length: 10 }, () => ({ x: rnd(-24, 24), z: rnd(-28, 16), r: rnd(6, 14), y: rnd(3.5, 8), w: rnd(.15, .35) * (rnd() < .5 ? -1 : 1), p: rnd(TAU) })) }; m.count = 0; zoneRoot.add(m); }
  // Rayons de lumière
  if (!z.dark) { const rm = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, c: { value: new THREE.Color(K.rayC || 0xd9fff6) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;varying float k;void main(){u=uv;k=modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uTime;uniform vec3 c;varying vec2 u;varying float k;void main(){float e=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x);float a=e*u.y*(1.-u.y*.35)*(.55+.45*sin(uTime*.6+k));gl_FragColor=vec4(c,a*.13);}' });
    for (let i = 0; i < 12; i++) { const m = own(new THREE.Mesh(new THREE.PlaneGeometry(rnd(3, 7), 30), rm)); m.position.set(rnd(-36, 36), 12, rnd(-36, 14)); m.rotation.set(0, rnd(-.4, .4), .3); zoneRoot.add(m); } }
  // Courants
  for (const c of z.currents) { const w = c.z1 - c.z0, m = own(new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2 + 8, w), new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, d: { value: Math.sign(c.fx) } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uTime,d;varying vec2 u;void main(){float y=u.y*7.,r=floor(y),o=fract(sin(r*37.7)*91.3);float x=fract(u.x*(2.+o*2.)-d*uTime*(.18+o*.16)+o);x=d>0.?x:1.-x;float s=smoothstep(.0,.9,x)*step(x,.92)*smoothstep(.5,.1,abs(fract(y)-.5));gl_FragColor=vec4(.85,1.,1.,(s*.4+.06)*smoothstep(0.,.12,u.y)*smoothstep(1.,.88,u.y));}` }))); m.rotation.x = -Math.PI / 2; m.position.set(0, .16, (c.z0 + c.z1) / 2); zoneRoot.add(m); }
  // Sources de bulles
  for (const b of z.bubbles) { const m = solid([[tor(1.2, .35, 8, 16), 0x9fe8ff, 0, .15, 0, Math.PI / 2], [cyl(1, 1, .1, 16), 0xdffaff, 0, .1]], MATGLOW); m.position.set(b[0], 0, b[1]); zoneRoot.add(m); }
  // Volcan, lave, geysers
  const lavaM = c => new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uTime;varying vec3 p;float h(vec2 a){return fract(sin(dot(a,vec2(41.,289.)))*43758.);}float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float v=n(p.xz*1.1+uTime*.25+n(p.xz*.7-uTime*.2)*2.);vec3 c=mix(vec3(.28,.03,.01),vec3(1.9,.62,.08),smoothstep(.3,.7,v));gl_FragColor=vec4(c,1.);}' });
  if (z.volcano) {
    const v = z.volcano, p = [[lathe([[v.r + 3.5, -.2], [v.r + .4, 1.4], [v.r - 1.6, 4.5], [3, 9], [2.2, 9], [1.8, 8]], 18), 0x41343a]]; for (let i = 0; i < 16; i++) { const a = i * 2.4; p.push([ico(rnd(.8, 1.8), 1), 0x55434a, Math.cos(a) * (v.r + 1), rnd(.2, 1.4), Math.sin(a) * (v.r + 1), rnd(3), rnd(3)]); }
    const m = solid(p, toon({ grime: .5 }, { side: THREE.DoubleSide })); m.position.set(v.x, 0, v.z); zoneRoot.add(m);
    const l = own(new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), lavaM())); l.rotation.x = -Math.PI / 2; l.position.set(v.x, 8.6, v.z); zoneRoot.add(l);
    const pl = new THREE.PointLight(0xff7a2d, 60, 40, 1.4); pl.position.set(v.x, 11, v.z + 1); zoneRoot.add(pl);
  }
  for (const [x, y, r] of z.lava || []) { const m = own(new THREE.Mesh(new THREE.CircleGeometry(r, 28), lavaM())); m.rotation.x = -Math.PI / 2; m.position.set(x, .12, y); zoneRoot.add(m); const p = []; for (let i = 0; i < 14; i++) { const a = i * TAU / 14; p.push([ico(rnd(.35, .7)), 0x3a2d32, Math.cos(a) * r, .1, Math.sin(a) * r, rnd(3), rnd(3)]); } const c = solid(p); c.position.set(x, 0, y); zoneRoot.add(c); }
  for (const [x, y] of z.geysers || []) { const mat = new THREE.MeshBasicMaterial({ color: 0x552010 }), g = own(new THREE.Mesh(new THREE.CircleGeometry(1.1, 18), mat)); g.rotation.x = -Math.PI / 2; g.position.set(x, .55, y); zoneRoot.add(g); const c = solid([[cyl(1.2, 2, .9, 12, 1), 0x5a474d, 0, .05]]); c.position.set(x, 0, y); zoneRoot.add(c); const ring = own(new THREE.Mesh(new THREE.RingGeometry(5.6, 6, 40), new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: 0, depthWrite: false }))); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .2, y); zoneRoot.add(ring); D.geysers.push({ x, z: y, mat, ring, t: rnd(6, 16) }); }
  // Éléments à découper
  for (const c of z.cuts || []) { const m = CUTMESH[c.kind](); m.position.set(c.x, 0, c.z); m.rotation.y = c.rot; zoneRoot.add(m); D.cuts.push({ ...c, max: c.hp, pos: V(c.x, 0, c.z), m, alive: true, hit: 0, grow: 1, wait: 0 }); }
}

/** Recalcule la carte de saleté depuis les déchets restants. */
function updateGrime(items, clean, k) {
  grimeT.fill(z01(.62 * (1 - clean * 1.15)));
  const cell = GSIZE / GR, splat = (x, z, r, amp) => { const cx = (x + GSIZE / 2) / cell - .5, cz = (z - 4 + GSIZE / 2) / cell - .5, R = r / cell; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(GR - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(GR - 1, cx + R); i++) { const d = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (R * R); if (d > 0) grimeT[j * GR + i] += d * amp; } };
  for (const it of items) if (it.state === 'free' && !it.t.bonus) splat(it.pos.x, it.pos.z, 4.2, .3);
  for (const c of decor.cuts) if (c.alive && !c.soft) splat(c.x, c.z, c.r + 4, .8);
  for (let i = 0; i < grime.length; i++) { grime[i] += (Math.min(1, grimeT[i]) - grime[i]) * k; grimePx[i] = grime[i] * 255; }
  grimeTex.needsUpdate = true;
  for (const { m, list } of decor.corals) { list.forEach((c, i) => { c.g += ((1 - grimeAt(c.x, c.z)) * .8 + .35 - c.g) * k; const s = c.s * c.g; m.setMatrixAt(i, M4.compose(P3.set(c.x, -.05, c.z), Q.setFromEuler(EU.set(0, c.r, 0)), S3.setScalar(s))); }); m.instanceMatrix.needsUpdate = true; }
}
const z01 = v => clamp(v, 0, 1);
const look = V();
function drawDecor(t, clean) {
  const { m, list, schools } = decor.fish; m.count = Math.floor(list.length * z01(clean * 1.1));
  for (let i = 0; i < m.count; i++) { const f = list[i], s = schools[f.sc], a = s.p + t * s.w + f.a, r = s.r + f.r + Math.sin(t + i) * .25, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, d = Math.sign(s.w); Q.setFromEuler(EU.set(0, Math.atan2(-Math.sin(a) * d, Math.cos(a) * d) + Math.sin(t * 9 + i) * .22, 0)); m.setMatrixAt(i, M4.compose(P3.set(x, s.y + f.y + Math.sin(t * 1.3 + i) * .2, z), Q, S3.setScalar(f.s))); }
  m.instanceMatrix.needsUpdate = true;
  colD.set(zone.look.dirty).lerp(colC.set(zone.look.clean), clean); scene.background.copy(colD); scene.fog.color.copy(colD);
}
