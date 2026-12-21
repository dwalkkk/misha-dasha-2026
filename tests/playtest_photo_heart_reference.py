'''Finale shape and tap coverage; opt-in legacy oracle; synthetic-only media.'''
import argparse
import io
import math
import os
import statistics
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from playtest_map import OUT_DIR, QuietHandler, ThreadingHTTPServer


CARD = '#heart-stage .heart-polaroid, #heart-stage [data-heart-card]'
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'


def synthetic_assets():
    colors = ['#a15e81', '#ba8157', '#6c9b9d', '#4d7193',
              '#876494', '#8d9474', '#7890a0', '#b57f72']
    assets = []
    for color in colors:
        im = Image.new('RGB', (42, 42), color)
        d = ImageDraw.Draw(im)
        d.ellipse((26, 6, 36, 16), fill='#f5cb91')
        d.polygon([(0, 34), (15, 14), (33, 34), (42, 23), (42, 42), (0, 42)], '#41485c')
        d.polygon([(4, 36), (22, 24), (36, 37), (42, 34), (42, 42), (0, 42)], '#735466')
        out = io.BytesIO()
        im.save(out, format='PNG')
        assets.append(out.getvalue())
    return assets


def normalized_reference_curve():
    raw = []
    for k in range(801):
        a = k * math.tau / 800
        x = 16 * math.sin(a) ** 3
        y = -(13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))
        raw.append((x, y))
    xs, ys = zip(*raw)
    return [((x - min(xs)) / (max(xs) - min(xs)), (y - min(ys)) / (max(ys) - min(ys))) for x, y in raw]


def verify_curve(points):
    xs, ys = zip(*points)
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    assert h >= 90 and 1.03 <= w / h <= 1.19, (w, h)
    q = [((x - min(xs)) / w, (y - min(ys)) / h) for x, y in points]
    ref = normalized_reference_curve()
    error = [min(math.dist(p, r) for r in ref) for p in q]
    assert statistics.mean(error) < 0.020 and max(error) < 0.063, error
    gap = min(math.dist((0.5, 0.48), p) for p in q)
    assert gap > 0.21, ('a picture strayed into the hollow heart center', gap)
    segments = list(zip(points, points[1:] + points[:1]))
    pitches = [math.dist(a, b) for a, b in segments]
    assert sum(a[0] * b[1] - b[0] * a[1] for a, b in segments) > 0, 'clockwise ordering changed'
    assert statistics.median(pitches) > 4
    assert max(pitches) < 1.30 * statistics.median(pitches), pitches
    return (round(w, 1), round(h, 1), round(statistics.mean(error), 4))


