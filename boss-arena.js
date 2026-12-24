/* Fullscreen seasonal arcade. The map owns chapter unlocks; closing never writes a save.
   Artwork & the native dialog come from Seasons. This module owns only one live encounter. */
(() => {
  "use strict";
  if (window.BossArena) return;
  const CHAPTERS = {
    3: {
      n:0, name:"Весенний вихрь", season:"spring", month:"АПРЕЛЬ", place:"Яблоневый сад",
      accent:"#b9e8a7", light:"#f5ffbf", shadow:"#385654", item:"Лепестки", hazard:"Колючий порыв",
      intro:["Даша","Он даже яблони выдернуть хочет. Миш, держи меня за рукав!"],
      two:["Миша","Ветер разошёлся по шву. Видишь просвет между ветками? Туда!"],
      three:["Даша","Последний виток! Давай вместе, пока он снова не собрался."],
      victory:["Миша","Тихо. Только лепестки шуршат. Один у тебя в волосах."],
      retry:["Даша","У калитки за ветром не видно веток. Попробуем ближе к дорожке."],
      mission:"Подбирай лепестки: они заряжают пару и зажигают садовые огни."
    },
    6: {
      n:1, name:"Июльский зной", season:"summer", month:"ИЮЛЬ", place:"Площадь у фонтана",
      accent:"#ffd08c", light:"#fff2ad", shadow:"#794448", item:"Льдинки", hazard:"Полоса зноя",
      intro:["Миша","Слышишь? В фонтане шипит вода. Даш, он идёт по плитке!"],
      two:["Даша","Очки треснули! Когда камни рыжеют, перебегай на светлую плитку."],
      three:["Миша","Он выплеснул весь жар разом. Дождись круга и проскочи!"],
      victory:["Даша","Фонтан опять брызгается. Подставляй ладони, пока вода холодная."],
      retry:["Миша","На солнце мы не успели. В этот раз оставим себе шаг в тень."],
      mission:"Льдинки пополняют запас очередей. Уходи с раскалённых полос."
    },
    11: {
      n:2, name:"Декабрьская метель", season:"winter", month:"ДЕКАБРЬ", place:"Снежный бульвар",
      accent:"#b8e4ed", light:"#edffff", shadow:"#394963", item:"Звёзды", hazard:"Ледяной вал",
      intro:["Даша","Нашу скамейку занесло. Но я помню, где стоял первый фонарь."],
      two:["Миша","В плаще пробоина! Смотри на просвет в ледяном валу."],
      three:["Даша","Я вижу её глаза сквозь снег. На счёт три, Миш!"],
      victory:["Миша","Снег осел прямо на сиденье. Смахну тебе местечко."],
      retry:["Даша","Я тут, за твоим плечом. В этот раз пойдём от огня к огню."],
      mission:"Подбирай звёзды и возвращай свет фонарям. В ледяном валу есть проход."
    }
  };
  const ROMAN=["I","II","III"], TAU=Math.PI*2, MAX_HP=450, MAX_AMMO=36, MAG=9, MAX_LIFE=4;
  // Native arena pixels. The two character stamps together occupy at most 36 px.
  const PAIR_W=36, GAP=96, WALK=76, LEAD=[.60,.55,.50];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  function stroke(g,x,y,xx,yy,c,width=1) {
    x=Math.round(x);y=Math.round(y);xx=Math.round(xx);yy=Math.round(yy);
    const dx=Math.abs(xx-x),sx=x<xx?1:-1,dy=-Math.abs(yy-y),sy=y<yy?1:-1;
    let err=dx+dy;
    for(;;){box(g,x,y,width,width,c);if(x===xx&&y===yy)break;const e=err*2;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
  }
  function el(tag,cls,value) {const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;}
  function smoothOff(canvas){const g=canvas.getContext("2d");g.imageSmoothingEnabled=false;return g;}
  function segmentHit(x0,y0,x1,y1,x,y,r){
    const dx=x1-x0,dy=y1-y0,u=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1);
    return (x0+u*dx-x)**2+(y0+u*dy-y)**2<r*r;
  }
  // One native-pixel master per silhouette, reused at the hand and in the HUD.
  const glyphs={
    pistol:["....i..........i.","...ihhhhhhhhhhhii","...isssssvsssssdi","...iddsddddddddii","....iggii..itii..","...iggdi..iii....","...iggdiii.......","..igddi..........","..iiii..........."],
    rifle:["........i.............i...","......iihhhi.....i....ii..","iiiiiissssssdwwwwwiiiiihii","iwwwwdsvssssdwwwwwdddssddi","iwdddiiiiigiiiiiiii.......","iidii..igi.gdi............","ii....igdii.gdi...........","......iii...iggi..........",".............iggi.........","..............iii........."],
    combo:["......a......",".....aa..a...","....aa..aa...","...aaaaaa....",".....aa......","....aa.......","...a........."],
    dash:[".......a.....","...a...aa....","..aa....aa...","aaaaaaa..aa..","..aa....aa...","...a...aa....",".......a....."]
  };
  const materials={i:"#22232b",d:"#37434c",s:"#566672",v:"#73838e",h:"#b9c9c8",g:"#484248",t:"#ad986f",w:"#b87644",a:"#ffe397"};
  const hazardShapes=[
    [".......kk.","....kkkfgk","..kkffhggk",".kfmhhggk.","kfhhcggk..",".kmmggk...","..kkk....."],
    ["....kk...","...kfmk..","..kfhhmk.",".kfhhcmk.","kfhhccgmk","kffhhggmk",".kmmggmk.","..kkkkk.."],
    ["......kk.","....kkhk.","...kfchk.","..kfhcgk.",".kfhhggk.","kfhhggk..","kmmggk...",".kkkk...."]
  ];
  const hazardColors=[
    {k:"#283e40",m:"#668357",g:"#77ad78",f:"#bad76f",h:"#eaf29b",c:"#fffada",halo:"rgba(177,235,123,.27)",tail:"#b6d685"},
    {k:"#542f42",m:"#aa4d4a",g:"#ec7652",f:"#ffae58",h:"#ffdf81",c:"#ffffe6",halo:"rgba(255,154,73,.34)",tail:"#ffae69"},
    {k:"#2b405b",m:"#527899",g:"#74b6d1",f:"#9ce9ed",h:"#d6ffff",c:"#fffef2",halo:"rgba(112,222,255,.32)",tail:"#93dcea"}
  ];
  function stamp(rows,pal){
    const c=document.createElement("canvas");c.width=Math.max(...rows.map(s=>s.length));c.height=rows.length;
    const h=smoothOff(c);rows.forEach((s,y)=>[...s].forEach((v,x)=>{if(pal[v])box(h,x,y,1,1,pal[v]);}));return c;
  }
  const sprites={},bolts=[];
  function prepareArt(){
    if(sprites.pistol)return;
    for(const k of Object.keys(glyphs))sprites[k]=stamp(glyphs[k],materials);
    hazardShapes.forEach((shape,i)=>{
      const c=document.createElement("canvas");c.width=19;c.height=21;const h=smoothOff(c),pal=hazardColors[i];
      box(h,4,16,12,2,"rgba(33,34,48,.43)");box(h,6,15,8,4,"rgba(28,32,46,.42)");
      box(h,3,5,14,7,pal.halo);box(h,5,3,10,11,pal.halo);
      h.drawImage(stamp(shape,pal),5,4);bolts.push(c);
    });
  }
  function icon(kind){
    const c=el("canvas","seasons-boss-icon");c.setAttribute("aria-hidden","true");c.width=27;c.height=12;
    const h=smoothOff(c),art=sprites[kind];h.drawImage(art,(27-art.width)>>1,(12-art.height)>>1);return c;
  }
  function open(idx,onDone,art) {
    const cfg=CHAPTERS[idx];if(!cfg){onDone?.(false);return;}
    if(document.getElementById("season-scene")?.open)return;
    prepareArt();
    const s=art.createDialog(cfg.name,onDone,false);
    const {root,head,main,foot,canvas,close}=s,g=smoothOff(canvas);
    const ground=document.createElement("canvas");
    const floor=art.arenaLayer(cfg.n), callbacks=new AbortController(), signal=callbacks.signal;
    const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal});
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const sound=(key,vol)=>window.__mdPlaySfx?.(key,vol);
    root.className="seasons-boss seasons-boss-rework seasons-boss-"+cfg.season;
    root.setAttribute("aria-label",cfg.name);root.style.setProperty("--arena-accent",cfg.accent);
    root.tabIndex=-1;main.className="seasons-boss-field";head.className="seasons-boss-top";foot.className="seasons-boss-bottom";
    canvas.className="seasons-boss-canvas";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Поле боя: "+cfg.place);
    const back=head.querySelector("button");back.textContent="Карта";back.setAttribute("aria-label","Выйти на карту");
    const who=el("b","seasons-boss-identity",cfg.name),health=el("div","seasons-boss-health");
    const phaseText=el("span","seasons-boss-phase"),hpNum=el("span","seasons-boss-counting");
    const bar=el("div","seasons-boss-hp");bar.setAttribute("role","progressbar");bar.setAttribute("aria-label","Здоровье босса");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax",String(MAX_HP));
    const segments=Array.from({length:3},()=>{const seg=el("span",""),fill=el("i","");seg.append(fill);bar.append(seg);return fill;});
    health.append(phaseText,who,hpNum,bar);
    const vitals=el("div","seasons-boss-vitals"),lifeLabel=el("small","seasons-boss-kicker","ПАРА"),lives=el("canvas","seasons-boss-life");
    lives.width=35;lives.height=7;lives.setAttribute("role","img");vitals.append(lifeLabel,lives);
    head.replaceChildren(vitals,health,back);
    const panel=el("section","seasons-boss-talk");panel.id="seasons-boss-talk";panel.setAttribute("aria-live","polite");panel.setAttribute("aria-atomic","true");
    const strap=el("small","seasons-boss-kicker"),quote=el("p","seasons-boss-quote"),speaker=el("strong",""),words=el("span","");
    const guide=el("small","seasons-boss-guide-line",(matchMedia("(pointer:coarse)").matches?"Касание: идти · Удерживай оружие для огня":"WASD: идти · Пробел: огонь")+" · Светлый проход безопасен");
    quote.append(speaker,words);panel.append(strap,quote,guide);
    const command=el("div","seasons-boss-command"),loadout=el("div","seasons-boss-loadout");
    const primary=el("button","seasons-boss-go"),skip=el("button","seasons-boss-skip");
    primary.type=skip.type="button";command.append(primary,skip);
    const info=el("div","seasons-boss-resources"),comboText=el("span",""),ammoText=el("span",""),period=el("small","seasons-boss-kicker"),meter=el("div","seasons-boss-meter"),meterFill=el("i","");
    meter.append(meterFill);info.append(period,ammoText,comboText,meter);
    const tools={};
    for(const [kind,label,key] of [["pistol","Пистолет","1"],["rifle","Автомат","2"],["combo","Комбо","3/Q"],["dash","Рывок","Shift"]]){
      const b=el("button","seasons-boss-tool"),text=el("span","",label),kbd=el("kbd","",key);
      b.type="button";b.dataset.action=kind;b.setAttribute("aria-label",label+" ("+kbd.textContent+")");
      b.append(kbd,icon(kind),text);tools[kind]=b;loadout.append(b);
    }
    const playHint=el("div","seasons-boss-playhint");playHint.setAttribute("aria-live","polite");foot.replaceChildren(panel,playHint,info,loadout,command);
    let W=416,H=208,zoom=1,ox=0,oy=0,raf=0,last=0,clock=0,sim=0,mode="intro",level=1,hp=MAX_HP;
    let hpStart=MAX_HP,life=MAX_LIFE,ammo=24,mag=MAG,reload=0,heat=0,coolDelay=0,vent=0,combo=0,weapon="pistol",shotCD=0,recoil=0,flash=0,trauma=0;
    let age=0,roundTime=0,attackIn=.7,pattern=null,spawnIn=1,seq=0,cycle=0,quick=false,victoryBeat=0;
    let hpRemember=MAX_HP,hpFlash=0,superT=0,superImpact=false,hintUntil=0,pistolHits=0;
    let lastHud="",splatterSerial=0,chain=0,chainTime=0,mult=1,held=null,pointer=null,path=null,walk=0;
    let active=true,moveX=0,moveY=-1,aimSide=-1,noise=(0x61c88647^idx)>>>0,roomW=0,roomH=0,roomDpr=0,topClear=0;
    const player={x:0,y:0,dir:"up",frame:0,inv:0,dash:0,dashCD:0,hit:0,kx:0,ky:0},boss={x:0,y:0,kx:0,ky:0};
    const keys=new Set(),shots=[],threats=[],puffs=[],scars=[],drops=[],lamps=[],numbers=[],texts=new Map();
    const mask=document.createElement("canvas");mask.width=52;mask.height=42;const mg=smoothOff(mask);
    const stats={pistol:0,rifle:0,combo:0,hits:0,pickups:0,casings:0,ribs:0,blood:0,defeatBursts:0,heavyStops:0,playerHits:0,crits:0,reloads:0,overheats:0};
    const random=()=>{noise=(Math.imul(noise,1664525)+1013904223)>>>0;return noise/4294967296;};
    function limits(){
      const top=Math.max(24, Math.min(H*.52, H*(H<162?.40:.36))),bottom=Math.max(top+9,H-Math.min(37,Math.max(18,55/(zoom/(roomDpr||1)))));
      return {left:PAIR_W/2,right:Math.max(PAIR_W,W-PAIR_W/2),top,bottom};
    }
    function positionBoss(){boss.x=W*.5+Math.sin(sim*(.56+.07*level))*(mode==="intro"?2:Math.min(W*.19,54));boss.y=Math.min(H*.56,Math.max(topClear,clamp(H*.30,Math.min(45,H*.33),Math.min(76,H*.45))))+Math.sin(sim*1.1)*2;}
    function resize(){
      const rect=main.getBoundingClientRect(),D=Math.min(4,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(!w||!h||w===roomW&&h===roomH&&D===roomDpr)return;
      const prevW=W,prevH=H,started=roomW>0;roomW=w;roomH=h;roomDpr=D;
      const cssZoom=Math.max(1,Math.floor(Math.min(w/344,h/140)));zoom=Math.max(1,Math.round(cssZoom*D));
      // Rasterize once at the native art resolution. CSS nearest-neighbor enlargement
      // avoids copying a multi-megapixel framebuffer on every high-DPI phone frame.
      W=Math.ceil(Math.round(w*D)/zoom);H=Math.ceil(Math.round(h*D)/zoom);
      canvas.width=ground.width=W;canvas.height=ground.height=H;g.imageSmoothingEnabled=false;
      canvas.style.width=(W*zoom/D)+"px";canvas.style.height=(H*zoom/D)+"px";
      topClear=(head.getBoundingClientRect().bottom-rect.top)*D/zoom+34;
      ox=Math.round((W-floor.width)/2);oy=Math.round((H-floor.height)*(H<floor.height?.12:.65));
      const bg=smoothOff(ground);
      // Mirror the outer scenery at native resolution. Extra sky or foreground uses its own edge row.
      for(let tile=Math.floor(-ox/floor.width);tile<=Math.floor((W-ox)/floor.width);tile++){
        const left=ox+tile*floor.width;bg.save();bg.translate(left+(tile%2?floor.width:0),0);bg.scale(tile%2?-1:1,1);
        if(oy>0)bg.drawImage(floor,0,0,floor.width,1,0,0,floor.width,oy);
        bg.drawImage(floor,0,oy);
        const bot=oy+floor.height;if(bot<H)bg.drawImage(floor,0,floor.height-8,floor.width,8,0,bot,floor.width,H-bot);bg.restore();
      }
      if(started){
        const sx=W/prevW,sy=H/prevH;
        for(const a of [player,...shots,...scars,...drops,...puffs,...lamps,...numbers]){a.x*=sx;a.y*=sy;if(a.land!==undefined)a.land*=sy;}
        // A rotated screen never inherits an attack whose route is no longer reachable.
        resetHazards(.22);
        if(path){path.x*=sx;path.y*=sy;}
      }else{player.x=W*.5;player.y=limits().bottom-5;}
      const lim=limits();player.x=clamp(player.x,lim.left,lim.right);player.y=clamp(player.y,lim.top,lim.bottom);
      positionBoss();root.dataset.pixelScale=String(zoom);
    }
    function placeObjects(){
      const r=limits(),span=r.bottom-r.top;lamps.length=0;drops.length=0;
      for(let i=0;i<3;i++)lamps.push({x:W*(.18+i*.32),y:r.top+span*(i%2?.34:.60),lit:false,glow:0,pulse:0});
      for(let i=0;i<3;i++)drops.push({x:W*(.28+i*.23),y:r.top+span*[.72,.87,.49][i],v:i});
    }
    function spawnDrop(){
      if(drops.length>=4)return;
      const r=limits(),i=cycle++%6;
      drops.push({x:W*(.13+[.17,.54,.33,.68,.08,.41][i]),y:r.top+(r.bottom-r.top)*(.23+.6*random()),v:cycle%3});
    }
    function clearInput(){keys.clear();pointer=null;path=null;held=null;}
    function resetHazards(rest){pattern=null;threats.length=0;attackIn=rest;}
    function clearBattle(){superImpact=false;shots.length=0;resetHazards(.55);clearInput();}
    function setMode(next){mode=next;age=0;clearInput();root.dataset.phase=next;lastHud="";}
    function reveal(kind){
      setMode(kind);const [who,line]=cfg[kind==="between"?(level===2?"two":"three"):kind];
      strap.textContent=({intro:cfg.place.toUpperCase()+" / ДО ВСТРЕЧИ",between:level===2?"ТРЕЩИНА / ФАЗА II":"ЯРОСТЬ / ФАЗА III",victory:"ПОСЛЕ БУРИ / ПОБЕДА",retry:"ПЕРЕДЫШКА / ЕЩЁ ПОПЫТКА"})[kind];
      speaker.textContent=who+": ";words.textContent=line;guide.hidden=kind!=="intro"&&kind!=="retry";panel.hidden=false;loadout.hidden=info.hidden=true;playHint.hidden=true;
      primary.hidden=false;skip.hidden=true;skip.removeAttribute("aria-label");
      primary.textContent=kind==="intro"?"Начать":kind==="retry"?"Повторить раунд":kind==="victory"?"Открыть главу":"В бой";
      primary.setAttribute("aria-describedby",panel.id);
      if(kind==="between"){skip.hidden=false;skip.textContent=level===2?"Раунд 3":"К развязке";skip.title="Сюжет без боя";}
      primary.focus({preventScroll:true});updateHud();
    }
    function storyControl(){
      const next=level===3?"К развязке":"Раунд "+(level+1);
      skip.replaceChildren(document.createTextNode("Сюжет"),el("span","seasons-boss-sr"," · "+next));
      skip.title="Перейти к сюжету без боя: "+next;skip.setAttribute("aria-label",skip.title);
    }
    function start(){
      if(mode==="retry"){
        hp=hpStart;life=MAX_LIFE;ammo=Math.max(ammo,24);mag=Math.min(MAG,ammo);reload=heat=coolDelay=vent=0;combo=Math.max(combo,20);chain=0;mult=1;
        player.x=W*.5;player.y=limits().bottom-5;placeObjects();
      }
      setMode("play");quick=false;roundTime=0;shotCD=0;resetHazards(.65);player.inv=.6;player.hit=player.kx=player.ky=0;
      panel.hidden=true;loadout.hidden=info.hidden=false;playHint.hidden=true;primary.hidden=true;skip.hidden=false;
      storyControl();hintUntil=0;root.focus({preventScroll:true});updateHud();
    }
    function updateHud(){
      const band=Math.min(4,Math.ceil(heat/25)),tag=[mode,level,hp,life,ammo,mag,!!reload,!!vent,band,combo,weapon,mult,stats.pickups].join(":");if(tag===lastHud)return;lastHud=tag;
      root.dataset.round=String(level);root.dataset.weapon=weapon;
      phaseText.textContent="ФАЗА "+ROMAN[level-1];hpNum.textContent=hp+" / "+MAX_HP;
      if(hp<hpRemember&&!reduce.matches){hpFlash=.15;health.classList.add("is-hit");}hpRemember=hp;
      bar.setAttribute("aria-valuenow",String(hp));
      segments.forEach((f,i)=>{f.style.transform="scaleX("+clamp(hp/(MAX_HP/3)-i,0,1)+")";});
      const lc=smoothOff(lives);lc.clearRect(0,0,35,7);for(let i=0;i<MAX_LIFE;i++)art.drawHeart(lc,i*9,0,1,i<life);
      lives.setAttribute("aria-label","Здоровье пары: "+life+" из "+MAX_LIFE);
      period.textContent=vent?"ОХЛАЖДЕНИЕ":reload?"ПЕРЕЗАРЯДКА":"БОЕЗАПАС";ammoText.textContent=mag+" / "+(ammo-mag);
      ammoText.title="В магазине / в запасе";comboText.textContent="Комбо "+combo+"%";meterFill.style.transform="scaleX("+combo/100+")";
      tools.combo.disabled=combo<100;tools.rifle.disabled=ammo===0;
      tools.rifle.dataset.loading=String(reload>0||vent>0);tools.rifle.style.setProperty("--heat-level",(band*25)+"%");
      tools.rifle.title=vent?"Автомат остывает":reload?"Смена магазина":"Автомат: короткие очереди меньше нагревают оружие";
      for(const k of ["pistol","rifle"])tools[k].setAttribute("aria-pressed",String(k===weapon));
    }
    function scar(x,y,size){
      const id=splatterSerial++;if(scars.length>=100)scars.shift();
      scars.push({x:clamp(x,1,W-3),y:clamp(y,1,H-2),size:Math.max(1,size|0),id});
    }
    function puff(x,y,kind,count,spread=1){
      for(let i=0;i<count;i++){
        const a=random()*TAU,r=(12+random()*52)*spread;
        if(puffs.length>=230)puffs.shift();
        puffs.push({x,y,vx:Math.cos(a)*r,vy:-12-Math.abs(Math.sin(a))*r,land:y+3+random()*15,life:.36+random()*.45,age:0,kind,seed:(random()*997)|0});
        if(kind==="blood")stats.blood++;if(kind==="bone")stats.ribs++;if(kind==="case")stats.casings++;
      }
    }
    function impact(intensity){if(!reduce.matches)trauma=Math.max(trauma,intensity);}
    function nextPhase(force=false){
      if(level===3){win();return;}
      if(force)hp=MAX_HP*(3-level)/3;
      level++;hpStart=hp;flash=.16;impact(.55);puff(boss.x,boss.y+3,"bone",level===3?9:5);
      puff(boss.x,boss.y,"blood",level===3?14:9);scar(boss.x,boss.y+17,4);player.inv=Math.max(player.inv,.40);
      ammo=Math.min(MAX_AMMO,ammo+3);if(!mag&&!reload)beginReload();combo=clamp(combo+8,0,100);sound("impact",.23);
      if(force){clearBattle();reveal("between");return;}
      // Earned transitions change the pattern, not the clock, held keys, shots or movement.
      resetHazards(.52);const [who,line]=cfg[level===2?"two":"three"];
      playHint.textContent=who+": "+line;hintUntil=roundTime+2.7;playHint.hidden=false;storyControl();updateHud();
    }
    function win(){
      if(mode==="victory")return;
      hp=0;clearBattle();victoryBeat=0;impact(.52);puff(boss.x,boss.y,"blood",13);puff(boss.x,boss.y,"bone",8);
      strafeEnd();reveal("victory");sound("ui_achievement",.43);
    }
    function strafeEnd(){held=null;player.dash=0;shotCD=0;}
    function floatText(x,y,value,role){
      if(numbers.length>=14)numbers.shift();
      numbers.push({x,y,value,role,age:0,dx:((stats.hits%3)-1)*6,life:role==="hero"?.83:.66});
    }
    function hurtBoss(dmg,kind,x,y,vx,vy){
      if(mode!=="play")return;
      stats.hits++;chain=chainTime>0?chain+1:1;chainTime=1.6;
      mult=clamp(1+Math.floor(chain/6),1,3);
      if(kind!=="combo")combo=clamp(combo+(kind==="pistol"?9:2),0,100);
      const crit=kind==="pistol"&&++pistolHits%5===0,loss=Math.min(hp,dmg*(crit?2:1));
      if(crit)stats.crits++;hp-=loss;flash=kind==="rifle"?.085:.15;
      const len=Math.hypot(vx,vy)||1,amount=crit?4:kind==="rifle"?1.5:2.7;
      boss.kx=vx/len*amount;boss.ky=vy/len*amount;
      floatText(boss.x+boss.kx*2+((stats.hits%3)-1)*7,boss.y-14,"-"+loss,crit?"crit":"boss");
      puff(x,y,"blood",crit?10:kind==="rifle"?3:6);if(level>1&&stats.hits%4===0)puff(x,y,"bone",2);
      if(stats.hits%2||kind==="combo")scar(x+random()*6-3,y+10+random()*9,kind==="combo"?4:2);
      if(kind==="combo"&&superImpact){superImpact=false;puff(x,y,"blood",11);puff(x,y,"bone",4);scar(x,y+15,4);}
      if(kind!=="rifle")impact(crit?.48:.31);
      if(hp<=0){win();return;}
      if(level<3&&hp<=MAX_HP*(3-level)/3){nextPhase();return;}
      updateHud();
    }
    function playerHit(fromX,fromY){
      if(mode!=="play"||player.inv>0||player.dash>0)return;
      const dx=player.x-fromX,dy=player.y-8-fromY,len=Math.hypot(dx,dy)||1;
      life--;stats.playerHits++;player.inv=1.12;player.hit=.18;player.kx=dx/len*78;player.ky=(dx||dy?dy/len:1)*78;
      chain=0;chainTime=0;mult=1;
      floatText(player.x,player.y-24,"-1 HP","hero");puff(player.x,player.y-8,"spark",7);impact(.48);sound("impact",.18);
      if(life<=0){clearBattle();strafeEnd();reveal("retry");}else updateHud();
    }
    function hand(side,dual){
      if(boss.x>player.x+8)aimSide=1;else if(boss.x<player.x-8)aimSide=-1;
      const arm=dual?side:aimSide;
      return {x:player.x+arm*17,y:player.y-10,arm};
    }
    function muzzle(kind,side,dual=false){
      const {x,y}=hand(side,dual),angle=Math.atan2(boss.y-y,boss.x-x);
      const reach=kind==="rifle"?17:11;
      return {x:x+Math.cos(angle)*reach,y:y+Math.sin(angle)*reach,angle};
    }
    function shot(kind,side,offset,delay=0){
      const gun=kind==="combo"?(side<0?"pistol":"rifle"):kind,at=muzzle(gun,side,kind==="combo"),angle=at.angle+offset,speed=kind==="combo"?375:kind==="pistol"?305:270;
      shots.push({x:at.x,y:at.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,kind,delay,ttl:2.6});
    }
    function beginReload(){
      if(ammo<=mag||mag>=MAG||reload>0)return;
      reload=1.18;stats.reloads++;updateHud();
    }
    function fire(kind){
      if(mode!=="play"||(kind!=="combo"&&shotCD>.001))return false;
      const x=player.x,y=player.y-12;
      if(kind==="combo"){
        if(combo<100)return false;combo=0;stats.combo++;shotCD=.40;recoil=.21;superT=.30;superImpact=true;
        for(let i=0;i<3;i++)for(const side of [-1,1])shot("combo",side,(i-1)*.025,i*.045);
        impact(.42);puff(x-8,y,"spark",6);puff(x+8,y,"spark",6);sound("burst",.27);
      }else if(kind==="rifle"){
        if(!ammo||!mag||reload>0||vent>0)return false;weapon="rifle";const count=Math.min(3,mag);ammo-=count;mag-=count;stats.rifle+=count;
        shotCD=.38;recoil=.13;heat=Math.min(100,heat+count*13);coolDelay=.30;
        if(heat>=99){vent=1.50;stats.overheats++;}
        for(let i=0;i<count;i++)shot("rifle",1,(i-1)*.028,i*.045);
        puff(x+10,y+1,"case",count,.6);sound("burst",.16);
        if(!mag)beginReload();if(!ammo)weapon="pistol";
      }else{
        weapon="pistol";shotCD=.53;recoil=.14;stats.pistol++;shot("pistol",-1,0);
        puff(x-10,y+1,"case",1,.65);sound("pistol",.22);
      }
      updateHud();return true;
    }
    function collect(a){
      stats.pickups++;ammo=Math.min(MAX_AMMO,ammo+6);if(!mag)beginReload();combo=clamp(combo+20,0,100);
      const unlit=lamps.filter(q=>!q.lit).sort((a1,b)=>Math.hypot(a1.x-a.x,a1.y-a.y)-Math.hypot(b.x-a.x,b.y-a.y))[0];
      if(unlit){unlit.lit=true;unlit.pulse=1;puff(unlit.x,unlit.y-18,"spark",9);}
      puff(a.x,a.y,"spark",8);sound("ui_pickup",.35);updateHud();
    }
    function dodge(){
      if(mode!=="play"||player.dashCD>0)return;player.dash=.18;player.dashCD=.82;player.inv=Math.max(player.inv,.31);
      if(!path&&![...keys].some(k=>moveKeys.has(k))){moveX=pattern?(player.x<pattern.center?1:-1):(player.x<W/2?1:-1);moveY=0;}
    }
    function movement(dt){
      const down=k=>keys.has(k);
      let dx=Number(down("ArrowRight")||down("KeyD"))-Number(down("ArrowLeft")||down("KeyA"));
      let dy=Number(down("ArrowDown")||down("KeyS"))-Number(down("ArrowUp")||down("KeyW"));
      let distance=Infinity;
      if(path&&!dx&&!dy){dx=path.x-player.x;dy=path.y-player.y;distance=Math.hypot(dx,dy);if(distance<1.6){dx=dy=0;path=null;}}
      const len=Math.hypot(dx,dy);if(len){moveX=dx/len;moveY=dy/len;}
      const moving=!!len||player.dash>0;
      if(moving){const sp=player.dash>0?242:WALK,step=Math.min(distance,sp*dt);
        player.x+=moveX*step;player.y+=moveY*step;walk+=dt*8;player.frame=1+Math.floor(walk)%3;
        player.dir=Math.abs(moveX)>Math.abs(moveY)?(moveX>0?"right":"left"):(moveY>0?"down":"up");
      }else{player.dir="up";player.frame=0;}
      player.x+=player.kx*dt;player.y+=player.ky*dt;
      const drag=Math.exp(-14*dt);player.kx*=drag;player.ky*=drag;
      const lim=limits();player.x=clamp(player.x,lim.left,lim.right);player.y=clamp(player.y,lim.top,lim.bottom);
      player.inv=Math.max(0,player.inv-dt);player.dash=Math.max(0,player.dash-dt);player.dashCD=Math.max(0,player.dashCD-dt);
      // The spirit floats above the floor; mere sprite overlap is not an unannounced attack.
      if(mode!=="play")return;
      for(let i=drops.length-1;i>=0;i--){const a=drops[i];if(Math.hypot(player.x-a.x,player.y-a.y)<11){drops.splice(i,1);collect(a);}}
    }
    // Each complete pattern owns one physical corridor. No second attack can cut
    // across it. Even from a wall the whole pair can walk inside before launch.
    function makePattern(){
      const r=limits(),half=GAP/2,step=12,mid=(r.left+r.right)/2;
      let sign=seq%2?1:-1;
      if(player.x<r.left+half+step)sign=1;else if(player.x>r.right-half-step)sign=-1;
      const center=r.right-r.left>=GAP?clamp(player.x+sign*(half+step),r.left+half,r.right-half):mid;
      const sideKind=["gust","heat","ice"][cfg.n],deck=level===1?["fan",sideKind,"wave"]:level===2?["fan",sideKind,"spiral","wave"]:["spiral","shock",sideKind,"fan","wave","shock"];
      const p={id:++seq,kind:deck[(seq-1)%deck.length],age:0,lead:LEAD[level-1],center,left:center-half,right:center+half,
        x:boss.x,y:boss.y,top:r.top-25,bottom:r.bottom+9,started:false,radius:0,front:0,plans:[]};
      p.front=p.top;
      if(["fan","wave","spiral"].includes(p.kind)){
        for(const [lo,hi] of [[3,p.left-9],[p.right+9,W-3]]){
          if(hi<lo)continue;
          const count=clamp(Math.ceil((hi-lo+1)/(level===1?24:19)),1,20);
          for(let j=0;j<count;j++){
            const to=lo+(hi-lo)*(j+.5)/count;
            const from=p.kind==="fan"?clamp(to*.52+.48*clamp(p.x,lo,hi),lo,hi):to;
            p.plans.push({lo,hi,from,to,phase:j*.83+(lo===3?0:Math.PI),delay:p.kind==="wave"?(j%3)*.07:p.kind==="spiral"?(j%4)*.045:0});
          }
        }
      }
      return p;
    }
    function flightX(p,b,u){
      const base=b.from+(b.to-b.from)*Math.min(u,1);
      const bend=p.kind==="spiral"?Math.sin(u*TAU*1.25+b.phase)*10*Math.min(u*4,1):p.kind==="wave"?Math.sin(u*TAU+b.phase)*3:0;
      return clamp(base+bend,b.lo,b.hi);
    }
    function frontY(p,x,v){
      return p.top+v*(level===1?58:level===2?66:76)+(p.kind==="gust"?Math.sin((x-p.center)*.048+v*3)*3:0);
    }
    function attacks(dt){
      if(!pattern){attackIn-=dt;if(attackIn<=0)pattern=makePattern();return;}
      const p=pattern,prev=Math.max(p.age-p.lead,0);p.age+=dt;
      if(p.age<p.lead)return;
      const t=p.age-p.lead,travel=level===1?67:level===2?78:89;
      if(!p.started){p.started=true;for(const plan of p.plans)threats.push({...plan,x:plan.from,y:p.top,px:plan.from,py:p.top,live:false,kind:cfg.n});}
      const outside=player.x<p.left||player.x>p.right,py=player.y-8;
      if(p.plans.length){
        for(let i=threats.length-1;i>=0;i--){
          const b=threats[i],v=t-b.delay;if(v<0)continue;
          b.live=true;b.px=b.x;b.py=b.y;b.y=p.top+v*travel;b.x=flightX(p,b,v*travel/Math.max(1,p.bottom-p.top));
          if(outside&&segmentHit(b.px,b.py,b.x,b.y,player.x,py,6)){playerHit(b.px,b.py);if(mode!=="play")return;}
          if(b.y>p.bottom+12)threats.splice(i,1);
        }
        if(!threats.length)resetHazards(.43);
      }else if(p.kind==="shock"){
        p.radius=8+t*92;
        const d=Math.hypot(player.x-p.x,py-p.y);
        if(outside&&d>=8+prev*92-4&&d<=p.radius+4)playerHit(p.x,p.y);
        if(mode==="play"&&p.radius>Math.hypot(Math.max(W-p.x,p.x),Math.max(p.bottom-p.y,p.y))+8)resetHazards(.44);
      }else if(p.kind==="heat"){
        if(outside&&t<.63)playerHit(clamp(player.x,p.left,p.right),player.y+3);
        if(mode==="play"&&t>.71)resetHazards(.46);
      }else{
        p.front=frontY(p,player.x,t);
        if(outside&&py>=frontY(p,player.x,prev)-5&&py<=p.front+5)playerHit(player.x,p.front-6);
        if(mode==="play"&&p.front>p.bottom+12)resetHazards(.45);
      }
    }
    function step(dt){
      sim+=dt;roundTime+=dt;positionBoss();movement(dt);if(mode!=="play")return;
      shotCD=Math.max(0,shotCD-dt);chainTime=Math.max(0,chainTime-dt);
      const prevBand=Math.ceil(heat/25),hadVent=vent>0;
      coolDelay=Math.max(0,coolDelay-dt);vent=Math.max(0,vent-dt);
      if(!coolDelay||hadVent)heat=Math.max(0,heat-dt*(hadVent?80:30));
      if(reload>0){reload=Math.max(0,reload-dt);if(!reload){mag=Math.min(MAG,ammo);updateHud();}}
      if(prevBand!==Math.ceil(heat/25)||hadVent!==!!vent)updateHud();
      if(!chainTime&&chain){chain=0;mult=1;updateHud();}
      spawnIn-=dt;if(spawnIn<=0){spawnDrop();spawnIn=3.0;}
      if(held){held.time+=dt;const k=held.key==="space"?weapon:held.key;fire(k);}
      for(let i=shots.length-1;i>=0;i--){const b=shots[i];if(b.delay>0){b.delay-=dt;continue;}
        const x=b.x,y=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.ttl-=dt;
        if(segmentHit(x,y,b.x,b.y,boss.x,boss.y,19)){
          shots.splice(i,1);hurtBoss(b.kind==="pistol"?12:b.kind==="rifle"?4:9,b.kind,b.x,b.y,b.vx,b.vy);
          if(mode!=="play")return;
        }else if(b.ttl<=0||b.x<0||b.y<0||b.x>W||b.y>H)shots.splice(i,1);
      }
      attacks(dt);
    }
    function particles(dt){
      for(let i=numbers.length-1;i>=0;i--){const n=numbers[i];n.age+=dt;if(n.age>=n.life)numbers.splice(i,1);}
      player.hit=Math.max(0,player.hit-dt);const drag=Math.exp(-18*dt);boss.kx*=drag;boss.ky*=drag;
      for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.age+=dt;p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.kind==="spark"?123:218)*dt;
        if(p.y>=p.land&&p.vy>0){if(p.kind==="blood"&&p.seed%3===0)scar(p.x,p.land,1+p.seed%2);puffs.splice(i,1);}
        else if(p.life<=0)puffs.splice(i,1);
      }
      for(const l of lamps){l.pulse=Math.max(0,l.pulse-dt);l.glow=clamp(l.glow+(l.lit?dt*4:0),0,1);}
    }
    const bonePalette={i:"#3c2631",s:"#6b1a22",r:"#a22f43",d:"#d14a51",b:"#9e867d",m:"#dfd3be",h:"#fff8e6"};
    const rib=stamp([
      ".............ii...","............ihmi..","...isssii..ihmbi..","..isrrrssiiihmbi..",
      ".isrdrrrsiihmbi...","isrrshhhhmmmbi....","irsihmmmmbbii.....","irsibbbbiii.......",
      ".irssii...ii......",".issrsi..ihmi.....","..issiiihmbi......","..ishhhmmmi.......",
      "..iimmbbii........","...irssi..........","...idrsi..........","....iri...........","....d............."
    ],bonePalette);
    const spine=stamp([".ii..","ihmi.","ibbi.","isri.",".ihmi",".ibbi",".isri","ihmi.","ibbi.",".ii.."],bonePalette);
    function armor(t){
      if(level<2)return;
      const bob=reduce.matches?0:[0,-1,-2,0][Math.floor(t*5)%4],side=cfg.n===1?-1:1;
      g.save();g.translate(Math.round(boss.x),Math.round(boss.y)+bob+(cfg.n===1?4:2));g.scale(side,1);
      g.drawImage(rib,-4,-7);
      if(level===3){g.save();g.scale(-1,1);g.drawImage(rib,-2,-5);g.restore();g.drawImage(spine,-2,-4);}
      if(flash>.08){box(g,3,-2,3,1,"#fff8e6");box(g,6,-3,2,1,"#fff8e6");}g.restore();
    }
    function boltDraw(x,y,dx,dy,kind){
      const len=Math.hypot(dx,dy)||1,nx=dx/len,ny=dy/len,p=hazardColors[kind];
      // The ground contact shadow stays vertical; only the three-part tail follows velocity.
      box(g,x-11*nx,y-11*ny,2,1,p.tail);box(g,x-8*nx-1,y-8*ny,3,2,p.m);
      box(g,x-5*nx-1,y-5*ny-1,3,3,p.f);g.drawImage(bolts[kind],Math.round(x)-9,Math.round(y)-8);
    }
    function limitToDanger(p){
      g.beginPath();g.rect(0,0,Math.max(0,p.left),H);g.rect(p.right,0,Math.max(0,W-p.right),H);g.clip();
    }
    function drawPattern(){
      if(!pattern)return;
      const p=pattern,r=limits(),warn=!p.started,top=Math.floor(r.top-17),end=Math.ceil(p.bottom);
      if(warn){
        box(g,p.left,top,GAP,end-top,"rgba(116,204,163,.16)");
        g.save();limitToDanger(p);box(g,0,top,W,end-top,"rgba(111,47,63,.12)");
        const hi=cfg.light;
        if(p.kind==="shock"){for(let j=0;j<12;j++){const a=j*TAU/12;box(g,p.x+Math.cos(a)*17,p.y+Math.sin(a)*17,3,2,hi);}}
        else if(p.plans.length){for(const b of p.plans){const xx=b.from,yy=p.top+9;box(g,xx-2,yy-2,5,1,hi);box(g,xx-1,yy,3,2,hi);}}
        else{for(let x=3;x<W;x+=13){box(g,x,top+3,4,1,hi);box(g,x+1,top+5,2,2,hi);}}
        g.restore();
      }
      for(const [x,dir] of [[p.left,1],[p.right,-1]]){
        for(let y=top+4;y<=end-4;y+=warn?10:17){box(g,x,y,1,warn?5:3,warn?"#315a58":"rgba(44,79,80,.72)");box(g,x+dir,y,1,warn?4:2,warn?"#dcf7c5":"rgba(207,239,195,.65)");}
        if(warn){const ax=x+dir*6,ay=clamp(player.y-3,top+7,end-6);stroke(g,ax-dir*3,ay-3,ax,ay,"#24494a",2);stroke(g,ax,ay,ax-dir*3,ay+3,"#24494a",2);box(g,ax-dir,ay,2,2,"#f9ffcd");}
      }
      if(warn||p.plans.length)return;
      const t=p.age-p.lead;g.save();limitToDanger(p);
      if(p.kind==="shock"){
        const rad=p.radius,n=Math.max(9,Math.ceil(TAU*rad/7));
        for(let j=0;j<n;j++){const a=j*TAU/n,dx=Math.cos(a),dy=Math.sin(a),x=p.x+dx*rad,y=p.y+dy*rad;
          if(x< -7||x>W+7||y<0||y>end+5||x>p.left+6&&x<p.right-6)continue;
          boltDraw(x,y,dx,dy,cfg.n);}
      }else if(p.kind==="heat"){
        box(g,0,top,W,end-top,"rgba(211,77,49,.46)");
        for(let x=3;x<W;x+=14){if(x>p.left+5&&x<p.right-5)continue;
          const yy=top+((x*3+Math.floor(t*78))%Math.max(1,end-top));
          box(g,x+1,top,2,end-top,"rgba(255,191,96,.44)");boltDraw(x,yy,0,-1,1);}
      }else{
        for(let x=1;x<W+6;x+=8){if(x>p.left+6&&x<p.right-6)continue;
          boltDraw(x,frontY(p,x,t),p.kind==="gust"?.4:0,1,cfg.n);}
      }g.restore();
    }
    function weaponArt(){
      for(const side of superT>0?[-1,1]:[weapon==="rifle"?1:-1]){
        const kind=superT>0?(side<0?"pistol":"rifle"):weapon,art=sprites[kind],at=hand(side,superT>0),angle=muzzle(kind,side,superT>0).angle;
        const kick=reduce.matches?0:Math.round(Math.min(1,recoil/.14)*2);
        box(g,at.x+(at.arm>0?-3:0),at.y+1,4,2,cfg.season==="winter"?"#88675e":"#ae8067");
        g.save();g.translate(Math.round(at.x),Math.round(at.y));
        g.rotate(angle);if(Math.cos(angle)<0)g.scale(1,-1);g.translate(-kick,0);
        const hx=kind==="rifle"?8:4;g.drawImage(art,-hx,-3);
        box(g,0,2,3,2,cfg.season==="winter"?"#a77d68":"#d4a080");
        if(recoil>.085){const tip=art.width-hx;box(g,tip,-2,3,3,"#ffa752");box(g,tip+2,-1,3,1,"#fff2a1");}
        g.restore();
      }
    }
    function heroes(t){
      const dir=mode==="play"?player.dir:"down",frame=mode==="play"?player.frame:0;
      if(player.hit>0){
        mg.clearRect(0,0,mask.width,mask.height);art.couple(mg,26,32,cfg.season,dir,frame,0,0,t);
        mg.save();mg.globalCompositeOperation="source-atop";mg.fillStyle=player.hit>.105?"rgba(255,245,230,.86)":"rgba(231,71,82,.70)";
        mg.fillRect(0,0,mask.width,mask.height);mg.restore();g.drawImage(mask,Math.round(player.x)-26,Math.round(player.y)-32);
      }else{
        g.save();if(mode==="play"&&player.inv>0&&!reduce.matches&&Math.floor(player.inv*10)%2)g.globalAlpha=.57;
        art.couple(g,player.x,player.y,cfg.season,dir,frame,0,0,t);g.restore();
      }
      if(mode==="play")weaponArt();
    }
    function numberStamp(n){
      const key=n.role+":"+n.value;if(texts.has(key))return texts.get(key);
      const c=document.createElement("canvas"),h=smoothOff(c),font='10px "MinecraftPixel",monospace';
      h.font=font;c.width=Math.ceil(Math.max(h.measureText(n.value).width,n.role==="crit"?h.measureText("CRIT!").width:0))+6;c.height=n.role==="crit"?23:13;
      h.imageSmoothingEnabled=false;h.font=font;h.textAlign="center";h.textBaseline="top";
      const line=(s,y,color)=>{const x=c.width>>1;h.fillStyle="#302332";for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])h.fillText(s,x+dx,y+dy);h.fillStyle=color;h.fillText(s,x,y);};
      if(n.role==="crit")line("CRIT!",1,"#ffcf70");
      line(n.value,n.role==="crit"?11:1,n.role==="hero"?"#ffafb1":"#fff7dd");texts.set(key,c);return c;
    }
    function drawNumbers(){
      for(const n of numbers){const c=numberStamp(n),rise=reduce.matches?0:n.age*19;
        const x=clamp(Math.round(n.x+n.dx*n.age-c.width/2),1,W-c.width-1),y=clamp(Math.round(n.y-4-rise-c.height),Math.max(1,topClear-33),H-c.height);
        g.save();g.globalAlpha=Math.min(1,(n.life-n.age)*6);g.drawImage(c,x,y);g.restore();}
    }
    function draw(t){
      g.save();
      if(trauma>.01&&!reduce.matches){g.drawImage(ground,0,0);const a=trauma*trauma*3;g.translate(Math.round(Math.sin(clock*80)*a),Math.round(Math.cos(clock*67)*a));}
      g.drawImage(ground,0,0);
      g.save();g.translate(ox,oy);art.ambient(g,cfg.n,t);g.restore();
      for(const q of scars){const w=q.size;box(g,q.x-w,q.y,w*2+1,1,"#723b4d");box(g,q.x-w+1,q.y-1,w+1,1,"#9f4b54");if(q.id%2)box(g,q.x+w+2,q.y+1,1,1,"#83424c");}
      drawPattern();
      const paintLamp=l=>art.lantern(g,l,t);
      lamps.filter(l=>l.y<=player.y).forEach(paintLamp);
      if(mode!=="victory"||age<.8){
        g.save();if(mode==="victory")g.globalAlpha=clamp(1-age/.8,0,1);
        if(!reduce.matches)g.translate(Math.round(boss.kx),Math.round(boss.ky));
        art.spirit(g,cfg.n,boss.x,boss.y,t,level>1||!!pattern&&!pattern.started,flash*(reduce.matches?.85:3),-1);armor(t);g.restore();
      }
      for(const a of drops)art.loot(g,cfg.n,a.x,a.y,t,a.v,true);
      if(path&&mode==="play"){const xx=path.x,yy=path.y;for(const k of [-1,1]){stroke(g,xx+k*3,yy,xx+k*6,yy,cfg.light);box(g,xx,yy+k*3,1,2,cfg.light);}}
      if(player.dash>0)for(let i=0;i<4;i++)stroke(g,player.x-moveX*(4+i*3)-3,player.y-moveY*(4+i*3)-3+i,player.x-moveX*(4+i*3)+2,player.y-moveY*(4+i*3)-4+i,"#fcf5c2");
      heroes(t);
      lamps.filter(l=>l.y>player.y).forEach(paintLamp);
      for(const b of shots){if(b.delay>0)continue;const q=b.kind==="combo"?8:b.kind==="rifle"?4:6,k=q/(Math.hypot(b.vx,b.vy)||1);
        stroke(g,b.x-b.vx*k,b.y-b.vy*k,b.x,b.y,b.kind==="combo"?"#c37e84":"#8a693e",2);
        stroke(g,b.x-b.vx*k*.75,b.y-b.vy*k*.75,b.x,b.y,b.kind==="rifle"?"#ffe298":"#fff7cb");}
      if(threats.length&&pattern){g.save();limitToDanger(pattern);
        for(const a of threats){if(a.live)boltDraw(a.x,a.y,a.x-a.px,a.y-a.py||1,a.kind);}g.restore();}
      for(const p of puffs){
        if(p.kind==="blood"){box(g,p.x,p.y,2+p.seed%2,2,p.seed%2?"#9d3b53":"#c75b62");box(g,p.x,p.y,1,1,"#de7b73");}
        else if(p.kind==="bone"){const dir=p.seed%2?1:-1;stroke(g,p.x,p.y,p.x+dir*3,p.y-2,"#846b68",2);stroke(g,p.x,p.y,p.x+dir*3,p.y-2,"#ffeace");box(g,p.x-1,p.y,2,2,"#eedcc1");}
        else if(p.kind==="case"){box(g,p.x,p.y,2,1,"#8e683f");box(g,p.x+1,p.y-1,1,2,"#efd18a");}
        else{box(g,p.x,p.y,p.seed%3===0?3:1,1,cfg.light);box(g,p.x,p.y-1,1,3,cfg.accent);}
      }
      drawNumbers();g.restore();
    }
    function announceState(){
      // Same read-only diagnostic contract as the legacy map playtest; no combat controls here.
      window.__seasonState={idx,round:level,phase:mode,playing:mode==="play",won:mode==="victory",hp:life,
        bossHP:hp,maxBossHP:MAX_HP,px:player.x,py:player.y,boss:{x:boss.x,y:boss.y},weapon,ammo,multiplier:mult,
        score:stats.pickups,target:lamps.length,items:drops.map(({x,y})=>({x,y})),
        lanterns:lamps.filter(l=>l.lit).length,armor:level-1,floorSpots:scars.length,particles:puffs.length,
        bullets:threats.length,hazards:pattern&&!pattern.plans.length?1:0,shockwaves:pattern?.kind==="shock"?1:0,pixelScale:zoom,world:[W,H],
        pattern:pattern?{id:pattern.id,kind:pattern.kind,age:pattern.age,lead:pattern.lead,active:pattern.started,left:pattern.left,right:pattern.right}:null,
        pairWidth:PAIR_W,walkSpeed:WALK,simTime:sim,inv:player.inv,dash:player.dash,dashCooldown:player.dashCD,playerFlash:player.hit,bossFlash:flash,bossRecoil:[boss.kx,boss.ky],
        magazine:mag,reload,heat,vent,damagePops:numbers.map(n=>n.value),
        ...stats,combo,combosFired:stats.combo};
    }
    function frame(ts){
      if(!active||!root.open)return;
      if(window.devicePixelRatio!==roomDpr&&roomDpr<4)resize();
      const dt=document.hidden?0:clamp((ts-(last||ts))/1000,0,.10);last=ts;
      age+=dt;clock+=dt;superT=Math.max(0,superT-dt);
      if(hpFlash>0){hpFlash=Math.max(0,hpFlash-dt);if(!hpFlash)health.classList.remove("is-hit");}
      flash=Math.max(0,flash-dt);trauma=Math.max(0,trauma-dt*2.7);recoil=Math.max(0,recoil-dt);
      // Substeps preserve swept collisions on slower displays; hits never withhold game time.
      if(mode==="play"){const n=Math.max(1,Math.ceil(dt*60));for(let i=0;i<n&&mode==="play";i++)step(dt/n);}
      else if(mode==="intro"){sim+=dt;positionBoss();}
      if(mode==="play"&&!playHint.hidden){
        if(roundTime>hintUntil)playHint.hidden=true;
        else{const side=player.x<W*.5?"right":"left";if(playHint.dataset.side!==side)playHint.dataset.side=side;}
      }
      if(mode==="between"&&level===3&&quick&&age>4.5)win();
      if(mode==="victory"&&victoryBeat<4&&age>=victoryBeat*.18){
        const x=boss.x+[0,-13,11,3][victoryBeat],y=boss.y+[2,-8,0,-13][victoryBeat];
        puff(x,y,"spark",11);puff(x,y,"blood",8);puff(x,y,"bone",4);scar(x,y+21,4);
        if(!reduce.matches)trauma=Math.max(trauma,.32);
        stats.defeatBursts++;victoryBeat++;
      }
      particles(dt);draw(reduce.matches?0:clock);announceState();raf=requestAnimationFrame(frame);
    }
    function skipRound(){
      if(mode!=="play"&&mode!=="between")return;quick=true;
      if(level<3)nextPhase(true);else win();
    }
    listen(primary,"click",()=>{if(mode==="victory")close(true);else if(["intro","between","retry"].includes(mode))start();});
    listen(skip,"click",skipRound);
    const moveKeys=new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS"]);
    listen(root,"keydown",e=>{
      if(mode!=="play"||e.ctrlKey||e.altKey||e.metaKey)return;
      if(moveKeys.has(e.code)){e.preventDefault();keys.add(e.code);path=null;return;}
      if(e.code==="Space"&&e.target.closest?.("button")&&e.target!==tools.pistol&&e.target!==tools.rifle)return;
      if(!["Space","Digit1","Digit2","Digit3","KeyQ","ShiftLeft","ShiftRight"].includes(e.code))return;
      e.preventDefault();if(e.repeat)return;
      if(e.code==="Space"){held={key:"space",time:0,id:"keyboard"};fire(weapon);}
      else if(e.code==="Digit1"||e.code==="Digit2"){const k=e.code==="Digit1"?"pistol":"rifle";if(k==="rifle"&&!ammo)return;weapon=k;fire(k);updateHud();}
      else if(e.code==="Digit3"||e.code==="KeyQ")fire("combo");else dodge();
    });
    listen(root,"keyup",e=>{keys.delete(e.code);if(e.code==="Space"&&held?.id==="keyboard"){held=null;e.preventDefault();}});
    function startTool(k,id){
      if(mode!=="play")return;
      if(k==="combo")fire(k);else if(k==="dash")dodge();
      else{weapon=k;held={key:k,time:0,id};fire(k);updateHud();}
    }
    for(const [k,b] of Object.entries(tools)){
      listen(b,"pointerdown",e=>{if(e.button!==0||b.disabled)return;e.preventDefault();b.setPointerCapture(e.pointerId);startTool(k,e.pointerId);});
      const release=e=>{if(held?.id===e.pointerId)held=null;};
      for(const event of ["pointerup","pointercancel","lostpointercapture"])listen(b,event,release);
      listen(b,"click",e=>{if(e.detail!==0||mode!=="play")return;if(k==="dash"){dodge();return;}if(k!=="combo"){weapon=k;updateHud();}fire(k);});
    }
    function target(e){const rect=canvas.getBoundingClientRect(),r=limits();
      return {x:clamp((e.clientX-rect.left)*W/rect.width,r.left,r.right),
        y:clamp((e.clientY-rect.top)*H/rect.height,r.top,r.bottom)};
    }
    listen(canvas,"pointerdown",e=>{if(mode!=="play"||pointer!==null||e.button!==0)return;e.preventDefault();root.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture(pointer);path=target(e);});
    listen(canvas,"pointermove",e=>{if(mode==="play"&&pointer===e.pointerId)path=target(e);});
    listen(canvas,"pointerup",e=>{if(pointer===e.pointerId)pointer=null;});
    listen(canvas,"pointercancel",e=>{if(pointer===e.pointerId){pointer=null;path=null;}});
    listen(window,"blur",()=>{clearInput();last=0;});
    listen(document,"visibilitychange",()=>{clearInput();last=0;});
    listen(window,"resize",resize);const observer=typeof ResizeObserver==="function"?new ResizeObserver(resize):null;observer?.observe(main);
    s.setBeforeClose(()=>{active=false;cancelAnimationFrame(raf);callbacks.abort();observer?.disconnect();clearInput();delete window.__seasonState;});
    document.fonts?.ready.then(()=>{if(active)texts.clear();});
    resize();placeObjects();reveal("intro");draw(0);announceState();raf=requestAnimationFrame(frame);
    return {close:()=>close(false)};
  }
  window.BossArena=Object.freeze({open});
})();
