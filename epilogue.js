/* ==========================================================================
   epilogue.js (v93) - «ЭПИЛОГ • 2035» (Nano Banana 16-bit Pixel-Art Montage)
   Сцена 1: 2035 · Америка · Закат на мосту (матовая Audi RS5 Sportback + Майами)
   Сцена 2: Прогулка по Америке · Пальмовый бульвар (за ручку, объятие и поцелуй)
   Сцена 3: Путешествия по странам и курортам (Санторини -> Тропический остров)
   Сцена 4: На яхте в открытом море · Разбег, прыжок со всплеском и плавание вдвоём

   Инварианты:
     - Чистый Vanilla JS + HTML5 Canvas 2D (0 зависимостей, 0 эмодзи, 0 музыки)
     - 0 вызовов чтения буфера канваса в JS (100% совместимость с LibreWolf RFP=true)
     - Единый виртуальный арт-холст 448x252 (1:1 с фонами и спрайтами Nano Banana)
       и строго целочисленный nearest-neighbor масштаб на экран (0 mixels, 0 полос)
     - Текст строго 1:1 в device pixels шрифтом MinecraftPixel (сетка кратна 8px)
     - API: window.Epilogue.start(onExit, opts), .stop(), .isOpen()
   ========================================================================== */
(function () {
  "use strict";

  function authoredText(s) { return window.MDContent?.line(s) ?? s; }
  var WW = 448;
  var WH = 252;
  var ASSET_VER = "93";
  var ASSET_BASE = "media/sprites/epilogue/";

  var ASSET_FILES = {
    bgMiami: "bg_miami.png",
    bgBoardwalk: "bg_boardwalk.png",
    bgSantorini: "bg_santorini.png",
    bgTropical: "bg_tropical.png",
    bgOcean: "bg_ocean.png",
    audiRS: "audi_rs_side.png",         // 162x204 (4 vertical wheel-spin frames of 162x51)
    palm1: "palm_1.png",                // 59x75
    palm2: "palm_2.png",                // 58x78
    yacht: "yacht_side.png",            // 276x83
    coupleWalk: "couple_walk_right.png",// 168x38 (4 horizontal frames of 42x38)
    coupleRomance: "couple_romance.png",// 160x38 (4 horizontal poses of 40x38)
    coupleSwim: "couple_swim.png"       // 136x96 (4 cols x 2 rows of 34x48; row0=Misha, row1=Dasha)
  };

  var IMG = {};
  var preloadStarted = false;

  function preloadAssets() {
    if (preloadStarted) return;
    preloadStarted = true;
    var keys = Object.keys(ASSET_FILES);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var im = new Image();
      im.decoding = "async";
      im.src = ASSET_BASE + ASSET_FILES[k] + "?v=" + ASSET_VER;
      IMG[k] = im;
    }
  }

  // Начинаем тихую фоновую предзагрузку сразу после загрузки игры
  if (typeof window !== "undefined") {
    setTimeout(preloadAssets, 180);
  }

  function imgReady(im) {
    return Boolean(im && im.complete && im.naturalWidth > 0);
  }

  var S = null; // runtime state while overlay is open

  var SCENES = [
    {
      id: "bridge",
      title: "2035 · Америка · Закат на мосту",
      sub: "Overseas Highway · Матовая Audi RS",
      dur: 10.2,
      focusY: 162
    },
    {
      id: "boardwalk",
      title: "Прогулка по Америке · Пальмовый бульвар",
      sub: "Тёплый вечер у океана вдвоём",
      dur: 10.6,
      focusY: 170
    },
    {
      id: "resorts",
      title: "Путешествия по странам и курортам",
      subA: "Средиземноморский закат на террасе",
      subB: "Тропический остров · тёплый прибой",
      dur: 11.4,
      focusY: 170
    },
    {
      id: "yacht",
      title: "На яхте в открытом море · Прыжок и плавание",
      sub: "Солнечный океан и свобода",
      dur: 11.4,
      focusY: 170
    }
  ];

  /* ------------------------------------------------------------------ *
   * Helpers, Math & Crisp Pixel Effects
   * ------------------------------------------------------------------ */
  function fontFamily() {
    var f = "";
    try {
      f = getComputedStyle(document.documentElement).getPropertyValue("--font-pixel").trim();
    } catch (e) { f = ""; }
    return f || '"MinecraftPixel", monospace';
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function snap8(px) { return Math.max(8, Math.round(px / 8) * 8); }

  function playFoley(name, vol) {
    try {
      if (typeof window.__playFoley === "function") {
        window.__playFoley(name, vol);
      }
    } catch (e) { /* ignore */ }
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return c;
  }

  function glowSprite(size, rgb, a) {
    var c = makeCanvas(size, size), g = c.getContext("2d");
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    gr.addColorStop(0.38, "rgba(" + rgb + "," + (a * 0.42) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  var HEART_BMP = [".XX.XX.", "XHXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  function pixelHeart(g, x, y, u, fill, hi, shade) {
    for (var r = 0; r < HEART_BMP.length; r++) {
      for (var c = 0; c < 7; c++) {
        var ch = HEART_BMP[r][c];
        if (ch === ".") continue;
        var col = fill;
        if (ch === "H" && hi) col = hi;
        else if (shade && ((r >= 3 && c >= 4) || (r === 2 && c === 6))) col = shade;
        g.fillStyle = col;
        g.fillRect(x + c * u, y + r * u, u, u);
      }
    }
  }

  function drawSparkleStar(g, x, y, r, col, coreCol) {
    g.fillStyle = col;
    g.fillRect(x - r, y, r * 2 + 1, 1);
    g.fillRect(x, y - r, 1, r * 2 + 1);
    if (r >= 3) g.fillRect(x - 1, y - 1, 3, 3);
    g.fillStyle = coreCol || "#ffffff";
    g.fillRect(x, y, 1, 1);
  }

  function drawSeagull(g, gx, gy, t, ph, dir) {
    var x = Math.round(gx);
    var y = Math.round(gy + Math.sin(t * 2.7 + ph) * 1.8);
    var f = Math.floor(t * 6.2 + ph * 2.1) & 3;
    g.fillStyle = "#fff9f2";
    g.fillRect(x, y, 3, 1);
    g.fillStyle = "#d2dce8";
    if (f === 0) {
      g.fillRect(x - 2, y - 2, 2, 1);
      g.fillRect(x + 3, y - 2, 2, 1);
      g.fillStyle = "#fff9f2";
      g.fillRect(x - 1, y - 1, 1, 1);
      g.fillRect(x + 3, y - 1, 1, 1);
    } else if (f === 1) {
      g.fillRect(x - 2, y - 1, 2, 1);
      g.fillRect(x + 3, y - 1, 2, 1);
    } else if (f === 2) {
      g.fillRect(x - 2, y, 2, 1);
      g.fillRect(x + 3, y, 2, 1);
    } else {
      g.fillRect(x - 2, y + 1, 2, 1);
      g.fillRect(x + 3, y + 1, 2, 1);
    }
    if (dir > 0) {
      g.fillStyle = "#ffba66";
      g.fillRect(x + 3, y, 1, 1);
    }
  }

  /* Compact 3x5 pixel bitmap font for diegetic US interstate highway signs (0 fillText in worldBuf!) */
  var MINI_FONT = {
    A: ["010", "101", "111", "101", "101"],
    C: ["011", "100", "100", "100", "011"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    I: ["111", "010", "010", "010", "111"],
    K: ["101", "101", "110", "101", "101"],
    M: ["101", "111", "101", "101", "101"],
    N: ["101", "111", "111", "101", "101"],
    O: ["010", "101", "101", "101", "010"],
    R: ["110", "101", "110", "101", "101"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "010"],
    W: ["101", "101", "101", "111", "101"],
    Y: ["101", "101", "010", "010", "010"],
    "1": ["010", "110", "010", "010", "111"],
    " ": ["000", "000", "000", "000", "000"]
  };

  function drawMiniText(g, str, x, y, col) {
    g.fillStyle = col;
    var cx = x;
    for (var i = 0; i < str.length; i++) {
      var gl = MINI_FONT[str[i]];
      if (gl) {
        for (var r = 0; r < 5; r++) {
          for (var c = 0; c < 3; c++) {
            if (gl[r][c] === "1") g.fillRect(cx + c, y + r, 1, 1);
          }
        }
      }
      cx += 4;
    }
  }

  function drawContactShadow(g, cx, footY, rx, ry, alpha) {
    var x0 = Math.round(cx), y0 = Math.round(footY);
    g.fillStyle = "rgba(18, 22, 40, " + (alpha || 0.30) + ")";
    g.fillRect(x0 - rx, y0 - 1, rx * 2, ry);
    if (rx > 6) {
      g.fillStyle = "rgba(18, 22, 40, " + ((alpha || 0.30) * 0.55).toFixed(2) + ")";
      g.fillRect(x0 - rx + 3, y0 - 2, (rx - 3) * 2, ry + 2);
    }
  }

  /* ------------------------------------------------------------------ *
   * Nano Banana Character Sheet Drawers
   * ------------------------------------------------------------------ */
  // couple_walk_right.png: 4 horizontal frames of 42x38, foot baseline at y = 36
  function drawNanoCoupleWalk(g, cx, footY, frameIdx) {
    var im = IMG.coupleWalk;
    if (!imgReady(im)) return;
    var cw = 42, ch = 38;
    var f = ((frameIdx % 4) + 4) % 4;
    var bob = (f === 0 || f === 2) ? -1 : 0;
    drawContactShadow(g, cx, footY, 15, 2, 0.30);
    g.drawImage(im, f * cw, 0, cw, ch, Math.round(cx - cw * 0.5), Math.round(footY - 36 + bob), cw, ch);
  }

  // couple_romance.png: 4 horizontal poses of 40x38, foot baseline at y = 36
  // poseIdx: 0 = holding hands gazing, 1 = romantic hug & kiss, 2 = Santorini sunset cuddle, 3 = travel camera selfie
  function drawNanoCoupleRomance(g, cx, footY, poseIdx, breathBob) {
    var im = IMG.coupleRomance;
    if (!imgReady(im)) return;
    var cw = 40, ch = 38;
    var p = clamp(poseIdx | 0, 0, 3);
    drawContactShadow(g, cx, footY, p === 1 ? 12 : 15, 2, 0.32);
    g.drawImage(im, p * cw, 0, cw, ch, Math.round(cx - cw * 0.5), Math.round(footY - 36 + (breathBob || 0)), cw, ch);
  }

  // couple_swim.png: 4 cols x 2 rows of 34x48 (row 0 = Misha, row 1 = Dasha)
  // col 0 = stride A, col 1 = stride B, col 2 = joyful mid-air leap, col 3 = waterline swimming bust (bottom at y = 47)
  function drawNanoSwimChar(g, isDasha, colIdx, cx, anchorY, opts) {
    var im = IMG.coupleSwim;
    if (!imgReady(im)) return;
    opts = opts || {};
    var cw = 34, ch = 48;
    var row = isDasha ? 1 : 0;
    var col = clamp(colIdx | 0, 0, 3);
    if (!opts.noShadow && col <= 1) {
      drawContactShadow(g, cx, anchorY, isDasha ? 7 : 8, 2, 0.26);
    }
    var baseLine = col === 3 ? 47 : 46;
    g.drawImage(
      im,
      col * cw,
      row * ch,
      cw,
      ch,
      Math.round(cx - cw * 0.5),
      Math.round(anchorY - baseLine + (opts.bob || 0)),
      cw,
      ch
    );
  }

  /* ------------------------------------------------------------------ *
   * SCENE 1: 2035 · Miami Sunset Bay & Matte-Black Nano Banana Audi RS
   * ------------------------------------------------------------------ */
  var CAR_W = 162;
  var CAR_H = 51;

  function renderScene1(g, st, t) {
    var world = st.world;
    var i, x;

    // 1. Nano Banana 16-bit Miami Sunset Bay Panorama (448x252)
    if (imgReady(IMG.bgMiami)) {
      g.drawImage(IMG.bgMiami, 0, 0, WW, WH);
    } else {
      var fb = g.createLinearGradient(0, 0, 0, WH);
      fb.addColorStop(0, "#3b346e");
      fb.addColorStop(0.55, "#ff9958");
      fb.addColorStop(1, "#14798c");
      g.fillStyle = fb;
      g.fillRect(0, 0, WW, WH);
    }

    // Subtle animated golden sun shimmer glints dancing on the bay water (y = 148..178)
    for (var wy = 149; wy < 178; wy += 3) {
      var depth = (wy - 148) / 30;
      var shimmerW = Math.round(12 + depth * 18 + Math.sin(t * 3.1 + wy * 0.8) * 5);
      var shimmerX = Math.round(268 - shimmerW * 0.5 + Math.sin(t * 2.0 + wy * 0.6) * 4);
      g.fillStyle = depth < 0.4 ? "rgba(255, 244, 184, 0.42)" : "rgba(255, 198, 118, 0.30)";
      g.fillRect(shimmerX, wy, shimmerW, 1);
    }

    // Distant pink coastal birds gliding across the Miami sunset sky
    for (i = 0; i < 4; i++) {
      var bx = ((st.birdBase + i * 38 + t * (9 + i * 1.5)) % (WW + 40)) - 20;
      var by = 52 + (i & 1 ? -6 : 5);
      drawSeagull(g, bx, by, t, i * 1.3, 1);
    }

    // Bridge vertical layout (keeps entire Miami skyline y=0..146 & bay water y=146..180 clearly visible!)
    var roadTop = 180;
    var medianY = 195;
    var roadBot = 224;
    var deckBot = 233;
    var groundY = 219;

    // 2. Bridge concrete piers & arches standing in foreground ocean water (y = 233..252)
    var PIER_SPAN = 116, PIER_W = 14;
    g.fillStyle = "rgba(10, 38, 56, 0.46)";
    g.fillRect(0, deckBot, WW, 4);
    var p0 = Math.floor((world - PIER_SPAN) / PIER_SPAN);
    var p1 = Math.floor((world + WW + PIER_SPAN) / PIER_SPAN);
    for (var pi = p0; pi <= p1; pi++) {
      var px = Math.round(pi * PIER_SPAN - world);
      var spanStart = px + PIER_W, spanEnd = px + PIER_SPAN;
      var midX = (spanStart + spanEnd) * 0.5, halfSpan = (spanEnd - spanStart) * 0.5;
      for (x = Math.max(0, Math.floor(spanStart)); x <= Math.min(WW - 1, Math.ceil(spanEnd)); x++) {
        var archH = Math.round(8 * Math.pow(Math.abs((x - midX) / Math.max(1, halfSpan)), 2.3));
        if (archH > 0) {
          g.fillStyle = "#7c7284";
          g.fillRect(x, deckBot, 1, archH);
          g.fillStyle = "#514a61";
          g.fillRect(x, deckBot + archH - 1, 1, 1);
        }
      }
      if (px + PIER_W >= -4 && px <= WW + 4) {
        var waterLine = WH - 4, pierH = Math.max(6, waterLine - deckBot);
        g.fillStyle = "#b09e9c"; g.fillRect(px, deckBot, PIER_W, pierH);
        g.fillStyle = "#676078"; g.fillRect(px, deckBot, 3, pierH);
        g.fillStyle = "#f2cca4"; g.fillRect(px + PIER_W - 2, deckBot, 2, pierH);
        g.fillStyle = "#d6b8a2"; g.fillRect(px - 2, deckBot, PIER_W + 4, 3);
        g.fillStyle = "rgba(228, 252, 255, 0.75)";
        g.fillRect(px - 2 + Math.round(Math.sin(t * 3.6 + pi)), waterLine, PIER_W + 4, 1);
      }
    }

    // 3. Scrolling Nano Banana Coastal Palms & US Interstate Sign Gantries behind far parapet!
    var GANTRY_SPAN = 960;
    var GANTRY_LABELS = ["MIAMI", "KEY WEST", "OCEAN DR"];
    var PALM_SPAN = 310;
    var cp0 = Math.floor((world - 80) / PALM_SPAN);
    var cp1 = Math.floor((world + WW + 80) / PALM_SPAN);
    for (var ci = cp0; ci <= cp1; ci++) {
      var cpx = Math.round(ci * PALM_SPAN + 150 - world);
      if (cpx < -70 || cpx > WW + 70) continue;
      if (Math.abs(((ci * PALM_SPAN + 150) % GANTRY_SPAN + GANTRY_SPAN) % GANTRY_SPAN - 380) < 95) continue;
      var pImg = (ci & 1) ? IMG.palm2 : IMG.palm1;
      if (imgReady(pImg)) {
        g.drawImage(pImg, Math.round(cpx - pImg.naturalWidth * 0.5), roadTop - 5 - pImg.naturalHeight);
      }
    }

    var g0 = Math.floor((world - 110) / GANTRY_SPAN);
    var g1 = Math.floor((world + WW + 110) / GANTRY_SPAN);
    for (var gi = g0; gi <= g1; gi++) {
      var gx = Math.round(gi * GANTRY_SPAN + 380 - world);
      if (gx < -90 || gx > WW + 90) continue;
      var lbl = GANTRY_LABELS[((gi % GANTRY_LABELS.length) + GANTRY_LABELS.length) % GANTRY_LABELS.length];
      var sW = lbl.length * 4 + 10, sH = 14, armTop = roadTop - 52;
      var sX = gx - Math.round(sW * 0.35), sY = armTop - 2;
      g.fillStyle = "#686e82"; g.fillRect(gx, armTop, 3, roadTop - armTop - 5);
      g.fillStyle = "#f2cfa8"; g.fillRect(gx + 2, armTop, 1, roadTop - armTop - 5);
      g.fillStyle = "#7a8094"; g.fillRect(sX - 3, armTop + 2, sW + 8, 1); g.fillRect(sX - 3, armTop + 5, sW + 8, 1);
      g.fillStyle = "#0a3d2c"; g.fillRect(sX - 1, sY - 1, sW + 2, sH + 2);
      g.fillStyle = "#116b4c"; g.fillRect(sX, sY, sW, sH);
      g.fillStyle = "#f2f7f2";
      g.fillRect(sX + 1, sY + 1, sW - 2, 1); g.fillRect(sX + 1, sY + sH - 2, sW - 2, 1);
      g.fillRect(sX + 1, sY + 1, 1, sH - 2); g.fillRect(sX + sW - 2, sY + 1, 1, sH - 2);
      drawMiniText(g, lbl, sX + 5, sY + 4, "#f7faf7");
    }

    // Far bridge parapet
    g.fillStyle = "#eccaa8"; g.fillRect(0, roadTop - 6, WW, 1);
    g.fillStyle = "#bfa69e"; g.fillRect(0, roadTop - 5, WW, 2);
    g.fillStyle = "#786e82"; g.fillRect(0, roadTop - 3, WW, 3);
    var postOff = Math.floor(world) % 10;
    g.fillStyle = "#544d63";
    for (x = -postOff; x < WW; x += 10) g.fillRect(x, roadTop - 5, 2, 5);

    // Passing golden highway streetlamps
    var LAMP_SPAN = 186;
    var l0 = Math.floor((world - 40) / LAMP_SPAN) - 1;
    var l1 = Math.floor((world + WW + 40) / LAMP_SPAN) + 1;
    var poleTop = roadTop - 48;
    for (var li = l0; li <= l1; li++) {
      var lx = Math.round(li * LAMP_SPAN + 92 - world);
      if (lx < -45 || lx > WW + 45) continue;
      var headX = lx + 8, headY = poleTop + 1;
      var coneH = roadBot - headY;
      var grad = g.createLinearGradient(0, headY, 0, roadBot);
      grad.addColorStop(0, "rgba(255, 224, 140, 0.22)");
      grad.addColorStop(0.55, "rgba(255, 196, 105, 0.08)");
      grad.addColorStop(1, "rgba(255, 175, 90, 0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(headX - 2, headY + 1);
      g.lineTo(headX + 4, headY + 1);
      g.lineTo(headX + 26, headY + coneH);
      g.lineTo(headX - 24, headY + coneH);
      g.closePath();
      g.fill();

      g.fillStyle = "#5d6076"; g.fillRect(lx, poleTop + 3, 2, roadTop - poleTop - 5);
      g.fillStyle = "#f2c896"; g.fillRect(lx + 1, poleTop + 3, 1, roadTop - poleTop - 5);
      g.fillStyle = "#6c7088";
      g.fillRect(lx + 1, poleTop + 2, 2, 1);
      g.fillRect(lx + 2, poleTop + 1, 3, 1);
      g.fillRect(lx + 4, poleTop, 6, 1);
      g.fillStyle = "#fff8d6"; g.fillRect(lx + 7, poleTop + 1, 3, 1);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.65;
      g.drawImage(S.glowGold, headX - 11, headY - 11, 24, 24);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    // 4. Highway bridge asphalt deck + concrete Jersey median + lane dashes
    var rg = g.createLinearGradient(0, roadTop, 0, roadBot);
    rg.addColorStop(0, "#463e52");
    rg.addColorStop(0.45, "#393345");
    rg.addColorStop(1, "#2d2838");
    g.fillStyle = rg;
    g.fillRect(0, roadTop, WW, roadBot - roadTop);

    var dashOff = Math.floor(world) % 36;
    g.fillStyle = "#efe4d8"; g.fillRect(0, roadTop + 1, WW, 1);
    g.fillStyle = "#f2c657";
    for (x = -dashOff; x < WW; x += 36) g.fillRect(x, Math.round((roadTop + medianY) * 0.5) - 1, 16, 1);

    g.fillStyle = "#f0d4b8"; g.fillRect(0, medianY - 3, WW, 1);
    g.fillStyle = "#baa59e"; g.fillRect(0, medianY - 2, WW, 2);
    g.fillStyle = "#796e80"; g.fillRect(0, medianY, WW, 2);
    g.fillStyle = "#3c3547"; g.fillRect(0, medianY + 2, WW, 1);
    var refOff = Math.floor(world) % 32;
    g.fillStyle = "#ffc857";
    for (x = -refOff; x < WW; x += 32) g.fillRect(x, medianY - 2, 2, 1);

    g.fillStyle = "#f5c44e"; g.fillRect(0, medianY + 3, WW, 1);
    var nearDashY = Math.round(medianY + 3 + (roadBot - (medianY + 3)) * 0.46);
    g.fillStyle = "#f7efe6";
    for (x = -dashOff; x < WW; x += 36) g.fillRect(x, nearDashY, 17, 1);
    g.fillStyle = "#efe6dc"; g.fillRect(0, roadBot - 2, WW, 1);

    // 5. HERO NANO BANANA MATTE-BLACK 2035 AUDI RS5 SPORTBACK (4 wheel-spin frames, Misha & Dasha in cabin!)
    var carX = Math.round(92 + st.boostAmt * 22);
    var bob = (Math.sin(t * 15) > 0.76 ? -1 : 0);
    var carTop = groundY - CAR_H + bob;

    // Unified contact shadow under tires & chassis (0px gap!)
    g.fillStyle = "rgba(10, 10, 20, 0.62)";
    g.fillRect(carX + 10, groundY - 1, CAR_W - 18, 3);
    g.fillStyle = "rgba(10, 10, 20, 0.30)";
    g.fillRect(carX + 18, groundY + 2, CAR_W - 34, 1);

    // Red LED taillight motion streak
    var tailLen = Math.round(36 + st.boostAmt * 42);
    var tgr = g.createLinearGradient(carX - tailLen, 0, carX + 8, 0);
    tgr.addColorStop(0, "rgba(255, 34, 66, 0)");
    tgr.addColorStop(0.62, "rgba(255, 34, 66, 0.25)");
    tgr.addColorStop(1, "rgba(255, 48, 78, 0.65)");
    g.fillStyle = tgr;
    g.fillRect(carX - tailLen, carTop + 21, tailLen + 8, 3);

    // Warm-ice LED matrix headlight beam ahead
    var headLen = Math.round(68 + st.boostAmt * 34);
    var hgr = g.createLinearGradient(carX + CAR_W - 10, 0, carX + CAR_W + headLen, 0);
    hgr.addColorStop(0, "rgba(232, 248, 255, 0.50)");
    hgr.addColorStop(0.45, "rgba(255, 236, 196, 0.20)");
    hgr.addColorStop(1, "rgba(255, 224, 175, 0)");
    g.fillStyle = hgr;
    g.beginPath();
    g.moveTo(carX + CAR_W - 10, carTop + 26);
    g.lineTo(carX + CAR_W + headLen, carTop + 20);
    g.lineTo(carX + CAR_W + headLen, groundY + 2);
    g.lineTo(carX + CAR_W - 10, carTop + 36);
    g.closePath();
    g.fill();

    if (imgReady(IMG.audiRS)) {
      var wheelFrame = Math.floor(st.wheelPhase) & 3;
      g.drawImage(IMG.audiRS, 0, wheelFrame * CAR_H, CAR_W, CAR_H, carX, carTop, CAR_W, CAR_H);
    }

    // Additive LED headlight & taillight glow halos
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.72;
    g.drawImage(S.glowRed, carX - 7, carTop + 11, 22, 22);
    g.globalAlpha = 0.80;
    g.drawImage(S.glowWhite, carX + CAR_W - 18, carTop + 19, 24, 18);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Floating pixel hearts drifting gently back from the cabin window
    for (i = 0; i < st.hearts.length; i++) {
      var h = st.hearts[i];
      var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.6) / (h.max * 0.4));
      g.globalAlpha = clamp(ha, 0, 1);
      pixelHeart(g, Math.round(h.x), Math.round(h.y + Math.sin(h.life * 4 + h.ph) * 1.5), 1, "#ff4f86", "#ffd4e3", "#c9265c");
    }
    g.globalAlpha = 1;

    // 6. Foreground bridge concrete girder & fast-scrolling rail posts
    g.fillStyle = "#e8c8a7"; g.fillRect(0, roadBot, WW, 1);
    g.fillStyle = "#bfa8a0"; g.fillRect(0, roadBot + 1, WW, 3);
    g.fillStyle = "#887a86"; g.fillRect(0, roadBot + 4, WW, 3);
    g.fillStyle = "#5a5166"; g.fillRect(0, roadBot + 7, WW, 2);
    var fgOff = Math.floor(world * 1.12) % 18;
    for (x = -fgOff; x < WW; x += 18) {
      g.fillStyle = "#6c6278"; g.fillRect(x, roadBot - 3, 3, 4);
      g.fillStyle = "#f5d7b8"; g.fillRect(x + 2, roadBot - 3, 1, 3);
    }
    g.fillStyle = "#d9bca2"; g.fillRect(0, roadBot - 3, WW, 1);

    // Subtle crisp aerodynamic speed streaks
    for (i = 0; i < st.lines.length; i++) {
      var ln = st.lines[i];
      g.fillStyle = ln.c === 0 ? "rgba(255,244,225,0.34)" : ln.c === 1 ? "rgba(255,204,118,0.34)" : "rgba(104,236,230,0.28)";
      g.fillRect(Math.round(ln.x), ln.y, Math.round(ln.len), 1);
    }
  }

  /* ------------------------------------------------------------------ *
   * SCENE 2: American Palm Boulevard (Nano Banana BG + Walk & Kiss)
   * ------------------------------------------------------------------ */
  function renderScene2(g, st, t) {
    var i;
    if (imgReady(IMG.bgBoardwalk)) {
      g.drawImage(IMG.bgBoardwalk, 0, 0, WW, WH);
    } else {
      g.fillStyle = "#f29b76";
      g.fillRect(0, 0, WW, WH);
    }

    // Animated golden sun-path sparkles on ocean bay behind balustrade (y = 126..150, sun around x = 270)
    for (var wy = 127; wy < 149; wy += 3) {
      var d = (wy - 126) / 23;
      var sw = Math.round(10 + d * 14 + Math.sin(t * 2.8 + wy) * 4);
      var sx = Math.round(270 - sw * 0.5 + Math.sin(t * 1.9 + wy * 0.7) * 3);
      g.fillStyle = "rgba(255, 246, 190, 0.44)";
      g.fillRect(sx, wy, sw, 1);
    }

    // Peaceful coastal seagulls gliding across the sunset sky
    drawSeagull(g, (140 + t * 7.5) % (WW + 30) - 15, 64, t, 0.4, 1);
    drawSeagull(g, (310 - t * 8.5 + WW * 4) % (WW + 30) - 15, 78, t, 2.2, -1);

    // Warm twinkling glow halos on the vintage streetlamps & string-light garlands
    g.globalCompositeOperation = "lighter";
    var lampFlick = 0.44 + 0.10 * Math.sin(t * 4.1);
    g.globalAlpha = lampFlick;
    g.drawImage(S.glowGold, -3, 60, 30, 30);
    g.drawImage(S.glowGold, WW - 27, 60, 30, 30);
    var bulbs = [[24, 92], [35, 95], [50, 99], [73, 101], [372, 100], [391, 98], [412, 95], [425, 92]];
    for (i = 0; i < bulbs.length; i++) {
      g.globalAlpha = 0.24 + 0.14 * Math.sin(t * 3.6 + i * 1.7);
      g.drawImage(S.glowGold, bulbs[i][0] - 7, bulbs[i][1] - 7, 14, 14);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Hero Nano Banana Couple Choreography on clear stone promenade (footY = 220):
    // 0..4.3s: Walk hand-in-hand -> 4.3..5.2s: Gaze holding hands -> 5.2..10.6s: Romantic Hug & Kiss!
    var cx = 224;
    var walkY = 226;
    if (t < 4.3) {
      var wp = smoothstep(0, 4.3, t);
      var pairX = lerp(136, cx, wp);
      var walkFrame = Math.floor(t * 6.2) % 4;
      drawNanoCoupleWalk(g, pairX, walkY, walkFrame);
    } else if (t < 5.25) {
      drawNanoCoupleRomance(g, cx, walkY, 0, 0);
    } else {
      var kissGlow = smoothstep(5.25, 5.9, t);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.28 * kissGlow;
      g.drawImage(S.glowRose, cx - 26, walkY - 40, 52, 46);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      var breath = Math.sin(t * 2.6) > 0.65 ? -1 : 0;
      drawNanoCoupleRomance(g, cx, walkY, 1, breath);
    }

    // Floating pink & golden pixel hearts rising above the couple
    for (i = 0; i < st.hearts.length; i++) {
      var h = st.hearts[i];
      var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.55) / (h.max * 0.45));
      g.globalAlpha = clamp(ha, 0, 1);
      pixelHeart(
        g,
        Math.round(h.x + Math.sin(h.life * 3.4 + h.ph) * 2.5),
        Math.round(h.y),
        1,
        h.gold ? "#ffd35c" : "#ff528a",
        h.gold ? "#fff6c2" : "#ffd6e6",
        h.gold ? "#cc8c2b" : "#bf245b"
      );
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * SCENE 3: Resorts Montage (3A Santorini Terrace -> 3B Tropical Cove)
   * ------------------------------------------------------------------ */
  function renderScene3A(g, t) {
    if (imgReady(IMG.bgSantorini)) {
      g.drawImage(IMG.bgSantorini, 0, 0, WW, WH);
    } else {
      g.fillStyle = "#3a457a";
      g.fillRect(0, 0, WW, WH);
    }

    // Shimmering Aegean sunset glints on caldera water (y = 104..156, sun around x = 224)
    for (var wy = 106; wy < 155; wy += 4) {
      var d = (wy - 104) / 52;
      var sw = Math.round(8 + d * 14 + Math.sin(t * 2.6 + wy * 0.6) * 4);
      var sx = Math.round(224 - sw * 0.5 + Math.sin(t * 1.7 + wy * 0.4) * 3);
      g.fillStyle = "rgba(255, 232, 168, 0.36)";
      g.fillRect(sx, wy, sw, 1);
    }

    // Warm candle-lantern glow halos on the left & right Santorini stone parapet pillars
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.46 + 0.12 * Math.sin(t * 5.0);
    g.drawImage(S.glowGold, 43, 134, 30, 30);
    g.globalAlpha = 0.46 + 0.12 * Math.sin(t * 5.0 + 1.8);
    g.drawImage(S.glowGold, 375, 134, 30, 30);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Nano Banana Couple on Santorini Sunset Terrace (cx = 224, footY = 222):
    // 0..2.0s: Snuggled sunset cuddle -> 2.0..4.1s: Retro camera travel photo + flash -> 4.1..5.6s: Kiss!
    var cx = 224, fy = 230;
    if (t < 2.0) {
      drawNanoCoupleRomance(g, cx, fy, 2, 0);
    } else if (t < 4.15) {
      drawNanoCoupleRomance(g, cx, fy, 3, 0);
    } else {
      drawNanoCoupleRomance(g, cx, fy, 1, 0);
    }

    // Sparkling camera flash around t = 2.82..3.52s!
    if (t >= 2.82 && t <= 3.55) {
      var ft = (t - 2.82) / 0.73;
      var flash = ft < 0.16 ? ft / 0.16 : Math.pow(1 - (ft - 0.16) / 0.84, 2.2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = clamp(flash * 0.92, 0, 1);
      g.drawImage(S.glowWhite, cx - 42, fy - 56, 76, 76);
      g.fillStyle = "rgba(255, 252, 240, " + (flash * 0.38).toFixed(2) + ")";
      g.fillRect(0, 0, WW, WH);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      if (flash > 0.2) {
        drawSparkleStar(g, cx - 12, fy - 22, Math.round(2 + flash * 6), "#fff7cc", "#ffffff");
        drawSparkleStar(g, cx + 10, fy - 30, Math.round(1 + flash * 3), "#ffd4ec", "#ffffff");
      }
    }

    // Gentle rising pixel heart
    var hCycle = (t * 0.42) % 1;
    g.globalAlpha = clamp(Math.sin(hCycle * Math.PI) * 0.92, 0, 1);
    pixelHeart(g, Math.round(cx - 3 + Math.sin(t * 3) * 2), Math.round(fy - 38 - hCycle * 16), 1, "#ff5c93", "#ffd9e8", "#c2245b");
    g.globalAlpha = 1;
  }

  function renderScene3B(g, t) {
    var i;
    if (imgReady(IMG.bgTropical)) {
      g.drawImage(IMG.bgTropical, 0, 0, WW, WH);
    } else {
      g.fillStyle = "#2b4278";
      g.fillRect(0, 0, WW, WH);
    }

    // Subtle twinkling twilight stars & turquoise lagoon surf glints
    for (i = 0; i < 8; i++) {
      var stX = (42 + i * 53) % (WW - 24);
      var stY = 14 + ((i * 19) % 44);
      if (Math.sin(t * 3.4 + i * 1.9) > 0.45) {
        g.fillStyle = "#fff9dc";
        g.fillRect(stX, stY, 1, 1);
      }
    }
    for (var lx = 44; lx < 306; lx += 28) {
      var ly = 158 + Math.round(Math.sin(lx * 0.05 + t * 2.1) * 3);
      g.fillStyle = "rgba(230, 255, 252, 0.50)";
      g.fillRect(lx + Math.round(Math.sin(t * 1.8 + lx) * 3), ly, 6, 1);
    }

    // Warm flickering glow on the thatched beach cabana's hanging rattan lanterns
    g.globalCompositeOperation = "lighter";
    var cabLanterns = [[325, 146], [352, 145], [386, 147], [400, 146], [423, 146]];
    for (i = 0; i < cabLanterns.length; i++) {
      g.globalAlpha = 0.28 + 0.12 * Math.sin(t * 4.2 + i * 1.4);
      g.drawImage(S.glowGold, cabLanterns[i][0] - 10, cabLanterns[i][1] - 10, 20, 20);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Barefoot Nano Banana Misha & Dasha strolling along the golden sandy beach (x = 96 -> 244, footY = 222)
    var walkProg = clamp((t - 5.2) / 6.0, 0, 1);
    var pairX = lerp(102, 242, walkProg);
    var sandY = 222;
    var strideCol = Math.floor(t * 4.4) & 1;
    var walkBob = Math.floor(t * 8.8) & 1 ? -1 : 0;

    // Tiny wet footprints trailing softly in the golden sand behind them
    for (var fp = 1; fp <= 7; fp++) {
      var fpx = Math.round(pairX - 16 - fp * 10);
      if (fpx > 12 && fpx < pairX - 12) {
        g.fillStyle = "rgba(138, 92, 52, " + Math.max(0.08, 0.34 - fp * 0.04).toFixed(2) + ")";
        g.fillRect(fpx, sandY - 2 + (fp & 1), 3, 1);
        g.fillRect(fpx + 5, sandY + 1 - (fp & 1), 3, 1);
      }
    }

    drawNanoSwimChar(g, false, strideCol, pairX - 10, sandY - 1, { bob: walkBob });
    drawNanoSwimChar(g, true, (strideCol + 1) & 1, pairX + 10, sandY + 1, { bob: walkBob });

    // Floating hearts above barefoot beach stroll
    for (var hi = 0; hi < 2; hi++) {
      var hCycle = (t * 0.45 + hi * 0.5) % 1;
      var hx = Math.round(pairX + (hi ? 6 : -6) + Math.sin(t * 3 + hi * 2) * 3);
      var hy = Math.round(sandY - 48 - hCycle * 18);
      g.globalAlpha = clamp(Math.sin(hCycle * Math.PI) * 0.95, 0, 1);
      pixelHeart(g, hx, hy, 1, hi ? "#ffd15c" : "#ff5c93", "#fff0f6", "#bf245b");
    }
    g.globalAlpha = 1;

    // Twinkling golden-emerald tropical fireflies
    for (i = 0; i < 12; i++) {
      var fx = Math.round(((i * 41 + 19) % WW) + Math.sin(t * (0.8 + (i % 3) * 0.3) + i) * 7);
      var fy = Math.round(138 + ((i * 29) % 98) + Math.cos(t * 0.9 + i * 1.7) * 4);
      var pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8 + i * 2.1), 2);
      if (pulse > 0.38) {
        g.fillStyle = "rgba(255, 248, 160, " + pulse.toFixed(2) + ")";
        g.fillRect(fx, fy, 1, 1);
      }
    }
  }

  function renderScene3(g, st, t) {
    if (t < 5.1) {
      renderScene3A(g, t);
    } else if (t > 6.1) {
      renderScene3B(g, t);
    } else {
      var mix = smoothstep(5.1, 6.1, t);
      renderScene3A(g, t);
      var sg = S.subBuf.getContext("2d");
      sg.clearRect(0, 0, WW, WH);
      renderScene3B(sg, t);
      g.save();
      g.globalAlpha = mix;
      g.drawImage(S.subBuf, 0, 0);
      g.restore();
    }
  }

  /* ------------------------------------------------------------------ *
   * SCENE 4: Sunny Ocean & Nano Banana Luxury Yacht · Leap & Swim
   * ------------------------------------------------------------------ */
  // Scene 4 uses the original heads and swimwear, but not the sheet's two
  // near-identical pairs of feet. Each pose has a near AND a far chain.
  // Local coordinates start at the hip; negative Y points towards the head.
  var YACHT = { bow: 234, entry: 298, rest: 382, water: 209, launch: 2.74,
    flight: 1.06, contact: 0.82, surface: 4.52, settle: 8.86, float: 9.65 };
  var RUN_LEG = [
    [6,5, 9,10, 12,10], [4,7, 5,12, 8,12], [0,7, -1,13, 2,13], [-3,6, -7,10, -5,12],
    [-5,4, -11,5, -12,3], [-2,3, -7,-1, -9,-2], [4,2, -2,2, -4,1], [7,3, 5,7, 8,7]
  ];
  var RUN_ARM = [
    [-5,-6, -8,-10], [-4,-5, -5,-9], [-1,-5, 2,-8], [3,-6, 8,-9],
    [5,-9, 9,-14], [4,-10, 7,-15], [1,-8, 5,-12], [-3,-7, -2,-11]
  ];
  var KICK = [
    [1,6, 0,13, -1,16], [-1,6, -3,13, -4,16], [-3,5, -6,10, -8,12], [-2,5, -4,12, -5,15],
    [1,6, 3,13, 3,16], [3,6, 5,11, 6,14], [2,6, 3,13, 4,16], [0,6, -1,13, -2,16]
  ];
  var STROKE = [
    [0,-19, -1,-31], [3,-18, 5,-27], [6,-13, 9,-18], [7,-8, 9,-6],
    [3,-3, 4,4], [-4,-3, -3,3], [-9,-8, -6,-13], [-7,-15, -3,-25]
  ];
  var DIVE_TILT = [18, 38, 59, 78, 96, 114, 132, 147];
  var DIVE_ARM = [
    [-7,-8, -8,-15], [-7,-15, -7,-24], [-5,-19, -5,-29], [-4,-20, -4,-32],
    [-4,-21, -3,-33], [-3,-21, -2,-33], [-2,-21, -2,-33], [-2,-21, -2,-33]
  ];
  var DIVE_LEG = [
    [4,6, -2,11, -4,10], [6,5, -1,8, -4,7], [5,6, -1,10, -4,10], [3,7, -2,13, -4,14],
    [1,7, -2,14, -3,16], [0,7, -1,14, -2,17], [0,7, 0,14, -1,17], [0,7, 0,14, 0,17]
  ];
  var TREAD_ARM = [[5,-8, 11,-10], [6,-7, 12,-7], [5,-5, 9,-4], [3,-5, 6,-6]];
  var suitParts = [], yachtFrames = [], PIVOT = 39, TILE = 78;

  function yachtPart(d) {
    var im = IMG.coupleSwim;
    if (!imgReady(im)) return null;
    if (suitParts[d]) return suitParts[d];
    var row = d * 48, head = makeCanvas(34, 48), body = makeCanvas(34, 48);
    var h = head.getContext("2d"), b = body.getContext("2d"), front = null;
    // Narrow strips isolate the authored torso from the old static arms.
    var bands = d ? [[12,24,12,4],[13,28,12,2],[14,30,10,3],[13,33,11,3]]
                  : [[11,22,10,2],[11,24,11,3],[11,27,11,5],[11,32,10,4],[11,36,10,4]];
    h.drawImage(im, 0,row,34,d ? 24 : 23, 0,0,34,d ? 24 : 23);
    if (d) h.drawImage(im, 2,row+24,9,4, 2,24,9,4); // the loose end of Dasha's hair
    if (d) {
      front = makeCanvas(34,48);
      var fg = front.getContext("2d");
      [[7,2,21,9],[9,11,16,5],[12,16,13,4],[15,20,7,2]].forEach(function(q) {
        fg.drawImage(im,68+q[0],48+q[1],q[2],q[3],q[0],q[1],q[2],q[3]);
      });
    }
    for (var i = 0; i < bands.length; i++) {
      var s = bands[i];
      b.drawImage(im, s[0],row+s[1],s[2],s[3], s[0],s[1],s[2],s[3]);
    }
    return suitParts[d] = { head: head, front: front, body: body, hx: d ? 18 : 16, hy: d ? 35 : 36,
      neck: d ? 24 : 22 };
  }

  // Integer brush with clipped corners. No antialiased vector strokes,
  // pixel readback, or fractional world placement, even on a rotating limb.
  function pixelBone(g, a, b, w, col) {
    var n = Math.max(1, Math.abs(b[0]-a[0]), Math.abs(b[1]-a[1]));
    var r = w >> 1;
    g.fillStyle = col;
    for (var i = 0; i <= n; i++) {
      var x = Math.round(lerp(a[0],b[0],i/n))-r, y = Math.round(lerp(a[1],b[1],i/n))-r;
      if (w >= 4) {
        g.fillRect(x+1,y,w-2,w);
        g.fillRect(x,y+1,w,w-2);
      } else g.fillRect(x,y,w,w);
    }
  }

  function yachtFrame(d, mode, f) {
    var parts = yachtPart(d);
    if (!parts) return null;
    var cache = yachtFrames[d] || (yachtFrames[d] = {});
    var key = mode + f;
    if (cache[key]) return cache[key];
    var tilt, pitch, nearLeg, farLeg, nearArm, farArm, farX = -2, nearX = 1;
    var opp = (f + 4) & 7, headFront = false;
    if (mode === "run") {
      tilt = 6; pitch = 2;
      nearLeg = RUN_LEG[f]; farLeg = RUN_LEG[opp];
      nearArm = RUN_ARM[f]; farArm = RUN_ARM[opp];
    } else if (mode === "gather") {
      tilt = 15; pitch = 6;
      nearLeg = [6,4, 1,9, 5,9]; farLeg = [1,4, -6,8, -3,9];
      nearArm = [-6,-6, -11,-9]; farArm = [1,-6, 4,-6];
    } else if (mode === "dive") {
      tilt = DIVE_TILT[f]; pitch = Math.max(5, tilt - 37);
      nearLeg = DIVE_LEG[f]; farLeg = DIVE_LEG[Math.min(7, f+2)];
      nearArm = DIVE_ARM[f]; farArm = DIVE_ARM[Math.min(7, f+1)];
    } else if (mode === "swim") {
      tilt = 85 + [0,-2,-4,-2,0,2,3,1][f];
      pitch = [17,19,17,10,3,-3,2,11][f];
      nearLeg = KICK[(f*2)&7]; farLeg = KICK[(f*2+4)&7];
      nearArm = STROKE[f]; farArm = STROKE[opp];
    } else {
      var turn = mode === "settle" ? f/7 : 1;
      tilt = Math.round(lerp(80, 5, turn));
      pitch = Math.round(lerp(14, 0, turn));
      nearLeg = KICK[f]; farLeg = KICK[opp];
      nearArm = TREAD_ARM[f&3];
      var farHand = TREAD_ARM[(f+2)&3];
      farArm = [-farHand[0],farHand[1],-farHand[2],farHand[3]];
      farX = -3; nearX = 1;
      // The outside swimmer turns through a front view to face her partner.
      headFront = d && mode === "settle" && f >= 4 && f <= 5;
    }
    var dry = makeCanvas(TILE,TILE), g = dry.getContext("2d");
    var ang = tilt*Math.PI/180, cs = Math.cos(ang), sn = Math.sin(ang);
    function point(x,y) { return [PIVOT+Math.round(cs*x-sn*y), PIVOT+Math.round(sn*x+cs*y)]; }
    function limb(data, leg, near) {
      var x0 = near ? nearX : farX, p = [point(x0,leg ? 0 : -11)];
      for (var k = 0; k < data.length; k += 2) {
        var reach = leg && mode === "swim" ? 1.16 : 1;
        p.push(point(data[k]+x0,data[k+1]*reach));
      }
      var w = leg ? [6,5,4] : [5,4], base = near ? (d ? "#ffcab0" : "#fbb183") : (d ? "#d6908e" : "#db8b74");
      var edge = near ? (d ? "#804752" : "#784047") : "#774b55";
      for (k = 0; k < w.length; k++) pixelBone(g,p[k],p[k+1],w[k],edge);
      for (k = 0; k < w.length; k++) pixelBone(g,p[k],p[k+1],w[k]-2,base);
      if (near) {
        var tip = p[p.length-1];
        g.fillStyle = d ? "#ffe0c9" : "#ffd0a1"; g.fillRect(tip[0]-1,tip[1]-1,2,1);
      }
      if (leg && !d) { // short charcoal swim trunks follow the raised thigh
        var mid = [Math.round(lerp(p[0][0],p[1][0],0.44)),Math.round(lerp(p[0][1],p[1][1],0.44))];
        pixelBone(g,p[0],mid,6,near ? "#343239" : "#29282f");
        pixelBone(g,p[0],mid,3,near ? "#504d54" : "#3c3942");
      }
      return Math.max.apply(null,p.slice(1).map(function(v){ return v[1]-PIVOT+2; }));
    }
    var farSole = limb(farLeg,true,false);
    limb(farArm,false,false);
    var sole = Math.max(farSole,limb(nearLeg,true,true));
    g.save(); g.translate(PIVOT,PIVOT); g.rotate(ang);
    g.drawImage(parts.body,-parts.hx,-parts.hy); g.restore();
    limb(nearArm,false,true);
    var neck = point(0, parts.neck-parts.hy);
    g.save(); g.translate(neck[0],neck[1]); g.rotate(pitch*Math.PI/180);
    var faceScale = mode === "swim" ? 0.86 : mode === "dive" ? lerp(1,0.86,f/7) :
      mode === "settle" ? lerp(0.86,0.95,f/7) : mode === "tread" ? 0.95 : 1;
    g.scale(faceScale,faceScale);
    if (headFront) g.drawImage(parts.front,-18,-22);
    else g.drawImage(parts.head,-parts.hx,-parts.neck);
    g.restore();
    // The recovering forearm passes in front of the cheek, not behind the hair.
    if ((mode === "dive" && f >= 2) || (mode === "swim" && f >= 6)) {
      var elbow = point(nearArm[0]+nearX,nearArm[1]), wrist = point(nearArm[2]+nearX,nearArm[3]);
      pixelBone(g,elbow,wrist,4,d ? "#804752" : "#784047");
      pixelBone(g,elbow,wrist,2,d ? "#ffcab0" : "#fbb183");
    }
    // A cached wet copy is used only BELOW the surface, and becomes more
    // transparent with depth. Transparent areas never tint the backdrop.
    var wet = makeCanvas(TILE,TILE), wg = wet.getContext("2d");
    wg.drawImage(dry,0,0); wg.globalCompositeOperation = "source-atop";
    wg.fillStyle = "rgba(25,140,159,0.55)"; wg.fillRect(0,0,TILE,TILE);
    return cache[key] = { dry: dry, wet: wet, sole: sole };
  }

  function blitYachtActor(g, fr, hipX, hipY, water, flip) {
    if (!fr) return;
    g.save();
    g.translate(Math.round(hipX),Math.round(hipY));
    if (flip) g.scale(-1,1);
    var line = water == null ? TILE : Math.round(water)-Math.round(hipY)+PIVOT;
    var cut = clamp(line,0,TILE);
    if (cut) g.drawImage(fr.dry,0,0,TILE,cut,-PIVOT,-PIVOT,TILE,cut);
    var mid = clamp(line+5,0,TILE), end = clamp(line+12,0,TILE);
    if (mid > cut) {
      g.globalAlpha = 0.82;
      g.drawImage(fr.wet,0,cut,TILE,mid-cut,-PIVOT,cut-PIVOT,TILE,mid-cut);
    }
    if (end > mid) {
      g.globalAlpha = 0.40;
      g.drawImage(fr.wet,0,mid,TILE,end-mid,-PIVOT,mid-PIVOT,TILE,end-mid);
    }
    g.restore();
  }

  function yachtSwimX(t) { return lerp(YACHT.entry,YACHT.rest,smoothstep(YACHT.surface,YACHT.float,t)); }
  function launchTime(d) { return YACHT.launch + (d ? 0 : 0.10); }
  function entryTime(d) { return launchTime(d) + YACHT.flight*YACHT.contact; }
  function entryX(d) { return YACHT.entry + (d ? 12 : -12); }
  function laneY(d) { return YACHT.water + (d ? 6 : -5); }

  function waterRing(g,x,y,r,front,alpha) {
    g.save(); g.globalAlpha = alpha; g.fillStyle = "#d5fbef";
    for (var k = 0; k < 13; k++) {
      var a = Math.PI*k/12*(front ? 1 : -1);
      g.fillRect(Math.round(x+r*Math.cos(a)),Math.round(y+r*0.19*Math.sin(a)),k%3 ? 2 : 3,1);
    }
    g.restore();
  }

  function yachtWake(g,x,y,t,d,speed) {
    g.save();
    var cycle = t*2.7 + d*0.51;
    for (var k=0; k<5; k++) {
      var age = (cycle*0.48+k/5)%1, xx = Math.round(x-12-age*23), yy = Math.round(y+Math.sin(age*7+d)*2);
      g.globalAlpha = (1-age)*speed;
      g.fillStyle = k&1 ? "#b3f7ef" : "#f1ffff";
      g.fillRect(xx,yy,2+Math.round(age*3),1);
      if (!(k&1)) {
        g.fillRect(xx-2,yy-1,2,1);
        g.fillStyle = "#8ae0df"; g.fillRect(xx+1,yy+2+Math.round((1-age)*4),2,1);
      }
    }
    g.restore();
  }

  function renderYachtPair(g,t) {
    for (var d=0; d<2; d++) {
      var launch = launchTime(d), offset = d ? 11 : -12, y = laneY(d), at = entryTime(d);
      var runStart = 151+offset, runEnd = YACHT.bow+offset;
      var p, x, fr, hipY, deck, f;
      if (t < launch) {
        p = clamp(t/(launch-0.09),0,1);
        x = lerp(runStart,runEnd,0.82*p+0.18*p*p);
        deck = 121 + Math.round(Math.sin(t*2.1)*1.5) + Math.round(lerp(46,48,p)) + (d ? 1 : -1);
        f = (Math.floor((x-runStart)/3.35)+(d ? 3 : 0))&7;
        var gather = t >= launch-0.12;
        fr = yachtFrame(d,gather ? "gather" : "run",gather ? 0 : f);
        var lift = !gather && (f&3) === 3 ? 2 : 0;
        drawContactShadow(g,x,deck,7-lift,2,0.24);
        if (fr) blitYachtActor(g,fr,x,deck-fr.sole-lift,null,false);
      } else if (t < launch+YACHT.flight) {
        p = (t-launch)/YACHT.flight;
        f = Math.min(7,Math.floor(p*8));
        fr = yachtFrame(d,"dive",f);
        var gathered = yachtFrame(d,"gather",0);
        deck = 121+Math.round(Math.sin(launch*2.1)*1.5)+48+(d ? 1 : -1);
        var startY = deck-(gathered ? gathered.sole : 10), c = YACHT.contact;
        // The finger tips of the entry pose meet the surface at p=c.
        x = runEnd+(entryX(d)-25-runEnd)*p/c;
        hipY = startY-118*p+(y-23-startY+118*c)*p*p/(c*c);
        blitYachtActor(g,fr,x,hipY,y,false);
      } else if (t >= YACHT.surface) {
        var b = t*1.22+d*0.44, settle = smoothstep(YACHT.settle,YACHT.float,t);
        var wave = y+Math.round(Math.sin(t*3.1+d*1.8));
        var emerge = smoothstep(YACHT.surface,YACHT.surface+0.56,t);
        x = yachtSwimX(t)+offset+(d ? 4 : -4)*emerge*(1-settle);
        var floating = t >= YACHT.float, turning = !floating && t >= YACHT.settle;
        f = turning ? Math.min(7,Math.floor(settle*8)) : Math.floor(b*8)&7;
        fr = yachtFrame(d,floating ? "tread" : turning ? "settle" : "swim",f);
        hipY = wave+Math.round(lerp(-1,12,settle)+(1-emerge)*31+Math.sin(b*Math.PI*2)*(1+settle));
        if (settle) {
          var rad = 8+((t*0.78+d*0.47)%1)*13;
          waterRing(g,x,wave,rad,false,settle*0.57);
        }
        yachtWake(g,x,wave,t,d,(1-settle)*emerge);
        blitYachtActor(g,fr,x,hipY,wave,!!d && (floating || (turning && f>=6)));
        if (emerge>0.38) {
          g.fillStyle = "#bdf3e7";
          g.fillRect(Math.round(x-5),wave+1,5,1);
          g.fillRect(Math.round(x+(settle>0.5 ? 7 : 15)),wave,3,1);
        }
        if (settle) waterRing(g,x,wave,rad,true,settle*0.78);
      }
      // A low fan at first contact, then separate flared jets for each lane.
      var age = (t-at)/0.82;
      if (age >= 0 && age < 1) {
        var h = Math.round(21*Math.sin(Math.PI*Math.sqrt(age))*(1-age*0.3));
        var w = Math.round(6+14*Math.sqrt(age)), ex = entryX(d);
        g.fillStyle = "#62cbd4"; g.fillRect(ex-w,y,w*2+1,2);
        // Foamy bowl at the base, thin arcing sheets and detached beads at the rim.
        for (var row=0; row<h*0.39; row++) {
          var half = Math.max(2,w-Math.round(row*1.35));
          g.fillStyle = row<2 ? "#b3f6ea" : "#80dfe0"; g.fillRect(ex-half,y-row,2*half+1,1);
        }
        for (var k=-2; k<=2 && h>0; k++) {
          var jet = Math.round(h*[0.78,0.54,1.08,0.64,0.87][k+2]);
          var foot = [ex+k*2,y], bend = [ex+k*4,y-Math.round(jet*0.54)];
          var tip = [Math.round(ex+k*w/2)+(d ? 1 : -1),y-jet];
          pixelBone(g,foot,bend,5,"#86e4e6"); pixelBone(g,bend,tip,3,"#b2f6ec");
          pixelBone(g,[bend[0],bend[1]-1],tip,2,"#e3ffff");
          g.fillStyle = "#ffffff"; g.fillRect(tip[0],tip[1]-2,2,2);
        }
      }
    }
  }

  function renderScene4(g, st, t) {
    var i;
    if (imgReady(IMG.bgOcean)) {
      g.drawImage(IMG.bgOcean, 0, 0, WW, WH);
    } else {
      g.fillStyle = "#22a8cf";
      g.fillRect(0, 0, WW, WH);
    }

    // Gliding coastal seagulls across sunny azure sky
    for (i = 0; i < 3; i++) {
      var gx = ((WW * (0.14 + i * 0.28) + t * (9 + i * 2.2)) % (WW + 32)) - 16;
      var gy = 34 + (i % 3) * 16;
      drawSeagull(g, gx, gy, t, i * 1.6, 1);
    }

    // Crisp twinkling sun diamonds on the crystal-turquoise ocean water
    for (i = 0; i < 16; i++) {
      var spx = (i * 59 + 27) % WW;
      var spy = 132 + ((i * 37) % 108);
      if (Math.sin(t * 5.0 + i * 2.3) > 0.68) {
        g.fillStyle = "#ffffff";
        g.fillRect(spx, spy, 2, 1);
        g.fillRect(spx, spy - 1, 1, 3);
      }
    }

    // Nano Banana Sleek White Luxury Motor Yacht (276x83, hull waterline at y = 81)
    var yachtX = -22;
    var waterY = 202;
    var yachtBob = Math.round(Math.sin(t * 2.1) * 1.5);
    var yachtTop = waterY - 81 + yachtBob;

    // Gentle hull shadow & lapping white sea-foam along yacht waterline
    g.fillStyle = "rgba(8, 76, 102, 0.36)";
    g.fillRect(yachtX + 18, waterY + 1, 232, 5);
    if (imgReady(IMG.yacht)) {
      g.drawImage(IMG.yacht, yachtX, yachtTop);
    }
    var foamShift = Math.round(Math.sin(t * 3.8) * 2);
    g.fillStyle = "rgba(238, 253, 255, 0.85)";
    g.fillRect(yachtX + 16 + foamShift, waterY, 234, 1);
    g.fillStyle = "rgba(130, 244, 242, 0.50)";
    g.fillRect(yachtX + 12 - foamShift, waterY + 2, 242, 1);

    renderYachtPair(g, t);
    if (t >= YACHT.settle) {
      for (i = 0; i < st.hearts.length; i++) {
        var h = st.hearts[i];
        var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.55) / (h.max * 0.45));
        g.globalAlpha = clamp(ha, 0, 1);
        pixelHeart(
          g,
          Math.round(h.x + Math.sin(h.life * 3.8 + h.ph) * 2.5),
          Math.round(h.y),
          1,
          h.gold ? "#ffd859" : "#ff528a",
          h.gold ? "#fff8c7" : "#ffd6e6",
          h.gold ? "#cc8c2b" : "#bf245b"
        );
      }
      g.globalAlpha = 1;
    }

    // Concentric animated splash rings & ballistic water droplets
    for (i = 0; i < st.ripples.length; i++) {
      var rp = st.ripples[i];
      if (rp.age < 0) continue;
      var ra = clamp(1 - rp.age / rp.max, 0, 1);
      var rx = Math.round(rp.r);
      var ry = Math.max(2, Math.round(rp.r * 0.24));
      g.fillStyle = "rgba(235, 254, 255, " + (ra * 0.85).toFixed(2) + ")";
      for (var a = 0; a < 28; a++) {
        var ang = (a / 28) * Math.PI * 2;
        g.fillRect(Math.round(rp.x + Math.cos(ang) * rx), Math.round(rp.y + Math.sin(ang) * ry), 2, 1);
      }
    }
    for (i = 0; i < st.drops.length; i++) {
      var dr = st.drops[i];
      g.globalAlpha = clamp(1 - dr.life / dr.max, 0, 1);
      g.fillStyle = dr.col;
      g.fillRect(Math.round(dr.x), Math.round(dr.y), dr.sz, dr.sz);
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * Per-Scene Simulation Updates
   * ------------------------------------------------------------------ */
  function resetSceneState(idx) {
    S.scene = idx;
    S.sceneT = 0;
    S.st = {
      world: 0,
      kmh: 168,
      boostAmt: 0,
      wheelPhase: 0,
      birdBase: 36,
      hearts: [],
      heartTimer: 0.45,
      lines: [],
      lineAcc: 0,
      stepTimer: 0.25,
      flashPlayed: false,
      drops: [],
      ripples: []
    };
    if (idx === 0) {
      S.st.hearts.push(
        { x: 168, y: 178, vx: -18, vy: -10, life: 0.4, max: 2.3, ph: 0.6 },
        { x: 146, y: 170, vx: -22, vy: -9, life: 1.1, max: 2.3, ph: 2.2 }
      );
    }
    updateSceneDots();
  }

  function updateCurrentScene(dt) {
    var st = S.st, t = S.sceneT, i;

    if (S.scene === 0) {
      var boosting = S.ptrBoost || S.keyBoost;
      st.boostAmt += ((boosting ? 1 : 0) - st.boostAmt) * Math.min(1, dt * 2.5);
      var targetKmh = boosting ? 248 : 168 + Math.sin(t * 0.6) * 3;
      st.kmh += (targetKmh - st.kmh) * Math.min(1, dt * 1.1);
      var v = st.kmh * 2.05;
      st.world += v * dt;
      st.wheelPhase += (st.kmh * 0.16) * dt;

      st.heartTimer -= dt;
      if (st.heartTimer <= 0) {
        st.heartTimer = 1.0 + Math.random() * 1.05;
        st.hearts.push({
          x: 168 + st.boostAmt * 22,
          y: 178,
          vx: -18 - Math.random() * 14,
          vy: -10 - Math.random() * 7,
          life: 0,
          max: 2.4,
          ph: Math.random() * Math.PI * 2
        });
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h = st.hearts[i];
        h.life += dt;
        h.x += (h.vx - st.boostAmt * 26) * dt;
        h.y += h.vy * dt;
        if (h.life > h.max) st.hearts.splice(i, 1);
      }

      st.lineAcc += (8 + st.boostAmt * 24) * dt;
      while (st.lineAcc >= 1) {
        st.lineAcc -= 1;
        st.lines.push({
          x: WW + 12,
          y: Math.floor(168 + Math.random() * 76),
          len: 12 + Math.random() * (18 + st.boostAmt * 26),
          sp: 1.45 + Math.random() * 0.9,
          c: Math.random() < 0.45 ? 0 : (Math.random() < 0.72 ? 1 : 2)
        });
      }
      for (i = st.lines.length - 1; i >= 0; i--) {
        var ln = st.lines[i];
        ln.x -= v * ln.sp * dt;
        if (ln.x + ln.len < -8) st.lines.splice(i, 1);
      }
      if (st.lines.length > 60) st.lines.splice(0, st.lines.length - 60);
    } else if (S.scene === 1) {
      if (t < 4.25) {
        st.stepTimer -= dt;
        if (st.stepTimer <= 0) {
          st.stepTimer = 0.40;
          playFoley("step_stone", 0.05);
        }
      }
      if (t >= 5.2 && t <= 10.0) {
        st.heartTimer -= dt;
        if (st.heartTimer <= 0) {
          st.heartTimer = 0.42 + Math.random() * 0.35;
          st.hearts.push({
            x: 224 + (Math.random() - 0.5) * 20,
            y: 190,
            vy: -13 - Math.random() * 7,
            life: 0,
            max: 2.3 + Math.random() * 0.6,
            ph: Math.random() * Math.PI * 2,
            gold: Math.random() < 0.35
          });
        }
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h2 = st.hearts[i];
        h2.life += dt;
        h2.y += h2.vy * dt;
        if (h2.life > h2.max) st.hearts.splice(i, 1);
      }
    } else if (S.scene === 2) {
      if (t >= 2.84 && !st.flashPlayed) {
        st.flashPlayed = true;
        playFoley("clink", 0.08);
      }
    } else if (S.scene === 3) {
      if (t < YACHT.launch-0.12) {
        st.stepTimer -= dt;
        if (st.stepTimer <= 0) {
          st.stepTimer = 0.28;
          playFoley("step_wood", 0.06);
        }
      }
      if (t-dt < YACHT.launch && t >= YACHT.launch) playFoley("whoosh", 0.09);
      for (var d = 0; d < 2; d++) {
        var at = entryTime(d), ex = entryX(d), sy = laneY(d);
        if (t-dt < at && t >= at) {
          if (d) playFoley("whoosh", 0.10);
          var cols = ["#ffffff", "#e2fdff", "#8ef5f2", "#3cd9d6"];
          for (var k = 0; k < 18; k++) {
            var ang = -Math.PI * (0.14 + Math.random()*0.72), spd = 28+Math.random()*58;
            st.drops.push({ x: ex+(Math.random()-0.5)*7, y: sy, vx: Math.cos(ang)*spd,
              vy: Math.sin(ang)*spd, life: 0, max: 0.65+Math.random()*0.48,
              sz: k%3 ? 1 : 2, col: cols[k%4] });
          }
          st.ripples.push({ x: ex, y: sy+1, r: 3, vr: 22, age: 0, max: 1.15 },
            { x: ex, y: sy+2, r: 3, vr: 17, age: -0.18, max: 1.25 });
        }
      }
      for (i = st.drops.length - 1; i >= 0; i--) {
        var dr = st.drops[i];
        dr.life += dt;
        dr.x += dr.vx * dt;
        dr.y += dr.vy * dt;
        dr.vy += 118 * dt;
        if (dr.life > dr.max || dr.y > YACHT.water + 18) st.drops.splice(i, 1);
      }
      for (i = st.ripples.length - 1; i >= 0; i--) {
        var rp = st.ripples[i];
        rp.age += dt;
        if (rp.age > 0) rp.r += rp.vr * dt;
        if (rp.age > rp.max) st.ripples.splice(i, 1);
      }
      if (t >= YACHT.settle) {
        st.heartTimer -= dt;
        if (st.heartTimer <= 0) {
          st.heartTimer = 0.55 + Math.random() * 0.45;
          var curX = yachtSwimX(t);
          st.hearts.push({
            x: curX + (Math.random() - 0.5) * 26,
            y: YACHT.water - 16,
            vy: -11 - Math.random() * 6,
            life: 0,
            max: 2.2 + Math.random() * 0.5,
            ph: Math.random() * Math.PI * 2,
            gold: Math.random() < 0.45
          });
        }
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h4 = st.hearts[i];
        h4.life += dt;
        h4.y += h4.vy * dt;
        if (h4.life > h4.max) st.hearts.splice(i, 1);
      }
    }
  }

  function renderSceneByIndex(g, idx, st, t) {
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    if (idx === 0) renderScene1(g, st, t);
    else if (idx === 1) renderScene2(g, st, t);
    else if (idx === 2) renderScene3(g, st, t);
    else renderScene4(g, st, t);
  }

  /* ------------------------------------------------------------------ *
   * Crisp 1:1 Device-Pixel HUD (MinecraftPixel, Strict 8px Grid, 0 Emoji)
   * ------------------------------------------------------------------ */
  function fitText8(ctx, str, size, maxW) {
    size = snap8(size);
    ctx.font = "400 " + size + "px " + S.font;
    var w = Math.round(ctx.measureText(str).width);
    while (w > maxW && size > 8) {
      size -= 8;
      ctx.font = "400 " + size + "px " + S.font;
      w = Math.round(ctx.measureText(str).width);
    }
    return { w: w, size: size };
  }

  function drawCrispText(ctx, str, x, y, size, o) {
    o = o || {};
    var maxW = o.maxW || S.W * 0.90;
    var fit = fitText8(ctx, str, size, maxW);
    size = fit.size;
    var w = fit.w;
    var u = Math.max(1, Math.round(size / 12));
    var x0 = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2;
    x0 = Math.round(x0);
    y = Math.round(y);

    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = "400 " + size + "px " + S.font;

    var out = o.out || "#161124";
    if (o.shadow) {
      ctx.fillStyle = out;
      ctx.fillText(str, x0 + u * 2, y + u * 2);
      ctx.fillStyle = o.shadow;
      ctx.fillText(str, x0 + u, y + u * 2);
    }
    var dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    ctx.fillStyle = out;
    for (var i = 0; i < 8; i++) {
      ctx.fillText(str, x0 + dirs[i][0] * u, y + dirs[i][1] * u);
    }
    ctx.fillStyle = o.col || "#fff8ee";
    ctx.fillText(str, x0, y);
    ctx.restore();
    return { w: w, size: size, x0: x0, u: u };
  }

  function drawHud() {
    var ctx = S.ctx, W = S.W, H = S.H, dpr = S.dpr;
    var sa = S.safe;
    var compact = S.cssH <= 330;
    var sc = SCENES[S.scene];
    var t = S.sceneT;

    var closeReserve = Math.round((compact ? 144 : 160) * dpr + Math.max(sa.r, sa.l) * dpr);
    var titleMaxW = Math.max(120 * dpr, W - closeReserve * 2);
    var topY = Math.round(Math.max(sa.t * dpr, 0) + (compact ? 10 : 18) * dpr);
    var cx = Math.round(W * 0.5);

    var fadeIn = smoothstep(0.05, 0.55, t);
    var fadeOut = S.autoAdvance ? (1 - smoothstep(sc.dur - 0.65, sc.dur, t)) : 1;
    var alpha = clamp(fadeIn * fadeOut, 0, 1);

    var tSize = snap8((compact ? 16 : clamp(S.cssH * 0.036, 16, 32)) * dpr);
    var sSize = snap8((compact ? 11 : clamp(S.cssH * 0.024, 12, 24)) * dpr);

    var res = drawCrispText(ctx, authoredText(sc.title), cx, topY, tSize, {
      col: "#fff8ee",
      shadow: S.scene === 3 ? "#1e78a8" : "#ff5c93",
      out: "#161124",
      maxW: titleMaxW,
      alpha: alpha
    });

    var subText = sc.sub;
    var subAlpha = alpha * 0.95;
    if (S.scene === 2) {
      subText = t < 5.6 ? sc.subA : sc.subB;
    } else if (S.scene === 3) {
      subAlpha *= (1 - smoothstep(5.1, 5.7, t));
    }
    if (subText && subAlpha > 0.02 && (!compact || H >= 260 * dpr)) {
      var subY = topY + res.size + Math.round((compact ? 4 : 8) * dpr);
      drawCrispText(ctx, authoredText(subText), cx, subY, sSize, {
        col: S.scene === 3 ? "#ffe885" : "#ffd070",
        shadow: "#4d234a",
        out: "#161124",
        maxW: titleMaxW,
        alpha: subAlpha
      });
    }

    if (S.scene === 3 && t >= 5.5) {
      var fA = smoothstep(5.5, 6.45, t);
      var finSize = compact ? snap8(clamp(H * 0.062, 16, 24)) : snap8(clamp(H * 0.044, 24, 40));
      var finY = Math.round(H * (compact ? 0.28 : 0.24));
      var finTxt = "2035 · Весь мир впереди — всегда вместе";
      var finRes = drawCrispText(ctx, finTxt, cx, finY, finSize, {
        col: "#ffe070",
        shadow: "#ff5c8a",
        out: "#14182e",
        maxW: W * 0.90,
        alpha: fA * (1 - smoothstep(sc.dur - 1.9, sc.dur - 0.9, t))
      });
      var hu = Math.max(2, Math.round(finRes.size / 12));
      var heartPad = hu * 10;
      if (finRes.x0 - heartPad > 8 * dpr) {
        ctx.save();
        ctx.globalAlpha = fA * (1 - smoothstep(sc.dur - 1.9, sc.dur - 0.9, t));
        var hy = finY + Math.round((finRes.size - 6 * hu) * 0.5);
        pixelHeart(ctx, finRes.x0 - heartPad, hy, hu, "#ff528a", "#ffd8e8", "#bd2056");
        pixelHeart(ctx, finRes.x0 + finRes.w + hu * 3, hy, hu, "#ff528a", "#ffd8e8", "#bd2056");
        ctx.restore();
      }
      // Warm cinematic fade & title card transitioning straight into the cozy playable Farm!
      if (t >= sc.dur - 2.2) {
        var fadeP = smoothstep(sc.dur - 2.2, sc.dur - 0.45, t);
        var cardA = smoothstep(sc.dur - 1.6, sc.dur - 0.85, t);
        ctx.save();
        ctx.fillStyle = "rgba(20, 17, 36, " + (fadeP * 0.96).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        if (cardA > 0.02) {
          var cSize = snap8(clamp(H * 0.056, 24, 40));
          var cSub = snap8(clamp(H * 0.032, 16, 24));
          var cy0 = Math.round(H * 0.44);
          var cRes = drawCrispText(ctx, authoredText("Прошли годы..."), cx, cy0, cSize, {
            col: "#ffd866", shadow: "#6b381e", out: "#100c1e", maxW: W * 0.88, alpha: cardA
          });
          drawCrispText(ctx, authoredText("Наша уютная дача"), cx, cy0 + cRes.size + Math.round(10 * dpr), cSub, {
            col: "#fff4d8", shadow: "#3a2216", out: "#100c1e", maxW: W * 0.88, alpha: cardA
          });
        }
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Layout, Resize & Integer Camera Framing (Zero Mixels, Zero Bars!)
   * ------------------------------------------------------------------ */
  function readSafeArea() {
    var p = S.probe, cs;
    try { cs = getComputedStyle(p); } catch (e) { return { l: 0, r: 0, t: 0, b: 0 }; }
    return {
      l: parseFloat(cs.paddingLeft) || 0,
      r: parseFloat(cs.paddingRight) || 0,
      t: parseFloat(cs.paddingTop) || 0,
      b: parseFloat(cs.paddingBottom) || 0
    };
  }

  function updateUiLayout() {
    if (!S || !S.closeBtn || !S.dock) return;
    var compact = S.cssH <= 330;
    var btnH = 44;
    var edgeV = compact ? 6 : 12;
    var edgeH = compact ? 8 : 14;

    S.closeBtn.style.top = "max(" + edgeV + "px, calc(env(safe-area-inset-top) + " + (edgeV - 2) + "px))";
    S.closeBtn.style.right = "max(" + edgeH + "px, calc(env(safe-area-inset-right) + " + (edgeH - 2) + "px))";
    S.closeBtn.style.minHeight = btnH + "px";
    S.closeBtn.style.padding = compact ? "0 10px" : "0 14px";
    S.closeBtn.style.fontSize = "16px";

    S.dock.style.bottom = "max(" + edgeV + "px, calc(env(safe-area-inset-bottom) + " + (edgeV - 2) + "px))";
    S.dock.style.left = "calc(50% + (env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)) / 2)";
    S.dock.style.transform = "translateX(-50%)";
    S.prevBtn.style.minHeight = btnH + "px";
    S.prevBtn.style.minWidth = btnH + "px";
    S.nextBtn.style.minHeight = btnH + "px";
    S.nextBtn.style.minWidth = btnH + "px";
  }

  function updateSceneDots() {
    if (!S || !S.dots) return;
    if(S.nextBtn){
      var last=S.scene===SCENES.length-1;
      S.nextBtn.title=last?"Через 60 лет · На дачу":"Следующая сцена";
      S.nextBtn.setAttribute("aria-label",S.nextBtn.title);
      S.nextBtn.replaceChildren(last?document.createTextNode("На дачу"):makePixelIcon("media/sprites/ui/arrow_right.png",">"));
    }
    for (var i = 0; i < S.dots.length; i++) {
      var d = S.dots[i];
      var active = i === S.scene;
      d.btn.setAttribute("aria-pressed", active ? "true" : "false");
      d.btn.style.borderColor = active ? "#ffd866" : "rgba(255,244,230,0.50)";
      d.btn.style.background = active ? "rgba(67,36,64,0.95)" : "rgba(22,16,38,0.84)";
      d.fill.style.width = active ? "0%" : (i < S.scene ? "100%" : "0%");
      d.fill.style.background = active ? "#ff5c93" : "rgba(255,216,102,0.55)";
    }
  }

  function updateActiveDotProgress() {
    if (!S || !S.dots || !S.dots[S.scene]) return;
    var sc = SCENES[S.scene];
    var pct = clamp((S.sceneT / sc.dur) * 100, 0, 100);
    S.dots[S.scene].fill.style.width = pct.toFixed(1) + "%";
  }

  function resize() {
    if (!S) return;
    var cssW = S.root.clientWidth || window.innerWidth || 1;
    var cssH = S.root.clientHeight || window.innerHeight || 1;
    var dpr = Math.max(1, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(cssW * dpr));
    var H = Math.max(1, Math.round(cssH * dpr));
    var safe = readSafeArea();
    if (S.W === W && S.H === H && S.dpr === dpr && S.safe &&
        safe.l === S.safe.l && safe.r === S.safe.r && safe.t === S.safe.t && safe.b === S.safe.b) return;
    S.cssW = cssW;
    S.cssH = cssH;
    S.W = W;
    S.H = H;
    S.dpr = dpr;
    S.canvas.width = W;
    S.canvas.height = H;
    S.ctx.imageSmoothingEnabled = false;

    S.safe = safe;
    // Give the navigation its own band. Even a notch or a shallow viewport cannot put it over the art.
    var bandH = Math.round(((cssH <= 330 ? 56 : 64) + S.safe.b) * dpr);
    var artH = Math.max(1, H - bandH);
    var s = Math.max(1, Math.ceil(Math.max(W / 442, artH / 246)));
    var VW = Math.min(WW, Math.ceil(W / s));
    var VH = Math.min(WH, Math.ceil(artH / s));
    S.L = { s: s, VW: VW, VH: VH, artH: artH };
    updateUiLayout();
  }

  function goScene(nextIdx, dir, playSound) {
    if (!S) return;
    if (nextIdx === SCENES.length) return exit(true, playSound ? "browse" : null);
    var target = ((nextIdx % SCENES.length) + SCENES.length) % SCENES.length;
    if (S.worldBuf && S.transBuf) {
      var tg = S.transBuf.getContext("2d");
      tg.clearRect(0, 0, WW, WH);
      tg.drawImage(S.worldBuf, 0, 0);
      S.trans = { t: 0, dur: 0.72, dir: dir || 1 };
    }
    resetSceneState(target);
    if (playSound) window.__playUiCue?.("browse");
  }

  /* ------------------------------------------------------------------ *
   * Main Animation Frame Loop
   * ------------------------------------------------------------------ */
  function frame(now) {
    if (!S) return;
    S.raf = requestAnimationFrame(frame);
    if (S.portraitPause.matches) {
      S.last = now;
      return; // the existing rotation screen owns this viewport; don't skip content under it
    }
    var dt = S.last ? (now - S.last) / 1000 : 0.016;
    S.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);

    S.totalT += dt;
    S.sceneT += dt;

    var curSc = SCENES[S.scene];
    if (S.autoAdvance && S.sceneT >= curSc.dur) {
      goScene(S.scene + 1, 1, false);
      if (!S) return;
    }

    updateCurrentScene(dt);
    updateActiveDotProgress();

    // 1. Render current scene into fixed 448x252 Nano Banana world buffer
    renderSceneByIndex(S.g, S.scene, S.st, S.sceneT);

    // 2. Smooth cinematic crossfade/slide transition
    if (S.trans) {
      S.trans.t += dt;
      var tp = clamp(S.trans.t / S.trans.dur, 0, 1);
      if (tp >= 1) {
        S.trans = null;
      } else {
        var fade = 1 - smoothstep(0, 1, tp);
        S.g.save();
        S.g.globalAlpha = fade;
        var slide = Math.round((1 - fade) * -10 * S.trans.dir);
        S.g.drawImage(S.transBuf, slide, 0);
        S.g.restore();
      }
    }

    // 3. Compute integer camera window inside 448x252 world buffer & blit at exact integer scale s!
    var L = S.L, s = L.s;
    var maxCamX = Math.max(0, WW - L.VW);
    var maxCamY = Math.max(0, WH - L.VH);
    var wobX = maxCamX >= 4 ? Math.round(Math.sin(S.totalT * 0.65) * 1.2) : 0;
    var camX = clamp(Math.round(maxCamX * 0.5) + wobX, 0, maxCamX);
    var focusY = curSc.focusY || Math.round(WH * 0.62);
    // Keep the walk and terrace actors' feet in frame even under a shallow landscape viewport.
    // Leaving a bottom margin also protects the walk past the corner navigation on small screens.
    var actorFeet = S.scene === 1 ? 227 : S.scene === 2 ? 232 : S.scene === 3 ? 226 : 0;
    var actorMargin = Math.ceil(9 * S.dpr / s);
    if (S.scene === 3 && S.sceneT >= YACHT.surface) {
      var swimmersRight = yachtSwimX(S.sceneT) + 47;
      camX = clamp(Math.max(camX, Math.ceil(swimmersRight - L.VW)), 0, maxCamX);
    }
    var keepActorsY = actorFeet ? actorFeet + actorMargin - L.VH : 0;
    var camY = clamp(Math.max(keepActorsY, Math.round(focusY - L.VH * 0.58)), 0, maxCamY);

    // Center sub-art-pixel remainder cleanly so canvas is 100% covered edge-to-edge
    var drawW = WW * s;
    var drawH = WH * s;
    var remX = Math.round((S.W - L.VW * s) * 0.5);
    var remY = Math.round((L.artH - L.VH * s) * 0.5);
    var dx = -camX * s + Math.min(0, remX);
    var dy = -camY * s + Math.min(0, remY);

    var ctx = S.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, S.W, L.artH);
    ctx.clip();
    ctx.drawImage(S.worldBuf, dx, dy, drawW, drawH);
    ctx.restore();
    // A crisp divider keeps the film frame and the transport controls visually distinct.
    var seam = Math.max(1, Math.round(S.dpr));
    ctx.fillStyle = "#191324";
    ctx.fillRect(0, L.artH, S.W, S.H - L.artH);
    ctx.fillStyle = "#aa6b79";
    ctx.fillRect(0, L.artH, S.W, seam);

    drawHud();
  }

  /* ------------------------------------------------------------------ *
   * Input & Lifecycle Handlers
   * ------------------------------------------------------------------ */
  function onKeyDown(e) {
    if (!S) return;
    var k = e.key, c = e.code;
    if (k === "Escape" || k === "Esc") {
      e.preventDefault(); e.stopPropagation();
      exit();
      return;
    }
    if (k === "Tab") {
      var buttons = Array.from(S.root.querySelectorAll("button"));
      var first = buttons[0], last = buttons[buttons.length - 1];
      if (!S.root.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault(); e.stopPropagation();
        (e.shiftKey ? last : first).focus();
      }
      return;
    }
    if ((k === " " || k === "Spacebar" || c === "Space") && e.target && e.target.closest && e.target.closest(".epilogue-overlay button")) {
      e.stopPropagation();
      return; // Native button activation: Space must not change the scene while focusing Close.
    }
    if (k === "ArrowRight" || c === "ArrowRight" || k === " " || k === "Spacebar" || c === "Space") {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene + 1, 1, true);
      return;
    }
    if (k === "ArrowLeft" || c === "ArrowLeft") {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene - 1, -1, true);
      return;
    }
    if (k === "ArrowUp" || c === "ArrowUp" || c === "KeyW") {
      e.preventDefault(); e.stopPropagation();
      S.keyBoost = true;
      return;
    }
    if (k === "1" || k === "2" || k === "3" || k === "4") {
      e.preventDefault(); e.stopPropagation();
      goScene(parseInt(k, 10) - 1, 1, true);
      return;
    }
    if (k !== "Tab") e.stopPropagation();
  }

  function onKeyUp(e) {
    if (!S) return;
    if (e.key === "ArrowUp" || e.code === "ArrowUp" || e.code === "KeyW") {
      S.keyBoost = false;
    }
    e.stopPropagation();
  }

  function onPointerDown(e) {
    if (!S) return;
    if (e.target && e.target.closest && e.target.closest("button")) return;
    S.ptrId = e.pointerId;
    S.ptrStartX = e.clientX;
    S.ptrStartY = e.clientY;
    S.ptrBoost = true;
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    if (!S) return;
    if (S.ptrId != null && e.pointerId === S.ptrId) {
      var dx = e.clientX - S.ptrStartX;
      var dy = e.clientY - S.ptrStartY;
      S.ptrBoost = false;
      S.ptrId = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        goScene(S.scene + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1, true);
      }
    }
  }

  function onBlur() {
    if (S) { S.keyBoost = false; S.ptrBoost = false; S.ptrId = null; }
  }
  function onVis() {
    if (S) S.last = 0;
  }
  function onResize() { resize(); }
  function prevent(e) { if (e.cancelable) e.preventDefault(); }

  function exit(garden, cue) {
    if (!S) return;
    if (cue !== null) window.__playUiCue?.(cue || "back");
    var cb = S.onExit;
    var farmCb = S.onContinueToFarm;
    var goFarm = garden === true;
    stop();
    if (goFarm) {
      if (typeof farmCb === "function") {
        try { farmCb({ fromEpilogue: true }); } catch (e) { if (window.console) console.error(e); }
        return;
      }
      if (typeof cb === "function") {
        try { cb(true); } catch (e) { if (window.console) console.error(e); }
        return;
      }
      if (window.Seasons && typeof window.Seasons.openDacha === "function") {
        window.Seasons.openDacha({ storage: localStorage, fromEpilogue: true });
      }
      return;
    }
    if (typeof cb === "function") {
      try { cb(false); } catch (e) { if (window.console) console.error(e); }
    }
  }

  /* ------------------------------------------------------------------ *
   * Pixel DOM Controls (0 Emojis! Uses media/sprites/ui/ pixel icons)
   * ------------------------------------------------------------------ */
  function makePixelIcon(src, alt) {
    var img = document.createElement("img");
    img.src = src;
    img.alt = alt;
    img.draggable = false;
    img.style.cssText =
      "width:16px;height:16px;display:block;flex:0 0 auto;" +
      "image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none;";
    return img;
  }

  function stylePixelBtn(b) {
    b.type = "button";
    b.style.cssText =
      "display:inline-flex;align-items:center;justify-content:center;gap:6px;" +
      "min-height:44px;min-width:44px;padding:0 12px;margin:0;box-sizing:border-box;" +
      "font-family:" + S.font + ";font-size:16px;font-weight:400;line-height:16px;letter-spacing:0;" +
      "color:#fff8ee;background:rgba(22,16,38,0.82);border:2px solid #ff5c93;border-radius:0;" +
      "box-shadow:2px 2px 0 #ffd070, 0 0 0 2px #161124;" +
      "text-shadow:2px 2px 0 #161124;cursor:pointer;-webkit-tap-highlight-color:transparent;" +
      "touch-action:manipulation;user-select:none;-webkit-user-select:none;outline:none;";
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
    return b;
  }

  function start(onExit, opts) {
    window.__mdEpilogueOpen = true;
    window.__mdStopFinale?.();
    preloadAssets();
    opts = opts || {};
    if (S) {
      if (typeof onExit === "function") S.onExit = onExit;
      if (typeof opts.scene === "number") goScene(opts.scene, 1, false);
      return;
    }

    var startScene = typeof opts.scene === "number" ? clamp(opts.scene | 0, 0, SCENES.length - 1) : 0;
    var t0 = +opts.t0 || 0;

    S = {
      onExit: typeof onExit === "function" ? onExit : null,
      onContinueToFarm: typeof opts.onContinueToFarm === "function" ? opts.onContinueToFarm : null,
      priorFocus: document.activeElement,
      font: fontFamily(),
      portraitPause: window.matchMedia("(orientation: portrait) and (max-width: 900px)"),
      autoAdvance: opts.autoAdvance !== false,
      scene: startScene,
      sceneT: t0,
      totalT: t0,
      last: 0,
      raf: 0,
      trans: null,
      st: null,
      keyBoost: false,
      ptrBoost: false,
      ptrId: null,
      ptrStartX: 0,
      ptrStartY: 0,
      cssW: 0,
      cssH: 0,
      W: 0,
      H: 0,
      dpr: 1,
      worldBuf: makeCanvas(WW, WH),
      subBuf: makeCanvas(WW, WH),
      transBuf: makeCanvas(WW, WH)
    };
    S.g = S.worldBuf.getContext("2d");

    try {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    } catch (e) { /* ignore */ }

    var root = document.createElement("div");
    root.className = "epilogue-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Эпилог 2035");
    var focusStyle = document.createElement("style");
    focusStyle.textContent = ".epilogue-overlay button:focus-visible{outline:2px solid #8febed!important;outline-offset:2px}";
    root.appendChild(focusStyle);
    root.style.cssText =
      "position:fixed;inset:0;left:0;top:0;right:0;bottom:0;z-index:80;background:#161124;overflow:hidden;" +
      "touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;";

    var canvas = document.createElement("canvas");
    canvas.style.cssText =
      "position:absolute;left:0;top:0;width:100%;height:100%;display:block;" +
      "image-rendering:pixelated;image-rendering:crisp-edges;";
    root.appendChild(canvas);

    var probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:0;height:0;" +
      "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);";
    root.appendChild(probe);

    S.root = root;
    S.canvas = canvas;
    S.probe = probe;
    S.ctx = canvas.getContext("2d");

    var closeBtn = stylePixelBtn(document.createElement("button"));
    closeBtn.style.position = "absolute";
    closeBtn.style.zIndex = "3";
    closeBtn.setAttribute("aria-label", "Закрыть");
    closeBtn.appendChild(makePixelIcon("media/sprites/ui/close.png", "X"));
    var closeLabel = document.createElement("span");
    closeLabel.textContent = "Закрыть";
    closeBtn.appendChild(closeLabel);
    closeBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); exit(); });
    root.appendChild(closeBtn);

    var dock = document.createElement("div");
    dock.style.cssText =
      "position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:3;" +
      "display:inline-flex;align-items:center;gap:4px;pointer-events:auto;";

    var prevBtn = stylePixelBtn(document.createElement("button"));
    prevBtn.style.padding = "0 10px";
    prevBtn.setAttribute("aria-label", "Предыдущая сцена");
    prevBtn.title = "Предыдущая сцена (ArrowLeft)";
    prevBtn.appendChild(makePixelIcon("media/sprites/ui/arrow_left.png", "<"));
    prevBtn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene - 1, -1, true);
    });
    dock.appendChild(prevBtn);

    var dotsWrap = document.createElement("div");
    dotsWrap.style.cssText =
      "display:inline-flex;align-items:center;gap:3px;padding:0 2px;" +
      "background:rgba(22,16,38,0.78);border:2px solid rgba(255,208,112,0.72);" +
      "box-shadow:0 0 0 2px #161124;";
    var dots = [];
    for (var di = 0; di < SCENES.length; di++) {
      (function (idx) {
        var db = document.createElement("button");
        db.type = "button";
        db.setAttribute("aria-label", "Сцена " + (idx + 1) + ": " + authoredText(SCENES[idx].title));
        db.title = authoredText(SCENES[idx].title);
        db.style.cssText =
          "position:relative;display:grid;place-items:center;box-sizing:border-box;height:44px;width:44px;padding:0;margin:0;border:2px solid rgba(255,244,230,0.48);" +
          "border-radius:0;background:rgba(22,16,38,0.62);color:#fff3dc;cursor:pointer;overflow:hidden;" +
          "font:400 16px " + S.font + ";touch-action:manipulation;";
        var numeral = document.createElement("span");
        numeral.textContent = String(idx + 1);
        numeral.style.pointerEvents = "none";
        db.appendChild(numeral);
        var fill = document.createElement("span");
        fill.style.cssText =
          "position:absolute;left:0;bottom:0;height:4px;width:0%;background:#ff5c93;pointer-events:none;";
        db.appendChild(fill);
        db.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
        db.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
        db.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          if (idx !== S.scene) goScene(idx, idx > S.scene ? 1 : -1, true);
          else { window.__playUiCue?.("browse"); resetSceneState(idx); }
        });
        dotsWrap.appendChild(db);
        dots.push({ btn: db, fill: fill });
      })(di);
    }
    dock.appendChild(dotsWrap);

    var nextBtn = stylePixelBtn(document.createElement("button"));
    nextBtn.style.padding = "0 10px";
    nextBtn.setAttribute("aria-label", "Следующая сцена");
    nextBtn.title = "Следующая сцена (ArrowRight / Space)";
    nextBtn.appendChild(makePixelIcon("media/sprites/ui/arrow_right.png", ">"));
    nextBtn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene + 1, 1, true);
    });
    dock.appendChild(nextBtn);

    root.appendChild(dock);

    S.closeBtn = closeBtn;
    S.dock = dock;
    S.prevBtn = prevBtn;
    S.nextBtn = nextBtn;
    S.dots = dots;

    (document.body || document.documentElement).appendChild(root);
    closeBtn.focus({ preventScroll: true });

    S.glowRed = glowSprite(32, "255,44,72", 0.85);
    S.glowWhite = glowSprite(32, "232,248,255", 0.82);
    S.glowGold = glowSprite(32, "255,214,120", 0.74);
    S.glowRose = glowSprite(32, "255,112,166", 0.76);

    resize();
    resetSceneState(startScene);
    if (t0 > 0) S.sceneT = t0;

    S.listeners = [
      [window, "keydown", onKeyDown, true],
      [window, "keyup", onKeyUp, true],
      [window, "resize", onResize, false],
      [window, "orientationchange", onResize, false],
      [window, "blur", onBlur, false],
      [document, "visibilitychange", onVis, false],
      [window, "pointerup", onPointerUp, false],
      [window, "pointercancel", onPointerUp, false],
      [root, "pointerdown", onPointerDown, false],
      [root, "contextmenu", prevent, false],
      [root, "gesturestart", prevent, false]
    ];
    if (window.visualViewport) S.listeners.push([window.visualViewport, "resize", onResize, false]);
    for (var i = 0; i < S.listeners.length; i++) {
      var l = S.listeners[i];
      l[0].addEventListener(l[1], l[2], l[3]);
    }

    try { if (document.fonts && document.fonts.load) document.fonts.load("16px " + S.font); } catch (e) { /* ignore */ }
    S.raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!S) return;
    var st = S;
    S = null;
    window.__mdEpilogueOpen = false;
    try { cancelAnimationFrame(st.raf); } catch (e) { /* ignore */ }
    if (st.listeners) {
      for (var i = 0; i < st.listeners.length; i++) {
        var l = st.listeners[i];
        try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) { /* ignore */ }
      }
    }
    if (st.root && st.root.parentNode) st.root.parentNode.removeChild(st.root);
    if (st.priorFocus && st.priorFocus.isConnected && typeof st.priorFocus.focus === "function") {
      st.priorFocus.focus({ preventScroll: true });
    }
  }

  function isOpen() { return !!S; }

  window.Epilogue = { start: start, stop: stop, isOpen: isOpen };
  window.Epilogue2035 = window.Epilogue;
})();
