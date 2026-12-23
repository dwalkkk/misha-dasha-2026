"""Street-door regression: enable local Playwright + Pillow, then run this file.
Only travel to the door uses a positioning fixture. Entry/continue are native taps.
Set PW_BROWSER=webkit to run against an installed Playwright WebKit as well.
"""
import os
import threading

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

DOORS = {
    "gym": "Проходи, сегодня тренировка в нашем «Астроне»!",
    "kb_shop": "Проходи, принцесса! Берём холодную газяву и хрумки",
    "coffee_shop": "Прошу! Сейчас согреемся вкусным рафом",
    "bakery_shop": "Ммм, какой аромат свежих булочек из двери!",
    "flower_shop": "Дамы вперёд - за самым красивым букетом!",
    "school": "Осторожно, не опоздать бы на урок к Королёвой",
    "dasha_house": "Пойдём провожу тебя во двор до подъезда №2",
}


def enter_from_street(page, base, room, mode):
    page.goto(base + "/index.html?story=reset&screen=map", wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady === true")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
    page.wait_for_function("!document.querySelector('#scene-transition').classList.contains('is-active')")
    page.wait_for_timeout(650)  # let the initial prologue transition release input
    door = page.evaluate("""room => {
        const d = TrailWorld.spots.find(s => s.kind === 'building' && s.landmark === room);
        __mdState().teleport(d.doorX,d.doorY); return d.id;
    }""", room)
    expected = page.evaluate("s => window.MDContent?.line(s) ?? s", DOORS[room])
    page.wait_for_function("id => __mdState().near === id", arg=door)
    page.locator("#btn-map-action").tap()
    page.wait_for_function("document.body.classList.contains('dialogue-seq-open') && !__mdState().interior")
    if mode == "reveal":
        page.locator("#rpg-dialogue").tap()
        assert page.locator("#rpg-text").text_content() == expected
        assert page.evaluate("__mdState().dialogueOpen() && !__mdState().interior")
        # No movement or transition should run through the phone rotation overlay.
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_function("document.querySelector('#app').inert")
        page.wait_for_timeout(5500)
        assert page.evaluate("__mdState().dialogueOpen() && !__mdState().interior")
        page.set_viewport_size({"width": 844, "height": 285})
        page.wait_for_function("!document.querySelector('#app').inert")
    page.wait_for_function("s => document.querySelector('#rpg-text').textContent === s", arg=expected)
    assert page.evaluate("__mdState().dialogueOpen() && !__mdState().interior")
    if mode == "auto":
        pos = page.evaluate("[__mdState().px,__mdState().py]")
        page.keyboard.down("ArrowRight")
        try:
            page.wait_for_timeout(3200)
            assert page.evaluate("__mdState().dialogueOpen() && !__mdState().interior")
            assert page.evaluate("[__mdState().px,__mdState().py]") == pos
        finally:
            page.keyboard.up("ArrowRight")
    elif mode == "skip":
        page.keyboard.press("Escape")
    else:
        page.locator("#rpg-dialogue").tap()
    page.wait_for_function("room => __mdState().interior === room", arg=room, timeout=30000)
    assert not page.evaluate("__mdState().dialogueOpen()")
    print(f"PASS {room} {mode}", flush=True)


def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            kind = os.environ.get("PW_BROWSER", "chromium")
            browser = getattr(pw, kind).launch(**({"channel": "chrome", "args": ["--mute-audio"]} if kind == "chromium" else {}))
            errors = []
            try:
                for height, rooms in ((390, DOORS), (285, ["gym"])):
                    profile = dict(pw.devices["iPhone 13 landscape"])
                    profile.pop("default_browser_type", None)
                    profile.update(viewport={"width": 844, "height": height}, screen={"width": 844, "height": height})
                    ctx = browser.new_context(**profile)
                    try:
                        ctx.add_init_script("Object.defineProperty(navigator,'standalone',{configurable:true,value:true})")
                        page = ctx.new_page()
                        page.on("pageerror", lambda e: errors.append(str(e)))
                        for room in rooms:
                            mode = "reveal" if height == 285 else "auto" if room == "gym" else "skip" if room == "school" else "tap"
                            enter_from_street(page, f"http://127.0.0.1:{server.server_port}", room, mode)
                    finally:
                        ctx.close()
            finally:
                browser.close()
            assert not errors, errors
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    run()