def check_legacy(browser, url, w, h, assets, engine):
    mobile = w < 1000
    opts = dict(viewport={'width': w, 'height': h}, device_scale_factor=3 if mobile else 1,
                has_touch=mobile, is_mobile=mobile)
    if mobile:
        opts['user_agent'] = IPHONE
    ctx = browser.new_context(**opts)
    page = ctx.new_page()
    page.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Never fetch or print the person's original photo, video or thumbnail.
    for folder in ('photos', 'thumbs', 'videos'):
        page.route(f'**/media/{folder}/**', lambda r: r.fulfill(
            status=200, content_type='image/png',
            body=assets[sum(r.request.url.split('/')[-1].encode()) % len(assets)],
        ))
    page.goto(f'{url}/?story=all&touch=1&screen=finale', wait_until='domcontentloaded')
    page.wait_for_function('window.__mdBootReady===true')
    page.wait_for_function('(selector)=>document.querySelectorAll(selector).length===59', arg=CARD)
    page.wait_for_timeout(3150)
    cards = page.locator(CARD)
    order_matches = page.evaluate(r'''selector => {
      const expected = [...LOVE_DATA.months.flatMap(m => m.memories || []), ...(LOVE_DATA.extraPhotos || [])].filter(m => m && m.src);
      const thumb = m => m.thumb || (/^media\/(photos|videos)\//i.test(m.src)
        ? 'media/thumbs/' + m.src.split('/').pop().replace(/\.[^.]+$/, '') + '.jpg' : m.src);
      const path = v => new URL(v, location.href).pathname;
      return [...document.querySelectorAll(selector)].every((el, i) => {
        const image = el.querySelector('img');
        return image && expected[i] && path(image.getAttribute('src')) === path(thumb(expected[i]));
      });
    }''', CARD)
    assert order_matches, 'Polaroids no longer use the original source order and thumbnails'

    def positions():
        return cards.evaluate_all('''cards=>cards.map(el=>{
            const r=el.getBoundingClientRect();
            return [r.left+r.width/2,r.top+r.height/2];
        })''')
    before = positions()
    shape = verify_curve(before)
    assert all(0 <= x <= w and 0 <= y <= h for x, y in before), 'photo center outside viewport'
    page.wait_for_timeout(720)
    after = positions()
    verify_curve(after)
    motion = [math.dist(a, b) for a, b in zip(before, after)]
    assert statistics.median(motion) > 4, ('contour is static after the entrance', motion)
    direction = sum((b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1]) > 0
                    for a, b, c in zip(before, after, before[1:] + before[:1]))
    assert direction >= 53, ('orbit moves in a different direction', direction)
    assert not errors, errors
    page.screenshot(path=str(Path(OUT_DIR) / f'photo-heart-reference-{engine}-{w}x{h}.png'), scale='css')
    print(f'[{engine} {w}x{h}] 59 cards, hollow contour {shape}, moving {statistics.median(motion):.2f}px/0.72s')
    ctx.close()



def responsive_facts(cards):
    return cards.evaluate_all(r'''cards => {
      const expected = [...LOVE_DATA.months.flatMap(m => m.memories || []), ...(LOVE_DATA.extraPhotos || [])].filter(m => m && m.src);
      const thumb = m => m.thumb || (/^media\/(photos|videos)\//i.test(m.src)
        ? 'media/thumbs/' + m.src.split('/').pop().replace(/\.[^.]+$/, '') + '.jpg' : m.src);
      const path = v => new URL(v, location.href).pathname;
      return cards.map(c => {
        const r = c.getBoundingClientRect();
        const i = Number(c.dataset.memoryIndex);
        const pic = c.querySelector('img');
        return { i, x:r.x, y:r.y, w:r.width, h:r.height,
          thumb: expected[i] && pic && path(pic.getAttribute('src')) === path(thumb(expected[i])) };
      });
    }''')


def metrics(cards, w, h):
    assert all(c['thumb'] for c in cards), 'thumbnail source does not match the card memory'
    assert all(c['w'] >= 44 and c['h'] >= 44 for c in cards), 'tap target below 44 CSS pixels'
    for i, a in enumerate(cards):
        assert a['x'] >= -1 and a['y'] >= -1 and a['x'] + a['w'] <= w + 1 and a['y'] + a['h'] <= h + 1
        for b in cards[i+1:]:
            dx = min(a['x'] + a['w'], b['x'] + b['w']) - max(a['x'], b['x'])
            dy = min(a['y'] + a['h'], b['y'] + b['h']) - max(a['y'], b['y'])
            assert dx <= 0.3 or dy <= 0.3, 'overlapping targets on heart'
    xs = [p['x'] + p['w'] * 0.5 for p in cards]
    ys = [p['y'] + p['h'] * 0.5 for p in cards]
    span = (max(xs)-min(xs), max(ys)-min(ys))
    normalized = [((x-min(xs))/span[0], (y-min(ys))/span[1]) for x,y in zip(xs,ys)]
    midline_top = [(abs(x-.5),y) for x,y in normalized if y < .51]
    notch = min(midline_top, default=(1,0))
    bottom = [x for x,y in normalized if y >= .993]
    assert 1.10 < span[0] / span[1] < 2.14, ('heart too flat', span)
    assert notch[0] < .04 and .17 < notch[1] < .42, ('central notch absent', notch)
    assert len(bottom) <= 3 and all(abs(x-.5) < .12 for x in bottom), ('pointed tip absent', bottom)
    assert min(math.dist((.5,.51),p) for p in normalized) > .20, 'filled center'
    mirror = [min(math.dist((1-x,y),p) for p in normalized) for x,y in normalized]
    assert statistics.mean(mirror) < .065, ('asymmetric lobes', mirror)
    return span


