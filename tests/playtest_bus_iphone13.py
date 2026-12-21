"""Opt-in mobile regression for the source-art route 30 minibus."""
import base64
import os
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler


BLANK = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQAB"
    "pfZFQAAAAABJRU5ErkJggg=="
)
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"


def run_height(chrome, url, height, output=None):
    ctx = chrome.new_context(viewport={"width": 844, "height": height},
                             device_scale_factor=3, has_touch=True, is_mobile=True,
                             user_agent=IPHONE)
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    for folder in ("photos", "thumbs", "videos"):
        page.route(f"**/media/{folder}/**",
                   lambda r: r.fulfill(status=200, content_type="image/png", body=BLANK))
    page.goto(url + "?story=all&touch=1&screen=map", wait_until="networkidle")
    page.wait_for_function("__mdBootReady===true")
    assert page.evaluate("devicePixelRatio") == 3
    assert not page.evaluate("__mdState().iosInstallGate")
    sp = page.evaluate('TrailWorld.spots.find(s => s.interactKind==="bus30")')
    g = page.evaluate("s=>PixelSprites.getMarshrutka30Geometry(s.x,s.y,3,false)", sp)
    assert (sp["doorX"], sp["boardY"]) == (g["boardX"], g["boardY"])
    assert (g["doorW"], g["doorH"]) == (18, 60)
    page.evaluate("""() => {
        const original=TrailWorld.draw;
        window.__busFrames=[];
        TrailWorld.draw=function(ctx,cx,cy,vw,vh,t,o) {
          if(o.busBoard)window.__busFrames.push(o.busBoard);
          return original.call(this,ctx,cx,cy,vw,vh,t,o);
        };
    }""")
    page.evaluate("s=>__mdState().teleport(s.doorX,s.doorY+70)", sp)
    joy = page.locator("#touch-dpad").bounding_box()
    assert joy is not None
    x, y = joy["x"] + joy["width"]/2, joy["y"] + joy["height"]/2
    cdp = ctx.new_cdp_session(page)
    def touch(typ, *pts):
        cdp.send("Input.dispatchTouchEvent", {"type":typ, "touchPoints":[
            {"id": 1, "x": px, "y": py} for px, py in pts]})
    touch("touchStart", (x,y))
    touch("touchMove", (x,y-33))
    page.wait_for_function("y=>__mdState().py<y+18", arg=g["y1"])
    touch("touchEnd")
    assert g["y1"] + 3 < page.evaluate("__mdState().py") < g["y1"] + 19
    assert page.evaluate("__mdState().near") == sp["id"]
    button = page.locator("#btn-map-action")
    button.wait_for(state="visible")
    bx = button.bounding_box()
    assert bx and bx["width"] >= 44 and bx["height"] >= 44
    assert 0 <= bx["x"] and bx["x"]+bx["width"]<=844 and 0<=bx["y"] and bx["y"]+bx["height"]<=height
    page.wait_for_timeout(250)
    if output:
        page.screenshot(path=str(output / f"bus-approach-{height}.png"), scale="css")
    button.tap()
    page.wait_for_function("__busFrames.some(f=>f.doorOpen>.95&&!f.hasDasha&&!f.hasMisha)")
    if output:
        page.screenshot(path=str(output / f"bus-open-{height}.png"), scale="css")
    page.wait_for_function("__busFrames.some(f=>f.hasDasha&&f.hasMisha)")
    if output:
        page.screenshot(path=str(output / f"bus-seated-{height}.png"), scale="css")
    assert page.evaluate("""g=>__busFrames.some(f=>f.hasDasha&&f.hasMisha&&
      f.dasha.x===g.boardX&&f.dasha.y===g.boardY&&f.misha.x===g.boardX&&f.misha.y===g.boardY)""", g)
    page.wait_for_function("__mdState().px===580 && __mdState().py===1210")
    assert not errs, errs
    print(f"[844x{height}@3] Approached via touchscreen, visible CTA {bx['width']:.0f}x{bx['height']:.0f}, one tap boarded both at the original door and reached 580,1210.")
    ctx.close()


if __name__ == "__main__":
    save_to = os.environ.get("BUS_IPHONE13_SHOTS")
    folder = Path(save_to) if save_to else None
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
    s = ThreadingHTTPServer(("127.0.0.1",0), QuietHandler)
    threading.Thread(target=s.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            br=pw.chromium.launch(channel="chrome",headless=True)
            url=f"http://127.0.0.1:{s.server_port}/index.html"
            for h in (390,285):
                run_height(br,url,h,folder)
            br.close()
    finally:
        s.shutdown()
