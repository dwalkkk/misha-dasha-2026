/* ==========================================================================
   trail.js — Открытый 2D-мир Йошкар-Олы и Медведево 2026 (Stardew Valley)
   4 бесшовных сезонных района (Зима NW, Весна NE, Лето SE, Осень SW),
   связанная сетка улиц + изогнутый Бульвар 75-летия Победы, высокая
   9-этажка «Красное&Белое» под углом 3/4, разнообразная архитектура 1–9 этажей
   и честные твёрдые AABB-коллайдеры для всех зданий и пропов.
   ========================================================================== */
(function () {
  "use strict";

  const W = 3840;
  const H = 2560;
  const CHUNK_SIZE = 640; // 6×4 = 24 чанка (320×320 арт-px, кратно 16 без единого шва!)
  const CHUNKS_X = Math.ceil(W / CHUNK_SIZE);
  const CHUNKS_Y = Math.ceil(H / CHUNK_SIZE);

  // Совместимые константы для модулей
  const INTRO = 320;
  const CH = 280;
  const HALF_X = W / 2; // 1920
  const HALF_Y = H / 2; // 1280
  const TRANSITION_BAND = 180;

  const BLVD_X0 = 2160;
  const BLVD_X1 = 3560;

  const START_POS = { x: 1160, y: 640 };
  const CAR_START = { x: 1295, y: 622 };

  const MONTH_SEASONS = [
    "winter", "winter",
    "spring", "spring", "spring",
    "summer", "summer", "summer",
    "autumn", "autumn", "autumn",
    "winter",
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

  /* -------------------- 4 открытых сезонных района -------------------- */
  function seasonAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    const nx = (smoothNoise(x / 110, y / 110) - 0.5) * TRANSITION_BAND;
    const ny = (smoothNoise(x / 110 + 37, y / 110 + 19) - 0.5) * TRANSITION_BAND;
    const east = (x + nx) >= HALF_X;
    const south = (y + ny) >= HALF_Y;
    if (!east && !south) return "winter";
    if (east && !south) return "spring";
    if (east && south) return "summer";
    return "autumn";
  }

  function seasonAtRaw(wx, wy) {
    const east = wx >= HALF_X;
    const south = wy >= HALF_Y;
    if (!east && !south) return "winter";
    if (east && !south) return "spring";
    if (east && south) return "summer";
    return "autumn";
  }

  function districtAt(wx, wy) {
    if (Math.hypot(wx - HALF_X, wy - HALF_Y) < 210) {
      return { id: "center", name: "Центральная площадь 2026", season: seasonAt(wx, wy) };
    }
    const s = seasonAtRaw(wx, wy);
    if (s === "winter") return { id: "winter", name: "Зимнее Медведево", season: "winter" };
    if (s === "spring") return { id: "spring", name: "Весенний луг и парк", season: "spring" };
    if (s === "summer") return { id: "summer", name: "Бульвар «Ясная поляна»", season: "summer" };
    return { id: "autumn", name: "Осенний квартал", season: "autumn" };
  }

  /* -------------------- Изогнутый Бульвар 75-летия Победы и сетка дорог -------------------- */
  function blvdY(wx) {
    const u = clamp((wx - BLVD_X0) / (BLVD_X1 - BLVD_X0), 0, 1);
    return 1980 - Math.round(165 * Math.sin(u * Math.PI * 0.82));
  }

  // Возвращает тип дорожного покрытия в мировых координатах:
  // "plaza" | "blvd" | "blvd_curb" | "avenue" | "side" | null
  function roadTypeAt(wx, wy) {
    // 1. Центральная площадь 2026 (1920, 1280)
    const dPlaza = Math.hypot(wx - HALF_X, wy - HALF_Y);
    if (dPlaza <= 156) {
      return dPlaza > 142 ? "blvd_curb" : "plaza";
    }
    // 2. Изогнутый Бульвар 75-летия Победы (лето SE) с плавным переходом с Южного проспекта
    if (wx >= BLVD_X0 - 40 && wx <= BLVD_X1 + 16) {
      const by = blvdY(wx);
      const tIn = clamp((wx - (BLVD_X0 - 40)) / 56, 0, 1);
      const halfW = 36 + tIn * 18;
      const dy = Math.abs(wy - by);
      if (dy <= halfW) return "blvd";
      if (dy <= halfW + 10) return "blvd_curb";
    }
    // 3. Главные горизонтальные проспекты
    const inHorizBounds = wx >= 240 && wx <= W - 240;
    if (inHorizBounds) {
      const wobN = (smoothNoise(wx / 46, 5.1) - 0.5) * 6;
      if (Math.abs(wy - (640 + wobN)) <= 36) return "avenue";
      const wobC = (smoothNoise(wx / 46, 17.3) - 0.5) * 6;
      if (Math.abs(wy - (1280 + wobC)) <= 38) return "avenue";
      // Южный проспект переходит в Бульвар у x = BLVD_X0
      if (wx <= BLVD_X0 + 24) {
        const wobS = (smoothNoise(wx / 46, 29.7) - 0.5) * 6;
        if (Math.abs(wy - (1980 + wobS)) <= 36) return "avenue";
      }
    }
    // 4. Главные вертикальные улицы (Западная, Центральная, Восточная)
    const inVertBounds = wy >= 240 && wy <= H - 240;
    if (inVertBounds) {
      const wobW = (smoothNoise(7.3, wy / 46) - 0.5) * 6;
      if (Math.abs(wx - (960 + wobW)) <= 34) return "avenue";
      const wobM = (smoothNoise(21.1, wy / 46) - 0.5) * 6;
      if (Math.abs(wx - (1920 + wobM)) <= 38) return "avenue";
      const wobE = (smoothNoise(33.7, wy / 46) - 0.5) * 6;
      if (Math.abs(wx - (2900 + wobE)) <= 34) return "avenue";
    }
    // 5. Подъездные дворовые дорожки к школе, дому Даши, пруду и Астрону
    if (wx >= 604 && wx <= 676 && wy >= 530 && wy <= 640) return "side";
    if (wx >= 544 && wx <= 616 && wy >= 1140 && wy <= 1280) return "side";
    if (wx >= 584 && wx <= 656 && wy >= 1770 && wy <= 1980) return "side";
    if (wx >= 2470 && wx <= 2560 && wy >= 1715 && wy <= blvdY(2515)) return "side";
    if (wx >= 3320 && wx <= 3400 && wy >= 1665 && wy <= blvdY(3360)) return "side";
    if (wx >= 2200 && wx <= 2285 && wy >= blvdY(2240) && wy <= 2260) return "side";
    return null;
  }

  function isRoadAt(wx, wy, pad) {
    const p = pad || 0;
    if (roadTypeAt(wx, wy)) return true;
    if (p <= 0) return false;
    return Boolean(
      roadTypeAt(wx + p, wy)
      || roadTypeAt(wx - p, wy)
      || roadTypeAt(wx, wy + p)
      || roadTypeAt(wx, wy - p)
    );
  }

  /* -------------------- Ленивая выпечка 2D чанков 640×640 -------------------- */
  const chunkCache = new Array(CHUNKS_X * CHUNKS_Y).fill(null);

  function bakeChunk(cx, cy) {
    const PK = window.PixelKit;
    const S = window.PixelSprites;
    const x0 = cx * CHUNK_SIZE;
    const y0 = cy * CHUNK_SIZE;
    const cw = Math.min(CHUNK_SIZE, W - x0);
    const ch = Math.min(CHUNK_SIZE, H - y0);
    const aw = Math.ceil(cw / 2); // 320 арт-px
    const ah = Math.ceil(ch / 2); // 320 арт-px

    const c = document.createElement("canvas");
    c.width = aw;
    c.height = ah;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const T = 16;
    const SUB = 4;

    // 1. Базовая земля (4 сезона с плавными субблоками 4×4 на стыках районов)
    const tileBufs = {};
    const makeSeasonBuf = (sName, fn, seed) => {
      const b = document.createElement("canvas");
      b.width = T;
      b.height = T;
      const bctx = b.getContext("2d");
      bctx.imageSmoothingEnabled = false;
      if (PK) PK[fn](bctx, 0, 0, sName, seed, 1);
      return b;
    };
    const grassTileMap = {
      winter: makeSeasonBuf("winter", "grassTile", 13),
      spring: makeSeasonBuf("spring", "grassTile", 13),
      summer: makeSeasonBuf("summer", "grassTile", 13),
      autumn: makeSeasonBuf("autumn", "grassTile", 13),
    };
    const stoneTileMap = {
      winter: makeSeasonBuf("winter", "stonePathTile", 19),
      spring: makeSeasonBuf("spring", "stonePathTile", 23),
      summer: makeSeasonBuf("summer", "stonePathTile", 23),
      autumn: makeSeasonBuf("autumn", "stonePathTile", 23),
    };
    const dirtTileMap = {
      winter: makeSeasonBuf("winter", "stonePathTile", 17),
      spring: makeSeasonBuf("spring", "dirtPathTile", 17),
      summer: makeSeasonBuf("summer", "dirtPathTile", 17),
      autumn: makeSeasonBuf("autumn", "dirtPathTile", 17),
    };

    const nearBorderX = x0 + cw > HALF_X - TRANSITION_BAND && x0 < HALF_X + TRANSITION_BAND;
    const nearBorderY = y0 + ch > HALF_Y - TRANSITION_BAND && y0 < HALF_Y + TRANSITION_BAND;
    const hasSeasonTransition = nearBorderX || nearBorderY;

    for (let ty = 0; ty * T < ah; ty++) {
      for (let tx = 0; tx * T < aw; tx++) {
        const ax = tx * T;
        const ay = ty * T;
        const wxMid = x0 + (ax + T / 2) * 2;
        const wyMid = y0 + (ay + T / 2) * 2;
        if (!hasSeasonTransition) {
          const sName = seasonAtRaw(wxMid, wyMid);
          if (PK) PK.grassTile(ctx, ax, ay, sName, 13 + ((cx + cy) & 3), 1);
          else {
            ctx.fillStyle = sName === "winter" ? "#dbe6f5" : "#6ca644";
            ctx.fillRect(ax, ay, T, T);
          }
        } else {
          const baseSeason = seasonAt(wxMid, wyMid);
          ctx.drawImage(grassTileMap[baseSeason], ax, ay);
          for (let sy = 0; sy < T; sy += SUB) {
            for (let sx = 0; sx < T; sx += SUB) {
              const swx = x0 + (ax + sx + SUB / 2) * 2;
              const swy = y0 + (ay + sy + SUB / 2) * 2;
              const sSub = seasonAt(swx, swy);
              if (sSub !== baseSeason) {
                ctx.drawImage(grassTileMap[sSub], sx, sy, SUB, SUB, ax + sx, ay + sy, SUB, SUB);
              }
              if (sSub === "winter") {
                if (seasonAt(swx + SUB * 2, swy) !== "winter") {
                  ctx.fillStyle = "#eff5fc";
                  ctx.fillRect(ax + sx + SUB - 1, ay + sy, 1, SUB);
                }
                if (seasonAt(swx, swy + SUB * 2) !== "winter") {
                  ctx.fillStyle = "#eff5fc";
                  ctx.fillRect(ax + sx, ay + sy + SUB - 1, SUB, 1);
                }
              }
            }
          }
        }
      }
    }

    // 2. Уличная сеть, Центральная площадь, Бульвар 75-летия Победы и бордюры (шагом 2 арт-px = 4 мир-px)
    const curbTones = ["#bd7055", "#c97b5f", "#b0654b", "#c27559"];
    for (let ay = 0; ay < ah; ay += 2) {
      const wy = y0 + ay * 2 + 2;
      for (let ax = 0; ax < aw; ax += 2) {
        const wx = x0 + ax * 2 + 2;
        const rt = roadTypeAt(wx, wy);
        if (!rt) continue;
        const sName = seasonAt(wx, wy);
        const sx = (ax % T);
        const sy = (ay % T);
        if (rt === "plaza" || rt === "blvd") {
          ctx.drawImage(stoneTileMap[rt === "plaza" ? "summer" : sName], sx, sy, 2, 2, ax, ay, 2, 2);
          // Узорчатый медальон в центре площади 2026
          if (rt === "plaza") {
            const dP = Math.hypot(wx - HALF_X, wy - HALF_Y);
            if (Math.abs(dP - 92) < 5) {
              ctx.fillStyle = "#c97b5f";
              ctx.fillRect(ax, ay, 2, 2);
            }
          }
        } else if (rt === "blvd_curb") {
          const blk = Math.floor((wx + wy) / 16);
          const seam = ((wx + wy) % 16) < 3;
          ctx.fillStyle = seam ? "#663729" : curbTones[Math.abs(blk) % curbTones.length];
          ctx.fillRect(ax, ay, 2, 2);
          if (!seam && ((ay >> 1) & 1) === 0) {
            ctx.fillStyle = "#e8a88e";
            ctx.fillRect(ax, ay, 2, 1);
          }
        } else {
          // Проспекты и дворовые дорожки: зимой брусчатка, в тёплые сезоны утоптанная тропа/грунт Stardew!
          const srcBuf = sName === "winter" ? stoneTileMap.winter : dirtTileMap[sName];
          ctx.drawImage(srcBuf, sx, sy, 2, 2, ax, ay, 2, 2);
          // Аккуратная кромка дороги
          const edge = !roadTypeAt(wx - 4, wy) || !roadTypeAt(wx + 4, wy) || !roadTypeAt(wx, wy - 4) || !roadTypeAt(wx, wy + 4);
          if (edge) {
            ctx.fillStyle = sName === "winter" ? "#7e95b5" : (sName === "autumn" ? "#6b4728" : "#6b5539");
            ctx.fillRect(ax, ay, 2, 2);
          }
        }
      }
    }

    // 3. Пешеходные переходы на главных перекрёстках (узнаваемый городской ритм!)
    const intersections = [
      [960, 640], [1920, 640], [2900, 640],
      [960, 1280], [2900, 1280],
      [960, 1980], [1920, 1980],
    ];
    intersections.forEach(([ix, iy]) => {
      if (ix + 70 < x0 || ix - 70 > x0 + cw || iy + 70 < y0 || iy - 70 > y0 + ch) return;
      const drawZebra = (zx, zy, horiz) => {
        const ax = Math.round((zx - x0) / 2);
        const ay = Math.round((zy - y0) / 2);
        ctx.fillStyle = "rgba(244, 246, 250, 0.58)";
        for (let k = -12; k <= 10; k += 5) {
          if (horiz) ctx.fillRect(ax + k, ay - 3, 3, 7);
          else ctx.fillRect(ax - 3, ay + k, 7, 3);
        }
      };
      drawZebra(ix - 48, iy, false);
      drawZebra(ix + 48, iy, false);
      drawZebra(ix, iy - 48, true);
      drawZebra(ix, iy + 48, true);
    });

    // 4. Запечённая лесная опушка по всем 4 внешним границам города (чтобы нигде не было пустоты!)
    if (S) {
      const rng = mulberry32((cx * 733 + cy * 9917 + 42) >>> 0);
      const borderTrees = [];
      const addTree = (ax, ay) => {
        const wx = x0 + ax * 2;
        const wy = y0 + ay * 2;
        if (isRoadAt(wx, wy, 40)) return;
        borderTrees.push({ x: ax, y: ay, season: seasonAt(wx, wy), pick: rng() });
      };
      if (cy === 0) {
        for (let ax = 10; ax < aw; ax += 22) {
          addTree(ax + Math.round((rng() - 0.5) * 10), 28 + Math.round(rng() * 18));
          addTree(ax + Math.round((rng() - 0.5) * 12), 54 + Math.round(rng() * 20));
        }
      }
      if (cy === CHUNKS_Y - 1) {
        for (let ax = 10; ax < aw; ax += 22) {
          addTree(ax + Math.round((rng() - 0.5) * 10), ah - 42 + Math.round(rng() * 18));
          addTree(ax + Math.round((rng() - 0.5) * 12), ah - 12 + Math.round(rng() * 16));
        }
      }
      if (cx === 0) {
        for (let ay = 24; ay < ah; ay += 24) {
          addTree(24 + Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 10));
          addTree(52 + Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 10));
        }
      }
      if (cx === CHUNKS_X - 1) {
        for (let ay = 24; ay < ah; ay += 24) {
          addTree(aw - 24 - Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 10));
          addTree(aw - 52 - Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 10));
        }
      }
      borderTrees.sort((a, b) => a.y - b.y);
      borderTrees.forEach((tr) => {
        if (tr.season === "winter") {
          if (tr.pick < 0.65) S.drawPineTree(ctx, tr.x, tr.y, 1.5, "winter");
          else if (tr.pick < 0.85) S.drawBirchTree(ctx, tr.x, tr.y, 1.5, 0, "winter");
          else S.drawRoundTree(ctx, tr.x, tr.y, 1.5, "winter");
        } else {
          if (tr.pick < 0.44) S.drawRoundTree(ctx, tr.x, tr.y, 1.5, tr.season);
          else if (tr.pick < 0.72) S.drawPineTree(ctx, tr.x, tr.y, 1.5, tr.season);
          else S.drawBirchTree(ctx, tr.x, tr.y, 1.5, 0, tr.season);
        }
      });
    }

    return c;
  }

  function getChunk(cx, cy) {
    if (cx < 0 || cx >= CHUNKS_X || cy < 0 || cy >= CHUNKS_Y) return null;
    const idx = cy * CHUNKS_X + cx;
    if (!chunkCache[idx]) chunkCache[idx] = bakeChunk(cx, cy);
    return chunkCache[idx];
  }

  /* -------------------- Споты, здания, сундуки, квесты, декор и коллайдеры -------------------- */
  const thumbImages = new Map();
  let spots = [];
  let decorItems = [];
  let obstacles = [];
  let storyPoints = { flowers: [], octLamps: [], juneBench: null, julyBench: null, bonya: null, sepHome: null };
  let initialized = false;

  // Координаты 12 сундуков-месяцев по 4 открытым сезонным районам
  const CHEST_COORDS = [
    { x: 1320, y: 520 },  // 0 Январь (Зима NW)
    { x: 1100, y: 980 },  // 1 Февраль (Зима NW)
    { x: 2420, y: 500 },  // 2 Март (Весна NE)
    { x: 2740, y: 940 },  // 3 Апрель (Весна NE)
    { x: 3340, y: 880 },  // 4 Май (Весна NE)
    { x: 2480, y: 2240 }, // 5 Июнь (Лето SE — у пруда)
    { x: 2980, y: 1995 }, // 6 Июль (Лето SE — на бульваре)
    { x: 3420, y: 2010 }, // 7 Август (Лето SE — у Астрона)
    { x: 430, y: 1850 },  // 8 Сентябрь (Осень SW)
    { x: 1260, y: 1840 }, // 9 Октябрь (Осень SW)
    { x: 1640, y: 1610 }, // 10 Ноябрь (Осень SW)
    { x: 1540, y: 1110 }, // 11 Декабрь (Зима NW у Центральной площади)
  ];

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
    obstacles = [];
    storyPoints = { flowers: [], octLamps: [], juneBench: null, julyBench: null, bonya: null, sepHome: null };
    const months = (data && data.months) || [];
    const reservedZones = [
      { x: START_POS.x, y: START_POS.y, r: 95 },
      { x: CAR_START.x, y: CAR_START.y, r: 95 },
      { x: HALF_X, y: HALF_Y, r: 175 },
    ];

    // 1. 12 сундуков-месяцев (открываются в ЛЮБОМ порядке!)
    for (let i = 0; i < 12; i++) {
      const m = months[i] || { name: `МЕСЯЦ ${i + 1}`, memories: [] };
      const cc = CHEST_COORDS[i];
      spots.push({
        id: `chest-${i}`,
        kind: "chest",
        monthIdx: i,
        label: m.name ? (m.name.charAt(0).toUpperCase() + m.name.slice(1).toLowerCase()) : `Месяц ${i + 1}`,
        place: (m.subtitle || m.place || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, "").trim(),
        x: cc.x,
        y: cc.y,
        doorX: cc.x,
        doorY: cc.y + 26,
        s: i * 1000,
        actionText: "Открыть",
        radius: 56,
      });
      reservedZones.push({ x: cc.x, y: cc.y, r: 72 });
    }

    // 2. Главные знаковые здания-интерьеры (Школа, Дом Даши, 9-этажка К&Б под углом 3/4, Астрон)
    const buildings = [
      {
        id: "b-school",
        landmark: "school",
        monthIdx: 1,
        label: "Наша школа",
        place: "Медведевская гимназия",
        actionText: "Войти",
        x: 640,
        y: 525,
        doorX: 640,
        doorY: 575,
      },
      {
        id: "b-dasha",
        landmark: "dasha_house",
        monthIdx: 10,
        label: "Дом Даши",
        place: "ул. Мира, 18, подъезд 2",
        actionText: "Во двор",
        x: 580,
        y: 1130,
        doorX: 580,
        doorY: 1188,
      },
      {
        // Стоит СТРОГО В СТОРОНЕ от изогнутого бульвара и лавочек — высокая 9-этажка под углом 3/4!
        id: "b-kb",
        landmark: "kb_shop",
        monthIdx: 6,
        label: "Красное и Белое",
        place: "9-этажка, Бульвар 75-летия Победы",
        actionText: "Зайти",
        x: 2520,
        y: 1705,
        doorX: 2510,
        doorY: 1758,
      },
      {
        id: "b-gym",
        landmark: "gym",
        monthIdx: 7,
        label: "Наш зал",
        place: "Фитнес-клуб «Астрон»",
        actionText: "Войти",
        x: 3360,
        y: 1655,
        doorX: 3360,
        doorY: 1712,
      },
    ];

    buildings.forEach((b) => {
      spots.push({
        id: b.id,
        kind: "building",
        landmark: b.landmark,
        monthIdx: b.monthIdx,
        label: b.label,
        place: b.place,
        x: b.x,
        y: b.y,
        doorX: b.doorX,
        doorY: b.doorY,
        s: b.monthIdx * 1000,
        actionText: b.actionText,
        radius: 76,
      });
      reservedZones.push({ x: b.x, y: b.y - 40, r: 195 });
    });

    // Автобусная остановка и Маршрутка №30 рядом с залом «Астрон» (на обочине, не на проезжей части!)
    decorItems.push({ kind: "bus_stop", x: 3605, y: 1734, s: 2.3 });
    decorItems.push({ kind: "bus30", x: 3590, y: 1760, s: 2.3 });
    reservedZones.push({ x: 3595, y: 1744, r: 95 });

    // 3. Сюжетные точки и живые события (проходятся в ЛЮБОМ порядке!)
    // 3a. Март (весна NE): 3 цветочка вдоль весеннего проспекта
    [[2290, 560], [2510, 710], [2730, 565]].forEach(([fx, fy], idx) => {
      storyPoints.flowers.push({ id: `fl-${idx + 1}`, x: fx, y: fy, colorIdx: idx });
      reservedZones.push({ x: fx, y: fy, r: 36 });
    });

    // 3b. Май (весна NE): малышка Боня на цветущем весеннем лугу
    const bonyaX = 3240;
    const bonyaY = 535;
    storyPoints.bonya = { x: bonyaX, y: bonyaY, doorX: bonyaX, doorY: bonyaY + 24 };
    spots.push({
      id: "story-bonya",
      kind: "story",
      storyId: "bonya",
      monthIdx: 4,
      label: "Малышка Боня",
      place: "Вязаная фиолетовая шапочка",
      x: bonyaX,
      y: bonyaY,
      doorX: bonyaX,
      doorY: bonyaY + 26,
      s: 4000,
      actionText: "Погладить",
      radius: 66,
    });
    reservedZones.push({ x: bonyaX, y: bonyaY, r: 85 });

    // 3c. Июнь (лето SE): луговой пруд 2-летия с берёзами и романтичной лавочкой
    const junePondX = 2240;
    const junePondY = 2245;
    const juneBenchX = junePondX + 12;
    const juneBenchY = junePondY + 66;
    decorItems.push({ kind: "pond", x: junePondX, y: junePondY, s: 2.4, season: "summer" });
    decorItems.push({ kind: "birch", x: junePondX - 108, y: junePondY + 14, s: 3, season: "summer" });
    decorItems.push({ kind: "birch", x: junePondX + 110, y: junePondY + 12, s: 3, season: "summer" });
    decorItems.push({ kind: "bench", variant: "iron", x: juneBenchX, y: juneBenchY, s: 2, withHeart: true });
    decorItems.push({ kind: "flower_bed", x: junePondX - 58, y: junePondY + 64, s: 2, season: "summer" });
    storyPoints.juneBench = { x: juneBenchX, y: juneBenchY };
    spots.push({
      id: "story-pond",
      kind: "story",
      storyId: "pond",
      monthIdx: 5,
      label: "Наш пруд",
      place: "25 июня, 2 года вместе",
      x: juneBenchX,
      y: juneBenchY,
      doorX: juneBenchX,
      doorY: juneBenchY + 22,
      s: 5000,
      actionText: "Присесть",
      radius: 68,
    });
    reservedZones.push({ x: junePondX, y: junePondY, r: 155 });

    // 3d. Июль (лето SE): Бульвар 75-летия Победы и ЖК «Ясная поляна» (реалистичный масштаб s=3, без наезда на дороги и К&Б!)
    // 3 башни «Ясной поляны» позади бульвара (y ≈ 1485..1505, стоят ровно на газоне!)
    [
      { x: 2230, y: 1500, variant: 1 },
      { x: 2715, y: 1495, variant: 0 },
      { x: 3175, y: 1505, variant: 2 },
    ].forEach((tw) => {
      decorItems.push({ kind: "yasnaya_tower", x: tw.x, y: tw.y, s: 3, variant: tw.variant });
      reservedZones.push({ x: tw.x, y: tw.y - 45, r: 165 });
    });

    // Сухой пешеходный фонтан южнее бульвара
    const fountX = 2830;
    const fountY = 2075;
    decorItems.push({ kind: "park_fountain", x: fountX, y: fountY, s: 2.1 });
    reservedZones.push({ x: fountX, y: fountY, r: 115 });

    // 2 деревянные перголы и детская площадка в зелёной зоне бульвара
    decorItems.push({ kind: "pergola", x: 2560, y: 2115, s: 2.1 });
    reservedZones.push({ x: 2560, y: 2115, r: 95 });
    decorItems.push({ kind: "pergola", x: 3180, y: 2120, s: 2.1 });
    reservedZones.push({ x: 3180, y: 2120, r: 95 });
    decorItems.push({ kind: "playground", x: 3480, y: 2220, s: 2.1 });
    reservedZones.push({ x: 3480, y: 2220, r: 115 });

    // Наша сюжетная закатная лавочка на южной кромке бульвара (для квеста «Газява и хрумки»!)
    const jBenchX = 2690;
    const jBenchY = blvdY(jBenchX) + 92;
    decorItems.push({ kind: "bench", variant: "boulevard", x: jBenchX, y: jBenchY, s: 2.2 });
    storyPoints.julyBench = { x: jBenchX, y: jBenchY };
    spots.push({
      id: "story-july-bench",
      kind: "story",
      storyId: "july_bench",
      monthIdx: 6,
      label: "Наша лавочка",
      place: "Газява и хрумки на закате",
      x: jBenchX,
      y: jBenchY,
      doorX: jBenchX,
      doorY: jBenchY - 20,
      s: 6000,
      actionText: "Поесть",
      radius: 70,
    });
    reservedZones.push({ x: jBenchX, y: jBenchY, r: 72 });

    // Бульварные лавочки и Г-образные фонари (аккуратно вне дороги и вдали от К&Б!)
    [2280, 2960, 3140, 3310].forEach((bx, bi) => {
      const side = bi % 2 === 0 ? -92 : 92;
      const by = blvdY(bx) + side;
      if (!isRoadAt(bx, by, 18) && Math.hypot(bx - 2520, by - 1705) > 190 && Math.hypot(bx - fountX, by - fountY) > 105) {
        decorItems.push({ kind: "bench", variant: bi % 2 === 0 ? "boulevard" : "stone", x: bx, y: by, s: 2.1 });
      }
    });
    [2240, 2400, 2760, 3040, 3260, 3490].forEach((lx, li) => {
      const ly = blvdY(lx) + (li % 2 === 0 ? -82 : 82);
      if (!isRoadAt(lx, ly, 12) && Math.hypot(lx - 2520, ly - 1705) > 155) {
        decorItems.push({ kind: "lamp", variant: li % 3 === 0 ? "bollard" : "l_lamp", x: lx, y: ly, s: 2.1 });
      }
    });

    // 3e. Сентябрь (осень SW): уютный осенний дом Даши (Вечер у Даши)
    const sepX = 620;
    const sepY = 1765;
    decorItems.push({ kind: "house", x: sepX, y: sepY, s: 3.1, roof: "red", winter: false, warmLit: true });
    reservedZones.push({ x: sepX, y: sepY, r: 120 });
    storyPoints.sepHome = { x: sepX, y: sepY };
    spots.push({
      id: "story-sep-home",
      kind: "story",
      storyId: "sep_home",
      monthIdx: 8,
      label: "Вечер у Даши",
      place: "Уютный осенний вечер дома",
      x: sepX,
      y: sepY,
      doorX: sepX,
      doorY: sepY + 40,
      s: 8000,
      actionText: "Зайти",
      radius: 70,
    });

    // 3f. Октябрь (осень SW): 4 сюжетных фонаря вдоль золотого южного проспекта!
    [[780, 1915], [1120, 2050], [1420, 1915], [1710, 2050]].forEach(([lx, ly], idx) => {
      decorItems.push({ kind: "lamp", variant: "vintage", x: lx, y: ly, s: 2.2, octLampIdx: idx });
      storyPoints.octLamps.push({ idx, x: lx, y: ly });
      reservedZones.push({ x: lx, y: ly, r: 44 });
    });

    // 4. Финальные ворота-сердце прямо на праздничной Центральной площади 2026!
    spots.push({
      id: "finale-gate",
      kind: "finale",
      monthIdx: 11,
      label: "Финал 2026",
      place: "Сердце из всех фото и письмо (открыто всегда!)",
      x: HALF_X,
      y: HALF_Y - 58,
      doorX: HALF_X,
      doorY: HALF_Y + 6,
      s: 12000,
      actionText: "Финал",
      radius: 78,
    });

    // Оформление Центральной площади (4 каменных вазона, двойные фонари, мраморные скамьи)
    [[-118, -108], [118, -108], [-118, 108], [118, 108]].forEach(([dx, dy]) => {
      decorItems.push({ kind: "planter", x: HALF_X + dx, y: HALF_Y + dy, s: 2.2, season: seasonAt(HALF_X + dx, HALF_Y + dy) });
    });
    decorItems.push({ kind: "lamp", variant: "double", x: HALF_X - 134, y: HALF_Y - 46, s: 2.2 });
    decorItems.push({ kind: "lamp", variant: "double", x: HALF_X + 134, y: HALF_Y - 46, s: 2.2 });
    decorItems.push({ kind: "bench", variant: "stone", x: HALF_X - 96, y: HALF_Y + 98, s: 2, withHeart: true });
    decorItems.push({ kind: "bench", variant: "stone", x: HALF_X + 96, y: HALF_Y + 98, s: 2, withHeart: true });

    // 5. РАЗНООБРАЗНАЯ ГОРОДСКАЯ ЗАСТРОЙКА (реалистичный масштаб s=3: 1-й этаж выше персонажей, крупные пекарня, дома и 5-этажки!)
    const townBuildings = [
      // Зимнее Медведево (NW)
      { kind: "midrise5", x: 350, y: 465, s: 3, style: "panel", winter: true },
      { kind: "townhouse2", x: 1520, y: 485, s: 3, style: "sage", winter: true },
      { kind: "house", x: 1410, y: 885, s: 3, roof: "blue", winter: true },
      { kind: "midrise5", x: 1710, y: 870, s: 3, style: "slate", winter: true },
      { kind: "gazebo", x: 740, y: 885, s: 2.6, winter: true },
      { kind: "kiosk", x: 1140, y: 1155, s: 3, kioskKind: "coffee" },
      { kind: "notice_board", x: 1240, y: 558, s: 2.2, winter: true },
      { kind: "year_sign", x: 1090, y: 562, s: 2.2, text: String((data && data.meta && data.meta.year) || 2026) },

      // Весенний луг и улочки (NE)
      { kind: "kiosk", x: 2140, y: 525, s: 3, kioskKind: "flowers" },
      { kind: "townhouse2", x: 2600, y: 470, s: 3, style: "ochre", winter: false },
      { kind: "midrise5", x: 3480, y: 480, s: 3, style: "brick", winter: false },
      { kind: "house", x: 2320, y: 975, s: 3, roof: "orange", winter: false },
      { kind: "gazebo", x: 3160, y: 990, s: 2.6, winter: false },
      { kind: "townhouse2", x: 3540, y: 1115, s: 3, style: "sage", winter: false },
      { kind: "notice_board", x: 2050, y: 725, s: 2.2, winter: false },

      // Летний Бульвар (SE)
      { kind: "kiosk", x: 2135, y: 1695, s: 3, kioskKind: "bakery" },
      { kind: "house", x: 2090, y: 2165, s: 3, roof: "green", winter: false },
      { kind: "townhouse2", x: 3060, y: 2305, s: 3, style: "ochre", winter: false },

      // Осенний квартал (SW)
      { kind: "midrise5", x: 1340, y: 1565, s: 3, style: "brick", winter: false },
      { kind: "kiosk", x: 1095, y: 1595, s: 3, kioskKind: "coffee" },
      { kind: "townhouse2", x: 470, y: 2245, s: 3, style: "terracotta", winter: false },
      { kind: "townhouse2", x: 1560, y: 2255, s: 3, style: "ochre", winter: false },
      { kind: "gazebo", x: 825, y: 2235, s: 2.6, winter: false },
      { kind: "house", x: 1755, y: 2245, s: 3, roof: "red", winter: false },
      { kind: "midrise5", x: 360, y: 1565, s: 3, style: "slate", winter: false },
    ];

    townBuildings.forEach((tb) => {
      decorItems.push(tb);
      const r = tb.kind === "midrise5" ? 155 : (tb.kind === "townhouse2" ? 125 : 100);
      reservedZones.push({ x: tb.x, y: tb.y - 24, r });
    });

    // 6. Разнообразные уличные скамейки и фонари вдоль проспектов (БЕЗ однообразного спама!)
    const streetAccents = [
      { kind: "lamp", variant: "double", x: 840, y: 582, s: 2.1 },
      { kind: "lamp", variant: "vintage", x: 1460, y: 702, s: 2.0 },
      { kind: "lamp", variant: "bollard", x: 1740, y: 584, s: 2.0 },
      { kind: "lamp", variant: "double", x: 2380, y: 702, s: 2.1 },
      { kind: "lamp", variant: "bollard", x: 3040, y: 584, s: 2.0 },
      { kind: "lamp", variant: "vintage", x: 900, y: 920, s: 2.0 },
      { kind: "lamp", variant: "double", x: 1020, y: 1540, s: 2.1 },
      { kind: "lamp", variant: "bollard", x: 2838, y: 960, s: 2.0 },
      { kind: "lamp", variant: "double", x: 2962, y: 1580, s: 2.1 },
      { kind: "bench", variant: "classic", x: 1410, y: 710, s: 2.0, withHeart: true },
      { kind: "bench", variant: "iron", x: 2660, y: 712, s: 2.0, withHeart: false },
      { kind: "bench", variant: "stone", x: 1030, y: 1170, s: 2.0, withHeart: false },
      { kind: "bench", variant: "iron", x: 1520, y: 1352, s: 2.0, withHeart: true },
      { kind: "bench", variant: "classic", x: 2440, y: 1352, s: 2.0, withHeart: false },
      { kind: "planter", x: 885, y: 585, s: 2.0, season: "winter" },
      { kind: "planter", x: 2210, y: 706, s: 2.0, season: "spring" },
      { kind: "planter", x: 1032, y: 1918, s: 2.0, season: "autumn" },
      { kind: "planter", x: 2050, y: 1918, s: 2.0, season: "summer" },
    ];
    streetAccents.forEach((sa) => {
      if (!isRoadAt(sa.x, sa.y, 10)) {
        decorItems.push(sa);
        reservedZones.push({ x: sa.x, y: sa.y, r: 40 });
      }
    });

    // 7. Таблички-полароиды с воспоминаниями (до 2 на месяц рядом со своим сундуком!)
    for (let i = 0; i < 12; i++) {
      const m = months[i];
      if (!m || !Array.isArray(m.memories) || !m.memories.length) continue;
      const picks = m.memories.slice(0, 2);
      const base = CHEST_COORDS[i];
      const offsets = [[-92, 16], [96, -12], [-78, -68], [82, 64], [0, -82], [0, 86]];
      picks.forEach((mem, pi) => {
        let px = base.x + (pi === 0 ? -90 : 92);
        let py = base.y + (pi === 0 ? 18 : -10);
        for (let oi = 0; oi < offsets.length; oi++) {
          const candX = clamp(base.x + offsets[(oi + pi * 2) % offsets.length][0], 210, W - 210);
          const candY = clamp(base.y + offsets[(oi + pi * 2) % offsets.length][1], 210, H - 210);
          const bad = isRoadAt(candX, candY, 22)
            || reservedZones.some((rz) => Math.hypot(candX - rz.x, candY - rz.y) < Math.min(rz.r, 95))
            || spots.some((sp) => Math.hypot(candX - sp.x, candY - sp.y) < 62);
          if (!bad) {
            px = candX;
            py = candY;
            break;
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
          place: (mem.badge || "Воспоминание").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, "").trim() || "Воспоминание",
          x: px,
          y: py,
          doorX: px,
          doorY: py + 14,
          s: i * 1000 + pi * 100,
          actionText: "Смотреть",
          radius: 48,
        });
        reservedZones.push({ x: px, y: py, r: 44 });
      });
    }

    // 8. Насыщенная природная растительность в свободных кварталах каждого из 4 районов
    const quadrants = [
      { x0: 190, x1: HALF_X - 50, y0: 190, y1: HALF_Y - 50, season: "winter", seed: 101 },
      { x0: HALF_X + 50, x1: W - 190, y0: 190, y1: HALF_Y - 50, season: "spring", seed: 202 },
      { x0: HALF_X + 50, x1: W - 190, y0: HALF_Y + 50, y1: H - 190, season: "summer", seed: 303 },
      { x0: 190, x1: HALF_X - 50, y0: HALF_Y + 50, y1: H - 190, season: "autumn", seed: 404 },
    ];
    quadrants.forEach((q) => {
      const rng = mulberry32(q.seed);
      const placed = [];
      let attempts = 0;
      const target = 62;
      while (placed.length < target && attempts < 600) {
        attempts++;
        const dx = Math.round(q.x0 + rng() * (q.x1 - q.x0));
        const dy = Math.round(q.y0 + rng() * (q.y1 - q.y0));
        if (isRoadAt(dx, dy, 40)) continue;
        let ok = true;
        for (let k = 0; k < reservedZones.length; k++) {
          if (Math.hypot(reservedZones[k].x - dx, reservedZones[k].y - dy) < reservedZones[k].r) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < placed.length; k++) {
          if (Math.hypot(placed[k].x - dx, placed[k].y - dy) < 58) { ok = false; break; }
        }
        if (!ok) continue;

        const r = rng();
        const s = q.season;
        let item;
        if (s === "winter") {
          if (r < 0.34) item = { kind: "pine", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.52) item = { kind: "birch", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.64) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "winter" };
          else if (r < 0.78) item = { kind: "snow_mound", x: dx, y: dy, s: 2 };
          else if (r < 0.87) item = { kind: "snowman", x: dx, y: dy, s: 2.1 };
          else if (r < 0.94) item = { kind: "rock", x: dx, y: dy, s: 2, winter: true };
          else item = { kind: "stump", x: dx, y: dy, s: 2, winter: true };
        } else if (s === "spring") {
          if (r < 0.28) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.44) item = { kind: "birch", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.54) item = { kind: "pine", x: dx, y: dy, s: 3, season: "spring" };
          else if (r < 0.70) item = { kind: "bush", x: dx, y: dy, s: 2, season: "spring" };
          else if (r < 0.86) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "spring" };
          else if (r < 0.94) item = { kind: "flower_bed", x: dx, y: dy, s: 2, season: "spring" };
          else item = { kind: "mailbox", x: dx, y: dy, s: 2, color: "#3f5fa8" };
        } else if (s === "summer") {
          if (r < 0.28) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.44) item = { kind: "birch", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.54) item = { kind: "pine", x: dx, y: dy, s: 3, season: "summer" };
          else if (r < 0.70) item = { kind: "bush", x: dx, y: dy, s: 2, season: "summer" };
          else if (r < 0.86) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "summer" };
          else if (r < 0.94) item = { kind: "flower_bed", x: dx, y: dy, s: 2, season: "summer" };
          else item = { kind: "log", x: dx, y: dy, s: 2, winter: false };
        } else {
          if (r < 0.28) item = { kind: "round_tree", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.46) item = { kind: "birch", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.56) item = { kind: "pine", x: dx, y: dy, s: 3, season: "autumn" };
          else if (r < 0.72) item = { kind: "bush", x: dx, y: dy, s: 2, season: "autumn" };
          else if (r < 0.86) item = { kind: "flowers", x: dx, y: dy, s: 2, season: "autumn" };
          else if (r < 0.94) item = { kind: "stump", x: dx, y: dy, s: 2, winter: false };
          else item = { kind: "log", x: dx, y: dy, s: 2, winter: false };
        }
        placed.push(item);
        decorItems.push(item);
      }
    });

    // 9. Твёрдые AABB-коллайдеры по основанию для ВСЕХ зданий (включая правую 3D-стену!), деревьев (только ствол!), табличек, сундуков, лавочек, фонарей и декора!
    const addObs = (x0, y0, x1, y1, kind) => {
      if (x1 - x0 < 6 || y1 - y0 < 5) return;
      obstacles.push({
        x0: Math.round(x0),
        y0: Math.round(y0),
        x1: Math.round(x1),
        y1: Math.round(y1),
        kind,
      });
    };

    spots.forEach((sp) => {
      if (sp.kind === "building") {
        // Включаем и фасад, и всю ширину правой объёмной 3D-стены!
        let wLeft = 132;
        let wRight = 168;
        let hBase = 84;
        if (sp.landmark === "school") { wLeft = 156; wRight = 183; hBase = 78; }
        else if (sp.landmark === "dasha_house") { wLeft = 174; wRight = 210; hBase = 84; }
        else if (sp.landmark === "gym") { wLeft = 162; wRight = 225; hBase = 82; }
        else if (sp.landmark === "kb_shop") { wLeft = 132; wRight = 174; hBase = 84; }
        addObs(sp.x - wLeft, sp.y - hBase, sp.x + wRight, sp.y, "building");
      } else if (sp.kind === "chest") {
        addObs(sp.x - 26, sp.y - 22, sp.x + 26, sp.y, "chest");
      } else if (sp.kind === "memory") {
        addObs(sp.x - 9, sp.y - 8, sp.x + 9, sp.y + 1, "photo_sign");
      } else if (sp.kind === "finale") {
        // Две деревянные колонны арки-сердца (сквозь сам проём ворот можно свободно пройти!)
        addObs(sp.x - 61, sp.y - 12, sp.x - 44, sp.y + 3, "gate_pillar");
        addObs(sp.x + 47, sp.y - 12, sp.x + 64, sp.y + 3, "gate_pillar");
      }
    });

    decorItems.forEach((it) => {
      const s = it.s || 2;
      const sc = Math.max(1, Math.round(s));
      if (it.kind === "house") {
        // Фасад [-22..+22] + правая 3D-стена [+22..+32]
        addObs(it.x - 22 * sc, it.y - 19 * sc, it.x + 32 * sc, it.y, "house");
      } else if (it.kind === "townhouse2") {
        // Фасад [-25..+25] + правая 3D-стена [+25..+36]
        addObs(it.x - 25 * sc, it.y - 23 * sc, it.x + 36 * sc, it.y, "townhouse2");
      } else if (it.kind === "midrise5") {
        // Фасад [-34..+34] + правая 3D-стена [+34..+48]
        addObs(it.x - 34 * sc, it.y - 26 * sc, it.x + 48 * sc, it.y, "midrise5");
      } else if (it.kind === "kiosk") {
        // Фасад [-22..+22] + правая 3D-стена [+22..+32] (исключает заезд в бок магазина!)
        addObs(it.x - 22 * sc, it.y - 20 * sc, it.x + 32 * sc, it.y, "kiosk");
      } else if (it.kind === "yasnaya_tower") {
        // Фасад [-32..+32] + правая 3D-стена [+32..+46]
        addObs(it.x - 32 * sc, it.y - 26 * sc, it.x + 46 * sc, it.y, "tower");
        if ((it.variant || 0) === 0) {
          addObs(it.x - 25 * sc, it.y - 2, it.x - 9 * sc, it.y + 3 * sc, "bench");
        }
      } else if (it.kind === "gazebo") {
        addObs(it.x - 19 * s, it.y - 14 * s, it.x + 19 * s, it.y, "gazebo");
      } else if (it.kind === "pond") {
        addObs(it.x - 31 * s, it.y - 13 * s, it.x + 31 * s, it.y + 12 * s, "pond");
      } else if (it.kind === "park_fountain") {
        addObs(it.x - 24 * s, it.y - 7 * s, it.x + 24 * s, it.y + 7 * s, "fountain");
      } else if (it.kind === "playground") {
        addObs(it.x - 23 * s, it.y - 10 * s, it.x + 23 * s, it.y + 5 * s, "playground");
      } else if (it.kind === "pergola") {
        addObs(it.x - 24 * s, it.y - 11 * s, it.x + 24 * s, it.y, "pergola");
      } else if (it.kind === "bus_stop") {
        addObs(it.x - 25 * s, it.y - 12 * s, it.x + 26 * s, it.y, "bus_stop");
      } else if (it.kind === "bus30") {
        addObs(it.x - 34 * s, it.y - 11 * s, it.x + 33 * s, it.y, "bus30");
      } else if (it.kind === "bench" || it.kind === "boulevard_bench") {
        const bHalf = (it.kind === "boulevard_bench" || it.variant === "boulevard") ? 14 : 11;
        addObs(it.x - bHalf * s, it.y - 5 * s, it.x + bHalf * s, it.y, "bench");
      } else if (it.kind === "birch") {
        // Только ствол у земли — за крону дерева можно свободно заходить!
        addObs(it.x - 10, it.y - 10, it.x + 10, it.y + 1, "tree_trunk");
      } else if (it.kind === "pine" || it.kind === "round_tree") {
        addObs(it.x - 12, it.y - 11, it.x + 12, it.y + 1, "tree_trunk");
      } else if (it.kind === "bush") {
        addObs(it.x - 13, it.y - 8, it.x + 13, it.y + 1, "bush");
      } else if (it.kind === "lamp" || it.kind === "l_lamp") {
        addObs(it.x - 6, it.y - 6, it.x + 6, it.y + 1, "lamp");
      } else if (it.kind === "year_sign") {
        addObs(it.x - 11, it.y - 7, it.x + 11, it.y + 1, "sign");
      } else if (it.kind === "notice_board") {
        addObs(it.x - 17, it.y - 7, it.x + 17, it.y + 1, "sign");
      } else if (it.kind === "mailbox") {
        addObs(it.x - 6, it.y - 6, it.x + 6, it.y + 1, "sign");
      } else if (it.kind === "flower_bed") {
        addObs(it.x - 23, it.y - 10, it.x + 23, it.y + 1, "flower_bed");
      } else if (it.kind === "planter") {
        addObs(it.x - 5 * s, it.y - 5 * s, it.x + 5 * s, it.y + 1, "planter");
      } else if (it.kind === "snowman") {
        addObs(it.x - 13, it.y - 9, it.x + 13, it.y + 1, "snowman");
      } else if (it.kind === "rock") {
        addObs(it.x - 13, it.y - 7, it.x + 13, it.y + 1, "rock");
      } else if (it.kind === "stump") {
        addObs(it.x - 11, it.y - 7, it.x + 11, it.y + 1, "stump");
      } else if (it.kind === "log") {
        addObs(it.x - 21, it.y - 8, it.x + 21, it.y + 1, "log");
      }
    });

    // 10. ДЕЛАЕМ ВЕСЬ МИР ЖИВЫМ И ИНТЕРАКТИВНЫМ: вход в «Кофе с собой», «Пекарню», «Цветы» + взаимодействие со всеми объектами!
    let wiSeq = 0;
    decorItems.forEach((it) => {
      wiSeq++;
      if (it.kind === "kiosk") {
        const kType = it.kioskKind || "coffee";
        const lm = kType === "bakery" ? "bakery_shop" : (kType === "flowers" ? "flower_shop" : "coffee_shop");
        const lbl = kType === "bakery" ? "Пекарня" : (kType === "flowers" ? "Цветы" : "Кофе с собой");
        const plc = kType === "bakery"
          ? "Тёплые круассаны, синнабоны и чай"
          : (kType === "flowers" ? "Оранжерея пионов и роз для Даши" : "Горячий раф, какао и столик у окна");
        spots.push({
          id: `b-pavilion-${wiSeq}`,
          kind: "building",
          isPavilion: true,
          landmark: lm,
          monthIdx: monthAt(it.x, it.y),
          label: lbl,
          place: plc,
          x: it.x,
          y: it.y,
          doorX: it.x - 42,
          doorY: it.y + 24,
          s: 0,
          actionText: "Зайти",
          radius: 74,
        });
      } else if (it.kind === "bench" || it.kind === "boulevard_bench") {
        spots.push({
          id: `wi-bench-${wiSeq}`,
          kind: "world_interact",
          interactKind: "bench",
          label: "Уютная лавочка",
          place: "Посидеть вдвоём в обнимку",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 2,
          actionText: "Присесть",
          radius: 58,
        });
      } else if (it.kind === "yasnaya_tower" && (it.variant || 0) === 0) {
        spots.push({
          id: `wi-pinkbench-${wiSeq}`,
          kind: "world_interact",
          interactKind: "bench",
          label: "Розовая лавочка",
          place: "Фирменная лавочка с сердечками у Ясной поляны",
          x: it.x - 51,
          y: it.y + 4,
          doorX: it.x - 51,
          doorY: it.y + 24,
          seatX: it.x - 51,
          seatY: it.y + 8,
          actionText: "Присесть",
          radius: 60,
        });
      } else if (it.kind === "gazebo") {
        spots.push({
          id: `wi-gazebo-${wiSeq}`,
          kind: "world_interact",
          interactKind: "gazebo",
          label: "Уютная беседка",
          place: "Обняться и потанцевать под фонариком",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 24,
          seatX: it.x,
          seatY: it.y - 2,
          actionText: "В беседку",
          radius: 68,
        });
      } else if (it.kind === "pergola") {
        spots.push({
          id: `wi-pergola-${wiSeq}`,
          kind: "world_interact",
          interactKind: "pergola",
          label: "Пергола-качели",
          place: "Покачаться вдвоём в тени бульвара",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 22,
          seatX: it.x,
          seatY: it.y + 1,
          actionText: "Покачаться",
          radius: 68,
        });
      } else if (it.kind === "playground") {
        spots.push({
          id: `wi-playground-${wiSeq}`,
          kind: "world_interact",
          interactKind: "playground",
          label: "Парковые качели",
          place: "Покачаться на детской площадке",
          x: it.x + 26,
          y: it.y,
          doorX: it.x + 26,
          doorY: it.y + 24,
          seatX: it.x + 26,
          seatY: it.y + 2,
          actionText: "Кататься",
          radius: 72,
        });
      } else if (it.kind === "park_fountain") {
        spots.push({
          id: `wi-fountain-${wiSeq}`,
          kind: "world_interact",
          interactKind: "fountain",
          label: "Фонтан на бульваре",
          place: "Бросить монетку и загадать желание",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 44,
          seatX: it.x,
          seatY: it.y + 38,
          actionText: "Желание",
          radius: 82,
        });
      } else if (it.kind === "snowman") {
        spots.push({
          id: `wi-snowman-${wiSeq}`,
          kind: "world_interact",
          interactKind: "snowman",
          label: "Снеговик",
          place: "Поправить шарфик и поиграть в снежки",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 12,
          actionText: "Снежки",
          radius: 56,
        });
      } else if (it.kind === "flower_bed") {
        spots.push({
          id: `wi-flowers-${wiSeq}`,
          kind: "world_interact",
          interactKind: "flower_bed",
          label: "Клумба цветов",
          place: "Сорвать цветочек Даше в волосы",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 12,
          actionText: "Цветочек",
          radius: 54,
        });
      } else if (it.kind === "log") {
        spots.push({
          id: `wi-log-${wiSeq}`,
          kind: "world_interact",
          interactKind: "log",
          label: "Лесное брёвнышко",
          place: "Присесть послушать ветер в кронах",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 16,
          seatX: it.x,
          seatY: it.y + 3,
          actionText: "Присесть",
          radius: 54,
        });
      } else if (it.kind === "notice_board") {
        spots.push({
          id: `wi-board-${wiSeq}`,
          kind: "world_interact",
          interactKind: "notice_board",
          label: "Доска объявлений",
          place: "Почитать записки и объявления",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 14,
          actionText: "Читать",
          radius: 56,
        });
      } else if (it.kind === "bus30") {
        spots.push({
          id: `wi-bus30-${wiSeq}`,
          kind: "world_interact",
          interactKind: "bus30",
          label: "Маршрутка №30",
          place: "Доехать до Медведево или дома Даши",
          x: it.x,
          y: it.y,
          doorX: it.x - 10,
          doorY: it.y + 24,
          seatX: it.x - 10,
          seatY: it.y + 16,
          actionText: "Сесть в 30-ю",
          radius: 70,
        });
      } else if (it.kind === "house" || it.kind === "townhouse2" || it.kind === "midrise5") {
        const isSep = storyPoints.sepHome && Math.hypot(it.x - storyPoints.sepHome.x, it.y - storyPoints.sepHome.y) < 16;
        if (!isSep) {
          spots.push({
            id: `wi-house-${wiSeq}`,
            kind: "world_interact",
            interactKind: "doorbell",
            label: it.kind === "midrise5" ? "Пятиэтажка" : (it.kind === "townhouse2" ? "Двухэтажный дом" : "Уютный домик"),
            place: "Позвонить в домофон / заглянуть в гости",
            x: it.x,
            y: it.y,
            doorX: it.x,
            doorY: it.y + 24,
            seatX: it.x,
            seatY: it.y + 16,
            actionText: "Домофон",
            radius: 58,
          });
        }
      }
    });

    initialized = true;
  }

  /* -------------------- Сезонные частицы (3 слоя параллакса Stardew Valley) -------------------- */
  const WEATHER = Array.from({ length: 78 }, (_, i) => {
    const layer = i % 3;
    return {
      x: ((i * 173.3 + layer * 41.7) % 1000) / 1000,
      y: ((i * 97.7 + layer * 63.1) % 1000) / 1000,
      layer,
      variant: i % 4,
      speed: (0.028 + (i % 5) * 0.008) * (0.72 + layer * 0.34),
      drift: (i % 2 === 0 ? 1 : -1) * (0.010 + (i % 5) * 0.004) * (0.75 + layer * 0.3),
      spin: 2.2 + (i % 4) * 0.85,
      phase: i * 1.17,
      size: layer === 2 ? 3 : 2,
    };
  });

  /* -------------------- Живописный июньский луговой пруд Stardew Valley -------------------- */
  function drawLushPond(ctx, x, y, s, season, t) {
    const PK = window.PixelKit;
    const step = s || 2.4;
    const bx = Math.round(x);
    const by = Math.round(y);
    const px = PK
      ? PK.makePx(ctx, bx, by, step)
      : (dx, dy, w, h, col) => {
          ctx.fillStyle = col;
          ctx.fillRect(
            Math.round(bx + dx * step),
            Math.round(by + dy * step),
            Math.max(1, Math.round(w * step)),
            Math.max(1, Math.round(h * step))
          );
        };
    const oval = (cx, cy, rx, ry, col) => {
      for (let dy = -ry; dy <= ry; dy++) {
        const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.3))));
        if (span >= 0) px(cx - span, cy + dy, span * 2 + 1, 1, col);
      }
    };

    const isWinter = season === "winter";
    const time = t || 0;
    oval(0, 1, 35, 18, isWinter ? "#9cb2cf" : "#3c6922");
    oval(0, 0, 34, 17, isWinter ? "#7b93b5" : "#59432d");
    oval(0, 1, 33, 16, isWinter ? "#93abc9" : "#785d41");
    oval(0, 0, 31, 15, isWinter ? "#9eb9db" : "#2b5e75");
    oval(0, 1, 30, 14, isWinter ? "#b8d0ec" : "#3a7d99");
    oval(0, 1, 27, 12, isWinter ? "#cfe3f7" : "#4a9aba");
    oval(-1, 1, 22, 9, isWinter ? "#e3f2fc" : "#5db4d4");
    oval(-3, 0, 14, 6, isWinter ? "#f2f8ff" : "#73cae6");
    if (isWinter) return;

    const wave1 = Math.round(Math.sin(time * 2.1) * 2);
    const wave2 = Math.round(Math.cos(time * 1.8 + 1.2) * 2);
    px(-14 + wave1, -5, 7, 1, "#9ee8ff");
    px(5 - wave1, 2, 8, 1, "#9ee8ff");
    px(-6 + wave2, 6, 6, 1, "#8ce0fa");
    px(12 + wave2, -5, 5, 1, "#b8f2ff");

    const pads = [
      { lx: -14, ly: 3, rx: 5, ry: 2, lotus: true, phase: 0 },
      { lx: -6, ly: 8, rx: 4, ry: 2, lotus: false, phase: 1.4 },
      { lx: 12, ly: -2, rx: 5, ry: 2, lotus: true, phase: 2.3 },
      { lx: 17, ly: 4, rx: 4, ry: 2, lotus: false, phase: 3.1 },
    ];
    pads.forEach((pd) => {
      const bob = Math.sin(time * 2.0 + pd.phase) > 0.55 ? -1 : 0;
      oval(pd.lx, pd.ly + bob, pd.rx, pd.ry, "#327d38");
      px(pd.lx - pd.rx + 1, pd.ly - 1 + bob, Math.max(2, pd.rx), 1, "#62bf54");
      if (pd.lotus) {
        const fx = pd.lx - 1;
        const fy = pd.ly - 2 + bob;
        px(fx - 2, fy, 6, 2, "#ff78a8");
        px(fx - 1, fy - 1, 4, 2, "#ffb3cf");
        px(fx, fy, 2, 1, "#ffe866");
      }
    });

    [[-28, -5, 10], [-24, -8, 12], [25, -7, 12], [28, -5, 10]].forEach(([rx, ry, h], idx) => {
      const sway = Math.round(Math.sin(time * 2.2 + idx * 0.8) * 0.75);
      px(rx, ry - h + 1, 1, h, "#3a7d32");
      px(rx + sway, ry - h, 1, 4, "#68bd4f");
      px(rx - 1 + sway, ry - h + 1, 2, 4, "#6e3f21");
    });
  }

  /* -------------------- Отрисовка объектов декора -------------------- */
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
      case "pond": drawLushPond(pctx, it.x, it.y, it.s, it.season, t); break;
      case "park_fountain": S.drawParkFountain(pctx, it.x, it.y, it.s, t); break;
      case "pergola": S.drawPergola(pctx, it.x, it.y, it.s, t); break;
      case "yasnaya_tower": S.drawYasnayaTower(pctx, it.x, it.y, it.s, it.variant || 0); break;
      case "boulevard_bench": S.drawBoulevardBench(pctx, it.x, it.y, it.s); break;
      case "l_lamp": S.drawLLamp(pctx, it.x, it.y, it.s, true); break;
      case "playground": S.drawPlayground(pctx, it.x, it.y, it.s, t); break;
      case "snowman": S.drawSnowman(pctx, it.x, it.y, it.s); break;
      case "bench":
        if (S.drawBenchVariant) S.drawBenchVariant(pctx, it.x, it.y, it.s, it.variant || "classic", it.withHeart, t);
        else S.drawBench(pctx, it.x, it.y, it.s, it.withHeart, t);
        break;
      case "house": S.drawHouseSmall(pctx, it.x, it.y, it.s, it.roof, it.winter); break;
      case "townhouse2": if (S.drawTownhouse2F) S.drawTownhouse2F(pctx, it.x, it.y, it.s, it.style, it.winter); break;
      case "midrise5": if (S.drawMidRise5F) S.drawMidRise5F(pctx, it.x, it.y, it.s, it.style, it.winter); break;
      case "kiosk": if (S.drawKiosk) S.drawKiosk(pctx, it.x, it.y, it.s, it.kioskKind, t); break;
      case "gazebo": if (S.drawGazebo) S.drawGazebo(pctx, it.x, it.y, it.s, it.winter); break;
      case "planter": if (S.drawPlanterUrn) S.drawPlanterUrn(pctx, it.x, it.y, it.s, it.season); break;
      case "notice_board": if (S.drawNoticeBoard) S.drawNoticeBoard(pctx, it.x, it.y, it.s, it.winter); break;
      case "mailbox": S.drawMailbox(pctx, it.x, it.y, it.s, it.color); break;
      case "lamp": {
        let fl = Math.sin(t * 5 + it.x * 0.05) * 0.5 + 0.5;
        if (typeof it.octLampIdx === "number") {
          const lit = Boolean(story && Array.isArray(story.octLamps) && story.octLamps.includes(it.octLampIdx));
          fl = lit ? fl : false;
        }
        if (S.drawLampVariant) S.drawLampVariant(pctx, it.x, it.y, it.s, it.variant || "vintage", fl);
        else S.drawStreetlamp(pctx, it.x, it.y, it.s, fl);
        break;
      }
      case "year_sign": S.drawYearSign(pctx, it.x, it.y, it.s); break;
      case "bus_stop": S.drawBusStop(pctx, it.x, it.y, it.s, null, t, { winter: false }); break;
      case "bus30": S.drawMarshrutka30(pctx, it.x, it.y, it.s, false, t, { moving: false, headlights: false, skipLabel: true }); break;
      default: break;
    }
  }

  /* -------------------- Основной рендер открытого 2D-мира -------------------- */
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

    // 1. Видимые 2D-чанки (640×640)
    const cx0 = Math.max(0, Math.floor((snapCamX - 32) / CHUNK_SIZE));
    const cx1 = Math.min(CHUNKS_X - 1, Math.floor((snapCamX + vw + 32) / CHUNK_SIZE));
    const cy0 = Math.max(0, Math.floor((snapCamY - 32) / CHUNK_SIZE));
    const cy1 = Math.min(CHUNKS_Y - 1, Math.floor((snapCamY + vh + 32) / CHUNK_SIZE));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const chCanvas = getChunk(cx, cy);
        if (!chCanvas) continue;
        pctx.drawImage(chCanvas, cx * CHUNK_SIZE, cy * CHUNK_SIZE, chCanvas.width * 2, chCanvas.height * 2);
      }
    }

    const padX = 280;
    const padY = 440; // запас по высоте для высокой 9-этажки К&Б!
    const minX = snapCamX - padX;
    const maxX = snapCamX + vw + padX;
    const minY = snapCamY - 160;
    const maxY = snapCamY + vh + padY;
    const renderList = [];
    const story = o.story || null;

    // 2. Плоский водоём пруда до Y-сортировки, а ВСЕ объёмные объекты (включая каменный фонтан!) — строго в renderList по нижней точке основания!
    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX || it.y < minY || it.y > maxY) continue;
      if (it.kind === "pond") {
        drawDecorItem(pctx, it, t, story);
      } else {
        let sortY = it.y;
        if (it.kind === "park_fountain") sortY = it.y + Math.round(7 * (it.s || 2.1));
        else if (it.kind === "playground") sortY = it.y + Math.round(5 * (it.s || 2.1));
        else if (it.kind === "birch" || it.kind === "pine" || it.kind === "round_tree") sortY = it.y + 1;
        renderList.push({ x: it.x, y: sortY, draw: (c) => drawDecorItem(c, it, t, story) });
      }
    }

    // Мартовские цветочки (пока не собраны)
    if (S && S.drawTrailFlower && storyPoints.flowers.length) {
      const picked = (story && Array.isArray(story.flowers)) ? story.flowers : [];
      storyPoints.flowers.forEach((fl) => {
        if (fl.x < minX || fl.x > maxX || fl.y < minY || fl.y > maxY || picked.includes(fl.id)) return;
        renderList.push({
          x: fl.x,
          y: fl.y,
          draw: (c) => S.drawTrailFlower(c, fl.x, fl.y, 2.4, t, fl.colorIdx),
        });
      });
    }

    // 3. Золотой пунктирный маячок-путь к выбранной цели на карте
    if (o.waypoint && typeof o.waypoint.x === "number" && typeof o.waypoint.y === "number") {
      const wp = o.waypoint;
      const pulse = 1 + Math.round(Math.sin(t * 6) * 2);
      pctx.fillStyle = "rgba(255, 224, 102, 0.35)";
      pctx.fillRect(Math.round(wp.x / 2) * 2 - 14 - pulse, Math.round(wp.y / 2) * 2 - 8, 28 + pulse * 2, 16);
      pctx.fillStyle = "#ffe066";
      pctx.fillRect(Math.round(wp.x / 2) * 2 - 8, Math.round(wp.y / 2) * 2 - 4, 16, 8);
    }

    // 4. Споты (сундуки, здания, фото-таблички, события, финальные ворота)
    const opened = o.openedChests || new Set();
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY) continue;
      if (sp.kind === "chest") {
        const isOpen = opened.has(sp.monthIdx);
        const isNext = o.nearSpotId === sp.id;
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => S.drawChest(c, sp.x, sp.y, 3, { open: isOpen, glow: isNext || !isOpen, locked: false, t }),
        });
      } else if (sp.kind === "building") {
        const bSeason = seasonAt(sp.x, sp.y);
        const doorAnim = (o.openDoor && o.openDoor.id === sp.id) ? o.openDoor.progress : 0;
        if (sp.isPavilion) {
          if (doorAnim > 0.02 && S.drawBuildingOpenDoor) {
            renderList.push({
              x: sp.x,
              y: sp.y + 0.1,
              draw: (c) => S.drawBuildingOpenDoor(c, sp.landmark, sp.x, sp.y, 3, doorAnim),
            });
          }
        } else {
          renderList.push({
            x: sp.x,
            y: sp.y,
            draw: (c) => {
              S.drawLandmark(c, sp.landmark, sp.x, sp.y, 3, t, bSeason);
              if (doorAnim > 0.02 && S.drawBuildingOpenDoor) {
                S.drawBuildingOpenDoor(c, sp.landmark, sp.x, sp.y, 3, doorAnim);
              }
            },
          });
        }
      } else if (sp.kind === "memory") {
        const img = getThumbImage(sp.thumbSrc);
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => S.drawPhotoSign(c, sp.x, sp.y, 2, img),
        });
      } else if (sp.kind === "story") {
        if (sp.storyId === "bonya" && !(story && story.bonya) && S.drawPuppy) {
          // Боня весело гуляет по весенней полянке ещё до того, как её погладят!
          const ang = t * 1.15;
          const bx = Math.round(sp.x + Math.cos(ang) * 26);
          const by = Math.round(sp.y + Math.sin(ang) * 14);
          const vx = -Math.sin(ang);
          const vy = Math.cos(ang) * 0.55;
          const bDir = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? "left" : "right") : (vy < 0 ? "up" : "down");
          renderList.push({
            x: bx,
            y: by,
            draw: (c) => S.drawPuppy(c, bx, by, 2.8, t, { dir: bDir, moving: true, phase: t * 12 }),
          });
        } else if (sp.storyId === "july_bench" && story && story.july === 2) {
          renderList.push({
            x: sp.x,
            y: sp.y - 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 5) * 3);
              S.drawPixelHeart(c, sp.x - 8, sp.y - 42 + bob, 2, "#ff4d6d", "#ffe07d");
            },
          });
        } else if (sp.storyId === "pond" && !(story && story.pond)) {
          renderList.push({
            x: sp.x,
            y: sp.y + 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 4.5) * 2);
              S.drawPixelHeart(c, sp.x - 6, sp.y - 36 + bob, 2, "#ff5c8a", "#fff0f3");
            },
          });
        } else if (sp.storyId === "sep_home" && !(story && story.sep)) {
          renderList.push({
            x: sp.x,
            y: sp.y + 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 4.5) * 2);
              S.drawPixelHeart(c, sp.x - 6, sp.y - 106 + bob, 2, "#ffe066", "#ffffff");
            },
          });
        }
      } else if (sp.kind === "finale") {
        renderList.push({
          x: sp.x,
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

  /* -------------------- Подписи 1:1 (CrispText) и сезонные частицы -------------------- */
  function drawOverlay(ctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const CT = (!o.skipCrispText && window.CrispText) ? window.CrispText : null;
    const story = o.story || null;
    const snapCamX = Math.floor(camX / 2) * 2;
    const snapCamY = Math.floor(camY / 2) * 2;
    const minX = snapCamX - 200;
    const maxX = snapCamX + vw + 200;
    const minY = snapCamY - 120;
    const maxY = snapCamY + vh + 420;

    const putLabel = (wx, wy, text, color, size) => {
      if (CT) {
        CT.label(wx, wy, text, { color: color || "#ffffff", size: size || 12, outline: "#261a14" });
      }
    };

    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX || it.y < minY || it.y > maxY) continue;
      if (it.kind === "year_sign") {
        putLabel(it.x, it.y - 31, it.text || "2026", "#ffe89e", 12);
      } else if (it.kind === "yasnaya_tower" && (it.variant || 0) === 0) {
        putLabel(it.x, it.y - 242, "Ясная поляна", "#ffe4a8", 12);
      } else if (it.kind === "park_fountain") {
        putLabel(it.x, it.y + 42, "Бульвар 75-летия Победы", "#eef8ff", 12);
      } else if (it.kind === "kiosk") {
        const kLbl = it.kioskKind === "flowers" ? "Цветы" : (it.kioskKind === "bakery" ? "Пекарня" : "Кофе с собой");
        putLabel(it.x, it.y - 126, kLbl, "#fff1c7", 12);
      }
    }

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY) continue;
      const isNear = o.nearSpotId === sp.id;
      if (sp.kind === "chest") {
        putLabel(sp.x, sp.y + 22, sp.label, isNear ? "#ffe066" : "#f5f4f0", 12);
      } else if (sp.kind === "building" && !sp.isPavilion) {
        const topOff = sp.landmark === "kb_shop"
          ? 395
          : (sp.landmark === "dasha_house" ? 282 : (sp.landmark === "gym" ? 246 : 238));
        const hudTopPad = Math.round(Math.max(28, Math.min(31, vh * 0.088)));
        const by = Math.max(snapCamY + hudTopPad, Math.round(sp.y - topOff));
        const boxX = sp.landmark === "gym" ? (sp.x - 54) : sp.x;
        if (CT) {
          if (sp.landmark === "kb_shop" && by + 32 < sp.y - 76) {
            CT.label(sp.x - 16, sp.y - 72, "Красное", { color: "#e02a2a", size: 12, outline: "#3a0d0d", align: "right" });
            CT.label(sp.x - 14, sp.y - 72, "&Белое", { color: "#f2f0ec", size: 12, outline: "#2b2b2b", align: "left" });
          } else if (sp.landmark === "gym") {
            // На самой правой башне уже сияет настоящий графический логотип «Астрон» со звездой!
            if (by + 30 < sp.y - 144) {
              CT.label(sp.x - 54, sp.y - 139, "фитнес-клуб", { color: "#fff5d6", size: 12, outline: "#5c1218" });
            }
          }
          CT.box(boxX, by, sp.label, sp.place, isNear);
        }
      } else if (sp.kind === "story") {
        const showLbl =
          (sp.storyId === "bonya" && !(story && story.bonya))
          || (sp.storyId === "pond" && !(story && story.pond))
          || (sp.storyId === "july_bench" && story && story.july === 2)
          || (sp.storyId === "sep_home" && !(story && story.sep));
        if (showLbl) {
          const ly = sp.storyId === "sep_home" ? sp.y - 164 : sp.y - 44;
          putLabel(sp.x, ly, sp.label, isNear ? "#ffe066" : "#fff5db", 12);
        }
      } else if (sp.kind === "finale") {
        putLabel(sp.x, sp.y + 28, sp.label, "#ffe066", 12);
      }
    }

    // Экранный компас-указатель на выбранную в Дневнике цель, если она за пределами экрана!
    if (o.waypoint && typeof o.waypoint.x === "number" && typeof o.waypoint.y === "number") {
      const wx = o.waypoint.x;
      const wy = o.waypoint.y;
      const sx = wx - snapCamX;
      const sy = wy - snapCamY;
      if (sx < 36 || sx > vw - 36 || sy < 48 || sy > vh - 56) {
        const ang = Math.atan2(sy - vh / 2, sx - vw / 2);
        const rx = vw / 2 - 64;
        const ry = vh / 2 - 86;
        const scale = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(ang))), ry / Math.max(0.001, Math.abs(Math.sin(ang))));
        const ax = Math.round((vw / 2 + Math.cos(ang) * scale) / 2) * 2;
        const ay = Math.round((vh / 2 + Math.sin(ang) * scale) / 2) * 2;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = "#261a14";
        ctx.fillRect(-10, -8, 20, 16);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(-8, -6, 12, 12);
        ctx.fillRect(4, -4, 4, 8);
        ctx.fillRect(8, -2, 4, 4);
        ctx.restore();
        if (CT && o.waypoint.label) {
          const distM = Math.round(Math.hypot(wx - (snapCamX + vw / 2), wy - (snapCamY + vh / 2)) / 10);
          CT.label(snapCamX + ax, snapCamY + ay + 20, `${o.waypoint.label} (${distM}м)`, { color: "#ffe066", size: 12, outline: "#261a14" });
        }
      }
    }

    // Атмосферные сезонные частицы по текущему району камеры
    const curSeason = seasonAt(snapCamX + vw / 2, snapCamY + vh / 2);
    const camPar = 0.00024;
    WEATHER.forEach((p) => {
      const parScale = 0.45 + p.layer * 0.35;
      const swayAmp = curSeason === "autumn" ? 0.026 : (curSeason === "spring" ? 0.022 : 0.015);
      const camShiftX = -(snapCamX * camPar * parScale);
      const camShiftY = -(snapCamY * camPar * parScale);
      const fx = ((((p.x + camShiftX + t * p.drift + Math.sin(t * (1.15 + p.layer * 0.25) + p.phase) * swayAmp) % 1) + 1) % 1);
      const fy = curSeason === "summer"
        ? ((((p.y + camShiftY - t * p.speed * 0.36 + Math.cos(t * 1.35 + p.phase) * 0.024) % 1) + 1) % 1)
        : ((((p.y + camShiftY + t * p.speed) % 1) + 1) % 1);
      const sx = Math.round((fx * vw) / 2) * 2;
      const sy = Math.round((fy * vh) / 2) * 2;
      const spinFrame = Math.floor(t * p.spin + p.phase) & 3;

      if (curSeason === "winter") {
        if (p.layer === 0) {
          ctx.fillStyle = "rgba(216, 232, 252, 0.54)";
          ctx.fillRect(sx, sy, 2, 2);
        } else if (p.layer === 1) {
          ctx.fillStyle = "rgba(235, 245, 255, 0.80)";
          ctx.fillRect(sx, sy, 3, 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.fillRect(sx, sy, 2, 2);
        } else {
          ctx.fillStyle = "rgba(206, 228, 255, 0.78)";
          ctx.fillRect(sx - 2, sy, 6, 2);
          ctx.fillRect(sx, sy - 2, 2, 6);
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.fillRect(sx, sy, 2, 2);
        }
      } else if (curSeason === "spring") {
        const cMain = p.variant % 2 === 0 ? "rgba(255, 168, 198, 0.88)" : "rgba(255, 196, 216, 0.86)";
        const cHi = "rgba(255, 246, 250, 0.92)";
        ctx.fillStyle = cMain;
        ctx.fillRect(sx, sy, spinFrame % 2 ? 4 : 3, 2);
        ctx.fillStyle = cHi;
        ctx.fillRect(sx + 1, sy - 1, 2, 1);
      } else if (curSeason === "summer") {
        if (p.variant < 2) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.9 + p.phase);
          const glow = pulse * pulse;
          if (glow > 0.14) {
            ctx.fillStyle = `rgba(255, 232, 110, ${(glow * 0.34).toFixed(2)})`;
            ctx.fillRect(sx - 2, sy, 6, 2);
            ctx.fillRect(sx, sy - 2, 2, 6);
            ctx.fillStyle = `rgba(255, 244, 156, ${(0.35 + glow * 0.6).toFixed(2)})`;
            ctx.fillRect(sx, sy, 2, 2);
          }
        } else {
          const moteA = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.9 + p.phase));
          ctx.fillStyle = `rgba(255, 246, 196, ${moteA.toFixed(2)})`;
          ctx.fillRect(sx, sy, 2, 2);
        }
      } else {
        const cDark = p.variant === 1 ? "rgba(212, 114, 26, 0.90)" : "rgba(204, 68, 30, 0.90)";
        const cLight = p.variant >= 2 ? "rgba(255, 224, 88, 0.92)" : "rgba(245, 132, 48, 0.92)";
        ctx.fillStyle = cDark;
        ctx.fillRect(sx, sy, 4, 2);
        ctx.fillStyle = cLight;
        ctx.fillRect(sx + 1, sy - 1, 2, 2);
      }
    });
  }

  /* -------------------- Пиксельная мини-карта открытого города -------------------- */
  function drawMinimap(ctx, mw, mh, info) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const sx = mw / W;
    const sy = mh / H;
    ctx.imageSmoothingEnabled = false;
    // 4 сезонных района (Весна — светло-салатовая с сакурой, Лето — глубокий изумруд!)
    ctx.fillStyle = "#dce8f7"; ctx.fillRect(0, 0, mw / 2, mh / 2);
    ctx.fillStyle = "#a6db63"; ctx.fillRect(mw / 2, 0, mw / 2, mh / 2);
    ctx.fillStyle = "#428a30"; ctx.fillRect(mw / 2, mh / 2, mw / 2, mh / 2);
    ctx.fillStyle = "#d99b43"; ctx.fillRect(0, mh / 2, mw / 2, mh / 2);

    // Сетка улиц и бульвар
    ctx.fillStyle = "rgba(245, 238, 220, 0.85)";
    ctx.fillRect(Math.round(240 * sx), Math.round(640 * sy) - 2, Math.round((W - 480) * sx), 4);
    ctx.fillRect(Math.round(240 * sx), Math.round(1280 * sy) - 2, Math.round((W - 480) * sx), 4);
    ctx.fillRect(Math.round(240 * sx), Math.round(1980 * sy) - 2, Math.round((BLVD_X0 - 220) * sx), 4);
    [960, 1920, 2900].forEach((ax) => {
      ctx.fillRect(Math.round(ax * sx) - 2, Math.round(240 * sy), 4, Math.round((H - 480) * sy));
    });
    // Изогнутый бульвар 75-летия Победы
    ctx.fillStyle = "#d98c6c";
    for (let bx = BLVD_X0; bx <= BLVD_X1; bx += 40) {
      ctx.fillRect(Math.round(bx * sx) - 2, Math.round(blvdY(bx) * sy) - 2, 5, 5);
    }
    // Центральная площадь
    ctx.fillStyle = "#f2c94c";
    ctx.fillRect(Math.round(HALF_X * sx) - 5, Math.round(HALF_Y * sy) - 5, 10, 10);

    // Маркеры зданий и сундуков
    const opened = (info && info.opened) || new Set();
    spots.forEach((sp) => {
      const mx = Math.round(sp.x * sx);
      const my = Math.round(sp.y * sy);
      if (sp.kind === "building") {
        ctx.fillStyle = "#261a14";
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.fillStyle = sp.landmark === "kb_shop" ? "#e02a2a" : "#ff9b42";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      } else if (sp.kind === "chest") {
        ctx.fillStyle = opened.has(sp.monthIdx) ? "#63d471" : "#ffe066";
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }
    });

    // Припаркованная машина
    if (info && info.carPos && !info.driving) {
      const cx = Math.round(info.carPos.x * sx);
      const cy = Math.round(info.carPos.y * sy);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = "#c23b4a";
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }

    // Выбранная GPS-цель
    if (info && info.waypoint) {
      const gx = Math.round(info.waypoint.x * sx);
      const gy = Math.round(info.waypoint.y * sy);
      ctx.fillStyle = "#261a14";
      ctx.fillRect(gx - 4, gy - 4, 8, 8);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
    }

    // Игрок (яркая розовая точка с обводкой)
    if (info && typeof info.px === "number") {
      const px = Math.round(info.px * sx);
      const py = Math.round(info.py * sy);
      ctx.fillStyle = "#1a1420";
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }

  /* -------------------- Поиск спотов и совместимые методы -------------------- */
  function findSpotAt(wx, wy) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.kind === "building") {
        const hitBody = Math.abs(wx - sp.x) < 120 && wy < sp.y + 42 && wy > sp.y - (sp.landmark === "kb_shop" ? 320 : 175);
        const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 56;
        if (hitBody || hitDoor) return sp;
      } else if (sp.kind === "chest") {
        if (Math.hypot(wx - sp.x, wy - sp.y) < 54) return sp;
      } else if (sp.kind === "memory") {
        if (Math.abs(wx - sp.x) < 36 && wy < sp.y + 20 && wy > sp.y - 68) return sp;
      } else if (sp.kind === "story") {
        if (Math.hypot(wx - sp.x, wy - sp.y) < 62) return sp;
      } else if (sp.kind === "finale") {
        if (Math.hypot(wx - sp.x, wy - (sp.y - 24)) < 90) return sp;
      } else if (sp.kind === "world_interact") {
        if (Math.hypot(wx - sp.x, wy - (sp.y - 10)) < 50 || Math.hypot(wx - sp.doorX, wy - sp.doorY) < 44) return sp;
      }
    }
    return null;
  }

  function getChestSpot(monthIdx) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    return spots.find((sp) => sp.kind === "chest" && sp.monthIdx === monthIdx) || spots[0];
  }

  function monthAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < CHEST_COORDS.length; i++) {
      const d = Math.hypot(CHEST_COORDS[i].x - x, CHEST_COORDS[i].y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // Совместимые заглушки старого 1D API (для плавного перехода без падений)
  function yAtX(x) { return clamp(x, 0, W) >= BLVD_X0 ? blvdY(x) : 640; }
  function pointAt() { return { x: START_POS.x, y: START_POS.y, angle: 0 }; }
  function sAtX(x) { return clamp(x || 0, 0, W); }
  function nearestS(wx) { return clamp(wx || 0, 0, W); }

  window.TrailWorld = {
    openWorld: true,
    INTRO,
    CH,
    W,
    H,
    BLVD_X0,
    BLVD_X1,
    START_POS,
    CAR_START,
    get length() { return W; },
    get spots() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return spots;
    },
    get storyPoints() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return storyPoints;
    },
    getObstacles() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return obstacles;
    },
    getDecorItems() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return decorItems;
    },
    init(data) {
      for (let i = 0; i < chunkCache.length; i++) chunkCache[i] = null;
      buildSpotsAndDecor(data || window.LOVE_DATA);
    },
    yAtX,
    blvdY,
    pointAt,
    sAtX,
    nearestS,
    monthAt,
    seasonAt,
    districtAt,
    roadTypeAt,
    isRoadAt,
    getChestSpot,
    findSpotAt,
    draw,
    drawOverlay,
    drawMinimap,
  };
})();
