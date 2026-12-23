"""Verify the shipped farm animal atlas, mounting and the offline fallback on a touch viewport."""
import argparse
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def run(page, url, browser, evidence):
    fixture = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="styles.css"><link rel=stylesheet href="seasons.css"><script src="seasons.js"></script><body></body>'
    page.route('**/__garden_art__',lambda r: r.fulfill(content_type='text/html;charset=utf-8',body=fixture))
    errors = []
    requests = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    def asset(route):
        requests.append(route.request.url)
        if len(requests)==1: route.fulfill(status=404,content_type='text/plain',body='Fixture: offline art')
        else: route.continue_()
    page.route('**/media/sprites/archive-farm-animals.png',asset)
    page.add_init_script("""
      window.artRows={}; window.drawnWithoutAtlas=0; window.crisp=true; window.coopOverlaps=0;
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(im, ...a) {
        if (im instanceof HTMLImageElement && im.src.endsWith('/archive-farm-animals.png')) {
          const row = a[1]/32; window.artRows[row] = (window.artRows[row]||0) | (1 << (a[0]/32));
          if ([0,1,2,3,4,8,9,10,11,12,13].includes(row) && this._farmGround) {
            const m=this.getTransform(), x=m.e-this._farmGround.e, y=m.f-this._farmGround.f;
            if (x>=47*16 && x<53*16 && y>=14*16 && y<17*16) window.coopOverlaps++;
          }
          window.crisp = window.crisp && !this.imageSmoothingEnabled;
        } else if (this.canvas.closest('#season-scene')) {
          window.drawnWithoutAtlas++;
          if (im instanceof HTMLImageElement && im.src.includes('farm-reference-back.')) { this._farmGround=this.getTransform(); window.groundSeen=true; }
        }
        return draw.call(this,im,...a);
      };""")
    page.goto(url+'/__garden_art__')
    assert not requests, 'Farm art requested before opening the farm'
    def open_farm():
        page.evaluate('Seasons.openDacha({storage:localStorage}) && true')
        root=page.locator('#season-scene')
        page.locator('#season-scene[data-layout="archive"]').wait_for()
        root.focus()
        return root
    root=open_farm()
    page.wait_for_function('window.drawnWithoutAtlas>100')
    assert len(requests)==1 and not page.evaluate('Object.keys(artRows).length')
    root.locator('[data-role=back]').tap()
    root=open_farm()
    page.wait_for_function('Object.keys(artRows).length>=6')
    # Aim towards the stable with real directional keys. Stop when the actual context
    # hint offers mounting; do not jump to coordinates or synthesize the mounted state.
    def hold(keys,ms):
        for k in keys: page.keyboard.down(k)
        try: page.wait_for_timeout(ms)
        finally:
            for k in keys: page.keyboard.up(k)
    page.get_by_role('button',name='Места',exact=True).tap()
    page.locator('.dacha-places').get_by_role('button',name='Лошадь',exact=True).tap()
    page.wait_for_function("document.querySelector('.dacha-use-btn').getAttribute('aria-label').includes('лошад')",timeout=12000)
    root.locator('.dacha-use-btn').tap(force=True)
    hold(('ArrowRight',),320)
    hold(('ArrowDown',),340)
    hold(('ArrowUp',),360)
    hold(('ArrowRight',),240)
    if evidence: page.screenshot(path=str(ROOT/'docs'/'evidence'/f"farm-native-horse-{browser}-844x{page.viewport_size['height']}.png"),scale='css')
    for row in (16,17):
        assert page.evaluate(f'Boolean(window.artRows[{row}])'), ('no mounted direction',row)
    root.locator('.dacha-use-btn').tap(force=True)
    # A normal walking camera pan towards the farmyard; screenshot contains no album media.
    page.get_by_role('button',name='Места',exact=True).tap()
    page.locator('.dacha-places').get_by_role('button',name='Курятник',exact=True).tap()
    page.wait_for_function("document.querySelector('.dacha-use-btn').getAttribute('aria-label').includes('погладить')",timeout=15000)
    page.wait_for_timeout(450)
    if evidence: page.screenshot(path=str(ROOT/'docs'/'evidence'/f"farm-native-yard-{browser}-844x{page.viewport_size['height']}.png"),scale='css')
    rows=page.evaluate('window.artRows')
    for i in [0,2,4,5,6,7,18]:
        assert str(i) in rows,(i,rows)
    assert rows['5'].bit_count()>1 and (rows['18'] | rows['16'] | rows['17']).bit_count()>1
    assert page.evaluate('window.crisp && window.groundSeen && window.coopOverlaps===0') and not errors and len(requests)==2,(errors,requests)
    root.locator('[data-role=back]').tap()
    open_farm();page.wait_for_timeout(150)
    assert len(requests)==2
    print(json.dumps(dict(browser=browser,view=page.viewport_size,dpr=page.evaluate('devicePixelRatio'),rows=rows,requests=len(requests),js_errors=errors,offline_fallback=True,coop_overlaps=page.evaluate('window.coopOverlaps'))))
def main():
    a=argparse.ArgumentParser();a.add_argument('--height',type=int,choices=[285,390],default=390);a.add_argument('--browser',choices=['chromium','webkit'],default='chromium');a.add_argument('--evidence',action='store_true');args=a.parse_args()
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));http.daemon_threads=True
    threading.Thread(target=http.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=getattr(pw,args.browser).launch()
            ctx=b.new_context(**{**pw.devices['iPhone 13'],'viewport':{'width':844,'height':args.height},'screen':{'width':844,'height':args.height}})
            run(ctx.new_page(),f'http://127.0.0.1:{http.server_port}',args.browser,args.evidence)
            b.close()
    finally: http.shutdown();http.server_close()
if __name__=='__main__':main()
