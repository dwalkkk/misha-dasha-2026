"""Independent touch checks for photo-only finale navigation.

Playback uses locally generated pictures; no personal images are captured in
the evidence. Chrome tests both iPhone landscape sizes and emulates its insets.
Windows WebKit provides an additional engine check when installed.
"""
import io
import os
from pathlib import Path
import threading

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from playtest_map import QuietHandler, ThreadingHTTPServer


def illustration(url):
    palette = ["#d7a47c", "#818fbc", "#8bafad", "#9f80a9", "#e5bc69", "#b37276"]
    n = sum(url.encode("utf-8")) % len(palette)
    w, h = ((180, 95), (110, 150), (124, 124))[n % 3]
    tile = Image.new("RGB", (w, h), palette[n])
    draw = ImageDraw.Draw(tile)
    draw.polygon([(0,h), (10,h*.54), (w*.42,h*.68), (w*.68,h*.41), (w,h*.64), (w,h)],
                 fill=palette[(n+4) % len(palette)])
    draw.ellipse((w*.21,h*.14,w*.39,h*.33), fill="#f3dcac")
    for x,y in [(3,3),(w-8,3),(3,h-8),(w-8,h-8)]:
        draw.rectangle((x,y,x+5,y+5), fill="#fff1d2")
    f = io.BytesIO()
    tile.save(f, "PNG")
    return f.getvalue()


def mock_media(page):
    for folder in ("photos", "thumbs"):
        page.route(f"**/media/{folder}/**", lambda r: r.fulfill(
            status=200, content_type="image/png", body=illustration(r.request.url)
        ))


def body_rect(page, sel):
    box = page.locator(sel).bounding_box()
    assert box, sel
    return box


def center(page, sel):
    r = body_rect(page, sel)
    return r["x"]+r["width"]/2, r["y"]+r["height"]/2


def assert_target(page, sel, width, height, safe):
    left,right,bottom = safe
    r = body_rect(page, sel)
    assert min(r["width"], r["height"]) >= 44, (sel, r)
    assert r["x"] >= left and r["x"]+r["width"] <= width-right+.5, (sel, r, safe)
    assert r["y"]>=0 and r["y"]+r["height"] <= height-bottom+.5, (sel,r,safe)
    x,y = center(page, sel)
    assert page.evaluate("([sel,x,y])=>!!document.elementFromPoint(x,y)?.closest(sel)", [sel,x,y])
    return r


def shot(page, out, stem):
    if out:
        page.screenshot(path=out / f"{stem}.png", scale="css", animations="disabled")


def boot(page, url):
    mock_media(page)
    page.goto(f"{url}?screen=finale&story=all")
    page.wait_for_function("__mdBootReady===true && __mdState().screen==='finale'")
    page.locator("#heart-stage .story-heart-board").wait_for(state="visible")
    page.wait_for_function("document.querySelector('#heart-stage .story-heart-tile img')?.naturalWidth > 0")


def verify_stage(page, height, safe):
    assert page.locator("#heart-stage .story-heart-feature").count() == 0
    assert page.locator("#heart-stage > canvas.photo-heart-vfx-surface").evaluate(
        "(e)=>getComputedStyle(e).pointerEvents==='none'")
    controls = ["#btn-finale-map", "#btn-open-finale-gallery", "#btn-open-letter", "#btn-epilogue"]
    bounds = [assert_target(page, s, 844, height, safe) for s in controls]
    header = body_rect(page, ".finale-header")
    stage = body_rect(page, "#heart-stage")
    heart = page.locator(".story-heart-board").evaluate("""board=>{
        const boxes=[...board.querySelectorAll('.story-heart-print')].map(e=>e.getBoundingClientRect());
        const x=Math.min(...boxes.map(r=>r.left)), y=Math.min(...boxes.map(r=>r.top));
        return {x,y,width:Math.max(...boxes.map(r=>r.right))-x,
                height:Math.max(...boxes.map(r=>r.bottom))-y};
    }""")
    footer = body_rect(page, ".finale-footer")
    title = body_rect(page, ".finale-badge")
    assert heart["y"] >= header["y"]+header["height"]-1
    assert heart["y"]+heart["height"] <= height-safe[2]+.5, (heart, safe)
    for a in range(len(bounds)):
        for b in range(a+1,len(bounds)):
            p,q=bounds[a],bounds[b]
            assert min(p["x"]+p["width"],q["x"]+q["width"]) <= max(p["x"],q["x"]) or \
                   min(p["y"]+p["height"],q["y"]+q["height"]) <= max(p["y"],q["y"]), (controls[a],controls[b])
    assert max(p["y"] for p in bounds)-min(p["y"] for p in bounds) < 3, bounds
    assert title["x"]+title["width"] <= footer["x"]-3, (title,footer)
    assert stage["height"] >= height-60, stage
    return round(stage["height"]),round(heart["height"])


