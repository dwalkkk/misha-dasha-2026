'''Raster regression for the route 30 hand-drawn native sprite.'''
import threading

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer


def main():
    srv = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', headless=True, args=['--disable-gpu'])
            page = browser.new_page(viewport={'width': 1024, 'height': 768})
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{srv.server_port}/?story=all&screen=map')
            page.wait_for_function('window.__mdBootReady === true')
            data = page.evaluate(r'''
            () => {
              const P = PixelSprites;
              const c = document.createElement('canvas');
              c.width = 540;
              c.height = 210;
              const ctx = c.getContext('2d', { willReadFrequently: true });
              ctx.imageSmoothingEnabled = false;
              const frame = (left, doorOpen) => {
                ctx.clearRect(0, 0, c.width, c.height);
                ctx.save();
                ctx.scale(2, 2);
                P.drawMarshrutka30(ctx, 130, 92, 3, left, 0, { skipLabel: true, doorOpen });
                ctx.restore();
                return ctx.getImageData(0, 0, c.width, c.height).data;
              };
              const closed = frame(false, 0);
              const open = frame(false, 1);
              const mirrored = frame(true, 0);
              const rgbAt = (rgba, x, y) => {
                const i = (y * c.width + x) * 4;
                return (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
              };
              const geometry = P.getMarshrutka30Geometry(130, 92, 3, false);
              let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
              let fineEdges = 0, doorChanged = 0, doorLeak = 0, signPixels = 0;
              for (let y = 1; y < c.height; y++) for (let x = 1; x < c.width; x++) {
                const i = (y * c.width + x) * 4;
                const current = rgbAt(closed, x, y);
                if (closed[i+3] >= 240) {
                  x0 = Math.min(x, x0); x1 = Math.max(x, x1);
                  y0 = Math.min(y, y0); y1 = Math.max(y, y1);
                  if (x % 6 === 5 && closed[i-1] >= 240 && current !== rgbAt(closed, x-1, y)) fineEdges++;
                  if (current === 0xece9ad) signPixels++;
                }
                if (current !== rgbAt(open, x, y)) {
                  if (x >= 350 && x <= 401 && y >= 43 && y <= 177) doorChanged++;
                  else doorLeak++;
                }
              }
              const sampleDigit = (rgba, start) => Array.from({length: 5}, (_, y) =>
                Array.from({length: 7}, (_, x) => rgbAt(rgba, start + x * 3 + 1, 184 + (-42 + y) * 3 + 1) === 0xd9f56f ? '1' : '0').join(''));
              return {geometry, bounds: [x0, y0, x1, y1], fineEdges, doorChanged, doorLeak, signPixels,
                routeRight: sampleDigit(closed, 260 + 50 * 3),
                routeLeft: sampleDigit(mirrored, 260 - 57 * 3)};
            }''')
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
    g = data['geometry']
    assert (g['boardX'], g['boardY'], g['standY'], g['doorW'], g['doorH']) == (187, 83, 122, 18, 60), g
    x0, y0, x1, y1 = data['bounds']
    assert x0 >= 2 * g['x0'] and x1 < 2 * g['x1'] and y0 >= 2 * g['roofY'] and y1 < 2 * g['y1'], data
    assert data['fineEdges'] > 500, 'Native half-step detail was lost'
    assert data['doorChanged'] > 400 and not data['doorLeak'], data
    assert data['signPixels'] > 150, data
    digits = ['1110111', '0010101', '1110101', '0010101', '1110111']
    assert data['routeRight'] == data['routeLeft'] == digits, data
    assert not errors, errors
    print(f"Native bus geometry, fine pixels ({data['fineEdges']} edges), readable mirrored route, and localized door animation passed.")


if __name__ == '__main__':
    main()
