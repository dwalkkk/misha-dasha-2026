/* Farm overlay for the gift game. The engine is the sole owner of game state. */
(() => {
  "use strict";
  if (window.FarmHUD) return;
  const coarseQuery=window.matchMedia("(pointer: coarse)");
  const compactTouchQuery=window.matchMedia("(max-width: 960px), (max-height: 520px)");
  const LESSON_KEY = "md2026_dacha_tutorial_v2", QUEST_KEY = "md2026_dacha_quests_v1";
  const assetBase = new URL("media/sprites/ui/", document.currentScript?.src || document.baseURI);
  const crops = {carrot:"Морковь",strawberry:"Клубника",sunflower:"Подсолнух",pumpkin:"Тыква",blueberry:"Черника",melon:"Дыня"};
  const tools = {hoe:"Мотыга",seed:"Семена",water:"Лейка",hand:"Рука",rod:"Удочка",pickaxe:"Кирка",axe:"Топор",scythe:"Коса"};
  const names = {
    ...crops, wood:"Дерево", stone:"Камень", eggs:"Яйца", milk:"Молоко", fish:"Рыба",
    goldfish:"Золотая рыбка", perch:"Окунь", carp:"Карп", pike:"Щука", trout:"Форель", crucian:"Карась",
    carrot_pie:"Морковный пирог", watering_can_plus:"Большая лейка", lucky_boots:"Счастливые сапоги", extra_hen:"Ещё одна курица"
  };
  const source = {
    ...Object.fromEntries(Object.keys(crops).map(id=>[id,"вырастить на огороде (семена в Магазине)"])),
    egg:"собрать в курятнике / у куриц", eggs:"собрать в курятнике / у куриц",
    milk:"подоить корову в ангаре", fish:"поймать удочкой в пруду (юго-восток)",
    wood:"разрубить ветки топором во дворе", stone:"разбить камни киркой во дворе"
  };
  const places = {house:"Дом",barn:"Ангар",field:"Огород",coop:"Курятник",pond:"Пруд",bench:"Скамейка"};
  // Intro, five real world actions, then a short epilogue. Never mutate the farm save.
  const guide = [
    {title:"Знакомство с дачей", say:"Добро пожаловать на нашу дачу, Даша! Вот наш огород, курятник, ангар, пруд и тёплый домик. Ходи по дорожкам — заборы, стены и вода не пропускают, а на веранду дома и к дверям можно подойти вплотную!", cta:"Понятно, пойдём к грядкам!"},
    {key:"hoed", title:"Вскопать грядку", cue:"Мотыга · вскопай землю", targets:["hoe"], match:/вскоп/i, done:"Первая лунка готова", say:"Выбери мотыгу, подойди к светлой земле и вскопай лунку. Вскапываем мы для того, чтобы посадить семена!", cta:"К грядке"},
    {key:"planted", title:"Посадить семена", cue:"Семена · посади в лунку", targets:["seed"], match:/посад|посе/i, done:"Семена посажены", say:"Отлично получилось! Теперь выбери семена и посади их в лунку.", cta:"Посадить семена"},
    {key:"watered", title:"Полить урожай", cue:"Лейка · полей посев", targets:["water"], match:/полить|набра.*вод/i, done:"Грядка полита", say:"Без воды ростки не вырастут. Возьми лейку и полей грядку! Когда вода закончится, её легко набрать у колодца или пруда.", cta:"Взять лейку"},
    {key:"animalOrFish", title:"Животные, ангар или рыбалка", cue:"Рука · к животным, удочка · к пруду", targets:["hand","rod"], match:/поглад|позабот|гнезд|ангар|сарай|заброс|подсеч|шкалу/i, done:"На даче стало уютнее", say:"На даче столько дел! Погладь кота, курицу или корову, загляни в ангар или закинь удочку у пруда.", cta:"Пойти посмотреть"},
    {key:"enteredHouse", title:"Наш домик и смена дня", cue:"Подойди к двери · войди в дом", targets:[], match:/войти (в дом|домой)|зайти в дом/i, done:"Мы дома", say:"Теперь поднимись на веранду и зайди в наш домик — внутри можно приготовить ужин на плите, посмотреть прогноз погоды по телевизору и лечь спать, чтобы наступило утро и урожай вырос!", cta:"К дому"}
  ];
  const finale={title:"Добро пожаловать домой",say:"Ты всё освоила! Теперь дача полностью в твоих руках — открылись уютные задания дня!",cta:"Открыть задания дня"};
  const questDefs={
    egg:["Загляни в курятник","Возьми яйцо из гнезда или позаботься о курице."],
    fish:["Поймай рыбу в пруду","Возьми удочку, дождись поклёвки и удерживай рыбку в полоске."],
    cook:["Приготовь блюдо на плите","Зайди в дом. На плите выбери рецепт, для которого есть продукты."],
    ship:["Продай свой урожай","Собери зрелые плоды рукой и положи их в ящик отправки."],
    gift:["Угости близкого домашним блюдом","С готовым блюдом подойди к Мише или Даше и выбери «Угостить»."],
    can:["Купи улучшение лейки","Открой магазин и найди большую лейку в разделе улучшений."],
    milk:["Позаботься о корове","Выбери руку и подойди к корове за свежим молоком."]
  };
  const landmarks = [
    ["Дом","Войди через дверь. Внутри есть плита, прогноз погоды и кровать."],
    ["Огород","Вскапывай светлую землю, сажай семена и поливай посевы. Зрелые растения собирай рукой."],
    ["Ангар","Подойди к большим дверям сарая. Выбери действие у входа."],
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
    const img=create("img","fh-img");
    const ver=window.__MD_APP_VERSION ? ("?v="+encodeURIComponent(window.__MD_APP_VERSION)) : "";
    img.src=new URL(file+".png"+ver,assetBase).href;
    img.alt=""; img.draggable=false; return img;
  }

  // Every stamp is drawn on its own sixteen-pixel grid, with an integer origin.
  const pal = {k:"#291c24",w:"#fff3d4",s:"#bbcfca",t:"#779291",b:"#765042",m:"#ae7549",
    h:"#e7b380",y:"#ffe07d",o:"#e58b43",r:"#df6263",d:"#963e51",v:"#8b71bb",p:"#685295",
    l:"#9bd275",g:"#51895e",a:"#71bbcd",c:"#437b98"};
  const stamps = {
    hoe: [".........k.....","........ksk....",".......ksssk...","......kktsk....",".....kmkkk.....","....kmhk.......","...kmhk........","..kmhk.........",".kmhk..........",".kbk...........","..k............"],
    pickaxe: ["....kkkkkk.....","...kssssstk....","..kstkkktssk...","..kk..kmk.ksk..",".....kmhk..kk..","....kmhk.......","...kmhk........","..kmhk.........",".kmhk..........",".kbk...........","..k............"],
    axe: ["......kkkk.....",".....kssstk....","....kssssttk...","....kssstkkk...","....kmkkk......","...kmhk........","..kmhk.........",".kmhk..........",".kbk...........","..k............"],
    scythe: ["...kkkkkkkk....","..kssssssskk...",".kstkkkkksssk..",".kk.....kmksk..",".......kmhk.k..","......kmhk.....",".....kmhk......","....kmhk.......","...kmhk........","..kbk..........","...k..........."],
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


  // Both portraits use only the front row of the elder sheets. Column two closes the eyes.
  const elderSheets = new Map();
  function elderFace(who, cls, description){
    const c=create("canvas",cls);c.width=c.height=20;c.dataset.who=who;
    attr(c,"role","img");attr(c,"aria-label",description);
    return c;
  }
  function paintFace(canvas,who,now){
    let sheet=elderSheets.get(who);
    if(!sheet){
      sheet=new Image();elderSheets.set(who,sheet);
      sheet.onload=()=>{if(u)paintFaces(performance.now());};
      const url=new URL("../characters/"+who+"_elder_32.png",assetBase);
      url.searchParams.set("v",who==="dasha"?"farm-gait1":"farm-eyes2");sheet.src=url.href;
    }
    if(!sheet.complete || !sheet.naturalWidth)return;
    const blink=!u.motion?.matches && (now/1000+(who==="dasha"?.4:1.9))%3.9>=3.72;
    const frame=who+":"+Number(blink);if(canvas.dataset.frame===frame)return;
    const c=canvas.getContext("2d");if(!c)return;
    canvas.dataset.who=who;canvas.dataset.frame=frame;
    c.imageSmoothingEnabled=false;c.clearRect(0,0,20,20);
    c.drawImage(sheet,(blink?64:0)+6,0,20,20,0,0,20,20);
  }
  function paintFaces(now){
    if(!u?.heroFace || document.hidden)return;
    paintFace(u.heroFace,u.s.hero==="misha"?"misha":"dasha",now);
    if(u.mode==="lesson" && u.portrait){
      paintFace(u.portrait,"misha",now);paintFace(u.listener,"dasha",now);
    }
  }

  function defaults() {
    return {day:1,introSeen:true,storyChapter:null,freePlay:false,season:"summer",weather:"sunny",tomorrowWeather:"sunny",timeOfDay:"",
      coins:0,water:0,maxWater:0,hero:"dasha",inHouse:false,room:null,tool:"hoe",selectedSeed:"carrot",
      seeds:{},basket:{},dishes:{},resources:{},upgrades:{},prompt:null,joystickEnabled:false,
      minimap:null,partnerLocation:"yard",saveError:false,
      tutorialProgress:{},tutorialCounts:null,shipped:null,harvest:null,giftCount:null,boost:0,shopCatalog:[],recipes:[],fishCatalog:{},fishingPhase:""};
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
  function stored(key){try{return obj(JSON.parse(u.storage?.getItem(key) || "null"));}catch{return {};}}
  function storeData(key,value){try{u.storage?.setItem(key,JSON.stringify(value));}catch{/* Private mode: keep the current session playable. */}}
  function loadLesson(){
    const v=stored(LESSON_KEY), step=Number.isInteger(v.step)&&v.step>=0&&v.step<=6?v.step:0;
    const phase=v.phase==="closed"&&v.unlocked?"closed":v.phase==="work"&&step>0&&step<6?"work":"say";
    return {step,phase,unlocked:v.unlocked===true,base:v.base && typeof v.base==="object"?v.base:null};
  }
  function saveLesson(){storeData(LESSON_KEY,u.lesson);}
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
      picker:false,mode:"",tab:"",quantity:1,dialogSig:"",questOpen:false,questSig:"",snapReady:false,
      lesson:null,book:null,lastSeal:"",writer:0,fullLine:"",lineDone:false,
      saveWarned:false,lessonAnim:null,timer:0,joyId:null,holdId:null,heldClick:false,returnTo:null,returnMode:null};
    u.lesson=loadLesson();
    const onTouchMedia=()=>{renderHud();if(u.mode)renderPanel(true);};
    if(coarseQuery.addEventListener)on(coarseQuery,"change",onTouchMedia);
    if(compactTouchQuery.addEventListener)on(compactTouchQuery,"change",onTouchMedia);
    u.motion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const top=create("div","fh-top"), left=create("div","fh-left"), status=create("div","fh-status fh-panel");
    const day=create("div","fh-day"); u.weatherArt=icon("sun"); u.dayText=create("span");
    day.append(u.weatherArt,u.dayText);
    const money=create("div","fh-money"); u.moneyText=create("span"); money.append(icon("coin"),u.moneyText);
    const water=create("div","fh-water"); u.waterText=create("span"); const track=create("span","fh-water-track");
    u.fill=create("i"); track.setAttribute("aria-hidden","true"); track.append(u.fill); water.append(u.waterText,track);
    u.hero=button("hero","Сменить героя","fh-hero");u.heroText=create("span");
    u.heroFace=elderFace(u.s.hero,"fh-hero-face","");u.heroFace.setAttribute("aria-hidden","true");u.hero.append(u.heroFace,u.heroText);
    status.append(day,money,water,u.hero); left.append(status);
    u.indoor=create("div","fh-indoor fh-panel"); u.indoor.append(create("span",null,"В домике"),textButton("yard","Выйти во двор"));
    const aux=create("div","fh-aux");u.status=status;u.aux=aux;
    u.narrow=window.matchMedia("(max-width:619px)");if(u.narrow.addEventListener)on(u.narrow,"change",()=>renderHud());
    makeQuestRail(); aux.append(u.indoor,u.questWrap); left.append(aux);
    u.crumb=create("div","fh-crumb"); u.crumb.hidden=true;u.crumb.setAttribute("role","status");
    u.crumbCount=create("span","fh-crumb-count");u.crumbHint=create("strong");u.crumb.append(u.crumbCount,u.crumbHint);
    const commands=create("nav","fh-commands"); commands.setAttribute("aria-label","Разделы дачи");
    const help=command("help","Помощь и управление",create("span","fh-question","?"));
    const shop=command("shop","Магазин",icon("shop"),"Магазин"), menu=command("menu","Меню",sprite("settings"),"Меню");
    for(const b of [help,shop,menu]) b.setAttribute("aria-haspopup","dialog");
    commands.append(help,shop,menu);makeMinimap(commands);top.append(left,commands);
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
    u.actionIcon=icon("hand");u.actionText=create("span","fh-act-name","Действие");
    u.action.append(u.actionIcon,u.actionText);
    u.joy=create("div","fh-joy"); u.joy.setAttribute("role","group"); u.joy.setAttribute("aria-label","Джойстик движения");
    const base=sprite("mc_joy_base"); u.knob=sprite("mc_joy_knob"); u.knob.classList.add("fh-knob"); u.joy.append(base,u.knob);
    u.toast=create("div","fh-toast fh-panel"); u.toast.setAttribute("role","status"); u.toast.hidden=true;
    u.dialog=create("dialog","fh-dialog"); u.dialog.setAttribute("aria-labelledby","fh-dialog-title");
    const titlebar=create("div","fh-dialog-head"); u.title=create("h2"); u.title.id="fh-dialog-title";
    const close=button("close","Закрыть","fh-close");close.append(sprite("close")); titlebar.append(u.title,close);
    u.note=create("div","fh-note"); u.note.setAttribute("role","status");u.note.hidden=true;
    u.tabs=create("nav","fh-tabs");u.tabs.setAttribute("aria-label","Раздел панели");
    u.body=create("div","fh-scroll");u.dialog.append(titlebar,u.tabs,u.note,u.body);
    makeCinema();u.dialog.append(u.cinema);
    root.append(top,u.crumb,u.belt,u.action,u.joy,u.toast,u.dialog);
    scene.classList.add("farm-hud-mounted");rootEl.append(root);
    if(typeof ResizeObserver!=="undefined"){
      const ro=new ResizeObserver(()=>{
        if(!u || u.root!==root)return;
        root.classList.toggle("fh-room-for-shop",top.clientWidth-status.offsetWidth>=248);
        if(u.crumb.hidden)return;
        const bounds=root.getBoundingClientRect(), l=status.getBoundingClientRect(), r=commands.getBoundingClientRect(), w=u.crumb.offsetWidth;
        const room=r.left-l.right>=w+16 && bounds.width>=620;
        root.classList.toggle("fh-cue-on-rail",room);
        if(room)root.style.setProperty("--fh-cue-x",Math.round(Math.max(l.right+8+w/2,Math.min(bounds.left+bounds.width/2,r.left-8-w/2))-bounds.left)+"px");
      });
      [status,top,commands,u.crumb].forEach(el=>ro.observe(el));u.unsub.push(()=>ro.disconnect());
    }
    on(root,"click",click);
    bindLegacyMapActors();bindStoveEntry();
    for(const event of ["pointerdown","pointerup","pointermove","pointercancel"]) on(root,event,e=>e.stopPropagation());
    on(u.dialog,"cancel",e=>{e.preventDefault();e.stopPropagation();if(u.mode==="lesson")finishLesson(false);else closePanel();});
    on(u.dialog,"close",()=>{if(u && !u.dialog.open && u.mode) closePanel();});
    on(scene,"keydown",keyDown,true);
    on(scene,"keyup",e=>{
      const movement=/^(Key[WASD]|Arrow)/.test(e.code);
      if(u?.mode && !movement){e.stopImmediatePropagation();}
    },true);
    on(document,"pointerdown",e=>{
      if(u?.picker && !u.belt.contains(e.target)){u.picker=false;renderHud();}
      if(u?.questOpen && !u.questWrap.contains(e.target))setQuestOpen(false);
    },true);
    on(window,"blur",()=>{endJoy();endHold();});
    on(document,"visibilitychange",()=>{if(document.hidden){endJoy();endHold();}});
    setupPointers();
    renderHud();
    // The host sends its authoritative snapshot immediately after mount; let the epilogue fade land first.
    if(u.motion?.addEventListener)on(u.motion,"change",()=>{if(u.mode==="lesson"){u.lessonAnim?.cancel();animateLine(false);}paintFaces(performance.now());});
    if(scene.matches("dialog[open]") && !scene.contains(document.activeElement)){
      root.tabIndex=-1;root.focus({preventScroll:true});
    }
  }

  function makeCinema(){
    const box=create("section","fh-cinema");
    const art=create("div","fh-cine-art"),pair=create("div","fh-cine-pair");
    u.portrait=elderFace("misha","fh-speaker","Миша говорит");u.listener=elderFace("dasha","fh-listener","Даша слушает");
    pair.append(u.portrait,u.listener);art.append(pair,create("span","fh-cine-name","Миша"));
    const copy=create("div","fh-cine-copy"), meta=create("div","fh-cine-meta");
    u.folio=create("span");u.seal=create("span","fh-cine-seal");meta.append(u.folio,u.seal);
    u.cTitle=create("h2");u.cTitle.id="fh-lesson-title";
    // A hidden copy reserves the full line height; screen readers get the complete line just once.
    u.reveal=button("reveal","Показать реплику целиком","fh-reveal");
    u.fixedLine=create("span","fh-cine-ghost");u.fixedLine.setAttribute("aria-hidden","true");
    u.visibleLine=create("span");u.visibleLine.setAttribute("aria-hidden","true");
    u.accessLine=create("p","fh-sr");u.accessLine.id="fh-lesson-line";u.reveal.append(u.fixedLine,u.visibleLine);
    copy.append(meta,u.cTitle,u.reveal,u.accessLine);
    const foot=create("div","fh-cine-foot");u.skip=textButton("skip","Пропустить обучение",undefined,"fh-cine-skip");
    u.next=textButton("next","Дальше",undefined,"fh-primary");foot.append(u.skip,u.next);
    box.append(art,copy,foot);box.hidden=true;u.cinema=box;
  }
  function stopWriter(){if(u?.writer)cancelAnimationFrame(u.writer);if(u)u.writer=0;}
  function revealLine(){if(!u || u.lineDone)return;u.lineDone=true;words(u.visibleLine,u.fullLine);}
  function animateLine(restart=true){
    stopWriter();const owner=u,line=u.fullLine;let nextPortrait=0,lastSound=-Infinity;
    if(restart){u.lineDone=false;words(u.visibleLine,"");}
    if(u.motion?.matches)revealLine();
    const start=performance.now()-(u.lineDone?line.length:u.visibleLine.textContent.length)*19;
    const frame=now=>{
      if(u!==owner || u.mode!=="lesson")return;
      if(!document.hidden){
        if(now>=nextPortrait){
          paintFaces(now);
          nextPortrait=now+95;
        }
        if(!u.lineDone){
          const n=Math.min(line.length,Math.floor((now-start)/19)+1),part=line.slice(0,n);
          if(part!==u.visibleLine.textContent){
            words(u.visibleLine,part);
            if(now-lastSound>=150 && /[а-яё]/i.test(part.slice(-1))){
              if(typeof window.__mdPlaySfx==="function")window.__mdPlaySfx("blip");
              else window.__playFoley?.("type_click",0.10);
              lastSound=now;
            }
          }
          if(n>=line.length)u.lineDone=true;
        }
      }
      if(!u.motion?.matches)u.writer=requestAnimationFrame(frame);
    };
    frame(performance.now());
  }
  function renderCinema(){
    const t=u.lesson,scene=guide[t.step] || finale;
    attr(u.dialog,"aria-labelledby","fh-lesson-title");attr(u.dialog,"aria-describedby","fh-lesson-line");
    u.cinema.hidden=false;words(u.folio,t.step===6?"Задания дня":"Обучение · Шаг "+(t.step+1)+"/6");
    words(u.seal,u.lastSeal);u.seal.hidden=!u.lastSeal;
    words(u.cTitle,scene.title);words(u.fixedLine,scene.say);words(u.accessLine,"Миша: "+scene.say);
    words(u.next,scene.cta);attr(u.next,"aria-label",scene.cta);u.next.title=scene.cta;
    u.skip.hidden=t.step===6;u.fullLine=scene.say;animateLine();
  }
  function beginLesson(){
    if(!u)return;
    const unlocked=u.lesson.unlocked;
    u.lesson={step:0,phase:"say",unlocked,base:null};u.lastSeal="";saveLesson();openPanel("lesson");
  }
  function finishIntro(tutorial){
    if(!u)return;
    if(tutorial){beginLesson();return;}
    if(u.lesson.phase==="say"&&u.lesson.step===0){finishLesson(false);u.scene.focus({preventScroll:true});}
  }
  function finishLesson(openQuests){
    u.lesson.phase="closed";u.lesson.unlocked=true;u.lesson.base=null;u.lastSeal="";
    saveLesson();if(u.mode)closePanel();trackQuests();renderHud();
    setQuestOpen(openQuests);u.questPill.focus({preventScroll:true});
  }
  function measureStep(){
    const s=u.s,key=guide[u.lesson.step]?.key;
    return {flag:s.tutorialProgress?.[key]===true,n:Number.isFinite(s.tutorialCounts?.[key])?s.tutorialCounts[key]:null,
      seeds:count(s.seeds),water:number(s.water),care:count(s.resources?.fish)+count(s.resources?.eggs)+count(s.resources?.milk),inside:!!s.inHouse};
  }
  function nextLine(){
    const t=u.lesson;if(t.step===6){finishLesson(true);return;}
    u.lastSeal="";
    if(t.step===0){t.step=1;saveLesson();openPanel("lesson");return;}
    t.phase="work";t.base=u.snapReady?measureStep():null;saveLesson();closePanel();renderHud();
    (u.s.inHouse?u.indoor.querySelector("button"):u.slots[guide[t.step].targets[0]]?.b || u.scene).focus?.({preventScroll:true});
  }
  function advanceStep(){
    const t=u.lesson;u.lastSeal=guide[t.step].done;t.step++;t.phase="say";t.base=null;
    if(t.step===6)t.unlocked=true;
    saveLesson();trackQuests();showToast(u.lastSeal);openPanel("lesson");
  }
  function checkLesson(){
    const t=u.lesson;if(!u.s.introSeen || u.scene.querySelector("[data-farm-story][open]") || t.phase==="closed" || u.mode || window.FarmInterior?.isModalOpen?.())return;
    if(t.phase==="say"){
      if(!u.scene.querySelector(".dacha-fade.is-on"))openPanel("lesson");
      return;
    }
    const now=measureStep(),key=guide[t.step].key,b=t.base;
    if(!b || (now.n!==null && b.n!==null && now.n<b.n)){t.base=now;saveLesson();return;}
    if(!now.flag)return;
    // Counts let a replay wait for another real action even though first-time flags stay true.
    if(!b.flag || (now.n!==null && b.n!==null && now.n>b.n) ||
      (now.n===null && (key==="planted"&&now.seeds<b.seeds || key==="watered"&&now.water<b.water ||
       key==="animalOrFish"&&now.care>b.care || key==="enteredHouse"&&now.inside&&!b.inside)))advanceStep();
  }
  function renderGuide(){
    const t=u.lesson,step=guide[t.step],work=t.phase==="work"&&!u.mode;
    u.crumb.hidden=!work;
    if(work){
      words(u.crumbCount,"Обучение · Шаг "+(t.step+1)+"/6");
      words(u.crumbHint,u.s.inHouse?"Сначала выйди во двор":t.step===3&&!u.s.water?"Набери воды у колодца":step.cue);
    }
    const light=!!step && t.phase!=="closed" && (!u.mode || u.mode==="lesson");
    for(const [key,{b}] of Object.entries(u.slots))b.classList.toggle("fh-spot",!!(light&&!u.s.inHouse&&step.targets?.includes(key)));
    const highlightAction=!!(light && !u.action.hidden && step.match?.test(String(u.s.prompt?.text)));
    u.action.classList.toggle("fh-spot",highlightAction);
    u.indoor.querySelector("button").classList.toggle("fh-spot",!!(work&&u.s.inHouse));
    renderQuests();
  }
  const mapKeys=[
    ["house","Дом",64,15,"#f7b984"],["field","Грядки",51,26,"#e4be62"],
    ["well","Колодец",53,25,"#b2d8d5"],["coop","Курятник",50,17,"#fbdf9d"],
    ["barn","Амбар",44,23,"#e99684"],["pond","Пруд",70,35,"#69e7ff"],
    ["bench","Лавочка",53,18,"#c4a4e5"]
  ];
  const mapGlyphs={
    house:["...x...","..xxx..",".xxxxx.","xxxxxxx",".xxxxx.",".xx.xx.",".xx.xx."],
    field:[".......",".xxxxx.",".......",".xxxxx.",".......",".xxxxx.","......."],
    well:["..xxx..",".xxxxx.","xx...xx",".x...x.",".x...x.",".xxxxx.","..xxx.."],
    coop:["...x...","..xxx..",".xx.xxx","xxxxx..",".xxx...","..x.x..","......."],
    barn:["..xxx..",".xxxxx.","xxxxxxx","xx...xx","xx.x.xx","xx...xx","xxxxxxx"],
    pond:[".......","...x...","..xxx..",".xxxxx.",".xxxxx.","..xxx..","......."],
    bench:[".......",".xxxxx.",".x...x.","xxxxxxx",".x...x.",".x...x.","......."],
    player:["...x...","..xxx..","..xxx..","..xxx..",".xxxxx.","...x...","......."],
    partner:[".......",".xx.xx.","xxxxxxx","xxxxxxx",".xxxxx.","..xxx..","...x..."]};
  function mapStamp(c,id,x,y,color,size=1){
    const rows=mapGlyphs[id];if(!rows)return;
    const points=[];rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==="x")points.push([x+(i-3)*size,y+(j-3)*size]);}));
    c.fillStyle="#32292a";for(const [a,b] of points)c.fillRect(a-1,b-1,size+2,size+2);
    c.fillStyle=color;for(const [a,b] of points)c.fillRect(a,b,size,size);
  }
  function mapIcon(id,color){
    const el=create("canvas");el.width=el.height=11;el.setAttribute("aria-hidden","true");
    const c=el.getContext("2d");if(c){c.imageSmoothingEnabled=false;mapStamp(c,id,5,5,color);}return el;
  }
  const mapAliases={door:"house",farmhouse:"house",garden:"field",beds:"field",gardenBeds:"field",
    barnDoor:"barn",pondSouth:"southPond",pond_south:"southPond",pond2:"southPond"};
  function makeMinimap(nav){
    const dock=create("aside","fh-map");attr(dock,"aria-label","Миникарта дачи");
    u.mapToggle=textButton("map","Карта",undefined,"fh-map-toggle");
    const panel=create("section","fh-map-panel fh-panel");panel.id="fh-map-panel";attr(u.mapToggle,"aria-controls",panel.id);
    u.mapPanel=panel;u.mapDock=dock;
    const plot=button("map-scale","Показать всю дачу","fh-map-view");
    u.mapCanvas=create("canvas");u.mapCanvas.width=288;u.mapCanvas.height=176;attr(u.mapCanvas,"aria-hidden","true");plot.append(u.mapCanvas);
    const legend=create("div","fh-map-legend");
    for(const [id,title,,,color] of mapKeys){
      const key=create("span","fh-map-key",title);key.prepend(mapIcon(id,color));key.dataset.place=id;legend.append(key);
    }
    u.mapActors=create("p","fh-map-actors");u.mapPlayer=create("span","fh-map-player");u.mapPartner=create("span","fh-map-partner");
    u.mapActors.append(mapIcon("player","#fff9df"),u.mapPlayer,mapIcon("partner","#ff9bb2"),u.mapPartner);
    u.pondButton=textButton("pond-hint","Где пруд?",undefined,"fh-map-pond");
    u.mapHint=create("div","fh-map-hint");u.mapHint.id="fh-pond-hint";u.mapHint.hidden=true;
    u.mapHint.append(create("p",null,"От дома иди вниз и вправо, к голубой воде. На берегу выбери удочку."),
      textButton("pond-go","К берегу пруда",undefined,"fh-btn"));
    attr(u.pondButton,"aria-controls",u.mapHint.id);u.mapPlot=plot;
    u.mapZoom=create("span","fh-map-zoom");plot.append(u.mapZoom);
    const side=create("div","fh-map-side");u.mapGoal=create("p","fh-map-goal");
    side.append(legend,u.mapActors,u.mapGoal,u.pondButton,u.mapHint);panel.append(plot,side);dock.append(u.mapToggle,panel);nav.append(dock);
    u.mapMedia=window.matchMedia("(min-width:1000px) and (min-height:600px)");u.mapChoice=null;u.pondHint=false;
    u.mapSeen=Object.create(null);u.mapSig="";u.mapClassic=u.scene.dataset.layout==="classic";
    if(u.mapMedia.addEventListener)on(u.mapMedia,"change",()=>renderMinimap());
    const owner=u;
    if(u.mapClassic)u.classicGeo=window.FarmLayout?.classic?.();
    else if(u.scene.dataset.layout==="archive")window.FarmLayout?.load?.().then(pack=>{
      if(u!==owner)return;u.mapArt=pack?.back;u.mapSig="";renderMinimap();
    }).catch(()=>{});
  }
  // Old snapshots have no actors. Observe the already-drawn outdoor sprites, never simulate
  // movement or patch the canvas prototype. A partner outside the camera keeps a last-seen marker.
  function bindLegacyMapActors(){
    const owner=u,ps=window.PixelSprites,game=u.scene.querySelector("canvas.dacha-canvas");
    const original=ps?.drawElderCharacter;if(!game || typeof original!=="function")return;
    if(Object.getOwnPropertyDescriptor(ps,"drawElderCharacter")?.writable!==true)return;
    const track=function(ctx,who,x,y,scale){
      if(u===owner && !owner.s.minimap && ctx?.canvas===game && !owner.s.inHouse && (who==="misha"||who==="dasha")){
        const v=owner.mapSeen[who] || (owner.mapSeen[who]={});
        v.x=(x+8*scale)/16;v.y=(y+23*scale)/16;v.seen=performance.now();
      }
      return original.apply(this,arguments);
    };
    ps.drawElderCharacter=track;
    owner.unsub.push(()=>{if(ps.drawElderCharacter===track)ps.drawElderCharacter=original;});
  }
  function mapPoint(p,w,h,tile,unit){
    if(!p)return null;
    const tx=p.tx??p.tileX,ty=p.ty??p.tileY,explicit=tx!=null && ty!=null;
    let x=explicit?tx:p.x??p[0],y=explicit?ty:p.y??p[1];
    if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    if(!explicit && (unit==="px" || unit==="world" || unit==="pixels" || (!unit && (x>w || y>h)))){x/=tile;y/=tile;}
    return [Math.max(0,Math.min(w-1,x)),Math.max(0,Math.min(h-1,y))];
  }
  function mapData(){
    const s=u.s,m=obj(s.minimap),g=u.classicGeo,dim=(n,d)=>Number.isFinite(n)&&n>0?n:d;
    const tile=dim(m.tileSize,16),cells=n=>n>256?n/tile:n;
    const w=dim(m.cols??m.widthTiles??cells(m.width??m.w),g?.data.width||80),h=dim(m.rows??m.heightTiles??cells(m.height??m.h),g?.data.height||65);
    const points={},src=m.landmarks || m.markers || m.places || m.points || {};
    const entries=Array.isArray(src)?src.map(a=>[a?.id??a?.key??a?.kind,a]):Object.entries(obj(src));
    for(const [raw,v] of entries){const id=mapAliases[raw]||raw,p=mapPoint(v,w,h,tile,v?.units||m.units);if(p)points[id]=p;}
    const geo=g?{house:g.points.door,field:g.mid(g.field.tx,g.field.ty),barn:g.points.barnDoor,
      coop:g.points.coop,well:g.points.well,pond:g.points.pond,bench:g.points.bench}:null;
    for(const [id,,x,y] of mapKeys)points[id]??=mapPoint(geo?.[id],w,h,tile,"px")||[x*w/80,y*h/65];
    if(!g&&!m.terrain)points.southPond??=[38*w/80,52*h/65];
    const me=s.hero==="misha"?"misha":"dasha",other=me==="misha"?"dasha":"misha";
    const actors=m.actors||{},now=performance.now();
    const known=(who,live,location)=>{
      if(location==="house"||location==="barn")return {p:points[location],last:false};
      const current=mapPoint(live,w,h,tile,live?.units||m.units);
      if(current)return {p:current,last:false};
      const seen=u.mapSeen[who];
      if(seen)return {p:[seen.x,seen.y],last:now-seen.seen>1200};
      const spawn=mapPoint(g?.points.spawn,w,h,tile,"px")||[63.5*w/80,18.5*h/65];
      return {p:who===me?spawn:[spawn[0]-2,spawn[1]+1],start:true,last:true};
    };
    return {w,h,points,me,other,player:known(me,m.player??m.hero??actors[me],s.inHouse?s.room||"house":null),
      partner:known(other,m.partner??m.companion??actors[other],s.partnerLocation)};
  }
  function mapObjective(d){
    if(u.pondHint)return ["pond","Дорога к пруду"];
    const t=u.lesson;
    if(t.phase==="work"&&guide[t.step])return [[null,"field","field","field","coop","house"][t.step],guide[t.step].title];
    const goal=!u.s.freePlay&&u.s.storyChapter?.goals?.find(q=>!q.done);
    const story={firstPlot:"field",supper:"house",postcard:"mailbox",breakfast:"coop",barn:"barn",catch:"pond",
      pondBench:"bench",pie:"house",hearth:"house",harvest:"field",sale:"bin",upgrade:"mailbox",letterHome:"mailbox",
      treat:"partner",rare:"field",feast:"mailbox",sunset:"bench"};
    if(goal&&story[goal.id])return [story[goal.id],goal.text];
    const quest=u.book?.ids?.find(id=>!u.book.done?.includes(id));
    const places={egg:"coop",milk:"barn",fish:"pond",cook:"house",ship:"bin",gift:"partner",can:"mailbox"};
    return quest?[places[quest],questDefs[quest][0]]:[null,"Все дела на сегодня сделаны"];
  }
  function mapGround(d,m){
    const revision=m.tilled?.length||0;
    if(u.mapGround&&u.groundRev===revision&&u.groundTerrain===m.terrain&&u.groundArt===u.mapArt)return u.mapGround;
    const g=create("canvas"),n=4;g.width=d.w*n;g.height=d.h*n;
    const c=g.getContext("2d");if(!c)return null;c.imageSmoothingEnabled=false;
    const paint=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const palette={w:"#4d9ba4",t:"#60734e",g:"#91a765",p:"#e0ca9a",d:"#cdac78"};
    for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++){
      const ch=m.terrain?.[y]?.[x]||"g",a=x*n,b=y*n;
      paint(a,b,n,n,palette[ch]);if(ch==="w"&&(x+2*y)%4===0)paint(a,b+2,3,1,"#86c6c1");
      if((ch==="g"||ch==="t")&&(x*7+y*3)%11===0)paint(a+1,b+1,1,1,"#708657");
    }
    if(u.mapArt){c.globalAlpha=m.terrain?.length ? .36 : 1;c.drawImage(u.mapArt,0,0,g.width,g.height);c.globalAlpha=1;}
    for(const trail of m.trails||[])for(let i=1;i<trail.length;i++){
      const [x,y]=trail[i-1],[xx,yy]=trail[i],steps=Math.max(1,Math.ceil(Math.hypot(xx-x,yy-y)*n));
      for(let j=0;j<=steps;j++){const v=j/steps;paint(Math.round((x+(xx-x)*v)*n),Math.round((y+(yy-y)*v)*n),2,2,"#e6cc98");}
    }
    for(const f of m.fixtures||[]){
      const a=f.x*n,b=f.y*n,w=f.w*n,h=f.h*n;paint(a,b,w,h,"#795c48");paint(a+1,b+1,w-2,h-2,"#b58a69");
      if(f.key==="coop"){ // The fenced run occupies the eastern half of the coop footprint.
        const x=a+Math.floor(w*.5);paint(x,b+2,a+w-x-1,h-3,"#bdac71");
        paint(x,b+h-3,a+w-x,1,"#604a35");for(let j=x;j<a+w;j+=4)paint(j,b+h-5,1,5,"#604a35");
      }
    }
    const bed=(x,y,w,h)=>{paint(x*n,y*n,w*n,h*n,"#8e6245");for(let i=1;i<h*n;i+=3)paint(x*n+1,y*n+i,w*n-2,1,"#b98859");};
    for(const b of m.beds||[])bed(b.x,b.y,b.w,b.h);
    for(const [x,y] of m.tilled||[])bed(x,y,1,1);
    u.mapGround=g;u.groundArt=u.mapArt;u.groundRev=revision;u.groundTerrain=m.terrain;return g;
  }
  function renderMinimap(){
    if(!u?.mapPanel)return;
    const open=(u.mapChoice??u.mapMedia.matches) && !(u.questOpen&&!u.mapMedia.matches);
    u.mapPanel.hidden=!open;u.root.classList.toggle("fh-map-open",open);attr(u.mapToggle,"aria-expanded",open);
    u.mapToggle.title=open?"Свернуть карту":"Развернуть карту";if(!open)return;
    const d=mapData(),m=obj(u.s.minimap),hint=u.pondHint,cn=u.mapCanvas,w=cn.width,h=cn.height;
    const [goal,caption]=mapObjective(d),gp=goal==="partner"?d.partner.p:d.points[goal];
    u.mapHint.hidden=!hint;attr(u.pondButton,"aria-expanded",hint);words(u.pondButton,hint?"Скрыть путь":"Где пруд?");
    words(u.mapZoom,u.fullMap?"Вся дача · приблизить":"Усадьба · отдалить");words(u.mapGoal,(goal?"Цель: ":"")+caption);
    for(const k of u.mapPanel.querySelectorAll(".fh-map-key"))k.classList.toggle("fh-target",k.dataset.place===goal);
    const hero=d.me==="misha"?"Миша":"Даша",other=d.other==="misha"?"Миша":"Даша";
    words(u.mapPlayer,hero+(d.player.last?" · след":""));words(u.mapPartner,other+(d.partner.last?" · след":""));
    attr(u.mapPlot,"aria-label",(u.fullMap?"Приблизить усадьбу":"Показать всю дачу")+". "+u.mapGoal.textContent);
    const home=mapKeys.map(([id])=>d.points[id]).concat([d.player.p,d.partner.p,gp].filter(Boolean));
    const xs=home.map(p=>p[0]),ys=home.map(p=>p[1]),margin=4;
    let x0=0,y0=0,x1=d.w,y1=d.h;
    if(!u.fullMap){x0=Math.max(0,Math.floor(Math.min(...xs))-margin);x1=Math.min(d.w,Math.ceil(Math.max(...xs))+margin+1);
      y0=Math.max(0,Math.floor(Math.min(...ys))-margin);y1=Math.min(d.h,Math.ceil(Math.max(...ys))+margin+1);}
    const scale=Math.min(w/(x1-x0),h/(y1-y0)),ox=(w-(x1-x0)*scale)/2,oy=(h-(y1-y0)*scale)/2;
    const xy=p=>[Math.round(ox+(p[0]-x0)*scale),Math.round(oy+(p[1]-y0)*scale)];
    const a=xy(d.player.p),b=xy(d.partner.p),focus=gp&&xy(gp);
    const sig=JSON.stringify([x0,x1,y0,y1,d.points,a,b,goal,focus,hero,hint,m.tilled?.length,!!u.fullMap]);
    if(sig===u.mapSig)return;u.mapSig=sig;
    const c=cn.getContext("2d");if(!c)return;c.imageSmoothingEnabled=false;
    const ground=mapGround(d,m);c.fillStyle="#526747";c.fillRect(0,0,w,h);
    // Expand the sampled world on a single square grid; do not squash a 65-row map.
    if(ground)c.drawImage(ground,Math.round(ox-x0*scale),Math.round(oy-y0*scale),Math.round(d.w*scale),Math.round(d.h*scale));
    if(focus){const [x,y]=focus;c.fillStyle="#573a24";c.fillRect(x-9,y-9,19,19);c.fillStyle="#ffe080";c.fillRect(x-8,y-8,17,17);
      c.fillStyle="#735b3c";c.fillRect(x-6,y-6,13,13);}
    for(const [id,,,,color] of mapKeys){const [x,y]=xy(d.points[id]);mapStamp(c,id,x,y,color);}
    // Keep both figures readable when standing in the same doorway.
    const shared=Math.hypot(a[0]-b[0],a[1]-b[1])<10;
    if(shared){c.fillStyle="#423937";c.fillRect(a[0]-4,a[1]-1,9,2);}
    mapStamp(c,"partner",b[0]-(shared?5:0),b[1]-3,"#ff9bb2");
    mapStamp(c,"player",a[0]+(shared?5:0),a[1]-3,"#fff9df");
  }

  function makeQuestRail(){
    u.questWrap=create("div","fh-quest-wrap");u.questWrap.hidden=true;
    u.questPill=button("quests","Задания дня","fh-quest-pill");
    const mark=create("span","fh-quest-mark");mark.setAttribute("aria-hidden","true");u.qCount=create("span","fh-quest-count");
    u.questPill.append(mark,create("span",null,"Задания"),u.qCount);
    u.drawer=create("section","fh-quest-drawer fh-panel");u.drawer.id="fh-quests";u.drawer.hidden=true;
    u.drawer.setAttribute("aria-labelledby","fh-quest-title");attr(u.questPill,"aria-controls",u.drawer.id);
    u.qTitle=create("h3");u.qTitle.id="fh-quest-title";u.qAward=create("p","fh-quest-award");u.qList=create("ul");
    u.drawer.append(u.qTitle,u.qAward,u.qList);u.questWrap.append(u.questPill,u.drawer);
  }
  function questSample(){
    const s=u.s;
    return {egg:number(s.resources?.eggs),milk:number(s.resources?.milk),fish:count(s.resources?.fish),
      dish:count(s.dishes),produce:count(s.basket),coins:number(s.coins),can:!!s.upgrades?.watering_can_plus,
      shipped:Number.isFinite(s.shipped)?s.shipped:null,gift:Number.isFinite(s.giftCount)?s.giftCount:null};
  }
  function trackQuests(){
    if(!u.snapReady || !u.lesson.unlocked)return;
    const day=Math.max(1,number(u.s.day)),v=questSample();
    if(!u.book)u.book=stored(QUEST_KEY);
    let b=u.book;
    if(b.day!==day || !Array.isArray(b.ids) || b.ids.length!==3 || !b.ids.every(id=>Object.hasOwn(questDefs,id))){
      const menu=[["egg","fish","ship"],["milk","cook","gift"],["fish","ship","can"],["egg","cook","gift"]];
      const ids=menu[(day-1)%menu.length].map(id=>id==="egg"&&v.egg>0&&!v.milk?"milk":id==="can"&&v.can?"cook":id==="gift"&&v.gift===null?"ship":id);
      b=u.book={day,ids,done:[],stamps:number(b.stamps),last:v};storeData(QUEST_KEY,b);u.questSig="";return;
    }
    if(!Array.isArray(b.done))b.done=[];const a=b.last || v;
    if(Object.keys(v).every(k=>v[k]===a[k]))return;
    const yes={egg:v.egg>a.egg,milk:v.milk>a.milk,fish:v.fish>a.fish,cook:v.dish>a.dish,can:v.can&&!a.can,
      ship:v.shipped!==null && a.shipped!==null?v.shipped>a.shipped:v.produce<a.produce&&v.coins>a.coins,
      gift:v.gift!==null && a.gift!==null && v.gift>a.gift && v.dish<a.dish};
    const earned=b.ids.filter(id=>!b.done.includes(id)&&yes[id]);
    b.last=v;if(earned.length){b.done.push(...earned);b.stamps=number(b.stamps)+earned.length;u.questSig="";
      showToast("Марка в дневник: "+questDefs[earned[0]][0]);}
    storeData(QUEST_KEY,b);
  }
  function setQuestOpen(open){
    if(!u)return;u.questOpen=!!open && u.lesson.unlocked;renderQuests();renderMinimap();
  }
  function renderQuests(){
    const b=u.book,available=u.lesson.unlocked&&!!b?.ids;
    u.questWrap.hidden=!available;u.drawer.hidden=!available||!u.questOpen;
    attr(u.questPill,"aria-expanded",available&&u.questOpen);if(!available)return;
    const reqs=b.ids.map(id=>questNeeds(id));
    const sig=JSON.stringify([b.day,b.ids,b.done,b.stamps,reqs.map(items=>items.map(([id,n])=>[id,n,stock(id)]))]);if(sig===u.questSig)return;u.questSig=sig;
    words(u.qTitle,"Задания дня · День "+b.day);words(u.qCount,b.done.length+"/"+b.ids.length);
    attr(u.questPill,"aria-label","Задания дня: "+b.done.length+" из "+b.ids.length);
    words(u.qAward,"Марки за дела: "+number(b.stamps));u.qAward.title="За каждое выполненное задание — марка в дневник.";
    const expanded=new Set([...u.qList.querySelectorAll("details[open]")].map(d=>d.dataset.quest));
    u.qList.replaceChildren(...b.ids.map((id,i)=>{
      const li=create("li"),done=b.done.includes(id);li.classList.toggle("is-done",done);
      const flag=create("span","fh-quest-stamp",done?"Да":"");attr(flag,"aria-label",done?"Выполнено":"Не выполнено");
      const detail=create("details"),title=create("summary");detail.dataset.quest=id;detail.open=expanded.has(id);
      title.append(flag,create("strong",null,questDefs[id][0]));detail.append(title,create("small",null,questDefs[id][1]));
      if(!done && reqs[i].length)detail.append(ingredientRows(reqs[i]));
      li.append(detail);return li;
    }));
  }
  function supportsTouch(){
    if(/[?&]touch=1\b/.test(location.search))return true;
    if(/[?&]touch=0\b/.test(location.search))return false;
    if(coarseQuery.matches)return true;
    return navigator.maxTouchPoints>0 && compactTouchQuery.matches;
  }
  function contextActionLabel(s,pr){
    if(s.fishingPhase==="catch")return "Держать";
    if(s.fishingPhase==="bite")return "Подсечь";
    if(s.fishingPhase==="wait")return "Ждать клёв";
    const raw=String(pr?.text||"").trim();
    if(raw){
      if(raw==="Вскопать землю")return "Вскопать";
      if(raw==="Отправить урожай и рыбу")return "Продать урожай";
      if(raw==="Почтовый ящик и дневник")return "Открыть почту";
      if(raw==="Позаботиться о корове")return "Погладить корову";
      if(/^Погладить курочку\s+\d+$/i.test(raw))return "Погладить курочку";
      if(/^Погладить цыплёнка\s+\d+$/i.test(raw))return "Погладить цыплёнка";
      if(/^Урожай созрел/i.test(raw))return "Нужна рука";
      if(/^Камень · /i.test(raw))return "Нужна кирка";
      if(/^Ветка · /i.test(raw))return "Нужен топор";
      if(/^Сорняк · /i.test(raw))return "Нужна коса";
      return raw;
    }
    if(s.inHouse)return "Осмотреть";
    return ({hoe:"Вскопать",seed:"Посадить",water:"Полить",hand:"Осмотреть",rod:"Удочка",pickaxe:"Кирка",axe:"Топор",scythe:"Коса"})[s.tool]||"Осмотреть";
  }
  function contextActionIcon(s,pr,selected){
    if(s.inHouse||!tools[s.tool])return "hand";
    const txt=String(pr?.text||"");
    if(pr?.available){
      if(/набра.*вод/i.test(txt))return "water";
      if(/поглад|коров|курочк|цыпл|кота|гнезд|войти|лавоч|верхом|почт|отправ|продать|поговор|угост|собрать/i.test(txt))return "hand";
      if(/камень|разровн/i.test(txt))return "pickaxe";
      if(/ветк|росток/i.test(txt))return "axe";
      if(/сорняк|трав/i.test(txt))return "scythe";
    }
    return s.tool==="seed"?selected:s.tool;
  }
  function renderHud() {
    if(!u) return;
    const s=u.s, weather=weatherName(s.weather), hero=s.hero==="misha"?"Миша":"Даша";
    const touch=supportsTouch();u.root.classList.toggle("fh-touch",touch);
    words(u.dayText,"День "+Math.max(1,number(s.day))+(s.inHouse||touch?"":" · "+weather));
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
    paintFaces(performance.now());
    if(u.roomKey!==s.room){u.questOpen=false;u.roomKey=s.room;}
    const questRail=(s.inHouse||touch)&&!u.narrow.matches?u.status:u.aux;
    if(u.questWrap.parentElement!==questRail){u.questOpen=false;questRail.append(u.questWrap);}
    renderMinimap();
    words(u.indoor.firstElementChild,s.room==="barn"?"В ангаре":"В домике");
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
      words(lab,isSeed&&u.lesson.step===2&&u.lesson.phase!=="closed"?"Семена":text);if(isSeed){draw(pic,selected);attr(b,"aria-expanded",u.picker);}
      words(amount,qty===null?"":qty);amount.hidden=qty===null;attr(b,"aria-label",title);attr(b,"title",title);
    }
    u.seedMenu.hidden=!u.picker;
    if(u.picker){for(const [id,{b,qty}] of Object.entries(u.seedSlots)){
      const n=count(s.seeds?.[id]);words(qty,n);attr(b,"aria-pressed",id===selected);attr(b,"aria-label",crops[id]+": "+n);
    }}
    const pr=s.prompt || {};
    u.action.hidden=!touch||u.picker;
    const actName=contextActionLabel(s,pr);
    words(u.actionText,actName);draw(u.actionIcon,contextActionIcon(s,pr,selected));
    const description=pr.text||actName;
    attr(u.action,"aria-label",description);attr(u.action,"title",description);
    attr(u.action,"aria-disabled",!pr.available);
    if(u.holdId!==null && s.fishingPhase!=="catch") endHold();
    const joyVisible=!!s.joystickEnabled && touch;
    u.root.classList.toggle("fh-with-stick",joyVisible);
    if(!joyVisible && u.joyId!==null) endJoy(); u.joy.hidden=!joyVisible;
    renderGuide();
  }
  function update(snapshot){
    if(!u || !snapshot || typeof snapshot!=="object") return;
    for(const key of Object.keys(defaultKeys)){
      if(snapshot[key]===undefined)continue;
      if(key==="tutorialProgress")u.s[key]={...u.s[key],...obj(snapshot[key])};
      else u.s[key]=snapshot[key];
    }
    u.snapReady=true;
    if(u.stoveTap && (!u.s.inHouse || performance.now()>u.stoveTap))u.stoveTap=0;
    if(u.stoveTap && !u.mode && window.FarmInterior?.isModalOpen?.()){
      u.stoveTap=0;window.FarmInterior.keyDown?.("Escape");showKitchen();
    }
    trackQuests();checkLesson();renderHud();if(u.mode)renderPanel();
    if(snapshot.saveError && !u.saveWarned){
      u.saveWarned=true;showToast("Не удалось сохранить дачу. Можно продолжать, но не закрывай игру.",true);
    }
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
    if(id==="egg") return "Яйцо";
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
  function sourceOf(id){
    if(Object.hasOwn(source,id))return source[id];
    if(Object.hasOwn(obj(u.s.fishCatalog),id) || ["goldfish","perch","carp","pike","trout","crucian"].includes(id))return source.fish;
    return "";
  }
  function ingredientRows(items){
    const list=create("ul","fh-ingredients");
    for(const [id,n] of items){
      const have=stock(id),li=create("li"),hint=have<n?sourceOf(id):"";
      li.dataset.item=id;li.classList.toggle("is-short",have<n);
      li.append(create("span","fh-ingredient-count",itemName(id)+": "+have+"/"+n));
      if(hint)li.append(create("span","fh-source",hint));list.append(li);
    }
    return list;
  }
  function questNeeds(id){
    const limited=items=>items.filter(([k,n])=>stock(k)<n);
    if(["egg","milk","fish"].includes(id))return limited([[id,1]]);
    if(id==="ship" && !count(u.s.basket))return [[Object.hasOwn(crops,u.s.selectedSeed)?u.s.selectedSeed:"carrot",1]];
    if(id==="cook" || (id==="gift" && !count(u.s.dishes))){
      const options=recipeList().map(r=>limited(ingredientList(r.ingredients))).sort((a,b)=>a.length-b.length);
      return options[0]||[];
    }
    return [];
  }
  // Old rooms expose a nearest prompt, but not a panel id. For a direct tap on
  // the original house stove, let the room perform its usual walk/arrival first.
  // Never replace a TV/bed/table interaction or open the stove from across the room.
  function bindStoveEntry(){
    const game=u.scene.querySelector("canvas.dacha-canvas");if(!game)return;
    on(game,"pointerdown",e=>{
      u.stoveTap=0;if(!u.s.inHouse || u.s.room==="barn" || window.FarmInterior?.isModalOpen?.())return;
      const r=game.getBoundingClientRect();if(!r.width || !r.height)return;
      const w=game.width,h=game.height,fit=Math.min(w/288,h/192),z=fit>=1?Math.floor(fit):fit;if(!z)return;
      const x=((e.clientX-r.left)*w/r.width-Math.floor((w-288*z)/2))/z;
      const y=((e.clientY-r.top)*h/r.height-Math.floor((h-192*z)/2))/z;
      const stove=x>=16 && x<80 && y>=32 && y<66;
      const stoveCaption=atStove() && x>=-25 && x<100 && y>=-32 && y<32;
      if(stove || stoveCaption)u.stoveTap=performance.now()+12000;
    },true);
  }
  function atStove(){return u.s.inHouse && u.s.room!=="barn" && /^(?:готовить|приготовить(?: блюдо)?|плита|кухня)$/iu.test(
    String(window.FarmInterior?.getPrompt?.()?.text || u.s.prompt?.text || "").trim());}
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

  function showToast(message,saveWarning=false) {
    if(!u || message===undefined || message===null || !String(message).trim())return;
    // Older canvas kitchens forward their failed transaction here. Keep the ingredients and
    // sources visible (not a one-line generic error), including after a direct tap on the stove.
    if(!u.mode && u.s.inHouse && window.FarmInterior?.isModalOpen?.() && /^Не хватает ингредиентов[.!]?$/iu.test(String(message))){
      window.FarmInterior.keyDown?.("Escape");showKitchen();message="Посмотри, каких продуктов не хватает и где их найти.";
    }
    clearTimeout(u.timer);u.toast.hidden=!!u.mode;u.note.hidden=!u.mode;
    u.toast.toggleAttribute("data-storage",saveWarning===true);u.note.toggleAttribute("data-storage",saveWarning===true);
    const which=u.mode?u.note:u.toast;words(which,message);
    const owner=u;u.timer=setTimeout(()=>{if(u===owner){u.toast.hidden=u.note.hidden=true;}},saveWarning===true?5400:2400);
  }
  function openPanel(mode,tab="") {
    if(!u)return;
    const open=!!u.mode, stepChange=u.mode==="lesson" && u.dialog.open;if(!open)u.returnTo=document.activeElement;stopWriter();setQuestOpen(false);
    u.picker=false;u.mode=mode;u.tab=tab;u.dialogSig="";u.note.hidden=true;u.toast.hidden=true;
    endJoy();endHold();renderHud();renderPanel(true);
    if(!open){
      // A real nested dialog keeps the world inert, without faking a focus trap on mobile.
      if(typeof u.dialog.showModal==="function")u.dialog.showModal();
      else u.dialog.setAttribute("open","");
    }
    u.lessonAnim?.cancel();
    if(mode==="lesson" && !u.motion?.matches && u.dialog.animate){
      u.lessonAnim=u.dialog.animate([{transform:"translateY("+(stepChange?4:12)+"px)",opacity:stepChange?.72:0},
        {transform:"translateY(0)",opacity:1}],{duration:stepChange?160:235,easing:"cubic-bezier(.18,.72,.24,1)"});
    }
    (mode==="lesson"?u.next:u.dialog.querySelector(mode==="sleep"?'[data-fh="cancel-sleep"]':".fh-close"))?.focus({preventScroll:true});
  }
  function closePanel() {
    if(!u || !u.mode)return;
    stopWriter();u.lessonAnim?.cancel();u.mode="";u.tab="";u.dialogSig="";u.returnMode=null;u.note.hidden=true;
    if(u.dialog.open){if(typeof u.dialog.close==="function")u.dialog.close();else u.dialog.removeAttribute("open");}
    if(u.returnTo?.isConnected && !u.returnTo.hidden)u.returnTo.focus?.({preventScroll:true});
    u.returnTo=null;renderHud();
  }
  function showShop(snapshot){if(snapshot)update(snapshot);if(u){u.quantity=1;openPanel("shop","seed");}}
  function showTutorial(force=false){
    if(!u)return;
    if(force)beginLesson();else openPanel("help","steps");
  }
  function showKitchen(){if(u && u.s.inHouse && u.s.room!=="barn")openPanel("kitchen","recipes");}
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
    if(u.mode==="shop")key.push(s.shopCatalog,s.coins,s.seeds,s.upgrades,s.basket,s.resources);
    if(u.mode==="basket" || u.mode==="kitchen")key.push(s.basket,s.resources,s.recipes,s.dishes,s.inHouse,s.room,s.fishCatalog);
    if(u.mode==="help")key.push(u.lesson.step,u.lesson.phase,u.lesson.unlocked);
    if(u.mode==="lesson")key.push(u.lesson.step,u.lastSeal);
    if(u.mode==="menu")key.push(s.joystickEnabled,s.inHouse,s.tomorrowWeather,s.weather,s.timeOfDay);
    if(u.mode==="sleep")key.push(s.day,s.tomorrowWeather);
    return JSON.stringify(key);
  }
  const panelTitles={shop:"Магазин",basket:"Корзина",kitchen:"Кухня",help:"Помощь и управление",menu:"Меню дачи",sleep:"Закончить день?"};
  const panelTabs={shop:[["seed","Семена"],["upgrade","Улучшения"]],
    kitchen:[["recipes","Рецепты"],["dishes","Блюда"]],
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
    u.dialog.dataset.mode=u.mode;
    if(u.mode==="lesson"){renderCinema();return;}
    u.cinema.hidden=true;attr(u.dialog,"aria-labelledby","fh-dialog-title");u.dialog.removeAttribute("aria-describedby");
    words(u.title,panelTitles[u.mode]);
    const tabs=panelTabs[u.mode] || [];u.tabs.hidden=!tabs.length;
    u.tabs.replaceChildren(...tabs.map(([id,n])=>tabButton(id,n,id===u.tab)));
    const block=document.createDocumentFragment();
    if(u.mode==="shop")shopPanel(block);
    else if(u.mode==="basket" || u.mode==="kitchen")basketPanel(block);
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
      if(seed && stock(item.id)===0 && sourceOf(item.id)){
        r.querySelector(".fh-row-copy").append(create("p","fh-source","Урожай: 0 · "+sourceOf(item.id)));
      }
      const requirements=ingredientList(item.ingredients??item.requires);
      if(requirements.length)r.querySelector(".fh-row-copy").append(ingredientRows(requirements));
      const buy=textButton(seed?"buy-seed":"buy-upgrade",!seed && owned?"Куплено":valid?"Купить · "+cost:"Нет цены",item.id,"fh-btn fh-buy");
      attr(buy,"aria-label",!seed && owned?"Куплено: "+(item.name || label(item.id)):"Купить: "+(item.name || label(item.id))+", "+cost+" монет");
      buy.disabled=!valid || (!seed && owned) || balance<cost || requirements.some(([id,n])=>stock(id)<n);
      if(valid && balance<cost && (seed || !owned)){buy.title="Не хватает монет: "+(cost-balance);}
      r.append(buy);block.append(r);
    }
  }
  function basketPanel(block){
    if(u.tab==="basket"){
      const all=goods();block.append(caption("Урожай, продукты и находки. Семена лежат в отдельном слоте."));
      if(!all.length)block.append(empty("Корзина пока пуста","Собери зрелый урожай рукой или загляни к животным."));
      for(const [id,n] of all){const r=row(itemName(id),"",Object.hasOwn(crops,id)?icon(id):null);r.append(create("span","fh-stack","×"+n));block.append(r);}
      const missing=new Set([...Object.keys(crops),"egg","milk","fish","wood","stone",
        ...recipeList().flatMap(rec=>ingredientList(rec.ingredients).map(([id])=>id==="eggs"?"egg":id))].filter(id=>stock(id)===0 && sourceOf(id)));
      if(missing.size){
        block.append(create("h3","fh-section","Где найти недостающее"));
        for(const id of missing){const r=row(itemName(id)+" · 0","");r.dataset.item=id;
          r.querySelector(".fh-row-copy").append(create("p","fh-source",sourceOf(id)));block.append(r);}
      }
    }else if(u.tab==="dishes"){
      const all=Object.entries(obj(u.s.dishes)).filter(([,n])=>count(n)>0);
      if(!all.length)block.append(empty("Готовых блюд пока нет","Загляни в рецепты и приготовь блюдо на плите в доме."));
      for(const [id,n] of all){
        const rec=recipeList().find(r=>r.id===id),r=row(itemName(id),"Порций: "+count(n)+(rec?.effect?" · "+rec.effect:""),icon("dish"));
        const b=textButton("eat","Съесть",id);attr(b,"aria-label","Съесть: "+itemName(id));r.append(b);block.append(r);
      }
    }else{
      const kitchen=u.s.inHouse && u.s.room!=="barn";
      const all=recipeList();block.append(caption(kitchen?"Ингредиенты показаны как «есть / нужно».":"Ингредиенты показаны как «есть / нужно». Готовят на плите в доме."));
      if(!all.length)block.append(empty("Здесь будет книга рецептов","Рецепты появятся, когда игра их загрузит."));
      for(const rec of all){
        const ingredients=ingredientList(rec.ingredients),enough=ingredients.every(([id,n])=>stock(id)>=n);
        const meta=[typeof rec.effect==="string"?rec.effect:"",number(rec.sellPrice)?"Цена: "+number(rec.sellPrice):""].filter(Boolean).join(" · ");
        const r=row(rec.name || label(rec.id),meta,icon("dish")),b=textButton("cook","Готовить",rec.id);
        r.querySelector(".fh-row-copy").append(ingredientRows(ingredients));
        b.disabled=!kitchen || !enough || rec.canCook===false || typeof u.api.cookRecipe!=="function";
        if(b.disabled)b.title=!enough?"Не хватает продуктов: источники указаны рядом.":!kitchen?"Готовят на плите в доме.":"Сейчас недоступно";
        attr(b,"aria-label","Готовить: "+(rec.name || label(rec.id)));r.append(b);block.append(r);
      }
    }
  }
  function helpPanel(block) {
    if(u.tab==="steps"){
      const t=u.lesson,active=t.phase!=="closed",line=create("div","fh-options");
      if(active && t.step>0 && t.step<6)line.append(textButton("resume","Повторить реплику"));
      line.append(textButton("restart",active&&t.step===0?"Начать обучение":"Пройти с начала"));
      if(active)line.append(textButton("skip","Пропустить обучение"));
      block.append(line);
      // Old hosts without repeat counters can explicitly acknowledge a previously learned action.
      if(t.phase==="work" && t.base?.flag && !Number.isFinite(u.s.tutorialCounts?.[guide[t.step].key])){
        block.append(textButton("known","Это действие уже освоено"));
      }
      guide.forEach((g,i)=>{
        const done=i<t.step || !active&&t.step===6,r=row(g.title,g.say),flag=create("span","fh-step-no",done?"Да":String(i+1));
        attr(flag,"aria-label",done?"Выполнено":"Шаг "+(i+1));r.classList.toggle("is-done",done);r.prepend(flag);block.append(r);
      });
    }else if(u.tab==="controls"){
      if(!supportsTouch())block.append(row("ПК · движение","WASD или стрелки. Можно также щёлкнуть по земле, куда хочешь пойти."));
      if(!supportsTouch())block.append(row("ПК · действие","E рядом с предметом или животным. Клавиши 1–8 выбирают: мотыгу, семена, лейку, руку, удочку, кирку, топор, косу."));
      block.append(row("Телефон · движение","Веди джойстик слева или коснись места на земле. В меню джойстик можно скрыть."));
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
    if(supportsTouch()){
      const j=textButton("joystick","Джойстик: "+(u.s.joystickEnabled?"вкл.":"выкл."));attr(j,"aria-pressed",!!u.s.joystickEnabled);
      opts.append(j);
    }
    opts.append(textButton("sleep","Лечь спать"),textButton("exit","Выйти к финалу"));block.append(opts);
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
    if(atStove())showKitchen();else if(isSleepPrompt())confirmSleep();else call("triggerAction");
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
      case "next":nextLine();break;
      case "reveal":revealLine();break;
      case "skip":finishLesson(false);break;
      case "resume":u.lesson.phase="say";u.lesson.base=null;u.lastSeal="";saveLesson();openPanel("lesson");break;
      case "restart":beginLesson();break;
      case "known":if(u.lesson.phase==="work"&&u.lesson.base?.flag&&u.mode==="help")advanceStep();break;
      case "quests":setQuestOpen(!u.questOpen);break;
      case "map":{const next=u.mapPanel.hidden;if(next)setQuestOpen(false);u.mapChoice=next;renderMinimap();break;}
      case "map-scale":u.fullMap=!u.fullMap;renderMinimap();break;
      case "pond-hint":u.pondHint=!u.pondHint;renderMinimap();break;
      case "pond-go":if(!u.mapMedia.matches)u.mapChoice=false;renderMinimap();call("teleportTo","pond");u.mapToggle.focus({preventScroll:true});break;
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
    if(!u || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("[data-farm-story]"))return;
    if(u.stoveTap && /^(Key[WASD]|Arrow|Escape)/.test(e.code))u.stoveTap=0;
    if(u.mode){
      if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();if(u.mode==="lesson")finishLesson(false);else if(u.mode==="sleep")cancelSleep();else closePanel();return;}
      if(u.mode==="lesson" && e.code==="KeyE"){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(u.lineDone)nextLine();else revealLine();}return;}
      // Isolate recorded gameplay shortcuts. The browser still handles button
      // activation (Enter/Space), focus traversal and native list scrolling.
      if(/^(Digit[1-8]|Numpad[1-8]|Key[EWASD]|Arrow|Space|Enter)/.test(e.code))e.stopImmediatePropagation();
      return;
    }
    if(e.key==="Escape" && u.questOpen){e.preventDefault();e.stopImmediatePropagation();setQuestOpen(false);u.questPill.focus({preventScroll:true});return;}
    if(u.questOpen && u.questWrap.contains(e.target) && /^(Enter|Space|Arrow|Home|End|Page)/.test(e.code)){e.stopImmediatePropagation();return;}
    if(!window.FarmInterior?.isModalOpen?.() && atStove() && (e.code==="KeyE" ||
      (["Enter","Space"].includes(e.code) && !e.target.closest?.("button")))){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)showKitchen();return;
    }
    if(u.mapDock.contains(e.target) && e.key==="Escape" && !u.mapPanel.hidden){
      e.preventDefault();e.stopImmediatePropagation();u.mapChoice=false;renderMinimap();u.mapToggle.focus({preventScroll:true});return;
    }
    if(u.s.inHouse || u.scene.classList.contains("is-admiring"))return;
    if(e.key==="Escape" && u.picker){
      e.preventDefault();e.stopImmediatePropagation();u.picker=false;renderHud();u.slots.seed.b.focus({preventScroll:true});return;
    }
    const digit=/^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    if(digit){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat) chooseTool(Object.keys(tools)[+digit[1]-1],false);}
    // E/Space and movement, including held fishing input, belong to the host.
  }

  function joyMove(e){
    if(!u || e.pointerId!==u.joyId)return;
    const radius=Math.max(16,u.joyRadius || 24);
    let dx=(e.clientX-u.joyOx)/radius,dy=(e.clientY-u.joyOy)/radius;
    const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}else if(length<0.08){dx=dy=0;}
    const travel=Math.max(14,u.joyTravel || radius);
    u.knob.style.transform="translate("+Math.round(dx*travel)+"px,"+Math.round(dy*travel)+"px)";
    call("setJoystickVector",dx,dy);
  }
  function endJoy(){
    if(!u || u.joyId===null)return;
    const id=u.joyId;u.joyId=null;u.joy.classList.remove("is-active");
    u.joy.style.transform="";u.knob.style.transform="";call("setJoystickVector",0,0);
    if(u?.joy.hasPointerCapture?.(id))try{u.joy.releasePointerCapture(id);}catch{}
  }
  function endHold(){
    if(!u || u.holdId===null)return;
    const id=u.holdId;u.holdId=null;call("setActionHeld",false);
    if(u?.action.hasPointerCapture?.(id))u.action.releasePointerCapture(id);
  }
  function setupPointers(){
    const startFarmJoy=(e,onHome)=>{
      u.joy.style.transform="";
      const r=u.joy.getBoundingClientRect();
      const homeCx=r.left+r.width/2, homeCy=r.top+r.height/2;
      const half=Math.max(24,Math.min(r.width,r.height)*0.5);
      u.joyRadius=Math.max(16,Math.min(r.width,r.height)*0.32);
      u.joyTravel=Math.max(14,half-16);
      const distHome=Math.hypot(e.clientX-homeCx,e.clientY-homeCy);
      if(onHome && distHome>half*0.55){
        u.joyOx=homeCx; u.joyOy=homeCy;
      }else{
        // Semi-floating: appear centered exactly under the finger and keep center locked until release!
        const sr=u.scene.getBoundingClientRect();
        const pad=half+4;
        u.joyOx=Math.max(sr.left+pad,Math.min(sr.left+sr.width*0.48,e.clientX));
        u.joyOy=Math.max(sr.top+54+half*0.4,Math.min(sr.bottom-pad,e.clientY));
        const sx=Math.round(u.joyOx-homeCx), sy=Math.round(u.joyOy-homeCy);
        if(Math.abs(sx)>1 || Math.abs(sy)>1) u.joy.style.transform=`translate3d(${sx}px,${sy}px,0)`;
      }
      u.joyId=e.pointerId;
      u.joy.classList.add("is-active");
      try{u.joy.setPointerCapture(e.pointerId);}catch{}
      joyMove(e);
    };
    on(u.joy,"pointerdown",e=>{
      if(u.joyId!==null || e.button!==0)return;
      e.preventDefault(); e.stopPropagation();
      startFarmJoy(e,true);
    });
    // Semi-floating left-side working area on the dacha canvas
    on(u.scene,"pointerdown",e=>{
      if(!u || u.joyId!==null || e.button!==0)return;
      if(!u.s.joystickEnabled || !supportsTouch() || u.joy.hidden)return;
      if(u.mode || u.picker || u.questOpen || window.FarmInterior?.isModalOpen?.())return;
      if(u.scene.classList.contains("is-admiring"))return;
      const t=e.target;
      if(t===u.joy || u.joy.contains(t))return;
      if(t?.closest?.("button, a, input, .fh-dialog, [data-farm-story], .fh-top, .fh-bar, .fh-seeds, .fh-action, .fh-map-panel, .fh-quest-drawer"))return;
      const sr=u.scene.getBoundingClientRect();
      if(e.clientX > sr.left + sr.width * 0.44 || e.clientY < sr.top + 54)return;
      // Avoid stealing taps directly on the bottom hotbar row
      const barRect=u.bar.getBoundingClientRect();
      if(barRect.height>0 && e.clientY >= barRect.top - 4 && e.clientX >= barRect.left - 4 && e.clientX <= barRect.right + 4)return;
      e.preventDefault(); e.stopPropagation();
      startFarmJoy(e,false);
    },true);
    on(window,"pointermove",joyMove,true);
    for(const ev of ["pointerup","pointercancel"])on(window,ev,e=>{if(e.pointerId===u.joyId)endJoy();},true);
    on(u.joy,"lostpointercapture",e=>{if(e.pointerId===u.joyId)endJoy();});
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
    const curr=u;endJoy();endHold();stopWriter();curr.lessonAnim?.cancel();clearTimeout(curr.timer);
    for(const remove of curr.unsub)remove();
    if(curr.dialog.open && typeof curr.dialog.close==="function")curr.dialog.close();
    curr.root.remove();curr.scene.classList.remove("farm-hud-mounted");u=null;
  }
  window.FarmHUD={mount,update,finishIntro,showToast,showShop,openShop:showShop,showTutorial,showBasket,showKitchen,confirmSleep,
    isModalOpen:()=>!!u?.mode,destroy};
})();

