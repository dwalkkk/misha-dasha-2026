"""Source crop days and legacy harvest persistence. Operates the shipped controls on localhost.
Existing planted beds are seeded as a QA save; all watering, sleep, harvest and regrowth use actual touches."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,argparse,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
def check(pw,engine,height,url):
    b=getattr(pw,engine).launch()
    p=b.new_page(**{**pw.devices['iPhone 13'],'viewport':dict(width=844,height=height),'screen':dict(width=844,height=height)})
    p.set_default_timeout(12000)
    p.route('**/__growth__',lambda r:r.fulfill(content_type='text/html;charset=utf-8',body='<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="seasons.css"><script src="seasons.js"></script><body></body>'))
    # Read-only observation of the canvas transform; no gameplay state or random clocks are altered.
    p.add_init_script("""const realDraw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(i,...a) {
        if(i.src?.includes('farm-reference-back.')){const m=this.getTransform();window.view={x:-m.e,y:-m.f,w:this.canvas.width,h:this.canvas.height};}
        return realDraw.call(this,i,...a);
      };""")
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'/__growth__')
    start={'day':1,'beds':[0]*8,'harvest':0,'plots':{'19,13':{'crop':'strawberry','watered':False,'stage':3}}}
    # Use rows of tiles which were already on the pre-migration 10×6 open field.
    # Three other plants have exactly one night left; an unwatered pumpkin must never advance.
    for i,(crop,n) in enumerate([('carrot',3),('sunflower',8),('pumpkin',13),('pumpkin',13)],1):
        start['plots'][str(19+i)+',13']=dict(crop=crop,age=n-1,watered=False,stage=2)
    p.evaluate("g=>localStorage.setItem('md2026_garden_v1',JSON.stringify(g))",start)
    p.evaluate("Seasons.openDacha({storage:localStorage}) && true")
    p.locator('#season-scene[data-layout="archive"]').wait_for()
    def saved():return p.evaluate("JSON.parse(localStorage.getItem('md2026_garden_v1'))")
    def approach():
        p.get_by_role('button',name='Места',exact=True).tap()
        p.locator('.dacha-places').get_by_role('button',name='Поле',exact=True).tap()
        p.wait_for_function("view && Math.abs(view.x+view.w/2-(47.5*16))<5 && Math.abs(view.y+view.h*(innerHeight<=305?.65:.68)-(26.5*16))<5")
    def tile(i):
        # The destination stays in the camera safe region while it follows the character.
        xy=p.evaluate("""i=>{const r=document.querySelector('.dacha-canvas').getBoundingClientRect();
          return {x:r.x+((47+i+.5)*16-view.x)*r.width/view.w, y:r.y+((26+.5)*16-view.y)*r.height/view.h}}""",i)
        p.touchscreen.tap(xy['x'],xy['y'])
    read="const g=JSON.parse(localStorage.getItem('md2026_garden_v1'));"
    def water(i):
        p.locator('.dacha-native-slot[data-slot="2"]').tap();tile(i)
        p.wait_for_function("i=>{"+read+"return g.plots[(19+i)+',13'].watered}",arg=i)
    def harvest(i,num):
        p.locator('.dacha-native-slot[data-slot="3"]').tap();tile(i)
        p.wait_for_function("n=>{"+read+"return g.harvest===n}",arg=num)
    def sleep():
        p.get_by_role('button',name='Места',exact=True).tap()
        p.locator('.dacha-places').get_by_role('button',name='Следующий день',exact=True).tap()
        p.locator('.farm-sleep-confirm').get_by_role('button',name='Спать',exact=True).tap()
        p.wait_for_function("!document.querySelector('.dacha-fade').classList.contains('is-on')")
    approach();harvest(0,1)
    assert saved()['plots']['19,13']['age']==4
    for i in [0,1,2,3]: water(i)
    sleep()
    g=saved()
    assert [g['plots'][f'{19+i},13']['age'] for i in range(5)]==[5,3,8,13,12],g
    for i in [1,2,3]:harvest(i,i+1)
    for i in range(3):water(0);sleep()
    harvest(0,5)
    assert saved()['plots']['19,13']['age']==4 and saved()['basket']==5
    p.locator('[data-role=back]').tap()
    p.unroute('**/__growth__')
    assert not errors,errors
    print(json.dumps(dict(browser=engine,height=height,dpr=p.evaluate('devicePixelRatio'),legacy='intact',carrot=3,sunflower=8,pumpkin=13,strawberry_regrow=4,unwatered='unchanged',harvest=5,errors=errors)))
    b.close()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--browser',choices=['webkit','chromium'],default='chromium');a.add_argument('--height',type=int,default=390);o=a.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT))) as http:
        http.daemon_threads=True;threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:check(pw,o.browser,o.height,'http://127.0.0.1:'+str(http.server_port))
        finally:http.shutdown()
