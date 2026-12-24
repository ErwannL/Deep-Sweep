# Site de téléchargement

Page de présentation, téléchargement du jeu (zip) et version jouable en ligne (`/jouer/`).

## Mettre en ligne (Debian / Ubuntu)
Sur le serveur, dans une copie du dépôt :
```bash
sudo ./site/install.sh mon-domaine.fr
```
Sans domaine, mettre l'adresse IP du serveur. Le port 80 doit être ouvert (et 443 pour le HTTPS).

Une fois le domaine pointé vers le serveur, activer le HTTPS :
```bash
sudo ./site/install.sh mon-domaine.fr --https
```

## Publier une nouvelle version
Changer le numéro dans `site/VERSION`. Le jeu Windows (`../windows/`) reprend tout seul les fichiers de `prototype/` : il n'y a rien à refabriquer.

Sur son propre serveur, récupérer le code sur le serveur (`git pull`), puis relancer `install.sh` avec le même domaine.

## Autre hébergement
`./site/build.sh` fabrique tout dans `site/dist/` : des fichiers statiques à copier chez n'importe quel hébergeur (Apache, Caddy, etc.).
