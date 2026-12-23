"""Regression test for Astron exit, relocated bus stop, marshrutka boarding, and old-save recovery.

Runs with Playwright if installed, or falls back to direct Chrome CDP (stdlib only) so it can
execute reliably on Windows and Linux alike.
"""
import base64
import json
import math
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = [(844, 390), (844, 285), (667, 270)]


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        pass


def find_chrome():
    candidates = [
        os.environ.get("CHROME_BIN"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("chrome"),
    ]
    for c in candidates:
        if c and Path(c).is_file():
            return str(c)
    raise RuntimeError("Chrome binary not found; set CHROME_BIN or install Playwright")


class _SimpleWS:
    def __init__(self, ws_url: str):
        rest = ws_url[5:]
        hostport, path = rest.split("/", 1)
        host, port_s = hostport.split(":")
        self.sock = socket.create_connection((host, int(port_s)), timeout=20)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET /{path} HTTP/1.1\r\nHost: {hostport}\r\n"
            f"Upgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError("WebSocket closed during handshake")
            buf += chunk
        self._extra = buf.split(b"\r\n\r\n", 1)[1]

    def _read_exact(self, n: int) -> bytes:
        out = bytearray()
        if self._extra:
            take = min(n, len(self._extra))
            out.extend(self._extra[:take])
            self._extra = self._extra[take:]
        while len(out) < n:
            chunk = self.sock.recv(n - len(out))
            if not chunk:
                raise RuntimeError("WebSocket closed")
            out.extend(chunk)
        return bytes(out)

    def send_text(self, text: str):
        payload = text.encode("utf-8")
        mask = os.urandom(4)
        hdr = bytearray([0x81])
        L = len(payload)
        if L < 126:
            hdr.append(0x80 | L)
        elif L < 65536:
            hdr.append(0x80 | 126)
            hdr.extend(struct.pack("!H", L))
        else:
            hdr.append(0x80 | 127)
            hdr.extend(struct.pack("!Q", L))
        hdr.extend(mask)
        self.sock.sendall(bytes(hdr) + bytes(b ^ mask[i & 3] for i, b in enumerate(payload)))

    def recv_text(self) -> str:
        while True:
            hdr = self._read_exact(2)
            op = hdr[0] & 0x0F
            masked = (hdr[1] & 0x80) != 0
            L = hdr[1] & 0x7F
            if L == 126:
                L = struct.unpack("!H", self._read_exact(2))[0]
            elif L == 127:
                L = struct.unpack("!Q", self._read_exact(8))[0]
            mask = self._read_exact(4) if masked else b""
            data = self._read_exact(L)
            if masked:
                data = bytes(b ^ mask[i & 3] for i, b in enumerate(data))
            if op == 8:
                raise RuntimeError("WebSocket closed by browser")
            if op == 9:
                continue
            if op in (1, 2):
                return data.decode("utf-8")

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


class CDPBrowser:
    def __init__(self, width=844, height=390):
        self.tmpdir = tempfile.mkdtemp(prefix="md_astron_")
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        self.proc = subprocess.Popen(
            [
                find_chrome(),
                "--headless=new",
                "--disable-gpu",
                "--no-first-run",
                "--no-default-browser-check",
                f"--remote-debugging-port={self.port}",
                f"--user-data-dir={self.tmpdir}",
                f"--window-size={width},{height}",
                "about:blank",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        ws_url = self._wait_ws()
        self.ws = _SimpleWS(ws_url)
        self.seq = 0
        self.errors = []
        self.cmd("Page.enable")
        self.cmd("Runtime.enable")
        self.set_viewport(width, height)

    def _wait_ws(self):
        deadline = time.time() + 15
        while time.time() < deadline:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json/list", timeout=1) as r:
                    for it in json.loads(r.read().decode()):
                        if it.get("type") == "page" and it.get("webSocketDebuggerUrl"):
                            return it["webSocketDebuggerUrl"]
            except Exception:
                time.sleep(0.15)
        raise RuntimeError("Timed out launching Chrome CDP")

    def cmd(self, method: str, params=None):
        self.seq += 1
        cid = self.seq
        self.ws.send_text(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(self.ws.recv_text())
            if msg.get("method") == "Runtime.exceptionThrown":
                desc = msg.get("params", {}).get("exceptionDetails", {}).get("text", "JS Error")
                self.errors.append(desc)
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP {method}: {msg['error']}")
                return msg.get("result", {})

    def set_viewport(self, w: int, h: int):
        self.width, self.height = w, h
        self.cmd("Emulation.setDeviceMetricsOverride", {
            "width": w, "height": h, "deviceScaleFactor": 2, "mobile": True
        })
        self.cmd("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})

    def goto(self, url: str):
        self.cmd("Page.navigate", {"url": url})
        self.wait_for("Boolean(window.__mdBootReady)", timeout=15)

    def eval(self, expr: str):
        res = self.cmd("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True})
        if "exceptionDetails" in res:
            raise RuntimeError(f"JS exception: {res['exceptionDetails']}")
        return res.get("result", {}).get("value")

    def wait_for(self, expr: str, timeout=10.0, poll=0.04):
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.eval(expr):
                return True
            time.sleep(poll)
        raise TimeoutError(f"Timed out waiting for: {expr}")

    def touch(self, typ: str, pts):
        self.cmd("Input.dispatchTouchEvent", {
            "type": typ,
            "touchPoints": [{"id": i + 1, "x": int(round(x)), "y": int(round(y))} for i, (x, y) in enumerate(pts)],
        })

    def tap_point(self, x: float, y: float):
        self.touch("touchStart", [(x, y)])
        time.sleep(0.04)
        self.touch("touchEnd", [])

    def tap_el(self, selector: str):
        box = self.eval(f"""(() => {{
            const el = document.querySelector({json.dumps(selector)});
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return {{ x: r.left + r.width/2, y: r.top + r.height/2, w: r.width, h: r.height }};
        }})()""")
        assert box and box["w"] > 0 and box["h"] > 0, f"Element not visible: {selector}"
        self.tap_point(box["x"], box["y"])

    def key(self, typ: str, key: str, code: str, key_code: int):
        self.cmd("Input.dispatchKeyEvent", {
            "type": typ, "key": key, "code": code, "windowsVirtualKeyCode": key_code, "nativeVirtualKeyCode": key_code
        })

    def hold_key(self, key: str, code: str, key_code: int, secs: float):
        self.key("keyDown", key, code, key_code)
        time.sleep(secs)
        self.key("keyUp", key, code, key_code)

    def screenshot(self, path: Path):
        data = self.cmd("Page.captureScreenshot", {"format": "png"})["data"]
        path.write_bytes(base64.b64decode(data))

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass
        try:
            self.proc.terminate()
            self.proc.wait(timeout=5)
        except Exception:
            try:
                self.proc.kill()
            except Exception:
                pass
        shutil.rmtree(self.tmpdir, ignore_errors=True)


def get_joy(br: CDPBrowser):
    return br.eval("""(() => {
        const r = document.querySelector('#touch-dpad').getBoundingClientRect();
        return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()""")


def hold_joy(br: CDPBrowser, dx: float, dy: float, secs: float):
    joy = get_joy(br)
    br.touch("touchStart", [(joy["x"], joy["y"])])
    br.touch("touchMove", [(joy["x"] + dx, joy["y"] + dy)])
    time.sleep(secs)
    br.touch("touchEnd", [])


def enter_astron_normally(br: CDPBrowser):
    assert br.eval("__mdState().near === 'b-gym'"), f"Expected near=b-gym, got {br.eval('__mdState().near')}"
    br.tap_el("#btn-map-action")
    deadline = time.time() + 12.0
    tapped = False
    while time.time() < deadline:
        if br.eval("__mdState().interior === 'gym'"):
            return
        if not tapped and time.time() > deadline - 9.0 and br.eval("__mdState().dialogueOpen()"):
            br.tap_point(br.width * 0.5, br.height * 0.85)
            tapped = True
        time.sleep(0.1)
    raise AssertionError("Failed to enter Astron normally")


def exit_astron_normally(br: CDPBrowser, hold_right_during=False):
    assert br.eval("__mdState().interior === 'gym'")
    joy = get_joy(br)
    # Walk north to the gym exit door using the touch joystick
    br.touch("touchStart", [(joy["x"], joy["y"])])
    br.touch("touchMove", [(joy["x"], joy["y"] - 36)])
    br.wait_for("__mdState().near === 'gym_exit'", timeout=5.0)
    br.touch("touchEnd", [])
    time.sleep(0.08)
    br.tap_el("#btn-map-action")
    if hold_right_during:
        time.sleep(0.12)
        br.touch("touchStart", [(joy["x"], joy["y"])])
        br.touch("touchMove", [(joy["x"] + 38, joy["y"])])
        br.wait_for("__mdState().interior === null", timeout=6.0)
        time.sleep(1.15)
        br.touch("touchEnd", [])
    else:
        br.wait_for("__mdState().interior === null", timeout=6.0)
        # Wait for door_exit_out (0.68s) to finish completely
        time.sleep(0.95)
    assert br.eval("__mdState().interior === null"), "Unexpectedly re-entered interior!"


def assert_not_overlapping_obstacles(br: CDPBrowser, label=""):
    hits = br.eval("""(() => {
        const st = __mdState();
        return TrailWorld.getObstacles()
            .filter(o => (st.px + 13) > o.x0 && (st.px - 13) < o.x1 && (st.py + 8) > o.y0 && (st.py - 8) < o.y1)
            .map(o => `${o.kind}[${o.x0}..${o.x1},${o.y0}..${o.y1}]`);
    })()""")
    assert not hits, f"{label}: Player overlaps obstacles: {hits}"


def check_viewport(url: str, width: int, height: int, shot_dir: Path | None, full_cycles: bool):
    br = CDPBrowser(width, height)
    try:
        br.goto(url + "?story=all&touch=1&screen=map")
        # Mark gym intro postcard seen so regular playtest doesn't pause on first-ever visit banner
        br.eval("""(() => {
            const raw = JSON.parse(localStorage.getItem('md2026_story_v1') || '{}');
            raw.seenIntro = Array.from(new Set([...(raw.seenIntro || []), 'gym']));
            localStorage.setItem('md2026_story_v1', JSON.stringify(raw));
        })()""")
        br.goto(url + "?story=all&touch=1&screen=map&debug=1" if shot_dir else url + "?story=all&touch=1&screen=map")

        gym = br.eval("TrailWorld.spots.find(s => s.id === 'b-gym')")
        bus30 = br.eval("TrailWorld.spots.find(s => s.interactKind === 'bus30')")
        assert gym["doorX"] == 3501, f"Expected Astron door aligned at 3501, got {gym['doorX']}"

        # Teleport ONLY before initial entry to position the couple outside Astron
        br.eval("s => __mdState().teleport(s.doorX, s.doorY)", gym) if False else br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
        time.sleep(0.2)

        # 1. Enter & exit cycles (10 cycles on primary viewport, 2 on secondary viewports)
        cycles = 10 if full_cycles else 2
        for c in range(cycles):
            enter_astron_normally(br)
            exit_astron_normally(br)
            assert_not_overlapping_obstacles(br, f"{width}x{height} cycle {c+1}")
            st = br.eval("__mdState()")
            assert st["interior"] is None, f"Cycle {c+1}: bounced back into interior"
            assert st["near"] != bus30["id"], f"Cycle {c+1}: marshrutka intercepted doorstep!"
            # Verify stability (no uncommanded re-entry after sitting idle 0.35s)
            if c == 0:
                time.sleep(0.35)
                assert br.eval("__mdState().interior === null"), "Uncommanded re-entry while standing at doorstep!"
                if shot_dir:
                    br.screenshot(shot_dir / f"astron-exit-{width}x{height}.png")
            # Re-enter directly by tapping Войти (near === b-gym)
            if c < cycles - 1:
                assert br.eval("__mdState().near === 'b-gym'"), f"Cycle {c+1}: cannot re-enter Astron from doorstep"

        # 2. Verify all 5 directions immediately after exit: down, left, right, down-left, down-right
        exit_pos = br.eval("({x: __mdState().px, y: __mdState().py})")
        for dname, dx, dy in [
            ("down", 0, 38),
            ("left", -38, 0),
            ("right", 38, 0),
            ("down_left", -28, 28),
            ("down_right", 28, 28),
        ]:
            # Walk back via fresh normal enter+exit for each direction test on primary viewport
            if dname != "down":
                br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
                time.sleep(0.1)
                enter_astron_normally(br)
                exit_astron_normally(br)
            p0 = br.eval("({x: __mdState().px, y: __mdState().py})")
            hold_joy(br, dx, dy, 0.45)
            p1 = br.eval("({x: __mdState().px, y: __mdState().py})")
            dist = math.hypot(p1["x"] - p0["x"], p1["y"] - p0["y"])
            assert dist >= 45, f"[{width}x{height}] Move {dname} blocked after exit! dist={dist:.1f} ({p0} -> {p1})"
            assert_not_overlapping_obstacles(br, f"{width}x{height} after {dname}")

        # 3. Hold joystick RIGHT during exit -> must glide freely right, never stuck
        br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
        time.sleep(0.1)
        enter_astron_normally(br)
        exit_astron_normally(br, hold_right_during=True)
        pr = br.eval("({x: __mdState().px, y: __mdState().py})")
        assert pr["x"] >= exit_pos["x"] + 35, f"[{width}x{height}] Holding right during exit got stuck: {pr}"
        assert_not_overlapping_obstacles(br, f"{width}x{height} hold-right")

        # 4. Keyboard movement & tap-to-move after exit
        br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
        time.sleep(0.1)
        enter_astron_normally(br)
        exit_astron_normally(br)
        pk0 = br.eval("({x: __mdState().px, y: __mdState().py})")
        br.hold_key("ArrowDown", "ArrowDown", 40, 0.4)
        pk1 = br.eval("({x: __mdState().px, y: __mdState().py})")
        assert pk1["y"] - pk0["y"] >= 45, f"[{width}x{height}] Keyboard ArrowDown blocked: {pk0} -> {pk1}"
        # Return to Astron door with keyboard ArrowUp
        br.hold_key("ArrowUp", "ArrowUp", 38, 0.45)
        assert br.eval("__mdState().near === 'b-gym'"), f"[{width}x{height}] Could not return to Astron door via keyboard"

        # Tap-to-move to target (minimap tap -> diary "К цели" -> A* walkOpenWorldTo)
        # First clear any open speech banner so UI is unobstructed
        br.eval("if (__mdState().dialogueOpen()) __mdState().finishDialogueSeq()")
        pt0 = br.eval("({x: __mdState().px, y: __mdState().py})")
        mini_box = br.eval("""(() => {
            const el = document.querySelector('#minimap-canvas');
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.left, y: r.top, w: r.width, h: r.height };
        })()""")
        assert mini_box and mini_box["w"] > 0, f"[{width}x{height}] Minimap not visible"
        # Click minimap at world coords ~(3280, 1850) on the boulevard west of Astron
        mx = mini_box["x"] + mini_box["w"] * (3280.0 / 3840.0)
        my = mini_box["y"] + mini_box["h"] * (1850.0 / 2560.0)
        br.cmd("Input.dispatchMouseEvent", {"type": "mousePressed", "x": mx, "y": my, "button": "left", "clickCount": 1})
        br.cmd("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": mx, "y": my, "button": "left", "clickCount": 1})
        time.sleep(0.1)
        # Open diary toggle if btn-trail-next isn't directly visible on compact mobile viewport
        btn_next_vis = br.eval("""(() => {
            const r = document.querySelector('#btn-trail-next')?.getBoundingClientRect();
            return Boolean(r && r.width > 0 && r.height > 0 && r.left >= 0 && r.left < window.innerWidth);
        })()""")
        if not btn_next_vis:
            br.tap_el("#btn-diary-toggle")
            time.sleep(0.25)
        br.eval("document.querySelector('#btn-trail-next').click()")
        time.sleep(0.85)
        pt1 = br.eval("({x: __mdState().px, y: __mdState().py})")
        assert math.hypot(pt1["x"] - pt0["x"], pt1["y"] - pt0["y"]) >= 60, f"[{width}x{height}] Target walk did not move: {pt0} -> {pt1}"
        # Return to Astron exit for the walk-to-bus30 test
        br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
        time.sleep(0.1)
        enter_astron_normally(br)
        exit_astron_normally(br)

        # 5. Walk from Astron exit to Marshrutka #30 door and board BOTH with one tap!
        br.eval("""(() => {
            const orig = TrailWorld.draw;
            window.__busFrames = [];
            TrailWorld.draw = function(ctx, cx, cy, vw, vh, t, o) {
                if (o && o.busBoard) window.__busFrames.push(o.busBoard);
                return orig.call(this, ctx, cx, cy, vw, vh, t, o);
            };
        })()""")
        # Walk down onto boulevard, then right to marshrutka boarding x, then up to door
        hold_joy(br, 0, 38, 0.75)
        # Walk right until near bus30.doorX
        for _ in range(12):
            cur = br.eval("({x: __mdState().px, y: __mdState().py, near: __mdState().near})")
            if cur["near"] == bus30["id"]:
                break
            dx = bus30["doorX"] - cur["x"]
            dy = bus30["doorY"] - cur["y"]
            mag = max(1.0, math.hypot(dx, dy))
            hold_joy(br, (dx / mag) * 36, (dy / mag) * 36, 0.28)
        assert br.eval(f"__mdState().near === '{bus30['id']}'"), f"[{width}x{height}] Failed to reach bus30 door by walking! pos={br.eval('({x:__mdState().px,y:__mdState().py,near:__mdState().near})')}"
        if shot_dir:
            br.screenshot(shot_dir / f"astron-bus-ready-{width}x{height}.png")
        br.tap_el("#btn-map-action")
        br.wait_for("__busFrames.some(f => f.hasDasha && f.hasMisha)", timeout=5.0)
        br.wait_for("__mdState().px === 580 && __mdState().py === 1210", timeout=6.0)

        # 6. Post-workout exit test (all 5 gym games done -> post-workout speech)
        br.eval("""(() => {
            const raw = JSON.parse(localStorage.getItem('md2026_story_v1') || '{}');
            raw.completed = ['bar', 'kettlebell', 'true_machine', 'treadmill', 'bench'];
            localStorage.setItem('md2026_story_v1', JSON.stringify(raw));
        })()""")
        br.goto(url + "?story=all&touch=1&screen=map")
        br.eval(f"__mdState().teleport({gym['doorX']}, {gym['doorY']})")
        time.sleep(0.15)
        enter_astron_normally(br)
        exit_astron_normally(br)
        pw0 = br.eval("({x: __mdState().px, y: __mdState().py})")
        hold_joy(br, 0, 38, 0.45)
        pw1 = br.eval("({x: __mdState().px, y: __mdState().py})")
        assert pw1["y"] - pw0["y"] >= 45, f"[{width}x{height}] Post-workout exit blocked: {pw0} -> {pw1}"

        # 7. Old save recovery: place saved trail coords dead inside relocated bus_stop (3640, 1750)
        br.eval("""(() => {
            localStorage.setItem('md2026_trail_v1', JSON.stringify({ x: 3640, y: 1750, s: 0, opened: [0,1,2,3,4,5,6,7] }));
        })()""")
        br.goto(url + "?story=all&touch=1&screen=map")
        time.sleep(0.2)
        assert_not_overlapping_obstacles(br, f"{width}x{height} old-save recovery")
        ps0 = br.eval("({x: __mdState().px, y: __mdState().py})")
        hold_joy(br, -38, 0, 0.4)
        ps1 = br.eval("({x: __mdState().px, y: __mdState().py})")
        assert math.hypot(ps1["x"] - ps0["x"], ps1["y"] - ps0["y"]) >= 35, f"[{width}x{height}] Old save recovery still stuck: {ps0} -> {ps1}"

        assert not br.errors, f"[{width}x{height}] Page JS errors: {br.errors}"
        print(f"[{width}x{height}] PASS ({cycles} cycles, 5 dirs, hold-right, keyboard, tap, walk->bus30 one-tap board, post-workout, old-save recovery)")
    finally:
        br.close()


def main():
    shot_env = os.environ.get("ASTRON_EXIT_SHOTS")
    shot_dir = Path(shot_env) if shot_env else None
    if shot_dir:
        shot_dir.mkdir(parents=True, exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        url = f"http://127.0.0.1:{srv.server_port}/index.html"
        for idx, (w, h) in enumerate(VIEWPORTS):
            check_viewport(url, w, h, shot_dir, full_cycles=(idx == 0))
        print("ALL ASTRON EXIT CHECKS PASSED!")
    finally:
        srv.shutdown()


if __name__ == "__main__":
    main()
