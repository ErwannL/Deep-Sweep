#!/usr/bin/env bash
# Fabrique le site complet dans site/dist : page d'accueil, jeu en ligne et zip à télécharger.
set -euo pipefail
cd "$(dirname "$0")"
command -v zip >/dev/null || { echo "Il manque « zip » : sudo apt install zip" >&2; exit 1; }
GAME=../prototype; OUT=dist; V=$(tr -d '[:space:]' < VERSION); NAME="deep-sweep-$V.zip"
rm -rf "$OUT"; mkdir -p "$OUT/jouer/vendor" "$OUT/telechargement"
cp -r "$GAME/index.html" "$GAME/css" "$GAME/js" "$OUT/jouer/"; cp "$GAME"/vendor/three* "$OUT/jouer/vendor/"; cp -r img "$OUT/"

# Version à télécharger : un seul fichier HTML, qui marche même ouvert depuis le zip.
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; P="$TMP/Deep Sweep"; mkdir "$P"
while IFS= read -r l || [ -n "$l" ]; do
  if [[ $l =~ ^\<script\ src=\"([^\"]+)\"\>\</script\>$ ]]; then echo '<script>'; cat "$GAME/${BASH_REMATCH[1]}"; echo; echo '</script>'
  elif [[ $l =~ ^\<link\ rel=\"stylesheet\"\ href=\"([^\"]+)\"\>$ ]]; then echo '<style>'; cat "$GAME/${BASH_REMATCH[1]}"; echo '</style>'
  else printf '%s\n' "$l"; fi
done < "$GAME/index.html" > "$P/Deep Sweep.html"
if grep -qE '<script src=|rel="stylesheet"' "$P/Deep Sweep.html"; then echo "Un fichier n'a pas été intégré au HTML" >&2; exit 1; fi
sed 's/$/\r/' LISEZMOI.txt > "$P/LISEZMOI.txt"; cp "$GAME/vendor/three-LICENSE" "$P/three-LICENSE.txt"
(cd "$TMP" && zip -qr9 "$NAME" "Deep Sweep"); mv "$TMP/$NAME" "$OUT/telechargement/"

SHA=$(sha256sum "$OUT/telechargement/$NAME" | cut -d' ' -f1); KB=$(( ($(stat -c %s "$OUT/telechargement/$NAME") + 1023) / 1024 ))
sed -e "s/@FICHIER@/$NAME/g" -e "s/@VERSION@/$V/g" -e "s/@TAILLE@/$KB Ko/g" -e "s/@SHA@/$SHA/g" index.html > "$OUT/index.html"
chmod -R u=rwX,go=rX "$OUT"
echo "Site prêt dans site/$OUT ($NAME, $KB Ko)"
