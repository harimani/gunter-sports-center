#!/usr/bin/env python3
"""Serve the Gunter Sports Center booking prototype locally. No build step, no dependencies.

Usage:
    python3 serve.py            # http://localhost:5173 and opens your browser
    python3 serve.py 8080       # custom port
    python3 serve.py --no-open  # don't open a browser tab
"""
import functools
import http.server
import os
import socketserver
import sys
import threading
import webbrowser

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
PORT = int(args[0]) if args else 5173


class Handler(http.server.SimpleHTTPRequestHandler):
    """Static handler that disables caching so edits show up on refresh."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *log_args):  # keep the terminal quiet
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=ROOT)
    with Server(("127.0.0.1", PORT), handler) as httpd:
        url = f"http://localhost:{PORT}/"
        print(f"Gunter Sports Center prototype → {url}   (Ctrl+C to stop)")
        if "--no-open" not in sys.argv:
            threading.Timer(0.7, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")
