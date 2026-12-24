// Seul lien entre la page du jeu et la fenêtre : plein écran, quitter, copie de secours de la progression, et partie en réseau.
const { contextBridge, ipcRenderer } = require('electron');
// Avant les scripts du jeu : si Chromium a perdu la progression (disque plein, fichier abîmé), on reprend la copie.
try { if (localStorage.getItem('deepsweep') === null) { const s = ipcRenderer.sendSync('secours'); if (s) localStorage.setItem('deepsweep', s); } } catch { /* on joue sans */ }
contextBridge.exposeInMainWorld('appli', {
  plein: () => ipcRenderer.sendSync('plein'),
  mettrePlein: v => ipcRenderer.send('mettre-plein', !!v),
  quitter: () => ipcRenderer.send('quitter'),
  // Partie sur plusieurs PC (salon.cjs) : la page n'a pas accès au réseau, elle échange seulement des textes.
  reseau: {
    heberger: () => ipcRenderer.invoke('salon-heberger'),
    rejoindre: adresse => ipcRenderer.invoke('salon-rejoindre', String(adresse)),
    envoyer: (id, texte, perissable) => ipcRenderer.send('salon-envoyer', id, texte, perissable),
    exclure: (id, message, bannir) => ipcRenderer.send('salon-exclure', id, message, bannir),
    quitter: () => ipcRenderer.send('salon-quitter'),
    ecouter: f => { ipcRenderer.removeAllListeners('salon'); ipcRenderer.on('salon', (e, type, id, texte) => f(type, id, texte)); },
  },
});
