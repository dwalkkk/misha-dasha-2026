"""Export standard farm tBIN layers from a user-supplied XNB archive.
Requires Python 3, Pillow, Windows tar.exe, and a trusted 7-Zip if tar cannot decode long streams.
Does not read save files, execute archived code, or edit the archive.
"""
from pathlib import Path
import struct,subprocess
from struct import pack as P,unpack_from as U
def decode(path):
 path=Path(path);x=path.read_bytes()
 if len(x)<10 or x[:3]!=b'XNB' or x[4]!=5 or U('<I',x,6)[0]!=len(x):raise ValueError(f'Unsupported XNB: {path.name}')
 if x[5]&64:raise ValueError('LZ4 XNB not supported by this archive exporter')
 if not x[5]&128:return x[10:]
 n=U('<I',x,10)[0]; i=14; blocks=[]; total=0
 while i < len(x) and total<n:
  if x[i]==255:
   usize,bsize=U('>HH',x,i+1);i+=5
  else:
   bsize=U('>H',x,i)[0]; usize=32768;i+=2
  chunk=x[i:i+bsize];i+=bsize
  assert len(chunk)==bsize and bsize and usize
  blocks.append(P('<IHH',0,bsize,usize)+chunk);total+=usize
 assert total==n
 f=P('<IIHHHH',n,0,0,0,0,32)+b'asset.bin\0'; headsize=36+8+len(f)
 body=b''.join(blocks)
 cab=b'MSCF'+P('<IIIII',0,headsize+len(body),0,44,0)+P('<BBHHHHH',3,1,1,1,0,1,0)+P('<IHH',headsize,len(blocks),0x1003)+f+body

 r=subprocess.run(['tar.exe','-xOf','-','asset.bin'],input=cab,capture_output=True)
 if not r.returncode and len(r.stdout)==n:return r.stdout
 # libarchive versions bundled with Windows sometimes reject valid LZX block padding.
 # 7-Zip handles this layout; use a trusted installation, never a binary from Content.
 import os,shutil,tempfile
 exe=(os.environ.get('FARM_7Z') or shutil.which('7z') or shutil.which('7z.exe'))
 if not exe:raise RuntimeError('Install 7-Zip or set FARM_7Z to a trusted installed 7z.exe')
 with tempfile.TemporaryDirectory() as td:
  cp=Path(td)/'source.cab';cp.write_bytes(cab)
  r=subprocess.run([exe,'e','-so',str(cp),'asset.bin'],capture_output=True,check=True)
  if len(r.stdout)!=n: raise ValueError(f'Bad XNB length: {path}')
  return r.stdout
from PIL import Image
def texture(path):
 b=decode(Path(path));i=1
 def varint():
  nonlocal i
  val=0
  for shift in range(0,35,7):
   v=b[i];i+=1;val|=(v&127)<<shift
   if v<128:return val
  raise ValueError('bad XNB reader')
 assert b[0]==1
 ln=varint(); reader=b[i:i+ln];i+=ln+4
 assert b'Texture2DReader' in reader and b[i:i+2]==b'\0\1'
 i+=2;fmt,w,h,mips,size=U('<iiiii',b,i);i+=20
 if fmt not in (0,4,5,6) or not (0<w<=8192 and 0<h<=8192 and mips>=1):raise ValueError((fmt,w,h))
 raw=b[i:i+size]
 if fmt==0:
  assert size==w*h*4
  im=Image.frombytes('RGBA',(w,h),raw)
 else:
  code={4:1,5:2,6:3}[fmt];im=Image.frombytes('RGBA',(w,h),raw,'bcn',code)
 # XNA stores premultiplied samples; PNG / HTMLImage expect straight alpha.
 if im.getchannel('A').getextrema()[0]<255:
  im=Image.frombytes('RGBa',(w,h),im.tobytes()).convert('RGBA')
 return im
from io import BytesIO
def parse(x):
 s=BytesIO(x);s.seek(x.index(b'tBIN10')+6)
 def get(n):
  b=s.read(n);assert len(b)==n;return b
 def i():return U('<i',get(4))[0]
 def byte():return get(1)[0]
 def st():
  n=i();assert 0<=n<=65536,(s.tell(),n);return get(n).decode()
 def props():
  p={}
  for _ in range(i()):
   k=st();t=byte();p[k]=[lambda:bool(byte()),i,lambda:U('<f',get(4))[0],st][t]()
  return p
 mn,desc,mp=st(),st(),props();sheets={}
 for _ in range(i()):
  sn,sd,src=st(),st(),st(); dims=[i() for _ in range(8)]
  sheets[sn]=(src,dims,props())

 layers={}
 for _ in range(i()):
  ln,vis,desc=st(),byte(),st();w,h,tw,th=i(),i(),i(),i();rp=props();cells=[];sheet=None
  while len(cells)<w*h:
   op=get(1)
   if op==b'T':sheet=st()
   elif op==b'N':cells.extend([None]*i())
   elif op==b'S':cells.append((sheet,i(),byte(),props()))
   elif op==b'A':
    delay,n=i(),i();frames=[];fs=None
    while len(frames)<n:
     fop=get(1)
     if fop==b'T':fs=st()
     elif fop==b'S':frames.append((fs,i(),byte(),props()))
     else:raise ValueError((fop,s.tell()))
    ap=props();cells.append((*frames[0][:3],ap,delay,frames))
   else:raise ValueError((op,ln,len(cells),s.tell(),s.read(150)))
  layers[ln]=(w,h,cells,rp)
 assert s.tell()==len(x),(s.tell(),len(x))
 return sheets,layers,mp

