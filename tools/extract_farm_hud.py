"""Reproduce the farm's pixel HUD from the provided original UI textures."""
from pathlib import Path
import argparse, json
from PIL import Image
from extract_farm_map import texture


def export(content,root):
    content,root=Path(content),Path(root)
    mobile='LooseSprites/MobileAtlas_manually_made.ru-RU'
    cursor='LooseSprites/Cursors'
    panel='Maps/MenuTiles'
    # Native mobile interface sprites, verified visually and by the actual alpha boundaries.
    # DayTimeMoneyBox and IClickableMenu geometry from the archived renderer metadata.
    specs={
        'panel':(panel,0,256,60,60),
        'slot':(mobile,0,96,20,20),'slot:selected':(mobile,20,96,20,20),
        'slot:empty':(mobile,72,101,15,15),
        'menu':(mobile,16,44,16,16),'close':(mobile,20,0,20,20),
        'check':(mobile,0,0,20,20),'action':(mobile,88,100,16,16),
        'left':(mobile,79,0,20,18),'right':(mobile,99,0,20,18),
        'joy':(mobile,0,116,37,37),'button':(mobile,95,131,33,33),
        'clock':(cursor,333,431,71,43),'money':(cursor,340,472,65,17),
        'season':(cursor,406,441,12,8),'sun':(cursor,341,421,12,8),
        'clock:hand':(cursor,324,477,7,19),'coin':(cursor,408,476,9,11),
        'energy:top':(cursor,256,408,12,16),'energy:mid':(cursor,256,424,12,16),
        'energy:bottom':(cursor,256,448,12,16),
        # Neutral segmented native status bar (used for the new farm's water quantity).
        'water':(mobile,32,45,65,15),
    }
    sources={f:texture(content/(f+'.xnb')) for f in set(v[0] for v in specs.values())}
    sprites={}
    for k,(f,x,y,w,h) in specs.items():
        sprites[k]=sources[f].crop((x,y,x+w,y+h)); assert sprites[k].getbbox()
    atlas=Image.new('RGBA',(256,512)); x=y=h=0; rect={}
    for k,im in sorted(sprites.items(),key=lambda kv:(-kv[1].height,-kv[1].width,kv[0])):
        if x+im.width>atlas.width: x=0;y+=h;h=0
        atlas.paste(im,(x,y));rect[k]=(x,y,im.width,im.height)
        x+=im.width;h=max(h,im.height)
    atlas=atlas.crop((0,0,atlas.width,y+h))
    png=root/'media/farm-reference-hud.png'
    atlas.save(png,optimize=True)
    with Image.open(png) as check:
        for k,im in sprites.items():
            x,y,w,h=rect[k]
            assert check.crop((x,y,x+w,y+h)).tobytes()==im.tobytes()
    data={'size':list(atlas.size),'frames':rect}
    (root/'media/farm-reference-hud.js').write_text(RUNTIME.replace('DATA',json.dumps(data,separators=(',',':'))),encoding='utf-8')
    print(f'{len(sprites)} native HUD pieces, {atlas.size}, {png.stat().st_size} bytes')
RUNTIME="""// Generated native farm HUD. Original mobile sprites and desktop date/clock chrome.
(()=>{
  'use strict';
  const data=DATA;
  const src=new URL(document.currentScript?.src||document.baseURI);
  const asset=new URL('farm-reference-hud.png',src);
  if(src.searchParams.has('v'))asset.searchParams.set('v',src.searchParams.get('v'));
  const frames=Object.create(null),urls=Object.create(null);
  for(const [k,[x,y,w,h]] of Object.entries(data.frames))frames[k]=Object.freeze({x,y,w,h});
  let image,pending;
  function load(){
    if(image)return Promise.resolve(true);
    if(!pending)pending=new Promise(resolve=>{
      const im=new Image();
      im.onload=()=>{if(im.naturalWidth===data.size[0]&&im.naturalHeight===data.size[1])image=im;pending=null;resolve(!!image)};
      im.onerror=()=>{pending=null;resolve(false)};
      im.src=asset.href;
    });
    return pending;
  }
  function frame(k){return frames[k]||null;}
  function draw(ctx,k,x,y,w,h){
    const f=frame(k);if(!image||!f)return false;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,f.x,f.y,f.w,f.h,Math.round(x),Math.round(y),w??f.w,h??f.h);
    ctx.restore();return true;
  }
  function url(k){
    if(urls[k])return urls[k];const f=frame(k);if(!image||!f)return '';
    const c=document.createElement('canvas');c.width=f.w;c.height=f.h;
    draw(c.getContext('2d'),k,0,0);
    return urls[k]=c.toDataURL('image/png');
  }
  function drawPanel(ctx,x,y,w,h,border=8){
    if(!image||w<1||h<1)return false;
    const f=frames.panel;
    const b=Math.max(0,Math.min(border,Math.floor(w/2),Math.floor(h/2)));
    const xp=[0,b,w-b,w],yp=[0,b,h-b,h],u=[0,20,40,60];
    ctx.save();ctx.imageSmoothingEnabled=false;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const dw=xp[j+1]-xp[j],dh=yp[i+1]-yp[i];
      if(dw&&dh)ctx.drawImage(image,f.x+u[j],f.y+u[i],20,20,Math.round(x)+xp[j],Math.round(y)+yp[i],dw,dh);
    }
    ctx.restore();return true;
  }
  window.FarmReferenceHud=Object.freeze({load,draw,frame,url,drawPanel});
})();
"""
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('content',type=Path);p.add_argument('root',type=Path)
    a=p.parse_args();export(a.content,a.root)
