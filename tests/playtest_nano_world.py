"""Stage-2 world wiring, exact native pixels/shadows and both live viewport sizes.

QA_OUT_DIR optionally receives full, local-only screenshots (including thumbnails).
No player data or source artwork is changed by this test.
"""
import io
import os
import threading
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ["QA_OUT_DIR"]) if os.getenv("QA_OUT_DIR") else None
BOSSES = {0: "normal", 3: "boss_spring", 6: "boss_autumn", 11: "boss_winter"}

# Observe ONLY full sprite draws into the visible map, not the preloader, a
# mock atlas, a silhouette cache or an HTTP response that was never painted.
TRACE = r"""() => {
  const base=TrailWorld.draw, draw=CanvasRenderingContext2D.prototype.drawImage;
  window.shot={}; let view, prev;
  TrailWorld.draw=function(ctx,cx,cy,w,h,t,o) {
    if(ctx.canvas.id!=="map-canvas") return base.apply(this,arguments);
    view={cx,cy,sx:o.scaleX,sy:o.scaleY}; window.shot={}; prev=null;
    try{return base.apply(this,arguments);} finally{view=null;}
  };
  CanvasRenderingContext2D.prototype.drawImage=function(src,...a) {
    if(view && this.canvas.id==="map-canvas" && src instanceof HTMLImageElement){
      const path=src.currentSrc, m=this.getTransform();
      if(path.includes("/media/thumbs/") && a.length===4) prev={a,m};
      if(path.includes("/media/sprites/nano/") && a.length===2){
        const name=path.split("/").pop().split(".")[0], W=src.naturalWidth, H=src.naturalHeight;
        const x=m.e, y=m.f, ww=m.a*W, hh=m.d*H, canvas=this.canvas, r=canvas.getBoundingClientRect();
        const ox=name==="bus30_unified"?53:W/2, oy=name==="bus30_unified"?43:name==="bus_stop_unified"?39:name==="flower_bed_unified"?17:H;
        const world=[(x+m.a*ox)/view.sx+view.cx,(y+m.d*oy)/view.sy+view.cy];
        const same=prev && prev.m.a===m.a && prev.m.e===m.e && prev.m.f===m.f;
        const data={world, box:[r.x+x*r.width/canvas.width,r.y+y*r.height/canvas.height,
          ww*r.width/canvas.width,hh*r.height/canvas.height],
          step:[Math.abs(m.a)/view.sx,Math.abs(m.d)/view.sy], smooth:this.imageSmoothingEnabled,
          photo:name==="photo_stand_unified" && same ? prev.a : null};
        if(x>=0 && y>=0 && x+ww<=canvas.width && y+hh<=canvas.height)
          (window.shot[name]||=[]).push(data);
      }
    }
    return draw.apply(this,[src,...a]);
  };
}"""

NATIVE = r"""() => {
  const P=PixelSprites.nanoWorld;
  const keys=['bus','stop','bench','easel','lamp','bed',...['normal','spring','autumn','winter'].flatMap(f=>[f+'_closed',f+'_open'])];
  return keys.map(k=>{
    const im=P.image(k), c=document.createElement('canvas'), s=document.createElement('canvas');
    const w=im.naturalWidth,h=im.naturalHeight,q=s.getContext('2d',{willReadFrequently:true});
    s.width=w;s.height=h;q.drawImage(im,0,0);
    const raw=q.getImageData(0,0,w,h).data;
    c.width=320;c.height=180;const g=c.getContext('2d',{willReadFrequently:true});
    P.draw(g,k,130,110);const pixels=g.getImageData(0,0,c.width,c.height).data;
    const left=130-2*(k==='bus'?53:w/2),top=110-2*(k==='bus'?43:k==='stop'?39:k==='bed'?17:h);
    let mismatch=0,touch=0;
    for(let x=0;x<w;x++){
      let bottom=-1;
      for(let y=0;y<h;y++){
        const a=(y*w+x)*4;if(raw[a+3]!==255)continue;bottom=y;
        for(let dx=0;dx<2;dx++)for(let dy=0;dy<2;dy++){
          const b=((top+y*2+dy)*c.width+left+x*2+dx)*4;
          for(let j=0;j<4;j++) if(raw[a+j]!==pixels[b+j]) mismatch++;
        }
      }
      if(bottom>=0){
        const b=((top+2*(bottom+1))*c.width+left+2*x)*4;
        if(pixels[b+3]>35 && pixels[b+3]<110)touch++;
      }
    }
    return [k,mismatch,touch];
  });
}"""


