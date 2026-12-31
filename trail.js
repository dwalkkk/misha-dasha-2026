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

  const BLVD_X0 = 2160;
  const BLVD_X1 = 3560;

  const START_POS = { x: 1160, y: 640 };
  const CAR_START = { x: 1295, y: 622 };
  const DIARY_POS = { x: 1160, y: 696 };
  // Open passing/parking clearings. Relocated interactions must leave room
  // for both passengers to exit and use the car again.
  const DRIVE_CLEARINGS=[
    {x:2165,y:436,r:78},{x:2310,y:496,r:78},{x:2595,y:588,r:78},
    {x:1240,y:765,r:105},{x:2740,y:1865,r:95},
  ];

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

  /* -------------------- 4 открытых сезонных района с органичными границами -------------------- */
  const SEASON_NAMES = ["winter", "spring", "autumn", "summer"];
  function seasonAxes(x, y) {
    const waveX = Math.sin(y / 370) * 82 + (smoothNoise(x / 130, y / 130) - 0.5) * 180 + (smoothNoise(x / 48, y / 48) - 0.5) * 42;
    const waveY = Math.sin(x / 440) * 74 + (smoothNoise(x / 130 + 37, y / 130 + 19) - 0.5) * 180 + (smoothNoise(x / 48 + 11, y / 48 + 7) - 0.5) * 42;
    // Улица у дома Даши остаётся зимней до подхода к большой дороге, а
    // перенос границы плавно затухает в соседних кварталах, не меняя маршрутов.
    const porchReach = clamp(1 - Math.abs(x - 580) / 420, 0, 1);
    const porchSnow = 132 * porchReach * porchReach * (3 - 2 * porchReach);
    return {
      east: x + clamp(waveX, -155, 155) - HALF_X,
      south: y + clamp(waveY, -145, 145) - HALF_Y - porchSnow,
    };
  }

  function seasonId(east, south) {
    return (east >= 0 ? 1 : 0) | (south >= 0 ? 2 : 0);
  }

  function seasonAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    const a = seasonAxes(x, y);
    return SEASON_NAMES[seasonId(a.east, a.south)];
  }

  // Smooth continuous 0..1 seasonal weight with organic noise feathering across district borders
  function seasonWeightAt(wx, wy, season, halfBand) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    const hb = halfBand > 0 ? halfBand : 160;
    const a = seasonAxes(x, y);
    const wiggle = (smoothNoise(x / 115 + 31, y / 115 - 47) - 0.5) * Math.min(72, hb * 0.42);
    const e = a.east + wiggle;
    const s = a.south - wiggle * 0.85;
    const signed =
      season === "winter" ? Math.min(-e, -s)
      : season === "spring" ? Math.min(e, -s)
      : season === "summer" ? Math.min(-e, s)
      : Math.min(e, s);
    const u = clamp((signed + hb) / (hb * 2), 0, 1);
    return u * u * (3 - 2 * u);
  }

  // Полоска перехода рисуется из маленьких устойчивых по миру островков.
  // Один алгоритм у земли и дороги: на границе чанка фаза не сбрасывается.
  function terrainSeasonId(x, y) {
    const a = seasonAxes(x, y);
    if (Math.abs(a.east) >= 26 && Math.abs(a.south) >= 26) return seasonId(a.east, a.south);
    const cx = Math.floor(x / 4);
    const cy = Math.floor(y / 4);
    const speck = (hash2(cx + 68, cy - 35) - 0.5) * 12;
    const east = a.east + (smoothNoise(x / 24 + 70, y / 24 - 95) - 0.5) * 34 + speck;
    const south = a.south + (smoothNoise(x / 25 - 91, y / 25 + 32) - 0.5) * 34 - speck;
    return seasonId(east, south);
  }

  function districtAt(wx, wy) {
    if (Math.hypot(wx - HALF_X, wy - HALF_Y) < 210) {
      return { id: "center", name: "Центральная площадь 2026", season: seasonAt(wx, wy) };
    }
    const s = seasonAt(wx, wy);
    if (s === "winter") return { id: "winter", name: "Зимнее Медведево", season: "winter" };
    if (s === "spring") return { id: "spring", name: "Весенний луг и ручей", season: "spring" };
    if (s === "summer") return { id: "summer", name: "Бульвар «Ясная поляна»", season: "summer" };
    return { id: "autumn", name: "Осенний квартал", season: "autumn" };
  }

  /* -------------------- Органичная сеть изогнутых дорог, тропинок, ручья и мостиков -------------------- */
  function smin(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  }

  function blvdY(wx) {
    const u = clamp((wx - BLVD_X0) / (BLVD_X1 - BLVD_X0), 0, 1);
    return 1980 - Math.round(165 * Math.sin(u * Math.PI * 0.82));
  }

  function northRoadY(wx) {
    return 638 + 36 * Math.sin((wx - 1180) / 310) - 22 * Math.sin((wx - 2180) / 240);
  }

  function midRoadY(wx) {
    const dx = wx - HALF_X;
    if (dx >= 0) {
      const t = 1 - Math.exp(-((dx / 240) * (dx / 240)));
      return HALF_Y - 62 * t + 16 * Math.sin(dx / 260) * t;
    }
    return HALF_Y + 26 * Math.sin(dx / 380) + 14 * Math.sin(dx / 220) * (1 - Math.exp(-((dx / 320) * (dx / 320))));
  }

  function southRoadY(wx) {
    const t = clamp((BLVD_X0 - wx) / 1840, 0, 1);
    return 1980 + 46 * Math.sin(t * Math.PI * 1.55) - 24 * Math.sin(t * Math.PI * 0.85);
  }

  function westRoadX(wy) {
    return 962 + 52 * Math.sin((wy - 640) / 290) - 18 * Math.sin((wy - 1500) / 420);
  }

  function midRoadX(wy) {
    return HALF_X - 44 * Math.sin((wy - HALF_Y) / 290);
  }

  function eastRoadX(wy) {
    const southPull = 54 * clamp((wy - 860) / 720, 0, 1);
    return 2955 + southPull + 24 * Math.sin((wy - HALF_Y) / 310) - 12 * Math.cos((wy - 640) / 340);
  }

  // Весенний ручеёк в NE и природная заводь с кувшинками (3095, 1075)
  function brookX(wy) {
    return 3108 + 52 * Math.sin((wy - 160) / 172) - 18 * Math.cos((wy - 520) / 285);
  }

  const MAIN_BRIDGE = {
    x: Math.round(brookX(644)),
    y: Math.round(northRoadY(brookX(644))),
    halfW: 50,
    halfH: 38,
  };
  const FOOT_BRIDGE = {
    x: Math.round(brookX(905)),
    y: 905,
    halfW: 40,
    halfH: 22,
  };
  const SPRING_POOL = { x: Math.round(brookX(1068)), y: 1075, rx: 56, ry: 32 };

  function bridgeAt(wx, wy) {
    if (Math.abs(wx - MAIN_BRIDGE.x) <= MAIN_BRIDGE.halfW && Math.abs(wy - MAIN_BRIDGE.y) <= MAIN_BRIDGE.halfH) {
      return "main";
    }
    if (Math.abs(wx - FOOT_BRIDGE.x) <= FOOT_BRIDGE.halfW && Math.abs(wy - FOOT_BRIDGE.y) <= FOOT_BRIDGE.halfH) {
      return "foot";
    }
    return null;
  }

  function waterDepthAt(wx, wy) {
    // 0 = суша, (0..1] = глубина ручья/заводи
    if (bridgeAt(wx, wy)) return 0;
    if (wy >= 70 && wy <= 1072) {
      const bx = brookX(wy);
      const halfW = 19 + 5 * Math.sin(wy / 115) + (smoothNoise(wy / 65, 3.7) - 0.5) * 8;
      const dist = Math.abs(wx - bx);
      if (dist < halfW) {
        return clamp(1 - dist / halfW, 0.05, 1);
      }
    }
    // Тихая весенняя заводь в конце ручья
    const pdx = (wx - SPRING_POOL.x) / SPRING_POOL.rx;
    const pdy = (wy - SPRING_POOL.y) / SPRING_POOL.ry;
    const wob = (smoothNoise(wx / 42, wy / 42) - 0.5) * 0.18;
    const pd = Math.hypot(pdx, pdy) + wob;
    if (pd < 1) {
      return clamp(1 - pd, 0.05, 1);
    }
    return 0;
  }

  function isWaterAt(wx, wy, pad) {
    const p = pad || 0;
    if (waterDepthAt(wx, wy) > 0) return true;
    if (p <= 0) return false;
    return waterDepthAt(wx + p, wy) > 0
      || waterDepthAt(wx - p, wy) > 0
      || waterDepthAt(wx, wy + p) > 0
      || waterDepthAt(wx, wy - p) > 0;
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function distToPolyline(px, py, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return best;
  }

  // Живописные изогнутые парковые и дворовые тропинки (без прямых отрезков под линейку!)
  const PARK_FOOTPATHS = [
    // Аккуратный подход точно к главным дверям гимназии (x=577) и плавный выезд к двору западной пятиэтажки
    { hw: 20, pts: [[577, 544], [577, 588], [584, northRoadY(584)]] },
    { hw: 22, pts: [[480, northRoadY(480)], [406, 594], [334, 542], [306, 498]] },
    { hw: 18, pts: [[760, 842], [824, 844], [892, 840], [westRoadX(840), 840]] },
    // Подъезд к дому Даши (ул. Мира, 18) и кофейням
    { hw: 24, pts: [[580, 1176], [576, 1222], [592, midRoadY(592)]] },
    { hw: 18, pts: [[1098, 1178], [1106, 1224], [1124, midRoadY(1124)]] },
    { hw: 18, pts: [[1053, 1618], [1006, 1614], [westRoadX(1605), 1605]] },
    // Осенняя дорожка к дому Даши в сентябре и осенней беседке
    { hw: 22, pts: [[620, 1796], [608, 1885], [632, southRoadY(632)]] },
    { hw: 18, pts: [[825, 2260], [898, 2248], [918, 2145], [928, southRoadY(928)]] },
    // Весенняя садовая тропинка через деревянный мостик перед входом в беседку и дальше к Боне
    { hw: 17, pts: [[eastRoadX(905), 905], [3010, 908], [FOOT_BRIDGE.x, FOOT_BRIDGE.y], [3156, 926], [3154, 1026], [3225, 1038]] },
    { hw: 17, pts: [[3225, 1038], [3310, 1026], [3348, 950], [3346, 882], [3322, 760], [3268, northRoadY(3268)]] },
    { hw: 18, pts: [[2100, 548], [2138, 608], [2160, northRoadY(2160)]] },
    // Летний парковый променад вокруг июньского пруда, пергол и сухого фонтана (строго севернее крыши таунхауса!)
    { hw: 20, pts: [[2250, blvdY(2250)], [2224, 2095], [2254, 2175], [2340, 2225], [2445, 2245]] },
    { hw: 19, pts: [[2445, 2245], [2540, 2175], [2670, 2125], [2830, 2075], [3010, 2088], [3180, 2100], [3325, 2035], [3365, blvdY(3365)]] },
    // Изогнутые входные аллеи к К&Б и Астрону (ровно к стеклянным дверям входа!)
    { hw: 28, pts: [[2510, 1742], [2512, 1810], [2516, blvdY(2516)]] },
    { hw: 28, pts: [[3501, 1700], [3498, 1776], [3488, blvdY(3488)]] },
    // Короткая дорожка к пекарне
    { hw: 20, pts: [[2095, 1742], [2110, 1830], [2155, blvdY(2155)]] },
  ];

  // Возвращает тип дорожного покрытия в мировых координатах:
  // "bridge" | "plaza" | "blvd" | "blvd_curb" | "avenue" | "side" | null
  function roadTypeAt(wx, wy, skipCurbs = false) {
    // 0. Деревянные мостики через весенний ручей (проезжие для Audi RS и пешеходов!)
    if (bridgeAt(wx, wy)) return "bridge";

    // 1. Центральная площадь 2026 (1920, 1280)
    const dPlaza = Math.hypot(wx - HALF_X, wy - HALF_Y);
    if (dPlaza <= 144) return "plaza";
    if (dPlaza <= 158 && !skipCurbs) return "blvd_curb";

    // 1б. Каменный круглый сквер вокруг сухого фонтана (2830, 2075)
    const dFount = Math.hypot(wx - 2830, wy - 2075);
    if (dFount <= 78) return "plaza";
    if (dFount <= 88 && !skipCurbs) return "blvd_curb";

    // 2. Изогнутый Бульвар 75-летия Победы (лето SE) с плавным переходом с Южного проспекта и скруглённой террасой у Астрона
    let blvdDist = Infinity;
    if (wx >= BLVD_X0 - 44 && wx <= BLVD_X1 + 66) {
      const cx = clamp(wx, BLVD_X0 - 40, BLVD_X1);
      const by = blvdY(cx);
      const tIn = clamp((cx - (BLVD_X0 - 40)) / 56, 0, 1);
      const halfW = 36 + tIn * 18;
      blvdDist = Math.hypot(wx - cx, wy - by) - halfW;
    }
    // A compact paved pull-out joins the boulevard; one shared distance
    // produces the whole verge instead of drawing a second curb across the turn.
    if (wx >= 3440 && wx <= 3790 && wy >= 1768 && wy <= 1930) {
      const sx = Math.abs(wx - 3638) - 110;
      const sy = Math.abs(wy - 1852) - 34;
      const padDist = Math.hypot(Math.max(0, sx), Math.max(0, sy)) + Math.min(Math.max(sx, sy), 0) - 12;
      const accessDist = distToSegment(wx, wy, 3530, 1864, 3485, 1876) - 32;
      blvdDist = Math.min(blvdDist, padDist, accessDist);
    }
    if (blvdDist <= 0) return "blvd";
    if (blvdDist <= 10 && !skipCurbs) return "blvd_curb";

    // 3. Главные органично изогнутые улицы со скруглёнными перекрёстками (smooth-min!) и закруглёнными окончаниями
    const wob = (smoothNoise(wx / 58, wy / 58) - 0.5) * 6;
    let dRoad = 1e6;

    // Северная извилистая улица (от двора школы через старт, цветочный и мост к Боне)
    {
      const cx = clamp(wx, 480, 3450);
      const d = Math.hypot(wx - cx, wy - northRoadY(cx)) - 35;
      dRoad = Math.min(dRoad, d);
    }
    // Центральная извилистая улица (от дома Даши через Центральную площадь на восток)
    {
      const cx = clamp(wx, 380, 3460);
      const d = Math.hypot(wx - cx, wy - midRoadY(cx)) - 36;
      dRoad = smin(dRoad, d, 40);
    }
    // Южная осенняя аллея (плавно вливается в Бульвар у x = BLVD_X0)
    {
      const cx = clamp(wx, 380, BLVD_X0 + 18);
      const d = Math.hypot(wx - cx, wy - southRoadY(cx)) - 35;
      dRoad = smin(dRoad, d, 40);
    }
    // Западная улица (связывает северную, центральную и южную улицы мягкими поворотами)
    {
      const cy = clamp(wy, 625, 1985);
      const d = Math.hypot(wx - westRoadX(cy), wy - cy) - 33;
      dRoad = smin(dRoad, d, 44);
    }
    // Центральный меридиан (северная и южная дуги от площади до видовых разворотов)
    {
      const cy = clamp(wy, 330, 2220);
      const d = Math.hypot(wx - midRoadX(cy), wy - cy) - 35;
      dRoad = smin(dRoad, d, 44);
    }
    // Восточная парковая аллея (от северной дороги между башнями Ясной поляны прямо к Бульвару — без тупикового отростка на север!)
    {
      const yTop = Math.round(northRoadY(2930));
      const cy = clamp(wy, yTop, blvdY(2950));
      const d = Math.hypot(wx - eastRoadX(cy), wy - cy) - 33;
      dRoad = smin(dRoad, d, 44);
    }
    // Уютные скруглённые разворотные пятачки в концах проспектов (чтобы нигде не было тупых «обрубков»!)
    const loops = [
      [330, 502, 36],
      [3450, northRoadY(3450), 46],
      [midRoadX(330), 330, 44],
      [midRoadX(2220), 2220, 44],
      [380, southRoadY(380), 44],
    ];
    for (let i = 0; i < loops.length; i++) {
      dRoad = smin(dRoad, Math.hypot(wx - loops[i][0], wy - loops[i][1]) - loops[i][2], 24);
    }

    if (dRoad + wob <= 0) return "avenue";

    // 4. Извилистые парковые и дворовые дорожки
    for (let i = 0; i < PARK_FOOTPATHS.length; i++) {
      const fp = PARK_FOOTPATHS[i];
      if (distToPolyline(wx, wy, fp.pts) <= fp.hw + wob * 0.5) return "side";
    }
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
  let minimapBaseCanvas = null;
  let terrainAtlas = null;
  const TILE = 16;
  const VARIANTS = 16;

  function getTerrainAtlas() {
    if (terrainAtlas) return terrainAtlas;
    const PK = window.PixelKit;
    const grass = document.createElement("canvas");
    const dirt = document.createElement("canvas");
    grass.width = dirt.width = VARIANTS * TILE;
    grass.height = dirt.height = SEASON_NAMES.length * TILE;
    const g = grass.getContext("2d");
    const d = dirt.getContext("2d");
    SEASON_NAMES.forEach((season, row) => {
      const pal = PK.PAL.seasons[season];
      for (let n = 0; n < VARIANTS; n++) {
        const ax = n * TILE;
        const ay = row * TILE;
        PK.grassTile(g, ax, ay, season, 57 + 17 * n, 1);
        // Утоптанная дорога: крупные тихие пятна и редкие камешки
        // вместо одинаковых горизонтальных колей в каждом тайле.
        const rand = mulberry32((n + 11) * 1031);
        d.fillStyle = pal.pathBase;
        d.fillRect(ax, ay, TILE, TILE);
        for (let i = 0; i < 3; i++) {
          const px = ax + 1 + Math.floor(rand() * 9);
          const py = ay + 1 + Math.floor(rand() * 11);
          const w = 3 + Math.floor(rand() * 4);
          d.fillStyle = i === 1 ? pal.pathHi : pal.pathMid;
          d.globalAlpha = i === 1 ? 0.42 : 0.58;
          d.fillRect(px, py, w, 2);
          d.fillRect(px + 1, py - 1, w - 2, 1);
          d.fillRect(px + 1, py + 2, w - 2, 1);
        }
        d.globalAlpha = 1;
        if (rand() > 0.22) {
          const px = ax + 2 + Math.floor(rand() * 10);
          const py = ay + 2 + Math.floor(rand() * 9);
          d.fillStyle = pal.pathDark;
          d.globalAlpha = 0.68;
          d.fillRect(px, py + 1, 3, 1);
          d.fillStyle = pal.pathHi;
          d.fillRect(px, py, 2, 1);
          d.globalAlpha = 1;
        }
      }
    });
    terrainAtlas = { grass, dirt };
    return terrainAtlas;
  }

  // Bake blue hour into geography, not the camera. HUD, keepsakes and
  // characters retain their true colors; there is no per-frame screen filter.
  function bakeWinterDusk(ctx, x0, y0, aw, ah) {
    // Includes both the noisy seasonal border and the snowy house porch.
    if (x0 >= HALF_X + 160 || y0 >= HALF_Y + 285) return;
    ctx.save();
    ctx.fillStyle = "#2b3154";
    if (x0 + 2 * aw < HALF_X - 245 && y0 + 2 * ah < HALF_Y - 245) {
      ctx.globalAlpha = 0.30;
      ctx.fillRect(0, 0, aw, ah);
    } else {
      const tile = 6;
      for (let y = 0; y < ah; y += tile) {
        for (let x = 0; x < aw; x += tile) {
          const a = seasonAxes(x0 + 2*x + tile, y0 + 2*y + tile);
          const edge = clamp(-Math.max(a.east, a.south)/90, 0, 1);
          if (!edge) continue;
          ctx.globalAlpha = 0.30 * edge*edge*(3-2*edge);
          ctx.fillRect(x, y, tile, tile);
        }
      }
    }
    ctx.restore();
  }

  function bakeChunk(cx, cy) {
    const PK = window.PixelKit;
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

    const T = TILE;
    const SUB = 2;
    const atlas = getTerrainAtlas();
    const stoneLayers = {};
    const tileVariant = (gx, gy) => Math.floor(hash2(gx + 271, gy - 113) * VARIANTS);
    const originX = x0 / 2;
    const originY = y0 / 2;
    // Камни рисуются в мировых арт-координатах. Две половины одного
    // камня используют общий seed даже там, где их разделяют чанки.
    const stoneLayer = (name) => {
      if (stoneLayers[name]) return stoneLayers[name];
      const layer = document.createElement("canvas");
      layer.width = aw;
      layer.height = ah;
      const stone = layer.getContext("2d");
      stone.translate(-originX, -originY);
      for (let ay = 0; ay < ah; ay += T) {
        for (let ax = 0; ax < aw; ax += T) {
          PK.stonePathTile(stone, originX + ax, originY + ay, name, 23, 1);
        }
      }
      stoneLayers[name] = layer;
      return layer;
    };

    for (let ay = 0; ay < ah; ay += T) {
      for (let ax = 0; ax < aw; ax += T) {
        const wx = x0 + ax * 2 + T;
        const wy = y0 + ay * 2 + T;
        const a = seasonAxes(wx, wy);
        const base = seasonId(a.east, a.south);
        const sx0 = tileVariant((originX + ax) / T, (originY + ay) / T) * T;
        ctx.drawImage(atlas.grass, sx0, base * T, T, T, ax, ay, T, T);
        if (Math.abs(a.east) > 54 && Math.abs(a.south) > 54) continue;
        for (let sy = 0; sy < T; sy += SUB) {
          for (let sx = 0; sx < T; sx += SUB) {
            const id = terrainSeasonId(x0 + (ax + sx) * 2 + SUB, y0 + (ay + sy) * 2 + SUB);
            if (id !== base) ctx.drawImage(atlas.grass, sx0 + sx, id * T + sy, SUB, SUB, ax + sx, ay + sy, SUB, SUB);
          }
        }
      }
    }

    function drawRoadSurface(ax, ay, id, stoneSeason) {
      if (stoneSeason) {
        ctx.drawImage(stoneLayer(stoneSeason), ax, ay, 2, 2, ax, ay, 2, 2);
        return;
      }
      const gx = originX + ax;
      const gy = originY + ay;
      const srcX = tileVariant(Math.floor(gx / T), Math.floor(gy / T)) * T + gx % T;
      const srcY = id * T + gy % T;
      ctx.drawImage(atlas.dirt, srcX, srcY, 2, 2, ax, ay, 2, 2);
    }

    // 1б. Органичные природные полянки, клеверные лужайки, россыпи осенних листьев и мягкие снежные перемёты (Stardew Valley)
    for (let ay = 0; ay < ah; ay += 4) {
      const wy = y0 + ay * 2 + 4;
      for (let ax = 0; ax < aw; ax += 4) {
        const wx = x0 + ax * 2 + 4;
        const patch = smoothNoise(wx / 145 + 7.1, wy / 145 - 4.3);
        const fine = smoothNoise(wx / 42 - 3.2, wy / 42 + 8.5);
        const sName = seasonAt(wx, wy);
        if (patch > 0.65 && fine > 0.44) {
          if (sName === "spring") {
            ctx.fillStyle = fine > 0.68 ? "rgba(218, 248, 134, 0.34)" : "rgba(182, 232, 108, 0.28)";
            ctx.fillRect(ax, ay, 4, 4);
            if (fine > 0.77 && ((ax + ay) & 4) === 0) {
              ctx.fillStyle = ((ax ^ ay) & 8) ? "#ffb3d1" : "#fff08a";
              ctx.fillRect(ax + 1, ay + 1, 2, 1);
            }
          } else if (sName === "summer") {
            ctx.fillStyle = fine > 0.68 ? "rgba(116, 194, 78, 0.30)" : "rgba(50, 128, 38, 0.22)";
            ctx.fillRect(ax, ay, 4, 4);
            if (fine > 0.78 && ((ax + ay) & 4) === 0) {
              ctx.fillStyle = "#ffe675";
              ctx.fillRect(ax + 1, ay + 1, 1, 1);
            }
          } else if (sName === "autumn") {
            ctx.fillStyle = fine > 0.66 ? "rgba(232, 132, 42, 0.28)" : "rgba(186, 86, 30, 0.20)";
            ctx.fillRect(ax, ay, 4, 4);
            if (fine > 0.75 && ((ax + ay) & 4) === 0) {
              ctx.fillStyle = ((ax ^ ay) & 8) ? "#e85d2a" : "#fad45c";
              ctx.fillRect(ax + 1, ay + 1, 2, 1);
            }
          } else {
            ctx.fillStyle = fine > 0.66 ? "rgba(248, 252, 255, 0.44)" : "rgba(186, 208, 236, 0.24)";
            ctx.fillRect(ax, ay, 4, 4);
          }
        }
      }
    }

    // 1в. Весенний ручеёк и природная заводь с кувшинками (если чанк пересекает ручей)
    const hasBrook = x0 + cw > 2960 && x0 < 3260 && y0 < 1220;
    if (hasBrook) {
      for (let ay = 0; ay < ah; ay += 2) {
        const wy = y0 + ay * 2 + 2;
        for (let ax = 0; ax < aw; ax += 2) {
          const wx = x0 + ax * 2 + 2;
          if (bridgeAt(wx, wy)) continue;
          const depth = waterDepthAt(wx, wy);
          if (depth > 0) {
            if (depth < 0.19) ctx.fillStyle = "#8f7a58";
            else if (depth < 0.34) ctx.fillStyle = "#4fa4bf";
            else if (depth < 0.64) ctx.fillStyle = "#3a88a8";
            else ctx.fillStyle = "#2b6e8c";
            ctx.fillRect(ax, ay, 2, 2);
            if (depth > 0.4 && ((wx + wy) % 34) < 3 && smoothNoise(wx / 26, wy / 26) > 0.52) {
              ctx.fillStyle = "#8ee0f7";
              ctx.fillRect(ax, ay, 2, 1);
            }
          } else if (isWaterAt(wx, wy, 7)) {
            // Влажный бережок с галькой и тёмной травой
            ctx.fillStyle = ((ax + ay) & 4) ? "#6d9940" : "#80a84c";
            ctx.fillRect(ax, ay, 2, 2);
          }
        }
      }
      // Тень под деревянными мостиками прямо на воде
      [MAIN_BRIDGE, FOOT_BRIDGE].forEach((br) => {
        const bx = Math.round((br.x - x0) / 2);
        const by = Math.round((br.y + br.halfH - y0) / 2);
        if (bx + 40 < 0 || bx - 40 > aw || by + 16 < 0 || by - 16 > ah) return;
        ctx.fillStyle = "rgba(18, 24, 42, 0.26)";
        ctx.fillRect(bx - Math.round(br.halfW / 2) + 4, by, Math.round(br.halfW), 5);
      });
    }

    // 2. Органичная уличная сеть, Центральная площадь, Бульвар 75-летия Победы, парковые тропинки и мостики
    const curbTones = ["#bd7055", "#c97b5f", "#b0654b", "#c27559"];
    for (let ay = 0; ay < ah; ay += 2) {
      const wy = y0 + ay * 2 + 2;
      for (let ax = 0; ax < aw; ax += 2) {
        const wx = x0 + ax * 2 + 2;
        const rt = roadTypeAt(wx, wy);
        if (!rt) continue;
        const id = terrainSeasonId(wx, wy);
        const sName = SEASON_NAMES[id];
        if (rt === "bridge") {
          const br = bridgeAt(wx, wy) === "main" ? MAIN_BRIDGE : FOOT_BRIDGE;
          const isMain = br === MAIN_BRIDGE;
          const relX = wx - br.x;
          const relY = wy - br.y;
          const dyFromEdge = br.halfH - Math.abs(relY);
          const dxFromEdge = br.halfW - Math.abs(relX);
          if (dxFromEdge <= 5) {
            // Каменные устои моста, плавно соединяющие настил с берегом
            const st = ((wx + wy) & 8) ? "#9c9487" : "#877f73";
            ctx.fillStyle = dxFromEdge <= 2 ? "#595249" : st;
            ctx.fillRect(ax, ay, 2, 2);
          } else if (dyFromEdge <= 7) {
            // Деревянные перила и столбики мостика (тёплый дуб Stardew с 3D-бликом)
            const post = Math.abs(relX) >= br.halfW - 10 || Math.abs((relX + br.halfW) % 24) < 5;
            if (post) {
              ctx.fillStyle = dyFromEdge <= 3 ? "#8c5732" : "#4a2c18";
              ctx.fillRect(ax, ay, 2, 2);
            } else if (dyFromEdge <= 2) {
              ctx.fillStyle = "#52321b";
              ctx.fillRect(ax, ay, 2, 2);
            } else if (dyFromEdge <= 5) {
              ctx.fillStyle = "#c98f5b";
              ctx.fillRect(ax, ay, 2, 2);
            } else {
              ctx.fillStyle = "#6e4324";
              ctx.fillRect(ax, ay, 2, 2);
            }
          } else {
            // Продольный дощатый настил с перевязкой досок и поперечными балками (без эффекта «штрих-кода»!)
            const rowIdx = Math.floor((relY + br.halfH) / 8);
            const rowSeam = ((relY + br.halfH) % 8) < 2;
            const stagger = (rowIdx % 2) * 16;
            const boardLen = 32;
            const joint = ((Math.abs(relX + br.halfW + stagger)) % boardLen) < 2;
            const isRunner = isMain && (Math.abs(Math.abs(relY) - 13) <= 5);
            const tones = isRunner
              ? ["#966139", "#a36b40", "#8c5832", "#ab7346"]
              : ["#b57d4d", "#c28857", "#a87043", "#cc9362"];
            const centerGlow = Math.abs(relX) < br.halfW * 0.42;
            if (rowSeam || joint) {
              ctx.fillStyle = "#59351c";
              ctx.fillRect(ax, ay, 2, 2);
            } else {
              const bIdx = Math.abs(rowIdx * 3 + Math.floor((relX + br.halfW + stagger) / boardLen));
              ctx.fillStyle = tones[bIdx % tones.length];
              ctx.fillRect(ax, ay, 2, 2);
              if (centerGlow && ((relY + br.halfH) % 8) === 2) {
                ctx.fillStyle = "rgba(255, 232, 194, 0.16)";
                ctx.fillRect(ax, ay, 2, 1);
              }
              if (Math.abs(relX) % 24 < 2 && Math.abs(relY) > br.halfH - 11) {
                ctx.fillStyle = "#472916";
                ctx.fillRect(ax, ay, 1, 1);
              }
            }
          }
        } else if (rt === "plaza" || rt === "blvd") {
          drawRoadSurface(ax, ay, id, rt === "plaza" || sName !== "winter" ? "summer" : "winter");
          // Узорчатый медальон в центре площади 2026
          if (rt === "plaza") {
            const dP = Math.hypot(wx - HALF_X, wy - HALF_Y);
            if (Math.abs(dP - 94) < 5 || Math.abs(dP - 42) < 4) {
              ctx.fillStyle = "#c97b5f";
              ctx.fillRect(ax, ay, 2, 2);
            }
          }
        } else if (rt === "blvd_curb") {
          const approach = roadTypeAt(wx, wy, true);
          if (approach === "avenue" || approach === "side") {
            // На входах не кладём высокий бордюр поперёк пути:
            // просто продолжаем брусчатку сквера/бульвара как съезд.
            const withinPlaza = Math.hypot(wx - HALF_X, wy - HALF_Y) <= 158
              || Math.hypot(wx - 2830, wy - 2075) <= 88;
            drawRoadSurface(ax, ay, id, withinPlaza || sName !== "winter" ? "summer" : "winter");
            continue;
          }
          const blk = Math.floor((wx + wy) / 16);
          const seam = ((wx + wy) % 16) < 3;
          ctx.fillStyle = seam ? "#663729" : curbTones[Math.abs(blk) % curbTones.length];
          ctx.fillRect(ax, ay, 2, 2);
          if (!seam && (((originY + ay) >> 1) & 1) === 0) {
            ctx.fillStyle = "#e8a88e";
            ctx.fillRect(ax, ay, 2, 1);
          }
        } else if (rt === "side") {
          // Уютные парковые тропинки: светлая садовая дорожка с мелкой галькой и травинками по краям
          drawRoadSurface(ax, ay, id, sName === "winter" ? "winter" : null);
          const edge = !roadTypeAt(wx - 4, wy) || !roadTypeAt(wx + 4, wy) || !roadTypeAt(wx, wy - 4) || !roadTypeAt(wx, wy + 4);
          if (edge && smoothNoise(wx / 14, wy / 14) > 0.55) {
            ctx.fillStyle = sName === "winter" ? "#9cb2cf" : (sName === "autumn" ? "#8c5c32" : "#7c6848");
            ctx.fillRect(ax, ay, 2, 2);
          }
        } else {
          // Органичные улицы: зимой каменная брусчатка, в тёплые сезоны тёплый грунт Stardew с мягкой обочиной!
          drawRoadSurface(ax, ay, id, sName === "winter" ? "winter" : null);
          const edge = !roadTypeAt(wx - 4, wy) || !roadTypeAt(wx + 4, wy) || !roadTypeAt(wx, wy - 4) || !roadTypeAt(wx, wy + 4);
          if (edge) {
            const softTuft = smoothNoise(wx / 18, wy / 18);
            if (softTuft > 0.72) {
              ctx.fillStyle = sName === "winter" ? "#dbe6f5" : (sName === "autumn" ? "#b87f2e" : (sName === "spring" ? "#8ec94c" : "#3a7d28"));
              ctx.fillRect(ax, ay, 2, 2);
            } else if (softTuft > 0.42) {
              ctx.fillStyle = sName === "winter" ? "#a3b6d2" : (sName === "autumn" ? "#9a6f42" : "#9c8365");
              ctx.fillRect(ax, ay, 2, 1);
            }
          }
        }
      }
    }

    // 3. Аккуратные пешеходные переходы на главных перекрёстках (каждая полоска строго внутри полотна дороги!)
    const intersections = [
      { ix: Math.round(westRoadX(640)), iy: Math.round(northRoadY(westRoadX(640))), hFn: northRoadY, vFn: westRoadX, hasN: false, hasS: true },
      { ix: Math.round(midRoadX(640)), iy: Math.round(northRoadY(midRoadX(640))), hFn: northRoadY, vFn: midRoadX, hasN: true, hasS: true },
      { ix: Math.round(westRoadX(1280)), iy: Math.round(midRoadY(westRoadX(1280))), hFn: midRoadY, vFn: westRoadX, hasN: true, hasS: true },
      { ix: Math.round(eastRoadX(1240)), iy: Math.round(midRoadY(eastRoadX(1240))), hFn: midRoadY, vFn: eastRoadX, hasN: true, hasS: true },
      { ix: Math.round(westRoadX(1980)), iy: Math.round(southRoadY(westRoadX(1980))), hFn: southRoadY, vFn: westRoadX, hasN: true, hasS: false },
      { ix: Math.round(midRoadX(1980)), iy: Math.round(southRoadY(midRoadX(1980))), hFn: southRoadY, vFn: midRoadX, hasN: true, hasS: true },
    ];
    intersections.forEach((it) => {
      const { ix, iy, hFn, vFn, hasN, hasS } = it;
      if (ix + 84 < x0 || ix - 84 > x0 + cw || iy + 84 < y0 || iy - 84 > y0 + ch) return;
      const drawZebra = (zx, zy, horiz) => {
        if (roadTypeAt(zx, zy) !== "avenue") return;
        const ax = Math.round((zx - x0) / 2);
        const ay = Math.round((zy - y0) / 2);
        ctx.fillStyle = "rgba(244, 246, 250, 0.52)";
        for (let k = -10; k <= 8; k += 5) {
          if (horiz) {
            const sxW = zx + k * 2;
            if (roadTypeAt(sxW, zy - 6) !== "avenue" || roadTypeAt(sxW + 6, zy + 6) !== "avenue") continue;
            ctx.fillRect(ax + k, ay - 3, 3, 6);
          } else {
            const syW = zy + k * 2;
            if (roadTypeAt(zx - 6, syW) !== "avenue" || roadTypeAt(zx + 6, syW + 6) !== "avenue") continue;
            ctx.fillRect(ax - 3, ay + k, 6, 3);
          }
        }
      };
      drawZebra(ix - 56, Math.round(hFn(ix - 56)), false);
      drawZebra(ix + 56, Math.round(hFn(ix + 56)), false);
      if (hasN) drawZebra(Math.round(vFn(iy - 56)), iy - 56, true);
      if (hasS) drawZebra(Math.round(vFn(iy + 56)), iy + 56, true);
    });


    bakeWinterDusk(ctx, x0, y0, aw, ah);
    return c;
  }

  function getChunk(cx, cy) {
    if (cx < 0 || cx >= CHUNKS_X || cy < 0 || cy >= CHUNKS_Y) return null;
    const idx = cy * CHUNKS_X + cx;
    if (!chunkCache[idx]) chunkCache[idx] = bakeChunk(cx, cy);
    return chunkCache[idx];
  }


  const forestSprites = new Map();
  const buildingSilhouettes = new WeakMap();
  const solidDecorKinds = new Set(["bus_stop", "gazebo", "house", "kiosk", "midrise5", "townhouse2", "yasnaya_tower"]);

  // Та же детерминированная опушка, но её кроны не запекаются в фон и
  // не обрезаются границами чанков: проходим сортировку мира вместе с героями.
  function buildForestEdge() {
    const trees = [];
    for (let cy = 0; cy < CHUNKS_Y; cy++) {
      for (let cx = 0; cx < CHUNKS_X; cx++) {
        if (cx !== 0 && cy !== 0 && cx !== CHUNKS_X - 1 && cy !== CHUNKS_Y - 1) continue;
        const x0 = cx * CHUNK_SIZE;
        const y0 = cy * CHUNK_SIZE;
        const aw = Math.ceil(Math.min(CHUNK_SIZE, W - x0) / 2);
        const ah = Math.ceil(Math.min(CHUNK_SIZE, H - y0) / 2);
        const rng = mulberry32((cx * 733 + cy * 9917 + 42) >>> 0);
        const addTree = (ax, ay) => {
          const wx = x0 + ax * 2;
          const wy = y0 + ay * 2;
          if (isRoadAt(wx, wy, 48) || isWaterAt(wx, wy, 28)) return;
          const season = seasonAt(wx, wy);
          const pick = rng();
          const kind = season === "winter"
            ? (pick < 0.62 ? "pine" : pick < 0.84 ? "birch" : "round_tree")
            : (pick < 0.44 ? "round_tree" : pick < 0.72 ? "pine" : "birch");
          trees.push({ x: Math.round(wx / 4) * 4, y: Math.round(wy / 4) * 4, s: 4, season, kind });
        };
          if (cy === 0) {
            for (let ax = 8; ax < aw; ax += 20) {
              const wx = x0 + ax * 2;
              const depth = 24 + Math.round(smoothNoise(wx / 220, 1.3) * 34);
              addTree(ax + Math.round((rng() - 0.5) * 12), 18 + Math.round(rng() * 16));
              addTree(ax + Math.round((rng() - 0.5) * 14), depth + Math.round(rng() * 20));
              if (smoothNoise(wx / 170, 5.7) > 0.62) {
                addTree(ax + Math.round((rng() - 0.5) * 14), depth + 24 + Math.round(rng() * 18));
              }
            }
          }
          if (cy === CHUNKS_Y - 1) {
            for (let ax = 8; ax < aw; ax += 20) {
              const wx = x0 + ax * 2;
              const depth = 24 + Math.round(smoothNoise(wx / 220, 9.1) * 32);
              addTree(ax + Math.round((rng() - 0.5) * 12), ah - 12 - Math.round(rng() * 14));
              addTree(ax + Math.round((rng() - 0.5) * 14), ah - depth - Math.round(rng() * 18));
              if (smoothNoise(wx / 170, 11.4) > 0.64) {
                addTree(ax + Math.round((rng() - 0.5) * 14), ah - depth - 22 - Math.round(rng() * 14));
              }
            }
          }
          if (cx === 0) {
            for (let ay = 20; ay < ah; ay += 22) {
              const wy = y0 + ay * 2;
              const depth = 22 + Math.round(smoothNoise(2.4, wy / 210) * 34);
              addTree(18 + Math.round(rng() * 16), ay + Math.round((rng() - 0.5) * 12));
              addTree(depth + Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 12));
            }
          }
          if (cx === CHUNKS_X - 1) {
            for (let ay = 20; ay < ah; ay += 22) {
              const wy = y0 + ay * 2;
              const depth = 22 + Math.round(smoothNoise(8.6, wy / 210) * 34);
              addTree(aw - 18 - Math.round(rng() * 16), ay + Math.round((rng() - 0.5) * 12));
              addTree(aw - depth - Math.round(rng() * 20), ay + Math.round((rng() - 0.5) * 12));
            }
          }
      }
    }
    return trees;
  }

  // Coordinates are small, hand-plotted branch junctions (x, height), not a
  // random fractal. Each scaffold has a different habit and carries its own
  // summer crown: crooked oak, split vase, windswept, spire, orchard, coppice.
  const BOUGHS = [
    [[0,0,-2,7,-1,13,3,18,4,26,2,31,4,36],[-1,12,-5,18,-11,20,-14,25,-14,29],[3,18,8,21,12,22,15,28],[4,25,-1,28,-6,32,-5,36],[2,31,7,33,10,37]],
    [[0,0,2,6,1,13,-2,18,-6,23,-7,30,-5,38],[1,11,6,16,8,23,12,27,12,33],[-5,22,-11,25,-15,25,-17,30],[-7,29,-11,32,-12,37],[8,23,5,28,5,33]],
    [[0,0,3,6,3,12,-1,17,-6,21,-10,28,-9,34],[-1,17,4,18,9,23,12,23,14,26],[-6,21,-11,22,-16,26,-18,31],[-9,27,-4,30,-3,36],[9,23,8,28,11,32]],
    [[0,0,-1,9,1,16,0,23,3,28,2,34,4,40],[1,15,-5,19,-9,25,-10,30],[0,22,5,23,10,29,9,34],[2,28,-3,31,-4,36],[2,34,7,36,8,39]],
    [[0,0,-3,5,-3,10,1,15,3,20,1,25,4,31],[-3,9,-7,14,-13,15,-16,19,-17,25],[1,15,8,16,13,20,16,25],[3,20,-4,23,-8,28,-7,32],[13,20,10,25,11,29]],
    [[0,0,2,6,0,12,0,17,-3,22,-3,28,-7,35],[0,12,-6,16,-10,17,-13,23,-12,28],[0,17,4,21,7,27,6,35],[-3,27,1,30,2,34],[4,21,10,22,14,26,15,32]],
  ];
  const LEAF_INKS = {
    spring: [["#354e40","#52734b","#80a55c","#b2c877","#e1dc9c","#f6f1c8"],
             ["#694655","#946474","#b97c87","#dca3a6","#f1c3ba","#fff0d6"]],
    summer: [["#253f37","#365c44","#4e8052","#79a25f","#aac375","#d8d694"],
             ["#25443a","#326448","#468653","#6ba35c","#97bf6d","#cad78c"]],
    autumn: [["#68454a","#9b5541","#c37745","#de9d52","#efbe6b","#f9d99a"],
             ["#62404a","#853e46","#a84b47","#c96b50","#e89465","#f6bb85"],
             ["#665035","#937439","#b99845","#d8b454","#efd273","#f9e4a0"]],
  };
  const NEEDLE_INKS = {
    winter:["#304b51","#385d58","#46756a","#698f7e","#9db9a4"],
    spring:["#2b463d","#3c6550","#578463","#79a573","#abc589"],
    summer:["#263e3a","#335945","#477457","#66916a","#91ab75"],
    autumn:["#394b40","#485e46","#637950","#86945e","#b0aa72"],
  };
  // Six conifer profiles: crown height, lowest live bough, span, lean and
  // left/right bough lengths from base to tip. Not six recolours of one cone.
  const FIRS = [
    [37,7,14,1,[1,.86,.68,.49,.30],[.91,1,.62,.56,.27]],
    [40,12,11,-2,[.81,1,.85,.58,.28],[1,.77,.71,.47,.31]],
    [33,6,16,3,[1,.78,.62,.47],[.70,.96,.59,.35]],
    [36,13,14,-3,[.73,.98,.62,.37],[1,.64,.76,.32]],
    [32,6,12,0,[.90,1,.67,.40],[1,.78,.68,.34]],
    [39,9,13,2,[.82,1,.76,.60,.34],[1,.79,.84,.48,.25]],
  ];
  const treeItems = new WeakMap();
  const isTree = it => it.kind === "pine" || it.kind === "birch" || it.kind === "round_tree";
  function bakeTree(kind, season, v, flip) {
    const canvas = document.createElement("canvas");
    const ox=25, oy=46;
    canvas.width=60; canvas.height=60;
    const g=canvas.getContext("2d",{willReadFrequently:true});
    g.imageSmoothingEnabled=false;
    const pine=kind==="pine", birch=kind==="birch", winter=season==="winter";
    // Bake ONE SE cast in the anchored rows, before any branches or snow.
    window.PixelSprites.drawUnifiedShadowWorld(g,ox,oy,1,{
      kind:"tree",rootR:4,rx:winter&&!pine ? 8 : pine ? 10 : 11,ry:3,trunkH:pine ? 16 : 19,
    });
    const px=(x,h,w,d,col)=>{
      g.fillStyle=col; g.fillRect(ox+Math.round(x),oy-Math.round(h),w,d);
    };
    const rng=mulberry32(1709+v*113+(pine?41:birch?919:0));
    const bark=birch ? ["#414553","#737982","#b5b4aa","#e9dfc9","#5b5860"] :
      winter ? ["#493f4a","#725954","#9b7562","#c59a79","#695660"] :
      ["#483c3b","#6c5143","#997556","#bd9369","#67554e"];
    function stick(a,width,taper,snow) {
      // Integer square stepping makes narrow diagonals connected. Build the
      // outline first, then light the interior; never stroke antialiased paths.
      const dots=[];
      for(let j=2;j<a.length;j+=2){
        const x0=a[j-2], h0=a[j-1], dx=a[j]-x0, dh=a[j+1]-h0;
        const n=Math.max(Math.abs(dx),Math.abs(dh),1);
        for(let i=0;i<n || (i===n && j===a.length-2);i++){
          const u=i/n, life=(j/2-1+u)/(a.length/2-1);
          dots.push([Math.round(x0+dx*u),Math.round(h0+dh*u),
            Math.max(1,Math.round(width+(taper-width)*life)),Math.abs(dx)>.7*Math.abs(dh)]);
        }
      }
      for(const [x,h,w] of dots) px(x-(w>>1),h+(w>>1),w,w,w===1?bark[4]:bark[0]);
      for(let i=0;i<dots.length;i++){
        const [x,h,w,ledge]=dots[i], l=x-(w>>1), top=h+(w>>1);
        if(w>=3) px(l+1,top-1,w-2,w-2,bark[birch ? 3 : 1]);
        if(w>=4) px(l+1,top-1,1,Math.max(1,w-3),bark[2]);
        if(w>=4 && i%10<4) px(l+1,h,1,1,bark[3]);
        if(birch && w>=3 && i%8===3) px(l+(i%3? w-2:0),h,2,1,bark[0]);
        if(snow && ledge && h>10 && i%12>2) {
          px(l,top+1,Math.max(1,w-1),1,"#b6cadd");
          if(i%12>4) px(l,top+2,Math.max(1,w-2),1,"#f2eddb");
        }
      }
    }
    const rootWidth=birch?5:7;
    // Ground snow is a shaped bank around, rather than a second ground shadow.
    if(winter) {
      px(-8,0,15,2,"#a4bacd");px(-6,2,11,2,"#c6d9e3");px(-5,3,7,2,"#edf0e7");
    }
    stick([-rootWidth,0,-3,1,0,5],2,4,false);
    stick([rootWidth,0,3,2,0,5],2,4,false);
    if(pine){
      const [H,foot,span,lean,L,R]=FIRS[v], p=NEEDLE_INKS[season];
      stick([0,0,0,7,flip*lean,Math.round(H*.56),flip*lean,H-1],5,1,false);
      // Back-to-front drooping shelves with an irregular underskirt. Snow
      // clings to lit shoulders, never to the dark spaces between branches.
      for(let k=0;k<L.length;k++){
        const y=foot+Math.round(k*(H-foot-6)/(L.length-1));
        const cx=Math.round(lean*flip*(y/H));
        const left=Math.round(span*(flip<0?R[k]:L[k])),right=Math.round(span*(flip<0?L[k]:R[k]));
        const rise=k===L.length-1?H-y:Math.round((H-foot)/L.length)+5;
        for(let x=-left;x<=right;x++){
          const u=Math.abs(x)/(x<0?left:right), teeth=(Math.abs(x*3+k*5)%9<3)?1:0;
          const ridge=Math.round(rise*(1-Math.pow(u,.74)));
          const hem=Math.round(2*(1-u))+teeth-(u>.76?2:0);
          const top=y+ridge, bot=y-1+hem;
          px(cx+x,top,1,Math.max(1,top-bot+1),p[0]);
          if(top-bot>1) px(cx+x,top-1,1,top-bot-1,p[1]);
          if(top-bot>3) px(cx+x,top,1,Math.max(1,Math.floor((top-bot)*.58)),p[x<0?3:2]);
          if(x<0 && (x+k*2)%6===0) px(cx+x,top,2,1,p[4]);
          if(winter && u<.9 && ((x+left+k*3)%11>1 || u<.2)){
            px(cx+x,top+1,1,Math.min(3,top-bot+1),"#afc7d4");
            if(x<2 || u<.55) px(cx+x,top+1,1,1,"#edf0e6");
          }
        }
      }
    } else {
      const limbs=BOUGHS[v].map(a=>a.map((n,i)=>Math.round(i%2 ?
        n*(winter ? (birch?1.03:1) : (birch?.88:.81)) : n*flip*(birch?.76:1))));
      for(let k=limbs.length-1;k>=0;k--){
        const a=limbs[k], j=a.length-4, x=a[j], h=a[j+1];
        const out=Math.sign(a[j+2]-x)||((k%2?1:-1)*flip);
        if(winter){
          const q=k===0?4:3;
          stick([x,h,x-out*q,h+2,x-out*(q+1),h+5+(k+v)%2],2,1,false);
          if(k%2===0) stick([a[2],a[3],a[2]+out*3,a[3]+3,a[2]+out*3,a[3]+6],1,1,false);
        }
        stick(a,k===0?(birch?5:6):3,1,winter);
      }
      if(winter){
        // A little ledge of powder on the most level elbow of each bough.
        // Leave the upright fingers bare, as on a real leafless tree.
        for(const a of limbs.slice(1)){
          let best=2,score=0;
          for(let j=2;j<a.length;j+=2){
            const q=Math.abs(a[j]-a[j-2])/(1+Math.abs(a[j+1]-a[j-1]));
            if(q>score){best=j;score=q;}
          }
          if(score<.8)continue;
          const dx=a[best]-a[best-2],dh=a[best+1]-a[best-1],len=Math.abs(dx);
          for(let i=1;i<len;i++){
            const x=a[best-2]+Math.sign(dx)*i,h=Math.round(a[best-1]+dh*i/len)+2;
            px(x,h,1,2,"#b7cbdc");px(x,h+1,1,1,i%5===0?"#dce4e8":"#fbf2df");
          }
        }
      } else {
        const swatch=season==="autumn"?(birch?2:v%3):season==="spring"?(birch||v%3!==1?0:1):v%2;
        const p=LEAF_INKS[season][swatch];
        // Paint clusters from back to front. Fringes and joins break the
        // circular outline; small two-tone leaf groups describe the light.
        function tuft(cx,cy,rx,ry,front) {
          for(let row=-ry;row<=ry;row++){
            const wide=Math.sqrt(Math.max(0,1-(row/(ry+.35))**2));
            const a=Math.round(rx*wide)+(row%3===0?1:0);
            const b=Math.round(rx*wide)+(row%4===0?1:0);
            const h=cy-row;
            px(cx-a,h,a+b+1,1,p[0]);
            if(a+b>2) px(cx-a+1,h,a+b-1,1,row>ry*.57?p[1]:p[2]);
            if(row<ry*.3 && a>1) px(cx-a+1,h,Math.max(1,Math.round((a+b)*(.44-row/ry*.18))),1,p[3]);
          }
          for(let n=0;n<rx+1;n++){
            const x=cx+Math.round((rng()-.5)*rx*1.35), h=cy+Math.round((rng()-.27)*ry);
            px(x,h,2,1,p[n%4?3:4]);if(n%3===0)px(x-1,h-1,2,1,p[4]);
            if(season==="spring" && (n+v)%4===0){
              px(x,h,2,2,birch?"#dbdd95":"#e7b5b3");px(x,h+1,1,1,birch?p[5]:"#fff0d8");
            }
          }
          for(let n=0;n<3;n++){
            const x=cx-rx+2+Math.floor(rng()*(2*rx-3)),h=cy-ry+1;
            px(x,h,2,birch?3+n%2:2,p[n%2?1:2]);
          }
          if(front) px(cx-Math.floor(rx/2),cy+ry-2,2,1,p[4]);
        }
        const tips=limbs.map(a=>[a[a.length-2],a[a.length-1]]);
        for(let j=tips.length-1;j>=0;j--){
          const [x,h]=tips[j];
          tuft(x,h-2,birch?3+(j+v)%2:4+(j+v)%2,birch?5+(j%2):4+(j%2),false);
        }
        const joint=limbs[0];
        tuft(joint[6],joint[7]+5,birch?6:8,birch?7:6,true);
        const side=limbs[1];
        tuft(side[4],side[5]+2,birch?4:6,5,true);
      }
    }
    if(winter){
      px(-10,0,8,2,"#b4cbd7");px(-9,1,6,1,"#f5f2e7");px(-6,2,3,1,"#e2e8e4");
      px(3,0,6,2,"#c6d9df");px(4,1,4,1,"#f5f2e7");px(9,0,2,1,"#e7ebdf");
    } else {
      px(-5,1,2,2,"#617956");px(-6,2,1,2,"#93a264");px(4,1,3,1,"#747b51");
    }
    const rgba=g.getImageData(0,0,canvas.width,canvas.height).data;
    return {canvas,ox,oy,rgba};
  }

  function getTreeArt(item) {
    if(!window.PixelSprites) return null;
    let art=treeItems.get(item);
    if(art) return art;
    const season=item.season||"winter", v=Math.floor(hash2(item.x,item.y)*6);
    const flip=hash2(item.y+53,item.x-19)<.5?-1:1;
    const key=item.kind+":"+season+":"+v+":"+flip;
    art=forestSprites.get(key);
    if(!art){art=bakeTree(item.kind,season,v,flip);forestSprites.set(key,art);}
    treeItems.set(item,art);
    return art;
  }
  // The trunk/cast are stationary. Shear the original crown continuously about
  // its first fork (two image draws, no sequence of whole-art-pixel poses).
  const forkHeight=13;
  function treeLean(it,t,calm) {
    return calm ? 0 : (window.WorldWind?.getSway(it.x,it.y,t) || 0)*.038;
  }
  // Curve only the crown. Store fractional pixel *coverage* at the source
  // resolution; nearest-neighbour scaling of the finished pixels stays on.
  // A rounding-only shear makes each scanline jump a full display pixel.
  const crownCache=new Map();
  let artId=0;
  function crownPose(art,q) {
    const key=(art.windId || (art.windId=++artId))*128+q;
    let c=crownCache.get(key);
    if(c){crownCache.delete(key);crownCache.set(key,c);return c;}
    const w=art.canvas.width,h=art.oy-forkHeight,src=art.rgba;
    c=document.createElement("canvas");c.width=w;c.height=h;
    const g=c.getContext("2d");g.imageSmoothingEnabled=false;
    const pixels=g.createImageData(w,h),dst=pixels.data;
    for(let y=0;y<h;y++){
      const drift=(h-y-.5)*q/512, shift=Math.floor(drift), f=drift-shift;
      for(let x=1;x<w-1;x++){
        const sx=x-shift;
        if(sx<1||sx>=w)continue;
        const k=(y*w+sx)*4, d=(y*w+x)*4;
        const a=src[k+3]*(1-f), b=src[k-1]*f, coverage=a+b;
        if(!coverage)continue;
        dst[d+3]=coverage;
        for(let j=0;j<3;j++)dst[d+j]=(src[k+j]*a+src[k-4+j]*b)/coverage;
      }
    }
    g.putImageData(pixels,0,0);
    if(crownCache.size>=320)crownCache.delete(crownCache.keys().next().value);
    crownCache.set(key,c);return c;
  }
  function drawForestTree(ctx,item,t=0,calm=false) {
    const art=getTreeArt(item);
    if(!art) return;
    const sc=Math.max(1,Math.round(item.s)), img=art.canvas, w=img.width, h=img.height;
    const x=Math.round(item.x/sc)*sc-art.ox*sc, y=Math.round(item.y/sc)*sc-art.oy*sc;
    const lean=treeLean(item,t,calm), fork=art.oy-forkHeight;
    const q=Math.round(lean*512);
    if(!q) ctx.drawImage(img,x,y,w*sc,h*sc);
    else {
      ctx.drawImage(img,0,fork,w,h-fork,x,y+fork*sc,w*sc,(h-fork)*sc);
      ctx.drawImage(crownPose(art,q),x,y,w*sc,fork*sc);
    }
    window.WorldWind?.fallingLeaves(ctx,item,t,seasonAt,calm);
  }
  function treeCovers(it,art,x,y,t,calm) {
    const sc=Math.max(1,Math.round(it.s)),sy=Math.round(it.y/sc)*sc,sx=Math.round(it.x/sc)*sc;
    const row=(y-sy)/sc;
    // Invert the exact same shear before sampling the original alpha mask.
    const dx=Math.max(0,-row-forkHeight)*treeLean(it,t,calm);
    return coversPoint(art,Math.floor((x-sx)/sc-dx)+art.ox,Math.floor(row)+art.oy);
  }
  let sceneWindTime=0, sceneWindCalm=false;

  function coversPoint(art, x, y) {
    return x >= 0 && y >= 0 && x < art.canvas.width && y < art.canvas.height
      && art.rgba[(y * art.canvas.width + x) * 4 + 3] >= 215;
  }

  function structureArt(item, landmark) {
    const tall = landmark === "kb_shop";
    // A shelter can first be sampled while its PNG is still decoding.
    const source=item.kind==="bus_stop" ? window.PixelSprites.nanoWorld.image("stop") : null;
    let art = buildingSilhouettes.get(item);
    if (!art || art.source !== source) {
      const canvas = document.createElement("canvas");
      canvas.width = 516;
      canvas.height = tall ? 696 : 456;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      // 12 is divisible by the structure sprite steps and preserves snapping.
      const ox = 252 + item.x % 12;
      const oy = (tall ? 672 : 432) + item.y % 12;
      if (landmark) window.PixelSprites.drawLandmark(ctx, landmark, ox, oy, 3, 0, seasonAt(item.x, item.y));
      else drawDecorItem(ctx, { ...item, x: ox, y: oy }, 0, null);
      const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const alpha = new Uint8Array(canvas.width * canvas.height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
      art = { ox, oy, w: canvas.width, h: canvas.height, alpha, source };
      buildingSilhouettes.set(item, art);
    }
    return art;
  }

  function structureCovers(item, art, worldX, worldY) {
    const x = Math.round(worldX - item.x + art.ox);
    const y = Math.round(worldY - item.y + art.oy);
    return x >= 0 && y >= 0 && x < art.w && y < art.h && art.alpha[y * art.w + x] >= 215;
  }

  function opaqueStructureAt(item, worldX, labelY, actorDepthY, landmark) {
    if (item.y <= actorDepthY || Math.abs(item.x - worldX) > 246
        || labelY > item.y + 2 || labelY < item.y - (landmark === "kb_shop" ? 670 : 450)) return false;
    const art = structureArt(item, landmark);
    return structureCovers(item, art, worldX, labelY) || structureCovers(item, art, worldX, labelY + 17);
  }

  // CrispText живёт в отдельном буфере, поэтому учитываем непрозрачный силуэт
  // объекта, только когда этот объект нарисован после героя.
  function isNameOccluded(worldX, labelY, actorDepthY) {
    if (!window.PixelSprites || !Number.isFinite(actorDepthY)) return false;
    for (const b of spots) {
      if (b.kind === "building" && !b.isPavilion && opaqueStructureAt(b, worldX, labelY, actorDepthY, b.landmark)) return true;
      if (b.kind === "memory" && actorDepthY < b.postFootY && Math.abs(worldX-b.x)<40
          && labelY > b.postFootY-96 && labelY < b.postFootY) {
        const a=easelArt(b);
        if(easelCovers(b,a,worldX,labelY)||easelCovers(b,a,worldX,labelY+17))return true;
      }
    }
    for (const it of decorItems) {
      if (solidDecorKinds.has(it.kind) && opaqueStructureAt(it, worldX, labelY, actorDepthY)) return true;
    }
    for (const list of [forestEdge, decorItems]) {
      for (const it of list) {
        if (!isTree(it) || it.y + 1 <= actorDepthY || Math.abs(it.x-worldX)>100
            || labelY<it.y-186 || labelY>it.y+2) continue;
        const art=getTreeArt(it);
        if(treeCovers(it,art,worldX,labelY,sceneWindTime,sceneWindCalm) ||
           treeCovers(it,art,worldX,labelY+17,sceneWindTime,sceneWindCalm)) return true;
      }
    }
    return false;
  }


  const occluderFades = new WeakMap();
  const BODY_PROBES = [[0, -40], [-5, -34], [4, -34], [0, -26], [-6, -21], [6, -21], [0, -14]];
  let occlusionScratch = null;
  let lastRevealT = null;

  function configureReveals(entries, reveal, t) {
    if (!reveal) {
      lastRevealT = null;
      return null;
    }
    const dt = lastRevealT === null ? 1 / 60 : clamp(t - lastRevealT, 0, 0.05);
    lastRevealT = t;
    const ease = 1 - Math.exp(-dt * 16);
    const counts = [0, 0];
    const anchors = reveal.anchors;
    let active = false;
    for (const entry of entries) {
      const item = entry.cover;
      if (!item || entry.y <= reveal.y) continue;
      const tree=entry.coverTree, easel=item.kind==="memory";
      const step=tree ? Math.max(1,Math.round(item.s)) : easel ? 2 : 3;
      const cutoff=item.y-(tree ? step*9 : easel ? 12 : 18);
      const spriteWidth=tree ? step*25 : easel ? 38 : 258;
      const spriteHeight=tree ? step*46 : easel ? 82 : entry.landmark==="kb_shop" ? 675 : 455;
      if (!anchors.some((p) => Math.abs(p.x - item.x) < spriteWidth + 18
          && p.y - 56 < cutoff && p.y >= item.y - spriteHeight)) continue;

      // Bounding boxes are only a cheap rejection. Require opaque art right at
      // the body, not the rectangular bounds, shadow, label or clear windows.
      const art = tree ? getTreeArt(item) : easel ? easelArt(item) : structureArt(item, entry.landmark);
      if (!art) continue;
      let fade = occluderFades.get(item);
      if (!fade || t < fade.t || t - fade.t > 0.25) fade = { values: [0, 0], t };
      fade.t = t;
      const mixed = [0, 0];
      for (let i = 0; i < anchors.length; i++) {
        const p = anchors[i];
        if(easel && p.y>=item.postFootY){fade.values[i]=0;continue;}
        let covers = 0;
        for (const [ox, oy] of BODY_PROBES) {
          const x = p.x + ox;
          const y = p.y + oy;
          if (y >= cutoff) continue;
          if (tree ? treeCovers(item,art,x,y,t,sceneWindCalm) :
            easel ? easelCovers(item,art,x,y) : structureCovers(item,art,x,y)) covers++;
        }
        // A single stray pixel near a head does not fade the object.
        const want = covers >= 2 ? Math.min(1, (covers + 1) / 5) : 0;
        fade.values[i] += (want - fade.values[i]) * ease;
        if (fade.values[i] > 0.026) {
          mixed[i] = fade.values[i];
          if (want > 0 || covers > 0) counts[i]++;
          active = true;
        }
      }
      occluderFades.set(item, fade);
      if (mixed[0] || mixed[1]) entry.depthMix = { cutoff, mixed };
    }
    return active ? { anchors, counts } : null;
  }

  function drawWithDepthReveal(ctx, entry, reveal, sx, sy, camX, camY) {
    const { cutoff, mixed } = entry.depthMix;
    const { anchors, counts } = reveal;
    const tx = -camX * sx;
    const ty = -camY * sy;
    const left = Math.max(0, Math.floor((Math.min(anchors[0].x, anchors[1].x) - 24) * sx + tx));
    const top = Math.max(0, Math.floor((Math.min(anchors[0].y, anchors[1].y) - 61) * sy + ty));
    const right = Math.min(ctx.canvas.width, Math.ceil((Math.max(anchors[0].x, anchors[1].x) + 24) * sx + tx));
    // Keep the entire footprint, trunk contact, and bottom facade opaque.
    const bottom = Math.min(ctx.canvas.height, Math.floor(Math.min(cutoff, Math.max(anchors[0].y, anchors[1].y) + 5) * sy + ty));
    const w = right - left;
    const h = bottom - top;
    if (w <= 1 || h <= 1) { entry.draw(ctx); return; }

    if (!occlusionScratch) occlusionScratch = document.createElement("canvas");
    if (occlusionScratch.width < w || occlusionScratch.height < h) {
      occlusionScratch.width = Math.max(occlusionScratch.width, Math.ceil(w / 32) * 32);
      occlusionScratch.height = Math.max(occlusionScratch.height, Math.ceil(h / 32) * 32);
    }
    const patch = occlusionScratch.getContext("2d");
    patch.save();
    patch.setTransform(1, 0, 0, 1, 0, 0);
    patch.clearRect(0, 0, w, h);
    patch.beginPath();
    patch.rect(0, 0, w, h);
    patch.clip();
    patch.imageSmoothingEnabled = false;
    patch.setTransform(sx, 0, 0, sy, tx - left, ty - top);
    patch.save();
    entry.draw(patch);
    patch.restore();
    // Reduce opacity only in a local feathered patch around each body. If
    // several front crowns overlap, distribute the reveal across their layers
    // so the actors remain legible instead of disappearing into the stack.
    patch.globalCompositeOperation = "destination-out";
    for (let i = 0; i < anchors.length; i++) {
      if (!mixed[i]) continue;
      const p = anchors[i];
      patch.save();
      patch.translate(p.x, p.y - 27);
      patch.scale(1, 1.48);
      patch.globalAlpha = mixed[i] * Math.pow(entry.cover.kind==="memory" ? .79 : .58, 1 / Math.max(1, counts[i]));
      const feather = patch.createRadialGradient(0, 0, 2, 0, 0, 22);
      feather.addColorStop(0, "#000");
      feather.addColorStop(0.57, "#000");
      feather.addColorStop(1, "transparent");
      patch.fillStyle = feather;
      patch.fillRect(-22, -22, 44, 44);
      patch.restore();
    }
    patch.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.rect(left, top, w, h);
    ctx.clip("evenodd");
    ctx.setTransform(sx, 0, 0, sy, tx, ty);
    entry.draw(ctx);
    ctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(occlusionScratch, 0, 0, w, h, left, top, w, h);
    ctx.restore();
  }

  /* -------------------- Споты, здания, сундуки, квесты, декор и коллайдеры -------------------- */
  const thumbImages = new Map();
  let spots = [];
  let decorItems = [];
  let forestEdge = [];
  let obstacles = [];
  let storyPoints = { flowers: [], octLamps: [], julyBench: null, bonya: null, sepHome: null };
  let initialized = false;

  // Координаты 12 сундуков-месяцев по 4 открытым сезонным районам
  const CHEST_COORDS = [
    { x: 1320, y: 520 },  // 0 Январь (Зима NW)
    { x: 1100, y: 980 },  // 1 Февраль (Зима NW)
    { x: 2420, y: 500 },  // 2 Март (Весна NE)
    { x: 2740, y: 940 },  // 3 Апрель (Весна NE)
    { x: 3340, y: 880 },  // 4 Май (Весна NE)
    { x: 2480, y: 2240 }, // 5 Июнь (Лето SE — на лугу)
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

  // Opaque sprite envelopes in local art pixels, including roof peaks and the
  // extruded right wall. Shadows are ground lighting, not solid structures.
  // The foot collider stays shallow so actors can still pass BEHIND a house.
  const STRUCTURE_ART = {
    school:[-54,-71,62,1], dasha_house:[-60,-89,71,1], gym:[-58,-69,76,1], kb_shop:[-45,-217,59,1],
    house:[-24,-47,33,1], townhouse2:[-27,-67,37,1], midrise5:[-35,-99,49,1], kiosk:[-23,-38,33,1],
    gazebo:[-23,-42,24,1], yasnaya_tower:[-33,-132,47,3], bus_stop:[-26,-35,31,1], pergola:[-26,-30,26,1],
  };
  const PROP_ART = {
    bench:[-18,-26,20,2], boulevard_bench:[-18,-12,18,2], lamp:[-9,-32,12,2], l_lamp:[-5,-30,12,2],
    year_sign:[-23,-38,23,1], notice_board:[-19,-34,19,1], memory:[-16,-38,16,0], chest:[-14,-26,15,2],
    mailbox:[-7,-22,9,1], trash_bin:[-8,-16,8,1], flower_bed:[-14,-13,15,3], planter:[-7,-11,7,2],
    pine:[-20,-43,20,3], round_tree:[-24,-44,24,3], birch:[-21,-44,21,3], bush:[-11,-11,12,2],
    snowman:[-10,-27,10,2], flowers:[-8,-6,9,4], rock:[-8,-7,9,3], snow_mound:[-10,-9,11,2],
    stump:[-7,-9,7,2], log:[-12,-6,12,2], park_fountain:[-34,-27,36,16],
    playground:[-25,-28,33,7], bus30:[-39,-29,39,4],
  };
  const STRUCTURE_CLEARANCE = 16, EXHIBIT_GAP = 136;
  const structureKey = it => it.landmark || it.kind;
  function artBounds(it,x=it.x,y=it.y) {
    const k=structureKey(it), a=STRUCTURE_ART[k] || PROP_ART[k] || [-12,-18,12,3];
    const s=it.kind==="building" || it.kind==="chest" ? 3 : it.kind==="memory" ? 2 : Math.max(1,Math.round(it.s||2));
    const bx=Math.round(x/s)*s, by=Math.round(y/s)*s;
    const top=k==="yasnaya_tower" && it.variant!==1 ? -112 : a[1];
    return {l:bx+a[0]*s,t:by+top*s,r:bx+a[2]*s,b:by+a[3]*s};
  }
  const intersects = (a,b,p=0) => a.l<b.r+p && a.r>b.l-p && a.t<b.b+p && a.b>b.t-p;
  const approach = (x,y) => ({l:x-18,t:y-4,r:x+18,b:y+22});
  const exhibits = sp => sp.kind==="chest" || sp.kind==="memory";
  const snapEven = v => Math.round(v/2)*2;

  // Deterministic near-first search. Never substitute an unchecked fallback
  // if two original suggestions hit the same roof, road or exhibit.
  function findPlot(ox,oy,start,limit,phase,valid) {
    for(let r=start;r<=limit;r+=18) {
      const n=Math.max(16,Math.ceil(2*Math.PI*r/24));
      for(let j=0;j<n;j++) {
        const a=phase+(j%2 ? 1 : -1)*Math.ceil(j/2)*2*Math.PI/n;
        const x=snapEven(ox+r*Math.cos(a)),y=snapEven(oy+r*Math.sin(a));
        if(x<112 || x>W-112 || y<124 || y>H-110) continue;
        if(valid(x,y)) return {x,y};
      }
    }
    return null;
  }

  function placePhotoBoard(base,pi,structures,walkways) {
    const m={kind:"memory"}, district=seasonAt(base.x,base.y);
    const valid=(x,y)=>{
      if(seasonAt(x,y)!==district || isWaterAt(x,y,20) || isRoadAt(x,y,14)) return false;
      const frame=artBounds(m,x,y),door=approach(x,y+18);
      if(structures.some(b=>intersects(frame,b,STRUCTURE_CLEARANCE) || intersects(door,b,12))) return false;
      if(walkways.some(p=>Math.hypot(x-p.x,y-p.y)<p.r)) return false;
      if(decorItems.some(it=>!STRUCTURE_ART[structureKey(it)] &&
          (intersects(frame,artBounds(it),10) || intersects(door,artBounds(it),8)))) return false;
      return !spots.some(sp=>exhibits(sp) && (Math.hypot(x-sp.x,y-sp.y)<EXHIBIT_GAP
        || Math.hypot(x-sp.doorX,y+18-sp.doorY)<EXHIBIT_GAP-6));
    };
    return findPlot(base.x,base.y,142,590,pi ? -.21 : Math.PI-.14,valid)
      || findPlot(base.x,base.y,592,1700,pi ? 0 : Math.PI,valid);
  }

  function clearStructureClips(structures,walkways) {
    const movable=decorItems.filter(it=>!isTree(it) && !STRUCTURE_ART[structureKey(it)]);
    const protectedSpots=spots.filter(exhibits);
    const clear=(box)=>!structures.some(b=>intersects(box,b,STRUCTURE_CLEARANCE));
    // Keep both the frame and the space at a visitor's feet out of foliage.
    const exhibitsClear=(box)=>!protectedSpots.some(p=>intersects(box,artBounds(p),6)
      || intersects(box,approach(p.doorX,p.doorY),8));
    const fixed=[], relocate=[];
    for(const it of movable) {
      const b=artBounds(it);
      const binInWay=it.kind==="trash_bin" && (isRoadAt(it.x,it.y,12) || isWaterAt(it.x,it.y,16)
        || walkways.some(p=>intersects(b,{l:p.x-p.r,t:p.y-p.r,r:p.x+p.r,b:p.y+p.r})));
      if(clear(b)&&exhibitsClear(b)&&!binInWay) fixed.push(b); else relocate.push(it);
    }
    for(const it of relocate) {
      const ox=it.x,oy=it.y, season=seasonAt(ox,oy);
      const nearPath=it.kind==="bench" || it.kind==="lamp" || it.kind==="trash_bin";
      const valid=(x,y)=>{
        if(seasonAt(x,y)!==season || isRoadAt(x,y,10) || isWaterAt(x,y,16)) return false;
        const b=artBounds(it,x,y);
        return clear(b) && exhibitsClear(b) && !fixed.some(o=>intersects(b,o,4))
          && !walkways.some(p=>intersects(b,{l:p.x-p.r,t:p.y-p.r,r:p.x+p.r,b:p.y+p.r},0));
      };
      const phase=nearPath ? 0 : ((ox+oy)%24)*Math.PI/12;
      const p=(nearPath && findPlot(ox,oy,18,342,phase,(x,y)=>isRoadAt(x,y,66)&&valid(x,y)))
        || findPlot(ox,oy,18,1188,phase,valid);
      if(!p) throw new Error("No clear map plot for "+it.kind);
      it.x=p.x; it.y=p.y; fixed.push(artBounds(it));
      if(Number.isInteger(it.octLampIdx)) Object.assign(storyPoints.octLamps[it.octLampIdx],p);
      if(it.kind==="bench" && storyPoints.julyBench?.x===ox && storyPoints.julyBench?.y===oy) {
        Object.assign(storyPoints.julyBench,p);
        const sp=spots.find(s=>s.storyId==="july_bench");
        Object.assign(sp,{x:p.x,y:p.y,doorX:p.x,doorY:p.y-20});
      }
    }
    // All trees, including the perimeter, are settled together below.
  }

  // Protect interactables as *pictures*, not just root/foot colliders. Keep
  // soft undergrowth and overlapping forest crowns; never prune the forest
  // to fix a flowerbed. Runs once, before colliders and interaction IDs.
  function clearMapAccents(structures,walkways) {
    const light=new Set(["lamp","flower_bed","snowman","log"]);
    const natural=new Set(["bush","rock","stump","flowers","snow_mound"]);
    const fixed=structures.slice(), small=[];
    const box=(x,y,l,t,r,b)=>({l:x-l,t:y-t,r:x+r,b:y+b});
    // Includes the wobbly shoreline as well as the smaller physical pond.
    fixed.push(box(SPRING_POOL.x,SPRING_POOL.y,62,37,62,37));
    for(const sp of spots.filter(exhibits)) fixed.push(artBounds(sp),approach(sp.doorX,sp.doorY));
    for(const f of storyPoints.flowers) fixed.push(box(f.x,f.y,16,30,16,3));
    for(const q of sideQuestItems) fixed.push(box(q.x,q.y,16,30,16,4));
    for(const it of decorItems){
      if(isTree(it)||light.has(it.kind)||STRUCTURE_ART[structureKey(it)]) continue;
      (natural.has(it.kind)?small:fixed).push(artBounds(it));
    }
    // Most candidates are in the same tiny part of the border. A sparse
    // spatial index avoids scanning hundreds of unrelated trees at boot.
    function index(boxes) {
      const cells=new Map(),cell=128;
      const key=(x,y)=>y*64+x;
      const add=b=>{
        for(let y=Math.floor(b.t/cell);y<=Math.floor(b.b/cell);y++)
          for(let x=Math.floor(b.l/cell);x<=Math.floor(b.r/cell);x++){
            const k=key(x,y);let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push(b);
          }
      };
      for(const b of boxes)add(b);
      return {add,clear(b,p=2){
        for(let y=Math.floor((b.t-p)/cell);y<=Math.floor((b.b+p)/cell);y++)
          for(let x=Math.floor((b.l-p)/cell);x<=Math.floor((b.r+p)/cell);x++){
            const a=cells.get(key(x,y));if(a && a.some(v=>intersects(v,b,p)))return false;
          }
        return true;
      }};
    }
    const hard=index(fixed),soft=index(small),leaves=index([]),roots=index([]);
    function root(it,x,y,edge){
      const half=(it.kind==="birch"?10:12)+(edge?1:0);
      if(!edge) return box(x,y,half,it.kind==="birch"?10:11,half,1);
      const b={l:Math.max(100,x-half),t:Math.max(110,y-11),r:Math.min(W-100,x+half),b:Math.min(H-100,y+2)};
      return b.r-b.l>=6 && b.b-b.t>=5 ? b : null;
    }
    function placeTree(it,edge){
      const {x:ox,y:oy}=it,season=seasonAt(ox,oy);
      const valid=(x,y)=>{
        const b=artBounds(it,x,y),r=root(it,x,y,edge);
        return hard.clear(b) && (!r || roots.clear(r,1));
      };
      if(!valid(ox,oy)){
        const land=(x,y)=>valid(x,y) && !isRoadAt(x,y,12) && !isWaterAt(x,y,12) && seasonAt(x,y)===season;
        let p;
        if(edge){
          // Keep the perimeter rhythm and grid. Search along and across the
          // forest belt rather than moving a border tree into the town.
          for(let d=4;d<=188&&!p;d+=4){
            for(let u=-d;u<=d&&!p;u+=4){
              for(const [dx,dy] of [[u,-d],[u,d],[-d,u],[d,u]]){
                const x=ox+dx,y=oy+dy;
                if(x<0||x>W||y<0||y>H || Math.min(x,W-x,y,H-y)>198)continue;
                if(land(x,y)){p={x,y};break;}
              }
            }
          }
        } else {
          const phase=hash2(ox,oy)*2*Math.PI;
          p=findPlot(ox,oy,8,1052,phase,(x,y)=>land(x,y)&&!walkways.some(w=>Math.hypot(w.x-x,w.y-y)<w.r));
        }
        if(!p)throw new Error("No clear tree plot "+ox+","+oy);
        it.x=p.x;it.y=p.y;
      }
      leaves.add(artBounds(it));
      const r=root(it,it.x,it.y,edge);if(r)roots.add(r);
    }
    for(const it of decorItems)if(isTree(it))placeTree(it,false);
    for(const it of forestEdge)placeTree(it,true);
    for(const it of decorItems){
      if(!light.has(it.kind))continue;
      const ox=it.x,oy=it.y, season=seasonAt(ox,oy);
      const valid=(x,y)=>{
        const b=artBounds(it,x,y);
        const nearCar=it.kind!=="lamp" && DRIVE_CLEARINGS.some(p=>Math.hypot(x-p.x,y+18-p.y)<p.r+56);
        return !nearCar && hard.clear(b)&&leaves.clear(b)&&soft.clear(b);
      };
      if(!valid(ox,oy)){
        const land=(x,y)=>seasonAt(x,y)===season && !isWaterAt(x,y,16) && !isRoadAt(x,y,10)
          && valid(x,y) && !walkways.some(w=>Math.hypot(w.x-x,w.y-y)<w.r);
        const phase=hash2(ox,oy)*2*Math.PI;
        const p=(it.kind==="lamp" && findPlot(ox,oy,8,240,phase,(x,y)=>isRoadAt(x,y,80)&&land(x,y)))
          || findPlot(ox,oy,8,1088,phase,land);
        if(!p)throw new Error("No clear accent plot "+it.kind+" "+ox+","+oy);
        Object.assign(it,p);
        if(Number.isInteger(it.octLampIdx))Object.assign(storyPoints.octLamps[it.octLampIdx],p);
      }
      hard.add(artBounds(it));
    }
  }

  function buildSpotsAndDecor(data) {
    spots = [];
    decorItems = [];
    forestEdge = buildForestEdge();
    obstacles = [];
    storyPoints = { flowers: [], octLamps: [], julyBench: null, bonya: null, sepHome: null };
    const months = (data && data.months) || [];
    const reservedZones = [
      { x: START_POS.x, y: START_POS.y, r: 95 },
      { x: CAR_START.x, y: CAR_START.y, r: 95 },
      { x: DIARY_POS.x, y: DIARY_POS.y, r: 58 },
      { x: HALF_X, y: HALF_Y, r: 175 },
      // Открытые полянки для свободного проезда и дрифта Audi RS (включая тестовые зоны!)
      ...DRIVE_CLEARINGS,
      { x: MAIN_BRIDGE.x, y: MAIN_BRIDGE.y, r: 85 },
      { x: FOOT_BRIDGE.x, y: FOOT_BRIDGE.y, r: 70 },
      { x: SPRING_POOL.x, y: SPRING_POOL.y, r: 88 },
    ];

    // 0. Сияющий «Дневник нашего 2026» прямо у старта на зимней тропинке!
    storyPoints.diary = { x: DIARY_POS.x, y: DIARY_POS.y };
    spots.push({
      id: "story-diary",
      kind: "story",
      storyId: "diary",
      monthIdx: 0,
      label: "Дневник нашего 2026",
      place: "Миша оставил его прямо на тропинке для тебя",
      x: DIARY_POS.x,
      y: DIARY_POS.y,
      doorX: DIARY_POS.x,
      doorY: DIARY_POS.y + 8,
      s: 0,
      actionText: "Поднять",
      radius: 56,
    });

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
        doorX: 577,
        doorY: 568,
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
        x: 3390,
        y: 1685,
        doorX: 3501,
        doorY: 1732,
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

    // Автобусная остановка и Маршрутка №30 на обочине в стороне от входной аллеи «Астрона»
    decorItems.push({ kind: "bus_stop", x: 3692, y: 1744, s: 2.3 });
    decorItems.push({ kind: "bus30", x: 3640, y: 1844, s: 3 });
    reservedZones.push({ x: 3501, y: 1755, r: 80 });
    reservedZones.push({ x: 3692, y: 1744, r: 78 });
    reservedZones.push({ x: 3640, y: 1844, r: 132 });

    // 3. Сюжетные точки и живые события (проходятся в ЛЮБОМ порядке!)
    // 3a. Март (весна NE): 3 цветочка вдоль весеннего проспекта
    [[2290, 560], [2484, 710], [2730, 565]].forEach(([fx, fy], idx) => {
      storyPoints.flowers.push({ id: `fl-${idx + 1}`, x: fx, y: fy, colorIdx: idx });
      reservedZones.push({ x: fx, y: fy, r: 36 });
    });

    // 3b. Май (весна NE): малышка Боня на цветущем весеннем лугу за ручьём
    const bonyaX = 3270;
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

    // 3d. Июль (лето SE): Бульвар 75-летия Победы и ЖК «Ясная поляна» (полностью южнее центральной дороги, 0 перекрытий!)
    [
      { x: 2185, y: 1550, variant: 0 },
      { x: 2815, y: 1570, variant: 1 },
      { x: 3185, y: 1450, variant: 2 },
    ].forEach((tw) => {
      decorItems.push({ kind: "yasnaya_tower", x: tw.x, y: tw.y, s: 3, variant: tw.variant });
      reservedZones.push({ x: tw.x, y: tw.y - 45, r: 165 });
      reservedZones.push({ x: tw.x + 12, y: tw.y + 32, r: 95 });
    });

    // Сухой пешеходный фонтан южнее бульвара
    const fountX = 2830;
    const fountY = 2075;
    decorItems.push({ kind: "park_fountain", x: fountX, y: fountY, s: 2.1 });
    reservedZones.push({ x: fountX, y: fountY, r: 115 });

    // 2 деревянные перголы и детская площадка в зелёной зоне бульвара
    decorItems.push({ kind: "pergola", x: 2560, y: 2115, s: 3 });
    reservedZones.push({ x: 2560, y: 2115, r: 95 });
    decorItems.push({ kind: "pergola", x: 3180, y: 2120, s: 3 });
    reservedZones.push({ x: 3180, y: 2120, r: 95 });
    decorItems.push({ kind: "playground", x: 3480, y: 2220, s: 3 });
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
    reservedZones.push({ x: jBenchX, y: jBenchY, r: 124 });
    reservedZones.push({ x: jBenchX, y: jBenchY + 58, r: 78 });

    // Бульварные лавочки и Г-образные фонари (аккуратно вне дороги и вдали от К&Б!)
    [2280, 2960, 3140, 3310].forEach((bx, bi) => {
      const side = bi % 2 === 0 ? -92 : 92;
      const by = blvdY(bx) + side;
      if (!isRoadAt(bx, by, 18) && Math.hypot(bx - 2520, by - 1705) > 190 && Math.hypot(bx - fountX, by - fountY) > 105) {
        decorItems.push({ kind: "bench", variant: bi % 2 === 0 ? "boulevard" : "stone", x: bx, y: by, s: 2.1 });
        reservedZones.push({ x: bx, y: by, r: 46 });
        reservedZones.push({ x: bx, y: by + 56, r: 74 });
      }
    });
    [2240, 2400, 2760, 3040, 3260, 3490].forEach((lx, li) => {
      const ly = blvdY(lx) + (li % 2 === 0 ? -82 : 82);
      if (!isRoadAt(lx, ly, 12) && Math.hypot(lx - 2520, ly - 1705) > 155) {
        decorItems.push({ kind: "lamp", variant: li % 3 === 0 ? "bollard" : "l_lamp", x: lx, y: ly, s: 2.1 });
        reservedZones.push({ x: lx, y: ly, r: 36 });
      }
    });

    // 3f. Октябрь (осень SW): 4 сюжетных фонаря вдоль изогнутой золотой южной аллеи!
    [780, 1120, 1420, 1710].forEach((lx, idx) => {
      const ly = Math.round(southRoadY(lx) + (idx % 2 === 0 ? -68 : 68));
      decorItems.push({ kind: "lamp", variant: "vintage", x: lx, y: ly, s: 2.2, octLampIdx: idx });
      storyPoints.octLamps.push({ idx, x: lx, y: ly });
      reservedZones.push({ x: lx, y: ly, r: 46 });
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

    // Оформление Центральной площади (4 каменных вазона и двойные фонари; лавочки у кромки брусчатки убраны!)
    [[-126, -114], [126, -114], [-126, 114], [126, 114]].forEach(([dx, dy]) => {
      decorItems.push({ kind: "planter", x: HALF_X + dx, y: HALF_Y + dy, s: 2.2, season: seasonAt(HALF_X + dx, HALF_Y + dy) });
    });
    decorItems.push({ kind: "lamp", variant: "double", x: HALF_X - 134, y: HALF_Y - 46, s: 2.2 });
    decorItems.push({ kind: "lamp", variant: "double", x: HALF_X + 134, y: HALF_Y - 46, s: 2.2 });

    // 5. РАЗНООБРАЗНАЯ ГОРОДСКАЯ ЗАСТРОЙКА (реалистичный масштаб s=3: 1-й этаж выше персонажей, крупные пекарня, дома и 5-этажки!)
    const townBuildings = [
      // Зимнее Медведево (NW)
      { kind: "midrise5", x: 306, y: 465, s: 3, style: "panel", winter: true },
      { kind: "townhouse2", x: 1520, y: 485, s: 3, style: "sage", winter: true },
      { kind: "house", x: 1390, y: 925, s: 3, roof: "blue", winter: true },
      { kind: "midrise5", x: 1710, y: 1050, s: 3, style: "slate", winter: true },
      { kind: "gazebo", x: 760, y: 816, s: 2.6, winter: true },
      { kind: "kiosk", x: 1140, y: 1155, s: 3, kioskKind: "coffee" },
      { kind: "notice_board", x: 1240, y: 558, s: 2.2, winter: true },
      { kind: "year_sign", x: 1090, y: 562, s: 2.2, winter: true, text: String((data && data.meta && data.meta.year) || 2026) },

      // Весенний луг и улочки (NE)
      { kind: "kiosk", x: 2140, y: 525, s: 3, kioskKind: "flowers" },
      { kind: "townhouse2", x: 2600, y: 470, s: 3, style: "ochre", winter: false },
      { kind: "midrise5", x: 3480, y: 480, s: 3, style: "brick", winter: false },
      { kind: "house", x: 2320, y: 975, s: 3, roof: "orange", winter: false },
      { kind: "gazebo", x: 3225, y: 990, s: 2.6, winter: false },
      { kind: "townhouse2", x: 3540, y: 1085, s: 3, style: "sage", winter: false },
      { kind: "notice_board", x: 2050, y: 745, s: 2.2, winter: false },

      // Летний Бульвар (SE)
      { kind: "kiosk", x: 2135, y: 1715, s: 3, kioskKind: "bakery" },
      { kind: "house", x: 2070, y: 2225, s: 3, roof: "green", winter: false },
      { kind: "townhouse2", x: 3050, y: 2375, s: 3, style: "ochre", winter: false },

      // Осенний квартал (SW)
      { kind: "midrise5", x: 1355, y: 1655, s: 3, style: "brick", winter: false },
      { kind: "kiosk", x: 1095, y: 1595, s: 3, kioskKind: "coffee" },
      { kind: "townhouse2", x: 470, y: 2245, s: 3, style: "terracotta", winter: false },
      { kind: "townhouse2", x: 1560, y: 2255, s: 3, style: "ochre", winter: false },
      { kind: "gazebo", x: 825, y: 2235, s: 2.6, winter: false },
      { kind: "house", x: 1755, y: 2245, s: 3, roof: "red", winter: false },
      { kind: "midrise5", x: 370, y: 1655, s: 3, style: "slate", winter: false },
    ];

    townBuildings.forEach((tb) => {
      decorItems.push(tb);
      const r = tb.kind === "midrise5" ? 160 : (tb.kind === "townhouse2" ? 130 : (tb.kind === "kiosk" ? 120 : 100));
      reservedZones.push({ x: tb.x, y: tb.y - 24, r });
      if (tb.kind === "kiosk" || tb.kind === "house" || tb.kind === "townhouse2" || tb.kind === "midrise5") {
        // Свободная площадка перед витриной/входом, чтобы случайные деревья не закрывали фасад!
        reservedZones.push({ x: tb.x + 14, y: tb.y + 42, r: tb.kind === "kiosk" ? 115 : 88 });
      }
    });

    // 6. Живые уличные скамейки, вазоны и фонари вдоль изгибов улиц и у деревянных мостиков
    const streetAccents = [
      { kind: "lamp", variant: "double", x: 830, y: Math.round(northRoadY(830) - 62), s: 2.1 },
      { kind: "lamp", variant: "vintage", x: 1470, y: Math.round(northRoadY(1470) + 64), s: 2.0 },
      { kind: "lamp", variant: "bollard", x: 1740, y: Math.round(northRoadY(1740) - 62), s: 2.0 },
      { kind: "lamp", variant: "double", x: 2380, y: Math.round(northRoadY(2380) + 64), s: 2.1 },
      { kind: "lamp", variant: "vintage", x: MAIN_BRIDGE.x - 58, y: MAIN_BRIDGE.y - 54, s: 2.0 },
      { kind: "lamp", variant: "vintage", x: MAIN_BRIDGE.x + 58, y: MAIN_BRIDGE.y + 54, s: 2.0 },
      { kind: "lamp", variant: "bollard", x: FOOT_BRIDGE.x - 46, y: FOOT_BRIDGE.y - 34, s: 1.9 },
      { kind: "lamp", variant: "vintage", x: Math.round(westRoadX(920) - 58), y: 920, s: 2.0 },
      { kind: "lamp", variant: "double", x: Math.round(westRoadX(1540) + 58), y: 1540, s: 2.1 },
      { kind: "lamp", variant: "bollard", x: Math.round(eastRoadX(960) - 56), y: 960, s: 2.0 },
      { kind: "lamp", variant: "double", x: Math.round(eastRoadX(1580) + 58), y: 1580, s: 2.1 },
      { kind: "bench", variant: "classic", x: 1435, y: Math.round(northRoadY(1435) + 66), s: 2.0, withHeart: true },
      { kind: "bench", variant: "iron", x: 2660, y: Math.round(northRoadY(2660) + 68), s: 2.0, withHeart: false },
      { kind: "bench", variant: "classic", x: SPRING_POOL.x + 86, y: SPRING_POOL.y + 34, s: 2.0, withHeart: true },
      { kind: "bench", variant: "stone", x: Math.round(westRoadX(1165) + 62), y: 1165, s: 2.0, withHeart: false },
      { kind: "bench", variant: "iron", x: 1515, y: Math.round(midRoadY(1515) + 68), s: 2.0, withHeart: true },
      { kind: "bench", variant: "classic", x: 2360, y: Math.round(midRoadY(2360) + 66), s: 2.0, withHeart: false },
      { kind: "bench", variant: "classic", x: 1320, y: Math.round(southRoadY(1320) + 68), s: 2.0, withHeart: true },
      { kind: "planter", x: 878, y: Math.round(northRoadY(878) - 58), s: 2.0, season: "winter" },
      { kind: "planter", x: 2210, y: Math.round(northRoadY(2210) + 62), s: 2.0, season: "spring" },
      { kind: "planter", x: 1020, y: Math.round(southRoadY(1020) - 62), s: 2.0, season: "autumn" },
      { kind: "planter", x: 2045, y: Math.round(southRoadY(2045) - 62), s: 2.0, season: "summer" },
      { kind: "flower_bed", x: SPRING_POOL.x - 68, y: SPRING_POOL.y + 34, s: 2.0, season: "spring" },
      { kind: "flower_bed", x: SPRING_POOL.x + 104, y: SPRING_POOL.y - 10, s: 2.0, season: "spring" },
      { kind: "birch", x: SPRING_POOL.x + 76, y: SPRING_POOL.y - 52, s: 3, season: "spring" },
      { kind: "round_tree", x: SPRING_POOL.x - 76, y: SPRING_POOL.y - 38, s: 3, season: "spring" },
      // Уютная смотровая площадка на северном развороте (граница зимы и весны!)
      { kind: "bench", variant: "iron", x: Math.round(midRoadX(330) - 82), y: 316, s: 2.0, withHeart: true },
      { kind: "lamp", variant: "vintage", x: Math.round(midRoadX(330) + 64), y: 314, s: 2.0 },
      { kind: "flower_bed", x: Math.round(midRoadX(330) + 64), y: 364, s: 2.0, season: "spring" },
      // Уютный уголок у южного разворота (граница осени и лета!)
      { kind: "bench", variant: "classic", x: Math.round(midRoadX(2220) - 84), y: 2224, s: 2.0, withHeart: true },
      { kind: "lamp", variant: "vintage", x: Math.round(midRoadX(2220) + 62), y: 2226, s: 2.0 },
    ];
    streetAccents.forEach((sa) => {
      if (!isRoadAt(sa.x, sa.y, 12) && !isWaterAt(sa.x, sa.y, 12)) {
        decorItems.push(sa);
        reservedZones.push({ x: sa.x, y: sa.y, r: sa.kind === "bench" ? 56 : 40 });
        if (sa.kind === "bench") {
          reservedZones.push({ x: sa.x, y: sa.y + 56, r: 80 });
        }
      }
    });

    // 7. Таблички-полароиды с воспоминаниями (до 2 на месяц рядом со своим сундуком!)
    const structures=[
      ...spots.filter(sp=>sp.kind==="building"&&!sp.isPavilion),
      ...decorItems.filter(it=>STRUCTURE_ART[structureKey(it)]),
    ].map(it=>artBounds(it));
    const walkways=[
      {x:START_POS.x,y:START_POS.y,r:34},{x:CAR_START.x,y:CAR_START.y,r:52},
      ...spots.filter(sp=>sp.kind==="building" || sp.kind==="story" || sp.kind==="finale")
        .map(sp=>({x:sp.doorX,y:sp.doorY,r:28})),
      ...decorItems.filter(it=>it.kind==="kiosk").map(it=>({x:it.x-42,y:it.y+24,r:28})),
      ...storyPoints.flowers.map(f=>({x:f.x,y:f.y,r:16})),
      ...sideQuestItems.map(f=>({x:f.x,y:f.y,r:16})),
    ];
    for (let i = 0; i < 12; i++) {
      const m = months[i];
      if (!m || !Array.isArray(m.memories) || !m.memories.length) continue;
      const picks = m.memories.slice(0, 2);
      const base = CHEST_COORDS[i];
      picks.forEach((mem, pi) => {
        const plot=placePhotoBoard(base,pi,structures,walkways);
        if(!plot) throw new Error("No clear plot for memory "+mem.id);
        const {x:px,y:py}=plot, postFootY=py;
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
          postFootY,
          doorX: px,
          doorY: postFootY + 18,
          s: i * 1000 + pi * 100,
          actionText: "Смотреть",
          radius: 48,
        });
        reservedZones.push({ x: px, y: py, r: 44 });
      });
    }

    // 8. Живая асимметричная рассадка рощиц, кустов, клумб и природных полянок (Stardew Valley)
    const quadrants = [
      { x0: 190, x1: HALF_X - 50, y0: 190, y1: HALF_Y - 50, season: "winter", seed: 107 },
      { x0: HALF_X + 50, x1: W - 190, y0: 190, y1: HALF_Y - 50, season: "spring", seed: 211 },
      { x0: HALF_X + 50, x1: W - 190, y0: HALF_Y + 50, y1: H - 190, season: "summer", seed: 313 },
      { x0: 190, x1: HALF_X - 50, y0: HALF_Y + 50, y1: H - 190, season: "autumn", seed: 419 },
    ];
    quadrants.forEach((q) => {
      const rng = mulberry32(q.seed);
      const placed = [];
      const canPlace = (dx, dy, minSpacing) => {
        if (dx < 185 || dx > W - 185 || dy < 185 || dy > H - 185) return false;
        if (isRoadAt(dx, dy, 42) || isWaterAt(dx, dy, 28)) return false;
        for (let k = 0; k < reservedZones.length; k++) {
          if (Math.hypot(reservedZones[k].x - dx, reservedZones[k].y - dy) < reservedZones[k].r) return false;
        }
        for (let k = 0; k < placed.length; k++) {
          if (Math.hypot(placed[k].x - dx, placed[k].y - dy) < minSpacing) return false;
        }
        return true;
      };
      const pickNature = (dx, dy, s, r, isSub) => {
        if (s === "winter") {
          if (!isSub && r < 0.38) return { kind: "pine", x: dx, y: dy, s: 3, season: "winter" };
          if (!isSub && r < 0.56) return { kind: "birch", x: dx, y: dy, s: 3, season: "winter" };
          if (!isSub && r < 0.68) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "winter" };
          if (r < 0.78) return { kind: "snow_mound", x: dx, y: dy, s: 2 };
          if (r < 0.87) return { kind: "snowman", x: dx, y: dy, s: 2.1 };
          if (r < 0.94) return { kind: "rock", x: dx, y: dy, s: 2, winter: true };
          return { kind: "stump", x: dx, y: dy, s: 2, winter: true };
        }
        if (s === "spring") {
          if (!isSub && r < 0.30) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "spring" };
          if (!isSub && r < 0.46) return { kind: "birch", x: dx, y: dy, s: 3, season: "spring" };
          if (!isSub && r < 0.56) return { kind: "pine", x: dx, y: dy, s: 3, season: "spring" };
          if (r < 0.72) return { kind: "bush", x: dx, y: dy, s: 2, season: "spring" };
          if (r < 0.88) return { kind: "flowers", x: dx, y: dy, s: 2, season: "spring" };
          if (r < 0.95) return { kind: "flower_bed", x: dx, y: dy, s: 2, season: "spring" };
          return { kind: "mailbox", x: dx, y: dy, s: 2, color: "#3f5fa8" };
        }
        if (s === "summer") {
          if (!isSub && r < 0.28) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "summer" };
          if (!isSub && r < 0.44) return { kind: "birch", x: dx, y: dy, s: 3, season: "summer" };
          if (!isSub && r < 0.54) return { kind: "pine", x: dx, y: dy, s: 3, season: "summer" };
          if (r < 0.72) return { kind: "bush", x: dx, y: dy, s: 2, season: "summer" };
          if (r < 0.88) return { kind: "flowers", x: dx, y: dy, s: 2, season: "summer" };
          if (r < 0.94) return { kind: "flower_bed", x: dx, y: dy, s: 2, season: "summer" };
          return { kind: "log", x: dx, y: dy, s: 2, winter: false };
        }
        if (!isSub && r < 0.30) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "autumn" };
        if (!isSub && r < 0.48) return { kind: "birch", x: dx, y: dy, s: 3, season: "autumn" };
        if (!isSub && r < 0.58) return { kind: "pine", x: dx, y: dy, s: 3, season: "autumn" };
        if (r < 0.74) return { kind: "bush", x: dx, y: dy, s: 2, season: "autumn" };
        if (r < 0.87) return { kind: "flowers", x: dx, y: dy, s: 2, season: "autumn" };
        if (r < 0.94) return { kind: "stump", x: dx, y: dy, s: 2, winter: false };
        return { kind: "log", x: dx, y: dy, s: 2, winter: false };
      };

      // Сначала создаём 11–13 уютных асимметричных рощиц (дерево + подлесок: кустик, цветы, камень/пенёк)
      let groveAttempts = 0;
      let groves = 0;
      while (groves < 12 && groveAttempts < 240) {
        groveAttempts++;
        const gx = Math.round(q.x0 + rng() * (q.x1 - q.x0));
        const gy = Math.round(q.y0 + rng() * (q.y1 - q.y0));
        if (!canPlace(gx, gy, 74)) continue;
        const s = seasonAt(gx, gy);
        const mainTree = pickNature(gx, gy, s, rng() * 0.54, false);
        placed.push(mainTree);
        decorItems.push(mainTree);
        groves++;

        // Компаньоны в рощице (подлесок с естественным смещением)
        const comps = 2 + (rng() > 0.45 ? 1 : 0);
        for (let ci = 0; ci < comps; ci++) {
          const ang = rng() * Math.PI * 2;
          const dist = 46 + rng() * 44;
          const cx0 = Math.round(gx + Math.cos(ang) * dist);
          const cy0 = Math.round(gy + Math.sin(ang) * dist);
          if (!canPlace(cx0, cy0, 42)) continue;
          const isCompTree = ci === 0 && rng() < 0.48;
          const compItem = pickNature(cx0, cy0, seasonAt(cx0, cy0), isCompTree ? rng() * 0.54 : 0.62 + rng() * 0.36, !isCompTree);
          placed.push(compItem);
          decorItems.push(compItem);
        }
      }

      // Дополняем одиночными выразительными акцентами и полянками (всего ~72 элемента на район)
      let attempts = 0;
      const target = 72;
      while (placed.length < target && attempts < 560) {
        attempts++;
        const dx = Math.round(q.x0 + rng() * (q.x1 - q.x0));
        const dy = Math.round(q.y0 + rng() * (q.y1 - q.y0));
        if (!canPlace(dx, dy, 54)) continue;
        const item = pickNature(dx, dy, seasonAt(dx, dy), rng(), false);
        placed.push(item);
        decorItems.push(item);
      }
    });

    // 9. Твёрдые AABB-коллайдеры по основанию для ВСЕХ зданий (включая правую 3D-стену!), деревьев (только ствол!), табличек, сундуков, лавочек, фонарей и декора!
    // Append bins after the established props so existing interaction IDs stay stable.
    decorItems.push({kind:"trash_bin",x:1288,y:580,s:2},{kind:"trash_bin",x:2800,y:2144,s:2});
    // Set the native pixel step before plot clearance, bounds and collisions.
    for(const it of decorItems)if(it.kind==="log")it.s=3;
    clearStructureClips(structures,walkways);
    clearMapAccents(structures,walkways);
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
        addObs(sp.x - 14, sp.postFootY - 7, sp.x + 14, sp.postFootY, "photo_sign");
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
          // The integrated pink seat starts outside the tower’s foundation.
          addObs(it.x - 25 * sc, it.y + 1, it.x - 9 * sc, it.y + 3 * sc, "bench");
        }
      } else if (it.kind === "gazebo") {
        addObs(it.x - 19 * s, it.y - 14 * s, it.x + 19 * s, it.y, "gazebo");
      } else if (it.kind === "pond") {
        addObs(it.x - 31 * s, it.y - 13 * s, it.x + 31 * s, it.y + 12 * s, "pond");
      } else if (it.kind === "park_fountain") {
        addObs(it.x - 24 * s, it.y - 7 * s, it.x + 24 * s, it.y + 7 * s, "fountain");
      } else if (it.kind === "playground") {
        addObs(it.x - 23 * s, it.y - 10 * s, it.x + 31 * s, it.y + 5 * s, "playground");
      } else if (it.kind === "pergola") {
        addObs(it.x - 24 * s, it.y - 11 * s, it.x + 24 * s, it.y, "pergola");
      } else if (it.kind === "bus_stop") {
        addObs(it.x - 25 * s, it.y - 12 * s, it.x + 26 * s, it.y, "bus_stop");
      } else if (it.kind === "bus30") {
        const g = window.PixelSprites.getMarshrutka30Geometry(it.x, it.y, it.s, false);
        addObs(g.x0, g.y0, g.x1, g.y1, "bus30");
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
      } else if (it.kind === "trash_bin") {
        addObs(it.x-10,it.y-8,it.x+10,it.y+1,"trash_bin");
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
        addObs(it.x - 11*sc, it.y - 4*sc, it.x + 11*sc, it.y + sc, "log");
      }
    });

    // Проверяем только стволы опушки, до которых можно дойти; кроны
    // не препятствуют движению персонажа или машины.
    for (const tree of forestEdge) {
      const hw = tree.kind === "birch" ? 11 : 13;
      const x0 = Math.max(100, tree.x - hw);
      const y0 = Math.max(110, tree.y - 11);
      const x1 = Math.min(W - 100, tree.x + hw);
      const y1 = Math.min(H - 100, tree.y + 2);
      addObs(x0, y0, x1, y1, "tree_trunk");
    }

    // 9б. Честные сплошные коллайдеры берегов весеннего ручья и заводи вплотную к перилам мостиков (0 щелей воды!)
    const addBrookSpan = (yStart, yEnd) => {
      for (let wy = yStart; wy < yEnd; wy += 24) {
        const y0 = wy;
        const y1 = Math.min(yEnd, wy + 26);
        const ym = (y0 + y1) * 0.5;
        const bx = brookX(ym);
        addObs(bx - 27, y0, bx + 27, y1, "brook");
      }
    };
    addBrookSpan(110, MAIN_BRIDGE.y - MAIN_BRIDGE.halfH);
    addBrookSpan(MAIN_BRIDGE.y + MAIN_BRIDGE.halfH, FOOT_BRIDGE.y - FOOT_BRIDGE.halfH);
    addBrookSpan(FOOT_BRIDGE.y + FOOT_BRIDGE.halfH, SPRING_POOL.y - 20);
    addObs(SPRING_POOL.x - 54, SPRING_POOL.y - 30, SPRING_POOL.x + 54, SPRING_POOL.y + 30, "pond");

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
          : (kType === "flowers" ? "Оранжерея пионов и роз для тебя" : "Горячий раф, какао и столик у окна");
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
          // The seat slats are 7â€“10 native pixels above the feet; keep the
          // couple on that board but sort them in front of the bench legs.
          seatY: it.y - 2,
          sortY: it.y + 6,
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
          doorY: it.y + 30,
          seatX: Math.round(it.x/it.s)*it.s,
          seatY: Math.round(it.y/it.s)*it.s - 9*it.s + 13,
          seatScale: it.s, sortY: it.y + 3,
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
          x: it.x + 17*it.s,
          y: it.y,
          doorX: it.x + 17*it.s,
          doorY: it.y + 32,
          seatX: Math.round(it.x/it.s)*it.s + 17*it.s,
          seatY: Math.round(it.y/it.s)*it.s - 8*it.s + 13,
          seatScale: it.s, sortY: it.y + 7*it.s,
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
          place: "Сорвать цветочек тебе в волосы",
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
          doorY: it.y + 23,
          seatX: Math.round(it.x/it.s)*it.s,
          seatY: Math.round(it.y/it.s)*it.s - 5*it.s + 13,
          sortY: it.y + it.s + 2,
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
        const g = window.PixelSprites.getMarshrutka30Geometry(it.x, it.y, it.s, false);
        spots.push({
          id: `wi-bus30-${wiSeq}`,
          kind: "world_interact",
          interactKind: "bus30",
          label: "Маршрутка №30",
          place: "Доехать до Медведево или к тебе домой",
          x: it.x,
          y: it.y,
          doorX: g.boardX,
          doorY: g.standY,
          // A relocated east-edge stop may place its painted door beyond the
          // walking margin. The cutscene can cross it; a navigation path cannot.
          approachX: clamp(g.boardX,110,W-110),
          boardX: g.boardX,
          boardY: g.boardY,
          actionText: "Сесть в 30-ю",
          radius: 70,
        });
      } else if (it.kind === "house" || it.kind === "townhouse2" || it.kind === "midrise5") {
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
  // Keep the lights in the world, not in the UI overlay: passing in front of
  // a lamp should never paint a cone or floating sparks over a character.
  function streetLightOn(it, story) {
    return typeof it.octLampIdx !== "number" || story?.octLamps?.includes(it.octLampIdx);
  }

  // One small world-space light stamp, drawn behind the actors, reused by
  // lamps and real door thresholds. No gradients or CSS filters per frame.
  let glowStamp = null;
  let litPairBuffer = null;
  const winterLampInfo = new WeakMap();
  function getWinterLampInfo(it) {
    if (winterLampInfo.has(it)) return winterLampInfo.get(it);
    let lamp = null;
    if (seasonAt(it.x, it.y) === "winter") {
      const short = it.variant === "bollard", wide = it.variant === "double";
      lamp = { x: it.x, y: it.y + (short ? 3 : 7),
        rx: short ? 32 : wide ? 76 : 64, ry: short ? 15 : wide ? 32 : 29,
        power: short ? 0.58 : 0.79 };
    }
    winterLampInfo.set(it, lamp);
    return lamp;
  }

  function drawWarmSource(ctx, lamp, anchors) {
    if (!glowStamp) {
      glowStamp = document.createElement("canvas");
      glowStamp.width = glowStamp.height = 65;
      const g = glowStamp.getContext("2d");
      const glow = g.createRadialGradient(32.5,32.5,0,32.5,32.5,32.5);
      glow.addColorStop(0, "rgba(255,217,138,.80)");
      glow.addColorStop(.38, "rgba(255,207,129,.54)");
      glow.addColorStop(.72, "rgba(242,176,107,.21)");
      glow.addColorStop(1, "rgba(232,161,91,0)");
      g.fillStyle = glow;
      g.fillRect(0,0,65,65);
    }
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * lamp.power;
    ctx.drawImage(glowStamp, Math.round(lamp.x-lamp.rx), Math.round(lamp.y-lamp.ry),
      2*lamp.rx, 2*lamp.ry);
    ctx.globalAlpha = alpha;
    let warmth = 0;
    if (anchors) for (const a of anchors) {
      const dx = (a.x-lamp.x)/lamp.rx, dy = (a.y-lamp.y)/lamp.ry;
      warmth = Math.max(warmth, lamp.power*(1-dx*dx-dy*dy));
    }
    return warmth;
  }

  function drawLitPair(ctx, entry, warmth) {
    // The pair is drawn exactly once, in normal depth order. Source-atop
    // warms only the opaque sprite pixels, never the gap between the pair.
    if (!litPairBuffer) {
      litPairBuffer = document.createElement("canvas");
      litPairBuffer.width = 224;
      litPairBuffer.height = 160;
    }
    const buf = litPairBuffer, g = buf.getContext("2d");
    const x = 2*Math.floor(entry.x/2)-112, y = 2*Math.floor(entry.y/2)-126;
    g.save();
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,buf.width,buf.height);
    g.imageSmoothingEnabled = false;
    // Keep the cached sprite on its own art grid. Apply its screen-pixel
    // offset once in the final blit, not inside this 1x lighting buffer.
    const dx=entry.pixelOffset?.x || 0, dy=entry.pixelOffset?.y || 0;
    g.translate(-x-dx,-y-dy);
    entry.draw(g);
    g.setTransform(1,0,0,1,0,0);
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = Math.min(.13, warmth*.16);
    g.fillStyle = "#ffd98a";
    g.fillRect(0,0,buf.width,buf.height);
    g.restore();
    ctx.drawImage(buf,x+dx,y+dy);
  }

  function drawStreetLightPool(ctx, it, story) {
    if (!streetLightOn(it, story) || it.variant === "l_lamp") return;
    const short = it.variant === "bollard", wide = it.variant === "double";
    const step = Math.max(1, Math.round(it.s));
    const x = Math.round(it.x / step) * step, y = Math.round(it.y / step) * step;
    const rx = short ? 6 : wide ? 15 : 10, ry = short ? 2 : 4;
    ctx.fillStyle = "rgba(255,209,127,0.12)";
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(rx * Math.sqrt(1 - (j * j) / ((ry + 0.3) ** 2)));
      ctx.fillRect(x - w * step, y + (j + 1) * step, w * 2 * step, step);
    }
  }

  function drawStreetLightAir(ctx, it, t, calm) {
    const native=Boolean(window.PixelSprites.nanoWorld.image("lamp"));
    if (!native && it.variant === "l_lamp") return;
    const step = native ? 2 : Math.max(1, Math.round(it.s));
    const x = Math.round(it.x / step) * step, y = Math.round(it.y / step) * step;
    const short = !native && it.variant === "bollard", h = native ? 28 : short ? 7 : 22;
    const count = short ? 3 : 6, row = short ? 2 : 4;
    ctx.save();
    const baseAlpha = ctx.globalAlpha;
    ctx.fillStyle = "#ffcf74";
    for (let j = 0; j < count; j++) {
      const half = (!native && it.variant === "double" ? 7 : short ? 2 : 3) + j;
      ctx.globalAlpha = baseAlpha * (0.095 - j * 0.011);
      ctx.fillRect(x - half * step, y + (row * j - h) * step, 2 * half * step, row * step);
    }
    if (!quietWeather?.matches && !calm && !short) {
      ctx.fillStyle = "#fff2ae";
      for (let j = 0; j < 3; j++) {
        const a = t * (0.38 + j * 0.04) + j * 2.4 + it.x;
        ctx.globalAlpha = baseAlpha * (0.30 + Math.sin(a * 2) * 0.24);
        ctx.fillRect(x + Math.round(5 * Math.sin(a)) * step,
          y - Math.round(12 + 6 * Math.cos(a)) * step, step, step);
      }
    }
    ctx.restore();
  }

  // Evergreen swags on the winter pavilion.
  // Use the pavilion’s snapped origin, depth and fade (never the HUD).
  function drawWinterTrim(ctx, it) {
    const s = Math.max(1, Math.round(it.s));
    const x = Math.round(it.x / s) * s, y = Math.round(it.y / s) * s;
    const px = (dx, dy, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx*s, y + dy*s, w*s, h*s);
    };
    for (const start of [-17, 0]) {
      for (let i=0; i<17; i++) {
        const sag = Math.round(3*Math.sin(Math.PI*i/16)), dy = -23+sag;
        px(start+i,dy,1,2,"#2c5045");
        if (!(i%3)) px(start+i,dy+1,2,1,"#54816a");
        if (i===4 || i===12) {
          px(start+i,dy+2,1,2,"#b97c51");
          px(start+i,dy+2,1,1,"#ffe6a3");
        }
      }
    }
    px(-2,-24,2,2,"#aa4c51"); px(1,-24,2,2,"#bc5d5a");
    px(0,-23,1,3,"#d28a62");
  }

  function drawPorchDetail(ctx, it, t) {
    const s = Math.max(1, Math.round(it.s));
    const x = Math.round(it.x / s) * s, y = Math.round(it.y / s) * s;
    const px = (dx, dy, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx * s, y + dy * s, w * s, h * s);
    };
    if (it.kind === "house") {
      // Curtains, a geranium behind the glass, a little light under the sill.
      px(-17,-18,2,6,"#af7560"); px(-16,-18,1,3,"#dfad84");
      px(-11,-18,1,5,"#b57b66"); px(-15,-13,2,2,"#7d573c");
      px(-15,-15,1,2,"#586b43"); px(-16,-15,2,1,"#d98279");
      if (it.winter) {
        const tm = quietWeather?.matches ? 1 : t;
        // Pale woodsmoke rises only from the actual chimney. No new particles.
        for (let j=0; j<4; j++) {
          const u = (j/4 + tm * 0.17 + it.y * 0.013) % 1;
          const dx = Math.round(u*5 + Math.sin(u*6 + it.x)*1.5);
          px(13+dx, -47-Math.round(u*10), 2+Math.floor(u*2), 1,
            u < 0.6 ? "rgba(230,228,216,.45)" : "rgba(224,226,217,.23)");
        }
      }
    } else {
      // A slack string of five shaded amber bulbs fixed to the swing beam.
      for (let i=0; i<10; i++) {
        const sag = Math.round(3*Math.sin((i+0.5)*Math.PI/10));
        px(-20+4*i,-26+sag,4,1,"#493c32");
        if ((i & 1) === 0) {
          px(-19+4*i,-25+sag,2,2,"#af7247");
          px(-19+4*i,-25+sag,1,1,"#fff0ad");
        }
      }
    }
  }

  // Pixel furniture workshop. Only the small unlettered wood/metal plates
  // are cached; text stays in CrispText and real photographs are never baked.
  const plates=new Map();
  function plateCanvas(key,paint) {
    let c=plates.get(key);
    if(!c) {
      c=document.createElement("canvas"); c.width=64; c.height=56;
      const g=c.getContext("2d");g.imageSmoothingEnabled=false;
      paint((x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(32+x,44+y,w,h);});
      plates.set(key,c);
    }
    return c;
  }
  function plate(ctx,it,key,paint) {
    const c=plateCanvas(key,paint);
    const s=Math.max(1,Math.round(it.s||2)),x=Math.round(it.x/s)*s,y=Math.round(it.y/s)*s;
    const smooth=ctx.imageSmoothingEnabled;
    if(smooth) ctx.imageSmoothingEnabled=false;
    ctx.drawImage(c,x-32*s,y-44*s,64*s,56*s);
    if(smooth) ctx.imageSmoothingEnabled=true;
  }
  function propBrush(ctx,it) {
    const s=Math.max(1,Math.round(it.s||2)),x=Math.round(it.x/s)*s,y=Math.round(it.y/s)*s;
    return (dx,dy,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x+dx*s,y+dy*s,w*s,h*s);};
  }
  const fixtureWood={ink:"#392b2c",deep:"#684335",mid:"#a06a49",honey:"#c58c5a",light:"#e4b782",
    iron:"#38404a",metal:"#73818a",bolt:"#bdc8bc",gold:"#b98546",glint:"#f5d399"};
  function timber(px,x,y,w,h) {
    const p=fixtureWood;
    px(x,y,w,h,p.ink);px(x+1,y+1,w-2,h-2,p.mid);
    px(x+1,y+1,w-2,1,p.light);px(x+1,y+h-2,w-2,1,p.deep);
    if(w>=12){px(x+3,y+2,Math.min(w-6,5),1,p.honey);px(x+w-6,y+h-3,3,1,p.deep);}
  }
  function post(px,x,y,w,h) {
    const p=fixtureWood;
    px(x,y,w,h,p.ink);px(x+1,y+1,w-2,h-1,p.mid);
    px(x+1,y+2,1,h-4,p.honey);px(x,y+h-3,w,2,p.iron);px(x+1,y+h-3,w-2,1,p.metal);
  }
  function tack(px,x,y) {px(x,y,2,2,fixtureWood.iron);px(x,y,1,1,fixtureWood.bolt);}
  function shingleRoof(px,half,eave,season) {
    const p=fixtureWood;
    for(let i=0;i<5;i++){
      const l=-half+5-i,r=half-4+i,dy=eave-6+i;
      px(l,dy,r-l,2,i===0?p.ink:i===1?"#c28a60":i===2?"#956147":"#744c3c");
      for(let j=l+3+(i%2)*2;j<r-1;j+=6) px(j,dy,1,1,i<3?"#d6a177":"#543d35");
    }
    px(-half,eave-1,2*half,3,p.ink);px(-half+1,eave-1,2*half-2,1,p.honey);
    if(season==="winter"){
      px(-half+4,eave-7,half+8,2,"#b5ced8");px(-half+5,eave-7,half+3,1,"#f0f7f5");
      px(-half+2,eave-5,10,2,"#deeced");px(-half+3,eave-3,2,2,"#cedfe4");
      px(half-9,eave-4,6,2,"#dbe9eb");px(half-5,eave-3,3,2,"#b7d0de");
    } else if(season==="autumn") {
      px(-half+4,eave-4,4,1,"#d8a448");px(-half+6,eave-5,2,1,"#e8c66c");
      px(half-7,eave-3,3,1,"#ac5d37");
    }
  }
  function drawTownSign(ctx,it) {
    const s=it.s,year=it.kind==="year_sign",season=it.winter?"winter":seasonAt(it.x,it.y),p=fixtureWood;
    window.PixelSprites.drawUnifiedShadowWorld(ctx,it.x,it.y,s,{kind:"box",xLeft:year?-9:-11,xRight:year?9:11,yBase:0,height:28,scale:.30});
    plate(ctx,it,it.kind+":"+season,px=>{
      if(year) {
        post(px,-11,-24,5,25);post(px,6,-24,5,25);
        timber(px,-15,-28,30,18);timber(px,-17,-27,34,16);
        // Slender outer rails surround an uninterrupted dark field for the date.
        px(-13,-24,26,10,"#684336");px(-12,-23,24,8,"#764d3b");
        px(-10,-23,6,1,"#875942");px(4,-17,6,1,"#6b4638");
        for(const x of [-16,13]) {px(x,-25,3,12,p.iron);px(x,-24,1,9,p.metal);tack(px,x,-24);tack(px,x,-15);}
        shingleRoof(px,19,-29,season);
        // A little brass carriage lantern hangs from an iron hook on the right.
        px(14,-29,8,2,p.iron);px(20,-28,2,4,p.iron);
        px(18,-24,5,2,p.ink);px(19,-22,4,5,p.gold);px(20,-22,2,3,"#ffe7a4");px(19,-17,4,2,p.iron);
        if(season==="winter"){
          px(-12,-10,7,3,"#863c4c");px(-11,-10,5,1,"#e28b77");px(-9,-7,3,5,"#aa5158");
          px(-7,-5,2,5,"#bf6965");px(-7,-2,2,1,"#e7c48e");
        }
      } else {
        post(px,-12,-23,4,24);post(px,8,-23,4,24);timber(px,-15,-26,30,19);
        px(-12,-23,24,13,"#aa7851");
        for(let i=0;i<27;i++)px(-12+(i*7)%24,-23+(i*5)%13,1,1,i%2?"#cf9b66":"#936747");
        const paper=(x,y,w,h,body,shade)=>{
          px(x+1,y+1,w,h,"#7e5744");px(x,y,w,h,body);px(x,y+h-1,w,1,shade);
          px(x+1,y+2,w-2,1,shade);px(x+1,y+4,Math.max(1,w-4),1,shade);
          px(x+Math.floor(w/2),y,1,2,"#a34649");px(x+Math.floor(w/2),y,1,1,"#f09279");
        };
        paper(-10,-22,7,9,"#f2dfb6","#c4a780");paper(-1,-21,6,7,"#d7e3dd","#9cb6ad");paper(6,-18,5,7,"#ebceb4","#c29b80");
        px(-2,-12,5,1,"#bd7f5e");tack(px,-14,-25);tack(px,12,-9);
        shingleRoof(px,18,-26,season);
      }
    });
  }

  function paintEasel(px,season) {
      // Each shoe ends exactly at the sort plane (the half-open row y-1..y).
      post(px,-9,-18,3,18);post(px,6,-18,3,18);
      px(-5,-10,10,2,"#6f4f3d");px(-4,-10,8,1,"#bc9066");
      for(let i=0;i<6;i++)px(-6+i,-11+i,2,2,"#aa7955");
      timber(px,-14,-31,28,23);px(-12,-29,24,19,"#e4d7b8");px(-11,-28,22,17,"#50453f");
      tack(px,-13,-30);tack(px,11,-10);
      shingleRoof(px,16,-31,season);
      px(-3,-32,6,2,"#444048");px(-2,-31,4,1,"#f3d7a1");
  }
  // Actual alpha is clear at x 6..21, y 17..26; row 27 is the wooden sill.
  // The matte sits UNDER the frame. Contain (rather than crop) even portraits.
  const photoWindow={x:6,y:17,w:16,h:10};
  function insetPhoto(c,img){
    const {x,y,w,h}=photoWindow;
    c.fillStyle="#46382e"; c.fillRect(x,y,w,h);
    if(img?.complete && img.naturalWidth){
      const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      const dw=Math.max(1,Math.round(img.naturalWidth*k)), dh=Math.max(1,Math.round(img.naturalHeight*k));
      c.drawImage(img,x+Math.floor((w-dw)/2),y+Math.floor((h-dh)/2),dw,dh);
    } else {
      c.fillStyle="#81989a";c.fillRect(x,y,w,h);
      c.fillStyle="#596d60";c.fillRect(x,y+6,w,4);
      c.fillStyle="#edc98e";c.fillRect(x+3,y+2,2,2);
    }
  }
  const easelMasks=new Map();
  function easelArt(sp){
    const native=window.PixelSprites.nanoWorld.image("easel");
    if(native){
      if(!easelMasks.has("nano")){
        const canvas=document.createElement("canvas");
        canvas.width=native.naturalWidth;canvas.height=native.naturalHeight;
        const g=canvas.getContext("2d",{willReadFrequently:true});g.imageSmoothingEnabled=false;
        // The entire window is backed by a photo or matte. Do not copy personal pixels into a mask.
        insetPhoto(g,null);g.drawImage(native,0,0);
        const rgba=g.getImageData(0,0,canvas.width,canvas.height).data;
        easelMasks.set("nano",{canvas,ox:canvas.width/2,oy:canvas.height,rgba});
      }
      return easelMasks.get("nano");
    }
    const season=seasonAt(sp.x,sp.postFootY);
    let art=easelMasks.get(season);
    if(!art){
      // A real photo always lies fully inside the opaque mount. Sample the
      // seasonal wooden plate only: no personal images, labels or shadows.
      const canvas=plateCanvas("easel:"+season,px=>paintEasel(px,season));
      art={canvas,ox:32,oy:44,rgba:canvas.getContext("2d").getImageData(0,0,64,56).data};
      easelMasks.set(season,art);
    }
    return art;
  }
  function easelCovers(sp,art,x,y){
    return coversPoint(art,Math.floor((x-Math.round(sp.x/2)*2)/2)+art.ox,
      Math.floor((y-Math.round(sp.postFootY/2)*2)/2)+art.oy);
  }
  function drawPhotoEasel(ctx,sp,img) {
    const s=2,x=sp.x,y=sp.postFootY,season=seasonAt(x,y);
    if(window.PixelSprites.nanoWorld.draw(ctx,"easel",x,y,c=>insetPhoto(c,img))) return;
    window.PixelSprites.drawUnifiedShadowWorld(ctx,x,y,s,{kind:"box",xLeft:-8,xRight:8,yBase:0,height:31,scale:.25});
    plate(ctx,{x,y,s},"easel:"+season,px=>paintEasel(px,season));
    const ix=x-21,iy=y-55,iw=42,ih=32;
    if(img && img.complete && img.naturalWidth>0) {
      const k=Math.min(iw/img.naturalWidth,ih/img.naturalHeight);
      const w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
      ctx.save();ctx.imageSmoothingEnabled=false;
      ctx.drawImage(img,ix+Math.floor((iw-w)/2),iy+Math.floor((ih-h)/2),w,h);ctx.restore();
    } else {
      const px=propBrush(ctx,{x,y,s});px(-9,-25,18,11,"#80999a");px(-9,-20,18,6,"#657a65");
      px(-6,-23,3,3,"#f0d7a0");px(1,-21,5,2,"#586c62");px(5,-23,3,4,"#52695e");
    }
  }

  function drawStreetContainer(ctx,it) {
    const bin=it.kind==="trash_bin",season=seasonAt(it.x,it.y),p=fixtureWood;
    window.PixelSprites.drawUnifiedShadowWorld(ctx,it.x,it.y,it.s,{kind:"oval",rx:bin?6:3,ry:2,castY:bin?3:5,yBase:0,topRx:bin?6:5,topRy:2});
    plate(ctx,it,it.kind+":"+season+":"+(it.color||""),px=>{
      if(bin) {
        px(-6,-12,12,12,"#303a3b");px(-5,-11,10,10,"#53675e");
        for(let k=-4;k<=4;k+=3){px(k,-10,1,8,"#9c8970");px(k+1,-9,1,7,"#394a46");}
        px(-7,-14,14,4,"#354448");px(-6,-14,12,1,"#87968b");px(-4,-13,8,2,"#1d292c");
        px(-5,-3,10,1,"#42504b");px(-5,-1,3,2,p.iron);px(2,-1,3,2,p.iron);
        if(season==="winter")px(-7,-15,6,2,"#d7e9ee");
      } else {
        post(px,-2,-13,4,14);px(-5,-11,10,2,p.deep);
        px(-6,-18,13,8,"#303b4f");px(-4,-20,9,2,"#3d4d62");px(-3,-21,6,2,"#75859a");
        px(-5,-17,10,6,it.color||"#536f98");px(-4,-18,8,2,"#91a7bc");px(4,-17,2,6,"#46586d");
        px(-4,-15,6,2,"#273c50");px(-4,-16,6,1,"#b6c4ca");px(-2,-13,3,2,"#d9c9a7");
        px(6,-18,1,6,p.iron);px(6,-19,3,3,"#c95751");px(7,-19,2,1,"#eb8b70");
        if(season==="winter")px(-4,-21,7,2,"#e3eff1");
      }
    });
  }

  function drawGardenBed(ctx,it) {
    if(window.PixelSprites.nanoWorld.draw(ctx,"bed",it.x,it.y)) return;
    const season=it.season || seasonAt(it.x,it.y);
    window.PixelSprites.drawUnifiedShadowWorld(ctx,it.x,it.y,it.s,{kind:"box",xLeft:-13,xRight:12,yBase:3,height:12,scale:.45});
    plate(ctx,it,"flowerbed:"+season,px=>{
      timber(px,-13,-5,26,8);px(-11,-6,22,3,"#493c32");px(-11,-5,20,1,"#73533b");
      for(const x of [-12,9]){px(x,-4,3,6,fixtureWood.iron);tack(px,x,-4);}
      if(season==="winter"){px(-11,-7,18,3,"#cfdee1");px(-9,-8,12,2,"#eef4ef");return;}
      const palette=season==="autumn"?["#a55337","#d17d39","#e5b24e"]:season==="summer"?["#b54764","#e88b79","#ecc657"]:["#b67aac","#eb96a8","#f1d491"];
      for(let i=0;i<7;i++){
        const x=-10+i*3,y=-8-((i*3)%4);
        px(x,y,1,-y-5,"#4d6745");px(x+(i%2?-1:1),y+2,2,1,"#74935a");
        px(x-1,y,3,2,palette[i%3]);px(x,y-1,1,2,palette[(i+1)%3]);px(x,y,1,1,"#ffe1a3");
      }
    });
  }

  function carvedBenchHeart(c) {
    c.fillStyle="#c17d65";
    c.fillRect(25,3,1,1);c.fillRect(27,3,1,1);c.fillRect(25,4,3,1);c.fillRect(26,5,1,1);
  }
  function finishBench(ctx,it) {
    // Preserve each original bench shape, cast-iron sides and any heart.
    const px=propBrush(ctx,it),v=it.variant||"classic",s=seasonAt(it.x,it.y);
    if(v==="stone") {
      px(-12,-5,4,1,"#e3dbcf");px(-9,-4,4,1,"#a6a6a7");px(6,-5,3,1,"#b2ada7");
      px(-11,-1,2,2,"#a5a7a5");px(8,-1,2,2,"#a5a7a5");
    } else {
      const rail=v==="iron"?-7:v==="boulevard"?-10:-11;
      px(-11,rail+1,4,1,"#9d6342");px(-8,rail,3,1,"#dfad77");px(3,rail+1,5,1,"#996343");
      px(-7,-3,3,1,"#c98f59");px(1,-2,5,1,"#9f6543");
      for(const x of [-12,11]){px(x,rail,1,1,"#c0ab82");px(x,-4,1,1,"#d4b683");}
    }
    if(s==="winter"){const k=v==="stone"?-6:v==="iron"?-8:v==="boulevard"?-11:-12;
      px(-12,k-1,8,2,"#bed1d7");px(-11,k-1,6,1,"#eff5ee");px(5,k,4,1,"#cbdce0");}
    if(s==="autumn"){px(-8,-5,3,1,"#e2af55");px(-7,-6,1,1,"#c67e3e");px(5,-3,2,1,"#b76443");}
  }
  function finishLamp(ctx,it,lit) {
    const px=propBrush(ctx,it),v=it.variant||"vintage",rim="#56636c",edge="#89918d";
    px(-3,-1,6,2,"#313c43");px(-2,-2,4,1,rim);px(-1,-1,2,1,edge);
    if(v==="bollard"){px(-2,-9,4,1,rim);px(-1,-6,2,1,lit?"#dcb77a":"#65747b");return;}
    px(-2,-5,4,2,rim);px(-1,-5,2,1,edge);px(-2,-15,3,1,rim);
    if(v==="l_lamp"){px(1,-23,3,1,edge);px(5,-25,4,1,"#839199");return;}
    const bulbs=v==="double"?[-6,6]:[0];
    for(const k of bulbs){
      px(k-2,-27,4,1,rim);px(k-1,-27,2,1,edge);
      px(k-1,-24,1,2,lit?"#ffe5a0":"#8c9b9e");px(k+1,-25,1,2,lit?"#c9945d":"#60717a");
    }
  }

  // app.js challenges only Seasons.has(monthIdx). ENCOUNTERS uses April
  // (not March), July and December. Different silhouettes as well as colours
  // make the three seals distinguishable without relying on colour vision.
  const TRIAL_CHESTS={
    3:{family:"spring",id:"wind",ink:"#253e3c",side:"#344f46",base:"#467a66",lid:"#5fa487",rim:"#b3bc79",hi:"#e0dc9d",gem:"#71d9b8",light:"#ceffe3",
      seal:["..###..",".#...#.","...##..","####...","...###.",".##..#.","..###.."]},
    6:{family:"autumn",id:"sun",ink:"#482d38",side:"#663144",base:"#9d4850",lid:"#ce6a56",rim:"#df9945",hi:"#ffe098",gem:"#ffb54d",light:"#fff0aa",
      seal:["...#...",".#...#.","..###..","#.###.#","..###..",".#...#.","...#..."]},
    11:{family:"winter",id:"ice",ink:"#283751",side:"#344973",base:"#496d9b",lid:"#6c92b6",rim:"#acc8d6",hi:"#e4f2f4",gem:"#80d9ee",light:"#ecffff",
      seal:["#..#..#","##.#.##",".#####.",".#####.","..###..",".#####.","......."]},
  };
  function chestTheme(idx) {
    return (!window.Seasons || window.Seasons.has(idx)) ? TRIAL_CHESTS[idx] : null;
  }
  function drawTrialChest(ctx,sp,theme,open,t,calm) {
    const it={x:sp.x,y:sp.y,s:3},p=theme;
    window.PixelSprites.drawUnifiedShadowWorld(ctx,it.x,it.y,it.s,{kind:"box",xLeft:-11,xRight:11,yBase:0,height:17,scale:.30});
    plate(ctx,it,"trial:"+p.id+(open?":open":":sealed"),px=>{
      const ly=open?-21:-16;
      // Two feet, a recessed front and a narrower return on the right.
      px(-10,-2,5,3,p.ink);px(5,-2,5,3,p.ink);
      px(-12,-11,24,10,p.ink);px(-11,-10,19,8,p.base);px(8,-10,4,8,p.side);
      for(const x of [-10,6]){px(x,-10,3,9,p.rim);px(x,-10,1,7,p.hi);px(x+1,-3,1,1,p.ink);}
      px(-11,-2,22,1,p.rim);px(-7,-4,12,1,p.side);
      px(-11,ly+2,23,5,p.ink);px(-9,ly,18,3,p.ink);px(-10,ly+2,19,3,p.lid);
      px(9,ly+2,3,4,p.side);px(-8,ly+1,16,1,p.hi);
      for(const x of [-8,6]){px(x,ly+1,2,5,p.rim);px(x,ly+1,1,2,p.hi);}
      if(open){
        px(-11,-15,22,5,p.ink);px(-9,-14,18,3,p.side);px(-6,-12,10,1,p.gem);
        px(-8,-10,16,1,p.rim);
      } else {
        px(-12,-11,24,2,p.ink);px(-11,-11,21,1,p.rim);
      }
      // Three lid finials: a curling leaf, a sunburst, or an ice crown.
      if(p.id==="wind"){
        px(-2,ly-2,5,2,p.rim);px(0,ly-4,4,2,p.gem);px(3,ly-5,2,2,p.hi);px(-3,ly-3,2,2,p.lid);
      } else if(p.id==="sun"){
        px(-3,ly-2,6,2,p.rim);px(-2,ly-4,4,2,p.gem);px(0,ly-6,1,2,p.hi);
        px(-5,ly-4,2,1,p.hi);px(4,ly-4,2,1,p.hi);
      } else {
        px(-5,ly-2,10,2,p.rim);for(const [x,h] of [[-5,3],[-1,5],[3,3]]){px(x,ly-1-h,2,h,p.gem);px(x,ly-1-h,1,2,p.light);}
      }
      const sealY=open?-10:-13;
      px(-5,sealY,10,9,p.ink);px(-4,sealY,8,1,p.rim);px(-4,sealY+8,8,1,p.rim);
      for(let y=0;y<p.seal.length;y++)for(let x=0;x<p.seal[y].length;x++)
        if(p.seal[y][x]==="#")px(x-3,sealY+1+y,1,1,y<3?p.light:p.gem);
    });
    if(open || calm || quietWeather?.matches) return;
    const px=propBrush(ctx,it);
    for(let i=0;i<4;i++){
      const u=(t*.36+i*.25)%1,dx=Math.round((i%2?-1:1)*(10+3*Math.sin(u*3.1+i)));
      const dy=-12-Math.round(13*u);
      if(u<.88){px(dx,dy,1,1,u>.55?p.light:p.gem);if(i===0&&u>.40&&u<.68){px(dx-1,dy,3,1,p.gem);px(dx,dy-1,1,3,p.light);}}
    }
  }

  function drawDecorItem(pctx, it, t, story, busBoard, calm = false) {
    const S = window.PixelSprites;
    if (!S) return;
    switch (it.kind) {
      case "pine": case "birch": case "round_tree": drawForestTree(pctx,it,t,calm); break;
      case "bush": S.drawBush(pctx, it.x, it.y, it.s, it.season); break;
      case "rock": S.drawRock(pctx, it.x, it.y, it.s, it.winter); break;
      case "snow_mound": S.drawSnowMound(pctx, it.x, it.y, it.s); break;
      case "flowers":
        S.drawUnifiedShadowWorld(pctx,it.x,it.y,it.s,{kind:"oval",rx:5,ry:1,castY:1,yBase:0});
        S.drawFlowers(pctx,it.x,it.y,it.s,it.season);break;
      case "flower_bed": drawGardenBed(pctx,it); break;
      case "stump": S.drawStump(pctx, it.x, it.y, it.s, it.winter); break;
      case "log": S.drawLog(pctx, it.x, it.y, it.s, it.winter); break;
      case "fence": S.drawFence(pctx, it.x, it.y, it.s, it.len, it.opts); break;
      case "pond": drawLushPond(pctx, it.x, it.y, it.s, it.season, t); break;
      case "park_fountain": S.drawParkFountain(pctx, it.x, it.y, it.s, t); break;
      case "pergola": S.drawPergola(pctx, it.x, it.y, it.s, t); drawPorchDetail(pctx, it, t); break;
      case "yasnaya_tower": S.drawYasnayaTower(pctx, it.x, it.y, it.s, it.variant || 0); break;
      case "l_lamp":
        if(!S.nanoWorld.lamp(pctx,it.x,it.y,true)){S.drawLLamp(pctx,it.x,it.y,it.s,true);finishLamp(pctx,it,true);}
        break;
      case "playground": S.drawPlayground(pctx, it.x, it.y, it.s, t); break;
      case "snowman": S.drawSnowman(pctx, it.x, it.y, it.s); break;
      case "boulevard_bench": case "bench":
        if(S.nanoWorld.draw(pctx,"bench",it.x,it.y,null,it.withHeart?carvedBenchHeart:null)) break;
        if(it.kind==="boulevard_bench") S.drawBoulevardBench(pctx,it.x,it.y,it.s);
        else if (S.drawBenchVariant) S.drawBenchVariant(pctx, it.x, it.y, it.s, it.variant || "classic", it.withHeart, t);
        else S.drawBench(pctx, it.x, it.y, it.s, it.withHeart, t);
        finishBench(pctx,it); break;
      case "house": S.drawHouseSmall(pctx, it.x, it.y, it.s, it.roof, it.winter); drawPorchDetail(pctx, it, t); break;
      case "townhouse2": if (S.drawTownhouse2F) S.drawTownhouse2F(pctx, it.x, it.y, it.s, it.style, it.winter); break;
      case "midrise5": if (S.drawMidRise5F) S.drawMidRise5F(pctx, it.x, it.y, it.s, it.style, it.winter); break;
      case "kiosk": if (S.drawKiosk) S.drawKiosk(pctx, it.x, it.y, it.s, it.kioskKind, t); break;
      case "gazebo":
        if (S.drawGazebo) {
          S.drawGazebo(pctx, it.x, it.y, it.s, it.winter);
          if (it.winter) drawWinterTrim(pctx, it);
        }
        break;
      case "planter": {
        S.drawPlanterUrn(pctx,it.x,it.y,it.s,it.season);
        const px=propBrush(pctx,it);
        px(-5,-4,10,1,"#797a72");px(-4,-5,7,1,"#e0cba6");
        px(-3,-3,1,3,"#d4c2aa");px(1,-3,1,3,"#9c8b7e");
        px(-3,0,6,1,"#6d665f");px(-4,1,8,1,"#81786d");
        if(it.season==="winter"){px(-4,-9,4,1,"#e6eeed");px(2,-7,2,1,"#ba6b61");}
        break;
      }
      case "year_sign":
      case "notice_board": drawTownSign(pctx,it); break;
      case "trash_bin":
      case "mailbox": drawStreetContainer(pctx,it); break;
      case "lamp": {
        const on = streetLightOn(it, story);
        const fl = on ? (quietWeather?.matches ? 0.65 : Math.sin(t * 2.2 + it.x * 0.05) * 0.25 + 0.65) : false;
        if (on) drawStreetLightAir(pctx, it, t, calm);
        if(S.nanoWorld.lamp(pctx,it.x,it.y,on)) break;
        if (S.drawLampVariant) S.drawLampVariant(pctx, it.x, it.y, it.s, it.variant || "vintage", fl);
        else S.drawStreetlamp(pctx, it.x, it.y, it.s, fl);
        finishLamp(pctx,it,on); break;
      }
      case "bus_stop": S.drawBusStop(pctx, it.x, it.y, it.s, null, t, { winter: false }); break;
      case "bus30":
        S.drawMarshrutka30(pctx, it.x, it.y, it.s, false, t, {skipLabel: true, ...busBoard});
        break;
      default: break;
    }
  }

  /* -------------------- Основной рендер открытого 2D-мира -------------------- */
  function draw(pctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const S = window.PixelSprites;
    const snapCamX = camX, snapCamY = camY;

    pctx.save();
    const sx = (typeof o.scaleX === "number" && o.scaleX > 0) ? o.scaleX : 0.5;
    const sy = (typeof o.scaleY === "number" && o.scaleY > 0) ? o.scaleY : sx;
    pctx.setTransform(sx, 0, 0, sy, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = "#4d7835";
    pctx.fillRect(0, 0, vw + 4, vh + 4);
    pctx.translate(-snapCamX, -snapCamY);

    // 1. Видимые 2D-чанки (640×640) — стык dx1 === next dx0 исключает 1px шов при любом плавном зуме!
    const cx0 = Math.max(0, Math.floor((snapCamX - 32) / CHUNK_SIZE));
    const cx1 = Math.min(CHUNKS_X - 1, Math.floor((snapCamX + vw + 32) / CHUNK_SIZE));
    const cy0 = Math.max(0, Math.floor((snapCamY - 32) / CHUNK_SIZE));
    const cy1 = Math.min(CHUNKS_Y - 1, Math.floor((snapCamY + vh + 32) / CHUNK_SIZE));
    pctx.save();
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.imageSmoothingEnabled = false;
    for (let cy = cy0; cy <= cy1; cy++) {
      const dy0 = Math.round((cy * CHUNK_SIZE - snapCamY) * sy);
      const dy1 = Math.round(((cy + 1) * CHUNK_SIZE - snapCamY) * sy);
      for (let cx = cx0; cx <= cx1; cx++) {
        const chCanvas = getChunk(cx, cy);
        if (!chCanvas) continue;
        const dx0 = Math.round((cx * CHUNK_SIZE - snapCamX) * sx);
        const dx1 = Math.round(((cx + 1) * CHUNK_SIZE - snapCamX) * sx);
        const dw = cx === CHUNKS_X - 1 ? Math.round(chCanvas.width * 2 * sx) : (dx1 - dx0);
        const dh = cy === CHUNKS_Y - 1 ? Math.round(chCanvas.height * 2 * sy) : (dy1 - dy0);
        pctx.drawImage(chCanvas, dx0, dy0, Math.max(1, dw), Math.max(1, dh));
      }
    }
    pctx.restore();

    const padX = 280;
    const padY = 440; // запас по высоте для высокой 9-этажки К&Б!
    const minX = snapCamX - padX;
    const maxX = snapCamX + vw + padX;
    const minY = snapCamY - 160;
    const maxY = snapCamY + vh + padY;
    const renderList = [];
    const story = o.story || null;
    const couple = Array.isArray(o.actors) ? o.actors.find(a => a.revealAnchors) : null;
    sceneWindTime=t; sceneWindCalm=Boolean(quietWeather?.matches);
    const rainLevel=o.rainLevel || 0;
    window.WorldWind?.puddles(pctx,snapCamX,snapCamY,vw,vh,t,rainLevel,seasonAt,isWaterAt,sceneWindCalm,seasonWeightAt);
    let pairWarmth = 0;
    for (const tree of forestEdge) {
      if (tree.x < snapCamX - 100 || tree.x > snapCamX + vw + 100
          || tree.y < snapCamY - 38 || tree.y > snapCamY + vh + 186) continue;
      renderList.push({
        x: tree.x, y: tree.y + 1, cover: tree, coverTree: true,
        draw: (c) => drawForestTree(c, tree, t, sceneWindCalm),
      });
    }

    // 1б. Живая рябь, блики и кувшинки на весеннем ручье и заводи
    if (maxX > 2960 && minX < 3260 && minY < 1220) {
      for (let wy = 130; wy < 1090; wy += 36) {
        if (wy < minY || wy > maxY) continue;
        const bx = brookX(wy);
        if (bridgeAt(bx, wy)) continue;
        const drift = Math.round(((t * 18 + wy * 0.7) % 24));
        const rx = Math.round((bx + Math.sin(t * 2.1 + wy * 0.04) * 6) / 2) * 2;
        const ry = Math.round((wy + drift * 0.5) / 2) * 2;
        if (!bridgeAt(rx, ry)) {
          pctx.fillStyle = "rgba(194, 244, 255, 0.78)";
          pctx.fillRect(rx - 4, ry, 8, 2);
          if ((wy % 72) === 22) {
            pctx.fillStyle = "#ffbfd6";
            pctx.fillRect(rx + 2, ry - 4, 4, 2);
          }
        }
      }
      // Кувшинки и блики на весенней заводи
      if (SPRING_POOL.x > minX - 60 && SPRING_POOL.x < maxX + 60 && SPRING_POOL.y > minY - 40 && SPRING_POOL.y < maxY + 40) {
        const wave = Math.round(Math.sin(t * 2.2) * 3) * 2;
        pctx.fillStyle = "#a8ecff";
        pctx.fillRect(SPRING_POOL.x - 24 + wave, SPRING_POOL.y - 8, 12, 2);
        pctx.fillRect(SPRING_POOL.x + 8 - wave, SPRING_POOL.y + 8, 14, 2);
        [[-18, 6, true], [20, -4, true], [4, 14, false]].forEach(([dx, dy, fl]) => {
          const lx = SPRING_POOL.x + dx;
          const ly = SPRING_POOL.y + dy;
          pctx.fillStyle = "#2d7a36";
          pctx.fillRect(lx - 6, ly - 2, 12, 6);
          pctx.fillStyle = "#5ec252";
          pctx.fillRect(lx - 4, ly - 2, 6, 2);
          if (fl) {
            pctx.fillStyle = "#ff85b3";
            pctx.fillRect(lx - 2, ly - 4, 6, 4);
            pctx.fillStyle = "#fff099";
            pctx.fillRect(lx, ly - 2, 2, 2);
          }
        });
      }
    }

    // 2. Плоский водоём пруда до Y-сортировки, а ВСЕ объёмные объекты (включая каменный фонтан!) — строго в renderList по нижней точке основания!
    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX || it.y < minY || it.y > maxY) continue;
      if (it.kind === "lamp" && streetLightOn(it, story)) {
        const lamp = getWinterLampInfo(it);
        if (lamp) pairWarmth = Math.max(pairWarmth, drawWarmSource(pctx, lamp, couple?.revealAnchors));
        else drawStreetLightPool(pctx, it, story);
      }
      if (it.kind === "pond") {
        drawDecorItem(pctx, it, t, story);
      } else {
        let sortY = it.y;
        if (it.kind === "park_fountain") sortY = it.y + Math.round(7 * (it.s || 2.1));
        else if (it.kind === "playground") sortY = it.y + Math.round(5 * (it.s || 2.1));
        else if (it.kind === "birch" || it.kind === "pine" || it.kind === "round_tree") sortY = it.y + 1;
        const coverTree = isTree(it);
        renderList.push({
          x: it.x, y: sortY, cover: coverTree || solidDecorKinds.has(it.kind) ? it : null, coverTree,
          draw: (c) => drawDecorItem(c, it, t, story, o.busBoard, sceneWindCalm),
        });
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
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY + (sp.landmark === "kb_shop" ? 240 : 0)) continue;
      if (sp.kind === "chest") {
        const isOpen = opened.has(sp.monthIdx);
        const isNext = o.nearSpotId === sp.id;
        const theme=chestTheme(sp.monthIdx);
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => {
            const calm=o.weatherStep===4 || quietWeather?.matches;
            if(S.nanoWorld.chest(c,sp.x,sp.y,theme,isOpen,isNext||!isOpen,t,calm)) return;
            if(theme) drawTrialChest(c,sp,theme,isOpen,t,calm);
            else S.drawChest(c,sp.x,sp.y,3,{open:isOpen,glow:isNext||!isOpen,locked:false,t});
          },
        });
      } else if (sp.kind === "building") {
        const bSeason = seasonAt(sp.x, sp.y);
        if (bSeason === "winter" && !sp.isPavilion) {
          // doorY is an interaction target out in the street; draw the spill
          // from the actual façade threshold, not under that invisible target.
          const door = { x: sp.doorX, y: sp.y+12, rx: 66, ry: 36, power: .74 };
          pairWarmth = Math.max(pairWarmth, drawWarmSource(pctx, door, couple?.revealAnchors));
        }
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
            cover: sp,
            landmark: sp.landmark,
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
          y: sp.postFootY, cover: sp,
          draw: (c) => drawPhotoEasel(c,sp,img),
        });
      } else if (sp.kind === "story") {
        if (sp.storyId === "diary" && !(story && story.diaryFound)) {
          renderList.push({
            x: sp.x,
            y: sp.y,
            draw: (c) => {
              if (S && S.drawDiaryPickup) {
                S.drawDiaryPickup(c, sp.x, sp.y, 2.4, t);
              } else {
                const bob = Math.round(Math.sin(t * 5) * 3);
                c.fillStyle = "#3d1c24";
                c.fillRect(sp.x - 10, sp.y - 16 + bob, 20, 16);
                c.fillStyle = "#c94a63";
                c.fillRect(sp.x - 8, sp.y - 14 + bob, 16, 12);
                c.fillStyle = "#ffe066";
                c.fillRect(sp.x - 2, sp.y - 10 + bob, 4, 4);
              }
            },
          });
        } else if (sp.storyId === "bonya" && !(story && story.bonya) && S.drawPuppy) {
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
            draw: (c) => S.drawPuppy(c, bx, by, 2, t, { dir: bDir, moving: true, phase: t * 12 }),
          });
        } else if (sp.storyId === "july_bench" && story && story.july === 2 && (o.activeQuestId === undefined || o.activeQuestId === "q-kb")) {
          renderList.push({
            x: sp.x,
            y: sp.y - 1,
            draw: (c) => {
              const bob = Math.round(Math.sin(t * 5) * 3);
              S.drawPixelHeart(c, sp.x - 8, sp.y - 42 + bob, 2, "#ff4d6d", "#ffe07d");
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

    // Светящиеся пиксельные предметы 4 уютных побочных заданий
    if (!o.hideSideQuestItems && sideQuestItems.length) {
      const colSet = o.collectedSideQuestItems || collectedSideQuestIds;
      for (let i = 0; i < sideQuestItems.length; i++) {
        const sqi = sideQuestItems[i];
        if (isSideQuestItemInSet(sqi.id, colSet)) continue;
        if (sqi.x < snapCamX - 48 || sqi.x > snapCamX + vw + 48 || sqi.y < snapCamY - 48 || sqi.y > snapCamY + vh + 64) continue;
        renderList.push({
          x: sqi.x,
          y: sqi.y,
          draw: (c) => drawSingleSideQuestItem(c, sqi, t),
        });
      }
    }

    let actorReveal = null;
    if (Array.isArray(o.actors)) {
      for (const act of o.actors) {
        renderList.push(act);
        if (act.revealAnchors) actorReveal = { anchors: act.revealAnchors, y: act.y };
      }
    }

    // Живые жители города и парка (27 NPC, Y-сортировка + фрустум-отсечение, 0 жёстких коллайдеров!)
    if (!o.hideNpcs && S && S.drawNpcCharacter && worldNpcs.length) {
      const nMinX = snapCamX - 72;
      const nMaxX = snapCamX + vw + 72;
      const nMinY = snapCamY - 72;
      const nMaxY = snapCamY + vh + 96;
      for (let i = 0; i < worldNpcs.length; i++) {
        const n = worldNpcs[i];
        const nx = n.cx + n.dodgeX;
        const ny = n.cy + n.dodgeY;
        if (nx < nMinX || nx > nMaxX || ny < nMinY || ny > nMaxY) continue;
        // Clothing belongs to the walker, not to the pixel currently under a shoe.
        const mode = n.mode || n.homeSeason;
        const point=o.frame ? o.frame.point(nx,ny) : {x:nx,y:ny};
        const bx=2*Math.round(nx/2), by=2*Math.round(ny/2);
        renderList.push({
          x: nx,
          y: Math.round(ny),
          draw: (c) => {
            c.save(); c.translate(point.x-bx,point.y-by);
            if (window.__mdReportActor) window.__mdReportActor(`npc:${n.id}`, point.x, point.y, 58, true);
            if (window.__mdIsSpeakerNpc && window.__mdIsSpeakerNpc(n.id) && window.__mdDrawSpeakerBackGlow) {
              window.__mdDrawSpeakerBackGlow(c, bx, by, "npc", t, 2);
            }
            S.drawNpcCharacter(c, n.preset, bx, by, 2, n.frame, mode, n.dir);
            if (n.bubble && Math.sin(t * 1.05 + i * 1.7) > 0.38 && S.drawNpcBubble) {
              S.drawNpcBubble(c, bx, by - 54, n.bubble, t + i * 0.4);
            }
            c.restore();
          },
        });
      }
    }

    renderList.sort((a, b) => a.y - b.y);
    const reveal = configureReveals(renderList, actorReveal, t);
    for (let i = 0; i < renderList.length; i++) {
      const entry = renderList[i];
      if (reveal && entry.depthMix) drawWithDepthReveal(pctx, entry, reveal, sx, sy, snapCamX, snapCamY);
      else if (entry === couple && pairWarmth > .02) drawLitPair(pctx, entry, pairWarmth);
      else entry.draw(pctx);
    }
    window.WorldWind?.draw?.(pctx,snapCamX,snapCamY,vw,vh,t,seasonAt,sceneWindCalm || o.weatherStep===4);
    window.WorldWind?.birds(pctx,snapCamX,snapCamY,vw,vh,t,seasonAt,sceneWindCalm);
    window.WorldWind?.drops(pctx,snapCamX,snapCamY,vw,vh,t,rainLevel,seasonAt,o.weatherStep || 1,sceneWindCalm,seasonWeightAt);

    pctx.restore();
  }

  /* -------------------- Подписи 1:1 (CrispText), 8-направленный пиксельный компас и сезонные частицы -------------------- */
  const COMPASS_CARD_E = [
    "......OO.....",
    "......OGO....",
    "......OGGO...",
    ".OOOOOOGGGO..",
    ".OGGGGGGGGGO.",
    ".OGGGGGGGGGGO",
    ".OGGGGGGGGGO.",
    ".OOOOOOGGGO..",
    "......OGGO...",
    "......OGO....",
    "......OO.....",
  ];
  const COMPASS_DIAG_SE = [
    ".OOO........",
    "OOGO........",
    "OGGGO.......",
    "OOGGGO..OOOO",
    ".OOGGGOOGGGO",
    "..OOGGGOGGGO",
    "...OOGGGGGGO",
    "....OOGGGGGO",
    "...OGGGGGGGO",
    "...OGGGGGGGO",
    "...OGGGGGGGO",
    "...OOOOOOOOO",
  ];
  const TARGET_ARROW_DOWN = [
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
  const COMPASS_DIR8_VEC = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];

  function drawCompassArrow8(ctx, cx, cy, dir8) {
    const u = 2;
    const d = ((dir8 % 8) + 8) % 8;
    const isDiag = (d & 1) === 1;
    let gh = 0;
    let gw = 0;
    let sample = null;
    if (!isDiag) {
      // 0: E (13x11), 2: S (11x13), 4: W (13x11), 6: N (11x13)
      const bh = COMPASS_CARD_E.length;
      const bw = COMPASS_CARD_E[0].length;
      if (d === 0) {
        gw = bw; gh = bh;
        sample = (x, y) => COMPASS_CARD_E[y][x];
      } else if (d === 4) {
        gw = bw; gh = bh;
        sample = (x, y) => COMPASS_CARD_E[y][bw - 1 - x];
      } else if (d === 2) {
        gw = bh; gh = bw;
        sample = (x, y) => COMPASS_CARD_E[bh - 1 - x][y];
      } else {
        gw = bh; gh = bw;
        sample = (x, y) => COMPASS_CARD_E[x][bw - 1 - y];
      }
    } else {
      // 1: SE, 3: SW, 5: NW, 7: NE (12x12)
      const bs = COMPASS_DIAG_SE.length;
      gw = bs; gh = bs;
      if (d === 1) {
        sample = (x, y) => COMPASS_DIAG_SE[y][x];
      } else if (d === 3) {
        sample = (x, y) => COMPASS_DIAG_SE[y][bs - 1 - x];
      } else if (d === 5) {
        sample = (x, y) => COMPASS_DIAG_SE[bs - 1 - y][bs - 1 - x];
      } else {
        sample = (x, y) => COMPASS_DIAG_SE[bs - 1 - y][x];
      }
    }
    const ox = Math.round((cx - (gw * u) * 0.5) / u) * u;
    const oy = Math.round((cy - (gh * u) * 0.5) / u) * u;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const ch = sample(x, y);
        if (ch === ".") continue;
        if (ch === "O") {
          ctx.fillStyle = "#261a14";
        } else {
          const topCh = y > 0 ? sample(x, y - 1) : ".";
          const leftCh = x > 0 ? sample(x - 1, y) : ".";
          ctx.fillStyle = (topCh === "O" || leftCh === "O") ? "#fff7c2" : "#ffe066";
        }
        ctx.fillRect(ox + x * u, oy + y * u, u, u);
      }
    }
  }

  function drawTargetDownArrow(ctx, cx, bottomY) {
    const u = 2;
    const gh = TARGET_ARROW_DOWN.length;
    const gw = TARGET_ARROW_DOWN[0].length;
    const ox = Math.round((cx - (gw * u) * 0.5) / u) * u;
    const oy = Math.round((bottomY - gh * u) / u) * u;
    for (let y = 0; y < gh; y++) {
      const row = TARGET_ARROW_DOWN[y];
      for (let x = 0; x < gw; x++) {
        const ch = row[x];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "O" ? "#261a14" : (ch === "H" ? "#fff7c2" : "#ffe066");
        ctx.fillRect(ox + x * u, oy + y * u, u, u);
      }
    }
  }

  const quietWeather = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function drawOverlay(ctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const CT = (!o.skipCrispText && window.CrispText) ? window.CrispText : null;
    const story = o.story || null;
    const snapCamX = camX, snapCamY = camY;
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
        putLabel(it.x, it.y - 31, it.text || "2026", "#ffe2a2", 12);
      } else if (it.kind === "yasnaya_tower" && (it.variant || 0) === 0) {
        putLabel(it.x, it.y - 305, "Ясная поляна", "#ffe4a8", 12);
      } else if (it.kind === "park_fountain") {
        putLabel(it.x, it.y + 42, "Бульвар 75-летия Победы", "#eef8ff", 12);
      } else if (it.kind === "kiosk") {
        const kLbl = it.kioskKind === "flowers" ? "Цветы" : (it.kioskKind === "bakery" ? "Пекарня" : "Кофе с собой");
        putLabel(it.x, it.y - 126, kLbl, "#fff1c7", 12);
      }
    }

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY + (sp.landmark === "kb_shop" ? 260 : 0)) continue;
      const isNear = o.nearSpotId === sp.id;
      if (isNear && (sp.kind === "chest" || sp.kind === "story" || sp.kind === "finale")) continue;
      if (sp.kind === "chest") {
        const theme=chestTheme(sp.monthIdx);
        putLabel(sp.x,sp.y+22,theme ? sp.label+" · Испытание" : sp.label,isNear?"#ffe066":theme?theme.light:"#f5f4f0",12);
      } else if (sp.kind === "building" && !sp.isPavilion) {
        const topOff = sp.landmark === "kb_shop"
          ? 645
          : (sp.landmark === "dasha_house" ? 282 : (sp.landmark === "gym" ? 246 : 238));
        const by = Math.round(sp.y - topOff);
        const boxX = sp.landmark === "gym" ? (sp.x - 54) : sp.x;
        const inView = boxX >= snapCamX + 64 && boxX <= snapCamX + vw - 64 && by >= snapCamY + 26 && by <= snapCamY + vh - 36;
        if (CT) {
          if (sp.landmark === "kb_shop" && sp.x >= snapCamX + 48 && sp.x <= snapCamX + vw - 48 && sp.y - 72 >= snapCamY + 24 && sp.y - 72 <= snapCamY + vh - 24) {
            CT.label(sp.x - 16, sp.y - 72, "Красное", { color: "#e02a2a", size: 12, outline: "#3a0d0d", align: "right" });
            CT.label(sp.x - 14, sp.y - 72, "&Белое", { color: "#f2f0ec", size: 12, outline: "#2b2b2b", align: "left" });
          } else if (sp.landmark === "gym" && boxX >= snapCamX + 48 && boxX <= snapCamX + vw - 48 && sp.y - 139 >= snapCamY + 24 && sp.y - 139 <= snapCamY + vh - 24) {
            CT.label(sp.x - 54, sp.y - 139, "фитнес-клуб", { color: "#fff5d6", size: 12, outline: "#5c1218" });
          }
          if (inView) {
            putLabel(boxX, by, sp.label, isNear ? "#ffe066" : "#fff5db", 12);
          }
        }
      } else if (sp.kind === "story") {
        const aq = o.activeQuestId;
        const showLbl =
          (sp.storyId === "diary" && !(story && story.diaryFound))
          || (sp.storyId === "bonya" && !(story && story.bonya) && (aq === undefined || aq === "q-bonya"))
          || (sp.storyId === "july_bench" && story && story.july === 2 && (aq === undefined || aq === "q-kb"));
        if (showLbl) {
          const ly = sp.storyId === "diary" ? sp.y - 34 : sp.y - 44;
          putLabel(sp.x, ly, sp.label, (isNear || sp.storyId === "diary") ? "#ffe066" : "#fff5db", 12);
        }
      } else if (sp.kind === "finale") {
        putLabel(sp.x, sp.y + 28, sp.label, "#ffe066", 12);
      }
    }

    // Подсказки к ближайшим предметам побочных заданий
    if (!o.hideSideQuestItems && sideQuestItems.length && CT) {
      const colSet = o.collectedSideQuestItems || collectedSideQuestIds;
      for (let i = 0; i < sideQuestItems.length; i++) {
        const sqi = sideQuestItems[i];
        if (isSideQuestItemInSet(sqi.id, colSet)) continue;
        if (sqi.x < minX || sqi.x > maxX || sqi.y < minY || sqi.y > maxY) continue;
        if (o.nearSideQuestItemId !== sqi.id) putLabel(sqi.x, sqi.y - 26, sqi.label, "#fff5db", 12);
      }
    }

    // Пиксельный 8-направленный компас за экраном (БЕЗ ctx.rotate!) + золотая прыгающая стрелка 12x10 прямо над целью на экране!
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
        const dir8 = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
        const bob = Math.round(Math.sin(t * 6.2)) * 2;
        const bx = ax + COMPASS_DIR8_VEC[dir8][0] * bob;
        const by = ay + COMPASS_DIR8_VEC[dir8][1] * bob;
        drawCompassArrow8(ctx, bx, by, dir8);
        if (CT && o.waypoint.label) {
          const distM = Math.round(Math.hypot(wx - (snapCamX + vw / 2), wy - (snapCamY + vh / 2)) / 10);
          CT.label(snapCamX + ax, snapCamY + ay + 22, `${o.waypoint.label} (${distM}м)`, { color: "#ffe066", size: 12, outline: "#261a14" });
        }
      } else {
        const tx = Math.round(sx / 2) * 2;
        const bobY = Math.round(Math.sin(t * 6.4) * 2) * 2;
        const ty = Math.round((wy - 36 - snapCamY) / 2) * 2 + bobY;
        drawTargetDownArrow(ctx, tx, ty);
      }
    }

    // Атмосферные сезонные частицы с плавным пространственным переходом на границах (без резкого скачка «блума»!)
    // Outdoor weather is decorative. Keep navigation markers and world art
    // intact, but spare a reduced-motion player the full-screen particle drift.
    if (quietWeather?.matches) return;
    const camPar = 0.00024;
    const weatherStep = Math.max(1, (o && o.weatherStep) || 1);
    ctx.save();
    WEATHER.forEach((p, wIdx) => {
      if (weatherStep > 1 && (wIdx % weatherStep !== 0)) return;
      // Approximate world position first so each particle belongs cleanly to its local season and fades smoothly near borders
      const parScale = 0.45 + p.layer * 0.35;
      const camShiftX = -(snapCamX * camPar * parScale);
      const camShiftY = -(snapCamY * camPar * parScale);
      const probeFx = ((((p.x + camShiftX + t * p.drift) % 1) + 1) % 1);
      const probeFy = ((((p.y + camShiftY + t * p.speed * 0.4) % 1) + 1) % 1);
      const probeWx = snapCamX + probeFx * vw;
      const probeWy = snapCamY + probeFy * vh;
      const localSeason = seasonAt(probeWx, probeWy);
      if (localSeason === "autumn") return;
      const closeSnow = localSeason === "winter" && p.layer === 2;
      if (closeSnow && Math.floor(wIdx / 3) % 4 !== 0) return;
      const fall = closeSnow ? p.speed * 0.58 : p.speed;
      const swayAmp = localSeason === "spring" ? 0.022 : 0.015;
      const fx = ((((p.x + camShiftX + t * p.drift + Math.sin(t * (1.15 + p.layer * 0.25) + p.phase) * swayAmp) % 1) + 1) % 1);
      const fy = localSeason === "summer"
        ? ((((p.y + camShiftY - t * p.speed * 0.36 + Math.cos(t * 1.35 + p.phase) * 0.024) % 1) + 1) % 1)
        : ((((p.y + camShiftY + t * fall) % 1) + 1) % 1);
      const sx = Math.round((fx * vw) / 2) * 2;
      const sy = Math.round((fy * vh) / 2) * 2;
      const wx = snapCamX + sx;
      const wy = snapCamY + sy;
      const pSeason = seasonAt(wx, wy);
      if (pSeason === "autumn") return;
      const sw = seasonWeightAt(wx, wy, pSeason, 180);
      if (sw <= 0.03) return;
      ctx.globalAlpha = sw;
      const spinFrame = Math.floor(t * p.spin + p.phase) & 3;

      if (pSeason === "winter") {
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
      } else if (pSeason === "spring") {
        const cMain = p.variant % 2 === 0 ? "rgba(255, 168, 198, 0.88)" : "rgba(255, 196, 216, 0.86)";
        const cHi = "rgba(255, 246, 250, 0.92)";
        ctx.fillStyle = cMain;
        ctx.fillRect(sx, sy, spinFrame % 2 ? 4 : 3, 2);
        ctx.fillStyle = cHi;
        ctx.fillRect(sx + 1, sy - 1, 2, 1);
      } else if (pSeason === "summer") {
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
      } // Autumn leaves belong to individual trees, including near district borders.
    });
    ctx.restore();
  }

  /* -------------------- Пиксельная мини-карта открытого города -------------------- */
  function buildMinimapBase(mw, mh) {
    const c = document.createElement("canvas");
    c.width = mw;
    c.height = mh;
    const mctx = c.getContext("2d");
    mctx.imageSmoothingEnabled = false;
    const seasonCol = {
      winter: "#dce8f7",
      spring: "#a6db63",
      summer: "#428a30",
      autumn: "#d99b43",
    };
    const step = 2;
    for (let y = 0; y < mh; y += step) {
      const wy = ((y + 1) / mh) * H;
      for (let x = 0; x < mw; x += step) {
        const wx = ((x + 1) / mw) * W;
        const rt = roadTypeAt(wx, wy);
        if (rt === "bridge") {
          mctx.fillStyle = "#b87a44";
        } else if (rt === "plaza") {
          mctx.fillStyle = "#f2c94c";
        } else if (rt === "blvd" || rt === "blvd_curb") {
          mctx.fillStyle = "#d98c6c";
        } else if (rt === "avenue") {
          mctx.fillStyle = "rgba(245, 238, 220, 0.92)";
        } else if (rt === "side") {
          mctx.fillStyle = "rgba(232, 220, 194, 0.72)";
        } else if (waterDepthAt(wx, wy) > 0) {
          mctx.fillStyle = "#48a6c7";
        } else {
          mctx.fillStyle = seasonCol[seasonAt(wx, wy)] || "#428a30";
        }
        mctx.fillRect(x, y, step, step);
      }
    }
    return c;
  }

  function drawMinimap(ctx, mw, mh, info) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const sx = mw / W;
    const sy = mh / H;
    ctx.imageSmoothingEnabled = false;
    if (!minimapBaseCanvas || minimapBaseCanvas.width !== mw || minimapBaseCanvas.height !== mh) {
      minimapBaseCanvas = buildMinimapBase(mw, mh);
    }
    ctx.drawImage(minimapBaseCanvas, 0, 0);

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
      } else if (sp.kind === "story" && sp.storyId === "diary" && info && info.diaryPending) {
        ctx.fillStyle = "#261a14";
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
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

  /* -------------------- 4 уютных побочных задания и пиксельные находки -------------------- */
  const SIDE_QUESTS = [
    {
      id: "sq_glasses",
      npcId: "w5",
      npcName: "Дедушка Николай",
      title: "Очки дедушки",
      need: 1,
      itemIds: ["sq_glasses_item"],
      itemKind: "glasses",
      hint: "Очки лежат рядом со скамейкой на зимней аллее в Медведево.",
      thanksLine: "Ох, нашли мои очки! Спасибо, золотые мои — сразу весь мир стал ярче!",
      rewardText: "Дедушка Николай счастлив!",
    },
    {
      id: "sq_croissant",
      npcId: "au1",
      npcName: "Бабушка Нина",
      title: "Свежий круассан",
      need: 1,
      itemIds: ["sq_croissant_item"],
      itemKind: "croissant",
      hint: "Загляни к пекарне на бульваре и возьми тёплый круассан.",
      thanksLine: "Ах, какой аромат! Спасибо, милые мои, пусть ваш дом всегда пахнет уютом!",
      rewardText: "Бабушка Нина благодарит вас!",
    },
    {
      id: "sq_maple_leaves",
      npcId: "su3",
      npcName: "Художница Алина",
      title: "3 кленовых листа",
      need: 3,
      itemIds: ["sq_leaf_1", "sq_leaf_2", "sq_leaf_3"],
      itemKind: "maple_leaf",
      hint: "Найди 3 ярких осенних листа в парке слева от площади.",
      thanksLine: "Какие огненные листья! Я обязательно нарисую ваш портрет в этом октябре!",
      rewardText: "Алина собрала гербарий!",
    },
    {
      id: "sq_water",
      npcId: "sp6",
      npcName: "Спортсменка Полина",
      title: "Бутылка воды",
      need: 1,
      itemIds: ["sq_water_item"],
      itemKind: "water_bottle",
      hint: "Полина забыла воду у магазина «К&Б» на летнем бульваре.",
      thanksLine: "Спасли мою тренировку! Бежим к новым рекордам вместе!",
      rewardText: "Полина снова в тонусе!",
    },
  ];

  const sideQuestItems = [
    { id: "sq_glasses_item", questId: "sq_glasses", kind: "glasses", label: "Очки дедушки", x: 1372, y: 766 },
    { id: "sq_croissant_item", questId: "sq_croissant", kind: "croissant", label: "Свежий круассан", x: 2178, y: 1756 },
    { id: "sq_leaf_1", questId: "sq_maple_leaves", kind: "maple_leaf", label: "Кленовый лист", x: 1210, y: 1965 },
    { id: "sq_leaf_2", questId: "sq_maple_leaves", kind: "maple_leaf", label: "Кленовый лист", x: 960, y: 2140 },
    { id: "sq_leaf_3", questId: "sq_maple_leaves", kind: "maple_leaf", label: "Кленовый лист", x: 1468, y: 2112 },
    { id: "sq_water_item", questId: "sq_water", kind: "water_bottle", label: "Бутылка воды", x: 2566, y: 1758 },
  ];

  const collectedSideQuestIds = new Set();

  function isSideQuestItemInSet(id, colSet) {
    if (!colSet) return false;
    if (typeof colSet.has === "function") return colSet.has(id);
    if (Array.isArray(colSet)) return colSet.includes(id);
    return Boolean(colSet[id]);
  }

  function getSideQuests() {
    return SIDE_QUESTS.map((q) => ({ ...q, itemIds: q.itemIds.slice() }));
  }

  function getSideQuestItems() {
    return sideQuestItems.map((it) => ({ ...it }));
  }

  function isSideQuestItemCollected(id) {
    return collectedSideQuestIds.has(id);
  }

  function setCollectedSideQuestItems(ids) {
    collectedSideQuestIds.clear();
    if (!ids) return;
    if (Array.isArray(ids) || ids instanceof Set) {
      for (const id of ids) collectedSideQuestIds.add(id);
    } else if (typeof ids === "object") {
      for (const k of Object.keys(ids)) if (ids[k]) collectedSideQuestIds.add(k);
    }
  }

  function resetSideQuestItems() {
    collectedSideQuestIds.clear();
  }

  function findNearSideQuestItem(wx, wy, colSet) {
    const set = colSet || collectedSideQuestIds;
    let best = null;
    let bestD = 54;
    for (let i = 0; i < sideQuestItems.length; i++) {
      const it = sideQuestItems[i];
      if (isSideQuestItemInSet(it.id, set)) continue;
      const d = Math.hypot(wx - it.x, wy - it.y);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best ? { ...best } : null;
  }

  function collectSideQuestItem(id) {
    const found = sideQuestItems.find((it) => it.id === id);
    if (!found) return null;
    collectedSideQuestIds.add(id);
    return { ...found };
  }

  function drawSingleSideQuestItem(ctx, it, t) {
    const bob = Math.round(Math.sin((t || 0) * 3.8 + it.x * 0.05) * 2) * 2;
    const cx = Math.round(it.x / 2) * 2;
    const footY = Math.round(it.y / 2) * 2;
    const u = 2;
    const S = window.PixelSprites;
    if (S && S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, cx, footY, u, { kind: "oval", rx: 6, ry: 2, castY: 2, yBase: 0 });
    } else {
      ctx.fillStyle = "rgba(18, 24, 42, 0.26)";
      ctx.fillRect(cx - 10, footY - 2, 22, 6);
    }

    // Мягкое тёплое пиксельное сияние под находкой
    const pulse = (Math.sin((t || 0) * 5.2 + it.y * 0.03) + 1) * 0.5;
    ctx.fillStyle = `rgba(255, 226, 118, ${(0.22 + pulse * 0.22).toFixed(2)})`;
    ctx.fillRect(cx - 12, footY - 18 + bob, 24, 16);
    const px = (dx, dy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(cx + dx * u, footY + (-12 + dy) * u + bob, w * u, h * u);
    };

    if (it.kind === "glasses") {
      // Пиксельные очки в тёплой оправе
      px(-6, 1, 5, 4, "#2c2230");
      px(1, 1, 5, 4, "#2c2230");
      px(-1, 2, 2, 1, "#2c2230");
      px(-5, 2, 3, 2, "#8fd6ff");
      px(2, 2, 3, 2, "#8fd6ff");
      px(-5, 2, 1, 1, "#e8f8ff");
      px(2, 2, 1, 1, "#e8f8ff");
      px(-6, 0, 2, 1, "#5c4230");
      px(4, 0, 2, 1, "#5c4230");
    } else if (it.kind === "croissant") {
      // Румяный золотистый круассан
      px(-6, 2, 12, 3, "#4f2c16");
      px(-5, 1, 10, 4, "#d98236");
      px(-4, 0, 8, 3, "#f0a94d");
      px(-2, 0, 4, 1, "#ffe08c");
      px(-4, 2, 1, 2, "#9c5321");
      px(0, 1, 1, 3, "#9c5321");
      px(3, 2, 1, 2, "#9c5321");
    } else if (it.kind === "maple_leaf") {
      // Яркий осенний кленовый лист
      px(-1, -1, 2, 6, "#54221b");
      px(-3, 0, 6, 4, "#e04628");
      px(-5, 1, 10, 2, "#f0682d");
      px(-2, -1, 4, 2, "#ff8b38");
      px(0, -2, 1, 2, "#ffc952");
      px(-2, 1, 2, 2, "#ffaa3b");
      px(0, 4, 1, 2, "#54221b");
    } else if (it.kind === "water_bottle") {
      // Прохладная спортивная бутылка воды
      px(-2, -2, 4, 2, "#2c4673");
      px(-1, -2, 2, 1, "#4aa6eb");
      px(-3, 0, 6, 7, "#243a59");
      px(-2, 1, 4, 5, "#6ec8ff");
      px(-2, 1, 1, 4, "#dff4ff");
      px(-2, 3, 4, 2, "#3580c4");
    }

    // Блестящие пиксельные искорки вокруг предмета
    const spPhase = Math.floor((t || 0) * 4 + it.x) % 4;
    if (spPhase === 0 || spPhase === 2) {
      px(-7, -2, 1, 1, "#fff8d6");
      px(6, 0, 1, 1, "#ffe066");
    } else {
      px(6, -3, 1, 1, "#fff8d6");
      px(-6, 4, 1, 1, "#ffe066");
    }
  }

  function drawSideQuestItems(ctx, camX, camY, vw, vh, t, colSet) {
    const set = colSet || collectedSideQuestIds;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < sideQuestItems.length; i++) {
      const it = sideQuestItems[i];
      if (isSideQuestItemInSet(it.id, set)) continue;
      if (it.x < camX - 48 || it.x > camX + vw + 48 || it.y < camY - 48 || it.y > camY + vh + 64) continue;
      drawSingleSideQuestItem(ctx, it, t);
    }
    ctx.restore();
  }

  /* -------------------- Живые жители открытого города (27 уникальных NPC) -------------------- */
  let worldNpcs = [];

  function buildWorldNpcs() {
    const specs = [
      // Зимнее Медведево (NW, 7 уникальных NPC)
      {
        id: "w1", name: "Бабушка Галина", preset: "babushka_galina",
        pts: [[780, northRoadY(780) - 48], [1020, northRoadY(1020) - 48]], speed: 24,
        quotes: [
          "Снежок в Медведево сегодня такой пушистый! Гуляйте, родные.",
          "Только шарфики не забывайте, ветерок с утра свежий.",
          "Приятно видеть такую дружную и светлую пару на нашей улице.",
        ],
      },
      {
        id: "w2", name: "Варя", preset: "school_f1", mode: "winter", x: 516, y: 594, dir: "right", bubble: "chat",
        quotes: [
          "У гимназии всегда так уютно зимой, правда?",
          "Смотри, какие сугробы намело у крыльца!",
          "Сегодня контрольной нет — можно спокойно погулять после уроков.",
        ],
      },
      {
        id: "w3", name: "Никита", preset: "school_m1", mode: "winter", x: 548, y: 594, dir: "left",
        quotes: [
          "Скоро снова к урокам, а вы уже успели погулять!",
          "Мы с Варей спорим, когда весна доберётся до нашего двора.",
          "У Королёвой сегодня вроде настроение нормальное… но лучше быть начеку!",
        ],
      },
      {
        id: "w4", name: "Егор", preset: "egor",
        pts: [[westRoadX(780) + 46, 780], [westRoadX(1040) + 46, 1040]], speed: 34,
        quotes: [
          "Хороший морозный денёк — самое то пройтись по району.",
          "На 30-й маршрутке до «Астрона» сейчас быстро долетите!",
          "У меня в кармане запасные варежки — зима любит шутить.",
        ],
      },
      {
        id: "w5", name: "Дедушка Николай", preset: "ded_nikolay",
        pts: [[1240, midRoadY(1240) - 48], [1500, midRoadY(1500) - 48]], speed: 24,
        sideQuestId: "sq_glasses",
        sideQuestLines: {
          ask: "Ребята, выручайте старика! Потерял очки где-то у скамейки на зимней аллее…",
          waiting: "Не видали мои очки? Они, вроде, у деревянной лавочки севернее остались.",
          ready: "Ой, да это ж мои очки! Вот спасибо вам, родные, прямо выручили!",
          done: "Теперь снова каждую снежинку вижу! Берегите друг друга, молодёжь!",
        },
        quotes: [
          "Берегите друг друга, ребята! Красивая вы пара.",
          "Раньше на этой улице только тропинка была, а теперь целый городок!",
          "Снег под ногами так славно хрустит — душа поёт.",
        ],
      },
      {
        id: "w6", name: "Соня", preset: "sonya",
        pts: [[1440, northRoadY(1440) + 48], [1740, northRoadY(1740) + 48]], speed: 34,
        quotes: [
          "Говорят, дальше на восток уже настоящая весна наступила!",
          "Так классно, что у нас можно пройти от зимы прямо в лето.",
          "Шапку новую связала — правда же, синий к снегу подходит?",
        ],
      },
      {
        id: "w7", name: "Тётя Вера", preset: "mama", x: 676, y: 1216, dir: "left",
        quotes: [
          "У вашего дома на Мира, 18 всегда светло и тепло в окошках.",
          "Заглядывайте в гости на чай с вареньем!",
          "Соседский кот опять греется на батарее в подъезде.",
        ],
      },

      // Центральная площадь 2026 (2 уникальных NPC)
      {
        id: "cp1", name: "Аня", preset: "anya_plaza", mode: "spring", x: HALF_X - 104, y: HALF_Y + 62, dir: "right", bubble: "heart",
        quotes: [
          "Какие красивые ворота-сердце на площади в этом году!",
          "Мы с Димой любим приходить сюда и смотреть на фонарики.",
          "Загадайте желание прямо под аркой — оно точно сбудется!",
        ],
      },
      {
        id: "cp2", name: "Дима", preset: "dima_plaza", mode: "spring", x: HALF_X - 72, y: HALF_Y + 62, dir: "left",
        quotes: [
          "Здесь сходятся все четыре времени года — настоящее чудо.",
          "Аня уже десять фото сделала на фоне ворот!",
          "Если пройдёте на юг, попадёте на золотую осеннюю аллею.",
        ],
      },

      // Весенний луг и ручей (NE, 6 уникальных NPC)
      {
        id: "sp1", name: "Оля", preset: "olya",
        pts: [[2080, northRoadY(2080) + 48], [2360, northRoadY(2360) + 48]], speed: 32,
        quotes: [
          "Из цветочной лавки на всю улицу пахнет свежими пионами!",
          "Купила букет маме — пусть дома будет настоящая весна.",
          "Как же здорово гулять без зимних пуховиков!",
        ],
      },
      {
        id: "sp2", name: "Максим", preset: "max",
        pts: [[2740, northRoadY(2740) - 48], [2970, northRoadY(2970) - 48]], speed: 36,
        quotes: [
          "Весенний ручеёк за мостиком сегодня так весело журчит.",
          "У берега уже проклюнулись первые белые подснежники!",
          "С моста отличный вид — обязательно задержитесь на минутку.",
        ],
      },
      {
        id: "sp3", name: "Катя", preset: "katya",
        pts: [[eastRoadX(760) - 48, 760], [eastRoadX(1040) - 48, 1040]], speed: 34,
        quotes: [
          "На лугу за ручьём видела милого щенка в фиолетовой шапочке!",
          "Кажется, его зовут Боня — такой ласковый и весёлый!",
          "В рюкзаке у меня блокнот — зарисовываю весенние деревья.",
        ],
      },
      {
        id: "sp4", name: "Илья", preset: "ilya", x: 3202, y: 1064, dir: "right", bubble: "chat",
        quotes: [
          "У весенней беседки так тихо — слышно, как птички поют.",
          "Люблю слушать музыку на прогулке, когда солнышко греет.",
          "Вечером здесь включают огоньки — прямо сказочно!",
        ],
      },
      {
        id: "sp5", name: "Настя", preset: "nastya_spring", x: 3236, y: 1064, dir: "left",
        quotes: [
          "Обожаю май за такие тёплые прогулки вдвоём!",
          "Вон там на полянке расцвели тюльпаны всех оттенков.",
          "Мы с Ильёй договорились не спешить сегодня никуда.",
        ],
      },
      {
        id: "sp6", name: "Спортсменка Полина", preset: "polina", mode: "gym",
        pts: [[2960, blvdY(2960) - 52], [3260, blvdY(3260) - 52]], speed: 46,
        sideQuestId: "sq_water",
        sideQuestLines: {
          ask: "Ох, ребята! Я перед пробежкой забыла бутылку воды у «К&Б». Принесёте, если будет по пути?",
          waiting: "Бутылка воды где-то рядом с входом в «К&Б» на бульваре. Буду очень благодарна!",
          ready: "Ура, моя вода! Спасибо огромное — спасли пробежку!",
          done: "Теперь сил хватит на пять километров! Отличного вам дня!",
        },
        quotes: [
          "Утренняя пробежка заряжает на весь день!",
          "В «Астроне» сегодня классная музыка и отличная атмосфера.",
          "Главное — не забывать разминку и глоток прохладной воды!",
        ],
      },

      // Летний Бульвар «Ясная поляна» и Астрон (SE, 7 уникальных NPC)
      {
        id: "su1", name: "Артём", preset: "artem", mode: "gym",
        pts: [[2260, blvdY(2260) - 52], [2540, blvdY(2540) - 52], [2860, blvdY(2860) - 52]], speed: 48,
        quotes: [
          "Разминка перед залом «Астрон»! Увидимся на тренировке!",
          "Сегодня отличный темп — лето само тянет на улицу.",
          "После подхода обязательно зайдите на закатный бульвар!",
        ],
      },
      {
        id: "su2", name: "Денис", preset: "denis",
        pts: [[2760, blvdY(2760) + 56], [3060, blvdY(3060) + 56], [3320, blvdY(3320) + 56]], speed: 34,
        quotes: [
          "Летний бульвар 75-летия Победы — лучшее место на закате.",
          "Под этой песней в наушниках идти одно удовольствие.",
          "Видели, как красиво блестит сухой фонтан в лучах солнца?",
        ],
      },
      {
        id: "su3", name: "Художница Алина", preset: "alina", x: 2892, y: 2068, dir: "right", bubble: "chat",
        sideQuestId: "sq_maple_leaves",
        sideQuestLines: {
          ask: "Привет, ребята! Я пишу картину о вашем годе — найдёте мне 3 ярких кленовых листа в осеннем парке?",
          waiting: "Нужно ещё немного огненных листьев из осеннего квартала слева от площади!",
          ready: "Какая красота! Эти три листа станут самым тёплым акцентом на моей картине!",
          done: "Спасибо за вдохновение! У вас правда очень красивый 2026 год!",
        },
        quotes: [
          "У сухого фонтана летом такая приятная прохлада!",
          "Свет здесь просто идеальный для акварели.",
          "Берет всегда спасает от солнца, когда рисую на пленере.",
        ],
      },
      {
        id: "su4", name: "Кирилл", preset: "kirill_kb", x: 2924, y: 2068, dir: "left",
        quotes: [
          "В «К&Б» напротив всегда есть холодная газява и хрумки.",
          "С Алиной спорим, какой вкус чипсов самый топовый!",
          "На закате скамейка у бульвара просто создана для отдыха.",
        ],
      },
      {
        id: "su5", name: "Лера", preset: "lera_bakery",
        pts: [[2140, 1790], [2330, 1812]], speed: 30,
        quotes: [
          "В пекарне только что вынули свежие круассаны с корицей!",
          "Аромат ванили долетает аж до середины бульвара!",
          "Бабушка Нина с улицы Кирова их просто обожает.",
        ],
      },
      // ВАЖНО: инвариант v120 выхода из «Астрона» — координаты (3395, 1744) не менять!
      {
        id: "su6", name: "Вика", preset: "vika", mode: "gym", x: 3395, y: 1744, dir: "right", bubble: "music",
        quotes: [
          "Бегу в «Астрон» на растяжку — там новая уютная студия!",
          "На маршрутке №30 сюда добираться супер удобно.",
          "Удачи вам на тренировке, чемпионы!",
        ],
      },
      {
        id: "su7", name: "Марина", preset: "marina_blvd",
        pts: [[2540, 2170], [2720, 2116]], speed: 28,
        quotes: [
          "Как хорошо гулять в тени пергол в тёплый июльский вечер.",
          "Соломенная шляпа — мой главный секрет хорошего настроения!",
          "В парке вечерами пахнет липой и скошенной травой.",
        ],
      },

      // Осенний квартал (SW, 5 уникальных NPC)
      {
        id: "au1", name: "Бабушка Нина", preset: "babushka_nina",
        pts: [[940, southRoadY(940) - 48], [1260, southRoadY(1260) - 48]], speed: 24,
        sideQuestId: "sq_croissant",
        sideQuestLines: {
          ask: "Милые мои, на улице Кирова сегодня прохладно… Так хочется свежего круассана из пекарни!",
          waiting: "Пекарня на летнем бульваре — там всегда самые румяные круассаны!",
          ready: "Ой, ещё тёплый! Спасибо вам огромное, порадовали старушку!",
          done: "Пусть каждый ваш день будет таким же тёплым и сладким!",
        },
        quotes: [
          "Осенью под золотыми фонарями здесь прямо как в кино.",
          "Люблю гулять по улице Кирова, когда падают листья.",
          "Молодость и доброта — самое красивое украшение.",
        ],
      },
      {
        id: "au2", name: "Саша", preset: "sasha",
        pts: [[westRoadX(1480) - 48, 1480], [westRoadX(1780) - 48, 1780]], speed: 34,
        quotes: [
          "Шуршать осенними листьями вдвоём — особое удовольствие.",
          "Люблю октябрь за тёплые свитеры и уютные вечера.",
          "Не забудьте зажечь все фонарики вдоль этой аллеи!",
        ],
      },
      {
        id: "au3", name: "Ксюша", preset: "ksyusha_coffee", x: 1018, y: 1656, dir: "right", bubble: "chat",
        quotes: [
          "Заходите в кофейню за горячим какао и рафом!",
          "С Пашей пробуем здесь каждый новый осенний напиток.",
          "Коричный латте согревает лучше любого пледа!",
        ],
      },
      {
        id: "au4", name: "Павел", preset: "pavel_coffee", x: 1052, y: 1656, dir: "left",
        quotes: [
          "Тёплый кофе в осенний вечер согревает лучше всего.",
          "В кофейне такой уютный свет — можно просидеть весь вечер.",
          "Если ищете тихий уголок — загляните в беседку южнее.",
        ],
      },
      {
        id: "au5", name: "Дедушка Пётр", preset: "ded_petr",
        pts: [[1380, midRoadY(1380) + 48], [1660, midRoadY(1660) + 48]], speed: 25,
        quotes: [
          "Красивый у вас получился год, ребята — столько света!",
          "Осень учит ценить каждый тёплый миг рядом с любимым человеком.",
          "Отличной прогулки вам по нашему городу!",
        ],
      },
    ];
    worldNpcs = specs.map((sp, i) => ({
      ...sp,
      homeSeason:seasonAt(sp.pts ? sp.pts[0][0] : sp.x,sp.pts ? sp.pts[0][1] : sp.y),
      quote: sp.quote || (sp.quotes && sp.quotes[0]) || "",
      cx: sp.pts ? sp.pts[0][0] : sp.x,
      cy: sp.pts ? sp.pts[0][1] : sp.y,
      wp: 1,
      pause: (i % 4) * 0.7,
      dir: sp.dir || "down",
      frame: 0,
      walkDistance: (i * 11) % 44,
      animT: 0,
      dodgeX: 0,
      dodgeY: 0,
    }));
  }

  function updateNpcs(dt, player, car) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    if (!worldNpcs.length) buildWorldNpcs();
    const stepDt = Math.min(0.1, Math.max(0, dt || 0));
    const carActive = Boolean(car && car.driving);
    for (let i = 0; i < worldNpcs.length; i++) {
      const n = worldNpcs[i];
      // 1. Базовый маршрут / пауза + плавный шаг по пройденной дистанции [1, 0, 2, 0]
      if (n.pts && n.pts.length >= 2) {
        if (n.pause > 0) {
          n.pause -= stepDt;
          n.frame = 0;
        } else {
          const target = n.pts[n.wp % n.pts.length];
          const dx = target[0] - n.cx;
          const dy = target[1] - n.cy;
          const d = Math.hypot(dx, dy);
          if (d < 4) {
            n.wp = (n.wp + 1) % n.pts.length;
            n.pause = 1.6 + (i % 3) * 0.9;
            n.frame = 0;
          } else {
            const mv = Math.min(d, (n.speed || 32) * stepDt);
            n.cx += (dx / d) * mv;
            n.cy += (dy / d) * mv;
            // Decide facing from the full route segment, not a shrinking
            // floating-point remainder that can swap axes on a diagonal.
            const prev=n.pts[(n.wp+n.pts.length-1)%n.pts.length];
            const sx=target[0]-prev[0], sy=target[1]-prev[1];
            n.dir=Math.abs(sy)>Math.abs(sx)?(sy>0?"down":"up"):(sx>0?"right":"left");
            n.walkDistance = ((n.walkDistance || 0) + mv) % 44;
            const stride = Math.floor(n.walkDistance / 11);
            n.frame = stride === 0 ? 1 : (stride === 2 ? 2 : 0);
          }
        }
      } else {
        n.frame = 0;
      }

      // 2. Вежливый шаг в сторону от приближающейся Audi RS (0 жёстких коллайдеров!)
      let tgtDx = 0;
      let tgtDy = 0;
      if (carActive) {
        const vx = (n.cx + n.dodgeX) - car.x;
        const vy = (n.cy + n.dodgeY) - car.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 135 && dist > 1) {
          const ang = car.angle || 0;
          const perpX = -Math.sin(ang);
          const perpY = Math.cos(ang);
          const side = (vx * perpX + vy * perpY) >= 0 ? 1 : -1;
          const push = (1 - dist / 135) * 40;
          tgtDx = perpX * side * push;
          tgtDy = perpY * side * push;
        }
      }
      const ease = Math.min(1, stepDt * 6.5);
      n.dodgeX += (tgtDx - n.dodgeX) * ease;
      n.dodgeY += (tgtDy - n.dodgeY) * ease;
    }
  }

  function getWorldNpcs() {
    if (!worldNpcs.length) buildWorldNpcs();
    return worldNpcs;
  }

  function findNearNpc(wx, wy) {
    if (!worldNpcs.length) return null;
    let best = null;
    let bestD = 50;
    for (let i = 0; i < worldNpcs.length; i++) {
      const n = worldNpcs[i];
      const d = Math.hypot(wx - (n.cx + n.dodgeX), wy - (n.cy + n.dodgeY));
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function getNpcCount() {
    if (!worldNpcs.length) buildWorldNpcs();
    return worldNpcs.length;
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
        if (Math.abs(wx-sp.x)<34 && wy<sp.postFootY+16 && wy>sp.postFootY-78) return sp;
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
    DIARY_POS,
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
      minimapBaseCanvas = null;
      buildSpotsAndDecor(data || window.LOVE_DATA);
      buildWorldNpcs();
    },
    yAtX,
    blvdY,
    northRoadY,
    midRoadY,
    southRoadY,
    westRoadX,
    midRoadX,
    eastRoadX,
    brookX,
    isWaterAt,
    bridgeAt,
    pointAt,
    sAtX,
    nearestS,
    monthAt,
    seasonAt,
    seasonWeightAt,
    districtAt,
    roadTypeAt,
    isRoadAt,
    getChestSpot,
    findSpotAt,
    draw,
    drawOverlay,
    drawMinimap,
    isNameOccluded,
    updateNpcs,
    getWorldNpcs,
    findNearNpc,
    getNpcCount,
    getSideQuests,
    getSideQuestItems,
    findNearSideQuestItem,
    collectSideQuestItem,
    isSideQuestItemCollected,
    setCollectedSideQuestItems,
    resetSideQuestItems,
    drawSideQuestItems,
  };
})();
