// Seul lien entre la page du jeu et la fenêtre : plein écran, quitter, et copie de secours de la progression.
const { contextBridge, ipcRenderer } = require('electron');
// Avant les scripts du jeu : si Chromium a perdu la progression (disque plein, fichier abîmé), on reprend la copie.
try { if (localStorage.getItem('deepsweep') === null) { const s = ipcRenderer.sendSync('secours'); if (s) localStorage.setItem('deepsweep', s); } } catch { /* on joue sans */ }
contextBridge.exposeInMainWorld('appli', {
  plein: () => ipcRenderer.sendSync('plein'),
  mettrePlein: v => ipcRenderer.send('mettre-plein', !!v),
  quitter: () => ipcRenderer.send('quitter'),
});
