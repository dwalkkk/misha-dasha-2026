/* ==========================================================================
   epilogue.js — «ЭПИЛОГ • 2035» (GTA VI / Vice City • Leonida Keys)
   Даша и Миша мчатся на матово-чёрной тюнингованной Audi по мосту
   Overseas Highway на тропическом закате Вейс-Сити.
   Всё процедурно в высоком пиксель-арте, тихий эмбиент без музыки.

   API:
     window.Epilogue.start(onExit, opts) — открыть полноэкранную сцену
     window.Epilogue.stop()              — закрыть и всё освободить
     window.Epilogue.isOpen()            — открыта ли сцена
   ========================================================================== */
(function () {
  "use strict";

  var S = null; // runtime state while open

  /* ------------------------------------------------------------------ *
   * Helpers & Math
   * ------------------------------------------------------------------ */
  function fontFamily() {
    var f = "";
    try {
      f = getComputedStyle(document.documentElement).getPropertyValue("--font-pixel").trim();
    } catch (e) { f = ""; }
    return f || '"MinecraftPixel", monospace';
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
  function snap9(px) { return Math.max(9, Math.round(px / 9) * 9); }

  function hexToRgb(h) {
    h = h.replace("#", "");
    return [
      parseInt(h.substr(0, 2), 16),
      parseInt(h.substr(2, 2), 16),
      parseInt(h.substr(4, 2), 16)
    ];
  }

  function mixRgb(stops, t) {
    t = clamp(t, 0, 1);
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return [
          Math.round(lerp(a[1][0], b[1][0], k)),
          Math.round(lerp(a[1][1], b[1][1], k)),
          Math.round(lerp(a[1][2], b[1][2], k))
        ];
      }
    }
    return stops[stops.length - 1][1];
  }

  function prepStops(hexStops) {
    var out = [];
    for (var i = 0; i < hexStops.length; i++) {
      out.push([hexStops[i][0], hexToRgb(hexStops[i][1])]);
    }
    return out;
  }

  var BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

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
      var w = Math.floor(Math.sqrt((r + 0.45) * (r + 0.45) - dy * dy));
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
        else if (shade && ((r >= 3 && c >= 4) || (r === 2 && c === 6))) col = shade;
        g.fillStyle = col;
        g.fillRect(x + c * u, y + r * u, u, u);
      }
    }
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

  /* Compact 3x5 pixel font for green interstate highway signs */
  var MINI_FONT = {
    A: ["010", "101", "111", "101", "101"],
    B: ["110", "101", "110", "101", "110"],
    C: ["011", "100", "100", "100", "011"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    K: ["101", "101", "110", "101", "101"],
    L: ["100", "100", "100", "100", "111"],
    N: ["101", "111", "111", "101", "101"],
    O: ["010", "101", "101", "101", "010"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "010"],
    V: ["101", "101", "101", "101", "010"],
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

  /* ------------------------------------------------------------------ *
   * Matte-Black Widebody Tuned Audi Coupe (~124x42 art px, facing right)
   * Local origin: (0, 0) = rear edge at road ground level.
   * ------------------------------------------------------------------ */
  var CAR_W = 124;
  var WHEEL_X = [25, 98];
  var WHEEL_Y = -9;
  var WHEEL_R = 9;
  var BELT = -22;

  var CAR_TOP = [
    [0, -17], [3, -21], [18, -22], [24, -24],
    [34, -28], [46, -37], [55, -39], [73, -39], [80, -36],
    [92, -24], [97, -23], [110, -21], [118, -19], [122, -16],
    [124, -12], [124, -6]
  ];
  var CAR_BOT = [
    [0, -7], [4, -4], [119, -4], [124, -5]
  ];

  function buildCarSprite() {
    var OX = 8, OY = 46;
    var c = makeCanvas(CAR_W + 18, 52), g = c.getContext("2d");
    function px(x, y, col) { g.fillStyle = col; g.fillRect(OX + x, OY + y, 1, 1); }
    function hl(x0, x1, y, col) { g.fillStyle = col; g.fillRect(OX + x0, OY + y, x1 - x0 + 1, 1); }

    var tops = [], bots = [];
    var x, r;

    // 1. Sculpted matte-black / satin-charcoal body shell
    for (x = 0; x < CAR_W; x++) {
      var xm = x + 0.5;
      var top = Math.round(interp(CAR_TOP, xm));
      var origBot = Math.round(interp(CAR_BOT, xm));
      var bot = origBot;
      var inArch = false;
      for (var w = 0; w < WHEEL_X.length; w++) {
        var dx = xm - WHEEL_X[w];
        if (Math.abs(dx) < WHEEL_R + 2.2) {
          var ar = WHEEL_R + 2.2;
          var at = Math.round(WHEEL_Y - Math.sqrt(ar * ar - dx * dx)) + 1;
          if (at < bot) { bot = at; inArch = true; }
        }
      }
      tops[x] = top;
      bots[x] = bot;

      for (r = top; r < bot; r++) {
        var col;
        if (r < BELT) {
          col = "#2a2e3c";
        } else if (r < BELT + 3) {
          col = "#2f3342"; // sunlit satin upper shoulder
        } else if (r < -15) {
          col = "#222530"; // mid satin door panel
        } else if (r < -10) {
          col = "#1a1d26"; // lower flank
        } else {
          col = "#15171e"; // deep matte lower skirt
        }
        px(x, r, col);
      }

      // Warm golden-coral sunset rim lighting along roof, rear haunch & hood
      var rimCol = x >= 92 ? "#ffb874" : (x >= 46 && x <= 78 ? "#ffcf8c" : "#f28e88");
      var subRim = x >= 92 ? "#6e4b52" : (x >= 46 && x <= 78 ? "#5c4a5e" : "#4a384c");
      px(x, top, rimCol);
      if (top + 1 < bot) px(x, top + 1, subRim);

      // Deep dark wheel arch liner + widebody flare edge
      if (inArch) {
        if (bot - 2 >= top) px(x, bot - 2, "#383d4f");
        px(x, bot - 1, "#090a0f");
        g.fillStyle = "#07080c";
        g.fillRect(OX + x, OY + bot, 1, Math.max(0, Math.min(origBot, WHEEL_Y + 2) - bot));
      }
    }

    // 2. Carbon GT wing with crisp daylight gap & twin struts above rear deck (x = 0..16)
    hl(0, 15, -26, "#ffbd7c");
    hl(0, 15, -25, "#232632");
    hl(1, 14, -24, "#12141b");
    px(0, -24, "#2f3342"); // wing endplate
    px(5, -23, "#141620"); px(6, -23, "#2f3342");
    px(5, -22, "#141620"); px(6, -22, "#2f3342");
    px(11, -23, "#141620"); px(12, -23, "#2f3342");
    px(11, -22, "#141620"); px(12, -22, "#2f3342");

    // 3. Sharp Audi tornado shoulder crease & lower sculpted sill
    for (x = 5; x <= 116; x++) {
      if (BELT + 2 < bots[x] && BELT + 2 > tops[x] + 1) {
        px(x, BELT + 1, "#454a5e");
        px(x, BELT + 2, "#12141b");
      }
      if (x > 37 && x < 86 && -11 < bots[x]) {
        px(x, -12, "#0e1017");
        px(x, -11, "#2a2e3d");
      }
    }

    // Front fender side aero vent behind wheel arch
    for (r = -17; r <= -11; r++) {
      px(83, r, "#0c0d13");
      px(84, r, r % 2 === 0 ? "#2f3342" : "#0c0d13");
    }

    // Carbon side skirt between wheels
    for (x = 37; x <= 86; x++) {
      px(x, -6, "#2c3040");
      px(x, -5, "#11131a");
      px(x, -4, "#090a0f");
    }

    // 4. Cabin windows (clear dark tinted glass + crisp B-pillar)
    function inWin(cx, ry) {
      if (cx < 32 || cx > 89) return false;
      if (cx >= 58 && cx <= 60) return false; // sleek B-pillar
      if (cx >= 86 && ry > -26) return false; // A-pillar base
      return ry >= tops[cx] + 2 && ry <= BELT - 1;
    }

    for (x = 32; x <= 89; x++) {
      if (tops[x] + 1 <= BELT - 1 && (x < 58 || x > 60)) {
        px(x, tops[x] + 1, "#0d0e14"); // black rubber window trim
      }
      for (r = tops[x] + 2; r <= BELT - 1; r++) {
        if (!inWin(x, r)) continue;
        // Sunset reflection tint in upper glass, clear dark interior below
        var gCol = r <= tops[x] + 3 ? "#4b3859"
          : r <= tops[x] + 5 ? "#322742"
          : "#1d182b";
        px(x, r, gCol);
      }
    }

    // Helper to stamp interior sprites strictly inside window glass
    function stampWin(map, x0, y0, pal) {
      for (var yy = 0; yy < map.length; yy++) {
        for (var xx = 0; xx < map[yy].length; xx++) {
          var ch = map[yy][xx];
          if (ch === "." || !pal[ch]) continue;
          if (inWin(x0 + xx, y0 + yy)) px(x0 + xx, y0 + yy, pal[ch]);
        }
      }
    }

    // Interior seats headrests (subtle dark leather)
    stampWin([
      ".dd.",
      "dddd",
      "dddd",
      "dddd"
    ], 42, -31, { d: "#14111c" });

    // МИША — driver (front seat, tall, fluffy brown wolf-cut hair, hands on wheel)
    stampWin([
      "..bBBb...",
      ".BBBBBB..",
      "bBBbBBBB.",
      "BBBBBBSS.",
      "BBBBBSESS",
      "BBBBSSSSs",
      ".BBSSSSs.",
      "..BsNN...",
      "..KKKKK..",
      ".KKKKKKK.",
      ".KKKKKKK."
    ], 63, -36, {
      B: "#754426",
      b: "#a66c40",
      S: "#f4c69e",
      s: "#d49b76",
      E: "#181020",
      N: "#d8a07c",
      K: "#12141c"
    });
    // Steering wheel + Misha's hands gripping it
    stampWin([
      ".W..",
      "WW..",
      "WSS.",
      "WW..",
      ".W.."
    ], 77, -29, { W: "#4b4d5e", S: "#f4c69e" });

    // ДАША — passenger (near open window, long straight black hair, happy smile)
    stampWin([
      "..HHHH...",
      ".HHhhHH..",
      "HHHHHHSS.",
      "HHHHHSESS",
      "HHHHHSSSS",
      "HHHHHSSs.",
      "HHHH.NN..",
      "HHHKKKK..",
      "HHHKKKK..",
      "HH.KKKK.."
    ], 46, -34, {
      H: "#0d0b12",
      h: "#3b344d",
      S: "#f6cca8",
      s: "#d8a07e",
      E: "#181020",
      N: "#dea684",
      K: "#1a1424"
    });

    // Subtle glass sheen away from faces (rear quarter & windshield front)
    for (x = 33; x <= 88; x++) {
      if (x >= 44 && x <= 79) continue;
      for (r = -38; r <= BELT - 1; r++) {
        if (!inWin(x, r)) continue;
        var diag = (x + r) % 9;
        if (diag === 0 || diag === 1) px(x, r, "#6e4e73");
      }
    }

    // Sleek gloss-black B-pillar + door shut lines + flush handle
    for (r = tops[59] + 1; r <= BELT; r++) {
      px(58, r, "#11131a");
      px(59, r, "#222633");
      px(60, r, "#11131a");
    }
    for (r = BELT + 2; r <= -7; r++) {
      px(41, r, "#0d0e14");
      if (r <= -8) px(86, r, "#0d0e14");
    }
    hl(52, 56, BELT + 4, "#4b5166");
    hl(52, 56, BELT + 5, "#101218");

    // Sculpted aero side mirror
    hl(85, 90, -25, "#ffba7c");
    hl(84, 90, -24, "#2c3040");
    hl(85, 89, -23, "#15171e");
    px(86, -22, "#101218");

    // 5. Front: carbon splitter, aggressive grille, bright white-blue LED matrix headlights
    hl(114, 125, -5, "#0b0c11");
    hl(116, 125, -4, "#222532");
    for (r = -13; r <= -7; r++) {
      px(122, r, "#0a0b10");
      px(123, r, r % 2 === 0 ? "#2b2f3d" : "#0a0b10");
    }
    // Audi LED matrix DRL signature
    hl(113, 122, -16, "#effbff");
    hl(115, 123, -15, "#a8e4ff");
    hl(117, 122, -14, "#5cb8f5");
    px(114, -15, "#ffffff");

    // 6. Rear: full-width glowing red Audi LED tailbar, rear diffuser, dual oval RS exhaust
    for (r = -21; r <= -16; r++) {
      px(0, r, "#ff2240");
      px(1, r, "#ff4f66");
    }
    hl(2, 17, -19, "#ff2644");
    hl(2, 15, -18, "#ff6b80");
    hl(3, 14, -17, "#7d0e22");
    hl(1, 5, -19, "#ffd1d9"); // hot LED core

    // Rear diffuser + dual oval RS exhaust tips
    hl(0, 14, -6, "#0b0c11");
    hl(1, 13, -5, "#161822");
    // Dual oval exhaust tips sticking slightly out
    hl(0, 4, -8, "#7e8599");
    hl(0, 4, -7, "#b8bfd1");
    hl(0, 3, -6, "#4d5263");
    px(0, -7, "#090a0f");
    px(1, -7, "#1a1d26");

    return { canvas: c, ox: OX, oy: OY, tops: tops, bots: bots };
  }

  /* ------------------------------------------------------------------ *
   * Static & Parallax Art Builders (rebuilt on resize)
   * ------------------------------------------------------------------ */
  var SKY_STOPS = prepStops([
    [0.00, "#3568a8"], // cerulean-periwinkle
    [0.24, "#676ba8"], // periwinkle transition
    [0.44, "#9c6ca6"], // soft lavender-orchid
    [0.66, "#f26a8d"], // vibrant Vice coral-pink
    [0.84, "#ff9e5a"], // warm apricot-peach
    [0.95, "#ffd06b"], // sunlit amber
    [1.00, "#ffe27a"]  // glowing golden horizon
  ]);

  var SEA_STOPS = prepStops([
    [0.00, "#f2a47a"], // warm horizon reflection band
    [0.06, "#b58b92"], // coral-aqua blend
    [0.16, "#22a5a8"], // bright Keys turquoise
    [0.45, "#1a8e99"], // rich tropical teal
    [0.78, "#157c8f"], // deeper bay teal
    [1.00, "#0f5c73"]  // deep ocean under bridge
  ]);

  function buildSkyAndOcean(L) {
    var BW = L.BW, BH = L.BH, HZ = L.HZ;
    var c = makeCanvas(BW, BH), g = c.getContext("2d");
    var img = g.createImageData(BW, BH);
    var d = img.data;
    var x, y, idx, t, v, q, frac, b, rgb;

    // 1. Bayer-dithered tropical sunset sky (0 .. HZ)
    var SKY_LEVELS = 26;
    for (y = 0; y < HZ; y++) {
      t = y / Math.max(1, HZ - 1);
      v = t * SKY_LEVELS;
      q = Math.floor(v);
      frac = v - q;
      for (x = 0; x < BW; x++) {
        b = BAYER4[y & 3][x & 3] / 16;
        var lv = (q + (frac > b ? 1 : 0)) / SKY_LEVELS;
        rgb = mixRgb(SKY_STOPS, lv);
        idx = (y * BW + x) * 4;
        d[idx] = rgb[0];
        d[idx + 1] = rgb[1];
        d[idx + 2] = rgb[2];
        d[idx + 3] = 255;
      }
    }

    // 2. Bayer-dithered turquoise-to-coral tropical ocean (HZ .. BH)
    var SEA_LEVELS = 20;
    var seaH = Math.max(1, BH - HZ);
    for (y = HZ; y < BH; y++) {
      t = (y - HZ) / seaH;
      v = t * SEA_LEVELS;
      q = Math.floor(v);
      frac = v - q;
      for (x = 0; x < BW; x++) {
        b = BAYER4[y & 3][x & 3] / 16;
        var lv2 = (q + (frac > b ? 1 : 0)) / SEA_LEVELS;
        rgb = mixRgb(SEA_STOPS, lv2);
        idx = (y * BW + x) * 4;
        d[idx] = rgb[0];
        d[idx + 1] = rgb[1];
        d[idx + 2] = rgb[2];
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // 3. Faint early-evening stars high up in the periwinkle zenith
    var rnd = mulberry32(2035);
    var starCount = Math.round(BW * 0.08);
    for (var i = 0; i < starCount; i++) {
      var sx = Math.floor(rnd() * BW);
      var sy = Math.floor(rnd() * rnd() * HZ * 0.34);
      var sa = (0.28 + rnd() * 0.45).toFixed(2);
      g.fillStyle = rnd() < 0.7 ? "rgba(255,248,232," + sa + ")" : "rgba(210,238,255," + sa + ")";
      g.fillRect(sx, sy, 1, 1);
    }

    // 4. Warm atmospheric horizon solar glow
    var SX = L.SUN_X, SY = L.SUN_Y, R = L.SUN_R;
    g.save();
    g.beginPath();
    g.rect(0, 0, BW, HZ);
    g.clip();
    var halo = g.createRadialGradient(SX, SY, R * 0.45, SX, SY, R * 3.8);
    halo.addColorStop(0, "rgba(255,242,165,0.62)");
    halo.addColorStop(0.28, "rgba(255,176,105,0.34)");
    halo.addColorStop(0.62, "rgba(255,112,140,0.14)");
    halo.addColorStop(1, "rgba(255,112,140,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, BW, HZ);

    // 5. Crisp blazing golden setting sun disc with subtle dithered radial warmth
    var sunStops = prepStops([
      [0.0, "#fffef0"],
      [0.42, "#fff1a0"],
      [0.75, "#ffd066"],
      [1.0, "#ffa45b"]
    ]);
    for (y = Math.max(0, Math.floor(SY - R)); y < HZ; y++) {
      var dy = y - SY + 0.5;
      var hw = Math.sqrt(Math.max(0, R * R - dy * dy));
      if (hw < 0.5) continue;
      var x0 = Math.round(SX - hw), x1 = Math.round(SX + hw);
      for (x = x0; x <= x1; x++) {
        if (x < 0 || x >= BW) continue;
        var dist = Math.sqrt((x - SX) * (x - SX) + dy * dy) / R;
        var sv = clamp(dist, 0, 1) * 6;
        var sq = Math.floor(sv);
        var sf = sv - sq;
        var sb = BAYER4[y & 3][x & 3] / 16;
        var cRgb = mixRgb(sunStops, (sq + (sf > sb ? 1 : 0)) / 6);
        g.fillStyle = "rgb(" + cRgb[0] + "," + cRgb[1] + "," + cRgb[2] + ")";
        g.fillRect(x, y, 1, 1);
      }
    }
    g.restore();

    // Subtle glowing warm horizon seam
    g.fillStyle = "rgba(255,235,165,0.75)";
    g.fillRect(0, HZ - 1, BW, 1);
    g.fillStyle = "rgba(255,248,205,0.9)";
    g.fillRect(Math.max(0, Math.round(SX - R * 1.8)), HZ - 1, Math.round(R * 3.6), 1);

    return c;
  }

  /* Sculpted tropical sunlit cumulus clouds (2 parallax layers) */
  function drawCumulusBank(g, cx, cy, w, h, topCol, midCol, warmCol, rimCol, rnd) {
    var puffs = 4 + Math.floor(w / 14);
    var circles = [];
    for (var i = 0; i < puffs; i++) {
      var u = puffs > 1 ? i / (puffs - 1) : 0.5;
      var px = cx + (u - 0.5) * w;
      var arch = Math.sin(u * Math.PI);
      var pr = Math.max(4, Math.round(h * (0.42 + arch * 0.58) * (0.82 + rnd() * 0.32)));
      var py = cy - Math.round(arch * h * 0.42 + rnd() * 2);
      circles.push([Math.round(px), Math.round(py), pr]);
    }
    var minX = Math.floor(cx - w * 0.7 - h), maxX = Math.ceil(cx + w * 0.7 + h);
    var minY = Math.floor(cy - h * 1.5), maxY = Math.ceil(cy + 3);
    for (var y = minY; y <= maxY; y++) {
      if (y > cy + 1) continue; // crisp flat tropical cloud base!
      for (var x = minX; x <= maxX; x++) {
        var inside = false;
        var minDist = 999;
        for (var j = 0; j < circles.length; j++) {
          var dx = x - circles[j][0], dy = y - circles[j][1], rr = circles[j][2];
          var d2 = dx * dx + dy * dy;
          if (d2 <= rr * rr) {
            inside = true;
            var nd = Math.sqrt(d2) / rr;
            if (nd < minDist) minDist = nd;
          }
        }
        if (!inside) continue;
        var relY = (y - (cy - h * 1.05)) / Math.max(1, h * 1.15);
        var b = BAYER4[y & 3][x & 3] / 16;
        var col;
        if (y >= cy - 1) {
          col = rimCol; // blazing golden sunlit underside
        } else if (relY + (b - 0.5) * 0.16 > 0.74) {
          col = warmCol; // apricot-coral lower cloud belly
        } else if (relY + (b - 0.5) * 0.16 > 0.42) {
          col = midCol; // rose-orchid middle
        } else {
          col = topCol; // soft lavender-violet crown
        }
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  function buildCloudLayer(L, seed, W, bandTop, bandBot, scale, pal) {
    var H = Math.max(48, L.HZ);
    var c = makeCanvas(W, H), g = c.getContext("2d");
    var rnd = mulberry32(seed);
    var x = 22;
    while (x < W - 36) {
      var cw = Math.round((34 + rnd() * 58) * scale);
      var ch = Math.round((10 + rnd() * 14) * scale);
      var cy = Math.round(bandTop + rnd() * Math.max(6, bandBot - bandTop));
      drawCumulusBank(g, x + cw * 0.5, cy, cw, ch, pal[0], pal[1], pal[2], pal[3], rnd);
      // Wrap clouds cleanly if close to right edge
      if (x + cw > W - 12) {
        drawCumulusBank(g, x + cw * 0.5 - W, cy, cw, ch, pal[0], pal[1], pal[2], pal[3], rnd);
      }
      x += cw + Math.round((24 + rnd() * 56) * scale);
    }
    return c;
  }

  /* Distant Vice City Art Deco Skyline (Miami Beach / Brickell silhouettes + pastel neon trim) */
  function buildSkyline(L) {
    var W = 680, H = Math.max(44, Math.round(L.BH * 0.21));
    var c = makeCanvas(W, H), g = c.getContext("2d");
    var rnd = mulberry32(305);

    // Helper to build a Vice City Art Deco tower cluster
    function drawCluster(startX, count, maxScale) {
      var cx = startX;
      for (var i = 0; i < count && cx < W - 16; i++) {
        var bw = 8 + Math.floor(rnd() * 13);
        var centerBias = 1 - Math.abs((i / Math.max(1, count - 1)) - 0.5) * 1.1;
        var bh = Math.round(H * clamp((0.32 + centerBias * 0.45 + rnd() * 0.26) * maxScale, 0.22, 0.94));
        var topY = H - bh;

        // Main pastel violet-plum facade
        g.fillStyle = rnd() < 0.5 ? "#5d4375" : "#6c4e82";
        g.fillRect(cx, topY, bw, bh);

        // Shaded side
        g.fillStyle = "#48335e";
        g.fillRect(cx + bw - Math.max(2, Math.floor(bw * 0.28)), topY, Math.max(2, Math.floor(bw * 0.28)), bh);

        // Sunlit warm coral-gold left rim edge
        g.fillStyle = "#f2a68d";
        g.fillRect(cx, topY, 1, bh);

        // Art Deco stepped crown / ziggurat setback
        if (bw >= 10 && rnd() < 0.72) {
          var stepW = Math.max(4, bw - 4);
          var stepH = 3 + Math.floor(rnd() * 4);
          var stepX = cx + Math.floor((bw - stepW) / 2);
          g.fillStyle = "#6c4e82";
          g.fillRect(stepX, topY - stepH, stepW, stepH);
          g.fillStyle = "#ffbe8c";
          g.fillRect(stepX, topY - stepH, 1, stepH);
          // Optional thin Art Deco roof spire
          if (rnd() < 0.55) {
            var spX = cx + (bw >> 1);
            var spH = 4 + Math.floor(rnd() * 6);
            g.fillStyle = "#8a689e";
            g.fillRect(spX, topY - stepH - spH, 1, spH);
          }
        } else if (rnd() < 0.35) {
          g.fillStyle = "#8a689e";
          g.fillRect(cx + (bw >> 1), topY - 5, 1, 5);
        }

        // Subtle pastel Art Deco neon roof accent band (Vice pink or tropical teal)
        if (rnd() < 0.6) {
          g.fillStyle = rnd() < 0.52 ? "#ff6da6" : "#3ce8e0";
          g.fillRect(cx + 1, topY + 1, Math.max(2, bw - 2), 1);
        }

        // Warm golden, pink, and cyan lit window grid
        for (var wy = topY + 4; wy < H - 2; wy += 2) {
          for (var wx = cx + 2; wx < cx + bw - 2; wx += 2) {
            if (rnd() < 0.28) {
              var wc = rnd();
              g.fillStyle = wc < 0.56 ? "#ffe38c" : wc < 0.8 ? "#ff9ec4" : "#7cf2f0";
              g.fillRect(wx, wy, 1, 1);
            }
          }
        }
        cx += bw + (rnd() < 0.35 ? 1 : 0);
      }
    }

    // Main dramatic Vice City downtown cluster on the right-center horizon
    drawCluster(295, 14, 1.0);
    // Secondary South Beach pastel Art Deco hotel cluster
    drawCluster(512, 9, 0.72);
    // Distant Brickell/Key Biscayne low cluster on left
    drawCluster(55, 8, 0.65);

    return c;
  }

  /* Mid-distance Florida Keys Palm Islands (data + base sand/foliage for live swaying palms!) */
  function buildKeyIslands(L) {
    var W = 640;
    var rnd = mulberry32(1986);
    var islands = [];
    var x = 28;
    while (x < W - 40) {
      var iw = 42 + Math.floor(rnd() * 68);
      var ih = 4 + Math.floor(rnd() * 4);
      var palms = [];
      var pCount = 2 + Math.floor(iw / 18);
      for (var p = 0; p < pCount; p++) {
        var px = Math.round(x + 8 + (p / Math.max(1, pCount - 1)) * (iw - 16) + (rnd() - 0.5) * 6);
        palms.push({
          x: px,
          h: 11 + Math.floor(rnd() * 9),
          lean: (rnd() - 0.5) * 0.55,
          ph: rnd() * Math.PI * 2,
          len: 5 + Math.floor(rnd() * 3)
        });
      }
      var hasCabana = rnd() < 0.35;
      islands.push({
        x: x,
        w: iw,
        h: ih,
        palms: palms,
        hasCabana: hasCabana,
        cabanaX: Math.round(x + iw * 0.45),
        cabanaCol: rnd() < 0.5 ? "#ff9ec4" : "#5ce6dd"
      });
      x += iw + 48 + Math.floor(rnd() * 75);
    }
    return { W: W, list: islands };
  }

  function drawSwayingPalm(g, bx, by, h, lean, sway, frondLen, trunkCol, frondCol, hiCol) {
    var topX = bx, topY = by - h;
    for (var k = 0; k < h; k++) {
      var frac = k / Math.max(1, h);
      var curve = lean * k + Math.sin(frac * 2.1) * 1.8 * (lean >= 0 ? 1 : -1) + sway * frac * frac;
      var tx = Math.round(bx + curve);
      g.fillStyle = trunkCol;
      g.fillRect(tx, by - k, k < h * 0.35 ? 2 : 1, 1);
      if (k === h - 1) topX = tx;
    }
    // Animated swaying coconut palm fronds
    var dirs = [
      [-1.0, -0.35], [1.0, -0.35],
      [-0.95, 0.18], [0.95, 0.18],
      [-0.55, 0.55], [0.55, 0.55],
      [-0.2, -0.75], [0.25, -0.72]
    ];
    for (var f = 0; f < dirs.length; f++) {
      var dx = dirs[f][0], dy = dirs[f][1];
      for (var j = 1; j <= frondLen; j++) {
        var fj = j / frondLen;
        var fx = Math.round(topX + dx * j + sway * fj * 0.55);
        var fy = Math.round(topY + dy * j + j * j * 0.085);
        g.fillStyle = (hiCol && dy < 0 && j <= Math.ceil(frondLen * 0.55)) ? hiCol : frondCol;
        g.fillRect(fx, fy, 1, 1);
        if (j < frondLen - 1) {
          g.fillStyle = frondCol;
          g.fillRect(fx, fy + 1, 1, 1);
        }
      }
    }
    g.fillStyle = frondCol;
    g.fillRect(topX - 1, topY - 1, 3, 2);
  }

  /* ------------------------------------------------------------------ *
   * Quiet Ambient Audio ONLY (NO music! Synced with md2026_mute_v33)
   * ------------------------------------------------------------------ */
  var MUTE_KEY = "md2026_mute_v33";
  function readMuted() {
    try { return localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { return false; }
  }
  function writeMuted(m) {
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch (e) { /* ignore */ }
  }

  function initAudio() {
    if (!S || S.audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      var ac = new AC();
      var master = ac.createGain();
      master.gain.value = S.muted ? 0 : 1.0;
      master.connect(ac.destination);

      // 1. Soft low V8 engine purr (strictly <= 0.024 cruise, <= 0.034 boost)
      var engLp = ac.createBiquadFilter();
      engLp.type = "lowpass";
      engLp.frequency.value = 190;
      engLp.Q.value = 0.9;
      var engGain = ac.createGain();
      engGain.gain.value = 0.018;

      var o1 = ac.createOscillator();
      o1.type = "triangle";
      o1.frequency.value = 54;
      var o2 = ac.createOscillator();
      o2.type = "sawtooth";
      o2.frequency.value = 27;
      o2.detune.value = 5;
      var o2g = ac.createGain();
      o2g.gain.value = 0.32;

      o1.connect(engLp);
      o2.connect(o2g);
      o2g.connect(engLp);
      engLp.connect(engGain);
      engGain.connect(master);
      o1.start();
      o2.start();

      // 2. Soft warm ocean breeze / surf (bandpass pink-ish noise, strictly <= 0.020)
      var sr = ac.sampleRate || 44100;
      var bufLen = Math.floor(sr * 2.5);
      var noiseBuf = ac.createBuffer(1, bufLen, sr);
      var data = noiseBuf.getChannelData(0);
      var b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < bufLen; i++) {
        var white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = clamp((b0 + b1 + b2 + white * 0.02) * 1.8, -1, 1);
      }
      var surf = ac.createBufferSource();
      surf.buffer = noiseBuf;
      surf.loop = true;

      var surfBp = ac.createBiquadFilter();
      surfBp.type = "bandpass";
      surfBp.frequency.value = 440;
      surfBp.Q.value = 0.7;

      var surfGain = ac.createGain();
      surfGain.gain.value = 0.014;

      surf.connect(surfBp);
      surfBp.connect(surfGain);
      surfGain.connect(master);
      surf.start();

      S.audio = {
        ac: ac,
        master: master,
        o1: o1,
        o2: o2,
        engLp: engLp,
        engGain: engGain,
        surf: surf,
        surfBp: surfBp,
        surfGain: surfGain
      };
    } catch (e) {
      S.audio = null;
    }
  }

  function playJointThump() {
    if (!S || S.muted || !S.audio) return;
    var au = S.audio, ac = au.ac;
    if (!ac || ac.state !== "running") return;
    try {
      var now = ac.currentTime;
      var o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(76 + S.boostAmt * 12, now);
      o.frequency.exponentialRampToValueAtTime(40, now + 0.055);
      var lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 130;
      var g = ac.createGain();
      var peak = Math.min(0.0095, 0.0068 + S.boostAmt * 0.0024);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      o.connect(lp);
      lp.connect(g);
      g.connect(au.master);
      o.start(now);
      o.stop(now + 0.075);
    } catch (e) { /* ignore */ }
  }

  function updateAudio(t) {
    var au = S && S.audio;
    if (!au || au.ac.state !== "running") return;
    var now = au.ac.currentTime;
    var spNorm = clamp((S.kmh - 120) / (VMAX - 120), 0, 1);

    // Gentle V8 purr pitch & lowpass (gain <= 0.024 cruise, <= 0.034 boost)
    var baseHz = 46 + spNorm * 28 + S.boostAmt * 10;
    au.o1.frequency.setTargetAtTime(baseHz, now, 0.12);
    au.o2.frequency.setTargetAtTime(baseHz * 0.5, now, 0.12);
    au.engLp.frequency.setTargetAtTime(175 + spNorm * 115 + S.boostAmt * 95, now, 0.12);
    var targetEng = Math.min(0.033, 0.018 + spNorm * 0.005 + S.boostAmt * 0.010);
    au.engGain.gain.setTargetAtTime(targetEng, now, 0.12);

    // Warm tropical breeze & gentle ocean surf sway (gain <= 0.020)
    var waveSway = Math.sin(t * 0.45) * 0.5 + 0.5;
    au.surfBp.frequency.setTargetAtTime(360 + waveSway * 160 + S.boostAmt * 140, now, 0.2);
    var targetSurf = Math.min(0.058, 0.036 + waveSway * 0.012 + S.boostAmt * 0.010);
    au.surfGain.gain.setTargetAtTime(targetSurf, now, 0.2);
  }

  function applyMute() {
    if (!S) return;
    if (S.audio) {
      try {
        S.audio.master.gain.setTargetAtTime(S.muted ? 0 : 1.0, S.audio.ac.currentTime, 0.05);
      } catch (e) { /* ignore */ }
    }
    if (S.soundBtn) {
      S.soundBtn.textContent = S.muted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
      S.soundBtn.setAttribute("aria-label", S.muted ? "Включить звук" : "Выключить звук");
      S.soundBtn.title = S.muted ? "Включить звук (M)" : "Выключить звук (M)";
    }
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
    try { au.o1.stop(); au.o2.stop(); au.surf.stop(); } catch (e) { /* ignore */ }
    try { au.master.disconnect(); } catch (e) { /* ignore */ }
    try { if (au.ac.close) au.ac.close(); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ *
   * Layout / Resize (fine pixel buffer BH ~ 256 px, Monocraft 9px grid)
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

  function resize() {
    if (!S) return;
    var cssW = S.root.clientWidth || window.innerWidth || 1;
    var cssH = S.root.clientHeight || window.innerHeight || 1;
    var dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    var W = Math.max(1, Math.round(cssW * dpr));
    var H = Math.max(1, Math.round(cssH * dpr));
    if (S.W === W && S.H === H && S.dpr === dpr) return;
    S.W = W; S.H = H; S.dpr = dpr;
    S.canvas.width = W;
    S.canvas.height = H;
    S.ctx.imageSmoothingEnabled = false;

    // Fine pixel resolution: BH ≈ 256+ px, small camera breathing margin M = 4
    var s = Math.max(1, Math.floor(H / 245));
    var M = 4;
    var BW = Math.ceil(W / s) + M * 2;
    var BH = Math.ceil(H / s) + M * 2;

    var HZ = Math.round(BH * 0.47);
    var roadTop = Math.round(BH * 0.675);
    var roadBot = Math.round(BH * 0.855);
    var medianY = Math.round(roadTop + (roadBot - roadTop) * 0.30);

    var L = {
      s: s,
      M: M,
      BW: BW,
      BH: BH,
      HZ: HZ,
      SUN_R: Math.max(20, Math.round(BH * 0.132)),
      SUN_X: Math.round(BW * 0.56),
      SUN_Y: 0,
      roadTop: roadTop,
      medianY: medianY,
      overtakeLane: Math.round(medianY + (roadBot - medianY) * 0.40),
      roadBot: roadBot,
      ground: roadBot - 4,
      deckBot: roadBot + 11,
      islandY: HZ + Math.max(12, Math.round((roadTop - HZ) * 0.30))
    };
    L.SUN_Y = HZ - Math.round(L.SUN_R * 0.28);
    S.L = L;

    S.buf = makeCanvas(BW, BH);
    S.g = S.buf.getContext("2d");
    S.sky = buildSkyAndOcean(L);
    S.cloudsFar = buildCloudLayer(
      L, 101, 560,
      Math.round(HZ * 0.24), Math.round(HZ * 0.62), 0.92,
      ["#846ea8", "#c27da8", "#f79782", "#ffe394"]
    );
    S.cloudsNear = buildCloudLayer(
      L, 202, 640,
      Math.round(HZ * 0.38), Math.round(HZ * 0.78), 1.15,
      ["#9b72ac", "#e47a96", "#ffad72", "#fff2a8"]
    );
    S.skyline = buildSkyline(L);
    S.islands = buildKeyIslands(L);
    S.safe = readSafeArea();

    // Snap ALL HUD font sizes strictly to multiples of 9px (Monocraft grid!)
    S.fs = {
      L: snap9(clamp(H * 0.056, 27, 63)),
      M: snap9(clamp(H * 0.036, 18, 36)),
      S: snap9(clamp(H * 0.025, 18, 27))
    };

    if (!S.seeded) seedWorld();
  }

  /* ------------------------------------------------------------------ *
   * Living World Entities & Simulation
   * ------------------------------------------------------------------ */
  var CRUISE = 165;
  var VMAX = 268;
  var LAMP_SPAN = 180;
  var GANTRY_SPAN = 960;
  var GANTRY_LABELS = ["VICE CITY", "LEONIDA KEYS", "OCEAN BEACH"];

  var TRAFFIC_STYLES = [
    { kind: "conv", col: "#ff7eab", hi: "#ffb8d2", sh: "#c44b79" },   // pastel pink Vice convertible
    { kind: "conv", col: "#5ce0b8", hi: "#a8f7de", sh: "#2fa384" },   // mint Vice convertible
    { kind: "truck", col: "#26b5b8", hi: "#74e3e3", sh: "#177b82" },  // turquoise Keys surf pickup
    { kind: "coupe", col: "#f2eef2", hi: "#ffffff", sh: "#bab2c4" },  // white sports coupe
    { kind: "police", col: "#1b2438", hi: "#eef3fa", sh: "#101624" }  // VCPD / Leonida police cruiser
  ];

  function pickTrafficStyle(forcePolice) {
    if (forcePolice) return TRAFFIC_STYLES[4];
    var r = Math.random();
    if (r < 0.22) return TRAFFIC_STYLES[0];
    if (r < 0.42) return TRAFFIC_STYLES[1];
    if (r < 0.64) return TRAFFIC_STYLES[2];
    if (r < 0.84) return TRAFFIC_STYLES[3];
    return TRAFFIC_STYLES[4];
  }

  function seedWorld() {
    var L = S.L, BW = L.BW, HZ = L.HZ;
    S.seeded = true;

    // 2 flocks of pink Leonida flamingos & pelicans
    S.flocks = [
      {
        x: BW * 0.24, y: HZ * 0.38, vx: 11, kind: "flamingo",
        birds: [
          { dx: 0, dy: 0, ph: 0.0 },
          { dx: -11, dy: -4, ph: 0.8 },
          { dx: -12, dy: 5, ph: 1.5 },
          { dx: -23, dy: -8, ph: 2.3 },
          { dx: -24, dy: 9, ph: 3.0 }
        ]
      },
      {
        x: BW * 0.72, y: HZ * 0.56, vx: 8.5, kind: "pelican",
        birds: [
          { dx: 0, dy: 0, ph: 0.4 },
          { dx: -10, dy: 3, ph: 1.4 },
          { dx: -20, dy: -2, ph: 2.6 },
          { dx: -30, dy: 5, ph: 3.5 }
        ]
      }
    ];

    // Seagulls soaring closer to the bridge
    S.gulls = [
      { x: BW * 0.34, y: HZ + 7, vx: -14, ph: 0.2 },
      { x: BW * 0.62, y: HZ + 14, vx: -18, ph: 2.1 },
      { x: BW * 0.84, y: HZ + 4, vx: -12, ph: 4.0 }
    ];

    // Distant Vice City helicopter
    S.heli = { x: BW * 0.76, y: Math.round(HZ * 0.28), vx: -11.5 };

    // Distant cruise ship gliding along the horizon
    S.cruiseShip = { x: BW * 0.38, vx: 2.2 };

    // Bay watercraft: speedboats, sailboat, jet-ski
    var baySpan = Math.max(20, L.roadTop - HZ - 14);
    S.boats = [
      { kind: "sail", x: BW * 0.22, y: HZ + Math.round(baySpan * 0.34), vx: 3.6, ph: 0.4 },
      { kind: "speed", x: BW * 0.74, y: HZ + Math.round(baySpan * 0.58), vx: -26, col: "#ff698f", ph: 1.2 },
      { kind: "speed", x: BW * 0.14, y: HZ + Math.round(baySpan * 0.46), vx: 21, col: "#32dfd6", ph: 2.7 },
      { kind: "jetski", x: BW * 0.52, y: HZ + Math.round(baySpan * 0.76), vx: -36, ph: 0.9 }
    ];

    // Pre-seed live multi-lane traffic so scene is instantly alive
    S.oncoming = [
      { x: BW * 0.78, style: TRAFFIC_STYLES[4], speed: 245 } // VCPD cruiser
    ];
    S.overtake = [
      { x: BW * 0.88, style: TRAFFIC_STYLES[0], speed: 125 } // pastel pink Vice convertible
    ];

    // Pre-seed two pixel pink hearts drifting back from the open Audi window
    var baseX = Math.round(clamp(BW * 0.28 - CAR_W * 0.45, 22, BW * 0.36 - CAR_W * 0.4));
    S.carX = baseX;
    S.hearts = [
      { x: baseX + 44, y: L.ground - 36, vx: -18, vy: -12, life: 0.45, max: 2.7, ph: 0.8 },
      { x: baseX + 24, y: L.ground - 46, vx: -22, vy: -10, life: 1.25, max: 2.7, ph: 2.5 }
    ];
  }

  function update(dt) {
    var L = S.L, BW = L.BW, HZ = L.HZ;
    var boosting = S.keyBoost || S.ptrBoost;
    if (boosting && !S.wasBoosting) {
      S.backfireT = 0.26; // crisp blue-gold exhaust backfire pop on turbo engage!
    }
    S.wasBoosting = boosting;
    if (boosting) S.everBoosted = true;

    S.boostAmt += ((boosting ? 1 : 0) - S.boostAmt) * Math.min(1, dt * (boosting ? 2.4 : 1.5));
    var target = boosting ? VMAX : CRUISE + Math.sin(S.t * 0.55) * 2.5;
    S.kmh += (target - S.kmh) * Math.min(1, dt * (boosting ? 0.85 : 0.55));

    // Smooth fine-pixel scrolling velocity
    var v = S.kmh * 2.05;
    S.v = v;
    var prevWorld = S.world;
    S.world += v * dt;
    S.wheelRot += (v / WHEEL_R) * dt;

    // Subtle bridge expansion-joint suspension bounce + soft thump every LAMP_SPAN
    var prevJoint = Math.floor((prevWorld + S.carX + WHEEL_X[1]) / LAMP_SPAN);
    var curJoint = Math.floor((S.world + S.carX + WHEEL_X[1]) / LAMP_SPAN);
    if (curJoint !== prevJoint) {
      S.jointBump = 1.0;
      playJointThump();
    }
    if (S.jointBump > 0) S.jointBump = Math.max(0, S.jointBump - dt * 6.5);

    // Exhaust backfire pop timer
    if (S.backfireT > 0) S.backfireT = Math.max(0, S.backfireT - dt);
    else if (S.boostAmt > 0.72 && Math.random() < dt * 0.9) S.backfireT = 0.16;

    // Audi position (subtle smooth forward push on turbo boost)
    var baseX = Math.round(clamp(BW * 0.28 - CAR_W * 0.45, 22, BW * 0.36 - CAR_W * 0.4));
    S.carX = Math.round(baseX + S.boostAmt * 18);

    // Flocks of pink Leonida flamingos & pelicans
    var i;
    for (i = 0; i < S.flocks.length; i++) {
      var fl = S.flocks[i];
      fl.x += fl.vx * dt;
      if (fl.x > BW + 60) {
        fl.x = -50;
        fl.y = HZ * (0.24 + Math.random() * 0.42);
      }
    }

    // Seagulls soaring near the bridge
    for (i = 0; i < S.gulls.length; i++) {
      var gl = S.gulls[i];
      gl.x += (gl.vx - S.boostAmt * 10) * dt;
      if (gl.x < -24) {
        gl.x = BW + 18 + Math.random() * 40;
        gl.y = HZ + 2 + Math.random() * Math.max(8, (L.roadTop - HZ) * 0.45);
      }
    }

    // Distant Vice City helicopter
    if (S.heli) {
      S.heli.x += S.heli.vx * dt;
      if (S.heli.x < -45) {
        S.heli.x = BW + 55;
        S.heli.y = Math.round(HZ * (0.20 + Math.random() * 0.22));
      }
    }

    // Distant cruise ship
    if (S.cruiseShip) {
      S.cruiseShip.x += S.cruiseShip.vx * dt;
      if (S.cruiseShip.x > BW + 75) S.cruiseShip.x = -80;
    }

    // Bay watercraft (speedboats, sailboat, jet-ski)
    for (i = 0; i < S.boats.length; i++) {
      var b = S.boats[i];
      b.x += (b.vx - v * 0.035) * dt;
      if (b.x < -75) b.x = BW + 45 + Math.random() * 55;
      else if (b.x > BW + 75) b.x = -55 - Math.random() * 40;
    }

    // Oncoming multi-lane traffic (far side of median, moving left fast)
    S.oncomingTimer -= dt;
    if (S.oncomingTimer <= 0 && S.oncoming.length < 2) {
      S.oncoming.push({
        x: BW + 35,
        style: pickTrafficStyle(false),
        speed: 220 + Math.random() * 110
      });
      S.oncomingTimer = 2.6 + Math.random() * 3.4;
    }
    for (i = S.oncoming.length - 1; i >= 0; i--) {
      var oc = S.oncoming[i];
      oc.x -= (v + oc.speed) * dt;
      if (oc.x < -110) S.oncoming.splice(i, 1);
    }

    // Slower same-direction traffic we overtake (middle lane behind Audi)
    S.overtakeTimer -= dt;
    if (S.overtakeTimer <= 0 && S.overtake.length < 2) {
      var canSpawn = true;
      for (var j = 0; j < S.overtake.length; j++) {
        if (S.overtake[j].x > BW - 140) canSpawn = false;
      }
      if (canSpawn) {
        S.overtake.push({
          x: BW + 40,
          style: pickTrafficStyle(false),
          speed: 105 + Math.random() * 48
        });
        S.overtakeTimer = 3.8 + Math.random() * 4.2;
      }
    }
    for (i = S.overtake.length - 1; i >= 0; i--) {
      var ot = S.overtake[i];
      var relV = Math.max(45, v - ot.speed * 1.45);
      ot.x -= relV * dt;
      if (ot.x < -120) S.overtake.splice(i, 1);
    }

    // Floating pixel pink hearts from Dasha's open passenger window
    S.heartTimer -= dt;
    if (S.heartTimer <= 0) {
      S.heartTimer = 0.95 + Math.random() * 1.25;
      S.hearts.push({
        x: S.carX + 49 + Math.random() * 5,
        y: L.ground - 31,
        vx: -14 - Math.random() * 16,
        vy: -13 - Math.random() * 8,
        life: 0,
        max: 2.5 + Math.random() * 0.9,
        ph: Math.random() * Math.PI * 2
      });
    }
    for (i = S.hearts.length - 1; i >= 0; i--) {
      var h = S.hearts[i];
      h.life += dt;
      h.x += (h.vx - S.boostAmt * 32) * dt;
      h.y += h.vy * dt;
      if (h.life > h.max) S.hearts.splice(i, 1);
    }

    // Subtle speed streaks ONLY during turbo boost
    if (S.boostAmt > 0.14) {
      S.lineAcc += (S.boostAmt * 36) * dt;
      while (S.lineAcc >= 1) {
        S.lineAcc -= 1;
        S.lines.push({
          x: BW + Math.random() * 35,
          y: Math.floor(L.roadTop - 25 + Math.random() * (L.BH - L.roadTop + 20)),
          len: 14 + Math.random() * (24 + S.boostAmt * 38),
          sp: 1.55 + Math.random() * 1.1,
          c: Math.random() < 0.45 ? 0 : Math.random() < 0.72 ? 1 : 2
        });
      }
    }
    for (i = S.lines.length - 1; i >= 0; i--) {
      var ln = S.lines[i];
      ln.x -= v * ln.sp * dt;
      if (ln.x + ln.len < -10) S.lines.splice(i, 1);
    }
    if (S.lines.length > 90) S.lines.splice(0, S.lines.length - 90);
  }

  /* ------------------------------------------------------------------ *
   * Pixel Art Scene Renderers
   * ------------------------------------------------------------------ */

  /* 4-frame animated Leonida flamingo / pelican / seagull */
  function drawSkyLife(g, t) {
    var i, j;
    // Flamingo & pelican flocks
    for (i = 0; i < S.flocks.length; i++) {
      var fl = S.flocks[i];
      var isFlam = fl.kind === "flamingo";
      var bodyCol = isFlam ? "#ff6e9c" : "#f5e3d8";
      var hiCol = isFlam ? "#ffacc7" : "#fff7ee";
      var tipCol = isFlam ? "#b83268" : "#6b5470";

      for (j = 0; j < fl.birds.length; j++) {
        var b = fl.birds[j];
        var bx = Math.round(fl.x + b.dx);
        var by = Math.round(fl.y + b.dy + Math.sin(t * 2.4 + b.ph) * 1.5);
        var frame = Math.floor(t * 7.5 + b.ph * 2) & 3; // 4-frame flapping cycle

        // Outstretched flamingo neck & trailing legs (flying right)
        g.fillStyle = bodyCol;
        g.fillRect(bx - 1, by, 4, 1);
        g.fillStyle = hiCol;
        g.fillRect(bx + 3, by, isFlam ? 2 : 1, 1); // head/beak
        if (isFlam) {
          g.fillStyle = tipCol;
          g.fillRect(bx - 3, by, 2, 1); // trailing pink legs
        }

        // 4-frame wing animation
        g.fillStyle = bodyCol;
        if (frame === 0) {
          // Wings high up
          g.fillRect(bx, by - 2, 2, 2);
          g.fillStyle = tipCol;
          g.fillRect(bx - 1, by - 3, 2, 1);
        } else if (frame === 1) {
          // Mid-up
          g.fillRect(bx, by - 1, 2, 1);
          g.fillStyle = tipCol;
          g.fillRect(bx - 1, by - 2, 2, 1);
        } else if (frame === 2) {
          // Level glide
          g.fillStyle = hiCol;
          g.fillRect(bx - 1, by - 1, 3, 1);
        } else {
          // Downstroke
          g.fillRect(bx, by + 1, 2, 1);
          g.fillStyle = tipCol;
          g.fillRect(bx - 1, by + 2, 2, 1);
        }
      }
    }

    // Seagulls soaring closer to the bridge (flying left)
    for (i = 0; i < S.gulls.length; i++) {
      var gl = S.gulls[i];
      var gx = Math.round(gl.x);
      var gy = Math.round(gl.y + Math.sin(t * 2.8 + gl.ph) * 2.2);
      var gf = Math.floor(t * 6.5 + gl.ph * 2) & 3;
      g.fillStyle = "#fff6ef";
      g.fillRect(gx, gy, 3, 1);
      g.fillStyle = "#d9c8d8";
      if (gf === 0) {
        g.fillRect(gx - 2, gy - 2, 2, 1);
        g.fillRect(gx + 3, gy - 2, 2, 1);
        g.fillStyle = "#fff6ef";
        g.fillRect(gx - 1, gy - 1, 1, 1);
        g.fillRect(gx + 3, gy - 1, 1, 1);
      } else if (gf === 1) {
        g.fillRect(gx - 2, gy - 1, 2, 1);
        g.fillRect(gx + 3, gy - 1, 2, 1);
      } else if (gf === 2) {
        g.fillRect(gx - 2, gy, 2, 1);
        g.fillRect(gx + 3, gy, 2, 1);
      } else {
        g.fillRect(gx - 2, gy + 1, 2, 1);
        g.fillRect(gx + 3, gy + 1, 2, 1);
      }
    }

    // Distant Vice City helicopter (spinning rotor + blinking red nav strobe)
    if (S.heli) {
      var hx = Math.round(S.heli.x);
      var hy = Math.round(S.heli.y + Math.sin(t * 2.0) * 0.8);
      // Tail boom & fin
      g.fillStyle = "#3a324f";
      g.fillRect(hx + 7, hy + 1, 8, 1);
      g.fillRect(hx + 14, hy - 1, 1, 3);
      // Fuselage (dark Vice teal-slate + warm sunlit top)
      g.fillStyle = "#2b384e";
      g.fillRect(hx, hy, 8, 3);
      g.fillStyle = "#ffbd84";
      g.fillRect(hx + 1, hy, 5, 1);
      // Cockpit glass glint
      g.fillStyle = "#8cebf0";
      g.fillRect(hx, hy + 1, 2, 1);
      // Landing skids
      g.fillStyle = "#2b2538";
      g.fillRect(hx + 1, hy + 4, 6, 1);
      g.fillRect(hx + 2, hy + 3, 1, 1);
      g.fillRect(hx + 5, hy + 3, 1, 1);
      // Spinning main rotor (oscillating blade width)
      var rSpan = (Math.floor(t * 24) & 1) ? 10 : 5;
      g.fillStyle = "#1e1a29";
      g.fillRect(hx + 4, hy - 2, 1, 2);
      g.fillStyle = "rgba(255,235,210,0.68)";
      g.fillRect(hx + 4 - rSpan, hy - 2, rSpan * 2 + 1, 1);
      // Tail rotor blur
      if ((Math.floor(t * 20) & 1) === 0) {
        g.fillStyle = "rgba(255,230,210,0.6)";
        g.fillRect(hx + 15, hy - 1, 1, 3);
      }
      // Blinking red nav light
      if (Math.floor(t * 3.2) % 3 === 0) {
        g.fillStyle = "#ff2945";
        g.fillRect(hx + 14, hy - 2, 1, 1);
        g.fillRect(hx + 3, hy + 3, 1, 1);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.7;
        g.drawImage(S.glowRed, hx + 8, hy - 8, 12, 12);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
    }
  }

  /* Distant white cruise ship gliding on the sunset horizon */
  function drawCruiseShip(g, t) {
    if (!S.cruiseShip) return;
    var L = S.L;
    var sx = Math.round(S.cruiseShip.x);
    var sy = L.HZ + 3;
    // Subtle wake behind stern (moving right)
    g.fillStyle = "rgba(235,250,255,0.45)";
    g.fillRect(sx - 18, sy + 2, 18, 1);
    g.fillStyle = "rgba(180,242,240,0.28)";
    g.fillRect(sx - 28, sy + 3, 24, 1);
    // White hull + navy/teal waterline stripe
    g.fillStyle = "#1e5273";
    g.fillRect(sx + 1, sy + 2, 34, 1);
    g.fillStyle = "#f2eef0";
    g.fillRect(sx, sy + 1, 36, 1);
    g.fillRect(sx + 1, sy, 36, 1);
    // Multi-tier sunlit passenger decks
    g.fillStyle = "#fff7ee";
    g.fillRect(sx + 4, sy - 2, 26, 2);
    g.fillStyle = "#e6dce6";
    g.fillRect(sx + 7, sy - 4, 19, 2);
    g.fillStyle = "#ffcf96";
    g.fillRect(sx + 7, sy - 4, 19, 1);
    // Funnel with coral Vice stripe
    g.fillStyle = "#ff688c";
    g.fillRect(sx + 11, sy - 7, 4, 3);
    g.fillStyle = "#2b4263";
    g.fillRect(sx + 11, sy - 7, 4, 1);
    // Warm lit cabin windows along decks
    g.fillStyle = "#ffe38c";
    for (var wx = sx + 5; wx <= sx + 28; wx += 3) {
      g.fillRect(wx, sy - 1, 2, 1);
      if (wx >= sx + 8 && wx <= sx + 23) g.fillRect(wx, sy - 3, 1, 1);
    }
    // Faint shimmering water reflection under ship
    g.fillStyle = "rgba(255,226,166,0.22)";
    var wob = Math.round(Math.sin(t * 2.5) * 1);
    g.fillRect(sx + 3 + wob, sy + 4, 28, 1);
    g.fillRect(sx + 7 - wob, sy + 6, 18, 1);
  }

  /* Mid-distance Florida Keys palm islets with animated swaying palms */
  function drawKeyIslands(g, t, world) {
    var L = S.L, BW = L.BW, isl = S.islands;
    var W = isl.W;
    var off = ((Math.floor(world * 0.065) % W) + W) % W;
    var baseY = L.islandY;

    for (var rep = -1; rep <= Math.ceil(BW / W) + 1; rep++) {
      var ox = rep * W - off;
      for (var i = 0; i < isl.list.length; i++) {
        var item = isl.list[i];
        var ix = ox + item.x;
        if (ix + item.w < -20 || ix > BW + 20) continue;

        // Turquoise shallow water shoal glow around islet
        g.fillStyle = "rgba(78,224,212,0.34)";
        g.fillRect(ix - 5, baseY + 1, item.w + 10, 2);
        // Golden sand beach
        g.fillStyle = "#f2c679";
        g.fillRect(ix, baseY, item.w, 2);
        g.fillStyle = "#ffe3a3";
        g.fillRect(ix + 2, baseY, Math.max(2, item.w - 4), 1);
        // Lush tropical scrub mound
        for (var dx = 2; dx < item.w - 2; dx++) {
          var u = (dx - 2) / Math.max(1, item.w - 5);
          var mh = Math.max(1, Math.round(Math.sin(u * Math.PI) * item.h));
          g.fillStyle = "#215a4d";
          g.fillRect(ix + dx, baseY - mh, 1, mh);
          g.fillStyle = "#4f8c5c";
          g.fillRect(ix + dx, baseY - mh, 1, 1);
        }
        // Optional tiny pastel beach cabana
        if (item.hasCabana) {
          var cx = ox + item.cabanaX;
          g.fillStyle = item.cabanaCol;
          g.fillRect(cx, baseY - 4, 5, 3);
          g.fillStyle = "#ffe49e";
          g.fillRect(cx - 1, baseY - 5, 7, 1);
          g.fillStyle = "#fff1b8";
          g.fillRect(cx + 2, baseY - 3, 1, 1);
        }
        // Animated swaying coconut palms on the islet
        for (var p = 0; p < item.palms.length; p++) {
          var pm = item.palms[p];
          var sway = Math.sin(t * 1.85 + pm.ph) * 1.65;
          drawSwayingPalm(
            g, ox + pm.x, baseY - 1, pm.h, pm.lean, sway, pm.len,
            "#2a3a3e", "#1b4a42", "#7da656"
          );
        }
      }
    }
  }

  /* Animated bay watercraft (speedboats with V-wakes, sailboat, jet-ski) */
  function drawWatercraft(g, t) {
    for (var i = 0; i < S.boats.length; i++) {
      var b = S.boats[i];
      var bx = Math.round(b.x);
      var bob = Math.round(Math.sin(t * 2.8 + b.ph) * 0.8);
      var by = Math.round(b.y) + bob;

      if (b.kind === "sail") {
        // Gentle bobbing sailboat + crisp sunset sail + reflection
        g.fillStyle = "#f7f3eb";
        g.fillRect(bx, by, 10, 2);
        g.fillStyle = "#226b7a";
        g.fillRect(bx + 1, by + 2, 8, 1);
        // Mast
        g.fillStyle = "#52425c";
        g.fillRect(bx + 5, by - 11, 1, 11);
        // Main sail (cream-gold) & jib (coral)
        for (var r = 0; r < 9; r++) {
          var sw = Math.max(1, Math.round(r * 0.52));
          g.fillStyle = r < 3 ? "#fff4cf" : "#ffe6c4";
          g.fillRect(bx + 5 - sw, by - 10 + r, sw, 1);
          if (r >= 2) {
            var jw = Math.max(1, Math.round((r - 1) * 0.38));
            g.fillStyle = "#ff948a";
            g.fillRect(bx + 6, by - 9 + r, jw, 1);
          }
        }
        // Water reflection
        g.fillStyle = "rgba(255,230,190,0.28)";
        g.fillRect(bx + 2 + Math.round(Math.sin(t * 3 + b.ph)), by + 4, 6, 1);
        g.fillRect(bx + 3, by + 6, 4, 1);
      } else if (b.kind === "speed") {
        var dir = b.vx >= 0 ? 1 : -1;
        // Animated white V-shaped foam wake trailing behind speedboat
        for (var w = 1; w <= 26; w++) {
          var wx = bx + (dir > 0 ? -w : 12 + w);
          var spread = Math.floor(w * 0.24) + (Math.sin(t * 14 + w * 0.6) > 0.3 ? 1 : 0);
          var alpha = (1 - w / 28) * 0.72;
          g.fillStyle = "rgba(235,252,255," + alpha.toFixed(2) + ")";
          g.fillRect(wx, by + 1 - Math.floor(spread * 0.45), 1, 1);
          g.fillRect(wx, by + 2 + Math.floor(spread * 0.55), 1, 1);
          if (w < 12) {
            g.fillStyle = "rgba(150,238,232," + (alpha * 0.65).toFixed(2) + ")";
            g.fillRect(wx, by + 2, 1, 1);
          }
        }
        // Sleek white speedboat hull + accent stripe + windshield
        g.fillStyle = "#f7f5f2";
        g.fillRect(bx, by, 13, 2);
        g.fillStyle = b.col;
        g.fillRect(bx + 1, by + 1, 11, 1);
        g.fillStyle = "#22344a";
        g.fillRect(dir > 0 ? bx + 7 : bx + 3, by - 1, 3, 1);
        // White bow spray
        if ((Math.floor(t * 12 + b.ph * 5) & 1) === 0) {
          g.fillStyle = "#ffffff";
          g.fillRect(dir > 0 ? bx + 13 : bx - 1, by, 1, 1);
        }
      } else {
        // Zippy jet-ski with animated white spray rooster-tail
        g.fillStyle = "#ff5c93";
        g.fillRect(bx, by, 7, 2);
        g.fillStyle = "#fff4e8";
        g.fillRect(bx + 1, by, 4, 1);
        // Rider silhouette
        g.fillStyle = "#241830";
        g.fillRect(bx + 3, by - 2, 2, 2);
        // Animated white spray plume behind (moving left)
        for (var sp = 1; sp <= 14; sp++) {
          var sa = (1 - sp / 15) * 0.8;
          g.fillStyle = "rgba(242,252,255," + sa.toFixed(2) + ")";
          var sy = by + 1 - (sp < 4 ? 1 : 0) + (Math.sin(t * 18 + sp) > 0.35 ? 1 : 0);
          g.fillRect(bx + 6 + sp, sy, 1, 1);
        }
      }
    }
  }

  /* Shimmering turquoise ocean sun-path & scrolling wave highlights */
  function drawOceanWaves(g, t, world, yStart, yEnd, nearScale) {
    var L = S.L, BW = L.BW, HZ = L.HZ, BH = L.BH;
    var SX = L.SUN_X, R = L.SUN_R;
    var y;

    // 1. Wide animated golden-coral sun reflection path dancing across waves
    for (y = yStart; y < yEnd; y += 2) {
      var d = clamp((y - HZ) / Math.max(1, BH - HZ), 0, 1);
      var pathW = R * (0.72 + d * 1.15);
      var segs = 4;
      for (var sg = 0; sg < segs; sg++) {
        var phase = t * (2.2 + d * 1.5) + y * 0.85 + sg * 1.9;
        var sw = Math.round(pathW * (0.14 + 0.14 * Math.sin(phase)));
        if (sw <= 0) continue;
        var sx = Math.round(
          SX - pathW + (sg + 0.5) * (2 * pathW / segs) - sw / 2 +
          Math.sin(t * 1.6 + y * 0.55 + sg) * (3 + d * 4)
        );
        if (d < 0.20) g.fillStyle = "rgba(255,243,172,0.72)";
        else if (d < 0.50) g.fillStyle = "rgba(255,204,112,0.52)";
        else g.fillStyle = "rgba(255,148,128,0.38)";
        g.fillRect(sx, y, sw, 1);
      }
    }

    // 2. Crisp scrolling horizontal wave crests
    var stepY = nearScale ? 3 : 4;
    for (y = yStart + 1; y < yEnd; y += stepY) {
      var depth = clamp((y - HZ) / Math.max(1, BH - HZ), 0, 1);
      var speed = (0.04 + depth * depth * (nearScale ? 0.58 : 0.22));
      var span = Math.round(28 + depth * 36);
      var off = Math.floor((world * speed + y * 19 + t * (8 + depth * 14)) % span);
      var wLen = Math.round(4 + depth * 9);
      for (var wx = -off; wx < BW; wx += span) {
        var nearSun = Math.abs(wx - SX) < R * (1.2 + depth);
        g.fillStyle = nearSun
          ? "rgba(255,224,158,0.44)"
          : (nearScale ? "rgba(118,236,230,0.34)" : "rgba(92,226,222,0.28)");
        g.fillRect(wx, y, wLen, 1);
      }
    }
  }

  /* Overseas Highway concrete piers, semicircular arches & water reflections under deck */
  function drawBridgeUnderstructure(g, t, world) {
    var L = S.L, BW = L.BW, BH = L.BH;
    var deckBot = L.deckBot;
    var PIER_SPAN = 112;
    var PIER_W = 12;

    // Cool turquoise bridge shadow on the ocean right below deck
    g.fillStyle = "rgba(10,48,68,0.42)";
    g.fillRect(0, deckBot, BW, 5);

    var p0 = Math.floor((world - PIER_SPAN) / PIER_SPAN);
    var p1 = Math.floor((world + BW + PIER_SPAN) / PIER_SPAN);

    // Concrete piers & graceful concrete arches dipping into the turquoise bay
    for (var p = p0; p <= p1; p++) {
      var px = Math.round(p * PIER_SPAN - world);
      var nextPx = px + PIER_SPAN;

      // Arched concrete haunch curving smoothly between piers
      var spanStart = px + PIER_W;
      var spanEnd = nextPx;
      var midX = (spanStart + spanEnd) * 0.5;
      var halfSpan = (spanEnd - spanStart) * 0.5;
      var archDrop = Math.min(13, Math.max(6, Math.round((BH - deckBot) * 0.42)));
      var xs = Math.max(0, Math.floor(spanStart));
      var xe = Math.min(BW - 1, Math.ceil(spanEnd));
      for (var x = xs; x <= xe; x++) {
        var u = (x - midX) / Math.max(1, halfSpan);
        // Flat elliptical bridge arch profile
        var archH = Math.round(archDrop * Math.pow(Math.abs(u), 2.35));
        if (archH > 0) {
          g.fillStyle = "#8a7d8a";
          g.fillRect(x, deckBot, 1, archH);
          g.fillStyle = "#5e566d";
          g.fillRect(x, deckBot + archH - 1, 1, 1);
        }
      }

      // Solid concrete pier column dipping into the ocean
      if (px + PIER_W >= -4 && px <= BW + 4) {
        var waterLine = BH - 5;
        var pierH = Math.max(6, waterLine - deckBot);
        // Main concrete body
        g.fillStyle = "#b5a19c";
        g.fillRect(px, deckBot, PIER_W, pierH);
        // Shaded left face
        g.fillStyle = "#6c657d";
        g.fillRect(px, deckBot, 3, pierH);
        // Sunlit warm right face (facing setting sun)
        g.fillStyle = "#f2cfa8";
        g.fillRect(px + PIER_W - 2, deckBot, 2, pierH);
        // Concrete cap collar right under deck
        g.fillStyle = "#d9bca4";
        g.fillRect(px - 2, deckBot, PIER_W + 4, 3);
        g.fillStyle = "#595269";
        g.fillRect(px - 2, deckBot + 3, PIER_W + 4, 1);

        // White sea-foam surf collar at waterline
        var foamShift = Math.round(Math.sin(t * 3.5 + p) * 1);
        g.fillStyle = "rgba(232,252,255,0.75)";
        g.fillRect(px - 2 + foamShift, waterLine, PIER_W + 4, 1);
        g.fillStyle = "rgba(130,234,230,0.45)";
        g.fillRect(px - 4 - foamShift, waterLine + 1, PIER_W + 8, 1);

        // Shimmering vertical pier reflection in turquoise ocean
        for (var ry = waterLine + 2; ry < BH; ry++) {
          var rw = Math.round(Math.sin(t * 4.5 + ry * 1.4 + p) * 1.5);
          g.fillStyle = "rgba(105,94,118,0.45)";
          g.fillRect(px + 1 + rw, ry, PIER_W - 2, 1);
        }
      }
    }
  }

  /* Overhead green interstate highway sign gantries + roadside causeway palms */
  function drawGantriesAndCausewayPalms(g, t, world) {
    var L = S.L, BW = L.BW, rt = L.roadTop;

    // 1. Occasional tall swaying Florida palms on causeway side planters (just behind far parapet)
    var PALM_SPAN = 420;
    var p0 = Math.floor((world - 60) / PALM_SPAN);
    var p1 = Math.floor((world + BW + 60) / PALM_SPAN);
    for (var pi = p0; pi <= p1; pi++) {
      var px = Math.round(pi * PALM_SPAN + 210 - world);
      if (px < -35 || px > BW + 35) continue;
      // Avoid overlapping directly with a gantry
      if (Math.abs(((pi * PALM_SPAN + 210) % GANTRY_SPAN + GANTRY_SPAN) % GANTRY_SPAN - 360) < 90) continue;
      var sw1 = Math.sin(t * 2.1 + pi * 1.7) * 2.2;
      var sw2 = Math.sin(t * 1.85 + pi * 2.3 + 1.1) * 1.8;
      // Little causeway planter island
      g.fillStyle = "#b89f92";
      g.fillRect(px - 10, rt - 6, 22, 2);
      g.fillStyle = "#2b6b52";
      g.fillRect(px - 8, rt - 8, 18, 2);
      drawSwayingPalm(g, px - 3, rt - 7, 28, -0.22, sw1, 10, "#4a3b42", "#1e4d40", "#d49a68");
      drawSwayingPalm(g, px + 6, rt - 7, 22, 0.28, sw2, 8, "#4a3b42", "#265c4a", "#e8aa70");
    }

    // 2. Green Interstate Overhead Highway Sign Gantries ("VICE CITY", "LEONIDA KEYS", "OCEAN BEACH")
    var g0 = Math.floor((world - 120) / GANTRY_SPAN);
    var g1 = Math.floor((world + BW + 120) / GANTRY_SPAN);
    for (var gi = g0; gi <= g1; gi++) {
      var gx = Math.round(gi * GANTRY_SPAN + 360 - world);
      if (gx < -100 || gx > BW + 100) continue;

      var label = GANTRY_LABELS[((gi % GANTRY_LABELS.length) + GANTRY_LABELS.length) % GANTRY_LABELS.length];
      var signW = label.length * 4 + 10;
      var signH = 15;
      var mastX = gx;
      var armTop = rt - 54;
      var signX = mastX - Math.round(signW * 0.35);
      var signY = armTop - 2;

      // Steel lattice cantilever mast rising from far causeway parapet
      g.fillStyle = "#6c7285";
      g.fillRect(mastX, armTop, 3, rt - armTop - 4);
      g.fillStyle = "#f2cfa8";
      g.fillRect(mastX + 2, armTop, 1, rt - armTop - 4);
      // Horizontal truss beam
      g.fillStyle = "#7a8094";
      g.fillRect(signX - 4, armTop + 2, signW + 10, 1);
      g.fillRect(signX - 4, armTop + 5, signW + 10, 1);
      g.fillStyle = "#4d5266";
      for (var tx = signX - 2; tx < signX + signW + 4; tx += 5) {
        g.fillRect(tx, armTop + 3, 1, 2);
      }

      // Iconic Florida green interstate sign panel with crisp white border
      g.fillStyle = "#0a3d2c";
      g.fillRect(signX - 1, signY - 1, signW + 2, signH + 2);
      g.fillStyle = "#116b4c";
      g.fillRect(signX, signY, signW, signH);
      g.fillStyle = "#1d8560";
      g.fillRect(signX + 1, signY + 1, signW - 2, 2);
      // Crisp white interstate border
      g.fillStyle = "#f2f7f2";
      g.fillRect(signX + 1, signY + 1, signW - 2, 1);
      g.fillRect(signX + 1, signY + signH - 2, signW - 2, 1);
      g.fillRect(signX + 1, signY + 1, 1, signH - 2);
      g.fillRect(signX + signW - 2, signY + 1, 1, signH - 2);

      // Pixel lettering on green sign
      drawMiniText(g, label, signX + 5, signY + 4, "#f7faf7");

      // Tiny downward exit arrow below text
      var arX = signX + Math.round(signW * 0.5);
      var arY = signY + 11;
      g.fillStyle = "#ffe68c";
      g.fillRect(arX - 2, arY, 5, 1);
      g.fillRect(arX - 1, arY + 1, 3, 1);
    }
  }

  /* Tall curved highway streetlights casting warm golden cones */
  function drawStreetlights(g, world) {
    var L = S.L, BW = L.BW, rt = L.roadTop;
    var l0 = Math.floor((world - 40) / LAMP_SPAN) - 1;
    var l1 = Math.floor((world + BW + 40) / LAMP_SPAN) + 1;
    var poleTop = rt - 48;

    for (var li = l0; li <= l1; li++) {
      var lx = Math.round(li * LAMP_SPAN + 90 - world);
      if (lx < -45 || lx > BW + 45) continue;

      // Translucent warm golden downward light cone onto the highway
      var headX = lx + 8;
      var headY = poleTop + 1;
      var coneH = L.roadBot - headY;
      var grad = g.createLinearGradient(0, headY, 0, L.roadBot);
      grad.addColorStop(0, "rgba(255,222,135,0.22)");
      grad.addColorStop(0.55, "rgba(255,196,105,0.08)");
      grad.addColorStop(1, "rgba(255,175,90,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(headX - 2, headY + 1);
      g.lineTo(headX + 4, headY + 1);
      g.lineTo(headX + 26, headY + coneH);
      g.lineTo(headX - 24, headY + coneH);
      g.closePath();
      g.fill();

      // Curved silver-grey lamp pole + sunlit warm rim
      g.fillStyle = "#5f6278";
      g.fillRect(lx, poleTop + 3, 2, rt - poleTop - 5);
      g.fillStyle = "#f2c896";
      g.fillRect(lx + 1, poleTop + 3, 1, rt - poleTop - 5);
      // Curved cobra-head arm arching over roadway
      g.fillStyle = "#6c7088";
      g.fillRect(lx + 1, poleTop + 2, 2, 1);
      g.fillRect(lx + 2, poleTop + 1, 3, 1);
      g.fillRect(lx + 4, poleTop, 6, 1);
      g.fillStyle = "#ffdfa6";
      g.fillRect(lx + 5, poleTop, 4, 1);
      // Glowing warm amber lamp bulb
      g.fillStyle = "#fff8d6";
      g.fillRect(lx + 7, poleTop + 1, 3, 1);

      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.72;
      g.drawImage(S.glowGold, headX - 11, headY - 11, 24, 24);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  }

  /* Detailed multi-lane traffic car renderer (facing left for oncoming, right for overtaken) */
  function drawTrafficCar(g, car, gy, dir, t) {
    var x = Math.round(car.x);
    var st = car.style;
    var w = st.kind === "truck" ? 72 : 66;

    // Ground shadow
    g.fillStyle = "rgba(18,12,28,0.42)";
    g.fillRect(x + 2, gy, w - 4, 2);

    // Body silhouette by vehicle type
    for (var c = 0; c < w; c++) {
      var u = dir < 0 ? c : (w - 1 - c); // u = 0 is front nose, u = w-1 is rear tail
      var top;
      if (st.kind === "conv") {
        // Low sleek Vice convertible (open roof + raked windshield)
        top = u < 14 ? -11 : u < 21 ? -11 - Math.round((u - 14) * 1.1) : u < 24 ? -18 : u < 48 ? -12 : -13;
      } else if (st.kind === "truck") {
        // Keys pickup truck (hood -> tall cab -> open flat bed)
        top = u < 16 ? -13 : u < 22 ? -13 - Math.round((u - 16) * 1.4) : u < 41 ? -21 : -13;
      } else {
        // Sports coupe / VCPD cruiser sedan
        top = u < 14 ? -11 : u < 24 ? -11 - Math.round((u - 14) * 0.9) : u < 47 ? -20 : u < 56 ? -20 + Math.round((u - 47) * 0.85) : -12;
      }
      var col = st.col;
      if (st.kind === "police" && u >= 20 && u <= 46 && -14 < -4) {
        col = "#eef3fa"; // classic white police doors
      }
      g.fillStyle = col;
      g.fillRect(x + c, gy + top, 1, -3 - top);
      // Sunset rim highlight on top edge
      g.fillStyle = st.hi;
      g.fillRect(x + c, gy + top, 1, 1);
      // Lower body shade
      g.fillStyle = st.sh;
      g.fillRect(x + c, gy - 6, 1, 3);
    }

    // Vehicle-specific details
    if (st.kind === "conv") {
      // Cream seats + driver silhouette in open convertible
      var drvX = dir < 0 ? x + 28 : x + w - 34;
      g.fillStyle = "#f2dfd0";
      g.fillRect(drvX - 4, gy - 14, 16, 3);
      g.fillStyle = "#2b1c36";
      g.fillRect(drvX, gy - 17, 4, 4);
    } else if (st.kind === "truck") {
      // Dark tinted cab window + colorful surfboard sticking out the pickup bed!
      var cabX = dir < 0 ? x + 21 : x + w - 39;
      g.fillStyle = "#242c40";
      g.fillRect(cabX, gy - 19, 17, 6);
      // Surfboard angled in truck bed
      var bedX = dir < 0 ? x + 44 : x + 6;
      g.fillStyle = "#ffd066";
      g.fillRect(bedX, gy - 15, 18, 2);
      g.fillStyle = "#ff5c93";
      g.fillRect(bedX + 4, gy - 15, 10, 1);
    } else {
      // Coupe / Police windows
      var winX = dir < 0 ? x + 22 : x + w - 46;
      g.fillStyle = "#23253a";
      g.fillRect(winX, gy - 18, 24, 5);
      g.fillStyle = "#525878";
      g.fillRect(winX + 2, gy - 18, 6, 1);
      if (st.kind === "police") {
        // Green/gold Vice stripe along door
        g.fillStyle = "#28c28c";
        g.fillRect(x + 6, gy - 9, w - 12, 1);
        // Alternating flashing RED & BLUE roof strobes!
        var strobeX = x + Math.round(w * 0.5) - 3;
        var phase = Math.floor(t * 10) & 1;
        g.fillStyle = "#222633";
        g.fillRect(strobeX - 1, gy - 22, 8, 2);
        g.fillStyle = phase === 0 ? "#ff243c" : "#661422";
        g.fillRect(strobeX, gy - 23, 3, 2);
        g.fillStyle = phase === 1 ? "#2b9cff" : "#12325c";
        g.fillRect(strobeX + 3, gy - 23, 3, 2);

        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.85;
        if (phase === 0) g.drawImage(S.glowRed, strobeX - 10, gy - 33, 22, 22);
        else g.drawImage(S.glowBlue, strobeX - 7, gy - 33, 22, 22);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
    }

    // Wheels
    var wx1 = x + 13, wx2 = x + w - 14;
    disk(g, wx1, gy - 5, 5, "#101117");
    disk(g, wx1, gy - 5, 2, "#8e95a8");
    disk(g, wx2, gy - 5, 5, "#101117");
    disk(g, wx2, gy - 5, 2, "#8e95a8");

    // Headlights & taillights
    if (dir < 0) {
      g.fillStyle = "#fff8df";
      g.fillRect(x, gy - 10, 3, 2);
      g.fillStyle = "#ff2b4a";
      g.fillRect(x + w - 2, gy - 11, 2, 2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.65;
      g.drawImage(S.glowWhite, x - 12, gy - 18, 22, 18);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    } else {
      g.fillStyle = "#fff8df";
      g.fillRect(x + w - 3, gy - 10, 3, 2);
      g.fillStyle = "#ff2b4a";
      g.fillRect(x, gy - 11, 3, 2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6;
      g.drawImage(S.glowRed, x - 8, gy - 19, 18, 18);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  }

  /* Spinning 5-twin-spoke RS alloy rims + bright red brake calipers */
  function drawAudiWheel(g, cx, cy, rot, isFront) {
    // Deep tire & sidewall
    disk(g, cx, cy, WHEEL_R, "#0c0d11");
    disk(g, cx, cy, WHEEL_R - 1, "#181a24");
    // Alloy rim barrel + ventilated brake rotor
    disk(g, cx, cy, WHEEL_R - 2, "#242836");
    disk(g, cx, cy, WHEEL_R - 3, "#494f60");
    disk(g, cx, cy, WHEEL_R - 4, "#363b4a");

    // Prominent bright red RS brake caliper
    var calX = isFront ? cx - 5 : cx + 3;
    g.fillStyle = "#e61932";
    g.fillRect(calX, cy - 3, 3, 5);
    g.fillStyle = "#ff7888";
    g.fillRect(calX, cy - 2, 1, 3);

    // Subtle high-speed rim spin blur ring
    if (S.kmh > 140) {
      g.fillStyle = "rgba(180,190,210,0.22)";
      for (var m = 0; m < 10; m++) {
        var ma = rot + m * Math.PI / 5 + 0.16;
        g.fillRect(Math.round(cx + Math.cos(ma) * 5), Math.round(cy + Math.sin(ma) * 5), 1, 1);
      }
    }

    // Crisp spinning 5-twin-spoke alloy rim
    for (var i = 0; i < 5; i++) {
      var baseA = rot + i * (Math.PI * 2 / 5);
      for (var tw = -1; tw <= 1; tw += 2) {
        var a = baseA + tw * 0.13;
        g.fillStyle = tw < 0 ? "#c9d0e0" : "#8e96ab";
        for (var r = 2; r <= 6; r++) {
          g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
        }
      }
    }

    // Central hub cap
    g.fillStyle = "#222530";
    g.fillRect(cx - 1, cy - 1, 3, 3);
    g.fillStyle = "#e8edf7";
    g.fillRect(cx, cy, 1, 1);

    // Subtle warm sunset highlight on top of tire
    g.fillStyle = "#4c3e4f";
    g.fillRect(cx - 3, cy - WHEEL_R, 7, 1);
  }

  /* Matte-black tuned Audi + couple animations + dynamic streetlight highlight sweep */
  function drawAudi(g, x, gy, t, world) {
    var car = S.car;
    // Subtle suspension bounce + compression dip on bridge expansion joints
    var microBob = Math.sin(t * 14) > 0.72 ? -1 : 0;
    var jointDip = S.jointBump > 0 ? Math.round(Math.sin(S.jointBump * Math.PI * 1.4) * 1.6) : 0;
    var bob = microBob + jointDip;

    // Ground contact shadow (no neon synthwave underglow — authentic realistic GTA VI asphalt shadow!)
    g.fillStyle = "rgba(14,10,22,0.58)";
    g.fillRect(x + 2, gy, CAR_W - 2, 2);
    g.fillStyle = "rgba(14,10,22,0.28)";
    g.fillRect(x + 7, gy + 2, CAR_W - 14, 1);

    // Subtle red tail-light reflection on road behind car
    var tailGlowLen = Math.round(18 + S.boostAmt * 32);
    var tgr = g.createLinearGradient(x - tailGlowLen, 0, x, 0);
    tgr.addColorStop(0, "rgba(255,36,68,0)");
    tgr.addColorStop(1, "rgba(255,36,68,0.42)");
    g.fillStyle = tgr;
    g.fillRect(x - tailGlowLen, gy - 1, tailGlowLen, 2);

    // Forward white-blue LED headlight beam on road ahead
    var headLen = Math.round(48 + S.boostAmt * 28);
    var hgr = g.createLinearGradient(x + CAR_W, 0, x + CAR_W + headLen, 0);
    hgr.addColorStop(0, "rgba(225,246,255,0.44)");
    hgr.addColorStop(0.55, "rgba(200,235,255,0.14)");
    hgr.addColorStop(1, "rgba(200,235,255,0)");
    g.fillStyle = hgr;
    g.beginPath();
    g.moveTo(x + CAR_W - 2, gy - 16 + bob);
    g.lineTo(x + CAR_W + headLen, gy - 20 + bob);
    g.lineTo(x + CAR_W + headLen, gy + 1);
    g.lineTo(x + CAR_W - 2, gy - 6 + bob);
    g.closePath();
    g.fill();

    // Car body sprite
    g.drawImage(car.canvas, x - car.ox, gy - car.oy + bob);

    // Subtle breeze motion on Misha's fluffy brown wolf-cut hair tufts
    var mWave = Math.sin(t * 9.5) > 0.2 ? 1 : 0;
    g.fillStyle = "#a66c40";
    g.fillRect(x + 64 - mWave, gy + bob - 36, 2, 1);
    g.fillStyle = "#754426";
    g.fillRect(x + 63, gy + bob - 35 + mWave, 1, 1);

    // Dynamic warm golden highlight sweep as each highway streetlight passes overhead!
    var lCenter = Math.round((world + x + CAR_W * 0.5 - 90) / LAMP_SPAN);
    for (var li = lCenter - 1; li <= lCenter + 1; li++) {
      var lx = li * LAMP_SPAN + 90 - world + 8; // lamp head screen X
      var rel = lx - x;
      if (rel < -22 || rel > CAR_W + 22) continue;
      var strength = clamp(1 - Math.abs(rel - CAR_W * 0.5) / (CAR_W * 0.68), 0, 1);
      if (strength <= 0.05) continue;

      var sx0 = Math.max(2, Math.floor(rel - 16));
      var sx1 = Math.min(CAR_W - 3, Math.ceil(rel + 16));
      for (var sx = sx0; sx <= sx1; sx++) {
        var fall = 1 - Math.abs(sx - rel) / 16;
        var a = fall * strength;
        if (a < 0.08) continue;
        var topY = car.tops[sx];
        // Bright warm specular rim along roof, pillars & hood
        g.fillStyle = "rgba(255,244,196," + (a * 0.92).toFixed(2) + ")";
        g.fillRect(x + sx, gy + bob + topY, 1, 1);
        if (topY + 1 < car.bots[sx]) {
          g.fillStyle = "rgba(255,212,130," + (a * 0.62).toFixed(2) + ")";
          g.fillRect(x + sx, gy + bob + topY + 1, 1, 1);
        }
        // Moving satin specular glint along the Audi tornado shoulder crease
        if (sx >= 6 && sx <= 115 && BELT + 1 < car.bots[sx]) {
          g.fillStyle = "rgba(255,222,155," + (a * 0.45).toFixed(2) + ")";
          g.fillRect(x + sx, gy + bob + BELT + 1, 1, 1);
        }
        // Subtle angled glass sheen sweeping across windshield/rear glass (skip faces)
        if ((sx >= 33 && sx <= 44) || (sx >= 79 && sx <= 88)) {
          var wy = topY + 3 + Math.floor((1 - fall) * 4);
          if (wy < BELT - 1) {
            g.fillStyle = "rgba(255,238,195," + (a * 0.48).toFixed(2) + ")";
            g.fillRect(x + sx, gy + bob + wy, 1, 2);
          }
        }
      }
    }

    // ДАША: long black hair streaming out of the open passenger window in animated strands
    var hairLen = Math.round(11 + S.boostAmt * 9);
    for (var sIdx = 0; sIdx < 5; sIdx++) {
      var len = hairLen + (sIdx % 3) * 2;
      for (var i = 0; i < len; i++) {
        var hx = x + 48 - i;
        var amp = Math.min(2.2, i * 0.18);
        var hy = gy + bob - 32 + sIdx + Math.round(Math.sin(t * (14 + S.boostAmt * 7) - i * 0.55 + sIdx * 1.15) * amp) + Math.floor(i / 10);
        g.fillStyle = (sIdx === 1 && i % 4 === 0) ? "#3b344d" : "#0d0b12";
        g.fillRect(hx, hy, 1, 1);
      }
    }

    // ДАША: slender arm & cute beige round hand reaching out the open window waving in the breeze!
    var wave = Math.sin(t * 3.4) * 2.6;
    var waveTip = Math.sin(t * 3.4 - 0.7) * 3.2;
    var armBaseX = x + 51;
    var armBaseY = gy + bob + BELT - 1;
    // Draw slender arm arching cleanly out over the open passenger window sill
    for (var a = 0; a <= 8; a++) {
      var af = a / 8;
      var ax = Math.round(armBaseX - a * 1.1);
      var ay = Math.round(armBaseY + Math.sin(af * Math.PI) * 1.6 + wave * af * 0.85);
      // Warm beige skin arm with subtle underside shadow
      g.fillStyle = "#f5caa4";
      g.fillRect(ax, ay, 2, 1);
      g.fillStyle = "#d99f7a";
      g.fillRect(ax, ay + 1, 2, 1);
    }
    // Cute beige round hand gently surfing/waving in the warm tropical breeze
    var handX = Math.round(armBaseX - 10);
    var handY = Math.round(armBaseY + 1 + waveTip);
    g.fillStyle = "#d99f7a";
    g.fillRect(handX - 1, handY, 4, 3);
    g.fillStyle = "#f6cca8";
    g.fillRect(handX - 1, handY - 1, 4, 3);
    g.fillRect(handX - 2, handY, 1, 2);
    g.fillStyle = "#ffe2c4";
    g.fillRect(handX, handY - 1, 2, 1); // warm sunset highlight on hand

    // Spinning 5-twin-spoke alloy rims + bright red brake calipers
    drawAudiWheel(g, x + WHEEL_X[0], gy + WHEEL_Y, S.wheelRot, false);
    drawAudiWheel(g, x + WHEEL_X[1], gy + WHEEL_Y, S.wheelRot + 0.55, true);

    // Exhaust backfire blue-gold flame pops on turbo engage / boost shifts
    if (S.backfireT > 0) {
      var bfFrac = clamp(S.backfireT / 0.26, 0, 1);
      var flen = Math.round(3 + bfFrac * 7 + Math.random() * 3);
      for (var e = 0; e < flen; e++) {
        g.fillStyle = e < 2 ? "#94f2ff" : e < flen * 0.55 ? "#ffe278" : "#ff7a3d";
        var ey = gy + bob - 7 + (e > 1 && Math.random() < 0.45 ? (Math.random() < 0.5 ? -1 : 1) : 0);
        g.fillRect(x - 1 - e, ey, 1, e < flen * 0.6 ? 2 : 1);
      }
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.65 * bfFrac;
      g.drawImage(S.glowGold, x - 14, gy + bob - 16, 20, 18);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    // Subtle crisp headlight & LED tailbar additive glows
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.72 + S.boostAmt * 0.16;
    g.drawImage(S.glowRed, x - 10, gy - 29 + bob, 22, 22);
    g.globalAlpha = 0.48;
    g.drawImage(S.glowRed, x - 1, gy - 24 + bob, 22, 11);
    g.globalAlpha = 0.78;
    g.drawImage(S.glowWhite, x + CAR_W - 10, gy - 25 + bob, 22, 18);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  /* ------------------------------------------------------------------ *
   * Main Scene Composition (Crisp Fine-Pixel Buffer)
   * ------------------------------------------------------------------ */
  function render(t) {
    var g = S.g, L = S.L, BW = L.BW, BH = L.BH, HZ = L.HZ;
    var world = S.world, i, x;

    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;

    // 1. Golden-coral-pink sunset sky + turquoise tropical ocean base
    g.drawImage(S.sky, 0, 0);

    // 2. Two parallax layers of sunlit cumulus clouds
    var cf = S.cloudsFar;
    var cfo = ((Math.floor(t * 2.2 + world * 0.004) % cf.width) + cf.width) % cf.width;
    for (x = -cfo; x < BW; x += cf.width) g.drawImage(cf, x, 0);

    var cn = S.cloudsNear;
    var cno = ((Math.floor(t * 4.4 + world * 0.010) % cn.width) + cn.width) % cn.width;
    for (x = -cno; x < BW; x += cn.width) g.drawImage(cn, x, 0);

    // 3. Tropical sky life (pink flamingos/pelicans, seagulls, Vice helicopter)
    drawSkyLife(g, t);

    // 4. Distant Vice City Art Deco skyline (right-center horizon, very slow parallax)
    var sk = S.skyline;
    var sko = ((Math.floor(world * 0.012) % sk.width) + sk.width) % sk.width;
    for (x = -sko; x < BW; x += sk.width) g.drawImage(sk, x, HZ - sk.height + 1);

    // 5. Distant cruise ship + ocean shimmer (horizon down to bridge)
    drawOceanWaves(g, t, world, HZ + 2, L.roadTop - 4, false);
    drawCruiseShip(g, t);

    // 6. Mid-distance Florida Keys palm islands (animated swaying palms)
    drawKeyIslands(g, t, world);

    // 7. Animated bay watercraft (speedboats with foam wakes, sailboat, jet-ski)
    drawWatercraft(g, t);

    // 8. Ocean shimmer & concrete arched bridge piers dipping into the bay below deck
    drawOceanWaves(g, t, world, L.deckBot + 1, BH, true);
    drawBridgeUnderstructure(g, t, world);

    // 9. Causeway palms + green interstate overhead highway sign gantries
    drawGantriesAndCausewayPalms(g, t, world);

    // 10. Far concrete bridge parapet (with rail slits showing shimmering bay)
    var rt = L.roadTop;
    g.fillStyle = "#e8c8a7"; // warm sunlit concrete top rail
    g.fillRect(0, rt - 6, BW, 1);
    g.fillStyle = "#bfa8a0";
    g.fillRect(0, rt - 5, BW, 2);
    g.fillStyle = "#7a7085";
    g.fillRect(0, rt - 3, BW, 3);
    var postOff = Math.floor(world) % 10;
    g.fillStyle = "#564f66";
    for (x = -postOff; x < BW; x += 10) {
      g.fillRect(x, rt - 5, 2, 5);
    }

    // 11. Tall curved highway streetlights (far parapet)
    drawStreetlights(g, world);

    // 12. Overseas Highway warm sunlit concrete/asphalt deck
    var rg = g.createLinearGradient(0, rt, 0, L.roadBot);
    rg.addColorStop(0, "#4b4254");
    rg.addColorStop(0.35, "#3e3748");
    rg.addColorStop(1, "#332e3d");
    g.fillStyle = rg;
    g.fillRect(0, rt, BW, L.roadBot - rt);

    // Subtle scrolling asphalt grain texture
    var grainSpan = 36;
    var goff = Math.floor(world) % grainSpan;
    for (var gy = rt + 3; gy < L.roadBot - 2; gy += 3) {
      var shift = (gy * 13) % grainSpan;
      g.fillStyle = (gy & 1) ? "rgba(255,215,175,0.06)" : "rgba(18,14,26,0.16)";
      for (x = -((goff + shift) % grainSpan); x < BW; x += grainSpan) {
        g.fillRect(x, gy, 4, 1);
      }
    }

    // Bridge concrete expansion joints every LAMP_SPAN
    var j0 = Math.floor(world / LAMP_SPAN) - 1;
    var j1 = Math.floor((world + BW) / LAMP_SPAN) + 1;
    for (var ji = j0; ji <= j1; ji++) {
      var jx = Math.round(ji * LAMP_SPAN - world);
      if (jx < -2 || jx > BW + 2) continue;
      g.fillStyle = "#231e2c";
      g.fillRect(jx, rt, 1, L.roadBot - rt);
      g.fillStyle = "#625a6e";
      g.fillRect(jx + 1, rt, 1, L.roadBot - rt);
    }

    // Far side shoulder & oncoming dashed lane line
    g.fillStyle = "#f0e5da";
    g.fillRect(0, rt + 1, BW, 1);
    var dashOff = Math.floor(world) % 34;
    var farLaneY = Math.round((rt + L.medianY) * 0.5) - 1;
    g.fillStyle = "#f2c657";
    for (x = -dashOff; x < BW; x += 34) g.fillRect(x, farLaneY, 15, 1);

    // Oncoming traffic on the far side of the concrete median
    for (i = 0; i < S.oncoming.length; i++) {
      drawTrafficCar(g, S.oncoming[i], L.medianY - 2, -1, t);
    }

    // 13. Concrete Jersey median barrier with amber reflectors
    var my = L.medianY;
    g.fillStyle = "#f0d4b8"; // sunlit concrete top
    g.fillRect(0, my - 3, BW, 1);
    g.fillStyle = "#baa59e"; // beveled upper wall
    g.fillRect(0, my - 2, BW, 2);
    g.fillStyle = "#7b7082"; // lower wall
    g.fillRect(0, my, BW, 2);
    g.fillStyle = "#3f384a"; // base shadow
    g.fillRect(0, my + 2, BW, 1);
    var refOff = Math.floor(world) % 32;
    g.fillStyle = "#ffc857";
    for (x = -refOff; x < BW; x += 32) g.fillRect(x, my - 2, 2, 1);

    // Near side yellow inner line, dashed white passing-lane line, white shoulder line
    g.fillStyle = "#f5c44e";
    g.fillRect(0, my + 3, BW, 1);
    var nearDashY = Math.round(my + 3 + (L.roadBot - (my + 3)) * 0.45);
    g.fillStyle = "#f7efe6";
    for (x = -dashOff; x < BW; x += 34) g.fillRect(x, nearDashY, 16, 1);
    g.fillStyle = "#efe6dc";
    g.fillRect(0, L.roadBot - 2, BW, 1);

    // 14. Slower same-direction cars we overtake (behind Audi's hero lane)
    for (i = 0; i < S.overtake.length; i++) {
      drawTrafficCar(g, S.overtake[i], L.overtakeLane + 3, 1, t);
    }

    // 15. Hero Matte-Black Tuned Audi Coupe + Misha & Dasha
    drawAudi(g, S.carX, L.ground, t, world);

    // 16. Floating pixel pink hearts drifting back in the slipstream
    for (i = 0; i < S.hearts.length; i++) {
      var h = S.hearts[i];
      var a = h.life < 0.28 ? h.life / 0.28 : Math.max(0, 1 - (h.life - h.max * 0.6) / (h.max * 0.4));
      g.globalAlpha = clamp(a, 0, 1);
      pixelHeart(
        g,
        Math.round(h.x + Math.sin(h.life * 4.2 + h.ph) * 2.2),
        Math.round(h.y),
        1,
        "#ff4f86",
        "#ffd4e3",
        "#c9265c"
      );
    }
    g.globalAlpha = 1;

    // 17. Foreground sunlit concrete bridge girder fascia + fast-scrolling rail posts
    var rb = L.roadBot;
    g.fillStyle = "#e8c8a7"; // sunlit concrete top curb
    g.fillRect(0, rb, BW, 1);
    g.fillStyle = "#bfa8a0";
    g.fillRect(0, rb + 1, BW, 3);
    g.fillStyle = "#8a7c87";
    g.fillRect(0, rb + 4, BW, 4);
    g.fillStyle = "#5c5368"; // underside lip
    g.fillRect(0, rb + 8, BW, 3);

    // Fast-scrolling concrete foreground guard-rail posts
    var fgSpan = 18;
    var fgOff = Math.floor(world * 1.12) % fgSpan;
    for (x = -fgOff; x < BW; x += fgSpan) {
      g.fillStyle = "#6c6278";
      g.fillRect(x, rb - 3, 3, 4);
      g.fillStyle = "#f5d7b8";
      g.fillRect(x + 2, rb - 3, 1, 3);
    }
    g.fillStyle = "#d9bca2";
    g.fillRect(0, rb - 3, BW, 1);

    // 18. Subtle aerodynamic speed streaks ONLY during turbo boost
    if (S.lines.length > 0) {
      for (i = 0; i < S.lines.length; i++) {
        var ln = S.lines[i];
        g.fillStyle = ln.c === 0
          ? "rgba(255,246,232,0.42)"
          : ln.c === 1
          ? "rgba(255,204,112,0.40)"
          : "rgba(96,238,232,0.34)";
        g.fillRect(Math.round(ln.x), ln.y, Math.round(ln.len), 1);
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * GTA VI Sunset HUD (Monocraft 9px grid, crisp outlines, zero chroma blur)
   * ------------------------------------------------------------------ */
  function textWidth(ctx, str, size) {
    var u = Math.max(1, Math.round(size / 9));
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
        var hy = y + Math.round(u * 2);
        if (heartCols) pixelHeart(ctx, cx + u, hy, u, heartCols[0], heartCols[1], heartCols[2]);
        else pixelHeart(ctx, cx + u, hy, u, col, null, null);
        cx += 9 * u;
      }
    }
  }

  function fitText(ctx, str, size, maxW) {
    size = snap9(size);
    ctx.font = size + "px " + S.font;
    var w = textWidth(ctx, str, size);
    while (w > maxW && size > 9) {
      size -= 9;
      ctx.font = size + "px " + S.font;
      w = textWidth(ctx, str, size);
    }
    return { w: w, size: size };
  }

  function viceText(ctx, str, x, y, size, o) {
    str = String(str).replace(/\u2764\uFE0F?/g, "\u2764");
    var maxW = o.maxW || S.W * 0.92;
    var fit = fitText(ctx, str, size, maxW);
    size = fit.size;
    var w = fit.w;
    var u = Math.max(1, Math.round(size / 9));
    var ou = Math.max(1, Math.round(u * 0.72));
    var x0 = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2;
    x0 = Math.round(x0);
    y = Math.round(y);
    var parts = str.split("\u2764");

    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = size + "px " + S.font;

    var out = o.out || "#1c1026";
    if (o.shadow) {
      drawRun(ctx, parts, x0 + ou * 2, y + ou * 2, u, out, null);
      drawRun(ctx, parts, x0 + ou, y + ou * 2, u, o.shadow, null);
    }
    var dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    for (var i = 0; i < 8; i++) {
      drawRun(ctx, parts, x0 + dirs[i][0] * ou, y + dirs[i][1] * ou, u, out, null);
    }
    drawRun(ctx, parts, x0, y, u, o.col || "#fff6eb", ["#ff5c93", "#ffd6e6", "#b8245c"]);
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

  function drawHud(t) {
    var ctx = S.ctx, W = S.W, H = S.H, fs = S.fs, dpr = S.dpr;
    var sa = S.safe;
    var padL = Math.round(Math.max(sa.l * dpr, 0) + 16 * dpr);
    var padR = Math.round(Math.max(sa.r * dpr, 0) + 16 * dpr);
    var padB = Math.round(Math.max(sa.b * dpr, 0) + 12 * dpr);
    var cx = Math.round(W / 2);
    var A;

    // 1) 0.4s..7.2s: «ЭПИЛОГ» + «2035 • ВЕЙС-СИТИ, США»
    A = fadeWin(t, 0.4, 7.2, 0.45, 0.85);
    if (A > 0) {
      viceText(ctx, "ЭПИЛОГ", cx, Math.round(H * 0.085), fs.L, {
        col: "#fff6eb", shadow: "#ff5c93", out: "#1c1026", alpha: A
      });
      var A2 = fadeWin(t, 1.3, 7.2, 0.55, 0.85);
      if (A2 > 0) {
        viceText(ctx, "2035 • ВЕЙС-СИТИ, США", cx, Math.round(H * 0.085) + fs.L + Math.round(fs.M * 0.45), fs.M, {
          col: "#ffc452", shadow: "#ff5c93", out: "#1c1026", alpha: A2
        });
      }
    }

    // 2) 8.0s..14.0s: «ДАША ❤ МИША»
    A = fadeWin(t, 8.0, 14.0, 0.45, 0.85);
    if (A > 0) {
      viceText(ctx, "ДАША \u2764 МИША", cx, Math.round(H * 0.11), fs.L, {
        col: "#fff6eb", shadow: "#ff5c93", out: "#1c1026", alpha: A
      });
    }

    // 3) 14.6s+: «ДАША ❤ МИША» + typewriter «11 лет вместе… и весь мир впереди»
    if (t > 14.6) {
      var Af = clamp((t - 14.6) / 0.8, 0, 1);
      viceText(ctx, "ДАША \u2764 МИША", cx, Math.round(H * 0.075), fs.M, {
        col: "#fff6eb", shadow: "#ff5c93", out: "#1c1026", alpha: Af
      });
      var line = "11 лет вместе… и весь мир впереди";
      var n = Math.min(line.length, Math.floor((t - 15.2) * 16));
      if (n > 0) {
        var shown = line.slice(0, n);
        var cursor = (n < line.length || Math.floor(t * 2) % 2 === 0) ? "_" : " ";
        var full = fitText(ctx, line, fs.M, W * 0.90);
        var lx = Math.round(cx - full.w / 2);
        viceText(ctx, shown + cursor, lx, Math.round(H * 0.075) + fs.M + Math.round(fs.M * 0.55), full.size, {
          col: "#ffc452", shadow: "#7a2458", out: "#1c1026", align: "left", maxW: W * 2
        });
      }
    }

    // Bottom-right crisp speedometer (КМ/Ч + segmented teal -> gold -> coral RPM bar)
    var kmh = Math.round(S.kmh);
    var spSize = fs.L;
    var labSize = fs.S;
    ctx.font = labSize + "px " + S.font;
    var labW = Math.round(ctx.measureText("КМ/Ч").width);
    var rightX = W - padR;
    var baseY = H - padB - spSize;
    var spCol = S.boostAmt > 0.55 ? "#ffc452" : "#fff6eb";

    viceText(ctx, "КМ/Ч", rightX, baseY + spSize - labSize, labSize, {
      col: "#2be4dc", out: "#1c1026", align: "right"
    });
    viceText(ctx, String(kmh), rightX - labW - Math.round(labSize * 0.45), baseY, spSize, {
      col: spCol, shadow: "#ff5c93", out: "#1c1026", align: "right"
    });

    // Segmented teal -> gold -> coral RPM bar above speedometer
    var segs = 14;
    var u = Math.max(2, Math.round(spSize / 15));
    var segW = u * 2, segH = u * 3, gap = u;
    var gw = segs * (segW + gap) - gap;
    var gx = rightX - gw, gy = baseY - segH - u * 3;
    var frac = clamp((S.kmh - 80) / (VMAX + 8 - 80), 0, 1);
    var lit = Math.round(frac * segs);
    for (var i = 0; i < segs; i++) {
      var sx = gx + i * (segW + gap);
      var hgt = Math.round(segH * (0.48 + 0.52 * i / (segs - 1)));
      ctx.fillStyle = "#1c1026";
      ctx.fillRect(sx - u, gy + segH - hgt - u, segW + 2 * u, hgt + 2 * u);
      if (i < lit) {
        ctx.fillStyle = i < segs * 0.43 ? "#2be4dc"
          : i < segs * 0.72 ? "#ffc452"
          : i < segs - 2 ? "#ff8a5c"
          : "#ff5c93";
      } else {
        ctx.fillStyle = "rgba(44,28,58,0.72)";
      }
      ctx.fillRect(sx, gy + segH - hgt, segW, hgt);
    }

    // Bottom-left boost hint / active turbo badge
    if (S.boostAmt > 0.55) {
      viceText(ctx, "ТУРБО", padL, H - padB - fs.S, fs.S, {
        col: "#ff5c93", shadow: "#ffc452", out: "#1c1026", align: "left",
        alpha: Math.floor(t * 7) % 2 ? 1 : 0.72
      });
    } else if (!S.everBoosted && t > 1.8) {
      var msg = S.isTouch ? "ЗАЖМИ ЭКРАН — ГАЗ!" : "ЗАЖМИ ПРОБЕЛ ИЛИ ЭКРАН — ГАЗ!";
      var blinkCol = Math.sin(t * 3.2) > 0 ? "#fff6eb" : "#ffd670";
      viceText(ctx, msg, padL, H - padB - fs.S, fs.S, {
        col: blinkCol, shadow: "#69285a", out: "#1c1026", align: "left",
        maxW: W * 0.62, alpha: 1
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * Main Frame Loop (Crisp Nearest-Neighbor Blit, Zero VHS/Chroma/Scanlines)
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

    update(dt);
    render(t);
    updateAudio(t);

    var ctx = S.ctx, L = S.L, s = L.s;
    // Cinematic gentle camera breathing (snapped to integer pixel multiples of s)
    var wobX = Math.round(Math.sin(t * 0.72) * 1.35) * s;
    var wobY = Math.round(Math.sin(t * 1.25) * 0.95) * s;
    var boostHum = S.boostAmt > 0.45 && Math.sin(t * 43) > 0.72 ? s : 0;
    var ox = -L.M * s + wobX;
    var oy = -L.M * s + wobY + boostHum;
    var dw = L.BW * s;
    var dh = L.BH * s;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(S.buf, ox, oy, dw, dh);

    drawHud(t);
  }

  /* ------------------------------------------------------------------ *
   * Input & Lifecycle
   * ------------------------------------------------------------------ */
  function isBoostKey(e) {
    var k = e.key, c = e.code;
    return k === " " || k === "Spacebar" || c === "Space" ||
      k === "ArrowUp" || c === "ArrowUp" ||
      c === "KeyW" || k === "w" || k === "W" || k === "ц" || k === "Ц" ||
      k === "ArrowRight" || c === "ArrowRight";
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
    if (S.ptrId == null || e.pointerId === S.ptrId) {
      S.ptrBoost = false;
      S.ptrId = null;
    }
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
   * DOM Buttons (GTA VI sunset pixel frame, Monocraft 18px, >=44px touch)
   * ------------------------------------------------------------------ */
  function makeButton(label, side, isIcon) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    var font = isIcon
      ? S.font + ', "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
      : S.font;
    var pos = side === "left"
      ? "left:12px;left:max(12px, calc(env(safe-area-inset-left) + 8px));"
      : "right:12px;right:max(12px, calc(env(safe-area-inset-right) + 8px));";
    var pad = isIcon ? "padding:0 10px;" : "padding:0 14px;";
    b.style.cssText =
      "position:absolute;top:12px;top:max(12px, calc(env(safe-area-inset-top) + 8px));" + pos +
      "z-index:2;display:inline-flex;align-items:center;justify-content:center;" +
      "min-height:44px;min-width:44px;" + pad + "margin:0;" +
      "font-family:" + font + ";font-size:18px;line-height:18px;letter-spacing:0;" +
      "color:#fff6eb;background:rgba(28,16,38,0.78);border:3px solid #ff5c93;border-radius:0;" +
      "box-shadow:3px 3px 0 #ffc452, 0 0 0 3px #1c1026;" +
      "text-shadow:2px 2px 0 #1c1026;cursor:pointer;-webkit-tap-highlight-color:transparent;" +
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
    var t0 = +opts.t0 || 0;
    S = {
      onExit: typeof onExit === "function" ? onExit : null,
      font: fontFamily(),
      t: t0,
      last: 0,
      raf: 0,
      world: t0 * CRUISE * 2.05,
      v: 0,
      kmh: opts.boost ? VMAX - 2 : (t0 ? CRUISE : 138),
      boostAmt: opts.boost ? 1 : 0,
      wasBoosting: !!opts.boost,
      wheelRot: t0 * 35,
      jointBump: 0,
      backfireT: opts.boost ? 0.28 : 0,
      keyBoost: !!opts.boost,
      ptrBoost: false,
      ptrId: null,
      everBoosted: !!opts.boost,
      seeded: false,
      flocks: [],
      gulls: [],
      heli: null,
      cruiseShip: null,
      boats: [],
      oncoming: [],
      oncomingTimer: 2.2,
      overtake: [],
      overtakeTimer: 3.4,
      hearts: [],
      heartTimer: 0.75,
      lines: [],
      lineAcc: 0,
      carX: 0,
      muted: readMuted(),
      audio: null,
      isTouch: !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches),
      W: 0,
      H: 0,
      dpr: 1
    };

    try {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    } catch (e) { /* ignore */ }

    var root = document.createElement("div");
    root.className = "epilogue-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Эпилог 2035");
    root.style.cssText =
      "position:fixed;inset:0;left:0;top:0;right:0;bottom:0;z-index:80;background:#1c1026;overflow:hidden;" +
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

    var back = makeButton("✕ НАЗАД", "left", false);
    back.setAttribute("aria-label", "Назад");
    back.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); exit(); });
    root.appendChild(back);

    var snd = makeButton("", "right", true);
    snd.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); toggleMute(); });
    root.appendChild(snd);

    S.backBtn = back;
    S.soundBtn = snd;
    applyMute();

    (document.body || document.documentElement).appendChild(root);

    S.car = buildCarSprite();
    S.glowRed = glowSprite(32, "255,44,72", 0.85);
    S.glowBlue = glowSprite(32, "46,162,255", 0.85);
    S.glowWhite = glowSprite(32, "228,246,255", 0.78);
    S.glowGold = glowSprite(32, "255,212,118", 0.72);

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

    initAudio();
    resumeAudio();
    try { if (document.fonts && document.fonts.load) document.fonts.load("18px " + S.font); } catch (e) { /* ignore */ }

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
