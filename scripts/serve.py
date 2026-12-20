#!/usr/bin/env python3
"""Static server for the built app with correct caching.

python's http.server sends no Cache-Control, so browsers (iOS Safari especially)
heuristically cache index.html and keep showing an old build. Here:
  - index.html and anything not content-hashed: `no-cache` (always revalidate)
  - Vite's hashed files under /assets/: cached for a year (their names change per build)

usage: serve.py PORT DIR [--bind 0.0.0.0]
"""
import argparse
import functools
import http.server
import re

HASHED = re.compile(r"^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|wasm|png|jpg|svg|woff2?)$")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if HASHED.match(path):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):  # quiet
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("port", type=int)
    ap.add_argument("dir")
    ap.add_argument("--bind", default="0.0.0.0")
    a = ap.parse_args()
    handler = functools.partial(Handler, directory=a.dir)
    with http.server.ThreadingHTTPServer((a.bind, a.port), handler) as httpd:
        print(f"serving {a.dir} on http://{a.bind}:{a.port}", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
