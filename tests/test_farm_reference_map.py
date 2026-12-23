"""Verify the archive map geometry and lossless display in emulated iPhone 13 browsers.

No game save, private media or external site is accessed. Uses only local map assets.
Pass --browser both for actual browser decoder equivalence; default is offline asset QA.
"""
import argparse
import io
import json
import threading
from collections import deque
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
def inspect():
    m=json.loads((ROOT/'media/farm-reference-map.json').read_text(encoding='utf-8'))
    w,h,t=m['width'],m['height'],m['tileSize']
    assert (w,h,t)==(80,65,16)
    for k,n in [('water',150),('blocked',1413),('diggable',3463)]:
        rows=m[k]
        assert len(rows)==h and all(len(r)==w and set(r)<=set('01') for r in rows)
        assert sum(r.count('1') for r in rows)==n,(k,n)
    for y in range(h):
        for x in range(w):
            assert not (m['diggable'][y][x]=='1' and m['blocked'][y][x]=='1')
            assert not (m['water'][y][x]=='1' and m['blocked'][y][x]!='1')
    spawn=tuple(m['anchors']['farmhouseEntry'])
    seen={spawn};queue=deque([spawn])
    while queue:
        x,y=queue.popleft()
        for a,b in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if (a,b) not in seen and 0<=a<w and 0<=b<h and m['blocked'][b][a]=='0':
                seen.add((a,b));queue.append((a,b))
    for k in ('mailbox','shippingBin','eastExit','northExit','southExit','cave'):
        x,y=m['anchors'][k]
        assert any(p in seen for p in ((x,y),(x-1,y),(x+1,y),(x,y-1),(x,y+1))),k
    assert len(m['paths'])==1509 and len(m['animations'])==80
    assert sum(m['mapLayers'].values())==8979
    back=Image.open(ROOT/m['back']).convert('RGBA')
    front=Image.open(ROOT/m['foreground']).convert('RGBA')
    assert back.size==front.size==(w*t,h*t)
    evidence=ROOT/'docs/evidence/farm-reference-source-map.png'
    if evidence.exists():
        assert Image.alpha_composite(back,front).tobytes()==Image.open(evidence).convert('RGBA').tobytes()
    atlas=Image.open(ROOT/m['animationAtlas']).convert('RGBA')
    assert atlas.width==m['animationColumns']*16
    for a in m['animations']:
        x,y,index=a['x']*16,a['y']*16,a['frames'][0];u,v=index%16*16,index//16*16
        assert a['ms'] in (450,500,950,1000)
        layer=back if a['layer']=='back' else front
        assert atlas.crop((u,v,u+16,v+16)).tobytes()==layer.crop((x,y,x+16,y+16)).tobytes()
    print(f'{w}x{h}; {len(seen)} reachable; {len(m["paths"])} source markers; all 80 animation frame-zero patches exact')
    return m

def browser_qa(m,engines):
    from playwright.sync_api import sync_playwright
    virtual={}
    for i,k in enumerate(('back','foreground','animationAtlas')):
        out=io.BytesIO();Image.open(ROOT/m[k]).save(out,'PNG')
        virtual['/ref%d.png'%i]=('image/png',out.getvalue())
        virtual['/map%d'%i]=('image/png' if m[k].endswith('.png') else 'image/webp',(ROOT/m[k]).read_bytes())
    virtual['/']=('text/html',b'<!doctype html><meta charset=utf-8><title>Farm asset QA</title>')
    class Handler(SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path not in virtual:self.send_error(404);return
            typ,data=virtual[self.path];self.send_response(200);self.send_header('Content-Type',typ)
            self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        def log_message(self,*_):pass
    srv=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            for engine in engines:
                profile=pw.devices['iPhone 13'].copy();profile.pop('default_browser_type',None)
                with getattr(pw,engine).launch() as br:
                    page=br.new_page(**{**profile,'viewport':{'width':844,'height':390},'screen':{'width':844,'height':390}})
                    page.goto(f'http://127.0.0.1:{srv.server_port}/')
                    counts=page.evaluate("""async () => {
                        async function pixels(src) {
                            const im=new Image();im.src=src;await im.decode();
                            const can=document.createElement('canvas');can.width=im.width;can.height=im.height;
                            const ctx=can.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
                            return ctx.getImageData(0,0,im.width,im.height).data;
                        }
                        let counts=[];
                        for(let i=0;i<3;i++){
                            const [map,ref]=await Promise.all([pixels('/map'+i),pixels('/ref'+i+'.png')]);
                            if(map.length!==ref.length)throw Error('dimensions');
                            let n=0; for(let j=0;j<map.length;j++)if(map[j]!==ref[j])n++;
                            counts.push(n);
                        }
                        return counts;
                    }""")
                    assert counts==[0,0,0],(engine,counts)
                    print(engine,'844x390 pixel channel mismatches:',counts)
    finally:srv.shutdown();srv.server_close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--browser',choices=['chromium','webkit','both'])
    a=p.parse_args();meta=inspect()
    if a.browser:browser_qa(meta,['chromium','webkit'] if a.browser=='both' else [a.browser])
