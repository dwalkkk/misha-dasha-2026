"""Reset, interrupted input, compact menus and calendar navigation in isolated profiles."""
import os
import socket
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(browser, url):
    page = browser.new_page(viewport={"width": 844, "height": 285}, has_touch=True, is_mobile=True)
    page.set_default_timeout(9000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    left, bottom = (47, 21) if browser.browser_type.name == 'chromium' else (0, 0)
    if left:
        page.context.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {
            "insets": {"left": 47, "right": 47, "bottom": 21, "top": 0}
        })

    def visit(query):
        page.goto(url + query, wait_until="domcontentloaded")
        page.wait_for_function("window.__mdBootReady === true")

    def check_targets(selector):
        boxes = page.locator(selector).evaluate_all("""buttons => buttons.map(button => {
            const r = button.getBoundingClientRect();
            return [button.id, r.x, r.y, r.width, r.height,
                button.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2))];
        })""")
        assert boxes
        for box in boxes:
            name, x, y, w, h, hit = box
            assert hit and min(w, h) >= 44 and y >= 0 and y+h <= 285-bottom and x >= left and x+w <= 844-left, box

    visit("?story=all&interior=coffee_shop&touch=1")
    page.wait_for_function("__mdState().interior === 'coffee_shop'")
    page.evaluate("""() => {
        localStorage.md2026_month_v1='9';
        localStorage.md2026_garden_v1='{"day":5}';
    }""")
    page.locator("#btn-map-settings").tap()
    for _ in range(2):
        page.locator("#btn-gset-reset-prog").tap()
    page.wait_for_function("__mdState().screen==='title'")
    assert page.evaluate("""() => !localStorage.md2026_month_v1 &&
        JSON.parse(localStorage.md2026_garden_v1).day===5 &&
        !JSON.parse(localStorage.md2026_story_v1).prologue &&
        !JSON.parse(localStorage.md2026_trail_v1).opened.length""")
    page.locator("#btn-start").tap()
    page.wait_for_function("__mdState().dialogueOpen() && !__mdState().interior")
    page.keyboard.press("Escape")
    page.locator("#minimap-wrap").wait_for()
    assert not page.locator(".map-hud-top").is_visible()
    page.locator("#btn-trail-wardrobe").tap()
    check_targets("#wardrobe-modal button:visible")
    page.locator("#btn-wardrobe-done").tap()

    # A released key can go to another app. A new press must remain usable.
    page.evaluate("""() => {
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
        window.dispatchEvent(new Event('blur'));
        __mdState().startTestDialogue();
    }""")
    for _ in range(4):
        page.keyboard.press("Space")
    assert not page.evaluate("__mdState().dialogueOpen()")
    page.evaluate("__mdState().boardCarInstant(2760,1845,0)")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("__mdState().carSpeed > 85")
    page.locator("#btn-trail-settings").tap()
    page.keyboard.up("ArrowRight")
    position = "[__mdState().px, __mdState().py, __mdState().carSpeed]"
    frozen = page.evaluate(position)
    page.wait_for_timeout(450)
    assert page.evaluate(position) == frozen
    page.keyboard.press("Escape")
    page.wait_for_function("x=>__mdState().px!==x", arg=frozen[0])

    visit("?screen=calendar&month=2&mem=mar-24-c")
    page.locator("#mem-video").wait_for()
    check_targets("#memory-modal button:visible")
    page.keyboard.press("Escape")
    assert page.evaluate("__mdState().calWalker().day===24")
    assert page.locator(".cal-cell.is-cursor").evaluate("""e => {
        const grid=document.querySelector('#cal-grid-wrap').getBoundingClientRect();
        const cell=e.getBoundingClientRect();
        return cell.top>=grid.top-1 && cell.bottom<=grid.bottom+1;
    }""")
    page.locator('.cal-cell[data-day="24"]').focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.activeElement.dataset.day==='25'")
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.activeElement.dataset.day==='26'")
    page.keyboard.press("Enter")
    page.wait_for_function("JSON.parse(localStorage.md2026_viewed_v1||'[]').includes('mar-26')")
    page.keyboard.press("Escape")
    page.wait_for_function("document.activeElement.dataset.day==='26'")

    page.wait_for_function("document.querySelector('#voice-audio').duration > 1")
    wave = page.locator("#voice-wave")
    wave.focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.querySelector('#voice-audio').currentTime > .8")
    page.keyboard.press("Home")
    assert wave.get_attribute("aria-valuenow") == "0"
    assert page.evaluate("__mdState().calWalker().day===26 && !__mdState().calWalker().walking")

    # Browser privacy/quota failures should warn once and leave the session playable.
    page.add_init_script("""Storage.prototype.setItem = () => { throw new DOMException('Full','QuotaExceededError'); };""")
    visit("?story=reset&screen=map")
    page.locator("#save-warning").wait_for()
    page.keyboard.press("Escape")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("x=>__mdState().px>x+10", arg=page.evaluate("__mdState().px"))
    page.keyboard.up("ArrowRight")
    assert not errors, errors
    print(browser.browser_type.name, "reset, menu pause, compact controls, focus and quota passed")


if __name__ == "__main__":
    # The shipped server supports byte ranges. SimpleHTTPRequestHandler leaves
    # the audio element with an empty seekable range even after a full download.
    subprocess.run(["cargo", "build", "--manifest-path", "tools/Cargo.toml",
                    "--locked", "--offline", "--bin", "md-game"], cwd=ROOT, check=True)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    launcher = ROOT / "tools" / "target" / "debug" / ("md-game.exe" if os.name == "nt" else "md-game")
    with subprocess.Popen([launcher, "--no-browser", "--port", str(port)], cwd=ROOT,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                          stdout=subprocess.PIPE) as server:
        try:
            assert b"Local game:" in server.stdout.readline()
            with sync_playwright() as pw:
                for engine in (pw.chromium, pw.webkit):
                    with engine.launch() as browser:
                        run(browser, f"http://127.0.0.1:{port}/index.html")
        finally:
            server.terminate()
