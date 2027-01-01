#!/usr/bin/env bash
# The close-up surfaces of the road's world (Poly Haven, CC0): asphalt, gravel, grass, rock, forest floor, 1K each, colour and relief side by side as .webp in public/world.
set -euo pipefail
OUT="$(cd "$(dirname "$0")/../.." && pwd)/public/world"; TMP="$(mktemp -d)"; mkdir -p "$OUT"
one() { # name in our world, name at Poly Haven, pixels
  local json; json="$(curl -fsSL --retry 3 "https://api.polyhaven.com/files/$2")"
  for map in Diffuse nor_gl; do curl -fsSL --retry 3 -o "$TMP/$1_$map.jpg" "$(printf '%s' "$json" | python3 -c "import json,sys; print(json.load(sys.stdin)['$map']['1k']['jpg']['url'])")"; done
  python3 - "$TMP/$1" "$OUT/s_$1" "$3" <<'P'
import sys
from PIL import Image
src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
for m, s, q in (('Diffuse', 'c', 84), ('nor_gl', 'n', 80)): Image.open(f'{src}_{m}.jpg').convert('RGB').resize((n, n), Image.LANCZOS).save(f'{out}_{s}.webp', quality=q, method=5)
P
}
one asphalt asphalt_02 1024 & one gravel rocky_trail 1024 & one stones rock_ground 1024 & one grass grass_path_2 1024 & one dirt forest_ground_04 1024 & one rock rock_face_03 1024 & one floor forest_leaves_02 1024 & wait
rm -r "$TMP"; ls -la "$OUT" | grep s_
