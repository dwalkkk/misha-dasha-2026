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
    // Unified NW -> SE soft shadow (rgba(18, 24, 42, 0.26))
    ctx.fillStyle = "rgba(18, 24, 42, 0.26)";
    const x = Math.round(cx - rx + 1);
    const y = Math.round(cy - ry + 1);
    const w = Math.round(rx * 2);
    const h = Math.round(ry * 2);
    ctx.fillRect(x + 1, y, Math.max(1, w - 2), h);
    if (h >= 3) ctx.fillRect(x, y + 1, w, Math.max(1, h - 2));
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
      if (e.key === "Escape") {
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
     плавная камера, 4 культуры (4 стадии), инструменты, живые животные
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
  // Archive Data/Crops.xnb: field plants advance only on watered nights.
  // The eight story beds deliberately retain their short gift-game progression.
  const FIELD_GROW = {carrot:{days:3},strawberry:{days:8,regrow:4},sunflower:{days:8},pumpkin:{days:13}};
  const CROP_ORDER = ["carrot", "strawberry", "sunflower", "pumpkin"];

  function drawToolIconCanvas(kind, size = 16) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    if(window.FarmReferenceObjects?.draw(g,kind.startsWith("seed:")?kind:"icon:"+kind,8,16))return c;
    if(kind.startsWith("seed:"))kind=kind.slice(5);
    if (kind === "hoe") {
      stampTo(g, 2, 1, [
        ".....MMM",
        "....MmmM",
        "...bb.m.",
        "..bb..m.",
        ".bb.....",
        ".b......",
        "b.......",
      ], { M: "#dce6f2", m: "#7a8da6", b: "#9e6234" }, 2);
    } else if (kind === "seed") {
      stampTo(g, 2, 2, [
        ".ooooo.",
        "oPPPPPo",
        "oPggGPo",
        "oPgGGPo",
        "oPggGPo",
        ".ooooo.",
      ], { o: "#52321b", P: "#f0d29c", g: "#4aa63c", G: "#9ee866" }, 2);
    } else if (kind === "can") {
      stampTo(g, 1, 2, [
        "..bbbb..",
        "b.bBBb..",
        "bbbBBb..",
        ".bBBBBb.",
        ".bBBCCb.",
        "..bbbb..",
      ], { b: "#263f59", B: "#5caee0", C: "#b5ecff" }, 2);
    } else if (kind === "hand") {
      stampTo(g, 2, 1, [
        "..g..g..",
        ".gGGggG.",
        "..oOOo..",
        ".oOrrOo.",
        ".oOOOOo.",
        "..oooo..",
      ], { g: "#3c8532", G: "#78d14f", o: "#b84316", O: "#ff8c2e", r: "#ffc266" }, 2);
    } else {
      const cr = CROPS[kind];
      if (cr) {
        const st = cr.stages[3];
        const oy = Math.max(0, Math.floor((size - st.rows.length * 2) / 2));
        const ox = Math.max(0, Math.floor((size - st.rows[0].length * 2) / 2));
        stampTo(g, ox, oy, st.rows, st.pal, 2);
      }
    }
    return c;
  }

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
  function farmAnimal(ctx, row, phase, x, y, flip = false) {
    const im = farmAnimalAtlas;
    if (!im || !im.complete || im.naturalWidth !== 128 || im.naturalHeight !== 608) return false;
    const X = Math.round(x), Y = Math.round(y);
    ctx.save();
    ctx.translate(X, Y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, (phase & 3) * 32, row * 32, 32, 32, -16, -32, 32, 32);
    ctx.restore();
    return true;
  }
  function farmPose(dir, side, front, back) {
    return dir === "down" ? front : dir === "up" ? back : side;
  }

  function drawCat(ctx, x, y, t) {
    drawShadow(ctx, x, y + 2, 7, 3);
    if (farmAnimal(ctx, 7, Math.floor(t * 1.5), x, y)) return;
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
    drawShadow(ctx, x, y + 1, 6, 2);
    const brown = variant === "brown", side = brown ? 2 : 0;
    const row = peck ? side + 1 : farmPose(dir, side, brown ? 10 : 8, brown ? 11 : 9);
    if (farmAnimal(ctx, row, peck ? Math.floor(t * 2.5 + x) : frame, x, y, dir === "left")) return;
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
    drawShadow(ctx, x, y + 1, 4, 2);
    if (farmAnimal(ctx, farmPose(dir, 4, 12, 13), frame, x, y, dir === "left")) return;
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
    drawShadow(ctx, x, y + 2, 14, 5);
    if (farmAnimal(ctx, farmPose(dir, 6, 14, 15), frame, x, y, dir === "left")) return;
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

  function drawHorse(ctx, x, y, dir, frame, riding, t, rider=null) {
    drawShadow(ctx, x, y + 2, 14, 5);
    const flip = dir === "left";
    const bob = riding && (frame === 1 || frame === 3) ? -1 : 0;
    const drawRider=(who,px,py)=>{
      if(rider)rider(who,px,py,dir,0,false,true,null,true);
      else drawElder(ctx,who,px,py,dir,0,false,true,null);
    };
    if (farmAnimal(ctx, farmPose(dir, 18, 16, 17), frame, x, y, flip)) {
      if (riding) {
        const side = dir === "left" || dir === "right";
        const offset = side ? (flip ? -7 : 7) : 5;
        drawRider("dasha",x-offset,y-(side?17:21)+bob);
        drawRider("misha",x+offset,y-(side?15:14)+bob);
      }
      return;
    }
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
    if (riding) {
      // Cozy elderly couple riding together on horseback!
      drawRider("dasha",x-(flip?-4:4),y-13+bob);
      drawRider("misha",x+(flip?-4:4),y-11+bob);
    }
  }

  function drawDuck(ctx, x, y, t, dir) {
    const bob = Math.round(Math.sin(t * 3 + x * 0.1) * 0.8);
    // Gentle ripple ring
    ctx.fillStyle = "rgba(218, 248, 255, 0.55)";
    ctx.fillRect(Math.round(x - 7), Math.round(y + 1), 14, 1);
    if (farmAnimal(ctx, 5, Math.floor(t * 2.2 + x * 0.02), x, y + bob, dir < 0)) return;
    stampTo(ctx, x - 5, y - 6 + bob, [
      "...gg...",
      "..gGGy..",
      ".oWWWo..",
      "oWWWWWo.",
      ".ooooo..",
    ], { o: "#2c3d47", W: "#f7f3e6", g: "#2f784a", G: "#4cb06b", y: "#f5b83d" }, 1, dir < 0);
  }

  // Original farm portraits: separate nape/profile/front planes, not a mirrored front.
  // Prepared once; the walking loop draws two tiny transparent canvases, not pixel rows per frame.
  const FARM_ELDERS = {
    misha: {
      pal: { o:"#322726", s:"#9c9fa7", S:"#dedfd7", h:"#777e89", p:"#ebbc99", P:"#ffdab7", e:"#392e31", c:"#eee1ca", v:"#915c3a", V:"#ad774f", t:"#545662", d:"#3a2c28" },
      front: ["...ooooo...",".oosSSsso..","osSSssSSso.",".osSssSso..",".opPppPpo..",".opeppepo..","..oppppo..."],
      back:  ["...ooooo...",".oosSSsso..","osSSssSSso.",".osSssSsso.",".ohsssssho.","..ohhhhho..","...occco..."],
      side:  ["...oooo....","..osSSsso..",".osSSssSso.",".ossshpPpo.",".ohshpppeo.","..ohpPpPpo.","...oppppo.."],
      coat: [".ocvVVvco..","occvvvvcco.",".opvvvvpo..",".otttttto.."],
      rearCoat: [".ocVVVvco..","occvVvvcco.",".opvvvvpo..",".otttttto.."],
      profile: ["..ocVVvco..","..ocVvvcco.","..opvvvpo..","..ottttto.."],
    },
    dasha: {
      pal: { o:"#362630", s:"#9ca0ae", S:"#e1e2e6", h:"#777988", p:"#efc3a4", P:"#ffdbba", e:"#21805c", r:"#a5506c", R:"#c67787", a:"#ede3ce", t:"#796474", d:"#47383e" },
      front: ["..oooooo...",".osSSSSso..","osSshssSso.","ossPppPsso.","osseppesoo.",".ospppppo.."],
      back:  ["..oooooo...",".osSSSSso..","osSssSsSso.","osShssssso.","oshhsSSsso.",".ohhoSSoho."],
      side:  ["...ooooo...","..osSSSSo..",".osSSshsso.",".osshpPpeo.","osShhpPPpo.",".ohhoPPpo.."],
      coat: [".orrRarro..","orrrraarro.",".opraarpo..",".orarraao..",".oaaaaaao.."],
      rearCoat: [".orrRRrro..","orrraaarro.",".oprrarpo..",".oraarrao..",".orrrrrro.."],
      profile: ["..orrRrro..","..orraaaro.","..oprraPo..","..orarrao..","..oaaaaao.."],
    },
  };
  const farmElderCache = new Map();
  function drawElder(ctx, who, x, y, dir, frame, working, sitting, liftingCrop) {
    const view = dir === "up" ? "back" : dir === "down" ? "front" : "side";
    const flip = dir === "left";
    const stride = sitting ? 0 : frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const key = [who, dir, stride, Boolean(sitting), Boolean(working)].join("/");
    let icon = farmElderCache.get(key);
    if (!icon) {
      const art = FARM_ELDERS[who], pal = art.pal;
      const { c, g } = makeOffscreen(24, 28);
      const coat = view === "back" ? art.rearCoat : view === "side" ? art.profile : art.coat;
      const rows = art[view].concat(sitting ? coat.slice(0, 3) : coat);
      const top = sitting ? 27 - rows.length * 2 - 2 : 27 - rows.length * 2 - 4 + (working ? 1 : 0);
      stampTo(g, 1, top, rows, pal, 2, flip);
      const ankle = top + rows.length * 2;
      if (sitting) {
        fillBox(g, 5, ankle, 13, 2, pal.t);
      } else {
        for (let k=0; k<2; k++) {
          const phase = k ? stride : -stride;
          const dx = view === "side" ? phase * (flip ? -2 : 2) : 0;
          const lift = phase < 0 ? 1 : 0;
          const lx = 6 + k*7 + dx;
          fillBox(g, lx, ankle-1, 4, 3-lift, pal.t);
          fillBox(g, lx + (flip ? -1 : 0), ankle+2-lift, 5, 2, pal.d);
        }
      }
      farmElderCache.set(key, icon = c);
    }
    if (!sitting) drawShadow(ctx, x, y + 1, 7, 3);
    ctx.drawImage(icon, Math.round(x)-12, Math.round(y)-27);
    if(liftingCrop && window.FarmReferenceObjects?.draw(ctx,"icon:"+liftingCrop,x,y-30)) return;
    if (liftingCrop && CROPS[liftingCrop]) {
      const st = CROPS[liftingCrop].stages[3];
      stampTo(ctx, x - st.rows[0].length, y - 38, st.rows, st.pal, 2);
    }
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
  function openDacha(opts = {}) {
    loadFarmAnimals();
    const s = createDialog("Через 60 лет · Наша дача", opts.onClose, true);
    s.status.textContent = "Открываем ворота…";
    s.root.dataset.layout = "loading";
    // Existing callers receive a synchronously usable close handle even on slow mobile networks.
    let settled = false;
    function enter(pack) {
      if(settled || !s.root.open) return;
      settled = true; clearTimeout(limit);
      startGarden(opts, s, pack);
    }
    const limit = setTimeout(()=>enter(null), 6500);
    const optional=(file,global)=>farmModule(file).then(()=>window[global].load()).catch(()=>false);
    Promise.all([farmModule("farm-layout.js").then(()=>window.FarmLayout.load()),
      farmModule("media/farm-reference-objects.js").then(()=>window.FarmReferenceObjects.load()).then(ok=>{if(ok===false) throw Error("missing farm objects");}),
      optional("media/farm-reference-hud.js","FarmReferenceHud"),optional("media/farm-reference-people.js","FarmReferencePeople")])
      .then(([pack,_,hudReady,peopleReady])=>enter({...pack,hudReady,peopleReady}),()=>enter(null));
    return { close: () => s.close(false) };
  }
  function startGarden(opts, s, pack) {
    const storage = opts.storage || localStorage;
    const fromEpilogue = Boolean(opts.fromEpilogue);
    const { root, ctx, main, foot, wakeBtn, canvas, status, waterFill, button, close, setBeforeClose } = s;
    const layout = pack ? window.FarmLayout.geometry(pack) : null;
    const WW = layout ? pack.data.width*TILE : MAP_TW*TILE;
    const WH = layout ? pack.data.height*TILE : MAP_TH*TILE;
    root.dataset.layout = layout ? "archive" : "classic";
    const objects = layout ? window.FarmReferenceObjects : null;
    const nativeHud=layout && pack.hudReady ? window.FarmReferenceHud : null;
    const nativePeople=layout && pack.peopleReady ? window.FarmReferencePeople : null;
    root.classList.toggle("native-farm-hud",Boolean(nativeHud));
    if(nativePeople)root.dataset.people="archive";

    // Detect touch / compact mode
    const hasTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0 || /[?&]touch=1\b/.test(location.search) || window.innerWidth <= 900;
    if (hasTouch) root.classList.add("has-touch");

    // Load & migrate backwards-compatible save (md2026_garden_v1)
    let g = {
      day: 1,
      harvest: 0,
      beds: Array(8).fill(0),
      bedCrops: Array(8).fill("carrot"),
      plots: {},
      nativePlots: {},
      cleared: [],
      water: MAX_WATER,
      shipped: 0,
      coins: 0,
      basket: 0,
    };
    try {
      const raw = JSON.parse(storage.getItem(GARDEN_KEY) || "null");
      if (raw && Array.isArray(raw.beds) && raw.beds.length === 8 && raw.beds.every((v) => Number.isInteger(v) && v >= 0 && v <= 5)) {
        g.day = Number.isInteger(raw.day) && raw.day >= 1 ? raw.day : 1;
        g.harvest = Number.isInteger(raw.harvest) && raw.harvest >= 0 ? raw.harvest : 0;
        g.beds = raw.beds.slice();
        if(Array.isArray(raw.cleared))g.cleared=[...new Set(raw.cleared.filter(v=>Number.isSafeInteger(v)&&v>=0&&v<5200))];
        if (Array.isArray(raw.bedCrops) && raw.bedCrops.length === 8) {
          g.bedCrops = raw.bedCrops.map((c) => (CROPS[c] ? c : "carrot"));
        }
        for (const zone of ["plots","nativePlots"]) {
          const values = raw[zone];
          if (!values || typeof values !== "object") continue;
          for (const [k,v] of Object.entries(values)) {
            if (!/^\d{1,2},\d{1,2}$/.test(k) || !v || !(v.crop === null || Object.hasOwn(CROPS,v.crop))) continue;
            const crop=v.crop||null,stage=clamp(Math.trunc(Number(v.stage)||0),0,3);
            // Keep old ripe plants ripe; an old intermediate stage keeps its proportional progress.
            const days=crop ? FIELD_GROW[crop].days : 1;
            g[zone][k]={crop,stage,watered:Boolean(v.watered),
              age:Number.isSafeInteger(v.age) ? clamp(v.age,0,days) : Math.ceil(stage*days/3)};
          }
        }
        if (Number.isInteger(raw.water)) g.water = clamp(raw.water, 0, MAX_WATER);
        if (Number.isInteger(raw.shipped) && raw.shipped >= 0) g.shipped = raw.shipped;
        if (Number.isInteger(raw.coins) && raw.coins >= 0) g.coins = raw.coins;
        // Pre-basket saves tracked all harvest and shipments independently.
        const unshipped = Math.max(0, g.harvest - g.shipped);
        g.basket = Number.isSafeInteger(raw.basket)
          ? clamp(raw.basket, 0, unshipped)
          : (Number.isSafeInteger(raw.shipped) ? unshipped : 0);
      }
    } catch {}

    function saveGarden() {
      try { storage.setItem(GARDEN_KEY, JSON.stringify(g)); } catch {}
    }
    saveGarden();
    setBeforeClose(saveGarden);

    if(layout) layout.seedResources(new Set(g.cleared));
    const groundBuf = layout ? pack.back : bakeDachaGround();

    // Key landmark coordinates (in 768x448 art-px)
    const BED_POS = layout ? layout.beds : Array.from({ length: 8 }, (_, i) => ({
      x: 300 + (i % 4) * 36,
      y: 126 + Math.floor(i / 4) * 34,
      w: 32,
      h: 24,
    }));
    const BENCH = layout ? layout.points.bench : { x: 8 * TILE, y: 11 * TILE };          // (128, 176)
    const WELL = layout ? layout.points.well : { x: 15 * TILE + 12, y: 12 * TILE + 12 }; // (252, 204)
    const DOOR = layout ? layout.points.door : { x: 10 * TILE + 46, y: 8 * TILE + 14 };  // (206, 142)
    const BIN = layout ? layout.points.bin : { x: 18 * TILE + 7, y: 8 * TILE + 16 };    // (295, 144)
    const MAILBOX = layout ? layout.points.mailbox : { x: 10 * TILE + 2, y: 9 * TILE + 12 };// (162, 156)
    const CAT = layout ? layout.points.cat : { x: 10 * TILE + 28, y: 8 * TILE + 8 };    // (188, 136)

    const ACTIONS = ["Посадить", "Полить", "Полито", "Полить", "Полито", "Собрать"];

    // Static decorative trees & bushes (sorted by Y for proper 3/4 overlap!)
    const TREES = layout ? [] : [
      { x: 40, y: 74, k: "pine" }, { x: 82, y: 76, k: "oak" }, { x: 124, y: 72, k: "apple" },
      { x: 312, y: 60, k: "pine" }, { x: 356, y: 58, k: "orange" }, { x: 416, y: 62, k: "pine" },
      { x: 468, y: 58, k: "oak" }, { x: 642, y: 68, k: "pine" }, { x: 686, y: 72, k: "apple" }, { x: 728, y: 68, k: "pine" },
      // Blossom tree shading the cozy bench!
      { x: 104, y: 164, k: "blossom" },
      // Fruit orchard & perimeter framing
      { x: 46, y: 164, k: "orange" }, { x: 48, y: 268, k: "apple" }, { x: 84, y: 348, k: "pine" },
      { x: 168, y: 382, k: "oak" }, { x: 256, y: 392, k: "pine" }, { x: 368, y: 388, k: "apple" },
      { x: 486, y: 386, k: "orange" }, { x: 604, y: 368, k: "pine" }, { x: 696, y: 294, k: "oak" },
      { x: 702, y: 186, k: "orange" }, { x: 716, y: 394, k: "pine" },
    ];
    const BUSHES = layout ? [] : [
      { x: 146, y: 148, b: true }, { x: 274, y: 128, b: false }, { x: 466, y: 152, b: true },
      { x: 492, y: 222, b: false }, { x: 132, y: 260, b: true }, { x: 220, y: 268, b: false },
      { x: 656, y: 224, b: true }, { x: 468, y: 332, b: true },
    ];
    const LILIES = layout ? [] : [
      { x: 528, y: 228, f: true }, { x: 598, y: 254, f: false }, { x: 546, y: 270, f: false }, { x: 618, y: 226, f: true },
    ];

    // Keep poultry feet out of the coop footprint; the roof/ramp is scenery, not walkable ground.
    // The west strip and south apron are connected, so a blocked diagonal can slide round the corner.
    const insideHenHouse = (x, y) => layout ? layout.solid(x,y) : x > 520 && y < 117;
    // Living animals AI
    const animals = [
      { kind: "hen", v: "white", x: 496, y: 108, tx: 520, ty: 112, dir: "right", wt: 1.4, peck: false, frame: 0 },
      { kind: "hen", v: "brown", x: 544, y: 118, tx: 512, ty: 122, dir: "left", wt: 2.1, peck: true, frame: 0 },
      { kind: "hen", v: "white", x: 562, y: 125, tx: 548, ty: 126, dir: "left", wt: 0.9, peck: false, frame: 0 },
      { kind: "hen", v: "brown", x: 486, y: 126, tx: 516, ty: 104, dir: "right", wt: 1.7, peck: false, frame: 0 },
      { kind: "chick", x: 512, y: 118, tx: 524, ty: 122, dir: "right", wt: 0.7, frame: 0 },
      { kind: "chick", x: 534, y: 119, tx: 544, ty: 118, dir: "left", wt: 1.1, frame: 0 },
      { kind: "chick", x: 554, y: 124, tx: 536, ty: 116, dir: "right", wt: 1.3, frame: 0 },
      { kind: "cow", x: 518, y: 318, tx: 552, ty: 322, dir: "right", wt: 2.5, frame: 0 },
    ];
    const horse = { x: 146, y: 292, dir: "right", frame: 0, walkT: 0, mounted: false };
    const ducks = [
      { x: 558, y: 244, dir: 1, ph: 0 },
      { x: 594, y: 262, dir: -1, ph: 2.1 },
    ];

    const FIELD_ORIGIN = layout ? layout.field : {tx:19,ty:13};
    if (layout) {
      const {mid,nearest,walkable,points} = layout;
      animals.forEach((a,i)=>{
        const land=a.kind==="cow"?points.cow:points.hens;
        const p=nearest(Math.floor(land.x/TILE)+(i%3)-1,Math.floor(land.y/TILE)+Math.floor(i/3),walkable);
        Object.assign(a,{...p,tx:p.x,ty:p.y});
      });
      Object.assign(horse, points.horse);
      ducks.forEach((d,i)=>Object.assign(d,points.ducks[i]));
    }
    // Particles (hearts, splashes, dust, sparkles, smoke, petals, coins)
    let particles = [];
    let smoke = [];
    let petals = Array.from({ length: 12 }, (_, i) => ({
      x: 70 + (i * 19) % 100,
      y: 120 + (i * 13) % 60,
      vx: 6 + (i % 3) * 3,
      vy: 8 + (i % 2) * 4,
      ph: i * 1.1,
    }));

    function spawnParticles(x, y, col, count = 8, kind = "spark") {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y - 4,
          vx: (Math.random() - 0.5) * (kind === "dust" ? 20 : 38),
          vy: kind === "heart" ? (-20 - Math.random() * 14) : kind === "dust" ? (-8 - Math.random() * 10) : (-22 - Math.random() * 28),
          col,
          kind,
          life: kind === "heart" ? 1.1 : 0.55 + Math.random() * 0.3,
          maxLife: kind === "heart" ? 1.1 : 0.85,
        });
      }
    }

    // Player state
    const pl = {
      x: layout ? layout.points.spawn.x : 268,
      y: layout ? layout.points.spawn.y : 164,
      dir: "right",
      frame: 0,
      walkT: 0,
      target: null,
      pendingBed: -1,
      pendingAction: null,
      workT: 0,workDuration:0,workTool:"hand",
      liftCrop: null,
      liftT: 0,
    };

    let activeTool = opts.initialTool || "hand"; // "hoe" | "seed" | "can" | "hand"
    function renderFarmer(who,x,y,dir,frame,working,sitting,lifting,mounted=false){
      if(nativePeople?.draw(ctx,who,x,y,dir,frame,working,sitting,lifting,mounted,working?pl.workTool:activeTool,Math.max(0,pl.workDuration-pl.workT)))return;
      drawElder(ctx,who,x,y,dir,frame,working,sitting,lifting);
    }
    function beginWork(tool,t=.4){
      pl.workTool=tool;pl.workDuration=pl.workT=nativePeople?({hoe:.475,can:.675,hand:.4,seed:.4}[tool]||t):t;
    }
    let activeSeed = "carrot";
    let seated = false;
    let admiring = false;
    let duskBlend = 0;
    let sleeping = false;
    let binLidT = 0, binFrame = 0, binPhase = 0;
    let toastTimer = null;

    // Camera state (smooth follow + hard clamp)
    let viewW = 422, farmLead = .68;
    let viewH = 195;
    let pixelScale = 2;
    let camX = 81;
    let camY = 55;

    const keys = { left: false, right: false, up: false, down: false };
    const touchJoy = { x: 0, y: 0, id: null, cx: 0, cy: 0 };

    const mkCanvas=(w,h,cls)=>{
      const c=document.createElement("canvas"); c.width=w;c.height=h;c.className=cls||"";
      c.setAttribute("aria-hidden","true");return c;
    };
    function hudGraphic(key,w,h,cls="farm-ui-art") {
      const f=nativeHud?.frame(key),c=mkCanvas(f?.w||w||16,f?.h||h||16,cls);
      const g=c.getContext("2d");g.imageSmoothingEnabled=false;
      if(f)nativeHud.draw(g,key,0,0,c.width,c.height);
      return c;
    }
    const addHudIcon=(el,key)=>{el.append(hudGraphic(key));el.classList.add("farm-icon");};
    let nativeDate,nativeMoney,nativeWater,harvestNumber,inventoryMenu;
    if(nativeHud) {
      // Numeric UI is live garden state; never substitute fictitious money or energy.
      const badge=s.head.querySelector(".dacha-badge");
      badge.classList.add("native-clock");
      status.classList.add("farm-sr");
      badge.querySelector("b").classList.add("farm-sr");
      badge.querySelector(".dacha-water-meter").classList.add("farm-sr");
      const dateBox=document.createElement("div");dateBox.className="native-calendar";
      dateBox.append(hudGraphic("clock",71,43,"native-calendar-art"));
      const hand=hudGraphic("clock:hand",7,19,"native-clock-hand");dateBox.append(hand);
      const sun=hudGraphic("sun",12,8,"native-clock-sun");dateBox.append(sun);
      const season=hudGraphic("season",12,8,"native-clock-season");dateBox.append(season);
      const phase=document.createElement("span");phase.className="native-time";phase.textContent="Утро";dateBox.append(phase);
      nativeDate=document.createElement("span");nativeDate.className="native-date";
      dateBox.append(nativeDate);
      const goldBox=document.createElement("div");goldBox.className="native-gold";
      goldBox.append(hudGraphic("money",65,17,"native-gold-art"));
      nativeMoney=document.createElement("span");nativeMoney.className="native-money";goldBox.append(nativeMoney);
      badge.append(dateBox,goldBox);
      if(nativeHud.url?.("panel"))root.style.setProperty("--farm-panel",`url("${nativeHud.url("panel")}")`);
      if(nativeHud.url?.("slot"))root.style.setProperty("--farm-slot",`url("${nativeHud.url("slot")}")`);
      const meter=document.createElement("div");meter.className="native-water";
      const waterIcon=drawToolIconCanvas("can",16);
      waterIcon.className="native-water-art";meter.append(waterIcon);
      const amount=document.createElement("span");amount.className="native-water-amount";meter.append(amount);
      nativeWater=amount;
      meter.title="Вода в лейке";meter.setAttribute("role","img");badge.append(meter);
      const back=s.head.querySelector('[data-role="back"]');back.textContent="";
      back.setAttribute("aria-label","В мир");back.title="В мир";addHudIcon(back,"close");
      wakeBtn.textContent="";wakeBtn.title="Вернуть интерфейс";addHudIcon(wakeBtn,"menu");
    }
    // Build extra UI elements (seed bar, hint pill, toast, fade overlay, touch controls)
    const seedBar = document.createElement("div");
    seedBar.className = "dacha-seed-bar hidden";
    CROP_ORDER.forEach((cid) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dacha-seed-btn";
      b.appendChild(drawToolIconCanvas(cid, 16));
      const lbl = document.createElement("span");
      lbl.textContent = CROPS[cid].name;
      b.appendChild(lbl);
      b.onclick = () => { activeSeed = cid; activeTool = "seed"; syncHotbar(); showToast("Семена: " + CROPS[cid].name); };
      b.dataset.crop = cid;
      seedBar.appendChild(b);
    });
    root.appendChild(seedBar);

    const hintPill = document.createElement("div");
    hintPill.className = "dacha-hint-pill hidden";
    root.appendChild(hintPill);

    const toastEl = document.createElement("div");
    toastEl.className = "dacha-toast";
    root.appendChild(toastEl);

    const fadeEl = document.createElement("div");
    fadeEl.className = "dacha-fade" + (fromEpilogue ? " is-on" : "");
    fadeEl.innerHTML = '<div class="dacha-fade-title">Прошли годы...</div><div class="dacha-fade-sub">Наша уютная дача</div>';
    root.appendChild(fadeEl);

    // Touch controls overlay
    const touchWrap = document.createElement("div");
    touchWrap.className = "dacha-touch";
    touchWrap.innerHTML =
      '<div class="dacha-joy" aria-label="Джойстик">' +
      '<img class="dacha-joy-base" src="media/sprites/ui/mc_joy_base.png" alt="" draggable="false" />' +
      '<img class="dacha-joy-knob" src="media/sprites/ui/mc_joy_knob.png" alt="" draggable="false" />' +
      '</div>' +
      '<button type="button" class="dacha-use-btn" aria-label="Действие">E</button>';
    root.appendChild(touchWrap);

    const joyEl = touchWrap.firstChild;
    let knobEl = joyEl.lastChild;
    const useBtn = touchWrap.lastChild;
    let joystickVisible=!nativeHud;
    if(nativeHud){
      try {joystickVisible=storage.getItem("md2026_farm_joystick")==="1";}catch{}
      joyEl.hidden=!joystickVisible;
      useBtn.textContent="";addHudIcon(useBtn,"action");
      // Original mobile control icons; custom joystick fallback is shown only by request.
      if(nativeHud.frame("joy")){
        const base=joyEl.firstChild;base.replaceWith(hudGraphic("joy",36,36,"dacha-joy-base"));
        const knob=hudGraphic("joy",37,37,"dacha-joy-knob");knobEl.replaceWith(knob);knobEl=knob;
      }
    }

    joyEl.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      joyEl.setPointerCapture(e.pointerId);
      const r = joyEl.getBoundingClientRect();
      touchJoy.id = e.pointerId;
      touchJoy.cx = r.left + r.width / 2;
      touchJoy.cy = r.top + r.height / 2;
      updateTouchJoy(e.clientX, e.clientY);
    });
    joyEl.addEventListener("pointermove", (e) => {
      if (touchJoy.id !== e.pointerId) return;
      updateTouchJoy(e.clientX, e.clientY);
    });
    const endTouchJoy = (e) => {
      if (touchJoy.id !== e.pointerId) return;
      touchJoy.id = null;
      touchJoy.x = 0;
      touchJoy.y = 0;
      knobEl.style.transform = "";
    };
    joyEl.addEventListener("pointerup", endTouchJoy);
    joyEl.addEventListener("pointercancel", endTouchJoy);
    joyEl.addEventListener("lostpointercapture",endTouchJoy);
    useBtn.addEventListener("click", (e) => { e.stopPropagation(); performContextAction(); });

    function updateTouchJoy(pxClient, pyClient) {
      const dx = pxClient - touchJoy.cx;
      const dy = pyClient - touchJoy.cy;
      const maxR = 26;
      const d = Math.hypot(dx, dy);
      const k = d > maxR ? maxR / d : 1;
      const kx = dx * k;
      const ky = dy * k;
      touchJoy.x = kx / maxR;
      touchJoy.y = ky / maxR;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      if (seated && d > 8) setBenchRest(false, false);
      pl.target = null;
      pl.pendingBed = -1;
      pl.pendingAction = null;
    }

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add("is-on");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2100);
    }

    // Fade in gently when entering from the 2035 epilogue!
    if (fromEpilogue) {
      setTimeout(() => fadeEl.classList.remove("is-on"), 1550);
    }

    // 8 canonical bed DOM hit buttons (keeps 100% test & accessibility compatibility!)
    const bedBtns = BED_POS.map((b, i) => {
      const el = button("", () => walkAndTendBed(i), main);
      el.className = "bed";
      return el;
    });

    function syncBedButtons() {
      const coinTxt = g.coins > 0 ? ` · Монеты ${g.coins}` : "";
      status.textContent = `День ${g.day} · Урожай ${g.harvest}${coinTxt}` + (seated ? " · Отдыхаем на лавочке" : horse.mounted ? " · Верхом" : "");
      if (waterFill) waterFill.style.width = `${Math.round((g.water / MAX_WATER) * 100)}%`;
      if(nativeHud) {
        nativeDate.textContent="День "+g.day;
        nativeMoney.textContent=String(g.coins);
        nativeWater.textContent=g.water+"/"+MAX_WATER;
        nativeWater.parentElement.style.setProperty("--water-level",String(g.water/MAX_WATER*100)+"%");
        nativeWater.parentElement.setAttribute("aria-label",`Вода: ${g.water} из ${MAX_WATER}`);
        if(harvestNumber){harvestNumber.textContent=String(g.basket);harvestNumber.parentElement.setAttribute("aria-label",`Собранный урожай: ${g.basket}`);}
      }
      bedBtns.forEach((b, i) => {
        const v = g.beds[i];
        b.hidden = seated || admiring || horse.mounted;
        b.disabled = v === 2 || v === 4;
        b.textContent = ACTIONS[v];
        b.setAttribute("aria-label", `Грядка ${i + 1} · ${ACTIONS[v]}`);
      });
    }

    function setTool(tool,crop=null) {
      if(sleeping||admiring)return;
      stopRoute();
      activeTool=tool;if(crop)activeSeed=crop;
      syncHotbar();
      if(nativeHud)showToast(tool==="seed"?"Семена: "+CROPS[activeSeed].name:({hoe:"Мотыга",can:"Лейка",hand:"Руки"}[tool]||""));
    }
    function syncNativeHotbar() {
      const current=document.activeElement?.dataset?.slot;
      foot.replaceChildren();foot.setAttribute("aria-label","Панель инструментов");
      const items=[
        {id:"hoe",icon:"hoe",label:"Мотыга"},
        {id:"seed",crop:"carrot",icon:"seed:carrot",label:"Семена: Морковь"},
        {id:"can",icon:"can",label:"Лейка"},
        {id:"hand",icon:"hand",label:"Руки · Сбор"},
        {id:"seed",crop:"strawberry",icon:"seed:strawberry",label:"Семена: Клубника"},
        {id:"seed",crop:"sunflower",icon:"seed:sunflower",label:"Семена: Подсолнух"},
        {id:"seed",crop:"pumpkin",icon:"seed:pumpkin",label:"Семена: Тыква"},
        {id:"basket",icon:"carrot",label:"Собранный урожай"}
      ];
      for(let i=0;i<12;i++){
        const it=items[i], selected=it&&it.id===activeTool&&(it.id!=="seed"||activeSeed===it.crop);
        const el=document.createElement(it&&it.id!=="basket"?"button":"div");
        el.className="dacha-native-slot"+(selected?" is-active":"");el.dataset.slot=String(i);
        el.append(hudGraphic(selected?"slot:selected":"slot",18,18,"native-slot-frame"));
        if(it){
          const icon=drawToolIconCanvas(it.icon,16);icon.className="native-slot-item";icon.setAttribute("aria-hidden","true");
          el.append(icon);el.setAttribute("aria-label",it.label);el.title=it.label;
          if(it.id==="basket"){
            harvestNumber=document.createElement("span");harvestNumber.className="native-slot-number";el.append(harvestNumber);
            el.setAttribute("role","img");
          }else{
            el.type="button";el.setAttribute("aria-pressed",String(Boolean(selected)));el.onclick=()=>setTool(it.id,it.crop);
            if(!hasTouch){const key=document.createElement("span");key.className="native-slot-key";key.textContent=String(i+1);el.append(key);}
          }
        } else el.setAttribute("aria-hidden","true");
        foot.append(el);
      }
      seedBar.classList.add("hidden");
      if(current!==undefined)foot.querySelector(`button[data-slot="${current}"]`)?.focus({preventScroll:true});
      syncBedButtons();
    }
    function syncHotbar() {
      if(nativeHud){syncNativeHotbar();return;}
      foot.replaceChildren();
      const tools = [
        { id: "hoe", key: "1", label: "Мотыга" },
        { id: "seed", key: "2", label: "Семена" },
        { id: "can", key: "3", label: "Лейка" },
        { id: "hand", key: "4", label: "Сбор" },
      ];
      for (const tl of tools) {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", tl.id === "seed" ? `Семена: ${CROPS[activeSeed].name}` : tl.label);
        b.setAttribute("aria-pressed", String(activeTool === tl.id));
        b.className = "dacha-tool-btn" + (activeTool === tl.id ? " is-active" : "");
        b.innerHTML = `<span class="slot-key">${tl.key}</span>`;
        b.appendChild(drawToolIconCanvas(tl.id === "seed" ? "seed:"+activeSeed : tl.id, 16)).className = "tool-ico";
        const span = document.createElement("span");
        span.className = "tool-lbl";
        span.textContent = tl.label;
        b.appendChild(span);
        b.onclick = () => {
          if (tl.id === "seed" && activeTool === "seed") {
            const ni = (CROP_ORDER.indexOf(activeSeed) + 1) % CROP_ORDER.length;
            activeSeed = CROP_ORDER[ni];
            showToast("Семена: " + CROPS[activeSeed].name);
          }
          activeTool = tl.id;
          syncHotbar();
        };
        foot.appendChild(b);
      }
      const sep = document.createElement("span");
      sep.className = "dacha-sep";
      foot.appendChild(sep);

      button("Следующий день", triggerSleep, foot, "dacha-act-btn");
      if (!seated) {
        button("Сесть вдвоём", () => setBenchRest(true, true), foot, "dacha-act-btn is-warm");
      } else {
        button("Встать к грядкам", () => setBenchRest(false, false), foot, "dacha-act-btn is-warm");
      }

      seedBar.classList.toggle("hidden", activeTool !== "seed" || seated || admiring);
      Array.from(seedBar.children).forEach((b) => {
        b.classList.toggle("is-active", b.dataset.crop === activeSeed);
      });
      syncBedButtons();
    }

    function setBenchRest(sit, hideUi) {
      if (sit && horse.mounted) dismountHorse();
      const wasSeated=seated;
      seated = Boolean(sit);
      if(wasSeated&&!seated){
        // Standing feet belong on the ground, not inside the seat. The authored
        // footprint is two tiles wide, so reserve clearance for both elderly sprites.
        stopRoute();
        if(layout){
          const tx=Math.floor(BENCH.x/TILE),ty=Math.floor((BENCH.y+24)/TILE);
          const p=layout.nearest(tx,ty,(x,y)=>layout.walkable(x-1,y)&&layout.walkable(x,y)&&layout.walkable(x+1,y),2);
          if(p){pl.x=p.x;pl.y=p.y;}
        }else pl.y=BENCH.y+18;
        pl.dir="down";
      }
      admiring = Boolean(sit && hideUi);
      root.classList.toggle("is-admiring", admiring);
      if (seated) {
        stopRoute();
        pl.pendingBed = -1;
        pl.x = BENCH.x;
        pl.y = BENCH.y;
        pl.dir = "right";
      }
      syncHotbar();
    }

    function requestSleep() {
      if(!nativeHud){triggerSleep();return;}
      if(sleeping||root.querySelector(".farm-sleep-confirm"))return;
      stopRoute();
      const dlg=document.createElement("section");dlg.className="farm-sleep-confirm";
      dlg.setAttribute("role","alertdialog");dlg.setAttribute("aria-label","Сон");
      const panel=document.createElement("div");panel.className="farm-confirm-panel";dlg.append(panel);
      const title=document.createElement("p");title.textContent="Лечь спать? Наступит новый день.";panel.append(title);
      const yes=button("Спать",()=>{dlg.remove();triggerSleep();},panel);
      const no=button("Отмена",()=>{dlg.remove();root.focus({preventScroll:true});},panel);
      root.append(dlg);no.focus();
    }
    function triggerSleep() {
      if (sleeping) return;
      stopRoute(); sleeping = true;
      if (seated) setBenchRest(false, false);
      fadeEl.querySelector(".dacha-fade-title").textContent = `День ${g.day + 1}`;
      fadeEl.querySelector(".dacha-fade-sub").textContent = "Утро на нашей даче · Все политые грядки выросли";
      fadeEl.classList.add("is-on");
      // Commit the chosen day once, before a player can leave during the fade.
      g.day++;
      g.beds = g.beds.map((v) => (v === 2 || v === 4 ? v + 1 : v));
      for (const zone of [g.plots,g.nativePlots]) for(const p of Object.values(zone)) {
        if (p.watered && p.crop) {
          const days=FIELD_GROW[p.crop].days;
          p.age=Math.min(days,(p.age||0)+1);
          p.stage=p.age===days ? 3 : p.age>=days*.6 ? 2 : p.age>0 ? 1 : 0;
        }
        p.watered=false;
      }
      saveGarden();
      setTimeout(() => {
        if (!root.open) return;
        syncBedButtons();
        spawnParticles(layout ? pl.x : 360, layout ? pl.y : 160, "#ffe88a", 12);
      }, 550);
      setTimeout(() => {
        if (!root.open) return;
        fadeEl.classList.remove("is-on");
        sleeping = false;
      }, 1350);
    }

    // Only successful actions make sound. Animal replies have a shared short cooldown
    // so holding the action key cannot stack a chorus; normal mute/volume still applies.
    let nextAnimalSoundAt = 0;
    function petSound(kind) {
      if (!["hen", "cow", "cat"].includes(kind)) return;
      const now = performance.now();
      if (now < nextAnimalSoundAt) return;
      nextAnimalSoundAt = now + (kind === "cow" ? 1850 : kind === "cat" ? 850 : 550);
      window.__playFoley?.("farm_" + kind, 0.13);
    }

    function refillWater() {
      if (g.water === MAX_WATER) { showToast("Лейка уже полная"); return; }
      window.__playFoley?.("farm_refill", 0.15);
      g.water = MAX_WATER;
      saveGarden();
      syncBedButtons();
      spawnParticles(pl.x, pl.y - 12, "#78e2ff", 12);
      showToast("Лейка полная!");
    }

    function interactBed(i) {
      if (sleeping) return;
      const v = g.beds[i];
      const b = BED_POS[i];
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      if (v === 5) {
        g.harvest++;
        const cropId = g.bedCrops[i] || "carrot";
        g.beds[i] = 0;
        g.basket++;
        pl.liftCrop = cropId;
        pl.liftT = 0.9;
        beginWork("hand",.45);
        spawnParticles(cx, cy, CROPS[cropId].color, 14);
        showToast("Собрано: " + CROPS[cropId].name + "!");
        window.__playFoley?.("farm_harvest", 0.13);
      } else if (v === 0) {
        g.beds[i] = 1;
        g.bedCrops[i] = activeTool === "seed" ? activeSeed : (g.bedCrops[i] || "carrot");
        beginWork("seed",.4);
        window.__playFoley?.("farm_seed", 0.12);
        spawnParticles(cx, cy, "#9e6b3e", 8);
      } else if (v === 1 || v === 3) {
        if (g.water <= 0) { showToast("Лейка пуста · К колодцу или пруду"); return; }
        g.beds[i]++;
        g.water = Math.max(0, g.water - 1);
        beginWork("can",.45);
        window.__playFoley?.("farm_water", 0.18);
        spawnParticles(cx, cy, "#78d8ff", 10);
      }
      saveGarden();
      syncBedButtons();
    }

    function walkAndTendBed(i) {
      if (seated || admiring) setBenchRest(false, false);
      if (horse.mounted) dismountHorse();
      if (sleeping) return;
      pl.pendingAction = null;
      const b = BED_POS[i];
      const standX = b.x + b.w / 2;
      const standY = b.y + b.h + 6;
      if (dist(pl.x, pl.y, standX, standY) < 28) {
        stopRoute();
        interactBed(i);
      } else {
        navigate({x:standX,y:standY},()=>interactBed(i));
      }
    }

    function isOpenFieldTile(tx, ty) {
      return layout ? layout.bit("diggable",tx,ty) && !layout.tileSolid(tx,ty) &&
        !BED_POS.some(b => tx*TILE>=b.x && tx*TILE<b.x+b.w && ty*TILE>=b.y && ty*TILE<b.y+b.h) :
        tx >= 19 && tx <= 28 && ty >= 13 && ty <= 18;
    }

    function tileInFront() {
      const ox = pl.dir === "left" ? -14 : pl.dir === "right" ? 14 : 0;
      const oy = pl.dir === "up" ? -14 : pl.dir === "down" ? 14 : 0;
      return {
        tx: Math.floor((pl.x + ox) / TILE),
        ty: Math.floor((pl.y - 4 + oy) / TILE),
      };
    }

    function applyToolAtTile(tx, ty) {
      if(layout && activeTool==="hand"){
        const removed=layout.clear(tx,ty);
        if(removed!==null){g.cleared.push(removed); saveGarden();beginWork("hand",.35);showToast("Место расчищено");return true;}
      }
      if (!isOpenFieldTile(tx, ty) || layout?.flora.has(ty*pack.data.width+tx)) return false;
      // Map the historic 10×6 field onto a safe patch; keep its save keys byte-for-byte compatible.
      const lx=tx-FIELD_ORIGIN.tx+19, ly=ty-FIELD_ORIGIN.ty+13;
      const native=layout && !(lx>=19 && lx<=28 && ly>=13 && ly<=18);
      const zone=native?g.nativePlots:g.plots, key=native?`${tx},${ty}`:`${lx},${ly}`;
      const plot = zone[key];
      const wx = tx * TILE + 8;
      const wy = ty * TILE + 8;

      if (activeTool === "hoe") {
        if (!plot) {
          zone[key] = { age:0, crop: null, stage: 0, watered: false };
          beginWork("hoe",.35);
          window.__playFoley?.("farm_hoe", 0.13);
          spawnParticles(wx, wy, "#8f5932", 8);
          saveGarden();
          return true;
        }
        return false;
      }
      if (activeTool === "seed") {
        if (!plot) {
          zone[key] = { age:0, crop: activeSeed, stage: 0, watered: false };
        } else if (!plot.crop) {
          plot.crop = activeSeed;
          plot.stage = 0; plot.age = 0;
        } else return false;
        beginWork("seed",.35);
        window.__playFoley?.("farm_seed", 0.12);
        spawnParticles(wx, wy, "#c4e070", 7);
        saveGarden();
        return true;
      }
      if (activeTool === "can") {
        if (g.water <= 0) {
          showToast("Нужна вода! К колодцу или пруду");
          return true;
        }
        if (plot && !plot.watered) {
          plot.watered = true;
          g.water = Math.max(0, g.water - 1);
          beginWork("can",.4);
          window.__playFoley?.("farm_water", 0.18);
          spawnParticles(wx, wy, "#78d8ff", 10);
          saveGarden();
          syncBedButtons();
          return true;
        }
        return false;
      }
      if (activeTool === "hand") {
        if (plot && plot.crop && plot.stage >= 3) {
          const cid = plot.crop;
          g.harvest++;
          g.basket++;
          pl.liftCrop = cid;
          pl.liftT = 0.9;
          beginWork("hand",.45);
          const regrow=FIELD_GROW[cid].regrow;
          if(regrow) {plot.age=FIELD_GROW[cid].days-regrow; plot.stage=2;}
          else {plot.crop=null; plot.stage=0; plot.age=0;}
          plot.watered=false;
          spawnParticles(wx, wy, CROPS[cid].color, 14);
          showToast("Собрано: " + CROPS[cid].name + "!");
          window.__playFoley?.("farm_harvest", 0.13);
          saveGarden();
          syncBedButtons();
          return true;
        }
      }
      return false;
    }

    function dismountHorse() {
      horse.mounted = false;
      if(layout) {
        const p=layout.nearest(Math.floor((pl.x-16)/TILE),Math.floor(pl.y/TILE),layout.walkable);
        Object.assign(horse,p||{x:pl.x,y:pl.y});
      } else {
        horse.x=clamp(pl.x-16,48,WW-48); horse.y=clamp(pl.y,88,WH-32);
      }
      showToast("Спешились");
      syncBedButtons();
    }

    function isNearPond(px, py) {
      if(layout) {
        const x=Math.floor(px/TILE),y=Math.floor(py/TILE);
        for(let j=y-2;j<=y+2;j++) for(let i=x-2;i<=x+2;i++)
          if(layout.bit("water",i,j) && dist(px,py,(i+.5)*TILE,(j+.5)*TILE)<=33) return true;
        return false;
      }
      const dx = (px - 35.8 * TILE) / (4.9 * TILE + 22);
      const dy = (py - 15.2 * TILE) / (3.1 * TILE + 22);
      return Math.hypot(dx, dy) <= 1.05;
    }

    function nearestBed() {
      let nearest = -1, shortest = 36;
      BED_POS.forEach((b, i) => {
        const d = dist(pl.x, pl.y, b.x + b.w / 2, b.y + b.h / 2);
        if (d < shortest) { shortest = d; nearest = i; }
      });
      return nearest;
    }

    function performContextAction() {
      if (sleeping || root.querySelector(".farm-sleep-confirm")) return;
      if(placesMenu&&!placesMenu.hidden)return;
      stopRoute();
      if (admiring) { setBenchRest(true, false); return; }
      if (seated) { setBenchRest(false, false); return; }
      if (horse.mounted) { dismountHorse(); return; }

      // 1. Mount horse
      if (dist(pl.x, pl.y, horse.x, horse.y) < 32) {
        horse.mounted = true;
        spawnParticles(horse.x, horse.y - 10, "#ffe48f", 8);
        showToast(nativeHud?"Верхом!":"Вперёд! (E — спешиться)");
        syncBedButtons();
        return;
      }
      // 2. Cabin door -> Sleep
      if (dist(pl.x, pl.y, DOOR.x, DOOR.y) < 28) {
        requestSleep();
        return;
      }
      // 3. Shipping bin -> Ship basket
      if (dist(pl.x, pl.y, BIN.x, BIN.y) < 28) {
        binLidT = 0.6;
        if (g.basket > 0) {
          const earned = g.basket * 20;
          g.shipped += g.basket;
          g.coins += earned;
          window.__playFoley?.("farm_ship", 0.13);
          showToast(`Отправлено ${g.basket} (+${earned} мон.)`);
          g.basket = 0;
          spawnParticles(BIN.x, BIN.y - 10, "#ffd866", 14);
          saveGarden();
          syncBedButtons();
        } else {
          showToast("Собери спелый урожай для отправки!");
        }
        return;
      }
      // 4. Mailbox
      if (dist(pl.x, pl.y, MAILBOX.x, MAILBOX.y) < 24) {
        window.__playFoley?.("paper", 0.09);
        showToast("Письмо: «Всегда рядом, твоя Даша»");
        spawnParticles(MAILBOX.x, MAILBOX.y - 12, "#ff7aa2", 8, "heart");
        return;
      }
      // 5. Well or Pond -> Refill watering can
      if (dist(pl.x, pl.y, WELL.x, WELL.y) < 34 || isNearPond(pl.x, pl.y)) {
        refillWater();
        return;
      }
      // 6. Bench -> Sit
      if (dist(pl.x, pl.y, BENCH.x, BENCH.y) < 32) {
        setBenchRest(true, false);
        return;
      }
      // 7. Pet cat on porch
      if (dist(pl.x, pl.y, CAT.x, CAT.y) < 26) {
        petSound("cat");
        spawnParticles(CAT.x, CAT.y - 12, "#ff6b98", 3, "heart");
        showToast("Мур-мур!");
        return;
      }
      // 8. Pet hens, chicks or cow
      for (const a of animals) {
        if (dist(pl.x, pl.y, a.x, a.y) < 26) {
          petSound(a.kind);
          spawnParticles(a.x, a.y - 12, "#ff6b98", 3, "heart");
          showToast(a.kind === "cow" ? "Муу! Коровка рада" : a.kind === "chick" ? "Пи-пи!" : "Ко-ко!");
          return;
        }
      }
      // 9. Canonical raised bed nearby
      const nearBed = nearestBed();
      if (nearBed >= 0) { interactBed(nearBed); return; }

      // 10. Open field tile under/in front of player
      const front = tileInFront();
      if (applyToolAtTile(front.tx, front.ty)) return;
      const underTx = Math.floor(pl.x / TILE);
      const underTy = Math.floor((pl.y - 4) / TILE);
      applyToolAtTile(underTx, underTy);
    }

    function getPromptText() {
      if (seated || admiring) return "";
      if (horse.mounted) return "E — спешиться";
      if (dist(pl.x, pl.y, horse.x, horse.y) < 32) return "E — сесть на лошадку";
      if (dist(pl.x, pl.y, DOOR.x, DOOR.y) < 28) return "E — спать (следующий день)";
      if (dist(pl.x, pl.y, BIN.x, BIN.y) < 28) return g.basket > 0 ? `E — отправить (${g.basket})` : "Ящик отправки";
      if (dist(pl.x, pl.y, MAILBOX.x, MAILBOX.y) < 24) return "E — прочитать письмо";
      if (dist(pl.x, pl.y, WELL.x, WELL.y) < 34 || isNearPond(pl.x, pl.y)) return "E — набрать воду";
      if (dist(pl.x, pl.y, BENCH.x, BENCH.y) < 32) return "E — сесть на лавочку";
      if (dist(pl.x, pl.y, CAT.x, CAT.y) < 26) return "E — погладить котика";
      for (const a of animals) {
        if (dist(pl.x, pl.y, a.x, a.y) < 26) return a.kind === "cow" ? "E — погладить коровку" : a.kind === "chick" ? "E — погладить цыплёнка" : "E — погладить курочку";
      }
      const nearBed = nearestBed();
      if (nearBed >= 0) return `E — ${ACTIONS[g.beds[nearBed]]}`;
      const front = tileInFront();
      if(layout?.flora.has(front.ty*pack.data.width+front.tx) && activeTool==="hand") return "E — расчистить";
      if(nativeHud&&activeTool==="hand"){
        const under={tx:Math.floor(pl.x/TILE),ty:Math.floor((pl.y-4)/TILE)};
        for(const target of [front,under]){
          const {tx,ty}=target,lx=tx-FIELD_ORIGIN.tx+19,ly=ty-FIELD_ORIGIN.ty+13;
          const flora=layout.flora.get(ty*pack.data.width+tx);
          if(flora&&["grass","weed","twig","stone","sapling"].includes(flora.key))return "E — расчистить";
          const plot=lx>=19&&lx<=28&&ly>=13&&ly<=18?g.plots[`${lx},${ly}`]:g.nativePlots[`${tx},${ty}`];
          if(plot?.crop&&plot.stage===3)return "E — собрать";
        }
        return "";
      }
      if (isOpenFieldTile(front.tx, front.ty)) {
        const names = { hoe: "вскопать", seed: `посадить (${CROPS[activeSeed].name})`, can: "полить", hand: "собрать" };
        return `E — ${names[activeTool]}`;
      }
      return "";
    }

    // The compact layout hides the separate keyboard hint; name the touch action itself.
    if (hasTouch) useBtn.style.fontSize = "12px";
    function shortFarmAction(s) {
      if (!s) return "Дело";
      if (s.includes("спешиться")) return "Сойти";
      if (s.includes("лошадку") || s.includes("лавочку")) return "Сесть";
      if (s.includes("спать")) return "Сон";
      if (s.includes("отправ")) return "Ящик";
      if (s.includes("письмо")) return "Почта";
      if (s.includes("вод")) return "Вода";
      if (s.includes("погладить")) return "Гладить";
      if (/посадить/i.test(s) || s === "Посадить") return "Сеять";
      if (s === "Полито") return "Ждать";
      if (s === "Полить" || s === "полить") return "Полив";
      if (s === "Собрать" || s === "собрать") return "Сбор";
      if (s === "вскопать") return "Копать";
      return s;
    }

    // Resize & crisp integer pixel scaling (100% viewport edge-to-edge!)
    function resize() {
      const cssW = Math.max(1, root.clientWidth || window.innerWidth);
      const cssH = Math.max(1, root.clientHeight || window.innerHeight);
      const dpr = Math.min(layout?3:2, window.devicePixelRatio || 1);
      const devW = Math.round(cssW * dpr);
      const devH = Math.round(cssH * dpr);
      // Choose crisp integer art-pixel scale targeting cozy Stardew view (~380..480 art-px wide)
      const compactFarm=layout && cssH<=305 && cssW>cssH;
      farmLead=compactFarm?(nativeHud?.65:.74):.68;
      pixelScale = Math.max(1, Math.round(Math.max(devW / (layout?(compactFarm?630:510):440), devH / (layout?270:230))));
      while (devW / pixelScale > WW || devH / pixelScale > WH) pixelScale++;
      viewW = Math.ceil(devW / pixelScale);
      viewH = Math.ceil(devH / pixelScale);
      if (canvas.width !== viewW || canvas.height !== viewH) {
        canvas.width = viewW;
        canvas.height = viewH;
        ctx.imageSmoothingEnabled = false;
      }
    }
    window.addEventListener("resize", resize);
    setBeforeClose(() => { saveGarden(); window.removeEventListener("resize", resize); extJoy.x = 0; extJoy.y = 0; });
    resize();
    camX = clamp(pl.x - viewW / 2 + 24, 0, Math.max(0, WW - viewW));
    camY = clamp(pl.y - (layout?viewH*farmLead:viewH/2+12), 0, Math.max(0, WH - viewH));

    function stopRoute() {pl.target=null;pl.route=[];pl.pendingBed=-1;pl.pendingAction=null;}
    function navigate(point,done=null) {
      stopRoute();
      const route=layout?layout.path(pl.x,pl.y,point.x,point.y):[point];
      if(!route?.length){if(route&&done)done();else if(!route)showToast("Здесь не пройти");return;}
      pl.route=route;pl.target=pl.route.shift();
      pl.pendingAction=done?()=>{if(!layout||dist(pl.x,pl.y,point.x,point.y)<24)done();}:null;
    }
    function orient(point) {
      const dx=point.x-pl.x,dy=point.y-pl.y;
      pl.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up");
    }
    function destinations(){
      const place=(name,at,run=null,hit=null)=>({name,at:typeof at==="function"?at:()=>at,run,hit,noTap:name==="Поле"||name==="Грядки"});
      const horseSpot=()=>({x:horse.x,y:horse.y});
      return [
        place("Дом",DOOR,requestSleep,{x:DOOR.x,y:DOOR.y-8}),place("Ящик отправки",BIN,null,{x:72*TILE,y:15*TILE-9}),
        place("Грядки",()=>({x:BED_POS[0].x+8,y:BED_POS[0].y+22})),
        place("Поле",()=>({x:FIELD_ORIGIN.tx*TILE+8,y:FIELD_ORIGIN.ty*TILE+8})),
        place("Колодец",WELL,refillWater,{x:53.5*TILE,y:25*TILE-18}),place("Письмо",MAILBOX,null,{x:1098,y:260}),
        place("Кот",CAT),place("Лошадь",horseSpot),
        place("Курятник",()=>({...animals[0]})),place("Коровка",()=>({...animals[animals.length-1]})),
        place("Лавочка",BENCH,()=>setBenchRest(true,false))];
    }
    let placesMenu=null,menuToggle=null;
    function places(open){
      if(!placesMenu)return;
      placesMenu.hidden=!open;menuToggle.setAttribute("aria-expanded",String(open));
      if(open)stopRoute();
    }
    if(layout) {
      const header=s.head, menu=document.createElement("section");menu.className="dacha-places";menu.hidden=true;
      menu.setAttribute("aria-label","Места на ферме");root.append(menu);placesMenu=menu;
      const toggle=document.createElement("button");toggle.type="button";toggle.className="dacha-places-toggle";
      toggle.setAttribute("aria-label","Места");toggle.title="Места и управление";toggle.setAttribute("aria-expanded","false");
      if(nativeHud){
        addHudIcon(toggle,"menu");
        const heading=document.createElement("h2");heading.textContent="Наша дача";menu.append(heading);
        // Keep the native map unobstructed; explicit actions are inside the menu, not giant footer buttons.
        const actions=document.createElement("div");actions.className="farm-menu-actions";menu.append(actions);
        button("Следующий день",()=>{places(false);requestSleep();},actions);
        button("Сесть вдвоём",()=>{places(false);navigate(BENCH,()=>setBenchRest(true,true));},actions);
        if(hasTouch){
          const joystick=button(joystickVisible?"Джойстик: вкл.":"Джойстик: выкл.",()=>{
            joystickVisible=!joystickVisible;joyEl.hidden=!joystickVisible;
            touchJoy.x=touchJoy.y=0;touchJoy.id=null;knobEl.style.transform="";
            joystick.textContent=joystickVisible?"Джойстик: вкл.":"Джойстик: выкл.";
            joystick.setAttribute("aria-pressed",String(joystickVisible));
            try{storage.setItem("md2026_farm_joystick",joystickVisible?"1":"0");}catch{}
          },actions);
          joystick.setAttribute("aria-pressed",String(joystickVisible));
        }
        const tip=document.createElement("p");tip.className="farm-tap-tip";tip.textContent="Коснись земли, чтобы идти. Выбери инструмент и коснись цели.";menu.append(tip);
      } else toggle.textContent="Места";
      header.insertBefore(toggle,header.firstChild);menuToggle=toggle;
      toggle.onclick=()=>places(menu.hidden);
      for(const v of destinations()) {
        button(v.name,()=>{
          places(false);if(seated)setBenchRest(false,false);
          navigate(v.at());root.focus({preventScroll:true});
        },menu,"farm-destination");
      }
    }
    // A native-sized tile can be tapped from across the screen: approach along the real
    // collision grid first, then apply exactly once, never farming through scenery remotely.
    canvas.onpointerdown = (e) => {
      if(sleeping||root.querySelector(".farm-sleep-confirm")) return;
      if(placesMenu&&!placesMenu.hidden){places(false);return;}
      if(admiring){setBenchRest(true,false);return;}
      if(seated)setBenchRest(false,false);
      const r=canvas.getBoundingClientRect();
      const wx=clamp(camX+(e.clientX-r.left)*viewW/Math.max(1,r.width),1,WW-1);
      const wy=clamp(camY+(e.clientY-r.top)*viewH/Math.max(1,r.height),1,WH-1);
      const tx=Math.floor(wx/TILE),ty=Math.floor(wy/TILE);
      if(layout) {
        const poi = destinations().filter(v => !v.noTap).map(v=>{
          const p=v.hit||v.at();return {v,d:dist(wx,wy,p.x,p.y-4)};
        }).sort((a,b)=>a.d-b.d)[0];
        if(poi && poi.d<14) {const v=poi.v; navigate(v.at(),()=>{if(v.run)v.run();else performContextAction();});return;}
        if(!horse.mounted && activeTool==="hand" && layout.flora.has(ty*pack.data.width+tx)) {
          const point={x:tx*TILE+8,y:ty*TILE+8};
          navigate(point,()=>applyToolAtTile(tx,ty));return;
        }
        if(!horse.mounted && isOpenFieldTile(tx,ty) && (activeTool!=="hand"||g.plots[`${tx-FIELD_ORIGIN.tx+19},${ty-FIELD_ORIGIN.ty+13}`]||g.nativePlots[`${tx},${ty}`])) {
          const point={x:tx*TILE+8,y:ty*TILE+8};
          if(dist(pl.x,pl.y,point.x,point.y)<24) applyToolAtTile(tx,ty);
          else navigate(point,()=>{orient(point);applyToolAtTile(tx,ty);});
          return;
        }
      } else {
        if(dist(wx,wy,BENCH.x,BENCH.y)<28){navigate(BENCH,()=>setBenchRest(true,false));return;}
        if(dist(wx,wy,WELL.x,WELL.y)<26 && dist(pl.x,pl.y,WELL.x,WELL.y)<42){refillWater();return;}
        if(dist(wx,wy,horse.x,horse.y)<22 && dist(pl.x,pl.y,horse.x,horse.y)<40){performContextAction();return;}
        if(isOpenFieldTile(tx,ty)&&dist(pl.x,pl.y,wx,wy)<44&&applyToolAtTile(tx,ty))return;
      }
      navigate({x:wx,y:wy});
    };

    wakeBtn.onclick = () => setBenchRest(true, false);

    root.addEventListener("keydown", (e) => {
      if (admiring) { setBenchRest(true, false); return; }
      if(root.querySelector(".farm-sleep-confirm"))return;
      if(placesMenu&&!placesMenu.hidden&&e.code!=="Escape"&&!e.target.closest?.("button"))return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); keys.left = true; if (seated) setBenchRest(false, false); stopRoute(); }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); keys.right = true; if (seated) setBenchRest(false, false); stopRoute(); }
      else if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); keys.up = true; if (seated) setBenchRest(false, false); stopRoute(); }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); keys.down = true; if (seated) setBenchRest(false, false); stopRoute(); }
      else if (e.code === "Digit1") { setTool("hoe"); }
      else if (e.code === "Digit2") { setTool("seed",nativeHud?"carrot":null); }
      else if (e.code === "Digit3") { setTool("can"); }
      else if (e.code === "Digit4") { setTool("hand"); }
      else if(nativeHud&&["Digit5","Digit6","Digit7"].includes(e.code)){setTool("seed",["strawberry","sunflower","pumpkin"][Number(e.code.slice(-1))-5]);}
      else if (e.code === "KeyC") {
        const ni = (CROP_ORDER.indexOf(activeSeed) + 1) % CROP_ORDER.length;
        activeSeed = CROP_ORDER[ni];
        activeTool = "seed";
        syncHotbar();
        showToast("Семена: " + CROPS[activeSeed].name);
      } else if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") {
        if (e.code !== "KeyE" && e.target.closest?.("button")) return;
        e.preventDefault();
        performContextAction();
      }
    });
    root.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
      else if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
      else if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
    });

    function isSolid(x, y) {
      if(layout) return layout.solid(x,y);
      // Pond oval collision
      const pdx = (x - 35.8 * TILE) / (4.55 * TILE);
      const pdy = (y - 15.2 * TILE) / (2.7 * TILE);
      if (Math.hypot(pdx, pdy) < 0.94 && !(x < 32 * TILE && y > 14 * TILE + 6 && y < 16 * TILE + 4)) return true;
      // Cabin body (allow porch walking!)
      if (x > 10 * TILE + 6 && x < 17 * TILE - 4 && y > 3 * TILE + 26 && y < 8 * TILE + 2) return true;
      // Well
      if (x > WELL.x - 16 && x < WELL.x + 16 && y > WELL.y - 12 && y < WELL.y + 12) return true;
      // Chicken coop building
      if (x > 33 * TILE && x < 36.8 * TILE && y > 4 * TILE + 12 && y < 7 * TILE + 2) return true;
      // World outer treeline border
      if (x < 36 || x > WW - 36 || y < 88 || y > WH - 28) return true;
      return false;
    }

    let t = 0;
    let lastTs = 0;
    let smokeT = 0;

    function updateBedButtonPositions() {
      const r = canvas.getBoundingClientRect();
      const sx = r.width / viewW;
      const sy = r.height / viewH;
      for (let i = 0; i < 8; i++) {
        const b = BED_POS[i];
        const el = bedBtns[i];
        const left = (b.x - camX) * sx;
        const top = (b.y - camY) * sy;
        el.style.left = `${Math.round(left)}px`;
        el.style.top = `${Math.round(top)}px`;
        el.style.width = `${Math.round(b.w * sx)}px`;
        el.style.height = `${Math.round(b.h * sy)}px`;
      }
    }

    function drawCanonicalBed(b, idx) {
      const v = g.beds[idx];
      const cropId = g.bedCrops[idx] || "carrot";
      const crop = CROPS[cropId] || CROPS.carrot;
      const wet = v === 2 || v === 4;
      if(layout) {
        for(let y=b.y;y<b.y+b.h;y+=16) for(let x=b.x;x<b.x+b.w;x+=16) {
          objects.draw(ctx,wet?"soil:wet":"soil:dry",x+8,y+16);
          if(v) objects.draw(ctx,"crop:"+cropId+":"+(v<=2?0:v<=4?2:3),x+8,y+16);
        }
        return;
      }
      // Cedar raised planter box with NW->SE shadow
      drawShadow(ctx, b.x + b.w * 0.5 + 1, b.y + b.h + 1, b.w * 0.5, 4);
      fillBox(ctx, b.x, b.y, b.w, b.h, "#422415");
      fillBox(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, "#b57442");
      fillBox(ctx, b.x + 2, b.y + 2, b.w - 4, b.h - 4, wet ? "#4a2c22" : "#875232");
      // Soil furrow lines
      fillBox(ctx, b.x + 3, b.y + 8, b.w - 6, 1, wet ? "#361e16" : "#6e4026");
      fillBox(ctx, b.x + 3, b.y + 14, b.w - 6, 1, wet ? "#361e16" : "#6e4026");
      // Render 2-3 lush crop sprites per bed
      const stageIdx = v === 0 ? -1 : v <= 2 ? 1 : v <= 4 ? 2 : 3;
      if (stageIdx >= 0) {
        const st = crop.stages[stageIdx];
        const sway = Math.round(Math.sin(t * 2.2 + idx * 1.3) * 0.5);
        const xs = [b.x + 4, b.x + 16];
        for (const cx of xs) {
          stampTo(ctx, cx + sway, b.y + 17 - st.rows.length * 2, st.rows, st.pal, 2);
        }
      }
      if (v === 5) {
        // Gentle golden sparkle on ripe harvestable beds!
        if (Math.sin(t * 5 + idx) > 0.4) {
          fillBox(ctx, b.x + 24, b.y + 2, 2, 2, "#fff5a8");
        }
      }
    }

    function drawOpenFieldPlots() {
      for (const [zone,native] of (layout ? [[g.plots,false],[g.nativePlots,true]] : [[g.plots,false]])) for (const [key,p] of Object.entries(zone)) {
        let [tx,ty]=key.split(",").map(Number);
        if(!native) {tx+=FIELD_ORIGIN.tx-19; ty+=FIELD_ORIGIN.ty-13;}
        const x = tx * TILE;
        const y = ty * TILE;
        if(layout && objects.draw(ctx,p.watered?"soil:wet":"soil:dry",x+8,y+16)) {
          if(p.crop) objects.draw(ctx,"crop:"+p.crop+":"+p.stage,x+8,y+16);
          continue;
        }
        // Rich furrowed tilled soil tile
        fillBox(ctx, x + 1, y + 1, TILE - 2, TILE - 2, p.watered ? "#40261d" : "#78482c");
        fillBox(ctx, x + 2, y + 4, TILE - 4, 2, p.watered ? "#2f1b14" : "#5e3720");
        fillBox(ctx, x + 2, y + 9, TILE - 4, 2, p.watered ? "#2f1b14" : "#5e3720");
        fillBox(ctx, x + 2, y + 13, TILE - 4, 1, p.watered ? "#4d3025" : "#915b38");
        if (p.crop && CROPS[p.crop]) {
          const st = CROPS[p.crop].stages[p.stage] || CROPS[p.crop].stages[0];
          const sway = p.stage >= 2 ? Math.round(Math.sin(t * 2.3 + tx + ty) * 0.5) : 0;
          stampTo(ctx, x + 8 - st.rows[0].length + sway, y + 14 - st.rows.length * 2, st.rows, st.pal, 2);
        }
      }
      // Subtle highlight tile indicator when using Hoe/Seeds/Can in open field
      if (!seated && !horse.mounted && (activeTool === "hoe" || activeTool === "seed" || activeTool === "can")) {
        const f = tileInFront();
        if (isOpenFieldTile(f.tx, f.ty)) {
          ctx.strokeStyle = "rgba(255, 244, 148, 0.78)";
          ctx.lineWidth = 1;
          ctx.strokeRect(f.tx * TILE + 0.5, f.ty * TILE + 0.5, TILE - 1, TILE - 1);
        }
      }
    }

    const reduceFarmMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
    function drawMapMotion(layer,x,y) {
      if(!pack.motion||reduceFarmMotion.matches)return;
      const columns=pack.data.animationColumns||16;
      for(const a of pack.data.animations||[]){
        const dx=a.x*TILE,dy=a.y*TILE;
        if(a.layer!==layer||dx+16<x||dx>x+viewW||dy+16<y||dy>y+viewH)continue;
        const id=a.frames[Math.floor(t*1000/a.ms)%a.frames.length];
        ctx.drawImage(pack.motion,(id%columns)*16,Math.floor(id/columns)*16,16,16,dx,dy,16,16);
      }
    }
    function frame(now) {
      if (!root.open) return;
      const dt = document.hidden ? 0 : Math.min(0.05, Math.max(0, (now - (lastTs || now)) / 1000));
      lastTs = now;
      t += dt;
      duskBlend += ((seated ? 1 : 0) - duskBlend) * Math.min(1, dt * 2.2);
      if (pl.workT > 0) pl.workT = Math.max(0, pl.workT - dt);
      if (pl.liftT > 0) { pl.liftT = Math.max(0, pl.liftT - dt); if (pl.liftT <= 0) pl.liftCrop = null; }
      if (binLidT > 0) binLidT = Math.max(0, binLidT - dt);
      if(layout){
        const near=pl.x>=70*TILE&&pl.x<74*TILE&&pl.y>=13*TILE&&pl.y<16*TILE;
        binFrame=clamp(binFrame+(near||binLidT>0?1:-1)*dt*50,0,12);binPhase=Math.round(binFrame);
      }

      // Chimney smoke puffs
      smokeT -= dt;
      if (smokeT <= 0) {
        smoke.push({ x: layout?1046:242, y: layout?135:34, vx: 4 + Math.random() * 4, vy: -9 - Math.random() * 4, r: 3, life: 2.8 });
        smokeT = 0.55;
      }
      for (let i = smoke.length - 1; i >= 0; i--) {
        const sm = smoke[i];
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.r += dt * 1.8;
        sm.life -= dt;
        if (sm.life <= 0) smoke.splice(i, 1);
      }

      // Update drifting cherry petals near bench tree
      for (const pt of petals) {
        pt.x += (pt.vx + Math.sin(t + pt.ph) * 4) * dt;
        pt.y += pt.vy * dt;
        if (pt.y > BENCH.y+32 || pt.y<BENCH.y-95) {pt.x=BENCH.x-36+Math.random()*65;pt.y=BENCH.y-48;}
      }

      // Update animals AI
      for (const a of animals) {
        a.wt -= dt;
        const d = dist(a.x, a.y, a.tx, a.ty);
        if (d > 3 && !a.peck) {
          const sp = a.kind === "cow" ? 14 : a.kind === "chick" ? 20 : 18;
          const nx = a.x + ((a.tx - a.x) / d) * sp * dt;
          const ny = a.y + ((a.ty - a.y) / d) * sp * dt;
          const px = a.x, py = a.y;
          if (layout ? !layout.solid(nx,a.y) : a.kind==="cow" || !insideHenHouse(nx,a.y)) a.x=nx;
          if (layout ? !layout.solid(a.x,ny) : a.kind==="cow" || !insideHenHouse(a.x,ny)) a.y=ny;
          if(layout && Math.abs(px-a.x)+Math.abs(py-a.y)<.04 && dt>0) {a.tx=a.x;a.ty=a.y;}
          const dx = a.x - px, dy = a.y - py;
          a.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
          a.frame = Math.floor(t * (a.kind === "cow" ? 4 : 7)) % 4;
        } else {
          a.frame = 0;
          if (a.wt <= 0) {
            if(layout) {
              const home=a.kind==="cow"?layout.points.cow:layout.points.hens;
              const p=layout.nearest(Math.floor(home.x/TILE)+Math.floor(Math.random()*5)-2,Math.floor(home.y/TILE)+Math.floor(Math.random()*3)-1,layout.walkable);
              a.tx=p.x; a.ty=p.y; a.peck=a.kind!=="cow" && Math.random()<.30; a.wt=1+Math.random()*2.2;
            } else if (a.kind === "cow") {
              a.tx = 468 + Math.random() * 116;
              a.ty = 300 + Math.random() * 44;
              a.wt = 2.6 + Math.random() * 2.5;
            } else {
              a.peck = Math.random() < 0.45;
              a.tx = 478 + Math.random() * 98;
              a.ty = 98 + Math.random() * 34;
              if (insideHenHouse(a.tx, a.ty)) a.ty = 118 + Math.random() * 14;
              a.wt = 1.4 + Math.random() * 2.2;
            }
          }
        }
      }
      for (const dk of ducks) {
        const nx=dk.x+dk.dir*8*dt;
        if(layout) {if(layout.bit("water",Math.floor((nx+dk.dir*5)/TILE),Math.floor(dk.y/TILE)))dk.x=nx;else dk.dir*=-1;}
        else {dk.x=nx;if(dk.x>616)dk.dir=-1;if(dk.x<536)dk.dir=1;}
      }

      // Update player movement (WASD + Arrows + built-in Touch Joystick + external sync)
      if (!seated && !sleeping && (placesMenu?.hidden!==false) && !root.querySelector(".farm-sleep-confirm")) {
        let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touchJoy.x + extJoy.x;
        let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + touchJoy.y + extJoy.y;
        if(Math.hypot(mx,my)>=0.1 && pl.target) stopRoute();
        if (Math.hypot(mx, my) < 0.1 && pl.target) {
          const dx = pl.target.x - pl.x;
          const dy = pl.target.y - pl.y;
          const d = Math.hypot(dx, dy);
          if (d <= (layout?2:6)) {
            if(layout && !isSolid(pl.target.x,pl.target.y)) {pl.x=pl.target.x;pl.y=pl.target.y;}
            pl.target=pl.route?.shift()||null;
            if(!pl.target) {
              if(pl.pendingBed>=0){const bi=pl.pendingBed;pl.pendingBed=-1;interactBed(bi);}
              else if(pl.pendingAction){const fn=pl.pendingAction;pl.pendingAction=null;fn();}
            }
          } else {
            mx = dx / d; my = dy / d;
          }
        }
        const mag = Math.hypot(mx, my);
        if (mag > 0.1) {
          const spd = horse.mounted ? 158 : 76;
          const step=pl.target ? Math.min(spd*dt,dist(pl.x,pl.y,pl.target.x,pl.target.y)) : spd*dt;
          const nx = pl.x + (mx / Math.max(1, mag)) * step;
          const ny = pl.y + (my / Math.max(1, mag)) * step;
          if (!isSolid(nx, pl.y)) pl.x = nx;
          if (!isSolid(pl.x, ny)) pl.y = ny;
          pl.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? "left" : "right") : (my < 0 ? "up" : "down");
          pl.walkT += dt;
          if (pl.walkT > (horse.mounted ? 0.09 : nativePeople ? 0.20 : 0.14)) {
            pl.walkT = 0;
            pl.frame = (pl.frame % 4) + 1;
            if (horse.mounted && Math.random() < 0.65) {
              spawnParticles(pl.x, pl.y + 1, "#d9c298", 1, "dust");
            }
          }
          if (horse.mounted) {
            horse.x = pl.x;
            horse.y = pl.y;
            horse.dir = pl.dir;
            horse.frame = pl.frame;
          }
        } else {
          pl.frame = 0;
          if (horse.mounted) horse.frame = 0;
        }
      }

      // Smooth camera follow with strict world clamping
      const txCam = clamp(pl.x - viewW / 2, 0, Math.max(0, WW - viewW));
      const tyCam = clamp(pl.y - (layout?viewH*farmLead:viewH/2+6), 0, Math.max(0, WH - viewH));
      camX += (txCam - camX) * (1 - Math.exp(-7 * dt));
      camY += (tyCam - camY) * (1 - Math.exp(-7 * dt));
      const cX = Math.round(camX);
      const cY = Math.round(camY);

      // Context hint pill
      const pt = getPromptText();
      if (hintPill.textContent !== pt) hintPill.textContent = pt;
      hintPill.classList.toggle("hidden", !pt);
      if(nativeHud)hintPill.textContent=pt.replace(/^E — /,"");
      if (hasTouch) {
        const action = seated ? "Встать" : pt.replace(/^E — /, "");
        const short = shortFarmAction(action);
        if(!nativeHud && useBtn.textContent!==short)useBtn.textContent=short;
        if(nativeHud){useBtn.classList.toggle("is-available",Boolean(action));useBtn.title=action||"Действие";}
        const label = action || "Рядом нет действия";
        if (useBtn.getAttribute("aria-label") !== label) useBtn.setAttribute("aria-label", label);
      }

      // ==================== RENDER FARM ====================
      ctx.save();
      ctx.translate(-cX, -cY);
      if(layout) ctx.drawImage(groundBuf,cX,cY,viewW,viewH,cX,cY,viewW,viewH);
      else ctx.drawImage(groundBuf,0,0);
      if(layout) drawMapMotion("back",cX,cY);
      // Shimmering animated water ripples & lily pads on pond
      for (let i = 0; !layout && i < 6; i++) {
        const rx = Math.round(528 + ((i * 23 + t * 8) % 92));
        const ry = 216 + (i % 4) * 14;
        fillBox(ctx, rx, ry, 7, 1, "rgba(198, 244, 255, 0.55)");
      }
      for (const lp of LILIES) {
        fillBox(ctx, lp.x - 4, lp.y - 2, 8, 5, "#2f7836");
        fillBox(ctx, lp.x - 3, lp.y - 1, 6, 3, "#54ad4e");
        fillBox(ctx, lp.x + 1, lp.y - 2, 2, 2, "#3a94c4");
        if (lp.f) fillBox(ctx, lp.x - 2, lp.y - 2, 3, 2, "#ff99bf");
      }
      for (const dk of ducks) drawDuck(ctx, dk.x, dk.y, t, dk.dir);

      // Open field tilled soil plots (drawn under characters)
      drawOpenFieldPlots();
      for (let i = 0; i < 8; i++) drawCanonicalBed(BED_POS[i], i);

      // Y-sorted world drawables!
      const drawables = layout ? [] : [
        { y: 8 * TILE + 12, draw: () => drawCabin(ctx, duskBlend, t) },
        { y: CAT.y, draw: () => drawCat(ctx, CAT.x, CAT.y, t) },
        { y: BIN.y, draw: () => drawShippingBin(ctx, binLidT) },
        { y: MAILBOX.y, draw: () => drawMailbox(ctx) },
        { y: 7 * TILE, draw: () => drawCoop(ctx) },
        { y: WELL.y, draw: () => drawWell(ctx, t) },
        { y: 12 * TILE + 12, draw: () => drawScarecrow(ctx, t) },
        { y: BENCH.y, draw: () => {
          drawBench(ctx);
          if (seated) {
            renderFarmer("dasha", BENCH.x - 8, BENCH.y - 2, "right", 0, false, true, null);
            renderFarmer("misha", BENCH.x + 8, BENCH.y - 2, "left", 0, false, true, null);
            const hb = Math.round(Math.sin(t * 3.2) * 1.4);
            stampTo(ctx, BENCH.x - 5, BENCH.y - 34 + hb, [".h.h.", "hhhhh", ".hhh.", "..h.."], { h: "#ff6b8b" }, 2);
          }
        }},
      ];
      if(layout) {
        for(const f of [...layout.fixtures,...layout.visible(cX,cY,viewW,viewH)]) {
          if(f.x<cX-120 || f.x>cX+viewW+120 || f.y<cY-40 || f.y>cY+viewH+170)continue;
          drawables.push({y:f.depth,draw:()=>{
            const key=f.key==="bin" ? "bin:"+binPhase : f.key==="coop" ? "coop:open" : (f.visual||f.key);
            const frame=objects.frame(key) || objects.frame(f.key);
            const behind=!seated && frame && pl.y<f.depth && pl.y>=f.y-frame.h+8 && Math.abs(pl.x-f.x)<frame.w*.45;
            ctx.save();if(behind)ctx.globalAlpha=.68;
            if(!objects.draw(ctx,key,f.x,f.y))objects.draw(ctx,f.key,f.x,f.y);
            ctx.restore();
          }});
        }
        drawables.push({y:CAT.y,draw:()=>drawCat(ctx,CAT.x,CAT.y,t)});
        if(seated) drawables.push({y:BENCH.y+8,draw:()=>{
          renderFarmer("dasha",BENCH.x-8,BENCH.y-2,"right",0,false,true,null);
          renderFarmer("misha",BENCH.x+8,BENCH.y-2,"left",0,false,true,null);
          stampTo(ctx,BENCH.x-5,BENCH.y-33,[".h.h.","hhhhh",".hhh.","..h.."],{h:"#ff6b8b"},2);
        }});
      }
      for (const tr of TREES) drawables.push({ y: tr.y, draw: () => drawTreeSprite(ctx, tr.x, tr.y, tr.k, t) });
      for (const bu of BUSHES) drawables.push({ y: bu.y, draw: () => drawBush(ctx, bu.x, bu.y, bu.b, t) });
      for (const a of animals) {
        drawables.push({
          y: a.y,
          draw: () => {
            if (a.kind === "hen") drawHen(ctx, a.x, a.y, a.v, a.dir, a.frame, a.peck, t);
            else if (a.kind === "chick") drawChick(ctx, a.x, a.y, a.dir, a.frame);
            else if (a.kind === "cow") drawCow(ctx, a.x, a.y, a.dir, t, a.frame);
          },
        });
      }
      if (!horse.mounted) {
        drawables.push({ y: horse.y, draw: () => drawHorse(ctx, horse.x, horse.y, horse.dir, horse.frame, false, t) });
      }
      if (!seated) {
        drawables.push({
          y: pl.y,
          draw: () => {
            if (horse.mounted) {
              drawHorse(ctx,horse.x,horse.y,horse.dir,horse.frame,true,t,nativePeople?renderFarmer:null);
            } else {
              const ox = pl.dir === "up" || pl.dir === "down" ? 11 : 9;
              renderFarmer("dasha", pl.x - ox, pl.y, pl.dir, pl.frame, pl.workT > 0, false, pl.liftCrop);
              renderFarmer("misha", pl.x + ox, pl.y, pl.dir, pl.frame, pl.workT > 0, false, null);
            }
          },
        });
      }

      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.draw();
      if(layout) {
        ctx.drawImage(pack.front,cX,cY,viewW,viewH,cX,cY,viewW,viewH);
        drawMapMotion("foreground",cX,cY);
      }
      // Chimney smoke
      for (const sm of smoke) {
        const a = clamp(sm.life / 2.8, 0, 1) * 0.65;
        ctx.fillStyle = `rgba(242, 236, 230, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round(sm.x - sm.r), Math.round(sm.y - sm.r * 0.7), Math.round(sm.r * 2), Math.round(sm.r * 1.4));
      }

      // Drifting cherry blossom petals
      for (const pt of petals) {
        fillBox(ctx, pt.x, pt.y, 2, 2, "#ffc4db");
      }

      // Golden sunset atmosphere when sitting on the bench
      if (duskBlend > 0.04) {
        fillBox(ctx, cX, cY, viewW, viewH, `rgba(242, 138, 76, ${(0.20 * duskBlend).toFixed(2)})`);
        for (let i = 0; i < 16; i++) {
          const fx = (layout?cX:110) + ((i * 47 + Math.sin(t * 0.9 + i) * 26) % 420);
          const fy = (layout?cY:110) + ((i * 29 + Math.cos(t * 1.1 + i) * 16) % 160);
          const a = duskBlend * (0.35 + 0.55 * Math.abs(Math.sin(t * 2.5 + i)));
          fillBox(ctx, fx, fy, 2, 2, `rgba(255, 244, 150, ${a.toFixed(2)})`);
        }
      }

      // Particles (hearts, splash drops, hoof dust, golden harvest sparkles)
      for (let i = particles.length - 1; i >= 0; i--) {
        const sp = particles[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.kind !== "heart") sp.vy += 65 * dt;
        sp.life -= dt;
        if (sp.life <= 0) { particles.splice(i, 1); continue; }
        if (sp.kind === "heart") {
          stampTo(ctx, sp.x - 3, sp.y - 3, [".h.h.", "hhhhh", ".hhh.", "..h.."], { h: "#ff6b98" }, 1);
        } else {
          fillBox(ctx, sp.x, sp.y, 2, 2, sp.col);
        }
      }

      ctx.restore();
      updateBedButtonPositions();
      requestAnimationFrame(frame);
    }

    syncHotbar();
    if(nativeHud){
      try{if(!storage.getItem("md2026_farm_hud_seen")){storage.setItem("md2026_farm_hud_seen","1");showToast("Коснись мира, чтобы идти и действовать");}}catch{}
    }
    requestAnimationFrame(frame);
    return { close: () => close(false) };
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
