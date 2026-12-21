"""Vehicle/stop visual regressions tested in the real running map."""
import math
import threading

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer


def new_map(br, url, errors):
    page = br.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "?story=reset&screen=map", wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady === true")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
    return page


def test_bus(br, url, errors):
    page = new_map(br, url, errors)
    sp = page.evaluate('TrailWorld.spots.find(s => s.interactKind === "bus30")')
    g = page.evaluate("s => PixelSprites.getMarshrutka30Geometry(s.x, s.y, 3, false)", sp)
    assert (sp["doorX"], sp["boardY"]) == (g["boardX"], g["boardY"])
    assert (g["doorW"], g["doorH"]) == (18, 60)
    assert page.evaluate('s=>TrailWorld.roadTypeAt(s.doorX,s.doorY)==="blvd"', sp)
    assert page.evaluate("""g => TrailWorld.getObstacles().some(o =>
        o.kind === 'bus30' && o.x0 === g.x0 && o.y0 === g.y0 && o.x1 === g.x1 && o.y1 === g.y1)""", g)
    page.evaluate("""() => {
        const draw = TrailWorld.draw;
        window.__qaBoardFrames = [];
        TrailWorld.draw = function(ctx,x,y,w,h,t,o) {
            if (o.busBoard) window.__qaBoardFrames.push(o.busBoard);
            return draw.call(this,ctx,x,y,w,h,t,o);
        };
    }""")
    page.evaluate("s => __mdState().teleport(s.doorX,s.doorY+62)", sp)
    page.keyboard.down("ArrowUp")
    page.wait_for_timeout(580)
    page.keyboard.up("ArrowUp")
    assert g["y1"] + 4 <= page.evaluate("__mdState().py") <= g["y1"] + 20
    assert page.evaluate("__mdState().near") == sp["id"]
    page.keyboard.press("e")
    page.wait_for_function("__qaBoardFrames.some(f => f.doorOpen > .95 && !f.hasDasha && !f.hasMisha)")
    page.wait_for_function("__qaBoardFrames.some(f => f.hasDasha && !f.hasMisha)")
    page.wait_for_function("__qaBoardFrames.some(f => f.hasDasha && f.hasMisha)")
    assert page.evaluate("""g => __qaBoardFrames.some(f => f.hasDasha &&
      Math.abs(f.dasha.x-g.boardX)<.01 && Math.abs(f.dasha.y-g.boardY)<.01)""", g)
    page.wait_for_function("__mdState().px===580 && __mdState().py===1210")
    page.wait_for_timeout(350)
    page.keyboard.down("ArrowDown")
    page.wait_for_timeout(160)
    page.keyboard.up("ArrowDown")
    assert page.evaluate("__mdState().py") > 1218
    page.evaluate("s => __mdState().teleport(s.doorX,s.y-70)", sp)
    page.wait_for_timeout(250)
    assert page.evaluate("__mdState().near") != sp["id"]
    page.evaluate("s => __mdState().boardCarInstant(s.x,s.y+124,-Math.PI/2)", sp)
    page.keyboard.down("ArrowUp")
    page.wait_for_timeout(780)
    page.keyboard.up("ArrowUp")
    assert g["y1"] + 28 < page.evaluate("__mdState().py") < sp["y"] + 100
    page.close()


def test_audi(br, url, errors):
    page = new_map(br,url,errors)
    for d in range(8):
        angle = d * math.pi / 4
        page.evaluate("a=>__mdState().boardCarInstant(2760,1845,a)",angle)
        page.wait_for_function('__mdState().near==="trail-car"')
        page.keyboard.press("e")
        assert not page.evaluate("__mdState().driving"), d
        assert page.evaluate("__mdState().dir8") == d
        page.wait_for_function("!__mdState().carTransfer && !__mdState().driving")
        assert page.evaluate("__mdState().carAngle") == angle
        page.wait_for_function('__mdState().near==="trail-car"')
        page.keyboard.press("e")
        page.wait_for_function("!__mdState().carTransfer && __mdState().driving")
        assert page.evaluate("__mdState().driving"), d
        assert page.evaluate("__mdState().carAngle") == angle
    checks = page.evaluate("""() => {
      const px=121,py=151,w=242,h=210;
      const frame=(dir,opts)=>{const a=document.createElement('canvas');a.width=w;a.height=h;const c=a.getContext('2d');
        PixelSprites.drawCar8(c,px,py,2.4,'',dir,{people:true,t:0,angle:dir*Math.PI/4,...opts});
        return new Uint32Array(c.getImageData(0,0,w,h).data.buffer);};
      const diff=(a,b)=>{const out=[];for(let i=0;i<a.length;i++){if(a[i]!==b[i])out.push([i%w,Math.floor(i/w)]);}return out;};
      const d=(dir)=>diff(frame(dir,{hornPulse:0}),frame(dir,{hornPulse:1}));
      const w2=diff(frame(0,{moving:true,wheelPhase:0}),frame(0,{moving:true,wheelPhase:.5}));
      return {east:d(0).every(([x])=>x>190),south:d(2).every(([,y])=>y>155),
        west:d(4).every(([x])=>x<50),north:d(6).every(([,y])=>y<54),
        horn:[0,2,4,6].every(dir=>d(dir).length>0),
        rims:w2.length>0&&w2.every(([x,y])=>x>=70&&x<=172&&y>=135&&y<=144)};
    }""")
    assert all(checks.values()), checks
    page.close()
    page = new_map(br,url,errors)
    page.evaluate("""() => {
        const draw=TrailWorld.draw;
        window.__qaMixed=[];
        TrailWorld.draw=function(ctx,cx,cy,vw,vh,...rest) {
          const s=__mdState();const m=(x,y)=>TrailWorld.roadTypeAt(x,y);
          if(s.driving&&s.carSpeed>13&&Math.abs(s.carAngle)<.005
             &&m(s.px,s.py)==='blvd'&&!m(s.px-36,s.py-31.4)&&m(s.px-36,s.py-14.6)==='blvd'){
            window.__qaMixed.push([...s.tireSurfaces]);
          }
          return draw.call(this,ctx,cx,cy,vw,vh,...rest);
        };
    }""")
    page.evaluate("__mdState().boardCarInstant(2901,1782,0,true)")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("__qaMixed.some(s=>s.includes('grass')&&!s.includes('road'))")
    page.keyboard.up("ArrowRight")
    page.evaluate("()=>{window.__qaMixed=[];__mdState().boardCarInstant(2901,1782,0,true)}")
    page.keyboard.down("Space")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("__qaMixed.some(s=>s.includes('grass')&&s.includes('road'))")
    page.keyboard.up("ArrowRight")
    page.keyboard.up("Space")
    page.close()


if __name__ == "__main__":
    server=ThreadingHTTPServer(("127.0.0.1",0),QuietHandler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    errors=[]
    try:
        with sync_playwright() as pw:
            br=pw.chromium.launch(channel="chrome",headless=True)
            url=f"http://127.0.0.1:{server.server_port}/index.html"
            test_bus(br,url,errors)
            test_audi(br,url,errors)
            br.close()
    finally:
        server.shutdown()
    assert not errors, errors
    print("PASS: bus boarding, collision, course-preserving Audi exits, horn, hubs, independent tracks")
