"""Player journeys and media checks in an isolated browser profile."""
import re
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

from playtest_map import OUT_DIR, QuietHandler, ThreadingHTTPServer


OUT = Path(OUT_DIR)


def wait_for_spoken_line(page):
    # A standalone subtitle owns the action button through reveal/hold, then its
    # 550 ms release guard. Wait for the real UI, not just for dialogueSeq to clear.
    page.locator("#rpg-dialogue").wait_for(state="hidden", timeout=16000)
    page.wait_for_timeout(600)


def check_trip(page, url):
    page.goto(url)
    page.wait_for_function("window.__mdBootReady === true")
    boot_info = page.evaluate("""() => ({
      bootReady: window.__mdBootReady === true,
      loadingRemoved: !document.body.classList.contains('app-loading'),
      sfxReady: Boolean(window.SFX_CATALOG?.step_snow?.length &&
        window.SFX_COZY_CATALOG?.step_snow?.length && window.SFX_COZY_CATALOG?.type_click?.length === 2),
      epilogueAsync: Boolean(document.querySelector('script[src*="epilogue.js"]') && document.querySelector('script[src*="epilogue.js"]').async),
      startLabel: document.querySelector('#btn-start-label').textContent.trim(),
    })""")
    assert boot_info == {
        "bootReady": True,
        "loadingRemoved": True,
        "sfxReady": True,
        "epilogueAsync": True,
        "startLabel": "Начать",
    }, boot_info
    assert not page.is_visible("#btn-open-editor")
    assert not page.is_visible("#ios-install-gate"), "iOS install gate must stay hidden on PC desktop"
    page.click("#btn-start")
    page.wait_for_function("__mdState().dialogueOpen()")
    page.wait_for_timeout(80)
    assert not page.is_visible("#map-prompt"), "#map-prompt must stay hidden during prologue dialogue"
    assert not page.is_visible("#touch-dpad"), "#touch-dpad must stay hidden during prologue cutscene"
    assert not page.is_visible("#trail-chapters-panel"), "#trail-chapters-panel must stay hidden during prologue cutscene"
    page.wait_for_function("document.querySelector('#cine-bar-top').getBoundingClientRect().height >= 20")
    assert page.is_visible("#rpg-dialogue")
    # Verify movement is 100% locked during prologue cutscene (dx === 0, dy === 0)!
    p0 = page.evaluate("[__mdState().px, __mdState().py]")
    page.keyboard.down("ArrowRight")
    page.keyboard.down("KeyS")
    page.wait_for_timeout(220)
    page.keyboard.up("ArrowRight")
    page.keyboard.up("KeyS")
    p1 = page.evaluate("[__mdState().px, __mdState().py]")
    assert p1 == p0, f"Player must not move during prologue dialogue cutscene: {p0} -> {p1}"
    # Advance 1 step by clicking #map-canvas, then remaining steps via Space
    page.mouse.click(512, 300)
    for _ in range(8):
        if page.evaluate("__mdState().dialogueOpen()"):
            page.keyboard.press("Space")
    assert not page.evaluate("__mdState().dialogueOpen()")
    assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).prologue")
    assert page.evaluate("__mdState().dir") == "down"
    assert page.evaluate("__mdState().diaryFound") is False
    # Verify walking unlocks immediately once prologue closes, then return to start pos
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(180)
    page.keyboard.up("ArrowRight")
    assert page.evaluate("__mdState().px") > p0[0] + 12, "Walking must unlock after prologue closes"
    page.evaluate(f"() => __mdState().teleport({p0[0]}, {p0[1]})")
    page.wait_for_timeout(120)
    page.screenshot(path=OUT / "diary_start.png")

    # 1. Pick up the shining 2026 Diary right near Start (manual E action — must NOT auto-pick!), verify cinematic + a11y + instant skip
    assert page.evaluate("__mdState().npcCount >= 24"), "Open world must have 24+ living NPCs"
    page.click("#diary-guide-note")
    page.evaluate("() => {for(let n=0;n<120;n++) __mdState().stepTrail(1/60)}")
    page.wait_for_function("__mdState().near === 'story-diary'")
    page.wait_for_timeout(600)
    assert page.evaluate("__mdState().diaryFound") is False, "Diary must not auto-pick without pressing action"
    page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().diaryFound === true")
    page.wait_for_function("__mdState().cinematicActive === true")
    page.wait_for_selector("#btn-cine-skip:visible")
    assert page.evaluate("() => getComputedStyle(document.querySelector('#rpg-dialogue')).opacity") == "0" or not page.is_visible("#rpg-dialogue")
    assert page.evaluate("() => document.querySelector('#cine-bar-bot').getAttribute('aria-hidden')") is None
    page.click("#btn-cine-skip")
    page.wait_for_function("__mdState().cinematicActive === false && __mdState().dialogueOpen() === true")
    for _ in range(8):
        if page.evaluate("__mdState().dialogueOpen()"):
            page.keyboard.press("Space")
            page.wait_for_timeout(35)
    assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).diaryFound") is True

    # 2. Make animated winter Snow Angels and verify persistent snow-angel imprints stay after standing up!
    page.click("#btn-lawn")
    page.wait_for_function("__mdState().worldPose === 'snow_angels'")
    page.evaluate("() => {for(let n=0;n<130;n++) __mdState().stepTrail(1/60)}")
    page.wait_for_timeout(120)
    page.screenshot(path=OUT / "snow_angels_active.png")
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(420)
    page.keyboard.up("ArrowRight")
    assert page.evaluate("__mdState().worldPose") is None
    assert page.evaluate("__mdState().snowAngels >= 1")
    page.screenshot(path=OUT / "snow_angels_imprint.png")
    # Leave room for BOTH doors and the full U-turn, not just the car body.
    # At the old winter fixture a bin at (1378, 577) blocks the passenger path.
    page.evaluate("() => __mdState().teleport(2496, 1242)")
    page.wait_for_timeout(80)

    # Observe the actual map frames, not obsolete whole-sprite state names.
    page.evaluate("""() => {
      const S=PixelSprites, origChar=S.drawCharacter, draw=TrailWorld.draw;
      window.carFrames=[];
      let outside=[];
      S.drawCharacter=(ctx,who,...args)=>{outside.push(who);origChar(ctx,who,...args);};
      TrailWorld.draw=function(ctx,camX,camY,w,h,t,o) {
        outside=[];
        const value=draw.call(this,ctx,camX,camY,w,h,t,o);
        const {carTransfer,dir8}=__mdState();
        if(carTransfer) window.carFrames.push({dir8,outside:[...outside], ...carTransfer});
        return value;
      };
    }""")

    def verify_car_frames(kind, direction):
        frames = page.evaluate("kind=>carFrames.filter(f=>f.kind===kind)", kind)
        assert frames and all(f["dir8"]==direction for f in frames), (kind,direction)
        for who in ("misha","dasha"):
            assert any(f["doors"][who]>.91 for f in frames), (kind,who)
            assert any(f["occupants"][who] for f in frames), (kind,who)
            assert any(who in f["outside"] for f in frames), (kind,who)
            assert not any(f["occupants"][who] and who in f["outside"] for f in frames), (kind,who)
        m = next(i for i,f in enumerate(frames) if f["doors"]["misha"]>.4)
        d = next(i for i,f in enumerate(frames) if f["doors"]["dasha"]>.4)
        assert (m<d)==(kind=="car_exit"), (kind,m,d)

    page.click("#btn-trail-prev")
    page.wait_for_function("__mdState().driving && __mdState().carTransfer===null")
    page.wait_for_timeout(120)
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
    page.screenshot(path=OUT / "in-car.png")
    page.evaluate("carFrames.length=0")
    page.keyboard.down("ArrowRight")
    page.wait_for_function("__mdState().px>2630")
    page.keyboard.up("ArrowRight")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
    page.keyboard.press("KeyE")
    page.wait_for_function("!__mdState().driving && __mdState().carTransfer===null && __mdState().near==='trail-car'")
    verify_car_frames("car_exit", 0)

    page.evaluate("carFrames.length=0")
    page.wait_for_timeout(600)
    page.keyboard.press("KeyE")
    page.wait_for_function("__mdState().driving && __mdState().carTransfer===null")
    verify_car_frames("car_board", 0)
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
    page.keyboard.down("ArrowLeft")
    page.wait_for_function("__mdState().px<2490 && __mdState().dir8===4")
    page.keyboard.up("ArrowLeft")
    if page.evaluate("__mdState().dialogueOpen()"):
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
    page.keyboard.press("KeyE")
    page.wait_for_function("!__mdState().driving && __mdState().carTransfer===null && __mdState().near==='trail-car'")
    verify_car_frames("car_exit", 4)

    # Verify click/tap-to-walk on #map-canvas is completely disabled on the open-world map (Variant 3A)
    pos_before = page.evaluate("[__mdState().px, __mdState().py]")
    page.mouse.click(820, 260)
    page.wait_for_timeout(120)
    assert page.evaluate("[__mdState().px, __mdState().py]") == pos_before, "Canvas click must not move player on map"
    assert not page.evaluate("__mdState().hasWalkTarget"), "Canvas click must not create a walk path on map"

    # The current game gates March on February. Verify February in v86's
    # school suite; seed only that completed prerequisite for this fixture.
    page.evaluate("""() => {
      const v=JSON.parse(localStorage.md2026_story_v1);
      v.febLesson=true; localStorage.md2026_story_v1=JSON.stringify(v);
    }""")
    page.goto(url + "?screen=map")
    page.wait_for_function("window.__mdBootReady")
    for n, (fid, x, y) in enumerate(page.evaluate("TrailWorld.storyPoints.flowers.map(p=>[p.id,p.x,p.y])"), 1):
        page.evaluate("([x,y])=>__mdState().teleport(x,y)", [x, y+18])
        page.wait_for_function("id=>__mdState().near === 'flower-'+id", arg=fid)
        # Reaching a flower only reveals its prompt. Picking is a separate action.
        assert page.evaluate("JSON.parse(localStorage.md2026_story_v1).flowers.length") == n-1
        page.keyboard.press("KeyE")
        page.wait_for_function("n=>JSON.parse(localStorage.md2026_story_v1).flowers.length===n", arg=n)
        if n < 3:
            wait_for_spoken_line(page)
    # The third flower now starts the bouquet camera sequence, then its dialogue.
    # Skipping the camera must not skip the exchange, and controls unlock after both.
    page.wait_for_function("__mdState().cinematicActive || __mdState().dialogueOpen()")
    if page.evaluate("__mdState().cinematicActive"):
        page.click("#btn-cine-skip")
    page.wait_for_function("__mdState().dialogueOpen()")
    page.keyboard.press("Escape")
    page.wait_for_function("!__mdState().cinematicActive && !__mdState().dialogueOpen()")
    bxy=page.evaluate("(() => {const p=TrailWorld.spots.find(s=>s.id==='story-bonya');return [p.doorX,p.doorY]})()")
    page.evaluate("([x,y])=>__mdState().teleport(x,y)",bxy)
    page.wait_for_function("__mdState().near==='story-bonya'")
    # Teleport skips the walk from the bouquet, including the subtitle release guard.
    page.wait_for_timeout(600)
    page.keyboard.press("KeyE")
    page.wait_for_function("JSON.parse(localStorage.md2026_story_v1).bonya")
    progress = page.evaluate("JSON.parse(localStorage.md2026_story_v1)")
    assert len(progress["flowers"]) == 3 and progress["bonya"], progress
    page.reload()
    assert page.evaluate("JSON.parse(localStorage.md2026_story_v1)") == progress
    assert len(progress["snowAngels"]) >= 1, progress
    assert "OK" not in page.inner_text("#trail-quests-list"), "Diary quest tags must be Russian (no Latin OK)"

    # 3. Verify Title Screen Progress Reset ("Начать заново" with inline confirmation) + ?story=all deep-link sync
    page.goto(url + "?story=all")
    page.wait_for_selector("#btn-reset-progress:visible")
    assert "Продолжить" in page.inner_text("#btn-start")
    page.goto(url)
    page.wait_for_selector("#btn-reset-progress:visible")
    assert "Продолжить" in page.inner_text("#btn-start")
    page.click("#btn-reset-progress")
    page.wait_for_selector("#reset-confirm-box:visible")
    page.screenshot(path=OUT / "title_reset_confirm.png")
    page.click("#btn-reset-confirm")
    page.wait_for_selector("#btn-reset-progress", state="hidden")
    reset_st = page.evaluate("JSON.parse(localStorage.md2026_story_v1)")
    assert not reset_st["prologue"] and not reset_st["diaryFound"] and not reset_st["snowAngels"], reset_st
    assert "Начать" in page.inner_text("#btn-start")
    print("Intro, diary pickup, snow angels, car transitions, routes, saves and reset passed")


