#!/usr/bin/env bash
# Download the photographic environment assets (all CC0, from Poly Haven):
#   HDRI  forest_slope      — sunny conifer forest, dirt/needle floor (sky, lighting, surroundings)
#   PBR   forrest_ground_03 — pine needles over forest soil (ground)
#   PBR   forest_ground_04  — stony gravel + dirt (campsite pad)
# Files land in public/env and public/tex (gitignored). Safe to re-run; skips existing files.
set -euo pipefail
cd "$(dirname "$0")/.."

HDRI_RES="${HDRI_RES:-4k}"
TEX_RES="${TEX_RES:-2k}"
mkdir -p public/env public/tex

fetch() { # url dest
  if [ -s "$2" ]; then return; fi
  echo "  ↓ $2"
  curl -fsSL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"
}

files_json() { curl -fsSL --retry 3 "https://api.polyhaven.com/files/$1"; }

# desktop uses $HDRI_RES; phones use the 2k copy (a 4k HDR can exhaust mobile memory)
for res in "$HDRI_RES" 2k; do
  echo "HDRI forest_slope ($res)…"
  hjson=$(files_json forest_slope)
  url=$(printf '%s' "$hjson" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['hdri']['$res']['hdr']['url'])")
  fetch "$url" "public/env/forest_slope_${res}.hdr"
done

# desktop backdrop: the 8k photo as a compact 8-bit image (the 115 MB HDR is only needed for the conversion)
if [ ! -s public/env/forest_slope_8k.webp ]; then
  echo "HDRI forest_slope (8k backdrop)…"
  url=$(files_json forest_slope | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['hdri']['8k']['hdr']['url'])")
  tmp=$(mktemp -d); fetch "$url" "$tmp/8k.hdr"
  node scripts/tex/dome.mjs "$tmp/8k.hdr" public/env/forest_slope_8k.webp; rm -r "$tmp"
fi

for t in forrest_ground_03 forest_ground_04; do
  echo "Texture $t ($TEX_RES)…"
  json=$(files_json "$t")
  for map in Diffuse nor_gl Rough AO; do
    url=$(printf '%s' "$json" | python3 -c "import json,sys; d=json.load(sys.stdin); m=d.get('$map',{}).get('$TEX_RES',{}); print((m.get('jpg') or m.get('png') or {}).get('url',''))")
    [ -n "$url" ] || { echo "    (no $map)"; continue; }
    ext="${url##*.}"
    fetch "$url" "public/tex/${t}_${map}_${TEX_RES}.${ext}"
  done
done
python3 scripts/tex/ground1k.py   # 1k copies for phones
node scripts/pack.mjs env gi mat    # what the page really loads: the same content in smaller files
echo "Assets ready."
