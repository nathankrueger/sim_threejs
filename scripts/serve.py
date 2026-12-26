#!/usr/bin/env python3
"""Static server for the built app with correct caching.

python's http.server sends no Cache-Control, so browsers (iOS Safari especially)
heuristically cache index.html and keep showing an old build. Here:
  - index.html and anything not content-hashed: `no-cache` (always revalidate)
  - files with a stamp in their name (code, pictures, baked light, shapes): kept by the browser for a year, a changed file has another name
  - FILE.gz next to FILE (written by the build, vite.config.js) is sent compressed to browsers that take it;
    X-Full-Length tells the page how big it will be, for the loading screen
  - connections stay open for the next file (HTTP/1.1), which saves a round trip per file on a slow line

usage: serve.py PORT DIR [--bind 0.0.0.0] [--key-file FILE] [--reports FILE]

--reports keeps the pages' own loading times (src/core/report.js), one line per message, in
FILE on this computer: when, which build, browser and chip, steps, freezes. No addresses.

--key-file is for a copy that is shared publicly (Tailscale Funnel). A visitor has to
open /?key=... once; a cookie remembers it, and every request without either gets a 404.
FILE is created with a random key if it does not exist. That copy listens on 127.0.0.1
only, so the normal copy on the LAN keeps working without a key.
"""
import argparse
import functools
import hmac
import http.server
import json
import os
import re
import secrets
import threading
import time
import sys
import urllib.parse

HASHED = re.compile(r"^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|wasm|png|jpg|webp|svg|woff2?|bin|hi|json)$|^/shapes/[a-z]+-[0-9a-f]{10}\.bin$")
COOKIE = "rig_key"
COOKIE_DAYS = 30
REPORT_MAX, REPORTS_MAX = 32 * 1024, 8 * 1024 * 1024  # one message, the whole file
report_lock = threading.Lock()


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60  # an idle connection is closed

    def __init__(self, *args, key=None, reports=None, **kw):
        self.key = key
        self.reports = reports
        self.no_store = False
        self.packed = 0
        super().__init__(*args, **kw)  # handles the request, so the fields above come first

    def is_key(self, given):
        return hmac.compare_digest(given.encode("utf-8", "replace"), self.key.encode())

    def send_head(self):  # GET and HEAD both come through here
        self.no_store = False  # one handler serves all requests of a connection: what was right for the last one (a key that was handed in) is not for this one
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
        self.packed = 0
        plain = self.translate_path(self.path)
        if "gzip" in self.headers.get("Accept-Encoding", "") and os.path.isfile(plain) and os.path.isfile(plain + ".gz"):
            return self.send_packed(plain)
        return super().send_head()

    def do_POST(self):
        self.close_connection = True
        size = self.headers.get("Content-Length", "")
        ok = self.path == "/report" and size.isdigit() and int(size) <= REPORT_MAX
        if ok and self.key:
            cookies = (c.strip().partition("=") for c in self.headers.get("Cookie", "").split(";"))
            ok = any(name == COOKIE and self.is_key(value) for name, _, value in cookies)
        if not ok:
            self.no_store = True
            self.send_error(404)
            return
        try:
            note = json.loads(self.rfile.read(int(size)))
            line = json.dumps({"time": time.strftime("%m-%d %H:%M:%S"), **note}, ensure_ascii=True)
        except (ValueError, TypeError):
            line = None
        if line and self.reports:  # without --reports nothing is kept
            with report_lock:
                if not os.path.exists(self.reports) or os.path.getsize(self.reports) < REPORTS_MAX:
                    with open(self.reports, "a") as f:
                        f.write(line + "\n")
        self.no_store = True
        self.send_response(204)
        self.send_header("Connection", "close")  # said, not only done: the browser would send its next request into a closed connection
        if self.reports:
            self.send_header("X-Kept", "1")  # src/core/measure.js measures only for a server that keeps the log
        self.end_headers()

    def send_packed(self, plain):
        f = open(plain + ".gz", "rb")
        st = os.fstat(f.fileno())
        etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}"'
        self.packed = os.path.getsize(plain)
        if self.headers.get("If-None-Match") == etag:
            f.close()
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return None
        self.send_response(200)
        self.send_header("Content-Type", self.guess_type(plain))
        self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(st.st_size))
        self.send_header("X-Full-Length", str(self.packed))
        self.send_header("ETag", etag)
        self.end_headers()
        return f

    def end_headers(self):
        path = getattr(self, "path", "").split("?", 1)[0]
        if self.no_store:
            self.send_header("Cache-Control", "no-store")
        elif HASHED.match(path):
            self.send_header("Cache-Control", f"{'private' if self.key else 'public'}, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Vary", "Accept-Encoding")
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
    ap.add_argument("--reports", help="keep the pages' loading times in this file")
    a = ap.parse_args()
    key = load_key(a.key_file) if a.key_file else None
    bind = a.bind or ("127.0.0.1" if key else "0.0.0.0")
    handler = functools.partial(Handler, directory=a.dir, key=key, reports=os.path.abspath(a.reports) if a.reports else None)
    with Server((bind, a.port), handler) as httpd:
        print(f"serving {a.dir} on http://{bind}:{a.port}{' (key required)' if key else ''}", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
