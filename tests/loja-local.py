#!/usr/bin/env python3
"""Serve site/ como o nginx serve a loja, para testar no computador: python3 tests/loja-local.py 8793"""
import functools, http.server, pathlib, re, sys, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[1] / "site"

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        api = "/loja/api/v1/"
        if url.path.startswith(api):
            rest = url.path[len(api):]
            item = re.fullmatch(r"(assets|releases)/(?:rabts|)/?([a-z0-9-]+)/", rest)
            if rest == "search/query/":
                kind = urllib.parse.parse_qs(url.query).get("type", ["0"])[0]
                rest = "search-1.json" if kind == "1" else "search-0.json"
            elif item:
                rest = f"{item[1]}/{item[2]}.json"
            elif rest in ("", "tags/", "licenses/"):
                rest = (rest.rstrip("/") or "index") + ".json"
            self.path = api + rest
        super().do_GET()

http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), functools.partial(Handler, directory=str(ROOT))).serve_forever()
