"""Verify native archive layer atlas and HUD in iPhone-size browser emulation.
No archived program is run; both tests exercise the production JS loader and canvas.
"""
import functools, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        if not self.path.startswith('/game/'):return self.send_error(404)
        self.path='/'+self.path[len('/game/'):]
        return super().do_GET()
HTML='''<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="media/farm-reference-people.js?v=987"></script>
<script src="media/farm-reference-hud.js?v=987"></script>
<canvas width="844" height="250"></canvas>'''
VERIFY=r"""()=>{
 const p=FarmReferencePeople,h=FarmReferenceHud;
 const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
 const signatures=Object.create(null),orig=CanvasRenderingContext2D.prototype.drawImage;let nativeCalls=0,mirror=false;
 CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
   if(src?.src?.includes('farm-reference-people.png')){nativeCalls++;signatures[window.caseName]=a.slice(0,4).join(',');mirror=mirror||this.getTransform().a<0;
    if(a[2]!==16||a[3]!==32||this.imageSmoothingEnabled)throw Error('wrong native frame or smoothing');}
   return orig.call(this,src,...a);
 };
 function sample(name,who,d,n=0,work=false,sit=false,lift=null,mount=false,tool='hand',elapsed=0){
  window.caseName=name;ctx.clearRect(0,0,180,120);
  if(!p.draw(ctx,who,70,100,d,n,work,sit,lift,mount,tool,elapsed))throw Error(name);
  if(!ctx.getImageData(55,65,30,36).data.some((v,i)=>i%4===3&&v))throw Error('invisible '+name);
 }
 for(const who of ['misha','dasha']){
  for(const d of ['down','right','up','left']){
   for(let i=0;i<5;i++)sample(who+d+i,who,d,i);
   for(const tool of ['hoe','can','hand']){
    for(let i=0;i<4;i++)sample(who+d+tool+i,who,d,0,true,false,null,false,tool,[.01,.12,.19,.39][i]);
   }
   sample(who+d+'seat',who,d,0,false,true);
   sample(who+d+'horse',who,d,0,false,true,null,true);
   sample(who+d+'lift',who,d,0,false,false,'carrot');
  }
 }
 let dynamic=true;for(const who of ['misha','dasha'])for(const d of ['down','right','up']){
  dynamic &= new Set([0,1,2,3,4].map(i=>signatures[who+d+i])).size===3;
  for(const tool of ['hoe','can','hand'])dynamic &= new Set([0,1,2,3].map(i=>signatures[who+d+tool+i])).size>=2;
 }
 const keys=['panel','slot','slot:selected','menu','close','action','joy','clock','money','season','sun','coin','energy:top','energy:mid','energy:bottom','water'];
 for(const key of keys){
  const f=h.frame(key);if(!f||!h.url(key).startsWith('data:image/png;base64,')||!h.draw(ctx,key,10,10))throw Error('missing HUD '+key);
 }
 if(h.url('slot')===h.url('slot:selected'))throw Error('selection identical');
 if(!h.drawPanel(ctx,10,10,160,40,8))throw Error('panel');
 CanvasRenderingContext2D.prototype.drawImage=orig;
 return {nativeCalls,dynamic:!!dynamic,mirror,atlasKeys:Object.keys(signatures).length,hud:keys.length};
}"""
def main():
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));http.daemon_threads=True
    threading.Thread(target=http.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            for browser in ('chromium','webkit'):
                b=getattr(pw,browser).launch()
                for height in (390,285):
                    c=b.new_context(**{**pw.devices['iPhone 13'],'viewport':dict(width=844,height=height),'screen':dict(width=844,height=height)})
                    p=c.new_page();err=[];requests={}
                    p.on('pageerror',lambda e:err.append(str(e)))
                    p.route('**/native-test',lambda r:r.fulfill(content_type='text/html',body=HTML))
                    def offline(rt):
                        name=rt.request.url.split('/')[-1]
                        assert name.endswith('?v=987'),name
                        requests[name]=requests.get(name,0)+1
                        if requests[name]==1:rt.fulfill(status=404,content_type='text/plain',body='intentional offline fixture')
                        else:rt.continue_()
                    p.route('**/farm-reference-people.png?*',offline);p.route('**/farm-reference-hud.png?*',offline)
                    p.goto(f'http://127.0.0.1:{http.server_port}/game/native-test')
                    assert not requests
                    assert p.evaluate('devicePixelRatio')==3
                    assert p.evaluate('Promise.all([FarmReferencePeople.load(),FarmReferenceHud.load()])')==[False,False]
                    assert p.evaluate("!FarmReferencePeople.draw(document.querySelector('canvas').getContext('2d'),'misha',30,30,'right') && !FarmReferenceHud.draw(document.querySelector('canvas').getContext('2d'),'clock',0,0)")
                    assert p.evaluate('Promise.all([FarmReferencePeople.load(),FarmReferenceHud.load()])')==[True,True]
                    actual=p.evaluate(VERIFY)
                    assert actual['dynamic'] and actual['mirror'] and not err and set(requests.values())=={2},(actual,err,requests)
                    print(browser,height,actual,'404 fallback/retry and versioned URLs: OK',flush=True)
                    c.close()
                b.close()
    finally:http.shutdown();http.server_close()
if __name__=='__main__':main()