def verify_navigation(page, out, height):
    stage = page.locator("#heart-stage")
    if int(stage.get_attribute("data-heart-page-count")) > 1:
        pager = page.locator("#btn-heart-next")
        r = body_rect(page,"#btn-heart-next")
        assert min(r["width"],r["height"]) >= 44
        prev = stage.get_attribute("data-heart-page")
        initial = set(page.locator(".story-heart-tile").evaluate_all("tt=>tt.map(e=>e.dataset.memoryId)"))
        pager.tap()
        page.wait_for_function("(prev)=>document.getElementById('heart-stage').dataset.heartPage!==prev", arg=prev)
        final = set(page.locator(".story-heart-tile").evaluate_all("tt=>tt.map(e=>e.dataset.memoryId)"))
        assert initial and final and not initial.intersection(final)
        page.locator("#btn-heart-prev").tap()
        page.wait_for_function("(prev)=>document.getElementById('heart-stage').dataset.heartPage===prev", arg=prev)
    # Pick a genuinely exposed photo in the collage, retaining its original ID.
    tile = page.locator(".story-heart-tile[data-memory-id]").evaluate_all("""tiles=>tiles.find(t=>{
       const r=t.getBoundingClientRect();
       return (t.getAttribute("aria-label")||"").startsWith("Открыть фото") && r.width>0 && r.height>0 && !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-memory-id="'+t.dataset.memoryId+'"]');
    })?.dataset.memoryId""")
    assert tile, "No photo center is a touch target"
    b = page.locator(f'.story-heart-tile[data-memory-id="{tile}"]')
    b.tap()
    page.locator("#memory-modal").wait_for(state="visible")
    page.wait_for_function("document.getElementById('mem-img').naturalWidth>0")
    assert page.evaluate("getComputedStyle(document.getElementById('mem-img')).objectFit") == "contain"
    if page.locator("#btn-mem-next").is_visible():
        counter = page.locator("#mem-counter").inner_text()
        page.locator("#btn-mem-next").tap()
        assert page.locator("#mem-counter").inner_text() != counter
        page.locator("#btn-mem-prev").tap()
        assert page.locator("#mem-counter").inner_text() == counter
    page.locator("#btn-mem-close").tap()
    page.locator("#memory-modal").wait_for(state="hidden")

    page.locator("#btn-open-finale-gallery").tap()
    page.locator("#finale-gallery-modal").wait_for(state="visible")
    total = page.evaluate("LOVE_DATA.months.flatMap(m=>m.memories||[]).length")
    assert page.locator(".finale-gallery-tile").count() == total
    assert page.locator("#screen-finale").evaluate("(e)=>!!e.closest('[inert]')")
    if height == 390:
        # Portrait intentionally gates the game, but does not close the gallery
        # or allow an old modal tap to leak through on returning to landscape.
        page.set_viewport_size({"width":390,"height":844})
        page.locator("#rotate-overlay").wait_for(state="visible")
        page.wait_for_function("document.getElementById('app').inert")
        page.set_viewport_size({"width":844,"height":height})
        page.locator("#rotate-overlay").wait_for(state="hidden")
        page.wait_for_function("!document.getElementById('app').inert")
        assert page.locator("#finale-gallery-modal").is_visible()
    page.locator("#btn-close-finale-gallery").tap()
    page.locator("#finale-gallery-modal").wait_for(state="hidden")

    page.locator("#btn-open-letter").tap()
    page.locator("#letter-modal").wait_for(state="visible")
    assert page.locator("#screen-finale").evaluate("(e)=>!!e.closest('[inert]')")
    assert page.locator("#letter-body").inner_text().strip()
    page.locator("#btn-letter-back").tap()
    page.locator("#letter-modal").wait_for(state="hidden")

    page.locator("#btn-epilogue").tap()
    page.locator(".epilogue-overlay canvas").wait_for(state="visible")
    dock = page.locator(".epilogue-overlay")
    current = dock.locator("[aria-pressed=true]").get_attribute("aria-label")
    dock.get_by_role("button", name="Следующая сцена").tap()
    page.wait_for_function(
        "(current)=>document.querySelector('.epilogue-overlay [aria-pressed=true]').getAttribute('aria-label')!==current",
        arg=current)
    dock.get_by_role("button", name="Предыдущая сцена").tap()
    page.wait_for_function(
        "(current)=>document.querySelector('.epilogue-overlay [aria-pressed=true]').getAttribute('aria-label')===current",
        arg=current)
    dock.get_by_role("button", name="Закрыть").tap()
    page.locator(".epilogue-overlay").wait_for(state="detached")
    shot(page, out, f"finale-chrome-{height}")
    page.locator("#btn-finale-map").tap()
    page.wait_for_function("__mdState().screen==='map'")


def run():
    output = os.getenv("PHOTO_HEART_NAV_EVIDENCE")
    out = Path(output) if output else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1",0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            url=f"http://127.0.0.1:{server.server_port}/index.html"
            device=dict(pw.devices["iPhone 13 landscape"])
            device.pop("default_browser_type",None)
            modes=[("Chromium",pw.chromium,{"channel":"chrome"},True)]
            if Path(pw.webkit.executable_path).exists():
                modes.append(("Windows WebKit",pw.webkit,{},False))
            for name, engine, options, override in modes:
                with engine.launch(headless=True, **options) as browser:
                    for height in (390,300):
                        ctx=browser.new_context(**{**device,"viewport":{"width":844,"height":height}},
                                                reduced_motion="reduce")
                        ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
                        page=ctx.new_page()
                        page.set_default_timeout(12000)
                        page.set_viewport_size({"width":844,"height":height})
                        errors=[]
                        page.on("pageerror", lambda e: errors.append(str(e)))
                        if override:
                            cdp=ctx.new_cdp_session(page)
                            cdp.send("Emulation.setSafeAreaInsetsOverride",
                                     {"insets":{"left":47,"right":47,"top":0,"bottom":21}})
                        boot(page,url)
                        stage,heart=verify_stage(page,height,(47,47,21) if override else (0,0,0))
                        assert page.evaluate("devicePixelRatio===3")
                        verify_navigation(page,out if override else None,height)
                        assert not errors,errors
                        print(f"{name} 844×{height}@3: controls 44+ px, stage {stage}px, heart {heart}px; photo/gallery/letter/epilogue/map touch passed",flush=True)
                        ctx.close()
    finally:
        server.shutdown()


if __name__=="__main__":
    run()
