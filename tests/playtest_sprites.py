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
      sheet.width=400; sheet.height=240; sheet.style.width="1600px";
      const ctx=sheet.getContext("2d");
      for (let i=0;i<12;i++){
        const x=i%4*100+50, y=Math.floor(i/4)*80+64;
        ctx.save(); ctx.translate(x,y); ctx.scale(.5,.5);
        const doorState=["closed","pass_open","driver_open_dasha_in","both_in"][i-8];
        PixelSprites.drawCar8(ctx,0,0,2,null,i<8?i:0,{people:i<8||i===11,doorState});
        ctx.restore();
        // Each portrait has a single highlight on the hair. Count the two
        // separately so that two copies of the same passenger fail too.
        const data=ctx.getImageData(x-44,y-54,88,60).data;
        const counts=[0,0];
        for(let a=0;a<data.length;a+=4) {
          const rgb=data[a]*65536+data[a+1]*256+data[a+2];
          if(rgb===0x514761) counts[0]++;
          if(rgb===0x986047) counts[1]++;
        }
        const both=i<8||i===11;
        if(counts[0]!==Number(both||i===10)||counts[1]!==Number(both)) errors.push([i,counts]);
      }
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
