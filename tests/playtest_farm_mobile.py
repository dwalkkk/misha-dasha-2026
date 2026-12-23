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
    def openfarm():
        page.evaluate('Seasons.openDacha({storage:localStorage}) && true')
        page.locator('#season-scene[data-layout="archive"].native-farm-hud[data-people="archive"]').wait_for()
    def walk_to(name, prompt):
        page.get_by_role('button',name='Места',exact=True).tap()
        page.locator('.dacha-places').get_by_role('button',name=name,exact=True).tap()
        page.wait_for_function("(text)=>document.querySelector('.dacha-use-btn').getAttribute('aria-label').includes(text)",arg=prompt,timeout=14000)
    saved = lambda: page.evaluate('JSON.parse(localStorage.getItem("md2026_garden_v1"))')
    leave = lambda: page.locator('#season-scene [data-role="back"]').tap()
    page.evaluate('() => {window.cues=[]; window.__playUiCue=k=>cues.push(k); window.__playFoley=k=>cues.push(k)}')
    openfarm()
    beds = page.locator('#season-scene .bed')
    page.wait_for_timeout(220)
    def shot(name):
        if evidence: page.screenshot(path=str(ROOT/'docs'/'evidence'/('farm-'+name+'.png')), scale='css')
    # Both elders used to show both eyes walking north (no rear silhouette).
    page.keyboard.down('ArrowUp'); page.wait_for_timeout(190); page.keyboard.up('ArrowUp')
    page.wait_for_timeout(200)
    shot('hud-native-north-'+str(page.viewport_size['height']))
    # Root is modal, with real touch events on moving world-space beds.
    page.get_by_role('button',name='Места',exact=True).tap()
    page.locator('.dacha-places').get_by_role('button',name='Грядки',exact=True).tap()
    page.wait_for_timeout(2300)
    beds.nth(1).tap(force=True)
    page.wait_for_timeout(2000)
    dry = saved()['beds'][1]
    beds.first.tap(force=True)
    page.wait_for_function('JSON.parse(localStorage.getItem("md2026_garden_v1")).harvest===1', timeout=6500)
    leave(); openfarm(); page.wait_for_timeout(200)
    basket = saved().get('basket')
    # Move next to shipping bin, approach by keyboard, then tap real context action.
    walk_to('Ящик отправки','отправить')
    page.locator('.dacha-use-btn').tap(force=True)
    page.wait_for_timeout(100)
    shipped = saved()['shipped']; coins = saved()['coins']
    cues = page.evaluate('window.cues')
    # Launch next-day, leave immediately, reopen & save a newer action: previous session must not write over it.
    page.get_by_role('button',name='Места',exact=True).tap()
    page.locator('.dacha-places').get_by_role('button',name='Следующий день',exact=True).tap()
    page.locator('.farm-sleep-confirm').get_by_role('button',name='Спать',exact=True).tap()
    page.keyboard.press('Escape')
    openfarm()
    page.evaluate('() => {let g=JSON.parse(localStorage.getItem("md2026_garden_v1")); g.coins=777; localStorage.setItem("md2026_garden_v1", JSON.stringify(g))}')
    page.wait_for_timeout(1500)
    stable = saved()['coins']==777
    result = dict(dry_bed=dry, basket_reopened=basket,shipped=shipped,coins=coins,cues=cues,old_timer_safe=stable, errors=errors,
                  viewport=page.viewport_size,dpr=page.evaluate('devicePixelRatio'))
    print(json.dumps(result,ensure_ascii=True), flush=True)
    if not baseline:
        assert dry == 1 and basket == 1 and shipped == 1 and coins == 20 and stable and cues == ["farm_harvest", "farm_ship"] and not errors, result
        assert page.locator('#season-scene header [role="status"]').inner_text().find('Урожай') >= 0
    leave()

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
