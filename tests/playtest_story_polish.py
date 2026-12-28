"""Regression for stable calendar, nonoverlapping finale targets, and safe epilogue layers."""
import re
import threading
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer


class StoryHandler(QuietHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # Previous media requests may be cancelled as the viewer changes assets.
            return


def ready(p, url, suffix):
    p.goto(url + suffix, wait_until="domcontentloaded")
    p.wait_for_function("window.__mdBootReady === true", timeout=25000)


def expect_bounds(p, url, width, height, dpr):
 p.set_default_timeout(10000)
 ready(p, url, "?story=all&screen=calendar&month=2")
 n=p.locator("#btn-next-month"); pos=n.bounding_box()
 cells=p.locator("#cal-grid .cal-cell"); thumb=p.locator(".cell-photo-thumb").first
 assert cells.count()==42
 assert thumb.bounding_box()["height"]>=30
 # Confirm keyboard Enter belongs to focused navigation, not the current day's memory.
 n.focus(); p.keyboard.press("Enter"); assert "АПРЕЛЬ" in p.locator("#cal-month-title").inner_text(); assert not p.locator("#memory-modal").is_visible()
 assert n.bounding_box()==pos
 for _ in range(11):p.mouse.click(pos["x"]+pos["width"]/2,pos["y"]+pos["height"]/2)
 assert "МАРТ" in p.locator("#cal-month-title").inner_text()
 # Small sizes can reach the last week with thumb-size unchanged.
 grid=p.locator("#cal-grid-wrap"); grid.evaluate("(e)=>e.scrollTop=e.scrollHeight")
 if grid.evaluate("(e)=>e.scrollHeight-e.clientHeight>2"):
  p.wait_for_function("document.querySelector('.cal-scroll-hint').textContent.includes('Предыдущие')")
 p.locator(".cal-cell.has-memory").last.click();p.wait_for_selector("#memory-modal:visible");p.keyboard.press("Escape");p.wait_for_selector("#memory-modal",state="hidden")
 ready(p, url, "?story=all&screen=finale")
 stage=p.locator("#heart-stage"); stage.wait_for(state="visible")
 p.wait_for_selector("#heart-stage.is-cycling")
 p.locator("#btn-finale-motion").click()
 p.wait_for_selector("#screen-finale[data-quiet-motion]")
 tiles=p.locator("#heart-stage > .heart-card"); count=tiles.count()
 assert count==59 and len(set(tiles.evaluate_all("(els)=>els.map(e=>e.dataset.memoryId)")))==59
 # The animated heart stacks prints. Check each sample at its actual visible center.
 for i in [0,count//3,2*count//3,count-1]:
  el=tiles.nth(i); target=el.get_attribute("data-memory-id");meta=p.evaluate("(id)=>LOVE_DATA.months.flatMap(m=>m.memories).find(m=>m.id===id)",target)
  r=el.bounding_box();x,y=r["x"]+r["width"]/2,r["y"]+r["height"]/2
  if el.evaluate("(el,[x,y])=>document.elementFromPoint(x,y)===el",[x,y]):
   p.mouse.click(x,y)
  else:
   el.focus();p.keyboard.press("Enter")
  p.wait_for_selector("#memory-modal:visible")
  item=p.locator("#mem-img:not(.hidden),#mem-video:not(.hidden)");assert item.get_attribute("src")==meta["src"],meta["id"]
  assert item.evaluate("(e)=>getComputedStyle(e).objectFit")=="contain"
  p.keyboard.press("Escape");p.wait_for_selector("#memory-modal",state="hidden");assert el.evaluate("(e)=>document.activeElement===e")
 opener=p.locator("#btn-open-finale-gallery");opener.click()
 gallery=p.locator(".finale-gallery-tile"); assert len(set(gallery.evaluate_all("(tiles)=>tiles.map(t=>t.dataset.memoryId)")))==gallery.count()==59
 # The gallery is the full-size, non-overlapping touch alternative to the prints.
 assert gallery.evaluate_all("""els=>els.every((el,i)=>{
  const a=el.getBoundingClientRect();
  return a.width>=44 && a.height>=44 && els.slice(i+1).every(other=>{
    const b=other.getBoundingClientRect();
    return a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top;
  });
 })""")
 el=p.locator("#finale-gallery-modal").get_by_role("button",name=re.compile("^Видео")).first
 # Real video uses a full rectangular source frame rather than circular crop and receives metadata.
 el.click();p.wait_for_function("document.querySelector('#mem-video').readyState>=1")
 assert p.locator("#mem-video").evaluate("(e)=>getComputedStyle(e).objectFit")=="contain"
 assert p.locator("#mem-media-frame").evaluate("(e)=>!e.classList.contains('is-circle')")
 previous=p.locator("#mem-counter").inner_text();p.keyboard.press("ArrowRight");assert p.locator("#mem-counter").inner_text()!=previous
 # Outside viewer click can't activate the gallery below; viewer closes, gallery and focus are restored.
 p.mouse.click(1,1);p.wait_for_selector("#memory-modal",state="hidden");assert p.locator("#finale-gallery-modal").is_visible()
 assert el.evaluate("(e)=>document.activeElement===e")
 month=p.locator("#finale-gallery-filter");month.select_option(index=2);m=month.input_value()
 group=gallery.count();assert 0<group<59
 gallery.first.click();p.wait_for_selector("#memory-modal:visible");assert p.locator("#mem-counter").inner_text()==f"1 / {group}"
 # Resize while viewing, then return to the same calendar filter.
 p.set_viewport_size({"width":844,"height":285});p.wait_for_timeout(250)
 view=p.locator("#mem-img:visible,#mem-video:visible").bounding_box()
 assert view["y"]>=0 and view["y"]+view["height"]<=285
 p.keyboard.press("Escape");p.wait_for_selector("#memory-modal",state="hidden");assert month.input_value()==m
 p.keyboard.press("Escape");p.wait_for_selector("#finale-gallery-modal",state="hidden")
 assert opener.evaluate("(e)=>document.activeElement===e")
 p.set_viewport_size({"width":width,"height":height});p.wait_for_timeout(150)
 p.wait_for_function("()=>typeof window.Epilogue?.start==='function'")
 # Track the actual frame drawn for the car, walking couple, terrace and beach run.
 p.evaluate(r"""()=>{
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
   if(this.canvas.width===448 && src.tagName==='IMG' && /(?:audi_rs_side|couple_romance|couple_walk_right)\.png/.test(src.src))
    window.actor=a.slice(4);
   if(this.canvas.width===448 && src.width===86 && src.height===60 && a.length===2)
    window.actor=[...a,src.width,src.height];
   if(this.canvas.matches('.epilogue-overlay canvas') && src.tagName==='CANVAS' && src.width===448)
    window.camera=a;
   return draw.call(this,src,...a);
  };
 }""")
 for scene,t0 in [(0,3),(1,1),(2,1),(2,9)]:
  p.evaluate("([s,t])=>{window.actor=window.camera=null;Epilogue.start(null,{scene:s,t0:t,autoAdvance:false})}",[scene,t0])
  p.wait_for_function("window.camera && window.actor")
  ep=p.evaluate("""()=>{
   const c=document.querySelector('.epilogue-overlay canvas');
   const dock=document.querySelector('.epilogue-overlay button[aria-pressed]').parentElement.getBoundingClientRect();
   const [dx,dy,w]=window.camera,[x,y,aw,ah]=window.actor;
   const scale=w/448,k=c.clientWidth/c.width;
   return [(dx+x*scale)*k,(dy+y*scale)*k,aw*scale*k,ah*scale*k,dock.top];
  }""")
  x,y,w,h,top=ep
  assert x>=-1 and y>=-1 and x+w<=width+1 and y+h<=top,(width,height,scene,ep)
  targets=p.locator(".epilogue-overlay button[aria-pressed]").evaluate_all("(els)=>els.map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height])"); assert targets==[[44,44]]*3,targets
  p.keyboard.press("Escape");p.wait_for_selector(".epilogue-overlay",state="detached")
 print("PASS",width,height,dpr,f"{count} prints in the heart","fixed photo buttons; 59 gallery IDs; keyboard and protected epilogue")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), StoryHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            url = f"http://127.0.0.1:{server.server_port}/index.html"
            for width, height, dpr in ((667,270,2), (844,285,3), (844,390,3), (1280,720,1), (1920,1080,1)):
                ctx = browser.new_context(viewport={"width":width,"height":height},device_scale_factor=dpr,has_touch=width<900)
                page = ctx.new_page()
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                expect_bounds(page, url, width, height, dpr)
                assert not errors, errors
                ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
