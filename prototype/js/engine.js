// Rendu : matériaux « sous-marins », post-traitement, particules, étiquettes.
'use strict';

let dice = Math.random;
const rnd = (a = 1, b) => b === undefined ? dice() * a : a + dice() * (b - a);
/** Même décor sur tous les PC d'une partie : dans f, rnd ne dépend que de seed. */
function seeded(seed, f) { dice = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try { f(); } finally { dice = Math.random; } }
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const dXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const renderer = (() => {
  try { return new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) {
    const p = document.getElementById('panel'); p.hidden = false; p.innerHTML = '<div class="card"><h2>Pas de 3D ici</h2>' + (window.appli ? '<p>Deep Sweep n’arrive pas à utiliser la carte graphique.</p><p>Mettez son pilote à jour, puis relancez le jeu (Alt + F4 pour le fermer).</p>' : '<p>Ce navigateur n’arrive pas à ouvrir WebGL, dont Deep Sweep a besoin.</p><p>Activez l’accélération matérielle dans ses réglages, ou essayez un autre navigateur à jour, puis rechargez la page.</p>') + '</div>'; throw e;
  }
})();
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 34, 105);
const camera = new THREE.PerspectiveCamera(46, 1, .5, 260);
const hemi = new THREE.HemisphereLight(0xd8faff, 0x46604f, 1.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3d6, 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.camera.far = 120;
scene.add(sun, sun.target);

// ---------- Carte de saleté : le fond redevient beau là où on a nettoyé ----------
const GR = 56, GSIZE = 92, grime = new Float32Array(GR * GR), grimeT = new Float32Array(GR * GR), grimePx = new Uint8Array(GR * GR);
const grimeTex = new THREE.DataTexture(grimePx, GR, GR, THREE.RedFormat); grimeTex.magFilter = grimeTex.minFilter = THREE.LinearFilter; grimeTex.unpackAlignment = 1;
const grimeAt = (x, z) => grime[clamp(Math.floor((z - 4 + GSIZE / 2) / GSIZE * GR), 0, GR - 1) * GR + clamp(Math.floor((x + GSIZE / 2) / GSIZE * GR), 0, GR - 1)];

const U = { uTime: { value: 0 }, uGrime: { value: grimeTex }, uCaus: { value: 1 } };
const GLSL = `
uniform float uTime,uCaus; uniform sampler2D uGrime; varying vec3 vW;
float caus(vec2 p){p=mod(p*.42,6.28318)-250.;vec2 i=p;float c=1.;for(int n=0;n<3;n++){float t=uTime*.55*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}c/=3.;c=1.17-pow(c,1.4);return min(pow(abs(c),8.),1.6);}
`;
/** Ajoute caustiques, saleté locale, liseré lumineux, lueur et balancement à un matériau standard. */
function patch(mat, o = {}) {
  const { grime: g = 0, rim = .35, glow = 0, sway = 0, caust = 1 } = o;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    let v = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vW;');
    if (sway) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh=max(position.y,0.);float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.22;
      transformed.x+=sin(uTime*1.5+ph+hh*.8)*hh*hh*${sway.toFixed(3)};transformed.z+=cos(uTime*1.1+ph)*hh*hh*${(sway * .6).toFixed(3)};`);
    sh.vertexShader = v.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      vW=(modelMatrix*wq).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { vec3 c=gl_FragColor.rgb;
        ${caust ? `c+=c*caus(vW.xz+vW.y*.35)*uCaus*${(caust * .85).toFixed(2)}*smoothstep(-.2,.6,normal.y+.35);` : ''}
        ${rim ? `float ri=1.-max(dot(normalize(vViewPosition),normal),0.);c+=(c+.04)*pow(ri,3.)*${rim.toFixed(2)}*2.;` : ''}
        ${glow ? `c+=diffuseColor.rgb*${glow.toFixed(2)}*(1.+.25*sin(uTime*2.5+vW.x));` : ''}
        ${g ? `float gr=texture2D(uGrime,(vec2(vW.x,vW.z-4.)+${(GSIZE / 2).toFixed(1)})/${GSIZE.toFixed(1)}).r*${g.toFixed(2)};float lu=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(lu*.62,lu*.6,lu*.46),gr);` : ''}
        gl_FragColor.rgb=c; }`);
  };
  mat.customProgramCacheKey = () => JSON.stringify([g, rim, glow, sway, caust]);
  return mat;
}
const ramp = new THREE.DataTexture(new Uint8Array([110, 175, 235, 255]), 4, 1, THREE.RedFormat); ramp.needsUpdate = true;
const toon = (o = {}, extra = {}) => patch(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...extra }), o);
const MAT = toon(), MATDECO = toon({ grime: .9 }), MATGLOW = toon({ glow: .9, rim: .2 });

