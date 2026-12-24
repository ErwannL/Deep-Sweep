// Deep Sweep pour Windows : une fenêtre (Electron) qui affiche les fichiers du jeu web, sans les modifier.
// La page est servie à une adresse fixe (jeu://deep-sweep/) : Chromium y range la progression du joueur.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, session } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { creerContenu } = require('./contenu.cjs'), { creerMaj } = require('./maj.cjs'), { creerSalon } = require('./salon.cjs');

const PAGE = 'jeu://deep-sweep/', DONNEES = app.getPath('userData'), dans = f => path.join(DONNEES, f);
// Journal pour comprendre un problème chez un joueur : %APPDATA%\Deep Sweep\journal.txt, jamais envoyé.
const log = m => { try { const j = dans('journal.txt'); if (fs.statSync(j, { throwIfNoEntry: false })?.size > 2e5) fs.renameSync(j, j + '.1'); fs.appendFileSync(j, `${new Date().toISOString()} ${m}\n`); } catch { /* on joue sans journal */ } };
process.on('uncaughtException', e => log('erreur : ' + (e.stack || e))); process.on('unhandledRejection', e => log('promesse : ' + (e?.stack || e)));

protocol.registerSchemesAsPrivileged([{ scheme: 'jeu', privileges: { standard: true, secure: true } }]);
// PC à deux cartes graphiques : Windows donnerait la puce intégrée à un exe qu'il ne connaît pas.
app.commandLine.appendSwitch('force_high_performance_gpu');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
// Les mêmes règles que sur le site : rien d'autre que les fichiers du jeu, aucun appel à internet.
const SECU = { 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };

const reglages = { plein: true, ...(() => { try { return JSON.parse(fs.readFileSync(dans('fenetre.json'), 'utf8')); } catch { return {}; } })() };
let win = null, contenu, maj, salon, arrets = 0, demarre = false;
const installe = app.isPackaged && fs.existsSync(path.join(path.dirname(process.execPath), 'desinstaller.exe'));

function mettrePlein(v) { win.setFullScreen(v); reglages.plein = v; try { fs.writeFileSync(dans('fenetre.json'), JSON.stringify(reglages)); } catch { /* réglage oublié la prochaine fois */ } }
// Chromium garde jusqu'à une minute la progression en mémoire : on l'écrit souvent sur le disque, pour ne rien perdre si le PC est coupé.
const vider = () => { try { session.defaultSession.flushStorageData(); } catch { /* fermeture en cours */ } };
// Et il efface toute sa base quand le disque est plein ou qu'elle est abîmée : on garde une copie à part, relue par preload.cjs.
const COPIE = dans('progression.json'); let copie = null;
async function enregistrer() {
  const s = await win.webContents.executeJavaScript(`localStorage.getItem('deepsweep')`).catch(() => null); vider(); if (!s || s === copie) return;
  try { fs.writeFileSync(COPIE + '.tmp', s, { flush: true }); fs.renameSync(COPIE + '.tmp', COPIE); copie = s; } catch (e) { log('progression : copie impossible, ' + e.code); }
}

async function afficher() {
  salon.quitter(); contenu.choisir(); demarre = false; await win.loadURL(PAGE);
  // window.__ds est posé à la toute fin du démarrage du jeu.
  if (demarre = await win.webContents.executeJavaScript('!!window.__ds')) return contenu.demarre();
  log(`jeu : ${contenu.id} ne démarre pas`); if (contenu.reculer()) return afficher();
}

function ouvrir() {
  const e = screen.getPrimaryDisplay().workAreaSize, width = Math.min(1600, Math.round(e.width * .85)), height = Math.min(900, Math.round(e.height * .85));
  win = new BrowserWindow({ width, height, minWidth: 800, minHeight: 500, title: 'Deep Sweep', backgroundColor: '#0b6d80', show: false, fullscreen: reglages.plein, icon: path.join(__dirname, 'icone.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs') } });
  const montrer = () => { if (!win.isDestroyed() && !win.isVisible()) win.show(); }; win.once('ready-to-show', montrer); setTimeout(montrer, 6000);
  const w = win.webContents;
  w.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('will-navigate', (e, url) => { if (url !== PAGE) e.preventDefault(); });
  // La croix et Alt+F4 ferment toujours : la confirmation de la page protège les onglets d'un Ctrl+W, qui n'existe pas ici.
  w.on('will-prevent-unload', e => e.preventDefault());
  w.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { mettrePlein(!win.isFullScreen()); e.preventDefault(); } });
  // Mémoire ou pilote graphique : on recharge, la progression est sur le disque.
  w.on('render-process-gone', (e, d) => {
    log(`page arrêtée : ${d.reason} ${d.exitCode}`); if (d.reason === 'clean-exit') return;
    const relancer = () => afficher().catch(e => log('page : ' + e.message));
    if (!demarre && contenu.reculer()) return void relancer(); if (++arrets <= 2) return void relancer();
    dialog.showErrorBox('Deep Sweep', `Le jeu s'est arrêté plusieurs fois. Mettez à jour le pilote de votre carte graphique, puis relancez-le.\n\nDétails : ${dans('journal.txt')}`); app.quit();
  });
  win.on('query-session-end', vider);
  // Avant de fermer : ce que la page écrit en se fermant arrive parfois trop tard. Une page bloquée n'est pas attendue.
  let fini = false; win.on('close', e => {
    if (fini || !demarre) return; e.preventDefault(); fini = true;
    const garder = w.executeJavaScript('window.__ds.Save.leave()').then(enregistrer).catch(() => { /* page arrêtée */ }); Promise.race([garder, new Promise(r => setTimeout(r, 1500))]).then(() => { if (!win.isDestroyed()) win.close(); });
  });
}

