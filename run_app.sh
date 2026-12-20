#!/usr/bin/env bash
# Run the truck-camper simulator.
#
#   ./run_app.sh            build + serve a stable copy on port 5173 (doesn't reload as files change)
#   ./run_app.sh 8080       same, on port 8080
#   ./run_app.sh 8080 --dev live dev server (reloads on every file save)
#
# Serves plain HTTP on all interfaces, so other machines on the LAN can open
# http://<this-host>:<port>/. Note: browsers only enable the diesel engine's
# AudioWorklet on https or localhost; from another machine use an SSH tunnel
# (ssh -L <port>:localhost:<port> <this-host>) and open http://localhost:<port>/.
set -euo pipefail

cd "$(dirname "$0")"

PORT=5173
DEV=0
for arg in "$@"; do
  case "$arg" in
    --dev) DEV=1 ;;
    -h|--help) sed -n '2,13p' "$0"; exit 0 ;;
    *)
      if [[ "$arg" =~ ^[0-9]+$ ]] && (( arg > 0 && arg < 65536 )); then PORT="$arg"
      else echo "Unknown argument: $arg (expected a port number or --dev)" >&2; exit 1; fi ;;
  esac
done

if [ ! -s public/env/forest_slope_4k.hdr ]; then
  echo "Fetching photographic environment assets (CC0, Poly Haven)…"
  ./scripts/fetch_assets.sh || echo "  (asset download failed — falling back to the procedural environment)"
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"
  npm install
fi

URLS="$(for ip in $(hostname -I 2>/dev/null); do [[ $ip == *:* ]] || printf ' http://%s:%s/' "$ip" "$PORT"; done)"

if (( DEV )); then
  echo "Starting live dev server: http://localhost:${PORT}/${URLS}"
  exec npx vite --host 0.0.0.0 --port "$PORT" --strictPort
fi

echo "Building…"
npx vite build --outDir dist --emptyOutDir >/dev/null
echo "Serving stable build (Ctrl+C to stop): http://localhost:${PORT}/${URLS}"
exec python3 scripts/serve.py "$PORT" dist   # no-cache index.html so a reload always gets the latest build
