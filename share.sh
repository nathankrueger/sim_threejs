#!/usr/bin/env bash
# Share the simulator with someone over the internet, with one secret link. ./share.sh --help lists the options.
#
# Starts a second copy that needs a secret key (scripts/serve.py --key-file) and makes it public with
# Tailscale Funnel. The normal server on port 5173 needs no key and isn't touched.
set -euo pipefail

cd "$(dirname "$0")"

NORMAL_PORT=5173
PORT=5174
PUBLIC_PORT=443
DIR=""
NEW_KEY=0
LOCAL=0
KEY_FILE="$HOME/.config/sim_threejs/share.key"

usage() {
  cat <<HELP
Share the simulator with someone over the internet, with one secret link.

Usage: ./share.sh [options]

  -p, --port PORT          port on this computer for the shared copy (default $PORT)
  -P, --public-port PORT   port in the public link: 443, 8443 or 10000 (default $PUBLIC_PORT, which doesn't show)
  -d, --dir DIR            built site to share (default: the one port $NORMAL_PORT is showing, otherwise dist)
  -n, --new-key            make a new key first, so links sent earlier stop working
  -l, --local              only start the copy with the key, without making it public
  -s, --status             show what is being shared now, and the link
  -h, --help               show this help

Asks for your password, because turning on Tailscale Funnel needs it. Ctrl+C stops sharing.
The key is kept in $KEY_FILE

Examples:
  ./share.sh               share it and print the link to send
  ./share.sh -n            same, with a new link
  ./share.sh -P 10000      a link with :10000 in it
HELP
}

die() { echo "share.sh: $1" >&2; exit "${2:-1}"; }
is_port() { [[ "$1" =~ ^[0-9]{1,5}$ ]] && (( 10#$1 > 0 && 10#$1 < 65536 )); }
funnel_on() { tailscale funnel status --json 2>/dev/null | grep -q AllowFunnel; }
public_host() { tailscale status --json 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))' 2>/dev/null || true; }

status() {
  local copies
  copies="$(pgrep -af 'python3 scripts/serve\.py [0-9]+ .*--key-file' | sed -E 's/.*serve\.py ([0-9]+) .*/\1/' | paste -sd' ' || true)"
  echo "Copy with the key:  ${copies:+running on port }${copies:-not running}"
  # From the JSON, because the plain "tailscale funnel status" leaves out a funnel that runs in a terminal, like this one.
  tailscale funnel status --json 2>/dev/null | python3 -c '
import json, os, sys
key_file, copies = sys.argv[1], sys.argv[2].split()
conf = json.load(sys.stdin)
links = []
for c in [conf, *(conf.get("Foreground") or {}).values()]:
    for host, on in (c.get("AllowFunnel") or {}).items():
        handlers = ((c.get("Web") or {}).get(host) or {}).get("Handlers") or {"/": {}}
        if on: links += [(host.removesuffix(":443"), path, h.get("Proxy", "something else")) for path, h in handlers.items()]
print("Public link:       ", "on" if links else "off (nothing is public)")
for host, path, target in links:
    if target.rsplit(":", 1)[-1] in copies and os.path.exists(key_file): print(f"\n  https://{host}{path}?key={open(key_file).read().strip()}")
    else: print(f"\n  https://{host}{path}  leads to {target}, NOT the copy with the key")
' "$KEY_FILE" "$copies" || die "can't read the Tailscale status"
}

OPTS="$(getopt -n share.sh -o p:P:d:nlsh --long port:,public-port:,dir:,new-key,local,status,help -- "$@")" \
  || { echo "Try ./share.sh --help" >&2; exit 2; }
eval set -- "$OPTS"
while true; do
  case "$1" in
    -p|--port) PORT="$2"; shift 2 ;;
    -P|--public-port) PUBLIC_PORT="$2"; shift 2 ;;
    -d|--dir) DIR="$2"; shift 2 ;;
    -n|--new-key) NEW_KEY=1; shift ;;
    -l|--local) LOCAL=1; shift ;;
    -s|--status) status; exit 0 ;;
    -h|--help) usage; exit 0 ;;
    --) shift; break ;;
  esac
done
(( $# == 0 )) || die "unexpected argument: $1 (try ./share.sh --help)" 2
is_port "$PORT" || die "not a port number: $PORT" 2
(( 10#$PORT != NORMAL_PORT )) || die "port $NORMAL_PORT is the normal server, which has no key" 2
[[ "$PUBLIC_PORT" =~ ^(443|8443|10000)$ ]] || die "Tailscale only allows public port 443, 8443 or 10000, not $PUBLIC_PORT" 2

# The folder the normal server is serving, so both show the same build.
if [ -z "$DIR" ]; then
  for pid in $(pgrep -f "scripts/serve\.py $NORMAL_PORT " || true); do
    mapfile -d '' -t args < "/proc/$pid/cmdline" || continue
    for i in "${!args[@]}"; do
      if [[ "${args[i]}" == *scripts/serve.py && "${args[i+1]:-}" == "$NORMAL_PORT" ]]; then DIR="${args[i+2]:-}"; fi
    done
  done
  DIR="${DIR:-dist}"
fi
[ -f "$DIR/index.html" ] || die "no built site in $DIR (start ./run_app.sh first)"
[ -z "$(ss -Hltn "sport = :$PORT")" ] || die "port $PORT is in use; is it shared already? See ./share.sh --status, or pick another with --port"

if (( ! LOCAL )); then
  HOST="$(public_host)"
  [ -n "$HOST" ] || die "Tailscale isn't running on this computer"
  echo "Turning on the public link needs your password."
  sudo -v
fi

PIDS=()
trap 'kill "${PIDS[@]}" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM HUP
if (( NEW_KEY )); then rm -f "$KEY_FILE"; fi
python3 scripts/serve.py "$PORT" "$DIR" --key-file "$KEY_FILE" >/dev/null &
PIDS+=($!)
sleep 1
kill -0 "${PIDS[0]}" 2>/dev/null || die "the server did not start"
KEY="$(cat "$KEY_FILE")"

if (( LOCAL )); then
  printf 'Only on this computer:\n\n  http://localhost:%s/?key=%s\n\nCtrl+C stops it.\n' "$PORT" "$KEY"
  wait "${PIDS[0]}"
  exit
fi

ADDRESS="https://$HOST"
if [ "$PUBLIC_PORT" != 443 ]; then ADDRESS+=":$PUBLIC_PORT"; fi

# Says when the link works from outside. It looks the name up in public DNS, because this computer
# reaches itself without Funnel; the 404 is our own server refusing a visitor without the key.
(
  for _ in {1..90}; do if funnel_on; then break; fi; sleep 2; done
  printf '\r\nWaiting for the link to work from outside (up to 10 minutes the first time)...\r\n'
  until [ "$(curl -s -m 30 -o /dev/null -w '%{http_code}' --doh-url https://dns.google/dns-query "$ADDRESS/" || true)" = 404 ]; do sleep 15; done
  printf '\r\nREADY. Send this link:\r\n\r\n  %s\r\n\r\nCtrl+C stops sharing.\r\n' "$ADDRESS/?key=$KEY"
) &
PIDS+=($!)

echo "If Tailscale shows a login.tailscale.com page below, open it and approve Funnel."
sudo tailscale funnel --https="$PUBLIC_PORT" "$PORT" || true
echo "Sharing has stopped."
