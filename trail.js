/* ==========================================================================
   trail.js — Сезонная 16-битная карта-тропинка 2026 в стиле Stardew Valley
   Тайлы 16×16 (PixelKit), запечённая лесная опушка сверху/снизу (H=900),
   12 глав-сундуков, 3 домика-интерьера и летние ориентиры (Парк, Ясная поляна).
   ========================================================================== */
(function () {
  "use strict";

  const INTRO = 520;
  const CH = 960;
  const W = INTRO + 12 * CH + 640; // 12680
  const H = 900;
  const HALF_TRAIL = 26;
  const TRANSITION_W = 240;

  const MONTH_SEASONS = [
    "winter", "winter",
    "spring", "spring", "spring",
    "summer", "summer", "summer",
    "autumn", "autumn", "autumn",
    "winter",
  ];

  const SEASON_BOUNDS = [
    { x: INTRO + 2 * CH, a: "winter", b: "spring" },
    { x: INTRO + 5 * CH, a: "spring", b: "summer" },
    { x: INTRO + 8 * CH, a: "summer", b: "autumn" },
    { x: INTRO + 11 * CH, a: "autumn", b: "winter" },
  ];

  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function yAtX(x) {
    return H * 0.52 + 120 * Math.sin(x / 430) + 60 * Math.sin(x / 170 + 1.3);
  }

  // Зона Бульвара 75-летия Победы и ЖК «Ясная поляна» (глава 6 — Июль)
  const BLVD_X0 = INTRO + 6 * CH + 30;
  const BLVD_X1 = INTRO + 7 * CH - 30;
  const PARK_RECT = (function () {
    const yc = Math.round(yAtX((BLVD_X0 + BLVD_X1) / 2));
    return {
      x0: BLVD_X0,
      x1: BLVD_X1,
      y0: Math.max(120, yc - 156),
      y1: Math.min(H - 116, yc + 156),
    };
  })();

  function inParkRect(wx, wy, pad) {
    const p = pad || 0;
    if (wx < BLVD_X0 - 24 - p || wx > BLVD_X1 + 24 + p) return false;
    return Math.abs(wy - yAtX(wx)) < 152 + p;
  }

  function smoothNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  function findTransitionBand(wx0, wx1) {
    const half = TRANSITION_W / 2;
    for (let i = 0; i < SEASON_BOUNDS.length; i++) {
      const sb = SEASON_BOUNDS[i];
      if (wx1 >= sb.x - half && wx0 <= sb.x + half) return sb;
    }
    return null;
  }

  function seasonAtPoint(wx, wy) {
    const half = TRANSITION_W / 2;
    for (let i = 0; i < SEASON_BOUNDS.length; i++) {
      const sb = SEASON_BOUNDS[i];
      if (wx >= sb.x - half && wx <= sb.x + half) {
        const ratio = (wx - (sb.x - half)) / TRANSITION_W;
        const n = 0.55 * smoothNoise(wx / 70, wy / 70)
          + 0.30 * smoothNoise(wx / 28 + 17, wy / 28)
          + 0.15 * hash2(wx >> 3, wy >> 3);
        return ratio + (n - 0.5) * 0.9 < 0.5 ? sb.a : sb.b;
      }
    }
    return seasonAt(wx);
  }

  function dyDxAtX(x) {
    return (120 / 430) * Math.cos(x / 430) + (60 / 170) * Math.cos(x / 170 + 1.3);
  }

  function monthAt(x) {
    return clamp(Math.floor((x - INTRO) / CH), 0, 11);
  }

  function seasonAt(x) {
    return MONTH_SEASONS[monthAt(x)];
  }

  /* -------------------- Полилиния тропинки и длина дуги -------------------- */
  const STEP_X = 8;
  const pts = [];
  let totalLen = 0;
  for (let x = 0; x <= W; x += STEP_X) {
    const y = yAtX(x);
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      totalLen += Math.hypot(x - prev.x, y - prev.y);
    }
    pts.push({ x, y, s: totalLen, angle: Math.atan(dyDxAtX(x)) });
  }

  function pointAt(s) {
    const clamped = clamp(s, 0, totalLen);
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= clamped) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(0.0001, b.s - a.s);
    const t = (clamped - a.s) / span;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  function sAtX(x) {
    const cx = clamp(x, 0, W);
    const idx = Math.floor(cx / STEP_X);
    if (idx >= pts.length - 1) return totalLen;
    const a = pts[idx];
    const b = pts[idx + 1];
    const t = (cx - a.x) / Math.max(0.0001, b.x - a.x);
    return a.s + (b.s - a.s) * t;
  }

  function nearestS(wx, wy) {
    const approxIdx = clamp(Math.round(wx / STEP_X), 0, pts.length - 1);
    const lo = Math.max(0, approxIdx - 48);
    const hi = Math.min(pts.length - 1, approxIdx + 48);
    let bestS = pts[approxIdx].s;
    let bestD = Infinity;
    for (let i = lo; i <= hi; i++) {
      const d = (pts[i].x - wx) ** 2 + (pts[i].y - wy) ** 2;
      if (d < bestD) {
        bestD = d;
        bestS = pts[i].s;
      }
    }
    return bestS;
  }

  /* -------------------- Ленивая выпечка чанков Stardew Valley -------------------- */
  const CHUNK_W = CH;
  const NUM_CHUNKS = Math.ceil(W / CHUNK_W);
  const chunkCache = new Array(NUM_CHUNKS).fill(null);

  function bakeChunk(ci) {
    const PK = window.PixelKit;
    const S = window.PixelSprites;
    const x0 = ci * CHUNK_W;
    const cw = Math.min(CHUNK_W, W - x0);
    const aw = Math.ceil(cw / 2);
    const ah = Math.ceil(H / 2); // 450 арт-пикселей
    const c = document.createElement("canvas");
    c.width = aw;
    c.height = ah;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const T = 16; // тайл 16×16 арт-пикселей
    const SUB = 4; // субблок 4×4 арт-px для плавных органичных переходов сезонов
    const tileBuf = document.createElement("canvas");
    tileBuf.width = T;
    tileBuf.height = T;
    const tbCtx = tileBuf.getContext("2d");
    tbCtx.imageSmoothingEnabled = false;

    // 1. Базовая земля тайлами 16×16 с органичными 4×4 субблоками на стыке сезонов
    for (let ty = 0; ty * T < ah; ty++) {
      for (let tx = 0; tx * T < aw; tx++) {
        const ax = tx * T;
        const ay = ty * T;
        const wx0 = x0 + ax * 2;
        const wx1 = x0 + (ax + T) * 2;
        const wxMid = x0 + (ax + T / 2) * 2;
        const wyMid = (ay + T / 2) * 2;
        const gtx = Math.floor((x0 / 2 + ax) / T);
        const sb = findTransitionBand(wx0, wx1);

        if (PK) {
          if (!sb) {
            const sName = seasonAt(wxMid);
            PK.grassTile(ctx, ax, ay, sName, 13, 1);
            // Органичные проталины снега в самом начале марта
            if (sName === "spring" && wxMid > INTRO + 2 * CH && wxMid < INTRO + 2 * CH + 360) {
              const fade = 1 - (wxMid - (INTRO + 2 * CH)) / 360;
              if (hash2(gtx, ty) < fade * 0.28) {
                ctx.fillStyle = "#dbe5f2";
                ctx.fillRect(ax + 3, ay + 4, 10, 8);
                ctx.fillStyle = "#eff5fc";
                ctx.fillRect(ax + 5, ay + 5, 6, 4);
              }
            }
          } else {
            // Стык сезонов: база sb.b + субблоки 4×4 из sb.a (без «шахматки»!)
            PK.grassTile(ctx, ax, ay, sb.b, 13, 1);
            tbCtx.save();
            tbCtx.clearRect(0, 0, T, T);
            tbCtx.translate(-ax, -ay);
            PK.grassTile(tbCtx, ax, ay, sb.a, 13, 1);
            tbCtx.restore();
            for (let sy = 0; sy < T; sy += SUB) {
              for (let sx = 0; sx < T; sx += SUB) {
                const swx = x0 + (ax + sx + SUB / 2) * 2;
                const swy = (ay + sy + SUB / 2) * 2;
                const sSub = seasonAtPoint(swx, swy);
                if (sSub === sb.a) {
                  ctx.drawImage(tileBuf, sx, sy, SUB, SUB, ax + sx, ay + sy, SUB, SUB);
                }
                // Мягкая светлая кромка снега на границе с травой
                if (sSub === "winter") {
                  if (seasonAtPoint(swx + SUB * 2, swy) !== "winter") {
                    ctx.fillStyle = "#eff5fc";
                    ctx.fillRect(ax + sx + SUB - 1, ay + sy, 1, SUB);
                  }
                  if (seasonAtPoint(swx, swy + SUB * 2) !== "winter") {
                    ctx.fillStyle = "#eff5fc";
                    ctx.fillRect(ax + sx, ay + sy + SUB - 1, SUB, 1);
                  }
                }
              }
            }
            if (sb.b === "spring" && wxMid > INTRO + 2 * CH && wxMid < INTRO + 2 * CH + 360 && seasonAtPoint(wxMid, wyMid) === "spring") {
              const fade = 1 - (wxMid - (INTRO + 2 * CH)) / 360;
              if (hash2(gtx, ty) < fade * 0.24) {
                ctx.fillStyle = "#dbe5f2";
                ctx.fillRect(ax + 3, ay + 4, 10, 8);
                ctx.fillStyle = "#eff5fc";
                ctx.fillRect(ax + 5, ay + 5, 6, 4);
              }
            }
          }
        } else {
          ctx.fillStyle = "#6ca644";
          ctx.fillRect(ax, ay, T, T);
        }
      }
    }

    // 2. Буфер плитки Бульвара 75-летия Победы (если чанк пересекает июльский бульвар — 0 швов т.к. aw=480 кратно 12!)
    const hasBlvd = x0 + cw > BLVD_X0 && x0 < BLVD_X1;
    let blvdBuf = null;
    if (hasBlvd && PK) {
      blvdBuf = document.createElement("canvas");
      blvdBuf.width = aw;
      blvdBuf.height = ah;
      const bCtx = blvdBuf.getContext("2d");
      bCtx.imageSmoothingEnabled = false;
      PK.tileFloor(bCtx, 0, 0, aw, ah, {
        tileSize: 12,
        c1: "#c5c3bd",
        c2: "#bcbbb4",
        grout: "#96938c",
        hi: "#dad8d2",
      }, 1);
    }

    // 3. Извилистая тропинка поверх тайлов (зимой булыжник, летом грунт, в июле — широкий плиточный бульвар!)
    const pathBuf = document.createElement("canvas");
    pathBuf.width = aw;
    pathBuf.height = ah;
    const pbCtx = pathBuf.getContext("2d");
    pbCtx.imageSmoothingEnabled = false;
    for (let ty = 0; ty * T < ah; ty++) {
      for (let tx = 0; tx * T < aw; tx++) {
        const ax = tx * T;
        const ay = ty * T;
        const wx0 = x0 + ax * 2;
        const wx1 = x0 + (ax + T) * 2;
        const wxMid = x0 + (ax + T / 2) * 2;
        const sb = findTransitionBand(wx0, wx1);
        if (PK) {
          if (!sb) {
            const sName = seasonAt(wxMid);
            if (sName === "winter") PK.stonePathTile(pbCtx, ax, ay, sName, 17, 1);
            else PK.dirtPathTile(pbCtx, ax, ay, sName, 17, 1);
          } else {
            if (sb.b === "winter") PK.stonePathTile(pbCtx, ax, ay, sb.b, 17, 1);
            else PK.dirtPathTile(pbCtx, ax, ay, sb.b, 17, 1);
            tbCtx.save();
            tbCtx.clearRect(0, 0, T, T);
            tbCtx.translate(-ax, -ay);
            if (sb.a === "winter") PK.stonePathTile(tbCtx, ax, ay, sb.a, 17, 1);
            else PK.dirtPathTile(tbCtx, ax, ay, sb.a, 17, 1);
            tbCtx.restore();
            for (let sy = 0; sy < T; sy += SUB) {
              for (let sx = 0; sx < T; sx += SUB) {
                const swx = x0 + (ax + sx + SUB / 2) * 2;
                const swy = (ay + sy + SUB / 2) * 2;
                if (seasonAtPoint(swx, swy) === sb.a) {
                  pbCtx.drawImage(tileBuf, sx, sy, SUB, SUB, ax + sx, ay + sy, SUB, SUB);
                }
              }
            }
          }
        }
      }
    }

    // Переносим полосу тропы / широкого бульвара на чанк!
    const halfArt = HALF_TRAIL / 2; // 13 арт-px
    for (let ax = 0; ax < aw; ax++) {
      const wx = x0 + ax * 2;
      const yc = yAtX(wx) / 2;
      const sl = dyDxAtX(wx);
      const norm = Math.sqrt(1 + sl * sl);
      const inBlvd = blvdBuf && wx >= BLVD_X0 && wx <= BLVD_X1;

      if (inBlvd) {
        // Плавное расширение аллеи на концах бульвара до 2.25× ширины тропы (~29 арт-px половины!)
        const edgeDist = Math.min(wx - BLVD_X0, BLVD_X1 - wx);
        const widen = edgeDist < 36 ? 1 + (edgeDist / 36) * 1.25 : 2.25;
        const spanY = Math.ceil(halfArt * widen * norm);
        const yTop = Math.max(0, Math.floor(yc - spanY));
        const yBot = Math.min(ah - 1, Math.ceil(yc + spanY));
        const hStrip = yBot - yTop + 1;
        if (hStrip <= 0) continue;

        ctx.drawImage(blvdBuf, ax, yTop, 1, hStrip, ax, yTop, 1, hStrip);

        // Терракотовые полосы-дорожки по краям променада (park_1..4.png!) + каменный бордюр
        const bandH = 5;
        const gx = (x0 >> 1) + ax;
        const isSeam = gx % 8 === 0;
        ctx.fillStyle = isSeam ? "#8c6350" : "#b8937e";
        ctx.fillRect(ax, yTop + 1, 1, bandH);
        ctx.fillRect(ax, yBot - bandH, 1, bandH);
        ctx.fillStyle = "#d4ab94";
        ctx.fillRect(ax, yTop + 2, 1, 1);
        ctx.fillRect(ax, yBot - bandH + 1, 1, 1);
        // Чёткий бордюрный камень
        ctx.fillStyle = "#5c5954";
        ctx.fillRect(ax, yTop, 1, 1);
        ctx.fillRect(ax, yBot, 1, 1);
        ctx.fillStyle = "#dbd8d0";
        if (yTop > 0) ctx.fillRect(ax, yTop - 1, 1, 1);
        if (yBot + 1 < ah) ctx.fillRect(ax, yBot + 1, 1, 1);
        continue;
      }

      const spanY = Math.ceil(halfArt * norm);
      const yTop = Math.max(0, Math.floor(yc - spanY));
      const yBot = Math.min(ah - 1, Math.ceil(yc + spanY));
      const hStrip = yBot - yTop + 1;
      if (hStrip <= 0) continue;

      ctx.drawImage(pathBuf, ax, yTop, 1, hStrip, ax, yTop, 1, hStrip);

      const sName = seasonAtPoint(wx, yc * 2);
      const sp = PK ? PK.PAL.seasons[sName] : null;
      if (sp) {
        // Тёмный край тропы + тень снизу
        ctx.fillStyle = sp.pathEdge;
        ctx.fillRect(ax, yTop, 1, 1);
        ctx.fillRect(ax, yBot, 1, 1);
        // Нависающие пучки травы / снега по верхнему и нижнему краю (эффект Stardew!)
        const gx = (x0 >> 1) + ax;
        const nTop = hash2(gx, 777);
        const nBot = hash2(gx, 888);
        if (nTop < 0.34) {
          ctx.fillStyle = nTop < 0.16 ? sp.shade : sp.base;
          ctx.fillRect(ax, yTop, 1, nTop < 0.12 ? 3 : 2);
        }
        if (nBot < 0.34) {
          ctx.fillStyle = nBot < 0.16 ? sp.deep : sp.shade;
          ctx.fillRect(ax, yBot - (nBot < 0.12 ? 2 : 1), 1, nBot < 0.12 ? 3 : 2);
        }
      }
    }

    // 4. Запечённая плотная лесная опушка вдоль ВЕРХНЕГО и НИЖНЕГО краёв (против пустоты, 0 нагрузки в FPS!)
    if (S) {
      const rng = mulberry32(ci * 1337 + 42);
      const borderTrees = [];

      // Верхняя лесная рамка: 2 перекрывающихся ряда (верхний слегка уходит за край!)
      for (let bx = 6; bx < aw + 12; bx += 22) {
        const wx = x0 + bx * 2;
        const jx = bx + Math.round((rng() - 0.5) * 10);
        const ty = 26 + Math.round(rng() * 14);
        const sName = seasonAtPoint(wx, ty * 2);
        borderTrees.push({ x: jx, y: ty, season: sName, pick: rng() });
      }
      for (let bx = 14; bx < aw + 10; bx += 26) {
        const wx = x0 + bx * 2;
        const jx = bx + Math.round((rng() - 0.5) * 12);
        const ty = 46 + Math.round(rng() * 16);
        const sName = seasonAtPoint(wx, ty * 2);
        // Не залезаем на тропу, если она высоко
        if (Math.abs(ty * 2 - yAtX(wx)) > 110) {
          borderTrees.push({ x: jx, y: ty, season: sName, pick: rng() });
        }
      }

      // Нижняя лесная рамка: 2 перекрывающихся ряда
      for (let bx = 8; bx < aw + 12; bx += 24) {
        const wx = x0 + bx * 2;
        const jx = bx + Math.round((rng() - 0.5) * 12);
        const by = ah - 22 + Math.round(rng() * 14);
        const sName = seasonAtPoint(wx, by * 2);
        if (Math.abs(by * 2 - yAtX(wx)) > 110) {
          borderTrees.push({ x: jx, y: by, season: sName, pick: rng() });
        }
      }
      for (let bx = 18; bx < aw + 12; bx += 22) {
        const wx = x0 + bx * 2;
        const jx = bx + Math.round((rng() - 0.5) * 10);
        const by = ah + 4 + Math.round(rng() * 12);
        const sName = seasonAtPoint(wx, by * 2);
        borderTrees.push({ x: jx, y: by, season: sName, pick: rng() });
      }

      borderTrees.sort((a, b) => a.y - b.y);
      borderTrees.forEach((tr) => {
        // На чанке 1 арт-px = 1 px, масштаб 1.5 → 3x в мировых единицах!
        if (tr.pick < 0.42) S.drawPineTree(ctx, tr.x, tr.y, 1.5, tr.season);
        else if (tr.pick < 0.72) S.drawRoundTree(ctx, tr.x, tr.y, 1.5, tr.season);
        else if (tr.pick < 0.90) S.drawBirchTree(ctx, tr.x, tr.y, 1.5, 0, tr.season);
        else S.drawBush(ctx, tr.x, tr.y, 1.3, tr.season);
      });
    }

    return c;
  }

  function getChunk(ci) {
    if (ci < 0 || ci >= NUM_CHUNKS) return null;
    if (!chunkCache[ci]) chunkCache[ci] = bakeChunk(ci);
    return chunkCache[ci];
  }

  /* -------------------- Споты, таблички-фото, ориентиры и декор -------------------- */
  const thumbImages = new Map();
  let spots = [];
  let decorItems = [];
  let storyPoints = { flowers: [], octLamps: [], juneBench: null, julyBench: null, bonya: null, sepHome: null };
  let initialized = false;

  function getThumbImage(src) {
    if (!src) return null;
    if (thumbImages.has(src)) return thumbImages.get(src);
    const img = new Image();
    img.src = src;
    thumbImages.set(src, img);
    return img;
  }

  function getMemThumbPath(mem) {
    if (!mem) return "";
    if (mem.thumb) return mem.thumb;
    if (mem.src && /^media\/(photos|videos)\//i.test(mem.src)) {
      const base = mem.src.split("/").pop().replace(/\.[^.]+$/, "");
      return `media/thumbs/${base}.jpg`;
    }
    return mem.src || "";
  }

  function buildSpotsAndDecor(data) {
    spots = [];
    decorItems = [];
    const months = (data && data.months) || [];

    // 1. 12 сундуков-глав (всегда в безопасной зоне 160..H-125, чтобы опушка не перекрывала)
    for (let i = 0; i < 12; i++) {
      const m = months[i] || { name: `МЕСЯЦ ${i + 1}`, memories: [] };
      const cx = INTRO + i * CH + CH * (i === 6 ? 0.76 : 0.55);
      const trailY = yAtX(cx);
      const offsetY = i === 6 ? 104 : (i % 2 === 0 ? -116 : 96);
      const chestY = clamp(Math.round(trailY + offsetY), 160, H - 125);
      spots.push({
        id: `chest-${i}`,
        kind: "chest",
        monthIdx: i,
        label: m.name,
        place: m.subtitle || m.place || "",
        x: Math.round(cx),
        y: chestY,
        doorX: Math.round(cx),
        doorY: Math.round(trailY),
        s: sAtX(cx),
        actionText: "ОТКРЫТЬ",
        radius: 54,
      });
    }

    // 2. Четыре домика-интерьера (Гимназия, Красное&Белое на бульваре, Астрон, Дом Даши)
    const buildings = [
      {
        id: "b-school",
        chapter: 1,
        frac: 0.18,
        landmark: "school",
        monthIdx: 0,
        label: "НАША ШКОЛА 😤",
        place: "Медведевская гимназия",
        actionText: "ВОЙТИ",
      },
      {
        id: "b-kb",
        chapter: 6,
        frac: 0.30,
        landmark: "kb_shop",
        monthIdx: 6,
        label: "КРАСНОЕ&БЕЛОЕ",
        place: "Ясная поляна • газява и хрумки",
        actionText: "ЗАЙТИ",
      },
      {
        id: "b-gym",
        chapter: 7,
        frac: 0.20,
        landmark: "gym",
        monthIdx: 7,
        label: "НАШ ЗАЛ 💪",
        place: "Фитнес-клуб «Астрон»",
        actionText: "ВОЙТИ",
      },
      {
        id: "b-dasha",
        chapter: 10,
        frac: 0.20,
        landmark: "dasha_house",
        monthIdx: 10,
        label: "ДОМ ДАШИ ❤️",
        place: "ул. Мира, 18 • подъезд №2",
        actionText: "ВО ДВОР",
      },
    ];

    buildings.forEach((b) => {
      const bx = Math.round(INTRO + b.chapter * CH + CH * b.frac);
      const trailY = yAtX(bx);
      let by = Math.round(trailY - (b.landmark === "kb_shop" ? 132 : 120));
      if (by < 252) by = Math.round(trailY + 170);
      by = clamp(by, 256, H - 115);
      spots.push({
        id: b.id,
        kind: "building",
        landmark: b.landmark,
        monthIdx: b.monthIdx,
        label: b.label,
        place: b.place,
        x: bx,
        y: by,
        doorX: bx,
        doorY: Math.round(trailY),
        s: sAtX(bx),
        actionText: b.actionText,
        radius: 68,
      });

      if (b.landmark === "gym") {
        const stopX = bx + 188;
        const stopY = clamp(Math.round(yAtX(stopX) - 64), 180, H - 130);
        decorItems.push({ kind: "bus_stop", x: stopX, y: stopY, s: 2 });
        decorItems.push({ kind: "bus30", x: stopX - 18, y: stopY + 14, s: 2.2 });
      }
    });

    // 3. ЛЕТНИЕ ОРИЕНТИРЫ И СЮЖЕТНЫЕ ТОЧКИ (Март цветы, Май Боня, Июнь пруд, Июль Бульвар + Ясная поляна, Сентябрь дом, Октябрь фонари)
    storyPoints = { flowers: [], octLamps: [], juneBench: null, julyBench: null, bonya: null, sepHome: null };

    // 3a. Март (ch=2): 3 цветочка прямо на тропинке для сбора букета Даше
    [0.14, 0.30, 0.44].forEach((f, idx) => {
      const fx = Math.round(INTRO + 2 * CH + CH * f);
      const fy = Math.round(yAtX(fx) - 4);
      storyPoints.flowers.push({ id: `fl-${idx + 1}`, x: fx, y: fy, colorIdx: idx });
    });

    // 3b. Май (ch=4): малышка Боня в фиолетовой шапочке рядом с тропой!
    const bonyaX = Math.round(INTRO + 4 * CH + CH * 0.34);
    const bonyaTY = Math.round(yAtX(bonyaX));
    const bonyaY = clamp(bonyaTY - 54, 175, H - 140);
    storyPoints.bonya = { x: bonyaX, y: bonyaY, doorX: bonyaX, doorY: bonyaTY };
    spots.push({
      id: "story-bonya",
      kind: "story",
      storyId: "bonya",
      monthIdx: 4,
      label: "МАЛЫШКА БОНЯ 🐶",
      place: "Вязаная фиолетовая шапочка 💜",
      x: bonyaX,
      y: bonyaY,
      doorX: bonyaX,
      doorY: bonyaTY,
      s: sAtX(bonyaX),
      actionText: "ПОГЛАДИТЬ",
      radius: 62,
    });

    // 3c. Июнь (ch=5): луговой пруд с берёзами и лавочкой для 2-летия!
    const junePondX = INTRO + 5 * CH + 230;
    const junePondY = clamp(Math.round(yAtX(junePondX) - 132), 185, H - 150);
    const juneBenchX = junePondX + 12;
    const juneBenchY = junePondY + 62;
    decorItems.push({ kind: "pond", x: junePondX, y: junePondY, s: 2.4, season: "summer" });
    decorItems.push({ kind: "birch", x: junePondX - 105, y: junePondY + 14, s: 3, season: "summer" });
    decorItems.push({ kind: "birch", x: junePondX + 108, y: junePondY + 10, s: 3, season: "summer" });
    decorItems.push({ kind: "bench", x: juneBenchX, y: juneBenchY, s: 2, withHeart: true });
    decorItems.push({ kind: "flower_bed", x: junePondX - 52, y: junePondY + 62, s: 2, season: "summer" });
    storyPoints.juneBench = { x: juneBenchX, y: juneBenchY };
    spots.push({
      id: "story-pond",
      kind: "story",
      storyId: "pond",
      monthIdx: 5,
      label: "НАШ ПРУД ❤️",
      place: "25 июня • 2 года вместе",
      x: juneBenchX,
      y: juneBenchY,
      doorX: juneBenchX,
      doorY: Math.round(yAtX(juneBenchX)),
      s: sAtX(juneBenchX),
      actionText: "ПРИСЕСТЬ",
      radius: 64,
    });

    // 3d. Июль (ch=6): НАСТОЯЩИЙ БУЛЬВАР 75-ЛЕТИЯ ПОБЕДЫ И ЖК «ЯСНАЯ ПОЛЯНА» (по park_1..4 + polyana_1..4!)
    const parkBaseX = INTRO + 6 * CH;
    const reservedZones = [
      { x: junePondX, y: junePondY, r: 140 },
      { x: bonyaX, y: bonyaY, r: 85 },
    ];

    // 3 многоэтажные башни «Ясной поляны» вдоль верхнего фона бульвара (y ≈ 215..245)
    const towers = [
      { dx: 120, variant: 1 },
      { dx: 510, variant: 0 }, // главная башня с офисом и розовой лавочкой-сердечками!
      { dx: 790, variant: 2 },
    ];
    towers.forEach((tw) => {
      const tx = parkBaseX + tw.dx;
      const ty = clamp(Math.round(Math.min(248, yAtX(tx) - 148)), 212, 268);
      decorItems.push({ kind: "yasnaya_tower", x: tx, y: ty, s: 2.3, variant: tw.variant });
      reservedZones.push({ x: tx, y: ty, r: 120 });
    });

    // Сухие пешеходные фонтаны в центре бульвара
    const fountX = parkBaseX + 490;
    const fountY = clamp(Math.round(yAtX(fountX) + 114), 220, H - 135);
    decorItems.push({ kind: "park_fountain", x: fountX, y: fountY, s: 2.1 });
    reservedZones.push({ x: fountX, y: fountY, r: 110 });

    // 2 деревянные перголы с качелями на газонах у бульвара
    const perg1X = parkBaseX + 150;
    const perg1Y = clamp(Math.round(yAtX(perg1X) + 118), 220, H - 140);
    decorItems.push({ kind: "pergola", x: perg1X, y: perg1Y, s: 2.1 });
    reservedZones.push({ x: perg1X, y: perg1Y, r: 95 });

    const perg2X = parkBaseX + 830;
    const perg2Y = clamp(Math.round(yAtX(perg2X) + 112), 220, H - 140);
    decorItems.push({ kind: "pergola", x: perg2X, y: perg2Y, s: 2.1 });
    reservedZones.push({ x: perg2X, y: perg2Y, r: 95 });

    // Оранжевые деревянные лавочки вдоль обоих краёв бульвара каждые ~110 ед.
    let bSide = 1;
    for (let bx = BLVD_X0 + 50; bx <= BLVD_X1 - 50; bx += 110) {
      const bty = yAtX(bx);
      const by = clamp(Math.round(bty + bSide * 78), 180, H - 130);
      bSide *= -1;
      const hitSpot = spots.some((sp) => Math.hypot(sp.x - bx, sp.y - by) < 92);
      const hitFount = Math.hypot(fountX - bx, fountY - by) < 92;
      if (!hitSpot && !hitFount) {
        decorItems.push({ kind: "boulevard_bench", x: Math.round(bx), y: by, s: 2 });
      }
    }

    // Современные тёмные Г-образные фонари вдоль променада каждые ~150 ед.
    let lSide = -1;
    for (let lx = BLVD_X0 + 60; lx <= BLVD_X1 - 40; lx += 150) {
      const ly = clamp(Math.round(yAtX(lx) + lSide * 86), 175, H - 125);
      lSide *= -1;
      const hitSpot = spots.some((sp) => Math.hypot(sp.x - lx, sp.y - ly) < 76);
      if (!hitSpot) {
        decorItems.push({ kind: "l_lamp", x: Math.round(lx), y: ly, s: 2.2 });
      }
    }

    // Молодые деревца и клумбы на газонах вдоль бульвара
    [parkBaseX + 100, parkBaseX + 380, parkBaseX + 640, parkBaseX + 860].forEach((gx, gi) => {
      const gy = clamp(Math.round(yAtX(gx) + (gi % 2 === 0 ? 148 : -148)), 175, H - 125);
      if (!spots.some((sp) => Math.hypot(sp.x - gx, sp.y - gy) < 110)) {
        decorItems.push({ kind: "flower_bed", x: gx, y: gy, s: 2, season: "summer" });
      }
    });

    // Наша сюжетная лавочка бульвара (~85 ед. до июльского сундука) для квеста «Газява и хрумки»!
    const julyChest = spots[6];
    const jBenchX = Math.round(julyChest.x - 88);
    const jBenchTY = Math.round(yAtX(jBenchX));
    const jBenchY = clamp(jBenchTY - 76, 200, H - 135);
    decorItems.push({ kind: "boulevard_bench", x: jBenchX, y: jBenchY, s: 2.2 });
    storyPoints.julyBench = { x: jBenchX, y: jBenchY };
    spots.push({
      id: "story-july-bench",
      kind: "story",
      storyId: "july_bench",
      monthIdx: 6,
      label: "НАША ЛАВОЧКА 🥤",
      place: "Газява и хрумки на закате",
      x: jBenchX,
      y: jBenchY,
      doorX: jBenchX,
      doorY: jBenchTY,
      s: sAtX(jBenchX),
      actionText: "ПОЕСТЬ 🥤",
      radius: 66,
    });

    // 3e. Сентябрь (ch=8): уютный осенний дом Даши (тёплые светящиеся окна — сценка «ночёвка у Даши»)
    const sepX = Math.round(INTRO + 8 * CH + CH * 0.34);
    const sepTY = Math.round(yAtX(sepX));
    const sepY = clamp(sepTY - 118, 225, H - 140);
    decorItems.push({ kind: "house", x: sepX, y: sepY, s: 3.1, roof: "red", winter: false, warmLit: true });
    reservedZones.push({ x: sepX, y: sepY, r: 120 });
    storyPoints.sepHome = { x: sepX, y: sepY };
    spots.push({
      id: "story-sep-home",
      kind: "story",
      storyId: "sep_home",
      monthIdx: 8,
      label: "ВЕЧЕР У ДАШИ 🌙",
      place: "Уютный осенний вечер дома",
      x: sepX,
      y: sepY,
      doorX: sepX,
      doorY: sepTY,
      s: sAtX(sepX),
      actionText: "ЗАЙТИ",
      radius: 64,
    });

    // 3f. Октябрь (ch=9): 4 сюжетных фонаря вдоль тропы (загораются, когда пара проходит мимо!)
    [0.14, 0.30, 0.44, 0.68].forEach((f, idx) => {
      const lx = Math.round(INTRO + 9 * CH + CH * f);
      const ly = clamp(Math.round(yAtX(lx) + (idx % 2 === 0 ? -52 : 76)), 165, H - 120);
      decorItems.push({ kind: "lamp", x: lx, y: ly, s: 2.2, octLampIdx: idx });
      storyPoints.octLamps.push({ idx, x: lx, y: ly });
    });

    // 4. Таблички-полароиды вдоль тропы (до 2 на месяц; не перекрывают ориентиры и парк!)
    const signOverlaps = (cx, cy) => (
      reservedZones.some((rz) => Math.hypot(cx - rz.x, cy - rz.y) < rz.r + 30)
      || inParkRect(cx, cy, 24)
      || spots.some((sp) => (sp.kind === "building" && Math.abs(cx - sp.x) < 185 && Math.abs(cy - sp.y) < 175)
        || (sp.kind === "chest" && Math.hypot(cx - sp.x, cy - sp.y) < 76))
      || decorItems.some((d) => (d.kind === "bus_stop" || d.kind === "bus30") && Math.hypot(cx - d.x, cy - d.y) < 92)
    );
    const buildingChapters = new Set(buildings.map((b) => b.chapter));
    for (let i = 0; i < 12; i++) {
      const m = months[i];
      if (!m || !Array.isArray(m.memories) || !m.memories.length) continue;
      const picks = m.memories.slice(0, 2);
      const fracs = buildingChapters.has(i) ? [0.36, 0.80] : (i === 6 ? [0.16, 0.82] : [0.25, 0.80]);
      picks.forEach((mem, pi) => {
        let px = Math.round(INTRO + i * CH + CH * fracs[pi]);
        let trailY = yAtX(px);
        const side = (i % 2 === 0 ? 1 : -1) * (pi === 0 ? 1 : -1);
        let py = clamp(Math.round(trailY + side * 82), 160, H - 125);

        if (signOverlaps(px, py)) {
          const flippedY = clamp(Math.round(trailY - side * 82), 160, H - 125);
          if (!signOverlaps(px, flippedY)) {
            py = flippedY;
          } else {
            const shifts = [140, -140, 220, -220];
            for (let si = 0; si < shifts.length; si++) {
              const candX = clamp(px + shifts[si], INTRO + 40, W - 260);
              const candTY = yAtX(candX);
              const cY1 = clamp(Math.round(candTY + side * 82), 160, H - 125);
              const cY2 = clamp(Math.round(candTY - side * 82), 160, H - 125);
              if (!signOverlaps(candX, cY1)) {
                px = candX; trailY = candTY; py = cY1; break;
              }
              if (!signOverlaps(candX, cY2)) {
                px = candX; trailY = candTY; py = cY2; break;
              }
            }
          }
        }

        const thumbSrc = getMemThumbPath(mem);
        getThumbImage(thumbSrc);
        spots.push({
          id: `sign-${mem.id}`,
          kind: "memory",
          monthIdx: i,
          mem,
          thumbSrc,
          label: `${mem.day} ${m.name.toLowerCase()}`,
          place: mem.badge || "Воспоминание 📸",
          x: px,
          y: py,
          doorX: px,
          doorY: Math.round(trailY),
          s: sAtX(px),
          actionText: "СМОТРЕТЬ",
          radius: 44,
        });
      });
    }

    // 5. Финальные ворота-сердце в конце декабря
    const finX = INTRO + 12 * CH + 260;
    const finTrailY = yAtX(finX);
    spots.push({
      id: "finale-gate",
      kind: "finale",
      monthIdx: 11,
      label: "ФИНАЛ 2026 ❤️",
      place: "Сердце из всех наших фото и письмо",
      x: finX,
      y: clamp(Math.round(finTrailY - 36), 190, H - 125),
      doorX: finX,
      doorY: Math.round(finTrailY),
      s: sAtX(finX),
      actionText: "ФИНАЛ ❤",
      radius: 64,
    });

    // 6. Стартовая уютная зимняя сцена (интро)
    const introTrailY = yAtX(220);
    decorItems.push({ kind: "house", x: 150, y: clamp(Math.round(introTrailY - 124), 195, H - 150), s: 3, roof: "red", winter: true });
    decorItems.push({ kind: "house", x: 350, y: clamp(Math.round(introTrailY + 165), 210, H - 120), s: 3, roof: "blue", winter: true });
    decorItems.push({ kind: "fence", x: 96, y: clamp(Math.round(introTrailY - 108), 195, H - 150), s: 2, len: 32, opts: { winter: true } });
    decorItems.push({ kind: "year_sign", x: 268, y: Math.round(introTrailY - 46), s: 2, text: String((data && data.meta && data.meta.year) || 2026) });
    decorItems.push({ kind: "snowman", x: 468, y: Math.round(yAtX(468) + 78), s: 2.2 });
    decorItems.push({ kind: "snow_mound", x: 264, y: Math.round(introTrailY - 105), s: 2 });
    decorItems.push({ kind: "snow_mound", x: 425, y: Math.round(yAtX(425) + 52), s: 2 });
    decorItems.push({ kind: "pine", x: 362, y: Math.round(introTrailY + 72), s: 3, season: "winter" });
    decorItems.push({ kind: "pine", x: 446, y: Math.round(yAtX(446) - 96), s: 3, season: "winter" });
    decorItems.push({ kind: "round_tree", x: 336, y: Math.round(introTrailY - 135), s: 3, season: "winter" });

    // 7. Фонари вдоль всей тропы каждые ~300 ед. (кроме главы 9, где стоят 4 сюжетных фонаря, и бульвара)
    let lampSide = 1;
    for (let lx = 260; lx < W - 180; lx += 300) {
      if (monthAt(lx) === 9) continue;
      const ly = Math.round(yAtX(lx) + (lampSide > 0 ? 74 : -46));
      lampSide *= -1;
      const tooClose = spots.some((sp) => Math.hypot(sp.x - lx, sp.y - ly) < 76)
        || reservedZones.some((rz) => Math.hypot(rz.x - lx, rz.y - ly) < rz.r * 0.7)
        || inParkRect(lx, ly, 24);
      if (!tooClose && ly > 130 && ly < H - 90) {
        decorItems.push({ kind: "lamp", x: Math.round(lx), y: ly, s: 2 });
      }
    }

    // 8. Скамейка с шариком-сердечком рядом с каждым сундуком
    for (let i = 0; i < 12; i++) {
      const chest = spots[i];
      const bx = chest.x + 150;
      const side = i % 2 === 0 ? -74 : 74;
      const by = clamp(Math.round(yAtX(bx) + side), 160, H - 125);
      const blocked = spots.some((sp) => Math.hypot(sp.x - bx, sp.y - by) < 88)
        || reservedZones.some((rz) => Math.hypot(rz.x - bx, rz.y - by) < rz.r)
        || inParkRect(bx, by, 24);
      if (!blocked) {
        decorItems.push({ kind: "bench", x: Math.round(bx), y: by, s: 2, withHeart: true });
      }
    }

    // 9. Насыщенный процедурный сезонный декор Stardew Valley (44 объекта на главу по всей высоте 125..H-95)
    for (let ch = 0; ch < 12; ch++) {
      const rng = mulberry32(ch * 977 + 13);
      const xStart = INTRO + ch * CH;
      const season = MONTH_SEASONS[ch];
      const placed = [];
      let attempts = 0;
      const targetCount = 44;

      while (placed.length < targetCount && attempts < 300) {
        attempts++;
        const dx = Math.round(xStart + 24 + rng() * (CH - 48));
        const dy = Math.round(126 + rng() * (H - 224));
        const trailY = yAtX(dx);
        if (Math.abs(dy - trailY) < 76) continue;
        if (inParkRect(dx, dy, 24)) continue;

        let ok = true;
        for (let k = 0; k < spots.length; k++) {
          const sp = spots[k];
          const minR = sp.kind === "building" ? 165 : 108;
          if (Math.hypot(sp.x - dx, sp.y - dy) < minR) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < reservedZones.length; k++) {
          if (Math.hypot(reservedZones[k].x - dx, reservedZones[k].y - dy) < reservedZones[k].r) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < placed.length; k++) {
          if (Math.hypot(placed[k].x - dx, placed[k].y - dy) < 42) { ok = false; break; }
        }
        if (!ok) continue;

        const r = rng();
        let item;
        if (season === "winter") {
          if (r < 0.30) item = { kind: "pine", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.46) item = { kind: "birch", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.56) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.70) item = { kind: "snow_mound", x: dx, y: dy, s: 2 };
          else if (r < 0.78) item = { kind: "rock", x: dx, y: dy, s: 2, winter: true };
          else if (r < 0.84) item = { kind: "stump", x: dx, y: dy, s: 2, winter: true };
          else if (r < 0.90) item = { kind: "snowman", x: dx, y: dy, s: 2 };
          else if (r < 0.95) item = { kind: "bench", x: dx, y: dy, s: 2, withHeart: false };
          else item = { kind: "house", x: dx, y: dy, s: 3, roof: r < 0.975 ? "red" : "blue", winter: true };
        } else if (season === "spring") {
          if (r < 0.24) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.38) item = { kind: "birch", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.48) item = { kind: "pine", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.62) item = { kind: "bush", x: dx, y: dy, s: 2, season: "spring" };
          else if (r < 0.76) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "spring" };
          else if (r < 0.83) item = { kind: "flower_bed", x: dx, y: dy, s: 2, season: "spring" };
          else if (r < 0.89) item = { kind: "stump", x: dx, y: dy, s: 2, winter: false };
          else if (r < 0.94) item = { kind: "mailbox", x: dx, y: dy, s: 2, color: "#3f5fa8" };
          else item = { kind: "house", x: dx, y: dy, s: 3, roof: r < 0.97 ? "orange" : "blue", winter: false };
        } else if (season === "summer") {
          if (r < 0.24) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.38) item = { kind: "birch", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.48) item = { kind: "pine", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.62) item = { kind: "bush", x: dx, y: dy, s: 2, season: "summer" };
          else if (r < 0.76) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "summer" };
          else if (r < 0.83) item = { kind: "flower_bed", x: dx, y: dy, s: 2, season: "summer" };
          else if (r < 0.89) item = { kind: "log", x: dx, y: dy, s: 2, winter: false };
          else if (r < 0.95) item = { kind: "rock", x: dx, y: dy, s: 2, winter: false };
          else item = { kind: "house", x: dx, y: dy, s: 3, roof: r < 0.975 ? "orange" : "green", winter: false };
        } else {
          if (r < 0.24) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.40) item = { kind: "birch", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.50) item = { kind: "pine", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.64) item = { kind: "bush", x: dx, y: dy, s: 2, season: "autumn" };
          else if (r < 0.78) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "autumn" };
          else if (r < 0.85) item = { kind: "stump", x: dx, y: dy, s: 2, winter: false };
          else if (r < 0.91) item = { kind: "log", x: dx, y: dy, s: 2, winter: false };
          else if (r < 0.95) item = { kind: "bench", x: dx, y: dy, s: 2, withHeart: false };
          else item = { kind: "house", x: dx, y: dy, s: 3, roof: "red", winter: false };
        }

        if (item.kind === "house" && dy < 200) continue;

        placed.push(item);
        decorItems.push(item);
      }
    }

    // Окружение финальных ворот
    const outRng = mulberry32(99991);
    for (let k = 0; k < 16; k++) {
      const dx = Math.round(INTRO + 12 * CH + 60 + outRng() * 520);
      const dy = Math.round(135 + outRng() * (H - 240));
      if (Math.abs(dy - yAtX(dx)) < 85 || Math.hypot(dx - finX, dy - finTrailY) < 130) continue;
      decorItems.push({ kind: k % 3 === 0 ? "snow_mound" : "pine", x: dx, y: dy, s: k % 3 === 0 ? 2 : 3, season: "winter" });
    }

    initialized = true;
  }

  /* -------------------- Погодные частицы -------------------- */
  const WEATHER = Array.from({ length: 68 }, (_, i) => ({
    x: ((i * 173.3) % 1000) / 1000,
    y: ((i * 97.7) % 1000) / 1000,
    speed: 0.045 + (i % 7) * 0.012,
    drift: (i % 2 === 0 ? 1 : -1) * (0.012 + (i % 5) * 0.005),
    phase: i * 1.1,
    size: i % 4 === 0 ? 3 : 2,
  }));

  /* -------------------- Отрисовка 16-битного мира -------------------- */
  function drawDecorItem(pctx, it, t, story) {
    const S = window.PixelSprites;
    if (!S) return;
    switch (it.kind) {
      case "pine": S.drawPineTree(pctx, it.x, it.y, it.s, it.season); break;
      case "birch": S.drawBirchTree(pctx, it.x, it.y, it.s, t, it.season || "winter"); break;
      case "round_tree": S.drawRoundTree(pctx, it.x, it.y, it.s, it.season); break;
      case "bush": S.drawBush(pctx, it.x, it.y, it.s, it.season); break;
      case "rock": S.drawRock(pctx, it.x, it.y, it.s, it.winter); break;
      case "snow_mound": S.drawSnowMound(pctx, it.x, it.y, it.s); break;
      case "flowers": S.drawFlowers(pctx, it.x, it.y, it.s, it.season); break;
      case "flower_bed": S.drawFlowerBed(pctx, it.x, it.y, it.s, it.season); break;
      case "stump": S.drawStump(pctx, it.x, it.y, it.s, it.winter); break;
      case "log": S.drawLog(pctx, it.x, it.y, it.s, it.winter); break;
      case "fence": S.drawFence(pctx, it.x, it.y, it.s, it.len, it.opts); break;
      case "pond": S.drawPond(pctx, it.x, it.y, it.s, it.season, t); break;
      case "park_fountain": S.drawParkFountain(pctx, it.x, it.y, it.s, t); break;
      case "pergola": S.drawPergola(pctx, it.x, it.y, it.s, t); break;
      case "yasnaya_tower": S.drawYasnayaTower(pctx, it.x, it.y, it.s, it.variant || 0); break;
      case "boulevard_bench": S.drawBoulevardBench(pctx, it.x, it.y, it.s); break;
      case "l_lamp": S.drawLLamp(pctx, it.x, it.y, it.s, true); break;
      case "playground": S.drawPlayground(pctx, it.x, it.y, it.s, t); break;
      case "snowman": S.drawSnowman(pctx, it.x, it.y, it.s); break;
      case "bench": S.drawBench(pctx, it.x, it.y, it.s, it.withHeart, t); break;
      case "house": S.drawHouseSmall(pctx, it.x, it.y, it.s, it.roof, it.winter); break;
      case "mailbox": S.drawMailbox(pctx, it.x, it.y, it.s, it.color); break;
      case "lamp": {
        if (typeof it.octLampIdx === "number") {
          const lit = Boolean(story && Array.isArray(story.octLamps) && story.octLamps.includes(it.octLampIdx));
          S.drawStreetlamp(pctx, it.x, it.y, it.s, lit ? (Math.sin(t * 5 + it.x * 0.05) * 0.5 + 0.5) : false);
        } else {
          S.drawStreetlamp(pctx, it.x, it.y, it.s, Math.sin(t * 5 + it.x * 0.05) * 0.5 + 0.5);
        }
        break;
      }
      case "year_sign": S.drawYearSign(pctx, it.x, it.y, it.s); break;
      case "bus_stop": S.drawBusStop(pctx, it.x, it.y, it.s, null, t); break;
      case "bus30": S.drawMarshrutka30(pctx, it.x, it.y, it.s, false, t, { moving: false, headlights: false, skipLabel: true }); break;
      default: break;
    }
  }

  function draw(pctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const S = window.PixelSprites;
    const snapCamX = Math.floor(camX / 2) * 2;
    const snapCamY = Math.floor(camY / 2) * 2;

    pctx.save();
    pctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = "#4d7835";
    pctx.fillRect(0, 0, vw + 4, vh + 4);
    pctx.translate(-snapCamX, -snapCamY);

    // 1. Запечённые чанки Stardew Valley + лесная опушка
    const firstCi = Math.max(0, Math.floor((snapCamX - 32) / CHUNK_W));
    const lastCi = Math.min(NUM_CHUNKS - 1, Math.floor((snapCamX + vw + 32) / CHUNK_W));
    for (let ci = firstCi; ci <= lastCi; ci++) {
      const chCanvas = getChunk(ci);
      if (!chCanvas) continue;
      const x0 = ci * CHUNK_W;
      pctx.drawImage(chCanvas, x0, 0, chCanvas.width * 2, chCanvas.height * 2);
    }

    // 2. Плоские наземные ориентиры (пруд, фонтаны) рисуем ДО актёров и Y-сортировки
    const padX = 240;
    const minX = snapCamX - padX;
    const maxX = snapCamX + vw + padX;
    const renderList = [];

    const story = o.story || null;
    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX) continue;
      if (it.kind === "pond" || it.kind === "park_fountain") {
        drawDecorItem(pctx, it, t, story);
      } else {
        renderList.push({ y: it.y, draw: (c) => drawDecorItem(c, it, t, story) });
      }
    }

    // 2b. Сюжетные мартовские цветочки на тропе (пока не собраны)
    if (S && S.drawTrailFlower && storyPoints.flowers.length) {
      const picked = (story && Array.isArray(story.flowers)) ? story.flowers : [];
      storyPoints.flowers.forEach((fl) => {
        if (fl.x < minX || fl.x > maxX || picked.includes(fl.id)) return;
        renderList.push({
          y: fl.y,
          draw: (c) => S.drawTrailFlower(c, fl.x, fl.y, 2.4, t, fl.colorIdx),
        });
      });
    }

    // 3. Золотые шаги-монетки при движении к цели
    if (typeof o.walkFromS === "number" && typeof o.walkToS === "number") {
      const diff = o.walkToS - o.walkFromS;
      if (Math.abs(diff) > 36) {
        const dir = Math.sign(diff);
        const startS = o.walkFromS + dir * 32;
        const maxSteps = 26;
        let count = 0;
        for (let cs = startS; (dir > 0 ? cs < o.walkToS - 18 : cs > o.walkToS + 18) && count < maxSteps; cs += dir * 28) {
          const pt = pointAt(cs);
          const cx = Math.round(pt.x / 2) * 2;
          const cy = Math.round(pt.y / 2) * 2;
          pctx.fillStyle = "#3d2415";
          pctx.fillRect(cx - 6, cy - 4, 12, 8);
          pctx.fillRect(cx - 4, cy - 6, 8, 12);
          pctx.fillStyle = "#f2c94c";
          pctx.fillRect(cx - 4, cy - 4, 8, 8);
          pctx.fillStyle = "#fff4a8";
          pctx.fillRect(cx - 2, cy - 4, 4, 2);
          count++;
        }
        const endPt = pointAt(o.walkToS);
        const ex = Math.round(endPt.x / 2) * 2;
        const ey = Math.round(endPt.y / 2) * 2;
        pctx.fillStyle = "rgba(30, 20, 40, 0.3)";
        pctx.fillRect(ex - 8, ey - 2, 16, 6);
        pctx.fillStyle = "#3d2415";
        pctx.fillRect(ex - 2, ey - 22, 4, 22);
        pctx.fillRect(ex - 8, ey - 28, 16, 10);
        pctx.fillStyle = "#ffe07d";
        pctx.fillRect(ex - 6, ey - 26, 12, 6);
      }
    }

    // 4. Споты и актёры в общей Y-сортировке
    const opened = o.openedChests || new Set();
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX) continue;
      if (sp.kind === "chest") {
        const isOpen = opened.has(sp.monthIdx);
        const isLocked = !isOpen && typeof o.isChestLocked === "function" && o.isChestLocked(sp.monthIdx);
        const isNext = o.nextChest === sp.monthIdx || o.nearSpotId === sp.id;
        renderList.push({
          y: sp.y,
          draw: (c) => S.drawChest(c, sp.x, sp.y, 3, { open: isOpen, glow: isNext || !isOpen, locked: isLocked, t }),
        });
      } else if (sp.kind === "building") {
        renderList.push({
          y: sp.y,
          draw: (c) => S.drawLandmark(c, sp.landmark, sp.x, sp.y, 3, t),
        });
      } else if (sp.kind === "memory") {
        const img = getThumbImage(sp.thumbSrc);
        renderList.push({
          y: sp.y,
          draw: (c) => S.drawPhotoSign(c, sp.x, sp.y, 2, img),
        });
      } else if (sp.kind === "story") {
        if (sp.storyId === "bonya" && !(story && story.bonya) && S.drawPuppy) {
          renderList.push({
            y: sp.y,
            draw: (c) => S.drawPuppy(c, sp.x, sp.y, 2.8, t),
          });
        } else if (sp.storyId === "july_bench" && story && story.july === 2) {
          // Подсвечиваем нашу лавочку, когда газява и хрумки уже куплены!
          renderList.push({
            y: sp.y - 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 5) * 3);
              S.drawPixelHeart(c, sp.x - 8, sp.y - 42 + bob, 2, "#ff4d6d", "#ffe07d");
            },
          });
        } else if (sp.storyId === "pond" && !(story && story.pond)) {
          renderList.push({
            y: sp.y + 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 4.5) * 2);
              S.drawPixelHeart(c, sp.x - 6, sp.y - 36 + bob, 2, "#ff5c8a", "#fff0f3");
            },
          });
        } else if (sp.storyId === "sep_home" && !(story && story.sep)) {
          renderList.push({
            y: sp.y + 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 4.5) * 2);
              S.drawPixelHeart(c, sp.x - 6, sp.y - 106 + bob, 2, "#ffe066", "#ffffff");
            },
          });
        }
      } else if (sp.kind === "finale") {
        renderList.push({
          y: sp.y,
          draw: (c) => S.drawHeartGate(c, sp.x, sp.y, 3, t),
        });
      }
    }

    if (Array.isArray(o.actors)) {
      o.actors.forEach((act) => renderList.push(act));
    }

    renderList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < renderList.length; i++) {
      renderList[i].draw(pctx);
    }

    pctx.restore();
  }

  function drawOutlinedText(ctx, text, cx, y, fillCol, font) {
    ctx.font = font || '700 13px "Monocraft", "ArkPixel", monospace';
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#261a14";
    ctx.strokeText(text, Math.round(cx), Math.round(y));
    ctx.fillStyle = fillCol || "#ffffff";
    ctx.fillText(text, Math.round(cx), Math.round(y));
  }

  function drawOverlay(ctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const CT = (!o.skipCrispText && window.CrispText) ? window.CrispText : null;
    const story = o.story || null;
    const snapCamX = Math.floor(camX / 2) * 2;
    const snapCamY = Math.floor(camY / 2) * 2;
    const minX = snapCamX - 180;
    const maxX = snapCamX + vw + 180;

    if (!CT) {
      ctx.save();
      ctx.translate(-snapCamX, -snapCamY);
    }

    const putLabel = (wx, wy, text, color, size) => {
      if (CT) {
        CT.label(wx, wy, text, { color: color || "#ffffff", size: size || 12, outline: "#261a14" });
      } else {
        drawOutlinedText(ctx, text, wx, wy, color || "#ffffff", `12px "Monocraft", "ArkPixel", monospace`);
      }
    };

    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX) continue;
      if (it.kind === "year_sign") {
        putLabel(it.x, it.y - 31, it.text || "2026", "#ffe89e", 12);
      } else if (it.kind === "yasnaya_tower" && (it.variant || 0) === 0) {
        putLabel(it.x, it.y - 140, "ЯСНАЯ ПОЛЯНА", "#ffe4a8", 12);
      } else if (it.kind === "park_fountain") {
        putLabel(it.x, it.y + 42, "БУЛЬВАР 75-ЛЕТИЯ ПОБЕДЫ", "#eef8ff", 12);
      }
    }

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX) continue;
      const isNear = o.nearSpotId === sp.id;
      if (sp.kind === "chest") {
        const isCurrent = o.nextChest === sp.monthIdx || isNear;
        putLabel(sp.x, sp.y + 22, sp.label, isCurrent ? "#ffe066" : "#f5f4f0", 12);
      } else if (sp.kind === "building") {
        const by = Math.max(snapCamY + 6, Math.round(sp.y - (sp.landmark === "kb_shop" ? 244 : 178)));
        if (CT) {
          CT.box(sp.x, by, sp.label, sp.place, isNear);
          if (sp.landmark === "kb_shop") {
            // Объёмные буквы на сером портале: «Красное» — красным, «&Белое» — кремовым (как на панораме)
            CT.label(sp.x - 6, sp.y - 74, "Красное", { color: "#e02a2a", size: 12, outline: "#3a0d0d", align: "right" });
            CT.label(sp.x - 6, sp.y - 74, "&Белое", { color: "#f2f0ec", size: 12, outline: "#2b2b2b", align: "left" });
          }
        } else {
          ctx.font = '12px "Monocraft", "ArkPixel", monospace';
          const w1 = ctx.measureText(sp.label).width;
          const w2 = ctx.measureText(sp.place).width;
          const bw = Math.max(w1, w2) + 20;
          const bh = 34;
          const bx = Math.round(sp.x - bw / 2);
          ctx.fillStyle = isNear ? "#f5d33f" : "rgba(38, 28, 22, 0.90)";
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = isNear ? "#2b1c14" : "#f5d33f";
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.textAlign = "center";
          ctx.fillStyle = isNear ? "#17141a" : "#ffe07d";
          ctx.fillText(sp.label, Math.round(sp.x), by + 14);
          ctx.fillStyle = isNear ? "#2b2016" : "#f5f2ea";
          ctx.fillText(sp.place, Math.round(sp.x), by + 28);
        }
      } else if (sp.kind === "story") {
        const showLbl =
          (sp.storyId === "bonya" && !(story && story.bonya))
          || (sp.storyId === "pond" && !(story && story.pond))
          || (sp.storyId === "july_bench" && story && story.july === 2)
          || (sp.storyId === "sep_home" && !(story && story.sep));
        if (showLbl) {
          const ly = sp.storyId === "sep_home" ? sp.y - 118 : sp.y - 44;
          putLabel(sp.x, ly, sp.label, isNear ? "#ffe066" : "#fff5db", 12);
        }
      } else if (sp.kind === "finale") {
        putLabel(sp.x, sp.y + 28, sp.label, "#ffe066", 12);
      }
    }

    if (!CT) {
      ctx.restore();
    }

    // Сезонные частицы (снег / лепестки / светлячки / листья)
    const curSeason = seasonAt(snapCamX + vw / 2);
    WEATHER.forEach((p) => {
      const fx = (((p.x + t * p.drift + Math.sin(t * 1.1 + p.phase) * 0.015) % 1) + 1) % 1;
      const fy = curSeason === "summer"
        ? (((p.y - t * p.speed * 0.4 + Math.cos(t * 1.4 + p.phase) * 0.02) % 1) + 1) % 1
        : (((p.y + t * p.speed) % 1) + 1) % 1;
      const sx = Math.round((fx * vw) / 2) * 2;
      const sy = Math.round((fy * vh) / 2) * 2;

      if (curSeason === "winter") {
        ctx.fillStyle = p.size > 2 ? "rgba(255,255,255,0.92)" : "rgba(245,250,255,0.75)";
        ctx.fillRect(sx, sy, p.size, p.size);
      } else if (curSeason === "spring") {
        ctx.fillStyle = p.size > 2 ? "rgba(255, 204, 222, 0.85)" : "rgba(255, 245, 250, 0.72)";
        ctx.fillRect(sx, sy, p.size, Math.max(2, p.size - 1));
      } else if (curSeason === "summer") {
        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2 + p.phase));
        ctx.fillStyle = `rgba(255, 242, 148, ${(glow * 0.85).toFixed(2)})`;
        ctx.fillRect(sx, sy, p.size, p.size);
      } else {
        ctx.fillStyle = p.size > 2 ? "rgba(218, 96, 38, 0.85)" : "rgba(242, 184, 56, 0.82)";
        ctx.fillRect(sx, sy, p.size + 1, p.size);
      }
    });

    if (!o.skipVignette) {
      const vig = ctx.createRadialGradient(
        vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.38,
        vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.76
      );
      vig.addColorStop(0, "rgba(28, 32, 46, 0)");
      vig.addColorStop(1, curSeason === "winter" ? "rgba(32, 42, 64, 0.28)" : "rgba(24, 34, 22, 0.20)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  function findSpotAt(wx, wy) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.kind === "building") {
        const hitBody = Math.abs(wx - sp.x) < 115 && wy < sp.y + 35 && wy > sp.y - 165;
        const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 48;
        if (hitBody || hitDoor) return sp;
      } else if (sp.kind === "chest") {
        const hitChest = Math.abs(wx - sp.x) < 54 && wy < sp.y + 42 && wy > sp.y - 76;
        const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 42;
        if (hitChest || hitDoor) return sp;
      } else if (sp.kind === "memory") {
        const hitSign = Math.abs(wx - sp.x) < 34 && wy < sp.y + 18 && wy > sp.y - 68;
        if (hitSign) return sp;
      } else if (sp.kind === "story") {
        if (Math.hypot(wx - sp.x, wy - sp.y) < 58 || Math.hypot(wx - sp.doorX, wy - sp.doorY) < 42) return sp;
      } else if (sp.kind === "finale") {
        if (Math.hypot(wx - sp.x, wy - (sp.y - 30)) < 85 || Math.hypot(wx - sp.doorX, wy - sp.doorY) < 56) return sp;
      }
    }
    return null;
  }

  function getChestSpot(monthIdx) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    return spots.find((sp) => sp.kind === "chest" && sp.monthIdx === monthIdx) || spots[0];
  }

  window.TrailWorld = {
    INTRO,
    CH,
    W,
    H,
    BLVD_X0,
    BLVD_X1,
    get length() { return totalLen; },
    get spots() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return spots;
    },
    get storyPoints() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return storyPoints;
    },
    init(data) {
      for (let i = 0; i < chunkCache.length; i++) chunkCache[i] = null;
      buildSpotsAndDecor(data || window.LOVE_DATA);
    },
    yAtX,
    pointAt,
    sAtX,
    nearestS,
    monthAt,
    seasonAt,
    getChestSpot,
    findSpotAt,
    draw,
    drawOverlay,
  };
})();