def check_gym(page, url):
    # 1. Assert zero gym modals exist, honest integer 2x desktop scale (0 black bars), and cinematic panorama + skip!
    page.set_viewport_size({"width": 1920, "height": 1080})
    page.goto(url + "?interior=gym&cine=1")
    assert page.locator("#gym-game-modal").count() == 0, "Legacy #gym-game-modal must be removed!"
    page.wait_for_function("__mdState().interior === 'gym'")
    page.wait_for_function("__mdState().cinematicActive === true")
    page.wait_for_selector("#btn-cine-skip:visible")
    dims_1080 = page.evaluate("() => [__mdState().mapBaseVW || document.querySelector('#map-canvas').width, __mdState().mapBaseVH || document.querySelector('#map-canvas').height]")
    assert dims_1080 in ([960, 540], [1920, 1080]), f"Expected honest 2x integer scale 960x540 FOV on 1920x1080, got {dims_1080}"
    assert page.evaluate("__mdState().interiorNpcCount >= 5"), "Astron must have 5 living gym NPCs"
    page.click("#btn-cine-skip")
    page.wait_for_function("!__mdState().cinematicActive")

    # 2. Verify 2560x1300 honest 2x scale (1280x650 <= 1360x680 => 0 black bars!)
    page.set_viewport_size({"width": 2560, "height": 1300})
    page.wait_for_timeout(120)
    dims_2560 = page.evaluate("() => [__mdState().mapBaseVW || document.querySelector('#map-canvas').width, __mdState().mapBaseVH || document.querySelector('#map-canvas').height]")
    assert dims_2560 in ([1280, 650], [2560, 1300]), f"Expected honest 2x integer scale 1280x650 FOV on 2560x1300, got {dims_2560}"
    page.set_viewport_size({"width": 1024, "height": 600})
    page.wait_for_timeout(100)

    # 3. Verify studio speaker & fitballs colliders + interactive studio stretch & lounge sofa poses (stand up via click & keys!)
    page.goto(url + "?interior=gym&ix=966&iy=192")
    page.wait_for_function("__mdState().px===966 && __mdState().py===192")
    page.keyboard.down("ArrowUp")
    page.wait_for_timeout(380)
    page.keyboard.up("ArrowUp")
    assert page.evaluate("__mdState().py > 176"), "Studio speaker collider must block player"

    page.goto(url + "?interior=gym&ix=1235&iy=250")
    page.wait_for_function("__mdState().px===1235 && __mdState().py===250")
    page.keyboard.down("ArrowDown")
    page.wait_for_timeout(380)
    page.keyboard.up("ArrowDown")
    assert page.evaluate("__mdState().py <= 266"), "Studio fitballs collider must block player"

    # Verify click/tap-to-walk on #map-canvas is completely disabled inside interiors too (Variant 3A)
    page.goto(url + "?interior=gym&ix=480&iy=420")
    page.wait_for_function("__mdState().px===480 && __mdState().py===420")
    page.mouse.click(760, 260)
    page.wait_for_timeout(120)
    assert page.evaluate("[__mdState().px, __mdState().py]") == [480, 420], "Canvas click must not move player in interior"
    assert not page.evaluate("__mdState().hasWalkTarget"), "Canvas click must not create a walk path in interior"

    for sx, sy, pose_kind in [(1065, 240, "gym_studio_stretch"), (350, 298, "gym_lounge_sit")]:
        page.goto(url + f"?interior=gym&ix={sx}&iy={sy}")
        page.wait_for_function("([x,y])=>__mdState().px===x && __mdState().py===y", arg=[sx, sy])
        wait_for_spoken_line(page)
        page.wait_for_function("id=>__mdState().near===id", arg=pose_kind.rsplit("_", 1)[0])
        page.keyboard.press("KeyE")
        page.wait_for_function("(k)=>__mdState().worldPose===k", arg=pose_kind)
        wait_for_spoken_line(page)
        page.wait_for_function("__mdState().near==='world_pose_stand'")
        assert page.inner_text("#action-label").strip() == "ВСТАТЬ", "Action button must say ВСТАТЬ during worldPose"
        assert not page.is_visible("#btn-emote"), "#btn-emote must stay hidden during worldPose"
        if pose_kind == "gym_lounge_sit":
            # Canvas click does not walk or exit worldPose; stand up cleanly via #btn-map-action («ВСТАТЬ») and KeyE
            page.mouse.click(720, 260)
            page.wait_for_timeout(80)
            assert page.evaluate("__mdState().worldPose") == "gym_lounge_sit"
            assert not page.evaluate("__mdState().hasWalkTarget")
            page.click("#btn-map-action")
            page.wait_for_function("__mdState().worldPose===null")
            page.wait_for_function("__mdState().near==='gym_lounge'")
            page.keyboard.press("KeyE")
            page.wait_for_function("__mdState().worldPose==='gym_lounge_sit'")
            wait_for_spoken_line(page)
            page.keyboard.press("KeyE")
            page.wait_for_function("__mdState().worldPose===null")
        else:
            page.keyboard.down("ArrowDown")
            page.wait_for_timeout(200)
            page.keyboard.up("ArrowDown")
            page.wait_for_function("__mdState().worldPose===null")

    # 4. Complete all 5 seamless canvas gym exercises with dynamic zoom (Option 2A) & 0 modals
    for x, y, game in [(265, 572, "bar"), (724, 228, "kettlebell"), (622, 492, "true_machine"),
                       (726, 538, "treadmill"), (1148, 514, "bench")]:
        page.goto(url + f"?interior=gym&ix={x}&iy={y}")
        page.wait_for_function("([x,y])=>__mdState().px===x && __mdState().py===y", arg=[x, y])
        wait_for_spoken_line(page)
        page.wait_for_function("g=>PixelInteriors.get('gym').interactables.some(s=>s.id===__mdState().near && s.gameId===g)", arg=game)
        page.keyboard.press("KeyE")
        assert page.evaluate("window.__gymActive") == game
        assert page.locator("#gym-game-modal").count() == 0
        page.wait_for_function("__mdState().camZoom > 1.25")
        assert not page.is_visible("#map-prompt"), f"#map-prompt must stay hidden during live gym activity {game}"
        assert not page.is_visible("#btn-emote"), f"#btn-emote must stay hidden during live gym activity {game}"
        if game == "bar":
            page.keyboard.press("Space")
            page.wait_for_timeout(120)
            page.screenshot(path=OUT / "gym_bar_seamless.png")
        elif game == "kettlebell":
            page.wait_for_timeout(120)
            page.screenshot(path=OUT / "gym_kettlebell_seamless.png")
        if game == "treadmill":
            # Start at a normal cadence, then detect the actual -8m penalty
            # from that individual hit rather than including metres gained before it.
            page.evaluate("""() => {
              const hit=GymCanvasGames.hit;
              GymCanvasGames.hit=(g)=>{const m=g.reps,r=hit(g);
                if(g.gameId==='treadmill' && r.stumble && g.reps<m) window.giftPenalty=m-g.reps;
                return r;};
            }""")
            for _ in range(7):
                page.keyboard.press("Space")
                page.wait_for_timeout(235)
            dist_before_spam = int(re.search(r"(\d+)М", page.inner_text("#action-label")).group(1))
            assert dist_before_spam >= 10, f"Expected initial distance >= 10m, got {dist_before_spam}"
            for _ in range(14):
                page.keyboard.press("Space")
                page.wait_for_timeout(12)
                if page.evaluate("window.giftPenalty") is not None: break
            assert page.evaluate("window.giftPenalty") == 8
            page.wait_for_timeout(740)
            for _ in range(56):
                if not page.evaluate("window.__gymActive"): break
                page.keyboard.press("Space")
                page.wait_for_timeout(233)
        else:
            for _ in range(60):
                page.wait_for_timeout(85)
                if not page.evaluate("window.__gymActive"):
                    break
                page.keyboard.press("Space")
        assert game in page.evaluate("JSON.parse(localStorage.md2026_story_v1).completed")
        # Completing an exercise starts a spoken reward line. The camera must
        # focus its speaker while it types/holds, then settle after the line.
        page.wait_for_function("__mdState().speaker?.who === 'misha' && __mdState().camZoom > 1.25")
        page.wait_for_function("!__mdState().speaker", timeout=16000)
        page.wait_for_function("__mdState().camZoom < 1.15", timeout=2500)
    page.goto(url + "?interior=gym")
    page.wait_for_function("document.querySelector('#hud-city').textContent.includes('5/5')")
    print("All five seamless canvas gym activities, zoom, studio/lounge, cinematics and honest 2x scale passed (0 modals)")


