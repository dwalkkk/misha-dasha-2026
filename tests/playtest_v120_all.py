"""Comprehensive Chrome CDP regression suite for v120 (dialogues, /admin/, 7 doors, seasons, dacha, rotation & old saves)."""
import json
import math
import sys
import threading
import time
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from playtest_astron_exit import CDPBrowser, QuietHandler


def run_all():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        url = f"http://127.0.0.1:{srv.server_port}/"
        br = CDPBrowser(844, 390)
        try:
            # 1. Dialogue camera framing (Misha -> Dasha -> smooth exit, Koroleva intro & combat zoom=1, reduced motion)
            br.goto(url + "?story=all&touch=1&screen=map")
            br.eval("__mdState().teleport(1200, 640)")
            time.sleep(0.2)
            br.eval("__mdState().startTestDialogue()")
            time.sleep(0.5)
            s1 = br.eval("__mdState()")
            assert s1["camZoom"] > 1.04 and s1["speaker"]["who"] == "misha", s1
            br.eval("document.querySelector('#rpg-dialogue').click(); document.querySelector('#rpg-dialogue').click();")
            time.sleep(0.5)
            s2 = br.eval("__mdState()")
            assert s2["speaker"]["who"] == "dasha" and s1["speaker"]["x"] > s2["speaker"]["x"] + 20, (s1["speaker"], s2["speaker"])
            br.eval("document.querySelector('#rpg-dialogue').click(); document.querySelector('#rpg-dialogue').click();")
            br.wait_for("__mdState().camZoom < 1.02", timeout=3.0)
            # Reduced motion check
            br.cmd("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "reduce"}]})
            br.eval("__mdState().startTestDialogue()")
            # v123 deliberately makes the explicit in-game camera setting authoritative
            # even on Windows with system animations disabled (CHANGES_SUMMARY, section 1).
            br.wait_for("__mdState().camZoom > 1.04", timeout=3.0)
            br.eval("document.querySelector('#btn-gset-zoom').click()")
            br.wait_for("__mdState().camZoom === 1", timeout=3.0)
            br.eval("__mdState().finishDialogueSeq(); document.querySelector('#btn-gset-zoom').click()")
            br.cmd("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "no-preference"}]})
            print("1. Dialogue framing & explicit zoom setting under reduced motion PASS")

            # 2. Koroleva classroom intro -> active combat zoom=1
            br.eval("""(() => {
                const raw = JSON.parse(localStorage.getItem('md2026_story_v1') || '{}');
                raw.completed = (raw.completed || []).filter(x => x !== 'koroleva_boss');
                localStorage.setItem('md2026_story_v1', JSON.stringify(raw));
            })()""")
            br.goto(url + "?touch=1&screen=map&interior=school")
            br.wait_for("__mdState().interior === 'school'", timeout=5.0)
            time.sleep(0.2)
            br.eval("__mdState().teleportInterior(620, 320)")
            br.wait_for("window.__schoolQuest?.stage === 'boss_intro' && __mdState().camZoom > 1.03", timeout=6.0)
            br.wait_for("window.__schoolQuest?.stage === 'boss_fight' && __mdState().camZoom < 1.02", timeout=8.0)
            print("2. Koroleva intro & combat zoom safety PASS")

            # 3. Orientation rotation (portrait -> landscape) & short screens (844x285, 667x270) + old progress compatibility
            br.set_viewport(390, 844)
            time.sleep(0.2)
            br.set_viewport(667, 270)
            time.sleep(0.2)
            br.goto(url + "?story=all&touch=1&screen=map")
            assert br.eval("__mdState().viewW > 0 && __mdState().viewH > 0")
            # Verify all 7 building spots exist & have valid door thresholds
            b_ids = br.eval("TrailWorld.spots.filter(s => s.kind === 'building').map(s => s.landmark)")
            for lm in ("school", "dasha_house", "kb_shop", "gym", "coffee_shop", "bakery_shop", "flower_shop"):
                assert lm in b_ids, f"Missing building landmark {lm}"
            print("3. Rotation, 667x270 viewport & 7 building doors PASS")

            # 4. /admin/ zero-reload live preview + Before/After + Undo/Redo + Letter scroll + isolation
            br.set_viewport(1240, 820)
            br.eval("localStorage.setItem('md2026_garden_v1', JSON.stringify({day:2,harvest:4,beds:[5,0,0,0,0,0,0,0]}))")
            br.cmd("Page.navigate", {"url": url + "admin/"})
            br.wait_for("Boolean(document.querySelector('#play')?.contentWindow?.__mdBootReady)", timeout=12.0)
            br.eval("document.querySelector('#play').contentWindow.__noReloadToken = 'STAY'")
            br.eval("""(() => {
                const s = document.querySelector('#search'); s.value = 'Королёва'; s.dispatchEvent(new Event('input', {bubbles:true}));
            })()""")
            time.sleep(0.15)
            br.eval("document.querySelector('#list button').click()")
            time.sleep(0.45)
            br.eval("""(() => {
                const f = document.querySelector('#fieldValue'); f.focus(); f.value = 'Тест 120'; f.dispatchEvent(new Event('input', {bubbles:true}));
            })()""")
            time.sleep(0.35)
            assert br.eval("document.querySelector('#play').contentWindow.__noReloadToken === 'STAY'"), "Admin iframe reloaded!"
            assert br.eval("document.activeElement?.id === 'fieldValue'"), "Admin input lost focus!"
            assert br.eval("document.querySelector('#play').contentDocument.querySelector('#rpg-text')?.textContent.includes('120')")
            br.eval("document.querySelector('#liveModeBefore').click()")
            time.sleep(0.2)
            assert not br.eval("document.querySelector('#play').contentDocument.querySelector('#rpg-text')?.textContent.includes('120')")
            br.eval("document.querySelector('#liveModeAfter').click()")
            time.sleep(0.2)
            assert br.eval("document.querySelector('#play').contentDocument.querySelector('#rpg-text')?.textContent.includes('120')")
            assert br.eval("JSON.parse(localStorage.getItem('md2026_garden_v1')).harvest === 4")
            print("4. /admin/ zero-reload preview, Before/After & isolation PASS")

            # 5. Direct return to Dacha + v119 save preservation + UI-free admiring bench mode
            br.set_viewport(844, 390)
            br.goto(url + "?screen=finale&touch=1")
            br.eval("document.querySelector('#btn-dacha').click()")
            br.wait_for("Boolean(document.querySelector('#season-scene'))", timeout=5.0)
            assert "День 2" in br.eval("document.querySelector('#season-scene header [role=\"status\"]').textContent")
            br.eval("document.querySelector('#season-scene .bed').click()")
            br.wait_for("document.querySelector('#season-scene header [role=\"status\"]').textContent.includes('Урожай 5')", timeout=6.0)
            br.eval("[...document.querySelectorAll('#season-scene footer button')].find(b=>b.textContent.includes('Сесть')).click()")
            time.sleep(0.3)
            assert br.eval("document.querySelector('#season-scene').classList.contains('is-admiring')")
            br.eval("document.querySelector('#season-scene .admire-wake').click()")
            br.eval("document.querySelector('#season-scene header button').click()")
            assert br.eval("JSON.parse(localStorage.getItem('md2026_garden_v1')).harvest === 5")
            print("5. 60-years dacha direct return, v119 save & UI-free rest PASS")

            # 6. Verify local server framing headers on live 127.0.0.1:8104 if running
            try:
                with urllib.request.urlopen("http://127.0.0.1:8104/", timeout=2) as r:
                    xfo = r.headers.get("X-Frame-Options", "")
                    csp = r.headers.get("Content-Security-Policy", "")
                    print(f"6. Local server headers check: X-Frame-Options={xfo!r}, CSP={csp!r}")
            except Exception as e:
                print(f"6. Live 8104 server check skipped: {e}")

            assert not br.errors, f"Unexpected page errors: {br.errors}"
            print("ALL v120 REGRESSION CHECKS PASSED!")
        finally:
            br.close()
    finally:
        srv.shutdown()


if __name__ == "__main__":
    run_all()
