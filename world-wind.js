/* Shared world-space wind for the trail. No timers, audio or DOM overlays:
 * time is the same seconds clock the map uses; leaving the map costs nothing. */
(() => {
  "use strict";
  const W=68,H=31,N=20,LIFE=1.42, atlases=new Map();
  const colors={
    winter:["#c4ddeb","#f4f4e8","#b8d5e5","#fff9e9"],
    spring:["#a8c8bc","#e5efdf","#bd798e","#ffced3"],
    summer:["#99bdae","#dcf0d7","#567b41","#b6d376"],
    autumn:["#c7b497","#f4e4b7","#a96c3e","#f4bd63"],
  };
  let passing=null;
  function getSway(x,y,t) {
    // Nearby crowns share the same travelling front; no per-tree jitter.
    const phase=t*.84-x*.0044-y*.0019;
    const strength=.71+.29*Math.sin(t*.43-x*.0017);
    const base=strength*(.79*Math.sin(phase)+.21*Math.sin(phase*1.83+.58));
    if(!passing)return base;
    const u=(t-passing.start)/LIFE;
    if(u<=0||u>=1)return base;
    // The visible curl adds a short eastward push only to nearby crowns.
    const dx=(x-passing.x-(31+23*u)*passing.scale)/170;
    const dy=(y-62-passing.y-14*passing.scale)/105;
    const local=1-dx*dx-dy*dy;
    if(local<=0)return base;
    const kick=.55*local*local*Math.sin(Math.PI*u)**2;
    return base+(1-base)*kick;
  }
  const lines=[
    [[0,18],[8,17],[16,18],[23,18],[31,16],[39,13],[43,9],[43,5],[40,3],[36,4],[35,7],[37,9],[39,8]],
    [[5,22],[12,21],[20,21],[27,22],[35,21],[41,19],[48,18],[54,19],[58,17],[60,14],[59,11],[56,10],[54,12],[55,14]],
    [[17,24],[25,24],[31,25],[36,28],[40,28],[42,26],[41,24]],
  ];
  // Sample each hand-plotted ribbon by arc length once. Sliding head/tail
  // windows give the curl a distinct draw-in, turn, and lift-off.
  const paths=lines.map(points=>{
    const out=[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]));
      for(let j=0;j<n;j++)out.push([Math.round(a[0]+(b[0]-a[0])*j/n),Math.round(a[1]+(b[1]-a[1])*j/n)]);
    }
    out.push(points[points.length-1]);
    return out;
  });
  const unit=u=>Math.max(0,Math.min(1,u));
  function atlas(season){
    if(atlases.has(season)) return atlases.get(season);
    const c=document.createElement("canvas");c.width=N*W;c.height=H;
    const g=c.getContext("2d");g.imageSmoothingEnabled=false;
    const p=colors[season]||colors.winter;
    for(let f=0;f<N;f++){
      const u=f/(N-1), offset=f*W, tail=unit((u-.38)/.62), head=unit(u/.65);
      const envelope=Math.sin(Math.PI*u)**.65;
      for(let j=0;j<paths.length;j++){
        const path=paths[j],a=Math.ceil(unit(tail*(j===1?.96:1))*path.length);
        const b=Math.floor(unit(head*1.15-j*.10)*path.length);
        for(let i=a;i<b;i++){
          const [x,y]=path[i], end=Math.min(1,(i-a+1)/4,(b-i)/3);
          g.globalAlpha=envelope*end*(j===2?.41:.63);
          g.fillStyle=p[0];g.fillRect(offset+x+2,y,1,1);
          if(j!==2 && i%10<7){
            g.globalAlpha=envelope*end*.58;g.fillStyle=p[1];g.fillRect(offset+x+2,y-1,1,1);
          }
        }
      }
      // Snow can sparkle inside a gust; warm-season leaf shapes come only
      // from autumn tree crowns, not from a screen-space wind ribbon.
      for(let k=0;k<(season==="winter"?3:0);k++){
        const q=u*1.15-k*.10;
        if(q<=0||q>=1)continue;
        const x=offset+Math.round(6+q*(40+5*k)+4*k);
        const y=Math.round(16+(k-1)*7-3*Math.sin(q*7+k));
        g.globalAlpha=Math.min(1,q*6,(1-q)*6)*.91;
        g.fillStyle=p[2];g.fillRect(x,y,2,1);
        g.fillStyle=p[3];g.fillRect(x+(Math.sin(q*9+k)>0?1:0),y-1,1,1);
        if(season==="winter"&&k===1){g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3);}
      }
    }
    atlases.set(season,c);return c;
  }
  const clocks=new WeakMap();
  function draw(ctx,cx,cy,vw,vh,t,seasonAt,calm){
    let st=clocks.get(ctx.canvas);
    if(!st){st={last:t,next:t+6.1,gust:null,seed:0x8192bc37};clocks.set(ctx.canvas,st);}
    if(calm || t<st.last || t-st.last>2){if(passing===st.gust)passing=null;st.last=t;st.next=t+6.1;st.gust=null;return;}
    st.last=t;
    if(t>=st.next){
      const rand=()=>((st.seed=(Math.imul(st.seed,1664525)+1013904223)>>>0)/4294967296);
      const scale=vw<350?1:2;
      const span=Math.max(0,vw-(W+24)*scale);
      const x=Math.round(cx+span*(.12+rand()*.63)),y=Math.round(cy+Math.max(0,vh-H*scale)*(.19+rand()*.57));
      st.gust={x,y,scale,season:seasonAt(x+W*scale/2,y+H*scale/2),start:t};
      passing=st.gust;st.next=t+5+4*rand();
    }
    const a=st.gust;
    if(!a)return;
    const u=(t-a.start)/LIFE;
    if(u>=1){st.gust=null;return;}
    const f=Math.min(N-1,Math.floor(Math.max(0,u)*N));
    const x=Math.round(a.x+(15*u+8*u*u)*a.scale),y=Math.round(a.y-3*Math.sin(u*Math.PI)*a.scale);
    if(x+W*a.scale<cx||x>cx+vw||y+H*a.scale<cy||y>cy+vh)return;
    ctx.drawImage(atlas(a.season),f*W,0,W,H,x,y,W*a.scale,H*a.scale);
  }
  // One persistent autumn weather clock drives ambience, puddles, falling drops, and umbrella.
  // Crossing the border into summer never abruptly deletes or resets the autumn shower!
  function stepRain(r, autumnActive, onFoot, dt, reduced, playerAutumnW) {
    const pW = typeof playerAutumnW === "number" ? playerAutumnW : (autumnActive ? 1 : 0);
    if (autumnActive && !r.clockStarted) {
      r.clockStarted = true;
      r.clock = 0;
      r.next = 2.0;
      r.showers = 0;
      r.raining = false;
    }
    r.inside = pW > 0.5;
    if (autumnActive) {
      r.clock += dt;
      if (r.clock >= r.next) {
        r.raining = !r.raining;
        if (r.raining) r.showers++;
        // Cozy, realistic autumn shower (~80-95s) with ~20-28s dry breaks between showers
        r.next += r.raining ? (86 + 9 * Math.sin(r.showers * 1.6)) : (24 + 4 * Math.cos(r.showers * 2.7));
      }
    }
    const toward = (x, target, speed) => x < target ? Math.min(target, x + dt * speed) : Math.max(target, x - dt * speed);
    const targetLevel = (autumnActive && r.raining) ? 1 : 0;
    r.level = toward(r.level, targetLevel, targetLevel > r.level ? 0.42 : 0.30);

    // Smooth hysteresis for the umbrella so crossing the season edge feels natural, never snappy:
    // keep cover open until the couple walks clearly into dry terrain (pW < 0.24) or rain ends.
    const currentlyCovered = r.open > 0.45;
    const wantsCover = onFoot && (
      currentlyCovered
        ? (pW >= 0.24 && r.level > 0.08)
        : (pW >= 0.44 && (r.raining || r.level > 0.18))
    );
    if (!r.cutsceneDrivingOpen) {
      r.open = reduced ? +wantsCover : toward(r.open, +wantsCover, wantsCover ? 0.85 : 0.46);
    }
    if (!onFoot) r.open = toward(r.open, 0, 2.2);
  }
  const fract=x=>x-Math.floor(x);
  function seed(x,y) {
    let n=Math.imul(x+0x27d4,73856093)^Math.imul(y+0x1656,19349663);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  // Attached to individual deciduous crowns, not a screen-filling leaf filter.
  function fallingLeaves(g,it,t,seasonAt,calm) {
    if(calm || it.season!=="autumn" || it.kind==="pine")return;
    const s=Math.max(1,Math.round(it.s)), h=seed(it.x,it.y), n=s>=3?2:1, alpha=g.globalAlpha;
    g.save();
    for(let i=0;i<n;i++) {
      const ph=fract(t/(4.7+h*2.6)+h*13+i*.5);
      if(ph>.76)continue;
      const u=ph/.76, a=h*21+i*9;
      const x=Math.round(it.x+(Math.sin(a)*8+u*5+Math.sin(u*7+a)*4)*s);
      const y=Math.round(it.y+(-29+u*28+Math.sin(a+u*9)*1.5)*s);
      if(seasonAt(x,y)!=="autumn")continue;
      g.globalAlpha=alpha*Math.min(1,u*12,(1-u)*7);
      const side=Math.sin(a+u*13)>.05;
      g.fillStyle="#96513b";g.fillRect(x,y,side?5:3,2);
      g.fillStyle=i || h>.48?"#edb75f":"#d88245";g.fillRect(x+1,y-2,side?4:2,3);
      g.fillStyle="#f1cc82";g.fillRect(x+2,y-2,1,1);
    }
    g.restore();
  }
  // Deterministic ground depressions: the pool stays put as the camera moves.
  function puddles(g,cx,cy,w,h,t,level,seasonAt,water,calm,seasonWeightAt) {
    if(!(level>.013))return;
    g.save();
    for(let j=Math.floor((cy-12)/108);j<=Math.floor((cy+h+12)/108);j++)
      for(let i=Math.floor((cx-26)/156);i<=Math.floor((cx+w+26)/156);i++){
        const a=seed(i,j),b=seed(j+21,i+37);
        if(seed(i-31,j+16)<.4)continue; // broken clusters, not a row of identical pools
        const x=i*156+Math.floor(25+a*102),y=j*108+Math.floor(18+b*68),r=10+Math.round(b*13);
        const aw=seasonWeightAt ? seasonWeightAt(x,y,"autumn",160) : (seasonAt(x-r,y)==="autumn"&&seasonAt(x+r,y+5)==="autumn"?1:0);
        if(aw<.22||water(x,y,8))continue;
        const edgeA=Math.min(1,(aw-.22)/.58);
        g.globalAlpha=level*.66*edgeA;
        g.fillStyle="#64635b";g.fillRect(x-r+4,y-4,r*2-7,8);g.fillRect(x-r,y-2,r*2,4);
        g.fillStyle="#83949a";g.fillRect(x-r+2,y-2,r*2-5,4);
        g.fillRect(x-r+4,y-4,r+Math.floor(a*6),2);
        g.fillStyle="#b9c1b6";g.fillRect(x-r+4,y-3,r-1,2);g.fillRect(x+1,y+2,r-5,1);
        if(calm)continue;
        const u=fract(t*.88+a*9);if(u>.72)continue;
        const rr=2+Math.floor(u*9),yy=u>.35?2:1;
        g.globalAlpha=level*(1-u/.72)*.89*edgeA;
        g.fillStyle="#d7e4dc";g.fillRect(x-rr,y,2,1);g.fillRect(x+rr-1,y,2,1);
        g.fillRect(x-rr+2,y-yy,Math.max(1,rr*2-3),1);g.fillRect(x-rr+2,y+yy,Math.max(1,rr*2-3),1);
      }
    g.restore();
  }
  const tintStates = new WeakMap();
  function drops(g,cx,cy,w,h,t,level,seasonAt,quality,calm,seasonWeightAt) {
    if(!(level>.013))return;
    const baseAlpha=g.globalAlpha;
    const qScale=quality>=4?1.6:quality>=2?1.22:1;
    const calmScale=calm?1.45:1;
    const autumnW=(x,y,hb)=>seasonWeightAt ? seasonWeightAt(x,y,"autumn",hb) : (seasonAt(x,y)==="autumn"?1:0);
    g.save();
    // Smooth spatial + temporal overcast autumn mood tint — ZERO abrupt snap at the summer/autumn border!
    const wL = autumnW(cx + w * 0.12, cy + h * 0.5, 280);
    const wR = autumnW(cx + w * 0.88, cy + h * 0.5, 280);
    const wT = autumnW(cx + w * 0.5, cy + h * 0.12, 280);
    const wB = autumnW(cx + w * 0.5, cy + h * 0.88, 280);
    const targetTintL = wL * level * 0.105;
    const targetTintR = wR * level * 0.105;
    const targetTintT = wT * level * 0.105;
    const targetTintB = wB * level * 0.105;
    let ts = tintStates.get(g.canvas);
    if (!ts) { ts = { t: t, l: targetTintL, r: targetTintR, top: targetTintT, bot: targetTintB }; tintStates.set(g.canvas, ts); }
    const dtTint = Math.max(0, Math.min(0.1, t - ts.t));
    ts.t = t;
    const blend = Math.min(1, dtTint * 3.2);
    ts.l += (targetTintL - ts.l) * blend;
    ts.r += (targetTintR - ts.r) * blend;
    ts.top += (targetTintT - ts.top) * blend;
    ts.bot += (targetTintB - ts.bot) * blend;
    const maxTint = Math.max(ts.l, ts.r, ts.top, ts.bot);
    if (maxTint > 0.002) {
      const dxTint = Math.abs(ts.r - ts.l);
      const dyTint = Math.abs(ts.bot - ts.top);
      g.globalAlpha = baseAlpha;
      if (dxTint >= dyTint && dxTint > 0.005) {
        const grad = g.createLinearGradient(cx, cy, cx + w, cy);
        grad.addColorStop(0, `rgba(34,54,77,${ts.l.toFixed(4)})`);
        grad.addColorStop(1, `rgba(34,54,77,${ts.r.toFixed(4)})`);
        g.fillStyle = grad;
      } else if (dyTint > 0.005) {
        const grad = g.createLinearGradient(cx, cy, cx, cy + h);
        grad.addColorStop(0, `rgba(34,54,77,${ts.top.toFixed(4)})`);
        grad.addColorStop(1, `rgba(34,54,77,${ts.bot.toFixed(4)})`);
        g.fillStyle = grad;
      } else {
        g.fillStyle = `rgba(34,54,77,${((ts.l + ts.r + ts.top + ts.bot) * 0.25).toFixed(4)})`;
      }
      g.fillRect(cx, cy, w, h);
    }
    // Layer 1: distant finer rain streaks (organically feathered across ~380px autumn/summer border!)
    const tw1=Math.round(74*qScale*calmScale), th1=58;
    const spd1=calm?88:192, drift1=calm?-20:-48;
    const dy1=t*spd1, dx1=t*drift1;
    const l1Alpha = baseAlpha*level*(calm?.36:.52);
    for(let j=Math.floor((cy-dy1-12)/th1);j<=Math.floor((cy+h-dy1+12)/th1);j++)
      for(let i=Math.floor((cx-dx1-12)/tw1);i<=Math.floor((cx+w-dx1+12)/tw1);i++){
        const a=seed(i+19,j-7),b=seed(j+73,i+11);
        const x=2*Math.round((i*tw1+dx1+a*tw1)/2), y=2*Math.round((j*th1+dy1+b*th1)/2);
        const aw=autumnW(x,y,190);
        if(aw<=.02 || (aw<.98 && b>Math.pow(aw,.72)))continue;
        g.globalAlpha=l1Alpha*Math.min(1,aw*1.5);
        g.fillStyle="#89b0c4";g.fillRect(x,y,2,4);
        g.fillStyle="#6c95ab";g.fillRect(x-2,y+4,2,4);
      }
    // Layer 2: foreground crisp Stardew-style diagonal pixel rain streaks
    const tw2=Math.round(56*qScale*calmScale), th2=48;
    const spd2=calm?115:268, drift2=calm?-26:-66;
    const dy2=t*spd2, dx2=t*drift2;
    const l2Alpha = baseAlpha*level*(calm?.58:.86);
    for(let j=Math.floor((cy-dy2-16)/th2);j<=Math.floor((cy+h-dy2+16)/th2);j++)
      for(let i=Math.floor((cx-dx2-16)/tw2);i<=Math.floor((cx+w-dx2+16)/tw2);i++){
        const a=seed(i,j),b=seed(j+51,i-9);
        const x=2*Math.round((i*tw2+dx2+a*tw2)/2), y=2*Math.round((j*th2+dy2+b*th2)/2);
        const aw=autumnW(x,y,190);
        if(aw<=.02 || (aw<.98 && b>Math.pow(aw,.72)))continue;
        g.globalAlpha=l2Alpha*Math.min(1,aw*1.5);
        g.fillStyle="#e2f4fa";g.fillRect(x,y,2,4);
        g.fillStyle="#a8cfde";g.fillRect(x-2,y+4,2,4);
        if(a>.42){g.fillStyle="#7aa7bc";g.fillRect(x-2,y+8,2,4);}
      }
    // Layer 3: tiny animated ground raindrop splashes across autumn terrain
    const sw=Math.round(78*qScale*calmScale), sh=62;
    for(let j=Math.floor((cy-8)/sh);j<=Math.floor((cy+h+8)/sh);j++)
      for(let i=Math.floor((cx-8)/sw);i<=Math.floor((cx+w+8)/sw);i++){
        const a=seed(i+41,j+13),b=seed(j-29,i+61);
        const u=fract(t*(calm?.95:2.1)+a*7.3);
        if(u>.42)continue;
        const x=2*Math.round((i*sw+a*sw)/2), y=2*Math.round((j*sh+b*sh)/2);
        const aw=autumnW(x,y,170);
        if(aw<=.08 || (aw<.98 && b>aw))continue;
        const k=u/.42;
        g.globalAlpha=baseAlpha*level*(1-k)*(calm?.5:.78)*Math.min(1,aw*1.45);
        g.fillStyle="#d9eff7";
        if(k<.35){
          g.fillRect(x,y,2,2);
        }else if(k<.72){
          g.fillRect(x-2,y-2,2,2);g.fillRect(x+2,y-2,2,2);
          g.fillStyle="#9ec3d4";g.fillRect(x-2,y,6,2);
        }else{
          g.fillRect(x-4,y,2,2);g.fillRect(x+4,y,2,2);
        }
      }
    g.restore();
  }
  // Birds cross successive world-space flight lanes, alternating quick wingbeats with long glides.
  function birds(g,cx,cy,w,h,t,seasonAt,calm) {
    if(calm)return;
    const pitch=267, span=738;
    for(let lane=Math.floor((cy-30)/pitch);lane<=Math.floor((cy+h+30)/pitch);lane++){
      const sign=lane%2?1:-1, speed=36+12*seed(lane,3);
      const base=sign*t*speed+span*seed(lane+2,91);
      for(let i=Math.floor((cx-base-30)/span);i<=Math.ceil((cx+w-base+30)/span);i++){
        const a=seed(i+8,lane),x=Math.round(base+i*span);
        if(x<cx-20 || x>cx+w+20)continue;
        const y=Math.round(lane*pitch+57+102*a+14*Math.sin(t*.47+a*12)+5*Math.sin(t*.88+lane));
        const season=seasonAt(x,y);if(season!=="spring"&&season!=="summer")continue;
        const u=fract(t*.27+a), wing=u<.51 ? Math.floor(fract(t*4.3+a*8)*3) : 3;
        const px=(dx,dy,pw,ph,c)=>{g.fillStyle=c;g.fillRect(x+(sign>0?dx:-dx-pw),y+dy,pw,ph);};
        px(-8,0,5,2,"#394a51");px(-6,2,8,2,"#354451");px(-3,0,9,3,"#445968");
        px(3,-2,4,4,"#324450");px(7,-1,2,1,"#d69b58");px(2,2,4,2,"#cfad86");
        if(wing===0){px(-3,-4,4,5,"#36505d");px(-6,-7,4,4,"#425f70");}
        else if(wing===1){px(-6,-2,7,3,"#587181");px(-8,-3,3,2,"#425562");}
        else if(wing===2){px(-3,2,4,4,"#435969");px(-5,5,3,3,"#354653");}
        else{px(-7,-2,8,2,"#607989");px(-10,-3,4,2,"#405562");}
      }
    }
  }
  window.WorldWind=Object.freeze({getSway,draw,stepRain,fallingLeaves,puddles,drops,birds});
})();
