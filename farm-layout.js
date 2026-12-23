/* Runtime adapter for the archived 16-pixel farm. No dependencies or network traffic until entry. */
(() => {
  "use strict";
  const script = new URL(document.currentScript.src);
  const build = script.searchParams.get("v");
  function assetURL(file) { const u=new URL(file,script); if(build)u.searchParams.set("v",build); return u.href; }
  const T = 16, mid = (tx, ty) => ({x: (tx + .5) * T, y: (ty + .5) * T});
  let pending;
  function image(url) {
    return new Promise((ok, no) => {const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = assetURL(url);});
  }
  async function load() {
    if (pending) return pending;
    const fetchAll = async () => {
      const r = await fetch(assetURL("media/farm-reference-map.json"));
      if (!r.ok) throw Error("map unavailable");
      const data = await r.json(), {width:w, height:h} = data;
      if (w !== 80 || h !== 65 || data.tileSize !== T ||
          !["blocked","water","diggable"].every(k => data[k]?.length === h &&
          data[k].every(row => typeof row === "string" && row.length === w && !/[^01]/.test(row)))) throw Error("incomplete map");
      const [back, front] = await Promise.all([image(data.back), image(data.foreground)]);
      if ([back,front].some(im => im.naturalWidth !== w*T || im.naturalHeight !== h*T)) throw Error("wrong farm image dimensions");
      return {data,back,front,motion:data.animationAtlas ? await image(data.animationAtlas).catch(()=>null) : null};
    };
    return pending = fetchAll().catch(e=>{pending=null; throw e;});
  }
  function geometry(pack) {
    const {data}=pack, {width:w,height:h}=data;
    const rects=[], fixtures=[], hard=new Uint8Array(w*h), flora=new Map(), buckets=new Map();
    const bit=(k,x,y)=>data[k]?.[y]?.[x]==="1";
    function tileSolid(tx,ty) {return tx<0||ty<0||tx>=w||ty>=h||bit("blocked",tx,ty)||bit("water",tx,ty)||hard[ty*w+tx]===1;}
    const solid=(x,y)=>tileSolid(Math.floor(x/T),Math.floor(y/T));
    function nearest(tx,ty,accept,limit=32) {
      for(let r=0;r<=limit;r++) {
        const pos=[];
        for(let y=ty-r;y<=ty+r;y++) for(let x=tx-r;x<=tx+r;x++)
          if((Math.max(Math.abs(x-tx),Math.abs(y-ty))===r)&&x>=0&&y>=0&&x<w&&y<h&&accept(x,y)) pos.push([x,y]);
        if(pos.length){pos.sort((a,b)=>(a[0]-tx)**2+(a[1]-ty)**2-(b[0]-tx)**2-(b[1]-ty)**2);return mid(...pos[0]);}
      }
      return null;
    }
    const walkable=(tx,ty)=>!tileSolid(tx,ty);
    // Four-way shortest path. Stop at a passable neighbour of a solid destination.
    // Tile centres avoid corner cutting and keep manual/automatic movement on the same collision mask.
    function path(sx,sy,gx,gy,maxEndDist=2.5) {
      const a=nearest(Math.floor(sx/T),Math.floor(sy/T),walkable,3);
      if(!a)return null;
      const source=Math.floor(a.y/T)*w+Math.floor(a.x/T), n=w*h;
      const prev=new Int32Array(n); prev.fill(-1); prev[source]=source;
      const q=new Int32Array(n); let head=0,tail=1,best=source,closest=Infinity; q[0]=source;
      const ex=Math.floor(gx/T),ey=Math.floor(gy/T);
      while(head<tail){
        const id=q[head++],x=id%w,y=Math.floor(id/w),d=(x-ex)**2+(y-ey)**2;
        if(d<closest){best=id; closest=d;if(!d)break;}
        for(const [xx,yy] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
          const k=yy*w+xx;if(!tileSolid(xx,yy)&&prev[k]===-1){prev[k]=id;q[tail++]=k;}
        }
      }
      if(closest>maxEndDist**2)return null;
      const reverse=[];for(let i=best;i!==source;i=prev[i])reverse.push(mid(i%w,Math.floor(i/w)));
      const route=reverse.reverse();
      if(closest===0&&!solid(gx,gy))route.push({x:gx,y:gy});
      else if(!route.length)route.push(a);
      return route;
    }
    // Map base: the native Back/Buildings/Front layers. Purchasable structures and the gift
    // couple have an authored homestead here; positions are not taken from somebody else's save.
    const add=(key,tx,ty,tilesWide,tilesHigh,collision,dx=0,dy=0)=>{
      const x=(tx+tilesWide/2)*T+dx,y=(ty+tilesHigh)*T+dy;
      fixtures.push({key,x,y,depth:(ty+tilesHigh)*T-1,left:tx,right:tx+tilesWide,top:ty,bottom:ty+tilesHigh});
      for(let j=0;j<tilesHigh;j++)for(let i=0;i<tilesWide;i++)
        if(!collision||collision[j]?.[i]==="X") {rects.push([tx+i,ty+j,1,1]);hard[(ty+j)*w+tx+i]=1;}
      return {x,y};
    };
    add("house",59,12,9,5,["XXXXXXXXX","XXXXXXXXX","XXXXXXXXX","XOOOOOOOX","XXXXOOOXX"],0,0);
    fixtures[0].depth=15*T;
    add("coop",47,14,6,3);
    add("well",52,22,3,3);
    add("bin",71,14,2,1);
    add("mailbox",68,16,1,1);
    const mailbox=fixtures.at(-1); mailbox.x=1090+8; mailbox.y=240+32;
    add("greenhouse:ruined",25,10,7,6);
    add("pet-bowl",53,7,2,2,["OX","OO"]);
    add("barn",41,19,7,4);
    add("stable",54,11,4,2,["XXXX","XOOX"]);
    const field={tx:47,ty:26};
    const beds=Array.from({length:8},(_,i)=>({x:(57+(i%4)*2)*T,y:(19+(i>>2)*2)*T,w:T*2,h:T*2}));
    const bench=add("bench",52,17,2,1,["OO"]);
    const scarecrow=add("scarecrow",56,20,1,1);
    const points={door:mid(64,15),bin:mid(71,15),mailbox:mid(68,17),well:mid(53,25),
      bench:{x:bench.x,y:bench.y-3},cat:mid(65,18),spawn:mid(63,17),
      hens:mid(48,18),cow:mid(47,22),horse:mid(56,15),ducks:[mid(72,30),mid(73,32)],scarecrow};
    const slot=(x,y)=>(y>>3)*16+(x>>3);
    const reserve=(x,y)=>(x>=45&&x<=73&&y>=10&&y<=26) || (x>=field.tx&&x<field.tx+10&&y>=field.ty&&y<field.ty+6);
    const resource={9:"tree:oak",10:"tree:maple",11:"tree:pine",13:"weed",14:"weed",15:"weed",16:"stone",17:"stone",18:"twig",19:"clump:602",20:"clump:672",21:"clump:600",22:"grass",23:"sapling",24:"bush:large",25:"bush",26:"bush:small"};
    const insideFootprint=(x,y)=>fixtures.some(f=>x>=f.left&&x<f.right&&y>=f.top&&y<f.bottom);
    function seedResources(cleared) {
      for(const [x,y,id] of data.paths) {
        const key=resource[id],idx=y*w+x;
        if(!key||cleared.has(idx)||insideFootprint(x,y)||beds.some(b=>x*T>=b.x&&x*T<b.x+b.w&&y*T>=b.y&&y*T<b.y+b.h))continue;
        // The couple's developed homestead needs its working plot and footpaths clear.
        if(reserve(x,y) && (x>=field.tx&&x<field.tx+10&&y>=field.ty&&y<field.ty+6 ||
              (x>=47&&x<=72&&y>=14&&y<=20) || (x>=47&&x<=56&&y>=20&&y<=26)))continue;
        const clump=key.startsWith("clump:"),size=clump?2:1;
        if(bit("water",x,y))continue;
        const salt=(x*37+y*71+id)%11;
        const variants=key==="grass"?["grass:0","grass:1","grass:2"]:key==="stone"?["stone:343","stone:450"]:
          key==="twig"?["twig:294","twig:295"]:key==="weed"?["weed:674","weed:675","weed:784"]:null;
        const visual=variants?variants[salt%variants.length]:key;
        const ent={key,visual,x:(x+size*.5)*T,y:(y+size)*T,depth:(y+size)*T-1,idx,tx:x,ty:y};
        if(!buckets.has(slot(x,y)))buckets.set(slot(x,y),[]);
        buckets.get(slot(x,y)).push(ent);flora.set(idx,ent);
        if(!["grass","weed","sapling"].includes(key))
          for(let j=0;j<size;j++)for(let i=0;i<size;i++)if(x+i<w&&y+j<h)hard[(y+j)*w+x+i]=1;
      }
    }
    function visible(x,y,vw,vh) {
      const out=[];
      for(let j=Math.max(0,Math.floor((y-32)/(8*T)));j<=Math.min(8,Math.floor((y+vh+96)/(8*T)));j++)
        for(let i=Math.max(0,Math.floor((x-64)/(8*T)));i<=Math.min(9,Math.floor((x+vw+64)/(8*T)));i++)
          for(const p of buckets.get(j*16+i)||[]) if(!p.removed && p.x>=x-56&&p.x<=x+vw+56&&p.y>=y-32&&p.y<=y+vh+92)out.push(p);
      return out;
    }
    function clear(x,y) {
      const ent=flora.get(y*w+x);if(!ent||!["grass","weed","twig","stone","sapling"].includes(ent.key))return null;
      ent.removed=true;flora.delete(ent.idx);hard[y*w+x]=0;return ent.idx;
    }
    return {data,rects,fixtures,solid,tileSolid,walkable,bit,nearest,mid,path,points,field,beds,seedResources,visible,flora,clear};
  }
  window.FarmLayout = {load,geometry};
})();
