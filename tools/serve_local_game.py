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
APP_SCRIPT = re.search(rb'<script\s+src="app\.js\?v=([^"]+)"', (ROOT / "index.html").read_bytes())
if not APP_SCRIPT:
    raise RuntimeError("Cannot identify the app build in index.html")
BUILD = APP_SCRIPT.group(1).decode("ascii")
OPEN_URL = URL + "?build=" + BUILD
DIRECT = build_opener(ProxyHandler({}))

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
        payload = json.dumps({"build": BUILD, "root": str(ROOT)}).encode("utf-8")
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
    try:
        server = LocalServer((HOST, PORT), partial(Handler, directory=str(ROOT)))
    except OSError:
        same = False
        foreign = False
        try:
            with DIRECT.open(URL + "__dot_build__", timeout=1.5) as response:
                current = json.load(response)
            foreign = Path(current["root"]).resolve() != ROOT
            if not foreign and current["build"] == BUILD:
                with DIRECT.open(OPEN_URL, timeout=1.5) as response:
                    same = ('app.js?v=' + BUILD).encode() in response.read()
        except (OSError, ValueError, KeyError, TypeError):
            pass
        if not same and not foreign:
            # A running older launcher in this same checkout already serves the updated
            # files, even though its in-memory build endpoint still reports the old label.
            try:
                with DIRECT.open(URL + "tools/serve_local_game.py", timeout=1.5) as response:
                    same_script = response.read() == Path(__file__).read_bytes()
                with DIRECT.open(OPEN_URL, timeout=1.5) as response:
                    same = same_script and ('app.js?v=' + BUILD).encode() in response.read()
            except OSError:
                same = False
        if not same:
            print(f"Port {PORT} already belongs to another or older server. Close that server and start this file again.", flush=True)
            return 1
        if not args.no_browser:
            webbrowser.open(OPEN_URL)
        print(f"Already running: {URL} [{BUILD}]", flush=True)
        return 0
    with server:
        print(f"Local game: {URL} [{BUILD}]  |  {ROOT}", flush=True)
        if not args.no_browser:
            webbrowser.open(OPEN_URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0

if __name__ == "__main__":
    raise SystemExit(main())