def check_album(page, url):
    page.goto(url + "?story=all&interior=dasha_house")
    page.wait_for_function("__mdState().interior==='dasha_house'")
    assert not page.evaluate("!!window.__yardQuest")
    assert page.evaluate("window.__yardGopniksDefeated === true")
    # Verify PWA manifest + pixel icons + collapsible mobile Diary + ~1.6x mobile world scale + 0 HUD overlaps on 844x390 & 844x285 & 667x270!
    pwa_check = page.evaluate("""async () => {
      const resp = await fetch('manifest.json');
      if (!resp.ok) throw new Error('manifest fetch failed: ' + resp.status);
      const mf = await resp.json();
      const sizes = [];
      for (const ic of mf.icons || []) {
        const im = new Image();
        im.src = ic.src;
        await im.decode();
        sizes.push([ic.sizes, im.naturalWidth, im.naturalHeight]);
      }
      const dbl = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
      document.dispatchEvent(dbl);
      const gst = new Event('gesturestart', { bubbles: true, cancelable: true });
      document.dispatchEvent(gst);
      return { display: mf.display, orientation: mf.orientation, sizes, dblPrevented: dbl.defaultPrevented, gstPrevented: gst.defaultPrevented };
    }""")
    assert pwa_check["display"] == "standalone" and pwa_check["orientation"] == "landscape", pwa_check
    assert pwa_check["sizes"] == [["180x180", 180, 180], ["192x192", 192, 192], ["512x512", 512, 512]], pwa_check
    assert pwa_check["dblPrevented"] and pwa_check["gstPrevented"], pwa_check

    # Verify mandatory blocking #ios-install-gate (?ios=1 & ?ios=inapp) in portrait 390x660 and landscape 844x285 & 667x270!
    assert not page.is_visible("#ios-install-gate"), "iOS install gate must stay hidden on non-iOS mobile"
    for mode, expected_s1 in (
        ("1", "Нажми «Поделиться» в Safari"),
        ("inapp", "Нажми «Открыть в Safari» в меню браузера"),
    ):
        for vw_w, vw_h in ((390, 660), (844, 285), (667, 270)):
            page.set_viewport_size({"width": vw_w, "height": vw_h})
            page.goto(url + f"?ios={mode}")
            assert page.is_visible("#ios-install-gate"), f"Expected #ios-install-gate visible at {vw_w}x{vw_h} (?ios={mode})"
            assert not page.is_visible("#app") and not page.is_visible("#rotate-overlay"), "Gate must block #app and #rotate-overlay"
            assert page.locator("#ios-install-gate button").count() == 0, "Mandatory #ios-install-gate must have 0 close/skip buttons"
            assert expected_s1 in page.inner_text("#ios-step-1")
            gate_fit = page.evaluate("""() => {
              const card = document.querySelector('.ios-install-card');
              const r = card.getBoundingClientRect();
              return r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
            }""")
            assert gate_fit, f"#ios-install-gate card clipped/overflowed at {vw_w}x{vw_h} (?ios={mode})"

    for vw_w, vw_h in ((844, 390), (844, 285), (667, 270)):
        page.set_viewport_size({"width": vw_w, "height": vw_h})
        page.goto(url + "?story=all&touch=1&screen=map")
        page.wait_for_function("__mdState().screen === 'map'")
        page.wait_for_timeout(120)
        assert page.is_visible("#btn-diary-toggle") and not page.is_visible("#diary-panel-body"), f"Diary must default collapsed on {vw_w}x{vw_h}"
        assert page.evaluate("__mdState().artScale >= 4"), f"Expected mobile ~1.6x artScale >= 4 on {vw_w}x{vw_h}"
        overlaps = page.evaluate("""() => {
          const sels = ['#btn-diary-toggle', '.hud-left', '.hud-right', '#quest-pill', '#trail-top-right', '#minimap-wrap', '#btn-lawn', '#btn-emote', '#btn-map-action', '#touch-dpad', '#trail-bottom-nav'];
          const boxes = [];
          for (const s of sels) {
            const el = document.querySelector(s);
            if (!el) continue;
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;
            boxes.push({ s, l: r.left, t: r.top, r: r.right, b: r.bottom });
          }
          const bad = [];
          for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i], b = boxes[j];
              const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
              const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
              if (ox > 0.5 && oy > 0.5) bad.push([a.s, b.s, Math.round(ox), Math.round(oy)]);
            }
          }
          return bad;
        }""")
        assert overlaps == [], f"HUD overlap detected at {vw_w}x{vw_h}: {overlaps}"
        # Expand Diary and verify it fits inside viewport and auto-collapses when selecting a quest!
        page.tap("#btn-diary-toggle")
        page.wait_for_function("__mdState().diaryMobileOpen === true")
        assert page.is_visible("#diary-panel-body")
        panel_fit = page.evaluate("() => { const r = document.querySelector('#trail-chapters-panel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight + 1; }")
        assert panel_fit, f"Expanded Diary overflowed viewport at {vw_w}x{vw_h}"
        page.locator(".trail-q-btn").first.tap()
        page.wait_for_function("__mdState().diaryMobileOpen === false")
        assert not page.is_visible("#diary-panel-body")

    page.set_viewport_size({"width": 844, "height": 390})
    # Verify iOS WebKit loupe prevention: touchstart defaultPrevented === true on #touch-dpad and #btn-map-action, 0 lost taps, 0 double-fire!
    touch_loupe_check = page.evaluate("""() => {
      const dpadBtn = document.querySelector('#touch-dpad');
      const actBtn = document.querySelector('#btn-map-action');
      const r = dpadBtn.getBoundingClientRect();
      const t1 = new Touch({ identifier: 11, target: dpadBtn, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
      const tsDpad = new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t1], targetTouches: [t1], changedTouches: [t1] });
      dpadBtn.dispatchEvent(tsDpad);
      const pressedDuringHold = dpadBtn.classList.contains('is-active');
      const teDpad = new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t1] });
      dpadBtn.dispatchEvent(teDpad);
      const releasedClean = !dpadBtn.classList.contains('is-active');

      const ar = actBtn.getBoundingClientRect();
      const t2 = new Touch({ identifier: 12, target: actBtn, clientX: ar.left + ar.width / 2, clientY: ar.top + ar.height / 2 });
      const tsAct = new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t2], targetTouches: [t2], changedTouches: [t2] });
      actBtn.dispatchEvent(tsAct);
      return {
        dpadPrevented: tsDpad.defaultPrevented,
        actPrevented: tsAct.defaultPrevented,
        pressedDuringHold,
        releasedClean,
      };
    }""")
    assert touch_loupe_check == {
        "dpadPrevented": True,
        "actPrevented": True,
        "pressedDuringHold": True,
        "releasedClean": True,
    }, touch_loupe_check
    # The synthetic action may have advanced the waypoint line or selected a pose.
    # A real tap must test the two pose commands, not the subtitle's "Next" action.
    wait_for_spoken_line(page)
    if page.evaluate("__mdState().worldPose !== null"):
        page.tap("#btn-map-action")
        page.wait_for_function("__mdState().worldPose === null")
        wait_for_spoken_line(page)
    assert page.evaluate("__mdState().near === null && __mdState().worldPose === null")
    page.tap("#btn-map-action")
    assert page.evaluate("__mdState().worldPose !== null"), "Single tap on #btn-map-action must engage pose (not double-fire & cancel!)"
    wait_for_spoken_line(page)
    page.tap("#btn-map-action")
    assert page.evaluate("__mdState().worldPose === null"), "Second tap on #btn-map-action must exit pose cleanly"

    # Verify all 4 expanded shops run natively in 1x (844x390) on iPhone 844x390 with 0 black bars!
    for shop_id in ("kb_shop", "coffee_shop", "bakery_shop", "flower_shop"):
        page.goto(url + f"?touch=1&interior={shop_id}")
        page.wait_for_function("(id)=>__mdState().interior===id", arg=shop_id)
        dims = page.evaluate("() => [document.querySelector('#map-canvas').width, document.querySelector('#map-canvas').height]")
        assert dims == [844, 390], f"Expected 1x (844x390) on iPhone for {shop_id}, got {dims}"
    page.goto(url + "?screen=calendar&month=0")
    counts = page.evaluate("""async () => {
      const items=LOVE_DATA.months.flatMap(m=>m.memories);
      const photos=items.filter(m=>m.type==='photo'), videos=items.filter(m=>m.type==='video');
      const audio=LOVE_DATA.months.map(m=>m.voice.src).filter(Boolean);
      const images=[...photos.map(m=>m.src), ...videos.map(m=>m.thumb).filter(Boolean)];
      for (const src of images) {
        const im=new Image(); im.src=src; await im.decode();
      }
      for (const src of [...videos.map(m=>m.src),...audio]) {
        const media=document.createElement(audio.includes(src)?'audio':'video');
        await new Promise((ok,fail)=>{
          const timer=setTimeout(()=>fail(Error(src)),8000);
          media.onloadedmetadata=()=>{clearTimeout(timer);ok()};
          media.onerror=()=>fail(Error(src));
          media.preload='metadata'; media.src=src;
        });
        if (!(media.duration>0)) throw Error(src);
      }
      return [new Set(items.map(m=>m.id)).size,photos.length,videos.length,audio.length];
    }""")
    assert counts == [59, 45, 14, 10], counts
    for month in range(12):
        assert page.is_visible("#voice-bar") == (month >= 2)
        assert page.evaluate("""() => {
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const g=rect('.cal-grid-wrap'), f=rect('.cal-footer');
            const inView=r=>r.width>0 && r.height>0 && r.left>=-1 && r.top>=-1 &&
              r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
            // Small landscape uses two columns: the footer can sit BESIDE the grid.
            const separate=g.right<=f.left+1 || f.right<=g.left+1 || g.bottom<=f.top+1 || f.bottom<=g.top+1;
            return separate && [g,f,rect('#btn-to-map'),rect('.cal-month-title')].every(inView);
        }""")
        if month == 2:
            page.screenshot(path=OUT / "calendar.png")
            page.tap("#btn-voice-play")
            page.wait_for_function("document.querySelector('audio').currentTime>0.05")
            page.tap("#btn-voice-play")
            page.locator(".cal-cell.has-memory").first.tap()
            page.wait_for_selector("#mem-img:visible")
            page.tap("#btn-mem-close")
        page.tap("#btn-next-month")
    page.goto(url + "?screen=calendar&mem=mar-24-c")
    page.wait_for_selector("#mem-video:visible")
    assert "МАРТ" in page.inner_text("#cal-month-title")
    if page.evaluate("document.querySelector('#mem-video').paused"):
        page.tap("#btn-vid-play")
    page.wait_for_function("document.querySelector('#mem-video').currentTime>0.05")
    page.tap("#btn-mem-close")
    page.tap("#btn-to-map")
    page.tap("#btn-trail-finale")
    page.wait_for_selector("#btn-open-letter:visible")
    page.tap("#btn-open-letter")
    page.wait_for_selector("#letter-body:visible")
    page.tap("#btn-letter-epilogue")
    page.wait_for_selector(".epilogue-overlay canvas:visible")
    page.locator(".epilogue-overlay button").first.tap()
    page.wait_for_selector(".epilogue-overlay", state="detached")
    page.tap("#btn-open-letter")
    page.tap("#btn-restart")
    page.wait_for_selector("#btn-start:visible")
    page.set_viewport_size({"width":390, "height":844})
    page.wait_for_selector("#rotate-overlay:visible")
    print("Photos, videos, voice notes, 12 calendar pages, finale and restart passed")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    errors = []
    with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(channel="chrome")
        try:
            for mobile in (False, True):
                page = browser.new_page(has_touch=mobile, is_mobile=mobile, viewport=(
                    {"width":844, "height":390} if mobile else {"width":1024, "height":600}))
                page.set_default_timeout(7000)
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                page.on("response", lambda r: errors.append(r.url) if r.status>=400 else None)
                page.on("console", lambda m: errors.append(f"{m.text} {m.location.get('url','')}") if m.type=="error" else None)
                page.on("requestfailed", lambda q: errors.append(f"{q.failure} {q.url}") if q.failure and "REFUSED" in q.failure else None)
                if mobile:
                    check_album(page, url)
                else:
                    check_trip(page, url)
                    check_gym(page, url)
                page.close()
        finally:
            browser.close()
            server.shutdown()
    assert not errors, errors
