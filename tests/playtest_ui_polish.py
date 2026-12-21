"""Interaction regressions for the polished map HUD and modal menus.

Run: python tests/playtest_ui_polish.py
"""
import threading

from playwright.sync_api import sync_playwright

from playtest_map import QuietHandler, ThreadingHTTPServer


def pos(page):
    return page.evaluate("[__mdState().px, __mdState().py]")


def focus(page):
    return page.evaluate("document.activeElement?.id || ''")


def in_scope(page, selector):
    return page.locator(selector).evaluate("(e) => e.contains(document.activeElement)")


def inert(page, selector):
    return page.locator(selector).evaluate("(e) => Boolean(e.closest('[inert]'))")


def tap_target(page, selector, min_side):
    box = page.locator(selector).first.bounding_box()
    assert box, selector
    assert min(box["width"], box["height"]) >= min_side, (selector, box)


def map_boot(page, url, touch=False):
    page.goto(f"{url}?story=reset&screen=map" + ("&touch=1" if touch else ""))
    page.wait_for_function("window.__mdBootReady === true && __mdState().screen === 'map'")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
        page.wait_for_function("!__mdState().dialogueOpen()")
    page.wait_for_timeout(160)


def verify_drawer(page, width, height, touch):
    target = "#btn-diary-toggle"
    for selector in (target, "#btn-trail-settings", "#btn-trail-prev", "#btn-trail-next"):
        tap_target(page, selector, 40)
    assert page.locator("#touch-dpad").is_visible() == touch, "Desktop resize must not show a touch pad"
    page.locator(target).focus()
    page.keyboard.press("Enter")
    page.wait_for_function("__mdState().diaryMobileOpen")
    assert page.locator("#diary-pause-note").is_visible()
    assert not page.locator("#touch-dpad").is_visible() and not page.locator("#quest-pill").is_visible()
    assert inert(page, "#map-canvas") and focus(page) == "btn-diary-close"
    tap_target(page, ".trail-q-btn", 40)
    before = pos(page)
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(200)
    page.keyboard.up("ArrowRight")
    assert pos(page) == before, "The game must stay still in a reading drawer"
    page.keyboard.press("Shift+Tab")
    assert in_scope(page, "#diary-panel-body")
    if touch and height == 270:
        area = page.locator("#trail-quests-list")
        area.evaluate("(e) => e.scrollTop = 0")
        r = area.bounding_box()
        x, y = round(r["x"] + 20), round(r["y"] + r["height"] - 10)
        touch_device = page.context.new_cdp_session(page)
        touch_device.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 7):
            touch_device.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + 3, "y": y - 10 * i}]})
            page.wait_for_timeout(15)
        touch_device.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_function("document.querySelector('#trail-quests-list').scrollTop > 0")
        # A tap during inertial scrolling intentionally stops the list rather
        # than activating a row. Wait for the real touch gesture to settle.
        assert area.evaluate("""async (list) => {
            const limit = performance.now() + 2500;
            let position = list.scrollTop, changed = performance.now();
            while (performance.now() < limit) {
                await new Promise(requestAnimationFrame);
                if (list.scrollTop !== position) {
                    changed = performance.now();
                    position = list.scrollTop;
                } else if (performance.now() - changed >= 160) return true;
            }
            return false;
        }"""), "Diary touch scroll did not settle"
        page.locator(".trail-q-btn").last.tap()
    elif touch:
        page.touchscreen.tap(15, height - 12)
    else:
        page.mouse.click(15, height - 12)  # Reading backdrop, not the inert game canvas.
    page.wait_for_function("!__mdState().diaryMobileOpen", timeout=3500)
    assert not inert(page, "#map-canvas")
    assert focus(page) == "btn-diary-toggle"
    assert page.locator("#touch-dpad").is_visible() == touch


