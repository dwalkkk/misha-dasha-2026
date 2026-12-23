"""Real player entry to the farm and return to the finale (isolated emulated iPhone).

Baseline v125: --baseline. New source-map build: default.
No private media are captured: only the farm dialog is included in evidence.
Actual user launcher may be supplied with --url http://127.0.0.1:8104.
"""
import argparse
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
KEY = "md2026_garden_v1"

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def advance(page):
    for _ in range(20):
        if not page.evaluate("__mdState().dialogueOpen()"): return
        page.locator("#rpg-dialogue").tap()
        page.wait_for_timeout(85)
    assert not page.evaluate("__mdState().dialogueOpen()")

def tap_play(page):
    page.wait_for_function("window.__mdBootReady === true")
    page.locator("#btn-start").tap()
    page.wait_for_function("__mdState().dialogueOpen()")
    advance(page)
    page.locator("#btn-diary-toggle").tap()
    page.locator("#diary-guide-note").tap()
    page.wait_for_function("__mdState().diaryFound && __mdState().cinematicActive", timeout=25000)
    page.locator("#btn-cine-skip").tap()
    page.wait_for_function("!__mdState().cinematicActive && __mdState().dialogueOpen()")
    advance(page)
    fin=page.locator("#btn-trail-finale")
    if not fin.is_visible(): page.locator("#btn-diary-toggle").tap()
    fin.tap()
    page.wait_for_function("__mdState().screen==='finale'")
    page.wait_for_selector("#heart-stage.is-cycling",timeout=17000)
    assert page.locator("#heart-stage > .heart-card").count()==59

def assert_heart(page):
    page.wait_for_selector("#heart-stage.is-cycling",timeout=17000)
    f="() => [...document.querySelectorAll('#heart-stage > .heart-card')].map(e=>[e.style.left,e.style.top].join(','))"
    a=page.evaluate(f); page.wait_for_timeout(480); b=page.evaluate(f)
    assert len(a)==len(b)==59 and sum(x!=y for x,y in zip(a,b))>=55, (len(a),len(b))

def bounds(page, loc):
    r=loc.bounding_box()
    v=page.viewport_size
    assert r and r["x"]>=-1 and r["y"]>=-1 and r["x"]+r["width"]<=v["width"]+1 and r["y"]+r["height"]<=v["height"]+1,r
    return [round(r[k],1) for k in ("x","y","width","height")]

