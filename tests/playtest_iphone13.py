"""Player-facing iPhone 13 checks in Chromium and WebKit on Windows.

The device profile emulates viewport, touch and DPR; it is not iOS Safari.
Each run uses isolated profiles and a loopback server, never the owner's saves.
"""
import argparse
import os
import threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler

from playwright.sync_api import sync_playwright
from playtest_map import OUT_DIR, QuietHandler, ROOT, ThreadingHTTPServer


def box(page, selector):
    return page.locator(selector).evaluate(
        """el => { const r = el.getBoundingClientRect();
          return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]; }"""
    )


def bounds(page, selector, min_side=0):
    lo, top, hi, bottom, width, height = box(page, selector)
    assert min(lo, top) >= -1 and hi <= width + 1 and bottom <= height + 1, (
        selector, lo, top, hi, bottom, width, height
    )
    assert min(hi - lo, bottom - top) >= min_side, (selector, hi - lo, bottom - top)


def advance(page):
    for _ in range(12):
        if not page.evaluate("__mdState().dialogueOpen()"):
            return
        page.locator("#rpg-dialogue").tap()
        page.wait_for_timeout(70)
    assert not page.evaluate("__mdState().dialogueOpen()")


def check_gate(browser, phone, url, evidence, backend):
    with browser.new_context(**phone) as context:
        page = context.new_page()
        for width, height in ((844, 390), (844, 300), (390, 844)):
            page.set_viewport_size(dict(width=width, height=height))
            page.goto(url)
            page.wait_for_selector("#ios-install-gate:visible")
            bounds(page, ".ios-install-card")
            assert not page.locator("#app").is_visible()
            assert not page.locator("#rotate-overlay").is_visible()
        page.screenshot(path=evidence / (backend + "-pwa-install.png"), scale="css")


def check_journey(browser, phone, url, evidence, backend):
    errors, requests = [], []
    with browser.new_context(**phone) as context:
        context.add_init_script(
            "Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true})"
        )
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: requests.append((r.status, r.url)) if r.status >= 400 else None)
        page.goto(url)
        page.wait_for_function("window.__mdBootReady === true")
        assert page.evaluate("devicePixelRatio") == 3
        assert not page.locator("#ios-install-gate").is_visible()
        page.screenshot(path=evidence / (backend + "-title-844x390.png"), scale="css")
        bounds(page, "#btn-start", 44)
        for selector in ("#btn-title-wardrobe", "#btn-title-settings", "#btn-title-music"):
            bounds(page, selector, 44)
        page.locator("#btn-start").tap()
        page.wait_for_function("__mdState().dialogueOpen()")
        assert not page.locator("#touch-dpad").is_visible()

        # Rotate during the cutscene, then continue the same cutscene by touch.
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_selector("#rotate-overlay:visible")
        page.screenshot(path=evidence / (backend + "-rotate.png"), scale="css")
        assert page.evaluate("__mdState().dialogueOpen()")
        page.set_viewport_size({"width": 844, "height": 300})
        page.wait_for_selector("#rotate-overlay", state="hidden")
        bounds(page, "#rpg-dialogue", 44)
        page.wait_for_timeout(240)
        page.screenshot(path=evidence / (backend + "-prologue-844x300.png"), scale="css")
        advance(page)
        page.wait_for_function("JSON.parse(localStorage.md2026_story_v1).prologue")
        assert not page.evaluate("__mdState().diaryFound")
        page.locator("#btn-diary-toggle").tap()
        page.wait_for_function("__mdState().diaryMobileOpen")
        page.wait_for_selector("#diary-guide-note:visible", timeout=3500)
        bounds(page, "#diary-guide-note", 44)
        page.locator("#diary-guide-note").tap()
        page.wait_for_function("__mdState().diaryFound && __mdState().cinematicActive", timeout=14000)
        page.wait_for_function("""() => {
          const r = document.querySelector("#btn-cine-skip").getBoundingClientRect();
          const b = document.querySelector("#cine-bar-bot").getBoundingClientRect();
          return r.top >= b.top + 1 && r.bottom <= b.bottom - 1;
        }""")
        bounds(page, "#btn-cine-skip", 44)
        page.screenshot(path=evidence / (backend + "-skip-844x300.png"), scale="css")
        page.locator("#btn-cine-skip").tap()
        page.wait_for_function("!__mdState().cinematicActive && __mdState().dialogueOpen()")
        advance(page)
        assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).diaryFound")
        page.wait_for_selector("#btn-diary-toggle:visible")
        bounds(page, "#btn-diary-toggle", 40)
        page.locator("#btn-diary-toggle").tap()
        page.wait_for_function("__mdState().diaryMobileOpen")
        bounds(page, "#trail-chapters-panel")
        page.screenshot(path=evidence / (backend + "-diary-844x300.png"), scale="css")
        bounds(page, "#btn-diary-close", 44)
        page.locator("#btn-diary-close").tap()
        page.wait_for_function("!__mdState().diaryMobileOpen")
        page.reload()
        page.wait_for_function("window.__mdBootReady === true")
        assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).diaryFound")
        assert errors == [], errors
        assert requests == [], requests
    print(f"{backend}: native taps, install gate, portrait recovery, prologue, diary discovery and persistence PASS")



