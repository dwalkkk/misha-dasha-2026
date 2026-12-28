"""Mobile garden transactions and NPC-facing regression. Isolated localhost, no personal media required."""
import argparse, functools, json, os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
KEY = 'md2026_garden_v1'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def run(page, url, baseline, evidence):
    # Load actual checkout styles and script, without requesting the private album.
    fixture = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="map-ui.css"><link rel="stylesheet" href="story-polish.css"><link rel="stylesheet" href="seasons.css"><script src="seasons.js"></script><body></body>'
    page.route('**/__farm_regression__', lambda route: route.fulfill(content_type='text/html;charset=utf-8', body=fixture))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '/__farm_regression__')
    start = {'day':7, 'harvest':0, 'beds':[5,1,0,0,0,0,0,0], 'bedCrops':['pumpkin']+['carrot']*7, 'water':0,'shipped':0,'coins':0}
    page.evaluate('(v)=>localStorage.setItem("md2026_garden_v1",JSON.stringify(v))', start)
    page.evaluate("""() => {
        localStorage.md2026_dacha_tutorial_v2=JSON.stringify({phase:'closed',unlocked:true,step:6});
        window.cues=[];
        window.__mdPlaySfx=k=>{if(['farm_harvest','farm_ship'].includes(k)) cues.push(k)};
        // Read the actual world-to-screen transform without changing simulation state.
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(src,...args){
            if (this.canvas.matches('.dacha-canvas') && args.length===8 && src.width===1280 && src.height===1040) {
                const m=this.getTransform();
                window.farmView={x:-m.e,y:-m.f};
            }
            return draw.call(this,src,...args);
        };
    }""")
    def openfarm():
        page.evaluate('window.farmView=null')
        page.evaluate('Seasons.openDacha({storage:localStorage}) && true')
        page.locator('#season-scene[data-layout="archive"][data-people="elder"] #dacha-hud').wait_for()
        page.wait_for_function('window.farmView')
    def menu(action):
        page.locator('[data-fh="menu"]').tap()
        page.locator(f'[data-fh="{action}"]').tap()
    def tap_world(x,y):
        point=page.locator('.dacha-canvas').evaluate("""(canvas,[x,y])=>{
            const r=canvas.getBoundingClientRect();
            const px=r.x+(x-farmView.x)*r.width/canvas.width, py=r.y+(y-farmView.y)*r.height/canvas.height;
            return [px,py,document.elementFromPoint(px,py)===canvas];
        }""",[x,y])
        assert point[2],point
        page.touchscreen.tap(*point[:2])
    saved = lambda: page.evaluate('JSON.parse(localStorage.md2026_garden_v1)')
    openfarm()
    page.keyboard.down('ArrowUp'); page.wait_for_timeout(190); page.keyboard.up('ArrowUp')
    page.wait_for_timeout(400)
    if evidence: page.screenshot(path=str(ROOT/'docs'/'evidence'/('farm-north-'+str(page.viewport_size['height'])+'.png')), scale='css')
    # Bring the beds above the toolbar after walking north. The distance walked
    # in 190 ms depends on how many frames the browser managed to render.
    page.keyboard.down('ArrowDown')
    try:
        page.wait_for_function("""() => {
            const canvas = document.querySelector('.dacha-canvas');
            return (19.5*16 - farmView.y) / canvas.height < .60;
        }""", timeout=3500)
    finally:
        page.keyboard.up('ArrowDown')
    page.wait_for_timeout(500)
    # Legacy beds map to the upper-left tile of each 2x2 plot.
    page.locator('[data-fh="tool"][data-value="water"]').tap()
    tap_world(59.5*16,19.5*16)
    page.wait_for_timeout(1800)
    dry = saved()['beds'][1]
    page.locator('[data-fh="tool"][data-value="hand"]').tap()
    tap_world(57.5*16,19.5*16)
    page.wait_for_function('JSON.parse(localStorage.md2026_garden_v1).harvest===1', timeout=6500)
    menu('exit'); openfarm()
    basket = saved().get('basket')
    tap_world(72*16,15.5*16-23)
    page.wait_for_function('JSON.parse(localStorage.md2026_garden_v1).shipped===1', timeout=6500)
    shipped = saved()['shipped']; coins = saved()['coins']
    cues = page.evaluate('window.cues')
    menu('sleep')
    page.locator('[data-fh="confirm-sleep"]').tap()
    page.wait_for_function('JSON.parse(localStorage.md2026_garden_v1).day===8')
    page.keyboard.press('Escape')
    page.locator('#season-scene').wait_for(state='detached')
    openfarm()
    page.evaluate('() => {let g=JSON.parse(localStorage.md2026_garden_v1); g.coins=777; localStorage.md2026_garden_v1=JSON.stringify(g)}')
    page.wait_for_timeout(1500)
    stable = saved()['coins']==777
    result = dict(dry_bed=dry, basket_reopened=basket,shipped=shipped,coins=coins,cues=cues,old_timer_safe=stable, errors=errors,
                  viewport=page.viewport_size,dpr=page.evaluate('devicePixelRatio'))
    print(json.dumps(result,ensure_ascii=True), flush=True)
    if not baseline:
        assert dry == 1 and basket == 1 and shipped == 1 and coins == 65 and stable and cues == ["farm_harvest", "farm_ship"] and not errors, result
        assert '65' in page.locator('.fh-money').inner_text()
    menu('exit')

if __name__ == '__main__':
    a=argparse.ArgumentParser(); a.add_argument('--baseline',action='store_true'); a.add_argument('--evidence',action='store_true'); a.add_argument('--height',type=int,choices=[285,390],default=390); a.add_argument('--browser',choices=['chromium','webkit'],default='chromium'); args=a.parse_args()
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT))); http.daemon_threads=True
    threading.Thread(target=http.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = getattr(pw,args.browser).launch()
            ctx = browser.new_context(**{**pw.devices['iPhone 13'], 'viewport':{'width':844,'height':args.height}, 'screen':{'width':844,'height':args.height}})
            run(ctx.new_page(),f'http://127.0.0.1:{http.server_port}',args.baseline,args.evidence)
            browser.close()
    finally:
        http.shutdown(); http.server_close()
