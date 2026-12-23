"""Exercise the two real entry pages from a project-name prefix, not localhost root."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREFIX = '/misha-dasha-2026/'


class Pages(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith(PREFIX):
            self.send_error(404)
            return
        self.path = '/' + self.path[len(PREFIX):]
        super().do_GET()

    def copyfile(self, source, outputfile):
        # Navigating from the game to the editor cancels in-flight media preloads.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def list_directory(self, path):
        self.send_error(404)
        return None

    def log_message(self, fmt, *args):
        pass


def run(engine, url):
    with engine.launch() as browser:
        page = browser.new_page(viewport={'width':844,'height':390}, device_scale_factor=3, has_touch=True)
        errors, missing, outside = [], [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        def watch(r):
            path = urlsplit(r.url).path
            if r.status >= 400 and path != '/favicon.ico':
                missing.append((r.status,path))
        page.on('response', watch)
        def guard(route):
            if urlsplit(route.request.url).netloc == urlsplit(url).netloc:
                route.continue_()
            else:
                outside.append(route.request.url.split('?')[0]); route.abort()
        page.route('http*/**',guard)
        asset = page.goto(url); assert asset.status == 200
        page.wait_for_function('window.__mdBootReady === true')
        page.locator('#btn-start').click()
        page.wait_for_function('window.__mdState().dialogueOpen()')
        assert page.locator('#rpg-dialogue').is_visible()
        assert page.goto(url+'admin/').status == 200
        page.wait_for_selector('#list button')
        assert page.locator('#list button').count() > 0
        assert not errors, errors
        assert not missing, missing
        assert not outside, outside
        print(f'{engine.name}: subpath game -> prologue and admin list, {len(errors)} JS errors, {len(missing)} missing, {len(outside)} external requests')


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Pages,directory=str(ROOT)))
    worker = Thread(target=server.serve_forever, daemon=True); worker.start()
    try:
        target=f'http://127.0.0.1:{server.server_port}'+PREFIX
        with sync_playwright() as pw:
            for engine in (pw.chromium,pw.webkit):
                run(engine,target)
    finally:
        server.shutdown(); server.server_close(); worker.join()
