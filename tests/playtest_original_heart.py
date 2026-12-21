"""Original animated 59-print finale, verified on real browser input and iPhone viewports."""
from functools import partial
from pathlib import Path
import argparse, os, threading
from playwright.sync_api import sync_playwright
from playtest_map import ROOT, ThreadingHTTPServer
from playtest_photo_heart_independent import Handler, setup

CARDS = "#heart-stage > .heart-polaroid"
EVIDENCE = Path(ROOT) / "docs" / "evidence" / "original-heart"

def run(browser, pw, url, w, h):
    phone=w<950
    ctx,page=setup(browser,pw,w,h,"no-preference",False)
    with ctx:
        errors=[]; page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(url+"/?story=all&screen=finale")
        page.wait_for_function(f"document.querySelectorAll('{CARDS}').length===59")
        page.wait_for_function("""() => {
          const cards = document.querySelectorAll('#heart-stage > .heart-polaroid');
          return !cards[0].classList.contains('is-entering') &&
              parseFloat(getComputedStyle(cards[0]).opacity)>.08 &&
              parseFloat(getComputedStyle(cards[58]).opacity)<.05;
        }""")
        page.wait_for_selector("#heart-stage.is-cycling")
        page.wait_for_function(f"Array.from(document.querySelectorAll('{CARDS} img')).every(i=>i.complete && i.naturalWidth)")
        js="""() => {
          const stage=document.querySelector('#heart-stage'), s=stage.getBoundingClientRect();
          const cards=[...stage.children], buttons=[...document.querySelectorAll('#screen-finale button')];
          const bounds = e=>{ const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
          const items=cards.map(e=>({id:e.dataset.memoryId,rect:bounds(e),width:e.offsetWidth,
             pose:[e.style.left,e.style.top,e.style.getPropertyValue('--rot')]}));
          return {stage:bounds(stage),items,buttons:buttons.map(bounds)};
        }"""
        before=page.evaluate(js)
        page.wait_for_timeout(450)
        after=page.evaluate(js)
        assert [x['id'] for x in before['items']]==[x['id'] for x in after['items']]
        assert len({x['id'] for x in after['items']})==59
        assert all(a['pose'][:2]!=b['pose'][:2] and a['pose'][2]!=b['pose'][2]
                   for a,b in zip(before['items'],after['items'])), "photos must continuously orbit and sway"
        assert page.locator(".story-heart-page-nav, .story-heart-tile, .photo-heart-vfx").count()==0
        for info in (before,after):
            sx,sy,sr,sb=info['stage']
            assert sb-sy >= (h-35 if phone else h-220),(w,h,info['stage'])
            for item in info['items']:
                l,t,r,b=item['rect']
                assert l>=sx-1 and t>=sy-1 and r<=sr+1 and b<=sb+1,(w,h,item['id'],item['rect'],info['stage'])
                if phone:
                    assert item['width']>= (25 if h>=380 else 19)
            if phone:
                safe=47 if browser.browser_type.name=="chromium" else 0
                for l,t,r,b in info['buttons']:
                    assert l>=safe and r<=w-safe and b-t>=44
                    assert r<=sx or l>=sr,(w,h,(l,t,r,b),info['stage'])
        assert page.locator("#finale-canvas").evaluate("""c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data).some((v,i)=>i%4===3 && v>0)"""), "original effect layer is empty"
        EVIDENCE.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(EVIDENCE/f"{browser.browser_type.name}-{w}x{h}-orbit.png"))
        ep=page.evaluate("""() => {
          const els=[...document.querySelectorAll('#heart-stage > .heart-card')];
          for (const e of els.slice(12,46)) {
            const r=e.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
            if(document.elementFromPoint(x,y)===e) return [e.dataset.idx,x,y];
          }
        }""")
        idx,x,y=ep
        if browser.browser_type.name=="chromium" and phone:
            cdp=ctx.new_cdp_session(page)
            def touch(event,pts):
                cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':pts})
            touch('touchStart',[{'x':x,'y':y}])
            touch('touchMove',[{'x':x+34,'y':y-21}])
            dragging=page.locator(CARDS+".is-dragging")
            dragging.wait_for()
            card=dragging.get_attribute("data-idx")
            touch('touchEnd',[])
            spring=page.locator(CARDS+f"[data-idx='{card}'].is-springing")
            spring.wait_for()
            spring.wait_for(state="detached")
            assert not page.locator("#memory-modal").is_visible()
        elif not phone:
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+34,y-21,steps=4)
            page.wait_for_selector(CARDS+".is-dragging")
            page.mouse.up()
            page.wait_for_selector(CARDS+".is-springing")
            page.wait_for_selector(CARDS+".is-springing",state="detached")
        # A stable moment for verifying the exact opened media, not just that a modal appeared.
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_timeout(90)
        ep=page.evaluate("""() => {
          for (const el of document.querySelectorAll('#heart-stage > .heart-card')) {
            const b=el.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2;
            if(document.elementFromPoint(x,y)===el) return [el.dataset.memoryId,x,y];
          }
        }""")
        mem_id,x,y=ep
        mem=page.evaluate("id=>LOVE_DATA.months.flatMap(m=>m.memories).find(m=>String(m.id)===id)",mem_id)
        (page.touchscreen.tap if phone else page.mouse.click)(x,y)
        page.wait_for_selector("#memory-modal:visible")
        img=page.locator("#mem-video" if mem["type"]=="video" else "#mem-img")
        assert img.get_attribute("src")==mem["src"]
        assert img.evaluate("e=>getComputedStyle(e).objectFit")=="contain"
        click=lambda s:(page.locator(s).tap if phone else page.locator(s).click)()
        click("#btn-mem-close")
        click("#btn-open-finale-gallery")
        assert page.locator(".finale-gallery-tile").count()==59
        click("#btn-close-finale-gallery")
        if phone:
            page.set_viewport_size({"width":390,"height":844})
            page.wait_for_selector("#rotate-overlay:visible")
            page.set_viewport_size({"width":w,"height":h})
            page.wait_for_selector("#rotate-overlay",state="hidden")
            page.wait_for_function("(h)=>document.querySelector('#heart-stage').clientHeight >= h-35",arg=h)
            assert page.locator(CARDS).count()==59
        click("#btn-open-letter")
        page.wait_for_selector("#letter-body:visible")
        assert not errors,errors
        print(f'{browser.browser_type.name} {w}x{h}: 59 fly in, orbit/sway, safe stage {before["stage"]}, print width {before["items"][0]["width"]}, original effects, exact media, gallery/letter PASS')

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--engine", choices=["chromium","webkit"], default="chromium")
    args=cli.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT))) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            kwargs={"channel":"chrome"} if args.engine=="chromium" else {}
            with getattr(pw,args.engine).launch(**kwargs) as browser:
                widths=[(844,390),(844,300),(844,285)]
                if args.engine=="chromium": widths.append((1366,768))
                for w,h in widths:run(browser,pw,f"http://127.0.0.1:{http.server_port}",w,h)
        http.shutdown()



