"""Regression for animated gym athletes; sample actual canvas and gym callbacks in Chrome."""
import threading

from playwright.sync_api import sync_playwright
from playtest_map import QuietHandler, ThreadingHTTPServer


def check_exercises(page):
    return page.evaluate("""() => {
      const room = PixelInteriors.get("gym"), S = PixelSprites;
      const frame = document.createElement("canvas");
      frame.width = room.w;
      frame.height = room.h;
      const stage = frame.getContext("2d", {willReadFrequently:true});
      const figure = document.createElement("canvas");
      figure.width = room.w;
      figure.height = room.h;
      const ink = figure.getContext("2d", {willReadFrequently:true});
      const run = S.drawGymNpcExercise;
      const compact = room.drawStudioAthlete;
      const captures = [];
      const errors = [];
      S.drawGymNpcExercise = (ctx, key, x, y, pose) => {
        captures.push({key,x,y,pose});
        run(ctx,key,x,y,pose);
      };
      room.drawStudioAthlete = function(ctx,t,refl) {
        const a = compact.call(this,ctx,t,refl);
        captures.push({key:"katya",...a});
        return a;
      };
      const keys = ["artem", "vika", "denis", "katya"];
      const hands = Object.fromEntries(keys.map(k => [k, new Set()]));
      const joints = Object.fromEntries(keys.map(k => [k, new Set()]));
      const feet = Object.fromEntries(keys.map(k => [k, new Set()]));
      const signature = (im) => {
        let h = 0;
        for (const p of im.data) h = Math.imul(h, 31) + p | 0;
        return h;
      };
      try {
        for (let i=0; i<32; i++) {
          const t = i * 0.25;
          room.drawBackground(stage,t,null);
          room.getDepthObjects(t,null,{}).sort((a,b)=>a.y-b.y).forEach(o=>o.draw(stage));
          const current = captures.splice(0);
          const actual = Object.fromEntries(current.filter(a => a.pose.shadow || a.key!=="katya").map(a => [a.key,a]));
          const reflection = current.find(a => a.key==="katya" && !a.pose.shadow);
          if (!reflection || actual.katya?.pose.dir!=="up" || reflection.pose.dir!=="down" ||
              reflection.x!==actual.katya?.x || JSON.stringify(reflection.pose.arms)!==JSON.stringify(actual.katya?.pose.arms))
            errors.push(["mirror",t]);
          for(const k of keys) {
            const a = actual[k]; if(!a) { errors.push(["missing",k,t]); continue }
            const {x,y,pose}=a;
            hands[k].add(JSON.stringify(pose.arms.map(v=>v.slice(4))));
            joints[k].add(JSON.stringify(pose.arms.map(v=>v.slice(2,4))));
            ink.clearRect(x-50,y-76,100,86);
            if (k === "katya") compact.call(room,ink,t);
            else run(ink,k,x,y,pose);
            const band = k === "denis" ? [x+14,y-11,14,12] : k === "katya" ? [x-14,y,28,2] : [x-20,y-5,40,9];
            const sole = ink.getImageData(...band);
            if(!sole.data.some((v,i)=>i%4===3 && v>0)) errors.push(["missing feet",k,t]);
            feet[k].add(signature(sole));
            if (k === "katya") {
              for(const arm of pose.arms) {
                const upper = Math.hypot(arm[2]-arm[0],arm[3]-arm[1]);
                const lower = Math.hypot(arm[4]-arm[2],arm[5]-arm[3]);
                if(upper<4.7 || upper>7.5 || lower<4 || lower>6.9) errors.push(["stretch proportions",t,upper,lower]);
              }
            } else {
              const hand = pose.arms[1].slice(4), cx = 2*Math.round(x/2) + 2*Math.round(hand[0]/2);
              const cy = 2*Math.round(y/2) + 2*Math.round(hand[1]/2);
              if(!ink.getImageData(cx,cy,1,1).data[3]) errors.push(["missing gripping hand",k,t]);
            }
          }
        }
        // Unoccupied machines must not animate from time alone.
        for(const [method,x] of [["drawLatPulldown",606],["drawPecDeck",668],["drawSeatedRow",762]]) {
          const pose = (t) => {
            stage.clearRect(x-12,294,72,80);
            room[method](stage,x,306,t,false);
            return signature(stage.getImageData(x-12,294,72,80));
          };
          if(pose(0)!==pose(1.7)) errors.push(["unoccupied motion",method]);
        }
      } finally { S.drawGymNpcExercise=run; room.drawStudioAthlete=compact; }
      return {errors,stats:Object.fromEntries(keys.map(k=>[k,[hands[k].size,joints[k].size,feet[k].size]]))};
    }""")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            profile = dict(pw.devices["iPhone 13 landscape"])
            profile.pop("default_browser_type", None)
            profile.update(viewport={"width": 844, "height": 390}, screen={"width": 844, "height": 390})
            page = browser.new_page(**profile)
            page.add_init_script("Object.defineProperty(navigator,'standalone',{configurable:true,value:true})")
            failures = []
            page.on("pageerror", lambda e: failures.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/index.html?story=reset&screen=map", wait_until="networkidle")
            page.wait_for_function("window.__mdBootReady===true")
            if page.evaluate("__mdState().dialogueOpen()"):
                page.keyboard.press("Escape")
            page.wait_for_timeout(600)  # Let the prologue close its floor transition.
            page.evaluate("""() => {
              const door = TrailWorld.spots.find(a=>a.landmark==="gym");
              __mdState().teleport(door.doorX,door.doorY);
            }""")
            page.wait_for_function("__mdState().near==='b-gym' || document.querySelector('#btn-map-action')?.textContent.includes('Войти')")
            page.locator("#btn-map-action").tap()
            page.wait_for_function("__mdState().interior==='gym'", timeout=10000)
            dimensions = page.evaluate("[innerWidth,innerHeight,devicePixelRatio]")
            assert dimensions == [844,390,3], dimensions
            # Observe the real animation loop before deterministic phase sampling.
            page.evaluate("""() => {
              const room=PixelInteriors.get("gym"), orig=room.drawStudioAthlete;
              window._studioLive = new Set();
              room.drawStudioAthlete = function(ctx,t,refl) {
                const state=orig.call(this,ctx,t,refl);
                if(state.pose && !Number.isFinite(refl)) {
                  _studioLive.add(state.pose.arms.flat().map(n=>Math.round(n*2)).join(","));
                }
                return state;
              };
              window._studioUnhook=()=>{room.drawStudioAthlete=orig};
            }""")
            page.wait_for_function("window._studioLive.size >= 5", timeout=7000)
            page.evaluate("window._studioUnhook()")
            result = check_exercises(page)
            assert not result["errors"], result
            for key, (hands, joints, feet) in result["stats"].items():
                assert hands >= 5 and joints >= 5 and feet == 1, (key, result["stats"])
            assert not failures, failures
            print("PASS: gym 32 phases; unique hands/elbows, planted foot bands:", result["stats"])
            browser.close()
    finally:
        server.shutdown()
