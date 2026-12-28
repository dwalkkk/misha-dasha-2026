"""iPhone 13 profile with browser-native touch events, simulated notch, and real local media."""
import argparse
import threading
import functools
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description="Touch regression for the iPhone 13 finale, gallery, calendar and epilogue.")
parser.add_argument("--capture-local", action="store_true", help="Save private screenshots containing real photos inside docs/evidence/iphone13. Do not publish.")
parser.add_argument("--height", type=int, choices=(300, 390), action="append", help="Default: run both heights.")
args = parser.parse_args()

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def copyfile(self, source, outputfile):
  try: super().copyfile(source, outputfile)
  except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError): pass
class SiteServer(ThreadingHTTPServer):
 request_queue_size=64

srv=SiteServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/index.html"
pw=sync_playwright().start()
b=pw.chromium.launch(channel="chrome",headless=True)
out=ROOT/"docs"/"evidence"/"iphone13"
if args.capture_local:
 out.mkdir(exist_ok=True,parents=True)

def phone(height, standalone=True):
 device=dict(pw.devices["iPhone 13 landscape"])
 device["viewport"]={"width":844,"height":height}
 device["screen"]={"width":844,"height":390}
 device.pop("default_browser_type",None)
 c=b.new_context(**device)
 if standalone:
  c.add_init_script("Object.defineProperty(navigator,'standalone',{configurable:true,get:()=>true});")
 c.add_init_script("""window.__qaNativeTaps=0;window.__qaNativeMoves=0;document.addEventListener('touchstart',e=>{if(e.isTrusted)window.__qaNativeTaps++},true);document.addEventListener('touchmove',e=>{if(e.isTrusted)window.__qaNativeMoves++},true);""")
 p=c.new_page(); p.set_default_timeout(12000)
 sk=c.new_cdp_session(p)
 try:
  sk.send("Emulation.setSafeAreaInsetsOverride",{"insets":{"left":47,"right":47,"bottom":21,"top":0}})
  print("INSET",height,"left,right 47 bottom 21",flush=True)
 except Exception as e:
  raise AssertionError("This test needs Chromium CDP safe-area override") from e
 return c,p,sk

def loaded(p,query):
 p.goto(url+query,wait_until="domcontentloaded")
 p.wait_for_function("window.__mdBootReady===true",timeout=30000)
 p.wait_for_timeout(350)
def touch(p,sel):
 p.locator(sel).first.tap()
def shot(p,name):
 if args.capture_local:
  p.screenshot(path=str(out/(name+".png")),timeout=12000)
def box(p,sel):
 return p.locator(sel).first.bounding_box()
def finish_dialogue(p):
 for i in range(24):
  if not p.locator("#rpg-dialogue").is_visible(): break
  touch(p,"#rpg-dialogue")
  p.wait_for_timeout(85)
def swipe(sk,x,y,x2,y2,steps=6):
 sk.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y,"id":1}]})
 import time
 for i in range(1,steps+1):
  sk.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+(x2-x)*i/steps,"y":y+(y2-y)*i/steps,"id":1}]})
  time.sleep(.025)
 sk.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
