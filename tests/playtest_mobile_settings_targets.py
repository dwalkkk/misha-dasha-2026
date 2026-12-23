"""Touch settings regression. Only non-personal, synthetic map screenshots are optional."""
import argparse
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

T = "#game-settings-modal"


def check(browser, engine, phone, url, height, output=None):
    ctx = browser.new_context(**{**phone, "viewport": {"width": 844, "height": height}})
    try:
        ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if engine == "chromium":
            ctx.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {
                "insets": {"left": 47, "right": 47, "bottom": 21, "top": 0}})
        page.goto(url + "?story=all&touch=1&screen=map", wait_until="domcontentloaded")
        page.wait_for_function("window.__mdBootReady === true && __mdState().screen === 'map'")
        page.locator("#btn-trail-settings").tap()
        modal = page.locator(T)
        modal.wait_for(state="visible")
        page.evaluate("document.fonts.ready")
        buttons = modal.locator("button:visible")
        assert buttons.count() == 13, buttons.count()
        for b in buttons.all():
            box = b.bounding_box()
            assert box and min(box["width"], box["height"]) >= 44, (engine, height, b.get_attribute("id"), box)
        rect = modal.locator(".gset-body").evaluate("""e => [e.scrollWidth-e.clientWidth,
          e.scrollHeight-e.clientHeight, getComputedStyle(e).touchAction]""")
        assert rect[0] <= 1 and rect[2] == "pan-y", rect
        card = modal.locator(".gset-card").bounding_box()
        bottom = height - (21 if engine == "chromium" else 0)
        assert card and card["y"] >= 0 and card["y"] + card["height"] <= bottom + 1, (engine, height, card)
        if output and engine == "chromium" and height == 285:
            page.screenshot(path=str(output), scale="css")
        for key in ["names", "hints", "zoom"]:
            label = page.locator("#gset-label-"+key).inner_text()
            b = modal.get_by_role("button", name=label, exact=True)
            before = b.get_attribute("aria-pressed")
            b.tap()
            assert b.get_attribute("aria-pressed") == str(before != "true").lower()
        for key in ["weather", "joySize"]:
            group = modal.get_by_role("group", name=page.locator("#gset-label-"+key).inner_text(), exact=True)
            choices = group.get_by_role("button").all()
            assert len(choices) == 3
            for b in choices:
                b.tap()
                assert b.get_attribute("aria-pressed") == "true"
                assert group.locator('[aria-pressed="true"]').count() == 1
        page.locator("#btn-gset-open-sound").tap()
        page.locator("#sound-settings-panel").wait_for(state="visible")
        page.locator("#btn-sound-close").tap()
        if not modal.is_visible():
            page.locator("#btn-trail-settings").tap()
        page.locator("#btn-gset-close").tap()
        assert not modal.is_visible() and not errors, errors
        print(f"{engine} 844x{height}@3: 13 full touch targets, 5 named controls/groups, real taps, body overflow {rect[:2]}", flush=True)
    finally:
        ctx.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--capture", type=Path)
    opt = cli.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        phone = dict(pw.devices["iPhone 13 landscape"])
        phone.pop("default_browser_type", None)
        url = f"http://127.0.0.1:{server.server_port}/index.html"
        try:
            for name in ["chromium", "webkit"]:
                with getattr(pw, name).launch(**({"channel": "chrome"} if name == "chromium" else {})) as browser:
                    for h in [390, 285]:
                        check(browser, name, phone, url, h, opt.capture)
        finally:
            server.shutdown()
