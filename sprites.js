/* ==========================================================================
   sprites.js — Настоящий 16-битный пиксель-арт: Миша, Даша, Медведево, Астрон
   Единая чёткая пиксельная сетка (24×36 персонажи + детализированный мир)
   ========================================================================== */
(function () {
  "use strict";

  /* ==================== 4-СТОРОННИЕ 16-БИТНЫЕ СПРАЙТЫ 24×36 ====================
     Поддерживают 4 направления: "down" (спереди), "up" (со спины), "right"/"left" (профиль).
     При масштабе scale=3 на пиксельном буфере (0.5x -> 2x) ложатся РОВНО 1:1 без микселей!
     - Миша: пышный каштановый wolf-cut, карие глаза, спортивное телосложение;
       зимой — тёмный пуховик + серый клетчатый шарф; внутри — чёрная футболка, браслет, серые спортивки.
     - Даша: СТРОЙНАЯ миниатюрная фигура, узкая талия, приталенная чёрная шубка (не полнит!),
       аккуратный чёрный шарф-капюшон; внутри — кроп-топ в горошек, крестик, перчатки для зала;
       готические серо-чёрные вываренные джинсы (без цепочки, с черепами/киберсигилизмом на задних карманах!).
     ============================================================================= */

  /* ==================== ПЕРЕКЛЮЧАТЕЛЬ СТИЛЯ ПЕРСОНАЖЕЙ ("classic" v32 | "alt" 32×48 Korean Chibi) ==================== */
  const CHAR_STYLE_KEY = "md2026_char_style_v1";

  function readInitialCharStyle() {
    try {
      const params = new URLSearchParams(window.location && window.location.search ? window.location.search : "");
      const q = params.get("chars");
      if (q === "alt" || q === "classic") {
        try { window.localStorage.setItem(CHAR_STYLE_KEY, q); } catch (_) {}
        return q;
      }
    } catch (_) {}
    try {
      const saved = window.localStorage.getItem(CHAR_STYLE_KEY);
      if (saved === "alt" || saved === "classic") return saved;
    } catch (_) {}
    return "classic";
  }

  let currentCharStyle = readInitialCharStyle();

  function getCharStyle() {
    return currentCharStyle;
  }

  function setCharStyle(style) {
    const next = style === "alt" ? "alt" : "classic";
    currentCharStyle = next;
    try {
      window.localStorage.setItem(CHAR_STYLE_KEY, next);
    } catch (_) {}
    dataUrlCache.clear();
    if (typeof portraitUrlCache !== "undefined" && portraitUrlCache) {
      portraitUrlCache.clear();
    }
    return currentCharStyle;
  }

  function toggleCharStyle() {
    return setCharStyle(currentCharStyle === "alt" ? "classic" : "alt");
  }

  const spriteCache = new Map();
  const dataUrlCache = new Map();

  function makeCharCanvas() {
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 36;
    return c;
  }

  function buildClassicMishaSprite(dir, frame, winter, blink) {
    const c = makeCharCanvas();
    const ctx = c.getContext("2d");
    const r = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };

    const O = "#130f16";
    const H1 = "#2d1b13";
    const H2 = "#4e3324";
    const H3 = "#704c37";
    const H4 = "#91674d";
    const S1 = "#f3c5a2";
    const S2 = "#dda37b";
    const S3 = "#fce1c9";

    const pBase = winter ? "#42495c" : "#ced3de";
    const pHi = winter ? "#586078" : "#e5e9f2";
    const pSh = winter ? "#2e3445" : "#9ea6b8";
    const shoe = "#1b1f29";
    const shoeHi = "#3e465c";

    const stepL = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    const stepR = frame === 2 ? -1 : frame === 1 ? 1 : 0;
    const armL = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    const armR = frame === 2 ? 1 : frame === 1 ? -1 : 0;
    const bob = frame > 0 ? 1 : 0;

    /* ---------- ПРОФИЛЬ МИШИ (смотрит ВПРАВО; для ВЛЕВО зеркалится) ---------- */
    if (dir === "side") {
      const st = frame === 1 ? 2 : frame === 2 ? -2 : 0;

      // Задняя нога
      const bLeg = 10 - st;
      r(bLeg, 24, 4, 9, O);
      r(bLeg + 1, 24, 2, 8, pSh);
      r(bLeg, 32, 5, 4, O);
      r(bLeg + 1, 33, 3, 1, shoe);
      r(bLeg + 1, 34, 3, 1, "#dce3f0");

      // Задняя рука
      const bArm = 12 + Math.round(st * 0.6);
      r(bArm, 16, 3, 7, O);
      r(bArm + 1, 17, 1, winter ? 5 : 2, winter ? "#1a2030" : "#151721");
      if (!winter) r(bArm + 1, 19, 1, 3, S2);

      // Передняя нога
      const fLeg = 10 + st;
      r(fLeg, 23, 5, 10, O);
      r(fLeg + 1, 23, 3, 9, pBase);
      r(fLeg + 2, 24, 1, 7, pHi);
      r(fLeg, 32, 6, 4, O);
      r(fLeg + 1, 33, 4, 1, shoe);
      r(fLeg + 2, 33, 2, 1, shoeHi);
      r(fLeg + 1, 34, 4, 1, "#f2f5fa");

      // Торс (спортивная осанка)
      if (winter) {
        r(8, 15, 9, 10, O);
        r(9, 16, 7, 8, "#20273a");
        r(10, 17, 5, 1, "#333f5c");
        r(10, 20, 5, 1, "#333f5c");
        r(10, 23, 5, 1, "#2c364f");
        // Серый клетчатый шарф!
        r(8, 14, 10, 3, O);
        r(9, 14, 8, 2, "#7c8496");
        r(10, 14, 1, 2, "#393f4d");
        r(12, 14, 1, 2, "#ced5e3");
        r(14, 14, 1, 2, "#393f4d");
        r(16, 14, 1, 2, "#ced5e3");
        r(15, 16, 3, 6, O);
        r(16, 17, 1, 4, "#8890a3");
        r(16, 18, 1, 1, "#393f4d");
        r(16, 20, 1, 1, "#dce2ee");
        // Передняя рука
        const fArm = 10 - Math.round(st * 0.6);
        r(fArm, 17, 4, 7, O);
        r(fArm + 1, 18, 2, 4, "#2b354f");
        r(fArm + 1, 22, 2, 1, S1);
      } else {
        r(8, 15, 9, 9, O);
        r(9, 16, 7, 7, "#171923");
        r(12, 17, 3, 2, "#292e3f");
        r(10, 14, 4, 2, S1);
        const fArm = 10 - Math.round(st * 0.6);
        r(fArm, 16, 4, 8, O);
        r(fArm + 1, 17, 2, 2, "#222636");
        r(fArm + 1, 19, 2, 4, S1);
        r(fArm + 1, 22, 2, 1, "#12131a"); // чёрный браслет
      }

      // Пышный затылок wolf-cut (ДО лица, чтобы профиль лица был чистым!)
      r(5, 3 + bob, 12, 11, O);
      r(4, 6 + bob, 7, 8, O);
      r(6, 2 + bob, 11, 7, H2);
      r(5, 6 + bob, 7, 7, H1);
      r(6, 7 + bob, 5, 5, H2);

      // Профиль лица
      r(11, 7, 7, 8, O);
      r(12, 8, 5, 6, S1);
      r(17, 10, 1, 2, S1); // нос
      r(16, 13, 1, 1, S2); // подбородок
      r(14, 9, 3, 1, H1);  // бровь
      if (blink) {
        r(15, 10, 2, 1, H1);
      } else {
        r(15, 10, 2, 2, "#1f181c");
        r(16, 11, 1, 1, "#593826");
        r(15, 10, 1, 1, "#ffffff");
      }
      r(15, 13, 2, 1, "#c47c6d");
      r(11, 10, 1, 2, S2); // ухо

      // Вихры и чёлка wolf-cut поверх лба
      r(7, 1 + bob, 4, 2, O); r(8, 2 + bob, 3, 2, H3);
      r(12, 1 + bob, 4, 2, O); r(13, 2 + bob, 3, 2, H3);
      r(9, 4 + bob, 5, 1, H4);
      r(12, 6 + bob, 6, 3, H2);
      r(14, 6 + bob, 3, 2, H3);
      return c;
    }

    /* ---------- ВИД МИШИ СО СПИНЫ (dir === "up") ---------- */
    if (dir === "up") {
      // Ноги
      r(7, 24, 5, 9 + stepL, O);
      r(8, 24, 3, 8 + stepL, pBase);
      r(10, 25, 1, 6 + stepL, pSh);
      r(7, 32 + stepL, 5, 4, O);
      r(8, 33 + stepL, 3, 1, shoe);
      r(8, 34 + stepL, 3, 1, "#dce3f0");

      r(12, 24, 5, 9 + stepR, O);
      r(13, 24, 3, 8 + stepR, pBase);
      r(15, 25, 1, 6 + stepR, pSh);
      r(12, 32 + stepR, 5, 4, O);
      r(13, 33 + stepR, 3, 1, shoe);
      r(13, 34 + stepR, 3, 1, "#dce3f0");

      r(8, 23, 8, 2, pBase);

      // Спина (широкие спортивные плечи)
      if (winter) {
        r(5, 15, 14, 10, O);
        r(6, 16, 12, 8, "#20273a");
        r(7, 18, 10, 1, "#333f5c");
        r(7, 21, 10, 1, "#333f5c");
        r(3, 16 + armL, 3, 7, O); r(4, 17 + armL, 1, 5, "#28324a");
        r(18, 16 + armR, 3, 7, O); r(19, 17 + armR, 1, 5, "#28324a");
        // Серый клетчатый шарф сзади
        r(7, 14, 10, 3, O);
        r(8, 14, 8, 2, "#7c8496");
        for (let sx = 8; sx < 16; sx += 2) r(sx, 14, 1, 2, sx % 4 === 0 ? "#393f4d" : "#ced5e3");
      } else {
        r(6, 15, 12, 9, O);
        r(7, 16, 10, 7, "#171923");
        r(8, 17, 3, 2, "#252938");
        r(13, 17, 3, 2, "#252938");
        r(4, 16 + armL, 3, 7, O); r(5, 17 + armL, 1, 2, "#1f2330"); r(5, 19 + armL, 1, 3, S1);
        r(17, 16 + armR, 3, 7, O); r(18, 17 + armR, 1, 2, "#1f2330"); r(18, 19 + armR, 1, 3, S1);
      }

      // Пышный затылок wolf-cut со спины
      r(5, 2 + bob, 14, 12, O);
      r(4, 5 + bob, 16, 7, O);
      r(6, 2 + bob, 12, 11, H2);
      r(5, 6 + bob, 14, 6, H2);
      r(7, 1 + bob, 3, 2, O); r(8, 2 + bob, 2, 1, H3);
      r(11, 0 + bob, 3, 2, O); r(12, 1 + bob, 2, 2, H3);
      r(15, 1 + bob, 3, 2, O); r(15, 2 + bob, 2, 1, H3);
      r(8, 4 + bob, 8, 2, H3);
      r(10, 4 + bob, 4, 1, H4);
      r(7, 11 + bob, 10, 3, H1);
      r(8, 13 + bob, 2, 1, H2);
      r(14, 13 + bob, 2, 1, H2);
      return c;
    }

    /* ---------- ВИД МИШИ СПЕРЕДИ (dir === "down") ---------- */
    // Задний объём волос wolf-cut
    r(5, 2 + bob, 14, 11, O);
    r(4, 5 + bob, 16, 8, O);
    r(6, 2 + bob, 12, 10, H1);
    r(5, 6 + bob, 14, 7, H1);

    // Ноги
    r(7, 24, 5, 9 + stepL, O);
    r(8, 24, 3, 8 + stepL, pBase);
    r(8, 25, 1, 6 + stepL, pHi);
    r(10, 25, 1, 6 + stepL, pSh);
    r(7, 32 + stepL, 5, 4, O);
    r(8, 33 + stepL, 3, 1, shoe);
    r(8, 33 + stepL, 2, 1, shoeHi);
    r(8, 34 + stepL, 3, 1, "#f2f5fa");

    r(12, 24, 5, 9 + stepR, O);
    r(13, 24, 3, 8 + stepR, pBase);
    r(13, 25, 1, 6 + stepR, pHi);
    r(15, 25, 1, 6 + stepR, pSh);
    r(12, 32 + stepR, 5, 4, O);
    r(13, 33 + stepR, 3, 1, shoe);
    r(13, 33 + stepR, 2, 1, shoeHi);
    r(13, 34 + stepR, 3, 1, "#f2f5fa");

    r(8, 23, 8, 2, pBase);
    if (!winter) {
      r(11, 24, 1, 2, "#ffffff");
      r(13, 24, 1, 2, "#ffffff");
    }

    // Торс
    if (winter) {
      r(5, 15, 14, 10, O);
      r(6, 16, 12, 8, "#20273a");
      r(7, 17, 10, 1, "#333f5c");
      r(7, 20, 10, 1, "#333f5c");
      r(7, 23, 10, 1, "#2c364f");
      r(11, 16, 2, 8, "#141824");
      r(12, 18, 1, 1, "#9aa4ba");
      r(12, 21, 1, 1, "#9aa4ba");
      r(3, 16 + armL, 3, 8, O); r(4, 17 + armL, 1, 5, "#28324a"); r(4, 22 + armL, 1, 1, S1);
      r(18, 16 + armR, 3, 8, O); r(19, 17 + armR, 1, 5, "#28324a"); r(19, 22 + armR, 1, 1, S1);
      // Серый клетчатый шарф!
      r(7, 14, 10, 3, O);
      r(8, 14, 8, 2, "#7c8496");
      for (let sx = 8; sx < 16; sx += 2) r(sx, 14, 1, 2, sx % 4 === 0 ? "#393f4d" : "#ced5e3");
      r(9, 15, 1, 1, "#505769");
      r(13, 15, 1, 1, "#505769");
      r(14, 16, 3, 6, O);
      r(15, 17, 1, 4, "#8890a3");
      r(15, 18, 1, 1, "#393f4d");
      r(15, 20, 1, 1, "#dce2ee");
    } else {
      r(6, 15, 12, 9, O);
      r(7, 16, 10, 7, "#171923");
      r(8, 16, 3, 2, "#292e3f");
      r(13, 16, 3, 2, "#292e3f");
      r(10, 14, 4, 2, S1);
      r(4, 16 + armL, 3, 8, O);
      r(5, 17 + armL, 1, 2, "#1f2330");
      r(5, 19 + armL, 1, 4, S1);
      r(5, 22 + armL, 1, 1, "#12131a"); // чёрный браслет
      r(17, 16 + armR, 3, 8, O);
      r(18, 17 + armR, 1, 2, "#1f2330");
      r(18, 19 + armR, 1, 4, S1);
    }

    // Лицо
    r(7, 7, 10, 8, O);
    r(8, 8, 8, 6, S1);
    r(9, 8, 6, 1, S3);
    r(8, 13, 8, 1, S2);
    r(7, 10, 1, 2, S2);
    r(16, 10, 1, 2, S2);
    r(9, 9, 2, 1, H1);
    r(13, 9, 2, 1, H1);
    if (blink) {
      r(9, 10, 2, 1, H1);
      r(13, 10, 2, 1, H1);
    } else {
      r(9, 10, 2, 2, "#1f181c");
      r(10, 11, 1, 1, "#593826");
      r(9, 10, 1, 1, "#ffffff");
      r(13, 10, 2, 2, "#1f181c");
      r(14, 11, 1, 1, "#593826");
      r(13, 10, 1, 1, "#ffffff");
    }
    r(11, 12, 2, 1, S2);
    r(10, 13, 4, 1, "#c47c6d");

    // Пышная чёлка и вихры wolf-cut (многослойная текстура)
    r(6, 2 + bob, 12, 5, H2);
    r(7, 1 + bob, 3, 2, O); r(8, 2 + bob, 2, 2, H3);
    r(11, 0 + bob, 3, 2, O); r(12, 1 + bob, 2, 2, H3);
    r(15, 1 + bob, 3, 2, O); r(15, 2 + bob, 2, 2, H3);
    r(8, 3 + bob, 3, 2, H3);
    r(13, 3 + bob, 3, 2, H3);
    r(10, 4 + bob, 4, 1, H4);
    r(6, 6 + bob, 3, 3, H2);
    r(9, 6 + bob, 6, 2, H2);
    r(11, 6 + bob, 2, 2, H3);
    r(15, 6 + bob, 3, 3, H2);
    r(5, 8 + bob, 2, 4, H1);
    r(4, 10 + bob, 1, 2, H2);
    r(17, 8 + bob, 2, 4, H1);
    r(19, 10 + bob, 1, 2, H2);
    return c;
  }

  function buildClassicDashaSprite(dir, frame, winter, blink) {
    const c = makeCharCanvas();
    const ctx = c.getContext("2d");
    const r = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };

    const O = "#120d15";
    const H1 = "#0d0a10";
    const H2 = "#1d1724";
    const H3 = "#382c42";
    const H4 = "#524161";
    const S1 = "#f8d6bf";
    const S2 = "#e4b296";
    const S3 = "#fff0e6";

    // Готические серо-чёрные вываренные джинсы (без цепочки, с черепами/киберсигилизмом на задних карманах!)
    const jDark = "#181a21";
    const jMid = "#2b2e3a";
    const jWash = "#4d5366";
    const jHi = "#6b728a";
    const sigil = "#dce3f2"; // серебристо-белая вышивка черепов / киберсигилизма!

    // Приталенная чёрная меховая шубка (СТРОЙНАЯ, не полнит!)
    const F1 = "#0d0e14";
    const F2 = "#1a1c26";
    const F3 = "#2d3142";
    const F4 = "#42475c";

    const stepL = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    const stepR = frame === 2 ? -1 : frame === 1 ? 1 : 0;
    const hairSway = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    /* ---------- ПРОФИЛЬ ДАШИ (СТРОЙНЫЙ! смотрит ВПРАВО; для ВЛЕВО зеркалится) ---------- */
    if (dir === "side") {
      const st = frame === 1 ? 2 : frame === 2 ? -2 : 0;

      // Задняя нога
      const bLeg = 10 - st;
      r(bLeg, 26, 4, 7, O);
      r(bLeg + 1, 26, 2, 6, jDark);
      r(bLeg, 32, 5, 4, O);
      r(bLeg + 1, 33, 3, 2, winter ? "#1c1e26" : "#dfe5f0");

      // Женственный стройный силуэт бёдер в профиль + блик киберсигилизма на заднем кармане
      r(7, 23, 10, 6, O);
      r(8, 24, 8, 4, jMid);
      r(8, 25, 3, 3, jWash);
      r(8, 25, 2, 1, sigil); // киберсигил на заднем кармане виден и сбоку!
      r(9, 26, 1, 1, sigil);

      // Передняя нога (сочная ляжка -> стройная голень -> ботинок)
      const fLeg = 10 + st;
      r(fLeg, 25, 5, 4, O);
      r(fLeg + 1, 25, 3, 4, jMid);
      r(fLeg + 2, 26, 1, 3, jWash);
      r(fLeg + 1, 29, 4, 4, O);
      r(fLeg + 2, 29, 2, 3, jMid);
      r(fLeg + 1, 32, 5, 4, O);
      r(fLeg + 2, 33, 3, 1, winter ? "#1d1f29" : "#f0f4fa");
      r(fLeg + 2, 34, 3, 1, winter ? "#0e0f14" : "#c7d0de");

      // СТРОЙНЫЙ приталенный торс в профиль (всего 6px глубиной!)
      if (winter) {
        r(9, 17, 7, 7, O);
        r(10, 18, 5, 5, F2);
        r(11, 19, 3, 1, F3);
        r(11, 21, 3, 1, F3);
        // Аккуратный чёрный шарф на шее
        r(9, 15, 7, 3, O);
        r(10, 16, 5, 2, "#242736");
        r(11, 16, 3, 1, "#393e54");
        // Стройный рукав шубки
        const fArm = 11 - Math.round(st * 0.5);
        r(fArm, 18, 3, 6, O);
        r(fArm + 1, 19, 1, 4, F3);
        r(fArm + 1, 23, 1, 1, S1);
      } else {
        r(10, 18, 6, 5, O);
        r(11, 19, 4, 3, "#161822");
        r(12, 20, 1, 1, "#f7f5f0");
        r(14, 21, 1, 1, "#d94e5f");
        r(11, 22, 4, 2, S1); // стройная талия!
        r(11, 16, 3, 3, S1);
        const fArm = 11 - Math.round(st * 0.5);
        r(fArm, 19, 3, 6, O);
        r(fArm + 1, 20, 1, 3, S1);
        r(fArm + 1, 23, 1, 1, "#d4cdc5"); // серая перчатка
      }

      // Аккуратный шарф-капюшон (зимой) или длинные гладкие волосы (внутри) — ДО лица!
      if (winter) {
        r(6, 5, 11, 12, O);
        r(7, 6, 9, 10, "#171923");
        r(8, 7, 6, 2, "#2c3042");
        r(7, 10, 5, 5, "#232636");
      } else {
        r(5, 5, 11, 18, O);
        r(6, 6, 9, 16, H1);
        r(7, 6, 7, 14, H2);
        r(8, 8, 2, 10, H3);
        r(6 + hairSway, 20, 3, 3, H1);
      }

      // Нежный профиль лица Даши (поверх капюшона/волос!)
      r(11, 8, 7, 8, O);
      r(12, 9, 5, 6, S1);
      r(17, 11, 1, 2, S1);        // аккуратный носик
      r(16, 13, 2, 1, "#d96b7e"); // розовые губки!
      r(14, 10, 3, 1, H2);        // бровь
      if (blink) {
        r(14, 11, 3, 1, H1);
      } else {
        r(14, 11, 3, 1, H1);        // чёрная стрелка
        r(15, 11, 2, 2, "#5c804c"); // зелёный глаз!
        r(15, 11, 1, 1, "#ffffff");
      }
      r(13, 13, 1, 1, "#f2a2b0");

      // Край капюшона / прядь волос у виска
      if (winter) {
        r(8, 6, 9, 3, "#1a1d26");
        r(9, 7, 7, 1, "#2f3447");
        r(10, 8, 2, 7, "#1e212e");
        r(12, 8, 1, 3, H1);
      } else {
        r(9, 6, 8, 3, H2);
        r(10, 7, 5, 1, H3);
        r(10, 8, 2, 10, H2);
      }
      return c;
    }

    /* ---------- ВИД ДАШИ СО СПИНЫ (dir === "up") — СТРОЙНАЯ ТАЛИЯ + ЧЕРЕПА / КИБЕРСИГИЛИЗМ! ---------- */
    if (dir === "up") {
      // Фигуристые бёдра (10px внутри / 12px с контуром) — контраст с узкой 6px талией!
      r(6, 23, 12, 6, O);
      r(7, 24, 10, 5, jMid);
      r(11, 24, 2, 5, jDark); // центральный шов
      r(7, 25, 4, 3, jWash);
      r(13, 25, 4, 3, jWash);

      // ЧЕРЕПА / КИБЕРСИГИЛИЗМ НА ОБОИХ ЗАДНИХ КАРМАНАХ!
      // Левый карман
      r(8, 25, 3, 2, sigil);
      r(8, 26, 1, 1, jDark);  // глазница
      r(10, 26, 1, 1, jDark); // глазница
      r(7, 24, 1, 1, sigil);  // острый шип киберсигила
      r(10, 28, 1, 1, sigil);
      // Правый карман
      r(13, 25, 3, 2, sigil);
      r(13, 26, 1, 1, jDark);
      r(15, 26, 1, 1, jDark);
      r(16, 24, 1, 1, sigil);
      r(13, 28, 1, 1, sigil);

      // Сочные ляжки -> стройные голени -> ботинки
      r(7, 28, 5, 2, O); r(8, 28, 3, 2, jMid);
      r(8, 30, 4, 3 + stepL, O); r(9, 30, 2, 2 + stepL, jMid);
      r(7, 32 + stepL, 5, 4, O); r(8, 33 + stepL, 3, 2, winter ? "#1c1e26" : "#eef2f7");

      r(12, 28, 5, 2, O); r(13, 28, 3, 2, jMid);
      r(12, 30, 4, 3 + stepR, O); r(13, 30, 2, 2 + stepR, jMid);
      r(12, 32 + stepR, 5, 4, O); r(13, 33 + stepR, 3, 2, winter ? "#1c1e26" : "#eef2f7");

      // Узкий пояс джинсов (6px! БЕЗ цепочки)
      r(8, 23, 8, 1, "#252936");

      // СТРОЙНАЯ приталенная спина!
      if (winter) {
        // Плечи 10px -> талия 8px (приталенная чёрная шубка, НЕ полнит!)
        r(7, 17, 10, 4, O);
        r(8, 18, 8, 3, F2);
        r(8, 20, 8, 4, O);
        r(9, 20, 6, 3, F2); // узкая талия!
        r(9, 19, 6, 1, F3);
        r(10, 21, 4, 1, F3);
        // Тонкие изящные рукава
        r(5, 18, 3, 6, O); r(6, 19, 1, 4, F2);
        r(16, 18, 3, 6, O); r(17, 19, 1, 4, F2);
        // Аккуратный чёрный шарф-капюшон (12px, НЕ громоздкий!)
        r(6, 5, 12, 13, O);
        r(7, 6, 10, 11, "#161822");
        r(8, 7, 8, 2, "#2b2f40");
        r(8, 12, 8, 2, "#222636");
        r(8, 15, 8, 3, "#2a2e40"); // аккуратная драпировка на шее
      } else {
        r(8, 18, 8, 5, O);
        r(9, 19, 6, 3, "#161822");
        r(9, 22, 6, 2, S1);
        r(6, 18, 3, 6, O); r(7, 19, 1, 3, S1); r(7, 22, 1, 1, "#d4cdc5");
        r(15, 18, 3, 6, O); r(16, 19, 1, 3, S1); r(16, 22, 1, 1, "#d4cdc5");
        // Длинные гладкие тёмные волосы по спине
        r(6, 5, 12, 18, O);
        r(7, 6, 10, 16, H1);
        r(8, 6, 8, 14, H2);
        r(9, 8, 2, 10, H3);
        r(13, 8, 2, 10, H3);
        r(10, 7, 4, 1, H4);
        r(7 + hairSway, 20, 10, 2, H1);
      }
      return c;
    }

    /* ---------- ВИД ДАШИ СПЕРЕДИ (dir === "down") — СТРОЙНАЯ, ПРИТАЛЕННАЯ! ---------- */
    // Задний слой капюшона или длинных волос
    if (winter) {
      r(6, 5, 12, 12, O);
      r(7, 6, 10, 10, "#161822");
      r(8, 7, 8, 1, "#2d3245");
    } else {
      r(6, 5, 12, 18, O);
      r(7, 6, 10, 16, H1);
      r(7 + hairSway, 20, 3, 3, H1);
      r(14 + hairSway, 20, 3, 3, H1);
    }

    // Фигуристые бёдра и сочные ляжки (10px бёдра -> контраст с 6px узкой талией!)
    r(6, 23, 12, 6, O);
    r(7, 24, 10, 4, jDark);
    r(8, 24, 8, 4, jMid);
    r(8, 25, 3, 2, jWash);
    r(13, 25, 3, 2, jWash);
    r(11, 25, 2, 3, jDark);

    // Ноги (ляжка -> стройная голень -> ботинок)
    r(7, 27, 5, 3, O); r(8, 27, 3, 3, jMid); r(9, 28, 1, 2, jWash);
    r(8, 30, 4, 3 + stepL, O); r(9, 30, 2, 2 + stepL, jMid);
    r(7, 32 + stepL, 5, 4, O);
    r(8, 33 + stepL, 3, 1, winter ? "#1c1e26" : "#f0f4fa");
    r(8, 34 + stepL, 3, 1, winter ? "#0e0f14" : "#c7d0de");

    r(12, 27, 5, 3, O); r(13, 27, 3, 3, jMid); r(14, 28, 1, 2, jWash);
    r(12, 30, 4, 3 + stepR, O); r(13, 30, 2, 2 + stepR, jMid);
    r(12, 32 + stepR, 5, 4, O);
    r(13, 33 + stepR, 3, 1, winter ? "#1c1e26" : "#f0f4fa");
    r(13, 34 + stepR, 3, 1, winter ? "#0e0f14" : "#c7d0de");

    // Пояс (узкий 6px! БЕЗ цепочки)
    r(8, 23, 8, 1, "#252936");
    r(11, 23, 2, 1, "#8c94a8");

    // СТРОЙНЫЙ ПРИТАЛЕННЫЙ ВЕРХ (не полнит!!)
    if (winter) {
      // Узкие плечи (10px) -> приталенная талия (8px)!
      r(7, 17, 10, 4, O);
      r(8, 18, 8, 3, F2);
      r(8, 20, 8, 4, O);
      r(9, 20, 6, 3, F2);
      // Лёгкий меховой отблеск чёрной шубки
      r(8, 19, 2, 1, F3);
      r(14, 19, 2, 1, F3);
      r(9, 21, 2, 1, F3);
      r(13, 21, 2, 1, F3);
      r(11, 18, 2, 5, F1); // застёжка по центру
      r(10, 22, 4, 1, F4);
      // Аккуратный чёрный шарф вокруг шеи
      r(8, 15, 8, 3, O);
      r(9, 16, 6, 2, "#222533");
      r(10, 16, 4, 1, "#353a4f");
      // Тонкие изящные рукава шубки
      r(5, 18, 3, 6, O); r(6, 19, 1, 4, F2); r(6, 23, 1, 1, S1);
      r(16, 18, 3, 6, O); r(17, 19, 1, 4, F2); r(17, 23, 1, 1, S1);
    } else {
      // Внутри: ключицы + серебряный крестик + кроп-топ в горошек + тонкая талия!
      r(10, 15, 4, 3, S1);
      r(9, 17, 6, 2, S1);
      r(11, 17, 2, 1, "#dce6f5");
      r(11, 18, 2, 1, "#ffffff"); // крестик
      r(8, 18, 8, 5, O);
      r(9, 19, 6, 3, "#161822");
      r(10, 19, 1, 1, "#f7f5f0");
      r(13, 19, 1, 1, "#f7f5f0");
      r(11, 20, 2, 1, "#d94e5f");
      r(9, 21, 1, 1, "#f7f5f0");
      r(14, 21, 1, 1, "#f7f5f0");
      r(9, 22, 6, 2, S1); // открытая стройная талия!
      // Тонкие руки с золотым браслетом и серыми перчатками
      r(6, 18, 3, 6, O); r(7, 19, 1, 3, S1); r(7, 22, 1, 1, "#d4cdc5");
      r(15, 18, 3, 6, O); r(16, 19, 1, 2, S1); r(16, 21, 1, 1, "#f2c864"); r(16, 22, 1, 1, "#d4cdc5");
    }

    // Нежное лицо Даши
    r(7, 8, 10, 8, O);
    r(8, 9, 8, 6, S1);
    r(9, 9, 6, 1, S3);
    r(9, 14, 6, 1, S2);
    r(9, 10, 2, 1, H2);
    r(13, 10, 2, 1, H2);
    if (blink) {
      r(8, 11, 3, 1, H1);
      r(13, 11, 3, 1, H1);
    } else {
      r(8, 11, 3, 1, H1);  // стрелка
      r(13, 11, 3, 1, H1); // стрелка
      r(9, 11, 2, 2, "#5c804c"); // зелёные глаза!
      r(9, 11, 1, 1, "#ffffff");
      r(13, 11, 2, 2, "#5c804c");
      r(13, 11, 1, 1, "#ffffff");
    }
    r(8, 13, 1, 1, "#f2a2b0");
    r(15, 13, 1, 1, "#f2a2b0");
    r(10, 14, 4, 1, "#d96b7e");
    r(11, 14, 2, 1, "#f7a8b6");

    // Обрамление лица: аккуратный чёрный шарф-капюшон (зимой) или гладкий пробор (внутри)
    if (winter) {
      r(7, 6, 10, 3, "#1a1d26");
      r(8, 7, 8, 1, "#2f3447");
      r(6, 8, 2, 8, "#1b1e29");
      r(16, 8, 2, 8, "#1b1e29");
      r(8, 8, 1, 4, H1);
      r(15, 8, 1, 4, H1);
    } else {
      r(7, 6, 10, 3, H2);
      r(11, 6, 2, 2, S2); // чёткий пробор
      r(8, 7, 3, 1, H3);
      r(13, 7, 3, 1, H3);
      r(6, 8, 2, 13, H2);
      r(7, 10, 1, 9, H3);
      r(16, 8, 2, 13, H2);
      r(16, 10, 1, 9, H3);
    }

    return c;
  }

  /* ==================== АЛЬТЕРНАТИВНЫЙ СТИЛЬ "alt": 32×48 KOREAN CHIBI 16-BIT RPG ==================== */
  const CHIBI_DASHA_PAL = {
    H: "#231e2e", d: "#332e42", h: "#474159", l: "#6f688a", L: "#9189b0", M: "#522e30",
    s: "#e0a189", S: "#f7c8b0", W: "#ffe4d4", b: "#f49ca8", p: "#df8088", E: "#1e1929",
    e: "#2e5736", g: "#78c76d", w: "#ffffff", C: "#1c2030", c: "#282d40", t: "#3d445e",
    o: "#c8d0e6", r: "#e8586c", x: "#cfd8eb", z: "#f0c765", J: "#222638", k: "#2e3447",
    j: "#475069", u: "#6b7696", U: "#919dbd", v: "#e2eaf7", q: "#d3daec", Q: "#9aa5bf",
    F: "#1b1f2e", f: "#2b3042", y: "#414861", Y: "#5d6687", G: "#252a3b", a: "#454d66"
  };
  const CHIBI_MISHA_PAL = {
    H: "#291812", d: "#452b1f", h: "#6b4633", l: "#96694e", L: "#b88767", M: "#522e30",
    s: "#dc9c7e", S: "#f4c3a6", W: "#ffe0cb", b: "#eb9b98", p: "#c9776b", E: "#241614",
    e: "#4f2e1d", g: "#965e3e", w: "#ffffff", C: "#1a1e2b", c: "#272d40", t: "#3b435e",
    k: "#1f2433", P: "#3a4257", n: "#9ea7ba", m: "#cdd4e2", N: "#edf0f7", J: "#1e2336",
    q: "#cfd6e6", F: "#182030", f: "#283552", y: "#3e5178", Y: "#58709e", z: "#161d30",
    A: "#7c8496", B: "#d2d9e8", D: "#393f4d", u: "#404961", U: "#586482", j: "#2c3245",
    G: "#24293b", a: "#434b66"
  };

  const CHIBI_DASHA_MAPS = {
    down_n: [
      "................................",
      "................................",
      "................................",
      "............HHHHHHHH............",
      "..........HHhhhhhhhhHH..........",
      "........HHhhhhhhhhhhhhHH........",
      ".......HhhllLhhhhhlLLhhhH.......",
      ".......HhllhhhdhhdhhllhhH.......",
      "......HhhhhhhdhhhhdhhhhhhH......",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhshhhhhhshdhhhH......",
      "......HhhdhWsdhshdsWhdhhhH......",
      "......HhhdEEEEsWWsEEEEdhhH......",
      "......HhdsSwEeSWWSwEeSsdhH......",
      "......HhdMSwEeSWWSwEeSMdhH......",
      "......HdhdSeggSWSSeggSdhdH......",
      ".......HdhMSbbSppSbbSMhdH.......",
      ".......HdhdMsSSSSSSsMdhdH.......",
      ".......HddhdMMsSSsMMdhddH.......",
      ".......HddhdddMMMMdddhddH.......",
      ".......HddhddMsSSsMddhddH.......",
      ".......HddhMMsxWWxsMMhddH.......",
      ".......HddMWSCswwsCSWMddH.......",
      ".......HdMWSCCCwCCCCSSMdH.......",
      ".......HMWSCttoctttcCSsMH.......",
      ".......HMWsCcttrttocCsSMH.......",
      ".......MWSM.CccccccC.MSsM.......",
      ".......MWSM.CCCCCCCC.MSsM.......",
      ".......MWsM.MsSWWSsM.MsSM.......",
      ".......MWsM.MsSSsSSM.MSzM.......",
      "......MWsM.JkkkvvkkkJ.MsSM......",
      "......MWSM.JjuukkuujJ.MSsM......",
      "......MSsM.JjuUkkuUjJ.MsSM......",
      ".......MM.JjuUUkkuuujJ.MM.......",
      "..........JjuujJJjuUjJ..........",
      "..........JjuujJJjuUjJ..........",
      "..........JjUUjJJjuujJ..........",
      "..........JjuujJJjUUjJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "...........JjujJJjujJ...........",
      "...........JUUjJJjUUJ...........",
      "...........MWSM..MSsM...........",
      "..........JwwqJ..JqwwJ..........",
      ".........JwwwqJ..JqwwwJ.........",
      ".........JQQQqJ..JqQQQJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    down_w: [
      "................................",
      "................................",
      "................................",
      "...........FFFFFFFFFF...........",
      ".........FFyyYYYYYYyyFF.........",
      "........FffyyyyyyyyyyffF........",
      ".......FffyYYffffffYYyffF.......",
      "......FffyfHHHHHHHHHHfyffF......",
      "......FfyfHhhhlLLlhhhHfyfF......",
      "......FffHhdhhhhhhhhdhHffF......",
      "......FffHdhshhhhhhshdHffF......",
      "......FfyHhWsdhshdsWhdHyfF......",
      "......FfyHEEEEsWWsEEEEHyfF......",
      "......FffhSwEeSWWSwEeShffF......",
      "......FffhSwEeSWWSwEeShffF......",
      "......FffhSeggSWSSeggShffF......",
      ".......FfyMSbbSppSbbSMyfF.......",
      ".......FffyMsSSSSSSsMyffF.......",
      "........FfffMMsSSsMMfffF........",
      ".........FFfyMMMMMMyfFF.........",
      ".........FffyyYYYYyyffF.........",
      ".........FffffyyyyffffF.........",
      "........FffYYfFFFFfYYffF........",
      ".......FffyYffFffFffYyffF.......",
      ".......FffyfFyyFFyyFfyyfF.......",
      ".......FfyfFyyfFFfyyFfyfF.......",
      ".......FffF.FffffffF.FffF.......",
      ".......FfyF.FffyyffF.FyfF.......",
      ".......FffF.FffffffF.FffF.......",
      "......FfyF..JkkvvkkJ..FyfF......",
      "......FGaF.JjuukkuujJ.FaGF......",
      "......FGGF.JjuUkkuUjJ.FGGF......",
      ".......FF..JjuUkkuUjJ..FF.......",
      "..........JjuUUkkuuujJ..........",
      "..........JjuujJJjuUjJ..........",
      "..........JjuujJJjuUjJ..........",
      "..........JjUUjJJjuujJ..........",
      "..........JjuujJJjUUjJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "...........JjujJJjujJ...........",
      "...........JjjjJJjjjJ...........",
      "...........FYYF..FYYF...........",
      "..........FGaaF..FaaGF..........",
      ".........FGaaaF..FaaaGF.........",
      ".........FGGGGF..FGGGGF.........",
      "..........FFFF....FFFF..........",
      "................................"
    ],
    up_n: [
      "................................",
      "................................",
      "................................",
      "............HHHHHHHH............",
      "..........HHhhhhhhhhHH..........",
      "........HHhhhhhhhhhhhhHH........",
      ".......HhhllLLhhhhLLllhhH.......",
      ".......HhllhhhhhhhhhhllhH.......",
      "......HhhhhhhhhhhhhhhhhhhH......",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhhhlhhhlhhdhhhH......",
      "......HhhdhhhhlhhhlhhhdhhH......",
      "......HhhdhhhhlhhhlhhhdhhH......",
      "......HhhdhhhhlhhhlhhhdhhH......",
      "......HhhdhhhhhhhhhhhhdhhH......",
      "......HhdhhhhdhhhhdhhhhdhH......",
      ".......HdhhhhdhhhhdhhhhdH.......",
      ".......HdhhhdhhhhhhdhhhdH.......",
      ".......HddhhdhhhhhhdhhddH.......",
      ".......HddhhdhhhhhhdhhddH.......",
      ".......HddhhdhhhhhhdhhddH.......",
      ".......HddhhddhhhhddhhddH.......",
      ".......HddhhddhhhhddhhddH.......",
      ".......HdMWSHddhhddHSWMdH.......",
      ".......HMWsCHddddddHCsSMH.......",
      ".......HMWsMHddddddHMsSMH.......",
      ".......MWSM.HddHHddH.MSsM.......",
      ".......MWSM..HH..HH..MSsM.......",
      ".......MWsM.MsSSSSsM.MsSM.......",
      ".......MWsM.MsSSSSsM.MSzM.......",
      "......MWsM.JkkkkkkkkJ.MsSM......",
      "......MWSM.JjUukkuUjJ.MSsM......",
      "......MSsM.JjvvkkvvjJ.MsSM......",
      ".......MM.JjvkvkkvkvjJ.MM.......",
      "..........JjUvjJJjvUjJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "...........JjujJJjujJ...........",
      "...........JUUjJJjUUJ...........",
      "...........MWSM..MSsM...........",
      "..........JwwqJ..JqwwJ..........",
      ".........JwwwqJ..JqwwwJ.........",
      ".........JQQQqJ..JqQQQJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    up_w: [
      "................................",
      "................................",
      "................................",
      "...........FFFFFFFFFF...........",
      ".........FFyyYYYYYYyyFF.........",
      "........FffyyyyyyyyyyffF........",
      ".......FffyYYffffffYYyffF.......",
      "......FffyffffffffffffyffF......",
      "......FfyffffffffffffffyfF......",
      "......FfyfyyffffffffyyfyfF......",
      "......FffyyffffffffffyyffF......",
      "......FffffffffffffffffffF......",
      "......FffffffffffffffffffF......",
      "......FffyyffffffffffyyffF......",
      "......FfffyyffffffffyyfffF......",
      "......FffffyyyyyyyyyyffffF......",
      ".......FffffffffffffffffF.......",
      ".......FfffyyyyyyyyyyfffF.......",
      "........FffffffffffffffF........",
      ".........FFfyyyyyyyyfFF.........",
      ".........FffyyYYYYyyffF.........",
      ".........FffffyyyyffffF.........",
      "........FffYYffffffYYffF........",
      ".......FffyYffffffffYyffF.......",
      ".......FffyffyyffyyffyffF.......",
      ".......FfyfFffffffffFfyfF.......",
      ".......FffF.FffyyffF.FffF.......",
      ".......FfyF.FffffffF.FyfF.......",
      ".......FffF.FffffffF.FffF.......",
      "......FfyF..JkkkkkkJ..FyfF......",
      "......FGaF.JjUukkuUjJ.FaGF......",
      "......FGGF.JjvvkkvvjJ.FGGF......",
      ".......FF..JjvvkkvvjJ..FF.......",
      "..........JjvkvkkvkvjJ..........",
      "..........JjUvjJJjvUjJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "...........JjujJJjujJ...........",
      "...........JjjjJJjjjJ...........",
      "...........FYYF..FYYF...........",
      "..........FGaaF..FaaGF..........",
      ".........FGaaaF..FaaaGF.........",
      ".........FGGGGF..FGGGGF.........",
      "..........FFFF....FFFF..........",
      "................................"
    ],
    side_n: [
      "................................",
      "................................",
      "................................",
      "...........HHHHHHHH.............",
      ".........HHhhhhhhhhHH...........",
      "........HhhhhhhhhhhhhH..........",
      ".......HhhllLLhhhhllhhH.........",
      ".......HhllhhhhhhhhhlhhH........",
      "......HhhhhhhhhhhhhhhdhH........",
      "......HhhhhhhhddhhhhhhdhH.......",
      "......HhhhhhhdhhdhhhshdhH.......",
      "......HhhhhhhdhhdhWshddMH.......",
      "......HhhhhhhdhhdhWEEEEWM.......",
      "......HhhhhhdMsSdhSSwEeWM.......",
      "......HhhhhhdMMhdhSSwEeSWM......",
      "......HhhhhhdhhhdhSSeggSM.......",
      ".......HhhhhdhhhdhSbbSppM.......",
      ".......HhhhhdhhhdhMsSSSM........",
      ".......HddhhdhhhdMMsSSM.........",
      ".......Hddhhdhhhd..MMM..........",
      ".......HddhhdhhMssSM............",
      ".......HddhhdhMsSWWSM...........",
      ".......HddhhdCCsSSxwC...........",
      ".......HddhhdCtMWSCtCC..........",
      "........HddhdCcMWSCtotC.........",
      "........HddhdCcMWsCctrC.........",
      "........Hddh.CCMWsCcccC.........",
      ".........HH...CMWSMCCC..........",
      "..............MMWsWSM...........",
      "..............MsMWzSM...........",
      ".............JkkMWsMkJ..........",
      "............JjuuMSsMuJ..........",
      "............JjvUjuMMuJ..........",
      "............JjvuujuuujJ.........",
      "............JkjuujuuujJ.........",
      ".............JjuujuUujJ.........",
      ".............JjuujUUujJ.........",
      ".............JjuujuuujJ.........",
      "..............JjujuuujJ.........",
      "..............JjujuujJ..........",
      "..............JjujuujJ..........",
      "..............JUUjUUjJ..........",
      "...............MWSSsM...........",
      "..............JqwqqwwJ..........",
      "..............JqwwwwwqJ.........",
      "..............JQQQQQQQJ.........",
      "...............JJJJJJJ..........",
      "................................"
    ],
    side_w: [
      "................................",
      "................................",
      "................................",
      "...........FFFFFFFF.............",
      ".........FFyyYYYYyyFF...........",
      "........FffyyyyyyyyffF..........",
      ".......FffyYYffffyyfffF.........",
      ".......FfyfffffffffyHffF........",
      "......FfyfffffffffyhhdhF........",
      "......FfyfffyyffffhhhhdhH.......",
      "......FffffyffffffhhshdhH.......",
      "......FfffffffffffhWshdMH.......",
      "......FfffffffffffhWEEEEWM......",
      "......FffffffyyffhSSwEeWM.......",
      "......FfffffyffffhSSwEeSWM......",
      ".......FffffyffffhSSeggSM.......",
      ".......FfffffffffhSbbSppM.......",
      "........FffffffffyMsSSSM........",
      ".........FfffffffMMsSSM.........",
      "..........FFffffyyMMMMF.........",
      "...........FffyyYYYYyfF.........",
      "...........FffffyyyyffF.........",
      "...........FffYYffffYfF.........",
      "...........FfyYFyyFFyyfF........",
      "...........FfffFyyfFyyfF........",
      "...........FfyfFfffFfffF........",
      "............FffFfyfFyyF.........",
      "............FffFFffFffF.........",
      ".............FffFGaFffF.........",
      ".............JkkFGGFkkJ.........",
      "............JjuuJFFJuuJ.........",
      "............JjvUjuuuujJ.........",
      "............JjvuujuuujJ.........",
      "............JkjuujuuujJ.........",
      ".............JjuujuUujJ.........",
      ".............JjuujUUujJ.........",
      ".............JjuujuuujJ.........",
      "..............JjujuuujJ.........",
      "..............JjujuujJ..........",
      "..............JjujuujJ..........",
      "..............JjujuujJ..........",
      "..............JjjjjjjJ..........",
      "..............FYYYYYYF..........",
      "..............FGaaaaGF..........",
      "..............FGaaaaaGF.........",
      "..............FGGGGGGGF.........",
      "...............FFFFFFF..........",
      "................................"
    ],
    stride1_n: [
      "............JjuuMSsMuJ..........",
      "............JjvUjuMMuJ..........",
      "............JjvuujuuujJ.........",
      "............JkjujJjuuujJ........",
      "...........JkjujJ.JjuUujJ.......",
      "...........JjujJ..JjuUUjJ.......",
      "...........JjujJ...JjuujJ.......",
      "..........JjujJ....JjuujJ.......",
      "..........JjujJ.....JjujJ.......",
      "..........JjujJ.....JjujJ.......",
      "..........JUUjJ.....JUUjJ.......",
      "..........MWsM.......MWSM.......",
      "..........JqwqJ.....JqwqwJ......",
      "..........JqwwwJ....JqwwwwJ.....",
      "..........JQQQQJ....JQQQQQJ.....",
      "...........JJJJ......JJJJJ......",
      "................................"
    ],
    stride2_n: [
      "............JjuujMSsMJ..........",
      "............JjvUjuMMujJ.........",
      "............JjvuujuuujJ.........",
      "............JjuujJkjujJ.........",
      "...........JjuUujJ.JkjujJ.......",
      "...........JjUUujJ.JkjujJ.......",
      "...........JjuujJ...JkjujJ......",
      "..........JjuujJ....JkjujJ......",
      "..........JjujJ......JjujJ......",
      "..........JjujJ......JjujJ......",
      "..........JUUjJ......JUUjJ......",
      "..........MWSM........MsSM......",
      "..........JqwqwJ.....JqwqJ......",
      "..........JqwwwwJ....JqwwwJ.....",
      "..........JQQQQQJ....JQQQQJ.....",
      "...........JJJJJ......JJJJ......",
      "................................"
    ],
    stride1_w: [
      "............JjvUjuuuujJ.........",
      "............JjvuujuuujJ.........",
      "............JkjujJjuuujJ........",
      "...........JkjujJ.JjuUujJ.......",
      "...........JjujJ..JjuUUjJ.......",
      "...........JjujJ...JjuujJ.......",
      "..........JjujJ....JjuujJ.......",
      "..........JjujJ.....JjujJ.......",
      "..........JjujJ.....JjujJ.......",
      "..........JjujJ.....JjujJ.......",
      "..........JjjjJ.....JjjjJ.......",
      "..........FYYYF.....FYYYF.......",
      "..........FGaaGF....FGaaaGF.....",
      "..........FGaaaGF...FGaaaaGF....",
      "..........FGGGGGF...FGGGGGGF....",
      "...........FFFFF.....FFFFFF.....",
      "................................"
    ],
    stride2_w: [
      "............JjvUjuuuujJ.........",
      "............JjvuujuuujJ.........",
      "............JjuujJkjujJ.........",
      "...........JjuUujJ.JkjujJ.......",
      "...........JjUUujJ.JkjujJ.......",
      "...........JjuujJ...JkjujJ......",
      "..........JjuujJ....JkjujJ......",
      "..........JjujJ......JjujJ......",
      "..........JjujJ......JjujJ......",
      "..........JjujJ......JjujJ......",
      "..........JjjjJ......JjjjJ......",
      "..........FYYYF......FYYYF......",
      "..........FGaaaGF....FGaaGF.....",
      "..........FGaaaaGF...FGaaaGF....",
      "..........FGGGGGGF...FGGGGGF....",
      "...........FFFFFF.....FFFFF.....",
      "................................"
    ],
  };

  const CHIBI_MISHA_MAPS = {
    down_n: [
      "................................",
      "...........HHHdHHHHdHH..........",
      ".........HHhhhhhlhhhhHH.........",
      "........HhhhllLhhLllhhhH........",
      ".......HhhllhhhhhhhhllhhH.......",
      "......HhhhhhhdhhhhdhhhhhhH......",
      ".....HhhhhhhdhhhhhhdhhhhhhH.....",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhshhddhhshdhhhH......",
      "......HhhdhWsdhsshdsWhdhhH......",
      "......HhhdSEEEsWWsEEESdhhH......",
      "......HhdsSwEeSWWSwEeSsdhH......",
      "......HhdMSwEeSWWSwEeSMdhH......",
      ".....HhddMSeggSWSSeggSMddhH.....",
      "......HddhMSbSSppSSbSMhddH......",
      ".....HhddhdMsSSSSSSsMdhddhH.....",
      "......HddhddMMsSSsMMddhddH......",
      ".......HddhdddMMMMdddhddH.......",
      "........Hdh..MsSSsM..hdH........",
      "..........CCCMsWWsMCCC..........",
      ".........CctttCCCCtttcC.........",
      "........CcctttckkctttccC........",
      "........CCCCccccccccCCCC........",
      ".......MWSsCcttccttcCsSSM.......",
      ".......MWSMCccttttccCMSsM.......",
      ".......MWSM.CccccccC.MSsM.......",
      ".......MWsM.CccccccC.MsSM.......",
      ".......MCCM.CCCCCCCC.MsSM.......",
      "......MWsM.PnmmnnmmnP.MsSM......",
      "......MWSM.PmNwnnwNmP.MSsM......",
      "......MSsM.PmNwnnwNmP.MsSM......",
      ".......MM.PmNNmnnmNNmP.MM.......",
      "..........PmNNmPPmNNmP..........",
      "..........PmNNmPPmNNmP..........",
      "..........PmNmmPPmmNmP..........",
      "..........PmNmmPPmmNmP..........",
      "..........PmmmmPPmmmmP..........",
      "..........PmmmmPPmmmmP..........",
      "..........PmmnmPPmnmmP..........",
      "..........PmmnmPPmnmmP..........",
      "...........PmnmPPmnmP...........",
      "...........PnnP..PnnP...........",
      "..........JccwJ..JwccJ..........",
      ".........JcttwJ..JwttcJ.........",
      ".........JcwwwJ..JwwwcJ.........",
      ".........JqqwwJ..JwwqqJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    down_w: [
      "................................",
      "...........HHHdHHHHdHH..........",
      ".........HHhhhhhlhhhhHH.........",
      "........HhhhllLhhLllhhhH........",
      ".......HhhllhhhhhhhhllhhH.......",
      "......HhhhhhhdhhhhdhhhhhhH......",
      ".....HhhhhhhdhhhhhhdhhhhhhH.....",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhshhddhhshdhhhH......",
      "......HhhdhWsdhsshdsWhdhhH......",
      "......HhhdSEEEsWWsEEESdhhH......",
      "......HhdsSwEeSWWSwEeSsdhH......",
      "......HhdMSwEeSWWSwEeSMdhH......",
      ".....HhddMSeggSWSSeggSMddhH.....",
      "......HddhMSbSSppSSbSMhddH......",
      ".....HhddhdMsSSSSSSsMdhddhH.....",
      "......HddhddMMsSSsMMddhddH......",
      ".......HddhdddMMMMdddhddH.......",
      "........Hdh.FFFFFFFF.hdH........",
      ".........FFADABADBADAFF.........",
      "........FFFBADABADBDAFFF........",
      "........FfFFFFFFFABDFffF........",
      ".......FfyYYffzFfBDAfYyfF.......",
      ".......FffFfffzFfADBFfffF.......",
      ".......FfyFyyyzFfFFfFyyfF.......",
      ".......FffF.FffzzffF.FffF.......",
      ".......FfyF.FyyyyyyF.FyfF.......",
      ".......FffF.FffzzffF.FffF.......",
      "......FfyF.JjuujjuujJ.FyfF......",
      "......FGaF.JjuUjjUujJ.FaGF......",
      "......FGGF.JjuUjjUujJ.FGGF......",
      ".......FF.JjuUUjjUUujJ.FF.......",
      "..........JjuujJJjuujJ..........",
      "..........JjuUjJJjUujJ..........",
      "..........JjuUjJJjUujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjujjJJjjujJ..........",
      "..........JjujjJJjjujJ..........",
      "...........JjujJJjujJ...........",
      "...........JjjJ..JjjJ...........",
      "..........JGaaJ..JaaGJ..........",
      ".........JGaaaJ..JaaaGJ.........",
      ".........JGGGGJ..JGGGGJ.........",
      ".........JqqqqJ..JqqqqJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    up_n: [
      "................................",
      "...........HHHdHHHHdHH..........",
      ".........HHhhhhhlhhhhHH.........",
      "........HhhhllLhhLllhhhH........",
      ".......HhhllhhhhhhhhllhhH.......",
      "......HhhhhhhhhhhhhhhhhhhH......",
      ".....HhhhhhhhhdhhhhdhhhhhhH.....",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhhhlhhhlhhdhhhH......",
      "......HhhdhhhhhhhhhhhhdhhH......",
      "......HhhdhhhhdhhdhhhhdhhH......",
      "......HhdhhhhdhhhhdhhhhdhH......",
      "......HhdhhhdhhhhhhdhhhdhH......",
      ".....HhddhhdhhhhhhhhdhhddhH.....",
      "......HddhdhhdhhhhdhhdhddH......",
      ".....HhddhddhdhhhhdhddhddhH.....",
      "......HddhddddhhhhddddhddH......",
      ".......HddhddddddddddhddH.......",
      "........HdhhHddddddHhhdH........",
      "..........CCCHHHHHHCCC..........",
      ".........CctttcccctttcC.........",
      "........CcctttckkctttccC........",
      "........CCCCccccccccCCCC........",
      ".......MWSsCccccccccCsSSM.......",
      ".......MWSMCccccccccCMSsM.......",
      ".......MWSM.CccccccC.MSsM.......",
      ".......MWsM.CccccccC.MsSM.......",
      ".......MCCM.CCCCCCCC.MsSM.......",
      "......MWsM.PnmmnnmmnP.MsSM......",
      "......MWSM.PmNmnnmNmP.MSsM......",
      "......MSsM.PmNmnnmNmP.MsSM......",
      ".......MM.PmNNmnnmNNmP.MM.......",
      "..........PmNNmPPmNNmP..........",
      "..........PmNNmPPmNNmP..........",
      "..........PmNmmPPmmNmP..........",
      "..........PmNmmPPmmNmP..........",
      "..........PmmmmPPmmmmP..........",
      "..........PmmmmPPmmmmP..........",
      "..........PmmnmPPmnmmP..........",
      "..........PmmnmPPmnmmP..........",
      "...........PmnmPPmnmP...........",
      "...........PnnP..PnnP...........",
      "..........JccwJ..JwccJ..........",
      ".........JcttwJ..JwttcJ.........",
      ".........JcwwwJ..JwwwcJ.........",
      ".........JqqwwJ..JwwqqJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    up_w: [
      "................................",
      "...........HHHdHHHHdHH..........",
      ".........HHhhhhhlhhhhHH.........",
      "........HhhhllLhhLllhhhH........",
      ".......HhhllhhhhhhhhllhhH.......",
      "......HhhhhhhhhhhhhhhhhhhH......",
      ".....HhhhhhhhhdhhhhdhhhhhhH.....",
      "......HhhhhdhhhhhhhhdhhhhH......",
      "......HhhhdhhhlhhhlhhdhhhH......",
      "......HhhdhhhhhhhhhhhhdhhH......",
      "......HhhdhhhhdhhdhhhhdhhH......",
      "......HhdhhhhdhhhhdhhhhdhH......",
      "......HhdhhhdhhhhhhdhhhdhH......",
      ".....HhddhhdhhhhhhhhdhhddhH.....",
      "......HddhdhhdhhhhdhhdhddH......",
      ".....HhddhddhdhhhhdhddhddhH.....",
      "......HddhddddhhhhddddhddH......",
      ".......HddhddddddddddhddH.......",
      "........HdhhHddddddHhhdH........",
      ".........FFADABADBADAFF.........",
      "........FFFBADABADBDAFFF........",
      "........FfFFFFFFFFFFFFfF........",
      ".......FfyYYYffffffYYyffF.......",
      ".......FffFffffffffffFffF.......",
      ".......FfyFyyyyyyyyyyFyfF.......",
      ".......FffF.FffffffF.FffF.......",
      ".......FfyF.FyyyyyyF.FyfF.......",
      ".......FffF.FffffffF.FffF.......",
      "......FfyF.JjuujjuujJ.FyfF......",
      "......FGaF.JjuUjjUujJ.FaGF......",
      "......FGGF.JjuUjjUujJ.FGGF......",
      ".......FF.JjuUUjjUUujJ.FF.......",
      "..........JjuujJJjuujJ..........",
      "..........JjuUjJJjUujJ..........",
      "..........JjuUjJJjUujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjuujJJjuujJ..........",
      "..........JjujjJJjjujJ..........",
      "..........JjujjJJjjujJ..........",
      "...........JjujJJjujJ...........",
      "...........JjjJ..JjjJ...........",
      "..........JGaaJ..JaaGJ..........",
      ".........JGaaaJ..JaaaGJ.........",
      ".........JGGGGJ..JGGGGJ.........",
      ".........JqqqqJ..JqqqqJ.........",
      "..........JJJJ....JJJJ..........",
      "................................"
    ],
    side_n: [
      "................................",
      "..........HHHdHHHHdH............",
      "........HHhhhhhlhhhhH...........",
      ".......HhhhhllLhhLlhhH..........",
      "......HhhhllhhhhhhhhhhH.........",
      ".....HhhhhhhhhhhhhhhhhhH........",
      ".....HhhhhhhhhhhhhhhhdhH........",
      ".....HhhhhhhhdhhhhhhshdhH.......",
      "......HhhhhhdhhdhhhWshdhH.......",
      "......HhhhhdhhdhWWshddMH........",
      ".....HhddhhdhhdhWWSEEEWM........",
      "......HddhhdMsSdhSSwEeWM........",
      "......HddhhdMMhdhSSwEeSWM.......",
      ".....HhddhhdhhhdhSSeggSM........",
      "......HddhhdhhhdhSbSSppM........",
      ".....HhddhdhhhhdhMsSSSM.........",
      "......HddhdhhhdMMsSSSM..........",
      ".......Hdh.HHHd..MMMM...........",
      ".............MsSSsM.............",
      "............CCsWWsCC............",
      "...........CctCCCCttcC..........",
      "...........CctCCCCtttcC.........",
      "...........CcMWSsCCttcC.........",
      "...........CcMWSMcctcC..........",
      "............CMWSMccccC..........",
      "............CMWSMccccC..........",
      "............CMCCMcccC...........",
      "............CMWsMCCCC...........",
      "............PnMWsMnP............",
      "...........PmNMSsMmwP...........",
      "...........PmNNMMmNmwP..........",
      "...........PmNNmmmNNmP..........",
      "...........PmnNmmmNNmP..........",
      "............PmnmmmNNmP..........",
      "............PmnmmmNmmP..........",
      "............PmnmmmmmmP..........",
      ".............PmnmmmmmP..........",
      ".............PmnmmnmmP..........",
      ".............PmnmmnmP...........",
      ".............PmnmmnmP...........",
      "..............PmnmnmP...........",
      "..............PnnnnnP...........",
      ".............JccwwccJ...........",
      ".............JcttwwwcJ..........",
      ".............JcwwwwwwJ..........",
      ".............JqqqwwwwJ..........",
      "..............JJJJJJJ...........",
      "................................"
    ],
    side_w: [
      "................................",
      "..........HHHdHHHHdH............",
      "........HHhhhhhlhhhhH...........",
      ".......HhhhhllLhhLlhhH..........",
      "......HhhhllhhhhhhhhhhH.........",
      ".....HhhhhhhhhhhhhhhhhhH........",
      ".....HhhhhhhhhhhhhhhhdhH........",
      ".....HhhhhhhhdhhhhhhshdhH.......",
      "......HhhhhhdhhdhhhWshdhH.......",
      "......HhhhhdhhdhWWshddMH........",
      ".....HhddhhdhhdhWWSEEEWM........",
      "......HddhhdMsSdhSSwEeWM........",
      "......HddhhdMMhdhSSwEeSWM.......",
      ".....HhddhhdhhhdhSSeggSM........",
      "......HddhhdhhhdhSbSSppM........",
      ".....HhddhdhhhhdhMsSSSM.........",
      "......HddhdhhhdMMsSSSM..........",
      ".......Hdh.HHHd..MMMM...........",
      "............FFFFFFFF............",
      "...........FFADABADAF...........",
      "...........FFBADABADF...........",
      "...........FfFFFFFABDF..........",
      "...........FfyFFFfBDAfF.........",
      "...........FffFyyFADBfF.........",
      "...........FfyFyyFFFffF.........",
      "............FfFffFyyyF..........",
      "............FfFGaFfffF..........",
      "............FFFGGFFFF...........",
      "............JjuFFjuJ............",
      "...........JjuUjuUUuJ...........",
      "...........JjuUjuUUujJ..........",
      "...........JjuujuuUujJ..........",
      "...........JjjuujuUujJ..........",
      "............JjuujuuujJ..........",
      "............JjuujuuujJ..........",
      "............JjuujuuujJ..........",
      ".............JjujuuujJ..........",
      ".............JjujuujJ...........",
      ".............JjujuujJ...........",
      ".............JjujuujJ...........",
      "..............JjujujJ...........",
      "..............JjjjjjJ...........",
      ".............JGaaaaGJ...........",
      ".............JGaaaaaGJ..........",
      ".............JGGGGGGGJ..........",
      ".............JqqqqqqqJ..........",
      "..............JJJJJJJ...........",
      "................................"
    ],
    stride1_n: [
      "...........PmNNmmmNNmP..........",
      "...........PmnNmPmNNmP..........",
      "..........PmnmmP.PmNNmP.........",
      "..........PmnmP...PmNmP.........",
      ".........PmnmP....PmmmmP........",
      ".........PmnmP.....PmmmP........",
      ".........PmnmP.....PmnmP........",
      "........PmnnmP......PmnmP.......",
      "........PmnnmP......PmnmP.......",
      "........PmnnmP......PmnmP.......",
      "........PnnnnP......PnnnnP......",
      "........JccwcJ......JccwcJ......",
      "........JctwwcJ.....JctwwcJ.....",
      "........JcwwwwJ.....JcwwwwJ.....",
      "........JqqwwwJ.....JqqwwwJ.....",
      ".........JJJJJ.......JJJJJ......",
      "................................"
    ],
    stride2_n: [
      "...........PmNNmmmNNmP..........",
      "...........PmNNmPmnnmP..........",
      "..........PmNNmP.PmnnmP.........",
      "..........PmNmP...PmnnmP........",
      ".........PmmmmP...PmnnmP........",
      ".........PmmmmP....PmnnmP.......",
      ".........PmmnmP....PmnnmP.......",
      "........PmnmP.......PmnnmP......",
      "........PmnmP.......PmnnmP......",
      "........PmnmP.......PmnnmP......",
      "........PnnnnP......PnnnnP......",
      "........JccwcJ......JccwcJ......",
      "........JctwwcJ.....JctwwcJ.....",
      "........JcwwwwJ.....JcwwwwJ.....",
      "........JqqwwwJ.....JqqwwwJ.....",
      ".........JJJJJ.......JJJJJ......",
      "................................"
    ],
    stride1_w: [
      "...........JjuujuuUujJ..........",
      "...........JjjuJjuuUjJ..........",
      "..........JjjujJ.JjuUjJ.........",
      "..........JjjuJ...JjuujJ........",
      ".........JjjujJ...JjuujJ........",
      ".........JjjujJ....JjuujJ.......",
      ".........JjjujJ....JjujJ........",
      "........JjjujJ......JjujJ.......",
      "........JjjujJ......JjujJ.......",
      "........JjjujJ......JjujJ.......",
      "........JjjjjJ......JjjjjJ......",
      "........JGaaGJ......JGaaGJ......",
      "........JGaaaGJ.....JGaaaGJ.....",
      "........JGGGGGJ.....JGGGGGJ.....",
      "........JqqqqqJ.....JqqqqqJ.....",
      ".........JJJJJ.......JJJJJ......",
      "................................"
    ],
    stride2_w: [
      "...........JjuujuuUujJ..........",
      "...........JjuUjJjjujJ..........",
      "..........JjuUjJ.JjjujJ.........",
      "..........JjuujJ..JjjujJ........",
      ".........JjuujJ...JjjujJ........",
      ".........JjuujJ....JjjujJ.......",
      ".........JjujJ.....JjjujJ.......",
      "........JjujJ.......JjjujJ......",
      "........JjujJ.......JjjujJ......",
      "........JjujJ.......JjjujJ......",
      "........JjjjjJ......JjjjjJ......",
      "........JGaaGJ......JGaaGJ......",
      "........JGaaaGJ.....JGaaaGJ.....",
      "........JGGGGGJ.....JGGGGGJ.....",
      "........JqqqqqJ.....JqqqqqJ.....",
      ".........JJJJJ.......JJJJJ......",
      "................................"
    ],
  };

  function renderAsciiGridToCanvas(w, h, rows, pal) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    for (let y = 0; y < h && y < rows.length; y++) {
      const row = rows[y];
      let x = 0;
      while (x < w && x < row.length) {
        const ch = row[x];
        if (ch === ".") {
          x++;
          continue;
        }
        let end = x + 1;
        while (end < w && end < row.length && row[end] === ch) end++;
        const col = pal[ch];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, end - x, 1);
        }
        x = end;
      }
    }
    return c;
  }

  function applyFrontBackWalkStep(rows, frame) {
    const empty16 = "................";
    const leftH = new Array(48);
    const rightH = new Array(48);
    for (let i = 0; i < 48; i++) {
      leftH[i] = rows[i].slice(0, 16);
      rightH[i] = rows[i].slice(16, 32);
    }
    function stepDown(h) {
      const out = [empty16];
      for (let i = 0; i < 38; i++) out.push(h[i]);
      out.push(h[38]);
      for (let i = 38; i < 46; i++) out.push(h[i]);
      return out;
    }
    function stepUp(h) {
      const out = [empty16];
      for (let i = 0; i < 38; i++) out.push(h[i]);
      for (let i = 39; i < 48; i++) out.push(h[i]);
      return out;
    }
    const lh = frame === 1 ? stepDown(leftH) : stepUp(leftH);
    const rh = frame === 1 ? stepUp(rightH) : stepDown(rightH);
    const merged = new Array(48);
    for (let i = 0; i < 48; i++) merged[i] = lh[i] + rh[i];
    return merged;
  }

  function buildChibiDashaSprite(dir, frame, winter, blink) {
    const suf = winter ? "w" : "n";
    const base = CHIBI_DASHA_MAPS[`${dir}_${suf}`] || CHIBI_DASHA_MAPS[`down_${suf}`];
    let rows = base.slice();
    if (blink && dir === "down") {
      rows[12] = rows[12].slice(0, 10) + "SSSSsWWsSSSS" + rows[12].slice(22);
      rows[13] = rows[13].slice(0, 10) + "SSSSSWWSSSSS" + rows[13].slice(22);
      rows[14] = rows[14].slice(0, 10) + "SEEEsWWsEEES" + rows[14].slice(22);
      rows[15] = rows[15].slice(0, 10) + "ESSSSWSSSSSE" + rows[15].slice(22);
    } else if (blink && dir === "side") {
      rows[12] = rows[12].slice(0, 19) + "WSSSSW" + rows[12].slice(25);
      rows[13] = rows[13].slice(0, 19) + "SSSSSW" + rows[13].slice(25);
      rows[14] = rows[14].slice(0, 19) + "SEEEES" + rows[14].slice(25);
      rows[15] = rows[15].slice(0, 19) + "ESSSSS" + rows[15].slice(25);
    }
    if (frame === 1 || frame === 2) {
      if (dir === "side") {
        const sl = CHIBI_DASHA_MAPS[`stride${frame}_${suf}`];
        rows = ["................................"].concat(rows.slice(0, 30), sl);
      } else {
        rows = applyFrontBackWalkStep(rows, frame);
      }
    }
    return renderAsciiGridToCanvas(32, 48, rows, CHIBI_DASHA_PAL);
  }

  function buildChibiMishaSprite(dir, frame, winter, blink) {
    const suf = winter ? "w" : "n";
    const base = CHIBI_MISHA_MAPS[`${dir}_${suf}`] || CHIBI_MISHA_MAPS[`down_${suf}`];
    let rows = base.slice();
    if (blink && dir === "down") {
      rows[10] = rows[10].slice(0, 10) + "SSSSsWWsSSSS" + rows[10].slice(22);
      rows[11] = rows[11].slice(0, 10) + "SSSSSWWSSSSS" + rows[11].slice(22);
      rows[12] = rows[12].slice(0, 10) + "SEEEsWWsEEES" + rows[12].slice(22);
      rows[13] = rows[13].slice(0, 10) + "SSSSSSSSSSSS" + rows[13].slice(22);
    } else if (blink && dir === "side") {
      rows[10] = rows[10].slice(0, 19) + "WSSSSW" + rows[10].slice(25);
      rows[11] = rows[11].slice(0, 19) + "SSSSSW" + rows[11].slice(25);
      rows[12] = rows[12].slice(0, 19) + "SSEEEW" + rows[12].slice(25);
      rows[13] = rows[13].slice(0, 19) + "SSSSSS" + rows[13].slice(25);
    }
    if (frame === 1 || frame === 2) {
      if (dir === "side") {
        const sl = CHIBI_MISHA_MAPS[`stride${frame}_${suf}`];
        rows = ["................................"].concat(rows.slice(0, 30), sl);
      } else {
        rows = applyFrontBackWalkStep(rows, frame);
      }
    }
    return renderAsciiGridToCanvas(32, 48, rows, CHIBI_MISHA_PAL);
  }

  function buildMishaSprite(dir, frame, winter, blink) {
    return currentCharStyle === "alt"
      ? buildChibiMishaSprite(dir, frame, winter, blink)
      : buildClassicMishaSprite(dir, frame, winter, blink);
  }

  function buildDashaSprite(dir, frame, winter, blink) {
    return currentCharStyle === "alt"
      ? buildChibiDashaSprite(dir, frame, winter, blink)
      : buildClassicDashaSprite(dir, frame, winter, blink);
  }

  function getCharacterCanvas(who, dir, frame, winter, blink) {
    const d = dir === "up" ? "up" : (dir === "left" || dir === "right" || dir === "side") ? "side" : "down";
    const f = (frame || 0) % 3;
    const b = blink ? "b" : "o";
    const key = `${currentCharStyle}_${who}_${d}_${f}_${winter ? "w" : "n"}_${b}`;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const canvas = who === "misha"
      ? buildMishaSprite(d, f, !!winter, !!blink)
      : buildDashaSprite(d, f, !!winter, !!blink);
    spriteCache.set(key, canvas);
    return canvas;
  }

  function drawCharacter(ctx, who, x, y, scale, frame, winter, flipX, dir) {
    const d = dir || "down";
    const useFlip = d === "left" ? true : d === "right" ? false : !!flipX;
    const now = performance.now();
    const blinkCycle = (now + (who === "misha" ? 1300 : 0)) % 4200;
    const blink = (frame || 0) === 0 && blinkCycle < 140;
    const spr = getCharacterCanvas(who, d, frame || 0, !!winter, blink);
    const w = Math.round(16 * scale);
    const h = Math.round(24 * scale);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (useFlip) {
      ctx.translate(Math.round(x + w), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(spr, 0, 0, w, h);
    } else {
      ctx.drawImage(spr, Math.round(x), Math.round(y), w, h);
    }
    ctx.restore();
  }

  function getCoupleDataURL(frame, winter) {
    const f = (frame || 0) % 3;
    const key = `couple_16bit_${currentCharStyle}_${f}_${winter ? "w" : "n"}`;
    if (dataUrlCache.has(key)) return dataUrlCache.get(key);
    const scale = currentCharStyle === "alt" ? 4 : 3;
    const c = document.createElement("canvas");
    c.width = 30 * scale;
    c.height = 25 * scale;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "rgba(20, 16, 22, 0.22)";
    ctx.fillRect(4 * scale, 23 * scale, 22 * scale, 2 * scale);
    drawCharacter(ctx, "dasha", 1 * scale, 1 * scale, scale, f, winter, false);
    drawCharacter(ctx, "misha", 13 * scale, 0, scale, (f + 1) % 3, winter, false);
    drawPixelHeart(ctx, 13 * scale, 1 * scale, 2, "#ff4d6d", "#ff99ac");
    const url = c.toDataURL("image/png");
    dataUrlCache.set(key, url);
    return url;
  }

  function drawPixelHeart(ctx, x, y, s, fill, highlight) {
    const rows = [
      ".XX.XX.",
      "XHXXXxX",
      "XXXXXXX",
      ".XXXXX.",
      "..XXX..",
      "...X...",
    ];
    const step = Math.max(1, Math.round(s));
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length; col++) {
        const ch = rows[r][col];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "H" ? (highlight || "#ffd0d9") : ch === "x" ? "#c9184a" : (fill || "#ff4d6d");
        ctx.fillRect(Math.round(x + col * step), Math.round(y + r * step), step, step);
      }
    }
  }

  /* ==================== ПИКСЕЛЬНЫЕ ПРИМИТИВЫ (0 ВЕКТОРОВ, 0 КУБИКОВ!) ==================== */
  function pxHelper(ctx, ox, oy, s) {
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(ox / step) * step;
    const by = Math.round(oy / step) * step;
    return (dx, dy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(bx + Math.round(dx) * step, by + Math.round(dy) * step, Math.round(w) * step, Math.round(h) * step);
    };
  }

  function drawPixelOval(px, cx, cy, rx, ry, col) {
    for (let dy = -ry; dy <= ry; dy++) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.25))));
      if (span >= 0) px(cx - span, cy + dy, span * 2 + 1, 1, col);
    }
  }

  function drawPixelDitherHalo(px, cx, cy, rx, ry, colInner, colOuter) {
    for (let dy = -ry; dy <= ry; dy += 2) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.25))));
      for (let dx = -span; dx <= span; dx += 2) {
        const d = Math.hypot(dx / rx, dy / ry);
        if (d < 0.55) {
          px(cx + dx, cy + dy, 2, 2, colInner);
        } else if (d < 0.98 && ((dx + dy) & 2) === 0) {
          px(cx + dx, cy + dy, 1, 1, colOuter);
        }
      }
    }
  }

  /* ==================== 16-БИТНАЯ ПРИРОДА В СТИЛЕ STARDEW VALLEY ==================== */
  function drawPineTree(ctx, x, y, s, season) {
    const palettes = {
      winter: { out: "#1e323d", trunkOut: "#362018", trunk: "#66402b", trunkHi: "#8a5a3c", deep: "#1c453c", mid: "#2a6354", light: "#42856f", hi: "#5ea38a", snow: "#e6f0fc", snowHi: "#ffffff", snowSh: "#b7cee8" },
      spring: { out: "#1e3824", trunkOut: "#3b2316", trunk: "#70472e", trunkHi: "#946342", deep: "#265e33", mid: "#3d8247", light: "#64ab5c", hi: "#8fd175", snow: "#ffc4d8", snowHi: "#ffe6ef", snowSh: "#e095b0" },
      summer: { out: "#18331e", trunkOut: "#3b2316", trunk: "#6b432a", trunkHi: "#8f5e3c", deep: "#1e522c", mid: "#2f753d", light: "#4da152", hi: "#78c96b", snow: null, snowHi: null, snowSh: null },
      autumn: { out: "#3d1e14", trunkOut: "#361e14", trunk: "#633c26", trunkHi: "#855436", deep: "#853118", mid: "#bd5324", light: "#e38c30", hi: "#f7be4a", snow: "#f5c84c", snowHi: "#ffe885", snowSh: "#cc972b" },
    };
    const p = palettes[season] || palettes.winter;
    const px = pxHelper(ctx, x, y, s);

    // Мягкая тень Stardew Valley (смещена чуть вправо-вниз)
    drawPixelOval(px, 2, 2, 13, 4, "rgba(30, 20, 40, 0.25)");
    if (!season || season === "winter") {
      drawPixelOval(px, 0, 1, 8, 2, "#d8e6f7");
      px(-5, 0, 10, 1, "#f5faff");
    }

    // Ствол с корнями и бликом коры слева
    px(-4, -5, 8, 7, p.trunkOut);
    px(-5, 0, 10, 2, p.trunkOut);
    px(-3, -5, 6, 6, p.trunk);
    px(-4, 0, 8, 1, p.trunk);
    px(-2, -4, 2, 5, p.trunkHi);

    // 5 пышных ярусов еловых лап с тёплой подсветкой сверху-слева
    const tiers = [
      { ty: -4, hw: 14, h: 7 },
      { ty: -10, hw: 12, h: 7 },
      { ty: -16, hw: 10, h: 7 },
      { ty: -22, hw: 7, h: 6 },
      { ty: -27, hw: 4, h: 5 },
    ];
    tiers.forEach((tr) => {
      for (let row = 0; row < tr.h; row++) {
        const w = Math.max(1, tr.hw - Math.floor((row * tr.hw) / (tr.h + 1)));
        const ry = tr.ty - row;
        px(-w - 1, ry, w * 2 + 2, 1, p.out);
        px(-w, ry, w * 2, 1, row < 2 ? p.deep : row < 4 ? p.mid : p.light);
        // Свет сверху-слева
        if (row >= 2 && w > 2) px(-w + 1, ry, Math.max(1, Math.floor(w * 0.7)), 1, row >= 4 ? p.hi : p.light);
      }
      // Органичные свисающие зубцы лап
      px(-tr.hw + 1, tr.ty + 1, 3, 1, p.out);
      px(-tr.hw + 2, tr.ty, 2, 1, p.deep);
      px(tr.hw - 4, tr.ty + 1, 3, 1, p.out);
      px(tr.hw - 3, tr.ty, 2, 1, p.deep);
      px(-Math.floor(tr.hw / 2), tr.ty + 1, 3, 1, p.deep);
      px(Math.floor(tr.hw / 2) - 2, tr.ty + 1, 3, 1, p.deep);
      // Кластеры иголок
      px(-tr.hw + 3, tr.ty - 2, 3, 2, p.hi);
      px(1, tr.ty - 3, 2, 2, p.light);
      if (p.snow) {
        const sw = Math.max(2, Math.floor(tr.hw * 0.72));
        px(-tr.hw + 1, tr.ty - tr.h + 2, sw, 2, p.snowSh);
        px(-tr.hw + 2, tr.ty - tr.h + 1, sw - 1, 1, p.snow);
        px(-tr.hw + 3, tr.ty - tr.h + 1, Math.max(1, sw - 3), 1, p.snowHi);
        px(tr.hw - sw, tr.ty - tr.h + 2, sw - 1, 2, p.snowSh);
        px(tr.hw - sw + 1, tr.ty - tr.h + 1, Math.max(1, sw - 2), 1, p.snow);
      }
    });
    px(-1, -33, 2, 2, p.out);
    px(-1, -32, 2, 2, p.hi);
    if (p.snowHi) px(-1, -33, 2, 1, p.snowHi);
  }

  function drawBirchTree(ctx, x, y, s, t, season) {
    // 16-битная марийская берёза в стиле Stardew Valley для всех 4 времён года!
    const st = season || "winter";
    const px = pxHelper(ctx, x, y, s);
    const sway = Math.round(Math.sin((t || 0) * 1.5 + x * 0.03) * 0.5);

    const palettes = {
      winter: { out: "#374d6e", deep: "#6381ab", mid: "#94b4db", light: "#d6e8fb", hi: "#ffffff", twig: "#8faed4" },
      spring: { out: "#26471f", deep: "#438534", mid: "#6dbf4b", light: "#a1e06c", hi: "#d2f598", twig: "#6dbf4b" },
      summer: { out: "#1e401d", deep: "#2e6e30", mid: "#4ca142", light: "#7cc95c", hi: "#b2e67c", twig: "#4ca142" },
      autumn: { out: "#543514", deep: "#b5741f", mid: "#e3a62b", light: "#f7cf48", hi: "#fff08c", twig: "#e3a62b" },
    };
    const cp = palettes[st] || palettes.winter;

    drawPixelOval(px, 2, 2, 12, 4, "rgba(30, 20, 40, 0.24)");
    if (st === "winter") {
      drawPixelOval(px, 0, 1, 7, 2, "#dceaf9");
      px(-4, 0, 8, 1, "#f7fbff");
    }

    // Стройный белый берёзовый ствол с корнями и чёрными чечевичками
    px(-4, -1, 8, 3, "#303847");
    px(-3, -18, 6, 20, "#303847");
    px(-2, -18, 4, 19, "#f0f3f7");
    px(-3, 0, 6, 1, "#e2e8f0");
    px(1, -18, 1, 19, "#c4d0e0");
    px(-2, -15, 2, 1, "#333947");
    px(0, -11, 2, 1, "#333947");
    px(-2, -7, 3, 1, "#333947");
    px(0, -3, 2, 1, "#333947");
    px(-2, 0, 2, 1, "#333947");

    // Веточки
    px(-6 + sway, -21, 4, 1, "#455269");
    px(3 + sway, -22, 4, 1, "#455269");

    // Пышная берёзовая крона с мягким цветным контуром (4 оттенка)
    const puffs = [
      { cx: -9 + sway, cy: -22, rx: 5, ry: 4 },
      { cx: 9 + sway, cy: -22, rx: 5, ry: 4 },
      { cx: -6 + sway, cy: -28, rx: 6, ry: 5 },
      { cx: 6 + sway, cy: -28, rx: 6, ry: 5 },
      { cx: 0 + sway, cy: -32, rx: 7, ry: 5 },
      { cx: 0 + sway, cy: -24, rx: 9, ry: 5 },
    ];
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx + 1, pf.ry + 1, cp.out));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy + 1, pf.rx, pf.ry - 1, cp.deep));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx - 1, pf.ry - 1, cp.mid));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx - 1, pf.cy - 2, Math.max(2, pf.rx - 2), Math.max(1, pf.ry - 2), cp.light));
    px(-7 + sway, -30, 3, 2, cp.hi);
    px(-2 + sway, -34, 5, 2, cp.hi);
    px(4 + sway, -29, 3, 1, cp.hi);
    px(-10 + sway, -24, 2, 1, cp.hi);
    // Свисающие плакучие веточки берёзы
    px(-12 + sway, -18, 1, 4, cp.twig);
    px(-7 + sway, -17, 1, 4, cp.light);
    px(7 + sway, -17, 1, 4, cp.light);
    px(11 + sway, -18, 1, 4, cp.twig);
  }

  function drawCottage(ctx, x, y, s, winter) {
    const px = pxHelper(ctx, x, y, s);
    px(-14, -14, 28, 16, "#5a4235");
    px(-14, -14, 28, 2, "#3f2c22");
    px(-17, -18, 34, 4, "#3b2429");
    px(-14, -22, 28, 4, "#4b2d34");
    px(-10, -25, 20, 3, "#5a373f");
    if (winter) {
      px(-17, -19, 34, 2, "#eef4ff");
      px(-14, -23, 28, 2, "#dce8ff");
      px(-10, -26, 20, 2, "#eef4ff");
    }
    px(6, -28, 4, 6, "#6f5650");
    if (winter) px(6, -29, 4, 2, "#eef4ff");
    px(-3, -7, 6, 9, "#36221b");
    px(1, -3, 1, 1, "#f2c54b");
    px(-11, -10, 5, 5, "#2b1d17");
    px(-10, -9, 3, 3, "#ffd966");
    px(6, -10, 5, 5, "#2b1d17");
    px(7, -9, 3, 3, "#ffd966");
  }

  function drawStreetlamp(ctx, x, y, s, flicker) {
    const px = pxHelper(ctx, x, y, s);
    const isLit = flicker !== false && (flicker === undefined || flicker >= 0);
    const bright = (flicker || 0) > 0.45;
    if (isLit) {
      // Пиксельный дизеринг тёплого света (0 размытых градиентов!)
      drawPixelDitherHalo(
        px, 0, -24, 15, 13,
        bright ? "rgba(255, 226, 132, 0.24)" : "rgba(255, 220, 120, 0.18)",
        "rgba(255, 204, 96, 0.22)"
      );
      drawPixelDitherHalo(
        px, 0, 2, 13, 5,
        "rgba(255, 224, 135, 0.22)",
        "rgba(255, 210, 110, 0.18)"
      );
    }
    // Основание + кованый столб
    px(-3, 0, 6, 2, "#141822");
    px(-2, -2, 4, 3, "#232a3b");
    px(-1, -24, 2, 23, "#1a202e");
    px(0, -23, 1, 21, "#354059"); // ребро света
    // Фонарный плафон + кованый завиток
    px(-3, -22, 6, 1, "#141822");
    px(-3, -27, 6, 5, "#141822");
    px(-2, -26, 4, 4, isLit ? "#ffdc75" : "#4b5568");
    px(-1, -25, 2, 2, isLit ? "#fff9db" : "#6f7d94");
    px(-4, -28, 8, 2, "#1f2536");
    px(-3, -29, 6, 1, "#eef6ff");
    px(-2, -30, 4, 1, "#ffffff");
    px(3, -26, 1, 2, "#c2e4ff"); // сосулька!
  }

  function drawBrickNeighbor(ctx, x, y, s) {
    // Настоящее 16-битное краснокирпичное здание с текстурой кирпичей, снегом, сосульками и трубой!
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 29, 4, "rgba(22, 34, 58, 0.28)");

    // Контур и кирпичная кладка
    px(-26, -30, 52, 31, "#1f2538");
    px(-25, -29, 50, 29, "#8a3a2e");
    px(-25, -29, 50, 2, "#a34a3c");
    px(-25, -3, 50, 3, "#494d59"); // цоколь
    // Текстура отдельных кирпичиков (шахматная кладка!)
    for (let by = -27; by <= -5; by += 3) {
      const off = ((by + 30) % 6 === 0) ? 0 : 2;
      for (let bx = -24 + off; bx < 24; bx += 5) {
        px(bx, by, 3, 2, ((bx + by) % 4 === 0) ? "#9e4638" : "#783026");
      }
    }

    // Двускатная заснеженная крыша + фронтон + труба
    px(12, -41, 6, 9, "#1f2538");
    px(13, -40, 4, 8, "#703229");
    px(12, -42, 6, 2, "#eef6ff");
    // Пышный дымок из трубы
    px(15, -45, 2, 2, "rgba(235, 244, 255, 0.7)");
    px(17, -48, 3, 2, "rgba(235, 244, 255, 0.45)");

    px(-28, -32, 56, 4, "#2c303d");
    px(-28, -34, 56, 3, "#ddeafa");
    px(-26, -35, 52, 2, "#f7fbff");
    // Сосульки вдоль карниза
    [-22, -13, -4, 7, 19].forEach((ix, i) => {
      px(ix, -29, 1, 2 + (i % 2), "#cbe8ff");
    });

    // Центральный фронтон
    px(-11, -38, 22, 7, "#1f2538");
    px(-10, -37, 20, 6, "#8a3a2e");
    px(-12, -39, 24, 2, "#eef6ff");
    px(-9, -40, 18, 2, "#ffffff");
    px(-2, -35, 4, 3, "#ffd97d"); // чердачное окошко

    // Детализированные тёплые окна с рамами, подоконниками и снежком!
    [-20, -9, 2, 13].forEach((wx, i) => {
      // 2 этаж
      px(wx, -24, 7, 8, "#1b202e");
      px(wx + 1, -23, 5, 6, i % 2 === 0 ? "#ffd97d" : "#44688f");
      px(wx + 1, -23, 2, 3, i % 2 === 0 ? "#fff6c7" : "#7cb0de");
      px(wx + 3, -23, 1, 6, "#dfe6f0"); // переплёт рамы
      px(wx + 1, -20, 5, 1, "#dfe6f0");
      px(wx - 1, -16, 9, 1, "#eef5ff"); // снег на подоконнике!
      // 1 этаж
      px(wx, -13, 7, 8, "#1b202e");
      px(wx + 1, -12, 5, 6, i === 2 ? "#44688f" : "#ffe082");
      px(wx + 1, -12, 2, 3, i === 2 ? "#7cb0de" : "#fff7cc");
      px(wx + 3, -12, 1, 6, "#dfe6f0");
      px(wx + 1, -9, 5, 1, "#dfe6f0");
      px(wx - 1, -5, 9, 1, "#eef5ff");
    });

    // Органичный сугроб у основания
    px(-27, -1, 54, 3, "#d6e6fa");
    px(-25, -2, 18, 2, "#eef6ff");
    px(5, -2, 20, 2, "#eef6ff");
  }

  function drawBusStop(ctx, x, y, s, label, t) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 27, 4, "rgba(18, 28, 52, 0.28)");

    // Задняя стеклянная стенка павильона
    px(-24, -20, 38, 20, "#151924");
    px(-22, -18, 34, 16, "#4d769e");
    px(-21, -17, 15, 14, "#7eb1db");
    px(-20, -16, 4, 12, "#a8d2f2"); // блик стекла
    px(-4, -17, 15, 14, "#5d8ab5");
    // Рама стекла
    px(-6, -18, 2, 16, "#222838");

    // Подсвеченное расписание №30
    px(-18, -14, 10, 8, "#1c2233");
    px(-17, -13, 8, 6, "#ffea99");
    px(-16, -11, 6, 1, "#2a3040");
    px(-16, -9, 5, 1, "#2a3040");

    // Крыша павильона + пушистый снег + сосульки!
    px(-27, -24, 44, 4, "#151924");
    px(-26, -23, 42, 3, "#1f4280");
    px(-26, -23, 42, 1, "#3566bd");
    px(-27, -26, 44, 3, "#e4f0fc");
    px(-25, -27, 40, 2, "#ffffff");
    [-23, -14, -4, 6, 12].forEach((ix, i) => {
      px(ix, -20, 1, 2 + (i % 2), "#c8e7ff");
    });

    // Стойки + деревянная скамейка со снежком по краям
    px(-24, -20, 2, 21, "#252c3d");
    px(12, -20, 2, 21, "#252c3d");
    px(-18, -6, 26, 3, "#1a1410");
    px(-17, -5, 24, 2, "#b57c45");
    px(-17, -5, 24, 1, "#dba369");
    px(-15, -3, 2, 4, "#252c3d");
    px(3, -3, 2, 4, "#252c3d");
    // Урна
    px(16, -7, 5, 8, "#151924");
    px(17, -6, 3, 6, "#454e63");
    px(17, -7, 3, 1, "#eef6ff");

    // Столб со знаком «30»
    px(23, -26, 3, 27, "#151924");
    px(24, -26, 1, 26, "#7b869e");
    px(19, -33, 11, 9, "#141824");
    px(20, -32, 9, 7, "#2464c9");
    px(21, -31, 7, 5, "#ffe066");
    // Пиксельные цифры «30» прямо на знаке!
    px(22, -30, 2, 1, "#141824"); px(23, -29, 1, 1, "#141824"); px(22, -28, 2, 1, "#141824");
    px(25, -30, 2, 3, "#141824"); px(26, -29, 1, 1, "#ffe066");
    px(20, -34, 9, 1, "#ffffff");
    if (Math.sin((t || 0) * 4) > 0) px(24, -35, 1, 1, "#fff6c2");

    if (label) {
      ctx.save();
      ctx.font = '16px "MinecraftPixel", monospace';
      ctx.textAlign = "center";
      const tw = ctx.measureText(label).width + 12;
      const bx = Math.round(x - tw / 2);
      const by = Math.round(y - 42 * s);
      ctx.fillStyle = "rgba(16, 22, 38, 0.94)";
      ctx.fillRect(bx, by, tw, 18);
      ctx.strokeStyle = "#ffe07d";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, tw, 18);
      ctx.fillStyle = "#fff8e8";
      ctx.fillText(label, Math.round(x), by + 13);
      ctx.restore();
    }
  }

  function drawMarshrutka30(ctx, x, y, s, facingLeft, t, opts) {
    // НАСТОЯЩАЯ БЕЛАЯ МАРШРУТКА №30 (ГАЗель City / Вектор Next, Йошкар-Ола — Медведево, по реальным фото!)
    const o = opts || {};
    const bounce = o.moving ? Math.round(Math.sin((t || 0) * 26) * 0.9) : 0;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (facingLeft) ctx.scale(-1, 1);

    const px = pxHelper(ctx, 0, bounce, s);
    drawPixelOval(px, 0, 3, 35, 3, "rgba(10, 14, 24, 0.38)");

    // Тёплый белый пар из выхлопа на морозе
    if (o.moving || o.headlights) {
      const puff = Math.floor(((t || 0) * 18) % 12);
      px(-36 - puff, -5 - Math.floor(puff * 0.3), 4, 3, "rgba(230, 242, 255, 0.65)");
      px(-41 - Math.floor(puff * 1.2), -7 - Math.floor(puff * 0.4), 3, 2, "rgba(230, 242, 255, 0.4)");
    }

    // Пиксельный дизеринговый луч современных фар!
    const beamMax = o.moving ? 32 : 20;
    for (let bx = 2; bx < beamMax; bx += 2) {
      const spread = 2 + Math.floor(bx * 0.32);
      for (let by = -spread; by <= spread; by += 2) {
        if (bx < beamMax * 0.55 || ((bx + by) & 2) === 0) {
          px(33 + bx, -7 + by, 2, 2, o.moving ? "rgba(255, 245, 190, 0.28)" : "rgba(255, 245, 190, 0.16)");
        }
      }
    }

    // Обтекаемый БЕЛЫЙ кузов (ГАЗель City / Вектор Next)
    px(-34, -26, 67, 25, "#1c2336");
    px(-33, -25, 65, 23, "#f0f4fa");
    px(-32, -26, 62, 2, "#ffffff"); // снежок на крыше!
    px(-33, -5, 65, 3, "#d5dfed");  // нижняя кромка в снегу
    // Задний снежный налёт на корме (как на фото №2!)
    px(-33, -23, 3, 20, "#e2ebf7");
    px(-34, -14, 2, 8, "#e62e3d");  // высокий вертикальный красный задний фонарь!
    px(-34, -12, 1, 4, "#ff7582");

    // Чёрная глянцевая передняя маска и изогнутая передняя стойка (как на фото №1!)
    px(22, -25, 11, 22, "#151822");
    px(20, -14, 6, 4, "#151822");
    px(28, -24, 4, 10, "#8ebee6"); // панорамное лобовое стекло
    px(29, -24, 2, 4, "#d8f0ff");
    // Яркое жёлто-зелёное LED-табло «30 Чайковая» сверху над лобовым!
    px(25, -25, 7, 3, "#10141c");
    px(26, -24, 5, 2, "#d8ff5c");
    // Современная фара + передний белый бампер
    px(29, -9, 4, 3, "#fff8cc");
    px(31, -9, 2, 2, "#ffffff");
    px(26, -6, 7, 4, "#f0f4fa");
    px(30, -5, 2, 2, "#1c202c");

    // Большие голубоватые панорамные окна в чёрной рамке (как на фото №2!)
    px(-30, -23, 52, 11, "#141822");
    const winLit = (o.hasMisha || o.hasDasha);
    // Заднее скошенное окно
    px(-29, -22, 9, 9, winLit ? "#ffe099" : "#89aee0");
    px(-28, -21, 3, 4, winLit ? "#fff8d6" : "#b8d6fa");
    // Высокая стеклянная задняя дверь (на всю высоту до порога!)
    px(-19, -22, 9, 19, "#141822");
    px(-18, -21, 7, 17, winLit ? "#ffd98a" : "#84a8db");
    px(-17, -20, 2, 13, winLit ? "#fff5cc" : "#b0cff7");
    // Средние панорамные окна салона
    px(-9, -22, 12, 9, winLit ? "#ffe099" : "#89aee0");
    px(-8, -21, 4, 4, winLit ? "#fff8d6" : "#b8d6fa");
    px(4, -22, 11, 9, winLit ? "#ffe099" : "#89aee0");
    px(5, -21, 4, 4, winLit ? "#fff8d6" : "#b8d6fa");
    // Передняя входная дверь с синей табличкой «ВХОД»!
    px(16, -23, 6, 20, "#141822");
    px(17, -21, 4, 16, "#2c405c");
    px(17, -23, 4, 2, "#2457b8"); // синий стикер ВХОД
    px(18, -23, 2, 1, "#ffe066");

    // Фирменная ЗЕЛЁНАЯ наклонная трапеция («Безопасные качественные дороги» как на фото!)
    px(8, -10, 5, 6, "#28a845");
    px(9, -11, 5, 5, "#36c957");
    px(10, -11, 3, 2, "#73e88d");

    // Сине-жёлтая табличка маршрута «30» в окне!
    px(6, -16, 8, 4, "#1a3b7a");
    px(7, -15, 3, 2, "#ffe066");
    px(11, -15, 2, 2, "#a8c7f0");
    // Наклейка «30» сзади
    px(-28, -18, 4, 3, "#1a3b7a");
    px(-27, -17, 2, 1, "#ffe066");

    // Белое зеркало заднего вида спереди (как на фото №1!)
    px(32, -22, 2, 5, "#ffffff");
    px(31, -22, 1, 2, "#141822");

    // Миша и Даша в тёплых окошках маршрутки!
    if (o.hasMisha) {
      px(-6, -20, 5, 4, "#4e3324");
      px(-5, -18, 4, 3, "#f3c5a2");
    }
    if (o.hasDasha) {
      px(6, -20, 5, 5, "#171923");
      px(7, -18, 4, 3, "#f8d6bf");
    }

    // Колёсные арки и колёса с вращающимися дисками
    const rot = o.moving ? Math.floor(((t || 0) * 16) % 2) : 0;
    [-6, 22].forEach((wx) => {
      px(wx - 5, -7, 11, 6, "#1f2538"); // арка
      px(wx - 4, -6, 9, 8, "#10131a");
      px(wx - 3, -5, 7, 6, "#282e3d");
      px(wx - 2, -4, 5, 4, "#8a94a8");
      px(wx - 1 + rot, -3, 2, 2, "#eef4ff");
    });

    ctx.restore();

    if (!o.skipLabel) {
      ctx.save();
      ctx.font = '16px "MinecraftPixel", monospace';
      ctx.textAlign = "center";
      const badgeY = Math.round(y - (30 * s) + bounce * s);
      ctx.fillStyle = "#1f2538";
      ctx.fillRect(Math.round(x - 16), badgeY - 12, 32, 15);
      ctx.strokeStyle = "#d8ff5c";
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(x - 16), badgeY - 12, 32, 15);
      ctx.fillStyle = "#d8ff5c";
      ctx.fillText("№30", Math.round(x), badgeY);
      if (o.hasMisha && o.hasDasha) {
        drawPixelHeart(ctx, x - 6, badgeY - 27 + Math.sin((t || 0) * 6) * 2, 2, "#ff4d6d", "#ffd0d9");
      }
      ctx.restore();
    }
  }

  /* ==================== БОСС ШКОЛЫ: УЧИЛКА «КОРОЛЁВА» (ПО РЕАЛЬНЫМ ФОТО!) ==================== */
  function drawKorolevaBoss(ctx, x, y, s, opts) {
    const o = opts || {};
    const t = o.t || 0;
    const state = o.state || "idle"; // idle | windup | attack | hurt | defeated
    const phase2 = !!o.phase2;
    const hurtFlash = !!o.hurtFlash;
    const px = pxHelper(ctx, x, y, s);

    const bob = state === "defeated" ? 2 : Math.round(Math.sin(t * (phase2 ? 7 : 3.5)) * 1);
    const O = "#231b2e";
    const H1 = "#b89a64"; // тень блонда
    const H2 = "#e6cc95"; // светлое блондинистое каре с чёлкой!
    const H3 = "#faebc8"; // блик блонда
    const S1 = "#f5cfb8";
    const S2 = "#dfa98e";
    const B1 = "#11131a"; // строгая чёрная водолазка и брюки (как на фото!)
    const B2 = "#212433";
    const B3 = "#34394f";

    // Грозная аура босса!
    if (state !== "defeated") {
      drawPixelDitherHalo(
        px, 0, -20 + bob, phase2 ? 22 : 16, phase2 ? 24 : 18,
        phase2 ? "rgba(235, 45, 72, 0.34)" : "rgba(180, 50, 90, 0.18)",
        phase2 ? "rgba(255, 195, 70, 0.25)" : "rgba(230, 65, 95, 0.16)"
      );
    }
    drawPixelOval(px, 0, 2, 13, 3, "rgba(14, 16, 26, 0.36)");

    // Брюки и туфли (чёрные классические!)
    px(-7, -14, 6, 13, O); px(-6, -14, 4, 12, B1); px(-5, -13, 1, 10, B2);
    px(1, -14, 6, 13, O);  px(2, -14, 4, 12, B1);  px(3, -13, 1, 10, B2);
    px(-8, -2, 7, 3, O); px(-7, -1, 5, 1, "#2a2e3d");
    px(1, -2, 7, 3, O);  px(2, -1, 5, 1, "#2a2e3d");

    // Строгая чёрная водолазка + белая сумочка на ремешке через плечо (как на фото!)
    px(-10, -29 + bob, 20, 16, O);
    px(-9, -28 + bob, 18, 14, hurtFlash ? "#ffffff" : B1);
    px(-8, -27 + bob, 16, 12, hurtFlash ? "#ffe6ea" : B2);
    px(-6, -26 + bob, 12, 4, hurtFlash ? "#ffffff" : B3); // объём груди/света
    // Высокий воротник чёрной водолазки!
    px(-4, -31 + bob, 8, 4, O);
    px(-3, -30 + bob, 6, 3, B1);
    // Белый ремешок кросс-боди сумочки и белая сумочка на бедре (фирменная деталь с фото!)
    px(-8, -27 + bob, 2, 13, "#eef2f7");
    px(-11, -16 + bob, 6, 7, O);
    px(-10, -15 + bob, 4, 5, "#f2f5fa");
    px(-9, -14 + bob, 2, 2, "#cfd7e6");

    // Левая и правая руки + указка / красный журнал!
    const armRaise = state === "windup" ? -7 : state === "attack" ? -3 : 0;
    // Левая рука
    px(-13, -27 + bob, 4, 12, O);
    px(-12, -26 + bob, 2, 9, B2);
    px(-12, -17 + bob, 2, 2, S1);
    // Правая рука (поднимает указку или бросает двойку!)
    px(9, -27 + bob + armRaise, 4, 11, O);
    px(10, -26 + bob + armRaise, 2, 8, B2);
    px(10, -18 + bob + armRaise, 2, 2, S1);
    // Указка учителя!
    if (state === "windup" || state === "attack") {
      const ptrY = state === "windup" ? -34 + bob : -24 + bob;
      px(12, ptrY, 13, 2, "#1a120c");
      px(12, ptrY, 12, 1, "#d99b52");
      px(23, ptrY - 1, 3, 3, "#ff4d6d"); // светящийся кончик атаки!
    } else if (state !== "defeated") {
      // Красный классный журнал в руке!
      px(11, -21 + bob, 6, 7, O);
      px(12, -20 + bob, 4, 5, "#c92a2a");
      px(13, -19 + bob, 2, 1, "#ffe066");
    }

    // Светлое блондинистое каре (задний слой волос)
    px(-10, -42 + bob, 20, 14, O);
    px(-9, -41 + bob, 18, 12, H2);
    px(-9, -32 + bob, 4, 4, H1);
    px(5, -32 + bob, 4, 4, H1);

    // Лицо Королёвой (строгий взгляд, ягодная помада, ОЧКИ!)
    px(-7, -39 + bob, 14, 10, O);
    px(-6, -38 + bob, 12, 8, hurtFlash ? "#ffffff" : S1);
    px(-5, -31 + bob, 10, 1, S2);

    // Строгие брови
    if (phase2 || state === "windup" || state === "attack") {
      px(-5, -37 + bob, 4, 1, "#7a5e32"); px(-2, -36 + bob, 2, 1, "#7a5e32");
      px(1, -37 + bob, 4, 1, "#7a5e32");  px(0, -36 + bob, 2, 1, "#7a5e32");
    } else {
      px(-5, -37 + bob, 4, 1, "#9c7f4e");
      px(1, -37 + bob, 4, 1, "#9c7f4e");
    }

    // ОЧКИ (тонкая светлая оправа + АНИМЕ-БЛИК БОССА при замахе!)
    const glassGlint = state === "windup" || (phase2 && Math.sin(t * 10) > 0.4);
    const lensCol = glassGlint ? "#ffffff" : (phase2 ? "#ffe0e6" : "#d9eeff");
    px(-6, -36 + bob, 5, 4, "#6f7f94");
    px(-5, -35 + bob, 3, 2, lensCol);
    px(1, -36 + bob, 5, 4, "#6f7f94");
    px(2, -35 + bob, 3, 2, lensCol);
    px(-1, -35 + bob, 2, 1, "#6f7f94"); // переносица очков
    if (!glassGlint) {
      px(-4, -35 + bob, 1, 2, phase2 ? "#d91636" : "#222938");
      px(3, -35 + bob, 1, 2, phase2 ? "#d91636" : "#222938");
      px(-5, -35 + bob, 1, 1, "#ffffff");
      px(2, -35 + bob, 1, 1, "#ffffff");
    }

    // Помада (ягодная, как на фото №3!)
    if (state === "hurt" || state === "defeated") {
      px(-2, -32 + bob, 4, 2, "#8c233a");
    } else {
      px(-2, -32 + bob, 4, 1, "#c24468");
      px(-1, -32 + bob, 2, 1, "#eb7395");
    }

    // Блондинистая прямая чёлка и боковые пряди каре!
    px(-8, -42 + bob, 16, 4, H2);
    px(-6, -42 + bob, 12, 2, H3);
    px(-7, -39 + bob, 3, 2, H2);
    px(-3, -39 + bob, 6, 2, H2);
    px(4, -39 + bob, 3, 2, H2);
    px(-9, -39 + bob, 3, 10, H2);
    px(-8, -38 + bob, 1, 7, H3);
    px(6, -39 + bob, 3, 10, H2);
    px(7, -38 + bob, 1, 7, H3);

    // Золотая КОРОНА «КОРОЛЁВОЙ» над головой!
    if (state !== "defeated") {
      const cy = -47 + bob + (phase2 ? Math.round(Math.sin(t * 9)) : 0);
      px(-6, cy, 12, 5, O);
      px(-5, cy + 1, 10, 3, "#f2c54b");
      px(-5, cy - 1, 2, 2, "#ffe07d");
      px(-1, cy - 2, 2, 3, "#ffe07d");
      px(3, cy - 1, 2, 2, "#ffe07d");
      px(-1, cy + 1, 2, 2, phase2 ? "#ff2a4b" : "#ff4d6d"); // рубин в короне!
    } else {
      // Звёздочки поражения крутятся над головой!
      const sx1 = Math.round(Math.cos(t * 6) * 7);
      const sx2 = Math.round(Math.cos(t * 6 + Math.PI) * 7);
      px(sx1 - 1, -46 + bob, 2, 2, "#ffe066");
      px(sx2 - 1, -44 + bob, 2, 2, "#72efdd");
    }
  }

  function drawCar(ctx, x, y, s, color, facingLeft) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (facingLeft) ctx.scale(-1, 1);
    const px = pxHelper(ctx, 0, 0, s);
    const baseCol = color || "#3d4d66";
    const OB = shadeHex(baseCol, 0.34);
    const OT = "#1c2336";
    const bodySh = shadeHex(baseCol, 0.72);
    const bodyMid = shadeHex(baseCol, 0.88);
    const bodyHi = shadeHex(baseCol, 1.24);
    const bodySpec = shadeHex(baseCol, 1.44);
    const roofCol = shadeHex(baseCol, 1.12);

    drawPixelOval(px, 0, 2, 18, 2, "rgba(22, 18, 34, 0.30)");
    // Мягкий пиксельный свет фар
    for (let bx = 2; bx <= 12; bx += 2) {
      px(16 + bx, -7, 2, 3, bx > 8 ? "rgba(255, 244, 184, 0.14)" : "rgba(255, 244, 184, 0.24)");
    }
    // Скруглённый металлический кузов с 3-тоновым шейдингом и цветным sel-out контуром
    px(-16, -10, 32, 10, OB);
    px(-17, -9, 34, 8, OB);
    px(-16, -9, 32, 8, baseCol);
    px(-15, -9, 30, 2, bodyHi);
    px(-13, -9, 25, 1, bodySpec);
    px(-16, -5, 32, 2, bodyMid);
    px(-16, -3, 32, 2, bodySh);
    // Стойки и скруглённая крыша
    px(-9, -16, 17, 7, OB);
    px(-10, -15, 19, 6, OB);
    px(-9, -15, 17, 6, roofCol);
    px(-8, -15, 15, 1, bodySpec);
    px(-8, -16, 14, 1, "#eef6ff");
    // Стёкла с небесным градиентом и диагональным бликом
    px(-8, -14, 6, 4, "#4e7fa8");
    px(-7, -14, 4, 3, "#7eb7e6");
    px(-6, -14, 2, 2, "#c8e9ff");
    px(0, -14, 7, 4, "#5b8fba");
    px(1, -14, 5, 3, "#96ccf5");
    px(2, -14, 2, 2, "#effaff");
    // Дверной шов, ручки и бамперы
    px(-1, -9, 1, 7, bodySh);
    px(-6, -7, 2, 1, "#d8e2f2");
    px(2, -7, 2, 1, "#d8e2f2");
    px(-17, -4, 3, 3, "#262d40");
    px(14, -4, 3, 3, "#262d40");
    // Фара и рубиновый задний фонарь
    px(15, -8, 2, 3, "#fff4ad");
    px(16, -8, 1, 2, "#ffffff");
    px(-17, -8, 2, 3, "#e63946");
    px(-17, -8, 1, 1, "#ff8fa0");
    // 3D колёса с литыми дисками
    [-12, 6].forEach((wx) => {
      px(wx, -3, 6, 5, OT);
      px(wx + 1, -2, 4, 3, "#2c3345");
      px(wx + 2, -2, 2, 3, "#9aa6bd");
      px(wx + 2, -1, 1, 1, "#eef4ff");
    });
    ctx.restore();
  }

  function shadeHex(hex, f) {
    if (typeof hex !== "string" || !hex.startsWith("#")) return hex || "#3d4d66";
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return hex;
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return hex;
    const r0 = (n >> 16) & 255;
    const g0 = (n >> 8) & 255;
    const b0 = n & 255;
    const adj = (c) => {
      const v = f >= 1 ? c + (255 - c) * Math.min(1, f - 1) : c * Math.max(0, f);
      return Math.max(0, Math.min(255, Math.round(v)));
    };
    const toH = (v) => v.toString(16).padStart(2, "0");
    return `#${toH(adj(r0))}${toH(adj(g0))}${toH(adj(b0))}`;
  }

  /* ==================== 8-НАПРАВЛЕННАЯ 16-БИТНАЯ МАШИНА ====================
     dir8: 0=E (вправо), 1=SE (3/4 спереди-вправо), 2=S (фас/спереди),
           3=SW (3/4 спереди-влево), 4=W (влево), 5=NW (3/4 сзади-влево),
           6=N (тыл/сзади), 7=NE (3/4 сзади-вправо).
     opts: { snow: boolean, people: boolean }
     ========================================================================== */
  function drawCar8(ctx, x, y, s, color, dir8, opts) {
    const o = opts || {};
    const snow = !!o.snow;
    const people = !!o.people;
    const d = ((Math.round(dir8 || 0) % 8) + 8) % 8;
    const mirror = d === 4 || d === 3 || d === 5;
    const view = d === 4 ? 0 : d === 3 ? 1 : d === 5 ? 7 : d;

    const baseCol = color || "#3d4d66";
    // Stardew Valley цветные sel-out контуры в тон кузова + 3-тоновый металлик со спекуляром!
    const O = shadeHex(baseCol, 0.34);
    const OT = "#1c2336";
    const body = baseCol;
    const bodySh = shadeHex(baseCol, 0.70);
    const bodyMid = shadeHex(baseCol, 0.85);
    const bodyHi = shadeHex(baseCol, 1.22);
    const bodySpec = shadeHex(baseCol, 1.42);
    const roofCol = shadeHex(baseCol, 1.14);
    const roofHi = shadeHex(baseCol, 1.35);
    const glassDark = "#4e7fa8";
    const glassMid = "#85bee8";
    const glassHi = "#dcf2ff";
    const glassSpec = "#ffffff";
    const bumper = "#252b3d";
    const bumperHi = "#3c455e";
    const grille = "#1b202e";
    const wheelOut = "#1a2030";
    const wheelTire = "#2b3242";
    const wheelRim = "#9ca8bf";
    const wheelHub = "#eef4ff";
    const headL = "#fff4ad";
    const headCore = "#ffffff";
    const tailL = "#eb3449";
    const tailHi = "#ff8fa0";
    const plateBg = "#f2f6fc";
    const plateTxt = "#323a4f";
    const snowCol = "#e8f2fc";
    const snowHi = "#ffffff";
    const mishaHair = "#5c3826";
    const mishaHairHi = "#825339";
    const mishaSkin = "#f3c5a2";
    const dashaHair = "#231b30";
    const dashaHairHi = "#56436b";
    const dashaSkin = "#fad7c0";

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (mirror) ctx.scale(-1, 1);
    const px = pxHelper(ctx, 0, 0, s);

    if (view === 0) {
      /* ---------- 0 (E — ВПРАВО) / 4 (W — ВЛЕВО): ПРОФИЛЬ 34×16 ---------- */
      drawPixelOval(px, 0, 2, 18, 2, "rgba(22, 18, 34, 0.30)");
      for (let bx = 2; bx <= 14; bx += 2) {
        const sp = bx > 8 ? 2 : 1;
        px(16 + bx, -7 - (bx > 6 ? 1 : 0), 2, 2 + sp, bx > 8 ? "rgba(255, 245, 181, 0.14)" : "rgba(255, 245, 181, 0.24)");
      }
      // Скруглённый металлический кузов 34×10
      px(-16, -10, 32, 10, O);
      px(-17, -9, 34, 8, O);
      px(-16, -9, 32, 8, body);
      px(-15, -9, 30, 2, bodyHi);
      px(-13, -9, 24, 1, bodySpec);
      px(-16, -5, 32, 2, bodyMid);
      px(-16, -3, 32, 2, bodySh);
      px(-1, -9, 1, 7, bodySh);
      px(-7, -7, 2, 1, "#d8e2f2");
      px(2, -7, 2, 1, "#d8e2f2");
      px(-17, -4, 3, 3, bumper);
      px(14, -4, 3, 3, bumper);
      // Скруглённая кабина и крыша
      px(-9, -16, 17, 7, O);
      px(-10, -15, 19, 6, O);
      px(-9, -15, 17, 6, roofCol);
      px(-8, -15, 15, 1, roofHi);
      px(-6, -15, 10, 1, bodySpec);
      if (snow) {
        px(-9, -17, 17, 2, snowCol);
        px(-7, -17, 13, 1, snowHi);
        px(9, -10, 6, 1, snowCol);
      }
      // Стёкла с отражением неба
      px(-8, -14, 6, 4, glassDark);
      px(-7, -14, 3, 3, glassMid);
      px(-6, -14, 2, 1, glassHi);
      px(0, -14, 7, 4, glassMid);
      px(1, -14, 3, 2, glassHi);
      px(2, -14, 1, 1, glassSpec);
      // Боковое зеркало
      px(7, -11, 2, 2, O);
      px(7, -11, 1, 1, bodyHi);
      // Миша и Даша в салоне
      if (people) {
        px(2, -14, 3, 2, mishaHair);
        px(3, -14, 1, 1, mishaHairHi);
        px(3, -12, 2, 2, mishaSkin);
        px(-6, -14, 3, 3, dashaHair);
        px(-5, -14, 1, 1, dashaHairHi);
        px(-5, -13, 2, 2, dashaSkin);
      }
      // Фара и задний фонарь
      px(15, -8, 2, 3, headL);
      px(16, -8, 1, 2, headCore);
      px(-17, -8, 2, 3, tailL);
      px(-17, -8, 1, 1, tailHi);
      px(-17, -6, 1, 1, "#ffb347");
      // Колёса с литыми дисками
      [-12, 6].forEach((wx) => {
        px(wx, -3, 6, 5, wheelOut);
        px(wx + 1, -2, 4, 3, wheelTire);
        px(wx + 2, -2, 2, 3, wheelRim);
        px(wx + 2, -1, 1, 1, wheelHub);
      });
    } else if (view === 2) {
      /* ---------- 2 (S — ФАС / НА КАМЕРУ): СИММЕТРИЧНЫЙ ~22×24 ---------- */
      drawPixelOval(px, 0, 2, 13, 3, "rgba(22, 18, 34, 0.32)");
      for (let by = 0; by <= 10; by += 2) {
        const spread = Math.floor(by * 0.35);
        const col = by < 5 ? "rgba(255, 245, 181, 0.24)" : "rgba(255, 245, 181, 0.13)";
        px(-10 - spread, -2 + by, 5 + spread, 2, col);
        px(5, -2 + by, 5 + spread, 2, col);
      }
      px(-10, -4, 4, 6, wheelOut); px(-9, -3, 2, 4, wheelTire);
      px(6, -4, 4, 6, wheelOut); px(7, -3, 2, 4, wheelTire);
      // Скульптурный капот с металлическим бликом
      px(-10, -14, 20, 12, O);
      px(-11, -13, 22, 10, O);
      px(-10, -13, 20, 10, body);
      px(-9, -13, 18, 4, bodyHi);
      px(-7, -13, 14, 1, bodySpec);
      px(-7, -12, 14, 2, body);
      px(-8, -12, 1, 4, bodyMid);
      px(7, -12, 1, 4, bodyMid);
      px(-10, -5, 20, 2, bodySh);
      // Бампер, хромированная решётка радиатора и номер
      px(-11, -5, 22, 3, OT);
      px(-10, -4, 20, 2, bumper);
      px(-9, -4, 18, 1, bumperHi);
      px(-5, -9, 10, 4, OT);
      px(-4, -8, 8, 2, grille);
      px(-4, -8, 8, 1, "#434d66");
      px(-1, -8, 2, 2, wheelHub);
      px(-4, -5, 8, 3, OT);
      px(-3, -4, 6, 2, plateBg);
      px(-2, -4, 4, 1, plateTxt);
      // Две фары
      px(-10, -9, 5, 4, OT); px(-9, -8, 3, 2, headL); px(-8, -8, 2, 1, headCore);
      px(5, -9, 5, 4, OT); px(6, -8, 3, 2, headL); px(6, -8, 2, 1, headCore);
      // Боковые зеркала
      px(-13, -15, 3, 3, O); px(-12, -14, 2, 1, bodyHi);
      px(10, -15, 3, 3, O); px(10, -14, 2, 1, bodyHi);
      // Скруглённая крыша и панорамное лобовое стекло
      px(-10, -18, 20, 5, O);
      px(-8, -22, 16, 9, O);
      px(-9, -21, 18, 8, O);
      px(-8, -21, 16, 8, roofCol);
      px(-7, -21, 14, 2, roofHi);
      px(-5, -21, 10, 1, bodySpec);
      px(-8, -19, 16, 6, OT);
      px(-7, -18, 14, 5, glassDark);
      px(-6, -18, 12, 4, glassMid);
      px(-6, -18, 3, 2, glassHi);
      px(-5, -18, 1, 1, glassSpec);
      px(3, -18, 2, 2, glassHi);
      px(-1, -18, 2, 1, OT);
      if (people) {
        px(-6, -17, 4, 4, dashaHair);
        px(-5, -17, 2, 1, dashaHairHi);
        px(-5, -16, 2, 2, dashaSkin);
        px(1, -18, 5, 2, mishaHair);
        px(2, -18, 3, 1, mishaHairHi);
        px(2, -16, 3, 2, mishaSkin);
        px(1, -14, 5, 1, "#26324d");
      }
      if (snow) {
        px(-8, -23, 16, 2, snowCol);
        px(-6, -23, 12, 1, snowHi);
        px(-8, -13, 16, 1, snowCol);
      }
    } else if (view === 6) {
      /* ---------- 6 (N — ТЫЛ / ОТ КАМЕРЫ): СИММЕТРИЧНЫЙ ~22×24 ---------- */
      drawPixelOval(px, 0, 2, 13, 3, "rgba(22, 18, 34, 0.32)");
      px(-10, -4, 4, 6, wheelOut); px(-9, -3, 2, 4, wheelTire);
      px(6, -4, 4, 6, wheelOut); px(7, -3, 2, 4, wheelTire);
      px(-8, -2, 3, 2, OT); px(-7, -2, 1, 1, wheelRim);
      // Скульптурный багажник и корма
      px(-10, -14, 20, 12, O);
      px(-11, -13, 22, 10, O);
      px(-10, -13, 20, 10, body);
      px(-9, -13, 18, 2, bodyHi);
      px(-7, -13, 14, 1, bodySpec);
      px(-6, -11, 12, 1, bodyMid);
      px(-6, -11, 1, 6, bodySh);
      px(5, -11, 1, 6, bodySh);
      px(-10, -5, 20, 2, bodySh);
      // Задний бампер и номерной знак
      px(-11, -5, 22, 3, OT);
      px(-10, -4, 20, 2, bumper);
      px(-9, -4, 18, 1, bumperHi);
      px(-4, -9, 8, 4, OT);
      px(-3, -8, 6, 2, plateBg);
      px(-2, -8, 4, 1, plateTxt);
      // Два рубиновых задних фонаря с поворотниками
      px(-10, -10, 5, 4, OT); px(-9, -9, 3, 2, tailL); px(-9, -9, 2, 1, tailHi); px(-6, -9, 1, 2, "#ffb347");
      px(5, -10, 5, 4, OT); px(6, -9, 3, 2, tailL); px(7, -9, 2, 1, tailHi); px(5, -9, 1, 2, "#ffb347");
      px(-13, -15, 3, 3, O); px(-12, -14, 2, 1, bodyMid);
      px(10, -15, 3, 3, O); px(10, -14, 2, 1, bodyMid);
      // Скруглённая крыша и заднее стекло
      px(-10, -18, 20, 5, O);
      px(-8, -22, 16, 9, O);
      px(-9, -21, 18, 8, O);
      px(-8, -21, 16, 8, roofCol);
      px(-7, -21, 14, 2, roofHi);
      px(-5, -21, 10, 1, bodySpec);
      px(-8, -19, 16, 6, OT);
      px(-7, -18, 14, 5, glassDark);
      px(-6, -18, 12, 4, glassMid);
      px(-5, -18, 3, 1, glassHi);
      px(2, -18, 2, 1, glassHi);
      px(-2, -19, 4, 1, tailL);
      if (people) {
        px(-6, -18, 5, 4, mishaHair);
        px(-5, -18, 3, 1, mishaHairHi);
        px(-5, -15, 3, 1, "#3b2218");
        px(2, -17, 4, 4, dashaHair);
        px(3, -17, 2, 1, dashaHairHi);
      }
      if (snow) {
        px(-8, -23, 16, 2, snowCol);
        px(-6, -23, 12, 1, snowHi);
        px(-7, -13, 14, 1, snowCol);
      }
    } else if (view === 1) {
      /* ---------- 1 (SE) / 3 (SW): 3/4 СПЕРЕДИ-ДИАГОНАЛЬ ~28×22 ---------- */
      drawPixelOval(px, -3, -2, 11, 3, "rgba(22, 18, 34, 0.25)");
      drawPixelOval(px, 3, 1, 11, 3, "rgba(22, 18, 34, 0.30)");
      for (let i = 1; i <= 5; i++) {
        const col = i <= 3 ? "rgba(255, 245, 181, 0.22)" : "rgba(255, 245, 181, 0.12)";
        px(4 + i * 2, -2 + i, 3, 2, col);
        px(11 + i * 2, -5 + i, 3, 2, col);
      }
      px(9, -5, 4, 4, wheelOut); px(10, -4, 2, 2, wheelTire);
      // Диагональный кузов с тёплым цветным sel-out
      px(-14, -14, 15, 7, O);
      px(-10, -14, 21, 10, O);
      px(-4, -12, 17, 10, O);
      px(-1, -8, 14, 8, O);
      px(1, -5, 9, 5, OT);
      // Боковой борт (3-тоновый металлик)
      px(-13, -13, 13, 5, bodyMid);
      px(-11, -10, 12, 5, bodyMid);
      px(-8, -7, 10, 4, bodySh);
      px(-13, -13, 12, 1, bodyHi);
      px(-11, -13, 8, 1, bodySpec);
      px(-6, -12, 1, 7, bodySh);
      px(-9, -11, 2, 1, "#d8e2f2");
      px(-3, -9, 2, 1, "#d8e2f2");
      // Наклонный освещённый капот
      px(-2, -13, 11, 4, body);
      px(0, -11, 12, 4, body);
      px(1, -12, 9, 2, bodyHi);
      px(3, -12, 5, 1, bodySpec);
      px(4, -10, 7, 2, bodyHi);
      // Передок: решётка, бампер, номер, две фары
      px(1, -8, 11, 5, body);
      px(1, -4, 9, 3, bumper);
      px(2, -3, 7, 1, bumperHi);
      px(5, -7, 5, 3, OT);
      px(6, -6, 3, 2, grille);
      px(6, -6, 3, 1, "#434d66");
      px(5, -3, 4, 2, plateBg);
      px(6, -3, 2, 1, plateTxt);
      px(1, -6, 4, 3, OT); px(2, -5, 2, 2, headL); px(2, -5, 1, 1, headCore);
      px(10, -9, 4, 3, OT); px(11, -8, 2, 2, headL); px(11, -8, 1, 1, headCore);
      px(-14, -12, 2, 3, tailL);
      // Скруглённая крыша и стёкла
      px(-9, -21, 11, 7, O);
      px(-10, -20, 13, 6, O);
      px(-11, -18, 19, 6, O);
      px(-6, -15, 15, 4, O);
      px(-9, -20, 11, 5, roofCol);
      px(-8, -20, 9, 2, roofHi);
      px(-6, -20, 6, 1, bodySpec);
      px(-10, -17, 4, 4, glassDark);
      px(-5, -16, 4, 4, glassMid);
      px(-4, -16, 1, 2, glassHi);
      px(-6, -17, 1, 5, OT);
      px(-1, -17, 7, 5, glassDark);
      px(0, -16, 6, 4, glassMid);
      px(1, -16, 2, 2, glassHi);
      px(1, -16, 1, 1, glassSpec);
      px(4, -15, 2, 1, glassHi);
      px(-1, -17, 1, 6, OT);
      px(-1, -12, 2, 2, O); px(0, -12, 1, 1, bodyHi);
      if (people) {
        px(-4, -16, 3, 3, dashaHair);
        px(-3, -16, 1, 1, dashaHairHi);
        px(-3, -15, 2, 2, dashaSkin);
        px(1, -16, 4, 2, mishaHair);
        px(2, -16, 2, 1, mishaHairHi);
        px(2, -14, 2, 2, mishaSkin);
      }
      px(-12, -9, 5, 5, wheelOut); px(-11, -8, 3, 3, wheelTire); px(-10, -8, 2, 2, wheelRim); px(-10, -7, 1, 1, wheelHub);
      px(-4, -4, 5, 5, wheelOut); px(-3, -3, 3, 3, wheelTire); px(-2, -3, 2, 2, wheelRim); px(-2, -2, 1, 1, wheelHub);
      if (snow) {
        px(-9, -22, 11, 2, snowCol);
        px(-7, -22, 7, 1, snowHi);
        px(2, -12, 6, 1, snowCol);
      }
    } else if (view === 7) {
      /* ---------- 7 (NE) / 5 (NW): 3/4 СЗАДИ-ДИАГОНАЛЬ ~28×22 ---------- */
      drawPixelOval(px, -3, 1, 11, 3, "rgba(22, 18, 34, 0.30)");
      drawPixelOval(px, 3, -2, 11, 3, "rgba(22, 18, 34, 0.25)");
      px(13, -12, 4, 2, "rgba(255, 245, 181, 0.18)");
      px(16, -13, 3, 2, "rgba(255, 245, 181, 0.11)");
      px(-13, -6, 4, 4, wheelOut); px(-12, -5, 2, 2, wheelTire);
      // Диагональный кузов с цветным sel-out
      px(-12, -13, 14, 10, O);
      px(-13, -11, 15, 8, O);
      px(-12, -5, 13, 5, OT);
      px(-8, -13, 18, 10, O);
      px(0, -14, 14, 8, O);
      // Капот вдаль
      px(4, -13, 9, 4, body);
      px(5, -13, 7, 2, bodyHi);
      px(6, -13, 4, 1, bodySpec);
      px(12, -12, 2, 2, headL);
      // Правый борт
      px(0, -11, 12, 6, bodyMid);
      px(-1, -7, 10, 4, bodySh);
      px(1, -11, 11, 1, bodyHi);
      px(3, -11, 7, 1, bodySpec);
      px(5, -11, 1, 6, bodySh);
      px(2, -9, 2, 1, "#d8e2f2");
      px(8, -10, 2, 1, "#d8e2f2");
      // Багажник и корма
      px(-11, -12, 9, 3, body);
      px(-10, -12, 7, 1, bodyHi);
      px(-8, -12, 4, 1, bodySpec);
      px(-12, -9, 11, 6, body);
      px(-11, -4, 10, 3, bumper);
      px(-10, -3, 8, 1, bumperHi);
      px(-10, -1, 2, 2, OT); px(-9, -1, 1, 1, wheelRim);
      px(-9, -7, 5, 3, OT);
      px(-8, -6, 3, 2, plateBg);
      px(-8, -6, 2, 1, plateTxt);
      px(-13, -10, 4, 3, OT); px(-12, -9, 2, 2, tailL); px(-12, -9, 1, 1, tailHi);
      px(-4, -7, 4, 3, OT); px(-3, -6, 2, 2, tailL); px(-3, -6, 1, 1, tailHi);
      // Скруглённая крыша и стёкла
      px(-3, -21, 11, 7, O);
      px(-4, -20, 13, 6, O);
      px(-9, -18, 20, 6, O);
      px(-9, -15, 16, 4, O);
      px(-3, -20, 11, 5, roofCol);
      px(-2, -20, 9, 2, roofHi);
      px(0, -20, 6, 1, bodySpec);
      px(-8, -17, 7, 5, glassDark);
      px(-7, -16, 5, 4, glassMid);
      px(-6, -16, 2, 1, glassHi);
      px(-5, -17, 2, 1, tailL);
      px(0, -17, 1, 6, OT);
      px(1, -16, 4, 4, glassDark);
      px(5, -17, 1, 5, OT);
      px(6, -17, 4, 4, glassMid);
      px(7, -17, 1, 2, glassHi);
      px(9, -14, 2, 2, O); px(10, -14, 1, 1, bodyHi);
      if (people) {
        px(-7, -16, 4, 3, mishaHair);
        px(-6, -16, 2, 1, mishaHairHi);
        px(-3, -16, 3, 3, dashaHair);
        px(-2, -16, 1, 1, dashaHairHi);
      }
      px(-1, -4, 5, 5, wheelOut); px(0, -3, 3, 3, wheelTire); px(1, -3, 2, 2, wheelRim); px(1, -2, 1, 1, wheelHub);
      px(7, -9, 5, 5, wheelOut); px(8, -8, 3, 3, wheelTire); px(9, -8, 2, 2, wheelRim); px(9, -7, 1, 1, wheelHub);
      if (snow) {
        px(-3, -22, 11, 2, snowCol);
        px(-1, -22, 7, 1, snowHi);
        px(-10, -12, 7, 1, snowCol);
      }
    }

    ctx.restore();

    if (people) {
      const heartY = (d === 0 || d === 4) ? (y - 24 * s) : (y - 30 * s);
      const heartS = Math.max(1, Math.round(s * 0.75));
      drawPixelHeart(ctx, Math.round(x - 3.5 * heartS), Math.round(heartY), heartS, "#ff4d6d", "#ffd0d9");
    }
  }

  function drawSnowman(ctx, x, y, s) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 8, 2, "rgba(28, 44, 76, 0.24)");
    // Нижний ком (округлый пиксельный с контуром и голубой тенью!)
    drawPixelOval(px, 0, -4, 7, 5, "#23304a");
    drawPixelOval(px, 0, -4, 6, 4, "#dce8fa");
    drawPixelOval(px, -1, -5, 4, 3, "#f7fbff");
    // Средний ком
    drawPixelOval(px, 0, -11, 5, 4, "#23304a");
    drawPixelOval(px, 0, -11, 4, 3, "#e4effc");
    drawPixelOval(px, -1, -12, 3, 2, "#ffffff");
    // Веточки-руки
    px(-8, -13, 3, 1, "#593b2a"); px(-9, -14, 1, 1, "#593b2a");
    px(5, -13, 3, 1, "#593b2a"); px(8, -14, 1, 1, "#593b2a");
    // Пуговки-угольки
    px(0, -12, 1, 1, "#1a1d28");
    px(0, -10, 1, 1, "#1a1d28");
    // Красный вязаный шарф
    px(-5, -15, 10, 2, "#b52b38");
    px(-4, -15, 8, 1, "#e64958");
    px(2, -13, 2, 4, "#d93b49");
    px(2, -11, 2, 1, "#ffe066");
    // Голова
    drawPixelOval(px, 0, -18, 4, 3, "#23304a");
    drawPixelOval(px, 0, -18, 3, 2, "#f7fbff");
    px(-2, -19, 1, 1, "#1a1d28");
    px(1, -19, 1, 1, "#1a1d28");
    px(0, -18, 4, 1, "#f27d29"); // морковка!
    // Цилиндр со снежком
    px(-5, -21, 10, 1, "#1b1f2b");
    px(-3, -25, 6, 4, "#1b1f2b");
    px(-2, -24, 4, 2, "#2f364a");
    px(-3, -22, 6, 1, "#d93b49");
    px(-3, -26, 5, 1, "#ffffff");
  }

  /* ==================== РЕАЛЬНЫЕ ЗДАНИЯ (STARDEW VALLEY 3/4 ПИКСЕЛЬ-АРТ) ==================== */
  function drawLandmark(ctx, type, x, y, s, t, seasonOverride) {
    const PK = window.PixelKit;
    const px = pxHelper(ctx, x, y, s);
    const curSeason = seasonOverride
      || ((window.TrailWorld && typeof window.TrailWorld.seasonAt === "function")
        ? window.TrailWorld.seasonAt(x)
        : (type === "school" ? "winter" : "summer"));
    const isWinter = curSeason === "winter";
    const isAutumn = curSeason === "autumn";

    if (PK) {
      PK.shadowEllipse(ctx, x, y + 2 * s, type === "dasha_house" ? 54 : 50, 6, s, 0.26);
    } else {
      drawPixelOval(px, 0, 2, 46, 5, "rgba(30, 20, 40, 0.25)");
    }

    switch (type) {
      case "school": {
        // МЕДВЕДЕВСКАЯ ГИМНАЗИЯ (ул. Лермонтова, 13) — богатый 16-bit Stardew Valley 3/4 фасад!
        // Бежевые объёмные вентпанели с солнечной фаской, горчично-жёлтые вставки строго между этажами,
        // тёмный каменный цоколь, серый левый торец, зелёная черепичная крыша бокового крыльца, портик и флаг РФ.
        const flagWave = Math.round(Math.sin(t * 5) * 1.1);
        const garlandCols = ["#ff4d6d", "#ffe066", "#72efdd", "#ff99c8"];
        const O = "#453e33";

        // Мощёный подход и газон/снег перед гимназией
        if (isWinter) {
          px(-52, -1, 104, 5, "#b5c8e0");
          px(-50, -1, 100, 3, "#dde9f7");
          px(-32, -1, 22, 4, "#aeb8c7");
          px(-31, -1, 20, 2, "#cfd8e6");
          for (let gx = -47; gx <= 43; gx += 13) px(gx, -2, 7, 2, "#f5faff");
        } else {
          px(-52, -1, 104, 4, "#578c3d");
          px(-51, -1, 102, 2, "#6da84e");
          px(-32, -1, 24, 4, "#b0aaa0");
          px(-31, -1, 22, 2, "#ccc6bc");
        }

        // 1. 3-этажный главный корпус (слева, -46..+6)
        if (PK) {
          PK.flatRoof(ctx, x - 46 * s, y - 50 * s, 53 * s, 9 * s, {
            out: O,
            parapet: "#dfd6ba",
            deck: "#69717d",
          }, s, isWinter);
        } else {
          px(-46, -50, 53, 9, isWinter ? "#eef5fc" : "#69717d");
        }
        px(-46, -42, 53, 42, O);
        px(-45, -41, 51, 40, "#c8be9f");
        px(-45, -41, 51, 1, "#e6dec3"); // солнечная кромка карниза
        px(-45, -40, 51, 2, "#998f73"); // глубокая 3/4 тень под карнизом!
        // Объёмные квадратные вентпанели с мягким бликом сверху
        for (let fy = -36; fy <= -6; fy += 5) {
          px(-39, fy, 45, 1, "#a69b7e");
          px(-39, fy + 1, 45, 1, "#d8cfaf");
        }
        for (let fx = -39; fx <= 4; fx += 6) px(fx, -40, 1, 35, "rgba(104, 95, 75, 0.36)");
        // Нейтрально-серый глухой левый торец
        px(-45, -41, 6, 36, "#6c737a");
        px(-45, -41, 2, 36, "#868e96");
        for (let fy = -36; fy <= -6; fy += 5) px(-45, fy, 6, 1, "#52585e");
        // Рельефный графитовый каменный цоколь
        px(-45, -5, 51, 4, "#3f434a");
        px(-45, -5, 51, 1, "#626873");
        for (let cx = -43; cx <= 3; cx += 6) px(cx, -4, 1, 3, "#32353b");

        // Характерные ГОРЧИЧНО-ЖЁЛТЫЕ панели строго между этажами (3-тоновая фаска!)
        const leftWinXs = [-37, -26, -15, -4];
        leftWinXs.forEach((wx) => {
          [-30, -19].forEach((py) => {
            px(wx, py, 7, 4, "#7d601c");
            px(wx + 1, py, 5, 3, "#bf9736");
            px(wx + 1, py, 5, 1, "#e0bc55");
            px(wx + 1, py + 2, 5, 1, "#9c7926");
          });
        });

        // 3 этажа детализированных школьных окон в белых рамах
        for (let row = 0; row < 3; row++) {
          const wy = -38 + row * 11;
          leftWinXs.forEach((wx, idx) => {
            const lit = (row + idx) % 2 === 0;
            px(wx, wy, 7, 8, "#4f493e");
            px(wx + 1, wy + 1, 5, 6, "#f2f5fa");
            px(wx + 1, wy + 1, 5, 5, lit ? "#ffd972" : "#5580a8");
            px(wx + 1, wy + 1, 2, 3, lit ? "#fff5c0" : "#96c7ed");
            if (lit && idx % 2 === 0) px(wx + 4, wy + 4, 1, 2, "#4d8c42"); // цветок на школьном подоконнике!
            px(wx + 3, wy + 1, 1, 6, "#f2f5fa");
            px(wx + 1, wy + 4, 5, 1, "#f2f5fa");
            if (row === 2) {
              px(wx + 2, wy + 1, 1, 5, "rgba(242,246,250,0.78)");
              px(wx + 4, wy + 1, 1, 5, "rgba(242,246,250,0.78)");
            }
            px(wx - 1, wy + 7, 9, 1, isWinter ? "#f4f9ff" : "#dfd6ba");
            px(wx, wy + 8, 7, 1, "rgba(55, 46, 35, 0.25)");
          });
        }

        // Белые вертикальные водосточные трубы с хомутами
        [-39, 4].forEach((dx) => {
          px(dx, -42, 2, 41, "#ebf1f7");
          px(dx + 1, -42, 1, 41, "#aebbc9");
          for (let hy = -37; hy <= -9; hy += 9) px(dx, hy, 2, 1, "#8c99a8");
        });

        // 2. 2-этажное правое крыло (+5..+41)
        if (PK) {
          PK.flatRoof(ctx, x + 5 * s, y - 38 * s, 37 * s, 8 * s, {
            out: O,
            parapet: "#dfd6ba",
            deck: "#69717d",
          }, s, isWinter);
        } else {
          px(5, -38, 37, 8, isWinter ? "#eef5fc" : "#69717d");
        }
        px(5, -31, 37, 31, O);
        px(6, -30, 35, 29, "#c8be9f");
        px(6, -30, 35, 1, "#e6dec3");
        px(6, -29, 35, 2, "#998f73");
        for (let fy = -25; fy <= -6; fy += 5) {
          px(6, fy, 35, 1, "#a69b7e");
          px(6, fy + 1, 35, 1, "#d8cfaf");
        }
        for (let fx = 12; fx <= 36; fx += 6) px(fx, -29, 1, 24, "rgba(104, 95, 75, 0.36)");
        px(6, -5, 35, 4, "#3f434a");
        px(6, -5, 35, 1, "#626873");

        const rightWinXs = [9, 19, 29];
        rightWinXs.forEach((wx, idx) => {
          px(wx, -19, 7, 4, "#7d601c");
          px(wx + 1, -19, 5, 3, "#bf9736");
          px(wx + 1, -19, 5, 1, "#e0bc55");
          // 2-й этаж
          px(wx, -27, 7, 8, "#4f493e");
          px(wx + 1, -26, 5, 6, idx % 2 === 0 ? "#ffd972" : "#5580a8");
          px(wx + 1, -26, 2, 3, idx % 2 === 0 ? "#fff5c0" : "#96c7ed");
          px(wx + 3, -26, 1, 6, "#f2f5fa");
          px(wx + 1, -23, 5, 1, "#f2f5fa");
          px(wx - 1, -20, 9, 1, isWinter ? "#f4f9ff" : "#dfd6ba");
          // 1-й этаж с белой решёткой
          px(wx, -15, 7, 8, "#4f493e");
          px(wx + 1, -14, 5, 6, idx % 2 === 1 ? "#ffd972" : "#5580a8");
          px(wx + 1, -14, 2, 2, idx % 2 === 1 ? "#fff5c0" : "#96c7ed");
          px(wx + 3, -14, 1, 6, "#f2f5fa");
          px(wx + 2, -14, 1, 6, "rgba(242,246,250,0.75)");
          px(wx + 4, -14, 1, 6, "rgba(242,246,250,0.75)");
          px(wx - 1, -8, 9, 1, isWinter ? "#f4f9ff" : "#dfd6ba");
        });
        px(39, -31, 2, 30, "#ebf1f7");
        px(40, -31, 1, 30, "#aebbc9");

        // 3. Боковое крылечко справа с ЗЕЛЁНОЙ ЧЕРЕПИЧНОЙ КРЫШЕЙ 3/4
        px(41, -15, 10, 15, O);
        px(42, -14, 8, 13, "#bfb69b");
        px(42, -4, 8, 3, "#3f434a");
        px(44, -11, 4, 10, "#2b4763");
        px(45, -10, 2, 8, "#ffe28a");
        px(40, -20, 12, 6, "#183324");
        px(41, -19, 10, 4, "#29593e");
        px(41, -19, 10, 1, "#4ca171");
        px(42, -17, 3, 1, "#3d825a");
        px(47, -17, 3, 1, "#3d825a");
        if (isWinter) {
          px(41, -21, 10, 2, "#edf5ff");
          px(42, -22, 8, 1, "#ffffff");
        }

        // 4. Главный вход-портик с объёмными колоннами, гирляндой и светящимися дверями
        px(-33, -18, 24, 18, O);
        px(-32, -17, 22, 16, "#dad1b6");
        px(-32, -17, 22, 2, "#a39a80");
        px(-35, -22, 28, 5, "#3d434f");
        px(-34, -21, 26, 3, "#6e7787");
        px(-34, -21, 26, 1, "#9aa4b5");
        if (isWinter) {
          px(-35, -24, 28, 2, "#eef6ff");
          px(-33, -25, 24, 1, "#ffffff");
          [-40, -24, -8, 14, 30].forEach((ix, i) => px(ix, -41 + (ix > 4 ? 11 : 0), 1, 2 + (i % 2), "#c2e5ff"));
          for (let gi = 0; gi < 7; gi++) {
            const on = Math.sin(t * 4.5 + gi * 1.1) > -0.25;
            px(-33 + gi * 4, -18, 2, 2, on ? garlandCols[gi % garlandCols.length] : "#3a3f4a");
          }
        }
        // Колонны с базами и капителями
        [-32, -13].forEach((cx) => {
          px(cx, -17, 3, 16, "#b8ae93");
          px(cx, -17, 1, 16, "#e8dfc5");
          px(cx - 1, -17, 4, 1, "#cfc5a9");
          px(cx - 1, -3, 4, 1, "#999076");
        });
        px(-28, -14, 14, 12, "#474035");
        px(-27, -13, 6, 10, "#f0f4f8");
        px(-26, -12, 4, 7, "#ffe596");
        px(-26, -12, 2, 3, "#fff8d6");
        px(-20, -13, 6, 10, "#f0f4f8");
        px(-19, -12, 4, 7, "#ffe596");
        px(-19, -12, 2, 3, "#fff8d6");
        // Каменные ступени с бликом
        px(-31, -2, 20, 2, "#8f98a6");
        px(-31, -2, 20, 1, "#bcc5d4");
        px(-33, 0, 24, 2, "#b8c1cf");
        px(-33, 0, 24, 1, "#dce3ef");

        // Развевающийся флаг РФ со светотенью складок
        px(-35, -31, 1, 10, "#d8e0eb");
        px(-34, -31, 8, 2, "#ffffff");
        px(-31, -31, 2, 2, "#dce4f0");
        px(-34, -29 + Math.min(0, flagWave), 8, 2, "#2457b8");
        px(-34, -27 + Math.max(0, flagWave), 8, 2, "#d92b2b");

        // Кованый школьный забор вдоль фасада
        px(-51, -2, 102, 1, "#666e7a");
        for (let fx = -49; fx <= 49; fx += 6) {
          px(fx, -5, 2, 5, "#424854");
          px(fx, -5, 1, 4, "#7c8594");
        }
        if (isWinter) px(-51, -3, 102, 1, "#eef6ff");
        break;
      }

      case "gym": {
        // ФИТНЕС-КЛУБ «АСТРОН» (ул. Йывана Кырли, 42А) — сочный летний 16-bit Stardew Valley 3/4 фасад!
        const shimmer = (t * 0.7) % 1;
        const glowPulse = 0.85 + 0.15 * Math.sin(t * 3.2);
        const Oc = "#473c30";
        const Oo = "#57220a";

        // Подложка: изумрудный газон с бордюром слева и асфальт парковки справа (летом БЕЗ снега!)
        if (isWinter) {
          px(-48, -1, 94, 5, "#b7c9e0");
          px(-46, -1, 90, 3, "#dce8f7");
        } else {
          px(-47, -1, 56, 4, "#4e8a38");
          px(-46, -1, 54, 2, "#6ec24a");
          px(8, -1, 2, 4, "#b8bec9"); // светлый каменный бордюр
          px(10, -1, 36, 4, "#484d57");
          px(11, -1, 34, 1, "#676e7a");
        }

        // 1. 3/4 плоская кровля основного 2-этажного корпуса (-43..+20)
        if (PK) {
          PK.flatRoof(ctx, x - 43 * s, y - 42 * s, 63 * s, 8 * s, {
            out: Oc,
            parapet: "#ede3c4",
            deck: "#595f6b",
          }, s, isWinter);
        } else {
          px(-43, -42, 63, 8, "#595f6b");
        }
        px(-31, -43, 8, 4, "#434852");
        px(-30, -42, 6, 2, "#8790a1");
        px(-29, -42, 4, 1, "#b5bfd1");

        // 2. Левое кремово-бежевое крыло (-43..-10) с табличкой «42А»
        px(-43, -34, 34, 34, Oc);
        px(-42, -33, 32, 32, "#ded4ae");
        px(-42, -31, 32, 2, "#b5ab84"); // глубокая тень под красным фризом
        for (let sx = -36; sx <= -14; sx += 6) {
          px(sx, -30, 1, 26, "#bfb48c");
          px(sx + 1, -30, 1, 26, "#ebe2be");
        }
        px(-42, -16, 32, 1, "#bfb48c");
        px(-42, -15, 32, 1, "#ebe2be");
        px(-42, -4, 32, 3, "#4f545e");
        px(-42, -4, 32, 1, "#707785");
        [-38, -28, -18].forEach((wx, i) => {
          px(wx, -26, 6, 6, "#454036");
          px(wx + 1, -25, 4, 4, i === 1 ? "#ffe28a" : "#5e8fb3");
          px(wx + 1, -25, 2, 2, i === 1 ? "#fff9d6" : "#a8d6f5");
          px(wx + 3, -25, 1, 4, "#f2f5fa");
          px(wx, -20, 6, 1, "#f2ebd4");
        });
        // Служебная дверь + синий домовой знак «42А» в белой кайме
        px(-37, -11, 7, 10, "#383c45");
        px(-36, -10, 5, 9, "#6e7582");
        px(-35, -9, 3, 4, "#8d96a6");
        px(-26, -13, 9, 5, "#153870");
        px(-25, -12, 7, 3, "#2164c4");
        px(-24, -11, 1, 2, "#ffffff");
        px(-22, -11, 2, 1, "#ffffff");
        px(-21, -10, 1, 1, "#ffffff");
        px(-19, -11, 1, 2, "#ffffff");

        // 3. Правое ЯРКО-ОРАНЖЕВОЕ гофрированное крыло (-10..+20) с 4-тоновым объёмом!
        px(-10, -34, 30, 34, Oo);
        px(-9, -33, 28, 32, "#e86820");
        px(-9, -31, 28, 2, "#a8410d"); // тень под красным фризом
        for (let sx = -8; sx <= 16; sx += 3) {
          px(sx, -29, 1, 25, "#bf4b11");
          px(sx + 1, -29, 1, 25, "#ff8b42");
        }
        px(-9, -4, 28, 3, "#464a54");
        px(-9, -4, 28, 1, "#666c7a");
        // 2 панорамных окна тренажёрного зала (видны силуэты тренажёров и тёплый свет!)
        [[-7, -26], [6, -26]].forEach(([wx, wy]) => {
          px(wx, wy, 11, 7, "#4a2410");
          px(wx + 1, wy + 1, 9, 5, "#5c8fad");
          px(wx + 1, wy + 1, 9, 2, "#98c9e6");
          px(wx + 2, wy + 1, 3, 1, "#d9f2ff");
          px(wx + 2, wy + 4, 3, 2, "#ffe28a");
          px(wx + 7, wy + 3, 2, 3, "#2c3240"); // силуэт силовой рамы в зале
          px(wx + 5, wy + 1, 1, 5, "#3d4554");
          px(wx, wy + 7, 11, 1, "#ff9e5e");
        });
        [[-5, -13], [6, -13]].forEach(([wx, wy]) => {
          px(wx, wy, 6, 7, "#3a404d");
          px(wx + 1, wy + 1, 4, 5, "#6595b5");
          px(wx + 1, wy + 1, 2, 2, "#a8d6f5");
        });

        // 4. Объёмный КРАСНЫЙ верхний фриз «фитнес-клуб» со спортивными пиктограммами
        px(-43, -35, 63, 5, "#47141d");
        px(-42, -34, 61, 3, "#c42930");
        px(-42, -34, 61, 1, "#ed4c54");
        px(-42, -32, 61, 1, "#8f1b21");
        for (let li = 0; li < 9; li++) px(-36 + li * 3, -33, 2, 1, "#fff7f7");
        px(-4, -33, 2, 1, "#ffe066");
        px(1, -33, 2, 1, "#ffffff");
        px(6, -33, 2, 1, "#ffe066");
        px(11, -33, 2, 1, "#ffffff");

        // 5. Высокая КРЕМОВАЯ УГЛОВАЯ БАШНЯ «АСТРОН» справа (+19..+42)
        if (PK) {
          PK.flatRoof(ctx, x + 19 * s, y - 52 * s, 23 * s, 8 * s, {
            out: Oc,
            parapet: "#f0e8cc",
            deck: "#595f6b",
          }, s, isWinter);
        } else {
          px(19, -52, 23, 8, "#595f6b");
        }
        px(19, -45, 23, 45, Oc);
        px(20, -44, 21, 43, "#e0d7ad");
        px(20, -44, 2, 43, "#f2ebd0"); // солнечная левая грань башни
        px(38, -44, 3, 43, "#b5ac84"); // правая теневая грань 3/4
        // Красная корона логотипа «Астрон»
        px(20, -43, 21, 6, "#7d171d");
        px(20, -42, 21, 4, "#c72830");
        px(20, -42, 21, 1, "#f04d55");
        for (let ai = 0; ai < 6; ai++) px(22 + ai * 3, -41, 2, 2, "#ffffff");
        // Вертикальный синий зеркальный витраж с диагональными небесными бликами
        px(24, -35, 11, 21, "#323f4f");
        px(25, -34, 9, 19, "#4d7fa3");
        px(26, -33, 7, 17, "#6da3c7");
        px(26, -33, 3, 5, "#a6d8f7");
        px(29, -25, 3, 5, "#a6d8f7");
        const glintY = Math.round(-33 + shimmer * 15);
        px(26, glintY, 7, 2, "#e3f7ff");
        px(24, -28, 11, 1, "#3b4859");
        px(24, -21, 11, 1, "#3b4859");
        px(29, -35, 1, 21, "#3b4859");

        // 6. Выступающий СТЕКЛЯННЫЙ ТАМБУР под толстым КРАСНЫМ КОЗЫРЬКОМ с лампами
        px(20, -14, 19, 4, "#47141d");
        px(21, -13, 17, 2, "#c72830");
        px(21, -13, 17, 1, "#f2525a");
        px(23, -11, 2, 1, "#fff7cc");
        px(29, -11, 2, 1, "#fff7cc");
        px(35, -11, 2, 1, "#fff7cc");
        px(22, -10, 15, 11, "#4f5661");
        px(23, -9, 13, 9, "#969fab");
        px(24, -8, 5, 8, glowPulse > 0.9 ? "#fff2bd" : "#ffd97d");
        px(30, -8, 5, 8, glowPulse > 0.9 ? "#fff2bd" : "#ffd97d");
        px(25, -7, 2, 3, "#ffffff");
        px(31, -7, 2, 3, "#ffffff");
        px(21, 0, 17, 2, "#9ca4b0");
        px(21, 0, 17, 1, "#cfd6e3");
        px(38, -5, 3, 5, "#434852");
        px(38, -5, 3, 1, "#858e9e");

        // 7. Велопаркинг с припаркованным велосипедом, цветущий газон и фонарь-шар!
        for (let bx = 4; bx <= 15; bx += 4) {
          px(bx, -3, 3, 1, "#262b36");
          px(bx, -2, 1, 3, "#262b36");
          px(bx + 2, -2, 1, 3, "#262b36");
        }
        // Маленький спортивный велосипед у стойки
        if (!isWinter) {
          px(5, -2, 2, 2, "#3a4252");
          px(9, -2, 2, 2, "#3a4252");
          px(6, -4, 3, 2, "#ff4d6d");
          px(8, -5, 2, 1, "#dce3f0");
        }
        px(-44, -2, 46, 1, "#2c313d");
        for (let fx = -43; fx <= 1; fx += 6) px(fx, -4, 1, 4, "#3e4454");
        // Пышные кустики с летними цветами на газоне
        [-34, -23, -13].forEach((tx, idx) => {
          drawPixelOval(px, tx, -4, 4, 3, isWinter ? "#214d3d" : "#1f592a");
          drawPixelOval(px, tx, -5, 3, 2, isWinter ? "#387860" : "#48a343");
          if (isWinter) {
            px(tx - 2, -7, 5, 2, "#eef6ff");
          } else {
            px(tx - 1, -6, 2, 1, "#8ae060");
            px(tx + 1, -4, 1, 1, idx % 2 === 0 ? "#ff6b8b" : "#ffe066");
          }
        });
        // Круглый белый фонарь-шар с тёплым ореолом
        px(-47, -14, 1, 14, "#343a47");
        px(-48, -1, 3, 2, "#343a47");
        drawPixelDitherHalo(px, -47, -16, 5, 5, "rgba(255, 245, 196, 0.25)", "rgba(255, 224, 140, 0.14)");
        px(-48, -17, 3, 3, "#fff9e0");
        px(-47, -16, 1, 1, "#ffffff");
        break;
      }

      case "newyear_tree": {
        drawPixelOval(px, 0, 2, 19, 4, "rgba(22, 36, 68, 0.28)");
        px(-4, -5, 8, 7, "#362016");
        px(-3, -5, 6, 6, "#66402b");
        px(-1, -4, 2, 5, "#8a5a3c");

        const tiers = [
          { ty: -6, hw: 19, h: 9 },
          { ty: -14, hw: 16, h: 9 },
          { ty: -22, hw: 12, h: 9 },
          { ty: -30, hw: 8, h: 8 },
          { ty: -37, hw: 5, h: 7 },
        ];
        tiers.forEach((tr) => {
          for (let row = 0; row < tr.h; row++) {
            const w = Math.max(1, tr.hw - Math.floor((row * tr.hw) / (tr.h + 1)));
            const ry = tr.ty - row;
            px(-w - 1, ry, w * 2 + 2, 1, "#183328");
            px(-w, ry, w * 2, 1, row < 2 ? "#1c4a35" : row < 5 ? "#286b4c" : "#3b8f68");
            if (row >= 3 && w > 2) px(-w + 1, ry, Math.max(1, Math.floor(w * 0.65)), 1, "#54b082");
          }
          px(-tr.hw + 1, tr.ty + 1, 2, 1, "#1c4a35");
          px(tr.hw - 3, tr.ty + 1, 2, 1, "#1c4a35");
          px(-tr.hw + 2, tr.ty - tr.h + 2, Math.max(2, Math.floor(tr.hw * 0.45)), 1, "#eef6ff");
          px(Math.floor(tr.hw * 0.4), tr.ty - tr.h + 2, Math.max(2, Math.floor(tr.hw * 0.45)), 1, "#eef6ff");
        });

        const starGlow = Math.sin(t * 5) > 0;
        drawPixelDitherHalo(px, 0, -47, 7, 7, "rgba(255, 224, 102, 0.28)", "rgba(255, 210, 90, 0.18)");
        px(-1, -51, 2, 7, starGlow ? "#fff7bd" : "#f2c54b");
        px(-4, -48, 8, 2, starGlow ? "#fff7bd" : "#f2c54b");
        px(-2, -49, 4, 4, "#ffe066");
        px(-1, -48, 2, 2, "#ffffff");

        const bulbCols = ["#ff4d6d", "#ffe066", "#72efdd", "#ff99c8"];
        const bulbs = [
          [-13, -9], [-5, -8], [4, -10], [12, -8],
          [-10, -17], [-2, -16], [7, -17], [11, -15],
          [-7, -25], [2, -24], [7, -25],
          [-4, -33], [3, -32], [-1, -39],
        ];
        bulbs.forEach(([bx, by], i) => {
          const on = Math.sin(t * 4.2 + i * 1.1) > -0.2;
          const col = bulbCols[i % bulbCols.length];
          if (on) {
            px(bx - 1, by, 4, 2, "rgba(255, 240, 180, 0.28)");
            px(bx, by - 1, 2, 4, "rgba(255, 240, 180, 0.28)");
          }
          px(bx, by, 2, 2, on ? col : "#2a3f36");
          if (on) px(bx, by, 1, 1, "#ffffff");
        });

        px(-16, -4, 7, 6, "#3b1b26"); px(-15, -3, 5, 4, "#ff4d6d"); px(-13, -3, 1, 4, "#ffe066"); px(-14, -5, 3, 1, "#ffe066");
        px(9, -4, 7, 6, "#1b2e47"); px(10, -3, 5, 4, "#4fa8eb"); px(12, -3, 1, 4, "#ffffff"); px(11, -5, 3, 1, "#ffffff");
        px(-6, -3, 6, 5, "#422b15"); px(-5, -2, 4, 3, "#f2c54b"); px(-4, -2, 2, 3, "#ff4d6d");
        break;
      }

      case "dasha_house": {
        // ДОМ ДАШИ — ул. Мира, 18, подъезд №2 (богатый 16-bit Stardew Valley кирпичный фасад 3/4!)
        const Ob = "#453218";
        const Om = "#3d141c";

        // Подложка у дома: осенний газон + зелёно-жёлтый бордюр + асфальтовая отмостка
        if (isWinter) {
          px(-53, -1, 104, 4, "#c2d6f0");
          px(-50, -2, 28, 2, "#eef6ff");
          px(14, -2, 28, 2, "#eef6ff");
        } else {
          px(-53, -1, 104, 2, "#545963");
          // Фирменный зелёно-жёлтый дворовый бордюр!
          for (let kx = -52; kx < 48; kx += 8) {
            px(kx, 1, 4, 1, "#4ca64c");
            px(kx + 4, 1, 4, 1, "#ebd042");
          }
          px(-52, 2, 102, 2, isAutumn ? "#9c7438" : "#5a8f40");
          if (isAutumn) {
            [-42, -26, -14, 12, 28, 41].forEach((lx, i) => {
              px(lx, 2, 3, 1, i % 2 === 0 ? "#db6e25" : "#f2be38");
            });
          }
        }

        // 1. Высокая угловая 8-этажная секция в глубине справа (+26..+49)
        px(26, -52, 23, 52, Ob);
        px(27, -3, 21, 2, "#302724");
        px(27, -10, 21, 7, "#5c636e");
        px(27, -8, 21, 1, "#d4b052");
        px(27, -5, 21, 1, "#d4b052");
        px(27, -17, 21, 7, "#c2654c");
        px(27, -45, 21, 28, "#d4af57");
        for (let ky = -43; ky <= -19; ky += 3) px(27, ky, 21, 1, "rgba(138, 100, 34, 0.28)");
        px(25, -53, 25, 8, Om);
        px(26, -52, 23, 6, "#822a36");
        px(26, -52, 23, 2, "#a83e4d");
        if (isWinter) px(26, -54, 23, 2, "#eef6ff");
        for (let wy = -49; wy <= -14; wy += 7) {
          [29, 36, 42].forEach((wx) => {
            const lit = (wx + wy) % 3 !== 0;
            px(wx, wy, 4, 4, "#3b342b");
            px(wx + 1, wy + 1, 2, 2, lit ? "#ffe28a" : "#5b87ad");
          });
        }

        // 2. Основной 6-этажный кирпичный корпус ул. Мира, 18 (-51..+38)
        px(-51, -46, 89, 46, Ob);
        px(-50, -3, 87, 2, "#302724");
        // 1-й этаж: тёмно-серый кирпич с 2 жёлтыми полосами и светлым карнизом
        px(-50, -11, 87, 8, "#5c646e");
        px(-50, -9, 87, 1, "#495059");
        px(-50, -8, 87, 1, "#d9b452");
        px(-50, -5, 87, 1, "#d9b452");
        px(-50, -12, 87, 1, "#f2ead5");
        // Синяя адресная табличка «ул. Мира, 18» на фасаде слева!
        px(-47, -14, 9, 3, "#153870");
        px(-46, -13, 7, 1, "#ffffff");
        // 2-й этаж: тёплый терракотовый кирпич с фактурой
        px(-50, -18, 87, 6, "#c2654c");
        px(-50, -18, 87, 1, "#de836a");
        px(-50, -13, 87, 1, "#994a36");
        // 3–5-й этажи: тёплый силикатный жёлто-охристый кирпич Stardew (4 тона кладки!)
        px(-50, -38, 87, 20, "#d9b760");
        px(-50, -38, 87, 2, "#b38d39"); // глубокая тень под карнизом мансарды
        for (let ky = -36; ky <= -20; ky += 3) {
          px(-50, ky, 87, 1, "rgba(145, 106, 35, 0.30)");
          for (let kx = -48 + (ky % 2) * 3; kx <= 34; kx += 6) {
            px(kx, ky + 1, 3, 1, (kx + ky) % 4 === 0 ? "#edd182" : "#c7a34c");
          }
        }

        // 3. 3/4 БОРДОВАЯ МАНСАРДА (6-й этаж) с рельефными фальцами, ограждением и трубами
        px(-52, -48, 91, 10, Om);
        px(-51, -47, 89, 8, "#852b37");
        px(-51, -47, 89, 2, "#ad4050");
        px(-51, -47, 89, 1, "#c45465");
        px(-51, -40, 89, 1, "#5c1a23");
        for (let rx = -48; rx <= 35; rx += 5) {
          px(rx, -46, 1, 6, "#691e28");
          px(rx + 1, -46, 1, 6, "#9c3544");
        }
        px(-50, -50, 87, 1, "#70798a");
        for (let rx = -49; rx <= 35; rx += 5) px(rx, -49, 1, 2, "#505866");
        if (isWinter) {
          px(-52, -49, 91, 2, "#eef6ff");
          px(-50, -50, 87, 1, "#ffffff");
        }

        // 4. Три терракотовые пилястры подъездов + трубы + белые водостоки
        [-31, -5, 21].forEach((pxX) => {
          px(pxX, -47, 8, 44, "#994935");
          px(pxX + 1, -47, 6, 44, "#c4664d");
          px(pxX + 1, -47, 1, 44, "#de836a");
          px(pxX + 1, -53, 6, 5, "#4f3a1b");
          px(pxX + 2, -52, 4, 4, "#d4af57");
          px(pxX + 1, -54, 6, 2, "#852b37");
          if (isWinter) px(pxX + 1, -55, 6, 1, "#ffffff");
          for (let sy = -44; sy <= -16; sy += 7) {
            px(pxX + 2, sy, 4, 4, "#382b25");
            px(pxX + 3, sy + 1, 2, 2, "#ffe285");
          }
          px(pxX - 1, -46, 1, 44, "#f0f5fc");
          px(pxX - 2, -46, 1, 44, "rgba(65, 50, 35, 0.28)");
        });

        // 5. Белые пластиковые окна квартир + сердечко в окне Даши!
        const winXs = [-46, -39, -21, -13, 5, 13, 30];
        const floorsY = [-45, -36, -29, -23, -17, -10];
        floorsY.forEach((wy, fi) => {
          winXs.forEach((wx, wi) => {
            const lit = (fi + wi) % 3 !== 1;
            if (fi === 0) {
              px(wx - 1, wy - 2, 7, 2, "#5c1a23");
              px(wx, wy - 1, 5, 1, "#f0f5fc");
            }
            px(wx, wy, 5, 5, "#423930");
            px(wx + 1, wy + 1, 3, 3, lit ? "#ffe28a" : "#5885ab");
            px(wx + 1, wy + 1, 1, 2, lit ? "#fff8d6" : "#99c9f0");
            px(wx + 2, wy + 1, 1, 3, "#f2f6fc");
            px(wx, wy + 4, 5, 1, "#f0f5fc");
            if (fi === 2 && wi === 4) {
              px(wx + 1, wy + 1, 3, 3, "#ffed9e");
              px(wx + 2, wy + 2, 1, 1, "#ff4d6d");
            }
          });
        });

        // 6. Бордовые козырьки подъездов + центральный подъезд Даши №2
        [-31, 21].forEach((ex) => {
          px(ex - 2, -9, 12, 3, Om);
          px(ex - 1, -8, 10, 1, "#9c3240");
          if (isWinter) px(ex - 2, -10, 12, 1, "#ffffff");
          px(ex + 1, -6, 6, 6, "#2c313d");
          px(ex + 2, -5, 4, 5, "#4a5263");
        });

        drawPixelDitherHalo(px, -1, -4, 11, 6, "rgba(255, 226, 136, 0.26)", "rgba(255, 196, 98, 0.15)");
        px(-8, -10, 14, 3, Om);
        px(-7, -9, 12, 1, "#ad3b4a");
        if (isWinter) px(-8, -11, 14, 1, "#ffffff");
        px(-5, -7, 8, 7, "#262b36");
        px(-4, -6, 6, 6, "#495163");
        px(-1, -5, 2, 4, "#ffe596");
        // Синяя табличка подъезда «2» над средним подъездом
        px(-4, -14, 6, 4, "#153870");
        px(-3, -13, 4, 2, "#2164c4");
        px(-2, -13, 2, 1, "#ffffff");
        px(-1, -12, 1, 1, "#ffffff");
        px(-2, -11, 2, 1, "#ffffff");

        const puff = Math.floor((t * 6) % 6);
        px(-2 + puff * 0.4, -56 - puff, 2, 2, "rgba(248, 244, 236, 0.62)");
        break;
      }

      case "kb_shop": {
        // «КРАСНОЕ&БЕЛОЕ», бульвар 75-летия Победы, 7А — 16-bit Stardew Valley 3/4 фасад!
        const O = "#332926";
        if (PK) PK.shadowEllipse(ctx, x, y + 2 * s, 48, 5, s, 0.24);

        // Асфальт и светлый бордюр перед магазином
        px(-48, -1, 96, 4, "#63676e");
        px(-48, -1, 96, 1, "#8d929c");
        px(-30, 2, 4, 1, "#e2e6ed");
        px(26, 2, 4, 1, "#e2e6ed");

        // ===== Нижние этажи 16-этажки «Ясной поляны» над пристройкой =====
        const towerTop = -70;
        px(-45, towerTop - 1, 90, 46, O);
        px(-44, towerTop, 88, 44, "#eae6dd");
        px(-44, towerTop, 88, 2, "#63483b");
        for (let f = 0; f < 4; f++) {
          const fy = towerTop + 3 + f * 10;
          const topFloor = f === 0;
          for (let b = 0; b < 8; b++) {
            const bx = -43 + b * 11;
            if (b % 2 === 0) {
              // Остеклённая лоджия с небесными бликами
              px(bx, fy, 10, 9, "#f4f5f2");
              px(bx + 1, fy + 1, 8, 4, topFloor ? "#3862ad" : "#8b963e");
              px(bx + 1, fy + 1, 8, 1, topFloor ? "#6e99e6" : "#b5bd59");
              px(bx + 2, fy + 2, 2, 2, topFloor ? "#b8dcff" : "#d6de85");
              px(bx + 1, fy + 6, 8, 2, "#d8dad4");
              px(bx + 4, fy + 1, 1, 4, "#f4f5f2");
            } else {
              // Фактурная терракотовая кирпичная вставка с окном
              px(bx, fy, 10, 9, "#bf6d43");
              px(bx, fy, 10, 1, "#d9855b");
              px(bx, fy + 8, 10, 1, "#9e5530");
              px(bx + 3, fy + 2, 4, 5, "#f4f5f2");
              px(bx + 4, fy + 3, 2, 3, (f + b) % 3 === 0 ? "#ffe28a" : "#3a5775");
            }
          }
        }
        px(40, towerTop + 2, 4, 42, "#63483b");
        px(-22, towerTop + 2, 1, 42, "rgba(48, 34, 28, 0.32)");
        px(-44, -28, 88, 2, "#a3a9b0");

        // ===== Торговая пристройка с 4-тоновым оранжевым фризом и витринами =====
        px(-45, -26, 90, 26, O);
        px(-44, -25, 88, 7, "#eb5812");
        px(-44, -25, 88, 1, "#ff8c4d");
        px(-44, -24, 88, 1, "#ff7229");
        px(-44, -19, 88, 1, "#b33d09");
        for (let sx = -38; sx < 44; sx += 8) {
          px(sx, -24, 1, 5, "#c9450a");
          px(sx + 1, -24, 1, 5, "#ff7d3b");
        }
        // Витражи в белых рамах (сквозь стекло видны полки с газявой и хрумками!)
        px(-44, -18, 88, 15, "#eff2ee");
        for (let vx = -43; vx < 43; vx += 6) {
          px(vx, -17, 5, 2, "#2c343d");
          px(vx, -14, 5, 6, "#202730");
          px(vx, -7, 5, 3, "#262e38");
          // Подсвеченные товары за витриной К&Б слева и в центре
          if (vx < 10) {
            px(vx + 1, -12, 1, 2, "#ff5964"); // газява
            px(vx + 3, -12, 1, 2, "#ffd166"); // хрумки
            px(vx + 2, -10, 2, 1, "#6ec6ff");
          }
          px(vx + 1, -14, 1, 4, "rgba(185, 215, 245, 0.36)");
        }
        px(12, -4, 32, 3, "#4f372e");

        // Аптека справа: светящийся зелёный крест и синяя табличка
        drawPixelDitherHalo(px, 23, -22, 4, 4, "rgba(80, 230, 120, 0.24)", "rgba(80, 230, 120, 0.12)");
        px(22, -24, 3, 5, "#28a848");
        px(21, -23, 5, 3, "#3bd162");
        px(22, -23, 3, 1, "#a8ffbe");
        px(27, -23, 8, 1, "#ffffff");
        px(27, -21, 6, 1, "#ffffff");
        px(37, -24, 6, 3, "#1e56a0");
        px(38, -23, 4, 1, "#ffffff");

        // Кондиционер слева с решёткой вентилятора
        px(-42, -11, 6, 8, "#e2e6eb");
        px(-41, -10, 4, 6, "#b5bcc7");
        px(-40, -9, 2, 4, "#6f7785");

        // Плиточное крыльцо 3/4, ступеньки с жёлтой полосой и пандус
        px(-24, -4, 40, 4, "#30353d");
        px(-24, -4, 40, 1, "#555d69");
        for (let tx = -22; tx < 16; tx += 5) px(tx, -3, 1, 3, "#3d434d");
        px(-30, -3, 6, 3, "#3d434d");
        px(-28, -2, 4, 2, "#555d69");
        px(-30, 0, 6, 1, "#f0c424");
        for (let r = 0; r < 24; r++) px(16 + r, -4 + Math.floor(r / 6), 1, 4 - Math.floor(r / 6), "#353b45");

        // ===== Объёмный серый входной портал К&Б =====
        px(-17, -31, 30, 30, O);
        px(-16, -30, 28, 8, "#8f959e");
        px(-16, -30, 28, 1, "#b8bec7");
        px(-16, -29, 28, 1, "#a3a9b3");
        px(-16, -23, 28, 1, "#6b7078");
        px(-16, -22, 3, 19, "#8f959e");
        px(-15, -22, 1, 19, "#b8bec7");
        px(9, -22, 3, 19, "#8f959e");
        px(11, -22, 1, 19, "#6b7078");
        // Светящаяся ниша входа
        px(-13, -22, 22, 2, "#636870");
        px(-11, -21, 9, 1, "#fff9d6");
        drawPixelDitherHalo(px, -7, -14, 7, 7, "rgba(255, 240, 185, 0.20)", "rgba(255, 220, 140, 0.10)");
        // Белая стеклянная дверь К&Б с тёплым светом магазина внутри
        px(-11, -19, 9, 16, "#f2f4f0");
        px(-10, -18, 3, 14, "#28323d");
        px(-6, -18, 3, 14, "#28323d");
        px(-10, -17, 2, 4, "#6f99bd");
        px(-6, -17, 2, 4, "#6f99bd");
        px(-10, -11, 7, 1, "#f2f4f0");
        px(-10, -7, 2, 2, "#e02828");
        px(-2, -14, 2, 2, "#e02828");
        // Соседняя дверь аптеки
        px(0, -21, 8, 2, "#2c3038");
        px(1, -20, 6, 1, "#d2d6de");
        px(0, -19, 8, 16, "#2c3038");
        px(1, -18, 6, 14, "#404a54");
        px(2, -17, 2, 4, "#7ea6c7");
        px(3, -13, 2, 2, "#f59031");
        px(-1, -16, 1, 12, "#eb5812");
        px(-2, -16, 1, 5, "#eb5812");
        px(8, -16, 1, 12, "#eb5812");
        px(9, -16, 1, 5, "#eb5812");

        // Металлические перила с верхним бликом
        px(-24, -9, 40, 1, "#262b33");
        px(-24, -10, 40, 1, "rgba(180, 192, 210, 0.45)");
        for (let rx = -24; rx <= 15; rx += 3) px(rx, -9, 1, 5, "#262b33");
        for (let r = 0; r < 6; r++) px(-30 + r, -6 - Math.floor(r / 2), 1, 1, "#262b33");
        px(-30, -6, 1, 4, "#262b33");
        for (let r = 0; r < 26; r++) px(16 + r, -9 + Math.floor(r / 6), 1, 1, "#262b33");
        for (let r = 0; r < 26; r += 4) px(16 + r, -9 + Math.floor(r / 6), 1, 4, "#262b33");
        break;
      }

      default:
        drawCottage(ctx, x, y, s, isWinter);
    }
  }

  /* ==================== 16-БИТНЫЕ ГОПНИКИ И ДВОРОВЫЙ КОТ ==================== */
  function drawGopnik(ctx, x, y, s, opts) {
    const o = opts || {};
    const t = o.t || 0;
    const variant = o.variant || "adidas"; // skinny | adidas | boss_gopnik
    const state = o.state || "walk";        // squat | walk | windup | attack | hurt | ko
    const facingLeft = !!o.facingLeft;
    const hurtFlash = !!o.hurtFlash;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (facingLeft) ctx.scale(-1, 1);

    const px = pxHelper(ctx, 0, 0, s);
    const O = "#221a2b";
    const S1 = hurtFlash ? "#ffffff" : "#edc09f";
    const S2 = hurtFlash ? "#ffe6ea" : "#cf9a78";
    const T1 = hurtFlash ? "#ffffff" : (variant === "boss_gopnik" ? "#1e1a24" : variant === "skinny" ? "#293347" : "#151822");
    const T2 = hurtFlash ? "#ffe6ea" : (variant === "boss_gopnik" ? "#342d40" : variant === "skinny" ? "#3e4d69" : "#262b3b");
    const stripe = "#eef3fa";
    const isBoss = variant === "boss_gopnik";

    drawPixelOval(px, 0, 2, isBoss ? 12 : 9, 2, "rgba(12, 16, 28, 0.34)");

    if (state === "ko") {
      // Лежит нокаутированный со звёздочками
      px(-11, -7, 22, 8, O);
      px(-10, -6, 20, 6, T1);
      px(-8, -5, 10, 2, stripe);
      px(7, -8, 6, 7, O);
      px(8, -7, 4, 5, S1);
      px(7, -9, 7, 3, "#14161e");
      const sx1 = Math.round(Math.cos(t * 7) * 6);
      const sx2 = Math.round(Math.cos(t * 7 + Math.PI) * 6);
      px(9 + sx1, -13, 2, 2, "#ffe066");
      px(9 + sx2, -11, 2, 2, "#72efdd");
      ctx.restore();
      return;
    }

    const squatDrop = state === "squat" ? 5 : 0;
    const step = state === "walk" ? Math.round(Math.sin(t * 14) * 2) : 0;
    const bob = state === "walk" ? Math.abs(step) % 2 : 0;

    // Ноги (в позе «на кортах» или в стойке, с 3 полосками Adidas!)
    if (state === "squat") {
      px(-7, -11, 14, 11, O);
      px(-6, -10, 5, 9, T1);
      px(1, -10, 5, 9, T1);
      px(-5, -9, 1, 7, stripe);
      px(4, -9, 1, 7, stripe);
      px(-8, -2, 6, 3, O); px(-7, -1, 4, 1, "#eef2f7");
      px(2, -2, 6, 3, O);  px(3, -1, 4, 1, "#eef2f7");
    } else {
      px(-6 - step, -11, 5, 11, O);
      px(-5 - step, -10, 3, 9, T1);
      px(-5 - step, -9, 1, 7, stripe);
      px(1 + step, -11, 5, 11, O);
      px(2 + step, -10, 3, 9, T1);
      px(4 + step, -9, 1, 7, stripe);
      px(-7 - step, -2, 6, 3, O); px(-6 - step, -1, 4, 1, "#eef2f7");
      px(1 + step, -2, 6, 3, O);  px(2 + step, -1, 4, 1, "#eef2f7");
    }

    // Олимпийка Adidas с лампасами (у главаря шире + золотая цепь!)
    const tw = isBoss ? 14 : 12;
    const tx = -Math.floor(tw / 2);
    px(tx - 1, -22 + squatDrop - bob, tw + 2, 12, O);
    px(tx, -21 + squatDrop - bob, tw, 10, T1);
    px(tx + 2, -20 + squatDrop - bob, tw - 4, 5, T2);
    // Молния + 3 полоски на рукавах
    px(0, -21 + squatDrop - bob, 1, 10, "#9aa4b8");
    if (isBoss) {
      // Золотая цепь главаря «Борзого»
      px(-3, -20 + squatDrop - bob, 6, 2, "#f2c54b");
      px(-2, -18 + squatDrop - bob, 4, 1, "#ffe07d");
    }

    // Руки + замах удара
    const punchX = state === "attack" ? 8 : state === "windup" ? -3 : 3;
    const punchY = state === "attack" ? -18 : state === "windup" ? -22 : -17;
    px(tx - 3, -20 + squatDrop - bob, 3, 8, O);
    px(tx - 2, -19 + squatDrop - bob, 1, 6, stripe);
    px(punchX, punchY + squatDrop - bob, state === "attack" ? 7 : 4, 4, O);
    px(punchX + 1, punchY + 1 + squatDrop - bob, state === "attack" ? 5 : 2, 2, state === "attack" ? S1 : stripe);
    if (state === "attack") {
      px(punchX + 5, punchY + squatDrop - bob, 3, 3, "#ffe066"); // блеск кулака!
    }

    // Голова и чёрная кепка-восьмиклинка!
    px(-5, -31 + squatDrop - bob, 10, 9, O);
    px(-4, -30 + squatDrop - bob, 8, 7, S1);
    px(-3, -24 + squatDrop - bob, 6, 1, S2);
    // Ухмылка и наглые брови
    px(-1, -28 + squatDrop - bob, 4, 1, "#1e1a22");
    px(1, -27 + squatDrop - bob, 2, 2, "#14161e");
    px(0, -25 + squatDrop - bob, 3, 1, "#9e5a50");
    // Кепка с козырьком вперёд
    px(-6, -34 + squatDrop - bob, 12, 4, O);
    px(-5, -33 + squatDrop - bob, 10, 3, "#191c26");
    px(-3, -33 + squatDrop - bob, 6, 1, "#33394d");
    px(3, -31 + squatDrop - bob, 6, 2, "#10121a"); // козырёк кепки!

    if (isBoss) {
      // Красная повязка/значок главаря
      px(-4, -35 + squatDrop - bob, 8, 1, "#ff4d6d");
    }

    ctx.restore();
  }

  function drawPixelCat(ctx, x, y, s, t) {
    const px = pxHelper(ctx, x, y, s);
    const blink = (t % 4.5) < 0.18;
    const tailWag = Math.round(Math.sin(t * 3.5));
    px(-4, -6, 8, 6, "#14161e");
    px(-3, -5, 6, 4, "#e69d55"); // рыжий уютный котик
    px(-2, -4, 4, 3, "#f7c48b");
    // Голова и ушки
    px(-4, -11, 7, 5, "#14161e");
    px(-3, -10, 5, 4, "#e69d55");
    px(-4, -12, 2, 2, "#e69d55");
    px(1, -12, 2, 2, "#e69d55");
    if (!blink) {
      px(-2, -9, 1, 1, "#1f2e1a");
      px(0, -9, 1, 1, "#1f2e1a");
    }
    px(-1, -8, 1, 1, "#ff8fa3"); // розовый носик
    // Хвостик
    px(4, -3 + tailWag, 3, 2, "#d1843b");
    px(6, -5 + tailWag, 2, 2, "#f7c48b");
  }

  /* ==================== 48×48 16-БИТНЫЕ RPG-ПОРТРЕТЫ ДЛЯ ДИАЛОГОВ ==================== */
  const portraitCache = new Map();
  const portraitUrlCache = new Map();

  function buildPortraitCanvas(who, expr, winter) {
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext("2d");
    const r = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const O = "#110d15";

    // Фон рамки портрета (тёмно-синий / розовый / бордовый под персонажа)
    const bgTop = who === "koroleva" ? "#3b1422" : who === "bus" ? "#162d4d" : who === "dasha" ? "#261836" : "#15233d";
    const bgBot = who === "koroleva" ? "#1c0a12" : who === "bus" ? "#0d1b30" : who === "dasha" ? "#140c1f" : "#0b1426";
    r(0, 0, 48, 26, bgTop);
    r(0, 26, 48, 22, bgBot);
    // Лёгкий дизеринг фона
    for (let dx = 0; dx < 48; dx += 2) {
      r(dx, 25, 1, 1, bgBot);
      r(dx + 1, 26, 1, 1, bgTop);
    }

    if (who === "bus") {
      // Портрет маршрутки №30 с жёлто-зелёным LED-табло
      r(6, 8, 36, 34, "#12151f");
      r(8, 10, 32, 30, "#f0f4fa");
      r(8, 10, 32, 3, "#ffffff");
      r(11, 13, 26, 5, "#10141c");
      r(13, 14, 22, 3, "#d8ff5c"); // LED 30 Чайковая
      r(10, 19, 28, 12, "#151822");
      r(12, 20, 24, 10, "#8ebee6");
      r(13, 21, 7, 7, "#cce8ff");
      // Водитель в кабине
      r(22, 22, 6, 5, "#f3c5a2");
      r(22, 21, 6, 2, "#4a382c");
      r(20, 27, 10, 3, "#3b5240");
      // Фары
      r(10, 33, 6, 4, "#fff6b3");
      r(32, 33, 6, 4, "#fff6b3");
      r(18, 34, 12, 3, "#1a3b7a");
      r(20, 35, 8, 1, "#ffe066");
      return c;
    }

    if (who === "gopnik") {
      // Портрет дворового гопника в кепке и олимпийке Adidas!
      r(8, 34, 32, 14, O);
      r(9, 35, 30, 13, "#151822");
      r(11, 37, 26, 11, "#252b3d");
      r(19, 33, 10, 4, "#edc09f");
      r(23, 35, 2, 13, "#9aa4b8");
      // 3 белые полосы на плечах
      r(11, 36, 2, 10, "#eef3fa"); r(14, 36, 2, 10, "#eef3fa");
      r(35, 36, 2, 10, "#eef3fa"); r(32, 36, 2, 10, "#eef3fa");
      // Лицо
      r(14, 13, 20, 20, O);
      r(15, 14, 18, 18, "#edc09f");
      r(17, 30, 14, 2, "#cf9a78");
      // Наглая бровь и ухмылка с семечкой
      r(16, 18, 6, 2, "#241d1a");
      r(26, 19, 6, 2, "#241d1a");
      r(18, 21, 3, 2, "#1c1e26"); r(18, 21, 1, 1, "#ffffff");
      r(27, 21, 3, 2, "#1c1e26"); r(27, 21, 1, 1, "#ffffff");
      r(23, 24, 2, 2, "#cf9a78");
      r(20, 28, 7, 1, "#9e5a50");
      r(26, 27, 2, 2, "#222530"); // семечка!
      // Чёрная кепка-восьмиклинка с козырьком
      r(11, 6, 26, 9, O);
      r(12, 7, 24, 7, "#1a1e29");
      r(15, 8, 18, 3, "#31384d");
      r(14, 12, 24, 3, "#0e1017");
      return c;
    }

    if (who === "koroleva") {
      const H1 = "#b89a64", H2 = "#e6cc95", H3 = "#faebc8";
      const S1 = "#f5cfb8", S2 = "#dfa98e";
      const B1 = "#11131a", B2 = "#232736";
      // Золотая корона сверху
      r(17, 2, 14, 6, O);
      r(18, 3, 12, 4, "#f2c54b");
      r(18, 1, 2, 2, "#ffe07d"); r(23, 0, 2, 3, "#ffe07d"); r(28, 1, 2, 2, "#ffe07d");
      r(23, 4, 2, 2, expr === "rage" ? "#ff2a4b" : "#ff4d6d");

      // Светлое каре (задний слой)
      r(10, 8, 28, 26, O);
      r(11, 9, 26, 24, H2);
      r(11, 24, 6, 9, H1);
      r(31, 24, 6, 9, H1);

      // Чёрная водолазка + высокий воротник + белый ремешок сумочки
      r(8, 34, 32, 14, O);
      r(9, 35, 30, 13, B1);
      r(11, 36, 26, 12, B2);
      r(18, 31, 12, 6, O);
      r(19, 32, 10, 5, B1);
      r(12, 35, 3, 13, "#eef2f7"); // ремешок белой сумочки!

      // Лицо
      r(14, 13, 20, 19, O);
      r(15, 14, 18, 17, S1);
      r(16, 29, 16, 2, S2);
      // Брови
      if (expr === "rage") {
        r(17, 17, 5, 1, "#7a5e32"); r(21, 18, 2, 1, "#7a5e32");
        r(26, 17, 5, 1, "#7a5e32"); r(25, 18, 2, 1, "#7a5e32");
      } else {
        r(17, 17, 5, 1, "#9c7f4e");
        r(26, 17, 5, 1, "#9c7f4e");
      }
      // Очки
      const glint = expr === "rage";
      r(16, 19, 7, 5, "#6f7f94");
      r(17, 20, 5, 3, glint ? "#ffffff" : "#d9eeff");
      r(25, 19, 7, 5, "#6f7f94");
      r(26, 20, 5, 3, glint ? "#ffffff" : "#d9eeff");
      r(23, 20, 2, 1, "#6f7f94");
      if (!glint) {
        r(19, 20, 2, 3, "#222938"); r(19, 20, 1, 1, "#ffffff");
        r(27, 20, 2, 3, "#222938"); r(27, 20, 1, 1, "#ffffff");
      }
      // Нос и ягодная помада
      r(23, 24, 2, 2, S2);
      r(21, 27, 6, 2, expr === "defeated" ? "#8c233a" : "#c24468");
      r(22, 27, 4, 1, "#eb7395");
      // Прямая блондинистая чёлка и боковые пряди
      r(13, 8, 22, 7, H2);
      r(15, 9, 18, 3, H3);
      r(13, 14, 4, 15, H2);
      r(31, 14, 4, 15, H2);
      return c;
    }

    if (who === "dasha") {
      const H1 = "#0d0a10", H2 = "#1d1724", H3 = "#382c42", H4 = "#524161";
      const S1 = "#f8d6bf", S2 = "#e4b296", S3 = "#fff0e6";

      // Задний слой длинных прямых волос или капюшона
      if (winter) {
        r(9, 6, 30, 30, O);
        r(10, 7, 28, 28, "#161822");
        r(12, 8, 24, 3, "#2d3245");
      } else {
        r(9, 6, 30, 42, O);
        r(10, 7, 28, 41, H1);
        r(11, 8, 26, 38, H2);
        r(12, 12, 3, 28, H3);
        r(33, 12, 3, 28, H3);
      }

      // Плечи / одежда
      if (winter) {
        // Приталенная чёрная шубка + шарф
        r(9, 34, 30, 14, O);
        r(10, 35, 28, 13, "#1a1c26");
        r(12, 37, 24, 4, "#2c3042");
        r(15, 32, 18, 5, O);
        r(16, 33, 16, 3, "#232636");
      } else {
        // Ключицы, серебряный крестик и чёрный топ в белый горошек!
        r(13, 33, 22, 15, O);
        r(14, 34, 20, 6, S1);
        r(20, 31, 8, 4, S1);
        // Серебряная цепочка с крестиком
        r(18, 34, 1, 2, "#dce6f5"); r(29, 34, 1, 2, "#dce6f5");
        r(19, 36, 10, 1, "#dce6f5");
        r(23, 37, 2, 3, "#ffffff"); r(22, 38, 4, 1, "#ffffff");
        // Кроп-топ в горошек
        r(14, 40, 20, 8, "#161822");
        r(16, 42, 2, 2, "#f7f5f0"); r(22, 43, 2, 2, "#f7f5f0"); r(29, 41, 2, 2, "#f7f5f0");
        r(20, 46, 2, 2, "#f7f5f0"); r(26, 45, 2, 2, "#f7f5f0");
      }

      // Нежное лицо Даши
      r(14, 12, 20, 21, O);
      r(15, 13, 18, 19, S1);
      r(17, 13, 14, 2, S3);
      r(17, 30, 14, 2, S2);
      // Изящные брови
      r(17, 17, 5, 1, H2);
      r(26, 17, 5, 1, H2);
      // Зелёные глаза с чёткими чёрными стрелками!
      r(16, 19, 6, 1, H1); r(15, 19, 1, 1, H1); // стрелка левая
      r(26, 19, 6, 1, H1); r(32, 19, 1, 1, H1); // стрелка правая
      r(17, 20, 4, 3, "#5d844e");
      r(18, 20, 2, 2, "#1f2e1a");
      r(17, 20, 1, 1, "#ffffff");
      r(27, 20, 4, 3, "#5d844e");
      r(28, 20, 2, 2, "#1f2e1a");
      r(27, 20, 1, 1, "#ffffff");
      // Румянец и аккуратный носик
      r(16, 24, 3, 2, "#f2a2b0");
      r(29, 24, 3, 2, "#f2a2b0");
      r(23, 23, 2, 2, S2);
      // Пухлые розовые губки
      r(21, 27, 6, 2, "#d96b7e");
      r(22, 27, 4, 1, "#f7a8b6");

      // Прямой пробор и длинные пряди у лица / капюшон
      if (winter) {
        r(13, 8, 22, 5, "#1a1d26");
        r(14, 9, 20, 2, "#2f3447");
        r(13, 13, 3, 18, "#1b1e29");
        r(32, 13, 3, 18, "#1b1e29");
      } else {
        r(14, 8, 20, 5, H2);
        r(23, 8, 2, 4, S2); // пробор!
        r(16, 9, 5, 2, H3); r(27, 9, 5, 2, H3);
        r(18, 10, 3, 1, H4); r(27, 10, 3, 1, H4);
        r(12, 12, 4, 24, H2);
        r(13, 15, 2, 16, H3);
        r(32, 12, 4, 24, H2);
        r(33, 15, 2, 16, H3);
      }

      if (expr === "love") {
        drawPixelHeart(ctx, 37, 4, 1, "#ff4d6d", "#ffd0d9");
      }
      return c;
    }

    /* ---------- МИША (48×48): пышный каштановый wolf-cut, карие глаза, уверенная улыбка ---------- */
    const H1 = "#2d1b13", H2 = "#4e3324", H3 = "#704c37", H4 = "#91674d";
    const S1 = "#f3c5a2", S2 = "#dda37b", S3 = "#fce1c9";

    // Задний объём wolf-cut
    r(10, 5, 28, 26, O);
    r(8, 10, 32, 17, O);
    r(11, 6, 26, 22, H1);
    r(9, 11, 30, 15, H1);

    // Спортивные плечи
    if (winter) {
      r(7, 33, 34, 15, O);
      r(8, 34, 32, 14, "#20273a");
      r(10, 38, 28, 2, "#333f5c");
      // Серый клетчатый шарф
      r(13, 31, 22, 6, O);
      r(14, 32, 20, 4, "#7c8496");
      for (let sx = 14; sx < 34; sx += 4) r(sx, 32, 2, 4, sx % 8 === 0 ? "#393f4d" : "#ced5e3");
    } else {
      r(8, 33, 32, 15, O);
      r(9, 34, 30, 14, "#171923");
      r(19, 31, 10, 5, S1);
      r(12, 35, 6, 3, "#292e3f");
      r(30, 35, 6, 3, "#292e3f");
    }

    // Лицо
    r(14, 12, 20, 20, O);
    r(15, 13, 18, 18, S1);
    r(17, 13, 14, 2, S3);
    r(16, 29, 16, 2, S2);
    // Брови
    if (expr === "battle") {
      r(17, 17, 5, 1, H1); r(21, 18, 1, 1, H1);
      r(26, 17, 5, 1, H1); r(26, 18, 1, 1, H1);
    } else {
      r(17, 17, 5, 1, H1);
      r(26, 17, 5, 1, H1);
    }
    // Карие глаза
    r(17, 19, 4, 3, "#1f181c");
    r(19, 20, 2, 2, "#593826");
    r(17, 19, 1, 1, "#ffffff");
    r(27, 19, 4, 3, "#1f181c");
    r(29, 20, 2, 2, "#593826");
    r(27, 19, 1, 1, "#ffffff");
    // Нос и тёплая улыбка
    r(23, 23, 2, 2, S2);
    r(20, 27, 8, 1, "#b86b5e");
    if (expr === "happy" || expr === "love") {
      r(21, 28, 6, 1, "#ffffff");
    }

    // Пышная чёлка и вихры wolf-cut сверху!
    r(11, 5, 26, 10, H2);
    r(14, 3, 6, 3, O); r(15, 4, 5, 3, H3);
    r(21, 2, 7, 3, O); r(22, 3, 5, 3, H3);
    r(29, 4, 5, 3, O); r(29, 5, 4, 3, H3);
    r(14, 7, 6, 3, H3); r(26, 7, 7, 3, H3);
    r(19, 9, 10, 2, H4);
    r(12, 12, 24, 4, H2);
    r(14, 15, 4, 3, H2); r(22, 14, 4, 3, H2); r(30, 15, 4, 3, H2);
    r(11, 14, 3, 8, H1); r(34, 14, 3, 8, H1);

    if (expr === "love") {
      drawPixelHeart(ctx, 37, 4, 1, "#ff4d6d", "#ffd0d9");
    }
    return c;
  }

  const CHIBI_PORTRAIT_MAPS = {
    dasha_n: [
      "................................................",
      "................................................",
      "................HHHHHHHHHHHHHHHH................",
      ".............HHHhhhhhhhhhhhhhhhhHHH.............",
      "...........HHhhhhhhhhhhhhhhhhhhhhhhHH...........",
      "..........HhhhhhhhhhhhhhhhhhhhhhhhhhhH..........",
      ".........HhhhllLLLhhhhhhhhhhhhLLLllhhhH.........",
      "........HhhllLLhhhhhhhhhhhhhhhhhhLLllhhH........",
      ".......HhhllhhhhhhhhhhdhhdhhhhhhhhhhllhhH.......",
      ".......HhhhhhhhhhhhhhdhhhhdhhhhhhhhhhhhhH.......",
      "......HhhhhhhhhhdhhhhdhhhhdhhhhdhhhhhhhhhH......",
      "......HhhhhhhhhdhhhhhhhhhhhhhhhhdhhhhhhhhH......",
      "......HhhhhhhhdhshhhhshhhhshhhhshdhhhhhhhH......",
      ".....HhhhhhhhdhWshhhhshhhhshhhhsWhdhhhhhhhH.....",
      ".....HhhhhhhdhWWshddhsWhhWshddhsWWhdhhhhhhH.....",
      ".....HhhhhhhdSWsshhddhWWWWhddhhssWSdhhhhhhH.....",
      ".....HhhhhhhdSESSSShWWWWWWWWhSSSSESdhhhhhhH.....",
      ".....HhhhhhhdSSEEEEEESWWWWSEEEEEESSdhhhhhhH.....",
      ".....HhhhhhdsSSwwEEeSWWWWWWSwwEEeSSsdhhhhhH.....",
      ".....HhhhhdsSSSwwEEeSWWWWWWSwwEEeSSSsdhhhhH.....",
      ".....HhhhhdsSSSeeEEgSWWWWWWSeeEEgSSSsdhhhhH.....",
      ".....HhhhhdMSSSeggwgSSWWWWSSeggwgSSSMdhhhhH.....",
      ".....HhhhhhdMSSgggggSSSWWSSSgggggSSMdhhhhhH.....",
      ".....HhhhhhdMSSbbbbSSSSWWSSSSbbbbSSMdhhhhhH.....",
      ".....HhhhhhhdMSSbbSSSSSssSSSSSbbSSMdhhhhhhH.....",
      ".....HhhhhhhdMSSSSSSSSSSSSSSSSSSSSMdhhhhhhH.....",
      "......HhhhhhdhMSSSSSSSppppSSSSSSSMhdhhhhhH......",
      "......HhhhhhdhMsSSSSSSbbbbSSSSSSsMhdhhhhhH......",
      "......HhhhhhdhdMsSSSSSSSSSSSSSSsMdhdhhhhhH......",
      "......HhhhhhdhdMMsSSSSSSSSSSSSsMMdhdhhhhhH......",
      "......HhhhhhddhddMMsSSSSSSSSsMMddhddhhhhhH......",
      "......HhhhhhddhdddMMMMMMMMMMMMdddhddhhhhhH......",
      "......HhhhhhddhddddMsssSSsssMddddhddhhhhhH......",
      "......HhhhhhddhddddMsSSSSSSsMddddhddhhhhhH......",
      "......HhhhhhddhddMMsSWWWWWWSsMMddhddhhhhhH......",
      "......HhhhhhddhMMsSWWWxSSxWWWSsMMhddhhhhhH......",
      "......HhhhhhdMMWSsSSSxSSSSxSSSsSWMMdhhhhhH......",
      "......HhhhhhMWSSsCCCxSwwwwSxCCCsSSWMhhhhhH......",
      "......HhhhhMWSSsCCtcSwwwwwwSctCCsSSWMhhhhH......",
      "......HhhhhMWSsCCtttcSwSSwSctttCCsSWMhhhhH......",
      ".......HhhhMWSsCctootcCCCCctootcCsSWMhhhH.......",
      ".......HhhhMWsCCcttttccttccttttcCCsWMhhhH.......",
      ".......HhhhMWsCccctttccrrcctttcccCsWMhhhH.......",
      "........HhhMWsCccttttccrrccttttccCsWMhhH........",
      "........HhhMWsCctootcccccccctootcCsWMhhH........",
      "........HhhMWsCccccccccccccccccccCsWMhhH........",
      ".........HhMWsCCCCCCCCCCCCCCCCCCCCsWMhH.........",
      ".........HhMWsMsSSSSSSSSSSSSSSSSsMsWMhH........."
    ],
    dasha_w: [
      "................................................",
      "................................................",
      "...............FFFFFFFFFFFFFFFFFF...............",
      "............FFFyyYYYYYYYYYYYYYYyyFFF............",
      "..........FFfffyyyyyyyyyyyyyyyyyyfffFF..........",
      ".........FfffyyYYYYffffffffffYYYYyyfffF.........",
      "........FffyyffHHHHHHHHHHHHHHHHHHffyyffF........",
      ".......FffyfffHhhhhhhhhhhhhhhhhhhHfffyffF.......",
      "......FffyfffHhhhllLLLhhhhLLLllhhhHfffyffF......",
      "......FffffffHhhllhhhhhddhhhhhllhhHffffffF......",
      ".....FffffffHhhhhhhdhhhddhhhdhhhhhhHffffffF.....",
      ".....FffffffHhhhhhdhhhhhhhhhhdhhhhhHffffffF.....",
      ".....FfffffyHhhhhdhshhhhhhhhshdhhhhHyfffffF.....",
      ".....FffffyHhhhdhWshhhhsshhhhsWhdhhhHyffffF.....",
      ".....FffffyHhhdhWWshddhsshddhsWWhdhhHyffffF.....",
      ".....FffffyHhdSWsshhddhWWhddhhssWSdhHyffffF.....",
      ".....FffffyHdSESSSShWWWWWWWWhSSSSESdHyffffF.....",
      ".....FffffyHdSSEEEEEESWWWWSEEEEEESSdHyffffF.....",
      ".....FffffyHsSSwwEEeSWWWWWWSwwEEeSSsHyffffF.....",
      ".....FffffyHsSSwwEEeSWWWWWWSwwEEeSSsHyffffF.....",
      ".....FffffyHsSSeeEEgSWWWWWWSeeEEgSSsHyffffF.....",
      ".....FffffyHMSSeggwgSSWWWWSSeggwgSSMHyffffF.....",
      ".....FffffyHMSSgggggSSSWWSSSgggggSSMHyffffF.....",
      ".....FffffyHMSSbbbbSSSSWWSSSSbbbbSSMHyffffF.....",
      ".....FffffyHMSSbbSSSSSssssSSSSSbbSSMHyffffF.....",
      "......FfffyHMSSSSSSSSSSSSSSSSSSSSSSMHyfffF......",
      "......FfffyhdMSSSSSSSSppppSSSSSSSSMdhyfffF......",
      "......FfffyhdMsSSSSSSSbbbbSSSSSSSsMdhyfffF......",
      ".......FffyhdMsSSSSSSSSSSSSSSSSSSsMdhyffF.......",
      ".......FfffffMMsSSSSSSSSSSSSSSSSsMMfffffF.......",
      "........FffffyMMMsSSSSSSSSSSSSsMMMyffffF........",
      ".........FFffyyMMMMMMMMMMMMMMMMMMyyffFF.........",
      "..........FfffyyyYYYYyyyyyyYYYYyyyfffF..........",
      "..........FffffyyyyyyyyyyyyyyyyyyffffF..........",
      ".........FffYYYYffffffffffffffffYYYYffF.........",
      "........FffyYYYYYfffFFFFFFFFfffYYYYYyffF........",
      ".......FffyyYYYYffFFyyyyyyyyFFffYYYYyyffF.......",
      ".......FffyyyYYffFyyyyyyyyyyyyFffYYyyyffF.......",
      "......FfffyyyyffFyyyYYyyyyYYyyyFffyyyyfffF......",
      "......FfffffyffFyyyyYYYYYYYYyyyyFffyfffffF......",
      "......FfffffffFyyyyyYYffffYYyyyyyFfffffffF......",
      ".....FffffffffFyyyyffffFFffffyyyyFffffffffF.....",
      ".....FffffffffFffffffffFFffffffffFffffffffF.....",
      ".....FffffffffyffffffffFFffffffffyffffffffF.....",
      ".....FfffffffyyffffffffFFffffffffyyfffffffF.....",
      ".....FffffffyyyffffffffFFffffffffyyyffffffF.....",
      ".....FffffffyyfffffffffFFfffffffffyyffffffF.....",
      ".....FffffffyffffffffffFFffffffffffyffffffF....."
    ],
    misha_n: [
      ".............HHHHdHHHHdHHdHHHHdHHHH.............",
      "..........HHHhhhhhlhhhhhhhhhhlhhhhhHHH..........",
      "........HHhhhhhhhhhlhhhhhhhhlhhhhhhhhhHH........",
      ".......HhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhH.......",
      "......HhhhhllLLLhhhhhhhhhhhhhhhhLLLllhhhhH......",
      ".....HhhhhllLLhhhhhhhhhhhhhhhhhhhhLLllhhhhH.....",
      ".....HhhhllhhhhhhhhhhdhhhhdhhhhhhhhhhllhhhH.....",
      "....HhhhhhhhhhhhhhhhdhhhhhhdhhhhhhhhhhhhhhhH....",
      "....HhhhhhhhhhdhhhhdhhhhhhhhdhhhhdhhhhhhhhhH....",
      "....HhhhhhhhhdhhhhhhhhhhhhhhhhhhhhdhhhhhhhhH....",
      "....HhhhhhhhdhshhhhshhhhhhhhshhhhshdhhhhhhhH....",
      "....HhhhhhhdhWshhhhsWhhhhhhWshhhhsWhdhhhhhhH....",
      "....HhhhhhdhWWshddhsWWhhhhWWshddhsWWhdhhhhhH....",
      "....HhhhhhdSWdshhddhWWWhhWWWhddhhsdWSdhhhhhH....",
      ".....HhhhhdSSddddShhWWWWWWWWhhSddddSSdhhhhH.....",
      "....HhddhhdSSSEEEEESWWWWWWWWSEEEEESSSdhhddhH....",
      "....HhddhdsSSSwwEEeSWWWWWWWWSwwEEeSSSsdhhddH....",
      "....HhddhdsSSSwwEEeSWWWWWWWWSwwEEeSSSsdhhddH....",
      ".....HddhdsSSSeeEEgSWWWWWWWWSeeEEgSSSsdhhdH.....",
      ".....HddhdMSSSeggwgSSWWWWWWSSeggwgSSSMdhhdH.....",
      "....HhddhdMSSSgggggSSSWWWWSSSgggggSSSMdhhddH....",
      ".....HddhhdMSSbbbSSSSSSWWSSSSSSbbbSSMdhhddH.....",
      ".....HddhhdMSSSSSSSSSSssssSSSSSSSSSSMdhhddH.....",
      "....HhddhhdhMSSSSSSSSSSSSSSSSSSSSSSMhdhhddhH....",
      ".....HddhhdhMSSSSSSSSppppppSSSSSSSSMhdhhddH.....",
      ".....HddhhdhdMsSSSSSSSWWWWSSSSSSSsMdhdhhddH.....",
      "....HhddhhdhdMsSSSSSSSSSSSSSSSSSSsMdhdhhddhH....",
      ".....HddhhddhdMMsSSSSSSSSSSSSSSsMMdhddhhddH.....",
      "......HdhhddhddMMMsSSSSSSSSSSsMMMddhddhhdH......",
      "......HddhddhdddMMMMMMMMMMMMMMMMdddhddhddH......",
      ".......Hdhddhd..MsssSSSSSSSSsssM..dhddhdH.......",
      "........Hdhdd...MsSSSSSSSSSSSSsM...ddhdH........",
      ".........Hdh...MMsSSWWWWWWWWSSsMM...hdH.........",
      "..............CCMsSWWWWWWWWWWSsMCC..............",
      "............CCccCMsSSSSSSSSSSsMCccCC............",
      "..........CCctttcCMMMMMMMMMMMMCctttcCC..........",
      "........CCcctttttcCCCCCCCCCCCCctttttccCC........",
      ".......CccttttttttccccccccccccttttttttccC.......",
      "......CccttttttttttccccccccccttttttttttccC......",
      ".....CcctttccccccctttcccccctttccccccctttccC.....",
      ".....CcttcccccccccccttccccttcccccccccccttcC.....",
      "....CcctccccccccccccctkkkktccccccccccccctccC....",
      "....CccccccccccccccccckkkkcccccccccccccccccC....",
      "....CcccccccttttcccccckkkkccccccttttcccccccC....",
      "....CccccccccccccccccckkkkcccccccccccccccccC....",
      "....CccccccccccccccccccccccccccccccccccccccC....",
      "....CccccccccccccccccccccccccccccccccccccccC....",
      "....CccccccccccccccccccccccccccccccccccccccC...."
    ],
    misha_w: [
      ".............HHHHdHHHHdHHdHHHHdHHHH.............",
      "..........HHHhhhhhlhhhhhhhhhhlhhhhhHHH..........",
      "........HHhhhhhhhhhlhhhhhhhhlhhhhhhhhhHH........",
      ".......HhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhH.......",
      "......HhhhhllLLLhhhhhhhhhhhhhhhhLLLllhhhhH......",
      ".....HhhhhllLLhhhhhhhhhhhhhhhhhhhhLLllhhhhH.....",
      ".....HhhhllhhhhhhhhhhdhhhhdhhhhhhhhhhllhhhH.....",
      "....HhhhhhhhhhhhhhhhdhhhhhhdhhhhhhhhhhhhhhhH....",
      "....HhhhhhhhhhdhhhhdhhhhhhhhdhhhhdhhhhhhhhhH....",
      "....HhhhhhhhhdhhhhhhhhhhhhhhhhhhhhdhhhhhhhhH....",
      "....HhhhhhhhdhshhhhshhhhhhhhshhhhshdhhhhhhhH....",
      "....HhhhhhhdhWshhhhsWhhhhhhWshhhhsWhdhhhhhhH....",
      "....HhhhhhdhWWshddhsWWhhhhWWshddhsWWhdhhhhhH....",
      "....HhhhhhdSWdshhddhWWWhhWWWhddhhsdWSdhhhhhH....",
      ".....HhhhhdSSddddShhWWWWWWWWhhSddddSSdhhhhH.....",
      "....HhddhhdSSSEEEEESWWWWWWWWSEEEEESSSdhhddhH....",
      "....HhddhdsSSSwwEEeSWWWWWWWWSwwEEeSSSsdhhddH....",
      "....HhddhdsSSSwwEEeSWWWWWWWWSwwEEeSSSsdhhddH....",
      ".....HddhdsSSSeeEEgSWWWWWWWWSeeEEgSSSsdhhdH.....",
      ".....HddhdMSSSeggwgSSWWWWWWSSeggwgSSSMdhhdH.....",
      "....HhddhdMSSSgggggSSSWWWWSSSgggggSSSMdhhddH....",
      ".....HddhhdMSSbbbSSSSSSWWSSSSSSbbbSSMdhhddH.....",
      ".....HddhhdMSSSSSSSSSSssssSSSSSSSSSSMdhhddH.....",
      "....HhddhhdhMSSSSSSSSSSSSSSSSSSSSSSMhdhhddhH....",
      ".....HddhhdhMSSSSSSSSppppppSSSSSSSSMhdhhddH.....",
      ".....HddhhdhdMsSSSSSSSWWWWSSSSSSSsMdhdhhddH.....",
      "....HhddhhdhdMsSSSSSSSSSSSSSSSSSSsMdhdhhddhH....",
      ".....HddhhddhdMMsSSSSSSSSSSSSSSsMMdhddhhddH.....",
      "......HdhhddhddMMMsSSSSSSSSSSsMMMddhddhhdH......",
      "......HddhddhdddMMMMMMMMMMMMMMMMdddhddhddH......",
      ".......HdhddFFFFMMMMMMMMMMMMMMMMFFFFddhdH.......",
      "........HdhFADABADBADAFFFFADABDABADAFhdH........",
      "...........FBADABADBDAFFFFADBDABADABF...........",
      "..........FFADABADBADFAFFAFDABDABADAFF..........",
      "........FFffFFFFFFFFFFFFFFFFFFFFFFFFffFF........",
      ".......FffYYYfffffffffzzzzfffffffffYYYffF.......",
      "......FffyYYYYfffffffyzzzzyfffffffYYYYyffF......",
      ".....FffyyYYYYffffffyyzzzzyyffffffYYYYyyffF.....",
      ".....FffyyyyfffffffyyyzzzzyyyfffffffyyyyffF.....",
      "....FffffffffffyyyyyyyzzzzyyyyyyyffffffffffF....",
      "....FffffffffyyyyyyyyfzzzzfyyyyyyyyffffffffF....",
      "....FfffffffFFFFFFFFFFzzzzFFFFFFFFFFfffffffF....",
      "....FffffffffffffffffffzzffffffffffffffffffF....",
      "....FffffffffyyyyyyyyffzzffyyyyyyyyffffffffF....",
      "....FfffffffyyyyyyyyyffzzffyyyyyyyyyfffffffF....",
      "....FffffffffffffffffffzzffffffffffffffffffF....",
      "....FffffffffffffffffffzzffffffffffffffffffF....",
      "....FffffffffffffffffffzzffffffffffffffffffF...."
    ],
  };

  function buildChibiPortraitCanvas(who, expr, winter) {
    if (who !== "dasha" && who !== "misha") {
      return buildPortraitCanvas(who, expr, winter);
    }
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext("2d");
    const bgHi = who === "dasha" ? "#38224f" : "#1e3457";
    const bgTop = who === "dasha" ? "#28173b" : "#162642";
    const bgBot = who === "dasha" ? "#190f26" : "#0e192e";
    ctx.fillStyle = bgHi;
    ctx.fillRect(0, 0, 48, 12);
    ctx.fillStyle = bgTop;
    ctx.fillRect(0, 12, 48, 16);
    ctx.fillStyle = bgBot;
    ctx.fillRect(0, 28, 48, 20);
    for (let dx = 0; dx < 48; dx += 2) {
      ctx.fillStyle = bgTop;
      ctx.fillRect(dx, 11, 1, 1);
      ctx.fillStyle = bgHi;
      ctx.fillRect(dx + 1, 12, 1, 1);
      ctx.fillStyle = bgBot;
      ctx.fillRect(dx, 27, 1, 1);
      ctx.fillStyle = bgTop;
      ctx.fillRect(dx + 1, 28, 1, 1);
    }

    const pal = who === "dasha" ? CHIBI_DASHA_PAL : CHIBI_MISHA_PAL;
    const baseRows = CHIBI_PORTRAIT_MAPS[`${who}_${winter ? "w" : "n"}`];
    const rows = baseRows.slice();
    if (expr === "battle") {
      if (who === "misha") {
        rows[14] = rows[14].slice(0, 18) + "dddSSWWSSddd" + rows[14].slice(30);
      } else {
        rows[15] = rows[15].slice(0, 18) + "dddSSWWSSddd" + rows[15].slice(30);
      }
    }
    const fg = renderAsciiGridToCanvas(48, 48, rows, pal);
    ctx.drawImage(fg, 0, 0);

    if (expr === "love") {
      drawPixelHeart(ctx, 38, 3, 1, "#ff4d6d", "#ffd0d9");
    }
    return c;
  }

  function getPortraitCanvas(who, expr, winter) {
    const e = expr || "happy";
    const styleKey = (who === "dasha" || who === "misha") ? currentCharStyle : "classic";
    const key = `p_${styleKey}_${who}_${e}_${winter ? "w" : "n"}`;
    if (portraitCache.has(key)) return portraitCache.get(key);
    const c = (styleKey === "alt")
      ? buildChibiPortraitCanvas(who, e, !!winter)
      : buildPortraitCanvas(who, e, !!winter);
    portraitCache.set(key, c);
    return c;
  }

  function drawPortrait(ctx, who, expr, x, y, scale, winter) {
    const spr = getPortraitCanvas(who, expr, winter);
    const sz = Math.round(48 * (scale || 1));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x), Math.round(y), sz, sz);
    ctx.restore();
  }

  function getPortraitDataURL(who, expr, winter) {
    const e = expr || "happy";
    const styleKey = (who === "dasha" || who === "misha") ? currentCharStyle : "classic";
    const key = `pu_${styleKey}_${who}_${e}_${winter ? "w" : "n"}`;
    if (portraitUrlCache.has(key)) return portraitUrlCache.get(key);
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getPortraitCanvas(who, e, winter), 0, 0, 96, 96);
    const url = c.toDataURL("image/png");
    portraitUrlCache.set(key, url);
    return url;
  }

  /* ==================== СПРАЙТЫ STARDEW VALLEY ДЛЯ ТРОПИНКИ И ЛЕТНИХ ЛОКАЦИЙ ==================== */
  function drawRoundTree(ctx, x, y, s, season) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 2, 2, 13, 4, "rgba(30, 20, 40, 0.25)");

    if (season === "winter") {
      // Зимнее заснеженное раскидистое деревце с корнями и веточками в инее
      px(-4, -1, 8, 3, "#36251c");
      px(-3, -15, 6, 16, "#36251c");
      px(-2, -14, 4, 15, "#5e4334");
      px(-2, -14, 1, 14, "#7d5b48");
      for (let i = 0; i < 7; i++) {
        px(-3 - i, -15 - i, 3, 2, "#36251c");
        px(-2 - i, -15 - i, 1, 1, "#705140");
        px(1 + i, -16 - i, 3, 2, "#36251c");
        px(2 + i, -16 - i, 1, 1, "#705140");
      }
      px(-1, -25, 3, 10, "#36251c");
      px(0, -24, 1, 9, "#705140");
      // Шапочки снега на ветках
      px(-9, -22, 4, 1, "#eef5fc");
      px(6, -23, 4, 1, "#eef5fc");
      px(-2, -26, 4, 1, "#ffffff");
      px(-2, -16, 4, 1, "#dce8f7");
      return;
    }

    const palettes = {
      spring: { out: "#23401c", trunkOut: "#422a1b", trunk: "#82583a", trunkHi: "#a67551", deep: "#2e6b29", mid: "#51a13d", light: "#82cf59", hi: "#b8ed7b", dot: "#ffc2d6" },
      summer: { out: "#18331a", trunkOut: "#3d2416", trunk: "#734a2d", trunkHi: "#996642", deep: "#1f5926", mid: "#358538", light: "#5db54c", hi: "#94db6c", dot: null },
      autumn: { out: "#472112", trunkOut: "#3b2215", trunk: "#6e4429", trunkHi: "#915f3d", deep: "#963316", mid: "#d46522", light: "#f2a433", hi: "#ffd966", dot: "#fff099" },
    };
    const p = palettes[season] || palettes.summer;

    // Толстый ствол Stardew с расходящимися корнями и тёплой корой
    px(-5, 0, 10, 3, p.trunkOut);
    px(-4, -14, 8, 16, p.trunkOut);
    px(-3, -13, 6, 14, p.trunk);
    px(-4, 0, 8, 2, p.trunk);
    px(-2, -12, 2, 13, p.trunkHi);

    // Богатая многокластерная крона Stardew (4 оттенка + свет сверху-слева!)
    const puffs = [
      { cx: -9, cy: -16, rx: 6, ry: 5 },
      { cx: 9, cy: -16, rx: 6, ry: 5 },
      { cx: -6, cy: -24, rx: 7, ry: 6 },
      { cx: 6, cy: -24, rx: 7, ry: 6 },
      { cx: 0, cy: -28, rx: 8, ry: 6 },
      { cx: 0, cy: -18, rx: 10, ry: 6 },
    ];
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx + 1, pf.ry + 1, p.out));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy + 1, pf.rx, pf.ry - 1, p.deep));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx - 1, pf.ry - 1, p.mid));
    drawPixelOval(px, -4, -27, 6, 4, p.light);
    drawPixelOval(px, 4, -24, 5, 3, p.light);
    drawPixelOval(px, -7, -18, 4, 3, p.light);
    drawPixelOval(px, -5, -29, 4, 2, p.hi);
    drawPixelOval(px, 2, -27, 3, 2, p.hi);
    px(-9, -20, 3, 2, p.hi);
    // Теневые просветы листвы для глубины
    px(-2, -14, 3, 2, p.deep);
    px(5, -16, 3, 2, p.deep);
    if (p.dot) {
      px(-7, -23, 2, 2, p.dot);
      px(3, -28, 2, 2, p.dot);
      px(7, -18, 2, 2, p.dot);
      px(-1, -18, 2, 2, p.dot);
      px(-4, -30, 2, 1, "#ffffff");
    }
  }

  function drawBush(ctx, x, y, s, season) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 9, 3, "rgba(30, 20, 40, 0.24)");
    const palettes = {
      winter: { out: "#2a3c4a", dark: "#3b5957", mid: "#567d75", light: "#c8dcf0", hi: "#f0f7ff" },
      spring: { out: "#223d1b", dark: "#2e6b29", mid: "#52a33e", light: "#82cf59", hi: "#b8ed7b" },
      summer: { out: "#18331a", dark: "#1f5926", mid: "#368539", light: "#61b84f", hi: "#97de70" },
      autumn: { out: "#472112", dark: "#8c3d18", mid: "#c76c24", light: "#eba838", hi: "#ffd966" },
    };
    const p = palettes[season] || palettes.summer;
    drawPixelOval(px, -5, -3, 5, 4, p.out);
    drawPixelOval(px, 5, -3, 5, 4, p.out);
    drawPixelOval(px, 0, -5, 7, 5, p.out);
    drawPixelOval(px, -5, -2, 4, 3, p.dark);
    drawPixelOval(px, 5, -2, 4, 3, p.dark);
    drawPixelOval(px, 0, -4, 6, 4, p.mid);
    drawPixelOval(px, -2, -6, 4, 2, p.light);
    drawPixelOval(px, 3, -5, 3, 2, p.light);
    px(-4, -7, 3, 1, p.hi);
    if (season === "spring") {
      px(-5, -4, 2, 1, "#ffb3cc");
      px(3, -3, 2, 1, "#fff099");
      px(0, -7, 1, 1, "#ffffff");
    } else if (season === "summer") {
      // Ягодки на летнем кустике
      px(-4, -3, 1, 1, "#e63956");
      px(3, -4, 1, 1, "#e63956");
      px(0, -2, 1, 1, "#ff6b85");
    }
  }

  function drawRock(ctx, x, y, s, winter) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 1, 8, 2, "rgba(30, 20, 40, 0.24)");
    drawPixelOval(px, 0, -2, 7, 4, "#363c4a");
    drawPixelOval(px, 0, -2, 6, 3, "#6e7687");
    drawPixelOval(px, -1, -3, 5, 2, "#97a0b3");
    px(-4, -4, 4, 1, winter ? "#eef5fc" : "#c5cddc");
    if (!winter) {
      // Капелька мха снизу
      px(-5, 0, 3, 1, "#4e8a38");
      px(2, 0, 2, 1, "#3f732c");
    }
  }

  function drawSnowMound(ctx, x, y, s) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 1, 8, 2, "rgba(50, 70, 108, 0.18)");
    drawPixelOval(px, -4, -2, 5, 3, "#687e9e");
    drawPixelOval(px, 4, -2, 5, 3, "#687e9e");
    drawPixelOval(px, 0, -4, 6, 4, "#687e9e");
    drawPixelOval(px, -4, -2, 4, 2, "#c6d5ea");
    drawPixelOval(px, 4, -2, 4, 2, "#c6d5ea");
    drawPixelOval(px, 0, -4, 5, 3, "#e3edf9");
    px(-4, -6, 6, 1, "#ffffff");
  }

  function drawFlowers(ctx, x, y, s, season) {
    const px = pxHelper(ctx, x, y, s);
    if (season === "autumn") {
      px(-6, -1, 4, 2, "#bf491d");
      px(-2, 0, 4, 2, "#e8942a");
      px(3, -2, 4, 2, "#f5cc4c");
      px(-4, -3, 3, 2, "#9e2e16");
      px(1, -3, 3, 2, "#d97024");
      return;
    }
    const cols = season === "spring"
      ? ["#ff99bd", "#ffffff", "#ffe470", "#d4b3ff"]
      : ["#ff5978", "#ffe066", "#7cc6fe", "#ffffff"];
    const spots = [[-6, -2], [-2, 0], [3, -2], [0, -4], [6, 0], [-4, 1]];
    spots.forEach(([fx, fy], idx) => {
      px(fx, fy + 1, 1, 2, "#35732b");
      px(fx - 1, fy, 3, 1, cols[idx % cols.length]);
      px(fx, fy - 1, 1, 3, cols[idx % cols.length]);
      px(fx, fy, 1, 1, "#fff6b0");
    });
  }

  function drawBench(ctx, x, y, s, withHeart, t) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 12, 3, "rgba(30, 20, 40, 0.26)");
    // Кованые ножки и подлокотники
    px(-10, -7, 3, 9, "#2d2428");
    px(7, -7, 3, 9, "#2d2428");
    px(-9, -6, 1, 7, "#52464d");
    px(8, -6, 1, 7, "#52464d");
    // Тёплые медовые доски сиденья и спинки (Stardew oak)
    px(-12, -5, 24, 4, "#3d2415");
    px(-11, -4, 22, 2, "#b57644");
    px(-11, -4, 22, 1, "#d99d66");
    px(-12, -12, 24, 7, "#3d2415");
    px(-11, -11, 22, 2, "#cf9057");
    px(-11, -11, 22, 1, "#e6b078");
    px(-11, -8, 22, 2, "#9c6036");
    if (withHeart) {
      const sway = Math.round(Math.sin((t || 0) * 2.6));
      px(8, -19, 1, 8, "#3a2e38");
      const hx = x + (5 + sway) * s;
      const hy = y - 25 * s;
      drawPixelHeart(ctx, hx, hy, Math.max(1, Math.round(s * 0.9)), "#ff4268", "#ffb3c6");
    }
  }

  function drawChest(ctx, x, y, s, opts) {
    // Классический деревянный сундук в стиле Stardew Valley (18×13 арт-px, БЕЗ фиолетового пьедестала!)
    const o = opts || {};
    const px = pxHelper(ctx, x, y, s);
    const t = o.t || 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.6);
    const open = !!o.open;
    const locked = !!o.locked;

    // Мягкая овальная тень под сундуком
    drawPixelOval(px, 0, 1, 10, 3, "rgba(30, 20, 40, 0.28)");

    // Тёплое золотое сияние, если это следующий доступный сундук
    if (o.glow && !locked) {
      drawPixelDitherHalo(
        px, 0, -6, 13, 9,
        pulse > 0.5 ? "rgba(255, 234, 140, 0.28)" : "rgba(255, 212, 102, 0.18)",
        "rgba(255, 244, 190, 0.18)"
      );
    }

    const O = "#3d2415";
    // Корпус сундука (18×13 арт-px от -9..+9, -13..0)
    px(-9, -12, 18, 13, O);
    // Нижние дубовые доски
    px(-8, -7, 16, 7, "#8c5226");
    px(-8, -6, 16, 2, "#ad6a34");
    px(-8, -3, 16, 1, "#6b3b19");
    px(-8, -1, 16, 1, "#572e12");

    // Тёмные железные вертикальные обручи + золотые заклёпки/уголки
    px(-6, -11, 2, 11, "#2f3440");
    px(-6, -11, 1, 11, "#4d5569");
    px(4, -11, 2, 11, "#2f3440");
    px(4, -11, 1, 11, "#4d5569");
    // Золотые уголки корпуса
    px(-8, -2, 2, 2, "#d99d26");
    px(6, -2, 2, 2, "#d99d26");

    if (open) {
      // Приоткрытая выпуклая крышка с тёплым золотым сиянием внутри!
      px(-9, -18, 18, 6, O);
      px(-8, -17, 16, 4, "#75431f");
      px(-8, -17, 16, 1, "#b8743b");
      px(-6, -17, 2, 4, "#383f4f");
      px(4, -17, 2, 4, "#383f4f");
      // Сияние сокровищ внутри
      px(-8, -12, 16, 5, "#f5be2c");
      px(-6, -11, 12, 3, "#fff099");
      px(-3, -10, 6, 2, "#ffffff");
      // Искорка над открытым сундуком
      const sy = -20 - Math.round(pulse * 2);
      px(0, sy, 1, 3, "#fff8c2");
      px(-1, sy + 1, 3, 1, "#fff8c2");
    } else {
      // Закрытая выпуклая крышка сундука (3/4 вид сверху!)
      px(-8, -13, 16, 1, O);
      px(-8, -12, 16, 5, "#a86732");
      px(-7, -12, 14, 2, "#d18f52"); // блик дуги крышки
      px(-5, -12, 10, 1, "#ebae6e");
      px(-8, -8, 16, 1, O);          // линия стыка крышки
      // Железные обручи на крышке
      px(-6, -12, 2, 4, "#3a404f");
      px(4, -12, 2, 4, "#3a404f");
      // Золотой замок в центре
      px(-2, -10, 4, 5, O);
      px(-1, -9, 2, 3, locked ? "#a8b0bf" : "#f7cc3e");
      px(-1, -9, 1, 1, locked ? "#e2e8f2" : "#fff7bd");
      px(0, -7, 1, 1, "#573210");
    }

    // Искры по бокам, если сундук активен и не заблокирован
    if (o.glow && !open && !locked) {
      const spOff = Math.round(Math.sin(t * 5) * 2);
      px(-11, -13 + spOff, 1, 3, "#fff6b3");
      px(-12, -12 + spOff, 3, 1, "#fff6b3");
      px(10, -9 - spOff, 1, 3, "#fff6b3");
      px(9, -8 - spOff, 3, 1, "#fff6b3");
    }

    // Маленький замочек над сундуком, если условие главы ещё не выполнено
    if (locked && !open) {
      const ly = -21 + Math.round(Math.sin(t * 3.2));
      px(-2, ly - 3, 4, 3, "#2b2f3a");
      px(-1, ly - 2, 2, 2, "#d8e0ed");
      px(-3, ly, 6, 5, "#2b2f3a");
      px(-2, ly + 1, 4, 3, "#f2c54b");
      px(-2, ly + 1, 2, 1, "#fff2a6");
      px(0, ly + 2, 1, 2, "#593712");
    }
  }

  function drawHouseSmall(ctx, x, y, s, roof, winter) {
    const PK = window.PixelKit;
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(x / step) * step;
    const by = Math.round(y / step) * step;
    const px = pxHelper(ctx, bx, by, step);

    // Мягкая тень Stardew справа-снизу
    drawPixelOval(px, 3, 2, 20, 4, "rgba(30, 20, 40, 0.26)");

    if (PK) {
      const rPal = PK.PAL.roof[roof || "red"] || PK.PAL.roof.red;
      // Каменный фундамент + стены с сайдингом
      PK.sidingWall(ctx, bx - 15 * step, by - 16 * step, 30 * step, 17 * step, PK.PAL.wall.cream, step, false);
      px(-16, -16, 32, 1, PK.PAL.wall.cream.out);
      px(-16, -16, 1, 18, PK.PAL.wall.cream.out);
      px(15, -16, 1, 18, PK.PAL.wall.cream.out);
      px(-16, 1, 32, 1, PK.PAL.wall.cream.out);
      // Каменный цоколь
      px(-15, -2, 30, 3, "#7a7570");
      px(-15, -2, 30, 1, "#9c968e");
      // Тень под свесом крыши
      px(-15, -15, 30, 2, "rgba(30, 20, 40, 0.22)");

      // Дверь + крылечко
      PK.door(ctx, bx - 3 * step, by - 10 * step, 7 * step, 11 * step, { fill: "#7a4a2b", hi: "#a3673f" }, step);
      px(-5, 1, 11, 2, "#8c8277");

      // Два уютных окошка + цветочный ящик под левым окном
      PK.window(ctx, bx - 13 * step, by - 12 * step, 7 * step, 6 * step, { lit: !!winter }, step);
      PK.window(ctx, bx + 6 * step, by - 12 * step, 7 * step, 6 * step, { lit: !!winter }, step);
      if (!winter) {
        px(-13, -5, 7, 2, "#6e4226");
        px(-12, -6, 2, 1, "#ff7a94");
        px(-9, -6, 2, 1, "#ffe066");
      }

      // Кирпичная труба
      PK.brickWall(ctx, bx + 6 * step, by - 34 * step, 6 * step, 10 * step, PK.PAL.wall.terraBrick, step);
      px(5, -35, 8, 2, "#4f2318");
      if (winter) px(6, -36, 6, 2, "#f0f7ff");

      // Черепичная скатная крыша 3/4 сверху
      PK.shingleRoof(ctx, bx - 18 * step, by - 29 * step, 36 * step, 14 * step, rPal, step, !!winter);
    } else {
      px(-15, -16, 30, 18, "#4a4035");
      px(-14, -15, 28, 16, "#ebe3ce");
    }
  }

  function drawPhotoSign(ctx, x, y, s, img) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 8, 2, "rgba(30, 20, 40, 0.24)");
    // Дубовый столбик
    px(-2, -9, 4, 11, "#3d2415");
    px(-1, -8, 2, 9, "#8c5733");
    px(-1, -8, 1, 9, "#b37649");
    // Полароидная карточка в деревянной рамке с козырьком
    px(-11, -31, 22, 3, "#3d2415");
    px(-10, -30, 20, 2, "#a3673c");
    px(-10, -29, 20, 22, "#3d2415");
    px(-9, -28, 18, 20, "#f7f4eb");
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(x / step) * step;
    const by = Math.round(y / step) * step;
    const fx = bx - 7 * step;
    const fy = by - 26 * step;
    const fw = 14 * step;
    const fh = 14 * step;

    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const side = Math.min(iw, ih);
      const sx = (iw - side) / 2;
      const sy = Math.max(0, (ih - side) * 0.28);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, sx, sy, side, side, fx, fy, fw, fh);
      ctx.restore();
    } else {
      px(-7, -26, 14, 14, "#303647");
      drawPixelHeart(ctx, bx - 4 * step, by - 22 * step, Math.max(1, step), "#ff5c7c", "#ffb3c6");
    }
    ctx.strokeStyle = "#3d2415";
    ctx.lineWidth = Math.max(1, Math.round(step * 0.5));
    ctx.strokeRect(fx, fy, fw, fh);
  }

  function drawMailbox(ctx, x, y, s, color) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 1, 5, 2, "rgba(30, 20, 40, 0.22)");
    px(-2, -10, 4, 12, "#3d2415");
    px(-1, -9, 2, 10, "#8c5733");
    px(-5, -17, 10, 8, "#222b45");
    px(-4, -16, 8, 6, color || "#3f5fa8");
    px(-4, -16, 8, 2, "#7394db");
    px(4, -15, 2, 3, "#e04652");
  }

  function drawYearSign(ctx, x, y, s) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 1, 8, 2, "rgba(30, 20, 40, 0.24)");
    px(-2, -12, 4, 14, "#3d2415");
    px(-1, -11, 2, 12, "#875331");
    px(-13, -24, 26, 13, "#3d2415");
    px(-12, -23, 24, 11, "#9c623b");
    px(-12, -23, 24, 2, "#c28253");
    px(-12, -14, 24, 2, "#6e4226");
  }

  function drawFence(ctx, x, y, s, len, opts) {
    if (window.PixelKit) {
      window.PixelKit.fence(ctx, x, y, (len || 48) * s, opts || {}, s);
    }
  }

  function drawFlowerBed(ctx, x, y, s, season) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 13, 3, "rgba(30, 20, 40, 0.22)");
    // Деревянная клумба-коробок
    px(-12, -6, 24, 8, "#3d2415");
    px(-11, -5, 22, 6, "#8c5834");
    px(-11, -5, 22, 2, "#b5784c");
    px(-10, -4, 20, 3, season === "winter" ? "#dce8f7" : "#4a3322");
    if (season === "winter") {
      px(-8, -5, 16, 2, "#f2f8ff");
      return;
    }
    const cols = season === "autumn"
      ? ["#d95b24", "#f2b838", "#b33219"]
      : ["#ff6b8b", "#ffe066", "#7cc6fe", "#ffffff"];
    for (let i = 0; i < 6; i++) {
      const fx = -9 + i * 3 + (i % 2);
      px(fx, -6, 2, 2, "#3c7d31");
      px(fx, -8, 2, 2, cols[i % cols.length]);
      px(fx, -8, 1, 1, "#fff8cc");
    }
  }

  function drawStump(ctx, x, y, s, winter) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 7, 2, "rgba(30, 20, 40, 0.24)");
    px(-6, -1, 12, 3, "#3d2415");
    px(-5, -6, 10, 7, "#3d2415");
    px(-4, -5, 8, 5, "#784c2e");
    px(-3, -4, 2, 4, "#9c6742");
    // Срез пня сверху
    drawPixelOval(px, 0, -6, 5, 2, "#3d2415");
    drawPixelOval(px, 0, -6, 4, 1, winter ? "#eef5fc" : "#d9b07e");
    if (!winter) px(-1, -6, 2, 1, "#b58550");
  }

  function drawLog(ctx, x, y, s, winter) {
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 2, 12, 3, "rgba(30, 20, 40, 0.24)");
    px(-11, -5, 22, 6, "#3d2415");
    px(-10, -4, 20, 4, "#75492c");
    px(-10, -4, 20, 1, winter ? "#eef5fc" : "#a36c45");
    // Срез слева
    px(-11, -4, 3, 4, "#c99e6b");
    px(-10, -3, 1, 2, "#8f6239");
    if (!winter) {
      // Мох на бревне
      px(-2, -5, 5, 2, "#4d913a");
      px(-1, -5, 3, 1, "#7cc458");
    }
  }

  function drawPond(ctx, x, y, s, season, t) {
    const px = pxHelper(ctx, x, y, s);
    const isWinter = season === "winter";
    // Берег
    drawPixelOval(px, 0, 0, 32, 16, isWinter ? "#7f96b8" : "#6e5338");
    drawPixelOval(px, 0, 0, 30, 14, isWinter ? "#a9c2e3" : "#40809c");
    drawPixelOval(px, 0, 1, 28, 12, isWinter ? "#cde2f7" : "#4fa0bd");
    drawPixelOval(px, -2, 0, 22, 9, isWinter ? "#dff0fc" : "#63b8d4");

    if (isWinter) {
      // Трещины на льду и заснеженные края
      px(-12, -4, 8, 1, "#ffffff");
      px(-6, -3, 6, 1, "#ffffff");
      px(4, 2, 10, 1, "#9cb8db");
      drawPixelOval(px, -22, -6, 6, 3, "#f0f7ff");
      drawPixelOval(px, 20, 5, 7, 3, "#e6f0fc");
      return;
    }

    // Мерцающие блики на воде
    const sh = Math.round(Math.sin((t || 0) * 2.2) * 2);
    px(-10 + sh, -3, 7, 1, "#b8efff");
    px(6 - sh, 2, 8, 1, "#b8efff");
    px(-4 + sh, 5, 5, 1, "#99e2fa");

    // Кувшинки и розовый лотос
    drawPixelOval(px, -12, 3, 4, 2, "#2f7836");
    px(-11, 2, 2, 1, "#5bb552");
    px(-12, 1, 2, 2, "#ff94b8");
    drawPixelOval(px, 11, -3, 4, 2, "#2f7836");
    px(12, -4, 2, 1, "#5bb552");

    // Камыши у берега
    [[-26, -6], [-23, -8], [24, -5], [27, -7]].forEach(([rx, ry]) => {
      px(rx, ry - 6, 1, 8, "#33692c");
      px(rx - 1, ry - 7, 2, 3, "#6b4226");
    });
  }

  function drawParkFountain(ctx, x, y, s, t) {
    // Многоярусный каменный фонтан площади в стиле Stardew Valley (с резной чашей, бирюзовой водой, дугами струй и пеной!)
    const px = pxHelper(ctx, x, y, s);
    const time = t || 0;

    // 1. Мозаичная каменная площадка вокруг фонтана с терракотовыми ромбами
    drawPixelOval(px, 0, 2, 34, 13, "#544c52");
    drawPixelOval(px, 0, 1, 33, 12, "#b5ada4");
    drawPixelOval(px, 0, 1, 30, 10, "#cbc3ba");
    // Плиточные швы и терракотовые акценты бульвара
    for (let tx = -26; tx <= 26; tx += 8) px(tx, -7, 1, 16, "rgba(112, 102, 96, 0.35)");
    [[-25, 1], [23, 1], [0, 9], [0, -8]].forEach(([ax, ay]) => {
      px(ax - 1, ay, 3, 2, "#b8634a");
      px(ax, ay, 1, 1, "#e0896d");
    });

    // 2. Тень и резная каменная чаша нижнего бассейна (3/4 перспектива)
    drawPixelOval(px, 1, 4, 26, 9, "rgba(28, 20, 42, 0.26)");
    // Фронтальная каменная стенка бассейна (объёмные тёсаные блоки)
    drawPixelOval(px, 0, 3, 25, 8, "#3d3745");
    drawPixelOval(px, 0, 2, 24, 7, "#7d7787");
    for (let bx = -20; bx <= 18; bx += 6) {
      px(bx, 3, 4, 5, bx < 0 ? "#a39cad" : "#706a7a");
      px(bx + 4, 3, 1, 5, "#595363");
    }
    // Верхний каменный бортик чаши с солнечным бликом слева-сверху
    drawPixelOval(px, 0, -1, 25, 8, "#3d3745");
    drawPixelOval(px, 0, -1, 24, 7, "#c9c3d4");
    drawPixelOval(px, -2, -2, 20, 5, "#e8e3f2");

    // 3. Многотоновая искрящаяся вода в бассейне (4 оттенка лазури + кольца ряби)
    drawPixelOval(px, 0, -1, 21, 5, "#235f85");
    drawPixelOval(px, 0, 0, 20, 4, "#3484ad");
    drawPixelOval(px, -1, 0, 16, 3, "#50aed4");
    drawPixelOval(px, -2, 0, 10, 2, "#82dcf7");

    const rip = Math.round(Math.sin(time * 3.8) * 2);
    px(-15 + rip, -1, 5, 1, "#c4f4ff");
    px(9 - rip, 1, 6, 1, "#c4f4ff");
    px(-6 - rip, 2, 5, 1, "#ffffff");
    px(3 + rip, -2, 4, 1, "#e6fbff");

    // 4. Центральная резная колонна, 2-й ярус чаши и верхушка-финиал
    // Кипящая белая пена у основания колонны
    drawPixelOval(px, 0, 0, 7, 2, "#aeeeff");
    px(-5, 0, 10, 1, "#ffffff");
    // Нижний пьедестал
    px(-5, -11, 10, 11, "#3d3745");
    px(-4, -10, 8, 10, "#8d8699");
    px(-4, -10, 3, 10, "#b8b1c4");
    px(2, -10, 2, 10, "#6c6678");

    // Средняя резная каменная чаша (2-й ярус)
    drawPixelOval(px, 0, -11, 12, 4, "#3d3745");
    drawPixelOval(px, 0, -12, 11, 3, "#9c95a8");
    drawPixelOval(px, -1, -13, 10, 3, "#dfd9eb");
    drawPixelOval(px, 0, -13, 8, 2, "#3993bd");
    px(-5, -13, 10, 1, "#8ce3fc");

    // Верхний шпиль-финиал (3-й ярус)
    px(-3, -19, 6, 6, "#3d3745");
    px(-2, -18, 4, 5, "#9c95a8");
    px(-2, -18, 2, 5, "#dfd9eb");
    px(-1, -21, 2, 3, "#ebe6f5");

    // 5. Струящиеся водопады со 2-й чаши в главный бассейн + живая пена
    const wfPhase = Math.floor(time * 8) % 3;
    [-8, -3, 2, 7].forEach((wx, idx) => {
      px(wx, -10, 2, 10, "#6fd2f2");
      px(wx, -10 + ((wfPhase + idx) % 3) * 3, 1, 3, "#ffffff");
      px(wx + 1, -9 + ((wfPhase + idx + 1) % 3) * 3, 1, 2, "#ccf6ff");
      // Пенные барашки в точке падения струи
      const foamW = ((wfPhase + idx) % 2 === 0) ? 4 : 3;
      px(wx - 1, -1, foamW, 2, "#d4f7ff");
      px(wx, 0, 2, 1, "#ffffff");
    });

    // 6. Анимированные параболические пиксельные дуги воды и брызги!
    const pShift = (time * 4.6) % 1;
    // Верхний фонтанчик из шпиля во 2-ю чашу
    const topLift = Math.round(Math.sin(time * 6) * 1);
    px(-1, -25 - topLift, 2, 4 + topLift, "#b5f0ff");
    px(-1, -26 - topLift, 2, 2, "#ffffff");
    [-1, 1].forEach((dir) => {
      px(dir * 2, -25 - topLift, 2, 1, "#ffffff");
      px(dir * 4, -23 - topLift, 2, 2, "#9be8ff");
      px(dir * 6, -19, 1, 3, "#7cd9f7");
      px(dir * 7, -15, 2, 2, "#ffffff");
    });

    // Широкие боковые параболические струи из центра в нижний бассейн
    [-1, 1].forEach((dir) => {
      const arcPts = [
        [dir * 6, -14],
        [dir * 9, -16],
        [dir * 12, -16],
        [dir * 15, -14],
        [dir * 17, -10],
        [dir * 18, -5],
        [dir * 19, -1],
      ];
      arcPts.forEach(([ax, ay], idx) => {
        const sparkle = ((idx + Math.floor(pShift * 7)) % 3) === 0;
        px(ax - (dir < 0 ? 1 : 0), ay, 2, 2, sparkle ? "#ffffff" : "#8ce2fc");
      });
      // Всплеск и капельки пены на воде по краям
      const splash = Math.round(Math.sin(time * 7 + dir) * 1);
      px(dir * 18 - 1, -1, 4, 2, "#c8f5ff");
      px(dir * 19, -2 + splash, 2, 2, "#ffffff");
      px(dir * 21, -4 - splash, 1, 1, "#ffffff");
      px(dir * 15, -3 + splash, 1, 1, "#dff9ff");
    });
  }

  function drawPergola(ctx, x, y, s, t) {
    // Реальная тёмно-деревянная пергола-навес с качелями (park_3.png, park_4.png)!
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 2, 3, 28, 6, "rgba(30, 20, 40, 0.25)");
    // Задняя резная решётка и 4 деревянных столба
    px(-24, -24, 4, 25, "#331e12");
    px(-23, -23, 2, 23, "#6e4226");
    px(20, -24, 4, 25, "#331e12");
    px(21, -23, 2, 23, "#6e4226");
    px(-20, -20, 40, 14, "#4a2c1a");
    for (let gx = -18; gx <= 16; gx += 4) {
      px(gx, -19, 2, 12, "#6e4226");
    }
    // Подвесные качели-лавочка внутри
    const sw = Math.round(Math.sin((t || 0) * 2.2));
    px(-10, -22, 1, 14, "#262a33");
    px(9, -22, 1, 14, "#262a33");
    px(-13 + sw, -9, 26, 4, "#331e12");
    px(-12 + sw, -8, 24, 2, "#cf8544");
    // Крыша-решётка перголы сверху
    px(-26, -28, 52, 6, "#2b190f");
    px(-25, -27, 50, 4, "#5e3820");
    for (let rx = -22; rx <= 20; rx += 5) {
      px(rx, -27, 2, 4, "#875434");
    }
  }

  function drawYasnayaTower(ctx, x, y, s, variant) {
    // ЖК «Ясная поляна» в стиле 16-bit Stardew Valley 3/4:
    // фактурный светлый и терракотовый кирпич, глубокие синие лоджии с отражением неба,
    // ярко-оранжевый торговый променад, красная арка и розовая лавочка с двумя объёмными сердечками!
    const PK = window.PixelKit;
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(x / step) * step;
    const by = Math.round(y / step) * step;
    const px = pxHelper(ctx, bx, by, step);
    const v = variant || 0;
    const floors = v === 1 ? 4 : 3;
    const bodyH = floors * 11 + 8;
    const topY = -12 - bodyH;

    drawPixelOval(px, 2, 2, 35, 6, "rgba(30, 20, 40, 0.25)");

    if (PK) {
      PK.brickWall(ctx, bx - 29 * step, by + topY * step, 58 * step, bodyH * step, {
        base: "#efeae0",
        shade: "#d4cdc0",
        hi: "#fcfaf5",
        mortar: "#bdb6a8",
      }, step);
      const sideCol = v === 2
        ? { base: "#9c785c", shade: "#785a43", hi: "#ba9475", mortar: "#5e4431" }
        : { base: "#e67f3e", shade: "#bf5f24", hi: "#f7a063", mortar: "#9e4b19" };
      PK.brickWall(ctx, bx - 27 * step, by + (topY + 2) * step, 14 * step, (bodyH - 4) * step, sideCol, step);
      PK.brickWall(ctx, bx + 13 * step, by + (topY + 2) * step, 14 * step, (bodyH - 4) * step, sideCol, step);
      // Тень под карнизом крыши
      px(-29, topY, 58, 2, "rgba(58, 44, 34, 0.28)");
      px(-29, -16, 58, 3, "#856750");
      px(-29, -16, 58, 1, "#a8866c");
      PK.flatRoof(ctx, bx - 30 * step, by + (topY - 7) * step, 60 * step, 8 * step, {
        out: "#453930",
        parapet: "#e6e0d3",
        deck: "#727885",
      }, step, false);
    }
    // Лифтовая надстройка на крыше для живописного силуэта
    px(-7, topY - 10, 14, 4, "#453930");
    px(-6, topY - 9, 12, 3, "#ded8cb");
    px(-30, topY, 1, -topY + 1, "#453930");
    px(29, topY, 1, -topY + 1, "#453930");

    // Объёмные синие застеклённые лоджии в центре и окна по бокам
    for (let fl = 0; fl < floors; fl++) {
      const fy = topY + 4 + fl * 11;
      px(-11, fy, 22, 8, "#2c3c52");
      px(-10, fy + 1, 20, 4, "#5386bd");
      px(-10, fy + 1, 20, 1, "#9ed0fa");
      px(-8, fy + 2, 4, 2, "#cde9ff");
      px(3, fy + 2, 3, 2, "#cde9ff");
      px(-10, fy + 5, 20, 2, "#dfe5ed"); // светлый экран балкона
      px(-3, fy + 1, 1, 6, "#f2f6fa");
      px(3, fy + 1, 1, 6, "#f2f6fa");
      if (PK) {
        PK.window(ctx, bx - 23 * step, by + fy * step, 7 * step, 7 * step, { lit: (fl + v) % 3 === 0 }, step);
        PK.window(ctx, bx + 16 * step, by + fy * step, 7 * step, 7 * step, { lit: (fl + v) % 2 === 1 }, step);
      }
    }

    // Ярко-оранжевый торговый 1-й этаж с объёмным фризом и подсвеченными витринами
    px(-33, -13, 66, 14, "#4f1e09");
    px(-32, -12, 64, 4, "#f05e1d");
    px(-32, -12, 64, 1, "#ff935c");
    px(-32, -9, 64, 1, "#b8410d");
    for (let sx = -26; sx <= 26; sx += 10) px(sx, -11, 1, 2, "#cc4910");
    px(-32, -8, 64, 8, "#2c323d");
    for (let wx = -29; wx <= 24; wx += 8) {
      px(wx, -7, 6, 5, "#4a6580");
      px(wx, -7, 6, 1, "#98c2e6");
      px(wx + 1, -5, 2, 2, (wx + v) % 16 === 0 ? "#ffe28a" : "#6b90b3");
    }

    if (v === 0) {
      // Красная входная арка «ЯСНАЯ ПОЛЯНА» + фирменная розовая лавочка с двумя сердечками!
      px(-7, -14, 14, 15, "#4f151b");
      px(-6, -13, 12, 5, "#db2b33");
      px(-6, -13, 12, 1, "#ff6169");
      px(-4, -11, 8, 1, "#ffffff");
      px(-5, -8, 10, 9, "#edf2f7");
      px(-4, -7, 8, 7, "#5e8fb3");
      px(-3, -6, 3, 3, "#b8e2ff");

      // Розовая романтичная лавочка с двумя пиксельными сердечками-спинками
      drawPixelOval(px, -14, 6, 8, 2, "rgba(30, 20, 40, 0.22)");
      px(-21, 3, 2, 3, "#362630");
      px(-9, 3, 2, 3, "#362630");
      px(-22, 2, 16, 3, "#5c2237");
      px(-21, 3, 14, 1, "#ff9ebb");
      px(-21, 2, 14, 1, "#ffc9da");
      // Два резных сердечка на спинке
      px(-20, -2, 2, 1, "#ff6b98"); px(-17, -2, 2, 1, "#ff6b98");
      px(-21, -1, 7, 2, "#ff6b98"); px(-20, -1, 2, 1, "#ffc2d4");
      px(-20, 1, 5, 1, "#d94876");

      px(-13, -2, 2, 1, "#ff6b98"); px(-10, -2, 2, 1, "#ff6b98");
      px(-14, -1, 7, 2, "#ff6b98"); px(-13, -1, 2, 1, "#ffc2d4");
      px(-13, 1, 5, 1, "#d94876");
    }
  }

  function drawBoulevardBench(ctx, x, y, s) {
    // Тёплая парковая лавочка 3/4 в стиле Stardew Valley (кованые чугунные боковины + 3D медово-оранжевые рейки)
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 16, 3, "rgba(30, 20, 40, 0.25)");

    // Чугунные ножки и изогнутые подлокотники с бликом металла
    px(-13, -7, 3, 9, "#24222e");
    px(10, -7, 3, 9, "#24222e");
    px(-12, -6, 1, 7, "#50586b");
    px(11, -6, 1, 7, "#50586b");
    px(-13, -7, 3, 1, "#79839c");
    px(10, -7, 3, 1, "#79839c");

    // Спинка из отдельных объёмных деревянных реек с фаской и болтиками
    px(-12, -11, 24, 6, "#4d220c");
    px(-11, -10, 22, 2, "#e07a34");
    px(-11, -10, 22, 1, "#ffa866");
    px(-11, -8, 22, 2, "#c76424");
    px(-11, -8, 22, 1, "#eb8842");
    px(-9, -10, 1, 4, "#7a3916");
    px(8, -10, 1, 4, "#7a3916");

    // Объёмное сиденье 3/4 с солнечной передней гранью
    px(-14, -4, 28, 4, "#4d220c");
    px(-13, -3, 26, 2, "#e6833c");
    px(-13, -3, 26, 1, "#ffb87a");
    px(-13, -1, 26, 1, "#9e4918");
  }

  function drawLLamp(ctx, x, y, s, lit) {
    // Современный тёмный Г-образный фонарь бульвара (park_1..4.png!)
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 1, 5, 2, "rgba(30, 20, 40, 0.24)");
    // Основание и стойка
    px(-2, -2, 5, 3, "#22262e");
    px(-1, -24, 3, 23, "#262b34");
    px(0, -23, 1, 21, "#4a5263");
    // Г-образная консоль
    px(-1, -25, 11, 3, "#262b34");
    px(0, -24, 9, 1, "#525b6e");
    // LED-плафон снизу консоли
    if (lit !== false) {
      px(3, -22, 6, 1, "#fff6c2");
      drawPixelDitherHalo(px, 6, -15, 9, 9, "rgba(255, 242, 178, 0.20)", "rgba(255, 226, 130, 0.12)");
    } else {
      px(3, -22, 6, 1, "#596273");
    }
  }

  function drawPuppy(ctx, x, y, s, t) {
    // Малышка Боня (m05-d16-bonya.jpg): чёрно-подпалый щенок в вязаной фиолетовой шапочке-повязке!
    const px = pxHelper(ctx, x, y, s);
    const wag = Math.round(Math.sin((t || 0) * 11));
    const hop = Math.abs(Math.sin((t || 0) * 5.2)) > 0.65 ? -1 : 0;

    drawPixelOval(px, 0, 1, 6, 2, "rgba(30, 20, 40, 0.26)");
    // Виляющий хвостик
    px(4, -5 + hop + wag, 2, 2, "#1c1a22");
    px(5, -6 + hop + wag, 1, 2, "#353140");
    // Тельце и рыжевато-подпалые лапки
    px(-4, -5 + hop, 8, 5, "#17151c");
    px(-3, -4 + hop, 6, 3, "#282530");
    px(-3, -1, 2, 2, "#c98852");
    px(1, -1, 2, 2, "#c98852");
    // Мордочка (чёрная с тёплыми бровками и щёчками!)
    px(-6, -11 + hop, 8, 7, "#231d2e");
    px(-5, -10 + hop, 6, 5, "#23202b");
    px(-7, -9 + hop, 2, 3, "#1a1820"); // висячее левое ушко
    px(1, -9 + hop, 2, 3, "#1a1820");  // висячее правое ушко
    // Бровки и мордочка-подпал
    px(-4, -9 + hop, 1, 1, "#c98852");
    px(-1, -9 + hop, 1, 1, "#c98852");
    px(-4, -6 + hop, 4, 2, "#c98852");
    px(-3, -6 + hop, 2, 1, "#231d2e"); // носик
    // Большие блестящие глазки
    px(-4, -8 + hop, 1, 1, "#ffffff");
    px(-1, -8 + hop, 1, 1, "#ffffff");
    // Вязаная ФИОЛЕТОВАЯ шапочка-повязка с розовыми завязками (точно как на фото!)
    px(-6, -12 + hop, 8, 3, "#6b28a8");
    px(-5, -12 + hop, 6, 2, "#b55cf0");
    px(-4, -12 + hop, 4, 1, "#dfa3ff");
    px(-1, -6 + hop, 2, 2, "#ff9ec2"); // розовый бантик завязки
  }

  function drawTrailFlower(ctx, x, y, s, t, colorIdx) {
    // Весенний цветок для сбора букета в марте (переливается и покачивается!)
    const px = pxHelper(ctx, x, y, s);
    const bob = Math.round(Math.sin((t || 0) * 4.5 + (colorIdx || 0) * 1.4));
    const cols = [
      { main: "#ff5c8a", hi: "#ffb8cc", dark: "#b52652" },
      { main: "#ffcf40", hi: "#fff4b3", dark: "#c78d16" },
      { main: "#b572ff", hi: "#e8ccff", dark: "#6d38b5" },
    ];
    const c = cols[(colorIdx || 0) % cols.length];
    drawPixelOval(px, 0, 1, 5, 2, "rgba(30, 20, 40, 0.2)");
    drawPixelDitherHalo(px, 0, -6, 8, 7, "rgba(255, 240, 160, 0.22)", "rgba(255, 180, 210, 0.16)");
    // Стебель и листики
    px(-1, -5, 2, 6, "#2c6b27");
    px(-3, -3, 2, 2, "#4ea340");
    px(1, -3, 2, 2, "#4ea340");
    // Бутон тюльпана
    px(-3, -10 + bob, 6, 5, c.dark);
    px(-2, -9 + bob, 4, 4, c.main);
    px(-2, -10 + bob, 2, 2, c.hi);
    px(1, -10 + bob, 1, 2, c.hi);
  }

  function drawSodaCan(ctx, x, y, s) {
    // Газява + пачка хрумок для сценки на лавочке в июле!
    const px = pxHelper(ctx, x, y, s);
    // Баночка газировки
    px(-6, -7, 5, 8, "#2b1620");
    px(-5, -6, 3, 6, "#e63946");
    px(-5, -4, 3, 2, "#ffffff");
    px(-5, -7, 3, 1, "#cfd6e3");
    // Пачка хрумок
    px(1, -8, 7, 9, "#3d2210");
    px(2, -7, 5, 7, "#f2a922");
    px(2, -5, 5, 2, "#d93b2b");
    px(3, -6, 2, 1, "#fff4b3");
  }

  function drawPlayground(ctx, x, y, s, t) {
    // Живая детская площадка в стиле Stardew Valley 3/4: деревянная башенка с синей черепичной крышей и флажком,
    // лесенка, объёмная горка с бортиками, зелёные А-образные качели и яркая качалка на тёплом покрытии!
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 1, 3, 25, 6, "rgba(30, 20, 40, 0.24)");

    // Тёплое терракотовое покрытие с деревянным бордюром и цветными классиками
    px(-24, -5, 48, 12, "#523224");
    px(-23, -4, 46, 10, "#a86148");
    px(-22, -3, 44, 8, "#c4795e");
    px(-22, -3, 44, 1, "#db9276");
    // Яркие вставки-кружочки на покрытии
    px(-3, 1, 3, 2, "#f2c94c");
    px(2, 2, 3, 2, "#6fcf97");
    px(7, 1, 3, 2, "#66b3ff");

    // Деревянная лесенка слева к башенке
    px(-20, -14, 1, 13, "#4a2b17");
    px(-17, -14, 1, 13, "#4a2b17");
    for (let ly = -12; ly <= -3; ly += 3) px(-19, ly, 2, 1, "#d99b5e");

    // Деревянный игровой домик-башенка 3/4 с арочным окошком и синей черепичной крышей
    px(-17, -17, 13, 16, "#452714");
    px(-16, -16, 11, 14, "#ba7a45");
    px(-16, -16, 2, 14, "#d99b62");
    for (let py = -13; py <= -4; py += 3) px(-16, py, 11, 1, "#8f582c");
    // Уютное арочное окошко в башенке
    px(-13, -14, 5, 5, "#361e10");
    px(-12, -13, 3, 4, "#543828");
    px(-13, -9, 5, 1, "#f0c28d");
    // Скатная синяя черепичная крыша с золотым флажком на шпиле!
    px(-19, -23, 17, 7, "#1a3059");
    px(-18, -22, 15, 5, "#325fa8");
    px(-17, -22, 13, 2, "#5487d9");
    px(-15, -23, 9, 2, "#7aaaf5");
    px(-11, -27, 1, 4, "#452714");
    px(-10, -27, 4, 2, "#ff5978");
    px(-10, -27, 2, 1, "#ffe066");

    // Объёмная горка с высокими солнечными бортиками
    for (let i = 0; i < 9; i++) {
      px(-5 + i, -12 + i, 4, 3, "#783a0e");
      px(-5 + i, -12 + i, 3, 2, "#e88b25");
      px(-5 + i, -13 + i, 2, 1, "#ffc95c"); // верхний бортик горки
    }
    px(3, -3, 4, 2, "#e88b25");

    // Зелёные парковые качели с А-образными опорами и красными креплениями
    const sw = Math.round(Math.sin((t || 0) * 2.8));
    px(7, -21, 3, 21, "#183d22");
    px(8, -20, 1, 19, "#469e56");
    px(19, -21, 3, 21, "#183d22");
    px(20, -20, 1, 19, "#469e56");
    px(6, -22, 17, 3, "#183d22");
    px(7, -21, 15, 2, "#2f7d40");
    px(7, -21, 15, 1, "#5ec26f");
    px(7, -21, 2, 2, "#e6495c");
    px(20, -21, 2, 2, "#e6495c");
    // Цепи и качающееся сиденье
    px(11, -19, 1, 11, "#38404f");
    px(16, -19, 1, 11, "#38404f");
    px(10 + sw, -8, 8, 3, "#4d2812");
    px(11 + sw, -8, 6, 2, "#f5c84c");
    px(11 + sw, -8, 6, 1, "#ffe88a");

    // Маленькая пружинная лошадка-качалка спереди слева
    px(-15, 0, 2, 3, "#38404f");
    px(-17, -3, 6, 3, "#4d2812");
    px(-16, -3, 4, 2, "#ffe066");
    px(-13, -4, 2, 2, "#ff6b8b");
  }

  function drawHeartGate(ctx, x, y, s, t) {
    const px = pxHelper(ctx, x, y, s);
    const pulse = 0.5 + 0.5 * Math.sin((t || 0) * 3.8);
    drawPixelDitherHalo(
      px, 0, -24, 24, 16,
      "rgba(255, 110, 148, 0.24)",
      "rgba(255, 224, 125, 0.22)"
    );
    [-20, 16].forEach((gx) => {
      px(gx, -30, 5, 32, "#3d2415");
      px(gx + 1, -29, 3, 30, "#8c5938");
      px(gx + 1, -29, 1, 30, "#ba7e54");
      px(gx - 1, -32, 7, 3, "#f2c54b");
    });
    px(-21, -35, 43, 5, "#3d2415");
    px(-20, -34, 41, 3, "#f2c54b");
    px(-20, -34, 41, 1, "#fff2a8");
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(x / step) * step;
    const by = Math.round(y / step) * step;
    drawPixelHeart(ctx, bx - 7 * step, by - (47 + Math.round(pulse * 2)) * step, Math.round(step * 1.6), "#ff3b6b", "#ffb8cc");
  }

  /* ==================== ЭТАП 1: ЕДИНЫЙ 1:1 АРТ-ПИКСЕЛЬ И 3/4 ДЕТАЛИ ОСЕННЕГО ЭКРАНА ==================== */
  function stage1Seed(x, y) {
    let n = Math.imul(Math.round(x) | 0, 374761393) ^ Math.imul(Math.round(y) | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }

  function drawStage1AutumnTree(ctx, x, y, artStep) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    const h = stage1Seed(x, y);
    const v = h % 4;
    const palettes = [
      { out: "#3d1d11", deep: "#822914", sh: "#a63e1b", mid: "#d1621f", light: "#f09c30", hi: "#fad65c", leaf: "#d94b22" },
      { out: "#3b1912", deep: "#752017", sh: "#9c2f1d", mid: "#c74c20", light: "#e8842a", hi: "#f7c24c", leaf: "#bf361d" },
      { out: "#3f2212", deep: "#8c3816", sh: "#b3521d", mid: "#de7b24", light: "#f5b338", hi: "#ffe473", leaf: "#e88925" },
      { out: "#3d1f12", deep: "#7d2c15", sh: "#a1441c", mid: "#cc6822", light: "#ed9e34", hi: "#fad460", leaf: "#d45820" },
    ];
    const p = palettes[v];
    const j1 = ((h >>> 3) % 3) - 1;
    const j2 = ((h >>> 6) % 3) - 1;

    // Мягкая ступенчатая тень 3/4 + пара опавших листьев у корней
    drawPixelOval(px, 2, 2, 18, 5, "rgba(30, 20, 40, 0.26)");
    px(-11 + j1, 3, 2, 1, p.leaf);
    px(8 + j2, 4, 2, 1, "#f2b838");

    // Ствол с корнями, текстурой коры и глубокой тенью под кроной (строго 1 арт-px контур)
    px(-7, 0, 14, 3, "#3b2215");
    px(-5, -21, 10, 22, "#3b2215");
    px(-6, 0, 12, 2, "#59351f");
    px(-4, -20, 8, 21, "#6e4429");
    px(-3, -19, 3, 19, "#94603e");
    px(1, -19, 3, 19, "#54321d");
    px(0, -15, 1, 12, "#452817");
    px(-4, -20, 8, 3, "#381f13");

    // Объёмная многокластерная крона Stardew (9 пучков с тёмным тёплым контуром и светом NW)
    const boughs = [
      { cx: -14 + j1, cy: -24, rx: 8, ry: 6 },
      { cx: 14 + j2, cy: -23, rx: 8, ry: 6 },
      { cx: 0, cy: -23, rx: 13, ry: 7 },
      { cx: -11 - j2, cy: -33, rx: 9, ry: 7 },
      { cx: 11 + j1, cy: -32, rx: 9, ry: 7 },
      { cx: 0 + j1, cy: -32, rx: 13, ry: 8 },
      { cx: -6 + j2, cy: -41, rx: 9, ry: 7 },
      { cx: 6 - j1, cy: -40, rx: 8, ry: 7 },
      { cx: 0 + j1, cy: -44, rx: 9, ry: 6 },
    ];
    boughs.forEach((b) => drawPixelOval(px, b.cx, b.cy, b.rx + 1, b.ry + 1, p.out));
    boughs.forEach((b) => drawPixelOval(px, b.cx, b.cy + 1, b.rx, b.ry, p.deep));
    boughs.forEach((b) => drawPixelOval(px, b.cx, b.cy, b.rx, b.ry - 1, p.sh));
    boughs.forEach((b) => drawPixelOval(px, b.cx - 1, b.cy - 1, b.rx - 1, Math.max(2, b.ry - 2), p.mid));

    // Внутренние теневые складки между нижним и верхним ярусами кроны (объём 3/4!)
    drawPixelOval(px, -7 + j1, -27, 5, 2, p.deep);
    drawPixelOval(px, 6 + j2, -26, 6, 2, p.deep);
    drawPixelOval(px, 2, -36, 5, 2, p.sh);

    // Освещённые солнцем верхне-левые шапки листвы
    drawPixelOval(px, -6 + j2, -43, 7, 4, p.light);
    drawPixelOval(px, 2 + j1, -45, 6, 4, p.light);
    drawPixelOval(px, -11 - j2, -35, 6, 4, p.light);
    drawPixelOval(px, 6 + j1, -34, 5, 3, p.light);
    drawPixelOval(px, -13 + j1, -26, 5, 3, p.light);
    drawPixelOval(px, -2, -32, 6, 3, p.light);

    // Аккуратные кластеры солнечных листьев (без белых квадратов!)
    drawPixelOval(px, -5 + j2, -46, 5, 2, p.hi);
    drawPixelOval(px, 1 + j1, -47, 4, 2, p.hi);
    px(-13 - j2, -37, 4, 2, p.hi);
    px(-10 - j2, -38, 3, 1, p.hi);
    px(-16 + j1, -28, 3, 2, p.hi);
    px(4 + j1, -36, 3, 2, p.hi);
    px(-4, -34, 4, 2, p.hi);
  }

  function drawStage1AutumnBirch(ctx, x, y, artStep, t) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    const h = stage1Seed(x, y);
    const j = (h % 3) - 1;
    const sway = Math.round(Math.sin((t || 0) * 1.4 + x * 0.03) * 0.5);

    drawPixelOval(px, 2, 2, 15, 4, "rgba(30, 20, 40, 0.24)");
    px(-8, 3, 2, 1, "#e3a62b");
    px(6, 3, 2, 1, "#f7cf48");

    // Стройный берёзовый ствол с тонкими 1-px чечевичками коры
    px(-5, 0, 10, 3, "#303847");
    px(-4, -27, 8, 28, "#303847");
    px(-4, 0, 8, 2, "#dfe6f0");
    px(-3, -26, 6, 27, "#eef2f7");
    px(-3, -26, 2, 26, "#ffffff");
    px(1, -26, 2, 26, "#c2cedf");
    px(-3, -21, 3, 1, "#2f3645");
    px(0, -17, 3, 1, "#2f3645");
    px(-3, -12, 3, 1, "#2f3645");
    px(0, -8, 2, 1, "#2f3645");
    px(-3, -4, 3, 1, "#2f3645");
    px(-8 + sway, -30, 5, 2, "#394254");
    px(4 + sway, -31, 5, 2, "#394254");

    const puffs = [
      { cx: -12 + sway + j, cy: -32, rx: 7, ry: 5 },
      { cx: 12 + sway - j, cy: -31, rx: 7, ry: 5 },
      { cx: 0 + sway, cy: -33, rx: 12, ry: 6 },
      { cx: -8 + sway, cy: -41, rx: 8, ry: 6 },
      { cx: 8 + sway, cy: -40, rx: 8, ry: 6 },
      { cx: 0 + sway + j, cy: -47, rx: 9, ry: 6 },
    ];
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx + 1, pf.ry + 1, "#4d3012"));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy + 1, pf.rx, pf.ry - 1, "#a86719"));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx, pf.cy, pf.rx - 1, pf.ry - 1, "#de9e26"));
    puffs.forEach((pf) => drawPixelOval(px, pf.cx - 1, pf.cy - 2, Math.max(2, pf.rx - 2), Math.max(2, pf.ry - 2), "#f7cf48"));
    drawPixelOval(px, -3 + sway + j, -50, 5, 2, "#fff08c");
    px(-10 + sway, -44, 4, 2, "#fff08c");
    px(-14 + sway + j, -35, 3, 2, "#fff08c");
    // Тонкие плакучие золотистые веточки 1 арт-px
    px(-16 + sway + j, -27, 1, 5, "#b5741f");
    px(-10 + sway, -26, 1, 5, "#e3a62b");
    px(9 + sway, -26, 1, 5, "#b5741f");
    px(15 + sway - j, -27, 1, 4, "#a86719");
  }

  function drawStage1AutumnPine(ctx, x, y, artStep) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    drawPixelOval(px, 2, 2, 17, 5, "rgba(30, 20, 40, 0.25)");

    px(-6, 0, 12, 2, "#361e14");
    px(-4, -8, 8, 9, "#361e14");
    px(-3, -7, 6, 8, "#633c26");
    px(-2, -7, 2, 7, "#8a5738");

    const tiers = [
      { ty: -6, hw: 19, h: 9 },
      { ty: -14, hw: 16, h: 9 },
      { ty: -22, hw: 13, h: 9 },
      { ty: -30, hw: 10, h: 8 },
      { ty: -37, hw: 7, h: 7 },
      { ty: -43, hw: 4, h: 6 },
    ];
    tiers.forEach((tr) => {
      for (let row = 0; row < tr.h; row++) {
        const w = Math.max(1, tr.hw - Math.floor((row * tr.hw) / (tr.h + 1)));
        const ry = tr.ty - row;
        px(-w - 1, ry, w * 2 + 2, 1, "#3d1e14");
        px(-w, ry, w * 2, 1, row < 2 ? "#7d2c16" : row < 5 ? "#bd5324" : "#e38c30");
        if (row >= 2 && w > 2) {
          px(-w + 1, ry, Math.max(1, Math.floor(w * 0.65)), 1, row >= 5 ? "#f7be4a" : "#e38c30");
        }
      }
      px(-tr.hw + 2, tr.ty + 1, 3, 1, "#3d1e14");
      px(tr.hw - 5, tr.ty + 1, 3, 1, "#3d1e14");
      px(-Math.floor(tr.hw * 0.5), tr.ty + 1, 3, 1, "#7d2c16");
      px(Math.floor(tr.hw * 0.4) - 1, tr.ty + 1, 3, 1, "#7d2c16");
      if (tr.hw >= 7) {
        px(-tr.hw + 3, tr.ty - 3, 3, 2, "#f7be4a");
        px(-Math.floor(tr.hw * 0.35), tr.ty - 4, 3, 2, "#ffe078");
      }
    });
    px(-1, -50, 2, 2, "#3d1e14");
    px(-1, -49, 2, 2, "#ffe078");
  }

  function drawStage1AutumnCottage(ctx, x, y, artStep, roof) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    const PK = window.PixelKit;
    const rPal = (PK && PK.PAL.roof[roof || "red"]) || {
      out: "#45151e", dark: "#7a2331", mid: "#a83445", light: "#cc4b5b", hi: "#e3707e",
    };
    const Ow = "#4a4035";

    // Мягкая тень 3/4
    drawPixelOval(px, 3, 2, 28, 5, "rgba(30, 20, 40, 0.26)");

    // 1. Правая боковая стена 3/4 (x = +17..+26, уходит вверх-вправо под углом 2:1, в тени NW!)
    for (let dx = 0; dx < 10; dx++) {
      const sh = Math.floor(dx / 2);
      const wx = 17 + dx;
      const yBot = 1 - sh;
      const yTop = -23 - sh;
      px(wx, yTop - 1, 1, yBot - yTop + 2, Ow);
      px(wx, yTop, 1, yBot - yTop, "#cfc3a8");
      for (let sy = yTop + 3; sy < yBot - 3; sy += 3) px(wx, sy, 1, 1, "#b8ab8e");
      px(wx, yBot - 3, 1, 3, "#595552");
      px(wx, yBot - 3, 1, 1, "#75706c");
    }
    // Треугольный боковой фронтон под правым скатом крыши + боковое окошко
    for (let ry = 0; ry < 14; ry++) {
      const span = Math.max(1, 10 - Math.floor(ry * 0.72));
      const xStart = 17 + Math.floor((10 - span) * 0.5);
      px(xStart, -24 - ry, span, 1, "#c7ba9d");
      px(xStart + span, -24 - ry, 1, 1, Ow);
    }
    px(20, -18, 4, 6, "#423529");
    px(21, -17, 2, 4, "#5882a6");
    px(21, -17, 1, 2, "#8db8db");

    // 2. Фронтальная стена с сайдингом (x = -25..+17, ширина 42 арт-px, высота 25 арт-px)
    px(-26, -24, 44, 26, Ow);
    px(-25, -23, 42, 24, "#ede5d0");
    px(-25, -23, 2, 21, "#f8f3e6"); // солнечный левый угол
    for (let sy = -20; sy <= -5; sy += 3) {
      px(-25, sy, 42, 1, "#d6cbb0");
    }
    // Каменный цоколь
    px(-25, -3, 42, 4, "#75706b");
    px(-25, -3, 42, 1, "#9c968e");
    for (let kx = -21; kx <= 13; kx += 7) px(kx, -2, 1, 3, "#595450");
    // Глубокая тень под свесом крыши
    px(-25, -23, 42, 2, "#b8ad93");

    // 3. Соразмерная персонажам дубовая дверь (10 x 19 арт-px) + каменное крыльцо 3/4
    px(-9, 1, 14, 2, "#59534d");
    px(-8, 0, 12, 2, "#9c948a");
    px(-8, 0, 12, 1, "#bab2a6");
    px(-7, -19, 10, 20, "#3d2415");
    px(-6, -18, 8, 18, "#804d2c");
    px(-6, -18, 8, 1, "#b07146");
    px(-5, -16, 6, 6, "#693d21");
    px(-4, -15, 4, 4, "#995f39");
    px(-5, -8, 6, 6, "#693d21");
    px(-4, -7, 4, 4, "#995f39");
    px(0, -10, 1, 2, "#f5cc4c");

    // 4. Два окна 9x9 арт-px с рамами, ставнями и осенним цветочным ящиком
    [-21, 5].forEach((wx, idx) => {
      px(wx, -17, 9, 9, "#423223");
      px(wx + 1, -16, 7, 7, "#f5f0e4");
      px(wx + 2, -15, 2, 5, idx === 0 ? "#628eb5" : "#ffe28a");
      px(wx + 5, -15, 2, 5, idx === 0 ? "#4f789e" : "#f5c864");
      px(wx + 2, -15, 1, 2, idx === 0 ? "#9ec9ed" : "#fff7cf");
      px(wx + 1, -13, 7, 1, "#f5f0e4");
      px(wx - 1, -9, 11, 2, "#dfd6c1");
      px(wx - 1, -8, 11, 1, Ow);
    });
    px(-21, -7, 9, 3, "#3d2415");
    px(-20, -6, 7, 2, "#78492a");
    px(-20, -8, 7, 2, "#467d2b");
    px(-19, -8, 2, 1, "#e05328");
    px(-16, -8, 2, 1, "#f7c948");

    // 5. Кирпичная печная труба 3/4 на правом скате
    px(8, -48, 7, 11, "#452016");
    px(9, -47, 4, 9, "#c2654c");
    px(9, -47, 1, 9, "#de856d");
    px(13, -47, 1, 9, "#8c412e");
    px(9, -44, 5, 1, "#7d3928");
    px(9, -41, 5, 1, "#7d3928");
    px(7, -49, 9, 2, "#452016");
    px(8, -49, 6, 1, "#9e4b36");

    // 6. Скатная черепичная крыша 3/4 с боковым уступом вверх-вправо
    for (let row = 0; row < 20; row++) {
      const yRow = -23 - row;
      const rightEdge = 19 + Math.min(8, Math.floor(row * 0.45));
      const leftEdge = -28 + Math.floor(row * 0.15);
      const wRow = rightEdge - leftEdge;
      px(leftEdge - 1, yRow, wRow + 2, 1, rPal.out);
      let col = rPal.mid;
      if (row <= 1) col = rPal.dark;
      else if (row >= 17) col = rPal.hi;
      else if (row >= 12) col = rPal.light;
      px(leftEdge, yRow, wRow, 1, col);
      // Фактура отдельных черепичек (строго 1 арт-px!)
      if (row > 1 && row < 18 && row % 3 === 0) {
        const off = ((row / 3) & 1) * 2;
        for (let tx = leftEdge + 1 + off; tx < rightEdge - 2; tx += 4) {
          px(tx, yRow, 2, 1, row >= 12 ? rPal.mid : rPal.dark);
        }
      }
      // Тёмный правый торец кровли 3/4
      px(rightEdge - 2, yRow, 2, 1, rPal.dark);
    }
    px(-26, -43, 52, 1, rPal.out);
  }

  function drawStage1DashaHouse(ctx, x, y, artStep, t) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    const Ob = "#453218";
    const Om = "#3d141c";

    // Ступенчатая тень 3/4 + асфальтовая дорожка и фирменный зелёно-жёлтый бордюр ул. Мира, 18
    drawPixelOval(px, 4, 3, 82, 7, "rgba(30, 20, 40, 0.26)");
    px(-80, -1, 158, 3, "#545963");
    px(-80, -1, 158, 1, "#6c7380");
    for (let kx = -79; kx < 73; kx += 10) {
      px(kx, 2, 5, 1, "#4ca64c");
      px(kx + 5, 2, 5, 1, "#ebd042");
    }
    px(-79, 3, 156, 2, "#9c7438");
    [-66, -44, -21, 14, 38, 61].forEach((lx, i) => {
      px(lx, 3, 3, 1, i % 2 === 0 ? "#db6e25" : "#f2be38");
    });

    // 1. Дальняя угловая 8-этажная секция справа (x = +42..+78, y = -82..0) + её правая боковая стена 3/4
    for (let dx = 0; dx < 6; dx++) {
      const sh = Math.floor(dx / 2);
      const wx = 78 + dx;
      px(wx, -83 - sh, 1, 83, Ob);
      px(wx, -82 - sh, 1, 10, "#5e1c25");
      px(wx, -72 - sh, 1, 43, "#a38338");
      px(wx, -29 - sh, 1, 12, "#8c422f");
      px(wx, -17 - sh, 1, 16, "#414752");
    }
    px(42, -82, 36, 82, Ob);
    px(43, -3, 34, 2, "#302724");
    px(43, -16, 34, 13, "#565d68");
    px(43, -12, 34, 1, "#d4b052");
    px(43, -7, 34, 1, "#d4b052");
    px(43, -28, 34, 12, "#b85e46");
    px(43, -71, 34, 43, "#cca752");
    for (let ky = -68; ky <= -31; ky += 4) px(43, ky, 34, 1, "#ad8939");
    px(41, -83, 38, 12, Om);
    px(42, -82, 36, 10, "#7d2632");
    px(42, -82, 36, 2, "#a33a49");
    for (let wy = -78; wy <= -22; wy += 11) {
      [47, 57, 67].forEach((wx) => {
        const lit = (wx + wy) % 3 !== 0;
        px(wx, wy, 5, 6, "#3b342b");
        px(wx + 1, wy + 1, 3, 4, lit ? "#ffe28a" : "#5680a6");
        px(wx + 2, wy + 1, 1, 4, "#e6edf5");
      });
    }

    // 2. Правая боковая стена 3/4 основного 6-этажного корпуса (x = +55..+61, делает корпус объёмным!)
    for (let dx = 0; dx < 7; dx++) {
      const sh = Math.floor(dx / 2);
      const wx = 55 + dx;
      px(wx, -73 - sh, 1, 74, Ob);
      px(wx, -61 - sh, 1, 33, "#a88738");
      px(wx, -28 - sh, 1, 11, "#8f432f");
      px(wx, -17 - sh, 1, 16, "#434954");
      px(wx, -72 - sh, 1, 11, "#631d27");
    }

    // 3. Основной 6-этажный кирпичный корпус ул. Мира, 18 (x = -79..+55, ширина 134 арт-px, высота 73 арт-px)
    px(-79, -72, 134, 72, Ob);
    px(-78, -3, 132, 2, "#302724");
    // 1-й этаж: графитовый кирпич + 2 жёлтые полосы + светлый карниз (высота 16 арт-px)
    px(-78, -17, 132, 14, "#5c646e");
    for (let gy = -15; gy <= -5; gy += 3) px(-78, gy, 132, 1, "#4b525c");
    px(-78, -13, 132, 1, "#d9b452");
    px(-78, -8, 132, 1, "#d9b452");
    px(-78, -18, 132, 1, "#f2ead5");
    // Синяя адресная табличка «ул. Мира, 18» слева
    px(-74, -21, 13, 3, "#153870");
    px(-73, -20, 11, 1, "#eef5ff");

    // 2-й этаж: тёплый терракотовый кирпич (высота 11 арт-px)
    px(-78, -28, 132, 10, "#c2654c");
    px(-78, -28, 132, 1, "#de836a");
    for (let ty = -25; ty <= -20; ty += 3) px(-78, ty, 132, 1, "#9c4b36");

    // 3–5-й этажи: сочный жёлто-охристый кирпич (33 арт-px, по 11 арт-px на этаж)
    px(-78, -61, 132, 33, "#d9b760");
    px(-78, -61, 132, 2, "#ad8632"); // тень под карнизом мансарды
    for (let ky = -58; ky <= -31; ky += 3) {
      px(-78, ky, 132, 1, "#bf9b45");
      for (let kx = -76 + (ky % 2) * 3; kx <= 50; kx += 7) {
        px(kx, ky + 1, 3, 1, (kx + ky) % 4 === 0 ? "#edd182" : "#c7a34c");
      }
    }

    // 4. Бордовая мансарда 3/4 (6-й этаж) + верхняя площадка плоской крыши с парапетом
    for (let r = 0; r < 5; r++) {
      px(-79 + r, -75 - r, 135, 1, r === 4 ? Ob : "#656d7a");
    }
    px(-76, -79, 130, 1, "#828b99");
    px(-80, -74, 136, 14, Om);
    px(-79, -73, 134, 12, "#852b37");
    px(-79, -73, 134, 2, "#ad4050");
    px(-79, -73, 134, 1, "#c45465");
    px(-79, -62, 134, 1, "#5c1a23");
    for (let rx = -75; rx <= 51; rx += 6) {
      px(rx, -71, 1, 9, "#691e28");
      px(rx + 1, -71, 1, 9, "#9c3544");
    }

    // 5. Три выступающих в 3/4 терракотовых ризалита подъездов (1, 2, 3) с боковой теневой гранью и водостоками
    const risers = [-53, -13, 27];
    risers.forEach((rx) => {
      px(rx, -73, 13, 71, "#4f2318");
      px(rx + 1, -73, 10, 71, "#c4664d");
      px(rx + 1, -73, 1, 71, "#e0876e"); // левое солнечное ребро
      px(rx + 11, -73, 2, 71, "#823a29"); // правая теневая грань 3/4 ризалита!
      // Башенка выхода на кровлю
      px(rx + 1, -81, 11, 8, Ob);
      px(rx + 2, -80, 8, 6, "#d4af57");
      px(rx + 10, -80, 1, 6, "#9e7e34");
      px(rx + 1, -82, 11, 2, "#852b37");
      // Окна лестничной клетки
      for (let sy = -68; sy <= -24; sy += 11) {
        px(rx + 3, sy, 5, 6, "#382b25");
        px(rx + 4, sy + 1, 3, 4, "#ffe285");
        px(rx + 4, sy + 3, 3, 1, "#e8eef7");
      }
      // Белая водосточная труба слева от ризалита
      px(rx - 1, -72, 1, 70, "#eef4fc");
      px(rx - 2, -72, 1, 70, "rgba(65, 50, 35, 0.28)");
    });

    // 6. Квартирные окна 6x7 арт-px с белыми Т-переплётами и тёплое окно Даши с сердечком
    const winXs = [-72, -63, -35, -25, 5, 15, 44];
    const floorsY = [-71, -58, -47, -36, -26, -15];
    floorsY.forEach((wy, fi) => {
      winXs.forEach((wx, wi) => {
        if (fi === 5 && (wi === 2 || wi === 4)) return;
        const lit = (fi + wi) % 3 !== 1;
        if (fi === 0) {
          px(wx - 1, wy - 2, 8, 2, "#5c1a23");
          px(wx, wy - 1, 6, 1, "#eef4fc");
        }
        px(wx, wy, 6, 7, "#3d342b");
        px(wx + 1, wy + 1, 4, 5, lit ? "#ffe28a" : "#5885ab");
        px(wx + 1, wy + 1, 1, 3, lit ? "#fff8d6" : "#99c9f0");
        px(wx + 1, wy + 2, 4, 1, "#f2f6fc");
        px(wx + 3, wy + 2, 1, 4, "#f2f6fc");
        px(wx, wy + 6, 6, 1, "#e6edf5");
        // Окно Даши над 2-м подъездом с маленьким сердечком
        if (fi === 2 && wi === 4) {
          px(wx + 1, wy + 1, 4, 5, "#ffed9e");
          px(wx + 2, wy + 3, 2, 2, "#ff4d6d");
        }
      });
    });

    // 7. Соразмерные персонажам двустворчатые двери подъездов (10 x 16 арт-px) под козырьками 3/4 + табличка «2»
    risers.forEach((rx, idx) => {
      const isMain = idx === 1;
      if (isMain) {
        drawPixelDitherHalo(px, rx + 6, -6, 14, 7, "rgba(255, 226, 136, 0.24)", "rgba(255, 196, 98, 0.14)");
      }
      const cw = isMain ? 17 : 15;
      const cx0 = isMain ? rx - 2 : rx - 1;
      px(cx0, -19, cw, 4, Om);
      px(cx0 + 1, -18, cw - 3, 2, isMain ? "#ad3b4a" : "#9c3240");
      px(cx0 + 1, -18, cw - 3, 1, "#c75262");
      px(cx0 + cw - 2, -18, 2, 2, "#631c26");
      // Двустворчатая металлическая дверь в человеческий рост (10 x 15 арт-px)
      px(rx + 1, -15, 10, 15, "#232833");
      px(rx + 2, -14, 5, 14, "#495163");
      px(rx + 8, -14, 2, 14, "#3b4252");
      px(rx + 2, -14, 1, 14, "#667085");
      px(rx + 3, -12, 3, 4, isMain ? "#ffe596" : "#6c8cab");
      px(rx + 6, -7, 1, 2, "#d8e0ed");
    });

    // Синие таблички номеров подъездов 1, 2, 3 (чёткие 3x5 пиксельные цифры, над средним подъездом «2»)
    risers.forEach((rx, idx) => {
      px(rx + 3, -27, 7, 7, "#153870");
      px(rx + 4, -26, 5, 5, "#2164c4");
      if (idx === 0) {
        px(rx + 5, -25, 1, 1, "#ffffff");
        px(rx + 6, -26, 1, 5, "#ffffff");
      } else if (idx === 1) {
        px(rx + 5, -26, 3, 1, "#ffffff");
        px(rx + 7, -25, 1, 1, "#ffffff");
        px(rx + 5, -24, 3, 1, "#ffffff");
        px(rx + 5, -23, 1, 1, "#ffffff");
        px(rx + 5, -22, 3, 1, "#ffffff");
      } else {
        px(rx + 5, -26, 3, 1, "#ffffff");
        px(rx + 7, -25, 1, 1, "#ffffff");
        px(rx + 6, -24, 2, 1, "#ffffff");
        px(rx + 7, -23, 1, 1, "#ffffff");
        px(rx + 5, -22, 3, 1, "#ffffff");
      }
    });

    const puff = Math.floor(((t || 0) * 4) % 6);
    px(-6 + Math.round(puff * 0.5), -84 - puff, 2, 2, "rgba(248, 244, 236, 0.55)");
  }

  function drawStage1AutumnBench(ctx, x, y, artStep, withHeart, t) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    drawPixelOval(px, 1, 2, 14, 3, "rgba(30, 20, 40, 0.26)");
    // Кованые ножки и подлокотники 3/4
    px(-11, -8, 3, 10, "#241e24");
    px(9, -8, 3, 10, "#241e24");
    px(-10, -7, 1, 8, "#4d434d");
    px(10, -7, 1, 8, "#4d434d");
    // Спинка из двух дубовых реек с верхней толщиной 3/4
    px(-13, -14, 27, 7, "#3d2415");
    px(-12, -13, 25, 2, "#d99b62");
    px(-12, -13, 25, 1, "#edc08a");
    px(-12, -10, 25, 2, "#ad6f3e");
    // Сиденье 3/4 (видна верхняя плоскость и передний торец на уровне колен персонажа)
    px(-13, -6, 27, 5, "#3d2415");
    px(-12, -5, 25, 2, "#cfa872");
    px(-12, -5, 25, 1, "#e8bd84");
    px(-12, -3, 25, 1, "#965b32");
    if (withHeart) {
      const sway = Math.round(Math.sin((t || 0) * 2.4));
      px(10, -21, 1, 8, "#3a2e38");
      drawPixelHeart(ctx, Math.round(x + (7 + sway) * step), Math.round(y - 27 * step), step, "#ff4d6d", "#ffd0d9");
    }
  }

  function drawStage1AutumnLamp(ctx, x, y, artStep, flicker) {
    const step = artStep || 2;
    const px = pxHelper(ctx, x, y, step);
    const isLit = flicker !== false && (flicker === undefined || flicker >= 0);
    const bright = (flicker || 0) > 0.45;
    drawPixelOval(px, 2, 1, 6, 2, "rgba(30, 20, 40, 0.25)");
    if (isLit) {
      drawPixelDitherHalo(
        px, 0, -28, 14, 12,
        bright ? "rgba(255, 226, 132, 0.22)" : "rgba(255, 220, 120, 0.16)",
        "rgba(255, 204, 96, 0.16)"
      );
      drawPixelDitherHalo(
        px, 0, 2, 12, 4,
        "rgba(255, 224, 135, 0.20)",
        "rgba(255, 210, 110, 0.14)"
      );
    }
    // Кованая база и столб высотой 36 арт-px (чуть выше персонажа, БЕЗ зимнего снега и сосульки!)
    px(-4, 0, 8, 2, "#1c2230");
    px(-3, -3, 6, 3, "#273042");
    px(-2, -2, 2, 2, "#465370");
    px(-1, -27, 3, 25, "#1c2230");
    px(-1, -26, 1, 23, "#43506b");
    px(0, -26, 1, 23, "#2b3447");
    // 4-гранный фонарь 3/4 с кованой крышкой и шпилем
    px(-3, -28, 7, 1, "#1c2230");
    px(-4, -34, 9, 6, "#1c2230");
    px(-3, -33, 4, 4, isLit ? "#ffe07d" : "#4b5568");
    px(1, -33, 2, 4, isLit ? "#e8ae48" : "#394152"); // правая боковая грань 3/4
    px(-2, -32, 2, 2, isLit ? "#fff9db" : "#6f7d94");
    px(0, -33, 1, 4, "#1c2230");
    px(-5, -35, 11, 2, "#232b3d");
    px(-4, -35, 7, 1, "#485573");
    px(-3, -36, 7, 1, "#2c354a");
    px(-1, -38, 3, 2, "#232b3d");
    px(0, -38, 1, 1, "#556487");
  }

  function drawStage1AutumnChest(ctx, x, y, artStep, opts) {
    const step = artStep || 2;
    const o = opts || {};
    const px = pxHelper(ctx, x, y, step);
    const t = o.t || 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.6);
    const open = !!o.open;
    const locked = !!o.locked;

    drawPixelOval(px, 1, 2, 12, 3, "rgba(30, 20, 40, 0.28)");
    if (o.glow && !locked) {
      drawPixelDitherHalo(
        px, 0, -7, 14, 9,
        pulse > 0.5 ? "rgba(255, 234, 140, 0.24)" : "rgba(255, 212, 102, 0.16)",
        "rgba(255, 244, 190, 0.14)"
      );
    }

    const O = "#3d2415";
    // Сундук 3/4 с видимой правой боковой стенкой (22 x 16 арт-px)
    px(-10, -14, 21, 15, O);
    // Правая боковая грань 3/4
    px(8, -13, 2, 13, "#613517");
    // Передние дубовые доски
    px(-9, -8, 17, 8, "#8c5226");
    px(-9, -7, 17, 2, "#b06d37");
    px(-9, -4, 17, 1, "#6b3b19");
    px(-9, -1, 17, 1, "#572e12");
    // Кованые обручи
    px(-7, -13, 2, 13, "#2f3440");
    px(-7, -13, 1, 13, "#50596e");
    px(4, -13, 2, 13, "#2f3440");
    px(4, -13, 1, 13, "#50596e");
    px(-9, -2, 2, 2, "#d99d26");
    px(6, -2, 2, 2, "#d99d26");

    if (open) {
      px(-10, -20, 20, 6, O);
      px(-9, -19, 17, 4, "#75431f");
      px(-9, -19, 17, 1, "#bd783e");
      px(-7, -19, 2, 4, "#383f4f");
      px(4, -19, 2, 4, "#383f4f");
      px(-9, -14, 17, 5, "#f5be2c");
      px(-7, -13, 13, 3, "#fff099");
    } else {
      px(-9, -15, 18, 1, O);
      px(-9, -14, 17, 5, "#a86732");
      px(-8, -14, 15, 2, "#d18f52");
      px(-6, -14, 11, 1, "#ebae6e");
      px(8, -14, 2, 5, "#75431f");
      px(-9, -9, 19, 1, O);
      px(-7, -14, 2, 5, "#3a404f");
      px(4, -14, 2, 5, "#3a404f");
      px(-2, -11, 4, 5, O);
      px(-1, -10, 2, 3, locked ? "#a8b0bf" : "#f7cc3e");
      px(-1, -10, 1, 1, locked ? "#e2e8f2" : "#fff7bd");
    }
  }

  window.PixelSprites = {
    getCharStyle,
    setCharStyle,
    toggleCharStyle,
    drawCharacter,
    getCoupleDataURL,
    drawStage1AutumnTree,
    drawStage1AutumnBirch,
    drawStage1AutumnPine,
    drawStage1AutumnCottage,
    drawStage1DashaHouse,
    drawStage1AutumnBench,
    drawStage1AutumnLamp,
    drawStage1AutumnChest,
    drawPortrait,
    getPortraitDataURL,
    drawPixelHeart,
    drawPineTree,
    drawBirchTree,
    drawBrickNeighbor,
    drawBusStop,
    drawMarshrutka30,
    drawCar,
    drawCar8,
    drawCottage,
    drawStreetlamp,
    drawSnowman,
    drawKorolevaBoss,
    drawGopnik,
    drawPixelCat,
    drawLandmark,
    drawRoundTree,
    drawBush,
    drawRock,
    drawSnowMound,
    drawFlowers,
    drawBench,
    drawChest,
    drawHouseSmall,
    drawPhotoSign,
    drawMailbox,
    drawYearSign,
    drawFence,
    drawFlowerBed,
    drawStump,
    drawLog,
    drawPond,
    drawParkFountain,
    drawPergola,
    drawYasnayaTower,
    drawBoulevardBench,
    drawLLamp,
    drawPuppy,
    drawTrailFlower,
    drawSodaCan,
    drawPlayground,
    drawHeartGate,
  };
})();
