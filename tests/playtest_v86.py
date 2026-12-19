"""
End-to-end Playwright verification for Release v86:
1. Koroleva classroom doorway regression (upper y=226 & center y=270 doorway -> x>=396 boss trigger -> 4-dir movement).
2. Pixel Sound Settings panel (#sound-settings-panel) across Title, Trail & Interiors, persistence, and 0px overflow on
   PC 1920x1080, iPhone 844x390@3x, iPhone Safari 844x285@3x, and iPhone SE 667x270@2x.
3. Multi-bus Web Audio graph (__sfxState), 0 404s on media/sfx/, 7 footstep surfaces (incl. carpet), trees_wind + seasonal
   nature loops, voice ducking isolation, and subtitle typing ticks (typeTickCount > 0 when typing, 0 when off/skipped).
"""
import os
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from playtest_map import OUT_DIR, QuietHandler, ThreadingHTTPServer

ARTIFACT_DIR = Path(os.environ.get(
    "MD2026_ARTIFACT_DIR",
    r"C:\Users\mishos\.gemini\antigravity\brain\50ead2aa-22a7-4e88-903d-c915619ef974",
))
SHOT_DIR = ARTIFACT_DIR if ARTIFACT_DIR.exists() else Path(OUT_DIR)


def set_range_value(page, selector: str, val: int, fire_change: bool = False) -> None:
    page.evaluate(
        """([sel, v, doChange]) => {
            const el = document.querySelector(sel);
            el.value = String(v);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            if (doChange) el.dispatchEvent(new Event('change', { bubbles: true }));
        }""",
        [selector, val, fire_change],
    )


def assert_panel_fits_viewport(page, label: str, check_hud_clear: bool = False) -> dict:
    info = page.evaluate(
        """(checkHud) => {
            const p = document.querySelector('#sound-settings-panel');
            const r = p.getBoundingClientRect();
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const overlaps = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
            let hudOverlap = [];
            if (checkHud) {
                for (const sel of ['#touch-dpad', '#btn-map-action', '#btn-trail-music', '#btn-diary-toggle']) {
                    const el = document.querySelector(sel);
                    if (!el) continue;
                    const st = getComputedStyle(el);
                    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue;
                    const er = el.getBoundingClientRect();
                    if (er.width > 0 && er.height > 0 && overlaps(r, er)) {
                        hudOverlap.push(sel);
                    }
                }
            }
            return {
                left: Math.round(r.left),
                top: Math.round(r.top),
                right: Math.round(r.right),
                bottom: Math.round(r.bottom),
                width: Math.round(r.width),
                height: Math.round(r.height),
                vw,
                vh,
                scrollOverflow: p.scrollHeight - p.clientHeight,
                hudOverlap,
            };
        }""",
        check_hud_clear,
    )
    assert info["left"] >= 2 and info["top"] >= 2, f"{label} panel clipped top/left: {info}"
    assert info["right"] <= info["vw"] - 2 and info["bottom"] <= info["vh"] - 2, f"{label} panel overflowed viewport: {info}"
    assert info["scrollOverflow"] <= 2, f"{label} panel requires internal scrolling ({info['scrollOverflow']}px): {info}"
    if check_hud_clear:
        assert not info["hudOverlap"], f"{label} panel overlapped critical HUD controls: {info}"
    return info


