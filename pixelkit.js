/* ==========================================================================
   pixelkit.js — Единый набор 16-битных текстурных тайлов и архитектуры
   в стиле Stardew Valley (вид сверху 3/4, тайл 16×16 арт-пикселей,
   свет сверху-слева, мягкие цветные контуры и тени, детерминированный шум).
   ========================================================================== */
(function () {
  "use strict";

  const PAL = {
    seasons: {
      winter: {
        base: "#dbe5f2",
        mid: "#ccd9ea",
        shade: "#b3c5dd",
        deep: "#8fa7c9",
        hi: "#f1f6fd",
        outline: "#3b4c66",
        accent1: "#e6f0fa",
        accent2: "#a8bedb",
        pathBase: "#c3cbd8",
        pathMid: "#adb6c6",
        pathDark: "#8994a8",
        pathHi: "#dfe5ef",
        pathEdge: "#6c788e",
        foliageOut: "#21333b",
        foliageDeep: "#1d423a",
        foliageMid: "#2c5f50",
        foliageLight: "#45826d",
        foliageHi: "#eaf3fc",
      },
      spring: {
        base: "#84b856",
        mid: "#75aa48",
        shade: "#5f9337",
        deep: "#457326",
        hi: "#a2d46c",
        outline: "#2b421c",
        accent1: "#ffc8da",
        accent2: "#fff2a6",
        pathBase: "#c79760",
        pathMid: "#b3814c",
        pathDark: "#8c5f32",
        pathHi: "#deb37d",
        pathEdge: "#6e4926",
        foliageOut: "#213b1c",
        foliageDeep: "#2c682b",
        foliageMid: "#4d9c3d",
        foliageLight: "#7bc754",
        foliageHi: "#b4e378",
      },
      summer: {
        base: "#6ca644",
        mid: "#5e9738",
        shade: "#4b802a",
        deep: "#36611c",
        hi: "#88c254",
        outline: "#1f3815",
        accent1: "#ffdf66",
        accent2: "#ff7a94",
        pathBase: "#cfa068",
        pathMid: "#ba8a52",
        pathDark: "#916434",
        pathHi: "#e6bc85",
        pathEdge: "#704b24",
        foliageOut: "#193018",
        foliageDeep: "#1f5425",
        foliageMid: "#368236",
        foliageLight: "#5bb048",
        foliageHi: "#92d466",
      },
      autumn: {
        base: "#c99242",
        mid: "#b88032",
        shade: "#9c6724",
        deep: "#784c17",
        hi: "#e0ad58",
        outline: "#422714",
        accent1: "#d14e24",
        accent2: "#f5c84c",
        pathBase: "#b07c4e",
        pathMid: "#99683d",
        pathDark: "#754c29",
        pathHi: "#c79668",
        pathEdge: "#59381d",
        foliageOut: "#3d1e12",
        foliageDeep: "#8a3219",
        foliageMid: "#c95f20",
        foliageLight: "#ea9a32",
        foliageHi: "#fad05c",
      },
    },
    wood: {
      warm: { out: "#3d2415", dark: "#6e4226", mid: "#965e38", light: "#ba7d4e", hi: "#d69c69", nail: "#3a2315" },
      oak: { out: "#47301c", dark: "#87603a", mid: "#ad8051", light: "#cc9e6b", hi: "#e0b885", nail: "#4f3620" },
      dark: { out: "#261812", dark: "#472c20", mid: "#633f2e", light: "#825640", hi: "#9c6d54", nail: "#1f130e" },
      birch: { out: "#333945", dark: "#a8b3c4", mid: "#d8dfe8", light: "#edf2f8", hi: "#ffffff", nail: "#2c313b" },
    },
    roof: {
      red: { out: "#45151e", dark: "#7a2331", mid: "#a63344", light: "#c94959", hi: "#e06c7a", ridge: "#5e1a25" },
      blue: { out: "#192447", dark: "#2b3f78", mid: "#3f5ba3", light: "#5c7bc7", hi: "#7d9be0", ridge: "#22315e" },
      orange: { out: "#4f260c", dark: "#914817", mid: "#c46823", light: "#e38839", hi: "#f5ab5b", ridge: "#733710" },
      green: { out: "#163022", dark: "#235238", mid: "#33734f", light: "#4a946a", hi: "#6ab388", ridge: "#1b402c" },
      burgundy: { out: "#3d141c", dark: "#631e2b", mid: "#822938", light: "#a33c4c", hi: "#bf5868", ridge: "#4d1721" },
    },
    wall: {
      cream: { out: "#4a4035", base: "#ebe3ce", shade: "#d4c9af", hi: "#f7f2e4", trim: "#9e9179", plinth: "#5d5a63" },
      beige: { out: "#454035", base: "#c8be9e", shade: "#aba184", hi: "#dcd3b6", trim: "#8c8369", plinth: "#464a50" },
      yellowBrick: { out: "#54401b", base: "#d6b45c", shade: "#bd9840", hi: "#e6ca7a", mortar: "#9e8138", plinth: "#302826" },
      terraBrick: { out: "#4f2318", base: "#bf664d", shade: "#9e4d37", hi: "#d68269", mortar: "#7d3d2c", plinth: "#3b221c" },
      grayBrick: { out: "#2a2f38", base: "#5e6570", shade: "#494f59", hi: "#78808c", mortar: "#393e47", plinth: "#2b2626" },
      orangePanel: { out: "#5c250b", base: "#e3641e", shade: "#c24e13", hi: "#f28542", trim: "#9e3f0e", plinth: "#494d54" },
      schoolWall: { out: "#4f4a3c", base: "#ebe3cd", shade: "#d6ccb2", hi: "#f7f1e0", trim: "#859e7a", plinth: "#6d7d65" },
      gymWall: { out: "#222630", base: "#474c57", shade: "#363b45", hi: "#5d6370", trim: "#2c303a", plinth: "#23262e" },
    },
  };

  function hash(x, y, seed) {
    let n = Math.imul((x | 0) + (seed | 0) * 101, 374761393) + Math.imul((y | 0) - (seed | 0) * 37, 668265263);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function makePx(ctx, ox, oy, s) {
    const step = s || 1;
    const bx = Math.round(ox);
    const by = Math.round(oy);
    return (dx, dy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(
        Math.round(bx + dx * step),
        Math.round(by + dy * step),
        Math.max(1, Math.round(w * step)),
        Math.max(1, Math.round(h * step))
      );
    };
  }

  function shadowEllipse(ctx, cx, cy, rx, ry, s, alpha) {
    const step = s || 1;
    const bx = Math.round(cx);
    const by = Math.round(cy);
    ctx.fillStyle = `rgba(30, 20, 40, ${alpha != null ? alpha : 0.25})`;
    for (let dy = -ry; dy <= ry; dy++) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.35))));
      if (span >= 0) {
        ctx.fillRect(
          Math.round(bx - span * step),
          Math.round(by + dy * step),
          Math.round((span * 2 + 1) * step),
          Math.max(1, Math.round(step))
        );
      }
    }
  }

  function outlineRect(ctx, x, y, w, h, fillCol, outCol, s) {
    const r = makePx(ctx, x, y, s);
    r(0, 0, w, h, outCol);
    if (w > 2 && h > 2) r(1, 1, w - 2, h - 2, fillCol);
  }

  /* ==================== 16×16 ПРИРОДНЫЕ ТАЙЛЫ ==================== */
  function grassTile(ctx, x, y, season, seed, s) {
    const p = PAL.seasons[season] || PAL.seasons.summer;
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const h0 = hash(tx, ty, seed || 7);
    const h1 = hash(tx + 17, ty - 11, (seed || 7) + 3);
    const h2 = hash(tx - 23, ty + 29, (seed || 7) + 9);

    // База тайла 16×16
    r(0, 0, 16, 16, p.base);

    // Мягкие органичные пятна второго тона (убирают «шахматку» и шум)
    if (h0 < 0.65) {
      const px0 = Math.floor(h1 * 9) + 1;
      const py0 = Math.floor(h2 * 9) + 1;
      r(px0, py0, 5, 3, p.mid);
      r(px0 + 1, py0 - 1, 3, 5, p.mid);
    }
    if (h1 > 0.55) {
      const px1 = Math.floor(h0 * 10) + 1;
      const py1 = Math.floor(h1 * 10) + 1;
      r(px1, py1, 3, 2, p.hi);
    }

    if (season === "winter") {
      // Зимний снег: мягкие голубые волнистые тени и блёстки наста
      if (h0 < 0.52) {
        const sx = Math.floor(h2 * 8) + 2;
        const sy = Math.floor(h1 * 10) + 2;
        r(sx, sy, 6, 2, p.shade);
        r(sx + 1, sy - 1, 4, 1, p.hi);
      }
      if (h2 > 0.72) {
        const bx = Math.floor(h0 * 12) + 2;
        const by = Math.floor(h2 * 12) + 2;
        r(bx, by, 2, 1, p.hi);
        r(bx, by + 1, 1, 1, p.deep);
      }
      if (h1 > 0.86) {
        // Редкие милые следы-лапки на снегу
        r(4, 6, 2, 1, p.deep);
        r(8, 9, 2, 1, p.deep);
      }
      return;
    }

    // Пучки травы в стиле Stardew Valley (3 оттенка, маленькие V-образные травинки)
    const tuftCount = h0 < 0.25 ? 0 : h0 < 0.72 ? 1 : 2;
    for (let i = 0; i < tuftCount; i++) {
      const gx = Math.floor(hash(tx + i * 5, ty + 3, 19) * 11) + 2;
      const gy = Math.floor(hash(tx - 7, ty + i * 9, 31) * 10) + 3;
      r(gx, gy + 1, 3, 1, p.deep);
      r(gx - 1, gy, 1, 1, p.shade);
      r(gx + 1, gy - 1, 1, 2, p.shade);
      r(gx + 2, gy, 1, 1, p.hi);
    }

    // Редкие цветочки (весна/лето) или опавшие листья (осень)
    if (h2 > 0.80) {
      const fx = Math.floor(h0 * 11) + 2;
      const fy = Math.floor(h1 * 11) + 2;
      if (season === "autumn") {
        const lc = h2 > 0.90 ? p.accent1 : p.accent2;
        r(fx, fy, 2, 1, lc);
        r(fx + 1, fy + 1, 2, 1, p.deep);
      } else {
        const fc = h2 > 0.90 ? p.accent1 : p.accent2;
        r(fx, fy + 1, 1, 1, p.deep);
        r(fx, fy, 1, 1, fc);
        r(fx - 1, fy, 1, 1, fc);
        r(fx + 1, fy, 1, 1, fc);
        r(fx, fy - 1, 1, 1, "#ffffff");
      }
    } else if (h1 < 0.08) {
      // Редкий крошечный камешек
      const rx = Math.floor(h2 * 11) + 2;
      const ry = Math.floor(h0 * 11) + 2;
      r(rx, ry, 2, 2, p.shade);
      r(rx, ry, 1, 1, p.hi);
    }
  }

  function dirtPathTile(ctx, x, y, season, seed, s) {
    const p = PAL.seasons[season] || PAL.seasons.summer;
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const h0 = hash(tx, ty, (seed || 5) + 41);
    const h1 = hash(tx + 9, ty - 13, (seed || 5) + 47);

    r(0, 0, 16, 16, p.pathBase);
    // Тёплая фактура утоптанной тропы + мелкие камушки
    for (let i = 0; i < 4; i++) {
      const px = Math.floor(hash(tx + i * 3, ty, 53) * 13) + 1;
      const py = Math.floor(hash(tx, ty + i * 7, 59) * 13) + 1;
      r(px, py, 3, 2, i % 2 === 0 ? p.pathMid : p.pathHi);
    }
    if (h0 > 0.55) {
      const kx = Math.floor(h1 * 12) + 2;
      const ky = Math.floor(h0 * 12) + 2;
      r(kx, ky, 2, 1, p.pathDark);
      r(kx, ky - 1, 1, 1, p.pathHi);
    }
    if (season === "autumn" && h1 > 0.74) {
      const lx = Math.floor(h0 * 12) + 2;
      const ly = Math.floor(h1 * 12) + 2;
      r(lx, ly, 2, 1, p.accent1);
    }
  }

  function stonePathTile(ctx, x, y, season, seed, s) {
    const isWinter = season === "winter";
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const h0 = hash(tx, ty, (seed || 11) + 71);

    const mortar = isWinter ? "#8593ab" : "#6f7480";
    const stone1 = isWinter ? "#c8d2e0" : "#b3b7c2";
    const stone2 = isWinter ? "#bcc7d8" : "#a1a6b3";
    const hi = isWinter ? "#ebf2fa" : "#d4d8e2";

    r(0, 0, 16, 16, mortar);
    // 4 аккуратных булыжника вразбежку
    const stones = [
      [1, 1, 7, 6, stone1],
      [9, 1, 6, 6, stone2],
      [1, 8, 5, 7, stone2],
      [7, 8, 8, 7, stone1],
    ];
    stones.forEach(([sx, sy, sw, sh, col], idx) => {
      r(sx, sy, sw, sh, col);
      r(sx, sy, sw, 1, hi);
      if (isWinter && hash(tx + idx, ty, 79) > 0.55) {
        r(sx + 1, sy + 1, sw - 2, 2, "#eff6fd");
      }
    });
    if (isWinter && h0 > 0.72) {
      r(4, 6, 6, 2, "#e8f1fc");
    }
  }

  /* ==================== ИНТЕРЬЕРНЫЕ ПОЛЫ И СТЕНЫ ==================== */
  function plankFloor(ctx, x, y, w, h, palette, s) {
    const p = palette || PAL.wood.oak;
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const plankH = 6;

    r(0, 0, pw, ph, p.mid);
    for (let row = 0; row * plankH < ph; row++) {
      const py = row * plankH;
      const rh = Math.min(plankH, ph - py);
      const offset = (row % 2) * 14 + ((row * 7) % 10);
      // Нижний стык доски
      r(0, py + rh - 1, pw, 1, p.dark);
      // Верхний мягкий блик доски
      if (rh > 2) r(0, py, pw, 1, p.light);
      // Стыки по длине + гвоздики + прожилки волокон
      for (let px = -offset; px < pw; px += 28) {
        const jx = px + 28;
        if (jx > 0 && jx < pw) {
          r(jx, py, 1, rh, p.dark);
          if (rh >= 4) {
            r(jx - 2, py + 1, 1, 1, p.nail);
            r(jx - 2, py + rh - 2, 1, 1, p.nail);
            r(jx + 2, py + 1, 1, 1, p.nail);
          }
        }
        const gx = Math.max(0, px + 5);
        if (gx < pw - 6 && rh >= 4) {
          r(gx, py + 2, Math.min(8, pw - gx), 1, (row + px) % 3 === 0 ? p.dark : p.hi);
        }
      }
    }
  }

  function tileFloor(ctx, x, y, w, h, opts, s) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const ts = o.tileSize || 16;
    const c1 = o.c1 || "#cdc7ba";
    const c2 = o.c2 || "#c2bbb0";
    const grout = o.grout || "#9e988c";
    const hi = o.hi || "#ded8cc";

    r(0, 0, pw, ph, grout);
    for (let ty = 0; ty < ph; ty += ts) {
      for (let tx = 0; tx < pw; tx += ts) {
        const tw = Math.min(ts - 1, pw - tx);
        const th = Math.min(ts - 1, ph - ty);
        const alt = ((Math.floor(tx / ts) + Math.floor(ty / ts)) & 1) === 1;
        const base = o.checker ? (alt ? c2 : c1) : (hash(tx, ty, 91) > 0.5 ? c1 : c2);
        r(tx, ty, tw, th, base);
        if (tw > 2 && th > 2) {
          r(tx, ty, tw, 1, hi);
          r(tx, ty, 1, th, hi);
        }
      }
    }
  }

  function rubberFloor(ctx, x, y, w, h, s) {
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    r(0, 0, pw, ph, "#292c33");
    for (let ty = 0; ty < ph; ty += 16) {
      for (let tx = 0; tx < pw; tx += 16) {
        r(tx, ty, Math.min(16, pw - tx), 1, "#22252b");
        r(tx, ty, 1, Math.min(16, ph - ty), "#22252b");
        for (let k = 0; k < 4; k++) {
          const sx = tx + 2 + Math.floor(hash(tx + k * 7, ty, 103) * 12);
          const sy = ty + 2 + Math.floor(hash(tx, ty + k * 5, 107) * 12);
          if (sx < pw && sy < ph) {
            r(sx, sy, 1, 1, k === 3 ? "#6b543b" : "#3f4552");
          }
        }
      }
    }
  }

  function carpet(ctx, x, y, w, h, opts, s) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const base = o.base || "#8c2d38";
    const border = o.border || "#d9a74a";
    const out = o.out || "#4a171e";
    r(0, 0, pw, ph, out);
    r(1, 1, pw - 2, ph - 2, base);
    if (pw > 8 && ph > 8) {
      r(3, 3, pw - 6, 1, border);
      r(3, ph - 4, pw - 6, 1, border);
      r(3, 3, 1, ph - 6, border);
      r(pw - 4, 3, 1, ph - 6, border);
    }
  }

  function wallFace(ctx, x, y, w, h, palette, s) {
    const p = palette || PAL.wall.cream;
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    r(0, 0, pw, ph, p.base);
    // Верхний карниз/молдинг
    r(0, 0, pw, 2, p.out);
    r(0, 2, pw, 2, p.hi);
    // Лёгкая тень под карнизом
    r(0, 4, pw, 1, p.shade);
    // Нижний плинтус
    if (ph > 10) {
      r(0, ph - 6, pw, 1, p.trim || p.shade);
      r(0, ph - 5, pw, 4, p.plinth || p.shade);
      r(0, ph - 1, pw, 1, p.out);
    }
  }

  function brickWall(ctx, x, y, w, h, palette, s) {
    const p = palette || PAL.wall.terraBrick;
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    r(0, 0, pw, ph, p.mortar || p.shade);
    const bh = 4;
    const bw = 8;
    for (let row = 0; row * bh < ph; row++) {
      const by = row * bh;
      const off = (row & 1) ? 4 : 0;
      for (let bx = -off; bx < pw; bx += bw) {
        const sx = Math.max(0, bx);
        const ex = Math.min(pw, bx + bw - 1);
        const eh = Math.min(bh - 1, ph - by);
        if (ex > sx && eh > 0) {
          const v = hash(bx + x, by + y, 131);
          const col = v < 0.25 ? p.shade : v > 0.78 ? p.hi : p.base;
          r(sx, by, ex - sx, eh, col);
          if (eh >= 2) r(sx, by, ex - sx, 1, p.hi);
        }
      }
    }
  }

  function sidingWall(ctx, x, y, w, h, palette, s, verticalPanels) {
    const p = palette || PAL.wall.beige;
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    r(0, 0, pw, ph, p.base);
    const spacing = verticalPanels ? 8 : 5;
    for (let py = 0; py < ph; py += spacing) {
      r(0, py, pw, 1, p.shade);
      if (py + 1 < ph) r(0, py + 1, pw, 1, p.hi);
    }
    if (verticalPanels) {
      for (let px = 0; px < pw; px += 8) {
        r(px, 0, 1, ph, p.shade);
      }
    }
  }

  function shingleRoof(ctx, x, y, w, h, palette, s, winter) {
    const p = palette || PAL.roof.red;
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);

    r(0, 0, pw, ph, p.out);
    r(1, 1, pw - 2, ph - 2, p.mid);
    // Конёк крыши сверху
    r(1, 1, pw - 2, 2, p.ridge || p.dark);
    r(1, 3, pw - 2, 1, p.hi);
    // Ряды черепицы со сдвигом
    for (let row = 4; row < ph - 2; row += 4) {
      const off = ((row >> 2) & 1) * 3;
      r(1, row, pw - 2, 1, p.dark);
      for (let cx = 1 + off; cx < pw - 2; cx += 6) {
        r(cx, row + 1, Math.min(4, pw - 2 - cx), 2, ((cx + row) % 12 === 0) ? p.light : p.mid);
        if (cx + 1 < pw - 2) r(cx + 1, row + 1, 2, 1, p.hi);
      }
    }
    // Нижний свес
    r(0, ph - 2, pw, 1, p.dark);
    r(0, ph - 1, pw, 1, p.out);
    // Снежная шапка зимой
    if (winter) {
      r(2, 1, pw - 4, 3, "#edf4fc");
      r(4, 1, pw - 8, 1, "#ffffff");
      for (let sx = 3; sx < pw - 5; sx += 7) {
        const drop = 2 + (sx % 3);
        r(sx, 4, 4, drop, "#dce8f7");
        r(sx + 1, 4, 2, 1, "#ffffff");
      }
      r(2, ph - 4, pw - 4, 2, "#e8f2fc");
    }
  }

  function flatRoof(ctx, x, y, w, h, opts, s, winter) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const out = o.out || "#313540";
    const para = o.parapet || "#9ba2b0";
    const deck = winter ? "#dde7f5" : (o.deck || "#6f7582");
    const deckSh = winter ? "#bfd0e6" : "#5a606d";

    r(0, 0, pw, ph, out);
    r(1, 1, pw - 2, ph - 2, para);
    if (pw > 6 && ph > 6) {
      r(3, 3, pw - 6, ph - 6, deck);
      r(3, 3, pw - 6, 2, deckSh);
      // Вентиляционные шахты / декор крыши
      if (pw > 24 && ph > 10) {
        r(7, 5, 5, 4, out);
        r(8, 6, 3, 2, "#8f96a6");
        r(pw - 14, 5, 6, 4, out);
        r(pw - 13, 6, 4, 2, "#7e8594");
      }
    }
    if (winter) {
      r(2, 1, pw - 4, 2, "#f5f9ff");
    }
  }

  function drawWindow(ctx, x, y, w, h, opts, s) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const frame = o.frame || "#f0eee8";
    const out = o.out || "#3a3532";
    const lit = !!o.lit;
    const glass = o.glass || (lit ? "#ffdf78" : "#6b99bd");
    const glassHi = o.glassHi || (lit ? "#fff6c2" : "#a8d2eb");
    const glassSh = o.glassSh || (lit ? "#e6ac42" : "#4b7294");

    // Рама и стекло
    r(0, 0, pw, ph, out);
    r(1, 1, pw - 2, ph - 2, frame);
    if (pw > 4 && ph > 4) {
      r(2, 2, pw - 4, ph - 4, glass);
      r(2, 2, pw - 4, 2, glassSh);
      // Диагональный блик стекла
      r(3, 3, Math.max(1, pw - 7), 1, glassHi);
      if (ph > 6) r(3, 4, 2, Math.max(1, ph - 8), glassHi);
      // Переплёт
      if (o.mullion !== false && pw >= 7) {
        const mx = Math.floor(pw / 2);
        r(mx, 2, 1, ph - 4, frame);
      }
      if (o.crossbar !== false && ph >= 8) {
        const my = Math.floor(ph * 0.45);
        r(2, my, pw - 4, 1, frame);
      }
      if (o.bars) {
        // Решётки 1-го этажа (как в гимназии!)
        for (let bx = 3; bx < pw - 2; bx += 2) {
          r(bx, 2, 1, ph - 4, "rgba(235, 240, 245, 0.7)");
        }
      }
    }
    // Подоконник + тень под ним
    r(-1, ph, pw + 2, 1, out);
    r(0, ph - 1, pw, 1, frame);
    r(0, ph + 1, pw, 1, "rgba(30, 20, 40, 0.25)");
  }

  function drawDoor(ctx, x, y, w, h, opts, s) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const pw = Math.ceil(w / step);
    const ph = Math.ceil(h / step);
    const out = o.out || "#2d1d14";
    const fill = o.fill || "#78492d";
    const hi = o.hi || "#9c6440";
    const glass = o.glass || null;

    r(0, 0, pw, ph, out);
    r(1, 1, pw - 2, ph - 1, fill);
    r(1, 1, pw - 2, 1, hi);
    if (glass && pw >= 6 && ph >= 8) {
      r(2, 2, pw - 4, Math.floor(ph * 0.5), glass);
      r(3, 3, Math.max(1, pw - 7), 1, "#d8f0ff");
    } else if (pw >= 6 && ph >= 8) {
      r(2, 2, pw - 4, Math.floor(ph * 0.4), hi);
    }
    // Ручка
    r(pw - 3, Math.floor(ph * 0.58), 1, 2, o.knob || "#f5d33f");
  }

  function drawFence(ctx, x, y, length, opts, s) {
    const o = opts || {};
    const step = s || 1;
    const r = makePx(ctx, x, y, step);
    const len = Math.ceil(length / step);
    const out = o.out || "#3d2618";
    const post = o.post || "#9c6840";
    const hi = o.hi || "#bd885c";
    const metal = !!o.metal;

    if (metal) {
      const mc = o.color || "#5c6470";
      const mo = "#252930";
      r(0, -6, len, 1, mo);
      r(0, -5, len, 1, mc);
      r(0, -2, len, 1, mo);
      for (let fx = 0; fx < len; fx += 4) {
        r(fx, -7, 1, 8, mo);
        if (fx + 1 < len) r(fx + 1, -6, 1, 6, mc);
      }
      return;
    }

    // Деревянный уютный заборчик в стиле Stardew
    r(0, -6, len, 2, out);
    r(0, -5, len, 1, post);
    r(0, -3, len, 2, out);
    r(0, -2, len, 1, post);
    for (let fx = 0; fx <= len - 3; fx += 8) {
      r(fx, -9, 3, 10, out);
      r(fx + 1, -8, 1, 8, hi);
      if (o.winter) r(fx, -10, 3, 1, "#eff5fc");
    }
  }

  window.PixelKit = {
    PAL,
    hash,
    makePx,
    shadowEllipse,
    outlineRect,
    grassTile,
    dirtPathTile,
    stonePathTile,
    plankFloor,
    tileFloor,
    rubberFloor,
    carpet,
    wallFace,
    brickWall,
    sidingWall,
    shingleRoof,
    flatRoof,
    window: drawWindow,
    door: drawDoor,
    fence: drawFence,
  };
})();
