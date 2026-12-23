#!/usr/bin/env bash
# Installe ou met à jour le site sur un serveur Debian / Ubuntu avec nginx.
#   sudo ./site/install.sh mon-domaine.fr            (ou l'adresse IP du serveur)
#   sudo ./site/install.sh mon-domaine.fr --https    (certificat gratuit Let's Encrypt)
set -euo pipefail
HOST=${1:-}; HTTPS=${2:-}
[[ $HOST =~ ^[A-Za-z0-9.-]+$ ]] || { echo "Usage : sudo $0 domaine-ou-ip [--https]" >&2; exit 1; }
[[ -z $HTTPS || $HTTPS == --https ]] || { echo "Option inconnue : $HTTPS" >&2; exit 1; }
[ "$(id -u)" = 0 ] || { echo "À lancer avec sudo" >&2; exit 1; }
cd "$(dirname "$0")"
WEB=/var/www/deep-sweep; CONF=/etc/nginx/sites-available/deep-sweep
need=(); command -v nginx >/dev/null || need+=(nginx); command -v zip >/dev/null || need+=(zip)
[ "$HTTPS" = --https ] && ! command -v certbot >/dev/null && need+=(certbot python3-certbot-nginx)
if [ ${#need[@]} -gt 0 ]; then apt-get update -q; apt-get install -y -q "${need[@]}"; fi
bash build.sh

# Le nouveau site remplace l'ancien d'un coup, sans page à moitié copiée.
mkdir -p /var/www; rm -rf "$WEB.new" "$WEB.old"; cp -r dist "$WEB.new"
[ -d "$WEB" ] && mv "$WEB" "$WEB.old"; mv "$WEB.new" "$WEB"; rm -rf "$WEB.old"

# Une configuration déjà en place pour ce domaine est gardée (certbot y ajoute le HTTPS).
if ! grep -qsF "server_name $HOST;" "$CONF"; then
  [ -f "$CONF" ] && cp "$CONF" "$CONF.bak"
  V6=; [ -e /proc/net/if_inet6 ] && V6='listen [::]:80;'
  sed -e "s/@HOST@/$HOST/" -e "s/@V6@/$V6/" nginx.conf > "$CONF"
fi
ln -sf "$CONF" /etc/nginx/sites-enabled/deep-sweep
nginx -t
if command -v systemctl >/dev/null && [ -d /run/systemd/system ]; then systemctl enable -q nginx; systemctl reload-or-restart nginx; else nginx -s reload 2>/dev/null || nginx; fi
URL=http; if [ "$HTTPS" = --https ]; then certbot --nginx -d "$HOST" --redirect; URL=https; fi
echo "En ligne : $URL://$HOST/"
