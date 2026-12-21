"""Tap all six emotes and sample the post-limiter signal in an isolated profile."""
import threading
from pathlib import Path
from tempfile import gettempdir
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/?story=all&touch=1"
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width":844,"height":390}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.add_init_script("""
      window.pitches = [];
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function(target,...args) {
        if (target === this.context.destination && this instanceof DynamicsCompressorNode) {
          const meter = this.context.createAnalyser();
          connect.call(this,meter);
          const samples = new Float32Array(meter.fftSize);
          window.peak = () => {
            meter.getFloatTimeDomainData(samples);
            return Math.max(...samples.map(Math.abs));
          };
        }
        return connect.call(this,target,...args);
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        pitches.push(this.frequency.value);
        return start.apply(this,args);
      };
    """)
    page.goto(base+"&screen=map")
    page.wait_for_function("window.__mdBootReady")
    for count in (3,2,4,2,4,1):
        before = page.evaluate("pitches.length")
        page.tap("#btn-emote")
        # The second bump note is triggered at contact after 450 ms, not on tap.
        page.wait_for_function("n=>pitches.length>=n", arg=before+count, timeout=2500)
        assert page.evaluate("pitches.length") == before+count
        page.wait_for_function("window.peak && peak()>0.001")
        page.wait_for_timeout(450)
    page.tap("#btn-trail-music")
    page.tap("#btn-sound-master")
    page.wait_for_timeout(700)
    assert page.evaluate("peak()") < 0.0001
    page.tap("#btn-sound-master")
    page.tap("#btn-sound-close")
    page.wait_for_function("peak()>0.001")
    for room in ("coffee_shop","bakery_shop","flower_shop","kb_shop","dasha_house"):
        page.goto(base+"&interior="+room)
        page.wait_for_function("s=>window.__mdBootReady && __mdState().interior===s",arg=room)
        page.wait_for_timeout(1500)
        assert page.locator("#hud-city").bounding_box()["height"] < 30
        page.screenshot(path=Path(gettempdir())/f"warm-{room}.png")
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("PASS six touch melodies, post-limiter signal, mute, unmute, compact room labels")
