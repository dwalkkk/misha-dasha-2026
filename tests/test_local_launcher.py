"""One-click launcher regression: never open a lookalike checkout; update build in place."""
from contextlib import redirect_stdout
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import io
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('game_server', ROOT/'tools/serve_local_game.py')
server = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(server)


class LauncherTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name).resolve()

    def serve(self, handler):
        class Quiet(handler):
            def log_message(self, fmt, *args):
                pass
        srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=self.folder))
        thread = Thread(target=srv.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        return 'http://127.0.0.1:%s/' % srv.server_port

    def test_marker_tracks_live_build(self):
        url = self.serve(server.Handler)
        with patch.object(server,'ROOT',self.folder):
            for version in ('401','402'):
                (self.folder/'index.html').write_bytes(f'<script src="app.js?v={version}"></script>'.encode())
                with server.DIRECT.open(url+'__dot_build__', timeout=2) as r:
                    self.assertEqual(json.load(r), {'build':version,'root':str(self.folder)})

    def test_second_launch_reuses_the_same_checkout(self):
        (self.folder/'index.html').write_bytes((ROOT/'index.html').read_bytes())
        url = self.serve(server.Handler)
        port = int(url.split(':')[-1].strip('/'))
        with patch.object(server,'ROOT',self.folder), patch.object(server,'URL',url), patch.object(server,'PORT',port), patch.object(sys,'argv',['start','--no-browser']), redirect_stdout(io.StringIO()):
            self.assertEqual(server.main(),0)

    def test_lookalike_server_without_root_marker_rejected(self):
        (self.folder/'tools').mkdir()
        (self.folder/'index.html').write_bytes((ROOT/'index.html').read_bytes())
        (self.folder/'tools/serve_local_game.py').write_bytes(Path(server.__file__).read_bytes())
        url = self.serve(SimpleHTTPRequestHandler)
        with patch.object(server,'URL',url), patch.object(server,'PORT',int(url.split(':')[-1].strip('/'))), patch.object(sys,'argv',['start','--no-browser']), redirect_stdout(io.StringIO()):
            # Older launchers held OPEN_URL at import time.
            with patch.object(server,'OPEN_URL',url,create=True):
                self.assertEqual(server.main(),1)


if __name__ == '__main__':
    unittest.main()
