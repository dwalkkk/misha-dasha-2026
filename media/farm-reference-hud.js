// Generated native farm HUD. Original mobile sprites and desktop date/clock chrome.
(()=>{
  'use strict';
  const data={"size":[256,95],"frames":{"panel":[0,0,60,60],"clock":[60,0,71,43],"joy":[131,0,37,37],"button":[168,0,33,33],"check":[201,0,20,20],"close":[221,0,20,20],"slot":[0,60,20,20],"slot:selected":[20,60,20,20],"clock:hand":[40,60,7,19],"left":[47,60,20,18],"right":[67,60,20,18],"money":[87,60,65,17],"action":[152,60,16,16],"menu":[168,60,16,16],"energy:bottom":[184,60,12,16],"energy:mid":[196,60,12,16],"energy:top":[208,60,12,16],"water":[0,80,65,15],"slot:empty":[65,80,15,15],"coin":[80,80,9,11],"season":[89,80,12,8],"sun":[101,80,12,8]}};
  const src=new URL(document.currentScript?.src||document.baseURI);
  const asset=new URL('farm-reference-hud.png',src);
  if(src.searchParams.has('v'))asset.searchParams.set('v',src.searchParams.get('v'));
  const frames=Object.create(null),urls=Object.create(null);
  for(const [k,[x,y,w,h]] of Object.entries(data.frames))frames[k]=Object.freeze({x,y,w,h});
  let image,pending;
  function load(){
    if(image)return Promise.resolve(true);
    if(!pending)pending=new Promise(resolve=>{
      const im=new Image();
      im.onload=()=>{if(im.naturalWidth===data.size[0]&&im.naturalHeight===data.size[1])image=im;pending=null;resolve(!!image)};
      im.onerror=()=>{pending=null;resolve(false)};
      im.src=asset.href;
    });
    return pending;
  }
  function frame(k){return frames[k]||null;}
  function draw(ctx,k,x,y,w,h){
    const f=frame(k);if(!image||!f)return false;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,f.x,f.y,f.w,f.h,Math.round(x),Math.round(y),w??f.w,h??f.h);
    ctx.restore();return true;
  }
  function url(k){
    if(urls[k])return urls[k];const f=frame(k);if(!image||!f)return '';
    const c=document.createElement('canvas');c.width=f.w;c.height=f.h;
    draw(c.getContext('2d'),k,0,0);
    return urls[k]=c.toDataURL('image/png');
  }
  function drawPanel(ctx,x,y,w,h,border=8){
    if(!image||w<1||h<1)return false;
    const f=frames.panel;
    const b=Math.max(0,Math.min(border,Math.floor(w/2),Math.floor(h/2)));
    const xp=[0,b,w-b,w],yp=[0,b,h-b,h],u=[0,20,40,60];
    ctx.save();ctx.imageSmoothingEnabled=false;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const dw=xp[j+1]-xp[j],dh=yp[i+1]-yp[i];
      if(dw&&dh)ctx.drawImage(image,f.x+u[j],f.y+u[i],20,20,Math.round(x)+xp[j],Math.round(y)+yp[i],dw,dh);
    }
    ctx.restore();return true;
  }
  window.FarmReferenceHud=Object.freeze({load,draw,frame,url,drawPanel});
})();
