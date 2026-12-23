"""Regression for the quiet bench and optional yard: isolated profile, Chrome touch.

Travel between test locations is positioned by the game's own test fixture.
The door, dialogue, sitting, combat, skipping and swinging use normal inputs.
Screenshots are local only. Set QA_OUT_DIR to choose a different directory.
"""
import os
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer


def check_bench(p,out,err):
    bench=p.evaluate("""()=>{let b=TrailWorld.spots.find(s=>s.interactKind==='bench'); __mdState().teleport(b.doorX,b.doorY); return b.id}""")
    p.wait_for_function('id=>__mdState().near===id',arg=bench);p.locator('#btn-map-action').tap();p.wait_for_function("__mdState().worldPose==='bench_sit'")
 
    assert p.locator('#action-label').text_content()=='Поговорить'
    assert not p.locator('#rpg-dialogue').is_visible()
    p.wait_for_timeout(2300)
    assert not p.locator('#screen-map').evaluate("e => e.classList.contains('bench-quiet')")
    p.wait_for_function("document.querySelector('#screen-map').classList.contains('bench-quiet')")
    p.wait_for_function("__mdState().camZoom>1.085")
    p.screenshot(path=str(out/'cozy-bench-after.png'))
    p.locator('#btn-map-action').tap()
    assert not p.locator('#screen-map').evaluate("e => e.classList.contains('bench-quiet')")
    assert p.evaluate("__mdState().worldPose==='bench_sit'")
    assert p.locator('#rpg-dialogue').is_visible()
    p.wait_for_timeout(1000);assert p.evaluate('__mdState().camZoom<1.035')
    p.wait_for_function("document.querySelector('#screen-map').classList.contains('bench-quiet')")
    x=p.evaluate('__mdState().px');p.keyboard.down('ArrowRight');p.wait_for_timeout(310);p.keyboard.up('ArrowRight')
    assert p.evaluate('__mdState().worldPose==null');assert not p.locator('#screen-map').evaluate("e=>e.classList.contains('bench-quiet')")
    assert abs(p.evaluate('__mdState().px')-x)>1
    p.emulate_media(reduced_motion='reduce')
    p.evaluate("""()=>{let b=TrailWorld.spots.find(s=>s.interactKind==='bench'); __mdState().teleport(b.doorX,b.doorY)}""")
    p.wait_for_function("id=>__mdState().near===id",arg=bench);p.locator('#btn-map-action').tap();p.wait_for_function("__mdState().worldPose==='bench_sit'")
    p.wait_for_function("document.querySelector('#screen-map').classList.contains('bench-quiet')")
    p.wait_for_timeout(600);assert p.evaluate('__mdState().camZoom===1')
    p.set_viewport_size({'width':390,'height':844});p.wait_for_function("document.querySelector('#app').inert")
    p.set_viewport_size({'width':844,'height':390});p.wait_for_function("!document.querySelector('#app').inert")
    assert not p.locator('#screen-map').evaluate("e=>e.classList.contains('bench-quiet')")
    assert not err;print('PASS bench: restful zoom, optional dialogue, movement, reduced motion, rotation; JS errors',err,flush=True)


def check_yard(p,out,err):
    p.wait_for_timeout(800)
    p.evaluate("""()=>{const d=TrailWorld.spots.find(s=>s.landmark==='dasha_house' && s.kind==='building'); __mdState().teleport(d.doorX,d.doorY)}""")
    p.wait_for_function("__mdState().near && TrailWorld.spots.find(s=>s.id===__mdState().near)?.landmark==='dasha_house'")
    p.locator('#btn-map-action').tap();p.wait_for_function("__mdState().dialogueOpen()")
    for i in range(2):
        if p.evaluate('__mdState().dialogueOpen()'):p.locator('#rpg-dialogue').tap()
    p.wait_for_function("__mdState().interior==='dasha_house'");p.wait_for_timeout(300)
    assert not p.evaluate('!!window.__yardQuest');assert not p.locator('#btn-yard-leave').is_visible()
    p.evaluate('__mdState().teleportInterior(540,372)');p.wait_for_timeout(500); assert not p.evaluate("!!window.__yardQuest")
    p.evaluate('__mdState().teleportInterior(730,362)');p.wait_for_function("__mdState().near==='yard_challenge'");assert not p.evaluate("!!window.__yardQuest")
    p.locator('#btn-map-action').tap();p.wait_for_function("window.__yardQuest?.stage==='fight'")
    leave=p.locator('#btn-yard-leave');bb=leave.bounding_box();assert bb['height']>=44
    p.locator('#school-scenario-hud').screenshot(path=str(out/'cozy-yard-choice.png'))
    leave.tap();p.wait_for_function("!window.__yardQuest");p.wait_for_timeout(200)
    assert not p.evaluate('window.__yardGopniksDefeated') and not p.evaluate("__mdState().near==='yard_challenge'")
    p.evaluate('__mdState().teleportInterior(182,346)');p.wait_for_function("__mdState().near==='yard_swing'");p.locator('#btn-map-action').tap()
    p.wait_for_function("window.__swingActive===true");p.wait_for_timeout(1000)
    p.screenshot(clip={'x':170,'y':132,'width':435,'height':142},path=str(out/'cozy-yard-swing.png'))
    p.keyboard.down('ArrowDown');p.wait_for_timeout(330);p.keyboard.up('ArrowDown');p.wait_for_function("!window.__swingActive")
    p.evaluate('__mdState().teleportInterior(730,362)');p.wait_for_function("__mdState().near==='yard_challenge'");p.locator('#btn-map-action').tap();p.wait_for_function("!!window.__yardQuest");p.keyboard.press('Escape');p.wait_for_function("!window.__yardQuest")
    p.evaluate('__mdState().teleportInterior(463,229)');p.wait_for_function("__mdState().near==='dasha_door'");p.locator('#btn-map-action').tap();p.wait_for_function("__mdState().interior==='podiezd'")
    assert not p.evaluate('window.__yardGopniksDefeated')
    print('PASS 844x390 trusted touch: peaceful door entry, no proximity trigger, opt-in action, skip touch+Escape, no false victory, play swing and enter stairs. Button',bb,'errors',err,flush=True)
    assert not err


def run():
    out=Path(os.environ.get("QA_OUT_DIR",tempfile.gettempdir()))
    out.mkdir(exist_ok=True,parents=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),QuietHandler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",args=["--mute-audio"])
            try:
                for check in (check_bench,check_yard):
                    profile=dict(pw.devices["iPhone 13 landscape"]);profile.pop("default_browser_type",None)
                    profile.update(viewport={"width":844,"height":390},screen={"width":844,"height":390})
                    ctx=browser.new_context(**profile)
                    ctx.add_init_script("""Object.defineProperty(navigator,'standalone',{get:()=>true}); if(!localStorage.getItem('md2026_story_v1')) localStorage.setItem('md2026_story_v1',JSON.stringify({prologue:true,diaryFound:true,seenIntro:['dasha_house']}));""")
                    page=ctx.new_page();errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
                    page.goto(f"http://127.0.0.1:{server.server_port}/?screen=map",wait_until="domcontentloaded")
                    page.wait_for_function("window.__mdBootReady===true")
                    check(page,out,errors)
                    ctx.close()
            finally:
                browser.close()
    finally:
        server.shutdown();server.server_close()


if __name__=="__main__":
    run()
