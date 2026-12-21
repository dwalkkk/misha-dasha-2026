"""Local Chrome acceptance checks for the Dot polish copy (isolated storage)."""
import argparse
import os
import threading
from pathlib import Path
from tempfile import gettempdir

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

OUT = Path(os.environ.get("QA_OUT_DIR", str(Path(gettempdir()) / "md2026-dot-polish-qa")))


def attach_log(page, errors):
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)


def calm(page):
    for _ in range(8):
        s = page.evaluate("(() => {const s=__mdState(); return [s.cinematicActive,s.dialogueOpen()]})()")
        if not any(s):
            return
        page.keyboard.press("Escape")
        page.wait_for_timeout(120)
    assert not page.evaluate("__mdState().cinematicActive || __mdState().dialogueOpen()")


def player(page):
    return page.evaluate("[__mdState().px,__mdState().py]")


def take(page, name):
    page.screenshot(path=str(OUT / (name + ".png")))


def keyboard_and_audio(browser, url, errors):
    ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    page = ctx.new_page()
    attach_log(page, errors)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady")
    page.click("#btn-start")
    page.wait_for_function("__mdState().screen==='map'")
    page.wait_for_function("__sfxState().lastUiCue === 'confirm'", timeout=1500)
    assert page.evaluate("__sfxState().uiCueCount") >= 1
    assert page.evaluate("__sfxState().lastUiCue") == "confirm"
    calm(page)
    page.evaluate("__mdState().teleport(1160,750)")
    before = player(page)
    page.keyboard.down("ArrowDown")
    page.wait_for_timeout(510)
    page.keyboard.up("ArrowDown")
    assert player(page)[1] > before[1] + 30
    calm(page)
    page.evaluate("__mdState().teleport(577,568)")
    page.wait_for_timeout(160)
    assert page.evaluate("__mdState().near") == "b-school"
    page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().interior==='school'")
    take(page, "dot-play-key-e-school")
    calm(page)
    page.goto(url + "?story=all&screen=calendar", wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady && __mdState().screen==='calendar'")
    page.click("#btn-to-map")
    # Cold navigation creates a new context. The first click returns before decoding.
    page.wait_for_function("__sfxState().lastUiCue === 'back'", timeout=1500)
    page.wait_for_function("__mdState().screen==='map'")
    calm(page)
    page.click("#btn-trail-music")
    page.wait_for_selector("#sound-settings-panel:visible")
    page.wait_for_timeout(110)
    assert page.evaluate("__playUiCue('click')") is True
    assert page.evaluate("__playUiCue('click')") is False
    page.click("#btn-sound-master")
    assert page.get_attribute("#btn-sound-master", "aria-pressed") == "false"
    count = page.evaluate("__sfxState().uiCueCount")
    page.wait_for_timeout(120)
    assert page.evaluate("__playUiCue('confirm')") is False
    assert page.evaluate("__sfxState().uiCueCount") == count
    take(page, "dot-audio-mute")
    print("[dot] normal Start, key walking, E enters school, distinct UI cues, cue replay guard and master mute")
    ctx.close()


def july_bench(browser, url, errors):
    ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    page = ctx.new_page()
    attach_log(page, errors)
    page.goto(url + "?story=all&screen=map", wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady")
    page.evaluate("""() => {
      const story=JSON.parse(localStorage.md2026_story_v1);
      story.july=0; story.bag=[]; localStorage.md2026_story_v1=JSON.stringify(story);
    }""")
    page.goto(url + "?screen=map", wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady")
    calm(page)
    door = page.evaluate("(() => {const s=TrailWorld.spots.find(s=>s.landmark==='kb_shop'); return [s.doorX,s.doorY]})()")
    page.evaluate("([x,y])=>__mdState().teleport(x,y)",door)
    page.wait_for_function("__mdState().near==='b-kb'")
    page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().interior==='kb_shop'")
    calm(page)
    for x, y, near in [(162,178,"kb_fridge"),(463,318,"kb_snacks"),(738,274,"kb_cashier")]:
        page.evaluate("([x,y])=>__mdState().teleportInterior(x,y)",[x,y])
        page.wait_for_function("id=>__mdState().near===id",arg=near)
        page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().dialogueOpen()")
    take(page, "dot-july-cashier")
    page.keyboard.press("Escape")
    page.wait_for_function("JSON.parse(localStorage.md2026_story_v1).july===2")
    page.evaluate("__mdState().teleportInterior(450,404)")
    page.wait_for_function("__mdState().near==='kb_exit'")
    page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().interior===null")
    calm(page)
    x,y = page.evaluate("[TrailWorld.storyPoints.julyBench.x-67,TrailWorld.storyPoints.julyBench.y+18]")
    page.evaluate("([x,y])=>__mdState().teleport(x,y)", [x,y])
    page.wait_for_timeout(130)
    page.keyboard.down("ArrowRight")
    try:
        page.wait_for_function("__mdState().cinematicActive",timeout=3500)
    finally:
        page.keyboard.up("ArrowRight")
    assert "закат" in page.inner_text("#cine-caption").lower()
    assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).july") == 3
    take(page, "dot-july-bench")
    print(f"[dot] July bench: real proximity on foot from {(x,y)} activated the sunset and persisted stage 3")
    ctx.close()


def all_finale_items(browser, url, errors):
    ctx = browser.new_context(
        viewport={"width":667,"height":270}, has_touch=True, is_mobile=True, device_scale_factor=2
    )
    page = ctx.new_page()
    attach_log(page, errors)
    page.goto(url + "?story=all&touch=1&screen=finale",wait_until="domcontentloaded")
    page.wait_for_function("window.__mdBootReady && __mdState().screen==='finale'")
    page.tap("#btn-open-finale-gallery")
    cards=page.locator("#finale-gallery-grid .finale-gallery-tile")
    assert cards.count() == 59
    entries=page.evaluate("Object.fromEntries(LOVE_DATA.months.flatMap(m=>m.memories).map(m=>[String(m.id),{src:m.src,type:m.type}]))")
    seen=set()
    for i in range(59):
        card=cards.nth(i)
        mid=card.get_attribute("data-memory-id")
        assert mid in entries and mid not in seen
        seen.add(mid)
        card.tap()
        page.wait_for_selector("#memory-modal:visible")
        assert page.inner_text("#mem-counter").strip() == f"{i+1} / 59"
        media="#mem-video" if entries[mid]["type"]=="video" else "#mem-img"
        info=page.locator(media).evaluate("""e => {
          const r=e.getBoundingClientRect();
          return {src:e.getAttribute('src'), fit:getComputedStyle(e).objectFit,
            w:r.width,h:r.height, left:r.left,top:r.top,right:r.right,bottom:r.bottom,
            vw:innerWidth,vh:innerHeight};
        }""")
        assert info["src"].endswith(entries[mid]["src"]), (mid, info["src"], entries[mid])
        assert info["fit"]=="contain" and info["w"]>145 and info["h"]>138, (mid,info)
        assert info["left"]>=0 and info["top"]>=0 and info["right"]<=info["vw"]+1 and info["bottom"]<=info["vh"]+1, (mid,info)
        page.tap("#btn-mem-close")
        page.wait_for_selector("#finale-gallery-modal:visible")
    assert seen == set(entries)
    print("[dot] 667x270 touch: 59/59 tile IDs opened the correct original photo/video, with contained viewer inside the viewport")
    ctx.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-july",action="store_true")
    parser.add_argument("--skip-gallery",action="store_true")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1",0), QuietHandler)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    errors=[]
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(channel="chrome",headless=True)
            url=f"http://127.0.0.1:{srv.server_port}/"
            keyboard_and_audio(b,url,errors)
            if not args.skip_july:
                july_bench(b,url,errors)
            if not args.skip_gallery:
                all_finale_items(b,url,errors)
            b.close()
    finally:
        srv.shutdown()
        srv.server_close()
    assert not errors, errors


if __name__ == "__main__":
    main()
