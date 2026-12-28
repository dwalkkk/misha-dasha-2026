"""Exercise the actual title-to-finale path, portrait pause, replay and colored fireworks."""
from pathlib import Path
import os, threading
from playtest_map import ROOT, ThreadingHTTPServer, QuietHandler
from playtest_iphone13 import advance
from playwright.sync_api import sync_playwright
out = Path(os.environ.get("QA_OUT_DIR", str(Path(ROOT) / "docs" / "evidence" / "original-heart")))
out.mkdir(parents=True, exist_ok=True)
pose="""() => [...document.querySelectorAll('#heart-stage > .heart-card')].map(e=>[parseFloat(e.style.left),parseFloat(e.style.top)])"""
pixels="""() => {
  const c=document.querySelector('#finale-canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const found=[0,0,0,0]; const palette=[[255,113,160],[255,217,94],[114,239,221],[199,125,255]];
  for(let i=0;i<d.length;i+=4) if(d[i+3]>=170) for(let j=0;j<4;j++) if(Math.abs(d[i]-palette[j][0])+Math.abs(d[i+1]-palette[j][1])+Math.abs(d[i+2]-palette[j][2])<=6) found[j]++;
  return found;
}"""
def same(a,b): return sum(x!=y for x,y in zip(a,b))
def tap_play(page):
  page.locator("#btn-start").tap()
  page.wait_for_function("__mdState().dialogueOpen()")
  advance(page)
  page.locator("#btn-diary-toggle").tap()
  page.locator("#diary-guide-note").tap()
  page.wait_for_function("__mdState().near==='story-diary' && !__mdState().hasWalkTarget")
  assert not page.evaluate("__mdState().diaryFound")
  page.wait_for_timeout(600)  # Release guard after the prologue.
  page.locator("#btn-map-action").tap()
  page.wait_for_function("__mdState().diaryFound && __mdState().cinematicActive",timeout=20000)
  page.locator("#btn-cine-skip").tap()
  page.wait_for_function("!__mdState().cinematicActive && __mdState().dialogueOpen()")
  advance(page)
def open_finale(page):
  fin=page.locator("#btn-trail-finale")
  if not fin.is_visible(): page.locator("#btn-diary-toggle").tap()
  fin.tap()
  page.wait_for_function("__mdState().screen==='finale'")
def capture(page,label,threshold=100):
  page.wait_for_function("(cb)=>("+pixels+")().some(x=>x>cb)",arg=threshold,timeout=6000)
  counts=page.evaluate(pixels)
  page.screenshot(path=str(out/f"v2-{label}.png"),scale="css")
  return counts
def motion_assert(page):
  page.wait_for_selector("#heart-stage.is-cycling")
  a=page.evaluate(pose);page.wait_for_timeout(650);b=page.evaluate(pose)
  assert len(a)==len(b)==59 and same(a,b)==59,(len(a),len(b),same(a,b))
def phone_exercise(p,engine,browser,base):
  phone=p.devices["iPhone 13 landscape"].copy();phone.pop("default_browser_type",None);phone["viewport"]={"width":844,"height":285}
  with browser.new_context(**phone, reduced_motion="reduce") as ctx:
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true})")
    page=ctx.new_page();page.set_default_timeout(12000)
    errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
    if engine=="chromium":
      ctx.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride",{"insets":{"left":47,"right":47,"bottom":21,"top":0}})
    page.goto(base+"/");tap_play(page);open_finale(page)
    page.wait_for_selector("#screen-finale[data-soft-motion]:not([data-quiet-motion]) #heart-stage.is-cycling")
    motion_assert(page)
    replay=page.locator("#btn-replay-finale")
    pause=page.locator("#btn-finale-motion")
    r=replay.bounding_box();assert r['height']>=44 and r['y']>=0 and r['y']+r['height']<=285,(engine,r)
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_selector("#screen-finale:not([data-soft-motion])")
    motion_assert(page)
    changed=capture(page,engine+"-reduce-to-normal")
    page.set_viewport_size({"width":390,"height":844})
    page.wait_for_selector("#rotate-overlay:visible")
    a=page.evaluate(pose);page.wait_for_timeout(450);b=page.evaluate(pose)
    assert same(a,b)==0,(engine,"portrait overlay did not stop movement",same(a,b))
    page.set_viewport_size({"width":844,"height":285})
    page.wait_for_selector("#rotate-overlay",state="hidden")
    motion_assert(page)
    # Cross the letter/epilogue very early in a new replay, before final assembly.
    replay.tap()
    page.wait_for_selector("#heart-stage:not(.is-cycling)")
    page.locator("#btn-open-letter").tap()
    page.locator("#btn-letter-epilogue").tap()
    page.wait_for_selector(".epilogue-overlay canvas:visible")
    a=page.evaluate(pose);page.wait_for_timeout(500);b=page.evaluate(pose)
    assert same(a,b)==0,(engine,same(a,b))
    page.locator(".epilogue-overlay button").first.tap()
    page.wait_for_selector(".epilogue-overlay",state="detached")
    early=capture(page,engine+"-early-return")
    motion_assert(page)
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("#screen-finale[data-soft-motion]")
    motion_assert(page)
    pause.tap()
    page.wait_for_selector("#screen-finale[data-quiet-motion]")
    a=page.evaluate(pose);page.wait_for_timeout(450);b=page.evaluate(pose)
    assert same(a,b)==0 and page.evaluate(pixels)==[0,0,0,0],(engine,same(a,b),page.evaluate(pixels))
    replay.tap()
    page.wait_for_selector("#screen-finale:not([data-quiet-motion]) #heart-stage:not(.is-cycling)")
    choice=capture(page,engine+"-replay-from-reduce")
    motion_assert(page)
    page.locator("#btn-finale-map").tap()
    page.wait_for_function("__mdState().screen==='map'")
    open_finale(page)
    page.wait_for_selector("#screen-finale[data-soft-motion]:not([data-quiet-motion]) #heart-stage.is-cycling")
    motion_assert(page)
    assert not errors,errors
    print(engine,"844x285: normal / -> diary -> finale, OS reduce autoplay; full mode 59 and colored pixels",changed,
          "; early epilogue resume pixels",early,"; explicit personal replay pixels",choice,"; map re-entry continues autoplay.",flush=True)
with ThreadingHTTPServer(("127.0.0.1",0),QuietHandler) as server,sync_playwright() as p:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
    for name in ("chromium","webkit"):
      with getattr(p,name).launch(**({"channel":"chrome"} if name=="chromium" else {})) as b:
        phone_exercise(p,name,b,f"http://127.0.0.1:{server.server_port}")
  finally: server.shutdown()

