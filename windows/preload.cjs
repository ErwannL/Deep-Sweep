// Seul lien entre la page du jeu et la fenêtre : plein écran et quitter.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('appli', {
  plein: () => ipcRenderer.sendSync('plein'),
  mettrePlein: v => ipcRenderer.send('mettre-plein', !!v),
  quitter: () => ipcRenderer.send('quitter'),
});
