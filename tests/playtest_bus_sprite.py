'''Raster regression for Route 30: supplied 104x44 sheet at 2wu, with the original boarding API.'''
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
            async () => {
              const P = PixelSprites;
              await P.nanoWorld.preload();
              const source=P.nanoWorld.image('bus');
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
              let nativeEdges = 0, offGridEdges = 0, doorChanged = 0, doorLeak = 0;
              for (let y = 1; y < c.height; y++) for (let x = 1; x < c.width; x++) {
                const i = (y * c.width + x) * 4;
                const current = rgbAt(closed, x, y);
                if (closed[i+3] >= 240) {
                  x0 = Math.min(x, x0); x1 = Math.max(x, x1);
                  y0 = Math.min(y, y0); y1 = Math.max(y, y1);
                  if (closed[i-1] >= 240 && current !== rgbAt(closed, x-1, y)) {
                    if (x % 4 === 0) nativeEdges++; else offGridEdges++;
                  }
                }
                if (current !== rgbAt(open, x, y)) {
                  if (x >= 350 && x <= 401 && y >= 43 && y <= 177) doorChanged++;
                  else doorLeak++;
                }
              }
              // Compare the actual PNG's seven-column route display in both directions;
              // the body mirrors, the digits don't. The old 1.5wu procedural bus is not a valid match.
              const native=document.createElement('canvas'); native.width=104;native.height=44;
              const n=native.getContext('2d',{willReadFrequently:true});n.drawImage(source,0,0);
              const art=n.getImageData(88,10,7,3).data;
              const digits=Array.from({length:21},(_,i)=>(art[i*4]<<16)|(art[i*4+1]<<8)|art[i*4+2]);
              const sample=(rgba,start)=>digits.map((_,i)=>rgbAt(rgba,start+4*(i%7)+1,52+4*Math.floor(i/7)+1));
              return {geometry,bounds:[x0,y0,x1,y1],nativeEdges,offGridEdges,doorChanged,doorLeak,digits,
                routeRight:sample(closed,400),routeLeft:sample(mirrored,92)};
            }''')
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
    g = data['geometry']
    assert (g['boardX'], g['boardY'], g['standY'], g['doorW'], g['doorH']) == (187, 83, 122, 18, 60), g
    x0, y0, x1, y1 = data['bounds']
    assert x0 >= 2 * g['x0'] and x1 < 2 * g['x1'] and y0 >= 2 * g['roofY'] and y1 < 2 * g['y1'], data
    assert data['nativeEdges'] > 500 and data['offGridEdges'] == 0, data
    assert data['doorChanged'] > 400 and not data['doorLeak'], data
    assert len(set(data['digits'])) >= 2
    assert data['routeRight'] == data['routeLeft'] == data['digits'], data
    assert not errors, errors
    print(f"Original boarding geometry, 2wu grid ({data['nativeEdges']} edges), both route displays and animated doors passed.")


if __name__ == '__main__':
    main()
