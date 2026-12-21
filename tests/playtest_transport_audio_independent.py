"""Independent touch QA for rotating Audi, route 30 and audio controls.

This uses Chromium's real touch dispatch and a locally served game. The road
and approach positions are fixtures; entry, exit and controls use real taps.
"""
import argparse
import json
import math
import os
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

from playtest_map import QuietHandler, ThreadingHTTPServer


IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
          "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")

CAR_TRACE = """() => {
    const origDraw=TrailWorld.draw, origCar=PixelSprites.drawCar8, origPerson=PixelSprites.drawCharacter;
    let active=null;
    window.__transportQaFrames=[];
    PixelSprites.drawCar8=function(ctx,x,y,scale,color,dir,opts){
      if(active)active.cars.push({dir,opts:{...opts}});
      return origCar.apply(this,arguments);
    };
    PixelSprites.drawCharacter=function(ctx,who,x,y,scale,frame,season,flip,dir,opts){
      if(active && (who==='dasha'||who==='misha'))active.people.push({who,x,y,alpha:ctx.globalAlpha});
      return origPerson.apply(this,arguments);
    };
    TrailWorld.draw=function(ctx,cx,cy,vw,vh,time,opts){
      const f={cars:[],people:[],transfer:__mdState().carTransfer || null};
      active=f;
      const result=origDraw.apply(this,arguments);
      active=null;
      if(f.cars.length)window.__transportQaFrames.push(f);
      return result;
    };
}"""

BUS_TRACE = """() => {
    const orig=TrailWorld.draw;
    window.__transportQaBus=[];
    TrailWorld.draw=function(ctx,cx,cy,vw,vh,time,opts){
      if(opts.busBoard)window.__transportQaBus.push(opts.busBoard);
      return orig.apply(this,arguments);
    };
}"""


def new_map(br, url, height):
    ctx = br.new_context(viewport={"width": 844, "height": height}, user_agent=IPHONE,
                         has_touch=True, is_mobile=True, device_scale_factor=3)
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
    page = ctx.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"{url}?story=all&touch=1&screen=map")
    page.wait_for_function("__mdBootReady===true && __mdState().screen==='map'")
    page.locator("#touch-dpad").wait_for(state="visible")
    return ctx, page, errors


def snapshot(page, out, stem):
    if out:
        page.screenshot(path=out / f"{stem}.png", scale="css")


def center(page, selector):
    r = page.locator(selector).bounding_box()
    assert r, selector
    return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


def assert_frame_motion(frames, heading, phase):
    assert len(frames) >= 5, (heading, phase, len(frames))
    assert all(car["dir"] == heading for f in frames for car in f["cars"]), (heading, phase)
    assert all(p["alpha"] >= .98 for f in frames for p in f["people"]), (heading, phase, "ghosted person")
    for hero in ("dasha", "misha"):
        poses = [[p["x"], p["y"]] for f in frames for p in f["people"] if p["who"] == hero]
        assert len(poses) > 4 and len({tuple(p) for p in poses}) >= 4, (heading, phase, hero, poses)

    visible_stages = [f["transfer"] for f in frames if f["transfer"]]
    assert len(visible_stages) >= 5, (heading, phase, "missing transfer stages")
    occupancy = list(dict.fromkeys((f["occupants"]["misha"], f["occupants"]["dasha"])
                                    for f in visible_stages))
    expected = [(True, True), (False, True), (False, False)] if phase == "exit" else [
        (False, False), (False, True), (True, True)]
    assert occupancy == expected, (heading, phase, occupancy)
    for hero in ("dasha", "misha"):
        other = "misha" if hero == "dasha" else "dasha"
        assert any(f["doors"][hero] > .7 and f["doors"][other] < .2
                   for f in visible_stages), (heading, phase, f"separate door of {hero}")
        assert not any(f["occupants"][hero] and f["poses"][hero]["draw"]
                       for f in visible_stages), (heading, phase, f"duplicate seated and outside {hero}")