def verify_menus(page):
    page.locator("#btn-trail-settings").focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#game-settings-modal:visible")
    assert inert(page, "#screen-map") and focus(page) == "btn-gset-close"
    tap_target(page, "#btn-gset-close", 40)
    assert page.locator(".gset-body").evaluate("(e) => e.scrollHeight - e.clientHeight") <= 2
    assert page.locator("#rng-gset-steps").count() == 0
    assert page.locator("#btn-dasha-pants").count() == 0
    page.locator("#btn-gset-open-sound").click()
    rng = page.locator("#rng-sound-steps")
    rng.wait_for(state="visible")
    page.wait_for_function("document.activeElement.id === 'btn-sound-close'")
    assert not inert(page, "#sound-settings-panel")
    tap_target(page, "#btn-sound-close", 40)
    rng.focus()
    old, where = int(rng.input_value()), pos(page)
    page.keyboard.press("ArrowLeft")
    assert int(rng.input_value()) == old - 1
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(100)
    assert int(rng.input_value()) == old and pos(page) == where
    page.keyboard.press("Escape")
    assert not rng.is_visible() and focus(page) == "btn-trail-settings"

    page.keyboard.press("Enter")
    page.wait_for_selector("#game-settings-modal:visible")
    page.locator("#btn-gset-open-wardrobe").click()
    page.wait_for_selector("#wardrobe-modal:visible")
    assert inert(page, "#screen-map") and focus(page) == "btn-wardrobe-close"
    tap_target(page, "#btn-wardrobe-close", 40)
    tap_target(page, ".wd-item-card", 36)
    pick = page.locator(".wd-item-card").last
    item = pick.get_attribute("data-wardrobe-item")
    pick.focus()
    page.keyboard.press("Enter")
    assert page.evaluate("document.activeElement.dataset.wardrobeItem") == item
    assert pick.get_attribute("aria-pressed") == "true"
    page.keyboard.press("Escape")
    assert focus(page) == "btn-trail-settings" and not inert(page, "#screen-map")

    assert not page.locator("#btn-cine-skip").is_visible()
    for _ in range(10):
        page.keyboard.press("Tab")
        assert focus(page) != "btn-cine-skip"


def verify_nested_dialog(page, base):
    page.goto(f"{base}?story=all&screen=finale&touch=1")
    page.wait_for_function("window.__mdBootReady === true")
    trigger = page.locator("#btn-open-finale-gallery")
    trigger.focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#finale-gallery-modal:visible")
    assert inert(page, "#screen-finale") and in_scope(page, "#finale-gallery-modal")
    tile = page.locator(".finale-gallery-tile").first
    tile.focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#memory-modal:visible")
    assert inert(page, "#finale-gallery-modal") and in_scope(page, "#memory-modal")
    for _ in range(6):
        page.keyboard.press("Tab")
        assert in_scope(page, "#memory-modal")
    page.keyboard.press("Escape")
    assert not inert(page, "#finale-gallery-modal")
    assert in_scope(page, "#finale-gallery-grid")
    page.keyboard.press("Escape")
    assert not inert(page, "#screen-finale") and focus(page) == "btn-open-finale-gallery"


def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/index.html"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            sizes = [(667, 270, True), (844, 285, True), (844, 390, True), (824, 410, False)]
            for width, height, touch in sizes:
                page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
                errors = []
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                map_boot(page, url, touch)
                print(f"Checking {width}×{height} {'touch' if touch else 'desktop'}", flush=True)
                verify_drawer(page, width, height, touch)
                verify_menus(page)
                if width == 667:
                    verify_nested_dialog(page, url)
                if not touch:
                    page.locator("#btn-diary-toggle").click()
                    page.set_viewport_size({"width": 1400, "height": 800})
                    page.wait_for_function("!__mdState().diaryMobileOpen")
                    assert not inert(page, "#map-canvas") and focus(page) == "tab-btn-quests"
                assert not errors, errors
                print(f"{width}×{height} {'touch' if touch else 'desktop'}: HUD, drawer and menus passed")
                page.close()
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            map_boot(page, url)
            verify_menus(page)
            print("1920×1080 desktop: menus and focus passed")
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    run()