/** Fusionne des formes [géométrie, couleur, x,y,z, rx,ry,rz, sx,sy,sz] en une seule géométrie colorée. */
function fuse(parts) {
  const P = [], N = [], C = [], col = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [g0, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    g.applyMatrix4(m.compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V(sx, sy, sz)));
    const p = g.attributes.position.array, n = g.attributes.normal.array; col.set(c);
    for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) C.push(col.r, col.g, col.b);
    g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return r;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s), tor = (r, t, a = 8, b = 18, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), lathe = (pts, s = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s);
const solid = (parts, mat = MAT, shadow = true) => { const m = new THREE.Mesh(fuse(parts), mat); m.castShadow = m.receiveShadow = shadow; return m; };
function freeTree(root) { root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material && o.userData.ownMat) o.material.dispose(); }); root.removeFromParent(); }

// ---------- Post-traitement : lueur, vignette, ondulation ----------
const Post = {
  on: true, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad: new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  init() {
    const o = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mk = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, depthTest: false, depthWrite: false });
    this.bright = mk({ t: { value: null } }, 'uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(4.))*smoothstep(.85,1.7,l),1.);}');
    this.blur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.38).rgb+texture2D(t,u-d*1.38).rgb)*.316;c+=(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}');
    this.mix = mk({ t: { value: null }, b: { value: null }, uTime: U.uTime, dk: { value: 0 } }, `uniform sampler2D t,b;uniform float uTime,dk;void main(){vec2 w=u+vec2(sin(u.y*22.+uTime*1.3),cos(u.x*18.+uTime))*.0009;
      vec3 c=texture2D(t,w).rgb+texture2D(b,w).rgb*.75;c=mix(c,1.-exp(-c*1.5),.45);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.14);
      vec2 q=u-.5;c*=1.-dot(q,q)*(.75+dk);gl_FragColor=vec4(max(c,0.),1.);
      #include <colorspace_fragment>
      }`);
    this.quad.frustumCulled = false;
  },
  size(w, h) { this.main.setSize(w, h); this.a.setSize(w >> 2, h >> 2); this.b.setSize(w >> 2, h >> 2); },
  pass(mat, dst) { this.quad.material = mat; renderer.setRenderTarget(dst); renderer.render(this.quad, this.cam); },
  render() {
    if (!this.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.setRenderTarget(this.main); renderer.render(scene, camera);
    this.bright.uniforms.t.value = this.main.texture; this.pass(this.bright, this.a);
    const d = this.blur.uniforms.d.value;
    for (let i = 1; i <= 2; i++) {
      this.blur.uniforms.t.value = this.a.texture; d.set(i * 1.3 / this.a.width, 0); this.pass(this.blur, this.b);
      this.blur.uniforms.t.value = this.b.texture; d.set(0, i * 1.3 / this.a.height); this.pass(this.blur, this.a);
    }
    this.mix.uniforms.t.value = this.main.texture; this.mix.uniforms.b.value = this.a.texture; this.pass(this.mix, null);
  },
};
Post.init();
function resize() {
  const w = innerWidth || 1, h = innerHeight || 1, pr = Math.min(devicePixelRatio || 1, Post.on ? 1.75 : 1);
  renderer.setPixelRatio(pr); renderer.setSize(w, h); Post.size(Math.max(4, Math.floor(w * pr)), Math.max(4, Math.floor(h * pr)));
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- Particules ----------
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), S3 = V(), P3 = V(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
class Pool {
  constructor(n, geo, mat, grav) {
    this.n = n; this.i = 0; this.grav = grav; this.p = Array.from({ length: n }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, max: 1 }));
    this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; for (let i = 0; i < n; i++) this.m.setMatrixAt(i, HIDE);
    this.m.setColorAt(0, new THREE.Color(1, 1, 1)); this.c = new THREE.Color(); scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, s, life, col = 0xffffff) {
    const i = this.i = (this.i + 1) % this.n; Object.assign(this.p[i], { x, y, z, vx, vy, vz, s, life, max: life });
    this.m.setColorAt(i, this.c.set(col)); this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    const k = Math.pow(.25, dt);
    this.p.forEach((p, i) => {
      if (p.life <= 0) return; p.life -= dt;
      if (p.life <= 0) { this.m.setMatrixAt(i, HIDE); return; }
      p.vy += this.grav * dt; p.vx *= k; p.vy *= k; p.vz *= k;
      p.x += (p.vx + (this.grav > 0 ? Math.sin(p.life * 6 + i) * .6 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.s * Math.min(1, p.life / p.max * 2.5); this.m.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
const Bub = new Pool(420, sph(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe4fbff, transparent: true, opacity: .55, depthWrite: false }), 6);
const Spk = new Pool(360, new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ toneMapped: false }), -3);
const bubble = (x, y, z, s = .15, life = 2.4) => Bub.add(x, y, z, rnd(-.5, .5), rnd(1, 2.5), rnd(-.5, .5), s * rnd(.5, 1.4), life);
function burst(p, n, col, sp = 7, s = .16) { for (let i = 0; i < n; i++) { const a = rnd(TAU), e = rnd(-.2, 1.2), v = sp * rnd(.4, 1); Spk.add(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v, s * rnd(.5, 1.3), rnd(.4, 1), col); } }
function puff(p, n, sp = 4, s = .25) { for (let i = 0; i < n; i++) Bub.add(p.x + rnd(-.6, .6), p.y + rnd(-.4, .4), p.z + rnd(-.6, .6), rnd(-sp, sp), rnd(sp), rnd(-sp, sp), s * rnd(.4, 1.3), rnd(.8, 2)); }

// Neige marine
const snow = (() => {
  const n = 700, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rnd(-45, 45); a[i * 3 + 1] = rnd(0, 16); a[i * 3 + 2] = rnd(-42, 48); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .13, transparent: true, opacity: .45, depthWrite: false })); m.frustumCulled = false; scene.add(m); m.wind = V(.35, -.25, .1);
  m.step = dt => { for (let i = 0; i < n; i++) { let x = a[i * 3] + m.wind.x * dt, y = a[i * 3 + 1] + m.wind.y * dt, z = a[i * 3 + 2] + m.wind.z * dt; if (y < 0) y += 16; if (x > 45) x -= 90; if (x < -45) x += 90; if (z > 48) z -= 90; if (z < -42) z += 90; a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; } g.attributes.position.needsUpdate = true; };
  return m;
})();

