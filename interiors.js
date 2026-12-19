/* ==========================================================================
   interiors.js - Проходимые 16-битные интерьеры в стиле Stardew Valley / Terraria
   1. Фитнес-клуб «Астрон» (ул. Йывана Кырли, 42А - 5 зон, LED-кольца, тренажёры TRUE)
   2. Медведевская гимназия (шахматный коридор, дубовый кабинет, доска, босс Королёва)
   3. Двор дома Даши (ул. Мира, 18 - фасад, горка 3/4, качели, парковка, схватка)
   4. Магазин «Красное&Белое» (Ясная поляна - холодильник с газявой, хрумки, касса)
   ========================================================================== */
(function () {
  "use strict";

  function hash2d(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) ^ 1274126177;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  // Пылинки в лучах потолочных LED-колец «Астрона»
  const DUST_MOTES = Array.from({ length: 44 }, (_, i) => ({
    x: 80 + ((i * 197) % 1200),
    y: 120 + ((i * 113) % 490),
    r: i % 3 === 0 ? 2 : 1,
    speed: 6 + (i % 5) * 2.4,
    phase: i * 1.1,
  }));

  /* ==================== 16-BIT PIXEL ART GEOMETRY HELPERS ====================
     Только чёткие ступенчатые пиксельные сканы, тёплые тёмные контуры и Bayer-дизеринг.
     ========================================================================== */

  function px(ctx, x, y, w, h, col) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  const ROOM_TARGET_ARROW_DOWN = [
    "...OOOOOO...",
    "...OHHHGO...",
    "...OHGGGO...",
    ".OOOHGGGOOO.",
    "OHHHGGGGGHGO",
    ".OGGGGGGGGO.",
    "..OGGGGGGO..",
    "...OGGGGO...",
    "....OGGO....",
    ".....OO.....",
  ];

  function drawRoomTargetDownArrow(ctx, cx, bottomY) {
    const u = 2;
    const gh = ROOM_TARGET_ARROW_DOWN.length;
    const gw = ROOM_TARGET_ARROW_DOWN[0].length;
    const ox = Math.round((cx - (gw * u) * 0.5) / u) * u;
    const oy = Math.round((bottomY - gh * u) / u) * u;
    for (let y = 0; y < gh; y++) {
      const row = ROOM_TARGET_ARROW_DOWN[y];
      for (let x = 0; x < gw; x++) {
        const ch = row[x];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "O" ? "#261a14" : (ch === "H" ? "#fff7c2" : "#ffe066");
        ctx.fillRect(ox + x * u, oy + y * u, u, u);
      }
    }
  }

  // Единая пиксельная SE-тень в интерьере через PixelSprites.drawUnifiedShadowWorld (0 px зазора!)
  function drawRoomShadow(ctx, cx, yBase, rx, ry, castY) {
    const S = window.PixelSprites;
    if (S && S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, Math.round(cx), Math.round(yBase), 2, {
        kind: "oval",
        rx: Math.max(2, Math.round((rx || 16) / 2)),
        ry: Math.max(1, Math.round((ry || 5) / 2)),
        castY: castY != null ? castY : 3,
        yBase: 0,
      });
    } else {
      pixelDisc(ctx, cx + 2, yBase + 1, rx || 16, ry || 5, "rgba(18, 24, 42, 0.26)", 2);
    }
  }

  // Ступенчатый пиксельный эллипс / диск без антиалиасинга
  function pixelDisc(ctx, cx, cy, rx, ry, col, step) {
    const st = step || 2;
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    ctx.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy += st) {
      const ny = dy / (ry + 0.35);
      const span = Math.round((rx * Math.sqrt(Math.max(0, 1 - ny * ny))) / st) * st;
      if (span > 0) {
        ctx.fillRect(ox - span, oy + dy, span * 2, st);
      }
    }
  }

  // Ступенчатое пиксельное кольцо (для потолочных LED-светильников, блинов, столиков)
  function pixelRing(ctx, cx, cy, rx, ry, tx, ty, col, step) {
    const st = step || 2;
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    const irx = Math.max(0, rx - tx);
    const iry = Math.max(0, ry - ty);
    ctx.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy += st) {
      const nyOut = dy / (ry + 0.35);
      const spanOut = Math.round((rx * Math.sqrt(Math.max(0, 1 - nyOut * nyOut))) / st) * st;
      if (spanOut <= 0) continue;
      if (Math.abs(dy) >= iry || irx <= 0 || iry <= 0) {
        ctx.fillRect(ox - spanOut, oy + dy, spanOut * 2, st);
      } else {
        const nyIn = dy / (iry + 0.35);
        const spanIn = Math.round((irx * Math.sqrt(Math.max(0, 1 - nyIn * nyIn))) / st) * st;
        const segW = Math.max(st, spanOut - spanIn);
        ctx.fillRect(ox - spanOut, oy + dy, segW, st);
        ctx.fillRect(ox + spanIn, oy + dy, segW, st);
      }
    }
  }

  // Мягкое ступенчатое пиксельное световое пятно с лёгким Bayer-краем (Stardew / Terraria glow)
  function pixelLightPool(ctx, cx, cy, rx, ry, rgb, peakAlpha) {
    const layers = [
      [1.0, 0.24],
      [0.74, 0.34],
      [0.48, 0.42],
    ];
    const ox = Math.round(cx / 2) * 2;
    const oy = Math.round(cy / 2) * 2;
    layers.forEach(([k, w]) => {
      const a = peakAlpha * w;
      if (a <= 0.004) return;
      pixelDisc(ctx, ox, oy, Math.round(rx * k), Math.round(ry * k), `rgba(${rgb}, ${a.toFixed(3)})`, 2);
    });
    // Пиксельный дизеринг по внешнему ободу света
    const drx = rx + 6;
    const dry = ry + 4;
    const da = peakAlpha * 0.16;
    if (da > 0.004) {
      ctx.fillStyle = `rgba(${rgb}, ${da.toFixed(3)})`;
      for (let dy = -dry; dy <= dry; dy += 4) {
        const ny = dy / (dry + 0.5);
        const span = Math.round((drx * Math.sqrt(Math.max(0, 1 - ny * ny))) / 4) * 4;
        if (span > 4) {
          ctx.fillRect(ox - span, oy + dy, 2, 2);
          ctx.fillRect(ox + span - 2, oy + dy, 2, 2);
        }
      }
    }
  }

  // Чёткий пиксельный отрезок без сглаживания
  function pixelSeg(ctx, x1, y1, x2, y2, size, col) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 1.5));
    ctx.fillStyle = col;
    const hs = size / 2;
    const sz = Math.max(1, Math.round(size));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      ctx.fillRect(Math.round(x1 + (x2 - x1) * k - hs), Math.round(y1 + (y2 - y1) * k - hs), sz, sz);
    }
  }

  // Анатомический пиксельный сегмент конечности с плавным мышечным рельефом (сужение к колену и щиколотке!)
  function drawTonedLimb(ctx, x1, y1, x2, y2, rStart, rMid, rEnd, curveAmt, cols) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    const steps = Math.max(4, Math.ceil(len * 1.4));

    const sample = (k) => {
      const arch = Math.sin(k * Math.PI);
      const rad = k < 0.5
        ? rStart + (rMid - rStart) * (k * 2)
        : rMid + (rEnd - rMid) * ((k - 0.5) * 2);
      return {
        cx: x1 + dx * k + nx * curveAmt * arch,
        cy: y1 + dy * k + ny * curveAmt * arch,
        r: rad,
      };
    };

    // 1. Тёплый тёмный контур
    ctx.fillStyle = cols.out;
    for (let i = 0; i <= steps; i++) {
      const p = sample(i / steps);
      const d = Math.max(2, Math.round((p.r + 1.15) * 2));
      ctx.fillRect(Math.round(p.cx - d / 2), Math.round(p.cy - d / 2), d, d);
    }
    // 2. Базовый тон ткани / кожи + нижняя тень
    ctx.fillStyle = cols.dark || cols.base;
    for (let i = 0; i <= steps; i++) {
      const p = sample(i / steps);
      const d = Math.max(2, Math.round(p.r * 2));
      ctx.fillRect(Math.round(p.cx - d / 2), Math.round(p.cy - d / 2), d, d);
    }
    // 3. Основной объём
    ctx.fillStyle = cols.base;
    for (let i = 0; i <= steps; i++) {
      const p = sample(i / steps);
      const d = Math.max(1, Math.round(p.r * 1.65));
      ctx.fillRect(Math.round(p.cx - d / 2 + nx * 0.3), Math.round(p.cy - d / 2 + ny * 0.3), d, d);
    }
    // 4. Рельефный мышечный блик по верхней дуге квадрицепса / икры
    if (cols.hi) {
      ctx.fillStyle = cols.hi;
      for (let i = 2; i <= steps - 2; i++) {
        const k = i / steps;
        const p = sample(k);
        const hd = k > 0.2 && k < 0.72 ? 2 : 1;
        ctx.fillRect(
          Math.round(p.cx + nx * (p.r * 0.42) - hd / 2),
          Math.round(p.cy + ny * (p.r * 0.42) - hd / 2),
          hd,
          hd
        );
      }
    }
  }

  // Пышное тропическое растение / папоротник-монстера в терракотовом кашпо Stardew
  function drawPottedPlant(ctx, x, y, sway, lush) {
    const sw = Math.round(sway || 0);
    drawRoomShadow(ctx, x, y + 20, 12, 4);

    // Терракотовый горшок с ободком, орнаментом и землёй
    px(ctx, x - 9, y + 2, 18, 18, "#4a2216");
    px(ctx, x - 10, y + 2, 20, 5, "#4a2216");
    px(ctx, x - 9, y + 3, 18, 3, "#df825b");
    px(ctx, x - 8, y + 3, 8, 2, "#f5a47f");
    px(ctx, x - 7, y + 7, 14, 12, "#b85a37");
    px(ctx, x - 6, y + 7, 5, 11, "#d4714c");
    px(ctx, x + 3, y + 7, 4, 11, "#8c3f24");
    px(ctx, x - 7, y + 9, 14, 2, "#9c472b");
    px(ctx, x - 7, y + 2, 14, 2, "#3b251a");

    // Многослойная резная листва (папоротник / монстера)
    const leaves = lush
      ? [
          [-16, -10, 10, 7, "#1b4226"],
          [7, -11, 10, 7, "#1b4226"],
          [-13, -18, 12, 9, "#1b4226"],
          [2, -19, 12, 9, "#1b4226"],
          [-7, -23, 14, 10, "#1b4226"],
          [-14, -9, 8, 5, "#2d703d"],
          [7, -10, 8, 5, "#2d703d"],
          [-11, -16, 10, 7, "#327a42"],
          [2, -17, 10, 7, "#2d703d"],
          [-6, -21, 12, 8, "#388748"],
          [-9, -15, 6, 4, "#5cb559"],
          [3, -16, 5, 4, "#5cb559"],
          [-4, -20, 7, 4, "#68c462"],
          [-3, -19, 4, 2, "#a3e87d"],
          [-12, -8, 4, 2, "#68c462"],
          [8, -9, 4, 2, "#5cb559"],
        ]
      : [
          [-14, -12, 28, 15, "#1b4226"],
          [-10, -19, 20, 9, "#1b4226"],
          [-12, -11, 24, 12, "#2e703e"],
          [-8, -17, 16, 8, "#357d44"],
          [-10, -11, 15, 7, "#56ad53"],
          [-6, -16, 10, 5, "#68c25f"],
          [-5, -15, 5, 2, "#9ee37b"],
          [3, -9, 4, 3, "#88d468"],
        ];

    leaves.forEach(([dx, dy, lw, lh, col]) => {
      const k = dy < -14 ? sw : Math.round(sw * 0.5);
      px(ctx, x + dx + k, y + dy, lw, lh, col);
    });
    // Стебли к горшку
    px(ctx, x - 3, y - 2, 2, 5, "#265c33");
    px(ctx, x + 1, y - 3, 2, 6, "#347842");
  }

  // Детализированный блин для штанги/тренажёра анфас (с ободом и стальной втулкой)
  function drawWeightDiscFront(ctx, cx, cy, rOut, pal) {
    pixelDisc(ctx, cx, cy, rOut, rOut, pal.out, 2);
    pixelDisc(ctx, cx, cy, rOut - 2, rOut - 2, pal.dark, 2);
    pixelDisc(ctx, cx, cy, rOut - 3, rOut - 3, pal.base, 2);
    if (rOut >= 8) {
      pixelRing(ctx, cx, cy, rOut - 3, rOut - 3, 2, 2, pal.hi, 2);
    }
    px(ctx, cx - Math.max(2, Math.floor(rOut * 0.5)), cy - Math.max(2, Math.floor(rOut * 0.6)), 3, 2, pal.spec);
    // Центральное стальное кольцо-втулка
    pixelDisc(ctx, cx, cy, 3, 3, pal.out, 1);
    px(ctx, cx - 2, cy - 2, 4, 4, "#aebad1");
    px(ctx, cx - 1, cy - 1, 2, 2, "#eef5ff");
  }

  const PLATE_RED = { out: "#3b151c", dark: "#8f1922", base: "#cf2732", hi: "#eb4b56", spec: "#ff8c94" };
  const PLATE_BLUE = { out: "#17263d", dark: "#1d4b82", base: "#2c6ec2", hi: "#5296eb", spec: "#99cbff" };
  const PLATE_YELLOW = { out: "#423012", dark: "#ad7e17", base: "#e6b429", hi: "#ffd95e", spec: "#fff5b8" };

  function drawRubberFloor(ctx, x, y, w, h) {
    const PK = window.PixelKit;
    if (PK && PK.rubberFloor) {
      PK.rubberFloor(ctx, x, y, w, h, 2);
      return;
    }
    px(ctx, x, y, w, h, "#282c36");
    for (let rx = x; rx < x + w; rx += 32) {
      for (let ry = y; ry < y + h; ry += 32) {
        const bw = Math.min(32, x + w - rx);
        const bh = Math.min(32, y + h - ry);
        const v = hash2d(rx, ry);
        px(ctx, rx + 2, ry + 2, Math.max(0, bw - 2), Math.max(0, bh - 2), v > 0.6 ? "#2f3440" : "#242830");
        px(ctx, rx + 6 + Math.floor(v * 10), ry + 6, 2, 2, "#4b5263");
        px(ctx, rx + 18, ry + 18 + Math.floor(v * 8), 2, 2, "#635342");
      }
    }
  }

  // Тёплая кладка из тёсаного камня (Stardew / Terraria ashlar stone blocks)
  function drawAshlarStoneBlocks(ctx, x, y, w, h, opts) {
    const o = opts || {};
    const mortar = o.mortar || "#2c292b";
    const tones = o.tones || ["#4d4a4e", "#595559", "#454246", "#625d61"];
    const hi = o.hi || "#787276";
    const sh = o.sh || "#383538";
    const rowH = o.rowH || 12;
    const colW = o.colW || 26;

    px(ctx, x, y, w, h, mortar);
    for (let ry = 0, row = 0; ry < h; ry += rowH, row++) {
      const bh = Math.min(rowH - 2, h - ry - 1);
      if (bh <= 1) continue;
      const off = (row % 2) * Math.floor(colW / 2);
      for (let rx = -off; rx < w; rx += colW) {
        const sx = Math.max(1, rx + 1);
        const ex = Math.min(w - 1, rx + colW - 1);
        const bw = ex - sx;
        if (bw <= 2) continue;
        const v = hash2d(x + sx, y + ry);
        const base = tones[Math.floor(v * tones.length) % tones.length];
        px(ctx, x + sx, y + ry + 1, bw, bh, base);
        px(ctx, x + sx, y + ry + 1, bw, 2, hi);
        px(ctx, x + sx, y + ry + 1, 2, bh, hi);
        px(ctx, x + sx, y + ry + bh - 1, bw, 2, sh);
        if (bw > 10 && v > 0.52) {
          px(ctx, x + sx + 4, y + ry + 5, 4, 2, sh);
        }
      }
    }
  }

  /* ==================== ИНТЕРЬЕР 1: ФИТНЕС-КЛУБ «АСТРОН» ==================== */
  let gymStaticCanvas = null;

  function buildGymStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Зона 1–2 (Вестибюль, Фитнес-бар, Лаунж): благородная тёмно-сланцевая каменная плитка
    if (PK) {
      PK.tileFloor(ctx, 40, 136, 520, 504, {
        tileSize: 18,
        c1: "#524f4d",
        c2: "#494645",
        grout: "#363433",
        hi: "#63605d",
      }, 2);
    } else {
      px(ctx, 40, 136, 520, 504, "#4e4c4a");
    }
    for (let tx = 44; tx < 554; tx += 36) {
      for (let ty = 140; ty < 636; ty += 36) {
        const v = hash2d(tx, ty);
        if (v > 0.42) {
          px(ctx, tx + Math.floor(v * 12), ty + 8, 10, 2, "rgba(255, 248, 236, 0.06)");
          px(ctx, tx + 6, ty + 20 + Math.floor(v * 6), 8, 2, "rgba(32, 28, 26, 0.14)");
        }
      }
    }

    // 2. Зона 3 (Центральный зал): тёплая кремово-мраморная керамогранитная плитка
    if (PK) {
      PK.tileFloor(ctx, 560, 136, 360, 406, {
        tileSize: 18,
        c1: "#d4cec0",
        c2: "#cbc4b5",
        grout: "#a8a192",
        hi: "#e3ded0",
      }, 2);
    } else {
      px(ctx, 560, 136, 360, 406, "#cfc9bc");
    }
    for (let tx = 566; tx < 912; tx += 36) {
      for (let ty = 142; ty < 534; ty += 36) {
        const v = hash2d(tx + 19, ty + 7);
        if (v > 0.55) {
          px(ctx, tx + 6, ty + 10, 12, 2, "rgba(255, 252, 244, 0.22)");
          px(ctx, tx + 12, ty + 14, 8, 2, "rgba(155, 146, 130, 0.18)");
        }
      }
    }

    // Алюминиевый порожек с заклёпками между сланцем и кремовой плиткой
    px(ctx, 555, 136, 8, 504, "#363b47");
    px(ctx, 557, 136, 4, 504, "#9aa4b8");
    px(ctx, 558, 136, 2, 504, "#dce4f2");
    for (let ry = 148; ry < 634; ry += 28) {
      px(ctx, 558, ry, 2, 2, "#5c6478");
    }

    // Полоса крапчатого резинового покрытия под кардио-дорожками у южных окон
    drawRubberFloor(ctx, 556, 542, 364, 98);
    px(ctx, 556, 540, 364, 4, "#3b414f");
    px(ctx, 556, 541, 364, 2, "#7c869c");

    // 3. Зона 4 (Свободные веса - Восток/Юго-восток): амортизирующая крапчатая резина
    drawRubberFloor(ctx, 920, 326, 400, 314);
    px(ctx, 918, 326, 4, 314, "#3c4252");
    px(ctx, 919, 326, 2, 314, "#7c869c");

    // 4. Зона 5 (Зал групповых программ - Северо-восток): медовый дубовый паркет Stardew
    if (PK) {
      PK.plankFloor(ctx, 920, 136, 400, 186, PK.PAL.wood.oak, 2);
    } else {
      px(ctx, 920, 136, 400, 186, "#c99645");
    }

    // ==================== СЕВЕРНАЯ СТЕНА И ЛОФТ-ПОТОЛОК ====================
    // Индустриальный потолок с двутавровыми стальными балками и оцинкованным воздуховодом
    px(ctx, 40, 0, 1280, 34, "#1b1f29");
    for (let bx = 72; bx < 1300; bx += 92) {
      px(ctx, bx, 0, 14, 34, "#252b38");
      px(ctx, bx + 2, 0, 3, 34, "#3c4559");
      px(ctx, bx + 10, 0, 2, 34, "#161922");
    }
    // Главный вентиляционный короб с хомутами и решётками
    px(ctx, 92, 5, 1196, 22, "#171b24");
    px(ctx, 94, 7, 1192, 18, "#394152");
    px(ctx, 94, 7, 1192, 4, "#5d6880");
    px(ctx, 94, 9, 1192, 2, "#7f8ca8");
    px(ctx, 94, 21, 1192, 4, "#272d3b");
    for (let cx = 118; cx < 1270; cx += 70) {
      px(ctx, cx, 6, 4, 20, "#242936");
      px(ctx, cx + 1, 7, 2, 18, "#6c7894");
    }
    for (let vx = 144; vx < 1250; vx += 140) {
      px(ctx, vx, 11, 32, 10, "#1d222e");
      px(ctx, vx + 2, 12, 28, 8, "#2a3142");
      for (let rx = vx + 4; rx < vx + 30; rx += 5) {
        px(ctx, rx, 13, 3, 6, "#58637a");
      }
    }

    // Левая северная стена (Вестибюль и Лаунж): фактурные архитектурные панели с карнизом и плинтусом
    px(ctx, 40, 34, 520, 102, "#949290");
    px(ctx, 40, 34, 520, 8, "#6e6d6c");
    px(ctx, 40, 42, 520, 3, "#aba8a4");
    px(ctx, 40, 45, 520, 48, "#9e9c99");
    px(ctx, 40, 93, 520, 3, "#7c7a78");
    px(ctx, 40, 96, 520, 28, "#878583");
    for (let wx = 80; wx < 560; wx += 48) {
      px(ctx, wx, 42, 2, 82, "#787674");
      px(ctx, wx + 2, 42, 2, 82, "#aba8a4");
    }
    // Высокий тёмно-сланцевый плинтус
    px(ctx, 40, 124, 520, 12, "#2f323b");
    px(ctx, 40, 124, 520, 2, "#545968");

    // Стеклянная входная группа (ВЫХОД) с видом на крыльцо и улицу
    px(ctx, 70, 40, 84, 96, "#282d38");
    px(ctx, 74, 44, 76, 92, "#aeb7c4");
    px(ctx, 76, 46, 72, 88, "#dce3ed");
    px(ctx, 80, 50, 29, 82, "#75b3db");
    px(ctx, 115, 50, 29, 82, "#75b3db");
    px(ctx, 80, 50, 29, 28, "#b8e3ff");
    px(ctx, 115, 50, 29, 28, "#b8e3ff");
    // Летняя зелень и ступеньки крыльца за стеклом
    px(ctx, 80, 76, 29, 12, "#5ca349");
    px(ctx, 115, 76, 29, 12, "#5ca349");
    for (let st = 0; st < 5; st++) {
      const sy = 90 + st * 8;
      px(ctx, 80, sy, 29, 6, st % 2 === 0 ? "#687080" : "#565d6b");
      px(ctx, 115, sy, 29, 6, st % 2 === 0 ? "#687080" : "#565d6b");
    }
    // Ступенчатые пиксельные блики на стёклах + ручки-скобы
    for (let gl = 0; gl < 5; gl++) {
      px(ctx, 83 + gl * 3, 54 + gl * 10, 5, 10, "rgba(255, 255, 255, 0.38)");
      px(ctx, 118 + gl * 3, 54 + gl * 10, 5, 10, "rgba(255, 255, 255, 0.34)");
    }
    px(ctx, 103, 84, 3, 20, "#eef4fc");
    px(ctx, 118, 84, 3, 20, "#eef4fc");
    // Придверный резиновый коврик у входа
    if (PK) {
      PK.carpet(ctx, 76, 138, 72, 22, { base: "#363a45", border: "#d95b22", out: "#22252e" }, 2);
    }
    // Световой короб «ВЫХОД» (текст рисует CrispText)
    px(ctx, 84, 27, 56, 17, "#163824");
    px(ctx, 86, 29, 52, 13, "#25ad5c");
    px(ctx, 88, 30, 48, 3, "#5ce08e");
    // Пожарный извещатель справа от двери
    px(ctx, 156, 88, 12, 14, "#3b1c20");
    px(ctx, 158, 90, 8, 10, "#d92b32");
    px(ctx, 160, 93, 4, 4, "#fff5f5");

    // 4 матовые стеклянные двери раздевалок с металлическими отбойниками и бейджами
    [212, 274, 412, 466].forEach((dx, idx) => {
      px(ctx, dx - 3, 44, 48, 92, "#323742");
      px(ctx, dx, 47, 42, 89, "#7d8594");
      px(ctx, dx + 2, 49, 38, 2, "#aeb7c7");
      px(ctx, dx + 5, 53, 32, 72, "#c6d6e3");
      px(ctx, dx + 7, 55, 11, 68, "#dfeef7");
      px(ctx, dx + 24, 55, 11, 68, "#aac0d1");
      // Матовые горизонтальные полосы стекла
      for (let my = 66; my <= 106; my += 10) {
        px(ctx, dx + 7, my, 28, 3, "#eef7fc");
      }
      // Табличка на двери
      px(ctx, dx + 16, 58, 10, 8, idx % 2 === 0 ? "#d95b22" : "#2c6ec2");
      px(ctx, dx + 19, 60, 4, 4, "#ffffff");
      // Нижний стальной отбойник + ручка
      px(ctx, dx + 4, 126, 34, 8, "#949ead");
      px(ctx, dx + 6, 127, 30, 2, "#cfd8e6");
      px(ctx, dx + 31, 86, 5, 16, "#2c313d");
      px(ctx, dx + 32, 88, 3, 12, "#eef4fc");
    });

    // Яркая абстрактная картина в деревянно-золотистой галерейной раме (astron_in_1)
    px(ctx, 343, 42, 48, 80, "rgba(28, 22, 32, 0.34)");
    px(ctx, 338, 37, 50, 82, "#3b2316");
    px(ctx, 340, 39, 46, 78, "#b88746");
    px(ctx, 342, 41, 42, 74, "#2c221e");
    const artRows = [
      "bbbbbbbwwwwr",
      "bbbbbwwwrrrr",
      "bbbbwwrrrrgg",
      "bbbwwrrggggg",
      "bbwwrrggwwbb",
      "bwwrrggwbbbr",
      "wwrrggwbbwrr",
      "wrrggwbbwrrg",
      "rrggwbbwrrgg",
      "rggwwwrrrggg",
      "gggggrrrgggg",
      "rrrrrrrggggg",
      "rrrrggggggbb",
      "rrrrrrrrbbbb",
      "bbbrrrrrrbbb",
      "bbbbbrrrrrbb",
      "bbbbbbbrrrrr",
    ];
    const artPal = { b: "#215a9e", w: "#f2f7ff", r: "#d42635", g: "#f2be38" };
    for (let r = 0; r < artRows.length; r++) {
      for (let col = 0; col < artRows[r].length; col++) {
        px(ctx, 344 + col * 3, 43 + r * 4, 3, 4, artPal[artRows[r][col]]);
      }
    }

    // Парные постеры в рамах справа от дверей
    [515, 536].forEach((ax, idx) => {
      px(ctx, ax - 1, 55, 19, 33, "rgba(28, 22, 32, 0.28)");
      px(ctx, ax - 2, 53, 18, 32, "#382419");
      px(ctx, ax, 55, 14, 28, "#f2ede4");
      px(ctx, ax + 2, 57, 10, 24, "#1e4273");
      px(ctx, ax + 3, 60 + idx * 2, 8, 10, "#52aceb");
      px(ctx, ax + 4, 63 + idx * 2, 5, 4, "#f5ca52");
      px(ctx, ax + 5, 73, 5, 5, "#d62d3e");
    });

    // Центральная северная стена тренажёрного зала: лофтовая графитовая кирпичная кладка Stardew/Terraria!
    if (PK && PK.brickWall) {
      PK.brickWall(ctx, 560, 34, 354, 92, {
        out: "#1e222c",
        base: "#313745",
        shade: "#282d39",
        hi: "#3f4657",
        mortar: "#20242e",
      }, 2);
    } else {
      px(ctx, 560, 34, 354, 92, "#2e3340");
    }
    px(ctx, 560, 34, 354, 6, "#1f232e");
    px(ctx, 560, 124, 354, 12, "#1c202a");
    px(ctx, 560, 124, 354, 2, "#454d61");

    // Мотивационный постер в раме слева от зеркала
    px(ctx, 571, 49, 34, 44, "rgba(16, 18, 26, 0.42)");
    px(ctx, 569, 47, 34, 44, "#232836");
    px(ctx, 571, 49, 30, 40, "#4c566e");
    px(ctx, 573, 51, 26, 36, "#1d4678");
    px(ctx, 576, 55, 20, 14, "#59b8f5");
    px(ctx, 580, 59, 12, 6, "#eef7ff");
    px(ctx, 576, 73, 18, 10, "#d93b4b");
    px(ctx, 578, 75, 10, 3, "#ff9aa4");

    // Правая северная стена (Студия групповых программ): тёплые дубовые акустические рейки Stardew!
    px(ctx, 928, 34, 392, 92, "#735030");
    for (let wx = 930; wx < 1318; wx += 10) {
      px(ctx, wx, 34, 6, 92, "#b88954");
      px(ctx, wx, 34, 2, 92, "#d9ad77");
      px(ctx, wx + 5, 34, 1, 92, "#8f653b");
    }
    px(ctx, 928, 34, 392, 6, "#543920");
    px(ctx, 928, 124, 392, 12, "#4f351e");
    px(ctx, 928, 124, 392, 2, "#9c6f44");

    // Наружный периметр стен (3D срез стены в стиле Stardew с внутренним молдингом)
    px(ctx, 0, 0, 40, 680, "#1c202b");
    px(ctx, 1320, 0, 40, 680, "#1c202b");
    px(ctx, 0, 640, 1360, 40, "#1c202b");
    px(ctx, 6, 6, 28, 668, "#272c3b");
    px(ctx, 1326, 6, 28, 668, "#272c3b");
    px(ctx, 6, 646, 1348, 28, "#272c3b");
    px(ctx, 34, 0, 6, 644, "#3b4254");
    px(ctx, 38, 0, 2, 640, "#5c657d");
    px(ctx, 1320, 0, 6, 644, "#3b4254");
    px(ctx, 1320, 0, 2, 640, "#5c657d");
    px(ctx, 34, 640, 1292, 6, "#3b4254");
    px(ctx, 38, 640, 1284, 2, "#5c657d");

    // Западные высокие окна + ребристая чугунная батарея отопления
    [174, 284].forEach((wy) => {
      px(ctx, 20, wy - 3, 20, 78, "#252b38");
      px(ctx, 24, wy, 16, 72, "#dde5f0");
      px(ctx, 26, wy + 2, 12, 68, "#8cc4eb");
      px(ctx, 28, wy + 6, 4, 58, "#e3f5ff");
      px(ctx, 26, wy + 35, 12, 3, "#dde5f0");
    });
    px(ctx, 40, 292, 15, 62, "#6b7385");
    for (let ry = 295; ry <= 349; ry += 6) {
      px(ctx, 42, ry, 11, 4, "#e6ecf5");
      px(ctx, 43, ry, 9, 2, "#ffffff");
    }

    // Большие южные панорамные окна за кардио-зоной
    for (let wx = 572; wx <= 824; wx += 84) {
      px(ctx, wx - 3, 641, 72, 24, "#222734");
      px(ctx, wx, 643, 66, 20, "#d4dce8");
      px(ctx, wx + 2, 645, 30, 16, "#75b5e0");
      px(ctx, wx + 34, 645, 30, 16, "#75b5e0");
      px(ctx, wx + 5, 647, 14, 10, "#cbeaff");
      px(ctx, wx + 37, 647, 14, 10, "#cbeaff");
    }

    // Восточное ростовое зеркало в зоне свободных весов с креплениями
    px(ctx, 1306, 348, 14, 268, "#222736");
    px(ctx, 1308, 352, 12, 260, "#6c86a3");
    px(ctx, 1310, 356, 6, 252, "#97b7d6");
    px(ctx, 1312, 362, 3, 240, "#d2e9ff");
    for (let my = 380; my < 590; my += 64) {
      px(ctx, 1308, my, 12, 2, "#d8ebfa");
    }

    // Латунно-дубовый порог входа в студию на полу (сама дубовая перегородка рисуется в Y-сортировке!)
    px(ctx, 913, 210, 14, 86, "#cfa572");
    px(ctx, 916, 210, 8, 86, "#ebd0a7");
    px(ctx, 909, 210, 4, 86, "rgba(38, 24, 14, 0.24)");

    // Мягкая двухступенчатая тень от северной стены
    px(ctx, 40, 136, 1280, 6, "rgba(22, 24, 36, 0.28)");
    px(ctx, 40, 142, 1280, 6, "rgba(22, 24, 36, 0.13)");

    return c;
  }

  const GYM_ROOM = {
    id: "gym",
    title: "АСТРОН • ВНУТРИ",
    w: 1360,
    h: 680,
    spawnX: 112,
    spawnY: 172,
    floorColor: "#504e4c",
    bgColor: "#171b24",
    labels: [
      { x: 112, y: 39, text: "ВЫХОД", color: "#ffffff", size: 12, outline: "#113d22" },
    ],

    colliders: [
      { x: 0, y: 0, w: 1360, h: 136 },
      { x: 0, y: 0, w: 40, h: 680 },
      { x: 1320, y: 0, w: 40, h: 680 },
      { x: 0, y: 640, w: 1360, h: 40 },
      { x: 40, y: 215, w: 30, h: 150 },
      // Две тумбы-разделители слева: покрывают и верхнюю деревянную раму, и алую банкетку!
      { x: 160, y: 198, w: 56, h: 56 },
      { x: 160, y: 316, w: 56, h: 54 },
      { x: 300, y: 224, w: 168, h: 86 },
      // Фитнес-бар сдвинут чуть севернее (y=446), чтобы перед каменным фасадом (y=546..640) был просторный подход!
      { x: 94, y: 432, w: 328, h: 114 },
      { x: 642, y: 142, w: 106, h: 52 },
      { x: 602, y: 304, w: 120, h: 66 },
      { x: 758, y: 304, w: 120, h: 66 },
      { x: 602, y: 416, w: 56, h: 58 },
      { x: 676, y: 432, w: 38, h: 38 },
      { x: 560, y: 556, w: 295, h: 68 },
      { x: 952, y: 402, w: 52, h: 72 },
      { x: 1020, y: 364, w: 34, h: 42 },
      // Силовая рама с учётом выступающих цветных блинов штанги (x=1135..1311)!
      { x: 1134, y: 374, w: 178, h: 82 },
      { x: 1132, y: 526, w: 158, h: 76 },
      { x: 912, y: 136, w: 16, h: 74 },
      { x: 912, y: 296, w: 16, h: 36 },
      { x: 912, y: 316, w: 408, h: 16 },
      { x: 1188, y: 140, w: 128, h: 52 },
      { x: 1292, y: 202, w: 28, h: 98 },
      // Портативная колонка и два фитбола в студии
      { x: 952, y: 142, w: 28, h: 34 },
      { x: 1202, y: 268, w: 66, h: 28 },
    ],

    interactables: [
      {
        id: "gym_exit",
        kind: "exit",
        x: 112,
        y: 152,
        radius: 52,
        badge: "ВЫХОД",
        title: "Выйти на ул. Йывана Кырли",
        actionText: "ВЫЙТИ",
      },
      {
        id: "gym_reception",
        kind: "minigame",
        gameId: "bar",
        shortLabel: "БИТ-ШЕЙКЕР",
        x: 265,
        y: 572,
        radius: 70,
        badge: "ФИТНЕС-БАР · БИТ-ШЕЙКЕР",
        title: "Смешать вкусные коктейли вдвоём",
        actionText: "СМЕШАТЬ",
      },
      {
        id: "gym_lounge",
        kind: "gym_lounge",
        shortLabel: "ДИВАНЫ",
        x: 384,
        y: 332,
        radius: 60,
        badge: "ЛАУНЖ-ЗОНА",
        title: "Присесть вдвоём на красные диваны со смузи",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "gym_mirror_calendar",
        kind: "calendar",
        shortLabel: "ЗЕРКАЛО",
        x: 785,
        y: 212,
        radius: 70,
        badge: "НАШЕ ЗЕРКАЛО",
        title: "Открыть воспоминания августа",
        actionText: "ОТКРЫТЬ",
      },
      {
        id: "gym_rack",
        kind: "minigame",
        gameId: "kettlebell",
        shortLabel: "ГИРЯ",
        x: 695,
        y: 218,
        radius: 58,
        badge: "ЗЕЛЁНАЯ ГИРЯ",
        title: "Помахать той самой гирей с фото",
        actionText: "МАХИ",
      },
      {
        id: "gym_true",
        kind: "minigame",
        gameId: "true_machine",
        shortLabel: "ЖИМ НОГАМИ",
        x: 622,
        y: 492,
        radius: 64,
        badge: "ЖИМ НОГАМИ 45°",
        title: "Сделать подход на жиме ногами",
        actionText: "ЖАТЬ",
      },
      {
        id: "gym_treadmill",
        kind: "minigame",
        gameId: "treadmill",
        shortLabel: "БЕГ",
        x: 726,
        y: 538,
        radius: 66,
        badge: "БЕГОВАЯ ДОРОЖКА",
        title: "Пробежать 100 м на кардио",
        actionText: "БЕЖАТЬ",
      },
      {
        id: "gym_freeweights",
        kind: "minigame",
        gameId: "bench",
        shortLabel: "ЖИМ",
        x: 1148,
        y: 514,
        radius: 74,
        badge: "ЖИМ ЛЁЖА",
        title: "Выжать штангу 5 раз под твоим присмотром",
        actionText: "ЖАТЬ",
      },
      {
        id: "gym_studio",
        kind: "gym_studio",
        shortLabel: "СТУДИЯ",
        x: 1068,
        y: 238,
        radius: 66,
        badge: "ЗАЛ ГРУППОВЫХ ПРОГРАММ",
        title: "Потянуться и потанцевать вдвоём у зеркала",
        actionText: "РАСТЯЖКА",
      },
    ],

    drawBackground(ctx, t, player, drawMirrorScene) {
      if (!gymStaticCanvas) gymStaticCanvas = buildGymStaticLayer(this);

      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(gymStaticCanvas, 0, 0);

      // Мягкие световые пятна на полу СТРОГО в нижнем слое (под мебелью, тренажёрами и героями!)
      const floorPools = [
        { x: 268, y: 224, rx: 86, ry: 46 },
        { x: 468, y: 218, rx: 84, ry: 46 },
        { x: 760, y: 232, rx: 94, ry: 52 },
        { x: 1090, y: 468, rx: 98, ry: 54 },
        { x: 1036, y: 204, rx: 60, ry: 34 },
        { x: 1176, y: 204, rx: 60, ry: 34 },
      ];
      floorPools.forEach((fp, idx) => {
        const pulse = 0.9 + 0.1 * Math.sin(t * 2.2 + idx);
        pixelLightPool(ctx, fp.x, fp.y, fp.rx, fp.ry, "255, 246, 214", 0.11 * pulse);
      });

      // Разложенные мягкие коврики для йоги и растяжки на паркете студии (под ногами!)
      this.drawStudioMats(ctx);

      // Жёлтые петли TRX с анкерным креплением и рукоятками
      const trxSway = Math.round(Math.sin(t * 2.1) * 2);
      px(ctx, 613, 34, 14, 6, "#252b38");
      px(ctx, 617, 36, 6, 3, "#f2c94c");
      px(ctx, 614 + Math.round(trxSway * 0.5), 40, 4, 58, "#c79216");
      px(ctx, 622 - Math.round(trxSway * 0.5), 40, 4, 58, "#c79216");
      px(ctx, 614 + Math.round(trxSway * 0.5), 40, 2, 56, "#ffe46b");
      px(ctx, 622 - Math.round(trxSway * 0.5), 40, 2, 56, "#ffe46b");
      px(ctx, 611 + trxSway, 96, 9, 8, "#222736");
      px(ctx, 620 - trxSway, 96, 9, 8, "#222736");
      px(ctx, 613 + trxSway, 98, 5, 2, "#58637a");
      px(ctx, 622 - trxSway, 98, 5, 2, "#58637a");

      // Большие настенные зеркала с честным живым отражением Миши, Даши (включая gymLive/студию!) и NPC
      this.drawMirrorPanel(ctx, 640, 36, 260, 98, t, player, drawMirrorScene, 0);
      this.drawMirrorPanel(ctx, 944, 38, 232, 94, t, player, drawMirrorScene, 1.5);

      // Тикающие пиксельные настенные часы над проходом в студию
      pixelDisc(ctx, 932, 64, 11, 11, "#262c3b", 1);
      pixelDisc(ctx, 932, 64, 9, 9, "#f5f1e6", 1);
      px(ctx, 931, 56, 2, 2, "#8c6239");
      px(ctx, 931, 70, 2, 2, "#8c6239");
      px(ctx, 924, 63, 2, 2, "#8c6239");
      px(ctx, 938, 63, 2, 2, "#8c6239");
      px(ctx, 931, 63, 2, 2, "#262c3b");
      px(ctx, 931 + Math.round(Math.cos(t * 2.4) * 5), 63 + Math.round(Math.sin(t * 2.4) * 5), 2, 2, "#d93b4b");
      px(ctx, 931 + Math.round(Math.cos(t * 0.4) * 4), 63 + Math.round(Math.sin(t * 0.4) * 4), 2, 2, "#262c3b");
    },

    getDepthObjects(t, player, opts) {
      const o = opts || {};
      const list = [];
      const self = this;

      // Зона 1: Вестибюль
      list.push({ y: 360, draw: (c) => self.drawCoatRack(c, 42, 218) });
      list.push({ y: 252, draw: (c) => self.drawMirrorBenchDivider(c, 162, 200, t) });
      list.push({ y: 368, draw: (c) => self.drawMirrorBenchDivider(c, 162, 318, t + 1) });

      // Зона 2: Лаунж с красными диванами и каменная стойка бара (фасад смотрит на юг y=544!)
      list.push({
        y: 300,
        draw: (c) => {
          const sitting = Boolean(o.worldPose && o.worldPose.kind === "gym_lounge_sit");
          self.drawLoungeSofas(c, 300, 224, t, sitting);
        },
      });
      list.push({ y: 544, draw: (c) => self.drawAstronReception(c, 96, 446, t, player) });

      // Зона 3: Центральный зал — пустые тренажёры НЕ двигаются сами по себе, а оживают только под NPC!
      const hasNpcs = !o.hideNpcs;
      list.push({ y: 196, draw: (c) => self.drawKettlebellRack(c, 642, 134, t) });
      list.push({ y: 364, draw: (c) => self.drawLatPulldown(c, 606, 306, t, hasNpcs) });
      list.push({ y: 364, draw: (c) => self.drawPecDeck(c, 668, 306, t + 0.8, hasNpcs) });
      list.push({ y: 364, draw: (c) => self.drawSeatedRow(c, 762, 306, t + 1.6, hasNpcs) });
      list.push({ y: 364, draw: (c) => self.drawHackSquat(c, 824, 306, t + 2.4, false) });
      list.push({ y: 476, draw: (c) => self.drawLegPress(c, 606, 418, t + 0.4) });

      // Дубовая тумба с полотенцем и бутылкой воды
      list.push({
        y: 470,
        draw: (c) => {
          drawRoomShadow(c, 695, 469, 20, 5);
          px(c, 676, 432, 38, 38, "#3d2415");
          px(c, 678, 434, 34, 12, "#cc965e");
          px(c, 680, 435, 30, 3, "#ebbf8a");
          px(c, 678, 446, 34, 22, "#965e38");
          px(c, 680, 449, 30, 8, "#7d4c2a");
          px(c, 693, 452, 4, 2, "#f2c94c");
          px(c, 681, 437, 11, 6, "#dfe7f2");
          px(c, 682, 438, 9, 3, "#ffffff");
          px(c, 696, 434, 8, 12, "#1f3e6e");
          px(c, 697, 436, 6, 9, "#4696eb");
          px(c, 698, 437, 2, 7, "#bfe5ff");
          px(c, 697, 433, 6, 3, "#e3641e");
        },
      });

      // 5 беговых дорожек: бежит №1 (под NPC) и №3 (когда бежит Даша), остальные спокойно выключены!
      for (let i = 0; i < 5; i++) {
        const idx = i;
        const tmActive = (idx === 0 && hasNpcs) || (idx === 2 && window.__gymActive === "treadmill");
        list.push({ y: 618, draw: (c) => self.drawTreadmill(c, 566 + idx * 56, 558, t + idx * 0.7, tmActive) });
      }

      // Зона 4: Свободные веса
      list.push({ y: 472, draw: (c) => self.drawFixedBarbellRack(c, 954, 404) });
      list.push({
        y: 405,
        draw: (c) => {
          drawRoomShadow(c, 1039, 403, 24, 6);
          px(c, 1021, 361, 24, 44, "#1c202c");
          px(c, 1023, 363, 20, 40, "#2f3647");
          px(c, 1025, 363, 6, 40, "#49536b");
          px(c, 1026, 363, 2, 40, "#7582a1");
          for (let step = 0; step < 38; step += 3) {
            px(c, 1029 - step, 372 - step, 8, 6, "#1c202c");
            px(c, 1030 - step, 373 - step, 6, 4, "#3b4357");
            px(c, 1031 - step, 373 - step, 3, 2, "#6a7694");
          }
          px(c, 1042, 377, 16, 27, "#202533");
          px(c, 1044, 383, 12, 19, "#9aa6ba");
          px(c, 1045, 384, 5, 17, "#dce5f2");
          px(c, 1047, 384, 2, 17, "#ffffff");
          px(c, 1044, 379, 12, 4, "#353c4d");
          px(c, 1047, 380, 6, 2, "#1a1e28");
        },
      });
      list.push({ y: 456, draw: (c) => self.drawPowerRack(c, 1152, 374) });
      list.push({ y: 586, draw: (c) => self.drawBenchPress(c, 1138, 528) });

      // Зона 5: Обжитая деревянная студия (стойка дисков, колонка, шведская стенка, фитболы, дубовая перегородка — раздельные Y!)
      list.push({ y: 174, draw: (c) => self.drawStudioSpeaker(c, t) });
      list.push({ y: 186, draw: (c) => self.drawStudioRacks(c, 1190, 140) });
      list.push({ y: 294, draw: (c) => self.drawStudioFitballs(c) });
      list.push({ y: 300, draw: (c) => self.drawStudioWallBars(c, 1294, 200) });
      // Дубовые стены-перегородки студии в честной Y-сортировке!
      list.push({
        y: 210,
        draw: (c) => {
          px(c, 910, 136, 20, 76, "#472e1a");
          px(c, 912, 136, 16, 74, "#ad7e4e");
          px(c, 914, 136, 4, 72, "#d9ab76");
        },
      });
      list.push({
        y: 332,
        draw: (c) => {
          px(c, 910, 294, 20, 40, "#472e1a");
          px(c, 910, 314, 410, 20, "#472e1a");
          px(c, 912, 296, 16, 36, "#ad7e4e");
          px(c, 912, 316, 406, 16, "#ad7e4e");
          px(c, 914, 298, 4, 32, "#d9ab76");
          px(c, 914, 318, 402, 4, "#d9ab76");
          px(c, 914, 328, 402, 3, "#7d5630");
        },
      });

      // 5 живых NPC-спортсменов «Астрона» (3 на свободных тренажёрах, 1 на беговой дорожке №1, 1 в студии!)
      if (!o.hideNpcs) {
        this.pushGymNpcObjects(list, t);
      }

      return list;
    },

    drawStudioMats(ctx) {
      // Три уютных коврика для йоги и парной растяжки на паркете студии
      const mats = [
        { x: 992, y: 214, w: 62, h: 34, out: "#5c2038", fill: "#db5a86", hi: "#ff99ba" },
        { x: 1068, y: 214, w: 62, h: 34, out: "#1a4a44", fill: "#38a898", hi: "#78e0cf" },
        { x: 1134, y: 212, w: 52, h: 32, out: "#33285c", fill: "#6f59bd", hi: "#a894f0" },
      ];
      mats.forEach((m) => {
        px(ctx, m.x - 1, m.y - 1, m.w + 2, m.h + 2, m.out);
        px(ctx, m.x, m.y, m.w, m.h, m.fill);
        px(ctx, m.x + 2, m.y + 2, m.w - 4, 3, m.hi);
        for (let rx = m.x + 8; rx < m.x + m.w - 6; rx += 10) {
          px(ctx, rx, m.y + 6, 2, m.h - 10, "rgba(255,255,255,0.16)");
        }
      });
    },

    drawStudioWallBars(ctx, x, y) {
      // Шведская стенка у восточной стены студии
      drawRoomShadow(ctx, x + 10, y + 98, 12, 4);
      px(ctx, x, y, 22, 98, "#452916");
      px(ctx, x + 2, y + 2, 5, 94, "#b8824f");
      px(ctx, x + 15, y + 2, 5, 94, "#b8824f");
      px(ctx, x + 3, y + 2, 2, 94, "#e0b07b");
      px(ctx, x + 16, y + 2, 2, 94, "#e0b07b");
      for (let ry = y + 8; ry <= y + 88; ry += 12) {
        px(ctx, x + 5, ry, 12, 4, "#3b2314");
        px(ctx, x + 6, ry + 1, 10, 2, "#d9a46c");
      }
    },

    drawStudioFitballs(ctx) {
      // Два ярких гимнастических мяча (фитболы) в углу студии (yBase = 294)
      drawRoomShadow(ctx, 1252, 294, 14, 5);
      pixelDisc(ctx, 1252, 280, 14, 13, "#6b1f3b", 2);
      pixelDisc(ctx, 1252, 280, 12, 11, "#e85486", 2);
      pixelDisc(ctx, 1248, 276, 6, 5, "#ff99bc", 2);
      px(ctx, 1245, 273, 4, 3, "#fff0f6");

      drawRoomShadow(ctx, 1216, 294, 12, 4);
      pixelDisc(ctx, 1216, 283, 11, 10, "#194a59", 2);
      pixelDisc(ctx, 1216, 283, 9, 8, "#38b2cc", 2);
      pixelDisc(ctx, 1213, 280, 4, 3, "#9ce8f7", 2);
    },

    drawStudioSpeaker(ctx, t) {
      // Портативная Bluetooth-колонка у северной стены студии (954, 144..174, отдельный yBase = 174!)
      drawRoomShadow(ctx, 966, 174, 14, 4);
      px(ctx, 954, 144, 24, 30, "#1d2230");
      px(ctx, 956, 146, 20, 26, "#31384a");
      px(ctx, 958, 148, 16, 10, "#1a1e29");
      const eq = Math.round((Math.sin(t * 7) * 0.5 + 0.5) * 4);
      px(ctx, 960, 154 - eq, 3, 3 + eq, "#38d9a9");
      px(ctx, 965, 152 - (4 - eq), 3, 5 + (4 - eq), "#ffe066");
      px(ctx, 970, 154 - Math.round(eq * 0.6), 3, 3 + Math.round(eq * 0.6), "#ff6b9d");
      pixelDisc(ctx, 966, 165, 5, 5, "#1a1e29", 1);
      pixelDisc(ctx, 966, 165, 3, 3, "#58637a", 1);
    },

    drawGymLoungeSit(ctx, t) {
      const S = window.PixelSprites;
      if (!S || !S.drawSitLieCharacter) return;
      // Даша и Миша уютно сидят на красном диване лаунжа за мраморным столиком с кофе!
      S.drawSitLieCharacter(ctx, "dasha", "sit", 320, 260, 2.1, "summer", t);
      S.drawSitLieCharacter(ctx, "misha", "sit", 348, 260, 2.1, "summer", t);
      if (S.drawPixelHeart) {
        S.drawPixelHeart(ctx, 328, 206 + Math.round(Math.sin(t * 4.2) * 2), 2, "#ff4d6d", "#ffd0d9");
      }
    },

    drawGymStudioStretch(ctx, t) {
      const S = window.PixelSprites;
      if (!S || !S.drawCharacter) return;
      const sway = Math.round(Math.sin(t * 3.1) * 3);
      const lift = Math.round(Math.abs(Math.sin(t * 3.1)) * 2);
      drawRoomShadow(ctx, 1036 + sway, 238, 12, 4);
      drawRoomShadow(ctx, 1094 - sway, 238, 12, 4);
      S.drawCharacter(ctx, "dasha", 1036 + sway - 18, 238 - 54 - lift, 2.4, 0, "summer", false, "right", { t });
      S.drawCharacter(ctx, "misha", 1094 - sway - 18, 238 - 54 - lift, 2.4, 0, "summer", false, "left", { t });
      if (S.drawPixelHeart) {
        S.drawPixelHeart(ctx, 1059, 172 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffe07d");
      }
    },

    pushGymNpcObjects(list, t) {
      const S = window.PixelSprites;
      if (!S || !S.drawNpcCharacter) return;
      // 1. Артём на вертикальной тяге (606, 306)
      list.push({
        y: 365,
        draw: (c) => {
          const bob = Math.round((Math.sin(t * 1.6) * 0.5 + 0.5) * 2);
          S.drawNpcCharacter(c, "artem", 630, 360 + bob, 2, 0, "gym", "down", { sit: true, noShadow: true });
          if (Math.sin(t * 0.8) > 0.72) S.drawNpcBubble(c, 630, 304, "sweat", t);
        },
      });
      // 2. Вика на «Бабочке» PecDeck (668, 306)
      list.push({
        y: 365,
        draw: (c) => {
          const bob = Math.round(Math.sin(t * 1.8) * 1);
          S.drawNpcCharacter(c, "vika", 692, 358 + bob, 2, 0, "gym", "down", { sit: true, noShadow: true });
        },
      });
      // 3. Денис на горизонтальной тяге сидя (762, 306)
      list.push({
        y: 365,
        draw: (c) => {
          const pull = Math.round((Math.sin(t * 1.7) * 0.5 + 0.5) * 2);
          S.drawNpcCharacter(c, "denis", 776 - pull, 358, 2, 0, "gym", "right", { sit: true, noShadow: true });
        },
      });
      // 4. Полина бежит на беговой дорожке №1 (566, 558)
      list.push({
        y: 620,
        draw: (c) => {
          const runF = (Math.floor(t * 8) % 2) + 1;
          const hop = Math.floor(t * 16) % 2;
          S.drawNpcCharacter(c, "polina", 588, 594 - hop, 2, runF, "gym", "down", { noShadow: true });
        },
      });
      // 5. Катя занимается растяжкой на коврике в студии (1154, 232) — целиком отражается в зеркале студии!
      list.push({
        y: 232,
        draw: (c) => {
          const sway = Math.round(Math.sin(t * 2.2) * 2);
          const dir = Math.sin(t * 0.45) > 0 ? "up" : "left";
          S.drawNpcCharacter(c, "katya", 1154 + sway, 232, 2, 0, "gym", dir);
          if (Math.sin(t * 0.7 + 1.2) > 0.65) S.drawNpcBubble(c, 1154 + sway, 174, "music", t);
        },
      });
    },

    drawOverlay(ctx, t) {
      // Потолочные LED-кольца подняты строго в верхнюю потолочную полосу (НИКОГДА не режут зеркала, двери, героев и шкалы!)
      const rings = [
        { x: 268, y: 22, rx: 40, ry: 8 },
        { x: 468, y: 22, rx: 40, ry: 8 },
        { x: 760, y: 22, rx: 46, ry: 9 },
      ];
      rings.forEach((r, idx) => {
        const pulse = 0.9 + 0.1 * Math.sin(t * 2.2 + idx);
        pixelRing(ctx, r.x, r.y, r.rx + 3, r.ry + 3, 10, 6, `rgba(255, 244, 206, ${(0.20 * pulse).toFixed(3)})`, 2);
        pixelRing(ctx, r.x, r.y - 2, r.rx, r.ry, 5, 3, "#3a4154", 2);
        pixelRing(ctx, r.x, r.y, r.rx, r.ry, 5, 3, "#ffeeb8", 2);
        pixelRing(ctx, r.x, r.y, r.rx - 2, r.ry - 1, 3, 2, "#fffef7", 2);
      });

      // Потолочные LED-плафоны студии (строго над зеркалом студии y=20, не перекрывают отражение!)
      [1036, 1176].forEach((dx, i) => {
        const p = 0.88 + 0.12 * Math.sin(t * 2 + i);
        pixelDisc(ctx, dx, 20, 22, 6, `rgba(255, 245, 210, ${(0.22 * p).toFixed(3)})`, 2);
        pixelDisc(ctx, dx, 19, 18, 5, "#3e4659", 2);
        pixelDisc(ctx, dx, 20, 16, 4, "#ffefb8", 2);
        pixelDisc(ctx, dx, 20, 12, 3, "#fffef7", 2);
      });

      // Тёплые золотистые пылинки в лучах ламп
      DUST_MOTES.forEach((m) => {
        const mx = Math.round((m.x + Math.sin(t * 0.7 + m.phase) * 14) / 2) * 2;
        const my = Math.round((((m.y - t * m.speed) % 480 + 480) % 480 + 120) / 2) * 2;
        const alpha = 0.14 + 0.14 * Math.sin(t * 2.5 + m.phase);
        px(ctx, mx, my, m.r * 2, m.r * 2, `rgba(255, 246, 214, ${alpha.toFixed(2)})`);
      });

      // Золотая прыгающая стрелка над выходом из «Астрона», как только пройдены все 5 тренажёров!
      if (window.__gymAllDone && !window.__gymActive) {
        const bob = Math.round(Math.sin(t * 5.6) * 4);
        drawRoomTargetDownArrow(ctx, 112, 134 + bob);
      }
    },

    drawMirrorPanel(ctx, x, y, w, h, t, player, drawMirrorScene, sweepOff) {
      // Металлическая рама зеркала с угловыми кронштейнами и заклёпками
      px(ctx, x - 4, y - 4, w + 8, h + 8, "#1f2430");
      px(ctx, x - 2, y - 2, w + 4, h + 4, "#4b556b");
      px(ctx, x - 2, y - 2, w + 4, 2, "#7e8ba6");

      // Многослойная пиксельная глубина отражения зала
      px(ctx, x, y, w, h, "#5b7087");
      px(ctx, x, y + 10, w, h - 22, "#738ca6");
      px(ctx, x, y + 22, w, 28, "#8ba6c2");
      px(ctx, x, y + h - 12, w, 12, "#4c5d70");
      for (let lx = x + 28; lx < x + w - 36; lx += 74) {
        px(ctx, lx, y + 5, 28, 3, "#d9ecff");
        px(ctx, lx + 4, y + 6, 20, 2, "#ffffff");
      }

      const sweepX = Math.round((x + (((t + (sweepOff || 0)) * 40) % (w + 90)) - 45) / 2) * 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      for (let sy = 0; sy < h; sy += 4) {
        const bx = sweepX - Math.floor(sy * 0.35);
        px(ctx, bx, y + sy, 18, 4, "rgba(255, 255, 255, 0.16)");
        px(ctx, bx + 22, y + sy, 6, 4, "rgba(255, 255, 255, 0.10)");
      }

      // Честный заземлённый расчёт высоты отражения (ноги никогда не улетают в потолок и макушка не режется рамой!)
      const calcReflY = (worldY) => {
        const distNorm = Math.max(0, Math.min(1, (worldY - 155) / 185));
        return Math.round(y + h - 4 - distNorm * 12);
      };

      // 1. Отражаем NPC студии в зеркале студии — синхронно по реальному t и реальному dir (0 противофазы!)
      const S = window.PixelSprites;
      if (S && S.drawNpcCharacter && x > 900) {
        ctx.globalAlpha = 0.56;
        const sway = Math.round(Math.sin(t * 2.2) * 2);
        const katyaDir = Math.sin(t * 0.45) > 0 ? "up" : "left";
        const katyaReflDir = katyaDir === "up" ? "down" : "left";
        S.drawNpcCharacter(ctx, "katya", 1154 + sway, calcReflY(232), 2, 0, "gym", katyaReflDir, { noShadow: true });
      }

      // 2. Отражаем Мишу и Дашу (включая живую позу тренировки gymLive у гири с фиксированным якорем и растяжку в студии!)
      const isKbHere = window.__gymActive === "kettlebell" && x < 900;
      const inBounds = player && player.x > x - 18 && player.x < x + w + 18 && player.y < 330;
      if (drawMirrorScene && (isKbHere || inBounds)) {
        ctx.globalAlpha = 0.64;
        const rx0 = isKbHere ? 709 : player.x;
        const ry0 = isKbHere ? calcReflY(228) : calcReflY(player.y);
        drawMirrorScene(ctx, rx0, ry0, x, y, w, h, t);
      }
      ctx.restore();

      // Стыки зеркальных полотен и хромированные держатели
      const s1 = x + Math.floor(w / 3);
      const s2 = x + Math.floor((w * 2) / 3);
      px(ctx, s1, y, 2, h, "rgba(225, 240, 255, 0.36)");
      px(ctx, s2, y, 2, h, "rgba(225, 240, 255, 0.36)");
      [x + 6, s1 - 2, s2 - 2, x + w - 10].forEach((cx) => {
        px(ctx, cx, y, 4, 3, "#cfd8e6");
        px(ctx, cx, y + h - 3, 4, 3, "#aeb8c9");
      });
    },

    drawCoatRack(ctx, x, y) {
      drawRoomShadow(ctx, x + 14, y + 144, 15, 5);
      px(ctx, x + 2, y, 22, 144, "#3b2416");
      px(ctx, x + 4, y + 2, 18, 140, "#754a2b");
      px(ctx, x + 5, y + 2, 5, 140, "#9e6840");
      const coatCols = [
        ["#253b5e", "#3d5e91"],
        ["#7d2238", "#b33956"],
        ["#364054", "#54627d"],
        ["#2e5945", "#49876b"],
      ];
      for (let i = 0; i < 8; i++) {
        const hy = y + 10 + i * 16;
        px(ctx, x + 8, hy, 13, 2, "#cfd8e6");
        if (i % 2 === 0) {
          const [cBase, cHi] = coatCols[(i / 2) % coatCols.length];
          px(ctx, x + 9, hy + 2, 14, 12, "#1f2330");
          px(ctx, x + 10, hy + 3, 12, 10, cBase);
          px(ctx, x + 11, hy + 3, 4, 8, cHi);
        }
      }
    },

    drawMirrorBenchDivider(ctx, x, y, t) {
      drawRoomShadow(ctx, x + 26, y + 49, 26, 5);
      // Деревянно-зеркальная стойка-разделитель
      px(ctx, x - 2, y - 2, 56, 20, "#382419");
      px(ctx, x, y, 52, 16, "#8c623b");
      px(ctx, x + 2, y + 1, 48, 2, "#ba8857");
      px(ctx, x + 10, y + 3, 32, 10, "#6d8fb0");
      px(ctx, x + 12, y + 4, 28, 8, "#9ac2e6");
      px(ctx, x + 14 + Math.round((Math.sin(t) * 0.5 + 0.5) * 14), y + 4, 6, 8, "#e6f6ff");

      // Хромированные ножки банкетки
      px(ctx, x + 5, y + 40, 5, 11, "#2a303d");
      px(ctx, x + 42, y + 40, 5, 11, "#2a303d");
      px(ctx, x + 6, y + 41, 3, 9, "#cfd8e6");
      px(ctx, x + 43, y + 41, 3, 9, "#cfd8e6");

      // Пухлая стёганая кожаная банкетка цвета кармина (Stardew quilted leather!)
      px(ctx, x + 2, y + 16, 48, 28, "#45131c");
      px(ctx, x + 4, y + 18, 44, 24, "#9e1722");
      px(ctx, x + 5, y + 19, 42, 16, "#cf2331");
      px(ctx, x + 7, y + 19, 38, 5, "#f04856");
      px(ctx, x + 9, y + 20, 34, 2, "#ff8590");
      // Утяжки-пуговицы с объёмными бликами подушек
      [x + 15, x + 26, x + 37].forEach((bx) => {
        px(ctx, bx, y + 24, 2, 2, "#590e16");
        px(ctx, bx, y + 26, 2, 1, "#ff7a86");
        px(ctx, bx, y + 32, 2, 2, "#590e16");
        px(ctx, bx, y + 34, 2, 1, "#f04856");
      });
    },

    drawLoungeSofas(ctx, x, y, t, sitting) {
      // Единые пиксельные SE-тени под диванами и столиками
      drawRoomShadow(ctx, x + 33, y + 52, 34, 7);
      drawRoomShadow(ctx, x + 131, y + 52, 36, 7);

      [[x, 66], [x + 96, 70]].forEach(([sx, sw]) => {
        // Корпус дивана с тёплым бордово-сливовым контуром
        px(ctx, sx - 2, y + 6, sw + 4, 46, "#3b131b");
        px(ctx, sx - 4, y + 12, 6, 36, "#3b131b");
        px(ctx, sx + sw - 2, y + 12, 6, 36, "#3b131b");

        // Пухлая стёганая алая спинка и подлокотники с утяжками
        px(ctx, sx, y + 8, sw, 17, "#9e1622");
        px(ctx, sx + 2, y + 9, sw - 4, 12, "#d42230");
        px(ctx, sx + 4, y + 10, sw - 8, 4, "#f24957");
        px(ctx, sx + 6, y + 10, sw - 12, 2, "#ff8793");
        px(ctx, sx - 2, y + 14, 5, 32, "#b51926");
        px(ctx, sx - 1, y + 15, 3, 24, "#e33240");
        px(ctx, sx + sw - 3, y + 14, 5, 32, "#b51926");
        px(ctx, sx + sw - 2, y + 15, 3, 24, "#e33240");

        for (let tx = sx + 12; tx <= sx + sw - 14; tx += 14) {
          px(ctx, tx, y + 15, 2, 2, "#5c0d14");
          px(ctx, tx, y + 17, 2, 1, "#ff7582");
        }

        // Двухсекционное графитовое сиденье с валиком и строчкой
        const mid = sx + Math.floor(sw / 2);
        px(ctx, sx + 4, y + 25, sw - 8, 25, "#3a3f4d");
        px(ctx, sx + 5, y + 26, sw - 10, 17, "#52586b");
        px(ctx, sx + 7, y + 27, sw - 14, 5, "#6e768c");
        px(ctx, sx + 9, y + 28, sw - 18, 2, "#8992ab");
        px(ctx, mid - 1, y + 25, 2, 25, "#282c38");
        // Декоративная алая подушечка в углу дивана
        px(ctx, sx + 6, y + 23, 11, 9, "#45131c");
        px(ctx, sx + 7, y + 24, 9, 7, "#e02b3a");
        px(ctx, sx + 8, y + 25, 5, 2, "#ff8590");
      });

      // Если пара присела на диван — рисуем их ПОЗАДИ мраморного столика и монстеры!
      if (sitting) {
        this.drawGymLoungeSit(ctx, t);
      }

      // Белые мраморные круглые кофейные столики с чашечками кофе и смузи!
      [x + 28, x + 132].forEach((tx, idx) => {
        drawRoomShadow(ctx, tx, y + 72, 16, 5);
        pixelDisc(ctx, tx, y + 70, 10, 3, "#4a5263", 1);
        pixelDisc(ctx, tx, y + 70, 8, 2, "#aeb8c9", 1);
        px(ctx, tx - 3, y + 55, 6, 16, "#586175");
        px(ctx, tx - 1, y + 55, 2, 15, "#dce5f2");

        // Круглая столешница 3/4 с дубово-стальной кромкой
        pixelDisc(ctx, tx, y + 51, 16, 11, "#383e4d", 2);
        pixelDisc(ctx, tx, y + 49, 15, 10, "#cfd6e2", 2);
        pixelDisc(ctx, tx, y + 48, 13, 8, "#eef2f7", 2);
        px(ctx, tx - 8, y + 43, 10, 3, "#ffffff");

        if (idx === 0) {
          // Фарфоровая чашечка эспрессо на блюдце
          px(ctx, tx - 5, y + 46, 8, 4, "#aeb8c9");
          px(ctx, tx - 4, y + 43, 6, 5, "#ffffff");
          px(ctx, tx - 3, y + 44, 4, 2, "#6e3f24");
          px(ctx, tx + 3, y + 44, 3, 2, "#4a96eb"); // салфетка
        } else {
          // Ягодный протеиновый смузи со трубочкой
          px(ctx, tx - 3, y + 41, 6, 9, "#3b1724");
          px(ctx, tx - 2, y + 42, 4, 7, "#ff5c8a");
          px(ctx, tx - 1, y + 43, 2, 5, "#ffa6c1");
          px(ctx, tx + 1, y + 38, 2, 4, "#ffe066");
        }
      });

      // Зеркальная архитектурная колонна лаунжа
      px(ctx, x + 68, y - 2, 26, 78, "#1f2432");
      px(ctx, x + 70, y, 22, 74, "#32394a");
      px(ctx, x + 73, y + 3, 16, 68, "#6a88a8");
      px(ctx, x + 75, y + 5, 7, 64, "#97badc");
      px(ctx, x + 77, y + 9, 3, 56, "#dbf0ff");

      // Пышная тропическая монстера в терракотовом горшке
      drawPottedPlant(ctx, x + 65, y + 52, Math.sin(t * 2.2) * 1.5, true);
    },

    drawAstronReception(ctx, x, y, t, player) {
      // 1. Тёплая пиксельная LED-подсветка под цоколем каменной стойки бара (с Bayer-дизерингом!)
      const ledA = 0.30 + 0.07 * Math.sin(t * 2.8);
      px(ctx, x - 6, y + 96, 336, 12, `rgba(255, 218, 138, ${(ledA * 0.65).toFixed(3)})`);
      px(ctx, x - 10, y + 102, 344, 10, `rgba(255, 210, 120, ${(ledA * 0.32).toFixed(3)})`);
      for (let dx = x - 8; dx < x + 332; dx += 4) {
        px(ctx, dx, y + 110, 2, 2, `rgba(255, 224, 150, ${(ledA * 0.28).toFixed(3)})`);
      }
      px(ctx, x - 4, y - 4, 332, 10, `rgba(255, 236, 184, ${(ledA * 0.20).toFixed(3)})`);

      // 2. Внутренняя барная зона за стойкой (тёмный дубовый пол + задняя полка бара)
      px(ctx, x - 2, y - 2, 328, 102, "#282321");
      px(ctx, x + 2, y + 14, 320, 36, "#382c26");
      px(ctx, x + 6, y + 18, 194, 8, "#593b26");
      px(ctx, x + 6, y + 18, 194, 2, "#875c3c");

      // 3. Администратор «Астрона» за стойкой (16-bit Stardew NPC с причёской, глазами-бликами и поло!)
      const nearBar = player && Math.hypot(player.x - 265, player.y - 572) < 130;
      const bob = Math.sin(t * 3) > 0.35 ? 1 : 0;
      const waveY = nearBar ? Math.round(Math.sin(t * 10) * 3) : 0;
      const rx = x + 214;
      const ry = y + 13 - bob;
      // Тёмно-каштановая причёска с объёмом
      px(ctx, rx - 2, ry - 2, 22, 17, "#261814");
      px(ctx, rx, ry - 1, 18, 12, "#543524");
      px(ctx, rx + 2, ry, 14, 4, "#784e37");
      px(ctx, rx + 5, ry + 1, 6, 2, "#9c6a4e");
      // Лицо с румянцем, бровями и блеском в глазах
      px(ctx, rx + 1, ry + 5, 16, 12, "#f5cba8");
      px(ctx, rx + 3, ry + 5, 12, 2, "#ffe2c7");
      px(ctx, rx + 2, ry + 14, 14, 3, "#dfb08c");
      px(ctx, rx + 3, ry + 8, 3, 1, "#45291c");
      px(ctx, rx + 12, ry + 8, 3, 1, "#45291c");
      px(ctx, rx + 4, ry + 9, 2, 3, "#21181c");
      px(ctx, rx + 12, ry + 9, 2, 3, "#21181c");
      px(ctx, rx + 4, ry + 9, 1, 1, "#ffffff");
      px(ctx, rx + 12, ry + 9, 1, 1, "#ffffff");
      px(ctx, rx + 2, ry + 12, 2, 2, "#f299a6");
      px(ctx, rx + 14, ry + 12, 2, 2, "#f299a6");
      px(ctx, rx + 7, ry + 13, 4, 2, "#cc746e");
      // Фирменное оранжевое поло «Астрона» с воротничком и бейджем
      px(ctx, rx - 5, ry + 17, 28, 19, "#2a1a14");
      px(ctx, rx - 3, ry + 18, 24, 17, "#e3641e");
      px(ctx, rx - 1, ry + 18, 20, 4, "#ff8c42");
      px(ctx, rx + 5, ry + 17, 8, 4, "#fce1c9");
      px(ctx, rx + 4, ry + 18, 3, 4, "#242834");
      px(ctx, rx + 11, ry + 18, 3, 4, "#242834");
      px(ctx, rx + 13, ry + 23, 5, 3, "#fff6e6"); // бейджик
      if (nearBar) {
        px(ctx, rx + 22, ry + 8 + waveY, 7, 11, "#2a1a14");
        px(ctx, rx + 23, ry + 9 + waveY, 5, 9, "#f5cba8");
        px(ctx, rx + 24, ry + 9 + waveY, 3, 3, "#ffe2c7");
      }

      // 4. Передний фасад стойки (y + 48 .. y + 98): тёсаная сланцевая кладка ashlar + дубовые пилястры!
      drawAshlarStoneBlocks(ctx, x, y + 48, 324, 48, {
        mortar: "#2b2829",
        tones: ["#4f4b4e", "#5c585b", "#464346", "#666164"],
        hi: "#7d777a",
        sh: "#363336",
        rowH: 12,
        colW: 24,
      });
      // Дубовые вертикальные пилястры между экранами
      [x + 2, x + 84, x + 160, x + 236, x + 314].forEach((pxX) => {
        px(ctx, pxX, y + 50, 8, 46, "#3b2314");
        px(ctx, pxX + 1, y + 50, 6, 46, "#8c5934");
        px(ctx, pxX + 2, y + 50, 2, 46, "#ba7e4e");
      });
      // Нижний утопленный цоколь со светодиодной LED-лентой
      px(ctx, x, y + 95, 324, 5, "#262220");
      px(ctx, x + 2, y + 97, 320, 3, "#fff3c4");
      px(ctx, x + 6, y + 98, 312, 2, "#ffffff");

      // 5. П-образная мраморно-дубовая столешница в перспективе 3/4 (верх + бока + передний бар)
      // Верхняя мраморная планка (задняя рабочая зона)
      px(ctx, x - 2, y, 328, 15, "#36271c");
      px(ctx, x, y + 1, 324, 11, "#ebe5d8");
      px(ctx, x + 2, y + 2, 320, 3, "#fffdf7");
      px(ctx, x, y + 11, 324, 3, "#ad7645");
      // Боковые крылья стойки
      px(ctx, x - 2, y + 12, 18, 38, "#36271c");
      px(ctx, x, y + 12, 14, 36, "#dfd8ca");
      px(ctx, x + 308, y + 12, 18, 38, "#36271c");
      px(ctx, x + 310, y + 12, 14, 36, "#dfd8ca");
      // Главная передняя столешница фитнес-бара (куда подходят Миша и Даша!)
      px(ctx, x - 3, y + 40, 330, 14, "#362417");
      px(ctx, x - 1, y + 41, 326, 9, "#efe9dc");
      px(ctx, x + 2, y + 42, 320, 3, "#ffffff");
      // Мраморные прожилки на столешнице
      for (let vx = x + 18; vx < x + 306; vx += 46) {
        px(ctx, vx, y + 45, 14, 2, "#cfc7b6");
        px(ctx, vx + 8, y + 47, 10, 1, "#bfb6a4");
      }
      // Тёплая дубовая фаска столешницы + тень под свесом
      px(ctx, x - 1, y + 49, 326, 4, "#b07644");
      px(ctx, x + 1, y + 49, 322, 1, "#d99e68");
      px(ctx, x, y + 54, 324, 3, "rgba(22, 18, 24, 0.36)");

      // 6. Детализированные банки протеина, шейкеры, блендер, ваза с фруктами и букет роз!
      // Крупные банки Whey Protein слева на задней столешнице
      const jars = [
        { dx: 18, body: "#1f232e", label: "#e33b3b", cap: "#d95b22" },
        { dx: 36, body: "#202533", label: "#2c7be5", cap: "#f2c94c" },
        { dx: 54, body: "#f0ece1", label: "#2bb88a", cap: "#252936" },
      ];
      jars.forEach((jr) => {
        px(ctx, x + jr.dx - 1, y - 12, 15, 18, "#261d1a");
        px(ctx, x + jr.dx, y - 9, 13, 14, jr.body);
        px(ctx, x + jr.dx + 1, y - 6, 11, 7, jr.label);
        px(ctx, x + jr.dx + 2, y - 8, 3, 12, "rgba(255,255,255,0.28)");
        px(ctx, x + jr.dx + 1, y - 11, 11, 3, jr.cap);
      });
      // Яркие шейкеры
      [
        { dx: 76, col: "#ff5c8a", cap: "#282430" },
        { dx: 89, col: "#4599f0", cap: "#ffffff" },
      ].forEach((sh) => {
        px(ctx, x + sh.dx - 1, y - 8, 10, 14, "#261d1a");
        px(ctx, x + sh.dx, y - 5, 8, 10, sh.col);
        px(ctx, x + sh.dx + 1, y - 4, 2, 8, "rgba(255,255,255,0.45)");
        px(ctx, x + sh.dx, y - 7, 8, 3, sh.cap);
      });
      // Хромированный барный блендер для коктейлей
      px(ctx, x + 108, y - 13, 14, 19, "#242834");
      px(ctx, x + 110, y - 12, 10, 10, "#bfe3ff");
      px(ctx, x + 111, y - 8, 8, 6, "#ff99b8"); // клубничный смузи внутри
      px(ctx, x + 111, y - 11, 2, 8, "#ffffff");
      px(ctx, x + 109, y - 2, 12, 7, "#6c768c");
      px(ctx, x + 111, y - 1, 4, 5, "#dce5f2");

      // Деревянная ваза с фруктами (апельсины, зелёное яблоко, банан) на передней стойке
      px(ctx, x + 46, y + 33, 26, 10, "#3b2314");
      px(ctx, x + 49, y + 32, 7, 6, "#ff8826");
      px(ctx, x + 56, y + 31, 7, 6, "#6cc42b");
      px(ctx, x + 62, y + 33, 8, 5, "#ffd84d");
      px(ctx, x + 47, y + 37, 24, 5, "#a66d3f");
      px(ctx, x + 49, y + 38, 20, 2, "#d69c69");

      // Пышный букет алых роз в керамической вазе
      px(ctx, x + 144, y + 32, 16, 13, "#2a2230");
      px(ctx, x + 146, y + 34, 12, 10, "#dfe8f2");
      px(ctx, x + 148, y + 35, 4, 8, "#ffffff");
      px(ctx, x + 139, y + 23, 26, 12, "#1c4d29");
      px(ctx, x + 141, y + 24, 22, 10, "#2f7d44");
      [
        [141, 20, "#c91c28", "#ff7585"],
        [150, 18, "#d92330", "#ff94a1"],
        [158, 22, "#b81822", "#ff7585"],
        [146, 25, "#e02b38", "#ff94a1"],
      ].forEach(([rx0, ry0, c1, c2]) => {
        px(ctx, x + rx0, y + ry0, 8, 7, "#4d0e16");
        px(ctx, x + rx0 + 1, y + ry0 + 1, 6, 5, c1);
        px(ctx, x + rx0 + 2, y + ry0 + 2, 3, 2, c2);
      });

      // POS-терминал оплаты у администратора
      px(ctx, x + 258, y + 33, 18, 12, "#222634");
      px(ctx, x + 260, y + 35, 14, 7, "#52b4f5");
      px(ctx, x + 262, y + 36, 6, 3, "#d6f0ff");

      // 7. 4 цифровых меню-экрана на каменном фасаде стойки
      const screens = [
        { dx: 15, col: "#1d304d", accent: "#59b8f5", cup: "#ff6b8b" },
        { dx: 95, col: "#c95020", accent: "#ffe07d", cup: "#fff2c2" },
        { dx: 171, col: "#ad222b", accent: "#ffd0d9", cup: "#ffe066" },
        { dx: 247, col: "#1e3852", accent: "#7be088", cup: "#72efdd" },
      ];
      screens.forEach((sc, idx) => {
        px(ctx, x + sc.dx, y + 63, 64, 27, "#1e222e");
        px(ctx, x + sc.dx + 2, y + 65, 60, 23, "#3b4254");
        px(ctx, x + sc.dx + 3, y + 66, 58, 21, sc.col);
        // Пиксельная иконка шейкера/стакана на экране
        px(ctx, x + sc.dx + 7, y + 72, 8, 11, sc.cup);
        px(ctx, x + sc.dx + 8, y + 73, 3, 8, "#ffffff");
        px(ctx, x + sc.dx + 10, y + 69, 2, 3, sc.accent);
        // Анимированные строки меню
        const scan = Math.floor((t * 14 + idx * 11) % 20);
        px(ctx, x + sc.dx + 19, y + 70, 28, 3, sc.accent);
        px(ctx, x + sc.dx + 19, y + 76, 18 + (scan % 16), 2, "rgba(255,255,255,0.82)");
        px(ctx, x + sc.dx + 19, y + 81, 24, 2, "rgba(255,255,255,0.58)");
      });
    },

    drawLatPulldown(ctx, x, y, t, active) {
      // Вертикальная тяга верхнего блока (48×60): двигается только под спортсменом!
      const OUT = "#1d2230";
      const shift = active ? Math.round((Math.sin(t * 1.6) * 0.5 + 0.5) * 3) : 0;

      drawRoomShadow(ctx, x + 24, y + 57, 24, 5);
      // Станина с резиновыми опорами
      px(ctx, x + 1, y + 52, 8, 7, OUT);
      px(ctx, x + 39, y + 52, 8, 7, OUT);
      px(ctx, x + 3, y + 48, 42, 9, OUT);
      px(ctx, x + 5, y + 50, 38, 5, "#363e52");
      px(ctx, x + 5, y + 50, 38, 2, "#6a7694");

      // Башня грузоблока с хромированными направляющими штангами
      px(ctx, x + 8, y, 32, 48, OUT);
      px(ctx, x + 10, y + 2, 28, 44, "#293040");
      px(ctx, x + 10, y + 2, 5, 44, "#465069");
      px(ctx, x + 11, y + 2, 2, 44, "#7583a3");
      px(ctx, x + 33, y + 2, 5, 44, "#465069");
      px(ctx, x + 15, y + 7, 18, 37, "#1a1e29");
      // Две хромированные направляющие внутри стека
      px(ctx, x + 19, y + 8, 2, 35, "#aebad1");
      px(ctx, x + 27, y + 8, 2, 35, "#aebad1");
      for (let i = 0; i < 6; i++) {
        const lift = i < 3 ? -shift : 0;
        const py = y + 13 + i * 4 + lift;
        px(ctx, x + 16, py, 16, 3, "#363f54");
        px(ctx, x + 17, py, 14, 1, "#687594");
      }
      px(ctx, x + 22, y + 21 - shift, 5, 2, "#ffd84d");

      // Верхняя стрела с роликом-шкивом и стальным тросом
      px(ctx, x + 6, y - 2, 36, 8, OUT);
      px(ctx, x + 8, y, 32, 4, "#465069");
      px(ctx, x + 9, y, 30, 2, "#7c8aa8");
      px(ctx, x + 20, y + 2, 8, 7, OUT);
      px(ctx, x + 21, y + 3, 6, 5, "#b9c4d9");
      px(ctx, x + 23, y + 4, 2, 2, "#ffffff");
      px(ctx, x + 23, y + 9, 2, 9 + shift, "#dce6f5");

      // Широкая хромированная рукоять с неопреновыми хватами
      const barY = y + 17 + shift;
      px(ctx, x + 4, barY - 1, 40, 5, OUT);
      px(ctx, x + 6, barY, 36, 3, "#b9c4d9");
      px(ctx, x + 8, barY, 32, 1, "#ffffff");
      px(ctx, x + 1, barY + 1, 8, 6, OUT);
      px(ctx, x + 39, barY + 1, 8, 6, OUT);
      px(ctx, x + 2, barY + 2, 6, 4, "#30374a");
      px(ctx, x + 40, barY + 2, 6, 4, "#30374a");

      // Жёлтые упорные валики для бёдер («Астрон» TRUE)
      px(ctx, x + 21, y + 35, 6, 12, OUT);
      px(ctx, x + 22, y + 36, 4, 10, "#5c6782");
      [x + 9, x + 27].forEach((rx0) => {
        px(ctx, rx0, y + 33, 12, 8, OUT);
        px(ctx, rx0 + 1, y + 34, 10, 6, "#e6b82e");
        px(ctx, rx0 + 2, y + 34, 8, 2, "#fff2a6");
      });

      // Прошитая подушка сиденья с оранжевым кантом
      px(ctx, x + 13, y + 42, 22, 12, OUT);
      px(ctx, x + 15, y + 43, 18, 9, "#2d3345");
      px(ctx, x + 16, y + 44, 16, 3, "#545f7a");
      px(ctx, x + 15, y + 50, 18, 2, "#e3641e");
    },

    drawPecDeck(ctx, x, y, t, active) {
      // «Бабочка» / Пек-дек (48×60): двигается только под спортсменом!
      const OUT = "#1d2230";
      const spread = active ? Math.round(Math.sin(t * 1.8) * 3) : 0;

      drawRoomShadow(ctx, x + 24, y + 57, 24, 5);
      px(ctx, x + 2, y + 48, 44, 9, OUT);
      px(ctx, x + 4, y + 50, 40, 5, "#363e52");
      px(ctx, x + 4, y + 50, 40, 2, "#6a7694");

      // Кожух грузоблока с хромированными штоками
      px(ctx, x + 10, y, 28, 39, OUT);
      px(ctx, x + 12, y + 2, 24, 35, "#293040");
      px(ctx, x + 13, y + 3, 22, 4, "#4b5670");
      px(ctx, x + 16, y + 9, 16, 25, "#1a1e29");
      px(ctx, x + 20, y + 10, 2, 23, "#aebad1");
      px(ctx, x + 26, y + 10, 2, 23, "#aebad1");
      for (let py = y + 12; py < y + 32; py += 4) {
        px(ctx, x + 17, py, 14, 3, "#363f54");
        px(ctx, x + 18, py, 12, 1, "#64708f");
      }
      px(ctx, x + 22, y + 20, 4, 2, "#ffd84d");

      // Верхняя траверса с эксцентриками
      px(ctx, x + 4, y + 1, 40, 7, OUT);
      px(ctx, x + 6, y + 2, 36, 4, "#465069");
      px(ctx, x + 6, y + 2, 36, 2, "#7886a6");
      px(ctx, x + 8, y + 2, 5, 5, "#cfd8e8");
      px(ctx, x + 35, y + 2, 5, 5, "#cfd8e8");

      // Высокая анатомическая спинка и сиденье со строчкой
      px(ctx, x + 16, y + 16, 16, 26, OUT);
      px(ctx, x + 18, y + 18, 12, 22, "#2d3345");
      px(ctx, x + 19, y + 19, 10, 4, "#545f7a");
      px(ctx, x + 18, y + 18, 12, 2, "#e3641e");
      px(ctx, x + 14, y + 40, 20, 12, OUT);
      px(ctx, x + 16, y + 42, 16, 8, "#2d3345");
      px(ctx, x + 17, y + 42, 14, 3, "#545f7a");

      // Два качающихся рычага с алыми кожаными валиками под предплечья
      const lx = x + 6 - spread;
      const rx = x + 36 + spread;
      px(ctx, Math.min(lx + 2, x + 10), y + 6, Math.abs(x + 10 - (lx + 2)) + 4, 5, OUT);
      px(ctx, Math.min(lx + 3, x + 10), y + 7, Math.abs(x + 10 - (lx + 2)) + 2, 3, "#8996b3");
      px(ctx, Math.min(x + 36, rx + 2), y + 6, Math.abs(rx + 2 - (x + 36)) + 4, 5, OUT);
      px(ctx, Math.min(x + 36, rx + 3), y + 7, Math.abs(rx + 2 - (x + 36)) + 2, 3, "#8996b3");

      [lx, rx].forEach((ax) => {
        px(ctx, ax, y + 8, 6, 36, OUT);
        px(ctx, ax + 1, y + 9, 4, 34, "#687491");
        px(ctx, ax + 2, y + 9, 2, 32, "#e4ecf7");
        px(ctx, ax - 1, y + 19, 8, 18, "#45131c");
        px(ctx, ax, y + 20, 6, 16, "#bf1d2a");
        px(ctx, ax + 1, y + 21, 4, 13, "#e63b49");
        px(ctx, ax + 1, y + 21, 2, 9, "#ff7d88");
      });
    },

    drawSeatedRow(ctx, x, y, t, active) {
      // Горизонтальная тяга сидя (48×60): двигается только под спортсменом!
      const OUT = "#1d2230";
      const shift = active ? Math.round((Math.sin(t * 1.7) * 0.5 + 0.5) * 3) : 0;

      drawRoomShadow(ctx, x + 24, y + 57, 24, 5);
      px(ctx, x, y + 48, 48, 9, OUT);
      px(ctx, x + 2, y + 50, 44, 5, "#363e52");
      px(ctx, x + 2, y + 50, 44, 2, "#6a7694");

      // Длинная скамья слева с прошитой обивкой
      px(ctx, x + 7, y + 42, 6, 8, OUT);
      px(ctx, x + 8, y + 43, 4, 6, "#4d5770");
      px(ctx, x + 1, y + 34, 22, 12, OUT);
      px(ctx, x + 3, y + 36, 18, 8, "#2d3345");
      px(ctx, x + 4, y + 36, 16, 3, "#545f7a");
      px(ctx, x + 3, y + 36, 3, 8, "#e3641e");

      // Рифлёные стальные платформы для стоп
      for (let step = 0; step < 4; step++) {
        px(ctx, x + 22 + step * 2, y + 32 + step * 4, 8, 6, OUT);
        px(ctx, x + 23 + step * 2, y + 33 + step * 4, 6, 4, "#7c87a1");
        px(ctx, x + 24 + step * 2, y + 33 + step * 4, 2, 3, "#e4ecf7");
      }

      // Правая башня грузоблока с хромированным штоком
      px(ctx, x + 30, y + 2, 18, 52, OUT);
      px(ctx, x + 32, y + 4, 14, 48, "#293040");
      px(ctx, x + 32, y + 4, 4, 48, "#4b5670");
      px(ctx, x + 33, y + 4, 2, 48, "#7886a6");
      px(ctx, x + 35, y + 10, 9, 36, "#1a1e29");
      px(ctx, x + 39, y + 11, 2, 34, "#aebad1");
      for (let i = 0; i < 6; i++) {
        const lift = i < 3 ? -shift : 0;
        const py = y + 15 + i * 4 + lift;
        px(ctx, x + 36, py, 7, 3, "#363f54");
        px(ctx, x + 36, py, 7, 1, "#687594");
      }
      px(ctx, x + 38, y + 23 - shift, 4, 2, "#ffd84d");
      px(ctx, x + 27, y + 23, 6, 8, OUT);
      px(ctx, x + 28, y + 24, 4, 6, "#cfd8e8");

      // Трос и хромированная V-рукоять
      const gx = x + 13 + shift;
      px(ctx, gx + 5, y + 26, Math.max(2, x + 28 - (gx + 5)), 4, OUT);
      px(ctx, gx + 5, y + 27, Math.max(2, x + 28 - (gx + 5)), 2, "#e4ecf7");
      px(ctx, gx - 2, y + 21, 9, 14, OUT);
      px(ctx, gx + 2, y + 26, 4, 4, "#ffffff");
      px(ctx, gx, y + 23, 5, 3, "#b9c4d9");
      px(ctx, gx, y + 30, 5, 3, "#b9c4d9");
      px(ctx, gx - 1, y + 22, 3, 4, "#2d3345");
      px(ctx, gx - 1, y + 30, 3, 4, "#2d3345");
    },

    drawHackSquat(ctx, x, y, t, active) {
      // Линейный гакк-присед (48×60): стоит неподвижно, пока пустой!
      const OUT = "#1d2230";
      const dy = active ? Math.round(Math.sin(t * 1.5) * 2) : 0;

      drawRoomShadow(ctx, x + 24, y + 57, 24, 5);
      // Рифлёная стальная платформа для ног
      px(ctx, x + 3, y + 43, 42, 15, OUT);
      px(ctx, x + 5, y + 45, 38, 11, "#4c566e");
      px(ctx, x + 6, y + 45, 36, 2, "#8996b3");
      for (let rx0 = x + 8; rx0 < x + 40; rx0 += 6) {
        px(ctx, rx0, y + 48, 3, 2, "#aebad1");
        px(ctx, rx0 + 2, y + 52, 3, 2, "#7582a1");
      }

      px(ctx, x + 8, y, 32, 7, OUT);
      px(ctx, x + 10, y + 2, 28, 3, "#363e52");
      px(ctx, x + 10, y + 2, 28, 1, "#7886a6");

      // Хромированные наклонные рельсы
      pixelSeg(ctx, x + 7, y + 44, x + 11, y + 5, 6, OUT);
      pixelSeg(ctx, x + 7, y + 44, x + 11, y + 5, 3, "#687491");
      pixelSeg(ctx, x + 6, y + 44, x + 10, y + 5, 1, "#eef5ff");
      pixelSeg(ctx, x + 41, y + 44, x + 37, y + 5, 6, OUT);
      pixelSeg(ctx, x + 41, y + 44, x + 37, y + 5, 3, "#687491");
      pixelSeg(ctx, x + 40, y + 44, x + 36, y + 5, 1, "#eef5ff");

      // Боковые блины на втулках каретки
      px(ctx, x, y + 20 + dy, 7, 14, PLATE_BLUE.out);
      px(ctx, x + 1, y + 21 + dy, 5, 12, PLATE_BLUE.base);
      px(ctx, x + 2, y + 22 + dy, 2, 9, PLATE_BLUE.spec);
      px(ctx, x + 41, y + 20 + dy, 7, 14, PLATE_RED.out);
      px(ctx, x + 42, y + 21 + dy, 5, 12, PLATE_RED.base);
      px(ctx, x + 43, y + 22 + dy, 2, 9, PLATE_RED.spec);

      // Каретка со спинкой и фирменной оранжевой полосой «Астрона»
      px(ctx, x + 14, y + 16 + dy, 20, 26, OUT);
      px(ctx, x + 16, y + 18 + dy, 16, 22, "#2d3345");
      px(ctx, x + 17, y + 18 + dy, 14, 3, "#545f7a");
      px(ctx, x + 22, y + 18 + dy, 4, 22, "#e3641e");
      px(ctx, x + 23, y + 19 + dy, 2, 18, "#ff9859");

      // Анатомические плечевые подушки-валики
      [x + 10, x + 28].forEach((px0) => {
        px(ctx, px0, y + 8 + dy, 10, 13, OUT);
        px(ctx, px0 + 1, y + 9 + dy, 8, 11, "#262b3b");
        px(ctx, px0 + 2, y + 10 + dy, 3, 8, "#505a75");
      });

      // Жёлтые стопорные рукояти
      [x + 4, x + 37].forEach((hx) => {
        px(ctx, hx, y + 28, 7, 8, OUT);
        px(ctx, hx + 1, y + 29, 5, 6, "#e6b82e");
        px(ctx, hx + 2, y + 29, 3, 2, "#fff2a6");
      });
    },

    drawLegPress(ctx, x, y, t) {
      // Тренажёр «жим ногами» 45° (вид сбоку, 606, 418):
      // Точная синхронизация направляющих, каретки, платформы 45° и посадки Даши!
      const OUT = "#1d2230";
      const active = window.__gymActive === "true_machine";
      const L = Math.max(0, Math.min(1, window.__gymLift || 0));
      const s = active
        ? 0.18 + L * 0.72
        : 0.45;

      // Единая SE-тень и нижняя стальная рама
      drawRoomShadow(ctx, x + 25, y + 57, 28, 5);
      px(ctx, x - 3, y + 50, 55, 9, OUT);
      px(ctx, x - 1, y + 52, 51, 5, "#363e52");
      px(ctx, x - 1, y + 52, 51, 2, "#6c7896");
      px(ctx, x - 3, y + 56, 8, 4, "#252a38");
      px(ctx, x + 44, y + 56, 8, 4, "#252a38");

      // Задняя опорная колонна тренажёра + верхний жёлтый ограничитель
      px(ctx, x + 39, y + 4, 10, 48, OUT);
      px(ctx, x + 41, y + 6, 6, 45, "#2b3242");
      px(ctx, x + 41, y + 6, 2, 45, "#606c8a");
      const blink = Math.sin(t * 3) > 0.5;
      px(ctx, x + 40, y + 1, 10, 7, OUT);
      px(ctx, x + 42, y + 3, 6, 3, blink ? "#fff4ad" : "#f2c94c");

      // Двойные наклонные направляющие 45°: несущая балка + хромированный шток
      pixelSeg(ctx, x + 15, y + 45, x + 46, y + 14, 8, OUT);
      pixelSeg(ctx, x + 15, y + 45, x + 46, y + 14, 5, "#3a4257");
      pixelSeg(ctx, x + 14, y + 43, x + 45, y + 12, 2, "#b8c4db");
      pixelSeg(ctx, x + 13, y + 42, x + 44, y + 11, 1, "#f0f6ff");

      // Подвижная каретка и наклонная 45° платформа для стоп:
      // fpX, fpY - рабочая плоскость под кроссовки Даши (движется от 627,443 при L=0 до 635,435 при L=1)
      const fpX = Math.round(x + 19 + 11 * s);
      const fpY = Math.round(y + 27 - 11 * s);
      const sledX = fpX + 8;
      const sledY = fpY - 8;

      // Корпус каретки на хромированных втулках
      pixelSeg(ctx, sledX - 5, sledY + 5, sledX + 5, sledY - 5, 8, OUT);
      pixelSeg(ctx, sledX - 5, sledY + 5, sledX + 5, sledY - 5, 5, "#48526b");
      pixelSeg(ctx, sledX - 5, sledY + 4, sledX + 4, sledY - 5, 2, "#8996b3");

      // Рифлёная стальная платформа для стоп (перпендикулярна рельсам 45°)
      pixelSeg(ctx, fpX - 6, fpY - 6, fpX + 6, fpY + 6, 6, OUT);
      pixelSeg(ctx, fpX - 6, fpY - 6, fpX + 6, fpY + 6, 4, "#687491");
      pixelSeg(ctx, fpX - 7, fpY - 5, fpX + 5, fpY + 7, 2, "#cfd9eb");

      // Блины на рогах каретки (смещены выше-правее на каретке, чтобы ноги на платформе были 100% открыты!)
      drawWeightDiscFront(ctx, sledX + 4, sledY - 3, 10, PLATE_RED);
      drawWeightDiscFront(ctx, sledX + 4, sledY - 3, 6, PLATE_BLUE);

      // Опора кресла, анатомическое сиденье и наклонная спинка со строчкой
      px(ctx, x + 8, y + 42, 7, 10, OUT);
      px(ctx, x + 9, y + 43, 5, 8, "#3a4257");
      px(ctx, x + 1, y + 36, 21, 8, OUT);
      px(ctx, x + 3, y + 37, 17, 6, "#2d3345");
      px(ctx, x + 4, y + 37, 14, 2, "#586480");
      px(ctx, x + 17, y + 37, 3, 6, "#e3641e");

      // Наклонная мягкая спинка с оранжевым кантом «Астрона»
      pixelSeg(ctx, x + 6, y + 37, x - 3, y + 16, 8, OUT);
      pixelSeg(ctx, x + 6, y + 37, x - 3, y + 16, 5, "#2d3345");
      pixelSeg(ctx, x + 7, y + 36, x - 2, y + 16, 2, "#586480");
      pixelSeg(ctx, x + 5, y + 37, x - 4, y + 17, 1, "#e3641e");

      // Боковые жёлтые страховочные рукояти у бедра
      if (!active) {
        px(ctx, x + 18, y + 32, 7, 6, OUT);
        px(ctx, x + 19, y + 33, 5, 4, blink ? "#fff4ad" : "#f2c94c");
      }
    },

    drawTreadmill(ctx, x, y, t, active) {
      const OUT = "#1c202d";
      drawRoomShadow(ctx, x + 21, y + 60, 22, 5);
      px(ctx, x - 2, y - 2, 46, 65, OUT);
      px(ctx, x, y, 42, 61, "#2a3040");
      // Боковые подножки с противоскользящими полосами
      px(ctx, x + 1, y + 4, 5, 42, "#465066");
      px(ctx, x + 36, y + 4, 5, 42, "#465066");
      px(ctx, x + 2, y + 6, 2, 38, "#75829e");
      px(ctx, x + 38, y + 6, 2, 38, "#75829e");
      // Беговое полотно (крутится только если на дорожке кто-то бежит!)
      px(ctx, x + 6, y + 5, 30, 41, "#32384a");
      px(ctx, x + 7, y + 5, 4, 41, "#3d4459");
      const off = active ? Math.floor((t * 28) % 10) : 2;
      for (let py = y + 6 + off; py < y + 45; py += 10) {
        px(ctx, x + 8, py, 26, 2, "rgba(230, 238, 252, 0.20)");
      }
      // Боковые стойки поручней с пульсометрами
      px(ctx, x + 2, y + 14, 4, 34, "#5c6780");
      px(ctx, x + 36, y + 14, 4, 34, "#5c6780");
      px(ctx, x + 3, y + 16, 2, 28, "#aebad1");
      px(ctx, x + 37, y + 16, 2, 28, "#aebad1");
      // Консоль управления с LED-экраном и кнопкой СТОП
      px(ctx, x + 1, y + 45, 40, 15, "#1e2230");
      px(ctx, x + 3, y + 47, 36, 11, "#32394d");
      px(ctx, x + 6, y + 49, 19, 7, "#132926");
      px(ctx, x + 7, y + 50, 17, 5, "#38d9a9");
      px(ctx, x + 9, y + 51, 8, 2, "#c4fff0");
      px(ctx, x + 28, y + 49, 8, 7, Math.sin(t * 5) > 0 ? "#e3641e" : "#ffd84d");
      px(ctx, x + 30, y + 50, 4, 2, "#fff7d6");
    },

    drawKettlebellRack(ctx, x, y, t) {
      const OUT = "#1d2230";
      drawRoomShadow(ctx, x + 51, y + 61, 52, 6);
      // Трёхъярусный стальной стеллаж с бликами на полках
      px(ctx, x - 2, y - 2, 106, 66, OUT);
      px(ctx, x + 1, y + 1, 100, 60, "#2b3142");
      px(ctx, x, y, 4, 62, "#4d5770");
      px(ctx, x + 98, y, 4, 62, "#4d5770");
      [y + 19, y + 39, y + 58].forEach((sy) => {
        px(ctx, x, sy, 102, 5, OUT);
        px(ctx, x + 2, sy + 1, 98, 2, "#5b6682");
      });

      // Верхняя полка: скрученные коврики для фитнеса + синяя полусфера BOSU
      [
        [x + 7, y + 7, "#4d566e", "#7c87a3"],
        [x + 7, y + 13, "#8f2436", "#cf465c"],
      ].forEach(([mx, my, c1, c2]) => {
        px(ctx, mx, my, 30, 6, OUT);
        px(ctx, mx + 1, my + 1, 28, 4, c1);
        px(ctx, mx + 2, my + 1, 24, 2, c2);
      });
      // Полусфера BOSU (пиксельный купол!)
      pixelDisc(ctx, x + 70, y + 15, 16, 7, "#1d4b82", 2);
      pixelDisc(ctx, x + 70, y + 14, 14, 6, "#3b92f5", 2);
      px(ctx, x + 64, y + 10, 9, 3, "#bfe4ff");
      px(ctx, x + 52, y + 16, 36, 4, OUT);
      px(ctx, x + 54, y + 17, 32, 2, "#58637a");

      // Средняя полка: чугунные гири с хромированными дужками + шейкер с фото пары
      [x + 11, x + 29, x + 47, x + 65].forEach((kx, idx) => {
        px(ctx, kx + 2, y + 23, 8, 5, OUT);
        px(ctx, kx + 3, y + 24, 6, 3, "#9aa6bd");
        pixelDisc(ctx, kx + 6, y + 33, 6, 6, OUT, 1);
        pixelDisc(ctx, kx + 6, y + 33, 5, 5, "#2d3345", 1);
        px(ctx, kx + 3, y + 30, 3, 2, "#687491");
        px(ctx, kx + 5, y + 33, 3, 2, idx % 2 === 0 ? "#e3641e" : "#5296eb");
      });
      // Шейкер с оранжевой крышкой (как на couple-gym-1.jpg!)
      px(ctx, x + 83, y + 24, 10, 15, OUT);
      px(ctx, x + 84, y + 27, 8, 11, "#2c3242");
      px(ctx, x + 85, y + 28, 3, 9, "#56617a");
      px(ctx, x + 84, y + 24, 8, 4, "#e3641e");
      px(ctx, x + 85, y + 25, 4, 2, "#ff9c59");

      // Нижняя полка: ТА САМАЯ ЛАЙМОВО-ЗЕЛЁНАЯ ГИРЯ С ФОТО!
      if (window.__gymActive !== "kettlebell") {
        px(ctx, x + 15, y + 43, 12, 5, "#23470e");
        px(ctx, x + 17, y + 44, 8, 3, "#aebad1");
        pixelDisc(ctx, x + 21, y + 52, 9, 7, "#23470e", 1);
        pixelDisc(ctx, x + 21, y + 52, 7, 6, "#66b820", 1);
        pixelDisc(ctx, x + 19, y + 50, 4, 3, "#98eb49", 1);
        px(ctx, x + 17, y + 49, 3, 2, Math.sin(t * 4) > 0.3 ? "#f0ffd6" : "#c7ff85");
      }

      // Серебристая и графитовая тяжёлые гири справа
      [
        [x + 43, "#6d7687", "#aeb8c9", "#eef4fc"],
        [x + 67, "#282d3b", "#465066", "#7c89a6"],
      ].forEach(([gx, c1, c2, c3]) => {
        px(ctx, gx - 4, y + 44, 9, 4, OUT);
        px(ctx, gx - 3, y + 45, 7, 2, "#b8c4db");
        pixelDisc(ctx, gx, y + 53, 7, 6, OUT, 1);
        pixelDisc(ctx, gx, y + 53, 6, 5, c1, 1);
        px(ctx, gx - 3, y + 50, 4, 3, c2);
        px(ctx, gx - 2, y + 50, 2, 2, c3);
      });
    },

    drawFixedBarbellRack(ctx, x, y) {
      // Фирменная X-стойка с фиксированными хромированными штангами
      const OUT = "#1d2230";
      drawRoomShadow(ctx, x + 26, y + 67, 26, 6);
      px(ctx, x + 10, y - 2, 30, 72, OUT);
      px(ctx, x + 12, y, 26, 68, "#2a3040");
      for (let k = 0; k < 22; k += 3) {
        px(ctx, x + 14 + k, y + 4 + k * 2, 4, 6, "#4d5770");
        px(ctx, x + 32 - k, y + 4 + k * 2, 4, 6, "#4d5770");
      }
      for (let by = y + 8; by <= y + 58; by += 12) {
        px(ctx, x, by - 1, 50, 5, OUT);
        px(ctx, x + 1, by, 48, 3, "#cfd8e8");
        px(ctx, x + 4, by, 42, 1, "#ffffff");
        // Обрезиненные головки фиксированных штанг
        [x, x + 40].forEach((hx) => {
          px(ctx, hx, by - 4, 10, 11, OUT);
          px(ctx, hx + 1, by - 3, 8, 9, "#2d3345");
          px(ctx, hx + 2, by - 2, 3, 7, "#5b6682");
          px(ctx, hx + 6, by - 1, 2, 4, "#e3641e");
        });
      }
    },

    drawPowerRack(ctx, x, y) {
      const OUT = "#1d2230";
      drawRoomShadow(ctx, x + 70, y + 81, 80, 7);
      // 4 массивные стойки силовой рамы с перфорацией под J-крюки
      [x, x + 130].forEach((px0) => {
        px(ctx, px0, y, 12, 82, OUT);
        px(ctx, px0 + 2, y + 2, 8, 78, "#2c3345");
        px(ctx, px0 + 2, y + 2, 3, 78, "#545f7a");
        for (let hy = y + 16; hy < y + 70; hy += 8) {
          px(ctx, px0 + 6, hy, 2, 2, "#171a24");
        }
      });
      // Верхний турник и нижние стяжки рамы
      px(ctx, x, y, 142, 10, OUT);
      px(ctx, x + 2, y + 2, 138, 6, "#363e52");
      px(ctx, x + 2, y + 2, 138, 2, "#6c7896");
      px(ctx, x, y + 72, 142, 10, OUT);
      px(ctx, x + 2, y + 74, 138, 6, "#363e52");
      px(ctx, x + 2, y + 74, 138, 2, "#5c6782");

      // Жёлтые страховочные J-крюки
      px(ctx, x + 10, y + 35, 5, 7, "#ffd84d");
      px(ctx, x + 127, y + 35, 5, 7, "#ffd84d");

      // Олимпийский хромированный гриф с наборными красными, синими и жёлтыми блинами
      px(ctx, x - 14, y + 35, 170, 6, OUT);
      px(ctx, x - 13, y + 36, 168, 4, "#cfd9eb");
      px(ctx, x - 10, y + 36, 162, 2, "#ffffff");
      // Левый набор блинов
      px(ctx, x - 7, y + 23, 8, 30, PLATE_RED.out);
      px(ctx, x - 6, y + 24, 6, 28, PLATE_RED.base);
      px(ctx, x - 5, y + 25, 2, 24, PLATE_RED.spec);
      px(ctx, x - 13, y + 26, 7, 24, PLATE_BLUE.out);
      px(ctx, x - 12, y + 27, 5, 22, PLATE_BLUE.base);
      px(ctx, x - 11, y + 28, 2, 18, PLATE_BLUE.spec);
      px(ctx, x - 17, y + 29, 5, 18, PLATE_YELLOW.out);
      px(ctx, x - 16, y + 30, 3, 16, PLATE_YELLOW.base);
      // Правый набор блинов
      px(ctx, x + 141, y + 23, 8, 30, PLATE_RED.out);
      px(ctx, x + 142, y + 24, 6, 28, PLATE_RED.base);
      px(ctx, x + 143, y + 25, 2, 24, PLATE_RED.spec);
      px(ctx, x + 148, y + 26, 7, 24, PLATE_BLUE.out);
      px(ctx, x + 149, y + 27, 5, 22, PLATE_BLUE.base);
      px(ctx, x + 150, y + 28, 2, 18, PLATE_BLUE.spec);
      px(ctx, x + 154, y + 29, 5, 18, PLATE_YELLOW.out);
      px(ctx, x + 155, y + 30, 3, 16, PLATE_YELLOW.base);
    },

    drawBenchPress(ctx, x, y) {
      const OUT = "#1d2230";
      drawRoomShadow(ctx, x + 64, y + 61, 58, 7);
      // Опорная стальная рама скамьи
      px(ctx, x + 12, y + 48, 12, 10, OUT);
      px(ctx, x + 14, y + 49, 8, 7, "#465069");
      px(ctx, x + 10, y + 22, 106, 28, OUT);
      px(ctx, x + 12, y + 24, 102, 24, "#262c3b");

      // Прошитая кожаная подушка скамьи с фирменным оранжевым кантом «Астрона»
      px(ctx, x + 15, y + 24, 70, 24, "#2d3345");
      px(ctx, x + 17, y + 25, 66, 6, "#505b75");
      px(ctx, x + 19, y + 26, 62, 2, "#6e7b99");
      px(ctx, x + 15, y + 24, 70, 3, "#e3641e");
      px(ctx, x + 17, y + 24, 66, 1, "#ff9b5e");

      // Вертикальные стойки под штангу с жёлтыми фиксаторами
      px(ctx, x + 87, y + 5, 12, 62, OUT);
      px(ctx, x + 89, y + 7, 8, 58, "#384054");
      px(ctx, x + 90, y + 7, 3, 58, "#6a7694");
      px(ctx, x + 85, y + 18, 4, 5, "#ffd84d");
      px(ctx, x + 85, y + 49, 4, 5, "#ffd84d");

      // Штанга на стойках (скрывается, когда Миша жмёт её в мини-игре)
      if (window.__gymActive !== "bench") {
        px(ctx, x + 90, y - 3, 6, 78, OUT);
        px(ctx, x + 91, y - 2, 4, 76, "#dce6f5");
        px(ctx, x + 92, y, 2, 72, "#ffffff");
        // Верхние и нижние блины
        [y, y + 61].forEach((py, idx) => {
          px(ctx, x + 84, py, 18, 11, PLATE_RED.out);
          px(ctx, x + 85, py + 1, 16, 9, PLATE_RED.base);
          px(ctx, x + 87, py + 2, 6, 3, PLATE_RED.spec);
          const by = idx === 0 ? py + 11 : py - 5;
          px(ctx, x + 86, by, 14, 5, PLATE_BLUE.out);
          px(ctx, x + 87, by + 1, 12, 3, PLATE_BLUE.base);
        });
      }
    },

    drawExercise(ctx, gameId, lift, t) {
      const S = window.PixelSprites;
      if (!S || !S.drawCharacter) return;
      const L = Math.max(0, Math.min(1, lift || 0));
      const sc = 2.4; // Строго штатный комнатный масштаб Миши и Даши!
      const OUT_CHAR = "#1e1622"; // Тёплый сливово-умбровый контур Stardew

      // Аккуратная круглая ладошка 4×4 (или в серой перчатке для зала у Даши)
      const drawHand = (hx, hy, skin, gymGlove) => {
        const sx = Math.round(hx);
        const sy = Math.round(hy);
        px(ctx, sx - 1, sy, 6, 4, OUT_CHAR);
        px(ctx, sx, sy - 1, 4, 6, OUT_CHAR);
        if (gymGlove) {
          px(ctx, sx, sy, 4, 4, "#aeb7c7");
          px(ctx, sx, sy, 3, 2, "#dce3f0");
          px(ctx, sx + 2, sy + 2, 2, 2, skin || "#f8d6bf");
        } else {
          px(ctx, sx, sy, 4, 4, skin || "#f3c5a2");
          px(ctx, sx, sy, 2, 2, "#fff0e6");
        }
      };

      if (gameId === "true_machine") {
        /* =====================================================================
           1. ЖИМ НОГАМИ 45° НА (606, 418):
              Подтянутая, спортивная, женственная Даша в масштабе sc = 2.4!
              - Плотно откинулась на наклонную спинку кресла
              - Кроп-топ в горошек с рельефом груди, тонкая подтянутая талия с прессом,
                округлые накачанные ягодицы на сиденье и стройные рельефные ноги
                (квадрицепс + колено + икра + тонкая щиколотка) по точной 2-звенной IK!
              - Белые кроссовки стоят ровно на 45° платформе каретки (s = 0.18 + L * 0.72).
              ===================================================================== */
        const s = 0.18 + L * 0.72;
        const fpX = Math.round(606 + 19 + 11 * s);
        const fpY = Math.round(418 + 27 - 11 * s);

        // Решаем точную двухзвенную кинематику ноги (бедро L1=13.5, голень L2=12.0 - ровно под sc=2.4!)
        const solveKnee = (hx, hy, ax, ay, L1, L2) => {
          const dx = ax - hx;
          const dy = ay - hy;
          const d = Math.max(4, Math.min(L1 + L2 - 0.25, Math.hypot(dx, dy)));
          const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
          const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
          const ux = dx / (Math.hypot(dx, dy) || 1);
          const uy = dy / (Math.hypot(dx, dy) || 1);
          // Колено сгибается вверх-влево к груди
          const nx = uy;
          const ny = -ux;
          return {
            kx: hx + ux * a + nx * h,
            ky: hy + uy * a + ny * h,
          };
        };

        const hipX = 615;
        const hipY = 453;

        // А) Дальняя (левая) нога Даши - чуть выше/дальше для чистого 3/4 объёма
        const ankBX = fpX - 5;
        const ankBY = fpY - 1;
        const kneeB = solveKnee(hipX - 1, hipY - 2, ankBX, ankBY, 13.2, 11.8);
        drawTonedLimb(ctx, hipX - 1, hipY - 2, kneeB.kx, kneeB.ky, 3.2, 3.4, 2.1, 0.7, {
          out: OUT_CHAR,
          dark: "#1a1c26",
          base: "#232633",
          hi: "#3c4257",
        });
        drawTonedLimb(ctx, kneeB.kx, kneeB.ky, ankBX, ankBY, 2.1, 2.5, 1.6, -0.45, {
          out: OUT_CHAR,
          dark: "#1a1c26",
          base: "#232633",
          hi: "#3c4257",
        });
        // Дальний белый кроссовок, стоящий всей подошвой на 45° платформе
        pixelSeg(ctx, ankBX, ankBY, fpX - 2, fpY - 3, 5, OUT_CHAR);
        pixelSeg(ctx, ankBX, ankBY, fpX - 3, fpY - 3, 3, "#cfd7e6");

        // Б) Голова и гладкие тёмные волосы Даши из каноничного спрайта ровно в sc = 2.4!
        const headX = 588;
        const headY = 413;
        ctx.save();
        ctx.beginPath();
        ctx.rect(headX - 2, headY - 2, 42, 27);
        ctx.clip();
        S.drawCharacter(ctx, "dasha", headX, headY, sc, 0, false, false, "right");
        ctx.restore();

        // Прядь длинных тёмных волос вдоль наклонной спинки
        pixelSeg(ctx, 603, 435, 606, 444, 4, OUT_CHAR);
        pixelSeg(ctx, 604, 435, 606, 443, 2, "#241c2e");

        // В) Наклонённый по спинке спортивный верх Даши (кроп-топ в горошек + тонкая подтянутая талия!)
        // Изящная шея и серебряный крестик
        px(ctx, 605, 436, 5, 4, OUT_CHAR);
        px(ctx, 606, 436, 3, 4, "#f8d6bf");
        px(ctx, 608, 438, 2, 2, "#fff0e6");

        // Приталенный чёрный кроп-топ в белый горошек (женственный спортивный силуэт груди -> узкая талия)
        px(ctx, 604, 439, 9, 8, OUT_CHAR);
        px(ctx, 606, 440, 8, 5, OUT_CHAR); // округлый рельеф груди спереди
        px(ctx, 605, 440, 7, 6, "#1b1e2b");
        px(ctx, 607, 441, 6, 4, "#292e42");
        px(ctx, 608, 439, 3, 2, "#f8d6bf"); // вырез декольте
        px(ctx, 610, 440, 2, 2, "#ffffff"); // серебряный крестик
        // Белый горошек и красный акцент на кроп-топе
        px(ctx, 606, 442, 1, 1, "#f7f5f0");
        px(ctx, 609, 442, 1, 1, "#f7f5f0");
        px(ctx, 611, 443, 1, 1, "#e34b5c");
        px(ctx, 608, 444, 1, 1, "#f7f5f0");

        // Узкая подтянутая открытая талия с рельефом спортивного животика!
        px(ctx, 607, 446, 7, 5, OUT_CHAR);
        px(ctx, 608, 446, 5, 4, "#f8d6bf");
        px(ctx, 609, 446, 2, 4, "#fff0e6"); // свет на подтянутом прессе
        px(ctx, 611, 447, 1, 3, "#dfb094"); // тонкая линия рельефа пресса

        // Г) Округлые подтянутые бёдра и ягодицы в готических вываренных джинсах на сиденье!
        pixelDisc(ctx, 613, 453, 6, 5, OUT_CHAR, 1);
        pixelDisc(ctx, 613, 453, 5, 4, "#2b2e3b", 1);
        // Узкий пояс джинсов с пряжкой на тонкой талии
        px(ctx, 608, 449, 7, 2, "#222533");
        px(ctx, 613, 449, 2, 2, "#aeb8cc");
        // Соблазнительный округлый контур и блик ягодиц + серебристая вышивка киберсигилизма на кармане
        px(ctx, 610, 452, 5, 3, "#4b5268");
        px(ctx, 611, 452, 3, 2, "#6c7591");
        px(ctx, 610, 453, 1, 1, "#dce3f2");
        px(ctx, 611, 454, 1, 1, "#dce3f2");

        // Д) Ближняя (правая) рельефная спортивная нога Даши:
        // Округлый квадрицепс и бицепс бедра -> изящное колено -> подтянутая икра -> тонкая щиколотка!
        const ankFX = fpX - 2;
        const ankFY = fpY + 3;
        const kneeF = solveKnee(hipX, hipY, ankFX, ankFY, 13.5, 12.0);
        drawTonedLimb(ctx, hipX, hipY, kneeF.kx, kneeF.ky, 3.7, 3.9, 2.2, 0.85, {
          out: OUT_CHAR,
          dark: "#1f222e",
          base: "#2e3242",
          hi: "#68728f",
        });
        // Мягкий вываренный градиент на квадрицепсе
        pixelSeg(
          ctx,
          hipX + (kneeF.kx - hipX) * 0.22,
          hipY + (kneeF.ky - hipY) * 0.22 - 1,
          hipX + (kneeF.kx - hipX) * 0.72,
          hipY + (kneeF.ky - hipY) * 0.72 - 1,
          2,
          "#505870"
        );
        // Чёткая коленная чашечка
        px(ctx, kneeF.kx - 1, kneeF.ky - 2, 3, 2, "#59627d");

        // Стройная накачанная голень/икра, сужающаяся к щиколотке
        drawTonedLimb(ctx, kneeF.kx, kneeF.ky, ankFX, ankFY, 2.2, 2.75, 1.6, -0.55, {
          out: OUT_CHAR,
          dark: "#1f222e",
          base: "#2e3242",
          hi: "#636d8a",
        });

        // Ближний белый кроссовок Даши - плотно прижат всей подошвой к 45° платформе каретки!
        pixelSeg(ctx, ankFX - 1, ankFY + 1, fpX + 2, fpY + 1, 6, OUT_CHAR);
        pixelSeg(ctx, ankFX, ankFY + 1, fpX + 1, fpY + 1, 4, "#f4f7fc");
        pixelSeg(ctx, fpX, fpY - 1, fpX + 3, fpY + 2, 2, "#bac5d6"); // подошва вдоль платформы
        px(ctx, ankFX, ankFY - 1, 2, 2, "#ff6b8b"); // розовый язычок кроссовка

        // Е) Боковая жёлтая рукоять тренажёра + изящная подтянутая рука Даши в серой фитнес-перчатке!
        px(ctx, 623, 450, 7, 6, "#1d2230");
        px(ctx, 624, 451, 5, 4, "#ffd84d");
        drawTonedLimb(ctx, 607, 442, 624, 451, 1.7, 1.6, 1.4, 0.2, {
          out: OUT_CHAR,
          dark: "#e4b296",
          base: "#f8d6bf",
          hi: "#fff0e6",
        });
        px(ctx, 620, 449, 2, 2, "#f2c864"); // золотой браслет на запястье
        drawHand(623, 449, "#f8d6bf", true);

        // Искорки мощности у каретки в верхней фазе жима
        if (L > 0.76) {
          px(ctx, fpX + 14, fpY - 18, 4, 2, "#ffe066");
          px(ctx, fpX + 15, fpY - 19, 2, 4, "#fff9d6");
          px(ctx, fpX + 19, fpY - 13, 2, 2, "#ff8597");
        }

        // Спортивный Миша стоит рядом (строго sc = 2.4!) и страхует/подбадривает Дашу
        drawRoomShadow(ctx, 672, 478, 12, 4);
        const mHop = L > 0.75 ? 2 : 0;
        S.drawCharacter(ctx, "misha", Math.round(672 - 8 * sc), Math.round(476 - 23 * sc) - mHop, sc, L > 0.5 ? 1 : 0, false, false, "left");
        if (L > 0.6 && S.drawPixelHeart) {
          S.drawPixelHeart(ctx, 666, 410 + Math.round(Math.sin(t * 8) * 3), 2, "#ff4d6d", "#ffd0d9");
        }
        return;
      }

      if (gameId === "bench") {
        // 2. Жим лёжа на (1138, 528): каноничный 16-bit Stardew Миша в летнем образе жмёт штангу, Даша страхует за изголовьем!
        const liftPx = Math.round(L * 16);
        const barX = 1196;
        const fistTopY = 549 - liftPx;
        const fistBotY = 571 - liftPx;
        const skinPal = {
          out: "#19141a",
          dark: "#dca07c",
          base: "#f5c4a1",
          hi: "#fce0c8",
        };
        const teeOut = "#14121b";
        const teeBase = "#1d1f2a";
        const teeHi = "#2c3040";

        // А) Дальняя нога и кроссовок (чуть выше по глубине 3/4)
        px(ctx, 1138, 574, 13, 6, "#171520");
        px(ctx, 1139, 575, 11, 3, "#252433");
        px(ctx, 1139, 578, 11, 2, "#dcd8e6");
        drawTonedLimb(ctx, 1152, 557, 1145, 575, 2.5, 2.6, 1.9, -0.35, {
          out: "#191825",
          dark: "#4d4f5e",
          base: "#6a6e7d",
          hi: "#838899",
        });

        // Б) Дальняя рука Миши (сгибается в локте внизу и выпрямляется вверх за грифом)
        const elbTopX = Math.round(1202 - L * 4);
        const elbTopY = Math.round(547 - L * 8);
        drawTonedLimb(ctx, 1196, 555, elbTopX, elbTopY, 2.2, 2.1, 1.9, -0.25, skinPal);
        drawTonedLimb(ctx, elbTopX, elbTopY, barX + 1, fistTopY + 2, 1.9, 1.9, 1.6, -0.15, skinPal);
        // Короткий рукав тёмно-угольной футболки на дальнем плече
        px(ctx, 1192, 552, 7, 5, teeOut);
        px(ctx, 1193, 553, 5, 3, teeBase);

        // В) Ближний тёмный кроссовок с белой подошвой — плотно стоит на резиновом полу зала!
        drawRoomShadow(ctx, 1144, 587, 10, 3);
        px(ctx, 1136, 580, 15, 7, "#171520");
        px(ctx, 1137, 581, 13, 4, "#242330");
        px(ctx, 1140, 581, 6, 2, "#353447");
        px(ctx, 1141, 582, 2, 1, "#d8d4e2");
        px(ctx, 1137, 585, 13, 2, "#f0ecf6");

        // Г) Серые спортивные штаны каноничного оттенка (#7c808f / #9aa0b2) со складками на колене и тёмным контуром
        const sweatPal = {
          out: "#191825",
          dark: "#575566",
          base: "#7c808f",
          hi: "#9aa0b2",
        };
        // Голень от колена к кроссовку
        drawTonedLimb(ctx, 1150, 559, 1144, 581, 2.8, 3.0, 2.1, -0.45, sweatPal);
        // Бедро и таз на подушке скамьи
        drawTonedLimb(ctx, 1173, 563, 1150, 559, 3.8, 3.6, 2.9, 0.35, sweatPal);
        // Складка на сгибе колена + пояс со шнурком
        px(ctx, 1149, 557, 4, 2, "#9aa0b2");
        px(ctx, 1151, 560, 3, 2, "#575566");
        px(ctx, 1171, 557, 4, 12, "#191825");
        px(ctx, 1172, 558, 2, 10, "#575566");
        px(ctx, 1170, 560, 3, 2, "#e8e4ee");

        // Д) Округлый атлетичный торс в тёмно-угольной футболке (#1d1f2a / #2c3040, контур #14121b — без грубых коробок!)
        px(ctx, 1173, 556, 30, 14, teeOut);
        px(ctx, 1179, 555, 23, 16, teeOut);
        px(ctx, 1185, 554, 16, 18, teeOut);
        px(ctx, 1174, 557, 28, 12, teeBase);
        px(ctx, 1180, 556, 21, 14, teeBase);
        px(ctx, 1186, 555, 14, 16, teeBase);
        // Объём грудных мышц и мягкие складки футболки
        px(ctx, 1187, 556, 11, 5, teeHi);
        px(ctx, 1187, 564, 11, 5, "#252938");
        px(ctx, 1190, 557, 6, 2, "#393f54");
        px(ctx, 1177, 559, 6, 2, teeHi);
        px(ctx, 1181, 565, 5, 2, "#161822");

        // Е) Округлая Stardew-голова Миши и пышный текстурный каштановый wolf-cut (#3d2418 / #593724 / #7d5139)
        // Шея
        px(ctx, 1202, 559, 5, 8, "#19141a");
        px(ctx, 1203, 560, 4, 6, "#dca07c");
        px(ctx, 1203, 561, 3, 3, "#f5c4a1");
        // Задняя и верхняя шапка пышного wolf-cut со рваными прядями (не квадрат!)
        px(ctx, 1209, 553, 11, 20, "#19141a");
        px(ctx, 1207, 554, 15, 18, "#19141a");
        px(ctx, 1212, 552, 7, 2, "#19141a");
        px(ctx, 1212, 572, 6, 2, "#19141a");
        px(ctx, 1209, 554, 12, 18, "#3d2418");
        px(ctx, 1213, 553, 6, 19, "#3d2418");
        px(ctx, 1213, 555, 7, 15, "#593724");
        px(ctx, 1216, 556, 4, 4, "#7d5139");
        px(ctx, 1215, 562, 5, 3, "#7d5139");
        px(ctx, 1216, 567, 3, 3, "#7d5139");
        // Тёплое округлое лицо Миши в профиль/три-четверти вверх
        px(ctx, 1205, 556, 10, 14, "#19141a");
        px(ctx, 1206, 555, 8, 16, "#19141a");
        px(ctx, 1206, 557, 8, 12, "#f5c4a1");
        px(ctx, 1207, 556, 6, 14, "#f5c4a1");
        px(ctx, 1208, 557, 5, 4, "#fce0c8"); // светлый лоб и переносица
        px(ctx, 1206, 566, 6, 3, "#dca07c"); // мягкая тень челюсти
        // Пряди чёлки wolf-cut на висках и лбу
        px(ctx, 1211, 555, 5, 3, "#3d2418");
        px(ctx, 1212, 556, 4, 2, "#593724");
        px(ctx, 1211, 568, 5, 3, "#3d2418");
        px(ctx, 1213, 559, 3, 8, "#593724");
        px(ctx, 1214, 561, 2, 4, "#7d5139");
        // Тёмно-карие глаза, брови, румянец и сосредоточенная улыбка
        px(ctx, 1210, 558, 2, 2, "#2b1810");
        px(ctx, 1210, 565, 2, 2, "#2b1810");
        px(ctx, 1212, 558, 1, 2, "#593724");
        px(ctx, 1212, 565, 1, 2, "#593724");
        px(ctx, 1208, 558, 2, 2, "#e8877e");
        px(ctx, 1208, 566, 2, 2, "#e8877e");
        px(ctx, 1207, 561, 2, 3, "#b56558");
        px(ctx, 1208, 562, 1, 2, "#fce0c8");

        // Мягкая тень от грифа на груди
        px(ctx, 1193, 555, 4, 16, "rgba(14, 16, 26, 0.24)");

        // Хромированный олимпийский гриф с объёмными красными и синими блинами
        const barTopY = 524 - liftPx;
        px(ctx, barX - 1, barTopY - 1, 6, 78, "#1d2230");
        px(ctx, barX, barTopY, 4, 76, "#dce6f5");
        px(ctx, barX + 1, barTopY + 2, 2, 72, "#ffffff");

        px(ctx, barX - 7, barTopY + 2, 18, 12, PLATE_RED.out);
        px(ctx, barX - 6, barTopY + 3, 16, 10, PLATE_RED.base);
        px(ctx, barX - 4, barTopY + 4, 6, 3, PLATE_RED.spec);
        px(ctx, barX - 5, barTopY + 14, 14, 4, PLATE_BLUE.out);
        px(ctx, barX - 4, barTopY + 15, 12, 2, PLATE_BLUE.base);

        px(ctx, barX - 7, barTopY + 62, 18, 12, PLATE_RED.out);
        px(ctx, barX - 6, barTopY + 63, 16, 10, PLATE_RED.base);
        px(ctx, barX - 4, barTopY + 64, 6, 3, PLATE_RED.spec);
        px(ctx, barX - 5, barTopY + 58, 14, 4, PLATE_BLUE.out);
        px(ctx, barX - 4, barTopY + 59, 12, 2, PLATE_BLUE.base);

        // Ж) Ближняя пропорциональная рука Миши + короткий рукав футболки и кисти на грифе!
        px(ctx, 1191, 567, 8, 6, teeOut);
        px(ctx, 1192, 568, 6, 4, teeBase);
        px(ctx, 1193, 568, 4, 2, teeHi);
        const elbBotX = Math.round(1203 - L * 5);
        const elbBotY = Math.round(578 - L * 7);
        drawTonedLimb(ctx, 1196, 570, elbBotX, elbBotY, 2.3, 2.2, 2.0, 0.3, skinPal);
        drawTonedLimb(ctx, elbBotX, elbBotY, barX + 1, fistBotY + 2, 2.0, 1.9, 1.7, 0.15, skinPal);
        px(ctx, barX - 1, fistBotY + 4, 4, 2, "#1c1f2b");

        drawHand(barX, fistTopY, "#f5c4a1", false);
        drawHand(barX, fistBotY, "#f5c4a1", false);

        // Даша стоит за изголовьем скамьи (строго sc=2.4!) и страхует
        drawRoomShadow(ctx, 1246, 568, 12, 4);
        const dHop = L > 0.78 ? Math.round(Math.abs(Math.sin(t * 10)) * 4) : 0;
        S.drawCharacter(ctx, "dasha", Math.round(1246 - 8 * sc), Math.round(566 - 23 * sc) - dHop, sc, L > 0.65 ? 1 : 0, false, false, "left");
        if (L > 0.65 && S.drawPixelHeart) {
          S.drawPixelHeart(ctx, 1240, 502 + Math.round(Math.sin(t * 8) * 3), 2, "#ff4d6d", "#ffd0d9");
        }
        return;
      }

      if (gameId === "treadmill") {
        // 3. Беговая дорожка (3-я дорожка на 678, 558): Даша бежит в масштабе sc=2.4, Миша подбадривает рядом
        px(ctx, 684, 563, 30, 41, "#2c3345");
        const fastOff = Math.floor((t * (48 + L * 76)) % 10);
        for (let py = 564 + fastOff; py < 603; py += 10) {
          px(ctx, 686, py, 26, 2, "rgba(235, 244, 255, 0.30)");
        }
        px(ctx, 685, 608, 17, 5, "#38d9a9");
        px(ctx, 687, 609, Math.max(3, Math.round(3 + L * 11)), 3, "#ffffff");

        drawRoomShadow(ctx, 699, 593, 10, 3);
        const runFrame = (Math.floor(t * (7 + L * 6)) % 2) + 1;
        const runBounce = Math.round(L * 3) + (Math.floor(t * (14 + L * 12)) % 2);
        S.drawCharacter(ctx, "dasha", Math.round(699 - 8 * sc), Math.round(594 - 23 * sc) - runBounce, sc, runFrame, false, false, "down");
        if (L > 0.45) {
          px(ctx, 680, 554 + (Math.floor(t * 14) % 4), 2, 5, "#b8e6ff");
          px(ctx, 716, 556 + (Math.floor(t * 14 + 2) % 4), 2, 5, "#b8e6ff");
        }

        drawRoomShadow(ctx, 748, 600, 12, 4);
        const mHop = L > 0.65 ? Math.round(Math.abs(Math.sin(t * 9)) * 3) : 0;
        S.drawCharacter(ctx, "misha", Math.round(748 - 8 * sc), Math.round(598 - 23 * sc) - mHop, sc, L > 0.5 ? 1 : 0, false, false, "left");
        if (L > 0.6 && S.drawPixelHeart) {
          S.drawPixelHeart(ctx, 760, 536 + Math.round(Math.sin(t * 8) * 3), 2, "#ff4d6d", "#ffd0d9");
        }
        return;
      }

      if (gameId === "kettlebell") {
        // 4. Махи лаймово-зелёной гирей у зеркала (sc=2.4): строго 2 руки Миши (maskArms: "both" скрывает опущенные по бокам руки!), Даша болеет рядом
        const dip = Math.round((1 - L) * 3);
        drawRoomShadow(ctx, 686, 230, 12, 4);
        S.drawCharacter(ctx, "misha", Math.round(686 - 8 * sc), Math.round(228 - 23 * sc) + dip, sc, 0, false, false, "down", { t, maskArms: "both" });

        const kbX = 686;
        const kbY = Math.round(214 - L * 22);
        // Короткие рукава чёрной футболки на плечах Миши -> 2 пропорциональные руки к дужке гири
        px(ctx, 673, 198 + dip, 6, 5, "#161419");
        px(ctx, 674, 199 + dip, 4, 3, "#222125");
        px(ctx, 693, 198 + dip, 6, 5, "#161419");
        px(ctx, 694, 199 + dip, 4, 3, "#222125");
        drawTonedLimb(ctx, 676, 201 + dip, kbX - 4, kbY - 4, 2.2, 2.0, 1.6, 0.3, {
          out: OUT_CHAR,
          dark: "#dda37b",
          base: "#f3c5a2",
          hi: "#fce1c9",
        });
        drawTonedLimb(ctx, 696, 201 + dip, kbX + 4, kbY - 4, 2.2, 2.0, 1.6, -0.3, {
          out: OUT_CHAR,
          dark: "#dda37b",
          base: "#f3c5a2",
          hi: "#fce1c9",
        });

        // Дужка и округлый корпус лаймовой гири
        px(ctx, kbX - 7, kbY - 7, 14, 8, "#203d0c");
        px(ctx, kbX - 5, kbY - 6, 10, 6, "#aebad1");
        px(ctx, kbX - 3, kbY - 3, 6, 3, "#232836");
        pixelDisc(ctx, kbX, kbY + 6, 8, 8, "#23470e", 1);
        pixelDisc(ctx, kbX, kbY + 6, 7, 6, "#66b820", 1);
        pixelDisc(ctx, kbX - 2, kbY + 4, 4, 3, "#98eb49", 1);
        px(ctx, kbX - 4, kbY + 2, 3, 2, "#f0ffd6");

        drawHand(kbX - 6, kbY - 6, "#f3c5a2", false);
        drawHand(kbX + 2, kbY - 6, "#f3c5a2", false);

        if (L > 0.72) {
          px(ctx, kbX - 11, kbY - 12, 4, 2, "#ebffc9");
          px(ctx, kbX + 7, kbY - 12, 4, 2, "#ebffc9");
        }

        drawRoomShadow(ctx, 732, 230, 12, 4);
        const dHop = L > 0.7 ? Math.round(Math.abs(Math.sin(t * 10)) * 4) : 0;
        S.drawCharacter(ctx, "dasha", Math.round(732 - 8 * sc), Math.round(228 - 23 * sc) - dHop, sc, L > 0.5 ? 1 : 0, false, false, "left");
        if (L > 0.6 && S.drawPixelHeart) {
          S.drawPixelHeart(ctx, 748, 164 + Math.round(Math.sin(t * 8) * 3), 2, "#ff4d6d", "#ffd0d9");
        }
        return;
      }

      if (gameId === "bar") {
        // 5. Фитнес-бар «Астрона» (265, 578, sc=2.4): Даша и Миша лицом к стойке и администратору взбивают шейкеры!
        const shakePx = Math.round(L * 10);
        const dBob = Math.round(L * 2);
        const mBob = Math.round((1 - L) * 2);

        drawRoomShadow(ctx, 246, 584, 12, 4);
        drawRoomShadow(ctx, 284, 584, 12, 4);
        S.drawCharacter(ctx, "dasha", Math.round(246 - 8 * sc), Math.round(582 - 23 * sc) - dBob, sc, 0, false, false, "up");
        S.drawCharacter(ctx, "misha", Math.round(284 - 8 * sc), Math.round(582 - 23 * sc) - mBob, sc, 0, false, false, "up");

        const dSx = 224;
        const dSy = 550 - shakePx;
        px(ctx, dSx - 1, dSy - 1, 12, 18, "#2b1924");
        px(ctx, dSx, dSy + 4, 10, 12, "#ff5c8a");
        px(ctx, dSx + 1, dSy + 5, 4, 10, "#ff99b8");
        px(ctx, dSx + 2, dSy + 6, 2, 6, "#ffffff");
        px(ctx, dSx, dSy, 10, 4, "#302a3b");
        px(ctx, dSx + 3, dSy - 2, 4, 2, "#ffe0eb");
        drawHand(dSx + 4, dSy + 7, "#f8d6bf", true);

        const mSx = 297;
        const mSy = 550 - shakePx;
        px(ctx, mSx - 1, mSy - 1, 12, 18, "#2b1d16");
        px(ctx, mSx, mSy + 4, 10, 12, "#e3641e");
        px(ctx, mSx + 1, mSy + 5, 4, 10, "#ff9c47");
        px(ctx, mSx + 2, mSy + 6, 2, 6, "#ffe6b8");
        px(ctx, mSx, mSy, 10, 4, "#232836");
        px(ctx, mSx + 3, mSy - 2, 4, 2, "#ffd84d");
        drawHand(mSx + 2, mSy + 7, "#f3c5a2", false);

        const spOff = Math.round(Math.sin(t * 14) * 3);
        px(ctx, dSx - 3, dSy - 6 + spOff, 4, 4, "#ffe07d");
        px(ctx, dSx + 8, dSy - 9 - spOff, 2, 4, "#ff99c8");
        px(ctx, mSx + 10, mSy - 6 - spOff, 4, 4, "#ffe07d");
        px(ctx, mSx - 2, mSy - 9 + spOff, 2, 4, "#fff5cc");
        if (L > 0.5 && S.drawPixelHeart) {
          S.drawPixelHeart(ctx, 259, 522 + Math.round(Math.sin(t * 8) * 2), 2, "#ff4d6d", "#ffd0d9");
        }
      }
    },

    drawStudioRacks(ctx, x, y) {
      drawRoomShadow(ctx, x + 60, y + 45, 58, 5);
      px(ctx, x - 2, y - 2, 124, 48, "#382417");
      px(ctx, x, y, 120, 44, "#363d4f");
      px(ctx, x, y, 120, 3, "#5d6882");
      const rows = [
        { dy: 9, pal: PLATE_RED },
        { dy: 21, pal: PLATE_BLUE },
        { dy: 33, pal: PLATE_YELLOW },
      ];
      rows.forEach((r) => {
        for (let cx = x + 11; cx <= x + 59; cx += 16) {
          pixelDisc(ctx, cx, y + r.dy, 6, 5, r.pal.out, 1);
          pixelDisc(ctx, cx, y + r.dy, 5, 4, r.pal.base, 1);
          px(ctx, cx - 2, y + r.dy - 2, 3, 2, r.pal.spec);
          px(ctx, cx - 1, y + r.dy - 1, 2, 2, "#dce5f2");
        }
      });
      // Стойка с бодибарами и степ-платформами
      for (let bx = x + 72; bx <= x + 96; bx += 6) {
        px(ctx, bx, y + 4, 3, 36, "#cfd8e8");
        px(ctx, bx, y + 4, 1, 36, "#ffffff");
        px(ctx, bx, y + 4, 3, 4, "#e3641e");
      }
      px(ctx, x + 102, y + 6, 15, 34, "#242936");
      for (let my = y + 8; my <= y + 36; my += 6) {
        px(ctx, x + 103, my, 13, 4, "#59b8f5");
        px(ctx, x + 104, my, 11, 2, "#aae0ff");
      }
    },
  };

  /* ==================== ИНТЕРЬЕР 2: МЕДВЕДЕВСКАЯ ГИМНАЗИЯ (STARDEW STYLE) ==================== */
  let schoolStaticCanvas = null;

  function buildSchoolStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Левая зона - Школьный коридор (шахматная кремово-голубая плитка Stardew)
    if (PK) {
      PK.tileFloor(ctx, 40, 136, 310, 384, {
        tileSize: 16,
        checker: true,
        c1: "#e3dbc6",
        c2: "#b9c2cf",
        grout: "#949188",
        hi: "#f5efe0",
      }, 2);
    } else {
      px(ctx, 40, 136, 310, 384, "#d9d4c5");
    }

    // 2. Правая зона - Учебный кабинет (медовый дубовый паркет Stardew)
    if (PK) {
      PK.plankFloor(ctx, 350, 136, 590, 384, PK.PAL.wood.oak, 2);
    } else {
      px(ctx, 350, 136, 590, 384, "#c28f4a");
    }

    // Тёплый дубовый порожек в дверном проёме коридор  кабинет
    px(ctx, 344, 218, 18, 96, "#54351c");
    px(ctx, 346, 220, 14, 92, "#ba8a56");
    px(ctx, 348, 220, 4, 92, "#deb27e");

    // 3. Северная стена: дубовый карниз + кремовая штукатурка + филёнчатая горчичная панель!
    px(ctx, 40, 0, 900, 24, "#3b2818");
    px(ctx, 40, 18, 900, 6, "#66462a");
    px(ctx, 40, 22, 900, 2, "#8f653e");
    px(ctx, 40, 24, 900, 72, "#eee6d0");
    for (let wx = 48; wx < 936; wx += 28) {
      px(ctx, wx, 26, 2, 68, "rgba(156, 140, 110, 0.14)");
      if (wx % 56 === 20) {
        px(ctx, wx + 8, 44, 4, 2, "rgba(255, 252, 242, 0.45)");
      }
    }
    // Фигурный дубовый молдинг и филёнчатые панели нижней части стены (Stardew wainscoting)
    px(ctx, 40, 94, 900, 6, "#6b4929");
    px(ctx, 40, 95, 900, 2, "#a37449");
    px(ctx, 40, 100, 900, 28, "#cbb47a");
    for (let fx = 48; fx < 928; fx += 36) {
      px(ctx, fx, 104, 28, 18, "#b59d63");
      px(ctx, fx + 2, 106, 24, 14, "#d6c189");
      px(ctx, fx + 2, 106, 24, 2, "#e8d8a7");
    }
    px(ctx, 40, 127, 900, 9, "#593c20");
    px(ctx, 40, 127, 900, 2, "#8a6038");

    // Стенд расписания и грамот в коридоре (резная дубовая рама с угловыми штифтами)
    px(ctx, 73, 43, 118, 66, "rgba(45, 30, 18, 0.25)");
    px(ctx, 69, 39, 120, 68, "#452916");
    px(ctx, 71, 41, 116, 64, "#946137");
    px(ctx, 73, 42, 112, 2, "#c28a58");
    px(ctx, 76, 46, 106, 54, "#285e40");
    px(ctx, 76, 46, 106, 2, "#1c452e");
    [
      [83, 53, "#fff8e8"],
      [112, 52, "#ffe68a"],
      [141, 54, "#fff8e8"],
      [93, 75, "#ffd4de"],
      [127, 74, "#d6eeff"],
    ].forEach(([lx, ly, col]) => {
      px(ctx, lx + 2, ly + 2, 23, 17, "rgba(18, 36, 24, 0.34)");
      px(ctx, lx, ly, 23, 17, col);
      px(ctx, lx + 10, ly + 1, 3, 3, "#d42a34");
      px(ctx, lx + 3, ly + 6, 16, 2, "rgba(65, 52, 38, 0.45)");
      px(ctx, lx + 3, ly + 10, 13, 2, "rgba(65, 52, 38, 0.38)");
      px(ctx, lx + 16, ly + 12, 4, 3, "#e3a829"); // золотая печать грамоты
    });

    // Стеклянная витрина с золотыми кубками гимназии
    px(ctx, 217, 39, 90, 96, "rgba(45, 30, 18, 0.24)");
    px(ctx, 213, 35, 92, 97, "#3d2415");
    px(ctx, 215, 37, 88, 93, "#8f5f36");
    px(ctx, 217, 38, 84, 2, "#bf8856");
    px(ctx, 221, 43, 76, 83, "#9bc6e0");
    px(ctx, 223, 45, 20, 79, "#cfeafa");
    px(ctx, 258, 43, 2, 83, "#7a4e2b");
    px(ctx, 221, 74, 76, 4, "#6e4625");
    px(ctx, 221, 103, 76, 4, "#6e4625");
    [232, 254, 276].forEach((tx, idx) => {
      // Золотой кубок с ручками и подставкой
      px(ctx, tx - 1, 56, 12, 18, "#4a2e10");
      px(ctx, tx - 2, 59, 14, 5, "#c9941e");
      px(ctx, tx, 57, 10, 11, "#ebb830");
      px(ctx, tx + 2, 58, 3, 8, "#fff6b3");
      px(ctx, tx + 3, 68, 4, 3, "#c9941e");
      px(ctx, tx + 1, 70, 8, 4, "#5c3918");
      // Грамота с лентой на нижней полке
      px(ctx, tx, 85, 10, 14, "#3d2415");
      px(ctx, tx + 1, 86, 8, 12, idx === 1 ? "#ff5c77" : "#4fa8eb");
      px(ctx, tx + 2, 88, 6, 8, "#fff9eb");
    });

    // БОЛЬШАЯ ШКОЛЬНАЯ МЕЛОВАЯ ДОСКА В РАМЕ ИЗ ДУБА (с лотком, цветными мелками, губкой и указкой!)
    px(ctx, 467, 38, 282, 86, "rgba(42, 28, 16, 0.28)");
    px(ctx, 463, 33, 282, 88, "#3b2314");
    px(ctx, 465, 35, 278, 84, "#946137");
    px(ctx, 467, 36, 274, 3, "#c7905d");
    // Угловые деревянные накладки рамы
    [465, 735].forEach((cx) => {
      px(ctx, cx, 35, 8, 8, "#754a26");
      px(ctx, cx + 2, 37, 3, 3, "#3b2314");
    });
    // Изумрудно-сланцевое полотно доски
    px(ctx, 471, 41, 266, 70, "#1d4730");
    px(ctx, 473, 43, 262, 66, "#235238");
    // Мягкий пиксельный Bayer-дизеринг меловой пыли (верхняя половина доски, ниже свободно под CrispText!)
    for (let dy = 46; dy < 80; dy += 4) {
      for (let dx = 482; dx < 720; dx += 8) {
        const v = hash2d(dx, dy);
        if (v > 0.56) {
          px(ctx, dx + (dy % 8 === 0 ? 2 : 0), dy, 4, 2, "rgba(235, 248, 238, 0.08)");
        }
      }
    }
    // Пиксельные меловые чертежи (график функции, формулы и крошечное сердечко в уголке!)
    px(ctx, 486, 52, 58, 2, "rgba(255, 255, 255, 0.80)");
    px(ctx, 486, 60, 84, 2, "rgba(255, 255, 255, 0.75)");
    px(ctx, 486, 68, 46, 2, "rgba(255, 255, 255, 0.72)");
    // Маленькая система координат и парабола справа
    px(ctx, 616, 48, 2, 26, "rgba(255, 255, 255, 0.68)");
    px(ctx, 604, 64, 28, 2, "rgba(255, 255, 255, 0.68)");
    [[608, 52], [610, 57], [613, 61], [616, 63], [619, 61], [622, 57], [624, 52]].forEach(([gx, gy]) => {
      px(ctx, gx, gy, 2, 2, "#ffe89e");
    });
    px(ctx, 648, 53, 66, 2, "rgba(255, 255, 255, 0.76)");
    px(ctx, 648, 61, 50, 2, "rgba(255, 255, 255, 0.72)");
    // Меловое сердечко в правом верхнем уголке доски
    px(ctx, 720, 47, 2, 2, "#ffb3c1");
    px(ctx, 724, 47, 2, 2, "#ffb3c1");
    px(ctx, 719, 49, 8, 2, "#ffb3c1");
    px(ctx, 721, 51, 4, 2, "#ffb3c1");
    px(ctx, 722, 53, 2, 1, "#ffb3c1");

    // Объёмный дубовый лоток под доской с мелками и войлочной губкой-стиралкой
    px(ctx, 467, 111, 274, 9, "#3b2314");
    px(ctx, 469, 112, 270, 5, "#87562f");
    px(ctx, 471, 112, 266, 2, "#bd8653");
    // Кусочки белого, жёлтого и розового мела
    px(ctx, 512, 109, 10, 3, "#ffffff");
    px(ctx, 526, 110, 8, 2, "#ffe680");
    px(ctx, 538, 110, 7, 2, "#ffadc0");
    // Двухслойная школьная губка-стиралка (деревянная спинка + светлый войлок в мелу)
    px(ctx, 642, 105, 18, 8, "#3b2314");
    px(ctx, 643, 106, 16, 3, "#9c663b");
    px(ctx, 643, 109, 16, 3, "#f0e6d2");
    // Деревянная указка на крючках под лотком
    px(ctx, 556, 119, 88, 2, "#d49b63");
    px(ctx, 556, 121, 88, 1, "#5c391c");

    // Учебный плакат справа от доски в дубовой планке
    px(ctx, 824, 46, 74, 54, "rgba(42, 28, 16, 0.22)");
    px(ctx, 821, 42, 76, 56, "#472c18");
    px(ctx, 823, 44, 72, 4, "#946137");
    px(ctx, 825, 48, 68, 46, "#f7f1e1");
    const cellCols = ["#e88d7a", "#f2cf66", "#7cc47f", "#7ab8e8"];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 7; col++) {
        px(ctx, 830 + col * 8, 54 + r * 9, 6, 7, cellCols[(r + col) % cellCols.length]);
      }
    }

    // Глубокие светлые окна кабинета справа с видом на зимние берёзки Медведево
    [186, 332].forEach((wy) => {
      px(ctx, 924, wy - 3, 22, 110, "#4d3622");
      px(ctx, 927, wy, 18, 104, "#f5f7fa");
      px(ctx, 931, wy + 4, 12, 96, "#8ad0f7");
      // Заснеженные стволы берёз за окном
      px(ctx, 936, wy + 12, 3, 84, "#eef4fa");
      px(ctx, 937, wy + 26, 2, 2, "#3a404d");
      px(ctx, 936, wy + 52, 2, 2, "#3a404d");
      px(ctx, 937, wy + 74, 2, 2, "#3a404d");
      px(ctx, 931, wy + 50, 12, 3, "#f5f7fa");
      px(ctx, 933, wy + 8, 3, 40, "rgba(255, 255, 255, 0.52)");
      // Деревянный подоконник с цветущей геранью в горшочке
      px(ctx, 921, wy + 2, 6, 100, "#dfd5c0");
      px(ctx, 919, wy + 44, 8, 10, "#b85a37");
      px(ctx, 917, wy + 38, 10, 7, "#2f8540");
      px(ctx, 919, wy + 35, 5, 4, "#ff5c7a");
    });

    // Наружный периметр стен + перегородка коридор/кабинет в тёплом дубовом тоне Stardew
    px(ctx, 0, 0, 40, 560, "#2b1e14");
    px(ctx, 940, 0, 40, 560, "#2b1e14");
    px(ctx, 0, 520, 980, 40, "#2b1e14");
    px(ctx, 6, 6, 28, 548, "#3d2b1d");
    px(ctx, 946, 6, 28, 548, "#3d2b1d");
    px(ctx, 6, 526, 968, 28, "#3d2b1d");
    px(ctx, 34, 0, 6, 524, "#66482e");
    px(ctx, 38, 0, 2, 520, "#946b47");
    px(ctx, 940, 0, 6, 524, "#66482e");
    px(ctx, 940, 0, 2, 520, "#946b47");
    px(ctx, 34, 520, 912, 6, "#66482e");
    px(ctx, 38, 520, 904, 2, "#946b47");

    // Межкомнатная стена между коридором и классом
    px(ctx, 344, 136, 18, 82, "#4f351e");
    px(ctx, 344, 314, 18, 206, "#4f351e");
    px(ctx, 347, 136, 12, 79, "#e3d6b5");
    px(ctx, 347, 317, 12, 203, "#e3d6b5");
    px(ctx, 349, 136, 3, 79, "#f5ecd4");
    px(ctx, 349, 317, 3, 203, "#f5ecd4");

    // Двойная остеклённая выходная дверь гимназии
    px(ctx, 112, 518, 116, 34, "#3b2818");
    px(ctx, 117, 521, 51, 27, "#f2f5f8");
    px(ctx, 172, 521, 51, 27, "#f2f5f8");
    px(ctx, 123, 525, 39, 18, "#88c6f0");
    px(ctx, 178, 525, 39, 18, "#88c6f0");
    px(ctx, 126, 527, 12, 14, "#c2e6ff");
    px(ctx, 181, 527, 12, 14, "#c2e6ff");
    px(ctx, 140, 531, 6, 6, "#ffe066");
    px(ctx, 194, 531, 6, 6, "#ffe066");

    // Уютный школьный коврик у выхода
    if (PK) {
      PK.carpet(ctx, 124, 480, 92, 34, { base: "#4c3f61", border: "#dba528", out: "#2d233b" }, 2);
    } else {
      px(ctx, 126, 482, 88, 30, "#4c3f61");
    }

    // Двухступенчатая тень от северной стены
    px(ctx, 40, 136, 900, 6, "rgba(42, 28, 16, 0.24)");
    px(ctx, 40, 142, 900, 6, "rgba(42, 28, 16, 0.10)");

    return c;
  }

  const SCHOOL_ROOM = {
    id: "school",
    title: "МЕДВЕДЕВСКАЯ ГИМНАЗИЯ",
    w: 980,
    h: 560,
    spawnX: 170,
    spawnY: 454,
    floorColor: "#ded6c2",
    bgColor: "#261c14",
    labels: [
      { x: 604, y: 98, text: "2026 * ДО ЗВОНКА 5 МИН", color: "#ffec9e", size: 12, outline: "#143020" },
      { x: 170, y: 502, text: "ВЫХОД", color: "#ffe680", size: 12, outline: "#2b2236" },
    ],

    colliders: [
      { x: 0, y: 0, w: 980, h: 136 },
      { x: 0, y: 0, w: 40, h: 560 },
      { x: 940, y: 0, w: 40, h: 560 },
      { x: 0, y: 520, w: 980, h: 40 },
      { x: 344, y: 136, w: 18, h: 78 },
      { x: 344, y: 314, w: 18, h: 206 },
      { x: 40, y: 200, w: 32, h: 170 },
      { x: 422, y: 158, w: 108, h: 48 },
      { x: 472, y: 256, w: 112, h: 42 },
      { x: 656, y: 256, w: 112, h: 42 },
      { x: 472, y: 342, w: 112, h: 42 },
      { x: 656, y: 342, w: 112, h: 42 },
      { x: 472, y: 428, w: 112, h: 42 },
      { x: 656, y: 428, w: 112, h: 42 },
    ],

    interactables: [
      {
        id: "school_exit",
        kind: "exit",
        x: 170,
        y: 496,
        radius: 56,
        badge: "ВЫХОД",
        title: "Выйти из гимназии на улицу",
        actionText: "ВЫЙТИ",
      },
      {
        id: "school_board_cal",
        kind: "calendar",
        shortLabel: "АЛЬБОМ",
        x: 168,
        y: 172,
        radius: 62,
        badge: "ШКОЛЬНЫЙ СТЕНД ",
        title: "Открыть календарь 2026",
        actionText: "ОТКРЫТЬ",
      },
      {
        id: "school_window",
        kind: "flavor",
        x: 892,
        y: 264,
        radius: 60,
        badge: "ОКНО В МЕДВЕДЕВО",
        title: "Посмотреть на улицу",
        actionText: "ГЛЯНУТЬ",
        bubble: "Скорее бы звонок - и бегом на 30-ю маршрутку до «Астрона»! ",
      },
    ],

    drawBackground(ctx, t) {
      if (!schoolStaticCanvas) schoolStaticCanvas = buildSchoolStaticLayer(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(schoolStaticCanvas, 0, 0);

      // Комичный победный трофей на паркете класса (брызги + пиксельная кучка с мушками) остаётся до выхода из гимназии!
      if (!window.__schoolQuest && window.__schoolPoopTrophy && window.PixelSprites && window.PixelSprites.drawSchoolVictoryTrophy) {
        window.PixelSprites.drawSchoolVictoryTrophy(ctx, window.__schoolPoopTrophy, t);
      }

      // Круглые школьные часы в дубовом корпусе справа от доски
      pixelDisc(ctx, 782, 62, 13, 13, "#3d2415", 1);
      pixelDisc(ctx, 782, 62, 11, 11, "#9c663b", 1);
      pixelDisc(ctx, 782, 62, 9, 9, "#fffaf0", 1);
      px(ctx, 781, 54, 2, 2, "#6e4625");
      px(ctx, 781, 68, 2, 2, "#6e4625");
      px(ctx, 774, 61, 2, 2, "#6e4625");
      px(ctx, 788, 61, 2, 2, "#6e4625");
      px(ctx, 781, 61, 2, 2, "#3d2415");
      px(ctx, 781 + Math.round(Math.cos(t * 2) * 6), 61 + Math.round(Math.sin(t * 2) * 6), 2, 2, "#c92a2a");
      px(ctx, 781 + Math.round(Math.cos(t * 0.25) * 4), 61 + Math.round(Math.sin(t * 0.25) * 4), 2, 2, "#3d2415");

      // Пышные комнатные растения в углах
      drawPottedPlant(ctx, 326, 152, Math.sin(t * 1.8), true);
      drawPottedPlant(ctx, 384, 152, Math.sin(t * 1.8 + 1), false);

      // Гардеробная вешалка в коридоре с текстурой дуба и яркими зимними куртками
      px(ctx, 46, 204, 28, 170, "rgba(42, 28, 16, 0.25)");
      px(ctx, 42, 200, 28, 170, "#3b2314");
      px(ctx, 44, 202, 24, 166, "#855431");
      px(ctx, 46, 202, 5, 166, "#ad7348");
      const jacketCols = [
        ["#2c4a75", "#4b75b3"],
        ["#8f2942", "#c74866"],
        ["#2d6348", "#4d9973"],
        ["#634278", "#8f66ab"],
      ];
      for (let hi = 0; hi < 8; hi++) {
        const hy = 213 + hi * 19;
        px(ctx, 50, hy, 14, 3, "#cfd8e6");
        const [jBase, jHi] = jacketCols[hi % jacketCols.length];
        px(ctx, 51, hy + 3, 14, 12, "#241b18");
        px(ctx, 52, hy + 4, 12, 10, jBase);
        px(ctx, 53, hy + 4, 4, 7, jHi);
      }

      // Массивный учительский стол Stardew с древесными волокнами, выдвижными ящиками, журналом, яблоком и чашкой!
      px(ctx, 422, 200, 112, 10, "rgba(42, 28, 16, 0.26)");
      px(ctx, 420, 156, 112, 50, "#3b2314");
      // Передняя тумба с ящиками и латунными ручками
      px(ctx, 423, 174, 106, 30, "#8f5934");
      px(ctx, 426, 177, 32, 11, "#784827");
      px(ctx, 426, 190, 32, 11, "#784827");
      px(ctx, 494, 177, 32, 24, "#784827");
      px(ctx, 440, 181, 4, 2, "#f2c94c");
      px(ctx, 440, 194, 4, 2, "#f2c94c");
      px(ctx, 508, 187, 4, 2, "#f2c94c");
      // Полированная дубовая столешница с бликами и прожилками дерева
      px(ctx, 421, 158, 110, 17, "#c78e56");
      px(ctx, 423, 159, 106, 4, "#ebb983");
      px(ctx, 425, 160, 48, 2, "#fae0be");
      px(ctx, 434, 166, 26, 2, "#a66f3d");
      px(ctx, 482, 169, 34, 2, "#a66f3d");
      px(ctx, 421, 173, 110, 3, "#7a4a28");
      // Раскрытый красный классный журнал + стопка тетрадей
      px(ctx, 437, 162, 30, 14, "#4d141a");
      px(ctx, 439, 163, 12, 11, "#fff8eb");
      px(ctx, 452, 163, 13, 11, "#d12a34");
      px(ctx, 455, 166, 7, 2, "#ffe07d");
      px(ctx, 441, 166, 8, 1, "#8a96ab");
      px(ctx, 441, 169, 7, 1, "#8a96ab");
      // Спелое зелёное яблоко с листочком и фарфоровая кружка с тёплым чаем
      px(ctx, 493, 162, 9, 9, "#244f15");
      px(ctx, 494, 164, 7, 6, "#6ec92a");
      px(ctx, 495, 164, 3, 2, "#e8ffbf");
      px(ctx, 497, 161, 3, 2, "#3da34d");
      px(ctx, 511, 162, 9, 10, "#2d2836");
      px(ctx, 512, 163, 7, 8, "#f2f6fc");
      px(ctx, 513, 164, 5, 3, "#7d4928");
      px(ctx, 520, 165, 2, 4, "#dce5f2");

      // 6 уютных дубовых парт Stardew (прячутся на время босс-арены Королёвой!)
      const sq = window.__schoolQuest;
      const inBossArena = sq && (sq.stage === "boss_intro" || sq.stage === "boss_fight" || sq.stage === "boss_lost");

      if (!inBossArena) {
        const desks = [
          [472, 256], [656, 256],
          [472, 342], [656, 342],
          [472, 428], [656, 428],
        ];
        desks.forEach(([dx, dy], idx) => {
          // Тень под партой и стульями
          px(ctx, dx + 2, dy + 35, 110, 11, "rgba(42, 28, 16, 0.24)");

          // 2 деревянных стула со спинками и стальным каркасом за партой
          [dx + 15, dx + 71].forEach((cx) => {
            px(ctx, cx, dy + 28, 26, 17, "#3b2314");
            px(ctx, cx + 2, dy + 30, 22, 7, "#b57c47");
            px(ctx, cx + 2, dy + 38, 22, 5, "#915d31");
            px(ctx, cx + 4, dy + 39, 18, 2, "#dba874");
            px(ctx, cx + 3, dy + 43, 3, 4, "#4b5569");
            px(ctx, cx + 20, dy + 43, 3, 4, "#4b5569");
          });

          // Металлические боковые ножки парты
          px(ctx, dx + 4, dy + 28, 5, 11, "#2a303d");
          px(ctx, dx + 5, dy + 29, 3, 9, "#606c85");
          px(ctx, dx + 103, dy + 28, 5, 11, "#2a303d");
          px(ctx, dx + 104, dy + 29, 3, 9, "#606c85");

          // Столешница парты 3/4 из тёплых дубовых досок с текстурой волокон и фаской!
          px(ctx, dx, dy, 112, 33, "#3b2314");
          px(ctx, dx + 2, dy + 2, 108, 24, "#c99259");
          // Верхний солнечный блик по кромке
          px(ctx, dx + 4, dy + 3, 104, 4, "#eac08d");
          px(ctx, dx + 6, dy + 4, 62, 2, "#fae0be");
          // Стык двух дубовых досок и древесные прожилки
          px(ctx, dx + 3, dy + 14, 106, 1, "#9e6a3a");
          px(ctx, dx + 14 + (idx % 3) * 12, dy + 9, 22, 2, "#ad7644");
          px(ctx, dx + 62 - (idx % 2) * 14, dy + 19, 26, 2, "#ad7644");
          px(ctx, dx + 88, dy + 8, 12, 2, "#e0b37e");
          // Передний торец столешницы и полка под учебники
          px(ctx, dx + 2, dy + 26, 108, 5, "#87552b");
          px(ctx, dx + 4, dy + 26, 104, 1, "#a86e3e");

          if (idx === 5) {
            // КАМЧАТКА МИШИ И ДАШИ: голубая и розовая тетрадки, ручки и сердечко «Д+М»!
            px(ctx, dx + 15, dy + 7, 23, 16, "#1c3d66");
            px(ctx, dx + 17, dy + 8, 19, 13, "#62befa");
            px(ctx, dx + 19, dy + 10, 15, 3, "#ffffff");
            px(ctx, dx + 40, dy + 11, 2, 10, "#243b61"); // ручка Миши

            px(ctx, dx + 72, dy + 7, 23, 16, "#751f35");
            px(ctx, dx + 74, dy + 8, 19, 13, "#ff8fa3");
            px(ctx, dx + 76, dy + 10, 15, 3, "#fff0f3");
            px(ctx, dx + 68, dy + 11, 2, 10, "#d93b5e"); // ручка Даши

            // Вырезанное на парте и нарисованное сердечко пары
            px(ctx, dx + 51, dy + 11, 4, 3, "#ff4d6d");
            px(ctx, dx + 57, dy + 11, 4, 3, "#ff4d6d");
            px(ctx, dx + 50, dy + 13, 12, 3, "#ff4d6d");
            px(ctx, dx + 52, dy + 16, 8, 2, "#ff4d6d");
            px(ctx, dx + 54, dy + 18, 4, 2, "#ff4d6d");
            px(ctx, dx + 52, dy + 12, 2, 2, "#ffd4de");
          } else {
            // Раскрытая тетрадка с разлиновкой и пенал/ручка на остальных партах
            const ox = dx + 20 + (idx % 2) * 44;
            px(ctx, ox, dy + 8, 22, 14, "#3b4659");
            px(ctx, ox + 1, dy + 9, 9, 12, "#f7f9fc");
            px(ctx, ox + 11, dy + 9, 10, 12, "#eef3fa");
            px(ctx, ox + 3, dy + 12, 6, 1, "#9aa8bf");
            px(ctx, ox + 13, dy + 12, 6, 1, "#9aa8bf");
            px(ctx, ox + 26, dy + 13, 10, 3, idx % 2 === 0 ? "#3b8ce0" : "#2e9e5b");
          }
        });
      }
    },

    drawOverlay(ctx, t) {
      // Королёва стоит у доски в классе до боя (а если сбежала после комичного поражения с кучкой — на её месте остаётся только победный трофей!)
      if (!window.__schoolQuest && !window.__schoolPoopTrophy && window.PixelSprites && window.PixelSprites.drawKorolevaBoss) {
        window.PixelSprites.drawKorolevaBoss(ctx, 640, 206, 2, {
          state: window.__korolevaDefeated ? "defeated" : "idle",
          t,
          phase2: false,
        });
      }
      if (!window.__schoolQuest && window.__korolevaDefeated) {
        const bob = Math.round(Math.sin(t * 5.4) * 4);
        drawRoomTargetDownArrow(ctx, 170, 476 + bob);
      }

      // Ступенчатые пиксельные солнечные лучи из окон кабинета + золотые пылинки (БЕЗ векторных полигонов!)
      const sunA = 0.085 + 0.025 * Math.sin(t * 1.4);
      const beamCol = `rgba(255, 242, 188, ${sunA.toFixed(3)})`;
      const coreCol = `rgba(255, 248, 214, ${(sunA * 0.65).toFixed(3)})`;
      [186, 332].forEach((wy, wIdx) => {
        for (let step = 0; step < 30; step++) {
          const bx = 924 - step * 8;
          const by = wy + 4 + Math.floor(step * 1.3) * 2;
          px(ctx, bx, by, 8, 100, beamCol);
          if (step < 20) {
            px(ctx, bx, by + 22, 8, 44, coreCol);
          }
        }
        // Плавающие тёплые пылинки в солнечном луче
        for (let m = 0; m < 6; m++) {
          const mx = 730 + ((m * 37 + wIdx * 19) % 180) + Math.round(Math.sin(t * 0.9 + m) * 6);
          const my = wy + 18 + ((m * 23) % 86) + Math.round(Math.cos(t * 1.1 + m) * 4);
          px(ctx, Math.round(mx / 2) * 2, Math.round(my / 2) * 2, 2, 2, "rgba(255, 248, 210, 0.42)");
        }
      });
    },
  };

  /* ==================== ИНТЕРЬЕР 3: ДВОР ДОМА ДАШИ (ул. Мира, 18) ==================== */
  let dashaYardStaticCanvas = null;

  // Уютный многослойный сугроб Stardew Valley с мягкой голубой тенью и снежным гребнем
  function drawSnowdriftCluster(ctx, cx, cy, rx, ry) {
    pixelDisc(ctx, cx, cy + 2, rx, ry, "#9eb4d4", 2);
    pixelDisc(ctx, cx, cy, rx, ry, "#c7d8ed", 2);
    pixelDisc(ctx, cx - 1, cy - 1, Math.max(4, rx - 3), Math.max(3, ry - 1), "#e4effc", 2);
    pixelDisc(ctx, cx - 2, cy - 2, Math.max(3, rx - 7), Math.max(2, ry - 2), "#f7fbff", 2);
  }

  // Трёхмерная деревянно-металлическая зимняя детская горка 3/4 в стиле Stardew Valley (x: 78..146, y: 310..390)
  function drawWinterPlaygroundSlide(ctx) {
    const W_OUT = "#3d2314";
    const W_DARK = "#734425";
    const W_MID = "#9e6339";
    const W_HI = "#cc8d5a";

    // Мягкая тень на снегу под башней и скатом горки
    pixelDisc(ctx, 100, 383, 22, 6, "rgba(32, 38, 64, 0.24)", 2);
    pixelDisc(ctx, 128, 384, 18, 5, "rgba(32, 38, 64, 0.22)", 2);

    // 1. Задние деревянные столбы башенки (x=86..112)
    px(ctx, 86, 326, 6, 54, W_OUT);
    px(ctx, 87, 327, 4, 52, W_DARK);
    px(ctx, 108, 326, 6, 54, W_OUT);
    px(ctx, 109, 327, 4, 52, W_DARK);

    // 2. Боковая деревянная лесенка слева (x=78..88, y=346..382) со ступеньками в снегу
    pixelSeg(ctx, 79, 380, 86, 347, 4, W_OUT);
    pixelSeg(ctx, 79, 380, 86, 347, 2, W_MID);
    pixelSeg(ctx, 85, 382, 91, 349, 4, W_OUT);
    pixelSeg(ctx, 85, 382, 91, 349, 2, W_HI);
    for (let s = 0; s < 5; s++) {
      const rx = 80 + Math.round(s * 1.4);
      const ry = 376 - s * 6;
      px(ctx, rx, ry, 8, 3, W_OUT);
      px(ctx, rx + 1, ry + 1, 6, 1, "#dce6f5");
    }

    // 3. Дощатая площадка башенки на высоте y=346..354
    px(ctx, 84, 345, 32, 10, W_OUT);
    px(ctx, 86, 347, 28, 6, W_MID);
    px(ctx, 87, 347, 26, 2, W_HI);
    for (let bx = 91; bx <= 109; bx += 6) {
      px(ctx, bx, 347, 1, 6, W_DARK);
    }
    // Задние перила-балясины башенки
    px(ctx, 86, 336, 28, 4, W_OUT);
    px(ctx, 87, 337, 26, 2, W_HI);
    for (let px0 = 89; px0 <= 109; px0 += 5) {
      px(ctx, px0, 339, 3, 7, W_DARK);
    }

    // 4. Диагональный стальной синий жёлоб ската в 3/4 перспективе с высокими оранжевыми бортиками!
    // Деревянная опора под концом ската
    px(ctx, 134, 372, 6, 12, W_OUT);
    px(ctx, 135, 373, 4, 10, W_MID);

    // Дальний (верхний) оранжевый бортик жёлоба
    pixelSeg(ctx, 111, 344, 141, 374, 5, "#4d200c");
    pixelSeg(ctx, 111, 344, 141, 374, 3, "#d95620");
    pixelSeg(ctx, 111, 343, 141, 373, 1, "#ff9b5e");

    // Глянцевый синий стальной жёлоб с зимним ледяным бликом вдоль спуска
    for (let i = 0; i <= 16; i++) {
      const k = i / 16;
      const sx = Math.round(108 + k * 30);
      const sy = Math.round(347 + k * 30);
      px(ctx, sx - 2, sy - 1, 10, 9, "#193866");
      px(ctx, sx - 1, sy, 8, 7, "#2a69b8");
      px(ctx, sx, sy + 1, 6, 5, "#4593eb");
      px(ctx, sx + 1, sy + 2, 3, 2, "#a8daff");
      if (i % 3 === 1) {
        px(ctx, sx + 2, sy + 2, 2, 1, "#eef8ff");
      }
    }
    // Горизонтальный выкат внизу горки
    px(ctx, 134, 375, 11, 8, "#193866");
    px(ctx, 135, 376, 9, 6, "#3b84d9");
    px(ctx, 136, 377, 7, 2, "#9ed4ff");

    // Ближний (передний) объёмный оранжевый бортик жёлоба
    pixelSeg(ctx, 106, 351, 136, 381, 5, "#4d200c");
    pixelSeg(ctx, 106, 351, 136, 381, 3, "#e86428");
    pixelSeg(ctx, 106, 350, 136, 380, 1, "#ffa76e");

    // 5. Передние резные столбы башенки и переднее ограждение с оранжевой панелью
    px(ctx, 88, 328, 6, 55, W_OUT);
    px(ctx, 89, 329, 4, 53, W_MID);
    px(ctx, 89, 329, 2, 53, W_HI);

    px(ctx, 104, 328, 6, 55, W_OUT);
    px(ctx, 105, 329, 4, 53, W_MID);
    px(ctx, 105, 329, 2, 53, W_HI);

    // Передний щиток-ограждение на площадке с тёплым оранжевым акцентом двора
    px(ctx, 92, 338, 14, 11, "#4d200c");
    px(ctx, 93, 339, 12, 9, "#e36227");
    px(ctx, 94, 340, 10, 3, "#ff9859");
    // Деревянная распорка между передними столбами внизу
    px(ctx, 92, 366, 14, 5, W_OUT);
    px(ctx, 93, 367, 12, 3, W_MID);

    // 6. Двускатная деревянно-черепичная крыша башенки с пышной снежной шапкой!
    for (let row = 0; row < 11; row++) {
      const hw = 7 + Math.floor(row * 1.4);
      const ry = 313 + row * 1.5;
      px(ctx, 99 - hw - 1, ry, (hw + 1) * 2, 3, "#45191c");
      px(ctx, 99 - hw, ry + 1, hw * 2, 2, row % 2 === 0 ? "#b83b2e" : "#d95338");
    }
    // Пухлая зимняя снежная шапка на скатах крыши со свесами
    px(ctx, 88, 311, 22, 4, "#dce9f7");
    px(ctx, 91, 309, 16, 4, "#f4f9ff");
    px(ctx, 94, 308, 10, 2, "#ffffff");
    for (let sx = 81; sx <= 113; sx += 6) {
      const drop = 3 + ((sx * 3) % 3);
      px(ctx, sx, 326, 5, drop, "#bfd2eb");
      px(ctx, sx, 325, 5, 3, "#f2f8ff");
      px(ctx, sx + 1, 325, 3, 2, "#ffffff");
    }

    // 7. Пушистый сугроб снега у выката горки и у оснований столбов
    drawSnowdriftCluster(ctx, 141, 383, 10, 4);
    drawSnowdriftCluster(ctx, 91, 382, 7, 3);
    drawSnowdriftCluster(ctx, 107, 382, 7, 3);
  }

  function buildDashaYardStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Сумеречное зимнее звёздное небо (ступенчатые пиксельные полосы Stardew!)
    px(ctx, 0, 0, room.w, 22, "#121d3b");
    px(ctx, 0, 22, room.w, 20, "#18274d");
    px(ctx, 0, 42, room.w, 22, "#213563");
    for (let sx = 8; sx < room.w; sx += 8) {
      if (hash2d(sx, 7) > 0.72) {
        const col = hash2d(sx, 13) > 0.5 ? "#fff6d1" : "#a8c6f0";
        px(ctx, sx, 6 + Math.floor(hash2d(sx, 3) * 30), 2, 2, col);
      }
    }

    // 2. Заснеженный двор на 16×16 зимних тайлах PixelKit
    if (PK) {
      for (let ty = 192; ty < room.h; ty += 32) {
        for (let tx = 0; tx < room.w; tx += 32) {
          PK.grassTile(ctx, tx, ty, "winter", 23, 2);
        }
      }
    } else {
      px(ctx, 0, 194, room.w, room.h - 194, "#d5e4f5");
    }

    // 3. Асфальтовая дворовая дорога, парковка справа и дорожка к подъезду №2 Даши
    px(ctx, 620, 224, 412, 300, "#484f5e");
    px(ctx, 468, 496, 564, 88, "#484f5e");
    px(ctx, 496, 224, 88, 280, "#484f5e");

    // Фактура зернистого зимнего асфальта, колеи шин и снежной позёмки
    for (let ay = 224; ay < 584; ay += 4) {
      for (let ax = 468; ax < 1032; ax += 4) {
        const onRoad = (ax >= 620 && ay <= 524) || ay >= 496 || (ax >= 496 && ax <= 584);
        if (!onRoad) continue;
        const v = hash2d(ax, ay);
        if (v > 0.79) {
          px(ctx, ax, ay, 4, 2, "rgba(225, 238, 255, 0.30)");
        } else if (v < 0.16) {
          px(ctx, ax, ay, 4, 2, "rgba(26, 30, 44, 0.22)");
        }
      }
    }

    // Каменные бордюры с пиксельными шапочками снега вдоль дорожек!
    const drawSnowyCurbV = (cx, y1, y2) => {
      px(ctx, cx, y1, 6, y2 - y1, "#5c6475");
      px(ctx, cx + 1, y1, 4, y2 - y1, "#8590a3");
      for (let sy = y1; sy < y2 - 8; sy += 14) {
        if (hash2d(cx, sy) > 0.32) {
          const sh = 6 + Math.floor(hash2d(cx + 3, sy) * 6);
          px(ctx, cx - 1, sy, 7, sh, "#c8d9ed");
          px(ctx, cx, sy, 5, sh - 2, "#f0f7ff");
        }
      }
    };
    drawSnowyCurbV(492, 224, 494);
    drawSnowyCurbV(584, 224, 494);
    drawSnowyCurbV(616, 224, 494);
    // Горизонтальный снежный бордюр у нижнего проезда
    px(ctx, 468, 492, 152, 6, "#5c6475");
    px(ctx, 468, 493, 152, 3, "#8e99ad");
    for (let sx = 472; sx < 614; sx += 16) {
      if (sx < 494 || sx > 584) {
        px(ctx, sx, 491, 10, 4, "#eef6ff");
        px(ctx, sx + 1, 494, 8, 2, "#bfd1e8");
      }
    }

    // Фирменный зелёно-жёлтый бордюр вдоль дома ул. Мира, 18 со снежными намётами!
    for (let cx = 56; cx < 1024; cx += 24) {
      px(ctx, cx, 204, 24, 10, "#2b3024");
      px(ctx, cx + 1, 206, 22, 6, (cx / 24) % 2 === 0 ? "#2e7d32" : "#f2c54b");
      px(ctx, cx + 2, 206, 20, 2, (cx / 24) % 2 === 0 ? "#52ad57" : "#ffe380");
      if (hash2d(cx, 205) > 0.48) {
        px(ctx, cx + 4, 203, 12, 3, "#eef6ff");
      }
    }

    // Утоптанная песчано-снежная площадка слева с мягкой снежной кромкой
    px(ctx, 66, 264, 182, 184, "#c9c5ba");
    for (let py = 266; py < 446; py += 6) {
      for (let px0 = 68; px0 < 246; px0 += 6) {
        const v = hash2d(px0 + 5, py + 9);
        if (v > 0.58) {
          px(ctx, px0, py, 6, 4, "#e0eaf7");
        } else if (v < 0.20) {
          px(ctx, px0, py, 4, 4, "#b3ab98");
        }
      }
    }

    // Органичные зимние сугробы Stardew вдоль цоколя дома, углов забора и газона!
    const drifts = [
      [88, 218, 18, 5], [156, 217, 15, 4], [288, 218, 20, 5], [364, 217, 16, 4],
      [602, 218, 14, 4], [742, 218, 20, 5], [878, 218, 16, 5],
      [78, 452, 16, 5], [244, 450, 18, 5], [278, 398, 15, 4],
      [438, 466, 18, 5], [332, 526, 22, 6], [142, 538, 20, 6],
    ];
    drifts.forEach(([dx, dy, rx, ry]) => drawSnowdriftCluster(ctx, dx, dy, rx, ry));

    // 4. ГЛАВНЫЙ КИРПИЧНЫЙ ФАСАД ДОМА ДАШИ (ул. Мира, 18, тёплые контуры Stardew!)
    const Ob = "#453318";
    const Om = "#3d141c";

    // Высокая 8-этажная башня-пристрой справа
    px(ctx, 896, 12, 160, 194, Ob);
    px(ctx, 900, 16, 152, 188, "#d4b35d");
    for (let ky = 36; ky <= 142; ky += 6) {
      px(ctx, 900, ky, 152, 2, "rgba(148, 110, 38, 0.24)");
    }
    px(ctx, 896, 12, 160, 22, "#7d2934");
    px(ctx, 900, 14, 152, 5, "#a33c4c");
    px(ctx, 896, 10, 160, 4, "#eef6ff");
    px(ctx, 900, 146, 152, 24, "#bd634c");
    px(ctx, 900, 170, 152, 34, "#5a6169");
    px(ctx, 900, 178, 152, 3, "#c9a64d");
    px(ctx, 900, 188, 152, 3, "#c9a64d");

    // Основное 6-этажное крыло ул. Мира, 18 (x: 48..904)
    px(ctx, 48, 34, 856, 172, Ob);
    px(ctx, 52, 194, 848, 12, "#2e2624");
    px(ctx, 52, 166, 848, 28, "#5a6169");
    px(ctx, 52, 170, 848, 2, "#484e57");
    px(ctx, 52, 174, 848, 3, "#c9a64d");
    px(ctx, 52, 184, 848, 3, "#c9a64d");
    px(ctx, 52, 162, 848, 4, "#efe6d2");
    px(ctx, 52, 168, 848, 2, "#f2c54b");

    // 2-й этаж: терракотово-лососёвый кирпич
    px(ctx, 52, 138, 848, 24, "#bd634c");
    px(ctx, 52, 138, 848, 3, "#d67d65");
    px(ctx, 52, 159, 848, 3, "#964a37");

    // 3–5-й этажи: бледно-жёлтый силикатный кирпич с фактурой кладки
    px(ctx, 52, 66, 848, 72, "#d4b35d");
    px(ctx, 52, 66, 848, 4, "#b5903e");
    for (let ky = 72; ky <= 134; ky += 6) {
      px(ctx, 52, ky, 848, 2, "rgba(148, 110, 38, 0.26)");
      for (let kx = 56 + ((ky / 6) % 2) * 10; kx < 890; kx += 22) {
        px(ctx, kx, ky + 2, 8, 2, "#e3c778");
      }
    }

    // 6-й этаж: бордово-красная мансарда с фальцами, ограждением и снегом
    px(ctx, 46, 34, 860, 34, Om);
    px(ctx, 48, 36, 856, 30, "#7d2934");
    px(ctx, 50, 38, 852, 6, "#a33c4c");
    for (let fx = 60; fx < 896; fx += 18) {
      px(ctx, fx, 42, 2, 22, "#631e28");
    }
    px(ctx, 46, 32, 860, 5, "#eef6ff");
    for (let rx = 56; rx < 900; rx += 14) {
      px(ctx, rx, 24, 2, 8, "#626d82");
    }
    px(ctx, 52, 24, 850, 2, "#7b879e");

    // 3 вертикальные терракотовые пилястры подъездов (206, 446, 666) + трубы + водостоки
    [206, 446, 666].forEach((pxX, pIdx) => {
      px(ctx, pxX - 2, 34, 38, 166, "#964a37");
      px(ctx, pxX, 34, 34, 164, "#bd634c");
      px(ctx, pxX + 2, 34, 4, 164, "#d47b63");
      // Кирпичная труба на крыше
      px(ctx, pxX + 2, 18, 30, 16, Ob);
      px(ctx, pxX + 4, 20, 26, 14, "#d4b35d");
      px(ctx, pxX + 8, 12, 18, 10, "#7d2934");
      px(ctx, pxX + 8, 10, 18, 3, "#eef6ff");
      // Белая водосточная труба с хомутами
      px(ctx, pxX - 6, 36, 4, 168, "#eef4fa");
      px(ctx, pxX - 3, 36, 1, 168, "#9aa8bd");
      for (let cy = 54; cy < 196; cy += 28) {
        px(ctx, pxX - 7, cy, 6, 2, "#7b879e");
      }
      // Узкие окна лестничных площадок
      for (let sy = 44; sy <= 144; sy += 24) {
        px(ctx, pxX + 9, sy, 16, 16, "#3b322a");
        px(ctx, pxX + 11, sy + 2, 12, 12, "#ffe082");
        px(ctx, pxX + 12, sy + 3, 4, 5, "#fff7d1");
        px(ctx, pxX + 16, sy + 2, 2, 12, "#eef4fa");
      }
      // Бордовый козырёк со снежной шапкой и металлическая подъездная дверь с домофоном
      px(ctx, pxX - 8, 166, 50, 10, Om);
      px(ctx, pxX - 6, 168, 46, 6, "#7d2934");
      px(ctx, pxX - 7, 164, 48, 4, "#f2f8ff");
      px(ctx, pxX - 5, 164, 44, 2, "#ffffff");
      px(ctx, pxX + 4, 176, 26, 28, "#242830");
      px(ctx, pxX + 7, 179, 20, 24, "#485061");
      px(ctx, pxX + 14, 182, 6, 12, "#ffe28a");
      px(ctx, pxX + 23, 190, 2, 4, "#5ce08e"); // огонёк домофона
      if (pIdx === 1) {
        // Синяя табличка подъезда «2» (чёткая целочисленная пиксельная рамка)
        px(ctx, pxX + 7, 152, 20, 12, "#d8e6f7");
        px(ctx, pxX + 8, 153, 18, 10, "#153d7a");
      }
    });

    // Белые пластиковые окна квартир вдоль всего фасада
    const bayXs = [72, 114, 156, 264, 308, 352, 396, 504, 548, 592, 720, 764, 808, 852, 922, 964, 1006];
    const rowYs = [42, 72, 96, 120, 144, 170];
    rowYs.forEach((wy, ri) => {
      bayXs.forEach((wx, wi) => {
        if (wx > 890 && ri === 0) return;
        const lit = (ri + wi) % 3 !== 1;
        px(ctx, wx, wy, 24, 18, "#423a31");
        px(ctx, wx + 2, wy + 2, 20, 14, lit ? "#ffe28a" : "#557fa8");
        px(ctx, wx + 4, wy + 4, 6, 6, lit ? "#fff8d6" : "#8ec0eb");
        px(ctx, wx + 11, wy + 2, 2, 14, "#eef4fa");
        px(ctx, wx - 1, wy + 16, 26, 2, "#f2f7ff"); // заснеженный подоконник
        if (ri === 2 && wi === 7) {
          // Новогодняя ёлочка с гирляндой в окне Даши над 2-м подъездом!
          px(ctx, wx + 4, wy + 6, 7, 9, "#227548");
          px(ctx, wx + 7, wy + 5, 2, 2, "#ff4d6d");
          px(ctx, wx + 5, wy + 10, 2, 2, "#72efdd");
        }
      });
    });

    // 5. Боковые стены-рамки двора + кованый зелёный заборчик детской площадки со снегом
    px(ctx, 0, 0, 44, room.h, "#222533");
    px(ctx, room.w - 44, 0, 44, room.h, "#222533");
    px(ctx, 40, 0, 4, room.h, "#485063");
    px(ctx, room.w - 44, 0, 4, room.h, "#485063");

    // Секционный зелёный заборчик площадки слева со снежком на столбиках и верхней перекладине
    px(ctx, 60, 258, 194, 8, "#194724");
    px(ctx, 60, 258, 8, 194, "#194724");
    px(ctx, 62, 260, 190, 4, "#348f4a");
    px(ctx, 62, 260, 4, 190, "#348f4a");
    // Тонкая решётка секций заборчика
    for (let rx = 68; rx < 250; rx += 8) {
      px(ctx, rx, 259, 2, 7, "#235e32");
    }
    for (let fx = 62; fx <= 250; fx += 24) {
      px(ctx, fx, 253, 5, 17, "#194724");
      px(ctx, fx + 1, 255, 3, 13, "#56bd6c");
      px(ctx, fx, 252, 5, 2, "#f0f7ff"); // снежная шапочка на столбике
    }
    for (let fy = 282; fy <= 446; fy += 24) {
      px(ctx, 59, fy, 9, 5, "#194724");
      px(ctx, 61, fy + 1, 5, 3, "#56bd6c");
      px(ctx, 60, fy - 1, 7, 2, "#f0f7ff");
    }

    // Очаровательная 3/4 деревянно-металлическая зимняя детская горка Stardew Valley!
    drawWinterPlaygroundSlide(ctx);

    // 6. Припаркованные машины справа со снежными сугробами у колёс
    const parked = [
      { x: 920, y: 274, col: "#6b1f30" },
      { x: 920, y: 344, col: "#c4cad6" },
      { x: 920, y: 414, col: "#2c3140" },
    ];
    parked.forEach((car) => {
      drawSnowdriftCluster(ctx, car.x + 36, car.y + 18, 14, 4);
      if (window.PixelSprites && window.PixelSprites.drawCar) {
        window.PixelSprites.drawCar(ctx, car.x, car.y, 2, car.col, true);
      }
    });

    // Нижняя выходная дорожка (ВЫХОД на ул. Мира)
    px(ctx, 0, room.h - 40, 470, 40, "#1e222e");
    px(ctx, 610, room.h - 40, room.w - 610, 40, "#1e222e");
    px(ctx, 0, room.h - 40, 470, 4, "#3d4559");
    px(ctx, 610, room.h - 40, room.w - 610, 4, "#3d4559");
    px(ctx, 470, room.h - 14, 140, 14, "#394052");

    return c;
  }

  const DASHA_YARD_ROOM = {
    id: "dasha_house",
    title: "ДВОР ДАШИ • ул. Мира, 18",
    w: 1080,
    h: 620,
    spawnX: 540,
    spawnY: 540,
    floorColor: "#d5e4f5",
    bgColor: "#121d3b",
    labels: [
      { x: 463, y: 162, text: "2", color: "#ffffff", size: 12, outline: "#153d7a" },
      { x: 566, y: 158, text: "ул. Мира, 18", color: "#ffffff", size: 12, bg: "#153d7a", border: "#d8e6f7" },
      { x: 540, y: 600, text: "▼ ВЫХОД НА УЛ. МИРА", color: "#ffe07d", size: 12, bg: "rgba(24, 20, 34, 0.94)", border: "#ffe07d" },
    ],

    colliders: [
      { x: 0, y: 0, w: 1080, h: 212 },
      { x: 0, y: 0, w: 46, h: 620 },
      { x: 1034, y: 0, w: 46, h: 620 },
      { x: 0, y: 582, w: 468, h: 38 },
      { x: 612, y: 582, w: 468, h: 38 },
      { x: 78, y: 312, w: 66, h: 78 },
      { x: 148, y: 280, w: 68, h: 48 },
      { x: 868, y: 244, w: 112, h: 190 },
    ],

    interactables: [
      {
        id: "yard_exit",
        kind: "exit",
        x: 540,
        y: 562,
        radius: 52,
        badge: "ВЫХОД",
        title: "Выйти обратно на ул. Кирова",
        actionText: "ВЫЙТИ",
      },
      {
        id: "dasha_door",
        kind: "podiezd_enter",
        shortLabel: "ПОДЪЕЗД №2",
        x: 463,
        y: 228,
        radius: 64,
        badge: "ПОДЪЕЗД №2 • ул. Мира, 18",
        title: "Зайти в подъезд №2",
        actionText: "В ПОДЪЕЗД",
      },
      {
        id: "yard_swing",
        kind: "swing",
        shortLabel: "КАЧЕЛИ",
        x: 182,
        y: 346,
        radius: 54,
        badge: "КАЧЕЛИ ВО ДВОРЕ",
        title: "Покачаться вдвоём на качелях",
        actionText: "ПОКАЧАТЬСЯ",
      },
      {
        id: "yard_cat",
        kind: "flavor",
        x: 396,
        y: 234,
        radius: 52,
        badge: "РЫЖИЙ КОТ ",
        title: "Погладить дворового котика",
        actionText: "ПОГЛАДИТЬ",
        bubble: "Мурр~ Рыжий кот у твоего подъезда знает, что мы самая милая пара!",
      },
    ],

    drawBackground(ctx, t) {
      if (!dashaYardStaticCanvas) dashaYardStaticCanvas = buildDashaYardStaticLayer(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(dashaYardStaticCanvas, 0, 0);

      // Фактурные деревянно-кованые качели двора (ТОЧНЫЕ координаты рамы: top 148,280,68,8; стойки 150 и 206 для drawSwingScene!)
      const swingX = Math.round(Math.sin(t * 2.1) * 4);
      drawRoomShadow(ctx, 154, 342, 12, 4, 3);
      drawRoomShadow(ctx, 210, 342, 12, 4, 3);
      if (!window.__swingActive) {
        pixelDisc(ctx, 182 + swingX, 340, 22, 5, "rgba(18, 24, 42, 0.24)", 2);
      }

      // Задние раскосы А-образных опор для 3/4 глубины
      pixelSeg(ctx, 154, 286, 147, 336, 4, "#471c09");
      pixelSeg(ctx, 154, 286, 147, 336, 2, "#a84219");
      pixelSeg(ctx, 210, 286, 217, 336, 4, "#471c09");
      pixelSeg(ctx, 210, 286, 217, 336, 2, "#a84219");

      // Главные стойки 150 и 206 с 3-тоновой текстурой дерева/металла и коваными башмаками
      [150, 206].forEach((px0) => {
        px(ctx, px0, 286, 8, 56, "#4d1f0a");
        px(ctx, px0 + 1, 287, 6, 53, "#c44c1d");
        px(ctx, px0 + 2, 287, 3, 53, "#e66229");
        px(ctx, px0 + 2, 288, 1, 50, "#ff9b5e");
        // Стальные хомуты и нижние опоры в снегу
        px(ctx, px0 - 1, 336, 10, 6, "#2c3342");
        px(ctx, px0, 337, 8, 3, "#6d7891");
        px(ctx, px0 - 2, 340, 12, 3, "#eef6ff");
      });

      // Верхняя перекладина (148, 280, 68, 8) + стальные кронштейны подвеса на 166 и 198 + снежок сверху
      px(ctx, 154, 278, 22, 2, "#eef6ff");
      px(ctx, 188, 278, 20, 2, "#eef6ff");
      px(ctx, 148, 280, 68, 8, "#5c250b");
      px(ctx, 150, 282, 64, 4, "#e66229");
      px(ctx, 151, 282, 62, 1, "#ff9d63");
      // Болтовые угловые накладки и кольца цепей (166 и 198)
      [150, 206].forEach((bx) => {
        px(ctx, bx, 281, 8, 6, "#32394a");
        px(ctx, bx + 2, 283, 2, 2, "#cfd8e8");
      });
      px(ctx, 165, 285, 4, 3, "#aebad1");
      px(ctx, 197, 285, 4, 3, "#aebad1");

      if (!window.__swingActive) {
        // Звенья стальных цепей и резная синяя деревянная доска сиденья
        const topShift = Math.round(swingX * 0.4);
        for (let cy = 287; cy < 318; cy += 3) {
          const u = (cy - 287) / 31;
          const lx = Math.round(166 + topShift * (1 - u) + swingX * u);
          const rx = Math.round(198 + topShift * (1 - u) + swingX * u);
          const col = cy % 6 === 0 ? "#eef4fc" : "#a8b5c9";
          px(ctx, lx, cy, 2, 3, col);
          px(ctx, rx, cy, 2, 3, col);
        }
        px(ctx, 163 + swingX, 318, 38, 8, "#16346b");
        px(ctx, 165 + swingX, 319, 34, 5, "#3b8ce0");
        px(ctx, 166 + swingX, 319, 32, 2, "#85c2ff");
      }

      // Фонарные столбы двора + пышная зимняя ёлка Stardew + рыжий кот у подъезда
      const flicker = Math.sin(t * 4.5) * 0.5 + 0.5;
      if (window.PixelSprites) {
        window.PixelSprites.drawStreetlamp(ctx, 324, 224, 2, flicker);
        window.PixelSprites.drawStreetlamp(ctx, 836, 224, 2, flicker);
        window.PixelSprites.drawPineTree(ctx, 560, 226, 2, "winter");
        window.PixelSprites.drawPixelCat(ctx, 396, 224, 2, t);
      }
    },

    drawOverlay(ctx, t) {
      // Пиксельный ступенчатый провод через зимний двор с инеем
      for (let wx = 44; wx < 1036; wx += 4) {
        const u = (wx - 44) / (1036 - 44);
        const sag = 4 * u * (1 - u);
        const wy = Math.round((70 * (1 - u) + 52 * u + sag * 34) / 2) * 2;
        px(ctx, wx, wy, 4, 2, "rgba(24, 30, 48, 0.62)");
        if (wx % 12 === 0) {
          px(ctx, wx, wy - 1, 4, 1, "rgba(225, 240, 255, 0.35)");
        }
      }

      // Гопники стоят во дворе только на зимнем Шаге 7 (на осеннем Шаге 6а двор тихий и мирный!)
      const G = window.PixelSprites;
      const yq = window.__yardQuest;
      if (!window.__yardGopniksDefeated && !window.__yardPeacefulAutumn && G && G.drawGopnik) {
        if (!yq) {
          G.drawGopnik(ctx, 350, 340, 2.1, { t, variant: "skinny", state: "squat", facingLeft: false });
          G.drawGopnik(ctx, 540, 310, 2.1, { t, variant: "adidas", state: "squat", facingLeft: false });
          G.drawGopnik(ctx, 730, 345, 2.1, { t, variant: "adidas", state: "squat", facingLeft: true });
        }
        if (!yq || yq.wave === 1) {
          G.drawGopnik(ctx, 262, 300, 2.1, { t, variant: "adidas", state: "squat", facingLeft: false });
          G.drawGopnik(ctx, 650, 252, 2.4, { t, variant: "boss_gopnik", state: "squat", facingLeft: true });
          G.drawGopnik(ctx, 840, 330, 2.1, { t, variant: "adidas", state: "squat", facingLeft: true });
        }
      }

      if (!yq && window.__yardArrowTarget === "podiezd") {
        const bob = Math.round(Math.sin(t * 5.6) * 4);
        drawRoomTargetDownArrow(ctx, 463, 198 + bob);
      } else if (!yq && window.__yardArrowTarget === "exit") {
        const bob = Math.round(Math.sin(t * 5.6) * 4);
        drawRoomTargetDownArrow(ctx, 540, 542 + bob);
      }
    },
  };

  /* ==================== ИНТЕРЬЕР 3Б: ПОДЪЕЗД №2 (ул. Мира, 18) ====================
     Настоящий тёплый российский подъезд: жёлтая штукатурка (#ebd080), жёлто-охристая
     масляная панель (#c9a84c / #b6943c) с тёмно-охристой полосой (#8b6f2a), плитка
     терраццо с крошкой (#b9b6ac / #9c988e / #d0cdc3), лестница вниз слева, лестница
     вверх справа к квартире Даши и уютный уголок у высокого окна между лестницами!
     ========================================================================== */
  let podiezdStaticCanvas = null;

  function drawTerrazzoZone(ctx, x0, y0, w, h, shadeShift) {
    const ts = 24;
    const cA = shadeShift ? "#c3c0b6" : "#b9b6ac";
    const cB = shadeShift ? "#b5b2a8" : "#aca99f";
    const grout = "#87837a";
    px(ctx, x0, y0, w, h, cA);
    for (let ty = y0; ty < y0 + h; ty += ts) {
      const rh = Math.min(ts, y0 + h - ty);
      for (let tx = x0; tx < x0 + w; tx += ts) {
        const rw = Math.min(ts, x0 + w - tx);
        const checker = (((tx - x0) / ts + (ty - y0) / ts) | 0) % 2 === 1;
        px(ctx, tx, ty, rw, rh, checker ? cB : cA);
        px(ctx, tx, ty, rw, 2, grout);
        px(ctx, tx, ty, 2, rh, grout);
        if (rw > 6 && rh > 6) {
          px(ctx, tx + 2, ty + 2, rw - 4, 2, "#cac7bd");
        }
        // Детерминированная мраморная крошка советского терраццо (0 мерцания!)
        for (let k = 0; k < 5; k++) {
          const hx = tx + 4 + Math.floor(hash2d(tx + k * 13, ty + 7) * Math.max(2, rw - 8));
          const hy = ty + 4 + Math.floor(hash2d(tx + 19, ty + k * 17) * Math.max(2, rh - 8));
          const chipCol = k % 3 === 0 ? "#d0cdc3" : (k % 2 === 0 ? "#9c988e" : "#dedbd2");
          px(ctx, Math.round(hx / 2) * 2, Math.round(hy / 2) * 2, 2, 2, chipCol);
        }
      }
    }
  }

  function buildPodiezdStaticLayer(room) {
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Тёмный архитектурный фон разреза стен подъезда
    px(ctx, 0, 0, room.w, room.h, "#1a1718");

    // 1. Полы терраццо: основная площадка (x: 36..688, y: 138..446) + верхняя площадка у квартиры Даши (x: 556..884, y: 138..228)
    drawTerrazzoZone(ctx, 36, 138, 652, 308, false);
    drawTerrazzoZone(ctx, 556, 138, 328, 90, true);

    // Архитектурный срез под приподнятой правой площадкой (x: 690..884, y: 228..446)
    px(ctx, 688, 226, 198, 222, "#241f1e");
    px(ctx, 690, 228, 194, 18, "#7d6834");
    px(ctx, 690, 228, 194, 4, "#a68b46");
    px(ctx, 690, 244, 194, 4, "#4a3c1c");

    // 2. Главная северная стена подъезда: тёплая жёлтая штукатурка (#ebd080) + охристая масляная панель (#c9a84c / #b6943c) + кант (#8b6f2a)!
    // Потолочный карниз
    px(ctx, 36, 0, room.w - 72, 18, "#332a20");
    px(ctx, 36, 14, room.w - 72, 4, "#5c4c38");
    // Верхняя половина стены — тёплая жёлтая побелка/штукатурка
    px(ctx, 36, 18, room.w - 72, 60, "#ebd080");
    px(ctx, 36, 18, room.w - 72, 4, "#f5df98");
    for (let wx = 48; wx < room.w - 48; wx += 32) {
      px(ctx, wx, 24, 2, 50, "rgba(182, 148, 60, 0.16)");
      if (wx % 64 === 16) {
        px(ctx, wx + 8, 34, 4, 2, "#f7e5a6");
      }
    }
    // Чёткая тёмно-охристая масляная полоса-кант (#8b6f2a)
    px(ctx, 36, 78, room.w - 72, 6, "#8b6f2a");
    px(ctx, 36, 82, room.w - 72, 2, "#69521c");
    // Нижняя половина стены — классическая глянцевая жёлто-охристая масляная краска подъезда (#c9a84c / #b6943c)
    px(ctx, 36, 84, room.w - 72, 48, "#c9a84c");
    px(ctx, 36, 106, room.w - 72, 26, "#b6943c");
    for (let sx = 52; sx < room.w - 56; sx += 44) {
      px(ctx, sx, 86, 14, 2, "#dec068");
      px(ctx, sx + 4, 90, 8, 2, "#d6b65c");
    }
    // Бетонный плинтус и мягкая SE-тень вдоль стены
    px(ctx, 36, 132, room.w - 72, 6, "#6b5726");
    px(ctx, 36, 138, room.w - 72, 6, "rgba(24, 22, 34, 0.22)");
    px(ctx, 36, 144, room.w - 72, 4, "rgba(24, 22, 34, 0.09)");

    // Вертикальный пилястр-угол между нишей окна и повышенной площадкой верхнего этажа (x = 548..558)
    px(ctx, 548, 18, 10, 120, "#d4b663");
    px(ctx, 548, 78, 10, 6, "#785e21");
    px(ctx, 548, 84, 10, 48, "#a68532");
    px(ctx, 556, 18, 2, 120, "#6e5822");

    // Боковые стены подъезда в цвет жёлто-охристой панели
    px(ctx, 28, 18, 8, 430, "#8b6f2a");
    px(ctx, 32, 18, 4, 430, "#c9a84c");
    px(ctx, 884, 18, 8, 212, "#8b6f2a");
    px(ctx, 884, 18, 4, 212, "#c9a84c");

    // 3. СОВЕТСКИЕ МЕТАЛЛИЧЕСКИЕ ПОЧТОВЫЕ ЯЩИКИ СЛЕВА (x: 68..178, y: 40..108)
    px(ctx, 72, 44, 108, 66, "rgba(24, 22, 34, 0.24)");
    px(ctx, 68, 40, 108, 66, "#253042");
    px(ctx, 70, 42, 104, 62, "#4c6687");
    px(ctx, 70, 42, 104, 3, "#7ea0c7");
    for (let col = 0; col < 4; col++) {
      const bx = 74 + col * 25;
      for (let row = 0; row < 3; row++) {
        const by = 47 + row * 18;
        px(ctx, bx, by, 21, 15, "#2b394f");
        px(ctx, bx + 1, by + 1, 19, 13, "#5a789e");
        px(ctx, bx + 2, by + 2, 17, 2, "#8ab0db");
        px(ctx, bx + 4, by + 6, 11, 2, "#1e2736"); // щель для писем
        px(ctx, bx + 16, by + 9, 2, 3, "#dfe8f5"); // замочек
      }
    }
    // Зелёный электрощиток рядом с почтовыми ящиками (x: 198..232, y: 50..102)
    px(ctx, 200, 52, 34, 52, "rgba(24, 22, 34, 0.22)");
    px(ctx, 198, 50, 34, 52, "#2c3630");
    px(ctx, 200, 52, 30, 48, "#6a7d6f");
    px(ctx, 202, 54, 26, 2, "#92a898");
    px(ctx, 224, 74, 3, 6, "#232a26");
    px(ctx, 211, 64, 8, 8, "#e8c547");
    px(ctx, 214, 66, 2, 4, "#241d12");

    // 4. ВЫСОКОЕ ЯРКОЕ ОКНО В УГЛУ МЕЖДУ ДВУМЯ ЛЕСТНИЦАМИ (x: 428..510, y: 24..106)!
    // Ниша окна и белая деревянная рама
    px(ctx, 426, 22, 86, 86, "#786026");
    px(ctx, 428, 24, 82, 82, "#ebe6d8");
    px(ctx, 430, 26, 78, 78, "#f7f5ee");
    // Глубокое зимнее вечернее небо Медведево за заснеженным стеклом (2x2 секции)
    const panes = [
      [434, 30, 33, 28],
      [471, 30, 33, 28],
      [434, 62, 33, 36],
      [471, 62, 33, 36],
    ];
    panes.forEach(([px0, py0, pw, ph], idx) => {
      px(ctx, px0 - 1, py0 - 1, pw + 2, ph + 2, "#b8b2a2");
      px(ctx, px0, py0, pw, ph, "#182b52");
      px(ctx, px0, py0 + Math.floor(ph * 0.45), pw, Math.ceil(ph * 0.55), "#243f73");
      // Далёкие тёплые огоньки соседнего дома и силуэт крыши в нижних створках
      if (idx >= 2) {
        px(ctx, px0, py0 + 18, pw, ph - 18, "#16233d");
        px(ctx, px0 + 6, py0 + 22, 4, 4, "#ffd97d");
        px(ctx, px0 + 14, py0 + 22, 4, 4, "#ffb85c");
        px(ctx, px0 + 23, py0 + 27, 4, 4, "#ffe6a3");
      }
      // Морозные узоры инея и снежок в уголках рам
      px(ctx, px0, py0 + ph - 4, pw, 4, "#d9ecff");
      px(ctx, px0, py0 + ph - 2, pw, 2, "#f5faff");
      px(ctx, px0, py0, 6, 2, "rgba(220, 240, 255, 0.55)");
      px(ctx, px0, py0 + 2, 3, 2, "rgba(220, 240, 255, 0.45)");
      px(ctx, px0 + 4, py0 + 6, 10, 2, "rgba(215, 238, 255, 0.22)");
    });
    // Шпингалеты на белой раме
    px(ctx, 468, 44, 2, 6, "#8e96a6");
    px(ctx, 468, 76, 2, 6, "#8e96a6");

    // Белый крашеный подоконник с тенью
    px(ctx, 422, 108, 94, 6, "rgba(38, 30, 16, 0.28)");
    px(ctx, 420, 103, 98, 7, "#9e988a");
    px(ctx, 422, 103, 94, 4, "#ffffff");
    px(ctx, 422, 107, 94, 2, "#dcd7ca");

    // Чугунная гармошка-батарея под подоконником в тёплой охре (#d8be72 / #a38436) + стояк отопления!
    px(ctx, 522, 18, 4, 118, "#9c7e32");
    px(ctx, 522, 18, 2, 118, "#dec376");
    px(ctx, 502, 118, 22, 3, "#8b6f2a");
    px(ctx, 502, 130, 22, 3, "#8b6f2a");
    px(ctx, 434, 113, 70, 22, "#594518");
    for (let rx = 436; rx <= 498; rx += 8) {
      px(ctx, rx, 113, 6, 21, "#826624");
      px(ctx, rx + 1, 114, 4, 19, "#d4b55e");
      px(ctx, rx + 1, 114, 2, 18, "#edd282");
    }

    // Тёплый жёлтый подъездный плафон-светильник на стене у окна (x: 398, y: 44)
    px(ctx, 394, 40, 16, 22, "#3a3226");
    px(ctx, 396, 42, 12, 18, "#ffcf59");
    px(ctx, 398, 44, 8, 14, "#fff4b8");
    px(ctx, 400, 47, 4, 8, "#ffffff");
    // Второй плафон над площадкой квартиры Даши (x: 722, y: 40)
    px(ctx, 718, 38, 16, 20, "#3a3226");
    px(ctx, 720, 40, 12, 16, "#ffcf59");
    px(ctx, 722, 42, 8, 12, "#fff4b8");

    // 5. ЛЕВАЯ/ЦЕНТРАЛЬНО-ЛЕВАЯ ЛЕСТНИЦА ВНИЗ (x: 246..390, y: 204..342)
    // Проём марша со ступенями из серого бетона, уходящими вниз в полутень первого этажа!
    drawRoomShadow(ctx, 318, 343, 74, 6);
    px(ctx, 246, 204, 144, 138, "#252429");
    const downSteps = 9;
    const stepHDown = 14;
    for (let s = 0; s < downSteps; s++) {
      const sy = 210 + s * stepHDown;
      // Верхние ступени у y=210 ближе к площадке (светлее), нижние глубже вниз (темнее)!
      const shade = Math.max(0, 1 - s * 0.105);
      const rC = Math.round(178 * shade);
      const gC = Math.round(175 * shade);
      const bC = Math.round(166 * shade);
      const stepFill = `rgb(${rC}, ${gC}, ${bC})`;
      const nosing = `rgb(${Math.min(220, rC + 26)}, ${Math.min(216, gC + 25)}, ${Math.min(206, bC + 24)})`;
      const riser = `rgb(${Math.max(28, rC - 42)}, ${Math.max(28, gC - 42)}, ${Math.max(30, bC - 38)})`;
      px(ctx, 256, sy, 124, stepHDown - 3, stepFill);
      px(ctx, 256, sy, 124, 2, nosing);
      px(ctx, 256, sy + stepHDown - 3, 124, 3, riser);
    }

    // 6. ПРАВАЯ/ЦЕНТРАЛЬНО-ПРАВАЯ ЛЕСТНИЦА ВВЕРХ (x: 552..690, y: 222..376), ведущая к квартире Даши!
    px(ctx, 552, 222, 138, 156, "#323036");
    const upSteps = 10;
    const stepHUp = 15;
    for (let s = 0; s < upSteps; s++) {
      // Ступени поднимаются снизу (y=362) наверх к площадке квартиры Даши (y=226)!
      const sy = 362 - s * stepHUp;
      const liftShade = 0.78 + s * 0.025;
      const rC = Math.min(208, Math.round(176 * liftShade));
      const gC = Math.min(204, Math.round(173 * liftShade));
      const bC = Math.min(195, Math.round(164 * liftShade));
      px(ctx, 560, sy, 126, 11, `rgb(${rC}, ${gC}, ${bC})`);
      px(ctx, 560, sy, 126, 2, "#dad7cd"); // светлая кромка ступени
      px(ctx, 560, sy + 11, 126, 4, "#6e6b64"); // подступенок
      // Мягкая тень от левых перил на ступенях
      px(ctx, 560, sy, 8, 15, "rgba(24, 22, 34, 0.18)");
    }

    // 7. ДВЕРИ КВАРТИР НА ВЕРХНЕЙ ПЛОЩАДКЕ (соседская кв. 23 и КВАРТИРА ДАШИ кв. 24!)
    // Соседская дверь (x: 616..670, y: 44..138)
    px(ctx, 614, 42, 58, 96, "#2b1d16");
    px(ctx, 618, 46, 50, 92, "#543829");
    px(ctx, 622, 52, 42, 80, "#694634");
    px(ctx, 624, 54, 38, 2, "#875c46");
    px(ctx, 642, 74, 4, 4, "#1e1a18"); // глазок
    px(ctx, 656, 92, 6, 3, "#c9b37e"); // ручка

    // ДВЕРЬ КВАРТИРЫ ДАШИ (x: 762..826, y: 38..138) — уютная бордово-шоколадная филёнчатая дверь с тёплым светом из-под порога!
    px(ctx, 758, 36, 72, 102, "#29151c");
    px(ctx, 762, 40, 64, 98, "#4d222c");
    px(ctx, 766, 44, 56, 94, "#6e303d");
    px(ctx, 768, 46, 52, 3, "#964656");
    // Верхняя и нижняя филёнки двери Даши
    px(ctx, 772, 52, 44, 34, "#4a1e28");
    px(ctx, 774, 54, 40, 30, "#7d3847");
    px(ctx, 776, 56, 36, 2, "#a35062");
    px(ctx, 772, 94, 44, 34, "#4a1e28");
    px(ctx, 774, 96, 40, 30, "#7d3847");
    // Латунный глазок, дверная ручка и замочная скважина
    px(ctx, 792, 70, 4, 4, "#f2c94c");
    px(ctx, 793, 71, 2, 2, "#1c1820");
    px(ctx, 772, 90, 9, 4, "#f2c94c");
    px(ctx, 773, 95, 3, 4, "#d4a72c");
    // Кнопка звонка справа от двери Даши
    px(ctx, 834, 82, 8, 12, "#3a2e22");
    px(ctx, 836, 84, 4, 8, "#f5efe0");
    px(ctx, 837, 87, 2, 2, "#e04f5f");
    // Тёплая полоска домашнего света из-под двери квартиры Даши и придверный коврик!
    px(ctx, 766, 136, 56, 3, "#ffe494");
    px(ctx, 764, 139, 60, 4, "rgba(255, 220, 128, 0.35)");
    px(ctx, 768, 143, 52, 18, "#2e1c20");
    px(ctx, 770, 145, 48, 14, "#8c4652");
    px(ctx, 774, 147, 40, 10, "#ad5a68");

    // 8. ВХОДНАЯ ДВЕРЬ ПОДЪЕЗДА №2 ВНИЗУ СЛЕВА («Выход во двор», x: 162..262, y: 438..466)
    // Резиновый коврик у входа со двора
    px(ctx, 174, 418, 76, 22, "#1c1e26");
    px(ctx, 176, 420, 72, 18, "#343947");
    for (let gx = 180; gx < 244; gx += 8) {
      px(ctx, gx, 423, 4, 12, "#232733");
    }
    // Массивный металлический порог и приоткрытый тамбур со светом снежного двора
    px(ctx, 152, 444, 120, 16, "#252c3b");
    px(ctx, 160, 446, 104, 10, "#465570");
    px(ctx, 166, 448, 92, 4, "#cfe4ff");

    return c;
  }

  function drawStairRailing(ctx, x0, y0, x1, y1, horizontal) {
    const OUT = "#181a22";
    const IRON = "#2f3545";
    const IRON_HI = "#525c75";
    const WOOD_OUT = "#381f12";
    const WOOD = "#824c29";
    const WOOD_HI = "#ad6b3e";
    if (horizontal) {
      const w = x1 - x0;
      drawRoomShadow(ctx, Math.round((x0 + x1) * 0.5), y0 + 18, Math.round(w * 0.48), 3);
      for (let bx = x0 + 4; bx <= x1 - 6; bx += 12) {
        px(ctx, bx, y0 - 12, 4, 30, OUT);
        px(ctx, bx + 1, y0 - 11, 2, 28, IRON);
      }
      px(ctx, x0, y0 + 14, w, 4, OUT);
      px(ctx, x0 + 1, y0 + 15, w - 2, 2, IRON_HI);
      // Деревянный поручень сверху
      px(ctx, x0 - 2, y0 - 16, w + 4, 7, WOOD_OUT);
      px(ctx, x0, y0 - 15, w, 5, WOOD);
      px(ctx, x0 + 1, y0 - 15, w - 2, 2, WOOD_HI);
    } else {
      const h = y1 - y0;
      for (let by = y0 + 6; by <= y1 - 6; by += 14) {
        px(ctx, x0 + 2, by, 6, 12, OUT);
        px(ctx, x0 + 3, by + 1, 4, 10, IRON);
        px(ctx, x0 + 4, by + 1, 2, 10, IRON_HI);
      }
      // Наклонный/продольный деревянный поручень
      px(ctx, x0, y0 - 6, 10, h + 8, WOOD_OUT);
      px(ctx, x0 + 2, y0 - 4, 6, h + 4, WOOD);
      px(ctx, x0 + 3, y0 - 4, 2, h + 4, WOOD_HI);
    }
  }

  const PODIEZD_ROOM = {
    id: "podiezd",
    title: "ПОДЪЕЗД №2 • ул. Мира, 18",
    w: 920,
    h: 480,
    spawnX: 212,
    spawnY: 410,
    floorColor: "#b9b6ac",
    bgColor: "#1a1718",
    labels: [
      { x: 122, y: 28, text: "ПОДЪЕЗД №2 • ул. Мира, 18", color: "#fff6d6", size: 12, bg: "rgba(38, 30, 18, 0.90)", border: "#e3bd59" },
      { x: 318, y: 200, text: "ЛЕСТНИЦА ВНИЗ", color: "#e6e2d8", size: 12, outline: "#1c1a20" },
      { x: 622, y: 392, text: "ЛЕСТНИЦА ВВЕРХ", color: "#ffe89e", size: 12, outline: "#1c1a20" },
      { x: 643, y: 66, text: "23", color: "#f5e6c8", size: 12, outline: "#261710" },
      { x: 794, y: 62, text: "24", color: "#ffe699", size: 12, outline: "#29121a" },
      { x: 212, y: 462, text: "ВЫХОД ВО ДВОР", color: "#ffe07d", size: 12, bg: "rgba(24, 20, 34, 0.94)", border: "#ffe07d" },
    ],

    colliders: [
      { x: 0, y: 0, w: 920, h: 138 },
      { x: 0, y: 0, w: 36, h: 480 },
      { x: 884, y: 0, w: 36, h: 480 },
      { x: 0, y: 446, w: 152, h: 34 },
      { x: 272, y: 446, w: 648, h: 34 },
      // Проём и кованые перила лестницы ВНИЗ (свободный обход слева, снизу и сверху в уголок у окна!)
      { x: 246, y: 204, w: 144, h: 138 },
      // Левая балюстрада лестницы ВВЕРХ и верхней площадки (отделяет нижний уголок у окна x=390..546 от верхнего этажа!)
      { x: 546, y: 138, w: 14, h: 238 },
      // Правая балюстрада и срез под высокой площадкой квартиры Даши (проход наверх — строго по ступеням x=560..688!)
      { x: 688, y: 226, w: 196, h: 220 },
      // Горшок с цветком в правом углу верхней площадки
      { x: 846, y: 140, w: 34, h: 36 },
    ],

    interactables: [
      {
        id: "podiezd_exit",
        kind: "exit",
        x: 212,
        y: 428,
        radius: 54,
        badge: "ВЫХОД ВО ДВОР",
        title: "Выйти из подъезда №2 во двор",
        actionText: "ВО ДВОР",
      },
      {
        id: "podiezd_window",
        kind: "podiezd_window",
        shortLabel: "У ОКНА",
        x: 468,
        y: 170,
        radius: 62,
        badge: "НАШ УГОЛОК У ОКНА",
        title: "Обняться и долго целоваться у окна между лестницами",
        actionText: "ПОЦЕЛОВАТЬ",
      },
      {
        id: "dasha_apt_door",
        kind: "dasha_apt",
        shortLabel: "КВ. ДАШИ",
        x: 794,
        y: 158,
        radius: 62,
        badge: "КВАРТИРА ДАШИ • №24",
        title: "Зайти к Даше в квартиру",
        actionText: "К ДАШЕ",
      },
      {
        id: "podiezd_mailboxes",
        kind: "flavor",
        x: 124,
        y: 156,
        radius: 52,
        badge: "ПОЧТОВЫЕ ЯЩИКИ",
        title: "Проверить почтовый ящик №24",
        actionText: "ГЛЯНУТЬ",
        bubble: "Ящик 24 — наш любимый подъезд №2 на улице Мира, 18!",
      },
    ],

    drawBackground(ctx, t) {
      if (!podiezdStaticCanvas) podiezdStaticCanvas = buildPodiezdStaticLayer(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(podiezdStaticCanvas, 0, 0);

      // Живой падающий зимний снежок за стеклом подъездного окна!
      const paneBoxes = [
        [434, 30, 33, 28],
        [471, 30, 33, 28],
        [434, 62, 33, 36],
        [471, 62, 33, 36],
      ];
      for (let p = 0; p < paneBoxes.length; p++) {
        const [bx, by, bw, bh] = paneBoxes[p];
        for (let s = 0; s < 3; s++) {
          const sx = bx + 4 + ((Math.floor(t * 7 + s * 11 + p * 7)) % (bw - 8));
          const sy = by + 2 + ((Math.floor(t * 14 + s * 13 + p * 9)) % (bh - 8));
          px(ctx, Math.round(sx / 2) * 2, Math.round(sy / 2) * 2, 2, 2, "rgba(235, 246, 255, 0.82)");
        }
      }

      // Мягкое тёплое золотое пятно света от подъездной лампы прямо в наш уютный уголок у окна!
      const kissBoost = window.__podiezdKissActive ? 1.32 : 1.0;
      const lampPulse = (0.92 + 0.08 * Math.sin(t * 3.1)) * kissBoost;
      pixelLightPool(ctx, 456, 174, 88, 52, "255, 224, 132", Math.min(0.28, 0.16 * lampPulse));
      pixelLightPool(ctx, 768, 166, 76, 42, "255, 220, 128", 0.12 * (0.92 + 0.08 * Math.sin(t * 2.7 + 1)));

      // Подъездный цветок в горшке на подставке у стены верхней площадки
      drawPottedPlant(ctx, 860, 154, Math.sin(t * 1.4) * 0.6, false);
    },

    getDepthObjects() {
      const list = [];
      // 1. Металлические перила с деревянным поручнем вокруг лестницы ВНИЗ (левая, верхняя, правая и нижняя секции с честной Y-сортировкой!)
      list.push({
        y: 206,
        draw: (c) => drawStairRailing(c, 248, 198, 388, 198, true),
      });
      list.push({
        y: 338,
        draw: (c) => {
          drawStairRailing(c, 246, 204, 256, 336, false);
          drawStairRailing(c, 380, 204, 390, 336, false);
        },
      });
      list.push({
        y: 344,
        draw: (c) => drawStairRailing(c, 248, 332, 388, 332, true),
      });

      // 2. Левая балюстрада верхней площадки и лестницы ВВЕРХ (отделяет уголок у окна от подъёма на этаж Даши)
      list.push({
        y: 376,
        draw: (c) => drawStairRailing(c, 548, 144, 558, 374, false),
      });

      // 3. Переднее ограждение верхней площадки квартиры Даши + правые перила лестницы ВВЕРХ
      list.push({
        y: 230,
        draw: (c) => drawStairRailing(c, 690, 218, 882, 218, true),
      });
      list.push({
        y: 378,
        draw: (c) => drawStairRailing(c, 688, 224, 698, 374, false),
      });
      return list;
    },

    drawOverlay(ctx, t) {
      // Уютный ореол вокруг жёлтых ламп подъезда и золотая прыгающая стрелка текущей сюжетной цели!
      const kissBoost = window.__podiezdKissActive ? 1.35 : 1.0;
      const glowA = Math.min(0.36, (0.20 + 0.04 * Math.sin(t * 3.4)) * kissBoost);
      pixelDisc(ctx, 402, 51, 26, 18, `rgba(255, 222, 118, ${glowA.toFixed(3)})`, 2);
      pixelDisc(ctx, 726, 48, 22, 15, `rgba(255, 222, 118, ${(glowA * 0.85).toFixed(3)})`, 2);

      if (!window.__podiezdKissActive) {
        const bob = Math.round(Math.sin(t * 5.6) * 4);
        if (window.__podiezdArrowTarget === "apt") {
          drawRoomTargetDownArrow(ctx, 794, 134 + bob);
        } else if (window.__podiezdArrowTarget === "window") {
          drawRoomTargetDownArrow(ctx, 468, 146 + bob);
        } else if (window.__podiezdArrowTarget === "exit") {
          drawRoomTargetDownArrow(ctx, 212, 406 + bob);
        }
      }
    },
  };

  /* ==================== ИНТЕРЬЕР 3В: КВАРТИРА ДАШИ №24 (ул. Мира, 18) ====================
     Тёплый 2-зонный интерьер 920×480 (1× на iPhone 844×390, все подписи строго через CrispText):
     1) Прихожая и чайный кухонный уголок слева (x = 36..322): коврик у двери №24, вешалка с шарфами, чайник, 2 кружки с паром и печенье.
     2) Уютная комната Даши справа (x = 338..884): медовый паркет, кремово-розовый ковёр (с Боней!), гирлянда-огоньки, морозное окно на ул. Мира, письменный стол с нашим портретом и широкий диван с тёплым клетчатым пледом.
     ======================================================================================= */
  let dashaAptStaticCanvas = null;

  function drawTartanPlaid(ctx, x0, y0, w, h) {
    px(ctx, x0, y0, w, h, "#451e1c");
    px(ctx, x0 + 2, y0 + 2, w - 4, h - 4, "#a83e34");
    for (let sx = x0 + 6; sx < x0 + w - 4; sx += 8) {
      px(ctx, sx, y0 + 2, 4, h - 4, "#c95b3c");
    }
    for (let sy = y0 + 4; sy < y0 + h - 3; sy += 6) {
      px(ctx, x0 + 2, sy, w - 4, 2, "#de7c47");
    }
    for (let sx = x0 + 8; sx < x0 + w - 4; sx += 8) {
      px(ctx, sx, y0 + 2, 2, h - 4, "#f2c66d");
    }
    px(ctx, x0 + 2, y0 + 2, w - 4, 2, "#f7d98c");
  }

  function buildDashaAptStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Тёплый медово-дубовый паркет во всей квартире (#9e6f46 / #b58356)
    if (PK) {
      PK.plankFloor(ctx, 36, 128, room.w - 72, room.h - 162, {
        out: "#3d2515",
        dark: "#7d5433",
        mid: "#9e6f46",
        light: "#b58356",
        hi: "#cfa070",
        nail: "#4f331e",
      }, 2);
    } else {
      px(ctx, 36, 128, room.w - 72, room.h - 162, "#9e6f46");
    }

    // 2. Коврик у входной двери в прихожей + большой мягкий кремово-розовый ковёр в центре комнаты Даши
    if (PK) {
      PK.carpet(ctx, 122, 396, 92, 38, { base: "#9e463d", border: "#f2dec4", out: "#421d1a" }, 2);
    } else {
      px(ctx, 122, 396, 92, 38, "#9e463d");
    }
    // Большой уютный ковёр (x = 468..772, y = 264..398) с бахромой по краям
    px(ctx, 468, 264, 304, 134, "#8a626c");
    px(ctx, 472, 268, 296, 126, "#c99fa8");
    px(ctx, 482, 278, 276, 106, "#dfc0c6");
    px(ctx, 490, 286, 260, 90, "#e8d5c8");
    px(ctx, 498, 294, 244, 74, "#f2e4da");
    for (let rx = 510; rx <= 726; rx += 36) {
      px(ctx, rx, 326, 12, 8, "#d4aeb6");
      px(ctx, rx + 4, 328, 4, 4, "#fff6f0");
    }
    for (let ty = 272; ty <= 386; ty += 8) {
      px(ctx, 464, ty, 4, 3, "#efe2d8");
      px(ctx, 772, ty, 4, 3, "#efe2d8");
    }

    // 3. Северные стены двух зон: слева тёплая кухня-прихожая, справа пастельные обои спальни-гостиной Даши
    px(ctx, 36, 18, 286, 110, "#ebd4c3");
    for (let wx = 44; wx < 318; wx += 16) {
      px(ctx, wx, 26, 2, 88, "#dfc3af");
    }
    // Светлый кухонный фартук из керамической плитки
    px(ctx, 56, 88, 248, 36, "#cbb2a4");
    for (let tx = 58; tx < 302; tx += 12) {
      for (let ty = 90; ty < 122; ty += 10) {
        px(ctx, tx, ty, 10, 8, (tx + ty) % 24 === 0 ? "#fff9f2" : "#f2e6dc");
      }
    }

    // Пастельные кремово-розовые обои в комнате Даши (x = 338..884)
    px(ctx, 338, 18, 546, 110, "#e6cfc8");
    for (let wx = 346; wx < 880; wx += 18) {
      px(ctx, wx, 26, 4, 88, "#d9beb6");
      px(ctx, wx + 8, 26, 2, 88, "#f0ddd6");
    }
    // Деревянный потолочный карниз и высокий тёплый плинтус
    px(ctx, 36, 18, room.w - 72, 8, "#382218");
    px(ctx, 36, 24, room.w - 72, 2, "#6e4531");
    px(ctx, 36, 116, room.w - 72, 12, "#45291c");
    px(ctx, 36, 118, room.w - 72, 4, "#7d4f36");
    px(ctx, 36, 128, room.w - 72, 6, "rgba(24, 16, 22, 0.20)");

    // Межкомнатная перегородка с широким открытым арочным проходом (x = 322..340, проход y = 244..388)
    drawRoomShadow(ctx, 332, 244, 14, 5, 3);
    px(ctx, 322, 18, 18, 226, "#2b1b16");
    px(ctx, 324, 20, 14, 222, "#6b432e");
    px(ctx, 326, 22, 6, 218, "#946146");
    px(ctx, 320, 238, 22, 8, "#45291c");
    px(ctx, 322, 240, 18, 4, "#b07958");

    px(ctx, 322, 388, 18, 60, "#2b1b16");
    px(ctx, 324, 390, 14, 56, "#6b432e");
    px(ctx, 326, 392, 6, 52, "#946146");

    // 4. ЗОНА 1: Прихожая (вешалка с зимними шарфами и куртками + обувница) и кухонный чайный уголок
    drawRoomShadow(ctx, 62, 368, 22, 6, 3);
    px(ctx, 40, 282, 42, 86, "#362015");
    px(ctx, 42, 284, 38, 82, "#784b30");
    px(ctx, 44, 286, 14, 78, "#9c6746");
    // Крючки, тёмная шубка Даши с розовым шарфом и пуховик Миши с серым клетчатым шарфом
    [296, 324].forEach((hy, idx) => {
      px(ctx, 56, hy, 6, 4, "#e3b868");
      px(ctx, 48, hy + 4, 24, 20, idx === 0 ? "#1b1924" : "#252630");
      px(ctx, 52, hy + 4, 8, 14, idx === 0 ? "#e89bb0" : "#9ba3b5");
      if (idx === 1) px(ctx, 54, hy + 8, 4, 2, "#cfd6e6");
    });
    // Аккуратные зимние ботинки у обувницы
    px(ctx, 50, 354, 10, 8, "#1c1b24");
    px(ctx, 64, 354, 12, 8, "#2a2b36");

    // Навесные кухонные шкафчики с баночками чая и печенья (x = 62..298, y = 34..84)
    px(ctx, 62, 34, 236, 50, "#3d2517");
    px(ctx, 66, 38, 110, 42, "#d9c2b0");
    px(ctx, 70, 42, 48, 34, "#f2e5d8");
    px(ctx, 124, 42, 48, 34, "#f2e5d8");
    px(ctx, 182, 40, 112, 6, "#8c593b");
    px(ctx, 182, 66, 112, 6, "#8c593b");
    // Баночки с заваркой, мёдом и маленьким цветком на открытых полках
    px(ctx, 192, 50, 14, 16, "#c95b6b");
    px(ctx, 194, 48, 10, 3, "#ffe29a");
    px(ctx, 214, 52, 14, 14, "#e6a93e");
    px(ctx, 216, 50, 10, 3, "#fff3d1");
    px(ctx, 240, 50, 16, 16, "#6ea88c");
    px(ctx, 268, 52, 14, 14, "#b56945");
    px(ctx, 266, 44, 18, 10, "#4a8f4e");

    // Тёплая деревянная кухонная тумба-столешница с чайником, двумя кружками и тарелкой печенья (x = 56..306, y = 126..194)
    drawRoomShadow(ctx, 181, 194, 124, 7, 4);
    px(ctx, 56, 126, 250, 68, "#382114");
    px(ctx, 60, 130, 242, 16, "#cfa072");
    px(ctx, 60, 130, 242, 4, "#edd0ae");
    px(ctx, 60, 146, 242, 44, "#9c704c");
    [66, 124, 182, 240].forEach((dx) => {
      px(ctx, dx, 150, 52, 36, "#dfc9b8");
      px(ctx, dx + 2, 152, 48, 32, "#efe0d3");
      px(ctx, dx + 22, 166, 6, 4, "#c99b59");
    });
    // Электрический чайник на деревянной подставке
    px(ctx, 96, 132, 26, 4, "#474c59");
    px(ctx, 98, 110, 22, 22, "#2d3240");
    px(ctx, 100, 112, 18, 18, "#e6ecf5");
    px(ctx, 104, 116, 6, 10, "#9dc8eb");
    px(ctx, 120, 114, 5, 14, "#2d3240");
    px(ctx, 94, 114, 4, 6, "#e6ecf5");
    // Две пастельные керамические кружки (розовая Даши и голубая Миши)
    px(ctx, 170, 124, 14, 14, "#45232c");
    px(ctx, 172, 126, 10, 10, "#f5a3b7");
    px(ctx, 172, 126, 10, 3, "#ffd4df");
    px(ctx, 184, 128, 3, 6, "#f5a3b7");

    px(ctx, 196, 124, 14, 14, "#233245");
    px(ctx, 198, 126, 10, 10, "#9ec6e8");
    px(ctx, 198, 126, 10, 3, "#d4ebff");
    px(ctx, 210, 128, 3, 6, "#9ec6e8");

    // Фарфоровая тарелочка с домашним печеньем
    pixelDisc(ctx, 252, 135, 22, 7, "#6e5c56", 2);
    pixelDisc(ctx, 252, 134, 20, 6, "#fff9f2", 2);
    [[242, 131], [252, 129], [260, 132], [248, 134]].forEach(([cx0, cy0]) => {
      px(ctx, cx0, cy0, 8, 5, "#78441e");
      px(ctx, cx0 + 1, cy0, 6, 4, "#d99652");
      px(ctx, cx0 + 3, cy0 + 1, 2, 2, "#4a2511");
    });

    // 5. ЗОНА 2: Морозное вечернее окно на ул. Мира, батарея и цветок на подоконнике (x = 532..664, y = 28..106)
    px(ctx, 532, 28, 132, 74, "#3b261d");
    px(ctx, 536, 32, 124, 66, "#1a223b");
    px(ctx, 536, 32, 124, 22, "#243052");
    // Силуэты крыш и тёплые светящиеся окошки соседнего дома на ул. Мира за окном
    px(ctx, 540, 68, 52, 28, "#13192b");
    px(ctx, 602, 62, 54, 34, "#151c30");
    [[548, 74], [562, 74], [576, 82], [612, 70], [628, 70], [612, 82], [640, 82]].forEach(([lx, ly]) => {
      px(ctx, lx, ly, 6, 6, "#ffd97d");
      px(ctx, lx + 1, ly + 1, 4, 2, "#fff5cc");
    });
    // Морозный узор по уголкам стекла + белая деревянная рама и широкий подоконник
    px(ctx, 538, 90, 14, 6, "rgba(214, 234, 255, 0.45)");
    px(ctx, 644, 90, 14, 6, "rgba(214, 234, 255, 0.45)");
    px(ctx, 596, 32, 4, 66, "#f5eee6");
    px(ctx, 536, 58, 124, 4, "#f5eee6");
    px(ctx, 526, 98, 144, 8, "#523526");
    px(ctx, 528, 99, 140, 5, "#fbf6ef");
    // Горшочек с цветком и тёплая свечка на подоконнике
    px(ctx, 546, 88, 12, 11, "#9e4f36");
    px(ctx, 542, 78, 20, 12, "#3d8746");
    px(ctx, 546, 74, 12, 8, "#63b866");
    px(ctx, 640, 89, 8, 10, "#fff2d6");
    px(ctx, 643, 85, 2, 4, "#ffb838");
    // Тёплая батарея под окном
    px(ctx, 548, 108, 100, 18, "#6e5d56");
    for (let rx = 552; rx <= 640; rx += 10) {
      px(ctx, rx, 110, 6, 15, "#f0e6dc");
      px(ctx, rx + 1, 110, 3, 13, "#ffffff");
    }

    // 6. Письменный стол Даши с настольной лампой, скетчбуком и НАШИМ ПОРТРЕТОМ В РАМКЕ (x = 372..498)
    // Рамка с портретом Даши и Миши прямо над столом (x = 412..464, y = 48..96)
    px(ctx, 412, 48, 52, 48, "#382015");
    px(ctx, 415, 51, 46, 42, "#b57a4a");
    px(ctx, 419, 55, 38, 34, "#fbf2e4");
    // Нарисованные от руки силуэты Даши и Миши и маленькое сердечко между ними
    px(ctx, 425, 65, 10, 11, "#18151f"); // длинные чёрные волосы Даши
    px(ctx, 427, 68, 6, 6, "#f5c8a8");
    px(ctx, 426, 75, 8, 12, "#2c2836");
    px(ctx, 439, 62, 12, 8, "#4a2c1d"); // пышный wolf-cut Миши
    px(ctx, 441, 67, 8, 6, "#f2c2a0");
    px(ctx, 439, 74, 12, 13, "#232530");
    px(ctx, 435, 58, 6, 5, "#ff4d6d");

    // Сам стол, лампа, альбом и карандаши (x = 372..498, y = 130..196)
    drawRoomShadow(ctx, 435, 196, 62, 7, 4);
    px(ctx, 372, 130, 126, 66, "#362014");
    px(ctx, 376, 134, 118, 18, "#cfa070");
    px(ctx, 376, 134, 118, 4, "#ebd0ae");
    px(ctx, 376, 152, 38, 40, "#8f5f3c");
    px(ctx, 380, 156, 30, 14, "#b07a52");
    px(ctx, 380, 174, 30, 14, "#b07a52");
    px(ctx, 392, 161, 6, 3, "#e6be73");
    px(ctx, 392, 179, 6, 3, "#e6be73");
    px(ctx, 456, 152, 38, 40, "#8f5f3c");
    px(ctx, 460, 156, 30, 32, "#b07a52");
    // Латунная тёплая настольная лампа
    px(ctx, 382, 132, 14, 4, "#8c6229");
    px(ctx, 387, 116, 4, 16, "#c99642");
    px(ctx, 382, 110, 18, 9, "#e8b858");
    px(ctx, 385, 118, 12, 3, "#fff4bd");
    // Раскрытый скетчбук и стаканчик с карандашами
    px(ctx, 414, 136, 34, 14, "#4a3832");
    px(ctx, 416, 137, 14, 11, "#fffaf2");
    px(ctx, 432, 137, 14, 11, "#fffaf2");
    px(ctx, 419, 140, 8, 2, "#b8968a");
    px(ctx, 435, 140, 8, 4, "#e08a9b");
    px(ctx, 468, 124, 12, 14, "#d97a8c");
    px(ctx, 470, 117, 2, 7, "#f2c14e");
    px(ctx, 473, 115, 2, 9, "#4da6ff");
    px(ctx, 476, 118, 2, 6, "#ff5c7c");
    // Стул у стола
    px(ctx, 416, 174, 34, 24, "#382115");
    px(ctx, 418, 176, 30, 14, "#a86e46");
    px(ctx, 420, 178, 26, 8, "#e6a8b8");

    // 7. Уютный широкий диван Даши с мягкими подушками и тёплым клетчатым пледом (x = 628..788, y = 140..218)
    drawRoomShadow(ctx, 708, 218, 82, 8, 4);
    px(ctx, 628, 140, 160, 78, "#381e22");
    // Высокая мягкая спинка тёплого ягодно-розового оттенка
    px(ctx, 634, 144, 148, 36, "#8c4354");
    px(ctx, 636, 146, 144, 8, "#b56275");
    [662, 708, 754].forEach((tx) => {
      px(ctx, tx - 2, 160, 4, 4, "#5e2936");
      px(ctx, tx - 1, 159, 2, 2, "#d18496");
    });
    // Деревянные подлокотники и глубокие кремовые подушки сиденья
    px(ctx, 628, 164, 14, 52, "#4a2a1b");
    px(ctx, 630, 166, 10, 48, "#8a5638");
    px(ctx, 774, 164, 14, 52, "#4a2a1b");
    px(ctx, 776, 166, 10, 48, "#8a5638");
    px(ctx, 642, 178, 132, 34, "#cfb4a8");
    px(ctx, 644, 180, 64, 24, "#ebd7cd");
    px(ctx, 710, 180, 62, 24, "#ebd7cd");
    px(ctx, 644, 180, 128, 4, "#fff3ec");
    // Плюшевые диванные подушки по краям + аккуратно сложенный тёплый плед
    px(ctx, 644, 162, 24, 20, "#5e3622");
    px(ctx, 646, 164, 20, 16, "#ffd984");
    px(ctx, 648, 166, 14, 5, "#fff2c7");

    px(ctx, 666, 166, 20, 18, "#592836");
    px(ctx, 668, 168, 16, 14, "#f29cb0");

    px(ctx, 748, 162, 24, 20, "#2c4736");
    px(ctx, 750, 164, 20, 16, "#a6cfa8");
    drawTartanPlaid(ctx, 734, 180, 38, 28);

    // 8. Книжный стеллаж с плюшевым зайкой, торшер и комнатная монстера в правом углу
    drawRoomShadow(ctx, 850, 236, 30, 6, 3);
    px(ctx, 822, 128, 56, 108, "#331e13");
    px(ctx, 826, 132, 48, 100, "#75492e");
    [156, 184, 212].forEach((sy, r) => {
      px(ctx, 826, sy, 48, 4, "#402516");
      for (let bx = 830; bx < 868; bx += 10) {
        if (r === 1 && bx >= 848) continue;
        const col = ["#d95b6b", "#5b9bd5", "#e8b64c", "#68b078"][(bx + r) % 4];
        px(ctx, bx, sy - 16, 8, 16, "#261610");
        px(ctx, bx + 1, sy - 15, 6, 14, col);
      }
    });
    // Маленький белый плюшевый зайка на средней полке
    px(ctx, 854, 170, 12, 14, "#fff6f0");
    px(ctx, 855, 164, 3, 7, "#fff6f0");
    px(ctx, 861, 164, 3, 7, "#fff6f0");
    px(ctx, 856, 174, 2, 2, "#2b1e24");
    px(ctx, 862, 174, 2, 2, "#2b1e24");
    // Тёплый торшер слева от стеллажа
    drawRoomShadow(ctx, 804, 224, 12, 4, 2);
    px(ctx, 798, 220, 12, 4, "#5c3d28");
    px(ctx, 802, 164, 4, 56, "#8c613e");
    px(ctx, 792, 146, 24, 20, "#4f2d1e");
    px(ctx, 794, 148, 20, 16, "#ffcf7d");
    px(ctx, 796, 150, 16, 6, "#fff2c4");

    drawPottedPlant(ctx, 852, 420, 0, true);

    // 9. Срез внешних стен в стиле Stardew и тёплая входная дверь №24 внизу слева (x = 114..222)
    px(ctx, 0, 0, 36, room.h, "#20171b");
    px(ctx, room.w - 36, 0, 36, room.h, "#20171b");
    px(ctx, 0, 446, 114, 34, "#20171b");
    px(ctx, 222, 446, room.w - 222, 34, "#20171b");
    px(ctx, 32, 0, 4, 446, "#4d3840");
    px(ctx, room.w - 36, 0, 4, 446, "#4d3840");
    px(ctx, 36, 446, 78, 4, "#4d3840");
    px(ctx, 222, 446, room.w - 258, 4, "#4d3840");

    // Входная дверь квартиры №24
    px(ctx, 114, 446, 108, 34, "#241612");
    px(ctx, 120, 450, 96, 24, "#6e4129");
    px(ctx, 126, 454, 38, 16, "#8c5638");
    px(ctx, 172, 454, 38, 16, "#8c5638");
    px(ctx, 198, 460, 8, 4, "#f0c76e");

    return c;
  }

  const DASHA_APT_ROOM = {
    id: "dasha_apt",
    title: "КВАРТИРА ДАШИ №24 • ул. Мира, 18",
    w: 920,
    h: 480,
    spawnX: 168,
    spawnY: 392,
    floorColor: "#9e6f46",
    bgColor: "#1a1316",
    labels: [
      { x: 164, y: 28, text: "КВАРТИРА ДАШИ №24 • ул. Мира, 18", color: "#fff6d6", size: 12, bg: "rgba(42, 26, 30, 0.92)", border: "#f0b775" },
      { x: 168, y: 462, text: "В ПОДЪЕЗД №2", color: "#ffe07d", size: 12, bg: "rgba(24, 20, 34, 0.94)", border: "#ffe07d" },
    ],

    colliders: [
      { x: 0, y: 0, w: 920, h: 128 },
      { x: 0, y: 0, w: 36, h: 480 },
      { x: 884, y: 0, w: 36, h: 480 },
      { x: 0, y: 446, w: 114, h: 34 },
      { x: 222, y: 446, w: 698, h: 34 },
      // Вешалка и обувница в прихожей
      { x: 36, y: 282, w: 46, h: 86 },
      // Чайная кухонная столешница
      { x: 56, y: 128, w: 250, h: 66 },
      // Межкомнатная стена с широким открытым проходом y = 244..388
      { x: 322, y: 128, w: 18, h: 116 },
      { x: 322, y: 388, w: 18, h: 58 },
      // Письменный стол Даши
      { x: 372, y: 128, w: 126, h: 68 },
      // Широкий уютный диван с пледом
      { x: 628, y: 136, w: 160, h: 80 },
      // Книжный стеллаж и угловой цветок справа
      { x: 822, y: 128, w: 62, h: 108 },
      { x: 834, y: 398, w: 48, h: 48 },
    ],

    interactables: [
      {
        id: "apt_exit",
        kind: "exit",
        x: 168,
        y: 426,
        radius: 56,
        badge: "В ПОДЪЕЗД №2",
        title: "Выйти из квартиры №24 на площадку подъезда №2",
        actionText: "В ПОДЪЕЗД",
      },
      {
        id: "apt_tea",
        kind: "apt_tea",
        shortLabel: "ЧАЙ ВДВОЁМ",
        x: 186,
        y: 214,
        radius: 64,
        badge: "ТЁПЛЫЙ ЧАЙ С ПЕЧЕНЬЕМ",
        title: "Налить тёплый чай",
        actionText: "НАЛИТЬ ЧАЙ",
      },
      {
        id: "apt_portrait",
        kind: "apt_portrait",
        shortLabel: "НАШ ПОРТРЕТ",
        x: 435,
        y: 214,
        radius: 64,
        badge: "НАШ ПОРТРЕТ",
        title: "Рассмотреть наш портрет, который нарисовала Даша",
        actionText: "ПОСМОТРЕТЬ",
      },
      {
        id: "apt_sofa",
        kind: "apt_sofa",
        shortLabel: "УЮТНЫЙ ДИВАН",
        x: 708,
        y: 228,
        seatY: 198,
        radius: 68,
        badge: "УЮТНЫЙ ДИВАН С ПЛЕДОМ",
        title: "Устроиться вдвоём под тёплым пледом",
        actionText: "ОБНЯТЬСЯ",
      },
    ],

    drawBackground(ctx, t) {
      if (!dashaAptStaticCanvas) dashaAptStaticCanvas = buildDashaAptStaticLayer(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(dashaAptStaticCanvas, 0, 0);

      // 1. Тёплая гирлянда-огоньки под потолком комнаты Даши (мерцающие золотые и розовые лампочки!)
      const spans = [
        [348, 520],
        [520, 686],
        [686, 872],
      ];
      let bulbIdx = 0;
      for (let si = 0; si < spans.length; si++) {
        const [sx0, sx1] = spans[si];
        for (let wx = sx0; wx <= sx1; wx += 4) {
          const u = (wx - sx0) / (sx1 - sx0);
          const sag = Math.round(4 * u * (1 - u) * 12);
          px(ctx, wx, 26 + sag, 4, 2, "#3d2622");
        }
        for (let bi = 1; bi <= 5; bi++) {
          const u = bi / 6;
          const bx = Math.round((sx0 + (sx1 - sx0) * u) / 2) * 2;
          const by = 28 + Math.round(4 * u * (1 - u) * 12);
          const flick = 0.55 + 0.45 * Math.sin(t * 3.4 + bulbIdx * 1.15);
          const warmRose = bulbIdx % 3 === 1;
          if (flick > 0.62) {
            px(ctx, bx - 2, by, 6, 6, warmRose ? "rgba(255, 168, 194, 0.32)" : "rgba(255, 224, 130, 0.34)");
          }
          px(ctx, bx, by + 1, 2, 4, warmRose ? (flick > 0.5 ? "#ffc4d6" : "#e38ca3") : (flick > 0.5 ? "#fff4b8" : "#e8b856"));
          bulbIdx++;
        }
      }

      // 2. Мягко падающий вечерний снег за морозным окном на ул. Мира
      const panes = [
        [540, 34, 52, 22],
        [604, 34, 52, 22],
        [540, 64, 52, 30],
        [604, 64, 52, 30],
      ];
      for (let p = 0; p < panes.length; p++) {
        const [bx, by, bw, bh] = panes[p];
        for (let s = 0; s < 3; s++) {
          const sx = bx + 2 + ((Math.floor(t * 6 + s * 13 + p * 7)) % (bw - 6));
          const sy = by + 2 + ((Math.floor(t * 13 + s * 11 + p * 9)) % (bh - 6));
          px(ctx, Math.round(sx / 2) * 2, Math.round(sy / 2) * 2, 2, 2, "rgba(235, 246, 255, 0.84)");
        }
      }

      // 3. Пиксельные струйки тёплого пара над двумя кружками чая на кухне
      [176, 202].forEach((mx, idx) => {
        for (let w = 0; w < 3; w++) {
          const phase = (t * 1.4 + w * 0.33 + idx * 0.5) % 1;
          const sy = Math.round(122 - phase * 16);
          const sx = mx + Math.round(Math.sin(t * 3.2 + w * 2 + idx) * 2);
          const a = (1 - phase) * 0.58;
          px(ctx, Math.round(sx / 2) * 2, Math.round(sy / 2) * 2, 2, 2, `rgba(255, 248, 240, ${a.toFixed(2)})`);
        }
      });

      // 4. Уютные световые пятна от настольной лампы, чайного уголка и торшера у дивана
      const pulse = 0.92 + 0.08 * Math.sin(t * 2.6);
      pixelLightPool(ctx, 184, 188, 78, 38, "255, 224, 168", 0.11 * pulse);
      pixelLightPool(ctx, 412, 184, 72, 36, "255, 218, 136", 0.14 * pulse);
      pixelLightPool(ctx, 724, 210, 96, 46, "255, 210, 152", 0.14 * pulse);
    },

    getDepthObjects(t, player, opts) {
      const list = [];
      const S = window.PixelSprites;
      // Малышка Боня в фиолетовой шапочке радостно виляет хвостиком у ковра, если мы уже нашли её весной!
      if (window.__aptBonyaUnlocked && S && S.drawPuppy) {
        list.push({
          y: 344,
          draw: (c) => {
            S.drawPuppy(c, 548, 344, 2.2, t, { dir: "right", moving: false });
          },
        });
      }
      // Тёплый клетчатый плед укрывает колени Даши и Миши, когда они сидят в обнимку на диване!
      const wp = opts && opts.worldPose;
      if (wp && wp.kind === "indoor_sit" && wp.seatKind === "apt_sofa") {
        list.push({
          y: 234,
          draw: (c) => {
            drawTartanPlaid(c, 678, 186, 60, 16);
          },
        });
      }
      return list;
    },

    drawOverlay(ctx, t) {
      const pulse = 0.90 + 0.10 * Math.sin(t * 3.0);
      pixelDisc(ctx, 390, 116, 20, 14, `rgba(255, 224, 128, ${(0.18 * pulse).toFixed(3)})`, 2);
      pixelDisc(ctx, 804, 154, 26, 18, `rgba(255, 214, 136, ${(0.18 * pulse).toFixed(3)})`, 2);
      if (!window.__aptSofaPoseActive) {
        const bob = Math.round(Math.sin(t * 5.6) * 4);
        if (window.__aptArrowTarget === "sofa") {
          drawRoomTargetDownArrow(ctx, 708, 170 + bob);
        } else if (window.__aptArrowTarget === "exit") {
          drawRoomTargetDownArrow(ctx, 168, 404 + bob);
        }
      }
    },
  };

  /* ==================== ИНТЕРЬЕР 4: МАГАЗИН «КРАСНОЕ&БЕЛОЕ» (Ясная поляна) ==================== */
  let kbShopStaticCanvas = null;

  function buildKbShopStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Светлая глянцевая плитка пола магазина с мягкими бликами
    if (PK) {
      PK.tileFloor(ctx, 36, 124, room.w - 72, room.h - 160, {
        tileSize: 16,
        c1: "#ece7dc",
        c2: "#e2dcd0",
        grout: "#c2baa9",
        hi: "#f8f5ec",
      }, 2);
    } else {
      px(ctx, 36, 124, room.w - 72, room.h - 160, "#e6e1d6");
    }

    // 2. Северная стена: тёплый кремовый тон + объёмный красно-сланцевый фриз «Красное&Белое»!
    px(ctx, 36, 0, room.w - 72, 24, "#292124");
    px(ctx, 36, 24, room.w - 72, 100, "#f3efe6");
    for (let wx = 56; wx < room.w - 48; wx += 36) {
      px(ctx, wx, 62, 2, 56, "rgba(175, 165, 150, 0.16)");
    }
    // Фирменный фриз с объёмной подложкой под вывеску «Красное&Белое» (по центру 900px!)
    px(ctx, 36, 24, room.w - 72, 10, "#242026");
    px(ctx, 36, 34, room.w - 72, 26, "#c91e28");
    px(ctx, 36, 34, room.w - 72, 4, "#eb4450");
    px(ctx, 36, 56, room.w - 72, 4, "#8a1219");
    px(ctx, 356, 36, 188, 22, "#a61620");
    px(ctx, 358, 37, 184, 2, "#ff7580");
    // Акционные плакаты на стене справа у кассы
    [618, 818].forEach((ax, idx) => {
      px(ctx, ax, 68, 26, 34, "#3b2316");
      px(ctx, ax + 2, 70, 22, 30, idx === 0 ? "#ffe375" : "#fff5eb");
      px(ctx, ax + 4, 73, 18, 8, "#d4222c");
      px(ctx, ax + 5, 85, 14, 3, "#3b2316");
      px(ctx, ax + 5, 91, 10, 3, "#d4222c");
    });
    px(ctx, 36, 118, room.w - 72, 6, "#423a3d");

    // 3. Трёхстворчатый стеклянный холодильник с холодной ГАЗЯВОЙ (x: 64..262, y: 62..150)
    px(ctx, 66, 145, 196, 10, "rgba(30, 22, 38, 0.25)");
    px(ctx, 63, 61, 198, 89, "#242936");
    px(ctx, 65, 63, 194, 8, "#3c4457");
    px(ctx, 68, 65, 36, 4, "#5ce08e");
    px(ctx, 67, 71, 190, 76, "#dce6f2");
    px(ctx, 72, 74, 180, 68, "#7ab6de");
    px(ctx, 72, 74, 180, 7, "#d6f2ff");
    px(ctx, 76, 76, 46, 64, "#abdbf7");

    const bottleStyles = [
      { body: "#3b181c", label: "#e62e3a", cap: "#e62e3a", hi: "#ff8c94", can: false },
      { body: "#1f6e2c", label: "#6bd42a", cap: "#ffe066", hi: "#c7ff8c", can: false },
      { body: "#d96b14", label: "#ff9f1c", cap: "#2566ab", hi: "#ffe09e", can: false },
      { body: "#1d4e9e", label: "#4da3ff", cap: "#dce6f5", hi: "#b8dcff", can: true },
      { body: "#6b2894", label: "#b366ff", cap: "#ffffff", hi: "#e6c7ff", can: false },
      { body: "#26857a", label: "#4ce0cf", cap: "#ffffff", hi: "#c4fff7", can: true },
    ];
    [82, 103, 124].forEach((py, row) => {
      px(ctx, 72, py + 15, 180, 3, "#495469");
      px(ctx, 72, py + 15, 180, 1, "#cfd9eb");
      for (let i = 0; i < 11; i++) {
        if (i === 3 || i === 7) continue;
        const bx = 78 + i * 16;
        const st = bottleStyles[(i + row * 2) % bottleStyles.length];
        if (st.can) {
          px(ctx, bx, py + 3, 9, 12, "#1f2430");
          px(ctx, bx + 1, py + 4, 7, 10, st.body);
          px(ctx, bx + 1, py + 7, 7, 4, st.label);
          px(ctx, bx + 1, py + 3, 7, 2, st.cap);
          px(ctx, bx + 2, py + 5, 2, 8, st.hi);
        } else {
          px(ctx, bx + 2, py - 1, 5, 4, "#1f2430");
          px(ctx, bx, py + 2, 9, 13, "#1f2430");
          px(ctx, bx + 1, py + 3, 7, 11, st.body);
          px(ctx, bx + 1, py + 6, 7, 5, st.label);
          px(ctx, bx + 3, py, 3, 2, st.cap);
          px(ctx, bx + 2, py + 3, 2, 9, st.hi);
        }
      }
    });
    [128, 188].forEach((mx) => {
      px(ctx, mx, 71, 6, 76, "#3c4354");
      px(ctx, mx + 2, 71, 2, 76, "#aebad1");
    });
    [121, 181, 243].forEach((hx) => {
      px(ctx, hx, 100, 3, 18, "#282e3d");
      px(ctx, hx + 1, 101, 2, 16, "#eef5ff");
    });

    // 4. Широкий задний дубово-ореховый стеллаж Stardew с товарами и ценниками (x: 294..596, y: 66..146)
    px(ctx, 294, 65, 302, 82, "#331e12");
    px(ctx, 297, 68, 296, 76, "#5e3a22");
    px(ctx, 297, 68, 296, 4, "#9c663f");
    [76, 98, 120].forEach((sy, r) => {
      px(ctx, 297, sy + 14, 296, 5, "#3d2314");
      px(ctx, 299, sy + 15, 292, 2, "#8f5b36");
      for (let px0 = 305; px0 < 582; px0 += 22) {
        px(ctx, px0 + 1, sy + 15, 12, 5, "#cc1e28");
        px(ctx, px0 + 2, sy + 16, 10, 3, "#ffe36e");
        const cArr = [
          ["#e69b1e", "#ffe082"],
          ["#cf2d2d", "#ff9999"],
          ["#3b8ce0", "#b8e2ff"],
          ["#59ad3e", "#c4f59d"],
          ["#e0527a", "#ffc2d4"],
        ];
        const [cBase, cHi] = cArr[(px0 + r) % cArr.length];
        px(ctx, px0 - 1, sy, 15, 15, "#2b1910");
        px(ctx, px0, sy + 1, 13, 13, cBase);
        px(ctx, px0 + 1, sy + 2, 11, 2, cHi);
        px(ctx, px0 + 2, sy + 5, 9, 5, "#fff8eb");
        px(ctx, px0 + 4, sy + 7, 5, 2, cBase);
      }
    });

    // 5. Центральный деревянный остров-гондола с ХРУМКАМИ, чипсами и сухариками (x: 358..568, y: 212..292)
    px(ctx, 361, 286, 208, 12, "rgba(32, 22, 34, 0.24)");
    px(ctx, 358, 212, 210, 80, "#331e12");
    px(ctx, 361, 215, 204, 74, "#6e4428");
    px(ctx, 361, 215, 204, 10, "#a86e43");
    px(ctx, 363, 216, 200, 3, "#d69c6b");
    px(ctx, 378, 220, 44, 2, "#87532d");
    px(ctx, 476, 220, 52, 2, "#87532d");
    px(ctx, 361, 250, 204, 4, "#452817");
    px(ctx, 363, 251, 200, 2, "#9c653d");

    const snackPals = [
      ["#f2a21d", "#ffd875"],
      ["#e04e1d", "#ff9d6e"],
      ["#d92b3a", "#ff8c99"],
      ["#349e1c", "#96eb6c"],
      ["#2f82e0", "#9ed0ff"],
      ["#e6b822", "#fff099"],
    ];
    [226, 256].forEach((ry, row) => {
      for (let i = 0; i < 10; i++) {
        const sx = 370 + i * 19;
        const [sBase, sHi] = snackPals[(i + row * 2) % snackPals.length];
        px(ctx, sx - 1, ry - 1, 16, 22, "#2b1910");
        px(ctx, sx + 1, ry, 12, 1, "#dce3ed");
        px(ctx, sx, ry + 1, 14, 18, sBase);
        px(ctx, sx + 1, ry + 2, 4, 16, sHi);
        px(ctx, sx + 2, ry + 6, 10, 6, "#fff7d6");
        px(ctx, sx + 4, ry + 8, 6, 2, "#cc1e28");
        px(ctx, sx + 1, ry + 19, 12, 1, "#b8c2d1");
        px(ctx, sx + 2, ry + 21, 10, 4, "#cc1e28");
        px(ctx, sx + 3, ry + 22, 8, 2, "#ffe680");
      }
    });

    // Левый деревянный стеллаж-декор (x: 76..250, y: 242..314) + паллет с акционными соками слева у входа!
    px(ctx, 79, 308, 172, 10, "rgba(32, 22, 34, 0.22)");
    px(ctx, 76, 242, 174, 72, "#331e12");
    px(ctx, 79, 245, 168, 66, "#6e4428");
    px(ctx, 79, 245, 168, 9, "#a86e43");
    px(ctx, 81, 246, 164, 3, "#d69c6b");
    px(ctx, 79, 277, 168, 4, "#452817");
    for (let i = 0; i < 8; i++) {
      const sx = 87 + i * 19;
      const c1 = i % 2 === 0 ? ["#3982db", "#9ecaff"] : ["#eb9b1c", "#ffd678"];
      const c2 = i % 2 === 1 ? ["#d92e3c", "#ff949e"] : ["#3da66e", "#9cf0be"];
      px(ctx, sx, 255, 14, 19, "#2b1910");
      px(ctx, sx + 1, 256, 12, 17, c1[0]);
      px(ctx, sx + 2, 257, 3, 15, c1[1]);
      px(ctx, sx + 3, 261, 8, 5, "#fff8eb");
      px(ctx, sx + 2, 275, 10, 4, "#cc1e28");
      px(ctx, sx + 3, 276, 8, 2, "#ffe680");

      px(ctx, sx, 284, 14, 19, "#2b1910");
      px(ctx, sx + 1, 285, 12, 17, c2[0]);
      px(ctx, sx + 2, 286, 3, 15, c2[1]);
      px(ctx, sx + 3, 290, 8, 5, "#fff8eb");
    }
    // Акционная стойка с корзинками у левого нижнего угла (x: 76..160, y: 344..394)
    px(ctx, 78, 390, 84, 8, "rgba(32, 22, 34, 0.22)");
    px(ctx, 76, 344, 84, 48, "#331e12");
    px(ctx, 79, 347, 78, 42, "#c91e28");
    px(ctx, 81, 349, 74, 16, "#ffe36e");
    [86, 104, 122, 140].forEach((bx, bi) => {
      px(ctx, bx, 351, 12, 12, bi % 2 === 0 ? "#e85925" : "#3a8ee6");
      px(ctx, bx + 2, 353, 8, 4, "#fff8eb");
    });
    px(ctx, 82, 369, 72, 16, "#a61620");

    // 6. Г-образная кассовая стойка «К&Б» справа (x: 684..846, y: 126..244)
    px(ctx, 684, 239, 164, 11, "rgba(32, 20, 30, 0.26)");
    px(ctx, 684, 126, 162, 118, "#2b171a");
    px(ctx, 687, 129, 156, 112, "#c91e28");
    px(ctx, 687, 129, 38, 109, "#f5f1e8");
    px(ctx, 687, 204, 156, 34, "#f5f1e8");
    px(ctx, 689, 131, 34, 3, "#ffffff");
    px(ctx, 689, 206, 152, 3, "#ffffff");
    px(ctx, 687, 235, 156, 4, "#a66c42");
    px(ctx, 692, 136, 26, 36, "#2c313d");
    px(ctx, 694, 138, 22, 32, "#3d4454");
    px(ctx, 695, 152, 20, 3, "#ffd84d");
    px(ctx, 693, 176, 26, 22, "#222734");
    px(ctx, 696, 179, 20, 12, "#59b8f5");
    px(ctx, 698, 181, 8, 4, "#dbf2ff");
    px(ctx, 688, 192, 8, 9, "#2d3345");
    px(ctx, 689, 193, 6, 4, "#5ce08e");
    for (let bx = 696; bx <= 776; bx += 16) {
      px(ctx, bx, 222, 12, 9, "#331e12");
      px(ctx, bx + 1, 223, 10, 7, (bx / 16) % 2 === 0 ? "#f2a21d" : "#5296eb");
    }
    px(ctx, 798, 211, 26, 18, "#2b171a");
    px(ctx, 799, 212, 24, 16, "#ffffff");
    px(ctx, 804, 216, 14, 7, "#cc1e28");
    px(ctx, 807, 218, 8, 3, "#ffffff");

    // Холодильный ларь с мороженым в правом нижнем углу (x: 716..846, y: 314..380)
    px(ctx, 718, 376, 128, 9, "rgba(32, 22, 34, 0.24)");
    px(ctx, 716, 314, 130, 66, "#262b38");
    px(ctx, 719, 317, 124, 34, "#b8e2f8");
    px(ctx, 721, 319, 120, 12, "#e0f5ff");
    [728, 756, 784, 812].forEach((ix, idx) => {
      px(ctx, ix, 326, 20, 18, "#262b38");
      px(ctx, ix + 2, 328, 16, 14, ["#ff94b2", "#fff5cc", "#94e8b4", "#a8d8ff"][idx]);
      px(ctx, ix + 4, 330, 6, 4, "#ffffff");
    });
    px(ctx, 719, 353, 124, 24, "#f2ede4");
    px(ctx, 719, 360, 124, 10, "#c91e28");

    // 7. Наружные стены в 3D-срезе Stardew и стеклянная дверь выхода строго по центру (390..510)
    px(ctx, 0, 0, 36, room.h, "#241d21");
    px(ctx, room.w - 36, 0, 36, room.h, "#241d21");
    px(ctx, 0, room.h - 36, 390, 36, "#241d21");
    px(ctx, 510, room.h - 36, room.w - 510, 36, "#241d21");
    px(ctx, 5, 5, 26, room.h - 10, "#33292f");
    px(ctx, room.w - 31, 5, 26, room.h - 10, "#33292f");
    px(ctx, 31, 0, 5, room.h - 36, "#54484f");
    px(ctx, room.w - 36, 0, 5, room.h - 36, "#54484f");
    px(ctx, 0, room.h - 36, 390, 4, "#54484f");
    px(ctx, 510, room.h - 36, room.w - 510, 4, "#54484f");

    px(ctx, 390, room.h - 36, 120, 36, "#241d21");
    px(ctx, 396, room.h - 32, 52, 26, "#e8edf5");
    px(ctx, 452, room.h - 32, 52, 26, "#e8edf5");
    px(ctx, 402, room.h - 28, 40, 18, "#88c6f0");
    px(ctx, 458, room.h - 28, 40, 18, "#88c6f0");
    px(ctx, 405, room.h - 26, 12, 14, "#c4e8ff");
    px(ctx, 461, room.h - 26, 12, 14, "#c4e8ff");
    if (PK) {
      PK.carpet(ctx, 404, room.h - 72, 92, 32, { base: "#a31d26", border: "#f5eee6", out: "#471015" }, 2);
    }

    px(ctx, 36, 124, room.w - 72, 6, "rgba(32, 20, 34, 0.22)");
    px(ctx, 36, 130, room.w - 72, 4, "rgba(32, 20, 34, 0.09)");

    return c;
  }

  const KB_SHOP_ROOM = {
    id: "kb_shop",
    title: "КРАСНОЕ&БЕЛОЕ • Ясная поляна",
    w: 900,
    h: 460,
    spawnX: 450,
    spawnY: 368,
    floorColor: "#e6e1d6",
    bgColor: "#1e181b",
    labels: [
      { x: 450, y: 53, text: "Красное&Белое", color: "#ffffff", size: 12, outline: "#4d0b10" },
      { x: 463, y: 206, text: "ХРУМКИ", color: "#ffe680", size: 12, outline: "#4a240e" },
      { x: 765, y: 122, text: "КАССА", color: "#ffffff", size: 12, outline: "#5c0e14" },
      { x: 450, y: 408, text: "▼ ВЫХОД", color: "#fff5e0", size: 12, outline: "#450d11" },
    ],

    colliders: [
      { x: 0, y: 0, w: 900, h: 146 },
      { x: 0, y: 0, w: 36, h: 460 },
      { x: 864, y: 0, w: 36, h: 460 },
      { x: 0, y: 424, w: 390, h: 36 },
      { x: 510, y: 424, w: 390, h: 36 },
      { x: 76, y: 242, w: 174, h: 72 },
      { x: 76, y: 344, w: 84, h: 48 },
      { x: 358, y: 212, w: 210, h: 80 },
      { x: 684, y: 126, w: 162, h: 118 },
      { x: 716, y: 314, w: 130, h: 66 },
    ],

    interactables: [
      {
        id: "kb_fridge",
        kind: "shop_item",
        item: "soda",
        shortLabel: "ГАЗЯВА ",
        x: 162,
        y: 178,
        radius: 66,
        badge: "ХОЛОДИЛЬНИК ",
        title: "Взять холодную газяву",
        actionText: "ВЗЯТЬ ГАЗЯВУ ",
      },
      {
        id: "kb_snacks",
        kind: "shop_item",
        item: "hrumki",
        shortLabel: "ХРУМКИ",
        x: 463,
        y: 318,
        radius: 66,
        badge: "ПОЛКА СО СНЕКАМИ ",
        title: "Взять хрумки к газяве",
        actionText: "ВЗЯТЬ ХРУМКИ",
      },
      {
        id: "kb_cashier",
        kind: "shop_pay",
        shortLabel: "КАССА",
        x: 738,
        y: 274,
        radius: 72,
        badge: "КАССА «К&Б» ",
        title: "Оплатить покупки",
        actionText: "ОПЛАТИТЬ",
      },
      {
        id: "kb_exit",
        kind: "exit",
        x: 450,
        y: 404,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти обратно на бульвар",
        actionText: "ВЫЙТИ",
      },
    ],

    drawBackground(ctx, t, player) {
      if (!kbShopStaticCanvas) kbShopStaticCanvas = buildKbShopStaticLayer(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(kbShopStaticCanvas, 0, 0);

      // Бегущий ступенчатый холодный блик по стеклянным дверцам холодильника
      const gl = 76 + Math.round(((t * 34) % 162) / 2) * 2;
      for (let sy = 0; sy < 66; sy += 6) {
        const bx = gl - Math.floor(sy * 0.25);
        if (bx >= 72 && bx <= 242) {
          px(ctx, bx, 75 + sy, 8, 6, "rgba(255, 255, 255, 0.24)");
        }
      }

      // Кассир «К&Б» в фирменной красной жилетке (сдвинут вместе со стойкой кассы cx = 768!)
      const nearCash = player && Math.hypot(player.x - 738, player.y - 274) < 120;
      const bob = Math.sin(t * 3.2) > 0.35 ? 1 : 0;
      const cx = 768;
      const cy = 155 - bob;
      px(ctx, cx - 10, cy - 1, 20, 17, "#281a18");
      px(ctx, cx - 9, cy, 18, 11, "#4d3124");
      px(ctx, cx - 6, cy + 1, 12, 3, "#734b38");
      px(ctx, cx - 8, cy + 5, 16, 12, "#f5cba8");
      px(ctx, cx - 6, cy + 5, 12, 2, "#ffe2c7");
      px(ctx, cx - 7, cy + 14, 14, 3, "#dfb08c");
      px(ctx, cx - 5, cy + 9, 2, 3, "#21181c");
      px(ctx, cx + 3, cy + 9, 2, 3, "#21181c");
      px(ctx, cx - 5, cy + 9, 1, 1, "#ffffff");
      px(ctx, cx + 3, cy + 9, 1, 1, "#ffffff");
      px(ctx, cx - 7, cy + 12, 2, 2, "#f299a6");
      px(ctx, cx + 5, cy + 12, 2, 2, "#f299a6");
      px(ctx, cx - 2, cy + 13, 4, 2, "#c9736d");
      px(ctx, cx - 13, cy + 18, 26, 22, "#28181a");
      px(ctx, cx - 11, cy + 20, 22, 18, "#cc1e28");
      px(ctx, cx - 10, cy + 20, 20, 3, "#eb4450");
      px(ctx, cx - 3, cy + 19, 6, 17, "#ffffff");
      px(ctx, cx - 1, cy + 20, 2, 15, "#cfd7e6");
      px(ctx, cx + 4, cy + 24, 5, 3, "#ffe680");
      if (nearCash) {
        const wy = Math.round(Math.sin(t * 10) * 3);
        px(ctx, cx + 12, cy + 10 + wy, 7, 11, "#28181a");
        px(ctx, cx + 13, cy + 11 + wy, 5, 9, "#f5cba8");
      }
    },

    drawOverlay(ctx, t) {
      const p = 0.92 + 0.08 * Math.sin(t * 2.1);
      pixelLightPool(ctx, 210, 198, 72, 38, "255, 248, 224", 0.09 * p);
      pixelLightPool(ctx, 463, 198, 86, 40, "255, 248, 224", 0.09 * p);
      pixelLightPool(ctx, 710, 278, 68, 36, "255, 248, 224", 0.08 * p);
    },
  };

  /* ==========================================================================
     5–7. УЮТНЫЕ УЛИЧНЫЕ ПАВИЛЬОНЫ: «КОФЕ С СОБОЙ», «ПЕКАРНЯ», «ЦВЕТЫ»
     0 вызовов fillText в запечённых буферах — все подписи идут через CrispText!
     ========================================================================== */
  let coffeeShopCanvas = null;
  let bakeryShopCanvas = null;
  let flowerShopCanvas = null;

  function drawPavilionShell(ctx, room, opts) {
    const PK = window.PixelKit;
    const o = opts || {};
    if (PK) {
      if (o.floor === "tile") {
        PK.tileFloor(ctx, 32, 122, room.w - 64, room.h - 154, o.floorPal || { a: "#efe5d4", b: "#dfc9ad", grout: "#bfa487" }, 2, 24);
      } else {
        PK.plankFloor(ctx, 32, 122, room.w - 64, room.h - 154, o.floorPal || PK.PAL.wood.warmOak, 2);
      }
      PK.brickWall(ctx, 32, 18, room.w - 64, 104, o.wallPal || PK.PAL.wall.terraBrick, 2);
    } else {
      px(ctx, 32, 122, room.w - 64, room.h - 154, o.floorFallback || "#b88454");
      px(ctx, 32, 18, room.w - 64, 104, o.wallFallback || "#8f4b34");
    }
    // Деревянный плинтус и потолочная балка
    px(ctx, 32, 116, room.w - 64, 8, "#3b2314");
    px(ctx, 32, 118, room.w - 64, 3, "#7a4c2e");
    px(ctx, 32, 18, room.w - 64, 8, "#2e1b11");
    px(ctx, 36, 124, room.w - 72, 6, "rgba(26, 16, 24, 0.22)");

    // Два больших солнечных окна на северной стене (симметрично для просторного павильона 880×450!)
    const midX = Math.round(room.w / 2);
    const doorL = midX - 54;
    const doorR = midX + 54;
    [86, room.w - 182].forEach((wx) => {
      px(ctx, wx, 34, 96, 62, "#2e1d14");
      px(ctx, wx + 4, 38, 88, 54, "#8fd0f5");
      px(ctx, wx + 4, 38, 88, 16, "#c7ecff");
      px(ctx, wx + 10, 44, 20, 12, "#ffffff");
      px(ctx, wx + 6, 72, 84, 18, o.windowGreen || "#569e44");
      px(ctx, wx + 14, 66, 26, 12, "#74bf58");
      px(ctx, wx + 46, 38, 4, 54, "#f2eadc");
      px(ctx, wx + 4, 64, 88, 4, "#f2eadc");
      px(ctx, wx - 4, 94, 104, 6, "#6e4427");
      px(ctx, wx - 2, 95, 100, 2, "#a86f46");
    });

    // Внешние стены в срезе Stardew + стеклянная дверь выхода строго по центру
    px(ctx, 0, 0, 32, room.h, "#221a1d");
    px(ctx, room.w - 32, 0, 32, room.h, "#221a1d");
    px(ctx, 0, room.h - 32, doorL, 32, "#221a1d");
    px(ctx, doorR, room.h - 32, room.w - doorR, 32, "#221a1d");
    px(ctx, 28, 0, 4, room.h - 32, "#4f4045");
    px(ctx, room.w - 32, 0, 4, room.h - 32, "#4f4045");
    px(ctx, doorL, room.h - 32, 108, 32, "#221a1d");
    px(ctx, doorL + 6, room.h - 28, 46, 22, "#e8edf5");
    px(ctx, doorL + 56, room.h - 28, 46, 22, "#e8edf5");
    px(ctx, doorL + 10, room.h - 25, 38, 15, "#88c6f0");
    px(ctx, doorL + 60, room.h - 25, 38, 15, "#88c6f0");
    if (PK) {
      PK.carpet(ctx, midX - 44, room.h - 66, 88, 30, o.matPal || { base: "#8c3b2b", border: "#f2e7d5", out: "#3b1812" }, 2);
    }
  }

  function drawCuteShopkeeper(ctx, cx, cy, t, near, pal) {
    const bob = Math.sin(t * 3.1) > 0.35 ? 1 : 0;
    const y0 = cy - bob;
    if (pal.hat) {
      // Белый поварской колпак пекаря
      px(ctx, cx - 10, y0 - 11, 20, 11, "#332620");
      px(ctx, cx - 9, y0 - 10, 18, 9, "#ffffff");
      px(ctx, cx - 8, y0 - 4, 16, 3, "#dfe6f0");
    }
    px(ctx, cx - 10, y0 - 1, 20, 16, "#261816");
    px(ctx, cx - 9, y0, 18, 10, pal.hair || "#4a2e20");
    px(ctx, cx - 8, y0 + 5, 16, 12, "#f5cba8");
    px(ctx, cx - 5, y0 + 9, 2, 3, "#21181c");
    px(ctx, cx + 3, y0 + 9, 2, 3, "#21181c");
    px(ctx, cx - 5, y0 + 9, 1, 1, "#ffffff");
    px(ctx, cx + 3, y0 + 9, 1, 1, "#ffffff");
    px(ctx, cx - 2, y0 + 13, 4, 2, "#c9736d");
    px(ctx, cx - 12, y0 + 18, 24, 20, "#241718");
    px(ctx, cx - 10, y0 + 19, 20, 18, pal.shirt || "#f5f1eb");
    px(ctx, cx - 8, y0 + 21, 16, 16, pal.apron || "#2d6a4f");
    if (near) {
      const wy = Math.round(Math.sin(t * 9) * 2);
      px(ctx, cx + 11, y0 + 10 + wy, 6, 10, "#241718");
      px(ctx, cx + 12, y0 + 11 + wy, 4, 8, "#f5cba8");
    }
  }

  function buildCoffeeShopStatic(room) {
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawPavilionShell(ctx, room, { floor: "plank" });

    // Меловая доска меню по центру северной стены (316..564, 28..88)
    px(ctx, 316, 28, 248, 62, "#3d2415");
    px(ctx, 320, 32, 240, 54, "#22302a");
    px(ctx, 324, 36, 232, 2, "#364d43");
    [58, 68, 78].forEach((my, idx) => {
      px(ctx, 340, my, 104 - idx * 10, 2, "rgba(235, 245, 238, 0.45)");
      px(ctx, 474, my, 62, 2, "rgba(255, 224, 130, 0.55)");
    });

    // Уютный книжно-кофейный стеллаж слева у стены (56..140, 148..232)
    px(ctx, 56, 226, 86, 10, "rgba(24, 16, 22, 0.24)");
    px(ctx, 56, 148, 84, 82, "#331e12");
    px(ctx, 60, 152, 76, 74, "#6e4428");
    [172, 196, 218].forEach((sy, r) => {
      px(ctx, 60, sy, 76, 4, "#3b2214");
      for (let bx = 66; bx < 126; bx += 14) {
        const col = ["#c94b4b", "#3d82b8", "#e6b83c", "#4b9e66", "#9b64b8"][(bx + r) % 5];
        px(ctx, bx, sy - 14, 10, 14, "#291810");
        px(ctx, bx + 1, sy - 13, 8, 12, col);
        px(ctx, bx + 2, sy - 12, 3, 10, "#fff5e6");
      }
    });

    // Стеклянная витрина с чизкейками и макарунами (186..336, 146..212)
    px(ctx, 186, 206, 152, 10, "rgba(24, 16, 22, 0.24)");
    px(ctx, 186, 146, 150, 64, "#2e1c12");
    px(ctx, 190, 150, 142, 32, "#bfe6f7");
    px(ctx, 192, 152, 138, 10, "#e3f6ff");
    px(ctx, 192, 166, 138, 3, "#8c5835");
    [200, 226, 252, 278, 304].forEach((dx, i) => {
      px(ctx, dx, 158, 16, 8, i % 2 === 0 ? "#ff7aa2" : "#f5c242");
      px(ctx, dx + 2, 156, 12, 3, "#fff5f8");
      px(ctx, dx, 172, 16, 8, i % 2 === 1 ? "#d97236" : "#a864c9");
    });
    px(ctx, 190, 184, 142, 22, "#6e4427");
    px(ctx, 192, 186, 138, 4, "#a66c43");

    // Главная дубовая барная стойка с медной эспрессо-машиной (336..584, 146..212)
    px(ctx, 336, 206, 250, 10, "rgba(24, 16, 22, 0.25)");
    px(ctx, 336, 146, 248, 64, "#2e1b10");
    px(ctx, 340, 150, 240, 14, "#d9a773");
    px(ctx, 340, 150, 240, 3, "#f2cca0");
    px(ctx, 340, 164, 240, 42, "#734628");
    for (let sx = 352; sx < 570; sx += 18) px(ctx, sx, 166, 3, 38, "#57331b");
    px(ctx, 368, 118, 56, 34, "#2b2120");
    px(ctx, 371, 121, 50, 28, "#c76d3a");
    px(ctx, 373, 123, 46, 5, "#f0a169");
    px(ctx, 379, 133, 34, 12, "#383e4a");
    px(ctx, 384, 137, 6, 8, "#dfe6f2");
    px(ctx, 400, 137, 6, 8, "#dfe6f2");
    px(ctx, 434, 116, 18, 36, "#262b36");
    px(ctx, 437, 118, 12, 14, "#8fb8d6");
    px(ctx, 438, 124, 10, 7, "#59351f");
    [526, 540, 554].forEach((cx, i) => {
      px(ctx, cx, 132 - i * 2, 10, 18 + i * 2, "#f5efe6");
      px(ctx, cx, 138 - i, 10, 6, "#c97a4b");
    });

    // Второй уютный круглый кофейный столик слева-внизу для гостей (186..250, 324..364)
    pixelDisc(ctx, 218, 346, 28, 17, "#3b2213", 2);
    pixelDisc(ctx, 218, 344, 24, 14, "#b57948", 2);
    pixelDisc(ctx, 218, 342, 18, 10, "#d49862", 2);
    px(ctx, 206, 336, 7, 7, "#ffffff");
    px(ctx, 208, 337, 3, 3, "#6e3f24");
    px(ctx, 223, 338, 7, 7, "#ffffff");
    px(ctx, 225, 339, 3, 3, "#6e3f24");

    // Уютный угловой столик на двоих у правого окна с диванчиками и свечой (654..792, 226..322)
    px(ctx, 654, 226, 138, 26, "#3b1f1a");
    px(ctx, 658, 230, 130, 18, "#9e3642");
    px(ctx, 658, 230, 130, 4, "#c95360");
    px(ctx, 654, 296, 138, 24, "#3b1f1a");
    px(ctx, 658, 300, 130, 16, "#9e3642");
    pixelDisc(ctx, 723, 274, 34, 20, "#3b2213", 2);
    pixelDisc(ctx, 723, 272, 30, 17, "#b57948", 2);
    pixelDisc(ctx, 723, 270, 24, 13, "#d49862", 2);
    px(ctx, 720, 260, 6, 10, "#fff5e4");
    px(ctx, 722, 256, 2, 4, "#ffbe42");

    // Монстера в глиняном горшке слева внизу и справа у стены
    drawPottedPlant(ctx, 74, 360, 0, true);
    drawPottedPlant(ctx, 812, 166, 0, true);
    return c;
  }

  function buildBakeryShopStatic(room) {
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawPavilionShell(ctx, room, {
      floor: "tile",
      floorPal: { a: "#f5ead6", b: "#e3c8a4", grout: "#c2a27c" },
    });

    // Настоящая кирпичная хлебная печь с арочным сводом и тёплыми углями (78..224, 62..196)
    px(ctx, 78, 190, 148, 10, "rgba(28, 16, 14, 0.25)");
    px(ctx, 78, 62, 146, 132, "#381c12");
    px(ctx, 82, 66, 138, 124, "#b55435");
    for (let by = 74; by < 186; by += 12) {
      px(ctx, 82, by, 138, 2, "#873820");
    }
    px(ctx, 110, 114, 82, 54, "#241a1a");
    px(ctx, 116, 120, 70, 42, "#6e2214");
    px(ctx, 122, 130, 58, 28, "#e86a1c");
    px(ctx, 130, 138, 42, 16, "#ffcf4d");
    px(ctx, 124, 150, 20, 9, "#c97422");
    px(ctx, 152, 150, 20, 9, "#c97422");

    // Мешки с мукой и плетёная корзина со свежими багетами слева внизу (68..160, 300..364)
    drawRoomShadow(ctx, 98, 362, 26, 6);
    drawRoomShadow(ctx, 140, 362, 20, 5);
    [76, 102].forEach((sx, si) => {
      px(ctx, sx, 320 + si * 4, 24, 38 - si * 4, "#4a3828");
      px(ctx, sx + 2, 324 + si * 4, 20, 32 - si * 4, "#f0e3c8");
      px(ctx, sx + 4, 326 + si * 4, 8, 24 - si * 4, "#fff8eb");
      px(ctx, sx + 6, 316 + si * 4, 12, 6, "#c2925b");
    });
    px(ctx, 130, 328, 28, 32, "#4a2c16");
    px(ctx, 132, 330, 24, 28, "#a66d3c");
    [135, 143, 150].forEach((bx) => {
      px(ctx, bx, 308, 6, 24, "#593012");
      px(ctx, bx + 1, 309, 4, 22, "#e09234");
      px(ctx, bx + 2, 311, 2, 12, "#ffcf70");
    });

    // Высокие дубовые стеллажи со свежим хлебом и багетами на северной стене (268..568, 34..122)
    px(ctx, 268, 34, 300, 88, "#382112");
    px(ctx, 272, 38, 292, 80, "#6b4226");
    [58, 82, 106].forEach((sy) => {
      px(ctx, 272, sy, 292, 4, "#3d2313");
      for (let lx = 280; lx < 548; lx += 26) {
        px(ctx, lx, sy - 11, 20, 11, "#4a2810");
        px(ctx, lx + 2, sy - 10, 16, 9, "#d98829");
        px(ctx, lx + 4, sy - 9, 10, 3, "#ffcf70");
      }
    });

    // Широкая стеклянная витрина с круассанами, синнабонами и ягодными пирогами (268..568, 148..214)
    px(ctx, 268, 208, 302, 10, "rgba(28, 18, 20, 0.24)");
    px(ctx, 268, 148, 300, 64, "#362012");
    px(ctx, 272, 152, 222, 34, "#fff2cf");
    px(ctx, 272, 168, 222, 3, "#9c6438");
    for (let cx0 = 280; cx0 < 484; cx0 += 22) {
      px(ctx, cx0, 158, 16, 8, "#d47a1e");
      px(ctx, cx0 + 3, 157, 10, 3, "#ffd97d");
      px(ctx, cx0, 173, 16, 9, "#b85d1e");
      px(ctx, cx0 + 2, 173, 12, 3, "#fff7eb");
    }
    px(ctx, 498, 152, 66, 34, "#d9a977");
    px(ctx, 272, 186, 292, 22, "#8c5630");
    px(ctx, 274, 188, 288, 4, "#c28251");

    // Уютный чайный столик со скатертью в клеточку справа (662..798, 230..324)
    px(ctx, 662, 230, 136, 24, "#3b2214");
    px(ctx, 666, 234, 128, 16, "#b86b3a");
    px(ctx, 662, 300, 136, 22, "#3b2214");
    px(ctx, 666, 304, 128, 14, "#b86b3a");
    px(ctx, 684, 254, 92, 44, "#3b2014");
    px(ctx, 688, 258, 84, 36, "#fff5e8");
    for (let gx = 692; gx < 768; gx += 12) px(ctx, gx, 258, 6, 36, "#f29b9b");
    pixelDisc(ctx, 716, 272, 8, 7, "#d94e4e", 2);
    pixelDisc(ctx, 744, 274, 10, 6, "#ffffff", 2);
    px(ctx, 740, 272, 9, 5, "#de8426");
    drawPottedPlant(ctx, 816, 164, 0, true);
    return c;
  }

  function buildFlowerShopStatic(room) {
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawPavilionShell(ctx, room, {
      floor: "tile",
      floorPal: { a: "#dce8d5", b: "#c4d6bc", grout: "#9ab392" },
      wallPal: { base: "#6e8f72", shade: "#537057", hi: "#8eb092", mortar: "#415945" },
    });

    // Свисающие зелёные гирлянды плюща и тёплые лампочки под потолком по всей ширине 880px
    for (let ix = 48; ix < room.w - 56; ix += 28) {
      px(ctx, ix, 22, 16, 10 + (ix % 3) * 4, "#2b6638");
      px(ctx, ix + 3, 24, 10, 6, "#58ad62");
      px(ctx, ix + 18, 24, 4, 4, "#ffe885");
    }

    // Широкий ярусный деревянный стеллаж с вёдрами роз, пионов, тюльпанов и ромашек слева (68..252, 152..276)
    px(ctx, 70, 270, 184, 10, "rgba(22, 30, 24, 0.22)");
    px(ctx, 68, 152, 184, 122, "#382417");
    px(ctx, 72, 156, 176, 114, "#7a4f32");
    const bucketCols = ["#ff4d79", "#ff9ebb", "#ffe066", "#b87aff", "#ffffff", "#ff6e4a"];
    [164, 200, 236].forEach((ry, row) => {
      px(ctx, 72, ry + 22, 176, 5, "#4a2e1c");
      for (let bi = 0; bi < 6; bi++) {
        const bx0 = 80 + bi * 27;
        const fCol = bucketCols[(bi + row * 2) % bucketCols.length];
        px(ctx, bx0 + 2, ry + 10, 16, 14, "#7d8999");
        px(ctx, bx0 + 4, ry + 11, 5, 12, "#aeb9c9");
        pixelDisc(ctx, bx0 + 10, ry + 7, 11, 8, "#266334", 2);
        pixelDisc(ctx, bx0 + 9, ry + 5, 8, 6, fCol, 2);
        px(ctx, bx0 + 6, ry + 3, 4, 3, "#ffffff");
      }
    });

    // Терракотовые кашпо и медная лейка в левом нижнем углу оранжереи (72..148, 344..392)
    drawPottedPlant(ctx, 86, 364, 0, true);
    drawPottedPlant(ctx, 128, 368, 0, true);

    // Просторный центральный стол флориста с крафтовой бумагой, лентами и букетами (314..566, 146..212)
    px(ctx, 314, 206, 254, 10, "rgba(22, 30, 24, 0.24)");
    px(ctx, 314, 146, 252, 64, "#382214");
    px(ctx, 318, 150, 244, 16, "#cfa06e");
    px(ctx, 318, 150, 244, 3, "#ebd4b5");
    px(ctx, 318, 166, 244, 40, "#6e462a");
    px(ctx, 334, 153, 44, 10, "#e6c39c");
    px(ctx, 384, 154, 10, 8, "#ff4d79");
    px(ctx, 398, 154, 10, 8, "#72efdd");
    px(ctx, 412, 154, 10, 8, "#ffe066");
    pixelDisc(ctx, 514, 146, 18, 13, "#296e39", 2);
    pixelDisc(ctx, 514, 144, 14, 10, "#ff6b98", 2);
    pixelDisc(ctx, 511, 142, 7, 5, "#ffc2d6", 2);

    // Романтичная садовая скамейка под цветущей аркой роз справа (660..792, 196..304)
    px(ctx, 662, 196, 12, 104, "#295932");
    px(ctx, 774, 196, 12, 104, "#295932");
    px(ctx, 658, 184, 132, 18, "#295932");
    for (let rx = 664; rx <= 776; rx += 16) {
      pixelDisc(ctx, rx + 4, 190, 8, 6, rx % 32 === 0 ? "#ff5c8a" : "#ffb3cc", 2);
    }
    px(ctx, 678, 248, 92, 34, "#384240");
    px(ctx, 682, 252, 84, 12, "#f0f5f2");
    px(ctx, 682, 268, 84, 10, "#dce6e0");
    drawPottedPlant(ctx, 816, 362, 0, true);
    return c;
  }

  const COFFEE_SHOP_ROOM = {
    id: "coffee_shop",
    title: "КОФЕ С СОБОЙ • Уютная кофейня",
    w: 880,
    h: 450,
    spawnX: 440,
    spawnY: 362,
    floorColor: "#b88454",
    bgColor: "#1b1416",
    labels: [
      { x: 440, y: 46, text: "КОФЕ С СОБОЙ", color: "#ffe699", size: 12, outline: "#1c241e" },
      { x: 260, y: 140, text: "ДЕСЕРТЫ", color: "#ffd6e6", size: 12, outline: "#3b1822" },
      { x: 460, y: 140, text: "БАРИСТА", color: "#fff5d6", size: 12, outline: "#3b2212" },
      { x: 723, y: 218, text: "СТОЛИК ДЛЯ ДВОИХ", color: "#ffe4b5", size: 12, outline: "#3b181e" },
      { x: 440, y: 402, text: "▼ ВЫХОД", color: "#fff5e0", size: 12, outline: "#381814" },
    ],
    colliders: [
      { x: 0, y: 0, w: 880, h: 126 },
      { x: 0, y: 0, w: 32, h: 450 },
      { x: 848, y: 0, w: 32, h: 450 },
      { x: 0, y: 418, w: 386, h: 32 },
      { x: 494, y: 418, w: 386, h: 32 },
      { x: 56, y: 148, w: 84, h: 82 },
      { x: 186, y: 146, w: 398, h: 66 },
      { x: 188, y: 324, w: 60, h: 40 },
      { x: 654, y: 226, w: 138, h: 26 },
      { x: 654, y: 296, w: 138, h: 24 },
      { x: 60, y: 348, w: 28, h: 32 },
      { x: 798, y: 154, w: 28, h: 32 },
    ],
    interactables: [
      {
        id: "coffee_bar",
        kind: "cafe_order",
        shop: "coffee",
        shortLabel: "ВЗЯТЬ КОФЕ",
        x: 460,
        y: 236,
        radius: 68,
        badge: "БАРИСТА",
        title: "Взять ванильный раф и какао с маршмеллоу",
        actionText: "ВЗЯТЬ КОФЕ",
      },
      {
        id: "coffee_desserts",
        kind: "cafe_treat",
        treat: "macaron",
        shortLabel: "МАКАРУНЫ",
        x: 260,
        y: 236,
        radius: 64,
        badge: "ВИТРИНА",
        title: "Попробовать вместе малиновый чизкейк",
        actionText: "УГОСТИТЬ",
      },
      {
        id: "coffee_table",
        kind: "cafe_sit",
        seatKind: "coffee_table",
        shortLabel: "СЕСТЬ ВДВОЁМ",
        x: 723,
        y: 274,
        seatY: 254,
        radius: 106,
        badge: "УЮТНЫЙ СТОЛИК",
        title: "Посидеть вдвоём у окна с горячим кофе",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "coffee_exit",
        kind: "exit",
        x: 440,
        y: 396,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти обратно на улицу",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!coffeeShopCanvas) coffeeShopCanvas = buildCoffeeShopStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(coffeeShopCanvas, 0, 0);
      const st = Math.round(Math.sin(t * 4.5) * 2);
      px(ctx, 392 + st, 108 - Math.floor((t * 12) % 8), 3, 5, "rgba(255,255,255,0.48)");
      px(ctx, 721, 254 + (Math.sin(t * 9) > 0 ? -1 : 0), 4, 4, "#ffe875");
      const near = player && Math.hypot(player.x - 460, player.y - 236) < 115;
      drawCuteShopkeeper(ctx, 480, 114, t, near, { hair: "#3d2518", apron: "#245c42", shirt: "#f5efe6" });
    },
    drawOverlay(ctx, t) {
      const p = 0.9 + 0.1 * Math.sin(t * 2.4);
      pixelLightPool(ctx, 440, 210, 116, 48, "255, 224, 168", 0.11 * p);
      pixelLightPool(ctx, 723, 270, 74, 44, "255, 214, 140", 0.14 * p);
    },
  };

  const BAKERY_SHOP_ROOM = {
    id: "bakery_shop",
    title: "ПЕКАРНЯ • Тёплая выпечка",
    w: 880,
    h: 450,
    spawnX: 440,
    spawnY: 362,
    floorColor: "#ebd8be",
    bgColor: "#1f1512",
    labels: [
      { x: 151, y: 56, text: "ПЕЧЬ НА ДРОВАХ", color: "#ffd980", size: 12, outline: "#3b170c" },
      { x: 418, y: 142, text: "КРУАССАНЫ И БУЛОЧКИ", color: "#fff2c2", size: 12, outline: "#3d2010" },
      { x: 730, y: 220, text: "ЧАЙНЫЙ СТОЛИК", color: "#ffe4b5", size: 12, outline: "#3b1d12" },
      { x: 440, y: 402, text: "▼ ВЫХОД", color: "#fff5e0", size: 12, outline: "#381814" },
    ],
    colliders: [
      { x: 0, y: 0, w: 880, h: 126 },
      { x: 0, y: 0, w: 32, h: 450 },
      { x: 848, y: 0, w: 32, h: 450 },
      { x: 0, y: 418, w: 386, h: 32 },
      { x: 494, y: 418, w: 386, h: 32 },
      { x: 78, y: 120, w: 146, h: 76 },
      { x: 68, y: 304, w: 92, h: 58 },
      { x: 268, y: 148, w: 300, h: 64 },
      { x: 662, y: 230, w: 136, h: 24 },
      { x: 662, y: 300, w: 136, h: 24 },
      { x: 802, y: 152, w: 28, h: 32 },
    ],
    interactables: [
      {
        id: "bakery_counter",
        kind: "cafe_order",
        shop: "bakery",
        shortLabel: "КРУАССАНЫ",
        x: 418,
        y: 238,
        radius: 68,
        badge: "ПЕКАРЬ",
        title: "Взять горячие круассаны и синнабоны с корицей",
        actionText: "КУПИТЬ БУЛОЧКИ",
      },
      {
        id: "bakery_oven",
        kind: "cafe_treat",
        treat: "oven",
        shortLabel: "У ПЕЧИ",
        x: 152,
        y: 224,
        radius: 66,
        badge: "ХЛЕБНАЯ ПЕЧЬ",
        title: "Погреться у жаркой печи и вдохнуть аромат хлеба",
        actionText: "ПОГРЕТЬСЯ",
      },
      {
        id: "bakery_table",
        kind: "cafe_sit",
        seatKind: "bakery_table",
        shortLabel: "ЧАЕПИТИЕ",
        x: 730,
        y: 276,
        seatY: 256,
        radius: 106,
        badge: "ЧАЙНЫЙ СТОЛИК",
        title: "Покушать тёплые булочки с чаем вдвоём",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "bakery_exit",
        kind: "exit",
        x: 440,
        y: 396,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти обратно на бульвар",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!bakeryShopCanvas) bakeryShopCanvas = buildBakeryShopStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(bakeryShopCanvas, 0, 0);
      const fl = Math.sin(t * 11) > 0 ? 2 : 0;
      px(ctx, 134, 134 - fl, 34, 14 + fl, "#ffe066");
      const near = player && Math.hypot(player.x - 418, player.y - 238) < 120;
      drawCuteShopkeeper(ctx, 514, 116, t, near, { hat: true, hair: "#6e472b", apron: "#f7f3eb", shirt: "#e89b48" });
    },
    drawOverlay(ctx, t) {
      const p = 0.88 + 0.12 * Math.sin(t * 4.2);
      pixelLightPool(ctx, 152, 184, 82, 48, "255, 176, 84", 0.16 * p);
      pixelLightPool(ctx, 440, 214, 112, 46, "255, 236, 186", 0.10);
    },
  };

  const FLOWER_SHOP_ROOM = {
    id: "flower_shop",
    title: "ЦВЕТЫ • Уютная оранжерея",
    w: 880,
    h: 450,
    spawnX: 440,
    spawnY: 362,
    floorColor: "#cfe0c8",
    bgColor: "#141f18",
    labels: [
      { x: 160, y: 146, text: "ПИОНЫ И РОЗЫ", color: "#ffd6e8", size: 12, outline: "#263829" },
      { x: 440, y: 138, text: "БУКЕТ ДЛЯ ТЕБЯ", color: "#fff5c2", size: 12, outline: "#2b2016" },
      { x: 726, y: 178, text: "ЦВЕТОЧНАЯ АРКА", color: "#ffcce0", size: 12, outline: "#213826" },
      { x: 440, y: 402, text: "▼ ВЫХОД", color: "#fff5e0", size: 12, outline: "#1e2e22" },
    ],
    colliders: [
      { x: 0, y: 0, w: 880, h: 126 },
      { x: 0, y: 0, w: 32, h: 450 },
      { x: 848, y: 0, w: 32, h: 450 },
      { x: 0, y: 418, w: 386, h: 32 },
      { x: 494, y: 418, w: 386, h: 32 },
      { x: 68, y: 152, w: 184, h: 122 },
      { x: 70, y: 346, w: 76, h: 42 },
      { x: 314, y: 146, w: 252, h: 64 },
      { x: 802, y: 350, w: 28, h: 32 },
    ],
    interactables: [
      {
        id: "flower_counter",
        kind: "cafe_order",
        shop: "flowers",
        shortLabel: "БУКЕТ ПИОНОВ",
        x: 440,
        y: 236,
        radius: 68,
        badge: "ФЛОРИСТ",
        title: "Собрать для тебя пышный букет пионов",
        actionText: "ПОДАРИТЬ БУКЕТ",
      },
      {
        id: "flower_stand",
        kind: "cafe_treat",
        treat: "peonies",
        shortLabel: "ПИОНЫ",
        x: 162,
        y: 304,
        radius: 66,
        badge: "ОРАНЖЕРЕЯ",
        title: "Понюхать свежие пионы и вплести цветок в волосы",
        actionText: "ПОНЮХАТЬ",
      },
      {
        id: "flower_arch_bench",
        kind: "cafe_sit",
        seatKind: "flower_bench",
        shortLabel: "ПОД АРКОЙ",
        x: 726,
        y: 276,
        seatY: 276,
        radius: 106,
        badge: "ЦВЕТОЧНАЯ АРКА",
        title: "Посидеть вдвоём на скамейке под аркой из роз",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "flower_exit",
        kind: "exit",
        x: 440,
        y: 396,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти обратно на улицу",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!flowerShopCanvas) flowerShopCanvas = buildFlowerShopStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(flowerShopCanvas, 0, 0);
      const near = player && Math.hypot(player.x - 440, player.y - 236) < 120;
      drawCuteShopkeeper(ctx, 442, 114, t, near, { hair: "#8c4a27", apron: "#528c5c", shirt: "#fff8f0" });
    },
    drawOverlay(ctx, t) {
      const p = 0.92 + 0.08 * Math.sin(t * 2.5);
      pixelLightPool(ctx, 440, 204, 126, 52, "255, 244, 210", 0.11 * p);
      pixelLightPool(ctx, 726, 256, 78, 46, "255, 210, 228", 0.12 * p);
    },
  };

  /* ==================== ЖИВЫЕ NPC ВНУТРИ ПОМЕЩЕНИЙ (Вариант 4А) ==================== */
  const INTERIOR_NPC_SPECS = {
    gym: [
      { id: "g_artem", preset: "artem", mode: "gym", x: 630, y: 360, fixed: true, quote: "Вертикальная тяга — огонь! Хорошей тренировки вам двоим" },
      { id: "g_vika", preset: "vika", mode: "gym", x: 692, y: 358, fixed: true, quote: "В «Астроне» сегодня отличная атмосфера, правда?" },
      { id: "g_denis", preset: "denis", mode: "gym", x: 776, y: 358, fixed: true, quote: "Ещё один подход — и за коктейлем на бар!" },
      { id: "g_polina", preset: "polina", mode: "gym", x: 588, y: 594, fixed: true, quote: "Бежим к лету! Вы вдвоём такие заряженные" },
      { id: "g_katya", preset: "katya", mode: "gym", x: 1154, y: 232, fixed: true, quote: "Обожаю эту студию — тёплый паркет и огромное зеркало" },
    ],
    school: [
      { id: "s_1", preset: "school_f1", mode: "school", pts: [[124, 240], [124, 382], [268, 382], [268, 240]], speed: 34, quote: "Скоро звонок! Говорят, Королёва сегодня в боевом настроении" },
      { id: "s_2", preset: "school_m1", mode: "school", x: 242, y: 186, dir: "right", bubble: "chat", quote: "Вы снова на камчатке вдвоём сидите? Классика!" },
      { id: "s_3", preset: "school_f2", mode: "school", x: 274, y: 186, dir: "left", quote: "На переменке в коридоре так шумно, зато весело" },
      { id: "s_4", preset: "school_m2", mode: "school", pts: [[212, 412], [296, 412]], speed: 28, quote: "После уроков на 30-ю маршрутку в город?" },
    ],
    dasha_house: [
      { id: "d_1", preset: "babushka", mode: "winter", pts: [[266, 260], [344, 260], [344, 446], [266, 446]], speed: 24, quote: "Какие вы хорошие, ребята! Заходите греться домой" },
      { id: "d_2", preset: "ded", mode: "winter", x: 642, y: 424, dir: "down", quote: "Снежок сегодня мягкий — самое то для прогулки по Медведево" },
    ],
    kb_shop: [
      { id: "k_1", preset: "max", mode: "summer", pts: [[304, 198], [304, 360]], speed: 30, quote: "Газява в холодильнике слева, а хрумки прямо на полке!" },
      { id: "k_2", preset: "olya", mode: "summer", x: 634, y: 342, dir: "up", quote: "На закате на бульваре с холодным напитком — кайф" },
    ],
    coffee_shop: [
      { id: "c_1", preset: "sonya", mode: "autumn", x: 162, y: 350, dir: "right", bubble: "chat", quote: "Ванильный раф здесь самый вкусный в районе!" },
      { id: "c_2", preset: "sasha", mode: "autumn", x: 274, y: 350, dir: "left", quote: "В осенний день нет ничего лучше горячего какао" },
    ],
    bakery_shop: [
      { id: "b_1", preset: "mama", mode: "summer", x: 596, y: 294, dir: "up", quote: "Свежие круассаны только вынули из печи — аромат на всю улицу!" },
      { id: "b_2", preset: "ded", mode: "summer", x: 248, y: 326, dir: "up", quote: "Хлеб из печи на дровах пахнет на весь бульвар!" },
    ],
    flower_shop: [
      { id: "f_1", preset: "alina", mode: "spring", x: 292, y: 324, dir: "up", bubble: "heart", quote: "Пионы сегодня раскрылись просто волшебно!" },
    ],
  };

  const interiorNpcState = {};

  function getInteriorNpcList(roomId) {
    if (interiorNpcState[roomId]) return interiorNpcState[roomId];
    const specs = INTERIOR_NPC_SPECS[roomId] || [];
    const list = specs.map((sp, i) => ({
      ...sp,
      cx: sp.pts ? sp.pts[0][0] : sp.x,
      cy: sp.pts ? sp.pts[0][1] : sp.y,
      wp: 1,
      pause: (i % 3) * 0.9,
      dir: sp.dir || "down",
      frame: 0,
      animT: i * 0.6,
    }));
    interiorNpcState[roomId] = list;
    return list;
  }

  function updateRoomNpcs(roomId, dt) {
    const list = getInteriorNpcList(roomId);
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n.fixed || !n.pts || n.pts.length < 2) {
        n.frame = 0;
        continue;
      }
      if (n.pause > 0) {
        n.pause -= dt;
        n.frame = 0;
        continue;
      }
      const target = n.pts[n.wp % n.pts.length];
      const dx = target[0] - n.cx;
      const dy = target[1] - n.cy;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        n.wp = (n.wp + 1) % n.pts.length;
        n.pause = 1.6 + (i % 3) * 0.8;
        n.frame = 0;
      } else {
        const step = Math.min(d, (n.speed || 30) * dt);
        n.cx += (dx / d) * step;
        n.cy += (dy / d) * step;
        n.dir = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? "down" : "up") : (dx > 0 ? "right" : "left");
        n.animT += dt * 6;
        n.frame = (Math.floor(n.animT) % 2) + 1;
      }
    }
  }

  function getRoomNpcDepthObjects(roomId, t, hideNpcs) {
    if (hideNpcs || roomId === "gym") return []; // gym NPCs отрисованы внутри GYM_ROOM.getDepthObjects
    const S = window.PixelSprites;
    if (!S || !S.drawNpcCharacter) return [];
    const list = getInteriorNpcList(roomId);
    return list.map((n) => ({
      y: Math.round(n.cy),
      draw: (c) => {
        S.drawNpcCharacter(c, n.preset, n.cx, n.cy, 2, n.frame, n.mode, n.dir);
        if (n.bubble && Math.sin(t * 1.1 + n.cx * 0.03) > 0.35 && S.drawNpcBubble) {
          S.drawNpcBubble(c, n.cx, n.cy - 54, n.bubble, t);
        }
      },
    }));
  }

  function findNearRoomNpc(roomId, px0, py0, hideNpcs) {
    if (hideNpcs) return null;
    const list = getInteriorNpcList(roomId);
    let best = null;
    let bestD = 54;
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      const d = Math.hypot(px0 - n.cx, py0 - n.cy);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  const INTERIORS = {
    gym: GYM_ROOM,
    school: SCHOOL_ROOM,
    dasha_house: DASHA_YARD_ROOM,
    podiezd: PODIEZD_ROOM,
    dasha_apt: DASHA_APT_ROOM,
    kb_shop: KB_SHOP_ROOM,
    coffee_shop: COFFEE_SHOP_ROOM,
    bakery_shop: BAKERY_SHOP_ROOM,
    flower_shop: FLOWER_SHOP_ROOM,
  };

  window.PixelInteriors = {
    has(landmark) {
      return Boolean(landmark && INTERIORS[landmark]);
    },
    get(landmark) {
      return INTERIORS[landmark] || null;
    },
    updateRoomNpcs,
    getRoomNpcDepthObjects,
    findNearRoomNpc,
    getRoomNpcCount(roomId) {
      return (INTERIOR_NPC_SPECS[roomId] || []).length;
    },
  };
})();
