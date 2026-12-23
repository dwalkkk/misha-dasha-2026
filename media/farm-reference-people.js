// Source farmer body, trousers, shirts, hair & animation frames. Farm-only.
(()=>{
  'use strict';
  const data={"size":[192,320],"frames":{"misha:0":[0,0],"misha:1":[16,0],"misha:2":[32,0],"misha:6":[48,0],"misha:7":[64,0],"misha:8":[80,0],"misha:12":[96,0],"misha:13":[112,0],"misha:14":[128,0],"misha:25":[144,0],"misha:36":[160,0],"misha:37":[176,0],"misha:38":[0,32],"misha:45":[16,32],"misha:46":[32,32],"misha:48":[48,32],"misha:49":[64,32],"misha:50":[80,32],"misha:51":[96,32],"misha:52":[112,32],"misha:54":[128,32],"misha:55":[144,32],"misha:56":[160,32],"misha:57":[176,32],"misha:58":[0,64],"misha:59":[16,64],"misha:60":[32,64],"misha:61":[48,64],"misha:62":[64,64],"misha:63":[80,64],"misha:64":[96,64],"misha:65":[112,64],"misha:66":[128,64],"misha:67":[144,64],"misha:68":[160,64],"misha:69":[176,64],"misha:70":[0,96],"misha:78":[16,96],"misha:80":[32,96],"misha:82":[48,96],"misha:106":[64,96],"misha:107":[80,96],"misha:113":[96,96],"misha:117":[112,96],"misha:45a":[128,96],"misha:46a":[144,96],"misha:107a":[160,96],"misha:0a":[176,96],"misha:1a":[0,128],"misha:2a":[16,128],"misha:6a":[32,128],"misha:7a":[48,128],"misha:8a":[64,128],"misha:12a":[80,128],"misha:13a":[96,128],"misha:14a":[112,128],"dasha:0":[128,128],"dasha:1":[144,128],"dasha:2":[160,128],"dasha:6":[176,128],"dasha:7":[0,160],"dasha:8":[16,160],"dasha:12":[32,160],"dasha:13":[48,160],"dasha:14":[64,160],"dasha:25":[80,160],"dasha:36":[96,160],"dasha:37":[112,160],"dasha:38":[128,160],"dasha:45":[144,160],"dasha:46":[160,160],"dasha:48":[176,160],"dasha:49":[0,192],"dasha:50":[16,192],"dasha:51":[32,192],"dasha:52":[48,192],"dasha:54":[64,192],"dasha:55":[80,192],"dasha:56":[96,192],"dasha:57":[112,192],"dasha:58":[128,192],"dasha:59":[144,192],"dasha:60":[160,192],"dasha:61":[176,192],"dasha:62":[0,224],"dasha:63":[16,224],"dasha:64":[32,224],"dasha:65":[48,224],"dasha:66":[64,224],"dasha:67":[80,224],"dasha:68":[96,224],"dasha:69":[112,224],"dasha:70":[128,224],"dasha:78":[144,224],"dasha:80":[160,224],"dasha:82":[176,224],"dasha:106":[0,256],"dasha:107":[16,256],"dasha:113":[32,256],"dasha:117":[48,256],"dasha:45a":[64,256],"dasha:46a":[80,256],"dasha:107a":[96,256],"dasha:0a":[112,256],"dasha:1a":[128,256],"dasha:2a":[144,256],"dasha:6a":[160,256],"dasha:7a":[176,256],"dasha:8a":[0,288],"dasha:12a":[16,288],"dasha:13a":[32,288],"dasha:14a":[48,288]}};
  const src=new URL(document.currentScript?.src||document.baseURI);
  const asset=new URL('farm-reference-people.png',src);
  if(src.searchParams.has('v'))asset.searchParams.set('v',src.searchParams.get('v'));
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
  const walk={down:[0,1,0,2,0],up:[12,13,12,14,12],right:[6,7,6,8,6]};
  const actions={
    hoe:{down:[[66,67,68,69,70],[150,40,40,170,75]],right:[[48,49,50,51,52],[100,40,40,220,75]],up:[[36,37,38,63,62],[100,40,40,220,75]]},
    hand:{down:[[54,54,55,56,57,57],[0,100,100,100,100,0]],right:[[58,58,59,60,61,61],[0,100,100,100,100,0]],up:[[62,62,63,64,65,65],[0,100,100,100,100,0]]},
    can:{down:[[54,54,55,25],[0,75,100,500]],right:[[58,58,59,'45a'],[0,75,100,500]],up:[[62,62,63,'46a'],[0,75,100,500]]},
  };
  function actionFrame(tool,dir,elapsed){
    const a=(actions[tool]||actions.hand)?.[dir];if(!a)return null;
    let ms=Math.max(0,Number(elapsed)||0)*1000;
    for(let i=0;i<a[1].length;i++){ms-=a[1][i];if(ms<0)return a[0][i];}
    return a[0].at(-1);
  }
  function frame(who,n){const p=data.frames[who+':'+n];return p?{x:p[0],y:p[1],w:16,h:32}:null;}
  function draw(ctx,who,x,y,dir,pose=0,working=false,sitting=false,lifting=null,mounted=false,tool='hand',workElapsed=0){
    if(!image)return false;
    const d=dir==='left'?'right':dir;
    const a=walk[d]||walk.down;
    const p=(Math.floor(pose)||0)%5;
    let n=a[Math.max(0,p)];
    if(mounted)n=d==='up'?113:d==='right'?106:107;
    else if(sitting)n=d==='up'?113:d==='right'?117:'107a';
    else if(lifting)n=String(n)+'a';
    else if(working)n=actionFrame(tool,d,workElapsed)??(d==='up'?82:d==='right'?80:78);
    const f=frame(who,n);
    if(!f)return false;
    const X=Math.round(x),Y=Math.round(y),flip=dir==='left';
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(!sitting&&!mounted){ctx.fillStyle='rgba(33,23,17,.22)';ctx.beginPath();ctx.ellipse(X,Y+1,6,2.4,0,0,Math.PI*2);ctx.fill();}
    ctx.translate(X,Y);
    if(flip)ctx.scale(-1,1);
    ctx.drawImage(image,f.x,f.y,16,32,-8,-32,16,32);
    ctx.restore();
    if(lifting)window.FarmReferenceObjects?.draw(ctx,'icon:'+lifting,X,Y-30);
    return true;
  }
  window.FarmReferencePeople=Object.freeze({load,draw,frame});
})();
