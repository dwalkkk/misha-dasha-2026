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
        base: "#dce7f5",
        mid: "#cddcf0",
        shade: "#b2c6e2",
        deep: "#8aa3c7",
        hi: "#f5f9ff",
        outline: "#394b66",
        accent1: "#ffffff",
        accent2: "#9eb9de",
        accent3: "#82b2e8",
        clover: "#7f9bc2",
        pathBase: "#c4cddb",
        pathMid: "#aeb9cb",
        pathDark: "#8794ab",
        pathHi: "#e4ebf5",
        pathEdge: "#68768f",
        foliageOut: "#20333c",
        foliageDeep: "#1c443b",
        foliageMid: "#2c6152",
        foliageLight: "#46856f",
        foliageHi: "#eef6ff",
      },
      spring: {
        base: "#a6db63",
        mid: "#92cc4e",
        shade: "#7ab53a",
        deep: "#5b9427",
        hi: "#c9f285",
        outline: "#31541b",
        accent1: "#ff9cc2",
        accent2: "#ffe875",
        accent3: "#ffffff",
        clover: "#69a832",
        pathBase: "#b59a82",
        pathMid: "#9e836b",
        pathDark: "#7a624e",
        pathHi: "#d1baa5",
        pathEdge: "#614c3c",
        foliageOut: "#4a2234",
        foliageDeep: "#b85678",
        foliageMid: "#eb8aab",
        foliageLight: "#ffb8d0",
        foliageHi: "#ffe6ef",
      },
      summer: {
        base: "#428a30",
        mid: "#357525",
        shade: "#285e1c",
        deep: "#1b4512",
        hi: "#5ea642",
        outline: "#142e11",
        accent1: "#ffdc5e",
        accent2: "#ff6b8b",
        accent3: "#7cc8ff",
        clover: "#2d6b20",
        pathBase: "#dea862",
        pathMid: "#c7904a",
        pathDark: "#9c6a2f",
        pathHi: "#f2c383",
        pathEdge: "#754c1e",
        foliageOut: "#122b15",
        foliageDeep: "#184722",
        foliageMid: "#2c7330",
        foliageLight: "#4ea143",
        foliageHi: "#82cc58",
      },
      autumn: {
        base: "#cc933f",
        mid: "#ba7f2e",
        shade: "#9e6620",
        deep: "#784a14",
        hi: "#e3b156",
        outline: "#422612",
        accent1: "#d64b22",
        accent2: "#f7c948",
        accent3: "#e87a24",
        clover: "#8a561a",
        pathBase: "#b57e4c",
        pathMid: "#9c683a",
        pathDark: "#754a26",
        pathHi: "#cc9968",
        pathEdge: "#59361a",
        foliageOut: "#3d1d11",
        foliageDeep: "#8c3118",
        foliageMid: "#cc5f1f",
        foliageLight: "#ed9c32",
        foliageHi: "#fad25c",
      },
    },
    wood: {
      warm: { out: "#3d2415", dark: "#6e4226", mid: "#996039", light: "#bd8050", hi: "#daa06c", nail: "#3a2315" },
      oak: { out: "#47301c", dark: "#87603a", mid: "#b08252", light: "#cfa16d", hi: "#e3bc88", nail: "#4f3620" },
      dark: { out: "#261812", dark: "#472c20", mid: "#66412f", light: "#855842", hi: "#9e7056", nail: "#1f130e" },
      birch: { out: "#333945", dark: "#a8b3c4", mid: "#d8dfe8", light: "#edf2f8", hi: "#ffffff", nail: "#2c313b" },
    },
    roof: {
      red: { out: "#45151e", dark: "#7a2331", mid: "#a83445", light: "#cc4b5b", hi: "#e3707e", ridge: "#5e1a25" },
      blue: { out: "#192447", dark: "#2b3f78", mid: "#3f5ba3", light: "#5c7bc7", hi: "#7d9be0", ridge: "#22315e" },
      orange: { out: "#4f260c", dark: "#914817", mid: "#c76a24", light: "#e68b3b", hi: "#f7ae5e", ridge: "#733710" },
      green: { out: "#163022", dark: "#235238", mid: "#33734f", light: "#4a946a", hi: "#6ab388", ridge: "#1b402c" },
      burgundy: { out: "#3d141c", dark: "#631e2b", mid: "#822938", light: "#a33c4c", hi: "#bf5868", ridge: "#4d1721" },
    },
    wall: {
      cream: { out: "#4a4035", base: "#ede5d0", shade: "#d4c9af", hi: "#f8f3e6", trim: "#9e9179", plinth: "#5d5a63" },
      beige: { out: "#454035", base: "#c9bf9f", shade: "#aba184", hi: "#ded5b8", trim: "#8c8369", plinth: "#464a50" },
      yellowBrick: { out: "#54401b", base: "#d6b45c", shade: "#bd9840", hi: "#e6ca7a", mortar: "#9e8138", plinth: "#302826" },
      terraBrick: { out: "#4f2318", base: "#c2684e", shade: "#9e4d37", hi: "#d9856c", mortar: "#7d3d2c", plinth: "#3b221c" },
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
    // Единое солнце сверху-слева (NW) → направленная тень всегда ложится вправо-вниз (SE)!
    const step = s || 1;
    const bx = Math.round(cx + rx * 0.34 * step);
    const by = Math.round(cy + ry * 0.32 * step);
    ctx.fillStyle = `rgba(22, 26, 52, ${alpha != null ? alpha : 0.27})`;
    for (let dy = -ry; dy <= ry; dy++) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.35))));
      const skewX = Math.round((dy + ry) * 0.55);
      if (span >= 0) {
        ctx.fillRect(
          Math.round(bx + (skewX - span) * step),
          Math.round(by + dy * step),
          Math.round((span * 2 + 1) * step),
          Math.max(1, Math.round(step))
        );
      }
    }
  }

  // Направленная архитектурная/объектная тень на землю в сторону Юго-Востока (солнце сверху-слева NW!)
  function castShadow(ctx, x, y, w, h, s, opts) {
    const step = s || 1;
    const o = opts || {};
    const alpha = o.alpha != null ? o.alpha : (o.winter ? 0.22 : 0.27);
    const col = o.winter ? `rgba(56, 82, 128, ${alpha})` : `rgba(20, 24, 48, ${alpha})`;
    const lenY = Math.max(3, Math.round(h * (o.scaleY || 0.24)));
    const slantX = o.slantX != null ? o.slantX : 1.45;
    const bx = Math.round(x);
    const by = Math.round(y);
    const hw = Math.round(w / 2);
    ctx.fillStyle = col;
    for (let row = 0; row < lenY; row++) {
      const shiftX = Math.round(row * slantX);
      const shrink = Math.floor(row * 0.12);
      const rw = Math.max(2, w - shrink);
      ctx.fillRect(
        Math.round(bx + (-hw + shiftX) * step),
        Math.round(by + row * step),
        Math.round(rw * step),
        Math.max(1, Math.round(step))
      );
    }
  }

  function outlineRect(ctx, x, y, w, h, fillCol, outCol, s) {
    const r = makePx(ctx, x, y, s);
    r(0, 0, w, h, outCol);
    if (w > 2 && h > 2) r(1, 1, w - 2, h - 2, fillCol);
  }

  /* ==================== 16×16 ПРИРОДНЫЕ ТАЙЛЫ (STARDEW VALLEY / TERRARIA) ==================== */
  function grassTile(ctx, x, y, season, seed, s) {
    const p = PAL.seasons[season] || PAL.seasons.summer;
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const sd = seed || 7;
    const h0 = hash(tx, ty, sd);
    const h1 = hash(tx + 17, ty - 11, sd + 3);
    const h2 = hash(tx - 23, ty + 29, sd + 9);
    const h3 = hash(tx + 31, ty + 19, sd + 15);

    // 1. Тёплая бархатистая база луга 16×16
    r(0, 0, 16, 16, p.base);

    // 2. Мягкие многотоновые пятна-облачка (без «шахматки» и одиночного шума!)
    if (h0 < 0.78) {
      const px0 = Math.floor(h1 * 8) + 1;
      const py0 = Math.floor(h2 * 8) + 1;
      r(px0, py0 + 1, 6, 3, p.mid);
      r(px0 + 1, py0, 4, 5, p.mid);
    }
    if (h3 < 0.52) {
      const px2 = Math.floor(h2 * 9) + 2;
      const py2 = Math.floor(h0 * 9) + 3;
      r(px2, py2, 4, 2, p.shade);
      r(px2 + 1, py2 - 1, 2, 3, p.mid);
    }
    if (h1 > 0.36) {
      const px1 = Math.floor(h0 * 9) + 2;
      const py1 = Math.floor(h3 * 9) + 2;
      r(px1, py1, 4, 2, p.hi);
      r(px1 + 1, py1 - 1, 2, 1, p.hi);
    }

    if (season === "winter") {
      // Зимний пушистый покров: голубоватые тени сугробов и искристые кристаллики льда
      if (h0 < 0.68) {
        const sx = Math.floor(h2 * 7) + 2;
        const sy = Math.floor(h1 * 8) + 3;
        r(sx, sy + 1, 6, 2, p.shade);
        r(sx + 2, sy + 2, 3, 1, p.deep);
        r(sx + 1, sy - 1, 5, 2, p.hi);
        r(sx + 2, sy - 2, 3, 1, "#ffffff");
      }
      if (h3 > 0.54) {
        const sx2 = Math.floor(h1 * 9) + 2;
        const sy2 = Math.floor(h0 * 9) + 3;
        r(sx2, sy2, 4, 1, p.shade);
        r(sx2 + 1, sy2 - 1, 3, 1, p.hi);
      }
      // Мерцающие ледяные искорки на снегу
      if (h2 > 0.58) {
        const bx = Math.floor(h0 * 11) + 2;
        const by = Math.floor(h2 * 11) + 2;
        r(bx, by, 1, 1, "#ffffff");
        r(bx + 1, by, 1, 1, p.accent3 || "#82b2e8");
        if (h2 > 0.82) {
          r(bx, by - 1, 1, 1, "#e8f3ff");
          r(bx, by + 1, 1, 1, p.deep);
        }
      }
      if (h1 > 0.87) {
        // Уютные следы-лапки или заиндевелая травинка
        r(4, 6, 2, 1, p.deep);
        r(5, 5, 1, 1, p.hi);
        r(8, 9, 2, 1, p.deep);
        r(9, 8, 1, 1, p.hi);
      }
      return;
    }

    // 3. Сочные пучки травинок 2–3px в стиле Stardew Valley / Terraria
    const tuftCount = h0 < 0.16 ? 1 : h0 < 0.68 ? 2 : 3;
    for (let i = 0; i < tuftCount; i++) {
      const gx = Math.floor(hash(tx + i * 5, ty + 3, 19) * 10) + 2;
      const gy = Math.floor(hash(tx - 7, ty + i * 9, 31) * 8) + 4;
      const tall = ((tx + ty + i) & 1) === 0;
      if (tall) {
        // Пышный V-пучок из 2–3 изогнутых травинок с подсветкой кончиков
        r(gx, gy + 1, 3, 1, p.deep);
        r(gx - 1, gy - 1, 1, 2, p.shade);
        r(gx - 1, gy - 1, 1, 1, p.hi);
        r(gx + 1, gy - 1, 1, 2, p.shade);
        r(gx + 2, gy - 2, 1, 2, p.mid);
        r(gx + 2, gy - 2, 1, 1, p.hi);
      } else {
        // Аккуратный 2px кустик молодой травы
        r(gx, gy + 1, 2, 1, p.deep);
        r(gx - 1, gy, 1, 1, p.shade);
        r(gx, gy - 1, 1, 2, p.shade);
        r(gx, gy - 1, 1, 1, p.hi);
        r(gx + 1, gy, 1, 1, p.hi);
      }
    }

    // 4. Крошечные трилистники клевера (фирменная деталь лугов Stardew!)
    const cloverChance = season === "autumn" ? 0.80 : 0.66;
    if (h3 > cloverChance) {
      const cx = Math.floor(h2 * 10) + 3;
      const cy = Math.floor(h0 * 10) + 3;
      const clv = p.clover || p.shade;
      r(cx, cy, 1, 2, p.deep);
      r(cx - 1, cy, 1, 1, clv);
      r(cx + 1, cy, 1, 1, p.mid);
      r(cx, cy - 1, 1, 1, p.hi);
      if (h3 > 0.86 && cx < 11 && cy < 11) {
        r(cx + 3, cy + 2, 1, 1, p.deep);
        r(cx + 2, cy + 2, 1, 1, clv);
        r(cx + 3, cy + 1, 1, 1, p.hi);
      }
    }

    // 5. Сезонные акценты: бутоны полевых цветов (весна/лето) или тёплые кластеры листьев (осень)
    const accentThreshold = season === "autumn" ? 0.62 : (season === "spring" ? 0.72 : 0.77);
    if (h2 > accentThreshold) {
      const fx = Math.floor(h0 * 10) + 2;
      const fy = Math.floor(h1 * 9) + 3;
      if (season === "autumn") {
        // Тёплый золотисто-багряный кластер опавших листьев с тенью
        const c1 = h2 > 0.82 ? p.accent1 : p.accent3 || "#e87a24";
        const c2 = p.accent2;
        r(fx, fy + 1, 3, 1, p.deep);
        r(fx, fy, 2, 1, c1);
        r(fx + 1, fy - 1, 2, 1, c2);
        if (h1 > 0.45 && fx < 11 && fy < 11) {
          r(fx + 3, fy + 2, 2, 1, p.deep);
          r(fx + 3, fy + 1, 2, 1, h0 > 0.5 ? c2 : c1);
        }
      } else {
        // Полевой цветок или нежный раскрывающийся бутон
        const pick = h2 > 0.91 ? (p.accent3 || "#ffffff") : (h2 > 0.83 ? p.accent1 : p.accent2);
        if (h1 > 0.48) {
          // Раскрытый 4-лепестковый луговой цветочек
          r(fx, fy + 1, 2, 1, p.deep);
          r(fx - 1, fy, 3, 1, pick);
          r(fx, fy - 1, 1, 3, pick);
          r(fx, fy, 1, 1, "#fff6b8");
          r(fx - 1, fy - 1, 1, 1, p.hi);
        } else {
          // Компактный бутон на зелёной чашечке
          r(fx, fy + 1, 2, 1, p.deep);
          r(fx - 1, fy, 1, 1, p.shade);
          r(fx, fy - 1, 2, 2, pick);
          r(fx, fy - 1, 1, 1, "#ffffff");
        }
      }
    } else if (h1 < 0.08) {
      // Редкий замшелый луговой камушек 2×2
      const rx = Math.floor(h2 * 11) + 2;
      const ry = Math.floor(h0 * 10) + 3;
      r(rx, ry + 1, 2, 1, p.deep);
      r(rx, ry, 2, 1, "#9aa197");
      r(rx, ry, 1, 1, "#d2d9ce");
    }
  }

  function dirtPathTile(ctx, x, y, season, seed, s) {
    const p = PAL.seasons[season] || PAL.seasons.summer;
    const isWinter = season === "winter";
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const sd = (seed || 5) + 41;
    const h0 = hash(tx, ty, sd);
    const h1 = hash(tx + 9, ty - 13, sd + 6);
    const h2 = hash(tx - 15, ty + 21, sd + 12);

    // 1. Тёплый утоптанный грунт Stardew Valley
    r(0, 0, 16, 16, p.pathBase);

    // 2. Органичные пятна второго тона с мягким 2-тоновым пиксельным дизерингом по краям
    const px0 = Math.floor(h0 * 7) + 1;
    const py0 = Math.floor(h1 * 7) + 1;
    r(px0, py0 + 1, 7, 3, p.pathMid);
    r(px0 + 1, py0, 5, 5, p.pathMid);
    // Дизеринг вокруг пятна (2-пиксельный шаг без шума)
    if (px0 + 7 < 15) r(px0 + 7, py0 + 2, 1, 1, p.pathMid);
    if (px0 > 1) r(px0 - 1, py0 + 1, 1, 1, p.pathMid);

    const px1 = Math.floor(h2 * 8) + 2;
    const py1 = Math.floor(h0 * 8) + 3;
    r(px1, py1, 5, 2, p.pathHi);
    r(px1 + 1, py1 - 1, 3, 4, p.pathHi);
    if (px1 + 5 < 15) r(px1 + 5, py1 + 1, 1, 1, p.pathHi);

    // 3. Мягкие продольные колеи / следы шагов с тёплым золотистым бликом кромки
    const rutY1 = 3 + (Math.floor(h1 * 3) % 3);
    const rutX1 = Math.floor(h0 * 4);
    const rutW1 = 8 + Math.floor(h2 * 4);
    r(rutX1, rutY1, Math.min(16 - rutX1, rutW1), 2, p.pathMid);
    r(rutX1 + 1, rutY1, Math.min(15 - rutX1, Math.max(3, rutW1 - 2)), 1, p.pathDark);
    r(rutX1 + 1, rutY1 + 1, Math.min(15 - rutX1, Math.max(3, rutW1 - 3)), 1, p.pathHi);

    if (h2 > 0.35) {
      const rutY2 = 10 + (Math.floor(h0 * 3) % 3);
      const rutX2 = 2 + Math.floor(h1 * 5);
      const rutW2 = 6 + Math.floor(h0 * 4);
      r(rutX2, rutY2, Math.min(16 - rutX2, rutW2), 1, p.pathDark);
      r(rutX2, rutY2 + 1, Math.min(16 - rutX2, Math.max(2, rutW2 - 1)), 1, p.pathHi);
    }

    // 4. Округлые кластеры мелкой гальки (объёмные камушки со светом сверху-слева)
    const pebbleCount = h0 > 0.32 ? (h1 > 0.72 ? 2 : 1) : 0;
    for (let i = 0; i < pebbleCount; i++) {
      const kx = Math.floor(hash(tx + i * 7, ty - 5, 61) * 10) + 2;
      const ky = Math.floor(hash(tx - 3, ty + i * 11, 67) * 10) + 2;
      const pebMid = isWinter ? "#9aa7bd" : "#b59b80";
      const pebHi = isWinter ? "#edf4fc" : "#edd7b7";
      r(kx, ky + 1, 3, 1, p.pathEdge || p.pathDark);
      r(kx, ky, 3, 1, pebMid);
      r(kx, ky, 2, 1, pebHi);
      if (kx + 3 < 15 && ky + 2 < 15) {
        r(kx + 3, ky + 2, 1, 1, p.pathDark);
        r(kx + 3, ky + 1, 1, 1, pebHi);
      }
    }

    // 5. Опавшие осенние листья или весенние травинки в колее
    if (season === "autumn" && h1 > 0.58) {
      const lx = Math.floor(h0 * 10) + 2;
      const ly = Math.floor(h2 * 10) + 2;
      r(lx, ly + 1, 3, 1, p.pathDark);
      r(lx, ly, 2, 1, h1 > 0.80 ? p.accent1 : p.accent2);
      r(lx + 1, ly - 1, 1, 1, p.accent2);
    } else if (!isWinter && h2 > 0.88) {
      const sx = Math.floor(h1 * 11) + 2;
      const sy = Math.floor(h0 * 11) + 2;
      r(sx, sy, 2, 1, "#e8c884");
    }
  }

  function stonePathTile(ctx, x, y, season, seed, s) {
    const isWinter = season === "winter";
    const r = makePx(ctx, x, y, s || 1);
    const tx = Math.floor(x / (16 * (s || 1)));
    const ty = Math.floor(y / (16 * (s || 1)));
    const sd = (seed || 11) + 71;
    const h0 = hash(tx, ty, sd);
    const h1 = hash(tx + 13, ty - 7, sd + 5);

    // Тёплый рельефный булыжник / брусчатка Бульвара 75-летия Победы в стиле Stardew Valley!
    const mortar = isWinter ? "#75859e" : "#6b655c";
    const mortarDeep = isWinter ? "#5d6d87" : "#524d45";
    const tones = isWinter
      ? ["#c4d0e0", "#cfdae8", "#b6c3d6", "#c9d4e3"]
      : ["#b8b4aa", "#c4bfb4", "#aba69c", "#bfb9ae"];
    const bevelHi = isWinter ? "#eaf2fc" : "#dcd6ca";
    const sunGlint = isWinter ? "#ffffff" : "#ece6da";
    const bevelShade = isWinter ? "#99adc7" : "#948e84";

    const pickTone = (gx, gy, salt) => {
      const idx = Math.floor(hash(gx, gy, sd + salt) * tones.length) % tones.length;
      return tones[idx];
    };

    // Заливка утопленного раствора швов
    r(0, 0, 16, 16, mortar);
    // Углублённые тени на перекрёстках швов (скругляют фаски камней!)
    r(8, 7, 1, 1, mortarDeep);
    r(15, 7, 1, 1, mortarDeep);
    r(4, 15, 1, 1, mortarDeep);
    r(12, 15, 1, 1, mortarDeep);

    // Вспомогательная отрисовка объёмного брусчатого камня с тёплой фаской сверху-слева
    const drawPaver = (sx, sy, sw, sh, col, hasLeftBevel, hasRightBevel, glint) => {
      r(sx, sy, sw, sh, col);
      // Нижняя и правая фаска-тень
      r(sx, sy + sh - 1, sw, 1, bevelShade);
      if (hasRightBevel) r(sx + sw - 1, sy, 1, sh, bevelShade);
      // Тёплая солнечная фаска сверху и слева
      r(sx, sy, sw - (hasRightBevel ? 1 : 0), 1, bevelHi);
      if (hasLeftBevel) r(sx, sy, 1, sh - 1, bevelHi);
      if (glint && sw >= 4) {
        r(sx + (hasLeftBevel ? 1 : 0), sy, 2, 1, sunGlint);
      }
      // Скругление уголков камня раствором для мягкого 16-битного силуэта
      if (hasLeftBevel && sw >= 5) r(sx, sy + sh - 1, 1, 1, mortar);
      if (hasRightBevel && sw >= 5) r(sx + sw - 1, sy, 1, 1, mortar);
    };

    // Ряд 1 (y = 0..6, шов на y = 7): камень A (0..7) и камень B (9..14), шов на x = 8 и x = 15
    const colA = pickTone(tx, ty, 11);
    const colB = pickTone(tx, ty, 23);
    drawPaver(0, 0, 8, 7, colA, true, true, h0 > 0.35);
    drawPaver(9, 0, 6, 7, colB, true, true, h1 > 0.45);

    // Ряд 2 вразбежку без вертикального шва на границе тайла!
    // Камень C перетекает через границу x=15 -> x=0 следующего тайла (13..15 + 0..3 = 7px!)
    const colCLeft = pickTone(tx, ty, 37);
    const colD = pickTone(tx, ty, 49);
    const colCRight = pickTone(tx + 1, ty, 37);
    drawPaver(0, 8, 4, 7, colCLeft, false, true, false);
    drawPaver(5, 8, 7, 7, colD, true, true, h0 < 0.65);
    drawPaver(13, 8, 3, 7, colCRight, true, false, true);

    // Тонкая каменная крапинка на поверхности отдельных плит
    if (h1 > 0.42) {
      r(3, 3, 2, 1, isWinter ? "#d9e4f2" : "#cdc7bc");
    }
    if (h0 < 0.48) {
      r(7, 11, 2, 1, isWinter ? "#aabbd1" : "#9e988e");
    }

    if (isWinter) {
      // Пушистый снежок в швах и на кромках булыжников зимой
      if (h0 > 0.48) {
        r(1, 1, 5, 1, "#f2f7ff");
        r(6, 9, 4, 1, "#eef5fd");
      }
      if (h1 > 0.64) {
        r(3, 7, 5, 1, "#e8f1fc");
        r(10, 14, 4, 1, "#e8f1fc");
      }
      return;
    }

    // Редкие пробивающиеся пучки травы / мха в уголках камней (Stardew бульвар!)
    if (h0 > 0.74) {
      const sproutRoot = season === "autumn" ? "#6e4715" : "#2d5c1e";
      const sproutMid = season === "autumn" ? "#b88228" : "#4e8f34";
      const sproutHi = season === "autumn" ? "#e6b44c" : "#82c955";
      if (h1 > 0.5) {
        r(8, 6, 2, 2, sproutRoot);
        r(7, 5, 1, 2, sproutMid);
        r(9, 5, 1, 1, sproutHi);
      } else {
        r(4, 14, 2, 2, sproutRoot);
        r(4, 13, 1, 2, sproutMid);
        r(5, 13, 1, 1, sproutHi);
      }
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
      // Тёплая вариация досок по рядам
      if (row % 3 === 1 && rh > 2) {
        r(0, py + 1, pw, rh - 2, p.light);
      }
      // Нижний теневой паз доски
      r(0, py + rh - 1, pw, 1, p.dark);
      // Верхняя солнечная фаска доски
      if (rh > 2) r(0, py, pw, 1, row % 3 === 1 ? p.hi : p.light);
      // Торцевые стыки + кованые гвоздики + мягкие волокна и сучки дерева
      for (let px = -offset; px < pw; px += 28) {
        const jx = px + 28;
        if (jx > 0 && jx < pw) {
          r(jx, py, 1, rh, p.dark);
          if (jx + 1 < pw && rh > 2) r(jx + 1, py + 1, 1, rh - 2, p.hi);
          if (rh >= 4) {
            r(jx - 2, py + 1, 1, 1, p.nail);
            r(jx - 2, py + rh - 2, 1, 1, p.nail);
            r(jx + 2, py + 1, 1, 1, p.nail);
          }
        }
        const gx = Math.max(0, px + 5);
        if (gx < pw - 8 && rh >= 4) {
          const grainCol = (row + px) % 3 === 0 ? p.dark : p.hi;
          r(gx, py + 2, Math.min(9, pw - gx), 1, grainCol);
          if ((row * 5 + px) % 7 === 0 && gx + 12 < pw - 3) {
            // Уютный древесный сучок Stardew
            r(gx + 11, py + 2, 2, 2, p.dark);
            r(gx + 10, py + 2, 1, 1, p.hi);
          }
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
        const hv = hash(tx, ty, 91);
        const base = o.checker ? (alt ? c2 : c1) : (hv > 0.5 ? c1 : c2);
        r(tx, ty, tw, th, base);
        if (tw > 3 && th > 3) {
          // Тёплая фаска сверху и слева + мягкая тень снизу и справа
          r(tx, ty, tw - 1, 1, hi);
          r(tx, ty, 1, th - 1, hi);
          r(tx + 1, ty + th - 1, tw - 1, 1, "rgba(35, 26, 20, 0.12)");
          r(tx + tw - 1, ty + 1, 1, th - 1, "rgba(35, 26, 20, 0.10)");
          if (hv > 0.68 && tw >= 8 && th >= 8) {
            r(tx + 3, ty + 2, 3, 1, hi);
          }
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
        const cw = ex - sx;
        if (cw > 0 && eh > 0) {
          const v = hash(bx + x, by + y, 131);
          const col = v < 0.26 ? p.shade : v > 0.80 ? p.hi : p.base;
          r(sx, by, cw, eh, col);
          if (eh >= 2) {
            r(sx, by, Math.max(1, cw - 1), 1, p.hi);
            if (sx === bx && cw >= 2) r(sx, by, 1, eh - 1, p.hi);
          }
          if (eh >= 3 && col !== p.shade) {
            r(sx + 1, by + eh - 1, Math.max(1, cw - 1), 1, "rgba(40, 20, 14, 0.16)");
          }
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
    // Объёмный конёк крыши сверху (3/4 вид Stardew)
    r(1, 1, pw - 2, 2, p.ridge || p.dark);
    r(1, 1, pw - 2, 1, p.light);
    r(1, 3, pw - 2, 1, p.hi);
    // Чешуйчатые ряды гонта/черепицы со сдвигом и глубокой тенью перекрытия
    for (let row = 4; row < ph - 2; row += 4) {
      const off = ((row >> 2) & 1) * 3;
      r(1, row, pw - 2, 1, p.dark);
      for (let cx = 1 + off; cx < pw - 2; cx += 6) {
        const tw = Math.min(5, pw - 2 - cx);
        const th = Math.min(3, ph - 2 - (row + 1));
        if (tw > 0 && th > 0) {
          const tabCol = hash(cx, row, 149) > 0.55 ? p.light : p.mid;
          r(cx, row + 1, tw, th, tabCol);
          if (tw >= 2) r(cx, row + 1, Math.min(3, tw - 1), 1, p.hi);
          // Боковой шов-паз и фигурный уголок чешуйки
          if (cx + 5 < pw - 1) r(cx + 5, row + 1, 1, th, p.dark);
          if (th >= 2 && tw >= 4) r(cx + tw - 1, row + th, 1, 1, p.dark);
        }
      }
    }
    // Нижний карнизный свес
    r(0, ph - 2, pw, 1, p.dark);
    r(0, ph - 1, pw, 1, p.out);
    // Многослойная снежная шапка зимой
    if (winter) {
      r(2, 1, pw - 4, 3, "#dce8f7");
      r(2, 1, pw - 4, 2, "#eef5fc");
      r(4, 1, pw - 8, 1, "#ffffff");
      for (let sx = 3; sx < pw - 5; sx += 6) {
        const drop = 2 + ((sx * 3) % 3);
        r(sx, 4, 4, drop, "#bfd2ea");
        r(sx, 4, 4, Math.max(1, drop - 1), "#e4effc");
        r(sx + 1, 4, 2, 1, "#ffffff");
      }
      r(2, ph - 4, pw - 4, 2, "#c8daf0");
      r(2, ph - 4, pw - 4, 1, "#f2f8ff");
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
    castShadow,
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
