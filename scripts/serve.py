#!/usr/bin/env python3
"""Static server for the built app with correct caching.

python's http.server sends no Cache-Control, so browsers (iOS Safari especially)
heuristically cache index.html and keep showing an old build. Here:
  - index.html and anything not content-hashed: `no-cache` (always revalidate)
  - Vite's hashed files under /assets/: cached for a year (their names change per build)

usage: serve.py PORT DIR [--bind 0.0.0.0] [--key-file FILE]

--key-file is for a copy that is shared publicly (Tailscale Funnel). A visitor has to
open /?key=... once; a cookie remembers it, and every request without either gets a 404.
FILE is created with a random key if it does not exist. That copy listens on 127.0.0.1
only, so the normal copy on the LAN keeps working without a key.
"""
import argparse
import functools
import hmac
import http.server
import os
import re
import secrets
import sys
import urllib.parse

HASHED = re.compile(r"^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|wasm|png|jpg|svg|woff2?)$")
COOKIE = "rig_key"
COOKIE_DAYS = 30


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, key=None, **kw):
        self.key = key
        self.no_store = False
        super().__init__(*args, **kw)  # handles the request, so the fields above come first

    def is_key(self, given):
        return hmac.compare_digest(given.encode("utf-8", "replace"), self.key.encode())

    def send_head(self):  # GET and HEAD both come through here
        if self.key:
            query = urllib.parse.parse_qs(self.path.partition("?")[2])
            if self.is_key(query.get("key", [""])[0]):
                # Remember the key and take it out of the address bar.
                self.no_store = True
                self.send_response(302)
                self.send_header("Location", "/")
                self.send_header("Set-Cookie", f"{COOKIE}={self.key}; Path=/; Max-Age={COOKIE_DAYS * 86400}; Secure; HttpOnly; SameSite=Lax")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
            cookies = (c.strip().partition("=") for c in self.headers.get("Cookie", "").split(";"))
            if not any(name == COOKIE and self.is_key(value) for name, _, value in cookies):
                self.no_store = True
                self.send_error(404)
                return None
        return super().send_head()

    def end_headers(self):
        path = getattr(self, "path", "").split("?", 1)[0]
        if self.no_store:
            self.send_header("Cache-Control", "no-store")
        elif HASHED.match(path):
            self.send_header("Cache-Control", f"{'private' if self.key else 'public'}, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        if self.key:
            self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def log_message(self, fmt, *args):  # quiet
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # A visitor who closes or reloads the page in the middle of a download is normal, not an error.
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def load_key(path):
    path = os.path.expanduser(path)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
            f.write(secrets.token_urlsafe(24) + "\n")
    with open(path) as f:
        key = f.read().strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,}", key):
        raise SystemExit(f"{path}: the key must be at least 16 letters, digits, - or _")
    return key


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("port", type=int)
    ap.add_argument("dir")
    ap.add_argument("--bind", help="default 0.0.0.0, or 127.0.0.1 with --key-file")
    ap.add_argument("--key-file", help="require the key in this file (created if missing)")
    a = ap.parse_args()
    key = load_key(a.key_file) if a.key_file else None
    bind = a.bind or ("127.0.0.1" if key else "0.0.0.0")
    handler = functools.partial(Handler, directory=a.dir, key=key)
    with Server((bind, a.port), handler) as httpd:
        print(f"serving {a.dir} on http://{bind}:{a.port}{' (key required)' if key else ''}", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
