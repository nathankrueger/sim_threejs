#!/usr/bin/env bash
# The only way a build goes live. Builds the committed state of a branch in a clean copy, writes the ready-made shapes and the list of shader programs, and lets
# scripts/release-check.mjs look at exactly those files, as a computer, a phone and weaker devices, before a visitor can see them.
# Anything wrong: nothing is published and the old build stays.
#
#   scripts/publish.sh WORKTREE SERVED_FOLDER [BRANCH]
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"; WT="$1"; LIVE="$2"; BRANCH="${3:-truck-camper-sim}"; NEW="$LIVE"_new
[ -z "$(git -C "$REPO" status --porcelain --untracked-files=no)" ] || { echo "uncommitted changes: commit first"; exit 1; }

git -C "$WT" checkout -q --detach "$BRANCH" -f
( cd "$WT" && npx vite build --outDir "$NEW" --emptyOutDir ) > "$NEW.log" 2>&1 || { tail -5 "$NEW.log"; echo "NOT PUBLISHED: the build fails"; exit 1; }
( cd "$WT" && node scripts/shapes.mjs "$NEW" ) || { echo "NOT PUBLISHED: the ready-made shapes could not be written"; exit 1; }
( cd "$WT" && node scripts/shaders.mjs "$NEW" ) || { echo "NOT PUBLISHED: the shader list could not be written"; exit 1; }
# nothing of the inside may show through the closed shell (a valance's corner did for six hours, 1.5 mm: the check was there, but nobody ran it)
( cd "$WT" && node scripts/leaks.mjs | tail -4 | cut -c1-400 ) || { echo "NOT PUBLISHED: gaps in the shell"; exit 1; }
( cd "$WT" && node scripts/release-check.mjs "$NEW" ) || { echo "NOT PUBLISHED: see above"; exit 1; }

# no slower than before (docs/bench/frames.json); when more triangles are worth it, save the new numbers on purpose: node scripts/frametime.mjs DIR --save
( cd "$WT" && node scripts/frametime.mjs "$NEW" --views=exterior,kitchen,bed,cab ) || { echo "NOT PUBLISHED: slower or heavier than the saved numbers"; exit 1; }

# a visitor in the middle of loading still finds the files of the old build; those go after four hours
rsync -a --delete --exclude=/assets "$NEW/" "$LIVE/"; rsync -a "$NEW/assets" "$LIVE/"
( cd "$LIVE/assets" && find . -type f -mmin +240 | while read -r f; do [ -e "$NEW/assets/$f" ] || rm -f "$f"; done )
echo "published: $(git -C "$WT" log -1 --format='%h %s' | cut -c1-90)  $(grep -aohE "build [A-Z][a-z]{2} [0-9]+, [0-9:]+ [AP]M" "$NEW"/assets/*.js | sort -u | head -1)"

# A server reads its program once, when it starts. For a whole evening the old one went on running and did not tell browsers which files they may keep.
for pid in $(pgrep -f "scripts/serve.py" || true); do
  mapfile -d '' -t a < "/proc/$pid/cmdline" 2>/dev/null || continue
  [ "$(readlink -f "${a[3]:-/none}")" = "$(readlink -f "$LIVE")" ] || continue
  if [ "$(( $(date +%s) - $(ps -o etimes= -p "$pid") ))" -lt "$(git -C "$REPO" log -1 --format=%ct -- scripts/serve.py)" ]; then echo "NOTE: the server on port ${a[2]} (process $pid) runs an older scripts/serve.py than this version: restart it with the same arguments"; fi
done
