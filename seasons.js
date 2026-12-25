/* ==========================================================================
   seasons.js — Три сезонных босса (Апрель, Июль, Декабрь) и полноэкранная
   16-битная прогулочная дача «Через 60 лет · Наша дача» (48×28 тайлов).
   100% оригинальный пиксель-арт в сетке 16×16, 0 getImageData, 0 toDataURL,
   0 эмодзи, MinecraftPixel, совместимость с сохранением md2026_garden_v1.
   ========================================================================== */
window.Seasons = (() => {
  "use strict";

  const W = 416; // Boss arena: 26 tiles of 16x16
  const H = 208; // Boss arena: 13 tiles of 16x16
  const GARDEN_KEY = "md2026_garden_v1";

  const ENCOUNTERS = {
    3: { id: "april", title: "Весенний ветер", goal: "Читай порывы ветра и собирай букет", targets: [4, 5, 6] },
    6: { id: "july", title: "Июльская жара", goal: "Охлаждай напитки льдом и уходи в тень", targets: [4, 5, 6] },
    11: { id: "december", title: "Декабрьская метель", goal: "Собирай звёзды и зажигай фонари", targets: [4, 5, 6] },
  };

  // External joystick sync hook for active dacha session
  const extJoy = { x: 0, y: 0 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function hash2(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) % 1000;
  }

  function makeOffscreen(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return { c, g };
  }

  function stampTo(ctx, x, y, rows, pal, sc = 1, flipX = false) {
    const ox = Math.round(x);
    const oy = Math.round(y);
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      const len = row.length;
      for (let i = 0; i < len; i++) {
        const ch = flipX ? row[len - 1 - i] : row[i];
        const col = pal[ch];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(ox + i * sc, oy + j * sc, sc, sc);
        }
      }
    }
  }

  function fillBox(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawShadow(ctx, cx, cy, rx, ry) {
    const X=Math.round(cx),Y=Math.round(cy),castY=clamp(Math.round(ry*.95),2,8);
    if(window.PixelSprites?.drawUnifiedShadowWorld){
      window.PixelSprites.drawUnifiedShadowWorld(ctx,X,Y,1,{kind:"oval",rx,ry,castY,yBase:0});return;
    }
    // Same one-pass stepped footprint as the main map: the cast moves right as it moves down.
    ctx.fillStyle="rgba(18,24,42,.26)";
    for(let row=-ry;row<=ry+castY;row++){
      let lo=Infinity,hi=-Infinity;
      for(let d=0;d<=castY;d++){const yy=row-d;if(Math.abs(yy)>ry)continue;
        const span=Math.round(rx*Math.sqrt(Math.max(0,1-yy*yy/(ry*ry+.1)))),x=Math.round(d*.7);
        lo=Math.min(lo,x-span);hi=Math.max(hi,x+span);}
      if(hi>=lo)ctx.fillRect(X+lo,Y+row,hi-lo+1,1);
    }
  }

  function createDialog(title, onClose, isDacha = false) {
    const root = document.createElement("dialog");
    root.id = "season-scene";
    if (isDacha) root.className = "is-dacha";
    root.innerHTML =
      '<header>' +
      (isDacha ? '<div class="dacha-badge"><b></b><span role="status"></span><span class="dacha-water-meter" aria-label="Вода в лейке"><span class="dacha-water-fill"><i></i></span></span></div>' : '<b></b><span role="status"></span>') +
      '<button type="button" data-role="back">' + (isDacha ? "В мир" : "Назад") + '</button>' +
      '</header>' +
      '<main><canvas class="' + (isDacha ? "dacha-canvas" : "") + '" width="' + W + '" height="' + H + '"></canvas></main>' +
      '<footer></footer>' +
      '<button type="button" class="admire-wake" aria-label="Показать кнопки">Вернуть кнопки</button>';
    document.body.append(root);
    const head = root.children[0];
    const main = root.children[1];
    const foot = root.children[2];
    const wakeBtn = root.children[3];
    const canvas = main.firstChild;
    const ctx = canvas.getContext("2d");
    const titleEl = isDacha ? head.querySelector(".dacha-badge b") : head.firstChild;
    const status = isDacha ? head.querySelector(".dacha-badge [role=\"status\"]") : head.children[1];
    const waterFill = isDacha ? head.querySelector(".dacha-water-fill i") : null;
    titleEl.textContent = title;
    ctx.imageSmoothingEnabled = false;

    const px = (x, y, w, h, col) => fillBox(ctx, x, y, w, h, col);
    const stamp = (x, y, rows, pal, sc = 1, flipX = false) => stampTo(ctx, x, y, rows, pal, sc, flipX);
    const button = (label, fn, host = foot, cls = "") => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.textContent = label;
      b.onclick = fn;
      host.append(b);
      return b;
    };

    let closed = false;
    let onBeforeClose = null;
    function close(result) {
      if (closed) return;
      closed = true;
      if (typeof onBeforeClose === "function") {
        try { onBeforeClose(); } catch {}
      }
      if (root.open) root.close();
      root.remove();
      if (typeof onClose === "function") onClose(Boolean(result));
    }
    head.lastChild.onclick = () => close(false);
    root.oncancel = (e) => { e.preventDefault(); close(false); };
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !(isDacha && root.dataset.farmKeysReady === "1")) {
        e.preventDefault();
        const confirm=root.querySelector(".farm-sleep-confirm");
        const menu=root.querySelector(".dacha-places:not([hidden])");
        if(confirm){confirm.remove();root.focus({preventScroll:true});}
        else if(menu&&root.classList.contains("native-farm-hud")){root.querySelector(".dacha-places-toggle").click();}
        else close(false);
      }
      e.stopPropagation();
    });
    root.showModal();
    return {
      root, head, main, foot, wakeBtn, canvas, ctx, px, stamp, button, close, status, waterFill,
      setBeforeClose: (fn) => { onBeforeClose = fn; },
    };
  }

  /* Seasonal illustrations. All coordinates are native art pixels; static scenery and
     animation cels are painted once. The gameplay and the farm do not share these caches. */
  const seasonArt = new Map(), spiritCels = new Map(), ornamentCels = new Map();
  const GARDEN_SEASONS = ["spring", "summer", "winter"];
  const BOSSES = {
    3: { n: 0, month: "АПРЕЛЬ", place: "Яблоневый сад", thing: "Букет", accent: "#aad88d",
      intro: [["Даша", "Ветер растрепал мой букет. Смотри, цветы ещё кружатся!"], ["Миша", "Я держу тебя. Лови цветы, а от колючих веток уходи рывком."]],
      win: ["Миша", "Вот твой букет. Теперь понесу его до самого дома."], retry: "Цветы ещё кружатся. Поймаем следующий порыв?" },
    6: { n: 1, month: "ИЮЛЬ", place: "Площадь у фонтана", thing: "Лёд", accent: "#ffc167",
      intro: [["Миша", "Солнце припекло так, что лёд в нашем лимонаде растаял."], ["Даша", "Давай ловить льдинки! Когда площадь вспыхнет, встанем в прохладную полосу."]],
      win: ["Даша", "Попробуй. Я оставила тебе самый холодный глоток."], retry: "Посидим в тени минутку и попробуем ещё?" },
    11: { n: 2, month: "ДЕКАБРЬ", place: "Снежный бульвар", thing: "Звёзды", accent: "#a9e3ed",
      intro: [["Даша", "Метель погасила фонари. Где же наша скамейка?"], ["Миша", "Собирай звёзды: они зажгут фонари. От метели укроемся в золотой полосе."]],
      win: ["Даша", "Вот и наша скамейка. Посидим под фонарём ещё чуть-чуть?"], retry: "Видишь звёздочку? Её огня нам хватит, чтобы начать снова." }
  };
  const B = fillBox;
  function seedBrush(seed) {
    return n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };
  }
  // Raster primitives for sharp, staircase edges at every art scale.
  function oval(g,x,y,rx,ry,c) {
    rx=Math.max(0,rx); ry=Math.max(1,Math.round(ry)); x=Math.round(x); y=Math.round(y); g.fillStyle=c;
    for(let j=-ry;j<=ry;j++){const h=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));g.fillRect(x-h,y+j,2*h+1,1);}
  }
  function poly(g,pts,col) {
    const ys=pts.map(p=>p[1]), low=Math.floor(Math.min(...ys)), high=Math.ceil(Math.max(...ys));g.fillStyle=col;
    for(let y=low;y<high;y++){let a=[];const row=y+.5;
      for(let j=0,k=pts.length-1;j<pts.length;k=j++){const p=pts[j],q=pts[k];if((p[1]>row)!==(q[1]>row))a.push(p[0]+(row-p[1])*(q[0]-p[0])/(q[1]-p[1]));}
      a.sort((l,r)=>l-r);for(let j=0;j<a.length-1;j+=2){const l=Math.ceil(a[j]-.5),r=Math.ceil(a[j+1]-.5);if(r>l)g.fillRect(l,y,r-l,1);}
    }
  }
  function line(g,x,y,X,Y,col,w=1) {
    x=Math.round(x);y=Math.round(y);X=Math.round(X);Y=Math.round(Y);const dx=Math.abs(X-x),sx=x<X?1:-1,dy=-Math.abs(Y-y),sy=y<Y?1:-1;let err=dx+dy;
    g.fillStyle=col;for(;;){g.fillRect(x,y,w,w);if(x===X&&y===Y)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
  }
  function strokePts(g,pts,col,w=1){for(let i=1;i<pts.length;i++)line(g,...pts[i-1],...pts[i],col,w);}
  function ring(g,x,y,rx,ry,c,from=0,to=Math.PI*2){
    let prev=null;const steps=Math.max(6,Math.ceil(Math.abs(to-from)*Math.max(rx,ry)/3));
    for(let j=0;j<=steps;j++){const a=from+(to-from)*j/steps,p=[x+Math.cos(a)*rx,y+Math.sin(a)*ry];if(prev)line(g,...prev,...p,c);prev=p;}
  }
  function gleam(g,x,y,c,k=2){B(g,x-k,y,2*k+1,1,c);B(g,x,y-k,1,2*k+1,c);}
  function leaf(g,x,y,k,light,shade){B(g,x,y,3,2,shade);B(g,x+k,y-1,2,2,light);B(g,x+1+k,y-2,1,1,light);}
  function treeSprite(kind) {
    const key="tree:"+kind;if(ornamentCels.has(key))return ornamentCels.get(key);
    const {c,g}=makeOffscreen(60,64),r=seedBrush(kind==="pine"?36:kind==="apple"?19:62);
    if(kind==="pine"){
      B(g,27,42,7,17,"#38475a");B(g,28,48,2,9,"#8793a0");
      for(const [x,y,hw,hh] of [[30,3,14,24],[29,11,19,25],[31,22,23,29]]){
        poly(g,[[x,y],[x+hw*.42,y+hh*.44],[x+hw*.29,y+hh*.41],[x+hw,y+hh-2],[x+hw-6,y+hh-3],[x+hw-4,y+hh+1],[x+7,y+hh],[x+2,y+hh+4],[x-8,y+hh+1],[x-hw+1,y+hh+3],[x-hw+5,y+hh-2],[x-hw,y+hh-2]],"#253c54");
        poly(g,[[x,y+1],[x+hw-3,y+hh-5],[x+5,y+hh-6],[x-1,y+hh-1],[x-8,y+hh-4],[x-hw+2,y+hh]],"#356272");
        poly(g,[[x-1,y],[x+hw*.58,y+hh*.64],[x+4,y+hh*.59],[x+hw*.28,y+hh*.75],[x-1,y+hh*.67],[x-9,y+hh*.83],[x-8,y+hh*.69],[x-hw*.7,y+hh*.82]],"#b2d8e6");
        strokePts(g,[[x-1,y+1],[x-5,y+8],[x-7,y+11]],"#edf4ef",2);
      }
      strokePts(g,[[16,25],[22,27],[27,28],[33,28],[40,26]],"#66736c");
      strokePts(g,[[12,38],[19,41],[26,43],[34,43],[45,39]],"#68786c");
      for(let k=0;k<8;k++){const x=14+k*4,yy=38+Math.round(Math.sin(k/7*Math.PI)*4);B(g,x,yy,2,2,k%3?"#d1a26d":"#aebf8a");B(g,x,yy,1,1,k%3?"#ffe09a":"#e7e8ba");}
      for(const [cx,cy] of [[23,23],[34,26],[18,33],[28,37],[40,36],[16,45],[36,48]]){B(g,cx-1,cy,3,1,"#e2af62");B(g,cx,cy,1,2,"#fff2bb");}
    }else{
      const apple=kind==="apple",trunk=apple?"#634a3c":"#627369";B(g,26,34,8,24,trunk);B(g,27,35,3,22,apple?"#b4865e":"#ebe8bd");
      strokePts(g,[[29,53],[22,44],[18,40]],trunk,2);strokePts(g,[[30,49],[35,43],[39,39]],trunk,2);
      for(let k=0;k<4;k++)B(g,28+(k%2)*2,40+k*4,2,1,apple?"#815b46":"#61736b");
      const clusters=apple?[[15,30,12,10],[24,22,13,12],[39,23,11,11],[45,31,11,10],[30,35,17,11]]:[[22,23,10,14],[32,15,12,14],[38,27,12,14],[22,34,9,10],[34,36,13,10]];
      for(const [x,y,a,b] of clusters){oval(g,x,y,a,b,"#31574e");oval(g,x-1,y-2,a-1,b-2,apple?"#5c986a":"#629c67");oval(g,x-3,y-4,a-4,b-4,apple?"#84b278":"#91bc72");
        for(let j=0;j<12;j++){const xx=x-a+3+r((a-2)*2),yy=y-b+3+r((b-2)*2);if(((xx-x)/a)**2+((yy-y)/b)**2<.77){if(apple&&j%3===0){B(g,xx,yy,3,2,"#e3a8a0");B(g,xx,yy,2,1,"#ffddc3");}else{B(g,xx,yy,2+r(2),1,j%2?"#a8c987":"#569568");}}}
      }
    }
    ornamentCels.set(key,c);return c;
  }
  function stones(g,x,y,w,r,night=false){
    for(let xx=x;xx<x+w;){const ww=6+r(9),yy=y+r(3);B(g,xx,yy,ww-1,4,night?"#74899d":"#748070");B(g,xx+1,yy-1,ww-3,3,night?"#b9d1da":"#b9b49b");B(g,xx+2,yy-1,ww-5,1,night?"#e6eff0":"#dfd2ae");xx+=ww;}
  }
  function cottage(g,x,y,r){
    B(g,x-10,y-9,24,12,"#4f647d");B(g,x+8,y-7,6,10,"#42546d");
    poly(g,[[x-14,y-8],[x-3,y-19],[x+9,y-18],[x+17,y-8]],"#8298af");poly(g,[[x-14,y-8],[x-4,y-20],[x+7,y-20],[x+1,y-9]],"#d5e0e5");
    B(g,x+5,y-23,3,6,"#657a91");B(g,x+4,y-24,5,2,"#a3afb8");B(g,x+3,y-28,3,1,"#a4adba");B(g,x+1,y-30,3,1,"#9ba6b7");B(g,x+1,y-7,4,10,"#48566a");B(g,x+5,y-1,1,1,"#ccb189");for(let j=0;j<2;j++){B(g,x-6+j*11,y-6,4,5,"#aba698");B(g,x-6+j*11,y-5,1+r(2),3,"#f8cb8c");}
  }
  function pergola(g,x,y){
    for(let i=0;i<2;i++){const xx=x+i*65;drawShadow(g,xx+1,y,8,2);B(g,xx-3,y-28,7,29,"#654b42");B(g,xx-2,y-26,3,25,"#cfa169");B(g,xx-4,y-2,9,3,"#9d7554");line(g,xx,y-17,xx+(i?-9:9),y-27,"#80624a",2);}
    B(g,x-9,y-32,83,5,"#775348");B(g,x-9,y-32,83,2,"#e0ad73");for(let i=0;i<10;i++){let xx=x-9+i*9;poly(g,[[xx,y-31],[xx+6,y-38],[xx+11,y-38],[xx+5,y-31]],"#89705a");B(g,xx+1,y-32,5,2,"#be976c");}
    const r=seedBrush(x);for(let i=0;i<38;i++){const xx=x-8+r(82), yy=y-35+r(9);leaf(g,xx,yy,1,"#8caa60","#547b57");if(i%7===0)B(g,xx,yy+2,2,2,"#d4908a");}
  }
  function fountain(g,x,y){
    drawShadow(g,x,y,24,4);oval(g,x,y-3,24,7,"#777c79");oval(g,x,y-6,25,7,"#c6bea2");oval(g,x,y-7,21,5,"#438787");oval(g,x-2,y-7,16,3,"#71c6bc");
    B(g,x-3,y-18,6,12,"#8f9990");B(g,x-2,y-17,2,12,"#ded2ab");oval(g,x,y-17,10,3,"#9da294");oval(g,x,y-19,10,3,"#d5c7a6");oval(g,x,y-20,8,1,"#6fb3ae");
    B(g,x-1,y-29,2,9,"#b6e5d7");B(g,x,y-31,1,3,"#f4f3d9");for(let k of [-1,1])strokePts(g,[[x,y-26],[x+k*4,y-24],[x+k*6,y-19]],"#97d8ca");
  }
  function bench(g,x,y,winter){
    drawShadow(g,x,y,11,2);B(g,x-9,y-8,20,3,"#775747");B(g,x-9,y-9,20,2,winter?"#cadde4":"#d4a36a");
    B(g,x-10,y-4,22,3,"#885f49");B(g,x-10,y-5,22,2,winter?"#dae5e7":"#deb27c");for(let a of [-7,7])B(g,x+a,y-3,2,5,"#3d515a");
  }
  function drawTileGround(g,season){
    const n=GARDEN_SEASONS.indexOf(season),r=seedBrush(301+n*133),winter=n===2,summer=n===1;
    const skies=[["#76b4aa","#add7bd","#dce6be"],["#8bc2c3","#b6d7ce","#f3dfb1"],["#344361","#5b6b88","#a3a6b0"]][n];
    B(g,0,0,W,61,skies[0]);B(g,0,13,W,20,skies[1]);B(g,0,30,W,31,skies[2]);
    for(let i=0;i<21;i++){let x=r(W),y=2+r(19);if(winter){B(g,x,y,1+r(2),1,"#d6dccf");}else{oval(g,x,y,10+r(10),1+r(2),n?"#d1e4d7":"#c3ddd0");}}
    if(winter){oval(g,318,12,6,6,"#f6dfac");oval(g,321,10,5,5,skies[0]);}
    for(let band=0;band<2;band++){const pts=[[0,60],[0,28]];for(let x=-12;x<=W+16;x+=12)pts.push([x,Math.round(23+band*10+Math.sin(x/46+band)*6+r(7))]);pts.push([W,62]);poly(g,pts,(winter?["#70869e","#576f84"]:summer?["#98b391","#779b79"]:["#93b7a0","#709d83"])[band]);}
    if(winter)for(let x=45;x<W;x+=39+r(19))cottage(g,x,39+r(6),r);
    const base=winter?"#bdcfdb":summer?"#c2af70":"#89af74";B(g,0,49,W,H-49,base);
    // Broad, contoured patches and connected washes; no repeated square tile field.
    for(let i=0;i<58;i++){const x=r(W),y=51+r(H-51);oval(g,x,y,8+r(24),1+r(4),(winter?["#b6c8d7","#c7d7de"]:summer?["#cbb676","#b6a770"]:["#83a972","#96b77b"])[i%2]);}
    for(let x=0;x<W;x++){
      const bend=Math.sin(x/77)*4+Math.sin(x/35+1)*2;
      if(winter){const y=Math.round(75+bend),end=Math.round(190+bend*1.6);B(g,x,y,1,end-y,"#adbfce");B(g,x,y,1,3,"#dfebee");B(g,x,y+3,1,3,"#8fa8bc");B(g,x,end,1,3,"#e0ebed");
      }else if(summer){const y=Math.round(67+bend),end=Math.round(185+bend);B(g,x,y,1,end-y,"#d8be90");B(g,x,y,1,3,"#9a967b");B(g,x,end,1,2,"#eee0a6");}
      else{const y=Math.round(155+bend);B(g,x,y,1,22,"#bba47b");B(g,x,y,1,2,"#a6a071");B(g,x,y+2,1,17,"#cfbb8e");}
    }
    for(let i=0;i<1500;i++){const x=r(W),y=53+r(H-53),bend=Math.sin(x/77)*4+Math.sin(x/35+1)*2;
      if(winter){if(y>80+bend&&y<189+bend){if(i%3)B(g,x,y,3+r(7),1,i%4?"#b9c9d4":"#a1b6c8");}
        else if(i%3===0){B(g,x,y,3+r(9),1,"#d9e7ea");B(g,x+1,y+1,3,1,"#aabfce");}}
      else if(summer&&y>67+bend&&y<185+bend){if(i%5===0){B(g,x,y,2+r(5),1,"#c8af85");B(g,x+1,y-1,3,1,"#e8cfa0");}}
      else if(!summer&&y>=155+bend&&y<177+bend){if(i%4===0)B(g,x,y,2+r(4),1,"#b4a07c");}
      else if(i%2===0){const c=summer?"#a89861":"#749a65";B(g,x,y,2+r(2),1,c);if(i%6===0){B(g,x-1,y-2,1,2,c);B(g,x+2,y-1,1,1,summer?"#e2cd82":"#b1ce8a");}}
    }
    if(summer){
      for(let row=0;row<8;row++){for(let x=-12+(row%2)*11;x<W;x+=24){const y=82+row*13+Math.round(Math.sin(x/79)*3);B(g,x+2,y,17+r(5),1,"#c3a97f");B(g,x+20,y+1,1,3+r(4),"#c9af86");B(g,x+3,y+1,13,1,"#e3cda0");}}
      pergola(g,20,56);pergola(g,111,55);fountain(g,342,58);bench(g,394,61,false);
      summerGarden(g,r);
      for(let i=0;i<11;i++){const x=8+i*12;line(g,x,61,x+15,72,"rgba(92,109,91,.15)",2);}
    } else if(!winter){
      springGarden(g,r);stones(g,0,52,W,r);stones(g,0,199,W,r);
      for(let x=0;x<W;x+=7+r(7)){const y=(r(2)?57:193)+r(4);B(g,x,y,1,3,"#597f5e");B(g,x-1,y-1,3,2,["#ddaca5","#ddd094","#b4a5bc"][r(3)]);B(g,x,y,1,1,"#f3d59b");}
      for(let i=0;i<45;i++){let x=r(W),y=64+r(82);if(x>130&&x<285&&i%2)continue;B(g,x,y,1,3,"#659163");B(g,x-1,y-1,3,2,i%3?"#d9cca4":"#cfa6ab");}
    }else{
      for(let y=86;y<H-15;y+=14){for(let x=(y%3)*7;x<W;x+=23){if(r(4)===0){B(g,x,y+r(2),8+r(8),1,"#9cafc1");B(g,x+12,y+1,1,3,"#a1b5c5");}}}
      for(let i=0;i<20;i++){const x=r(W),y=56+r(13);oval(g,x,y,11+r(15),2+r(3),"#9bb2c5");oval(g,x-2,y-2,12+r(10),2+r(2),"#d8e7e9");}
      bench(g,128,64,true);bench(g,290,64,true);
    }
    if(!summer){
      const xs=winter?[-5,26,64,100,311,344,383,419]:[-5,26,70,113,299,342,383,419];
      xs.forEach((x,i)=>{const y=54+(i*7%9),kind=winter?"pine":i%3?"apple":"birch";drawShadow(g,x,y,11,3);const tree=treeSprite(kind);if(winter)g.drawImage(tree,x-30,y-59);else g.drawImage(tree,0,45,60,19,x-30,y-14,60,19);});
      if(winter)winterGarden(g,r);
    }
  }
  function springGarden(g,r){
    // Wrought garden arches sit on a low stone wall, not in the flower-catching lane.
    for(let x=6;x<W;x+=31){
      B(g,x,47,5,7,"#777e6b");B(g,x-1,46,7,2,"#b7b49b");B(g,x,45,5,1,"#e2d6af");
      const x0=x+4;strokePts(g,[[x0,50],[x0+5,49],[x0+11,46],[x0+16,46],[x0+21,49],[x0+27,50]],"#587869");
      for(let j=7;j<25;j+=6){B(g,x0+j,49,1,4,"#687f6e");B(g,x0+j-1,47,3,1,"#7f9078");}
    }
    function bed(x,y,l){
      oval(g,x,y,l,3,"#799569");for(let i=0;i<l*2;i+=3){let xx=x-l+i,yy=y+r(4)-2;
        strokePts(g,[[xx-2,yy-2],[xx,yy],[xx+2,yy-3]],i%2?"#699267":"#597e61");
        if(i%3===0){B(g,xx,yy-2,1,3,"#659268");if(r(3)===0){B(g,xx-2,yy-4,2,2,"#bf9294");B(g,xx+1,yy-4,2,2,"#edc0ae");B(g,xx,yy-3,1,2,"#e2b478");}else{B(g,xx-1,yy-3,3,1,"#f1d7ac");B(g,xx,yy-4,1,3,"#e0bb7a");}}}
    }
    for(const [x,y,l] of [[22,67,13],[84,64,15],[274,61,9],[384,66,21],[14,191,19],[91,191,13],[133,194,9],[304,190,19],[388,194,21]])bed(x,y,l);
    for(let j=0;j<68;j++){const x=r(W),y=73+r(77);if(j%3&&x>117&&x<295)continue;
      B(g,x,y,4,1,"#799c68");line(g,x+1,y,x,y-2,"#769766");line(g,x+2,y,x+4,y-3,"#a4bf7c");
      if(j%8===0)B(g,x,y-3,2,1,"#e8c1ad");}
  }
  function springCanopy(g,t){
    const f=Math.floor(t*4)%6,key="spring-canopy:"+f;
    if(!ornamentCels.has(key)){const {c,g:h}=makeOffscreen(W,66);
      [-5,26,70,113,299,342,383,419].forEach((x,i)=>{const y=54+(i*7%9)-59,img=treeSprite(i%3?"apple":"birch");
        const sway=[0,1,1,0,-1,-1][(f+(i%3))%6];
        h.drawImage(img,0,0,60,24,x-30+sway*2,y,60,24);h.drawImage(img,0,24,60,21,x-30+sway,y+24,60,21);
      });ornamentCels.set(key,c);}
    g.drawImage(ornamentCels.get(key),0,0);
  }
  function summerGarden(g,r){
    for(const [x,y] of [[23,65],[89,64],[361,67],[404,68]]){
      drawShadow(g,x,y,6,2);poly(g,[[x-7,y-9],[x+7,y-9],[x+5,y],[x-4,y]],"#a7684f");B(g,x-8,y-10,15,3,"#ce946b");B(g,x-5,y-7,2,5,"#d89b6d");
      for(let j=0;j<11;j++){const xx=x-7+r(14),yy=y-10-r(5);leaf(g,xx,yy,-1,"#99a65f","#648568");if(j%3===0){B(g,xx,yy-1,3,2,"#e4ad85");B(g,xx+1,yy-2,1,2,"#f0c49a");}}
    }
    for(let i=0;i<8;i++){const x=22+i*11,y=23+(i%3)*2;for(let j=0;j<3+(i%3);j++){B(g,x+(j%2),y+j*2,2,2,j%2?"#ad9b9c":"#c8afaa");}}
    // Dappled leaf shadows along the paving fall to the southeast; central lanes stay clean.
    for(let i=0;i<65;i++){const side=i%2,x=(side?W-39:0)+r(38),y=74+r(68);if((y-72)+(side?W-x:x)>99)continue;
      oval(g,x,y,3+r(7),1+r(2),"rgba(102,118,92,.18)");B(g,x+1,y+1,3,1,"rgba(244,215,154,.55)");}
    const x=208,y=116;ring(g,x,y,36,13,"#c4a67e");ring(g,x,y-1,34,11,"#e4cd9d");
    for(let j=0;j<8;j++){const a=j*Math.PI/4,b=a+Math.PI/8;poly(g,[[x+Math.cos(a)*7,y+Math.sin(a)*3],[x+Math.cos(b)*23,y+Math.sin(b)*8],[x+Math.cos(a+Math.PI/4)*7,y+Math.sin(a+Math.PI/4)*3]],"#cdb089");}
    oval(g,x,y,7,3,"#c8a980");oval(g,x,y-1,5,2,"#e3c797");
  }
  function winterGarden(g,r){
    for(let i=0;i<37;i++){const x=r(W),y=i%2?70+r(4):193+r(8);const a=5+r(13);strokePts(g,[[x-a,y+1],[x-3,y],[x+4,y],[x+a,y-1]],i%3?"#dce8e7":"#9eb6c8");}
    // Twilight is baked into the boulevard; bulbs, newly lit lamps and falling stars sit above it.
    B(g,0,0,W,H,"rgba(47,55,94,.12)");
  }

  function arenaLayer(n){
    if(!seasonArt.has(n)){const {c,g}=makeOffscreen(W,H);drawTileGround(g,GARDEN_SEASONS[n]);seasonArt.set(n,c);}return seasonArt.get(n);
  }

  function spriteCel(n,frame,charged){
    const key=[n,frame,charged?1:0].join(":");if(spiritCels.has(key))return spiritCels.get(key);
    const {c,g}=makeOffscreen(78,66),f=frame,p=[0,1,0,-1][f],bx=39,by=31;
    if(n===0){
      const o="#254c50",deep="#387e76",m="#4cac93",mid="#70c8aa",lite="#aeebc5",shine="#e6f4ce";
      // Four coils narrow into a wind-twisted tail. Broken highlights turn with the crown.
      poly(g,[[25,12],[37,8],[48,11],[53,15],[61,18],[66,15],[66,21],[59,26],[63,30],[60,37],[51,42],[54,45],[57,46],[60,44],[58,50],[49,53],[42,52],[39,57],[29+p,61],[19+p,58],[27+p,57],[31,54],[18,51],[15,46],[20,42],[15,39],[13,33],[17,28],[15,23],[9,21],[6,17],[8,12],[11,17],[18,17]],o);
      poly(g,[[22,19],[32,12],[43,11],[52,17],[59,21],[64,18],[59,25],[44,29],[25,32],[17,28],[19,24],[11,21],[9,18],[15,20]],mid);
      poly(g,[[17,31],[29,34],[43,30],[58,25],[60,28],[54,35],[39,39],[29,42],[19,40],[16,36]],deep);
      poly(g,[[18,32],[25,34],[37,33],[56,27],[51,32],[34,38],[23,39],[17,36]],lite);
      poly(g,[[22,42],[37,42],[54,36],[50,41],[43,46],[27,50],[18,48]],m);
      strokePts(g,[[19,45],[25,46],[35,45],[47,41]],lite,2);
      poly(g,[[31,50],[42,48],[50,49],[56,47],[51,51],[41,51],[36,56],[26+p,58],[31,55]],mid);
      oval(g,36,23,14,9,deep);oval(g,35,22,12,8,m);strokePts(g,[[22,23],[24,18],[28,16],[34,15]],lite,2);
      for(const x of [26,39]){const dy=charged?1:0;B(g,x,22+dy,7,5,o);B(g,x+1+p,23+dy,3,3,"#f7f3ab");B(g,x+1+p,23+dy,1,1,"#fff9db");}
      strokePts(g,charged?[[25,20],[30,22]]:[[24,20],[29,19]],o);strokePts(g,charged?[[40,22],[46,20]]:[[40,19],[46,20]],o);
      strokePts(g,[[33,29],[36,30],[39,28]],o);B(g,22,27,3,1,"#9cce91");
      for(let j=0;j<7;j++){const a=f*Math.PI/14+j*.87;const x=37+Math.cos(a)*16,y=13+Math.sin(a)*3;poly(g,[[x-3,y],[x-5,y-5],[x-3,y-10+(j%3)],[x+2,y-6],[x+3,y-2]],"#366755");line(g,x-3,y-7,x,y-2,j%2?"#c4de83":"#9dcc75",2);}
      B(g,34,11,4,3,"#e8c87a");B(g,35,10,2,2,shine);
      for(let i=0;i<3;i++){const a=f*.8+i*2.15,x=bx+Math.cos(a)*28,y=by+Math.sin(a)*10;leaf(g,x,y,1,"#c4e7a3","#608c65");}
    }else if(n===1){
      // Individually tapered flame petals, amber facets, sun glasses and a crooked smile.
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a),q=(rr,ss)=>[bx+dx*rr-dy*ss,by+dy*rr+dx*ss];
        const len=26+(i%3)*2+((f+i)%4===0?3:0)+(charged?2:0),curl=((i+f)%3-1)*3;
        poly(g,[q(13,-6),q(21,-5),q(len-2,-3),q(len,curl),q(len-5,curl+1),q(22,5),q(15,8)],"#914639");
        poly(g,[q(15,-4),q(22,-3),q(len-2,curl),q(21,3),q(17,5)],i%2?"#ee8041":"#e36e38");
        poly(g,[q(16,-2),q(23,-2),q(len-5,curl),q(20,1),q(17,3)],"#ffd16b");
      }
      oval(g,bx,by,19,18,"#873e35");oval(g,bx,by-1,18,17,"#d8773b");oval(g,bx-1,by-2,16,15,"#f8ae49");oval(g,bx-3,by-4,12,11,"#ffcf65");
      strokePts(g,[[23,26],[25,21],[30,17],[34,16]],"#fff2a1",2);
      for(let side of [-1,1]){const x=side<0?22:39;poly(g,[[x,26],[x+15,26],[x+13,32],[x+9,35],[x+4,35],[x+1,32]],"#483342");poly(g,[[x+2,28],[x+12,28],[x+10,31],[x+4,32]],"#41445a");line(g,x+4+p,29,x+6+p,27,"#9cdddd");}
      B(g,35,27,6,2,"#443540");B(g,22,25,32,1,"#70513c");
      poly(g,[[32,38],[38,39],[47,36],[44,42],[39,44],[35,43]],"#85473b");strokePts(g,[[36,40],[40,40],[44,38]],"#fff0bd");
      B(g,24,35,4,2,"#e68747");B(g,49,34,3,2,"#e68747");
    }else{
      const O="#293755",D="#3f5681",M="#5276a4",B1="#7ca9c9",I="#a5dce2",H1="#e0f6ee";
      // The cloak has a dark hem, three folding planes, two crystal pauldrons and an ermine collar.
      poly(g,[[28,19],[49,18],[55,27],[64,31],[68,39],[61,36],[60,41],[65,48],[70,48+p],[64,54+p],[55,55],[51,52],[46,59],[35,61],[28,58],[17,58+p],[10,54+p],[16,50],[17,42],[10,44],[12,37],[19,29],[26,27]],O);
      poly(g,[[26,28],[36,31],[32,40],[24,48],[21,54],[14,54],[19,49],[21,39],[14,40],[19,33]],M);
      poly(g,[[34,31],[45,31],[50,38],[48,48],[53,55],[44,58],[37,59],[29,55],[23,55],[29,46]],B1);
      poly(g,[[41,32],[47,30],[56,33],[60,43],[64,49],[68,49],[63,53],[55,53],[50,48],[46,41]],M);
      poly(g,[[33,37],[34,45],[31,52],[35,57],[30,55],[25,54]],I);poly(g,[[44,37],[44,46],[48,55],[44,57],[40,50]],M);
      strokePts(g,[[16,53+p],[22,54],[29,52],[37,57],[43,56],[48,52]],I);
      for(let k=0;k<4;k++)B(g,27+k*7,53+(k%2)*2,2,2,"#c4ddeb");
      for(const side of [-1,1]){const x=bx+side*16;
        poly(g,[[x-side*5,29],[x+side*3,24],[x+side*10,29],[x+side*6,35],[x+side*2,36]],D);
        poly(g,[[x-side*4,29],[x+side*3,25],[x+side*8,29],[x+side*2,32]],I);line(g,x+side*2,26,x+side*5,29,H1);}
      poly(g,[[25,20],[29,15],[42,13],[50,18],[54,24],[49,31],[42,34],[32,32],[26,28]],I);
      poly(g,[[27,22],[31,18],[43,17],[48,20],[50,26],[43,31],[35,31],[29,27]],O);
      for(let x of [30,42]){B(g,x,23,7,3,"#69bdde");B(g,x+2,23,3,2,"#d6fffc");line(g,x,22+(charged?0:-1),x+5,charged?23:21,D);}
      B(g,36,29,4,1,"#597c9e");poly(g,[[26,20],[21,9],[29,13],[30,3],[37,10],[40,0],[44,11],[51,4],[50,15],[58,10],[51,22],[41,19],[32,21]],O);
      for(const pts of [[[25,12],[31,15],[31,19]],[[31,5],[37,12],[38,17],[32,18]],[[40,3],[44,15],[40,17],[37,13]],[[50,7],[49,17],[44,18]],[[54,13],[50,20],[48,18]]])poly(g,pts,I);
      strokePts(g,[[31,6],[32,15],[33,17]],H1);line(g,40,4,40,12,H1);line(g,48,11,47,16,H1);
      poly(g,[[39,32],[43,36],[39,42],[35,36]],D);poly(g,[[39,33],[41,36],[39,39],[37,36]],"#b6faf1");B(g,38,34,2,2,H1);
      strokePts(g,[[12,43+p],[10,47+p],[15,48+p],[22,46]],"#83becf");strokePts(g,[[58,42],[64,44+p],[68,41+p]],I);
    }
    spiritCels.set(key,c);return c;
  }
  function aura(g,x,y,size,color){
    const key="halo:"+size+":"+color;if(!ornamentCels.has(key)){const {c,g:h}=makeOffscreen(size*2+1,size*2+1);
      for(const [fac,opacity] of [[1,.06],[.72,.1],[.45,.14]]){h.globalAlpha=opacity;oval(h,size,size,Math.ceil(size*fac),Math.ceil(size*fac),color);}
      ornamentCels.set(key,c);}
    g.drawImage(ornamentCels.get(key),Math.round(x)-size,Math.round(y)-size);
  }
  function spirit(g,n,x,y,t,charge,flash,ending){
    const f=Math.floor(t*5)%4,bob=[0,-1,-2,0][f];let X=Math.round(x),Y=Math.round(y)+bob;
    const glow=["#c9ef9c","#ffdb76","#a7edf4"][n];drawShadow(g,X,Y+26,15,3);
    if(ending>=0){X+=Math.round(Math.sin(ending*13)*2*Math.max(0,1-ending));Y-=Math.round(Math.min(1,ending/1.5)*12);g.save();g.globalAlpha=Math.max(0,1-ending/1.55);}
    aura(g,X,Y-1,27,glow);const art=spriteCel(n,f,charge),dx=X-39,dy=Y-31;
    g.drawImage(art,dx,dy);
    if(flash>0){const key="flash:"+n+":"+f+":"+Number(charge);if(!spiritCels.has(key)){const {c,g:h}=makeOffscreen(78,66);h.drawImage(art,0,0);h.globalCompositeOperation="source-in";h.fillStyle="#fff6ce";h.fillRect(0,0,78,66);spiritCels.set(key,c);}g.save();g.globalAlpha*=Math.min(.62,flash*3);g.drawImage(spiritCels.get(key),dx,dy);g.restore();}
    if(ending>=0)g.restore();
  }
  function drawWindBoss(g,x,y,t,w,flash,end){
    if(w.telegraphT>0&&end<0){const s=w.nextDir,z=Math.round(w.telegraphT*28)+16;poly(g,[[x+s*17,y],[x+s*(22+z),y-13],[x+s*(44+z),y+9],[x+s*(22+z),y+12]],"rgba(221,246,170,.25)");for(let j=0;j<3;j++){const xx=x+s*(28+j*10);strokePts(g,[[xx,y-4],[xx+s*4,y],[xx,y+4]],"#d9efaa");}}
    spirit(g,0,x,y,t,w.telegraphT>0,flash,end);
  }
  function drawHeatBoss(g,x,y,t,h,flash,end){
    if(h.waveState!=="safe"&&end<0){const z=(t*30)%38;ring(g,x,y,26+z,9+z*.44,"#e99b54");ring(g,x,y,28+z,10+z*.44,"#ffdf95",Math.PI,Math.PI*1.72);}
    spirit(g,1,x,y,t,h.waveState!=="safe",flash,end);
  }
  function drawBlizzardBoss(g,x,y,t,s,flash,end){
    if(s.wavePhase!=="calm"&&end<0){for(let j=0;j<3;j++){const a=t*3+j*2;ring(g,x,y+14+j,28+j*4,5+j,"#c8ebf1",a,a+2.6);}}
    spirit(g,2,x,y,t,s.wavePhase!=="calm",flash,end);
  }
  const LOOT_STAMPS=[
    ["...aa..aa....","..aLLaaPPa...","...aLPHPPaa..",".aaPYHYYLPa..","aLPYYHYYPPa..",".aPPYHYPPa...","..aaLPaaPa...","....aagg.....",".....hgg.gh..",".gg..hgggGh..","..gGghgGGg...","....gGgg.....",".....gg......"],
    ["....ooo....","..ooHHboo..",".oHhhbbbbo.",".oHhbbbcbo.",".oHbHbccbo.",".ohbHbcCco.",".obbbccCco.",".obccCCcCo.","..ocCccCoo.","...ooooo...","....wWo....","....wWo....",".....oo...."],
    ["......oo.......",".....oHYo......",".....oHYYo.....","....oHHYYo.....",".ooooHYWWYoooo.","oHHHHHYYWWYYGGo",".oHHHYYYWWYGGo.","..ooYYYYYYGoo..","....oYWWWYo....","...oYWWGYGGo...","...oYYGooYGo...","..oYGo...oGGo..","..ooo.....ooo.."]
  ];
  function loot(g,n,x,y,t,v=0,halo=true){
    const f=["#dc809c","#e7bc69","#a28dc7"][v%3],l=["#ffd3cb","#ffdfa1","#e4caff"][v%3];
    const p=n===0?{a:"#854d65",P:f,L:l,H:"#fff2c7",Y:"#e9ac67",g:"#467456",h:"#b2cc80",G:"#83af6d"}:n===1?{o:"#355774",H:"#f1fff0",h:"#bdeddd",b:"#83ddd5",c:"#56aec5",C:"#517ca3",w:"#957053",W:"#d8ac76"}:{o:"#97613e",H:"#ffefb0",Y:"#f8ce68",W:"#eeb34f",G:"#cf893e"};
    const key="loot:"+n+":"+(n===0?v%3:0);
    if(!ornamentCels.has(key)){const {c,g:h}=makeOffscreen(17,17);stampTo(h,1,1,LOOT_STAMPS[n],p);ornamentCels.set(key,c);}
    const Y=Math.round(y+(halo?Math.sin(t*4.5+x*.03)*1.5:0));
    if(halo){aura(g,x,Y,12,["#f2c08c","#8ceae4","#ffdf87"][n]);if((Math.floor(t*4)+Math.floor(x))%4<2)gleam(g,x+8,Y-6,"#fff3c3",1);}
    g.drawImage(ornamentCels.get(key),Math.round(x)-8,Y-7);
  }
  function drawFlowerItem(g,x,y,t,v){loot(g,0,x,y,t,v);}
  function drawIceItem(g,x,y,t){loot(g,1,x,y,t);}
  function drawStarItem(g,x,y,t){loot(g,2,x,y,t);}
  function drawHeartBmp(g,x,y,u,full){stampTo(g,x,y,[".oo.oo.","oLrorrP","orrrrrP",".orrrP.","..orP..","...P..."],full?{o:"#a65062",L:"#fff0cd",r:"#ed8c92",P:"#a84f66"}:{o:"#67505c",L:"#8c727b",r:"#564351",P:"#4d3e4c"},u);}
  function drawCoupleMini(g,x,y,season,facing,frame,invuln,joy,t){
    const xx=Math.round(x),yy=Math.round(y),jump=joy>0?Math.round(Math.sin(Math.min(1,joy/.42)*Math.PI)*3):0;
    drawShadow(g,xx-7,yy,7,2);drawShadow(g,xx+9,yy,7,2);
    g.save();if(invuln>0&&Math.floor(invuln*9)%2)g.globalAlpha=.6;
    const recoil=invuln>.84?Math.round((invuln-.84)*11):0,fy=yy-23-jump-recoil;
    window.PixelSprites?.drawCharacter(g,"dasha",xx-17-recoil,fy,1,frame,season,false,facing,{t});
    window.PixelSprites?.drawCharacter(g,"misha",xx+1+recoil,fy,1,frame,season,false,facing,{t});
    if(!recoil){const hy=fy+13+(frame===2?1:0);B(g,xx-3,hy,7,2,season==="winter"?"#815a57":"#a77760");B(g,xx-2,hy,4,1,season==="winter"?"#c89581":"#e9b594");}g.restore();
  }
  function lantern(g,a,t){
    const x=a.x,y=a.y,lit=a.lit;
    drawShadow(g,x,y,6,2);
    if(a.glow>.02){g.save();g.globalAlpha=Math.min(1,a.glow);oval(g,x+1,y+1,32,9,"rgba(255,196,93,.21)");oval(g,x,y,24,7,"rgba(255,208,112,.25)");oval(g,x-1,y,15,4,"rgba(255,225,151,.37)");aura(g,x,y-27,24,"#ffcc7c");g.restore();}
    const rows=["......g......",".....ogo.....","....oHSo.....","...oHHHoo....",".ooSSSSSSoo..","oHHHHSSSSSSo.",".oCggggggCo..","..oLhhHhCo...","..oLhHhhCo...","..oLhhhhCo...","...oSggSo....","....oHCo.....","...oSSSoo....",".....oCo....."];
    const p={o:"#29394b",S:"#485969",H:"#99a5a3",C:"#576c78",g:lit?"#d99b59":"#778d9b",L:lit?"#fff0aa":"#9db5bf",h:lit?"#ffc776":"#708999"};
    stampTo(g,x-6,y-36,rows,p);
    B(g,x-1,y-23,3,21,"#334554");B(g,x-1,y-22,1,17,"#829194");B(g,x-3,y-17,7,2,"#465969");B(g,x-3,y-4,7,3,"#455464");B(g,x-5,y-1,11,2,"#374958");B(g,x-4,y-2,9,1,"#98a6a7");
    for(const dir of [-1,1]){strokePts(g,[[x+dir,y-15],[x+dir*4,y-16],[x+dir*5,y-19],[x+dir*4,y-20],[x+dir*3,y-19]],"#475a69");B(g,x+dir*4,y-20,1,1,"#a0a9a2");}
    if(lit){B(g,x-1,y-29,2,2,"#fff5cd");if(a.pulse>0){const r=Math.round(4+(1-a.pulse)*20);ring(g,x,y-27,r,r*.75,"#f6d79d",t,t+3.8);}}
  }
  function ambient(g,n,t){
    if(n===0){springCanopy(g,t);for(let j=0;j<14;j++){const x=((j*47+t*(7+j%4))%(W+16))-8,y=28+(j*19+Math.sin(t+j)*5+t*(1+j%2))%153;leaf(g,x,y,1,j%3?"#e6c6b5":"#a5c686",j%3?"#d5a79b":"#6c9e73");}
      for(let j=0;j<6;j++){const x=(j*79+t*26)%(W+46)-30,y=82+j*17+Math.sin(t+j)*4;strokePts(g,[[x,y],[x+5,y-1],[x+12,y-1],[x+16,y-3]],"rgba(222,239,196,.48)");}
      for(const x of [23,65,112,298,346,383]){const off=Math.round(Math.sin(t*2+x)*2);leaf(g,x+off,25,1,"#f1cfb7","#b59090");leaf(g,x+4+off,32,-1,"#b6cb83","#80a56b");}
    }else if(n===1){for(let j=0;j<10;j++){const x=(j*41+Math.sin(t*1.7+j)*5),y=76+(j*13)%93+Math.sin(t*2+j)*2;strokePts(g,[[x,y],[x+4,y-1],[x+9,y-1],[x+12,y-2]],"rgba(255,230,174,.52)");}
      for(let j=0;j<6;j++){const q=(t*1.3+j/6)%1;B(g,342+Math.cos(j*2.1)*q*12,32+q*q*16,1,2,"#d8f6dd");}
    }else{for(let j=0;j<27;j++){const x=((j*59+t*(11+j%5))%(W+12))-6,y=((j*41+t*(7+j%6))%(H+8))-4;if(j%9===0)gleam(g,x,y,"#e1eff0",1);else B(g,x,y,j%3?1:2,1,j%3?"#e1e9e9":"#d4e4e6");}
      for(let j=0;j<8;j++){const x=[-5,26,64,100,311,344,383,419][j];if((Math.floor(t*2)+j)%4===0)B(g,x+6,54+(j*7%9)-21,2,1,"#fff4c4");}}
  }

  /* Month indices (3/6/11) are the public map contract. Ordinals work for previews. */
  // A merged index preloads the engine. A standalone worktree (or a cached older
  // index) can enter through the same map button; resolve beside THIS copy of seasons.js.
  const sourceScript = document.currentScript?.src;
  const arenaURL = new URL("boss-arena.js", sourceScript || document.baseURI);
  if (sourceScript) arenaURL.search = new URL(sourceScript).search;
  const arenaArt = Object.freeze({createDialog, arenaLayer, ambient, spirit, loot, lantern,
    couple:drawCoupleMini, drawHeart:drawHeartBmp});
  let pendingArena = false;
  function boss(idx, done) {
    idx=({0:3,1:6,2:11})[idx] ?? idx;
    if(!Object.prototype.hasOwnProperty.call(ENCOUNTERS,idx)){if(typeof done==="function")done(false);return;}
    if(document.getElementById("season-scene")?.open||pendingArena)return;
    if(window.BossArena?.open)return window.BossArena.open(idx,done,arenaArt);
    pendingArena=true;
    const script=document.createElement("script");script.src=arenaURL.href;
    const finish=()=>{pendingArena=false;script.onload=script.onerror=null;
      if(document.getElementById("season-scene")?.open){if(typeof done==="function")done(false);return;}
      if(window.BossArena?.open)window.BossArena.open(idx,done,arenaArt);else legacyBoss(idx,done);
    };
    script.onload=script.onerror=finish;document.head.append(script);
  }
  function legacyBoss(idx, done) {
    idx=({0:3,1:6,2:11})[idx] ?? idx;
    const cfg=ENCOUNTERS[idx], art=BOSSES[idx];if(!cfg||!art){if(typeof done==="function")done(false);return;}
    const current=document.getElementById("season-scene");if(current?.open)return;
    let won=false,raf=0,phase="intro",elapsed=0,lastTs=0,t=0,playing=false,round=1,score=0,hp=3;
    let pointerTarget=null,flash=0,joy=0,lastHud="",exitTimer=0;
    const n=art.n,seasonName=GARDEN_SEASONS[n],motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const s=createDialog(cfg.title,ok=>{if(typeof done==="function")done(ok||won);},false);
    const {root,ctx,canvas,head,main,foot,status,button,close}=s;
    root.classList.add("seasons-boss","seasons-boss-"+seasonName);root.setAttribute("aria-label",cfg.title);root.style.setProperty("--season-accent",art.accent);
    root.tabIndex=-1;head.className="seasons-boss-hud";main.className="seasons-boss-stage";foot.className="seasons-boss-rail";
    head.firstChild.className="seasons-boss-name";const title=head.firstChild;title.textContent="";
    function node(tag,cls,txt){const el=document.createElement(tag);el.className=cls;if(txt)el.textContent=txt;return el;}
    title.append(node("small","seasons-boss-month",art.month),node("strong","seasons-boss-title",cfg.title));
    status.className="seasons-boss-status";status.removeAttribute("role");status.setAttribute("aria-live","off");
    const roundLabel=node("span","seasons-boss-round","I / III"),countLabel=node("span","seasons-boss-count"),cue=node("span","seasons-boss-cue");
    const badge=node("canvas","seasons-boss-token");badge.width=17;badge.height=17;badge.setAttribute("aria-hidden","true");const bg=badge.getContext("2d");bg.imageSmoothingEnabled=false;loot(bg,n,8,7,0,0,false);
    const hpEl=node("canvas","seasons-boss-hearts");hpEl.width=25;hpEl.height=7;hpEl.setAttribute("role","img");
    title.firstChild.append(document.createTextNode(" · "),roundLabel);status.append(badge,countLabel,cue,hpEl);head.lastChild.textContent="Карта";head.lastChild.setAttribute("aria-label","Закрыть испытание и вернуться на карту");
    const panel=node("section","seasons-dialog");panel.setAttribute("aria-live","polite");panel.id="season-story-panel";main.append(panel);
    canvas.setAttribute("aria-label",art.place+". Коснись места, чтобы подойти, или используй стрелки.");
    const keys={left:false,right:false,up:false,down:false};
    const pl={x:W/2,y:n===2?140:168,dir:"down",frame:0,walkT:0,dodgeT:0,dodgeCd:0,invuln:0};
    const wind={dir:1,strength:45,nextDir:-1,telegraphT:0,shiftTimer:3.4,items:[],hazards:[],spawnT:.5,hazT:2.1,streaks:[]};
    const heat={temp:22,waveState:"safe",waveT:1.8,strips:[],items:[],spawnT:.45,waveCount:0};
    const snow={lanterns:[],stars:[],waveDir:"right",wavePhase:"calm",waveT:2,wavePos:-60,safeBandY:112,spawnT:.4};
    const particles=[],floor=arenaLayer(n),sound=(key,vol)=>window.__mdPlaySfx?.(key,vol);
    const randomFX=seedBrush(1701+n);let celebrationBeat=-1;
    function burst(x,y,kind,amount=9){
      if(motion.matches)amount=Math.min(3,amount);
      for(let j=0;j<amount;j++){const a=j*Math.PI*2/amount+randomFX(7)/10,v=9+randomFX(26);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-12,age:0,life:.45+randomFX(8)*.1,kind,i:j});}
      if(particles.length>90)particles.splice(0,particles.length-90);
    }
    function clearInput(){Object.keys(keys).forEach(k=>keys[k]=false);pointerTarget=null;}
    window.addEventListener("blur",clearInput);
    function onVisibility(){if(document.hidden)clearInput();lastTs=0;}
    document.addEventListener("visibilitychange",onVisibility);
    s.setBeforeClose(()=>{cancelAnimationFrame(raf);clearTimeout(exitTimer);window.removeEventListener("blur",clearInput);document.removeEventListener("visibilitychange",onVisibility);if(window.__seasonState?.idx===idx)delete window.__seasonState;});
    function targetCount(){return cfg.targets[round-1]||round+3;}
    function updateHud(){
      const level=["I","II","III"][round-1]+" / III",c=score+" / "+targetCount(),h=n===0?(wind.telegraphT>0?"Смена ветра":wind.dir>0?"Ветер вправо":"Ветер влево"):n===1?(Math.round(heat.temp)+" °C"):("Огни "+snow.lanterns.filter(l=>l.lit).length+"/"+snow.lanterns.length);
      const k=[level,c,h,hp].join("|");if(k===lastHud)return;lastHud=k;
      roundLabel.textContent=level;roundLabel.setAttribute("aria-label","Раунд "+round+" из трёх");countLabel.textContent=c;countLabel.setAttribute("aria-label",art.thing+": "+c);cue.textContent=h;
      const g=hpEl.getContext("2d");g.imageSmoothingEnabled=false;g.clearRect(0,0,25,7);for(let i=0;i<3;i++)drawHeartBmp(g,i*9,0,1,i<hp);hpEl.setAttribute("aria-label","Здоровье: "+hp+" из 3");
    }
    function initRound(){
      score=0;hp=3;pl.x=W/2;pl.y=n===2?140:168;pl.dir="down";pl.frame=0;pl.walkT=pl.dodgeT=pl.dodgeCd=pl.invuln=joy=flash=0;clearInput();particles.length=0;
      if(n===0){Object.assign(wind,{dir:round%2?1:-1,strength:42+round*16,telegraphT:0,shiftTimer:3.6-round*.3,items:[],hazards:[],spawnT:.35,hazT:2,streaks:[]});wind.nextDir=-wind.dir;}
      else if(n===1){Object.assign(heat,{temp:20,waveState:"safe",waveT:1.6,strips:[],items:[],spawnT:.35,waveCount:0});}
      else{const num=targetCount();snow.lanterns=Array.from({length:num},(_,i)=>({x:Math.round(39+i*(W-78)/(num-1)),y:i%2?154:98,lit:false,glow:0,pulse:0}));Object.assign(snow,{stars:[],wavePhase:"calm",waveT:1.9,waveDir:"right",safeBandY:128,spawnT:.3});}
      updateHud();
    }
    function setPhase(next){phase=next;root.dataset.phase=phase;playing=next==="play";elapsed=0;clearInput();}
    function railHint(caption,txt){const wrap=node("div","seasons-boss-guide");wrap.append(node("small","seasons-boss-guide-kicker",caption),node("span","seasons-boss-guide-text",txt));foot.append(wrap);}
    function story(kind){
      setPhase(kind);panel.hidden=false;panel.replaceChildren();foot.replaceChildren();
      const last=kind==="victory",retry=kind==="retry",intro=kind==="intro";const label=last?"Открыть главу":retry?"Повторить раунд":intro?"Начать":"Раунд "+round;
      panel.append(node("div","seasons-dialog-place",last?"ПОСЛЕ ВСТРЕЧИ":intro?art.place.toUpperCase():retry?"ПЕРЕДЫШКА":"НА МГНОВЕНИЕ ТИШЕ"));
      const lines=last?[art.win]:intro?art.intro:retry?[["Даша",art.retry]]:[["Миша",[["У клумбы ещё кружатся цветы.","Верхушки пригнулись. Последний порыв!"],["Перенесём лёд к фонтану.","Плитка раскалилась, держись тени!"],["Первый огонь виден издалека.","Там последний фонарь, за поворотом!"]][n][round-2]]];
      for(const [who,message] of lines){const row=node("p","seasons-dialog-line"),name=node("b","seasons-dialog-speaker "+(who==="Даша"?"seasons-dialog-dasha":"seasons-dialog-misha"),who);row.append(name,document.createTextNode(message));panel.append(row);}
      railHint(last?"РАССВЕЛО":retry?"ВМЕСТЕ":intro?"ВСТРЕЧА 0"+(n+1):"СЛЕДУЮЩИЙ ШАГ",last?"До новой встречи":intro?["Сад в цвету","Полдень в парке","Огни на снегу"][n]:retry?"Попробуем ещё":"Раунд "+round+" из 3");
      const b=button(label,()=>{if(last){leave();return;}startRound();},foot,"seasons-boss-action primary");b.setAttribute("aria-describedby",panel.id);b.focus({preventScroll:true});
    }
    function startRound(){
      initRound();setPhase("play");panel.hidden=true;foot.replaceChildren();
      const touch=window.matchMedia("(pointer: coarse)").matches||navigator.maxTouchPoints>0;railHint(touch?"ДВИЖЕНИЕ":"УПРАВЛЕНИЕ",touch?(n===2?"Коснись места на снегу":"Коснись места на дорожке"):(n===2?"Стрелки или WASD":"Влево и вправо"));
      const dash=button("Рывок",triggerDodge,foot,"seasons-boss-action");dash.setAttribute("aria-label","Рывок. Клавиша пробел.");sound("ui_confirm",.45);root.focus({preventScroll:true});
    }
    function leave(){if(phase==="leaving")return;const endTime=elapsed;setPhase("leaving");elapsed=endTime;if(motion.matches)return close(true);exitTimer=setTimeout(()=>close(true),220);}
    function triggerDodge(){if(!playing||pl.dodgeCd>0)return;pl.dodgeT=.22;pl.dodgeCd=.85;pl.invuln=Math.max(pl.invuln,.34);}
    function damagePlayer(){if(pl.invuln>0||!playing)return;hp=Math.max(0,hp-1);pl.invuln=1.05;burst(pl.x,pl.y-11,"hit",8);sound("punch",.30);updateHud();if(!hp)story("retry");}
    function scorePoint(x,y){
      if(!playing)return;score++;joy=.42;flash=.19;burst(x,y,"pickup");sound("ui_pickup",.55);updateHud();
      if(score>=targetCount()){
        if(round>=3){won=true;story("victory");celebrationBeat=-1;sound("ui_achievement",.7);burst(pl.x,pl.y-23,"heart",8);}
        else{round++;story("between");}
      }
    }
    root.addEventListener("keydown", (e) => {
      if (!playing) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); keys.left = true; pointerTarget = null; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); keys.right = true; pointerTarget = null; }
      else if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); keys.up = true; pointerTarget = null; }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); keys.down = true; pointerTarget = null; }
      else if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") { e.preventDefault(); triggerDodge(); }
    });
    root.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
      else if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
      else if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
    });
    function toCanvas(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: clamp(((e.clientX - r.left) / Math.max(1, r.width)) * W, 20, W - 20),
        y: clamp(((e.clientY - r.top) / Math.max(1, r.height)) * H, 72, H - 16),
      };
    }
    canvas.onpointerdown = (e) => {
      if (!playing) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      pointerTarget = toCanvas(e);
    };
    canvas.onpointermove = (e) => {
      if (playing && canvas.hasPointerCapture(e.pointerId)) pointerTarget = toCanvas(e);
    };

    function movePlayer(dt) {
      if (pl.dodgeT > 0) pl.dodgeT = Math.max(0, pl.dodgeT - dt);
      if (pl.dodgeCd > 0) pl.dodgeCd = Math.max(0, pl.dodgeCd - dt);
      if (pl.invuln > 0) pl.invuln = Math.max(0, pl.invuln - dt);

      let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      let my = (idx === 11 ? (keys.down ? 1 : 0) - (keys.up ? 1 : 0) : 0);
      if (!mx && !my && pointerTarget) {
        const dx = pointerTarget.x - pl.x;
        const dy = idx === 11 ? (pointerTarget.y - pl.y) : 0;
        const d = Math.hypot(dx, dy);
        if (d > 4) { mx = dx / d; my = dy / d; }
      }
      const mag = Math.hypot(mx, my);
      const speed = (pl.dodgeT > 0 ? 250 : 148);
      if (mag > 0.05) {
        pl.x = clamp(pl.x + (mx / mag) * speed * dt, 22, W - 22);
        if (idx === 11) pl.y = clamp(pl.y + (my / mag) * speed * dt, 72, H - 18);
        pl.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? "left" : "right") : (my < 0 ? "up" : "down");
        pl.walkT += dt;
        if (pl.walkT > 0.11) { pl.walkT = 0; pl.frame = (pl.frame % 4) + 1; }
      } else {
        pl.frame = 0;
      }
    }

    function stepApril(dt) {
      wind.shiftTimer -= dt;
      if (wind.shiftTimer <= 1.1 && wind.shiftTimer > 0) {
        wind.telegraphT = 1.1 - wind.shiftTimer;
      } else if (wind.shiftTimer <= 0) {
        wind.dir = wind.nextDir;
        wind.nextDir = -wind.dir;
        wind.telegraphT = 0;
        wind.shiftTimer = 3.8 - round * 0.25;
        updateHud();
      }
      if (wind.telegraphT>0) updateHud();
      for (const st of wind.streaks) {
        st.x += wind.dir * (wind.strength * 2.3) * dt;
        if (st.x > W + 16) st.x = -16;
        if (st.x < -16) st.x = W + 16;
      }
      wind.spawnT -= dt;
      if (wind.spawnT <= 0) {
        const upwindBase = wind.dir > 0 ? 44 + Math.random() * 190 : 182 + Math.random() * 190;
        wind.items.push({ x: upwindBase, y: 44, vx: wind.dir * (8 + Math.random() * 12), vy: 44 + round * 6, variant: Math.floor(Math.random() * 3) });
        wind.spawnT = 1.15 - round * 0.12;
      }
      wind.hazT -= dt;
      if (wind.hazT <= 0) {
        const laneX = clamp(pl.x - wind.dir * 52 + (Math.random() - 0.5) * 90, 42, W - 42);
        wind.hazards.push({ x: laneX, y: 46, vx: wind.dir * (wind.strength * 0.72), vy: 64 + round * 11, warn: 0.9 });
        wind.hazT = 2.15 - round * 0.2;
      }
      for (const fl of wind.items) {
        fl.vx += wind.dir * wind.strength * 0.42 * dt;
        fl.vx = clamp(fl.vx, -74, 74);
        fl.x = clamp(fl.x + fl.vx * dt, 26, W - 26);
        fl.y += fl.vy * dt;
        if (!fl.used && dist(fl.x, fl.y, pl.x, pl.y - 8) < 22) {
          fl.used = true;
          scorePoint(fl.x,fl.y);
          if (!playing) return;
        }
      }
      for (const hz of wind.hazards) {
        if (hz.warn > 0) { hz.warn -= dt; continue; }
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        if (!hz.used && dist(hz.x, hz.y, pl.x, pl.y - 8) < 16) {
          hz.used = true;
          damagePlayer();
          if (!playing) return;
        }
      }
      wind.items = wind.items.filter((a) => !a.used && a.y < H + 12 && a.x > -24 && a.x < W + 24);
      wind.hazards = wind.hazards.filter((a) => !a.used && a.y < H + 12 && a.x > -24 && a.x < W + 24);
    }

    function stepJuly(dt) {
      heat.temp = clamp(heat.temp + (3.2 + round * 1.1) * dt, 0, 100);
      heat.waveT -= dt;
      if (heat.waveState === "safe" && heat.waveT <= 0) {
        const safeCenters = [];
        for (let i = 0; i < 2; i++) safeCenters.push(68 + i * 190 + Math.random() * 80);
        const strips = [];
        const safeHalf = round === 3 ? 30 : 35;
        let cursor = 0;
        safeCenters.sort((a, b) => a - b);
        for (const sc of safeCenters) {
          const g0 = clamp(sc - safeHalf, 20, W - 20);
          const g1 = clamp(sc + safeHalf, 20, W - 20);
          if (g0 - cursor > 14) strips.push({ x0: cursor, x1: g0 });
          cursor = Math.max(cursor, g1);
        }
        if (W - cursor > 14) strips.push({ x0: cursor, x1: W });
        heat.strips = strips;
        heat.waveState = "warn";
        heat.waveT = 1.25 - round * 0.08;
      } else if (heat.waveState === "warn" && heat.waveT <= 0) {
        heat.waveState = "active";
        heat.waveT = 1.15 + round * 0.12;
      } else if (heat.waveState === "active") {
        const inHeat = heat.strips.some((st) => pl.x >= st.x0 + 4 && pl.x <= st.x1 - 4);
        if (inHeat && pl.invuln <= 0) {
          heat.temp = clamp(heat.temp + 28 * dt, 0, 100);
          if (heat.temp >= 100) {
            heat.temp = 55;
            damagePlayer();
            if (!playing) return;
          }
        }
        if (heat.waveT <= 0) {
          heat.waveState = "safe";
          heat.strips = [];
          heat.waveT = 1.55 - round * 0.14;
          heat.waveCount++;
        }
      }
      if (heat.temp >= 100) {
        heat.temp = 55;
        damagePlayer();
        if (!playing) return;
      }
      heat.spawnT -= dt;
      if (heat.spawnT <= 0) {
        let dropX = 38 + Math.random() * (W - 76);
        if (heat.waveState !== "safe" && heat.strips.length && Math.random() < 0.55) {
          let prev = 0;
          const gaps = [];
          for (const st of heat.strips) { if (st.x0 - prev > 20) gaps.push((prev + st.x0) / 2); prev = st.x1; }
          if (W - prev > 20) gaps.push((prev + W) / 2);
          if (gaps.length) dropX = clamp(gaps[Math.floor(Math.random() * gaps.length)] + (Math.random() - 0.5) * 24, 34, W - 34);
        }
        heat.items.push({ x: dropX, y: 46, vy: 52 + round * 8 });
        heat.spawnT = 1.05 - round * 0.09;
      }
      for (const ic of heat.items) {
        ic.y += ic.vy * dt;
        if (!ic.used && dist(ic.x, ic.y, pl.x, pl.y - 8) < 20) {
          ic.used = true;
          heat.temp = Math.max(8, heat.temp - 28);
          scorePoint(ic.x,ic.y);
          if (!playing) return;
        }
      }
      heat.items = heat.items.filter((a) => !a.used && a.y < H + 12);
      updateHud();
    }

    function stepDecember(dt) {
      snow.spawnT -= dt;
      if (snow.spawnT <= 0 && snow.stars.length < 3) {
        snow.stars.push({
          x: 42 + Math.random() * (W - 84),
          y: 74 + Math.random() * (H - 96),
          life: 9.0,
        });
        snow.spawnT = 1.35 - round * 0.12;
      }
      for (const st of snow.stars) {
        st.life -= dt;
        if (!st.used && dist(st.x, st.y, pl.x, pl.y - 6) < 20) {
          st.used = true;
          const dark = snow.lanterns.filter((l) => !l.lit).sort((a, b) => dist(a.x, a.y, pl.x, pl.y) - dist(b.x, b.y, pl.x, pl.y))[0];
          if (dark) { dark.lit=true; dark.glow=.2; dark.pulse=1; burst(dark.x,dark.y-27,"lamp",12); sound("clink",.38); }
          scorePoint(st.x,st.y);
          if (!playing) return;
        }
      }
      snow.stars = snow.stars.filter((a) => !a.used && a.life > 0);
      for (const l of snow.lanterns) {
        l.pulse=Math.max(0,l.pulse-dt*1.6);
        l.glow += ((l.lit ? 1 : 0) - l.glow) * Math.min(1, dt * 6);
      }
      snow.waveT -= dt;
      if (snow.wavePhase === "calm" && snow.waveT <= 0) {
        const dirs = round === 3 ? ["right", "left", "down"] : ["right", "left"];
        snow.waveDir = dirs[Math.floor(Math.random() * dirs.length)];
        snow.safeBandY = snow.waveDir === "down" ? (80 + Math.random() * (W - 160)) : (84 + Math.random() * (H - 120));
        snow.wavePhase = "warn";
        snow.waveT = 1.25 - round * 0.08;
      } else if (snow.wavePhase === "warn" && snow.waveT <= 0) {
        snow.wavePhase = "sweep";
        snow.wavePos = snow.waveDir === "right" ? -28 : snow.waveDir === "left" ? W + 28 : 42;
      } else if (snow.wavePhase === "sweep") {
        const spd = 165 + round * 28;
        if (snow.waveDir === "right") snow.wavePos += spd * dt;
        else if (snow.waveDir === "left") snow.wavePos -= spd * dt;
        else snow.wavePos += (spd * 0.72) * dt;
        const safeHalf = 28;
        if (snow.waveDir === "down") {
          if (Math.abs(pl.y - snow.wavePos) < 14 && Math.abs(pl.x - snow.safeBandY) > safeHalf) {
            damagePlayer();
            if (!playing) return;
          }
        } else {
          if (Math.abs(pl.x - snow.wavePos) < 15 && Math.abs(pl.y - snow.safeBandY) > safeHalf) {
            damagePlayer();
            if (!playing) return;
          }
        }
        const doneSweep = snow.waveDir === "right" ? snow.wavePos > W + 32 : snow.waveDir === "left" ? snow.wavePos < -32 : snow.wavePos > H + 26;
        if (doneSweep) {
          snow.wavePhase = "calm";
          snow.waveT = 1.8 - round * 0.18;
          // A passing gust makes a lamp flicker but never undoes collected starlight.
          const first=snow.lanterns.find(l=>l.lit); if(first&&round>=2)first.glow=.5;
          updateHud();
        }
      }
    }

    function renderCues(anim){
      if(n===0){
        for(const z of wind.hazards){if(z.used)continue;if(z.warn>0){
            const landX=z.x+z.vx*(pl.y-8-z.y)/z.vy;gDash(z.x,z.y,landX,pl.y-8,"rgba(150,73,69,.65)");ring(ctx,landX,pl.y-8,8,2,"#be765c");
          }else{const x=z.x,y=z.y;strokePts(ctx,[[x-7,y+6],[x-3,y],[x+2,y-2],[x+6,y-8]],"#663f4d",3);strokePts(ctx,[[x-6,y+5],[x-2,y],[x+3,y-2]],"#ad705f");strokePts(ctx,[[x+2,y-1],[x+8,y+1],[x+10,y-2]],"#794953",2);line(ctx,x-2,y,x-5,y-5,"#865251",2);B(ctx,x-5,y-6,1,2,"#f1a36f");}}
      }else if(n===1&&heat.waveState!=="safe"){
        const warn=heat.waveState==="warn",edge=warn?"#cc885c":"#d76f4d";let prev=0;
        function shadeGap(a,b){if(b-a<8)return;B(ctx,a,150,b-a,25,"rgba(72,152,146,.22)");B(ctx,a+2,170,b-a-4,2,"#91cec1");}
        for(const st of heat.strips){
          shadeGap(prev,st.x0);prev=st.x1;B(ctx,st.x0,67,st.x1-st.x0,H-67,warn?"rgba(230,136,68,.10)":"rgba(207,87,46,.24)");
          gDash(st.x0,68,st.x0,H,edge);gDash(st.x1-1,68,st.x1-1,H,edge);
          if(!warn){for(let j=0;j<7;j++){const y=77+j*20+Math.sin(anim*3+j)*2;for(let x=st.x0+4;x<st.x1-11;x+=17)strokePts(ctx,[[x,y],[x+3,y-2],[x+7,y-2],[x+10,y]],"rgba(255,215,140,.8)");}}
        }shadeGap(prev,W);
      }else if(n===2&&snow.wavePhase!=="calm"){
        const down=snow.waveDir==="down",safe=snow.safeBandY,half=28;
        if(down){B(ctx,safe-half,66,2*half,H-66,"rgba(251,218,139,.27)");for(const x of [safe-half,safe+half])gDash(x,66,x,H,"#e8c781");}
        else{B(ctx,0,safe-half,W,2*half,"rgba(251,218,139,.27)");for(const y of [safe-half,safe+half])gDash(0,y,W,y,"#e8c781");}
        if(snow.wavePhase==="warn"){const right=snow.waveDir==="right",x=right?7:W-8;for(let j=0;j<(down?12:5);j++){const xx=down?17+j*34:x,yy=down?70:78+j*26;const d=right?1:-1;strokePts(ctx,down?[[xx-3,yy],[xx,yy+4],[xx+3,yy]]:[[xx-d*2,yy-3],[xx+d*2,yy],[xx-d*2,yy+3]],"#ebf5ed",2);}}
        else{const p=snow.wavePos,dir=snow.waveDir==="left"?-1:1;
          const swath=(a,b)=>{if(b<=a)return;if(down){B(ctx,a,p-8,b-a,16,"rgba(224,243,243,.66)");B(ctx,a,p+5,b-a,2,"#d1e8e9");}
            else{B(ctx,p-9,a,18,b-a,"rgba(224,243,243,.66)");B(ctx,p+(dir>0?6:-8),a,2,b-a,"#c4e3ec");}
            for(let u=a+3;u<b-2;u+=10){const w=Math.round(Math.sin(u*.18+anim*4)*4);if(down)strokePts(ctx,[[u,p-5],[u+2,p+w],[u,p+4]],"#f4faf4");else strokePts(ctx,[[p-5,u],[p+w,u-2],[p+5,u]],"#f4faf4");}};
          swath(down?0:60,safe-half);swath(safe+half,down?W:H);}
      }
    }
    function gDash(x,y,X,Y,col){const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy);if(!d)return;for(let u=0;u<d;u+=7){let v=Math.min(d,u+3);line(ctx,x+dx*u/d,y+dy*u/d,x+dx*v/d,y+dy*v/d,col);}}
    function drawParticles(dt){
      for(let j=particles.length-1;j>=0;j--){const a=particles[j];a.age+=dt;if(a.age>=a.life){particles.splice(j,1);continue;}
        a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=(a.kind==="heart"?-2:18)*dt;ctx.save();ctx.globalAlpha=Math.min(1,(a.life-a.age)*4);
        const c=a.kind==="hit"?(a.i%2?"#f6b6a0":"#b8666c"):a.kind==="heart"?"#ffd1b6":a.i%2?"#fff0bb":art.accent;
        if(a.kind==="heart"&&a.i%3===0)drawHeartBmp(ctx,Math.round(a.x)-3,Math.round(a.y)-3,1,true);else if(a.i%3===0)gleam(ctx,a.x,a.y,c,2);else B(ctx,a.x,a.y,2,2,c);ctx.restore();
      }
    }
    function drawFrame(now){
      if(!root.open)return;
      const dt=document.hidden?0:Math.min(.05,Math.max(0,(now-(lastTs||now))/1000));lastTs=now;t+=dt;elapsed+=dt;
      flash=Math.max(0,flash-dt);joy=Math.max(0,joy-dt);
      if(playing){movePlayer(dt);if(n===0)stepApril(dt);else if(n===1)stepJuly(dt);else stepDecember(dt);}
      if(phase==="victory"&&elapsed>5.6){leave();if(!root.open)return;}
      const anim=motion.matches?0:t,ending=(phase==="victory"||phase==="leaving")?elapsed:-1;
      const xBoss=Math.round(W/2+(playing?Math.sin(elapsed*.64)*Math.min(62,elapsed*34):Math.sin(anim*.7)*3)),yBoss=36;
      ctx.drawImage(floor,0,0);ambient(ctx,n,anim);
      if(playing)renderCues(anim);
      if(n===0)drawWindBoss(ctx,xBoss,yBoss,anim,wind,flash,ending);
      else if(n===1)drawHeatBoss(ctx,xBoss,yBoss,anim,heat,flash,ending);
      else drawBlizzardBoss(ctx,xBoss,yBoss,anim,snow,flash,ending);
      if(ending>=0&&ending<1.6){
        const beat=Math.floor(ending*4);if(beat!==celebrationBeat){celebrationBeat=beat;burst(xBoss+(beat%2?7:-7),yBoss-ending*7,beat%2?"heart":"pickup",7);}
      }
      const showStory=!playing,restY=n===2?121:130, heroY=showStory?restY:pl.y;
      // Lamps sort by their bases, not by their halos or their glass. Walk behind them.
      if(n===2){snow.lanterns.forEach(a=>{if(a.y<=heroY)lantern(ctx,a,anim);});}
      if(n===0){for(const a of wind.items)if(!a.used)drawFlowerItem(ctx,a.x,a.y,anim,a.variant);}
      if(n===1){for(const a of heat.items)if(!a.used)drawIceItem(ctx,a.x,a.y,anim);}
      if(n===2){for(const a of snow.stars)if(!a.used)drawStarItem(ctx,a.x,a.y,anim);}
      if(pl.dodgeT>0)for(let j=0;j<3;j++)B(ctx,pl.x-14-j*4,heroY-3+j,5,1,"#e1dab1");
      drawCoupleMini(ctx,showStory?W/2:pl.x,heroY,seasonName,showStory?"down":pl.dir,showStory?0:pl.frame,playing?pl.invuln:0,joy,anim);
      if(n===2){snow.lanterns.forEach(a=>{if(a.y>heroY)lantern(ctx,a,anim);});}
      if(ending>=0){for(let j=0;j<(motion.matches?2:5);j++){const u=(anim*.52+j/5)%1,xx=W/2-18+j*9+Math.sin(u*6+j)*3,yy=heroY-21-u*21;if(j%2)gleam(ctx,xx,yy,"#fff1c7",1);else drawHeartBmp(ctx,Math.round(xx),Math.round(yy),1,true);}}
      drawParticles(dt);
      window.__seasonState={idx,round,score,target:targetCount(),hp,playing,won,phase,px:pl.x,py:pl.y,
        items:(n===0?wind.items:n===1?heat.items:snow.stars).filter(a=>!a.used).map(a=>({x:a.x,y:a.y})),
        heatWave:n===1?{state:heat.waveState,strips:heat.strips,temp:heat.temp}:null,
        snowWave:n===2?{phase:snow.wavePhase,dir:snow.waveDir,safe:snow.safeBandY,lit:snow.lanterns.filter(l=>l.lit).length}:null};
      raf=requestAnimationFrame(drawFrame);
    }
    initRound();story("intro");raf=requestAnimationFrame(drawFrame);
  }

  /* ==========================================================================
     «ЧЕРЕЗ 60 ЛЕТ · НАША ДАЧА» — Полноэкранная уютная 16-битная ферма!
     Карта 48×28 тайлов (768×448 арт-пикселей), целочисленный масштаб,
     плавная камера, посадки и инструменты, живые животные
     (курочки, цыплята, коровка, кот на крыльце, ВЕРХОВАЯ ЛОШАДКА), колодец,
     пруд с утками и кувшинками, ящик отправки, смена дня и скамейка на закате.
     ========================================================================== */
  const MAP_TW = 48;
  const MAP_TH = 28;
  const TILE = 16;
  const WW = MAP_TW * TILE; // 768
  const WH = MAP_TH * TILE; // 448
  const MAX_WATER = 12;

  const CROPS = {
    carrot: {
      id: "carrot", name: "Морковь", price: 15, color: "#ff8c2e",
      stages: [
        { rows: ["..ss..", ".s..s."], pal: { s: "#c89b6e" } },
        { rows: ["..gg..", ".gGGg.", "..gg.."], pal: { g: "#5bb344", G: "#9ee866" } },
        { rows: [".g..g.", "gGGggG", ".gGGg.", "..gg.."], pal: { g: "#3c8532", G: "#78d14f" } },
        { rows: [".g..g.", "gGGggG", ".oOOo.", "oOrrOo", ".oooo."], pal: { g: "#3c8532", G: "#78d14f", o: "#b84316", O: "#ff8c2e", r: "#ffc266" } },
      ],
    },
    strawberry: {
      id: "strawberry", name: "Клубника", price: 25, color: "#e83c54",
      stages: [
        { rows: [".s..s.", "..s..."], pal: { s: "#d99e6c" } },
        { rows: [".gGGg.", "gGggGg", "..gg.."], pal: { g: "#34783a", G: "#70c954" } },
        { rows: [".w.g.w", "gGGgGg", ".gGGg.", "..gg.."], pal: { g: "#2c6b31", G: "#68bf4b", w: "#fff8db" } },
        { rows: [".gGGg.", "grRggR", "gRRgrR", ".ggrg."], pal: { g: "#29632e", G: "#60b844", r: "#9e1c30", R: "#f5425a" } },
      ],
    },
    sunflower: {
      id: "sunflower", name: "Подсолнух", price: 30, color: "#ffd236",
      stages: [
        { rows: ["..s...", ".s..s."], pal: { s: "#cfa872" } },
        { rows: ["..GG..", ".g..g.", "..gg.."], pal: { g: "#3e8234", G: "#82d457" } },
        { rows: [".yYYy.", ".gGGg.", ".gGGg.", "..gg.."], pal: { g: "#33732c", G: "#72c24a", y: "#c9921e", Y: "#ffe04d" } },
        { rows: [".yYYy.", "yYddYy", "yYddYy", ".yYYy.", "..gG..", ".ggGg.", "..gg.."], pal: { g: "#2e6b29", G: "#6cbf45", y: "#cf8e19", Y: "#ffe04d", d: "#4f2c1b" } },
      ],
    },
    pumpkin: {
      id: "pumpkin", name: "Тыква", price: 40, color: "#f27821",
      stages: [
        { rows: [".ss...", "...ss."], pal: { s: "#d6b084" } },
        { rows: [".g..G.", "ggGGgg", "..gg.."], pal: { g: "#36732d", G: "#70ba45" } },
        { rows: [".gGg..", "gGyGGg", ".gGGg."], pal: { g: "#2c6326", G: "#66ab3c", y: "#ffe05c" } },
        { rows: ["..gg..", ".oOOo.", "oOFOOo", "oOFOOo", ".oooo."], pal: { g: "#3c752b", o: "#9e3b14", O: "#f27821", F: "#ffb347" } },
      ],
    },
  };
  const newCrop=(id,name,color,fruit,pal)=>({id,name,color,stages:[
    {rows:["..ss..","...s.."],pal:{s:"#c69a62"}},
    {rows:["..gG..",".GggG.","..gg.."],pal:{g:"#397443",G:"#89b855"}},
    {rows:[".gGg..","GgGgG.",".ggGg.","..gg.."],pal:{g:"#306644",G:"#78a853"}},
    {rows:fruit,pal}
  ]});
  CROPS.blueberry=newCrop("blueberry","Черника","#7889d6",["..gGg..",".GBgBg.","gBbGBbg",".gBgB..","..gg..."],{g:"#305e45",G:"#74a563",B:"#5969b3",b:"#9aa5e2"});
  CROPS.melon=newCrop("melon","Дыня","#edc467",[".gGg...","..gOoo.",".oOWOOo","oOWOOWo",".oOOOo.","..ooo.."],{g:"#367340",G:"#77b366",o:"#a4713e",O:"#e0ad54",W:"#f8d57c"});
  function bakeDachaGround() {
    const { c, g } = makeOffscreen(WW, WH);

    // 1. Layered sunlit emerald grass (4 tones + clover + daisies + poppies + buttercups)
    for (let ty = 0; ty < MAP_TH; ty++) {
      for (let tx = 0; tx < MAP_TW; tx++) {
        const h = hash2(tx, ty);
        const x = tx * TILE;
        const y = ty * TILE;
        // Slightly warmer meadow tone near center, deeper forest tone on edges
        const edge = tx < 3 || tx >= MAP_TW - 3 || ty < 3 || ty >= MAP_TH - 2;
        const base = edge ? "#528c39" : (h < 220 ? "#67a844" : h < 520 ? "#72b54c" : h < 860 ? "#7abf52" : "#5e9c3e");
        fillBox(g, x, y, TILE, TILE, base);

        // Soft pixel grass blades & clover clusters
        if (h % 7 === 0) {
          fillBox(g, x + 3, y + 5, 2, 1, "#4e8734");
          fillBox(g, x + 4, y + 4, 1, 2, "#8fd15e");
        }
        if (h % 11 === 0) {
          fillBox(g, x + 10, y + 11, 2, 1, "#4e8734");
          fillBox(g, x + 11, y + 10, 1, 2, "#98db67");
        }
        if (h % 19 === 0 && !edge) {
          // Tiny clover patch
          fillBox(g, x + 6, y + 8, 1, 1, "#a2e874");
          fillBox(g, x + 8, y + 7, 1, 1, "#a2e874");
          fillBox(g, x + 7, y + 9, 1, 1, "#497d31");
        }
        if (h % 31 === 0 && !edge && (ty > 12 || tx < 10 || tx > 38)) {
          // Tiny meadow wildflowers
          const fCol = h % 3 === 0 ? "#fff6d1" : h % 3 === 1 ? "#ffd65c" : "#ff8cb8";
          fillBox(g, x + 5, y + 10, 2, 2, fCol);
          fillBox(g, x + 6, y + 11, 1, 1, "#ff9933");
        }
      }
    }

    // 2. Helper to paint organic golden-ochre dirt paths
    const paintDirtTile = (tx, ty) => {
      const x = tx * TILE;
      const y = ty * TILE;
      const h = hash2(tx + 9, ty + 3);
      fillBox(g, x, y, TILE, TILE, "#d1ad75");
      fillBox(g, x + 1, y + 1, TILE - 2, TILE - 2, h < 450 ? "#dab77e" : "#cca66c");
      // Subtle warm edge pebbles
      if (h % 5 === 0) fillBox(g, x + (h % 10) + 2, y + ((h >> 2) % 10) + 2, 2, 1, "#b08952");
      if (h % 8 === 0) fillBox(g, x + ((h >> 1) % 10) + 2, y + ((h >> 3) % 10) + 2, 1, 1, "#e8cd99");
    };

    // Main horizontal lane from cabin/bench across to crop beds & coop gate
    for (let tx = 8; tx <= 34; tx++) {
      paintDirtTile(tx, 9);
      if (tx >= 10 && tx <= 32) paintDirtTile(tx, 10);
    }
    // Vertical lane between cabin porch, well, bench & south meadow
    for (let ty = 8; ty <= 18; ty++) {
      paintDirtTile(17, ty);
      paintDirtTile(18, ty);
    }
    // Branch down to pond pier
    for (let tx = 18; tx <= 30; tx++) paintDirtTile(tx, 15);
    // Branch left to bench & horse paddock
    for (let tx = 8; tx <= 17; tx++) paintDirtTile(tx, 11);
    for (let ty = 11; ty <= 16; ty++) paintDirtTile(12, ty);
    // Branch up into chicken coop yard gate
    paintDirtTile(32, 8);
    paintDirtTile(32, 9);

    // 3. Soft grass-edge border ticks around dirt paths (so paths look hand-carved, not boxy!)
    const isPath = (tx, ty) => {
      if (ty === 9 && tx >= 8 && tx <= 34) return true;
      if (ty === 10 && tx >= 10 && tx <= 32) return true;
      if ((tx === 17 || tx === 18) && ty >= 8 && ty <= 18) return true;
      if (ty === 15 && tx >= 18 && tx <= 30) return true;
      if (ty === 11 && tx >= 8 && tx <= 17) return true;
      if (tx === 12 && ty >= 11 && ty <= 16) return true;
      if (tx === 32 && (ty === 8 || ty === 9)) return true;
      return false;
    };
    for (let ty = 1; ty < MAP_TH - 1; ty++) {
      for (let tx = 1; tx < MAP_TW - 1; tx++) {
        if (!isPath(tx, ty)) continue;
        const x = tx * TILE, y = ty * TILE;
        if (!isPath(tx, ty - 1)) { fillBox(g, x, y, TILE, 2, "#b58e58"); fillBox(g, x + 2, y, 4, 1, "#5e9c3e"); fillBox(g, x + 10, y, 4, 1, "#67a844"); }
        if (!isPath(tx, ty + 1)) { fillBox(g, x, y + TILE - 2, TILE, 2, "#9c7848"); }
        if (!isPath(tx - 1, ty)) { fillBox(g, x, y, 2, TILE, "#b58e58"); }
        if (!isPath(tx + 1, ty)) { fillBox(g, x + TILE - 2, y, 2, TILE, "#a8824e"); }
      }
    }

    // 4. Cobblestone stepping stones from cabin porch to well & garden
    const stones = [
      [13, 8], [13, 9], [14, 9], [15, 9], [15, 10], [15, 11], [16, 11], [17, 10],
      [18, 9], [18, 10], [19, 10], [14, 12], [15, 13], [16, 13], [17, 13], [9, 11], [10, 11], [11, 11],
    ];
    for (const [tx, ty] of stones) {
      const x = tx * TILE, y = ty * TILE;
      fillBox(g, x + 2, y + 3, 6, 5, "#87847d");
      fillBox(g, x + 3, y + 4, 4, 3, "#c4bfb4");
      fillBox(g, x + 9, y + 8, 5, 5, "#7d7a73");
      fillBox(g, x + 10, y + 9, 3, 3, "#bab4a9");
    }

    // 5. Chicken coop yard soft golden straw/dirt interior (cols 29..36, rows 5..8)
    for (let ty = 5; ty <= 8; ty++) {
      for (let tx = 29; tx <= 36; tx++) {
        const h = hash2(tx * 2, ty * 2);
        if (h < 520) {
          fillBox(g, tx * TILE, ty * TILE, TILE, TILE, "#c9b36b");
          if (h % 3 === 0) fillBox(g, tx * TILE + 4, ty * TILE + 6, 4, 1, "#e6d48e");
        }
      }
    }

    // 6. Open fertile tilling field (cols 19..28, rows 13..18) with soft tilled border outline
    const fx0 = 19 * TILE, fy0 = 13 * TILE, fw = 10 * TILE, fh = 6 * TILE;
    fillBox(g, fx0 - 2, fy0 - 2, fw + 4, fh + 4, "#946f43");
    for (let ty = 13; ty <= 18; ty++) {
      for (let tx = 19; tx <= 28; tx++) {
        const h = hash2(tx + 40, ty + 20);
        const x = tx * TILE, y = ty * TILE;
        fillBox(g, x, y, TILE, TILE, h < 500 ? "#c49660" : "#b88a56");
        fillBox(g, x + 2, y + 3, 2, 1, "#a37846");
        fillBox(g, x + 11, y + 10, 2, 1, "#a37846");
        if (h % 4 === 0) fillBox(g, x + 7, y + 7, 1, 1, "#d9b07e");
      }
    }

    // 7. Organic Pond bank (cols 31..40, rows 12..18)
    const pondCx = 35.8 * TILE, pondCy = 15.2 * TILE;
    const pondRx = 4.9 * TILE, pondRy = 3.1 * TILE;
    for (let py = Math.floor(pondCy - pondRy - 10); py <= Math.ceil(pondCy + pondRy + 10); py += 2) {
      for (let px = Math.floor(pondCx - pondRx - 10); px <= Math.ceil(pondCx + pondRx + 10); px += 2) {
        const dx = (px - pondCx) / pondRx;
        const dy = (py - pondCy) / pondRy;
        const wob = Math.sin(Math.atan2(dy, dx) * 5) * 0.08 + Math.cos(Math.atan2(dy, dx) * 3) * 0.06;
        const d = Math.hypot(dx, dy) + wob;
        if (d < 1.12 && d >= 0.96) {
          fillBox(g, px, py, 2, 2, (px + py) % 4 === 0 ? "#dbc08a" : "#c7a974");
        } else if (d < 0.96 && d >= 0.85) {
          fillBox(g, px, py, 2, 2, "#2f6e94");
        } else if (d < 0.85 && d >= 0.56) {
          fillBox(g, px, py, 2, 2, "#3a94c4");
        } else if (d < 0.56) {
          fillBox(g, px, py, 2, 2, "#2c7aa8");
        }
      }
    }
    // Cozy wooden fishing pier on west bank of pond
    fillBox(g, 29 * TILE + 8, 14 * TILE + 8, 36, 22, "#3d2213");
    for (let i = 0; i < 6; i++) {
      fillBox(g, 29 * TILE + 10 + i * 6, 14 * TILE + 10, 5, 18, i % 2 ? "#b87946" : "#cc8b52");
    }
    fillBox(g, 29 * TILE + 10, 14 * TILE + 28, 4, 8, "#382014");
    fillBox(g, 29 * TILE + 38, 14 * TILE + 28, 4, 8, "#382014");

    // 8. Decorative garden perimeter wooden fence (north strip + coop yard)
    const drawFencePost = (px, py) => {
      fillBox(g, px, py - 10, 4, 12, "#3d2315");
      fillBox(g, px + 1, py - 9, 2, 10, "#c78b52");
      fillBox(g, px + 1, py - 9, 2, 2, "#e8b67d");
    };
    const drawFenceSpanH = (tx0, tx1, ty) => {
      const y = ty * TILE + 10;
      for (let tx = tx0; tx < tx1; tx++) {
        fillBox(g, tx * TILE, y - 5, TILE, 3, "#4d2b18");
        fillBox(g, tx * TILE, y - 4, TILE, 2, "#c2864f");
        fillBox(g, tx * TILE, y - 1, TILE, 2, "#9c673a");
        drawFencePost(tx * TILE + 1, y + 2);
      }
      drawFencePost(tx1 * TILE - 3, y + 2);
    };
    // Back north fence (leaving cabin space open visually)
    drawFenceSpanH(3, 10, 3);
    drawFenceSpanH(18, 45, 3);
    // Chicken yard fences with south gate at col 32
    drawFenceSpanH(29, 37, 4);
    drawFenceSpanH(29, 32, 8);
    drawFenceSpanH(33, 37, 8);
    // Vertical coop yard rails
    for (let ty = 4; ty <= 8; ty++) {
      drawFencePost(29 * TILE, ty * TILE + 12);
      drawFencePost(37 * TILE - 2, ty * TILE + 12);
      if (ty < 8) {
        fillBox(g, 29 * TILE + 1, ty * TILE + 12, 2, 14, "#a8703e");
        fillBox(g, 37 * TILE - 1, ty * TILE + 12, 2, 14, "#a8703e");
      }
    }

    // Small wooden paddock rail behind horse meadow
    drawFenceSpanH(4, 10, 15);

    return c;
  }

  /* ==================== ORIGINAL 16×16-GRID SPRITES & PROPS ==================== */
  function drawTreeSprite(ctx, x, y, kind, t) {
    // Ground NW->SE shadow
    drawShadow(ctx, x + 2, y + 2, kind === "pine" ? 13 : 16, 6);
    const sway = Math.round(Math.sin(t * 1.4 + x * 0.05) * 0.6);

    if (kind === "pine") {
      fillBox(ctx, x - 3, y - 10, 6, 12, "#4a2c1c");
      fillBox(ctx, x - 2, y - 10, 2, 11, "#70462e");
      const tiers = [
        { y: -12, w: 28, h: 12, d: "#1c4a2e", m: "#286b3f", l: "#3b8a52" },
        { y: -22, w: 22, h: 12, d: "#1f5232", m: "#2f7847", l: "#479c5f" },
        { y: -32, w: 14, h: 12, d: "#225c36", m: "#37854f", l: "#56ad6d" },
      ];
      for (const tr of tiers) {
        const tx = x - tr.w / 2 + sway;
        fillBox(ctx, tx, y + tr.y, tr.w, tr.h, tr.d);
        fillBox(ctx, tx + 2, y + tr.y + 1, tr.w - 4, tr.h - 3, tr.m);
        fillBox(ctx, tx + 3, y + tr.y + 1, tr.w - 8, 4, tr.l);
      }
      fillBox(ctx, x - 2 + sway, y - 36, 4, 5, "#56ad6d");
      return;
    }

    // Lush rounded oak / apple / orange / cherry blossom tree
    fillBox(ctx, x - 4, y - 14, 8, 16, "#3b2318");
    fillBox(ctx, x - 3, y - 13, 3, 14, "#855436");
    fillBox(ctx, x + 1, y - 13, 2, 14, "#593522");

    const p = kind === "blossom"
      ? { out: "#5c273b", d: "#c9628a", m: "#f092b4", l: "#ffc7db", f: "#fff0f6" }
      : { out: "#1a3b1f", d: "#2b692f", m: "#45943c", l: "#6ec24f", f: kind === "apple" ? "#eb4034" : kind === "orange" ? "#ff922b" : null };

    const cx = x + sway;
    const cy = y - 24;
    fillBox(ctx, cx - 18, cy - 8, 36, 18, p.out);
    fillBox(ctx, cx - 14, cy - 15, 28, 30, p.out);
    fillBox(ctx, cx - 16, cy - 7, 32, 16, p.d);
    fillBox(ctx, cx - 12, cy - 13, 24, 26, p.d);
    fillBox(ctx, cx - 14, cy - 9, 24, 15, p.m);
    fillBox(ctx, cx - 10, cy - 12, 18, 14, p.m);
    fillBox(ctx, cx - 11, cy - 11, 14, 7, p.l);
    fillBox(ctx, cx - 6, cy - 5, 6, 4, p.l);

    if (p.f) {
      const spots = [[-9, -6], [6, -8], [-3, 3], [8, 2], [0, -10]];
      for (const [ox, oy] of spots) {
        fillBox(ctx, cx + ox, cy + oy, 3, 3, p.f);
        if (kind !== "blossom") fillBox(ctx, cx + ox, cy + oy, 1, 1, "#fff2bd");
      }
    }
  }

  function drawBush(ctx, x, y, berry, t) {
    drawShadow(ctx, x + 1, y + 1, 9, 4);
    const sway = Math.round(Math.sin(t * 2 + x) * 0.4);
    fillBox(ctx, x - 9 + sway, y - 9, 18, 10, "#1a3b1f");
    fillBox(ctx, x - 7 + sway, y - 11, 14, 12, "#1a3b1f");
    fillBox(ctx, x - 7 + sway, y - 8, 14, 8, "#2f6e33");
    fillBox(ctx, x - 6 + sway, y - 9, 10, 6, "#4f9c40");
    fillBox(ctx, x - 5 + sway, y - 9, 5, 3, "#78cc54");
    if (berry) {
      fillBox(ctx, x - 4 + sway, y - 5, 2, 2, "#e84359");
      fillBox(ctx, x + 3 + sway, y - 7, 2, 2, "#e84359");
      fillBox(ctx, x + 1 + sway, y - 3, 2, 2, "#e84359");
    }
  }

  function drawCabin(ctx, duskBlend, t) {
    const cx = 10 * TILE; // 160
    const cy = 3 * TILE;  // 48
    const w = 7 * TILE;   // 112
    const h = 5 * TILE;   // 80

    // Unified SE shadow
    drawShadow(ctx, cx + w * 0.5 + 4, cy + h + 2, w * 0.52, 8);

    // Stone foundation
    fillBox(ctx, cx + 4, cy + h - 8, w - 8, 10, "#423e3a");
    for (let i = 0; i < 10; i++) {
      fillBox(ctx, cx + 6 + i * 10, cy + h - 7, 8, 7, i % 2 ? "#948e82" : "#a8a193");
    }

    // Main warm log timber walls (with darker 3D right wall!)
    fillBox(ctx, cx + 4, cy + 32, w - 22, h - 38, "#472716");
    fillBox(ctx, cx + w - 18, cy + 32, 14, h - 38, "#30190e");
    for (let r = 0; r < 6; r++) {
      const ly = cy + 34 + r * 6;
      fillBox(ctx, cx + 6, ly, w - 25, 5, r % 2 ? "#c9854c" : "#d69458");
      fillBox(ctx, cx + w - 18, ly, 12, 5, r % 2 ? "#8c5630" : "#9c6238");
      fillBox(ctx, cx + 6, ly, w - 25, 1, "#eab178");
    }

    // Cozy covered wooden porch in front
    fillBox(ctx, cx + 18, cy + h - 2, 54, 16, "#472716");
    for (let p = 0; p < 8; p++) {
      fillBox(ctx, cx + 20 + p * 6, cy + h, 5, 12, p % 2 ? "#b57442" : "#c7844e");
    }
    fillBox(ctx, cx + 18, cy + h + 11, 54, 3, "#6b3e22");
    // Porch steps
    fillBox(ctx, cx + 36, cy + h + 12, 18, 6, "#472716");
    fillBox(ctx, cx + 37, cy + h + 13, 16, 4, "#b87946");
    // Porch support posts
    fillBox(ctx, cx + 20, cy + 44, 4, h - 32, "#472716");
    fillBox(ctx, cx + 21, cy + 45, 2, h - 34, "#b87946");
    fillBox(ctx, cx + 66, cy + 44, 4, h - 32, "#472716");
    fillBox(ctx, cx + 67, cy + 45, 2, h - 34, "#b87946");

    // Brick chimney
    fillBox(ctx, cx + 76, cy - 10, 14, 28, "#381c18");
    for (let r = 0; r < 6; r++) {
      fillBox(ctx, cx + 78, cy - 8 + r * 4, 10, 3, r % 2 ? "#9e483c" : "#b85848");
    }
    fillBox(ctx, cx + 74, cy - 12, 18, 4, "#5c2e28");

    // Scalloped 3D terracotta shingle roof (rich pitched planes!)
    for (let r = 0; r < 15; r++) {
      const rx = cx + 2 - Math.floor(r * 0.4);
      const ry = cy + 36 - r * 2;
      const rw = w - 2 + Math.floor(r * 0.8);
      if (ry < cy + 6) continue;
      fillBox(ctx, rx, ry, rw, 4, "#421c18");
      const colMain = r % 2 ? "#ad4336" : "#c75540";
      const colDark = r % 2 ? "#7d2e26" : "#91372c";
      fillBox(ctx, rx + 2, ry + 1, rw - 18, 2, colMain);
      fillBox(ctx, rx + rw - 16, ry + 1, 14, 2, colDark);
      // Shingle scallop notches
      for (let sx = rx + 4; sx < rx + rw - 18; sx += 8) {
        fillBox(gSafe(ctx), sx + (r % 2) * 4, ry + 2, 2, 1, "#7d2e26");
      }
    }
    // Roof ridge beam + warm highlight
    fillBox(ctx, cx + 2, cy + 8, w - 4, 6, "#421c18");
    fillBox(ctx, cx + 4, cy + 9, w - 8, 4, "#d97b52");
    fillBox(ctx, cx + 4, cy + 9, w - 8, 1, "#ffbc8a");
    // Tiny cute dormer moss patches
    fillBox(ctx, cx + 26, cy + 20, 4, 2, "#5fa346");
    fillBox(ctx, cx + 52, cy + 16, 3, 2, "#4e8a38");

    // Arched oak front door
    fillBox(ctx, cx + 36, cy + 48, 20, 26, "#3b2013");
    fillBox(ctx, cx + 38, cy + 50, 16, 24, "#7a442c");
    fillBox(ctx, cx + 40, cy + 52, 12, 8, "#8f5136");
    fillBox(ctx, cx + 50, cy + 62, 3, 3, "#ffd866");
    // Porch warm lantern
    const glowA = 0.25 + 0.15 * duskBlend + 0.05 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(255, 224, 130, ${glowA.toFixed(2)})`;
    ctx.fillRect(cx + 24, cy + 48, 12, 16);
    fillBox(ctx, cx + 28, cy + 52, 4, 5, "#ffe28a");

    // Warm glowing windows with flower boxes
    const winCol = duskBlend > 0.35 ? "#ffd466" : "#fff1b8";
    for (const wx of [cx + 12, cx + 68]) {
      fillBox(ctx, wx, cy + 46, 18, 18, "#3d2214");
      fillBox(ctx, wx + 2, cy + 48, 6, 14, winCol);
      fillBox(ctx, wx + 10, cy + 48, 6, 14, winCol);
      fillBox(ctx, wx + 2, cy + 54, 14, 2, "#5e3622");
      // Shutters
      fillBox(ctx, wx - 4, cy + 46, 4, 18, "#47754e");
      fillBox(ctx, wx + 18, cy + 46, 4, 18, "#47754e");
      // Flower box
      fillBox(ctx, wx - 1, cy + 62, 20, 5, "#5c3622");
      fillBox(ctx, wx + 1, cy + 60, 16, 3, "#4f9c40");
      fillBox(ctx, wx + 3, cy + 60, 2, 2, "#ff7aa2");
      fillBox(ctx, wx + 9, cy + 60, 2, 2, "#ffe066");
      fillBox(ctx, wx + 14, cy + 60, 2, 2, "#ff8c52");
    }
  }
  function gSafe(c) { return c; }

  function drawCoop(ctx) {
    const cx = 33 * TILE;
    const cy = 4 * TILE + 2;
    drawShadow(ctx, cx + 28, cy + 44, 28, 7);
    fillBox(ctx, cx + 4, cy + 16, 48, 26, "#422415");
    fillBox(ctx, cx + 6, cy + 18, 34, 22, "#c9854c");
    fillBox(ctx, cx + 40, cy + 18, 10, 22, "#8c5630");
    // Slanted red roof
    fillBox(ctx, cx, cy + 6, 56, 14, "#3d1a18");
    fillBox(ctx, cx + 2, cy + 8, 42, 10, "#b84437");
    fillBox(ctx, cx + 44, cy + 8, 10, 10, "#852d24");
    fillBox(ctx, cx + 2, cy + 8, 42, 2, "#de6f57");
    // Tiny coop door & ramp
    fillBox(ctx, cx + 16, cy + 28, 12, 12, "#291810");
    fillBox(ctx, cx + 14, cy + 38, 16, 8, "#d4a46e");
    // Nest box on left
    fillBox(ctx, cx - 2, cy + 24, 6, 12, "#8c5630");
  }

  function drawWell(ctx, t) {
    const wx = 15 * TILE + 12; // 252
    const wy = 12 * TILE + 8;  // 200
    drawShadow(ctx, wx + 2, wy + 12, 18, 6);
    // Stone rim base
    fillBox(ctx, wx - 16, wy - 4, 32, 18, "#383d4a");
    fillBox(ctx, wx - 14, wy - 2, 28, 14, "#8a8f99");
    fillBox(ctx, wx - 12, wy - 1, 24, 6, "#509cd1");
    // Water shimmer
    const sx = Math.round(Math.sin(t * 2.5) * 4);
    fillBox(ctx, wx - 6 + sx, wy + 1, 6, 2, "#a3e8ff");
    // Timber support posts
    fillBox(ctx, wx - 14, wy - 26, 4, 24, "#422415");
    fillBox(ctx, wx - 13, wy - 25, 2, 22, "#a86c3b");
    fillBox(ctx, wx + 10, wy - 26, 4, 24, "#422415");
    fillBox(ctx, wx + 11, wy - 25, 2, 22, "#a86c3b");
    // Mini shingled roof
    fillBox(ctx, wx - 18, wy - 32, 36, 10, "#3d1b18");
    fillBox(ctx, wx - 16, wy - 30, 32, 6, "#b8493c");
    fillBox(ctx, wx - 15, wy - 30, 30, 2, "#de7259");
    // Rope & bucket
    fillBox(ctx, wx - 1, wy - 22, 2, 16, "#d4b483");
    fillBox(ctx, wx - 3, wy - 8, 6, 5, "#6b4125");
  }

  function drawShippingBin(ctx, lidOpenT) {
    const bx = 18 * TILE - 4; // 284
    const by = 8 * TILE + 6;  // 134
    drawShadow(ctx, bx + 11, by + 18, 12, 4);
    fillBox(ctx, bx, by + 2, 22, 16, "#3b2113");
    fillBox(ctx, bx + 2, by + 4, 18, 12, "#9e6234");
    fillBox(ctx, bx + 2, by + 10, 18, 2, "#63381c");
    const lift = lidOpenT > 0 ? Math.round(Math.sin(Math.min(1, lidOpenT * 2.5) * Math.PI) * 7) : 0;
    fillBox(ctx, bx - 1, by - 2 - lift, 24, 6, "#3b2113");
    fillBox(ctx, bx + 1, by - 1 - lift, 20, 4, "#c9854c");
    fillBox(ctx, bx + 9, by + 1 - lift, 4, 2, "#ffd866");
  }

  function drawMailbox(ctx) {
    const mx = 10 * TILE - 2; // 158
    const my = 9 * TILE + 4;  // 148
    drawShadow(ctx, mx + 4, my + 12, 6, 3);
    fillBox(ctx, mx + 2, my - 2, 4, 14, "#4a2a18");
    fillBox(ctx, mx - 2, my - 10, 12, 9, "#2d3a52");
    fillBox(ctx, mx - 1, my - 9, 10, 7, "#6482b8");
    fillBox(ctx, mx + 8, my - 8, 2, 5, "#e84a3c");
  }

  function drawScarecrow(ctx, t) {
    const sx = 29 * TILE + 8; // 472 (clear east edge of open field & raised beds!)
    const sy = 12 * TILE + 12; // 204
    drawShadow(ctx, sx + 2, sy + 6, 8, 3);
    const sway = Math.round(Math.sin(t * 1.8) * 0.6);
    fillBox(ctx, sx - 1, sy - 16, 3, 22, "#4a2c1c");
    fillBox(ctx, sx - 10 + sway, sy - 14, 21, 3, "#4a2c1c");
    // Plaid shirt
    fillBox(ctx, sx - 5 + sway, sy - 16, 11, 10, "#4778b5");
    fillBox(ctx, sx - 3 + sway, sy - 14, 7, 2, "#8ec4f5");
    fillBox(ctx, sx - 7 + sway, sy - 13, 3, 3, "#ffe066");
    fillBox(ctx, sx + 5 + sway, sy - 13, 3, 3, "#ffe066");
    // Head + patched straw hat
    fillBox(ctx, sx - 3 + sway, sy - 22, 7, 6, "#e8c48e");
    fillBox(ctx, sx - 2 + sway, sy - 20, 1, 1, "#2b1c14");
    fillBox(ctx, sx + 2 + sway, sy - 20, 1, 1, "#2b1c14");
    fillBox(ctx, sx - 7 + sway, sy - 24, 15, 2, "#59381f");
    fillBox(ctx, sx - 4 + sway, sy - 29, 9, 5, "#c9964c");
    fillBox(ctx, sx - 4 + sway, sy - 25, 9, 1, "#b84336");
  }

  function drawBench(ctx) {
    const bx = 8 * TILE; // 128
    const by = 11 * TILE; // 176
    drawShadow(ctx, bx + 2, by + 4, 22, 5);
    fillBox(ctx, bx - 20, by - 14, 40, 5, "#3d2214");
    fillBox(ctx, bx - 19, by - 13, 38, 3, "#b57642");
    fillBox(ctx, bx - 20, by - 7, 40, 6, "#3d2214");
    fillBox(ctx, bx - 19, by - 6, 38, 4, "#cc8c54");
    fillBox(ctx, bx - 16, by - 1, 3, 6, "#381e12");
    fillBox(ctx, bx + 13, by - 1, 3, 6, "#381e12");
  }

  // One small texture for the farm only. Keep the original drawn animals below as a
  // fallback on a slow/offline connection. Draw at native pixel scale with a shared foot anchor.
  const FARM_ANIMAL_URL = new URL("media/sprites/archive-farm-animals.png", document.currentScript?.src || document.baseURI).href;
  let farmAnimalAtlas = null;
  function loadFarmAnimals() {
    if (farmAnimalAtlas) return;
    const im = new Image();
    farmAnimalAtlas = im;
    im.onerror = () => { if (farmAnimalAtlas === im) farmAnimalAtlas = null; };
    im.src = FARM_ANIMAL_URL;
  }
  // Archive frames include plum/black translucent ground ink (cat, cow, horse,
  // well, furniture, trees). Strip only that ink from cached native-size copies;
  // never edit the archive, opaque outlines or bright translucent glass.
  function stripGroundInk(layer, allGround=false){
    try{
      const {g,c}=layer,w=c.width,h=c.height,im=g.getImageData(0,0,w,h),v=im.data;
      for(let x=0;x<w;x++){
        let lowest=-1;
        for(let y=h-1;y>=0;y--)if(v[(y*w+x)*4+3]>=210){lowest=y;break;}
        for(let y=0;y<h;y++){const i=(y*w+x)*4,a=v[i+3];
          if(a>0&&a<195&&v[i]<74&&v[i+1]<49&&v[i+2]<76&&
             (allGround||y>lowest||y>=h*.72))v[i+3]=0;
        }
      }
      g.putImageData(im,0,0);return true;
    }catch{return false;} // A tainted file: URL keeps the archive's own shadow instead.
  }
  const animalBodies=new Map();
  function farmAnimal(ctx, row, phase, x, y, flip = false) {
    const im = farmAnimalAtlas;
    if (!im || !im.complete || im.naturalWidth !== 128 || im.naturalHeight !== 608) return false;
    const X = Math.round(x), Y = Math.round(y);
    const index=row*4+(phase&3);
    if(!animalBodies.has(index)){
      const layer=makeOffscreen(32,32);layer.g.drawImage(im,(phase&3)*32,row*32,32,32,0,0,32,32);
      layer.cleaned=stripGroundInk(layer,true);animalBodies.set(index,layer);
    }
    const body=animalBodies.get(index),large=[6,14,15,16,17,18].includes(row);
    if(body.cleaned||(!large&&row!==7))drawShadow(ctx,X,Y,large?12:row===7?7:[4,12,13].includes(row)?4:5,large?4:2);
    ctx.save();
    ctx.translate(X, Y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(body.c,-16,-32);
    ctx.restore();
    return true;
  }
  function farmPose(dir, side, front, back) {
    return dir === "down" ? front : dir === "up" ? back : side;
  }

  function drawCat(ctx, x, y, t) {
    if (farmAnimal(ctx, 7, Math.floor(t * 1.5), x, y)) return;
    drawShadow(ctx, x, y, 7, 3);
    const breath = Math.sin(t * 2.2) > 0.65 ? -1 : 0;
    const tail = Math.round(Math.sin(t * 2.8));
    // Curled orange tabby cat on cabin porch
    stampTo(ctx, x - 7, y - 6 + breath, [
      "..oo..oo..",
      ".oOooooOo.",
      ".oOOOOOOo.",
      "oOodOOdoOo",
      "oOOdOOdOOo",
      ".oooooooo.",
    ], { o: "#472010", O: "#f28f3b", d: "#ba531e" }, 1);
    fillBox(ctx, x + 4, y - 2 + tail, 3, 2, "#f28f3b");
  }

  function drawHen(ctx, x, y, variant, dir, frame, peck, t) {
    const brown = variant === "brown", side = brown ? 2 : 0;
    const row = peck ? side + 1 : farmPose(dir, side, brown ? 10 : 8, brown ? 11 : 9);
    if (farmAnimal(ctx, row, peck ? Math.floor(t * 2.5 + x) : frame, x, y, dir === "left")) return;
    drawShadow(ctx,x,y,6,2);
    const bob = frame === 1 ? -1 : 0;
    const flip = dir === "left";
    const body = variant === "brown"
      ? { o: "#4a2414", W: "#c97b42", S: "#99572b", r: "#e03e36", y: "#f5b83d" }
      : { o: "#3a322e", W: "#fff8eb", S: "#dfd2be", r: "#e03e36", y: "#f5b83d" };
    const rows = peck ? [
      "...oo...",
      "..oWWo..",
      ".oWWWSr.",
      "oWWWSSyo",
      ".oSSSo..",
      "..y..y..",
    ] : [
      "....rr..",
      "...oWWo.",
      "...oWWyo",
      ".ooWWWSo",
      "oWWWWSSo",
      ".oSSSSo.",
      "..y..y..",
    ];
    stampTo(ctx, x - 8, y - 13 + bob, rows, body, 2, flip);
  }

  function drawChick(ctx, x, y, dir, frame) {
    if (farmAnimal(ctx, farmPose(dir, 4, 12, 13), frame, x, y, dir === "left")) return;
    drawShadow(ctx,x,y,4,2);
    const bob = frame === 1 ? -1 : 0;
    stampTo(ctx, x - 4, y - 8 + bob, [
      ".ooo.",
      "oYYYo",
      "oYeYo",
      ".oYo.",
      ".o.o.",
    ], { o: "#6e4719", Y: "#ffe052", e: "#2b1b12" }, 2, dir === "left");
  }

  function drawCow(ctx, x, y, dir, t, frame) {
    if (farmAnimal(ctx, farmPose(dir, 6, 14, 15), frame, x, y, dir === "left")) return;
    drawShadow(ctx,x,y,14,5);
    const chew = Math.sin(t * 3.1) > 0.7 ? 1 : 0;
    const flip = dir === "left";
    const rows = [
      "......oooo..",
      "..oooowWWwo.",
      ".oWWWWwWdewo",
      "oWbbWWWwWWwo",
      "oWbWWWWwpppo",
      "oWWWWWWwpppo",
      ".oWWbWWwooo.",
      ".oW..Wo.o...",
      ".oo..oo.....",
    ];
    stampTo(ctx, x - 12, y - 17 + chew, rows, {
      o: "#38241d", W: "#fff8f0", w: "#e8ded2", b: "#7a4a33", d: "#241714", p: "#f0a8b8",
    }, 2, flip);
  }

  function drawHorse(ctx, x, y, dir, frame, riding, t) {
    const flip = dir === "left";
    const bob = riding && (frame === 1 || frame === 3) ? -1 : 0;
    // The yard renderer composites exactly one canonical rider at the saddle.
    if(farmAnimal(ctx,farmPose(dir,18,16,17),frame,x,y,flip))return;
    drawShadow(ctx,x,y,14,5);
    const step = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const rows = [
      "........oo..",
      ".......oMMo.",
      "......oMHHHo",
      ".oooooMHHeHo",
      "oMHHHHHMMMMo",
      "oHHHHssssHMo",
      "oHHHHHHHHHMo",
      ".oHHooooHHo.",
      "..oH....Ho..",
      "..oo....oo..",
    ];
    stampTo(ctx, x - 14, y - 20 + bob, rows, {
      o: "#301b12", H: "#9c5933", M: "#472515", e: "#1f1410", s: "#d94f3d",
    }, 2, flip);
    if (step) {
      fillBox(ctx, x - 6 + step * 2, y - 2, 3, 3, "#301b12");
      fillBox(ctx, x + 5 - step * 2, y - 2, 3, 3, "#301b12");
    }
  }

  function drawDuck(ctx, x, y, t, dir) {
    const bob = Math.round(Math.sin(t * 3 + x * 0.1) * 0.8);
    // Gentle ripple ring
    ctx.fillStyle = "rgba(218, 248, 255, 0.55)";
    ctx.fillRect(Math.round(x - 7), Math.round(y + 1), 14, 1);
    if (farmAnimal(ctx, 5, Math.floor(t * 2.2 + x * 0.02), x, y + bob, dir < 0)) return;
    drawShadow(ctx,x,y,5,2);
    stampTo(ctx, x - 5, y - 6 + bob, [
      "...gg...",
      "..gGGy..",
      ".oWWWo..",
      "oWWWWWo.",
      ".ooooo..",
    ], { o: "#2c3d47", W: "#f7f3e6", g: "#2f784a", G: "#4cb06b", y: "#f5b83d" }, 1, dir < 0);
  }

  /* ==================== MAIN FULL-VIEWPORT FARM SESSION ==================== */
  const FARM_SCRIPT = new URL(document.currentScript?.src || document.baseURI);
  const FARM_BASE = new URL(".", FARM_SCRIPT);
  const FARM_BUILD = FARM_SCRIPT.searchParams.get("v");
  function farmModuleURL(file) { const u = new URL(file,FARM_BASE); if(FARM_BUILD) u.searchParams.set("v",FARM_BUILD); return u.href; }
  const farmModules = new Map();
  function farmModule(file) {
    if (!farmModules.has(file)) {
      const job = new Promise((ok, no) => {
        const s = document.createElement("script"); s.src = farmModuleURL(file);
        s.onload = ok; s.onerror = () => {s.remove(); no(Error("farm module unavailable"));};
        document.head.append(s);
      }).catch(e => {farmModules.delete(file); throw e;});
      farmModules.set(file, job);
    }
    return farmModules.get(file);
  }
  // Simulation data is independent of the UI; the legacy save and its plot coordinates remain valid.
  const FARM_CROPS = {
    carrot:     {price:5, sellPrice:20, days:3, regrow:0},
    strawberry: {price:16,sellPrice:30, days:8, regrow:4},
    sunflower:  {price:12,sellPrice:38, days:8, regrow:0},
    pumpkin:    {price:20,sellPrice:65, days:13,regrow:0},
    blueberry:  {price:14,sellPrice:28, days:7, regrow:3},
    melon:      {price:18,sellPrice:50, days:9, regrow:0}
  };
  // Story time is independent of the farm calendar: an old day-96 farm still gets its first sunrise.
  // Chores leave memories, never lock the next morning. Free play keeps the same farm and inventory.
  const DACHA_DAYS=[
    {title:"Первый рассвет",morning:"Чайник уже на плите. Посадим что-нибудь у крыльца?",note:"Даша открыла ставни. На дорожке ещё лежала длинная тень от калитки, а в доме ждали две кружки. Миша поставил у двери пакет семян: «Вот здесь будет наша первая грядка». В ящике у крыльца лежат продукты для омлета.",goals:[["firstPlot","Посадить первую грядку"],["supper","Приготовить ужин в домике"]]},
    {title:"Письмо в почтовом ящике",morning:"У калитки виден уголок открытки из Йошкар-Олы.",note:"В ангаре звякнул пустой бидон. Даша вынесла его во двор, а Миша пошёл проверять гнездо: интересно, кто сегодня первым принесёт что-нибудь к завтраку?",goals:[["postcard","Прочитать открытку"],["breakfast","Собрать яйцо или молоко"],["barn","Заглянуть в ангар"]]},
    {title:"Утро у пруда",morning:"Возьми удочку. К обеду будет уха, а потом посидим у воды.",note:"Над прудом тянется пар. «Вон там круги, видишь?» Миша придержал удочку, пока Даша распутывала леску. Если будет улов, к ухе понадобится ещё одна морковка.",goals:[["catch","Поймать рыбу к ухе"],["pondBench","Вдвоём передохнуть на лавочке"]]},
    {title:"Дождливый день",morning:"Дождь уже полил грядки. Самое время растопить камин.",note:"Капли застучали по ведру под желобом. Лейку оставили на крыльце. В домике можно зажечь камин и испечь морковный пирог: две морковки и кувшин молока.",goals:[["pie","Испечь морковный пирог"],["hearth","Согреться у зажжённого камина"]]},
    {title:"Большой урожай",morning:"Загляни под листья: спелые плоды чуть поблёскивают.",note:"Утром у грядок появились две корзинки. Красивую ягодку оставили для чая, остальное можно отправить в ящике. «На что копим: на большую лейку или на сапоги, в которых легко ходить до самого пруда?»",goals:[["harvest","Собрать спелый урожай"],["sale","Продать его в ящике отправки"],["upgrade","Приобрести лейку или сапоги"]]},
    {title:"Внуки пишут",morning:"В почтовом ящике новое письмо. На конверте нарисованы две чашки.",note:"На кухонном столе расстелили чистую салфетку. Сегодня хочется приготовить что-нибудь не на продажу. Отложи порцию и подойди к любимому человеку, во дворе или у стола в домике.",goals:[["letterHome","Прочитать письмо внуков"],["treat","Угостить партнёра домашним блюдом"]]},
    {title:"Праздник урожая",morning:"Сегодня накроем стол во дворе. Ленты для праздника лежат в ящике.",note:"Даша вынесла скатерть, Миша нашёл моток лент. Для праздничного стола подойдёт спелая клубника, черника, дыня или тыква. Можно украсить двор у почтового ящика или приготовить свой любимый ужин.",goals:[["rare","Собрать редкую ягоду, дыню или тыкву"],["feast","Украсить двор или приготовить праздничный ужин"]]},
    {title:"60 лет вместе · Золотой закат",morning:"Оставим корзинки на крыльце. На лавочке есть место для двоих.",note:"Солнце коснулось воды. Ни грядки, ни почта уже не требовали внимания. Оставалось только сесть рядом. После заката дача остаётся вашей: у каждого нового дня свой урожай.",goals:[["sunset","Встретить закат вместе"]]}
  ];
  const DACHA_MAIL=[
    {id:"yoshkar",day:2,title:"Открытка из Йошкар-Олы",from:"Из города",text:"У нас сегодня пахнет мокрым камнем после дождя. А у вас, наверное, травой? Напишите, кто уже освоился в курятнике. Если заглянете в ангар, погладьте от нас корову. Обнимаем!",goal:"postcard"},
    {id:"grandchildren",day:6,title:"Две чашки на конверте",from:"Ваши внуки",text:"Мы спорили, что вкуснее: бабушкин пирог или дедушкина уха. Потом поняли: вы всегда оставляете лучший кусочек друг другу. Сегодня тоже оставьте. А рецепт напишите нам на обороте!",goal:"letterHome"}
  ];
  const SUNSET_LINES=[
    ["Миша","Помнишь, в первое утро мы никак не могли выбрать место для грядки? Я боялся, что ей не хватит солнца."],
    ["Даша","А я выбирала место поближе к лавочке. Чтобы видеть тебя, пока ты возишься в земле."],
    ["Миша","Шестьдесят лет рядом, а я только сейчас догадался. Спасибо тебе за все эти утра."],
    ["Даша","И тебе. Давай завтра никуда не спешить. Я поставлю чайник, а ты откроешь калитку."]
  ];
  const RIPE=4, STAGE_SECONDS={carrot:50,strawberry:58,sunflower:55,pumpkin:65,blueberry:56,melon:62};
  const SHOP = {seeds:Object.entries(FARM_CROPS).map(([id,c])=>({id,name:CROPS[id].name,price:c.price,sellPrice:c.sellPrice,
    stageSeconds:STAGE_SECONDS[id],desc:"После полива: стадия за "+STAGE_SECONDS[id]+" с игры, за ночь +2 стадии."})),
    upgrades:[{id:"watering_can_plus",name:"Большая лейка",price:80},{id:"lucky_boots",name:"Удобные сапоги",price:65},{id:"extra_hen",name:"Ещё одна курица",price:95}]};
  const RECIPES = [
    {id:"carrot_pie",name:"Морковный пирог",ingredients:{carrot:2,milk:1}},
    {id:"strawberry_jam",name:"Клубничный джем",ingredients:{strawberry:2}},
    {id:"herb_omelet",name:"Омлет с травами",ingredients:{egg:1,carrot:1}},
    {id:"pumpkin_soup",name:"Тыквенный суп",ingredients:{pumpkin:1,milk:1}},
    {id:"fish_soup",name:"Уха из пруда",ingredients:{fish:1,carrot:1}}
  ];
  const FISH = {carp:{name:"Карп",price:21},perch:{name:"Окунь",price:16},goldfish:{name:"Золотая рыбка",price:45},trout:{name:"Форель",price:32}};
  const TOOLS = ["hoe","seed","water","hand","rod","pickaxe","axe","scythe"];
  const TOOL_NAMES = ["Мотыга","Семена","Лейка","Руки","Удочка","Кирка","Топор","Коса"];
  const coarsePrimary=window.matchMedia?.("(pointer: coarse)");
  const compactTouch=window.matchMedia?.("(max-width: 960px), (max-height: 520px)");
  const touchFarm=()=>{
    if(/[?&]touch=1\b/.test(location.search))return true;
    if(/[?&]touch=0\b/.test(location.search))return false;
    if(coarsePrimary?.matches)return true;
    return navigator.maxTouchPoints>0 && Boolean(compactTouch?.matches);
  };
  const WALKS = [0,1,0,3], PROGRESS=["walked","hoed","planted","watered","animalOrFish","enteredHouse","slept"];
  const known=(obj,key)=>typeof key==="string"&&Object.hasOwn(obj,key);
  const count=(val,def=0)=>Number.isSafeInteger(val)&&val>=0?Math.min(val,99999999):def;
  const counts=(ids,src={},defaults={})=>Object.fromEntries(ids.map(k=>[k,count(src?.[k],defaults[k]||0)]));
  const dist2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function face(dx,dy,previous="down") {
    if(Math.hypot(dx,dy)<.01)return previous;
    return ["right","down_right","down","down_left","left","up_left","up","up_right"][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
  }
  function growTo(p,progress){
    p.growth=clamp(Number.isFinite(progress)?progress:0,0,RIPE);
    p.stage=Math.min(RIPE,Math.floor(p.growth+1e-8));
    // Keep an old-style age for tools displaying the archive's crop metadata.
    p.age=Math.floor(p.growth*(FARM_CROPS[p.crop]?.days||1)/RIPE+1e-8);
  }
  function deliverMail(g){
    for(const l of DACHA_MAIL)if(l.day<=g.storyDay&&!g.letters.some(m=>m.id===l.id))g.letters.push({id:l.id,day:l.day,read:false});
  }
  function readFarm(storage) {
    let v={};try{v=JSON.parse(storage.getItem(GARDEN_KEY))||{};}catch{}
    const ids=Object.keys(FARM_CROPS), validCrop=k=>known(FARM_CROPS,k);
    const g={day:Math.max(1,count(v.day,1)),dayClock:clamp(Number(v.dayClock)||0,0,240),coins:count(v.coins),harvest:count(v.harvest),shipped:count(v.shipped),
      beds:Array.from({length:8},(_,i)=>clamp(count(v.beds?.[i]),0,5)),bedCrops:Array.from({length:8},(_,i)=>validCrop(v.bedCrops?.[i])?v.bedCrops[i]:"carrot"),
      bedPlots:[],bedCells:{},plots:{},nativePlots:{},cleared:[...new Set((Array.isArray(v.cleared)?v.cleared:[]).filter(i=>Number.isSafeInteger(i)&&i>=0&&i<5200))],
      produce:counts(ids,v.produce),basket:0,seeds:counts(ids,v.seeds,{carrot:6,strawberry:2,sunflower:2,pumpkin:1,blueberry:1,melon:1}),
      resources:{...counts(["eggs","milk","wood","stone"],v.resources),fish:counts(Object.keys(FISH),v.resources?.fish)},
      dishes:counts(RECIPES.map(r=>r.id),v.dishes),upgrades:Object.fromEntries(SHOP.upgrades.map(u=>[u.id,v.upgrades?.[u.id]===true])),
      partnerLocation:v.partnerLocation==="house"?"house":"yard",
      tutorialCounts:counts(PROGRESS,v.tutorialCounts),
      water:count(v.water,MAX_WATER),hero:v.hero==="misha"?"misha":"dasha",weather:v.weather==="rain"?"rain":"sunny",
      tomorrowWeather:v.tomorrowWeather==="rain"?"rain":v.tomorrowWeather==="sunny"?"sunny":(count(v.day,1)%3===1?"rain":"sunny"),
      tutorialProgress:Object.fromEntries(PROGRESS.map(k=>[k,v.tutorialProgress?.[k]===true])),daily:{},debris:{},giftCount:count(v.giftCount),
      boost:clamp(Number(v.boost)||0,0,90),selectedSeed:validCrop(v.selectedSeed)?v.selectedSeed:"carrot",tool:TOOLS.includes(v.tool)?v.tool:"hand"};
    g.storyDay=clamp(count(v.storyDay,1),1,DACHA_DAYS.length);
    g.freePlay=g.storyDay===DACHA_DAYS.length&&v.freePlay===true;
    g.announcedStoryDay=clamp(count(v.announcedStoryDay),0,g.storyDay);
    g.letters=[];deliverMail(g);
    for(const l of g.letters)l.read=Array.isArray(v.letters)&&v.letters.some(q=>q?.id===l.id&&q.read===true);
    g.milestones=Object.fromEntries(DACHA_DAYS.flatMap(d=>d.goals).map(([id])=>[id,v.milestones?.[id]===true]));
    g.welcomeParcel=v.welcomeParcel===true;g.decorated=v.decorated===true;
    // A farm already played before the postcard existed should resume directly.
    g.introSeen=v.introSeen===true || (v.introSeen==null && (g.day>1 || g.announcedStoryDay>0 || PROGRESS.some(k=>g.tutorialProgress[k])));
    g.growthVersion=2;
    // Storage health describes this session, not yesterday's browser quota.
    Object.defineProperty(g,"saveError",{value:false,writable:true});
    if(g.storyDay===4)g.weather="rain";
    if(g.storyDay===3)g.tomorrowWeather="rain";
    g.water=Math.min(g.water,g.upgrades.watering_can_plus?24:MAX_WATER);
    const total=Object.values(g.produce).reduce((a,b)=>a+b,0);
    // The old basket had no crop IDs. Preserve its count and original sale price, without inventing ingredients.
    g.legacyProduce=count(v.legacyProduce,Math.max(0,count(v.basket,v.shipped!=null?Math.max(0,g.harvest-g.shipped):0)-total));
    g.basket=total+g.legacyProduce;
    const plot=o=>{
      if(!o || !(o.crop===null||validCrop(o.crop)))return null;
      const n=FARM_CROPS[o.crop]?.days||1;
      const p={crop:o.crop,watered:!!o.watered||g.weather==="rain"};
      // Legacy stage 3 meant harvestable. Some older releases stored only age/days or beds[].
      const oldStage=clamp(count(o.stage),0,RIPE),oldAge=count(o.age,count(o.days));
      const legacy=Math.max(oldStage>=3?RIPE:oldStage,clamp(oldAge/n,0,1)*RIPE);
      growTo(p,o.crop?(v.growthVersion===2?(Number.isFinite(o.growth)?o.growth:oldStage):legacy):0);
      return p;
    };
    for(const z of ["plots","nativePlots"]) for(const [k,p] of Object.entries(v[z]||{})){
      if(!/^\d{1,2},\d{1,2}$/.test(k))continue;
      const [x,y]=k.split(",").map(Number);
      if(z==="plots"?(x<19||x>28||y<13||y>18):(x>79||y>64))continue;
      const q=plot(p);if(q)g[z][k]=q;
    }
    for(let i=0;i<8;i++){
      const n=g.beds[i],c=g.bedCrops[i],p=plot(v.bedPlots?.[i]);
      g.bedPlots[i]=p||(n?{crop:c,watered:n===2||n===4||g.weather==="rain"}:null);
      if(!p&&g.bedPlots[i])growTo(g.bedPlots[i],n===5?RIPE:n>=3?2:0);
      const q=g.bedPlots[i];if(q?.crop)g.bedCrops[i]=q.crop;
      g.beds[i]=!q?.crop?0:q.stage===RIPE?5:q.stage>=1?(q.watered?4:3):(q.watered?2:1);
    }
    // Older versions represented a whole 2x2 bed with one harvestable crop.
    // Its upper-left cell remains that exact saved object, not four copies of the reward.
    for(const [k,vv] of Object.entries(v.bedCells||{})){
      if(!/^[0-7]:[1-3]$/.test(k))continue;const p=plot(vv);if(p)g.bedCells[k]=p;
    }
    for(const [k,vv] of Object.entries(v.daily||{}))if(/^(pet:(hen[0-5]|chick[0-2]|cow|cat)|egg|milk)$/.test(k)&&vv===g.day)g.daily[k]=vv;
    for(const [k,vv] of Object.entries(v.debris||{}))if(/^\d{1,2},\d{1,2}$/.test(k)&&["weed","twig","stone"].includes(vv))g.debris[k]=vv;
    return g;
  }
  function farmLandmarks(L){
    const {data,points:p,field}=L,w=data.width,h=data.height,seen=new Uint8Array(w*h),waters=[];
    // Find actual connected water shapes, not guessed constants (the fallback yard has one pond).
    for(let i=0;i<seen.length;i++){
      if(seen[i]||!L.bit("water",i%w,Math.floor(i/w)))continue;
      const cells=[i];seen[i]=1;let sx=0,sy=0;
      for(let j=0;j<cells.length;j++){
        const a=cells[j],x=a%w,y=Math.floor(a/w);sx+=x;sy+=y;
        for(const [xx,yy] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
          const n=yy*w+xx;if(xx>=0&&xx<w&&yy>=0&&yy<h&&!seen[n]&&L.bit("water",xx,yy)){seen[n]=1;cells.push(n);}
        }
      }
      if(cells.length<4)continue;
      const cx=sx/cells.length,cy=sy/cells.length,dist=n=>(n%w-cx)**2+(Math.floor(n/w)-cy)**2;
      const center=cells.reduce((best,n)=>dist(n)<dist(best)?n:best);
      waters.push(L.mid(center%w,Math.floor(center/w)));
    }
    waters.sort((a,b)=>dist2(a,p.pond)-dist2(b,p.pond));
    if(!waters.length)waters.push({...p.pond});
    const marks={house:{...p.door},barn:{...p.barnDoor},coop:{...p.coop},well:{...p.well},
      field:L.beds.length?{x:L.beds.reduce((sum,b)=>sum+b.x+b.w/2,0)/L.beds.length,
        y:L.beds.reduce((sum,b)=>sum+b.y+b.h/2,0)/L.beds.length}:L.mid(field.tx+4,field.ty+2),pond:waters[0],bench:{...p.bench},mailbox:{...p.mailbox},bin:{...p.bin}};
    // The map and world share the water mask, walk surfaces, beds and buildings.
    const terrain=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
      const q=L.mid(x,y);
      return L.bit("water",x,y)?"w":L.bit("blocked",x,y)?"t":({wood:"p",stone:"p",dirt:"d",grass:"g"})[L.surfaceAt(q.x,q.y)]||"g";
    }).join(""));
    const fixtures=L.fixtures.filter(f=>["house","coop","barn","well","stable","greenhouse:ruined"].includes(f.key))
      .map(f=>({key:f.key,x:f.left,y:f.top,w:f.right-f.left,h:f.bottom-f.top}));
    // These are actual walkable connections from the porch, never a line through a wall or pond.
    const trails=[p.barnExit,p.coop,p.well,p.bench,p.pond,marks.field].map(q=>
      (L.path(p.houseExit.x,p.houseExit.y,q.x,q.y)||[]).map(point=>[point.x/TILE,point.y/TILE]));
    const beds=L.beds.map(b=>({x:b.x/TILE,y:b.y/TILE,w:b.w/TILE,h:b.h/TILE}));
    if(waters.length>1)marks.southPond=waters.slice(1).reduce((a,b)=>a.y>b.y?a:b);
    return {w:w*TILE,h:h*TILE,widthTiles:w,heightTiles:h,tileSize:TILE,units:"px",terrain,fixtures,beds,trails,...marks,ponds:waters,landmarks:marks};
  }
  let activeDacha = null;
  function openDacha(opts={}) {
    if(activeDacha) return activeDacha;
    window.__mdDachaOpen = true;
    window.__mdStopFinale?.();
    loadFarmAnimals();
    const s=createDialog("Через 60 лет · Наша дача",result=>{
      activeDacha=null;window.__mdDachaOpen=false;
      try{opts.onClose?.(result);}finally{window.__mdResumeFinale?.();}
    },true);
    s.status.textContent="Открываем ворота…";s.root.dataset.layout="loading";
    let settled=false,timer;
    const enter=pack=>{
      if(settled||!s.root.open)return;
      if(!window.FarmLayout){s.status.textContent="Карта не загрузилась";s.button("Попробовать снова",()=>{s.close(false);openDacha(opts);});return;}
      settled=true;clearTimeout(timer);startGarden(opts,s,pack);
    };
    const core=farmModule("farm-layout.js").then(()=>Promise.all([window.FarmLayout.load(),
      farmModule("media/farm-reference-objects.js").then(()=>window.FarmReferenceObjects.load())])).then(([p,ok])=>ok?p:null).catch(()=>null);
    const modules=Promise.all([farmModule("farm-hud-tutorial.js").catch(()=>null),farmModule("farm-interior.js").catch(()=>null),
      window.PixelSprites?null:farmModule("sprites.js").catch(()=>null)]);
    timer=setTimeout(()=>{if(window.FarmLayout)enter(null);},8000);
    Promise.all([core,modules]).then(([pack])=>enter(pack));
    s.setBeforeClose(()=>clearTimeout(timer));
    return activeDacha={close:()=>s.close(false)};
  }
  function startGarden(opts,s,pack) {
    const {root,ctx,canvas,head,main,foot,wakeBtn,status,waterFill,button,close}=s;
    let storage=opts.storage;try{storage=storage||window.localStorage;}catch{/* Page privacy may deny the getter itself. */}
    const g=readFarm(storage),L=pack?window.FarmLayout.geometry(pack):window.FarmLayout.classic();
    // A live, non-serialized view: a morning wake-up can change this while the room is open.
    Object.defineProperty(g,"partnerInHouse",{get:()=>g.partnerLocation==="house"});
    const {data,points:P,beds:B,field:F,mid}=L, width=data.width*TILE,height=data.height*TILE,art=pack?window.FarmReferenceObjects:null;
    const base=pack?pack.back:bakeDachaGround(), motion=matchMedia("(prefers-reduced-motion: reduce)");
    const grid=p=>[Math.floor(p.x/TILE),Math.floor(p.y/TILE)], safe=(p,accept=()=>true)=>L.nearest(...grid(p),(x,y)=>L.walkable(x,y)&&accept(mid(x,y)),40);
    L.seedResources(new Set(g.cleared));
    const mapBase=farmLandmarks(L);
    const at=(p,dx=0,dy=0)=>({x:p.x+dx,y:p.y+dy}), home=p=>safe(p)||safe(P.spawn);
    const actor=(point,id)=>({...home(point),id,dir:"down",stride:0,frame:0,route:[],moving:false});
    const pl=actor(P.spawn,g.hero),npc=actor(at(P.spawn,-38,15),g.hero==="misha"?"dasha":"misha");
    Object.assign(npc,{pause:2.2,station:0,heart:5,say:0});
    const animals=[],horse=actor(P.horse,"horse"),ducks=P.ducks.map((p,i)=>({...p,dir:i?1:-1}));
    const addAnimal=(kind,id,i)=>{
      const h=kind==="cow"?P.cow:kind==="cat"?P.cat:P.hens,p=kind==="cat"||kind==="cow"?h:at(h,((i%3)-1)*13,Math.floor(i/3)*13);
      const a=actor(p,id);
      // Snapping nearby chicks to a cell centre used to stack several selectable sprites.
      const spot=safe(p,q=>animals.every(other=>dist2(q,other)>12));
      if(spot)Object.assign(a,spot);
      animals.push({...a,kind,home:h,variant:i%2?"brown":"white",wait:1+i*.36,peck:false});
    };
    for(let i=0;i<4;i++)addAnimal("hen","hen"+i,i);
    for(let i=0;i<3;i++)addAnimal("chick","chick"+i,4+i);
    addAnimal("cow","cow",0);addAnimal("cat","cat",0);
    if(g.upgrades.extra_hen)addAnimal("hen","hen4",6);
    let HUD=window.FarmHUD||null,inside=false,seated=false,mounted=false,asleep=0,t=0,last=0,raf=0,nextHud=0,closed=false;
    let room=null,doorTransit=null,doorLatch=null,afterExit=null,npcReturning=false,stepDistance=0;
    let benchInvite=null,benchTogether=false;
    let camX=0,camY=0,vw=1,vh=1,joy=false,arrival=null,pointer=null,actionHeld=false,holdPulse=0,fish=null,feedback=null,work=null;
    const keys=new Set(),vec={x:0,y:0}, particles=[],listeners=[], actionCues=[];
    const initial=g.tool;if(opts.initialTool)g.tool=TOOLS.includes(opts.initialTool)?opts.initialTool:opts.initialTool==="can"?"water":initial;
    joy=true;try{joy=storage.getItem("md2026_farm_joystick")!=="0";}catch{}
    const observe=(node,key,fn,opts)=>{node.addEventListener(key,fn,opts);listeners.push(()=>node.removeEventListener(key,fn,opts));};
    const play=(key,vol,who)=>window.__mdPlaySfx?.(key,vol,who);
    const playStep=surface=>window.__mdPlayStep?.(surface);
    // Tie impacts/rewards to their animation phase, not another immediate play()
    // in the same gesture (mobile media players can otherwise swallow the first sound).
    function cueAfter(seconds,key,volume){actionCues.push({at:t+seconds,key,volume});}
    function tickCues(){for(let i=actionCues.length-1;i>=0;i--)if(actionCues[i].at<=t){
      const c=actionCues.splice(i,1)[0];if(t-c.at<.24)play(c.key,c.volume);
    }}
    function save(){try{storage.setItem(GARDEN_KEY,JSON.stringify(g));g.saveError=false;}catch{g.saveError=true;}nextHud=0;}
    function storyStep(id){
      if(g.freePlay||g.milestones[id]||!DACHA_DAYS[g.storyDay-1].goals.some(([key])=>key===id))return false;
      g.milestones[id]=true;nextHud=0;return true;
    }
    function mark(key){g.tutorialCounts[key]=Math.min(99999999,(g.tutorialCounts[key]||0)+1);g.tutorialProgress[key]=true;save();}
    function toast(msg){if(!msg)return;if(HUD?.showToast)HUD.showToast(msg);else{feedback={msg,until:t+2.7};status.textContent=msg;}}
    const ok=message=>({ok:true,message}), no=message=>({ok:false,message});
    const maxWater=()=>g.upgrades.watering_can_plus?24:MAX_WATER;
    const timeOfDay=()=>seated?"evening":g.dayClock<80?"morning":g.dayClock<165?"day":"evening";
    const partnerName=()=>npc.id==="misha"?"Миша":"Даша";
    function burst(p,color,heart=false,n=5){for(let i=0;i<n;i++)particles.push({x:p.x+Math.random()*5-2,y:p.y-9,dx:(Math.random()-.5)*17,dy:-12-Math.random()*16,life:.85,color,heart});}
    function stop(){pl.route=[];arrival=null;}
    function resetInput(){keys.clear();vec.x=vec.y=extJoy.x=extJoy.y=0;actionHeld=false;holdPulse=0;pointer=null;stop();}
    const maxQty=(q)=>Number.isSafeInteger(q)&&q>=1&&q<=99;
    function buySeed(id,qty=1){
      if(!known(FARM_CROPS,id)||!maxQty(qty))return no("Такой покупки нет");
      const price=FARM_CROPS[id].price*qty;if(g.coins<price)return no("Не хватает монет");
      g.coins-=price;g.seeds[id]+=qty;save();return ok(CROPS[id].name+": семян куплено "+qty);
    }
    function buyUpgrade(id){
      const u=SHOP.upgrades.find(v=>v.id===id);
      if(!u)return no("Такого улучшения нет");if(g.upgrades[id])return no("Уже куплено");
      if(g.coins<u.price)return no("Не хватает монет");
      g.coins-=u.price;g.upgrades[id]=true;if(id==="extra_hen")addAnimal("hen","hen4",6);
      if(id==="watering_can_plus")g.water=maxWater();if(id!=="extra_hen")storyStep("upgrade");save();return ok(u.name+": готово");
    }
    function fishAmount(){return Object.values(g.resources.fish).reduce((a,b)=>a+b,0);}
    const amount=id=>id==="fish"?fishAmount():id==="egg"?g.resources.eggs:id==="milk"?g.resources.milk:g.produce[id]||0;
    function use(id,n){
      if(id==="fish"){for(const k of Object.keys(FISH).sort((a,b)=>FISH[a].price-FISH[b].price)){const take=Math.min(n,g.resources.fish[k]);n-=take;g.resources.fish[k]-=take;if(!n)break;}}
      else if(id==="egg")g.resources.eggs-=n;else if(id==="milk")g.resources.milk-=n;else {g.produce[id]-=n;g.basket-=n;}
    }
    function cookRecipe(id){const r=RECIPES.find(v=>v.id===id);if(!r)return no("Рецепт не найден");
      if(Object.entries(r.ingredients).some(([k,n])=>amount(k)<n))return no("Не хватает ингредиентов");
      for(const [k,n] of Object.entries(r.ingredients))use(k,n);g.dishes[id]++;storyStep("supper");storyStep("feast");if(id==="carrot_pie")storyStep("pie");save();return ok("Готово: "+r.name);
    }
    function eatDish(id){const r=RECIPES.find(v=>v.id===id);if(!r||!g.dishes[id])return no("Этого блюда пока нет");
      g.dishes[id]--;g.boost=90;save();return ok(r.name+" придаёт сил: 90 секунд быстрой ходьбы");
    }
    function gift(id){
      const r=RECIPES.find(v=>v.id===id);
      if(r&&g.dishes[id]>0){g.dishes[id]--;storyStep("treat");}
      else if(known(FARM_CROPS,id)&&g.produce[id]>0){g.produce[id]--;g.basket--;}
      else return no("Угощения в корзинке нет");
      g.giftCount++;play("action_hearts",.15);burst(npc,"#ec6a87",true);save();return ok(partnerName()+": «Как вкусно! Спасибо, что оставил"+(g.hero==="dasha"?"а":"")+" мне кусочек».");
    }
    function talk(){
      play("type_click",undefined,npc.id);
      const dish=RECIPES.find(r=>g.dishes[r.id]>0);
      if(dish){toast(gift(dish.id).message);return;}
      const lines=["Посидим вечером на лавочке?","У колодца прохладно, даже в полдень.","Я придержу корзинку. Что сегодня сажаем?","На крыльце тебя ждёт чашка чая."];
      const turn=npc.say++,line=!g.freePlay&&turn%2===0?DACHA_DAYS[g.storyDay-1].morning:lines[turn%lines.length];toast(partnerName()+": «"+line+"»");npc.route=[];npc.pause=3;npc.dir=face(pl.x-npc.x,pl.y-npc.y);burst(npc,"#ec6a87",true,2);
    }
    // Index tilled plots once; walking the full 80x65 farm must not parse every saved tile each frame.
    const plotChunks=new Map(),chunkKey=(tx,ty)=>Math.floor(tx/8)+","+Math.floor(ty/8);
    function trackPlot(tx,ty,p){
      (mapBase.tilled||(mapBase.tilled=[])).push([tx,ty]);
      const k=chunkKey(tx,ty);if(!plotChunks.has(k))plotChunks.set(k,[]);
      plotChunks.get(k).push({x:tx*TILE,y:ty*TILE,p});
    }
    function untrackPlot(tx,ty){
      const k=chunkKey(tx,ty),list=plotChunks.get(k);
      if(list){const i=list.findIndex(c=>c.x===tx*TILE&&c.y===ty*TILE);if(i>=0)list.splice(i,1);}
      if(mapBase.tilled){const j=mapBase.tilled.findIndex(([x,y])=>x===tx&&y===ty);if(j>=0)mapBase.tilled.splice(j,1);}
    }
    for(const [zone,native] of [[g.plots,false],[g.nativePlots,true]])for(const [k,p] of Object.entries(zone)){
      const [x,y]=k.split(",").map(Number);trackPlot(native?x:x+F.tx-19,native?y:y+F.ty-13,p);
    }
    function plotAt(tx,ty){
      const x=tx-F.tx+19,y=ty-F.ty+13,old=x>=19&&x<=28&&y>=13&&y<=18;
      const zone=old?g.plots:g.nativePlots,key=old?x+","+y:tx+","+ty;return {zone,key,p:zone[key],old};
    }
    const bedAt=(x,y)=>B.findIndex(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
    const openSoil=(tx,ty)=>L.bit("diggable",tx,ty)&&L.walkable(tx,ty)&&bedAt((tx+.5)*TILE,(ty+.5)*TILE)<0&&!L.flora.has(ty*data.width+tx);
    const newPlot=()=>({age:0,stage:0,growth:0,crop:null,watered:g.weather==="rain"});
    function bedCell(i,aim){
      const b=B[i],col=clamp(Math.floor((aim.x-b.x)/TILE),0,1),row=clamp(Math.floor((aim.y-b.y)/TILE),0,1),n=row*2+col;
      const zone=n?g.bedCells:g.bedPlots,key=n?i+":"+n:i;
      return {p:zone[key],zone,key,pos:{x:b.x+col*TILE+Math.min(TILE,b.w-col*TILE)/2,
        y:b.y+row*TILE+Math.min(TILE,b.h-row*TILE)/2}};
    }
    function syncBed(i){
      const p=g.bedPlots[i];if(!p?.crop){g.beds[i]=0;return;}
      g.bedCrops[i]=p.crop;
      g.beds[i]=p.stage===RIPE?5:p.stage>=1?(p.watered?4:3):(p.watered?2:1);
    }
    function debrisAt(tx,ty){const {old,key}=plotAt(tx,ty);return old?g.debris[key]:null;}
    function scatterDebris(){
      if(Object.keys(g.debris).length>=11)return;
      const free=[];
      for(let y=F.ty;y<F.ty+6;y++)for(let x=F.tx;x<F.tx+10;x++){
        const {key,p}=plotAt(x,y);
        if(openSoil(x,y)&&!p&&!g.debris[key]&&dist2(mid(x,y),mid(F.tx,F.ty))>21)free.push(key);
      }
      for(let n=0;n<2&&free.length&&Object.keys(g.debris).length<11;n++){
        const [k]=free.splice(Math.floor(Math.random()*free.length),1);
        g.debris[k]=["weed","twig","stone"][(g.day+n)%3];
      }
    }
    function harvest(p,pos){
      const id=p.crop;g.harvest++;g.basket++;g.produce[id]++;
      const c=FARM_CROPS[id];if(c.regrow)growTo(p,2);else{p.crop=null;growTo(p,0);}
      storyStep("harvest");if(["strawberry","blueberry","melon","pumpkin"].includes(id))storyStep("rare");
      p.watered=g.weather==="rain";p.legacy=false;
      swing("hand",pos,{crop:id});burst(pos,CROPS[id].color);play("farm_harvest");toast("Собрано: "+CROPS[id].name);
    }
    function seed(p){
      if(!g.seeds[g.selectedSeed]){toast("Семян нет. Новые продаются у почтового ящика.");return false;}
      g.seeds[g.selectedSeed]--;p.crop=g.selectedSeed;growTo(p,0);storyStep("firstPlot");p.legacy=false;p.watered=p.watered||g.weather==="rain";
      play("farm_seed");mark("planted");return true;
    }
    function water(pos,plots){
      const dry=[...new Set(plots)].filter(p=>p&&!p.watered);
      if(!dry.length){toast("Здесь уже достаточно воды");return;}
      if(!g.water){toast("Лейка пуста. Набери воды у колодца или пруда.");return;}
      dry.forEach(p=>{p.watered=true;});g.water--;swing("water",pos);play("farm_water");mark("watered");
    }
    function swing(id,pos,extra={}){
      pl.dir=face(pos.x-pl.x,pos.y-pl.y,pl.dir);pl.frame=0;stop();
      const duration=({hoe:.52,pickaxe:.52,axe:.52,scythe:.44,seed:.56,water:.68,hand:.58})[id]||.5;
      work={id,facing:pl.dir,pos:{x:pos.x,y:pos.y},start:t,duration,until:t+duration,...extra};
      if(id==="hoe"){play("whoosh",.12);cueAfter(duration*.46,"farm_hoe",.19);}
      else if(id==="pickaxe"){play("whoosh",.12);cueAfter(duration*.45,"clink",.22);}
      else if(id==="axe"){play("whoosh",.13);cueAfter(duration*.45,"farm_hoe",.21);}
      else if(id==="scythe"){play("whoosh",.15);}
    }
    function sprayAt(pos,p){
      const group=[p];
      if(g.tool==="water"&&g.upgrades.watering_can_plus){
        const horiz=pl.dir==="up"||pl.dir==="down"||pl.dir.includes("_");
        for(const d of [-1,1]){
          const q=at(pos,horiz?d*TILE:0,horiz?0:d*TILE),i=bedAt(q.x,q.y);
          if(i>=0){const c=bedCell(i,q);if(c.p)group.push(c.p);
            else if(g.water&&g.weather!=="rain")group.push(c.zone[c.key]=newPlot());}
          else group.push(plotAt(...grid(q)).p);
        }
      }
      water(pos,group);
    }
    function bedTool(i,aim){
      const b=B[i],cell=bedCell(i,aim||{x:b.x+TILE/2,y:b.y+TILE/2}),pos=cell.pos;let p=cell.p;
      if(g.tool==="water"){
        if(!p && !g.water){toast("Лейка пуста. Набери воды у колодца или пруда.");return;}
        p=p||(cell.zone[cell.key]=newPlot());sprayAt(pos,p);B.forEach((_,n)=>syncBed(n));save();return;
      }
      if(g.tool==="pickaxe"&&p&&!p.crop){
        if(cell.zone===g.bedPlots)g.bedPlots[cell.key]=null;else delete cell.zone[cell.key];
        swing("pickaxe",pos);burst(pos,"#a67c52");toast("Грядка разровнена");B.forEach((_,n)=>syncBed(n));save();return;
      }
      if(p?.crop&&p.stage===RIPE&&g.tool==="hand")harvest(p,pos);
      else if((!p||!p.crop)&&(g.tool==="seed"||g.tool==="hand")){p=p||newPlot();if(!seed(p))return;cell.zone[cell.key]=p;swing("seed",pos);}
      else if(p?.crop&&p.stage!==RIPE&&g.tool==="hand"){
        water(pos,[p]);
      }else if(g.tool==="hoe"&&!p){cell.zone[cell.key]=newPlot();mark("hoed");swing("hoe",pos);}
      else{toast(p?.stage===RIPE?"Собери урожай руками":"Выбери семена или лейку");return;}
      B.forEach((_,n)=>syncBed(n));save();
    }
    function clearDebris(tx,ty,kind,spawned,toolId=g.tool,silent=false){
      if(spawned)delete g.debris[plotAt(tx,ty).key];else{const idx=L.clear(tx,ty);if(idx===null)return false;g.cleared.push(idx);}
      const k=kind==="stone"?"stone":"wood",pos=mid(tx,ty);
      if(kind!=="grass")g.resources[k]++;
      let msg=kind==="grass"?"Трава скошена":k==="stone"?"Камень +1":"Древесина +1";
      const seedChance=(kind==="weed"||kind==="grass") ? .42 : .18;
      if(Math.random()<seedChance){const id=Object.keys(FARM_CROPS)[Math.floor(Math.random()*6)];g.seeds[id]++;msg+=" · Семена: "+CROPS[id].name;}
      const burstCol=kind==="stone"?"#a8acb2":(kind==="weed"||kind==="grass")?"#74b857":"#b5804a";
      if(!silent){
        if(toolId==="hand")play("pickup");
        swing(toolId,pos,{debris:kind});
        toast(msg);
      }
      burst(pos,burstCol,false,kind==="stone"?6:5);
      // Scythe sweeps nearby grass/weeds on the adjacent tile too, just like the original tool.
      if(!silent&&toolId==="scythe"){
        const horiz=pl.dir.includes("up")||pl.dir.includes("down");
        for(const d of [-1,1]){
          const nx=tx+(horiz?d:0),ny=ty+(horiz?0:d);
          const nDeb=debrisAt(nx,ny),nWild=L.flora.get(ny*data.width+nx);
          if(nDeb==="weed")clearDebris(nx,ny,"weed",true,"scythe",true);
          else if(nWild&&(nWild.key==="weed"||nWild.key==="grass"))clearDebris(nx,ny,nWild.key,false,"scythe",true);
        }
      }
      if(!silent)save();
      return true;
    }
    function fieldAction(tx,ty){
      const pos=mid(tx,ty),cropbed=bedAt(pos.x,pos.y);if(cropbed>=0){bedTool(cropbed,pos);return;}
      const wild=L.flora.get(ty*data.width+tx),debris=debrisAt(tx,ty),kind=debris||wild?.key;
      if(kind){
        if(kind==="stone"){
          if(g.tool==="pickaxe")return clearDebris(tx,ty,"stone",!!debris,"pickaxe");
          toast("Камень разбивают киркой");return;
        }
        if(kind==="twig"||kind==="sapling"){
          if(g.tool==="axe")return clearDebris(tx,ty,kind,!!debris,"axe");
          toast("Ветки рубят топором");return;
        }
        if(kind==="weed"||kind==="grass"){
          if(g.tool==="scythe")return clearDebris(tx,ty,kind,!!debris,"scythe");
          toast("Сорняки и траву косят косой");return;
        }
      }
      const {zone,key,p}=plotAt(tx,ty);
      if(g.tool==="pickaxe"&&p&&!p.crop){
        delete zone[key];untrackPlot(tx,ty);swing("pickaxe",pos);burst(pos,"#a67c52");toast("Земля разровнена");save();return;
      }
      if(!p&&!openSoil(tx,ty))return;
      if(g.tool==="hoe"&&!p){zone[key]=newPlot();trackPlot(tx,ty,zone[key]);mark("hoed");swing("hoe",pos);}
      else if(g.tool==="seed"){if(!p){toast("Сначала вскопай землю мотыгой");return;}if(p.crop){toast("Здесь уже что-то растёт");return;}if(!seed(p))return;swing("seed",pos);}
      else if(g.tool==="water"&&p){
        sprayAt(pos,p);if(g.upgrades.watering_can_plus)B.forEach((_,n)=>syncBed(n));
      }else if(g.tool==="hand"&&p?.crop&&p.stage===RIPE)harvest(p,pos);else return;
      save();
    }
    // Batch the active, visible session clock, including fishing, animal care and the kitchen.
    // No Date.now() catch-up: leaving a tab overnight can never ripen dry/paused crops.
    let growthTick=0,growthSinceSave=0;
    function eachPlot(fn){
      for(const z of [g.plots,g.nativePlots])for(const k in z)fn(z[k]);
      g.bedPlots.forEach((p,i)=>{if(p&&fn(p))syncBed(i);});
      for(const p of Object.values(g.bedCells))fn(p);
    }
    function tickGrowth(dt,flush=false){
      growthTick+=dt;if(!growthTick||(!flush&&growthTick<1))return;
      const delta=growthTick;growthTick=0;let changed=false,stageChanged=false;
      eachPlot(p=>{
        if(!p.crop||!p.watered||p.stage>=RIPE)return false;
        const before=p.stage;growTo(p,p.growth+delta/STAGE_SECONDS[p.crop]);changed=true;
        const advanced=p.stage!==before;stageChanged=stageChanged||advanced;return advanced;
      });
      if(changed)growthSinceSave+=delta;
      if(stageChanged||growthSinceSave>=12){growthSinceSave=0;save();}
    }
    function dayAdvance(){
      if(asleep>0)return no("Уже наступает утро");
      if(seated)stand();fish=null;work=null;resetInput();tickGrowth(0,true);growthSinceSave=0;
      g.day++;g.dayClock=0;g.storyDay=Math.min(DACHA_DAYS.length,g.storyDay+1);deliverMail(g);
      if(g.upgrades.watering_can_plus||g.upgrades.lucky_boots)storyStep("upgrade");
      const oldRain=g.weather==="rain";g.weather=g.storyDay===4?"rain":g.tomorrowWeather;
      g.tomorrowWeather=(g.storyDay===3||Math.random()<.3)?"rain":"sunny";
      eachPlot(p=>{
        if(p.crop&&(p.watered||oldRain))growTo(p,p.growth+2);
        p.watered=g.weather==="rain";return true;
      });
      g.daily={};g.water=maxWater();g.boost=0;scatterDebris();
      // After sleeping together the partner stays indoors until actually walking out later.
      if(inside&&room==="house")g.partnerLocation="house";
      npcReturning=false;npc.route=[];
      g.tutorialProgress.slept=true;g.tutorialCounts.slept++;asleep=motion.matches ? .35 : 1.15;fadeTitle.textContent=g.freePlay?"День "+g.day:"День "+g.storyDay+" · "+DACHA_DAYS[g.storyDay-1].title;
      fadeSub.textContent=g.freePlay?(g.weather==="rain"?"Дождь сам напоил грядки":"Утро. В лейке свежая вода."):DACHA_DAYS[g.storyDay-1].morning;fadeEl.classList.add("is-on");
      save();return ok("Доброе утро! День "+g.day);
    }
    let petBeat=0;
    function care(a){
      const key="pet:"+a.id,first=g.daily[key]!==g.day,prod=a.kind==="cow"?"milk":a.kind==="hen"?"egg":null;
      const replies={
        hen:["Курочка тихонько заквохтала.","Курочка радостно распушила пёрышки."],
        chick:["Цыплёнок прижался к ладони.","Цыплёнок весело запищал."],
        cow:["Коровка ласково ткнулась носом.","Коровка довольно зажмурилась."],
        cat:["Кот замурлыкал.","Кот сладко потянулся и замурлыкал."]
      };
      const lines=replies[a.kind]||["Зверёк доволен."];
      let msg=lines[first?0:(++petBeat)%lines.length];
      // Infinite affectionate petting: always animate, show hearts & sound; rewards stay once/day.
      swing("hand",a,{pet:true});burst(a,"#e96889",true,3);play("farm_"+(a.kind==="chick"?"hen":a.kind));
      if(first){g.daily[key]=g.day;mark("animalOrFish");}
      if(prod&&g.daily[prod]!==g.day){g.daily[prod]=g.day;storyStep("breakfast");cueAfter(.34,"pickup");g.resources[prod==="egg"?"eggs":"milk"]++;msg+=prod==="egg"?" В корзинке яйцо.":" В кувшине свежее молоко.";}
      a.route=[];a.wait=2;toast(msg);save();
    }
    function barnAction(action){
      if(!inside||room!=="barn")return no("Сначала войди в ангар");
      if(action==="pet"){
        const first=g.daily["pet:cow"]!==g.day;
        if(first){g.daily["pet:cow"]=g.day;mark("animalOrFish");}
        play("farm_cow");
        return ok(first?"Коровка ласково ткнулась носом.":"Коровка довольно зажмурилась.");
      }
      if(action==="milk"){
        if(g.daily.milk===g.day)return no("Молоко уже собрано. Приходи завтра.");
        g.daily.milk=g.day;g.resources.milk++;storyStep("breakfast");play("pickup");mark("animalOrFish");return ok("В кувшине свежее молоко.");
      }
      return no("Такого действия здесь нет");
    }
    function collectEgg(){
      if(g.daily.egg===g.day){toast("На сегодня все яйца собраны");return;}
      g.daily.egg=g.day;g.resources.eggs++;storyStep("breakfast");mark("animalOrFish");swing("hand",P.coop,{egg:true});play("pickup");burst(P.coop,"#f7e3ab");toast("В гнезде нашлось яйцо");save();
    }
    function ship(){
      let earnings=g.legacyProduce*20,n=g.basket;
      for(const [id,q] of Object.entries(g.produce))earnings+=q*FARM_CROPS[id].sellPrice;
      for(const [id,q] of Object.entries(g.resources.fish)){earnings+=q*FISH[id].price;n+=q;}
      // Leave eggs, milk, materials and cooked dishes in the pantry.
      if(!n){toast("Ящик пуст. Можно отправить урожай и рыбу.");return;}
      g.coins+=earnings;if(g.basket)storyStep("sale");g.shipped+=g.basket;g.basket=g.legacyProduce=0;
      for(const id of Object.keys(g.produce))g.produce[id]=0;for(const id of Object.keys(FISH))g.resources.fish[id]=0;
      burst(P.bin,"#e6c46e");play("farm_ship");toast("Отправлено: "+n+" · +"+earnings+" мон.");save();
    }
    const wellFix=L.fixtures.find(f=>f.key==="well");
    const wellRect=wellFix?{x0:wellFix.left*TILE,y0:wellFix.top*TILE,x1:wellFix.right*TILE,y1:wellFix.bottom*TILE,
      cx:(wellFix.left+wellFix.right)*TILE/2,cy:(wellFix.top+wellFix.bottom)*TILE/2}
      :{x0:P.well.x-16,y0:P.well.y-32,x1:P.well.x+16,y1:P.well.y,cx:P.well.x,cy:P.well.y-16};
    const wellDist=p=>Math.hypot(Math.max(wellRect.x0-p.x,0,p.x-wellRect.x1),Math.max(wellRect.y0-p.y,0,p.y-wellRect.y1));
    const wellEdge=p=>({x:clamp(p.x,wellRect.x0,wellRect.x1),y:clamp(p.y,wellRect.y0,wellRect.y1)});
    const nearWell=(p,radius=22)=>wellDist(p)<=radius;
    function refill(){if(g.water===maxWater()){toast("Лейка уже полная");return;}g.water=maxWater();swing("water",nearWell(pl,30)?wellEdge(pl):(waterHere(pl)||P.well),{refill:true});play("farm_refill");burst(pl,"#86ddf7");toast("Лейка полная");save();}
    function walkTo(point,done=null,reach=25){
      if(inside||asleep||doorTransit)return;stop();const route=L.path(pl.x,pl.y,point.x,point.y);
      if(!route){toast("Здесь не пройти");return;}
      pl.route=route;arrival=done?()=>{if(dist2(pl,point)<=reach)done();}:null;
      if(!route.length&&arrival){const cb=arrival;arrival=null;cb();}
    }
    function stand(){
      if(!seated)return;const p=safe(P.bench,q=>q.y>P.seat.y+2);if(!p)return;
      if(benchTogether)Object.assign(npc,safe(at(P.bench,-14,0),q=>dist2(q,p)>10)||p,{dir:"down",frame:0,pause:3});
      benchTogether=false;benchInvite=null;npc.route=[];Object.assign(pl,p,{dir:"down"});seated=false;stop();
    }
    function toggleSeat(){
      if(seated){stand();return;}if(mounted&&!dismount())return;
      Object.assign(pl,at(P.seat,6,0),{dir:"down"});seated=true;stop();npcReturning=false;
      if(g.partnerLocation==="house"){Object.assign(npc,P.door,{dir:"down"});g.partnerLocation="yard";save();}
      benchInvite=safe(at(P.bench,-13,0));npc.route=benchInvite?(L.path(npc.x,npc.y,benchInvite.x,benchInvite.y)||[]):[];
      toast(partnerName()+" идёт на лавочку. Нажми действие, чтобы встать.");
    }
    function dismount(){
      if(!mounted)return true;
      // Preserve the horse's real position. The rider, not the horse, steps onto the nearest connected clear spot.
      const options=[];const [tx,ty]=grid(pl);
      for(let j=ty-3;j<=ty+3;j++)for(let i=tx-3;i<=tx+3;i++){
        const q=mid(i,j),d=dist2(q,horse);
        if(d>13&&d<42&&L.canStand(q.x,q.y)&&dist2(q,npc)>12)options.push(q);
      }
      options.sort((a,b)=>dist2(a,pl)-dist2(b,pl));
      const q=options.find(p=>L.path(pl.x,pl.y,p.x,p.y,0));
      if(!q){toast("Для спуска нужно чуть больше места");return false;}
      Object.assign(pl,q,{dir:"down"});mounted=false;horse.frame=0;stop();return true;
    }
    function mount(){stop();if(mounted){dismount();return;}Object.assign(pl,{x:horse.x,y:horse.y,dir:horse.dir});mounted=true;toast("Верхом. Нажми действие, чтобы спешиться.");}
    function switchHero(){if(g.partnerLocation!=="yard"){toast(partnerName()+" сейчас в доме");return;}if(asleep||fish||inside||doorTransit){toast(inside?"Сменить героя можно во дворе":"Сначала закончи действие");return;}
      stand();if(!dismount())return;resetInput();const old={x:pl.x,y:pl.y,dir:pl.dir,id:pl.id};
      Object.assign(pl,{x:npc.x,y:npc.y,dir:npc.dir,id:npc.id,stride:0,frame:0});Object.assign(npc,old,{route:[],pause:3,frame:0});
      g.hero=pl.id;save();toast("Теперь играешь за "+(g.hero==="dasha"?"Дашу":"Мишу"));
    }
    const roomDoor=id=>id==="barn"?P.barnDoor:P.door;
    function exitToYard(){
      if(!inside)return;const previous=room;inside=false;room=null;doorLatch=previous;
      doorTransit=closed?null:{id:previous,age:.36,opened:true,returning:true};
      resetInput();Object.assign(pl,previous==="barn"?P.barnExit:P.houseExit,{dir:"down",frame:0});
      root.dataset.inHouse="false";delete root.dataset.room;
      if(doorTransit)root.dataset.doorTransition="returning";else delete root.dataset.doorTransition;
      if(!closed){play("room_door_close");root.focus({preventScroll:true});}resize();snapCamera();nextHud=0;
      if(closed)afterExit=null;
    }
    function exitHouse(done){
      if(!inside)return;if(typeof done==="function")afterExit=done;
      const interior=window.FarmInterior;
      if(!closed&&interior?.requestExit){interior.requestExit();return;}
      interior?.exit?.();exitToYard();
    }
    function enterRoom(id){
      if(inside||asleep||doorTransit||!["house","barn"].includes(id))return;
      if(typeof window.FarmInterior?.enterRoom!=="function"){toast("Помещение пока не загрузилось");return;}
      window.FarmInterior?.preload?.(id);
      stand();if(!dismount())return;
      const q=roomDoor(id);
      // A context tap at the foot of the stairs approaches the same physical threshold as a walk.
      if(dist2(pl,q)>10){walkTo(q,()=>enterRoom(id),9);return;}
      resetInput();fish=null;work=null;actionCues.length=0;pl.dir="up";pl.frame=0;doorLatch=id;
      doorTransit={id,age:0,waitAtlas:0,opened:false};root.dataset.doorTransition="opening";play("room_door_open");nextHud=0;
    }
    const enterHouse=()=>enterRoom("house");
    function tickDoor(dt){
      const tr=doorTransit;if(!tr)return;
      tr.age+=dt;
      if(!tr.opened&&tr.age>=.36){
        // Hold at full black until the interior PNG atlas is decoded so the legacy fallback never flashes.
        if(typeof window.FarmInterior?.isAtlasReady==="function" && !window.FarmInterior.isAtlasReady(tr.id) && tr.waitAtlas<1.8){
          tr.waitAtlas+=dt;tr.age=.36;return;
        }
        // Cross at full black. Clear held input so an E press can't immediately exit again.
        tr.opened=true;resetInput();inside=true;room=tr.id;root.dataset.inHouse="true";
        root.dataset.room=room;root.dataset.doorTransition="entering";resize();
        try{
          window.FarmInterior.enterRoom(room,g,{entryDoorSoundPlayed:true,recipes:RECIPES,getTimeOfDay:timeOfDay,touchMode:touchFarm,
            partnerInHouse:room==="house"&&g.partnerLocation==="house",onExit:exitToYard,
            onSleep:dayAdvance,onCook:cookRecipe,onEat:eatDish,onGiftPartner:gift,onBarnAction:barnAction,
            onToast:msg=>{if(room==="house"&&msg==="В камине затрещали дрова."&&storyStep("hearth"))save();toast(msg);},playSfx:play,playStep});
          if(!window.FarmInterior.isActive())throw Error("room unavailable");
        }catch{window.FarmInterior?.exit?.();exitToYard();toast("Не удалось открыть помещение");return;}
        if(room==="house")mark("enteredHouse");else if(room==="barn"){storyStep("barn");mark("animalOrFish");}nextHud=0;
      }
      if(tr.age>=.61){doorTransit=null;delete root.dataset.doorTransition;
        const done=afterExit;afterExit=null;if(!closed&&tr.returning)done?.();}
    }
    function doorFade(){
      if(!doorTransit)return;const a=doorTransit.age;
      const z=clamp(a<.36?(a-.16)/.20:1-(a-.36)/.25,0,1);
      if(z)fillBox(ctx,0,0,vw,vh,"rgba(23,16,24,"+(z*z*(3-2*z))+")");
    }
    function checkThreshold(moved){
      if(!moved||seated||mounted||fish||doorTransit||inside)return;
      if(doorLatch&&dist2(pl,roomDoor(doorLatch))>17)doorLatch=null;
      for(const id of ["house","barn"]){
        const q=roomDoor(id);if(doorLatch!==id&&Math.abs(pl.x-q.x)<(id==="barn"?9:6)&&Math.abs(pl.y-q.y)<5){
          enterRoom(id);return;
        }
      }
    }
    function teleportTo(id){
      const dest={house:P.houseExit,barn:P.barnExit,field:mid(F.tx,F.ty),coop:P.coop,pond:P.pond,bench:P.bench};
      if(!known(dest,id)||asleep||doorTransit)return;
      if(inside){exitHouse(()=>teleportTo(id));return;}stand();if(!dismount())return;
      const q=home(dest[id]);if(!q||!L.path(P.spawn.x,P.spawn.y,q.x,q.y,0)){toast("Туда пока не пройти");return;}
      resetInput();fish=null;Object.assign(pl,q,{dir:["house","barn","bench"].includes(id)?"up":id==="pond"?"right":"down",frame:0});
      snapCamera();nextHud=0;
    }
    function waterHere(p,radius=34){
      const [x,y]=grid(p);let best=null,d=radius;
      for(let j=y-3;j<=y+3;j++)for(let i=x-3;i<=x+3;i++)if(L.bit("water",i,j)){const q=mid(i,j),z=dist2(p,q);if(z<d){best=q;d=z;}}
      return best;
    }
    function cast(target){
      if(fish||asleep||mounted||inside||!target)return;
      const aim=dist2(pl,target)<46&&L.bit("water",...grid(target))?target:waterHere(pl);
      if(!aim){toast("Подойди к воде ближе");return;}
      stop();play("whoosh",.18);pl.dir=face(aim.x-pl.x,aim.y-pl.y);actionHeld=false;holdPulse=0;
      const species=Object.keys(FISH)[Math.floor(Math.random()*4)];fish={phase:"wait",age:0,wait:1.75+Math.random()*1.75,aim,
        id:species,marker:.5,green:.5,v:0,progress:.4,seed:Math.random()*6};nextHud=0;toast("Поплавок в воде. Жди поклёвки.");
    }
    function fishDown(){
      if(!fish)return;if(fish.phase==="bite"){fish.phase="catch";fish.age=0;nextHud=0;}
      if(fish.phase==="catch"){actionHeld=true;holdPulse=.14;}
    }
    function fishingTick(dt){
      if(!fish)return;const f=fish;f.age+=dt;
      if(f.phase==="wait"&&f.age>=f.wait){f.phase="bite";f.age=0;play("clink",.18);burst(f.aim,"#d4f2ff");nextHud=0;}
      else if(f.phase==="bite"&&f.age>=.9){f.phase="catch";f.age=0;nextHud=0;}
      else if(f.phase==="catch"){
        holdPulse=Math.max(0,holdPulse-dt);
        f.v+=(actionHeld||holdPulse>0?1.27:-1.17)*dt;f.v*=Math.exp(-2.2*dt);f.green=clamp(f.green+f.v*dt,0,1);
        if((f.green===0&&f.v<0)||(f.green===1&&f.v>0))f.v=0;
        f.marker=clamp(.48+.25*Math.sin(f.age*1.05+f.seed)+.12*Math.sin(f.age*2.15),0,1);
        f.progress+=dt*(Math.abs(f.marker-f.green)<.22?.26:-.15);
        if(f.progress>=1){play("ach");swing("hand",f.aim,{catch:true});g.resources.fish[f.id]++;storyStep("catch");mark("animalOrFish");toast("Поймана рыба: "+FISH[f.id].name);burst(pl,"#f7cf72");fish=null;actionHeld=false;save();}
        else if(f.progress<=0){toast("Рыба сорвалась. Можно забросить ещё раз.");fish=null;actionHeld=false;nextHud=0;}
      }
    }
    function tapWater(target){
      if(!["rod","water"].includes(g.tool))return false;
      const use=()=>g.tool==="rod"?cast(target):refill();
      if(waterHere(pl)&&dist2(target,pl)<47){use();return true;}
      const candidates=[],[x,y]=grid(target);
      for(let j=y-6;j<=y+6;j++)for(let i=x-6;i<=x+6;i++){
        const q=mid(i,j);if(L.walkable(i,j)&&waterHere(q,26))candidates.push(q);
      }
      candidates.sort((a,b)=>(dist2(a,target)+dist2(a,pl)*.15)-(dist2(b,target)+dist2(b,pl)*.15));
      const q=candidates.find(v=>L.path(pl.x,pl.y,v.x,v.y,0));if(q)walkTo(q,use);else toast("С этого берега не подойти");return true;
    }
    function openShop(){stop();if(HUD?.openShop)HUD.openShop();else if(HUD?.showShop)HUD.showShop(snapshot());else fallbackShop();}
    function selectTool(id){if(!TOOLS.includes(id)||inside||asleep||doorTransit||miniPanel?.dataset.farmStory)return;
      if(g.tool!==id)play("click");
      if(fish&&id!=="rod"){fish=null;actionHeld=false;}stop();g.tool=id;save();
    }
    function selectSeed(id){if(!known(FARM_CROPS,id)||inside)return;g.selectedSeed=id;selectTool("seed");}
    function targets(){
      const target=(kind,p,text,run,hit=p,r=22,priority=0)=>({kind,p,text,run,hit,r,priority});
      const all=[
        target("door",P.door,"Войти в дом",enterHouse,P.doorArt,32,-6),
        target("barnDoor",P.barnDoor,"Войти в ангар",()=>enterRoom("barn"),P.barnArt,26,-6),
        target("bin",P.bin,"Отправить урожай и рыбу",ship,pack?at(P.bin,8,-23):at(P.bin,0,-18)),
        target("mailbox",P.mailbox,g.letters.some(l=>!l.read)?"Прочитать новое письмо":"Почтовый ящик и дневник",openMailbox,at(P.mailbox,0,-24)),
        target("coop",P.coop,"Проверить гнездо",collectEgg,at(P.coop,0,-21),19,-1),
        target("well",wellEdge(pl),"Набрать воды",refill,{x:wellRect.cx,y:wellRect.y0+16},24),
        target("bench",P.bench,"Сесть на лавочку",toggleSeat,at(P.seat,0,-8),22),
        target("horse",horse,"Сесть верхом",mount,at(horse,0,-10),21),
        target("npc",npc,Object.values(g.dishes).some(n=>n>0)?"Угостить: "+partnerName():"Поговорить: "+partnerName(),talk,at(npc,0,-14),23)];
      if(g.partnerLocation!=="yard")all.splice(all.findIndex(v=>v.kind==="npc"),1);
      for(const a of animals){
        const label={cat:"Погладить кота",cow:g.daily.milk===g.day?"Погладить корову":"Позаботиться о корове",chick:"Погладить цыплёнка "+(Number(a.id.slice(5))+1),hen:"Погладить курочку "+(Number(a.id.slice(3))+1)}[a.kind];
        all.push(target("animal",a,label,()=>care(a),at(a,0,a.kind==="cow"?-12:-7),a.kind==="cow"?25:17));
      }
      return all;
    }
    function tileChoice(tx,ty){
      const q=mid(tx,ty),b=bedAt(q.x,q.y),{p}=plotAt(tx,ty),wild=L.flora.get(ty*data.width+tx);
      if(b>=0){
        const bp=bedCell(b,q).p;
        if(g.tool==="rod")return null;
        let text="",available=true;
        if(g.tool==="water"){
          const wet=bp?.watered||g.weather==="rain";text=wet?"Грядка полита":g.water?"Полить грядку":"Лейка пуста";available=!wet&&g.water>0;
        }else if(bp?.stage===RIPE){text=g.tool==="hand"?"Собрать: "+CROPS[bp.crop].name:"Урожай созрел. Выбери руки";available=g.tool==="hand";}
        else if(!bp?.crop){
          if(g.tool==="hoe"){text=bp?"Грядка вскопана":"Вскопать грядку";available=!bp;}
          else if(g.tool==="pickaxe"&&bp){text="Разровнять грядку";available=true;}
          else if(g.tool==="seed"||g.tool==="hand"){available=g.seeds[g.selectedSeed]>0;text=available?"Посадить: "+CROPS[g.selectedSeed].name:"Нужны семена";}
          else {text="Пустая грядка";available=false;}
        }else if(g.tool==="water"||g.tool==="hand"){
          text=bp.watered?"Грядка полита":g.water?"Полить грядку":"Лейка пуста";available=!bp.watered&&g.water>0;
        }else {text="Здесь растёт "+CROPS[bp.crop].name.toLowerCase();available=false;}
        return {p:q,text,available,tile:true,run:()=>bedTool(b,q)};
      }
      const dKind=debrisAt(tx,ty)||(wild&&["grass","weed","twig","stone","sapling"].includes(wild.key)?wild.key:null);
      if(dKind){
        if(dKind==="stone"){
          if(g.tool==="pickaxe")return {p:q,text:"Разбить камень",available:true,tile:true,run:()=>fieldAction(tx,ty)};
          if(["hoe","hand","axe"].includes(g.tool))return {p:q,text:"Камень · выбери кирку",available:false,tile:true,run:()=>fieldAction(tx,ty)};
        }else if(dKind==="twig"||dKind==="sapling"){
          if(g.tool==="axe")return {p:q,text:dKind==="sapling"?"Срубить росток":"Разрубить ветку",available:true,tile:true,run:()=>fieldAction(tx,ty)};
          if(["hoe","hand","pickaxe"].includes(g.tool))return {p:q,text:"Ветка · выбери топор",available:false,tile:true,run:()=>fieldAction(tx,ty)};
        }else if(dKind==="weed"||dKind==="grass"){
          if(g.tool==="scythe")return {p:q,text:dKind==="grass"?"Скосить траву":"Срезать сорняк",available:true,tile:true,run:()=>fieldAction(tx,ty)};
          if(["hoe","hand"].includes(g.tool)&&dKind==="weed")return {p:q,text:"Сорняк · выбери косу",available:false,tile:true,run:()=>fieldAction(tx,ty)};
        }
      }
      if(g.tool==="pickaxe"&&p&&!p.crop)return {p:q,text:"Разровнять землю",available:true,tile:true,run:()=>fieldAction(tx,ty)};
      if(!p&&!openSoil(tx,ty))return null;
      if(g.tool==="water"&&p)return {p:q,tile:true,text:p.watered?"Грядка полита":g.water?"Полить грядку":"Лейка пуста",
        available:!p.watered&&g.water>0,run:()=>fieldAction(tx,ty)};
      let text=null;
      if(g.tool==="hoe"&&!p)text="Вскопать землю";
      if(g.tool==="seed"&&p&&!p.crop)text="Посадить: "+CROPS[g.selectedSeed].name;
      if(g.tool==="hand"&&p?.crop&&p.stage===RIPE)text="Собрать: "+CROPS[p.crop].name;
      return text?{p:q,text,tile:true,run:()=>fieldAction(tx,ty)}:null;
    }
    function frontTile(){
      const dx=pl.dir.includes("left")?-1:pl.dir.includes("right")?1:0,dy=pl.dir.includes("up")?-1:pl.dir.includes("down")?1:0;
      const [x,y]=grid(pl);return [x+dx,y+dy];
    }
    function aimedTile(){
      const [x,y]=grid(pl),[fx,fy]=frontTile(),front=tileChoice(fx,fy);
      if(g.tool!=="water")return front||tileChoice(x,y);
      const here=tileChoice(x,y);
      if(front?.available)return front;
      if(here?.available)return here;
      // At a corner the facing cell may be empty; aim at a reachable dry neighbour,
      // never at a plot behind the farmer or across a blocking corner.
      const options=[];
      for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
        const dx=i-x,dy=j-y,dot=dx*(fx-x)+dy*(fy-y);
        if(dot<0 || (dx&&dy&&!L.walkable(x+dx,y)&&!L.walkable(x,y+dy)))continue;
        const q=tileChoice(i,j);if(q?.available&&dist2(pl,q.p)<=23)options.push({q,score:dist2(pl,q.p)-dot*3});
      }
      return options.sort((a,b)=>a.score-b.score)[0]?.q||front||here;
    }
    function routePlot(choice){
      if(!choice)return;const q=choice.p,reach=24;
      if(dist2(pl,q)<=reach){stop();choice.run();return;}
      const [tx,ty]=grid(q),options=[];
      for(let j=ty-1;j<=ty+1;j++)for(let i=tx-1;i<=tx+1;i++){
        const pos=mid(i,j);if(L.canStand(pos.x,pos.y)&&dist2(pos,q)<=reach)options.push(pos);
      }
      options.sort((a,b)=>dist2(pl,a)-dist2(pl,b));
      for(const pos of options){
        if(!L.path(pl.x,pl.y,pos.x,pos.y,0))continue;
        walkTo(pos,()=>{if(dist2(pl,q)<=reach)choice.run();},4);return;
      }
      toast("К этой грядке нет прохода");
    }
    function selectNear(list,point,tap=false){
      const f=mid(...frontTile()),fx=f.x-pl.x,fy=f.y-pl.y,fm=Math.hypot(fx,fy)||1;
      const options=list.map(v=>{
        const isDoor=v.kind==="door"||v.kind==="barnDoor",isWell=v.kind==="well";
        const pos=tap?v.hit:v.p,d=(isWell&&!tap)?wellDist(point):dist2(pos,point);
        if(d>(tap?(isDoor?18:isWell?24:13):v.r))return null;
        const facing=isWell?0:((v.p.x-pl.x)*fx+(v.p.y-pl.y)*fy)/(fm*Math.max(1,dist2(pl,v.p)));
        const visited=v.kind==="animal"&&g.daily["pet:"+v.p.id]===g.day;
        return {v,score:d+(tap?0:v.priority-facing*4)+(visited?2:0)};
      }).filter(Boolean);
      return options.sort((a,b)=>a.score-b.score)[0]?.v;
    }
    function context(){
      if(inside){const v=window.FarmInterior?.getPrompt?.();return v?.available?{text:v.text,run:()=>{interiorAction=true;}}:null;}
      if(seated)return {text:"Встать с лавочки",run:stand};if(mounted)return {text:"Спешиться",run:dismount};
      if(fish)return {text:fish.phase==="wait"?"Ждём поклёвку":fish.phase==="bite"?"Подсечь рыбу":"Удерживай, чтобы поднять шкалу",run:()=>{if(fish?.phase!=="wait"){fishDown();actionHeld=false;holdPulse=.24;}}};
      const all=targets(),door=all.find(v=>(v.kind==="door"||v.kind==="barnDoor")&&pl.y>=v.p.y-4&&Math.abs(pl.x-v.p.x)<14&&dist2(pl,v.p)<=v.r);
      if(door)return {...door,key:"E",available:true};
      const nearWater=waterHere(pl),atWell=nearWell(pl,22);
      const wellPrompt={kind:"well",p:wellEdge(pl),hit:{x:wellRect.cx,y:wellRect.y0+10},text:"Набрать воды",available:true,run:refill};
      if(g.tool==="rod"&&nearWater)return {text:"Забросить удочку",run:()=>cast(nearWater)};
      // Empty watering can near the well or pond always refills from any side/facing.
      if(g.tool==="water"&&g.water===0&&(atWell||nearWater))return atWell?wellPrompt:{text:"Набрать воды",available:true,run:refill};
      const tile=aimedTile();
      if(g.tool!=="hand"&&tile&&tile.available!==false)return tile;
      if(g.tool==="water"&&g.water<maxWater()&&atWell)return wellPrompt;
      const direct=selectNear(all,pl);
      if(direct)return direct;
      if(g.tool==="water"&&(atWell||nearWater))return atWell?wellPrompt:{text:"Набрать воды",available:true,run:refill};
      return tile;
    }
    let interiorAction=false,interiorCancel=false;
    function triggerAction(){
      if(asleep||doorTransit||HUD?.isModalOpen?.()||miniPanel)return;
      if(inside){interiorAction=true;return;}stop();const c=context();if(c?.available!==false)c?.run();nextHud=0;
    }
    function routeTarget(v){
      if(v.kind==="door"||v.kind==="barnDoor"){v.run();return;}
      if(v.kind==="well"){
        if(nearWell(pl,22)){stop();refill();return;}
        const x0=Math.floor(wellRect.x0/TILE)-1,x1=Math.ceil(wellRect.x1/TILE);
        const y0=Math.floor(wellRect.y0/TILE)-1,y1=Math.ceil(wellRect.y1/TILE);
        const spots=[];
        for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
          const q=mid(i,j);if(L.canStand(q.x,q.y)&&nearWell(q,22))spots.push(q);
        }
        spots.sort((a,b)=>dist2(pl,a)-dist2(pl,b));
        for(const q of spots){
          if(!L.path(pl.x,pl.y,q.x,q.y,0))continue;
          walkTo(q,()=>{if(nearWell(pl,24))refill();},6);return;
        }
        walkTo(P.well,refill,26);return;
      }
      if(["animal","npc","horse"].includes(v.kind)){
        if(v.kind==="npc"){npc.route=[];npc.pause=Math.max(3,dist2(pl,npc)/72+1.5);}
        if(v.kind==="animal"){v.p.route=[];v.p.wait=Math.max(3,dist2(pl,v.p)/72+1.5);}
        if(dist2(pl,v.p)<v.r){stop();v.run();return;}
        // A hen can stand beside a fence. Choose a reachable side of that
        // specific animal instead of binding a shared spot south of the flock.
        const [tx,ty]=grid(v.p),spots=[];
        for(let j=ty-2;j<=ty+2;j++)for(let i=tx-2;i<=tx+2;i++){
          const q=mid(i,j),d=dist2(q,v.p);
          if(d<=v.r+2&&L.canStand(q.x,q.y))spots.push({q,score:dist2(pl,q)+(d<7?18:0)});
        }
        for(const {q} of spots.sort((a,b)=>a.score-b.score)){
          if(!L.path(pl.x,pl.y,q.x,q.y,0))continue;
          walkTo(q,()=>{if(dist2(pl,v.p)<=v.r+4)v.run();},4);return;
        }
        toast("Подойди с другой стороны");return;
      }
      if(dist2(pl,v.p)<=v.r){stop();v.run();}else walkTo(v.p,v.run,v.r);
    }
    const modal=()=>Boolean(miniPanel||HUD?.isModalOpen?.());
    const api={selectTool,selectSeed,triggerAction,switchHero,enterHouse,enterRoom,exitHouse,requestSleep:dayAdvance,buySeed,buyUpgrade,cookRecipe,eatDish,
      teleportTo,toggleJoystick(enabled){joy=!!enabled;vec.x=vec.y=0;try{storage.setItem("md2026_farm_joystick",joy?"1":"0");}catch{}nextHud=0;},
      setJoystickVector(x,y){vec.x=clamp(Number(x)||0,-1,1);vec.y=clamp(Number(y)||0,-1,1);if(seated&&Math.hypot(vec.x,vec.y)>.15)stand();},
      setActionHeld(on){if(fish&&on)fishDown();else actionHeld=false;},exitDacha(){close(false);},storage};
    function snapshot(){
      const p=inside?window.FarmInterior?.getPrompt?.():context();
      yardFocus=inside?null:p;
      const season=["spring","summer","autumn","winter"][Math.floor((g.day-1)/28)%4];
      const chapter=DACHA_DAYS[g.storyDay-1],letters=g.letters.map(l=>({...DACHA_MAIL.find(v=>v.id===l.id),...l}));
      const player=inside?roomDoor(room):pl,partner=g.partnerLocation==="house"?P.door:npc;
      return {day:g.day,introSeen:g.introSeen,season,weather:g.weather,tomorrowWeather:g.tomorrowWeather,timeOfDay:timeOfDay(),
        storyDay:g.storyDay,storyTitle:chapter.title,storyChapter:{day:g.storyDay,title:chapter.title,morning:chapter.morning,note:chapter.note,
          goals:chapter.goals.map(([id,text])=>({id,text,done:g.milestones[id]}))},freePlay:g.freePlay,letters,
        currentLetter:letters.find(l=>l.day===g.storyDay)||letters.find(l=>!l.read)||null,saveError:g.saveError,
        minimap:{...mapBase,player:{x:player.x,y:player.y},partner:{x:partner.x,y:partner.y,inHouse:g.partnerLocation==="house"}},
        coins:g.coins,water:g.water,maxWater:maxWater(),hero:pl.id,inHouse:inside,room,partnerLocation:g.partnerLocation,
        tutorialCounts:{...g.tutorialCounts},harvest:g.harvest,shipped:g.shipped,giftCount:g.giftCount,tool:g.tool,selectedSeed:g.selectedSeed,seeds:g.seeds,
        basket:{...g.produce,...(g.legacyProduce?{legacy:g.legacyProduce}:{})},dishes:g.dishes,resources:g.resources,upgrades:g.upgrades,
        prompt:{text:p?.text||"",key:p?.key||"E",available:!!p&&(p.available!==false)&&!asleep&&!doorTransit&&fish?.phase!=="wait"},joystickEnabled:joy,
        tutorialProgress:g.tutorialProgress,shopCatalog:SHOP,recipes:RECIPES,fishCatalog:FISH,fishingPhase:fish?.phase||null,boost:g.boost};
    }
    let miniPanel=null,miniKnob=null,miniJoy=null,yardFocus=null;
    const hint=document.createElement("div");hint.className="dacha-world-hint";hint.hidden=true;main.append(hint);
    function positionHint(){
      const q=yardFocus,pos=q?.p||pl;
      if(inside||!q||modal()||doorTransit||asleep||work?.until>t){hint.hidden=true;return;}
      const anchor=q.hit||pos,px=100*(anchor.x-Math.round(camX))/vw;
      const yy=Math.min(anchor.y-(q.tile?8:q.kind==="animal"?9:8),Math.abs(anchor.x-pl.x)<27?pl.y-31:Infinity);
      const txt=(touchFarm()||q.available===false?"":"[E] ")+q.text;
      if(hint.textContent!==txt)hint.textContent=txt;
      hint.hidden=false;hint.style.left="clamp(var(--hint-edge),"+px.toFixed(2)+"%,calc(100% - var(--hint-edge)))";
      hint.style.top=(100*(yy-Math.round(camY))/vh).toFixed(2)+"%";
    }
    let sunsetScene=null;
    function closeStory(){closeMini();root.focus({preventScroll:true});nextHud=0;}
    function storyDialog(label){
      resetInput();closeMini();
      const dlg=document.createElement("dialog");miniPanel=dlg;dlg.dataset.farmStory=label;dlg.lang="ru";dlg.tabIndex=-1;
      dlg.setAttribute("aria-labelledby","farm-story-heading");
      Object.assign(dlg.style,{position:"fixed",inset:"0",margin:"auto",boxSizing:"border-box",width:"min(540px, calc(100vw - 32px))",
        maxHeight:"calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom))",background:"#322c32",color:"#fff1d2",
        border:"3px solid #b89a68",padding:"clamp(8px,2vh,16px)",fontFamily:"inherit",fontSize:"16px",lineHeight:"1.3",overflow:"auto",textAlign:"left"});
      const el=(tag,parent,txt)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;parent.append(a);return a;};
      const meta=el("div",dlg),title=el("h2",dlg);meta.style.cssText="color:#e8c278;font-size:14px";title.id="farm-story-heading";
      title.style.cssText="font-size:clamp(17px,4.7vh,24px);line-height:1.15;margin:3px 0 7px;color:#ffe4a8";
      const body=el("div",dlg),nav=el("div",dlg);
      nav.style.cssText="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px";
      const btn=(name,fn)=>{const b=button(name,fn,nav);b.style.cssText="font:inherit;font-size:15px;min-height:44px;padding:4px 10px;color:#fff4d8;background:#594336;border:2px solid #bb9561";return b;};
      let cancel=closeStory;
      dlg.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape"){e.preventDefault();cancel();}});
      dlg.addEventListener("cancel",e=>{e.preventDefault();e.stopPropagation();cancel();});
      root.append(dlg);dlg.showModal();
      return {dlg,meta,title,body,nav,el,btn,onCancel:fn=>{cancel=fn;}};
    }
    function openIntro(){
      const v=storyDialog("intro");v.meta.textContent="Дачный дневник · Первая страница";v.title.textContent="Ключ от нашей дачи";
      v.el("p",v.body,"Шестьдесят лет назад Миша и Даша мечтали о своём саде. Теперь у обоих серебрятся волосы, а на связке ключей появился ещё один ключ.");
      v.el("p",v.body,"За калиткой их домик и первые грядки. Миша ставит чайник, Даша раскрывает пакет семян. «Ну что, с чего начнём?»");
      const finish=tutorial=>{g.introSeen=true;if(g.storyDay===1)g.announcedStoryDay=1;save();closeStory();HUD?.finishIntro?.(tutorial);syncHud();};
      const start=v.btn("Начать на даче",()=>finish(false));
      if(HUD)v.btn("С обучением",()=>finish(true));
      v.onCancel(()=>finish(false));
      v.dlg.addEventListener("keydown",e=>{
        if(e.code==="KeyE"||(e.code==="Enter"&&!e.target.closest("button"))){e.preventDefault();if(!e.repeat)finish(false);}
      });
      start.focus({preventScroll:true});
    }
    function openMailbox(){
      if(inside||asleep||doorTransit||HUD?.isModalOpen?.())return;
      const view=storyDialog("mailbox"),{meta,title,body,nav,el,btn}=view;
      const unread=g.letters.slice().reverse().find(l=>!l.read);let selected=unread?.day||g.storyDay;
      function paint(){
        const chapter=DACHA_DAYS[selected-1],mail=DACHA_MAIL.find(l=>l.day===selected),stored=g.letters.find(l=>l.id===mail?.id);
        if(stored&&!stored.read){stored.read=true;g.milestones[mail.goal]=true;save();}
        meta.textContent=(g.freePlay?"Свободная игра":"Дачный дневник")+" · Страница "+selected+" из "+g.storyDay;
        title.textContent=chapter.title;body.replaceChildren();nav.replaceChildren();
        const para=(text,color)=>{const p=el("p",body,text);p.style.cssText="margin:5px 0"+(color?";color:"+color:"");return p;};
        if(mail){const h=el("strong",body,mail.title+" · "+mail.from);h.style.color="#efc979";para("«"+mail.text+"»");}
        para(chapter.note);
        for(const [id,text] of chapter.goals)para((g.milestones[id]?"Сделано: ":"Дело: ")+text,g.milestones[id]?"#aed3a1":"#e6d4ad");
        if(selected===1&&!g.welcomeParcel)btn("Взять продукты к ужину",()=>{
          if(g.welcomeParcel)return;g.welcomeParcel=true;g.produce.carrot++;g.basket++;g.resources.eggs++;save();paint();
        });else if(selected===1&&g.welcomeParcel)para("Продукты для омлета получены: морковь и яйцо.","#aed3a1");
        if(selected===7&&!g.decorated)btn("Украсить двор",()=>{g.decorated=true;g.milestones.feast=true;save();paint();});
        if(selected===8&&g.freePlay)btn("Посмотреть закат",()=>openSunset(true));
        if(g.storyDay>1){
          const selector=el("select",nav);selector.setAttribute("aria-label","Страницы дачного дневника");
          selector.style.cssText="font:inherit;font-size:15px;min-height:44px;max-width:170px;color:#fff1d2;background:#443b39;border:2px solid #9a805b;padding:4px";
          for(let d=1;d<=g.storyDay;d++){const o=el("option",selector,"День "+d+" · "+DACHA_DAYS[d-1].title);o.value=String(d);}
          selector.value=String(selected);selector.onchange=()=>{selected=Number(selector.value);paint();nav.querySelector("select")?.focus();};
        }
        btn("Каталог семян",()=>{closeStory();openShop();});btn("Во двор",closeStory);
      }
      paint();view.dlg.focus({preventScroll:true});
    }
    function openSunset(replay=false){
      const v=storyDialog("sunset"),{meta,title,body,btn,el}=v;
      meta.textContent="Дачный дневник · День 8";title.textContent="60 лет вместе · Золотой закат";
      const c=el("canvas",body);c.width=246;c.height=64;c.setAttribute("role","img");
      c.setAttribute("aria-label","Даша и Миша сидят рядом на лавочке у пруда на закате");
      c.style.cssText="display:block;width:100%;height:clamp(50px,21dvh,118px);object-fit:cover;image-rendering:pixelated;background:#e8ab77";
      sunsetScene={ctx:c.getContext("2d"),last:-Infinity,step:0};
      const speaker=el("strong",body),line=el("p",body);speaker.style.cssText="display:block;color:#f4c482;margin-top:4px";
      line.style.cssText="margin:3px 0;min-height:2.6em";line.setAttribute("aria-live","polite");
      const finish=()=>{if(!replay&&!g.freePlay){g.milestones.sunset=true;g.freePlay=true;g.announcedStoryDay=8;save();}
        closeStory();toast(replay?"Закат останется в дачном дневнике.":"Теперь можно жить на даче сколько угодно. До завтра!");};
      const advance=()=>{if(sunsetScene.step===SUNSET_LINES.length-1){finish();return;}sunsetScene.step++;paint();};
      const next=btn("Дальше",advance),skip=btn(replay?"Закрыть":"Пропустить разговор",finish);v.onCancel(finish);
      function paint(){const i=sunsetScene.step;meta.textContent="День 8 · Разговор "+(i+1)+" из "+SUNSET_LINES.length;
        [speaker.textContent,line.textContent]=SUNSET_LINES[i];next.textContent=i===SUNSET_LINES.length-1?(replay?"Во двор":"Остаться на даче"):"Дальше";
        skip.hidden=i===SUNSET_LINES.length-1;sunsetScene.last=-Infinity;drawSunsetFrame();}
      paint();next.focus({preventScroll:true});
    }
    function drawSunsetFrame(){
      if(!sunsetScene||t-sunsetScene.last<(motion.matches?1:.13))return;sunsetScene.last=t;
      const c=sunsetScene.ctx;if(!c)return;const w=246,h=64,phase=motion.matches?0:t;
      const rect=(x,y,a,b,col)=>fillBox(c,x,y,a,b,col);c.imageSmoothingEnabled=false;
      const sky=["#957d9b","#c49194","#e2a982","#f3c38a","#f9d99b","#f9dea1"];
      sky.forEach((v,i)=>rect(0,i*6,w,7,v));
      for(let y=-7;y<=7;y++){const r=Math.floor(Math.sqrt(54-y*y));rect(174-r,25+y,2*r+1,1,"#fff1c1");}
      for(let i=0;i<42;i++){const y=32+Math.round(2*Math.sin(i*.72)+2*Math.cos(i*.33));rect(i*6,y,6,9,"#a28b83");}
      rect(0,39,w,11,"#99a5a0");for(let i=0;i<11;i++)rect(154+(i*19)%37+Math.sin(phase*.8+i)*2,39+i%9,4+i%5,1,"#f1cc98");
      rect(0,50,w,14,"#646c56");for(let i=0;i<32;i++)rect((i*39)%w,50+(i*7)%14,2+i%4,1,"#84906a");
      for(const x of [7,24,226,240]){rect(x,27,3,24,"#645d52");for(let i=0;i<6;i++)rect(x-9+(i%2)*2,19+i*2,20-(i%3)*3,5,i<3?"#8b7c72":"#746e61");}
      // The wooden backrest stays behind the couple; the small front rail grounds their seated feet.
      rect(98,49,47,5,"#5a453a");rect(99,49,45,2,"#b58a61");rect(101,54,3,8,"#4f4539");rect(139,54,3,8,"#4f4539");
      for(const [x,who,dir] of [[115,"dasha","right"],[130,"misha","left"]]){
        c.save();c.beginPath();c.rect(x-13,25,26,32);c.clip();const ps=window.PixelSprites;
        if(ps?.drawElderCharacter)ps.drawElderCharacter(c,who,x-8,37,1,0,dir,{noShadow:true,t:phase});
        else if(ps?.drawCharacter)ps.drawCharacter(c,who,x-8,37,1,0,"autumn",false,dir,{noShadow:true,t:phase});
        else stampTo(c,x-4,38,[".hhh.","hsssh",".sss.",".bbb.","bbbbb",".bbb.",".p.p.",".p.p."],{h:"#dfd7c3",s:"#d6aa82",b:who==="dasha"?"#927d96":"#6c887f",p:"#534b4b"},2);
        c.restore();
      }
      rect(98,56,47,2,"#8c694d");
      for(let i=0;i<3;i++){const z=(phase*.30+i/3)%1;
        stampTo(c,120+i*4+Math.sin(i+z*4)*2,32-z*14,[".p.p.","ppppp",".ppp.","..p.."],{p:i===1?"#c47272":"#efac98"});}
    }
    function morning(){
      if(closed||!g.introSeen||asleep||doorTransit||modal()||window.FarmInterior?.isModalOpen?.()||(g.saveError&&t<5.6))return;
      if(g.storyDay===8&&!g.freePlay){openSunset();return;}
      if(g.freePlay||g.announcedStoryDay===g.storyDay)return;
      const d=DACHA_DAYS[g.storyDay-1];g.announcedStoryDay=g.storyDay;save();toast(d.title+". "+d.morning);
    }
    function fallbackShop(){
      if(miniPanel)return;
      miniPanel=document.createElement("section");miniPanel.className="dacha-places";miniPanel.setAttribute("aria-label","Магазин");
      const heading=document.createElement("h2");heading.textContent="Почтовый каталог";miniPanel.append(heading);
      for(const v of SHOP.seeds)button(v.name+" · "+v.price,()=>toast(buySeed(v.id).message),miniPanel);
      for(const v of SHOP.upgrades)button(v.name+" · "+v.price,()=>toast(buyUpgrade(v.id).message),miniPanel);
      button("Закрыть",closeMini,miniPanel);root.append(miniPanel);
    }
    function closeMini(){sunsetScene=null;if(miniPanel?.open)miniPanel.close();miniPanel?.remove();miniPanel=null;}
    function fallbackUI(){
      head.style.display="";foot.style.display="";wakeBtn.style.display="none";foot.replaceChildren();
      for(const [i,id] of TOOLS.entries())button(TOOL_NAMES[i],()=>{
        if(id==="seed"&&g.tool==="seed")selectSeed(Object.keys(FARM_CROPS)[(Object.keys(FARM_CROPS).indexOf(g.selectedSeed)+1)%6]);else selectTool(id);
      },foot,"dacha-tool-btn");
      button("Действие",triggerAction,foot,"dacha-tool-btn dacha-key-action");button("Сменить героя",switchHero,foot,"dacha-tool-btn");
      button("Сон",dayAdvance,foot,"dacha-tool-btn");
      miniJoy=document.createElement("div");miniJoy.className="dacha-touch";miniJoy.innerHTML='<div class="dacha-joy"><img class="dacha-joy-base" src="media/sprites/ui/mc_joy_base.png" alt=""><img class="dacha-joy-knob" src="media/sprites/ui/mc_joy_knob.png" alt=""></div>';root.append(miniJoy);
      const base=miniJoy.firstChild;miniKnob=base.lastChild;let id=null;
      button("Действие",triggerAction,miniJoy,"dacha-use-btn");
      function steer(e){const r=base.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/24,y=(e.clientY-r.top-r.height/2)/24,d=Math.max(1,Math.hypot(x,y));
        api.setJoystickVector(x/d,y/d);miniKnob.style.transform="translate("+x/d*16+"px,"+y/d*16+"px)";}
      base.onpointerdown=e=>{id=e.pointerId;base.setPointerCapture(id);steer(e);};
      base.onpointermove=e=>{if(id===e.pointerId)steer(e);};
      base.onpointerup=base.onpointercancel=base.onlostpointercapture=()=>{id=null;api.setJoystickVector(0,0);miniKnob.style.transform="";};
    }
    function syncHud(){
      const v=snapshot();if(HUD)HUD.update(v);else{
        if(!feedback||feedback.until<t)status.textContent="День "+g.day+" · "+g.coins+" мон. · "+CROPS[g.selectedSeed].name;
        if(waterFill)waterFill.style.width=(100*g.water/maxWater())+"%";
        [...foot.querySelectorAll("button")].slice(0,TOOLS.length).forEach((el,i)=>el.setAttribute("aria-pressed",String(g.tool===TOOLS[i])));
      }
    }
    const fadeEl=document.createElement("div");fadeEl.className="dacha-fade";fadeEl.innerHTML='<div class="dacha-fade-title"></div><div class="dacha-fade-sub"></div>';
    const [fadeTitle,fadeSub]=fadeEl.children;root.append(fadeEl);
    function resize(){
      root.classList.toggle("has-touch",touchFarm());
      const cssW=Math.max(1,root.clientWidth||innerWidth),cssH=Math.max(1,root.clientHeight||innerHeight);
      const dpr=Math.min(3,devicePixelRatio||1),w=Math.round(cssW*dpr),h=Math.round(cssH*dpr);
      let scale=inside?1:Math.max(1,Math.round(Math.max(w/(cssH<=305&&cssW>cssH?630:510),h/270)));
      if(!inside)while(w/scale>width||h/scale>height)scale++;
      vw=Math.ceil(w/scale);vh=Math.ceil(h/scale);
      if(canvas.width!==vw||canvas.height!==vh){canvas.width=vw;canvas.height=vh;}
      ctx.imageSmoothingEnabled=false;
    }
    function cameraTarget(){return {x:clamp(pl.x-vw*.5,0,Math.max(0,width-vw)),y:clamp(pl.y-vh*(innerHeight<=305?.64:.62),0,Math.max(0,height-vh))};}
    function snapCamera(){const p=cameraTarget();camX=p.x;camY=p.y;}
    function walk(a,dx,dy,step,r=5){
      const mag=Math.hypot(dx,dy);if(mag<.025||step<=0){a.frame=0;return 0;}
      const d=L.slide(a,dx/Math.max(1,mag)*step,dy/Math.max(1,mag)*step,r);
      a.dir=face(dx,dy,a.dir);a.stride+=d;a.frame=d>.005?WALKS[Math.floor(a.stride/9)%4]:0;return d;
    }
    function follow(a,dt,speed,cb,r=5){
      let left=speed*dt,total=0;
      while(left>.001&&a.route?.length){
        const q=a.route[0],x=q.x-a.x,y=q.y-a.y,d=Math.hypot(x,y);
        if(d<.3){a.route.shift();continue;}
        const step=Math.min(d,left),m=walk(a,x/d,y/d,step,r);total+=m;left-=step;
        if(m+.03<step*.4){a.route=[];if(a===pl)arrival=null;break;}
        if(dist2(a,q)<.3){if(L.canStand(q.x,q.y,r))Object.assign(a,q);a.route.shift();}
      }
      if(!a.route?.length&&cb)cb();if(!total)a.frame=0;return total;
    }
    function updateNpcs(dt){
      // Only a partner who has physically reached the door moves into the house.
      if(!seated&&g.partnerLocation==="house" && g.dayClock>=18 && g.dayClock<165 && dist2(pl,P.door)>22){
        Object.assign(npc,P.door,{dir:"down",frame:0,route:[],pause:0});
        g.partnerLocation="yard";npcReturning=false;save();
      }
      if(seated&&benchInvite&&g.partnerLocation==="yard"){
        if(!benchTogether){
          follow(npc,dt,33);
          if(dist2(npc,benchInvite)<5){benchTogether=true;Object.assign(npc,at(P.seat,-6,0),{dir:"down",frame:0,route:[]});
            if(storyStep("pondBench"))save();burst(pl,"#df8390",true,2);}
        }
      }else if(g.partnerLocation==="yard" && g.dayClock>=165){
        if(!npcReturning||!npc.route.length)npc.route=L.path(npc.x,npc.y,P.door.x,P.door.y,0)||[];
        npcReturning=true;follow(npc,dt,27);
        if(dist2(npc,P.door)<4){g.partnerLocation="house";npcReturning=false;npc.route=[];save();}
      }else if(g.partnerLocation==="yard"){
      npc.pause-=dt;npc.heart-=dt;
      if(dist2(pl,npc)<32&&npc.heart<=0){npc.heart=9;burst(npc,"#e87994",true,1);}
      if(npc.route.length){
        // Give the player space on a narrow path; the companion never follows the player's input.
        if(dist2(npc,pl)<17&&dist2(npc.route[0],pl)<dist2(npc,pl)){npc.frame=0;npc.route=[];npc.pause=1.5;}
        else follow(npc,dt,27,()=>{npc.pause=2+Math.random()*4;});
      }else if(npc.pause<=0){
        const st=[at(B[1],5,32),at(P.bench,-22,5),at(P.coop,24,8),at(P.door,16,15),mid(F.tx+2,F.ty-1)];
        const dest=st[npc.station++%st.length],p=safe(at(dest,Math.floor(Math.random()*3-1)*TILE,0),q=>dist2(q,pl)>16);
        npc.route=p?L.path(npc.x,npc.y,p.x,p.y,0)||[]:[];npc.pause=3;
      }else npc.frame=0;
      }
      for(const a of animals){
        if(a.kind==="cat")continue;
        if(a.route.length){follow(a,dt,a.kind==="cow"?11:15);if(!a.route.length)a.wait=1.2+Math.random()*3;}
        else if((a.wait-=dt)<=0){
          const q=safe(at(a.home,(Math.floor(Math.random()*5)-2)*TILE,(Math.floor(Math.random()*3)-1)*TILE),
            pos=>animals.every(other=>other===a || (dist2(pos,other)>12&&(!other.route.length||dist2(pos,other.route.at(-1))>12))));
          a.route=q?L.path(a.x,a.y,q.x,q.y,0)||[]:[];a.wait=2;a.peck=false;
        }else{a.frame=0;a.peck=a.kind==="hen"&&a.wait<1.6;}
      }
      for(const d of ducks){const nx=d.x+d.dir*7*dt;if(L.bit("water",Math.floor((nx+d.dir*4)/TILE),Math.floor(d.y/TILE)))d.x=nx;else d.dir*=-1;}
    }
    function dir4(dir){return dir.includes("left")?"left":dir.includes("right")?"right":dir;}
    function pixelLine(x,y,xx,yy,col,size=1){
      x=Math.round(x);y=Math.round(y);xx=Math.round(xx);yy=Math.round(yy);
      const dx=Math.abs(xx-x),sx=x<xx?1:-1,dy=-Math.abs(yy-y),sy=y<yy?1:-1;let err=dx+dy;
      ctx.fillStyle=col;
      for(;;){ctx.fillRect(x,y,size,size);if(x===xx&&y===yy)break;
        const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
    }
    const actorBuf=makeOffscreen(32,32);
    function maskElderArms(g,who,dir,mask){
      const dasha=who==="dasha",out=dasha?"#4a1f2b":"#3d3228";
      const d4=dir4(dir);
      if(d4==="down"||d4==="up"){
        if(mask==="left"||mask==="both"){
          g.clearRect(6,17,5,7);
          fillBox(g,11,17,1,5,out);
        }
        if(mask==="right"||mask==="both"){
          g.clearRect(dasha?20:21,17,5,7);
          fillBox(g,dasha?19:20,17,1,5,out);
        }
      }else if(d4==="left"){
        if(dasha){
          fillBox(g,14,17,5,5,"#8f3649");fillBox(g,15,18,3,4,"#7b2b3d");
          fillBox(g,18,17,1,5,out);fillBox(g,14,22,4,1,"#7b2b3d");
        }else{
          g.clearRect(17,16,5,8);g.clearRect(8,19,3,5);
          fillBox(g,17,17,1,5,"#2f5b34");fillBox(g,18,17,1,5,out);
        }
      }else if(d4==="right"){
        if(dasha){
          fillBox(g,13,17,5,5,"#8f3649");fillBox(g,14,18,3,4,"#7b2b3d");
          fillBox(g,13,17,1,5,out);fillBox(g,14,22,4,1,"#7b2b3d");
        }else{
          g.clearRect(9,16,5,8);g.clearRect(20,19,3,5);
          fillBox(g,14,17,1,5,"#2f5b34");fillBox(g,13,17,1,5,out);
        }
      }
    }
    function armPalette(who){
      return who==="dasha"
        ?{out:"#4a1f2b",sleeve:"#9c3b4f",hi:"#b85266",skin:"#f5c19b",skinHi:"#ffe0c2"}
        :{out:"#4d2b24",sleeve:"#dfd1ad",hi:"#f5ebd0",skin:"#f5c19b",skinHi:"#ffe0c2"};
    }
    function drawSleeveArm(who,sx,sy,gx,gy){
      const p=armPalette(who);
      pixelLine(sx,sy+1,gx,gy+1,p.out,2);
      pixelLine(sx,sy-1,gx,gy-1,p.out,1);
      pixelLine(sx,sy,gx,gy,p.sleeve,2);
      pixelLine(sx,sy,Math.round((sx+gx)/2),Math.round((sy+gy)/2),p.hi,1);
      fillBox(ctx,gx-1,gy-1,3,3,p.out);
      fillBox(ctx,gx,gy,2,2,p.skin);
      fillBox(ctx,gx,gy,1,1,p.skinHi);
    }
    function drawWork(who,x,y,w,u){
      const q=w.pos,facing=w.facing,d4=dir4(facing);
      const side=d4==="left"?-1:d4==="right"?1:(q.x<x?-1:1);
      const isFrontBack=d4==="down"||d4==="up";
      const shL={x:x-(d4==="up"?4:5),y:y-12},shR={x:x+(d4==="up"?3:4),y:y-12};
      const shOne=isFrontBack?(side<0?shL:shR):{x:x+(d4==="left"?1:-1),y:y-12};
      const twoHanded=["hoe","pickaxe","axe","scythe"].includes(w.id);
      const gripArms=(gx,gy,gx2,gy2)=>{
        if(twoHanded&&isFrontBack){
          drawSleeveArm(who,shL.x,shL.y,gx,gy);
          drawSleeveArm(who,shR.x,shR.y,gx2??gx+1,gy2??gy);
        }else{
          drawSleeveArm(who,shOne.x,shOne.y,gx,gy);
        }
      };
      if(w.id==="hoe"||w.id==="pickaxe"||w.id==="axe"){
        // Overhead windup, swift arc to target tile, short impact hold.
        const k=clamp((u-.22)/.32,0,1),s=k*k*(3-2*k),arc=Math.sin(Math.PI*s);
        const above=d4==="up",down=d4==="down";
        const tipX=clamp(q.x,x-21,x+21)+(above?side*4:0);
        const tipY=clamp(q.y-2,y-22,y+12);
        const liftX=down?x+side*3:above?x+side*7:x-side*2;
        const liftY=y-29;
        const tx=liftX+(tipX-liftX)*s+(down?side*4:side*11)*arc;
        const ty=liftY+(tipY-liftY)*s-5*arc;
        const gx=isFrontBack?(x+side*(1+2*s)):(shOne.x+side*(4+4*s));
        const gy=(y-13)-4*(1-s)+(down?4*s:above?-3*s:2*s);
        // Handle
        pixelLine(gx,gy,tx,ty,"#49362c",3);pixelLine(gx,gy,tx,ty,"#d8a76a",1);
        const dx=tx-gx,dy=ty-gy,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len;
        if(w.id==="hoe"){
          const bx=tx+side*nx*5,by=ty+side*ny*5;
          pixelLine(tx,ty,bx,by,"#37464b",4);pixelLine(tx,ty,bx,by,"#d6e3db",2);
        }else if(w.id==="pickaxe"){
          // Curved twin-point steel pickaxe head
          const ax1=tx-nx*5-dx/len*2,ay1=ty-ny*5-dy/len*2;
          const ax2=tx+nx*5-dx/len*2,ay2=ty+ny*5-dy/len*2;
          pixelLine(ax1,ay1,tx,ty,"#333d47",3);pixelLine(tx,ty,ax2,ay2,"#333d47",3);
          pixelLine(ax1,ay1,tx,ty,"#c6d8e0",1);pixelLine(tx,ty,ax2,ay2,"#c6d8e0",1);
          fillBox(ctx,tx-1,ty-1,3,3,"#788994");
        }else{
          // Gleaming woodcutter's axe head
          const bx=tx+side*nx*5,by=ty+side*ny*5;
          const ex=bx-dx/len*3,ey=by-dy/len*3;
          pixelLine(tx,ty,bx,by,"#373e47",4);pixelLine(bx,by,ex,ey,"#e8f2f5",2);
          pixelLine(tx,ty,bx,by,"#9bb0bc",2);
        }
        gripArms(gx-1,gy,gx+1,gy+1);
        if(u>.46){
          const z=(u-.46)/.54;
          if(z<.36){
            const flash=w.id==="pickaxe"?"#fff4c2":w.id==="axe"?"#f7d996":"#f6cf79";
            fillBox(ctx,q.x-6,q.y+1,12,2,flash);fillBox(ctx,q.x-3,q.y-1,6,1,"#fff8da");
          }
          const c1=w.id==="pickaxe"?"#7b808a":w.id==="axe"?"#7a4c2a":"#67402c";
          const c2=w.id==="pickaxe"?"#cfd4dc":w.id==="axe"?"#d9a568":"#a96c3c";
          for(let i=0;i<6;i++){
            const px=q.x+(i-2.5)*7*z,py=q.y-3-Math.sin(z*Math.PI)*(7+(i%3)*3)+z*3;
            fillBox(ctx,px,py,i%2?3:2,2,i%2?c1:c2);
          }
        }
      }else if(w.id==="scythe"){
        // Sweeping horizontal crescent arc
        const s=clamp(u/.72,0,1),e=s*s*(3-2*s),sweep=-1.35+2.7*e;
        const baseAng=d4==="up"?-Math.PI/2:d4==="down"?Math.PI/2:d4==="left"?Math.PI:0;
        const ang=baseAng+sweep*(d4==="left"?-1:1);
        const gx=x+Math.round(Math.cos(ang)*5),gy=y-11+Math.round(Math.sin(ang)*4);
        const tx=gx+Math.round(Math.cos(ang)*12),ty=gy+Math.round(Math.sin(ang)*10);
        pixelLine(gx,gy,tx,ty,"#4a3428",2);pixelLine(gx,gy,tx,ty,"#cfa067",1);
        const bAng=ang+(d4==="left"?-1.25:1.25);
        const bx=tx+Math.round(Math.cos(bAng)*7),by=ty+Math.round(Math.sin(bAng)*6);
        pixelLine(tx,ty,bx,by,"#3c4b52",3);pixelLine(tx,ty,bx,by,"#e4f2f2",1);
        gripArms(gx-1,gy,gx+1,gy);
        if(u>.18&&u<.82){
          const trail=ang-(d4==="left"?-.45:.45);
          const ax1=x+Math.round(Math.cos(trail)*16),ay1=y-10+Math.round(Math.sin(trail)*12);
          pixelLine(ax1,ay1,bx,by,"rgba(232,248,214,.75)",1);
        }
      }else if(w.id==="water"){
        const pour=clamp(Math.min((u-.04)/.24,(1-u)/.21),0,1),ease=pour*pour*(3-2*pour);
        const gx=shOne.x+side*(3+3*ease),gy=shOne.y+3-Math.round(2*ease);
        const angle=(w.refill?-.18:.72)*ease-.10,cs=Math.cos(angle),sn=Math.sin(angle);
        const dot=(a,b)=>({x:gx+side*Math.round(a*cs-b*sn),y:gy+Math.round(a*sn+b*cs)});
        const can=["..nnn.......",".n...n......",".n...n....nn","nHHhhhs..nh.","nHHhhhs.nh..","nHhhhssnh...","nHhSSssn....",".nssSsn.....","..nnnn......"];
        const ink={n:"#354a52",H:"#bde0dc",h:"#75a6b0",s:"#557984",S:"#415d69"};
        for(let j=0;j<can.length;j++)for(let i=0;i<can[j].length;i++){const col=ink[can[j][i]];if(col){const d=dot(i-3,j);fillBox(ctx,d.x,d.y,1,1,col);}}
        drawSleeveArm(who,shOne.x,shOne.y,gx,gy);
        if(!w.refill&&u>.20&&u<.95){
          const spout=dot(8,2),head=clamp((u-.20)/.16,0,1),tail=clamp((u-.76)/.19,0,1);
          const stream=z=>({x:(1-z)*(1-z)*spout.x+2*(1-z)*z*(spout.x+side*4)+z*z*q.x,
            y:(1-z)*(1-z)*spout.y+2*(1-z)*z*(spout.y+.5)+z*z*q.y});
          let prev=stream(tail);
          for(let j=1;j<=9;j++){const cur=stream(tail+(head-tail)*j/9);
            pixelLine(prev.x,prev.y,cur.x,cur.y,"#78b6c8");prev=cur;}
          for(let i=0;i<5;i++){const z=(u*3.1+i/5)%1;if(z<tail||z>head)continue;const d=stream(z);
            fillBox(ctx,d.x,d.y,1,2,i%2?"#b0e8ef":"#edf8ee");}
          if(head===1){const spread=Math.floor(u*17)%3;fillBox(ctx,q.x-2-spread,q.y,2,1,"#b5e3e3");fillBox(ctx,q.x+2+spread,q.y-1,2,1,"#e2efe2");}
        }
      }else if(w.id==="seed"){
        const palm=v=>{const z=Math.sin(Math.PI*clamp((v-.12)/.74,0,1));
          return {x:shOne.x+side*(2+4*z),y:shOne.y+4-3*z};};
        const grip=palm(u);drawSleeveArm(who,shOne.x,shOne.y,grip.x,grip.y);
        if(u<.34)fillBox(ctx,grip.x+side,grip.y,2,1,"#d4ad6d");
        for(let i=0;i<3;i++){const release=.28+i*.065,z=(u-release)/.50;if(z<0||z>=1)continue;
          const wrist=palm(release),land=q.x+(i-1)*3,px=wrist.x+(land-wrist.x)*z+side*2*Math.sin(Math.PI*z);
          const py=wrist.y+(q.y-1-wrist.y)*z-7*(4*z*(1-z));
          fillBox(ctx,px,py,2,1,"#8c612e");fillBox(ctx,px,py,1,1,"#f3d89a");}
      }else if(w.id==="hand"){
        const z=Math.sin(u*Math.PI);
        const reachX=shOne.x+side*(2+5*z),reachY=shOne.y+(d4==="up"?-2:3)+3*z;
        drawSleeveArm(who,shOne.x,shOne.y,reachX,reachY);
        if(w.crop&&u>.2){const yy=y-29-Math.round(10*Math.sin((u-.2)/.8*Math.PI*.65));
          if(!drawBody("icon:"+w.crop,x,yy))drawCrop(w.crop,RIPE,x,yy,false);}
        if(w.egg||w.catch)stampTo(ctx,x-3,y-30-6*z,w.egg?["..ll..",".lHHl.",".lHwl.","..ll.."]:["..hh..h","hHhhHHh",".hhhh.h"],{l:"#ad8b59",H:"#fff0bc",w:"#e0c599",h:"#6cabb5"});
      }
    }
    function person(a,mode="walk"){
      const riding=mode==="ride",sitting=mode==="seat",x=Math.round(a.x),y=Math.round(a.y),sc=1;
      if(!riding&&!sitting)drawShadow(ctx,x,y,6,2); // Mounted/seated pairs use the horse/bench contact only.
      const act=a===pl&&mode==="walk"&&work&&t<work.until?work:null,u=act?clamp((t-act.start)/act.duration,0,1):0;
      const fishingHere=a===pl&&mode==="walk"&&Boolean(fish);
      const bend=act?(act.id==="hand"?2:["hoe","pickaxe","axe"].includes(act.id)?2:1)*Math.sin(u*Math.PI):0;
      const ps=window.PixelSprites;
      // Elders anchor their feet to the sheet baseline; only the legacy fallback needs a bounce.
      const feet=y+(riding?-7-(horse.frame===1?1:0):sitting?1:!ps?.drawElderCharacter&&(a.frame===1||a.frame===3)?-1:0)+Math.round(bend);
      let armMask=null;
      if(act){
        const d4=dir4(act.facing),side=d4==="left"?-1:d4==="right"?1:(act.pos.x<x?-1:1);
        if(d4==="left"||d4==="right")armMask="near";
        else armMask=["hoe","pickaxe","axe","scythe"].includes(act.id)?"both":(side<0?"left":"right");
      }else if(fishingHere){
        const d4=dir4(a.dir),side=fish.aim.x<x?-1:1;
        armMask=(d4==="left"||d4==="right")?"near":(side<0?"left":"right");
      }
      ctx.save();
      if(riding||sitting){ctx.beginPath();ctx.rect(x-18,feet-32,36,riding?26:27);ctx.clip();}
      const behind=act&&dir4(act.facing)==="up"&&["hoe","pickaxe","axe","scythe","seed","water"].includes(act.id);
      if(behind)drawWork(a.id,x,feet,act,u); // North-facing props pass behind the opaque hair/body.
      const frame=riding||sitting||act||fishingHere?0:a.frame,opts={t:t+(a===npc ? .7 : 0),noShadow:true};
      const drawX=x-8*sc, drawY=feet-23*sc;
      if(ps?.drawElderCharacter){
        if(armMask){
          actorBuf.g.clearRect(0,0,32,32);actorBuf.g.imageSmoothingEnabled=false;
          ps.drawElderCharacter(actorBuf.g,a.id,8,6,1,frame,a.dir,opts);
          maskElderArms(actorBuf.g,a.id,a.dir,armMask);
          ctx.drawImage(actorBuf.c,x-16,feet-29);
        }else ps.drawElderCharacter(ctx,a.id,drawX,drawY,sc,frame,a.dir,opts);
      }else ps?.drawCharacter(ctx,a.id,drawX,drawY,sc,frame,["spring","summer","autumn","winter"][Math.floor((g.day-1)/28)%4],false,a.dir,opts);
      ctx.restore();
      if(act&&!behind)drawWork(a.id,x,feet,act,u);
    }
    const cleanFrames=new Map();
    function bodyFrame(key){
      const fr=art?.frame(key);if(!fr)return null;
      if(!cleanFrames.has(key)){const layer=makeOffscreen(fr.w,fr.h);
        if(!art.draw(layer.g,key,fr.ax,fr.ay))return null;
        layer.cleaned=stripGroundInk(layer);layer.fr=fr;cleanFrames.set(key,layer);}
      return cleanFrames.get(key);
    }
    function drawBody(key,x,y){const b=bodyFrame(key);if(!b)return false;
      ctx.drawImage(b.c,Math.round(x-b.fr.ax),Math.round(y-b.fr.ay));return true;}
    function drawCrop(id,stage,x,y,shadow=true){
      if(!known(CROPS,id))return;
      // Preserve source seed, sprout, bud and fruit frames; add a distinct leafy silhouette.
      if(stage===2){
        if(shadow)drawShadow(ctx,x,y-1,3,1);
        const tall=id==="sunflower",vine=["pumpkin","melon","strawberry"].includes(id);
        const rows=tall?["...l...","..lg...","...g...","ll.g.l.","ggggll.","...gg..","...g..."]:
          vine?["...l....",".llg..ll","..gg.llg","...gggg.","..ggg..."]:["....l..","...lg..",".l.g..l",".llg.ll","..gggg.","...gg.."];
        stampTo(ctx,x-4,y-rows.length-2,rows,{l:"#88b958",g:"#477a43"});return;
      }
      const artStage=stage>=3?stage-1:stage,key="crop:"+id+":"+artStage,b=bodyFrame(key);
      if(shadow&&stage>=1&&(!b||b.cleaned))drawShadow(ctx,x,y-1,stage===RIPE?4:3,1);
      if(!b||!drawBody(key,x,y)){
        const st=CROPS[id].stages[artStage],scale=stage<2?1:2;
        if(st)stampTo(ctx,x-st.rows[0].length*scale/2,y-st.rows.length*scale,st.rows,st.pal,scale);
      }
      if(stage===3){
        const flowers={carrot:"#d9d7a8",strawberry:"#f4e3c9",sunflower:"#e1b54c",pumpkin:"#eab969",blueberry:"#d9bed9",melon:"#f2cf86"};
        const yy=y-(id==="sunflower"&&b?23:id==="carrot"?10:12);
        fillBox(ctx,x-3,yy,2,2,flowers[id]);fillBox(ctx,x+3,yy+1,2,1,flowers[id]);
      }
      if(stage===RIPE&&shadow){
        const phase=(t*.46+(x*3+y*7)*.021)%1;
        if(motion.matches||phase<.26){
          const xx=x+5,yy=y-(id==="sunflower"?21:11);fillBox(ctx,xx,yy,1,1,"#fff4c4");
          if(!motion.matches&&phase<.12){fillBox(ctx,xx-1,yy,3,1,"#f5e1a1");fillBox(ctx,xx,yy-1,1,3,"#fff4c4");}
        }
      }
    }
    const inView=(p,pad=30)=>p.x>camX-pad&&p.x<camX+vw+pad&&p.y>camY-pad&&p.y<camY+vh+pad;
    const soilTiles=new Map();
    function soil(x,y,wet){
      if(art){
        if(!soilTiles.has(wet)){
          const tile=makeOffscreen(TILE,TILE),g=tile.g;
          if(art.draw(g,"soil:dry",8,16)){
            // The archive's wet stamp is a translucent overlay, not a replacement.
            if(wet){art.draw(g,"soil:wet",8,16);g.save();g.globalCompositeOperation="source-atop";
              g.fillStyle="rgba(52,36,29,.22)";g.fillRect(0,0,TILE,TILE);g.restore();}
            soilTiles.set(wet,tile.c);
          }
        }
        const img=soilTiles.get(wet);if(img){ctx.drawImage(img,x,y);return;}
      }
      fillBox(ctx,x+1,y+1,14,14,wet?"#573e31":"#9d7046");
      for(let j=0;j<3;j++)fillBox(ctx,x+2,y+4+j*4,12,1,wet?"#3f2d27":"#785231");
    }
    function drawGroundCrops(add){
      const one=(x,y,p)=>{if(!inView({x,y}))return;soil(x,y,!!p?.watered||g.weather==="rain");if(p?.crop)add(y+14,()=>drawCrop(p.crop,p.stage,x+8,y+15));};
      const chunk=TILE*8;
      for(let j=Math.max(0,Math.floor((camY-24)/chunk));j<=Math.floor((camY+vh+34)/chunk);j++)
        for(let i=Math.max(0,Math.floor((camX-24)/chunk));i<=Math.floor((camX+vw+24)/chunk);i++)
          for(const cell of plotChunks.get(i+","+j)||[])one(cell.x,cell.y,cell.p);
      B.forEach((b,i)=>{for(let row=0;row<2;row++)for(let col=0;col<2;col++){
        const n=row*2+col,p=n?g.bedCells[i+":"+n]:g.bedPlots[i];one(b.x+col*TILE,b.y+row*TILE,p);
      }});
      for(const [k,id] of Object.entries(g.debris)){
        const [tx,ty]=k.split(",").map(Number),x=(tx+F.tx-19)*TILE+8,y=(ty+F.ty-13)*TILE+16;
        if(!inView({x,y}))continue;add(y-1,()=>{
          if(art?.draw(ctx,id,x,y))return;
          if(id==="twig")stampTo(ctx,x-4,y-8,[".....b.","...bb..","..bb.b.",".bb...."],{b:"#825839"},2);
          else if(id==="stone")stampTo(ctx,x-5,y-7,[".hh.","hHhh","hhss"],{h:"#8c8981",H:"#b6b1a1",s:"#656862"},2);
          else stampTo(ctx,x-5,y-10,["g...G.","gG.Gg.",".gGg.G","..ggG."],{g:"#39703c",G:"#80a653"},2);
        });
      }
    }
    function drawCues(){
      const d=P.houseExit,p=P.pond;
      // Both markers sit on tested land. The mat marks the interaction, not a hole in the wall.
      if(inView(d)){
        fillBox(ctx,d.x-10,d.y-5,20,7,"#72533c");fillBox(ctx,d.x-9,d.y-5,18,5,"#ba946b");
        fillBox(ctx,d.x-6,d.y-4,12,1,"#e0c192");if(Math.sin(t*.8)>.35)fillBox(ctx,d.x-2,d.y-3,4,1,"#eed7a7");
        for(let i=0;i<3;i++){fillBox(ctx,d.x-4+i%2*4,d.y+9+i*6,7,3,"#a08a6d");fillBox(ctx,d.x-3+i%2*4,d.y+9+i*6,5,1,"#c4b197");}
      }
      if(pack&&inView(p)){
        for(let i=0;i<4;i++){fillBox(ctx,p.x-7+i*4,p.y-7,4,15,"#715039");fillBox(ctx,p.x-7+i*4,p.y-7,3,13,i%2?"#b68c57":"#c89f69");}
        fillBox(ctx,p.x+7,p.y-10,3,20,"#674c37");fillBox(ctx,p.x+7,p.y-11,4,3,"#d1b987");
      }
    }
    function fixedShadow(f,fr){
      if(!fr||!inView(f,175)||/^(grass|weed|sapling)/.test(f.key))return;
      if(f.key.startsWith("tree:")){const spec={kind:"tree",rootR:3,rx:9,ry:3,trunkH:23};
        if(window.PixelSprites?.drawUnifiedShadowWorld)window.PixelSprites.drawUnifiedShadowWorld(ctx,f.x,f.y-2,1,spec);
        else drawShadow(ctx,f.x+3,f.y+2,10,3);return;}
      if(/^(house|barn|coop|greenhouse|stable|well)/.test(f.key)){
        const span=Math.floor((f.right-f.left)*TILE*.44);
        if(window.PixelSprites?.drawUnifiedShadowWorld)window.PixelSprites.drawUnifiedShadowWorld(ctx,f.x,f.y-1,1,{kind:"box",xLeft:-span,xRight:span,height:fr.h,scale:.1});
        else drawShadow(ctx,f.x+3,f.y,span,4);
      }else drawShadow(ctx,f.x,f.y-1,Math.max(3,Math.min(11,fr.w*.25)),2);
    }
    function fallbackBarn(){
      const x=P.barnArt.x,y=P.barnDoor.y;
      drawShadow(ctx,x,y,28,5);fillBox(ctx,x-31,y-32,62,35,"#582f26");
      for(let i=0;i<11;i++)fillBox(ctx,x-29+i*5,y-31,4,32,i%2?"#a64f38":"#924431");
      for(let n=0;n<11;n++)fillBox(ctx,x-32+n,y-32-n,64-2*n,2,n%2?"#795740":"#5f4337");
      fillBox(ctx,x-30,y-32,60,3,"#d7ad79");
    }
    function drawDoorPanel(f){
      const barn=f.key==="barn",open=doorTransit?.id===f.key?(doorTransit.returning?clamp((.61-doorTransit.age)/.25,0,1):clamp(doorTransit.age/.32,0,1)):0;
      if(!barn&&!open)return; // House already has its original closed panel.
      const q=roomDoor(f.key),w=barn?(pack?32:22):pack?14:16,h=barn?23:pack?31:24;
      const x=Math.round(q.x-w/2),y=barn?Math.round(q.y+(pack?5:1)-h):pack?210:98;
      const ease=open*open*(3-2*open),fraction=Math.cos(ease*Math.PI/2);
      fillBox(ctx,x,y,w,h,"#312021");fillBox(ctx,x+2,y+2,w-4,h-2,"#211925");
      if(!barn&&pack){
        const body=bodyFrame("house"),ww=Math.round(w*fraction);
        if(body&&ww)ctx.drawImage(body.c,x-(f.x-body.fr.ax),y-(f.y-body.fr.ay),w,h,x,y,ww,h);
      }else{
        const leaf=(left,width)=>{if(width<1)return;
          fillBox(ctx,left,y,width,h,barn?"#88402f":"#8a5032");fillBox(ctx,left,y,width,2,"#c18a57");
          for(let i=0;i<4;i++){const col=Math.floor(i*width/4);fillBox(ctx,left+col,y+2,1,h-3,"#60382a");}
          fillBox(ctx,left,y+4,width,2,"#b47a4c");fillBox(ctx,left,y+h-5,width,2,"#ad754e");
          fillBox(ctx,left+Math.max(0,width-3),y+h/2,2,2,"#f4c578");};
        if(barn){const half=Math.round(w*.5*fraction);leaf(x,half);leaf(x+w-half,half);}
        else leaf(x,Math.round(w*fraction));
      }
    }
    const originalDraw={barn:fallbackBarn,
      house:()=>drawCabin(ctx,seated ? .7 : 0,t),coop:()=>drawCoop(ctx),bin:()=>drawShippingBin(ctx,dist2(pl,P.bin)<25 ? .8 : 0),
      well:()=>drawWell(ctx,t),mailbox:()=>drawMailbox(ctx),bench:()=>drawBench(ctx),scarecrow:()=>drawScarecrow(ctx,t)
    };
    function mapMotion(layer,x,y){
      if(!pack?.motion||motion.matches)return;const cols=data.animationColumns||16;
      for(const a of data.animations||[]){const tx=a.x*TILE,ty=a.y*TILE;
        if(a.layer!==layer||tx+16<x||ty+16<y||tx>x+vw||ty>y+vh)continue;
        const id=a.frames[Math.floor(t*1000/a.ms)%a.frames.length];ctx.drawImage(pack.motion,id%cols*16,Math.floor(id/cols)*16,16,16,tx,ty,16,16);
      }
    }
    function drawFishing(){
      if(!fish)return;const f=fish,q=f.aim,dir=q.x<pl.x?-1:1,z=f.phase==="wait"?Math.min(1,f.age/.35):1;
      const d4=dir4(pl.dir),sx=Math.round(pl.x)+(d4==="left"?1:d4==="right"?-1:(dir<0?-5:4)),sy=Math.round(pl.y)-12;
      const hx=Math.round(pl.x+dir*6),hy=Math.round(pl.y-11);
      const rodX=Math.round(pl.x+dir*(9+8*z)),rodY=Math.round(pl.y-24-5*Math.sin(z*Math.PI));
      pixelLine(hx,hy,rodX,rodY,"#513a2d",2);pixelLine(hx,hy-1,rodX,rodY,"#ceab69");
      drawSleeveArm(pl.id,sx,sy,hx,hy);
      const bob=f.phase==="bite"?Math.round(Math.sin(t*23)*2):Math.round(Math.sin(t*4));
      const fx=rodX+(q.x-rodX)*z,fy=rodY+(q.y+bob-rodY)*z-Math.sin(z*Math.PI)*9;
      pixelLine(rodX,rodY,fx,fy,"#dad9ba");fillBox(ctx,fx-2,fy-3,4,4,"#f5f0d7");fillBox(ctx,fx-2,fy-4,4,2,"#d85541");
      if(f.phase==="bite"){
        const r=2+Math.floor((f.age*12)%8);fillBox(ctx,q.x-r+2,q.y+2-r/3,2*r-4,1,"#bbe9ed");
        fillBox(ctx,q.x-r,q.y+2,2,1,"#d4f4f4");fillBox(ctx,q.x+r-1,q.y+2,2,1,"#d4f4f4");
        fillBox(ctx,q.x-r+2,q.y+3+r/3,2*r-4,1,"#a5d6e0");
        fillBox(ctx,q.x-1,q.y-15,2,6,"#fff1a7");fillBox(ctx,q.x-1,q.y-7,2,2,"#fff1a7");
      }
    }
    function catchBar(){
      if(fish?.phase!=="catch")return;
      const x=Math.round(vw*.52)+9,y=Math.max(12,Math.round(vh*.42)-31),h=Math.min(63,vh*.42);
      fillBox(ctx,x-1,y-1,19,h+2,"#372d32");fillBox(ctx,x,y,17,h,"#e8d1a2");fillBox(ctx,x+2,y+2,9,h-4,"#355663");
      const atV=v=>y+h-4-v*(h-8),low=atV(clamp(fish.green+.22,0,1)),high=atV(clamp(fish.green-.22,0,1));
      fillBox(ctx,x+2,low,9,Math.max(2,high-low),"#70b578");
      const yy=atV(fish.marker);stampTo(ctx,x+3,yy-2,[".oo..o","oOoooo",".oo..o"],{o:"#f3cd73",O:"#795941"});
      fillBox(ctx,x+13,y+2,2,h-4,"#655b50");const prog=(h-4)*Math.max(0,fish.progress);
      fillBox(ctx,x+13,y+h-2-prog,2,prog,"#95c979");
    }
    function renderYard(dt){
      const x=Math.round(camX),y=Math.round(camY),queue=[],add=(depth,draw)=>queue.push({depth,draw});
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(-x,-y);
      ctx.drawImage(base,x,y,vw,vh,x,y,vw,vh);mapMotion("back",x,y);
      const visible=[...L.fixtures,...L.visible(x,y,vw,vh)].filter(f=>inView(f,175));
      drawGroundCrops(add);drawCues();
      if(g.decorated&&inView(P.seat,55))add(P.seat.y-6,()=>{
        const x=P.seat.x,y=P.seat.y-34;
        pixelLine(x-27,y-6,x-27,y+30,"#715139",2);pixelLine(x+27,y-6,x+27,y+30,"#715139",2);
        for(let i=0;i<=54;i++){const dip=Math.round(4*Math.sin(Math.PI*i/54));fillBox(ctx,x-27+i,y-5+dip,1,1,"#68513b");
          if(i%8===3){const col=["#c26e56","#edc66f","#7ca690"][(i>>3)%3];
            fillBox(ctx,x-27+i,y-4+dip,4,2,col);fillBox(ctx,x-26+i,y-2+dip,2,2,col);}}
      });
      // The aiming corners belong on the ground, behind the pair. A white box
      // drawn over their head used to disguise the north-facing tool animations.
      if(!fish&&!mounted&&!seated&&!(work&&work.until>t)&&["hoe","seed","water","pickaxe","axe","scythe"].includes(g.tool)){
        const [tx,ty]=g.tool==="water"&&yardFocus?.tile?grid(yardFocus.p):frontTile();
        const showTile=openSoil(tx,ty)||bedAt((tx+.5)*TILE,(ty+.5)*TILE)>=0||plotAt(tx,ty).p||debrisAt(tx,ty)||L.flora.has(ty*data.width+tx);
        if(showTile)for(const dx of [0,1])for(const dy of [0,1]){
          const xx=tx*TILE+(dx?15:0),yy=ty*TILE+(dy?15:0);
          fillBox(ctx,xx-(dx?3:0),yy,4,1,"#f3d48b");fillBox(ctx,xx,yy-(dy?3:0),1,4,"#f3d48b");
        }
      }
      if(art)for(const f of visible){const body=bodyFrame(f.visual||f.key);if(body?.cleaned)fixedShadow(f,body.fr);}
      for(const f of visible){
        const key=f.key==="coop"?"coop:open":f.key==="bin"?"bin:"+Math.max(0,Math.min(12,Math.round((32-dist2(pl,P.bin))*.6))):f.visual||f.key;
        add(f.depth,()=>{
          if(art){
            const fr=art.frame(key)||art.frame(f.key);
            const behind=fr&&pl.y<f.depth&&pl.y>f.y-fr.h+4&&pl.x>f.x-fr.ax+3&&pl.x<f.x-fr.ax+fr.w-3;
            ctx.save();if(behind&&!(seated&&f.key==="bench"))ctx.globalAlpha=.63;
            if(!drawBody(key,f.x,f.y))drawBody(f.key,f.x,f.y);
            if(f.key==="house"||f.key==="barn")drawDoorPanel(f);ctx.restore();
          }else if(originalDraw[f.key]){originalDraw[f.key]();if(f.key==="house"||f.key==="barn")drawDoorPanel(f);}
          else if(f.key.startsWith("tree:"))drawTreeSprite(ctx,f.x,f.y,f.key.split(":")[1],t);
          else if(f.key==="bush")drawBush(ctx,f.x,f.y,false,t);
        });
      }
      for(const d of ducks)if(inView(d))add(d.y,()=>drawDuck(ctx,d.x,d.y,t,d.dir));
      for(const a of animals)if(inView(a))add(a.y,()=>{
        const d=dir4(a.dir);
        if(a.kind==="cat")drawCat(ctx,a.x,a.y,t);
        if(a.kind==="cow")drawCow(ctx,a.x,a.y,d,t,a.frame);
        if(a.kind==="hen")drawHen(ctx,a.x,a.y,a.variant,d,a.frame,a.peck,t);
        if(a.kind==="chick")drawChick(ctx,a.x,a.y,d,a.frame);
      });
      if(g.partnerLocation==="yard"&&inView(npc))add(benchTogether?P.seat.y+6:npc.y,()=>person(npc,benchTogether?"seat":"walk"));
      if(inView(horse))add(horse.y,()=>{drawHorse(ctx,horse.x,horse.y,dir4(horse.dir),horse.frame,mounted,t);
        if(mounted)person(pl,"ride");});
      if(!mounted)add(seated?P.seat.y+7:pl.y,()=>person(pl,seated?"seat":"walk"));
      queue.sort((a,b)=>a.depth-b.depth);for(const q of queue)q.draw();
      if(pack){ctx.drawImage(pack.front,x,y,vw,vh,x,y,vw,vh);mapMotion("foreground",x,y);}
      drawFishing();
      for(let i=particles.length-1;i>=0;i--){
        const p=particles[i];p.life-=dt;if(p.life<=0){particles.splice(i,1);continue;}
        p.x+=p.dx*dt;p.y+=p.dy*dt;if(!p.heart)p.dy+=36*dt;
        if(p.heart)stampTo(ctx,p.x-2,p.y-2,[".h.h.","hhhhh",".hhh.","..h.."],{h:p.color});else fillBox(ctx,p.x,p.y,2,2,p.color);
      }
      ctx.restore();
      if(seated)fillBox(ctx,0,0,vw,vh,"rgba(230,144,82,.10)");
      if(g.weather==="rain"){
        fillBox(ctx,0,0,vw,vh,"rgba(76,99,124,.12)");
        if(!motion.matches){for(let i=0,n=Math.min(75,Math.ceil(vw*vh/1600));i<n;i++){
          const px=((i*71-t*17)%vw+vw)%vw,py=(i*41+t*(49+i%7))%vh;
          fillBox(ctx,px,py,1,3,"rgba(217,234,240,.42)");fillBox(ctx,px+1,py-2,1,2,"rgba(212,231,246,.31)");
        }}
      }
      catchBar();
    }
    function keyDown(e){
      if(e.defaultPrevented)return;
      if(doorTransit){e.preventDefault();return;}
      if(e.code==="Escape"){
        if(modal()){if(miniPanel){e.preventDefault();closeMini();}return;}
        e.preventDefault();if(inside){if(window.FarmInterior?.isModalOpen?.())interiorCancel=true;else exitHouse();return;}if(fish){fish=null;actionHeld=false;nextHud=0;return;}
        if(seated){stand();return;}close(false);return;
      }
      if(modal())return;
      if(["KeyW","KeyS","KeyA","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)){
        if(inside&&window.FarmInterior?.isModalOpen?.())return;e.preventDefault();keys.add(e.code);if(seated)stand();stop();return;
      }
      if(e.code==="KeyE"||e.code==="Space"||e.code==="Enter"){
        if(e.code!=="KeyE"&&e.target.closest?.("button")&&!fish)return;
        e.preventDefault();if(inside&&window.FarmInterior?.isModalOpen?.()){if(!e.repeat)window.FarmInterior.keyDown?.(e.code);return;}
        if(fish){if(!e.repeat)fishDown();return;}if(!e.repeat)triggerAction();return;
      }
      if(asleep||inside)return;
      if(/^(?:Digit|Numpad)[1-8]$/.test(e.code)){e.preventDefault();selectTool(TOOLS[Number(e.code.slice(-1))-1]);return;}
      if(e.code==="KeyC"&&!e.repeat)selectSeed(Object.keys(FARM_CROPS)[(Object.keys(FARM_CROPS).indexOf(g.selectedSeed)+1)%6]);
      if(e.code==="KeyQ"&&!e.repeat)switchHero();
    }
    function keyUp(e){keys.delete(e.code);if(["Space","KeyE","Enter"].includes(e.code))actionHeld=false;}
    function pointerDown(e){
      if(asleep||doorTransit||modal())return;
      const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)*vw/Math.max(1,r.width),sy=(e.clientY-r.top)*vh/Math.max(1,r.height);
      if(inside){window.FarmInterior?.handlePointerDown?.(sx,sy,vw,vh);return;}
      if(pointer!=null&&pointer!==e.pointerId)return;pointer=e.pointerId;
      try{canvas.setPointerCapture(e.pointerId);}catch{}
      if(fish){fishDown();return;}
      if(seated){stand();return;}
      const q={x:clamp(Math.round(camX)+sx,1,width-1),y:clamp(Math.round(camY)+sy,1,height-1)},[tx,ty]=grid(q);
      if(!mounted&&L.bit("water",tx,ty)&&tapWater(q))return;
      const bed=bedAt(q.x,q.y),opt=mounted?null:(bed>=0?{p:q,run:()=>bedTool(bed,q)}:tileChoice(tx,ty));
      // A chosen watering target owns the tap, even if an animal stands on the plot.
      if(g.tool==="water"&&opt){routePlot(opt);return;}
      const pick=selectNear(targets(),q,true);
      if(pick&&!mounted){routeTarget(pick);return;}
      if(mounted&&dist2(q,pl)<17){dismount();return;}
      if(opt){routePlot(opt);return;}
      walkTo(q);
    }
    function pointerUp(e){if(pointer===e.pointerId){pointer=null;actionHeld=false;}}
    const axes=()=>({
      x:((keys.has("KeyD")||keys.has("ArrowRight"))?1:0)-((keys.has("KeyA")||keys.has("ArrowLeft"))?1:0)+vec.x+extJoy.x,
      y:((keys.has("KeyS")||keys.has("ArrowDown"))?1:0)-((keys.has("KeyW")||keys.has("ArrowUp"))?1:0)+vec.y+extJoy.y
    });
    let wasModal=false,walked=0;
    function frame(ts){
      if(closed||!root.open)return;
      const elapsed=document.hidden?0:Math.min(1,Math.max(0,(ts-(last||ts))/1000));
      const dt=Math.min(.055,elapsed);last=ts;t+=dt;if(!asleep)tickGrowth(elapsed);
      if(asleep){asleep=Math.max(0,asleep-dt);if(!asleep)fadeEl.classList.remove("is-on");}
      tickDoor(dt);const blocked=modal()||!!doorTransit;
      if(!blocked&&!asleep)g.dayClock=Math.min(240,g.dayClock+dt);
      if(blocked&&!wasModal)resetInput();wasModal=blocked;
      if(inside){
        const house=window.FarmInterior, input=axes();
        if(house?.isActive?.()){
          const norm=Math.max(1,Math.hypot(input.x,input.y));
          house.update(asleep||modal()?0:dt,{dx:blocked||asleep?0:input.x/norm,dy:blocked||asleep?0:input.y/norm,
            interactPressed:!blocked&&!asleep&&interiorAction,cancelPressed:!blocked&&interiorCancel});
          if(inside){ctx.imageSmoothingEnabled=false;ctx.save();house.render(ctx,vw,vh,t);ctx.restore();}
        }else exitToYard();
        interiorAction=interiorCancel=false;
      }else{
        if(!asleep&&!blocked){
          updateNpcs(dt);fishingTick(dt);tickCues();
          if(g.boost>0)g.boost=Math.max(0,g.boost-dt);
          if(!fish&&!seated&&!(work&&t<work.until)){
            const ax=axes(),mag=Math.hypot(ax.x,ax.y),speed=mounted?143:76*(g.upgrades.lucky_boots?1.18:1)*(g.boost>0?1.27:1);
            let d=0;
            if(mag>.09){stop();d=walk(pl,ax.x,ax.y,speed*dt,mounted?6:5);}
            else if(pl.route.length)d=follow(pl,dt,speed,()=>{const fn=arrival;arrival=null;if(fn)fn();},mounted?6:5);
            else {pl.frame=0;const cb=arrival;arrival=null;if(cb)cb();}
            if(mounted)Object.assign(horse,{x:pl.x,y:pl.y,dir:pl.dir,frame:pl.frame});
            if(d>0&&!mounted){stepDistance+=d;if(stepDistance>=20){stepDistance%=20;const surface=L.surfaceAt(pl.x,pl.y);playStep(surface);
                if(!motion.matches&&["dirt","grass"].includes(surface))particles.push({x:pl.x-2,y:pl.y,dx:-3,dy:-7,life:.27,color:surface==="dirt"?"#c99e65":"#91a45d"});}}
            checkThreshold(d);
            if(d>0&&!g.tutorialProgress.walked){walked+=d;if(walked>=9)mark("walked");}
          }
        }
        // A route callback can enter the house at the last waypoint and resize the canvas.
        if(!inside){const c=cameraTarget(),k=1-Math.exp(-7*dt);camX+=(c.x-camX)*k;camY+=(c.y-camY)*k;renderYard(dt);}
      }
      drawSunsetFrame();doorFade();if(nextHud<=t){nextHud=t+1/12;syncHud();}positionHint();morning();
      raf=requestAnimationFrame(frame);
    }
    root.dataset.layout=pack?"archive":"classic";root.dataset.people=window.PixelSprites?.drawElderCharacter?"elder":"canonical";root.dataset.farmKeysReady="1";root.dataset.inHouse="false";
    root.tabIndex=-1;
    s.setBeforeClose(()=>{closed=true;cancelAnimationFrame(raf);tickGrowth(0,true);if(inside)exitHouse();listeners.splice(0).forEach(f=>f());HUD?.destroy?.();closeMini();resetInput();save();});
    root.oncancel=e=>{e.preventDefault();if(modal()){if(miniPanel)closeMini();return;}if(inside){if(window.FarmInterior?.isModalOpen?.())interiorCancel=true;else exitHouse();return;}close(false);};
    // Mobile browsers expand touch hit regions near buttons. A finger on a
    // visible plot can otherwise land on the hotbar's padded DIV (and do nothing).
    // Only reclaim taps physically on the canvas; real controls and modals retain input.
    let correctedTap=null;
    observe(root,"pointerdown",e=>{
      if(e.pointerType!=="touch")return;
      if(correctedTap?.id===e.pointerId)correctedTap=null;
      if(e.target===canvas||document.elementFromPoint(e.clientX,e.clientY)!==canvas)return;
      correctedTap={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()};
      e.preventDefault();e.stopImmediatePropagation();pointerDown(e);
    },true);
    observe(root,"click",e=>{
      if(!correctedTap||!e.detail)return;
      const last=correctedTap;
      if((e.pointerId===last.id||e.pointerId==null)&&performance.now()-last.at<1400&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<40){
        correctedTap=null;e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    // The native HUD handles its own events and stops propagation; listen on capture once.
    observe(root,"click",e=>{const b=e.target.closest?.("button");if(!b||b.disabled)return;
      const k=b.dataset.fh;if(["act","action","tool"].includes(k))return;
      play(["back","close","cancel-sleep","exit","yard"].includes(k||b.dataset.role)?"back":
        ["buy-seed","buy-upgrade","confirm-sleep","cook","eat"].includes(k)?"confirm":"click");},true);
    observe(root,"keydown",keyDown);observe(root,"keyup",keyUp);observe(window,"keyup",keyUp);
    observe(window,"blur",resetInput);observe(document,"visibilitychange",()=>{last=0;if(document.hidden){resetInput();tickGrowth(0,true);save();}});
    observe(window,"pagehide",()=>{last=0;tickGrowth(0,true);save();});
    observe(window,"resize",()=>{resize();if(!inside)snapCamera();});
    observe(canvas,"pointerdown",pointerDown);observe(canvas,"pointerup",pointerUp);observe(canvas,"pointercancel",pointerUp);observe(canvas,"lostpointercapture",pointerUp);
    if(HUD){try{head.style.display=foot.style.display=wakeBtn.style.display="none";HUD.mount(root,api);}catch{HUD?.destroy?.();HUD=null;}}
    if(!HUD)fallbackUI();
    if(opts.fromEpilogue&&g.introSeen){asleep=motion.matches ? .35 : 1.05;fadeTitle.textContent="Прошли годы...";fadeSub.textContent="Наша дача";fadeEl.classList.add("is-on");}
    window.FarmInterior?.preload?.();
    resize();snapCamera();save();syncHud();
    if(!g.introSeen)openIntro();else if(!HUD?.isModalOpen?.())root.focus({preventScroll:true});
    raf=requestAnimationFrame(frame);
    return {close:()=>close(false)};
  }
  function garden(storage, done) {
    return openDacha({ storage, onClose: done });
  }

  function syncDachaJoystick(dx, dy) {
    extJoy.x = clamp(Number(dx) || 0, -1, 1);
    extJoy.y = clamp(Number(dy) || 0, -1, 1);
  }

  return {
    has: (idx) => Object.prototype.hasOwnProperty.call(ENCOUNTERS, idx),
    boss,
    garden,
    openDacha,
    syncDachaJoystick,
  };
})();
