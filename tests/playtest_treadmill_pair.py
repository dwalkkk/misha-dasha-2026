"""Two-player treadmill: live iPhone touch flow and deterministic gait/cadence regression.
Pass --baseline on an older checkout to capture instead of enforcing the new behavior.
Test state is isolated. Positioning fixtures skip only travel between the spots.
"""
from pathlib import Path
import argparse, os, threading
from tempfile import gettempdir
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

def run(baseline=False):
    out = Path(os.environ.get("QA_OUT_DIR", gettempdir()))
    label = "before" if baseline else "after"
    http = ThreadingHTTPServer(("127.0.0.1",0), QuietHandler)
    threading.Thread(target=http.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", args=["--mute-audio"])
            profile = dict(pw.devices["iPhone 13 landscape"])
            profile.pop("default_browser_type",None)
            profile.update(viewport={"width":844,"height":390},screen={"width":844,"height":390})
            ctx = browser.new_context(**profile)
            ctx.add_init_script("Object.defineProperty(navigator,'standalone',{configurable:true,value:true})")
            page = ctx.new_page()
            errs = []
            page.on("pageerror",lambda e: errs.append(str(e)))
            page.goto(f"http://127.0.0.1:{http.server_port}/?screen=map&story=reset",wait_until="domcontentloaded")
            page.wait_for_function("window.__mdBootReady===true")
            if page.evaluate("__mdState().dialogueOpen()"): page.keyboard.press("Escape")
            page.wait_for_function("!document.querySelector('#scene-transition').classList.contains('is-active')")
            page.wait_for_timeout(700)
            page.evaluate("()=>{const d=TrailWorld.spots.find(s=>s.kind==='building' && s.landmark==='gym');__mdState().teleport(d.doorX,d.doorY)}")
            action = page.locator("#btn-map-action")
            page.wait_for_function("__mdState().near==='b-gym'")
            action.tap()
            page.wait_for_function("__mdState().dialogueOpen() && !__mdState().interior")
            page.locator("#rpg-dialogue").tap()
            page.locator("#rpg-dialogue").tap()
            page.wait_for_function("__mdState().interior==='gym'")
            page.wait_for_timeout(350)
            page.evaluate("()=>__mdState().teleportInterior(726,538)")
            page.wait_for_function("__mdState().near==='gym_treadmill'")
            # Observe the actual geometry and state used for rendering each live runner.
            page.evaluate("""() => {
              const G=GymCanvasGames, S=PixelSprites, R=PixelInteriors.get("gym");
              const cr=G.create, ex=R.drawExercise, ch=S.drawCharacter;
              window.tmObserved={misha:new Set(),dasha:new Set()}; let drawing=false;
              G.create=(spot)=>{let g=cr(spot);if(g.gameId==='treadmill')window.tmTest=g;return g;};
              R.drawExercise=function(...args){drawing=args[1]==='treadmill';try{return ex.apply(this,args)}finally{drawing=false}};
              S.drawCharacter=function(...args){if(drawing){const [c,who,x,y,sc,f,season,flip,dir]=args;
                tmObserved[who].add([f,dir,Math.round(x+8*sc),Math.round(y+23*sc)].join(':'))}return ch.apply(this,args)};
            }""")
            action.tap()
            page.wait_for_function("window.tmTest && window.__gymActive==='treadmill'")
            page.wait_for_timeout(1500)
            print(label,"untouched",page.evaluate("[tmTest.pace,tmTest.reps,tmTest.lift]"),flush=True)
            traces=page.evaluate("""() => [0,.3,2,15].map(wait=>{
                const one=(hz)=>{const g=GymCanvasGames.create({gameId:'treadmill'});
                    const step=d=>{for(let i=0;i<Math.round(d*hz);i++)GymCanvasGames.update(g,1/hz)};
                    step(wait);const before=[g.pace,g.reps];for(let i=0;i<6;i++){GymCanvasGames.hit(g);step(.25)}
                    return [before,g.reps,g.stridePhase??null]};
                return [wait,...[60,120].map(one)]})""")
            print(label,"waiting/cadence traces",traces,flush=True)
            if not baseline:
                for _,a,b in traces:
                    assert a[0]==[.28,0] and b[0]==[.28,0] and a[1]>=10 and abs(a[1]-b[1])<.6,(a,b)
                assert abs(traces[0][1][1]-traces[-1][1][1])<1e-8
            page.evaluate("Object.values(tmObserved).forEach(s=>s.clear())")
            box=action.bounding_box(); pos=(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
            for _ in range(8):
                page.touchscreen.tap(*pos);page.wait_for_timeout(235)
            print(label,"native eight taps",page.evaluate("[tmTest.pace,tmTest.reps,tmTest.lift]"),flush=True)
            page.screenshot(path=str(out/f"cozy-treadmill-{label}.png"))
            actors=page.evaluate("Object.fromEntries(Object.entries(tmObserved).map(([k,v])=>[k,[...v]]))")
            print(label,"actors",actors,flush=True)
            if not baseline:
                for who,rows in actors.items():
                    frames={int(s.split(':')[0]) for s in rows}
                    assert {1,2,3,4}<=frames,(who,frames)
                    assert {s.split(':')[1] for s in rows}=={'down'},(who,rows)
                    expected=699 if who=='dasha' else 755
                    assert all(abs(int(s.split(':')[2])-expected)<=1 and 586<=int(s.split(':')[3])<=596 for s in rows),rows
                for _ in range(150):
                    if not page.evaluate("window.__gymActive"):break
                    pace=page.evaluate("tmTest.pace")
                    if pace<.62:page.touchscreen.tap(*pos)
                    page.wait_for_timeout(145)
                assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).completed.includes('treadmill')")
            assert not errs,errs
            print("PASS",label,"844x390@3 iPhone touch, errors=[]",flush=True)
            ctx.close();browser.close()
    finally: http.shutdown();http.server_close()

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--baseline",action="store_true");run(p.parse_args().baseline)

