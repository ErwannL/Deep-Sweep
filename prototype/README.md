# Deep Sweep — Prototype jouable v2

Jeu navigateur complet, 1 à 4 joueurs sur le même écran ou sur plusieurs PC du même réseau, pour **valider le fun** avant le portage Unreal Engine (voir `../GDD.md`).

## Lancer
Double-cliquer sur `index.html` (Chrome, Edge, Firefox ou Safari). Aucune installation, fonctionne hors ligne. La progression est enregistrée dans le navigateur.

## Commandes
| Joueur | Nager | Attraper | Action | Appeler |
|---|---|---|---|---|
| Clavier 1 | ZQSD / WASD | F | G | H |
| Clavier 2 | Flèches | Entrée | Maj droite ou 0 (pavé) | Ctrl droite |
| Manettes | Stick gauche | A | X ou B | Y |
| Tactile | Stick à l'écran | Attraper | Action | Ohé |

- **Attraper** : ramasser, vendre, acheter, porter un objet géant, tirer le levier, secourir un collègue.
- **Action** : lancer, allumer la buse, régler la puissance, découper (maintenir), coup de palmes (mains vides).
- **Échap / P / Start** : pause et options.

Chaque joueur doit écrire son **pseudo** sur sa place à l'accueil avant de plonger (« Appeler » en tire un au hasard) ; il est retenu pour la fois suivante.

## Jouer sur plusieurs PC
Bouton « Plusieurs PC » de l'accueil. **Il faut le jeu Windows sur un seul PC**, celui qui héberge : il affiche une adresse, par exemple `http://192.168.1.12:8800`. Les amis l'ouvrent dans un navigateur, ou la tapent dans leur jeu Windows. 4 plongeurs en tout, plusieurs par PC si besoin ; on peut arriver, partir et revenir en pleine plongée.

- L'hôte calcule toute la partie ; les amis envoient leurs touches et reçoivent l'état du monde (`js/net.js`). Rien ne passe par Internet.
- Les crédits et les zones débloquées sont ceux de l'hôte. La progression des amis ne change pas.
- Pas de code d'accès : à garder pour un réseau de confiance, comme à la maison. L'hôte peut retirer un joueur.
- Tout ce qui vient d'un autre PC est contrôlé avant usage (type, bornes, longueur) : ajouter un message, c'est ajouter son contrôle. Ce qui change dans les règles du jeu change la signature `RULES`, et deux versions différentes refusent de jouer ensemble.

## Contenu
- **5 zones** à débloquer, chacune avec sa mécanique : le Lagon (courant), le Cimetière des Bateaux (épaves à découper), la Forêt d'Algues (algues qui repoussent, baleine à libérer), le Volcan (geysers, lave), la Fosse Abyssale (obscurité, baudroie, *Nautilette* enchaînée).
- **25 types d'objets**, dont le nombre augmente avec celui des joueurs (`DENSITY`), et **10 objets géants** : 9 à porter à plusieurs, et la baleine, à libérer de ses filets.
- **Le fond se nettoie là où vous nettoyez** : sable, coraux et poissons reviennent localement.
- **Algues** (Forêt) : elles freinent plongeurs, objets et charges, et bouchent la buse. Maintenir « action » les coupe et donne des paquets d'algues à vendre ; elles repoussent tant que la zone n'est pas propre à 90 %.
- **Aspirateur à 2 postes**, cuve, levier, convoyeur qui se bloque, **compacteur** ; Bob le robot tient les postes vides.
- **12 améliorations à niveaux**, conservées d'une zone à l'autre, dont l'aimant et les **crabes Pinçou** qui ramassent seuls.
- **Oxygène** (désactivable), panne d'air et sauvetage entre collègues.
- **3 contrats par plongée** et **3 étoiles par zone** : propreté, temps, contrats.
- **6 événements** : poulpe voleur, tourbillon, concours ×3, pluie de pièces, méduses, tempête (désactivables).
- Musique et sons entièrement synthétisés.

## Organisation du code
| Fichier | Rôle |
|---|---|
| `js/config.js` | Données et équilibrage : objets, zones, améliorations, contrats |
| `js/engine.js` | Rendu, matériaux, particules, post-traitement, étiquettes |
| `js/world.js` | Modèles 3D, base, décor, carte de saleté |
| `js/game.js` | Simulation et sauvegarde |
| `js/events.js` | Événements et baudroie |
| `js/ui.js` | Menus, affichage, entrées |
| `js/net.js` | Partie sur plusieurs PC |
| `js/audio.js` | Sons et musique |
| `js/main.js` | Boucle et animations |

## Tests
Nécessitent Node et Playwright. Chromium par défaut ; `NAV=firefox` ou `NAV=webkit` (moteur de Safari) devant la commande pour les autres. Sous Linux sans écran, lancer Firefox avec `xvfb-run -a`, sinon il n'a pas de WebGL.
```bash
node tests/features.js
```
```bash
node tests/playthrough.js 4 4
```
```bash
node tests/partie.js 2 chrome
```
```bash
node tests/reseau.js
```
Le premier vérifie chaque mécanique, les menus et ce qui dépend du navigateur (ajouter `mech`, `menus` ou `navigateur` pour une seule partie). Le second fait nettoyer une zone (0 à 4, dans l'ordre de l'accueil) par 1 à 4 bots jusqu'à 100 %. Le troisième joue en temps réel sur le site en ligne, dans le Chrome du PC, et mesure la fluidité (`playwright-core` suffit). Le dernier fait jouer un hôte et un ami dans deux pages reliées par le vrai serveur de l'application (`npm ci` dans `../windows` d'abord) ; `partie`, `menus` ou `securite` pour une seule partie.
