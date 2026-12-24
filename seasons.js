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

  /* ==================== 16×16 BOSS ARENA HELPERS ==================== */
  function drawTileGround(ctx, season) {
    const pals = {
      spring: { base: "#8bc454", mid: "#7cb547", dark: "#699c3a", speck: "#ffb2ce" },
      summer: { base: "#5fa042", mid: "#518f37", dark: "#447a2c", speck: "#ffe275" },
      winter: { base: "#b7cce3", mid: "#a6bdd8", dark: "#8fa8c7", speck: "#eef6ff" },
    };
    const p = pals[season] || pals.spring;
    const sky = season === "winter" ? "#263554" : season === "summer" ? "#7fc4e8" : "#9adbc9";
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 48);
    for (let tx = 0; tx < 26; tx++) {
      const h = 14 + ((tx * 7) % 9);
      ctx.fillStyle = season === "winter" ? "#4b6285" : season === "summer" ? "#3b7032" : "#568a4d";
      ctx.fillRect(tx * 16, 48 - h, 16, h);
      ctx.fillStyle = season === "winter" ? "#d5e4f5" : "#7cb85c";
      ctx.fillRect(tx * 16 + 2, 48 - h - 2, 12, 3);
    }
    ctx.fillStyle = "#5c3b28";
    ctx.fillRect(0, 46, W, 2);
    for (let x = 2; x < W; x += 16) {
      ctx.fillStyle = "#4d2f1e";
      ctx.fillRect(x, 40, 4, 12);
      ctx.fillStyle = "#c9925c";
      ctx.fillRect(x + 1, 41, 2, 10);
    }
    for (let ty = 3; ty < 13; ty++) {
      for (let tx = 0; tx < 26; tx++) {
        const hash = ((tx * 37 + ty * 91) & 15);
        ctx.fillStyle = hash < 5 ? p.mid : hash === 15 ? p.dark : p.base;
        ctx.fillRect(tx * 16, ty * 16, 16, 16);
        if (hash === 2 || hash === 9) {
          ctx.fillStyle = p.dark;
          ctx.fillRect(tx * 16 + 4, ty * 16 + 6, 2, 1);
          ctx.fillRect(tx * 16 + 10, ty * 16 + 11, 2, 1);
        } else if (hash === 7) {
          ctx.fillStyle = p.speck;
          ctx.fillRect(tx * 16 + 7, ty * 16 + 5, 2, 2);
        }
      }
    }
  }

  function drawWindBoss(ctx, stamp, x, y, windDir, t) {
    const bob = Math.round(Math.sin(t * 4) * 2);
    stamp(x - 16, y - 12 + bob, [
      "......oooo......",
      "....oohhhhoo....",
      "...ohmmmmmmho...",
      "..ohmmddddmmho..",
      "..ommdedddemmo..",
      "..ommddddddmmo..",
      "...ohmmmmmmho...",
      "..oommttmmtmoo..",
      ".oomtttttmmttoo.",
      "..ooottmmtttoo..",
      "....ooottttoo...",
      "......ooooo.....",
    ], {
      o: "#1c3b36", h: "#e6fff8", m: "#86e0cb", t: "#4eb59f", d: "#1f3e42", e: "#fff7b8",
    }, 2);
    for (let i = 0; i < 4; i++) {
      const a = t * (2.6 * (windDir || 1)) + i * 1.57;
      ctx.fillStyle = i % 2 ? "#ff95bc" : "#c5f58a";
      ctx.fillRect(Math.round(x + Math.cos(a) * 22), Math.round(y + Math.sin(a) * 10 + bob), 3, 2);
    }
  }

  function drawHeatBoss(ctx, stamp, x, y, pulsing, t) {
    const bob = Math.round(Math.sin(t * 3.6) * 2);
    stamp(x - 16, y - 12 + bob, [
      "......r..r......",
      "...r..rrrr..r...",
      "....rooooooor...",
      "..rrooyyyyoorr..",
      "...ooyhhyhyoo...",
      "..ooyhdyydhyoo..",
      "..ooyyhyyhyyoo..",
      "...ooyyyyyyoo...",
      "..rrooyyyyoorr..",
      "....rooooooor...",
      "...r..rrrr..r...",
      "......r..r......",
    ], {
      r: pulsing ? "#ff4020" : "#d94e26",
      o: "#f58a33", y: "#ffd659", h: "#fff7c4", d: "#421c18",
    }, 2);
  }

  function drawBlizzardBoss(ctx, stamp, x, y, t) {
    const bob = Math.round(Math.sin(t * 3.2) * 2);
    stamp(x - 16, y - 10 + bob, [
      "......i..i......",
      "..i...iiii...i..",
      "...iiobbbboii...",
      "....obllllbo....",
      ".iiobldbbdlboii.",
      "...obllllllbo...",
      "....obbbbbbo....",
      "...iiobbbboii...",
      "..i...iiii...i..",
      "......i..i......",
    ], {
      i: "#d9f0ff", o: "#203052", b: "#5878b8", l: "#9cc4f5", d: "#182238",
    }, 2);
  }

  function drawFlowerItem(stamp, x, y, variant) {
    const cols = [["#ff7eb3", "#ffbcd9"], ["#ffe066", "#fff6b8"], ["#c98cff", "#ecd4ff"]][variant % 3];
    stamp(x - 6, y - 6, [
      "..oo..", ".oPPo.", "oPYYPo", ".oPPo.", "..gg..", ".gggg.",
    ], { o: "#472034", P: cols[0], Y: cols[1], g: "#3f8c3a" }, 2);
  }

  function drawIceItem(stamp, x, y) {
    stamp(x - 6, y - 6, [
      ".oooo.", "oHbbbo", "oHbbbo", "obbbdo", "obdddo", ".oooo.",
    ], { o: "#1f3d5c", H: "#ffffff", b: "#8be0ff", d: "#4aa7db" }, 2);
  }

  function drawStarItem(stamp, x, y, t) {
    const bright = Math.sin(t * 8) > 0;
    stamp(x - 7, y - 6, [
      "...o...", "..oYo..", "ooYHYoo", ".oYYYo.", ".oYoYo.", "o..o..o",
    ], { o: "#523214", Y: "#ffd24d", H: bright ? "#ffffff" : "#fff4b8" }, 2);
  }

  function drawHeartBmp(ctx, x, y, u, filled) {
    stampTo(ctx, x, y, [
      ".oo.oo.",
      "oHoooo.",
      "ooooooo",
      ".ooooo.",
      "..ooo..",
      "...o...",
    ], filled
      ? { o: "#ff4f7a", H: "#ffd6e2" }
      : { o: "#3a2534", H: "#5c3d52" }, u);
  }

  function drawCoupleMini(ctx, x, y, season, facing, frame, invuln) {
    if (invuln > 0 && Math.floor(invuln * 16) % 2 === 0) return;
    if (window.PixelSprites?.drawCharacter) {
      window.PixelSprites.drawCharacter(ctx, "dasha", x - 18, y - 24, 0.9, frame, season, false, facing);
      window.PixelSprites.drawCharacter(ctx, "misha", x - 2, y - 24, 0.9, frame, season, false, facing);
    } else {
      ctx.fillStyle = "#222";
      ctx.fillRect(x - 10, y - 14, 8, 14);
      ctx.fillRect(x + 2, y - 14, 8, 14);
    }
  }

  /* ==================== THREE SEASONAL BOSSES (100% preserved) ==================== */
  function boss(idx, done) {
    const cfg = ENCOUNTERS[idx];
    if (!cfg) { done(false); return; }
    const s = createDialog(cfg.title, done, false);
    const { root, ctx, px, stamp, canvas, foot, status, button, close } = s;

    const keys = { left: false, right: false, up: false, down: false };
    let pointerTarget = null;
    let round = 1;
    let score = 0;
    let hp = 3;
    let playing = false;
    let won = false;
    let t = 0;
    let lastTs = 0;

    const pl = { x: W / 2, y: idx === 11 ? 142 : 168, vx: 0, vy: 0, dir: "up", frame: 0, walkT: 0, dodgeT: 0, dodgeCd: 0, invuln: 0 };
    const wind = { dir: 1, strength: 45, nextDir: -1, telegraphT: 0, shiftTimer: 3.4, items: [], hazards: [], spawnT: 0.5, hazT: 2.1, streaks: [] };
    const heat = { temp: 22, waveState: "safe", waveT: 1.8, strips: [], items: [], spawnT: 0.45, waveCount: 0 };
    const snow = { lanterns: [], stars: [], carryStar: false, waveDir: "right", wavePhase: "calm", waveT: 2.0, wavePos: -60, safeBandY: 112, spawnT: 0.4 };

    function triggerDodge() {
      if (!playing || pl.dodgeCd > 0) return;
      pl.dodgeT = 0.22;
      pl.dodgeCd = 0.85;
      pl.invuln = Math.max(pl.invuln, 0.34);
    }

    function initRound() {
      score = 0;
      hp = 3;
      pl.x = W / 2;
      pl.y = idx === 11 ? 140 : 168;
      pl.dodgeT = 0;
      pl.dodgeCd = 0;
      pl.invuln = 0;
      pointerTarget = null;

      if (idx === 3) {
        wind.dir = round % 2 ? 1 : -1;
        wind.strength = 42 + round * 16;
        wind.nextDir = -wind.dir;
        wind.telegraphT = 0;
        wind.shiftTimer = 3.6 - round * 0.3;
        wind.items = [];
        wind.hazards = [];
        wind.spawnT = 0.35;
        wind.hazT = 2.0;
        wind.streaks = Array.from({ length: 18 }, (_, i) => ({ x: (i * 29) % W, y: 54 + (i * 19) % 130, len: 10 + (i % 3) * 6 }));
      } else if (idx === 6) {
        heat.temp = 20;
        heat.waveState = "safe";
        heat.waveT = 1.6;
        heat.strips = [];
        heat.items = [];
        heat.spawnT = 0.35;
        heat.waveCount = 0;
      } else if (idx === 11) {
        const count = round + 2;
        const spacing = (W - 96) / Math.max(1, count - 1);
        snow.lanterns = Array.from({ length: count }, (_, i) => ({
          x: Math.round(48 + i * spacing),
          y: i % 2 === 0 ? 94 : 158,
          lit: false,
          glow: 0,
        }));
        snow.stars = [];
        snow.carryStar = false;
        snow.wavePhase = "calm";
        snow.waveT = 1.9;
        snow.waveDir = "right";
        snow.safeBandY = 128;
        snow.spawnT = 0.3;
      }
      updateHud();
    }

    function targetCount() {
      return cfg.targets[round - 1] || (round + 3);
    }

    function updateHud() {
      if (idx === 6) {
        status.textContent = `Раунд ${round}/3 · Лёд ${score}/${targetCount()} · ${Math.round(heat.temp)}°C · HP ${hp}/3`;
      } else if (idx === 11) {
        const lit = snow.lanterns.filter((l) => l.lit).length;
        status.textContent = `Раунд ${round}/3 · Звёзды ${score}/${targetCount()} · Огни ${lit}/${snow.lanterns.length} · HP ${hp}/3`;
      } else {
        const arrow = wind.dir > 0 ? "Ветер вправо" : "Ветер влево";
        status.textContent = `Раунд ${round}/3 · Букет ${score}/${targetCount()} · ${arrow} · HP ${hp}/3`;
      }
    }

    function damagePlayer() {
      if (pl.invuln > 0 || !playing) return;
      hp = Math.max(0, hp - 1);
      pl.invuln = 1.05;
      updateHud();
      if (hp <= 0) showPrompt("Повторить раунд", false);
    }

    function scorePoint() {
      score++;
      updateHud();
      if (score >= targetCount()) {
        if (round >= 3) {
          won = true;
          showPrompt("Открыть главу", true);
        } else {
          round++;
          showPrompt("Дальше · раунд " + round, true);
        }
      }
    }

    function showPrompt(label, isPositive) {
      playing = false;
      foot.replaceChildren();
      const b = button(label, () => {
        if (won) return close(true);
        playing = true;
        initRound();
        foot.replaceChildren();
        button("Влево", () => { pl.x = clamp(pl.x - 28, 22, W - 22); });
        if (idx === 11) {
          button("Вверх", () => { pl.y = clamp(pl.y - 24, 72, H - 18); });
          button("Вниз", () => { pl.y = clamp(pl.y + 24, 72, H - 18); });
        }
        button("Рывок", triggerDodge, foot, "primary");
        const msg = document.createElement("span");
        msg.className = "hint-line";
        msg.textContent = cfg.goal;
        foot.append(msg);
        button("Вправо", () => { pl.x = clamp(pl.x + 28, 22, W - 22); });
        root.focus();
      }, foot, isPositive ? "primary" : "");
      b.focus();
    }

    root.addEventListener("keydown", (e) => {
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
      canvas.setPointerCapture(e.pointerId);
      pointerTarget = toCanvas(e);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) pointerTarget = toCanvas(e);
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
          scorePoint();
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
          scorePoint();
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
          if (dark) { dark.lit = true; dark.glow = 1; }
          scorePoint();
          if (!playing) return;
        }
      }
      snow.stars = snow.stars.filter((a) => !a.used && a.life > 0);
      for (const l of snow.lanterns) {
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
          const litList = snow.lanterns.filter((l) => l.lit);
          if (round >= 2 && litList.length > 1) litList[0].lit = false;
          updateHud();
        }
      }
    }

    function drawFrame(now) {
      if (!root.open) return;
      window.__seasonState = {
        idx, round, score, target: targetCount(), hp, playing, won,
        px: pl.x, py: pl.y,
        items: idx === 3 ? wind.items.map((a) => ({ x: a.x, y: a.y }))
          : idx === 6 ? heat.items.map((a) => ({ x: a.x, y: a.y }))
            : snow.stars.map((a) => ({ x: a.x, y: a.y })),
        heatWave: idx === 6 ? { state: heat.waveState, strips: heat.strips, temp: heat.temp } : null,
        snowWave: idx === 11 ? { phase: snow.wavePhase, dir: snow.waveDir, safe: snow.safeBandY } : null,
      };
      const dt = document.hidden ? 0 : Math.min(0.05, Math.max(0, (now - (lastTs || now)) / 1000));
      lastTs = now;
      t += dt;

      if (playing) {
        movePlayer(dt);
        if (idx === 3) stepApril(dt);
        else if (idx === 6) stepJuly(dt);
        else stepDecember(dt);
      }

      const seasonName = idx === 3 ? "spring" : idx === 6 ? "summer" : "winter";
      drawTileGround(ctx, seasonName);

      if (idx === 3) {
        px(16, 152, W - 32, 30, "#c8a97c");
        px(16, 152, W - 32, 2, "#9a7a50");
        for (const st of wind.streaks) px(st.x, st.y, st.len, 2, "rgba(255,255,255,0.45)");
        if (wind.telegraphT > 0) {
          const blink = Math.floor(t * 10) % 2 === 0;
          px(W / 2 - 72, 52, 144, 16, blink ? "rgba(38,68,62,0.9)" : "rgba(70,120,104,0.9)");
          ctx.fillStyle = "#fff6c2";
          ctx.font = '8px "MinecraftPixel", monospace';
          ctx.textAlign = "center";
          ctx.fillText(wind.nextDir > 0 ? "ПОРЫВ ВПРАВО >>>" : "<<< ПОРЫВ ВЛЕВО", W / 2, 63);
        }
        for (const hz of wind.hazards) {
          if (hz.warn > 0) {
            px(hz.x - 10, 48, 20, H - 56, "rgba(255, 92, 68, 0.22)");
            px(hz.x - 4, 52, 8, 8, "#ff5c44");
          } else {
            stamp(hz.x - 6, hz.y - 6, ["..rr..", ".rYYr.", "rYooYr", ".rYYr.", "..rr.."], { r: "#d63229", Y: "#ff9e5e", o: "#471915" }, 2);
          }
        }
        for (const fl of wind.items) drawFlowerItem(stamp, fl.x, fl.y, fl.variant);
        drawWindBoss(ctx, stamp, W / 2 + Math.sin(t * 1.4) * 90, 26, wind.dir, t);
      } else if (idx === 6) {
        for (const st of heat.strips) {
          if (heat.waveState === "warn") {
            const a = 0.16 + 0.16 * Math.abs(Math.sin(t * 12));
            px(st.x0, 50, st.x1 - st.x0, H - 50, `rgba(255, 138, 48, ${a.toFixed(2)})`);
            px(st.x0, 50, st.x1 - st.x0, 3, "#ff7828");
          } else if (heat.waveState === "active") {
            px(st.x0, 50, st.x1 - st.x0, H - 50, "rgba(245, 76, 36, 0.44)");
            for (let wy = 62; wy < H - 10; wy += 24) {
              px(st.x0 + 4, wy + Math.round(Math.sin(t * 9 + wy) * 3), Math.max(4, st.x1 - st.x0 - 8), 2, "rgba(255,228,120,0.65)");
            }
          }
        }
        if (heat.waveState !== "safe") {
          let prev = 0;
          for (const st of heat.strips) {
            if (st.x0 - prev > 10) {
              px(prev, 152, st.x0 - prev, 32, "rgba(118, 218, 255, 0.28)");
              px(prev, 152, st.x0 - prev, 2, "#8be8ff");
            }
            prev = st.x1;
          }
          if (W - prev > 10) {
            px(prev, 152, W - prev, 32, "rgba(118, 218, 255, 0.28)");
            px(prev, 152, W - prev, 2, "#8be8ff");
          }
        }
        px(10, 54, 86, 12, "#24192b");
        const fillW = Math.round((heat.temp / 100) * 82);
        px(12, 56, fillW, 8, heat.temp > 75 ? "#ff4d36" : heat.temp > 45 ? "#ffae3d" : "#6bd9ff");
        for (const ic of heat.items) drawIceItem(stamp, ic.x, ic.y);
        drawHeatBoss(ctx, stamp, W / 2 + Math.cos(t * 1.5) * 96, 26, heat.waveState !== "safe", t);
      } else if (idx === 11) {
        const litRatio = snow.lanterns.length ? snow.lanterns.filter((l) => l.lit).length / snow.lanterns.length : 0;
        const darkAlpha = 0.56 - litRatio * 0.34;
        px(0, 48, W, H - 48, `rgba(14, 22, 46, ${darkAlpha.toFixed(2)})`);
        for (const l of snow.lanterns) {
          if (l.lit) {
            px(l.x - 30, l.y - 22, 60, 44, "rgba(255, 220, 112, 0.22)");
            px(l.x - 16, l.y - 12, 32, 24, "rgba(255, 238, 160, 0.30)");
          } else {
            ctx.strokeStyle = Math.sin(t * 5 + l.x) > 0 ? "#78b8ff" : "#4472b5";
            ctx.lineWidth = 1;
            ctx.strokeRect(l.x - 12, l.y - 12, 24, 24);
          }
          px(l.x - 2, l.y - 14, 4, 16, "#242c40");
          px(l.x - 4, l.y - 18, 8, 6, l.lit ? "#ffe275" : "#495b7d");
          if (l.lit) px(l.x - 2, l.y - 16, 4, 2, "#ffffff");
        }
        if (snow.wavePhase === "warn") {
          const blink = Math.floor(t * 10) % 2 === 0;
          if (snow.waveDir === "down") {
            px(0, 50, W, 12, blink ? "rgba(180,224,255,0.75)" : "rgba(110,168,230,0.45)");
            px(snow.safeBandY - 28, 50, 56, H - 50, "rgba(255, 234, 138, 0.18)");
          } else {
            const ex = snow.waveDir === "right" ? 0 : W - 14;
            px(ex, 50, 14, H - 50, blink ? "rgba(180,224,255,0.85)" : "rgba(110,168,230,0.5)");
            px(0, snow.safeBandY - 28, W, 56, "rgba(255, 234, 138, 0.16)");
          }
          ctx.fillStyle = "#e8f6ff";
          ctx.font = '8px "MinecraftPixel", monospace';
          ctx.textAlign = "center";
          ctx.fillText(snow.waveDir === "right" ? "ВОЛНА СНЕГА >>>" : snow.waveDir === "left" ? "<<< ВОЛНА СНЕГА" : "vvv ВОЛНА СНЕГА vvv", W / 2, 62);
        } else if (snow.wavePhase === "sweep") {
          if (snow.waveDir === "down") {
            px(0, snow.wavePos - 8, Math.max(0, snow.safeBandY - 28), 16, "rgba(225,244,255,0.86)");
            px(snow.safeBandY + 28, snow.wavePos - 8, Math.max(0, W - (snow.safeBandY + 28)), 16, "rgba(225,244,255,0.86)");
          } else {
            px(snow.wavePos - 9, 48, 18, Math.max(0, snow.safeBandY - 28 - 48), "rgba(225,244,255,0.86)");
            px(snow.wavePos - 9, snow.safeBandY + 28, 18, Math.max(0, H - (snow.safeBandY + 28)), "rgba(225,244,255,0.86)");
          }
        }
        for (const st of snow.stars) drawStarItem(stamp, st.x, st.y, t);
        drawBlizzardBoss(ctx, stamp, W / 2 + Math.sin(t * 1.2) * 86, 24, t);
      }

      // Crisp pixel HP hearts on arena top-right
      for (let i = 0; i < 3; i++) {
        drawHeartBmp(ctx, W - 56 + i * 16, 8, 2, i < hp);
      }

      if (pl.dodgeT > 0) px(pl.x - 14, pl.y - 4, 28, 6, "rgba(255, 244, 180, 0.55)");
      drawCoupleMini(ctx, pl.x, pl.y, idx === 11 ? "winter" : "summer", pl.dir, pl.frame, pl.invuln);

      requestAnimationFrame(drawFrame);
    }

    initRound();
    showPrompt(cfg.goal + " · начать", true);
    requestAnimationFrame(drawFrame);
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
  const SHOP = {seeds:Object.entries(FARM_CROPS).map(([id,c])=>({id,name:CROPS[id].name,...c})),
    upgrades:[{id:"watering_can_plus",name:"Большая лейка",price:80},{id:"lucky_boots",name:"Удобные сапоги",price:65},{id:"extra_hen",name:"Ещё одна курица",price:95}]};
  const RECIPES = [
    {id:"carrot_pie",name:"Морковный пирог",ingredients:{carrot:2,milk:1}},
    {id:"strawberry_jam",name:"Клубничный джем",ingredients:{strawberry:2}},
    {id:"herb_omelet",name:"Омлет с травами",ingredients:{egg:1,carrot:1}},
    {id:"pumpkin_soup",name:"Тыквенный суп",ingredients:{pumpkin:1,milk:1}},
    {id:"fish_soup",name:"Уха из пруда",ingredients:{fish:1,carrot:1}}
  ];
  const FISH = {carp:{name:"Карп",price:21},perch:{name:"Окунь",price:16},goldfish:{name:"Золотая рыбка",price:45},trout:{name:"Форель",price:32}};
  const TOOLS = ["hoe","seed","water","hand","rod"];
  const TOOL_NAMES = ["Мотыга","Семена","Лейка","Руки","Удочка"];
  const WALKS = [0,1,0,3], PROGRESS=["walked","hoed","planted","watered","animalOrFish","enteredHouse","slept"];
  const known=(obj,key)=>typeof key==="string"&&Object.hasOwn(obj,key);
  const count=(val,def=0)=>Number.isSafeInteger(val)&&val>=0?Math.min(val,99999999):def;
  const counts=(ids,src={},defaults={})=>Object.fromEntries(ids.map(k=>[k,count(src?.[k],defaults[k]||0)]));
  const dist2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function face(dx,dy,previous="down") {
    if(Math.hypot(dx,dy)<.01)return previous;
    return ["right","down_right","down","down_left","left","up_left","up","up_right"][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
  }
  function stageOf(crop,age) {
    const n=FARM_CROPS[crop]?.days||1;
    return age>=n?3:age>=n*.6?2:age>0?1:0;
  }
  function readFarm(storage) {
    let v={};try{v=JSON.parse(storage.getItem(GARDEN_KEY))||{};}catch{}
    const ids=Object.keys(FARM_CROPS), validCrop=k=>known(FARM_CROPS,k);
    const g={day:Math.max(1,count(v.day,1)),dayClock:clamp(Number(v.dayClock)||0,0,240),coins:count(v.coins),harvest:count(v.harvest),shipped:count(v.shipped),
      beds:Array.from({length:8},(_,i)=>clamp(count(v.beds?.[i]),0,5)),bedCrops:Array.from({length:8},(_,i)=>validCrop(v.bedCrops?.[i])?v.bedCrops[i]:"carrot"),
      bedPlots:[],plots:{},nativePlots:{},cleared:[...new Set((Array.isArray(v.cleared)?v.cleared:[]).filter(i=>Number.isSafeInteger(i)&&i>=0&&i<5200))],
      produce:counts(ids,v.produce),basket:0,seeds:counts(ids,v.seeds,{carrot:6,strawberry:2,sunflower:2,pumpkin:1,blueberry:1,melon:1}),
      resources:{...counts(["eggs","milk","wood","stone"],v.resources),fish:counts(Object.keys(FISH),v.resources?.fish)},
      dishes:counts(RECIPES.map(r=>r.id),v.dishes),upgrades:Object.fromEntries(SHOP.upgrades.map(u=>[u.id,v.upgrades?.[u.id]===true])),
      partnerLocation:v.partnerLocation==="house"?"house":"yard",
      tutorialCounts:counts(PROGRESS,v.tutorialCounts),
      water:count(v.water,MAX_WATER),hero:v.hero==="misha"?"misha":"dasha",weather:v.weather==="rain"?"rain":"sunny",
      tomorrowWeather:v.tomorrowWeather==="rain"?"rain":v.tomorrowWeather==="sunny"?"sunny":(count(v.day,1)%3===1?"rain":"sunny"),
      tutorialProgress:Object.fromEntries(PROGRESS.map(k=>[k,v.tutorialProgress?.[k]===true])),daily:{},debris:{},giftCount:count(v.giftCount),
      boost:clamp(Number(v.boost)||0,0,90),selectedSeed:validCrop(v.selectedSeed)?v.selectedSeed:"carrot",tool:TOOLS.includes(v.tool)?v.tool:"hand"};
    g.water=Math.min(g.water,g.upgrades.watering_can_plus?24:MAX_WATER);
    const total=Object.values(g.produce).reduce((a,b)=>a+b,0);
    // The old basket had no crop IDs. Preserve its count and original sale price, without inventing ingredients.
    g.legacyProduce=count(v.legacyProduce,Math.max(0,count(v.basket,v.shipped!=null?Math.max(0,g.harvest-g.shipped):0)-total));
    g.basket=total+g.legacyProduce;
    const plot=o=>{
      if(!o || !(o.crop===null||validCrop(o.crop)))return null;
      const n=FARM_CROPS[o.crop]?.days||1;
      const age=o.crop?clamp(count(o.age,Math.ceil(clamp(count(o.stage),0,3)*n/3)),0,n):0;
      return {crop:o.crop,age,stage:o.crop?stageOf(o.crop,age):0,watered:!!o.watered||(g.weather==="rain"&&!!o.crop)};
    };
    for(const z of ["plots","nativePlots"]) for(const [k,p] of Object.entries(v[z]||{})){
      if(!/^\d{1,2},\d{1,2}$/.test(k))continue;
      const [x,y]=k.split(",").map(Number);
      if(z==="plots"?(x<19||x>28||y<13||y>18):(x>79||y>64))continue;
      const q=plot(p);if(q)g[z][k]=q;
    }
    for(let i=0;i<8;i++){
      const n=g.beds[i],c=g.bedCrops[i],p=plot(v.bedPlots?.[i]);
      g.bedPlots[i]=p?{...p,legacy:!!v.bedPlots[i].legacy}:n?{crop:c,legacy:true,age:n===5?FARM_CROPS[c].days:n>=3?1:0,stage:n===5?3:n>=3?2:0,watered:n===2||n===4||g.weather==="rain"}:null;
    }
    for(const [k,vv] of Object.entries(v.daily||{}))if(/^(pet:(hen[0-5]|chick[0-2]|cow|cat)|egg|milk)$/.test(k)&&vv===g.day)g.daily[k]=vv;
    for(const [k,vv] of Object.entries(v.debris||{}))if(/^\d{1,2},\d{1,2}$/.test(k)&&["weed","twig","stone"].includes(vv))g.debris[k]=vv;
    return g;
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
    const storage=opts.storage||localStorage, g=readFarm(storage), L=pack?window.FarmLayout.geometry(pack):window.FarmLayout.classic();
    // A live, non-serialized view: a morning wake-up can change this while the room is open.
    Object.defineProperty(g,"partnerInHouse",{get:()=>g.partnerLocation==="house"});
    const {data,points:P,beds:B,field:F,mid}=L, width=data.width*TILE,height=data.height*TILE,art=pack?window.FarmReferenceObjects:null;
    const base=pack?pack.back:bakeDachaGround(), motion=matchMedia("(prefers-reduced-motion: reduce)");
    const grid=p=>[Math.floor(p.x/TILE),Math.floor(p.y/TILE)], safe=(p,accept=()=>true)=>L.nearest(...grid(p),(x,y)=>L.walkable(x,y)&&accept(mid(x,y)),40);
    L.seedResources(new Set(g.cleared));
    const at=(p,dx=0,dy=0)=>({x:p.x+dx,y:p.y+dy}), home=p=>safe(p)||safe(P.spawn);
    const actor=(point,id)=>({...home(point),id,dir:"down",stride:0,frame:0,route:[],moving:false});
    const pl=actor(P.spawn,g.hero),npc=actor(at(P.spawn,-38,15),g.hero==="misha"?"dasha":"misha");
    Object.assign(npc,{pause:2.2,station:0,heart:5,say:0});
    const animals=[],horse=actor(P.horse,"horse"),ducks=P.ducks.map((p,i)=>({...p,dir:i?1:-1}));
    const addAnimal=(kind,id,i)=>{
      const h=kind==="cow"?P.cow:kind==="cat"?P.cat:P.hens,p=kind==="cat"||kind==="cow"?h:at(h,((i%3)-1)*13,Math.floor(i/3)*13);
      animals.push({...actor(p,id),kind,home:h,variant:i%2?"brown":"white",wait:1+i*.36,peck:false});
    };
    for(let i=0;i<4;i++)addAnimal("hen","hen"+i,i);
    for(let i=0;i<3;i++)addAnimal("chick","chick"+i,4+i);
    addAnimal("cow","cow",0);addAnimal("cat","cat",0);
    if(g.upgrades.extra_hen)addAnimal("hen","hen4",6);
    let HUD=window.FarmHUD||null,inside=false,seated=false,mounted=false,asleep=0,t=0,last=0,raf=0,nextHud=0,closed=false;
    let room=null,doorTransit=null,doorLatch=null,afterExit=null,npcReturning=false,stepDistance=0;
    let camX=0,camY=0,vw=1,vh=1,joy=false,arrival=null,pointer=null,actionHeld=false,holdPulse=0,fish=null,feedback=null,work=null;
    const keys=new Set(),vec={x:0,y:0}, particles=[],listeners=[], actionCues=[];
    const initial=g.tool;if(opts.initialTool)g.tool=TOOLS.includes(opts.initialTool)?opts.initialTool:opts.initialTool==="can"?"water":initial;
    try{joy=storage.getItem("md2026_farm_joystick")==="1";}catch{}
    const observe=(node,key,fn,opts)=>{node.addEventListener(key,fn,opts);listeners.push(()=>node.removeEventListener(key,fn,opts));};
    const play=(key,vol,who)=>window.__mdPlaySfx?.(key,vol,who);
    const playStep=surface=>window.__mdPlayStep?.(surface);
    // Tie impacts/rewards to their animation phase, not another immediate play()
    // in the same gesture (mobile media players can otherwise swallow the first sound).
    function cueAfter(seconds,key,volume){actionCues.push({at:t+seconds,key,volume});}
    function tickCues(){for(let i=actionCues.length-1;i>=0;i--)if(actionCues[i].at<=t){
      const c=actionCues.splice(i,1)[0];if(t-c.at<.24)play(c.key,c.volume);
    }}
    function save(){try{storage.setItem(GARDEN_KEY,JSON.stringify(g));}catch{}nextHud=0;}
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
      if(id==="watering_can_plus")g.water=maxWater();save();return ok(u.name+": готово");
    }
    function fishAmount(){return Object.values(g.resources.fish).reduce((a,b)=>a+b,0);}
    const amount=id=>id==="fish"?fishAmount():id==="egg"?g.resources.eggs:id==="milk"?g.resources.milk:g.produce[id]||0;
    function use(id,n){
      if(id==="fish"){for(const k of Object.keys(FISH).sort((a,b)=>FISH[a].price-FISH[b].price)){const take=Math.min(n,g.resources.fish[k]);n-=take;g.resources.fish[k]-=take;if(!n)break;}}
      else if(id==="egg")g.resources.eggs-=n;else if(id==="milk")g.resources.milk-=n;else {g.produce[id]-=n;g.basket-=n;}
    }
    function cookRecipe(id){const r=RECIPES.find(v=>v.id===id);if(!r)return no("Рецепт не найден");
      if(Object.entries(r.ingredients).some(([k,n])=>amount(k)<n))return no("Не хватает ингредиентов");
      for(const [k,n] of Object.entries(r.ingredients))use(k,n);g.dishes[id]++;save();return ok("Готово: "+r.name);
    }
    function eatDish(id){const r=RECIPES.find(v=>v.id===id);if(!r||!g.dishes[id])return no("Этого блюда пока нет");
      g.dishes[id]--;g.boost=90;save();return ok(r.name+" придаёт сил: 90 секунд быстрой ходьбы");
    }
    function gift(id){
      const r=RECIPES.find(v=>v.id===id);
      if(r&&g.dishes[id]>0)g.dishes[id]--;
      else if(known(FARM_CROPS,id)&&g.produce[id]>0){g.produce[id]--;g.basket--;}
      else return no("Угощения в корзинке нет");
      g.giftCount++;play("action_hearts",.15);burst(npc,"#ec6a87",true);save();return ok(partnerName()+": «Как вкусно! Спасибо, что оставил"+(g.hero==="dasha"?"а":"")+" мне кусочек».");
    }
    function talk(){
      play("type_click",undefined,npc.id);
      const dish=RECIPES.find(r=>g.dishes[r.id]>0);
      if(dish){toast(gift(dish.id).message);return;}
      const lines=["Посидим вечером на лавочке?","У колодца прохладно, даже в полдень.","Я придержу корзинку. Что сегодня сажаем?","На крыльце тебя ждёт чашка чая."];
      toast(partnerName()+": «"+lines[npc.say++%lines.length]+"»");npc.route=[];npc.pause=3;npc.dir=face(pl.x-npc.x,pl.y-npc.y);burst(npc,"#ec6a87",true,2);
    }
    // Index tilled plots once; walking the full 80x65 farm must not parse every saved tile each frame.
    const plotChunks=new Map(),chunkKey=(tx,ty)=>Math.floor(tx/8)+","+Math.floor(ty/8);
    function trackPlot(tx,ty,p){
      const k=chunkKey(tx,ty);if(!plotChunks.has(k))plotChunks.set(k,[]);
      plotChunks.get(k).push({x:tx*TILE,y:ty*TILE,p});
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
    const newPlot=()=>({age:0,stage:0,crop:null,watered:g.weather==="rain"});
    function syncBed(i){
      const p=g.bedPlots[i];if(!p?.crop){g.beds[i]=0;return;}
      g.bedCrops[i]=p.crop;
      g.beds[i]=p.stage===3?5:p.stage>=1?(p.watered?4:3):(p.watered?2:1);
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
      const c=FARM_CROPS[id];if(c.regrow){p.age=c.days-c.regrow;p.stage=stageOf(id,p.age);}else{p.crop=null;p.age=p.stage=0;}
      p.watered=g.weather==="rain";p.legacy=false;
      swing("hand",pos,{crop:id});burst(pos,CROPS[id].color);play("farm_harvest");toast("Собрано: "+CROPS[id].name);
    }
    function seed(p){
      if(!g.seeds[g.selectedSeed]){toast("Семян нет. Новые продаются у почтового ящика.");return false;}
      g.seeds[g.selectedSeed]--;p.crop=g.selectedSeed;p.age=p.stage=0;p.legacy=false;p.watered=p.watered||g.weather==="rain";
      play("farm_seed");mark("planted");return true;
    }
    function water(pos,plots){
      const dry=[...new Set(plots)].filter(p=>p&&!p.watered&&p.stage!==3);
      if(!dry.length){toast("Здесь уже достаточно воды");return;}
      if(!g.water){toast("Лейка пуста. Набери воды у колодца или пруда.");return;}
      dry.forEach(p=>{p.watered=true;});g.water--;swing("water",pos);play("farm_water");mark("watered");
    }
    function swing(id,pos,extra={}){
      pl.dir=face(pos.x-pl.x,pos.y-pl.y,pl.dir);pl.frame=0;stop();
      const duration=({hoe:.54,seed:.58,water:.7,hand:.7})[id]||.5;
      work={id,pos:{x:pos.x,y:pos.y},start:t,duration,until:t+duration,...extra};
      if(id==="hoe"){play("whoosh",.12);cueAfter(duration*.46,"farm_hoe",.19);}
    }
    function bedTool(i){
      const b=B[i],pos={x:b.x+b.w/2,y:b.y+b.h-3};let p=g.bedPlots[i];
      if(p?.crop&&p.stage===3&&g.tool==="hand")harvest(p,pos);
      else if((!p||!p.crop)&&(g.tool==="seed"||g.tool==="hand")){p=p||newPlot();if(!seed(p))return;g.bedPlots[i]=p;burst(pos,"#b5d77b");swing("seed",pos);}
      else if(p?.crop&&p.stage!==3&&(g.tool==="water"||g.tool==="hand")){
        const neighbours=[p];
        if(g.upgrades.watering_can_plus&&g.tool==="water")for(const j of [i-1,i+1])if((i>>2)===(j>>2)&&g.bedPlots[j]?.crop)neighbours.push(g.bedPlots[j]);
        water(pos,neighbours);
      }else if(g.tool==="hoe"&&!p?.crop){g.bedPlots[i]=newPlot();mark("hoed");swing("hoe",pos);}
      else{toast(p?.stage===3?"Собери урожай руками":"Выбери семена или лейку");return;}
      B.forEach((_,n)=>syncBed(n));save();
    }
    function clearDebris(tx,ty,kind,spawned){
      if(spawned)delete g.debris[plotAt(tx,ty).key];else{const idx=L.clear(tx,ty);if(idx===null)return false;g.cleared.push(idx);}
      const k=kind==="stone"?"stone":"wood";g.resources[k]++;
      let msg=k==="stone"?"Камень +1":"Древесина +1";
      if(Math.random()<(kind==="weed" ? .38 : .18)){const id=Object.keys(FARM_CROPS)[Math.floor(Math.random()*6)];g.seeds[id]++;msg+=" · Семена: "+CROPS[id].name;}
      if(g.tool!=="hoe")play("pickup");swing(g.tool,mid(tx,ty));burst(mid(tx,ty),"#ba9b69");toast(msg);save();return true;
    }
    function fieldAction(tx,ty){
      const pos=mid(tx,ty),cropbed=bedAt(pos.x,pos.y);if(cropbed>=0){bedTool(cropbed);return;}
      const wild=L.flora.get(ty*data.width+tx),debris=debrisAt(tx,ty);
      if((g.tool==="hoe"||g.tool==="hand")&&(debris||wild))return clearDebris(tx,ty,debris||wild.key,!!debris);
      if(!openSoil(tx,ty))return;
      const {zone,key,p}=plotAt(tx,ty);
      if(g.tool==="hoe"&&!p){zone[key]=newPlot();trackPlot(tx,ty,zone[key]);mark("hoed");swing("hoe",pos);burst(pos,"#b58a62");}
      else if(g.tool==="seed"){if(!p){toast("Сначала вскопай землю мотыгой");return;}if(p.crop){toast("Здесь уже что-то растёт");return;}if(!seed(p))return;swing("seed",pos);burst(pos,"#a4c06b");}
      else if(g.tool==="water"&&p){
        const splash=[p];if(g.upgrades.watering_can_plus){
          const horiz=pl.dir==="up"||pl.dir==="down"||pl.dir.includes("_");
          for(const d of [-1,1])splash.push(plotAt(tx+(horiz?d:0),ty+(horiz?0:d)).p);
        }water(pos,splash);
      }else if(g.tool==="hand"&&p?.crop&&p.stage===3)harvest(p,pos);else return;
      save();
    }
    function dayAdvance(){
      if(asleep>0)return no("Уже наступает утро");
      if(seated)stand();fish=null;resetInput();g.day++;g.dayClock=0;
      const oldRain=g.weather==="rain";g.weather=g.tomorrowWeather;g.tomorrowWeather=Math.random()<.3?"rain":"sunny";
      const grow=p=>{if(!p)return;if(p.crop&&(p.watered||oldRain)){
        if(p.legacy){p.age=p.stage>=1?FARM_CROPS[p.crop].days:1;p.stage=p.stage>=1?3:2;}
        else{p.age=Math.min(FARM_CROPS[p.crop].days,p.age+1);p.stage=stageOf(p.crop,p.age);}
      }p.watered=g.weather==="rain";};
      for(const zone of [g.plots,g.nativePlots])Object.values(zone).forEach(grow);
      g.bedPlots.forEach((p,i)=>{grow(p);syncBed(i);});g.daily={};g.water=maxWater();g.boost=0;scatterDebris();
      // After sleeping together the partner stays indoors until actually walking out later.
      if(inside&&room==="house")g.partnerLocation="house";
      npcReturning=false;npc.route=[];
      g.tutorialProgress.slept=true;g.tutorialCounts.slept++;asleep=motion.matches ? .35 : 1.15;fadeTitle.textContent="День "+g.day;
      fadeSub.textContent=g.weather==="rain"?"Дождь сам напоил грядки":"Утро. В лейке свежая вода.";fadeEl.classList.add("is-on");
      save();return ok("Доброе утро! День "+g.day);
    }
    function care(a){
      const key="pet:"+a.id,first=g.daily[key]!==g.day,prod=a.kind==="cow"?"milk":a.kind==="hen"?"egg":null;
      const replies={hen:"Курочка тихонько заквохтала.",chick:"Цыплёнок прижался к ладони.",cow:"Коровка ласково ткнулась носом.",cat:"Кот замурлыкал."};
      let msg=first?replies[a.kind]:"Сегодня вы уже поздоровались.";
      if(first){g.daily[key]=g.day;swing("hand",a,{pet:true});burst(a,"#e96889",true,3);play("farm_"+(a.kind==="chick"?"hen":a.kind));}
      if(prod&&g.daily[prod]!==g.day){g.daily[prod]=g.day;cueAfter(.34,"pickup");g.resources[prod==="egg"?"eggs":"milk"]++;msg+=prod==="egg"?" В корзинке яйцо.":" В кувшине свежее молоко.";}
      a.route=[];a.wait=2;mark("animalOrFish");toast(msg);save();
    }
    function barnAction(action){
      if(!inside||room!=="barn")return no("Сначала войди в ангар");
      if(action==="pet"){
        if(g.daily["pet:cow"]===g.day)return no("Сегодня вы уже поздоровались.");
        g.daily["pet:cow"]=g.day;play("farm_cow");mark("animalOrFish");return ok("Коровка ласково ткнулась носом.");
      }
      if(action==="milk"){
        if(g.daily.milk===g.day)return no("Молоко уже собрано. Приходи завтра.");
        g.daily.milk=g.day;g.resources.milk++;play("pickup");mark("animalOrFish");return ok("В кувшине свежее молоко.");
      }
      return no("Такого действия здесь нет");
    }
    function collectEgg(){
      if(g.daily.egg===g.day){toast("На сегодня все яйца собраны");return;}
      g.daily.egg=g.day;g.resources.eggs++;mark("animalOrFish");swing("hand",P.coop,{egg:true});play("pickup");burst(P.coop,"#f7e3ab");toast("В гнезде нашлось яйцо");save();
    }
    function ship(){
      let earnings=g.legacyProduce*20,n=g.basket;
      for(const [id,q] of Object.entries(g.produce))earnings+=q*FARM_CROPS[id].sellPrice;
      for(const [id,q] of Object.entries(g.resources.fish)){earnings+=q*FISH[id].price;n+=q;}
      // Leave eggs, milk, materials and cooked dishes in the pantry.
      if(!n){toast("Ящик пуст. Можно отправить урожай и рыбу.");return;}
      g.coins+=earnings;g.shipped+=g.basket;g.basket=g.legacyProduce=0;
      for(const id of Object.keys(g.produce))g.produce[id]=0;for(const id of Object.keys(FISH))g.resources.fish[id]=0;
      burst(P.bin,"#e6c46e");play("farm_ship");toast("Отправлено: "+n+" · +"+earnings+" мон.");save();
    }
    function refill(){if(g.water===maxWater()){toast("Лейка уже полная");return;}g.water=maxWater();swing("water",waterHere(pl)||P.well,{refill:true});play("farm_refill");burst(pl,"#86ddf7");toast("Лейка полная");save();}
    function walkTo(point,done=null,reach=25){
      if(inside||asleep||doorTransit)return;stop();const route=L.path(pl.x,pl.y,point.x,point.y);
      if(!route){toast("Здесь не пройти");return;}
      pl.route=route;arrival=done?()=>{if(dist2(pl,point)<=reach)done();}:null;
      if(!route.length&&arrival){const cb=arrival;arrival=null;cb();}
    }
    function stand(){if(!seated)return;const p=safe(P.bench,q=>q.y>P.seat.y+2);
      if(!p)return;Object.assign(pl,p,{dir:"down"});seated=false;stop();}
    function toggleSeat(){if(seated){stand();return;}if(mounted&&!dismount())return;
      Object.assign(pl,P.seat,{dir:"down"});seated=true;stop();toast("На лавочке тихо. Нажми действие, чтобы встать.");}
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
      stand();if(!dismount())return;
      const q=roomDoor(id);
      // A context tap at the foot of the stairs approaches the same physical threshold as a walk.
      if(dist2(pl,q)>10){walkTo(q,()=>enterRoom(id),9);return;}
      resetInput();fish=null;work=null;actionCues.length=0;pl.dir="up";pl.frame=0;doorLatch=id;
      doorTransit={id,age:0,opened:false};root.dataset.doorTransition="opening";play("room_door_open");nextHud=0;
    }
    const enterHouse=()=>enterRoom("house");
    function tickDoor(dt){
      const tr=doorTransit;if(!tr)return;
      tr.age+=dt;
      if(!tr.opened&&tr.age>=.36){
        // Cross at full black. Clear held input so an E press can't immediately exit again.
        tr.opened=true;resetInput();inside=true;room=tr.id;root.dataset.inHouse="true";
        root.dataset.room=room;root.dataset.doorTransition="entering";resize();
        try{
          window.FarmInterior.enterRoom(room,g,{entryDoorSoundPlayed:true,recipes:RECIPES,getTimeOfDay:timeOfDay,
            partnerInHouse:room==="house"&&g.partnerLocation==="house",onExit:exitToYard,
            onSleep:dayAdvance,onCook:cookRecipe,onEat:eatDish,onGiftPartner:gift,onBarnAction:barnAction,onToast:toast,playSfx:play,playStep});
          if(!window.FarmInterior.isActive())throw Error("room unavailable");
        }catch{window.FarmInterior?.exit?.();exitToYard();toast("Не удалось открыть помещение");return;}
        if(room==="house")mark("enteredHouse");else if(room==="barn")mark("animalOrFish");nextHud=0;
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
        if(f.progress>=1){play("ach");swing("hand",f.aim,{catch:true});g.resources.fish[f.id]++;mark("animalOrFish");toast("Поймана рыба: "+FISH[f.id].name);burst(pl,"#f7cf72");fish=null;actionHeld=false;save();}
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
    function selectTool(id){if(!TOOLS.includes(id)||inside||asleep||doorTransit)return;
      if(g.tool!==id)play("click");
      if(fish&&id!=="rod"){fish=null;actionHeld=false;}stop();g.tool=id;save();
    }
    function selectSeed(id){if(!known(FARM_CROPS,id)||inside)return;g.selectedSeed=id;selectTool("seed");}
    function targets(){
      const target=(kind,p,text,run,hit=p,r=22,priority=0)=>({kind,p,text,run,hit,r,priority});
      const all=[
        target("door",P.door,"Нажми E, чтобы войти в дом",enterHouse,P.doorArt,32,-6),
        target("barnDoor",P.barnDoor,"Нажми E, чтобы войти в ангар",()=>enterRoom("barn"),P.barnArt,26,-6),
        target("bin",P.bin,"Отправить урожай и рыбу",ship,pack?at(P.bin,8,-23):at(P.bin,0,-18)),
        target("mailbox",P.mailbox,"Магазин семян",openShop,at(P.mailbox,0,-24)),
        target("coop",P.coop,"Проверить гнездо",collectEgg,at(P.coop,0,-21),19,-1),
        target("well",P.well,"Набрать воды",refill,at(P.well,0,-23),24),
        target("bench",P.bench,"Сесть на лавочку",toggleSeat,at(P.seat,0,-8),22),
        target("horse",horse,"Сесть верхом",mount,at(horse,0,-10),21),
        target("npc",npc,Object.values(g.dishes).some(n=>n>0)?"Угостить: "+partnerName():"Поговорить: "+partnerName(),talk,at(npc,0,-14),23)];
      if(g.partnerLocation!=="yard")all.splice(all.findIndex(v=>v.kind==="npc"),1);
      for(const a of animals){
        const label={cat:"Погладить кота",cow:g.daily.milk===g.day?"Погладить корову":"Позаботиться о корове",chick:"Погладить цыплёнка",hen:"Погладить курицу"}[a.kind];
        all.push(target("animal",a,label,()=>care(a),at(a,0,a.kind==="cow"?-12:-7),a.kind==="cow"?25:17));
      }
      return all;
    }
    function tileChoice(tx,ty){
      const q=mid(tx,ty),b=bedAt(q.x,q.y),{p}=plotAt(tx,ty),wild=L.flora.get(ty*data.width+tx);
      if(b>=0){
        const bp=g.bedPlots[b];
        if(g.tool==="rod")return null;
        let text="",available=true;
        if(bp?.stage===3){text=g.tool==="hand"?"Собрать: "+CROPS[bp.crop].name:"Урожай созрел. Выбери руки";available=g.tool==="hand";}
        else if(!bp?.crop){
          if(g.tool==="hoe"){text=bp?"Грядка вскопана":"Вскопать грядку";available=!bp;}
          else if(g.tool==="seed"||g.tool==="hand"){available=g.seeds[g.selectedSeed]>0;text=available?"Посадить: "+CROPS[g.selectedSeed].name:"Нужны семена";}
          else {text="Пустая грядка";available=false;}
        }else if(g.tool==="water"||g.tool==="hand"){
          text=bp.watered?"Грядка полита":g.water?"Полить грядку":"Лейка пуста";available=!bp.watered&&g.water>0;
        }else {text="Здесь растёт "+CROPS[bp.crop].name.toLowerCase();available=false;}
        return {p:q,text,available,run:()=>bedTool(b)};
      }
      if(["hoe","hand"].includes(g.tool)&&(debrisAt(tx,ty)||(wild&&["grass","weed","twig","stone","sapling"].includes(wild.key))))return {p:q,text:"Расчистить землю",run:()=>fieldAction(tx,ty)};
      if(!openSoil(tx,ty))return null;
      let text=null;
      if(g.tool==="hoe"&&!p)text="Вскопать землю";
      if(g.tool==="seed"&&p&&!p.crop)text="Посадить: "+CROPS[g.selectedSeed].name;
      if(g.tool==="water"&&p&&!p.watered&&p.stage!==3)text="Полить";
      if(g.tool==="hand"&&p?.crop&&p.stage===3)text="Собрать: "+CROPS[p.crop].name;
      return text?{p:q,text,run:()=>fieldAction(tx,ty)}:null;
    }
    function frontTile(){
      const dx=pl.dir.includes("left")?-1:pl.dir.includes("right")?1:0,dy=pl.dir.includes("up")?-1:pl.dir.includes("down")?1:0;
      return grid(at(pl,dx*13,dy*13));
    }
    function context(){
      if(inside){const v=window.FarmInterior?.getPrompt?.();return v?.available?{text:v.text,run:()=>{interiorAction=true;}}:null;}
      if(seated)return {text:"Встать с лавочки",run:stand};if(mounted)return {text:"Спешиться",run:dismount};
      if(fish)return {text:fish.phase==="wait"?"Ждём поклёвку":fish.phase==="bite"?"Подсечь рыбу":"Удерживай, чтобы поднять шкалу",run:()=>{if(fish?.phase!=="wait"){fishDown();actionHeld=false;holdPulse=.24;}}};
      const door=targets().find(v=>(v.kind==="door"||v.kind==="barnDoor")&&pl.y>=v.p.y-4&&Math.abs(pl.x-v.p.x)<14&&dist2(pl,v.p)<=v.r);
      if(door)return {...door,key:"E",available:true};
      const nearWater=waterHere(pl);
      if(g.tool==="rod"&&nearWater)return {text:"Забросить удочку",run:()=>cast(nearWater)};
      const tile=tileChoice(...frontTile())||tileChoice(...grid(pl));
      if(g.tool!=="hand"&&tile&&tile.available!==false)return tile;
      const direct=targets().filter(v=>dist2(pl,v.p)<=v.r).sort((a,b)=>(dist2(pl,a.p)+a.priority)-(dist2(pl,b.p)+b.priority))[0];
      if(direct)return direct;if(g.tool==="water"&&nearWater)return {text:"Набрать воды",run:refill};return tile;
    }
    let interiorAction=false,interiorCancel=false;
    function triggerAction(){
      if(asleep||doorTransit||HUD?.isModalOpen?.()||miniPanel)return;
      if(inside){interiorAction=true;return;}stop();const c=context();if(c?.available!==false)c?.run();nextHud=0;
    }
    function routeTarget(v){
      if(v.kind==="door"||v.kind==="barnDoor"){v.run();return;}
      if(["animal","npc","horse"].includes(v.kind)){
        if(v.kind==="npc"){npc.route=[];npc.pause=Math.max(3,dist2(pl,npc)/72+1.5);}
        if(v.kind==="animal"){v.p.route=[];v.p.wait=Math.max(3,dist2(pl,v.p)/72+1.5);}
        if(dist2(pl,v.p)<v.r){stop();v.run();return;}
        const {x,y}=v.p,near=safe(at(v.p,0,13),q=>dist2(q,v.p)>=12&&dist2(q,v.p)<=22);
        if(near)walkTo(near,()=>{if(Math.hypot(pl.x-x,pl.y-y)<=26)v.run();});return;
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
      const season=["spring","summer","autumn","winter"][Math.floor((g.day-1)/28)%4];
      return {day:g.day,season,weather:g.weather,tomorrowWeather:g.tomorrowWeather,timeOfDay:timeOfDay(),
        coins:g.coins,water:g.water,maxWater:maxWater(),hero:pl.id,inHouse:inside,room,partnerLocation:g.partnerLocation,
        tutorialCounts:{...g.tutorialCounts},harvest:g.harvest,shipped:g.shipped,giftCount:g.giftCount,tool:g.tool,selectedSeed:g.selectedSeed,seeds:g.seeds,
        basket:{...g.produce,...(g.legacyProduce?{legacy:g.legacyProduce}:{})},dishes:g.dishes,resources:g.resources,upgrades:g.upgrades,
        prompt:{text:p?.text||"",key:p?.key||"E",available:!!p&&(p.available!==false)&&!asleep&&!doorTransit&&fish?.phase!=="wait"},joystickEnabled:joy,
        tutorialProgress:g.tutorialProgress,shopCatalog:SHOP,recipes:RECIPES,fishCatalog:FISH,fishingPhase:fish?.phase||null,boost:g.boost};
    }
    let miniPanel=null,miniKnob=null,miniHint=null,miniJoy=null;
    function fallbackShop(){
      if(miniPanel)return;
      miniPanel=document.createElement("section");miniPanel.className="dacha-places";miniPanel.setAttribute("aria-label","Магазин");
      const heading=document.createElement("h2");heading.textContent="Почтовый каталог";miniPanel.append(heading);
      for(const v of SHOP.seeds)button(v.name+" · "+v.price,()=>toast(buySeed(v.id).message),miniPanel);
      for(const v of SHOP.upgrades)button(v.name+" · "+v.price,()=>toast(buyUpgrade(v.id).message),miniPanel);
      button("Закрыть",closeMini,miniPanel);root.append(miniPanel);
    }
    function closeMini(){miniPanel?.remove();miniPanel=null;}
    function fallbackUI(){
      head.style.display="";foot.style.display="";wakeBtn.style.display="none";foot.replaceChildren();
      for(const [i,id] of TOOLS.entries())button(TOOL_NAMES[i],()=>{
        if(id==="seed"&&g.tool==="seed")selectSeed(Object.keys(FARM_CROPS)[(Object.keys(FARM_CROPS).indexOf(g.selectedSeed)+1)%6]);else selectTool(id);
      },foot,"dacha-tool-btn");
      button("Действие",triggerAction,foot,"dacha-tool-btn");button("Сменить героя",switchHero,foot,"dacha-tool-btn");
      button("Сон",dayAdvance,foot,"dacha-tool-btn");
      miniHint=document.createElement("div");miniHint.className="dacha-hint-pill";root.append(miniHint);
      miniJoy=document.createElement("div");miniJoy.className="dacha-touch";miniJoy.innerHTML='<div class="dacha-joy"><img class="dacha-joy-base" src="media/sprites/ui/mc_joy_base.png" alt=""><img class="dacha-joy-knob" src="media/sprites/ui/mc_joy_knob.png" alt=""></div>';root.append(miniJoy);
      const base=miniJoy.firstChild;miniKnob=base.lastChild;let id=null;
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
        if(miniHint){miniHint.textContent=v.prompt.text;miniHint.hidden=!v.prompt.available;}
        [...foot.querySelectorAll("button")].slice(0,5).forEach((el,i)=>el.setAttribute("aria-pressed",String(g.tool===TOOLS[i])));
      }
    }
    const fadeEl=document.createElement("div");fadeEl.className="dacha-fade";fadeEl.innerHTML='<div class="dacha-fade-title"></div><div class="dacha-fade-sub"></div>';
    const [fadeTitle,fadeSub]=fadeEl.children;root.append(fadeEl);
    function resize(){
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
      a.dir=face(dx,dy,a.dir);a.stride+=d;a.frame=d>.02?WALKS[Math.floor(a.stride/10)%4]:0;return d;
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
      if(g.partnerLocation==="house" && g.dayClock>=18 && g.dayClock<165 && dist2(pl,P.door)>22){
        Object.assign(npc,P.door,{dir:"down",frame:0,route:[],pause:0});
        g.partnerLocation="yard";npcReturning=false;save();
      }
      if(g.partnerLocation==="yard" && g.dayClock>=165){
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
          const q=safe(at(a.home,(Math.floor(Math.random()*5)-2)*TILE,(Math.floor(Math.random()*3)-1)*TILE));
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
    function drawWork(x,y,w,u){
      const q=w.pos,dir=q.x<x-2?-1:q.x>x+2?1:pl.dir.includes("left")?-1:1;
      const hx=x+dir*6,hy=y-14;
      const reach=(ex,ey)=>{pixelLine(hx-dir*2,hy,ex,ey,"#5e3b32",3);
        pixelLine(hx-dir*2,hy,ex,ey,"#d4a27a",2);fillBox(ctx,ex,ey,3,3,"#f4c299");};
      if(w.id==="hoe"){
        // A held overhead silhouette, swift downward stroke and short impact hold.
        const k=clamp((u-.24)/.32,0,1),s=k*k*(3-2*k);
        // Keep a north-facing stroke to one side of the silhouette, then hit the
        // actual target tile rather than always swinging off to the actor's right.
        const above=q.y<y-7&&Math.abs(q.x-x)<9;
        const tipX=clamp(q.x,x-23,x+23)+(above?dir*6:0);
        const tipY=clamp(q.y-2,y-22,y+12),arc=Math.sin(Math.PI*s);
        const tx=x+dir*2+(tipX-x-dir*2)*s+dir*13*arc;
        const ty=y-32+(tipY-y+32)*s-6*arc;
        const gx=hx+dir*(1+3*s),gy=hy-5+7*s+(above?-4*s:0);
        reach(gx,gy);pixelLine(gx,gy,tx,ty,"#49362c",3);pixelLine(gx,gy,tx,ty,"#d8a76a",1);
        const dx=tx-gx,dy=ty-gy,len=Math.max(1,Math.hypot(dx,dy));
        const bx=tx-dir*dy/len*5,by=ty+dir*dx/len*5;
        pixelLine(tx,ty,bx,by,"#37464b",4);pixelLine(tx,ty,bx,by,"#d6e3db",2);
        if(u>.46){const z=(u-.46)/.54;
          if(z<.38){fillBox(ctx,q.x-7,q.y+2,14,2,"#f6cf79");fillBox(ctx,q.x-4,q.y,8,1,"#fff1c0");}
          for(let i=0;i<6;i++){const dx=(i-2.5)*7,px=q.x+dx*z,py=q.y-3-Math.sin(z*Math.PI)*(7+(i%3)*3)+z*3;
            fillBox(ctx,px,py,i%2?3:2,2,i%2?"#67402c":"#a96c3c");if(i%2)fillBox(ctx,px,py,1,1,"#cf965c");}}
      }else if(w.id==="water"){
        const angle=Math.sin(u*Math.PI),gx=hx+dir*2,gy=hy+4+angle*2;reach(gx,gy);
        const can=["..nnn.....",".n...n....","nnnnhhh...","nHhhhhs..n",".Hhhhss.nh",".HHhhsnnh.",".sSSSshn..","..sss....."];
        ctx.save();ctx.translate(Math.round(gx),Math.round(gy));if(dir<0)ctx.scale(-1,1);
        // Pixel tilt in the row offsets rather than rotating a raster into blurred pixels.
        can.forEach((row,i)=>stampTo(ctx,-4+Math.round((i-3)*angle*.33),-6+i,[row],{n:"#354a52",H:"#bde0dc",h:"#75a6b0",s:"#557984",S:"#415d69"}));ctx.restore();
        const sx=gx+dir*8,sy=gy-2,landX=q.x+(q.y<y-7&&Math.abs(q.x-x)<9?dir*5:0);
        if(!w.refill&&u>.15&&u<.91)for(let i=0;i<7;i++){
          const z=((u-.15)*2.1+i/7)%1,px=sx+(landX-sx)*z+dir*7*Math.sin(Math.PI*z),py=sy+(q.y-sy)*z-10*Math.sin(Math.PI*z);
          fillBox(ctx,px,py,2,3,"#4f99bb");fillBox(ctx,px,py,2,1,i%2?"#a8e8f4":"#e6fbf7");}
        if(u>.42){const sh=Math.floor(u*12)%4;fillBox(ctx,q.x-6+sh,q.y+1,4,1,"#a4ced2");fillBox(ctx,q.x+3,q.y-2+sh%2,3,1,"#d4eeea");}
      }else if(w.id==="seed"){
        reach(hx+dir*(2+5*Math.sin(Math.PI*u)),hy+3-Math.sin(Math.PI*u)*3);
        for(let i=0;i<4;i++){const z=clamp((u-i*.06)/.76,0,1);if(z<=0||z>=1)continue;
          const arc=Math.sin(Math.PI*z),px=hx+(q.x-hx)*z+dir*9*arc+(i-1.5)*z*3,py=hy+(q.y-hy)*z-(12+i*2)*arc;
          fillBox(ctx,px,py,3,3,"#825124");fillBox(ctx,px+1,py,2,2,"#ffe096");}
        if(u>.63){const z=(u-.63)/.37;for(let i=0;i<3;i++){const px=q.x-5+i*5,py=q.y-2-4*Math.sin(z*Math.PI+i);
          fillBox(ctx,px-1,py,3,1,"#ffe7a0");fillBox(ctx,px,py-1,1,3,"#ffe7a0");}}
      }else if(w.id==="hand"){
        const z=Math.sin(u*Math.PI);reach(hx+dir*(1+5*z),hy+6*z);
        if(w.crop&&u>.2){const yy=y-29-Math.round(10*Math.sin((u-.2)/.8*Math.PI*.65));
          if(!drawBody("icon:"+w.crop,x,yy))drawCrop(w.crop,3,x,yy,false);}
        if(w.egg||w.catch)stampTo(ctx,x-3,y-30-6*z,w.egg?["..ll..",".lHHl.",".lHwl.","..ll.."]:["..hh..h","hHhhHHh",".hhhh.h"],{l:"#ad8b59",H:"#fff0bc",w:"#e0c599",h:"#6cabb5"});
      }
    }
    function person(a,mode="walk"){
      const riding=mode==="ride",sitting=mode==="seat",x=Math.round(a.x),y=Math.round(a.y),sc=1;
      if(!riding&&!sitting)drawShadow(ctx,x,y,6,2); // Mounted/seated pairs use the horse/bench contact only.
      const act=a===pl&&mode==="walk"&&work&&t<work.until?work:null,u=act?clamp((t-act.start)/act.duration,0,1):0;
      const bend=act?(act.id==="hand"?3:act.id==="hoe"?2:1)*Math.sin(u*Math.PI):0;
      const ps=window.PixelSprites;
      // Elder renderer already lifts its stride frames by one pixel. Legacy sheets need our bounce.
      const feet=y+(riding?-7-(horse.frame===1?1:0):sitting?1:!ps?.drawElderCharacter&&(a.frame===1||a.frame===3)?-1:0)+Math.round(bend);
      ctx.save();
      if(riding||sitting){ctx.beginPath();ctx.rect(x-18,feet-32,36,riding?26:27);ctx.clip();}
      const frame=riding||sitting||act?0:a.frame,opts={t:t+(a===npc ? .7 : 0),noShadow:true};
      const drawX=x-8*sc, drawY=feet-23*sc;
      if(ps?.drawElderCharacter)ps.drawElderCharacter(ctx,a.id,drawX,drawY,sc,frame,a.dir,opts);
      else ps?.drawCharacter(ctx,a.id,drawX,drawY,sc,frame,["spring","summer","autumn","winter"][Math.floor((g.day-1)/28)%4],false,a.dir,opts);
      ctx.restore();
      if(act)drawWork(x,feet,act,u);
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
      const key="crop:"+id+":"+stage,b=bodyFrame(key);
      if(shadow&&stage>=1&&(!b||b.cleaned))drawShadow(ctx,x,y-1,stage===3?4:3,1);
      if(b&&drawBody(key,x,y))return;
      const st=CROPS[id].stages[stage];if(!st)return;
      const scale=stage<2?1:2;stampTo(ctx,x-st.rows[0].length*scale/2,y-st.rows.length*scale,st.rows,st.pal,scale);
    }
    const inView=(p,pad=30)=>p.x>camX-pad&&p.x<camX+vw+pad&&p.y>camY-pad&&p.y<camY+vh+pad;
    function soil(x,y,wet){
      if(art?.draw(ctx,wet?"soil:wet":"soil:dry",x+8,y+16))return;
      fillBox(ctx,x+1,y+1,14,14,wet?"#573e31":"#9d7046");
      for(let j=0;j<3;j++)fillBox(ctx,x+2,y+4+j*4,12,1,wet?"#3f2d27":"#785231");
    }
    function drawGroundCrops(add){
      const one=(x,y,p)=>{if(!inView({x,y}))return;soil(x,y,!!p?.watered);if(p?.crop)add(y+14,()=>drawCrop(p.crop,p.stage,x+8,y+15));};
      const chunk=TILE*8;
      for(let j=Math.max(0,Math.floor((camY-24)/chunk));j<=Math.floor((camY+vh+34)/chunk);j++)
        for(let i=Math.max(0,Math.floor((camX-24)/chunk));i<=Math.floor((camX+vw+24)/chunk);i++)
          for(const cell of plotChunks.get(i+","+j)||[])one(cell.x,cell.y,cell.p);
      B.forEach((b,i)=>{for(let y=b.y;y<b.y+b.h;y+=16)for(let x=b.x;x<b.x+b.w;x+=16)one(x,y,g.bedPlots[i]);});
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
      const rodX=Math.round(pl.x+dir*(9+8*z)),rodY=Math.round(pl.y-24-5*Math.sin(z*Math.PI));
      const hx=pl.x+dir*4,hy=pl.y-12;
      pixelLine(hx,hy,rodX,rodY,"#513a2d",2);pixelLine(hx,hy-1,rodX,rodY,"#ceab69");
      fillBox(ctx,hx-dir*2,hy,4,3,"#d6b187");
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
      // The aiming corners belong on the ground, behind the pair. A white box
      // drawn over their head used to disguise the north-facing tool animations.
      if(!fish&&!mounted&&!seated&&!(work&&work.until>t)&&["hoe","seed","water"].includes(g.tool)){
        const [tx,ty]=frontTile();if(openSoil(tx,ty))for(const dx of [0,1])for(const dy of [0,1]){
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
            ctx.save();if(behind)ctx.globalAlpha=.63;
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
      if(g.partnerLocation==="yard"&&inView(npc))add(npc.y,()=>person(npc));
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
      if(/^Digit[1-5]$/.test(e.code)){e.preventDefault();selectTool(TOOLS[Number(e.code.slice(-1))-1]);return;}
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
      const pick=targets().map(v=>({v,d:dist2(q,v.hit)})).filter(a=>a.d<(["door","barnDoor"].includes(a.v.kind)?18:13)).sort((a,b)=>a.d-b.d)[0]?.v;
      if(pick&&!mounted){routeTarget(pick);return;}
      if(mounted&&dist2(q,pl)<17){dismount();return;}
      const b=bedAt(q.x,q.y);
      if(b>=0&&!mounted){
        const p={x:B[b].x+B[b].w/2,y:B[b].y+B[b].h+3};
        if(dist2(pl,p)<25){stop();bedTool(b);}else walkTo(p,()=>bedTool(b));return;
      }
      const opt=mounted?null:tileChoice(tx,ty);
      if(opt){if(dist2(pl,opt.p)<24){stop();opt.run();}else walkTo(opt.p,opt.run);return;}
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
      const dt=document.hidden?0:Math.min(.055,Math.max(0,(ts-(last||ts))/1000));last=ts;t+=dt;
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
          if(!fish&&!seated&&!(work&&t<work.start+work.duration*.57)){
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
      doorFade();if(nextHud<=t){nextHud=t+1/12;syncHud();}
      raf=requestAnimationFrame(frame);
    }
    root.dataset.layout=pack?"archive":"classic";root.dataset.people=window.PixelSprites?.drawElderCharacter?"elder":"canonical";root.dataset.farmKeysReady="1";root.dataset.inHouse="false";
    if(navigator.maxTouchPoints||innerWidth<901)root.classList.add("has-touch");
    root.tabIndex=-1;
    s.setBeforeClose(()=>{closed=true;cancelAnimationFrame(raf);if(inside)exitHouse();listeners.splice(0).forEach(f=>f());HUD?.destroy?.();closeMini();resetInput();save();});
    root.oncancel=e=>{e.preventDefault();if(modal()){if(miniPanel)closeMini();return;}if(inside){if(window.FarmInterior?.isModalOpen?.())interiorCancel=true;else exitHouse();return;}close(false);};
    // The native HUD handles its own events and stops propagation; listen on capture once.
    observe(root,"click",e=>{const b=e.target.closest?.("button");if(!b||b.disabled)return;
      const k=b.dataset.fh;if(["act","action","tool"].includes(k))return;
      play(["back","close","cancel-sleep","exit","yard"].includes(k||b.dataset.role)?"back":
        ["buy-seed","buy-upgrade","confirm-sleep","cook","eat"].includes(k)?"confirm":"click");},true);
    observe(root,"keydown",keyDown);observe(root,"keyup",keyUp);observe(window,"keyup",keyUp);
    observe(window,"blur",resetInput);observe(document,"visibilitychange",()=>{if(document.hidden){resetInput();save();}});
    observe(window,"resize",()=>{resize();if(!inside)snapCamera();});
    observe(canvas,"pointerdown",pointerDown);observe(canvas,"pointerup",pointerUp);observe(canvas,"pointercancel",pointerUp);observe(canvas,"lostpointercapture",pointerUp);
    if(HUD){try{head.style.display=foot.style.display=wakeBtn.style.display="none";HUD.mount(root,api);}catch{HUD?.destroy?.();HUD=null;}}
    if(!HUD)fallbackUI();
    if(opts.fromEpilogue){asleep=motion.matches ? .35 : 1.05;fadeTitle.textContent="Прошли годы...";fadeSub.textContent="Наша дача";fadeEl.classList.add("is-on");}
    resize();snapCamera();save();syncHud();root.focus({preventScroll:true});raf=requestAnimationFrame(frame);
    return {close:()=>close(false)};
  }
  function garden(storage, done) {
    return openDacha({ storage: storage || localStorage, onClose: done });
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
