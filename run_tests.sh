#!/usr/bin/env bash
# Run the test suites, side by side in four groups.
#
#   ./run_tests.sh                  every suite
#   ./run_tests.sh walk lamps       only the suites whose name contains one of these words
#   ./run_tests.sh --plain          only those that need no browser (half a minute)
#   ./run_tests.sh --list           names of the suites
#   ./run_tests.sh -v               also print the full output of suites that pass
#
# Most open the simulator in headless Chrome on the GPU; the last group below does not. A suite that hangs is stopped after 4 minutes.
# Exits 1 if anything fails.
set -uo pipefail

cd "$(dirname "$0")" || exit 1

# suites in one group run one after another, so at most three browsers are open at once (the last group needs none)
PLAIN="attempt comments doorseams driving files geomfast governor heki names preheat serve shell systems walker windshield-edge zones"
GROUPS_OF_SUITES=("walk-rig picking highlight intrusions swing" "black-frames exposure openings-out joints touch keys" "lamps evening rooms openings-in openings-push road rest" "$PLAIN")

for f in tests/*.test.mjs; do                       # a suite nobody put in a group still runs
  n="$(basename "$f" .test.mjs)"
  [[ " ${GROUPS_OF_SUITES[*]} " == *" $n "* ]] || GROUPS_OF_SUITES[0]+=" $n"
done

VERBOSE=0
LIMIT=240                                            # seconds one suite may take before it is stopped and counts as failed
WORDS=()
for arg in "$@"; do
  case "$arg" in
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    --plain) GROUPS_OF_SUITES=("$PLAIN") ;;
    --list) printf '%s\n' ${GROUPS_OF_SUITES[*]}; exit 0 ;;
    -v|--verbose) VERBOSE=1 ;;
    -*) echo "Unknown option: $arg (try --help)" >&2; exit 2 ;;
    *) WORDS+=("$arg") ;;
  esac
done

wanted() {
  (( ${#WORDS[@]} )) || return 0
  local w; for w in "${WORDS[@]}"; do [[ "$1" == *"$w"* ]] && return 0; done
  return 1
}

found=0
for s in ${GROUPS_OF_SUITES[*]}; do wanted "$s" && found=1; done
(( found )) || { echo "No suite matches: ${WORDS[*]}. Suites: ${GROUPS_OF_SUITES[*]}" >&2; exit 2; }

[ -d node_modules ] || { echo "Installing dependencies…"; npm install || exit 1; }
[ -s public/gi/gi.bin ] || echo "Note: no baked light yet, so lighting suites may fail. Make it with: npm run bake"

LOGS="$(mktemp -d)"
trap 'rm -rf "$LOGS"' EXIT
trap 'trap - TERM; kill 0' INT TERM

run_group() {
  local s t0 rc pass fail
  for s in "$@"; do
    wanted "$s" || continue
    t0=$SECONDS
    timeout -k 10 "$LIMIT" node --test --test-reporter=tap "tests/$s.test.mjs" > "$LOGS/$s.log" 2>&1; rc=$?
    (( rc == 124 || rc == 137 )) && echo "# stopped: still running after $LIMIT s (a hung browser, or a very busy computer)" >> "$LOGS/$s.log"
    pass="$(sed -n 's/^# pass //p' "$LOGS/$s.log")"; fail="$(sed -n 's/^# fail //p' "$LOGS/$s.log")"
    if (( rc == 0 )); then printf '  ok    %-13s %3s passed            %3ds\n' "$s" "${pass:-?}" $((SECONDS - t0))
    else printf '  FAIL  %-13s %3s passed %3s failed %3ds\n' "$s" "${pass:-0}" "${fail:-?}" $((SECONDS - t0)); touch "$LOGS/$s.failed"; fi
  done
}

START=$SECONDS
for g in "${GROUPS_OF_SUITES[@]}"; do
  # shellcheck disable=SC2086  # the group is a list of words
  run_group $g &
done
wait

if (( VERBOSE )); then for f in "$LOGS"/*.log; do echo; echo "── $(basename "$f" .log)"; cat "$f"; done; fi

shopt -s nullglob
FAILED=("$LOGS"/*.failed)
if (( ${#FAILED[@]} )); then
  if (( ! VERBOSE )); then for f in "${FAILED[@]}"; do n="$(basename "$f" .failed)"; echo; echo "── $n"; grep -vE '^# (Subtest|tests|suites|cancelled|skipped|todo|duration)|^\s+(duration_ms|type):' "$LOGS/$n.log" | tail -60; done; fi
  echo; echo "${#FAILED[@]} suite(s) failed in $((SECONDS - START)) s"; exit 1
fi
echo "All passed in $((SECONDS - START)) s"
