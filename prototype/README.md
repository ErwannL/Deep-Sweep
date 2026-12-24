# Deep Sweep — Prototype jouable v2

Jeu navigateur complet, 1 à 4 joueurs sur le même écran, pour **valider le fun** avant le portage Unreal Engine (voir `../GDD.md`).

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
Le premier vérifie chaque mécanique, les menus et ce qui dépend du navigateur (ajouter `mech`, `menus` ou `navigateur` pour une seule partie). Le second fait nettoyer une zone (0 à 4, dans l'ordre de l'accueil) par 1 à 4 bots jusqu'à 100 %. Le troisième joue en temps réel sur le site en ligne, dans le Chrome du PC, et mesure la fluidité (`playwright-core` suffit).
