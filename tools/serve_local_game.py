"""Start the Windows build from this checkout, never an old copy on another port."""
import argparse
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import socket
from pathlib import Path
import webbrowser
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
HOST = "127.0.0.1"
PORT = 8104
URL = f"http://{HOST}:{PORT}/"
APP_SCRIPT = re.compile(rb'<script\s+src="app\.js\?v=([A-Za-z0-9._-]+)"')
DIRECT = build_opener(ProxyHandler({}))


def parse_build(html):
    match = APP_SCRIPT.search(html)
    if not match:
        raise ValueError("Cannot identify the app build in index.html")
    return match.group(1).decode("ascii")


def current_build():
    return parse_build((ROOT / "index.html").read_bytes())


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False
    request_queue_size = 64
    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/__dot_build__":
            return super().do_GET()
        try:
            build = current_build()
        except (OSError, ValueError):
            self.send_error(HTTPStatus.SERVICE_UNAVAILABLE, "Game entry page is being updated")
            return
        payload = json.dumps({"build": build, "root": str(ROOT)}).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def end_headers(self):
        route = self.path.partition("?")[0]
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Content-Security-Policy", "frame-ancestors 'self'")
        if route in ("/", "/__dot_build__") or route.endswith((".html",".js",".css",".json")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    build = current_build()
    open_url = URL + "?build=" + build
    try:
        server = LocalServer((HOST, PORT), partial(Handler, directory=str(ROOT)))
    except OSError:
        same = False
        try:
            with DIRECT.open(URL + "__dot_build__", timeout=1.5) as response:
                current = json.load(response)
            # Accept older launchers only when their marker confirms this exact checkout.
            # The HTML, not a possibly stale process label, is what the player will run.
            if Path(current["root"]).resolve() == ROOT:
                with DIRECT.open(open_url, timeout=1.5) as response:
                    same = parse_build(response.read()) == build
        except (OSError, ValueError, KeyError, TypeError):
            pass
        if not same:
            print(f"Port {PORT} already belongs to another or older server. Close that server and start this file again.", flush=True)
            return 1
        if not args.no_browser:
            webbrowser.open(open_url)
        print(f"Already running: {URL} [{build}]", flush=True)
        return 0
    with server:
        print(f"Local game: {URL} [{build}]  |  {ROOT}", flush=True)
        if not args.no_browser:
            webbrowser.open(open_url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0

if __name__ == "__main__":
    raise SystemExit(main())