def check_responsive(browser, url, w, h, assets, engine):
    mobile = w < 1000
    opts = dict(viewport={'width': w, 'height': h}, device_scale_factor=3 if mobile else 1,
                has_touch=mobile, is_mobile=mobile)
    if mobile:
        opts['user_agent'] = IPHONE
    ctx = browser.new_context(**opts)
    page = ctx.new_page()
    page.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    for folder in ('photos','thumbs','videos'):
        page.route(f'**/media/{folder}/**', lambda r: r.fulfill(
            status=200, content_type='image/png',
            body=assets[sum(r.request.url.split('/')[-1].encode()) % len(assets)],
        ))
    page.goto(f'{url}/?story=all&touch=1&screen=finale', wait_until='domcontentloaded')
    page.wait_for_function('window.__mdBootReady===true')
    stage = page.locator('#heart-stage')
    cards = stage.locator('.heart-polaroid')
    cards.first.wait_for()
    pages = int(stage.get_attribute('data-heart-page-count'))
    first = responsive_facts(cards)
    shape = metrics(first, w, h)
    entrance = cards.evaluate_all("arr => arr.map(c=>c.style.getPropertyValue('--heart-delay'))")
    assert len(set(entrance)) > 2, 'entrance animation no longer staggers the cards'
    page.wait_for_timeout(1250)
    if mobile:
        assert responsive_facts(cards) == first, 'touch targets shift after entry'
    page.screenshot(path=str(Path(OUT_DIR) / f'photo-heart-reference-{engine}-{w}x{h}.png'), scale='css')
    visited=[]
    for i in range(pages):
        facts = responsive_facts(cards)
        metrics(facts, w, h)
        visited.extend(c['i'] for c in facts)
        if i+1 < pages:
            switch=page.locator('#btn-heart-next')
            if mobile:
                switch.tap()
            else:
                switch.click()
            page.wait_for_function("n=>document.querySelector('#heart-stage').dataset.heartPage===String(n)",arg=i+2)
    assert visited == list(range(59)), visited
    if not mobile:
        assert pages == 1, 'desktop should show all 59 together'
    if mobile:
        cards.first.tap()
    else:
        cards.first.click()
    page.locator('#memory-modal').wait_for(state='visible')
    assert not errors, errors
    print(f'[{engine} {w}x{h}] shape={shape[0]:.1f}×{shape[1]:.1f}, pages={pages}, 59 ordered, card opens')
    ctx.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--legacy-root', type=Path, help='Read-only original reference checkout')
    args = parser.parse_args()
    check = check_legacy if args.legacy_root else check_responsive
    os.makedirs(OUT_DIR, exist_ok=True)
    cache = Path(os.environ.get('TEMP', '')) / 'dot-iphone13-playwright'
    if cache.exists():
        os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(cache))
    if args.legacy_root:
        class ReferenceHandler(SimpleHTTPRequestHandler):
            def log_message(self, *_):
                pass
        handler = partial(ReferenceHandler, directory=str(args.legacy_root))
    else:
        handler = QuietHandler
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}'
    try:
        assets = synthetic_assets()
        with sync_playwright() as pw:
            chromium = pw.chromium.launch(channel='chrome', headless=True, args=['--disable-gpu'])
            for w, h in ((1920, 1080), (844, 390), (844, 285)):
                check(chromium, url, w, h, assets, 'chromium')
            chromium.close()
            if os.environ.get('PHOTO_HEART_WEBKIT') == '1':
                webkit = pw.webkit.launch(headless=True)
                for w, h in ((844, 390), (844, 285)):
                    check(webkit, url, w, h, assets, 'webkit')
                webkit.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
