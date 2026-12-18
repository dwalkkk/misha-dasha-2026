/* ==========================================================================
   minigames.js — Бесшовные активности фитнес-клуба «Астрон» прямо на канвасе
   (0 модальных окон! 5 уникальных живых упражнений: Бит-шейкер в баре,
   Жим лёжа, Беговая дорожка, Жим ногами 45° и Зелёная гиря)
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
    bar: { wx: 265, wy: 576, tagDy: -94 },
    true_machine: { wx: 636, wy: 472, tagDy: -94 },
    treadmill: { wx: 724, wy: 590, tagDy: -92 },
    bench: { wx: 1196, wy: 556, tagDy: -94 },
    kettlebell: { wx: 708, wy: 234, tagDy: -86 },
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
      tagDy: anch ? anch.tagDy : -94,
      title: (spot && spot.shortLabel) || "ПОДХОД",
      reps: 0,
      goal: id === "bar" ? 6 : (id === "treadmill" ? 100 : 5),
      cursor: 0.25,
      dir: 1,
      speed: id === "kettlebell" ? 1.18 : 1.24,
      lift: 0,
      flash: 0,
      pace: 0,
      beatPhase: 0,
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

  function update(g, dt) {
    if (!g) return;
    g.t += dt;
    g.flash = g.flash > 0 ? Math.max(0, g.flash - dt * 3.2) : Math.min(0, g.flash + dt * 3.2);
    if (g.feedbackTimer > 0) {
      g.feedbackTimer = Math.max(0, g.feedbackTimer - dt);
      if (g.feedbackTimer <= 0) g.lastFeedback = "";
    }

    if (g.gameId === "bar") {
      g.beatPhase = (g.beatPhase + dt * 2.4) % 1;
      g.lift = Math.max(0, g.lift - dt * 2.8);
      for (let i = g.flyers.length - 1; i >= 0; i--) {
        const fl = g.flyers[i];
        fl.p += dt * 3.2;
        if (fl.p >= 1) g.flyers.splice(i, 1);
      }
    } else if (g.gameId === "treadmill") {
      g.pace = Math.max(0, g.pace - dt * 0.72);
      g.lift = Math.max(0.18, Math.min(1, g.pace));
      if (g.pace > 0.15) {
        g.reps = Math.min(g.goal, g.reps + g.pace * 14 * dt);
      }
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
        g.lift = 0.85;
        g.flash = 1;
        g.lastFeedback = `+ ${ing.name}!`;
        g.feedbackTimer = 0.75;
        return {
          ok: true,
          perfect: true,
          done: false,
          tone: 460 + g.reps * 70,
          colors: [ing.col, "#ffe07d", "#ffffff"],
        };
      }
      const inBeat = Math.abs(g.beatPhase - 0.5) < 0.24;
      g.reps += 1;
      g.lift = 1;
      g.flash = 1;
      g.lastFeedback = inBeat ? "В РИТМ!" : "ТРЯСЁМ!";
      g.feedbackTimer = 0.65;
      return {
        ok: true,
        perfect: inBeat,
        done: g.reps >= g.goal,
        tone: 520 + (g.reps - 3) * 65,
        colors: ["#ff6b9d", "#ff9f43", "#ffe07d"],
      };
    }

    if (g.gameId === "treadmill") {
      g.pace = Math.min(1, g.pace + 0.42);
      g.reps = Math.min(g.goal, g.reps + 17);
      g.lift = Math.max(0.55, g.pace);
      g.flash = 1;
      g.lastFeedback = g.reps >= 70 ? "ФИНИШНЫЙ РЫВОК!" : "ОТЛИЧНЫЙ ТЕМП!";
      g.feedbackTimer = 0.6;
      return {
        ok: true,
        perfect: g.pace > 0.75,
        done: g.reps >= g.goal,
        tone: 440 + Math.round(g.reps * 2.2),
        colors: ["#38d9a9", "#74c0fc", "#ffe07d"],
      };
    }

    // Жим лёжа, Жим ногами 45°, Зелёная гиря — точный ритм в зелёно-золотой зоне
    const inZone = g.cursor >= 0.22 && g.cursor <= 0.78;
    const isPerfect = g.cursor >= 0.40 && g.cursor <= 0.60;
    if (inZone) {
      g.reps += 1;
      g.lift = 1;
      g.flash = 1;
      g.speed = (g.gameId === "kettlebell" ? 1.18 : 1.24) + g.reps * 0.11;
      g.lastFeedback = isPerfect ? "ИДЕАЛЬНО!" : "ОТЛИЧНО!";
      g.feedbackTimer = 0.7;
      return {
        ok: true,
        perfect: isPerfect,
        done: g.reps >= g.goal,
        tone: (isPerfect ? 520 : 440) + g.reps * 52,
        colors: g.gameId === "kettlebell"
          ? ["#98eb49", "#ffe07d", "#ffffff"]
          : (g.gameId === "true_machine" ? ["#38d9a9", "#ffe07d", "#ff6b8b"] : ["#ffe07d", "#7be088", "#ff6b8b"]),
      };
    }
    g.lift = 0.3;
    g.flash = -1;
    g.lastFeedback = "ЛОВИ ЗЕЛЁНУЮ ЗОНУ";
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

  function drawWidget(ctx, g, t) {
    if (!g) return;
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    const topY = Math.round(cy - 78);

    if (g.gameId === "bar") {
      // Летящие пиксельные ингредиенты прямо в шейкеры Миши и Даши!
      for (let i = 0; i < g.flyers.length; i++) {
        const fl = g.flyers[i];
        const p = Math.min(1, fl.p);
        const fx = Math.round(cx + (fl.idx - 1) * 18 * (1 - p));
        const fy = Math.round(cy - 16 - Math.sin(p * Math.PI) * 44 - p * 12);
        px(ctx, fx - 4, fy - 4, 8, 8, "#1b1420");
        px(ctx, fx - 3, fy - 3, 6, 6, fl.col);
        px(ctx, fx - 2, fy - 2, 2, 2, fl.hi);
        px(ctx, fx - 1, fy - 5, 3, 2, fl.leaf);
      }

      // Компактная пиксельная плашка «Бит-шейкер» прямо над барной стойкой (0 модалок!)
      const bw = 92;
      const bx = Math.round(cx - bw / 2);
      const by = topY - 4;
      px(ctx, bx - 2, by - 2, bw + 4, 24, "#12151e");
      px(ctx, bx, by, bw, 20, "#232133");
      px(ctx, bx, by, bw, 2, "#3c3754");

      // 3 слота ингредиентов слева
      for (let i = 0; i < 3; i++) {
        const ix = bx + 5 + i * 13;
        const iy = by + 5;
        const filled = g.reps > i;
        px(ctx, ix - 1, iy - 1, 11, 11, "#12151e");
        px(ctx, ix, iy, 9, 9, filled ? "#342d47" : "#181a26");
        if (filled) {
          const ing = BAR_INGREDIENTS[i];
          px(ctx, ix + 2, iy + 2, 5, 5, ing.col);
          px(ctx, ix + 2, iy + 2, 2, 2, ing.hi);
          px(ctx, ix + 3, iy + 1, 3, 1, ing.leaf);
        }
      }

      // Справа — ритм-шкала взбивания шейкера
      const mx = bx + 46;
      const mw = 42;
      const my = by + 5;
      px(ctx, mx - 1, my - 1, mw + 2, 11, "#12151e");
      px(ctx, mx, my, mw, 9, "#171a26");
      const shakesDone = Math.max(0, g.reps - 3);
      const fillW = Math.round((shakesDone / 3) * mw);
      if (fillW > 0) {
        px(ctx, mx, my, fillW, 9, "#ff6b9d");
        px(ctx, mx, my + 1, fillW, 3, "#ffb3d1");
      }
      if (g.reps >= 3) {
        const pulseX = mx + Math.round(g.beatPhase * (mw - 4));
        const inBeat = Math.abs(g.beatPhase - 0.5) < 0.24;
        px(ctx, mx + Math.round(mw * 0.26), my, Math.round(mw * 0.48), 9, "rgba(255, 224, 102, 0.26)");
        px(ctx, pulseX, my - 1, 4, 11, inBeat ? "#ffe066" : "#ffffff");
      }
      return;
    }

    if (g.gameId === "treadmill") {
      // Живая панель пробежки 0..100 м прямо над дорожкой
      const bw = 88;
      const bh = 12;
      const bx = Math.round(cx - bw / 2);
      const by = topY;
      px(ctx, bx - 2, by - 2, bw + 4, bh + 4, "#12151e");
      px(ctx, bx, by, bw, bh, "#1a2233");
      const ratio = Math.min(1, g.reps / g.goal);
      const fw = Math.round(ratio * bw);
      if (fw > 0) {
        px(ctx, bx, by, fw, bh, "#28b88a");
        px(ctx, bx, by + 1, fw, 4, "#74f2c4");
      }
      // Анимированные бегущие полоски темпа
      const shift = Math.floor((t * (18 + g.pace * 38)) % 10);
      for (let sx = bx + shift; sx < bx + bw - 2; sx += 10) {
        px(ctx, sx, by + bh - 3, 4, 2, "rgba(255, 255, 255, 0.42)");
      }
      // Маркер финиша справа
      px(ctx, bx + bw - 4, by, 4, bh, "#ffe066");
      return;
    }

    if (g.gameId === "kettlebell") {
      // Изогнутая дуга маха лаймовой гири над Мишей
      const rx = 38;
      const ry = 14;
      const ay = topY + 14;
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const ang = Math.PI + u * Math.PI;
        const ax = Math.round(cx + Math.cos(ang) * rx);
        const py = Math.round(ay + Math.sin(ang) * ry);
        const inZone = u >= 0.22 && u <= 0.78;
        const isCore = u >= 0.40 && u <= 0.60;
        px(ctx, ax - 3, py - 3, 6, 6, "#12151e");
        px(ctx, ax - 2, py - 2, 4, 4, isCore ? "#ffe066" : (inZone ? "#66cc33" : "#2c3448"));
      }
      const cAng = Math.PI + g.cursor * Math.PI;
      const mx = Math.round(cx + Math.cos(cAng) * rx);
      const my = Math.round(ay + Math.sin(cAng) * ry);
      px(ctx, mx - 4, my - 4, 8, 8, "#12151e");
      px(ctx, mx - 3, my - 3, 6, 6, "#a6ff4d");
      px(ctx, mx - 2, my - 2, 2, 2, "#ffffff");
      drawPipRow(ctx, cx, ay + 4, g.reps, g.goal, "#8be640");
      return;
    }

    // Жим лёжа и Жим ногами 45° — точная шкала усилия + индикатор повторений
    const bw = 84;
    const bh = 11;
    const bx = Math.round(cx - bw / 2);
    const by = topY;
    px(ctx, bx - 2, by - 2, bw + 4, bh + 4, "#12151e");
    px(ctx, bx, by, bw, bh, g.flash > 0 ? "#244d32" : (g.flash < 0 ? "#5c202a" : "#242938"));
    const zx = bx + Math.round(bw * 0.22);
    const zw = Math.round(bw * 0.56);
    px(ctx, zx, by + 1, zw, bh - 2, "#2db854");
    px(ctx, zx + 2, by + 2, zw - 4, 2, "#7cf09a");
    // Золотой идеальный центр
    const gx = bx + Math.round(bw * 0.40);
    const gw = Math.round(bw * 0.20);
    px(ctx, gx, by + 1, gw, bh - 2, "#f0b92b");
    px(ctx, gx + 1, by + 2, gw - 2, 2, "#fff099");
    // Бегающий маркер
    const mx = bx + Math.round(g.cursor * (bw - 4));
    px(ctx, mx - 1, by - 2, 6, bh + 4, "#12151e");
    px(ctx, mx, by - 1, 4, bh + 2, "#fff8cf");
    drawPipRow(ctx, cx, by + bh + 5, g.reps, g.goal, g.gameId === "true_machine" ? "#38d9a9" : "#ffe066");
  }

  function getTagText(g) {
    if (!g) return "";
    if (g.feedbackTimer > 0.2 && g.lastFeedback) {
      return `${g.title} · ${g.lastFeedback}`;
    }
    if (g.gameId === "bar") {
      if (g.reps < 3) {
        const nextIng = BAR_INGREDIENTS[g.reps].name;
        return `БИТ-ШЕЙКЕР · ДОБАВЬ: ${nextIng.toUpperCase()} (${g.reps}/3)`;
      }
      return `БИТ-ШЕЙКЕР · ВЗБОЛТАЙ ${g.reps - 3}/3`;
    }
    if (g.gameId === "treadmill") {
      return `БЕГ · ${Math.min(g.goal, Math.floor(g.reps))}/${g.goal} М (ЖМИ БЫСТРЕЕ!)`;
    }
    return `${g.title} · ${g.reps}/${g.goal}`;
  }

  function getTagPos(g) {
    if (!g) return { x: 0, y: 0 };
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    return { x: cx, y: cy + (g.tagDy || -94) };
  }

  function getPromptInfo(g, isTouch) {
    if (!g) return null;
    if (g.gameId === "bar") {
      const shaking = g.reps >= 3;
      return {
        badge: shaking ? `БИТ-ШЕЙКЕР · ВЗБИВАЕМ ${g.reps - 3}/3` : `БИТ-ШЕЙКЕР · ИНГРЕДИЕНТЫ ${g.reps}/3`,
        title: isTouch
          ? (shaking ? "Жми кнопку справа, чтобы взболтать коктейль!" : "Жми кнопку справа, чтобы добавить ингредиент")
          : (shaking ? "Жми Пробел или кнопку, чтобы взболтать коктейль!" : "Жми Пробел или кнопку, чтобы добавить ингредиент"),
        actionText: shaking ? `ТРЯСТИ ${g.reps - 3}/3` : `ДОБАВИТЬ ${g.reps}/3`,
      };
    }
    if (g.gameId === "treadmill") {
      const m = Math.min(g.goal, Math.floor(g.reps));
      return {
        badge: `БЕГОВАЯ ДОРОЖКА · ${m}/${g.goal} М`,
        title: isTouch
          ? "Жми кнопку справа чаще — бежим к финишу!"
          : "Чаще жми Пробел или кнопку — бежим к финишу!",
        actionText: `БЕЖАТЬ ${m}М`,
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
      title: "Лови зелёную зону. Чтобы закончить, просто отойди",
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
