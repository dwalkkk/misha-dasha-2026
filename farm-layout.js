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
  // Offline portrait of the earlier gift yard. Use exactly the same collision and routing rules.
  function classic() {
    const w=48,h=28, rows=fn=>Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>fn(x,y)?"1":"0").join(""));
    const water=rows((x,y)=>Math.hypot((x+.5-35.8)/4.8,(y+.5-15.2)/3.1)<1 && !(x<=31&&y===15));
    const blocked=rows((x,y)=>x<2||x>=w-2||y<3||y>=h-1||
      (y===3 && ((x>=3&&x<10)||(x>=18&&x<45))) || (y===4&&x>=29&&x<=36)||
      (y===8&&x>=29&&x<=36&&x!==32)||((x===29||x===36)&&y>=4&&y<=8)||(y===15&&x>=4&&x<10));
    return geometry({classic:true,data:{width:w,height:h,water,blocked,paths:[],diggable:rows((x,y)=>x>=19&&x<=28&&y>=13&&y<=18)}});
  }
  function geometry(pack) {
    const {data}=pack, {width:w,height:h}=data;
    const rects=[], fixtures=[], hard=new Uint16Array(w*h), flora=new Map(), buckets=new Map();
    const bit=(k,x,y)=>data[k]?.[y]?.[x]==="1";
    function tileSolid(tx,ty) {return tx<=0||ty<=0||tx>=w-1||ty>=h-1||bit("blocked",tx,ty)||bit("water",tx,ty)||hard[ty*w+tx]>0;}
    const solid=(x,y)=>tileSolid(Math.floor(x/T),Math.floor(y/T));
    function canStand(x,y,r=5) {
      return !solid(x-r,y-2)&&!solid(x+r,y-2)&&!solid(x-r,y+2)&&!solid(x+r,y+2);
    }
    function slide(actor,dx,dy,r=5) {
      // Short substeps keep a dropped frame or a mounted diagonal from jumping a corner.
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/3));
      const x=actor.x,y=actor.y;
      for(let i=0;i<n;i++){
        if(canStand(actor.x+dx/n,actor.y,r))actor.x+=dx/n;
        if(canStand(actor.x,actor.y+dy/n,r))actor.y+=dy/n;
      }
      return Math.hypot(actor.x-x,actor.y-y);
    }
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
    // Eight-way path with no diagonal corner cutting. Stop at a passable neighbour of a solid destination.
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
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
          const xx=x+dx,yy=y+dy;
          if(dx&&dy&&(tileSolid(x+dx,y)||tileSolid(x,y+dy)))continue;
          const k=yy*w+xx;if(!tileSolid(xx,yy)&&prev[k]===-1){prev[k]=id;q[tail++]=k;}
        }
      }
      if(closest>maxEndDist**2)return null;
      const reverse=[];for(let i=best;i!==source;i=prev[i])reverse.push(mid(i%w,Math.floor(i/w)));
      const route=reverse.reverse();
      if(route.length && Math.hypot(sx-a.x,sy-a.y)>1)route.unshift(a);
      if(closest===0&&canStand(gx,gy,6))route.push({x:gx,y:gy});
      else if(!route.length)route.push(a);
      return route;
    }
    // Map base: the native Back/Buildings/Front layers. Purchasable structures and the gift
    // couple have an authored homestead here; positions are not taken from somebody else's save.
    const add=(key,tx,ty,tilesWide,tilesHigh,collision,dx=0,dy=0)=>{
      const x=(tx+tilesWide/2)*T+dx,y=(ty+tilesHigh)*T+dy;
      fixtures.push({key,x,y,depth:(ty+tilesHigh)*T-1,left:tx,right:tx+tilesWide,top:ty,bottom:ty+tilesHigh});
      for(let j=0;j<tilesHigh;j++)for(let i=0;i<tilesWide;i++)
        if(!collision||collision[j]?.[i]==="X") {rects.push([tx+i,ty+j,1,1]);hard[(ty+j)*w+tx+i]++;}
      return {x,y};
    };
    let field,beds,points;
    if(!pack.classic){
    // Native frame: wall ends above row 15; only the centre stairs pierce the raised foundation.
    add("house",59,12,9,5,["XXXXXXXXX","XXXXXXXXX","XXXXXXXXX","OOOOOOOOX","XXXXOOOXX"]);
    fixtures.at(-1).depth=15*T+3;
    add("coop",47,14,6,3);
    add("well",52,22,3,3);
    add("bin",71,14,2,1);
    add("mailbox",68,16,1,1);
    const mailbox=fixtures.at(-1); mailbox.x=1090+8; mailbox.y=240+32;
    add("greenhouse:ruined",25,10,7,6);
    add("pet-bowl",53,7,2,2,["OX","OO"]);
    add("barn",41,19,7,4,["XXXXXXX","XXXXXXX","XXXXXXX","XXXOOXX"]);
    fixtures.at(-1).depth=22*T+3;
    add("stable",54,11,4,2);
    field={tx:47,ty:26};
    beds=Array.from({length:8},(_,i)=>({x:(57+(i%4)*2)*T,y:(19+(i>>2)*2)*T,w:T*2,h:T*2}));
    const bench=add("bench",52,17,2,1);
    const scarecrow=add("scarecrow",56,20,1,1);
    points={door:{x:mid(64,15).x,y:251},doorArt:{x:mid(64,15).x,y:231},houseExit:mid(64,17),
      barnDoor:{x:45*T,y:22*T+10},barnArt:{x:45*T,y:22*T-1},barnExit:{x:45*T,y:24*T-8},bin:mid(71,15),mailbox:mid(68,17),well:mid(53,25),
      bench:mid(53,18),seat:{x:bench.x,y:bench.y-3},pond:mid(69,29),coop:mid(49,17),cat:mid(66,18),spawn:mid(63,18),
      hens:mid(48,18),cow:mid(47,22),horse:mid(56,15),ducks:[mid(72,30),mid(73,32)],scarecrow};
    } else {
      add("house",10,3,7,5,["XXXXXXX","XXXXXXX","XXXXXXX","XXXXXXX","XXOOXXX"]); fixtures.at(-1).depth=7*T+4;
      add("barn",22,4,4,3,["XXXX","XXXX","XOOX"]); fixtures.at(-1).depth=6*T+3;
      add("coop",33,4,4,3); add("well",15,12,2,2);
      add("bin",18,8,1,2); add("mailbox",10,9,1,1); add("bench",7,10,3,1); add("scarecrow",29,12,1,1);
      for(const [x,y,key] of [[5,5,"tree:oak"],[2,16,"tree:orange"],[6,10,"tree:blossom"],[10,23,"tree:oak"],[43,18,"tree:pine"],[40,4,"tree:pine"],[28,5,"tree:pine"],[27,16,"bush"],[12,17,"bush"]])add(key,x,y,1,1);
      field={tx:19,ty:13}; beds=Array.from({length:8},(_,i)=>({x:300+(i%4)*36,y:126+(i>>2)*34,w:32,h:24}));
      points={door:{x:206,y:125},doorArt:{x:206,y:109},houseExit:mid(13,9),
        barnDoor:{x:24*T,y:6*T+12},barnArt:{x:24*T,y:6*T},barnExit:{x:24*T,y:7*T+10},spawn:mid(16,10),bin:mid(18,10),mailbox:mid(10,10),
        well:mid(15,14),bench:mid(8,11),seat:{x:128,y:176},pond:mid(31,15),coop:mid(32,7),cat:mid(12,9),
        hens:mid(32,7),cow:mid(32,20),horse:mid(9,18),ducks:[mid(35,15),mid(36,16)]};
    }
    const slot=(x,y)=>(y>>3)*16+(x>>3);
    const reserve=(x,y)=>(x>=45&&x<=73&&y>=10&&y<=26) || (x>=field.tx&&x<field.tx+10&&y>=field.ty&&y<field.ty+6);
    const resource={9:"tree:oak",10:"tree:maple",11:"tree:pine",13:"weed",14:"weed",15:"weed",16:"stone",17:"stone",18:"twig",19:"clump:602",20:"clump:672",21:"clump:600",22:"grass",23:"sapling",24:"bush:large",25:"bush",26:"bush:small"};
    const insideFootprint=(x,y)=>fixtures.some(f=>x>=f.left&&x<f.right&&y>=f.top&&y<f.bottom);
    function seedResources(cleared) {
      for(const [x,y,id] of data.paths) {
        const key=resource[id],idx=y*w+x;
        if(!key||cleared.has(idx)||insideFootprint(x,y)||beds.some(b=>x*T>=b.x&&x*T<b.x+b.w&&y*T>=b.y&&y*T<b.y+b.h))continue;
        // The couple's developed homestead needs its working plot and footpaths clear.
        if((Math.abs(x-69)<=2 && Math.abs(y-29)<=2)||(x>=43&&x<=46&&y>=22&&y<=24))continue;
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
          for(let j=0;j<size;j++)for(let i=0;i<size;i++)if(x+i<w&&y+j<h)hard[(y+j)*w+x+i]++;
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
      ent.removed=true;flora.delete(ent.idx);
      if(ent.key==="stone"||ent.key==="twig")hard[y*w+x]=Math.max(0,hard[y*w+x]-1);
      return ent.idx;
    }
    // Ground under the actor's feet. The legacy map has painted lanes; the archive has a
    // dirt/grass mask plus a plank porch, stone stepping path and wooden fishing pier.
    function surfaceAt(px,py) {
      const x=Math.floor(px/T),y=Math.floor(py/T);
      if(!pack.classic){
        if((y===15&&x>=59&&x<=66)||(y===16&&x>=63&&x<=65)||
           Math.abs(px-points.pond.x)<9&&Math.abs(py-points.pond.y)<9)return "wood";
        if(Math.abs(px-points.houseExit.x)<7 && py>=17*T && py<18*T+2 ||
           Math.abs(px-points.well.x)<20 && y===25)return "stone";
        if(flora.get(y*w+x)?.key==="grass")return "grass";
        return bit("diggable",x,y)?"dirt":"grass";
      }
      if(px>=178&&px<=232&&py>=121&&py<=145 || Math.abs(px-points.pond.x)<9&&Math.abs(py-points.pond.y)<10)return "wood";
      if((x===13&&y===9)||(x===15&&y===14))return "stone";
      if(bit("diggable",x,y)||y===9&&x>=8&&x<=34||y===10&&x>=10&&x<=32||
          (x===17||x===18)&&y>=8&&y<=18||y===15&&x>=18&&x<=30||
          y===11&&x>=8&&x<=17||x===12&&y>=11&&y<=16)return "dirt";
      return "grass";
    }
    return {data,rects,fixtures,surfaceAt,solid,tileSolid,canStand,slide,walkable,bit,nearest,mid,path,points,field,beds,seedResources,visible,flora,clear};
  }
  window.FarmLayout = {load,geometry,classic};
})();
