"""Touch and lifecycle regression for iPhone 13-sized landscape viewports.

Chromium uses real DevTools touch events and an explicit safe-area override.
WebKit Playwright, when installed, adds mobile engine smoke tests without
claiming a real iPhone. Browser hosts are loopback-only.
"""
import math
import os
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

from playtest_map import QuietHandler, ThreadingHTTPServer


def ready_map(page, url, force_touch=True):
    page.goto(f"{url}?screen=map&story=all" + ("&touch=1" if force_touch else ""))
    page.wait_for_function("window.__mdBootReady === true && __mdState().screen === 'map'")
    page.locator("#touch-dpad").wait_for(state="visible")


def snapshot(page, name, evidence):
    if evidence:
        page.screenshot(path=evidence / f"interface-{name}.png", scale="css")


def center(page, selector):
    box = page.locator(selector).bounding_box()
    assert box, selector
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def assert_safe(page, controls, width, height, insets):
    l, r, b = insets
    for control in controls:
        box = page.locator(control).bounding_box()
        if box:
            assert box["x"] >= l, (control, box)
            assert box["x"] + box["width"] <= width - r, (control, box)
            assert box["y"] + box["height"] <= height - b + 1, (control, box)
    assert page.evaluate("window.devicePixelRatio === 3")


def run_chromium(browser, url, size, evidence, device):
    width, height = size
    ctx = browser.new_context(**{**device, "viewport": {"width": width, "height": height}})
    ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true })")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    cdp = ctx.new_cdp_session(page)
    cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": 0, "left": 47, "right": 47, "bottom": 21}})
    ready_map(page, url)

    # Read actual computed safe inset values independently of absolute controls.
    assert page.evaluate("""() => {
        const p = document.createElement('div');
        p.style.padding = 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
        document.body.appendChild(p);
        const c = getComputedStyle(p), result = [c.paddingLeft, c.paddingRight, c.paddingBottom];
        p.remove(); return result.join(',') === '47px,47px,21px';
    }""")
    controls = ["#btn-diary-toggle", "#trail-top-right", "#minimap-wrap", "#trail-bottom-nav", "#touch-dpad", "#btn-map-action", "#btn-car-drift"]
    assert_safe(page, controls, width, height, (47, 47, 21))
    snapshot(page, f"{height}-walking", evidence)

    def touch(typ, *pts):
        cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [
            {"id": i, "x": px, "y": py} for i, px, py in pts
        ]})

    # The different knob dimensions remain centered, then small nudges are
    # actually slower than a full thumb tilt through the same clear stretch.
    for scale in ("small", "large", "medium"):
        page.locator("#btn-trail-settings").tap()
        page.locator(f'[data-gset-group="joySize"] [data-gset-val="{scale}"]').tap()
        page.locator("#btn-gset-close").tap()
        v1, v2 = center(page, "#touch-dpad"), center(page, "#mc-joy-knob")
        assert math.dist(v1, v2) <= 1, (scale, v1, v2)
    x, y = center(page, "#touch-dpad")

    def walk(dx):
        page.evaluate("__mdState().teleport(1160,640)")
        touch("touchStart", (1, x, y))
        touch("touchMove", (1, x + dx, y))
        page.wait_for_timeout(250)
        touch("touchEnd")
        return page.evaluate("__mdState().px-1160")

    partial, full = walk(14), walk(39)
    assert 4 < partial < full * .8 and full > 35, (partial, full)
    assert not page.locator("#touch-dpad").evaluate("(e) => e.classList.contains('is-active')")

    # Native tap to enter a door. The test only seeds the outside location.
    coffee_id = page.evaluate("""() => {
        const b = TrailWorld.spots.find(s => s.landmark === 'coffee_shop');
        __mdState().teleport(b.doorX,b.doorY);
        return b.id;
    }""")
    page.wait_for_function("(id) => __mdState().near === id", arg=coffee_id, timeout=4500)
    action_name = page.locator("#action-label").inner_text()
    assert page.get_by_role("button", name=action_name, exact=True).count() >= 1
    page.locator("#btn-map-action").tap()
    page.wait_for_function("__mdState().interior === 'coffee_shop'")
    page.locator("#btn-map-home").tap()
    page.wait_for_function("__mdState().interior === null")

    # Seed a clear road; actual steering and drift use two live fingers.
    page.evaluate("__mdState().boardCarInstant(2720,1845,0)")
    page.locator("#btn-car-drift").wait_for(state="visible")
    assert_safe(page, controls, width, height, (47, 47, 21))
    x, y = center(page, "#touch-dpad")
    bx, by = center(page, "#btn-car-drift")
    touch("touchStart", (1, x, y))
    touch("touchMove", (1, x + 40, y))
    page.wait_for_function("__mdState().carSpeed > 85", timeout=2500)
    touch("touchStart", (1, x + 40, y), (2, bx, by))
    touch("touchMove", (1, x + 8, y + 37), (2, bx, by))
    page.wait_for_timeout(160)
    assert page.evaluate("__mdState().drifting && __mdState().driftAmount > 0.1")
    snapshot(page, f"{height}-driving", evidence)

    page.set_viewport_size({"width": 390, "height": 844})
    page.locator("#rotate-overlay").wait_for(state="visible")
    page.wait_for_function("document.querySelector('#app').inert")
    frozen = page.evaluate("[__mdState().px, __mdState().py, __mdState().carSpeed]")
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(280)
    page.keyboard.up("ArrowRight")
    assert page.evaluate("[__mdState().px, __mdState().py, __mdState().carSpeed]") == frozen
    assert frozen[2] == 0
    assert not page.locator("#touch-dpad").evaluate("(e) => e.classList.contains('is-active')")
    assert not page.locator("#btn-car-drift").evaluate("(e) => e.classList.contains('is-drifting')")
    snapshot(page, f"{height}-portrait-pause", evidence)
    touch("touchEnd")

    resume_height = 300 if height == 390 else 390
    page.set_viewport_size({"width": width, "height": resume_height})
    page.locator("#rotate-overlay").wait_for(state="hidden")
    page.wait_for_function("!document.querySelector('#app').inert")
    assert page.evaluate("__mdState().driving && __mdState().carSpeed === 0")
    x, y = center(page, "#touch-dpad")
    touch("touchStart", (3, x, y))
    touch("touchMove", (3, x + 40, y))
    page.wait_for_function("__mdState().carSpeed > 40", timeout=2500)
    touch("touchEnd")
    assert not errors, errors
    print(f"Chromium {width}×{height}@3: safe areas, precision touch, door tap, drift, portrait pause and {resume_height}px recovery passed")
    ctx.close()