expected_profiles=args.height or (390,300)
for h in expected_profiles:
 c,p,sk=phone(h);errors=[];p.on("pageerror",lambda e: errors.append(str(e)))
 loaded(p,"?story=all&screen=finale")
 p.emulate_media(reduced_motion="reduce")
 p.wait_for_selector("#heart-stage.is-cycling")
 tiles=p.locator("#heart-stage > .heart-card")
 assert tiles.count()==59 and box(p,"#btn-replay-finale")["height"]>=44
 target=p.wait_for_function("() => {\n  const sources = new Set(LOVE_DATA.months.flatMap(m=>m.memories).filter(m=>m.type!=='video').map(m=>String(m.id)));\n  for (const card of document.querySelectorAll('#heart-stage > .heart-card')) {\n    if (!sources.has(card.dataset.memoryId) || !card.querySelector('img')?.naturalWidth) continue;\n    const r=card.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;\n    if(document.elementFromPoint(x,y)===card) return {x,y,id:card.dataset.memoryId,width:r.width};\n  }\n}").json_value()
 expected_src=p.evaluate("(id)=>LOVE_DATA.months.flatMap(m=>m.memories).find(item=>String(item.id)===id).src",target["id"])
 print("ORIGINAL HEART",h,tiles.count(),target)
 shot(p,f"story-finale-{h}-after")
 p.touchscreen.tap(target["x"],target["y"])
 p.emulate_media(reduced_motion="no-preference")
 p.wait_for_function("document.querySelector('#mem-img').naturalWidth>0")
 r=box(p,"#mem-img"); print("VIEW AFTER",h,r,box(p,"#btn-mem-next"))
 assert r["height"]>=(310 if h==390 else 230),r
 assert r["x"]>=40 and r["y"]>=0 and r["x"]+r["width"]<=844-40 and r["y"]+r["height"]<=h-20,r
 shot(p,f"story-photo-{h}-after")
 p.set_viewport_size({"width":390,"height":844}); p.wait_for_selector("#rotate-overlay:visible"); p.touchscreen.tap(155,284)
 p.set_viewport_size({"width":844,"height":h});p.wait_for_selector("#rotate-overlay",state="hidden");p.wait_for_selector("#mem-img:visible")
 assert p.locator("#mem-img").get_attribute("src")==expected_src
 if h==300: shot(p,"story-photo-300-after-rotation")
 touch(p,"#btn-mem-close");touch(p,"#btn-open-finale-gallery")
 p.wait_for_function("document.querySelector('.finale-gallery-preview img').naturalWidth>0")
 print("GAL AFTER",h,box(p,"#btn-close-finale-gallery"),box(p,"#finale-gallery-filter"))
 assert box(p,"#btn-close-finale-gallery")["height"]>=44 and box(p,"#finale-gallery-filter")["height"]>=44
 shot(p,f"story-gallery-{h}-after")
 chooser=p.locator(".finale-gallery-scroll"); before_y=chooser.evaluate("(e)=>e.scrollTop")
 swarm=box(p,".finale-gallery-scroll")
 swipe(sk,swarm["x"]+swarm["width"]*.42,swarm["y"]+swarm["height"]*.82,swarm["x"]+swarm["width"]*.42,swarm["y"]+swarm["height"]*.22)
 # A tap during inertial scrolling stops the scroll instead of opening a tile.
 p.wait_for_function("""() => {
  const y=document.querySelector('.finale-gallery-scroll').scrollTop;
  if(window.lastY!==y){window.lastY=y;window.stillSince=performance.now()}
  return performance.now()-window.stillSince>180;
 }""")
 after_y=chooser.evaluate("(e)=>e.scrollTop");assert after_y>before_y,(h,before_y,after_y)
 details=p.evaluate("()=>Object.fromEntries(LOVE_DATA.months.flatMap(m=>m.memories).map(mem=>[mem.id,[mem.type,mem.src]]))")
 tiles=p.locator(".finale-gallery-tile")
 assert len(details)==len(set(tiles.evaluate_all("(els)=>els.map(e=>e.dataset.memoryId)")))==59
 video_count=0;photo_count=0
 for i in range(59):
  target=tiles.nth(i);memid=target.get_attribute("data-memory-id");kind,src=details[memid]
  target.tap(); p.wait_for_function("!document.querySelector('#memory-modal').classList.contains('hidden')")
  assert p.locator("#mem-counter").inner_text()==f"{i+1} / 59",(h,i,memid)
  if kind=="video":
   video_count+=1
   media=p.locator("#mem-video:visible")
   p.wait_for_function("(src)=>{const v=document.querySelector('#mem-video');return v.getAttribute('src')===src&&v.videoWidth>0}",arg=src)
   assert p.locator("#mem-media-frame").evaluate("(e)=>!e.classList.contains('is-circle')")
   if video_count==1:
    p.wait_for_timeout(280)
    shot(p,f"story-video-{h}-after")
  else:
   photo_count+=1
   media=p.locator("#mem-img:visible")
   p.wait_for_function("(src)=>{const e=document.querySelector('#mem-img');return e.getAttribute('src')===src&&e.naturalWidth>0}",arg=src)
  assert media.get_attribute("src")==src and media.evaluate("(e)=>getComputedStyle(e).objectFit")=="contain"
  touch(p,"#btn-mem-close")
  p.wait_for_selector("#finale-gallery-modal:visible")
 assert (photo_count,video_count)==(45,14)
 events=p.evaluate("[__qaNativeTaps,__qaNativeMoves,navigator.maxTouchPoints,innerWidth,innerHeight,devicePixelRatio]")
 assert events[0]>=100 and events[1]>0 and events[-1]==3,events
 print("ALBUM AFTER",h,photo_count,video_count,"native touches",events)
 touch(p,"#btn-close-finale-gallery")
 touch(p,"#btn-epilogue")
 p.wait_for_selector(".epilogue-overlay canvas:visible")
 touch(p,".epilogue-overlay button[aria-pressed]:nth-child(3)")
 p.wait_for_timeout(1150);shot(p,f"story-epilogue-{h}-after")
 dots=p.locator(".epilogue-overlay button[aria-pressed]")
 assert dots.count()==3 and all(k==[44,44] for k in dots.evaluate_all("(els)=>els.map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height])"))
 p.set_viewport_size({"width":390,"height":844});p.wait_for_selector("#rotate-overlay:visible")
 pct=p.locator(".epilogue-overlay button[aria-pressed='true'] span:last-child").evaluate("(e)=>e.style.width")
 p.wait_for_timeout(1200)
 assert p.locator(".epilogue-overlay button[aria-pressed='true'] span:last-child").evaluate("(e)=>e.style.width")==pct,(h,pct)
 p.set_viewport_size({"width":844,"height":h});p.wait_for_selector("#rotate-overlay",state="hidden")
 assert dots.nth(2).get_attribute("aria-pressed")=="true"
 touch(p,".epilogue-overlay button[aria-label='Закрыть']")
 loaded(p,"?story=all&screen=calendar&month=2")
 for selector in ["#btn-next-month","#btn-voice-play","#btn-to-map"]:
  assert box(p,selector)["height"]>=44,(selector,box(p,selector))
 pos=box(p,"#btn-next-month")
 shot(p,f"story-calendar-{h}-after")
 cal=box(p,"#cal-grid-wrap");pre=p.locator("#cal-grid-wrap").evaluate("(e)=>e.scrollTop")
 swipe(sk,cal["x"]+cal["width"]*.55,cal["y"]+cal["height"]*.82,cal["x"]+cal["width"]*.55,cal["y"]+cal["height"]*.22)
 p.wait_for_timeout(280)
 post,travel=p.locator("#cal-grid-wrap").evaluate("e=>[e.scrollTop,e.scrollHeight-e.clientHeight]")
 if travel>2:
  assert post>pre,(h,pre,post,travel)
 else:
  assert p.locator('.cal-cell[data-day="31"]').evaluate("e=>e.getBoundingClientRect().bottom<=document.querySelector('#cal-grid-wrap').getBoundingClientRect().bottom+1")
 if h==300: shot(p,"story-calendar-300-after-swipe")
 touch(p,"#btn-next-month");p.wait_for_timeout(350); after=box(p,"#btn-next-month"); assert all(abs(after[k]-pos[k])<.05 for k in pos),(h,pos,after)
 print("CAL VIEW & NEXT",h,cal,after)
 assert not errors,errors
 print("PASS IPHONE TOUCH",h,"real album sources, swipe, safe-area, rotation, calendar")
 c.close()
b.close();pw.stop();srv.shutdown();srv.server_close();
