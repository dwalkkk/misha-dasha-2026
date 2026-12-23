"""Selected farm sounds: real touch actions and player, iPhone 13 viewport.
Only the player's world position is seeded in the test response to avoid long
walks and make animal positions repeatable. Production files are untouched.
"""
import base64, functools, json, threading, wave
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def check(pw, engine, base):
    b = getattr(pw,engine).launch(**({"channel":"chrome"} if engine=="chromium" else {}))
    ctx = b.new_context(**{**pw.devices["iPhone 13"],"viewport":{"width":844,"height":390},"screen":{"width":844,"height":390}})
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true});")
    p=ctx.new_page();p.set_default_timeout(12000)
    errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
    marker='    function performContextAction() {'
    code=(ROOT/'seasons.js').read_text('utf-8')
    assert code.count(marker)==1
    code=code.replace(marker,'''    window.__farmTestPosition = kind => {
      const pet = animals.find(a=>a.kind===kind);
      const xy = kind === 'cat' ? [CAT.x-14,CAT.y-4] : pet ? [pet.x,pet.y+4] : [359,251];
      pl.target=null; pl.pendingBed=-1; pl.x=xy[0]; pl.y=xy[1]; pl.dir="down";
    };
'''+marker)
    p.route('**/seasons.js*',lambda route:route.fulfill(body=code,content_type='application/javascript'))
    p.goto(base+'/?touch=1');p.wait_for_function('window.__mdBootReady===true')
    p.locator('#btn-start').tap()
    p.wait_for_function("__mdState().screen==='map'")
    p.evaluate("Seasons.openDacha({storage:localStorage}) && true")
    act=p.locator('.dacha-use-btn')
    events="__sfxState().recentCueEvents.filter(e=>e.kind.startsWith('farm_'))"
    def count(k):return p.evaluate("k=>"+events+".filter(e=>e.kind===k).length",k)
    def confirm(k):
        p.wait_for_function("k=>"+events+".some(e=>e.kind===k && e.file.endsWith('/'+k.replace('_','-')+'-archive-1.wav') && ['webaudio','html-audio'].includes(e.backend))",arg=k)
    def pos(k):p.evaluate('k=>__farmTestPosition(k)',k)
    for actno,verb in enumerate(['hoe','seed','water'],1):
        pos('field');p.keyboard.press(str(actno));act.tap();confirm('farm_'+verb)
    # A second use on the same plot does not have a watering sound.
    act.tap();p.wait_for_timeout(275);assert count('farm_water')==1
    for animal in ['hen','cow','cat']:
        p.wait_for_timeout(1850);pos(animal);act.tap();confirm('farm_'+animal)
        pos(animal);act.tap();p.wait_for_timeout(125);assert count('farm_'+animal)==1
    emitted=p.evaluate(events)
    assert sorted(e['kind'] for e in emitted)==sorted('farm_'+k for k in ('hoe','seed','water','hen','cow','cat')),emitted
    assert not errors,errors
    print(engine, '844x390 DPR',p.evaluate('devicePixelRatio'),[(e['kind'],e['backend']) for e in emitted],flush=True)
    ctx.close();b.close()
if __name__=="__main__":
    offline=json.loads((ROOT/'media/sfx/sfx-offline.js').read_text().split('=',1)[1].strip().rstrip(';'))
    for src in (ROOT/'media/sfx/cozy').glob('farm-*-archive-1.wav'):
        assert base64.b64decode(offline[src.relative_to(ROOT).as_posix()].split(',')[1])==src.read_bytes()
        with wave.open(str(src)) as f:assert f.getsampwidth()==2 and f.getnchannels()==1 and f.getframerate()==24000
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT))) as http:
        http.daemon_threads=True
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                for engine in ['chromium','webkit']:check(pw,engine,'http://127.0.0.1:'+str(http.server_port))
        finally:http.shutdown()
