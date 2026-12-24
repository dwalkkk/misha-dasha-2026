/* Наш домик на даче. All scene coordinates are art pixels; actors are anchored at the soles. */
(function (host) {
  "use strict";

  const W = 480, H = 320, FONT = '"MinecraftPixel", monospace';
  const P = { ink:"#39252b", wood:"#875535", oak:"#bc804d", honey:"#deaa6e", pale:"#f4d8a0",
    deep:"#563740", red:"#a24e50", rose:"#d67968", green:"#587568", blue:"#476775" };
  const rect = (x,y,w,h) => ({x,y,w,h});
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const inside = (p,r) => p.x>=r.x && p.x<=r.x+r.w && p.y>=r.y && p.y<=r.y+r.h;
  const distance = (x,y,r) => Math.hypot(Math.max(r.x-x,0,x-r.x-r.w),Math.max(r.y-y,0,y-r.y-r.h));
  const at = (x,y) => ({x,y});
  const end = r => r.y+r.h;
  const count = v => Number.isFinite(Number(v)) ? Math.max(0,Math.floor(Number(v))) : 0;
  const field = (dict,key) => dict && typeof dict === "object" ? count(dict[key]) : 0;

  // Visible sprite bounds, physical footprint at floor level, and usable approach points.
  // Non-interactive furniture belongs to the same collision and depth systems.
  const pieces = [
    ["kitchen",rect(31,59,103,63),rect(32,88,100,32)],
    ["tv",rect(148,47,63,70),rect(151,94,58,21)],
    ["hearth",rect(236,19,73,106),rect(236,92,73,31)],
    ["bed",rect(340,49,108,109),rect(341,81,105,75)],
    ["sofa",rect(31,151,66,53),rect(32,171,63,31)],
    ["tea",rect(103,159,27,42),rect(104,184,25,16)],
    ["chairBack",rect(313,146,23,31),rect(314,160,20,16)],
    ["table",rect(303,166,64,39),rect(303,174,64,30)],
    ["chairSide",rect(371,172,23,39),rect(372,193,20,17)],
    ["plant",rect(32,222,29,41),rect(39,251,17,11)],
    ["chest",rect(397,236,48,29),rect(398,247,46,16)]
  ].map(([id,art,foot])=>({id,art,foot}));
  const piece = Object.fromEntries(pieces.map(p=>[p.id,p]));
  const otherFeet = rect(282,174,12,8), door = rect(215,277,50,21);
  const solids = pieces.map(p=>p.foot).concat([otherFeet]);
  const station = (id,text,hit,reach,spots) => ({id,text,hit,reach,spots:spots.map(a=>at(a[0],a[1]))});
  const stations = [
    station("kitchen","Готовить", [piece.kitchen.art],[piece.kitchen.foot],[[72,131],[113,131],[142,108]]),
    station("tv","Смотреть телевизор",[piece.tv.art],[piece.tv.foot],[[179,126],[140,106],[219,108]]),
    station("hearth","Камин",[piece.hearth.art],[piece.hearth.foot],[[271,135],[225,109],[321,110]]),
    station("bed","Лечь спать",[piece.bed.art],[piece.bed.foot],[[385,169],[328,124],[432,168]]),
    station("table","Поговорить",[piece.table.art,piece.chairBack.art,piece.chairSide.art,rect(274,147,29,40)],
      [piece.table.foot,piece.chairBack.foot,piece.chairSide.foot,otherFeet],[[281,194],[342,217],[401,199]]),
    station("door","Выйти во двор",[rect(208,272,64,31)],[door],[[240,284]])
  ];
  const by = Object.fromEntries(stations.map(s=>[s.id,s]));
  const defaults = [
    {id:"carrot_pie",name:"Морковный пирог",ingredients:{carrot:2,milk:1}},
    {id:"strawberry_jam",name:"Клубничный джем",ingredients:{strawberry:2}},
    {id:"herb_omelet",name:"Омлет с травами",ingredients:{egg:1,carrot:1}},
    {id:"pumpkin_soup",name:"Тыквенный суп",ingredients:{pumpkin:1,milk:1}},
    {id:"fish_soup",name:"Уха из пруда",ingredients:{fish:1,carrot:1}}
  ];
  const names = {carrot:"Морковь",strawberry:"Клубника",pumpkin:"Тыква",sunflower:"Подсолнух",potato:"Картофель",blueberry:"Черника",melon:"Дыня",
    egg:"Яйцо",eggs:"Яйца",milk:"Молоко",fish:"Рыба",herb:"Зелень",herbs:"Зелень",wood:"Дерево",stone:"Камень"};
  const talk = ["Садись рядом. Чайник ещё горячий.","Слышишь, как потрескивает дерево? Посидим ещё немного.",
    "Оставим эти две кружки на столе до утра?","Так хорошо, что сегодня мы никуда не спешим."];
  const fortunes = ["Сегодня стоит накрыть на двоих: за чаем найдутся нужные слова.",
    "Маленькая радость уже рядом. Приберегите друг для друга первую ягоду.",
    "Сегодня можно никуда не спешить. На крыльце хватит места для двоих.",
    "Хороший день для общего дела. Один ставит чайник, другой достаёт кружки."];
  let active=false, state={}, cb={}, player=null, partner="", recipes=defaults, modal=null;
  let elapsed=0, stepClock=0, route=[], pending=null, particles=[], lastClick=null, capture=null, savedView=null;
  let lineIndex=0, note="", noteLeft=0, mutedInputUntil=0, heldI=false, heldC=false, nav=null;
  let fire=true, reduced=false;
  const hearthMemory = new WeakMap();

  function canStand(x,y) {
    if (x<29 || x>451 || y<89 || y>296 || (y>291 && (x<220||x>260))) return false;
    return !solids.some(r=>x+5>r.x && x-5<r.x+r.w && y+1>r.y && y-5<end(r));
  }
  function clearLine(a,b) {
    const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
    for (let i=1;i<=n;i++) if (!canStand(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n)) return false;
    return true;
  }
  function mesh() {
    if (nav) return nav;
    const cols=71,rows=35,pts=new Array(cols*rows),edges=new Array(cols*rows);
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const x=30+i*6,y=90+j*6,k=j*cols+i;
      if(canStand(x,y)) pts[k]=at(x,y);
    }
    pts.forEach((p,k)=>{
      const edgesHere=[];
      for(const d of [-cols,-1,1,cols]){
        const q=pts[k+d];
        if(q && Math.abs(q.x-p.x)<=6 && clearLine(p,q)) edgesHere.push(k+d);
      }
      edges[k]=edgesHere;
    });
    return nav={pts,edges};
  }
  function walkTo(candidates,stationId) {
    stop();
    if (!player || !candidates.length) return;
    const {pts,edges}=mesh();
    let start=-1,nearest=Infinity;
    pts.forEach((p,k)=>{const d=Math.hypot(p.x-player.x,p.y-player.y);
      if(d<nearest && clearLine(player,p)){nearest=d;start=k;}});
    if(start<0) return;
    const prev=new Int32Array(pts.length).fill(-1),q=[start]; prev[start]=start;
    for(let j=0;j<q.length;j++)for(const k of edges[q[j]])if(prev[k]===-1){prev[k]=q[j];q.push(k);}
    let best=null,score=Infinity;
    candidates.forEach(target=>{
      let n=-1,dd=Infinity;const valid=canStand(target.x,target.y);
      for(const k of q){
        const p=pts[k], d=(p.x-target.x)**2+(p.y-target.y)**2;
        if(d<dd && (!valid||clearLine(p,target))){dd=d;n=k;}
      }
      if(n<0) return;
      const hops=[];for(let k=n;k!==start;k=prev[k])hops.push(pts[k]);
      hops.push(pts[start]);hops.reverse();
      if(canStand(target.x,target.y) && clearLine(pts[n],target))hops.push(target);
      const path=[];let a=player;
      for(let i=0;i<hops.length;){let j=hops.length-1;while(j>i&&!clearLine(a,hops[j])) j--;
        if(Math.hypot(hops[j].x-a.x,hops[j].y-a.y)>0.1)path.push(hops[j]); a=hops[j];i=j+1;}
      let len=0; a=player;
      for(const dest of path){len+=Math.hypot(dest.x-a.x,dest.y-a.y);a=dest;}
      if(len<score){score=len;best=path;}
    });
    if(best){route=best;pending=stationId||null;if(!route.length)arrived();}
  }
  function stop(){route=[];pending=null;}
  function nearby(s){return Math.min(...s.reach.map(r=>distance(player.x,player.y,r)));}
  function nearestStation(){
    if(!active||!player)return null;
    let best=null,d=19;
    for(const s of stations){
      const v=nearby(s);
      if(v<d){best=s;d=v;}
    }
    return best;
  }
  function getPrompt(){
    if(modal)return null;
    const s=nearestStation();if(!s)return null;
    const text=s.id==="hearth"?(fire?"Погасить камин":"Зажечь камин"):s.text;
    return {text,key:"E",available:true};
  }
  function arrived(){
    const id=pending;stop();
    if(id&&active&&!modal&&nearby(by[id])<19) interact(id);
  }
  function direction(dx,dy){
    const ang=Math.round(Math.atan2(dy,dx)/(Math.PI/4));
    return ["right","down_right","down","down_left","left","up_left","up","up_right"][(ang+8)%8];
  }
  function move(dx,dy){
    const origX=player.x,origY=player.y;
    player.dir=direction(dx,dy);
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/2));
    for(let i=0;i<n;i++){
      if(canStand(player.x+dx/n,player.y))player.x+=dx/n;
      if(canStand(player.x,player.y+dy/n))player.y+=dy/n;
    }
    if(dy>0 && origY<293 && player.y>=293 && player.x>=220 && player.x<=260){leave();return false;}
    const moved=Math.hypot(player.x-origX,player.y-origY);
    player.moving=moved>0.01;stepClock+=moved/8;return moved>0.001;
  }
  function worldClick(p){
    if(!active || modal || !p || !Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
    const s=stations.slice().reverse().find(a=>a.hit.some(r=>inside(p,r)));
    if(s){if(nearby(s)<19)interact(s.id);else walkTo(s.spots,s.id);return true;}
    if(p.x<21||p.x>459||p.y<84||p.y>300)return false;
    walkTo([at(clamp(p.x,29,451),clamp(p.y,89,296))]);return true;
  }
  function inventory(key){
    const res=state.resources||{}, produce=state.produce||((typeof state.basket==="object"&&state.basket)||{});
    if(key==="fish" && res.fish && typeof res.fish==="object")return Object.values(res.fish).reduce((a,v)=>a+count(v),0);
    if(key==="egg"||key==="eggs")return field(res,res.eggs!==undefined?"eggs":"egg");
    return field(produce,key)+field(res,key);
  }
  function dishes(key){return field(state.dishes,key);}
  function offers(){
    const crops=state.produce||(typeof state.basket==="object"?state.basket:null)||{};
    return [...recipes.filter(r=>dishes(r.id)>0).map(r=>({id:r.id,name:r.name})),
      ...Object.keys(crops).filter(k=>field(crops,k)>0).map(k=>({id:k,name:names[k]||k}))];
  }
  function sound(key){try{if(typeof cb.playSfx==="function")cb.playSfx(key);}catch{/* Optional foley. */}}
  function toast(msg){
    if(!msg)return; note=String(msg);noteLeft=2.7;
    if(typeof cb.onToast==="function")cb.onToast(note);
  }
  function burst(x,y){
    if(reduced)return;
    for(let i=0;i<4;i++)particles.push({x:x-6+i*4,y:y-i%2*4,t:0,dx:(i-1.5)*3});
  }
  function transaction(key,id,fallback){
    const fn=cb[key];if(typeof fn!=="function"){toast("Сейчас недоступно.");return false;}
    const res=fn(id);
    const ok=res===true || Boolean(res&&res.ok);
    toast(res&&res.message?res.message:(ok?fallback:"Пока не получается."));
    return ok;
  }
  function leave(){
    const fn=cb.onExit;exit();if(typeof fn==="function")fn();
  }
  function closePanel(){modal=null;stop();}
  function interact(id){
    if(!active)return;stop();
    if(id==="door"){leave();return;}
    if(id==="hearth"){
      fire=!fire;hearthMemory.set(state,fire);toast(fire?"В камине снова горит огонь.":"Угли тихо догорают.");sound("ui_confirm");return;
    }
    const s=by[id];
    if(s){const r=s.reach[0];player.dir=direction(r.x+r.w/2-player.x,r.y+r.h/2-player.y);}
    modal={id,index:0,gift:0,focus:"primary",utterance:""};
    if(id==="table"){modal.utterance=talk[lineIndex%talk.length];lineIndex++;}
    sound("ui_confirm");
  }
  function act(action){
    if(!modal||!active)return;
    const m=modal;
    if(action==="close"){closePanel();return;}
    if(action.startsWith("recipe:")){m.index=clamp(Number(action.slice(7))||0,0,recipes.length-1);m.focus="primary";return;}
    if(action==="prev"||action==="next"){
      const dir=action==="next"?1:-1,n=m.id==="table"?offers().length:recipes.length;
      const k=m.id==="table"?"gift":"index";if(n)m[k]=(m[k]+dir+n)%n;return;
    }
    if(action==="talk"){m.utterance=talk[lineIndex++%talk.length];return;}
    if(action==="gift"){
      const gifts=offers(),item=gifts[clamp(m.gift,0,gifts.length-1)];
      if(!item){toast("Можно поделиться готовым блюдом или урожаем.");return;}
      if(transaction("onGiftPartner",item.id,"Спасибо, давай разделим на двоих!")){
        m.utterance="Спасибо. С тобой вкуснее!";m.gift=0;m.cheer=elapsed;burst(287,151);sound("ui_pickup");
      }return;
    }
    if(action==="sleep"){const fn=cb.onSleep;if(typeof fn!=="function"){toast("Сейчас недоступно.");return;}
      closePanel();fn();return;}
    const recipe=recipes[m.index];if(!recipe)return;
    if(action==="cook" && transaction("onCook",recipe.id,"Блюдо готово!")){m.cheer=elapsed;burst(64,68);sound(host.SFX_CATALOG?.farm_sizzle ? "farm_sizzle" : "clink");}
    if(action==="eat" && transaction("onEat",recipe.id,"Приятного аппетита!"))sound("ui_pickup");
  }
  function primary(){
    if(!modal)return;
    const m=modal;
    if(m.id==="kitchen")act(m.focus==="secondary"?"eat":"cook");
    else if(m.id==="table")act(m.focus==="secondary"?"gift":"talk");
    else if(m.id==="bed")act(m.focus==="secondary"?"close":"sleep");
    else act("close");
  }
  function keyDown(input){
    if(typeof host.FarmHUD?.isModalOpen === "function" && host.FarmHUD.isModalOpen())return false;
    if(!active||!modal)return false;
    const raw=typeof input==="string"?input:(input&&(input.code||input.key))||"";
    const k=raw.toLowerCase();
    if(!/^(?:digit[1-5]|numpad[1-5]|[1-5]|key[eq]|e|е|enter|numpadenter|escape|esc|space| |tab|arrow(left|right|up|down))$/.test(k))return false;
    if(input && typeof input === "object" && input.repeat)return true;
    if(["escape","esc","keyq"].includes(k))act("close");
    else if(/(?:digit|numpad)?[1-5]$/.test(k) && modal.id==="kitchen")act("recipe:"+(Number(k.slice(-1))-1));
    else if(k==="arrowleft"||k==="arrowright"){
      if(modal.id==="kitchen"||modal.id==="table")act(k==="arrowright"?"next":"prev");
      else modal.focus=modal.focus==="primary"?"secondary":"primary";
    } else if(k==="tab"||k==="arrowup"||k==="arrowdown")modal.focus=modal.focus==="primary"?"secondary":"primary";
    else if(/^(keye|e|е|enter|numpadenter|space| )$/.test(k))primary();
    mutedInputUntil=Date.now()+85;return true;
  }
  function enter(farmState,callbacks){
    exit();state=farmState&&typeof farmState==="object"?farmState:{};cb=callbacks&&typeof callbacks==="object"?callbacks:{};
    const supplied=Array.isArray(cb.recipes)?cb.recipes:state.recipes;
    const list=Array.isArray(supplied)?supplied.filter(r=>r&&typeof r.id==="string"&&typeof r.name==="string"&&r.ingredients&&typeof r.ingredients==="object").slice(0,5):[];
    recipes=list.length?list:defaults;
    player={who:state.hero==="misha"?"misha":"dasha",x:240,y:283,dir:"up",moving:false};
    partner=player.who==="dasha"?"misha":"dasha";active=true;elapsed=0;stepClock=0;lineIndex=0;
    fire=hearthMemory.has(state)?hearthMemory.get(state):true;
    reduced=Boolean(host.matchMedia&&host.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if(typeof host.addEventListener==="function"){
      capture=e=>{if(keyDown(e)){e.preventDefault();e.stopImmediatePropagation();}};
      host.addEventListener("keydown",capture,true);
    }
  }
  function exit(){
    if(capture&&typeof host.removeEventListener==="function")host.removeEventListener("keydown",capture,true);
    active=false;capture=null;player=null;modal=null;state={};cb={};route=[];pending=null;particles=[];lastClick=null;
    note="";noteLeft=0;mutedInputUntil=0;heldI=false;heldC=false;savedView=null;
  }
  function update(dt,input){
    if(!active)return;input=input||{};
    const delta=clamp(Number.isFinite(dt)?(dt>2?dt/1000:dt):0,0,0.12);
    elapsed+=delta;noteLeft=Math.max(0,noteLeft-delta);
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.t+=delta;if(p.t>1.3)particles.splice(i,1);}
    const iEdge=!!input.interactPressed&&!heldI,cEdge=!!input.cancelPressed&&!heldC;
    heldI=!!input.interactPressed;heldC=!!input.cancelPressed;player.moving=false;
    const accept=Date.now()>=mutedInputUntil;
    if(modal){if(accept&&cEdge)act("close");else if(accept&&iEdge)primary();return;}
    if(accept&&cEdge){stop();return;}
    if(accept&&iEdge){const s=nearestStation();if(s)interact(s.id);return;}
    if(input.clickWorld&&input.clickWorld!==lastClick){lastClick=input.clickWorld;worldClick(input.clickWorld);}
    else if(!input.clickWorld)lastClick=null;
    if(!active||modal)return;
    const rawX=Number(input.dx)||0,rawY=Number(input.dy)||0,mag=Math.hypot(rawX,rawY);
    if(mag>0.09){stop();const f=90*delta/Math.max(1,mag);
      if(delta>0)move(rawX*f,rawY*f);return;}
    let budget=90*delta;
    while(active&&route.length&&budget>0.001){
      const p=route[0],dx=p.x-player.x,dy=p.y-player.y,len=Math.hypot(dx,dy);
      if(len<0.08){route.shift();continue;}
      const n=Math.min(len,budget), moved=move(dx*n/len,dy*n/len);
      if(!active)return;
      if(!moved){stop();return;} budget-=n;
      if(Math.hypot(p.x-player.x,p.y-player.y)<0.12)route.shift();
    }
    if(active&&!route.length&&pending)arrived();
  }
  // Pixel illustrations use the same NW key light and warm outlines as the town interiors.
  function px(c,x,y,w,h,col){if(w<=0||h<=0)return;c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function box(c,x,y,w,h,body,light=P.honey,dark=P.ink){
    px(c,x,y,w,h,dark);px(c,x+1,y+1,w-2,h-2,body);px(c,x+1,y+1,w-2,1,light);px(c,x+1,y+1,1,h-2,light);
  }
  function pattern(c,x,y,rows,pal,scale=1){
    for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const col=pal[rows[j][i]];if(col)px(c,x+i*scale,y+j*scale,scale,scale,col);}
  }
  function oval(c,x,y,rx,ry,col,step=1){
    for(let dy=-ry;dy<=ry;dy+=step){const span=Math.round(rx*Math.sqrt(Math.max(0,1-(dy/(ry+.4))**2)));
      if(span)px(c,x-span,y+dy,span*2,step,col);}
  }
  function diamond(c,x,y,r,col){
    for(let i=0;i<2*r-1;i++){const n=Math.min(i,2*r-2-i);px(c,x-n,y+i-r+1,n*2+1,1,col);}
  }
  function heart(c,x,y,s=1){pattern(c,x,y,[".aa.aa.","ahaaaaa","aaaaaba",".aaaab.","..aab..","...b..."],{a:"#e98983",h:"#ffdbbb",b:"#9b475c"},s);}
  function panelWood(c,x,y,w,h){
    box(c,x,y,w,h,"#97623b","#db9c61","#503528");box(c,x+3,y+3,w-6,h-6,"#a97143","#714a33","#c18855");
  }
  function mug(c,x,y,col){
    px(c,x+5,y+1,3,4,"#5e493e");px(c,x+6,y+2,1,1,"#e1bd92");box(c,x,y,6,6,col,"#fae2b3","#513f39");px(c,x+1,y,4,1,"#6b4c40");
  }
  function flower(c,x,y,tone){
    px(c,x,y,1,6,"#486858");px(c,x-2,y+2,2,1,"#6a8a62");px(c,x+1,y+3,2,1,"#486858");
    px(c,x-2,y-2,4,2,tone);px(c,x-1,y-3,2,4,tone);px(c,x-1,y-2,1,1,"#f7cf80");
  }
  function potPlant(c,x,y,large){
    const sc=large?2:1,leaf=[".....aa...","..bb.aab..",".bbb.ab...","..bb.ab.aa","...baabaaa","....abbaa.",".....ab..."];
    pattern(c,x-5*sc,y-7*sc,leaf,{a:"#416252",b:"#789368"},sc);
    px(c,x-3*sc,y,6*sc,5*sc,"#955643");px(c,x-4*sc,y,8*sc,2*sc,"#d18a61");px(c,x-2*sc,y+4*sc,4*sc,sc,"#754734");
  }
  function shadow(c,x,y,width,actor){
    const S=host.PixelSprites;
    if(S&&typeof S.drawUnifiedShadowWorld==="function"){
      if(actor)S.drawUnifiedShadowWorld(c,Math.round(x),Math.round(y),1,{kind:"oval",rx:6,ry:2,castY:3,yBase:0});
      else S.drawUnifiedShadowWorld(c,Math.round(x),Math.round(y),1,{kind:"box",xLeft:0,xRight:width-1,yBase:0,height:19});
    }else if(actor)oval(c,x+2,y+1,7,2,"rgba(18,24,42,.26)");
    else for(let j=0;j<4;j++)px(c,x+j,y+j,width,1,"rgba(18,24,42,.26)");
  }
  function surface(w,h){
    let el=null;
    if(host.document&&typeof host.document.createElement==="function")el=host.document.createElement("canvas");
    else if(typeof OffscreenCanvas!=="undefined")el=new OffscreenCanvas(w,h);
    if(!el)return null;el.width=w;el.height=h;const c=el.getContext("2d");if(!c)return null;
    c.imageSmoothingEnabled=false;return {el,c};
  }
  let baked=null, staticShadow=null, worldBuffer=null, propArt=null, portraits=null;
  function paintFloor(c){
    px(c,0,0,W,H,"#1a1216");
    // Open cutaway: a carved lintel, sill and stepped side jambs, not an inaccessible front wall.
    px(c,17,14,452,291,"#100e13");px(c,14,10,452,291,"#34262a");
    px(c,20,78,440,217,"#744733");
    const floor=["#c58a53","#c18a56","#cd965f","#d49d66","#bd8452","#ca9159"];
    for(let j=0;j<18;j++){
      const y=79+j*12;let x=21;
      while(x<459){
        const index=Math.floor((x+j*17)/19);
        const w=Math.min(459-x,x===21?24+((37*j+23)%68):56+(index*19+j*7)%41);
        px(c,x,y,w,11,floor[(index+j*3)%floor.length]);px(c,x+1,y,w-2,1,"#e0af78");
        px(c,x+w-1,y,1,11,"#94633f");px(c,x+1,y+10,w-2,1,"#b47a4a");
        if(w>16){
          const n=x+3+(j*13+index*7)%Math.max(1,w-14);
          px(c,n,y+4,Math.min(w-6,9),1,"#b78052");px(c,n+3,y+5,4,1,"#d9a974");
          if((index+j)%4===0){px(c,x+4,y+7,2,1,"#966846");px(c,x+w-6,y+2,1,1,"#966846");}
        }x+=w;
      }
    }
    // Back timber has horizontal joints; the floor planks run in narrow staggered courses.
    for(let i=0;i<6;i++){
      const y=16+i*10;px(c,20,y,438,10,i%2?"#a86f49":"#b77d52");
      px(c,20,y,438,1,"#d79a66");px(c,20,y+8,438,2,"#80523e");
      for(let j=0;j<8;j++){const xx=25+((j*71+i*31)%415);px(c,xx,y+4,10+(j*3)%13,1,"#9d6949");}
    }
    px(c,17,73,445,9,"#533a31");px(c,18,74,443,3,"#d9a674");px(c,20,79,439,3,"#8d5c42");
    for(const x of [19,137,224,323,454]){
      box(c,x,14,7,62,"#8e5c40","#c99364","#614136");px(c,x+4,22,1,43,"#9e6949");
    }
    box(c,14,9,453,9,"#986545","#c59368","#563d36");px(c,16,16,449,2,"#73503a");
    [15,457].forEach((x,i)=>{
      box(c,x,77,8,219,i?"#8b6048":"#9d724d","#d09c67","#513936");
      for(let j=0;j<13;j++)px(c,x+2,86+j*16,4,1,"#79513c");
    });
    for(const [x,w] of [[15,194],[270,195]]){
      box(c,x,292,w,10,"#805338","#be875a","#46312c");px(c,x+1,299,w-2,2,"#5e4132");
    }
    px(c,208,296,62,7,"#614435");px(c,209,297,60,2,"#bf9469");
    // Braided wool rug with a repeating stitch and medallion motif.
    for(let x=127;x<326;x+=4){px(c,x,137,2,4,"#dfb47e");px(c,x,257,2,4,"#c79e71");}
    box(c,124,140,207,118,"#874449","#edac79","#643c40");
    px(c,127,143,201,112,"#ce895f");px(c,129,145,197,108,"#774348");px(c,132,148,191,102,"#a75051");
    for(let x=137;x<323;x+=9){diamond(c,x,147,2,"#f2bc83");diamond(c,x,251,2,"#f2bc83");}
    for(let y=155;y<248;y+=9){diamond(c,130,y,2,"#e4ad7a");diamond(c,324,y,2,"#e4ad7a");}
    for(let j=0;j<5;j++)for(let i=0;i<11;i++){const x=138+i*17+(j%2)*7,y=155+j*21;
      if(x<322){px(c,x,y,2,1,"#b85c58");px(c,x+2,y+1,2,1,"#b85c58");}}
    for(const x of [168,226,284]){
      diamond(c,x,198,19,"#a06152");diamond(c,x,198,15,"#d49369");diamond(c,x,198,12,"#8f494b");
      diamond(c,x,198,7,"#b97355");diamond(c,x,198,4,"#e6b381");diamond(c,x,198,2,"#925555");
      for(const d of [-22,22])diamond(c,x+d,198,2,"#d49970");
    }
    // Front mat has a visible outward edge; only its very front lip changes scenes.
    for(let x=216;x<264;x+=4){px(c,x,277,2,3,"#d3b280");px(c,x,294,2,3,"#ba966e");}
    box(c,213,279,54,16,"#777960","#d5b381","#594c43");px(c,216,282,48,1,"#c4a97b");px(c,216,291,48,1,"#c4a97b");
    for(let x=219;x<265;x+=8)diamond(c,x,287,2,"#bdab7c");
    // Kitchen shelf is fixed to the wall; mugs and preserves each have their own silhouette.
    box(c,31,42,99,4,"#93613b","#ddb07a","#553c31");
    for(const x of [40,111]){px(c,x,46,3,7,"#71513d");px(c,x+3,46,3,3,"#71513d");}
    for(const [x,y,col] of [[36,32,"#b77357"],[48,30,"#888d64"],[58,33,"#cb945d"]]){
      box(c,x,y,7,10,col,"#dec398","#6b4e43");px(c,x+1,y-2,5,2,"#715248");px(c,x+1,y+4,5,3,"#dfce9e");
    }
    for(let i=0;i<3;i++){px(c,73,40-i*2,16,2,i%2?"#d9c7a6":"#eddec2");px(c,74,40-i*2,14,1,"#a2aaa0");}
    potPlant(c,101,36,false);mug(c,115,36,"#779a92");
    // Two framed keepsakes and a hanging herb braid; no personal photograph is substituted.
    for(const [x,y] of [[196,28],[215,32]]){
      px(c,x+2,y+2,16,21,"#795640");box(c,x,y,16,20,"#ccb692","#e1bb85","#674934");
      px(c,x+2,y+2,12,15,"#598078");px(c,x+2,y+16,12,2,"#d8bd8e");
    }
    if(!portraits && host.PixelSprites && typeof host.PixelSprites.drawPortrait16==="function"){
      const a=surface(48,48),b=surface(48,48);
      if(a&&b){host.PixelSprites.drawPortrait16(a.c,{who:"dasha",season:"summer"},1);
        host.PixelSprites.drawPortrait16(b.c,{who:"misha",season:"summer"},1);portraits=[a.el,b.el];}
    }
    if(portraits){c.drawImage(portraits[0],0,0,48,48,198,30,12,15);c.drawImage(portraits[1],0,0,48,48,217,34,12,15);}
    else for(const [x,y,shirt] of [[198,30,"#ad7775"],[217,34,"#71908b"]]){
      px(c,x+4,y+3,5,4,"#635044");px(c,x+4,y+6,5,4,"#e2af8c");px(c,x+2,y+10,9,5,shirt);}
    // A small 2026 brass date plate, hand-set in a three-pixel matrix.
    px(c,201,52,24,7,"#805737");px(c,202,52,22,6,"#d5a467");
    const d2=["aaa","..a","aaa","a..","aaa"],d0=["aaa","a.a","a.a","a.a","aaa"],d6=["aaa","a..","aaa","a.a","aaa"];
    [d2,d0,d2,d6].forEach((glyph,i)=>pattern(c,205+i*4,53,glyph,{a:"#79543c"}));
    for(let x=309;x<=341;x++){const k=(x-309)/32;px(c,x,25+Math.round(4*Math.sin(k*Math.PI)),1,1,"#7c593c");}
    for(const [x,y] of [[314,28],[324,29],[335,27]]){
      px(c,x,y,1,8,"#745b3f");px(c,x-2,y+2,2,4,"#70805d");px(c,x+1,y+4,2,5,"#526e54");px(c,x-1,y+6,2,4,"#899168");}
  }
  function sky(){
    const t=(typeof cb.getTimeOfDay === "function" ? cb.getTimeOfDay() : null) ?? state.timeOfDay ?? state.hour ?? state.time;
    const named={dawn:6,morning:8,day:12,afternoon:14,sunset:18,dusk:19,evening:19,night:22};
    let hour=named[t];
    if(!Number.isFinite(hour)&&typeof t==="number"&&Number.isFinite(t)){
      hour=t>24?Math.floor(t/100)+(t%100)/60:t;
    }
    if(!Number.isFinite(hour))hour=14-5.8*Math.cos(elapsed/110);
    const rain=state.weather==="rain"||state.weather==="rainy";
    return {rain,evening:hour>=17||hour<6,night:hour>=20||hour<5,lean:clamp((14-hour)/8,-.85,.95)};
  }
  function windowArt(c,x,y,skybox,t){
    const {rain,evening,night}=skybox;
    const skyCol=rain?"#788a95":night?"#475473":evening?"#ce9684":"#9ec2c3";
    const low=rain?"#9aa9a5":night?"#77738b":evening?"#efb388":"#d4d8b8";
    box(c,x,y,44,37,"#c18a60","#e1b987","#584536");
    px(c,x+3,y+3,38,28,skyCol);px(c,x+3,y+19,38,12,low);
    if(!rain){
      const sx=x+(evening?10:29),sy=y+(night?7:evening?15:7);px(c,sx,sy,5,5,night?"#e0d4b8":"#f3d9a3");
      px(c,sx-1,sy+1,7,3,night?"#e0d4b8":"#f3d9a3");
    }
    for(let i=0;i<38;i++){const yy=22+Math.round(Math.sin((x+i)*.15)*2);
      px(c,x+3+i,y+yy,1,31-yy,rain||night?"#667d79":evening?"#93866c":"#89a38a");}
    for(const [i,h] of [[4,7],[9,9],[26,6],[32,11]]){
      const col=night||rain?"#4c6667":evening?"#656951":"#5f806c";
      for(let j=0;j<h;j++){const w=1+Math.floor(j/3);px(c,x+3+i-w,y+29-h+j,w*2+1,1,col);}
    }
    if(rain)for(let i=0;i<7;i++){
      const xx=x+4+(i*11)%34,yy=y+3+Math.floor((i*7+t*23)%24);
      px(c,xx,yy,1,3,"#ccd2c2");px(c,xx-1,yy+2,1,2,"#aabbb5");
    }
    px(c,x+21,y+2,3,30,"#9b795a");px(c,x+21,y+2,1,30,"#e6c399");
    px(c,x+2,y+16,39,2,"#9a795e");px(c,x+2,y+16,39,1,"#ddc09a");
    px(c,x-2,y+31,48,4,"#a57851");px(c,x-2,y+31,48,1,"#e7bf8c");
    for(let i=0;i<5;i++){const width=8-i;px(c,x+1,y+1+i*3,width,3,"#a95754");px(c,x+43-width,y+1+i*3,width,3,"#a95754");}
    for(const xx of [x+2,x+39]){px(c,xx,y+16,4,2,"#e3b879");px(c,xx,y+18,3,8,"#894c4f");}
  }
  function windowBeams(c,s){
    if(s.night)return;
    for(const x of [153,355])for(let i=0;i<16;i++){
      if(i===7)continue;const xx=x+Math.round(i*2*s.lean);
      const alpha=(s.rain?.04:s.evening?.145:.16)*(1-i/23);
      const col="rgba("+(s.evening?"255,192,122,":"255,232,174,")+alpha.toFixed(3)+")";
      px(c,xx,83+i*3,14,3,col);px(c,xx+17,83+i*3,13,3,col);
    }
  }
  function paintProp(c,id){
    if(id==="kitchen"){
      box(c,32,89,101,30,"#8b593b","#bd8f60");px(c,34,116,97,5,"#684837");
      for(const x of [77,104]){panelWood(c,x,91,24,23);px(c,x+15,97,4,2,"#e0b87e");}
      box(c,31,78,103,13,"#baaa8d","#f0d7ab");px(c,33,87,99,3,"#837765");
      box(c,37,77,35,39,"#4f5551","#939481");box(c,41,90,27,19,"#544139","#9c8b73");
      box(c,44,93,21,11,"#5d4840","#8e765d");px(c,47,94,12,1,"#a58c73");px(c,43,86,4,3,"#d3a771");px(c,62,86,4,3,"#d3a771");
      for(const x of [38,62]){px(c,x,114,4,6,"#4d443b");}
      // Enamel pot, iron ears, and an angular lid with one gold specular pixel.
      px(c,44,71,26,4,"#495356");box(c,48,68,18,10,"#627878","#aab4a0");px(c,49,66,16,3,"#82958c");
      px(c,51,65,12,2,"#b8bca7");px(c,56,63,3,3,"#4c5352");
      box(c,84,78,18,5,"#697b73","#d6c6a1");px(c,98,71,2,8,"#787b65");px(c,94,70,6,2,"#bdb394");
      px(c,84,84,17,14,"#d3c4a0");for(let x=85;x<101;x+=4)px(c,x,85,1,12,"#859892");
      mug(c,110,73,"#9e6d5f");px(c,123,71,4,8,"#bd9062");px(c,124,65,1,8,"#7b573b");
    }else if(id==="tv"){
      box(c,151,90,58,21,"#9b613d","#d8985c");panelWood(c,154,96,23,11);panelWood(c,180,96,24,11);
      px(c,170,98,3,1,"#edc586");px(c,185,98,3,1,"#edc586");
      for(const x of [153,201])px(c,x,108,5,8,"#604432");
      px(c,171,89,16,3,"#584537");box(c,154,62,51,28,"#906447","#c99b69","#4e3b38");
      box(c,157,65,33,22,"#526f70","#4e4c47","#d9a572");px(c,159,67,29,18,"#567d7f");
      for(const y of [68,75]){box(c,194,y,7,5,"#c29d70","#e3c28d","#645142");}
      for(let i=0;i<4;i++)px(c,194,81+i*2,7,1,"#644d40");
      for(let i=0;i<8;i++){px(c,171+i,52+i,2,2,"#827a69");px(c,187-i,50+i,2,2,"#827a69");}
      box(c,175,59,11,4,"#766a56","#ae9470");
    }else if(id==="hearth"){
      const cols=["#88796a","#a19079","#988774","#ae9e85"];
      box(c,244,20,55,66,"#726758","#ad9780","#594d47");
      for(let j=0;j<7;j++)for(let i=0;i<4;i++){
        const xx=245+i*15-(j%2)*7,yy=22+j*9,left=Math.max(xx,245),right=Math.min(xx+14,298);
        if(right>left){px(c,left,yy,right-left,7,cols[(i+j*3)%4]);px(c,left,yy,right-left,1,"#b4a58c");}
      }
      box(c,240,64,65,50,"#8c7967","#b7a283");
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        const xx=i<2?241+i*6:289+(i-2)*6,yy=76+j*11;
        box(c,xx,yy,7,11,cols[(i+j)%4],"#b8a78d","#7c6b5b");
      }
      px(c,251,83,39,27,"#463c3b");px(c,255,78,31,33,"#39343a");px(c,262,74,19,37,"#3e3639");
      for(const [xx,yy,ww] of [[250,77,6],[254,73,8],[261,70,10],[271,70,10],[281,73,7],[287,77,6]]){
        box(c,xx,yy,ww,7,"#a99379","#d0b596","#7e6a58");}
      box(c,236,63,73,7,"#8f5b3e","#d19a64","#624637");box(c,237,111,71,12,"#a08a75","#cec0a3","#69594e");
      px(c,239,119,67,2,"#857365");
      for(const [xx,yy,len] of [[253,106,22],[268,109,17],[261,103,18]]){
        box(c,xx,yy,len,4,"#78503a","#ac7857","#4b3b33");px(c,xx+1,yy+1,2,2,"#c18b61");}
      for(const x of [244,296]){px(c,x,58,5,5,"#a06c4e");px(c,x+1,53,3,7,"#e1bf8c");px(c,x+2,51,1,2,"#d78d48");}
      box(c,267,54,10,9,"#9e7654","#e0b37b");px(c,269,56,6,5,"#e8cda3");px(c,271,56,1,3,"#745b4e");px(c,271,58,3,1,"#745b4e");
    }else if(id==="bed"){
      box(c,345,58,97,32,"#9d724c","#deaa72","#604735");
      for(const [x,w] of [[348,43],[394,45]])panelWood(c,x,62,w,17);
      box(c,343,75,102,72,"#c2af8d","#e5d4ac","#745944");
      for(const x of [349,394]){
        box(c,x,78,42,18,"#e4d3b0","#fff0cb","#9b876e");px(c,x+4,81,31,2,"#f3e5c5");
        px(c,x+4,92,32,1,"#c5b392");px(c,x+37,82,1,8,"#c1ad8c");}
      box(c,343,96,102,47,"#5c7978","#b1b19a","#654e42");
      const cells=["#73918a","#a66c64","#c99b70","#8a9690"];
      for(let j=0;j<4;j++)for(let i=0;i<9;i++){
        const x=345+i*11,y=98+j*10,col=cells[(i+j*3)%4];
        px(c,x,y,10,9,col);diamond(c,x+5,y+4,3,(i+j)%2?"#d6b790":"#809888");
        px(c,x,y,3,1,"#d4b190");}
      px(c,344,96,99,3,"#c4b397");px(c,344,139,99,5,"#938469");
      box(c,342,143,104,10,"#936643","#cd9864","#654b3a");
      for(const x of [341,439]){
        box(c,x,57,7,38,"#9d734d","#e0b37b");box(c,x-1,54,9,5,"#b58756","#f1c78b");
        box(c,x,139,8,18,"#996c46","#ddb17b");box(c,x-1,137,10,5,"#b48455","#e7bc82");}
    }else if(id==="table"){
      for(const [x,y,h] of [[307,183,17],[357,181,18],[309,191,13],[357,191,13]])
        box(c,x,y,5,h,"#8d603f","#bf8a58");
      box(c,303,169,64,23,"#b67d50","#dfab76","#6d4d3a");
      for(let j=0;j<3;j++)px(c,305,173+j*6,59,1,"#cd9461");
      px(c,329,169,15,22,"#8e5253");px(c,331,169,2,22,"#c98f71");px(c,340,169,2,22,"#c98f71");
      for(const x of [330,334,338,341])px(c,x,191,1,3,"#d5b18c");
      flower(c,336,163,"#e2b381");flower(c,333,165,"#d68c7f");box(c,332,169,7,8,"#779294","#c2c5ad");
      mug(c,313,178,"#d0a37a");mug(c,349,173,"#85a394");
    }else if(id==="chairBack"||id==="chairSide"){
      const x=id==="chairBack"?313:371,y=id==="chairBack"?146:179;
      for(const k of [1,17])box(c,x+k,y+3,4,27,"#966946","#d29a62");
      box(c,x+1,y+1,19,7,"#ac8055","#dfad78");
      for(let i=0;i<3;i++)px(c,x+4+i*5,y+8,2,7,"#9b734d");
      box(c,x,y+14,22,8,"#bf8a58","#e4b780");px(c,x+3,y+15,15,4,"#a7645b");
    }else if(id==="sofa"){
      box(c,36,156,56,27,"#6c8072","#a4ab87","#4b5449");
      for(const x of [39,63]){box(c,x,164,22,17,"#819781","#bcc09a","#637a67");diamond(c,x+11,170,2,"#a5ad8b");}
      box(c,36,181,55,13,"#8b9b7f","#c6bd92","#596c5c");px(c,61,181,1,10,"#6a806a");
      box(c,33,184,63,12,"#778771","#acb18c","#526653");
      for(const x of [32,85]){
        box(c,x,173,10,21,"#83957d","#b6bc94","#5c7160");box(c,x+1,193,7,9,"#876449","#bf9368");}
      box(c,72,168,12,16,"#ba7663","#d5967b","#8d5e51");
      for(let j=0;j<4;j++)px(c,73,171+j*3,10,1,"#c69073");
    }else if(id==="tea"){
      for(const x of [105,123])box(c,x,187,4,13,"#8d6747","#c3905f");
      box(c,103,181,27,9,"#a77951","#d8aa75");px(c,117,166,2,15,"#a68b62");px(c,113,179,10,2,"#91734e");
      for(let j=0;j<9;j++){const n=Math.floor(j/2);px(c,114-n,160+j,8+n*2,1,j===8?"#a17c54":"#dfbc81");}
      box(c,106,179,9,4,"#846e72","#c09a82");px(c,107,181,7,1,"#d7c69d");
    }else if(id==="plant"){
      potPlant(c,46,243,true);potPlant(c,51,245,false);box(c,39,251,17,11,"#a76d4b","#d1976c");
      for(let i=0;i<3;i++)px(c,42+i*4,255,1,5,"#bb845d");
    }else if(id==="chest"){
      box(c,397,243,48,20,"#a5794f","#d8a775");box(c,398,239,46,11,"#b4865b","#e1b581");
      for(const x of [404,433]){px(c,x,240,3,21,"#64675b");px(c,x,240,1,20,"#92917b");}
      box(c,417,248,7,6,"#c09d64","#ead098");px(c,420,249,1,2,"#795e45");
      box(c,401,235,13,4,"#6c8180","#aab4a1");px(c,402,237,10,1,"#e5cba0");
    }
  }
  function ensureArt(){
    if(!baked){const s=surface(W,H);
      if(s){paintFloor(s.c);baked=s.el;}}
    if(!staticShadow){const s=surface(W,H);if(s){
      for(const p of pieces)shadow(s.c,p.foot.x,end(p.foot)-1,p.foot.w,false);staticShadow=s.el;}}
    if(!propArt){
      propArt={};
      for(const p of pieces){
        const r=p.art,s=surface(r.w,r.h);if(!s)continue;
        s.c.translate(-r.x,-r.y);paintProp(s.c,p.id);propArt[p.id]=s.el;
      }
    }
  }
  function drawPerson(c,who,x,y,dir,frame,t){
    const sprites=host.PixelSprites;
    if(sprites && typeof sprites.drawCharacter==="function"){
      sprites.drawCharacter(c,who,Math.round(x)-8,Math.round(y)-23,1,frame,"summer",false,dir,
        {t,staticFrame:reduced});return;
    }
    const a=who==="dasha";
    const blink=t%4>.15;
    pattern(c,Math.round(x)-7,Math.round(y)-24,["....hhhhh....","...hhhhhhh...","..hhhhhhhhh..","..hsssssssh..",
      "..hsesssesh..","...sssssss...","....sssss....","...ccccccc...","..ccccccccc..",".sscccccccss.",
      ".sscccccccss.","...ccccccc...","...ppppppp...","...ppp.ppp...","...ppp.ppp...","...bbb.bbb..."],
      {h:a?"#795849":"#57463f",s:"#e4b28e",e:blink?"#604944":"#dba882",c:a?"#ab7271":"#748e87",p:"#636978",b:"#5a4841"},1);
  }
  function screenTV(c,t){
    px(c,159,67,29,18,"#789899");px(c,159,77,29,8,"#a3b2a1");
    for(let i=0;i<29;i++){const j=Math.round(4+Math.sin((i+4)*.26)*2);
      px(c,159+i,79+j-4,1,10-j,"#66877a");}
    const dx=Math.round(1.7*Math.sin(t*.7));
    px(c,163+dx,71,7,2,"#d4cda9");px(c,165+dx,70,3,1,"#d4cda9");px(c,181,70,3,3,"#d6bd82");
    px(c,160,82,27,2,"#738c81");px(c,194,88,2,1,Math.floor(t)%4===0?"#dbae73":"#a48f66");
  }
  function flames(c,t){
    if(!fire){px(c,261,108,5,1,"#ab6e52");px(c,277,109,3,1,"#865b48");return;}
    const v=Math.floor(t*5);
    for(const [x,h,s] of [[255,10,1],[259,17,3],[266,12,5],[270,20,7],[278,13,9],[283,8,2]]){
      const high=h+Math.round(2*Math.sin(v*.71+s));
      for(let j=0;j<high;j++){
        const w=Math.min(4,Math.floor(j/3)+1),xx=x+Math.round(Math.sin((v+s)*.6+j*.19)*(1-j/high)*2);
        px(c,xx-w,107-high+j,2*w,1,j<high*.32?"#d36f43":"#e7924d");
        if(j>high*.57)px(c,xx-w+1,107-high+j,Math.max(1,w),1,"#f7bd64");
      }
      px(c,x-1,104,3,3,"#ffe09a");
    }
    for(let i=0;i<3;i++){const q=((t*(7+i)+i*5)%17);
      px(c,261+i*9+Math.round(Math.sin(q/3+i)),94-q,1,1,q<9?"#dda368":"#d1a385");}
  }
  function glint(c,x,y,t){
    const b=reduced?0:Math.round(Math.sin(t*3));
    diamond(c,x,y+b,3,"#835c43");diamond(c,x,y+b-1,2,"#eab66e");px(c,x,y-2+b,1,1,"#ffe7a4");
  }
  function glow(c,t){
    if(!fire)return;const a=.034+.008*Math.sin(t*4.2);
    for(const [w,h] of [[70,35],[49,25],[27,14]])oval(c,272,135,w,h,"rgba(255,173,77,"+a.toFixed(3)+")",2);
  }
  function drawWorld(c,t){
    if(baked)c.drawImage(baked,0,0);else paintFloor(c);
    const s=sky();windowArt(c,146,23,s,t);windowArt(c,349,23,s,t);windowBeams(c,s);
    glow(c,t);
    if(staticShadow)c.drawImage(staticShadow,0,0);
    else for(const p of pieces)shadow(c,p.foot.x,end(p.foot)-1,p.foot.w,false);
    shadow(c,player.x,player.y,0,true);shadow(c,288,181,0,true);
    const records=pieces.map(p=>({p,y:end(p.foot)}));
    records.push({who:partner,x:288,y:181},{who:player.who,x:player.x,y:player.y,hero:true});records.sort((a,b)=>a.y-b.y);
    for(const obj of records){
      const p=obj.p;
      if(p){
        if(propArt&&propArt[p.id])c.drawImage(propArt[p.id],p.art.x,p.art.y);else paintProp(c,p.id);
        if(p.id==="tv")screenTV(c,t);
        else if(p.id==="hearth")flames(c,t);
        else if(p.id==="kitchen"&&!reduced)for(let i=0;i<3;i++){
          const yy=(t*8+i*4)%12;px(c,54+i*3+Math.round(Math.sin(yy/3+i)),63-yy,2,2,"rgba(244,221,182,.42)");}
      } else {
        const d=obj.hero?player.dir:Math.hypot(player.x-288,player.y-181)<49?direction(player.x-288,player.y-181):"down";
        drawPerson(c,obj.who,obj.x,obj.y,d,obj.hero&&player.moving?1+Math.floor(stepClock)%4:0,t+(obj.hero?0:.8));
      }
    }
    if(!modal){
      const near=nearestStation();
      if(near){
        const a=near.hit[0],x=Math.round(a.x+a.w/2);
        if(near.id==="door"){
          for(const d of [0,1,2])px(c,237+d,298+d,7-d*2,1,"#f2c78a");
        }else glint(c,x,Math.max(22,a.y-4),t);
      }
      if(route.length&&!pending){const k=route[route.length-1];
        for(const [dx,dy] of [[-4,0],[4,0],[0,-2],[0,2]])px(c,k.x+dx,k.y+dy,2,1,"#e7d29a");}
    }
    for(const p of particles){c.save();c.globalAlpha=Math.min(1,(1.3-p.t)*3);
      heart(c,Math.round(p.x+p.dx*p.t),Math.round(p.y-15*p.t));c.restore();}
  }
  // The host normally supplies a device-pixel backing store. If an old host only has
  // a small art buffer, fit the whole native-resolution image using nearest-neighbour.
  function view(vw,vh,c){
    if(savedView&&savedView.vw===vw&&savedView.vh===vh&&(!c||savedView.canvas===c.canvas))return savedView;
    const element=c&&c.canvas;
    const r=element&&typeof element.getBoundingClientRect==="function"?element.getBoundingClientRect():null;
    const fit=Math.min(vw/W,vh/H);
    const zoom=fit>=1?Math.floor(fit):fit;
    const cw=r&&r.width?r.width:vw,ch=r&&r.height?r.height:vh;
    const u=Math.min(vw/cw,vh/ch)*Math.min(1,cw/315,ch/240);
    const result={vw,vh,zoom,ox:Math.floor((vw-W*zoom)/2),oy:Math.floor((vh-H*zoom)/2),
      u,uw:vw/u,uh:vh/u,canvas:element};
    if(c)savedView=result;
    return result;
  }
  function text(c,str,x,y,size,color,align="left"){
    c.font=size+"px "+FONT;c.textAlign=align;c.textBaseline="top";c.fillStyle=color;
    c.fillText(String(str),Math.round(x),Math.round(y));
  }
  function width(c,str,size){c.font=size+"px "+FONT;return c.measureText?c.measureText(str).width:String(str).length*size*.57;}
  function wrap(c,str,w,size){
    const words=String(str||"").split(/\s+/),lines=[];let line="";
    for(const word of words){
      const sum=line?line+" "+word:word;
      if(line&&width(c,sum,size)>w){lines.push(line);line=word;}else line=sum;
    }
    if(line)lines.push(line);return lines;
  }
  function lines(c,str,x,y,w,font,step,col){
    wrap(c,str,w,font).forEach((a,i)=>text(c,a,x,y+i*step,font,col));
  }
  // Hit targets and rendering use the identical layout in logical viewport units, not world pixels.
  function panelLayout(v){
    if(!modal)return null;
    const id=modal.id,n=recipes.length;
    const w=Math.floor(Math.min(id==="bed"?420:500,v.uw-20));
    const maxH=id==="kitchen"?286:id==="table"?266:id==="tv"?242:176;
    const h=Math.floor(Math.min(maxH,v.uh-14)),x=Math.floor((v.uw-w)/2),y=Math.floor((v.uh-h)/2);
    const buttons=[],add=(action,r,label)=>buttons.push({action,r,label});
    add("close",rect(x+w-50,y+2,46,44),"");
    const inner=x+13,iw=w-26,base=y+h-55;
    const duo=(a,b)=>{const aW=Math.floor((iw-8)/2);
      add(a[0],rect(inner,base,aW,44),a[1]);add(b[0],rect(inner+aW+8,base,iw-aW-8,44),b[1]);};
    if(id==="kitchen"){
      for(let i=0;i<n;i++){
        const xx=inner+Math.floor(i*iw/n)+1,x2=inner+Math.floor((i+1)*iw/n)-1;
        add("recipe:"+i,rect(xx,y+48,x2-xx,44),String(i+1));
      }
      duo(["cook","Готовить"],["eat","Съесть"]);
    }else if(id==="table"){
      const rowY=base-50;if(offers().length>1){add("prev",rect(inner,rowY,44,44),"<");add("next",rect(x+w-57,rowY,44,44),">");}
      duo(["talk","Поговорить"],["gift","Поделиться"]);
    }else if(id==="bed")duo(["sleep","[E] Спать"],["closeBed","[Esc] Отмена"]);
    else add("closeTV",rect(inner,base,iw,44),"Выключить");
    return {x,y,w,h,buttons,inner,iw,base};
  }
  function uiIcon(c,i,x,y,s){
    const pal={d:"#543f3f",a:"#cc8a55",b:"#edb777",p:"#efd5a2",r:"#ae5757",g:"#678173",t:"#84a19a",w:"#f1debb",n:"#96734f"};
    const patterns=[
      ["......b.....","...b.b.b....","...ddddd....",".ddabaabdd..","daabppbaabd.","dbbppbbppbd.","ddaaabaaadd.","..ddddddd..."],
      ["...dddddd...","...appppa...","...dnnnnd...","..drrrrrrd..","..drpppprd..","..drpppprd..","..drrrrrrd..","...dddddd..."],
      ["............","....ppb.....","...pbbbp....","..pbbgbbp...","ddppbbbppddd",".dtttttttd..","..ddddddd...","............"],
      ["....b.b.....",".....b......","...bb.bb....","..aaaaaaa...","ddbdddbdbdd.",".dtttttttd..","..dtttttd...","...ddddd...."],
      ["..g.........","...g....pp..","....g.p.p...","..bgbbbbgb..","ddbpbbbbpdd.",".daaaaapad..","..daaaaad...","...ddddd...."]
    ];
    pattern(c,x,y,patterns[i%patterns.length],pal,s);
  }
  function button(c,b,primaryAction,secondaryAction){
    const r=b.r;
    if(b.action==="close"){
      const x=r.x+(r.w-18)/2,y=r.y+(r.h-18)/2;
      box(c,x,y,18,18,"#5c6055","#91927a","#343e3b");
      for(let i=0;i<7;i++){px(c,x+5+i,y+5+i,2,2,"#f1d8ae");px(c,x+11-i,y+5+i,2,2,"#f1d8ae");}
      return;
    }
    if(b.action.startsWith("recipe:")){
      const i=Number(b.action.slice(7)),selected=i===modal.index;
      box(c,r.x,r.y,r.w,r.h,selected?"#91a28a":"#d9bd92",selected?"#cbd4b2":"#f2d9ad",selected?"#617668":"#ac906e");
      uiIcon(c,i,Math.round(r.x+r.w/2)-11,r.y+13,2);
      text(c,b.label,r.x+5,r.y+4,10,selected?"#384c44":"#7c634d");
      if(selected)px(c,r.x+3,r.y+r.h-4,r.w-6,2,"#4c6b5b");
      return;
    }
    const focused=(modal.focus==="primary"&&b.action===primaryAction)||(modal.focus==="secondary"&&b.action===secondaryAction);
    const primary=b.action===primaryAction;
    const fill=primary?"#4f6c60":"#bb9169";
    box(c,r.x,r.y+1,r.w,r.h-2,fill,primary?"#a4b396":"#e4be8d",focused?"#3d4c42":"#876b55");
    if(focused)px(c,r.x+3,r.y+r.h-5,r.w-6,2,primary?"#99ae8c":"#e1ba86");
    let fs=16;if(width(c,b.label,fs)>r.w-10)fs=14;
    text(c,b.label,r.x+r.w/2,r.y+(r.h-fs)/2,fs,primary?"#fff1d2":"#352922","center");
  }
  const headerNames={kitchen:"Кухня",tv:"Местный эфир",table:"За столом",bed:"Время отдыхать"};
  function panel(c,v){
    const m=modal,l=panelLayout(v);if(!l)return;
    const {x,y,w,h,inner,iw,base}=l;
    px(c,0,0,v.uw,v.uh,"rgba(27,22,26,.64)");
    px(c,x+3,y+4,w,h,"rgba(27,19,24,.65)");
    box(c,x,y,w,h,"#e8cda4","#ffebc1","#5a4538");box(c,x+3,y+3,w-6,h-6,"#e8cda4","#edd6b1","#b99a72");
    px(c,x+4,y+4,w-8,39,"#42584e");px(c,x+4,y+40,w-8,2,"#c9ac79");
    diamond(c,x+17,y+22,4,"#e0ad71");diamond(c,x+17,y+22,2,"#797e62");
    text(c,headerNames[m.id],x+29,y+11,19,"#fff1c9");
    let pAction="closeTV",sAction="";
    if(m.id==="kitchen"){
      const r=recipes[m.index];pAction="cook";sAction="eat";
      text(c,r.name,inner+2,y+102,width(c,r.name,19)>iw-4?16:19,P.ink);
      const ing=Object.entries(r.ingredients),labels=ing.map(([id,n])=>(names[id]||id)+" "+inventory(id)+"/"+n);
      const own=ing.every(([id,n])=>inventory(id)>=n),small=w<355?13:14;
      lines(c,labels.join("  ·  "),inner+2,y+130,iw-4,small,17,own?"#405e48":"#814c40");
      const summary=noteLeft>0&&note?note:"Готовых порций: "+dishes(r.id);
      const summaryLines=wrap(c,summary,iw-4,small);
      const sy=Math.max(y+151,base-8-16*Math.min(2,summaryLines.length));
      summaryLines.slice(0,2).forEach((line,i)=>{if(sy+i*16+small<=base-1)text(c,line,inner+2,sy+i*16,small,"#594e41");});
    }else if(m.id==="table"){
      pAction="talk";sAction="gift";const gifts=offers(),choice=gifts[clamp(m.gift,0,gifts.length-1)];
      text(c,partner==="misha"?"Миша":"Даша",inner+1,y+51,17,"#815547");
      lines(c,m.utterance,inner+1,y+75,iw-2,15,19,P.ink);
      const rowY=base-50;
      box(c,inner,rowY,iw,44,"#dbbf96","#f1d9ac","#b39876");
      const sel=choice?choice.name:"Пока нечем угостить";
      text(c,sel,x+w/2,rowY+14,width(c,sel,15)>iw-(gifts.length>1?96:12)?13:15,"#514a3d","center");
    }else if(m.id==="tv"){
      const tw=state.tomorrowWeather;
      const forecast=tw==="rain"||tw==="rainy"?"Завтра дождь. Огород польётся сам!":
        tw==="sun"||tw==="sunny"||tw==="clear"?"Завтра солнечно. Не забудь полить грядки.":"Прогноз на завтра пока не передали.";
      text(c,"ЗАВТРА",inner+1,y+50,12,"#786148");
      const forecastLines=wrap(c,forecast,iw-2,16);
      forecastLines.forEach((s,i)=>text(c,s,inner+1,y+68+i*18,16,P.ink));
      const fateY=y+73+forecastLines.length*18;
      text(c,"СЛОВО ДНЯ",inner+1,fateY+3,12,"#61705a");
      lines(c,fortunes[(Math.max(1,count(state.day))-1)%fortunes.length],inner+1,fateY+20,iw-2,14,16,"#4d5144");
    }else if(m.id==="bed"){
      pAction="sleep";sAction="closeBed";
      text(c,"Лечь спать до утра?",inner+2,y+55,19,P.ink);
      text(c,"Начнётся новый день.",inner+2,y+85,14,"#725b48");
    }
    for(const b of l.buttons)button(c,b,pAction,sAction);
    if(Number.isFinite(m.cheer)&&!reduced&&elapsed-m.cheer<1.25){
      const a=elapsed-m.cheer,spot=l.buttons.find(b=>b.action===(m.id==="table"?"gift":"cook"));
      if(spot){const r=spot.r;for(let i=0;i<3;i++)heart(c,r.x+r.w-25+i*5+Math.round(a*(i-1)*3),r.y+6-i*2-Math.round(13*a));}
    }
  }
  function drawNotice(c,v){
    if(modal||noteLeft<=0||!note||typeof cb.onToast==="function")return;
    const widthMax=Math.min(v.uw-24,450),font=14,ls=wrap(c,note,widthMax-18,font),w=Math.ceil(Math.min(widthMax,Math.max(...ls.map(s=>width(c,s,font)))+18));
    const hh=ls.length*16+12,x=Math.floor((v.uw-w)/2),y=Math.max(4,v.uh-hh-9);
    box(c,x,y,w,hh,"#455b4f","#a6ac84","#354239");ls.forEach((line,i)=>text(c,line,v.uw/2,y+6+i*16,font,"#fae2b9","center"));
  }
  function render(ctx,vw,vh,t){
    if(!active||!ctx||!Number.isFinite(vw)||!Number.isFinite(vh)||vw<=0||vh<=0)return;
    ensureArt();const v=view(vw,vh,ctx);
    const time=reduced?1:(Number.isFinite(t)?t:elapsed);
    ctx.save();ctx.imageSmoothingEnabled=false;px(ctx,0,0,vw,vh,"#1a1216");
    if(worldBuffer||(worldBuffer=surface(W,H))){
      drawWorld(worldBuffer.c,time);
      ctx.drawImage(worldBuffer.el,v.ox,v.oy,Math.round(W*v.zoom),Math.round(H*v.zoom));
    }else{
      ctx.save();ctx.translate(v.ox,v.oy);ctx.scale(v.zoom,v.zoom);drawWorld(ctx,time);ctx.restore();
    }
    if(modal||noteLeft>0){ctx.save();ctx.scale(v.u,v.u);if(modal)panel(ctx,v);else drawNotice(ctx,v);ctx.restore();}
    ctx.restore();
  }
  function handlePointerDown(x,y,vw,vh){
    if(!active||![x,y,vw,vh].every(Number.isFinite)||vw<=0||vh<=0)return false;
    // Some hosts give CSS coordinates here but backing pixels to render; normalise once.
    const v=savedView||view(vw,vh);
    const sx=x*v.vw/vw,sy=y*v.vh/vh;
    if(modal){
      const b=panelLayout(v).buttons.find(b=>inside(at(sx/v.u,sy/v.u),b.r));
      if(b)act(b.action==="closeTV"||b.action==="closeBed"?"close":b.action);
      return true;
    }
    return worldClick(at((sx-v.ox)/v.zoom,(sy-v.oy)/v.zoom));
  }

  host.FarmInterior=Object.freeze({enter,exit,isActive:()=>active,update,render,handlePointerDown,getPrompt,
    isModalOpen:()=>Boolean(active&&modal),keyDown});
})(typeof window!=="undefined"?window:globalThis);