const local = e => e.senderFrame?.url === PAGE;
ipcMain.on('plein', e => { e.returnValue = win.isFullScreen(); }); ipcMain.on('mettre-plein', (e, v) => { if (local(e)) mettrePlein(v === true); }); ipcMain.on('secours', e => { try { e.returnValue = fs.readFileSync(COPIE, 'utf8'); log('progression : copie reprise'); } catch { e.returnValue = null; } }); ipcMain.on('quitter', e => { if (local(e)) win.close(); });
// Partie sur plusieurs PC. En arrière-plan, la fenêtre de l'hôte doit continuer à calculer.
ipcMain.handle('salon-heberger', async e => { if (!local(e)) return { erreur: 'Refusé.' }; const r = await salon.heberger(); if (!r.erreur) win.webContents.setBackgroundThrottling(false); return r; });
ipcMain.handle('salon-rejoindre', (e, a) => local(e) ? salon.rejoindre(a) : { erreur: 'Refusé.' });
ipcMain.on('salon-envoyer', (e, id, t, perissable) => { if (local(e)) salon.envoyer(id, t, perissable === true); }); ipcMain.on('salon-exclure', (e, id, message, bannir) => { if (local(e)) salon.exclure(id, message, bannir === true); });
ipcMain.on('salon-quitter', e => { if (local(e)) { salon.quitter(); win.webContents.setBackgroundThrottling(true); } });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.on('window-all-closed', () => { vider(); app.quit(); });
  app.on('will-quit', () => { try { maj?.installer(); } catch (e) { log('application : ' + e.message); } });
  app.on('child-process-gone', (e, d) => log(`processus ${d.type} arrêté : ${d.reason} ${d.exitCode}`));
  app.whenReady().then(async () => {
    const telecharger = (u, o) => net.fetch(u, o); Menu.setApplicationMenu(null);
    // Une seule autorisation : garder l'écran allumé pendant une partie. Ni caméra, ni position, ni notifications…
    const permis = p => p === 'screen-wake-lock'; session.defaultSession.setPermissionRequestHandler((w, p, ok) => ok(permis(p))); session.defaultSession.setPermissionCheckHandler((w, p) => permis(p));
    contenu = creerContenu({ version: app.getVersion(), livre: path.join(__dirname, app.isPackaged ? 'jeu' : '../prototype'), cache: dans('jeu'), telecharger, log, branche: process.env.DEEP_SWEEP_BRANCHE });
    salon = creerSalon({ fichier: f => contenu.fichier(f), types: TYPES, recu: (...m) => { if (win && !win.isDestroyed()) win.webContents.send('salon', ...m); }, log });
    log(`Deep Sweep ${app.getVersion()}, Electron ${process.versions.electron}, ${os.version()} ${os.release()}, jeu ${contenu.id}`);
    protocol.handle('jeu', async r => {
      const f = decodeURIComponent(new URL(r.url).pathname).slice(1) || 'index.html', b = await contenu.fichier(f);
      return b ? new Response(b, { headers: { ...SECU, 'content-type': TYPES[path.extname(f)] || 'text/plain; charset=utf-8' } }) : new Response(null, { status: 404 });
    });
    // Nouveaux fichiers du jeu : on les attend 2,5 s, sinon ils serviront au prochain lancement. Hors ligne, on joue tout de suite.
    if (app.isPackaged || process.env.DEEP_SWEEP_BRANCHE) await Promise.race([contenu.reprendre().catch(e => log('jeu : pas de mise à jour, ' + e.message)), new Promise(r => setTimeout(r, 2500))]);
    ouvrir(); setInterval(() => { if (demarre && !win.isDestroyed()) enregistrer(); }, 5000); afficher().catch(e => log('page : ' + e.message));
    if (installe) { maj = creerMaj({ version: app.getVersion(), dossier: dans('maj'), telecharger, log }); setTimeout(() => maj.preparer().catch(e => log('application : ' + e.message)), 15000); }
  });
}
