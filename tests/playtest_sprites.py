"""Render the actual game sprites, including blink and door transitions."""
import base64
import hashlib
import io
import os
from pathlib import Path
from tempfile import gettempdir

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("QA_OUT_DIR", Path(gettempdir()) / "md2026-qa"))


def check_sprites(page):
    page.set_content('<style>body{margin:0;background:#b9c9ae}canvas{image-rendering:pixelated}</style><canvas></canvas>')
    for script in ("pixelkit.js", "sprites.js"):
        page.add_script_tag(path=str(ROOT / script))
    failures = page.evaluate("""() => {
      const sheet = document.querySelector("canvas");
      sheet.width = 32 * 14; sheet.height = 32 * 16;
      sheet.style.width = sheet.width * 3 + 'px';
      const ctx = sheet.getContext("2d", {willReadFrequently:true});
      const errors = [];
      const variants = ["summer", "winter", "autumn", "spring"];
      for (let i=0; i<8; i++) {
        const who = i<4 ? "dasha" : "misha", season=variants[i%4];
        const pants = season==="spring" ? "boots" : "jeans";
        for (const [j,dir] of ["down","left","right","up"].entries()) {
          const light = [];
          for (const [k,frame] of [0,1,2,3,4,0,1].entries()) {
            const x = (7*(j%2)+k)*32, y = (2*i+Math.floor(j/2))*32;
            const t = k<5 ? 1 : (who==="misha" ? 1.94 : 2.64);
            PixelSprites.drawCharacter(ctx,who,x+8,y+6,1,frame,season,false,dir,{pants,t});
            const data = ctx.getImageData(x+9,y+24,14,4).data;
            let sum=0,n=0;
            for(let a=0;a<data.length;a+=4) if(data[a+3]) { sum+=data[a+1]; n++; }
            light.push(Math.round(sum/n));
          }
          if (!light.every(Number.isFinite) || (who==="misha" && Math.max(...light)-Math.min(...light)>24))
            errors.push([who,season,dir,light]);
        }
      }
      return errors;
    }""")
    # Dasha preserves her original v67 poses and playful hip-sway walk everywhere,
    # with clean hands and 5/5 distinct back-view (up) frames across all 4 seasons.
    png = page.locator("canvas").evaluate("c => c.toDataURL().split(',')[1]")
    with Image.open(io.BytesIO(base64.b64decode(png))) as sheet:
        dasha = sheet.crop((0, 0, sheet.width, sheet.height // 2)).convert("RGBA")
        actual_hash = hashlib.sha256(dasha.tobytes()).hexdigest()
        assert actual_hash == (
            "f8a760abd77a90aec4d2967c4eb02dd6f92e7d9e7f6676b37b0ca2797d78937d"
        ), f"Dasha's expected sprite frames changed: {actual_hash}"
        for row_idx, label in ((1, "summer"), (3, "winter"), (5, "autumn_jeans"), (7, "autumn_boots")):
            up_frames = {
                hashlib.sha256(
                    sheet.crop(((7 + k) * 32, row_idx * 32, (8 + k) * 32, (row_idx + 1) * 32)).tobytes()
                ).hexdigest()
                for k in range(5)
            }
            assert len(up_frames) == 5, f"Dasha {label} back-view has duplicate walk/breeze frames: {len(up_frames)}/5"
    page.locator("canvas").screenshot(path=OUT / "walk.png")
    failures += page.evaluate("""() => {
      const sheet = document.querySelector("canvas"), errors=[];
      sheet.width=400; sheet.height=320; sheet.style.width="1600px";
      const ctx=sheet.getContext("2d");
      const cases=[
        [0,"both_in",true],[1,"both_in",true],[2,"both_in",true],[3,"both_in",true],
        [4,"both_in",true],[5,"both_in",true],[6,"both_in",true],[7,"both_in",true],
        [0,"closed",false],[0,"pass_open",false],[0,"driver_open_dasha_in",false],[0,"both_in",true],
        [4,"far_open",false],[4,"near_open_dasha_in",false],
      ];
      for (let i=0;i<cases.length;i++){
        const [dir8,doorState,people]=cases[i];
        const x=i%4*100+50, y=Math.floor(i/4)*80+64;
        ctx.save(); ctx.translate(x,y); ctx.scale(.5,.5);
        PixelSprites.drawCar8(ctx,0,0,2,null,dir8,{people,doorState});
        ctx.restore();
        const img=ctx.getImageData(x-44,y-54,88,60);
        const data=img.data;
        const counts=[0,0];
        let xDasha=-1, xMisha=-1;
        for(let a=0;a<data.length;a+=4) {
          const pxIdx=a>>2, pxX=pxIdx%88;
          const rgb=data[a]*65536+data[a+1]*256+data[a+2];
          if(rgb===0x514761) { counts[0]++; xDasha=pxX; }
          if(rgb===0x986047) { counts[1]++; xMisha=pxX; }
        }
        const isRear=(dir8===5||dir8===6||dir8===7);
        const wantDasha=isRear?0:Number(people||doorState==="driver_open_dasha_in"||doorState==="near_open_dasha_in");
        const wantMisha=isRear?0:Number(people);
        if(counts[0]!==wantDasha||counts[1]!==wantMisha) errors.push(["audi_counts",i,dir8,doorState,counts,[wantDasha,wantMisha]]);
        // In front & 3/4 approach views (dir8 = 1, 2, 3), LHD driver Misha must always sit on screen-right of Dasha
        if(people && (dir8===1||dir8===2||dir8===3) && !(xMisha>xDasha)) errors.push(["audi_lhd_front",dir8,xDasha,xMisha]);
      }
      // Verify all 19 Nano Banana NPC presets render crisp opaque pixels with 0 magenta bleed
      const npcCanvas=document.createElement("canvas");
      npcCanvas.width=64; npcCanvas.height=64;
      const nctx=npcCanvas.getContext("2d", {willReadFrequently:true});
      for (const key of (PixelSprites.NPC_PRESET_KEYS||[])) {
        for (const mode of ["summer","winter","gym"]) {
          nctx.clearRect(0,0,64,64);
          PixelSprites.drawNpcCharacter(nctx,key,32,58,2,0,mode,"down",{noShadow:true});
          const nd=nctx.getImageData(0,0,64,64).data;
          let opaque=0, pink=0;
          for(let a=0;a<nd.length;a+=4){
            if(nd[a+3]>128){
              opaque++;
              if(nd[a]>185 && nd[a+2]>175 && nd[a+1]<95) pink++;
            }
          }
          if(opaque<180 || pink>0) errors.push(["npc",key,mode,opaque,pink]);
        }
      }
      // Regression guards for v79 NPC HSV hair & neck-scarf accuracy (1x scale, footY=31 => sheet y=ly)
      function sampleNpc1x(key, mode, dir="down") {
        const c1=document.createElement("canvas");
        c1.width=32; c1.height=32;
        const x1=c1.getContext("2d", {willReadFrequently:true});
        PixelSprites.drawNpcCharacter(x1,key,16,31,1,0,mode,dir,{noShadow:true});
        return x1.getImageData(0,0,32,32).data;
      }
      const pxAt=(buf,x,y)=>[buf[(y*32+x)*4],buf[(y*32+x)*4+1],buf[(y*32+x)*4+2],buf[(y*32+x)*4+3]];
      const olyaSum=sampleNpc1x("olya","summer");
      if(pxAt(olyaSum,14,9)[0]>120 || pxAt(olyaSum,18,9)[0]>120) errors.push(["olya_bangs_not_dark",pxAt(olyaSum,14,9),pxAt(olyaSum,18,9)]);
      const polinaSum=sampleNpc1x("polina","summer");
      if(pxAt(polinaSum,9,17)[2]>=pxAt(polinaSum,9,17)[0]) errors.push(["polina_hair_tip_blue",pxAt(polinaSum,9,17)]);
      const mamaSum=sampleNpc1x("mama","summer");
      if(pxAt(mamaSum,13,5)[2]>160 || pxAt(mamaSum,19,6)[2]>160) errors.push(["mama_hair_white_speckle",pxAt(mamaSum,13,5),pxAt(mamaSum,19,6)]);
      const vikaSum=sampleNpc1x("vika","summer"), vikaWin=sampleNpc1x("vika","winter");
      if(pxAt(vikaSum,15,14).join(",")!==pxAt(vikaWin,15,14).join(",")) errors.push(["vika_scarf_covers_mouth",pxAt(vikaSum,15,14),pxAt(vikaWin,15,14)]);
      if(pxAt(vikaSum,15,16).join(",")===pxAt(vikaWin,15,16).join(",")) errors.push(["vika_scarf_missing_on_neck",pxAt(vikaWin,15,16)]);
      // Verify all 6 Nano Banana Koroleva boss 48x48 poses + hurtFlash render cleanly with 0 magenta bleed & distinct silhouettes
      const kHashes=new Set();
      for (const [kState, kPose, kFlash] of [
        ["idle","idle_book",false],["idle_alt","idle_alt",false],["windup",null,false],
        ["attack",null,false],["hurt",null,false],["defeated",null,false],["hurt",null,true]
      ]) {
        const kc=document.createElement("canvas");
        kc.width=96; kc.height=96;
        const kx=kc.getContext("2d", {willReadFrequently:true});
        PixelSprites.drawKorolevaBoss(kx,48,92,2,{state:kState,pose:kPose,hurtFlash:kFlash,noShadow:true,t:0});
        const kd=kx.getImageData(0,0,96,96).data;
        let kop=0, kpink=0, ksig=0;
        for(let a=0;a<kd.length;a+=4){
          if(kd[a+3]>128){
            kop++;
            ksig=(ksig*31+kd[a]+kd[a+1]*3+kd[a+2]*7+a)>>>0;
            if(kd[a]>185 && kd[a+2]>175 && kd[a+1]<95) kpink++;
          }
        }
        if(kop<400 || kpink>0) errors.push(["koroleva_pose",kState,kPose,kFlash,kop,kpink]);
        kHashes.add(ksig);
      }
      if(kHashes.size!==7) errors.push(["koroleva_duplicate_poses",kHashes.size]);
      return errors;
    }""")
    page.locator("canvas").screenshot(path=OUT / "audi.png")
    assert not failures, failures


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        check_sprites(browser.new_page(viewport={"width": 1600, "height": 1600}))
        browser.close()
    print("Walk and cabin checks passed", OUT)
