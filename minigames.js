/* ==========================================================================
   minigames.js — Высокопиксельные 16-бит мини-игры на тренажёрах «Астрона»
   Рендер на чёткой пиксельной сетке 230×115 (×2) + ретро Web Audio SFX!
   ========================================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Логическое разрешение пиксель-арта (масштабируется ×2 на канвас 460×230)
  const PW = 230;
  const PH = 115;

  let active = null;
  let audioCtx = null;

  /* ==================== РЕТРО 16-БИТ ЗВУКИ (Web Audio) ==================== */
  function playTone(freq, dur, type, vol, slideTo) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(vol || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {}
  }

  const SFX = {
    tap: () => playTone(260, 0.06, "square", 0.045, 420),
    stepL: () => playTone(180, 0.05, "triangle", 0.07, 110),
    stepR: () => playTone(230, 0.05, "triangle", 0.07, 140),
    splash: () => {
      playTone(440, 0.09, "sine", 0.06, 760);
      setTimeout(() => playTone(620, 0.08, "triangle", 0.05, 880), 45);
    },
    shake: () => playTone(320 + Math.random() * 160, 0.05, "square", 0.04, 180),
    rep: () => {
      playTone(523, 0.09, "square", 0.055, 659);
      setTimeout(() => playTone(784, 0.12, "square", 0.05), 60);
    },
    perfect: () => {
      playTone(659, 0.08, "square", 0.06);
      setTimeout(() => playTone(880, 0.1, "square", 0.06), 55);
      setTimeout(() => playTone(1174, 0.14, "triangle", 0.06), 110);
    },
    miss: () => playTone(150, 0.14, "sawtooth", 0.055, 95),
    win: () => {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.16, "square", 0.055), i * 85);
      });
    },
  };

  /* ==================== ПИКСЕЛЬНЫЕ ЭФФЕКТЫ И ХЕЛПЕРЫ ==================== */
  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /* ---------- Пиксельные конечности (без AA-линий: только целочисленные fillRect) ---------- */
  // Штампует прямоугольник w×h вдоль полилинии pts с шагом 1 логический пиксель.
  function stampPoly(R, pts, w, h, ox, oy, col) {
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        R(Math.round(a.x + (b.x - a.x) * k) + ox, Math.round(a.y + (b.y - a.y) * k) + oy, w, h, col);
      }
    }
  }

  const lerpPt = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

  // Рука Даши на жиме лёжа (фронтальный ракурс). Рисуется в координатах ЛЕВОЙ руки,
  // правая получается зеркалом относительно центра скамьи (x = 115).
  // Возвращает функцию, которая дорисовывает пальцы ПОВЕРХ грифа (вызывать после штанги).
  function drawBenchArm(ctx, mirror, lift, barY) {
    const R = (x, y, w, hgt, col) => {
      const rx = Math.round(x);
      const rw = Math.round(w);
      px(ctx, mirror ? 230 - rx - rw : rx, y, rw, hgt, col);
    };
    const OUT = "#2a1a20";
    const SKIN = "#f8d6bf";
    const SKIN_SH = "#deaa8f";
    const SKIN_DK = "#c08a73";
    const SKIN_HI = "#fff0e3";
    const GLOVE = "#c9c5bf";
    const GLOVE_SH = "#9b968f";
    const GLOVE_HI = "#eceae5";
    const TOP = "#171922";

    // 2-звенная схема: плечо S фиксировано, кисть H на грифе, локоть E — между
    // «глубоким» нижним положением (локти разведены и опущены) и почти прямой рукой наверху.
    const k = Math.max(0, Math.min(1, lift));
    const S = { x: 104, y: 80 };
    const H = { x: 86, y: barY + 4 };
    const E0 = { x: 81, y: 89 };
    const E1 = { x: 92, y: 61 };
    const E = lerpPt(E0, E1, k);
    E.x -= Math.sin(Math.PI * k) * 3; // в середине амплитуды локоть уходит наружу — рука всегда согнута
    const upper = [S, E];
    const fore = [E, H];
    const sleeveEnd = lerpPt(S, E, 0.3);
    const gloveStart = lerpPt(E, H, 0.7);

    // 1) Контур (плечо и предплечье по 4px, дельта-рукав 5px)
    stampPoly(R, [S, sleeveEnd], 7, 7, -4, -4, OUT);
    stampPoly(R, upper, 6, 6, -3, -3, OUT);
    stampPoly(R, fore, 6, 6, -3, -3, OUT);
    // 2) Тень (нижняя/правая сторона)
    stampPoly(R, upper, 4, 4, -2, -2, SKIN_SH);
    stampPoly(R, fore, 4, 4, -2, -2, SKIN_SH);
    // 3) Основной тон кожи
    stampPoly(R, upper, 3, 3, -2, -2, SKIN);
    stampPoly(R, fore, 3, 3, -2, -2, SKIN);
    // 4) Блик сверху
    stampPoly(R, [lerpPt(S, E, 0.3), lerpPt(S, E, 0.85)], 2, 1, -2, -2, SKIN_HI);
    stampPoly(R, [lerpPt(E, H, 0.15), lerpPt(E, H, 0.6)], 1, 1, -2, -2, SKIN_HI);
    // 5) Локтевой сустав — тёмная складка снаружи + бицепс-изгиб
    R(E.x - 2, E.y, 1, 2, SKIN_DK);
    R(E.x - 1, E.y + 1, 2, 1, SKIN_SH);
    // 6) Чёрный топ в горошек: короткий рукав-кэп на дельте
    stampPoly(R, [S, sleeveEnd], 5, 5, -3, -3, TOP);
    R(S.x - 2, S.y - 2, 3, 1, "#2c303e"); // блик ткани
    const dot = lerpPt(S, sleeveEnd, 0.55);
    R(dot.x - 1, dot.y, 1, 1, "#f0ece4");
    // 7) Светло-серая митенка: короткая манжета на запястье (без длинной «ладони»)
    const wb0 = lerpPt(E, H, 0.72);
    const wb1 = lerpPt(E, H, 0.86);
    stampPoly(R, [wb0, wb1], 4, 4, -2, -2, GLOVE_SH);
    stampPoly(R, [wb0, wb1], 3, 3, -2, -2, GLOVE);
    R(wb0.x - 2, wb0.y - 2, 3, 1, GLOVE_HI);

    // Компактный КРУГЛЫЙ кулачок на грифе (рисуется поверх штанги)
    return () => {
      const fx = H.x - 3;
      const fy = barY;
      pxBlob(R, fx, fy, 5, OUT, SKIN, SKIN_SH, SKIN_HI);
      R(fx, fy + 3, 5, 1, GLOVE);       // ладонь в митенке снизу
      R(fx + 1, fy + 4, 3, 1, GLOVE_SH);
      R(fx + 1, fy + 2, 1, 1, SKIN_DK); // ямочки между костяшками
      R(fx + 3, fy + 2, 1, 1, SKIN_DK);
    };
  }

  // Круглая пиксельная «капля» (кулачок/ладошка): заливка s×s со срезанными углами + контур 1px
  function pxBlob(R, x, y, s, outline, fill, shade, hi) {
    R(x - 1, y, s + 2, s, outline);
    R(x, y - 1, s, s + 2, outline);
    R(x, y, s, s, fill);
    if (s >= 5) {
      R(x, y, 1, 1, outline);
      R(x + s - 1, y, 1, 1, outline);
      R(x, y + s - 1, 1, 1, outline);
      R(x + s - 1, y + s - 1, 1, 1, outline);
      R(x + 1, y + s - 2, s - 2, 1, shade);
      R(x + s - 2, y + 1, 1, s - 2, shade);
      R(x + 1, y + 1, 2, 1, hi);
    } else {
      R(x + s - 1, y + 1, 1, s - 1, shade);
      R(x + 1, y + s - 1, s - 1, 1, shade);
      R(x, y, 1, 1, hi);
    }
  }

  function spawnParticles(x, y, color, count, opts) {
    if (!active) return;
    const o = opts || {};
    for (let i = 0; i < (count || 10); i++) {
      const ang = o.ang !== undefined ? o.ang + (Math.random() - 0.5) * (o.spread || 1.2) : Math.random() * Math.PI * 2;
      const spd = (o.spd || 45) + Math.random() * (o.spdVar || 65);
      active.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (o.lift || 24),
        g: o.g !== undefined ? o.g : 140,
        size: o.size || (Math.random() > 0.5 ? 2 : 3),
        color: Array.isArray(color) ? color[i % color.length] : color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        heart: Boolean(o.heart),
      });
    }
  }

  function spawnRing(x, y, color, maxR) {
    if (!active) return;
    active.rings.push({ x, y, r: 4, maxR: maxR || 28, color: color || "#ffe07d", life: 0.35, maxLife: 0.35 });
  }

  function spawnFloatText(x, y, text, color) {
    if (!active) return;
    active.floats.push({ x, y, text, color: color || "#ffe07d", life: 0.95 });
  }

  function setProgress(pct) {
    $("gym-progress-fill").style.width = `${Math.max(0, Math.min(100, pct))}%`;
  }

  function finishGame(bubbleText) {
    if (!active || active.done) return;
    active.done = true;
    active.shake = 4;
    active.flash = 0.45;
    SFX.win();
    spawnRing(PW / 2, PH / 2, "#ffe07d", 68);
    spawnParticles(PW / 2, PH / 2, ["#ffe07d", "#ff4d6d", "#7be088", "#72efdd"], 28, { spd: 65, lift: 35 });
    spawnParticles(PW / 2, PH / 2 - 8, "#ff4d6d", 6, { heart: true, spd: 32, lift: 38, g: 30 });
    spawnFloatText(PW / 2, 34, "ПОДХОД ЗАСЧИТАН! ★", "#7be088");
    setProgress(100);
    $("gym-game-feedback").textContent = "Идеально! Подход выполнен 🔥";

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btnDone = document.createElement("button");
    btnDone.type = "button";
    btnDone.className = "gym-tap-btn is-green";
    btnDone.textContent = "ЗАБРАТЬ +1 К СИЛЕ ❤️";
    btnDone.addEventListener("click", () => {
      const cb = active && active.onComplete;
      const id = active && active.gameId;
      close();
      if (cb) cb(id, bubbleText);
    });
    controls.appendChild(btnDone);
  }

  // Мини-рисовалка светящегося LED-кольца на потолке Астрона
  function drawCeilingRing(ctx, cx, cy, rx, ry, t) {
    const pulse = 0.85 + 0.15 * Math.sin(t * 3);
    ctx.save();
    const beam = ctx.createLinearGradient(cx, cy, cx, PH);
    beam.addColorStop(0, `rgba(255, 250, 232, ${(0.14 * pulse).toFixed(2)})`);
    beam.addColorStop(1, "rgba(255, 250, 232, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx + rx * 1.9, PH);
    ctx.lineTo(cx - rx * 1.9, PH);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 252, 240, ${(0.35 * pulse).toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#fffef5";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  /* ==================== 1. ФИТНЕС-БАР «АСТРОН» (АНИМИРОВАННЫЙ ШЕЙКЕР!) ==================== */
  function setupBar() {
    $("gym-game-title").textContent = "🥤 ФИТНЕС-БАР «АСТРОН»";
    $("gym-game-sub").textContent = "Закинь 3 ингредиента в шейкер, а потом мощно взболтай!";
    $("gym-game-stat").textContent = "Шаг 1: выбери ингредиенты (0 / 3)";
    $("gym-game-feedback").textContent = "Жми на ингредиенты ниже!";
    setProgress(0);

    const st = {
      added: { milk: false, berry: false, protein: false },
      shakes: 0,
      shakeGoal: 6,
      tilt: 0,
      tiltDir: 1,
      liquidLevel: 0,
      targetLevel: 0,
      pourAnim: null, // { type, timer, color }
      berries: [],
      bubbles: Array.from({ length: 10 }, (_, i) => ({ x: 108 + (i * 5) % 16, y: 78 - (i * 4) % 18, spd: 12 + (i % 4) * 5 })),
    };

    const controls = $("gym-game-controls");
    const renderControls = () => {
      controls.innerHTML = "";
      const count = Object.values(st.added).filter(Boolean).length;
      if (count < 3) {
        const items = [
          { key: "milk", label: "🥛 МОЛОКО", col: "#f5f8ff" },
          { key: "berry", label: "🍓 ЯГОДЫ", col: "#ff4d6d" },
          { key: "protein", label: "💪 ПРОТЕИН", col: "#ff9947" },
        ];
        items.forEach((it) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "gym-tap-btn" + (st.added[it.key] ? " is-done" : "");
          b.textContent = st.added[it.key] ? `${it.label} ✓` : it.label;
          b.disabled = st.added[it.key];
          b.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            if (st.added[it.key]) return;
            st.added[it.key] = true;
            st.pourAnim = { type: it.key, timer: 0.55, color: it.col };
            if (it.key === "berry") {
              for (let i = 0; i < 5; i++) {
                st.berries.push({ x: 109 + i * 3, y: 18 - i * 8, vy: 0, settled: false });
              }
            }
            const c = Object.values(st.added).filter(Boolean).length;
            st.targetLevel = c / 3;
            SFX.splash();
            active.shake = 2;
            spawnParticles(115, 48, [it.col, "#ffffff"], 14, { spd: 36, lift: 22 });
            spawnFloatText(115, 34, `+ ${it.label}`, it.col);
            $("gym-game-stat").textContent = c < 3 ? `Шаг 1: ингредиенты (${c} / 3)` : "Шаг 2: ВЗБОЛТАЙ! (0 / 6)";
            $("gym-game-feedback").textContent = c < 3 ? "Вкуснота! Добавляй дальше!" : "Крышка закрыта — ТРЯСИ!";
            setProgress((c / 9) * 100);
            renderControls();
          });
          controls.appendChild(b);
        });
      } else if (!active.done) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "gym-tap-btn is-accent";
        b.textContent = "🥤 ВЗБОЛТАТЬ ШЕЙКЕР! (КЛАЦАЙ)";
        const doShake = () => {
          if (!active || active.done) return;
          st.shakes += 1;
          st.tiltDir *= -1;
          st.tilt = st.tiltDir * 0.42;
          active.shake = 3.2;
          SFX.shake();
          spawnParticles(115, 58, ["#ff99b8", "#ffe07d", "#ffffff"], 10, { spd: 52, lift: 20 });
          spawnRing(115, 62, "#ff8547", 26);
          $("gym-game-stat").textContent = `Взбалтываем: ${st.shakes} / ${st.shakeGoal}`;
          setProgress(((3 + st.shakes) / 9) * 100);
          $("gym-game-feedback").textContent = st.shakes < 4 ? "Шейк-шейк-шейк! 🍓" : "Пена пошла! Ещё чуть-чуть! 🔥";
          if (st.shakes >= st.shakeGoal) {
            finishGame("Свежий ягодный коктейль из фитнес-бара «Астрон» — заряд +100%! 🥤❤️");
          }
        };
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); doShake(); });
        controls.appendChild(b);
        active.game.onPrimary = doShake;
      }
    };

    const gameObj = {
      st,
      onPrimary: () => {
        const nextBtn = controls.querySelector("button:not(:disabled)");
        if (nextBtn) nextBtn.dispatchEvent(new Event("pointerdown"));
      },
      update(dt) {
        st.liquidLevel += (st.targetLevel - st.liquidLevel) * Math.min(1, dt * 8);
        st.tilt *= Math.pow(0.02, dt);
        if (st.pourAnim) {
          st.pourAnim.timer -= dt;
          if (st.pourAnim.timer <= 0) st.pourAnim = null;
        }
        st.berries.forEach((b) => {
          if (!b.settled) {
            b.vy += 260 * dt;
            b.y += b.vy * dt;
            if (b.y >= 74) { b.y = 74; b.settled = true; }
          }
        });
        st.bubbles.forEach((bu) => {
          bu.y -= bu.spd * dt;
          if (bu.y < 52) bu.y = 78;
        });
      },
      draw(ctx, w, h, t) {
        // Тёмный интерьер бара «Астрон» с текстурой стены
        px(ctx, 0, 0, w, h, "#181b26");
        for (let sx = 0; sx < w; sx += 18) px(ctx, sx, 0, 1, 84, "rgba(255,255,255,0.03)");

        // 4 анимированных цифровых меню-экрана на стене (как на панораме!)
        const tvs = [
          { x: 14, bg: "#1c2a42", hi: "#59b8f5" },
          { x: 66, bg: "#d9571e", hi: "#ffe07d" },
          { x: 118, bg: "#b82534", hi: "#ffd0d9" },
          { x: 170, bg: "#1e3245", hi: "#7be088" },
        ];
        tvs.forEach((tv, idx) => {
          px(ctx, tv.x - 1, 9, 46, 22, "#0c0e14");
          px(ctx, tv.x, 10, 44, 20, tv.bg);
          px(ctx, tv.x + 2, 12, 40, 2, tv.hi);
          const scan = Math.floor((t * 14 + idx * 9) % 28);
          px(ctx, tv.x + 3, 17, 14 + (scan % 18), 2, "rgba(255,255,255,0.75)");
          px(ctx, tv.x + 3, 22, 10 + ((scan + 8) % 22), 2, "rgba(255,255,255,0.45)");
          // Мягкое свечение мониторов
          ctx.fillStyle = "rgba(255,255,255,0.05)";
          ctx.fillRect(tv.x, 31, 44, 5);
        });

        // Полка со спортпитом слева и букет красных роз справа!
        // Банки протеина слева
        [[14, "#ff6829"], [28, "#29ba8c"], [42, "#3d95f5"]].forEach(([bx, col]) => {
          px(ctx, bx - 1, 64, 12, 20, "#0e1017");
          px(ctx, bx, 66, 10, 17, col);
          px(ctx, bx + 1, 64, 8, 3, "#1a1e29");
          px(ctx, bx + 2, 70, 6, 5, "#fff8eb");
        });
        // Букет красных роз в вазе справа (как на стойке Астрона!)
        px(ctx, 188, 66, 14, 17, "#243042");
        px(ctx, 190, 68, 4, 13, "#415470");
        px(ctx, 185, 58, 20, 10, "#236b38");
        px(ctx, 184, 53, 7, 7, "#c91c22");
        px(ctx, 192, 51, 7, 7, "#e63946");
        px(ctx, 199, 54, 7, 7, "#c91c22");
        px(ctx, 186, 54, 2, 2, "#ff8fa3");
        px(ctx, 194, 52, 2, 2, "#ff8fa3");

        // Каменная барная стойка с глянцевой белой столешницей и тёплой LED-подсветкой!
        px(ctx, 0, 82, w, 5, "#eceae3");
        px(ctx, 0, 82, w, 2, "#ffffff");
        px(ctx, 0, 87, w, 28, "#383b44");
        for (let bx = 6; bx < w; bx += 36) px(ctx, bx, 91, 30, 18, "#434752");
        const led = 0.4 + 0.15 * Math.sin(t * 3);
        ctx.fillStyle = `rgba(255, 236, 184, ${led.toFixed(2)})`;
        ctx.fillRect(0, 111, w, 4);

        // Даша и Миша радуются по бокам!
        if (window.PixelSprites) {
          const hop = (st.shakes > 0 || active.done) ? Math.abs(Math.sin(t * 10)) * 3 : 0;
          window.PixelSprites.drawCharacter(ctx, "dasha", 58, 56 - hop, 1.15, active.done ? 1 : 0, false, false);
          window.PixelSprites.drawCharacter(ctx, "misha", 154, 55 - hop, 1.15, active.done ? 2 : 0, false, true);
        }

        // Анимация наливания ингредиентов сверху в открытый шейкер!
        if (st.pourAnim) {
          const p = st.pourAnim;
          if (p.type === "milk" || p.type === "protein") {
            const streamW = p.type === "milk" ? 6 : 5;
            px(ctx, 115 - streamW / 2, 14, streamW, 38, p.color);
            px(ctx, 115 - 1, 14, 2, 38, "#ffffff");
          }
        }
        // Падающие пиксельные клубнички
        st.berries.forEach((b) => {
          if (!b.settled) {
            px(ctx, b.x, b.y, 5, 5, "#e62e49");
            px(ctx, b.x + 1, b.y - 2, 3, 2, "#3fb555");
            px(ctx, b.x + 1, b.y + 1, 1, 1, "#ffd0d9");
          }
        });

        // === ВЫСОКОПИКСЕЛЬНЫЙ ШЕЙКЕР «АСТРОН» (С ПОВОРОТОМ И ВОЛНОЙ ЖИДКОСТИ!) ===
        const readyToShake = Object.values(st.added).every(Boolean);
        ctx.save();
        ctx.translate(115, 64);
        ctx.rotate(st.tilt);

        // Тень на стойке
        if (Math.abs(st.tilt) < 0.08) {
          px(ctx, -18, 17, 36, 4, "rgba(0,0,0,0.32)");
        }
        // Дуги скорости при тряске!
        if (Math.abs(st.tilt) > 0.14) {
          ctx.strokeStyle = "rgba(255, 224, 125, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 29, -0.7, 0.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 29, Math.PI - 0.5, Math.PI + 0.7);
          ctx.stroke();
        }

        // Тёмный контур шейкера (сужающийся корпус!)
        px(ctx, -16, -18, 32, 36, "#0c0e14");
        px(ctx, -14, -17, 28, 34, "#1e222e");
        // Рельефный боковой блик корпуса
        px(ctx, -13, -15, 3, 28, "#343b4f");
        px(ctx, 11, -15, 2, 28, "#13161f");

        // Прозрачное мерное окошко по центру с живой волной коктейля!
        px(ctx, -9, -12, 18, 25, "#11141d");
        px(ctx, -8, -11, 16, 23, "#262c3d");
        if (st.liquidLevel > 0.02) {
          const lh = Math.round(st.liquidLevel * 22);
          const lTop = 12 - lh;
          const mixed = st.shakes >= 3 || active.done;
          const baseCol = mixed
            ? "#ff7aa2"
            : st.added.berry
              ? "#e83f62"
              : st.added.protein
                ? "#f5a253"
                : "#eef4ff";
          const foamCol = mixed ? "#ffd9e6" : "#ffffff";
          px(ctx, -8, lTop, 16, lh, baseCol);
          // Волна на поверхности
          const waveShift = Math.round(Math.sin(t * 10 + st.tilt * 10) * 2);
          px(ctx, -8, lTop - 1, 8 + waveShift, 2, foamCol);
          px(ctx, 0 + waveShift, lTop, 8 - waveShift, 2, foamCol);
          // Пузырьки внутри
          st.bubbles.forEach((bu) => {
            const by = bu.y - 64;
            if (by > lTop + 2 && by < 10) {
              px(ctx, bu.x - 115, by, 1.5, 1.5, "rgba(255,255,255,0.65)");
            }
          });
        }
        // Стеклянный блик и шкала делений на окне
        px(ctx, -7, -10, 2, 18, "rgba(255,255,255,0.28)");
        for (let my = -7; my <= 8; my += 5) px(ctx, 5, my, 3, 1, "rgba(255,255,255,0.45)");

        // Фирменная оранжевая полоса внизу шейкера (как на couple-gym-1.jpg!)
        px(ctx, -14, 12, 28, 4, "#ff5c28");
        px(ctx, -13, 12, 26, 1, "#ff9966");

        // Крышка шейкера (открыта при засыпке, захлопнута при тряске!)
        if (readyToShake) {
          px(ctx, -18, -23, 36, 7, "#0c0e14");
          px(ctx, -17, -22, 34, 5, "#ff5c28");
          px(ctx, -16, -22, 32, 2, "#ff9966");
          // Носик-клапан сверху
          px(ctx, -5, -27, 10, 5, "#0c0e14");
          px(ctx, -4, -26, 8, 4, "#2c3140");
          px(ctx, -2, -25, 4, 2, "#555f78");
          // Полосатая трубочка, когда коктейль готов!
          if (active.done) {
            px(ctx, 1, -38, 3, 13, "#ff4d6d");
            px(ctx, 1, -35, 3, 2, "#ffffff");
            px(ctx, 1, -31, 3, 2, "#ffffff");
            px(ctx, 4, -39, 5, 3, "#ff4d6d");
          }
        } else {
          // Открытое горлышко с резьбой
          px(ctx, -15, -20, 30, 3, "#3c4357");
          px(ctx, -12, -19, 24, 2, "#11141d");
        }
        ctx.restore();
      },
    };

    renderControls();
    return gameObj;
  }

  /* ==================== 2. ЖИМ ЛЁЖА (ДАША ЖМЁТ, МИША СТРАХУЕТ!) ==================== */
  function setupBench() {
    $("gym-game-title").textContent = "🏋️ ЖИМ ЛЁЖА • СВОБОДНЫЕ ВЕСА";
    $("gym-game-sub").textContent = "Быстро клацай кнопку (или Пробел), чтобы выжать штангу 5 раз!";
    $("gym-game-stat").textContent = "Повторения: 0 / 5";
    $("gym-game-feedback").textContent = "Жми быстро!";
    setProgress(0);

    const st = { lift: 0, reps: 0, goal: 5, cooldown: 0, effort: 0 };

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gym-tap-btn is-accent";
    btn.textContent = "💪 ЖАТЬ ШТАНГУ! (КЛАЦАЙ)";

    const doPress = () => {
      if (!active || active.done || st.cooldown > 0) return;
      st.lift = Math.min(1, st.lift + 0.24);
      st.effort = 1;
      active.shake = 1.6;
      SFX.tap();
      spawnParticles(115, 72 - st.lift * 34, ["#ff9e5e", "#ffe07d"], 5, { spd: 32, lift: 18 });
      // Капелька пота при усилии
      spawnParticles(118, 76, "#8ce0ff", 2, { spd: 28, lift: 24, size: 2 });
      btn.classList.add("is-hit");
      setTimeout(() => btn.classList.remove("is-hit"), 65);

      if (st.lift >= 0.99) {
        st.reps += 1;
        st.lift = 0.08;
        st.cooldown = 0.24;
        active.shake = 4.2;
        active.flash = 0.25;
        SFX.rep();
        $("gym-game-stat").textContent = `Повторения: ${st.reps} / ${st.goal}`;
        setProgress((st.reps / st.goal) * 100);
        spawnRing(115, 38, "#ffe07d", 34);
        spawnParticles(115, 38, ["#ffe07d", "#ff4d6d", "#ffffff"], 16, { spd: 55 });
        spawnParticles(86, 46, "#ff4d6d", 3, { heart: true, spd: 22, lift: 26, g: 20 });
        spawnFloatText(115, 28, `+1 (${st.reps}/${st.goal}) 🔥`, "#ffe07d");
        $("gym-game-feedback").textContent = st.reps < st.goal ? "Мощный жим! Давай ещё!" : "РЕКОРД! 🔥";
        if (st.reps >= st.goal) {
          finishGame("5 из 5 на жиме лёжа! Миша страхует, Даша — просто машина 💪🔥");
        }
      }
    };
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); doPress(); });
    controls.appendChild(btn);

    return {
      st,
      onPrimary: doPress,
      update(dt) {
        if (st.cooldown > 0) st.cooldown -= dt;
        st.effort = Math.max(0, st.effort - dt * 3);
        if (!active.done) st.lift = Math.max(0, st.lift - dt * 0.42);
      },
      draw(ctx, w, h, t) {
        // ФРОНТАЛЬНЫЙ РАКУРС ЖИМА ЛЁЖА — штанга строго ПОПЕРЁК груди!
        // Задняя стена зоны свободных весов + огромное зеркало + чёрная резина
        px(ctx, 0, 0, w, 84, "#171a24");
        px(ctx, 18, 22, 194, 58, "#3b4759");
        px(ctx, 20, 24, 190, 54, "#4b5a70");
        px(ctx, 42, 24, 16, 54, "rgba(255,255,255,0.08)");
        px(ctx, 152, 24, 12, 54, "rgba(255,255,255,0.08)");
        px(ctx, 0, 82, w, h - 82, "#232630");
        for (let rx = 8; rx < w; rx += 16) px(ctx, rx, 92 + (rx % 7), 2, 1, "rgba(255,255,255,0.09)");

        drawCeilingRing(ctx, 115, 11, 38, 5, t);

        // Вертикальные стойки для штанги слева и справа от скамьи
        px(ctx, 74, 34, 7, 64, "#10121a");
        px(ctx, 75, 35, 3, 62, "#353d52");
        px(ctx, 149, 34, 7, 64, "#10121a");
        px(ctx, 150, 35, 3, 62, "#353d52");
        // Перекладина основания стоек
        px(ctx, 74, 94, 82, 5, "#151822");

        // Миша стоит ПРЯМО ЗА ГОЛОВОЙ ДАШИ (страхует жим!)
        if (window.PixelSprites) {
          const cheer = st.lift > 0.72 || active.done ? Math.abs(Math.sin(t * 14)) * 3 : 0;
          window.PixelSprites.drawCharacter(ctx, "misha", 104, 37 - cheer, 1.35, st.lift > 0.5 ? 1 : 0, false, false);
        }

        // Скамья для жима в перспективе (идёт от Миши на зрителя!)
        px(ctx, 98, 63, 34, 42, "#0c0e14");
        px(ctx, 100, 65, 30, 38, "#292e3d");
        // Оранжевые канты «Астрона» по бокам скамьи
        px(ctx, 100, 65, 3, 38, "#dc6024");
        px(ctx, 127, 65, 3, 38, "#dc6024");
        // Передняя ножка скамьи
        px(ctx, 110, 103, 10, 8, "#141720");

        // === ДАША ЛЕЖИТ НА СКАМЬЕ (ЛИЦОМ ВВЕРХ, НОГИ ПО БОКАМ, РУКИ ШИРОКО — ШТАНГА ПОПЕРЁК ГРУДИ!) ===
        // Ноги Даши стоят на полу слева и справа от скамьи (упор в пол!)
        px(ctx, 88, 86, 12, 16, "#14161e"); // левая штанина
        px(ctx, 130, 86, 12, 16, "#14161e"); // правая штанина
        px(ctx, 85, 99, 13, 6, "#2c3142");  // левый кроссовок
        px(ctx, 87, 100, 5, 2, "#636c85");
        px(ctx, 132, 99, 13, 6, "#2c3142"); // правый кроссовок
        px(ctx, 138, 100, 5, 2, "#636c85");

        // Тёмные длинные волосы Даши с пробором и зелёными глазами со стрелками!
        px(ctx, 103, 62, 24, 16, "#130f16");
        px(ctx, 105, 63, 20, 14, "#1d1622");
        px(ctx, 114, 63, 2, 3, "#e4b396");   // пробор!
        px(ctx, 108, 66, 14, 10, "#f8d6bf"); // лицо
        px(ctx, 109, 68, 4, 1, "#120e16");   // стрелки!
        px(ctx, 117, 68, 4, 1, "#120e16");
        px(ctx, 110, 69, 3, 2, "#5c7d4c");   // зелёные глаза!
        px(ctx, 117, 69, 3, 2, "#5c7d4c");
        px(ctx, 110, 69, 1, 1, "#ffffff");
        px(ctx, 117, 69, 1, 1, "#ffffff");
        px(ctx, 113, 73, 4, 2, "#d66b7d");   // розовые губки!
        if (st.effort > 0.2) {
          px(ctx, 109, 72, 3, 2, "#ff8fa3");
          px(ctx, 118, 72, 3, 2, "#ff8fa3");
        }
        // Вычисляем высоту штанги ПОПЕРЁК ГРУДИ (от 76 внизу на груди до 38 наверху на вытянутых руках!)
        const barY = Math.round(76 - st.lift * 38);

        // Две пиксельные руки Даши: плечо (рукав топа) → локоть → кулак на грифе (хват 86 / 144)!
        // Локти сгибаются внизу жима и выпрямляются на локауте (drawBenchArm).
        // Рисуем ДО топа: торс накрывает корень руки, рука «растёт» из плеча.
        const gripL = drawBenchArm(ctx, false, st.lift, barY);
        const gripR = drawBenchArm(ctx, true, st.lift, barY);

        // Чёрный топ в горошек + тонкая серебряная цепочка с крестиком!
        px(ctx, 103, 76, 24, 15, "#171922");
        px(ctx, 111, 76, 8, 2, "#f8d6bf");
        px(ctx, 114, 77, 2, 2, "#ffffff");   // крестик!
        px(ctx, 106, 79, 2, 2, "#f0ece4"); // горошки!
        px(ctx, 114, 81, 2, 2, "#f0ece4");
        px(ctx, 121, 78, 2, 2, "#f0ece4");
        px(ctx, 109, 86, 2, 2, "#f0ece4");
        px(ctx, 119, 86, 2, 2, "#f0ece4");
        px(ctx, 103, 91, 24, 10, "#12141c");
        // Проймы топа — тонкий шов между рукавом и торсом
        px(ctx, 103, 77, 1, 6, "#2c303e");
        px(ctx, 126, 77, 1, 6, "#2c303e");

        // Целевая линия наверху (лок-аут!)
        px(ctx, 64, 37, 102, 2, st.lift > 0.8 ? "#7be088" : "rgba(123, 224, 136, 0.38)");

        // Хромированная штанга ПОПЕРЁК ГРУДИ с красными 20кг + синими 10кг блинами!
        const flex = st.effort > 0.3 ? 1 : 0;
        px(ctx, 44, barY, 142, 5, "#0d0f17");
        px(ctx, 45, barY + 1, 140, 3, "#dfe8f5");
        px(ctx, 82, barY + 1, 66, 1, "#ffffff");
        // Кулаки Даши обхватывают гриф (серые перчатки без пальцев, как на couple-gym-2.jpg!)
        gripL();
        gripR();
        // Красные блины 20 кг
        [52, 170].forEach((bx) => {
          px(ctx, bx - 1, barY - 13 + flex, 10, 30, "#0c0e15");
          px(ctx, bx, barY - 12 + flex, 8, 28, "#cf2525");
          px(ctx, bx + 1, barY - 10 + flex, 2, 24, "#ff6b6b");
        });
        // Синие блины 10 кг
        [62, 162].forEach((bx) => {
          px(ctx, bx - 1, barY - 10 + flex, 8, 24, "#0c0e15");
          px(ctx, bx, barY - 9 + flex, 6, 22, "#2b6cb0");
          px(ctx, bx + 1, barY - 7 + flex, 2, 18, "#66b2ff");
        });
        // Чёрные 5 кг снаружи
        [46, 180].forEach((bx) => {
          px(ctx, bx, barY - 7 + flex, 5, 18, "#252936");
        });

        // Шкала мощности справа
        px(ctx, 208, 26, 12, 62, "#0c0e14");
        px(ctx, 210, 28, 8, 58, "#1e2330");
        const fh = Math.round(st.lift * 56);
        px(ctx, 210, 86 - fh, 8, fh, st.lift > 0.8 ? "#7be088" : st.lift > 0.45 ? "#ffe07d" : "#ff6829");
        px(ctx, 208, 25, 12, 2, "#ffe07d");
      },
    };
  }

  /* ==================== 3. БЕГОВАЯ ДОРОЖКА (ОДНА КНОПКА — ДЕРЖИ ТЕМП В ЗЕЛЁНОЙ ЗОНЕ!) ==================== */
  function setupTreadmill() {
    $("gym-game-title").textContent = "🏃 БЕГОВАЯ ДОРОЖКА • ДЕРЖИ ТЕМП";
    $("gym-game-sub").textContent = "Кликай с нужной частотой (не слишком медленно и не слишком быстро) — держи бегунок в ЗЕЛЁНОЙ зоне!";
    $("gym-game-stat").textContent = "Дистанция: 0 / 100 м";
    $("gym-game-feedback").textContent = "Поймай зелёный диапазон темпа!";
    setProgress(0);

    const st = {
      dist: 0,
      goal: 100,
      pace: 0.22, // 0..1 (0..0.34 медленно, 0.34..0.74 ИДЕАЛЬНО, 0.74..1 слишком быстро)
      zoneMin: 0.34,
      zoneMax: 0.74,
      scroll: 0,
      frame: 0,
      frameTimer: 0,
      overheatWarn: 0,
    };

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gym-tap-btn is-green";
    btn.textContent = "🏃 ШАГ! (ДЕРЖИ ЗЕЛЁНЫЙ ТЕМП)";

    const doStep = () => {
      if (!active || active.done) return;
      st.pace = Math.min(1, st.pace + 0.19);
      st.frame = st.frame === 1 ? 2 : 1;
      btn.classList.add("is-hit");
      setTimeout(() => btn.classList.remove("is-hit"), 60);

      if (st.pace > st.zoneMax) {
        SFX.miss();
        active.shake = 2.4;
        st.overheatWarn = 0.5;
        spawnParticles(104, 62, ["#ff6b6b", "#ffffff"], 5, { spd: 32, lift: 22 });
      } else if (st.pace >= st.zoneMin) {
        SFX.stepR();
        spawnParticles(86, 82, ["#7be088", "#ffe07d"], 4, { ang: Math.PI, spread: 0.5, spd: 36, lift: 8, g: 40 });
      } else {
        SFX.stepL();
        spawnParticles(86, 82, ["#9eb3cc", "#dce6f5"], 3, { ang: Math.PI, spread: 0.4, spd: 24, lift: 6, g: 40 });
      }
    };

    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); doStep(); });
    controls.appendChild(btn);

    return {
      st,
      onPrimary: doStep,
      update(dt) {
        if (st.overheatWarn > 0) st.overheatWarn = Math.max(0, st.overheatWarn - dt);
        if (!active.done) {
          // Плавное замедление темпа, если не нажимаешь (комфортный ритм ~1.5-3 клика/сек!)
          st.pace = Math.max(0, st.pace - dt * 0.28);

          const inGreen = st.pace >= st.zoneMin && st.pace <= st.zoneMax;
          const tooFast = st.pace > st.zoneMax;
          const inGold = st.pace >= 0.48 && st.pace <= 0.60;

          if (inGreen) {
            const rate = inGold ? 22 : 17;
            st.dist = Math.min(st.goal, st.dist + rate * dt);
            $("gym-game-feedback").textContent = inGold ? "ИДЕАЛЬНЫЙ ТЕМП! ★🔥" : "Отличный темп! Держи так! ✅";
          } else if (tooFast) {
            $("gym-game-feedback").textContent = "Слишком быстро! Сбавь клики! 🔴";
          } else {
            $("gym-game-feedback").textContent = "Слишком медленно — тапай чаще! 🔵";
          }

          const kmh = (st.pace * 18).toFixed(1);
          $("gym-game-stat").textContent = `Дистанция: ${Math.floor(st.dist)} / ${st.goal} м • ${kmh} км/ч`;
          setProgress((st.dist / st.goal) * 100);

          if (st.dist >= st.goal) {
            finishGame("100 метров в идеальном темпе на дорожке «Астрона»! 🏃🔥");
          }
        }

        const speedPx = st.pace * 22;
        st.scroll += speedPx * dt * 15;
        st.frameTimer += dt * (2 + st.pace * 10);
        if (st.frameTimer > 1 && st.pace > 0.08) {
          st.frameTimer = 0;
          st.frame = st.frame === 1 ? 2 : 1;
        } else if (st.pace <= 0.08) {
          st.frame = 0;
        }
      },
      draw(ctx, w, h, t) {
        // Панорамное окно на ЗИМНЮЮ ул. Йывана Кырли с параллаксом и падающим снегом!
        px(ctx, 0, 0, w, 58, "#1d2c4f");
        px(ctx, 0, 0, w, 24, "#111b36");
        // Звёздочки и снежок за окном
        for (let i = 0; i < 12; i++) {
          const sx = ((i * 37 - st.scroll * 0.25) % w + w) % w;
          const sy = ((i * 19 + (t || 0) * 14) % 52);
          px(ctx, sx, sy, 2, 2, "#eef6ff");
        }
        // Заснеженные дома с тёплыми жёлтыми окнами (средний параллакс)
        for (let i = 0; i < 6; i++) {
          const bx = ((i * 54 - st.scroll * 0.35) % (w + 60) + w + 60) % (w + 60) - 30;
          const bh = 22 + (i % 3) * 8;
          px(ctx, bx, 56 - bh, 34, bh, i % 2 === 0 ? "#48556e" : "#5e5052");
          px(ctx, bx - 1, 55 - bh, 36, 3, "#e8f2ff"); // снег на крышах!
          px(ctx, bx + 5, 56 - bh + 6, 6, 5, "#ffe082");
          px(ctx, bx + 19, 56 - bh + 6, 6, 5, "#ffe082");
        }
        // Заснеженные ёлочки (быстрый параллакс)
        for (let i = 0; i < 6; i++) {
          const tx = ((i * 48 - st.scroll * 0.72) % (w + 50) + w + 50) % (w + 50) - 25;
          px(ctx, tx + 5, 48, 3, 10, "#422b20");
          px(ctx, tx, 40, 13, 9, "#224d3b");
          px(ctx, tx + 2, 35, 9, 6, "#2c614b");
          px(ctx, tx + 1, 39, 11, 2, "#eef6ff"); // шапка снега!
          px(ctx, tx + 3, 34, 7, 2, "#ffffff");
        }

        // Рама окна и зал
        px(ctx, 0, 0, w, 5, "#151822");
        px(ctx, 76, 0, 4, 58, "#151822");
        px(ctx, 152, 0, 4, 58, "#151822");
        px(ctx, 0, 56, w, h - 56, "#1f2330");
        px(ctx, 0, 96, w, 19, "#141720");

        // === ПОНЯТНАЯ ГОРИЗОНТАЛЬНАЯ ШКАЛА ТЕМПА (МЕДЛЕННО / ЗЕЛЁНАЯ ЗОНА / БЫСТРО) ===
        const bx = 22;
        const by = 99;
        const bw = 186;
        const bh = 11;
        px(ctx, bx - 1, by - 1, bw + 2, bh + 2, "#0a0c12");
        // Синяя (медленно)
        const wSlow = Math.round(st.zoneMin * bw);
        const wGreen = Math.round((st.zoneMax - st.zoneMin) * bw);
        const wFast = bw - wSlow - wGreen;
        px(ctx, bx, by, wSlow, bh, "#2d5d9e");
        // Зелёная (ИДЕАЛЬНЫЙ ДИАПАЗОН!)
        px(ctx, bx + wSlow, by, wGreen, bh, "#38b34e");
        px(ctx, bx + wSlow + 2, by + 1, wGreen - 4, 3, "#7be088");
        // Золотой центр внутри зелёной зоны
        const gx1 = bx + Math.round(0.48 * bw);
        const gw = Math.round(0.12 * bw);
        px(ctx, gx1, by, gw, bh, "#ffe07d");
        // Красная (слишком быстро!)
        px(ctx, bx + wSlow + wGreen, by, wFast, bh, "#c92a2a");
        px(ctx, bx + wSlow + wGreen + 2, by + 1, wFast - 4, 3, "#ff6b6b");

        // Бегунок текущей частоты кликов!
        const nx = bx + Math.round(st.pace * (bw - 4));
        px(ctx, nx - 1, by - 3, 6, bh + 6, "#0a0c12");
        px(ctx, nx, by - 2, 4, bh + 4, "#ffffff");

        // Высокопиксельная беговая дорожка
        px(ctx, 36, 78, 158, 15, "#0d0f17");
        px(ctx, 38, 80, 154, 11, "#242938");
        px(ctx, 42, 81, 134, 7, "#353c50");
        const beltOff = Math.floor(st.scroll * 1.4) % 14;
        for (let tx = 42 + (14 - beltOff); tx < 174; tx += 14) {
          px(ctx, tx, 82, 4, 5, "rgba(255,255,255,0.24)");
        }
        // Стойка и LED-консоль
        px(ctx, 164, 44, 10, 40, "#12151e");
        px(ctx, 166, 46, 3, 36, "#3a4259");
        px(ctx, 152, 34, 36, 18, "#0d0f17");
        px(ctx, 154, 36, 32, 14, "#19202e");
        const inGreen = st.pace >= st.zoneMin && st.pace <= st.zoneMax;
        const tooFast = st.pace > st.zoneMax;
        px(ctx, 157, 39, 26, 8, tooFast ? "#e63946" : inGreen ? "#38b34e" : "#3a78c9");

        // Бегущие Миша и Даша!
        if (window.PixelSprites) {
          const hop = st.pace > 0.08 ? Math.abs(Math.sin(st.scroll * 0.16)) * 4 : 0;
          if (inGreen) {
            ctx.fillStyle = "rgba(123, 224, 136, 0.22)";
            ctx.beginPath(); ctx.ellipse(106, 68, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
          } else if (tooFast) {
            ctx.fillStyle = "rgba(255, 77, 109, 0.25)";
            ctx.beginPath(); ctx.ellipse(106, 68, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
          }
          window.PixelSprites.drawCharacter(ctx, "dasha", 72, 49 - hop, 1.35, st.frame, false, false, "right");
          window.PixelSprites.drawCharacter(ctx, "misha", 108, 48 - (4 - hop), 1.35, st.frame === 1 ? 2 : (st.frame === 2 ? 1 : 0), false, false, "right");
        }
      },
    };
  }

  /* ==================== 4. ЖИМ НОГАМИ (45° ПЛАТФОРМА С БЛИНАМИ!) ==================== */
  // Пиксельный диск (блин) построчно — без AA
  function pxDisc(R, cx, cy, r, col) {
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.round(Math.sqrt(r * r - dy * dy));
      R(cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }

  // 2-звенная IK: точка сустава между A (корень) и B (конец) с длинами l1/l2, bendSign выбирает сторону сгиба
  function solveJoint(A, B, l1, l2, bendSign) {
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const d = Math.max(1, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
    const ux = dx / Math.hypot(dx, dy);
    const uy = dy / Math.hypot(dx, dy);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const hgt = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { x: A.x + ux * a - uy * hgt * bendSign, y: A.y + uy * a + ux * hgt * bendSign };
  }

  function setupTrueMachine() {
    // id игры остаётся "true_machine" (на него ссылаются app.js и интерактив в зале)
    $("gym-game-title").textContent = "🦵 ЖИМ НОГАМИ";
    $("gym-game-sub").textContent = "Нажми «ЖМИ!» (или Пробел), когда бегунок в зелёной зоне — выжми платформу 5 раз!";
    $("gym-game-stat").textContent = "Чистых жимов: 0 / 5";
    $("gym-game-feedback").textContent = "Лови зелёную полосу!";
    setProgress(0);

    const st = { pos: 0.1, dir: 1, speed: 1.3, zoneMin: 0.36, zoneMax: 0.64, reps: 0, goal: 5, stackLift: 0, ext: 0 };

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gym-tap-btn is-green";
    btn.textContent = "🦵 ЖМИ! (ПОЙМАЙ ЗОНУ)";

    const pull = () => {
      if (!active || active.done) return;
      if (st.pos >= st.zoneMin && st.pos <= st.zoneMax) {
        st.reps += 1;
        st.stackLift = 1;
        st.speed = 1.3 + st.reps * 0.22;
        const center = (st.zoneMin + st.zoneMax) / 2;
        const perfect = Math.abs(st.pos - center) < 0.055;
        const nextCenter = 0.28 + Math.random() * 0.44;
        st.zoneMin = nextCenter - 0.13;
        st.zoneMax = nextCenter + 0.13;
        active.shake = perfect ? 4 : 2.2;
        if (perfect) active.flash = 0.28;
        perfect ? SFX.perfect() : SFX.rep();

        $("gym-game-stat").textContent = `Чистых жимов: ${st.reps} / ${st.goal}`;
        setProgress((st.reps / st.goal) * 100);
        $("gym-game-feedback").textContent = perfect ? "ИДЕАЛЬНАЯ ТЕХНИКА! ★" : "Отлично! +1 жим!";
        spawnRing(84, 34, perfect ? "#ffe07d" : "#7be088", 30);
        spawnParticles(84, 34, perfect ? ["#ffe07d", "#ffffff"] : ["#7be088", "#d8ffe0"], perfect ? 18 : 11);
        spawnFloatText(115, 22, perfect ? "ИДЕАЛЬНО! ★" : "+1 ЖИМ!", perfect ? "#ffe07d" : "#7be088");
        if (st.reps >= st.goal) {
          finishGame("Жим ногами покорён! 5 чистейших подходов подряд 🦵🔥");
        }
      } else {
        active.shake = 3.5;
        SFX.miss();
        $("gym-game-feedback").textContent = "Чуть мимо! Поймай зелёную полосу!";
        spawnFloatText(115, 42, "МИМО!", "#ff6b6b");
      }
    };

    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); pull(); });
    controls.appendChild(btn);

    // Сцена жима ногами (вид сбоку): ext 0 — колени глубоко согнуты, 1 — ноги выпрямлены (без блокировки)
    function drawLegPress(ctx, ext, t) {
      const R = (x, y, w2, h2, col) => px(ctx, x, y, w2, h2, col);
      const k = Math.max(0, Math.min(1, ext));
      const OUT = "#07080c";
      const SKIN = "#f8d6bf";
      const SKIN_SH = "#deaa8f";
      const SKIN_HI = "#fff0e3";
      const LEG = "#1b1e29";
      const LEG_SH = "#101219";
      const LEG_HI = "#4a5370";
      const TOP = "#171922";
      const DOT = "#f0ece4";

      // Траектория стопы по 45° (вправо-вверх) — вместе с ней едут каретка, платформа и блины
      const P = { x: 46, y: 72 };                        // таз на сиденье
      const A = { x: 67 + 8 * k, y: 50 - 8 * k };        // голеностоп на платформе
      const C = { x: A.x + 9, y: A.y - 9 };              // центр каретки / рогов с блинами

      // --- Рама: основание, наклонные направляющие, стойки ---
      R(10, 86, 112, 5, OUT);
      R(11, 87, 110, 3, "#2b303f");
      R(11, 87, 110, 1, "#4a5268");
      R(102, 17, 9, 71, OUT);                            // задняя стойка
      R(103, 18, 7, 69, "#262b39");
      R(104, 18, 2, 69, "#414a60");
      R(54, 68, 7, 20, OUT);                             // передняя стойка
      R(55, 69, 5, 18, "#262b39");
      const r0 = { x: 56, y: 69 };
      const r1 = { x: 108, y: 17 };
      stampPoly(R, [r0, r1], 6, 6, -3, -3, OUT);         // наклонная направляющая 45°
      stampPoly(R, [r0, r1], 4, 4, -2, -2, "#5d6780");
      stampPoly(R, [r0, r1], 2, 1, -2, -2, "#b9c3d6");   // хромовый блик сверху
      R(105, 13, 7, 6, OUT);                             // верхний стопор
      R(106, 14, 5, 4, "#f2c54b");

      // --- Каретка (салазки) на роликах ---
      const cA = { x: C.x - 6, y: C.y - 6 };
      const cB = { x: C.x + 6, y: C.y + 6 };
      stampPoly(R, [cA, cB], 8, 8, -4, -4, OUT);
      stampPoly(R, [cA, cB], 6, 6, -3, -3, "#2c3142");
      stampPoly(R, [cA, cB], 2, 2, -3, -3, "#48506a");
      R(Math.round(C.x) + 2, Math.round(C.y) + 5, 3, 3, "#9aa6bd"); // ролики на рельсе
      R(Math.round(C.x) - 5, Math.round(C.y) - 2, 3, 3, "#9aa6bd");

      // --- Блины на рогах (красные 20 кг + синий 10 кг + хромированный рог) ---
      const cx = Math.round(C.x);
      const cy = Math.round(C.y);
      pxDisc(R, cx, cy, 11, OUT);
      pxDisc(R, cx, cy, 10, "#b81f1f");
      pxDisc(R, cx - 1, cy - 1, 8, "#cf2525");
      R(cx - 7, cy - 4, 2, 7, "#ff6b6b");
      pxDisc(R, cx, cy, 7, OUT);
      pxDisc(R, cx, cy, 6, "#2b6cb0");
      R(cx - 4, cy - 3, 2, 5, "#66b2ff");
      pxDisc(R, cx, cy, 3, OUT);
      pxDisc(R, cx, cy, 2, "#cfd6e3");
      R(cx - 1, cy - 1, 1, 1, "#ffffff");

      // --- Платформа для стоп (перпендикулярно направляющей) ---
      const fC = { x: A.x + 3, y: A.y - 3 };
      const fA = { x: fC.x - 9, y: fC.y - 9 };
      const fB = { x: fC.x + 8, y: fC.y + 8 };
      stampPoly(R, [fA, fB], 5, 5, -2, -2, OUT);
      stampPoly(R, [fA, fB], 3, 3, -1, -1, "#3a4152");
      stampPoly(R, [fA, fB], 1, 1, -1, -1, "#7d879e");

      // --- Сиденье, наклонная спинка, опоры ---
      R(22, 58, 5, 30, OUT);                             // стойка спинки
      R(23, 59, 3, 28, "#262b39");
      R(44, 80, 6, 8, OUT);                              // стойка сиденья
      R(45, 81, 4, 6, "#262b39");
      R(33, 75, 27, 7, OUT);                             // сиденье
      R(34, 76, 25, 5, "#2f3545");
      R(35, 76, 22, 1, "#4d566e");
      R(57, 76, 2, 5, "#dc6024");                        // оранжевый кант «Астрона»
      const bp0 = { x: 41, y: 76 };
      const bp1 = { x: 21, y: 52 };
      stampPoly(R, [bp0, bp1], 8, 8, -4, -4, OUT);       // наклонная спинка
      stampPoly(R, [bp0, bp1], 6, 6, -3, -3, "#2f3545");
      stampPoly(R, [bp0, bp1], 2, 1, -3, -3, "#4d566e");

      // --- Страховочные рукоятки у сиденья ---
      R(35, 74, 8, 7, OUT);
      R(36, 75, 6, 5, "#f2c54b");
      R(36, 75, 6, 1, "#fff2a8");
      R(36, 79, 6, 1, "#b8902c");

      // --- ДАША ПОЛУЛЁЖА: торс по спинке, стопы на платформе ---
      const Sh = { x: 29, y: 52 };                       // плечо
      const dirX = (Sh.x - P.x) / Math.hypot(Sh.x - P.x, Sh.y - P.y);
      const dirY = (Sh.y - P.y) / Math.hypot(Sh.x - P.x, Sh.y - P.y);
      const Hc = { x: Math.round(Sh.x + dirX * 9), y: Math.round(Sh.y + dirY * 9) };

      // Длинные тёмные волосы стекают по спинке
      stampPoly(R, [Hc, { x: Hc.x - 4, y: Hc.y + 11 }], 6, 6, -4, -2, "#130f16");
      stampPoly(R, [Hc, { x: Hc.x - 4, y: Hc.y + 10 }], 4, 4, -3, -1, "#1d1622");

      // Дальняя нога (темнее, чуть смещена) — для объёма
      const L1 = 21;
      const L2 = 21;
      const Pf = { x: P.x + 2, y: P.y - 2 };
      const Af = { x: A.x + 2, y: A.y - 2 };
      const Kf = solveJoint(Pf, Af, L1, L2, -1);
      stampPoly(R, [Pf, Kf, Af], 7, 7, -3, -3, OUT);
      stampPoly(R, [Pf, Kf], 5, 5, -2, -2, LEG_SH);
      stampPoly(R, [Kf, Af], 4, 4, -2, -2, LEG_SH);
      stampPoly(R, [{ x: Af.x - 1, y: Af.y + 1 }, { x: Af.x - 4, y: Af.y - 4 }], 5, 5, -2, -2, OUT);
      stampPoly(R, [{ x: Af.x - 1, y: Af.y + 1 }, { x: Af.x - 4, y: Af.y - 4 }], 3, 3, -1, -1, "#22273a");

      // Торс: леггинсы у таза → полоска живота → чёрный топ в горошек
      stampPoly(R, [P, Sh], 11, 11, -5, -5, OUT);
      stampPoly(R, [P, lerpPt(P, Sh, 0.28)], 9, 9, -4, -4, LEG);
      stampPoly(R, [lerpPt(P, Sh, 0.28), lerpPt(P, Sh, 0.38)], 9, 9, -4, -4, SKIN);
      stampPoly(R, [lerpPt(P, Sh, 0.3), lerpPt(P, Sh, 0.36)], 3, 3, 2, -4, SKIN_HI);
      stampPoly(R, [lerpPt(P, Sh, 0.38), Sh], 9, 9, -4, -4, TOP);
      stampPoly(R, [lerpPt(P, Sh, 0.45), Sh], 2, 1, 2, -4, "#2c303e");
      [[0.5, 1, 0], [0.66, -2, 2], [0.8, 2, -1], [0.92, -1, 1]].forEach(([q, ox, oy]) => {
        const d = lerpPt(P, Sh, q);
        R(Math.round(d.x) + ox, Math.round(d.y) + oy, 2, 2, DOT);
      });

      // Голова: волосы + лицо в профиль (смотрит на платформу), зелёный глаз
      R(Hc.x - 7, Hc.y - 6, 14, 12, OUT);
      R(Hc.x - 6, Hc.y - 7, 12, 14, OUT);
      R(Hc.x - 6, Hc.y - 6, 12, 12, "#1d1622");
      R(Hc.x - 4, Hc.y - 6, 6, 2, "#2e2433");            // блик на волосах
      R(Hc.x - 1, Hc.y - 3, 7, 8, SKIN);                 // лицо в профиль
      R(Hc.x - 1, Hc.y - 3, 2, 3, "#1d1622");            // прядь у виска
      R(Hc.x + 6, Hc.y, 1, 2, SKIN);                     // носик
      R(Hc.x + 5, Hc.y + 4, 1, 1, SKIN_SH);
      R(Hc.x + 1, Hc.y - 1, 4, 1, "#120e16");            // стрелка
      R(Hc.x + 2, Hc.y, 2, 2, "#5c7d4c");                // зелёный глаз
      R(Hc.x + 2, Hc.y, 1, 1, "#ffffff");
      R(Hc.x + 3, Hc.y + 3, 2, 1, "#d66b7d");            // губки
      if (k > 0.45) R(Hc.x + 1, Hc.y + 2, 2, 1, "#ff8fa3"); // румянец от усилия

      // Ближняя рука: плечо → локоть → маленький круглый кулачок на рукоятке
      const hand = { x: 39, y: 77 };
      const El = solveJoint(Sh, hand, 15, 14, 1);
      stampPoly(R, [Sh, El, hand], 6, 6, -3, -3, OUT);
      stampPoly(R, [Sh, El], 4, 4, -2, -2, SKIN_SH);
      stampPoly(R, [El, hand], 4, 4, -2, -2, SKIN_SH);
      stampPoly(R, [Sh, El], 3, 3, -2, -2, SKIN);
      stampPoly(R, [El, hand], 3, 3, -2, -2, SKIN);
      stampPoly(R, [lerpPt(Sh, El, 0.3), lerpPt(El, hand, 0.6)], 1, 1, -2, -2, SKIN_HI);
      stampPoly(R, [Sh, lerpPt(Sh, El, 0.3)], 5, 5, -3, -3, TOP); // рукав-кэп топа
      const wb = lerpPt(El, hand, 0.78);
      R(Math.round(wb.x) - 2, Math.round(wb.y) - 2, 4, 3, "#c9c5bf"); // серая митенка на запястье
      pxBlob(R, hand.x - 1, hand.y - 1, 3, "#7a4f3e", SKIN, SKIN_SH, SKIN_HI);

      // Ближняя нога: бедро + голень (IK — колено уходит к груди внизу, почти прямая наверху)
      const K = solveJoint(P, A, L1, L2, -1);
      stampPoly(R, [P, K], 9, 9, -4, -4, OUT);
      stampPoly(R, [K, A], 7, 7, -3, -3, OUT);
      stampPoly(R, [P, K], 7, 7, -3, -3, LEG_SH);
      stampPoly(R, [K, A], 5, 5, -2, -2, LEG_SH);
      stampPoly(R, [P, K], 6, 6, -3, -3, LEG);
      stampPoly(R, [K, A], 4, 4, -2, -2, LEG);
      stampPoly(R, [lerpPt(P, K, 0.2), lerpPt(P, K, 0.85)], 2, 1, -3, -3, LEG_HI);
      stampPoly(R, [lerpPt(K, A, 0.15), lerpPt(K, A, 0.8)], 1, 1, -2, -2, LEG_HI);
      R(Math.round(K.x) - 2, Math.round(K.y) - 3, 3, 2, LEG_HI); // блик на колене

      // Кроссовок: подошва прижата к платформе, носок вдоль неё вверх
      const heel = { x: A.x + 1, y: A.y + 1 };
      const toe = { x: A.x - 4, y: A.y - 4 };
      stampPoly(R, [heel, toe], 6, 6, -3, -3, OUT);
      stampPoly(R, [heel, toe], 4, 4, -2, -2, "#b9bfcf");
      stampPoly(R, [heel, toe], 3, 3, -2, -2, "#eef0f6");
      stampPoly(R, [heel, toe], 1, 1, -2, -2, "#ffffff");
      stampPoly(R, [{ x: heel.x + 2, y: heel.y - 2 }, { x: toe.x + 2, y: toe.y - 2 }], 1, 1, 0, 0, "#ff5c8a"); // розовая подошва

    }

    return {
      st,
      onPrimary: pull,
      update(dt) {
        if (!active.done) {
          st.pos += st.dir * st.speed * dt;
          if (st.pos >= 1) { st.pos = 1; st.dir = -1; }
          if (st.pos <= 0) { st.pos = 0; st.dir = 1; }
        }
        st.stackLift = Math.max(0, st.stackLift - dt * 2.1);
        // Быстрый выжим вверх, плавное опускание платформы
        st.ext += (st.stackLift - st.ext) * Math.min(1, dt * (st.stackLift > st.ext ? 22 : 10));
      },
      draw(ctx, w, h, t) {
        // Центральный зал (тёмная стена + бежевый бетонный пол)
        px(ctx, 0, 0, w, 90, "#191c26");
        px(ctx, 0, 90, w, h - 90, "#b5afa3");
        px(ctx, 0, 90, w, 2, "#878278");
        // Светлое зеркало-панель за тренажёром — чтобы тёмный силуэт хорошо читался
        px(ctx, 6, 16, 140, 70, "#3b4759");
        px(ctx, 8, 18, 136, 66, "#4b5a70");
        px(ctx, 30, 18, 14, 66, "rgba(255,255,255,0.07)");
        px(ctx, 118, 18, 10, 66, "rgba(255,255,255,0.07)");
        drawCeilingRing(ctx, 70, 9, 32, 4, t);
        // Тень тренажёра на полу
        px(ctx, 8, 90, 118, 4, "rgba(40, 32, 28, 0.25)");

        drawLegPress(ctx, st.ext, t);

        // Миша рядом болеет за Дашу!
        if (window.PixelSprites) {
          const hop = st.stackLift > 0.4 ? Math.round(Math.abs(Math.sin(t * 14)) * 2) : 0;
          window.PixelSprites.drawCharacter(ctx, "misha", 124, 57 - hop, 1.3, st.stackLift > 0.4 ? 2 : 0, false, false, "left");
        }

        // Шкала тайминга справа (высокопиксельный аркадный датчик!)
        const gx = 152;
        const gy = 16;
        const gw = 64;
        const gh = 84;
        px(ctx, gx - 1, gy - 1, gw + 2, gh + 2, "#0a0c12");
        px(ctx, gx, gy, gw, gh, "#141824");
        px(ctx, gx + 2, gy + 2, gw - 4, 2, "#293045");

        const tx = gx + 23;
        const ty = gy + 8;
        const tw = 18;
        const th = 68;
        px(ctx, tx - 1, ty - 1, tw + 2, th + 2, "#090b10");
        px(ctx, tx, ty, tw, th, "#212738");

        // Зелёная зона + золотой центр
        const zTop = ty + Math.round(st.zoneMin * th);
        const zH = Math.round((st.zoneMax - st.zoneMin) * th);
        px(ctx, tx, zTop, tw, zH, "#38b34e");
        px(ctx, tx + 2, zTop + 1, 4, zH - 2, "#6ee684");
        px(ctx, tx, zTop + Math.floor(zH / 2) - 2, tw, 4, "#ffe07d");

        // Лазерный бегунок
        const cy = ty + Math.round(st.pos * th);
        px(ctx, tx - 8, cy - 2, tw + 16, 4, "#ffffff");
        px(ctx, tx - 6, cy - 1, tw + 12, 2, "#ff4d6d");
      },
    };
  }

  /* ==================== 5. ЗЕЛЁНАЯ ГИРЯ И BOSU (КАК НА ВАШЕМ ФОТО!) ==================== */
  function setupKettlebell() {
    $("gym-game-title").textContent = "🟢 МАХИ ЗЕЛЁНОЙ ГИРЕЙ • ВАША СТОЙКА";
    $("gym-game-sub").textContent = "Лови зелёную гирю в золотом кольце (МАХ или Пробел) — 6 раз!";
    $("gym-game-stat").textContent = "Махов: 0 / 6";
    $("gym-game-feedback").textContent = "Тапай, когда гиря в кружке!";
    setProgress(0);

    const st = { angle: -1.1, speed: 2.55, phase: 0, reps: 0, goal: 6, trail: [] };

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gym-tap-btn is-green";
    btn.textContent = "🟢 МАХ В ЦЕЛЬ!";

    const swing = () => {
      if (!active || active.done) return;
      const dist = Math.abs(st.angle);
      if (dist < 0.36) {
        st.reps += 1;
        st.speed = 2.55 + st.reps * 0.24;
        const perfect = dist < 0.14;
        active.shake = perfect ? 4 : 2.2;
        if (perfect) active.flash = 0.25;
        perfect ? SFX.perfect() : SFX.rep();

        $("gym-game-stat").textContent = `Махов: ${st.reps} / ${st.goal}`;
        setProgress((st.reps / st.goal) * 100);
        $("gym-game-feedback").textContent = perfect ? "В ЯБЛОЧКО! ★🔥" : "Супер мах! 💪";
        spawnRing(115, 76, perfect ? "#ffe07d" : "#76c92e", 30);
        spawnParticles(115, 76, ["#8ae03d", "#ffe07d", "#ffffff"], perfect ? 18 : 11);
        spawnFloatText(115, 42, perfect ? "ИДЕАЛЬНЫЙ МАХ! ★" : "+1 МАХ!", "#8ae03d");
        if (st.reps >= st.goal) {
          finishGame("6 мощных махов той самой зелёной гирей! Пора фоткаться у зеркала 📸❤️");
        }
      } else {
        active.shake = 3.2;
        SFX.miss();
        $("gym-game-feedback").textContent = "Лови ровно в золотом кружке!";
        spawnFloatText(115, 44, "МИМО!", "#ff6b6b");
      }
    };

    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); swing(); });
    controls.appendChild(btn);

    return {
      st,
      onPrimary: swing,
      update(dt) {
        if (!active.done) {
          st.phase += dt * st.speed;
          st.angle = Math.sin(st.phase) * 1.15;
          const kx = 115 + Math.sin(st.angle) * 52;
          const ky = 24 + Math.cos(st.angle) * 52;
          st.trail.push({ x: kx, y: ky, life: 0.2 });
          if (st.trail.length > 10) st.trail.shift();
        }
        for (let i = st.trail.length - 1; i >= 0; i--) {
          st.trail[i].life -= dt;
          if (st.trail[i].life <= 0) st.trail.splice(i, 1);
        }
      },
      draw(ctx, w, h, t) {
        // Фон 1-в-1 как на couple-gym-1.jpg: лофт-стена + зеркало + стойка + синяя BOSU!
        px(ctx, 0, 0, w, 86, "#181b25");
        px(ctx, 18, 12, 194, 72, "#3f4c5e");
        px(ctx, 20, 14, 190, 68, "#526378");
        px(ctx, 84, 14, 1, 68, "rgba(255,255,255,0.28)");
        px(ctx, 148, 14, 1, 68, "rgba(255,255,255,0.28)");
        px(ctx, 0, 84, w, h - 84, "#272b36");

        drawCeilingRing(ctx, 115, 9, 34, 4, t);

        // Чёрная металлическая стойка слева с ковриками и ГЛЯНЦЕВОЙ СИНЕЙ BOSU!
        px(ctx, 16, 46, 42, 42, "#101219");
        px(ctx, 18, 48, 38, 38, "#1f2330");
        px(ctx, 20, 56, 34, 6, "#464d61"); // коврик
        ctx.fillStyle = "#1961d4";
        ctx.beginPath(); ctx.arc(42, 86, 15, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#4fa3ff";
        ctx.beginPath(); ctx.arc(40, 84, 9, Math.PI, 0); ctx.fill();
        px(ctx, 34, 74, 5, 2, "#c2e3ff");

        // Миша и Даша радуются справа!
        if (window.PixelSprites) {
          const hop = st.reps > 0 ? Math.abs(Math.sin(t * 7)) * 2 : 0;
          window.PixelSprites.drawCharacter(ctx, "dasha", 168, 56 - hop, 1.25, 0, false, true);
          window.PixelSprites.drawCharacter(ctx, "misha", 190, 55 - hop, 1.25, 0, false, true);
        }

        // Дуга траектории
        const pivotX = 115;
        const pivotY = 24;
        const radius = 52;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, radius, Math.PI * 0.16, Math.PI * 0.84);
        ctx.stroke();

        // Золотое/зелёное целевое кольцо внизу дуги
        const inZone = Math.abs(st.angle) < 0.36;
        ctx.strokeStyle = inZone ? "#8ae03d" : "#ffe07d";
        ctx.lineWidth = inZone ? 3 : 2;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY + radius, 14, 0, Math.PI * 2);
        ctx.stroke();

        // Светящийся шлейф движения (afterimage trail!)
        st.trail.forEach((tr) => {
          ctx.fillStyle = `rgba(138, 224, 61, ${(tr.life * 2.2).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(tr.x, tr.y, 7, 0, Math.PI * 2); ctx.fill();
        });

        // Качающаяся высокопиксельная ЯРКО-ЗЕЛЁНАЯ ГИРЯ!
        const kx = pivotX + Math.sin(st.angle) * radius;
        const ky = pivotY + Math.cos(st.angle) * radius;
        // Пиксельная цепь подвеса (звенья 2×2 вместо тонкой AA-линии)
        {
          const links = Math.max(1, Math.round(radius / 3));
          for (let i = 0; i <= links; i++) {
            const lx = Math.round(pivotX + (kx - pivotX) * (i / links));
            const ly = Math.round(pivotY + (ky - pivotY) * (i / links));
            px(ctx, lx - 1, ly - 1, 3, 3, "#1a1e28");
            px(ctx, lx - 1, ly - 1, 2, 2, i % 2 ? "#7f8aa0" : "#c9d2e2");
          }
          px(ctx, pivotX - 3, pivotY - 3, 6, 4, "#1a1e28");
          px(ctx, pivotX - 2, pivotY - 2, 4, 2, "#5b6478");
        }

        // Ручка гири + объёмный корпус с бликом
        px(ctx, kx - 6, ky - 12, 12, 6, "#0d1208");
        px(ctx, kx - 5, ky - 11, 10, 4, "#4b8a18");
        px(ctx, kx - 3, ky - 9, 6, 3, "#526378");
        ctx.fillStyle = "#0d1208";
        ctx.beginPath(); ctx.arc(kx, ky, 10.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#62b522";
        ctx.beginPath(); ctx.arc(kx, ky, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#91eb46";
        ctx.beginPath(); ctx.arc(kx - 2, ky - 2, 5.5, 0, Math.PI * 2); ctx.fill();
        px(ctx, kx - 4, ky - 4, 3, 2, "#e8ffbd");
      },
    };
  }

  /* ==================== 6. ШКОЛА: ДОЖИТЬ ДО ЗВОНКА! (НЕ СПАЛИТЬСЯ УЧИТЕЛЮ!) ==================== */
  function setupSchoolBell() {
    $("gym-game-title").textContent = "🔔 МЕДВЕДЕВСКАЯ ГИМНАЗИЯ • ДОЖИТЬ ДО ЗВОНКА";
    $("gym-game-sub").textContent = "Кликай «СЛАТЬ ЗАПИСКУ 💌», пока учитель пишет у доски — и НЕ жми, когда он оборачивается (!)";
    $("gym-game-stat").textContent = "До звонка: 0%";
    $("gym-game-feedback").textContent = "Учитель отвернулся — жми!";
    setProgress(0);

    const st = {
      prog: 0,
      teacherState: "write", // "write" | "warn" | "look"
      stateTimer: 2.1,
      noteFly: 0,
    };

    const controls = $("gym-game-controls");
    controls.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gym-tap-btn";
    btn.textContent = "💌 ПЕРЕДАТЬ ЗАПИСКУ ДАШЕ! (КЛАЦАЙ)";

    const sendNote = () => {
      if (!active || active.done) return;
      btn.classList.add("is-hit");
      setTimeout(() => btn.classList.remove("is-hit"), 60);

      if (st.teacherState === "look") {
        // Спалились!!
        st.prog = Math.max(0, st.prog - 18);
        active.shake = 4.5;
        SFX.miss();
        $("gym-game-stat").textContent = `До звонка: ${Math.floor(st.prog)}%`;
        setProgress(st.prog);
        $("gym-game-feedback").textContent = "ОЙ! Учитель заметил! Тише! 😅";
        spawnFloatText(115, 36, "ТИХО НА КАМЧАТКЕ!!", "#ff6b6b");
      } else {
        st.prog = Math.min(100, st.prog + 8.5);
        st.noteFly = 1;
        SFX.tap();
        $("gym-game-stat").textContent = `До звонка: ${Math.floor(st.prog)}%`;
        setProgress(st.prog);
        $("gym-game-feedback").textContent = st.teacherState === "warn" ? "Осторожно, оборачивается! ⚠️" : "Записка передана! ❤️";
        spawnParticles(115, 76, ["#ff99ac", "#ffe07d", "#ffffff"], 5, { heart: true, spd: 28, lift: 22, g: 30 });
        if (st.prog >= 100) {
          finishGame("ДЗЗЗЫНЬ! 🔔 Уроки кончились — бегом на маршрутку №30 и в «Астрон»! ❤️");
        }
      }
    };

    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); sendNote(); });
    controls.appendChild(btn);

    return {
      st,
      onPrimary: sendNote,
      update(dt) {
        st.noteFly = Math.max(0, st.noteFly - dt * 3.5);
        if (!active.done) {
          st.stateTimer -= dt;
          if (st.stateTimer <= 0) {
            if (st.teacherState === "write") {
              st.teacherState = "warn";
              st.stateTimer = 0.65;
              SFX.stepL();
              $("gym-game-feedback").textContent = "⚠️ Внимание, оборачивается!";
            } else if (st.teacherState === "warn") {
              st.teacherState = "look";
              st.stateTimer = 1.25 + Math.random() * 0.6;
              $("gym-game-feedback").textContent = "👀 НЕ ШЕВЕЛИСЬ! СМОТРИТ!";
            } else {
              st.teacherState = "write";
              st.stateTimer = 1.7 + Math.random() * 1.1;
              $("gym-game-feedback").textContent = "Учитель пишет у доски — жми! 💌";
            }
          }
        }
      },
      draw(ctx, w, h, t) {
        // 1. ВЫСОКОДЕТАЛИЗИРОВАННЫЙ 16-БИТНЫЙ КАБИНЕТ МЕДВЕДЕВСКОЙ ГИМНАЗИИ!
        // Кремовая стена + деревянная стеновая панель (буазери) + плинтус
        px(ctx, 0, 0, w, 52, "#dfd6be");
        px(ctx, 0, 0, w, 4, "#c9bfa6"); // потолочный карниз
        px(ctx, 0, 52, w, 20, "#a88154"); // деревянная панель
        px(ctx, 0, 52, w, 2, "#6e4d2c");
        for (let wx = 4; wx < w; wx += 14) px(ctx, wx, 54, 1, 18, "#8c653c");
        px(ctx, 0, 71, w, 3, "#543920"); // плинтус

        // Текстурный школьный паркет со стыками досок
        px(ctx, 0, 74, w, h - 74, "#b8874b");
        for (let fy = 74; fy < h; fy += 5) {
          px(ctx, 0, fy, w, 1, "rgba(74, 46, 20, 0.25)");
          const shift = ((fy - 74) / 5) % 2 === 0 ? 0 : 12;
          for (let fx = shift; fx < w; fx += 24) {
            px(ctx, fx, fy, 1, 5, "rgba(74, 46, 20, 0.18)");
            if ((fx + fy) % 7 === 0) px(ctx, fx + 2, fy + 1, 18, 3, "rgba(255, 224, 166, 0.12)");
          }
        }

        // Зимнее окно слева со снегопадом, берёзой за стеклом и цветком на подоконнике!
        px(ctx, 6, 8, 38, 52, "#4a3e33");
        px(ctx, 8, 10, 34, 48, "#f2f5fa");
        px(ctx, 10, 12, 30, 44, "#6ea9db"); // зимнее небо за окном
        px(ctx, 10, 36, 30, 20, "#dceaf9"); // сугроб за окном
        // Заснеженная берёзка за окном
        px(ctx, 16, 26, 2, 18, "#eef2f7"); px(ctx, 16, 30, 1, 1, "#252b38"); px(ctx, 17, 36, 1, 1, "#252b38");
        px(ctx, 12, 18, 10, 10, "#9abae0"); px(ctx, 13, 16, 8, 5, "#eaf4ff");
        // Снежинки за окном
        for (let si = 0; si < 6; si++) {
          const sx = 11 + ((si * 7 + Math.floor(t * 4)) % 28);
          const sy = 13 + ((si * 11 + Math.floor(t * 9)) % 40);
          px(ctx, sx, sy, 1, 1, "#ffffff");
        }
        // Переплёт окна + подоконник + горшок с растением!
        px(ctx, 24, 10, 2, 48, "#f2f5fa");
        px(ctx, 10, 32, 30, 2, "#f2f5fa");
        px(ctx, 4, 58, 42, 4, "#e6ecf5");
        px(ctx, 4, 61, 42, 1, "#8c96a8");
        px(ctx, 28, 52, 8, 6, "#b85535"); // горшок
        px(ctx, 27, 51, 10, 2, "#cf6846");
        px(ctx, 29, 46, 6, 5, "#2b7a4b"); // листики
        px(ctx, 31, 44, 3, 3, "#49a86b");

        // Пиксельный солнечный луч из окна на паркет
        ctx.save();
        ctx.fillStyle = "rgba(255, 244, 196, 0.1)";
        for (let ly = 0; ly < 42; ly += 2) {
          px(ctx, 14 + Math.floor(ly * 0.7), 62 + ly, 34, 2, "rgba(255, 244, 196, 0.09)");
        }
        ctx.restore();

        // Портрет / стенд над доской + большая деревянная зелёная школьная доска!
        px(ctx, 52, 10, 126, 48, "#2b1b10");
        px(ctx, 54, 12, 122, 44, "#593b24");
        px(ctx, 57, 15, 116, 38, "#1e4a33");
        px(ctx, 57, 15, 116, 3, "#173b28"); // тень рамки
        // Меловые формулы, графики и «2026» на доске!
        px(ctx, 63, 21, 18, 2, "rgba(255,255,255,0.72)");
        px(ctx, 84, 21, 14, 2, "rgba(255,232,140,0.65)");
        px(ctx, 63, 27, 38, 2, "rgba(255,255,255,0.58)");
        px(ctx, 63, 33, 26, 2, "rgba(255,255,255,0.52)");
        px(ctx, 63, 39, 44, 2, "rgba(255,255,255,0.42)");
        // Ось координат справа на доске
        px(ctx, 146, 21, 1, 22, "rgba(255,255,255,0.55)");
        px(ctx, 134, 36, 28, 1, "rgba(255,255,255,0.55)");
        px(ctx, 138, 33, 4, 2, "#ffe07d"); px(ctx, 142, 30, 4, 2, "#ffe07d"); px(ctx, 149, 27, 5, 2, "#ffe07d");
        // Полочка для мела, кусочки мела и жёлтая губка
        px(ctx, 54, 54, 122, 4, "#7a5434");
        px(ctx, 64, 52, 8, 2, "#ffffff");
        px(ctx, 76, 52, 5, 2, "#ffe07d");
        px(ctx, 150, 51, 10, 3, "#d99d3b");

        // 16-битные пиксельные школьные часы + школьный звонок справа!
        const cx = 198;
        const cy = 24;
        px(ctx, cx - 9, cy - 9, 18, 18, "#1b1f29");
        px(ctx, cx - 7, cy - 7, 14, 14, "#f5f7fa");
        px(ctx, cx - 1, cy - 6, 2, 2, "#2b3040"); px(ctx, cx - 1, cy + 4, 2, 2, "#2b3040");
        px(ctx, cx - 6, cy - 1, 2, 2, "#2b3040"); px(ctx, cx + 4, cy - 1, 2, 2, "#2b3040");
        const handX = Math.round(Math.cos(t * 5) * 5);
        const handY = Math.round(Math.sin(t * 5) * 5);
        px(ctx, cx, cy, 1, 1, "#e63946");
        px(ctx, cx + Math.round(handX * 0.5), cy + Math.round(handY * 0.5), 1, 1, "#1b1f29");
        px(ctx, cx + handX, cy + handY, 2, 2, "#e63946");

        // Школьный звонок под часами (трясётся, когда близко к 100%!)
        const bellShake = st.prog > 80 || active.done ? Math.round(Math.sin(t * 40) * 2) : 0;
        px(ctx, 193 + bellShake, 42, 10, 10, "#1b1f29");
        px(ctx, 194 + bellShake, 43, 8, 8, "#d4a026");
        px(ctx, 195 + bellShake, 44, 4, 4, "#ffe88a");
        px(ctx, 197 + bellShake, 51, 2, 3, "#1b1f29");

        // 2. ДЕТАЛИЗИРОВАННЫЙ 16-БИТНЫЙ УЧИТЕЛЬ У ДОСКИ (3 состояния: пишет / оборачивается / смотрит!)
        const tx = 114;
        const ty = 32;
        const tBob = st.teacherState === "write" ? Math.round(Math.sin(t * 10) * 1) : 0;
        // Тень учителя
        px(ctx, tx - 2, ty + 35, 22, 4, "rgba(20, 14, 10, 0.3)");
        // Брюки и туфли
        px(ctx, tx + 3, ty + 27, 5, 9, "#1c2230");
        px(ctx, tx + 10, ty + 27, 5, 9, "#1c2230");
        // Пиджак + белая рубашка + бордовый галстук
        px(ctx, tx, ty + 14 + tBob, 18, 15, "#151924");
        px(ctx, tx + 1, ty + 15 + tBob, 16, 13, "#3b4863");
        px(ctx, tx + 2, ty + 16 + tBob, 5, 4, "#4c5c7d");
        if (st.teacherState !== "write") {
          px(ctx, tx + 7, ty + 15 + tBob, 4, 8, "#f0f4fa"); // рубашка
          px(ctx, tx + 8, ty + 16 + tBob, 2, 7, "#b52b38"); // галстук
        }
        // Голова учителя
        px(ctx, tx + 2, ty + 1 + tBob, 14, 14, "#151924");
        px(ctx, tx + 3, ty + 2 + tBob, 12, 12, st.teacherState === "write" ? "#63534a" : "#f2cbb0");
        px(ctx, tx + 2, ty + tBob, 14, 5, "#6b5a52");
        px(ctx, tx + 4, ty + 1 + tBob, 8, 2, "#87746a"); // седина/блик

        if (st.teacherState === "look") {
          // Строгие очки + хмурые брови + указка!
          px(ctx, tx + 4, ty + 5 + tBob, 4, 1, "#3a2e28");
          px(ctx, tx + 10, ty + 5 + tBob, 4, 1, "#3a2e28");
          px(ctx, tx + 4, ty + 6 + tBob, 4, 3, "#14161e"); px(ctx, tx + 5, ty + 7 + tBob, 2, 1, "#b8dcff");
          px(ctx, tx + 10, ty + 6 + tBob, 4, 3, "#14161e"); px(ctx, tx + 11, ty + 7 + tBob, 2, 1, "#b8dcff");
          px(ctx, tx + 8, ty + 7 + tBob, 2, 1, "#14161e");
          px(ctx, tx + 7, ty + 11 + tBob, 4, 1, "#a8323e");
          // Указка в руке
          px(ctx, tx - 8, ty + 19, 9, 2, "#d99b52");
          // Яркий пиксельный восклицательный знак «!»
          px(ctx, tx + 19, ty - 7, 12, 16, "#14161e");
          px(ctx, tx + 20, ty - 6, 10, 14, "#e63946");
          px(ctx, tx + 24, ty - 4, 2, 6, "#ffffff");
          px(ctx, tx + 24, ty + 4, 2, 2, "#ffffff");
        } else if (st.teacherState === "warn") {
          // Боковой прищур + жёлтое предупреждение «!»
          px(ctx, tx + 5, ty + 7 + tBob, 3, 2, "#14161e");
          px(ctx, tx + 11, ty + 7 + tBob, 3, 2, "#14161e");
          px(ctx, tx + 19, ty - 7, 12, 16, "#14161e");
          px(ctx, tx + 20, ty - 6, 10, 14, "#f2c54b");
          px(ctx, tx + 24, ty - 4, 2, 6, "#14161e");
          px(ctx, tx + 24, ty + 4, 2, 2, "#14161e");
        } else {
          // Пишет мелом по доске — анимированная рука + белая меловая пыль!
          const chalkY = ty + 13 + Math.round(Math.sin(t * 16) * 2);
          px(ctx, tx - 4, chalkY, 5, 3, "#3b4863");
          px(ctx, tx - 6, chalkY, 3, 3, "#f2cbb0");
          px(ctx, tx - 8, chalkY, 2, 1, "#ffffff"); // мел
          if (Math.floor(t * 10) % 2 === 0) px(ctx, tx - 9, chalkY + 2, 1, 1, "rgba(255,255,255,0.7)");
        }

        // 3. ПЕРЕДНИЙ РЯД ПАРТ (глубина класса!)
        px(ctx, 12, 74, 46, 10, "#3b2618"); px(ctx, 14, 75, 42, 6, "#b5844c");
        px(ctx, 174, 74, 46, 10, "#3b2618"); px(ctx, 176, 75, 42, 6, "#b5844c");

        // 4. ПОСЛЕДНЯЯ ПАРТА «КАМЧАТКА» — СТРОЙНАЯ ДАША И МИША ВМЕСТЕ!
        if (window.PixelSprites) {
          window.PixelSprites.drawCharacter(ctx, "dasha", 74, 57, 1.5, 0, false, false, "down");
          window.PixelSprites.drawCharacter(ctx, "misha", 122, 55, 1.5, 0, false, false, "down");
        }

        // Детализированная деревянная парта с фактурой, тетрадками, пеналом и сердечком «Д+М»!
        px(ctx, 60, 84, 110, 26, "rgba(20, 12, 8, 0.35)"); // тень парты
        px(ctx, 62, 82, 106, 18, "#2b1c12");
        px(ctx, 64, 84, 102, 14, "#c9985e");
        px(ctx, 64, 84, 102, 3, "#e3ba82"); // блик края парты
        px(ctx, 64, 96, 102, 2, "#9c6f3d");
        // Ножки парты
        px(ctx, 68, 100, 5, 13, "#252a36");
        px(ctx, 157, 100, 5, 13, "#252a36");
        // Голубая тетрадка Даши + розовая тетрадка Миши + ручка
        px(ctx, 74, 86, 18, 9, "#1c2433"); px(ctx, 75, 87, 16, 7, "#59b8f5"); px(ctx, 78, 89, 10, 1, "#ffffff");
        px(ctx, 138, 86, 18, 9, "#1c2433"); px(ctx, 139, 87, 16, 7, "#ff8fa3"); px(ctx, 142, 89, 10, 1, "#ffffff");
        px(ctx, 96, 90, 8, 2, "#2457b8"); // ручка
        // Выцарапанное пиксельное сердечко по центру парты!
        if (window.PixelSprites) {
          window.PixelSprites.drawPixelHeart(ctx, 111, 87, 1, "#ff4d6d", "#ffd0d9");
        }

        // Летящая сложенная бумажная записочка-сердечко между Мишей и Дашей со шлейфом!
        if (st.noteFly > 0.05) {
          const nx = Math.round(126 - (1 - st.noteFly) * 42);
          const ny = Math.round(74 - Math.sin(st.noteFly * Math.PI) * 18);
          px(ctx, nx + 5, ny + 4, 4, 2, "rgba(255, 224, 125, 0.5)");
          px(ctx, nx - 1, ny - 1, 12, 9, "#1c1f29");
          px(ctx, nx, ny, 10, 7, "#fff9eb");
          px(ctx, nx + 2, ny + 1, 6, 1, "#d9cfc0");
          px(ctx, nx + 3, ny + 2, 4, 3, "#ff4d6d");
        }
      },
    };
  }

  /* =========================================================================
     7. ШКОЛЬНЫЙ БОСС: «КОРОЛЁВА 👑» — НАСТОЯЩАЯ ИМПРОВИЗИРОВАННАЯ БИТВА!
     ========================================================================= */
  function setupKorolevaBoss() {
    $("gym-game-title").textContent = "👑 БОСС: КОРОЛЁВА — БИТВА В КАБИНЕТЕ!";
    $("gym-game-sub").textContent = "Уклоняйся (◀ ▶ / A D), делай РЫВОК (W / Shift) и бей в ответ (Пробел)!";
    $("gym-game-stat").textContent = "♥♥♥♥♥ • УЛЬТА 0%";
    $("gym-game-feedback").textContent = "Королёва: «А голову ты дома не забыл?!»";
    setProgress(100); // верхняя полоска — это HP босса!

    const BOSS_MAX_HP = 120;
    const st = {
      bossHp: BOSS_MAX_HP,
      bossDisplayHp: BOSS_MAX_HP,
      bossX: 115,
      bossTargetX: 115,
      bossState: "idle", // idle | windup | attack | vulnerable | hurt | defeated
      bossTimer: 1.0,
      phase2: false,
      hurtFlash: 0,
      lastAttack: "",
      pendingAttack: null,
      quote: "К ДОСКЕ, ЖИВО!",
      quoteTimer: 2.6,

      px: 115,
      py: 96,
      pDir: 0, // -1 left, 1 right
      hp: 5,
      maxHp: 5,
      invuln: 0,
      dashTimer: 0,
      dashCd: 0,
      dashDir: 1,
      shootCd: 0,
      ult: 0, // 0..100
      ultFlash: 0,
      comboCount: 0,
      lost: false,

      enemyBullets: [], // { x, y, vx, vy, kind: "two"|"paper"|"chalk", r, rot, bounces }
      lasers: [],       // { x, w, timer, active, hitDone }
      shockwaves: [],   // { x, y, r, maxR, hitDone }
      playerShots: [],  // { x, y, vx, vy, dmg, isUlt }
      pickups: [],      // { x, y, kind: "cheat"|"coffee", life }
      pickupTimer: 4.2,
      trails: [],
      holdLeft: false,
      holdRight: false,
    };

    const QUOTES_P1 = [
      "А ГОЛОВУ ТЫ ДОМА НЕ ЗАБЫЛ?!",
      "УБРАЛИ ТЕЛЕФОНЫ!",
      "ДВОЙКА В ЖУРНАЛ!",
      "К ДОСКЕ, ЖИВО!",
      "ЗВОНОК ДЛЯ УЧИТЕЛЯ!",
      "РОДИТЕЛЕЙ В ШКОЛУ!",
    ];
    const QUOTES_P2 = [
      "ВНЕЗАПНАЯ КОНТРОЛЬНАЯ!!",
      "ДОСТАЁМ ДВОЙНЫЕ ЛИСТОЧКИ!",
      "НИКАКИХ ШПАРГАЛОК!!",
      "НЕ СДАДИТЕ — ОСТАНЕТЕСЬ!",
      "Я КОРОЛЁВА ЭТОЙ ШКОЛЫ!!",
    ];
    const QUOTES_HURT = [
      "АЙ! ЭТО ЧТО, САМОЛЁТИК?!",
      "НЕ СМЕЙ СПИСЫВАТЬ!",
      "ПОЛОЖИ ШПАРГАЛКУ!",
      "ОЙ, МОИ ОЧКИ!",
    ];

    function sayBoss(text, dur) {
      st.quote = text;
      st.quoteTimer = dur || 2.1;
      $("gym-game-feedback").textContent = `Королёва: «${text}»`;
    }

    function pick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }

    const controls = $("gym-game-controls");
    controls.innerHTML = "";

    const btnLeft = document.createElement("button");
    btnLeft.type = "button";
    btnLeft.className = "gym-tap-btn is-boss-dir";
    btnLeft.textContent = "◀";

    const btnRight = document.createElement("button");
    btnRight.type = "button";
    btnRight.className = "gym-tap-btn is-boss-dir";
    btnRight.textContent = "▶";

    const btnDash = document.createElement("button");
    btnDash.type = "button";
    btnDash.className = "gym-tap-btn is-boss-dash";
    btnDash.textContent = "💨 РЫВОК";

    const btnAttack = document.createElement("button");
    btnAttack.type = "button";
    btnAttack.className = "gym-tap-btn is-boss-ult";
    btnAttack.textContent = "✈️ БРОСОК";

    function bindHold(el, prop) {
      const down = (e) => { e.preventDefault(); st[prop] = true; el.classList.add("is-hit"); };
      const up = () => { st[prop] = false; el.classList.remove("is-hit"); };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      el.addEventListener("pointercancel", up);
    }
    bindHold(btnLeft, "holdLeft");
    bindHold(btnRight, "holdRight");

    function doDash() {
      if (active.done || st.lost || st.dashCd > 0) return;
      st.dashTimer = 0.22;
      st.dashCd = 0.65;
      st.invuln = Math.max(st.invuln, 0.26);
      const dir = st.holdLeft ? -1 : st.holdRight ? 1 : (st.px > 115 ? -1 : 1);
      st.dashDir = dir;
      SFX.stepL();
      spawnRing(st.px, st.py, "#72efdd", 14);
      spawnParticles(st.px, st.py, ["#72efdd", "#ffffff"], 6, { spd: 32, lift: 10, g: 20 });
      btnDash.classList.add("is-hit");
      setTimeout(() => btnDash.classList.remove("is-hit"), 110);
    }

    function doAttack() {
      if (active.done || st.lost) return;
      if (st.ult >= 100) {
        // МОЩНЕЙШАЯ УЛЬТА: КОМБО ДАША + МИША (чистит вражеские пули + залп сердец!)
        st.ult = 0;
        st.ultFlash = 0.5;
        st.enemyBullets = [];
        st.lasers = [];
        active.shake = 5;
        active.flash = 0.7;
        SFX.win();
        spawnFloatText(115, 58, "КОМБО Д+М! ❤️🔥", "#ffe066");
        for (let i = -2; i <= 2; i++) {
          st.playerShots.push({
            x: st.px + i * 7,
            y: st.py - 10,
            vx: (st.bossX - st.px) * 0.35 + i * 24,
            vy: -155,
            dmg: 6,
            isUlt: true,
          });
        }
        spawnParticles(st.px, st.py - 8, ["#ff4d6d", "#ffe066", "#72efdd"], 18, { heart: true, spd: 58, lift: 42, g: 45 });
        updateHud();
        return;
      }
      if (st.shootCd > 0) return;
      st.shootCd = 0.28;
      // Автонаведение чуть в сторону Королёвой, чтобы удобно попадать и с телефона!
      const aimX = Math.max(-42, Math.min(42, (st.bossX - st.px) * 0.55));
      st.playerShots.push({
        x: st.px,
        y: st.py - 12,
        vx: aimX,
        vy: -145,
        dmg: st.bossState === "vulnerable" ? 9 : 5,
        isUlt: false,
      });
      SFX.tap();
      btnAttack.classList.add("is-hit");
      setTimeout(() => btnAttack.classList.remove("is-hit"), 80);
    }

    btnDash.addEventListener("pointerdown", (e) => { e.preventDefault(); doDash(); });
    btnAttack.addEventListener("pointerdown", (e) => { e.preventDefault(); doAttack(); });
    controls.appendChild(btnLeft);
    controls.appendChild(btnRight);
    controls.appendChild(btnDash);
    controls.appendChild(btnAttack);

    function updateHud() {
      const hearts = "♥".repeat(Math.max(0, st.hp)) + "♡".repeat(Math.max(0, st.maxHp - st.hp));
      const pct = Math.max(0, Math.ceil((st.bossHp / BOSS_MAX_HP) * 100));
      $("gym-game-stat").textContent = `${hearts} • БОСС ${pct}% • УЛЬТА ${Math.floor(st.ult)}%`;
      setProgress(pct);
      if (st.ult >= 100) {
        btnAttack.textContent = "🔥 КОМБО Д+М!";
        btnAttack.classList.add("is-charged");
      } else {
        btnAttack.textContent = "✈️ БРОСОК";
        btnAttack.classList.remove("is-charged");
      }
    }

    function damagePlayer() {
      if (st.invuln > 0 || active.done || st.lost) return;
      st.hp -= 1;
      st.invuln = 1.05;
      st.comboCount = 0;
      active.shake = 5.5;
      active.flash = 0.45;
      SFX.miss();
      spawnFloatText(st.px, st.py - 16, "-1 ♥ ДВОЙКА!", "#ff4d6d");
      spawnParticles(st.px, st.py, ["#ff4d6d", "#ffe066"], 12, { spd: 48, lift: 25, g: 80 });
      sayBoss(st.hp <= 1 ? "ЕЩЁ ОДНА ОШИБКА — И ПЕРЕСДАЧА!" : pick(st.phase2 ? QUOTES_P2 : QUOTES_P1), 1.9);
      updateHud();

      if (st.hp <= 0) {
        st.lost = true;
        st.enemyBullets = [];
        st.lasers = [];
        sayBoss("ПЕРЕСДАЧА ЗАВТРА! ХА-ХА!", 5);
        controls.innerHTML = "";
        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "gym-tap-btn is-accent";
        retryBtn.textContent = "🔄 РЕВАНШ! ПОБЕДИТЬ КОРОЛЁВУ";
        retryBtn.addEventListener("click", () => {
          open("koroleva_boss", active.onComplete);
        });
        controls.appendChild(retryBtn);
      }
    }

    function damageBoss(dmg, isUlt) {
      if (active.done || st.lost) return;
      const crit = st.bossState === "vulnerable" || isUlt;
      st.bossHp = Math.max(0, st.bossHp - dmg);
      st.hurtFlash = 0.16;
      st.ult = Math.min(100, st.ult + (isUlt ? 0 : 9));
      st.comboCount += 1;
      active.shake = Math.max(active.shake, crit ? 3.5 : 1.8);
      if (crit) SFX.perfect(); else SFX.rep();
      spawnFloatText(
        st.bossX + (Math.random() - 0.5) * 18,
        24,
        crit ? `КРИТ -${dmg}!` : `-${dmg}`,
        crit ? "#ffe066" : "#ff99ac"
      );
      spawnParticles(st.bossX, 34, ["#ffe066", "#ff4d6d", "#ffffff"], crit ? 10 : 5, { spd: 44, lift: 20, g: 70 });

      if (st.bossHp > 0 && st.bossHp <= BOSS_MAX_HP * 0.5 && !st.phase2) {
        st.phase2 = true;
        st.bossState = "windup";
        st.bossTimer = 0.7;
        st.pendingAttack = "bell_shockwave";
        active.shake = 6.5;
        active.flash = 0.65;
        SFX.miss();
        spawnRing(st.bossX, 34, "#ff2a4b", 48);
        spawnFloatText(115, 48, "ФАЗА 2: РАССВИРЕПЕЛА! 👑", "#ff4d6d");
        sayBoss("ДОСТАЁМ ДВОЙНЫЕ ЛИСТОЧКИ!!", 2.8);
      } else if (st.comboCount % 4 === 0 && st.bossHp > 0) {
        sayBoss(pick(QUOTES_HURT), 1.6);
      }

      updateHud();

      if (st.bossHp <= 0) {
        st.bossState = "defeated";
        st.enemyBullets = [];
        st.lasers = [];
        st.shockwaves = [];
        st.playerShots = [];
        st.pickups = [];
        active.shake = 7;
        active.flash = 0.9;
        sayBoss("ЛАДНО... СТАВЛЮ 5 АВТОМАТОМ! 😤", 6);
        for (let i = 0; i < 6; i++) {
          spawnFloatText(36 + i * 30, 30 + (i % 2) * 18, "5+!", "#7be088");
        }
        finishGame("ПОБЕДА! 🏆 Вы победили босса КОРОЛЁВУ! Пятёрка автоматом — сваливаем в «Астрон»! ❤️");
      }
    }

    // ДИНАМИЧЕСКИЙ ИИ БОССА (импровизирует, выбирает случайные атаки и реагирует на позицию игрока!)
    function chooseNextAttack() {
      const pool = st.phase2
        ? ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave", "bouncing_chalk"]
        : ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave"];
      // Не повторяем одну и ту же атаку два раза подряд
      const candidates = pool.filter((a) => a !== st.lastAttack);
      const chosen = pick(candidates);
      st.lastAttack = chosen;
      st.pendingAttack = chosen;
      st.bossState = "windup";
      st.bossTimer = st.phase2 ? 0.48 : 0.65;
      st.bossTargetX = Math.max(38, Math.min(192, st.px + (Math.random() - 0.5) * 95));

      if (chosen === "aimed_twos") sayBoss("ЛОВИ ДВОЙКИ В ДНЕВНИК!", 1.8);
      else if (chosen === "pointer_laser") sayBoss("К ДОСКЕ, ЖИВО!", 1.8);
      else if (chosen === "pop_quiz_rain") sayBoss("ВНЕЗАПНАЯ КОНТРОЛЬНАЯ!", 1.9);
      else if (chosen === "bell_shockwave") sayBoss("ЗВОНОК ДЛЯ УЧИТЕЛЯ!", 1.9);
      else if (chosen === "bouncing_chalk") sayBoss("МЕЛОМ ПО ПАРТАМ!", 1.8);
      SFX.stepR();
    }

    function executeAttack(kind) {
      st.bossState = "attack";
      if (kind === "aimed_twos") {
        // Веер красных двоек прямо в текущую точку игрока!
        const count = st.phase2 ? 5 : 3;
        const baseAng = Math.atan2(st.py - 36, st.px - st.bossX);
        const spread = st.phase2 ? 0.24 : 0.28;
        const spd = st.phase2 ? 84 : 68;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * spread;
          st.enemyBullets.push({
            x: st.bossX,
            y: 38,
            vx: Math.cos(baseAng + off) * spd,
            vy: Math.sin(baseAng + off) * spd,
            kind: "two",
            r: 5,
            rot: 0,
            bounces: 0,
          });
        }
        st.bossTimer = st.phase2 ? 0.85 : 1.15;
      } else if (kind === "pointer_laser") {
        // Предупреждение в колонке игрока -> удар гигантской указкой!
        st.lasers.push({ x: st.px, w: 22, timer: 0.56, active: false, hitDone: false });
        if (st.phase2) {
          const x2 = Math.max(24, Math.min(206, st.px + (st.px > 115 ? -52 : 52)));
          st.lasers.push({ x: x2, w: 20, timer: 0.88, active: false, hitDone: false });
        }
        st.bossTimer = st.phase2 ? 1.1 : 1.25;
      } else if (kind === "pop_quiz_rain") {
        // Случайный дождь из контрольных листков сверху!
        const count = st.phase2 ? 8 : 5;
        for (let i = 0; i < count; i++) {
          st.enemyBullets.push({
            x: 16 + Math.random() * 198,
            y: -8 - i * 14,
            vx: (Math.random() - 0.5) * 18,
            vy: 52 + Math.random() * 26 + (st.phase2 ? 12 : 0),
            kind: "paper",
            r: 5,
            rot: Math.random() * 6,
            bounces: 0,
          });
        }
        st.bossTimer = st.phase2 ? 1.15 : 1.45;
      } else if (kind === "bell_shockwave") {
        // Ударная звуковая волна школьного звонка — нужно перепрыгнуть/проскочить РЫВКОМ!
        st.shockwaves.push({ x: st.bossX, y: 42, r: 8, maxR: 175, hitDone: false });
        active.shake = 4;
        SFX.miss();
        st.bossTimer = st.phase2 ? 1.05 : 1.3;
      } else if (kind === "bouncing_chalk") {
        // Рикошетящие мелки по всему кабинету!
        for (let i = 0; i < 4; i++) {
          const vx = (i % 2 === 0 ? 1 : -1) * (62 + Math.random() * 28);
          st.enemyBullets.push({
            x: st.bossX + (i - 1.5) * 8,
            y: 36,
            vx,
            vy: 54 + Math.random() * 24,
            kind: "chalk",
            r: 4,
            rot: 0,
            bounces: 2,
          });
        }
        st.bossTimer = 1.15;
      }
      // Бонус ульты за выживание в каждой волне!
      st.ult = Math.min(100, st.ult + 10);
      updateHud();
    }

    function drawPixelTwo(ctx, cx, cy) {
      // Пиксельная красная двойка «2»!
      const x = Math.round(cx - 3);
      const y = Math.round(cy - 4);
      px(ctx, x - 1, y - 1, 8, 9, "#140c10");
      px(ctx, x, y, 6, 2, "#ff2e4c");
      px(ctx, x + 4, y + 2, 2, 2, "#ff2e4c");
      px(ctx, x, y + 3, 6, 2, "#ff5c74");
      px(ctx, x, y + 5, 2, 2, "#ff2e4c");
      px(ctx, x, y + 6, 6, 2, "#ff2e4c");
      px(ctx, x + 1, y, 2, 1, "#ffd0d9");
    }

    updateHud();

    return {
      st,
      onPrimary: doAttack,
      onDash: doDash,
      setKey(dir, down) {
        if (dir === "left") st.holdLeft = down;
        if (dir === "right") st.holdRight = down;
      },
      update(dt) {
        st.bossDisplayHp += (st.bossHp - st.bossDisplayHp) * Math.min(1, dt * 8);
        st.hurtFlash = Math.max(0, st.hurtFlash - dt);
        st.invuln = Math.max(0, st.invuln - dt);
        st.dashCd = Math.max(0, st.dashCd - dt);
        st.shootCd = Math.max(0, st.shootCd - dt);
        st.ultFlash = Math.max(0, st.ultFlash - dt);
        if (st.quoteTimer > 0) st.quoteTimer -= dt;

        if (active.done || st.lost) return;

        // Движение игрока (Даша + Миша вместе уворачиваются!)
        if (st.dashTimer > 0) {
          st.dashTimer -= dt;
          st.px += st.dashDir * 225 * dt;
          st.trails.push({ x: st.px, y: st.py, life: 0.18 });
        } else {
          const mv = (st.holdRight ? 1 : 0) - (st.holdLeft ? 1 : 0);
          st.pDir = mv;
          st.px += mv * 124 * dt;
        }
        st.px = Math.max(16, Math.min(214, st.px));

        for (let i = st.trails.length - 1; i >= 0; i--) {
          st.trails[i].life -= dt;
          if (st.trails[i].life <= 0) st.trails.splice(i, 1);
        }

        // Движение и ИИ Королёвой
        st.bossX += (st.bossTargetX - st.bossX) * Math.min(1, dt * (st.phase2 ? 4.2 : 2.6));
        st.bossTimer -= dt;
        if (st.bossTimer <= 0) {
          if (st.bossState === "idle" || st.bossState === "vulnerable") {
            chooseNextAttack();
          } else if (st.bossState === "windup") {
            executeAttack(st.pendingAttack || "aimed_twos");
          } else if (st.bossState === "attack") {
            // 28% шанс импровизированного «уязвимого окна» (ищет очки / листает журнал -> x2 урон!)
            if (Math.random() < 0.28) {
              st.bossState = "vulnerable";
              st.bossTimer = 1.55;
              sayBoss("ГДЕ МОЙ КРАСНЫЙ МАРКЕР?!", 1.5);
              spawnFloatText(st.bossX, 18, "УЯЗВИМА! x2!", "#7be088");
            } else {
              st.bossState = "idle";
              st.bossTimer = st.phase2 ? 0.35 + Math.random() * 0.35 : 0.55 + Math.random() * 0.45;
              st.bossTargetX = 34 + Math.random() * 162;
            }
          }
        }

        // Случайные бонусы на полу кабинета (шпаргалка / кофе)
        st.pickupTimer -= dt;
        if (st.pickupTimer <= 0 && st.pickups.length < 1) {
          st.pickupTimer = 5.2 + Math.random() * 3.2;
          const kind = st.hp < st.maxHp && Math.random() < 0.55 ? "coffee" : "cheat";
          st.pickups.push({ x: 24 + Math.random() * 182, y: 98, kind, life: 6.5 });
        }
        for (let i = st.pickups.length - 1; i >= 0; i--) {
          const pk = st.pickups[i];
          pk.life -= dt;
          if (Math.abs(pk.x - st.px) < 15) {
            if (pk.kind === "coffee") {
              st.hp = Math.min(st.maxHp, st.hp + 1);
              spawnFloatText(pk.x, pk.y - 12, "+1 ♥ КОФЕ!", "#7be088");
            } else {
              st.ult = Math.min(100, st.ult + 45);
              spawnFloatText(pk.x, pk.y - 12, "ШПАРГАЛКА +45%!", "#ffe066");
            }
            SFX.perfect();
            spawnParticles(pk.x, pk.y, ["#ffe066", "#7be088", "#ffffff"], 8, { spd: 34, lift: 22, g: 50 });
            st.pickups.splice(i, 1);
            updateHud();
            continue;
          }
          if (pk.life <= 0) st.pickups.splice(i, 1);
        }

        // Выстрелы игрока (бумажные самолётики / сердечки ульты)
        for (let i = st.playerShots.length - 1; i >= 0; i--) {
          const s = st.playerShots[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (Math.abs(s.x - st.bossX) < 18 && s.y < 46 && s.y > 12) {
            damageBoss(s.dmg, s.isUlt);
            st.playerShots.splice(i, 1);
            continue;
          }
          if (s.y < -8 || s.x < -8 || s.x > PW + 8) st.playerShots.splice(i, 1);
        }

        // Вражеские снаряды (двойки, контрольные листки, рикошетящий мел)
        for (let i = st.enemyBullets.length - 1; i >= 0; i--) {
          const b = st.enemyBullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rot += dt * 7;
          if (b.bounces > 0 && (b.x < 8 || b.x > PW - 8)) {
            b.vx = -b.vx;
            b.bounces -= 1;
            b.x = Math.max(8, Math.min(PW - 8, b.x));
          }
          if (Math.hypot(b.x - st.px, b.y - st.py) < b.r + 7) {
            damagePlayer();
            st.enemyBullets.splice(i, 1);
            continue;
          }
          if (b.y > PH + 12 || b.x < -16 || b.x > PW + 16) st.enemyBullets.splice(i, 1);
        }

        // Удар гигантской указкой («К ДОСКЕ!»)
        for (let i = st.lasers.length - 1; i >= 0; i--) {
          const ls = st.lasers[i];
          ls.timer -= dt;
          if (!ls.active && ls.timer <= 0) {
            ls.active = true;
            ls.timer = 0.28;
            active.shake = 3.5;
            SFX.stepL();
          } else if (ls.active) {
            if (!ls.hitDone && Math.abs(st.px - ls.x) < ls.w * 0.5 + 5) {
              ls.hitDone = true;
              damagePlayer();
            }
            if (ls.timer <= 0) st.lasers.splice(i, 1);
          }
        }

        // Ударная волна школьного звонка!
        for (let i = st.shockwaves.length - 1; i >= 0; i--) {
          const sw = st.shockwaves[i];
          sw.r += (st.phase2 ? 128 : 104) * dt;
          const dist = Math.hypot(st.px - sw.x, st.py - sw.y);
          if (!sw.hitDone && Math.abs(dist - sw.r) < 6 && st.dashTimer <= 0) {
            sw.hitDone = true;
            damagePlayer();
          }
          if (sw.r > sw.maxR) st.shockwaves.splice(i, 1);
        }
      },
      draw(ctx, w, h, t) {
        // 1. Драматичный пиксельный кабинет Медведевской гимназии!
        px(ctx, 0, 0, w, 66, st.phase2 ? "#2b1622" : "#222938");
        px(ctx, 0, 66, w, h - 66, st.phase2 ? "#3d262b" : "#5c4836"); // паркет арены
        // Доски паркета арены
        for (let fy = 70; fy < h; fy += 8) {
          px(ctx, 0, fy, w, 1, "rgba(12, 10, 14, 0.25)");
        }
        // Зимние окна сбоку
        px(ctx, 6, 14, 24, 38, "#181d29");
        px(ctx, 8, 16, 20, 34, st.phase2 ? "#5e2d3b" : "#3a5a85");
        px(ctx, 17, 16, 2, 34, "#dfe8f5");
        px(ctx, 8, 32, 20, 2, "#dfe8f5");

        px(ctx, w - 30, 14, 24, 38, "#181d29");
        px(ctx, w - 28, 16, 20, 34, st.phase2 ? "#5e2d3b" : "#3a5a85");
        px(ctx, w - 19, 16, 2, 34, "#dfe8f5");
        px(ctx, w - 28, 32, 20, 2, "#dfe8f5");

        // Зелёная школьная доска за спиной Королёвой!
        px(ctx, 40, 12, 150, 44, "#3b2618");
        px(ctx, 43, 15, 144, 38, st.phase2 ? "#4a1b24" : "#1c4530");
        // Меловые «2» и линии на доске
        px(ctx, 50, 22, 24, 2, "rgba(255,255,255,0.35)");
        px(ctx, 50, 28, 34, 2, "rgba(255,255,255,0.28)");
        px(ctx, 152, 24, 26, 2, "rgba(255,255,255,0.32)");
        px(ctx, 43, 53, 144, 3, "#7a5738");

        // Полоска HP босса прямо сверху арены!
        px(ctx, 32, 3, 166, 7, "#0e1018");
        const dispW = Math.round((st.bossDisplayHp / BOSS_MAX_HP) * 162);
        const hpW = Math.round((st.bossHp / BOSS_MAX_HP) * 162);
        px(ctx, 34, 5, dispW, 3, "#ffffff");
        px(ctx, 34, 5, hpW, 3, st.phase2 ? "#ff2a4b" : "#f25c54");
        px(ctx, 114, 4, 2, 5, "#ffe066"); // отметка 50% Фазы 2!

        // 2. Предупреждения и лазеры-указки («К ДОСКЕ!»)
        st.lasers.forEach((ls) => {
          const lx = Math.round(ls.x - ls.w / 2);
          if (!ls.active) {
            const blink = Math.floor(t * 16) % 2 === 0;
            px(ctx, lx, 52, ls.w, h - 52, blink ? "rgba(255, 42, 75, 0.32)" : "rgba(255, 224, 102, 0.22)");
            px(ctx, Math.round(ls.x - 1), 62, 2, 10, "#ffe066");
            px(ctx, Math.round(ls.x - 1), 75, 2, 2, "#ffe066");
          } else {
            px(ctx, lx - 2, 42, ls.w + 4, h - 42, "#ff2a4b");
            px(ctx, lx + 2, 42, ls.w - 4, h - 42, "#fff5cc");
            // Гигантская деревянная указка внутри луча!
            px(ctx, Math.round(ls.x - 2), 42, 4, h - 42, "#d99b52");
          }
        });

        // 3. Ударные волны школьного звонка!
        st.shockwaves.forEach((sw) => {
          ctx.save();
          ctx.strokeStyle = st.phase2 ? "#ff2a4b" : "#ffe066";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 4. БОСС КОРОЛЁВА (настоящий 16-битный спрайт по фото!)
        if (window.PixelSprites && window.PixelSprites.drawKorolevaBoss) {
          window.PixelSprites.drawKorolevaBoss(ctx, Math.round(st.bossX), 58, 1, {
            t,
            state: st.bossState === "vulnerable" ? "hurt" : st.bossState,
            phase2: st.phase2,
            hurtFlash: st.hurtFlash > 0,
          });
        }
        // Надпись «УЯЗВИМА!» если ищет маркер
        if (st.bossState === "vulnerable" && Math.floor(t * 8) % 2 === 0) {
          px(ctx, Math.round(st.bossX - 10), 12, 20, 4, "#7be088");
        }

        // 5. Случайные бонусы на полу (Шпаргалка / Кофе)
        st.pickups.forEach((pk) => {
          const bob = Math.round(Math.sin(t * 7) * 2);
          if (pk.kind === "coffee") {
            px(ctx, pk.x - 4, pk.y - 6 + bob, 8, 9, "#14161e");
            px(ctx, pk.x - 3, pk.y - 5 + bob, 6, 7, "#f5f2ea");
            px(ctx, pk.x - 3, pk.y - 3 + bob, 6, 3, "#c47d3b");
            px(ctx, pk.x - 4, pk.y - 7 + bob, 8, 2, "#ff4d6d");
          } else {
            px(ctx, pk.x - 5, pk.y - 5 + bob, 10, 8, "#14161e");
            px(ctx, pk.x - 4, pk.y - 4 + bob, 8, 6, "#ffe066");
            px(ctx, pk.x - 2, pk.y - 2 + bob, 4, 1, "#222633");
            px(ctx, pk.x - 2, pk.y + bob, 4, 1, "#222633");
          }
        });

        // 6. Шлейф рывка + Даша и Миша на арене!
        st.trails.forEach((tr) => {
          ctx.save();
          ctx.globalAlpha = tr.life * 2.5;
          px(ctx, tr.x - 7, tr.y - 14, 14, 16, "#72efdd");
          ctx.restore();
        });

        const blinkSkip = st.invuln > 0 && st.dashTimer <= 0 && Math.floor(t * 20) % 2 === 0;
        if (!blinkSkip && window.PixelSprites) {
          const dir = st.pDir < 0 ? "left" : st.pDir > 0 ? "right" : "up";
          const f = st.pDir !== 0 ? (Math.floor(t * 10) % 2) + 1 : 0;
          // Тень пары
          px(ctx, Math.round(st.px - 14), st.py + 10, 28, 3, "rgba(0,0,0,0.35)");
          window.PixelSprites.drawCharacter(ctx, "dasha", Math.round(st.px - 16), st.py - 16, 1.05, f, false, false, dir);
          window.PixelSprites.drawCharacter(ctx, "misha", Math.round(st.px - 1), st.py - 17, 1.05, f, false, false, dir);
        }

        // 7. Снаряды игрока (бумажные самолётики / сердца комбо!)
        st.playerShots.forEach((s) => {
          if (s.isUlt && window.PixelSprites) {
            window.PixelSprites.drawPixelHeart(ctx, s.x - 3, s.y - 3, 1, "#ff4d6d", "#ffe066");
          } else {
            px(ctx, s.x - 1, s.y - 4, 2, 7, "#ffffff");
            px(ctx, s.x - 3, s.y - 1, 6, 3, "#dce8ff");
            px(ctx, s.x - 4, s.y + 1, 8, 2, "#9ec5ff");
          }
        });

        // 8. Вражеские снаряды Королёвой (красные ДВОЙКИ, листки контрольной, рикошетящий мел!)
        st.enemyBullets.forEach((b) => {
          if (b.kind === "two") {
            drawPixelTwo(ctx, b.x, b.y);
          } else if (b.kind === "paper") {
            px(ctx, b.x - 4, b.y - 5, 8, 10, "#14161e");
            px(ctx, b.x - 3, b.y - 4, 6, 8, "#f7f5f0");
            px(ctx, b.x - 1, b.y - 3, 2, 4, "#e62e3d");
            px(ctx, b.x - 1, b.y + 2, 2, 1, "#e62e3d");
          } else {
            px(ctx, b.x - 3, b.y - 2, 6, 4, "#14161e");
            px(ctx, b.x - 2, b.y - 1, 4, 2, "#ffffff");
          }
        });

        // Вспышка при запуске ульты!
        if (st.ultFlash > 0) {
          ctx.fillStyle = `rgba(255, 224, 102, ${(st.ultFlash * 0.5).toFixed(2)})`;
          ctx.fillRect(0, 0, w, h);
        }
      },
    };
  }

  /* ==================== ЗАПУСК И ЦИКЛ МИНИ-ИГРЫ (2× PIXEL SCALE) ==================== */
  function open(gameId, onComplete) {
    close();
    const modal = $("gym-game-modal");
    const canvas = $("gym-game-canvas");
    const ctx = canvas.getContext("2d");

    active = {
      gameId,
      onComplete,
      particles: [],
      rings: [],
      floats: [],
      shake: 0,
      flash: 0,
      done: false,
      rafId: null,
      game: null,
    };

    if (gameId === "bench") active.game = setupBench();
    else if (gameId === "treadmill") active.game = setupTreadmill();
    else if (gameId === "true_machine") active.game = setupTrueMachine();
    else if (gameId === "kettlebell") active.game = setupKettlebell();
    else if (gameId === "bar") active.game = setupBar();
    else if (gameId === "school_bell") active.game = setupSchoolBell();
    else if (gameId === "koroleva_boss") active.game = setupKorolevaBoss();
    else {
      active = null;
      return;
    }

    modal.classList.remove("hidden");

    let lastTs = performance.now();
    let elapsed = 0;

    function loop(ts) {
      if (!active) return;
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;

      active.game.update(dt);
      active.shake = Math.max(0, active.shake - dt * 15);
      active.flash = Math.max(0, active.flash - dt * 2.2);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(2, 0, 0, 2, 0, 0); // Чёткий 2× пиксель-арт (230×115 → 460×230)!
      ctx.clearRect(0, 0, PW, PH);

      if (active.shake > 0.15) {
        ctx.translate(
          Math.round((Math.random() - 0.5) * active.shake * 2),
          Math.round((Math.random() - 0.5) * active.shake * 2)
        );
      }

      active.game.draw(ctx, PW, PH, elapsed);

      // Расширяющиеся ударные кольца
      for (let i = active.rings.length - 1; i >= 0; i--) {
        const r = active.rings[i];
        r.life -= dt;
        if (r.life <= 0) { active.rings.splice(i, 1); continue; }
        const prog = 1 - r.life / r.maxLife;
        ctx.save();
        ctx.globalAlpha = 1 - prog;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r + prog * r.maxR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Пиксельные частицы и сердечки
      for (let i = active.particles.length - 1; i >= 0; i--) {
        const p = active.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.g * dt;
        p.life -= dt;
        if (p.life <= 0) { active.particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        if (p.heart && window.PixelSprites) {
          window.PixelSprites.drawPixelHeart(ctx, p.x - 3, p.y - 3, 1, p.color, "#ffd0d9");
        } else {
          px(ctx, p.x, p.y, p.size, p.size, p.color);
        }
        ctx.restore();
      }

      // Короткая белая вспышка на идеальном попадании / победе
      if (active.flash > 0.01) {
        ctx.fillStyle = `rgba(255, 250, 220, ${(active.flash * 0.4).toFixed(2)})`;
        ctx.fillRect(0, 0, PW, PH);
      }

      // Всплывающие надписи (рендерим в нативных 1× координатах для кристальной чёткости шрифта!)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = active.floats.length - 1; i >= 0; i--) {
        const f = active.floats[i];
        f.y -= 18 * dt;
        f.life -= dt;
        if (f.life <= 0) { active.floats.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life * 1.4);
        ctx.font = '24px "Monocraft", "ArkPixel", monospace';
        ctx.textAlign = "center";
        const fx = Math.round(f.x * 2);
        const fy = Math.round(f.y * 2);
        ctx.fillStyle = "#0b0d14";
        for (let ox = -2; ox <= 2; ox += 2) {
          for (let oy = -2; oy <= 2; oy += 2) {
            if (ox || oy) ctx.fillText(f.text, fx + ox, fy + oy);
          }
        }
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, fx, fy);
        ctx.restore();
      }

      ctx.restore();
      active.rafId = requestAnimationFrame(loop);
    }

    active.rafId = requestAnimationFrame(loop);
  }

  function close() {
    if (active && active.rafId) cancelAnimationFrame(active.rafId);
    active = null;
    const modal = $("gym-game-modal");
    if (modal) modal.classList.add("hidden");
  }

  function isOpen() {
    return Boolean(active);
  }

  $("gym-game-canvas").addEventListener("pointerdown", (e) => {
    if (!active || active.done) return;
    e.preventDefault();
    if (active.game && active.game.onPrimary) active.game.onPrimary();
  });

  $("btn-gym-game-close").addEventListener("click", close);
  $("gym-game-modal").addEventListener("click", (e) => {
    if (e.target === $("gym-game-modal")) close();
  });

  window.addEventListener("keydown", (e) => {
    if (!active) return;
    const k = e.key.toLowerCase();
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (active.done) {
        const doneBtn = $("gym-game-controls").querySelector("button");
        if (doneBtn) doneBtn.click();
      } else if (active.game && active.game.onPrimary) {
        active.game.onPrimary();
      }
    } else if ((e.key === "ArrowLeft" || k === "a" || k === "ф") && active.game) {
      if (active.game.setKey) { e.preventDefault(); active.game.setKey("left", true); }
      else if (active.game.onLeft) { e.preventDefault(); active.game.onLeft(); }
    } else if ((e.key === "ArrowRight" || k === "d" || k === "в") && active.game) {
      if (active.game.setKey) { e.preventDefault(); active.game.setKey("right", true); }
      else if (active.game.onRight) { e.preventDefault(); active.game.onRight(); }
    } else if ((e.key === "ArrowUp" || k === "w" || k === "ц" || e.key === "Shift") && active.game && active.game.onDash) {
      e.preventDefault();
      active.game.onDash();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (!active || !active.game || !active.game.setKey) return;
    const k = e.key.toLowerCase();
    if (e.key === "ArrowLeft" || k === "a" || k === "ф") active.game.setKey("left", false);
    if (e.key === "ArrowRight" || k === "d" || k === "в") active.game.setKey("right", false);
  });

  window.GymMiniGames = {
    open,
    close,
    isOpen,
  };
})();
