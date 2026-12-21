"""Regression coverage for the couple's diagonal outfits and stable walking formation."""

import threading
from collections import Counter
from http.server import ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "media" / "sprites" / "characters"


def check_atlases():
    files = sorted(ASSETS.glob("*_diag_32.png"))
    assert len(files) >= 12
    for sheet in files:
        with Image.open(sheet) as source:
            sprite = source.convert("RGBA")
        assert sprite.size == (128, 128), sheet
        # Hair keeps a world-left highlight on both views instead of mirroring the light.
        h = 11 if sheet.stem.startswith("misha") else 10
        for direction in (0, 2):
            for frame in range(4):
                x = frame * 32
                y = direction * 32
                west = sprite.crop((x, y, x + 32, y + h))
                east = sprite.crop((x, y + 32, x + 32, y + 32 + h)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                assert west.tobytes() != east.tobytes(), (sheet, direction, frame, "mirrored hair lighting")
        for direction in range(4):
            for frame in range(4):
                x, y = frame * 32, direction * 32
                cel = sprite.crop((x, y, x + 32, y + 32))
                alpha = cel.getchannel("A")
                assert set(alpha.get_flattened_data()) == {0, 255}, (sheet, direction, frame)
                assert alpha.getbbox()[3] == 30, (sheet, direction, frame, "sole floats")
                if sheet.stem.startswith("misha"):
                    sole = Counter(c[:3] for c in cel.crop((0, 29, 32, 30)).get_flattened_data() if c[3])
                    assert sole and all(max(c) <= 68 for c in sole), (sheet, direction, frame, sole)
    return len(files) * 16


def check_game(browser, url):
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page_errors = []
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.goto(f"{url}?story=reset&screen=map", wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady === true")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
    page.wait_for_function("!__mdState().dialogueOpen()")

    audits = page.evaluate("""() => {
      const sets = [
        ["misha", "winter", {}], ["misha", "spring", {}], ["misha", "summer", {}],
        ["misha", "summer", {top:"tee_white"}], ["misha", "summer", {top:"tee_olive"}],
        ["dasha", "winter", {}], ["dasha", "spring", {}], ["dasha", "summer", {}],
        ["dasha", "spring", {bottom:"boots"}],
        ["dasha", "summer", {top:"crop_white", bottom:"jeans_black"}],
        ["dasha", "winter", {top:"coat_cream", bottom:"boots"}]
      ];
      const diag = ["down_left","down_right","up_left","up_right"];
      const cardinal = ["down","left","right","up"];
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const ctx = c.getContext("2d", {willReadFrequently:true});
      const fail = [];
      let n = 0;
      const loaded = performance.getEntriesByType("resource")
        .filter(x => x.name.includes("_diag_32.png")).length;
      if (loaded < 12) fail.push(["expected diagonal atlases loaded", loaded]);
      for (const [who, season, wardrobeOverride] of sets) {
        for (const d of [...cardinal,...diag]) {
          for (const f of [0,1,2,3,4]) {
            ctx.clearRect(0,0,64,64);
            PixelSprites.drawCharacter(ctx,who,16,20,1,f,season,false,d,{staticFrame:true,wardrobeOverride});
            let lo=64, hi=-1, nPix=0;
            const px=ctx.getImageData(0,0,64,64).data;
            for(let i=3;i<px.length;i+=4) if (px[i]) {
              const y=(i>>2)>>6;
              lo=Math.min(lo,y);hi=Math.max(hi,y);nPix++;
            }
            if (nPix < 100 || Object.is(lo,64) || (diag.includes(d) && hi!==43))
              fail.push([who,season,wardrobeOverride,d,f,nPix,lo,hi]);
            n++;
          }
        }
      }
      return {fail,n};
    }""")
    assert not audits["fail"], audits["fail"]

    page.evaluate("""() => {
      const base = PixelSprites.drawCharacter;
      window._pairInGame = {};
      PixelSprites.drawCharacter = function(ctx,who,x,y,sc,f,s,flip,dir,opts) {
        if (dir === __mdState().dir && sc === 2 && (who === "dasha" || who === "misha")) {
          _pairInGame[who] = {dir,x};
        }
        return base.apply(this, arguments);
      };
      __mdState().teleport(1586,768);
    }""")
    for direction, keys in [("right", ["ArrowRight"]), ("left", ["ArrowLeft"]),
                            ("up_right", ["ArrowUp", "ArrowRight"]), ("up_left", ["ArrowUp", "ArrowLeft"])]:
        page.evaluate("window._pairInGame = {}")
        for key in keys:
            page.keyboard.down(key)
        page.wait_for_function("""d => _pairInGame.dasha?.dir===d && _pairInGame.misha?.dir===d""",
                               arg=direction, timeout=3000)
        pair = page.evaluate("window._pairInGame")
        assert pair["misha"]["x"] - pair["dasha"]["x"] == 32, (direction, pair)
        for key in keys:
            page.keyboard.up(key)

    assert not page_errors, page_errors
    page.close()
    return audits["n"]


if __name__ == "__main__":
    cells = check_atlases()
    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            samples = check_game(browser, f"http://127.0.0.1:{server.server_port}/index.html")
            browser.close()
    finally:
        server.shutdown()
    print(f"PASS: {cells} diagonal atlas cells, {samples} renderer samples, 4 real keyboard heading changes.")
