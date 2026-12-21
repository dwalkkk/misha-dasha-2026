"""Remaining-audit regression: real keyboard cadence + proportional exterior art."""
import argparse
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import gettempdir

from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get("QA_OUT_DIR", str(Path(gettempdir())/"dot-md2026-complete")))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass

def serve(path):
    s=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(path)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s,f"http://127.0.0.1:{s.server_port}/"

def treadmill(browser,url,name,accept):
    ctx=browser.new_context(viewport={"width":1366,"height":768})
    pg=ctx.new_page()
    pg.goto(url+"?interior=gym&ix=726&iy=538")
    pg.wait_for_function("window.__mdBootReady && __mdState().near==='gym_treadmill'",timeout=9000)
    pg.evaluate("""() => {
      const o=GymCanvasGames.update, h=GymCanvasGames.hit;
      GymCanvasGames.hit=(s)=>{const meters=s.reps,r=h(s); if(s.gameId==='treadmill'&&r.stumble&&s.reps<meters)
        window.dotTreadPenalty=meters-s.reps; return r;};
      GymCanvasGames.update=(s,dt)=>{const r=o(s,dt); if(s.gameId==='treadmill') window.dotTread={pace:s.pace, meters:s.reps};return r};
    }""")
    pg.keyboard.press("KeyE")
    pg.wait_for_function("window.__gymActive==='treadmill' && window.dotTread",timeout=5500)
    pg.wait_for_timeout(300)
    # Six real taps approximately four times per second from the same spawn state.
    for _ in range(6):
        pg.keyboard.press("Space")
        pg.wait_for_timeout(240)
    first=pg.evaluate("window.dotTread.meters")
    pg.screenshot(path=str(OUT/(name+"-treadmill.png")))
    print(name,"distance after six steady taps:",round(first,2),flush=True)
    if accept:
        assert first>=10,(first,pg.evaluate("window.dotTread"))
        for _ in range(14):
            pg.keyboard.press("Space")
            pg.wait_for_timeout(12)
            if pg.evaluate("window.dotTreadPenalty") is not None: break
        after=pg.evaluate("window.dotTread.meters")
        assert pg.evaluate("window.dotTreadPenalty") == 8,(first,after)
        pg.wait_for_timeout(740)
        for _ in range(56):
            if pg.evaluate("window.__gymActive!=='treadmill'"):break
            pg.keyboard.press("Space")
            pg.wait_for_timeout(232)
        assert pg.evaluate("JSON.parse(localStorage.md2026_story_v1).completed.includes('treadmill')")
        print("stumble reduced distance from",round(first,2),"to",round(after,2),"; finished 100m after resuming",flush=True)
    ctx.close()
    return first

def structures(browser,url):
    pg=browser.new_page(viewport={"width":1280,"height":900})
    pg.goto(url+"?story=all&screen=map",wait_until="domcontentloaded")
    pg.wait_for_function("window.__mdBootReady && !!PixelSprites")
    pg.wait_for_timeout(470)
    pg.evaluate("""() => {
      const can=document.createElement('canvas'); can.id='qa-facades';
      can.width=660; can.height=705;
      can.style='position:fixed;left:0;top:0;z-index:9999;image-rendering:pixelated';
      document.body.appendChild(can);
      const cx=can.getContext('2d'); cx.imageSmoothingEnabled=false;
      cx.fillStyle='#283e42';cx.fillRect(0,0,660,705);
      cx.fillStyle='#42533b';cx.fillRect(0,668,660,37);
      cx.fillStyle='#657259';cx.fillRect(0,668,660,2);
      PixelSprites.drawLandmark(cx,'kb_shop',155,668,3,0,'summer');
      PixelSprites.drawYasnayaTower(cx,475,668,3,0);
      const h=document.createElement('canvas');h.width=h.height=128;
      const p=h.getContext('2d');p.imageSmoothingEnabled=false;
      PixelSprites.drawCharacter(p,'misha',64,41,2,0,'summer',false,'down',{});
      const {data}=p.getImageData(0,0,128,128);
      let l=128,t=128,r=-1,b=-1;
      for(let i=3;i<data.length;i+=4) if(data[i]>240){const k=(i-3)/4,x=k%128,y=k>>7;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
      for(const x of [324,625]) if(r>=0)cx.drawImage(h,l,t,r-l+1,b-t+1,x,669-(b-t+1),r-l+1,b-t+1);
    }""")
    data=pg.locator('#qa-facades').screenshot()
    pg.close()
    return Image.open(BytesIO(data)).convert("RGB")

def make_board(ims,names,basename):
    size=(sum(im.width for im in ims)+32+16*(len(ims)-1), max(im.height for im in ims)+63)
    out=Image.new("RGB",size,"#181e29"); d=ImageDraw.Draw(out)
    font=ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf",20)
    x=16
    for im,name in zip(ims,names):
        d.text((x,10),name,font=font,fill="#fff2c6")
        out.paste(im,(x,40));x+=im.width+16
    out.save(OUT/(basename+".jpg"),quality=92,optimize=True)

def autumn_lamps(browser, url):
    ctx=browser.new_context(viewport={"width":1366,"height":768})
    pg=ctx.new_page()
    pg.goto(url+"?story=all&screen=map",wait_until="domcontentloaded")
    pg.wait_for_function("window.__mdBootReady")
    pg.evaluate("""() => {
      const v=JSON.parse(localStorage.md2026_story_v1);
      v.octLamps=[]; localStorage.md2026_story_v1=JSON.stringify(v);
    }""")
    pg.goto(url+"?screen=map",wait_until="domcontentloaded")
    pg.wait_for_function("window.__mdBootReady")
    stops=pg.evaluate("TrailWorld.storyPoints.octLamps.map(p=>[p.x,p.y])")
    assert len(stops)==4
    for i,(x,y) in enumerate(stops,1):
      if pg.evaluate("__mdState().cinematicActive || __mdState().dialogueOpen()"): pg.keyboard.press("Escape")
      pg.evaluate("([x,y])=>__mdState().teleport(x,y)",[x,y+18])
      pg.keyboard.down("ArrowUp")
      try:
        pg.wait_for_function("n=>JSON.parse(localStorage.md2026_story_v1).octLamps.length===n",arg=i,timeout=3500)
      finally:
        pg.keyboard.up("ArrowUp")
    pg.reload();pg.wait_for_function("window.__mdBootReady")
    assert pg.evaluate("JSON.parse(localStorage.md2026_story_v1).octLamps.length") == 4
    ctx.close()
    print("Autumn: 4/4 lamps approached on foot, persisted after reload",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--before",type=Path)
    p=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    s,base=serve(ROOT); orig,prior=serve(p.before) if p.before else (None,None)
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel="chrome",headless=True)
            after=treadmill(b,base,"after",True)
            autumn_lamps(b,base)
            if prior:
                before=treadmill(b,prior,"before",False)
                assert after>=before+5,(before,after)
                make_board([structures(b,prior),structures(b,base)],
                 ["До: шаг этажей 31–39 px","После: шаг 60 px, проёмы на прежнем месте"],"facades-compare")
                files=[OUT/"before-treadmill.png",OUT/"after-treadmill.png"]
                frames=[Image.open(f).convert("RGB").resize((684,384),Image.Resampling.LANCZOS) for f in files]
                make_board(frames,[f"Раньше: {before:.1f} м за 6 нажатий",f"Теперь: {after:.1f} м за 6 нажатий"],"treadmill-compare")
            b.close()
    finally:
        s.shutdown();s.server_close()
        if orig:orig.shutdown();orig.server_close()
if __name__=="__main__":main()