// ---------- Étiquettes HTML ancrées dans la 3D ----------
const labelBox = document.getElementById('labels'), labels = new Set(), tv = V();
function label(text, at, o = {}) {
  const d = document.createElement('div'); d.className = 'lbl ' + (o.cls || ''); d.textContent = text; labelBox.appendChild(d);
  const L = { d, at, clamp: o.clamp, txt: text, set(t) { if (t !== L.txt) { L.txt = t; d.textContent = t; } }, kill() { d.remove(); labels.delete(L); } };
  labels.add(L); return L;
}
function drawLabels(show) {
  labelBox.style.display = show ? '' : 'none'; if (!show) return;
  const w = innerWidth, h = innerHeight;
  for (const L of labels) {
    const p = L.at(); let ok = !!p && L.txt !== '';
    if (ok) {
      tv.copy(p).project(camera); let x = (tv.x + 1) / 2 * w, y = (1 - tv.y) / 2 * h;
      if (L.clamp) { if (tv.z > 1) { x = w - x; y = h; } const mx = Math.min(100, w * .3); x = clamp(x, mx, w - mx); y = clamp(y, 96, h - 30); }
      else if (tv.z > 1 || x < -80 || x > w + 80 || y < -20 || y > h + 40) ok = false;
      if (ok) L.d.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    if (L.vis !== ok) { L.vis = ok; L.d.style.display = ok ? '' : 'none'; }
  }
}
