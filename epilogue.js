/* ==========================================================================
   epilogue.js — «ЭПИЛОГ • 2035»
   Даша и Миша мчатся на чёрной матовой Audi по мосту на закате.
   Synthwave / Hotline Miami, всё процедурно, без внешних ассетов.

   API:
     window.Epilogue.start(onExit)  — открыть полноэкранную сцену
     window.Epilogue.stop()         — закрыть и всё освободить
     window.Epilogue.isOpen()       — открыта ли сцена
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */
  var S = null; // runtime state while open

  function fontFamily() {
    var f = "";
    try {
      f = getComputedStyle(document.documentElement).getPropertyValue("--font-pixel").trim();
    } catch (e) { f = ""; }
    return f || '"Monocraft", "ArkPixel", monospace';
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function hexToRgb(h) {
    h = h.replace("#", "");
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function mixStops(stops, t) {
    // stops: [[pos, "#rrggbb"], ...]
    t = clamp(t, 0, 1);
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        var ca = hexToRgb(a[1]), cb = hexToRgb(b[1]);
        return "rgb(" + Math.round(lerp(ca[0], cb[0], k)) + "," + Math.round(lerp(ca[1], cb[1], k)) + "," + Math.round(lerp(ca[2], cb[2], k)) + ")";
      }
    }
    return stops[stops.length - 1][1];
  }

  function interp(P, x) {
    if (x <= P[0][0]) return P[0][1];
    for (var i = 1; i < P.length; i++) {
      if (x <= P[i][0]) {
        var a = P[i - 1], b = P[i], d = b[0] - a[0];
        if (d <= 0) return b[1];
        return a[1] + (b[1] - a[1]) * (x - a[0]) / d;
      }
    }
    return P[P.length - 1][1];
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return c;
  }

  function disk(g, cx, cy, r, col) {
    g.fillStyle = col;
    for (var dy = -r; dy <= r; dy++) {
      var w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - dy * dy));
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }

  var HEART = [".XX.XX.", "XHXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  function pixelHeart(g, x, y, u, fill, hi, shade) {
    for (var r = 0; r < HEART.length; r++) {
      for (var c = 0; c < 7; c++) {
        var ch = HEART[r][c];
        if (ch === ".") continue;
        var col = fill;
        if (ch === "H" && hi) col = hi;
        else if (shade && (r >= 3 && c >= 4 || r === 2 && c === 6)) col = shade;
        g.fillStyle = col;
        g.fillRect(x + c * u, y + r * u, u, u);
      }
    }
  }

  function glowSprite(size, rgb, a) {
    var c = makeCanvas(size, size), g = c.getContext("2d");
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    gr.addColorStop(0.35, "rgba(" + rgb + "," + (a * 0.45) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * Car sprite (side view, facing right). Local origin: rear, ground.
   * ------------------------------------------------------------------ */
  var CAR_L = 84;
  var WHEEL_X = [17, 67];
  var WHEEL_Y = -7;
  var CAR_TOP = [[0, -12], [1, -15], [2, -17], [9, -17], [10, -16], [12, -16], [30, -27], [52, -27], [66, -16], [70, -15], [80, -13], [84, -10], [84, -6]];
  var CAR_BOT = [[0, -6], [3, -3], [81, -3], [84, -6]];
  var BELT = -16;

  function buildCarSprite() {
    var OX = 4, OY = 30;
    var c = makeCanvas(CAR_L + 10, 34), g = c.getContext("2d");
    function px(x, y, col) { g.fillStyle = col; g.fillRect(OX + x, OY + y, 1, 1); }
    function hl(x0, x1, y, col) { g.fillStyle = col; g.fillRect(OX + x0, OY + y, x1 - x0 + 1, 1); }
    var tops = [], bots = [];
    var x, r;
    for (x = 0; x < CAR_L; x++) {
      var xm = x + 0.5;
      var top = Math.round(interp(CAR_TOP, xm));
      var origBot = Math.round(interp(CAR_BOT, xm));
      var bot = origBot;
      var inArch = false;
      for (var w = 0; w < WHEEL_X.length; w++) {
        var dx = xm - WHEEL_X[w];
        if (Math.abs(dx) < 8.5) {
          var at = Math.round(WHEEL_Y - Math.sqrt(8.5 * 8.5 - dx * dx)) + 1;
          if (at < bot) { bot = at; inArch = true; }
        }
      }
      tops[x] = top; bots[x] = bot;
      for (r = top; r < bot; r++) {
        var col = r < BELT ? "#2a2433" : r < -12 ? "#2a2432" : r < -9 ? "#221d29" : r < -6 ? "#1b1721" : "#141118";
        px(x, r, col);
      }
      // rim light from the sunset
      px(x, top, x >= 66 ? "#d0688a" : x >= 30 && x < 52 ? "#9a4a86" : "#7a3a78");
      if (top + 1 < bot) px(x, top + 1, x >= 66 ? "#6a3058" : "#3a2c46");
      if (inArch) {
        px(x, bot - 1, "#09080c");
        g.fillStyle = "#07060a";
        g.fillRect(OX + x, OY + bot, 1, Math.max(0, Math.min(origBot, WHEEL_Y + 1) - bot));
      }
    }
    // shoulder crease + lower crease
    for (x = 3; x <= 79; x++) {
      if (BELT + 1 < bots[x] && BELT + 1 > tops[x]) px(x, BELT + 1, "#3e3549");
      if (x > 22 && x < 74 && -10 < bots[x]) px(x, -10, "#100d14");
      if (x > 25 && x < 60 && -9 < bots[x]) px(x, -9, "#2c2536");
    }
    // windows
    function inWin(cx, ry) {
      if (cx < 19 || cx > 63 || cx === 38 || cx === 39) return false;
      return ry >= tops[cx] + 2 && ry <= BELT - 1;
    }
    for (x = 19; x <= 63; x++) {
      for (r = tops[x] + 2; r <= BELT - 1; r++) {
        if (!inWin(x, r)) continue;
        px(x, r, r <= tops[x] + 2 ? "#5a2a6a" : r <= tops[x] + 4 ? "#3a1a4c" : "#24112f");
      }
      // black window trim
      if (x !== 38 && x !== 39 && tops[x] + 1 <= BELT - 1) px(x, tops[x] + 1, "#0d0a11");
    }
    function sprite(map, x0, y0, pal) {
      for (var yy = 0; yy < map.length; yy++) {
        for (var xx = 0; xx < map[yy].length; xx++) {
          var ch = map[yy][xx];
          if (ch === "." || !pal[ch]) continue;
          if (inWin(x0 + xx, y0 + yy)) px(x0 + xx, y0 + yy, pal[ch]);
        }
      }
    }
    // Миша — driver (far seat), tall, brown fluffy wolf-cut
    sprite([
      ".bBBb..",
      "BBBBBB.",
      "BbBBBBb",
      "BBBBBSS",
      "BBBSESS",
      "BBSSSSs",
      ".BSSSs.",
      "..sN...",
      "..KKK..",
    ], 47, -27, { B: "#7a4a2a", b: "#a06a3e", S: "#f2c29a", s: "#d39a78", E: "#1a1020", N: "#d39a78", K: "#0b090e" });
    // steering wheel + hands
    sprite(["W.", "WS", "W."], 54, -21, { W: "#4a4452", S: "#f2c29a" });
    // Даша — passenger (near seat), long straight black hair
    sprite([
      ".HHHH.",
      "HHhhHH",
      "HHHHSS",
      "HHHSES",
      "HHHSSS",
      "HHHSSs",
      "HH.N..",
      "HHKKK.",
      "HHKKK.",
    ], 40, -25, { H: "#0c0a10", h: "#3a3346", S: "#f4c8a2", s: "#d39a78", E: "#1a1020", N: "#d8a07e", K: "#0b090e" });
    // glass reflections (only away from faces)
    for (x = 19; x <= 63; x++) {
      for (r = -27; r <= BELT - 1; r++) {
        if (!inWin(x, r)) continue;
        if (x >= 39 && x <= 57) continue;
        var d = (x + r * 1) % 11;
        if (d === 0 || d === 1) px(x, r, "#6a3478");
      }
    }
    // pillars detail
    for (r = tops[38] + 1; r <= BELT; r++) { px(38, r, "#18151d"); px(39, r, "#2a2431"); }
    // door seams + handles
    for (r = BELT + 2; r <= -5; r++) { px(39, r, "#0c0a0f"); if (r <= -6) px(64, r, "#0c0a0f"); }
    hl(31, 33, -14, "#4a4256");
    hl(56, 58, -14, "#4a4256");
    // mirror
    hl(61, 64, -19, "#a0507e");
    hl(61, 64, -18, "#2a2433");
    hl(62, 63, -17, "#2a2433");
    // side skirt (subtle)
    for (x = 26; x <= 58; x++) { px(x, -4, "#2a2332"); px(x, -3, "#0b0a0e"); }
    // front: splitter, grille, headlight
    hl(76, 84, -3, "#0b0a0e");
    for (r = -9; r <= -6; r++) { px(82, r, "#0a090d"); px(83, r, r % 2 ? "#2a2833" : "#0a090d"); }
    hl(77, 83, -12, "#e6f7ff");
    hl(79, 83, -11, "#8fd3ff");
    // rear: taillight + LED strip + diffuser + exhaust
    for (r = -15; r <= -12; r++) { px(0, r, "#ff2a48"); px(1, r, "#ff4d63"); }
    hl(2, 11, -14, "#ff2f4f");
    hl(3, 9, -13, "#7a0f22");
    px(1, -13, "#ffb3bf");
    hl(0, 10, -4, "#0b0a0e");
    hl(1, 3, -5, "#5a5563");
    px(0, -5, "#08080a");
    // spoiler highlight
    hl(2, 9, -17, "#c25a80");
    return { canvas: c, ox: OX, oy: OY };
  }

  /* ------------------------------------------------------------------ *
   * Static layers (rebuilt on resize)
   * ------------------------------------------------------------------ */
  function buildSky(L) {
    var BW = L.BW, BH = L.BH, HZ = L.HZ;
    var c = makeCanvas(BW, BH), g = c.getContext("2d");
    var rnd = mulberry32(2035);
    var skyStops = [[0, "#12042a"], [0.3, "#2e0a55"], [0.55, "#6d1677"], [0.78, "#d9267f"], [0.92, "#ff5a6e"], [1, "#ff9a4a"]];
    for (var y = 0; y < HZ; y++) {
      // banded gradient (posterized) for pixel look
      var tq = Math.floor((y / HZ) * 28) / 28;
      g.fillStyle = mixStops(skyStops, tq);
      g.fillRect(0, y, BW, 1);
    }
    // dither band edges
    for (y = 1; y < HZ; y++) {
      var t0 = Math.floor(((y - 1) / HZ) * 28), t1 = Math.floor((y / HZ) * 28);
      if (t0 !== t1) {
        g.fillStyle = mixStops(skyStops, t0 / 28);
        for (var dx = (y % 2); dx < BW; dx += 2) g.fillRect(dx, y, 1, 1);
      }
    }
    // stars
    for (var i = 0; i < BW * 0.5; i++) {
      var sx = Math.floor(rnd() * BW), sy = Math.floor(rnd() * rnd() * HZ * 0.55);
      g.fillStyle = rnd() < 0.7 ? "rgba(255,220,255," + (0.3 + rnd() * 0.6).toFixed(2) + ")" : "rgba(120,240,255,0.8)";
      g.fillRect(sx, sy, 1, 1);
    }
    // sun halo
    var R = L.SUN_R, SX = L.SUN_X;
    g.save();
    g.beginPath(); g.rect(0, 0, BW, HZ); g.clip();
    var halo = g.createRadialGradient(SX, HZ, R * 0.6, SX, HZ, R * 2.4);
    halo.addColorStop(0, "rgba(255,120,150,0.55)");
    halo.addColorStop(0.5, "rgba(255,60,140,0.18)");
    halo.addColorStop(1, "rgba(255,60,140,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, BW, HZ);
    g.restore();
    // sun with retro stripes
    var sunStops = [[0, "#fff27a"], [0.35, "#ffc24a"], [0.62, "#ff7a52"], [0.85, "#ff3d7f"], [1, "#ff2e9a"]];
    var gaps = {};
    var ys = Math.round(HZ - R * 0.62), gap = 1, band = 7;
    while (ys < HZ) {
      for (var k = 0; k < gap; k++) gaps[ys + k] = true;
      ys += gap + band;
      gap += 1; band = Math.max(2, band - 1);
    }
    for (y = HZ - R; y < HZ; y++) {
      if (gaps[y]) continue;
      var dy = y - HZ + 0.5;
      var w = Math.sqrt(Math.max(0, R * R - dy * dy));
      var tq2 = Math.floor(((y - (HZ - R)) / R) * 14) / 14;
      g.fillStyle = mixStops(sunStops, tq2);
      g.fillRect(Math.round(SX - w), y, Math.round(w * 2), 1);
    }
    // thin purple clouds over the sun
    var clouds = [[-0.86, 0.9, 2], [-0.74, 1.4, 1], [-0.45, 1.1, 1]];
    for (i = 0; i < clouds.length; i++) {
      var cy = Math.round(HZ + clouds[i][0] * R), cw = Math.round(R * clouds[i][1]);
      var cx = Math.round(SX - R * 0.9 + rnd() * R * 0.5);
      g.fillStyle = "#5a1263";
      g.fillRect(cx, cy, cw, clouds[i][2]);
      g.fillStyle = "#8a2a7a";
      g.fillRect(cx + 4, cy - 1, Math.round(cw * 0.6), 1);
    }
    // long streak clouds across sky
    for (i = 0; i < 6; i++) {
      var ly = Math.round(HZ * (0.25 + rnd() * 0.55));
      var lw = Math.round(30 + rnd() * 90), lx = Math.round(rnd() * BW);
      g.fillStyle = "rgba(255,120,200,0.18)";
      g.fillRect(lx, ly, lw, 1);
      g.fillStyle = "rgba(40,6,60,0.35)";
      g.fillRect(lx + 6, ly + 1, Math.round(lw * 0.7), 1);
    }
    // sea
    var seaStops = [[0, "#5a1463"], [0.12, "#3a0c52"], [0.5, "#1d0733"], [1, "#0b0318"]];
    for (y = HZ; y < BH; y++) {
      var ts = Math.floor(((y - HZ) / Math.max(1, BH - HZ)) * 16) / 16;
      g.fillStyle = mixStops(seaStops, ts);
      g.fillRect(0, y, BW, 1);
    }
    g.fillStyle = "#ff8fb4";
    g.fillRect(0, HZ, BW, 1);
    return c;
  }

  function buildSkyline(L) {
    var W = 360, H = Math.max(24, Math.round(L.BH * 0.2));
    var c = makeCanvas(W, H), g = c.getContext("2d");
    var rnd = mulberry32(777);
    var x = 0;
    while (x < W - 8) {
      var cluster = rnd() < 0.6;
      if (!cluster) { x += Math.floor(10 + rnd() * 26); continue; }
      var n = 2 + Math.floor(rnd() * 6);
      for (var i = 0; i < n && x < W - 8; i++) {
        var bw = 5 + Math.floor(rnd() * 9);
        var bh = Math.floor(H * (0.25 + rnd() * rnd() * 0.75));
        if (bh < 5) bh = 5;
        g.fillStyle = "#2c0b42";
        g.fillRect(x, H - bh, bw, bh);
        g.fillStyle = "#3d1257";
        g.fillRect(x, H - bh, 1, bh);
        if (rnd() < 0.3) { g.fillStyle = "#2c0b42"; g.fillRect(x + (bw >> 1), H - bh - 4, 1, 4); }
        for (var wy = H - bh + 2; wy < H - 1; wy += 2) {
          for (var wx = x + 1; wx < x + bw - 1; wx += 2) {
            if (rnd() < 0.16) {
              g.fillStyle = rnd() < 0.5 ? "rgba(255,150,210,0.85)" : "rgba(255,214,130,0.8)";
              g.fillRect(wx, wy, 1, 1);
            }
          }
        }
        x += bw + (rnd() < 0.3 ? 1 : 0);
      }
      x += Math.floor(6 + rnd() * 20);
    }
    return c;
  }

  function buildPalms(L) {
    var W = 300, H = Math.max(30, Math.round(L.BH * 0.2));
    var c = makeCanvas(W, H), g = c.getContext("2d");
    var rnd = mulberry32(1985);
    var col = "#16041f";
    // low coast line
    for (var x = 0; x < W; x++) {
      var hh = 2 + Math.round(1.5 + Math.sin(x * 0.05) * 1.5 + Math.sin(x * 0.13 + 1) * 1);
      g.fillStyle = col;
      g.fillRect(x, H - hh, 1, hh);
    }
    var px = 6;
    while (px < W - 12) {
      var th = Math.round(H * (0.45 + rnd() * 0.45));
      var lean = (rnd() - 0.5) * 0.5;
      var tx = px, ty = H - 2;
      for (var k = 0; k < th; k++) {
        var xx = Math.round(tx + lean * k + Math.sin(k / th * 2.2) * 2 * Math.sign(lean || 1));
        g.fillStyle = col;
        g.fillRect(xx, ty - k, k < th * 0.4 ? 2 : 1, 1);
      }
      var topX = Math.round(tx + lean * th + Math.sin(2.2) * 2 * Math.sign(lean || 1)), topY = ty - th;
      // fronds
      var fr = [[-1, -0.25], [1, -0.25], [-1, 0.25], [1, 0.25], [-0.6, 0.65], [0.6, 0.65], [0, -0.6]];
      for (var f = 0; f < fr.length; f++) {
        var len = 7 + Math.floor(rnd() * 5);
        for (var j = 0; j < len; j++) {
          var fx = Math.round(topX + fr[f][0] * j);
          var fy = Math.round(topY + fr[f][1] * j + (j * j) * 0.06);
          g.fillRect(fx, fy, 1, 1);
          if (j < len - 3) g.fillRect(fx, fy + 1, 1, 1);
        }
      }
      g.fillRect(topX - 1, topY - 1, 3, 2);
      px += Math.floor(12 + rnd() * 40);
    }
    return c;
  }

  function buildOverlay(W, H, s) {
    var c = makeCanvas(W, H), g = c.getContext("2d");
    // scanlines aligned to the low-res rows
    var lh = Math.max(1, Math.floor(s / 3));
    g.fillStyle = "rgba(10,0,20,0.22)";
    for (var y = s - lh; y < H; y += s) g.fillRect(0, y, W, lh);
    // vignette
    var v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(20,0,30,0)");
    v.addColorStop(1, "rgba(20,0,30,0.6)");
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * Audio (very quiet, optional)
   * ------------------------------------------------------------------ */
  var MUTE_KEY = "epilogue_muted";
  function readMuted() { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { return false; } }
  function writeMuted(m) { try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch (e) { /* ignore */ } }

  function initAudio() {
    if (!S || S.audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      var ac = new AC();
      var master = ac.createGain();
      master.gain.value = S.muted ? 0 : 0.55;
      master.connect(ac.destination);
      // engine
      var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500; lp.Q.value = 2;
      var eg = ac.createGain(); eg.gain.value = 0.035;
      var o1 = ac.createOscillator(); o1.type = "sawtooth"; o1.frequency.value = 70;
      var o2 = ac.createOscillator(); o2.type = "square"; o2.frequency.value = 35; o2.detune.value = 7;
      var g2 = ac.createGain(); g2.gain.value = 0.5;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(eg); eg.connect(master);
      o1.start(); o2.start();
      // music bus with soft echo
      var mus = ac.createGain(); mus.gain.value = 1;
      var dl = ac.createDelay(1); dl.delayTime.value = 0.36;
      var fb = ac.createGain(); fb.gain.value = 0.32;
      var dlf = ac.createBiquadFilter(); dlf.type = "lowpass"; dlf.frequency.value = 1800;
      mus.connect(master); mus.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(master);
      S.audio = { ac: ac, master: master, o1: o1, o2: o2, lp: lp, eg: eg, mus: mus, next: ac.currentTime + 0.1, step: 0 };
    } catch (e) {
      S.audio = null;
    }
  }

  // Am – F – C – G synthwave arpeggio
  var CHORDS = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]];
  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function note(au, t, hz, dur, type, vol, cutoff) {
    var ac = au.ac;
    var o = ac.createOscillator(); o.type = type; o.frequency.value = hz;
    var f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff;
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(au.mus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function updateAudio() {
    var au = S && S.audio;
    if (!au) return;
    var ac = au.ac, now = ac.currentTime;
    if (ac.state === "suspended") return;
    var sp = S.kmh;
    var f = 34 + sp * 0.3 + S.boostAmt * 14;
    au.o1.frequency.setTargetAtTime(f, now, 0.08);
    au.o2.frequency.setTargetAtTime(f * 0.5, now, 0.08);
    au.lp.frequency.setTargetAtTime(280 + sp * 3 + S.boostAmt * 600, now, 0.1);
    au.eg.gain.setTargetAtTime(0.022 + S.boostAmt * 0.03, now, 0.1);
    if (au.next < now - 0.5) au.next = now + 0.05;
    var stepDur = 60 / 104 / 4; // 16ths @ 104 bpm
    while (au.next < now + 0.25) {
      var st = au.step;
      var chord = CHORDS[Math.floor(st / 32) % 4];
      var pat = [0, 1, 2, 3, 2, 1, 2, 3];
      var n = chord[pat[st % 8]] + 12;
      note(au, au.next, midiHz(n), 0.22, "triangle", 0.03, 2400);
      if (st % 8 === 0) note(au, au.next, midiHz(chord[0] - 24), stepDur * 7.5, "sawtooth", 0.035, 320);
      else if (st % 4 === 2) note(au, au.next, midiHz(chord[0] - 12), stepDur * 1.6, "sawtooth", 0.018, 420);
      au.next += stepDur;
      au.step++;
    }
  }
  function applyMute() {
    if (!S) return;
    if (S.audio) {
      try { S.audio.master.gain.setTargetAtTime(S.muted ? 0 : 0.55, S.audio.ac.currentTime, 0.05); } catch (e) { /* ignore */ }
    }
    if (S.soundBtn) S.soundBtn.textContent = S.muted ? "ЗВУК: ВЫКЛ" : "ЗВУК: ВКЛ";
  }
  function resumeAudio() {
    if (!S) return;
    if (!S.audio) initAudio();
    if (S.audio && S.audio.ac.state === "suspended") {
      try { S.audio.ac.resume(); } catch (e) { /* ignore */ }
    }
  }
  function closeAudio(au) {
    if (!au) return;
    try { au.o1.stop(); au.o2.stop(); } catch (e) { /* ignore */ }
    try { au.master.disconnect(); } catch (e) { /* ignore */ }
    try { if (au.ac.close) au.ac.close(); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ *
   * Layout / resize
   * ------------------------------------------------------------------ */
  function readSafeArea() {
    var p = S.probe, cs;
    try { cs = getComputedStyle(p); } catch (e) { return { l: 0, r: 0, t: 0, b: 0 }; }
    return {
      l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0,
      t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0
    };
  }

  function resize() {
    if (!S) return;
    var cssW = S.root.clientWidth || window.innerWidth || 1;
    var cssH = S.root.clientHeight || window.innerHeight || 1;
    var dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    var W = Math.max(1, Math.round(cssW * dpr)), H = Math.max(1, Math.round(cssH * dpr));
    if (S.W === W && S.H === H && S.dpr === dpr) return;
    S.W = W; S.H = H; S.dpr = dpr;
    S.canvas.width = W; S.canvas.height = H;
    S.ctx.imageSmoothingEnabled = false;
    var s = Math.max(1, Math.round(Math.min(H, W / 1.3) / 150));
    var M = 3; // margin (low-res px) for shake
    var BW = Math.ceil(W / s) + M * 2, BH = Math.ceil(H / s) + M * 2;
    var L = {
      s: s, M: M, BW: BW, BH: BH,
      HZ: Math.round(BH * 0.5),
      roadTop: Math.round(BH * 0.665),
      roadBot: Math.round(BH * 0.865)
    };
    L.lane = Math.round(L.roadTop + (L.roadBot - L.roadTop) * 0.42);
    L.ground = L.roadBot - 5;
    L.SUN_R = Math.round(BH * 0.29);
    L.SUN_X = Math.round(BW * 0.64);
    L.towerTop = Math.round(BH * 0.07);
    S.L = L;
    S.buf = makeCanvas(BW, BH); S.g = S.buf.getContext("2d");
    S.fxR = makeCanvas(BW, BH); S.fxB = makeCanvas(BW, BH);
    S.sky = buildSky(L);
    S.skyline = buildSkyline(L);
    S.palms = buildPalms(L);
    S.overlay = buildOverlay(W, H, s);
    S.safe = readSafeArea();
    var n = clamp(Math.round(H / 150), 2, 8);
    S.fs = { L: 12 * n, M: 12 * Math.max(1, Math.round(n * 0.62)), S: 12 * Math.max(1, Math.round(n / 2)) };
  }

  /* ------------------------------------------------------------------ *
   * Simulation
   * ------------------------------------------------------------------ */
  var CRUISE = 186, VMAX = 272;

  function update(dt) {
    var boosting = S.keyBoost || S.ptrBoost;
    if (boosting) S.everBoosted = true;
    S.boostAmt += ((boosting ? 1 : 0) - S.boostAmt) * Math.min(1, dt * (boosting ? 2.2 : 1.4));
    var target = boosting ? VMAX : CRUISE + Math.sin(S.t * 0.6) * 3;
    S.kmh += (target - S.kmh) * Math.min(1, dt * (boosting ? 0.75 : 0.5));
    var v = S.kmh * 2.3; // low-res px per second
    S.v = v;
    S.world += v * dt;
    S.wheelRot += (v / 6) * dt;

    var L = S.L;
    // speed lines
    var rate = 5 + S.boostAmt * 55;
    S.lineAcc += rate * dt;
    while (S.lineAcc >= 1) {
      S.lineAcc -= 1;
      var ry = Math.random();
      S.lines.push({
        x: L.BW + Math.random() * 40,
        y: Math.floor(ry < 0.7 ? Math.random() * L.roadTop : L.roadTop + Math.random() * (L.BH - L.roadTop)),
        len: 12 + Math.random() * (30 + S.boostAmt * 60),
        sp: 1.6 + Math.random() * 1.4,
        c: Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? 1 : 2
      });
    }
    for (var i = S.lines.length - 1; i >= 0; i--) {
      var ln = S.lines[i];
      ln.x -= v * ln.sp * dt;
      if (ln.x + ln.len < -10) S.lines.splice(i, 1);
    }
    if (S.lines.length > 220) S.lines.splice(0, S.lines.length - 220);

    // hearts from the car
    S.heartTimer -= dt;
    if (S.heartTimer <= 0) {
      S.heartTimer = 1.1 + Math.random() * 1.5;
      S.hearts.push({ x: S.carX + 46 + Math.random() * 6, y: L.ground - 27, vx: -10 - Math.random() * 16, vy: -14 - Math.random() * 10, life: 0, max: 2.6 + Math.random(), ph: Math.random() * 6 });
    }
    for (i = S.hearts.length - 1; i >= 0; i--) {
      var h = S.hearts[i];
      h.life += dt;
      h.x += (h.vx - S.boostAmt * 30) * dt;
      h.y += h.vy * dt;
      if (h.life > h.max) S.hearts.splice(i, 1);
    }

    // oncoming traffic
    S.oncomingTimer -= dt;
    if (S.oncomingTimer <= 0 && !S.oncoming) {
      S.oncoming = { x: L.BW + 30, col: Math.random() < 0.5 ? "#26152f" : "#1d1730" };
      S.oncomingTimer = 4 + Math.random() * 6;
    }
    if (S.oncoming) {
      S.oncoming.x -= (v + 420) * dt;
      if (S.oncoming.x < -120) S.oncoming = null;
    }

    // car position (pushes forward on boost)
    var baseX = Math.round(L.BW * 0.3 - CAR_L / 2);
    S.carX = Math.round(baseX + S.boostAmt * 16);

    // VHS glitch
    S.glitchT -= dt;
    if (S.glitchT <= 0) {
      S.glitch = 0.25 + Math.random() * 0.25;
      S.glitchT = 5 + Math.random() * 7;
    }
    if (S.glitch > 0) S.glitch -= dt;
  }

  /* ------------------------------------------------------------------ *
   * Rendering (low-res buffer)
   * ------------------------------------------------------------------ */
  function drawWheel(g, cx, cy, rot, blur) {
    disk(g, cx, cy, 6, "#0a090c");
    disk(g, cx, cy, 5, "#16131a");
    disk(g, cx, cy, 4, "#1d1a23");
    // red brake caliper behind black rims
    g.fillStyle = "#c0182c";
    g.fillRect(cx - 3, cy - 3, 2, 2);
    var n = 5, i, a, r;
    if (blur > 0.5) {
      g.fillStyle = "#2a2632";
      for (i = 0; i < 10; i++) {
        a = rot + i * Math.PI / 5 + 0.3;
        for (r = 2; r <= 3; r++) g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
      }
    }
    g.fillStyle = "#4b4459";
    for (i = 0; i < n; i++) {
      a = rot + i * Math.PI * 2 / n;
      for (r = 1; r <= 4; r++) g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
    g.fillStyle = "#857e90";
    g.fillRect(cx, cy, 1, 1);
    // tire rim light
    g.fillStyle = "#3a2a40";
    g.fillRect(cx - 2, cy - 6, 5, 1);
  }

  function drawCar(g, x, gy, t) {
    var car = S.car, L = S.L;
    var bob = (Math.sin(t * 17) > 0.75 ? 1 : 0) + (S.boostAmt > 0.3 && Math.sin(t * 31) > 0.6 ? 1 : 0);
    bob = -bob; // bumps lift the body
    // underglow + shadow
    g.fillStyle = "rgba(0,0,0,0.5)";
    g.fillRect(x + 1, gy, CAR_L - 1, 1);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(x + 4, gy + 1, CAR_L - 8, 1);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.55 + Math.sin(t * 5) * 0.1;
    g.drawImage(S.glowMag, x + 6, gy - 10, CAR_L - 12, 18);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // red light trail
    var trailLen = Math.round(26 + S.boostAmt * 60 + Math.sin(t * 9) * 2);
    var ty = gy - 14 + bob;
    var gr = g.createLinearGradient(x - trailLen, 0, x, 0);
    gr.addColorStop(0, "rgba(255,30,70,0)");
    gr.addColorStop(1, "rgba(255,40,80,0.75)");
    g.fillStyle = gr;
    g.fillRect(x - trailLen, ty - 1, trailLen, 1);
    g.fillRect(x - Math.round(trailLen * 0.8), ty, Math.round(trailLen * 0.8), 2);

    // body
    g.drawImage(car.canvas, x - car.ox, gy - car.oy + bob);

    // Даша's hair streaming out of the open window
    var hairLen = Math.round(7 + S.boostAmt * 6);
    for (var k = 0; k < 3; k++) {
      for (var i = 0; i < hairLen + k; i++) {
        var hx = x + 39 - i;
        var amp = Math.min(1.6, i * 0.22);
        var hy = gy + bob - 22 + k + Math.round(Math.sin(t * 16 - i * 0.75 + k * 1.3) * amp) + Math.floor(i / 9);
        g.fillStyle = (k === 1 && i % 3 === 0) ? "#2d2738" : "#0c0a10";
        g.fillRect(hx, hy, 1, 1);
      }
    }

    // wheels
    var blur = S.kmh > 150 ? 1 : 0;
    drawWheel(g, x + WHEEL_X[0], gy + WHEEL_Y, S.wheelRot, blur);
    drawWheel(g, x + WHEEL_X[1], gy + WHEEL_Y, S.wheelRot + 0.6, blur);

    // exhaust flicker
    var fl = Math.random();
    if (S.boostAmt > 0.2 || fl < 0.15) {
      var flen = Math.round(1 + Math.random() * (2 + S.boostAmt * 5));
      for (var e = 0; e < flen; e++) {
        g.fillStyle = e === 0 ? "#9fe6ff" : e < flen * 0.5 ? "#ffb347" : "#ff5e3a";
        g.fillRect(x - 1 - e, gy - 5 + bob + (e > 2 && Math.random() < 0.5 ? (Math.random() < 0.5 ? -1 : 1) : 0), 1, 1);
      }
    } else if (fl < 0.4) {
      g.fillStyle = "rgba(200,180,220,0.35)";
      g.fillRect(x - 3 - Math.floor(Math.random() * 3), gy - 6 + bob, 2, 1);
    }

    // light glows
    g.globalCompositeOperation = "lighter";
    var pulse = 0.85 + Math.sin(t * 7) * 0.08 + S.boostAmt * 0.15;
    g.globalAlpha = pulse;
    g.drawImage(S.glowRed, x - 10, gy - 24 + bob, 22, 22);
    g.globalAlpha = 0.5;
    g.drawImage(S.glowRed, x - 2, gy - 20 + bob, 18, 12);
    g.globalAlpha = 0.8;
    g.drawImage(S.glowWhite, x + CAR_L - 8, gy - 20 + bob, 18, 16);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    void L;
  }

  function drawOncoming(g, oc, gy) {
    var x = Math.round(oc.x), w = 62;
    g.fillStyle = oc.col;
    for (var c = 0; c < w; c++) {
      var top = c < 6 ? -9 : c < 18 ? -9 - Math.round((c - 6) * 0.6) : c < 40 ? -17 : c < 52 ? -17 + Math.round((c - 40) * 0.6) : -10;
      g.fillRect(x + c, gy + top, 1, -2 - top);
    }
    g.fillStyle = "#3a2246";
    g.fillRect(x + 8, gy - 17 + 0, 44, 1);
    g.fillStyle = "#0a0710";
    disk(g, x + 13, gy - 4, 4, "#0a0710");
    disk(g, x + 50, gy - 4, 4, "#0a0710");
    g.fillStyle = "#fff6e0";
    g.fillRect(x, gy - 8, 3, 2);
    g.fillStyle = "#ff3355";
    g.fillRect(x + w - 2, gy - 9, 2, 2);
    g.globalCompositeOperation = "lighter";
    g.drawImage(S.glowWhite, x - 14, gy - 16, 26, 18);
    g.globalAlpha = 0.35;
    var gr = g.createLinearGradient(x - 60, 0, x, 0);
    gr.addColorStop(0, "rgba(255,240,220,0)");
    gr.addColorStop(1, "rgba(255,240,220,0.6)");
    g.fillStyle = gr;
    g.fillRect(x - 60, gy - 9, 60, 3);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function render(t) {
    var g = S.g, L = S.L, BW = L.BW, BH = L.BH, HZ = L.HZ;
    var world = S.world, i, x, y;
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.drawImage(S.sky, 0, 0);

    // far skyline + coast palms (slow parallax)
    var sk = S.skyline, so = Math.floor(world * 0.025) % sk.width;
    for (x = -so; x < BW; x += sk.width) g.drawImage(sk, x, HZ - sk.height);
    var pm = S.palms, po = Math.floor(world * 0.07) % pm.width;
    for (x = -po; x < BW; x += pm.width) g.drawImage(pm, x, HZ - pm.height + 1);

    // sun reflection on the sea
    var R = L.SUN_R, SX = L.SUN_X;
    for (y = HZ + 2; y < BH; y += 2) {
      if (y > L.roadTop - 6 && y < L.roadBot + 14) continue;
      var d = (y - HZ) / (BH - HZ);
      var w = R * (0.95 - d * 0.5);
      var segs = 3;
      for (var sg = 0; sg < segs; sg++) {
        var sw = Math.round(w * (0.25 + 0.2 * Math.sin(t * 2.3 + y * 1.7 + sg * 2)));
        var sx = Math.round(SX - w + (sg + 0.5) * (2 * w / segs) - sw / 2 + Math.sin(t * 1.4 + y * 0.9 + sg) * 3);
        g.fillStyle = d < 0.25 ? "rgba(255,190,120,0.55)" : "rgba(255,80,150,0.35)";
        g.fillRect(sx, y, Math.max(1, sw), 1);
      }
    }
    // sea sparkles
    for (i = 0; i < 14; i++) {
      var spx = Math.floor((Math.sin(i * 91.7 + Math.floor(t * 3 + i) * 13.1) * 0.5 + 0.5) * BW);
      var spy = HZ + 2 + Math.floor((Math.sin(i * 37.3 + Math.floor(t * 3 + i) * 7.7) * 0.5 + 0.5) * (L.roadTop - HZ - 8));
      g.fillStyle = "rgba(255,200,230,0.7)";
      g.fillRect(spx, spy, 2, 1);
    }

    // ---- bridge far side: towers, cables, lamps ----
    var SPAN = 620, TOW_W = 14;
    var k0 = Math.floor((world - 40) / SPAN) - 1, k1 = Math.floor((world + BW + 40) / SPAN) + 1;
    var tTop = L.towerTop, cAttach = tTop + 6, cLow = L.roadTop - 10;
    // main cable + suspenders
    for (var k = k0; k <= k1; k++) {
      var ax = k * SPAN - world, bx = (k + 1) * SPAN - world;
      if (bx < -10 || ax > BW + 10) continue;
      var mid = (ax + bx) / 2, half = SPAN / 2;
      var xs = Math.max(0, Math.floor(ax)), xe = Math.min(BW - 1, Math.ceil(bx));
      for (x = xs; x <= xe; x++) {
        var u = (x - mid) / half;
        var cy = Math.round(cLow + (cAttach - cLow) * u * u);
        g.fillStyle = "#2a0838";
        g.fillRect(x, cy, 1, 2);
        g.fillStyle = "rgba(255,120,200,0.55)";
        g.fillRect(x, cy - 1, 1, 1);
      }
      // suspenders every 8 world px
      var w0 = Math.ceil((world + xs) / 8) * 8;
      g.fillStyle = "rgba(60,14,80,0.9)";
      for (var wx = w0; wx - world <= xe; wx += 8) {
        var sxx = Math.round(wx - world);
        var uu = (sxx - mid) / half;
        var cyy = Math.round(cLow + (cAttach - cLow) * uu * uu);
        if (L.roadTop - 3 - cyy > 0) g.fillRect(sxx, cyy + 2, 1, L.roadTop - 3 - cyy);
      }
    }
    // towers
    for (k = k0; k <= k1; k++) {
      var tx = Math.round(k * SPAN - world);
      if (tx < -TOW_W - 10 || tx > BW + TOW_W + 10) continue;
      var x0 = tx - (TOW_W >> 1);
      g.fillStyle = "#22072e";
      g.fillRect(x0, tTop, TOW_W, BH - tTop);
      g.fillStyle = "#33103f";
      g.fillRect(x0 + 2, tTop, 3, BH - tTop);
      // rim light facing the sun
      g.fillStyle = "rgba(255,110,170,0.7)";
      if (tx < SX) g.fillRect(x0 + TOW_W - 1, tTop, 1, BH - tTop);
      else g.fillRect(x0, tTop, 1, BH - tTop);
      // portal cut-outs (sky colour behind)
      for (var pyy = tTop + 12; pyy < L.roadTop - 16; pyy += 26) {
        g.fillStyle = "#14041c";
        g.fillRect(x0 + 5, pyy, TOW_W - 8, 9);
        g.fillStyle = "#4a1652";
        g.fillRect(x0 + 5, pyy + 9, TOW_W - 8, 1);
      }
      // cap + blinking aviation light
      g.fillStyle = "#2c0a3a";
      g.fillRect(x0 - 2, tTop - 2, TOW_W + 4, 3);
      if (Math.floor(t * 1.5) % 2 === 0) {
        g.fillStyle = "#ff2040";
        g.fillRect(tx - 1, tTop - 4, 2, 2);
        g.globalCompositeOperation = "lighter";
        g.drawImage(S.glowRed, tx - 9, tTop - 12, 18, 18);
        g.globalCompositeOperation = "source-over";
      }
    }
    // lamp posts (far side)
    var LAMP = 150;
    var l0 = Math.floor(world / LAMP) - 1, l1 = Math.floor((world + BW) / LAMP) + 1;
    var lampTop = L.roadTop - 34;
    for (var li = l0; li <= l1; li++) {
      var lx = Math.round(li * LAMP + 75 - world);
      if (lx < -20 || lx > BW + 20) continue;
      g.fillStyle = "#1c0626";
      g.fillRect(lx, lampTop, 1, L.roadTop - lampTop);
      g.fillRect(lx, lampTop, 6, 1);
      g.fillStyle = "#ffd6f2";
      g.fillRect(lx + 4, lampTop + 1, 3, 1);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.9;
      g.drawImage(li % 2 ? S.glowPink : S.glowCyan, lx - 6, lampTop - 9, 22, 22);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    // far railing
    var rt = L.roadTop;
    g.fillStyle = "#3a1048";
    g.fillRect(0, rt - 5, BW, 1);
    g.fillStyle = "rgba(255,120,200,0.6)";
    g.fillRect(0, rt - 6, BW, 1);
    g.fillStyle = "#2a0a36";
    var po6 = Math.floor(world) % 6;
    for (x = -po6; x < BW; x += 6) g.fillRect(x, rt - 5, 1, 5);

    // ---- road ----
    var rg = g.createLinearGradient(0, rt, 0, L.roadBot);
    rg.addColorStop(0, "#44195c");
    rg.addColorStop(0.15, "#2e1446");
    rg.addColorStop(1, "#22103a");
    g.fillStyle = rg;
    g.fillRect(0, rt, BW, L.roadBot - rt);
    // neon edge lines
    g.fillStyle = "#ff4fd8";
    g.fillRect(0, rt, BW, 1);
    g.fillStyle = "#7a2a8a";
    g.fillRect(0, rt + 1, BW, 1);
    g.fillStyle = "#ff8a3d";
    g.fillRect(0, L.roadBot - 2, BW, 1);
    // road sheen streaks (sun reflection)
    for (i = 0; i < 4; i++) {
      var shx = Math.round(((i * 197 - world * 1.0) % (BW + 80) + BW + 80) % (BW + 80) - 40);
      g.fillStyle = "rgba(255,120,190,0.12)";
      g.fillRect(shx, rt + 3 + i * 2, 40, 1);
    }
    // dashed lane
    var DASH = 30, dOn = 16;
    var dofs = Math.floor(world) % DASH;
    for (x = -dofs; x < BW; x += DASH) {
      g.fillStyle = "#ffd3f3";
      g.fillRect(x, L.lane, dOn, 1);
      g.fillStyle = "rgba(255,120,220,0.5)";
      g.fillRect(x, L.lane + 1, dOn, 1);
    }

    // oncoming car on the far lane
    if (S.oncoming) drawOncoming(g, S.oncoming, L.lane - 1);

    // ---- the Audi ----
    drawCar(g, S.carX, L.ground, t);

    // hearts
    for (i = 0; i < S.hearts.length; i++) {
      var h = S.hearts[i];
      var a = h.life < 0.3 ? h.life / 0.3 : Math.max(0, 1 - (h.life - h.max * 0.6) / (h.max * 0.4));
      g.globalAlpha = clamp(a, 0, 1);
      pixelHeart(g, Math.round(h.x + Math.sin(h.life * 4 + h.ph) * 2), Math.round(h.y), 1, "#ff3d6e", "#ffd0dc", null);
    }
    g.globalAlpha = 1;

    // ---- near railing + girder ----
    var rb = L.roadBot;
    g.fillStyle = "#14051e";
    g.fillRect(0, rb, BW, 14);
    var p10 = Math.floor(world * 1.15) % 10;
    for (x = -p10; x < BW; x += 10) {
      g.fillStyle = "#0d0314";
      g.fillRect(x, rb - 4, 2, 6);
      g.fillStyle = "#ff6fb8";
      g.fillRect(x, rb - 4, 2, 1);
    }
    g.fillStyle = "#3d1552";
    g.fillRect(0, rb - 4, BW, 1);
    g.fillStyle = "#ff2e88";
    g.fillRect(0, rb + 3, BW, 1);
    g.fillStyle = "#5a1a66";
    g.fillRect(0, rb + 4, BW, 1);
    // truss pattern under deck
    var p16 = Math.floor(world) % 16;
    g.fillStyle = "#2a0a3a";
    for (x = -p16; x < BW; x += 16) {
      for (var j = 0; j < 7; j++) {
        g.fillRect(x + j, rb + 6 + j, 1, 1);
        g.fillRect(x + 14 - j, rb + 6 + j, 1, 1);
      }
    }
    g.fillStyle = "#ff2e88";
    g.fillRect(0, rb + 13, BW, 1);

    // speed lines
    for (i = 0; i < S.lines.length; i++) {
      var ln = S.lines[i];
      g.fillStyle = ln.c === 0 ? "rgba(255,255,255,0.55)" : ln.c === 1 ? "rgba(255,120,220,0.6)" : "rgba(120,240,255,0.5)";
      g.fillRect(Math.round(ln.x), ln.y, Math.round(ln.len), 1);
    }

    // boost tint
    if (S.boostAmt > 0.02) {
      g.fillStyle = "rgba(255,40,140," + (S.boostAmt * 0.08).toFixed(3) + ")";
      g.fillRect(0, 0, BW, BH);
    }
  }

  /* ------------------------------------------------------------------ *
   * HUD text (full-res, crisp)
   * ------------------------------------------------------------------ */
  function textWidth(ctx, str, size) {
    var u = size / 12;
    var parts = str.split("\u2764");
    var w = 0;
    for (var i = 0; i < parts.length; i++) {
      w += Math.round(ctx.measureText(parts[i]).width);
      if (i < parts.length - 1) w += 9 * u;
    }
    return w;
  }

  function drawRun(ctx, parts, x, y, u, col, heartCols) {
    var cx = x;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i]) {
        ctx.fillStyle = col;
        ctx.fillText(parts[i], cx, y);
        cx += Math.round(ctx.measureText(parts[i]).width);
      }
      if (i < parts.length - 1) {
        if (heartCols) pixelHeart(ctx, cx + u, y + 3 * u, u, heartCols[0], heartCols[1], null);
        else pixelHeart(ctx, cx + u, y + 3 * u, u, col, null, null);
        cx += 9 * u;
      }
    }
  }

  function fitText(ctx, str, size, maxW) {
    ctx.font = size + "px " + S.font;
    var w = textWidth(ctx, str, size);
    while (w > maxW && size > 12) {
      size -= 12;
      ctx.font = size + "px " + S.font;
      w = textWidth(ctx, str, size);
    }
    return { w: w, size: size };
  }

  // opts: col, out, shadow, chroma, align, alpha, maxW
  function neonText(ctx, str, x, y, size, o) {
    str = String(str).replace(/\u2764\uFE0F?/g, "\u2764");
    var maxW = o.maxW || S.W * 0.92;
    ctx.font = size + "px " + S.font;
    var w = textWidth(ctx, str, size);
    while (w > maxW && size > 12) {
      size -= 12;
      ctx.font = size + "px " + S.font;
      w = textWidth(ctx, str, size);
    }
    var u = Math.max(1, Math.round(size / 12));
    var x0 = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2;
    x0 = Math.round(x0); y = Math.round(y);
    var parts = str.split("\u2764");
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    var out = o.out || "#1a0424";
    if (o.shadow) {
      drawRun(ctx, parts, x0 + 2 * u, y + 2 * u, u, o.shadow, null);
      drawRun(ctx, parts, x0 + 3 * u, y + 3 * u, u, out, null);
    }
    var dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    for (var i = 0; i < 8; i++) drawRun(ctx, parts, x0 + dirs[i][0] * u, y + dirs[i][1] * u, u, out, null);
    if (o.chroma) {
      drawRun(ctx, parts, x0 - u, y, u, o.chroma, null);
    }
    drawRun(ctx, parts, x0, y, u, o.col || "#fff", ["#ff3d6e", "#ffd0dc", "#c4184a"]);
    ctx.restore();
    return { w: w, size: size, u: u };
  }

  function fadeWin(t, a, b, fi, fo) {
    if (t < a || t > b) return 0;
    var v = 1;
    if (t < a + fi) v = (t - a) / fi;
    if (t > b - fo) v = Math.min(v, (b - t) / fo);
    return clamp(v, 0, 1);
  }
  function neonFlicker(t, start) {
    var d = t - start;
    if (d < 0) return 0;
    if (d < 0.5) return (Math.sin(d * 90) > 0.1 || d > 0.38) ? 1 : 0.15;
    return Math.random() < 0.006 ? 0.4 : 1;
  }

  function drawHud(t) {
    var ctx = S.ctx, W = S.W, H = S.H, fs = S.fs, dpr = S.dpr;
    var sa = S.safe;
    var padL = Math.round(Math.max(sa.l * dpr, 0) + 16 * dpr), padR = Math.round(Math.max(sa.r * dpr, 0) + 16 * dpr);
    var padB = Math.round(Math.max(sa.b * dpr, 0) + 12 * dpr);
    var cx = Math.round(W / 2);
    var wob = Math.round(Math.sin(t * 2.2) * 1) * Math.max(1, fs.L / 12);
    var A;

    // 1) ЭПИЛОГ + 2035 • КАЛИФОРНИЯ
    A = fadeWin(t, 0.4, 7.2, 0.3, 0.8);
    if (A > 0) {
      neonText(ctx, "ЭПИЛОГ", cx, Math.round(H * 0.09) + wob, fs.L, { col: "#ffe9fb", shadow: "#ff2e88", chroma: "#38f3ff", alpha: A * neonFlicker(t, 0.4) });
      var A2 = fadeWin(t, 1.6, 7.2, 0.6, 0.8);
      if (A2 > 0) neonText(ctx, "2035 • КАЛИФОРНИЯ", cx, Math.round(H * 0.09) + fs.L + Math.round(fs.M * 0.5), fs.M, { col: "#7ff6ff", shadow: "#7a1a9a", alpha: A2 });
    }
    // 2) ДАША ❤ МИША
    A = fadeWin(t, 8.0, 14.0, 0.25, 0.8);
    if (A > 0) {
      neonText(ctx, "ДАША \u2764 МИША", cx, Math.round(H * 0.12) + wob, fs.L, { col: "#ffe9fb", shadow: "#ff2e88", chroma: "#38f3ff", alpha: A * neonFlicker(t, 8.0) });
    }
    // 3) final state
    if (t > 14.6) {
      var Af = clamp((t - 14.6) / 0.8, 0, 1);
      neonText(ctx, "ДАША \u2764 МИША", cx, Math.round(H * 0.07), fs.M, { col: "#ffe9fb", shadow: "#ff2e88", chroma: "#38f3ff", alpha: Af });
      var line = "11 лет вместе… и это только начало";
      var n = Math.min(line.length, Math.floor((t - 15.2) * 16));
      if (n > 0) {
        var shown = line.slice(0, n);
        var cursor = n < line.length || Math.floor(t * 2) % 2 === 0 ? "_" : " ";
        var full = fitText(ctx, line, fs.M, W * 0.92);
        var lx = Math.round(cx - full.w / 2);
        neonText(ctx, shown + cursor, lx, Math.round(H * 0.07) + fs.M + Math.round(fs.M * 0.6), full.size, { col: "#ffd27a", shadow: "#a0186a", align: "left", maxW: W * 2 });
      }
    }

    // speedometer
    var kmh = Math.round(S.kmh);
    var spSize = fs.L;
    var lab = fs.S;
    ctx.font = lab + "px " + S.font;
    var labW = Math.round(ctx.measureText("КМ/Ч").width);
    var rightX = W - padR;
    var baseY = H - padB - spSize;
    var spCol = S.boostAmt > 0.5 ? "#ff6fb8" : "#ffe9fb";
    neonText(ctx, "КМ/Ч", rightX, baseY + spSize - lab, lab, { col: "#7ff6ff", align: "right" });
    var numInfo = neonText(ctx, String(kmh), rightX - labW - Math.round(lab * 0.5), baseY, spSize, { col: spCol, shadow: "#ff2e88", chroma: "#38f3ff", align: "right" });
    // segmented gauge above
    var segs = 14, u = Math.max(2, Math.round(spSize / 12));
    var segW = u * 2, segH = u * 3, gap = u;
    var gw = segs * (segW + gap) - gap;
    var gx = rightX - gw, gy = baseY - segH - u * 3;
    var frac = clamp((S.kmh - 60) / (VMAX + 10 - 60), 0, 1);
    var lit = Math.round(frac * segs);
    for (var i = 0; i < segs; i++) {
      var sx = gx + i * (segW + gap);
      var hgt = Math.round(segH * (0.5 + 0.5 * i / (segs - 1)));
      ctx.fillStyle = "#1a0424";
      ctx.fillRect(sx - u, gy + segH - hgt - u, segW + 2 * u, hgt + 2 * u);
      ctx.fillStyle = i < lit ? (i < segs * 0.45 ? "#38f3ff" : i < segs * 0.75 ? "#ffd27a" : i < segs - 2 ? "#ff6fb8" : "#ff2a48") : "#3a1648";
      ctx.fillRect(sx, gy + segH - hgt, segW, hgt);
    }
    void numInfo;

    // hint
    if (!S.everBoosted || t - S.lastBoostT < 2.5) {
      if (t > 2 && Math.floor(t * 1.6) % 2 === 0 && !S.everBoosted) {
        var touch = S.isTouch;
        neonText(ctx, touch ? "ЗАЖМИ ЭКРАН — ГАЗ!" : "ЗАЖМИ ПРОБЕЛ ИЛИ ЭКРАН — ГАЗ!", padL, H - padB - fs.S, fs.S, { col: "#ffe9fb", shadow: "#7a1a9a", align: "left", maxW: W * 0.55 });
      }
    }
    if (S.boostAmt > 0.6) {
      neonText(ctx, "ТУРБО", padL, H - padB - fs.S, fs.S, { col: "#ff6fb8", shadow: "#38f3ff", align: "left", alpha: Math.floor(t * 8) % 2 ? 1 : 0.6 });
    }
  }

  /* ------------------------------------------------------------------ *
   * Frame
   * ------------------------------------------------------------------ */
  function frame(now) {
    if (!S) return;
    S.raf = requestAnimationFrame(frame);
    var dt = S.last ? (now - S.last) / 1000 : 0.016;
    S.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    S.t += dt;
    var t = S.t;
    if (S.keyBoost || S.ptrBoost) S.lastBoostT = t;

    update(dt);
    render(t);
    updateAudio();

    var ctx = S.ctx, L = S.L, s = L.s, W = S.W, H = S.H;
    // camera wobble + shake (in device px, multiples keep pixels crisp)
    var wobX = Math.round(Math.sin(t * 0.9) * s * 0.6);
    var wobY = Math.round(Math.sin(t * 1.7) * s * 0.4);
    var sh = S.boostAmt * s * 1.4;
    var shX = Math.round((Math.random() - 0.5) * 2 * sh), shY = Math.round((Math.random() - 0.5) * 2 * sh);
    var ox = -L.M * s + wobX + shX, oy = -L.M * s + wobY + shY;
    var dw = L.BW * s, dh = L.BH * s;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    var ca = Math.round((1 + S.boostAmt * 2) * S.dpr);
    if (ca > 0 && !S.noFx) {
      var gr = S.fxR.getContext("2d"), gb = S.fxB.getContext("2d");
      gr.globalCompositeOperation = "copy"; gr.drawImage(S.buf, 0, 0);
      gr.globalCompositeOperation = "multiply"; gr.fillStyle = "#ff0000"; gr.fillRect(0, 0, L.BW, L.BH);
      gb.globalCompositeOperation = "copy"; gb.drawImage(S.buf, 0, 0);
      gb.globalCompositeOperation = "multiply"; gb.fillStyle = "#00ffff"; gb.fillRect(0, 0, L.BW, L.BH);
      ctx.drawImage(S.fxB, ox - ca, oy, dw, dh);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(S.fxR, ox + ca, oy, dw, dh);
      ctx.globalCompositeOperation = "source-over";
    } else {
      ctx.drawImage(S.buf, ox, oy, dw, dh);
    }

    // VHS tracking glitch band
    if (S.glitch > 0) {
      var bandH = Math.max(s * 2, Math.round(H * 0.04));
      var by = Math.round(((S.glitchT * 997) % 1) * (H - bandH));
      var shift = Math.round((Math.random() - 0.5) * s * 6);
      ctx.drawImage(S.canvas, 0, by, W, bandH, shift, by, W, bandH);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(0, by, W, Math.max(1, s));
    }
    // rolling scanline bar
    var rollY = Math.round(((t * 0.12) % 1) * (H + 200) - 100);
    ctx.fillStyle = "rgba(255,200,255,0.035)";
    ctx.fillRect(0, rollY, W, Math.round(H * 0.06));

    ctx.drawImage(S.overlay, 0, 0);

    drawHud(t);
  }

  /* ------------------------------------------------------------------ *
   * Input
   * ------------------------------------------------------------------ */
  function isBoostKey(e) {
    var k = e.key, c = e.code;
    return k === " " || k === "Spacebar" || c === "Space" || k === "ArrowUp" || c === "ArrowUp" || c === "KeyW" || k === "w" || k === "W" || k === "ц" || k === "Ц" || k === "ArrowRight";
  }
  function onKeyDown(e) {
    if (!S) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault(); e.stopPropagation();
      exit();
      return;
    }
    if (isBoostKey(e)) {
      e.preventDefault(); e.stopPropagation();
      S.keyBoost = true;
      resumeAudio();
      return;
    }
    if (e.key === "m" || e.key === "M" || e.key === "ь" || e.key === "Ь") {
      e.preventDefault(); e.stopPropagation();
      toggleMute();
      return;
    }
    // swallow everything else so the game underneath doesn't react
    if (e.key !== "Tab") e.stopPropagation();
  }
  function onKeyUp(e) {
    if (!S) return;
    if (isBoostKey(e)) { e.preventDefault(); S.keyBoost = false; }
    e.stopPropagation();
  }
  function onPointerDown(e) {
    if (!S) return;
    if (e.target && e.target.closest && e.target.closest("button")) return;
    if (e.pointerType === "touch") S.isTouch = true;
    S.ptrBoost = true;
    S.ptrId = e.pointerId;
    resumeAudio();
    if (e.cancelable) e.preventDefault();
  }
  function onPointerUp(e) {
    if (!S) return;
    if (S.ptrId == null || e.pointerId === S.ptrId) { S.ptrBoost = false; S.ptrId = null; }
  }
  function onTouchStart(e) {
    if (!S) return;
    S.isTouch = true;
    if (e.target && e.target.closest && e.target.closest("button")) return;
    if (e.cancelable) e.preventDefault();
    if (!window.PointerEvent) { S.ptrBoost = true; resumeAudio(); }
  }
  function onTouchEnd(e) {
    if (!S) return;
    if (!window.PointerEvent && (!e.touches || e.touches.length === 0)) S.ptrBoost = false;
  }
  function onBlur() { if (S) { S.keyBoost = false; S.ptrBoost = false; } }
  function onVis() {
    if (!S) return;
    S.last = 0;
    if (S.audio) {
      try { if (document.hidden) S.audio.ac.suspend(); else S.audio.ac.resume(); } catch (e) { /* ignore */ }
    }
  }
  function onResize() { resize(); }
  function prevent(e) { if (e.cancelable) e.preventDefault(); }

  function toggleMute() {
    if (!S) return;
    S.muted = !S.muted;
    writeMuted(S.muted);
    resumeAudio();
    applyMute();
  }

  function exit() {
    if (!S) return;
    var cb = S.onExit;
    stop();
    if (typeof cb === "function") {
      try { cb(); } catch (e) { if (window.console) console.error(e); }
    }
  }

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */
  function makeButton(label, side) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    var font = S.font;
    var pos = side === "left"
      ? "left:12px;left:max(12px, calc(env(safe-area-inset-left) + 8px));"
      : "right:12px;right:max(12px, calc(env(safe-area-inset-right) + 8px));";
    b.style.cssText =
      "position:absolute;top:12px;top:max(12px, calc(env(safe-area-inset-top) + 8px));" + pos +
      "z-index:2;min-height:44px;min-width:44px;padding:0 16px;margin:0;" +
      "font-family:" + font + ";font-size:24px;line-height:24px;letter-spacing:0;" +
      "color:#ffe9fb;background:rgba(26,4,36,0.72);border:3px solid #ff4fd8;border-radius:0;" +
      "box-shadow:3px 3px 0 #38f3ff, 0 0 0 3px #1a0424;" +
      "text-shadow:2px 2px 0 #7a0a5a;cursor:pointer;-webkit-tap-highlight-color:transparent;" +
      "touch-action:manipulation;user-select:none;-webkit-user-select:none;outline:none;";
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
    return b;
  }

  function start(onExit, opts) {
    opts = opts || {};
    if (S) {
      if (typeof onExit === "function") S.onExit = onExit;
      return;
    }
    S = {
      onExit: typeof onExit === "function" ? onExit : null,
      font: fontFamily(),
      t: +opts.t0 || 0, last: 0, raf: 0,
      world: 0, v: 0, kmh: opts.t0 ? CRUISE : 120, boostAmt: 0, wheelRot: 0,
      keyBoost: false, ptrBoost: false, ptrId: null, everBoosted: false, lastBoostT: -99,
      lines: [], lineAcc: 0, hearts: [], heartTimer: 0.8,
      oncoming: null, oncomingTimer: 3.5,
      glitch: 0, glitchT: 4,
      carX: 0, muted: readMuted(), audio: null,
      isTouch: !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches),
      W: 0, H: 0, dpr: 1
    };
    try {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    } catch (e) { /* ignore */ }

    var root = document.createElement("div");
    root.className = "epilogue-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Эпилог 2035");
    root.style.cssText =
      "position:fixed;inset:0;left:0;top:0;right:0;bottom:0;z-index:80;background:#000;overflow:hidden;" +
      "touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;";
    var canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges;";
    root.appendChild(canvas);
    var probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:0;height:0;" +
      "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);";
    root.appendChild(probe);
    S.root = root; S.canvas = canvas; S.probe = probe;
    S.ctx = canvas.getContext("2d");

    var back = makeButton("✕ НАЗАД", "left");
    back.setAttribute("aria-label", "Назад");
    back.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); exit(); });
    root.appendChild(back);
    var snd = makeButton("", "right");
    snd.style.fontSize = "24px";
    snd.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); toggleMute(); });
    root.appendChild(snd);
    S.backBtn = back; S.soundBtn = snd;
    applyMute();

    (document.body || document.documentElement).appendChild(root);

    S.car = buildCarSprite();
    S.glowRed = glowSprite(32, "255,40,70", 0.9);
    S.glowWhite = glowSprite(32, "220,240,255", 0.8);
    S.glowPink = glowSprite(32, "255,110,210", 0.75);
    S.glowCyan = glowSprite(32, "90,240,255", 0.7);
    S.glowMag = glowSprite(32, "255,40,200", 0.6);

    resize();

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
      [root, "touchstart", onTouchStart, { passive: false }],
      [root, "touchend", onTouchEnd, false],
      [root, "touchcancel", onTouchEnd, false],
      [root, "contextmenu", prevent, false],
      [root, "gesturestart", prevent, false]
    ];
    if (window.visualViewport) S.listeners.push([window.visualViewport, "resize", onResize, false]);
    for (var i = 0; i < S.listeners.length; i++) {
      var l = S.listeners[i];
      l[0].addEventListener(l[1], l[2], l[3]);
    }

    // start() is normally called from a click → safe to create audio here
    initAudio();
    resumeAudio();
    try { if (document.fonts && document.fonts.load) document.fonts.load("12px " + S.font); } catch (e) { /* ignore */ }

    if (opts.boost) { S.keyBoost = true; S.boostAmt = 1; S.kmh = VMAX - 4; }
    S.raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!S) return;
    var st = S;
    S = null;
    try { cancelAnimationFrame(st.raf); } catch (e) { /* ignore */ }
    if (st.listeners) {
      for (var i = 0; i < st.listeners.length; i++) {
        var l = st.listeners[i];
        try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) { /* ignore */ }
      }
    }
    closeAudio(st.audio);
    st.audio = null;
    if (st.root && st.root.parentNode) st.root.parentNode.removeChild(st.root);
  }

  function isOpen() { return !!S; }

  window.Epilogue = { start: start, stop: stop, isOpen: isOpen };
})();
