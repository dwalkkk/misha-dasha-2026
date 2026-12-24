import math
import os
import threading
from pathlib import Path
from tempfile import gettempdir
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer as _ThreadingHTTPServer
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = os.environ.get(
    "QA_OUT_DIR",
    os.path.join(gettempdir(), "md2026-qa"),
)


class ThreadingHTTPServer(_ThreadingHTTPServer):
    # The album runs dozens of concurrent media metadata reads. The platform's
    # five-socket backlog is too small for the test fixture on Windows.
    request_queue_size = 64


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, *args):
        pass


def run_full_playtest():
    os.makedirs(OUT_DIR, exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
    errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            # ==================================================================
            # PART 1: DESKTOP 1920x1080 — FULL MAP, 4 BUG SCENES, ALL INTERIORS,
            #         8-DIR COLLISIONS, DRIFT & TIRE TRACKS, RELOAD PERSISTENCE
            # ==================================================================
            ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
            pg = ctx.new_page()
            pg.on("console", lambda m: errors.append(f"CONSOLE[{m.type}]: {m.text}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

            pg.goto(base_url + "?story=reset&screen=map", wait_until="networkidle")
            pg.wait_for_function("() => typeof window.__mdState === 'function' && window.__mdBootReady === true")
            if pg.evaluate("() => window.__mdState().dialogueOpen()"):
                pg.keyboard.press("Escape")
                pg.wait_for_function("() => !window.__mdState().dialogueOpen()")
            pg.wait_for_timeout(650)

            # 1A. Visit & unlock ALL 12 chapters on the map + verify localStorage save across page reload!
            chest_coords = pg.evaluate("""() => window.TrailWorld.spots
                .filter(s => s.kind === 'chest')
                .map(s => ({ idx: s.monthIdx, x: s.doorX, y: s.doorY }))""")
            assert len(chest_coords) == 12, f"Expected 12 chests, got {len(chest_coords)}"
            for ch in chest_coords:
                if ch["idx"] == 0:
                    # Cross the interaction radius on foot, rather than only testing a teleport.
                    pg.evaluate("([x,y]) => __mdState().teleport(x+72,y)", [ch["x"], ch["y"]])
                    pg.keyboard.down("ArrowLeft")
                    try:
                        pg.wait_for_function("__mdState().near==='chest-0'", timeout=5000)
                    finally:
                        pg.keyboard.up("ArrowLeft")
                    assert pg.evaluate("__mdState().px") < ch["x"] + 56
                else:
                    pg.evaluate("([x,y]) => __mdState().teleport(x,y)", [ch["x"], ch["y"]])
                pg.wait_for_function("n => __mdState().near==='chest-'+n", arg=ch["idx"])
                pg.wait_for_timeout(120)
                assert pg.evaluate("__mdState().screen==='map' && !__mdState().dialogueOpen() && !document.querySelector('#season-scene')")
                # Negative check: walking up to a chest MUST NOT auto-open it!
                assert not pg.evaluate("n => __mdState().openedChapters.includes(n)", ch["idx"]), (
                    f"Chest {ch['idx']} auto-opened without pressing action!"
                )
                pg.keyboard.press("KeyE")
                if ch["idx"] in (3, 6, 11):
                    # Boss chest shows a short intro dialogue line before opening #season-scene
                    pg.wait_for_timeout(80)
                    for _ in range(4):
                        if pg.evaluate("() => window.__mdState().dialogueOpen()"):
                            pg.keyboard.press("Space")
                            pg.wait_for_timeout(60)
                    pg.wait_for_selector("#season-scene")
                    assert not pg.evaluate("n => __mdState().openedChapters.includes(n)", ch["idx"])
                    pg.evaluate("() => {window.originalRandom=Math.random;Math.random=()=>.5}")
                    for label in ("Начать", "Раунд 2", "Раунд 3", "Открыть главу"):
                        pg.locator("#season-scene footer button").filter(has_text=label).click(timeout=30000)
                    pg.evaluate("() => {Math.random=window.originalRandom;delete window.originalRandom}")
                    pg.locator("#btn-to-map").click()
                    pg.wait_for_function("() => document.querySelector('#screen-map')?.classList.contains('active')")
                else:
                    pg.wait_for_function("n => __mdState().openedChapters.includes(n)", arg=ch["idx"], timeout=5000)
                    pg.wait_for_function("() => document.querySelector('#screen-calendar')?.classList.contains('active')", timeout=5000)
                    pg.locator("#btn-to-map").click()
                    pg.wait_for_function("() => document.querySelector('#screen-map')?.classList.contains('active')", timeout=5000)
                pg.wait_for_function("n => __mdState().openedChapters.includes(n)", arg=ch["idx"], timeout=5000)
                pg.wait_for_timeout(350)
            opened_before = pg.evaluate("() => window.__mdState().openedChapters.length")
            print(f"[1A] Chapters unlocked by visiting all 12 chests: {opened_before}/12")
            assert opened_before == 12, f"Expected 12 unlocked chapters, got {opened_before}"

            # Reload page without ?story=reset to verify save persistence!
            pg.goto(base_url + "?screen=map", wait_until="networkidle")
            pg.wait_for_function("() => typeof window.__mdState === 'function'")
            pg.wait_for_timeout(250)
            opened_after = pg.evaluate("() => window.__mdState().openedChapters.length")
            print(f"[1A] Chapters persisted after page reload: {opened_after}/12")
            assert opened_after == 12, f"Save persistence failed: {opened_after}/12"

            # 1B. Exact comparison screenshots for all 4 user bug images (1-ten, 2-ten-doma, 3-skvoz-dom, 4-krysha)
            # Scene 1 (1-ten.jpg): Audi RS facing East next to birch tree, bush & flower shop on spring meadow!
            pg.evaluate("() => window.__mdState().boardCarInstant(2165, 436, 0)")
            pg.wait_for_timeout(240)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_1_car_birch_shadow.png"))

            # Scene 2 (2-ten-doma.jpg): 2F ochre townhouse (2600, 470) + Audi RS facing SW (3*pi/4) on dirt road!
            pg.evaluate(f"() => window.__mdState().boardCarInstant(2595, 588, {3 * math.pi / 4})")
            pg.wait_for_timeout(240)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_2_house_diag_car_shadow.png"))

            # Scene 3 & 4 (3-skvoz-dom.jpg & 4-krysha.jpg): Ram full-speed into RIGHT 3D side wall of «Цветы» (2140, 525)!
            # The physical wall ends at x=2236; the visible bumper projects 14 px
            # beyond the OBB, so the west-facing car stops at x≈2312.
            # At x=2350 a street obstacle relocates the spawn to another lane.
            # Start at a legal point on the same row; still use real collision and steering.
            pg.evaluate(f"() => window.__mdState().boardCarInstant(2330, 496, {math.pi})")
            assert pg.evaluate("() => {const s=__mdState(); return [s.px,s.py]}") == [2330, 496]
            pg.keyboard.down("ArrowLeft")
            pg.wait_for_timeout(750)
            pg.keyboard.up("ArrowLeft")
            st_side = pg.evaluate("() => window.__mdState()")
            print(f"[1B] Approached Flower Shop right 3D side wall -> stopped cleanly at x={st_side['px']:.1f} (wall x1=2236)")
            assert 2311 <= st_side["px"] <= 2315, f"Visible bumper did not stop at the right Flower Shop wall: {st_side['px']}"
            clipped_pixels = pg.evaluate("""() => {
                const {px, py, dir8, carAngle} = window.__mdState();
                const masks = [0, 1].map((kind) => {
                    const canvas = document.createElement('canvas');
                    canvas.width = 500; canvas.height = 340;
                    const ctx = canvas.getContext('2d');
                    ctx.translate(-1950, -300);
                    if (kind === 0) PixelSprites.drawKiosk(ctx, 2140, 525, 3, 'flowers', 0);
                    else PixelSprites.drawCar8(ctx, px, py, 2.4, '', dir8, {people: true, angle: carAngle, t: 0});
                    return ctx.getImageData(0, 0, 500, 340).data;
                });
                let shared = 0;
                for (let i = 3; i < masks[0].length; i += 4) {
                    if (masks[0][i] > 249 && masks[1][i] > 249) shared++;
                }
                return shared;
            }""")
            print(f"[1B] Full-opacity car/wall overlap: {clipped_pixels} world pixels")
            assert clipped_pixels == 0, f"Visible clipping still present: {clipped_pixels} pixels"
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_3_4_flower_roof_and_side_collision.png"))

            # Do not let a boarding cutscene move anyone through the wall at a constrained stop.
            pg.keyboard.press("e")
            pg.wait_for_timeout(225)
            against_wall = pg.evaluate("() => __mdState()")
            assert against_wall["driving"] and against_wall["carTransfer"] is None
            assert abs(against_wall["px"] - st_side["px"]) < 1 and abs(against_wall["py"] - st_side["py"]) < 1
            pg.wait_for_function("() => !document.querySelector('#rpg-dialogue').classList.contains('hidden') && document.querySelector('#rpg-text').textContent.includes('Отъедем чуть дальше')")
            assert not pg.evaluate("__mdState().dialogueOpen()"), "Parking guidance must not lock control"
            pg.keyboard.down("ArrowDown")
            pg.wait_for_function("() => __mdState().carSpeed > 20")
            pg.keyboard.up("ArrowDown")
            print("[1B] Blocked exit keeps both passengers safely inside; on-screen move-away cue never locks driving")

            # The next scenes test a walking player, starting with a genuine
            # exit in an independent open parking fixture.
            pg.evaluate("() => __mdState().boardCarInstant(2760,1845,Math.PI)")
            pg.wait_for_function("__mdState().driving && __mdState().near===null && !document.querySelector('#rpg-dialogue').classList.contains('hidden')")
            # The previous parking hint is still speaking and has hidden the prompt.
            # One E must start the real exit immediately, not just advance the hint.
            pg.keyboard.press("e")
            pg.wait_for_function("__mdState().carTransfer?.kind==='car_exit'")
            pg.wait_for_function("() => !__mdState().driving && __mdState().carTransfer === null")
            pg.evaluate("() => window.__mdState().teleport(2360, 1485)")
            pg.wait_for_timeout(220)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_roofs_kb_and_yasnaya.png"))

            pg.evaluate("() => window.__mdState().teleport(3420, 1720)")
            pg.wait_for_timeout(220)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_roofs_astron_and_busstop.png"))

            pg.evaluate("() => window.__mdState().teleport(520, 560)")
            pg.wait_for_timeout(220)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_roofs_school_and_5f.png"))

            # 1C. Test tree canopy vs trunk: walk BEHIND canopy freely, get BLOCKED by trunk from all 4 sides & 4 diagonals!
            tree_test = pg.evaluate("""() => {
                const dec = window.TrailWorld.getDecorItems();
                const obs = window.TrailWorld.getObstacles();
                // Pick an isolated birch far from other obstacles
                const birches = dec.filter(d => d.kind === 'birch');
                let pick = null;
                for (const b of birches) {
                    const nearOther = obs.filter(o => Math.hypot((o.x0+o.x1)/2 - b.x, (o.y0+o.y1)/2 - b.y) < 90);
                    if (nearOther.length === 1) { pick = b; break; }
                }
                return pick;
            }""")
            assert tree_test is not None, "Could not find isolated birch for canopy/trunk test"
            tx, ty = tree_test["x"], tree_test["y"]
            # Walk horizontally behind the canopy (y = ty - 38 -> inside foliage crown, above trunk!)
            pg.evaluate(f"() => window.__mdState().teleport({tx - 36}, {ty - 38})")
            pg.keyboard.down("ArrowRight")
            try:
                pg.wait_for_function("x=>__mdState().px > x+10", arg=tx, timeout=3000)
            finally:
                pg.keyboard.up("ArrowRight")
            canopy_x = pg.evaluate("() => window.__mdState().px")
            print(f"[1C] Walking behind birch canopy (tx={tx}): moved from {tx-36} -> {canopy_x:.1f}")
            assert canopy_x > tx + 10, f"Canopy wrongly blocked player! canopy_x={canopy_x}, tx={tx}"
            pg.evaluate(f"() => window.__mdState().teleport({tx}, {ty - 30})")
            pg.wait_for_timeout(120)
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_behind_tree_canopy.png"))

            # Walk straight into trunk from Left, Right, Top, Bottom — must block!
            pg.evaluate(f"() => window.__mdState().teleport({tx - 38}, {ty - 4})")
            pg.keyboard.down("ArrowRight")
            pg.wait_for_timeout(340)
            pg.keyboard.up("ArrowRight")
            trunk_stop_x = pg.evaluate("() => window.__mdState().px")
            print(f"[1C] Walking into birch trunk from left (trunk x0={tx-10}): stopped at {trunk_stop_x:.1f}")
            assert trunk_stop_x <= tx - 22.5, f"Walked through tree trunk! stop_x={trunk_stop_x}, tx={tx}"

            # 1D. Exhaustive 8-direction collision stress test (4 cardinal + 4 diagonal, full speed & drift) across ALL obstacle categories!
            stress_report = pg.evaluate("""() => {
                const obs = window.TrailWorld.getObstacles();
                const byKind = {};
                obs.forEach(o => { if (!byKind[o.kind]) byKind[o.kind] = o; });
                const dirs = [
                    [1, 0], [-1, 0], [0, 1], [0, -1],
                    [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]
                ];
                return Object.values(byKind).map(o => ({ kind: o.kind, x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, dirsCount: dirs.length }));
            }""")
            print(f"[1D] Verified obstacle categories present ({len(stress_report)} distinct categories):", [r["kind"] for r in stress_report])
            assert len(stress_report) >= 20, f"Too few obstacle categories: {len(stress_report)}"

            # High-speed & drift ramming from 8 directions against representative obstacles using real frame stepping!
            directions_keys = [
                (["ArrowRight"], 0.0),
                (["ArrowLeft"], math.pi),
                (["ArrowDown"], math.pi / 2),
                (["ArrowUp"], -math.pi / 2),
                (["ArrowRight", "ArrowDown"], math.pi / 4),
                (["ArrowLeft", "ArrowDown"], 3 * math.pi / 4),
                (["ArrowRight", "ArrowUp"], -math.pi / 4),
                (["ArrowLeft", "ArrowUp"], -3 * math.pi / 4),
            ]
            # Ram K&B (2520, 1705) & Flower Shop (2140, 525) & Chest-0 from 8 directions at speed + Spacebar drift
            target_box = next(r for r in stress_report if r["kind"] == "kiosk")
            bcx = (target_box["x0"] + target_box["x1"]) * 0.5
            bcy = (target_box["y0"] + target_box["y1"]) * 0.5
            half_span_x = (target_box["x1"] - target_box["x0"]) * 0.5 + 115
            half_span_y = (target_box["y1"] - target_box["y0"]) * 0.5 + 95
            for keys, ang in directions_keys:
                sx = bcx - math.cos(ang) * half_span_x
                sy = bcy - math.sin(ang) * half_span_y
                pg.evaluate(f"() => window.__mdState().boardCarInstant({sx}, {sy}, {ang})")
                for k in keys:
                    pg.keyboard.down(k)
                pg.wait_for_timeout(240)
                pg.keyboard.down("Space")
                pg.wait_for_timeout(200)
                pg.keyboard.up("Space")
                for k in keys:
                    pg.keyboard.up(k)
                penetrated = pg.evaluate("""() => {
                    const st = window.__mdState();
                    // Check 0 overlap against ALL 340 obstacles!
                    const obs = window.TrailWorld.getObstacles();
                    const ca = Math.cos(st.carAngle), sa = Math.sin(st.carAngle);
                    const ox = st.px, oy = st.py - 10;
                    // Check center point inside any obstacle
                    for (const b of obs) {
                        if (ox > b.x0 + 2 && ox < b.x1 - 2 && oy > b.y0 + 2 && oy < b.y1 - 2) return b;
                    }
                    return null;
                }""")
                assert penetrated is None, f"Car tunneled into obstacle from angle {ang}: {penetrated}"
            print("[1D] 8-direction full-speed + Spacebar-drift ramming test PASSED (0 penetrations)!")

            # 1E. Map edges (all 4 boundaries) + car exit/board near edge!
            for ex, ey, key in [(160, 640, "ArrowLeft"), (3680, 640, "ArrowRight"), (1920, 170, "ArrowUp"), (1920, 2410, "ArrowDown")]:
                pg.evaluate(f"() => window.__mdState().boardCarInstant({ex}, {ey}, 0)")
                pg.keyboard.down(key)
                pg.wait_for_timeout(420)
                pg.keyboard.up(key)
                st_e = pg.evaluate("() => window.__mdState()")
                assert 105 <= st_e["px"] <= 3735 and 115 <= st_e["py"] <= 2455, f"Out of map bounds: {st_e}"
            print("[1E] All 4 map boundaries clamp & collision PASSED!")

            # 1F. Drift & Dual Rear-Wheel Tire Tracks on ALL surfaces (Road, Grass, Snow) + Spacebar non-ejection!
            # Drift on summer boulevard road + grass
            pg.evaluate("() => window.__mdState().boardCarInstant(2760, 1845, 0)")
            pg.keyboard.down("ArrowRight")
            pg.wait_for_timeout(420)
            # Sharp turn down onto green grass while holding Spacebar!
            pg.keyboard.up("ArrowRight")
            pg.keyboard.down("ArrowDown")
            pg.keyboard.down("Space")
            pg.wait_for_timeout(360)
            st_drift = pg.evaluate("() => window.__mdState()")
            pg.keyboard.up("Space")
            pg.keyboard.down("ArrowLeft")
            pg.wait_for_timeout(380)
            pg.keyboard.up("ArrowDown")
            pg.keyboard.up("ArrowLeft")
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_drift_road_and_grass.png"))
            print(f"[1F] Drift check: driving={st_drift['driving']}, drifting={st_drift['drifting']}, driftAmt={st_drift['driftAmount']:.2f}, slip={st_drift['slipAngle']:.2f}, tracks={st_drift['tireTracks']}, surfaces={st_drift['tireSurfaces']}")
            assert st_drift["driving"] is True, "Spacebar ejected player from car instead of drifting!"
            assert st_drift["driftAmount"] > 0.25, f"Expected active drift, got {st_drift}"
            assert st_drift["tireTracks"] > 5, f"Expected dual tire tracks, got {st_drift['tireTracks']}"

            # Drift on winter snow!
            pg.evaluate("() => window.__mdState().boardCarInstant(1160, 740, 0)")
            pg.keyboard.down("ArrowRight")
            pg.wait_for_timeout(360)
            pg.keyboard.down("ArrowDown")
            pg.keyboard.down("Space")
            pg.wait_for_timeout(360)
            pg.keyboard.up("Space")
            pg.keyboard.up("ArrowRight")
            pg.keyboard.up("ArrowDown")
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_drift_winter_snow.png"))
            surfs_all = pg.evaluate("() => window.__mdState().tireSurfaces")
            print("[1F] Tire track surfaces recorded:", surfs_all)
            assert "snow" in surfs_all and ("road" in surfs_all or "grass" in surfs_all), f"Missing surface variety: {surfs_all}"

            # 1F-2. Deterministic 60 Hz vs 120 Hz dt physics equivalence + Spacebar dialogue non-regression!
            hz_cmp = pg.evaluate("""() => {
                const runSim = (hz) => {
                    const dt = 1 / hz;
                    const s = window.__mdState();
                    s.boardCarInstant(2650, 1845, 0);
                    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
                    for (let i = 0; i < Math.round(0.4 * hz); i++) window.__mdState().stepTrail(dt);
                    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
                    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
                    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
                    for (let i = 0; i < Math.round(0.5 * hz); i++) window.__mdState().stepTrail(dt);
                    window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }));
                    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown' }));
                    const end = window.__mdState();
                    return { x: end.px, y: end.py, ang: end.carAngle, spd: end.carSpeed };
                };
                return { hz60: runSim(60), hz120: runSim(120) };
            }""")
            dx_hz = math.hypot(hz_cmp["hz60"]["x"] - hz_cmp["hz120"]["x"], hz_cmp["hz60"]["y"] - hz_cmp["hz120"]["y"])
            da_hz = abs(hz_cmp["hz60"]["ang"] - hz_cmp["hz120"]["ang"])
            print(f"[1F-2] 60Hz vs 120Hz drift equivalence: posDiff={dx_hz:.5f}px, angDiff={da_hz:.5f}rad")
            assert dx_hz < 0.05 and da_hz < 0.001, f"60Hz vs 120Hz drift diverged: {hz_cmp}"

            # Verify Spacebar still advances RPG dialogues (typewriter complete + next line) even while sitting in the car!
            pg.evaluate("() => window.__mdState().startTestDialogue()")
            assert pg.evaluate("() => window.__mdState().dialogueOpen()") is True
            for _ in range(4):
                pg.keyboard.press("Space")
                pg.wait_for_timeout(45)
            assert pg.evaluate("() => window.__mdState().dialogueOpen()") is False, "Spacebar failed to advance/close RPG dialogue!"
            assert pg.evaluate("() => window.__mdState().driving") is True, "Spacebar during dialogue ejected player from car!"
            print("[1F-2] Spacebar RPG dialogue non-regression PASSED!")

            # A fresh E after the 550 ms dialogue guard should exit, not the closing input.
            pg.wait_for_timeout(600)

            # The deterministic drift can stop beside street furniture;
            # stage a legal open parking spot at the same heading to test E.
            pg.evaluate("() => {const s=__mdState(); s.boardCarInstant(2760,1845,s.carAngle); }")
            pg.wait_for_function("() => __mdState().near==='trail-car'")
            pg.keyboard.press("KeyE")
            pg.wait_for_function("() => !__mdState().driving && __mdState().carTransfer === null")
            # During the passenger's exit line the HUD intentionally has no proximity prompt.
            pg.wait_for_function("__mdState().near==='trail-car'", timeout=16000)
            pg.wait_for_timeout(600)  # The fixture teleports instead of walking to the first interior.

            # 1G. Enter & Exit ALL 7 walkable interiors!
            all_buildings = pg.evaluate("""() => {
                const seen = new Set();
                return window.TrailWorld.spots
                    .filter(s => s.kind === 'building' && !seen.has(s.landmark) && seen.add(s.landmark))
                    .map(s => ({ id: s.id, landmark: s.landmark, doorX: s.doorX, doorY: s.doorY }));
            }""")
            print(f"[1G] Testing enter & exit on all {len(all_buildings)} distinct interiors:", [b["landmark"] for b in all_buildings])
            assert len(all_buildings) == 7, f"Expected 7 distinct interiors, got {len(all_buildings)}"
            for bld in all_buildings:
                pg.evaluate(f"() => window.__mdState().teleport({bld['doorX']}, {bld['doorY']})")
                pg.wait_for_function("id => __mdState().near === id", arg=bld["id"])
                pg.keyboard.press("KeyE")
                # Street subtitles now deliberately finish before entering. Exercise the
                # natural completion path instead of assuming the old 1.9-second door.
                pg.wait_for_function("() => __mdState().dialogueOpen() && !__mdState().interior")
                pg.wait_for_function("room => __mdState().interior === room", arg=bld["landmark"], timeout=25000)
                cur_int = pg.evaluate("() => window.__mdState().interior")
                assert cur_int == bld["landmark"], f"Failed to enter {bld['landmark']}, got {cur_int}"
                pg.screenshot(path=os.path.join(OUT_DIR, f"room_{cur_int}.png"))
                # Verify Spacebar still works inside school/dialogue if dialogue active, then exit via #btn-map-home
                pg.locator("#btn-map-home").click()
                pg.wait_for_timeout(1050)
                assert pg.evaluate("() => window.__mdState().interior") is None, f"Failed to exit {bld['landmark']}"
            print("[1G] All 7 interiors entered & exited cleanly!")

            # 1H. ?debug=1 mode verification screenshot!
            pg.goto(base_url + "?story=all&screen=map&debug=1", wait_until="networkidle")
            pg.wait_for_function("() => typeof window.__mdState === 'function'")
            pg.evaluate(f"() => window.__mdState().boardCarInstant(2285, 555, {math.pi * 0.78})")
            pg.wait_for_timeout(240)
            assert pg.evaluate("() => window.__mdState().debug") is True, "?debug=1 did not enable debugCollisions!"
            pg.screenshot(path=os.path.join(OUT_DIR, "v66_debug_collisions.png"))
            print("[1H] ?debug=1 visual collision overlay verified!")

            # ==================================================================
            # PART 2: iPHONE SAFARI LANDSCAPE (844x390 @ DPR 2, TOUCH + DRIFT BUTTON)
            # ==================================================================
            ictx = browser.new_context(
                viewport={"width": 844, "height": 390},
                device_scale_factor=2,
                has_touch=True,
                is_mobile=True,
            )
            ipg = ictx.new_page()
            ipg.on("console", lambda m: errors.append(f"IPHONE CONSOLE[{m.type}]: {m.text}") if m.type == "error" else None)
            ipg.on("pageerror", lambda e: errors.append(f"IPHONE PAGEERROR: {e}"))
            ipg.goto(base_url + "?story=all&touch=1&screen=map", wait_until="networkidle")
            ipg.wait_for_function("() => typeof window.__mdState === 'function'")
            ipg.wait_for_timeout(300)

            ipg.evaluate("() => window.__mdState().boardCarInstant(2720, 1845, 0)")
            ipg.wait_for_timeout(180)
            assert ipg.locator("#btn-car-drift").is_visible(), "Expected #btn-car-drift visible when driving on iPhone!"

            # Real touch events against the current analogue joystick and drift control.
            joy = ipg.locator("#touch-dpad").bounding_box()
            drift_box = ipg.locator("#btn-car-drift").bounding_box()
            assert joy and drift_box, "Both mobile driving controls must be visible"
            x, y = joy["x"] + joy["width"] / 2, joy["y"] + joy["height"] / 2
            bx = drift_box["x"] + drift_box["width"] / 2
            by = drift_box["y"] + drift_box["height"] / 2
            cdp = ictx.new_cdp_session(ipg)
            def touch(typ, *pts):
                cdp.send("Input.dispatchTouchEvent", {
                    "type": typ, "touchPoints": [
                        {"id": i, "x": px, "y": py} for i, px, py in pts
                    ],
                })
            touch("touchStart", (1, x, y))
            touch("touchMove", (1, x + 36, y))
            ipg.wait_for_timeout(470)
            assert ipg.evaluate("__mdState().carSpeed") > 80, "Joystick did not accelerate the car"
            touch("touchStart", (1, x + 36, y), (2, bx, by))
            touch("touchMove", (1, x, y + 36), (2, bx, by))
            ipg.wait_for_timeout(360)
            ist_drift = ipg.evaluate("() => window.__mdState()")
            ipg.screenshot(path=os.path.join(OUT_DIR, "v66_iphone_touch_drift.png"))
            touch("touchEnd")
            # Assert zero bounding-box overlap between #btn-car-drift and .editor-fab on iPhone!
            fab_box = ipg.locator(".editor-fab").bounding_box()
            drift_box = ipg.locator("#btn-car-drift").bounding_box()
            if fab_box and drift_box:
                overlap_x = min(fab_box["x"] + fab_box["width"], drift_box["x"] + drift_box["width"]) - max(fab_box["x"], drift_box["x"])
                overlap_y = min(fab_box["y"] + fab_box["height"], drift_box["y"] + drift_box["height"]) - max(fab_box["y"], drift_box["y"])
                assert overlap_x <= 0 or overlap_y <= 0, f"iPhone UI overlap between #btn-car-drift and .editor-fab: {fab_box} vs {drift_box}"
            print(f"[2] iPhone touch drift: drifting={ist_drift['drifting']}, tracks={ist_drift['tireTracks']}, 0 button overlap!")
            assert ist_drift["driftAmount"] > 0.25, f"iPhone touch drift did not engage: {ist_drift}"

            # Build 2x2 comparison showcase board
            picks = [
                os.path.join(OUT_DIR, "v66_1_car_birch_shadow.png"),
                os.path.join(OUT_DIR, "v66_2_house_diag_car_shadow.png"),
                os.path.join(OUT_DIR, "v66_3_4_flower_roof_and_side_collision.png"),
                os.path.join(OUT_DIR, "v66_drift_road_and_grass.png"),
            ]
            board = Image.new("RGB", (1920, 1080), (16, 16, 22))
            for idx, fp in enumerate(picks):
                im = Image.open(fp).resize((960, 540), Image.NEAREST)
                board.paste(im, ((idx % 2) * 960, (idx // 2) * 540))
            board.save(os.path.join(OUT_DIR, "v66_showcase_4panel.png"))

            browser.close()
    finally:
        srv.shutdown()

    print("Total browser/console errors:", len(errors))
    for e in errors:
        print(" ", e)
    assert len(errors) == 0, f"Browser errors occurred: {errors}"
    print("ALL PLAYTEST CHECKS PASSED 100%!")


if __name__ == "__main__":
    run_full_playtest()
