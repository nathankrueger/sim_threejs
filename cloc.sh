#!/usr/bin/env bash
# Count our own code with cloc: what git tracks here plus new files not committed yet.
#
#   ./cloc.sh             by language, then by area
#   ./cloc.sh --files     also file by file
#   (any other option is passed on to cloc)
#
# Left out: installed libraries (node_modules), build output and downloads (everything in .gitignore), package-lock.json,
# textures (public/), and generated data (*.data.js, e.g. the simulated duvet: one huge line written by scripts/cloth/duvet.mjs).
set -euo pipefail

cd "$(dirname "$0")"

command -v cloc >/dev/null || { echo "cloc is not installed. Get it with: sudo apt install cloc" >&2; exit 1; }

FILES=0
PASS=()
for arg in "$@"; do
  case "$arg" in
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    --files) FILES=1 ;;
    *) PASS+=("$arg") ;;
  esac
done

LIST="$(mktemp)"
trap 'rm -f "$LIST" "$LIST.part"' EXIT

git ls-files --cached --others --exclude-standard \
  | grep -vE '(^|/)(node_modules|vendor|third_party|dist)/|^public/|(^|/)package-lock\.json$|\.min\.(js|css)$|\.data\.js$' \
  | while IFS= read -r f; do if [ -f "$f" ]; then printf '%s\n' "$f"; fi; done > "$LIST"

count() { cloc --quiet --hide-rate --skip-uniqueness --list-file="$1" ${PASS[@]+"${PASS[@]}"}; }

count "$LIST"

echo
printf '%-34s %7s %9s\n' "Area" "Files" "Code"
printf '%s\n' "----------------------------------------------------"
area() {   # label, pattern of paths
  grep -E "$2" "$LIST" > "$LIST.part" || return 0
  cloc --quiet --csv --hide-rate --skip-uniqueness --list-file="$LIST.part" | awk -F, -v name="$1" '$2 == "SUM" { printf "%-34s %7d %9d\n", name, $1, $5 }'
}
area "Camper, outside" '^src/camper/exterior/'
area "Camper, inside" '^src/camper/interior/'
area "Truck" '^src/truck/'
area "Engine, light, scenery (core)" '^src/core/'
area "Screen controls (ui)" '^src/ui/'
area "Engine and other sounds" '^src/audio/'
area "Start-up and dimensions" '^src/[^/]+$|^index\.html$|^vite\.config\.js$'
area "Tests" '^tests/'
area "Tools and scripts" '^scripts/|^[^/]+\.sh$'
area "Documentation" '^docs/|^README\.md$'
area "Settings files" '^package\.json$|^\.claude/'

if (( FILES )); then echo; cloc --quiet --hide-rate --skip-uniqueness --by-file --list-file="$LIST"; fi
