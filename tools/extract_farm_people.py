"""Compose native farm farmer layers from the user-supplied authored XNB archive.

No game DLLs are loaded. The old gift-world sprite renderer remains the fallback.
The source frame rectangles, dye/sleeve palette swaps, hair & shirt feature offsets
follow the compiled asset renderer; selected original clothes/hair represent the couple.
"""
from pathlib import Path
import argparse, json
from PIL import Image, ImageChops, ImageOps
from extract_farm_map import texture


# Native farmer feature offsets and animation indices verified against static renderer metadata.
FEATURE_X=[0]*126
for n,x in {48:-1,59:-1,72:-1,73:-1,101:4,106:-1,117:-1}.items():FEATURE_X[n]=x
FEATURE_Y=[1,2,2,0,5,6,1,2,2,1,0,2,0,1,1,0,2,2,3,3,2,2,1,1,0,0,2,2,4,4,0,0,1,2,1,1,1,1,0,0,1,1,1,0,0,-2,-1,1,1,0,-1,-2,-1,-1,5,4,0,0,3,2,-1,0,4,2,0,0,2,1,0,-1,1,-2,0,0,1,1,1,1,1,1,0,0,0,0,1,-1,-1,-1,-1,1,1,0,0,0,0,4,1,0,1,2,1,0,1,0,1,2,-3,-4,-1,0,0,2,1,-4,-1,0,0,-3,0,0,-1,0,0,2,1,1]
# WALK_TOOL_METADATA
def tint(im,rgb):
    if rgb is None:return im.copy()
    rr,gg,bb,aa=im.split()
    rr=rr.point(lambda v:v*rgb[0]//255)
    gg=gg.point(lambda v:v*rgb[1]//255)
    bb=bb.point(lambda v:v*rgb[2]//255)
    return Image.merge('RGBA',(rr,gg,bb,aa))

def swap(im,swatches):
    out=im.copy()
    out.putdata([swatches.get(v,v) for v in im.getdata()])
    return out

def export(content,root):
    content,root=Path(content),Path(root)
    def get(n):return texture(content/'Characters/Farmer'/(n+'.xnb'))
    hair=get('hairstyles');shirts=get('shirts');pants=get('pants')
    skin=get('skinColors');shoe=get('shoeColors')
    # Preserve the Misha/Dasha visual distinction from the existing 60-years epilogue:
    # his brown jacket and slate pants, her mauve shirt and skirt. Hair choices 4 and 25
    # use the archive's original painterly silhouettes rather than invented heads.
    people={
      'misha': dict(female=False,hair=4,hairDye=(214,214,209),shirt=31,pants=0,pantsDye=(111,117,131),skin=3,shoe=12),
      'dasha': dict(female=True,hair=25,hairDye=(232,231,236),shirt=27,pants=2,pantsDye=(147,117,140),skin=3,shoe=5),
    }
    # Direction of native body source frames; side profiles use runtime horizontal mirror.
    frames={
      0:'down',1:'down',2:'down',6:'right',7:'right',8:'right',12:'up',13:'up',14:'up',
      25:'down',36:'up',37:'up',38:'up',45:'right',46:'up',
      48:'right',49:'right',50:'right',51:'right',52:'right',54:'down',55:'down',
      56:'down',57:'down',58:'right',59:'right',60:'right',61:'right',62:'up',63:'up',64:'up',65:'up',66:'down',67:'down',68:'down',69:'down',70:'down',
      78:'down',80:'right',82:'up',106:'right',107:'down',113:'up',117:'right',
    }
    # Alternate arm source for carrying up/high and the archive seated front (not horse).
    armVariants={45:'right',46:'up',107:'down',0:'down',1:'down',2:'down',6:'right',7:'right',8:'right',12:'up',13:'up',14:'up'}
    size=(16*12,32*6)
    packed={}
    allImages={}
    for name,p in people.items():
        src=get('farmer_girl_base_bald' if p['female'] else 'farmer_base_bald')
        sx=p['shirt']%16*8;sy=p['shirt']//16*32
        # The original renderer applies all palette color swaps to matched source RGBA
        # swatch values before sampling the layered frame.
        swatches={src.getpixel((256+i,0)):shirts.getpixel((sx,sy+4-i)) for i in range(3)}
        swatches.update({src.getpixel((260+i,0)):skin.getpixel((i,p['skin'])) for i in range(3)})
        swatches.update({src.getpixel((268+i,0)):shoe.getpixel((i,p['shoe'])) for i in range(4)})
        if p['female']:
            swatches[src.getpixel((276,0))]=(36,93,76,255)
            swatches[src.getpixel((277,0))]=(24,49,41,255)
        shirtX=sx; shirtY=sy
        for frameKey,d in [*frames.items(),*((str(k)+'a',v) for k,v in armVariants.items())]:
            n=int(str(frameKey).rstrip('a'))
            x,y=n%6*16,n//6*32
            fx=FEATURE_X[n];fy=FEATURE_Y[n] if n<len(FEATURE_Y) else 0
            genderOffset=1 if p['female'] and p['hair']<16 else -1 if not p['female'] and p['hair']>=16 else 0
            body=swap(src.crop((x,y,x+16,y+32)),swatches)
            px=x+(p['pants']%10*192)+(96 if p['female'] else 0);py=y+p['pants']//10*688
            lower=tint(pants.crop((px,py,px+16,py+32)),p['pantsDye'])
            body.alpha_composite(lower)
            shOff={'down':0,'right':8,'up':24}[d]
            shX,shY=shirtX,shirtY+shOff
            sh=shirts.crop((shX,shY,shX+8,shY+8));dye=shirts.crop((shX+128,shY,shX+136,shY+8));sh.alpha_composite(dye)
            body.alpha_composite(sh,(4+fx,14+fy))
            # The normal arm layer is the 96-pixel strip following the body source.
            # True arm strip: standard +96; carry-specific +192 for sitting forward.
            armOffset=192 if str(frameKey).endswith('a') else 96
            arm=swap(src.crop((x+armOffset,y,x+armOffset+16,y+32)),swatches)
            if d=='up':body.alpha_composite(arm)
            hid=p['hair'];hx=hid%8*16;hy=hid//8*96+{'down':0,'right':32,'up':64}[d]
            h=tint(hair.crop((hx,hy,hx+16,hy+32)),p['hairDye'])
            body.alpha_composite(h,(fx,fy+genderOffset+(1 if d=='up' else 0)))
            if d!='up':body.alpha_composite(arm)
            allImages[f'{name}:{frameKey}']=body
    width=192;height=((len(allImages)+11)//12)*32
    atlas=Image.new('RGBA',(width,height))
    for j,(k,im) in enumerate(allImages.items()):
        x,y=(j%12)*16,(j//12)*32;atlas.paste(im,(x,y));packed[k]=(x,y)
    png=root/'media/farm-reference-people.png';atlas.save(png,optimize=True)
    with Image.open(png) as verify:
        for k,im in allImages.items():
            x,y=packed[k];assert verify.crop((x,y,x+16,y+32)).tobytes()==im.tobytes()
    data={'size':list(atlas.size),'frames':packed}
    (root/'media/farm-reference-people.js').write_text(RUNTIME.replace('DATA',json.dumps(data,separators=(',',':'))),encoding='utf-8')
    print(f'{len(allImages)} authentic layered frames, {atlas.size}, {png.stat().st_size} bytes')
RUNTIME="""// Source farmer body, trousers, shirts, hair & animation frames. Farm-only.
(()=>{
  'use strict';
  const data=DATA;
  const src=new URL(document.currentScript?.src||document.baseURI);
  const asset=new URL('farm-reference-people.png',src);
  if(src.searchParams.has('v'))asset.searchParams.set('v',src.searchParams.get('v'));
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
  const walk={down:[0,1,0,2,0],up:[12,13,12,14,12],right:[6,7,6,8,6]};
  const actions={
    hoe:{down:[[66,67,68,69,70],[150,40,40,170,75]],right:[[48,49,50,51,52],[100,40,40,220,75]],up:[[36,37,38,63,62],[100,40,40,220,75]]},
    hand:{down:[[54,54,55,56,57,57],[0,100,100,100,100,0]],right:[[58,58,59,60,61,61],[0,100,100,100,100,0]],up:[[62,62,63,64,65,65],[0,100,100,100,100,0]]},
    can:{down:[[54,54,55,25],[0,75,100,500]],right:[[58,58,59,'45a'],[0,75,100,500]],up:[[62,62,63,'46a'],[0,75,100,500]]},
  };
  function actionFrame(tool,dir,elapsed){
    const a=(actions[tool]||actions.hand)?.[dir];if(!a)return null;
    let ms=Math.max(0,Number(elapsed)||0)*1000;
    for(let i=0;i<a[1].length;i++){ms-=a[1][i];if(ms<0)return a[0][i];}
    return a[0].at(-1);
  }
  function frame(who,n){const p=data.frames[who+':'+n];return p?{x:p[0],y:p[1],w:16,h:32}:null;}
  function draw(ctx,who,x,y,dir,pose=0,working=false,sitting=false,lifting=null,mounted=false,tool='hand',workElapsed=0){
    if(!image)return false;
    const d=dir==='left'?'right':dir;
    const a=walk[d]||walk.down;
    const p=(Math.floor(pose)||0)%5;
    let n=a[Math.max(0,p)];
    if(mounted)n=d==='up'?113:d==='right'?106:107;
    else if(sitting)n=d==='up'?113:d==='right'?117:'107a';
    else if(lifting)n=String(n)+'a';
    else if(working)n=actionFrame(tool,d,workElapsed)??(d==='up'?82:d==='right'?80:78);
    const f=frame(who,n);
    if(!f)return false;
    const X=Math.round(x),Y=Math.round(y),flip=dir==='left';
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(!sitting&&!mounted){ctx.fillStyle='rgba(33,23,17,.22)';ctx.beginPath();ctx.ellipse(X,Y+1,6,2.4,0,0,Math.PI*2);ctx.fill();}
    ctx.translate(X,Y);
    if(flip)ctx.scale(-1,1);
    ctx.drawImage(image,f.x,f.y,16,32,-8,-32,16,32);
    ctx.restore();
    if(lifting)window.FarmReferenceObjects?.draw(ctx,'icon:'+lifting,X,Y-30);
    return true;
  }
  window.FarmReferencePeople=Object.freeze({load,draw,frame});
})();
"""
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('content',type=Path);p.add_argument('root',type=Path)
    a=p.parse_args();export(a.content,a.root)
