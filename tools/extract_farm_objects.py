"""Export just the native farm frames that the web farm actually uses.

Usage: python tools/extract_farm_objects.py "E:/Star_backup_v89rc.2/Content" .
No archived code is loaded or run. See the accompanying map extractor for XNB decoding.
The UI, people, animal bank, audio and personal game data are not inputs or outputs.
"""
from functools import lru_cache
from pathlib import Path
import argparse, json
from PIL import Image
from extract_farm_map import texture


def export(content, root):
    root, content = Path(root), Path(content)
    dest = root / 'media'
    assert dest.is_dir()
    @lru_cache(maxsize=24)
    def sheet(name):
        return texture(content / (name + '.xnb'))
    images, origins, alias = {}, {}, {}
    def put(key, im, ax=None, ay=None):
        assert key not in images and im.mode == 'RGBA' and im.getbbox(), key
        images[key] = im
        origins[key] = (im.width // 2 if ax is None else ax, im.height if ay is None else ay)
    def cut(source, x, y, w, h):
        im = sheet(source)
        assert 0 <= x and 0 <= y and x+w <= im.width and y+h <= im.height, (source,x,y,w,h,im.size)
        return im.crop((x,y,x+w,y+h))
    def frame(key, source, x, y, w, h, ax=None, ay=None):
        put(key, cut(source,x,y,w,h), ax,ay)
    def tile(key, source, index, w=16,h=16, size=16):
        cols = sheet(source).width // w
        frame(key, source, index%cols*w, index//cols*h, size, size)

    # BuildingData source rectangles. Origins are the bottom centre of the physical
    # footprint, not the centre of non-transparent painted pixels on the texture.
    buildings = {
        'house':('Buildings/houses',(0,0,160,144),88,142,[9,5],[5,2]),
        'greenhouse':('Buildings/Greenhouse',(0,160,112,160),56,160,[7,6],[3,5]),
        'greenhouse:ruined':('Buildings/Greenhouse',(0,0,112,160),56,160,[7,6],[3,5]),
        'coop':('Buildings/Coop',(0,0,96,112),48,112,[6,3],[1,2]),
        'well':('Buildings/Well',(0,0,48,80),24,80,[3,3],None),
        'barn':('Buildings/Barn',(0,0,112,112),56,112,[7,4],[1,3]),
        'stable':('Buildings/Stable',(0,0,64,96),32,96,[4,2],None),
        'mailbox':('Buildings/Mailbox',(0,0,16,32),8,32,[1,1],None),
    }
    for key,(source,rect,ax,ay,_,__) in buildings.items():
        frame(key,source,*rect,ax,ay)
    frame('coop:door','Buildings/Coop',0,112,16,16)
    frame('coop:backing','Buildings/Coop',16,112,16,16)
    # Native 13-frame moving lid. Register each 32x39 composite at the same
    # point as the 32x32 bin bottom: original lid (x+1, baseTop-7).
    for n in range(13):
        im=Image.new('RGBA',(32,39))
        im.alpha_composite(cut('Buildings/Shipping Bin',0,0,32,32),(0,7))
        im.alpha_composite(cut('LooseSprites/Cursors',134+n*30,226,30,25),(1,0))
        put(f'bin:{n}',im)
    alias['bin']='bin:0'

    # Native plants in a four-state adapter: seed, sprout, last immature phase,
    # harvest-ready. Rows/phase counts are from Data/Crops, not guessed by colour.
    for name,row,last in [('carrot',48,4),('strawberry',36,6),('sunflower',30,5),('pumpkin',18,6)]:
        x0=row%2*128; y=row//2*32
        for stage,native_phase in enumerate([0,2,last-1,last]):
            frame(f'crop:{name}:{stage}','TileSheets/crops',x0+native_phase*16,y,16,32)

    main='Maps/springobjects'; extra='TileSheets/Objects_2'
    for name,src,num in [('carrot',extra,80),('strawberry',main,400),('sunflower',main,421),('pumpkin',main,276)]:
        tile('icon:'+name,src,num)
    for name,src,num in [('carrot',extra,84),('strawberry',main,745),('sunflower',main,431),('pumpkin',main,490)]:
        tile('seed:'+name,src,num)
    alias['icon:seed']='seed:carrot'
    frame('icon:hand','LooseSprites/Cursors',32,0,16,16)  # source hand cursor for harvesting
    for name,num in [('hoe',47),('can',296)]: tile('icon:'+name,'TileSheets/tools',num)
    frame('scarecrow','TileSheets/Craftables',0,32,16,32) # BigCraftables #8
    frame('bench','TileSheets/furniture',0,96,32,32) # Furniture key 192, Oak Bench, front

    # Wild trees consist of the lower stump *and* the top. Leaving out the
    # separate stump slice makes the trees look sawn off above the grass.
    for name,num in [('oak',1),('maple',2),('pine',3)]:
        s=f'TerrainFeatures/tree{num}_spring'
        im=Image.new('RGBA',(48,96))
        im.alpha_composite(cut(s,32,96,16,32),(16,64))
        im.alpha_composite(cut(s,0,0,48,96),(0,0))
        put('tree:'+name,im)
    frame('sapling','TerrainFeatures/tree1_spring',0,96,16,32)
    for name,row in [('blossom',0),('orange',2),('apple',5)]:
        frame('tree:'+name,'TileSheets/fruitTrees',192,row*80,48,80)
    for name,x,y,w,h in [('bush',0,0,32,48),('bush:berry',32,0,32,48),('bush:small',0,224,16,32),('bush:large',0,128,48,48)]:
        frame(name,'TileSheets/bushes',x,y,w,h,8,h) # archive Paths anchor is the LEFT ground cell
    for n in [0,313,674,675,784,792]: tile(f'weed:{n}',main,n)
    for n in [343,450]: tile(f'stone:{n}',main,n)
    for n in [294,295]: tile(f'twig:{n}',main,n)
    alias.update({'weed':'weed:674','stone':'stone:343','twig':'twig:294'})
    for n in [600,602,672]:
        tile(f'clump:{n}',main,n,size=32)
    for n in range(3): frame(f'grass:{n}','TerrainFeatures/grass',n*15,0,15,20)
    alias['grass']='grass:0'
    for n,off in [('dry',0),('wet',64)]:
        frame('soil:'+n,'TerrainFeatures/hoeDirt',off,0,16,16)
    # PetBowlData uses three layers in a single seasonal strip (not a 1-frame sheet).
    for wet in (False,True):
        im=cut('Buildings/Pet Bowl',0,0,32,32)
        im.alpha_composite(cut('Buildings/Pet Bowl',32,0,32,32))
        if wet: im.alpha_composite(cut('Buildings/Pet Bowl',64,0,32,32))
        put('pet-bowl:'+('wet' if wet else 'dry'),im)
    alias['pet-bowl']='pet-bowl:dry'
    # Stable shelf packing; copy bytes, never alpha-blend them against a colour.
    width=512
    atlas=Image.new('RGBA',(width,sum(im.height for im in images.values())))
    entries={}; x=y=row_h=0
    for name,im in sorted(images.items(),key=lambda kv:(-kv[1].height,-kv[1].width,kv[0])):
        w,h=im.size
        if x+w>width:x=0;y+=row_h;row_h=0
        atlas.paste(im,(x,y));entries[name]=[x,y,w,h,*origins[name]]
        x+=w; row_h=max(row_h,h)
    atlas=atlas.crop((0,0,width,y+row_h))
    out=dest/'farm-reference-objects.png'
    atlas.save(out,optimize=True)
    # Roundtrip check every sprite including all transparent pixels, not just sheet dimensions.
    with Image.open(out) as check:
        for name,im in images.items():
            x,y,w,h=entries[name][:4]
            assert check.crop((x,y,x+w,y+h)).tobytes()==im.tobytes(),name
    data={'size':list(atlas.size),'frames':entries,'aliases':alias}
    js=RUNTIME.replace('__DATA__',json.dumps(data,sort_keys=True,separators=(',',':')))
    (dest/'farm-reference-objects.js').write_text(js,encoding='utf-8')
    print(f'{len(images)} frames, {len(alias)} aliases, {atlas.size}, {out.stat().st_size} bytes, all roundtrip-verified')


RUNTIME = """// Generated by tools/extract_farm_objects.py from the supplied farm's native frames.
(() => {
  'use strict';
  const data = __DATA__;
  const script = new URL(document.currentScript?.src || new URL('media/', document.baseURI));
  const url = new URL('farm-reference-objects.png', script);
  const build=script.searchParams.get('v'); if(build)url.searchParams.set('v',build);
  const frames = Object.create(null);
  for (const [key,[x,y,w,h,ax,ay]] of Object.entries(data.frames)) frames[key] = Object.freeze({x,y,w,h,ax,ay});
  for (const [key,target] of Object.entries(data.aliases)) frames[key] = frames[target];
  const coopStage = key => key === 'coop:open' ? 13 : /^coop:(?:[0-9]|1[0-3])$/.test(key) ? +key.slice(5) : 0;
  let image = null, pending = null;
  function load() {
    if (image) return Promise.resolve(true);
    if (!pending) pending = new Promise(resolve => {
      const im = new Image();
      im.onload = () => {
        if (im.naturalWidth === data.size[0] && im.naturalHeight === data.size[1]) image = im;
        pending = null; resolve(!!image);
      };
      im.onerror = () => { pending = null; resolve(false); };
      im.src = url;
    });
    return pending;
  }
  function frame(key) { return frames[key] || (key === 'coop:0' || coopStage(key) ? frames.coop : null); }
  function blit(ctx,f,left,top) { ctx.drawImage(image,f.x,f.y,f.w,f.h,Math.round(left),Math.round(top),f.w,f.h); }
  function draw(ctx,key,feetX,feetY) {
    const f=frame(key);
    if (!image || !f) return false;
    const left=feetX-f.ax, top=feetY-f.ay;
    blit(ctx,f,left,top);
    if (f===frames.coop) {
      blit(ctx,frames['coop:backing'],left+32,top+96);
      blit(ctx,frames['coop:door'],left+32,top+96-coopStage(key));
    }
    return true;
  }
  window.FarmReferenceObjects = Object.freeze({load,draw,frame});
})();
"""
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('content',type=Path);p.add_argument('root',type=Path)
    a=p.parse_args();export(a.content,a.root)
