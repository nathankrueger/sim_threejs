#!/usr/bin/env bash
# Build the truck-camper simulator from the files as they are now and serve it. ./run_app.sh --help lists the options.
#
# Serves plain HTTP on all interfaces, so other machines on the LAN can open http://<this-host>:<port>/.
# Note: browsers only enable the diesel engine's AudioWorklet on https or localhost; from another machine use an
# SSH tunnel (ssh -L <port>:localhost:<port> <this-host>) and open http://localhost:<port>/.
set -euo pipefail

cd "$(dirname "$0")"

PORT=5173
DEV=0
RESTART=0
KILL=0
STATUS=0

usage() {
  cat <<HELP
Build the simulator from the files as they are now, and serve it to this computer and your network.

Usage: ./run_app.sh [options] [port]

  -p, --port PORT          port to serve on (default $PORT); a plain number does the same
      --dev                live version that reloads on every file save, instead of a stable copy
  -r, --restart            build, then replace the simulator that is running on that port
  -k, --kill               stop the simulator that is running on that port, and nothing else
  -s, --status             show what is running, on which port, and which build
  -h, --help               show this help

Ctrl+C in the terminal where it runs stops it too. The shared copy with the secret key is separate: see ./share.sh

Examples:
  ./run_app.sh             build and serve on port $PORT
  ./run_app.sh -r          same, when one is already running
  ./run_app.sh 8080 --dev  live version on port 8080
  ./run_app.sh --kill      stop it, from any terminal
HELP
}

die() { echo "run_app.sh: $1" >&2; exit "${2:-1}"; }
is_port() { [[ "$1" =~ ^[0-9]{1,5}$ ]] && (( 10#$1 > 0 && 10#$1 < 65536 )); }
in_use() { [ -n "$(ss -Hltn "sport = :$PORT")" ]; }
urls() { local ip; printf 'http://localhost:%s/' "$1"; for ip in $(hostname -I 2>/dev/null); do [[ $ip == *:* ]] || printf '  http://%s:%s/' "$ip" "$1"; done; echo; }

# The simulators started from this folder, one per line: process, port, kind, served folder. Not the shared copy: that is share.sh's.
servers() {
  local pid i a
  for pid in $(pgrep -f 'scripts/serve\.py [0-9]+|vite .*--port' || true); do
    [ "$(readlink "/proc/$pid/cwd" 2>/dev/null)" = "$(pwd -P)" ] || continue
    a=(); mapfile -d '' -t a 2>/dev/null < "/proc/$pid/cmdline" || continue
    if [[ "${a[0]:-}" == *python3 && "${a[1]:-}" == *scripts/serve.py ]]; then
      if [[ "${a[*]}" != *--key-file* ]]; then echo "$pid ${a[2]} built ${a[3]:-}"; fi
    elif [[ "${a[0]:-}" == *node && "${a[1]:-}" == */vite ]]; then
      for i in "${!a[@]}"; do if [ "${a[i]}" = --port ]; then echo "$pid ${a[i+1]:-0} live -"; fi; done
    fi
  done
}
on_port() { servers | awk -v p="$PORT" '$2 == p { print $1 }'; }

status() {
  local pid port kind dir build found=0
  while read -r pid port kind dir; do
    found=1
    if [ "$kind" = live ]; then echo "Port $port: live version, reloads on every file save"
    else
      build="$(grep -aohE 'build [A-Z][a-z]{2} [0-9]+, [0-9:]+ [AP]M' "$dir"/assets/*.js 2>/dev/null | sort -u | head -1 || true)"
      echo "Port $port: ${build:-build of unknown date}, from $dir"
    fi
    echo "  running since $(date -d "@$(( $(date +%s) - $(ps -o etimes= -p "$pid") ))" '+%a %-d %b, %-I:%M %p') (process $pid)"
    if [ -n "$(ss -Hltn "sport = :$port and src 127.0.0.1")" ]; then echo "  only on this computer: http://localhost:$port/"; else echo "  $(urls "$port")"; fi
  done < <(servers | sort -k2n)
  if (( ! found )); then echo "The simulator is not running."; fi
  for pid in $(pgrep -f '^python3 scripts/serve\.py [0-9]+ .*--key-file' || true); do
    if [ "$(readlink "/proc/$pid/cwd" 2>/dev/null)" = "$(pwd -P)" ]; then echo "A shared copy is running too: see ./share.sh --status"; break; fi
  done
}

stop_running() {
  local p; p="$(on_port)"
  if [ -z "$p" ]; then echo "No simulator is running on port $PORT."; return; fi
  # shellcheck disable=SC2086  # a list of process numbers
  {
    kill -TERM $p 2>/dev/null || true
    for _ in {1..25}; do if [ -z "$(on_port)" ] && ! in_use; then break; fi; sleep 0.2; done
    p="$(on_port)"; if [ -n "$p" ]; then kill -KILL $p 2>/dev/null || true; sleep 0.5; fi
  }
  if in_use; then die "port $PORT is still in use"; fi
  echo "Stopped the simulator on port $PORT."
}

OPTS="$(getopt -n run_app.sh -o p:rksh --long port:,dev,restart,kill,status,help -- "$@")" \
  || { echo "Try ./run_app.sh --help" >&2; exit 2; }
eval set -- "$OPTS"
while true; do
  case "$1" in
    -p|--port) PORT="$2"; shift 2 ;;
    --dev) DEV=1; shift ;;
    -r|--restart) RESTART=1; shift ;;
    -k|--kill) KILL=1; shift ;;
    -s|--status) STATUS=1; shift ;;
    -h|--help) usage; exit 0 ;;
    --) shift; break ;;
  esac
done
if (( $# )); then PORT="$1"; shift; fi
(( $# == 0 )) || die "unexpected argument: $1 (try ./run_app.sh --help)" 2
is_port "$PORT" || die "not a port number: $PORT (try ./run_app.sh --help)" 2

if (( STATUS )); then status; exit 0; fi
if (( KILL )); then stop_running; exit 0; fi

# Before the build, not after it
if in_use; then
  [ -n "$(on_port)" ] || die "port $PORT is in use by something else; pick another with --port"
  (( RESTART )) || die "the simulator is already running on port $PORT; use --restart to replace it, --status to see it"
fi

if [ ! -s public/env/forest_slope_4k.hdr ]; then
  echo "Fetching photographic environment assets (CC0, Poly Haven)…"
  ./scripts/fetch_assets.sh || echo "  (asset download failed — falling back to the procedural environment)"
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"
  npm install
fi

if (( DEV )); then
  if (( RESTART )); then stop_running; fi
  echo "Starting live dev server: $(urls "$PORT")"
  exec npx vite --host 0.0.0.0 --port "$PORT" --strictPort
fi

echo "Building…"
npx vite build --outDir dist --emptyOutDir >/dev/null
if (( RESTART )); then stop_running; fi      # only now: if the build fails, the old one keeps running
echo "Serving stable build (Ctrl+C to stop): $(urls "$PORT")"
exec python3 scripts/serve.py "$PORT" dist   # no-cache index.html so a reload always gets the latest build
