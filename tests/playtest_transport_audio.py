"""Run with python -u tests/playtest_transport_audio.py [--engine chromium|webkit].
Native browser touch, real Web Audio nodes and original game event paths. No screenshots.
"""
import argparse
import os
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import gettempdir

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 64


class Handler(QuietHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            return


def boot(page, url, suffix=""):
    page.goto(url + suffix, wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady === true", timeout=25000)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(120)


def tap(page, selector):
    page.locator(selector).first.tap()


def get_events(page, group=None):
    return page.evaluate(
        "(g)=>__sfxState().recentCueEvents.filter(e=>!g||e.group===g)", group
    )


def wait_cue(page, kind, after=-1):
    page.wait_for_function(
        "([kind, after])=>__sfxState().recentCueEvents.some(e=>e.kind===kind&&e.ms>after)",
        arg=[kind, after],
        timeout=5000,
    )
    return next(e for e in get_events(page) if e["kind"] == kind and e["ms"] > after)


def last_ms(page):
    return page.evaluate("__sfxState().recentCueEvents.at(-1)?.ms ?? -1")


def calm(page):
    for _ in range(20):
        if not page.evaluate("__mdState().dialogueOpen()"):
            return
        tap(page, "#rpg-dialogue")
        page.wait_for_timeout(70)
    assert not page.evaluate("__mdState().dialogueOpen()")


def profile(browser, phone, url, height):
    options = dict(phone)
    options.pop("default_browser_type", None)
    options["viewport"] = {"width": 844, "height": height}
    context = browser.new_context(**options)
    context.add_init_script("""Object.defineProperty(navigator,'standalone',{get:()=>true});
    window.trustedTouch = 0;
    document.addEventListener('touchstart', e => { if (e.isTrusted) window.trustedTouch++; }, true);""")
    page = context.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 and "/sfx/" in r.url else None)
    boot(page, url)
    assert page.evaluate("__sfxState().contextState") == "not-created"
    assert not get_events(page)

    tap(page, "#btn-start")
    start = wait_cue(page, "confirm")
    page.wait_for_function("__mdState().screen==='map'")
    assert start["file"].startswith("media/sfx/cozy/ui-confirm-")
    assert start["backend"] == ("html-audio" if page.evaluate("__sfxState().contextState") == "html-audio" else "webaudio")
    assert len(get_events(page, "ui")) == 1
    calm(page)

    # Real book open, tab flip, close, and entrance to the physical diary pickup sequence.
    marker = last_ms(page)
    tap(page, "#btn-diary-toggle")
    first = wait_cue(page, "page", marker)
    page.wait_for_timeout(100)
    tap(page, "#tab-btn-albums")
    second = wait_cue(page, "page", first["ms"])
    assert first["file"] != second["file"], (first, second)
    page.wait_for_timeout(100)
    tap(page, "#btn-diary-close")
    closed = wait_cue(page, "back", second["ms"])
    assert closed["file"].startswith("media/sfx/cozy/ui-back-")
    page.wait_for_timeout(100)
    tap(page, "#btn-diary-toggle")
    tap(page, "#diary-guide-note")
    page.wait_for_function("__mdState().diaryFound", timeout=12000)
    wait_cue(page, "pickup", closed["ms"])
    if page.locator("#btn-cine-skip").is_visible():
        tap(page, "#btn-cine-skip")
    calm(page)
    assert page.evaluate("window.trustedTouch") >= 8

    # Start beside the real Route 30 threshold, then board with a native tap.
    boot(page, url, "?story=all&touch=1&screen=map")
    stop = page.evaluate('TrailWorld.spots.find(s => s.interactKind==="bus30")')
    page.evaluate("(s)=>__mdState().teleport(s.doorX,s.boardY+20)", stop)
    page.wait_for_function("id=>__mdState().near===id", arg=stop["id"])
    tap(page, "#btn-map-action")
    last = wait_cue(page, "bus_pullaway")
    page.wait_for_function("__mdState().px===580 && __mdState().py===1210")
    order = get_events(page, "transport")
    assert [ev["kind"] for ev in order] == ["bus_door_open", "bus_signal", "bus_door_close", "bus_pullaway"], order
    assert all(ev["file"].startswith("media/sfx/cozy/transport-bus-") for ev in order)
    assert last == order[-1]

    # Parked diagonal Audi: use taps for actual exit and reboarding, not the debug transition.
    boot(page, url, "?story=all&touch=1&screen=map")
    page.evaluate("__mdState().boardCarInstant(2760,1845,Math.PI/4)")
    page.wait_for_function("__mdState().near==='trail-car'")
    tap(page, "#btn-map-action")
    page.wait_for_function("!__mdState().driving && !__mdState().carTransfer")
    page.wait_for_function("__sfxState().recentCueEvents.filter(e=>e.kind==='car_door_close').length===2")
    out = get_events(page, "transport")
    assert len(out) == 4 and out[0]["kind"] == "car_door_open", out
    for kind in ("car_door_open", "car_door_close"):
        samples = [ev["file"] for ev in out if ev["kind"] == kind]
        assert len(samples) == len(set(samples)) == 2, out
    page.wait_for_function("__mdState().near==='trail-car'")
    tap(page, "#btn-map-action")
    page.wait_for_function("__mdState().driving && !__mdState().carTransfer")
    page.wait_for_function("__sfxState().recentCueEvents.filter(e=>e.kind==='car_belt').length===2")
    board = get_events(page, "transport")[len(out):]
    assert len(board) == 6 and all(ev["file"].startswith("media/sfx/cozy/transport-car-") for ev in board), board
    assert all([ev["kind"] for ev in board].count(k)==2 for k in ("car_door_open","car_door_close","car_belt")), board

    # Reconfigure calendar by URL only; play the user's native recording with a real tap.
    boot(page, url, "?story=all&screen=calendar&month=2")
    tap(page, "#btn-next-month")
    page_one = wait_cue(page, "page")
    tap(page, "#btn-prev-month")
    wait_cue(page, "page", page_one["ms"])
    tap(page, "#btn-voice-play")
    page.wait_for_function("__sfxState().busGains.ambienceDuckBus===0.22")
    assert page.evaluate("() => [__sfxState().busGains.uiBus,__sfxState().busGains.transportBus]") == [.66, .53]
    tap(page, "#btn-voice-play")
    page.wait_for_function("__sfxState().busGains.ambienceDuckBus===1")

    # A browser-originated tap mutes the complete cue path; a navigation restores mute.
    tap(page, "#btn-to-map")
    page.wait_for_function("__mdState().screen==='map'")
    tap(page, "#btn-trail-music")
    page.wait_for_selector("#sound-settings-panel:visible")
    tap(page, "#btn-sound-master")
    assert page.evaluate("__sfxState().enabled") is False
    count = page.evaluate("__sfxState().uiCueCount")
    tap(page, "#btn-sound-close")
    page.wait_for_timeout(300)
    assert page.evaluate("__sfxState().uiCueCount") == count
    boot(page, url, "?story=all&screen=calendar&month=2")
    tap(page, "#btn-next-month")
    page.wait_for_timeout(250)
    assert page.evaluate("__sfxState().contextState") == "not-created"
    assert not get_events(page)
    assert not errors, errors
    print(f"PASS {height}px: native touch, first cue, book/pickup, 4 staged bus events, Audi doors/belts, recording duck, persisted mute")
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=("chromium", "webkit"), action="append")
    parser.add_argument("--height", type=int, choices=(300, 390), action="append")
    args = parser.parse_args()
    local_webkit = Path(gettempdir()) / "dot-iphone13-playwright"
    if local_webkit.is_dir():
        os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(local_webkit))
    server = LocalServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            url = f"http://127.0.0.1:{server.server_port}/index.html"
            for engine in args.engine or ["chromium", "webkit"]:
                browser = (pw.chromium.launch(channel="chrome", headless=True) if engine == "chromium"
                           else pw.webkit.launch(headless=True))
                print(f"[{engine}]")
                for height in args.height or [390, 300]:
                    profile(browser, pw.devices["iPhone 13 landscape"], url, height)
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
