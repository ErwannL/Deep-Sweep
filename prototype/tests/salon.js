// Ouvre l'hôte et ses invités dans un navigateur, reliés par le vrai salon de l'application (windows/salon.cjs, npm ci dans windows/ avant).
const playwright = require('playwright'), path = require('path'), fs = require('fs'), JEU = path.resolve(__dirname, '..');
const { creerSalon } = require('../../windows/salon.cjs'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const fichier = f => /^(index\.html|(css|js|vendor)\/[\w.-]+)$/.test(f) ? fs.promises.readFile(path.join(JEU, f)).catch(() => null) : null;
/** Petite image et sans effets : le rendu est logiciel, plusieurs fenêtres se partagent le processeur. fige : le temps n'avance que quand le test le demande. */
exports.ouvrir = async ({ taille = { width: 480, height: 300 }, port = 8840, limites, beaux = false, fige = false } = {}) => {
  const navigateur = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), erreurs = [], ouverts = [];
  const page = async (nom, avant) => {
    const c = await navigateur.newContext({ viewport: taille }), p = await c.newPage(); p.on('pageerror', e => erreurs.push(`${nom} : ${e.stack || e}`)); p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) erreurs.push(`${nom} : ${m.text()}`); });
    if (!beaux) await p.addInitScript(() => { if (!localStorage.deepsweep) localStorage.deepsweep = JSON.stringify({ v: 2, credits: 0, opts: { quality: false, manual: true } }); }); if (fige) await p.addInitScript(() => { window.__dsTest = true; setInterval(() => { if (window.__ds && Net.role === 'host') Net.flush(); }, 30); }); if (avant) await avant(p); return p;
  };
  /** La page de l'application, dont window.appli mène à un salon tenu ici. */
  const application = async (nom, p0 = port) => {
    let p; const salon = creerSalon({ fichier, types: TYPES, limites, port: p0, recu: (...m) => { p.evaluate(m => window.__recu(...m), m).catch(() => {}); } }); ouverts.push(salon);
    p = await page(nom, async p => {
      await p.exposeFunction('__salon', (f, ...a) => salon[f](...a));
      await p.addInitScript(() => { window.appli = { plein: () => false, mettrePlein() {}, quitter() {}, reseau: { heberger: () => __salon('heberger'), rejoindre: a => __salon('rejoindre', a), envoyer: (...a) => { __salon('envoyer', ...a); }, exclure: (...a) => { __salon('exclure', ...a); }, quitter: () => { __salon('quitter'); }, ecouter: f => { window.__recu = f; } } }; });
    });
    await p.goto('file://' + path.join(JEU, 'index.html')); await p.waitForFunction(() => window.__ds); return Object.assign(p, { salon });
  };
  const invite = async (nom, p0 = port) => { const p = await page(nom); await p.goto(`http://127.0.0.1:${p0}/`); await p.waitForFunction(() => window.__ds); return p; };
  return { application, invite, page, erreurs, fermer: async () => { ouverts.forEach(s => s.quitter()); await navigateur.close(); } };
};
