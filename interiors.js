/* ==========================================================================
   interiors.js — Проходимые интерьеры в стиле Stardew Valley (16-bit PixelKit)
   1. Фитнес-клуб «Астрон» (ул. Йывана Кырли, 42А — по Яндекс-панорамам 360°)
   2. Медведевская гимназия (учебный кабинет + коридор + босс Королёва)
   3. Двор дома Даши (ул. Мира, 18 — фасад, парковка, качели, схватка с гопниками)
   ========================================================================== */
(function () {
  "use strict";

  function hash2d(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) ^ 1274126177;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  // Пылинки в лучах потолочных LED-колец «Астрона»
  const DUST_MOTES = Array.from({ length: 42 }, (_, i) => ({
    x: 80 + ((i * 197) % 1200),
    y: 120 + ((i * 113) % 490),
    r: i % 3 === 0 ? 2 : 1.5,
    speed: 6 + (i % 5) * 2.5,
    phase: i * 1.1,
  }));

  // Вспомогательный пиксельный горшок с пышным зелёным растением (Stardew style)
  function drawPottedPlant(ctx, x, y, sway) {
    const sw = Math.round(sway || 0);
    ctx.fillStyle = "rgba(30, 20, 40, 0.25)";
    ctx.fillRect(x - 10, y + 18, 22, 6);
    // Терракотовый горшок с тёплой обводкой
    ctx.fillStyle = "#4d2316";
    ctx.fillRect(x - 9, y + 2, 18, 19);
    ctx.fillStyle = "#b85d3b";
    ctx.fillRect(x - 7, y + 6, 14, 13);
    ctx.fillStyle = "#d97a54";
    ctx.fillRect(x - 8, y + 3, 16, 4);
    ctx.fillStyle = "#8c4026";
    ctx.fillRect(x + 2, y + 7, 5, 11);
    // Листва (3 яруса зелёного с мягкими бликами)
    ctx.fillStyle = "#183b22";
    ctx.fillRect(x - 14 + sw, y - 14, 28, 18);
    ctx.fillRect(x - 10 + sw, y - 20, 20, 8);
    ctx.fillStyle = "#2b6e3b";
    ctx.fillRect(x - 12 + sw, y - 12, 24, 14);
    ctx.fillRect(x - 8 + sw, y - 18, 16, 8);
    ctx.fillStyle = "#4fa34d";
    ctx.fillRect(x - 10 + sw, y - 12, 16, 8);
    ctx.fillRect(x - 6 + sw, y - 17, 10, 6);
    ctx.fillStyle = "#88d468";
    ctx.fillRect(x - 6 + sw, y - 16, 6, 3);
    ctx.fillRect(x + 2 + sw, y - 10, 4, 3);
  }

  function drawRubberFloor(ctx, x, y, w, h) {
    const PK = window.PixelKit;
    if (PK && PK.rubberFloor) {
      PK.rubberFloor(ctx, x, y, w, h, 2);
      return;
    }
    ctx.fillStyle = "#262930";
    ctx.fillRect(x, y, w, h);
    for (let rx = x; rx < x + w; rx += 32) {
      for (let ry = y; ry < y + h; ry += 32) {
        const bw = Math.min(32, x + w - rx);
        const bh = Math.min(32, y + h - ry);
        const v = hash2d(rx, ry);
        ctx.fillStyle = v > 0.6 ? "#2d313a" : "#22252c";
        ctx.fillRect(rx + 2, ry + 2, Math.max(0, bw - 2), Math.max(0, bh - 2));
        ctx.fillStyle = "#484e5c";
        ctx.fillRect(rx + 6 + Math.floor(v * 10), ry + 6, 2, 2);
        ctx.fillRect(rx + 18, ry + 18 + Math.floor(v * 8), 2, 2);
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

    // 1. Зона 1–2 (Вестибюль, Фитнес-бар, Лаунж): тёмно-серый текстурированный камень (astron_in_1.png!)
    if (PK) {
      PK.tileFloor(ctx, 40, 136, 520, 504, {
        tileSize: 18,
        c1: "#504e4c",
        c2: "#484644",
        grout: "#353432",
        hi: "#615e5b",
      }, 2);
    } else {
      ctx.fillStyle = "#4e4c4a";
      ctx.fillRect(40, 136, 520, 504);
    }
    // Лёгкие каменные прожилки на тёмной плитке
    for (let tx = 44; tx < 556; tx += 36) {
      for (let ty = 140; ty < 636; ty += 36) {
        const v = hash2d(tx, ty);
        if (v > 0.45) {
          ctx.fillStyle = "rgba(255, 250, 240, 0.05)";
          ctx.fillRect(tx + Math.floor(v * 12), ty + 8, 12, 2);
          ctx.fillRect(tx + 6, ty + 20 + Math.floor(v * 6), 10, 2);
        }
      }
    }

    // 2. Зона 3 (Центральный зал: жим ногами): крупная КРЕМОВО-БЕЖЕВАЯ плитка (astron_in_2..3.png!)
    if (PK) {
      PK.tileFloor(ctx, 560, 136, 360, 504, {
        tileSize: 18,
        c1: "#cfc9bc",
        c2: "#c6c0b2",
        grout: "#a6a092",
        hi: "#dfd9cc",
      }, 2);
    } else {
      ctx.fillStyle = "#cdc7ba";
      ctx.fillRect(560, 136, 360, 504);
    }
    // Аккуратный алюминиевый порожек между камнем и кремовой плиткой
    ctx.fillStyle = "#3c404a";
    ctx.fillRect(556, 136, 6, 504);
    ctx.fillStyle = "#b8c0cc";
    ctx.fillRect(558, 136, 2, 504);

    // Полоса чёрной крапчатой резины под кардио-дорожками у южных окон
    drawRubberFloor(ctx, 552, 542, 368, 98);
    ctx.fillStyle = "#3a3e47";
    ctx.fillRect(552, 540, 368, 4);

    // 3. Зона 4 (Свободные веса — Восток/Юго-восток): ЧЁРНАЯ крапчатая резина (astron_in_4.png!)
    drawRubberFloor(ctx, 920, 326, 400, 314);
    ctx.fillStyle = "#3b404c";
    ctx.fillRect(918, 326, 4, 314);

    // 4. Зона 5 (Зал групповых программ — Северо-восток): тёплый медовый паркет Stardew!
    if (PK) {
      PK.plankFloor(ctx, 920, 136, 400, 186, PK.PAL.wood.oak, 2);
    } else {
      ctx.fillStyle = "#c99645";
      ctx.fillRect(920, 136, 400, 186);
    }

    // ==================== СЕВЕРНАЯ СТЕНА И ЛОФТ-ПОТОЛОК (astron_in_1..4) ====================
    // Тёмно-графитовый лофт-потолок (#1e2229) со стальными балками и воздуховодом
    ctx.fillStyle = "#191c24";
    ctx.fillRect(40, 0, 1280, 34);
    for (let bx = 76; bx < 1300; bx += 96) {
      ctx.fillStyle = "#252a36";
      ctx.fillRect(bx, 0, 12, 34);
      ctx.fillStyle = "#353c4d";
      ctx.fillRect(bx + 2, 0, 2, 34);
    }
    // Главный серый вентиляционный короб с решётками
    ctx.fillStyle = "#12151c";
    ctx.fillRect(94, 6, 1192, 20);
    ctx.fillStyle = "#333947";
    ctx.fillRect(96, 8, 1188, 16);
    ctx.fillStyle = "#525a6e";
    ctx.fillRect(96, 8, 1188, 4);
    for (let vx = 140; vx < 1260; vx += 140) {
      ctx.fillStyle = "#1a1e26";
      ctx.fillRect(vx, 12, 30, 8);
      ctx.fillStyle = "#464e61";
      for (let rx = vx + 4; rx < vx + 28; rx += 6) ctx.fillRect(rx, 13, 2, 6);
    }

    // Левая стена (Вестибюль и Лаунж): светло-серая лофтовая с чётким пиксельным швом и плинтусом
    ctx.fillStyle = "#8f8f92";
    ctx.fillRect(40, 34, 520, 102);
    ctx.fillStyle = "#7d7d80";
    ctx.fillRect(40, 34, 520, 10);
    ctx.fillStyle = "#9c9c9e";
    ctx.fillRect(40, 44, 520, 46);
    ctx.fillStyle = "#858588";
    ctx.fillRect(40, 90, 520, 36);
    for (let wx = 40; wx < 560; wx += 40) {
      ctx.fillStyle = "rgba(45, 45, 52, 0.16)";
      ctx.fillRect(wx, 34, 2, 94);
    }
    ctx.fillStyle = "#3a3c42";
    ctx.fillRect(40, 126, 520, 10);
    ctx.fillStyle = "#52555e";
    ctx.fillRect(40, 126, 520, 2);

    // Стеклянная входная дверь (ВЫХОД) с алюминиевой рамой и видом на улицу
    ctx.fillStyle = "#2c313b";
    ctx.fillRect(72, 42, 80, 94);
    ctx.fillStyle = "#cfd5de";
    ctx.fillRect(76, 46, 72, 90);
    ctx.fillStyle = "#76b2d9";
    ctx.fillRect(82, 52, 60, 80);
    ctx.fillStyle = "#b5e0fc";
    ctx.fillRect(82, 52, 60, 34);
    ctx.fillStyle = "#59606e";
    for (let st = 0; st < 5; st++) {
      ctx.fillRect(84 + st * 4, 92 + st * 8, 56 - st * 4, 6);
    }
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillRect(86, 54, 14, 76);
    ctx.fillStyle = "#eef4fa";
    ctx.fillRect(132, 86, 4, 18);
    // Зелёная табличка ВЫХОД (текст рисует CrispText поверх!)
    ctx.fillStyle = "#103b22";
    ctx.fillRect(86, 28, 52, 16);
    ctx.fillStyle = "#29b862";
    ctx.fillRect(88, 30, 48, 12);
    // Пожарная кнопка справа от выхода
    ctx.fillStyle = "#2b1d20";
    ctx.fillRect(152, 90, 10, 12);
    ctx.fillStyle = "#d92b2b";
    ctx.fillRect(154, 92, 6, 8);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(156, 95, 2, 2);

    // 4 матовые стеклянные двери раздевалок в лаунже
    [212, 274, 412, 466].forEach((dx) => {
      ctx.fillStyle = "#3a3e47";
      ctx.fillRect(dx - 2, 46, 46, 90);
      ctx.fillStyle = "#757b87";
      ctx.fillRect(dx, 48, 42, 88);
      ctx.fillStyle = "#cad8e3";
      ctx.fillRect(dx + 6, 54, 30, 76);
      ctx.fillStyle = "#dce8f0";
      ctx.fillRect(dx + 8, 56, 10, 72);
      ctx.fillStyle = "#aebdcb";
      ctx.fillRect(dx + 24, 56, 10, 72);
      ctx.fillStyle = "#5c6775";
      ctx.fillRect(dx + 12, 70, 18, 2);
      ctx.fillStyle = "#2e333d";
      ctx.fillRect(dx + 30, 88, 6, 16);
      ctx.fillStyle = "#eef4fa";
      ctx.fillRect(dx + 32, 90, 2, 12);
    });

    // ЯРКАЯ КРАСНО-СИНЕ-ЗОЛОТАЯ АБСТРАКТНАЯ КАРТИНА НА СТЕНЕ ЛАУНЖА (astron_in_1.png!)
    ctx.fillStyle = "rgba(25, 20, 30, 0.34)";
    ctx.fillRect(344, 43, 46, 78);
    ctx.fillStyle = "#2c2422";
    ctx.fillRect(340, 39, 46, 78);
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
      "rrbbbbbbrrrr",
    ];
    const artPal = { b: "#215a9e", w: "#f0f7ff", r: "#d12332", g: "#f2be38" };
    for (let r = 0; r < artRows.length; r++) {
      for (let col = 0; col < artRows[r].length; col++) {
        ctx.fillStyle = artPal[artRows[r][col]];
        ctx.fillRect(Math.round(343 + col * 3.3), 42 + r * 4, 4, 4);
      }
    }

    // Парные абстрактные картины справа вдоль коридора
    [516, 536].forEach((ax, idx) => {
      ctx.fillStyle = "#2b2422";
      ctx.fillRect(ax - 2, 54, 18, 32);
      ctx.fillStyle = "#1d3d6b";
      ctx.fillRect(ax, 56, 14, 28);
      ctx.fillStyle = "#4da8eb";
      ctx.fillRect(ax + 2, 60 + idx * 2, 10, 12);
      ctx.fillStyle = "#f2c54b";
      ctx.fillRect(ax + 4, 64 + idx * 2, 6, 4);
      ctx.fillStyle = "#d12a3b";
      ctx.fillRect(ax + 6, 74, 6, 6);
    });

    // Центральная северная стена тренажёрного зала (графитовый лофт + зеркало!)
    ctx.fillStyle = "#282c36";
    ctx.fillRect(560, 34, 354, 102);
    for (let sx = 560; sx < 914; sx += 32) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
      ctx.fillRect(sx, 34, 2, 94);
    }
    ctx.fillStyle = "#191c24";
    ctx.fillRect(560, 126, 354, 10);
    // Синяя картина в углу
    ctx.fillStyle = "#1b1e28";
    ctx.fillRect(570, 48, 32, 42);
    ctx.fillStyle = "#1e487a";
    ctx.fillRect(574, 52, 24, 34);
    ctx.fillStyle = "#59b8f5";
    ctx.fillRect(578, 56, 16, 14);
    ctx.fillStyle = "#eef7ff";
    ctx.fillRect(582, 60, 8, 6);
    ctx.fillStyle = "#d93b4b";
    ctx.fillRect(578, 74, 14, 8);

    // Правая стена (Студия групповых программ): тёплые деревянные рейки Stardew!
    ctx.fillStyle = "#ba9563";
    ctx.fillRect(928, 34, 392, 102);
    for (let wx = 930; wx < 1318; wx += 12) {
      ctx.fillStyle = "#9e7a4b";
      ctx.fillRect(wx, 34, 4, 94);
      ctx.fillStyle = "#cfa976";
      ctx.fillRect(wx + 4, 34, 2, 94);
    }
    ctx.fillStyle = "#5c4228";
    ctx.fillRect(928, 126, 392, 10);

    // Наружный периметр стен с тёплым тёмным карнизом
    ctx.fillStyle = "#181b24";
    ctx.fillRect(0, 0, 40, 680);
    ctx.fillRect(1320, 0, 40, 680);
    ctx.fillRect(0, 640, 1360, 40);
    ctx.fillStyle = "#343a4a";
    ctx.fillRect(36, 0, 4, 680);
    ctx.fillRect(1320, 0, 4, 680);
    ctx.fillRect(0, 640, 1360, 4);

    // Западные высокие окна + белая секционная батарея
    [175, 285].forEach((wy) => {
      ctx.fillStyle = "#2b303d";
      ctx.fillRect(22, wy - 2, 18, 76);
      ctx.fillStyle = "#95c7eb";
      ctx.fillRect(26, wy, 14, 72);
      ctx.fillStyle = "#dff2ff";
      ctx.fillRect(28, wy + 6, 4, 58);
    });
    ctx.fillStyle = "#9ea7b5";
    ctx.fillRect(40, 294, 14, 58);
    for (let ry = 296; ry <= 346; ry += 6) {
      ctx.fillStyle = "#f5f8fc";
      ctx.fillRect(42, ry, 10, 4);
    }

    // Большие южные панорамные окна за кардио-зоной
    for (let wx = 574; wx <= 824; wx += 84) {
      ctx.fillStyle = "#1f2430";
      ctx.fillRect(wx - 2, 642, 70, 22);
      ctx.fillStyle = "#76b4de";
      ctx.fillRect(wx, 644, 66, 18);
      ctx.fillStyle = "#c4e6ff";
      ctx.fillRect(wx + 4, 646, 22, 12);
    }

    // Сплошное восточное зеркало в зоне свободных весов (astron_in_4.png!)
    ctx.fillStyle = "#1a1e28";
    ctx.fillRect(1306, 350, 14, 264);
    ctx.fillStyle = "#7088a3";
    ctx.fillRect(1308, 354, 12, 256);
    ctx.fillStyle = "#b0cde8";
    ctx.fillRect(1310, 360, 4, 244);

    // Деревянные перегородки студии групповых программ (Stardew warm oak!)
    ctx.fillStyle = "#47301c";
    ctx.fillRect(910, 136, 20, 76);
    ctx.fillRect(910, 294, 20, 40);
    ctx.fillRect(910, 314, 410, 20);
    ctx.fillStyle = "#ad8051";
    ctx.fillRect(912, 136, 16, 74);
    ctx.fillRect(912, 296, 16, 36);
    ctx.fillRect(912, 316, 406, 16);
    ctx.fillStyle = "#d6a874";
    ctx.fillRect(914, 316, 404, 4);
    // Порог входа в студию
    ctx.fillStyle = "#d9c29e";
    ctx.fillRect(914, 210, 12, 86);
    ctx.fillStyle = "rgba(40, 26, 14, 0.22)";
    ctx.fillRect(910, 210, 4, 86);

    // Чёткая пиксельная тень от верхней стены по всей ширине зала
    ctx.fillStyle = "rgba(18, 20, 30, 0.28)";
    ctx.fillRect(40, 136, 1280, 6);
    ctx.fillStyle = "rgba(18, 20, 30, 0.14)";
    ctx.fillRect(40, 142, 1280, 6);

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
    bgColor: "#14171f",
    labels: [
      { x: 112, y: 39, text: "ВЫХОД", color: "#ffffff", size: 12, outline: "#0e3d21" },
    ],

    colliders: [
      { x: 0, y: 0, w: 1360, h: 136 },
      { x: 0, y: 0, w: 40, h: 680 },
      { x: 1320, y: 0, w: 40, h: 680 },
      { x: 0, y: 640, w: 1360, h: 40 },
      { x: 40, y: 215, w: 30, h: 150 },
      { x: 162, y: 212, w: 52, h: 42 },
      { x: 162, y: 318, w: 52, h: 48 },
      { x: 300, y: 224, w: 168, h: 86 },
      { x: 96, y: 472, w: 324, h: 98 },
      { x: 642, y: 142, w: 106, h: 52 },
      { x: 602, y: 304, w: 120, h: 66 },
      { x: 758, y: 304, w: 120, h: 66 },
      { x: 602, y: 416, w: 120, h: 64 },
      { x: 560, y: 556, w: 295, h: 68 },
      { x: 952, y: 402, w: 52, h: 72 },
      { x: 1020, y: 364, w: 34, h: 42 },
      { x: 1148, y: 374, w: 150, h: 82 },
      { x: 1132, y: 526, w: 158, h: 76 },
      { x: 912, y: 136, w: 16, h: 74 },
      { x: 912, y: 296, w: 16, h: 36 },
      { x: 912, y: 316, w: 408, h: 16 },
      { x: 1188, y: 142, w: 126, h: 48 },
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
        shortLabel: "БАР",
        x: 265,
        y: 446,
        radius: 66,
        badge: "🥤 ФИТНЕС-БАР • МИНИ-ИГРА",
        title: "Смешать протеиновый коктейль",
        actionText: "СМЕШАТЬ",
      },
      {
        id: "gym_lounge",
        kind: "flavor",
        x: 384,
        y: 336,
        radius: 56,
        badge: "ЛАУНЖ-ЗОНА",
        title: "Красные диваны у колонны",
        actionText: "ПРИСЕСТЬ",
        bubble: "Уютные красные диваны — можно передохнуть после тренировки ❤️",
      },
      {
        id: "gym_mirror_calendar",
        kind: "calendar",
        shortLabel: "ЗЕРКАЛО",
        x: 785,
        y: 212,
        radius: 70,
        badge: "НАШЕ ЗЕРКАЛО 📸",
        title: "Открыть воспоминания (Август)",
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
        badge: "🟢 ЗЕЛЁНАЯ ГИРЯ • МИНИ-ИГРА",
        title: "Помахать той самой гирей с фото",
        actionText: "МАХИ 🟢",
      },
      {
        id: "gym_true",
        kind: "minigame",
        gameId: "true_machine",
        shortLabel: "ЖИМ НОГАМИ",
        x: 740,
        y: 416,
        radius: 64,
        badge: "🦵 ЖИМ НОГАМИ • МИНИ-ИГРА",
        title: "Сделать подход на жиме ногами",
        actionText: "ЖАТЬ 🦵",
      },
      {
        id: "gym_treadmill",
        kind: "minigame",
        gameId: "treadmill",
        shortLabel: "БЕГ",
        x: 706,
        y: 530,
        radius: 66,
        badge: "🏃 БЕГОВАЯ ДОРОЖКА • МИНИ-ИГРА",
        title: "Пробежать 100 м на кардио",
        actionText: "БЕЖАТЬ",
      },
      {
        id: "gym_freeweights",
        kind: "minigame",
        gameId: "bench",
        shortLabel: "ЖИМ",
        x: 1096,
        y: 500,
        radius: 72,
        badge: "🏋️ ЖИМ ЛЁЖА • МИНИ-ИГРА",
        title: "Выжать штангу 5 раз",
        actionText: "ЖАТЬ 💪",
      },
      {
        id: "gym_studio",
        kind: "flavor",
        x: 1075,
        y: 245,
        radius: 64,
        badge: "ЗАЛ ГРУППОВЫХ ПРОГРАММ",
        title: "Тёплый пол, диски и большое зеркало",
        actionText: "ОСМОТРЕТЬ",
        bubble: "Деревянный пол, цветные блины и огромное зеркало — кайф! ✨",
      },
    ],

    drawBackground(ctx, t, player, drawCoupleReflection) {
      if (!gymStaticCanvas) gymStaticCanvas = buildGymStaticLayer(this);

      ctx.fillStyle = this.bgColor;
      ctx.fillRect(-260, -260, this.w + 520, this.h + 520);
      ctx.drawImage(gymStaticCanvas, 0, 0);

      // Жёлтые петли TRX (покачиваются на стене)
      const trxSway = Math.round(Math.sin(t * 2.1) * 2);
      ctx.fillStyle = "#d9a520";
      ctx.fillRect(614 + Math.round(trxSway * 0.5), 34, 4, 64);
      ctx.fillRect(622 - Math.round(trxSway * 0.5), 34, 4, 64);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(614 + Math.round(trxSway * 0.5), 34, 2, 62);
      ctx.fillRect(622 - Math.round(trxSway * 0.5), 34, 2, 62);
      ctx.fillStyle = "#1c2029";
      ctx.fillRect(611 + trxSway, 96, 10, 8);
      ctx.fillRect(619 - trxSway, 96, 10, 8);

      // БОЛЬШОЕ ЗЕРКАЛО ВО ВСЮ СТЕНУ (с живым отражением Миши и Даши!)
      this.drawMirrorPanel(ctx, 640, 36, 260, 98, t, player, drawCoupleReflection);
      // Большое зеркало в зале групповых программ
      this.drawMirrorPanel(ctx, 944, 38, 232, 94, t + 1.5, player, drawCoupleReflection);

      // Тикающие пиксельные часы над проходом в студию
      ctx.fillStyle = "#222630";
      ctx.fillRect(922, 54, 20, 20);
      ctx.fillStyle = "#f2efe6";
      ctx.fillRect(924, 56, 16, 16);
      ctx.fillStyle = "#222630";
      ctx.fillRect(931, 63, 2, 2);
      ctx.fillRect(931 + Math.round(Math.cos(t * 2.4) * 5), 63 + Math.round(Math.sin(t * 2.4) * 5), 2, 2);
      ctx.fillRect(931 + Math.round(Math.cos(t * 0.4) * 4), 63 + Math.round(Math.sin(t * 0.4) * 4), 2, 2);

      // --- ЗОНА 1: Вестибюль ---
      this.drawCoatRack(ctx, 42, 218);
      this.drawMirrorBenchDivider(ctx, 162, 200, t);
      this.drawMirrorBenchDivider(ctx, 162, 318, t + 1);

      // --- ЗОНА 2: Лаунж с красными диванами и каменная стойка бара ---
      this.drawLoungeSofas(ctx, 300, 224, t);
      this.drawAstronReception(ctx, 96, 472, t, player);

      // --- ЗОНА 3: Центральный зал (Жим ногами + Кардио + Стойка с гирей) ---
      this.drawKettlebellRack(ctx, 642, 134, t);
      this.drawLegPress(ctx, 606, 306, t);
      this.drawLegPress(ctx, 668, 306, t + 0.8);
      this.drawLegPress(ctx, 762, 306, t + 1.6);
      this.drawLegPress(ctx, 824, 306, t + 2.4);
      this.drawLegPress(ctx, 606, 418, t + 0.4);

      // Деревянный Stardew-столик с бутылкой воды
      ctx.fillStyle = "rgba(25, 18, 34, 0.28)";
      ctx.fillRect(678, 464, 38, 10);
      ctx.fillStyle = "#3d2415";
      ctx.fillRect(676, 432, 38, 38);
      ctx.fillStyle = "#965e38";
      ctx.fillRect(678, 434, 34, 34);
      ctx.fillStyle = "#ba7d4e";
      ctx.fillRect(680, 436, 30, 10);
      ctx.fillStyle = "#3b82d6";
      ctx.fillRect(692, 444, 6, 12);
      ctx.fillStyle = "#d4ecff";
      ctx.fillRect(694, 446, 2, 8);

      // 5 анимированных беговых дорожек
      for (let i = 0; i < 5; i++) {
        this.drawTreadmill(ctx, 566 + i * 56, 558, t + i * 0.7);
      }

      // --- ЗОНА 4: Свободные веса (X-стойка, стальные фермы, силовая рама, жим) ---
      this.drawFixedBarbellRack(ctx, 954, 404);
      // Чёрная несущая колонна с диагональными стальными фермами (astron_in_4.png!)
      ctx.fillStyle = "rgba(10, 12, 18, 0.42)";
      ctx.fillRect(1018, 396, 44, 14);
      ctx.fillStyle = "#161922";
      ctx.fillRect(1022, 362, 22, 42);
      ctx.fillStyle = "#2b3040";
      ctx.fillRect(1024, 364, 8, 38);
      ctx.fillStyle = "#3e4559";
      ctx.fillRect(1026, 364, 2, 38);
      // Диагональные чёрные стальные распорки (пиксельная ступенчатая ферма!)
      for (let step = 0; step < 38; step += 4) {
        ctx.fillStyle = "#161922";
        ctx.fillRect(1030 - step, 372 - step, 8, 6);
        ctx.fillStyle = "#33394a";
        ctx.fillRect(1031 - step, 373 - step, 4, 2);
      }
      // Серебристая урна + салфетница
      ctx.fillStyle = "#1e222c";
      ctx.fillRect(1042, 378, 16, 26);
      ctx.fillStyle = "#aeb8c6";
      ctx.fillRect(1044, 384, 12, 18);
      ctx.fillStyle = "#e4ebf5";
      ctx.fillRect(1046, 385, 4, 16);
      ctx.fillStyle = "#2a2f3d";
      ctx.fillRect(1044, 380, 12, 4);

      this.drawPowerRack(ctx, 1152, 374);
      this.drawBenchPress(ctx, 1138, 528);

      // --- ЗОНА 5: Зал групповых программ ---
      this.drawStudioRacks(ctx, 1190, 140);
    },

    drawOverlay(ctx, t) {
      // Фирменные белые кольцевые LED-светильники на лофт-потолке «Астрона» (astron_in_1..4.png!)
      const rings = [
        { x: 260, y: 112, rx: 46, ry: 14 },
        { x: 460, y: 108, rx: 46, ry: 14 },
        { x: 700, y: 108, rx: 52, ry: 15 },
        { x: 840, y: 270, rx: 50, ry: 14 },
        { x: 1110, y: 392, rx: 54, ry: 15 },
      ];
      rings.forEach((r, idx) => {
        const pulse = 0.88 + 0.12 * Math.sin(t * 2.2 + idx);
        ctx.save();
        const glow = ctx.createRadialGradient(r.x, r.y + 110, 12, r.x, r.y + 110, 125);
        glow.addColorStop(0, `rgba(255, 249, 232, ${(0.11 * pulse).toFixed(3)})`);
        glow.addColorStop(1, "rgba(255, 249, 232, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(r.x - 130, r.y, 260, 235);

        ctx.strokeStyle = `rgba(255, 251, 236, ${(0.34 * pulse).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2); ctx.stroke();

        ctx.strokeStyle = "#fffef5";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });

      // Круглые LED-диски в студии групповых программ
      [1035, 1175].forEach((dx, i) => {
        const p = 0.85 + 0.15 * Math.sin(t * 2 + i);
        ctx.save();
        ctx.fillStyle = `rgba(255, 250, 230, ${(0.24 * p).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(dx, 92, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fffef2";
        ctx.beginPath(); ctx.ellipse(dx, 92, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // Пылинки в лучах ламп
      DUST_MOTES.forEach((m) => {
        const mx = m.x + Math.sin(t * 0.7 + m.phase) * 14;
        const my = ((m.y - t * m.speed) % 480 + 480) % 480 + 120;
        const alpha = 0.15 + 0.16 * Math.sin(t * 2.5 + m.phase);
        ctx.fillStyle = `rgba(255, 248, 224, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(mx), Math.round(my), m.r, m.r);
      });
    },

    drawMirrorPanel(ctx, x, y, w, h, t, player, drawCoupleReflection) {
      // Рама с тёплым тёмным ободом и пиксельными полосами отражения
      ctx.fillStyle = "#181b24";
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.fillStyle = "#3a4254";
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      // Пиксельный 3-ступенчатый фон зеркала
      ctx.fillStyle = "#566a80";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#768fa8";
      ctx.fillRect(x, y + 14, w, h - 30);
      ctx.fillStyle = "#8aa5bf";
      ctx.fillRect(x, y + 26, w, 24);

      // Вертикальные стыки секций зеркала
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(x + Math.floor(w / 3), y, 2, h);
      ctx.fillRect(x + Math.floor((w * 2) / 3), y, 2, h);

      // Бегущий пиксельный блик + живое отражение Миши и Даши!
      const sweepX = x + ((t * 42) % (w + 90)) - 45;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(sweepX, y);
      ctx.lineTo(sweepX + 24, y);
      ctx.lineTo(sweepX - 10, y + h);
      ctx.lineTo(sweepX - 34, y + h);
      ctx.closePath();
      ctx.fill();

      if (player && drawCoupleReflection && player.x > x - 12 && player.x < x + w + 12 && player.y < 330) {
        ctx.globalAlpha = 0.62;
        const reflY = y + h - 8 - Math.max(0, (player.y - 160) * 0.24);
        drawCoupleReflection(ctx, player.x, reflY);
      }
      ctx.restore();
    },

    drawCoatRack(ctx, x, y) {
      ctx.fillStyle = "rgba(25, 18, 34, 0.28)";
      ctx.fillRect(x + 2, y + 4, 28, 146);
      ctx.fillStyle = "#222630";
      ctx.fillRect(x + 2, y, 22, 144);
      ctx.fillStyle = "#3a4052";
      ctx.fillRect(x + 4, y + 2, 6, 140);
      const coatCols = ["#2c4266", "#7a263c", "#3a4559", "#3c5e4b"];
      for (let i = 0; i < 8; i++) {
        const hy = y + 10 + i * 16;
        ctx.fillStyle = "#aeb8c9";
        ctx.fillRect(x + 8, hy, 14, 2);
        if (i % 2 === 0) {
          ctx.fillStyle = coatCols[(i / 2) % coatCols.length];
          ctx.fillRect(x + 10, hy + 2, 12, 10);
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.fillRect(x + 11, hy + 3, 4, 7);
        }
      }
    },

    drawMirrorBenchDivider(ctx, x, y, t) {
      ctx.fillStyle = "rgba(25, 18, 34, 0.30)";
      ctx.fillRect(x - 2, y + 44, 58, 12);
      ctx.fillStyle = "#3a3530";
      ctx.fillRect(x - 2, y - 2, 56, 20);
      ctx.fillStyle = "#8f887d";
      ctx.fillRect(x, y, 52, 16);
      ctx.fillStyle = "#8fb4d6";
      ctx.fillRect(x + 12, y + 2, 28, 10);
      ctx.fillStyle = "#e0f4ff";
      ctx.fillRect(x + 14 + Math.round((Math.sin(t) * 0.5 + 0.5) * 14), y + 3, 6, 8);
      // Ярко-красная кожаная скамья Stardew!
      ctx.fillStyle = "#45141c";
      ctx.fillRect(x + 2, y + 16, 48, 36);
      ctx.fillStyle = "#cfd6e0";
      ctx.fillRect(x + 4, y + 22, 44, 28);
      ctx.fillStyle = "#b81822";
      ctx.fillRect(x + 6, y + 18, 40, 26);
      ctx.fillStyle = "#e63946";
      ctx.fillRect(x + 8, y + 20, 36, 16);
      ctx.fillStyle = "#ff6b78";
      ctx.fillRect(x + 10, y + 21, 32, 4);
      ctx.fillStyle = "#7a0e16";
      [x + 15, x + 26, x + 37].forEach((bx) => {
        ctx.fillRect(bx, y + 26, 2, 2);
        ctx.fillRect(bx, y + 34, 2, 2);
      });
    },

    drawLoungeSofas(ctx, x, y, t) {
      // Изогнутые диваны «Астрона»: ярко-красные спинки (#d11f2a) + тёмно-серые сиденья (#595d66) + белые круглые столики!
      ctx.fillStyle = "rgba(25, 18, 34, 0.30)";
      ctx.fillRect(x - 4, y + 46, 178, 34);

      [[x, 66], [x + 96, 70]].forEach(([sx, sw]) => {
        ctx.fillStyle = "#3d141c";
        ctx.fillRect(sx - 2, y + 6, sw + 4, 46);
        // Ярко-красная мягкая спинка
        ctx.fillStyle = "#b01822";
        ctx.fillRect(sx, y + 8, sw, 16);
        ctx.fillStyle = "#d92330";
        ctx.fillRect(sx + 2, y + 9, sw - 4, 10);
        ctx.fillStyle = "#ff5c6a";
        ctx.fillRect(sx + 4, y + 10, sw - 8, 3);
        // Тёмно-серое сиденье с пухлыми подушками
        ctx.fillStyle = "#484c57";
        ctx.fillRect(sx + 3, y + 24, sw - 6, 26);
        ctx.fillStyle = "#5f6473";
        ctx.fillRect(sx + 5, y + 26, sw - 10, 14);
        ctx.fillStyle = "#757b8c";
        ctx.fillRect(sx + 7, y + 27, sw - 14, 4);
        ctx.fillStyle = "#32353e";
        ctx.fillRect(sx + Math.floor(sw / 2), y + 24, 2, 26);
      });

      // Маленькие белые круглые столики (astron_in_1.png!)
      [x + 28, x + 132].forEach((tx) => {
        ctx.fillStyle = "rgba(25, 18, 34, 0.28)";
        ctx.fillRect(tx - 16, y + 68, 32, 10);
        ctx.fillStyle = "#8a92a1";
        ctx.fillRect(tx - 3, y + 54, 6, 18);
        ctx.fillStyle = "#383d47";
        ctx.fillRect(tx - 16, y + 42, 32, 24);
        ctx.fillRect(tx - 12, y + 38, 24, 32);
        ctx.fillStyle = "#e8ebf0";
        ctx.fillRect(tx - 14, y + 44, 28, 20);
        ctx.fillRect(tx - 10, y + 40, 20, 28);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(tx - 10, y + 42, 12, 8);
      });

      // Чёрная зеркальная колонна лаунжа (astron_in_1.png!)
      ctx.fillStyle = "#181b24";
      ctx.fillRect(x + 68, y - 2, 26, 78);
      ctx.fillStyle = "#2b303e";
      ctx.fillRect(x + 70, y, 22, 74);
      ctx.fillStyle = "#7f9bb8";
      ctx.fillRect(x + 73, y + 4, 8, 66);
      ctx.fillStyle = "#cce3fa";
      ctx.fillRect(x + 75, y + 8, 3, 56);

      // Пышное кашпо с покачивающимся растением
      drawPottedPlant(ctx, x + 65, y + 52, Math.sin(t * 2.2) * 1.5);
    },

    drawAstronReception(ctx, x, y, t, player) {
      // Тёплая яркая LED-лента у пола вдоль каменной стойки фитнес-бара (astron_in_1.png!)
      const ledA = 0.34 + 0.08 * Math.sin(t * 2.8);
      ctx.fillStyle = `rgba(255, 240, 198, ${ledA.toFixed(2)})`;
      ctx.fillRect(x - 6, y - 6, 336, 110);
      ctx.fillStyle = "#fff5d6";
      ctx.fillRect(x - 2, y + 98, 328, 4);

      // Каменная стойка (#575452) с чётким пиксельным швом плит
      ctx.fillStyle = "#242220";
      ctx.fillRect(x - 2, y - 2, 328, 102);
      ctx.fillStyle = "#524f4d";
      ctx.fillRect(x, y, 324, 52);
      for (let sx = x + 6; sx < x + 310; sx += 54) {
        ctx.fillStyle = "#615d5b";
        ctx.fillRect(sx, y + 14, 48, 32);
        ctx.fillStyle = "#706c69";
        ctx.fillRect(sx + 2, y + 16, 44, 4);
      }
      ctx.fillStyle = "#363433";
      ctx.fillRect(x, y + 52, 324, 46);

      // Светлая каменная столешница
      ctx.fillStyle = "#e8e3d8";
      ctx.fillRect(x - 2, y, 328, 12);
      ctx.fillStyle = "#faf7f0";
      ctx.fillRect(x, y + 1, 324, 4);

      // Бутылки воды, протеин и снеки на стойке
      const barItems = [
        { dx: 14, col: "#e3641e", cap: "#242220" },
        { dx: 30, col: "#2bb88a", cap: "#ffffff" },
        { dx: 46, col: "#4599f0", cap: "#ffffff" },
        { dx: 62, col: "#f2c54b", cap: "#242220" },
        { dx: 78, col: "#d9303e", cap: "#ffffff" },
      ];
      barItems.forEach((it) => {
        ctx.fillStyle = "#242220";
        ctx.fillRect(x + it.dx - 1, y - 9, 12, 16);
        ctx.fillStyle = it.col;
        ctx.fillRect(x + it.dx, y - 6, 10, 12);
        ctx.fillStyle = it.cap;
        ctx.fillRect(x + it.dx, y - 8, 10, 3);
      });

      // Яркий букет роз
      ctx.fillStyle = "#266e3a";
      ctx.fillRect(x + 142, y - 4, 22, 10);
      ctx.fillStyle = "#c91c22";
      ctx.fillRect(x + 140, y - 11, 9, 9);
      ctx.fillRect(x + 149, y - 13, 9, 9);
      ctx.fillRect(x + 157, y - 9, 8, 8);
      ctx.fillStyle = "#ff7585";
      ctx.fillRect(x + 143, y - 9, 3, 3);
      ctx.fillRect(x + 152, y - 11, 3, 3);

      // Администратор «Астрона» в оранжевой футболке (машет, когда пара рядом!)
      const nearBar = player && Math.hypot(player.x - 265, player.y - 446) < 120;
      const bob = Math.sin(t * 3) > 0.35 ? 1 : 0;
      const waveY = nearBar ? Math.round(Math.sin(t * 10) * 3) : 0;
      ctx.fillStyle = "#241914";
      ctx.fillRect(x + 214, y + 14 - bob, 18, 18);
      ctx.fillStyle = "#f5cca6";
      ctx.fillRect(x + 216, y + 18 - bob, 14, 14);
      ctx.fillStyle = "#4a2e20";
      ctx.fillRect(x + 215, y + 14 - bob, 16, 7);
      ctx.fillStyle = "#1b1414";
      ctx.fillRect(x + 219, y + 23 - bob, 2, 2);
      ctx.fillRect(x + 225, y + 23 - bob, 2, 2);
      ctx.fillStyle = "#e3641e";
      ctx.fillRect(x + 211, y + 32, 24, 18);
      if (nearBar) {
        ctx.fillStyle = "#f5cca6";
        ctx.fillRect(x + 236, y + 20 + waveY, 6, 10);
      }

      // 4 живых цифровых меню-экрана на фасаде стойки
      const screens = [
        { dx: 16, col: "#1f2e47", accent: "#59b8f5" },
        { dx: 92, col: "#d95b26", accent: "#ffe07d" },
        { dx: 168, col: "#bd282e", accent: "#ffd0d9" },
        { dx: 244, col: "#21364f", accent: "#7be088" },
      ];
      screens.forEach((sc, idx) => {
        ctx.fillStyle = "#181a22";
        ctx.fillRect(x + sc.dx, y + 66, 66, 26);
        ctx.fillStyle = sc.col;
        ctx.fillRect(x + sc.dx + 3, y + 69, 60, 20);
        const scan = Math.floor((t * 16 + idx * 14) % 44);
        ctx.fillStyle = sc.accent;
        ctx.fillRect(x + sc.dx + 8, y + 73, 30, 3);
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.fillRect(x + sc.dx + 8, y + 79, 18 + (scan % 24), 3);
        ctx.fillRect(x + sc.dx + 8 + (scan % 36), y + 84, 14, 2);
      });
    },

    drawLegPress(ctx, x, y, t) {
      // Тренажёр «жим ногами» 45° (вид сбоку): сиденье + наклонная спинка слева,
      // диагональные направляющие, каретка с платформой и блинами на рогах. Тот же габарит 48×60.
      const f = (col, rx, ry, rw, rh) => {
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(rx), Math.round(ry), rw, rh);
      };
      // Толстый «пиксельный» отрезок — штамп квадратов вдоль линии (без AA)
      const seg = (x1, y1, x2, y2, size, col) => {
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 2));
        for (let i = 0; i <= steps; i++) {
          const k = i / steps;
          f(col, x1 + (x2 - x1) * k - size / 2, y1 + (y2 - y1) * k - size / 2, size, size);
        }
      };
      const disc = (cx, cy, r, col) => {
        for (let dy = -r; dy <= r; dy += 2) {
          const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) / 2) * 2;
          f(col, cx - hw, cy + dy - 1, hw * 2, 2);
        }
      };
      const OUT = "#12141b";

      // Тень на полу
      f("rgba(25, 18, 34, 0.28)", x + 2, y + 54, 52, 10);
      // Основание рамы
      f(OUT, x - 2, y + 50, 52, 10);
      f("#2b303f", x, y + 52, 48, 6);
      f("#4a5268", x, y + 52, 48, 2);
      // Задняя стойка + верхний жёлтый стопор
      f(OUT, x + 38, y + 2, 10, 50);
      f("#262b39", x + 40, y + 4, 6, 48);
      f("#414a60", x + 40, y + 4, 2, 48);
      // Наклонная направляющая 45°
      seg(x + 12, y + 46, x + 44, y + 6, 8, OUT);
      seg(x + 12, y + 46, x + 44, y + 6, 4, "#5d6780");
      seg(x + 11, y + 45, x + 43, y + 5, 2, "#b9c3d6");
      const blink = Math.sin(t * 3) > 0.5;
      f(OUT, x + 40, y - 2, 10, 8);
      f(blink ? "#fff2a8" : "#f2c94c", x + 42, y, 6, 4);

      // Каретка с блинами (чуть «дышит» — будто кто-то жмёт)
      const s = 0.5 + Math.round(Math.sin(t * 1.6) * 2) / 40;
      const cx = Math.round((x + 12 + (32 * s)) / 2) * 2 + 2;
      const cy = Math.round((y + 46 - (40 * s)) / 2) * 2 - 4;
      seg(cx - 6, cy - 6, cx + 6, cy + 6, 8, OUT);
      seg(cx - 6, cy - 6, cx + 6, cy + 6, 4, "#3a4152");
      // Платформа для стоп
      seg(cx - 10, cy - 2, cx + 2, cy + 10, 5, OUT);
      seg(cx - 10, cy - 2, cx + 2, cy + 10, 2, "#7d879e");
      // Блины на рогах (рога смотрят на зрителя — блины видны анфас)
      disc(cx + 4, cy - 4, 11, OUT);
      disc(cx + 4, cy - 4, 9, "#cf2525");
      f("#ff6b6b", cx - 2, cy - 8, 2, 6);
      disc(cx + 4, cy - 4, 6, OUT);
      disc(cx + 4, cy - 4, 5, "#2b6cb0");
      f("#66b2ff", cx + 1, cy - 6, 2, 2);
      f("#cfd6e3", cx + 3, cy - 5, 3, 3);

      // Стойка сиденья, сиденье и наклонная спинка
      f(OUT, x + 8, y + 42, 6, 10);
      f("#262b39", x + 9, y + 43, 4, 8);
      f(OUT, x, y + 36, 22, 8);
      f("#2f3545", x + 1, y + 37, 20, 6);
      f("#4d566e", x + 2, y + 37, 16, 2);
      f("#dc6024", x + 18, y + 37, 3, 6);
      seg(x + 6, y + 38, x - 2, y + 16, 8, OUT);
      seg(x + 6, y + 38, x - 2, y + 16, 5, "#2f3545");
      seg(x + 4, y + 36, x - 3, y + 17, 2, "#4d566e");
      // Жёлтые страховочные рукоятки (фирменный акцент «Астрона»)
      f(OUT, x + 20, y + 32, 7, 6);
      f(blink ? "#fff2a8" : "#f2c94c", x + 21, y + 33, 5, 4);
    },

    drawTreadmill(ctx, x, y, t) {
      ctx.fillStyle = "rgba(10, 12, 18, 0.36)";
      ctx.fillRect(x - 1, y + 54, 46, 12);
      ctx.fillStyle = "#141720";
      ctx.fillRect(x - 2, y - 2, 46, 66);
      ctx.fillStyle = "#232733";
      ctx.fillRect(x, y, 42, 62);
      // Поручни
      ctx.fillStyle = "#4c5469";
      ctx.fillRect(x + 2, y + 8, 3, 42);
      ctx.fillRect(x + 37, y + 8, 3, 42);
      // Бегущее полотно
      ctx.fillStyle = "#343a4c";
      ctx.fillRect(x + 6, y + 6, 30, 40);
      const off = Math.floor((t * 24) % 10);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      for (let py = y + 6 + off; py < y + 45; py += 10) {
        ctx.fillRect(x + 8, py, 26, 2);
      }
      // Консоль с LED-дисплеем
      ctx.fillStyle = "#161922";
      ctx.fillRect(x + 2, y + 46, 38, 14);
      ctx.fillStyle = "#38d9a9";
      ctx.fillRect(x + 7, y + 49, 17, 7);
      ctx.fillStyle = Math.sin(t * 5) > 0 ? "#e3641e" : "#ffe07d";
      ctx.fillRect(x + 27, y + 49, 8, 7);
    },

    drawKettlebellRack(ctx, x, y, t) {
      ctx.fillStyle = "rgba(25, 18, 34, 0.30)";
      ctx.fillRect(x - 2, y + 54, 108, 14);
      ctx.fillStyle = "#161922";
      ctx.fillRect(x - 2, y - 2, 106, 66);
      ctx.fillStyle = "#252936";
      ctx.fillRect(x + 2, y + 2, 98, 58);
      ctx.fillStyle = "#161922";
      ctx.fillRect(x, y + 20, 102, 4);
      ctx.fillRect(x, y + 40, 102, 4);

      // Коврики + синяя полусфера BOSU
      ctx.fillStyle = "#4b5266";
      ctx.fillRect(x + 8, y + 8, 28, 10);
      ctx.fillStyle = "#6c758f";
      ctx.fillRect(x + 10, y + 10, 24, 3);
      ctx.fillStyle = "#1a62cc";
      ctx.fillRect(x + 56, y + 10, 28, 10);
      ctx.fillRect(x + 60, y + 6, 20, 6);
      ctx.fillStyle = "#48a2ff";
      ctx.fillRect(x + 60, y + 10, 20, 8);
      ctx.fillStyle = "#b5e0ff";
      ctx.fillRect(x + 62, y + 8, 8, 3);

      // Чёрные гири + оранжево-чёрный шейкер
      [x + 12, x + 30, x + 48, x + 66].forEach((kx) => {
        ctx.fillStyle = "#141720";
        ctx.fillRect(kx, y + 27, 11, 11);
        ctx.fillStyle = "#464e66";
        ctx.fillRect(kx + 2, y + 24, 7, 3);
      });
      ctx.fillStyle = "#1a1e29";
      ctx.fillRect(x + 84, y + 25, 8, 13);
      ctx.fillStyle = "#e3641e";
      ctx.fillRect(x + 84, y + 34, 8, 4);

      // Нижняя полка: ТА САМАЯ ЗЕЛЁНАЯ ГИРЯ!
      ctx.fillStyle = "#2d5e10";
      ctx.fillRect(x + 12, y + 45, 18, 15);
      ctx.fillStyle = "#68ba22";
      ctx.fillRect(x + 14, y + 47, 14, 11);
      ctx.fillStyle = "#95e846";
      ctx.fillRect(x + 16, y + 48, 8, 6);
      ctx.fillStyle = Math.sin(t * 4) > 0.3 ? "#ebffc9" : "#c1ff7a";
      ctx.fillRect(x + 17, y + 49, 3, 3);

      ctx.fillStyle = "#8a929e";
      ctx.fillRect(x + 36, y + 47, 14, 12);
      ctx.fillStyle = "#bcc5d1";
      ctx.fillRect(x + 38, y + 48, 6, 5);

      ctx.fillStyle = "#181b24";
      ctx.fillRect(x + 58, y + 47, 14, 12);
    },

    drawFixedBarbellRack(ctx, x, y) {
      // Фирменная X-образная чёрная стойка с хромированными гантелями/штангами (astron_in_4.png!)
      ctx.fillStyle = "rgba(10, 12, 18, 0.40)";
      ctx.fillRect(x, y + 60, 54, 14);
      ctx.fillStyle = "#141720";
      ctx.fillRect(x + 10, y - 2, 30, 72);
      ctx.fillStyle = "#262b38";
      ctx.fillRect(x + 12, y, 26, 68);
      // X-образные перекладины стойки
      for (let k = 0; k < 22; k += 4) {
        ctx.fillStyle = "#454d63";
        ctx.fillRect(x + 14 + k, y + 4 + k * 2, 4, 6);
        ctx.fillRect(x + 32 - k, y + 4 + k * 2, 4, 6);
      }
      for (let by = y + 8; by <= y + 58; by += 12) {
        ctx.fillStyle = "#e4ebf5";
        ctx.fillRect(x, by, 50, 4);
        ctx.fillStyle = "#161922";
        ctx.fillRect(x + 1, by - 3, 9, 10);
        ctx.fillRect(x + 40, by - 3, 9, 10);
        ctx.fillStyle = "#4b546b";
        ctx.fillRect(x + 3, by - 1, 3, 6);
        ctx.fillRect(x + 42, by - 1, 3, 6);
      }
    },

    drawPowerRack(ctx, x, y) {
      ctx.fillStyle = "rgba(10, 12, 18, 0.40)";
      ctx.fillRect(x - 10, y + 74, 162, 16);
      ctx.fillStyle = "#141720";
      ctx.fillRect(x, y, 10, 82);
      ctx.fillRect(x + 130, y, 10, 82);
      ctx.fillRect(x, y, 140, 10);
      ctx.fillRect(x, y + 72, 140, 10);
      ctx.fillStyle = "#343b4f";
      ctx.fillRect(x + 2, y + 2, 3, 78);
      ctx.fillRect(x + 132, y + 2, 3, 78);
      // Олимпийский гриф с блинами
      ctx.fillStyle = "#eef4fc";
      ctx.fillRect(x - 10, y + 36, 160, 5);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(x - 6, y + 24, 7, 29);
      ctx.fillRect(x + 139, y + 24, 7, 29);
      ctx.fillStyle = "#2b6cb0";
      ctx.fillRect(x - 12, y + 27, 6, 23);
      ctx.fillRect(x + 146, y + 27, 6, 23);
    },

    drawBenchPress(ctx, x, y) {
      ctx.fillStyle = "rgba(10, 12, 18, 0.40)";
      ctx.fillRect(x + 10, y + 54, 110, 16);
      ctx.fillStyle = "#161922";
      ctx.fillRect(x + 10, y + 22, 108, 28);
      ctx.fillStyle = "#2f3547";
      ctx.fillRect(x + 16, y + 25, 68, 22);
      ctx.fillStyle = "#e3641e";
      ctx.fillRect(x + 16, y + 25, 68, 4);
      ctx.fillStyle = "#161922";
      ctx.fillRect(x + 88, y + 6, 10, 60);
      ctx.fillStyle = "#eef4fc";
      ctx.fillRect(x + 91, y - 2, 4, 76);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(x + 85, y + 1, 16, 9);
      ctx.fillRect(x + 85, y + 62, 16, 9);
      ctx.fillStyle = "#ff7575";
      ctx.fillRect(x + 87, y + 2, 5, 3);
      ctx.fillRect(x + 87, y + 63, 5, 3);
    },

    drawStudioRacks(ctx, x, y) {
      ctx.fillStyle = "rgba(45, 28, 12, 0.25)";
      ctx.fillRect(x, y + 40, 122, 10);
      ctx.fillStyle = "#2b2016";
      ctx.fillRect(x - 2, y - 2, 124, 48);
      ctx.fillStyle = "#363c4d";
      ctx.fillRect(x, y, 120, 44);
      const rows = [
        { dy: 5, col: "#bd282e", hi: "#eb545c" },
        { dy: 17, col: "#2566ab", hi: "#59a4f5" },
        { dy: 29, col: "#d9ab1c", hi: "#ffe066" },
      ];
      rows.forEach((r) => {
        for (let px = x + 6; px <= x + 54; px += 14) {
          ctx.fillStyle = r.col;
          ctx.fillRect(px, y + r.dy, 11, 10);
          ctx.fillStyle = r.hi;
          ctx.fillRect(px + 2, y + r.dy + 1, 4, 3);
        }
      });
      ctx.fillStyle = "#e4ebf5";
      for (let bx = x + 70; bx <= x + 94; bx += 6) {
        ctx.fillRect(bx, y + 4, 2, 36);
      }
      ctx.fillStyle = "#525866";
      ctx.fillRect(x + 102, y + 6, 14, 34);
      ctx.fillStyle = "#7a8294";
      for (let my = y + 8; my <= y + 36; my += 5) {
        ctx.fillRect(x + 103, my, 12, 2);
      }
    },
  };

  /* ==================== ИНТЕРЬЕР 2: МЕДВЕДЕВСКАЯ ГИМНАЗИЯ (STARDEW STYLE) ====================
     Тёплый уютный школьный мир в стиле Stardew Valley:
     - Коридор: шахматная кремово-голубая плитка, раздевалка, стенд расписания, витрина кубков,
       комнатные растения в терракотовых горшках и двойные стеклянные двери ВЫХОД
     - Кабинет: медовый дубовый паркет, деревянная зелёная меловая доска, стол учителя с журналом,
       6 уютных деревянных парт (на Камчатке — тетрадки Миши и Даши с сердечком!)
     - Полная совместимость координат со школьным уроком и боссом Королёвой (арена 390..905, 256..488)!
     ============================================================================================ */
  let schoolStaticCanvas = null;

  function buildSchoolStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Левая зона — Школьный коридор (шахматная тёпло-кремовая плитка Stardew!)
    if (PK) {
      PK.tileFloor(ctx, 40, 136, 310, 384, {
        tileSize: 16,
        c1: "#ded6c2",
        c2: "#b6bdc7",
        grout: "#8f8d85",
        hi: "#f0ead8",
      }, 2);
    } else {
      ctx.fillStyle = "#d9d4c5";
      ctx.fillRect(40, 136, 310, 384);
    }

    // 2. Правая зона — Учебный кабинет (тёплый медовый дубовый паркет Stardew!)
    if (PK) {
      PK.plankFloor(ctx, 350, 136, 590, 384, PK.PAL.wood.oak, 2);
    } else {
      ctx.fillStyle = "#c28f4a";
      ctx.fillRect(350, 136, 590, 384);
    }

    // Деревянный порожек в дверном проёме коридор ↔ кабинет
    ctx.fillStyle = "#5c3b20";
    ctx.fillRect(344, 218, 18, 96);
    ctx.fillStyle = "#ba8a56";
    ctx.fillRect(346, 220, 14, 92);

    // 3. Северная стена (тёплый кремовый верх + горчичная панель внизу + деревянная планка!)
    ctx.fillStyle = "#3b2c1d";
    ctx.fillRect(40, 0, 900, 26);
    ctx.fillStyle = "#5c4228";
    ctx.fillRect(40, 20, 900, 6);
    ctx.fillStyle = "#ebe3cd";
    ctx.fillRect(40, 26, 900, 74);
    // Тонкая текстура обоев/штукатурки
    for (let wx = 40; wx < 940; wx += 28) {
      ctx.fillStyle = "rgba(150, 136, 108, 0.14)";
      ctx.fillRect(wx, 26, 2, 74);
    }
    // Горчично-зелёная школьная панель снизу + деревянный молдинг
    ctx.fillStyle = "#7a5832";
    ctx.fillRect(40, 96, 900, 4);
    ctx.fillStyle = "#c9b37c";
    ctx.fillRect(40, 100, 900, 30);
    ctx.fillStyle = "#b59d65";
    ctx.fillRect(40, 118, 900, 12);
    ctx.fillStyle = "#634628";
    ctx.fillRect(40, 128, 900, 8);

    // Стенд расписания и грамот в коридоре (пробковая/зелёная рама Stardew!)
    ctx.fillStyle = "rgba(45, 30, 18, 0.25)";
    ctx.fillRect(74, 44, 114, 62);
    ctx.fillStyle = "#472c18";
    ctx.fillRect(70, 40, 118, 66);
    ctx.fillStyle = "#8c5c32";
    ctx.fillRect(72, 42, 114, 62);
    ctx.fillStyle = "#2b6344";
    ctx.fillRect(76, 46, 106, 54);
    [[84, 54, "#fff8e8"], [112, 54, "#ffe07d"], [140, 54, "#fff8e8"], [94, 76, "#ffd0d9"], [126, 76, "#d4ecff"]].forEach(([lx, ly, col]) => {
      ctx.fillStyle = "rgba(16, 36, 24, 0.35)";
      ctx.fillRect(lx + 2, ly + 2, 22, 16);
      ctx.fillStyle = col;
      ctx.fillRect(lx, ly, 22, 16);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(lx + 10, ly + 1, 2, 2); // красная кнопка!
      ctx.fillStyle = "rgba(55, 45, 35, 0.45)";
      ctx.fillRect(lx + 3, ly + 5, 16, 2);
      ctx.fillRect(lx + 3, ly + 10, 12, 2);
    });

    // Стеклянная витрина с золотыми кубками гимназии
    ctx.fillStyle = "#3d2415";
    ctx.fillRect(214, 36, 90, 96);
    ctx.fillStyle = "#875a33";
    ctx.fillRect(216, 38, 86, 92);
    ctx.fillStyle = "#a3cce3";
    ctx.fillRect(222, 44, 74, 82);
    ctx.fillStyle = "#cde8f7";
    ctx.fillRect(224, 46, 18, 78);
    ctx.fillStyle = "#6e4726";
    ctx.fillRect(222, 74, 74, 4);
    ctx.fillRect(222, 102, 74, 4);
    // Кубки на 2 полках
    [234, 256, 276].forEach((tx, idx) => {
      ctx.fillStyle = "#4f3210";
      ctx.fillRect(tx - 1, 56, 12, 18);
      ctx.fillStyle = "#e8b630";
      ctx.fillRect(tx, 58, 10, 12);
      ctx.fillStyle = "#fff2a6";
      ctx.fillRect(tx + 2, 59, 3, 8);
      ctx.fillStyle = "#63421c";
      ctx.fillRect(tx + 2, 70, 6, 4);
      // Диплом/медаль на второй полке
      ctx.fillStyle = idx === 1 ? "#ff4d6d" : "#4fa8eb";
      ctx.fillRect(tx + 1, 86, 8, 12);
      ctx.fillStyle = "#fff8e8";
      ctx.fillRect(tx + 3, 88, 4, 8);
    });

    // ОГРОМНАЯ ЗЕЛЁНАЯ МЕЛОВАЯ ДОСКА В КАБИНЕТЕ (Stardew warm wood frame!)
    ctx.fillStyle = "rgba(45, 30, 18, 0.28)";
    ctx.fillRect(468, 40, 276, 82);
    ctx.fillStyle = "#3d2415";
    ctx.fillRect(464, 34, 280, 86);
    ctx.fillStyle = "#8f5e34";
    ctx.fillRect(466, 36, 276, 82);
    ctx.fillStyle = "#ba8550";
    ctx.fillRect(468, 38, 272, 3);
    ctx.fillStyle = "#204d34";
    ctx.fillRect(472, 42, 264, 70);
    // Лёгкие меловые разводы на доске
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(480, 48, 90, 26);
    ctx.fillRect(610, 50, 100, 28);
    // Меловые формулы и надпись 2026
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillRect(486, 54, 64, 3);
    ctx.fillRect(486, 64, 92, 3);
    ctx.fillRect(486, 74, 48, 3);
    ctx.fillRect(620, 56, 86, 3);
    ctx.fillRect(620, 66, 62, 3);
    // Полочка для мела и губки (надпись на доске рисует CrispText!)
    ctx.fillStyle = "#6e4624";
    ctx.fillRect(470, 112, 268, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(580, 109, 10, 3);
    ctx.fillStyle = "#e0a23f";
    ctx.fillRect(606, 106, 16, 6);

    // Плакат алфавита / таблицы Менделеева справа от доски
    ctx.fillStyle = "#4d3522";
    ctx.fillRect(822, 44, 74, 54);
    ctx.fillStyle = "#f5efe0";
    ctx.fillRect(826, 48, 66, 46);
    const cellCols = ["#e88d7a", "#f2cf66", "#7cc47f", "#7ab8e8"];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 7; col++) {
        ctx.fillStyle = cellCols[(r + col) % cellCols.length];
        ctx.fillRect(831 + col * 8, 54 + r * 9, 6, 7);
      }
    }

    // Светлые окна кабинета на правой стене (видны снежные берёзки Медведево!)
    [186, 332].forEach((wy) => {
      ctx.fillStyle = "#5c4a38";
      ctx.fillRect(926, wy - 2, 20, 108);
      ctx.fillStyle = "#f5f7fa";
      ctx.fillRect(928, wy, 18, 104);
      ctx.fillStyle = "#8ed0f7";
      ctx.fillRect(932, wy + 4, 12, 96);
      ctx.fillStyle = "#e0f4ff";
      ctx.fillRect(934, wy + 8, 4, 88);
      // Подоконник с крошечным цветком
      ctx.fillStyle = "#b85d3b";
      ctx.fillRect(920, wy + 44, 8, 10);
      ctx.fillStyle = "#3a8f46";
      ctx.fillRect(918, wy + 38, 10, 8);
    });

    // Периметр стен + перегородка коридор/кабинет (тёплый Stardew-коричневый контур!)
    ctx.fillStyle = "#2b2016";
    ctx.fillRect(0, 0, 40, 560);
    ctx.fillRect(940, 0, 40, 560);
    ctx.fillRect(0, 520, 980, 40);
    ctx.fillStyle = "#59432d";
    ctx.fillRect(36, 0, 4, 560);
    ctx.fillRect(940, 0, 4, 560);
    ctx.fillRect(0, 520, 980, 4);

    ctx.fillStyle = "#5c4228";
    ctx.fillRect(344, 136, 18, 82);
    ctx.fillRect(344, 314, 18, 206);
    ctx.fillStyle = "#dfd2b0";
    ctx.fillRect(347, 136, 12, 80);
    ctx.fillRect(347, 316, 12, 204);

    // Двойная белая стеклянная выходная дверь гимназии с жёлтыми наклейками!
    ctx.fillStyle = "#3b2c1d";
    ctx.fillRect(114, 518, 112, 32);
    ctx.fillStyle = "#f2f5f8";
    ctx.fillRect(118, 522, 50, 24);
    ctx.fillRect(172, 522, 50, 24);
    ctx.fillStyle = "#8ac7f0";
    ctx.fillRect(124, 526, 38, 16);
    ctx.fillRect(178, 526, 38, 16);
    ctx.fillStyle = "#ffe066";
    ctx.fillRect(140, 532, 6, 6);
    ctx.fillRect(194, 532, 6, 6);

    // Уютный школьный коврик ВЫХОД (текст рисует CrispText!)
    if (PK) {
      PK.carpet(ctx, 124, 480, 92, 34, { base: "#473c59", border: "#d4a026", out: "#2b2236" }, 2);
    } else {
      ctx.fillStyle = "#3b324a";
      ctx.fillRect(126, 482, 88, 30);
    }

    // Пиксельная тень от верхней стены
    ctx.fillStyle = "rgba(42, 28, 16, 0.24)";
    ctx.fillRect(40, 136, 900, 6);
    ctx.fillStyle = "rgba(42, 28, 16, 0.10)";
    ctx.fillRect(40, 142, 900, 6);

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
    bgColor: "#241b13",
    labels: [
      { x: 604, y: 98, text: "2026 * ДО ЗВОНКА 5 МИН", color: "#ffec9e", size: 12, outline: "#143020" },
      { x: 170, y: 502, text: "ВЫХОД", color: "#ffe680", size: 12, outline: "#2b2236" },
    ],

    colliders: [
      { x: 0, y: 0, w: 980, h: 136 },
      { x: 0, y: 0, w: 40, h: 560 },
      { x: 940, y: 0, w: 40, h: 560 },
      { x: 0, y: 520, w: 980, h: 40 },
      { x: 344, y: 136, w: 18, h: 82 },
      { x: 344, y: 314, w: 18, h: 206 },
      // Вешалка-раздевалка слева
      { x: 40, y: 200, w: 32, h: 170 },
      // Стол учителя у доски
      { x: 422, y: 158, w: 108, h: 48 },
      // 3 ряда школьных парт (проходы широкие!)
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
        title: "Свалить из школы на ул. Кирова!",
        actionText: "ВЫЙТИ",
      },
      {
        id: "school_board_cal",
        kind: "calendar",
        shortLabel: "АЛЬБОМ",
        x: 168,
        y: 172,
        radius: 62,
        badge: "ШКОЛЬНЫЙ СТЕНД 📅",
        title: "Открыть календарь 2026",
        actionText: "ОТКРЫТЬ",
      },
      {
        id: "school_scenario_trigger",
        kind: "school_scenario",
        shortLabel: "УРОК ➔ БОСС 👑",
        x: 604,
        y: 236,
        radius: 76,
        badge: "🏫 ШКОЛЬНЫЙ СЦЕНАРИЙ",
        title: "Урок с записками ➔ Битва с Королёвой!",
        actionText: "НАЧАТЬ",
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
        bubble: "Скорее бы звонок — и бегом на 30-ю маршрутку до «Астрона»! 🚌❤️",
      },
    ],

    drawBackground(ctx, t) {
      if (!schoolStaticCanvas) schoolStaticCanvas = buildSchoolStaticLayer(this);
      ctx.fillStyle = this.bgColor;
      ctx.fillRect(-260, -260, this.w + 520, this.h + 520);
      ctx.drawImage(schoolStaticCanvas, 0, 0);

      // Тикающие пиксельные школьные часы рядом с доской
      ctx.fillStyle = "#3d2415";
      ctx.fillRect(770, 50, 24, 24);
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(772, 52, 20, 20);
      ctx.fillStyle = "#3d2415";
      ctx.fillRect(781, 61, 2, 2);
      ctx.fillRect(781 + Math.round(Math.cos(t * 2) * 7), 61 + Math.round(Math.sin(t * 2) * 7), 2, 2);
      ctx.fillRect(781 + Math.round(Math.cos(t * 0.25) * 5), 61 + Math.round(Math.sin(t * 0.25) * 5), 2, 2);

      // Школьные комнатные растения в углах (вне коллайдеров и арены!)
      drawPottedPlant(ctx, 326, 152, Math.sin(t * 1.8));
      drawPottedPlant(ctx, 384, 152, Math.sin(t * 1.8 + 1));

      // Деревянная раздевалка-гардероб в коридоре с тёплыми куртками и шарфиками
      ctx.fillStyle = "rgba(42, 28, 16, 0.25)";
      ctx.fillRect(46, 204, 28, 170);
      ctx.fillStyle = "#3d2415";
      ctx.fillRect(42, 200, 28, 170);
      ctx.fillStyle = "#7a4d2c";
      ctx.fillRect(45, 203, 22, 164);
      const jacketCols = ["#2e4a73", "#8a2b42", "#2f6148", "#614273"];
      for (let hi = 0; hi < 8; hi++) {
        const hy = 214 + hi * 18;
        ctx.fillStyle = "#d4dce8";
        ctx.fillRect(50, hy, 14, 3);
        ctx.fillStyle = jacketCols[hi % jacketCols.length];
        ctx.fillRect(52, hy + 3, 12, 10);
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(53, hy + 4, 4, 6);
      }

      // Стол учителя Stardew-дерева с красным классным журналом, яблоком и кружкой
      ctx.fillStyle = "rgba(42, 28, 16, 0.26)";
      ctx.fillRect(422, 198, 112, 10);
      ctx.fillStyle = "#3d2415";
      ctx.fillRect(420, 156, 112, 50);
      ctx.fillStyle = "#965e38";
      ctx.fillRect(423, 159, 106, 44);
      ctx.fillStyle = "#ba7d4e";
      ctx.fillRect(425, 161, 102, 14);
      ctx.fillStyle = "#d69c69";
      ctx.fillRect(427, 162, 98, 4);
      // Красный журнал
      ctx.fillStyle = "#4d1418";
      ctx.fillRect(440, 168, 28, 22);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(442, 170, 24, 18);
      ctx.fillStyle = "#ffe07d";
      ctx.fillRect(446, 174, 14, 3);
      ctx.fillRect(446, 180, 10, 2);
      // Яблоко + кружка
      ctx.fillStyle = "#2b5e18";
      ctx.fillRect(495, 170, 10, 10);
      ctx.fillStyle = "#6bc928";
      ctx.fillRect(496, 172, 8, 7);
      ctx.fillStyle = "#e6ffbf";
      ctx.fillRect(498, 173, 2, 2);
      ctx.fillStyle = "#eef4fa";
      ctx.fillRect(512, 172, 8, 9);
      ctx.fillStyle = "#6e4226";
      ctx.fillRect(514, 174, 4, 3);

      // Бесшовный сценарий (урок / босс Королёва) — прячем парты во время боя!
      const sq = window.__schoolQuest;
      const inBossArena = sq && (sq.stage === "boss_intro" || sq.stage === "boss_fight" || sq.stage === "boss_lost");

      if (!sq && window.PixelSprites && window.PixelSprites.drawKorolevaBoss) {
        window.PixelSprites.drawKorolevaBoss(ctx, 604, 198, 2, {
          t,
          state: window.__korolevaDefeated ? "defeated" : (Math.sin(t * 1.4) > 0.72 ? "windup" : "idle"),
          phase2: false,
        });
      }

      // 6 уютных школьных парт Stardew (исчезают на арене боя с Королёвой!)
      if (!inBossArena) {
        const desks = [
          [472, 256], [656, 256],
          [472, 342], [656, 342],
          [472, 428], [656, 428],
        ];
        desks.forEach(([dx, dy], idx) => {
          ctx.fillStyle = "rgba(42, 28, 16, 0.24)";
          ctx.fillRect(dx + 2, dy + 36, 112, 10);
          // 2 деревянных стула с металлическими ножками
          [dx + 16, dx + 72].forEach((cx) => {
            ctx.fillStyle = "#3d2415";
            ctx.fillRect(cx, dy + 30, 24, 14);
            ctx.fillStyle = "#b57d47";
            ctx.fillRect(cx + 2, dy + 32, 20, 10);
            ctx.fillStyle = "#d9a773";
            ctx.fillRect(cx + 4, dy + 33, 16, 3);
          });
          // Столешница парты 3/4
          ctx.fillStyle = "#3d2415";
          ctx.fillRect(dx, dy, 112, 34);
          ctx.fillStyle = "#c48f54";
          ctx.fillRect(dx + 3, dy + 3, 106, 24);
          ctx.fillStyle = "#e0b47c";
          ctx.fillRect(dx + 5, dy + 5, 102, 8);
          ctx.fillStyle = "#8a5a2d";
          ctx.fillRect(dx + 3, dy + 27, 106, 4);
          if (idx === 5) {
            // КАМЧАТКА: голубая и розовая тетрадки Миши и Даши + вырезанное сердечко «Д+М»!
            ctx.fillStyle = "#1f4f82";
            ctx.fillRect(dx + 16, dy + 8, 22, 16);
            ctx.fillStyle = "#62befa";
            ctx.fillRect(dx + 18, dy + 10, 18, 12);
            ctx.fillStyle = "#8c263f";
            ctx.fillRect(dx + 70, dy + 8, 22, 16);
            ctx.fillStyle = "#ff8fa3";
            ctx.fillRect(dx + 72, dy + 10, 18, 12);
            ctx.fillStyle = "#ff4d6d";
            ctx.fillRect(dx + 52, dy + 12, 8, 6);
            ctx.fillRect(dx + 54, dy + 18, 4, 2);
          } else {
            // Аккуратная тетрадка и ручка на остальных партах
            ctx.fillStyle = "#eef4fa";
            ctx.fillRect(dx + 22 + (idx % 2) * 14, dy + 10, 16, 11);
            ctx.fillStyle = "#4fa8eb";
            ctx.fillRect(dx + 42 + (idx % 2) * 14, dy + 14, 10, 2);
          }
        });
      }
    },

    drawOverlay(ctx, t) {
      // Тёплые солнечные лучи из окон кабинета справа
      ctx.save();
      const sunA = 0.09 + 0.03 * Math.sin(t * 1.4);
      ctx.fillStyle = `rgba(255, 242, 192, ${sunA.toFixed(2)})`;
      [186, 332].forEach((wy) => {
        ctx.beginPath();
        ctx.moveTo(932, wy);
        ctx.lineTo(932, wy + 104);
        ctx.lineTo(680, wy + 150);
        ctx.lineTo(680, wy + 34);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    },
  };

  /* ==================== ИНТЕРЬЕР 3: ДВОР ДОМА ДАШИ (ул. Мира, 18) ====================
     Зимний сумеречный двор ул. Мира, 18 в стиле Stardew Valley (по Яндекс-панорамам 2026
     и dasha-house-courtyard.jpg):
     - Верхний фасад: точный 6-этажный + 8-этажный кирпичный дом с 1-м серым полосатым этажом,
       терракотовым 2-м этажом и пилястрами, жёлтым кирпичом 3–5 этажей, бордовой мансардой,
       белыми водостоками, козырьками и табличкой «18»
     - Заснеженный двор на тайлах PixelKit, асфальтовая парковка с машинами справа,
       детская площадка с зелёным заборчиком и оранжево-синими качелями слева,
       фонари, рыжий кот, провод через двор и просторная арена схватки с гопниками!
     ======================================================================================= */
  let dashaYardStaticCanvas = null;

  function buildDashaYardStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Сумеречное звёздное небо сверху (ступенчатые пиксельные полосы Stardew!)
    ctx.fillStyle = "#121d3b";
    ctx.fillRect(0, 0, room.w, 30);
    ctx.fillStyle = "#1c2d57";
    ctx.fillRect(0, 30, room.w, 34);
    for (let sx = 6; sx < room.w; sx += 8) {
      if (hash2d(sx, 7) > 0.72) {
        ctx.fillStyle = hash2d(sx, 13) > 0.5 ? "#fff6d1" : "#a3c0ed";
        ctx.fillRect(sx, 6 + Math.floor(hash2d(sx, 3) * 28), 2, 2);
      }
    }

    // 2. Заснеженный двор на 16×16 зимних тайлах Stardew Valley (PixelKit!)
    if (PK) {
      for (let ty = 192; ty < room.h; ty += 32) {
        for (let tx = 0; tx < room.w; tx += 32) {
          PK.grassTile(ctx, tx, ty, "winter", 23, 2);
        }
      }
    } else {
      ctx.fillStyle = "#d5e4f5";
      ctx.fillRect(0, 194, room.w, room.h - 194);
    }

    // 3. Асфальтовая дворовая дорога, парковка справа и дорожка к подъезду Даши
    ctx.fillStyle = "#484f5e";
    ctx.fillRect(620, 224, 412, 300);
    ctx.fillRect(468, 496, 564, 88);
    ctx.fillRect(496, 224, 88, 280);
    // Бордюрные камни по краям асфальта
    ctx.fillStyle = "#7a8394";
    ctx.fillRect(618, 224, 4, 272);
    ctx.fillRect(494, 224, 4, 272);
    ctx.fillRect(584, 224, 4, 272);
    ctx.fillRect(468, 494, 154, 4);
    // Фактура зернистого асфальта + снежная пороша
    for (let ay = 224; ay < 584; ay += 4) {
      for (let ax = 468; ax < 1032; ax += 4) {
        const onRoad = (ax >= 620 && ay <= 524) || ay >= 496 || (ax >= 496 && ax <= 584);
        if (!onRoad) continue;
        const v = hash2d(ax, ay);
        if (v > 0.80) {
          ctx.fillStyle = "rgba(225, 238, 255, 0.28)";
          ctx.fillRect(ax, ay, 4, 2);
        } else if (v < 0.16) {
          ctx.fillStyle = "rgba(20, 24, 38, 0.22)";
          ctx.fillRect(ax, ay, 4, 2);
        }
      }
    }
    // Фирменный зелёно-жёлтый бордюр вдоль дома ул. Мира, 18!
    for (let cx = 56; cx < 1024; cx += 24) {
      ctx.fillStyle = "#2b3024";
      ctx.fillRect(cx, 204, 24, 10);
      ctx.fillStyle = (cx / 24) % 2 === 0 ? "#2e7d32" : "#f2c54b";
      ctx.fillRect(cx + 1, 206, 22, 6);
    }

    // Песчано-снежная подложка детской площадки слева (dasha-house-courtyard.jpg!)
    ctx.fillStyle = "#c7c3b8";
    ctx.fillRect(66, 264, 182, 184);
    for (let py = 266; py < 446; py += 6) {
      for (let px = 68; px < 246; px += 6) {
        const v = hash2d(px + 5, py + 9);
        if (v > 0.68) {
          ctx.fillStyle = "#dfe8f5";
          ctx.fillRect(px, py, 6, 4);
        } else if (v < 0.22) {
          ctx.fillStyle = "#b0a896";
          ctx.fillRect(px, py, 4, 4);
        }
      }
    }

    // 4. ГЛАВНЫЙ КИРПИЧНЫЙ ФАСАД ДОМА ДАШИ (ул. Мира, 18, Stardew тёплые контуры!)
    const Ob = "#453318";
    const Om = "#3d141c";

    // Высокая 8-этажная башня-пристрой справа
    ctx.fillStyle = Ob;
    ctx.fillRect(896, 12, 160, 194);
    ctx.fillStyle = "#d4b35d";
    ctx.fillRect(900, 16, 152, 188);
    for (let ky = 36; ky <= 142; ky += 6) {
      ctx.fillStyle = "rgba(148, 110, 38, 0.24)";
      ctx.fillRect(900, ky, 152, 2);
    }
    ctx.fillStyle = "#7d2934";
    ctx.fillRect(896, 12, 160, 22);
    ctx.fillStyle = "#a33c4c";
    ctx.fillRect(900, 14, 152, 5);
    ctx.fillStyle = "#eef6ff";
    ctx.fillRect(896, 10, 160, 4);
    ctx.fillStyle = "#bd634c";
    ctx.fillRect(900, 146, 152, 24);
    ctx.fillStyle = "#5a6169";
    ctx.fillRect(900, 170, 152, 34);
    ctx.fillStyle = "#c9a64d";
    ctx.fillRect(900, 178, 152, 3);
    ctx.fillRect(900, 188, 152, 3);

    // Основное 6-этажное крыло ул. Мира, 18 (x: 48..904)
    ctx.fillStyle = Ob;
    ctx.fillRect(48, 34, 856, 172);
    // Тёмно-коричневый цоколь
    ctx.fillStyle = "#2e2624";
    ctx.fillRect(52, 194, 848, 12);
    // 1-й этаж: тёмно-серый кирпич с 2 жёлтыми полосами и кремовым пояском
    ctx.fillStyle = "#5a6169";
    ctx.fillRect(52, 166, 848, 28);
    ctx.fillStyle = "#484e57";
    ctx.fillRect(52, 170, 848, 2);
    ctx.fillStyle = "#c9a64d";
    ctx.fillRect(52, 174, 848, 3);
    ctx.fillRect(52, 184, 848, 3);
    ctx.fillStyle = "#efe6d2";
    ctx.fillRect(52, 162, 848, 4);
    // Жёлтая газовая труба вдоль 1-го этажа
    ctx.fillStyle = "#f2c54b";
    ctx.fillRect(52, 168, 848, 2);
    // 2-й этаж: терракотово-лососёвый кирпич
    ctx.fillStyle = "#bd634c";
    ctx.fillRect(52, 138, 848, 24);
    ctx.fillStyle = "#d67d65";
    ctx.fillRect(52, 138, 848, 3);
    ctx.fillStyle = "#964a37";
    ctx.fillRect(52, 159, 848, 3);
    // 3–5-й этажи: бледно-жёлтый силикатный кирпич с фактурой кладки!
    ctx.fillStyle = "#d4b35d";
    ctx.fillRect(52, 66, 848, 72);
    ctx.fillStyle = "#b5903e";
    ctx.fillRect(52, 66, 848, 4); // тень от карниза мансарды
    for (let ky = 72; ky <= 134; ky += 6) {
      ctx.fillStyle = "rgba(148, 110, 38, 0.26)";
      ctx.fillRect(52, ky, 848, 2);
      for (let kx = 56 + ((ky / 6) % 2) * 10; kx < 890; kx += 22) {
        ctx.fillStyle = "#e3c778";
        ctx.fillRect(kx, ky + 2, 8, 2);
      }
    }

    // 6-й этаж: бордово-красная мансарда с фальцами, ограждением и снегом
    ctx.fillStyle = Om;
    ctx.fillRect(46, 34, 860, 34);
    ctx.fillStyle = "#7d2934";
    ctx.fillRect(48, 36, 856, 30);
    ctx.fillStyle = "#a33c4c";
    ctx.fillRect(50, 38, 852, 6);
    for (let fx = 60; fx < 896; fx += 18) {
      ctx.fillStyle = "#631e28";
      ctx.fillRect(fx, 42, 2, 22);
    }
    ctx.fillStyle = "#eef6ff";
    ctx.fillRect(46, 32, 860, 5);
    for (let rx = 56; rx < 900; rx += 14) {
      ctx.fillStyle = "#626d82";
      ctx.fillRect(rx, 24, 2, 8);
    }
    ctx.fillStyle = "#7b879e";
    ctx.fillRect(52, 24, 850, 2);

    // 3 вертикальные терракотовые пилястры подъездов (206, 446, 666) + трубы + белые водостоки
    [206, 446, 666].forEach((pxX, pIdx) => {
      ctx.fillStyle = "#964a37";
      ctx.fillRect(pxX - 2, 34, 38, 166);
      ctx.fillStyle = "#bd634c";
      ctx.fillRect(pxX, 34, 34, 164);
      // Кирпичная труба на крыше
      ctx.fillStyle = Ob;
      ctx.fillRect(pxX + 2, 18, 30, 16);
      ctx.fillStyle = "#d4b35d";
      ctx.fillRect(pxX + 4, 20, 26, 14);
      ctx.fillStyle = "#7d2934";
      ctx.fillRect(pxX + 8, 12, 18, 10);
      ctx.fillStyle = "#eef6ff";
      ctx.fillRect(pxX + 8, 10, 18, 3);
      // Белая водосточная труба рядом
      ctx.fillStyle = "#eef4fa";
      ctx.fillRect(pxX - 6, 36, 4, 168);
      ctx.fillStyle = "#b8c4d4";
      ctx.fillRect(pxX - 3, 36, 1, 168);
      // Узкие окна лестничных площадок
      for (let sy = 44; sy <= 144; sy += 24) {
        ctx.fillStyle = "#3b322a";
        ctx.fillRect(pxX + 9, sy, 16, 16);
        ctx.fillStyle = "#ffe082";
        ctx.fillRect(pxX + 11, sy + 2, 12, 12);
        ctx.fillStyle = "#eef4fa";
        ctx.fillRect(pxX + 16, sy + 2, 2, 12);
      }
      // Тёмно-бордовый козырёк со снегом и подъездная дверь
      ctx.fillStyle = Om;
      ctx.fillRect(pxX - 8, 166, 50, 10);
      ctx.fillStyle = "#7d2934";
      ctx.fillRect(pxX - 6, 168, 46, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pxX - 6, 165, 46, 3);
      ctx.fillStyle = "#242830";
      ctx.fillRect(pxX + 4, 176, 26, 28);
      ctx.fillStyle = "#485061";
      ctx.fillRect(pxX + 7, 179, 20, 24);
      ctx.fillStyle = "#ffe28a";
      ctx.fillRect(pxX + 14, 182, 6, 12);
      if (pIdx === 1) {
        // Синяя табличка подъезда «2» над СРЕДНИМ подъездом Даши (текст «2» через CrispText!)
        ctx.fillStyle = "#153d7a";
        ctx.fillRect(pxX + 7, 152, 20, 12);
        ctx.strokeStyle = "#d8e6f7";
        ctx.lineWidth = 1;
        ctx.strokeRect(pxX + 7.5, 152.5, 19, 11);
      }
    });

    // Белые пластиковые окна квартир вдоль всего фасада
    const bayXs = [72, 114, 156, 264, 308, 352, 396, 504, 548, 592, 720, 764, 808, 852, 922, 964, 1006];
    const rowYs = [42, 72, 96, 120, 144, 170];
    rowYs.forEach((wy, ri) => {
      bayXs.forEach((wx, wi) => {
        if (wx > 890 && ri === 0) return;
        const lit = (ri + wi) % 3 !== 1;
        ctx.fillStyle = "#423a31";
        ctx.fillRect(wx, wy, 24, 18);
        ctx.fillStyle = lit ? "#ffe28a" : "#557fa8";
        ctx.fillRect(wx + 2, wy + 2, 20, 14);
        ctx.fillStyle = lit ? "#fff8d6" : "#8ec0eb";
        ctx.fillRect(wx + 4, wy + 4, 6, 6);
        ctx.fillStyle = "#eef4fa";
        ctx.fillRect(wx + 11, wy + 2, 2, 14);
        ctx.fillRect(wx, wy + 16, 24, 2); // белый подоконник
        // Ёлочка в окне Даши (над 2-м подъездом!)
        if (ri === 2 && wi === 7) {
          ctx.fillStyle = "#227548";
          ctx.fillRect(wx + 4, wy + 6, 7, 9);
          ctx.fillStyle = "#ff4d6d";
          ctx.fillRect(wx + 7, wy + 5, 2, 2);
        }
      });
    });

    // 5. Боковые стены-рамки двора (тёплый кирпичный тон) + зелёный заборчик площадки
    ctx.fillStyle = "#242228";
    ctx.fillRect(0, 0, 44, room.h);
    ctx.fillRect(room.w - 44, 0, 44, room.h);
    ctx.fillStyle = "#484d5e";
    ctx.fillRect(40, 0, 4, room.h);
    ctx.fillRect(room.w - 44, 0, 4, room.h);

    // Низкий зелёный сетчатый заборчик площадки слева (dasha-house-courtyard.jpg!)
    ctx.fillStyle = "#194724";
    ctx.fillRect(60, 258, 194, 8);
    ctx.fillRect(60, 258, 8, 194);
    ctx.fillStyle = "#318a46";
    ctx.fillRect(62, 260, 190, 4);
    ctx.fillRect(62, 260, 4, 190);
    for (let fx = 62; fx <= 250; fx += 24) {
      ctx.fillStyle = "#194724";
      ctx.fillRect(fx, 254, 4, 16);
      ctx.fillStyle = "#52b868";
      ctx.fillRect(fx + 1, 255, 2, 12);
    }

    // Детская горка слева в стиле Stardew (оранжевая башенка + синий скат!)
    ctx.fillStyle = "rgba(30, 20, 40, 0.25)";
    ctx.fillRect(90, 382, 48, 10);
    ctx.fillStyle = "#4d2310";
    ctx.fillRect(92, 338, 44, 50);
    ctx.fillStyle = "#e66229";
    ctx.fillRect(94, 340, 22, 44);
    ctx.fillStyle = "#ff8b4d";
    ctx.fillRect(96, 342, 18, 8);
    ctx.fillStyle = "#3b8ce0";
    ctx.fillRect(116, 354, 18, 32);
    ctx.fillStyle = "#78c0ff";
    ctx.fillRect(118, 356, 8, 28);

    // 6. Припаркованные машины справа (как на dasha-house-courtyard.jpg!)
    // Четвёртую машину (770, 268) рисует app.js — её можно угнать и покататься!
    const parked = [
      { x: 920, y: 274, col: "#6b1f30" },
      { x: 920, y: 344, col: "#c4cad6" },
      { x: 920, y: 414, col: "#2c3140" },
    ];
    parked.forEach((car) => {
      if (window.PixelSprites && window.PixelSprites.drawCar) {
        window.PixelSprites.drawCar(ctx, car.x, car.y, 2, car.col, true);
      }
    });

    // Нижняя выходная дорожка (ВЫХОД на ул. Мира — рамка и текст через CrispText!)
    ctx.fillStyle = "#1e222e";
    ctx.fillRect(0, room.h - 40, 470, 40);
    ctx.fillRect(610, room.h - 40, room.w - 610, 40);
    ctx.fillStyle = "#394052";
    ctx.fillRect(470, room.h - 14, 140, 14);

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
      // Детская площадка слева (качели + горка)
      { x: 78, y: 274, w: 136, h: 120 },
      // Припаркованные машины справа (угоняемую машину проверяет app.js динамически)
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
        kind: "calendar",
        shortLabel: "ПОДЪЕЗД 2 ❤️",
        x: 463,
        y: 228,
        radius: 64,
        badge: "ПОДЪЕЗД ДАШИ • №2 ❤️",
        title: "Проводил до подъезда №2! Открыть альбом 2026",
        actionText: "АЛЬБОМ",
      },
      {
        id: "yard_gopnik_trigger",
        kind: "yard_scenario",
        shortLabel: "ЗАЩИТИТЬ ДАШУ 🛡️",
        x: 540,
        y: 344,
        radius: 68,
        badge: "🥊 ОПАСНЫЙ ДВОР",
        title: "Защитить Дашу от гопников!",
        actionText: "В БОЙ!",
      },
      {
        id: "yard_swing",
        kind: "swing",
        shortLabel: "КАЧЕЛИ 🎠",
        x: 181,
        y: 408,
        radius: 56,
        badge: "🎠 КАЧЕЛИ",
        title: "Покачаться на качелях!",
        actionText: "ПОКАЧАТЬСЯ",
      },
      {
        id: "yard_cat",
        kind: "flavor",
        x: 396,
        y: 234,
        radius: 52,
        badge: "РЫЖИЙ КОТ 🐱",
        title: "Погладить дворового котика",
        actionText: "ПОГЛАДИТЬ",
        bubble: "Мурр~ Рыжий кот у подъезда Даши знает, что вы самая милая пара! 🐱❤️",
      },
    ],

    drawBackground(ctx, t) {
      if (!dashaYardStaticCanvas) dashaYardStaticCanvas = buildDashaYardStaticLayer(this);
      ctx.fillStyle = this.bgColor;
      ctx.fillRect(-260, -260, this.w + 520, this.h + 520);
      ctx.drawImage(dashaYardStaticCanvas, 0, 0);

      // Качающиеся на зимнем ветру оранжево-синие качели слева (dasha-house-courtyard.jpg!)
      const swingX = Math.round(Math.sin(t * 2.1) * 4);
      ctx.fillStyle = "rgba(30, 20, 40, 0.24)";
      ctx.fillRect(150, 334, 62, 8);
      ctx.fillStyle = "#5c250b";
      ctx.fillRect(152, 286, 60, 8);
      ctx.fillRect(152, 288, 8, 52);
      ctx.fillRect(202, 288, 8, 52);
      ctx.fillStyle = "#e66229";
      ctx.fillRect(154, 288, 56, 4);
      ctx.fillRect(154, 290, 4, 48);
      ctx.fillRect(204, 290, 4, 48);
      if (!window.__swingActive) {
        ctx.fillStyle = "#d8e0eb";
        ctx.fillRect(168 + Math.round(swingX * 0.4), 292, 2, 28);
        ctx.fillRect(190 + Math.round(swingX * 0.4), 292, 2, 28);
        ctx.fillStyle = "#19438a";
        ctx.fillRect(162 + swingX, 318, 34, 9);
        ctx.fillStyle = "#3b8ce0";
        ctx.fillRect(164 + swingX, 320, 30, 5);
      }

      // Фонарные столбы двора + пышная зимняя ёлка Stardew + рыжий кот у подъезда!
      const flicker = Math.sin(t * 4.5) * 0.5 + 0.5;
      if (window.PixelSprites) {
        window.PixelSprites.drawStreetlamp(ctx, 324, 224, 2, flicker);
        window.PixelSprites.drawStreetlamp(ctx, 836, 224, 2, flicker);
        window.PixelSprites.drawPineTree(ctx, 560, 226, 2, "winter");
        window.PixelSprites.drawPixelCat(ctx, 396, 224, 2, t);
      }
    },

    drawOverlay(ctx, t) {
      // Диагональный чёрный провод через двор (как на dasha-house-courtyard.jpg!) + поджидающие гопники
      ctx.save();
      ctx.strokeStyle = "rgba(18, 22, 34, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, 70);
      ctx.quadraticCurveTo(540, 120, 1036, 52);
      ctx.stroke();

      // Гопники УЖЕ стоят во дворе на тех же местах, откуда потом начнут драку (без спавна!)
      const G = window.PixelSprites;
      const yq = window.__yardQuest;
      if (!window.__yardGopniksDefeated && G && G.drawGopnik) {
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
      ctx.restore();
    },
  };

  /* ==================== ИНТЕРЬЕР 4: МАГАЗИН «КРАСНОЕ&БЕЛОЕ» (Ясная поляна) ====================
     Уютный пиксельный магазинчик в ЖК «Ясная поляна» (квест главы 7 «Газява и хрумки»):
     - Светлая плитка, тёмно-деревянные стеллажи с красными ценниками, красно-чёрная полоса бренда
     - Стеклянный холодильник с газявой слева, полка со снеками/хрумками в центре, касса справа
     - БЕЗ fillText в статическом слое — все надписи чёткие через CrispText (room.labels)!
     ============================================================================================= */
  let kbShopStaticCanvas = null;

  function buildKbShopStaticLayer(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Светлая плитка пола магазина
    if (PK) {
      PK.tileFloor(ctx, 36, 124, room.w - 72, room.h - 160, {
        tileSize: 16,
        c1: "#e8e3d9",
        c2: "#dfd9ce",
        grout: "#bfb8ab",
        hi: "#f5f1e8",
      }, 2);
    } else {
      ctx.fillStyle = "#e6e1d6";
      ctx.fillRect(36, 124, room.w - 72, room.h - 160);
    }

    // 2. Северная стена: светлый верх + фирменная КРАСНО-ЧЁРНАЯ полоса «Красное&Белое»!
    ctx.fillStyle = "#221d20";
    ctx.fillRect(36, 0, room.w - 72, 26);
    ctx.fillStyle = "#f2eee6";
    ctx.fillRect(36, 26, room.w - 72, 98);
    // Красно-чёрный бренд-фриз
    ctx.fillStyle = "#1c1a1e";
    ctx.fillRect(36, 26, room.w - 72, 10);
    ctx.fillStyle = "#cc1e28";
    ctx.fillRect(36, 36, room.w - 72, 24);
    ctx.fillStyle = "#e83c48";
    ctx.fillRect(36, 36, room.w - 72, 4);
    ctx.fillStyle = "#8a1118";
    ctx.fillRect(36, 56, room.w - 72, 4);
    // Плинтус
    ctx.fillStyle = "#3a3538";
    ctx.fillRect(36, 118, room.w - 72, 6);

    // 3. Стеклянный холодильник с газявой (слева у стены, x: 76..268, y: 66..148)
    ctx.fillStyle = "rgba(30, 20, 40, 0.24)";
    ctx.fillRect(78, 144, 192, 10);
    ctx.fillStyle = "#2a2e38";
    ctx.fillRect(74, 64, 196, 86);
    ctx.fillStyle = "#dfe8f2";
    ctx.fillRect(78, 68, 188, 78);
    // Внутренность холодильника с 3 полками холодной газировки!
    ctx.fillStyle = "#8dc4e6";
    ctx.fillRect(84, 74, 176, 66);
    ctx.fillStyle = "#bce4fa";
    ctx.fillRect(88, 76, 42, 62);
    const sodaCols = ["#e63946", "#38b000", "#ff9f1c", "#3a86ff", "#9b5de5", "#e63946"];
    [82, 102, 122].forEach((py, row) => {
      ctx.fillStyle = "#485261";
      ctx.fillRect(84, py + 14, 176, 3);
      for (let i = 0; i < 11; i++) {
        const bx = 92 + i * 15;
        ctx.fillStyle = "#1c1f26";
        ctx.fillRect(bx - 1, py - 1, 10, 15);
        ctx.fillStyle = sodaCols[(i + row) % sodaCols.length];
        ctx.fillRect(bx, py + 2, 8, 11);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx + 1, py, 6, 3);
      }
    });
    // Стеклянные дверцы-переплёты холодильника
    ctx.fillStyle = "#48505e";
    ctx.fillRect(142, 68, 4, 78);
    ctx.fillRect(202, 68, 4, 78);

    // 4. Задний тёмно-деревянный стеллаж с красными ценниками (x: 298..500, y: 68..146)
    ctx.fillStyle = "#2b1a10";
    ctx.fillRect(298, 66, 204, 80);
    ctx.fillStyle = "#5c3924";
    ctx.fillRect(302, 70, 196, 72);
    [76, 98, 120].forEach((sy, r) => {
      ctx.fillStyle = "#3b2214";
      ctx.fillRect(302, sy + 14, 196, 4);
      // Красные акционные ценники «К&Б»!
      for (let px = 310; px < 490; px += 22) {
        ctx.fillStyle = "#d9252e";
        ctx.fillRect(px, sy + 14, 12, 4);
        ctx.fillStyle = "#ffe89e";
        ctx.fillRect(px + 2, sy + 15, 6, 2);
        // Товары на полке
        const cArr = ["#f2a922", "#d93b2b", "#4fa8eb", "#6ab84d", "#ff758f"];
        ctx.fillStyle = "#241914";
        ctx.fillRect(px - 1, sy, 14, 14);
        ctx.fillStyle = cArr[(px + r) % cArr.length];
        ctx.fillRect(px, sy + 1, 12, 12);
      }
    });

    // 5. Центральный остров-стеллаж со снеками и ХРУМКАМИ (x: 354..520, y: 214..294)
    ctx.fillStyle = "rgba(30, 20, 40, 0.24)";
    ctx.fillRect(356, 286, 168, 12);
    ctx.fillStyle = "#2b1a10";
    ctx.fillRect(352, 212, 172, 80);
    ctx.fillStyle = "#6e452a";
    ctx.fillRect(356, 216, 164, 72);
    ctx.fillStyle = "#8c5938";
    ctx.fillRect(358, 218, 160, 12);
    // Яркие пачки чипсов, сухариков и ХРУМОК + красные ценники!
    const snackCols = ["#f2a922", "#e85d24", "#e63946", "#38b000", "#4599f0", "#f2c54b"];
    [224, 254].forEach((ry, row) => {
      for (let i = 0; i < 8; i++) {
        const sx = 366 + i * 19;
        ctx.fillStyle = "#2b1a10";
        ctx.fillRect(sx - 1, ry - 1, 15, 22);
        ctx.fillStyle = snackCols[(i + row * 2) % snackCols.length];
        ctx.fillRect(sx, ry, 13, 20);
        ctx.fillStyle = "#fff5cc";
        ctx.fillRect(sx + 2, ry + 4, 9, 6);
        ctx.fillStyle = "#cc1e28";
        ctx.fillRect(sx + 1, ry + 20, 10, 4); // красный ценник!
      }
    });

    // Левый нижний стеллаж-декор (x: 86..234, y: 244..314)
    ctx.fillStyle = "rgba(30, 20, 40, 0.22)";
    ctx.fillRect(88, 308, 150, 10);
    ctx.fillStyle = "#2b1a10";
    ctx.fillRect(84, 242, 154, 72);
    ctx.fillStyle = "#6e452a";
    ctx.fillRect(88, 246, 146, 64);
    for (let i = 0; i < 7; i++) {
      const sx = 96 + i * 19;
      ctx.fillStyle = "#241812";
      ctx.fillRect(sx, 254, 13, 18);
      ctx.fillStyle = i % 2 === 0 ? "#4895ef" : "#f2a922";
      ctx.fillRect(sx + 1, 255, 11, 16);
      ctx.fillStyle = "#cc1e28";
      ctx.fillRect(sx + 1, 274, 10, 4);
      ctx.fillStyle = "#241812";
      ctx.fillRect(sx, 284, 13, 18);
      ctx.fillStyle = i % 2 === 1 ? "#e63946" : "#52b788";
      ctx.fillRect(sx + 1, 285, 11, 16);
    }

    // 6. Кассовая стойка справа (x: 564..704, y: 126..244)
    ctx.fillStyle = "rgba(30, 20, 40, 0.26)";
    ctx.fillRect(562, 238, 146, 12);
    ctx.fillStyle = "#24181a";
    ctx.fillRect(562, 126, 144, 118);
    ctx.fillStyle = "#cc1e28";
    ctx.fillRect(566, 130, 136, 110);
    ctx.fillStyle = "#e83c48";
    ctx.fillRect(566, 130, 136, 8);
    // Белая столешница Г-образной кассы
    ctx.fillStyle = "#f5f2eb";
    ctx.fillRect(566, 130, 32, 108);
    ctx.fillRect(566, 206, 136, 32);
    // Кассовый терминал и лента
    ctx.fillStyle = "#222630";
    ctx.fillRect(572, 174, 22, 22);
    ctx.fillStyle = "#59b8f5";
    ctx.fillRect(575, 177, 16, 12);
    // Стойка с пакетами
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(606, 214, 18, 14);
    ctx.fillStyle = "#cc1e28";
    ctx.fillRect(610, 218, 10, 6);

    // 7. Наружные стены и стеклянная дверь выхода снизу (центр x: 380)
    ctx.fillStyle = "#221d20";
    ctx.fillRect(0, 0, 36, room.h);
    ctx.fillRect(room.w - 36, 0, 36, room.h);
    ctx.fillRect(0, room.h - 36, 320, 36);
    ctx.fillRect(440, room.h - 36, room.w - 440, 36);
    ctx.fillStyle = "#484045";
    ctx.fillRect(32, 0, 4, room.h);
    ctx.fillRect(room.w - 36, 0, 4, room.h);
    ctx.fillRect(0, room.h - 36, 320, 4);
    ctx.fillRect(440, room.h - 36, room.w - 440, 4);

    // Дверь выхода + фирменный коврик
    ctx.fillStyle = "#221d20";
    ctx.fillRect(320, room.h - 36, 120, 36);
    ctx.fillStyle = "#e8edf5";
    ctx.fillRect(326, room.h - 32, 52, 26);
    ctx.fillRect(382, room.h - 32, 52, 26);
    ctx.fillStyle = "#8ac7f0";
    ctx.fillRect(332, room.h - 28, 40, 18);
    ctx.fillRect(388, room.h - 28, 40, 18);
    if (PK) {
      PK.carpet(ctx, 334, room.h - 72, 92, 32, { base: "#9e1c24", border: "#f5eee6", out: "#450d11" }, 2);
    }

    // Пиксельная тень у верхней стены
    ctx.fillStyle = "rgba(30, 20, 34, 0.22)";
    ctx.fillRect(36, 124, room.w - 72, 6);

    return c;
  }

  const KB_SHOP_ROOM = {
    id: "kb_shop",
    title: "КРАСНОЕ&БЕЛОЕ • Ясная поляна",
    w: 760,
    h: 460,
    spawnX: 380,
    spawnY: 368,
    floorColor: "#e6e1d6",
    bgColor: "#1b1619",
    labels: [
      { x: 380, y: 53, text: "Красное&Белое", color: "#ffffff", size: 12, outline: "#4d0b10" },
      { x: 438, y: 206, text: "ХРУМКИ", color: "#ffe680", size: 12, outline: "#4a240e" },
      { x: 634, y: 122, text: "КАССА", color: "#ffffff", size: 12, outline: "#5c0e14" },
      { x: 380, y: 408, text: "▼ ВЫХОД", color: "#fff5e0", size: 12, outline: "#450d11" },
    ],

    colliders: [
      { x: 0, y: 0, w: 760, h: 146 },
      { x: 0, y: 0, w: 36, h: 460 },
      { x: 724, y: 0, w: 36, h: 460 },
      { x: 0, y: 424, w: 320, h: 36 },
      { x: 440, y: 424, w: 320, h: 36 },
      // Левый стеллаж
      { x: 84, y: 242, w: 154, h: 72 },
      // Центральный остров хрумок
      { x: 352, y: 212, w: 172, h: 80 },
      // Кассовая стойка справа
      { x: 562, y: 126, w: 144, h: 118 },
    ],

    interactables: [
      {
        id: "kb_fridge",
        kind: "shop_item",
        item: "soda",
        shortLabel: "ГАЗЯВА 🥤",
        x: 172,
        y: 176,
        radius: 66,
        badge: "ХОЛОДИЛЬНИК 🥤",
        title: "Взять холодную газяву",
        actionText: "ВЗЯТЬ ГАЗЯВУ 🥤",
      },
      {
        id: "kb_snacks",
        kind: "shop_item",
        item: "hrumki",
        shortLabel: "ХРУМКИ",
        x: 438,
        y: 318,
        radius: 66,
        badge: "ПОЛКА СО СНЕКАМИ 🥨",
        title: "Взять хрумки к газяве",
        actionText: "ВЗЯТЬ ХРУМКИ",
      },
      {
        id: "kb_cashier",
        kind: "shop_pay",
        shortLabel: "КАССА",
        x: 616,
        y: 274,
        radius: 72,
        badge: "КАССА «К&Б» 💳",
        title: "Оплатить покупки",
        actionText: "ОПЛАТИТЬ",
      },
      {
        id: "kb_exit",
        kind: "exit",
        x: 380,
        y: 404,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти обратно на бульвар",
        actionText: "ВЫЙТИ",
      },
    ],

    drawBackground(ctx, t, player) {
      if (!kbShopStaticCanvas) kbShopStaticCanvas = buildKbShopStaticLayer(this);
      ctx.fillStyle = this.bgColor;
      ctx.fillRect(-260, -260, this.w + 520, this.h + 520);
      ctx.drawImage(kbShopStaticCanvas, 0, 0);

      // Лёгкий холодный блик на дверце холодильника
      const gl = 88 + Math.round(((t * 36) % 156));
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(gl, 72, 10, 68);

      // Кассир «К&Б» в красной жилетке за стойкой (улыбается и машет, когда пара подходит!)
      const nearCash = player && Math.hypot(player.x - 616, player.y - 274) < 120;
      const bob = Math.sin(t * 3.2) > 0.35 ? 1 : 0;
      const cx = 638;
      const cy = 156 - bob;
      ctx.fillStyle = "#221818";
      ctx.fillRect(cx - 10, cy, 20, 20);
      ctx.fillStyle = "#f5cca6";
      ctx.fillRect(cx - 8, cy + 4, 16, 14);
      ctx.fillStyle = "#3a251c";
      ctx.fillRect(cx - 9, cy, 18, 7);
      ctx.fillStyle = "#1b1414";
      ctx.fillRect(cx - 5, cy + 9, 2, 2);
      ctx.fillRect(cx + 3, cy + 9, 2, 2);
      // Красная фирменная жилетка кассира
      ctx.fillStyle = "#221818";
      ctx.fillRect(cx - 13, cy + 20, 26, 22);
      ctx.fillStyle = "#cc1e28";
      ctx.fillRect(cx - 11, cy + 22, 22, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 3, cy + 22, 6, 16);
      if (nearCash) {
        const wy = Math.round(Math.sin(t * 10) * 3);
        ctx.fillStyle = "#f5cca6";
        ctx.fillRect(cx + 12, cy + 12 + wy, 6, 10);
      }
    },

    drawOverlay() {},
  };

  const INTERIORS = {
    gym: GYM_ROOM,
    school: SCHOOL_ROOM,
    dasha_house: DASHA_YARD_ROOM,
    kb_shop: KB_SHOP_ROOM,
  };

  window.PixelInteriors = {
    has(landmark) {
      return Boolean(landmark && INTERIORS[landmark]);
    },
    get(landmark) {
      return INTERIORS[landmark] || null;
    },
  };
})();
