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

  const spriteCache = new Map();
  const dataUrlCache = new Map();

  function makeCharCanvas() {
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 36;
    return c;
  }

  function buildMishaSprite(dir, frame, winter, blink) {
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

  function buildDashaSprite(dir, frame, winter, blink) {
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

  function getCharacterCanvas(who, dir, frame, winter, blink) {
    const d = dir === "up" ? "up" : (dir === "left" || dir === "right" || dir === "side") ? "side" : "down";
    const f = (frame || 0) % 3;
    const b = blink ? "b" : "o";
    const key = `${who}_${d}_${f}_${winter ? "w" : "n"}_${b}`;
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
    const key = `couple_16bit_${f}_${winter ? "w" : "n"}`;
    if (dataUrlCache.has(key)) return dataUrlCache.get(key);
    const scale = 3; // 48×72 -> ровно 2x от 24×36!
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
    px(-26, -30, 52, 31, "#141720");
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
    px(12, -41, 6, 9, "#141720");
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
    px(-11, -38, 22, 7, "#141720");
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
      ctx.font = '13px "Monocraft", "ArkPixel", monospace';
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
    px(-34, -26, 67, 25, "#12151f");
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
      px(wx - 5, -7, 11, 6, "#141720"); // арка
      px(wx - 4, -6, 9, 8, "#10131a");
      px(wx - 3, -5, 7, 6, "#282e3d");
      px(wx - 2, -4, 5, 4, "#8a94a8");
      px(wx - 1 + rot, -3, 2, 2, "#eef4ff");
    });

    ctx.restore();

    if (!o.skipLabel) {
      ctx.save();
      ctx.font = '13px "Monocraft", "ArkPixel", monospace';
      ctx.textAlign = "center";
      const badgeY = Math.round(y - (30 * s) + bounce * s);
      ctx.fillStyle = "#141720";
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
    const O = "#120f17";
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
    drawPixelOval(px, 0, 2, 18, 2, "rgba(10, 14, 24, 0.34)");
    // Пиксельный свет фар
    for (let bx = 2; bx <= 12; bx += 2) {
      px(16 + bx, -7, 2, 3, "rgba(255, 242, 175, 0.22)");
    }
    px(-17, -10, 34, 10, "#12151f");
    px(-16, -9, 32, 8, color);
    px(-16, -9, 32, 2, "rgba(255,255,255,0.2)");
    px(-10, -16, 19, 7, "#12151f");
    px(-9, -15, 17, 6, color);
    px(-8, -16, 15, 1, "#edf5ff"); // тонкий снежок на крыше!
    px(-7, -14, 6, 4, "#6fa8d6");
    px(1, -14, 6, 4, "#9ed0f7");
    px(2, -14, 2, 2, "#e3f4ff");
    px(15, -7, 2, 3, "#fff5b5");
    px(-17, -7, 2, 3, "#e63946");
    px(-12, -3, 6, 5, "#12151f"); px(-10, -2, 2, 3, "#a0abc0");
    px(6, -3, 6, 5, "#12151f"); px(8, -2, 2, 3, "#a0abc0");
    ctx.restore();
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
        // МЕДВЕДЕВСКАЯ ГИМНАЗИЯ (ул. Лермонтова, 13) — 3/4 Stardew Valley по Яндекс-панорамам!
        // Тёпло-песочные квадратные панели, горчично-жёлтые вставки между этажами, тёмный цоколь,
        // серый левый торец, зелёная скатная крыша бокового крыльца, белые водостоки и флаг РФ.
        const flagWave = Math.round(Math.sin(t * 5) * 1.1);
        const garlandCols = ["#ff4d6d", "#ffe066", "#72efdd", "#ff99c8"];
        const O = "#454035";

        // Подложка перед школой (зимой — сугробы и чистая тропка, летом — газон и плитка)
        if (isWinter) {
          px(-52, -1, 104, 5, "#b7c9e0");
          px(-50, -1, 100, 3, "#dce8f7");
          for (let gx = -46; gx <= 42; gx += 12) px(gx, -2, 6, 2, "#f4f9ff");
        } else {
          px(-52, -1, 104, 4, "#5a8c40");
          px(-32, -1, 24, 4, "#b5b0a6");
        }

        // 1. 3-этажный главный корпус (слева, -46..+6)
        // 3/4 плоская крыша с парапетом (сверху видна плоскость кровли)
        if (PK) {
          PK.flatRoof(ctx, x - 46 * s, y - 50 * s, 53 * s, 9 * s, {
            out: O,
            parapet: "#dcd3b6",
            deck: "#6d7480",
          }, s, isWinter);
        } else {
          px(-46, -50, 53, 9, isWinter ? "#eef5fc" : "#6d7480");
        }
        // Стена корпуса
        px(-46, -42, 53, 42, O);
        px(-45, -41, 51, 40, "#c4ba9b");
        px(-45, -41, 51, 2, "#9c9378"); // тень под карнизом 3/4!
        // Квадратная сетка вентфасада
        for (let fy = -36; fy <= -6; fy += 5) px(-45, fy, 51, 1, "#aba184");
        for (let fx = -40; fx <= 4; fx += 6) px(fx, -41, 1, 36, "rgba(110, 102, 82, 0.35)");
        // Нейтрально-серый глухой левый торец (как на school_1.png!)
        px(-45, -41, 6, 36, "#6d7378");
        px(-45, -41, 1, 36, "#848b91");
        for (let fy = -36; fy <= -6; fy += 5) px(-45, fy, 6, 1, "#555a60");
        // Тёмно-графитовый цоколь
        px(-45, -5, 51, 4, "#464a4f");
        px(-45, -5, 51, 1, "#5f656d");

        // Характерные ГОРЧИЧНО-ЖЁЛТЫЕ панели строго между окнами этажей!
        const leftWinXs = [-37, -26, -15, -4];
        leftWinXs.forEach((wx) => {
          // Между 3 и 2 этажами + между 2 и 1 этажами
          px(wx, -30, 7, 4, "#967527");
          px(wx + 1, -30, 5, 3, "#b89337");
          px(wx + 1, -30, 5, 1, "#d1ab47");
          px(wx, -19, 7, 4, "#967527");
          px(wx + 1, -19, 5, 3, "#b89337");
          px(wx + 1, -19, 5, 1, "#d1ab47");
        });

        // 3 этажа светлых окон в белых рамах (на 1-м этаже — белые ажурные решётки!)
        for (let row = 0; row < 3; row++) {
          const wy = -38 + row * 11;
          leftWinXs.forEach((wx, idx) => {
            const lit = (row + idx) % 2 === 0;
            px(wx, wy, 7, 8, "#585247");
            px(wx + 1, wy + 1, 5, 6, "#eef2f6");
            px(wx + 1, wy + 1, 5, 5, lit ? "#ffe28a" : "#5e87ad");
            px(wx + 1, wy + 1, 2, 2, lit ? "#fff9db" : "#96c4eb");
            px(wx + 3, wy + 1, 1, 6, "#eef2f6");
            px(wx + 1, wy + 4, 5, 1, "#eef2f6");
            if (row === 2) {
              // Белые решётки на 1-м этаже
              px(wx + 2, wy + 1, 1, 5, "rgba(238,242,246,0.75)");
              px(wx + 4, wy + 1, 1, 5, "rgba(238,242,246,0.75)");
            }
            px(wx, wy + 7, 7, 1, isWinter ? "#f4f9ff" : "#dcd3b6");
          });
        }

        // Белые вертикальные водосточные трубы (как на school_1..2.png)
        [-39, 4].forEach((dx) => {
          px(dx, -42, 2, 41, "#e6edf5");
          px(dx + 1, -42, 1, 41, "#b4c0cf");
        });

        // 2. 2-этажное правое крыло (+5..+41)
        if (PK) {
          PK.flatRoof(ctx, x + 5 * s, y - 38 * s, 37 * s, 8 * s, {
            out: O,
            parapet: "#dcd3b6",
            deck: "#6d7480",
          }, s, isWinter);
        } else {
          px(5, -38, 37, 8, isWinter ? "#eef5fc" : "#6d7480");
        }
        px(5, -31, 37, 31, O);
        px(6, -30, 35, 29, "#c4ba9b");
        px(6, -30, 35, 2, "#9c9378");
        for (let fy = -25; fy <= -6; fy += 5) px(6, fy, 35, 1, "#aba184");
        for (let fx = 12; fx <= 36; fx += 6) px(fx, -30, 1, 25, "rgba(110, 102, 82, 0.35)");
        px(6, -5, 35, 4, "#464a4f");
        px(6, -5, 35, 1, "#5f656d");

        const rightWinXs = [9, 19, 29];
        rightWinXs.forEach((wx, idx) => {
          // Горчичная вставка строго между 2-м и 1-м этажом
          px(wx, -19, 7, 4, "#967527");
          px(wx + 1, -19, 5, 3, "#b89337");
          px(wx + 1, -19, 5, 1, "#d1ab47");
          // 2-й этаж
          px(wx, -27, 7, 8, "#585247");
          px(wx + 1, -26, 5, 6, idx % 2 === 0 ? "#ffe28a" : "#5e87ad");
          px(wx + 1, -26, 2, 2, idx % 2 === 0 ? "#fff9db" : "#96c4eb");
          px(wx + 3, -26, 1, 6, "#eef2f6");
          px(wx + 1, -23, 5, 1, "#eef2f6");
          px(wx, -20, 7, 1, isWinter ? "#f4f9ff" : "#dcd3b6");
          // 1-й этаж с белой решёткой
          px(wx, -15, 7, 8, "#585247");
          px(wx + 1, -14, 5, 6, idx % 2 === 1 ? "#ffd97d" : "#5e87ad");
          px(wx + 3, -14, 1, 6, "#eef2f6");
          px(wx + 2, -14, 1, 6, "rgba(238,242,246,0.72)");
          px(wx + 4, -14, 1, 6, "rgba(238,242,246,0.72)");
          px(wx, -8, 7, 1, isWinter ? "#f4f9ff" : "#dcd3b6");
        });
        px(39, -31, 2, 30, "#e6edf5");
        px(40, -31, 1, 30, "#b4c0cf");

        // 3. Боковое крылечко справа с ЗЕЛЁНОЙ СКАТНОЙ КРЫШЕЙ (как на school_2.png!)
        px(41, -15, 10, 15, O);
        px(42, -14, 8, 13, "#b8b098");
        px(42, -4, 8, 3, "#464a4f");
        px(44, -11, 4, 10, "#2d4c6b");
        px(45, -10, 2, 8, "#ffe28a");
        // Зелёная скатная крыша 3/4
        px(40, -19, 12, 5, "#163022");
        px(41, -18, 10, 3, "#27523a");
        px(41, -18, 10, 1, "#3b7554");
        if (isWinter) {
          px(41, -20, 10, 2, "#edf5ff");
          px(42, -21, 8, 1, "#ffffff");
        }

        // 4. Главный вход-портик с колоннами, гирляндой, тёплыми дверями и крыльцом
        px(-33, -18, 24, 18, O);
        px(-32, -17, 22, 16, "#d4cbb0");
        px(-35, -21, 28, 4, "#545b66");
        px(-34, -20, 26, 2, "#87909e");
        if (isWinter) {
          px(-35, -23, 28, 2, "#eef6ff");
          px(-33, -24, 24, 1, "#ffffff");
          [-40, -24, -8, 14, 30].forEach((ix, i) => px(ix, -41 + (ix > 4 ? 11 : 0), 1, 2 + (i % 2), "#c2e5ff"));
        }
        // Зимняя праздничная гирлянда на козырьке
        if (isWinter) {
          for (let gi = 0; gi < 7; gi++) {
            const on = Math.sin(t * 4.5 + gi * 1.1) > -0.25;
            px(-33 + gi * 4, -18, 2, 2, on ? garlandCols[gi % garlandCols.length] : "#3a3f4a");
          }
        }
        px(-32, -16, 3, 15, "#b3aa90");
        px(-13, -16, 3, 15, "#b3aa90");
        // Двойные стеклянные двери с тёплым светом школы
        px(-28, -14, 14, 12, "#4a4338");
        px(-27, -13, 6, 10, "#eef2f6");
        px(-26, -12, 4, 7, "#ffe89e");
        px(-20, -13, 6, 10, "#eef2f6");
        px(-19, -12, 4, 7, "#ffe89e");
        // Ступеньки крыльца
        px(-31, -2, 20, 2, "#9ca4b0");
        px(-33, 0, 24, 2, "#c8d0db");

        // Развевающийся флаг РФ на фасаде
        px(-35, -31, 1, 10, "#d8e0eb");
        px(-34, -31, 8, 2, "#ffffff");
        px(-34, -29 + Math.min(0, flagWave), 8, 2, "#2457b8");
        px(-34, -27 + Math.max(0, flagWave), 8, 2, "#d92b2b");

        // Длинный серый металлический школьный забор вдоль фасада
        px(-51, -2, 102, 1, "#6d7480");
        for (let fx = -49; fx <= 49; fx += 6) px(fx, -4, 1, 4, "#545b66");
        if (isWinter) px(-51, -3, 102, 1, "#e8f2fc");
        break;
      }

      case "gym": {
        // ФИТНЕС-КЛУБ «АСТРОН» (ул. Йывана Кырли, 42А) — 3/4 Stardew Valley по Яндекс-панорамам!
        // Левое кремовое крыло с синей табличкой 42А, правое оранжевое гофрированное крыло,
        // непрерывный красный фриз «фитнес-клуб», высокая кремовая башня «Астрон» с синим витражом,
        // выступающий стеклянный тамбур под красным козырьком, велопаркинг и круглый фонарь-шар!
        const shimmer = (t * 0.7) % 1;
        const glowPulse = 0.85 + 0.15 * Math.sin(t * 3.2);
        const Oc = "#4a4035";
        const Oo = "#5c250b";

        // Подложка: асфальт справа (у входа) и зелёный газон слева (летом БЕЗ снега!)
        if (isWinter) {
          px(-48, -1, 94, 5, "#b7c9e0");
          px(-46, -1, 90, 3, "#dce8f7");
        } else {
          px(-47, -1, 56, 4, "#599442");
          px(-46, -1, 54, 2, "#6eb050");
          px(9, -1, 37, 4, "#4b5059");
          px(10, -1, 35, 1, "#636973");
        }

        // 1. 3/4 плоская кровля основного 2-этажного корпуса (-43..+20)
        if (PK) {
          PK.flatRoof(ctx, x - 43 * s, y - 42 * s, 63 * s, 8 * s, {
            out: Oc,
            parapet: "#e8dfc2",
            deck: "#585d68",
          }, s, isWinter);
        } else {
          px(-43, -42, 63, 8, "#585d68");
        }
        // Блок вентиляции на крыше
        px(-31, -43, 8, 4, "#4a4e57");
        px(-30, -42, 6, 2, "#7f8694");

        // 2. Левое кремово-бежевое крыло (-43..-10)
        px(-43, -34, 34, 34, Oc);
        px(-42, -33, 32, 32, "#d8cfa8");
        px(-42, -33, 32, 2, "#b8af88"); // тень под красным фризом
        for (let sx = -36; sx <= -14; sx += 6) px(sx, -31, 1, 27, "#c2b891");
        px(-42, -16, 32, 1, "#c2b891");
        px(-42, -4, 32, 3, "#545861"); // цоколь
        // Небольшие квадратные окна сверху
        [-38, -28, -18].forEach((wx, i) => {
          px(wx, -26, 6, 6, "#4a463d");
          px(wx + 1, -25, 4, 4, i === 1 ? "#ffe28a" : "#6c96b3");
          px(wx + 1, -25, 2, 2, i === 1 ? "#fff8d6" : "#a4cce6");
          px(wx + 3, -25, 1, 4, "#eef2f6");
        });
        // Серая служебная дверь снизу + СИНИЙ ДОМОВОЙ ЗНАК «42А»!
        px(-37, -11, 7, 10, "#3a3e47");
        px(-36, -10, 5, 9, "#6c727d");
        px(-35, -9, 3, 4, "#858d99");
        px(-26, -13, 9, 5, "#153d7a");
        px(-25, -12, 7, 3, "#1e5cb3");
        // Пиксельная надпись «42А»
        px(-24, -11, 1, 2, "#ffffff");
        px(-22, -11, 2, 1, "#ffffff");
        px(-21, -10, 1, 1, "#ffffff");
        px(-19, -11, 1, 2, "#ffffff");

        // 3. Правое ЯРКО-ОРАНЖЕВОЕ крыло из гофрированного сайдинга (-10..+20)
        px(-10, -34, 30, 34, Oo);
        px(-9, -33, 28, 32, "#e3641e");
        // Рельеф вертикального сайдинга
        for (let sx = -7; sx <= 17; sx += 3) {
          px(sx, -31, 1, 27, "#c75114");
          px(sx + 1, -31, 1, 27, "#f07b35");
        }
        px(-9, -4, 28, 3, "#494d57");
        // 2 широких горизонтальных голубоватых окна тренажёрного зала на 2-м этаже!
        [[-7, -26], [6, -26]].forEach(([wx, wy]) => {
          px(wx, wy, 11, 7, "#4d2712");
          px(wx + 1, wy + 1, 9, 5, "#6f9ab5");
          px(wx + 1, wy + 1, 9, 2, "#97bfd9");
          px(wx + 2, wy + 4, 3, 2, "#ffe28a"); // тёплый отсвет зала
          px(wx + 5, wy + 1, 1, 5, "#424a57");
        });
        // Нижний ряд окон / панелей
        px(-5, -13, 6, 7, "#3e4450");
        px(-4, -12, 4, 5, "#6c96b3");
        px(6, -13, 6, 7, "#3e4450");
        px(7, -12, 4, 5, "#6c96b3");

        // 4. Непрерывный КРАСНЫЙ верхний фриз «фитнес-клуб» + спортивные иконки!
        px(-43, -35, 63, 5, "#45151e");
        px(-42, -34, 61, 3, "#bd282e");
        px(-42, -34, 61, 1, "#e04148");
        // Белая пиксельная надпись «фитнес-клуб» и спортивные пиктограммы
        for (let li = 0; li < 9; li++) {
          px(-36 + li * 3, -33, 2, 1, "#fff5f5");
        }
        px(-4, -33, 2, 1, "#ffe066"); // спорт-пиктограмма 1
        px(1, -33, 2, 1, "#ffffff");  // спорт-пиктограмма 2
        px(6, -33, 2, 1, "#ffe066");  // спорт-пиктограмма 3
        px(11, -33, 2, 1, "#ffffff");

        // 5. Более высокая КРЕМОВАЯ УГЛОВАЯ БАШНЯ справа (+19..+42)
        if (PK) {
          PK.flatRoof(ctx, x + 19 * s, y - 52 * s, 23 * s, 8 * s, {
            out: Oc,
            parapet: "#ebe3c8",
            deck: "#585d68",
          }, s, isWinter);
        } else {
          px(19, -52, 23, 8, "#585d68");
        }
        px(19, -45, 23, 45, Oc);
        px(20, -44, 21, 43, "#dcd3a8");
        px(38, -44, 3, 43, "#b8af88"); // правая теневая грань башни
        // Красный блок логотипа «Астрон» наверху башни!
        px(20, -43, 21, 6, "#8f1c22");
        px(20, -42, 21, 4, "#bd282e");
        px(20, -42, 21, 1, "#e04148");
        // Пиксельный белый логотип «Астрон»
        for (let ai = 0; ai < 6; ai++) {
          px(22 + ai * 3, -41, 2, 2, "#ffffff");
        }
        // Вертикальная полоса голубого витражного стекла + бегущий блик
        px(24, -35, 11, 24, "#3b4857");
        px(25, -34, 9, 22, "#5b89a8");
        px(26, -33, 7, 20, "#79a4bf");
        const glintY = Math.round(-33 + shimmer * 16);
        px(26, glintY, 7, 2, "#d8f2ff");
        px(24, -27, 11, 1, "#455261");
        px(24, -20, 11, 1, "#455261");
        px(29, -35, 1, 24, "#455261");

        // 6. Выступающий СТЕКЛЯННЫЙ ТАМБУР под толстым КРАСНЫМ КОЗЫРЬКОМ с лампами!
        px(20, -14, 19, 4, "#45151e");
        px(21, -13, 17, 2, "#bd282e");
        px(21, -13, 17, 1, "#e6454c");
        // Круглые белые лампы снизу козырька
        px(23, -11, 2, 1, "#fff6cc");
        px(29, -11, 2, 1, "#fff6cc");
        px(35, -11, 2, 1, "#fff6cc");
        // Серая алюминиевая рама + стеклянные двери + тёплый свет внутри
        px(22, -10, 15, 11, "#5c626b");
        px(23, -9, 13, 9, "#8f969e");
        px(24, -8, 5, 8, glowPulse > 0.9 ? "#fff0b5" : "#ffd97d");
        px(30, -8, 5, 8, glowPulse > 0.9 ? "#fff0b5" : "#ffd97d");
        px(25, -7, 2, 3, "#ffffff");
        px(31, -7, 2, 3, "#ffffff");
        px(21, 0, 17, 2, "#8f959e"); // порог
        // Серая урна у входа
        px(38, -5, 3, 5, "#464b54");
        px(38, -5, 3, 1, "#7b828f");

        // 7. Чёрный волнообразный велопаркинг, низкий заборчик, зелень и круглый фонарь-шар!
        for (let bx = 4; bx <= 15; bx += 4) {
          px(bx, -3, 3, 1, "#252930");
          px(bx, -2, 1, 3, "#252930");
          px(bx + 2, -2, 1, 3, "#252930");
        }
        // Низкий чёрный заборчик вдоль газона
        px(-44, -2, 46, 1, "#2a2e38");
        for (let fx = -43; fx <= 1; fx += 6) px(fx, -4, 1, 4, "#363b47");
        // Молодые зелёные кустики/деревца на газоне (без снега летом!)
        [-34, -14].forEach((tx) => {
          drawPixelOval(px, tx, -4, 4, 3, isWinter ? "#214d3d" : "#256634");
          drawPixelOval(px, tx, -5, 3, 2, isWinter ? "#387860" : "#4ea346");
          if (isWinter) px(tx - 2, -7, 5, 2, "#eef6ff");
          else px(tx - 1, -6, 2, 1, "#82cc58");
        });
        // Круглый белый фонарь-шар (как на astron_out_1..2.png!)
        px(-47, -14, 1, 14, "#353a45");
        px(-48, -1, 3, 2, "#353a45");
        px(-49, -18, 5, 5, "rgba(255, 245, 196, 0.25)");
        px(-48, -17, 3, 3, "#fff9e0");
        px(-47, -16, 1, 1, "#ffffff");
        break;
      }

      case "newyear_tree": {
        // Пышная 16-битная новогодняя ёлка с органичными ветками, гирляндой, звездой и подарками!
        drawPixelOval(px, 0, 2, 19, 4, "rgba(22, 36, 68, 0.28)");
        px(-4, -5, 8, 7, "#1e120d");
        px(-3, -5, 6, 6, "#573726");
        px(-1, -4, 2, 5, "#754c36");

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
            px(-w - 1, ry, w * 2 + 2, 1, "#0f241b");
            px(-w, ry, w * 2, 1, row < 2 ? "#16402d" : row < 5 ? "#1f5c40" : "#2f7d58");
          }
          px(-tr.hw + 1, tr.ty + 1, 2, 1, "#16402d");
          px(tr.hw - 3, tr.ty + 1, 2, 1, "#16402d");
          px(-tr.hw + 2, tr.ty - tr.h + 2, Math.max(2, Math.floor(tr.hw * 0.45)), 1, "#e8f3ff");
          px(Math.floor(tr.hw * 0.4), tr.ty - tr.h + 2, Math.max(2, Math.floor(tr.hw * 0.45)), 1, "#e8f3ff");
        });

        const starGlow = Math.sin(t * 5) > 0;
        drawPixelDitherHalo(px, 0, -47, 7, 7, "rgba(255, 224, 102, 0.25)", "rgba(255, 210, 90, 0.18)");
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

        px(-16, -4, 7, 6, "#141822"); px(-15, -3, 5, 4, "#ff4d6d"); px(-13, -3, 1, 4, "#ffe066"); px(-14, -5, 3, 1, "#ffe066");
        px(9, -4, 7, 6, "#141822"); px(10, -3, 5, 4, "#4fa8eb"); px(12, -3, 1, 4, "#ffffff"); px(11, -5, 3, 1, "#ffffff");
        px(-6, -3, 6, 5, "#141822"); px(-5, -2, 4, 3, "#f2c54b"); px(-4, -2, 2, 3, "#ff4d6d");
        break;
      }

      case "dasha_house": {
        // ДОМ ДАШИ — ул. Мира, 18 (3/4 Stardew Valley по Яндекс-панорамам 2026 + фото двора!)
        // 1 этаж: тёмно-серый кирпич с 2 жёлтыми полосами; 2 этаж + пилястры подъездов: терракотовый кирпич;
        // 3–5 этажи: бледно-жёлтый силикатный кирпич; 6 этаж: бордовая мансарда с окошками и трубами;
        // бордовые козырьки над подъездами, белые водостоки, БЕЗ снега осенью!
        const Ob = "#453318";
        const Om = "#3d141c";

        // Подложка у дома: осенний газон + асфальтовая отмостка (или сугробы только зимой)
        if (isWinter) {
          px(-53, -1, 104, 4, "#c2d6f0");
          px(-50, -2, 28, 2, "#eef6ff");
          px(14, -2, 28, 2, "#eef6ff");
        } else {
          px(-53, -1, 104, 3, "#545861"); // отмостка
          px(-52, 1, 102, 2, isAutumn ? "#96723b" : "#5a8c40");
          if (isAutumn) {
            // Опавшие осенние листья у подъезда!
            [-42, -26, 12, 28, 41].forEach((lx, i) => {
              px(lx, 1, 3, 1, i % 2 === 0 ? "#d6702b" : "#e8b238");
            });
          }
        }

        // 1. Высокая угловая 8-этажная секция в глубине справа (+26..+49, высота до -53 чтобы не лезть на вывеску)
        px(26, -52, 23, 52, Ob);
        px(27, -3, 21, 2, "#2e2624");
        px(27, -10, 21, 7, "#5a6169");
        px(27, -8, 21, 1, "#c9a64d");
        px(27, -5, 21, 1, "#c9a64d");
        px(27, -17, 21, 7, "#bd634c");
        px(27, -45, 21, 28, "#cfa952");
        for (let ky = -43; ky <= -19; ky += 3) px(27, ky, 21, 1, "rgba(140, 102, 36, 0.25)");
        // Бордовая мансарда угловой секции (3/4)
        px(25, -53, 25, 8, Om);
        px(26, -52, 23, 6, "#7d2934");
        px(26, -52, 23, 2, "#9e3846");
        if (isWinter) px(26, -54, 23, 2, "#eef6ff");
        for (let wy = -49; wy <= -14; wy += 7) {
          [29, 36, 42].forEach((wx) => {
            const lit = (wx + wy) % 3 !== 0;
            px(wx, wy, 4, 4, "#3b352c");
            px(wx + 1, wy + 1, 2, 2, lit ? "#ffe28a" : "#6088ad");
          });
        }

        // 2. Основной 6-этажный кирпичный корпус ул. Мира, 18 (-51..+38)
        px(-51, -46, 89, 46, Ob);
        // Тёмно-коричневый цоколь
        px(-50, -3, 87, 2, "#2e2624");
        // 1-й этаж: тёмно-серый кирпич с 2 тонкими жёлтыми полосами и светлым пояском!
        px(-50, -11, 87, 8, "#5a6169");
        px(-50, -9, 87, 1, "#484e57");
        px(-50, -8, 87, 1, "#c9a64d");
        px(-50, -5, 87, 1, "#c9a64d");
        px(-50, -12, 87, 1, "#efe6d2");
        // 2-й этаж: тёплый терракотово-лососёвый кирпич
        px(-50, -18, 87, 6, "#bd634c");
        px(-50, -18, 87, 1, "#d67d65");
        px(-50, -13, 87, 1, "#964a37");
        // 3–5-й этажи: бледно-жёлтый силикатный кирпич с фактурной кладкой
        px(-50, -38, 87, 20, "#d4b35d");
        px(-50, -38, 87, 2, "#b5903e"); // тень под карнизом мансарды 3/4!
        for (let ky = -36; ky <= -20; ky += 3) {
          px(-50, ky, 87, 1, "rgba(148, 110, 38, 0.28)");
          for (let kx = -48 + (ky % 2) * 3; kx <= 34; kx += 7) {
            px(kx, ky + 1, 2, 1, "#e3c778");
          }
        }

        // 3. 3/4 БОРДОВАЯ МАНСАРДА (6-й этаж) со скатом, фальцем, ограждением и трубами!
        px(-52, -48, 91, 10, Om);
        px(-51, -47, 89, 8, "#7d2934");
        px(-51, -47, 89, 2, "#a33c4c"); // светлый верхний скат 3/4
        px(-51, -40, 89, 1, "#5c1b24"); // нижняя кромка карниза
        // Вертикальные металлические фальцы мансарды
        for (let rx = -48; rx <= 35; rx += 5) {
          px(rx, -46, 1, 6, "#661e28");
        }
        // Металлическое кровельное ограждение сверху
        px(-50, -50, 87, 1, "#666e7d");
        for (let rx = -49; rx <= 35; rx += 5) px(rx, -49, 1, 2, "#4f5663");
        if (isWinter) {
          px(-52, -49, 91, 2, "#eef6ff");
          px(-50, -50, 87, 1, "#ffffff");
        }

        // 4. Три вертикальные ТЕРРАКОТОВЫЕ пилястры подъездов + кирпичные трубы + белые водостоки!
        [-31, -5, 21].forEach((pxX) => {
          px(pxX, -47, 8, 44, "#9e4d39");
          px(pxX + 1, -47, 6, 44, "#bd634c");
          // Кирпичная труба на крыше
          px(pxX + 1, -53, 6, 5, "#4f3a1b");
          px(pxX + 2, -52, 4, 4, "#cfa952");
          px(pxX + 1, -54, 6, 2, "#7d2934");
          if (isWinter) px(pxX + 1, -55, 6, 1, "#ffffff");
          // Узкие подъездные окна в пилястре
          for (let sy = -44; sy <= -16; sy += 7) {
            px(pxX + 2, sy, 4, 4, "#382c26");
            px(pxX + 3, sy + 1, 2, 2, "#ffe082");
          }
          // Длинная белая водосточная труба рядом (как на dasha_1..3.png!)
          px(pxX - 1, -46, 1, 44, "#eef4fa");
          px(pxX - 2, -46, 1, 44, "rgba(65, 50, 35, 0.28)");
        });

        // 5. Белые пластиковые окна квартир (мансардные дормеры + 3–5 этажи + 1–2 этажи)
        const winXs = [-46, -39, -21, -13, 5, 13, 30];
        const floorsY = [-45, -36, -29, -23, -17, -10];
        floorsY.forEach((wy, fi) => {
          winXs.forEach((wx, wi) => {
            const lit = (fi + wi) % 3 !== 1;
            const isDormer = fi === 0;
            if (isDormer) {
              // Белое мансардное окошко-дормер с мини-козырьком
              px(wx - 1, wy - 1, 7, 1, "#eef4fa");
            }
            px(wx, wy, 5, 5, "#423a31");
            px(wx + 1, wy + 1, 3, 3, lit ? "#ffe28a" : "#5e87ad");
            px(wx + 2, wy + 1, 1, 3, "#f2f6fc"); // белый переплёт
            px(wx, wy + 4, 5, 1, "#eef4fa");     // белый подоконник
            // Тёплый огонёк-сердечко в окне Даши!
            if (fi === 2 && wi === 4) {
              px(wx + 1, wy + 1, 3, 3, "#ffeb99");
              px(wx + 2, wy + 2, 1, 1, "#ff4d6d");
            }
          });
        });

        // 6. Тёмно-бордовые козырьки подъездов + главный подъезд Даши с табличкой «18»!
        [-31, 21].forEach((ex) => {
          px(ex - 2, -9, 12, 3, Om);
          px(ex - 1, -8, 10, 1, "#8c2b38");
          if (isWinter) px(ex - 2, -10, 12, 1, "#ffffff");
          px(ex + 1, -6, 6, 6, "#2c313b");
          px(ex + 2, -5, 4, 5, "#484f5e");
        });

        // Центральный подъезд №2 Даши (-5)
        drawPixelDitherHalo(px, -1, -4, 10, 6, "rgba(255, 224, 130, 0.24)", "rgba(255, 195, 95, 0.14)");
        px(-8, -10, 14, 3, Om);
        px(-7, -9, 12, 1, "#9c3240");
        if (isWinter) px(-8, -11, 14, 1, "#ffffff");
        px(-5, -7, 8, 7, "#242830");
        px(-4, -6, 6, 6, "#464d5c");
        px(-1, -5, 2, 4, "#ffe28a"); // тёплое стекло двери
        // Синяя табличка подъезда «2» над средним подъездом
        px(-4, -14, 6, 4, "#153d7a");
        px(-3, -13, 4, 2, "#1e5cb3");
        px(-2, -13, 2, 1, "#ffffff");
        px(-1, -12, 1, 1, "#ffffff");
        px(-2, -11, 2, 1, "#ffffff");

        // Уютный дымок из центральной трубы
        const puff = Math.floor((t * 6) % 6);
        px(-2 + puff * 0.4, -56 - puff, 2, 2, "rgba(245, 240, 232, 0.58)");
        break;
      }

      case "kb_shop": {
        // «КРАСНОЕ&БЕЛОЕ», бульвар 75-летия Победы, 7А (по панораме Яндекса 2026!)
        // Одноэтажная пристройка у подножия 16-этажки: оранжевый фасадный пояс, серый портал с объёмными
        // буквами (текст — CrispText), белые витражи с тёмным стеклом, крыльцо из тёмной плитки,
        // ступеньки с жёлтой полосой, чёрные перила, пандус справа и соседняя аптека.
        const O = "#2a2624";
        if (PK) PK.shadowEllipse(ctx, x, y + 2 * s, 48, 5, s, 0.24);

        // Асфальт и бордюр перед магазином
        px(-48, -1, 96, 4, "#686a66");
        px(-48, -1, 96, 1, "#8a8c86");
        px(-30, 2, 4, 1, "#dcdcd6");
        px(26, 2, 4, 1, "#dcdcd6");

        // ===== 16-этажка «Ясной поляны» над пристройкой (видны 4 нижних этажа) =====
        const towerTop = -70;
        px(-45, towerTop - 1, 90, 46, O);
        px(-44, towerTop, 88, 44, "#e2e3de");
        // Тёмно-шоколадный кант сверху (дальше дом уходит вверх)
        px(-44, towerTop, 88, 2, "#5e463b");
        for (let f = 0; f < 4; f++) {
          const fy = towerTop + 3 + f * 10;
          const topFloor = f === 0;
          for (let b = 0; b < 8; b++) {
            const bx = -43 + b * 11;
            if (b % 2 === 0) {
              // Остеклённая лоджия: белые рамы, оливковое (сверху — синее) стекло
              px(bx, fy, 10, 9, "#efefef");
              px(bx + 1, fy + 1, 8, 4, topFloor ? "#33579e" : "#8e9640");
              px(bx + 1, fy + 1, 8, 1, topFloor ? "#5a7cc0" : "#a5a84a");
              px(bx + 1, fy + 6, 8, 2, "#d6d7d0");
              px(bx + 4, fy + 1, 1, 4, "#efefef");
            } else {
              // Терракотовая кирпичная вставка с окном
              px(bx, fy, 10, 9, "#b86a42");
              px(bx, fy + 8, 10, 1, "#a85d38");
              px(bx + 3, fy + 2, 4, 5, "#efefef");
              px(bx + 4, fy + 3, 2, 3, "#2b3a4c");
            }
          }
        }
        // Правый коричневый вертикальный кант и тень выступающего левого крыла
        px(40, towerTop + 2, 4, 42, "#5e463b");
        px(-22, towerTop + 2, 1, 42, "rgba(40, 30, 26, 0.35)");
        // Светло-серый пояс над пристройкой (уровень 2-го этажа)
        px(-44, -28, 88, 2, "#9fa4a8");

        // ===== Торговая пристройка =====
        px(-45, -26, 90, 26, O);
        // Ярко-оранжевый композитный пояс
        px(-44, -25, 88, 7, "#e8530e");
        px(-44, -25, 88, 1, "#ff7a3a");
        px(-44, -19, 88, 1, "#b8410a");
        for (let sx = -40; sx < 44; sx += 8) px(sx, -24, 1, 5, "#d24a0c");
        // Витражи: тёмное стекло в белой расстекловке, 3 ряда
        px(-44, -18, 88, 15, "#eaece8");
        for (let vx = -43; vx < 43; vx += 6) {
          px(vx, -17, 5, 2, "#252b30");
          px(vx, -14, 5, 6, "#1b2024");
          px(vx, -7, 5, 3, "#1f252a");
          px(vx + 1, -14, 1, 4, "rgba(150, 175, 200, 0.28)");
        }
        // Тёмно-коричневый цоколь справа
        px(12, -4, 32, 3, "#4b352d");

        // Аптека справа: зелёный крест и белые буквы-штрихи на оранжевом поясе, синяя адресная табличка
        px(22, -24, 3, 5, "#2fa84f");
        px(21, -23, 5, 3, "#2fa84f");
        px(27, -23, 8, 1, "#ffffff");
        px(27, -21, 6, 1, "#ffffff");
        px(37, -24, 6, 3, "#1f5499");
        px(38, -23, 4, 1, "#ffffff");

        // Белый короб кондиционера слева
        px(-42, -11, 6, 8, "#d9dcdf");
        px(-41, -10, 4, 6, "#b9bdc2");

        // Тёмное плиточное крыльцо с кирпичными сколами
        px(-24, -4, 40, 4, "#2c3034");
        px(-24, -4, 40, 1, "#4a5056");
        for (let tx = -22; tx < 16; tx += 5) px(tx, -3, 1, 3, "#363b40");
        px(-14, -4, 2, 1, "#9e4a35");
        px(6, -4, 1, 1, "#9e4a35");
        // Ступеньки слева + жёлтая тактильная полоса
        px(-30, -3, 6, 3, "#3a3f44");
        px(-28, -2, 4, 2, "#4a5056");
        px(-30, 0, 6, 1, "#e0b822");
        // Пандус справа (тёмная плита по диагонали)
        for (let r = 0; r < 24; r++) px(16 + r, -4 + Math.floor(r / 6), 1, 4 - Math.floor(r / 6), "#30353a");

        // ===== Серый портал входа (выше оранжевого пояса) =====
        px(-17, -31, 30, 30, O);
        px(-16, -30, 28, 8, "#8d9196");
        px(-16, -30, 28, 1, "#a5a9ae");
        px(-16, -23, 28, 1, "#6e7277");
        // Колонны портала
        px(-16, -22, 3, 19, "#8d9196");
        px(-15, -22, 1, 19, "#a5a9ae");
        px(9, -22, 3, 19, "#8d9196");
        px(11, -22, 1, 19, "#6e7277");
        // Ниша под порталом + светодиодная лампа
        px(-13, -22, 22, 2, "#6e7277");
        px(-11, -21, 8, 1, "#f4fbff");
        // Белая стеклянная дверь «К&Б» с красной круглой наклейкой
        px(-11, -19, 9, 16, "#eaece8");
        px(-10, -18, 3, 14, "#1b2024");
        px(-6, -18, 3, 14, "#1b2024");
        px(-10, -11, 7, 1, "#eaece8");
        px(-10, -7, 2, 2, "#d62323");
        px(-2, -14, 2, 2, "#d62323");
        // Соседняя тёмная дверь аптеки с табличкой «ВХОД» и оранжевыми флагами
        px(0, -21, 8, 2, "#2a2d30");
        px(1, -20, 6, 1, "#c9ccd0");
        px(0, -19, 8, 16, "#2a2d30");
        px(1, -18, 6, 14, "#3a4248");
        px(3, -14, 2, 2, "#f28a2e");
        px(-1, -16, 1, 12, "#e8530e");
        px(-2, -16, 1, 5, "#e8530e");
        px(8, -16, 1, 12, "#e8530e");
        px(9, -16, 1, 5, "#e8530e");

        // Чёрные трубчатые перила: вдоль крыльца, по ступенькам и по пандусу
        px(-24, -9, 40, 1, "#1e2022");
        for (let rx = -24; rx <= 15; rx += 3) px(rx, -9, 1, 5, "#1e2022");
        for (let r = 0; r < 6; r++) px(-30 + r, -6 - Math.floor(r / 2), 1, 1, "#1e2022");
        px(-30, -6, 1, 4, "#1e2022");
        for (let r = 0; r < 26; r++) px(16 + r, -9 + Math.floor(r / 6), 1, 1, "#1e2022");
        for (let r = 0; r < 26; r += 4) px(16 + r, -9 + Math.floor(r / 6), 1, 4, "#1e2022");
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
    const O = "#120e16";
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

  function getPortraitCanvas(who, expr, winter) {
    const e = expr || "happy";
    const key = `p_${who}_${e}_${winter ? "w" : "n"}`;
    if (portraitCache.has(key)) return portraitCache.get(key);
    const c = buildPortraitCanvas(who, e, !!winter);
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
    const key = `pu_${who}_${e}_${winter ? "w" : "n"}`;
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
    // Реальные сухие пешеходные фонтаны Бульвара 75-летия Победы (park_3.png)!
    const px = pxHelper(ctx, x, y, s);
    // Серо-терракотовая плиточная площадка
    px(-34, -14, 68, 28, "#6f7480");
    px(-33, -13, 66, 26, "#b8bcc4");
    px(-31, -11, 62, 22, "#c8ccd4");
    // Две тёмные решётки фонтанов слева и справа
    [-24, 8].forEach((gx) => {
      px(gx, -7, 16, 14, "#3b424d");
      px(gx + 1, -6, 14, 12, "#4f5b6b");
      // Водные лужицы и брызги
      for (let i = 0; i < 4; i++) {
        const jx = gx + 2 + i * 4;
        const h = 6 + Math.round(Math.abs(Math.sin((t || 0) * 5.2 + i * 1.3 + gx)) * 8);
        px(jx, -h, 2, h + 1, "#9ee6ff");
        px(jx, -h - 1, 2, 2, "#ffffff");
        px(jx - 1, 1, 4, 2, "#6ec6eb");
      }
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
    // Реальный фасад ЖК «Ясная поляна» (polyana_1..3.png, park_1.png):
    // белый силикатный кирпич + оранжевые/коричневые панели, синие застеклённые балконы,
    // ярко-оранжевый торговый цоколь, красная входная арка «Ясная поляна» и розовая лавочка с двумя сердечками!
    const PK = window.PixelKit;
    const step = Math.max(1, Math.round(s));
    const bx = Math.round(x / step) * step;
    const by = Math.round(y / step) * step;
    const px = pxHelper(ctx, bx, by, step);
    const v = variant || 0;
    const floors = v === 1 ? 4 : 3;
    const bodyH = floors * 11 + 8;
    const topY = -12 - bodyH;

    drawPixelOval(px, 2, 2, 34, 6, "rgba(30, 20, 40, 0.24)");

    // Основной многоэтажный корпус из белого, оранжевого и коричневого кирпича
    if (PK) {
      PK.brickWall(ctx, bx - 29 * step, by + topY * step, 58 * step, bodyH * step, {
        base: "#ece7dd",
        shade: "#d1cbc0",
        hi: "#faf7f0",
        mortar: "#bab4a8",
      }, step);
      // Оранжевые и коричневые кирпичные вертикальные полосы (как на park_1.png / polyana_1.png!)
      const sideCol = v === 2
        ? { base: "#96745a", shade: "#755842", hi: "#b38e70", mortar: "#5c4331" }
        : { base: "#df7c3d", shade: "#bd6028", hi: "#f0995b", mortar: "#9e4d1e" };
      PK.brickWall(ctx, bx - 27 * step, by + (topY + 2) * step, 14 * step, (bodyH - 4) * step, sideCol, step);
      PK.brickWall(ctx, bx + 13 * step, by + (topY + 2) * step, 14 * step, (bodyH - 4) * step, sideCol, step);
      // Коричневый декоративный пояс над торговым цоколем
      px(-29, -16, 58, 3, "#8a6d56");
      PK.flatRoof(ctx, bx - 30 * step, by + (topY - 7) * step, 60 * step, 8 * step, {
        out: "#453a32",
        parapet: "#ded8cc",
        deck: "#757a85",
      }, step, false);
    }
    px(-30, topY, 1, -topY + 1, "#453a32");
    px(29, topY, 1, -topY + 1, "#453a32");

    // Синие застеклённые балконы в центре и окна по бокам
    for (let fl = 0; fl < floors; fl++) {
      const fy = topY + 4 + fl * 11;
      px(-10, fy, 20, 8, "#314259");
      px(-9, fy + 1, 18, 6, "#5c8ec4");
      px(-9, fy + 1, 18, 2, "#a6cff5");
      px(-3, fy + 1, 1, 6, "#eef2f7");
      px(3, fy + 1, 1, 6, "#eef2f7");
      if (PK) {
        PK.window(ctx, bx - 23 * step, by + fy * step, 7 * step, 7 * step, {}, step);
        PK.window(ctx, bx + 16 * step, by + fy * step, 7 * step, 7 * step, {}, step);
      }
    }

    // Длинный ярко-оранжевый торговый 1-й этаж с тёмными витражами (polyana_1.png!)
    px(-33, -13, 66, 14, "#59220a");
    px(-32, -12, 64, 4, "#ef5b1c");
    px(-32, -12, 64, 1, "#ff874d");
    px(-32, -8, 64, 8, "#292d36");
    for (let wx = -29; wx <= 24; wx += 8) {
      px(wx, -7, 6, 5, "#425266");
      px(wx, -7, 6, 1, "#82a0bd");
    }

    if (v === 0) {
      // Красная входная арка «ЯСНАЯ ПОЛЯНА» + розовая лавочка с двумя сердечками (polyana_1.png!)
      px(-7, -14, 14, 15, "#59161a");
      px(-6, -13, 12, 5, "#db2b30");
      px(-4, -11, 8, 1, "#ffffff");
      px(-5, -8, 10, 9, "#e8edf2");
      px(-4, -7, 8, 7, "#658ca8");
      px(-21, 2, 14, 4, "#5e2538");
      px(-20, 3, 12, 2, "#f2a0b5");
      px(-20, 0, 4, 3, "#ff82a3");
      px(-13, 0, 4, 3, "#ff82a3");
    }
  }

  function drawBoulevardBench(ctx, x, y, s) {
    // Оранжевая деревянная лавочка на тёмной металлической раме (Бульвар 75-летия Победы, park_1..4.png!)
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 15, 3, "rgba(30, 20, 40, 0.24)");
    // Металлические тёмные ножки и подлокотники
    px(-13, -6, 3, 8, "#262a33");
    px(10, -6, 3, 8, "#262a33");
    px(-12, -5, 1, 6, "#464d5c");
    px(11, -5, 1, 6, "#464d5c");
    // Оранжевые деревянные рейки спинки
    px(-12, -10, 24, 5, "#592b0e");
    px(-11, -9, 22, 3, "#d97530");
    px(-11, -9, 22, 1, "#f59d56");
    // Оранжевое сиденье
    px(-13, -4, 26, 4, "#592b0e");
    px(-12, -3, 24, 2, "#e3823b");
    px(-12, -3, 24, 1, "#f7ae6d");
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
    px(-6, -11 + hop, 8, 7, "#141219");
    px(-5, -10 + hop, 6, 5, "#23202b");
    px(-7, -9 + hop, 2, 3, "#1a1820"); // висячее левое ушко
    px(1, -9 + hop, 2, 3, "#1a1820");  // висячее правое ушко
    // Бровки и мордочка-подпал
    px(-4, -9 + hop, 1, 1, "#c98852");
    px(-1, -9 + hop, 1, 1, "#c98852");
    px(-4, -6 + hop, 4, 2, "#c98852");
    px(-3, -6 + hop, 2, 1, "#141219"); // носик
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
    // Детская площадка из парка (park_3.png): синий домик-горка и зелёные качели
    const px = pxHelper(ctx, x, y, s);
    drawPixelOval(px, 0, 2, 24, 5, "rgba(30, 20, 40, 0.2)");
    // Резиновое покрытие площадки
    px(-22, -4, 44, 10, "#9e5e46");
    px(-21, -3, 42, 8, "#b87458");
    // Деревянный домик с синей крышей и горкой
    px(-16, -16, 12, 14, "#4a2c18");
    px(-15, -15, 10, 12, "#b57845");
    px(-18, -22, 16, 7, "#1e3663");
    px(-17, -21, 14, 5, "#3868b8");
    px(-15, -22, 10, 2, "#5c92e0");
    // Горка справа от домика
    for (let i = 0; i < 8; i++) {
      px(-4 + i, -11 + i, 3, 2, "#e8982c");
    }
    // Зелёные качели справа
    const sw = Math.round(Math.sin((t || 0) * 2.8));
    px(7, -20, 2, 20, "#1f5429");
    px(18, -20, 2, 20, "#1f5429");
    px(6, -21, 15, 2, "#2e7d3c");
    px(11, -19, 1, 11, "#2b303a");
    px(15, -19, 1, 11, "#2b303a");
    px(10 + sw, -8, 7, 2, "#f2c94c");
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

  window.PixelSprites = {
    drawCharacter,
    getCoupleDataURL,
    drawPortrait,
    getPortraitDataURL,
    drawPixelHeart,
    drawPineTree,
    drawBirchTree,
    drawBrickNeighbor,
    drawBusStop,
    drawMarshrutka30,
    drawCar,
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
