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
RESTART=0
KILL=0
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
  -r, --restart            stop the share that is running, then start again with the options given here
  -k, --kill               stop the share that is running, and nothing else
  -s, --status             show what is being shared now, and the link
  -h, --help               show this help

Asks for your password, because turning Tailscale Funnel on needs it, and so does stopping it from
another terminal. Ctrl+C in the terminal that is sharing stops it too.
The key is kept in $KEY_FILE

Examples:
  ./share.sh               share it and print the link to send
  ./share.sh -r            start over, with the same link
  ./share.sh -rn           same, with a new link
  ./share.sh --kill        stop sharing, from any terminal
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

password() { sudo -n -v 2>/dev/null || { echo "$1 needs your password."; sudo -v; }; }

# Is this process a share.sh, and one that runs from this folder?
is_share() { local a; mapfile -d '' -t a 2>/dev/null < "/proc/$1/cmdline" || return 1; [[ "${a[0]:-}" == *bash && "${a[1]:-}" =~ (^|/)share\.sh$ ]]; }
is_ours() { [ "$(readlink "/proc/$1/cwd" 2>/dev/null)" = "$(pwd -P)" ]; }
parent() { ps -o ppid= -p "$1" 2>/dev/null | tr -d ' ' || true; }

# The share.sh processes running from this folder, without this one and without their own helper processes.
shares() {
  local pid
  for pid in $(pgrep -f 'share\.sh' || true); do
    if [ "$pid" != "$$" ] && is_share "$pid" && is_ours "$pid" && ! is_share "$(parent "$pid")"; then echo "$pid"; fi
  done
}
# The Tailscale processes behind them, and any whose share.sh is gone. Those of a share.sh in another folder are left alone.
funnels() {
  local pid up
  for pid in $(pgrep -f '^tailscale funnel --https=[0-9]+ [0-9]+$' || true); do
    up="$pid"; while [ "${up:-0}" -gt 1 ] && ! is_share "$up"; do up="$(parent "$up")"; done
    if [ "${up:-0}" -le 1 ] || is_ours "$up"; then echo "$pid"; fi
  done
}
servers() { local pid; for pid in $(pgrep -f '^python3 scripts/serve\.py [0-9]+ .*--key-file' || true); do if is_ours "$pid"; then echo "$pid"; fi; done; }

stop_running() {
  local s f k
  s="$(shares)"; f="$(funnels)"; k="$(servers)"
  if [ -z "$s$f$k" ]; then echo "Nothing is being shared."; return; fi
  # shellcheck disable=SC2086  # lists of process numbers
  {
    if [ -n "$f" ]; then password "Stopping the public link"; sudo kill -INT $f 2>/dev/null || true; fi     # like Ctrl+C; share.sh then tidies up after itself
    if [ -n "$s" ]; then kill -TERM $s 2>/dev/null || true; fi
    for _ in {1..50}; do if [ -z "$(shares)$(funnels)" ]; then break; fi; sleep 0.2; done
    s="$(shares)"; if [ -n "$s" ]; then kill -KILL $s 2>/dev/null || true; fi                              # for example one still waiting for a password
    k="$(servers)"; if [ -n "$k" ]; then kill -TERM $k 2>/dev/null || true; sleep 0.5; fi
  }
  [ -z "$(funnels)$(servers)" ] || die "something is still running, see ./share.sh --status"
  echo "Stopped the share that was running."
}

OPTS="$(getopt -n share.sh -o p:P:d:nlrksh --long port:,public-port:,dir:,new-key,local,restart,kill,status,help -- "$@")" \
  || { echo "Try ./share.sh --help" >&2; exit 2; }
eval set -- "$OPTS"
while true; do
  case "$1" in
    -p|--port) PORT="$2"; shift 2 ;;
    -P|--public-port) PUBLIC_PORT="$2"; shift 2 ;;
    -d|--dir) DIR="$2"; shift 2 ;;
    -n|--new-key) NEW_KEY=1; shift ;;
    -l|--local) LOCAL=1; shift ;;
    -r|--restart) RESTART=1; shift ;;
    -k|--kill) KILL=1; shift ;;
    -s|--status) status; exit 0 ;;
    -h|--help) usage; exit 0 ;;
    --) shift; break ;;
  esac
done
(( $# == 0 )) || die "unexpected argument: $1 (try ./share.sh --help)" 2
if (( KILL )); then
  stop_running
  if funnel_on; then echo "Note: another public link is still on, not started from this folder. See ./share.sh --status"; fi
  exit 0
fi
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

if (( ! LOCAL )); then
  HOST="$(public_host)"
  [ -n "$HOST" ] || die "Tailscale isn't running on this computer"
  password "Turning on the public link"
fi
if (( RESTART )); then stop_running; fi      # only now: a mistake in the options or the password leaves the old share running
[ -z "$(ss -Hltn "sport = :$PORT")" ] || die "port $PORT is in use; if it is shared already, use --restart; otherwise pick another with --port"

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
