"""Game-level regression for the selected snow step and two instrument cues.
Serve the actual Pages tree on loopback. Emulate an installed iPhone 13 in landscape;
use a chest-position fixture only to avoid traversing the map between the two story events.
"""
import base64
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading
import wave
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FILES = {"step_snow": "step-snow-m1-4.wav", "pickup": "ui-pickup-marimba-1.wav",
         "achievement": "ui-achievement-harp-1.wav"}
U = "media/sfx/cozy/"
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def check_assets():
    offline = json.loads((ROOT/"media/sfx/sfx-offline.js").read_text().split("=",1)[1].strip().rstrip(";"))
    for name in FILES.values():
        key=U+name
        assert base64.b64decode(offline[key].split(",",1)[1]) == (ROOT/key).read_bytes()
        with wave.open(str(ROOT/key)) as f: assert f.getnchannels()==1 and f.getsampwidth()==2
    assert all(U+f"step-snow-m1-{i}.wav" not in offline for i in [1,2,3])

def journey(pw,browser_name,base):
    br=getattr(pw,browser_name).launch(**({"channel":"chrome"} if browser_name=="chromium" else {}))
    ctx=br.new_context(**{**pw.devices["iPhone 13"],"viewport":{"width":844,"height":390},
                          "screen":{"width":844,"height":390},"device_scale_factor":3})
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    p=ctx.new_page(); p.set_default_timeout(12000); errors=[]; p.on("pageerror",lambda e: errors.append(str(e)))
    try:
        p.goto(base+"/?touch=1"); p.wait_for_function("window.__mdBootReady===true")
        print(browser_name,"boot",flush=True)
        for k,f in FILES.items():
            event=k if k=="step_snow" else "ui_"+k
            assert p.evaluate("k=>__sfxState().catalogFor(k)",event)==[U+f]
        assert not p.evaluate("__sfxState().localOverrideActive")
        # No audio-cue function calls in this test: game actions must reach the actual player.
        p.locator("#btn-start").tap()
        p.wait_for_function("__mdState().screen==='map' && __mdState().dialogueOpen()")
        for _ in range(24):
            if not p.evaluate("__mdState().dialogueOpen()"): break
            p.keyboard.press("Space");p.wait_for_timeout(55)
        assert not p.evaluate("__mdState().dialogueOpen()")
        pos=p.evaluate("[__mdState().px,__mdState().py]")
        p.evaluate("""()=>{const t=TrailWorld;const obstacles=t.getObstacles();for(let x=180;x<t.W-500;x+=35)for(let y=180;y<t.H-180;y+=35){
            if (t.seasonAt(x,y)!=='winter'||t.seasonAt(x+250,y)!=='winter')continue;
            if ([0,40,80,120,160,200,250].some(d=>t.roadTypeAt(x+d,y)||t.isWaterAt(x+d,y,10)))continue;
            if(obstacles.some(o=>x+265>o.x0 && x-16<o.x1 && y+11>o.y0 && y-11<o.y1))continue;
            if(t.spots.some(s=>Math.abs(s.doorY-y)<80&&s.doorX>x-100&&s.doorX<x+320))continue;
            __mdState().teleport(x,y); return;}throw Error('No clear off-road winter fixture');}""")
        p.keyboard.down("ArrowRight"); p.wait_for_timeout(1150); p.keyboard.up("ArrowRight")
        def confirm(k):
            p.wait_for_function("([k,f])=>__sfxState().recentCueEvents.some(x=>x.kind===k && x.file===f && ['webaudio','html-audio'].includes(x.backend))",arg=[k,U+FILES[k]],timeout=10000)
            ev=p.evaluate("k=>__sfxState().recentCueEvents.filter(x=>x.kind===k)",k); assert all(x["file"]==U+FILES[k] for x in ev)
            print(browser_name,k,ev[-1]["file"],ev[-1]["backend"],len(ev),flush=True)
        confirm("step_snow")
        p.evaluate("([x,y])=>__mdState().teleport(x,y)",pos);p.wait_for_timeout(180)
        p.keyboard.down("ArrowDown"); p.wait_for_timeout(650); p.keyboard.up("ArrowDown")
        p.wait_for_function("__mdState().diaryFound===true")
        confirm("pickup")
        if p.locator("#btn-cine-skip").is_visible(): p.locator("#btn-cine-skip").tap()
        for _ in range(24):
            if not p.evaluate("__mdState().dialogueOpen()"): break
            p.keyboard.press("Space");p.wait_for_timeout(75)
        p.evaluate("()=>{const c=TrailWorld.spots.find(s=>s.kind==='chest'&&s.monthIdx===0);__mdState().teleport(c.doorX,c.doorY);}")
        p.wait_for_function("__mdState().openedChapters.includes(0)")
        confirm("achievement")
        assert not errors,errors
    except Exception:
        print(browser_name,"state",p.evaluate("()=>({state:window.__sfxState?.(),screen:window.__mdState?.().screen,view:[innerWidth,innerHeight],diary:window.__mdState?.().diaryFound})"),flush=True)
        raise
    finally:
        ctx.close();br.close()

if __name__=="__main__":
    check_assets()
    with ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(ROOT))) as srv:
        srv.request_queue_size=64
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                for engine in ("chromium","webkit"): journey(pw,engine,f"http://127.0.0.1:{srv.server_port}")
        finally: srv.shutdown()