def audi(br, url, out):
    ctx, page, errors = new_map(br, url, 390)
    page.evaluate(CAR_TRACE)
    traces = {}
    for d in (6, 0, 1, 2, 3, 4, 5, 7):
        a = d * math.pi / 4
        page.evaluate("a => __mdState().boardCarInstant(2760,1845,a)", a)
        page.wait_for_function('__mdState().driving && __mdState().near==="trail-car"')
        if d == 6:
            page.wait_for_timeout(450)
            snapshot(page, out, "independent-up-seated")
        page.evaluate("window.__transportQaFrames=[]")
        page.locator("#btn-map-action").tap()
        page.wait_for_function("!__mdState().driving")
        if d == 6:
            page.wait_for_function("__mdState().carTransfer?.doors?.misha>.65")
            snapshot(page, out, "independent-up-exit-driver")
            page.wait_for_function("__mdState().carTransfer?.doors?.dasha>.65")
            snapshot(page, out, "independent-up-exit-passenger")
        # Wait until world interactions return after the full exit cutscene.
        page.wait_for_function("!__mdState().driving && __mdState().near==='trail-car'")
        assert page.evaluate("__mdState().dir8") == d
        assert abs(page.evaluate("__mdState().carAngle") - a) < 1e-8
        e = page.evaluate("window.__transportQaFrames")
        traces[f"{d}-exit"] = e
        assert_frame_motion(e, d, "exit")

        page.evaluate("window.__transportQaFrames=[]")
        page.locator("#btn-map-action").tap()
        if d == 6:
            page.wait_for_function("__mdState().carTransfer?.doors?.dasha>.65")
            snapshot(page, out, "independent-up-enter-passenger")
            page.wait_for_function("__mdState().carTransfer?.doors?.misha>.65")
            snapshot(page, out, "independent-up-enter-driver")
        page.wait_for_function("__mdState().driving")
        assert page.evaluate("__mdState().dir8") == d
        assert abs(page.evaluate("__mdState().carAngle") - a) < 1e-8
        q = page.evaluate("window.__transportQaFrames")
        traces[f"{d}-entry"] = q
        assert_frame_motion(q, d, "entry")
        print(f"Audi {d}: touch entry and exit, moving opaque actors, stable parked heading", flush=True)
    if out:
        summary = {k: {"renderedFrames": len(v), "stagedFrames": sum(bool(f["transfer"]) for f in v)}
                   for k,v in traces.items()}
        (out / "independent-audi-traces.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    assert not errors, errors
    ctx.close()


def events(page):
    return page.evaluate("__sfxState().recentCueEvents || []")


def clock_marker(page):
    return int(page.evaluate("performance.now()"))


def after(page, marker, group=None):
    return [event for event in events(page)
            if event["ms"] >= marker and (group is None or event["group"] == group)]


def assert_catalog_samples(page, recorded):
    for event in recorded:
        key = event["kind"]
        if event["group"] == "ui":
            key = "ui_" + ("browse" if key == "click" else key)
        sample_list = page.evaluate("(key)=>__sfxState().catalogFor(key)", key)
        assert event["file"] in sample_list, (event, key, sample_list)


def wait_event(page, marker, group, kind):
    page.wait_for_function(
        "([ms,group,kind])=>__sfxState().recentCueEvents.some(e=>e.ms>=ms&&e.group===group&&e.kind===kind)",
        arg=[marker, group, kind], timeout=3000)


def bus(br, url, out):
    for height in (390, 300):
        ctx, page, errors = new_map(br, url, height)
        page.evaluate(BUS_TRACE)
        sp = page.evaluate('TrailWorld.spots.find(s => s.interactKind==="bus30")')
        geo = page.evaluate("s => PixelSprites.getMarshrutka30Geometry(s.x,s.y,3,false)", sp)
        page.evaluate("s => __mdState().teleport(s.doorX,s.y-70)", sp)
        page.wait_for_timeout(180)
        assert page.evaluate("__mdState().near") != sp["id"], "Must not offer boarding through the back"
        page.evaluate("s => __mdState().teleport(s.doorX,s.doorY+66)", sp)
        x, y = center(page, "#touch-dpad")
        cdp = ctx.new_cdp_session(page)
        def touch(kind, dx=0, dy=0):
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints":
                [] if kind == "touchEnd" else [{"id": 1, "x": x + dx, "y": y + dy}]})
        touch("touchStart")
        touch("touchMove", dy=-35)
        page.wait_for_function("g=>__mdState().py<g.y1+19", arg=geo)
        touch("touchEnd")
        assert page.evaluate("__mdState().near") == sp["id"]
        assert geo["y1"] + 3 < page.evaluate("__mdState().py") < geo["y1"] + 20
        action = page.locator("#btn-map-action")
        box = action.bounding_box()
        assert box and min(box["width"], box["height"]) >= 44
        snapshot(page, out, f"independent-route-{height}-door")
        boarding_start = clock_marker(page)
        action.tap()
        page.wait_for_function("__transportQaBus.some(f=>f.doorOpen>.95&&!f.hasDasha&&!f.hasMisha)")
        page.wait_for_function("__transportQaBus.some(f=>f.hasDasha&&!f.hasMisha)")
        page.wait_for_function("__transportQaBus.some(f=>f.hasDasha&&f.hasMisha)")
        assert page.evaluate("""g=>__transportQaBus.some(f=>f.hasDasha&&f.hasMisha
               && f.dasha.x===g.boardX && f.dasha.y===g.boardY
               && f.misha.x===g.boardX && f.misha.y===g.boardY)""", geo)
        snapshot(page, out, f"independent-route-{height}-seated")
        page.wait_for_function("__mdState().px===580 && __mdState().py===1210")
        assert not errors, errors
        heard = after(page, boarding_start, "transport")
        kinds = [event["kind"] for event in heard]
        expected = ["bus_door_open", "bus_signal", "bus_door_close", "bus_pullaway"]
        assert [kind for kind in kinds if kind in expected] == expected, heard
        assert_catalog_samples(page, heard)
        print(f"Route 30 {height}: back blocked; one tap boards both and lands at destination. Audio: {kinds}", flush=True)
        ctx.close()


