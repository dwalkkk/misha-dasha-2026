"""Independent photos-only finale: mobile tap coverage and a private-free motion fixture."""
from functools import partial, lru_cache
from http.server import SimpleHTTPRequestHandler
from pathlib import Path
from tempfile import gettempdir
import argparse, io, os, threading, time, zlib
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from playtest_map import ROOT, ThreadingHTTPServer

TILE="#heart-stage button.story-heart-tile"
GALLERY="#btn-open-finale-gallery"

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def copyfile(self, source, outputfile):
        try: super().copyfile(source, outputfile)
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError): pass

@lru_cache(maxsize=240)
def illustration(src):
    n=zlib.crc32(src.encode('utf-8'))
    theme=(('#657d9c','#ffbe95','#ad6268','#725a76'),('#416f80','#f0d7b4','#4e7b73','#325769'),
           ('#956b79','#edafaf','#8b718f','#554968'),('#527f92','#d1bcb4','#5b627d','#354762'),
           ('#6a93a3','#e5bfa2','#96a393','#566f75'))[n%5]
    im=Image.new("RGB",(320,240),theme[0])
    d=ImageDraw.Draw(im)
    d.rectangle((0,100,320,240),fill=theme[1])
    rad=14+n%13;x=38+n%242
    d.ellipse((x-rad,46-rad,x+rad,46+rad),fill='#ffe4b1')
    d.polygon([(0,157),(56,73+n%29),(114,143),(177,67+n%27),(272,154),(320,88),(320,240),(0,240)],fill=theme[2])
    d.polygon([(0,190),(110,146),(166,169),(247,128),(320,166),(320,240),(0,240)],fill=theme[3])
    d.polygon([(128,240),(204,166),(216,167),(174,240)],fill=theme[1])
    buf=io.BytesIO();im.save(buf,format="JPEG",quality=89)
    return buf.getvalue()

def setup(browser,pw,w,h,motion,neutral):
    phone=w<950
    device=pw.devices["iPhone 13 landscape"].copy() if phone else {}
    device.pop("default_browser_type",None)
    ctx=browser.new_context(**{**device,"viewport":{"width":w,"height":h}, "reduced_motion":motion})
    if phone: ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    page=ctx.new_page()
    if phone and browser.browser_type.name=="chromium":
        cd=ctx.new_cdp_session(page)
        cd.send("Emulation.setSafeAreaInsetsOverride",{"insets":{"left":47,"right":47,"bottom":21,"top":0}})
    if neutral:
        for folder in ("photos","thumbs"):
            page.route(f"**/media/{folder}/**",lambda r:r.fulfill(body=illustration(r.request.url.split("/media/",1)[-1]),content_type="image/jpeg"))
    return ctx,page

def ids(page):
    return page.locator(TILE).evaluate_all("(els)=>els.map(el=>el.dataset.memoryId)")

def tap(page,sel,phone):
    el=page.locator(sel)
    (el.tap if phone else el.click)()