def run_webkit(playwright, url, device):
    if not Path(playwright.webkit.executable_path).exists():
        print("WebKit binary not installed; skipped")
        return
    browser = playwright.webkit.launch()
    ctx = browser.new_context(**device)
    ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true })")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_viewport_size({"width": 844, "height": 390})
    ready_map(page, url, force_touch=False)
    page.locator("#btn-diary-toggle").tap()
    assert page.locator("#diary-pause-note").is_visible()
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("document.querySelector('#app').inert")
    page.set_viewport_size({"width": 844, "height": 300})
    page.wait_for_function("!document.querySelector('#app').inert && __mdState().diaryMobileOpen")
    page.locator("#btn-diary-close").tap()
    page.locator("#btn-trail-music").tap()
    assert page.locator("#sound-settings-panel").is_visible()
    page.locator("#btn-sound-close").tap()
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("document.querySelector('#app').inert")
    page.set_viewport_size({"width": 844, "height": 300})
    page.wait_for_function("!document.querySelector('#app').inert")
    assert page.locator("#touch-dpad").is_visible()
    assert not errors, errors
    print("WebKit iPhone profile: diary tap, audio tap, portrait pause and compact return passed")
    browser.close()


def run():
    output = os.getenv("MD2026_IPHONE13_EVIDENCE")
    evidence = Path(output) if output else None
    if evidence:
        evidence.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/index.html"
        device = dict(pw.devices["iPhone 13 landscape"])
        device.pop("default_browser_type", None)
        try:
            with pw.chromium.launch(channel="chrome") as browser:
                for size in [(844, 390), (844, 300)]:
                    run_chromium(browser, url, size, evidence, device)
            run_webkit(pw, url, device)
        finally:
            server.shutdown()


if __name__ == "__main__":
    run()