def audio(br, url, out):
    ctx, page, errors = new_map(br, url, 300)
    # First gesture in the new document/profile must unlock only one confirm.
    page.goto(f"{url}?story=all&touch=1")
    page.wait_for_function("__mdBootReady===true")
    start = clock_marker(page)
    page.locator("#btn-start").tap()
    wait_event(page, start, "ui", "confirm")
    page.wait_for_function("__mdState().screen==='map'")
    page.wait_for_timeout(240)
    first = after(page, start, "ui")
    assert [event["kind"] for event in first] == ["confirm"], first
    assert_catalog_samples(page, first)
    assert page.evaluate("__sfxState().contextState") == "running"
    assert page.evaluate("__sfxState().busGains.uiBus > 0 && __sfxState().busGains.transportBus > 0")
    page.locator("#btn-trail-music").tap()
    panel = page.locator("#sound-settings-panel")
    panel.wait_for(state="visible")
    assert page.evaluate("__sfxState().enabled")
    rng = page.locator("#rng-sound-steps")
    old = int(rng.input_value())
    r = rng.bounding_box()
    page.touchscreen.tap(r["x"]+r["width"]*.28, r["y"]+r["height"]/2)
    value = int(rng.input_value())
    assert value < old, (old, value)
    assert abs(page.evaluate("__sfxState().busGains.footstepBus") - (value / 100)**2) < 0.006
    # Keyboard accessibility on the same live scale must not move the heroes.
    rng.focus()
    before = page.evaluate("[__mdState().px,__mdState().py]")
    page.keyboard.press("ArrowRight")
    assert int(rng.input_value()) == value + 1
    assert page.evaluate("[__mdState().px,__mdState().py]") == before
    page.locator("#btn-sound-master").tap()
    assert page.evaluate("__sfxState().busGains.masterBus") == 0
    assert not page.evaluate("__sfxState().enabled")
    snapshot(page, out, "independent-audio-muted-300")
    page.locator("#btn-sound-close").tap()
    start = clock_marker(page)
    page.locator("#btn-diary-toggle").tap()
    page.wait_for_timeout(100)
    page.locator("#btn-diary-close").tap()
    page.wait_for_timeout(240)
    assert not after(page, start), events(page)
    page.locator("#btn-trail-music").tap()
    next_live = clock_marker(page)
    page.locator("#btn-sound-master").tap()
    page.wait_for_timeout(280)
    assert not any(e["kind"] in {"page", "back"} for e in after(page, next_live)), events(page)
    page.locator("#btn-sound-master").tap()  # Persist mute again before reload.
    page.reload()
    page.wait_for_function("__mdBootReady===true")
    if page.evaluate("__mdState().screen==='title'"):
        page.locator("#btn-start").tap()
        page.wait_for_function("__mdState().screen==='map'")
    page.locator("#btn-trail-music").tap()
    assert int(rng.input_value()) == value + 1 and not page.evaluate("__sfxState().enabled")
    unmute = clock_marker(page)
    page.locator("#btn-sound-master").tap()
    assert page.evaluate("__sfxState().busGains.masterBus") == 1
    page.wait_for_timeout(280)
    assert not any(e["kind"] in {"page", "back"} for e in after(page, unmute)), events(page)
    page.locator("#btn-sound-close").tap()
    page.wait_for_timeout(100)
    diary = clock_marker(page)
    page.locator("#btn-diary-toggle").tap()
    wait_event(page, diary, "ui", "page")
    page.wait_for_timeout(95)
    page.locator("#btn-diary-close").tap()
    wait_event(page, diary, "ui", "back")
    diary_cues = after(page, diary, "ui")
    assert [e["kind"] for e in diary_cues] == ["page", "back"], diary_cues
    assert_catalog_samples(page, diary_cues)
    print(f"Audio HUD: touch range {old}→{value}; one first confirm, page/back, no muted or late cues; mute and settings persist.", flush=True)
    assert not errors, errors
    ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part", choices=["all","audi","bus","audio"], nargs="?", default="all")
    args = parser.parse_args()
    evidence = os.getenv("TRANSPORT_AUDIO_EVIDENCE")
    out = Path(evidence) if evidence else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1",0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            with pw.chromium.launch(channel="chrome", headless=True) as br:
                url = f"http://127.0.0.1:{server.server_port}/index.html"
                for name, run in (("bus",bus),("audio",audio),("audi",audi)):
                    if args.part in ("all", name):
                        run(br, url, out)
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