def run(pw, engine, url, evidence, baseline, native_ui=False):
    p=pw.devices["iPhone 13"].copy()
    p.pop("default_browser_type",None)
    sizes=[(844,390),(844,285)]
    for width,height in sizes:
        with getattr(pw,engine).launch() as b:
            with b.new_context(**{**p,"viewport":{"width":width,"height":height},"screen":{"width":width,"height":height}}) as c:
                c.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true})")
                # Count actual canvas usage of source art, not merely a successful HTTP fetch.
                c.add_init_script("""(() => {
                  window.refDraws={};
                  const raw=CanvasRenderingContext2D.prototype.drawImage;
                  CanvasRenderingContext2D.prototype.drawImage=function(im,...args) {
                    if(im instanceof HTMLImageElement && /farm-reference|reference-farm/i.test(im.src)) {
                      const key=im.src.split('/').pop().split('?')[0];
                      const d=window.refDraws[key]||(window.refDraws[key]={calls:0,dim:[im.naturalWidth,im.naturalHeight],smooth:0,rects:{},flipped:0});
                      d.calls++; if(this.imageSmoothingEnabled)d.smooth++;
                      if(args.length>=8) { const frame=args.slice(0,4).join(","); d.rects[frame]=(d.rects[frame]||0)+1; }
                      if(this.getTransform().a<0)d.flipped++;
                    }
                    return raw.call(this,im,...args);
                  }
                })()""")
                page=c.new_page(); page.set_default_timeout(16000)
                if engine=="chromium" and not baseline:
                    c.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride",{"insets":{"left":47,"right":47,"top":0,"bottom":21}})
                errors=[]; bad=[]; refs=[]
                page.on("pageerror",lambda e: errors.append(str(e)))
                def log(r):
                    if r.status>=400:bad.append([r.status,r.url])
                    if "farm-reference" in r.url or "reference-farm" in r.url: refs.append([r.status,r.url.split("/")[-1]])
                page.on("response",log)
                page.goto(url.rstrip("/")+"/")
                # Legacy save with nonzero existing values (no owner data touched).
                start={"day":8,"harvest":9,"beds":[5,1,0,3,2,4,0,0],"bedCrops":["pumpkin"]+["carrot"]*7,"water":0,"shipped":4,"coins":321,"basket":5,
                       "plots":{"19,13":{"crop":"carrot","stage":2,"watered":True},"20,13":{"crop":None,"stage":0,"watered":False}}}
                page.evaluate("(v)=>localStorage.setItem('md2026_garden_v1',JSON.stringify(v))",start)
                tap_play(page)
                assert not refs,"farm assets loaded before the user enters farm"
                assert_heart(page)
                def open_farm():
                    page.locator("#btn-dacha").tap()
                    root=page.locator("#season-scene")
                    root.wait_for()
                    if not baseline: page.wait_for_function("Object.values(refDraws).some(d=>d.calls>0)", timeout=16000)
                    if native_ui:
                        page.wait_for_selector("#season-scene.native-farm-hud[data-people=archive]")
                        page.wait_for_function("refDraws['farm-reference-hud.png']?.calls>0 && refDraws['farm-reference-people.png']?.calls>0")
                    page.wait_for_timeout(360)
                    return root
                root=open_farm()
                store=lambda:page.evaluate("JSON.parse(localStorage.getItem('md2026_garden_v1'))")
                save=store()
                for key in ("day","harvest","beds","bedCrops","water","shipped","coins","basket"):
                    assert save[key]==start[key],(key,save[key],start[key])
                assert len(save["plots"])==2 and sorted(x["stage"] for x in save["plots"].values())==[0,2],save
                before_count=len(refs)
                touch={}
                if native_ui:
                    controls=("[data-role=back]",".dacha-places-toggle")+tuple(f"button.dacha-native-slot[data-slot='{n}']" for n in range(7))
                    assert root.locator(".dacha-native-slot").count()==12
                    assert root.locator("footer button").count()==7
                    assert not root.locator(".dacha-joy").is_visible()
                    assert root.locator(".native-date").inner_text() and root.locator(".native-money").inner_text()=="321"
                    for sel in controls:
                        el=root.locator(sel)
                        assert el.get_attribute("aria-label") and el.is_visible(),sel
                        touch[sel]=bounds(page,el)
                        assert min(touch[sel][2:])>=44,(sel,touch[sel])
                        # Native icon targets, not the previous giant textual bars.
                        assert max(touch[sel][2:])<=70,(sel,touch[sel])
                    # Real touch switches selected equipment and all four seed choices.
                    for n in (0,1,2,4,5,6,3):
                        slot=root.locator(f"button.dacha-native-slot[data-slot='{n}']")
                        slot.tap()
                        assert root.locator(f"button.dacha-native-slot[data-slot='{n}'][aria-pressed=true]").count()==1
                    menu=root.locator(".dacha-places-toggle")
                    menu.tap()
                    panel=root.locator(".dacha-places")
                    assert panel.is_visible()
                    if evidence: root.screenshot(path=str(evidence/f"farm-v127-menu-{engine}-{width}x{height}.png"),scale="css")
                    acts=panel.locator(".farm-menu-actions button")
                    assert acts.count()>=3
                    for j in range(acts.count()): assert min(bounds(page,acts.nth(j))[2:])>=44
                    # Optional touch controller can be enabled and disabled by real taps.
                    acts.last.tap()
                    assert root.locator(".dacha-joy").is_visible()
                    assert min(bounds(page,root.locator(".dacha-joy"))[2:])>=44
                    acts.last.tap()
                    assert not root.locator(".dacha-joy").is_visible()
                    acts.first.tap()
                    confirm=root.locator(".farm-sleep-confirm")
                    assert confirm.is_visible()
                    confirm.locator("button").last.tap()
                    assert store()["day"]==8
                    assert not confirm.is_visible()
                else:
                    controls=("[data-role=back]",".dacha-use-btn",".dacha-joy") if baseline else ("[data-role=back]",".dacha-use-btn",".dacha-joy",".dacha-places-toggle")
                    for sel in controls:
                        el=root.locator(sel)
                        touch[sel]=bounds(page,el)
                        if not baseline: assert min(touch[sel][2:])>=44,(sel,touch[sel])
                canvas=root.locator("canvas").first
                assert canvas.is_visible()
                assert page.evaluate("devicePixelRatio")==3
                if evidence:
                    if native_ui:
                        root.locator(".dacha-toast.is-on").wait_for(state="hidden",timeout=6000)
                        page.wait_for_timeout(200)
                    prefix="farm-v127-native" if native_ui else f"farm-journey-{'before' if baseline else 'after'}"
                    root.screenshot(path=str(evidence/f"{prefix}-{engine}-{width}x{height}.png"),scale="css")
                if native_ui:
                    menu=root.locator(".dacha-places-toggle")
                    menu.tap()
                    assert root.locator(".dacha-places .farm-destination").count()>=10
                    # Real tap-to-walk on the Places directory, not direct position injection.
                    root.locator(".dacha-places .farm-destination").nth(3).tap()
                    page.wait_for_function("Object.keys(refDraws['farm-reference-people.png'].rects).length>=4",timeout=12000)
                    if evidence: root.screenshot(path=str(evidence/f"farm-v127-walking-{engine}-{width}x{height}.png"),scale="css")
                    # All native body orientations (left is the source right frame mirrored)
                    # must actually render during real keyboard control, as on a PC.
                    root.focus()
                    for key in ("ArrowDown","ArrowLeft","ArrowRight","ArrowUp"):
                        page.keyboard.down(key)
                        try: page.wait_for_timeout(500)
                        finally: page.keyboard.up(key)
                    directions=page.evaluate("""() => {
                      const d=refDraws['farm-reference-people.png'], seen=d.rects;
                      const count=(who,ids)=>ids.filter(n=>{const f=FarmReferencePeople.frame(who,n);
                        return f&&seen[[f.x,f.y,f.w,f.h].join(',')];}).length;
                      return {misha:[count('misha',[0,1,2]),count('misha',[6,7,8]),count('misha',[12,13,14])],
                              dasha:[count('dasha',[0,1,2]),count('dasha',[6,7,8]),count('dasha',[12,13,14])],flipped:d.flipped};
                    }""")
                    assert min(directions['misha']+directions['dasha'])>=1 and directions['flipped']>0,directions
                # Rotation must not destroy the scene/saved harvest. No input while rotated.
                page.set_viewport_size({"width":390,"height":844})
                page.wait_for_timeout(320)
                assert page.locator("#season-scene").count()==1
                page.set_viewport_size({"width":width,"height":height})
                page.wait_for_timeout(420)
                assert bounds(page,root.locator("[data-role=back]"))
                assert store()["coins"]==321 and store()["harvest"]==9
                root.locator("[data-role=back]").tap()
                page.wait_for_selector("#season-scene",state="detached")
                assert_heart(page)
                root=open_farm()
                assert store()["day"]==8 and store()["bedCrops"][0]=="pumpkin" and len(store()["plots"])==2
                root.locator("[data-role=back]").tap()
                page.wait_for_selector("#season-scene",state="detached")
                assert_heart(page)
                assert not errors,(engine,errors)
                assert not bad,(engine,bad)
                draw=page.evaluate("refDraws")
                if native_ui: print(json.dumps({"browser":engine,"viewport":[width,height],"native_people_directions":directions}),flush=True)
                if not baseline:
                    assert sum(d["dim"]==[1280,1040] and d["calls"]>0 for d in draw.values())==2,draw
                    assert all(d["smooth"]==0 for d in draw.values()), draw
                    if native_ui:
                        assert draw["farm-reference-hud.png"]["calls"]>0
                        assert len(draw["farm-reference-people.png"]["rects"])>=4
                print(json.dumps({"browser":engine,"viewport":[width,height],"dpr":3,"legacy_save":True,"normal_entry":True,
                   "reopened":True,"rotation":True,"heart_after_exit":59,"ref_requests":refs,"ref_draws":{k:{**v,"rects":len(v["rects"])} for k,v in draw.items()},"touch_bounds":touch,"bad_http":bad,"errors":errors}),flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--baseline",action="store_true")
    parser.add_argument("--native-ui",action="store_true",help="Verify native archive HUD, source people and touch interactions")
    parser.add_argument("--browser",choices=["chromium","webkit","both"],default="both")
    parser.add_argument("--evidence-dir",type=Path)
    parser.add_argument("--url")
    a=parser.parse_args()
    if a.evidence_dir: a.evidence_dir.mkdir(parents=True,exist_ok=True)
    server=None
    url=a.url
    if not url:
        server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT)))
        server.daemon_threads=True
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url=f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as pw:
            for engine in ("chromium","webkit") if a.browser=="both" else (a.browser,):
                run(pw,engine,url,a.evidence_dir,a.baseline,a.native_ui)
    finally:
        if server: server.shutdown();server.server_close()
if __name__=="__main__":main()
