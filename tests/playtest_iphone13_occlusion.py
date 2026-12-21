'''iPhone 13 viewport regressions in Chromium; no native iOS/WebKit claim.'''
import os
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from playtest_map import OUT_DIR, QuietHandler, ThreadingHTTPServer


def exercise(page, context, height):
    assert page.evaluate(f'innerWidth === 844 && innerHeight === {height} && devicePixelRatio === 3')
    joy = page.locator('#touch-dpad').bounding_box()
    assert joy is not None
    jx = joy['x'] + joy['width'] / 2
    jy = joy['y'] + joy['height'] / 2
    cdp = context.new_cdp_session(page)

    def visit(name, x, y, dx, dy):
        page.evaluate('([a,b]) => __mdState().teleport(a,b)', [x, y])
        page.wait_for_timeout(350)
        cdp.send('Input.dispatchTouchEvent', {
            'type': 'touchStart', 'touchPoints': [{'id': 1, 'x': jx, 'y': jy}],
        })
        cdp.send('Input.dispatchTouchEvent', {
            'type': 'touchMove', 'touchPoints': [{'id': 1, 'x': jx + dx, 'y': jy + dy}],
        })
        page.wait_for_timeout(640)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        page.wait_for_timeout(360)
        pos = page.evaluate('[__mdState().px, __mdState().py]')
        assert abs(pos[0] - x) + abs(pos[1] - y) > 30, (name, height, pos)
        page.screenshot(path=str(Path(OUT_DIR) / f'iphone13-occlusion-{height}-{name}.png'), scale='css')
        return [round(n, 1) for n in pos]

    house = visit('house', 765, 1025, -35, 0)
    forest = visit('forest', 1280, 2350, 0, 35)
    result = page.evaluate(r'''
    () => {
      function sample(ax, ay) {
        const c = document.createElement('canvas');
        c.width = 360;
        c.height = 280;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const camX = ax - 180;
        const camY = ay - 180;
        const anchors = [{ x: ax - 16, y: ay + 2 }, { x: ax + 16, y: ay - 2 }];
        const player = {
          x: ax, y: ay + 1,
          draw(g) {
            g.fillStyle = '#ff01fc';
            for (const p of anchors) g.fillRect(p.x - 5, p.y - 43, 10, 40);
          },
        };
        const options = { hideNpcs: true, scaleX: 1, scaleY: 1 };
        for (let i = 0; i < 20; i++) {
          TrailWorld.draw(ctx, camX, camY, 360, 280, 10 + i / 60, {
            ...options, actors: [{ ...player, revealAnchors: anchors }],
          });
        }
        const reveal = ctx.getImageData(0, 0, 360, 280).data;
        TrailWorld.draw(ctx, camX, camY, 360, 280, 10 + 19 / 60, {
          ...options, actors: [player],
        });
        const plain = ctx.getImageData(0, 0, 360, 280).data;
        let delta = 0;
        let outside = 0;
        for (let y = 0; y < 280; y++) for (let x = 0; x < 360; x++) {
          const i = (y * 360 + x) * 4;
          if (reveal[i] !== plain[i] || reveal[i + 1] !== plain[i + 1] || reveal[i + 2] !== plain[i + 2]) {
            delta++;
            if (x < 138 || x > 221 || y < 115 || y > 187) outside++;
          }
        }
        return { delta, outside };
      }
      return { house: sample(580, 1030), forest: sample(1280, 2450), front: sample(580, 1190) };
    }
    ''')
    assert result['house']['delta'] > 350, result
    assert result['forest']['delta'] > 350, result
    assert result['front']['delta'] == 0, result
    assert all(point['outside'] == 0 for point in result.values()), result
    assert page.evaluate('TrailWorld.isNameOccluded(558,974,1031)===true'), 'Facade leaked player label'
    print(f'[844x{height}@3] touch={house}, {forest}; localized fade: {result}', flush=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', headless=True)
            for height in (390, 300):
                mobile = dict(pw.devices['iPhone 13 landscape'])
                mobile.pop('default_browser_type', None)
                mobile.update(viewport={'width': 844, 'height': height}, device_scale_factor=3)
                ctx = browser.new_context(**mobile)
                page = ctx.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
                page.goto(
                    f'http://127.0.0.1:{srv.server_port}/?story=all&touch=1&screen=map',
                    wait_until='networkidle',
                )
                page.wait_for_function('window.__mdBootReady === true')
                if page.evaluate('__mdState().dialogueOpen()'):
                    page.keyboard.press('Escape')
                page.wait_for_timeout(300)
                exercise(page, ctx, height)
                ctx.close()
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
    assert not errors, errors


if __name__ == '__main__':
    main()
