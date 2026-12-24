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
  const ROMAN=["I","II","III"], TAU=Math.PI*2, MAX_HP=300, MAX_AMMO=36, MAX_LIFE=4;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  function stroke(g,x,y,xx,yy,c,width=1) {
    x=Math.round(x);y=Math.round(y);xx=Math.round(xx);yy=Math.round(yy);
    const dx=Math.abs(xx-x),sx=x<xx?1:-1,dy=-Math.abs(yy-y),sy=y<yy?1:-1;
    let err=dx+dy;
    for(;;){box(g,x,y,width,width,c);if(x===xx&&y===yy)break;const e=err*2;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
  }
  function arc(g,x,y,r,c,width=1,a=0,b=TAU){
    const steps=Math.max(8,Math.ceil((b-a)*r/3));
    let px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
    for(let i=1;i<=steps;i++){const t=a+(b-a)*i/steps,xx=x+Math.cos(t)*r,yy=y+Math.sin(t)*r;stroke(g,px,py,xx,yy,c,width);px=xx;py=yy;}
  }
  function el(tag,cls,value) {const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;}
  function smoothOff(canvas){const g=canvas.getContext("2d");g.imageSmoothingEnabled=false;return g;}
  function segmentHit(x0,y0,x1,y1,x,y,r){
    const dx=x1-x0,dy=y1-y0,u=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1);
    return (x0+u*dx-x)**2+(y0+u*dy-y)**2<r*r;
  }
  const glyphs={
    pistol:[".............","..wwwwwwwwww.",".wwssssssssw.","...ggwwww....","...gg.w......","..ggw........","..ww........."],
    rifle:["........s....",".....wwwwwwww","..wwwsssssww.","wwsssggww....","www.ggw.ss...","w...ww...ss..","............."],
    combo:["......a......",".....aa..a...","....aa..aa...","...aaaaaa....",".....aa......","....aa.......","...a........."],
    dash:[".......a.....","...a...aa....","..aa....aa...","aaaaaaa..aa..","..aa....aa...","...a...aa....",".......a....."]
  };
  function icon(kind){
    const c=el("canvas","seasons-boss-icon");c.setAttribute("aria-hidden","true");c.width=13;c.height=7;
    const g=smoothOff(c),pal={w:"#fff1ca",s:"#9fbdc2",g:"#c28c69",a:"#f4c976"};
    glyphs[kind].forEach((row,y)=>[...row].forEach((ch,x)=>{if(pal[ch])box(g,x,y,1,1,pal[ch]);}));return c;
  }
  function open(idx,onDone,art) {
    const cfg=CHAPTERS[idx];if(!cfg){onDone?.(false);return;}
    if(document.getElementById("season-scene")?.open)return;
    const s=art.createDialog(cfg.name,onDone,false);
    const {root,head,main,foot,canvas,close}=s, out=smoothOff(canvas);
    const scene=document.createElement("canvas"),g=smoothOff(scene),ground=document.createElement("canvas");
    const floor=art.arenaLayer(cfg.n), callbacks=new AbortController(), signal=callbacks.signal;
    const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal});
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const sound=(key,vol)=>window.__mdPlaySfx?.(key,vol);
    root.className="seasons-boss seasons-boss-rework seasons-boss-"+cfg.season;
    root.setAttribute("aria-label",cfg.name);root.style.setProperty("--arena-accent",cfg.accent);
    root.tabIndex=-1;main.className="seasons-boss-field";head.className="seasons-boss-top";foot.className="seasons-boss-bottom";
    canvas.className="seasons-boss-canvas";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Поле боя: "+cfg.place);
    const back=head.querySelector("button");back.textContent="Выйти";back.setAttribute("aria-label","Выйти из встречи");
    const who=el("div","seasons-boss-id"),month=el("small","seasons-boss-kicker",cfg.month+" / ВСТРЕЧА 0"+(cfg.n+1)),name=el("b","seasons-boss-identity",cfg.name);
    who.append(month,name);
    const health=el("div","seasons-boss-health"),captions=el("div","seasons-boss-captions"),phaseText=el("span",""),hpNum=el("span","");
    captions.append(phaseText,hpNum);
    const bar=el("div","seasons-boss-hp");bar.setAttribute("role","progressbar");bar.setAttribute("aria-label","Здоровье босса");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax",String(MAX_HP));
    const segments=Array.from({length:3},()=>{const seg=el("span",""),fill=el("i","");seg.append(fill);bar.append(seg);return fill;});
    health.append(captions,bar);
    const vitals=el("div","seasons-boss-vitals"),lifeLabel=el("small","seasons-boss-kicker","ПАРА"),lives=el("canvas","seasons-boss-life");
    lives.width=35;lives.height=7;lives.setAttribute("role","img");vitals.append(lifeLabel,lives);
    head.replaceChildren(who,health,vitals,back);
    const panel=el("section","seasons-boss-talk");panel.id="seasons-boss-talk";panel.setAttribute("aria-live","polite");panel.setAttribute("aria-atomic","true");
    const strap=el("small","seasons-boss-kicker"),quote=el("p","seasons-boss-quote"),speaker=el("strong",""),words=el("span","");
    quote.append(speaker,words);panel.append(strap,quote);
    const command=el("div","seasons-boss-command"),loadout=el("div","seasons-boss-loadout");
    const primary=el("button","seasons-boss-go"),skip=el("button","seasons-boss-skip");
    primary.type=skip.type="button";command.append(primary,skip);
    const info=el("div","seasons-boss-resources"),comboText=el("span",""),ammoText=el("span",""),period=el("small","seasons-boss-kicker"),meter=el("div","seasons-boss-meter"),meterFill=el("i","");
    meter.append(meterFill);info.append(period,ammoText,comboText,meter);
    const tools={};
    for(const [kind,label,key] of [["pistol","Пистолет","1"],["rifle","Автомат","2"],["combo","Комбо","Q"],["dash","Рывок","Shift"]]){
      const b=el("button","seasons-boss-tool"),text=el("span","",label),kbd=el("kbd","",key);
      b.type="button";b.dataset.action=kind;b.setAttribute("aria-label",label+" ("+kbd.textContent+")");
      b.append(icon(kind),text,kbd);tools[kind]=b;loadout.append(b);
    }
    const playHint=el("div","seasons-boss-playhint");foot.replaceChildren(panel,playHint,info,loadout,command);
    let W=416,H=208,zoom=1,ox=0,oy=0,raf=0,last=0,clock=0,sim=0,mode="intro",level=1,hp=MAX_HP;
    let hpStart=MAX_HP,life=MAX_LIFE,ammo=24,combo=0,weapon="pistol",shotCD=0,recoil=0,flash=0,trauma=0,freeze=0;
    let age=0,roundTime=0,attackIn=1.1,specialIn=3.0,waveIn=4,spawnIn=1,seq=0,cycle=0,quick=false,victoryBeat=0;
    let hpRemember=MAX_HP,hpFlash=0,superT=0,superImpact=false;
    let lastHud="",splatterSerial=0,chain=0,chainTime=0,mult=1,held=null,pointer=null,path=null,walk=0;
    let active=true,moveX=0,moveY=-1,noise=(0x61c88647^idx)>>>0,roomW=0,roomH=0,roomDpr=0,topClear=0;
    const player={x:0,y:0,dir:"up",frame:0,inv:0,dash:0,dashCD:0},boss={x:0,y:0};
    const keys=new Set(),shots=[],threats=[],warnings=[],rings=[],walls=[],puffs=[],scars=[],drops=[],lamps=[];
    const stats={pistol:0,rifle:0,combo:0,hits:0,pickups:0,casings:0,ribs:0,blood:0,defeatBursts:0,heavyStops:0};
    const random=()=>{noise=(Math.imul(noise,1664525)+1013904223)>>>0;return noise/4294967296;};
    function limits(){
      const top=Math.max(24, Math.min(H*.52, H*(H<162?.40:.36))),bottom=Math.max(top+9,H-Math.min(37,Math.max(18,55/(zoom/(roomDpr||1)))));
      return {left:16,right:Math.max(32,W-16),top,bottom};
    }
    function positionBoss(){boss.x=W*.5+Math.sin(sim*(.56+.07*level))*(mode==="intro"?2:Math.min(W*.19,54));boss.y=Math.min(H*.56,Math.max(topClear,clamp(H*.30,Math.min(45,H*.33),Math.min(76,H*.45))))+Math.sin(sim*1.1)*2;}
    function resize(){
      const rect=main.getBoundingClientRect(),D=Math.min(4,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(!w||!h||w===roomW&&h===roomH&&D===roomDpr)return;
      const prevW=W,prevH=H,started=roomW>0;roomW=w;roomH=h;roomDpr=D;
      const cssZoom=Math.max(1,Math.floor(Math.min(w/344,h/140)));zoom=Math.max(1,Math.round(cssZoom*D));
      canvas.width=Math.round(w*D);canvas.height=Math.round(h*D);out.imageSmoothingEnabled=false;
      topClear=(head.getBoundingClientRect().bottom-rect.top)*D/zoom+34; W=Math.ceil(canvas.width/zoom);H=Math.ceil(canvas.height/zoom);scene.width=ground.width=W;scene.height=ground.height=H;g.imageSmoothingEnabled=false;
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
        for(const a of [player,...shots,...threats,...warnings,...rings,...scars,...drops,...puffs,...lamps]){a.x*=sx;a.y*=sy;if(a.land!==undefined)a.land*=sy;}
        for(const a of walls){a.x*=sx;a.y*=sy;a.gap*=a.kind==="ice"?sy:sx;}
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
    function clearBattle(){superImpact=false;shots.length=threats.length=warnings.length=rings.length=walls.length=0;clearInput();}
    function setMode(next){mode=next;age=0;clearInput();root.dataset.phase=next;lastHud="";}
    function reveal(kind){
      setMode(kind);const [who,line]=cfg[kind==="between"?(level===2?"two":"three"):kind];
      strap.textContent=({intro:cfg.place.toUpperCase()+" / ДО ВСТРЕЧИ",between:level===2?"ТРЕЩИНА / ФАЗА II":"ЯРОСТЬ / ФАЗА III",victory:"ПОСЛЕ БУРИ / ПОБЕДА",retry:"ПЕРЕДЫШКА / ЕЩЁ ПОПЫТКА"})[kind];
      speaker.textContent=who+": ";words.textContent=line;panel.hidden=false;loadout.hidden=info.hidden=true;playHint.hidden=true;
      primary.hidden=false;skip.hidden=true;
      primary.textContent=kind==="intro"?"Начать":kind==="retry"?"Повторить раунд":kind==="victory"?"Открыть главу":"В бой";
      primary.setAttribute("aria-describedby",panel.id);
      if(kind==="between"){skip.hidden=false;skip.textContent=level===2?"Раунд 3":"К развязке";skip.title="Сюжет без боя";}
      primary.focus({preventScroll:true});updateHud();
    }
    function start(){
      if(mode==="retry"){
        hp=hpStart;life=MAX_LIFE;ammo=Math.max(ammo,24);combo=Math.max(combo,20);chain=0;mult=1;
        player.x=W*.5;player.y=limits().bottom-5;placeObjects();
      }
      setMode("play");quick=false;roundTime=0;shotCD=0;attackIn=.70;specialIn=2.2;waveIn=3.1;player.inv=.75;
      panel.hidden=true;loadout.hidden=info.hidden=false;playHint.hidden=false;primary.hidden=true;skip.hidden=false;
      skip.textContent=level===3?"К развязке":"Раунд "+(level+1);skip.title="Сюжет без боя: пропустить текущую часть боя";
      playHint.textContent=(navigator.maxTouchPoints?"Касание: идти":"WASD: идти · Пробел: огонь")+" / "+cfg.mission;
      root.focus({preventScroll:true});updateHud();
    }
    function updateHud(){
      const tag=[mode,level,hp,life,ammo,combo,weapon,mult,stats.pickups].join(":");if(tag===lastHud)return;lastHud=tag;
      root.dataset.round=String(level);root.dataset.weapon=weapon;
      phaseText.textContent="ФАЗА "+ROMAN[level-1]+" / III";hpNum.textContent=hp+" / "+MAX_HP;
      if(hp<hpRemember&&!reduce.matches){hpFlash=.17;health.classList.add("is-hit");}hpRemember=hp;
      bar.setAttribute("aria-valuenow",String(hp));
      segments.forEach((f,i)=>{f.style.transform="scaleX("+clamp(hp/(MAX_HP/3)-i,0,1)+")";});
      const lc=smoothOff(lives);lc.clearRect(0,0,35,7);for(let i=0;i<MAX_LIFE;i++)art.drawHeart(lc,i*9,0,1,i<life);
      lives.setAttribute("aria-label","Здоровье пары: "+life+" из "+MAX_LIFE);
      period.textContent=cfg.item+" "+stats.pickups+" / СЕРИЯ ×"+mult;ammoText.textContent="Патроны "+ammo;
      comboText.textContent="Комбо "+combo+"%";meterFill.style.transform="scaleX("+combo/100+")";
      tools.combo.disabled=combo<100;tools.rifle.disabled=ammo===0;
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
    function heavy(intensity){freeze=Math.max(freeze,.04);stats.heavyStops++;trauma=Math.max(trauma,intensity);}
    function nextPhase(force=false){
      if(level===3){win();return;}
      if(force)hp=Math.ceil(MAX_HP*(level===1?.66:.33))-1;
      level++;if(level===3)mult=Math.max(2,mult);hpStart=hp;clearBattle();flash=.19;heavy(.72);puff(boss.x,boss.y+4,"bone",level===3?14:8);
      puff(boss.x,boss.y,"blood",level===3?22:14);scar(boss.x,boss.y+17,4);player.inv=1;
      ammo=Math.min(MAX_AMMO,ammo+7);combo=clamp(combo+10,0,100);sound("impact",.23);reveal("between");
    }
    function win(){
      if(mode==="victory")return;
      hp=0;clearBattle();victoryBeat=0;heavy(.85);puff(boss.x,boss.y,"blood",13);puff(boss.x,boss.y,"bone",8);
      strafeEnd();reveal("victory");sound("ui_achievement",.43);
    }
    function strafeEnd(){held=null;player.dash=0;shotCD=0;}
    function hurtBoss(dmg,kind,x,y){
      if(mode!=="play")return;
      stats.hits++;chain=chainTime>0?chain+1:1;chainTime=1.6;
      mult=clamp(1+Math.floor(chain/5)+(level===3?1:0),1,4);
      if(kind!=="combo")combo=clamp(combo+(kind==="pistol"?11:4)+(mult-1)*2,0,100);
      hp=Math.max(0,hp-Math.round(dmg*(1+.12*(mult-1))));flash=kind==="rifle"?.075:.16;
      puff(x,y,"blood",kind==="rifle"?2:5);if(level>1&&stats.hits%4===0)puff(x,y,"bone",2);
      if(stats.hits%2||kind==="combo")scar(x+random()*6-3,y+10+random()*9,kind==="combo"?4:2);
      if(kind==="combo"&&superImpact){superImpact=false;puff(x,y,"blood",16);puff(x,y,"bone",6);scar(x,y+15,4);}
      if(kind!=="rifle")heavy(kind==="combo"?.6:.24);
      if(level<3&&hp<MAX_HP*(level===1?.66:.33)){nextPhase();return;}
      if(hp<=0){win();return;}
      updateHud();
    }
    function playerHit(){
      if(mode!=="play"||player.inv>0||player.dash>0)return;
      life--;player.inv=1.28;chain=0;chainTime=0;mult=level===3?2:1;
      puff(player.x,player.y-8,"spark",8);trauma=Math.max(trauma,.27);sound("impact",.17);
      if(life<=0){clearBattle();strafeEnd();reveal("retry");}else updateHud();
    }
    function shot(x,y,offset,kind,delay=0){
      const angle=Math.atan2(boss.y-y,boss.x-x)+offset,speed=kind==="combo"?375:kind==="pistol"?295:260;
      shots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,kind,delay,ttl:1.75});
    }
    function fire(kind){
      if(mode!=="play"||(kind!=="combo"&&shotCD>.001))return false;
      const x=player.x,y=player.y-12;
      if(kind==="combo"){
        if(combo<100)return false;combo=0;stats.combo++;shotCD=.40;recoil=.21;superT=.30;superImpact=true;
        for(let i=0;i<5;i++)for(const side of [-1,1])shot(x+side*9,y,(i-2)*.028-side*.012,"combo",i*.037);
        heavy(.64);puff(x-8,y,"spark",7);puff(x+8,y,"spark",7);sound("burst",.27);
      }else if(kind==="rifle"){
        if(!ammo)return false;weapon="rifle";const count=Math.min(3,ammo);ammo-=count;stats.rifle+=count;
        shotCD=.26;recoil=.12;
        for(let i=0;i<count;i++)shot(x+8,y,(i-1)*.025,"rifle",i*.045);
        puff(x+7,y+1,"case",count,.6);sound("burst",.16);
      }else{
        weapon="pistol";shotCD=.29;recoil=.13;stats.pistol++;shot(x-7,y,0,"pistol");
        if(level>1&&chain>=3){shot(x+8,y,.015,"pistol",.04);stats.pistol++;}
        puff(x-5,y+1,"case",1,.65);sound("pistol",.22);
      }
      updateHud();return true;
    }
    function collect(a){
      stats.pickups++;ammo=Math.min(MAX_AMMO,ammo+9);combo=clamp(combo+26,0,100);
      const unlit=lamps.filter(q=>!q.lit).sort((a1,b)=>Math.hypot(a1.x-a.x,a1.y-a.y)-Math.hypot(b.x-a.x,b.y-a.y))[0];
      if(unlit){unlit.lit=true;unlit.pulse=1;puff(unlit.x,unlit.y-18,"spark",9);}
      puff(a.x,a.y,"spark",8);sound("ui_pickup",.35);updateHud();
    }
    function dodge(){
      if(mode!=="play"||player.dashCD>0)return;player.dash=.18;player.dashCD=.82;player.inv=Math.max(player.inv,.31);
      if(!path&&!keys.size){moveX=player.x<=boss.x?-1:1;moveY=0;}
    }
    function movement(dt){
      const down=k=>keys.has(k);
      let dx=Number(down("ArrowRight")||down("KeyD"))-Number(down("ArrowLeft")||down("KeyA"));
      let dy=Number(down("ArrowDown")||down("KeyS"))-Number(down("ArrowUp")||down("KeyW"));
      let distance=Infinity;
      if(path&&!dx&&!dy){dx=path.x-player.x;dy=path.y-player.y;distance=Math.hypot(dx,dy);if(distance<1.6){dx=dy=0;path=null;}}
      const len=Math.hypot(dx,dy);if(len){moveX=dx/len;moveY=dy/len;}
      const moving=!!len||player.dash>0;
      if(moving){const sp=player.dash>0?242:76,step=Math.min(distance,sp*dt);
        player.x+=moveX*step;player.y+=moveY*step;walk+=dt*8;player.frame=1+Math.floor(walk)%3;
        player.dir=Math.abs(moveX)>Math.abs(moveY)?(moveX>0?"right":"left"):(moveY>0?"down":"up");
      }else{player.dir="up";player.frame=0;}
      const lim=limits();player.x=clamp(player.x,lim.left,lim.right);player.y=clamp(player.y,lim.top,lim.bottom);
      player.inv=Math.max(0,player.inv-dt);player.dash=Math.max(0,player.dash-dt);player.dashCD=Math.max(0,player.dashCD-dt);
      if(Math.hypot(player.x-boss.x,player.y-7-boss.y)<14)playerHit();
      if(mode!=="play")return;
      for(let i=drops.length-1;i>=0;i--){const a=drops[i];if(Math.hypot(player.x-a.x,player.y-a.y)<11){drops.splice(i,1);collect(a);}}
    }
    function proposeAttack(){
      const angle=Math.atan2(player.y-8-boss.y,player.x-boss.x);
      warnings.push({x:boss.x,y:boss.y,angle,kind:cfg.n,delay:level===1?.65:level===2?.52:.43,level,seed:seq++});
    }
    function release(a){
      const wind=a.kind===0,heat=a.kind===1,m=wind?2+a.level:heat?1+a.level:2+a.level;
      for(let i=-m;i<=m;i++){
        const ang=a.angle+i*(wind?.145:heat?.19:.125),sp=(wind?55:heat?64:58)+a.level*11+(i%2===0?0:4);
        threats.push({x:a.x,y:a.y,px:a.x,py:a.y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,kind:a.kind,ttl:6,age:0,seed:i+a.seed});
      }
    }
    function seasonalWall(){
      const r=limits(),toRight=cycle++%2===0;
      if(cfg.n===1){
        const half=13+level*3;
        for(let i=0;i<(level===1?1:level);i++){
          const x=i===0?clamp(player.x,half,W-half):((i+.35+random()*.32)/(level+1))*W;
          walls.push({x,y:H*.23,kind:"heat",gap:x,half,warning:.83,life:.6});
        }
      }else if(cfg.n===2){
        const gap=r.top+(r.bottom-r.top)*(.23+.52*random());
        walls.push({x:toRight?-6:W+6,y:r.top,kind:"ice",gap,half:level===3?11:16,vx:(toRight?1:-1)*(53+level*14),warning:.73,life:8});
      }else{
        const y=r.top+(r.bottom-r.top)*(.23+.55*random());
        walls.push({x:toRight?-6:W+6,y,kind:"gust",gap:y,half:7+level,vx:(toRight?1:-1)*(65+level*16),warning:.64,life:8});
      }
    }
    function attacks(dt){
      attackIn-=dt;specialIn-=dt;waveIn-=dt;
      if(attackIn<=0){proposeAttack();attackIn=[1.54,1.27,1.05][level-1];}
      if(specialIn<=0){seasonalWall();specialIn=[4.7,3.8,3.0][level-1];}
      if(level===3&&waveIn<=0){rings.push({x:boss.x,y:boss.y,r:12,old:12,age:0,warning:.65});waveIn=3.65;}
      for(let i=warnings.length-1;i>=0;i--){const a=warnings[i];a.delay-=dt;if(a.delay<=0){release(a);warnings.splice(i,1);}}
      for(let i=threats.length-1;i>=0;i--){const b=threats[i];b.px=b.x;b.py=b.y;b.age+=dt;b.ttl-=dt;
        b.x+=(b.vx+(b.kind===0?Math.sin(b.age*5+b.seed)*9:0))*dt;b.y+=b.vy*dt;
        if(segmentHit(b.px,b.py,b.x,b.y,player.x,player.y-8,5)){threats.splice(i,1);playerHit();if(mode!=="play")return;continue;}
        if(b.ttl<=0||b.x< -16||b.x>W+16||b.y< -16||b.y>H+16)threats.splice(i,1);
      }
      for(let i=walls.length-1;i>=0;i--){const a=walls[i];if(a.warning>0){a.warning-=dt;continue;}a.life-=dt;
        if(a.kind==="heat"){if(Math.abs(player.x-a.x)<a.half&&player.y>a.y)playerHit();}
        else{a.x+=a.vx*dt;if(Math.abs(player.x-a.x)<(a.kind==="ice"?6:13)&&(a.kind==="ice"?Math.abs(player.y-a.gap)>a.half:Math.abs(player.y-a.y)<a.half))playerHit();}
        if(mode!=="play")return;if(a.life<=0||a.x< -20||a.x>W+20)walls.splice(i,1);
      }
      for(let i=rings.length-1;i>=0;i--){const a=rings[i];if(a.warning>0){a.warning-=dt;continue;}
        a.old=a.r;a.r+=dt*78;
        const d=Math.hypot(player.x-a.x,player.y-8-a.y);if(d>=a.old-3&&d<=a.r+3)playerHit();
        if(mode!=="play")return;if(a.r>Math.hypot(W,H))rings.splice(i,1);
      }
    }
    function step(dt){
      sim+=dt;roundTime+=dt;positionBoss();movement(dt);if(mode!=="play")return;
      shotCD=Math.max(0,shotCD-dt);chainTime=Math.max(0,chainTime-dt);
      if(!chainTime&&chain){chain=0;mult=level===3?2:1;updateHud();}
      spawnIn-=dt;if(spawnIn<=0){spawnDrop();spawnIn=2.7;}
      if(held){held.time+=dt;
        const k=held.key==="space"?(weapon==="rifle"||held.time>.37?"rifle":"pistol"):held.key;
        if(k==="rifle"&&ammo===0){if(held.key==="space")fire("pistol");}else fire(k);
      }
      for(let i=shots.length-1;i>=0;i--){const b=shots[i];if(b.delay>0){b.delay-=dt;continue;}
        const x=b.x,y=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.ttl-=dt;
        if(segmentHit(x,y,b.x,b.y,boss.x,boss.y,19)){
          shots.splice(i,1);hurtBoss(b.kind==="pistol"?12:b.kind==="rifle"?4:10,b.kind,b.x,b.y);
          if(mode!=="play")return;
        }else if(b.ttl<=0||b.x<0||b.y<0||b.x>W||b.y>H)shots.splice(i,1);
      }
      attacks(dt);
    }
    function particles(dt){
      for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.age+=dt;p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.kind==="spark"?123:218)*dt;
        if(p.y>=p.land&&p.vy>0){if(p.kind==="blood"&&p.seed%3===0)scar(p.x,p.land,1+p.seed%2);puffs.splice(i,1);}
        else if(p.life<=0)puffs.splice(i,1);
      }
      for(const l of lamps){l.pulse=Math.max(0,l.pulse-dt);l.glow=clamp(l.glow+(l.lit?dt*4:0),0,1);}
    }
    function armor(t){
      if(level<2)return;
      const x=Math.round(boss.x),bob=reduce.matches?0:[0,-1,-2,0][Math.floor(t*5)%4];
      const y=Math.round(boss.y)+bob+(cfg.n===1?2:1),side=cfg.n===1?-1:1;
      const ink="#592e44",red="#a63d54",pale="#fff1cd",shade="#b99b87";
      stroke(g,x+side*2,y-13,x-side*4,y-5,ink,3);stroke(g,x-side*4,y-5,x+side*3,y+1,ink,3);
      stroke(g,x+side*3,y+1,x-side*5,y+13,ink,3);
      stroke(g,x+side,y-11,x-side*3,y-5,red,2);stroke(g,x-side*2,y-3,x+side,y+1,red,2);
      for(let j=0;j<(level===3?4:2);j++){
        const yy=y+j*3-2,len=level===3?12-j:9-j;
        for(const a of level===3?[-1,1]:[side]){
          stroke(g,x+a*2,yy,x+a*(len-2),yy-2,ink,3);stroke(g,x+a*(len-2),yy-2,x+a*(len+2),yy-5,ink,2);
          stroke(g,x+a*2,yy+1,x+a*(len-2),yy-1,shade,2);stroke(g,x+a*3,yy,x+a*len,yy-3,pale);
          box(g,x+a*(len+1),yy-4,2,2,pale);
        }
      }
      if(level===3){
        for(let i=0;i<5;i++){box(g,x-1,y-2+i*3,3,2,i%2?pale:shade);box(g,x-2,y-2+i*3,1,1,ink);}
        for(const a of [-1,1]){const xx=x+a*(cfg.n===1?9:7),yy=y-(cfg.n===1?6:9);box(g,xx-3,yy-1,7,4,"#582f49");box(g,xx-2,yy,5,2,"#f6917a");box(g,xx,yy,2,2,"#fffbbb");}
      }
    }
    function wallDraw(a,t){
      const warning=a.warning>0,alt=reduce.matches?false:Math.floor(t*5)%2===0;
      if(a.kind==="heat"){
        g.save();g.globalAlpha=warning?.26:.48;box(g,a.x-a.half,a.y,a.half*2,H,warning?"#b05a45":"#f07c43");g.restore();
        for(const side of [-1,1])for(let yy=a.y;yy<H;yy+=8){box(g,a.x+side*a.half,yy,2,warning?3:6,warning?"#8b4e45":"#a54b37");box(g,a.x+side*a.half+2,yy+1,1,3,"#ffe7a2");}
      }else if(a.kind==="ice"){
        const xx=clamp(a.x,3,W-4);for(let y=limits().top-9;y<limits().bottom+4;y+=6){
          if(Math.abs(y-a.gap)<a.half)continue;
          box(g,xx-2,y,warning?2:5,4,warning?"#58718a":"#4f749a");stroke(g,xx,y+4,xx+(a.vx>0?4:-4),y-1,"#e3fcfc",2);
        }
        for(const side of [-1,1]){box(g,xx-5,a.gap+side*a.half,10,2,"#ffe2a0");}
      }else if(warning){
        const xx=a.vx>0?4:W-15;for(let i=0;i<3;i++)stroke(g,xx+i*3,a.y-5,xx+(a.vx>0?6:-6)+i*3,a.y,"#fff3bb",2);
      }else{for(let i=-1;i<=1;i++){stroke(g,a.x-10,a.y+i*4,a.x+7,a.y+i*4-1,"#376a60",2);stroke(g,a.x-7,a.y+i*4,a.x+5,a.y+i*4-2,"#d4f0ba");}}
      if(!warning&&a.kind==="heat"&&alt)for(let k=0;k<6;k++)box(g,a.x-a.half+(k*7)%(a.half*2),a.y+(k*29+Math.floor(t*19))%Math.max(1,H-a.y),2,3,"#ffe7a2");
    }
    function weaponArt(t){
      for(const side of superT>0?[-1,1]:[weapon==="rifle"?1:-1]){
      const x=Math.round(player.x+side*8),y=Math.round(player.y-12),dr=recoil>.035?1:0;
      const dx=boss.x-x,dy=boss.y-y,len=Math.hypot(dx,dy)||1;
      const barrel=weapon==="rifle"?9:6,ex=x+dx/len*barrel,ey=y+dy/len*barrel+dr;
      stroke(g,x,y+dr,ex,ey,"#463a49",3);stroke(g,x,y-1+dr,ex,ey-1,"#dce4d1");
      box(g,x-1,y+dr,3,2,"#ba885e");if(weapon==="rifle")box(g,x+1,y+2+dr,3,2,"#675152");
      if(recoil>.06){const xx=ex+dx/len*3,yy=ey+dy/len*3;box(g,xx-2,yy-1,5,2,"#ffd581");box(g,xx,yy-3,1,6,"#fff4bf");}
      }
    }
    function draw(t){
      g.save();
      if(trauma>.01&&!reduce.matches){g.drawImage(ground,0,0);const a=trauma*trauma*3;g.translate(Math.round(Math.sin(clock*80)*a),Math.round(Math.cos(clock*67)*a));}
      g.drawImage(ground,0,0);
      g.save();g.translate(ox,oy);art.ambient(g,cfg.n,t);g.restore();
      for(const q of scars){const w=q.size;box(g,q.x-w,q.y,w*2+1,1,"#723b4d");box(g,q.x-w+1,q.y-1,w+1,1,"#9f4b54");if(q.id%2)box(g,q.x+w+2,q.y+1,1,1,"#83424c");}
      for(const a of walls)wallDraw(a,t);
      for(const a of rings){const rad=a.warning>0?12+(1-a.warning/.65)*4:a.r;
        if(a.warning>0){for(let j=0;j<8;j++)arc(g,a.x,a.y,rad,cfg.light,1,j*TAU/8,j*TAU/8+.37);}
        else{arc(g,a.x,a.y,rad,cfg.shadow,2);arc(g,a.x,a.y,Math.max(1,rad-2),cfg.light);}}
      for(const a of warnings){const d=18;for(let k=0;k<4;k++){const a1=a.angle+(k-1.5)*.24;
        stroke(g,a.x+Math.cos(a1)*(d+3),a.y+Math.sin(a1)*(d+3),a.x+Math.cos(a1)*(d+9),a.y+Math.sin(a1)*(d+9),cfg.light,2);}}
      const paintLamp=l=>art.lantern(g,l,t);
      lamps.filter(l=>l.y<=player.y).forEach(paintLamp);
      if(mode!=="victory"||age<.8){
        if(mode==="victory")g.save();
        if(mode==="victory")g.globalAlpha=clamp(1-age/.8,0,1);
        art.spirit(g,cfg.n,boss.x,boss.y,t,level>1||warnings.length>0,reduce.matches?0:flash,-1);armor(t);
        if(mode==="victory")g.restore();
      }
      for(const a of drops)art.loot(g,cfg.n,a.x,a.y,t,a.v,true);
      if(path&&mode==="play"){const xx=path.x,yy=path.y;for(const k of [-1,1]){stroke(g,xx+k*3,yy,xx+k*6,yy,cfg.light);box(g,xx,yy+k*3,1,2,cfg.light);}}
      if(player.dash>0)for(let i=0;i<4;i++)stroke(g,player.x-moveX*(4+i*3)-3,player.y-moveY*(4+i*3)-3+i,player.x-moveX*(4+i*3)+2,player.y-moveY*(4+i*3)-4+i,"#fcf5c2");
      art.couple(g,player.x,player.y,cfg.season,mode==="play"?player.dir:"down",mode==="play"?player.frame:0,mode!=="play"||reduce.matches?0:player.inv,0,t);
      if(mode==="play")weaponArt(t);
      lamps.filter(l=>l.y>player.y).forEach(paintLamp);
      for(const b of shots){if(b.delay>0)continue;const q=b.kind==="combo"?8:b.kind==="rifle"?4:6,k=q/(Math.hypot(b.vx,b.vy)||1);
        stroke(g,b.x-b.vx*k,b.y-b.vy*k,b.x,b.y,b.kind==="combo"?"#c37e84":"#8a693e",2);
        stroke(g,b.x-b.vx*k*.75,b.y-b.vy*k*.75,b.x,b.y,b.kind==="rifle"?"#ffe298":"#fff7cb");}
      for(const a of threats){
        if(a.kind===0){stroke(g,a.x-3,a.y+2,a.x+3,a.y-3,"#425946",3);stroke(g,a.x-1,a.y+1,a.x+2,a.y-2,"#edcb79");}
        else if(a.kind===1){box(g,a.x-2,a.y-2,5,5,"#ab4b43");box(g,a.x-1,a.y-1,3,3,"#fbaa67");box(g,a.x,a.y-1,1,2,"#fff2ad");}
        else{stroke(g,a.x-3,a.y,a.x+3,a.y,"#486687",2);stroke(g,a.x,a.y-3,a.x,a.y+3,"#b2f3ff",2);box(g,a.x,a.y,2,2,"#fff9e4");}
      }
      for(const p of puffs){
        if(p.kind==="blood"){box(g,p.x,p.y,2+p.seed%2,2,p.seed%2?"#9d3b53":"#c75b62");box(g,p.x,p.y,1,1,"#de7b73");}
        else if(p.kind==="bone"){const dir=p.seed%2?1:-1;stroke(g,p.x,p.y,p.x+dir*3,p.y-2,"#846b68",2);stroke(g,p.x,p.y,p.x+dir*3,p.y-2,"#ffeace");box(g,p.x-1,p.y,2,2,"#eedcc1");}
        else if(p.kind==="case"){box(g,p.x,p.y,2,1,"#8e683f");box(g,p.x+1,p.y-1,1,2,"#efd18a");}
        else{box(g,p.x,p.y,p.seed%3===0?3:1,1,cfg.light);box(g,p.x,p.y-1,1,3,cfg.accent);}
      }
      g.restore();
      out.drawImage(scene,0,0,W*zoom,H*zoom);
    }
    function announceState(){
      // Same read-only diagnostic contract as the legacy map playtest; no combat controls here.
      window.__seasonState={idx,round:level,phase:mode,playing:mode==="play",won:mode==="victory",hp:life,
        bossHP:hp,maxBossHP:MAX_HP,px:player.x,py:player.y,boss:{x:boss.x,y:boss.y},weapon,ammo,multiplier:mult,
        score:stats.pickups,target:lamps.length,items:drops.map(({x,y})=>({x,y})),
        lanterns:lamps.filter(l=>l.lit).length,armor:level-1,floorSpots:scars.length,particles:puffs.length,
        bullets:threats.length,hazards:walls.length,shockwaves:rings.length,pixelScale:zoom,world:[W,H],
        ...stats,combo,combosFired:stats.combo};
    }
    function frame(ts){
      if(!active||!root.open)return;
      if(window.devicePixelRatio!==roomDpr&&roomDpr<4)resize();
      const elapsed=document.hidden?0:clamp((ts-(last||ts))/1000,0,.05);last=ts;
      const frozen=Math.min(elapsed,freeze);freeze-=frozen;const dt=elapsed-frozen;age+=dt;clock+=dt;superT=Math.max(0,superT-dt);
      if(hpFlash>0){hpFlash=Math.max(0,hpFlash-dt);if(!hpFlash)health.classList.remove("is-hit");}
      flash=Math.max(0,flash-dt);trauma=Math.max(0,trauma-dt*1.6);recoil=Math.max(0,recoil-dt);
      if(mode==="play")step(dt);else if(mode==="intro"){sim+=dt;positionBoss();}
      if(mode==="play"&&roundTime>6&&!playHint.hidden)playHint.hidden=true;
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
      return {x:clamp((e.clientX-rect.left)*canvas.width/rect.width/zoom,r.left,r.right),
        y:clamp((e.clientY-rect.top)*canvas.height/rect.height/zoom,r.top,r.bottom)};
    }
    listen(canvas,"pointerdown",e=>{if(mode!=="play"||pointer!==null||e.button!==0)return;e.preventDefault();root.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture(pointer);path=target(e);});
    listen(canvas,"pointermove",e=>{if(mode==="play"&&pointer===e.pointerId)path=target(e);});
    listen(canvas,"pointerup",e=>{if(pointer===e.pointerId)pointer=null;});
    listen(canvas,"pointercancel",e=>{if(pointer===e.pointerId){pointer=null;path=null;}});
    listen(window,"blur",()=>{clearInput();last=0;});
    listen(document,"visibilitychange",()=>{clearInput();last=0;});
    listen(window,"resize",resize);const observer=typeof ResizeObserver==="function"?new ResizeObserver(resize):null;observer?.observe(main);
    s.setBeforeClose(()=>{active=false;cancelAnimationFrame(raf);callbacks.abort();observer?.disconnect();clearInput();delete window.__seasonState;});
    resize();placeObjects();reveal("intro");draw(0);announceState();raf=requestAnimationFrame(frame);
    return {close:()=>close(false)};
  }
  window.BossArena=Object.freeze({open});
})();