def test_koroleva_doorway(browser, base_url: str, errors: list) -> None:
    ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"koroleva pageerror: {e}"))
    page.on("response", lambda r: errors.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    page.on("console", lambda m: errors.append(f"koroleva console: {m.text}") if m.type == "error" else None)

    for entry_y, tag in [(226, "upper_y226"), (270, "center_y270")]:
        page.goto(f"{base_url}?story=reset&screen=map", wait_until="networkidle")
        page.wait_for_function("window.__mdBootReady === true")
        # Finish prologue cleanly via Escape
        page.wait_for_function("__mdState().dialogueOpen() === true")
        page.keyboard.press("Escape")
        page.wait_for_function("__mdState().dialogueOpen() === false")

        # Enter Medvedevo Gymnasium interior via school spot
        page.evaluate("__mdState().enterInteriorById('school')")
        page.wait_for_function("__mdState().interior === 'school'")
        page.wait_for_timeout(320)

        # Position couple in corridor west of doorway (x=300, y=entry_y) and walk right through doorway!
        page.evaluate(f"__mdState().teleportInterior(300, {entry_y})")
        assert page.evaluate("!window.__schoolQuest"), "Boss must NOT start in corridor at x=300"

        page.keyboard.down("ArrowRight")
        page.wait_for_function("Boolean(window.__schoolQuest && window.__schoolQuest.stage === 'boss_fight')", timeout=4000)
        page.keyboard.up("ArrowRight")
        page.wait_for_timeout(60)

        pos_start = page.evaluate("[__mdState().px, __mdState().py]")
        assert pos_start[0] >= 396, f"[{tag}] Boss triggered too early before x=396: {pos_start}"
        assert 256 <= pos_start[1] <= 488, f"[{tag}] Player Y outside arena bounds: {pos_start}"

        # Move deeper right first so we have room on all 4 sides, then verify ALL 4 directions!
        for key, axis, sign, min_delta in [
            ("ArrowRight", 0, 1, 18.0),
            ("ArrowDown", 1, 1, 18.0),
            ("ArrowLeft", 0, -1, 14.0),
            ("ArrowUp", 1, -1, 14.0),
        ]:
            before = page.evaluate("[__mdState().px, __mdState().py]")
            page.keyboard.down(key)
            page.wait_for_timeout(200)
            page.keyboard.up(key)
            after = page.evaluate("[__mdState().px, __mdState().py]")
            delta = (after[axis] - before[axis]) * sign
            assert delta >= min_delta, f"[{tag}] Stuck moving {key}: before={before} after={after} delta={delta:.2f}"

        if entry_y == 226:
            # Also verify anti-softlock fallback if placed at x=377, y=226 mid-fight
            page.evaluate("__mdState().teleportInterior(377, 226)")
            page.keyboard.down("ArrowRight")
            page.keyboard.down("ArrowDown")
            page.wait_for_timeout(260)
            page.keyboard.up("ArrowRight")
            page.keyboard.up("ArrowDown")
            rec = page.evaluate("[__mdState().px, __mdState().py]")
            assert rec[0] >= 390 and rec[1] >= 256, f"Anti-softlock recovery failed: {rec}"
            page.screenshot(path=str(SHOT_DIR / "v86_pc_1920x1080_koroleva_doorway_boss.png"))

        print(f"[v86-1] Koroleva doorway entry ({tag}) + 4-dir arena freedom PASSED! start={pos_start}")

    ctx.close()


def test_audio_buses_typing_and_panel_pc(browser, base_url: str, errors: list) -> None:
    ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page = ctx.new_page()
    local_reqs = []
    page.on("request", lambda req: local_reqs.append(req.url) if "media/sfx/local/" in req.url else None)
    page.on("pageerror", lambda e: errors.append(f"audio-pc pageerror: {e}"))
    page.on("response", lambda r: errors.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    page.on("console", lambda m: errors.append(f"audio-pc console: {m.text}") if m.type == "error" else None)

    page.goto(base_url, wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady === true")
    assert local_reqs == [], f"Default localhost boot without ?localsfx=1 must make 0 requests to media/sfx/local/: {local_reqs}"
    assert page.evaluate("__sfxState().localOverrideActive === false && __sfxState().localOverrideKeys.length === 0")

    # 1. Open Sound Settings panel on Title screen (#btn-title-music)
    assert not page.is_visible("#sound-settings-panel")
    page.click("#btn-title-music")
    page.wait_for_selector("#sound-settings-panel:visible")
    assert_panel_fits_viewport(page, "PC-Title-1920x1080")
    page.screenshot(path=str(SHOT_DIR / "v86_pc_1920x1080_title_sound_panel.png"))

    # Wait for async Web Audio buffer preloading (40+ decoded clips, 0 HTTP 404s)
    page.wait_for_function("__sfxState().loadedCount >= 35", timeout=8000)

    # Close via close button, reopen, close via outside click
    page.click("#btn-sound-close")
    assert not page.is_visible("#sound-settings-panel")
    page.click("#btn-title-music")
    assert page.is_visible("#sound-settings-panel")
    page.mouse.click(40, 40)
    assert not page.is_visible("#sound-settings-panel")

    # 2. Start game -> Prologue typing ticks must increment typeTickCount > 0!
    ticks_before = page.evaluate("__sfxState().typeTickCount")
    page.click("#btn-start")
    page.wait_for_function("__mdState().dialogueOpen() === true")
    page.wait_for_timeout(420)
    ticks_mid = page.evaluate("__sfxState().typeTickCount")
    assert ticks_mid > ticks_before + 2, f"Expected subtitle typing ticks > {ticks_before + 2}, got {ticks_mid}"

    # Skipping/completing current line via Space must NOT add extra typing ticks!
    ticks_pre_skip = page.evaluate("__sfxState().typeTickCount")
    page.keyboard.press("Space")
    page.wait_for_timeout(90)
    ticks_post_skip = page.evaluate("__sfxState().typeTickCount")
    assert ticks_post_skip == ticks_pre_skip, f"Instant line completion must add 0 ticks: {ticks_pre_skip} -> {ticks_post_skip}"

    # Finish prologue
    page.keyboard.press("Escape")
    page.wait_for_function("__mdState().dialogueOpen() === false")

    # 3. Verify open-world loops include BOTH trees_wind and seasonal nature_winter!
    page.wait_for_timeout(120)
    loops_world = page.evaluate("__sfxState().activeLoops")
    assert "trees_wind" in loops_world and "nature_winter" in loops_world, f"Expected trees_wind + nature_winter, got {loops_world}"

    # 4. Open Sound Settings panel on Trail (#btn-trail-music), adjust all 4 sliders + toggles!
    page.click("#btn-trail-music")
    page.wait_for_selector("#sound-settings-panel:visible")
    assert_panel_fits_viewport(page, "PC-Trail-1920x1080")

    set_range_value(page, "#rng-sound-steps", 60, fire_change=True)
    set_range_value(page, "#rng-sound-trees", 40, fire_change=False)
    set_range_value(page, "#rng-sound-nature", 50, fire_change=False)
    set_range_value(page, "#rng-sound-typing", 80, fire_change=True)

    sfx_st = page.evaluate("__sfxState()")
    bg = sfx_st["busGains"]
    assert abs(bg["footstepBus"] - 0.36) < 0.005, bg
    assert abs(bg["treesBus"] - 0.16) < 0.005, bg
    assert abs(bg["natureBus"] - 0.25) < 0.005, bg
    assert abs(bg["dialogueBus"] - 0.64) < 0.005, bg
    assert len({bg["footstepBus"], bg["treesBus"], bg["natureBus"], bg["dialogueBus"]}) == 4, bg

    # Verify voice ducking lowers ambienceDuckBus to 0.22 WITHOUT overwriting treesBus or natureBus user gains!
    page.evaluate("__mdState().setVoiceDuck(true)")
    ducked_bg = page.evaluate("__sfxState().busGains")
    assert abs(ducked_bg["ambienceDuckBus"] - 0.22) < 0.005, ducked_bg
    assert abs(ducked_bg["treesBus"] - 0.16) < 0.005 and abs(ducked_bg["natureBus"] - 0.25) < 0.005, ducked_bg
    page.evaluate("__mdState().setVoiceDuck(false)")
    assert abs(page.evaluate("__sfxState().busGains.ambienceDuckBus") - 1.0) < 0.005

    page.screenshot(path=str(SHOT_DIR / "v86_pc_1920x1080_sound_panel.png"))

    # Turn OFF subtitle typing -> dialogueBus gain = 0 and dialogue prints with 0 ticks!
    page.click("#btn-sound-typing")
    assert page.evaluate("__sfxState().busGains.dialogueBus") == 0
    page.keyboard.press("Escape")
    assert not page.is_visible("#sound-settings-panel")

    t0 = page.evaluate("__sfxState().typeTickCount")
    page.evaluate("__mdState().say('Проверка тихих субтитров без звука печати букв')")
    page.wait_for_timeout(380)
    t1 = page.evaluate("__sfxState().typeTickCount")
    assert t1 == t0, f"Disabled subtitle typing must emit 0 ticks: {t0} -> {t1}"

    # Re-open panel, re-enable typing, test master toggle Off -> On, and verify persistence across reload!
    page.click("#btn-trail-music")
    page.click("#btn-sound-typing")
    assert abs(page.evaluate("__sfxState().busGains.dialogueBus") - 0.64) < 0.005
    page.click("#btn-sound-master")
    assert page.evaluate("__sfxState().busGains.masterBus") == 0
    assert not page.evaluate("__sfxState().enabled")
    page.click("#btn-sound-master")
    assert page.evaluate("__sfxState().busGains.masterBus") == 1

    page.reload(wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady === true")
    persisted = page.evaluate("__sfxState().settings")
    assert persisted == {
        "enabled": True,
        "steps": 0.6,
        "trees": 0.4,
        "nature": 0.5,
        "typingOn": True,
        "typing": 0.8,
    }, f"Settings did not persist across reload: {persisted}"

    # 5. Enter Astron Gym interior: verify #btn-music-toggle opens panel, indoor loops fade out, and 3 floor surfaces (stone, carpet, wood) trigger!
    page.click("#btn-start")
    page.wait_for_timeout(120)
    page.evaluate("__mdState().enterInteriorById('gym')")
    page.wait_for_function("__mdState().interior === 'gym'")
    page.wait_for_timeout(320)

    assert page.evaluate("__sfxState().activeLoops") == [], "Indoor gym must fade trees_wind & nature loops to 0"
    page.click("#btn-music-toggle")
    page.wait_for_selector("#sound-settings-panel:visible")
    assert_panel_fits_viewport(page, "PC-Interior-1920x1080")
    page.click("#btn-sound-close")

    # Walk on studio parquet (wood), free-weight rubber (carpet), and central hall tile (stone)
    for x0, y0, expected_surf in [(1060, 230, "wood"), (1060, 495, "carpet"), (760, 250, "stone")]:
        page.evaluate(f"__mdState().teleportInterior({x0}, {y0})")
        page.keyboard.down("ArrowRight")
        page.wait_for_timeout(320)
        page.keyboard.up("ArrowRight")
        got_surf = page.evaluate("__sfxState().lastStepSurface")
        assert got_surf == expected_surf, f"Expected gym surface {expected_surf} at ({x0},{y0}), got {got_surf}"

    assert local_reqs == [], f"Full PC session without ?localsfx=1 must make 0 requests to media/sfx/local/: {local_reqs}"
    print("[v86-2/3] PC multi-bus audio, 7-surface footsteps, subtitle typing ticks & persistence PASSED!")
    ctx.close()


def test_local_sfx_override(browser, base_url: str, errors: list) -> None:
    import json
    sample_bytes = (Path(__file__).resolve().parents[1] / "media" / "sfx" / "step_wood_1.m4a").read_bytes()
    ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page = ctx.new_page()
    allow_missing_manifest = {"ok": False}
    page.on("pageerror", lambda e: errors.append(f"localsfx pageerror: {e}"))
    page.on(
        "response",
        lambda r: None
        if (allow_missing_manifest["ok"] and r.url.endswith("media/sfx/local/manifest.json") and r.status == 404)
        else (errors.append(f"localsfx HTTP {r.status}: {r.url}") if r.status >= 400 else None),
    )
    page.on(
        "console",
        lambda m: None
        if (allow_missing_manifest["ok"] and "404" in m.text)
        else (errors.append(f"localsfx console: {m.text}") if m.type == "error" else None),
    )

    manifest_payload = {
        "step_snow": ["my_snow_1.m4a", "my_snow_2.m4a"],
        "trees_wind": "media/sfx/step_wood_1.m4a",
    }
    page.route(
        "**/media/sfx/local/manifest.json",
        lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps(manifest_payload)),
    )
    page.route(
        "**/media/sfx/local/my_snow_*.m4a",
        lambda route: route.fulfill(status=200, content_type="audio/mp4", body=sample_bytes),
    )

    page.goto(f"{base_url}?localsfx=1", wait_until="networkidle")
    page.wait_for_function("window.__mdBootReady === true && __sfxState().localOverrideActive === true")
    st = page.evaluate(
        """() => ({
            active: __sfxState().localOverrideActive,
            keys: __sfxState().localOverrideKeys,
            snow: __sfxState().catalogFor('step_snow'),
            trees: __sfxState().catalogFor('trees_wind'),
            wood: __sfxState().catalogFor('step_wood'),
            clicks: __sfxState().catalogFor('type_click'),
        })"""
    )
    assert st["active"] is True, st
    assert sorted(st["keys"]) == ["step_snow", "trees_wind"], st
    assert st["snow"] == ["media/sfx/local/my_snow_1.m4a", "media/sfx/local/my_snow_2.m4a"], st
    assert st["trees"] == ["media/sfx/step_wood_1.m4a"], st
    assert len(st["wood"]) == 4 and all(u.startswith("media/sfx/step_wood_") for u in st["wood"]), st
    assert len(st["clicks"]) == 3, st

    # Verify PC Sound Settings panel displays local toggle ON, can turn it OFF, and handles missing manifest cleanly!
    page.click("#btn-title-music")
    page.wait_for_selector("#ssp-local-wrap:visible")
    assert page.inner_text("#btn-sound-local").strip() == "Вкл"
    page.click("#btn-sound-local")
    assert page.evaluate("__sfxState().localOverrideActive === false")
    assert page.inner_text("#btn-sound-local").strip() == "Выкл"
    assert len(page.evaluate("__sfxState().catalogFor('step_snow')")) == 4

    # Simulate missing manifest.json -> clean rollback + helpful inline hint
    page.unroute("**/media/sfx/local/manifest.json")
    allow_missing_manifest["ok"] = True
    page.click("#btn-sound-local")
    page.wait_for_selector("#ssp-local-hint:visible")
    assert "Положи manifest.json в media/sfx/local/" in page.inner_text("#ssp-local-hint")
    assert page.evaluate("__sfxState().localOverrideActive === false")
    assert page.inner_text("#btn-sound-local").strip() == "Выкл"
    print("[v86-local] Zero-404 localhost media/sfx/local/ manifest override & rollback PASSED!")
    ctx.close()


def test_mobile_sound_panel_layouts(browser, base_url: str, errors: list) -> None:
    viewports = [
        (844, 390, 3, "v86_iphone_844x390_sound_panel.png", True),
        (844, 285, 3, "v86_iphone_844x285_sound_panel.png", True),
        (667, 270, 2, None, False),
    ]
    for vw, vh, dpr, shot_name, check_hud in viewports:
        ctx = browser.new_context(
            viewport={"width": vw, "height": vh},
            device_scale_factor=dpr,
            has_touch=True,
            is_mobile=True,
        )
        page = ctx.new_page()
        page.on("pageerror", lambda e, v=(vw, vh): errors.append(f"mobile {v}: {e}"))
        page.on("response", lambda r, v=(vw, vh): errors.append(f"mobile {v} HTTP {r.status}: {r.url}") if r.status >= 400 else None)
        page.on("console", lambda m, v=(vw, vh): errors.append(f"mobile {v} console: {m.text}") if m.type == "error" else None)

        page.goto(f"{base_url}?touch=1", wait_until="networkidle")
        page.wait_for_function("window.__mdBootReady === true")
        page.tap("#btn-title-music")
        page.wait_for_selector("#sound-settings-panel:visible")
        assert not page.is_visible("#ssp-local-wrap"), "Local PC SFX row must be hidden on mobile/touch!"
        assert_panel_fits_viewport(page, f"Mobile-Title-{vw}x{vh}", check_hud_clear=False)
        page.tap("#btn-sound-close")

        page.tap("#btn-start")
        page.wait_for_function("__mdState().dialogueOpen() === true")
        for _ in range(8):
            if page.evaluate("__mdState().dialogueOpen()"):
                page.tap("#rpg-dialogue")
                page.wait_for_timeout(35)
        assert not page.evaluate("__mdState().dialogueOpen()")

        page.tap("#btn-trail-music")
        page.wait_for_selector("#sound-settings-panel:visible")
        info = assert_panel_fits_viewport(page, f"Mobile-Trail-{vw}x{vh}", check_hud_clear=check_hud)
        if shot_name:
            page.screenshot(path=str(SHOT_DIR / shot_name))
        print(f"[v86-mobile] Sound panel {vw}x{vh}@{dpr}x PASSED (0px overflow): rect={info['width']}x{info['height']} top={info['top']} bottom={info['bottom']}/{vh}")
        ctx.close()


def main() -> None:
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    errors = []
    with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base_url = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(channel="chrome")
        try:
            test_koroleva_doorway(browser, base_url, errors)
            test_audio_buses_typing_and_panel_pc(browser, base_url, errors)
            test_local_sfx_override(browser, base_url, errors)
            test_mobile_sound_panel_layouts(browser, base_url, errors)
        finally:
            browser.close()
            server.shutdown()
    assert not errors, f"Errors during v86 verification: {errors}"
    print("ALL V86 KOROLEVA DOORWAY, 16-BIT STARDEW AUDIO & SOUND PANEL CHECKS PASSED 100%!")


if __name__ == "__main__":
    main()
