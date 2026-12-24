# Deep Sweep pour Windows

Le même jeu que sur le site, dans sa propre fenêtre : l'application (Electron) affiche les fichiers de `../prototype/` sans les modifier. Il n'y a donc qu'un seul jeu à écrire.

| Fichier | Rôle |
|---|---|
| `main.cjs`, `preload.cjs` | Fenêtre, plein écran, progression, journal |
| `contenu.cjs` | Reprise des fichiers du jeu quand ils changent sur GitHub |
| `maj.cjs` | Mise à jour de l'application elle-même |
| `salon.cjs` | Partie sur plusieurs PC : sert le jeu et relie les joueurs, seulement quand on héberge (port 8800) |
| `installeur.nsi` | Installateur en un clic |
| `build.mjs` | Fabrique `dist/Deep-Sweep.exe` |

## Le jeu change
Rien à faire : à son lancement, l'application compare ses fichiers à ceux de la branche par défaut, comme le serveur du site, et reprend ceux qui ont changé (empreinte git contrôlée), sauf si elle est plus récente que `site/VERSION` sur le dépôt. Une version qui ne démarre pas est refusée, et le joueur garde celle livrée avec l'application. **Toute fusion dans la branche par défaut arrive donc chez les joueurs Windows, comme sur le site.**

## L'application change
Seulement pour la fenêtre, l'installateur ou une nouvelle version d'Electron (à suivre pour la sécurité : seules les trois dernières versions majeures sont corrigées).

1. Augmenter `../site/VERSION` : l'application prend ce numéro, et une installation ne se met à jour que vers un numéro plus grand.
2. `npm ci && npm test && npm run build` (Linux avec `sudo apt install nsis`, sans Wine, ou Windows avec `makensis` dans le PATH).
3. Essayer `dist/Deep-Sweep.exe` sous Windows.
4. Publier une Release GitHub `vX.Y.Z` avec ce fichier, toujours nommé **`Deep-Sweep.exe`** : le bouton du site pointe dessus. Si le numéro de `site/VERSION` change dans la même branche, publier la Release d'abord, fusionner ensuite.

Les applications déjà installées téléchargent alors l'installateur, contrôlent son empreinte SHA-256 et le lancent à la fermeture du jeu.

## Essayer
- `npm start` : la fenêtre, avec les fichiers de `../prototype/`.
- `npm test` : mise à jour, fenêtre, progression. Sous Linux sans écran : `xvfb-run -a npm test` avec un gestionnaire de fenêtres (openbox).
- `node essai-reseau.mjs "<Deep Sweep.exe>" "<msedge.exe>"` : une partie à trois sur un seul PC, reliée par l'adresse du réseau (deux fenêtres du jeu et un navigateur, profils temporaires). Seul le pare-feu demande un vrai deuxième PC.
- Une branche avant sa fusion, sur une application installée : `$env:DEEP_SWEEP_BRANCHE = 'ma-branche'`, puis lancer le jeu depuis la même fenêtre PowerShell.

## À savoir
- La progression est dans `%APPDATA%\Deep Sweep`, à part de celle du navigateur. Désinstaller la garde. `progression.json` en est la copie de secours, reprise si Chromium perd la sienne. `journal.txt`, au même endroit, aide à comprendre un problème.
- Le premier « Héberger » fait demander par Windows si Deep Sweep peut utiliser le réseau : il faut accepter, sinon les amis ne trouvent pas la partie (Windows classe souvent un Wi-Fi de maison en « réseau public » : l'accord doit porter sur ce type de réseau). La page du jeu, elle, n'a jamais accès au réseau : tout passe par `salon.cjs`.
- L'installateur désinstalle l'ancien jeu Unreal (versions 0.x), dont la mise à jour intégrée lance directement `Deep-Sweep.exe`.
- L'exe n'est pas signé : Windows affiche « Windows a protégé votre ordinateur » à la première installation. Un certificat payant l'éviterait.
