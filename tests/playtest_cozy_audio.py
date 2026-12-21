"""Verify every cozy cue decodes in a browser and the original media are unchanged."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import json
import threading
from playwright.sync_api import sync_playwright
from playtest_map import ROOT, QuietHandler, ThreadingHTTPServer

COUNTS = dict(
    step_grass=4,step_dirt=4,step_stone=4,step_wood=4,step_carpet=3,step_leaves=3,step_snow=4,
    ui_browse=4,ui_back=2,ui_confirm=2,ui_dialogue=2,type_click=3,ui_page=3,ui_pickup=3,ui_achievement=2,
    trees_wind=1,nature_summer=1,nature_autumn=1,nature_winter=1,swing=2,room_door_open=1,room_door_close=1,
    engine=1,horn=1,car_door_open=2,car_door_close=2,car_belt=2,
    bus_air_brake=2,bus_door_open=2,bus_door_close=2,bus_signal=2,bus_pullaway=2,
    punch=2,whoosh=1,clink=1,firework=4,
)

DECODE = """async expected=>{
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const out=[];
  for(const [key,n] of Object.entries(expected)){
    const list=window.__sfxState().catalogFor(key);
    if(list.length!==n) throw Error(key+': '+list.length+' vs '+n);
    for(const src of list){
      if(!src.startsWith('media/sfx/cozy/')) throw Error('Not from cozy bank: '+src);
      const r=await fetch(src);if(!r.ok) throw Error(src+' '+r.status);
      const clip=await ctx.decodeAudioData(await r.arrayBuffer());
      const a=clip.getChannelData(0);let q=0,peak=0;
      for(let i=0;i<a.length;i++){peak=Math.max(peak,Math.abs(a[i]));q+=a[i]*a[i]}
      const rms=Math.sqrt(q/a.length);
      out.push({key,src,peak,rms,sec:clip.duration,seam:Math.abs(a[0]-a[a.length-1])});
    }
  }
  await ctx.close();
  return out;
}"""
root=Path(ROOT)
assert len(COUNTS)==36
with ZipFile(root.parent/"misha-dasha-2026-dot-original-heart-audio-before.zip") as z:
    originals=json.loads(z.read("verification/media-hashes.json"))
assert len([p for p in originals if p.startswith("media/audio/")])==10
for name,hash0 in originals.items():
    assert sha256((root/name).read_bytes()).hexdigest()==hash0,name
with ThreadingHTTPServer(("127.0.0.1",0),QuietHandler) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        base=f"http://127.0.0.1:{server.server_port}"
        with pw.chromium.launch(channel="chrome") as browser:
            page=browser.new_page(); errors=[]
            page.on("pageerror",lambda e: errors.append(str(e)))
            page.goto(base+"/")
            page.wait_for_function("window.__mdBootReady===true")
            rows=page.evaluate(DECODE,COUNTS)
            invalid=[r for r in rows if not (.008<r["rms"]<.4 and r["peak"]<.93 and r["sec"]>=.045)]
            assert not invalid,invalid
            loops=[r for r in rows if r["key"] in ("engine","trees_wind","nature_summer","nature_autumn","nature_winter")]
            assert len(loops)==5 and all(r["src"].endswith(".wav") and r["seam"]<.035 for r in loops),loops
            assert page.evaluate("window.__sfxState().catalogFor('nature_pond')")==["media/sfx/nature_pond.mp3"]
            assert len({r["src"] for r in rows})==sum(COUNTS.values())
            page.locator("#btn-start").click()
            page.wait_for_function("__sfxState().recentCueEvents.some(x=>x.kind==='confirm'&&x.file.includes('/cozy/ui-confirm-'))")
            page.wait_for_timeout(175)
            page.evaluate("window.__playUiCue('pickup')")
            page.wait_for_function("__sfxState().recentCueEvents.some(x=>x.kind==='pickup'&&x.file.includes('/cozy/ui-pickup-'))")
            page.wait_for_timeout(175)
            page.evaluate("window.__playUiCue('pickup')")
            page.wait_for_function("__sfxState().recentCueEvents.filter(x=>x.kind==='pickup').length>=2")
            chosen=page.evaluate("__sfxState().recentCueEvents.filter(x=>x.kind==='pickup').slice(-2).map(x=>x.file)")
            assert chosen[0]!=chosen[1]
            assert not errors,errors
            print(f"PASS: {len(COUNTS)} events, {len(rows)} distinct decoded files, five PCM loop seams, new audio after real input and no repeat, {len(originals)} voice/video hashes.")
    finally:
        server.shutdown()