def run_view(browser, url, w, h):
    ctx = browser.new_context(viewport=dict(width=w, height=h),
                              device_scale_factor=3 if w == 844 else 1,
                              is_mobile=w == 844, has_touch=w == 844)
    page = ctx.new_page()
    errs, returned, cards, visited = [], Counter(), [], set()
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    def response(r):
        if r.status >= 400: errs.append(f"{r.status} {r.url}")
        if "/media/sprites/nano/" in r.url and r.status < 400:
            returned[r.url.split("/")[-1]] += 1
    page.on("response", response)
    # Force a cold decode on both viewports. Boot and fallback do not wait for art.
    page.add_init_script("""(() => {
      const decode=HTMLImageElement.prototype.decode;
      const gate=new Promise(ok=>window.releaseNano=ok);
      HTMLImageElement.prototype.decode=function(){
        const p=decode.call(this);
        return this.src.includes('/media/sprites/nano/')?p.then(()=>gate):p;
      };
    })()""")

    def snapshot(stem, tag, x, y, px=None, py=None):
        if px is not None:
            page.evaluate("([x,y])=>__mdState().teleport(x,y)", [px,py])
        args=[tag,x,y]
        expr="""([tag,x,y]) => window.shot[tag]?.find(d=>Math.abs(d.world[0]-x)<=2 &&
          Math.abs(d.world[1]-y)<=2)"""
        page.wait_for_function(expr,arg=args,timeout=14000)
        page.wait_for_timeout(240)
        hit=page.evaluate(expr,args)
        assert hit and not hit["smooth"] and all(abs(v-2)<1e-6 for v in hit["step"]), (tag,hit)
        if tag=="photo_stand_unified":
            xx, yy, ww, hh=hit["photo"]
            assert 6<=xx and xx+ww<=22 and 17<=yy and yy+hh<=27, hit
        visited.add(tag)
        if OUT:
            shot=page.screenshot(scale="css")
            (OUT/f"nano-{w}-{stem}.png").write_bytes(shot)
            xx,yy,ww,hh=hit["box"]
            im=Image.open(io.BytesIO(shot)).convert("RGB")
            box=(max(0,int(xx)-14),max(0,int(yy)-14),min(w,int(xx+ww)+18),min(h,int(yy+hh)+18))
            tile=im.crop(box); tile.thumbnail((244,127),Image.Resampling.NEAREST)
            if tile.width<120 and tile.height<66:tile=tile.resize((tile.width*2,tile.height*2),Image.Resampling.NEAREST)
            cards.append((stem,tile))

    for opened in (False, True):
        # The second deep link is the game's own completed-save fixture. Map's
        # end-to-end playtest separately earns all 12 entries through gameplay.
        page.goto(url+("?story=all" if opened else "?story=reset")+"&screen=map"+("&touch=1" if w==844 else ""),wait_until="networkidle")
        page.wait_for_function("window.__mdBootReady===true")
        assert page.evaluate("""() => {
          const s=PixelSprites, c=document.createElement('canvas');c.width=180;c.height=120;
          const g=c.getContext('2d',{willReadFrequently:true});
          s.drawBusStop(g,88,92,2,null,0);
          return !s.nanoWorld.image('stop') && g.getImageData(0,0,180,120).data.some((v,i)=>i%4===3 && v===255);
        }""")
        page.evaluate("releaseNano()")
        page.evaluate("PixelSprites.nanoWorld.preload()")
        if not opened:
            assert page.evaluate("""() => {
              const c=document.createElement('canvas'); c.width=600;c.height=380;
              const g=c.getContext('2d',{willReadFrequently:true});
              PixelSprites.drawLandmark(g,'gym',231,243,3,1.2,'summer');
              PixelSprites.drawBuildingOpenDoor(g,'gym',231,243,3,.6);
              const rgba=new Uint32Array(g.getImageData(0,0,c.width,c.height).data.buffer);
              for(let y=0;y<c.height;y+=2) for(let x=0;x<c.width;x+=2){
                const i=y*c.width+x;
                if(rgba[i]!==rgba[i+1]||rgba[i]!==rgba[i+c.width]||rgba[i]!==rgba[i+c.width+1])return false;
              }
              return true;
            }"""), "Astron facade, authentic crest or moving door is off the common 2wu grid"
            pixels=page.evaluate(NATIVE)
            assert all(mismatch==0 and contact>0 for _,mismatch,contact in pixels),pixels
        if page.evaluate("__mdState().dialogueOpen()"): page.keyboard.press("Escape")
        page.evaluate(TRACE)
        for idx,fam in BOSSES.items():
            state="open" if opened else "closed"
            key=f"chest_{fam}_{state}"
            sp=page.evaluate("i=>TrailWorld.getChestSpot(i)",idx)
            x,y=sp["x"],sp["y"]
            snapshot(key,key,x,y,x-96,y+30)
        if not opened: continue
        # Compare actual Astron facade, heroes and passing NPCs at normal game zoom.
        page.evaluate("""() => {
          const S=PixelSprites, landmark=S.drawLandmark, people=S.drawNpcCharacter;
          const inView=(c,x,y)=>{if(c.canvas.id!=='map-canvas')return false;
            const p=new DOMPoint(x,y).matrixTransform(c.getTransform());
            return p.x>=0&&p.x<c.canvas.width&&p.y>=0&&p.y<c.canvas.height;};
          S.drawLandmark=function(c,id,x,y,...a){
            if(id==='gym'&&inView(c,x+35,y-55))window.lastGym=performance.now();
            return landmark.call(this,c,id,x,y,...a);};
          S.drawNpcCharacter=function(c,p,x,y,...a){
            if(inView(c,x,y-18))window.lastGymNpc=performance.now();
            return people.call(this,c,p,x,y,...a);};
        }""")
        gym=page.evaluate("TrailWorld.spots.find(s=>s.landmark==='gym')")
        page.evaluate("s=>__mdState().teleport(s.x+52,s.y+40)",gym)
        page.wait_for_function("performance.now()-window.lastGym<400 && performance.now()-window.lastGymNpc<400",timeout=12000)
        if OUT: page.screenshot(path=OUT/f"nano-{w}-astron-and-npcs.png",scale="css")
        def prop(kind):
            return page.evaluate("k=>TrailWorld.getDecorItems().find(v=>v.kind===k)",kind)
        for kind,name in [("bus30","bus30_unified"),("bus_stop","bus_stop_unified"),
                          ("lamp","lamp_unified"),("flower_bed","flower_bed_unified")]:
            p=prop(kind);x,y=p["x"],p["y"]
            px,py=(x-95,y-36 if kind=="bus_stop" else y+6) if kind.startswith("bus") else (x+75,y+30)
            snapshot(kind,name,x,y,px,py)
        sp=page.evaluate("TrailWorld.spots.find(v=>v.kind==='memory' && v.thumbSrc)")
        snapshot("photo","photo_stand_unified",sp["x"],sp["postFootY"],sp["x"]+92,sp["postFootY"]+24)
        benches=page.evaluate("TrailWorld.spots.filter(s=>s.id.startsWith('wi-bench-'))")
        for sp in benches:
            page.evaluate("s=>__mdState().teleport(s.doorX,s.doorY)",sp)
            page.wait_for_timeout(120)
            if page.evaluate("__mdState().near")!=sp["id"]:continue
            page.keyboard.press("e")
            page.wait_for_function("__mdState().worldPose==='bench_sit'")
            snapshot("seated-bench","bench_unified",sp["x"],sp["y"])
            break
        else: raise AssertionError("No accessible bench")
    expected={f.name for f in (ROOT/"media/sprites/nano").glob("*.png")}
    assert len(visited)==14 and {v+".png" for v in visited}==expected==set(returned) and not errs,(visited,returned,errs)
    if OUT:
        sheet=Image.new("RGB",(3*258,((len(cards)+2)//3)*158),"#222730")
        d=ImageDraw.Draw(sheet)
        for i,(name,tile) in enumerate(cards):
            x=(i%3)*258;y=(i//3)*158
            sheet.paste(tile,(x+(258-tile.width)//2,y+5+(127-tile.height)//2))
            d.text((x+8,y+138),name,fill="#f7e7c2")
        sheet.save(OUT/f"nano-{w}-contact.png")
    print(f"{w}x{h}: 14/14 decoded, visible and drawn at 2wu; 14 exact contact shadows; photo contained; real seated pair; zero console/page/HTTP errors.")
    ctx.close()


if __name__=="__main__":
    if OUT: OUT.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1",0),QuietHandler) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        br=pw.chromium.launch(channel="chrome",headless=True)
        try:
            for size in ((1920,1080),(844,390)):
                run_view(br,f"http://127.0.0.1:{server.server_port}/index.html",*size)
        finally:
            br.close();server.shutdown()
