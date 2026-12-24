/* Farm overlay for the gift game. The engine is the sole owner of game state. */
(() => {
  "use strict";
  if (window.FarmHUD) return;
  const DONE = "md2026_dacha_tutorial_done_v1";
  const assetBase = new URL("media/sprites/ui/", document.currentScript?.src || document.baseURI);
  const crops = {carrot:"Морковь",strawberry:"Клубника",sunflower:"Подсолнух",pumpkin:"Тыква",blueberry:"Черника",melon:"Дыня"};
  const tools = {hoe:"Мотыга",seed:"Семена",water:"Лейка",hand:"Рука",rod:"Удочка"};
  const names = {
    ...crops, wood:"Дерево", stone:"Камень", eggs:"Яйца", milk:"Молоко", fish:"Рыба",
    goldfish:"Золотая рыбка", perch:"Окунь", carp:"Карп", pike:"Щука", trout:"Форель", crucian:"Карась",
    carrot_pie:"Морковный пирог", watering_can_plus:"Большая лейка", lucky_boots:"Счастливые сапоги", extra_hen:"Ещё одна курица"
  };
  const places = {house:"Дом",field:"Огород",coop:"Курятник",pond:"Пруд",bench:"Скамейка"};
  const guide = [
    ["walked","Осмотрись на участке","Коснись дорожки или нажми стрелку.","На телефоне коснись земли. На клавиатуре подойдут WASD и стрелки. Заборы, стены и воду нужно обходить."],
    ["hoed","Вскопай грядку","Выбери мотыгу (1) и светлую землю.","Выбери мотыгу (1). Подойди к светлой земле на огороде и нажми E или коснись клетки."],
    ["planted","Посади семена","Выбери семена (2) и вскопанную клетку.","Выбери семена (2) и коснись вскопанной клетки. Чтобы сменить культуру, нажми выбранный слот ещё раз."],
    ["watered","Полей грядку","Выбери лейку (3) и полей посев.","Выбери лейку (3) и полей посев. Пустую лейку наполни у колодца или пруда."],
    ["animalOrFish","Животные или рыбалка","Погладь зверя (4) или лови рыбу (5).","Погладь курицу, корову или кота рукой (4). Можно вместо этого взять удочку (5) и порыбачить у пруда."],
    ["enteredHouse","Зайди в дом","Подойди к двери и нажми «Войти в дом».","Подойди к двери и нажми E или кнопку действия. На плите готовят, по телевизору смотрят прогноз, а сон переводит игру на следующий день."]
  ];
  const touchSteps=["Коснись дорожки.","Возьми мотыгу и коснись земли.","Коснись вскопанной клетки.","Возьми лейку и коснись посева.","Рука у зверя, удочка у пруда.","Нажми действие у двери."];
  const landmarks = [
    ["Дом","Войди через дверь. Внутри есть плита, прогноз погоды и кровать."],
    ["Огород","Вскапывай светлую землю, сажай семена и поливай посевы. Зрелые растения собирай рукой."],
    ["Колодец","Выбери лейку и набери воды рядом с колодцем."],
    ["Курятник","Загляни к животным: рукой можно их погладить и собрать продукты."],
    ["Пруд","Здесь можно ловить рыбу удочкой и набирать воду."],
    ["Ящик продажи","Сюда относят урожай на продажу."],
    ["Почтовый ящик","Открой магазин семян и улучшений. В магазин можно попасть и с верхней панели."],
    ["Скамейка","Место для отдыха вдвоём."]
  ];
  const seasons = {spring:"Весна",summer:"Лето",autumn:"Осень",fall:"Осень",winter:"Зима"};
  const weatherName = value => value === "rain" ? "Дождь" : "Солнечно";
  const number = value => Number.isFinite(+value) ? Math.max(0, Math.floor(+value)) : 0;
  const obj = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const count = value => value && typeof value === "object" ? Object.values(value).reduce((a,b) => a + count(b),0) : number(value);
  const label = id => Object.hasOwn(names,id) ? names[id] : String(id || "").replaceAll("_"," ");
  const create = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  };
  const words = (el, value) => {const t=String(value); if(el.textContent !== t) el.textContent=t;};
  const attr = (el,k,v) => {const t=String(v); if(el.getAttribute(k)!==t) el.setAttribute(k,t);};
  function button(action, name, cls, value) {
    const b=create("button",cls); b.type="button"; b.dataset.fh=action;
    if(value!==undefined) b.dataset.value=value;
    b.setAttribute("aria-label",name); b.title=name; return b;
  }
  function textButton(action,name,value,cls="fh-btn") {
    const b=button(action,name,cls,value); b.textContent=name; return b;
  }
  function sprite(file) {
    const img=create("img","fh-img"); img.src=new URL(file+".png",assetBase).href;
    img.alt=""; img.draggable=false; return img;
  }

  // Every stamp is drawn on its own sixteen-pixel grid, with an integer origin.
  const pal = {k:"#291c24",w:"#fff3d4",s:"#bbcfca",t:"#779291",b:"#765042",m:"#ae7549",
    h:"#e7b380",y:"#ffe07d",o:"#e58b43",r:"#df6263",d:"#963e51",v:"#8b71bb",p:"#685295",
    l:"#9bd275",g:"#51895e",a:"#71bbcd",c:"#437b98"};
  const stamps = {
    hoe: [".........k.....","........ksk....",".......ksssk...","......kktsk....",".....kmkkk.....","....kmhk.......","...kmhk........","..kmhk.........",".kmhk..........",".kbk...........","..k............"],
    water:["......kkkk.....",".....ktsssk....",".kk..ktk.ksk...",".kak.kkkkksk...","..kakcttttkk...","...kacaaaack...",".kkkcawwaack...","kttkcaaaaack...","kstkcaaaacck...",".kk.kccccck....",".....kkkkk....."],
    hand:["......kk.kk....","...kk.khkhhk...","..khhkhhkhhk...","..khhkhhkhhkk..","..khhkhhkhhkhk.",".kkhhhhhhhhkhk.","khhkhhhhhhhhhk.","khhhhhhhhhhhhk.",".khhhhhhhhhbk..","..khhhhhhhbk...","...kbbbbbbk....","....kkkkkk....."],
    rod: [".........kkkk..","........kmkkwk.",".......kmk..wk.","......kmk...wk.",".....kmk....wk.","....kmk.....wk.","...kmkkk....wk.","..khktstk...wk.",".khkkttk..k.wk.",".kbk.kk...kssk.","..k........kk.."],
    basket:["....kkkkkk.....","...kmhhhhmk....","..kmk....kmk...",".kkkkkkkkkkkk..",".khmmmmmmmmhk..","..kmhhmhhmhk...","..kmbmmbmmbk...","..kmhhmhhmhk...","...kbbbbbbk....","....kkkkkk....."],
    carrot:["........g.gl...",".......glgll...",".......gglg....",".....kkggk.....","....kooyok.....","...koooook.....","...koooork.....","..kooyork......","..koork........",".kook..........",".krk...........","..k............"],
    strawberry:[".....gl.gl.....","...lgggggl.....","....kgggk......","..kkrrdrrkk....",".krrryrrrrdk...",".kryrrrryrdk...",".krrryrrrrdk...","..kryrryrdk....","...krrrrdk.....","....krddk......",".....kkk......."],
    sunflower:["....yoyoy......","..oyyyoyyy.....","..yyykkkyyy....",".oyykmbbkyyo...","..yokbbbkoy....","..yykkkkyyy....","...oyoyoyo.....","......gg.......","...lgggg.......","....gggg.gl....","......gggg.....","......gg......."],
    pumpkin:[".....gkk.......","....glmk.......",".....kmk.......","...kkko kkk....","..koooyooork...",".kooyooyoorrk..",".kooyooyoorrk..",".kooyooyoorrk..","..koroororrk...","...krrkrrrk....","....kkkkkk....."],
    blueberry:["......ggll.....","....glggl......","...kkggkk......","..kvvpkkvvk....",".kvwvppkvwvk...",".kvvpppkvppk...","..kpppkvpppk...","...kkkvvppk....",".....kpppk.....","......kkk......"],
    melon:[".....gll.......",".....gg........","...kkggkkk.....","..kglllgllk....",".kglyllyllgk...",".kllyllylglk...",".kglyllgllgk...",".kgllylyllgk...","..kgglgllgk....","...kgggggk.....","....kkkkk......"],
    coin:["....kkkkkk.....","...kyyyyyyk....","..kyowwwyook...","..kyooyoyoork..","..kyoyyoyoork..","..kyooyoyoork..","..kyowwwyoork..","...kyyyyyork...","....kkooook....","......kkkk....."],
    shop:["...kkkkkkkkkk..","...kwhrrwwrrk..","..kwwrrwwrrrwk.",".kkwwrrwwrrrwkk","..krrkkwwkkrrk.","...km......mk..","...km.kkk..mk..","...km.kyk..mk..","..kkkkyyykkkkk.","..khmmmmmmmmhk.","..kbmmmmmmmmbk.","...kkkkkkkkkk.."],
    sun:["......y........","...y..o..y.....","....o...o......",".....yyy.......","..y.yyoyy.y....","...yyooyy......","....yyoyy......",".....yyy.......","....o...o......","...y..o..y.....","......y........"],
    rain:["......kkk......","....kkttsk.....","...ktsstssk....","..ktttttsssk...","..kttttttttk...","...kkkkkkkk....",".....a..a......","....a..a..a....",".........a....."],
    dish:["....w..w.......",".....w..w......","...kkkkkkkk....","..kwhhyyyhwk...",".ksswwwwwsssk..","..kssstttssk...","...kttttttk....","....kkkkkk....."]
  };
  function icon(key) {
    const el=create("canvas","fh-icon"); el.width=el.height=16;
    el.setAttribute("aria-hidden","true"); draw(el,key); return el;
  }
  function draw(el,key) {
    if(el.dataset.icon===key) return;
    el.dataset.icon=key;
    const g=el.getContext("2d"); if(!g) return;
    g.clearRect(0,0,16,16); g.imageSmoothingEnabled=false;
    const rows=stamps[key] || stamps.dish, y0=Math.floor((16-rows.length)/2);
    rows.forEach((row,y)=>{ for(let x=0;x<row.length;x++){const col=pal[row[x]]; if(col){g.fillStyle=col;g.fillRect(x,y0+y,1,1);}} });
  }


  function defaults() {
    return {day:1,season:"summer",weather:"sunny",tomorrowWeather:"sunny",timeOfDay:"",
      coins:0,water:0,maxWater:0,hero:"dasha",inHouse:false,tool:"hoe",selectedSeed:"carrot",
      seeds:{},basket:{},dishes:{},resources:{},upgrades:{},prompt:null,joystickEnabled:false,
      tutorialProgress:{},shopCatalog:[],recipes:[],fishCatalog:{},fishingPhase:""};
  }
  let u=null;
  function on(el,kind,fn,opts) {
    el.addEventListener(kind,fn,opts);
    u.unsub.push(()=>el.removeEventListener(kind,fn,opts));
  }
  function call(method,...args) {
    if(typeof u?.api[method] !== "function") return;
    return u.api[method](...args);
  }
  function transact(method,...args) {
    const owner=u;
    if(typeof u?.api[method]!=="function") { showToast("Сейчас недоступно"); return; }
    const result=call(method,...args);
    const feedback=r=>{if(u===owner && r?.message) showToast(r.message);};
    if(result && typeof result.then==="function") result.then(feedback,()=>{if(u===owner) showToast("Не получилось выполнить действие");});
    else feedback(result);
  }
  function wasDone(){try {return ["1","true"].includes(u.storage?.getItem(DONE));}catch{return false;}}
  function markDone(yes){try {if(yes) u.storage?.setItem(DONE,"1"); else u.storage?.removeItem(DONE);}catch{/* Storage is optional. */}}
  function command(action,title,art,caption) {
    const b=button(action,title,"fh-command");
    b.append(art);
    if(caption) b.append(create("span","fh-command-label",caption));
    return b;
  }
  function mount(rootEl,api={}) {
    if(!rootEl || typeof rootEl.append!=="function") return;
    destroy();
    const root=create("div","fh"); root.id="dacha-hud"; root.lang="ru";
    const scene=rootEl.closest("dialog") || rootEl;
    let storage; try {storage=api?.storage || window.localStorage;} catch{}
    u={root,scene,api:api || {},storage,s:defaults(),unsub:[],slots:{},seedSlots:{},
      showGuide:false,folded:false,picker:false,mode:"",tab:"",quantity:1,dialogSig:"",guideSig:"",
      timer:0,joyId:null,holdId:null,heldClick:false,returnTo:null,returnMode:null,reportedDone:false};
    const top=create("div","fh-top"), left=create("div","fh-left"), status=create("div","fh-status fh-panel");
    const day=create("div","fh-day"); u.weatherArt=icon("sun"); u.dayText=create("span");
    day.append(u.weatherArt,u.dayText);
    const money=create("div","fh-money"); u.moneyText=create("span"); money.append(icon("coin"),u.moneyText);
    const water=create("div","fh-water"); u.waterText=create("span"); const track=create("span","fh-water-track");
    u.fill=create("i"); track.setAttribute("aria-hidden","true"); track.append(u.fill); water.append(u.waterText,track);
    u.hero=button("hero","Сменить героя","fh-hero"); u.heroText=create("span"); u.hero.append(sprite("heart"),u.heroText);
    status.append(day,money,water,u.hero); left.append(status);
    u.indoor=create("div","fh-indoor fh-panel"); u.indoor.append(create("span",null,"В домике"),textButton("yard","Выйти во двор"));
    left.append(u.indoor);
    u.card=create("aside","fh-guide fh-panel"); u.card.setAttribute("aria-label","Как жить на даче");
    u.fold=button("fold","Свернуть подсказку","fh-guide-body");
    const meta=create("span","fh-guide-meta"); u.stepCount=create("span"); u.ticks=create("span","fh-ticks");
    u.ticks.setAttribute("aria-hidden","true"); guide.forEach(()=>u.ticks.append(create("i")));
    meta.append(u.stepCount,u.ticks); u.stepTitle=create("strong","fh-step-title"); u.stepHint=create("span","fh-step-hint");
    u.fold.append(meta,u.stepTitle,u.stepHint);
    const skip=button("skip","Пропустить обучение","fh-guide-skip"); skip.append(sprite("close"));
    u.card.append(u.fold,skip); left.append(u.card);
    const commands=create("nav","fh-commands"); commands.setAttribute("aria-label","Разделы дачи");
    const help=command("help","Помощь и управление",create("span","fh-question","?"));
    const shop=command("shop","Магазин",icon("shop"),"Магазин"), menu=command("menu","Меню",sprite("settings"),"Меню");
    for(const b of [help,shop,menu]) b.setAttribute("aria-haspopup","dialog");
    commands.append(help,shop,menu); top.append(left,commands);
    u.belt=create("div","fh-belt"); u.bar=create("div","fh-bar fh-panel"); u.bar.setAttribute("role","group");
    u.bar.setAttribute("aria-label","Инструменты и корзина");
    [...Object.keys(tools),"basket"].forEach((id,index)=>{
      const name=tools[id] || "Корзина", b=button(id==="basket"?"basket":"tool",name,"fh-slot",id);
      const pic=icon(id==="seed"?"carrot":id), lab=create("span","fh-slot-label",name), amount=create("span","fh-amount");
      if(id!=="basket"){b.append(create("kbd","fh-keycap",index+1)); b.setAttribute("aria-keyshortcuts",String(index+1));}
      else b.setAttribute("aria-haspopup","dialog");
      if(id==="seed") b.setAttribute("aria-controls","fh-seeds");
      b.append(pic,lab,amount); u.bar.append(b); u.slots[id]={b,pic,lab,amount};
    });
    u.seedMenu=create("div","fh-seeds fh-panel"); u.seedMenu.id="fh-seeds"; u.seedMenu.setAttribute("role","group");u.seedMenu.setAttribute("aria-label","Выбор семян");
    for(const [id,title] of Object.entries(crops)){
      const b=button("seed",title,"fh-seed",id), qty=create("span","fh-seed-qty");
      b.append(icon(id),create("span","fh-seed-name",title),qty); u.seedSlots[id]={b,qty}; u.seedMenu.append(b);
    }
    u.belt.append(u.seedMenu,u.bar);
    u.action=button("act","Действие","fh-action");
    u.actionKey=create("kbd","fh-act-key","E"); u.actionText=create("span");u.action.append(u.actionKey,u.actionText);
    u.joy=create("div","fh-joy"); u.joy.setAttribute("role","group"); u.joy.setAttribute("aria-label","Джойстик движения");
    const base=sprite("mc_joy_base"); u.knob=sprite("mc_joy_knob"); u.knob.classList.add("fh-knob"); u.joy.append(base,u.knob);
    u.toast=create("div","fh-toast fh-panel"); u.toast.setAttribute("role","status"); u.toast.hidden=true;
    u.dialog=create("dialog","fh-dialog"); u.dialog.setAttribute("aria-labelledby","fh-dialog-title");
    const titlebar=create("div","fh-dialog-head"); u.title=create("h2"); u.title.id="fh-dialog-title";
    const close=button("close","Закрыть","fh-close");close.append(sprite("close")); titlebar.append(u.title,close);
    u.note=create("div","fh-note"); u.note.setAttribute("role","status");u.note.hidden=true;
    u.tabs=create("nav","fh-tabs");u.tabs.setAttribute("aria-label","Раздел панели");
    u.body=create("div","fh-scroll");u.dialog.append(titlebar,u.tabs,u.note,u.body);
    root.append(top,u.belt,u.action,u.joy,u.toast,u.dialog);
    scene.classList.add("farm-hud-mounted");rootEl.append(root);
    if(typeof ResizeObserver!=="undefined"){
      const ro=new ResizeObserver(()=>root.classList.toggle("fh-room-for-shop",top.clientWidth-status.offsetWidth>=248));
      ro.observe(status);ro.observe(top);u.unsub.push(()=>ro.disconnect());
    }
    on(root,"click",click);
    for(const event of ["pointerdown","pointerup","pointermove","pointercancel"]) on(root,event,e=>e.stopPropagation());
    on(u.dialog,"cancel",e=>{e.preventDefault();e.stopPropagation();closePanel();});
    on(u.dialog,"close",()=>{if(u && !u.dialog.open && u.mode) closePanel();});
    on(scene,"keydown",keyDown,true);
    on(scene,"keyup",e=>{
      const movement=/^(Key[WASD]|Arrow)/.test(e.code);
      if(u?.mode && !movement){e.stopImmediatePropagation();}
    },true);
    on(document,"pointerdown",e=>{
      if(u?.picker && !u.belt.contains(e.target)){u.picker=false;renderHud();}
    },true);
    on(window,"blur",()=>{endJoy();endHold();});
    on(document,"visibilitychange",()=>{if(document.hidden){endJoy();endHold();}});
    setupPointers();
    u.showGuide=!wasDone(); renderHud();
    if(scene.matches("dialog[open]") && !scene.contains(document.activeElement)){
      root.tabIndex=-1;root.focus({preventScroll:true});
    }
  }

  function progressDone(key){return !!u.s.tutorialProgress?.[key];}
  function guideCard() {
    const marks=guide.map(([key])=>progressDone(key)), n=marks.filter(Boolean).length;
    if(n===6 && !u.reportedDone){u.reportedDone=true;markDone(true);u.showGuide=false;}
    u.card.hidden=!u.showGuide || !!u.s.inHouse;
    const sig=[marks.join(""),u.folded,u.showGuide].join(":"); if(u.guideSig===sig)return; u.guideSig=sig;
    const i=marks.indexOf(false);
    words(u.stepCount,i===-1?"6 из 6":"Шаг "+(i+1)+" из 6");
    words(u.stepTitle,i===-1?"Ты освоился на даче":guide[i][1]);
    words(u.stepHint,i===-1?"Помощь под кнопкой «?».":supportsTouch()?touchSteps[i]:guide[i][2]);
    for(let j=0;j<6;j++){u.ticks.children[j].classList.toggle("is-done",marks[j]);u.ticks.children[j].classList.toggle("is-next",j===i);}
    u.card.classList.toggle("is-folded",u.folded);
    const title=u.folded?"Развернуть подсказку":"Свернуть подсказку";
    u.fold.title=title;attr(u.fold,"aria-label",title+": "+u.stepTitle.textContent);attr(u.fold,"aria-expanded",!u.folded);
  }
  function supportsTouch(){
    return navigator.maxTouchPoints>0 || window.matchMedia?.("(any-pointer: coarse)").matches ||
      /[?&]touch=1\b/.test(location.search);
  }
  function renderHud() {
    if(!u) return;
    const s=u.s, weather=weatherName(s.weather), hero=s.hero==="misha"?"Миша":"Даша";
    words(u.dayText,"День "+Math.max(1,number(s.day))+" · "+weather);
    draw(u.weatherArt,s.weather==="rain"?"rain":"sun");
    const time={morning:"Утро",day:"День",evening:"Вечер",night:"Ночь"}[s.timeOfDay] || s.timeOfDay;
    const today=[seasons[s.season] || "",time,weather].filter(Boolean).join(" · ");
    attr(u.dayText,"title",today);
    words(u.moneyText,number(s.coins));attr(u.moneyText.parentElement,"aria-label",number(s.coins)+" монет");
    const w=number(s.water), max=number(s.maxWater);
    words(u.waterText,"Вода "+w+"/"+max);
    const width=(max?Math.min(100,Math.round(100*w/max)):0)+"%"; if(u.fill.style.width!==width)u.fill.style.width=width;
    words(u.heroText,hero);attr(u.hero,"aria-label",hero+" · Сменить героя");
    u.root.classList.toggle("fh-cabin-panel",!!(s.inHouse && !u.mode && window.FarmInterior?.isModalOpen?.()));
    u.root.classList.toggle("fh-in-house",!!s.inHouse);u.indoor.hidden=!s.inHouse; if(s.inHouse || s.tool!=="seed")u.picker=false;
    const selected=Object.hasOwn(crops,s.selectedSeed)?s.selectedSeed:"carrot";
    u.belt.classList.toggle("fh-indoors",!!s.inHouse);
    const total=count(s.basket)+count(s.resources)+count(s.dishes);
    for(const [id,{b,pic,lab,amount}] of Object.entries(u.slots)){
      const isBasket=id==="basket", isSeed=id==="seed";
      const chosen=s.tool===id, text=isSeed?crops[selected]:isBasket?"Корзина":tools[id];
      if(!isBasket)attr(b,"aria-pressed",chosen);
      b.hidden=!!s.inHouse && !isBasket;
      const qty=isSeed?count(s.seeds?.[selected]):isBasket?total:null;
      const title=isSeed?"Семена: "+text+" · "+qty+(chosen?" · Выбрать культуру":""):text+(isBasket?" · "+total:"");
      words(lab,text);if(isSeed){draw(pic,selected);attr(b,"aria-expanded",u.picker);}
      words(amount,qty===null?"":qty);amount.hidden=qty===null;attr(b,"aria-label",title);attr(b,"title",title);
    }
    u.seedMenu.hidden=!u.picker;
    if(u.picker){for(const [id,{b,qty}] of Object.entries(u.seedSlots)){
      const n=count(s.seeds?.[id]);words(qty,n);attr(b,"aria-pressed",id===selected);attr(b,"aria-label",crops[id]+": "+n);
    }}
    const pr=s.prompt || {};
    u.action.hidden=!pr.available; if(pr.available){words(u.actionKey,pr.key || "E");words(u.actionText,pr.text || "Действие");attr(u.action,"aria-label",pr.text || "Действие");}
    if(u.holdId!==null && s.fishingPhase!=="catch") endHold();
    const joyVisible=!!s.joystickEnabled && supportsTouch();
    u.root.classList.toggle("fh-with-stick",joyVisible);
    if(!joyVisible && u.joyId!==null) endJoy(); u.joy.hidden=!joyVisible;
    guideCard();
  }
  function update(snapshot){
    if(!u || !snapshot || typeof snapshot!=="object") return;
    for(const key of Object.keys(defaultKeys)){
      if(snapshot[key]===undefined)continue;
      if(key==="tutorialProgress")u.s[key]={...u.s[key],...obj(snapshot[key])};
      else u.s[key]=snapshot[key];
    }
    renderHud(); if(u.mode)renderPanel();
  }
  const defaultKeys=defaults();


  function shopItems(kind){
    const c=u.s.shopCatalog;
    const rows=Array.isArray(c)?c.filter(x=>x && x.kind===kind):c?.[kind==="seed"?"seeds":"upgrades"];
    return Array.isArray(rows)?rows.filter(x=>typeof x?.id==="string"):[];
  }
  function recipeList(){return Array.isArray(u.s.recipes)?u.s.recipes.filter(x=>typeof x?.id==="string"):[];}
  function itemName(id){
    if(id==="legacy") return "Урожай из прежней корзины";
    if(id==="egg") return "Яйца";
    return u.s.fishCatalog?.[id]?.name || recipeList().find(r=>r.id===id)?.name ||
      shopItems("seed").find(c=>c.id===id)?.name || label(id);
  }
  function stock(id){
    const r=obj(u.s.resources), fish=obj(r.fish), produce=obj(u.s.basket);
    if(id==="fish") return count(r.fish);
    if(id==="egg" || id==="eggs") return count(r.egg ?? r.eggs);
    return count(produce[id])+count(r[id])+count(fish[id]);
  }
  function ingredientList(values) {
    if(Array.isArray(values)) return values.map(x=>typeof x==="string"?[x,1]:[x?.id || x?.item || x?.key,number(x?.qty ?? x?.amount ?? x?.count ?? 1)]).filter(x=>x[0] && x[1]>0);
    return Object.entries(obj(values)).flatMap(([k,v])=>typeof v==="object" && v!==null?ingredientList(v):[[k,number(v)]]).filter(x=>x[1]>0);
  }
  function goods() {
    const rows=[];
    if(typeof u.s.basket==="number" && u.s.basket>0) rows.push(["legacy",number(u.s.basket)]);
    else rows.push(...Object.entries(obj(u.s.basket)).map(([k,v])=>[k,count(v)]));
    for(const [k,v] of Object.entries(obj(u.s.resources))){
      if(k==="fish" && typeof v==="object")rows.push(...Object.entries(obj(v)).map(([id,q])=>[id,count(q)]));
      else rows.push([k,count(v)]);
    }
    return rows.filter(x=>x[1]>0);
  }

  function showToast(message) {
    if(!u || message===undefined || message===null || !String(message).trim())return;
    clearTimeout(u.timer);u.toast.hidden=!!u.mode;u.note.hidden=!u.mode;
    const which=u.mode?u.note:u.toast; words(which,message);
    const owner=u;u.timer=setTimeout(()=>{if(u===owner){u.toast.hidden=u.note.hidden=true;}},2400);
  }
  function openPanel(mode,tab="") {
    if(!u)return;
    const open=!!u.mode; if(!open)u.returnTo=document.activeElement;
    u.picker=false;u.mode=mode;u.tab=tab;u.dialogSig="";u.note.hidden=true;u.toast.hidden=true;
    endJoy();endHold();renderHud();renderPanel(true);
    if(!open){
      // A real nested dialog keeps the world inert, without faking a focus trap on mobile.
      if(typeof u.dialog.showModal==="function")u.dialog.showModal();
      else u.dialog.setAttribute("open","");
    }
    u.dialog.querySelector(mode==="sleep"?'[data-fh="cancel-sleep"]':".fh-close")?.focus({preventScroll:true});
  }
  function closePanel() {
    if(!u || !u.mode)return;
    u.mode="";u.tab="";u.dialogSig="";u.returnMode=null;u.note.hidden=true;
    if(u.dialog.open){if(typeof u.dialog.close==="function")u.dialog.close();else u.dialog.removeAttribute("open");}
    if(u.returnTo?.isConnected && !u.returnTo.hidden)u.returnTo.focus?.({preventScroll:true});
    u.returnTo=null;
  }
  function showShop(snapshot){if(snapshot)update(snapshot);if(u){u.quantity=1;openPanel("shop","seed");}}
  function showTutorial(force=false){
    if(!u)return;
    if(force || !wasDone()){u.showGuide=true;u.folded=false;}
    openPanel("help","steps");
  }
  function showBasket(tab="basket"){openPanel("basket",["basket","dishes","recipes"].includes(tab)?tab:"basket");}
  function confirmSleep(){
    if(!u)return;
    u.returnMode=u.mode && u.mode!=="sleep"?{mode:u.mode,tab:u.tab}:null;
    openPanel("sleep");
  }
  function cancelSleep(){
    const prev=u.returnMode;u.returnMode=null;
    if(prev)openPanel(prev.mode,prev.tab);else closePanel();
  }
  function currentSignature(){
    const s=u.s,key=[u.mode,u.tab,u.quantity];
    if(u.mode==="shop")key.push(s.shopCatalog,s.coins,s.seeds,s.upgrades);
    if(u.mode==="basket")key.push(s.basket,s.resources,s.recipes,s.dishes,s.inHouse,s.fishCatalog);
    if(u.mode==="help")key.push(s.tutorialProgress,u.showGuide);
    if(u.mode==="menu")key.push(s.joystickEnabled,s.inHouse,s.tomorrowWeather,s.weather,s.timeOfDay);
    if(u.mode==="sleep")key.push(s.day,s.tomorrowWeather);
    return JSON.stringify(key);
  }
  const panelTitles={shop:"Магазин",basket:"Корзина",help:"Помощь и управление",menu:"Меню дачи",sleep:"Закончить день?"};
  const panelTabs={shop:[["seed","Семена"],["upgrade","Улучшения"]],
    basket:[["basket","Запасы"],["recipes","Рецепты"],["dishes","Блюда"]],
    help:[["steps","Как жить на даче"],["controls","Управление"],["places","Места"]]};
  function caption(text){return create("p","fh-caption",text);}
  function empty(title,text){const box=create("div","fh-empty");box.append(create("h3",null,title),caption(text));return box;}
  function row(title,desc,art) {
    const r=create("div","fh-row"), text=create("div","fh-row-copy");
    if(art){const tile=create("span","fh-item-art");tile.append(art);r.append(tile);}
    text.append(create("h3",null,title));if(desc)text.append(caption(desc));r.append(text); return r;
  }
  function tabButton(id,name,active){
    const b=textButton("tab",name,id,"fh-tab");attr(b,"aria-pressed",active);return b;
  }
  function renderPanel(reset=false){
    if(!u?.mode)return;
    const sig=currentSignature();if(!reset && sig===u.dialogSig)return;
    const before=document.activeElement?.closest?.("[data-fh]");
    const mark=u.dialog.contains(before)?[before.dataset.fh,before.dataset.value]:null;
    const y=reset?0:u.body.scrollTop;u.dialogSig=sig;
    words(u.title,panelTitles[u.mode]);u.dialog.dataset.mode=u.mode;
    const tabs=panelTabs[u.mode] || [];u.tabs.hidden=!tabs.length;
    u.tabs.replaceChildren(...tabs.map(([id,n])=>tabButton(id,n,id===u.tab)));
    const block=document.createDocumentFragment();
    if(u.mode==="shop")shopPanel(block);
    else if(u.mode==="basket")basketPanel(block);
    else if(u.mode==="help")helpPanel(block);
    else if(u.mode==="menu")menuPanel(block);
    else sleepPanel(block);
    u.body.replaceChildren(block);u.body.scrollTop=y;
    if(mark && !reset && before!==document.activeElement){
      const replacement=[...u.dialog.querySelectorAll("button:not(:disabled)")].find(b=>b.dataset.fh===mark[0] && b.dataset.value===mark[1]);
      (replacement || u.dialog.querySelector(".fh-close")).focus({preventScroll:true});
    }
  }
  function shopPanel(block){
    const seed=u.tab==="seed",items=shopItems(u.tab), balance=number(u.s.coins);
    const line=create("div","fh-line");line.append(create("span","fh-wallet","Монет: "+balance));
    if(seed){
      const qty=create("div","fh-quantity");qty.setAttribute("role","group");qty.setAttribute("aria-label","Количество за покупку");
      for(const q of [1,5]){const b=textButton("qty",q+" шт.",String(q),"fh-small");attr(b,"aria-pressed",u.quantity===q);qty.append(b);}
      line.append(qty);
    }block.append(line);
    if(!items.length){block.append(empty("Пока нет товаров","Когда игра передаст ассортимент, он появится здесь."));return;}
    for(const item of items){
      const owned=!!(item.owned || u.s.upgrades?.[item.id]), qty=seed?u.quantity:1;
      const price=Number(item.price),valid=Number.isFinite(price) && price>=0, cost=valid?number(price)*qty:0;
      const detail=[item.desc,seed && number(item.days)?"До урожая: "+number(item.days)+" дн.":"",seed?"В запасе: "+count(u.s.seeds?.[item.id]):""].filter(Boolean).join(" · ");
      const r=row(item.name || itemName(item.id),detail,seed?icon(item.id):sprite("crown"));
      const buy=textButton(seed?"buy-seed":"buy-upgrade",!seed && owned?"Куплено":valid?"Купить · "+cost:"Нет цены",item.id,"fh-btn fh-buy");
      attr(buy,"aria-label",!seed && owned?"Куплено: "+(item.name || label(item.id)):"Купить: "+(item.name || label(item.id))+", "+cost+" монет");
      buy.disabled=!valid || (!seed && owned) || balance<cost;
      if(valid && balance<cost && (seed || !owned)){buy.title="Не хватает монет: "+(cost-balance);}
      r.append(buy);block.append(r);
    }
  }
  function basketPanel(block){
    if(u.tab==="basket"){
      const all=goods();block.append(caption("Урожай, продукты и находки. Семена лежат в отдельном слоте."));
      if(!all.length)block.append(empty("Корзина пока пуста","Собери зрелый урожай рукой или загляни к животным."));
      for(const [id,n] of all){const r=row(itemName(id),"",Object.hasOwn(crops,id)?icon(id):null);r.append(create("span","fh-stack","×"+n));block.append(r);}
    }else if(u.tab==="dishes"){
      const all=Object.entries(obj(u.s.dishes)).filter(([,n])=>count(n)>0);
      if(!all.length)block.append(empty("Готовых блюд пока нет","Загляни в рецепты и приготовь блюдо на плите в доме."));
      for(const [id,n] of all){
        const rec=recipeList().find(r=>r.id===id),r=row(itemName(id),"Порций: "+count(n)+(rec?.effect?" · "+rec.effect:""),icon("dish"));
        const b=textButton("eat","Съесть",id);attr(b,"aria-label","Съесть: "+itemName(id));r.append(b);block.append(r);
      }
    }else{
      const all=recipeList();block.append(caption(u.s.inHouse?"Ингредиенты показаны как «есть / нужно».":"Ингредиенты показаны как «есть / нужно». Готовят на плите в доме."));
      if(!all.length)block.append(empty("Здесь будет книга рецептов","Рецепты появятся, когда игра их загрузит."));
      for(const rec of all){
        const ingredients=ingredientList(rec.ingredients),enough=ingredients.every(([id,n])=>stock(id)>=n);
        const desc=ingredients.map(([id,n])=>itemName(id)+": "+stock(id)+"/"+n).join(" · ");
        const meta=[desc,typeof rec.effect==="string"?rec.effect:"",number(rec.sellPrice)?"Цена: "+number(rec.sellPrice):""].filter(Boolean).join(" · ");
        const r=row(rec.name || label(rec.id),meta,icon("dish")),b=textButton("cook","Готовить",rec.id);
        b.disabled=!(rec.canCook ?? (enough && u.s.inHouse)) || typeof u.api.cookRecipe!=="function";
        attr(b,"aria-label","Готовить: "+(rec.name || label(rec.id)));r.append(b);block.append(r);
      }
    }
  }
  function helpPanel(block) {
    if(u.tab==="steps"){
      const marks=guide.map(([key])=>progressDone(key)),n=marks.filter(Boolean).length;
      const line=create("div","fh-line");line.append(create("span","fh-wallet","Готово: "+n+" из 6"));
      line.append(textButton("resume","Показать подсказку"));block.append(line);
      guide.forEach(([,title,desc,details],i)=>{
        const r=row(title,details),flag=create("span","fh-step-no",marks[i]?"Да":String(i+1));
        flag.setAttribute("aria-label",marks[i]?"Выполнено":"Шаг "+(i+1));r.classList.toggle("is-done",marks[i]);r.prepend(flag);block.append(r);
      });
    }else if(u.tab==="controls"){
      block.append(row("ПК · движение","WASD или стрелки. Можно также щёлкнуть по земле, куда хочешь пойти."));
      block.append(row("ПК · действие","E рядом с предметом или животным. Клавиши 1–5 выбирают: мотыгу, семена, лейку, руку, удочку."));
      block.append(row("Телефон · движение","Коснись свободной земли. Если удобнее ходить джойстиком, включи его в меню."));
      block.append(row("Телефон · действие","Коснись нужного слота, затем клетки рядом с героем или кнопки действия. Повторное касание семян открывает выбор культуры."));
      block.append(row("Вместе на даче","Нажми имя вверху, чтобы сменить героя. Корзина открывает запасы, рецепты и готовые блюда."));
    }else landmarks.forEach(([title,desc])=>block.append(row(title,desc)));
  }
  function menuPanel(block){
    block.append(create("h3","fh-section","Быстрый переход"));
    const grid=create("div","fh-places");
    for(const [key,name] of Object.entries(places))grid.append(textButton("place",name,key));
    block.append(grid,create("h3","fh-section","На даче"));
    const opts=create("div","fh-options");
    const j=textButton("joystick","Джойстик: "+(u.s.joystickEnabled?"вкл.":"выкл."));attr(j,"aria-pressed",!!u.s.joystickEnabled);
    opts.append(j,textButton("sleep","Лечь спать"),textButton("exit","Выйти к финалу"));block.append(opts);
    block.append(caption("Сегодня: "+weatherName(u.s.weather)+". Завтра: "+weatherName(u.s.tomorrowWeather)+"."));
  }
  function sleepPanel(block){
    block.append(caption("Начнётся день "+(Math.max(1,number(u.s.day))+1)+". Завтра: "+weatherName(u.s.tomorrowWeather)+"."));
    const choices=create("div","fh-options");choices.append(textButton("cancel-sleep","Остаться"),textButton("confirm-sleep","Спать",undefined,"fh-btn fh-primary"));block.append(choices);
  }


  function chooseTool(id,fromTap) {
    if(!u || !Object.hasOwn(tools,id) || u.s.inHouse)return;
    if(id==="seed" && u.s.tool==="seed" && fromTap){u.picker=!u.picker;renderHud();return;}
    u.picker=false;call("selectTool",id);renderHud();
  }
  function isSleepPrompt() {
    const p=u?.s.prompt;return p?.type==="sleep" || p?.id==="sleep" || /спать|лечь в кровать|следующий день/i.test(String(p?.text || ""));
  }
  function act(){
    if(!u?.s.prompt?.available)return;
    if(isSleepPrompt())confirmSleep();else call("triggerAction");
  }
  function click(e){
    if(!u)return;
    const b=e.target.closest?.("[data-fh]");
    if(!b || !u.root.contains(b)){
      if(e.target===u.dialog){const r=u.dialog.getBoundingClientRect();if(e.clientX<r.left || e.clientY<r.top || e.clientX>r.right || e.clientY>r.bottom)closePanel();}
      return;
    }
    e.stopPropagation(); if(b.disabled)return;
    const action=b.dataset.fh,id=b.dataset.value;
    switch(action){
      case "hero":call("switchHero");break;
      case "yard":call("exitHouse");break;
      case "fold":u.folded=!u.folded;renderHud();break;
      case "skip":u.showGuide=false;markDone(true);renderHud();break;
      case "resume":u.showGuide=true;u.folded=false;if(!guide.every(([k])=>progressDone(k)))markDone(false);closePanel();renderHud();break;
      case "help":showTutorial();break;
      case "shop":showShop();break;
      case "menu":openPanel("menu");break;
      case "close":closePanel();break;
      case "tool":chooseTool(id,true);break;
      case "seed":u.picker=false;call("selectSeed",id);renderHud();u?.slots.seed.b.focus({preventScroll:true});break;
      case "basket":showBasket();break;
      case "act":if(u.heldClick){u.heldClick=false;}else act();break;
      case "place":closePanel();call("teleportTo",id);break;
      case "joystick":call("toggleJoystick",!u.s.joystickEnabled);break;
      case "tab":u.tab=id;renderPanel(true);u.tabs.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});break;
      case "qty":u.quantity=id==="5"?5:1;renderPanel();break;
      case "buy-seed":transact("buySeed",id,u.quantity);break;
      case "buy-upgrade":transact("buyUpgrade",id);break;
      case "cook":transact("cookRecipe",id);break;
      case "eat":transact("eatDish",id);break;
      case "sleep":confirmSleep();break;
      case "cancel-sleep":cancelSleep();break;
      case "confirm-sleep":closePanel();transact("requestSleep");break;
      case "exit":closePanel();call("exitDacha");break;
    }
  }
  function keyDown(e){
    if(!u || e.isComposing || e.ctrlKey || e.metaKey || e.altKey)return;
    if(u.mode){
      if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();if(u.mode==="sleep")cancelSleep();else closePanel();return;}
      // Isolate recorded gameplay shortcuts. The browser still handles button
      // activation (Enter/Space), focus traversal and native list scrolling.
      if(/^(Digit[1-5]|Numpad[1-5]|Key[EWASD]|Arrow|Space|Enter)/.test(e.code))e.stopImmediatePropagation();
      return;
    }
    if(u.s.inHouse || u.scene.classList.contains("is-admiring"))return;
    if(e.key==="Escape" && u.picker){
      e.preventDefault();e.stopImmediatePropagation();u.picker=false;renderHud();u.slots.seed.b.focus({preventScroll:true});return;
    }
    const digit=/^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if(digit){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat) chooseTool(Object.keys(tools)[+digit[1]-1],false);}
    // E/Space and movement, including held fishing input, belong to the host.
  }

  function joyMove(e){
    if(!u || e.pointerId!==u.joyId)return;
    const r=u.joy.getBoundingClientRect(),radius=Math.max(1,Math.min(r.width,r.height)*0.32);
    let dx=(e.clientX-r.left-r.width/2)/radius,dy=(e.clientY-r.top-r.height/2)/radius;
    const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}else if(length<0.08){dx=dy=0;}
    u.knob.style.transform="translate("+Math.round(dx*radius)+"px,"+Math.round(dy*radius)+"px)";
    call("setJoystickVector",dx,dy);
  }
  function endJoy(){
    if(!u || u.joyId===null)return;
    const id=u.joyId;u.joyId=null;u.knob.style.transform="";call("setJoystickVector",0,0);
    if(u?.joy.hasPointerCapture?.(id))u.joy.releasePointerCapture(id);
  }
  function endHold(){
    if(!u || u.holdId===null)return;
    const id=u.holdId;u.holdId=null;call("setActionHeld",false);
    if(u?.action.hasPointerCapture?.(id))u.action.releasePointerCapture(id);
  }
  function setupPointers(){
    on(u.joy,"pointerdown",e=>{
      if(u.joyId!==null || e.button!==0)return;e.preventDefault();u.joyId=e.pointerId;
      try{u.joy.setPointerCapture(e.pointerId);}catch{}joyMove(e);
    });
    on(u.joy,"pointermove",joyMove);
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])on(u.joy,ev,e=>{if(e.pointerId===u.joyId)endJoy();});
    on(u.action,"pointerdown",e=>{
      if(u.holdId!==null || e.button!==0)return;
      u.heldClick=false;
      if(u.s.fishingPhase!=="catch" || typeof u.api.setActionHeld!=="function")return;
      u.holdId=e.pointerId;u.heldClick=true;
      try{u.action.setPointerCapture(e.pointerId);}catch{}call("setActionHeld",true);
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])on(u.action,ev,e=>{if(e.pointerId===u.holdId)endHold();});
  }

  function destroy(){
    if(!u)return;
    const curr=u;endJoy();endHold();clearTimeout(curr.timer);
    for(const remove of curr.unsub)remove();
    if(curr.dialog.open && typeof curr.dialog.close==="function")curr.dialog.close();
    curr.root.remove();curr.scene.classList.remove("farm-hud-mounted");u=null;
  }
  window.FarmHUD={mount,update,showToast,showShop,openShop:showShop,showTutorial,showBasket,confirmSleep,
    isModalOpen:()=>!!u?.mode,destroy};
})();