def check_story_smoke(browser, phone, url, backend):
    phone = {**phone, "viewport": {"width": 844, "height": 300}}
    with browser.new_context(**phone) as context:
        context.add_init_script(
            "Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true})"
        )
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url + "?story=all&screen=calendar&month=2")
        page.wait_for_function("window.__mdBootReady && __mdState().screen==='calendar'")
        first = page.locator("#cal-month-title").inner_text()
        page.locator("#btn-next-month").tap()
        assert page.locator("#cal-month-title").inner_text() != first
        page.locator("#btn-prev-month").tap()
        assert page.locator("#cal-month-title").inner_text() == first
        cell = page.locator(".cal-cell.has-memory").first
        cell.tap()
        page.wait_for_function("document.querySelector('#mem-img').naturalWidth>0")
        assert page.locator("#mem-img").evaluate("(e)=>getComputedStyle(e).objectFit") == "contain"
        bounds(page, "#mem-img")
        page.locator("#btn-mem-close").tap()
        page.goto(url + "?story=all&screen=finale")
        page.wait_for_function("window.__mdBootReady && __mdState().screen==='finale'")
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_selector("#heart-stage.is-cycling")
        assert page.locator("#heart-stage > .heart-card").count() == 59
        bounds(page, "#btn-replay-finale", 44)
        point = page.wait_for_function("() => {\n  const sources = new Set(LOVE_DATA.months.flatMap(m=>m.memories).filter(m=>m.type!=='video').map(m=>String(m.id)));\n  for (const card of document.querySelectorAll('#heart-stage > .heart-card')) {\n    if (!sources.has(card.dataset.memoryId) || !card.querySelector('img')?.naturalWidth) continue;\n    const r=card.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;\n    if(document.elementFromPoint(x,y)===card) return {x,y,id:card.dataset.memoryId,width:r.width};\n  }\n}").json_value()
        page.touchscreen.tap(point["x"],point["y"])
        page.emulate_media(reduced_motion="no-preference")
        page.wait_for_function("document.querySelector('#mem-img').naturalWidth>0")
        bounds(page, "#mem-img")
        page.locator("#btn-mem-close").tap()
        page.locator("#btn-open-finale-gallery").tap()
        gallery = page.locator(".finale-gallery-tile")
        assert len(set(gallery.evaluate_all("(tiles)=>tiles.map(t=>t.dataset.memoryId)"))) == 59
        gallery.first.tap()
        page.wait_for_selector("#memory-modal:visible")
        page.locator("#btn-mem-close").tap()
        page.locator("#btn-close-finale-gallery").tap()
        page.locator("#btn-open-letter").tap()
        page.locator("#btn-letter-epilogue").tap()
        page.wait_for_selector(".epilogue-overlay canvas:visible")
        for el in page.locator(".epilogue-overlay button[aria-pressed]").all():
            el.tap()
            assert el.get_attribute("aria-pressed") == "true"
        assert not errors, errors
    print(f"{backend}: native taps through calendar, real photo, final heart, 59 gallery entries and epilogue PASS")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("chromium", "webkit", "both"), default="both")
    parser.add_argument("--base-dir", type=Path, default=ROOT)
    parser.add_argument("--evidence", type=Path, default=Path(OUT_DIR) / "iphone13")
    args = parser.parse_args()
    args.evidence.mkdir(exist_ok=True, parents=True)
    local_browser_path = ROOT / ".test-browsers"
    if local_browser_path.exists():
        os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(local_browser_path))
    handler = QuietHandler if args.base_dir == ROOT else partial(SimpleHTTPRequestHandler, directory=args.base_dir)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        try:
            for name in ("chromium", "webkit") if args.browser == "both" else (args.browser,):
                phone = pw.devices["iPhone 13 landscape"].copy()
                phone.pop("default_browser_type", None)
                phone["viewport"] = {"width": 844, "height": 390}
                launcher = getattr(pw, name)
                with launcher.launch(**({"channel": "chrome"} if name == "chromium" else {})) as browser:
                    check_gate(browser, phone, url, args.evidence, name)
                    check_journey(browser, phone, url, args.evidence, name)
                    check_story_smoke(browser, phone, url, name)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