def export(content,root):
 import json
 from collections import Counter
 d=Path(content)/'Maps'
 sheets,layers,map_props=parse(decode(d/'Farm.xnb'))
 images={k:texture(d/(s+'.xnb')) for k,(s,_,__) in sheets.items() if k!='Paths'}
 W,H=layers['Back'][:2];T=16
 groups={'back':('Back','Buildings'),'foreground':('Front','AlwaysFront','AlwaysFront2')}
 sheetprops={}
 for sn,(_,dims,props) in sheets.items():
  for k,v in props.items():
   if k.startswith('@TileIndex@'):
    _,__,tile,key=k.split('@',3)
    sheetprops.setdefault((sn,int(tile)),{})[key]=v
 def props(c):
  return {**sheetprops.get(c[:2],{}),**c[3]} if c else {}
 def truth(v):return str(v).lower() in ('true','t','y','1')
 tiles={}
 def tile(c,f=0):
  if len(c)>4:c=c[5][f%len(c[5])]
  sn,idx,blend=c[:3];assert blend==0
  if (sn,idx) not in tiles:
   cols=sheets[sn][1][0];x,y=idx%cols*T,idx//cols*T
   img=images[sn];assert 0<=x and x+T<=img.width and 0<=y and y+T<=img.height
   tiles[sn,idx]=img.crop((x,y,x+T,y+T))
  return tiles[sn,idx]
 out=Path(root)/'media';sprite=out/'sprites'
 def imageurl(name):return 'media/sprites/farm-reference-'+name+('.png' if name=='front' else '.webp')
 def lossless(im,name):
  path=Path(root)/imageurl(name)
  # Chromium premultiplies translucent WebP differently from PNG in Canvas.
  # The foreground contains translucent leaves, so preserve the literal PNG path there.
  if name=='front':im.save(path,'PNG',optimize=True)
  else:im.save(path,'WEBP',lossless=True,method=6,exact=True)
  with Image.open(path) as restored:assert restored.convert('RGBA').tobytes()==im.tobytes(),name
 animations=[];frames=[];frameIndex={}
 for kind,names in groups.items():
  canvas=Image.new('RGBA',(W*T,H*T))
  for j in range(W*H):
   stack=[layers[ln][2][j] for ln in names if layers[ln][2][j]]
   if not stack:continue
   animated=[c for c in stack if len(c)>4];assert len(animated)<=1
   def render(f):
    cell=Image.new('RGBA',(T,T))
    for c in stack:cell.alpha_composite(tile(c,f))
    return cell
   x,y=j%W,j//W;cell=render(0);canvas.paste(cell,(x*T,y*T))
   if animated:
    indices=[]
    for f in range(len(animated[0][5])):
     patch=render(f);key=patch.tobytes()
     if key not in frameIndex:frameIndex[key]=len(frames);frames.append(patch)
     indices.append(frameIndex[key])
    animations.append({'x':x,'y':y,'layer':kind,'ms':animated[0][4],'frames':indices})
  target='back' if kind=='back' else 'front'
  lossless(canvas,target)
 atlas=Image.new('RGBA',(16*T,((len(frames)+15)//16)*T))
 for j,im in enumerate(frames):atlas.paste(im,(j%16*T,j//16*T))
 lossless(atlas,'motion')
 masks={key:[] for key in ('blocked','diggable','water')};markers=[]
 for y in range(H):
  rows={key:'' for key in masks}
  for x in range(W):
   j=y*W+x;b=layers['Back'][2][j];ob=layers['Buildings'][2][j];p=props(b);q=props(ob)
   wet=truth(p.get('Water')) or truth(q.get('Water'))
   barrier=(not b or wet or ('Passable' in p and not truth(p['Passable'])) or (ob and not truth(q.get('Passable'))))
   for key,val in zip(masks,(barrier,truth(p.get('Diggable')) and not barrier,wet)):rows[key]+='1' if val else '0'
   c=layers['Paths'][2][j]
   if c:markers.append([x,y,c[1],c[3].get('Order',0)] if c[0]=='Paths' else [x,y,c[1],0,c[0]])
  for key in masks:masks[key].append(rows[key])
 warps=map_props.get('Warp','').split()
 warps=[[int(warps[i]),int(warps[i+1]),warps[i+2],int(warps[i+3]),int(warps[i+4])] for i in range(0,len(warps),5)]
 meta={'source':'Content/Maps/Farm.xnb','width':W,'height':H,'tileSize':T,'back':imageurl('back'),'foreground':imageurl('front'),
       'animationAtlas':imageurl('motion'),'animationColumns':16,'animations':animations,**masks,'warps':warps,
       'anchors':{'cave':[34,5],'eastExit':[79,16],'southExit':[41,64],'northExit':[40,0],
                  'farmhouse':[59,12],'farmhouseEntry':[64,15],'mailbox':[68,16],'shippingBin':[71,14],
                  'greenhouse':[25,10],'petBowl':[53,7]},
       'paths':markers,'mapLayers':{ln:sum(c is not None for c in v[2]) for ln,v in layers.items()}}
 (out/'farm-reference-map.json').write_text(json.dumps(meta,ensure_ascii=True,separators=(',',':'))+'\n',encoding='utf-8')
 print(f'{W}x{H} ({T}px), {len(animations)} animated cells, {len(frames)} unique animation frames; '+', '.join(k+': '+str(sum(row.count("1") for row in v)) for k,v in masks.items()))
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser(description='Export the standard archived farm, without running any code from the archive.')
 p.add_argument('content',type=Path,help='Source Content directory (read-only)')
 p.add_argument('root',type=Path,help='Existing project, containing media/sprites')
 a=p.parse_args();export(a.content,a.root)
