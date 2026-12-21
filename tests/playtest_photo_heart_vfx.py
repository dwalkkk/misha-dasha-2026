"""Photo-heart effects browser regression. Exports only neutral fixture images."""
from http.server import ThreadingHTTPServer
import io
from pathlib import Path
import threading
import time
import zlib

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "evidence" / "photo-heart"
CANVAS = "#heart-stage > canvas.photo-heart-vfx-surface"
INSPECT = "PhotoHeartVfx.inspect()"


def neutral_image(path):
    palettes = [
        ((55, 85, 109), (186, 152, 144), (220, 202, 177)),
        ((52, 94, 92), (131, 167, 162), (228, 213, 170)),
        ((112, 80, 107), (162, 143, 175), (214, 181, 156)),
        ((113, 90, 72), (163, 134, 97), (235, 203, 140)),
        ((54, 75, 99), (97, 150, 179), (202, 215, 187)),
    ]
    n = zlib.crc32(path.encode())
    a, b, c = palettes[n % len(palettes)]
    im = Image.new("RGB", (192, 128), a)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 192, 72), fill=b)
    x = 26 + n % 127
    d.ellipse((x - 12, 14, x + 12, 38), fill=c)
    d.polygon([(0, 98), (44, 49), (83, 91), (136, 55), (192, 112), (192, 128), (0, 128)], fill=a)
    near = tuple(max(0, v - 19) for v in a)
    d.polygon([(0, 110), (33, 99), (81, 117), (144, 91), (192, 105), (192, 128), (0, 128)], fill=near)
    out = io.BytesIO()
    im.save(out, format="PNG")
    return out.getvalue()


def setup(browser, profile, url):
    page = browser.new_page(**profile)
    page.add_init_script("Object.defineProperty(navigator,'standalone',{configurable:true,value:true})")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    for glob in ("**/media/thumbs/**", "**/media/photos/**"):
        page.route(glob, lambda route: route.fulfill(status=200, content_type="image/png", body=neutral_image(route.request.url)))
    page.goto(f"{url}?story=all&screen=finale&touch=1", wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady===true && !!window.PhotoHeartVfx")
    page.wait_for_selector(CANVAS)
    page.wait_for_function(f"{INSPECT}.photoCount > 4")
    return page, errors


def measure_canvas(page):
    return page.locator(CANVAS).evaluate("""canvas => {
      const ext = PhotoHeartVfx.inspect().exclusion;
      const ctx = canvas.getContext("2d");
      const d = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const sx = canvas.width/canvas.clientWidth, sy = canvas.height/canvas.clientHeight;
      let outside=0, inside=0;
      for(let y=0;y<canvas.height;y+=4)for(let x=0;x<canvas.width;x+=4) {
        if(d[(y*canvas.width+x)*4+3]<8) continue;
        const px=x/sx, py=y/sy;
        if(px>ext.x+3 && py>ext.y+3 && px<ext.x+ext.w-3 && py<ext.y+ext.h-3) inside++;
        else outside++;
      }
      return {inside,outside,area:canvas.width*canvas.height,hit:getComputedStyle(canvas).pointerEvents};
    }""")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    s = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(channel="chrome", headless=True)
            profile = dict(pw.devices["iPhone 13 landscape"])
            profile.pop("default_browser_type", None)
            profile.update(viewport={"width": 844, "height": 390}, screen={"width": 844, "height": 390})
            url = f"http://127.0.0.1:{s.server_port}/index.html"
            page, errors = setup(br, profile, url)
            page.wait_for_function(f"{INSPECT}.bloomCount>=2 && {INSPECT}.activeParticles>=12")
            out = measure_canvas(page)
            assert out["inside"] == 0 and out["outside"] >= 40 and out["area"] <= 1_060_000 and out["hit"] == "none", out
            assert page.evaluate("[innerWidth,innerHeight,devicePixelRatio]") == [844,390,3]
            page.screenshot(path=str(OUT / "vfx-iphone13-neutral.png"))
            a = page.evaluate(INSPECT)
            page.wait_for_timeout(330)
            b = page.evaluate(INSPECT)
            assert 3 <= b["paints"] - a["paints"] <= 19, (a, b)
            assert b["activeParticles"] <= 102, b

            page.locator(".story-heart-tile").first.tap()
            page.wait_for_selector("#memory-modal:not(.hidden)")
            page.wait_for_function(f"{INSPECT}.modal && !{INSPECT}.active && {INSPECT}.tapBursts>=1")
            stopped = page.evaluate(INSPECT)["paints"]
            page.wait_for_timeout(200)
            assert page.evaluate(INSPECT)["paints"] == stopped
            page.keyboard.press("Escape")
            page.wait_for_function(f"!{INSPECT}.modal && {INSPECT}.active")

            page.emulate_media(reduced_motion="reduce")
            page.wait_for_function(f"{INSPECT}.reduced && !{INSPECT}.active")
            first = page.locator(CANVAS).evaluate("c => c.toDataURL()")
            page.wait_for_timeout(240)
            assert page.locator(CANVAS).evaluate("c => c.toDataURL()") == first
            assert measure_canvas(page)["inside"] == 0
            page.screenshot(path=str(OUT / "vfx-iphone13-reduced-neutral.png"))
            page.emulate_media(reduced_motion="no-preference")
            page.wait_for_function(f"{INSPECT}.active")

            page.locator("#btn-finale-map").tap()
            page.wait_for_selector("#screen-map.active")
            page.wait_for_function(f"!{INSPECT}.active")
            assert not page.locator(CANVAS).is_visible()
            assert not errors, errors
            page.close()

            page, errors = setup(br, {"viewport": {"width": 1440, "height": 810}}, url)
            page.wait_for_function(f"{INSPECT}.bloomCount>=2 && {INSPECT}.activeParticles>=12")
            assert measure_canvas(page)["inside"] == 0
            page.screenshot(path=str(OUT / "vfx-desktop-neutral.png"))
            assert not errors, errors
            br.close()
    finally:
        s.shutdown()
    print("PASS: perimeter pixel exclusion, assembly, touch opens memory, modal/hidden pause, reduced motion, iPhone 13 and desktop.")
