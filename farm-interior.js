/* Two walkable farm rooms. Tiles are 16 native pixels; actor coordinates are soles. */
(function (host) {
  "use strict";
  const T = 16, FONT = '"MinecraftPixel"', WALK = 61, REACH = 14, FADE = .32;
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


  // Furniture is placed by tile. Art can rise above its compact footprint; the
  // same footprints drive depth, tap routing, manual collisions, and prompts.
  function prop(id,tx,ty,w,h,foot) {
    const x=tx*T,y=ty*T,[fx,fy,fw,fh]=foot;
    return {id,art:rect(x,y,w,h),foot:rect(x+fx,y+fy,fw,fh)};
  }
  const guest=at(184,116), guestFoot=rect(180,113,8,4);
  const housePieces=[
    prop("kitchen",1,2,64,34,[1,20,61,13]), prop("tv",5,2,32,33,[2,23,28,9]),
    prop("hearth",8,0,32,67,[0,49,32,16]), prop("bed",14,2,48,61,[2,17,44,43]),
    prop("sofa",1,6,44,28,[2,13,39,14]), prop("table",12,6,32,27,[1,11,30,15]),
    prop("chairBack",13,5,14,20,[1,12,12,7]), prop("chairSide",14,7,14,20,[1,12,12,7]),
    prop("plant",2,9,16,24,[3,15,10,8]), prop("chest",15,9,30,19,[8,7,14,11])
  ];
  const barnPieces=[
    prop("railBack",1,3,80,20,[0,12,78,6]), prop("cow",2,3,45,34,[6,21,27,11]),
    prop("pail",5,4,13,16,[2,10,9,5]), prop("railFront",1,5,40,16,[0,10,40,5]),
    prop("bench",11,2,48,37,[1,23,46,13]), prop("hay",1,7,48,31,[1,15,46,15]),
    prop("crates",12,7,45,31,[1,15,43,15])
  ];
  const rooms={
    house:{cols:18,rows:12,pieces:housePieces,rug:rect(96,101,64,48),windows:[165,193],doorW:2*T},
    barn:{cols:16,rows:11,pieces:barnPieces,dirt:rect(T,56,48,48),windows:[64,144],doorW:4*T}
  };
  function stationsFor(id,room) {
    const d=Object.fromEntries(room.pieces.map(p=>[p.id,p]));
    const station=(id,text,hits,reaches,spots,x,y)=>({id,text,hit:hits,reach:reaches,spots:spots.map(([x,y])=>at(x,y)),pin:at(x,y)});
    const item=(id,text,spots,x,y)=>station(id,text,[d[id].art],[d[id].foot],spots,x,y);
    const list=id==="house"?[
      item("kitchen","Готовить",[[42,71],[70,72]],43,34),
      item("tv","Смотреть телевизор",[[96,71],[115,61]],96,35),
      item("hearth","Зажечь камин",[[143,72],[120,63],[168,61]],144,36),
      item("bed","Лечь спать",[[247,99],[218,76],[274,78]],248,34),
      station("table","Поговорить", [rect(174,89,20,30),d.table.art],
        [guestFoot],[[182,124],[172,115],[183,104]],184,90)
    ]:[
      station("cow","Позаботиться о корове",[d.cow.art,d.pail.art],[d.cow.foot,d.pail.foot],
        [[64,87],[76,83],[96,77]],53,53),
      item("bench","Осмотреть верстак",[[199,75],[169,65],[227,69]],199,36),
      item("hay","Проверить сено",[[43,149],[71,129],[49,121]],39,113)
    ];
    const w=room.cols*T,h=room.rows*T,cx=w/2,dw=room.doorW;
    list.push(station("door","Выйти во двор",[rect(cx-dw/2-3,h-23,dw+6,23)],
      [rect(cx-dw/2,h-12,dw,10)],[[cx,h-17]],cx,h-23));
    return list;
  }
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

  let active=false,state={},cb={},roomId="house",room=rooms.house,W=room.cols*T,H=room.rows*T;
  let pieces=[],stations=[],by={},solids=[],nav=null,player=null,partner=null,guestPresent=false;
  let recipes=defaults,modal=null,fire=true,reduced=false,fade=null,elapsed=0,stride=0,stepDistance=0;
  let route=[],pending=null,particles=[],lastClick=null,capture=null,savedView=null,worldBuffer=null,baked=null,promptHit=null;
  let lineIndex=0,note="",noteLeft=0,mutedInputUntil=0,heldI=false,heldC=false;
  const hearthMemory=new WeakMap();
  const atlasURL={house:"media/sprites/farm-house-interior.png",barn:"media/sprites/farm-barn-interior.png"};
  const atlases=Object.create(null);
  const atlasState=Object.create(null);
  let scene=null,faceBuffer=null,actorBuffer=null;
  function roomAtlas(id=roomId){
    if(!atlases[id] && typeof host.Image==="function"){
      const im=new host.Image(); atlases[id]=im; atlasState[id]="loading";
      const finish=()=>{
        if(atlases[id]!==im)return;
        atlasState[id]=im.naturalWidth>0?"ready":"error";
        if(active&&roomId===id)baked=null;
      };
      im.onload=()=>{
        if(typeof im.decode==="function")im.decode().then(finish,finish);
        else finish();
      };
      im.onerror=()=>{if(atlases[id]===im){atlasState[id]="error";if(active&&roomId===id)baked=null;}};
      im.src=atlasURL[id];
    }
    const im=atlases[id];
    if(im?.complete&&im.naturalWidth>0){atlasState[id]="ready";return im;}
    return null;
  }
  function preload(id){
    if(id){if(atlasURL[id])roomAtlas(id);return;}
    for(const key of Object.keys(atlasURL))roomAtlas(key);
  }
  function isAtlasReady(id=roomId){
    roomAtlas(id);
    return atlasState[id]==="ready"||atlasState[id]==="error";
  }
  preload();
  function slice(c,sx,sy,w,h,x,y){
    const im=roomAtlas();if(!im)return false;
    c.drawImage(im,sx,sy,w,h,Math.round(x),Math.round(y),w,h);return true;
  }
  const ease=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
  function wantsGuest(){
    if(roomId!=="house")return false;
    if("partnerInHouse" in state)return state.partnerInHouse===true;
    if(state.partnerLocation==="house"||state.partnerLocation==="yard")return state.partnerLocation==="house";
    return (typeof cb.partnerInHouse==="function"?cb.partnerInHouse():cb.partnerInHouse)===true;
  }
  function syncGuest(){
    const want=wantsGuest();
    if(want===guestPresent)return;
    if(want&&actorTouches(player.x,player.y,guestFoot))return;
    guestPresent=want;nav=null;
    if(!want){if(modal?.id==="table")closePanel();if(pending==="table")stop();}
  }
  function actorTouches(x,y,r){return x+4>r.x&&x-4<r.x+r.w&&y+1>r.y&&y-3<end(r);}
  function canStand(x,y){
    if(x<10||x>W-10||y<50||y>H-7)return false;
    if(y>H-16&&(x<W/2-room.doorW/2+5||x>W/2+room.doorW/2-5))return false;
    return !solids.some(r=>actorTouches(x,y,r))&&!(guestPresent&&actorTouches(x,y,guestFoot));
  }
  function clearLine(a,b) {
    const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
    for (let i=1;i<=n;i++) if (!canStand(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n)) return false;
    return true;
  }
  function mesh() {
    if (nav) return nav;
    const cols=Math.ceil((W-19)/4),rows=Math.ceil((H-55)/4),pts=new Array(cols*rows),edges=new Array(cols*rows);
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const x=10+i*4,y=50+j*4,k=j*cols+i;
      if(canStand(x,y)) pts[k]=at(x,y);
    }
    pts.forEach((p,k)=>{
      const edgesHere=[];
      for(const d of [-cols,-1,1,cols]){
        const q=pts[k+d];
        if(q && Math.abs(q.x-p.x)<=4 && clearLine(p,q)) edgesHere.push(k+d);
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
    if(!active||!player||fade||scene)return null;
    let best=null,dd=REACH;
    for(const s of stations){
      if(s.id==="table"&&!guestPresent)continue;
      const n=nearby(s);if(n<dd){best=s;dd=n;}
    }
    return best;
  }
  function label(s){
    if(s.id==="hearth")return fire?"Погасить камин":"Зажечь камин";
    if(s.id==="cow")return state.daily?.milk===state.day&&state.day!=null?"Погладить корову":"Подоить или погладить";
    return s.text;
  }
  function getPrompt(){
    if(modal)return null;const s=nearestStation();
    return s?{text:label(s),key:"E",available:true}:null;
  }
  function arrived(){
    const id=pending;stop();
    if(id&&active&&!modal&&!fade&&nearby(by[id])<REACH)interact(id);
  }
  function direction(dx,dy){
    const ang=Math.round(Math.atan2(dy,dx)/(Math.PI/4));
    return ["right","down_right","down","down_left","left","up_left","up","up_right"][(ang+8)%8];
  }

  function footSurface(x,y){
    if(roomId==="house")return inside(at(x,y),room.rug)||inside(at(x,y),rect(W/2-16,H-29,32,13))?"carpet":"wood";
    return inside(at(x,y),room.dirt)?"dirt":"wood";
  }
  function move(dx,dy){
    if(dx===0&&dy===0)return false;
    const x0=player.x,y0=player.y;player.dir=direction(dx,dy);
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/2));
    for(let i=0;i<n;i++){
      if(canStand(player.x+dx/n,player.y))player.x+=dx/n;
      if(canStand(player.x,player.y+dy/n))player.y+=dy/n;
    }
    const moved=Math.hypot(player.x-x0,player.y-y0);player.moving=moved>.01;
    if(moved>0){stride+=moved/9;stepDistance+=moved;
      if(stepDistance>=18){stepDistance%=18;(cb.playStep||host.__mdPlayStep)?.(footSurface(player.x,player.y));}}
    if(dy>0&&y0<H-9&&player.y>=H-9){requestExit();return false;}
    return moved>.001;
  }
  function worldClick(p){
    if(!active||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
    if(modal||fade||scene)return true;
    const s=stations.slice().reverse().find(s=>(s.id!=="table"||guestPresent)&&s.hit.some(r=>inside(p,r)));
    if(s){if(nearby(s)<REACH)interact(s.id);else walkTo(s.spots,s.id);return true;}
    if(p.x<5||p.x>W-5||p.y<45||p.y>H-3)return false;
    walkTo([at(clamp(p.x,10,W-10),clamp(p.y,50,H-7))]);return true;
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

  function sound(key,vol,who){(cb.playSfx||host.__mdPlaySfx)?.(key,vol,who);}
  function toast(msg){
    if(!msg)return; note=String(msg);noteLeft=2.7;
    if(typeof cb.onToast==="function")cb.onToast(note);
  }

  function burst(x,y,steam=false){
    if(reduced)return;
    for(let i=0;i<4;i++)particles.push({x:x-4+i*3,y:y-(i%2)*2,t:0,dx:(i-1.5)*2,steam:steam&&i%2===0});
  }
  function transaction(key,id,fallback){
    const fn=cb[key];if(typeof fn!=="function"){toast("Сейчас недоступно.");return false;}
    const r=fn(id),ok=r===undefined||r===true||r?.ok===true;
    toast(r?.message||(ok?fallback:"Пока не получается."));return ok;
  }
  function requestExit(){
    if(!active)return false;
    if(fade?.kind==="out")return true;
    scene=null;modal=null;stop();promptHit=null;player.moving=false;
    fade={kind:"out",t:0};sound("room_door_open",.16);return true;
  }
  function closePanel(){modal=null;stop();promptHit=null;}
  function interact(id){
    if(!active||modal||scene||fade||!by[id]||(id==="table"&&!guestPresent))return;
    stop();promptHit=null;
    if(id==="door"){requestExit();return;}
    const r=by[id].reach[0];player.dir=direction(r.x+r.w/2-player.x,r.y+r.h/2-player.y);
    if(id==="hearth"){
      beginScene("hearth");return;
    }
    if(id==="hay"){
      burst(39,112);toast("Сено сухое. В ладони остался запах тёплого луга.");sound("paper",.10);return;
    }
    modal={id,index:0,gift:0,focus:"primary",utterance:""};
    if(id==="table"){modal.utterance=talk[lineIndex++%talk.length];sound("type_click",undefined,partner);return;}
    sound("ui_confirm",.11);
  }
  function act(action){
    if(!modal||!active||fade)return;
    const m=modal;
    if(action==="close"){closePanel();return;}
    if(action==="pet"||action==="milk"){
      if(m.id!=="cow")return;
      if(action==="milk" && state.day!=null && state.daily?.milk===state.day){
        toast("Молоко уже собрано. Приходи завтра.");closePanel();return;
      }
      beginScene(action);return;
    }
    if(action.startsWith("recipe:")){m.index=clamp(Number(action.slice(7))||0,0,recipes.length-1);m.focus="primary";return;}
    if(action==="prev"||action==="next"){
      const dir=action==="next"?1:-1,n=m.id==="table"?offers().length:recipes.length;
      const k=m.id==="table"?"gift":"index";if(n)m[k]=(m[k]+dir+n)%n;return;
    }
    if(action==="talk"){m.utterance=talk[lineIndex++%talk.length];sound("type_click",undefined,partner);return;}
    if(action==="gift"&&m.id==="table"&&guestPresent){
      const gifts=offers(),item=gifts[clamp(m.gift,0,gifts.length-1)];
      if(!item){toast("Можно поделиться готовым блюдом или урожаем.");return;}
      if(transaction("onGiftPartner",item.id,"Спасибо, давай разделим на двоих!")){
        m.utterance="Спасибо. С тобой вкуснее!";m.gift=0;m.cheer=elapsed;burst(guest.x,guest.y-25);sound("ui_pickup");
      }return;
    }
    if(action==="sleep"){const fn=cb.onSleep;if(typeof fn!=="function"){toast("Сейчас недоступно.");return;}
      beginScene("sleep");return;}
    if(action==="shop"&&m.id==="bench"){
      const open=cb.onOpenUpgrades||host.FarmHUD?.openShop;
      if(typeof open==="function"){closePanel();open();}return;
    }
    const recipe=recipes[m.index];if(!recipe)return;
    if(action==="cook"&&m.id==="kitchen"){
      if(typeof cb.onCook!=="function")toast("Сейчас недоступно.");
      else if(Object.entries(recipe.ingredients).some(([k,n])=>inventory(k)<n))toast("Не хватает ингредиентов");
      else beginScene("cook",m.index);
    }
    if(action==="eat" && transaction("onEat",recipe.id,"Приятного аппетита!"))sound("ui_pickup");
  }

  // Route to a legal foot position first. The sleeper's slide onto the mattress is
  // a render offset only: collision, save data and exit all retain the safe bedside tile.
  const choreography={
    sleep:{spots:[[220,65],[276,65]],dir:"down",beat:1.75,end:3.18},
    cook:{spots:[[62,69]],dir:"up",beat:1.32,end:2.16},
    hearth:{spots:[[147,69]],dir:"up",beat:.48,end:1.02},
    pet:{spots:[[76,77]],dir:"left",beat:.84,end:1.6},
    milk:{spots:[[60,86]],dir:"left",beat:1.18,end:1.9}
  };
  function beginScene(kind,index=0,origin="canvas"){
    if(scene)return;const def=choreography[kind],spots=def.spots.map(([x,y])=>at(x,y)).filter(p=>canStand(p.x,p.y));
    if(!spots.length){toast("Здесь пока не пройти.");return;}
    closePanel();scene={kind,index,origin,spots,t:0,walk:true,applied:false,success:false};
    walkTo(spots,null);
  }
  function endScene(){
    scene=null;stop();promptHit=null;if(player)player.moving=false;
    mutedInputUntil=Date.now()+100;
  }
  function advanceScene(dt){
    const s=scene,def=choreography[s.kind];
    if(s.walk){
      followRoute(dt);
      if(!active||!scene||route.length)return;
      if(!s.spots.some(p=>Math.hypot(p.x-player.x,p.y-player.y)<1.1)){endScene();toast("Не получается подойти.");return;}
      s.walk=false;s.t=0;s.side=player.x>248?1:-1;player.dir=def.dir;player.moving=false;return;
    }
    s.t+=dt*(reduced?2.45:1);
    // Latch BEFORE invoking callbacks. A paused host frame, held key, room teardown
    // or duplicate touch must never consume twice, grant extra milk or skip two days.
    if(!s.applied && s.t>=def.beat){
      s.applied=true;
      switch(s.kind){
        case "sleep":{
          const r=cb.onSleep?.();s.success=r!==false&&r?.ok!==false;
          if(!s.success&&r?.message)toast(r.message);break;
        }
        case "cook":{
          s.success=transaction("onCook",recipes[s.index].id,"Блюдо готово!");
          if(s.success)sound(host.SFX_CATALOG?.farm_sizzle?"farm_sizzle":"clink",.17);break;
        }
        case "hearth":
          fire=!fire;hearthMemory.set(state,fire);s.success=true;
          toast(fire?"В камине затрещали дрова.":"В камине остались тёплые угли.");sound("ui_confirm",.10);break;
        default:{
          const f=cb.onBarnAction;
          if(typeof f==="function"){
            const r=f(s.kind);s.success=r!==false&&r?.ok!==false;if(r?.message)toast(r.message);
          }else{toast("Сейчас недоступно.");s.success=false;}
        }
      }
      if(scene!==s)return;
      if(!s.success){endScene();return;}
    }
    if(s.t>=def.end){
      const reopen=s.kind==="cook";endScene();
      if(reopen){
        if(s.origin==="basket"&&host.FarmHUD?.showBasket)host.FarmHUD.showBasket("recipes");
        else if(s.origin==="kitchen"&&host.FarmHUD?.showKitchen)host.FarmHUD.showKitchen();
        else modal={id:"kitchen",index:s.index,gift:0,focus:"primary",utterance:""};
      }
    }
  }

  function primary(){
    if(!modal)return;const m=modal,second=m.focus==="secondary";
    if(m.id==="kitchen")act(second?"eat":"cook");
    else if(m.id==="table")act(second?"gift":"talk");
    else if(m.id==="cow")act(second?"milk":"pet");
    else if(m.id==="bed")act(second?"close":"sleep");
    else if(m.id==="bench")act(!second&&(cb.onOpenUpgrades||host.FarmHUD?.openShop)?"shop":"close");
    else act("close");
  }
  function keyDown(input){
    if(typeof host.FarmHUD?.isModalOpen === "function" && host.FarmHUD.isModalOpen())return false;
    if(!active)return false;
    const raw=typeof input==="string"?input:(input&&(input.code||input.key))||"";
    const k=raw.toLowerCase();
    if(scene){
      if(!/^(?:key[ewasdq]|[ewasдцфы]|enter|space| |tab|esc(?:ape)?|arrow(left|right|up|down))$/.test(k))return false;
      if((k==="esc"||k==="escape")&&!scene.applied&&!input?.repeat)endScene();return true;
    }
    if(!modal){
      if(k!=="escape"&&k!=="esc")return false;
      if(!(typeof input==="object"&&input.repeat))requestExit();
      return true;
    }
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

  // The host HUD has its own accessible recipe book and sleep confirmation.
  // Route only their confirmed house actions through the same single transaction;
  // the yard, unconfirmed dialogs and every other HUD command retain their owner.
  function hudAction(event){
    if(!active||roomId!=="house")return;
    const b=event.target?.closest?.("button[data-fh]");
    if(!b||b.disabled)return;
    const verb=b.dataset.fh;if(verb!=="cook"&&verb!=="confirm-sleep")return;
    const dialog=b.closest("#dacha-hud dialog[open]"),close=dialog?.querySelector('button[data-fh="close"]');
    if(!close)return;
    const index=verb==="cook"?recipes.findIndex(r=>r.id===b.dataset.value):0;
    if(index<0||typeof cb[verb==="cook"?"onCook":"onSleep"]!=="function")return;
    event.preventDefault();event.stopImmediatePropagation();
    const origin=dialog.dataset.mode;close.click();
    if(!scene&&!fade)beginScene(verb==="cook"?"cook":"sleep",index,origin);
  }
  function enterRoom(id,farmState,callbacks){
    if(!Object.prototype.hasOwnProperty.call(rooms,id))return false;
    exit();roomId=id;room=rooms[id];W=room.cols*T;H=room.rows*T;
    state=farmState&&typeof farmState==="object"?farmState:{};
    cb=callbacks&&typeof callbacks==="object"?callbacks:{};
    const supplied=Array.isArray(cb.recipes)?cb.recipes:state.recipes;
    const list=Array.isArray(supplied)?supplied.filter(r=>r&&typeof r.id==="string"&&typeof r.name==="string"&&r.ingredients&&typeof r.ingredients==="object").slice(0,5):[];
    recipes=list.length===5?list:defaults;
    player={who:state.hero==="misha"?"misha":"dasha",x:W/2,y:H-30,dir:"up",moving:false};
    partner=player.who==="dasha"?"misha":"dasha";guestPresent=false;
    pieces=room.pieces;solids=pieces.map(p=>p.foot);stations=stationsFor(id,room);by=Object.fromEntries(stations.map(s=>[s.id,s]));
    active=true;roomAtlas(id);elapsed=0;stride=0;stepDistance=4;lineIndex=0;
    syncGuest();fire=hearthMemory.has(state)?hearthMemory.get(state):true;
    reduced=Boolean(host.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    fade={kind:"in",t:0};if(cb.entryDoorSoundPlayed!==true)sound("room_door_open",.16);
    if(typeof host.addEventListener==="function"){
      capture=e=>{if(keyDown(e)){e.preventDefault();e.stopImmediatePropagation();}};
      host.addEventListener("keydown",capture,true);
      host.document?.addEventListener?.("click",hudAction,true);
    }
    return true;
  }
  function enter(farmState,callbacks){return enterRoom("house",farmState,callbacks);}
  function exit(){
    if(capture&&typeof host.removeEventListener==="function")host.removeEventListener("keydown",capture,true);
    host.document?.removeEventListener?.("click",hudAction,true);
    active=false;capture=null;scene=null;player=null;partner=null;guestPresent=false;modal=null;state={};cb={};
    route=[];pending=null;particles=[];lastClick=null;nav=null;fade=null;promptHit=null;
    note="";noteLeft=0;mutedInputUntil=0;heldI=false;heldC=false;savedView=null;baked=null;worldBuffer=null;
  }
  function update(dt,input){
    if(!active)return;input=input||{};syncGuest();
    const delta=clamp(Number.isFinite(dt)?(dt>2?dt/1000:dt):0,0,.12);
    elapsed+=delta;noteLeft=Math.max(0,noteLeft-delta);
    if(fade){
      heldI=!!input.interactPressed;heldC=!!input.cancelPressed;
      fade.t+=delta;
      if(fade.t>=FADE){
        const leaving=fade.kind==="out";fade=null;
        if(leaving){const fn=cb.onExit;exit();fn?.();} 
      }return;
    }
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.t+=delta;if(p.t>1.3)particles.splice(i,1);}
    const iEdge=!!input.interactPressed&&!heldI,cEdge=!!input.cancelPressed&&!heldC;
    heldI=!!input.interactPressed;heldC=!!input.cancelPressed;player.moving=false;
    if(scene){advanceScene(delta);return;}
    const accept=Date.now()>=mutedInputUntil;
    if(modal){if(accept&&cEdge)act("close");else if(accept&&iEdge)primary();return;}
    if(accept&&cEdge){requestExit();return;}
    if(accept&&iEdge){const s=nearestStation();if(s)interact(s.id);return;}
    if(input.clickWorld&&input.clickWorld!==lastClick){lastClick=input.clickWorld;worldClick(input.clickWorld);}
    else if(!input.clickWorld)lastClick=null;
    if(!active||modal||fade)return;
    const rawX=Number(input.dx)||0,rawY=Number(input.dy)||0,mag=Math.hypot(rawX,rawY);
    if(mag>0.09){stop();const f=WALK*delta/Math.max(1,mag);
      if(delta>0)move(rawX*f,rawY*f);return;}
    followRoute(delta);
  }
  function followRoute(delta){
    let budget=WALK*delta;
    while(active&&route.length&&budget>0.001){
      const p=route[0],dx=p.x-player.x,dy=p.y-player.y,len=Math.hypot(dx,dy);
      if(len<0.08){route.shift();continue;}
      const n=Math.min(len,budget), moved=move(dx*n/len,dy*n/len);
      if(!active||fade)return;
      if(!moved){stop();return;} budget-=n;
      if(Math.hypot(p.x-player.x,p.y-player.y)<0.12)route.shift();
    }
    if(active&&!route.length&&pending)arrived();
  }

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

  function surface(w,h){
    let el=null;
    if(host.document&&typeof host.document.createElement==="function")el=host.document.createElement("canvas");
    else if(typeof OffscreenCanvas!=="undefined")el=new OffscreenCanvas(w,h);
    if(!el)return null;el.width=w;el.height=h;const c=el.getContext("2d");if(!c)return null;
    c.imageSmoothingEnabled=false;return {el,c};
  }

  // Everything below paints at 1:1 into the room's native tile buffer.
  const ink="#50382e", dark="#795039", oak="#af794a", gold="#d7a464", light="#f0cd90";
  function beam(c,x,y,w,h,vertical=false){
    box(c,x,y,w,h,"#9f6b42","#d39b62","#533b30");
    if(vertical){px(c,x+2,y+2,1,h-4,"#bf8751");px(c,x+w-2,y+1,1,h-2,"#80563b");}
    else {px(c,x+2,y+2,w-4,1,"#be8555");px(c,x+1,y+h-2,w-2,1,"#7e533a");}
  }
  function floorTile(c,x,y,tx,ty,barn){
    const tones=barn?["#ac7a4d","#b58353","#b98a59","#af7e50"]:["#d2a06a","#cc9762","#d7a670","#cf9c64"];
    for(let k=0;k<2;k++){
      const row=ty*2+k,yy=y+k*8,idx=Math.floor((tx+(row%3))/3);
      const n=(idx*13+row*7)%4;px(c,x,yy,T,8,tones[n]);
      px(c,x,yy,T,1,barn?"#c49561":"#e6b781");px(c,x,yy+7,T,1,barn?"#8e6242":"#ab794f");
      if((tx+row)%3===0){px(c,x,yy+1,1,6,barn?"#805a3e":"#ac7a50");px(c,x+1,yy+2,1,1,"#b2865d");}
      const h=tx*7+row*13;
      if(h%3===0){let a=2+h%7;px(c,x+a,yy+3,4+h%3,1,barn?"#a4744a":"#bd8b59");px(c,x+a+3,yy+4,3,1,barn?"#bf9060":"#dda974");}
      if(h%17===1){px(c,x+8,yy+4,4,1,barn?"#8d6447":"#ad7e54");px(c,x+9,yy+5,2,1,barn?"#c39863":"#e3b27a");}
    }
  }
  function wallTile(c,x,tx,barn){
    if(barn){
      for(let k=0;k<2;k++){
        px(c,x+k*8,6,8,40,k?"#996f4d":"#a77a54");
        px(c,x+k*8,6,1,40,"#79573f");px(c,x+k*8+1,9,1,34,"#bd9067");
        if((tx+k)%3===0)px(c,x+k*8+5,16,1,13,"#8e674a");
      }
    }else{
      px(c,x,7,T,25,(tx%4===0)?"#e0c59a":"#e5cba4");
      if(tx%3===0){px(c,x+8,19,3,1,"#d7b98d");px(c,x+10,18,2,1,"#ebd3af");}
      px(c,x,31,T,15,"#af8059");
      box(c,x+1,33,14,11,"#be9063","#d4aa79","#966d4d");
      px(c,x+5,36,1,5,"#b58760");
    }
  }
  function rug(c,r){
    const {x,y,w,h}=r;
    for(let i=2;i<w;i+=3){px(c,x+i,y-2,1,2,"#e1ba7c");px(c,x+i,y+h,1,2,"#e1ba7c");}
    box(c,x,y,w,h,"#b06055","#f0b77a","#713f40");px(c,x+2,y+2,w-4,h-4,"#d39b64");
    px(c,x+3,y+3,w-6,h-6,"#86484a");px(c,x+6,y+6,w-12,h-12,"#ad5d54");
    for(let i=6;i<w-4;i+=5){px(c,x+i,y+4,2,1,"#edbe7c");px(c,x+i,y+h-5,2,1,"#edbe7c");}
    for(let j=7;j<h-4;j+=5){px(c,x+4,y+j,1,2,"#edbe7c");px(c,x+w-5,y+j,1,2,"#edbe7c");}
    for(let i=0;i<3;i++){const xx=x+20+i*28,yy=y+32,r=i===1?10:7;
      diamond(c,xx,yy,r,"#884749");diamond(c,xx,yy,r-1,"#d49a67");diamond(c,xx,yy,r-3,"#a1514f");
      diamond(c,xx,yy,2,"#edbf80");
      for(const d of [-1,1]){px(c,xx,yy+d*(r+3),1,2,"#e4b481");px(c,xx+d*(r+3),yy,2,1,"#e4b481");}
    }
    for(const xx of [x+14,x+w-15])for(const yy of [y+13,y+h-14]){
      px(c,xx-2,yy,5,1,"#c98962");px(c,xx,yy-2,1,5,"#c98962");
    }
  }
  function keepsakes(c){
    // The 2026 keepsakes use the younger story portraits, not the elderly room sprites.
    for(const [x,who,coat,hair] of [[103,"misha","#829a89","#6d5345"],[116,"dasha","#bf8280","#8f6c4a"]]){
      box(c,x,14,12,15,"#d2b185",light,ink);px(c,x+2,16,8,9,"#8ea7a1");
      const portrait=typeof host.PixelSprites?.drawPortrait16==="function"?surface(24,24):null;
      if(portrait){
        host.PixelSprites.drawPortrait16(portrait.c,{who,season:"summer"},1);
        c.drawImage(portrait.el,0,0,24,24,x+2,16,8,8);
      }else{
        px(c,x+4,18,4,3,hair);px(c,x+5,20,3,3,"#ecc19a");px(c,x+2,23,8,2,coat);
      }
      px(c,x+2,25,8,2,"#ead1a0");
    }
    const digits=["111001111100111","111101101101111","111001111100111","111100111101111"];
    box(c,105,30,22,8,"#cfa36d",light,dark);
    digits.forEach((g,i)=>{for(let k=0;k<15;k++)if(g[k]==="1")px(c,108+i*4+k%3,31+Math.floor(k/3),1,1,"#6b4f36");});
  }
  function shelf(c){
    beam(c,17,26,49,4);for(const x of [21,59])px(c,x,30,2,3,dark);
    for(const [x,h,col] of [[21,7,"#ac6e59"],[29,9,"#829474"],[38,6,"#bb835a"]]){
      box(c,x,26-h,6,h,col,"#d9b688",ink);px(c,x+1,25-h,4,2,dark);px(c,x+1,22,4,2,"#ead3ae");
    }
    for(let i=0;i<3;i++){px(c,49,20+2*i,13,2,"#8d978f");px(c,50,20+2*i,11,1,"#f1dcc0");}
  }
  function ground(c){
    const barn=roomId==="barn",dw=room.doorW,dc=W/2;
    px(c,0,0,W,H,"#251e22");
    if(slice(c,0,0,W,H,0,0)){if(!barn){c.save();c.translate(120,-3);keepsakes(c);c.restore();}return;}
    for(let ty=3;ty<room.rows;ty++)for(let tx=0;tx<room.cols;tx++)floorTile(c,tx*T,ty*T,tx,ty,barn);
    for(let tx=0;tx<room.cols;tx++)wallTile(c,tx*T,tx,barn);
    beam(c,1,1,W-2,7);beam(c,2,44,W-4,5);
    for(const x of barn?[2,97,153,W-7]:[2,73,170,W-7])beam(c,x,6,5,39,true);
    if(barn){
      for(const [x,dx] of [[6,1],[96,-1],[157,1],[W-7,-1]])for(let i=0;i<16;i++){
        px(c,x+dx*i,24-i,2,4,"#66503c");px(c,x+dx*i,24-i,2,1,"#bd925d");}
      const r=room.dirt;
      for(let y=r.y;y<r.y+r.h;y+=T)for(let x=r.x;x<r.x+r.w;x+=T){
        px(c,x,y,T,T,"#b48c59");
        for(let k=0;k<5;k++){const a=(x/T*5+y/T*3+k*7)%14,b=(x/T*3+y/T*5+k*11)%14;
          px(c,x+a,y+b,2,1,k%2?"#bea069":"#a17a50");if(k===2)px(c,x+a+1,y+b-1,2,1,"#cfad70");}
      }
    }else{rug(c,room.rug);shelf(c);keepsakes(c);}
    beam(c,1,46,5,H-48,true);beam(c,W-6,46,5,H-48,true);
    beam(c,1,H-11,dc-dw/2-1,10);beam(c,dc+dw/2,H-11,dc-dw/2-1,10);
    if(!barn){
      const x=dc-16,y=H-29;
      for(let i=1;i<32;i+=3)px(c,x+i,y-1,1,14,"#d6b989");
      box(c,x,y,32,12,"#8d9878","#d2c292","#6a664d");
      for(let i=5;i<30;i+=5)px(c,x+i,y+3,1,6,"#a7af8b");
    }
    px(c,dc-dw/2,H-10,dw,7,barn?"#896f53":"#8c745a");px(c,dc-dw/2,H-9,dw,1,"#c9ac78");
  }
  function sky(){
    if(scene?.kind==="sleep"&&!scene.walk){
      if(scene.t>=2.36)return "morning";if(scene.t>=1.13)return "night";if(scene.t>=.64)return "sunset";
    }
    const t=cb.getTimeOfDay?.()??state.timeOfDay??state.hour??state.time??"day";
    const times={dawn:6,morning:8,day:12,afternoon:14,sunset:18,dusk:19,evening:19,night:22};
    let hour=times[t]??(typeof t==="number"?(t>24?Math.floor(t/100)+(t%100)/60:t):12);
    return state.weather==="rain"||state.weather==="rainy"?"rain":hour>=20||hour<5?"night":hour>=17?"sunset":hour<10?"morning":"day";
  }
  function windowTile(c,x,y,mode,t){
    if(roomAtlas()){
      const house=roomId==="house",dx=house?80:240,dy=house?256:176,hh=house?32:16,yy=house?8:16;
      slice(c,dx,dy,16,hh,x,yy);
      const a=mode==="night"?.94:mode==="rain"?.53:mode==="sunset"?.34:0;
      if(a){c.save();c.globalAlpha=a;house?slice(c,96,256,16,32,x,yy):slice(c,176,208,16,16,x,yy);c.restore();}
      return;
    }
    const tint={morning:["#b5caba","#f8dc9c","#869b76"],day:["#94bbc6","#e3e3b6","#75967e"],
      sunset:["#c89085","#f6c18c","#9a8269"],rain:["#8295a1","#b2beb4","#6e827e"],night:["#405473","#8b94a1","#586775"]}[mode];
    box(c,x,y,T,T,"#a17754",light,ink);px(c,x+2,y+2,12,11,tint[0]);px(c,x+2,y+9,12,4,tint[1]);
    const sx=mode==="morning"?3:mode==="sunset"?10:9;px(c,x+sx,y+(mode==="sunset"?8:4),2,2,mode==="rain"?"#afbdc0":"#f6dfab");
    for(let i=0;i<12;i++){const h=1+Math.round((1+Math.sin((x+i)*.7))*1.2);px(c,x+2+i,y+13-h,1,h,tint[2]);}
    if(mode==="rain")for(let i=0;i<3;i++)px(c,x+3+4*i,y+2+Math.floor((i*3+t*12)%8),1,2,"#c4cfc8");
    px(c,x+7,y+1,2,13,"#9c7854");px(c,x+7,y+1,1,13,"#dfbd8c");px(c,x+1,y+7,14,2,"#a3825e");px(c,x+1,y+7,14,1,"#edd3a0");
    px(c,x-1,y+14,18,2,dark);px(c,x-1,y+14,18,1,light);
    if(roomId==="house"){
      for(let k=0;k<3;k++){px(c,x-2,y+k*2,4-k,2,"#a85e58");px(c,x+14+k,y+k*2,4-k,2,"#a85e58");}
      px(c,x-2,y+6,2,8,"#9b6158");px(c,x+16,y+6,2,8,"#9b6158");
      for(const xx of [x-2,x+16])px(c,xx,y+8,2,1,"#ddb47d");
    }
  }
  function lightOnFloor(c,mode){
    if(mode==="night"||mode==="rain")return;
    const dx=mode==="sunset"?-.62:mode==="morning"?.72:.25;
    for(const x of room.windows)for(let k=0;k<10;k++){
      if(k===5)continue;const a=(.105-k*.006).toFixed(3),col="rgba(255,230,161,"+a+")";
      px(c,x+Math.round(k*dx),50+k*2,5,2,col);px(c,x+7+Math.round(k*dx),50+k*2,5,2,col);
    }
  }
  function doorArt(c){
    const w=room.doorW,left=(W-w)/2,y=H-17;
    const u=fade?clamp(fade.t/FADE,0,1):0,open=fade?(fade.kind==="out"?u*u*(3-2*u):Math.sin(Math.PI*u)):0;
    px(c,left,y+4,w,12,"#493c32");
    const count=roomId==="barn"?2:1,leafW=w/count;
    for(let i=0;i<count;i++){
      const part=Math.max(2,Math.round((leafW-1)*(1-open*.94))),xx=i===0?left:left+w-part;
      box(c,xx,y+3,part,12,roomId==="barn"?"#975d44":"#ac7b50","#d4a674",ink);
      for(let a=5;a<part-2;a+=6)px(c,xx+a,y+5,1,8,"#80583c");
      for(const b of [5,11])px(c,i===0?xx+1:xx+part-Math.min(6,part-2),y+b,Math.min(5,part-2),1,"#5c6157");
      if(part>6){
        if(count===2)for(let j=0;j<part-4;j++)px(c,xx+2+j,y+5+(i===0?Math.floor(j*7/(part-4)):6-Math.floor(j*7/(part-4))),1,2,"#cca074");
        px(c,i===0?xx+part-4:xx+2,y+8,2,2,"#ebc98c");
      }
    }
    for(const x of [left-3,left+w]){beam(c,x,y,3,17,true);px(c,x-1,y,5,2,light);}
  }
  function cabinet(c,x,y,w,h){
    box(c,x,y,w,h,"#9f6b44","#d6a168",ink);box(c,x+2,y+2,w-4,h-4,"#bc8757","#85583c","#cf9a65");
    if(w>7)px(c,x+w-5,y+4,2,1,"#e8c489");
  }
  function cup(c,x,y,body){
    px(c,x+4,y+1,2,3,ink);px(c,x+4,y+2,1,1,"#dec19a");
    box(c,x,y,5,5,body,"#f1dab0",ink);px(c,x+1,y,3,1,"#7f6252");
  }
  function flowerPot(c,x,y){
    pattern(c,x,y,[".....g...h....","..gg.hg.hhh...","..hgg.hhh..gg.","...hhggh..gg..",".hh..ggghhh...","..hgg.gg.g....","...hh..gg.....",".......g......","....dddddd....",".....pppp.....",".....plpp.....",".....dddd....."],
      {g:"#557b64",h:"#91a46b",d:"#86593f",p:"#bf825c",l:"#d6a276"});
  }
  function cooktop(c,t){
    box(c,1,20,61,13,"#a16f48","#d4a774",ink);px(c,2,31,59,2,dark);
    cabinet(c,31,21,15,10);cabinet(c,46,21,15,10);
    box(c,0,16,63,6,"#bca98b","#f1dab4",ink);
    box(c,2,15,25,17,"#55605b","#a5aa95",ink);box(c,5,22,18,8,"#574d40","#938976","#3e423d");
    px(c,7,24,12,3,"#604a3c");px(c,6,19,3,2,"#d1a26d");px(c,20,19,3,2,"#d1a26d");
    // Open handle, angled spout, rounded enamel body, lid and its button.
    pattern(c,6,3,["......ddd....","..d..d...d...",".dd..d...d...",".dhd.ddddd.d.","..dhhhhhd.dd.","...hhhhhhd...","...hllhhhd...","..dhllhhhd...","..dhhhhhsd...","...dssssdd...","....ddddd...."],
      {d:"#424844",h:"#738d86",l:"#a6b0a1",s:"#617770"});
    px(c,36,14,13,3,"#80978d");px(c,36,14,14,1,"#e8d5b3");px(c,46,9,2,6,"#858976");px(c,43,9,5,1,"#c0bea4");
    px(c,33,19,8,7,"#e8d2a9");for(let x=34;x<41;x+=3)px(c,x,20,1,6,"#8d9f8c");
    cup(c,53,11,"#be8270");
    if(!reduced)for(let k=0;k<2;k++){const a=(t*6+k*4)%8;px(c,9+k*3+Math.round(Math.sin(a)),4-a,1,2,"rgba(246,236,205,.57)");}
  }
  function television(c,t){
    for(const x of [3,26])px(c,x,28,3,4,dark);
    cabinet(c,2,21,28,9);px(c,4,22,23,1,"#e6b07b");px(c,15,24,1,4,dark);
    for(let i=0;i<5;i++){px(c,9+i,3+i,1,2,"#807b68");px(c,20-i,2+i,1,2,"#807b68");}
    box(c,1,7,30,15,"#946749","#cda475",ink);box(c,3,9,18,11,"#789894","#534f44","#d1ac7a");
    px(c,5,11,14,5,"#95b8b2");px(c,5,16,14,2,"#7d9b82");
    px(c,6+Math.round(Math.sin(t*.6)),12,4,1,"#e7d8af");px(c,15,12,2,2,"#edd398");
    for(const y of [10,14])box(c,24,y,4,3,"#ad936f","#dfc49b","#5b5040");
    px(c,24,18,4,1,dark);px(c,26,20,1,1,"#a8b97c");
  }
  function hearth(c,t){
    const tones=["#9e9381","#ac9981","#998b7a","#b5a58d"];
    box(c,6,4,21,33,"#756c60","#b5a38c","#5c534a");
    for(let j=0;j<5;j++)for(let i=-1;i<4;i++){
      const xx=7+i*8+(j%2)*4,L=Math.max(7,xx),R=Math.min(26,xx+7);
      if(R>L){px(c,L,6+j*6,R-L,5,tones[(i+j+5)%4]);px(c,L,6+j*6,R-L,1,"#c2af93");}
    }
    beam(c,0,33,32,5);box(c,2,38,28,22,"#8e806a","#c4ac88","#675848");
    px(c,7,43,18,15,"#493c35");px(c,10,40,12,18,"#3d3531");
    for(const [x,y,w] of [[4,43,5],[7,40,5],[11,38,5],[16,38,5],[21,40,5],[24,43,5]])
      box(c,x,y,w,5,"#b19e80","#d6bd93","#82735e");
    box(c,0,59,32,6,"#ae9a7c","#dac3a0","#786956");
    for(let i=0;i<4;i++)px(c,4+8*i,61,1,3,"#8f7e68");
    for(const x of [9,15]){px(c,x,55,9,3,"#8c5a37");px(c,x+1,55,7,1,"#c18351");}
    if(!fire){px(c,13,54,4,1,"#a16b51");return;}
    const v=Math.floor(t*5);
    for(const [x,base,k] of [[10,6,2],[14,10,0],[18,8,3],[21,6,5]]){
      const h=base+Math.round(Math.sin(v*.8+k));
      for(let j=0;j<h;j++){const w=1+Math.min(2,Math.floor(j/3)),a=x+Math.round((1-j/h)*Math.sin(v*.8+k+j*.4));
        px(c,a-w,55-h+j,w+1,1,j<h*.4?"#da7644":"#f2a04b");if(j>h*.55)px(c,a-1,55-h+j,2,1,"#ffcf70");}
    }
    px(c,15,53,3,2,"#ffe7a4");
  }
  function bed(c){
    cabinet(c,2,5,44,16);
    for(const x of [1,43]){beam(c,x,4,4,25,true);px(c,x,3,4,2,light);}
    box(c,2,15,44,40,"#beab90","#eed8b0",ink);
    for(const x of [5,25]){box(c,x,16,18,9,"#e7d8bb","#fff0ce","#ac9b80");
      px(c,x+3,17,10,1,"#f9e9c9");px(c,x+3,22,12,1,"#d6c6a9");}
    box(c,2,25,44,29,"#6e8682","#ccc19f","#765c4d");
    const quilt=["#82a094","#bc7770","#c39a6f","#849997","#c5826f"];
    for(let j=0;j<3;j++)for(let i=0;i<6;i++){
      const xx=3+i*7,yy=27+j*8;px(c,xx,yy,7,8,quilt[(i+j*2)%5]);
      for(let a=1;a<6;a++)px(c,xx+a,yy+(i%2?a:6-a),1,1,(i+j)%3?"#d5b792":"#a9b49a");
      px(c,xx+1,yy+7,2,1,"#bbad8b");
    }
    px(c,3,25,42,2,"#dec8a3");px(c,3,51,42,2,"#96896f");beam(c,1,53,46,5);
    for(const x of [1,43]){beam(c,x,51,4,9,true);px(c,x,50,4,2,light);}
  }
  function dinner(c){
    for(const x of [3,26])beam(c,x,15,3,10,true);
    box(c,0,5,32,15,"#ba8856","#e5b983",ink);
    for(const y of [9,15])px(c,2,y,27,1,"#cb9760");
    px(c,13,6,7,15,"#ac615b");px(c,14,6,1,15,"#e2af7d");px(c,18,6,1,15,"#e2af7d");
    cup(c,3,11,"#dbaf7f");cup(c,24,8,"#8ba69a");
    px(c,15,4,2,5,"#70906b");px(c,12,3,3,2,"#d79178");px(c,16,1,3,2,"#f0c687");
    box(c,14,7,5,5,"#86a39b","#cad2ad","#61756b");
  }
  function chair(c){
    for(const x of [1,10])beam(c,x,2,3,17,true);beam(c,0,1,14,5);
    for(const x of [4,8])px(c,x,6,1,5,oak);
    box(c,0,10,14,6,"#b28758",light,dark);px(c,2,11,10,3,"#ab6e62");
  }
  function settee(c){
    box(c,2,2,39,14,"#7c9380","#bbc3a0","#536658");
    for(const x of [4,22]){box(c,x,5,16,11,"#90a18a","#bfcaac","#738570");px(c,x+7,10,2,1,"#b1b997");}
    box(c,3,16,37,8,"#8f9c82","#c9c49e","#657360");px(c,21,17,1,5,"#778675");
    for(const x of [0,36]){box(c,x,12,7,11,"#809580","#bec5a1","#596958");beam(c,x+1,23,4,4,true);}
    box(c,26,9,8,11,"#b37a68","#dfab85","#8e6658");px(c,28,11,1,7,"#d29a7d");
  }
  function chest(c,x,y,w,h){
    box(c,x,y+3,w,h-3,"#a6754c","#cfa26a",ink);box(c,x+1,y,w-2,7,"#b48559","#ddb784",ink);
    for(const n of [4,w-7]){px(c,x+n,y+1,3,h-2,"#657068");px(c,x+n,y+1,1,h-2,"#a2a186");}
    box(c,x+Math.floor(w/2)-1,y+6,4,4,"#c6a56c","#ebd294","#795b42");
  }
  function crate(c,x,y,w,h){
    box(c,x,y,w,h,"#a97b4d","#d3a268",ink);
    for(let i=4;i<w-2;i+=5)px(c,x+i,y+2,1,h-4,"#92683f");
    for(const k of [1,h-4]){px(c,x+1,y+k,w-2,3,"#c2925d");px(c,x+2,y+k+1,1,1,dark);px(c,x+w-3,y+k+1,1,1,dark);}
    for(let i=1;i<w-2;i++){let b=Math.round(i*(h-5)/(w-3));px(c,x+i,y+h-4-b,1,2,"#d5ab73");}
  }
  function hayBale(c,x,y,w,h){
    box(c,x+1,y,w-2,h,"#bd924f","#ecc774","#8e683b");px(c,x,y+2,w,h-4,"#c9a157");
    px(c,x+2,y+1,w-4,2,"#e4be6c");px(c,x+2,y+h-3,w-4,2,"#ad8449");
    for(let k=0;k<w;k+=3){const a=1+(k*5+7)%(w-3),b=3+(k*13)%(h-6);
      px(c,x+a,y+b,2,1,k%2?"#ae8349":"#eed082");px(c,x+a+1,y+b-1,2,1,k%2?"#dbb568":"#e6be70");}
    for(const k of [Math.floor(w/4),Math.floor(w*.75)]){px(c,x+k,y,2,h,"#8f7445");px(c,x+k,y,1,h-1,"#aa8c50");}
  }
  function rails(c,w,back){
    const y=back?5:3;
    beam(c,1,y,w-3,3);beam(c,1,y+6,w-3,3);
    for(const x of [0,Math.floor(w/2)-1,w-4]){beam(c,x,y-2,4,back?15:13,true);px(c,x,y-3,4,2,"#d2a477");}
  }
  function cow(c,t){
    const b=!reduced&&Math.sin(t*1.7)>.45?-1:0,swing=reduced?0:Math.round(Math.sin(t*3)*2);
    // Hooves stay planted; only the rib cage and tail move.
    // Overlap the rib cage through both breathing frames; far legs are shorter.
    for(const [x,top,sole,near] of [[12,16,30,false],[28,14,30,false],[17,17,33,true],[32,14,33,true]]){
      px(c,x,top,4,sole-top-1,"#79614d");
      px(c,x+1,top,2,sole-top-2,near?"#e4cbaa":"#ab9274");
      px(c,x+1,top+2,1,sole-top-6,near?"#f0dbbb":"#bea686");
      px(c,x-1,sole-2,5,2,"#564a40");px(c,x,sole-2,2,1,"#88705a");
    }
    const hide={d:"#554a42",s:"#77624e",h:"#f2dfb6",w:"#e7d1a7",b:"#77614e",p:"#c98b80",m:"#e3a79a",l:"#f8eaca",e:"#393b38"};
    pattern(c,6,9+b,["...............dddddddddd......","..........dddddllllllhbbbd.....","........ddhhhhhhlllhhbbbbbd....",
      ".......dhhbbbhhhhhhhhhbbbbbd...","......dhhbbbbbhhhhbbbhhbbbbbd..",".....dwhhbbbbbhhhbbbbhhhhhbbd..",".....dwhhbbbhhhhhhbbbhhhhhhhhd..",
      ".....dwwhhhhhhhhhhhhhhhhhhhhd..",".....dswwhhhhhbbhhhhhhhbbhhwd..","......dswwwhhbbbbhhhhhbbbhwd...",".......dsswwhhbbbhhwwwhhwd.....",
      "........dddsswwwwwwwssddd......","...........dddppmpddd..........","..............pp.p............."],hide);
    pattern(c,1,8+b,[".........ll..l....",".......ddll.dl....","...ddd.dhhhhhd...","..dbbbdhbbhhhhd..","...ddhhbbbhhhhd..",
      "....dhhbhhhehhd..","....dhehhhhlhhd..","....dwhhhhhhhd...","...dmmmmmmwwd....","...dmpmmpmmd.....","....dmmmmmd......",".....ddddd......."],hide);
    px(c,33,13+b,4,2,hide.s);px(c,36,14+b,4,2,hide.s);px(c,39,15+b,1,5,hide.s);px(c,39+swing/2,20+b,2,3,hide.s);px(c,39+swing,22+b,3,3,hide.d);
  }
  function pail(c){
    pattern(c,1,3,["...dddd....","..d....d...",".d......d..","ddlllllldd.",".daaaaabd..",".dalalabd..",".dalalabd..","..dalabd...","..dbbbbd...","...dddd...."],
      {d:"#585c54",l:"#d1c9a7",a:"#9baca4",b:"#798d86"});
  }
  function workbench(c){
    box(c,2,0,44,14,"#a57951","#cb9c66",dark);
    for(let i=5;i<42;i+=6)px(c,i,3,1,9,"#8d6242");beam(c,1,3,46,3);
    px(c,7,6,2,12,"#c09966");px(c,5,4,8,3,"#707d76");px(c,5,4,6,1,"#a5ad96");
    px(c,19,5,2,13,"#bd9560");for(let i=0;i<3;i++)px(c,17+i*2,4,1,4,"#78877c");
    for(let i=0;i<8;i++){px(c,28+i,8+i,3,2,"#c9c6a6");px(c,29+i,10+i,1,1,"#8b9585");}
    box(c,26,5,5,5,"#b38858","#dfb47a",dark);px(c,40,6,2,9,"#95764f");px(c,39,13,4,4,"#76877b");
    for(const x of [1,10,36,44])beam(c,x,25,3,11,true);
    beam(c,1,30,45,3);box(c,0,20,48,7,"#ba8b5b","#e0b883",ink);px(c,2,23,42,1,"#c99a67");
    box(c,3,17,8,4,"#8b9b93","#c3c4a4","#666f63");
    px(c,22,17,13,3,"#b49265");px(c,20,16,3,5,"#7b8881");px(c,39,15,4,5,"#a87a55");
  }
  // Native 16px source banks from FarmHouse1 / Barn: map shells occupy (0,0,W,H).
  // Below them sit the original furniture, split bed cover, farm fences and White Cow.
  // Rectangles stay at 1:1; offsets align the painted feet with the existing AABBs.
  const sourceProps={
    kitchen:[0,192,64,48,0,-15],tv:[64,192,32,48,0,-15],hearth:[96,192,32,48,0,17],
    bed:[128,192,48,64,0,-3],table:[224,192,32,32,0,-5],chairBack:[256,192,16,32,-1,-12],
    chairSide:[272,192,16,32,-1,-12],sofa:[0,256,48,32,-2,-4],plant:[48,256,16,32,0,-8],
    chest:[64,256,16,32,7,-13],railBack:[0,208,80,21,0,-1],railFront:[80,208,48,15,-3,0],
    pail:[224,176,16,16,-1,0],bench:[128,208,48,40,0,-3],hay:[128,176,48,32,0,-1],crates:[176,176,48,32,-1,-1]
  };
  function archiveFlame(c,t){
    if(!fire){px(c,14,57,3,1,"#a8603c");return;}
    const beat=Math.floor(t*7)%7;
    for(const [x,base,k] of [[10,6,2],[13,10,5],[16,8,1],[19,6,3]]){
      const h=base+((beat+k)%3)-1;
      for(let j=0;j<h;j++){const a=x+(j<3?((beat+k)%3)-1:0),y=58-h+j;
        px(c,a,y,j<h/2?2:4,1,j<h/2?"#ed7137":"#ff9b35");
        if(j>h*.55)px(c,a+1,y,2,1,j===h-1?"#ffed9a":"#ffc954");}
    }
    if(!reduced){const q=(t*8)%9;px(c,12+Math.round(Math.sin(q/2)),48-q,1,1,q<5?"#fbad51":"#a95e42");}
  }
  function archiveProp(c,p,t){
    if(!roomAtlas())return false;
    const s=scene&&!scene.walk?scene:null;
    if(p.id==="cow"){
      const responds=s&&(s.kind==="pet"||s.kind==="milk"),u=responds?s.t:0;
      const hop=responds&&!reduced?Math.round(2.4*Math.sin(Math.PI*clamp((u-.48)/.45,0,1))+1.6*Math.sin(Math.PI*clamp((u-1.0)/.42,0,1))):0;
      const frame=responds&&!reduced?([0,1,0,2,0][Math.floor(u*6)%5]):0;
      return slice(c,frame*32,176,32,32,4,2-hop);
    }
    if(p.id==="pail"&&s?.kind==="milk")return true;
    const a=sourceProps[p.id];if(!a)return false;slice(c,...a);
    if(p.id==="hearth")archiveFlame(c,t);
    if(p.id==="table"){cup(c,3,7,"#daae75");cup(c,23,6,"#91ab93");}
    if(p.id==="tv"&&modal?.id==="tv"){
      px(c,6,1,19,10,"#86a7a5");px(c,6,8,19,3,"#62836e");px(c,15,3,3,2,"#f2cd84");
      px(c,7+Math.round(Math.sin(t)),4,4,1,"#e0e2c3");
    }
    return true;
  }
  function paintProp(c,p,t){
    c.save();c.translate(p.art.x,p.art.y);
    if(archiveProp(c,p,t)){c.restore();return;}
    switch(p.id){
      case "kitchen":cooktop(c,t);break; case "tv":television(c,t);break; case "hearth":hearth(c,t);break;
      case "bed":bed(c);break; case "table":dinner(c);break; case "chairBack":case "chairSide":chair(c);break;
      case "sofa":settee(c);break;case "plant":flowerPot(c,1,8);box(c,4,17,8,5,"#ad7653","#d29a70",dark);break;
      case "chest":chest(c,0,3,30,15);break;
      case "railBack":rails(c,80,true);break;case "railFront":rails(c,40,false);break;
      case "cow":cow(c,t);break;case "pail":pail(c);break;case "bench":workbench(c);break;
      case "hay":hayBale(c,1,14,23,16);hayBale(c,23,14,24,16);hayBale(c,9,2,25,14);break;
      case "crates":crate(c,0,15,21,15);crate(c,22,13,22,17);crate(c,3,3,17,13);break;
    }c.restore();
  }
  function shadow(c,x,y,w,isActor){
    const s=host.PixelSprites;
    const spec=isActor?{kind:"oval",rx:5,ry:2,castY:2,yBase:0}:{kind:"box",xLeft:0,xRight:w-1,yBase:0,height:13,scale:.2};
    if(typeof s?.drawUnifiedShadowWorld==="function"){s.drawUnifiedShadowWorld(c,Math.round(x),Math.round(y),1,spec);return;}
    const col="rgba(43,39,45,.28)";
    if(isActor){px(c,x-4,y,9,1,col);px(c,x-3,y+1,10,1,col);px(c,x-1,y+2,8,1,col);}
    else for(let j=0;j<3;j++)px(c,x+j,y+j,w,1,col);
  }
  function maskInteriorArms(g,who,dir,mask){
    const dasha=who==="dasha",out=dasha?"#4a1f2b":"#3d3228";
    if(dir==="up"||dir==="down"){
      if(mask==="left"||mask==="both"){
        g.clearRect(6,17,5,7);
        px(g,11,17,1,5,out);
      }
      if(mask==="right"||mask==="both"){
        g.clearRect(dasha?20:21,17,5,7);
        px(g,dasha?19:20,17,1,5,out);
      }
    }else if(dir.includes("left")){
      if(dasha){
        // Replace near hanging sleeve+hand on cardigan side with clean torso shading
        px(g,14,17,5,5,"#8f3649");px(g,15,18,3,4,"#7b2b3d");px(g,18,17,1,5,out);
        px(g,14,22,4,1,"#7b2b3d");
      }else{
        g.clearRect(17,16,5,8);g.clearRect(8,19,3,5);
        px(g,17,17,1,5,"#2f5b34");px(g,18,17,1,5,out);
      }
    }else if(dir.includes("right")){
      if(dasha){
        px(g,13,17,5,5,"#8f3649");px(g,14,18,3,4,"#7b2b3d");px(g,13,17,1,5,out);
        px(g,14,22,4,1,"#7b2b3d");
      }else{
        g.clearRect(9,16,5,8);g.clearRect(20,19,3,5);
        px(g,14,17,1,5,"#2f5b34");px(g,13,17,1,5,out);
      }
    }
  }
  function drawPerson(c,who,x,y,dir,frame,t,pose){
    const sprites=host.PixelSprites,X=Math.round(x)-8,Y=Math.round(y)-23,sc=1;
    const opts={t,staticFrame:reduced,noShadow:true,shadow:false,...pose};
    if(typeof sprites?.drawElderCharacter==="function"){
      if(pose?.maskArm){
        const buf=actorBuffer||(actorBuffer=surface(32,32));
        if(buf){
          buf.c.clearRect(0,0,32,32);buf.c.imageSmoothingEnabled=false;
          sprites.drawElderCharacter(buf.c,who,8,6,1,frame,dir,opts);
          maskInteriorArms(buf.c,who,dir,pose.maskArm);
          c.drawImage(buf.el,Math.round(x)-16,Math.round(y)-29);return;
        }
      }
      sprites.drawElderCharacter(c,who,X,Y,sc,frame,dir,opts);return;
    }
    if(typeof sprites?.drawCharacter==="function"){sprites.drawCharacter(c,who,X,Y,sc,frame,"summer",false,dir,opts);return;}
    const ink=P.ink,away=dir.startsWith("up"),side=dir.includes("left")?-1:dir.includes("right")?1:0;
    const shift=frame%2,coat=who==="misha"?"#879b85":"#b77a78";
    pattern(c,X+2,Y+2,["...hhhhh...","..hllllhh..",".hhlssshhh.",".hhsssss.h.","..hsssssh..","...sssss...","...cwwc....","..ccwccc...",
      ".sccccccs..",".sccccccs..","..cccccc...","..cccccc...","...bb.bb...","...bb.bb..."],{
      h:"#aca395",l:"#d7d2bb",s:away?"#b8b2a1":"#e6be9a",c:coat,w:"#ded5b4",b:"#72736b"});
    if(!away){px(c,X+6+side,Y+6,1,1,ink);px(c,X+9+side,Y+6,1,1,ink);}
    px(c,X+5,Y+16,3,6-shift,"#6e746d");px(c,X+9,Y+16,3,5+shift,"#6e746d");
    px(c,X+4,Y+21-shift,4,2,ink);px(c,X+9,Y+20+shift,4,2,ink);
  }
  function backdrop(c){
    ground(c);for(const p of pieces)shadow(c,p.foot.x,end(p.foot)-1,p.foot.w,false);
  }
  function playerArt(){
    const a={who:player.who,x:player.x,y:player.y,dir:player.dir,frame:player.moving?[0,1,0,3][Math.floor(stride)%4]:0,pose:null};
    const s=scene;if(!s||s.walk)return a;
    if(s.kind==="sleep"){
      const v=ease(s.t/.53)*(1-ease((s.t-2.57)/.53)),tx=s.side<0?237:259;
      a.x+=v*(tx-a.x);a.y+=v*(69-a.y);
      a.pose={closedEyes:s.t>.48&&s.t<2.57};a.inBed=v>.01;
      if(a.inBed)a.z=93;
    }else if(s.kind==="pet"||s.kind==="milk"){
      a.pose={kneel:ease(s.t/.31)*(1-ease((s.t-choreography[s.kind].end+.27)/.27)),maskArm:"near"};
    }else if(s.kind==="cook"||s.kind==="hearth"){
      a.pose={maskArm:"left"};
    }
    return a;
  }
  function pixelLine(c,x0,y0,x1,y1,color){
    x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;
    let err=dx+dy;
    for(;;){px(c,x0,y0,1,1,color);if(x0===x1&&y0===y1)return;
      const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
  }
  function hand(c,x,y,xx,yy){
    const dasha=player.who==="dasha";
    const sleeve=dasha?"#8f3649":"#dfd1ad",out=dasha?"#4a1f2b":"#4d2b24";
    pixelLine(c,x,y+1,xx,yy+1,out);pixelLine(c,x,y,xx,yy,sleeve);
    px(c,xx-1,yy-1,3,2,"#f5c19b");px(c,xx,yy-1,1,1,"#ffe0c2");
  }
  function steamWisps(c,x,y,t){
    for(let i=0;i<3;i++){
      const u=(t*.88+i/3)%1,xx=x+(i-1)*3+Math.round(Math.sin(u*6+i)*2),yy=y-Math.round(13*u);
      c.save();c.globalAlpha=.78*(1-u);px(c,xx,yy,2+Math.floor(u*2),1,"#fff1c8");
      px(c,xx+1,yy-2,2,2,"#f9dbab");if(u>.35)px(c,xx+3,yy-3,2,1,"#f0d7b6");c.restore();
    }
  }
  function kitchenMotion(c,s){
    const t=s.t,w=reduced?0:t*10.4,x=55,y=42;
    oval(c,x,y+2,9,4,"rgba(255,132,54,.24)");px(c,x-4,y+3,9,1,"#fd9d41");
    // Open cast-iron pan, copper stew surface, handle to the side of the stove.
    px(c,x-6,y-2,13,4,"#543e37");px(c,x-5,y+2,11,1,"#382f32");px(c,x+6,y-2,6,2,"#543e37");
    px(c,x-5,y-3,10,1,"#eed198");px(c,x-5,y-2,11,2,"#c9783d");px(c,x-3,y-2,6,1,"#f5b657");
    const tipX=x+Math.round(Math.sin(w)*3),tipY=y-2+Math.round(Math.cos(w));
    const gripX=x-3+Math.round(Math.sin(w)*2),gripY=y+5+Math.round(Math.cos(w));
    hand(c,player.x-4,player.y-15,gripX,gripY);
    pixelLine(c,gripX,gripY,tipX,tipY,"#976146");px(c,tipX,tipY,2,1,"#edd3a0");
    if(!reduced)steamWisps(c,x,y-5,t);
    if(s.success){const rise=reduced?0:Math.round(9*ease((t-1.32)/.72));
      uiIcon(c,s.index,x+4,y-15-rise,1);heart(c,x+17,y-15-rise);}
  }
  function barnMotion(c,s){
    const t=s.t,pulse=reduced?0:Math.sin(t*12);
    if(s.kind==="pet"){
      const reach=ease(t/.45)*(1-ease((t-1.28)/.24));
      hand(c,player.x-3,player.y-11,player.x-5-7*reach,player.y-13-3*reach+pulse*reach);
      if(t>.55){const rise=reduced?0:Math.round(8*ease(t-.55));heart(c,63,54-rise);}
    }else{
      // Move the existing bucket from its hook to the udder; don't duplicate it.
      if(!slice(c,224,176,16,16,45,73)){c.save();c.translate(45,73);pail(c);c.restore();}
      hand(c,player.x-3,player.y-11,52,73+Math.round(pulse*1.6));
      if(t>.25&&t<1.38){
        const stream=reduced?2:1+(Math.floor(t*12)%4);
        px(c,51,74,1,stream,"#fff1cd");px(c,52,77+stream,1,1,"#f5e1b5");
        if(stream>2){px(c,49,78,1,1,"#fff2d6");px(c,54,78,2,1,"#fff2d6");}
      }
      if(s.success){const up=reduced?0:Math.round(7*ease((t-1.18)/.5));heart(c,63,57-up);}
    }
  }
  function sleepLight(c,s){
    const t=s.t,dusk=.23*ease((t-.52)/.48)*(1-ease((t-1.12)/.5)),
      night=.58*ease((t-.85)/.77)*(1-ease((t-1.91)/.66)),
      dawn=.25*ease((t-1.93)/.51)*(1-ease((t-2.54)/.61));
    for(const [a,rgb] of [[dusk,"213,105,66"],[night,"32,37,77"],[dawn,"255,201,121"]])
      if(a>.001)px(c,0,0,W,H,"rgba("+rgb+","+a.toFixed(3)+")");
    if(t>.58&&t<2.34){
      const x=s.side<0?238:260,patternZ=["aaa","..a",".a.","a..","aaa"];
      for(let i=0;i<(reduced?1:3);i++){
        const f=reduced?.42:(t*.61+i/3)%1,xx=x+4+Math.round(f*10),yy=42-Math.round(f*12);
        c.save();c.globalAlpha=reduced?.9:Math.min(1,f*3,(1-f)*3);
        pattern(c,xx+1,yy+1,patternZ,{a:"#53434f"});pattern(c,xx,yy,patternZ,{a:"#fff0ca"});c.restore();
      }
    }
  }
  function world(c,t){
    // Never flash the legacy procedural interior while the archive interior PNG is still decoding.
    if(!roomAtlas()&&atlasState[roomId]==="loading"){px(c,0,0,W,H,"#241c1d");return;}
    if(!baked){const s=surface(W,H);if(s){backdrop(s.c);baked=s.el;}}
    if(baked)c.drawImage(baked,0,0);else backdrop(c);
    const mode=sky();for(const x of room.windows)windowTile(c,x,11,mode,t);lightOnFloor(c,mode);
    if(roomId==="house"&&fire){
      const a=.046+.008*Math.sin(t*4);
      for(const [w,h] of [[22,9],[15,6]])oval(c,144,66,w,h,"rgba(255,176,77,"+a.toFixed(3)+")");
    }
    const actors=[playerArt()];
    if(guestPresent){const facing=Math.hypot(player.x-guest.x,player.y-guest.y)<38?direction(player.x-guest.x,player.y-guest.y):"down_right";
      actors.push({who:partner,x:guest.x,y:guest.y,dir:facing,frame:0});}
    for(const a of actors)if(!a.inBed)shadow(c,a.x,a.y,0,true);
    const records=pieces.map(p=>({p,y:end(p.foot)})).concat(actors).sort((a,b)=>(a.z??a.y)-(b.z??b.y));
    for(const r of records){
      if(r.p){paintProp(c,r.p,t);continue;}
      drawPerson(c,r.who,r.x,r.y,r.dir,r.frame,t,r.pose);
      if(r.inBed&&!slice(c,176,192,48,64,224,29)){
        c.save();c.beginPath();c.rect(225,57,46,36);c.clip();c.translate(224,32);bed(c);c.restore();
      }
    }
    if(scene&&!scene.walk){
      if(scene.kind==="cook")kitchenMotion(c,scene);
      else if(scene.kind==="milk"||scene.kind==="pet")barnMotion(c,scene);
      else if(scene.kind==="hearth"){
        const r=ease(scene.t/.38)*(1-ease((scene.t-.58)/.39));hand(c,144,55,142-3*r,56-5*r);
        if(scene.success&&fire&&!reduced){const n=Math.round(7*ease((scene.t-.48)/.54));px(c,144+n,50-n,1,2,"#f9ba66");}
      }
    }
    doorArt(c);
    if(!modal&&!fade&&route.length&&!pending){const k=route[route.length-1];
      for(const [dx,dy] of [[-3,0],[3,0],[0,-2],[0,2]])px(c,k.x+dx,k.y+dy,1,1,"#f7dca8");}
    for(const p of particles){c.save();c.globalAlpha=Math.min(1,(1.3-p.t)*3);
      const x=Math.round(p.x+p.dx*p.t),y=Math.round(p.y-12*p.t);
      if(p.steam){px(c,x,y,2,1,"#e9dcc0");px(c,x+1,y-2,1,2,"#f7e9ca");}
      else heart(c,x,y);c.restore();}
    if(scene?.kind==="sleep"&&!scene.walk)sleepLight(c,scene);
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

  const touchMode=()=>typeof cb.touchMode==="function"?cb.touchMode():Boolean(
    /[?&]touch=1\b/.test(host.location?.search||"") ||
    (!/[?&]touch=0\b/.test(host.location?.search||"") && (
      host.matchMedia?.("(pointer: coarse)").matches ||
      ((host.navigator?.maxTouchPoints||0)>0 && host.matchMedia?.("(max-width: 960px), (max-height: 520px)").matches)
    ))
  );
  function floatingPrompt(c,v){
    promptHit=null;const s=nearestStation();if(!s||modal)return;
    const ux=Math.round((v.ox+s.pin.x*v.zoom)/v.u),uy=Math.round((v.oy+s.pin.y*v.zoom)/v.u);
    const labelText=(touchMode()?"":"[E] ")+label(s),fs=15,ww=Math.ceil(width(c,labelText,fs))+16,h=25;
    const left=clamp(Math.round(ux-ww/2),3,Math.max(3,Math.floor(v.uw)-ww-3));
    let top=clamp(uy-h-5,3,v.uh-h-3);
    const unit=v.zoom/v.u,ax=(v.ox+player.x*v.zoom)/v.u,ay=(v.oy+player.y*v.zoom)/v.u;
    if(left<ax+8*unit&&left+ww>ax-8*unit&&top<ay+unit&&top+h+4>ay-29*unit)
      top=clamp(Math.floor(ay-29*unit-h-5),3,v.uh-h-3);
    const tail=clamp(ux,left+5,left+ww-6);
    box(c,left,top,ww,h,"#443e35","#d8b27f","#332e2b");
    for(let i=0;i<4;i++)px(c,tail-3+i,top+h+i,7-2*i,1,i===3?"#332e2b":"#443e35");
    text(c,labelText,left+ww/2,top+5,fs,"#fae2ad","center");
    promptHit={r:rect(left-1,top-5,ww+2,h+12),id:s.id};
  }
  // Hit targets and rendering use the identical layout in logical viewport units, not world pixels.
  function panelLayout(v){
    if(!modal)return null;
    const id=modal.id,n=recipes.length;
    const w=Math.floor(Math.min(id==="bed"?440:504,v.uw-24));
    const maxH=id==="kitchen"?286:id==="table"?266:id==="tv"?242:id==="bench"?232:id==="cow"?206:182;
    const h=Math.floor(Math.min(maxH,v.uh-14)),x=Math.floor((v.uw-w)/2),y=Math.floor((v.uh-h)/2);
    const buttons=[],add=(action,r,label)=>buttons.push({action,r,label});
    add("close",rect(x+w-50,y+2,46,44),"");
    const inner=x+18,iw=w-36,base=y+h-60;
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
    }else if(id==="cow")duo(["pet","Погладить"],["milk","Подоить"]);
    else if(id==="bench"){
      if(cb.onOpenUpgrades||host.FarmHUD?.openShop)duo(["shop","Каталог"],["closeTV","Закрыть"]);
      else add("closeTV",rect(inner,base,iw,44),"Понятно");
    }
    else if(id==="bed")duo(["sleep","Спать"],["closeBed","Остаться"]);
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
      box(c,x-2,y-2,22,22,"#6f4632","#cb9c62","#3e2b27");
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
    const fill=primary?"#576642":"#b88450";
    px(c,r.x,r.y+3,r.w,r.h-2,"#634530");
    box(c,r.x,r.y,r.w,r.h-3,"#583b28","#f3d09a","#513828");
    box(c,r.x+2,r.y+2,r.w-4,r.h-7,fill,primary?"#b8bd87":"#efbd82",primary?"#445332":"#996b42");
    if(focused){px(c,r.x+5,r.y+6,3,r.h-18,primary?"#dce1aa":"#f5cb92");}
    let fs=16;if(width(c,b.label,fs)>r.w-10)fs=14;
    text(c,b.label,r.x+r.w/2,r.y+(r.h-fs)/2,fs,primary?"#fff1d2":"#352922","center");
  }
  const headerNames={kitchen:"Кухня",tv:"Местный эфир",table:"За столом",bed:"Время отдыхать",cow:"У коровки",bench:"Инструменты на крючках"};
  function panel(c,v){
    const m=modal,l=panelLayout(v);if(!l)return;
    const {x,y,w,h,inner,iw,base}=l;
    px(c,0,0,v.uw,v.uh,"rgba(31,23,20,.56)");
    px(c,x+4,y+5,w,h,"rgba(33,22,19,.58)");
    box(c,x,y,w,h,"#6e4932","#d2a374","#37261f");
    box(c,x+3,y+3,w-6,h-6,"#ae794d","#dfb580","#705036");
    box(c,x+7,y+7,w-14,h-14,"#f1dfb8","#fff1d0","#bf9b69");
    px(c,x+6,y+5,w-12,36,"#594033");px(c,x+7,y+7,w-14,2,"#8a6144");
    px(c,x+7,y+38,w-14,3,"#422e26");px(c,x+8,y+42,w-16,2,"#d4ad78");
    for(const xx of [x+3,x+w-6])for(const yy of [y+3,y+h-7]){px(c,xx,yy,3,3,"#5d4031");px(c,xx,yy,2,1,"#e9bf86");}
    diamond(c,x+21,y+22,5,"#ac7948");diamond(c,x+21,y+22,3,"#f5d490");
    text(c,headerNames[m.id],x+33,y+12,19,"#fff0cf");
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
      let indent=0;
      if(host.PixelSprites?.drawPortrait16 && (faceBuffer||(faceBuffer=surface(20,20)))){
        host.PixelSprites.drawPortrait16(faceBuffer.c,{who:partner,season:"elder"},reduced?1:elapsed);
        box(c,inner,y+48,44,44,"#705142","#e7c591","#68483c");
        c.drawImage(faceBuffer.el,inner+2,y+50,40,40);indent=52;
      }
      text(c,partner==="misha"?"Миша":"Даша",inner+indent+1,y+51,17,"#815547");
      lines(c,m.utterance,inner+indent+1,y+74,iw-indent-2,15,19,P.ink);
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
    }else if(m.id==="cow"){
      pAction="pet";sAction="milk";
      text(c,"У стойла стоит ведёрко.",inner+2,y+52,17,P.ink);
      lines(c,state.day!=null&&state.daily?.milk===state.day?"Сегодня молоко уже собрано. Можно погладить коровку.":"Корова жуёт сено и поворачивает ухо к твоим шагам.",inner+2,y+80,iw-4,14,17,"#67523e");
    }else if(m.id==="bench"){
      if(cb.onOpenUpgrades||host.FarmHUD?.openShop){pAction="shop";sAction="closeTV";}
      const u=state.upgrades||{},cap=u.watering_can_plus?24:12;
      lines(c,"Мотыга, кирка, топор, коса, семена, лейка, удочка.",inner+2,y+51,iw-4,15,18,P.ink);
      lines(c,(u.watering_can_plus?"Большая лейка: ":"Обычная лейка: ")+count(state.water)+"/"+cap+".",inner+2,y+92,iw-4,15,18,"#435d51");
      lines(c,u.lucky_boots?"Удобные сапоги надеты: ходить легче.":"Обычные сапоги. Удобные можно купить в лавке.",inner+2,y+119,iw-4,14,17,"#67523e");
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
    syncGuest();const v=view(vw,vh,ctx),time=reduced?1:Number.isFinite(t)?t:elapsed;
    ctx.save();ctx.imageSmoothingEnabled=false;px(ctx,0,0,vw,vh,"#282224");
    if(worldBuffer||(worldBuffer=surface(W,H))){
      worldBuffer.c.imageSmoothingEnabled=false;world(worldBuffer.c,time);
      ctx.drawImage(worldBuffer.el,v.ox,v.oy,Math.round(W*v.zoom),Math.round(H*v.zoom));
    }else{ctx.save();ctx.translate(v.ox,v.oy);ctx.scale(v.zoom,v.zoom);world(ctx,time);ctx.restore();}
    ctx.save();ctx.scale(v.u,v.u);if(modal){promptHit=null;panel(ctx,v);}else{floatingPrompt(ctx,v);drawNotice(ctx,v);}ctx.restore();
    if(fade){
      const p=clamp(fade.t/FADE,0,1),a=fade.kind==="in"?(1-p)*(1-p):p*p;
      px(ctx,v.ox,v.oy,Math.round(W*v.zoom),Math.round(H*v.zoom),"rgba(36,28,29,"+a.toFixed(3)+")");
    }
    ctx.restore();
  }
  function handlePointerDown(x,y,vw,vh){
    if(!active||![x,y,vw,vh].every(Number.isFinite)||vw<=0||vh<=0)return false;
    if(fade||scene)return true;
    const v=savedView||view(vw,vh),sx=x*v.vw/vw,sy=y*v.vh/vh,p=at(sx/v.u,sy/v.u);
    if(modal){
      const b=panelLayout(v).buttons.find(b=>inside(p,b.r));
      if(b)act(b.action==="closeTV"||b.action==="closeBed"?"close":b.action);return true;
    }
    if(promptHit&&inside(p,promptHit.r)&&nearestStation()?.id===promptHit.id){interact(promptHit.id);return true;}
    return worldClick(at((sx-v.ox)/v.zoom,(sy-v.oy)/v.zoom));
  }
  host.FarmInterior=Object.freeze({enterRoom,enter,exit,requestExit,preload,isAtlasReady,isActive:()=>active,update,render,handlePointerDown,getPrompt,
    isModalOpen:()=>Boolean(active&&(modal||scene)),keyDown});
})(typeof window!=="undefined"?window:globalThis);