def native_path(browser,pw,url,w,h,all_open,neutral):
    with setup(browser,pw,w,h,"reduce",neutral)[0] as ctx:
        page=ctx.pages[0]
        errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(url+"?story=all&screen=finale")
        page.wait_for_selector(TILE+":visible")
        page.wait_for_function("document.querySelector('#heart-stage button img')?.naturalWidth>0")
        assert page.locator(".story-heart-feature,.story-heart-silhouette").count()==0
        page.wait_for_function("window.PhotoHeartVfx?.inspect().reduced === true && !window.PhotoHeartVfx.inspect().active")
        go=page.locator("#btn-heart-next")
        phone=w<950
        found=[]; opened=0; groups=[]
        total=page.evaluate("new Set(LOVE_DATA.months.flatMap(m=>m.memories).map(m=>m.id)).size")
        for _ in range(10):
            group=ids(page)
            assert group and not set(group)&set(found),(group,found)
            found+=group;groups.append(len(group))
            bounds=page.locator(TILE).evaluate_all("""els=>els.map(e=>{
                const r=e.getBoundingClientRect();
                return [e.dataset.memoryId,e.offsetWidth,e.offsetHeight,
                  r.left,r.top,r.right,r.bottom,
                  document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e];
            })""")
            safe=47 if phone and browser.browser_type.name=="chromium" else 0
            for key,tw,th,l,t,r,b,hit in bounds:
                assert min(tw,th)>=43 and l>=safe-.6 and r<=w-safe+.6 and t>=0 and b<=h+1 and hit,(w,h,key,(tw,th,l,t,r,b,hit))
            for key in group if all_open else group[:1]:
                loc=page.locator(f'{TILE}[data-memory-id="{key}"]')
                meta=page.evaluate("(id)=>LOVE_DATA.months.flatMap(m=>m.memories).find(m=>m.id===id)",key)
                assert meta and meta['src']
                (loc.tap if phone else loc.click)()
                page.wait_for_selector("#memory-modal:visible")
                selector="#mem-video" if meta["type"]=="video" else "#mem-img"
                item=page.locator(selector)
                assert item.get_attribute("src")==meta["src"],(key,item.get_attribute('src'),meta)
                assert item.evaluate("e=>getComputedStyle(e).objectFit")=="contain"
                tap(page,"#btn-mem-close",phone)
                page.wait_for_selector("#memory-modal",state="hidden")
                opened+=1
            if len(found)==total: break
            before=group[0]
            assert go.is_visible(),group
            (go.tap if phone else go.click)()
            page.wait_for_function(f"""arg=>document.querySelector("{TILE}")?.dataset.memoryId!==arg""",arg=before)
        assert len(found)==total==59,(groups,found)
        if phone:
            old=ids(page)
            page.set_viewport_size({"width":390,"height":844})
            page.wait_for_selector("#rotate-overlay:visible")
            page.set_viewport_size({"width":w,"height":h})
            page.wait_for_selector("#rotate-overlay",state="hidden")
            page.wait_for_function(f"""arg=>Array.from(document.querySelectorAll("{TILE}")).some(el=>el.dataset.memoryId===arg)""",arg=old[0])
        tap(page,GALLERY,phone)
        assert page.locator(".finale-gallery-tile").count()==59
        tap(page,"#btn-close-finale-gallery",phone)
        tap(page,"#btn-open-letter",phone)
        page.wait_for_selector("#letter-body:visible")
        tap(page,"#btn-letter-epilogue",phone)
        page.wait_for_selector(".epilogue-overlay canvas:visible")
        assert not errors,errors
        print(f"{browser.browser_type.name} {w}x{h}: page sizes {groups}; {opened} exact originals opened; 59 IDs; safe touch targets, rotation, gallery, letter and epilogue PASS")

def capture(browser,pw,url,out,height):
    ctx,page=setup(browser,pw,844,height,"no-preference",True)
    with ctx:
        out.mkdir(parents=True,exist_ok=True)
        page.goto(url+"?story=all&screen=finale")
        page.wait_for_selector(TILE+":visible",state="attached")
        frames=[]; times=[]
        for i in range(20):
            shot=page.screenshot(scale="css",type="png")
            frames.append(Image.open(io.BytesIO(shot)).convert("RGB")); times.append(time.monotonic())
            if i==12: frames[-1].save(out/f"fotoserdtse-iphone-{height}.jpg",quality=95)
            page.wait_for_timeout(95)
        vfx=page.evaluate("window.PhotoHeartVfx.inspect()")
        assert vfx["active"] and vfx["paints"]>=10 and vfx["photoCount"]>0 and vfx["bloomCount"]>0,vfx
        assert vfx["resolution"][0]*vfx["resolution"][1] <= 1050000,vfx
        assert frames[1].tobytes()!=frames[10].tobytes()
        page.locator(TILE).first.tap()
        page.wait_for_function("window.PhotoHeartVfx.inspect().modal && !window.PhotoHeartVfx.inspect().active")
        page.wait_for_selector("#memory-modal:visible")
        assert page.evaluate("window.PhotoHeartVfx.inspect().tapBursts")>0
        page.locator("#btn-mem-close").tap()
        page.wait_for_function("window.PhotoHeartVfx.inspect().active && !window.PhotoHeartVfx.inspect().modal")
        frames[0].save(out/f"fotoserdtse-effekty-{height}.gif",save_all=True,append_images=frames[1:],duration=[max(25,round((b-a)*1000)) for a,b in zip(times,times[1:])]+[120],loop=0,optimize=True)
        print("Neutral screenshot and animated capture:",out)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--engine",choices=("chromium","webkit"),default="chromium")
    p.add_argument("--height",type=int,choices=(300,390))
    p.add_argument("--all",action="store_true",help="Actually open all 59 items directly from the heart.")
    p.add_argument("--capture",type=Path,help="Capture screenshot and animation with locally generated neutral images.")
    args=p.parse_args()
    cache=Path(gettempdir())/"dot-iphone13-playwright"
    if cache.exists(): os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH",str(cache))
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=ROOT)) as srv,sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        url=f"http://127.0.0.1:{srv.server_port}/"
        try:
            with (pw.webkit.launch() if args.engine=="webkit" else pw.chromium.launch(channel="chrome")) as br:
                if args.capture: capture(br,pw,url,args.capture,args.height or 390)
                else:
                    for h in (args.height,) if args.height else (390,300):
                        native_path(br,pw,url,844,h,args.all,False)
        finally:
            srv.shutdown()

