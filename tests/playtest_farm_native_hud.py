"""Native farm UI hit targets, source rendering and direct touch navigation on iPhone.
Real tap and pointer events; no injected player pose, crop outcome or other game state."""
import argparse, functools, json, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
def check(pw,engine,height,url,evidence):
    with getattr(pw,engine).launch() as b:
        with b.new_context(**{**pw.devices['iPhone 13'],'viewport':dict(width=844,height=height),'screen':dict(width=844,height=height)}) as c:
            p=c.new_page(); p.set_default_timeout(12000)
            if engine=='chromium':
                cdp=c.new_cdp_session(p)
                cdp.send('Emulation.setSafeAreaInsetsOverride',{'insets':{'left':47,'right':47,'top':0,'bottom':21}})
            errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            p.route('**/__native_hud__',lambda r:r.fulfill(content_type='text/html;charset=utf-8',body='<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel=stylesheet href="seasons.css"><script src="seasons.js"></script><body></body>'))
            p.add_init_script("""window.draws={}; const orig=CanvasRenderingContext2D.prototype.drawImage;
              CanvasRenderingContext2D.prototype.drawImage=function(i,...a) {
                if(i.src?.includes('farm-reference-')){const name=i.src.split('/').pop().split('?')[0];draws[name]=(draws[name]||0)+1;
                  if(name.includes('-back.')){const m=this.getTransform();window.view={x:-m.e,y:-m.f,w:this.canvas.width,h:this.canvas.height};window.peopleFeet=[];}
                  if(name.includes('-people.')&&window.view){const m=this.getTransform();peopleFeet.push([m.e+view.x,m.f+view.y]);}}
                return orig.call(this,i,...a);
              };""")
            p.goto(url+'/__native_hud__')
            def open_farm():
                p.evaluate("Seasons.openDacha({storage:localStorage}) && true")
                return p.locator('#season-scene.native-farm-hud[data-people="archive"]')
            root=open_farm(); root.wait_for()
            p.wait_for_function("draws['farm-reference-people.png']>0")
            def saved():return p.evaluate("JSON.parse(localStorage.getItem('md2026_garden_v1'))")
            assert root.locator('.dacha-native-slot').count()==12
            assert root.locator('.dacha-native-slot:is(button)').count()==7
            assert not root.locator('.admire-wake').is_visible()
            assert not root.locator('.dacha-joy').is_visible()
            assert root.locator('footer').inner_text().strip()=='0'
            assert root.locator('.native-date').inner_text()=='День 1'
            assert root.locator('.native-money').inner_text()=='0'
            assert root.locator('.native-water-amount').inner_text()=='12/12'
            def targets():
                for el in root.locator('footer button,header button').all():
                    r=el.bounding_box()
                    assert min(r['width'],r['height'])>=44 and 0<=r['x'] and r['x']+r['width']<=844 and r['y']+r['height']<=height+1,r
                return True
            assert targets()
            root.locator('button[data-slot="4"]').tap()
            assert root.locator('button[data-slot="4"]').get_attribute('aria-pressed')=='true'
            assert root.locator('footer button[aria-pressed=true]').count()==1
            def route(name):
                root.locator('.dacha-places-toggle').tap()
                root.locator('.dacha-places').get_by_role('button',name=name,exact=True).tap()
            route('Поле')
            # Field origin from the map's authored homestead geometry; only transform observation used for direct tap.
            p.wait_for_function("view && Math.abs(view.x+view.w/2-(47.5*16))<5 && Math.abs(view.y+view.h*(innerHeight<=305?.65:.68)-(26.5*16))<5",timeout=14000)
            def tap_tile(tx,ty):
                xy=p.evaluate("""([tx,ty])=>{const r=document.querySelector('.dacha-canvas').getBoundingClientRect();
                  return {x:r.x+((tx+.5)*16-view.x)*r.width/view.w,y:r.y+((ty+.5)*16-view.y)*r.height/view.h}}""",[tx,ty])
                p.touchscreen.tap(xy['x'],xy['y'])
            tap_tile(48,26)
            p.wait_for_function("JSON.parse(localStorage.getItem('md2026_garden_v1')).plots['20,13']?.crop==='strawberry'")
            # Turn optional source joystick on; move and release.
            root.locator('.dacha-places-toggle').tap()
            root.get_by_role('button',name='Джойстик: выкл.',exact=True).tap()
            root.locator('.dacha-places-toggle').tap()
            joy=root.locator('.dacha-joy');r=joy.bounding_box();assert min(r['width'],r['height'])>=44
            x=r['x']+r['width']/2;y=r['y']+r['height']/2
            before=p.evaluate('view.x')
            if engine=='chromium':
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x+20,'y':y}]})
                cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+28,'y':y}]})
                p.wait_for_timeout(500);cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else:
                p.mouse.move(x+18,y);p.mouse.down();p.mouse.move(x+28,y);p.wait_for_timeout(500);p.mouse.up()
            p.wait_for_timeout(750)
            after=p.evaluate('view.x')
            assert after>before+8,(before,after)
            p.wait_for_timeout(500)
            assert abs(p.evaluate('view.x')-after)<3,('drift after release',before,after,p.evaluate('view.x'))
            root.locator('.dacha-places-toggle').tap()
            root.get_by_role('button',name='Джойстик: вкл.',exact=True).tap()
            root.locator('.dacha-places-toggle').tap()
            assert not joy.is_visible()
            # Sleep cancel is never destructive; direct day advancement through confirmation.
            route('Следующий день')
            root.locator('.farm-sleep-confirm').get_by_role('button',name='Отмена',exact=True).tap()
            assert saved()['day']==1
            route('Следующий день')
            root.locator('.farm-sleep-confirm').get_by_role('button',name='Спать',exact=True).tap()
            p.wait_for_function("!document.querySelector('.dacha-fade').classList.contains('is-on')")
            assert saved()['day']==2
            route('Сесть вдвоём')
            p.wait_for_function("document.querySelector('#season-scene').classList.contains('is-admiring')")
            assert not root.locator('footer').is_visible() and root.locator('.admire-wake').is_visible()
            p.wait_for_function("peopleFeet?.length===2 && peopleFeet.every(a=>a[1]<288)")
            if evidence:root.screenshot(path=str(ROOT/'docs'/'evidence'/f'farm-native-bench-seated-v127-{engine}-844x{height}.png'),scale='css')
            root.locator('.admire-wake').tap()
            p.wait_for_function("document.querySelector('.dacha-use-btn').getAttribute('aria-label')==='Встать'")
            root.locator('.dacha-use-btn').tap()
            p.wait_for_function("document.querySelector('.dacha-use-btn').getAttribute('aria-label')!=='Встать'")
            p.wait_for_function("peopleFeet?.length===2 && peopleFeet.every(a=>a[1]>=304)")
            if evidence: root.screenshot(path=str(ROOT/'docs'/'evidence'/f'farm-native-bench-standing-v127-{engine}-844x{height}.png'),scale='css')
            feet=p.evaluate('peopleFeet')
            root.locator('button[data-slot="3"]').tap();tap_tile(53,20)
            p.wait_for_function("old=>peopleFeet?.length===2 && peopleFeet.every(a=>a[1]>old+8)",arg=feet[0][1])
            assert p.evaluate('peopleFeet[0][1]')>feet[0][1]+8,feet
            p.set_viewport_size(dict(width=390,height=844));p.wait_for_timeout(300)
            p.set_viewport_size(dict(width=844,height=height));p.wait_for_timeout(300)
            assert targets() and saved()['day']==2
            if evidence:
                root.screenshot(path=str(ROOT/'docs'/'evidence'/f'farm-native-hud-v127-{engine}-844x{height}.png'),scale='css')
            root.locator('[data-role=back]').tap(); root=open_farm();root.wait_for()
            assert saved()['plots']['20,13']['crop']=='strawberry' and saved()['day']==2
            assert not root.locator('.dacha-joy').is_visible()
            assert not errors,errors
            print(json.dumps(dict(browser=engine,size=[844,height],dpr=p.evaluate('devicePixelRatio'),native_slots=12,selected_seed='strawberry',joystick_pixels=after-before,save_reopen=True,rotate=True,cancel_sleep=True,bench_rest=True,errors=errors,source_draws=p.evaluate('draws'))),flush=True)
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--browser',choices=['webkit','chromium'],default='chromium');a.add_argument('--height',type=int,default=390);a.add_argument('--evidence',action='store_true');o=a.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT))) as http:
        http.daemon_threads=True;threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:check(pw,o.browser,o.height,'http://127.0.0.1:'+str(http.server_port),o.evidence)
        finally:http.shutdown()
