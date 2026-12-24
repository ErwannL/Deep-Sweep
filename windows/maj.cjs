// Mise à jour de l'application elle-même (Electron, la fenêtre), rare : le jeu se met à jour seul, voir contenu.cjs.
// Le nouvel installateur est téléchargé pendant la partie, contrôlé (SHA-256 publiée par GitHub) et lancé à la fermeture.
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), { spawn } = require('node:child_process');

const DEPOT = 'ErwannL/Deep-Sweep';
const plusRecent = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function sha256(f) { const h = createHash('sha256'); for await (const c of fs.createReadStream(f)) h.update(c); return h.digest('hex'); }

/** Réponse de GitHub : tout ou rien. Sans empreinte valide, pas de mise à jour. */
function lireVersion(r) {
  const v = /^v(\d+\.\d+\.\d+)$/.exec(r?.tag_name)?.[1], a = r?.assets?.find(a => a.name.endsWith('.exe')), sha = /^sha256:([0-9a-f]{64})$/.exec(a?.digest)?.[1];
  if (!v || !sha || !(a.size > 1e6 && a.size < 1e9) || !a.browser_download_url.startsWith(`https://github.com/${DEPOT}/releases/download/v${v}/`)) return null;
  return { version: v, url: a.browser_download_url, sha, taille: a.size };
}

function creerMaj({ version, dossier, telecharger, log = () => {}, lancer = spawn }) {
  const essais = path.join(dossier, 'essais.json'); let pret = null;
  // Trois lancements au plus par jour : un installateur que Windows ou l'antivirus bloque n'est pas relancé à chaque fermeture.
  const lireEssais = v => { try { const e = JSON.parse(fs.readFileSync(essais, 'utf8')); return e.version === v && Date.now() - e.le < 864e5 ? e.n : 0; } catch { return 0; } };
  async function preparer() {
    const r = await telecharger(`https://api.github.com/repos/${DEPOT}/releases/latest`, { cache: 'no-store', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const m = lireVersion(await r.json());
    if (!m || !plusRecent(m.version, version)) { fs.rmSync(dossier, { recursive: true, force: true }); return false; }
    if (lireEssais(m.version) >= 3) return false;
    fs.mkdirSync(dossier, { recursive: true }); const f = path.join(dossier, `Deep-Sweep-${m.version}.exe`), part = f + '.part';
    if (!fs.existsSync(f) || await sha256(f) !== m.sha) {
      const d = await telecharger(m.url, { cache: 'no-store' }); if (!d.ok) throw new Error('HTTP ' + d.status);
      const h = createHash('sha256'); let n = 0;
      await fs.promises.writeFile(part, (async function* () { for await (const c of d.body) { if ((n += c.length) > m.taille) throw new Error('fichier trop gros'); h.update(c); yield c; } })());
      if (n !== m.taille || h.digest('hex') !== m.sha) { fs.rmSync(part, { force: true }); throw new Error('empreinte SHA-256 différente, installateur effacé'); }
      fs.renameSync(part, f);
    }
    pret = { ...m, f }; log(`application : ${m.version} prête, installée à la fermeture`); return true;
  }
  /** À la fermeture du jeu. L'installateur attend que l'application soit bien fermée ; /S : sans fenêtre, et sans relancer le jeu. */
  function installer() {
    if (!pret) return false; fs.writeFileSync(essais, JSON.stringify({ version: pret.version, n: lireEssais(pret.version) + 1, le: Date.now() }));
    const p = lancer(pret.f, ['/S'], { detached: true, stdio: 'ignore' }); p.on('error', e => log('application : installateur refusé, ' + e.message)); p.unref(); pret = null; return true;
  }
  return { preparer, installer };
}
module.exports = { creerMaj, lireVersion, plusRecent };
