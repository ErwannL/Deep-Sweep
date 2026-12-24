// Fichiers du jeu affichés dans la fenêtre : ceux livrés avec l'application, ou ceux que le site sert depuis, repris sur GitHub.
// Le site suit la branche par défaut du dépôt et l'application aussi : les deux jeux sont donc toujours les mêmes.
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), { plusRecent } = require('./maj.cjs');

const DEPOT = 'ErwannL/Deep-Sweep', MAX = 50e6;
// Les fichiers que site/build.sh met en ligne, et eux seuls.
const duJeu = f => /^(index\.html|(css|js)\/[\w.-]+|vendor\/three[\w.-]*)$/.test(f) && !f.includes('..');
// Empreinte que git donne à un fichier : celle que GitHub annonce pour chacun.
const empreinte = b => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const identifiant = l => createHash('sha256').update(l.map(f => `${f.chemin} ${f.sha}`).sort().join('\n')).digest('hex').slice(0, 16);

function lire(dossier) {
  const l = fs.readdirSync(dossier, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(duJeu).map(chemin => ({ chemin, sha: empreinte(fs.readFileSync(path.join(dossier, chemin))) }));
  return { dossier, fichiers: l, id: identifiant(l) };
}

/** version : celle de l'application ; livre : dossier fourni avec elle ; cache : dossier où ranger les versions reprises ; telecharger : fetch ; branche : pour essayer une branche avant sa fusion. */
function creerContenu({ version, livre, cache, telecharger, branche, log = () => {} }) {
  const origine = lire(livre), note = path.join(cache, 'choix.json');
  let actif = origine, suivant = null, suspect = null;   // suivant : repris, affiché au prochain chargement de la page
  // refus : version qui n'a pas démarré ici ; elle n'est pas reprise tant que le dépôt n'a pas changé. livre : version de l'application au moment du choix.
  const lireNote = () => { try { return JSON.parse(fs.readFileSync(note, 'utf8')) || {}; } catch { return {}; } };
  const noter = o => { fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(note + '.tmp', JSON.stringify({ livre: origine.id, ...o })); fs.renameSync(note + '.tmp', note); };
  const n = lireNote();
  // Une application plus récente que la dernière reprise apporte ses propres fichiers.
  if (n.livre === origine.id && /^[0-9a-f]{16}$/.test(n.id)) try { const c = lire(path.join(cache, n.id)); if (c.id === n.id) actif = c; } catch { /* dossier effacé */ }

  async function demander(url, signal) { const r = await telecharger(url, { signal, cache: 'no-store' }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r; }

  /** Reprend les fichiers du dépôt s'ils ont changé. Le jeu déjà affiché reste tel quel. */
  async function reprendre() {
    const signal = AbortSignal.timeout(60000), a = await (await demander(`https://api.github.com/repos/${DEPOT}/git/trees/${encodeURIComponent(branche || 'HEAD')}?recursive=1`, signal)).json();
    if (a.truncated || !/^[0-9a-f]{40}$/.test(a.sha)) throw new Error('liste de fichiers incomplète');
    const l = a.tree.filter(f => f.type === 'blob' && f.path.startsWith('prototype/')).map(f => ({ chemin: f.path.slice(10), sha: f.sha, taille: f.size })).filter(f => duJeu(f.chemin)), id = identifiant(l);
    if (id === actif.id || id === lireNote().refus) return;
    if (id === origine.id) { noter({}); suivant = origine; return; }
    if (!l.some(f => f.chemin === 'index.html') || l.reduce((t, f) => t + f.taille, 0) > MAX) throw new Error('fichiers du jeu inattendus');
    const brut = async f => Buffer.from(await (await demander(`https://raw.githubusercontent.com/${DEPOT}/${a.sha}/${f}`, signal)).arrayBuffer());
    // Application publiée juste avant la fusion, ou version d'essai : ses fichiers sont en avance sur le dépôt, on les garde.
    if (plusRecent(version, String(await brut('site/VERSION')).trim())) return;
    const dest = path.join(cache, id), tmp = dest + '.tmp'; fs.rmSync(tmp, { recursive: true, force: true });
    await Promise.all(l.map(async f => {
      const deja = [actif, origine].find(c => c.fichiers.some(x => x.chemin === f.chemin && x.sha === f.sha));
      const b = deja ? fs.readFileSync(path.join(deja.dossier, f.chemin)) : await brut('prototype/' + f.chemin);
      if (empreinte(b) !== f.sha) throw new Error(`${f.chemin} abîmé pendant le téléchargement`);
      const ou = path.join(tmp, f.chemin); fs.mkdirSync(path.dirname(ou), { recursive: true }); fs.writeFileSync(ou, b);
    }));
    fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmp, dest); noter({ id }); suivant = lire(dest);
    for (const f of fs.readdirSync(cache)) if (/^[0-9a-f]{16}(\.tmp)?$/.test(f) && f !== id && f !== actif.id) fs.rmSync(path.join(cache, f), { recursive: true, force: true });
    log(`jeu : fichiers du dépôt repris, commit ${a.sha.slice(0, 7)}, ${id}`);
  }

  return {
    reprendre, get id() { return actif.id; },
    /** Avant chaque chargement de la page : jamais en cours de route, la page mélangerait deux versions. */
    choisir() { if (suivant) { actif = suivant; suivant = null; } },
    /** Contenu d'un fichier du jeu, null s'il n'en fait pas partie. */
    fichier(chemin) { return duJeu(chemin) ? fs.promises.readFile(path.join(actif.dossier, chemin)).catch(() => null) : null; },
    /** Le jeu affiché n'a pas démarré : on revient aux fichiers livrés. false : c'étaient déjà eux. */
    reculer() { if (actif === origine) return false; suspect = actif.id; suivant = origine; return true; },
    /** Le jeu affiché a démarré : si on avait reculé, la version essayée avant est bien en cause. */
    demarre() { if (suspect) { log(`jeu : ${suspect} ne démarre pas, refusé`); noter({ refus: suspect }); suspect = null; } },
  };
}
module.exports = { creerContenu, lire, duJeu, empreinte };
