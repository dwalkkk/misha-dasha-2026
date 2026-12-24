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
    const phase=t*1.17-x*.0044-y*.0019;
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
      for(let k=0;k<3;k++){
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
  window.WorldWind=Object.freeze({getSway,draw});
})();
