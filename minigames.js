/* ==========================================================================
   minigames.js — Бесшовные активности фитнес-клуба «Астрон» прямо на канвасе
   (0 модальных окон! Единая гладкая 3-проходная Stardew-дуга на всех 5 упражнениях:
   Бит-шейкер в баре, Жим лёжа, Бег 100м с удержанием темпа, Жим ногами 45° и Зелёная гиря)
   Все подписи выводятся через window.CrispText (0 fillText в буфере зала).
   ========================================================================== */
(function () {
  "use strict";

  const BAR_INGREDIENTS = [
    { name: "Клубника", col: "#ff4d6d", hi: "#ffb3c6", leaf: "#4ec95b" },
    { name: "Банан", col: "#ffd43b", hi: "#fff3b0", leaf: "#9c6f21" },
    { name: "Протеин", col: "#f7efe4", hi: "#ffffff", leaf: "#c9b39c" },
  ];

  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }

  const WIDGET_ANCHORS = {
    bar:          { wx: 265,  wy: 576, tagDy: -110 },
    true_machine: { wx: 636,  wy: 468, tagDy: -110 },
    treadmill:    { wx: 724,  wy: 590, tagDy: -110 },
    bench:        { wx: 1196, wy: 556, tagDy: -110 },
    kettlebell:   { wx: 708,  wy: 234, tagDy: -110 },
  };

  function create(spot) {
    const id = (spot && spot.gameId) || "bench";
    const anch = WIDGET_ANCHORS[id] || null;
    const base = {
      gameId: id,
      x: spot ? spot.x : 0,
      y: spot ? spot.y : 0,
      wx: anch ? anch.wx : (spot ? spot.x : 0),
      wy: anch ? anch.wy : (spot ? spot.y : 0),
      tagDy: anch ? anch.tagDy : -110,
      title: (spot && spot.shortLabel) || "ПОДХОД",
      reps: 0,
      goal: id === "bar" ? 6 : (id === "treadmill" ? 100 : 5),
      cursor: 0.25,
      dir: 1,
      speed: id === "kettlebell" ? 1.18 : 1.24,
      lift: 0,
      flash: 0,
      pace: id === "treadmill" ? 0.28 : 0,
      treadmillStarted: false,
      stridePhase: 0, // full left-right gait cycle, integrated in simulation time
      stumbleCd: 0,
      stumbleVisual: 0,
      beatPhase: 0.2,
      beatDir: 1,
      lastFeedback: "",
      feedbackTimer: 0,
      flyers: [],
      t: 0,
    };
    if (id === "bar") {
      base.title = "БИТ-ШЕЙКЕР";
    } else if (id === "treadmill") {
      base.title = "БЕГ 100М";
    } else if (id === "true_machine") {
      base.title = "ЖИМ НОГАМИ";
    } else if (id === "kettlebell") {
      base.title = "ЗЕЛЁНАЯ ГИРЯ";
    } else if (id === "bench") {
      base.title = "ЖИМ ЛЁЖА";
    }
    return base;
  }

  function triggerTreadmillStumble(g) {
    g.reps = Math.max(0, g.reps - 8);
    g.stumbleCd = 0.68;
    g.stumbleVisual = 0.36;
    g.pace = 0.54;
    g.lift = 0.20;
    g.flash = -1;
    g.lastFeedback = "СБИЛА ШАГ! -8М · НЕ СПЕШИ!";
    g.feedbackTimer = 1.15;
  }

  function update(g, dt) {
    if (!g) return;
    g.t += dt;
    g.flash = g.flash > 0 ? Math.max(0, g.flash - dt * 3.2) : Math.min(0, g.flash + dt * 3.2);
    if (g.feedbackTimer > 0) {
      g.feedbackTimer = Math.max(0, g.feedbackTimer - dt);
      if (g.feedbackTimer <= 0) g.lastFeedback = "";
    }

    if (g.gameId === "bar") {
      g.beatPhase += (g.beatDir || 1) * dt * 1.48;
      if (g.beatPhase >= 1) { g.beatPhase = 1; g.beatDir = -1; }
      if (g.beatPhase <= 0) { g.beatPhase = 0; g.beatDir = 1; }
      g.lift = Math.max(0, g.lift - dt * 2.8);
      for (let i = g.flyers.length - 1; i >= 0; i--) {
        const fl = g.flyers[i];
        fl.p += dt * 3.2;
        if (fl.p >= 1) g.flyers.splice(i, 1);
      }
    } else if (g.gameId === "treadmill") {
      if (g.stumbleCd > 0) g.stumbleCd = Math.max(0, g.stumbleCd - dt);
      if (g.stumbleVisual > 0) g.stumbleVisual = Math.max(0, g.stumbleVisual - dt);

      // Reading the prompt must never cost speed or animate stationary feet.
      if (!g.treadmillStarted) { g.lift = 0; return; }

      // A regular 4 Hz cadence settles inside the green band, not just below it.
      // High pace naturally decays faster, while a burst still causes the -8m penalty.
      g.pace = Math.max(0, g.pace - dt * (0.28 + 0.24 * g.pace));
      if (g.pace > 0.85 && g.stumbleCd <= 0) {
        triggerTreadmillStumble(g);
      }

      let speedMps = 0;
      if (!g.treadmillStarted || g.stumbleVisual > 0) {
        speedMps = 0;
      } else if (g.pace >= 0.53 && g.pace <= 0.62) {
        speedMps = 32;
      } else if (g.pace >= 0.39 && g.pace <= 0.76) {
        speedMps = 16;
      } else if (g.pace > 0.76 && g.pace <= 0.85) {
        speedMps = 13.5; // На грани срыва шага
      } else if (g.pace >= 0.10) {
        speedMps = g.pace * 4.5; // Сине-серая медленная зона
      }
      g.reps = Math.min(g.goal, g.reps + speedMps * dt);
      if (speedMps > 0) {
        g.stridePhase = (g.stridePhase + dt * (0.78 + 1.6 * g.pace)) % 1;
      }
      g.lift = speedMps > 0 ? Math.min(1, g.pace * 1.18) : 0;
    } else {
      g.cursor += g.dir * g.speed * dt;
      if (g.cursor >= 1) { g.cursor = 1; g.dir = -1; }
      if (g.cursor <= 0) { g.cursor = 0; g.dir = 1; }
      g.lift = Math.max(0, g.lift - dt * 2.3);
    }
  }

  function hit(g) {
    if (!g) return { ok: false, done: false };

    if (g.gameId === "bar") {
      const inBeat = g.beatPhase >= 0.32 && g.beatPhase <= 0.68;
      const isCore = g.beatPhase >= 0.46 && g.beatPhase <= 0.54;
      if (!inBeat) {
        g.flash = -1;
        g.lastFeedback = "МИМО!";
        g.feedbackTimer = .45;
        return {ok:false,done:false};
      }
      if (g.reps < 3) {
        const ing = BAR_INGREDIENTS[g.reps];
        g.flyers.push({
          idx: g.reps,
          col: ing.col,
          hi: ing.hi,
          leaf: ing.leaf,
          p: 0,
        });
        g.reps += 1;
        // Keep all three ingredients, then apply earned mixing progress.
        if (isCore) g.mixBonus = Math.min(2,(g.mixBonus || 0)+1);
        if (g.reps === 3) g.reps += g.mixBonus || 0;
        g.lift = 0.85;
        g.flash = 1;
        g.lastFeedback = isCore ? `+ ${ing.name.toUpperCase()} · БОНУС!` : `+ ${ing.name}!`;
        g.feedbackTimer = 0.75;
        return {
          ok: true,
          perfect: isCore,
          done: false,
          tone: 460 + g.reps * 70,
          colors: [ing.col, "#ffe07d", "#ffffff"],
        };
      }
      const gain = Math.min(g.goal-g.reps,isCore ? 2 : 1);
      g.reps += gain;
      g.lift = 1;
      g.flash = 1;
      g.lastFeedback = isCore ? `ШЕЙК +${gain}!` : "В РИТМ!";
      g.feedbackTimer = 0.68;
      return {
        ok: true,
        perfect: isCore,
        done: g.reps >= g.goal,
        tone: 520 + (g.reps - 3) * 65,
        colors: ["#ff6b9d", "#ff9f43", "#ffe07d"],
      };
    }

    if (g.gameId === "treadmill") {
      if (g.stumbleVisual > 0) {
        g.feedbackTimer = Math.max(g.feedbackTimer, 0.85);
        return {
          ok: false,
          stumble: false,
          perfect: false,
          done: false,
          tone: 170,
          colors: ["#ff4d4d"],
        };
      }
      g.treadmillStarted = true;
      g.pace = Math.min(1, g.pace + (g.pace < 0.34 ? 0.125 : 0.098));
      if (g.pace > 0.85) {
        if (g.stumbleCd <= 0) {
          triggerTreadmillStumble(g);
        }
        return {
          ok: false,
          stumble: true,
          perfect: false,
          done: false,
          tone: 170,
          colors: ["#ff4d4d", "#ffa8a8"],
        };
      }
      const inGold = g.pace >= 0.53 && g.pace <= 0.62;
      const inGreen = g.pace >= 0.39 && g.pace <= 0.76;
      g.lift = Math.max(0.45, Math.min(1, g.pace * 1.2));
      g.flash = inGreen ? 1 : 0;
      if (inGold) {
        g.lastFeedback = "ИДЕАЛЬНО ×2!";
        g.feedbackTimer = 0.55;
      } else if (inGreen) {
        g.lastFeedback = g.reps >= 78 ? "ФИНИШНЫЙ РЫВОК!" : "ОТЛИЧНЫЙ ТЕМП!";
        g.feedbackTimer = 0.55;
      } else if (g.pace > 0.76) {
        g.lastFeedback = "ОСТОРОЖНО, НЕ СПЕШИ!";
        g.feedbackTimer = 0.50;
      } else {
        g.lastFeedback = "УСКОРЬСЯ!";
        g.feedbackTimer = 0.45;
      }
      return {
        ok: true,
        perfect: inGold,
        done: g.reps >= g.goal,
        tone: (inGold ? 510 : 430) + Math.round(g.reps * 1.8),
        colors: inGold ? ["#ffe066", "#38d9a9", "#ffffff"] : ["#38d9a9", "#74c0fc", "#ffe07d"],
      };
    }

    // Жим лёжа, Жим ногами 45°, Зелёная гиря — точный ритм в цветной и золотой зоне дуги
    const inZone = g.cursor >= 0.32 && g.cursor <= 0.68;
    const isPerfect = g.cursor >= 0.46 && g.cursor <= 0.54;
    if (inZone) {
      const points = Math.min(g.goal-g.reps, isPerfect ? 2 : 1);
      g.reps += points;
      g.lift = 1;
      g.flash = 1;
      g.speed = (g.gameId === "kettlebell" ? 1.18 : 1.24) + g.reps * 0.11;
      g.lastFeedback = isPerfect ? `ИДЕАЛЬНО +${points}!` : "ОТЛИЧНО +1!";
      g.feedbackTimer = 0.7;
      return {
        ok: true,
        perfect: isPerfect,
        done: g.reps >= g.goal,
        tone: (isPerfect ? 520 : 440) + g.reps * 52,
        colors: g.gameId === "kettlebell"
          ? ["#98eb49", "#ffe07d", "#ffffff"]
          : (g.gameId === "true_machine" ? ["#38d9a9", "#ffe07d", "#74f2ce"] : ["#ff922b", "#ffe07d", "#ffffff"]),
      };
    }
    g.lift = 0.3;
    g.flash = -1;
    g.lastFeedback = "ЛОВИ ЦЕНТР ДУГИ";
    g.feedbackTimer = 0.65;
    return {
      ok: false,
      perfect: false,
      done: false,
      tone: 185,
      colors: ["#ff6b6b"],
    };
  }

  function drawPipRow(ctx, cx, y, doneCount, total, activeCol) {
    const gap = 10;
    const totalW = (total - 1) * gap + 6;
    const x0 = Math.round(cx - totalW / 2);
    for (let i = 0; i < total; i++) {
      const px0 = x0 + i * gap;
      px(ctx, px0 - 1, y - 1, 8, 8, "#12151e");
      px(ctx, px0, y, 6, 6, i < doneCount ? activeCol : "#2b3245");
      if (i < doneCount) px(ctx, px0 + 1, y + 1, 2, 2, "#ffffff");
    }
  }

  // Единый переиспользуемый 3-проходный рендерер гладкой Stardew-дуги (Вариант 3А: 0 чёрных швов!)
  function drawStardewArc(ctx, opts) {
    const cx = opts.cx;
    const ay = opts.ay;
    const rx = opts.rx || 40;
    const ry = opts.ry || 14;
    const outCol = "#161926";

    // Проход 1: сплошной тёмный силуэт-основание дуги со скруглёнными торцами
    px(ctx, cx - rx - 2, ay - 2, 1, 5, outCol);
    px(ctx, cx - rx - 1, ay - 3, 1, 7, outCol);
    px(ctx, cx + rx + 1, ay - 3, 1, 7, outCol);
    px(ctx, cx + rx + 2, ay - 2, 1, 5, outCol);
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx / rx;
      const dy = -Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * ry);
      px(ctx, cx + dx, ay + dy - 4, 1, 9, outCol);
    }

    // Проход 2: непрерывная пиксельная цветная полоса зон с верхним 1px-бликом, нижним скосом и засечками
    const zoneFn = opts.zoneColor;
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx / rx;
      const dy = -Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * ry);
      const py = ay + dy;
      const u = Math.acos(Math.max(-1, Math.min(1, -nx))) / Math.PI;
      const pal = zoneFn(u);
      px(ctx, cx + dx, py - 2, 1, 1, pal[0]);
      px(ctx, cx + dx, py - 1, 1, 3, pal[1]);
      px(ctx, cx + dx, py + 2, 1, 1, pal[2]);
    }
    const ticks = opts.ticks || [];
    for (let ti = 0; ti < ticks.length; ti++) {
      const tk = ticks[ti];
      const tNx = -Math.cos(tk.u * Math.PI);
      const tx = cx + Math.round(tNx * rx);
      const ty = ay - Math.round(Math.sqrt(Math.max(0, 1 - tNx * tNx)) * ry);
      px(ctx, tx, ty - 2, 1, 5, "#1b2030");
      px(ctx, tx, ty - 3, 1, 1, tk.col || "#ffe875");
    }

    // Проход 3: выразительный пиксельный курсор-указатель с контуром и живой искрой
    const cur = Math.max(0, Math.min(1, opts.cursor || 0));
    const cNx = -Math.cos(cur * Math.PI);
    const mx = cx + Math.round(cNx * rx);
    const my = ay - Math.round(Math.sqrt(Math.max(0, 1 - cNx * cNx)) * ry);
    const cs = opts.cursorStyle || { fill: "#ffd43b", inner: "#fff3a1", spark: "#fff7b8" };
    px(ctx, mx - 3, my - 4, 7, 9, outCol);
    px(ctx, mx - 2, my - 5, 5, 11, outCol);
    px(ctx, mx - 2, my - 3, 5, 7, cs.fill);
    px(ctx, mx - 1, my - 4, 3, 9, cs.inner);
    px(ctx, mx - 1, my - 2, 2, 3, "#ffffff");
    if (cs.spark) {
      const spY = my - 7 - (Math.floor((opts.t || 0) * 10) % 2);
      px(ctx, mx - 1, spY, 2, 2, cs.spark);
    }
  }

  const ARC_THEMES = {
    kettlebell:   { hi: "#9ef26d", body: "#4ec23a", sh: "#2c8a24", tick: "#7be058", curFill: "#7be838", curIn: "#b8ff66", spark: "#c8ff85", pip: "#8be640" },
    true_machine: { hi: "#8cf7dc", body: "#25b896", sh: "#177a63", tick: "#63e6be", curFill: "#28d1a8", curIn: "#96f7df", spark: "#b2ffe9", pip: "#38d9a9" },
    bench:        { hi: "#ffc078", body: "#e86a1c", sh: "#9e3f0c", tick: "#ffa94d", curFill: "#ff8533", curIn: "#ffd099", spark: "#ffe3bf", pip: "#ff922b" },
    bar:          { hi: "#ffb3c6", body: "#eb4678", sh: "#9e2249", tick: "#ff85a8", curFill: "#ff5c8a", curIn: "#ffc2d4", spark: "#ffd9e4", pip: "#ff6b9d" },
  };

  function drawStandardZoneArc(ctx, cx, ay, cursorVal, flashVal, theme, t) {
    const missFlash = flashVal < -0.15;
    const inZone = cursorVal >= 0.32 && cursorVal <= 0.68;
    const isCore = cursorVal >= 0.46 && cursorVal <= 0.54;
    drawStardewArc(ctx, {
      cx,
      ay,
      cursor: cursorVal,
      t,
      ticks: [
        { u: 0.32, col: theme.tick },
        { u: 0.46, col: "#ffe875" },
        { u: 0.54, col: "#ffe875" },
        { u: 0.68, col: theme.tick },
      ],
      zoneColor(u) {
        if (u >= 0.46 && u <= 0.54) return ["#fff8bd", "#f5c236", "#c48818"];
        if (u >= 0.32 && u <= 0.68) return [theme.hi, theme.body, theme.sh];
        if (missFlash) return ["#b84b5a", "#7a2837", "#4d1722"];
        return ["#48536e", "#31394d", "#222838"];
      },
      cursorStyle: isCore
        ? { fill: "#ffd43b", inner: "#fff3a1", spark: "#fff7b8" }
        : (inZone
          ? { fill: theme.curFill, inner: theme.curIn, spark: theme.spark }
          : { fill: "#c7d2eb", inner: "#eef3ff", spark: null }),
    });
  }

  function drawWidget(ctx, g, t) {
    if (!g) return;
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    const topY = Math.round(cy - 78);
    const ay = topY + 2;

    if (g.gameId === "bar") {
      // Летящие пиксельные ингредиенты прямо в шейкеры Миши и Даши!
      for (let i = 0; i < g.flyers.length; i++) {
        const fl = g.flyers[i];
        const p = Math.min(1, fl.p);
        const fx = Math.round(cx + (fl.idx - 1) * 18 * (1 - p));
        const fy = Math.round(cy - 16 - Math.sin(p * Math.PI) * 34 - p * 8);
        px(ctx, fx - 4, fy - 4, 8, 8, "#1b1420");
        px(ctx, fx - 3, fy - 3, 6, 6, fl.col);
        px(ctx, fx - 2, fy - 2, 2, 2, fl.hi);
        px(ctx, fx - 1, fy - 5, 3, 2, fl.leaf);
      }

      // Клубнично-розовая/золотая Stardew-дуга ритма + 3 компактных слота ингредиентов под сводом дуги!
      drawStandardZoneArc(ctx, cx, ay, g.beatPhase, g.flash, ARC_THEMES.bar, t);
      const shakesDone = Math.max(0, g.reps - 3);
      const slotGap = 12;
      const sx0 = cx - slotGap - 4;
      const sy0 = ay + 4;
      for (let i = 0; i < 3; i++) {
        const ix = sx0 + i * slotGap;
        const filled = g.reps > i;
        const shaken = shakesDone > i;
        px(ctx, ix - 1, sy0 - 1, 11, 11, shaken ? "#ffe066" : "#12151e");
        px(ctx, ix, sy0, 9, 9, shaken ? "#4d2338" : (filled ? "#2f2742" : "#1b1e2c"));
        if (filled) {
          const ing = BAR_INGREDIENTS[i];
          px(ctx, ix + 2, sy0 + 2, 5, 5, ing.col);
          px(ctx, ix + 2, sy0 + 2, 2, 2, ing.hi);
          px(ctx, ix + 3, sy0 + 1, 3, 1, ing.leaf);
        }
      }
      return;
    }

    if (g.gameId === "treadmill") {
      // Дуга удержания темпа: сине-серый старт (0..0.39), широкая зелёно-золотая зона (0.39..0.76), красная зона (>0.85)!
      const dispPace = g.stumbleVisual > 0 ? 0.92 : g.pace;
      const isDanger = dispPace > 0.85 || g.stumbleVisual > 0;
      const isWarn = !isDanger && dispPace > 0.76;
      const isGold = !isDanger && dispPace >= 0.53 && dispPace <= 0.62;
      const isGreen = !isDanger && dispPace >= 0.39 && dispPace <= 0.76;
      const missFlash = g.flash < -0.15;

      drawStardewArc(ctx, {
        cx,
        ay,
        cursor: dispPace,
        t,
        ticks: [
          { u: 0.39, col: "#69db7c" },
          { u: 0.53, col: "#ffe875" },
          { u: 0.62, col: "#ffe875" },
          { u: 0.85, col: "#ff6b6b" },
        ],
        zoneColor(u) {
          if (u > 0.85) return missFlash ? ["#ffc9c9", "#fa5252", "#a61e1e"] : ["#ff9aa2", "#e03131", "#961b1b"];
          if (u > 0.76) return ["#ffd891", "#e88a25", "#9e5410"];
          if (u >= 0.53 && u <= 0.62) return ["#fff8bd", "#f5c236", "#c48818"];
          if (u >= 0.39) return ["#8cf7b4", "#32c26b", "#1e8546"];
          return ["#6882a8", "#415370", "#2b384d"];
        },
        cursorStyle: isDanger
          ? { fill: "#ff4d4d", inner: "#ffc9c9", spark: "#ff8787" }
          : (isGold
            ? { fill: "#ffd43b", inner: "#fff3a1", spark: "#fff7b8" }
            : (isGreen
              ? { fill: "#38d989", inner: "#b2f2bb", spark: "#d3f9d8" }
              : (isWarn
                ? { fill: "#ff922b", inner: "#ffd8a8", spark: "#ffe8cc" }
                : { fill: "#a5b8d4", inner: "#e7f0ff", spark: null }))),
      });

      // Компактная тонкая полоска дистанции 0..100м прямо под сводом дуги (0 наложений на головы!)
      const bw = 52;
      const bh = 5;
      const bx = Math.round(cx - bw / 2);
      const by = ay + 5;
      px(ctx, bx - 1, by - 1, bw + 2, bh + 2, "#12151e");
      px(ctx, bx, by, bw, bh, missFlash ? "#4d1a24" : "#1c2436");
      const fw = Math.round(Math.min(1, g.reps / g.goal) * bw);
      if (fw > 0) {
        px(ctx, bx, by, fw, bh, missFlash ? "#ff6b6b" : "#28c794");
        px(ctx, bx, by, fw, 1, missFlash ? "#ffc9c9" : "#8cf7d2");
      }
      px(ctx, bx + bw - 2, by, 2, bh, "#ffe066");
      return;
    }

    // Зелёная гиря, Жим ногами 45° и Жим лёжа — единая 3-проходная Stardew-дуга + 5 пипсов внутри свода
    const theme = ARC_THEMES[g.gameId] || ARC_THEMES.bench;
    drawStandardZoneArc(ctx, cx, ay, g.cursor, g.flash, theme, t);
    drawPipRow(ctx, cx, ay + 5, g.reps, g.goal, theme.pip);
  }

  function getTagText(g) {
    if (!g) return "";
    if (g.feedbackTimer > 0.15 && g.lastFeedback) {
      return `${g.title} · ${g.lastFeedback}`;
    }
    if (g.gameId === "bar") {
      if (g.reps < 3) {
        const nextIng = BAR_INGREDIENTS[g.reps].name;
        return `БИТ-ШЕЙКЕР · ДОБАВЬ: ${nextIng.toUpperCase()} (${g.reps}/3)`;
      }
      return `БИТ-ШЕЙКЕР · ВЗБОЛТАЙ В РИТМ ${g.reps - 3}/3`;
    }
    if (g.gameId === "treadmill") {
      const m = Math.min(g.goal, Math.floor(g.reps));
      const hint = g.pace < 0.39 ? "УСКОРЬСЯ!" : (g.pace <= 0.76 ? "ДЕРЖИ РИТМ!" : "НЕ ПЕРЕЖМИ!");
      return `БЕГ · ${m}/${g.goal} М (${hint})`;
    }
    return `${g.title} · ${g.reps}/${g.goal}`;
  }

  function getTagPos(g) {
    if (!g) return { x: 0, y: 0 };
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    return { x: cx, y: cy + (g.tagDy || -110) };
  }

  function getPromptInfo(g, isTouch) {
    if (!g) return null;
    if (g.gameId === "bar") {
      const shaking = g.reps >= 3;
      return {
        badge: shaking ? `БИТ-ШЕЙКЕР · ВЗБИВАЕМ ${g.reps - 3}/3` : `БИТ-ШЕЙКЕР · ИНГРЕДИЕНТЫ ${g.reps}/3`,
        title: isTouch
          ? (shaking ? "Жми кнопку в золотой дуге — взбиваем!" : "Жми кнопку, чтобы добавить ингредиент")
          : (shaking ? "Жми Пробел в золотой дуге — взбиваем!" : "Жми Пробел, чтобы добавить ингредиент"),
        actionText: shaking ? `ТРЯСТИ ${g.reps - 3}/3` : `ДОБАВИТЬ ${g.reps}/3`,
      };
    }
    if (g.gameId === "treadmill") {
      const m = Math.min(g.goal, Math.floor(g.reps));
      return {
        badge: `БЕГ 100М · ${m}/${g.goal} М`,
        title: isTouch
          ? "Тапай около 4 раз в секунду и держись зелёной зоны. Красная: −8 м."
          : "Пробел около 4 раз в секунду. Зелёная зона — темп, красная: −8 м.",
        actionText: `ТЕМП ${m}М`,
      };
    }
    if (g.gameId === "kettlebell") {
      return {
        badge: `ЗЕЛЁНАЯ ГИРЯ · ${g.reps}/${g.goal}`,
        title: isTouch
          ? "Лови гирю в золотой дуге. Чтобы отойти, сделай шаг"
          : "Лови гирю в золотой дуге. Чтобы отойти — стрелки",
        actionText: `МАХИ ${g.reps}/${g.goal}`,
      };
    }
    return {
      badge: `${g.title} · ${g.reps}/${g.goal}`,
      title: "Лови золотой центр дуги. Чтобы закончить, просто отойди",
      actionText: `ЖАТЬ ${g.reps}/${g.goal}`,
    };
  }

  window.GymCanvasGames = {
    create,
    update,
    hit,
    drawWidget,
    getTagPos,
    getTagText,
    getPromptInfo,
  };

  // Безопасная заглушка: никаких модальных окон в зале «Астрон» больше не существует!
  window.GymMiniGames = {
    open() {},
    close() {},
    isOpen() { return false; },
  };
})();
