// Fabrique l'installateur Windows : dist/Deep-Sweep.exe. Marche sous Linux, sans Wine : npm ci && npm run build (5 minutes ; « npm run build -- --rapide » : 1 minute, exe plus gros, pour un essai).
// Il faut makensis (sudo apt install nsis). La version est celle de site/VERSION, la même que le jeu web.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { packager } from '@electron/packager';
import { flipFuses, FuseV1Options, FuseVersion } from '@electron/fuses';

const { lire } = createRequire(import.meta.url)('./contenu.cjs');
process.chdir(import.meta.dirname);
const base = JSON.parse(readFileSync('package.json', 'utf8')), VERSION = process.env.VERSION || readFileSync('../site/VERSION', 'utf8').trim(), ETAPE = 'dist/appli', SORTIE = 'dist/Deep-Sweep.exe';
rmSync('dist', { recursive: true, force: true }); mkdirSync(ETAPE, { recursive: true });

for (const f of ['main.cjs', 'preload.cjs', 'contenu.cjs', 'maj.cjs', 'salon.cjs', 'icone.png']) cpSync(f, join(ETAPE, f));
cpSync('node_modules/ws', join(ETAPE, 'node_modules/ws'), { recursive: true });
const jeu = lire('../prototype'); for (const { chemin } of jeu.fichiers) cpSync(join('../prototype', chemin), join(ETAPE, 'jeu', chemin));
writeFileSync(join(ETAPE, 'package.json'), JSON.stringify({ name: 'deep-sweep', productName: base.productName, version: VERSION, description: base.description, author: base.author, main: base.main }));

const [dossier] = await packager({
  dir: ETAPE, out: 'dist', name: base.productName, platform: 'win32', arch: 'x64', electronVersion: base.devDependencies.electron, asar: true, prune: false, quiet: true, icon: 'icone.ico',
  appCopyright: '© 2026 ErwannL', win32metadata: { CompanyName: 'ErwannL', FileDescription: base.productName, ProductName: base.productName, InternalName: base.productName, OriginalFilename: base.productName + '.exe' },
});
const exe = join(dossier, base.productName + '.exe');
// L'exe ne peut pas servir à exécuter autre chose que le jeu.
await flipFuses(exe, { version: FuseVersion.V1, [FuseV1Options.RunAsNode]: false, [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false, [FuseV1Options.EnableNodeCliInspectArguments]: false, [FuseV1Options.OnlyLoadAppFromAsar]: true, [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true });
for (const f of readdirSync(join(dossier, 'locales'))) if (!/^(fr|en-US)\.pak$/.test(f)) rmSync(join(dossier, 'locales', f));
// Licences des logiciels embarqués, à côté de celles d'Electron et de Chromium que packager laisse dans le dossier.
cpSync('../LICENSE', join(dossier, 'LICENSE-Deep-Sweep.txt')); cpSync('../CREDITS.md', join(dossier, 'CREDITS.txt')); cpSync('../prototype/vendor/three-LICENSE', join(dossier, 'three-LICENSE.txt')); cpSync('node_modules/ws/LICENSE', join(dossier, 'ws-LICENSE.txt'));

const taille = d => readdirSync(d, { recursive: true, withFileTypes: true }).reduce((t, f) => t + (f.isFile() ? statSync(join(f.parentPath, f.name)).size : 0), 0);
execFileSync('makensis', ['-V2', '-WX', ...(process.argv.includes('--rapide') ? ['-DRAPIDE'] : []), `-DVERSION=${VERSION}`, `-DAPPLI=${join(import.meta.dirname, dossier)}`, `-DSORTIE=${join(import.meta.dirname, SORTIE)}`, `-DTAILLE=${Math.round(taille(dossier) / 1024)}`, 'installeur.nsi'], { stdio: 'inherit' });
if (!existsSync(SORTIE)) throw new Error('makensis n\'a rien produit');
console.log(`${SORTIE} ${VERSION}, ${(statSync(SORTIE).size / 1e6).toFixed(0)} Mo, jeu ${jeu.id}\nSHA-256 ${createHash('sha256').update(readFileSync(SORTIE)).digest('hex')}`);
