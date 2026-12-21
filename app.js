/* ==========================================================================
   app.js - Игровой движок "ДАША  МИША - Игра о нашем 2026 • Йошкар-Ола"
   ========================================================================== */
(function () {
  "use strict";

  const STORAGE_VIEWED = "md2026_viewed_v1";
  const STORAGE_MONTH = "md2026_month_v1";
  const STORAGE_DRAFT = "md2026_draft_v4";
  const STORAGE_ACH = "md2026_ach_v1";
  const STORAGE_TRAIL = "md2026_trail_v1";
  const STORAGE_STORY = "md2026_story_v1";

  function isIosInstallRequired() {
    return Boolean(document.body && document.body.classList.contains("ios-install-required"));
  }
  const GYM_GAMES = ["bar", "kettlebell", "true_machine", "treadmill", "bench"];

  const MONTHS_SHORT = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];

  const MONTHS_GEN = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря"
  ];
  const WEEKDAYS_RU = [
    "воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"
  ];

  // География нашего мира: п.г.т. Медведево (ул. Кирова / Гимназия) → Маршрутка №30 → ул. Йывана Кырли, 42А («Астрон»)
  const WORLD = {
    w: 2280,
    h: 940,
    roadTop: 565,
    roadBottom: 725,
    stopMedvedevoX: 540,
    stopDashaX: 1140,
    stopAstronX: 1840,
  };

  const BASE_DATA = JSON.parse(JSON.stringify(window.LOVE_DATA || { meta: {}, months: [] }));
  let DATA = loadDraftOrBase();
  const previewUrls = new Map();

  const state = {
    screen: "title",
    currentMonthIdx: loadLastMonth(),
    cursorDay: 1,
    viewedIds: loadViewedSet(),
    activeMemIndex: 0,
    activeMemList: [],
    voiceMonthIdx: -1,
    voicePlaying: false,
    coupleFrame: 0,
    confetti: [],
    titleAnimId: null,
    mapAnimId: null,
    finaleAnimId: null,

    // Игровое состояние на карте Медведево → Астрон
    player: {
      x: 396,
      y: 448,
      vx: 0,
      vy: 0,
      facingLeft: false,
      dir: "down", // "down" | "up" | "left" | "right"
      walkTimer: 0,
      frame: 0,
      target: null,
      path: [],
      pendingSpot: null,
    },
    camera: { x: 0, y: 0 },
    camZoom: { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 },
    lastViewW: 0,
    lastViewH: 0,
    mapBaseVW: 0,
    mapBaseVH: 0,
    cinematic: null,
    input: { up: false, down: false, left: false, right: false, drift: false },
    debugCollisions: (() => { try { return new URLSearchParams(window.location.search).get("debug") === "1"; } catch { return false; } })(),
    nearSpot: null,
    footprints: [],
    tireTracks: [],
    interior: null,
    speechBubble: null,
    gymDone: new Set(),
    celebrateTimer: 0,
    mapSparks: [],
    schoolQuest: null,
    schoolQuestPlayed: false,
    yardQuest: null,
    yardQuestPlayed: false,
    achievements: loadAchievements(),
    achTimer: null,
    camShake: 0,
    hitstop: 0,
    damageVignette: 0,
    idleTime: 0,
    transitioning: false,
    dialogue: {
      active: false,
      who: "misha",
      expr: "happy",
      fullText: "",
      shownLen: 0,
      timer: 0,
      typeTimer: 0,
    },
    story: loadStory(),
    dialogueSeq: null,
    storyCutscene: null,
    overlayActive: false,
    joyVec: null,
    emote: null,
    actionCutscene: null,
    worldPose: null,
    carryingTreat: null,
    noticeIdx: 0,
    busDestIdx: 0,
    car: null,
    swing: null,
    gymLive: null,
    bonyaFollow: { x: null, y: null, dir: "left", moving: false, phase: 0 },
    trailCar: {
      s: null, off: 72, driving: false, col: "#c23b4a", facingLeft: false,
      dir8: 0, angle: 0, vx: 0, vy: 0, wheelPhase: 0, brake: false,
      drifting: false, driftAmount: 0, driftHold: 0, slipAngle: 0,
      lastRearL: null, lastRearR: null,
      hornPulse: 0, exhaustT: 0,
    },

    // Состояние открытого мира 2026 (Йошкар-Ола + Медведево, свободный 2D-выбор!)
    trail: {
      s: 230,
      off: 0,
      x: null,
      y: null,
      targetX: null,
      targetY: null,
      route: [],
      targetS: null,
      targetOff: null,
      waypoint: null,
      panelTab: "quests",
      pendingSit: null,
      lastBannerCh: -1,
      walkSpeed: 280,
      pendingSpot: null,
      chapter: 0,
      opened: new Set(),
      bannerActive: false,
      bannerTimer: null,
      lastRenderedChapter: -1,
      lastRenderedOpenedSize: -1,
      lastRenderedQuestSig: "",
    },

    // Состояние живой маршрутки №30 (Медведево → остановка Даши → Астрон и обратно!)
    bus: {
      active: false,
      phase: "idle", // idle | board_misha | to_dasha | pickup_dasha | to_astron | to_medvedevo
      x: 540,
      y: 616,
      facingLeft: false,
      hasMisha: false,
      hasDasha: false,
      dashaWaiting: false,
      dashaRunX: 1140,
      dashaRunY: 548,
      timer: 0,
    },
  };

  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $("screen-title"),
    map: $("screen-map"),
    calendar: $("screen-calendar"),
    finale: $("screen-finale"),
  };
  const voiceAudio = $("voice-audio");
  const memVideo = $("mem-video");

  /* ---------------------- Хранилище ---------------------- */
  function loadViewedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_VIEWED) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveViewedSet() {
    try { localStorage.setItem(STORAGE_VIEWED, JSON.stringify([...state.viewedIds])); } catch {}
  }
  function loadAchievements() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_ACH) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveAchievements() {
    try { localStorage.setItem(STORAGE_ACH, JSON.stringify([...state.achievements])); } catch {}
  }
  function loadLastMonth() {
    try {
      const n = Number(localStorage.getItem(STORAGE_MONTH));
      return Number.isInteger(n) && n >= 0 && n < 12 ? n : 0;
    } catch { return 0; }
  }
  function saveLastMonth(idx) {
    try { localStorage.setItem(STORAGE_MONTH, String(idx)); } catch {}
  }
  function loadTrailState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_TRAIL) || "null");
      if (raw && typeof raw === "object") {
        if (typeof raw.x === "number" && typeof raw.y === "number" && Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
          const TW = window.TrailWorld;
          state.trail.x = Math.max(110, Math.min((TW ? TW.W : 3840) - 110, raw.x));
          state.trail.y = Math.max(120, Math.min((TW ? TW.H : 2560) - 110, raw.y));
        }
        if (Array.isArray(raw.opened)) {
          state.trail.opened = new Set(raw.opened.filter((n) => Number.isInteger(n) && n >= 0 && n < 12));
        }
      }
    } catch {}
  }
  function saveTrailState() {
    try {
      localStorage.setItem(STORAGE_TRAIL, JSON.stringify({
        x: Math.round(state.trail.x ?? 1160),
        y: Math.round(state.trail.y ?? 640),
        s: Math.round(state.trail.s || 0),
        opened: [...state.trail.opened],
      }));
    } catch {}
  }
  function defaultStory() {
    return {
      prologue: false,
      diaryFound: false,
      febLesson: false,
      flowers: [],
      bonya: false,
      july: 0,
      bag: [],
      aug: false,
      sep: false,
      octLamps: [],
      nov: false,
      snowAngels: [],
      seenIntro: [],
    };
  }
  function loadStory() {
    const base = defaultStory();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_STORY) || "null");
      if (raw && typeof raw === "object") {
        base.prologue = Boolean(raw.prologue);
        base.febLesson = Boolean(raw.febLesson);
        base.flowers = Array.isArray(raw.flowers) ? [...new Set(raw.flowers.filter((x) => /^fl-[123]$/.test(x)))] : [];
        base.bonya = Boolean(raw.bonya);
        base.july = Number.isInteger(raw.july) && raw.july >= 0 && raw.july <= 3 ? raw.july : 0;
        base.bag = Array.isArray(raw.bag) ? raw.bag.filter((x) => typeof x === "string") : [];
        base.aug = Boolean(raw.aug);
        base.sep = Boolean(raw.sep);
        base.octLamps = Array.isArray(raw.octLamps) ? [...new Set(raw.octLamps.filter((n) => Number.isInteger(n) && n >= 0 && n < 4))] : [];
        base.nov = Boolean(raw.nov);
        if (Array.isArray(raw.completed)) {
          base.completed = raw.completed.filter((id) => GYM_GAMES.includes(id) || id === "koroleva_boss" || id === "school_bell" || id === "yard_gopniks");
        }
        if (Array.isArray(raw.snowAngels)) {
          base.snowAngels = raw.snowAngels
            .filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y))
            .slice(-24)
            .map((a) => {
              const rx = Math.round(a.x);
              const ry = Math.round(a.y);
              const hash = Math.abs((rx * 73856093) ^ (ry * 19349663));
              const variant = Number.isInteger(a.variant) && a.variant >= 0 && a.variant < 5 ? a.variant : (hash % 5);
              const mirror = (a.mirror === 0 || a.mirror === 1) ? a.mirror : ((hash >> 3) & 1);
              return {
                x: rx,
                y: ry,
                progress: Math.max(0.2, Math.min(1, Number(a.progress) || 1)),
                variant,
                mirror,
              };
            });
        }
        if (Array.isArray(raw.seenIntro)) {
          base.seenIntro = [...new Set(raw.seenIntro.filter((x) => typeof x === "string"))];
        }
        // Обратная совместимость со старыми сохранениями: если уже были открыты задания — дневник уже найден!
        const hasLegacyProgress = base.febLesson || base.flowers.length > 0 || base.bonya || base.july > 0 || base.aug || base.sep || base.octLamps.length > 0 || base.nov || (base.completed && base.completed.length > 0);
        base.diaryFound = typeof raw.diaryFound === "boolean" ? raw.diaryFound : hasLegacyProgress;
      }
    } catch {}
    return base;
  }
  function saveStory() {
    try {
      localStorage.setItem(STORAGE_STORY, JSON.stringify({ ...state.story, completed: [...state.gymDone] }));
    } catch {}
  }
  function loadDraftOrBase() {
    try {
      const raw = localStorage.getItem(STORAGE_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.meta && Array.isArray(parsed.months) && parsed.months.length === 12) {
          // Подстраховка: если старый черновик без координат Йошкар-Олы - докидываем их из BASE_DATA
          parsed.months.forEach((m, i) => {
            const b = BASE_DATA.months[i];
            if (!m.place) m.place = b.place;
            if (!m.landmark) m.landmark = b.landmark;
            if (typeof m.mapX !== "number") m.mapX = b.mapX;
            if (typeof m.mapY !== "number") m.mapY = b.mapY;
          });
          if (!Array.isArray(parsed.extraPhotos)) {
            parsed.extraPhotos = JSON.parse(JSON.stringify(BASE_DATA.extraPhotos || []));
          }
          return parsed;
        }
      }
    } catch {}
    return JSON.parse(JSON.stringify(BASE_DATA));
  }
  function saveDraft() {
    try { localStorage.setItem(STORAGE_DRAFT, JSON.stringify(DATA)); } catch {}
  }

  /* --------------------------- Хелперы --------------------------- */
  function getAllMemories() {
    const list = [];
    DATA.months.forEach((m, mi) => {
      (m.memories || []).forEach((mem) => {
        list.push({ ...mem, monthIndex: mi, monthName: m.name });
      });
    });
    return list;
  }

  function getStats() {
    const all = getAllMemories();
    const viewed = all.filter((m) => state.viewedIds.has(m.id)).length;
    return { total: all.length, viewed };
  }

  function resolveMediaSrc(src) {
    if (!src) return "";
    return previewUrls.has(src) ? previewUrls.get(src) : src;
  }

  function getMemoryThumb(mem) {
    if (!mem) return "";
    if (mem.thumb) return resolveMediaSrc(mem.thumb);
    if (mem.src && previewUrls.has(mem.src)) return previewUrls.get(mem.src);
    if (mem.src && /^media\/(photos|videos)\//i.test(mem.src)) {
      const base = mem.src.split("/").pop().replace(/\.[^.]+$/, "");
      return `media/thumbs/${base}.jpg`;
    }
    return resolveMediaSrc(mem.src);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatRuDate(monthIndex, day) {
    const year = DATA.meta.year || 2026;
    const d = new Date(year, monthIndex, day);
    return `${day} ${MONTHS_GEN[monthIndex]}, ${WEEKDAYS_RU[d.getDay()] || ""}`;
  }

  function pluralMemories(n) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return "воспоминание";
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "воспоминания";
    return "воспоминаний";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hasSavedProgress() {
    const st = state.story || {};
    return Boolean(
      st.prologue
      || st.diaryFound
      || st.febLesson
      || (Array.isArray(st.flowers) && st.flowers.length > 0)
      || st.bonya
      || st.july > 0
      || st.aug
      || st.sep
      || (Array.isArray(st.octLamps) && st.octLamps.length > 0)
      || st.nov
      || (Array.isArray(st.snowAngels) && st.snowAngels.length > 0)
      || (state.trail && state.trail.opened && state.trail.opened.size > 0)
      || (state.viewedIds && state.viewedIds.size > 0)
      || (state.gymDone && state.gymDone.size > 0)
      || (state.achievements && state.achievements.size > 0)
    );
  }

  function resetAllProgress(silent) {
    try {
      localStorage.removeItem(STORAGE_STORY);
      localStorage.removeItem(STORAGE_TRAIL);
      localStorage.removeItem(STORAGE_ACH);
      localStorage.removeItem(STORAGE_VIEWED);
      localStorage.removeItem(STORAGE_LAST_MONTH);
    } catch {}
    state.story = defaultStory();
    state.trail.opened = new Set();
    state.trail.waypoint = null;
    state.trail.x = null;
    state.trail.y = null;
    state.trail.s = 230;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.route = [];
    state.trail.pendingSpot = null;
    state.trail.pendingSit = null;
    state.viewedIds = new Set();
    state.achievements = new Set();
    state.gymDone = new Set();
    state.worldPose = null;
    state.carryingTreat = null;
    state.interior = null;
    state.cinematic = null;
    state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
    document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open");
    state.dialogueSeq = null;
    hideDialogue();
    state.trailCar.driving = false;
    state.trailCar.x = null;
    state.trailCar.y = null;
    state.trailCar.vx = 0;
    state.trailCar.vy = 0;
    state.trailCar.drifting = false;
    state.trailCar.driftAmount = 0;
    state.tireTracks = [];
    state.trailPrints = [];
    state.mapSparks = [];
    $("app").classList.remove("is-driving");
    if ($("btn-car-drift")) $("btn-car-drift").classList.add("hidden");
    saveStory();
    syncPlayerToTrail();
    saveTrailState();
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
    applyMetaUI();
    if (!silent && $("title-progress")) {
      $("title-progress").textContent = "прогресс сброшен · найди «Дневник 2026» на тропинке";
    }
  }

  function applyMetaUI() {
    $("title-left").textContent = DATA.meta.titleLeft || "Даша";
    $("title-right").textContent = DATA.meta.titleRight || "Миша";
    $("title-subtitle").textContent = DATA.meta.subtitle || "игра о нашем 2026";
    document.title = `${DATA.meta.titleLeft} и ${DATA.meta.titleRight} - Игра о нашем 2026`;
    $("letter-title").textContent = DATA.meta.finaleTitle || "С Новым 2027 годом";
    $("letter-body").textContent = DATA.meta.finaleLetter || "";
    const chNames = document.querySelector(".trail-ch-names");
    if (chNames) chNames.textContent = "Дневник 2026";

    const forceEdit = new URLSearchParams(window.location.search).get("edit") === "1";
    $("btn-open-editor").classList.toggle("hidden", !(DATA.meta.showEditorButton || forceEdit));

    const { total, viewed } = getStats();
    const hasProg = hasSavedProgress();
    const startLbl = $("btn-start-label");
    if (startLbl) startLbl.textContent = hasProg ? "Продолжить" : "Начать";
    if ($("btn-reset-progress")) {
      $("btn-reset-progress").classList.toggle("hidden", !hasProg);
    }
    if ($("reset-confirm-box")) {
      $("reset-confirm-box").classList.add("hidden");
    }
    const openedCh = (state.trail && state.trail.opened) ? state.trail.opened.size : 0;
    $("title-progress").textContent = hasProg
      ? `открыто ${viewed} из ${total} ${pluralMemories(total)} · ${openedCh} из 12 глав`
      : "для тебя, Даша · начни наше путешествие по 2026";
    $("map-progress").textContent = `${viewed}/${total}`;
  }

  /* ---------------------- Переключение экранов и переходы ---------------------- */
  function runSceneTransition(cb) {
    const tr = $("scene-transition");
    if (!tr || state.transitioning) {
      if (cb) cb();
      return;
    }
    state.transitioning = true;
    tr.classList.add("is-active");
    setTimeout(() => {
      if (cb) cb();
      requestAnimationFrame(() => {
        tr.classList.remove("is-active");
        setTimeout(() => { state.transitioning = false; }, 220);
      });
    }, 180);
  }

  function showScreen(name) {
    if (name !== "calendar") {
      stopVoice();
      stopCalWalker();
    }
    if (name !== "map") {
      hideChapterBanner();
      state.dialogueSeq = null;
      hideDialogue();
      if (window.CrispText) window.CrispText.clear();
      state.emote = null;
      if (name !== "title") Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
    }
    closeSoundSettingsPanel();
    if (typeof closeWardrobeModal === "function") closeWardrobeModal();
    if (typeof closeGameSettingsModal === "function") closeGameSettingsModal();
    clearInputs();
    state.screen = name;
    $("app").classList.toggle("on-map", name === "map");
    $("app").classList.toggle("on-trail", name === "map" && !state.interior);

    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });

    if (name === "title") {
      applyMetaUI();
      stopMapLoop();
      stopFinaleCanvas();
      startTitleCanvas();
    } else if (name === "map") {
      applyMetaUI();
      if (!state.interior) {
        syncPlayerToTrail();
        renderTrailChaptersUI(true);
        updateTrailNextButton();
      }
      updateQuestPill();
      stopTitleCanvas();
      stopFinaleCanvas();
      startMapLoop();
      if (!state.interior && !state.story.prologue && !state.dialogueSeq) {
        const dp = (window.TrailWorld && window.TrailWorld.DIARY_POS) || { x: state.player.x, y: state.player.y + 56 };
        const fx = Math.round((state.player.x + dp.x) * 0.5);
        const fy = Math.round((state.player.y + dp.y) * 0.5 - 6);
        playDialogueSeq([
          { who: "misha", text: "Даш, посмотри чуть ниже на тропинке — я оставил там кое-что для тебя", expr: "happy" },
          { who: "dasha", text: "Что там так красиво блестит на снегу?", expr: "happy" },
          { who: "misha", text: "Наш «Дневник 2026». Подними его — внутри маршрут всего нашего года", expr: "love" },
          { who: "dasha", text: "Идём! Хочу пройти с тобой каждую страницу", expr: "love" },
        ], () => {
          state.story.prologue = true;
          saveStory();
          if (!state.story.diaryFound && window.TrailWorld && window.TrailWorld.DIARY_POS) {
            const dPos = window.TrailWorld.DIARY_POS;
            pinWaypoint(dPos.x, dPos.y, "Дневник 2026", "story-diary");
          }
          updateQuestPill();
        }, {
          focus: { x: fx, y: fy, z: 1.22, zTouch: 1.12 },
        });
      }
    } else if (name === "calendar") {
      stopTitleCanvas();
      stopMapLoop();
      stopFinaleCanvas();
      renderCalendar(state.currentMonthIdx);
    } else if (name === "finale") {
      stopTitleCanvas();
      stopMapLoop();
      renderFinale();
      startFinaleCanvas();
    }
  }

  function clearInputs() {
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
    state.input.drift = false;
    const driftBtn = $("btn-car-drift");
    if (driftBtn) driftBtn.classList.remove("is-drifting");
    state.joyVec = null;
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.trail.targetS = null;
    state.trail.targetOff = null;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.route = [];
    state.trail.pendingSit = null;
    state.trail.pendingSpot = null;
    const joyEl = $("touch-dpad");
    const mcKnob = $("mc-joy-knob");
    if (joyEl) joyEl.classList.remove("is-active");
    if (mcKnob) mcKnob.style.transform = "translate3d(0px, 0px, 0)";
  }

  function resumeActiveScreenLoop() {
    if (!window.__mdBootReady || isIosInstallRequired()) return;
    clearInputs();
    if (state.screen === "title") {
      if (window._titleResize) {
        try { window._titleResize(); } catch {}
      }
      if (!state.titleAnimId) startTitleCanvas();
    } else if (state.screen === "map") {
      if (window._mapResize) {
        try { window._mapResize(); } catch {}
      }
      if (!state.mapAnimId) startMapLoop();
    } else if (state.screen === "finale") {
      if (!state.finaleAnimId) startFinaleCanvas();
    }
  }

  window.addEventListener("blur", clearInputs);
  window.addEventListener("pageshow", () => {
    resumeActiveScreenLoop();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInputs();
    else resumeActiveScreenLoop();
  });

  /* ==================== ЭКРАН 1: ЗИМНИЙ СТАРТ ==================== */
  const snowFlakes = Array.from({ length: 76 }, (_, i) => ({
    x: ((i * 137.5) % 1000) / 1000,
    y: ((i * 73.1) % 1000) / 1000,
    size: i % 5 === 0 ? 3 : 2,
    speed: 0.028 + (i % 7) * 0.008,
    drift: (i % 2 === 0 ? 1 : -1) * (0.005 + (i % 4) * 0.003),
  }));

  const stars = Array.from({ length: 64 }, (_, i) => ({
    x: ((i * 197.3) % 1000) / 1000,
    y: ((i * 89.7) % 420) / 1000,
    phase: i * 0.9,
    big: i % 9 === 0,
  }));

  const floatHearts = [];

  function pickArtPixelScale(clientH, maxArtH) {
    // Строго целочисленный масштаб: на ПК (clientH >= 540) целевая высота кадра ~270 арт-px,
    // на мобильном landscape (clientH < 540) ~182 арт-px (~1.6x крупнее открытый мир на iPhone, интерьеры остаются 1x).
    const isMobileH = clientH < 540;
    const dpr = window.devicePixelRatio || 1;
    const effDpr = isMobileH ? Math.max(dpr, 2) : dpr;
    const devH = Math.max(1, Math.round(Math.max(1, clientH) * effDpr));
    const cap = Math.max(120, maxArtH || 450);
    const targetArtH = isMobileH ? 182 : 270;
    let k = Math.max(isMobileH ? 4 : 3, Math.round(devH / targetArtH));
    while (Math.ceil(devH / k) > cap && k < 12) k++;
    return { k, effDpr };
  }

  function pickPixelScale(clientH, worldH) {
    const maxArtH = Math.floor(Math.max(240, worldH || 900) / 2);
    return pickArtPixelScale(clientH, maxArtH).k;
  }

  function startTitleCanvas() {
    if (state.titleAnimId) return;
    const canvas = $("title-canvas");
    const ctx = canvas.getContext("2d");
    const textCanvas = $("title-text-canvas");
    const textCtx = textCanvas ? textCanvas.getContext("2d") : null;
    let lastTs = performance.now();
    let elapsed = 0;

    let lastCW = 0;
    let lastCH = 0;
    let lastK = 0;
    let worldVW = 960;
    let worldVH = 540;

    function resize() {
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const worldH = window.TrailWorld ? window.TrailWorld.H : 900;
      const maxArtH = Math.floor(worldH / 2);
      const { k, effDpr } = pickArtPixelScale(ch, maxArtH);
      lastCW = cw;
      lastCH = ch;
      lastK = k;
      const artW = Math.max(180, Math.round((cw * effDpr) / k));
      const artH = Math.min(maxArtH, Math.max(120, Math.round((ch * effDpr) / k)));
      canvas.width = artW;
      canvas.height = artH;
      worldVW = artW * 2;
      worldVH = artH * 2;
      if (textCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const nw = Math.max(1, Math.round(cw * dpr));
        const nh = Math.max(1, Math.round(ch * dpr));
        if (textCanvas.width !== nw || textCanvas.height !== nh) {
          textCanvas.width = nw;
          textCanvas.height = nh;
        }
      }
    }
    resize();
    window._titleResize = resize;
    window.addEventListener("resize", resize);

    function draw(ts) {
      if (state.screen !== "title") {
        state.titleAnimId = null;
        return;
      }
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const worldH = window.TrailWorld ? window.TrailWorld.H : 900;
      const curK = pickPixelScale(ch, worldH);
      if (cw !== lastCW || ch !== lastCH || curK !== lastK) resize();
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;

      const vw = worldVW;
      const vh = worldVH;
      ctx.imageSmoothingEnabled = false;

      if (window.TrailWorld) {
        const TW = window.TrailWorld;
        const heroX = (TW.START_POS && TW.START_POS.x) || 1160;
        const heroY = (TW.START_POS && TW.START_POS.y) || 640;
        const drift = Math.sin(elapsed * 0.45) * 18;
        const baseCamX = Math.max(0, Math.min(TW.W - vw, heroX - vw * 0.25 + drift));
        const baseCamY = Math.max(0, Math.min(Math.max(0, TW.H - vh), heroY - vh * 0.56));
        const idleBob = Math.sin(elapsed * 2.8) > 0.35 ? 2 : 0;

        // Влюблённая пара стоит на заснеженной тропинке лицом друг к другу в пропорциональном масштабе sc=2
        const sc = 2;
        const mishaX = Math.round((heroX - 15 * sc) / 2) * 2;
        const dashaX = Math.round((heroX - 1 * sc) / 2) * 2;
        const charY = Math.round((heroY - 23 * sc) / 2) * 2;

        if (Math.random() < dt * 0.95) {
          floatHearts.push({
            x: heroX + (Math.random() - 0.5) * 18,
            y: charY - 4,
            vy: 20 + Math.random() * 14,
            life: 1.5,
          });
        }
        for (let i = floatHearts.length - 1; i >= 0; i--) {
          const fh = floatHearts[i];
          fh.y -= fh.vy * dt;
          fh.life -= dt;
          if (fh.life <= 0) floatHearts.splice(i, 1);
        }

        const snapCamX = Math.floor(baseCamX / 2) * 2;
        const snapCamY = Math.floor(baseCamY / 2) * 2;
        const drawTitleCouple = (c) => {
          drawPixelPad(c, heroX, heroY + 4, Math.round(13 * sc), Math.round(3.5 * sc), "rgba(22, 28, 44, 0.28)", "rgba(22, 28, 44, 0.12)");
          window.PixelSprites.drawCharacter(c, "misha", mishaX, charY - idleBob, sc, 0, "winter", false, "right");
          window.PixelSprites.drawCharacter(c, "dasha", dashaX, charY - (idleBob ? 0 : 2), sc, 0, "winter", false, "left");
          floatHearts.forEach((fh) => {
            c.save();
            c.globalAlpha = Math.max(0, Math.min(1, fh.life / 1.5));
            window.PixelSprites.drawPixelHeart(c, fh.x - 5, fh.y, 2, "#ff4d6d", "#ffd0d9");
            c.restore();
          });
        };

        const actors = [
          {
            x: heroX,
            y: heroY + 4,
            draw: drawTitleCouple,
          },
        ];

        // Прямой рендер мира и погоды в видимый #title-canvas без промежуточного off-DOM буфера!
        TW.draw(ctx, baseCamX, baseCamY, vw, vh, elapsed, {
          actors,
          openedChests: state.trail.opened,
          nextChest: 0,
          scaleX: 0.5,
          scaleY: 0.5,
        });

        ctx.save();
        ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
        ctx.imageSmoothingEnabled = false;
        TW.drawOverlay(ctx, baseCamX, baseCamY, vw, vh, elapsed, {
          nextChest: 0,
          skipVignette: true,
          skipCrispText: true,
        });
        ctx.fillStyle = "rgba(18, 22, 34, 0.34)";
        ctx.fillRect(0, 0, vw + 4, vh + 4);
        ctx.restore();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        // Имена над парой 1:1 в device pixels на #title-text-canvas (0 мыла и 0 fillText в арт-буфере!)
        if (textCanvas && textCtx) {
          textCtx.setTransform(1, 0, 0, 1, 0, 0);
          textCtx.imageSmoothingEnabled = false;
          textCtx.clearRect(0, 0, textCanvas.width, textCanvas.height);
          const kx = textCanvas.width / Math.max(1, vw);
          const ky = textCanvas.height / Math.max(1, vh);
          const fontPx = 8 * Math.max(1, Math.min(3, Math.round((8 * kx) / 8)));
          const boyText = DATA.meta.boyName || "Миша";
          const girlText = DATA.meta.girlName || "Даша";
          textCtx.font = `${fontPx}px "MinecraftPixel", monospace`;
          const wBoy = textCtx.measureText(boyText).width;
          const wGirl = textCtx.measureText(girlText).width;
          let bx = (mishaX + 8 * sc - snapCamX - 4) * kx;
          let gx = (dashaX + 8 * sc - snapCamX + 4) * kx;
          const minCenterDist = (wBoy + wGirl) * 0.5 + Math.max(8, Math.round(fontPx * 0.65));
          if (gx - bx < minCenterDist) {
            const mid = (bx + gx) * 0.5;
            bx = mid - minCenterDist * 0.5;
            gx = mid + minCenterDist * 0.5;
          }
          const ny = (charY - snapCamY - 6) * ky;
          drawOutlinedNameTag(textCtx, boyText, bx, ny, fontPx);
          drawOutlinedNameTag(textCtx, girlText, gx, ny, fontPx);
        }
      }
      Sfx.updateNature("winter", 0.30, 0, 0.55);

      state.titleAnimId = requestAnimationFrame(draw);
    }

    state.titleAnimId = requestAnimationFrame(draw);
  }

  function stopTitleCanvas() {
    if (state.titleAnimId) {
      cancelAnimationFrame(state.titleAnimId);
      state.titleAnimId = null;
    }
    const tc = $("title-text-canvas");
    if (tc) {
      const tctx = tc.getContext("2d");
      if (tctx) tctx.clearRect(0, 0, tc.width, tc.height);
    }
    if (window._titleResize) {
      window.removeEventListener("resize", window._titleResize);
      window._titleResize = null;
    }
  }

  /* ==================== ЧЁТКИЙ ТЕКСТОВЫЙ СЛОЙ (CrispText, 1:1 device pixels) ==================== */
  const CrispText = (function createCrispText() {
    let canvas = null;
    let tctx = null;
    let camX = 0;
    let camY = 0;
    let kx = 1;
    let ky = 1;
    let k = 1;

    function ensure() {
      if (!canvas) {
        canvas = $("map-text-canvas");
        tctx = canvas ? canvas.getContext("2d") : null;
      }
      return Boolean(canvas && tctx);
    }

    function resizeText(cw, ch) {
      if (!ensure()) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const nw = Math.max(1, Math.round(cw * dpr));
      const nh = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = nw;
        canvas.height = nh;
      }
    }

    function clear() {
      if (!ensure()) return;
      tctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function begin(cx, cy, vw, vh) {
      if (!ensure()) return;
      camX = cx;
      camY = cy;
      kx = canvas.width / Math.max(1, vw);
      ky = canvas.height / Math.max(1, vh);
      k = (kx + ky) * 0.5;
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.imageSmoothingEnabled = false;
      tctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function snapFontPx(size) {
      // minecraft.ttf: 1em = 8 пикселей шрифта -> идеальная резкость на кратных 8 device px (8, 16, 24, 32, 48)
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const compact = ch <= 500;
      const target = (size || 12) * (compact ? dpr * 0.75 : Math.max(dpr, Math.min(k, 2.4) * 0.68));
      const minMult = (compact && dpr < 2) ? 1 : 2;
      return 8 * Math.max(minMult, Math.round(target / 8));
    }

    function drawPixelBorder(x, y, w, h, b, col) {
      tctx.fillStyle = col;
      tctx.fillRect(x, y, w, b);
      tctx.fillRect(x, y + h - b, w, b);
      tctx.fillRect(x, y, b, h);
      tctx.fillRect(x + w - b, y, b, h);
    }

    function label(wx, wy, text, opts) {
      if (!ensure() || !text) return;
      const o = opts || {};
      const fontPx = snapFontPx(o.size || 12);
      const sx = Math.round((wx - camX) * kx);
      const sy = Math.round((wy - camY) * ky);
      const op = Math.max(1, Math.round(fontPx / 8));
      tctx.save();
      if (typeof o.alpha === "number") tctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = o.align || "center";
      tctx.textBaseline = "alphabetic";
      if (o.outline !== false) {
        tctx.fillStyle = o.outline || "#17141a";
        tctx.fillText(text, sx - op, sy - op);
        tctx.fillText(text, sx, sy - op);
        tctx.fillText(text, sx + op, sy - op);
        tctx.fillText(text, sx - op, sy);
        tctx.fillText(text, sx + op, sy);
        tctx.fillText(text, sx - op, sy + op);
        tctx.fillText(text, sx, sy + op);
        tctx.fillText(text, sx + op, sy + op);
      }
      tctx.fillStyle = o.color || "#ffffff";
      tctx.fillText(text, sx, sy);
      tctx.restore();
    }

    function tag(wx, wy, text, borderCol, textCol, bgCol) {
      if (!ensure() || !text) return;
      const fontPx = snapFontPx(12);
      const op = Math.max(1, Math.round(fontPx / 8));
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const padK = ch <= 500 ? Math.min(k, op * 0.72) : k;
      const bdr = op * 2;
      const sx = Math.round((wx - camX) * kx);
      const sy = Math.round((wy - camY) * ky);
      tctx.save();
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = "center";
      tctx.textBaseline = "alphabetic";
      const tw = Math.ceil(tctx.measureText(text).width);
      const padX = Math.max(6, Math.round(6 * padK));
      const padY = Math.max(3, Math.round(3 * padK));
      const bw = tw + padX * 2;
      const bh = fontPx + padY * 2;
      const bx = Math.round(sx - bw / 2);
      const by = Math.round(sy - bh / 2);
      tctx.fillStyle = bgCol || "rgba(14, 18, 30, 0.92)";
      tctx.fillRect(bx, by, bw, bh);
      drawPixelBorder(bx, by, bw, bh, bdr, borderCol || "#ffe07d");
      tctx.fillStyle = textCol || "#ffffff";
      tctx.fillText(text, sx, by + padY + Math.round(fontPx * 0.86));
      tctx.restore();
    }

    function box(wx, topWy, line1, line2, isNear) {
      if (!ensure()) return;
      const fontPx = snapFontPx(12);
      const op = Math.max(1, Math.round(fontPx / 8));
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const padK = ch <= 500 ? Math.min(k, op * 0.72) : k;
      const bdr = op * 2;
      const sx = Math.round((wx - camX) * kx);
      const topSy = Math.round((topWy - camY) * ky);
      tctx.save();
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = "center";
      tctx.textBaseline = "alphabetic";
      const w1 = line1 ? Math.ceil(tctx.measureText(line1).width) : 0;
      const w2 = line2 ? Math.ceil(tctx.measureText(line2).width) : 0;
      const padX = Math.max(8, Math.round(10 * padK));
      const padY = Math.max(4, Math.round(4 * padK));
      const gapY = Math.max(3, Math.round(3 * padK));
      const bw = Math.max(w1, w2) + padX * 2;
      const bh = (line2 ? fontPx * 2 + gapY : fontPx) + padY * 2;
      const bx = Math.round(sx - bw / 2);
      const by = Math.max(Math.round(6 * ky), topSy);
      tctx.fillStyle = isNear ? "#f5d33f" : "rgba(38, 28, 22, 0.92)";
      tctx.fillRect(bx, by, bw, bh);
      drawPixelBorder(bx, by, bw, bh, bdr, isNear ? "#2b1c14" : "#f5d33f");
      if (line1) {
        tctx.fillStyle = isNear ? "#1c1512" : "#ffe07d";
        tctx.fillText(line1, sx, by + padY + Math.round(fontPx * 0.86));
      }
      if (line2) {
        tctx.fillStyle = isNear ? "#2b2016" : "#f5f2ea";
        tctx.fillText(line2, sx, by + padY + fontPx + gapY + Math.round(fontPx * 0.86));
      }
      tctx.restore();
    }

    return { resizeText, clear, begin, label, tag, box };
  })();
  window.CrispText = CrispText;

  function drawOutlinedNameTag(ctx, text, cx, y, fontPx) {
    ctx.save();
    const px = 8 * Math.max(1, Math.round((fontPx || 8) / 8));
    const op = Math.max(1, Math.round(px / 8));
    ctx.font = `${px}px "MinecraftPixel", monospace`;
    ctx.textAlign = "center";
    const sx = Math.round(cx);
    const sy = Math.round(y);
    ctx.fillStyle = "#17141a";
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        if (ox || oy) ctx.fillText(text, sx + ox * op, sy + oy * op);
      }
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, sx, sy);
    ctx.restore();
  }

  function drawNameplate(ctx, text, cx, y) {
    ctx.save();
    ctx.font = '16px "MinecraftPixel", monospace';
    ctx.textAlign = "center";
    const padX = 7;
    const tw = ctx.measureText(text).width;
    const bx = Math.round(cx - tw / 2 - padX);
    const by = Math.round(y - 18);
    const bw = Math.round(tw + padX * 2);
    const bh = 22;
    ctx.fillStyle = "rgba(16, 20, 34, 0.9)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "rgba(255, 224, 125, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#fff8ea";
    ctx.fillText(text, Math.round(cx), by + 16);
    ctx.restore();
  }

  function drawTinyTag(ctx, text, cx, cy, borderCol, textCol) {
    ctx.save();
    ctx.font = '16px "MinecraftPixel", monospace';
    ctx.textAlign = "center";
    const w = ctx.measureText(text).width + 12;
    const h = 20;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);
    ctx.fillStyle = "rgba(14, 18, 30, 0.92)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = textCol || "#fff";
    ctx.fillText(text, Math.round(cx), y + 15);
    ctx.restore();
  }

  /* ==================== ЖИВАЯ ПРИРОДА И РЕАЛЬНЫЙ 16-БИТНЫЙ ФОЛИ-ЗВУК (БЕЗ МУЗЫКИ И ПИЩАЛОК) ====================
     Многошинная архитектура (audio-design skill):
       masterBus -> masterLimiter (DynamicsCompressorNode) -> destination
         |- footstepBus -> stepLp (5200 Hz)
         |- ambienceDuckBus -> treesBus (шум деревьев) + natureBus (сезонная природа и пруд)
         |- dialogueBus (уютное печатанье букв субтитров)
         |- sfxBus (фоли, машина, качели, салют)
     Поддерживает и http://, и прямое открытие file:// за счёт async base64-реестра window.SFX_DATA! */
  const STORAGE_MUTE = "md2026_mute_v33";
  const STORAGE_AUDIO_V86 = "md2026_audio_settings_v86";
  const STORAGE_LOCAL_SFX = "md2026_local_sfx_v86";
  const DEFAULT_AUDIO_SETTINGS = {
    enabled: true,
    steps: 0.85,
    trees: 0.70,
    nature: 0.75,
    typingOn: true,
    typing: 0.75,
  };

  function isLocalhostHost() {
    try {
      const h = String((window.location && window.location.hostname) || "").toLowerCase();
      return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    } catch {
      return false;
    }
  }

  function canShowLocalSfxRow() {
    if (!isLocalhostHost()) return false;
    if (document.documentElement.classList.contains("force-touch")) return false;
    const ua = String((navigator && navigator.userAgent) || "");
    const isIosUa = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
    if (isIosUa) return false;
    if (window.innerHeight < 520 && (navigator.maxTouchPoints || 0) > 0) return false;
    return true;
  }

  function readLocalSfxPref() {
    try { return localStorage.getItem(STORAGE_LOCAL_SFX) === "1"; } catch { return false; }
  }
  function saveLocalSfxPref(on) {
    try { localStorage.setItem(STORAGE_LOCAL_SFX, on ? "1" : "0"); } catch {}
  }

  let localOverrideActive = false;
  let localSfxCatalog = {};
  let localOverrideKeys = [];
  let localSfxHint = "";

  function normalizeLocalSfxPath(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^(media\/|\/|https?:\/\/|data:)/i.test(s)) return s;
    return "media/sfx/local/" + s.replace(/^\.\/+/, "");
  }

  function clamp01(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  }

  function sliderToGain(v) {
    const x = clamp01(v, 0);
    return x <= 0.001 ? 0 : x * x;
  }

  function readSoundOn() {
    try { return localStorage.getItem(STORAGE_MUTE) !== "1"; } catch { return true; }
  }
  function saveSoundOn(on) {
    try { localStorage.setItem(STORAGE_MUTE, on ? "0" : "1"); } catch {}
  }

  function readAudioSettings() {
    const fallbackEnabled = readSoundOn();
    try {
      const raw = localStorage.getItem(STORAGE_AUDIO_V86);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          return {
            enabled: typeof p.enabled === "boolean" ? p.enabled : fallbackEnabled,
            steps: clamp01(p.steps, DEFAULT_AUDIO_SETTINGS.steps),
            trees: clamp01(p.trees, DEFAULT_AUDIO_SETTINGS.trees),
            nature: clamp01(p.nature, DEFAULT_AUDIO_SETTINGS.nature),
            typingOn: typeof p.typingOn === "boolean" ? p.typingOn : DEFAULT_AUDIO_SETTINGS.typingOn,
            typing: clamp01(p.typing, DEFAULT_AUDIO_SETTINGS.typing),
          };
        }
      }
    } catch {}
    return {
      enabled: fallbackEnabled,
      steps: DEFAULT_AUDIO_SETTINGS.steps,
      trees: DEFAULT_AUDIO_SETTINGS.trees,
      nature: DEFAULT_AUDIO_SETTINGS.nature,
      typingOn: DEFAULT_AUDIO_SETTINGS.typingOn,
      typing: DEFAULT_AUDIO_SETTINGS.typing,
    };
  }

  let audioSettings = readAudioSettings();

  function saveAudioSettings() {
    try {
      localStorage.setItem(STORAGE_AUDIO_V86, JSON.stringify({
        enabled: Boolean(audioSettings.enabled),
        steps: Math.round(clamp01(audioSettings.steps, 0.85) * 1000) / 1000,
        trees: Math.round(clamp01(audioSettings.trees, 0.70) * 1000) / 1000,
        nature: Math.round(clamp01(audioSettings.nature, 0.75) * 1000) / 1000,
        typingOn: Boolean(audioSettings.typingOn),
        typing: Math.round(clamp01(audioSettings.typing, 0.75) * 1000) / 1000,
      }));
    } catch {}
    saveSoundOn(Boolean(audioSettings.enabled));
  }

  const ambientMusic = {
    on: Boolean(audioSettings.enabled),
    ctx: null,
  };

  const DEFAULT_SFX_FILES = {
    trees_wind: "media/sfx/wind_trees_loop.m4a",
    wind: "media/sfx/wind_trees_loop.m4a",
    nature_summer: "media/sfx/nature_spring_summer.mp3",
    nature_autumn: "media/sfx/nature_autumn.mp3",
    nature_winter: "media/sfx/nature_winter.mp3",
    nature_pond: "media/sfx/nature_pond.mp3",
    step_snow: [1, 2, 3, 4].map((n) => `media/sfx/step_snow_${n}.m4a`),
    step_grass: [1, 2, 3, 4].map((n) => `media/sfx/step_grass_${n}.m4a`),
    step_dirt: [1, 2, 3, 4].map((n) => `media/sfx/step_dirt_${n}.m4a`),
    step_stone: [1, 2, 3, 4].map((n) => `media/sfx/step_stone_${n}.m4a`),
    step_wood: [1, 2, 3, 4].map((n) => `media/sfx/step_wood_${n}.m4a`),
    step_leaves: [1, 2, 3].map((n) => `media/sfx/step_leaves_${n}.m4a`),
    step_carpet: [1, 2, 3].map((n) => `media/sfx/step_carpet_${n}.m4a`),
    type_click: [1, 2, 3].map((n) => `media/sfx/type_click_${n}.m4a`),
    engine: "media/sfx/car_engine_loop.m4a",
    horn: "media/sfx/car_horn.m4a",
    swing: [1, 2].map((n) => `media/sfx/swing_creak_${n}.m4a`),
    firework: ["media/sfx/firework_1.m4a", "media/sfx/firework_2.m4a", "media/sfx/firework_3.m4a", "media/sfx/firework_crackle.m4a"],
    punch: ["media/sfx/foley_punch_1.mp3", "media/sfx/foley_punch_2.mp3"],
    whoosh: "media/sfx/foley_whoosh.mp3",
    clink: "media/sfx/foley_clink.mp3",
    paper: "media/sfx/foley_paper.mp3",
  };

  function getSfxCatalog() {
    return Object.assign(
      {},
      DEFAULT_SFX_FILES,
      window.SFX_CATALOG || {},
      (localOverrideActive && isLocalhostHost()) ? localSfxCatalog : {}
    );
  }

  function dataUriToArrayBuffer(uri) {
    const comma = uri.indexOf(",");
    const b64 = comma >= 0 ? uri.slice(comma + 1) : uri;
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  const Sfx = (function createSfx() {
    const buffers = new Map();
    const loading = new Map();
    const lastPickIdx = new Map();
    const natureLoops = new Map(); // key -> { node, gain, url, targetGain }
    let masterLimiter = null;
    let masterBus = null;
    let ambienceDuckBus = null;
    let treesBus = null;
    let natureBus = null;
    let footstepBus = null;
    let dialogueBus = null;
    let sfxBus = null;
    let engineNode = null;
    let engineGain = null;
    let lastStep = 0;
    let lastTypeTick = 0;
    let typeTickCount = 0;
    let lastStepSurface = "";
    let currentDuck = 1.0;

    const busGainTargets = {
      masterBus: audioSettings.enabled ? 1.0 : 0.0,
      footstepBus: sliderToGain(audioSettings.steps),
      ambienceDuckBus: 1.0,
      treesBus: sliderToGain(audioSettings.trees),
      natureBus: sliderToGain(audioSettings.nature),
      dialogueBus: audioSettings.typingOn ? sliderToGain(audioSettings.typing) : 0.0,
      sfxBus: 1.0,
    };

    function ac() { return ambientMusic.ctx; }
    function enabled() { return Boolean(ambientMusic.on && audioSettings.enabled && ac()); }

    function applyParamSmooth(param, target, immediate) {
      const c = ac();
      if (!param || !c) return;
      if (immediate) {
        param.value = target;
      } else {
        try {
          param.cancelScheduledValues(c.currentTime);
          param.setTargetAtTime(target, c.currentTime, 0.05);
        } catch {
          param.value = target;
        }
      }
    }

    function syncBuses(immediate) {
      busGainTargets.masterBus = (ambientMusic.on && audioSettings.enabled) ? 1.0 : 0.0;
      busGainTargets.footstepBus = sliderToGain(audioSettings.steps);
      busGainTargets.ambienceDuckBus = currentDuck;
      busGainTargets.treesBus = sliderToGain(audioSettings.trees);
      busGainTargets.natureBus = sliderToGain(audioSettings.nature);
      busGainTargets.dialogueBus = audioSettings.typingOn ? sliderToGain(audioSettings.typing) : 0.0;
      busGainTargets.sfxBus = 1.0;

      if (!masterBus) return;
      applyParamSmooth(masterBus.gain, busGainTargets.masterBus, immediate);
      applyParamSmooth(footstepBus.gain, busGainTargets.footstepBus, immediate);
      applyParamSmooth(ambienceDuckBus.gain, busGainTargets.ambienceDuckBus, immediate);
      applyParamSmooth(treesBus.gain, busGainTargets.treesBus, immediate);
      applyParamSmooth(natureBus.gain, busGainTargets.natureBus, immediate);
      applyParamSmooth(dialogueBus.gain, busGainTargets.dialogueBus, immediate);
      applyParamSmooth(sfxBus.gain, busGainTargets.sfxBus, immediate);
    }

    function ensureBuses() {
      const c = ac();
      if (!c) return false;
      if (!masterBus) {
        // Safety limiter на мастере (-2 dB, knee 6, ratio 8, attack 3ms, release 120ms), строго один выход на динамики
        masterLimiter = c.createDynamicsCompressor();
        masterLimiter.threshold.value = -2;
        masterLimiter.knee.value = 6;
        masterLimiter.ratio.value = 8;
        masterLimiter.attack.value = 0.003;
        masterLimiter.release.value = 0.12;
        masterLimiter.connect(c.destination);

        masterBus = c.createGain();
        masterBus.connect(masterLimiter);

        ambienceDuckBus = c.createGain();
        ambienceDuckBus.connect(masterBus);

        treesBus = c.createGain();
        treesBus.connect(ambienceDuckBus);

        natureBus = c.createGain();
        natureBus.connect(ambienceDuckBus);

        // Тёплый 16-bit Stardew low-pass (5200 Hz) на шагах — убирает резкий цифровой верх без глухоты
        const stepLp = c.createBiquadFilter();
        stepLp.type = "lowpass";
        stepLp.frequency.value = 5200;
        stepLp.Q.value = 0.65;
        footstepBus = c.createGain();
        footstepBus.connect(stepLp);
        stepLp.connect(masterBus);

        dialogueBus = c.createGain();
        dialogueBus.connect(masterBus);

        sfxBus = c.createGain();
        sfxBus.connect(masterBus);

        syncBuses(true);
      }
      return true;
    }

    function load(url) {
      if (!url) return Promise.resolve(null);
      if (buffers.has(url)) return Promise.resolve(buffers.get(url));
      if (loading.has(url)) return loading.get(url);
      const c = ac();
      if (!c) return Promise.resolve(null);

      let abPromise;
      const isLocalOverrideUrl = url.indexOf("media/sfx/local/") === 0;
      if (!isLocalOverrideUrl && window.SFX_DATA && window.SFX_DATA[url]) {
        try {
          abPromise = Promise.resolve(dataUriToArrayBuffer(window.SFX_DATA[url]));
        } catch {
          abPromise = Promise.reject(new Error("b64"));
        }
      } else {
        abPromise = fetch(url, isLocalOverrideUrl ? { cache: "no-store" } : undefined).then((r) => {
          if (!r.ok) throw new Error("sfx");
          return r.arrayBuffer();
        });
      }

      const p = abPromise
        .then((ab) => new Promise((res, rej) => c.decodeAudioData(ab, res, rej)))
        .then((b) => {
          loading.delete(url);
          buffers.set(url, b);
          return b;
        })
        .catch(() => {
          loading.delete(url);
          return null;
        });
      loading.set(url, p);
      return p;
    }

    function list(name) {
      const cat = getSfxCatalog();
      const v = cat[name];
      if (!v) return [];
      return Array.isArray(v) ? v : [v];
    }

    function preloadAll() {
      const cat = getSfxCatalog();
      // В первую очередь декодируем клики субтитров и шаги, чтобы пролог звучал с первой же буквы
      const priority = ["type_click", "step_snow", "step_wood", "step_stone", "step_carpet", "trees_wind"];
      priority.forEach((k) => list(k).forEach((u) => load(u)));
      Object.keys(cat).forEach((k) => {
        if (!priority.includes(k)) list(k).forEach((u) => load(u));
      });
    }

    function pickNoRepeat(name) {
      const l = list(name);
      if (!l.length) return null;
      if (l.length === 1) return l[0];
      const prev = lastPickIdx.get(name);
      let idx = Math.floor(Math.random() * l.length);
      if (idx === prev) idx = (idx + 1) % l.length;
      lastPickIdx.set(name, idx);
      return l[idx];
    }

    function playUrl(url, vol, rate, bus) {
      const c = ac();
      if (!c || !ensureBuses()) return null;
      const b = buffers.get(url);
      if (!b) { load(url); return null; }
      const src = c.createBufferSource();
      src.buffer = b;
      src.playbackRate.value = rate || 1;
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(g);
      g.connect(bus || sfxBus);
      src.start();
      return src;
    }

    function makeLoop(url, bus) {
      const c = ac();
      if (!c || !ensureBuses()) return null;
      const b = buffers.get(url);
      if (!b) { load(url); return null; }
      const node = c.createBufferSource();
      node.buffer = b;
      node.loop = true;
      const gain = c.createGain();
      gain.gain.value = 0;
      node.connect(gain);
      gain.connect(bus || natureBus);
      node.start();
      return { node, gain, url, targetGain: 0 };
    }

    function setMasterMute(muted) {
      audioSettings.enabled = !muted;
      ambientMusic.on = !muted;
      syncBuses(false);
    }

    return {
      preloadAll,
      setMasterMute,
      syncBuses,
      has(name) { return list(name).some((u) => buffers.has(u)); },
      step(surface) {
        const resolved = list(`step_${surface}`).length ? String(surface) : "grass";
        lastStepSurface = resolved;
        if (!enabled() || audioSettings.steps <= 0.001) return;
        const now = performance.now();
        if (now - lastStep < 220) return;
        lastStep = now;
        const u = pickNoRepeat(`step_${resolved}`);
        // Тактильная 16-bit Stardew вариация высоты (±5.5%) и громкости (±1.5 dB) без эффекта «пулемёта»
        const rate = 0.945 + Math.random() * 0.11;
        const vol = 0.24 * (0.84 + Math.random() * 0.35);
        if (u) playUrl(u, vol, rate, footstepBus);
      },
      previewStep() {
        if (!enabled() || audioSettings.steps <= 0.001) return;
        const surf = state.interior ? interiorSurface() : (state.screen === "map" ? trailSurfaceAt(state.player.x, state.player.y) : "wood");
        const resolved = list(`step_${surf}`).length ? surf : "wood";
        const u = pickNoRepeat(`step_${resolved}`);
        if (u) playUrl(u, 0.22, 1.0, footstepBus);
      },
      typeTick() {
        if (!ambientMusic.on || !audioSettings.enabled || !audioSettings.typingOn || audioSettings.typing <= 0.001) return false;
        const now = performance.now();
        if (now - lastTypeTick < 58) return false;
        lastTypeTick = now;
        typeTickCount += 1;
        if (!ac()) return true;
        const u = pickNoRepeat("type_click");
        const rate = 0.95 + Math.random() * 0.10;
        const vol = 0.19 * (0.90 + Math.random() * 0.18);
        if (u) playUrl(u, vol, rate, dialogueBus);
        return true;
      },
      previewTypeTick() {
        if (!enabled() || !audioSettings.typingOn || audioSettings.typing <= 0.001) return;
        const u = pickNoRepeat("type_click");
        if (u) playUrl(u, 0.19, 1.0, dialogueBus);
      },
      play(name, vol) {
        if (!enabled()) return;
        const u = pickNoRepeat(name);
        if (u) playUrl(u, vol == null ? 0.16 : vol, 0.95 + Math.random() * 0.1, sfxBus);
      },
      foley(name, vol) {
        if (!enabled()) return;
        const key = list(name).length ? name : (list(`step_${name}`).length ? `step_${name}` : "step_leaves");
        const u = pickNoRepeat(key);
        if (u) playUrl(u, vol == null ? 0.14 : vol, 0.93 + Math.random() * 0.14, sfxBus);
      },
      updateNature(mode, baseLevel, pondWeight, treesFactor) {
        const wantDuck = (state.voicePlaying || (memVideo && !memVideo.paused && !memVideo.muted)) ? 0.22 : 1.0;
        if (Math.abs(wantDuck - currentDuck) > 0.001) {
          currentDuck = wantDuck;
          syncBuses(false);
        }
        const c = ac();
        if (!c || !ensureBuses()) return;

        const isOn = Boolean(ambientMusic.on && audioSettings.enabled);
        const lv = baseLevel == null ? 0.34 : baseLevel;
        const tf = treesFactor == null ? (mode && mode !== "none" ? 1.0 : 0.0) : treesFactor;
        // Плавная живая модуляция порыва ветра в листве (0.84..1.0 с периодом ~14 с)
        const gust = 0.92 + 0.08 * Math.sin((performance.now() * 0.001) * ((Math.PI * 2) / 14.0));
        const targets = {
          trees_wind: {
            gain: (isOn && tf > 0.001) ? (0.34 * tf * gust) : 0,
            bus: treesBus,
            tau: 0.55,
          },
          nature_winter: {
            gain: (isOn && mode === "winter") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_summer: {
            gain: (isOn && mode === "summer") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_autumn: {
            gain: (isOn && mode === "autumn") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_pond: {
            gain: (isOn && (pondWeight || 0) > 0.01) ? Math.min(0.28, (pondWeight || 0) * 0.26) : 0,
            bus: natureBus,
            tau: 0.65,
          },
        };

        Object.keys(targets).forEach((key) => {
          const spec = targets[key];
          const wantGain = spec.gain;
          const urls = list(key);
          const url = urls[0];
          if (!url) return;
          let entry = natureLoops.get(key);
          if (wantGain > 0.001 && !entry) {
            entry = makeLoop(url, spec.bus);
            if (entry) natureLoops.set(key, entry);
          }
          if (entry) {
            entry.targetGain = wantGain;
            const fadeTau = wantGain <= 0.001 ? 0.26 : spec.tau;
            entry.gain.gain.setTargetAtTime(wantGain, c.currentTime, fadeTau);
            if (wantGain <= 0.001 && entry.gain.gain.value < 0.0015) {
              try { entry.node.stop(); } catch {}
              natureLoops.delete(key);
            }
          }
        });
      },
      updateWind(on, level) {
        this.updateNature(on ? "winter" : "none", level || 0.30, 0, on ? 0.6 : 0);
      },
      startEngine() {
        const c = ac();
        const url = list("engine")[0];
        if (!enabled() || engineNode || !url) return;
        const lp = makeLoop(url, sfxBus);
        if (!lp) return;
        engineNode = lp.node;
        engineGain = lp.gain;
        engineGain.gain.setTargetAtTime(0.09, c.currentTime, 0.25);
      },
      setEngineSpeed(k) {
        if (engineNode) engineNode.playbackRate.value = 0.78 + Math.max(0, Math.min(1, k)) * 0.75;
        else if (state.trailCar.driving || state.car) this.startEngine();
      },
      stopEngine() {
        const c = ac();
        if (engineGain && c) engineGain.gain.setTargetAtTime(0, c.currentTime, 0.15);
        const n = engineNode;
        engineNode = null;
        engineGain = null;
        if (n) setTimeout(() => { try { n.stop(); } catch {} }, 600);
      },
      invalidateKeys(keysIterable) {
        const keys = Array.from(keysIterable || []);
        buffers.forEach((_, u) => {
          if (String(u).indexOf("media/sfx/local/") === 0) {
            buffers.delete(u);
            loading.delete(u);
          }
        });
        keys.forEach((k) => {
          lastPickIdx.delete(k);
          const lp = natureLoops.get(k);
          if (lp) {
            try { lp.node.stop(); } catch {}
            natureLoops.delete(k);
          }
        });
        if (keys.includes("engine") && engineNode) {
          this.stopEngine();
          if (state.trailCar.driving || state.car) this.startEngine();
        }
        if (ac()) {
          this.preloadAll();
          if (state.screen === "map") updateMapNatureAmbience();
          else if (state.screen === "title") this.updateNature("winter", 0.30, 0, 0.55);
        }
      },
      listKey(name) {
        return list(name);
      },
      getState() {
        const activeLoops = [];
        natureLoops.forEach((entry, key) => {
          if (entry && entry.targetGain > 0.001) {
            activeLoops.push(key);
          }
        });
        return {
          enabled: Boolean(ambientMusic.on && audioSettings.enabled),
          settings: {
            enabled: Boolean(audioSettings.enabled),
            steps: audioSettings.steps,
            trees: audioSettings.trees,
            nature: audioSettings.nature,
            typingOn: Boolean(audioSettings.typingOn),
            typing: audioSettings.typing,
          },
          busGains: {
            masterBus: Math.round(busGainTargets.masterBus * 10000) / 10000,
            footstepBus: Math.round(busGainTargets.footstepBus * 10000) / 10000,
            ambienceDuckBus: Math.round(busGainTargets.ambienceDuckBus * 10000) / 10000,
            treesBus: Math.round(busGainTargets.treesBus * 10000) / 10000,
            natureBus: Math.round(busGainTargets.natureBus * 10000) / 10000,
            dialogueBus: Math.round(busGainTargets.dialogueBus * 10000) / 10000,
            sfxBus: Math.round(busGainTargets.sfxBus * 10000) / 10000,
          },
          activeLoops,
          loadedCount: buffers.size,
          typeTickCount,
          lastStepSurface,
          localOverrideActive: Boolean(localOverrideActive && isLocalhostHost()),
          localOverrideKeys: [...localOverrideKeys],
        };
      },
    };
  })();
  window.__playFoley = (name, vol) => Sfx.foley(name, vol);
  window.__sfxState = () => Object.assign(Sfx.getState(), {
    catalogFor: (k) => Sfx.listKey(k),
  });
  window.__onSfxDataReady = () => {
    if (ambientMusic.ctx) Sfx.preloadAll();
  };

  function playSfx(kind) {
    if (!ambientMusic.on || !audioSettings.enabled) return;
    if (kind === "horn") {
      Sfx.play("horn", 0.14);
    } else if (kind === "ach") {
      Sfx.foley("paper", 0.16);
    }
  }

  function trailSurfaceAt(x, y) {
    const TW = window.TrailWorld;
    if (!TW) return "grass";
    const rt = typeof TW.roadTypeAt === "function" ? TW.roadTypeAt(x, y) : null;
    if (rt === "bridge") return "wood";
    if (rt === "blvd" || rt === "blvd_curb" || rt === "plaza") return "stone";
    const season = TW.seasonAt(x, y);
    if (season === "winter") return rt ? "stone" : "snow";
    if (season === "autumn") return rt ? "dirt" : "leaves";
    return rt ? "dirt" : "grass";
  }

  function interiorSurface() {
    const intr = state.interior;
    const lm = intr && intr.landmark;
    const px = state.player.x;
    const py = state.player.y;
    if (lm === "dasha_house") return "snow";
    if (lm === "school") {
      if (px >= 122 && px <= 218 && py >= 476) return "carpet";
      return px >= 350 ? "wood" : "stone";
    }
    if (lm === "gym") {
      if (px >= 920 && py <= 325) return "wood";
      if ((px >= 920 && py > 325) || (px >= 556 && py >= 542) || (px >= 280 && px <= 490 && py >= 210 && py <= 380) || (px <= 168 && py <= 202)) {
        return "carpet";
      }
      return "stone";
    }
    if (lm === "coffee_shop" || lm === "bakery_shop") return "wood";
    return "stone";
  }

  function updateMapNatureAmbience() {
    if (state.screen !== "map") {
      Sfx.updateNature("none", 0, 0, 0);
      return;
    }
    if (state.interior) {
      if (state.interior.landmark === "dasha_house") {
        Sfx.updateNature("winter", 0.24, 0, 0.55);
      } else {
        Sfx.updateNature("none", 0, 0, 0);
      }
      return;
    }
    const TW = window.TrailWorld;
    if (!TW) {
      Sfx.updateNature("winter", 0.30, 0, 1.0);
      return;
    }
    const season = TW.seasonAt(state.player.x, state.player.y);
    const mode = season === "winter" ? "winter" : season === "autumn" ? "autumn" : "summer";
    Sfx.updateNature(mode, 0.34, 0, 1.0);
  }

  function pxHeartsHtml(hp, maxHp) {
    const full = Math.max(0, hp | 0);
    const empty = Math.max(0, (maxHp | 0) - full);
    return pxIconHtml("heart").repeat(full) + pxIconHtml("heart_empty").repeat(empty);
  }

  function pxIconHtml(name) {
    return `<img class="px-ui-icon" src="media/sprites/ui/${name}.png" alt="" draggable="false" />`;
  }

  function syncSoundSettingsPanelUI() {
    const panel = $("sound-settings-panel");
    if (!panel) return;
    const isOn = Boolean(audioSettings.enabled);
    panel.classList.toggle("is-muted", !isOn);

    const masterBtn = $("btn-sound-master");
    const masterLbl = $("lbl-sound-master");
    const masterIco = $("ico-sound-master");
    if (masterBtn) {
      masterBtn.classList.toggle("is-on", isOn);
      masterBtn.setAttribute("aria-pressed", isOn ? "true" : "false");
    }
    if (masterLbl) masterLbl.textContent = isOn ? "Вкл" : "Выкл";
    if (masterIco) masterIco.src = `media/sprites/ui/${isOn ? "sound_on" : "sound_off"}.png`;

    const bindPct = (rngId, valId, v) => {
      const pct = Math.round(clamp01(v, 0) * 100);
      const r = $(rngId);
      const vl = $(valId);
      if (r && document.activeElement !== r) r.value = String(pct);
      else if (r && Number(r.value) !== pct) r.value = String(pct);
      if (vl) vl.textContent = `${pct}%`;
    };
    bindPct("rng-sound-steps", "val-sound-steps", audioSettings.steps);
    bindPct("rng-sound-trees", "val-sound-trees", audioSettings.trees);
    bindPct("rng-sound-nature", "val-sound-nature", audioSettings.nature);
    bindPct("rng-sound-typing", "val-sound-typing", audioSettings.typing);

    const typBtn = $("btn-sound-typing");
    if (typBtn) {
      typBtn.classList.toggle("is-on", Boolean(audioSettings.typingOn));
      typBtn.setAttribute("aria-pressed", audioSettings.typingOn ? "true" : "false");
      typBtn.textContent = audioSettings.typingOn ? "Вкл" : "Выкл";
      const card = typBtn.closest(".ssp-card");
      if (card) card.classList.toggle("is-sub-off", !audioSettings.typingOn);
    }

    const localWrap = $("ssp-local-wrap");
    if (localWrap) {
      const showLocal = canShowLocalSfxRow();
      localWrap.classList.toggle("hidden", !showLocal);
      const localBtn = $("btn-sound-local");
      if (localBtn) {
        const locOn = Boolean(localOverrideActive && isLocalhostHost());
        localBtn.classList.toggle("is-on", locOn);
        localBtn.setAttribute("aria-pressed", locOn ? "true" : "false");
        localBtn.textContent = locOn ? "Вкл" : "Выкл";
      }
      const hintEl = $("ssp-local-hint");
      if (hintEl) {
        hintEl.textContent = localSfxHint || "Положи manifest.json в media/sfx/local/";
        hintEl.classList.toggle("hidden", !localSfxHint);
      }
    }
  }

  function disableLocalSfxOverride(keepHint) {
    const prevKeys = new Set(localOverrideKeys);
    localOverrideActive = false;
    localSfxCatalog = {};
    localOverrideKeys = [];
    if (!keepHint) localSfxHint = "";
    saveLocalSfxPref(false);
    Sfx.invalidateKeys(prevKeys);
    syncSoundSettingsPanelUI();
  }

  function enableLocalSfxOverride() {
    if (!isLocalhostHost()) return Promise.resolve(false);
    return fetch("media/sfx/local/manifest.json", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("manifest_missing");
        return r.json();
      })
      .then((obj) => {
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
          throw new Error("manifest_invalid");
        }
        const nextCat = {};
        Object.keys(obj).forEach((k) => {
          if (!k || k[0] === "_" || k[0] === "$") return;
          const val = obj[k];
          if (typeof val === "string") {
            const norm = normalizeLocalSfxPath(val);
            if (norm) nextCat[k] = norm;
          } else if (Array.isArray(val)) {
            const arr = val.map(normalizeLocalSfxPath).filter(Boolean);
            if (arr.length) nextCat[k] = arr;
          }
        });
        const affected = new Set([...localOverrideKeys, ...Object.keys(nextCat)]);
        localSfxCatalog = nextCat;
        localOverrideKeys = Object.keys(nextCat);
        localOverrideActive = true;
        localSfxHint = "";
        saveLocalSfxPref(true);
        Sfx.invalidateKeys(affected);
        syncSoundSettingsPanelUI();
        return true;
      })
      .catch(() => {
        localSfxHint = "Положи manifest.json в media/sfx/local/";
        disableLocalSfxOverride(true);
        return false;
      });
  }

  function syncMusicButtons() {
    const isOn = Boolean(ambientMusic.on && audioSettings.enabled);
    const ico = isOn ? pxIconHtml("sound_on") : pxIconHtml("sound_off");
    const word = isOn ? "Звук" : "Тихо";
    ["btn-music-toggle", "btn-title-music"].forEach((id) => {
      const b = $(id);
      if (!b) return;
      b.innerHTML = `${ico} ${word}`;
      b.classList.toggle("is-music-on", isOn);
    });
    const tb = $("btn-trail-music");
    if (tb) {
      tb.innerHTML = ico;
      tb.classList.toggle("is-music-on", isOn);
    }
    syncSoundSettingsPanelUI();
  }

  function ensureAudioUnlocked() {
    if (isIosInstallRequired()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ambientMusic.ctx) ambientMusic.ctx = new AC();
      if (ambientMusic.ctx.state === "suspended") ambientMusic.ctx.resume();
      Sfx.preloadAll();
      Sfx.syncBuses(false);
    } catch {}
  }

  ["pointerdown", "keydown", "touchstart", "click"].forEach((ev) => {
    window.addEventListener(ev, ensureAudioUnlocked, { capture: true, passive: true });
  });

  function setMasterSoundEnabled(nextOn) {
    const on = Boolean(nextOn);
    audioSettings.enabled = on;
    ambientMusic.on = on;
    saveAudioSettings();
    if (on) {
      ensureAudioUnlocked();
      Sfx.setMasterMute(false);
    } else {
      Sfx.setMasterMute(true);
      Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
    }
    syncMusicButtons();
  }

  function isSoundSettingsPanelOpen() {
    const panel = $("sound-settings-panel");
    return Boolean(panel && !panel.classList.contains("hidden"));
  }

  function closeSoundSettingsPanel() {
    const panel = $("sound-settings-panel");
    if (!panel || panel.classList.contains("hidden")) return false;
    panel.classList.add("hidden");
    return true;
  }

  function toggleSoundSettingsPanel(triggerEl) {
    const panel = $("sound-settings-panel");
    if (!panel) return;
    if (!panel.classList.contains("hidden")) {
      panel.classList.add("hidden");
      return;
    }
    clearInputs();
    ensureAudioUnlocked();
    const fromTitle = Boolean((triggerEl && triggerEl.id === "btn-title-music") || state.screen === "title");
    panel.classList.toggle("is-from-title", fromTitle);
    syncSoundSettingsPanelUI();
    panel.classList.remove("hidden");
  }

  ["btn-music-toggle", "btn-title-music", "btn-trail-music"].forEach((id) => {
    const btn = $(id);
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleSoundSettingsPanel(btn);
      });
    }
  });

  if ($("btn-sound-close")) {
    $("btn-sound-close").addEventListener("click", (e) => {
      e.stopPropagation();
      closeSoundSettingsPanel();
    });
  }
  if ($("btn-sound-master")) {
    $("btn-sound-master").addEventListener("click", () => {
      setMasterSoundEnabled(!audioSettings.enabled);
    });
  }
  if ($("btn-sound-typing")) {
    $("btn-sound-typing").addEventListener("click", () => {
      audioSettings.typingOn = !audioSettings.typingOn;
      saveAudioSettings();
      Sfx.syncBuses(false);
      syncSoundSettingsPanelUI();
      if (audioSettings.enabled && audioSettings.typingOn) Sfx.previewTypeTick();
    });
  }
  if ($("btn-sound-local")) {
    $("btn-sound-local").addEventListener("click", () => {
      if (!isLocalhostHost()) return;
      if (localOverrideActive) {
        disableLocalSfxOverride(false);
      } else {
        enableLocalSfxOverride();
      }
    });
  }

  // Zero-404 инициализация локального оверрайда (ТОЛЬКО на localhost/127.0.0.1 при ?localsfx=1 или сохранённом тумблере)
  (function initLocalSfxBoot() {
    if (!isLocalhostHost()) return;
    let qLocal = null;
    try {
      qLocal = new URLSearchParams(window.location.search || "").get("localsfx");
    } catch {}
    if (qLocal === "0") {
      saveLocalSfxPref(false);
      return;
    }
    if (qLocal === "1" || readLocalSfxPref()) {
      enableLocalSfxOverride();
    }
  })();

  [
    ["rng-sound-steps", "steps", () => Sfx.previewStep()],
    ["rng-sound-trees", "trees", null],
    ["rng-sound-nature", "nature", null],
    ["rng-sound-typing", "typing", () => Sfx.previewTypeTick()],
  ].forEach(([rngId, key, onPreview]) => {
    const rng = $(rngId);
    if (!rng) return;
    const applyVal = () => {
      audioSettings[key] = clamp01(Number(rng.value) / 100, DEFAULT_AUDIO_SETTINGS[key]);
      saveAudioSettings();
      Sfx.syncBuses(false);
      syncSoundSettingsPanelUI();
    };
    rng.addEventListener("input", applyVal);
    rng.addEventListener("change", () => {
      applyVal();
      if (onPreview) onPreview();
    });
  });

  document.addEventListener("pointerdown", (e) => {
    if (!isSoundSettingsPanelOpen()) return;
    const panel = $("sound-settings-panel");
    const t = e.target;
    if (panel && panel.contains(t)) return;
    if (t && t.closest && t.closest("#btn-title-music, #btn-trail-music, #btn-music-toggle")) return;
    closeSoundSettingsPanel();
  });

  syncMusicButtons();
  if ($("rotate-couple") && window.PixelSprites && window.PixelSprites.renderRotateCouple) {
    window.PixelSprites.renderRotateCouple($("rotate-couple"), 0, true);
  }

  /* ==================== ЭКРАН 2: ВЫСОКОПИКСЕЛЬНАЯ КАРТА МЕДВЕДЕВО → №30 → АСТРОН ==================== */
  function hashMap(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 1274126177;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  let worldStaticCanvas = null;

  function buildWorldStaticLayer() {
    // Запекаем мир в НАТИВНОМ 16-битном разрешении 1140×470 (1 пиксель = 2×2 на экране!)
    // НОЛЬ 20-пиксельных «кубиков», НОЛЬ гладких векторных овалов!
    const PW = WORLD.w / 2;
    const PH = WORLD.h / 2;
    const c = document.createElement("canvas");
    c.width = PW;
    c.height = PH;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. ГЛУБОКОЕ ЗИМНЕЕ СУМЕРЕЧНОЕ НЕБО + СЕВЕРНОЕ СИЯНИЕ + ДАЛЬНИЙ СИЛУЭТ МЕДВЕДЕВО (y: 0..104)
    ctx.fillStyle = "#d5e4f5";
    ctx.fillRect(0, 0, PW, PH);

    const skyCols = ["#091024", "#111c3b", "#18294f", "#223766", "#2c4575"];
    const skyBandH = 19;
    skyCols.forEach((col, bi) => {
      const y0 = bi * skyBandH;
      ctx.fillStyle = col;
      ctx.fillRect(0, y0, PW, skyBandH + 2);
      if (bi > 0) {
        ctx.fillStyle = skyCols[bi - 1];
        for (let dx = 0; dx < PW; dx += 2) {
          ctx.fillRect(dx + (bi & 1), y0, 1, 1);
        }
      }
    });
    // Мерцающие звёздочки, тонкий полумесяц и мягкая полоса северного сияния
    for (let sx = 0; sx < PW; sx += 3) {
      if (hashMap(sx, 7) > 0.72) {
        ctx.fillStyle = hashMap(sx, 19) > 0.5 ? "#fff7d6" : "#a9c5f0";
        ctx.fillRect(sx, 4 + Math.floor(hashMap(sx, 3) * 52), 1, 1);
      }
      const aurY = Math.round(28 + Math.sin(sx * 0.015) * 8);
      if ((sx % 2) === 0 && hashMap(sx, 31) > 0.4) {
        ctx.fillStyle = "rgba(114, 239, 221, 0.09)";
        ctx.fillRect(sx, aurY, 2, 10);
      }
    }
    // Силуэты дальних многоэтажек Медведево и Йошкар-Олы на горизонте с тёплыми огоньками окон!
    for (let bx = 12; bx < PW - 30; bx += 46) {
      const bw = 28 + Math.floor(hashMap(bx, 5) * 18);
      const bh = 18 + Math.floor(hashMap(bx, 11) * 26);
      const by = 92 - bh;
      ctx.fillStyle = "#141d36";
      ctx.fillRect(bx, by, bw, bh + 12);
      ctx.fillStyle = "#9ab3d9";
      ctx.fillRect(bx, by, bw, 1);
      for (let wy = by + 4; wy < 88; wy += 6) {
        for (let wx = bx + 4; wx < bx + bw - 5; wx += 6) {
          if (hashMap(wx, wy) > 0.45) {
            ctx.fillStyle = hashMap(wx, wy) > 0.7 ? "#ffd97d" : "#7099c4";
            ctx.fillRect(wx, wy, 2, 2);
          }
        }
      }
    }
    // Заснеженные холмы линии горизонта
    for (let x = 0; x < PW; x++) {
      const hy = Math.round(92 + Math.sin(x * 0.018) * 5 + Math.cos(x * 0.04) * 3);
      ctx.fillStyle = "#b7cce8";
      ctx.fillRect(x, hy, 1, 14);
      ctx.fillStyle = "#eef6ff";
      ctx.fillRect(x, hy, 1, 2);
    }

    for (let y = 104; y < PH; y++) {
      for (let x = 0; x < PW; x++) {
        // Плавная волна сугробов + микро-текстура (без сетки квадратов!)
        const drift = Math.sin(x * 0.025 + Math.cos(y * 0.03) * 1.4) + Math.cos(y * 0.045 - x * 0.012);
        const checker = (x + y) & 1;
        if (drift > 0.95 || (drift > 0.68 && checker === 0)) {
          ctx.fillStyle = "#edf6ff";
          ctx.fillRect(x, y, 1, 1);
        } else if (drift < -0.95 || (drift < -0.68 && checker === 1)) {
          ctx.fillStyle = "#bdd2eb";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Искринки снега и редкие зимние травинки / следы на полянах
    for (let i = 0; i < 650; i++) {
      const rx = Math.floor(hashMap(i, 19) * PW);
      const ry = Math.floor(hashMap(i, 73) * PH);
      if (ry > 215 && ry < 405) continue;
      if (i % 6 === 0) {
        // Крошечный кустик сухой травы из-под снега
        ctx.fillStyle = "#6d7d96";
        ctx.fillRect(rx, ry, 1, 2);
        ctx.fillRect(rx + 2, ry - 1, 1, 3);
        ctx.fillStyle = "#eef6ff";
        ctx.fillRect(rx - 1, ry + 2, 4, 1);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(rx, ry, 1, 1);
      }
    }

    // 2. ПИКСЕЛЬНЫЙ ЗАСНЕЖЕННЫЙ ОВАЛЬНЫЙ СТАДИОН (0 гладких векторных эллипсов!)
    const stX = Math.round(765 / 2);
    const stY = Math.round(278 / 2);
    for (let dy = -52; dy <= 52; dy++) {
      for (let dx = -72; dx <= 72; dx++) {
        const dOuter = Math.hypot(dx / 68, dy / 48);
        const dInner = Math.hypot(dx / 48, dy / 30);
        const px = stX + dx;
        const py = stY + dy;
        if (dOuter <= 1.04 && dOuter > 1.0) {
          ctx.fillStyle = "#8a9bb5"; // снежная бровка вокруг стадиона
          ctx.fillRect(px, py, 1, 1);
        } else if (dOuter <= 1.0 && dInner > 1.0) {
          // Беговая дорожка с припорошенными дорожками и пунктиром
          const lane1 = Math.abs(Math.hypot(dx / 61, dy / 42) - 1) < 0.025;
          const lane2 = Math.abs(Math.hypot(dx / 55, dy / 36) - 1) < 0.025;
          const snowDust = hashMap(px, py) > 0.78;
          ctx.fillStyle = (lane1 || lane2) ? "#eef5ff" : snowDust ? "#c7b2b8" : ((px + py) % 3 === 0 ? "#967278" : "#a68086");
          ctx.fillRect(px, py, 1, 1);
        } else if (dInner <= 1.0) {
          // Заснеженное футбольное поле
          const stripe = (Math.floor((dx + 60) / 8) % 2 === 0);
          ctx.fillStyle = stripe ? "#dceaf9" : "#d0e2f5";
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
    // Пиксельная разметка футбольного поля и ворота!
    ctx.fillStyle = "#91b0d4";
    ctx.fillRect(stX - 33, stY - 18, 66, 1);
    ctx.fillRect(stX - 33, stY + 18, 66, 1);
    ctx.fillRect(stX - 33, stY - 18, 1, 37);
    ctx.fillRect(stX + 33, stY - 18, 1, 37);
    ctx.fillRect(stX, stY - 18, 1, 37);
    // Центральный пиксельный круг
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      ctx.fillRect(Math.round(stX + Math.cos(ang) * 7), Math.round(stY + Math.sin(ang) * 7), 1, 1);
    }
    // Пиксельные футбольные ворота
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(stX - 36, stY - 6, 3, 1); ctx.fillRect(stX - 36, stY + 6, 3, 1); ctx.fillRect(stX - 36, stY - 6, 1, 13);
    ctx.fillRect(stX + 34, stY - 6, 3, 1); ctx.fillRect(stX + 34, stY + 6, 3, 1); ctx.fillRect(stX + 36, stY - 6, 1, 13);

    // 3. Расчищенные брусчатые площадки перед гимназией и парковка перед «Астроном»
    drawPavedArea(ctx, 145, 178, 142, 43, "#8b98ad", true);
    drawPavedArea(ctx, 832, 182, 178, 44, "#5f6a7d", false);
    ctx.fillStyle = "#d9e6f7";
    for (let px = 845; px <= 995; px += 23) ctx.fillRect(px, 188, 2, 14);

    // 4. 16-битные тротуары из мелкой шахматной брусчатки (6×4 пикселей, НЕ 28px кубики!)
    drawPavedArea(ctx, 0, 220, PW, 61, "#97a5b8", true);
    drawPavedArea(ctx, 0, 364, PW, 38, "#8e9cb0", true);
    // Органичные волнистые сугробы по краям тротуаров
    for (let sx = 0; sx < PW; sx++) {
      const topH = Math.round(3 + Math.sin(sx * 0.11) * 1.6 + Math.cos(sx * 0.27) * 0.9);
      const botH = Math.round(3 + Math.cos(sx * 0.09) * 1.5 + Math.sin(sx * 0.23) * 0.9);
      ctx.fillStyle = "#eef6ff";
      ctx.fillRect(sx, 219, 1, topH);
      ctx.fillStyle = "#c2d5ed";
      ctx.fillRect(sx, 219 + topH, 1, 1);

      ctx.fillStyle = "#eef6ff";
      ctx.fillRect(sx, 402 - botH, 1, botH + 2);
      ctx.fillStyle = "#c2d5ed";
      ctx.fillRect(sx, 401 - botH, 1, 1);
    }

    // 5. МЕЛКОЗЕРНИСТЫЙ 16-БИТНЫЙ ЗИМНИЙ АСФАЛЬТ (ул. Кирова -> ул. Йывана Кырли)
    ctx.fillStyle = "#292e3b";
    ctx.fillRect(0, 281, PW, 83);
    for (let y = 282; y < 363; y++) {
      for (let x = 0; x < PW; x++) {
        const v = hashMap(x * 3 + 7, y * 5 + 11);
        if (v > 0.84) {
          ctx.fillStyle = "#353c4d";
          ctx.fillRect(x, y, 1, 1);
        } else if (v < 0.14) {
          ctx.fillStyle = "#202430";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Мокрые колеи от шин маршруток и машин
    ctx.fillStyle = "rgba(16, 20, 30, 0.35)";
    ctx.fillRect(0, 297, PW, 4); ctx.fillRect(0, 311, PW, 4);
    ctx.fillRect(0, 333, PW, 4); ctx.fillRect(0, 347, PW, 4);

    // Снежная каша вдоль бордюров дороги (волнистый пиксельный край!)
    for (let sx = 0; sx < PW; sx++) {
      const d1 = Math.round(2 + Math.sin(sx * 0.17) * 1.4 + (hashMap(sx, 77) > 0.6 ? 1 : 0));
      const d2 = Math.round(2 + Math.cos(sx * 0.15) * 1.4 + (hashMap(sx, 99) > 0.6 ? 1 : 0));
      ctx.fillStyle = "#dce9fa";
      ctx.fillRect(sx, 281, 1, d1);
      ctx.fillRect(sx, 363 - d2, 1, d2);
    }

    // Заснеженные бетонные бордюры с швами
    ctx.fillStyle = "#d9e6f7";
    ctx.fillRect(0, 279, PW, 3);
    ctx.fillRect(0, 362, PW, 3);
    ctx.fillStyle = "#6e7c94";
    for (let bx = 0; bx < PW; bx += 12) {
      ctx.fillRect(bx, 279, 1, 3);
      ctx.fillRect(bx, 362, 1, 3);
    }

    // Пунктирная белая разметка
    ctx.fillStyle = "#e6effc";
    for (let dx = 10; dx < PW; dx += 33) ctx.fillRect(dx, 321, 18, 2);

    // 3 пиксельных пешеходных перехода «зебра»
    [162, 512, 857].forEach((zx) => {
      for (let zy = 287; zy <= 354; zy += 9) {
        ctx.fillStyle = "#e8f1fc";
        ctx.fillRect(zx, zy, 27, 5);
        ctx.fillStyle = "#bccae0";
        ctx.fillRect(zx, zy + 4, 27, 1);
      }
    });

    // Металлическое ограждение в инее вдоль ул. Кирова
    const railSegments = [
      [20, 155], [198, 240], [300, 505], [548, 553], [608, 850], [892, 902], [958, 1120],
    ];
    railSegments.forEach(([x1, x2]) => {
      ctx.fillStyle = "#6c778c";
      ctx.fillRect(x1, 275, x2 - x1, 2);
      ctx.fillStyle = "#eef6ff";
      ctx.fillRect(x1, 274, x2 - x1, 1);
      for (let rx = x1; rx <= x2; rx += 7) {
        ctx.fillStyle = "#5b6578";
        ctx.fillRect(rx, 274, 1, 5);
      }
    });

    // Бетонные столбы и пиксельные провода ЛЭП по южной обочине (0 гладких кривых!)
    const poles = [90, 280, 480, 680, 880, 1060];
    ctx.fillStyle = "rgba(22, 28, 44, 0.55)";
    for (let i = 0; i < poles.length - 1; i++) {
      const x1 = poles[i];
      const x2 = poles[i + 1];
      for (let x = x1; x <= x2; x++) {
        const u = (x - x1) / (x2 - x1);
        const wy = Math.round(369 + Math.sin(u * Math.PI) * 6);
        ctx.fillRect(x, wy, 1, 1);
      }
    }
    poles.forEach((px) => {
      ctx.fillStyle = "#2b3242";
      ctx.fillRect(px - 2, 368, 4, 31);
      ctx.fillStyle = "#8a96ab";
      ctx.fillRect(px - 1, 368, 2, 30);
      ctx.fillStyle = "#e0ebf8";
      ctx.fillRect(px - 1, 368, 1, 30);
    });

    return c;
  }

  function drawPavedArea(ctx, x, y, w, h, baseCol, isBrick) {
    ctx.fillStyle = baseCol;
    ctx.fillRect(x, y, w, h);
    if (!isBrick) {
      // Зернистая парковка перед Астроном
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          const v = hashMap(px * 2 + 5, py * 3 + 9);
          if (v > 0.85) { ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(px, py, 1, 1); }
          else if (v < 0.12) { ctx.fillStyle = "rgba(15,20,32,0.12)"; ctx.fillRect(px, py, 1, 1); }
        }
      }
      return;
    }
    // Мелкая 16-битная тротуарная брусчатка (6×4 пикселя в шахматку!)
    for (let ty = y; ty < y + h; ty += 4) {
      const rowOff = (((ty - y) / 4) % 2) * 3;
      for (let tx = x - rowOff; tx < x + w; tx += 6) {
        const bx = Math.max(x, tx);
        const bw = Math.min(x + w, tx + 6) - bx;
        const bh = Math.min(4, y + h - ty);
        if (bw <= 0 || bh <= 0) continue;
        const v = hashMap(tx + 17, ty + 23);
        if (v > 0.72) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
          ctx.fillRect(bx, ty, bw, bh);
        } else if (v < 0.25) {
          ctx.fillStyle = "rgba(24, 32, 48, 0.09)";
          ctx.fillRect(bx, ty, bw, bh);
        }
        ctx.fillStyle = "rgba(32, 42, 62, 0.18)";
        ctx.fillRect(bx, ty, bw, 1);
        ctx.fillRect(bx, ty, 1, bh);
      }
    }
  }

  // Высокопиксельные берёзы и ели вдоль улиц Медведево и у «Астрона»
  const MAP_TREES = [
    { x: 95, y: 210, kind: "birch" }, { x: 250, y: 185, kind: "birch" },
    { x: 585, y: 215, kind: "birch" }, { x: 605, y: 385, kind: "birch" },
    { x: 955, y: 215, kind: "birch" }, { x: 1020, y: 345, kind: "pine" },
    { x: 1180, y: 210, kind: "birch" }, { x: 1320, y: 310, kind: "birch" },
    { x: 1470, y: 230, kind: "pine" }, { x: 1585, y: 350, kind: "birch" },
    { x: 2070, y: 235, kind: "birch" }, { x: 2155, y: 380, kind: "pine" },
    // Южная сторона дороги
    { x: 120, y: 865, kind: "birch" }, { x: 340, y: 880, kind: "pine" },
    { x: 640, y: 865, kind: "birch" }, { x: 890, y: 885, kind: "birch" },
    { x: 1190, y: 870, kind: "pine" }, { x: 1480, y: 880, kind: "birch" },
    { x: 1810, y: 870, kind: "birch" }, { x: 2090, y: 885, kind: "pine" },
  ];

  const MAP_LAMPS = [
    [220, 452], [580, 452], [940, 452], [1300, 452], [1640, 452], [2020, 452],
    [280, 790], [720, 790], [1160, 790], [1600, 790], [2000, 790],
  ];

  // Живой трафик (машины по встречной нижней полосе!)
  const STREET_CARS = [
    { x: 2200, y: 696, speed: 125, col: "#3d6b99", left: true },
    { x: 1250, y: 696, speed: 110, col: "#b83b46", left: true },
    { x: 420, y: 696, speed: 138, col: "#d9dce3", left: true },
  ];

  function canWalkTo(nx, ny) {
    if (state.interior) {
      const room = state.interior.room;
      if (state.schoolQuest) {
        const sq = state.schoolQuest;
        if (sq.stage === "boss_fight") {
          // Свободное 2D-движение по просторной арене кабинета во время боя с Королёвой!
          if (nx >= 390 && nx <= 905 && ny >= 256 && ny <= 488) return true;
          const cx = state.player.x;
          const cy = state.player.y;
          if (cx < 390 || cx > 905 || cy < 256 || cy > 488) {
            const distSq = (px, py) => {
              const dx = px < 390 ? 390 - px : (px > 905 ? px - 905 : 0);
              const dy = py < 256 ? 256 - py : (py > 488 ? py - 488 : 0);
              return dx * dx + dy * dy;
            };
            return distSq(nx, ny) < distSq(cx, cy);
          }
          return false;
        }
        return false; // во время урока сидим за партой!
      }
      if (nx < 54 || nx > room.w - 54 || ny < 146 || ny > room.h - 42) return false;
      if (room.id === "dasha_house" && !state.car) {
        const yc = yardCar();
        if (Math.abs(nx - yc.x) < 44 && ny > yc.y - 30 && ny < yc.y + 12) return false;
      }
      const pw = 18;
      const phTop = 10;
      const phBot = 6;
      for (const c of room.colliders) {
        if (
          nx + pw > c.x &&
          nx - pw < c.x + c.w &&
          ny + phBot > c.y &&
          ny - phTop < c.y + c.h
        ) {
          return false;
        }
      }
      return true;
    }
    if (window.TrailWorld) {
      return nx >= 110 && nx <= window.TrailWorld.W - 110 && ny >= 120 && ny <= window.TrailWorld.H - 110
        && !footHitsObstacle(nx, ny, 13, 8, false);
    }
    if (nx < 55 || nx > WORLD.w - 55 || ny < 224 || ny > WORLD.h - 48) return false;
    // Не даём проходить сквозь сами корпуса школы, дома Даши и Астрона (оставляем двери свободными!)
    const buildingBlocks = [
      { x: 315, y: 245, w: 215, h: 120 },   // Медведевская гимназия
      { x: 1030, y: 245, w: 220, h: 125 },  // Дом Даши (ул. Мира, 18)
      { x: 1745, y: 255, w: 190, h: 125 },  // Фитнес-клуб Астрон
      { x: 96, y: 248, w: 130, h: 98 },     // Кирпичное здание слева от школы
    ];
    for (const b of buildingBlocks) {
      if (nx + 16 > b.x && nx - 16 < b.x + b.w && ny + 6 > b.y && ny - 10 < b.y + b.h) {
        return false;
      }
    }
    return true;
  }

  /* ==================== A* ПОИСК ПУТИ ПО КЛИКУ / ТАПУ ПО МЕСТНОСТИ ==================== */
  function findNearestWalkable(gx, gy) {
    if (canWalkTo(gx, gy)) return { x: gx, y: gy };
    for (let rad = 16; rad <= 176; rad += 16) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const tx = gx + Math.cos(ang) * rad;
        const ty = gy + Math.sin(ang) * rad;
        if (canWalkTo(tx, ty)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  function computeWalkPath(sx, sy, rawGx, rawGy) {
    const goalPt = findNearestWalkable(rawGx, rawGy);
    if (!goalPt) return [];
    const gx = goalPt.x;
    const gy = goalPt.y;

    // Если прямая линия полностью свободна - идём напрямик без лишних изгибов
    const directDist = Math.hypot(gx - sx, gy - sy);
    const steps = Math.max(2, Math.ceil(directDist / 4));
    let clearLine = true;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      if (!canWalkTo(sx + (gx - sx) * u, sy + (gy - sy) * u)) {
        clearLine = false;
        break;
      }
    }
    if (clearLine) return [{ x: gx, y: gy }];

    // 2D сетка A* (шаг 20px - быстро и огибает любые здания, столы и перегородки!)
    const STEP = 20;
    const maxW = state.interior ? state.interior.room.w : window.TrailWorld?.W || WORLD.w;
    const maxH = state.interior ? state.interior.room.h : window.TrailWorld?.H || WORLD.h;
    const cols = Math.ceil(maxW / STEP);
    const rows = Math.ceil(maxH / STEP);

    const startC = Math.max(0, Math.min(cols - 1, Math.round(sx / STEP)));
    const startR = Math.max(0, Math.min(rows - 1, Math.round(sy / STEP)));
    const goalC = Math.max(0, Math.min(cols - 1, Math.round(gx / STEP)));
    const goalR = Math.max(0, Math.min(rows - 1, Math.round(gy / STEP)));

    const key = (c, r) => r * cols + c;
    // Проверяем каждую клетку только один раз за поиск, включая углы
    // диагоналей. Новый поиск учитывает новую позицию припаркованной Audi.
    const free = new Int8Array(rows * cols);
    const walkable = (c, r) => {
      const k = key(c, r);
      if (!free[k]) free[k] = canWalkTo(c * STEP, r * STEP) ? 1 : -1;
      return free[k] > 0;
    };
    const startK = key(startC, startR);
    const goalK = key(goalC, goalR);

    const open = [startK];
    const openSet = new Set([startK]);
    const closed = new Set();
    const cameFrom = new Map();
    const gScore = new Map([[startK, 0]]);
    const fScore = new Map([[startK, Math.hypot(goalC - startC, goalR - startR)]]);

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41],
    ];

    let iters = 0;
    let reached = startK;
    let bestH = Infinity;

    while (open.length > 0 && iters < rows * cols) {
      iters += 1;
      let bestIdx = 0;
      let bestF = fScore.get(open[0]) ?? Infinity;
      for (let i = 1; i < open.length; i++) {
        const f = fScore.get(open[i]) ?? Infinity;
        if (f < bestF) { bestF = f; bestIdx = i; }
      }
      const cur = open[bestIdx];
      open.splice(bestIdx, 1);
      openSet.delete(cur);

      if (cur === goalK) { reached = cur; break; }
      closed.add(cur);

      const cc = cur % cols;
      const cr = Math.floor(cur / cols);
      const hCur = Math.hypot(goalC - cc, goalR - cr);
      if (hCur < bestH) { bestH = hCur; reached = cur; }

      for (const [dc, dr, cost] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nk = key(nc, nr);
        if (closed.has(nk)) continue;
        if (nk !== goalK && !walkable(nc, nr)) continue;
        if (dc !== 0 && dr !== 0 && (!walkable(cc, nr) || !walkable(nc, cr))) continue;

        const tentG = (gScore.get(cur) ?? Infinity) + cost;
        if (tentG < (gScore.get(nk) ?? Infinity)) {
          cameFrom.set(nk, cur);
          gScore.set(nk, tentG);
          fScore.set(nk, tentG + Math.hypot(goalC - nc, goalR - nr));
          if (!openSet.has(nk)) {
            open.push(nk);
            openSet.add(nk);
          }
        }
      }
    }

    const raw = [];
    let trace = reached;
    while (trace !== undefined && trace !== startK) {
      const tc = trace % cols;
      const tr = Math.floor(trace / cols);
      raw.push({ x: tc * STEP, y: tr * STEP });
      trace = cameFrom.get(trace);
    }
    raw.reverse();
    if (reached === goalK && raw.length) {
      raw[raw.length - 1] = { x: gx, y: gy };
    } else if (reached === goalK) {
      raw.push({ x: gx, y: gy });
    }
    return raw;
  }

  /* ==================== RPG-ДИАЛОГИ, КВЕСТЫ И ДОСТИЖЕНИЯ ==================== */
  const SPEAKER_NAMES = {
    misha: "МИША",
    dasha: "ДАША",
    koroleva: "КОРОЛЁВА ",
    gopnik: "ГОПНИК",
    bus: "МАРШРУТКА №30",
    cashier: "КАССИР К&Б",
  };

  function inferDialogueMeta(text) {
    const t = String(text || "");
    if (t.includes("Королёва") || t.includes("УЯЗВИМА") || t.includes("ДОСТАЁМ")) {
      return { who: "koroleva", expr: t.includes("5 автоматом") ? "defeated" : "rage" };
    }
    if (t.includes("30-") || t.includes("30-ке") || t.includes("маршрутке") || t.includes("Приехали")) {
      return { who: "bus", expr: "happy" };
    }
    if (t.includes("Даша") || t.includes("Остановка Даши") || t.includes("Астрон")) {
      return { who: "dasha", expr: "happy" };
    }
    return { who: "misha", expr: "happy" };
  }

  function showDialogue(who, text, opts) {
    const o = opts || {};
    const d = state.dialogue;
    d.active = true;
    d.who = who || "misha";
    d.expr = o.expr || "happy";
    d.fullText = String(text || "");
    d.shownLen = 0;
    d.timer = o.timer || 4.4;
    d.typeTimer = 0;

    const box = $("rpg-dialogue");
    const spk = $("rpg-speaker");
    const txt = $("rpg-text");
    const hintEl = $("rpg-next-hint");
    if (!box || !spk || !txt) return;

    spk.textContent = o.speaker || SPEAKER_NAMES[d.who] || "Миша";
    if (hintEl) hintEl.textContent = state.dialogueSeq ? "нажми, чтобы продолжить" : "далее";
    txt.textContent = "";
    box.classList.remove("hidden");
    document.body.classList.add("dialogue-open");
  }

  function hideDialogue() {
    state.dialogue.active = false;
    state.speechBubble = null;
    const box = $("rpg-dialogue");
    if (box) box.classList.add("hidden");
    document.body.classList.remove("dialogue-open");
    if (!state.dialogueSeq) document.body.classList.remove("dialogue-seq-open");
  }

  function finishDialogueSeq() {
    const seq = state.dialogueSeq;
    if (!seq) return false;
    const cb = seq.onDone;
    state.dialogueSeq = null;
    document.body.classList.remove("dialogue-seq-open");
    hideDialogue();
    if (cb) cb();
    return true;
  }

  function playDialogueSeq(lines, onDone, opts) {
    if (!Array.isArray(lines) || !lines.length) {
      if (onDone) onDone();
      return;
    }
    const o = opts || {};
    clearInputs();
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    state.trail.pendingSit = null;
    state.trail.route = [];
    state.trail.targetS = null;
    state.trail.targetOff = null;
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.frame = 0;
    if (state.trailCar) {
      state.trailCar.vx = 0;
      state.trailCar.vy = 0;
      state.trailCar.drifting = false;
      state.trailCar.driftAmount = 0;
    }
    state.emote = null;
    setDiaryMobileOpen(false);
    state.nearSpot = null;
    if ($("map-prompt")) $("map-prompt").classList.add("hidden");

    state.dialogueSeq = {
      lines,
      i: 0,
      onDone: onDone || null,
      focus: o.focus || null,
    };
    document.body.classList.add("dialogue-seq-open");
    const first = lines[0];
    showDialogue(first.who || "misha", first.text || "", {
      expr: first.expr || "happy",
      speaker: first.speaker,
      timer: first.timer || 7.5,
    });
  }

  function advanceDialogueSeq() {
    const seq = state.dialogueSeq;
    if (!seq) return false;
    const d = state.dialogue;
    if (d.active && d.shownLen < d.fullText.length) {
      d.shownLen = d.fullText.length;
      const txt = $("rpg-text");
      if (txt) txt.textContent = d.fullText;
      return true;
    }
    seq.i += 1;
    if (seq.i < seq.lines.length) {
      const nxt = seq.lines[seq.i];
      showDialogue(nxt.who || "misha", nxt.text || "", {
        expr: nxt.expr || "happy",
        speaker: nxt.speaker,
        timer: nxt.timer || 7.5,
      });
    } else {
      finishDialogueSeq();
    }
    return true;
  }

  let storyOverlayTimer = null;
  let storyOverlayBeatTimer = null;
  function stopStoryOverlay() {
    if (storyOverlayTimer) {
      clearTimeout(storyOverlayTimer);
      storyOverlayTimer = null;
    }
    if (storyOverlayBeatTimer) {
      clearTimeout(storyOverlayBeatTimer);
      storyOverlayBeatTimer = null;
    }
    state.overlayActive = false;
    state.overlaySkipFn = null;
    const ov = $("story-overlay");
    if (ov) {
      ov.classList.add("hidden");
      ov.classList.remove("is-countdown", "is-romance");
      const heartsRow = ov.querySelector(".story-overlay-hearts");
      if (heartsRow) heartsRow.remove();
    }
  }

  function playRomanceClosedDoorOverlay(onDone, customText, beatText) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl) {
      if (onDone) onDone();
      return;
    }
    let finished = false;
    const finishNow = () => {
      if (finished) return;
      finished = true;
      stopStoryOverlay();
      if (onDone) onDone();
    };
    state.overlayActive = true;
    state.overlaySkipFn = finishNow;
    clearInputs();
    ov.classList.remove("hidden", "is-countdown");
    ov.classList.add("is-romance");
    const inner = ov.querySelector(".story-overlay-inner");
    if (inner) {
      const oldHearts = inner.querySelector(".story-overlay-hearts");
      if (oldHearts) oldHearts.remove();
      const heartsDiv = document.createElement("div");
      heartsDiv.className = "story-overlay-hearts";
      heartsDiv.innerHTML = pxIconHtml("heart") + pxIconHtml("heart") + pxIconHtml("heart");
      inner.insertBefore(heartsDiv, inner.firstChild);
    }
    const baseCaption = customText || "Зашли к Даше домой и занялись сексом";
    txtEl.textContent = baseCaption;
    if (subEl) subEl.textContent = "Пробел или тап — далее";
    Sfx.foley("whoosh", 0.10);
    storyOverlayBeatTimer = setTimeout(() => {
      if (finished) return;
      txtEl.textContent = beatText || `${baseCaption} · Лучший вечер сентября`;
      playSfx("blip");
    }, 1450);
    storyOverlayTimer = setTimeout(finishNow, 3400);
  }

  function playOverlayLines(lines, onDone) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl || !Array.isArray(lines) || !lines.length) {
      if (onDone) onDone();
      return;
    }
    state.overlayActive = true;
    clearInputs();
    ov.classList.remove("hidden", "is-countdown");
    if (subEl) subEl.textContent = "";
    let idx = 0;
    const showNext = () => {
      if (idx >= lines.length) {
        stopStoryOverlay();
        if (onDone) onDone();
        return;
      }
      const line = lines[idx++];
      txtEl.textContent = line;
      playSfx("blip");
      const dur = line === "…" ? 1200 : 1700;
      storyOverlayTimer = setTimeout(showNext, dur);
    };
    showNext();
  }

  function playFinaleCountdown(onDone) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl) {
      if (onDone) onDone();
      return;
    }
    state.overlayActive = true;
    clearInputs();
    ov.classList.remove("hidden");
    ov.classList.add("is-countdown");
    if (subEl) subEl.textContent = "До Нового 2027 года…";
    let n = 10;
    const tick = () => {
      if (n >= 1) {
        txtEl.textContent = String(n);
        playSfx("blip");
        n -= 1;
        storyOverlayTimer = setTimeout(tick, 600);
      } else {
        txtEl.textContent = "С НОВЫМ 2027! ";
        if (subEl) subEl.textContent = "Даша  Миша";
        playSfx("ach");
        storyOverlayTimer = setTimeout(() => {
          stopStoryOverlay();
          if (onDone) onDone();
        }, 1000);
      }
    };
    tick();
  }

  function storyRequirement(idx) {
    const s = state.story;
    if (idx === 1 && !s.febLesson) {
      return { hint: "Сначала сходи на урок в гимназию ", quest: "Зайди в гимназию на урок " };
    }
    if (idx === 2 && s.flowers.length < 3) {
      return {
        hint: `Собери 3 цветочка по дороге  (${s.flowers.length}/3)`,
        quest: `Собери 3 цветочка по дороге  (${s.flowers.length}/3)`,
      };
    }
    if (idx === 4 && !s.bonya) {
      return { hint: "Погладь Боню ", quest: "Погладь Боню " };
    }
    if (idx === 6 && s.july < 3) {
      if (s.july === 2) {
        return { hint: "Сядь на нашу лавочку с газявой и хрумками ", quest: "Сядь на нашу лавочку " };
      }
      return { hint: "Зайди в «Красное&Белое» за газявой и хрумками ", quest: "Зайди в «Красное&Белое» " };
    }
    if (idx === 7 && !s.aug) {
      return { hint: "Потренируйся в «Астроне» ", quest: "Потренируйся в «Астроне» " };
    }
    if (idx === 8 && !s.sep) {
      return { hint: "Заглянем к тебе домой в сентябре", quest: "Заглянем к тебе домой в сентябре" };
    }
    if (idx === 9 && s.octLamps.length < 4) {
      return {
        hint: `Зажги 4 фонаря по дороге  (${s.octLamps.length}/4)`,
        quest: `Зажги 4 фонаря по дороге  (${s.octLamps.length}/4)`,
      };
    }
    if (idx === 10 && !s.nov) {
      return { hint: "Дойти вместе до твоего подъезда №2", quest: "Дойти вместе до твоего подъезда №2" };
    }
    return null;
  }

  function startCutscene(kind, x, y, dur) {
    clearInputs();
    hideDialogue();
    state.storyCutscene = { kind, x, y, t: 0, dur: dur || 3.2, sparkTimer: 0 };
    const capEl = $("cine-caption");
    if (capEl) {
      capEl.textContent = kind === "july_bench" ? "Газява, хрумки и тёплый закат на нашей лавочке" : "";
    }
    document.body.classList.add("cinematic-open");
    $("map-prompt").classList.add("hidden");
    playSfx("ach");
  }

  function finishStoryCutscene() {
    if (!state.storyCutscene) return;
    const doneKind = state.storyCutscene.kind;
    state.storyCutscene = null;
    if (!state.cinematic) {
      document.body.classList.remove("cinematic-open");
    }
    state.camZoom.target = 1;
    state.camZoom.focusX = null;
    state.camZoom.focusY = null;
    clearInputs();
    if (doneKind === "july_bench") {
      setSpeech("Газява, хрумки и закат на нашей лавочке!", 3.6, "dasha", "love");
    }
  }

  function exitWorldPose(restorePos) {
    if (!state.worldPose) return;
    if (restorePos !== false && typeof state.worldPose.standX === "number" && typeof state.worldPose.standY === "number") {
      state.player.x = state.worldPose.standX;
      state.player.y = state.worldPose.standY;
    }
    state.worldPose = null;
    document.body.classList.remove("world-pose-open");
    updateLawnButtonLabel();
  }

  function setSpeech(text, timer, who, expr) {
    // Всплывающие подсказки не должны отменять диалог и его onDone.
    if (state.dialogueSeq) return;
    if (!text) { hideDialogue(); return; }
    const meta = who ? { who, expr: expr || "happy" } : inferDialogueMeta(text);
    state.speechBubble = { text, timer: timer || 4 };
    showDialogue(meta.who, text, { expr: meta.expr, timer: timer || 4 });
  }

  const VISIBLE_TYPE_CHAR_RE = /[A-Za-zА-Яа-яЁё0-9]/;

  function updateDialogue(dt) {
    const d = state.dialogue;
    if (!d.active) return;
    if (d.shownLen < d.fullText.length) {
      const prevLen = d.shownLen;
      d.typeTimer += dt * 46;
      const nextLen = Math.min(d.fullText.length, Math.floor(d.typeTimer));
      if (nextLen > prevLen) {
        const added = d.fullText.slice(prevLen, nextLen);
        d.shownLen = nextLen;
        const txt = $("rpg-text");
        if (txt) txt.textContent = d.fullText.slice(0, d.shownLen);
        if (VISIBLE_TYPE_CHAR_RE.test(added)) {
          Sfx.typeTick();
        }
      }
    } else {
      d.timer -= dt;
      if (d.timer <= 0) {
        if (state.dialogueSeq) advanceDialogueSeq();
        else hideDialogue();
      }
    }
  }

  if ($("rpg-dialogue")) {
    $("rpg-dialogue").addEventListener("click", () => {
      if (state.dialogueSeq) {
        advanceDialogueSeq();
        return;
      }
      const d = state.dialogue;
      if (d.shownLen < d.fullText.length) {
        d.shownLen = d.fullText.length;
        $("rpg-text").textContent = d.fullText;
      } else {
        hideDialogue();
      }
    });
  }

  function unlockAchievement(id, title) {
    if (!id || state.achievements.has(id)) return;
    state.achievements.add(id);
    saveAchievements();
    const toast = $("achievement-toast");
    const tEl = $("ach-title");
    if (!toast || !tEl) return;
    tEl.textContent = title;
    toast.classList.remove("hidden");
    playSfx("ach");
    if (state.achTimer) clearTimeout(state.achTimer);
    state.achTimer = setTimeout(() => toast.classList.add("hidden"), 3600);
  }

  function touchControls() {
    return document.documentElement.classList.contains("force-touch")
      || Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  function actionHint(label) {
    return touchControls() ? label : `E · ${label}`;
  }

  function yardControlsHint() {
    return touchControls() ? "Жми «Удар» и уклоняйся кнопкой «Рывок»!" : "Пробел — удар, Shift — рывок";
  }

  function updateQuestPill() {
    const pill = $("quest-pill");
    const txt = $("quest-text");
    if (!pill || !txt) return;
    if (state.schoolQuest || state.yardQuest) {
      pill.classList.add("hidden");
      return;
    }
    pill.classList.remove("hidden");
    const gymGamesCount = GYM_GAMES.length;
    const gymDoneCount = GYM_GAMES.filter((id) => state.gymDone.has(id)).length;
    const { total, viewed } = getStats();

    if (state.interior && state.interior.landmark === "dasha_house") {
      if (state.swing) {
        txt.textContent = "Жми E — раскачать · Движение — слезть";
        return;
      }
      const activeQ = getActiveQuestId();
      const isAutumnVisit = activeQ === "q-autumn";
      window.__yardPeacefulAutumn = isAutumnVisit;
      if (isAutumnVisit) {
        if (!state.story.sep) {
          window.__yardArrowTarget = "podiezd";
          txt.textContent = "Шаг 6: зайди с Дашей в подъезд №2 (E у двери)";
        } else {
          window.__yardArrowTarget = "exit";
          txt.textContent = "Выйди со двора на улицу — идём зажигать 4 осенних фонаря!";
        }
      } else if (!state.gymDone.has("yard_gopniks") && !state.story.nov) {
        window.__yardArrowTarget = "";
        txt.textContent = "Провожу тебя до подъезда №2 — защитим двор от гопников!";
      } else if (!state.story.nov) {
        window.__yardArrowTarget = "podiezd";
        txt.textContent = "Двор чист · Зайди в подъезд №2 (E у двери)";
      } else {
        window.__yardArrowTarget = "exit";
        txt.textContent = "Подъезд №2 · Все 7 страниц готовы — выходи к Финалу 2026!";
      }
      return;
    }

    if (state.interior && state.interior.landmark === "podiezd") {
      const activeQ = getActiveQuestId();
      if (!state.story.sep && activeQ === "q-autumn") {
        window.__podiezdArrowTarget = "apt";
        txt.textContent = "Поднимись по правой лестнице к двери квартиры Даши №24 (E)";
      } else if (state.story.sep && activeQ === "q-autumn") {
        window.__podiezdArrowTarget = "exit";
        txt.textContent = "Вечер у Даши прошёл отлично · Спускайся во двор к осенним фонарям!";
      } else if (!state.story.nov) {
        window.__podiezdArrowTarget = "window";
        txt.textContent = "Подойди в наш уголок у окна между лестницами (E)";
      } else {
        window.__podiezdArrowTarget = "exit";
        txt.textContent = "Все 7 страниц Дневника пройдены · Выходи во двор и к Финалу 2026!";
      }
      return;
    }

    if (state.interior && state.interior.landmark === "kb_shop") {
      const hasSoda = state.story.bag.includes("soda");
      const hasHrumki = state.story.bag.includes("hrumki");
      if (state.story.july >= 2) {
        txt.textContent = "Бежим на нашу закатную лавочку на бульваре";
      } else if (hasSoda && hasHrumki) {
        txt.textContent = "Оплати покупки на кассе";
      } else {
        txt.textContent = hasSoda ? "Осталось взять хрумки" : hasHrumki ? "Осталось взять газяву" : "Возьми газяву и хрумки";
      }
      return;
    }

    if (state.interior && state.interior.landmark === "gym") {
      window.__gymAllDone = gymDoneCount >= gymGamesCount;
      if (gymDoneCount < gymGamesCount) {
        txt.textContent = `Тренировка в «Астроне» (${gymDoneCount}/${gymGamesCount})`;
      } else {
        txt.textContent = "Все 5 тренажёров пройдены · Выйди из «Астрона» к следующему шагу!";
      }
      return;
    }

    if (state.interior && state.interior.landmark === "school") {
      txt.textContent = state.story.febLesson
        ? "Урок пройден · Можем возвращаться гулять"
        : "Пройди направо в класс на урок";
      return;
    }

    // Открытый 2D-мир 2026: тёплая хронология через найденный «Дневник 2026» + свобода открытого мира!
    const TW = window.TrailWorld;
    const distInfo = TW && typeof TW.districtAt === "function"
      ? TW.districtAt(state.player.x, state.player.y)
      : { name: "Йошкар-Ола 2026" };
    if (!state.story.diaryFound) {
      txt.textContent = `${distInfo.name} · Подними на тропинке «Дневник 2026»`;
      return;
    }
    if (state.trailCar && state.trailCar.driving) {
      txt.textContent = touchControls() ? `${distInfo.name} · За рулём Audi RS` : `${distInfo.name} · За рулём · H — сигнал`;
      return;
    }
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (state.trail.waypoint && state.trail.waypoint.label) {
      const distM = Math.round(Math.hypot(state.trail.waypoint.x - state.player.x, state.trail.waypoint.y - state.player.y) / 10);
      const matchedQ = qs.find((q) => q.id === state.trail.waypoint.id && !q.done);
      if (matchedQ) {
        txt.textContent = `${distInfo.name} · Шаг ${matchedQ.stepNum}/${qs.length}: ${matchedQ.navLabel || matchedQ.label} (${distM}м)`;
      } else {
        txt.textContent = `${distInfo.name} · К цели: ${state.trail.waypoint.label} (${distM}м)`;
      }
      return;
    }
    txt.textContent = nextQ
      ? `${distInfo.name} · Шаг ${nextQ.stepNum}/${qs.length}: ${nextQ.navLabel || nextQ.label}`
      : `${distInfo.name} · Все ${qs.length} страниц пройдены — идём к сердцу 2026!`;
  }

  function findSpotAtWorldPoint(wx, wy) {
    if (state.interior) {
      const items = state.interior.room.interactables || [];
      for (const it of items) {
        if (Math.hypot(wx - it.x, wy - it.y) <= (it.radius || 58)) return it;
      }
      return null;
    }
    for (const sp of getInteractiveSpots()) {
      const hitBuilding = sp.kind === "building" && Math.abs(wx - sp.x) < 105 && wy < sp.y + 35 && wy > sp.y - 165;
      const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 46;
      if (hitBuilding || hitDoor) return sp;
    }
    return null;
  }

  function startMarshrutkaRide(direction) {
    if (state.bus.active) return;
    clearInputs();
    state.bus.active = true;
    state.bus.timer = 0;
    playSfx("horn");
    if (direction === "to_astron") {
      state.bus.phase = "board_misha";
      state.bus.x = WORLD.stopMedvedevoX;
      state.bus.y = 608;
      state.bus.facingLeft = false;
      state.bus.hasMisha = true;
      state.bus.hasDasha = false;
      state.bus.dashaWaiting = true;
      state.bus.dashaRunX = WORLD.stopDashaX;
      state.bus.dashaRunY = 532;
      setSpeech("Сажусь в 30-ю в Медведево! Сейчас за тобой заеду!", 3.2, "misha", "happy");
    } else {
      state.bus.phase = "to_medvedevo";
      state.bus.x = WORLD.stopAstronX;
      state.bus.y = 608;
      state.bus.facingLeft = true;
      state.bus.hasMisha = true;
      state.bus.hasDasha = true;
      state.bus.dashaWaiting = false;
      setSpeech("Едем на маршрутке №30 обратно в родное Медведево! ", 3.8, "dasha", "love");
    }
  }

  function updateMarshrutkaRide(dt) {
    // Живой трафик машин на нижней полосе
    STREET_CARS.forEach((car) => {
      car.x -= car.speed * dt;
      if (car.x < -120) car.x = WORLD.w + 120;
    });

    const b = state.bus;
    if (!b.active) return;

    if (b.phase === "board_misha") {
      b.timer += dt;
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.timer > 0.75) {
        b.phase = "to_dasha";
        b.timer = 0;
      }
    } else if (b.phase === "to_dasha") {
      b.x += 340 * dt;
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.x >= WORLD.stopDashaX) {
        b.x = WORLD.stopDashaX;
        b.phase = "pickup_dasha";
        b.timer = 0;
        setSpeech("Я уже здесь! Бегу к тебе в 30-ю ", 2.8, "dasha", "love");
      }
    } else if (b.phase === "pickup_dasha") {
      b.timer += dt;
      // Даша подбегает с остановки к двери маршрутки!
      b.dashaRunY = Math.min(600, b.dashaRunY + 95 * dt);
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.timer > 0.95) {
        b.hasDasha = true;
        b.dashaWaiting = false;
        b.phase = "to_astron";
        b.timer = 0;
        setSpeech("Вдвоём в 30-ке! Мчим прямо в «Астрон» ", 3.4, "misha", "love");
      }
    } else if (b.phase === "to_astron") {
      b.x += 390 * dt;
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.x >= WORLD.stopAstronX) {
        b.x = WORLD.stopAstronX;
        b.active = false;
        b.phase = "idle";
        b.hasMisha = false;
        b.hasDasha = false;
        state.player.x = WORLD.stopAstronX;
        state.player.y = 505;
        unlockAchievement("bus_ride", "Постоянный пассажир №30 ");
        updateQuestPill();
        setSpeech("Приехали! Фитнес-клуб «Астрон», ул. Йывана Кырли, 42А ", 4, "bus", "happy");
      }
    } else if (b.phase === "to_medvedevo") {
      b.x -= 430 * dt;
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.x <= WORLD.stopMedvedevoX) {
        b.x = WORLD.stopMedvedevoX;
        b.active = false;
        b.phase = "idle";
        b.hasMisha = false;
        b.hasDasha = false;
        b.facingLeft = false;
        state.player.x = WORLD.stopMedvedevoX;
        state.player.y = 505;
        setSpeech("Вернулись в Медведево! Рядом наша «любимая» гимназия ", 4, "misha", "happy");
      }
    }
  }

  function resolveBuildingDoorThreshold(spot) {
    if (!spot) return { x: state.player.x, y: state.player.y };
    const lm = spot.landmark;
    if (lm === "kb_shop") return { x: spot.x - 15, y: spot.y + 8 };
    if (lm === "gym") return { x: spot.x + 111, y: spot.y + 8 };
    if (lm === "school") return { x: spot.x - 63, y: spot.y + 8 };
    if (lm === "dasha_house") return { x: spot.x - 3, y: spot.y + 10 };
    if (lm === "coffee_shop" || lm === "bakery_shop" || lm === "flower_shop") {
      return { x: spot.x - 42, y: spot.y + 8 };
    }
    return { x: spot.doorX || spot.x, y: spot.doorY || (spot.y + 10) };
  }

  /* ==========================================================================
     КИНЕМАТОГРАФИЧНЫЕ КАТ-СЦЕНЫ И ДИНАМИЧЕСКИЙ ЗУМ (Варианты 2А + 3А)
     ========================================================================== */
  const GYM_ZOOM_CONFIGS = {
    bar:          { z: 1.50, zTouch: 1.44, fx: 265,  fy: 526 },
    kettlebell:   { z: 1.54, zTouch: 1.32, fx: 710,  fy: 180, touchFx: 710, touchFy: 146 },
    true_machine: { z: 1.54, zTouch: 1.46, fx: 634,  fy: 446 },
    treadmill:    { z: 1.54, zTouch: 1.46, fx: 700,  fy: 566 },
    bench:        { z: 1.54, zTouch: 1.46, fx: 1188, fy: 534 },
  };

  function startCinematic(cfg) {
    if (!cfg) return;
    setDiaryMobileOpen(false);
    clearInputs();
    hideDialogue();
    state.emote = null;
    if (state.worldPose) exitWorldPose(true);
    const keyframes = Array.isArray(cfg.keyframes) && cfg.keyframes.length
      ? cfg.keyframes
      : [{ t: 0, fx: state.player.x, fy: state.player.y, z: 1.24 }];
    state.cinematic = {
      id: cfg.id || "cine",
      t: 0,
      dur: Math.max(0.6, cfg.dur || 2.6),
      keyframes,
      caption: cfg.caption || "",
      choreo: cfg.choreo || null,
      hideNpcs: Boolean(cfg.hideNpcs),
      onDone: typeof cfg.onDone === "function" ? cfg.onDone : null,
      sparkTimer: 0,
    };
    const capEl = $("cine-caption");
    if (capEl) capEl.textContent = state.cinematic.caption;
    document.body.classList.add("cinematic-open");
    $("map-prompt").classList.add("hidden");
  }

  function finishCinematic() {
    const c = state.cinematic;
    if (!c) return;
    state.cinematic = null;
    if (!state.storyCutscene) {
      document.body.classList.remove("cinematic-open");
    }
    state.camZoom.target = 1;
    state.camZoom.focusX = null;
    state.camZoom.focusY = null;
    clearInputs();
    if (c.onDone) {
      try { c.onDone(); } catch {}
    }
  }

  function skipCinematic() {
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      playSfx("click");
      state.overlaySkipFn();
      return;
    }
    if (state.porchScene) {
      playSfx("click");
      finishPorchMakeoutScene();
      return;
    }
    if (state.cinematic) {
      playSfx("click");
      finishCinematic();
      return;
    }
    if (state.storyCutscene) {
      playSfx("click");
      finishStoryCutscene();
      return;
    }
    if (state.dialogueSeq) {
      playSfx("click");
      finishDialogueSeq();
    }
  }

  function sampleCinematicFrame(c) {
    const kfs = c.keyframes;
    if (!kfs.length) return { fx: state.player.x, fy: state.player.y, z: 1.2 };
    if (kfs.length === 1) return kfs[0];
    const u = Math.max(0, Math.min(1, c.t / Math.max(0.01, c.dur)));
    let a = kfs[0];
    let b = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (u >= kfs[i].t && u <= kfs[i + 1].t) {
        a = kfs[i];
        b = kfs[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.t - a.t);
    const local = Math.max(0, Math.min(1, (u - a.t) / span));
    const s = local * local * (3 - 2 * local);
    return {
      fx: a.fx + (b.fx - a.fx) * s,
      fy: a.fy + (b.fy - a.fy) * s,
      z: a.z + (b.z - a.z) * s,
    };
  }

  function updateCinematic(dt) {
    const c = state.cinematic;
    if (!c) return;
    c.t += dt;
    c.sparkTimer += dt;
    if ((c.choreo === "love" || c.choreo === "celebrate") && c.sparkTimer > 0.22) {
      c.sparkTimer = 0;
      const sx = state.player.x + (Math.random() - 0.5) * 44;
      const sy = state.player.y - 34;
      state.mapSparks.push({
        x: sx,
        y: sy,
        vx: (Math.random() - 0.5) * 28,
        vy: -24 - Math.random() * 20,
        col: Math.random() > 0.45 ? "#ff4d6d" : "#ffe066",
        life: 0.9,
        heart: true,
        gravity: 16,
      });
    }
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 80) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
    if (c.t >= c.dur) {
      finishCinematic();
    }
  }

  function getDesiredCameraZoom() {
    if (state.cinematic) {
      const kf = sampleCinematicFrame(state.cinematic);
      return { target: Math.max(1, kf.z || 1.2), fx: kf.fx, fy: kf.fy, speed: 4.2 };
    }
    if (state.interior && state.gymLive) {
      const cfg = GYM_ZOOM_CONFIGS[state.gymLive.gameId];
      if (cfg) {
        const isTouch = touchControls();
        return {
          target: isTouch ? cfg.zTouch : cfg.z,
          fx: isTouch && typeof cfg.touchFx === "number" ? cfg.touchFx : cfg.fx,
          fy: isTouch && typeof cfg.touchFy === "number" ? cfg.touchFy : cfg.fy,
          speed: 5.5,
        };
      }
      return { target: 1.44, fx: state.gymLive.x, fy: state.gymLive.y - 16, speed: 5.5 };
    }
    if (state.interior && state.worldPose) {
      const isTouch = touchControls();
      if (state.worldPose.kind === "gym_lounge_sit") {
        return { target: isTouch ? 1.26 : 1.32, fx: 350, fy: 266, speed: 4.2 };
      }
      if (state.worldPose.kind === "gym_studio_stretch") {
        return isTouch
          ? { target: 1.26, fx: 1086, fy: 150, speed: 4.2 }
          : { target: 1.38, fx: 1066, fy: 204, speed: 4.2 };
      }
    }
    if (state.interior && state.porchScene) {
      const isTouch = touchControls();
      return { target: isTouch ? 1.32 : 1.42, fx: state.porchScene.x, fy: state.porchScene.y - 22, speed: 3.4 };
    }
    if (state.interior && state.swing) {
      return { target: 1.18, fx: 182, fy: 318, speed: 3.6 };
    }
    if (!state.interior && state.worldPose && state.worldPose.kind === "snow_angels") {
      return { target: 1.22, fx: state.worldPose.x, fy: state.worldPose.y, speed: 3.5 };
    }
    if (!state.interior && state.actionCutscene && state.actionCutscene.kind === "car_board") {
      return { target: 1.16, fx: state.actionCutscene.carX, fy: state.actionCutscene.carY, speed: 3.2 };
    }
    if (!state.interior && state.storyCutscene && state.storyCutscene.kind === "july_bench") {
      return { target: 1.24, fx: state.storyCutscene.x, fy: state.storyCutscene.y, speed: 3.2 };
    }
    if (state.dialogueSeq) {
      const isTouch = touchControls();
      const f = state.dialogueSeq.focus;
      const fx = f && typeof f.x === "number" ? f.x : state.player.x;
      const fy = f && typeof f.y === "number" ? f.y : (state.player.y - 12);
      const zDesktop = f && typeof f.z === "number" ? f.z : 1.18;
      const zMobile = f && typeof f.zTouch === "number" ? f.zTouch : 1.10;
      return { target: isTouch ? zMobile : zDesktop, fx, fy, speed: 3.6 };
    }
    return { target: 1, fx: null, fy: null, speed: 5.2 };
  }

  function startInteriorIntroCinematic(landmark, room, onDone) {
    if (!room) { if (onDone) onDone(); return; }
    if (!Array.isArray(state.story.seenIntro)) state.story.seenIntro = [];
    if (!state.story.seenIntro.includes(landmark)) {
      state.story.seenIntro.push(landmark);
      saveStory();
    }
    if (landmark === "gym") {
      startCinematic({
        id: "intro_gym",
        dur: 3.0,
        caption: "Фитнес-клуб «Астрон» — наш любимый зал",
        choreo: "panorama",
        keyframes: [
          { t: 0.0, fx: 340, fy: 380, z: 1.22 },
          { t: 0.45, fx: 720, fy: 280, z: 1.24 },
          { t: 0.78, fx: 1090, fy: 260, z: 1.22 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
        onDone,
      });
    } else if (landmark === "school") {
      startCinematic({
        id: "intro_school",
        dur: 2.5,
        caption: "Медведевская гимназия — наша родная школа",
        choreo: "panorama",
        keyframes: [
          { t: 0.0, fx: 240, fy: 320, z: 1.18 },
          { t: 0.65, fx: 620, fy: 240, z: 1.22 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
        onDone,
      });
    } else if (landmark === "dasha_house") {
      startCinematic({
        id: "intro_dasha_house",
        dur: 2.5,
        caption: "Улица Мира, 18 — уютный зимний двор Даши",
        choreo: "panorama",
        keyframes: [
          { t: 0.0, fx: 220, fy: 330, z: 1.18 },
          { t: 0.62, fx: 540, fy: 250, z: 1.20 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
        onDone,
      });
    } else if (onDone) {
      onDone();
    }
  }

  function enterInteriorImmediate(spot, opts) {
    if (!window.PixelInteriors || !window.PixelInteriors.has(spot.landmark)) return false;
    setDiaryMobileOpen(false);
    const room = window.PixelInteriors.get(spot.landmark);
    const th = resolveBuildingDoorThreshold(spot);
    const skipIntro = Boolean(opts && opts.skipIntro);
    runSceneTransition(() => {
      state.actionCutscene = null;
      state.cinematic = null;
      state.worldPose = null;
      state.dialogueSeq = null;
      hideDialogue();
      state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
      document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open", "dialogue-open", "dialogue-seq-open");
      updateLawnButtonLabel();
      state.interior = {
        spotId: spot.id,
        landmark: spot.landmark,
        monthIdx: spot.monthIdx || 0,
        room,
        returnX: th.x,
        returnY: th.y + 24,
        doorX: th.x,
        doorY: th.y,
        returnS: state.trail.s,
      };
      state.nearSpot = null;
      $("app").classList.remove("on-trail");
      if (window._mapResize) window._mapResize();
      state.player.x = room.spawnX;
      state.player.y = Math.min(room.h - 46, room.spawnY + 18);
      // Пара реалистично делает 2 шага вперёд от входной двери внутрь магазина!
      state.player.target = { x: room.spawnX, y: room.spawnY - 12 };
      state.player.path = [{ x: room.spawnX, y: room.spawnY - 12 }];
      state.player.facingLeft = false;
      state.player.dir = "up";
      state.footprints = [];
      state.idleTime = 0;
      if (spot.landmark === "dasha_house") {
        window.__yardGopniksDefeated = state.gymDone.has("yard_gopniks");
        window.__yardPeacefulAutumn = getActiveQuestId() === "q-autumn";
      } else if (spot.landmark === "gym") {
        window.__gymAllDone = GYM_GAMES.every((id) => state.gymDone.has(id));
      }

      const onEntered = () => {
        if (spot.landmark === "school") {
          setSpeech("Зайди в класс - Королёва уже ждёт у доски", 4, "misha", "happy");
        } else if (spot.landmark === "dasha_house") {
          const isAutumnStep = getActiveQuestId() === "q-autumn";
          window.__yardPeacefulAutumn = isAutumnStep;
          if (isAutumnStep) {
            setSpeech("Твой родной дом на ул. Мира, 18! Пойдём скорее в подъезд №2 и к тебе в квартиру", 4.6, "misha", "love");
          } else if (!state.gymDone.has("yard_gopniks")) {
            startYardScenario();
          } else {
            setSpeech("Вот твой дом, ул. Мира, 18! Зайдём в подъезд №2 погреться у нашего окна", 4.5, "misha", "love");
          }
        } else if (spot.landmark === "podiezd") {
          if (!state.story.sep && getActiveQuestId() === "q-autumn") {
            setSpeech("Поднимаемся по правой лестнице к твоей квартире №24!", 4.2, "dasha", "love");
          } else {
            setSpeech("Тёплый подъезд №2… пойдём в наш уголок у окна между лестницами", 4.2, "misha", "love");
          }
        } else if (spot.landmark === "kb_shop") {
          setSpeech("Так, газява и хрумки - и на кассу!", 4.5, "dasha", "happy");
        } else if (spot.landmark === "coffee_shop") {
          setSpeech("Как уютно пахнет свежемолотым кофе! Возьмём раф и какао?", 4.2, "dasha", "love");
        } else if (spot.landmark === "bakery_shop") {
          setSpeech("Горячие круассаны прямо из печи! Бежим к прилавку", 4.2, "dasha", "love");
        } else if (spot.landmark === "flower_shop") {
          setSpeech("Целая оранжерея пионов и роз! Выбирай любой букет, Даш", 4.2, "misha", "love");
        } else {
          setSpeech("Зашли в наш «Астрон»! Тренируемся, тянемся в студии или отдыхаем в лаунже", 4.2, "dasha", "happy");
        }
      };

      const seenList = Array.isArray(state.story.seenIntro) ? state.story.seenIntro : [];
      const wantsIntro = !skipIntro && ["gym", "school", "dasha_house"].includes(spot.landmark) && !seenList.includes(spot.landmark);
      if (wantsIntro) {
        startInteriorIntroCinematic(spot.landmark, room, onEntered);
      } else {
        onEntered();
      }

      updateInteriorHud();
      updateQuestPill();
      $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> На карту';
      $("btn-map-places").textContent = "КАЛЕНДАРЬ";
      $("minimap-wrap").classList.add("hidden");
    });
    return true;
  }

  function enterInterior(spot, opts) {
    if (!window.PixelInteriors || !window.PixelInteriors.has(spot.landmark)) return false;
    setDiaryMobileOpen(false);
    if ((opts && opts.instant) || !window.TrailWorld || state.interior) {
      return enterInteriorImmediate(spot, opts);
    }
    if (state.actionCutscene) return true;
    clearInputs();
    state.emote = null;
    state.worldPose = null;
    updateLawnButtonLabel();
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    const th = resolveBuildingDoorThreshold(spot);
    const doorLines = {
      kb_shop: ["misha", "Проходи, принцесса! Берём холодную газяву и хрумки"],
      coffee_shop: ["misha", "Прошу! Сейчас согреемся вкусным рафом"],
      bakery_shop: ["dasha", "Ммм, какой аромат свежих булочек из двери!"],
      flower_shop: ["misha", "Дамы вперёд - за самым красивым букетом!"],
      gym: ["misha", "Проходи, сегодня тренировка в нашем «Астроне»!"],
      school: ["misha", "Осторожно, не опоздать бы на урок к Королёвой"],
      dasha_house: ["misha", "Пойдём провожу тебя во двор до подъезда №2"],
    };
    const dl = doorLines[spot.landmark] || ["misha", "Проходи вперёд, я придержу дверь"];
    state.actionCutscene = {
      kind: "door_enter",
      spot,
      t: 0,
      dur: 1.42,
      startX: state.player.x,
      startY: state.player.y,
      doorX: th.x,
      doorY: th.y,
      openedSfx: false,
      lineWho: dl[0],
      lineText: dl[1],
    };
    return true;
  }

  function updateInteriorHud() {
    if (!state.interior) return;
    const room = state.interior.room;
    const games = (room.interactables || []).filter((i) => i.kind === "minigame");
    const doneHere = games.filter((g) => state.gymDone.has(g.gameId)).length;
    if (games.length > 0) {
      $("hud-city").textContent = `${room.title || "ВНУТРИ"} • ${doneHere}/${games.length}`;
    } else {
      $("hud-city").textContent = room.title || "ВНУТРИ";
    }
  }

  function enterPodiezdFromYard() {
    if (!state.interior || state.interior.landmark !== "dasha_house") return false;
    if (!window.PixelInteriors || !window.PixelInteriors.has("podiezd")) return false;
    if (state.yardQuest) return false;
    if (state.car) exitYardCar(true);
    if (state.swing) stopSwing();
    const podRoom = window.PixelInteriors.get("podiezd");
    const parentSnap = {
      spotId: state.interior.spotId,
      landmark: "dasha_house",
      monthIdx: state.interior.monthIdx,
      room: state.interior.room,
      returnX: state.interior.returnX,
      returnY: state.interior.returnY,
      doorX: state.interior.doorX,
      doorY: state.interior.doorY,
      returnS: state.interior.returnS,
    };
    clearInputs();
    Sfx.foley("whoosh", 0.12);
    runSceneTransition(() => {
      state.actionCutscene = null;
      state.cinematic = null;
      state.porchScene = null;
      window.__podiezdKissActive = false;
      state.worldPose = null;
      state.emote = null;
      state.dialogueSeq = null;
      hideDialogue();
      state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
      document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open", "dialogue-open", "dialogue-seq-open");
      state.interior = {
        spotId: parentSnap.spotId,
        landmark: "podiezd",
        monthIdx: parentSnap.monthIdx,
        room: podRoom,
        returnX: parentSnap.returnX,
        returnY: parentSnap.returnY,
        doorX: parentSnap.doorX,
        doorY: parentSnap.doorY,
        returnS: parentSnap.returnS,
        parentInterior: parentSnap,
        autoKissGuided: false,
      };
      state.nearSpot = null;
      if (window._mapResize) window._mapResize();
      state.player.x = podRoom.spawnX;
      state.player.y = podRoom.spawnY + 14;
      state.player.dir = "up";
      state.player.facingLeft = false;
      state.footprints = [];
      state.idleTime = 0;

      const activeQ = getActiveQuestId();
      if (!state.story.sep && activeQ === "q-autumn") {
        state.player.target = { x: podRoom.spawnX, y: podRoom.spawnY - 14 };
        state.player.path = [{ x: podRoom.spawnX, y: podRoom.spawnY - 14 }];
        setSpeech("Поднимаемся по правой лестнице наверх — квартира №24 свободна!", 4.4, "dasha", "love");
      } else if (!state.story.nov) {
        // Мягко направляем пару от входной двери в уютный уголок у жёлтого окна между лестницами (можно перехватить стрелками в любой миг!)
        state.player.path = [{ x: 468, y: 374 }, { x: 468, y: 174 }];
        state.player.target = state.player.path[0];
        setSpeech("Фух, в подъезде так тепло! Пойдём в наш уголок у окна между лестницами", 4.4, "misha", "love");
      } else {
        state.player.target = { x: podRoom.spawnX, y: podRoom.spawnY - 14 };
        state.player.path = [{ x: podRoom.spawnX, y: podRoom.spawnY - 14 }];
        setSpeech("Родной подъезд №2! Наш тёплый уголок у окна всегда ждёт нас", 4.0, "dasha", "love");
      }

      updateInteriorHud();
      updateQuestPill();
      $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> Во двор';
      $("btn-map-places").textContent = "КАЛЕНДАРЬ";
      $("minimap-wrap").classList.add("hidden");
    });
    return true;
  }

  function startDashaAptDoorScene() {
    if (!state.interior || state.interior.landmark !== "podiezd") return false;
    if (state.porchScene || state.dialogueSeq || state.overlayActive) return false;
    clearInputs();
    playSfx("click");
    const doorX = 786;
    const doorY = 172;
    state.emote = null;
    state.player.x = doorX;
    state.player.y = doorY;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.target = null;
    state.player.path = [];
    state.player.frame = 0;
    state.player.dir = "up";
    playDialogueSeq([
      { who: "dasha", text: "Дома никого нет — заходи скорее ко мне", expr: "love" },
      { who: "misha", text: "Закрываем дверь на замок…", expr: "love" },
    ], () => {
      playRomanceClosedDoorOverlay(
        () => {
          const wasSepDone = Boolean(state.story.sep);
          state.story.sep = true;
          saveStory();
          if (!wasSepDone) playSfx("ach");
          if (state.interior && state.interior.landmark === "podiezd") {
            state.player.dir = "down";
            for (let k = 0; k < 20; k++) {
              state.mapSparks.push({
                x: 794 + (Math.random() - 0.5) * 56,
                y: 156 - Math.random() * 28,
                vx: (Math.random() - 0.5) * 34,
                vy: -24 - Math.random() * 28,
                col: k % 2 ? "#ff4d6d" : "#ffe066",
                life: 1.4,
                heart: true,
                gravity: 10,
              });
            }
          }
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          updateInteriorHud();
          updateQuestPill();
          const nextLine = getActiveQuestId() === "q-autumn"
            ? "Люблю тебя… а теперь пошли на улицу зажжём осенние фонари"
            : "Люблю тебя… с тобой дома всегда так хорошо";
          playDialogueSeq([
            { who: "misha", text: "Это был лучший секс… иди ещё обниму перед выходом", expr: "love" },
            { who: "dasha", text: nextLine, expr: "love" },
          ], () => {
            updateQuestPill();
          }, { focus: { x: 794, y: 156, z: 1.32, zTouch: 1.22 } });
        },
        "Зашли к Даше домой и занялись сексом",
        "Занялись сексом у Даши дома · Лучший вечер сентября"
      );
    }, { focus: { x: 794, y: 152, z: 1.36, zTouch: 1.24 } });
    return true;
  }

  function exitInterior() {
    if (!state.interior) return;
    // Если мы внутри подъезда №2 и зашли туда со двора Даши — выходим обратно во двор прямо к дверям подъезда №2!
    if (state.interior.landmark === "podiezd" && state.interior.parentInterior) {
      const parentSnap = state.interior.parentInterior;
      Sfx.foley("whoosh", 0.11);
      runSceneTransition(() => {
        state.porchScene = null;
        window.__podiezdKissActive = false;
        state.cinematic = null;
        state.emote = null;
        state.worldPose = null;
        state.dialogueSeq = null;
        hideDialogue();
        state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
        document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open", "dialogue-open", "dialogue-seq-open");
        state.interior = { ...parentSnap };
        state.nearSpot = null;
        window.__yardGopniksDefeated = state.gymDone.has("yard_gopniks");
        window.__yardPeacefulAutumn = getActiveQuestId() === "q-autumn";
        if (window._mapResize) window._mapResize();
        state.player.x = 463;
        state.player.y = 246;
        state.player.target = { x: 463, y: 264 };
        state.player.path = [{ x: 463, y: 264 }];
        state.player.dir = "down";
        state.footprints = [];
        state.idleTime = 0;
        if (state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id !== "custom")) {
          advanceChronologyHint(true);
        }
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateInteriorHud();
        updateQuestPill();
        $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> На карту';
        $("btn-map-places").textContent = "КАЛЕНДАРЬ";
        $("minimap-wrap").classList.add("hidden");
        if (state.story.sep && getActiveQuestId() === "q-autumn") {
          setSpeech("А теперь выходим со двора на осеннюю аллею — зажжём все 4 фонаря!", 4.5, "dasha", "love");
        } else if (state.story.nov) {
          setSpeech("Все 7 страниц нашего 2026 собраны! Идём на площадь к финальному сердцу!", 4.8, "misha", "love");
        }
      });
      return;
    }
    const prevLandmark = state.interior.landmark || null;
    const retX = typeof state.interior.returnX === "number" ? state.interior.returnX : null;
    const retY = typeof state.interior.returnY === "number" ? state.interior.returnY : null;
    const prevSpotId = state.interior.spotId || null;
    const prevDoorX = typeof state.interior.doorX === "number" ? state.interior.doorX : retX;
    const prevDoorY = typeof state.interior.doorY === "number" ? state.interior.doorY : retY;
    runSceneTransition(() => {
      stopSchoolScenario();
      if (prevLandmark === "school") {
        window.__schoolPoopTrophy = null;
      }
      stopYardScenario();
      stopGymLive();
      state.porchScene = null;
      window.__podiezdKissActive = false;
      state.cinematic = null;
      state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
      document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open");
      if (state.car) exitYardCar(true);
      if (state.swing) stopSwing();
      state.emote = null;
      state.worldPose = null;
      updateLawnButtonLabel();
      state.player.target = null;
      state.footprints = [];
      state.dialogueSeq = null;
      hideDialogue();
      state.interior = null;
      state.idleTime = 0;
      if (retX != null && retY != null) {
        state.trail.x = retX;
        state.trail.y = retY;
      }
      $("app").classList.toggle("on-trail", state.screen === "map");
      if (window._mapResize) window._mapResize();
      syncPlayerToTrail();
      if (prevSpotId && prevDoorX != null && prevDoorY != null) {
        state.actionCutscene = {
          kind: "door_exit_out",
          spotId: prevSpotId,
          doorX: prevDoorX,
          doorY: prevDoorY,
          endX: state.player.x,
          endY: state.player.y,
          t: 0,
          dur: 0.68,
        };
      }
      const gymAllDone = GYM_GAMES.every((id) => state.gymDone.has(id));
      if (prevLandmark === "gym" && gymAllDone) {
        state.story.aug = true;
        saveStory();
        advanceChronologyHint(true);
        if (!state.story.sep) {
          setSpeech("Все 5 тренажёров «Астрона» позади! Шаг 6 — едем к дому Даши (ул. Мира, 18, подъезд №2)!", 5.2, "misha", "love");
        } else {
          setSpeech("Отличная тренировка в «Астроне»! Идём дальше по нашему 2026!", 4.2, "misha", "love");
        }
      } else if (state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id !== "custom")) {
        advanceChronologyHint(true);
      }
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      $("hud-city").textContent = "МЕДВЕДЕВО";
      $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> На старт';
      $("btn-map-places").textContent = "МЕСТА";
      $("minimap-wrap").classList.remove("hidden");
      updateQuestPill();
    });
  }

  /* ==================== ДВИЖОК ТРОПИНКИ 2026 (СТИЛЬ ВИДЕО) ==================== */
  const TRAIL_SPEED = 260;
  const TRAIL_FREE_OFF = 75;
  const TRAIL_MAX_OFF = 100;
  const TRAIL_SPRING = 2.2;
  const TRAIL_OFF_Y_MIN = 125;
  const TRAIL_CAR_SPEED = 640;
  let lastTrailSaveTs = 0;

  function vecToDir8(dx, dy, fallback) {
    if (Math.hypot(dx, dy) < 0.001) return fallback == null ? 0 : fallback;
    const a = Math.atan2(dy, dx);
    return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  }

  function syncPlayerToTrail() {
    if (!window.TrailWorld) return;
    const TW = window.TrailWorld;
    const sx = typeof state.trail.x === "number" ? state.trail.x : ((TW.START_POS && TW.START_POS.x) || 1160);
    const sy = typeof state.trail.y === "number" ? state.trail.y : ((TW.START_POS && TW.START_POS.y) || 640);
    state.player.x = Math.max(110, Math.min(TW.W - 110, sx));
    state.player.y = Math.max(120, Math.min(TW.H - 110, sy));
    state.trail.x = state.player.x;
    state.trail.y = state.player.y;
    state.trail.chapter = TW.monthAt(state.player.x, state.player.y);

    const canvas = $("map-canvas");
    const vw = state.mapBaseVW || ((canvas && canvas.width) ? canvas.width * 2 : window.innerWidth);
    const vh = state.mapBaseVH || ((canvas && canvas.height) ? canvas.height * 2 : window.innerHeight);
    state.camera.x = vw >= TW.W
      ? -(vw - TW.W) / 2
      : Math.max(0, Math.min(TW.W - vw, state.player.x - vw / 2));
    state.camera.y = vh >= TW.H
      ? -(vh - TW.H) / 2
      : Math.max(0, Math.min(TW.H - vh, state.player.y - vh / 2));
  }

  function walkOpenWorldTo(wx, wy, pendingSpot) {
    if (!window.TrailWorld || state.trail.bannerActive || state.actionCutscene) return;
    const TW = window.TrailWorld;
    const tr = state.trail;
    const x = Math.max(110, Math.min(TW.W - 110, wx));
    const y = Math.max(120, Math.min(TW.H - 110, wy));
    state.worldPose = null;
    state.emote = null;
    tr.pendingSit = null;
    tr.route = state.trailCar.driving ? [{x, y}] : computeWalkPath(state.player.x, state.player.y, x, y);
    const first = tr.route.shift();
    tr.targetX = first?.x ?? null;
    tr.targetY = first?.y ?? null;
    tr.pendingSpot = first ? pendingSpot || null : null;
  }

  function walkTrailTo(targetS, pendingSpot) {
    if (pendingSpot && typeof pendingSpot.doorX === "number" && typeof pendingSpot.doorY === "number") {
      walkOpenWorldTo(pendingSpot.doorX, pendingSpot.doorY, pendingSpot);
    }
  }

  function hideChapterBanner() {
    if (state.trail.bannerTimer) {
      clearTimeout(state.trail.bannerTimer);
      state.trail.bannerTimer = null;
    }
    state.trail.bannerActive = false;
    const el = $("chapter-banner");
    if (el) {
      el.classList.add("hidden");
      el.classList.remove("is-passing");
    }
  }

  // Лёгкая анимация «ГЛАВА N» при пересечении границы месяца - игра НЕ останавливается!
  function flashChapterBanner(monthIdx) {
    const el = $("chapter-banner");
    if (!el) return;
    if (state.trail.bannerTimer) {
      clearTimeout(state.trail.bannerTimer);
      state.trail.bannerTimer = null;
    }
    const m = DATA.months[monthIdx] || { name: `МЕСЯЦ ${monthIdx + 1}` };
    if ($("chapter-banner-num")) $("chapter-banner-num").textContent = `ГЛАВА ${monthIdx + 1}`;
    if ($("chapter-banner-month")) $("chapter-banner-month").textContent = m.name;
    el.classList.remove("hidden", "is-passing");
    void el.offsetWidth;
    el.classList.add("is-passing");
    state.trail.bannerTimer = setTimeout(() => {
      el.classList.add("hidden");
      el.classList.remove("is-passing");
      state.trail.bannerTimer = null;
    }, 2250);
  }

  function openMonthAlbum(idx) {
    playSfx("click");
    state.currentMonthIdx = idx;
    const mems = (DATA.months[idx] && DATA.months[idx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(idx);
    runSceneTransition(() => showScreen("calendar"));
  }

  function goToFinale() {
    // Открытый мир: финал доступен на Центральной площади или по кнопке в любой момент!
    playSfx("ach");
    runSceneTransition(() => showScreen("finale"));
  }

  // Пара сама подходит к лавочке (без телепорта) и садится
  function walkToBenchThenSit(kind, bx, by, dur) {
    walkOpenWorldTo(bx, by, null);
    state.trail.pendingSit = { kind, x: bx, y: by, dur };
  }

  function ensureTrailCar() {
    const TW = window.TrailWorld;
    const car = state.trailCar;
    if (typeof car.x !== "number" || typeof car.y !== "number") {
      car.x = (TW && TW.CAR_START && TW.CAR_START.x) || 2180;
      car.y = (TW && TW.CAR_START && TW.CAR_START.y) || 640;
      car.s = car.x;
      car.off = 0;
    }
    return car;
  }

  function trailCarPos() {
    const car = ensureTrailCar();
    return { x: car.x, y: car.y };
  }

  /* ==================== СЛЕДЫ БОТИНОК (снег / земля) И ШИН ==================== */
  function printKindFor(surface) {
    if (surface === "snow") return "snow";
    if (surface === "dirt") return "dirt";
    return null;
  }

  function addTrailFootprints(p, surface, dxw, dyw) {
    const kind = printKindFor(surface);
    if (!kind) return;
    state.trailPrints = state.trailPrints || [];
    const horiz = Math.abs(dxw) >= Math.abs(dyw);
    const flip = dxw < 0 || (!horiz && dyw < 0);
    const footSide = p.frame === 1 ? -1 : 1;
    const now = performance.now() / 1000;
    const life = kind === "snow" ? 14 : 8;
    // Два человека - два следа: Даша и Миша идут рядом
    const offs = horiz ? [[-6, -3], [6, 3]] : [[-12, 0], [12, 0]];
    offs.forEach(([ox, oy], i) => {
      const side = (i === 0 ? footSide : -footSide) * 3;
      state.trailPrints.push({
        x: Math.round((p.x + ox + (horiz ? 0 : side)) / 2) * 2,
        y: Math.round((p.y + 2 + oy + (horiz ? side : 0)) / 2) * 2,
        horiz,
        flip,
        kind,
        born: now,
        life,
      });
    });
    if (state.trailPrints.length > 220) state.trailPrints.splice(0, state.trailPrints.length - 220);
  }

  // ==================== КОЛЛИЗИИ С УЧЁТОМ ДЛИНЫ И ПОВОРОТА МАШИНЫ (OBB SAT) + САБСТЕППИНГ ====================
  const CAR_HALF_LEN = 62;
  const CAR_HALF_WID = 25;
  const CAR_FORESHORTEN_Y = 0.56;
  const CAR_CENTER_Y_OFF = -23; // (cx, cy - 23) — истинный геометрический центр базы 4 колёс Audi RS во всех 8 ракурсах!

  function wrapAngle(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  function angleToDir8(ang, prevDir) {
    const raw = (ang / (Math.PI / 4));
    const nearest = Math.round(raw);
    if (prevDir != null) {
      const prevNorm = ((prevDir % 8) + 8) % 8;
      let diff = wrapAngle(ang - prevNorm * (Math.PI / 4));
      if (Math.abs(diff) < (Math.PI / 8) + 0.08) return prevNorm;
    }
    return ((nearest % 8) + 8) % 8;
  }

  function getCarObbCorners(cx, cy, angle) {
    const ca = Math.cos(angle || 0);
    const sa = Math.sin(angle || 0);
    const ox = cx;
    const oy = cy + CAR_CENTER_Y_OFF;
    const pts = [
      [CAR_HALF_LEN, -CAR_HALF_WID],
      [CAR_HALF_LEN, CAR_HALF_WID],
      [-CAR_HALF_LEN, CAR_HALF_WID],
      [-CAR_HALF_LEN, -CAR_HALF_WID],
    ];
    return pts.map(([u, v]) => ({
      x: ox + (u * ca - v * sa),
      y: oy + (u * sa + v * ca) * CAR_FORESHORTEN_Y,
    }));
  }

  function getCarSortY(cy, angle) {
    const corners = getCarObbCorners(0, cy, angle);
    return Math.max(cy + 1, corners[0].y, corners[1].y, corners[2].y, corners[3].y);
  }

  function getCarRearWheels(cx, cy, angle) {
    const ca = Math.cos(angle || 0);
    const sa = Math.sin(angle || 0);
    const ox = cx;
    const oy = cy + CAR_CENTER_Y_OFF;
    const uRear = -36;
    const vTrack = 15;
    return {
      left: {
        x: ox + (uRear * ca - (-vTrack) * sa),
        y: oy + (uRear * sa + (-vTrack) * ca) * CAR_FORESHORTEN_Y,
      },
      right: {
        x: ox + (uRear * ca - vTrack * sa),
        y: oy + (uRear * sa + vTrack * ca) * CAR_FORESHORTEN_Y,
      },
    };
  }

  // Точный SAT-тест 4-угольника OBB машины против AABB препятствия [b.x0, b.y0, b.x1, b.y1]
  // Возвращает null, если нет пересечения, либо вектор минимального выталкивания { dx, dy, overlap }!
  function obbVsAabbMtv(corners, b) {
    let minX = corners[0].x, maxX = corners[0].x;
    let minY = corners[0].y, maxY = corners[0].y;
    for (let i = 1; i < 4; i++) {
      if (corners[i].x < minX) minX = corners[i].x;
      if (corners[i].x > maxX) maxX = corners[i].x;
      if (corners[i].y < minY) minY = corners[i].y;
      if (corners[i].y > maxY) maxY = corners[i].y;
    }
    if (maxX <= b.x0 || minX >= b.x1 || maxY <= b.y0 || minY >= b.y1) return null;

    let bestOverlap = Infinity;
    let bestAx = 0;
    let bestAy = 0;
    const obbCx = (minX + maxX) * 0.5;
    const obbCy = (minY + maxY) * 0.5;
    const boxCx = (b.x0 + b.x1) * 0.5;
    const boxCy = (b.y0 + b.y1) * 0.5;

    const testAxis = (ax, ay) => {
      const len = Math.hypot(ax, ay);
      if (len < 1e-6) return true;
      const nx = ax / len;
      const ny = ay / len;
      let pMin = Infinity, pMax = -Infinity;
      for (let i = 0; i < 4; i++) {
        const pr = corners[i].x * nx + corners[i].y * ny;
        if (pr < pMin) pMin = pr;
        if (pr > pMax) pMax = pr;
      }
      const bCorners = [
        b.x0 * nx + b.y0 * ny,
        b.x1 * nx + b.y0 * ny,
        b.x1 * nx + b.y1 * ny,
        b.x0 * nx + b.y1 * ny,
      ];
      const qMin = Math.min(bCorners[0], bCorners[1], bCorners[2], bCorners[3]);
      const qMax = Math.max(bCorners[0], bCorners[1], bCorners[2], bCorners[3]);
      const overlap = Math.min(pMax, qMax) - Math.max(pMin, qMin);
      if (overlap <= 0) return false;
      if (overlap < bestOverlap) {
        bestOverlap = overlap;
        const sign = ((obbCx - boxCx) * nx + (obbCy - boxCy) * ny) >= 0 ? 1 : -1;
        bestAx = nx * sign;
        bestAy = ny * sign;
      }
      return true;
    };

    if (!testAxis(1, 0)) return null;
    if (!testAxis(0, 1)) return null;
    const e0x = corners[1].x - corners[0].x;
    const e0y = corners[1].y - corners[0].y;
    if (!testAxis(-e0y, e0x)) return null;
    const e1x = corners[2].x - corners[1].x;
    const e1y = corners[2].y - corners[1].y;
    if (!testAxis(-e1y, e1x)) return null;

    return { dx: bestAx * (bestOverlap + 0.15), dy: bestAy * (bestOverlap + 0.15), nx: bestAx, ny: bestAy, overlap: bestOverlap };
  }

  function carHitsAnyObstacle(cx, cy, angle) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return false;
    const obs = TW.getObstacles();
    const corners = getCarObbCorners(cx, cy, angle);
    for (let i = 0; i < obs.length; i++) {
      if (obbVsAabbMtv(corners, obs[i])) return true;
    }
    return false;
  }

  // Сабстеппинг движения машины мелкими шагами (<= 3.5px за подшаг) с выталкиванием OBB SAT:
  // гарантирует 0% проскока сквозь стены, деревья, столбы и лавочки даже на полной скорости и в дрифте!
  function resolveCarSubstepped(candX, candY, candAng, oldX, oldY, oldAng) {
    const TW = window.TrailWorld;
    const minX = 110, maxX = (TW ? TW.W : 3840) - 110;
    const minY = 120, maxY = (TW ? TW.H : 2560) - 110;
    if (!TW || typeof TW.getObstacles !== "function") {
      return { x: Math.max(minX, Math.min(maxX, candX)), y: Math.max(minY, Math.min(maxY, candY)), angle: candAng, hit: false, hitNx: 0, hitNy: 0 };
    }
    const obs = TW.getObstacles();
    const dAng = wrapAngle(candAng - oldAng);
    const totalMove = Math.hypot(candX - oldX, candY - oldY) + Math.abs(dAng) * 45;
    const steps = Math.max(1, Math.min(24, Math.ceil(totalMove / 3.5)));

    let curX = oldX;
    let curY = oldY;
    let curA = oldAng;
    let anyHit = false;
    let hitNx = 0;
    let hitNy = 0;

    for (let s = 1; s <= steps; s++) {
      let nx = Math.max(minX, Math.min(maxX, curX + (candX - oldX) / steps));
      let ny = Math.max(minY, Math.min(maxY, curY + (candY - oldY) / steps));
      let na = wrapAngle(oldAng + (dAng * s) / steps);

      // До 4 итераций мягкого MTV-выталкивания для скольжения вдоль углов и стен
      for (let iter = 0; iter < 4; iter++) {
        const corners = getCarObbCorners(nx, ny, na);
        let collided = false;
        for (let i = 0; i < obs.length; i++) {
          const mtv = obbVsAabbMtv(corners, obs[i]);
          if (mtv) {
            nx = Math.max(minX, Math.min(maxX, nx + mtv.dx));
            ny = Math.max(minY, Math.min(maxY, ny + mtv.dy));
            anyHit = true;
            hitNx = mtv.nx;
            hitNy = mtv.ny;
            collided = true;
            break;
          }
        }
        if (!collided) break;
      }

      // Если после поворота вплотную к стене всё ещё пересекается — откатываем подшаг
      if (carHitsAnyObstacle(nx, ny, na)) {
        if (!carHitsAnyObstacle(nx, ny, curA)) {
          na = curA;
        } else if (!carHitsAnyObstacle(nx, curY, curA)) {
          ny = curY; na = curA;
        } else if (!carHitsAnyObstacle(curX, ny, curA)) {
          nx = curX; na = curA;
        } else {
          nx = curX; ny = curY; na = curA;
          break;
        }
      }
      curX = nx;
      curY = ny;
      curA = na;
    }

    return { x: curX, y: curY, angle: curA, hit: anyHit, hitNx, hitNy };
  }

  // Сабстеппинг пешей ходьбы (<= 3.5px) с проверкой всех препятствий И припаркованной машины!
  function footHitsObstacle(x, y, hw, hh, ignoreParkedCar) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return false;
    const obs = TW.getObstacles();
    for (let i = 0; i < obs.length; i++) {
      const b = obs[i];
      if (x + hw > b.x0 && x - hw < b.x1 && y + hh > b.y0 && y - hh < b.y1) return true;
    }
    if (!ignoreParkedCar && state.trailCar && !state.trailCar.driving && !state.actionCutscene && typeof state.trailCar.x === "number") {
      const carAng = typeof state.trailCar.angle === "number" ? state.trailCar.angle : ((state.trailCar.dir8 || 0) * Math.PI) / 4;
      const carCorners = getCarObbCorners(state.trailCar.x, state.trailCar.y, carAng);
      const footBox = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
      if (obbVsAabbMtv(carCorners, footBox)) return true;
    }
    return false;
  }

  function resolveTrailObstacles(candX, candY, oldX, oldY, hw, hh, opts) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return { x: candX, y: candY };
    const ignoreCar = Boolean(opts && opts.ignoreParkedCar);
    if (footHitsObstacle(oldX, oldY, hw, hh, ignoreCar)) {
      if (!footHitsObstacle(candX, candY, hw, hh, ignoreCar)) return { x: candX, y: candY };
    }
    const dist = Math.hypot(candX - oldX, candY - oldY);
    const steps = Math.max(1, Math.min(20, Math.ceil(dist / 3.5)));
    let curX = oldX;
    let curY = oldY;
    for (let s = 1; s <= steps; s++) {
      const nx = curX + (candX - oldX) / steps;
      const ny = curY + (candY - oldY) / steps;
      if (!footHitsObstacle(nx, ny, hw, hh, ignoreCar)) {
        curX = nx; curY = ny;
      } else if (!footHitsObstacle(nx, curY, hw, hh, ignoreCar)) {
        curX = nx;
      } else if (!footHitsObstacle(curX, ny, hw, hh, ignoreCar)) {
        curY = ny;
      } else {
        break;
      }
    }
    return { x: curX, y: curY };
  }

  function pickCarExitSpot(carX, carY, sideDir) {
    const TW = window.TrailWorld;
    const minX = 115, maxX = (TW ? TW.W : 3840) - 115;
    const minY = 125, maxY = (TW ? TW.H : 2560) - 115;
    // Для леворульной машины при взгляде влево (sideDir === 4) пассажирская сторона Даши — сверху (cy - 48)
    const candidates = sideDir === 4
      ? [[0, -48], [-76, 12], [0, 38], [76, 12], [-56, -42], [-56, 36], [56, 36], [0, -64], [0, 54]]
      : [[0, 38], [0, -48], [-76, 12], [76, 12], [-56, 36], [56, 36], [0, 54], [0, -64]];
    for (let i = 0; i < candidates.length; i++) {
      const tx = Math.max(minX, Math.min(maxX, carX + candidates[i][0]));
      const ty = Math.max(minY, Math.min(maxY, carY + candidates[i][1]));
      if (!footHitsObstacle(tx, ty, 13, 8, false)) return { x: tx, y: ty };
    }
    return null;
  }

  function pickSafeCarParkSpot(wantX, wantY, angle) {
    const TW = window.TrailWorld;
    const minX = 135, maxX = (TW ? TW.W : 3840) - 135;
    const minY = 140, maxY = (TW ? TW.H : 2560) - 135;
    const cx0 = Math.max(minX, Math.min(maxX, wantX));
    const cy0 = Math.max(minY, Math.min(maxY, wantY));
    if (!carHitsAnyObstacle(cx0, cy0, angle)) return { x: cx0, y: cy0 };
    const radii = [32, 60, 92, 128, 168];
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    for (let r = 0; r < radii.length; r++) {
      for (let d = 0; d < dirs.length; d++) {
        const tx = Math.max(minX, Math.min(maxX, Math.round(cx0 + dirs[d][0] * radii[r])));
        const ty = Math.max(minY, Math.min(maxY, Math.round(cy0 + dirs[d][1] * radii[r])));
        if (!carHitsAnyObstacle(tx, ty, angle)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  // ==================== ДВОЙНЫЕ СЛЕДЫ ЗАДНИХ КОЛЁС (5–8 СЕК) И ЛЁГКАЯ ПЫЛЬ/СНЕГ ====================
  function classifyTireSurface(x, y) {
    const TW = window.TrailWorld;
    if (!TW) return "road";
    const season = TW.seasonAt(x, y);
    const rt = typeof TW.roadTypeAt === "function" ? TW.roadTypeAt(x, y) : null;
    if (rt === "blvd" || rt === "blvd_curb" || rt === "plaza") return "road";
    if (rt) return season === "winter" ? "road_winter" : "dirt";
    if (season === "winter") return "snow";
    if (season === "autumn") return "grass_autumn";
    return "grass";
  }

  function recordRearTireTracks(cx, cy, angle, speed, driftAmt, braking, forceBreak) {
    const car = state.trailCar;
    if (forceBreak || speed < 10) {
      car.lastRearL = null;
      car.lastRearR = null;
      return;
    }
    const wheels = getCarRearWheels(cx, cy, angle);
    const surf = classifyTireSurface(cx, cy);
    const heavy = driftAmt > 0.16 || Boolean(braking);
    // На асфальте/брусчатке следы остаются в дрифте и на торможении, а на снегу, траве и грунте — всегда по реальной колее!
    const shouldLeave = heavy || surf === "snow" || surf === "grass" || surf === "grass_autumn" || surf === "dirt";
    if (!shouldLeave) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    if (!car.lastRearL || !car.lastRearR) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    const dL = Math.hypot(wheels.left.x - car.lastRearL.x, wheels.left.y - car.lastRearL.y);
    const dR = Math.hypot(wheels.right.x - car.lastRearR.x, wheels.right.y - car.lastRearR.y);
    if (Math.max(dL, dR) < 3.0) return;
    if (Math.max(dL, dR) > 64) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    const now = performance.now() / 1000;
    state.tireTracks = state.tireTracks || [];
    state.tireTracks.push({
      lx0: car.lastRearL.x, ly0: car.lastRearL.y,
      lx1: wheels.left.x,   ly1: wheels.left.y,
      rx0: car.lastRearR.x, ry0: car.lastRearR.y,
      rx1: wheels.right.x,  ry1: wheels.right.y,
      surf,
      heavy,
      intensity: Math.min(1, heavy ? (0.62 + driftAmt * 0.38) : 0.42),
      born: now,
      life: heavy ? 7.0 : 5.8, // плавно исчезают за 5.8–7.0 секунд!
    });
    if (state.tireTracks.length > 520) {
      state.tireTracks.splice(0, state.tireTracks.length - 520);
    }
    car.lastRearL = wheels.left;
    car.lastRearR = wheels.right;
  }

  function drawPixelTrackLine(ctx, x0, y0, x1, y1, widthPx) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 2));
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const px = Math.round((x0 + (x1 - x0) * k) / 2) * 2;
      const py = Math.round((y0 + (y1 - y0) * k) / 2) * 2;
      ctx.fillRect(px - (widthPx >= 4 ? 2 : 0), py, widthPx, 2);
    }
  }

  function drawAllTireTracks(ctx) {
    const list = state.tireTracks;
    if (!list || !list.length) return;
    const now = performance.now() / 1000;
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i];
      const age = now - tr.born;
      if (age >= tr.life) {
        list.splice(i, 1);
        continue;
      }
      const fade = Math.max(0, 1 - age / tr.life);
      const a = Math.min(1, fade * 1.18) * tr.intensity;
      if (a <= 0.02) continue;

      let col;
      let rimCol = null;
      if (tr.surf === "snow") {
        col = `rgba(76, 102, 146, ${(0.64 * a).toFixed(3)})`;
        rimCol = `rgba(244, 250, 255, ${(0.36 * a).toFixed(3)})`;
      } else if (tr.surf === "grass") {
        col = `rgba(24, 52, 16, ${(0.62 * a).toFixed(3)})`;
      } else if (tr.surf === "grass_autumn") {
        col = `rgba(68, 42, 18, ${(0.60 * a).toFixed(3)})`;
      } else if (tr.surf === "dirt") {
        col = `rgba(62, 38, 18, ${(0.62 * a).toFixed(3)})`;
      } else {
        // Асфальт и брусчатка: тёмные прорезиненные полосы протектора
        col = `rgba(20, 22, 28, ${(0.68 * a).toFixed(3)})`;
      }
      const w = tr.heavy ? 4 : 2;
      if (rimCol) {
        ctx.fillStyle = rimCol;
        drawPixelTrackLine(ctx, tr.lx0, tr.ly0 + 2, tr.lx1, tr.ly1 + 2, 2);
        drawPixelTrackLine(ctx, tr.rx0, tr.ry0 + 2, tr.rx1, tr.ry1 + 2, 2);
      }
      ctx.fillStyle = col;
      drawPixelTrackLine(ctx, tr.lx0, tr.ly0, tr.lx1, tr.ly1, w);
      drawPixelTrackLine(ctx, tr.rx0, tr.ry0, tr.rx1, tr.ry1, w);
    }
  }

  function spawnCarPuffs(x, y, angle, speed, season, dt, carObj) {
    const ang = typeof angle === "number" ? angle : 0;
    const driftAmt = carObj.driftAmount || 0;
    if (speed < 45 && driftAmt < 0.1) return;
    carObj.exhaustT = (carObj.exhaustT || 0) + dt;
    const interval = driftAmt > 0.22 ? 0.068 : 0.16;
    if (carObj.exhaustT < interval) return;
    carObj.exhaustT = 0;

    const wheels = getCarRearWheels(x, y, ang);
    const surf = classifyTireSurface(x, y);
    const bx = -Math.cos(ang);
    const by = -Math.sin(ang);

    // Сдержанная лёгкая пыль или снежная крошка из-под задних колёс (без перегруза!)
    if (driftAmt > 0.18 || (speed > 155 && (surf === "snow" || surf === "dirt" || surf === "grass" || surf === "grass_autumn"))) {
      let pCol;
      if (surf === "snow" || season === "winter") {
        pCol = Math.random() > 0.4 ? "rgba(242, 249, 255, 0.78)" : "rgba(196, 218, 246, 0.66)";
      } else if (surf === "grass") {
        pCol = Math.random() > 0.5 ? "rgba(92, 148, 56, 0.62)" : "rgba(156, 134, 96, 0.52)";
      } else if (surf === "grass_autumn") {
        pCol = Math.random() > 0.5 ? "rgba(198, 124, 42, 0.64)" : "rgba(156, 118, 78, 0.52)";
      } else {
        pCol = Math.random() > 0.4 ? "rgba(210, 204, 194, 0.56)" : "rgba(176, 170, 162, 0.46)";
      }
      const pts = driftAmt > 0.22 ? [wheels.left, wheels.right] : [Math.random() > 0.5 ? wheels.left : wheels.right];
      pts.forEach((w) => {
        state.mapSparks.push({
          x: w.x + (Math.random() - 0.5) * 3,
          y: w.y + (Math.random() - 0.5) * 2,
          vx: bx * (18 + speed * 0.07) + (Math.random() - 0.5) * 16,
          vy: by * (10 + speed * 0.05) - 8 - Math.random() * 10,
          col: pCol,
          life: 0.26 + Math.random() * 0.14,
          gravity: 12,
          size: driftAmt > 0.35 ? 4 : 2,
        });
      });
      if (state.mapSparks.length > 90) state.mapSparks.splice(0, state.mapSparks.length - 90);
    }
  }

  // Пиксельный отпечаток ботинка: подошва + каблук (по направлению шага)
  function drawBootPrint(ctx, x, y, horiz, flip, alpha, kind) {
    const a = Math.max(0, Math.min(1, alpha));
    if (a <= 0.02) return;
    let dark;
    let mid;
    if (kind === "snow" || kind === "tire_snow") {
      dark = `rgba(96, 116, 158, ${(0.55 * a).toFixed(3)})`;
      mid = `rgba(150, 170, 206, ${(0.6 * a).toFixed(3)})`;
    } else {
      dark = `rgba(64, 40, 24, ${(0.5 * a).toFixed(3)})`;
      mid = `rgba(96, 64, 40, ${(0.45 * a).toFixed(3)})`;
    }
    if (kind === "tire_snow" || kind === "tire_dirt") {
      ctx.fillStyle = dark;
      ctx.fillRect(x - 4, y - 2, 8, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x - 2, y - 2, 2, 4);
      return;
    }
    if (horiz) {
      const d = flip ? -1 : 1;
      // подошва впереди, каблук сзади
      ctx.fillStyle = dark;
      ctx.fillRect(x + (d > 0 ? 0 : -6), y - 2, 6, 4);
      ctx.fillRect(x + (d > 0 ? -6 : 2), y - 2, 4, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x + (d > 0 ? 2 : -4), y - 2, 2, 2);
    } else {
      const d = flip ? -1 : 1;
      ctx.fillStyle = dark;
      ctx.fillRect(x - 2, y + (d > 0 ? 0 : -6), 4, 6);
      ctx.fillRect(x - 2, y + (d > 0 ? -6 : 2), 4, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x - 2, y + (d > 0 ? 2 : -4), 2, 2);
    }
  }

  function makeTrailCarSpot() {
    const car = ensureTrailCar();
    const pos = car.driving ? { x: state.player.x, y: state.player.y } : trailCarPos();
    return {
      id: "trail-car",
      kind: "trail_car",
      label: car.driving ? "НАША AUDI RS" : "AUDI RS SPORTBACK",
      place: car.driving ? "Припарковаться и выйти вдвоём" : "Открыть тебе дверь и поехать",
      actionText: car.driving ? "Выйти" : "Сесть",
      x: pos.x,
      y: pos.y,
      doorX: pos.x,
      doorY: pos.y + 18,
      s: car.s,
    };
  }

  function updateLawnButtonLabel() {
    const lbl = $("lawn-label");
    if (!lbl) return;
    const isWin = window.TrailWorld && window.TrailWorld.seasonAt(state.player.x, state.player.y) === "winter";
    if (!state.worldPose) {
      lbl.textContent = isWin ? "Ангелы" : "На травку";
    } else if (state.worldPose.kind === "snow_angels") {
      lbl.textContent = "Встать";
    } else if (state.worldPose.kind === "lawn_sit") {
      lbl.textContent = isWin ? "Ангелы" : "Поваляться";
    } else {
      lbl.textContent = "Встать";
    }
  }

  function pickClearLawnSpot(px, py) {
    const tw = window.TrailWorld;
    if (!tw) return { x: px, y: py };
    const obs = tw.getObstacles ? tw.getObstacles() : [];
    const dec = tw.getDecorItems ? tw.getDecorItems() : [];
    const isClear = (cx, cy, roadPad) => {
      if (cx < 90 || cy < 90 || cx > tw.W - 90 || cy > tw.H - 90) return false;
      if (roadPad >= 0 && tw.isRoadAt && tw.isRoadAt(cx, cy, roadPad)) return false;
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        if (cx + 46 > o.x0 && cx - 46 < o.x1 && cy + 72 > o.y0 && cy - 26 < o.y1) {
          return false;
        }
      }
      for (let i = 0; i < dec.length; i++) {
        const it = dec[i];
        if (Math.abs(cx - it.x) < 64 && it.y >= cy - 22 && it.y <= cy + 148) {
          return false;
        }
      }
      return true;
    };
    if (isClear(px, py, 38)) return { x: px, y: py };
    const radii = [36, 58, 82, 108, 134];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    const roadPads = [38, 0, -1];
    for (let pass = 0; pass < roadPads.length; pass++) {
      const rPad = roadPads[pass];
      if (pass > 0 && isClear(px, py, rPad)) return { x: px, y: py };
      for (let r = 0; r < radii.length; r++) {
        const rad = radii[r];
        for (let d = 0; d < dirs.length; d++) {
          const nx = Math.round(px + dirs[d][0] * rad);
          const ny = Math.round(py + dirs[d][1] * rad);
          if (isClear(nx, ny, rPad)) return { x: nx, y: ny };
        }
      }
    }
    return { x: px, y: py };
  }

  function toggleLawnPose() {
    if (state.screen !== "map" || state.interior || state.trailCar.driving || state.actionCutscene || state.dialogueSeq) return;
    clearInputs();
    state.emote = null;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    const season = window.TrailWorld ? window.TrailWorld.seasonAt(state.player.x, state.player.y) : "summer";
    const isWin = season === "winter";
    if (isWin) {
      if (!state.worldPose || state.worldPose.kind !== "snow_angels") {
        const clearPt = pickClearLawnSpot(state.player.x, state.player.y);
        state.player.x = clearPt.x;
        state.player.y = clearPt.y;
        state.trail.x = clearPt.x;
        state.trail.y = clearPt.y;
        if (!Array.isArray(state.story.snowAngels)) state.story.snowAngels = [];
        let imprint = state.story.snowAngels.find((a) => Math.hypot(a.x - clearPt.x, a.y - clearPt.y) < 34);
        if (!imprint) {
          const nextVar = (state.story.snowAngels.length + Math.floor(Math.random() * 2)) % 5;
          imprint = {
            x: Math.round(clearPt.x),
            y: Math.round(clearPt.y),
            progress: 0.22,
            variant: nextVar,
            mirror: state.story.snowAngels.length % 2,
          };
          state.story.snowAngels.push(imprint);
          if (state.story.snowAngels.length > 24) state.story.snowAngels.shift();
        }
        state.worldPose = {
          kind: "snow_angels",
          x: imprint.x,
          y: imprint.y,
          imprint,
          progress: imprint.progress,
          snowTimer: 0,
          t: 0,
        };
        saveStory();
        Sfx.foley("whoosh", 0.14);
        for (let k = 0; k < 16; k++) {
          const ang = (Math.PI * 2 * k) / 16;
          state.mapSparks.push({
            x: imprint.x + (Math.random() - 0.5) * 64,
            y: imprint.y + (Math.random() - 0.5) * 20,
            vx: Math.cos(ang) * (24 + Math.random() * 28),
            vy: -20 - Math.random() * 26,
            col: k % 3 === 0 ? "#ffffff" : (k % 3 === 1 ? "#dceeff" : "#b8d6f5"),
            size: k % 2 ? 4 : 2,
            life: 0.9 + Math.random() * 0.45,
            heart: k % 7 === 0,
            gravity: 34,
          });
        }
        setSpeech("Снежные ангелы! Машем руками и ногами — наши следы останутся на снегу", 4.5, "dasha", "love");
      } else {
        if (state.worldPose.imprint) {
          state.worldPose.imprint.progress = Math.max(0.55, state.worldPose.imprint.progress || 1);
        }
        state.worldPose = null;
        saveStory();
        Sfx.foley("whoosh", 0.10);
        setSpeech("Встаём и любуемся нашими снежными ангелами!", 3.2, "misha", "happy");
      }
      updateLawnButtonLabel();
      return;
    }

    if (!state.worldPose || (state.worldPose.kind !== "lawn_sit" && state.worldPose.kind !== "lawn_lie")) {
      const clearPt = pickClearLawnSpot(state.player.x, state.player.y);
      state.player.x = clearPt.x;
      state.player.y = clearPt.y;
      state.trail.x = clearPt.x;
      state.trail.y = clearPt.y;
      state.worldPose = { kind: "lawn_sit", x: clearPt.x, y: clearPt.y, t: 0 };
      Sfx.foley("whoosh", 0.13);
      setSpeech(
        "Расстелил плед прямо на лужайке! Нажми ещё раз — поваляемся и посмотрим на облака",
        4.2, "misha", "love"
      );
    } else if (state.worldPose.kind === "lawn_sit") {
      state.worldPose = { kind: "lawn_lie", x: state.worldPose.x, y: state.worldPose.y, t: 0 };
      Sfx.foley("whoosh", 0.13);
      for (let k = 0; k < 10; k++) {
        state.mapSparks.push({
          x: state.player.x + (Math.random() - 0.5) * 56,
          y: state.player.y - 16,
          vx: (Math.random() - 0.5) * 28,
          vy: -18 - Math.random() * 22,
          col: k % 2 ? "#ff6b8b" : "#ffe066",
          life: 1.1,
          heart: k % 3 === 0,
          gravity: 16,
        });
      }
      setSpeech(
        "Валяемся на травке вдвоём… смотри, вон то облако похоже на Боню!",
        4.5, "dasha", "love"
      );
    } else {
      state.worldPose = null;
      Sfx.foley("whoosh", 0.10);
      setSpeech("Давай руку, поднимаемся и идём гулять дальше", 2.8, "misha", "happy");
    }
    updateLawnButtonLabel();
  }

  function activateWorldInteract(spot) {
    if (!spot) return;
    const p = state.player;
    const dist = Math.hypot(p.x - spot.doorX, p.y - spot.doorY);
    if (dist > 34) {
      walkOpenWorldTo(spot.doorX, spot.doorY, spot);
      return;
    }
    clearInputs();
    state.emote = null;
    const ik = spot.interactKind;
    if (ik === "bench" || ik === "log") {
      if (state.worldPose && state.worldPose.kind === "bench_sit" && Math.hypot(state.worldPose.x - spot.seatX, state.worldPose.y - spot.seatY) < 18) {
        state.worldPose.stage = ((state.worldPose.stage || 0) + 1) % 3;
        playSfx("click");
        for (let k = 0; k < 7; k++) {
          state.mapSparks.push({
            x: spot.seatX + (Math.random() - 0.5) * 26,
            y: spot.seatY - 36,
            vx: (Math.random() - 0.5) * 26,
            vy: -24 - Math.random() * 18,
            col: "#ff4d6d",
            life: 0.9,
            heart: true,
            gravity: 24,
          });
        }
        const lines = [
          ["dasha", "Так хорошо сидеть с тобой в обнимку…"],
          ["misha", "Иди сюда, поцелую!"],
          ["dasha", "Можем сидеть так хоть до самого вечера"],
        ];
        const ln = lines[state.worldPose.stage];
        setSpeech(ln[1], 3.4, ln[0], "love");
        return;
      }
      state.worldPose = { kind: "bench_sit", x: spot.seatX, y: spot.seatY, subKind: ik, stage: 0, t: 0 };
      Sfx.foley("whoosh", 0.11);
      setSpeech(
        ik === "log"
          ? "Присели на тёплое лесное брёвнышко… слышишь, как шумит листва?"
          : "Присели отдохнуть вдвоём на лавочку (нажми E ещё раз - поцеловаться, стрелки - встать)",
        4.2, "dasha", "love"
      );
      updateLawnButtonLabel();
    } else if (ik === "pergola" || ik === "playground") {
      state.worldPose = { kind: "swing_sit", x: spot.seatX, y: spot.seatY, subKind: ik, t: 0 };
      Sfx.foley("whoosh", 0.13);
      setSpeech("Качаемся вдвоём! Выше-выше!", 3.8, "dasha", "love");
      updateLawnButtonLabel();
    } else if (ik === "gazebo") {
      state.worldPose = { kind: "gazebo_dance", x: spot.seatX, y: spot.seatY, t: 0 };
      playSfx("ach");
      setSpeech("Медленный танец вдвоём под тёплым фонариком беседки…", 4.2, "misha", "love");
      updateLawnButtonLabel();
    } else if (ik === "fountain") {
      Sfx.foley("clink", 0.16);
      for (let k = 0; k < 18; k++) {
        const isCoin = k === 0;
        state.mapSparks.push({
          x: spot.x + (isCoin ? 0 : (Math.random() - 0.5) * 32),
          y: spot.y - (isCoin ? 6 : 8),
          vx: isCoin ? 0 : (Math.random() - 0.5) * 52,
          vy: isCoin ? -58 : (-32 - Math.random() * 36),
          col: isCoin ? "#ffe066" : (k % 2 ? "#7ce8ff" : "#ffffff"),
          life: 0.9,
          heart: k % 5 === 0,
          size: isCoin ? 6 : 4,
          gravity: 95,
        });
      }
      setSpeech("Бросили блестящую монетку в фонтан! Наше желание на 2026 точно сбудется", 4.2, "dasha", "love");
    } else if (ik === "snowman") {
      Sfx.foley("whoosh", 0.15);
      for (let k = 0; k < 16; k++) {
        state.mapSparks.push({
          x: spot.x + (Math.random() - 0.5) * 34,
          y: spot.y - 18,
          vx: (Math.random() - 0.5) * 60,
          vy: -28 - Math.random() * 38,
          col: k % 3 === 0 ? "#9ad1ff" : "#ffffff",
          life: 0.85,
          size: 4,
          gravity: 85,
        });
      }
      setSpeech("Поправили снеговику шарфик и устроили перестрелку снежками!", 3.8, "misha", "happy");
    } else if (ik === "flower_bed") {
      playSfx("click");
      state.carryingTreat = "bouquet";
      for (let k = 0; k < 12; k++) {
        state.mapSparks.push({
          x: spot.x + (Math.random() - 0.5) * 30,
          y: spot.y - 14,
          vx: (Math.random() - 0.5) * 36,
          vy: -22 - Math.random() * 26,
          col: k % 2 ? "#ff7aa2" : "#ffe066",
          life: 1.0,
          heart: k % 2 === 0,
          gravity: 25,
        });
      }
      setSpeech("Сорвал самый нежный цветочек и вплёл тебе в волосы", 3.8, "misha", "love");
    } else if (ik === "notice_board") {
      playSfx("click");
      const notes = [
        "Объявление: «У дома на ул. Мира, 18 живёт самый важный рыжий кот района - гладить обязательно!»",
        "Записка мелом: «Даша + Миша = лучшая пара Йошкар-Олы и Медведево 2026!»",
        "Афиша: «Свежие круассаны в пекарне на Бульваре и горячий раф в Кофе с собой - заходите греться!»",
        "Заметка: «Маршрутка №30 ходит без опозданий от Медведевской гимназии прямо до Астрона!»",
      ];
      const msg = notes[state.noticeIdx % notes.length];
      state.noticeIdx++;
      setSpeech(msg, 4.4, "dasha", "happy");
    } else if (ik === "bus30") {
      const stops = [
        { x: 640, y: 600, name: "Медведевская гимназия" },
        { x: 580, y: 1210, name: "Дом Даши (ул. Мира, 18)" },
        { x: 3565, y: 1790, name: "Фитнес-клуб «Астрон»" },
      ];
      state.busDestIdx = (state.busDestIdx + 1) % stops.length;
      const dst = stops[state.busDestIdx];
      if (Math.hypot(p.x - dst.x, p.y - dst.y) < 180) {
        state.busDestIdx = (state.busDestIdx + 1) % stops.length;
      }
      const targetStop = stops[state.busDestIdx];
      playSfx("horn");
      runSceneTransition(() => {
        state.worldPose = null;
        state.player.x = targetStop.x;
        state.player.y = targetStop.y;
        state.trail.x = targetStop.x;
        state.trail.y = targetStop.y;
        syncPlayerToTrail();
        setSpeech(`Доехали вдвоём на маршрутке №30: ${targetStop.name}!`, 4.0, "dasha", "love");
        updateQuestPill();
      });
    } else if (ik === "doorbell") {
      Sfx.foley("clink", 0.14);
      const replies = [
        "Голос из домофона: «С наступающим 2026-м, ребятки! Какая вы красивая пара!»",
        "Из-за двери слышно уютное мурчание кота и запах мандаринов!",
        "Соседка из окошка: «Совет да любовь вам, молодёжь!»",
      ];
      setSpeech(replies[(Math.round(spot.x + spot.y)) % replies.length], 3.8, "misha", "happy");
    }
  }

  function toggleTrailCar() {
    if (state.actionCutscene || state.interior || state.storyCutscene || state.dialogueSeq) return;
    const car = ensureTrailCar();
    const tr = state.trail;
    clearInputs();
    state.emote = null;
    state.worldPose = null;
    updateLawnButtonLabel();
    tr.targetX = null;
    tr.targetY = null;
    tr.pendingSpot = null;
    tr.pendingSit = null;

    if (!car.driving) {
      const p = state.player;
      const dist = Math.hypot(p.x - car.x, p.y - car.y);
      const needPullUp = dist > 150;
      const parkX = needPullUp
        ? Math.max(150, Math.min((window.TrailWorld ? window.TrailWorld.W : 3840) - 150, p.x + 14))
        : car.x;
      const parkY = needPullUp
        ? Math.max(150, Math.min((window.TrailWorld ? window.TrailWorld.H : 2560) - 150, p.y - 22))
        : car.y;
      const sideDir = (car.dir8 === 3 || car.dir8 === 4 || car.dir8 === 5) ? 4 : 0;
      const sideAng = sideDir === 4 ? Math.PI : 0;
      const safePark = needPullUp ? pickSafeCarParkSpot(parkX, parkY, sideAng) : { x: parkX, y: parkY };
      if (!safePark || carHitsAnyObstacle(safePark.x, safePark.y, sideAng)) {
        setSpeech("Тут машине тесно. Давай выйдем на дорогу!", 2.6, "misha");
        return;
      }
      car.dir8 = sideDir;
      car.angle = sideAng;
      car.facingLeft = sideDir === 4;
      car.drifting = false;
      car.driftAmount = 0;
      car.lastRearL = null;
      car.lastRearR = null;
      state.actionCutscene = {
        kind: "car_board",
        t: 0,
        pullDur: needPullUp ? 0.48 : 0,
        dur: (needPullUp ? 0.48 : 0) + 2.55,
        fromCarX: needPullUp ? (safePark.x - (sideDir === 4 ? -140 : 140)) : safePark.x,
        fromCarY: safePark.y,
        carX: safePark.x,
        carY: safePark.y,
        sideDir,
        startPX: p.x,
        startPY: p.y,
        openedPassSfx: false,
        closedPassSfx: false,
        openedDrvSfx: false,
      };
      if (needPullUp) playSfx("horn");
    } else {
      // Реалистичная кат-сцена высадки: Миша выходит, обходит капот и открывает дверь Даше!
      const sideDir = (car.dir8 === 3 || car.dir8 === 4 || car.dir8 === 5) ? 4 : 0;
      const sideAng = sideDir === 4 ? Math.PI : 0;
      // Проверяем повёрнутый кузов и место для обоих до начала высадки.
      if (carHitsAnyObstacle(state.player.x, state.player.y, sideAng)) {
        setSpeech("Для парковки мало места. Отъедем чуть дальше?", 2.6, "dasha");
        return;
      }
      car.driving = false;
      const oldAngle = car.angle;
      car.angle = sideAng;
      car.x = state.player.x;
      car.y = state.player.y;
      const exitPos = pickCarExitSpot(car.x, car.y, sideDir);
      if (!exitPos) {
        car.angle = oldAngle;
        car.driving = true;
        setSpeech("Дверь не открыть. Отъедем чуть дальше?", 2.6, "dasha");
        return;
      }
      car.vx = 0;
      car.vy = 0;
      car.brake = false;
      Sfx.stopEngine();
      car.dir8 = sideDir;
      car.facingLeft = sideDir === 4;
      car.drifting = false;
      car.driftAmount = 0;
      car.lastRearL = null;
      car.lastRearR = null;
      state.input.drift = false;
      state.nearSpot = null;
      $("app").classList.remove("is-driving");
      $("btn-car-drift").classList.add("hidden");
      state.actionCutscene = {
        kind: "car_exit",
        t: 0,
        dur: 1.65,
        carX: car.x,
        carY: car.y,
        sideDir,
        endX: exitPos.x,
        endY: exitPos.y,
        openedSfx: false,
      };
    }
  }

  function showChapterBanner(monthIdx, onDone) {
    hideChapterBanner();
    const m = DATA.months[monthIdx] || { name: `МЕСЯЦ ${monthIdx + 1}` };
    const el = $("chapter-banner");
    if ($("chapter-banner-num")) $("chapter-banner-num").textContent = `ГЛАВА ${monthIdx + 1}`;
    if ($("chapter-banner-month")) $("chapter-banner-month").textContent = m.name;
    if (el) el.classList.remove("hidden");
    state.trail.bannerActive = true;
    state.trail.bannerTimer = setTimeout(() => {
      hideChapterBanner();
      if (onDone) onDone();
    }, 1280);
  }

  function getNextTrailTarget() {
    if (!window.TrailWorld) return { kind: "chest", monthIdx: 0 };
    const TW = window.TrailWorld;
    const ch = state.trail.chapter;
    const curChest = TW.getChestSpot(ch);
    const passedOrAtCur = curChest && (state.trail.s >= curChest.s - 34 || state.trail.opened.has(ch));
    const nextIdx = passedOrAtCur ? ch + 1 : ch;
    if (nextIdx >= 12) {
      const gate = TW.spots.find((sp) => sp.kind === "finale");
      return { kind: "finale", spot: gate };
    }
    return { kind: "chest", monthIdx: nextIdx, spot: TW.getChestSpot(nextIdx) };
  }

  /* ==================== ДНЕВНИК НАШЕГО 2026 (7 СТРАНИЦ · СТРОГИЙ ПОРЯДОК СЮЖЕТА) ==================== */
  function getOpenWorldQuests() {
    const TW = window.TrailWorld;
    const st = state.story;
    const spots = TW ? TW.spots : [];
    const byId = (id) => spots.find((sp) => sp.id === id) || null;
    const sch = byId("b-school");
    const kb = byId("b-kb");
    const gym = byId("b-gym");
    const dasha = byId("b-dasha");
    const bonya = byId("story-bonya");
    const jBench = byId("story-july-bench");
    const flowers = TW?.storyPoints?.flowers || [];
    const lamps = TW?.storyPoints?.octLamps || [];
    const fl = flowers.find((f) => !st.flowers.includes(f.id)) || flowers[0] || { x: 2290, y: 560 };
    const octL = lamps.find((l) => !st.octLamps.includes(l.idx)) || lamps[0] || { x: 780, y: 1915 };
    const gymCount = GYM_GAMES.filter((g) => state.gymDone.has(g)).length;
    const nextFlowerNum = Math.min(3, st.flowers.length + 1);
    const nextLampNum = Math.min(4, st.octLamps.length + 1);
    return [
      {
        id: "q-school",
        stepNum: 1,
        label: "Гимназия",
        navLabel: "Гимназия",
        tag: "Зима",
        note: "Страница 1: загляни со мной в нашу гимназию",
        done: Boolean(st.febLesson),
        x: sch ? sch.doorX : 640,
        y: sch ? sch.doorY : 580,
        spot: sch,
      },
      {
        id: "q-flowers",
        stepNum: 2,
        label: `Цветы ${st.flowers.length}/3`,
        navLabel: `Цветок ${nextFlowerNum}/3`,
        tag: "Весна",
        note: "Страница 2: соберём 3 цветка на весенней аллее",
        done: st.flowers.length >= 3,
        x: fl.x,
        y: fl.y,
      },
      {
        id: "q-bonya",
        stepNum: 3,
        label: "Малышка Боня",
        navLabel: "Малышка Боня",
        tag: "Весна",
        note: "Страница 3: за мостиком тебя ждёт малышка Боня",
        done: Boolean(st.bonya),
        x: bonya ? bonya.doorX : 3270,
        y: bonya ? bonya.doorY : 560,
        spot: bonya,
      },
      {
        id: "q-kb",
        stepNum: 4,
        label: st.july >= 2 ? "Лавка заката" : "9-эт. К&Б",
        navLabel: st.july >= 2 ? "Лавка заката" : "9-эт. К&Б",
        tag: "Лето",
        note: st.july >= 2 ? "Страница 4: газява и хрумки с собой — на нашу лавочку!" : "Страница 4: зайдём в «К&Б» за газявой и хрумками",
        done: st.july >= 3,
        x: (st.july === 2 && jBench) ? jBench.doorX : (kb ? kb.doorX : 2510),
        y: (st.july === 2 && jBench) ? jBench.doorY : (kb ? kb.doorY : 1760),
        spot: st.july === 2 ? jBench : kb,
      },
      {
        id: "q-gym",
        stepNum: 5,
        label: "Зал «Астрон»",
        navLabel: "Зал «Астрон»",
        tag: "Лето",
        note: "Страница 5: потренируемся вместе в «Астроне»",
        done: Boolean(st.aug || gymCount >= 5),
        x: gym ? gym.doorX : 3360,
        y: gym ? gym.doorY : 1712,
        spot: gym,
      },
      {
        id: "q-autumn",
        stepNum: 6,
        label: st.sep ? `Огни ${st.octLamps.length}/4` : "К Даше домой",
        navLabel: st.sep ? `Фонарь ${nextLampNum}/4` : "Дом Даши (Мира, 18)",
        tag: "Осень",
        note: st.sep ? "Страница 6: зажжём все 4 осенних фонаря" : "Страница 6: заглянем к Даше в квартиру (ул. Мира, 18, подъезд №2)",
        done: Boolean(st.sep && st.octLamps.length >= 4),
        x: (!st.sep && dasha) ? dasha.doorX : octL.x,
        y: (!st.sep && dasha) ? dasha.doorY : octL.y,
        spot: !st.sep ? dasha : null,
      },
      {
        id: "q-dasha",
        stepNum: 7,
        label: "Двор Даши",
        navLabel: "Двор Даши",
        tag: "Зима",
        note: "Страница 7: провожу тебя до подъезда №2 на ул. Мира, 18",
        done: Boolean(st.nov),
        x: dasha ? dasha.doorX : 580,
        y: dasha ? dasha.doorY : 1188,
        spot: dasha,
      },
    ];
  }

  function getActiveQuestId() {
    if (!state.story.diaryFound) return null;
    const qs = getOpenWorldQuests();
    const active = qs.find((q) => !q.done);
    return active ? active.id : "finale";
  }

  function advanceChronologyHint(forcePin) {
    if (!state.story.diaryFound || !window.TrailWorld) return;
    if (!forcePin && state.trail.waypoint && state.trail.waypoint.id === "custom") return;
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (nextQ) {
      pinWaypoint(nextQ.x, nextQ.y, nextQ.navLabel || nextQ.label, nextQ.id);
    } else {
      const gate = window.TrailWorld.spots.find((sp) => sp.kind === "finale");
      if (gate) pinWaypoint(gate.doorX, gate.doorY, "Финал 2026", "finale-gate");
    }
  }

  function collectDiary() {
    if (state.story.diaryFound) return;
    state.story.diaryFound = true;
    saveStory();
    playSfx("ach");
    const dp = (window.TrailWorld && window.TrailWorld.DIARY_POS) || { x: state.player.x, y: state.player.y };
    for (let k = 0; k < 18; k++) {
      const ang = (Math.PI * 2 * k) / 18;
      state.mapSparks.push({
        x: dp.x,
        y: dp.y - 16,
        vx: Math.cos(ang) * (36 + Math.random() * 44),
        vy: Math.sin(ang) * 32 - 42,
        col: k % 2 ? "#ffe066" : "#ff5c8a",
        life: 0.95 + Math.random() * 0.35,
        heart: k % 3 === 0,
        gravity: 34,
      });
    }
    if (state.trail.waypoint && state.trail.waypoint.id === "story-diary") {
      state.trail.waypoint = null;
    }
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
    const startDiaryTalk = () => {
      playDialogueSeq([
        { who: "dasha", text: "«Дневник нашего 2026 — для любимой Даши»… Миш, ты сам всё собрал?", expr: "love" },
        { who: "misha", text: "Да. Первая страница — наша зимняя гимназия. Дальше весна, лето, осень и финал", expr: "happy" },
        { who: "misha", text: "Золотая стрелочка мягко подскажет следующий шаг, но ты можешь гулять где захочется", expr: "love" },
      ], () => {
        advanceChronologyHint(true);
        updateQuestPill();
      });
    };
    startCinematic({
      id: "story_diary",
      dur: 2.3,
      caption: "Дневник нашего 2026 — всё только начинается",
      choreo: "love",
      keyframes: [
        { t: 0.0, fx: dp.x, fy: dp.y - 10, z: 1.05 },
        { t: 0.55, fx: dp.x, fy: dp.y - 12, z: 1.28 },
        { t: 1.0, fx: state.player.x, fy: state.player.y, z: 1.0 },
      ],
      onDone: startDiaryTalk,
    });
  }

  function pinWaypoint(x, y, label, id) {
    state.trail.waypoint = { x, y, label, id: id || "" };
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
  }

  function updateTrailNextButton() {
    const lbl = $("trail-next-label");
    const prevBtn = $("btn-trail-prev");
    if (!lbl || !window.TrailWorld) return;
    if (prevBtn) {
      prevBtn.disabled = false;
      prevBtn.textContent = state.trailCar.driving ? "Выйти" : "Машина";
      prevBtn.title = state.trailCar.driving ? "Выйти из машины" : "Сесть в нашу Audi RS";
      prevBtn.setAttribute("aria-label", prevBtn.title);
    }
    if (!state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id === "story-diary")) {
      lbl.textContent = "К дневнику 2026";
      return;
    }
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (state.trail.waypoint && state.trail.waypoint.label) {
      const matchedQ = qs.find((q) => q.id === state.trail.waypoint.id && !q.done);
      lbl.textContent = matchedQ
        ? `Шаг ${matchedQ.stepNum}/${qs.length}: ${matchedQ.navLabel || matchedQ.label}`
        : `К цели: ${state.trail.waypoint.label}`;
    } else if (nextQ) {
      lbl.textContent = `Шаг ${nextQ.stepNum}/${qs.length}: ${nextQ.navLabel || nextQ.label}`;
    } else {
      lbl.textContent = "Финал 2026";
    }
  }

  function isCollapsibleDiaryMode() {
    return window.innerHeight <= 500 || document.documentElement.classList.contains("force-touch");
  }

  function setDiaryMobileOpen(open) {
    const panel = $("trail-chapters-panel");
    const toggleBtn = $("btn-diary-toggle");
    if (!panel) return;
    const next = Boolean(open) && isCollapsibleDiaryMode();
    panel.classList.toggle("is-diary-open", next);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", next ? "true" : "false");
    }
  }

  function renderTrailChaptersUI(force) {
    const list = $("trail-chapters-list");
    const qList = $("trail-quests-list");
    const countEl = $("trail-ch-count");
    const toggleCountEl = $("diary-toggle-count");
    const guideEl = $("diary-guide-note");
    if (!list) return;
    const ch = state.trail.chapter;
    const openedSize = state.trail.opened.size;
    const qs = getOpenWorldQuests();
    const qSig = `${Boolean(state.story.diaryFound)}|` + qs.map((q) => `${q.id}:${q.done}:${q.label}:${q.x}:${q.y}`).join(",") + `|${state.trail.waypoint ? state.trail.waypoint.id : ""}|${state.trail.panelTab}`;
    if (!force && ch === state.trail.lastRenderedChapter && openedSize === state.trail.lastRenderedOpenedSize && qSig === state.trail.lastRenderedQuestSig) {
      return;
    }
    state.trail.lastRenderedChapter = ch;
    state.trail.lastRenderedOpenedSize = openedSize;
    state.trail.lastRenderedQuestSig = qSig;
    updateTrailNextButton();

    const doneQ = qs.filter((q) => q.done).length;
    const nextQ = qs.find((q) => !q.done);
    if (countEl) {
      countEl.textContent = state.trail.panelTab === "quests"
        ? `Путь ${doneQ}/${qs.length}`
        : `Главы ${openedSize}/12`;
    }
    if (toggleCountEl) {
      toggleCountEl.textContent = state.trail.panelTab === "quests"
        ? `${doneQ}/${qs.length}`
        : `${openedSize}/12`;
    }
    if (guideEl) {
      if (!state.story.diaryFound) {
        guideEl.textContent = "Найди «Дневник 2026» у тропинки рядом";
        guideEl.classList.add("is-finding");
      } else if (nextQ) {
        guideEl.textContent = nextQ.note;
        guideEl.classList.remove("is-finding");
      } else {
        guideEl.textContent = "Весь 2026 пройден — идём на площадь к финалу!";
        guideEl.classList.remove("is-finding");
      }
    }

    if (qList) {
      qList.classList.toggle("hidden", state.trail.panelTab !== "quests");
      list.classList.toggle("hidden", state.trail.panelTab === "quests");
      qList.innerHTML = "";
      qs.forEach((q) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isPinned = Boolean(state.trail.waypoint && state.trail.waypoint.id === q.id);
        btn.className = `trail-q-btn${q.done ? " is-done" : ""}${isPinned ? " is-pinned" : ""}`;
        btn.innerHTML = `<span>${q.stepNum}. ${q.label}</span><span class="trail-q-tag">${q.done ? "Есть" : q.tag}</span>`;
        btn.addEventListener("click", () => {
          playSfx("click");
          pinWaypoint(q.x, q.y, q.navLabel || q.label, q.id);
          setDiaryMobileOpen(false);
          setSpeech(`Отметил «${q.navLabel || q.label}» (${q.tag}) на карте — пойдём туда!`, 2.8, "misha", "happy");
        });
        qList.appendChild(btn);
      });
    }

    if (!list.children.length) {
      for (let i = 0; i < 12; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "trail-ch-btn";
        btn.dataset.monthIdx = String(i);
        btn.innerHTML = `<span>${MONTHS_SHORT[i]}</span><span class="trail-ch-dot"></span>`;
        btn.addEventListener("click", () => {
          if (!window.TrailWorld) return;
          playSfx("click");
          setDiaryMobileOpen(false);
          if (state.trail.opened.has(i)) {
            openMonthAlbum(i);
            return;
          }
          const chest = window.TrailWorld.getChestSpot(i);
          const mName = (DATA.months[i] && DATA.months[i].name) || MONTHS_SHORT[i];
          if (chest) {
            pinWaypoint(chest.doorX, chest.doorY, `Сундук ${mName}`, `chest-${i}`);
            setSpeech(`Отметил сундук «${mName}» на карте — заглянем туда?`, 3, "misha", "happy");
          }
        });
        list.appendChild(btn);
      }
    }

    for (let i = 0; i < list.children.length; i++) {
      const btn = list.children[i];
      const isOpen = state.trail.opened.has(i);
      btn.classList.toggle("is-active", i === ch);
      btn.classList.toggle("is-opened", isOpen);
      btn.classList.toggle("is-locked", false);
      const dot = btn.querySelector(".trail-ch-dot");
      if (dot) dot.textContent = isOpen ? "*" : "";
    }
  }

  function openTrailSpot(spot) {
    if (!spot || state.trail.bannerActive || state.overlayActive || state.actionCutscene || state.dialogueSeq) return;
    if (spot.kind === "trail_car") {
      toggleTrailCar();
      return;
    }
    if (state.storyCutscene) return;
    if (state.trailCar.driving && !["chest", "memory", "finale"].includes(spot.kind)) {
      setSpeech("Давай припаркуемся и выйдем из машины.", 2.4, "dasha");
      return;
    }
    if (spot.kind === "chest") {
      const idx = spot.monthIdx;
      if (!state.trail.opened.has(idx)) {
        state.trail.opened.add(idx);
        saveTrailState();
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        playSfx("ach");
      }
      openMonthAlbum(idx);
    } else if (spot.kind === "story") {
      const s = state.story;
      const activeId = getActiveQuestId();
      if (spot.storyId === "diary" && !s.diaryFound) {
        collectDiary();
      } else if (spot.storyId === "bonya" && !s.bonya && activeId === "q-bonya") {
        s.bonya = true;
        saveStory();
        playSfx("ach");
        for (let k = 0; k < 14; k++) {
          const ang = (Math.PI * 2 * k) / 14;
          state.mapSparks.push({
            x: spot.x,
            y: spot.y - 18,
            vx: Math.cos(ang) * (40 + Math.random() * 45),
            vy: Math.sin(ang) * 35 - 45,
            col: k % 2 ? "#ff4d6d" : "#c084fc",
            life: 0.9,
            heart: true,
          });
        }
        advanceChronologyHint(true);
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateQuestPill();
        startCinematic({
          id: "story_bonya",
          dur: 2.2,
          caption: "Малышка Боня теперь всегда гуляет с нами",
          choreo: "love",
          keyframes: [
            { t: 0.0, fx: spot.x, fy: spot.y, z: 1.08 },
            { t: 0.6, fx: spot.x, fy: spot.y - 6, z: 1.28 },
            { t: 1.0, fx: state.player.x, fy: state.player.y, z: 1.0 },
          ],
          onDone: () => setSpeech("Малышка Боня! Пойдёшь гулять с нами?", 3.6, "dasha", "love"),
        });
      } else if (spot.storyId === "july_bench" && activeId === "q-kb") {
        if (s.july === 2) {
          const pt = (window.TrailWorld && window.TrailWorld.storyPoints && window.TrailWorld.storyPoints.julyBench) || spot;
          if (Math.hypot(state.player.x - pt.x, state.player.y - pt.y) < 56) {
            s.july = 3;
            s.bag = [];
            saveStory();
            advanceChronologyHint(true);
            for (let k = 0; k < 14; k++) {
              state.mapSparks.push({ x: pt.x + (Math.random() - 0.5) * 28, y: pt.y - 26, vx: (Math.random() - 0.5) * 45, vy: -35 - Math.random() * 25, col: k % 2 ? "#f5c242" : "#ff6b8b", life: 1.0, heart: k % 2 === 0, gravity: 40 });
            }
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateQuestPill();
            startCutscene("july_bench", pt.x, pt.y, 5.0);
          } else {
            walkToBenchThenSit("july_bench", pt.x, pt.y, 5.0);
          }
        }
      }
      renderTrailChaptersUI(false);
    } else if (spot.kind === "building") {
      playSfx("click");
      enterInterior(spot);
    } else if (spot.kind === "memory" && spot.mem) {
      playSfx("click");
      openMemoryList(spot.monthIdx, [spot.mem], 0);
    } else if (spot.kind === "world_interact") {
      activateWorldInteract(spot);
    } else if (spot.kind === "npc_chat" && spot.npc) {
      playSfx("click");
      setSpeech(spot.npc.quote || "Какая прекрасная погода для прогулки вдвоём!", 3.8, "dasha", "happy");
    } else if (spot.kind === "finale") {
      startCinematic({
        id: "story_finale_gate",
        dur: 2.0,
        caption: "Наш 2026 в одном сердце",
        choreo: "celebrate",
        keyframes: [
          { t: 0.0, fx: spot.x, fy: spot.y, z: 1.05 },
          { t: 0.7, fx: spot.x, fy: spot.y - 16, z: 1.28 },
          { t: 1.0, fx: spot.x, fy: spot.y - 16, z: 1.32 },
        ],
        onDone: goToFinale,
      });
    }
  }

  function updateTrailWalker(dt) {
    if (!window.TrailWorld || state.trail.bannerActive) return;
    const TW = window.TrailWorld;
    const p = state.player;
    const tr = state.trail;

    // Обновляем пиксельные частицы (сердечки, листья, крошки) на тропе
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 90) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }

    if (state.overlayActive) return;
    if (state.dialogueSeq) {
      p.vx = 0;
      p.vy = 0;
      p.frame = 0;
      if (state.trailCar) {
        state.trailCar.vx = 0;
        state.trailCar.vy = 0;
        state.trailCar.drifting = false;
      }
      return;
    }

    // Обнимашки пары на месте
    updateEmote(dt);

    const hasMoveInput = Boolean(state.joyVec)
      || state.input.up || state.input.down || state.input.left || state.input.right;

    // Плавное обновление реалистичных сюжетных микро-катсцен (посадка в Audi RS с открытием двери Даше + вход/выход через двери зданий!)
    if (state.actionCutscene) {
      const ac = state.actionCutscene;
      ac.t += dt;
      if (ac.kind === "car_board") {
        const car = ensureTrailCar();
        if (ac.t < ac.pullDur) {
          const pk = Math.min(1, ac.t / Math.max(0.01, ac.pullDur));
          const ease = 1 - Math.pow(1 - pk, 3);
          car.x = ac.fromCarX + (ac.carX - ac.fromCarX) * ease;
          car.y = ac.carY;
          car.wheelPhase = (car.wheelPhase || 0) + dt * 10;
        } else {
          car.x = ac.carX;
          car.y = ac.carY;
          const bt = ac.t - ac.pullDur;
          if (bt >= 0.52 && !ac.openedPassSfx) {
            ac.openedPassSfx = true;
            Sfx.foley("clink", 0.16);
            setSpeech("Прошу, принцесса - пристёгивайся!", 2.4, "misha", "love");
            state.mapSparks.push({ x: ac.carX, y: ac.carY - 34, vx: 0, vy: -22, col: "#ff4d6d", life: 0.9, heart: true, gravity: 10 });
          }
          if (bt >= 1.48 && !ac.closedPassSfx) {
            ac.closedPassSfx = true;
            Sfx.foley("punch", 0.10);
          }
          if (bt >= 2.12 && !ac.openedDrvSfx) {
            ac.openedDrvSfx = true;
            Sfx.foley("clink", 0.13);
          }
        }
        // Камера мягко держит машину и пару в центре
        p.x = ac.carX;
        p.y = ac.carY + 12;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          car.x = ac.carX;
          car.y = ac.carY;
          car.driving = true;
          car.vx = 0;
          car.vy = 0;
          car.brake = false;
          car.hornPulse = 0.75;
          p.x = car.x;
          p.y = car.y;
          tr.x = p.x;
          tr.y = p.y;
          Sfx.foley("punch", 0.11);
          Sfx.startEngine();
          setSpeech("Погнали кататься по городу!", 3.0, "dasha", "happy");
          updateTrailNextButton();
          updateQuestPill();
        }
        return;
      }
      if (ac.kind === "car_exit") {
        const car = ensureTrailCar();
        car.x = ac.carX;
        car.y = ac.carY;
        if (ac.t >= 0.55 && !ac.openedSfx) {
          ac.openedSfx = true;
          Sfx.foley("clink", 0.15);
          setSpeech("Осторожно, подай руку", 2.4, "misha", "love");
        }
        p.x = ac.endX;
        p.y = ac.endY;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          p.dir = "down";
          p.frame = 0;
          saveTrailState();
          Sfx.foley("punch", 0.09);
          updateTrailNextButton();
          updateQuestPill();
        }
        return;
      }
      if (ac.kind === "door_enter") {
        if (ac.t >= 0.42 && !ac.openedSfx) {
          ac.openedSfx = true;
          Sfx.foley("clink", 0.14);
          setSpeech(ac.lineText, 2.5, ac.lineWho, "love");
        }
        p.x = ac.doorX;
        p.y = ac.doorY;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          const targetSpot = ac.spot;
          state.actionCutscene = null;
          enterInteriorImmediate(targetSpot);
        }
        return;
      }
      if (ac.kind === "door_exit_out") {
        const k = Math.min(1, ac.t / Math.max(0.01, ac.dur));
        p.x = ac.doorX + (ac.endX - ac.doorX) * k;
        p.y = (ac.doorY - 8) + (ac.endY - (ac.doorY - 8)) * k;
        p.dir = "down";
        p.frame = k < 0.88 ? ((Math.floor(ac.t * 10) % 4) + 1) : 0;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          p.frame = 0;
        }
        return;
      }
    }

    // Никакого захвата управления на отдыхе: любое движение — и пара плавно встаёт с лавочки или с травки!
    if (state.storyCutscene && hasMoveInput && state.storyCutscene.t > 0.35) {
      finishStoryCutscene();
    }
    if (state.worldPose && hasMoveInput && state.worldPose.t > 0.25) {
      if (state.worldPose.kind === "snow_angels") {
        if (state.worldPose.imprint) {
          state.worldPose.imprint.progress = Math.max(0.55, state.worldPose.imprint.progress || 1);
        }
        saveStory();
      }
      state.worldPose = null;
      updateLawnButtonLabel();
    }
    if (state.worldPose) {
      state.worldPose.t += dt;
      if (state.worldPose.kind === "snow_angels") {
        const wp = state.worldPose;
        wp.progress = Math.min(1, (wp.progress || 0.22) + dt * 0.46);
        if (wp.imprint) wp.imprint.progress = wp.progress;
        wp.snowTimer = (wp.snowTimer || 0) + dt;
        if (wp.snowTimer >= 0.14) {
          wp.snowTimer = 0;
          // Мелкие пиксельные снежинки летят от взмахов рук и ног Миши и Даши!
          for (let s = 0; s < 3; s++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const whoOff = Math.random() < 0.5 ? -34 : 34;
            state.mapSparks.push({
              x: wp.x + whoOff + side * (12 + Math.random() * 16),
              y: wp.y + (Math.random() - 0.5) * 24,
              vx: side * (18 + Math.random() * 24),
              vy: -16 - Math.random() * 20,
              col: Math.random() < 0.55 ? "#ffffff" : "#cde4fc",
              size: Math.random() < 0.65 ? 2 : 4,
              life: 0.55 + Math.random() * 0.35,
              gravity: 38,
            });
          }
        }
      }
    }

    if (state.storyCutscene) {
      const cs = state.storyCutscene;
      cs.t += dt;
      cs.sparkTimer += dt;
      if (cs.kind === "july_bench" && cs.sparkTimer >= 0.2) {
        cs.sparkTimer = 0;
        state.mapSparks.push({
          x: cs.x + (Math.random() - 0.5) * 26,
          y: cs.y - 24,
          vx: (Math.random() - 0.5) * 32,
          vy: -26 - Math.random() * 24,
          col: Math.random() > 0.45 ? "#f5c242" : "#ff6b8b",
          life: 0.85,
          heart: Math.random() > 0.6,
          gravity: 40,
        });
      }
      if (cs.t >= cs.dur) {
        const doneKind = cs.kind;
        finishStoryCutscene();
        if (doneKind === "__legacy_july") {
          state.story.july = 3;
          state.story.bag = [];
          saveStory();
          playSfx("ach");
          setSpeech("Самый вкусный закат ", 4, "dasha", "love");
          updateQuestPill();
        }
      }
      return;
    }

    const oldX = p.x;
    const oldY = p.y;

    // 2D-вектор ввода: аналоговый джойстик ИЛИ клавиатура WASD/стрелки
    let vx = 0;
    let vy = 0;
    if (state.joyVec) {
      vx = state.joyVec.x;
      vy = state.joyVec.y;
    } else {
      const kx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
      const ky = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
      const klen = Math.hypot(kx, ky);
      if (klen > 0) {
        vx = kx / klen;
        vy = ky / klen;
      }
    }

    const vLen = Math.hypot(vx, vy);
    const driving = state.trailCar.driving;
    const tcar = state.trailCar;
    const minX = 110;
    const maxX = TW.W - 110;
    const minY = 120;
    const maxY = TW.H - 110;

    // Синхронизация HUD режима езды и кнопки «Дрифт» на тач-экранах
    $("app").classList.toggle("is-driving", Boolean(driving && !state.interior));
    const driftBtnEl = $("btn-car-drift");
    if (driftBtnEl) {
      driftBtnEl.classList.toggle("hidden", !driving || Boolean(state.interior));
      driftBtnEl.classList.toggle("is-drifting", Boolean(driving && (state.input.drift || tcar.drifting)));
    }

    if (driving) {
      tcar.hornPulse = Math.max(0, (tcar.hornPulse || 0) - dt * 2.2);
      if (typeof tcar.angle !== "number" || !Number.isFinite(tcar.angle)) {
        tcar.angle = ((tcar.dir8 || 0) * Math.PI) / 4;
      }
    }

    if (vLen > 0.05 || (driving && (Math.hypot(tcar.vx || 0, tcar.vy || 0) > 3 || state.input.drift) && tr.targetX == null)) {
      if (vLen > 0.05) {
        state.emote = null;
        tr.targetX = null;
        tr.targetY = null;
        tr.pendingSpot = null;
        tr.pendingSit = null;
      }

      if (driving) {
        // ФИЗИКА ЕЗДЫ И ДРИФТА ЧЕРЕЗ ФИКСИРОВАННЫЕ ПОДШАГИ dt <= 1/120 с (одинаково на 60 и 120 Гц!):
        // При резком повороте на скорости ИЛИ удержании Пробела / кнопки «Дрифт» зад заносит, скорость плавно гаснет, машина управляема!
        const handbrake = Boolean(state.input.drift);
        let remDt = Math.min(0.1, Math.max(0, dt));
        let simX = oldX;
        let simY = oldY;
        let simAng = tcar.angle;

        while (remDt > 1e-6) {
          const h = Math.min(1 / 120, remDt);
          remDt -= h;
          const beforeTurn = simAng;

          const prevSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
          const wantAng = vLen > 0.05 ? Math.atan2(vy, vx) : simAng;
          const angDiff = vLen > 0.05 ? wrapAngle(wantAng - simAng) : 0;

          const sharpTurn = vLen > 0.05 && prevSpd > 155 && Math.abs(angDiff) > 0.65;
          if (sharpTurn) {
            tcar.driftHold = Math.max(tcar.driftHold || 0, 0.30);
          } else {
            tcar.driftHold = Math.max(0, (tcar.driftHold || 0) - h);
          }

          const inDrift = (handbrake && prevSpd > 42)
            || sharpTurn
            || ((tcar.driftHold || 0) > 0 && prevSpd > 80 && Math.abs(angDiff) > 0.22);
          tcar.drifting = inDrift;
          const targetDriftAmt = inDrift ? (handbrake ? 1.0 : Math.min(1, 0.55 + Math.abs(angDiff) * 0.4)) : 0;
          tcar.driftAmount = (tcar.driftAmount || 0) + (targetDriftAmt - (tcar.driftAmount || 0)) * (1 - Math.exp(-12 * h));

          // Плавный поворот кузова к курсу руля (в дрифте нос охотно заходит в вираж, сохраняя полный контроль!)
          if (vLen > 0.05) {
            const turnRate = inDrift ? 6.0 : (prevSpd < 70 ? 6.4 : 4.4);
            const maxStepAng = turnRate * h;
            if (Math.abs(angDiff) <= maxStepAng) {
              simAng = wantAng;
            } else {
              simAng = wrapAngle(simAng + Math.sign(angDiff) * maxStepAng);
            }
          }

          const fx = Math.cos(simAng);
          const fy = Math.sin(simAng);
          const rx = -fy;
          const ry = fx;

          let vFwd = (tcar.vx || 0) * fx + (tcar.vy || 0) * fy;
          let vLat = (tcar.vx || 0) * rx + (tcar.vy || 0) * ry;

          if (handbrake) {
            // Ручник (Пробел / кнопка «Дрифт»): скорость плавно гаснет, но при нажатом газе сохраняется тяга для управляемой дуги!
            const driftTarget = vLen > 0.05 ? TRAIL_CAR_SPEED * 0.42 * vLen : 0;
            vFwd += (driftTarget - vFwd) * (1 - Math.exp(-2.15 * h));
          } else if (inDrift) {
            // Резкий вираж на скорости: скорость умеренно гасится трением шин в заносе
            const cornerTarget = TRAIL_CAR_SPEED * 0.74 * Math.max(0.3, vLen);
            vFwd += (cornerTarget - vFwd) * (1 - Math.exp(-3.1 * h));
          } else if (vLen > 0.05) {
            const targetSpd = TRAIL_CAR_SPEED * Math.min(1, vLen);
            vFwd += (targetSpd - vFwd) * (1 - Math.exp(-6.2 * h));
          } else {
            vFwd *= Math.exp(-5.4 * h);
          }

          // Боковое скольжение задней оси: в дрифте низкое боковое трение даёт красивый управляемый занос!
          const latGrip = inDrift ? 2.15 : 13.5;
          vLat *= Math.exp(-latGrip * h);

          // При входе в ручной дрифт с поворотом руля добавляем лёгкий импульс заноса кормы наружу виража
          if (inDrift && vLen > 0.05 && Math.abs(angDiff) > 0.08 && Math.abs(vLat) < Math.abs(vFwd) * 0.62) {
            vLat -= Math.sign(angDiff) * Math.abs(vFwd) * 2.2 * h;
          }

          tcar.vx = fx * vFwd + rx * vLat;
          tcar.vy = fy * vFwd + ry * vLat;
          if (Math.hypot(tcar.vx, tcar.vy) < 3.5 && vLen <= 0.05) {
            tcar.vx = 0;
            tcar.vy = 0;
          }
          tcar.slipAngle = Math.atan2(vLat, Math.max(12, Math.abs(vFwd)));
          tcar.brake = handbrake
            || (vLen <= 0.05 && prevSpd > 22)
            || (vLen > 0.05 && prevSpd > 90 && Math.abs(angDiff) > 2.1);

          const nextX = simX + tcar.vx * h;
          const nextY = simY + tcar.vy * h;
          const colRes = resolveCarSubstepped(nextX, nextY, simAng, simX, simY, beforeTurn);
          if (colRes.hit) {
            // Гасим компоненту скорости в сторону стены, позволяя мягко скользить вдоль препятствия
            const vn = tcar.vx * colRes.hitNx + tcar.vy * colRes.hitNy;
            if (vn < 0) {
              tcar.vx -= colRes.hitNx * vn * 1.05;
              tcar.vy -= colRes.hitNy * vn * 1.05;
            }
            tcar.vx *= 0.86;
            tcar.vy *= 0.86;
          }
          simX = colRes.x;
          simY = colRes.y;
          simAng = colRes.angle;
        }

        tcar.angle = simAng;
        p.x = simX;
        p.y = simY;
        tr.x = p.x;
        tr.y = p.y;
      } else {
        const candX = Math.max(minX, Math.min(maxX, oldX + vx * TRAIL_SPEED * dt));
        const candY = Math.max(minY, Math.min(maxY, oldY + vy * TRAIL_SPEED * dt));
        const res = resolveTrailObstacles(candX, candY, oldX, oldY, 13, 8);
        p.x = res.x;
        p.y = res.y;
        tr.x = p.x;
        tr.y = p.y;
      }
    } else if (tr.targetX != null && tr.targetY != null) {
      const dx = tr.targetX - oldX;
      const dy = tr.targetY - oldY;
      const dist = Math.hypot(dx, dy);
      const step = (driving ? TRAIL_CAR_SPEED * 0.72 : TRAIL_SPEED) * dt;
      if (dist <= Math.max(8, step)) {
        let res;
        if (driving) {
          const ang = Math.atan2(dy, dx);
          res = resolveCarSubstepped(tr.targetX, tr.targetY, ang, oldX, oldY, tcar.angle || 0);
          tcar.angle = res.angle;
        } else {
          res = resolveTrailObstacles(tr.targetX, tr.targetY, oldX, oldY, 13, 8);
        }
        p.x = res.x;
        p.y = res.y;
        tr.x = p.x;
        tr.y = p.y;
        tr.targetX = null;
        tr.targetY = null;
        const next = tr.route.shift();
        if (next) {
          tr.targetX = next.x;
          tr.targetY = next.y;
        } else {
          const arriveSpot = tr.pendingSpot;
          tr.pendingSpot = null;
          const sit = tr.pendingSit;
          tr.pendingSit = null;
          saveTrailState();
          if (sit && Math.hypot(p.x - sit.x, p.y - sit.y) < 52) {
            startCutscene(sit.kind, sit.x, sit.y, sit.dur);
          } else if (arriveSpot && Math.hypot(p.x - arriveSpot.doorX, p.y - arriveSpot.doorY) < 34) {
            openTrailSpot(arriveSpot);
          }
        }
      } else {
        const candX = Math.max(minX, Math.min(maxX, oldX + (dx / dist) * step));
        const candY = Math.max(minY, Math.min(maxY, oldY + (dy / dist) * step));
        let res;
        if (driving) {
          const ang = Math.atan2(dy, dx);
          res = resolveCarSubstepped(candX, candY, ang, oldX, oldY, tcar.angle ?? ang);
          tcar.angle = res.angle;
        } else {
          res = resolveTrailObstacles(candX, candY, oldX, oldY, 13, 8);
        }
        if (Math.hypot(res.x - oldX, res.y - oldY) < 0.4) {
          tr.targetX = null;
          tr.targetY = null;
          tr.pendingSpot = null;
          tr.pendingSit = null;
        } else {
          p.x = res.x;
          p.y = res.y;
          tr.x = p.x;
          tr.y = p.y;
        }
      }
    }

    // Снимаем GPS-метку при прибытии ТОЛЬКО для ручных меток мини-карты или сундуков (активную цель Дневника НЕ сбрасываем!)
    if (tr.waypoint && Math.hypot(p.x - tr.waypoint.x, p.y - tr.waypoint.y) < 78) {
      const wpId = tr.waypoint.id || "";
      if (wpId === "custom" || wpId.startsWith("chest-")) {
        tr.waypoint = null;
        if (state.story.diaryFound && wpId.startsWith("chest-")) {
          advanceChronologyHint(false);
        }
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateQuestPill();
      }
    }

    // Сюжетные авто-триггеры в открытом 2D-мире (строго по порядку текущей активной страницы Дневника!)
    const spPts = TW.storyPoints;
    if (spPts) {
      if (!state.story.diaryFound && spPts.diary && !driving && !state.dialogueSeq && Math.hypot(p.x - spPts.diary.x, p.y - spPts.diary.y) < 42) {
        collectDiary();
      }
      const activeId = getActiveQuestId();
      if (activeId === "q-flowers" && Array.isArray(spPts.flowers) && state.story.flowers.length < 3) {
        for (let fi = 0; fi < spPts.flowers.length; fi++) {
          const fl = spPts.flowers[fi];
          if (!state.story.flowers.includes(fl.id) && Math.hypot(p.x - fl.x, p.y - fl.y) < 38) {
            state.story.flowers.push(fl.id);
            saveStory();
            playSfx("click");
            advanceChronologyHint(true);
            if (state.story.flowers.length >= 3) {
              playDialogueSeq([
                { who: "misha", text: "Этот букетик — тебе, Даш", expr: "love" },
                { who: "dasha", text: "Миш, они такие нежные… спасибо!", expr: "love" },
              ], () => {
                advanceChronologyHint(true);
                renderTrailChaptersUI(true);
                updateTrailNextButton();
                updateQuestPill();
              });
            } else {
              setSpeech(`Цветы для тебя: ${state.story.flowers.length}/3`, 2.4, "misha", "happy");
            }
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateQuestPill();
          }
        }
      }
      if (activeId === "q-kb" && state.story.july === 0 && TW.seasonAt(p.x, p.y) === "summer") {
        state.story.july = 1;
        saveStory();
        setSpeech("Жарко… заглянем в 9-этажное К&Б за газявой?", 4, "dasha", "happy");
        updateQuestPill();
      }
      if (activeId === "q-autumn" && state.story.sep === true && Array.isArray(spPts.octLamps) && state.story.octLamps.length < 4) {
        for (let li = 0; li < spPts.octLamps.length; li++) {
          const lm = spPts.octLamps[li];
          if (!state.story.octLamps.includes(lm.idx) && Math.hypot(p.x - lm.x, p.y - lm.y) < 62) {
            state.story.octLamps.push(lm.idx);
            saveStory();
            playSfx("click");
            advanceChronologyHint(true);
            if (state.story.octLamps.length === 4) {
              playSfx("ach");
              for (let k = 0; k < 30; k++) {
                state.mapSparks.push({
                  x: p.x + (Math.random() - 0.5) * 180,
                  y: p.y - 90 - Math.random() * 60,
                  vx: (Math.random() - 0.5) * 45,
                  vy: 15 + Math.random() * 25,
                  col: ["#e86a2c", "#f2b838", "#d94a2b", "#f5cf5b"][k % 4],
                  life: 1.8 + Math.random() * 0.8,
                  gravity: 22,
                });
              }
              startCinematic({
                id: "story_oct_lamps",
                dur: 2.4,
                caption: "Все четыре осенних фонаря зажглись для тебя",
                choreo: "celebrate",
                keyframes: [
                  { t: 0.0, fx: p.x, fy: p.y, z: 1.06 },
                  { t: 0.55, fx: 1260, fy: TW.southRoadY ? TW.southRoadY(1260) : p.y, z: 1.22 },
                  { t: 1.0, fx: p.x, fy: p.y, z: 1.0 },
                ],
                onDone: () => setSpeech("Как красиво зажглись все осенние фонари…", 3.6, "dasha", "love"),
              });
            } else {
              setSpeech(`Зажгли осенний фонарь: ${state.story.octLamps.length}/4`, 2.4, "misha", "happy");
            }
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateQuestPill();
          }
        }
      }
      if (activeId === "q-kb" && state.story.july === 2 && !driving && spPts.julyBench && Math.hypot(p.x - spPts.julyBench.x, p.y - spPts.julyBench.y) < 52) {
        tr.targetX = null;
        tr.targetY = null;
        tr.route = [];
        tr.pendingSpot = null;
        tr.pendingSit = null;
        p.frame = 0;
        state.story.july = 3;
        state.story.bag = [];
        saveStory();
        advanceChronologyHint(true);
        for (let k = 0; k < 14; k++) {
          state.mapSparks.push({ x: spPts.julyBench.x + (Math.random() - 0.5) * 28, y: spPts.julyBench.y - 26, vx: (Math.random() - 0.5) * 45, vy: -35 - Math.random() * 25, col: k % 2 ? "#f5c242" : "#ff6b8b", life: 1.0, heart: k % 2 === 0, gravity: 40 });
        }
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateQuestPill();
        startCutscene("july_bench", spPts.julyBench.x, spPts.julyBench.y, 5.0);
        return;
      }
    }

    const dxw = p.x - oldX;
    const dyw = p.y - oldY;
    const movedDist = Math.hypot(dxw, dyw);
    if (driving) {
      const carSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
      tcar.dir8 = angleToDir8(tcar.angle || 0, tcar.dir8);
      tcar.facingLeft = (tcar.dir8 === 3 || tcar.dir8 === 4 || tcar.dir8 === 5);
      tcar.wheelPhase = (tcar.wheelPhase || 0) + movedDist * 0.14;
      Sfx.setEngineSpeed(Math.min(1, carSpd / Math.max(1, TRAIL_CAR_SPEED)));
      recordRearTireTracks(p.x, p.y, tcar.angle || 0, carSpd, tcar.driftAmount || 0, tcar.brake, false);
      spawnCarPuffs(p.x, p.y, tcar.angle || 0, carSpd, TW.seasonAt(p.x, p.y), dt, tcar);
    } else if (tcar.lastRearL) {
      tcar.lastRearL = null;
      tcar.lastRearR = null;
    }
    const isMoving = movedDist > 0.35 * dt * 60;
    if (isMoving || (!driving && vLen > 0.05)) {
      if (vLen > 0.05) {
        p.dir = vecToDir8(vx, vy);
      } else if (isMoving) {
        p.dir = vecToDir8(dxw, dyw);
      }
      p.facingLeft = isLeftDir(p.dir);
      if (isMoving) {
        p.walkTimer += dt;
        if (p.walkTimer >= 0.12) {
          p.walkTimer = 0;
          p.frame = (p.frame % 4) + 1;
          if (!driving && (p.frame === 1 || p.frame === 3)) {
            const surf = trailSurfaceAt(p.x, p.y);
            Sfx.step(surf);
            addTrailFootprints(p, surf, dxw, dyw);
          }
        }
        state.idleTime = 0;
        const nowTs = performance.now();
        if (nowTs - lastTrailSaveTs > 1000) {
          lastTrailSaveTs = nowTs;
          saveTrailState();
        }
      } else if (p.frame !== 0) {
        p.frame = 0;
      }
    } else {
      if (p.frame !== 0) {
        p.frame = 0;
        saveTrailState();
      }
      state.idleTime += dt;
    }

    // Нелинейное открытие альбомов: подошёл к ЛЮБОМУ сундуку месяца -> альбом открыт!
    let newlyOpened = -1;
    for (let i = 0; i < 12; i++) {
      if (tr.opened.has(i)) continue;
      const chSpot = TW.getChestSpot(i);
      if (chSpot && Math.hypot(p.x - chSpot.x, p.y - chSpot.y) < 76) {
        tr.opened.add(i);
        newlyOpened = i;
      }
    }
    if (newlyOpened >= 0) {
      saveTrailState();
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      updateQuestPill();
      playSfx("ach");
      const mName = (DATA.months[newlyOpened] && DATA.months[newlyOpened].name) || MONTHS_SHORT[newlyOpened];
      setSpeech(`Альбом «${mName}» открыт! Можно смотреть в любой момент`, 3.4, "dasha", "love");
    }

    // Плавный живой бег малышки Бони за парой (4 направления + анимация лапок, строго по сухому берегу!)
    if (state.story.bonya && !driving) {
      const bf = state.bonyaFollow;
      const inWater = (x0, y0, pad) => Boolean(TW.isWaterAt && TW.isWaterAt(x0, y0, pad || 6));
      if (bf.x == null || bf.y == null || Math.hypot(bf.x - p.x, bf.y - p.y) > 420) {
        bf.x = inWater(p.x - 36, p.y + 8, 8) ? p.x + 28 : p.x - 36;
        bf.y = p.y + 8;
      }
      let offX = isLeftDir(p.dir) ? 36 : (isRightDir(p.dir) ? -36 : -26);
      const offY = isUpDir(p.dir) ? 28 : (isDownDir(p.dir) ? -18 : 8);
      if (inWater(p.x + offX, p.y + offY, 10)) {
        if (!inWater(p.x - offX, p.y + offY, 10)) offX = -offX;
        else offX = 0;
      }
      const tx = p.x + offX;
      const ty = p.y + offY;
      const bdx = tx - bf.x;
      const bdy = ty - bf.y;
      const bdist = Math.hypot(bdx, bdy);
      if (bdist > 6) {
        const bSpd = Math.min(265, Math.max(90, bdist * 4.2));
        const step = Math.min(bdist, bSpd * dt);
        const nx = bf.x + (bdx / bdist) * step;
        const ny = bf.y + (bdy / bdist) * step;
        if (!inWater(nx, ny, 6)) {
          bf.x = nx;
          bf.y = ny;
        } else if (!inWater(p.x, ny, 6)) {
          bf.x += (p.x - bf.x) * Math.min(1, dt * 8);
          bf.y = ny;
        } else {
          bf.x += (p.x - bf.x) * Math.min(1, dt * 10);
          bf.y += (p.y - bf.y) * Math.min(1, dt * 10);
        }
        bf.moving = true;
        bf.phase += dt * (10 + Math.min(8, bSpd * 0.03));
        bf.dir = Math.abs(bdy) > Math.abs(bdx) * 1.15
          ? (bdy < 0 ? "up" : "down")
          : (bdx < 0 ? "left" : "right");
      } else {
        bf.moving = false;
      }
    }

    const newCh = TW.monthAt(p.x, p.y);
    if (newCh !== tr.chapter || tr.opened.size !== tr.lastRenderedOpenedSize) {
      tr.chapter = newCh;
      renderTrailChaptersUI(false);
      updateTrailNextButton();
      updateQuestPill();
    }
  }

  function drawTrailMap(ctx, vw, vh, t) {
    if (!window.TrailWorld) return;
    const TW = window.TrailWorld;
    const S = window.PixelSprites;
    const z = Math.max(1, state.camZoom.cur || 1);
    const viewW = z > 1.001 ? Math.max(320, Math.min(TW.W, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(180, Math.min(TW.H, vh / z)) : vh;
    const zx = ctx.canvas.width / Math.max(1, viewW);
    const zy = ctx.canvas.height / Math.max(1, viewH);
    state.lastViewW = viewW;
    state.lastViewH = viewH;
    const rawCamX = viewW < TW.W ? Math.max(0, Math.min(TW.W - viewW, state.camera.x)) : state.camera.x;
    const rawCamY = viewH < TW.H ? Math.max(0, Math.min(TW.H - viewH, state.camera.y)) : state.camera.y;
    const camX = Math.floor(rawCamX / 2) * 2;
    const camY = Math.floor(rawCamY / 2) * 2;
    const nxt = getNextTrailTarget();
    const nextChestIdx = nxt.kind === "chest" ? nxt.monthIdx : -1;
    const cs = state.storyCutscene;
    const isChestLocked = (idx) => !state.trail.opened.has(idx);
    const tcar = ensureTrailCar();

    const actors = [];
    // Двойные следы задних шин (5–8 сек), следы ботинок и оставшиеся на снегу отпечатки снежных ангелов!
    const hasSnowAngels = Array.isArray(state.story.snowAngels) && state.story.snowAngels.length > 0;
    if ((state.tireTracks && state.tireTracks.length) || (state.trailPrints && state.trailPrints.length) || hasSnowAngels) {
      actors.push({
        y: -1e9,
        draw: (c) => {
          if (hasSnowAngels && S && S.drawSnowAngelImprint) {
            const isSnowAt = (wx, wy) => {
              const sx = Math.floor(wx / 8) * 8 + 4;
              const sy = Math.floor(wy / 8) * 8 + 4;
              if (TW.seasonAt(sx, sy) !== "winter") return false;
              if (TW.isRoadAt) {
                const rx = Math.floor(wx / 4) * 4 + 2;
                const ry = Math.floor(wy / 4) * 4 + 2;
                if (TW.isRoadAt(rx, ry)) return false;
              }
              return true;
            };
            for (let i = 0; i < state.story.snowAngels.length; i++) {
              const sa = state.story.snowAngels[i];
              if (sa.x < camX - 140 || sa.x > camX + vw + 140 || sa.y < camY - 120 || sa.y > camY + vh + 120) continue;
              S.drawSnowAngelImprint(c, sa.x, sa.y, 2, sa.progress, sa, isSnowAt);
            }
          }
          drawAllTireTracks(c);
          if (state.trailPrints && state.trailPrints.length) {
            const now = performance.now() / 1000;
            for (let i = state.trailPrints.length - 1; i >= 0; i--) {
              const fp = state.trailPrints[i];
              const age = now - fp.born;
              if (age > fp.life) { state.trailPrints.splice(i, 1); continue; }
              const a = Math.min(1, (fp.life - age) / (fp.life * 0.4));
              drawBootPrint(c, fp.x, fp.y, fp.horiz, fp.flip, a, fp.kind);
            }
          }
        },
      });
    }

    const ac = state.actionCutscene;
    const isCarCutscene = Boolean(ac && (ac.kind === "car_board" || ac.kind === "car_exit"));
    if (!tcar.driving && !isCarCutscene && tcar.s != null) {
      const cp = trailCarPos();
      const parkedAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
      actors.push({
        x: cp.x,
        y: getCarSortY(cp.y, parkedAng),
        draw: (c) => {
          const isWin = TW.seasonAt(cp.x, cp.y) === "winter";
          S.drawCar8(c, Math.round(cp.x / 2) * 2, Math.round(cp.y / 2) * 2, 2.4, tcar.col, tcar.dir8 || 0, {
            snow: isWin, people: false, angle: tcar.angle, t,
          });
        },
      });
    }
    const isHdChars = Boolean(S && S.getCharRes && S.getCharRes() === "64");
    const hiResDrawList = [];
    let playerSortX = state.player.x;
    let playerSortY = state.player.y + 4;
    let openDoorInfo = null;
    if (ac && ac.kind === "door_enter" && ac.spot) {
      const dp = ac.t < 0.42 ? 0 : Math.min(1, (ac.t - 0.42) / 0.34);
      openDoorInfo = { id: ac.spot.id, progress: dp };
    } else if (ac && ac.kind === "door_exit_out" && ac.spotId) {
      const dp = Math.max(0, 1 - Math.max(0, ac.t - 0.18) / Math.max(0.1, ac.dur - 0.18));
      openDoorInfo = { id: ac.spotId, progress: dp };
    }

    if (isCarCutscene) {
      // РЕАЛИСТИЧНАЯ ЛЕВОРУЛЬНАЯ КАТ-СЦЕНА AUDI RS:
      // - sideDir === 0 (вправо, sgn=+1): ближняя дверь (cy+22) пассажирская (Даша), дальняя (cy-22) водительская (Миша).
      // - sideDir === 4 (влево, sgn=-1): дальняя дверь (cy-22) пассажирская (Даша), ближняя (cy+22) водительская (Миша).
      const cx = Math.round(tcar.x / 2) * 2;
      const cy = Math.round(tcar.y / 2) * 2;
      const season = TW.seasonAt(cx, cy);
      const sgn = ac.sideDir === 4 ? -1 : 1;
      const wf = (Math.floor(ac.t * 10) % 4) + 1;
      let doorState = "closed";
      let suspBounce = 0;
      let drawMishaBeforeCar = false;
      let drawDashaBeforeCar = false;
      let mDraw = null;
      let dDraw = null;

      if (ac.kind === "car_board") {
        if (ac.t < ac.pullDur) {
          doorState = "closed";
          drawDashaBeforeCar = ac.startPY <= cy + 2;
          drawMishaBeforeCar = ac.startPY <= cy + 2;
          const waitDir = ac.startPY <= cy ? "down" : "up";
          dDraw = (c) => S.drawCharacter(c, "dasha", ac.startPX - 32, ac.startPY - 46, 2, 0, season, false, waitDir, { t });
          mDraw = (c) => S.drawCharacter(c, "misha", ac.startPX, ac.startPY - 46, 2, 0, season, false, waitDir, { t });
        } else if (sgn > 0) {
          // Машина смотрит ВПРАВО: ближняя дверь = пассажирская (Даша), дальняя = водительская (Миша)
          const bt = ac.t - ac.pullDur;
          const passDoorX = cx + 8;
          const passDoorY = cy + 22;
          const hoodX = cx + 76;
          if (bt < 0.52) {
            const k = bt / 0.52;
            let dx, dy, mx, my, wDir;
            if (ac.startPY < cy - 6) {
              if (k < 0.56) {
                const sk = k / 0.56;
                dx = (ac.startPX - 16) + ((hoodX - 4) - (ac.startPX - 16)) * sk;
                dy = ac.startPY + ((cy - 2) - ac.startPY) * sk;
                mx = (ac.startPX + 16) + ((hoodX + 14) - (ac.startPX + 16)) * sk;
                my = ac.startPY + ((cy + 4) - ac.startPY) * sk;
                wDir = "right";
              } else {
                const sk = (k - 0.56) / 0.44;
                dx = (hoodX - 4) + ((passDoorX - 18) - (hoodX - 4)) * sk;
                dy = (cy - 2) + (passDoorY - (cy - 2)) * sk;
                mx = (hoodX + 14) + ((passDoorX + 18) - (hoodX + 14)) * sk;
                my = (cy + 4) + ((passDoorY - 2) - (cy + 4)) * sk;
                wDir = "left";
              }
            } else {
              dx = ac.startPX - 16 + (passDoorX - 18 - (ac.startPX - 16)) * k;
              dy = ac.startPY + (passDoorY - ac.startPY) * k;
              mx = ac.startPX + 16 + (passDoorX + 18 - (ac.startPX + 16)) * k;
              my = ac.startPY + (passDoorY - 2 - ac.startPY) * k;
              wDir = "up";
            }
            drawDashaBeforeCar = dy <= cy + 2;
            drawMishaBeforeCar = my <= cy + 2;
            dDraw = (c) => S.drawCharacter(c, "dasha", dx - 16, dy - 46, 2, wf, season, false, wDir, { t });
            mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, wDir, { t });
          } else if (bt < 1.05) {
            doorState = "pass_open";
            dDraw = (c) => S.drawCharacter(c, "dasha", passDoorX - 18 - 16, passDoorY - 46, 2, 0, season, false, "right", { t });
            mDraw = (c) => S.drawCharacter(c, "misha", passDoorX + 18 - 16, passDoorY - 2 - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 1.52) {
            const k = (bt - 1.05) / 0.47;
            doorState = k < 0.82 ? "pass_open" : "dasha_in";
            if (k >= 0.82) suspBounce = 1;
            if (k < 0.82) {
              const dy = passDoorY - k * 16;
              dDraw = (c) => S.drawCharacter(c, "dasha", passDoorX - 18 + 15 * k - 16, dy - 46, 2, wf, season, false, "up", { t });
            }
            mDraw = (c) => S.drawCharacter(c, "misha", passDoorX + 16 - 16, passDoorY - 4 - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 2.18) {
            const k = (bt - 1.52) / 0.66;
            doorState = bt >= 2.12 ? "driver_open_dasha_in" : "dasha_in";
            let mx, my, mDir;
            const hoodX = cx + 76;
            if (k < 0.42) {
              const sk = k / 0.42;
              mx = (passDoorX + 16) + (hoodX - (passDoorX + 16)) * sk;
              my = (passDoorY - 4) + ((cy + 2) - (passDoorY - 4)) * sk;
              mDir = "right";
            } else if (k < 0.72) {
              const sk = (k - 0.42) / 0.30;
              mx = hoodX;
              my = (cy + 2) + ((cy - 22) - (cy + 2)) * sk;
              mDir = "up";
              drawMishaBeforeCar = sk > 0.4;
            } else {
              const sk = (k - 0.72) / 0.28;
              mx = hoodX + ((cx + 8) - hoodX) * sk;
              my = cy - 22;
              mDir = "left";
              drawMishaBeforeCar = true;
            }
            mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
          } else {
            const k = (bt - 2.18) / 0.37;
            doorState = k < 0.75 ? "driver_open_dasha_in" : "both_in";
            suspBounce = k >= 0.75 ? 1 : 0;
            if (k < 0.75) {
              drawMishaBeforeCar = true;
              mDraw = (c) => S.drawCharacter(c, "misha", cx + 8 - 16, (cy - 20 + k * 8) - 46, 2, 0, season, false, "down", { t });
            }
          }
        } else {
          // Машина смотрит ВЛЕВО (леворульная!): дальняя дверь (cy-22) = пассажирская (Даша), ближняя (cy+22) = водительская (Миша)
          const bt = ac.t - ac.pullDur;
          const farDoorX = cx - 8;
          const farDoorY = cy - 22;
          const nearDoorX = cx - 8;
          const nearDoorY = cy + 22;
          const hoodX = cx - 76;
          if (bt < 0.52) {
            const k = bt / 0.52;
            let dx, dy, mx, my, wDir;
            if (ac.startPY > cy - 6) {
              if (k < 0.56) {
                const sk = k / 0.56;
                dx = (ac.startPX - 16) + ((hoodX - 6) - (ac.startPX - 16)) * sk;
                dy = ac.startPY + ((cy - 4) - ac.startPY) * sk;
                mx = (ac.startPX + 16) + ((hoodX + 12) - (ac.startPX + 16)) * sk;
                my = ac.startPY + ((cy + 2) - ac.startPY) * sk;
                wDir = "left";
              } else {
                const sk = (k - 0.56) / 0.44;
                dx = (hoodX - 6) + ((farDoorX - 14) - (hoodX - 6)) * sk;
                dy = (cy - 4) + (farDoorY - (cy - 4)) * sk;
                mx = (hoodX + 12) + ((farDoorX + 16) - (hoodX + 12)) * sk;
                my = (cy + 2) + (farDoorY - (cy + 2)) * sk;
                wDir = "right";
              }
            } else {
              dx = (ac.startPX - 16) + ((farDoorX - 14) - (ac.startPX - 16)) * k;
              dy = ac.startPY + (farDoorY - ac.startPY) * k;
              mx = (ac.startPX + 16) + ((farDoorX + 16) - (ac.startPX + 16)) * k;
              my = ac.startPY + (farDoorY - ac.startPY) * k;
              wDir = "down";
            }
            drawDashaBeforeCar = dy <= cy + 2;
            drawMishaBeforeCar = my <= cy + 2;
            dDraw = (c) => S.drawCharacter(c, "dasha", dx - 16, dy - 46, 2, wf, season, false, wDir, { t });
            mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, wDir, { t });
          } else if (bt < 1.05) {
            doorState = "far_open";
            drawDashaBeforeCar = true;
            drawMishaBeforeCar = true;
            dDraw = (c) => S.drawCharacter(c, "dasha", farDoorX - 14 - 16, farDoorY - 46, 2, 0, season, false, "right", { t });
            mDraw = (c) => S.drawCharacter(c, "misha", farDoorX + 16 - 16, farDoorY - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 1.52) {
            const k = (bt - 1.05) / 0.47;
            doorState = k < 0.82 ? "far_open" : "dasha_in";
            if (k >= 0.82) suspBounce = 1;
            if (k < 0.82) {
              drawDashaBeforeCar = true;
              const dy = farDoorY + k * 8;
              dDraw = (c) => S.drawCharacter(c, "dasha", farDoorX - 14 + 12 * k - 16, dy - 46, 2, wf, season, false, "down", { t });
            }
            drawMishaBeforeCar = true;
            mDraw = (c) => S.drawCharacter(c, "misha", farDoorX + 14 - 16, farDoorY - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 2.18) {
            const k = (bt - 1.52) / 0.66;
            doorState = bt >= 2.12 ? "near_open_dasha_in" : "dasha_in";
            let mx, my, mDir;
            if (k < 0.38) {
              const sk = k / 0.38;
              mx = (farDoorX + 14) + (hoodX - (farDoorX + 14)) * sk;
              my = farDoorY + ((cy - 16) - farDoorY) * sk;
              mDir = "left";
            } else if (k < 0.68) {
              const sk = (k - 0.38) / 0.30;
              mx = hoodX;
              my = (cy - 16) + ((cy + 16) - (cy - 16)) * sk;
              mDir = "down";
            } else {
              const sk = (k - 0.68) / 0.32;
              mx = hoodX + ((nearDoorX + 10) - hoodX) * sk;
              my = (cy + 16) + (nearDoorY - (cy + 16)) * sk;
              mDir = "right";
            }
            drawMishaBeforeCar = my <= cy + 2;
            mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
          } else {
            const k = (bt - 2.18) / 0.37;
            doorState = k < 0.75 ? "near_open_dasha_in" : "both_in";
            suspBounce = k >= 0.75 ? 1 : 0;
            if (k < 0.75) {
              mDraw = (c) => S.drawCharacter(c, "misha", nearDoorX + 8 * (1 - k) - 16, (nearDoorY - k * 14) - 46, 2, wf, season, false, "up", { t });
            }
          }
        }
      } else if (sgn > 0) {
        // Кат-сцена высадки ВПРАВО: Миша выходит из дальней водительской двери, обходит капот и подаёт руку Даше у ближней пассажирской двери!
        const k = ac.t / Math.max(0.01, ac.dur);
        const passDoorX = cx + 8;
        const passDoorY = cy + 24;
        const hoodX = cx + 76;
        if (k < 0.35) {
          doorState = k < 0.16 ? "driver_open_dasha_in" : "dasha_in";
          drawMishaBeforeCar = true;
          const sk = k / 0.35;
          const mx = (cx + 8) + (hoodX - (cx + 8)) * sk;
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, cy - 22 - 46, 2, wf, season, false, "right", { t });
        } else if (k < 0.65) {
          doorState = "dasha_in";
          const sk = (k - 0.35) / 0.30;
          const mx = hoodX + ((passDoorX + 18) - hoodX) * sk;
          const my = (cy - 10) + (passDoorY - (cy - 10)) * sk;
          drawMishaBeforeCar = my <= cy;
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, "left", { t });
        } else {
          doorState = k < 0.90 ? "pass_open" : "closed";
          const sk = Math.min(1, (k - 0.65) / 0.32);
          let dx, dy, mx, my, outDir;
          if (ac.endY < cy) {
            if (sk < 0.52) {
              const uk = sk / 0.52;
              dx = (passDoorX - 6) + ((hoodX - 4) - (passDoorX - 6)) * uk;
              dy = (cy + 20) + ((cy + 4) - (cy + 20)) * uk;
              mx = (passDoorX + 18) + ((hoodX + 14) - (passDoorX + 18)) * uk;
              my = passDoorY + ((cy - 2) - passDoorY) * uk;
              outDir = "right";
            } else {
              const uk = (sk - 0.52) / 0.48;
              dx = (hoodX - 4) + ((ac.endX - 16) - (hoodX - 4)) * uk;
              dy = (cy + 4) + (ac.endY - (cy + 4)) * uk;
              mx = (hoodX + 14) + ((ac.endX + 16) - (hoodX + 14)) * uk;
              my = (cy - 2) + (ac.endY - (cy - 2)) * uk;
              outDir = sk < 0.88 ? "up" : "down";
            }
          } else {
            dy = (cy + 8) + (ac.endY - (cy + 8)) * sk;
            dx = passDoorX - 8 + (ac.endX - 16 - (passDoorX - 8)) * sk;
            mx = passDoorX + 18 + (ac.endX + 16 - (passDoorX + 18)) * sk;
            my = passDoorY + (ac.endY - passDoorY) * sk;
            outDir = "down";
          }
          drawDashaBeforeCar = dy <= cy + 2;
          drawMishaBeforeCar = my <= cy + 2;
          dDraw = (c) => S.drawCharacter(c, "dasha", dx - 16, dy - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
        }
      } else {
        // Кат-сцена высадки ВЛЕВО (леворульная!): Миша первым выходит из ближней водительской двери (cy+22),
        // обходит капот к дальней пассажирской двери (cy-22), открывает её Даше, и они вдвоём выходят!
        const k = ac.t / Math.max(0.01, ac.dur);
        const nearDoorX = cx - 8;
        const nearDoorY = cy + 24;
        const farDoorX = cx - 8;
        const farDoorY = cy - 22;
        const hoodX = cx - 76;
        if (k < 0.35) {
          doorState = k < 0.16 ? "near_open_dasha_in" : "dasha_in";
          const sk = k / 0.35;
          const mx = nearDoorX + (hoodX - nearDoorX) * sk;
          const my = nearDoorY + ((cy + 10) - nearDoorY) * sk;
          drawMishaBeforeCar = false;
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, "left", { t });
        } else if (k < 0.65) {
          doorState = "dasha_in";
          const sk = (k - 0.35) / 0.30;
          let mx, my, mDir;
          if (sk < 0.45) {
            const uk = sk / 0.45;
            mx = hoodX;
            my = (cy + 10) + (farDoorY - (cy + 10)) * uk;
            mDir = "up";
          } else {
            const uk = (sk - 0.45) / 0.55;
            mx = hoodX + ((farDoorX + 18) - hoodX) * uk;
            my = farDoorY;
            mDir = "right";
          }
          drawMishaBeforeCar = my <= cy + 2;
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
        } else {
          doorState = k < 0.88 ? "far_open" : "closed";
          const sk = Math.min(1, (k - 0.65) / 0.32);
          let dx, dy, mx, my, outDir;
          if (ac.endY > cy) {
            if (sk < 0.52) {
              const uk = sk / 0.52;
              dx = (farDoorX - 8) + ((hoodX - 6) - (farDoorX - 8)) * uk;
              dy = farDoorY + ((cy + 4) - farDoorY) * uk;
              mx = (farDoorX + 18) + ((hoodX + 12) - (farDoorX + 18)) * uk;
              my = farDoorY + ((cy + 10) - farDoorY) * uk;
              outDir = "left";
            } else {
              const uk = (sk - 0.52) / 0.48;
              dx = (hoodX - 6) + ((ac.endX - 16) - (hoodX - 6)) * uk;
              dy = (cy + 4) + (ac.endY - (cy + 4)) * uk;
              mx = (hoodX + 12) + ((ac.endX + 16) - (hoodX + 12)) * uk;
              my = (cy + 10) + (ac.endY - (cy + 10)) * uk;
              outDir = "down";
            }
          } else {
            dx = (farDoorX - 8) + ((ac.endX - 16) - (farDoorX - 8)) * sk;
            dy = (farDoorY + 4) + (ac.endY - (farDoorY + 4)) * sk;
            mx = (farDoorX + 18) + ((ac.endX + 16) - (farDoorX + 18)) * sk;
            my = farDoorY + (ac.endY - farDoorY) * sk;
            outDir = sk < 0.85 ? "up" : "down";
          }
          drawDashaBeforeCar = dy <= cy + 2;
          drawMishaBeforeCar = my <= cy + 2;
          dDraw = (c) => S.drawCharacter(c, "dasha", dx - 16, dy - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
          mDraw = (c) => S.drawCharacter(c, "misha", mx - 16, my - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
        }
      }

      if (drawDashaBeforeCar && dDraw) {
        actors.push({ x: cx, y: cy - 7, draw: dDraw });
      }
      if (drawMishaBeforeCar && mDraw) {
        actors.push({ x: cx, y: cy - 6, draw: mDraw });
      }
      actors.push({
        x: cx,
        y: cy + 2,
        draw: (c) => S.drawCar8(c, cx, cy, 2.4, tcar.col, ac.sideDir, {
          snow: season === "winter",
          people: doorState === "both_in",
          doorState,
          suspBounce,
          moving: ac.kind === "car_board" && ac.t < ac.pullDur,
          wheelPhase: tcar.wheelPhase || 0,
          t,
        }),
      });
      if (!drawMishaBeforeCar && mDraw) {
        actors.push({ x: cx, y: cy + 26, draw: mDraw });
      }
      if (!drawDashaBeforeCar && dDraw) {
        actors.push({ x: cx, y: cy + 28, draw: dDraw });
      }
    } else if (ac && ac.kind === "door_enter") {
      // РЕАЛИСТИЧНЫЙ ВХОД В ЗДАНИЕ: подходят к крыльцу -> двери открываются -> Миша пропускает Дашу в тёплый свет -> заходит следом!
      const season = TW.seasonAt(ac.doorX, ac.doorY);
      const wf = (Math.floor(ac.t * 10) % 4) + 1;
      actors.push({
        x: ac.doorX,
        y: ac.doorY + 4,
        draw: (c) => {
          if (ac.t < 0.42) {
            const k = ac.t / 0.42;
            const dx = ac.startX - 14 + ((ac.doorX - 8) - (ac.startX - 14)) * k;
            const dy = ac.startY + (ac.doorY - ac.startY) * k;
            const mx = ac.startX + 14 + ((ac.doorX + 16) - (ac.startX + 14)) * k;
            const my = ac.startY + ((ac.doorY + 2) - ac.startY) * k;
            S.drawCharacter(c, "dasha", dx - 16, dy - 46, 2, wf, season, false, "up", { t });
            S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, "up", { t });
          } else if (ac.t < 0.88) {
            // Миша придерживает открытую дверь, Даша перед светящимся входом
            S.drawCharacter(c, "dasha", ac.doorX - 4 - 16, ac.doorY - 2 - 46, 2, 0, season, false, "up", { t });
            S.drawCharacter(c, "misha", ac.doorX + 18 - 16, ac.doorY + 2 - 46, 2, 0, season, false, "left", { t });
          } else {
            const k = (ac.t - 0.88) / Math.max(0.01, ac.dur - 0.88);
            if (k < 0.65) {
              const dk = k / 0.65;
              c.save();
              c.globalAlpha = Math.max(0.15, 1 - dk * 0.85);
              S.drawCharacter(c, "dasha", ac.doorX - 2 - 16, (ac.doorY - 2 - dk * 14) - 46, 2, wf, season, false, "up", { t });
              c.restore();
            }
            const mk = Math.max(0, (k - 0.22) / 0.78);
            c.save();
            c.globalAlpha = Math.max(0.2, 1 - mk * 0.85);
            const mx = (ac.doorX + 18) + (ac.doorX - (ac.doorX + 18)) * mk;
            const my = (ac.doorY + 2) - mk * 14;
            S.drawCharacter(c, "misha", mx - 16, my - 46, 2, wf, season, false, "up", { t });
            c.restore();
          }
        },
      });
    } else if (cs && cs.kind === "july_bench") {
      playerSortX = cs.x;
      playerSortY = cs.y + 6;
      const drawBenchScene = (c) => {
        const bx = Math.round(cs.x / 2) * 2;
        const by = Math.round(cs.y / 2) * 2;
        if (S.drawSitLieCharacter) {
          S.drawSitLieCharacter(c, "dasha", "sit", bx - 11, by - 4, 2, "summer", t, "right");
          S.drawSitLieCharacter(c, "misha", "sit", bx + 11, by - 4, 2, "summer", t, "left");
        } else {
          S.drawCharacter(c, "dasha", bx - 24, by - 38, 2, 0, "summer", false, "down");
          S.drawCharacter(c, "misha", bx, by - 38, 2, 0, "summer", false, "down");
        }
        if (cs.kind === "july_bench" && S.drawSodaCan) {
          S.drawSodaCan(c, bx - 22, by - 10, 2);
        }
        S.drawPixelHeart(c, bx - 6, by - 60 + Math.round(Math.sin(t * 5) * 2), 2, "#ff4d6d", "#ffe07d");
      };
      if (isHdChars) hiResDrawList.push(drawBenchScene);
      actors.push({
        x: cs.x,
        y: cs.y + 6,
        hiRes: isHdChars,
        draw: drawBenchScene,
      });
    } else if (state.worldPose && !state.interior) {
      // ЖИВОЙ ОТДЫХ НА КАРТЕ: сидим на любой лавочке, сидим или валяемся на лужайке, качаемся в перголе, танцуем в беседке!
      const wp = state.worldPose;
      const bx = Math.round(wp.x / 2) * 2;
      const by = Math.round(wp.y / 2) * 2;
      const season = TW.seasonAt(bx, by);
      const poseSortY = (wp.kind === "swing_sit" && wp.subKind === "playground") ? (by + 14) : (by + 6);
      playerSortX = bx;
      playerSortY = poseSortY;
      actors.push({
        x: bx,
        y: poseSortY,
        draw: (c) => {
          if (wp.kind === "snow_angels") {
            const saOff = S.getSnowAngelOffsets ? S.getSnowAngelOffsets(wp.imprint || wp) : { dOx: -17, dOy: 0, mOx: 17, mOy: 0 };
            if (S.drawSnowAngelCharacter) {
              S.drawSnowAngelCharacter(c, "dasha", bx + saOff.dOx * 2, by + saOff.dOy * 2, 2, t);
              S.drawSnowAngelCharacter(c, "misha", bx + saOff.mOx * 2, by + saOff.mOy * 2, 2, t);
            }
            S.drawPixelHeart(c, bx - 6, by - 46 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "lawn_sit" || wp.kind === "lawn_lie") {
            const isLie = wp.kind === "lawn_lie";
            if (S.drawPicnicBlanket) S.drawPicnicBlanket(c, bx, by + 2, 2, season, isLie);
            S.drawSitLieCharacter(c, "dasha", isLie ? "lie" : "sit", bx - (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "right");
            S.drawSitLieCharacter(c, "misha", isLie ? "lie" : "sit", bx + (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "left");
            if (!isLie && state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx, by - 8, 2, state.carryingTreat, t);
            }
            S.drawPixelHeart(c, bx - 6, by - (isLie ? 52 : 58) + Math.round(Math.sin(t * 4.2) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "bench_sit") {
            const sitOff = wp.stage === 1 ? 10 : 12;
            S.drawSitLieCharacter(c, "dasha", "sit", bx - sitOff, by - 4, 2, season, t, "right");
            S.drawSitLieCharacter(c, "misha", "sit", bx + sitOff, by - 4, 2, season, t, "left");
            if (state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx - 24, by - 14, 2, state.carryingTreat, t);
            }
            S.drawPixelHeart(c, bx - 6, by - 62 + Math.round(Math.sin(t * 4.8) * 2), 2, "#ff4d6d", "#ffe07d");
          } else if (wp.kind === "swing_sit") {
            const sw = Math.round(Math.sin(t * 2.8) * 2) * 2;
            const lift = -Math.round(Math.abs(Math.sin(t * 2.8)) * 1) * 2;
            S.drawSitLieCharacter(c, "dasha", "sit", bx - 9 + sw, by - 4 + lift, 2, season, t, "right");
            S.drawSitLieCharacter(c, "misha", "sit", bx + 9 + sw, by - 4 + lift, 2, season, t, "left");
            S.drawPixelHeart(c, bx - 6 + sw, by - 64 + lift, 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "gazebo_dance") {
            const sway = Math.round(Math.sin(t * 2.6) * 4);
            S.drawCharacter(c, "dasha", bx - 10 + sway - 16, by - 46, 2, 0, season, false, "right", { t });
            S.drawCharacter(c, "misha", bx + 10 + sway - 16, by - 46, 2, 0, season, false, "left", { t });
            S.drawPixelHeart(c, bx - 6 + sway, by - 62 + Math.round(Math.cos(t * 4) * 2), 2, "#ff4d6d", "#ffe07d");
          }
        },
      });
    } else if (tcar.driving) {
      const drvAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
      actors.push({
        x: state.player.x,
        y: getCarSortY(state.player.y, drvAng),
        draw: (c) => {
          const cx = Math.round(state.player.x / 2) * 2;
          const cy = Math.round(state.player.y / 2) * 2;
          const isWin = TW.seasonAt(state.player.x, state.player.y) === "winter";
          const carSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
          S.drawCar8(c, cx, cy, 2.4, tcar.col, tcar.dir8 || 0, {
            snow: isWin,
            people: true,
            angle: tcar.angle,
            moving: carSpd > 14,
            wheelPhase: tcar.wheelPhase || 0,
            brake: Boolean(tcar.brake),
            hornPulse: tcar.hornPulse || 0,
            t,
          });
        },
      });
    } else {
      const drawCoupleFn = (c) => drawCoupleOnMap(c, t, false);
      if (isHdChars) hiResDrawList.push(drawCoupleFn);
      actors.push({
        x: state.player.x,
        y: state.player.y + 1,
        hiRes: isHdChars,
        draw: drawCoupleFn,
      });
      if (state.story.bonya && S && S.drawPuppy) {
        const bf = state.bonyaFollow;
        const bx = Math.round((bf.x != null ? bf.x : state.player.x - 34) / 2) * 2;
        const by = Math.round((bf.y != null ? bf.y : state.player.y + 6) / 2) * 2;
        actors.push({
          x: bx,
          y: by,
          draw: (c) => S.drawPuppy(c, bx, by, 2.4, t, { dir: bf.dir || "left", moving: bf.moving, phase: bf.phase }),
        });
      }
    }

    if (state.mapSparks.length) {
      actors.push({
        x: state.player.x,
        y: TW.H + 100,
        draw: (c) => {
          state.mapSparks.forEach((sp) => {
            if (sp.heart && S) {
              S.drawPixelHeart(c, Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, 2, sp.col, "#ffd0d9");
            } else {
              const sz = sp.size || 4;
              c.fillStyle = sp.col;
              c.fillRect(Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, sz, sz);
            }
          });
        },
      });
    }

    const curActiveQuestId = getActiveQuestId();
    // Прямой рендер открытого мира в видимый #map-canvas (без промежуточного off-DOM буфера mapPixCanvas!)
    TW.draw(ctx, camX, camY, viewW, viewH, t, {
      actors,
      openedChests: state.trail.opened,
      nextChest: nextChestIdx,
      nearSpotId: state.nearSpot ? state.nearSpot.id : null,
      walkFromS: state.trail.targetS != null ? state.trail.s : null,
      walkToS: state.trail.targetS,
      story: state.story,
      activeQuestId: curActiveQuestId,
      isChestLocked: () => false,
      waypoint: state.trail.waypoint,
      openDoor: openDoorInfo,
      hideNpcs: Boolean(state.cinematic && state.cinematic.hideNpcs),
      scaleX: zx,
      scaleY: zy,
    });

    if ((cs && cs.kind === "july_bench") || state.debugCollisions) {
      ctx.save();
      ctx.setTransform(zx, 0, 0, zy, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (cs && cs.kind === "july_bench") {
        ctx.fillStyle = "rgba(255, 140, 60, 0.18)";
        ctx.fillRect(0, 0, viewW + 4, viewH + 4);
      }
      if (state.debugCollisions) {
        drawDebugCollisionsWorld(ctx, camX, camY, viewW, viewH);
      }
      ctx.restore();
    }

    CrispText.begin(camX, camY, viewW, viewH);
    drawSlapEmotePopText();
    if (state.debugCollisions) {
      const spdNow = Math.round(Math.hypot(tcar.vx || 0, tcar.vy || 0));
      const obsCnt = (TW.getObstacles && TW.getObstacles().length) || 0;
      CrispText.tag(
        camX + viewW * 0.5,
        camY + 54,
        `DEBUG КОЛЛИЗИИ: ${obsCnt} ОБЪЕКТОВ • X:${Math.round(state.player.x)} Y:${Math.round(state.player.y)}${tcar.driving ? ` • V:${spdNow}${tcar.drifting ? " ДРИФТ" : ""}` : ""}`,
        "#00f0ff",
        "#ffffff",
        "rgba(12, 18, 28, 0.88)"
      );
    }

    ctx.save();
    ctx.setTransform(zx, 0, 0, zy, 0, 0);
    ctx.imageSmoothingEnabled = false;
    TW.drawOverlay(ctx, camX, camY, viewW, viewH, t, {
      nearSpotId: state.nearSpot ? state.nearSpot.id : null,
      nextChest: nextChestIdx,
      story: state.story,
      activeQuestId: curActiveQuestId,
      isChestLocked: () => false,
      waypoint: (state.cinematic || !gameSettings.showHints) ? null : state.trail.waypoint,
      skipCrispText: Boolean(state.cinematic),
      weatherStep: gameSettings.weather === "low" ? 4 : (gameSettings.weather === "medium" ? 2 : 1),
    });
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Обновляем живую пиксельную мини-карту открытого города!
    const mini = $("minimap-canvas");
    if (mini && typeof TW.drawMinimap === "function") {
      const mctx = mini.getContext("2d");
      if (mctx) {
        TW.drawMinimap(mctx, mini.width, mini.height, {
          px: state.player.x,
          py: state.player.y,
          carPos: trailCarPos(),
          driving: tcar.driving,
          opened: state.trail.opened,
          waypoint: state.trail.waypoint,
          diaryPending: !state.story.diaryFound,
        });
      }
    }

    if (!cs && !tcar.driving && !isCarCutscene && gameSettings.showNames) {
      // Белые пиксельные имена «Миша» и «Даша» над парой через CrispText!
      const p = state.player;
      const wp = state.worldPose;
      if (wp && !state.interior) {
        const wx = Math.round(wp.x / 2) * 2;
        const wy = Math.round(wp.y / 2) * 2 - (wp.kind === "lawn_lie" || wp.kind === "snow_angels" ? 42 : 54);
        if (wp.kind === "snow_angels" && S && S.getSnowAngelOffsets) {
          const saOff = S.getSnowAngelOffsets(wp.imprint || wp);
          CrispText.label(wx + saOff.dOx * 2, wy + saOff.dOy * 2, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
          CrispText.label(wx + saOff.mOx * 2, wy + saOff.mOy * 2, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
        } else {
          const dxLbl = wp.kind === "snow_angels" ? 34 : 20;
          CrispText.label(wx - dxLbl, wy, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
          CrispText.label(wx + dxLbl, wy, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
        }
      } else if (state.emote && S && S.getEmoteCoupleLayout) {
        const dir = p.dir || "down";
        const bShift = getCoupleBankShift(p.x, p.y, dir);
        const wx = Math.round((p.x + bShift) / 2) * 2;
        const py = Math.round(p.y / 2) * 2;
        const lay = S.getEmoteCoupleLayout(wx, py, 2, state.emote);
        let dLx = lay.dCx;
        let mLx = lay.mCx;
        if (Math.abs(dLx - mLx) < 42) {
          const midX = (dLx + mLx) * 0.5;
          const dSign = dLx <= mLx ? -1 : 1;
          dLx = midX + dSign * 21;
          mLx = midX - dSign * 21;
        }
        CrispText.label(Math.round(dLx), Math.round(lay.dFootY) - 56, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
        CrispText.label(Math.round(mLx), Math.round(lay.mFootY) - 56, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
      } else {
        const dir = p.dir || "down";
        const bShift = getCoupleBankShift(p.x, p.y, dir);
        const wx = Math.round((p.x + bShift) / 2) * 2;
        const wy = Math.round(p.y / 2) * 2 - 56;
        if (!state.dialogueSeq && (dir === "left" || dir === "right")) {
          const lead = dir === "right" ? 1 : -1;
          CrispText.label(wx + lead * 22, wy - 4, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
          CrispText.label(wx - lead * 22, wy + 4, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
        } else if (!state.dialogueSeq && isDiagDir(dir)) {
          const leadX = isRightDir(dir) ? 1 : -1;
          const leadY = isDownDir(dir) ? 1 : -1;
          CrispText.label(wx + leadX * 20, wy + leadY * 4, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
          CrispText.label(wx - leadX * 20, wy - leadY * 4, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
        } else {
          CrispText.label(wx - 22, wy, DATA.meta.girlName || "Даша", { color: "#ffffff", size: 12 });
          CrispText.label(wx + 22, wy, DATA.meta.boyName || "Миша", { color: "#ffffff", size: 12 });
        }
      }
    }
  }

  function bindTrailHud() {
    const btnNext = $("btn-trail-next");
    const btnPrev = $("btn-trail-prev");
    const btnFin = $("btn-trail-finale");
    const btnHome = $("btn-trail-home");

    const tabQuests = $("tab-btn-quests");
    const tabAlbums = $("tab-btn-albums");
    const setTab = (tab) => {
      state.trail.panelTab = tab;
      if (tabQuests) {
        tabQuests.classList.toggle("is-active", tab === "quests");
        tabQuests.setAttribute("aria-selected", tab === "quests" ? "true" : "false");
      }
      if (tabAlbums) {
        tabAlbums.classList.toggle("is-active", tab === "albums");
        tabAlbums.setAttribute("aria-selected", tab === "albums" ? "true" : "false");
      }
      renderTrailChaptersUI(true);
    };
    if (tabQuests) tabQuests.addEventListener("click", () => { playSfx("click"); setTab("quests"); });
    if (tabAlbums) tabAlbums.addEventListener("click", () => { playSfx("click"); setTab("albums"); });

    // Клик по мини-карте ставит золотую GPS-метку в любой точке города!
    const mini = $("minimap-canvas");
    if (mini) {
      mini.addEventListener("click", (e) => {
        if (!window.TrailWorld || state.interior) return;
        const rect = mini.getBoundingClientRect();
        const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
        const wx = Math.round(fx * window.TrailWorld.W);
        const wy = Math.round(fy * window.TrailWorld.H);
        const dist = window.TrailWorld.districtAt ? window.TrailWorld.districtAt(wx, wy) : { name: "Точка на карте" };
        playSfx("click");
        pinWaypoint(wx, wy, dist.name, "custom");
        setSpeech(`Поставил метку: ${dist.name}!`, 2.6, "misha", "happy");
      });
    }

    const btnDiaryToggle = $("btn-diary-toggle");
    const btnDiaryClose = $("btn-diary-close");
    const diaryHead = $("trail-chapters-head");
    if (btnDiaryToggle) {
      btnDiaryToggle.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("click");
        setDiaryMobileOpen(true);
      });
    }
    if (btnDiaryClose) {
      btnDiaryClose.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("click");
        setDiaryMobileOpen(false);
      });
    }
    if (diaryHead) {
      diaryHead.addEventListener("click", (e) => {
        if (!isCollapsibleDiaryMode()) return;
        e.preventDefault();
        playSfx("click");
        setDiaryMobileOpen(false);
      });
    }

    const guideNote = $("diary-guide-note");
    if (guideNote) {
      guideNote.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        if (!state.story.diaryFound && window.TrailWorld.DIARY_POS) {
          const dp = window.TrailWorld.DIARY_POS;
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "story-diary");
          pinWaypoint(dp.x, dp.y, "Дневник 2026", "story-diary");
          walkOpenWorldTo(dp.x, dp.y, dSpot);
          return;
        }
        const qs = getOpenWorldQuests();
        const nextQ = qs.find((q) => !q.done);
        if (nextQ) {
          pinWaypoint(nextQ.x, nextQ.y, nextQ.label, nextQ.id);
          setSpeech(`${nextQ.note}`, 3.0, "misha", "love");
        } else {
          goToFinale();
        }
      });
    }

    if (btnNext) {
      btnNext.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        if (!state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id === "story-diary") && window.TrailWorld.DIARY_POS) {
          const dp = window.TrailWorld.DIARY_POS;
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "story-diary");
          pinWaypoint(dp.x, dp.y, "Дневник 2026", "story-diary");
          walkOpenWorldTo(dp.x, dp.y, dSpot);
          setSpeech("Идём за нашим «Дневником 2026»!", 2.6, "dasha", "love");
          return;
        }
        const qs = getOpenWorldQuests();
        const pin = state.trail.waypoint;
        const nextQ = pin ? qs.find((q) => q.id === pin.id) || pin : qs.find((q) => !q.done);
        if (nextQ) {
          pinWaypoint(nextQ.x, nextQ.y, nextQ.label, nextQ.id);
          const chest = /^chest-(\d+)$/.exec(nextQ.id);
          const spot = chest ? window.TrailWorld.getChestSpot(Number(chest[1])) : nextQ.spot;
          walkOpenWorldTo(nextQ.x, nextQ.y, spot);
          setSpeech(`${state.trailCar.driving ? "Едем" : "Идём"} к цели: ${nextQ.label}`, 2.8, "dasha", "happy");
        } else {
          goToFinale();
        }
      });
    }
    if (btnPrev) {
      btnPrev.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        toggleTrailCar();
      });
    }
    if (btnFin) {
      btnFin.addEventListener("click", () => {
        playSfx("click");
        goToFinale();
      });
    }
    if (btnHome) {
      btnHome.addEventListener("click", () => {
        playSfx("click");
        runSceneTransition(() => showScreen("title"));
      });
    }

    const syncCharModeButtons = () => {
      const S = window.PixelSprites;
      if (!S || !S.getCharRes) return;
      const is64 = S.getCharRes() === "64";
      const isJeans = S.getDashaAutumnPants && S.getDashaAutumnPants() === "jeans";
      const isSlim = S.getDashaSlim ? S.getDashaSlim() : true;
      ["btn-char-res", "btn-int-char-res"].forEach((id) => {
        const el = $(id);
        if (!el) return;
        el.textContent = is64 ? "64px" : "32px";
        el.classList.toggle("is-hd-active", is64);
      });
      ["btn-dasha-slim", "btn-int-dasha-slim"].forEach((id) => {
        const el = $(id);
        if (!el) return;
        el.textContent = isSlim ? "Стройн." : "Обычн.";
        el.classList.toggle("is-hd-active", isSlim);
      });
      const bp = $("btn-dasha-pants");
      if (bp) {
        bp.textContent = isJeans ? "Джинсы" : "Сапоги";
        bp.classList.toggle("is-hd-active", isJeans);
      }
      if ($("rotate-couple") && S.renderRotateCouple) {
        S.renderRotateCouple($("rotate-couple"), 0, "winter");
      }
    };

    ["btn-char-res", "btn-int-char-res"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", () => {
        const S = window.PixelSprites;
        if (!S || !S.setCharRes) return;
        playSfx("click");
        const next = S.getCharRes() === "64" ? "32" : "64";
        S.setCharRes(next);
        syncCharModeButtons();
      });
    });

    ["btn-dasha-slim", "btn-int-dasha-slim"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", () => {
        const S = window.PixelSprites;
        if (!S || !S.setDashaSlim) return;
        playSfx("click");
        S.setDashaSlim(!S.getDashaSlim());
        syncCharModeButtons();
      });
    });

    const btnPants = $("btn-dasha-pants");
    if (btnPants) {
      btnPants.addEventListener("click", () => {
        const S = window.PixelSprites;
        if (!S || !S.setDashaAutumnPants) return;
        playSfx("click");
        const next = S.getDashaAutumnPants() === "jeans" ? "boots" : "jeans";
        S.setDashaAutumnPants(next);
        syncCharModeButtons();
      });
    }

    syncCharModeButtons();
  }

  // ТОЛЬКО НАШИ РЕАЛЬНЫЕ МЕСТА НА КАРТЕ (Медведевская гимназия, Маршрутка №30, Остановка Даши, Астрон)!
  function getInteractiveSpots() {
    const gymMonth = DATA.months[7] || DATA.months[0];
    const gymMems = gymMonth.memories || [];
    const gymDoneCount = gymMems.filter((m) => state.viewedIds.has(m.id)).length;

    return [
      {
        kind: "building",
        monthIdx: 0,
        label: "НАША ШКОЛА ",
        place: "Медведевская гимназия (ул. Лермонтова, 13)",
        landmark: "school",
        x: 420,
        y: 365,
        doorX: 400,
        doorY: 424,
        actionText: "ВОЙТИ",
        total: 0,
        done: 0,
      },
      {
        kind: "bus_to_astron",
        label: "МАРШРУТКА №30 ",
        place: "Остановка «Медведево» → к тебе → в «Астрон»",
        x: WORLD.stopMedvedevoX,
        y: 540,
        doorX: WORLD.stopMedvedevoX,
        doorY: 534,
        actionText: "СЕСТЬ В №30",
      },
      {
        kind: "dasha_stop",
        label: "ОСТАНОВКА ДАШИ ",
        place: "Здесь Даша садится ко мне в маршрутку №30",
        x: WORLD.stopDashaX,
        y: 540,
        doorX: WORLD.stopDashaX,
        doorY: 534,
        actionText: "ПОСМОТРЕТЬ",
      },
      {
        kind: "building",
        monthIdx: 11,
        label: "ДОМ ДАШИ ",
        place: "ул. Мира, 18 • проводить до подъезда",
        landmark: "dasha_house",
        x: 1140,
        y: 365,
        doorX: 1140,
        doorY: 428,
        actionText: "ВО ДВОР",
        total: 0,
        done: 0,
      },
      {
        kind: "building",
        monthIdx: 7,
        label: "НАШ ЗАЛ ",
        place: "Фитнес-клуб «Астрон» (ул. Йывана Кырли, 42А)",
        landmark: "gym",
        x: 1840,
        y: 380,
        doorX: 1840,
        doorY: 432,
        actionText: "ВОЙТИ",
        total: gymMems.length,
        done: gymDoneCount,
      },
      {
        kind: "bus_to_medvedevo",
        label: "МАРШРУТКА №30 ",
        place: "Остановка «Астрон» → обратно в Медведево",
        x: WORLD.stopAstronX,
        y: 540,
        doorX: WORLD.stopAstronX,
        doorY: 534,
        actionText: "В МЕДВЕДЕВО",
      },
    ];
  }

  // Прямой рендер в видимый #map-canvas (без промежуточного off-DOM буфера mapPixCanvas!)
  function startMapLoop() {
    if (state.mapAnimId) return;
    const canvas = $("map-canvas");
    const ctx = canvas.getContext("2d");
    const mini = $("minimap-canvas");
    const mctx = mini.getContext("2d");
    let lastTs = performance.now();
    let elapsed = 0;

    let lastCW = 0;
    let lastCH = 0;
    let lastPS = 0;
    let lastWorldW = 0;
    let lastWorldH = 0;
    let lastIsInt = false;

    function getCurrentWorldW() {
      if (state.interior && state.interior.room) return state.interior.room.w;
      return window.TrailWorld ? window.TrailWorld.W : WORLD.w;
    }

    function getCurrentWorldH() {
      if (state.interior && state.interior.room) return state.interior.room.h;
      return window.TrailWorld ? window.TrailWorld.H : WORLD.h;
    }

    // Честный целый масштаб для интерьеров (Вариант 2А):
    // 1920x1080 -> 2x (960x540), 2560x1300 -> 2x (1280x650), iPhone 844x390 -> 1x (844x390) => 0 чёрных полос!
    function pickInteriorScale(cw, ch, rw, rh) {
      const minK = (cw >= 1100 && ch >= 640) ? 2 : 1;
      const k = Math.max(minK, Math.ceil(cw / Math.max(1, rw)), Math.ceil(ch / Math.max(1, rh)));
      return Math.max(1, Math.min(4, k));
    }

    function resize() {
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const isInt = Boolean(state.interior && state.interior.room);
      const ww = getCurrentWorldW();
      const wh = getCurrentWorldH();
      if (isInt) {
        const kInt = pickInteriorScale(cw, ch, ww, wh);
        lastCW = cw;
        lastCH = ch;
        lastPS = kInt;
        lastWorldW = ww;
        lastWorldH = wh;
        lastIsInt = true;
        const vw = Math.min(ww, Math.max(320, Math.round(cw / kInt / 2) * 2));
        const vh = Math.min(wh, Math.max(180, Math.round(ch / kInt / 2) * 2));
        canvas.width = vw;
        canvas.height = vh;
        state.mapBaseVW = vw;
        state.mapBaseVH = vh;
      } else {
        const maxArtH = Math.floor(wh / 2);
        const { k, effDpr } = pickArtPixelScale(ch, maxArtH);
        lastCW = cw;
        lastCH = ch;
        lastPS = k;
        lastWorldW = ww;
        lastWorldH = wh;
        lastIsInt = false;
        const artW = Math.max(180, Math.round((cw * effDpr) / k));
        const artH = Math.min(maxArtH, Math.max(120, Math.round((ch * effDpr) / k)));
        canvas.width = artW;
        canvas.height = artH;
        state.mapBaseVW = artW * 2;
        state.mapBaseVH = artH * 2;
      }
      CrispText.resizeText(cw, ch);
    }
    resize();
    if (!state.interior) syncPlayerToTrail();
    window._mapResize = resize;
    window.addEventListener("resize", resize);

    function step(ts) {
      if (state.screen !== "map") {
        state.mapAnimId = null;
        return;
      }
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const isInt = Boolean(state.interior && state.interior.room);
      const ww = getCurrentWorldW();
      const wh = getCurrentWorldH();
      const ps = isInt
        ? pickInteriorScale(cw, ch, ww, wh)
        : pickPixelScale(ch, wh);
      if (cw !== lastCW || ch !== lastCH || ps !== lastPS || ww !== lastWorldW || wh !== lastWorldH || isInt !== lastIsInt) {
        resize();
      }
      // В первом RAF метка начала кадра может предшествовать запуску цикла.
      const dt = Math.max(0, Math.min((ts - lastTs) / 1000, 0.05));
      lastTs = ts;
      elapsed += dt;

      const vw = state.mapBaseVW || (isInt ? canvas.width : canvas.width * 2);
      const vh = state.mapBaseVH || (isInt ? canvas.height : canvas.height * 2);

      updateDialogue(dt);
      state.camShake = Math.max(0, state.camShake - dt * 28);
      state.damageVignette = Math.max(0, state.damageVignette - dt * 2.4);

      if (state.hitstop > 0) {
        state.hitstop -= dt;
      } else if (state.cinematic) {
        updateCinematic(dt);
        if (state.interior && window.PixelInteriors && window.PixelInteriors.updateRoomNpcs) {
          window.PixelInteriors.updateRoomNpcs(state.interior.landmark, dt);
        } else if (!state.interior && window.TrailWorld && window.TrailWorld.updateNpcs) {
          window.TrailWorld.updateNpcs(dt, state.player, state.trailCar);
        }
      } else if (state.interior) {
        if (window.PixelInteriors && window.PixelInteriors.updateRoomNpcs) {
          window.PixelInteriors.updateRoomNpcs(state.interior.landmark, dt);
        }
        if (state.car) {
          updateYardCar(dt);
        } else if (state.swing) {
          updateSwing(dt);
        } else if (state.gymLive) {
          updateGymLive(dt);
        } else {
          updatePlayer(dt);
          updateEmote(dt);
        }
        if (state.interior.landmark === "school") {
          updateSchoolScenario(dt);
        } else if (state.interior.landmark === "dasha_house") {
          updateYardScenario(dt);
        } else if (state.interior.landmark === "podiezd") {
          updatePodiezdScenario(dt);
        }
      } else {
        updateTrailWalker(dt);
        if (window.TrailWorld && window.TrailWorld.updateNpcs) {
          window.TrailWorld.updateNpcs(dt, state.player, state.trailCar);
        }
      }
      updateMapNatureAmbience();
      updateCamera(vw, vh, dt);
      updateProximitySpot();
      if (state.interior) {
        drawInteriorScene(ctx, vw, vh, elapsed);
      } else {
        drawTrailMap(ctx, vw, vh, elapsed);
      }

      state.mapAnimId = requestAnimationFrame(step);
    }

    state.mapAnimId = requestAnimationFrame(step);
  }

  function stopMapLoop() {
    if (state.mapAnimId) {
      cancelAnimationFrame(state.mapAnimId);
      state.mapAnimId = null;
    }
    if (window._mapResize) {
      window.removeEventListener("resize", window._mapResize);
      window._mapResize = null;
    }
    CrispText.clear();
  }

  function updatePlayer(dt) {
    if (state.dialogueSeq || state.porchScene || state.overlayActive) {
      state.player.vx = 0;
      state.player.vy = 0;
      state.player.frame = 0;
      for (let i = state.mapSparks.length - 1; i >= 0; i--) {
        const sp = state.mapSparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += (sp.gravity != null ? sp.gravity : 120) * dt;
        sp.life -= dt;
        if (sp.life <= 0) state.mapSparks.splice(i, 1);
      }
      return;
    }
    if (state.bus.active) {
      if (state.speechBubble) {
        state.speechBubble.timer -= dt;
        if (state.speechBubble.timer <= 0) state.speechBubble = null;
      }
      return;
    }
    const p = state.player;
    let dx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let dy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    if (state.joyVec) {
      dx += state.joyVec.x;
      dy += state.joyVec.y;
    }

    // Если игрок управляет вручную или пошёл по клику/тапу - выходим из позы отдыха
    if (dx !== 0 || dy !== 0) {
      state.emote = null;
      if (state.worldPose) exitWorldPose(true);
      p.target = null;
      p.path = [];
      p.pendingSpot = null;
    } else if (p.path && p.path.length > 0) {
      if (state.worldPose) exitWorldPose(true);
      const wp = p.path[0];
      const tx = wp.x - p.x;
      const ty = wp.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        p.path.shift();
        if (p.path.length === 0) {
          p.target = null;
          if (p.pendingSpot) {
            const spotToOpen = p.pendingSpot;
            p.pendingSpot = null;
            setTimeout(() => {
              if (state.nearSpot) triggerMapAction();
              else if (spotToOpen.kind === "building" && window.PixelInteriors && window.PixelInteriors.has(spotToOpen.landmark)) {
                enterInterior(spotToOpen);
              }
            }, 60);
          }
        }
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    } else if (p.target) {
      const tx = p.target.x - p.x;
      const ty = p.target.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        p.target = null;
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }

    const len = Math.hypot(dx, dy);
    const speed = 235;
    if (len > 0.01) {
      const nx = (dx / len) * speed * dt;
      const ny = (dy / len) * speed * dt;
      let moved = false;

      if (canWalkTo(p.x + nx, p.y)) {
        p.x += nx;
        moved = true;
      } else if (Math.abs(nx) > 0.2 && Math.abs(ny) < 0.2) {
        // Плавное проскальзывание в дверные проёмы при ручном управлении!
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + nx, p.y + slide)) {
            p.y += Math.sign(slide) * speed * 0.65 * dt;
            moved = true;
            break;
          }
        }
      }

      if (canWalkTo(p.x, p.y + ny)) {
        p.y += ny;
        moved = true;
      } else if (Math.abs(ny) > 0.2 && Math.abs(nx) < 0.2) {
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + slide, p.y + ny)) {
            p.x += Math.sign(slide) * speed * 0.65 * dt;
            moved = true;
            break;
          }
        }
      }

      if (!moved && (p.target || (p.path && p.path.length))) {
        p.target = null;
        p.path = [];
        p.pendingSpot = null;
      }

      if (Math.hypot(dx, dy) > 0.1) {
        p.dir = vecToDir8(dx, dy);
        p.facingLeft = isLeftDir(p.dir);
      }
      p.walkTimer += dt;
      if (p.walkTimer >= 0.12) {
        p.walkTimer = 0;
        p.frame = (p.frame % 4) + 1;
        if (p.frame === 1 || p.frame === 3) {
          const inYard = Boolean(state.interior && state.interior.landmark === "dasha_house");
          const fpHoriz = Math.abs(dx) >= Math.abs(dy);
          const fpFlip = dx < 0 || (!fpHoriz && dy < 0);
          const fpSide = p.frame === 1 ? -3 : 3;
          const fpLife = inYard ? 12 : 2.2;
          const fpOffs = fpHoriz ? [[-7, -3], [7, 3]] : [[-14, 0], [14, 0]];
          fpOffs.forEach(([ox, oy], i) => {
            const sd = i === 0 ? fpSide : -fpSide;
            state.footprints.push({
              x: Math.round((p.x + ox + (fpHoriz ? 0 : sd)) / 2) * 2,
              y: Math.round((p.y + 4 + oy + (fpHoriz ? sd : 0)) / 2) * 2,
              life: fpLife,
              max: fpLife,
              horiz: fpHoriz,
              flip: fpFlip,
            });
          });
          Sfx.step(interiorSurface());
          if (state.footprints.length > (inYard ? 140 : 26)) state.footprints.splice(0, state.footprints.length - (inYard ? 140 : 26));
        }
      }
      state.idleTime = 0;
    } else {
      p.frame = 0;
      if (!state.schoolQuest) {
        state.idleTime += dt;
        if (state.idleTime > 2.6 && Math.random() < dt * 1.4) {
          state.mapSparks.push({
            x: p.x + (Math.random() - 0.5) * 18,
            y: p.y - 38,
            vx: (Math.random() - 0.5) * 14,
            vy: -26 - Math.random() * 14,
            col: Math.random() > 0.4 ? "#ff4d6d" : "#ffd0d9",
            life: 1.0,
            heart: true,
          });
        }
      }
    }

    for (let i = state.footprints.length - 1; i >= 0; i--) {
      state.footprints[i].life -= dt;
      if (state.footprints[i].life <= 0) state.footprints.splice(i, 1);
    }
    if (state.speechBubble) {
      state.speechBubble.timer -= dt;
      if (state.speechBubble.timer <= 0) state.speechBubble = null;
    }
    if (state.celebrateTimer > 0) state.celebrateTimer = Math.max(0, state.celebrateTimer - dt);
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function updateCamera(vw, vh, dt) {
    const rawDesired = getDesiredCameraZoom();
    const desired = gameSettings.camZoom ? rawDesired : { target: 1, fx: null, fy: null, speed: 6 };
    state.camZoom.target = desired.target;
    state.camZoom.focusX = desired.fx;
    state.camZoom.focusY = desired.fy;
    const zk = Math.min(1, dt * (desired.speed || 5.2));
    state.camZoom.cur += (desired.target - state.camZoom.cur) * zk;
    if (desired.target === 1 && Math.abs(state.camZoom.cur - 1) < 0.002) {
      state.camZoom.cur = 1;
    }
    const z = Math.max(1, state.camZoom.cur);

    const worldW = state.interior
      ? state.interior.room.w
      : (window.TrailWorld ? window.TrailWorld.W : WORLD.w);
    const worldH = state.interior
      ? state.interior.room.h
      : (window.TrailWorld ? window.TrailWorld.H : WORLD.h);
    const viewW = z > 1.001 ? Math.max(240, Math.min(worldW, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(150, Math.min(worldH, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;

    const fx = typeof desired.fx === "number" ? desired.fx : state.player.x;
    const fy = typeof desired.fy === "number" ? desired.fy : state.player.y;
    let targetX;
    let targetY;
    if (state.interior) {
      targetX = viewW >= worldW
        ? -(viewW - worldW) / 2
        : Math.max(0, Math.min(worldW - viewW, fx - viewW / 2));
      targetY = viewH >= worldH
        ? -(viewH - worldH) / 2
        : Math.max(0, Math.min(worldH - viewH, fy - viewH / 2));
    } else if (window.TrailWorld) {
      const inStage1 = !desired.fx && state.player.x >= 9650 && state.player.x <= 10950;
      const focusY = inStage1 ? (fy + 18) : fy;
      targetX = viewW >= worldW
        ? -(viewW - worldW) / 2
        : Math.max(0, Math.min(worldW - viewW, fx - viewW / 2));
      targetY = viewH >= worldH
        ? -(viewH - worldH) / 2
        : Math.max(0, Math.min(worldH - viewH, focusY - viewH / 2));
    } else {
      targetX = Math.max(0, Math.min(WORLD.w - viewW, fx - viewW / 2));
      targetY = Math.max(0, Math.min(WORLD.h - viewH, fy - viewH / 2));
    }
    const k = Math.min(1, dt * (state.cinematic ? 6.5 : 8.5));
    state.camera.x += (targetX - state.camera.x) * k;
    state.camera.y += (targetY - state.camera.y) * k;
    if (viewW < worldW) state.camera.x = Math.max(0, Math.min(worldW - viewW, state.camera.x));
    else state.camera.x = -(viewW - worldW) / 2;
    if (viewH < worldH) state.camera.y = Math.max(0, Math.min(worldH - viewH, state.camera.y));
    else state.camera.y = -(viewH - worldH) / 2;
  }

  function updateProximitySpot() {
    const prompt = $("map-prompt");
    const actionBtn = $("btn-map-action");
    const actionLabel = $("action-label");

    if (state.dialogueSeq) {
      state.nearSpot = null;
      if (prompt) prompt.classList.add("hidden");
      return;
    }

    if (state.interior) {
      if (state.cinematic || state.schoolQuest || state.yardQuest) {
        prompt.classList.add("hidden");
        $("gamepad-hint").classList.add("hidden");
        return;
      }
      const items = state.interior.room.interactables || [];
      let best = null;
      let bestDist = Infinity;
      for (const it of items) {
        const d = Math.hypot(state.player.x - it.x, state.player.y - it.y);
        if (d < (it.radius || 60) && d < bestDist) {
          bestDist = d;
          best = it;
        }
      }
      const yardNpcsHidden = state.interior.landmark === "dasha_house" && !state.gymDone.has("yard_gopniks") && getActiveQuestId() !== "q-autumn";
      if (!best && !state.gymLive && !state.worldPose && !yardNpcsHidden && window.PixelInteriors && window.PixelInteriors.findNearRoomNpc) {
        const npc = window.PixelInteriors.findNearRoomNpc(state.interior.landmark, state.player.x, state.player.y, false);
        if (npc) {
          best = {
            id: `npc_${npc.id}`,
            kind: "npc_chat",
            npc,
            x: npc.cx,
            y: npc.cy,
            badge: "РЯДОМ",
            title: "Поздороваться и поболтать",
            actionText: "ПРИВЕТ",
          };
        }
      }
      if (state.worldPose) {
        best = {
          id: "world_pose_stand",
          kind: "world_pose_stand",
          x: state.player.x,
          y: state.player.y,
          badge: "ОТДЫХ",
          title: "Встать и пойти дальше",
          actionText: "ВСТАТЬ",
        };
      }
      if (state.interior.landmark === "dasha_house") {
        const yc = yardCar();
        const carSpot = {
          id: "yard_car",
          kind: "yard_car",
          x: yc.x,
          y: yc.y + 28,
          badge: state.car ? "ЕДЕМ ПО ДВОРУ!" : "ДВОРОВАЯ МАШИНА",
          title: state.car ? "Припарковаться и выйти (H — сигнал)" : "Прокатиться вдвоём по зимнему двору",
          actionText: state.car ? "ВЫЙТИ" : "ПОЕХАЛИ",
        };
        if (state.car) {
          best = carSpot;
        } else if (state.swing) {
          best = {
            id: "yard_swing",
            kind: "swing",
            x: 182,
            y: 346,
            badge: "КАЧЕЛИ ВО ДВОРЕ",
            title: "Жми E — раскачать · Движение — слезть",
            actionText: "Ещё выше!",
          };
        } else {
          const dCar = Math.hypot(state.player.x - carSpot.x, state.player.y - carSpot.y);
          if (dCar < 62 && dCar < bestDist) {
            best = carSpot;
            bestDist = dCar;
          }
        }
      }
      if (state.gymLive) {
        const g = state.gymLive;
        const isTouch = touchControls();
        const info = (window.GymCanvasGames && window.GymCanvasGames.getPromptInfo(g, isTouch)) || {
          badge: `${g.title} · ${g.reps}/${g.goal}`,
          title: isTouch ? "Жми кнопку справа! Чтобы закончить, просто отойди" : "Жми Пробел или кнопку. Чтобы закончить, просто отойди",
          actionText: `ЖАТЬ ${g.reps}/${g.goal}`,
        };
        best = {
          id: "gym_live",
          kind: "gym_live",
          x: g.x,
          y: g.y,
          badge: info.badge,
          title: info.title,
          actionText: info.actionText,
        };
      }
      state.nearSpot = best;
      if (best) {
        // Во время живого упражнения, позы отдыха, кат-сцены, диалога или приветствия у входа скрываем #map-prompt,
        // чтобы карточка НИКОГДА не перекрывала реплики или виджет упражнения!
        const suppressPrompt = Boolean(
          state.gymLive
          || state.worldPose
          || state.dialogueSeq
          || state.cinematic
          || state.porchScene
          || (state.dialogue && state.dialogue.active && (best.kind === "exit" || best.kind === "npc_chat"))
        );
        if (suppressPrompt) {
          prompt.classList.add("hidden");
        } else {
          prompt.classList.remove("hidden");
          $("prompt-month").textContent = best.badge || "МЕСТО";
          $("prompt-place").textContent = best.title || "";
          const cta = prompt.querySelector(".prompt-cta");
          if (cta) cta.textContent = actionHint(best.actionText || "Открыть");
        }
        actionBtn.classList.add("is-ready");
        actionLabel.textContent = best.actionText || "ДЕЙСТВИЕ";
        $("gamepad-hint").classList.add("hidden");
      } else {
        prompt.classList.add("hidden");
        actionBtn.classList.remove("is-ready");
        actionLabel.textContent = "ОСМОТРИСЬ";
        $("gamepad-hint").classList.remove("hidden");
      }
      return;
    }

    if (state.bus.active) {
      state.nearSpot = null;
      prompt.classList.add("hidden");
      actionBtn.classList.remove("is-ready");
      actionLabel.textContent = "ЕДЕМ №30";
      return;
    }

    if (window.TrailWorld) {
      const season = window.TrailWorld.seasonAt(state.player.x, state.player.y);
      $("btn-dasha-pants").classList.toggle("hidden", state.trailCar.driving || (season !== "spring" && season !== "autumn"));
      if (state.trail.bannerActive || state.overlayActive || state.storyCutscene || state.actionCutscene || state.dialogueSeq || state.cinematic) {
        state.nearSpot = null;
        prompt.classList.add("hidden");
        if (actionBtn) actionBtn.classList.remove("is-ready");
        return;
      }
      updateLawnButtonLabel();
      const spots = window.TrailWorld.spots;
      const st = state.story;
      let best = null;
      let bestDist = 76;
      const carSpot = makeTrailCarSpot();
      if (state.trailCar.driving) {
        best = carSpot;
        bestDist = -1;
      } else {
        const dCar = Math.hypot(state.player.x - carSpot.x, state.player.y - (carSpot.y + 10));
        if (dCar < 88) {
          best = carSpot;
          bestDist = dCar;
        }
      }
      const activeId = getActiveQuestId();
      for (const sp of (bestDist < 0 ? [] : spots)) {
        if (sp.kind === "story") {
          if (sp.storyId === "diary" && st.diaryFound) continue;
          if (sp.storyId === "bonya" && (st.bonya || activeId !== "q-bonya")) continue;
          if (sp.storyId === "july_bench" && (st.july !== 2 || activeId !== "q-kb")) continue;
        }
        const d = Math.hypot(state.player.x - sp.doorX, state.player.y - sp.doorY);
        if (d < bestDist) {
          bestDist = d;
          best = sp;
        }
      }
      // Прохожие имеют СТРОГО низший приоритет: предлагаем поболтать, только если рядом нет квеста, двери, сундука или машины!
      if (!best && !state.trailCar.driving && !state.worldPose && window.TrailWorld.findNearNpc) {
        const npc = window.TrailWorld.findNearNpc(state.player.x, state.player.y);
        if (npc) {
          best = {
            id: `wnpc_${npc.id}`,
            kind: "npc_chat",
            npc,
            label: "Прохожий",
            place: "Помахать и поболтать",
            actionText: "Привет",
            doorX: npc.cx,
            doorY: npc.cy,
          };
        }
      }
      state.nearSpot = best;
      if (best) {
        prompt.classList.remove("hidden");
        $("prompt-month").textContent = best.label;
        $("prompt-place").textContent = best.place;
        const cta = prompt.querySelector(".prompt-cta");
        if (cta) cta.textContent = actionHint(best.actionText || "Открыть");
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) actionLabel.textContent = best.actionText || "Открыть";
      } else {
        prompt.classList.add("hidden");
        const isWin = window.TrailWorld.seasonAt(state.player.x, state.player.y) === "winter";
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) {
          actionLabel.textContent = !state.worldPose
            ? (isWin ? "Ангелы" : "На травку")
            : (state.worldPose.kind === "lawn_sit" ? (isWin ? "Ангелы" : "Поваляться") : "Встать");
        }
      }
      return;
    }

    const spots = getInteractiveSpots();
    let best = null;
    let bestDist = 92;
    for (const sp of spots) {
      const d = Math.hypot(state.player.x - sp.doorX, state.player.y - sp.doorY);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    state.nearSpot = best;

    if (best) {
      prompt.classList.remove("hidden");
      $("prompt-month").textContent = best.label;
      $("prompt-place").textContent = best.place;
      const cta = prompt.querySelector(".prompt-cta");
      if (cta) cta.textContent = `НАЖМИ  - ${best.actionText || "ВОЙТИ"}`;
      actionBtn.classList.add("is-ready");
      actionLabel.textContent = best.actionText || "ВОЙТИ";
      $("gamepad-hint").classList.add("hidden");
    } else {
      prompt.classList.add("hidden");
      actionBtn.classList.remove("is-ready");
      actionLabel.textContent = "ИДИ К МЕТКЕ";
      $("gamepad-hint").classList.remove("hidden");
    }
  }

  function triggerMapAction() {
    try { if (navigator.vibrate) navigator.vibrate(10); } catch {}
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      state.overlaySkipFn();
      return;
    }
    if (state.cinematic || state.porchScene || state.storyCutscene) {
      skipCinematic();
      return;
    }
    if (state.dialogueSeq) {
      advanceDialogueSeq();
      return;
    }
    if (state.schoolQuest) {
      schoolScenarioAction();
      return;
    }
    if (state.yardQuest) {
      yardScenarioAction();
      return;
    }
    if (state.actionCutscene) return;
    if (!state.nearSpot) {
      if (!state.interior && window.TrailWorld && !state.trailCar.driving) {
        toggleLawnPose();
      }
      return;
    }
    if (state.interior) {
      if (state.car) {
        exitYardCar();
        return;
      }
      if (state.swing) {
        pumpSwing();
        return;
      }
      if (state.gymLive) {
        hitGymLive();
        return;
      }
      if (state.worldPose || (state.nearSpot && state.nearSpot.kind === "world_pose_stand")) {
        exitWorldPose(true);
        return;
      }
      if (state.nearSpot.kind === "yard_car") {
        startYardCar();
        return;
      }
      if (state.nearSpot.kind === "swing") {
        startSwing();
        return;
      }
      if (state.nearSpot.kind === "exit") {
        exitInterior();
      } else if (state.nearSpot.kind === "shop_item") {
        const item = state.nearSpot.item;
        if (state.story.july >= 2) {
          setSpeech("Мы уже всё купили  Бежим на лавочку!", 3.2, "dasha", "love");
          return;
        }
        if (state.story.july === 0) state.story.july = 1;
        if (!state.story.bag.includes(item)) {
          state.story.bag.push(item);
          saveStory();
          playSfx("ach");
          setSpeech(item === "soda" ? "Взяли холодную газяву !" : "Хрумки в корзинке !", 3.2, "dasha", "happy");
          updateInteriorHud();
          updateQuestPill();
        } else {
          setSpeech(item === "soda" ? "Газяву уже взяли " : "Хрумки уже взяли ", 2.6, "misha", "happy");
        }
      } else if (state.nearSpot.kind === "shop_pay") {
        if (state.story.july >= 2) {
          setSpeech("Уже оплатили  Пошли на нашу лавочку!", 3.2, "dasha", "love");
          return;
        }
        const hasSoda = state.story.bag.includes("soda");
        const hasHrumki = state.story.bag.includes("hrumki");
        if (!hasSoda || !hasHrumki) {
          playSfx("blip");
          setSpeech("Мы ещё не всё взяли! Нужны газява  и хрумки!", 3.4, "dasha", "happy");
          updateQuestPill();
          return;
        }
        playDialogueSeq([
          { who: "cashier", text: "Пакет нужен?", expr: "happy" },
          { who: "misha", text: "Не, так донесём ", expr: "happy" },
        ], () => {
          state.story.july = 2;
          saveStory();
          playSfx("ach");
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          updateInteriorHud();
          updateQuestPill();
          setSpeech("Бежим на нашу лавочку на бульваре! ", 4, "dasha", "love");
        });
      } else if (state.nearSpot.kind === "school_scenario") {
        startSchoolScenario("lesson");
      } else if (state.nearSpot.kind === "yard_scenario") {
        startYardScenario();
      } else if (state.nearSpot.kind === "podiezd_enter") {
        enterPodiezdFromYard();
      } else if (state.nearSpot.kind === "dasha_apt") {
        startDashaAptDoorScene();
      } else if (state.nearSpot.kind === "podiezd_window") {
        startPorchMakeoutScene();
      } else if (state.nearSpot.kind === "calendar") {
        if (state.nearSpot.id === "dasha_door") {
          enterPodiezdFromYard();
          return;
        }
        state.currentMonthIdx = state.interior.monthIdx;
        state.cursorDay = 1;
        saveLastMonth(state.currentMonthIdx);
        showScreen("calendar");
      } else if (state.nearSpot.kind === "minigame") {
        startGymLive(state.nearSpot);
      } else if (state.nearSpot.kind === "gym_lounge") {
        Sfx.foley("whoosh", 0.11);
        state.worldPose = {
          kind: "gym_lounge_sit",
          standX: state.player.x,
          standY: state.player.y,
          t: 0,
        };
        document.body.classList.add("world-pose-open");
        setSpeech("Отдыхаем вдвоём на красном диване лаунжа со смузи и кофе! (стрелки или E — встать)", 4.2, "dasha", "love");
      } else if (state.nearSpot.kind === "gym_studio") {
        Sfx.foley("whoosh", 0.11);
        state.worldPose = {
          kind: "gym_studio_stretch",
          standX: state.player.x,
          standY: state.player.y,
          t: 0,
        };
        document.body.classList.add("world-pose-open");
        state.player.x = 1065;
        state.player.y = 238;
        setSpeech("Тянемся и танцуем вдвоём перед большим зеркалом студии! (стрелки или E — встать)", 4.2, "dasha", "love");
      } else if (state.nearSpot.kind === "npc_chat" && state.nearSpot.npc) {
        playSfx("click");
        setSpeech(state.nearSpot.npc.quote || "Хорошего вам дня, ребята!", 3.8, "dasha", "happy");
      } else if (state.nearSpot.kind === "cafe_order") {
        const sh = state.nearSpot.shop;
        playSfx("ach");
        if (sh === "coffee") {
          state.carryingTreat = "coffee";
          playDialogueSeq([
            { who: "misha", text: "Один ванильный раф для Даши и горячее какао с маршмеллоу!", expr: "happy" },
            { who: "dasha", text: "Ммм, стаканчики такие тёплые! Пойдём за столик у окна?", expr: "love" },
          ]);
        } else if (sh === "bakery") {
          state.carryingTreat = "croissant";
          playDialogueSeq([
            { who: "dasha", text: "Возьмём два горячих круассана и синнабон с корицей!", expr: "love" },
            { who: "misha", text: "Свежайшие, прямо тают! Садимся пить чай", expr: "happy" },
          ]);
        } else if (sh === "flowers") {
          state.carryingTreat = "bouquet";
          for (let k = 0; k < 14; k++) {
            state.mapSparks.push({
              x: state.player.x + (Math.random() - 0.5) * 44,
              y: state.player.y - 38,
              vx: (Math.random() - 0.5) * 40,
              vy: -24 - Math.random() * 26,
              col: k % 2 ? "#ff5c8a" : "#ffb3cc",
              life: 1.1,
              heart: k % 2 === 0,
              gravity: 22,
            });
          }
          playDialogueSeq([
            { who: "misha", text: "Этот пышный букет пионов и роз - самой красивой девушке!", expr: "love" },
            { who: "dasha", text: "Миша… они невероятно пахнут, спасибо!", expr: "love" },
          ]);
        }
      } else if (state.nearSpot.kind === "cafe_treat") {
        const trKind = state.nearSpot.treat;
        playSfx("click");
        for (let k = 0; k < 8; k++) {
          state.mapSparks.push({
            x: state.player.x + (Math.random() - 0.5) * 32,
            y: state.player.y - 34,
            vx: (Math.random() - 0.5) * 28,
            vy: -22 - Math.random() * 18,
            col: "#ff6b8b",
            life: 0.9,
            heart: true,
            gravity: 25,
          });
        }
        if (trKind === "macaron") {
          setSpeech("Угостил тебя малиновым макаруном с витрины — вкуснотища!", 3.6, "misha", "love");
        } else if (trKind === "oven") {
          setSpeech("Так тепло у кирпичной печи… пахнет прямо как в детстве!", 3.6, "misha", "happy");
        } else {
          setSpeech("Пионы пахнут летом и счастьем!", 3.6, "dasha", "love");
        }
      } else if (state.nearSpot.kind === "cafe_sit") {
        Sfx.foley("whoosh", 0.11);
        state.worldPose = {
          kind: "indoor_sit",
          x: state.nearSpot.x,
          y: state.nearSpot.seatY || (state.nearSpot.y - 12),
          standX: Math.min(state.nearSpot.x - 86, state.player.x),
          standY: state.player.y,
          seatKind: state.nearSpot.seatKind,
          t: 0,
        };
        document.body.classList.add("world-pose-open");
        state.player.x = state.nearSpot.x;
        state.player.y = state.nearSpot.y;
        const msg = state.nearSpot.seatKind === "bakery_table"
          ? "Сидим за чайным столиком и кормим друг друга тёплыми круассанами!"
          : (state.nearSpot.seatKind === "flower_bench"
            ? "Сидим вдвоём под цветущей аркой из роз…"
            : "Уютное свидание у окна с горячим кофе (стрелки - встать)");
        setSpeech(msg, 4.2, "dasha", "love");
      } else if (state.nearSpot.kind === "flavor") {
        setSpeech(state.nearSpot.bubble || "Классное место ", 3.6, "dasha", "happy");
      }
      return;
    }

    if (window.TrailWorld && !state.interior) {
      openTrailSpot(state.nearSpot);
      return;
    }

    if (state.nearSpot.kind === "bus_to_astron") {
      startMarshrutkaRide("to_astron");
    } else if (state.nearSpot.kind === "bus_to_medvedevo") {
      startMarshrutkaRide("to_medvedevo");
    } else if (state.nearSpot.kind === "dasha_stop") {
      setSpeech("Здесь я сажусь к тебе в 30-ю маршрутку по пути в «Астрон» ", 4.2, "dasha", "love");
    } else if (window.PixelInteriors && window.PixelInteriors.has(state.nearSpot.landmark)) {
      enterInterior(state.nearSpot);
    } else {
      state.currentMonthIdx = state.nearSpot.monthIdx || 0;
      state.cursorDay = 1;
      saveLastMonth(state.currentMonthIdx);
      runSceneTransition(() => showScreen("calendar"));
    }
  }

  function drawPixelPad(ctx, cx, cy, rx, ry, fillCol, rimCol) {
    const x0 = Math.round(cx / 2) * 2;
    const y0 = Math.round(cy / 2) * 2;
    for (let dy = -ry; dy <= ry; dy += 2) {
      const span = Math.floor((rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 1)))) / 2) * 2;
      if (span >= 0) {
        ctx.fillStyle = fillCol;
        ctx.fillRect(x0 - span, y0 + dy, span * 2 + 2, 2);
        ctx.fillStyle = rimCol;
        ctx.fillRect(x0 - span, y0 + dy, 2, 2);
        ctx.fillRect(x0 + span, y0 + dy, 2, 2);
        if (Math.abs(dy) >= ry - 2) ctx.fillRect(x0 - span, y0 + dy, span * 2 + 2, 2);
      }
    }
  }

  function drawMedvedevoWorld(ctx, vw, vh, t) {
    if (!worldStaticCanvas) worldStaticCanvas = buildWorldStaticLayer();
    // Привязываем камеру к чётным координатам, чтобы пиксели никогда не «плыли» при движении!
    const rawCamX = vw < WORLD.w ? Math.max(0, Math.min(WORLD.w - vw, state.camera.x)) : state.camera.x;
    const rawCamY = vh < WORLD.h ? Math.max(0, Math.min(WORLD.h - vh, state.camera.y)) : state.camera.y;
    const camX = Math.floor(rawCamX / 2) * 2;
    const camY = Math.floor(rawCamY / 2) * 2;
    const pw = ctx.canvas.width;
    const ph = ctx.canvas.height;
    const pctx = ctx;

    if (!state.interior) {
      $("hud-city").textContent = state.player.x > 1420 ? "ЙОШКАР-ОЛА • АСТРОН" : "п.г.т. МЕДВЕДЕВО";
    }

    // ========== ПРОХОД 1: 100% НАТИВНЫЙ 16-БИТНЫЙ ПИКСЕЛЬНЫЙ БУФЕР (0.5x -> 2x) ==========
    pctx.save();
    pctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = "#c9daf0";
    pctx.fillRect(0, 0, pw * 2, ph * 2);
    pctx.translate(-camX, -camY);

    // 1. Запечённый 16-битный зимний мир (1:1 пиксель-в-пиксель!)
    pctx.drawImage(worldStaticCanvas, 0, 0, WORLD.w, WORLD.h);

    // Хрустящие пиксельные следы в снегу
    state.footprints.forEach((fp) => {
      pctx.fillStyle = `rgba(52, 74, 118, ${(fp.life / 2.2) * 0.34})`;
      pctx.fillRect(Math.round(fp.x / 2) * 2 - 6, Math.round(fp.y / 2) * 2, 4, 2);
      pctx.fillRect(Math.round(fp.x / 2) * 2 + 4, Math.round(fp.y / 2) * 2 + 2, 4, 2);
    });

    // Пиксельная цель и маршрут A* при тапе по местности
    if (state.player.path && state.player.path.length > 0 && !state.bus.active) {
      state.player.path.forEach((wp, wi) => {
        if (wi < state.player.path.length - 1) {
          pctx.fillStyle = "rgba(255, 224, 125, 0.55)";
          pctx.fillRect(Math.round(wp.x / 2) * 2 - 2, Math.round(wp.y / 2) * 2 - 2, 4, 4);
        }
      });
    }
    if (state.player.target && !state.bus.active) {
      const pulse = 6 + Math.round(Math.sin(t * 8) * 2) * 2;
      drawPixelPad(pctx, state.player.target.x, state.player.target.y, pulse, Math.max(4, Math.round(pulse * 0.6)), "rgba(255, 224, 125, 0.16)", "#ffe07d");
    }

    // Пиксельные коврики-маркеры на земле (здания + остановки №30)
    if (window.TrailWorld) {
      if (state.trail.bannerActive || state.overlayActive || state.storyCutscene) {
        state.nearSpot = null;
        prompt.classList.add("hidden");
        if (actionBtn) actionBtn.classList.remove("is-ready");
        return;
      }
      const spots = window.TrailWorld.spots;
      const st = state.story;
      let best = null;
      let bestDist = 76;
      const carSpot = makeTrailCarSpot();
      if (state.trailCar.driving) {
        best = carSpot;
        bestDist = -1;
      } else {
        const dCar = Math.hypot(state.player.x - carSpot.x, state.player.y - carSpot.y);
        if (dCar < 64) {
          best = carSpot;
          bestDist = dCar;
        }
      }
      const activeId = getActiveQuestId();
      for (const sp of (bestDist < 0 ? [] : spots)) {
        if (sp.kind === "story") {
          if (sp.storyId === "diary" && st.diaryFound) continue;
          if (sp.storyId === "bonya" && (st.bonya || activeId !== "q-bonya")) continue;
          if (sp.storyId === "july_bench" && (st.july !== 2 || activeId !== "q-kb")) continue;
        }
        const d = Math.hypot(state.player.x - sp.doorX, state.player.y - sp.doorY);
        if (d < bestDist) {
          bestDist = d;
          best = sp;
        }
      }
      // Прохожие имеют СТРОГО низший приоритет: предлагаем поболтать, только если рядом нет квеста, двери, сундука или машины!
      if (!best && !state.trailCar.driving && !state.worldPose && window.TrailWorld.findNearNpc) {
        const npc = window.TrailWorld.findNearNpc(state.player.x, state.player.y);
        if (npc) {
          best = {
            id: `wnpc_${npc.id}`,
            kind: "npc_chat",
            npc,
            label: "Прохожий",
            place: "Помахать и поболтать",
            actionText: "Привет",
            doorX: npc.cx,
            doorY: npc.cy,
          };
        }
      }
      state.nearSpot = best;
      if (best) {
        prompt.classList.remove("hidden");
        $("prompt-month").textContent = best.label;
        $("prompt-place").textContent = best.place;
        const cta = prompt.querySelector(".prompt-cta");
        if (cta) cta.textContent = `Нажми E: ${(best.actionText || "открыть").toLowerCase()}`;
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) actionLabel.textContent = best.actionText || "Открыть";
      } else {
        prompt.classList.add("hidden");
        if (actionBtn) actionBtn.classList.remove("is-ready");
        if (actionLabel) actionLabel.textContent = "Идти";
      }
      return;
    }

    const spots = getInteractiveSpots();
    const renderList = [];

    spots.forEach((sp) => {
      const isNear = state.nearSpot && state.nearSpot.label === sp.label && state.nearSpot.x === sp.x;
      const isBus = sp.kind === "bus_to_astron" || sp.kind === "bus_to_medvedevo" || sp.kind === "dasha_stop";
      const rx = isNear ? 22 + Math.round(Math.sin(t * 7)) * 2 : 16;
      const ry = Math.round(rx * 0.55 / 2) * 2;
      drawPixelPad(
        pctx,
        sp.doorX,
        sp.doorY,
        rx,
        ry,
        isBus
          ? (isNear ? "rgba(255, 224, 102, 0.36)" : "rgba(58, 134, 255, 0.22)")
          : (isNear ? "rgba(255, 224, 125, 0.36)" : "rgba(255, 77, 109, 0.22)"),
        isNear ? "#ffe07d" : (isBus ? "#66b2ff" : "#ff4d6d")
      );
      if (!isBus) {
        window.PixelSprites.drawPixelHeart(pctx, sp.doorX - 6, sp.doorY - 6, 2, isNear ? "#ffe07d" : "#ff4d6d", "#fff0f3");
      }
      if (sp.kind === "building") {
        renderList.push({ y: sp.y, kind: "building", sp });
      }
    });

    // Соседний заснеженный краснокирпичный дом + ёлка + снеговики + дворовый котик у дома Даши!
    renderList.push({ y: 345, kind: "brick", x: 162, yPos: 345 });
    renderList.push({ y: 404, kind: "snowman", x: 256, yPos: 404 });
    renderList.push({ y: 392, kind: "ny_tree", x: 845, yPos: 392 });
    renderList.push({ y: 416, kind: "snowman", x: 1618, yPos: 416 });
    renderList.push({ y: 414, kind: "cat", x: 1020, yPos: 414 });

    // Три реальные остановки маршрута №30
    const busStops = [
      { x: WORLD.stopMedvedevoX, yPos: 525, label: "№30 • Медведево" },
      { x: WORLD.stopDashaX, yPos: 525, label: "Остановка Даши " },
      { x: WORLD.stopAstronX, yPos: 525, label: "№30 • Астрон" },
    ];
    busStops.forEach((bs) => renderList.push({ y: bs.yPos, kind: "bus_stop", x: bs.x, yPos: bs.yPos }));

    // Маршрутка №30 на дороге
    renderList.push({ y: state.bus.y + 8, kind: "bus30" });
    STREET_CARS.forEach((car) => renderList.push({ y: car.y, kind: "car", car }));
    if (state.bus.active && state.bus.dashaWaiting) {
      renderList.push({ y: state.bus.dashaRunY, kind: "waiting_dasha" });
    }
    MAP_TREES.forEach((tr) => renderList.push({ y: tr.y, kind: "tree", tr }));
    MAP_LAMPS.forEach(([lx, ly]) => renderList.push({ y: ly, kind: "lamp", lx, ly }));
    if (!state.bus.active) {
      renderList.push({ y: state.player.y + 8, kind: "player" });
    }

    renderList.sort((a, b) => a.y - b.y);

    // ВСЕ СПРАЙТЫ В РЕАЛИСТИЧНЫХ ПРОПОРЦИЯХ (здания и деревья крупные s=3, маршрутка s=3, герои компактные!)
    const flicker = Math.sin(t * 5) * 0.5 + 0.5;
    renderList.forEach((item) => {
      if (item.kind === "tree") {
        if (item.tr.kind === "birch") {
          window.PixelSprites.drawBirchTree(pctx, item.tr.x, item.tr.y, 3, t);
        } else {
          window.PixelSprites.drawPineTree(pctx, item.tr.x, item.tr.y, 3, "winter");
        }
      } else if (item.kind === "lamp") {
        window.PixelSprites.drawStreetlamp(pctx, item.lx, item.ly, 2, flicker);
      } else if (item.kind === "brick") {
        window.PixelSprites.drawBrickNeighbor(pctx, item.x, item.yPos, 3);
      } else if (item.kind === "snowman") {
        window.PixelSprites.drawSnowman(pctx, item.x, item.yPos, 2);
      } else if (item.kind === "ny_tree") {
        window.PixelSprites.drawLandmark(pctx, "newyear_tree", item.x, item.yPos, 3, t);
      } else if (item.kind === "cat") {
        window.PixelSprites.drawPixelCat(pctx, item.x, item.yPos, 2, t);
      } else if (item.kind === "bus_stop") {
        window.PixelSprites.drawBusStop(pctx, item.x, item.yPos, 2, null, t);
      } else if (item.kind === "car") {
        // Тёплый красный шлейф задних фонарей за едущими машинами
        pctx.fillStyle = "rgba(230, 57, 70, 0.24)";
        pctx.fillRect(Math.round(item.car.x + 28), Math.round(item.car.y - 14), 24, 4);
        window.PixelSprites.drawCar(pctx, item.car.x, item.car.y, 2, item.car.col, item.car.left);
      } else if (item.kind === "bus30") {
        const b = state.bus;
        const moving = b.active && (b.phase === "to_dasha" || b.phase === "to_astron" || b.phase === "to_medvedevo");
        window.PixelSprites.drawMarshrutka30(pctx, b.x, b.y + 18, 3, b.facingLeft, t, {
          moving,
          headlights: true,
          hasMisha: b.hasMisha,
          hasDasha: b.hasDasha,
          skipLabel: true,
        });
      } else if (item.kind === "waiting_dasha") {
        const b = state.bus;
        const sc = 2; // соразмерна остановке и автобусу!
        const running = b.phase === "pickup_dasha";
        window.PixelSprites.drawCharacter(pctx, "dasha", b.dashaRunX - 8 * sc, b.dashaRunY - 22 * sc, sc, running ? (Math.floor(t * 10) % 2) + 1 : 0, true, false);
        window.PixelSprites.drawPixelHeart(pctx, b.dashaRunX - 6, b.dashaRunY - 56 + Math.round(Math.sin(t * 6)) * 2, 2, "#ff4d6d", "#ffd0d9");
      } else if (item.kind === "building") {
        window.PixelSprites.drawLandmark(pctx, item.sp.landmark, item.sp.x, item.sp.y, 3, t);
      } else if (item.kind === "player") {
        drawCoupleOnMap(pctx, t, false);
      }
    });

    // ПИКСЕЛЬНЫЕ НОВОГОДНИЕ ГИРЛЯНДЫ НАД ФОНАРЯМИ (ступенчатый провод + пиксельные звёздочки, 0 векторов!)
    const garlandCols = ["#ffe066", "#ff4d6d", "#72efdd", "#ffafcc", "#ffb703"];
    for (let i = 0; i < 5; i++) {
      const x1 = MAP_LAMPS[i][0];
      const x2 = MAP_LAMPS[i + 1][0];
      const ly = 406;
      pctx.fillStyle = "rgba(22, 28, 46, 0.65)";
      for (let gx = x1; gx <= x2; gx += 2) {
        const u = (gx - x1) / (x2 - x1);
        const gy = Math.round((ly + Math.sin(u * Math.PI) * 16) / 2) * 2;
        pctx.fillRect(gx, gy, 2, 2);
      }
      for (let k = 1; k <= 9; k++) {
        const u = k / 10;
        const bx = Math.round((x1 + (x2 - x1) * u) / 2) * 2;
        const by = Math.round((ly + Math.sin(u * Math.PI) * 16) / 2) * 2;
        const on = Math.sin(t * 3.8 + k * 0.9 + i) > -0.35;
        const col = garlandCols[(k + i) % garlandCols.length];
        if (on) {
          // Пиксельный крестообразный ореол лампочки!
          pctx.fillStyle = "rgba(255, 236, 166, 0.35)";
          pctx.fillRect(bx - 4, by, 10, 2);
          pctx.fillRect(bx, by - 4, 2, 10);
        }
        pctx.fillStyle = on ? col : "#364054";
        pctx.fillRect(bx - 2, by - 2, 4, 4);
        if (on) {
          pctx.fillStyle = "#ffffff";
          pctx.fillRect(bx - 2, by - 2, 2, 2);
        }
      }
    }

    pctx.restore();

    // Зимние сумерки + 3-слойный 16-битный снегопад с порывами ветра + мягкая виньетка!
    pctx.save();
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.fillStyle = "rgba(14, 24, 52, 0.16)";
    pctx.fillRect(0, 0, pw, ph);
    const wind = Math.sin(t * 0.45) * 14;
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      const layer = (i % 3) + 1;
      const spdMul = layer === 3 ? 1.55 : layer === 2 ? 1.05 : 0.68;
      const sx = Math.round(((f.x * pw + (t * 8 * (i % 2 ? 1 : -1) + wind) * spdMul + Math.sin(t * 1.4 + i) * 6) % pw + pw) % pw);
      const sy = Math.round(((f.y * ph + t * 15 * spdMul) % ph + ph) % ph);
      pctx.fillStyle = layer === 3 ? "rgba(255, 255, 255, 0.95)" : layer === 2 ? "rgba(232, 244, 255, 0.78)" : "rgba(195, 220, 248, 0.52)";
      pctx.fillRect(sx, sy, layer === 3 ? 2 : 1, layer === 3 ? 2 : 1);
    }
    // Искринки снежинок на земле
    for (let k = 0; k < 14; k++) {
      if (Math.sin(t * 4.2 + k * 1.9) > 0.85) {
        const kx = Math.round(((k * 97 + camX * 0.3) % (pw - 20)) + 10);
        const ky = Math.round(ph * 0.58 + (k * 43) % Math.max(20, ph * 0.38));
        pctx.fillStyle = "#ffffff";
        pctx.fillRect(kx, ky, 1, 1);
      }
    }
    pctx.restore();

    // ========== ПРОХОД 2: ПИКСЕЛЬНЫЕ ТАБЛИЧКИ ==========
    ctx.save();
    ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    ctx.imageSmoothingEnabled = false;

    ctx.translate(-camX, -camY);

    // Надписи улиц на асфальте
    ctx.font = '14px "MinecraftPixel", monospace';
    ctx.fillStyle = "rgba(225, 238, 255, 0.45)";
    ctx.textAlign = "left";
    ctx.fillText("п.г.т. МЕДВЕДЕВО * ул. Кирова", 90, 622);
    ctx.fillText("МАРШРУТКА №30 -> ЙОШКАР-ОЛА", 940, 622);
    ctx.fillText("ул. Йывана Кырли, 42А * АСТРОН", 1640, 622);

    // Таблички зданий и остановок
    spots.forEach((sp) => {
      if (sp.kind === "building") {
        drawLandmarkSign(ctx, sp);
      } else {
        ctx.font = '12px "MinecraftPixel", monospace';
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff8e8";
        ctx.fillText("30", sp.doorX, sp.doorY + 4);
      }
    });

    busStops.forEach((bs) => {
      ctx.font = '12px "MinecraftPixel", monospace';
      ctx.textAlign = "center";
      const tw = ctx.measureText(bs.label).width + 12;
      const bx = Math.round(bs.x - tw / 2);
      const by = Math.round(bs.yPos - 82);
      ctx.fillStyle = "rgba(16, 22, 38, 0.94)";
      ctx.fillRect(bx, by, tw, 18);
      ctx.strokeStyle = "#ffe07d";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, tw, 18);
      ctx.fillStyle = "#fff8e8";
      ctx.fillText(bs.label, Math.round(bs.x), by + 13);
    });

    // Бейдж «№30» над маршруткой
    const b = state.bus;
    const moving = b.active && (b.phase === "to_dasha" || b.phase === "to_astron" || b.phase === "to_medvedevo");
    const bounce = moving ? Math.round(Math.sin(t * 26)) * 2 : 0;
    const badgeY = Math.round(b.y - 68 + bounce);
    ctx.font = '12px "MinecraftPixel", monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "#141720";
    ctx.fillRect(Math.round(b.x - 16), badgeY - 12, 32, 16);
    ctx.strokeStyle = "#ffe066";
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(b.x - 16), badgeY - 12, 32, 16);
    ctx.fillStyle = "#ffe066";
    ctx.fillText("№30", Math.round(b.x), badgeY);
    if (b.hasMisha && b.hasDasha) {
      window.PixelSprites.drawPixelHeart(ctx, b.x - 6, badgeY - 27 + Math.round(Math.sin(t * 6)) * 2, 2, "#ff4d6d", "#ffd0d9");
    }

    // Всплывающее облачко реплики отключено - используется 16-битный RPG-диалог #rpg-dialogue

    ctx.restore();

    // Мягкая кинематографичная виньетка по краям экрана
    const vig = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.34, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
    vig.addColorStop(0, "rgba(6, 10, 22, 0)");
    vig.addColorStop(1, "rgba(6, 10, 22, 0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);
  }

  function drawLandmarkSign(ctx, sp) {
    ctx.save();
    const isNear = state.nearSpot && state.nearSpot.label === sp.label;
    const line1 = sp.label;
    const line2 = sp.place;

    ctx.font = '14px "MinecraftPixel", monospace';
    const w1 = ctx.measureText(line1).width;
    ctx.font = '14px "MinecraftPixel", monospace';
    const w2 = ctx.measureText(line2).width;
    const bw = Math.max(w1, w2) + 22;
    const bh = 38;
    const bx = Math.round(sp.x - bw / 2);
    const by = Math.round(sp.y - 186);

    ctx.fillStyle = isNear ? "#ffe07d" : "rgba(16, 20, 34, 0.94)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = isNear ? "#17141a" : "#f2c54b";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.textAlign = "center";
    ctx.font = '12px "MinecraftPixel", monospace';
    ctx.fillStyle = isNear ? "#1b1d26" : "#ffe07d";
    ctx.fillText(line1, Math.round(sp.x), by + 15);

    ctx.font = '14px "MinecraftPixel", monospace';
    ctx.fillStyle = isNear ? "#3d2228" : "#f5f2ea";
    ctx.fillText(line2, Math.round(sp.x), by + 31);
    ctx.restore();
  }

  /* ==================== ОБНИМАШКИ И «ЗА РУЧКУ» ==================== */
  const EMOTES = [
    { kind: "hug", label: "Обнять", dur: 2.4, say: ["Иди сюда", "Обнимаю"] },
    { kind: "kiss", label: "Чмок", dur: 2.1, say: ["Чмок", "Люблю"] },
    { kind: "spin", label: "Покружить", dur: 2.6, say: ["Кружимся", "Держу крепко"] },
    { kind: "bump", label: "Лоб в лоб", dur: 1.9, say: ["Бум", "Тёплая"] },
    { kind: "hearts", label: "Тепло", dur: 2.4, say: ["Люблю тебя", "Ты лучшая"] },
    { kind: "slap", label: "Шлёп", dur: 1.9, say: ["Ой! Миша!", "Ай, хулиган!"] },
  ];
  let emoteCycle = 0;

  function drawSlapEmotePopText() {
    const em = state.emote;
    if (!em || em.kind !== "slap" || em.t < 0.42 || em.t > 1.05 || !window.CrispText) return;
    const u = (em.t - 0.42) / 0.63;
    const rise = Math.round(u * 14);
    CrispText.label(state.player.x + 10, state.player.y - 46 - rise, "*шлёп*", {
      color: "#ffe066",
      size: 12,
      outline: "#26141c",
      alpha: Math.max(0, Math.min(1, (1 - u) * 1.6)),
    });
  }

  function updateEmoteLabel() {
    const el = $("emote-label");
    if (el) el.textContent = EMOTES[emoteCycle % EMOTES.length].label;
  }

  function startEmote(idx) {
    if (state.screen !== "map") return;
    if (state.car || state.trailCar.driving || state.swing || state.schoolQuest || state.yardQuest || state.actionCutscene || state.gymLive
      || state.storyCutscene || state.cinematic || state.dialogueSeq || state.worldPose || state.overlayActive || state.trail.bannerActive) return;
    const useIdx = typeof idx === "number" ? idx : emoteCycle;
    const e = EMOTES[useIdx % EMOTES.length];
    emoteCycle = (useIdx + 1) % EMOTES.length;
    clearInputs();
    const line = e.say[Math.floor(Math.random() * e.say.length)];
    state.emote = { kind: e.kind, t: 0, dur: e.dur, sparkT: 0, bumped: false, slapped: false, sayLine: line };
    if (e.kind !== "slap") {
      setSpeech(line, 1.8, e.kind === "spin" || e.kind === "kiss" ? "dasha" : "misha", "love");
    }
    playSfx("blip");
    updateEmoteLabel();
  }

  function updateEmote(dt) {
    const em = state.emote;
    if (!em) return;
    em.t += dt;
    em.sparkT += dt;
    const p = state.player;
    const every = em.kind === "hearts" ? 0.09 : (em.kind === "makeout" ? 0.11 : (em.kind === "slap" ? 0.28 : 0.24));
    if (em.sparkT >= every && !(em.kind === "slap" && em.t < 0.42)) {
      em.sparkT = 0;
      const count = em.kind === "makeout" ? 2 : 1;
      for (let c = 0; c < count; c++) {
        state.mapSparks.push({
          x: p.x + (Math.random() - 0.5) * (em.kind === "makeout" ? 28 : 24),
          y: p.y - (em.kind === "makeout" ? 46 : 52) - Math.random() * 6,
          vx: (Math.random() - 0.5) * (em.kind === "makeout" ? 48 : 40),
          vy: -36 - Math.random() * 32,
          col: Math.random() > 0.42 ? "#ff3b6b" : "#ff94b8",
          life: 1.05,
          heart: true,
          gravity: 16,
        });
      }
    }
    if (em.kind === "slap" && !em.slapped && em.t >= 0.42) {
      em.slapped = true;
      state.camShake = Math.max(state.camShake, 2.2);
      if (ambientMusic.on) Sfx.foley("punch", 0.14);
      setSpeech(em.sayLine || "Ой! Миша!", 1.8, "dasha", "love");
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        state.mapSparks.push({
          x: p.x + 8,
          y: p.y - 20,
          vx: Math.cos(a) * (54 + (k % 2) * 20),
          vy: Math.sin(a) * 42 - 26,
          col: k % 3 === 0 ? "#ff6b9d" : (k % 2 === 0 ? "#ffe066" : "#ffffff"),
          life: 0.48,
          heart: k % 4 === 0,
          gravity: 55,
        });
      }
    }
    if (em.kind === "bump" && !em.bumped && em.t > 0.45) {
      em.bumped = true;
      state.camShake = Math.max(state.camShake, 3);
      sqTone(220, 0.06, "square", 0.04, 140);
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        state.mapSparks.push({
          x: p.x, y: p.y - 38,
          vx: Math.cos(a) * 70, vy: Math.sin(a) * 50 - 20,
          col: k % 2 ? "#ffe066" : "#ffffff", life: 0.5, gravity: 60,
        });
      }
    }
    if (em.t >= em.dur) state.emote = null;
  }

  // Маленькая кисть руки (2x2 арт-пикселя с мягким цветным контуром, без крупных шариков)
  function drawRoundHand(ctx, x, y, winter, artStep) {
    const u = artStep || 2;
    const out = winter ? "#1a1824" : "#3b2318";
    const fill = winter ? "#282b3a" : "#f3c5a2";
    const shade = winter ? "#1c1e29" : "#d99d77";
    ctx.fillStyle = out;
    ctx.fillRect(x - u, y, u, 2 * u);
    ctx.fillRect(x + 2 * u, y, u, 2 * u);
    ctx.fillRect(x, y - u, 2 * u, u);
    ctx.fillRect(x, y + 2 * u, 2 * u, u);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, 2 * u, u);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y + u, 2 * u, u);
  }

  // Сцепленные ладони как естественное продолжение рук Миши и Даши
  function drawHoldingHands(ctx, px, dy, sc, seasonOrWinter, dir, frame) {
    const is64 = window.PixelSprites && window.PixelSprites.getCharRes && window.PixelSprites.getCharRes() === "64";
    const u = is64 ? 1 : 2;
    const isWinter = seasonOrWinter === "winter" || seasonOrWinter === true;
    const isAutumn = seasonOrWinter === "spring" || seasonOrWinter === "autumn";
    const snap = (v) => Math.round(v / u) * u;
    const swing = frame === 1 ? -u : frame === 3 ? u : 0;
    const side = dir === "left" || dir === "right";
    const out = "#1c1418";
    const skin = "#f4c29e";
    const skinSh = "#dca07a";
    const sleeveM = isWinter ? "#20232d" : (isAutumn ? "#222533" : "#221e28");
    const sleeveD = isWinter ? "#20232e" : (isAutumn ? "#583824" : "#f4c29e");

    const footY = dy + 23 * sc;
    const hy = snap(footY - (is64 ? 19 : 18)) + (side ? 0 : swing);
    const cx = snap(px + (side ? swing : 0));

    if (side) {
      const lead = dir === "right" ? 1 : -1;
      ctx.fillStyle = out;
      ctx.fillRect(cx - 3 * u, hy - u, 6 * u, 3 * u);
      ctx.fillRect(cx - u, hy + 2 * u, 2 * u, u);
      ctx.fillStyle = lead > 0 ? sleeveD : sleeveM;
      ctx.fillRect(cx - 2 * u, hy, u, u);
      ctx.fillStyle = lead > 0 ? sleeveM : sleeveD;
      ctx.fillRect(cx + u, hy, u, u);
      ctx.fillStyle = skin;
      ctx.fillRect(cx - u, hy, 2 * u, u);
      ctx.fillStyle = skinSh;
      ctx.fillRect(cx - u, hy + u, 2 * u, u);
    } else {
      ctx.fillStyle = out;
      ctx.fillRect(cx - 2 * u, hy - u, 4 * u, 3 * u);
      ctx.fillRect(cx - u, hy + 2 * u, 2 * u, u);
      ctx.fillStyle = skin;
      ctx.fillRect(cx - u, hy, 2 * u, u);
      ctx.fillStyle = skinSh;
      ctx.fillRect(cx - u, hy + u, 2 * u, u);
    }
  }

  function drawEmotePose(ctx, px, py, sc, season, t) {
    const S = window.PixelSprites;
    const em = state.emote;
    if (!em || !S) return;
    if (S.drawCoupleEmote) {
      S.drawCoupleEmote(ctx, px, py, sc, season, em, t);
      return;
    }
  }

  function drawDebugCollisionsWorld(ctx, camX, camY, vw, vh) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return;
    const obs = TW.getObstacles();
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.lineWidth = 2;

    for (let i = 0; i < obs.length; i++) {
      const b = obs[i];
      if (b.x1 < camX - 40 || b.x0 > camX + vw + 40 || b.y1 < camY - 40 || b.y0 > camY + vh + 40) continue;
      const isBld = b.kind === "building" || b.kind === "kiosk" || b.kind === "house" || b.kind === "townhouse2" || b.kind === "midrise5" || b.kind === "tower";
      const isTree = b.kind === "tree_trunk";
      ctx.fillStyle = isBld
        ? "rgba(255, 56, 92, 0.28)"
        : (isTree ? "rgba(255, 184, 36, 0.34)" : "rgba(180, 110, 255, 0.28)");
      ctx.strokeStyle = isBld
        ? "#ff385c"
        : (isTree ? "#ffb824" : "#c078ff");
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    }

    // Припаркованная или управляемая машина: повёрнутый 4-угольник OBB + точки задних колёс + вектор курса!
    const tcar = ensureTrailCar();
    const carX = tcar.driving ? state.player.x : tcar.x;
    const carY = tcar.driving ? state.player.y : tcar.y;
    const carAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
    if (typeof carX === "number" && typeof carY === "number") {
      const corners = getCarObbCorners(carX, carY, carAng);
      ctx.fillStyle = tcar.drifting ? "rgba(255, 64, 160, 0.28)" : "rgba(0, 240, 255, 0.22)";
      ctx.strokeStyle = tcar.drifting ? "#ff40a0" : "#00f0ff";
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Вектор носа машины и точки контакта задних колёс
      const cx0 = carX;
      const cy0 = carY + CAR_CENTER_Y_OFF;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + Math.cos(carAng) * 70, cy0 + Math.sin(carAng) * 70 * CAR_FORESHORTEN_Y);
      ctx.stroke();
      const rw = getCarRearWheels(carX, carY, carAng);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(rw.left.x - 3, rw.left.y - 3, 6, 6);
      ctx.fillRect(rw.right.x - 3, rw.right.y - 3, 6, 6);
    }

    // Хитбокс основания пары при пешей ходьбе
    if (!tcar.driving) {
      const px = state.player.x;
      const py = state.player.y;
      ctx.fillStyle = "rgba(56, 255, 106, 0.28)";
      ctx.strokeStyle = "#38ff6a";
      ctx.fillRect(px - 13, py - 8, 26, 16);
      ctx.strokeRect(px - 13, py - 8, 26, 16);
    }
    ctx.restore();
  }

  function drawDebugCollisionsInterior(ctx, room, camX, camY) {
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.lineWidth = 2;
    (room.colliders || []).forEach((c) => {
      ctx.fillStyle = "rgba(255, 56, 92, 0.28)";
      ctx.strokeStyle = "#ff385c";
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);
    });
    (room.interactables || []).forEach((it) => {
      const r = it.radius || 58;
      ctx.strokeStyle = "rgba(255, 224, 102, 0.65)";
      ctx.beginPath();
      ctx.arc(it.x, it.y, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = "rgba(56, 255, 106, 0.30)";
    ctx.strokeStyle = "#38ff6a";
    ctx.fillRect(state.player.x - 12, state.player.y - 8, 24, 16);
    ctx.strokeRect(state.player.x - 12, state.player.y - 8, 24, 16);
    ctx.restore();
  }

  const DIRS_8 = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  function vecToDir8(vx, vy) {
    const oct = Math.round(Math.atan2(vy, vx) / (Math.PI / 4));
    return DIRS_8[((oct % 8) + 8) % 8];
  }
  function isDiagDir(d) {
    return d === "down_left" || d === "down_right" || d === "up_left" || d === "up_right";
  }
  function isLeftDir(d) {
    return d === "left" || d === "down_left" || d === "up_left";
  }
  function isRightDir(d) {
    return d === "right" || d === "down_right" || d === "up_right";
  }
  function isUpDir(d) {
    return d === "up" || d === "up_left" || d === "up_right";
  }
  function isDownDir(d) {
    return d === "down" || d === "down_left" || d === "down_right";
  }

  function getCoupleBankShift(x, y, dir) {
    const TW = window.TrailWorld;
    if (!TW || !TW.isWaterAt) return 0;
    const span = (dir === "left" || dir === "right") ? 14 : 20;
    const wetL = TW.isWaterAt(x - span, y, 6);
    const wetR = TW.isWaterAt(x + span, y, 6);
    if (wetL && !wetR && !TW.isWaterAt(x + span + 18, y, 4)) return 18;
    if (wetR && !wetL && !TW.isWaterAt(x - span - 18, y, 4)) return -18;
    return 0;
  }

  function drawCoupleOnMap(ctx, t, forceIndoor) {
    const p = state.player;
    const sc = forceIndoor ? 2.4 : 2;
    const dir = p.dir || "down";
    const season = !forceIndoor
      ? (window.TrailWorld ? window.TrailWorld.seasonAt(p.x, p.y) : "winter")
      : ((state.interior && state.interior.landmark === "dasha_house")
        ? "winter"
        : ((state.interior && state.interior.landmark === "podiezd")
          ? (getActiveQuestId() === "q-autumn" ? "autumn" : "winter")
          : "summer"));
    const winter = season === "winter" && !(state.interior && state.interior.landmark === "podiezd");
    const celebrateHop = state.celebrateTimer > 0 ? Math.round(Math.abs(Math.sin(t * 14)) * 5) * 2 : 0;
    const bob = celebrateHop;
    const bankShift = forceIndoor ? 0 : getCoupleBankShift(p.x, p.y, dir);
    const px = Math.round((p.x + bankShift) / 2) * 2;
    const py = Math.round(p.y / 2) * 2;

    // Во время драки с гопниками во дворе Даша стоит в безопасности у подъезда, а Миша дерётся спереди!
    if (state.yardQuest && (state.yardQuest.stage === "fight" || state.yardQuest.stage === "intro" || state.yardQuest.stage === "lost")) {
      if (window.PixelSprites && window.PixelSprites.drawUnifiedShadowWorld) {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "oval", rx: 6, ry: 2, castY: 3, yBase: 0 });
      }
      const dy = Math.round((py - 23 * sc - bob) / 2) * 2;
      window.PixelSprites.drawCharacter(ctx, "misha", Math.round((px - 8 * sc) / 2) * 2, dy, sc, p.frame, "winter", false, dir);
      return;
    }

    // Единая пиксельная SE-тень вплотную от подошв обуви Даши и Миши (0px просвета, единый цвет и функция!)
    if (window.PixelSprites && window.PixelSprites.drawUnifiedShadowWorld && !state.emote && !(forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit")) {
      if (!state.dialogueSeq && (dir === "left" || dir === "right")) {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "oval", rx: 10, ry: 2, castY: 4, yBase: -1 });
      } else {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "box", xLeft: -15, xRight: 15, yBase: 0, height: 18, scale: 0.22 });
      }
    }

    const dy = Math.round((py - 23 * sc - bob) / 2) * 2;
    const mishaFrame = p.frame === 0 ? 0 : (p.frame === 1 ? 3 : p.frame === 3 ? 1 : p.frame);

    // Посиделки за уютным столиком в Кофейне, Пекарне или Оранжерее!
    if (forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit" && window.PixelSprites.drawSitLieCharacter) {
      const sx = Math.round(state.worldPose.x / 2) * 2;
      const sy = Math.round(state.worldPose.y / 2) * 2;
      window.PixelSprites.drawSitLieCharacter(ctx, "dasha", "sit", sx - 12, sy, sc, season, t, "right");
      window.PixelSprites.drawSitLieCharacter(ctx, "misha", "sit", sx + 12, sy, sc, season, t, "left");
      if (state.carryingTreat && window.PixelSprites.drawHeldTreat) {
        window.PixelSprites.drawHeldTreat(ctx, sx, sy - 16, 2, state.carryingTreat, t);
      }
      window.PixelSprites.drawPixelHeart(ctx, sx - 6, sy - 64 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffe07d");
      return;
    }

    // Обнимашки на месте: объятие, чмок, кружение, бум лбами, сердечки
    if (state.emote) {
      drawEmotePose(ctx, px, py, sc, season, t);
      return;
    }

    if (state.dialogueSeq) {
      const is32 = !window.PixelSprites || !window.PixelSprites.getCharRes || window.PixelSprites.getCharRes() === "32";
      const dOff = forceIndoor ? 14 * sc : (is32 ? 32 : 28);
      const mOff = forceIndoor ? 2 * sc : (is32 ? 0 : 4);
      const dashaX = Math.round((px - dOff) / 2) * 2;
      const mishaX = Math.round((px - mOff) / 2) * 2;
      const typing = state.dialogue && state.dialogue.active && state.dialogue.shownLen < state.dialogue.fullText.length;
      const talkBob = typing && Math.sin(t * 11) > 0.3 ? 2 : 0;
      const dBob = (typing && state.dialogue.who === "dasha") ? talkBob : 0;
      const mBob = (typing && state.dialogue.who === "misha") ? talkBob : 0;
      window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dy - dBob, sc, 0, season, false, "right", { t });
      window.PixelSprites.drawCharacter(ctx, "misha", mishaX, dy - mBob, sc, 0, season, false, "left", { t });
    } else if (dir === "left" || dir === "right") {
      const lead = dir === "right" ? 1 : -1;
      const sep = 14;
      const mishaX = Math.round((px - 8 * sc + lead * sep) / 2) * 2;
      const dashaX = Math.round((px - 8 * sc - lead * sep) / 2) * 2;
      window.PixelSprites.drawCharacter(ctx, "misha", mishaX, dy - 2, sc, mishaFrame, season, false, dir);
      window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dy + 2, sc, p.frame, season, false, dir);
    } else if (isDiagDir(dir)) {
      const leadX = isRightDir(dir) ? 1 : -1;
      const leadY = isDownDir(dir) ? 1 : -1;
      const sepX = forceIndoor ? Math.round(6 * sc) : 14;
      const sepY = forceIndoor ? 4 : 3;
      const mishaX = Math.round((px - 8 * sc + leadX * sepX) / 2) * 2;
      const dashaX = Math.round((px - 8 * sc - leadX * sepX) / 2) * 2;
      const mishaY = dy + leadY * sepY;
      const dashaY = dy - leadY * sepY;
      if (dashaY <= mishaY) {
        window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dashaY, sc, p.frame, season, false, dir);
        window.PixelSprites.drawCharacter(ctx, "misha", mishaX, mishaY, sc, mishaFrame, season, false, dir);
      } else {
        window.PixelSprites.drawCharacter(ctx, "misha", mishaX, mishaY, sc, mishaFrame, season, false, dir);
        window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dashaY, sc, p.frame, season, false, dir);
      }
    } else {
      const is32 = !window.PixelSprites || !window.PixelSprites.getCharRes || window.PixelSprites.getCharRes() === "32";
      const dOff = forceIndoor ? 14 * sc : (is32 ? 32 : 28);
      const mOff = forceIndoor ? 2 * sc : (is32 ? 0 : 4);
      const dashaX = Math.round((px - dOff) / 2) * 2;
      const mishaX = Math.round((px - mOff) / 2) * 2;
      window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dy, sc, p.frame, season, false, dir);
      window.PixelSprites.drawCharacter(ctx, "misha", mishaX, dy, sc, mishaFrame, season, false, dir);
    }
    if (state.carryingTreat && window.PixelSprites.drawHeldTreat && !isUpDir(dir)) {
      window.PixelSprites.drawHeldTreat(ctx, px - 20, dy + 34, 2, state.carryingTreat, t);
      if (state.carryingTreat === "coffee" || state.carryingTreat === "croissant") {
        window.PixelSprites.drawHeldTreat(ctx, px + 18, dy + 34, 2, state.carryingTreat, t);
      }
    }
    window.PixelSprites.drawPixelHeart(ctx, px - 6, dy - 10 + Math.round(Math.sin(t * 4)) * 2, forceIndoor ? 1.5 : 2, "#ff4d6d", "#ffd0d9");

    // Пиксельный пар изо рта на морозе!
    if (winter && !isUpDir(dir)) {
      const breath = (t * 0.55) % 1;
      if (breath < 0.45) {
        const a = (1 - breath / 0.45) * 0.6;
        const dSign = isLeftDir(dir) ? -1 : 1;
        ctx.fillStyle = `rgba(240, 248, 255, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round((px + dSign * (8 + breath * 14)) / 2) * 2, Math.round((dy + 14 - breath * 12) / 2) * 2, 4, 4);
        ctx.fillRect(Math.round((px - 10 + dSign * (4 + breath * 12)) / 2) * 2, Math.round((dy + 16 - breath * 10) / 2) * 2, 4, 2);
      }
    }
  }

  function drawCoupleReflection(ctx, cx, bottomY, mx, my, mw, mh, t) {
    const S = window.PixelSprites;
    if (!S || !S.drawCharacter) return;
    const sc = 2.2;
    const nowT = typeof t === "number" ? t : 0;
    // 1. Живое отражение тренировки с гирей: жёстко привязано к координатам упражнения (Миша 686 со скрытыми боковыми руками = строго 2 руки!, Даша 732, лаймовая гиря)
    if (state.gymLive && state.gymLive.gameId === "kettlebell" && (typeof mx !== "number" || mx < 900)) {
      const L = Math.max(0, Math.min(1, state.gymLive.lift || 0));
      const dip = Math.round((1 - L) * 2);
      const cheer = L > 0.35 ? -Math.round(Math.abs(Math.sin(nowT * 10)) * 3) : 0;
      const mX = Math.round((686 - 8 * sc) / 2) * 2;
      const dX = Math.round((732 - 8 * sc) / 2) * 2;
      const dy = Math.round((bottomY - 23 * sc) / 2) * 2;
      S.drawCharacter(ctx, "misha", mX, dy + dip, sc, 0, "summer", false, "down", { t: nowT, maskArms: "both" });
      S.drawCharacter(ctx, "dasha", dX, dy + cheer, sc, L > 0.5 ? 1 : 0, "summer", false, "left", { t: nowT });
      // Округлая лаймово-зелёная гиря с дужкой (#66b820 / #98eb49) + 2 руки Миши на дужке (строго 2 руки в отражении!)
      const kx = 686;
      const ky = Math.round(bottomY - 12 - L * 18);
      const shY = Math.round(bottomY - 24 + dip);
      const drawReflArm = (sx0, ex0) => {
        const steps = 6;
        for (let st = 0; st <= steps; st++) {
          const u = st / steps;
          const ax = Math.round(sx0 + (ex0 - sx0) * u);
          const ay = Math.round(shY + ((ky - 6) - shY) * u);
          ctx.fillStyle = "#1e1622";
          ctx.fillRect(ax - 2, ay - 1, 5, 4);
          ctx.fillStyle = st <= 1 ? "#222125" : "#f3c5a2";
          ctx.fillRect(ax - 1, ay, 3, 2);
        }
      };
      drawReflArm(kx - 9, kx - 3);
      drawReflArm(kx + 8, kx + 3);
      ctx.fillStyle = "#203d0c";
      ctx.fillRect(kx - 5, ky - 8, 10, 6);
      ctx.fillStyle = "#aebad1";
      ctx.fillRect(kx - 4, ky - 7, 8, 4);
      ctx.fillStyle = "#232836";
      ctx.fillRect(kx - 2, ky - 5, 4, 2);
      ctx.fillStyle = "#23470e";
      ctx.fillRect(kx - 5, ky - 2, 10, 8);
      ctx.fillRect(kx - 6, ky, 12, 5);
      ctx.fillStyle = "#66b820";
      ctx.fillRect(kx - 4, ky - 1, 8, 6);
      ctx.fillRect(kx - 5, ky, 10, 4);
      ctx.fillStyle = "#98eb49";
      ctx.fillRect(kx - 3, ky, 4, 3);
      ctx.fillStyle = "#f0ffd6";
      ctx.fillRect(kx - 3, ky, 2, 1);
      // Кисти Миши на дужке гири в отражении
      ctx.fillStyle = "#1e1622";
      ctx.fillRect(kx - 5, ky - 8, 4, 4);
      ctx.fillRect(kx + 1, ky - 8, 4, 4);
      ctx.fillStyle = "#f5c4a1";
      ctx.fillRect(kx - 4, ky - 7, 2, 2);
      ctx.fillRect(kx + 2, ky - 7, 2, 2);
      return;
    }
    // 2. Живое отражение парной растяжки/танца в зеркале студии — точно в фазе по t и с сохранением профиля!
    if (state.worldPose && state.worldPose.kind === "gym_studio_stretch" && typeof mx === "number" && mx > 900) {
      const sway = Math.round(Math.sin(nowT * 3.1) * 3);
      const lift = Math.round(Math.abs(Math.sin(nowT * 3.1)) * 2);
      const dy = Math.round((bottomY - 23 * sc) / 2) * 2 - lift;
      S.drawCharacter(ctx, "dasha", Math.round((1036 + sway - 8 * sc) / 2) * 2, dy, sc, 0, "summer", false, "right", { t: nowT });
      S.drawCharacter(ctx, "misha", Math.round((1094 - sway - 8 * sc) / 2) * 2, dy, sc, 0, "summer", false, "left", { t: nowT });
      return;
    }
    if (state.gymLive || state.worldPose) return;
    // 3. Обычное отражение прогуливающейся пары (сохраняет реальные позиции X на полу, без лево/право свапа!)
    const p = state.player;
    const REFL_DIR = {
      up: "down", down: "up", left: "left", right: "right",
      up_left: "down_left", down_left: "up_left",
      up_right: "down_right", down_right: "up_right",
    };
    const reflDir = REFL_DIR[p.dir] || p.dir || "down";
    const mishaFrame = p.frame === 0 ? 0 : (p.frame === 1 ? 3 : p.frame === 3 ? 1 : p.frame);
    const dy = Math.round((bottomY - 23 * sc) / 2) * 2;
    if (p.dir === "left" || p.dir === "right") {
      const lead = p.dir === "right" ? 1 : -1;
      const sep = 14;
      const mishaX = Math.round((cx - 8 * sc + lead * sep) / 2) * 2;
      const dashaX = Math.round((cx - 8 * sc - lead * sep) / 2) * 2;
      S.drawCharacter(ctx, "misha", mishaX, dy - 1, sc, mishaFrame, false, false, reflDir);
      S.drawCharacter(ctx, "dasha", dashaX, dy + 1, sc, p.frame, false, false, reflDir);
    } else if (isDiagDir(p.dir)) {
      const leadX = isRightDir(p.dir) ? 1 : -1;
      const sepX = Math.round(6 * sc);
      const mishaX = Math.round((cx - 8 * sc + leadX * sepX) / 2) * 2;
      const dashaX = Math.round((cx - 8 * sc - leadX * sepX) / 2) * 2;
      S.drawCharacter(ctx, "dasha", dashaX, dy, sc, p.frame, false, false, reflDir);
      S.drawCharacter(ctx, "misha", mishaX, dy, sc, mishaFrame, false, false, reflDir);
    } else {
      const dashaX = Math.round((cx - 14 * sc) / 2) * 2;
      const mishaX = Math.round((cx - 2 * sc) / 2) * 2;
      S.drawCharacter(ctx, "dasha", dashaX, dy, sc, p.frame, false, false, reflDir);
      S.drawCharacter(ctx, "misha", mishaX, dy, sc, mishaFrame, false, false, reflDir);
    }
  }

  /* ==========================================================================
     БЕСШОВНЫЙ ШКОЛЬНЫЙ СЦЕНАРИЙ ПРЯМО В КАБИНЕТЕ (БЕЗ ОТДЕЛЬНЫХ ОКОН!)
     Акт 1: Урок (передай записки за партой!) -> Кат-сцена -> Акт 2: Босс КОРОЛЁВА!
     ========================================================================== */
  function sqTone(freq, dur, type, vol, slideTo) {
    // 0 синтетических 8-битных осцилляторов - только живые органичные фоли-звуки!
    if (!ambientMusic.on) return;
    if (freq >= 400) Sfx.foley("clink", 0.13);
    else if (slideTo && slideTo > freq) Sfx.foley("whoosh", 0.13);
    else Sfx.foley("punch", 0.14);
  }

  function sqGunshotSfx(isUlt) {
    if (!ambientMusic.on) return;
    Sfx.foley("punch", isUlt ? 0.20 : 0.14);
  }

  function startSchoolScenario(startAt) {
    state.schoolQuestPlayed = true;
    window.__schoolPoopTrophy = null;
    const isBoss = startAt !== "lesson";
    const sq = {
      stage: isBoss ? "boss_fight" : "lesson_notes",
      timer: 0,

      // Акт 1: Записки на уроке прямо за вашей партой (712, 468)
      noteProg: 0,
      noteFly: 0,
      teacherState: "write", // write | warn | look
      teacherTimer: 2.0,

      // Акт 2: Битва с боссом КОРОЛЁВОЙ прямо на паркете кабинета!
      bossHp: 110,
      bossMaxHp: 110,
      bossX: 640,
      bossY: 206,
      bossTargetX: 640,
      bossState: "idle",
      bossTimer: 0.9,
      phase2: false,
      hurtFlash: 0,
      damageFlash: 0,
      phase2Flash: 0,
      lastAttack: "",
      pendingAttack: null,
      quote: isBoss ? "К ДОСКЕ, ЖИВО!!" : "Тишина в классе! Пишем конспект!",

      hp: 6,
      maxHp: 6,
      invuln: 0.85,
      dashTimer: 0,
      dashCd: 0,
      dashVx: 0,
      dashVy: 0,
      shootCd: 0,
      ult: 0,
      ultFlash: 0,
      combo: 0,
      gunRecoil: 0,
      muzzleFlash: 0,
      muzzleX: 640,
      muzzleY: 400,
      gunAngle: -Math.PI / 2,
      shells: [], // вылетающие латунные гильзы!
      smokes: [], // дымок из ствола!
      bloodDrops: [], // летящие пиксельные капли крови при попаданиях по Королёвой!
      bloodSplatters: [], // стойкие алые кляксы на паркете кабинета!
      hitSparks: [], // пиксельные искры при попадании по паре!

      // Комичный финал поражения Королёвой (~4.2s)
      defeatTimer: 0,
      defeatDur: 4.2,
      poopPile: null,
      poopDrops: [],
      nextPoopDropT: 1.7,
      bossFled: false,

      enemyBullets: [],
      lasers: [],
      shockwaves: [],
      playerShots: [],
      pickups: [],
      pickupTimer: 4.5,
      trails: [],
      floats: [],
    };

    state.schoolQuest = sq;
    window.__schoolQuest = sq;

    if (isBoss) {
      // Мягкая страховка входа в арену класса [396..900, 264..482] без софтлока в дверях
      state.player.x = Math.max(396, Math.min(900, state.player.x));
      state.player.y = Math.max(264, Math.min(482, state.player.y));
      state.player.target = null;
      state.player.path = [];
      state.player.dir = "up";
      sqTone(180, 0.22, "sawtooth", 0.06, 95);
    } else {
      // Садимся вместе за последнюю парту «Камчатка»!
      state.player.x = 712;
      state.player.y = 468;
      state.player.dir = "up";
      setSpeech("Пока учитель пишет, передавай записки! Жми пробел или кнопку действия.", 4, "dasha", "happy");
    }
    updateQuestPill();
    syncSchoolScenarioHud();
  }

  function stopSchoolScenario() {
    state.schoolQuest = null;
    window.__schoolQuest = null;
    const hud = $("school-scenario-hud");
    if (hud) hud.classList.add("hidden");
    const dash = $("btn-boss-dash");
    if (dash) dash.classList.add("hidden");
    const act = $("btn-map-action");
    if (act) act.classList.remove("is-boss-ult-ready");
    if ($("action-icon")) $("action-icon").innerHTML = pxIconHtml("heart");
  }

  function syncSchoolScenarioHud() {
    const sq = state.schoolQuest;
    const hud = $("school-scenario-hud");
    const dash = $("btn-boss-dash");
    const act = $("btn-map-action");
    const actIcon = $("action-icon");
    const actLabel = $("action-label");
    if (!sq || !hud) return;

    hud.classList.remove("hidden");
    const isBoss = sq.stage === "boss_intro" || sq.stage === "boss_fight" || sq.stage === "boss_defeated" || sq.stage === "boss_lost";
    hud.classList.toggle("is-boss", isBoss);
    hud.classList.toggle("is-phase2", !!sq.phase2);

    if (sq.stage === "lesson_notes") {
      $("ss-title").textContent = "Урок: передай записки";
      $("ss-hearts").textContent = `${Math.floor(sq.noteProg)}%`;
      $("ss-bar-fill").style.width = `${Math.min(100, sq.noteProg)}%`;
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = sq.quote;
      $("ss-ult").textContent = sq.teacherState === "look" ? "Стоп" : sq.teacherState === "warn" ? "Осторожно" : "Передать";
      if (dash) dash.classList.add("hidden");
      if (act) { act.classList.add("is-ready"); act.classList.remove("is-boss-ult-ready"); }
      if (actIcon) actIcon.innerHTML = pxIconHtml("heart");
      if (actLabel) actLabel.textContent = "Записка";
    } else if (sq.stage === "boss_intro") {
      $("ss-title").innerHTML = `${pxIconHtml("crown")} Королёва входит в класс`;
      $("ss-hearts").innerHTML = pxHeartsHtml(5, 5);
      $("ss-bar-fill").style.width = "100%";
      $("ss-bar-mid").classList.remove("hidden");
      $("ss-quote").textContent = sq.quote;
      $("ss-ult").textContent = "Приготовься";
      if (dash) dash.classList.add("hidden");
      if (actIcon) actIcon.innerHTML = pxIconHtml("crown");
      if (actLabel) actLabel.textContent = "В бой";
    } else if (sq.stage === "boss_fight") {
      const pct = Math.max(0, Math.ceil((sq.bossHp / sq.bossMaxHp) * 100));
      $("ss-title").innerHTML = `${pxIconHtml("crown")} ${sq.phase2 ? "Королёва, фаза 2" : "Босс: Королёва"}`;
      $("ss-hearts").innerHTML = pxHeartsHtml(sq.hp, sq.maxHp);
      $("ss-bar-fill").style.width = `${pct}%`;
      $("ss-bar-mid").classList.remove("hidden");
      $("ss-quote").textContent = `Королёва: «${sq.quote}»`;
      $("ss-ult").textContent = sq.ult >= 100 ? "Залп готов" : `${Math.floor(sq.ult)}%`;
      if (dash) dash.classList.remove("hidden");
      if (act) {
        act.classList.add("is-ready");
        act.classList.toggle("is-boss-ult-ready", sq.ult >= 100);
      }
      if (actIcon) actIcon.innerHTML = pxIconHtml(sq.ult >= 100 ? "crown" : "arrow_right");
      if (actLabel) actLabel.textContent = sq.ult >= 100 ? "Залп" : "Бросок";
    } else if (sq.stage === "boss_defeated") {
      $("ss-title").innerHTML = `${pxIconHtml("crown")} Королёва повержена · 5 автоматом!`;
      $("ss-hearts").innerHTML = pxHeartsHtml(sq.hp, sq.maxHp);
      $("ss-bar-fill").style.width = "0%";
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = `Королёва: «${sq.quote}»`;
      $("ss-ult").textContent = "Победа!";
      if (dash) dash.classList.add("hidden");
      if (act) { act.classList.remove("is-boss-ult-ready"); }
      if (actIcon) actIcon.innerHTML = pxIconHtml("crown");
      if (actLabel) actLabel.textContent = "Победа";
    } else if (sq.stage === "boss_lost") {
      $("ss-title").textContent = "Пересдача, попробуй ещё раз";
      $("ss-hearts").innerHTML = pxHeartsHtml(0, 5);
      $("ss-bar-fill").style.width = `${Math.ceil((sq.bossHp / sq.bossMaxHp) * 100)}%`;
      $("ss-quote").textContent = "Королёва: «Пересдача прямо сейчас»";
      $("ss-ult").textContent = "Реванш";
      if (dash) dash.classList.add("hidden");
      if (act) { act.classList.add("is-ready"); act.classList.remove("is-boss-ult-ready"); }
      if (actIcon) actIcon.innerHTML = pxIconHtml("arrow_right");
      if (actLabel) actLabel.textContent = "Реванш";
    }
  }

  function schoolScenarioDash() {
    const sq = state.schoolQuest;
    if (!sq || sq.stage !== "boss_fight" || sq.dashCd > 0) return;
    let dx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let dy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    if (state.joyVec) {
      dx += state.joyVec.x;
      dy += state.joyVec.y;
    }
    if (Math.hypot(dx, dy) < 0.08) dx = state.player.x > 640 ? -1 : 1;
    const len = Math.hypot(dx, dy) || 1;
    sq.dashVx = (dx / len) * 520;
    sq.dashVy = (dy / len) * 420;
    sq.dashTimer = 0.22;
    sq.dashCd = 0.65;
    sq.invuln = Math.max(sq.invuln, 0.28);
    sqTone(220, 0.08, "triangle", 0.06, 480);
  }

  function schoolScenarioAction() {
    const sq = state.schoolQuest;
    if (!sq) return;

    if (sq.stage === "boss_lost") {
      startSchoolScenario("boss");
      return;
    }

    if (sq.stage === "lesson_notes") {
      if (sq.teacherState === "look") {
        // Спалили с запиской!
        sq.noteProg = Math.max(0, sq.noteProg - 16);
        sq.quote = "ЭЙ НА КАМЧАТКЕ! ПОЛОЖИЛИ ЗАПИСКУ!!";
        sqTone(140, 0.16, "sawtooth", 0.06, 90);
        sq.floats.push({ x: 712, y: 420, text: "СПАЛИЛИ! -16%", color: "#ff4d6d", life: 0.9 });
      } else {
        sq.noteProg = Math.min(100, sq.noteProg + 14);
        sq.noteFly = 1;
        sqTone(340, 0.07, "square", 0.045, 520);
        sq.floats.push({ x: 712, y: 420, text: " ЗАПИСКА!", color: "#ffe07d", life: 0.75 });
        for (let i = 0; i < 6; i++) {
          state.mapSparks.push({
            x: 712, y: 432,
            vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 50,
            col: i % 2 ? "#ff4d6d" : "#ffe07d", life: 0.55,
          });
        }
        if (sq.noteProg >= 100) {
          // Урок пройден - засчитываем сюжет февраля!
          state.story.febLesson = true;
          saveStory();
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          // БЕСШОВНЫЙ ПЕРЕХОД В АКТ 2: ПОЯВЛЕНИЕ БОССА КОРОЛЁВОЙ!
          sq.stage = "boss_intro";
          sq.timer = 2.2;
          sq.quote = "ЭТО ЧТО ЗА ЗАПИСКИ?! ЗВОНОК ДЛЯ УЧИТЕЛЯ!!";
          state.player.dir = "up";
          sqTone(170, 0.25, "sawtooth", 0.07, 90);
          setTimeout(() => sqTone(130, 0.3, "sawtooth", 0.07, 70), 180);
          sq.floats.push({ x: 640, y: 180, text: " БОСС: КОРОЛЁВА!", color: "#ff4d6d", life: 1.8 });
        }
      }
      syncSchoolScenarioHud();
      return;
    }

    if (sq.stage === "boss_fight") {
      const targetX = sq.bossX;
      const targetY = sq.bossY - 34;
      const gunStartX = state.player.x;
      const gunStartY = state.player.y - 24;
      const ang = Math.atan2(targetY - gunStartY, targetX - gunStartX);
      sq.gunAngle = ang;

      if (sq.ult >= 100) {
        // МОЩНЫЙ ДВОЙНОЙ ПИСТОЛЕТНЫЙ ЗАЛП С АВТОНАВОДКОЙ!
        sq.ult = 0;
        sq.ultFlash = 0.5;
        state.camShake = Math.max(state.camShake, 7);
        state.hitstop = 0.045;
        sq.gunRecoil = 6;
        sq.muzzleFlash = 0.14;
        sq.muzzleX = gunStartX + Math.cos(ang) * 18;
        sq.muzzleY = gunStartY + Math.sin(ang) * 18;
        sq.enemyBullets = [];
        sq.lasers = [];
        sqGunshotSfx(true);
        sq.floats.push({ x: state.player.x, y: state.player.y - 46, text: " ДВОЙНОЙ ЗАЛП!", color: "#ffe066", life: 1.1 });
        for (let i = -2; i <= 2; i++) {
          const a = ang + i * 0.11;
          sq.playerShots.push({
            x: gunStartX + Math.cos(ang) * 14 + i * 6,
            y: gunStartY + Math.sin(ang) * 14,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            dmg: 7,
            isUlt: true,
            homing: true,
          });
          // Вылетающие гильзы и дым!
          sq.shells.push({ x: gunStartX + i * 4, y: gunStartY, vx: (Math.random() > 0.5 ? 1 : -1) * (50 + Math.random() * 50), vy: -80 - Math.random() * 40, floorY: state.player.y + 4, life: 0.7 });
        }
        syncSchoolScenarioHud();
        return;
      }
      if (sq.shootCd > 0) return;
      sq.shootCd = 0.19;
      sq.gunRecoil = 4;
      sq.muzzleFlash = 0.08;
      // Стреляют оба по очереди (Миша справа, Даша слева) - 100% АВТОНАВОДКА прямо в Королёву!
      const side = (sq.combo++ % 2 === 0) ? 14 : -14;
      const sx = state.player.x + side;
      const sy = state.player.y - 22;
      const shotAng = Math.atan2(targetY - sy, targetX - sx);
      sq.muzzleX = sx + Math.cos(shotAng) * 16;
      sq.muzzleY = sy + Math.sin(shotAng) * 16;
      sq.playerShots.push({
        x: sq.muzzleX,
        y: sq.muzzleY,
        vx: Math.cos(shotAng) * 540,
        vy: Math.sin(shotAng) * 540,
        dmg: sq.bossState === "vulnerable" ? 10 : 6,
        isUlt: false,
        homing: true,
      });
      // Вылетающая латунная гильза + дымок из ствола!
      sq.shells.push({
        x: sx,
        y: sy,
        vx: (side > 0 ? 1 : -1) * (55 + Math.random() * 35),
        vy: -75 - Math.random() * 35,
        floorY: state.player.y + 4,
        life: 0.65,
      });
      sq.smokes.push({
        x: sq.muzzleX,
        y: sq.muzzleY,
        vx: (Math.random() - 0.5) * 18,
        vy: -24 - Math.random() * 16,
        life: 0.32,
      });
      sqGunshotSfx(false);
    }
  }

  function updateSchoolScenario(dt) {
    // Без скриптов и телепортов: зашли в класс - Королёва сразу вступает в бой!
    if (!state.schoolQuest) {
      window.__korolevaDefeated = state.gymDone.has("koroleva_boss");
      if (!state.gymDone.has("koroleva_boss") && state.player.x >= 396) {
        startSchoolScenario("boss");
      }
      return;
    }

    const sq = state.schoolQuest;
    for (let i = sq.floats.length - 1; i >= 0; i--) {
      sq.floats[i].y -= 34 * dt;
      sq.floats[i].life -= dt;
      if (sq.floats[i].life <= 0) sq.floats.splice(i, 1);
    }

    /* ----- АКТ 1: ЗАПИСКИ НА УРОКЕ ----- */
    if (sq.stage === "lesson_notes") {
      sq.noteFly = Math.max(0, sq.noteFly - dt * 3.2);
      sq.teacherTimer -= dt;
      if (sq.teacherTimer <= 0) {
        if (sq.teacherState === "write") {
          sq.teacherState = "warn";
          sq.teacherTimer = 0.68;
          sq.quote = " Внимание, оборачивается...";
          sqTone(220, 0.06, "triangle", 0.05, 160);
        } else if (sq.teacherState === "warn") {
          sq.teacherState = "look";
          sq.teacherTimer = 1.2 + Math.random() * 0.55;
          sq.quote = " НЕ ШЕВЕЛИСЬ! СМОТРИТ НА КАМЧАТКУ!";
        } else {
          sq.teacherState = "write";
          sq.teacherTimer = 1.6 + Math.random() * 1.0;
          sq.quote = "Пишет на доске - передавай записки! ";
        }
        syncSchoolScenarioHud();
      }
      return;
    }

    /* ----- ПЕРЕХОДНАЯ КАТ-СЦЕНА К БОССУ ----- */
    if (sq.stage === "boss_intro") {
      sq.timer -= dt;
      if (sq.timer <= 0) {
        sq.stage = "boss_fight";
        state.player.x = Math.max(396, Math.min(900, state.player.x));
        state.player.y = Math.max(264, Math.min(482, state.player.y));
        sq.bossTimer = 0.85;
        sq.quote = "А ГОЛОВУ ТЫ ДОМА НЕ ЗАБЫЛ?!";
        syncSchoolScenarioHud();
      }
      return;
    }

    // Физика пиксельных капель крови (оставляют стойкие алые кляксы на паркете кабинета!) и искр попадания
    for (let i = sq.bloodDrops.length - 1; i >= 0; i--) {
      const bd = sq.bloodDrops[i];
      bd.x += bd.vx * dt;
      bd.y += bd.vy * dt;
      bd.vy += 410 * dt;
      bd.life -= dt;
      if (bd.y >= bd.floorY || bd.life <= 0) {
        if (bd.x >= 366 && bd.x <= 924 && bd.floorY >= 146 && bd.floorY <= 512) {
          if (sq.bloodSplatters.length < 64) {
            sq.bloodSplatters.push({
              x: Math.round(bd.x / 2) * 2,
              y: Math.round(bd.floorY / 2) * 2,
              r: bd.big ? 6 : 4,
              col: bd.col || "#b5122b",
              dotX: (sq.bloodSplatters.length % 2 === 0 ? 1 : -1) * 4,
            });
          }
        }
        sq.bloodDrops.splice(i, 1);
      }
    }
    for (let i = sq.hitSparks.length - 1; i >= 0; i--) {
      const hs = sq.hitSparks[i];
      hs.x += hs.vx * dt;
      hs.y += hs.vy * dt;
      hs.life -= dt;
      if (hs.life <= 0) sq.hitSparks.splice(i, 1);
    }
    sq.damageFlash = Math.max(0, sq.damageFlash - dt * 2.6);
    sq.phase2Flash = Math.max(0, sq.phase2Flash - dt * 1.8);

    /* ----- КОМИЧНАЯ СЦЕНА ПОРАЖЕНИЯ КОРОЛЁВОЙ (~4.2s) ----- */
    if (sq.stage === "boss_defeated") {
      sq.defeatTimer += dt;
      sq.hurtFlash = sq.defeatTimer < 1.35 ? ((Math.floor(sq.defeatTimer * 18) % 2 === 0) ? 0.1 : 0) : 0;
      for (let i = sq.shells.length - 1; i >= 0; i--) {
        const sh = sq.shells[i];
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vy += 320 * dt;
        if (sh.y > sh.floorY) { sh.y = sh.floorY; sh.vy *= -0.35; sh.vx *= 0.6; }
        sh.life -= dt;
        if (sh.life <= 0) sq.shells.splice(i, 1);
      }
      for (let i = sq.smokes.length - 1; i >= 0; i--) {
        const sm = sq.smokes[i];
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.life -= dt;
        if (sm.life <= 0) sq.smokes.splice(i, 1);
      }
      for (let i = sq.shockwaves.length - 1; i >= 0; i--) {
        const sw = sq.shockwaves[i];
        sw.r += 245 * dt;
        if (sw.r > sw.maxR) sq.shockwaves.splice(i, 1);
      }
      if (sq.defeatTimer >= 1.35 && !sq.bossFled) {
        // Панический бег Королёвой в сторону угла / двери коридора (x -> 352, y -> 252) с маленькими капельками по пути!
        const toDoorX = 352 - sq.bossX;
        const toDoorY = 252 - sq.bossY;
        const dist = Math.hypot(toDoorX, toDoorY);
        if (dist > 8) {
          const runSpd = 185;
          sq.bossX += (toDoorX / dist) * runSpd * dt;
          sq.bossY += (toDoorY / dist) * runSpd * dt;
          if (sq.defeatTimer >= sq.nextPoopDropT && sq.poopDrops.length < 4 && sq.bossX > 384) {
            sq.nextPoopDropT += 0.56;
            sq.poopDrops.push({
              x: Math.round(sq.bossX / 2) * 2,
              y: Math.round((sq.bossY + 2) / 2) * 2,
            });
            Sfx.foley("punch", 0.11);
          }
        } else {
          sq.bossFled = true;
        }
      }
      if (sq.defeatTimer >= sq.defeatDur) {
        stopSchoolScenario();
        if (!canWalkTo(state.player.x, state.player.y)) {
          state.player.x = 618;
          state.player.y = 320;
        }
        state.player.target = null;
        updateInteriorHud();
        unlockAchievement("boss_win", "Гроза Королёвой");
        updateQuestPill();
        setSpeech("Ахахах, сбежала из класса! Ставит 5 автоматом — можем идти на 30-ку!", 5.2, "misha", "happy");
      }
      return;
    }

    if (sq.stage !== "boss_fight") return;

    /* ----- АКТ 2: ИМПРОВИЗИРОВАННЫЙ БОЙ С БОССОМ КОРОЛЁВОЙ ПРЯМО В КАБИНЕТЕ ----- */
    sq.hurtFlash = Math.max(0, sq.hurtFlash - dt);
    sq.invuln = Math.max(0, sq.invuln - dt);
    sq.dashCd = Math.max(0, sq.dashCd - dt);
    sq.shootCd = Math.max(0, sq.shootCd - dt);
    sq.ultFlash = Math.max(0, sq.ultFlash - dt);
    sq.gunRecoil = Math.max(0, sq.gunRecoil - dt * 28);
    sq.muzzleFlash = Math.max(0, sq.muzzleFlash - dt);
    sq.gunAngle = Math.atan2((sq.bossY - 34) - (state.player.y - 24), sq.bossX - state.player.x);

    // Физика вылетающих гильз и дымка от выстрелов
    for (let i = sq.shells.length - 1; i >= 0; i--) {
      const sh = sq.shells[i];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 320 * dt;
      if (sh.y > sh.floorY) { sh.y = sh.floorY; sh.vy *= -0.35; sh.vx *= 0.6; }
      sh.life -= dt;
      if (sh.life <= 0) sq.shells.splice(i, 1);
    }
    for (let i = sq.smokes.length - 1; i >= 0; i--) {
      const sm = sq.smokes[i];
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.life -= dt;
      if (sm.life <= 0) sq.smokes.splice(i, 1);
    }

    // Рывок игрока
    if (sq.dashTimer > 0) {
      sq.dashTimer -= dt;
      const nx = state.player.x + sq.dashVx * dt;
      const ny = state.player.y + sq.dashVy * dt;
      if (canWalkTo(nx, state.player.y)) state.player.x = nx;
      if (canWalkTo(state.player.x, ny)) state.player.y = ny;
      sq.trails.push({ x: state.player.x, y: state.player.y, life: 0.2 });
    }
    for (let i = sq.trails.length - 1; i >= 0; i--) {
      sq.trails[i].life -= dt;
      if (sq.trails[i].life <= 0) sq.trails.splice(i, 1);
    }

    // Движение и нескриптовый ИИ Королёвой вдоль доски
    sq.bossX += (sq.bossTargetX - sq.bossX) * Math.min(1, dt * (sq.phase2 ? 4.4 : 2.8));
    sq.bossTimer -= dt;
    if (sq.bossTimer <= 0) {
      if (sq.bossState === "idle" || sq.bossState === "vulnerable") {
        const pool = sq.phase2
          ? ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave", "bouncing_chalk"]
          : ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave"];
        const cands = pool.filter((a) => a !== sq.lastAttack);
        const chosen = cands[Math.floor(Math.random() * cands.length)];
        sq.lastAttack = chosen;
        sq.pendingAttack = chosen;
        sq.bossState = "windup";
        sq.bossTimer = sq.phase2 ? 0.48 : 0.65;
        sq.bossTargetX = Math.max(430, Math.min(860, state.player.x + (Math.random() - 0.5) * 200));
        if (chosen === "aimed_twos") sq.quote = "ЛОВИ ДВОЙКИ В ДНЕВНИК!";
        else if (chosen === "pointer_laser") sq.quote = "К ДОСКЕ, ЖИВО!";
        else if (chosen === "pop_quiz_rain") sq.quote = "ВНЕЗАПНАЯ КОНТРОЛЬНАЯ!";
        else if (chosen === "bell_shockwave") sq.quote = "ЗВОНОК ДЛЯ УЧИТЕЛЯ!";
        else sq.quote = "МЕЛОМ ПО ПАРТАМ!";
        sqTone(260, 0.06, "triangle", 0.05, 180);
        syncSchoolScenarioHud();
      } else if (sq.bossState === "windup") {
        sq.bossState = "attack";
        const kind = sq.pendingAttack || "aimed_twos";
        if (kind === "aimed_twos") {
          const count = sq.phase2 ? 4 : 3;
          const base = Math.atan2(state.player.y - sq.bossY, state.player.x - sq.bossX);
          const spd = sq.phase2 ? 155 : 125;
          for (let i = 0; i < count; i++) {
            const off = (i - (count - 1) / 2) * 0.34;
            sq.enemyBullets.push({ x: sq.bossX, y: sq.bossY + 6, vx: Math.cos(base + off) * spd, vy: Math.sin(base + off) * spd, kind: "two", r: 10, bounces: 0 });
          }
          sq.bossTimer = sq.phase2 ? 1.15 : 1.45;
        } else if (kind === "pointer_laser") {
          sq.lasers.push({ x: state.player.x, w: 46, timer: 0.85, active: false, hitDone: false });
          if (sq.phase2) {
            const x2 = Math.max(420, Math.min(870, state.player.x + (state.player.x > 640 ? -130 : 130)));
            sq.lasers.push({ x: x2, w: 42, timer: 1.15, active: false, hitDone: false });
          }
          sq.bossTimer = 1.45;
        } else if (kind === "pop_quiz_rain") {
          const count = sq.phase2 ? 7 : 5;
          for (let i = 0; i < count; i++) {
            sq.enemyBullets.push({ x: 400 + Math.random() * 500, y: 140 - i * 42, vx: (Math.random() - 0.5) * 28, vy: 112 + Math.random() * 48, kind: "paper", r: 10, bounces: 0 });
          }
          sq.bossTimer = 1.55;
        } else if (kind === "bell_shockwave") {
          sq.shockwaves.push({ x: sq.bossX, y: sq.bossY, r: 22, maxR: 430, hitDone: false, epic: sq.phase2 });
          if (sq.phase2) {
            sq.shockwaves.push({ x: sq.bossX, y: sq.bossY, r: 6, maxR: 390, hitDone: true, visualOnly: true, epic: true });
          }
          sqTone(150, 0.2, "sawtooth", 0.06, 95);
          sq.floats.push({ x: state.player.x, y: state.player.y - 44, text: " ЖМИ SHIFT / РЫВОК!", color: "#72efdd", life: 0.9 });
          sq.bossTimer = 1.45;
        } else {
          for (let i = 0; i < 3; i++) {
            sq.enemyBullets.push({ x: sq.bossX + (i - 1) * 24, y: sq.bossY + 10, vx: (i % 2 ? 1 : -1) * (125 + Math.random() * 40), vy: 115 + Math.random() * 40, kind: "chalk", r: 9, bounces: 2 });
          }
          sq.bossTimer = 1.4;
        }
        sq.ult = Math.min(100, sq.ult + 10);
        syncSchoolScenarioHud();
      } else if (sq.bossState === "attack") {
        if (Math.random() < 0.28) {
          sq.bossState = "vulnerable";
          sq.bossTimer = 1.6;
          sq.quote = "ГДЕ МОЙ КРАСНЫЙ МАРКЕР?!";
          sq.floats.push({ x: sq.bossX, y: sq.bossY - 56, text: "УЯЗВИМА! x2!", color: "#7be088", life: 1.2 });
          syncSchoolScenarioHud();
        } else {
          sq.bossState = "idle";
          sq.bossTimer = sq.phase2 ? 0.35 + Math.random() * 0.35 : 0.55 + Math.random() * 0.45;
          sq.bossTargetX = 430 + Math.random() * 430;
        }
      }
    }

    // Случайные бонусы на полу класса (Кофе +1 / Шпаргалка +45% ульты)
    sq.pickupTimer -= dt;
    if (sq.pickupTimer <= 0 && sq.pickups.length < 1) {
      sq.pickupTimer = 5.5 + Math.random() * 3.0;
      const kind = sq.hp < sq.maxHp && Math.random() < 0.55 ? "coffee" : "cheat";
      sq.pickups.push({ x: 430 + Math.random() * 440, y: 310 + Math.random() * 150, kind, life: 7.5 });
    }
    for (let i = sq.pickups.length - 1; i >= 0; i--) {
      const pk = sq.pickups[i];
      pk.life -= dt;
      if (Math.hypot(pk.x - state.player.x, pk.y - state.player.y) < 34) {
        if (pk.kind === "coffee") {
          sq.hp = Math.min(sq.maxHp, sq.hp + 1);
          sq.floats.push({ x: pk.x, y: pk.y - 20, text: "+1  КОФЕ!", color: "#7be088", life: 1.0 });
        } else {
          sq.ult = Math.min(100, sq.ult + 45);
          sq.floats.push({ x: pk.x, y: pk.y - 20, text: "ШПАРГАЛКА +45%!", color: "#ffe066", life: 1.0 });
        }
        sqTone(660, 0.1, "square", 0.05, 990);
        sq.pickups.splice(i, 1);
        syncSchoolScenarioHud();
        continue;
      }
      if (pk.life <= 0) sq.pickups.splice(i, 1);
    }

    function hitPlayer() {
      if (sq.invuln > 0) return;
      sq.hp -= 1;
      sq.invuln = 1.35;
      state.camShake = Math.max(state.camShake, 8.5);
      state.damageVignette = 1;
      sq.damageFlash = Math.max(sq.damageFlash, 0.34);
      state.hitstop = 0.04;
      sqTone(140, 0.18, "sawtooth", 0.06, 85);
      sq.floats.push({ x: state.player.x, y: state.player.y - 36, text: "-1 ДВОЙКА!", color: "#ff4d6d", life: 0.95 });
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        sq.hitSparks.push({
          x: state.player.x,
          y: state.player.y - 20,
          vx: Math.cos(a) * (65 + (k % 3) * 28),
          vy: Math.sin(a) * (55 + (k % 2) * 24) - 18,
          col: k % 3 === 0 ? "#ffffff" : (k % 2 === 0 ? "#ffe066" : "#ff2a4b"),
          life: 0.32,
        });
      }
      if (sq.hp <= 0) {
        sq.hp = 4;
        sq.invuln = 1.2;
        sq.enemyBullets = [];
        sq.lasers = [];
        sq.shockwaves = [];
        sq.floats.push({ x: state.player.x, y: state.player.y - 44, text: "+4 НЕ СДАЁМСЯ!", color: "#7be088", life: 1.1 });
        setSpeech("Даша, держись - мы её сделаем!", 2.4, "misha", "battle");
      }
      syncSchoolScenarioHud();
    }

    // Выстрелы игрока (пули из пистолетов с 100% АВТОНАВОДКОЙ прямо в Королёву!)
    for (let i = sq.playerShots.length - 1; i >= 0; i--) {
      const s = sq.playerShots[i];
      if (s.homing) {
        const toAng = Math.atan2((sq.bossY - 34) - s.y, sq.bossX - s.x);
        const spd = Math.hypot(s.vx, s.vy) || 520;
        s.vx += (Math.cos(toAng) * spd - s.vx) * Math.min(1, dt * 10);
        s.vy += (Math.sin(toAng) * spd - s.vy) * Math.min(1, dt * 10);
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (Math.abs(s.x - sq.bossX) < 40 && Math.abs(s.y - (sq.bossY - 32)) < 46) {
        const crit = sq.bossState === "vulnerable" || s.isUlt;
        sq.bossHp = Math.max(0, sq.bossHp - s.dmg);
        sq.hurtFlash = 0.18;
        sq.damageFlash = Math.max(sq.damageFlash, crit ? 0.28 : 0.13);
        if (crit) {
          state.camShake = Math.max(state.camShake, 5.5);
          state.hitstop = Math.max(state.hitstop, 0.035);
        } else {
          state.camShake = Math.max(state.camShake, 2.2);
          state.hitstop = Math.max(state.hitstop, 0.014);
        }
        sq.ult = Math.min(100, sq.ult + (s.isUlt ? 0 : 10));
        sqTone(crit ? 820 : 520, 0.08, "square", 0.05, crit ? 1120 : 660);
        sq.floats.push({ x: sq.bossX + (Math.random() - 0.5) * 40, y: sq.bossY - 64, text: crit ? `КРИТ -${s.dmg}!` : `-${s.dmg}`, color: crit ? "#ffe066" : "#ff99ac", life: 0.85 });
        const dropCols = ["#e01e37", "#b5122b", "#8a0c20", "#ff3b5c"];
        const dropCount = crit ? 14 : 8;
        for (let k = 0; k < dropCount; k++) {
          const ang = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI * 0.5;
          const spdB = 55 + Math.random() * (crit ? 135 : 95);
          sq.bloodDrops.push({
            x: sq.bossX + (Math.random() - 0.5) * 20,
            y: sq.bossY - 26 + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spdB + (Math.random() - 0.5) * 45,
            vy: Math.sin(ang) * spdB - 24,
            floorY: Math.max(152, Math.min(496, sq.bossY + 2 + (Math.random() - 0.3) * 38)),
            col: dropCols[k % dropCols.length],
            big: crit && k % 3 === 0,
            life: 0.72,
          });
        }
        if (sq.bloodSplatters.length < 64) {
          sq.bloodSplatters.push({
            x: Math.round((sq.bossX + (Math.random() - 0.5) * 34) / 2) * 2,
            y: Math.round((sq.bossY + (Math.random() - 0.25) * 18) / 2) * 2,
            r: crit ? 6 : 4,
            col: crit ? "#c91632" : "#9e112a",
            dotX: crit ? 4 : 0,
          });
        }
        for (let k = 0; k < (crit ? 8 : 4); k++) {
          state.mapSparks.push({ x: sq.bossX, y: sq.bossY - 26, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 120 - 40, col: k % 2 ? "#ffe066" : "#ff4d6d", life: 0.55 });
        }
        sq.playerShots.splice(i, 1);

        if (sq.bossHp > 0 && sq.bossHp <= sq.bossMaxHp * 0.5 && !sq.phase2) {
          sq.phase2 = true;
          sq.phase2Flash = 0.68;
          sq.damageFlash = 0.36;
          state.camShake = Math.max(state.camShake, 12.5);
          state.hitstop = Math.max(state.hitstop, 0.055);
          sq.bossState = "windup";
          sq.bossTimer = 0.8;
          sq.pendingAttack = "bell_shockwave";
          sq.shockwaves.push({ x: sq.bossX, y: sq.bossY, r: 16, maxR: 460, hitDone: true, visualOnly: true, epic: true });
          sq.quote = "ДОСТАЁМ ДВОЙНЫЕ ЛИСТОЧКИ!!";
          sq.floats.push({ x: 640, y: 260, text: "ФАЗА 2: РАССВИРЕПЕЛА!", color: "#ff4d6d", life: 1.5 });
          sqTone(150, 0.25, "sawtooth", 0.07, 80);
        }

        if (sq.bossHp <= 0) {
          // ЭПИЧНЫЙ И КОМИЧНЫЙ ФИНАЛ ПОРАЖЕНИЯ КОРОЛЁВОЙ (~4.2s)!
          window.__korolevaDefeated = true;
          state.gymDone.add("school_bell");
          state.gymDone.add("koroleva_boss");
          state.story.febLesson = true;
          saveStory();
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          state.celebrateTimer = 2.6;
          state.camShake = 13;
          state.hitstop = 0.075;
          sq.damageFlash = 0.42;
          sq.stage = "boss_defeated";
          sq.defeatTimer = 0;
          sq.defeatDur = 4.2;
          sq.bossState = "hurt";
          sq.hurtFlash = 1.35;
          sq.enemyBullets = [];
          sq.lasers = [];
          sq.shockwaves = [
            { x: sq.bossX, y: sq.bossY, r: 14, maxR: 440, hitDone: true, visualOnly: true, epic: true },
          ];
          sq.playerShots = [];
          sq.quote = "ОЙ-ОЙ-ОЙ!! НЕЕЕТ!! Я ОБОСРАЛАСЬ!! СТАВЛЮ 5 АВТОМАТОМ!!";
          const poopX = Math.round(sq.bossX / 2) * 2;
          const poopY = Math.round((sq.bossY + 4) / 2) * 2;
          sq.poopPile = { x: poopX, y: poopY };
          sq.poopDrops = [];
          sq.nextPoopDropT = 1.65;
          window.__schoolPoopTrophy = {
            x: poopX,
            y: poopY,
            drops: sq.poopDrops,
            splatters: sq.bloodSplatters,
          };
          sq.floats.push({ x: poopX, y: poopY - 68, text: "ОЙ-ОЙ-ОЙ!! Я ОБОСРАЛАСЬ!!", color: "#ffe066", life: 2.5 });
          setSpeech("ОЙ-ОЙ-ОЙ!! НЕЕЕТ!! Я ОБОСРАЛАСЬ!! СТАВЛЮ 5 АВТОМАТОМ!!", 4.4, "koroleva", "defeated");
          sqTone(523, 0.14, "square", 0.06);
          setTimeout(() => sqTone(659, 0.14, "square", 0.06), 90);
          setTimeout(() => sqTone(784, 0.16, "square", 0.06), 180);
          setTimeout(() => sqTone(1046, 0.25, "square", 0.06), 270);
          for (let k = 0; k < 24; k++) {
            const ang = (Math.PI * 2 * k) / 24;
            state.mapSparks.push({
              x: poopX,
              y: poopY - 12,
              vx: Math.cos(ang) * (95 + (k % 3) * 24),
              vy: Math.sin(ang) * 75 - 48,
              col: ["#7d4e24", "#5c3818", "#ffe066", "#8ce84b"][k % 4],
              life: 0.95,
            });
          }
          syncSchoolScenarioHud();
          return;
        }
        syncSchoolScenarioHud();
        continue;
      }
      if (s.y < 120 || s.x < 360 || s.x > 940) sq.playerShots.splice(i, 1);
    }

    // Вражеские снаряды Королёвой
    for (let i = sq.enemyBullets.length - 1; i >= 0; i--) {
      const b = sq.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.bounces > 0 && (b.x < 385 || b.x > 915)) {
        b.vx = -b.vx;
        b.bounces -= 1;
      }
      if (Math.hypot(b.x - state.player.x, b.y - (state.player.y - 16)) < b.r + 16) {
        hitPlayer();
        sq.enemyBullets.splice(i, 1);
        continue;
      }
      if (b.y > 530 || b.x < 355 || b.x > 945) sq.enemyBullets.splice(i, 1);
    }

    // Удары указкой
    for (let i = sq.lasers.length - 1; i >= 0; i--) {
      const ls = sq.lasers[i];
      ls.timer -= dt;
      if (!ls.active && ls.timer <= 0) {
        ls.active = true;
        ls.timer = 0.28;
        sqTone(190, 0.1, "triangle", 0.06, 90);
      } else if (ls.active) {
        if (!ls.hitDone && Math.abs(state.player.x - ls.x) < ls.w * 0.5 + 14) {
          ls.hitDone = true;
          hitPlayer();
        }
        if (ls.timer <= 0) sq.lasers.splice(i, 1);
      }
    }

    // Звуковые волны звонка (более честная скорость, чтобы успевать нажать рывок!)
    for (let i = sq.shockwaves.length - 1; i >= 0; i--) {
      const sw = sq.shockwaves[i];
      sw.r += (sw.epic ? 245 : (sq.phase2 ? 210 : 175)) * dt;
      if (!sw.visualOnly) {
        const dist = Math.hypot(state.player.x - sw.x, state.player.y - sw.y);
        if (!sw.hitDone && Math.abs(dist - sw.r) < 14 && sq.dashTimer <= 0) {
          sw.hitDone = true;
          hitPlayer();
        }
      }
      if (sw.r > sw.maxR) sq.shockwaves.splice(i, 1);
    }
  }

  function drawSchoolScenarioWorld(ctx, t) {
    const sq = state.schoolQuest;
    if (!sq) return;

    // Красный оттенок ярости в Фазе 2!
    if (sq.phase2 && sq.stage !== "boss_defeated") {
      ctx.fillStyle = "rgba(180, 18, 42, 0.17)";
      ctx.fillRect(362, 136, 578, 384);
    }

    // Стойкие алые кляксы крови на деревянном паркете класса + комичная кучка и капельки Королёвой!
    if (window.PixelSprites && window.PixelSprites.drawSchoolVictoryTrophy) {
      window.PixelSprites.drawSchoolVictoryTrophy(ctx, {
        x: sq.poopPile ? sq.poopPile.x : null,
        y: sq.poopPile ? sq.poopPile.y : null,
        drops: sq.poopDrops,
        splatters: sq.bloodSplatters,
      }, t);
    }

    // АКТ 1: Обычный учитель у доски + восклицательный знак + летящая записка!
    if (sq.stage === "lesson_notes") {
      const tx = 604;
      const ty = 152;
      const bob = sq.teacherState === "write" ? Math.round(Math.sin(t * 10) * 2) : 0;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(tx - 16, ty + 48, 32, 8);
      ctx.fillStyle = "#161924"; ctx.fillRect(tx - 14, ty + 18 + bob, 28, 30);
      ctx.fillStyle = "#3b4863"; ctx.fillRect(tx - 12, ty + 20 + bob, 24, 24);
      if (sq.teacherState !== "write") {
        ctx.fillStyle = "#f2f5fa"; ctx.fillRect(tx - 4, ty + 20 + bob, 8, 14);
        ctx.fillStyle = "#b52b38"; ctx.fillRect(tx - 2, ty + 22 + bob, 4, 12);
      }
      ctx.fillStyle = "#161924"; ctx.fillRect(tx - 12, ty - 2 + bob, 24, 22);
      ctx.fillStyle = sq.teacherState === "write" ? "#63534a" : "#f2cbb0";
      ctx.fillRect(tx - 10, ty + bob, 20, 18);
      ctx.fillStyle = "#6b5a52"; ctx.fillRect(tx - 12, ty - 4 + bob, 24, 8);
      if (sq.teacherState === "look") {
        ctx.fillStyle = "#14161e"; ctx.fillRect(tx - 8, ty + 6 + bob, 6, 4); ctx.fillRect(tx + 2, ty + 6 + bob, 6, 4);
        ctx.fillStyle = "#e63946"; ctx.fillRect(tx + 18, ty - 18, 16, 22);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(tx + 24, ty - 14, 4, 10); ctx.fillRect(tx + 24, ty - 2, 4, 4);
      } else if (sq.teacherState === "warn") {
        ctx.fillStyle = "#f2c54b"; ctx.fillRect(tx + 18, ty - 18, 16, 22);
        ctx.fillStyle = "#14161e"; ctx.fillRect(tx + 24, ty - 14, 4, 10); ctx.fillRect(tx + 24, ty - 2, 4, 4);
      } else {
        const cy = ty + 16 + Math.round(Math.sin(t * 16) * 4);
        ctx.fillStyle = "#f2cbb0"; ctx.fillRect(tx - 20, cy, 8, 6);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(tx - 24, cy, 4, 2);
      }
      if (sq.noteFly > 0.05) {
        const nx = Math.round(730 - (1 - sq.noteFly) * 44);
        const ny = Math.round(434 - Math.sin(sq.noteFly * Math.PI) * 26);
        ctx.fillStyle = "#14161e"; ctx.fillRect(nx - 2, ny - 2, 20, 14);
        ctx.fillStyle = "#fff8eb"; ctx.fillRect(nx, ny, 16, 10);
        ctx.fillStyle = "#ff4d6d"; ctx.fillRect(nx + 6, ny + 3, 4, 4);
      }
      return;
    }

    // АКТ 2: Лазеры-указки + волны + бонусы + шлейф рывка + БОСС КОРОЛЁВА!
    sq.lasers.forEach((ls) => {
      const lx = Math.round(ls.x - ls.w / 2);
      if (!ls.active) {
        const blink = Math.floor(t * 16) % 2 === 0;
        ctx.fillStyle = blink ? "rgba(255, 42, 75, 0.34)" : "rgba(255, 224, 102, 0.24)";
        ctx.fillRect(lx, 180, ls.w, 330);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(Math.round(ls.x - 2), 260, 4, 24);
        ctx.fillRect(Math.round(ls.x - 2), 292, 4, 6);
      } else {
        ctx.fillStyle = "#ff2a4b"; ctx.fillRect(lx - 4, 170, ls.w + 8, 340);
        ctx.fillStyle = "#fff5cc"; ctx.fillRect(lx + 4, 170, ls.w - 8, 340);
        ctx.fillStyle = "#d99b52"; ctx.fillRect(Math.round(ls.x - 4), 170, 8, 340);
      }
    });

    sq.shockwaves.forEach((sw) => {
      const fade = Math.max(0.18, 1 - sw.r / Math.max(1, sw.maxR));
      const rx = Math.round(sw.x);
      const ry = Math.round(sw.y);
      const rr = Math.round(sw.r);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.strokeStyle = (sq.phase2 || sw.epic) ? "rgba(255, 24, 68, 0.55)" : "rgba(255, 180, 40, 0.48)";
      ctx.lineWidth = sw.epic ? 12 : 9;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = (sq.phase2 || sw.epic) ? "#ff2a4b" : "#ffe066";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
      if (rr > 8) {
        ctx.strokeStyle = "#fff8d6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, rr - 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    sq.pickups.forEach((pk) => {
      const bob = Math.round(Math.sin(t * 7) * 4);
      if (pk.kind === "coffee") {
        ctx.fillStyle = "#14161e"; ctx.fillRect(pk.x - 10, pk.y - 12 + bob, 20, 22);
        ctx.fillStyle = "#f5f2ea"; ctx.fillRect(pk.x - 8, pk.y - 10 + bob, 16, 18);
        ctx.fillStyle = "#c47d3b"; ctx.fillRect(pk.x - 8, pk.y - 4 + bob, 16, 8);
        ctx.fillStyle = "#ff4d6d"; ctx.fillRect(pk.x - 10, pk.y - 14 + bob, 20, 4);
      } else {
        ctx.fillStyle = "#14161e"; ctx.fillRect(pk.x - 12, pk.y - 10 + bob, 24, 18);
        ctx.fillStyle = "#ffe066"; ctx.fillRect(pk.x - 10, pk.y - 8 + bob, 20, 14);
        ctx.fillStyle = "#222633"; ctx.fillRect(pk.x - 6, pk.y - 4 + bob, 12, 2); ctx.fillRect(pk.x - 6, pk.y + bob, 10, 2);
      }
    });

    sq.trails.forEach((tr) => {
      ctx.fillStyle = `rgba(114, 239, 221, ${(tr.life * 2.4).toFixed(2)})`;
      ctx.fillRect(Math.round(tr.x - 18), Math.round(tr.y - 36), 36, 40);
    });

    if (!sq.bossFled && window.PixelSprites && window.PixelSprites.drawKorolevaBoss) {
      const isPanic = sq.stage === "boss_defeated";
      const isRunning = isPanic && sq.defeatTimer >= 1.35;
      window.PixelSprites.drawKorolevaBoss(ctx, Math.round(sq.bossX), Math.round(sq.bossY), 2, {
        t,
        state: isPanic ? "hurt" : (sq.bossState === "vulnerable" ? "hurt" : sq.bossState),
        phase2: sq.phase2 && !isPanic,
        hurtFlash: sq.hurtFlash > 0,
        panic: isPanic,
        panicRun: isRunning,
        facingLeft: isRunning,
      });
    }
  }

  function drawSchoolScenarioFront(ctx, t) {
    const sq = state.schoolQuest;
    if (!sq || sq.stage === "lesson_notes") return;

    // 1. ПИКСЕЛЬНЫЕ ПИСТОЛЕТЫ В РУКАХ МИШИ И ДАШИ (нацелены автонаводкой на Королёву!)
    if (sq.stage === "boss_fight") {
      const ang = sq.gunAngle || -Math.PI / 2;
      const rec = sq.gunRecoil || 0;
      [-14, 14].forEach((side) => {
        ctx.save();
        ctx.translate(Math.round(state.player.x + side), Math.round(state.player.y - 22));
        ctx.rotate(ang);
        const rx = -Math.round(rec);
        // Пиксельный пистолет (затвор + ствол + рукоять)
        ctx.fillStyle = "#0e1018"; ctx.fillRect(rx - 2, -5, 16, 8);
        ctx.fillStyle = "#5c667a"; ctx.fillRect(rx, -3, 12, 4);
        ctx.fillStyle = "#aeb8cc"; ctx.fillRect(rx + 2, -3, 8, 2); // блеск металла затвора
        ctx.fillStyle = "#2b221e"; ctx.fillRect(rx - 2, 1, 5, 5); // рукоять
        ctx.restore();
      });

      // ЯРКАЯ ВСПЫШКА ВЫСТРЕЛА (Muzzle Flash) на конце ствола!
      if (sq.muzzleFlash > 0) {
        const mx = Math.round(sq.muzzleX);
        const my = Math.round(sq.muzzleY);
        ctx.fillStyle = "#ff8533";
        ctx.fillRect(mx - 10, my - 4, 20, 8);
        ctx.fillRect(mx - 4, my - 10, 8, 20);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(mx - 6, my - 6, 12, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      }

      // Вылетающие латунные гильзы и пороховой дымок!
      sq.shells.forEach((sh) => {
        ctx.fillStyle = "#f2c54b";
        ctx.fillRect(Math.round(sh.x), Math.round(sh.y), 4, 2);
        ctx.fillStyle = "#fff4bd";
        ctx.fillRect(Math.round(sh.x), Math.round(sh.y), 2, 2);
      });
      sq.smokes.forEach((sm) => {
        ctx.fillStyle = `rgba(220, 230, 245, ${(sm.life * 1.8).toFixed(2)})`;
        ctx.fillRect(Math.round(sm.x - 4), Math.round(sm.y - 4), 8, 8);
      });
    }

    // 2. ТРАССИРУЮЩИЕ ПУЛИ С АВТОНАВОДКОЙ!
    sq.playerShots.forEach((s) => {
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      // Огненный трассер-шлейф
      ctx.fillStyle = s.isUlt ? "rgba(255, 77, 109, 0.65)" : "rgba(255, 180, 60, 0.55)";
      ctx.fillRect(Math.round(sx - s.vx * 0.025) - 2, Math.round(sy - s.vy * 0.025) - 2, 4, 4);
      if (s.isUlt && window.PixelSprites) {
        window.PixelSprites.drawPixelHeart(ctx, sx - 8, sy - 8, 2, "#ff4d6d", "#ffe066");
      } else {
        ctx.fillStyle = "#14161e"; ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.fillStyle = "#ff9933"; ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = "#fff9d6"; ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    });

    // Снаряды Королёвой (красные ДВОЙКИ, листки контрольной, мел)
    sq.enemyBullets.forEach((b) => {
      const bx = Math.round(b.x);
      const by = Math.round(b.y);
      if (b.kind === "two") {
        ctx.fillStyle = "#140c10"; ctx.fillRect(bx - 10, by - 12, 20, 24);
        ctx.fillStyle = "#ff2e4c";
        ctx.fillRect(bx - 8, by - 10, 16, 4);
        ctx.fillRect(bx + 4, by - 6, 4, 6);
        ctx.fillRect(bx - 8, by - 2, 16, 4);
        ctx.fillRect(bx - 8, by + 2, 4, 6);
        ctx.fillRect(bx - 8, by + 6, 16, 4);
      } else if (b.kind === "paper") {
        ctx.fillStyle = "#14161e"; ctx.fillRect(bx - 10, by - 12, 20, 24);
        ctx.fillStyle = "#f7f5f0"; ctx.fillRect(bx - 8, by - 10, 16, 20);
        ctx.fillStyle = "#e62e3d"; ctx.fillRect(bx - 2, by - 6, 4, 10); ctx.fillRect(bx - 2, by + 6, 4, 3);
      } else {
        ctx.fillStyle = "#14161e"; ctx.fillRect(bx - 8, by - 4, 16, 8);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 6, by - 2, 12, 4);
      }
    });

    // Летящие пиксельные капли крови и искры попадания!
    sq.bloodDrops.forEach((bd) => {
      const bx = Math.round(bd.x / 2) * 2;
      const by = Math.round(bd.y / 2) * 2;
      const sz = bd.big ? 4 : 2;
      ctx.fillStyle = "#4f0815";
      ctx.fillRect(bx - 1, by - 1, sz + 2, sz + 2);
      ctx.fillStyle = bd.col || "#e01e37";
      ctx.fillRect(bx, by, sz, sz);
    });
    sq.hitSparks.forEach((hs) => {
      const hx = Math.round(hs.x / 2) * 2;
      const hy = Math.round(hs.y / 2) * 2;
      ctx.fillStyle = hs.col;
      ctx.fillRect(hx - 2, hy - 2, 4, 4);
    });

    if (sq.damageFlash > 0) {
      ctx.fillStyle = `rgba(235, 22, 54, ${Math.min(0.38, sq.damageFlash * 0.65).toFixed(3)})`;
      ctx.fillRect(362, 136, 578, 384);
    }
    if (sq.phase2Flash > 0) {
      ctx.fillStyle = `rgba(255, 68, 92, ${Math.min(0.42, sq.phase2Flash * 0.55).toFixed(3)})`;
      ctx.fillRect(362, 136, 578, 384);
    }
    if (sq.ultFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 102, ${(sq.ultFlash * 0.45).toFixed(2)})`;
      ctx.fillRect(362, 136, 578, 384);
    }
  }

  /* ==========================================================================
     СЦЕНАРИЙ У ДОМА ДАШИ (ул. Мира, 18): ПРОВОЖАЕМ И ЗАЩИЩАЕМ ОТ ГОПНИКОВ!
     ========================================================================== */
  function makeYardWave(waveNum) {
    if (waveNum === 1) {
      return [
        { id: 1, variant: "skinny", name: "Шкет", x: 350, y: 340, hp: 28, maxHp: 28, state: "walk", timer: 0.9, cd: 1.4, vx: 0, vy: 0, hurtFlash: 0, facingLeft: false },
        { id: 2, variant: "adidas", name: "Серый", x: 540, y: 310, hp: 36, maxHp: 36, state: "walk", timer: 0.7, cd: 1.1, vx: 0, vy: 0, hurtFlash: 0, facingLeft: false },
        { id: 3, variant: "adidas", name: "Толян", x: 730, y: 345, hp: 36, maxHp: 36, state: "walk", timer: 1.0, cd: 1.5, vx: 0, vy: 0, hurtFlash: 0, facingLeft: true },
      ];
    }
    return [
      { id: 4, variant: "adidas", name: "Колян", x: 262, y: 300, hp: 38, maxHp: 38, state: "walk", timer: 0.8, cd: 1.2, vx: 0, vy: 0, hurtFlash: 0, facingLeft: false },
      { id: 5, variant: "boss_gopnik", name: "Главарь Борзый", x: 650, y: 252, hp: 74, maxHp: 74, state: "walk", timer: 0.6, cd: 1.0, vx: 0, vy: 0, hurtFlash: 0, facingLeft: false },
      { id: 6, variant: "adidas", name: "Димон", x: 840, y: 330, hp: 38, maxHp: 38, state: "walk", timer: 0.9, cd: 1.3, vx: 0, vy: 0, hurtFlash: 0, facingLeft: true },
    ];
  }

  /* ==========================================================================
     ТРЕНИРОВКА ПРЯМО В ЗАЛЕ «АСТРОН» (БЕЗ ОТДЕЛЬНЫХ ОКОН, В МАСШТАБЕ МИРА!)
     ========================================================================== */
  const GYM_DONE_BUBBLES = {
    true_machine: "Огонь подход на жиме ногами! Даш, ты просто машина!",
    bench: "Мощный жим лёжа! С тобой на страховке хоть сотку выжму",
    treadmill: "Отличная пробежка на кардио! Бегаем вместе лучше всех",
    kettlebell: "Та самая зелёная гиря покорена! Помнишь наше фото у зеркала?",
    bar: "Вкуснейшие коктейли на двоих готовы! Твой — клубничный",
  };

  function finishGymLive(g) {
    const doneId = g.gameId;
    const doneX = g.x;
    const doneY = g.y;
    stopGymLive();
    state.gymDone.add(doneId);
    const gymDoneCount = GYM_GAMES.filter((id) => state.gymDone.has(id)).length;
    const allGymDone = gymDoneCount >= GYM_GAMES.length;
    window.__gymAllDone = allGymDone;
    if (allGymDone) {
      state.story.aug = true;
    }
    saveStory();
    if (allGymDone) {
      advanceChronologyHint(true);
    }
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    state.celebrateTimer = 1.4;
    playSfx("ach");
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      state.mapSparks.push({
        x: doneX,
        y: doneY - 26,
        vx: Math.cos(ang) * (50 + Math.random() * 60),
        vy: Math.sin(ang) * (40 + Math.random() * 40) - 55,
        col: ["#ffe07d", "#ff4d6d", "#7be088", "#72efdd"][i % 4],
        life: 0.7 + Math.random() * 0.4,
        heart: i % 3 === 0,
      });
    }
    updateInteriorHud();
    updateQuestPill();
    if (state.interior && state.interior.room && state.interior.room.id === "gym" && allGymDone) {
      unlockAchievement("gym_master", "Легенды «Астрона»");
      setSpeech("Все 5 тренажёров пройдены! Выходим из «Астрона» к следующему шагу — стрелка над выходом!", 5.2, "misha", "love");
    } else {
      setSpeech(GYM_DONE_BUBBLES[doneId] || "Отличный подход!", 4, "misha", "happy");
    }
  }

  function startGymLive(spot) {
    if (!spot || !spot.gameId) return;
    state.emote = null;
    if (state.worldPose) exitWorldPose(false);
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.dialogueSeq = null;
    hideDialogue();
    state.gymLive = window.GymCanvasGames
      ? window.GymCanvasGames.create(spot)
      : {
          gameId: spot.gameId,
          x: spot.x,
          y: spot.y,
          title: spot.shortLabel || "ПОДХОД",
          reps: 0,
          goal: 5,
          cursor: 0.25,
          dir: 1,
          speed: 1.24,
          lift: 0,
          flash: 0,
          t: 0,
        };
    window.__gymActive = spot.gameId;
    window.__gymLift = 0;
    document.body.classList.add("gym-live-open");
  }

  function stopGymLive() {
    state.gymLive = null;
    window.__gymActive = null;
    window.__gymLift = 0;
    document.body.classList.remove("gym-live-open");
  }

  function hitGymLive() {
    const g = state.gymLive;
    if (!g) return;
    const res = window.GymCanvasGames
      ? window.GymCanvasGames.hit(g)
      : { ok: g.cursor >= 0.22 && g.cursor <= 0.78, done: false, tone: 440, colors: ["#7be088", "#ffe07d"] };
    if (res.ok) {
      sqTone(res.tone || 460, 0.055, "triangle", 0.012);
      const cols = res.colors || ["#7be088", "#ffe07d"];
      const sparkCount = res.perfect ? 11 : 7;
      for (let i = 0; i < sparkCount; i++) {
        const a = (Math.PI * 2 * i) / sparkCount;
        state.mapSparks.push({
          x: g.x,
          y: g.y - 36,
          vx: Math.cos(a) * (40 + Math.random() * 44),
          vy: Math.sin(a) * 32 - 46,
          col: cols[i % cols.length],
          life: 0.55 + Math.random() * 0.25,
          heart: i % 3 === 0,
        });
      }
      if (res.done || g.reps >= g.goal) {
        finishGymLive(g);
      }
    } else {
      sqTone(res.tone || 180, 0.07, "triangle", 0.012, 120);
      if (res.stumble) {
        state.camShake = Math.max(state.camShake || 0, 4);
        const cols = res.colors || ["#ff4d4d", "#ffa8a8"];
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8;
          state.mapSparks.push({
            x: g.x,
            y: g.y - 30,
            vx: Math.cos(a) * (34 + Math.random() * 28),
            vy: Math.sin(a) * 24 - 28,
            col: cols[i % cols.length],
            life: 0.45 + Math.random() * 0.2,
            heart: false,
          });
        }
      }
    }
  }

  function updateGymLive(dt) {
    const g = state.gymLive;
    if (!g) return;
    if (window.GymCanvasGames) {
      window.GymCanvasGames.update(g, dt);
    } else {
      g.t += dt;
      g.cursor += g.dir * g.speed * dt;
      if (g.cursor >= 1) { g.cursor = 1; g.dir = -1; }
      if (g.cursor <= 0) { g.cursor = 0; g.dir = 1; }
      g.lift = Math.max(0, g.lift - dt * 2.4);
      g.flash = g.flash > 0 ? Math.max(0, g.flash - dt * 3) : Math.min(0, g.flash + dt * 3);
    }
    window.__gymLift = g.lift;
    if (g.reps >= g.goal) {
      finishGymLive(g);
      return;
    }

    const moving = Boolean(state.joyVec) || state.input.up || state.input.down || state.input.left || state.input.right;
    if (moving && g.t > 0.32) {
      stopGymLive();
      updatePlayer(dt);
      return;
    }
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 110 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function drawGymLiveBar(ctx, g, t) {
    if (window.GymCanvasGames) {
      window.GymCanvasGames.drawWidget(ctx, g, t || 0);
      return;
    }
    const bw = 76;
    const bh = 10;
    const bx = Math.round(g.x - bw / 2);
    const by = Math.round(g.y - 70);
    ctx.fillStyle = "#12151e";
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = "#242938";
    ctx.fillRect(bx, by, bw, bh);
  }

  /* ==========================================================================
     ДВОР ДАШИ: УГНАТЬ МАШИНУ И ПОКАТАТЬСЯ + 3D-КАЧЕЛИ
     ========================================================================== */
  function yardCar() {
    if (!window.__yardCar) {
      window.__yardCar = { x: 770, y: 268, col: "#3d4d66", facingLeft: true, dir8: 4, vx: 0, vy: 0 };
    }
    return window.__yardCar;
  }

  function carFits(nx, ny, dir8) {
    const hw = (dir8 === 2 || dir8 === 6) ? 18 : 26;
    return canWalkTo(nx - hw, ny) && canWalkTo(nx + hw, ny) && canWalkTo(nx, ny);
  }

  function startYardCar() {
    if (state.yardQuest) return;
    const c = yardCar();
    c.vx = 0;
    c.vy = 0;
    c.brake = false;
    c.hornPulse = 1;
    state.emote = null;
    clearInputs();
    state.car = c;
    window.__yardCarDriving = true;
    state.player.x = c.x;
    state.player.y = c.y;
    state.skids = state.skids || [];
    playSfx("horn");
    Sfx.startEngine();
    setSpeech("Только никому не говори  Газуй!", 3, "dasha", "happy");
  }

  function exitYardCar(silent) {
    const c = state.car;
    if (!c) return;
    state.car = null;
    window.__yardCarDriving = false;
    c.vx = 0;
    c.vy = 0;
    c.brake = false;
    c.hornPulse = 1;
    Sfx.stopEngine();
    const spots = [[c.x, c.y + 32], [c.x, c.y - 34], [c.x - 52, c.y + 8], [c.x + 52, c.y + 8]];
    let placed = false;
    for (const [sx, sy] of spots) {
      if (canWalkTo(sx, sy)) {
        state.player.x = sx;
        state.player.y = sy;
        placed = true;
        break;
      }
    }
    if (!placed) {
      state.player.x = c.x;
      state.player.y = c.y + 32;
    }
    clearInputs();
    if (!silent) setSpeech("Припарковались  Хорошо, что хозяин не видел!", 3, "misha", "happy");
  }

  function updateYardCar(dt) {
    const c = state.car;
    if (!c) return;
    let ix = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let iy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    if (state.joyVec) {
      ix += state.joyVec.x;
      iy += state.joyVec.y;
    }
    const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    const MAXV = 320;
    const tvx = ix * MAXV;
    const tvy = iy * MAXV * 0.8;
    const k = Math.min(1, dt * (il > 0 ? 2.4 : 1.5));
    const prevSpeed = Math.hypot(c.vx, c.vy);
    const turnDot = il > 0 && prevSpeed > 1 ? (c.vx * tvx + c.vy * tvy) / (prevSpeed * MAXV) : 1;
    c.vx += (tvx - c.vx) * k;
    c.vy += (tvy - c.vy) * k;

    const nx = c.x + c.vx * dt;
    if (carFits(nx, c.y, c.dir8)) {
      c.x = nx;
    } else {
      if (Math.abs(c.vx) > 120) { state.camShake = Math.max(state.camShake, 5); sqTone(90, 0.08, "triangle", 0.03, 60); }
      c.vx *= -0.35;
    }
    const ny = c.y + c.vy * dt;
    if (carFits(c.x, ny, c.dir8)) {
      c.y = ny;
    } else {
      if (Math.abs(c.vy) > 120) { state.camShake = Math.max(state.camShake, 5); sqTone(90, 0.08, "triangle", 0.03, 60); }
      c.vy *= -0.35;
    }
    if (Math.abs(c.vx) > 18) c.facingLeft = c.vx < 0;
    if (Math.hypot(c.vx, c.vy) > 14) c.dir8 = vecToDir8(c.vx, c.vy, c.dir8);
    else if (il > 0) c.dir8 = vecToDir8(ix, iy, c.dir8);

    // Анимации машины во дворе: вращение дисков, стоп-огни, выхлоп и снежный вихрь (без квадратных полос!)
    const speed = Math.hypot(c.vx, c.vy);
    c.wheelPhase = (c.wheelPhase || 0) + speed * dt * 0.14;
    c.brake = (il <= 0 && speed > 20) || (il > 0 && speed > 70 && turnDot < 0);
    c.hornPulse = Math.max(0, (c.hornPulse || 0) - dt * 2.2);
    spawnCarPuffs(c.x, c.y, c.dir8 || 0, speed, "winter", dt, c);
    state.player.x = c.x;
    state.player.y = c.y;
    state.player.frame = speed > 20 ? 1 : 0;
    Sfx.setEngineSpeed(speed / MAXV);
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 120) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function startSwing() {
    state.emote = null;
    clearInputs();
    state.swing = { t: 0, phase: 0, amp: 0.34, push: 0, lastSign: 1 };
    window.__swingActive = true;
    state.player.x = 222;
    state.player.y = 344;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.target = null;
    state.player.path = [];
    state.player.dir = "left";
    state.player.facingLeft = true;
    state.player.frame = 0;
    updateQuestPill();
    setSpeech("Миша, раскачай меня! Жми ещё раз!", 3.2, "dasha", "love");
  }

  function stopSwing() {
    state.swing = null;
    window.__swingActive = false;
    state.player.x = 222;
    state.player.y = 344;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.target = null;
    state.player.path = [];
    state.player.dir = "down";
    state.player.frame = 0;
    updateQuestPill();
  }

  function pumpSwing() {
    const s = state.swing;
    if (!s) return;
    s.amp = Math.min(0.85, s.amp + 0.16);
    s.push = 0.35;
    state.mapSparks.push({ x: 182, y: 274, vx: (Math.random() - 0.5) * 32, vy: -34, col: "#ff4d6d", life: 1.0, heart: true });
    if (s.amp > 0.72) setSpeech("Ааа, выше-выше!!", 1.6, "dasha", "love");
  }

  function updateSwing(dt) {
    const s = state.swing;
    if (!s) return;
    s.t += dt;
    s.phase += dt * 2.7;
    s.amp = Math.max(0.28, s.amp - dt * 0.032);
    s.push = Math.max(0, s.push - dt);
    const sign = Math.cos(s.phase) >= 0 ? 1 : -1;
    if (sign !== s.lastSign) {
      s.lastSign = sign;
      Sfx.play("swing", 0.025 + s.amp * 0.028);
      if (Math.random() < 0.35) {
        state.mapSparks.push({ x: 182, y: 282, vx: (Math.random() - 0.5) * 40, vy: -40, col: "#ff4d6d", life: 1, heart: true });
      }
    }
    const moving = state.input.up || state.input.down || state.input.left || state.input.right;
    if ((moving || Boolean(state.joyVec)) && s.t > 0.45) {
      stopSwing();
      return;
    }
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 60 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  // 16-битные 3/4 качели двора: строго целочисленный scale = 2 (0 скачков размера!), каноничная сидячая Даша и рукав Миши
  function drawSwingScene(ctx, t) {
    const S = window.PixelSprites;
    const s = state.swing;
    if (!S || !s) return;
    const snap = (v) => Math.round(v / 2) * 2;
    const theta = Math.max(-0.85, Math.min(0.85, s.amp * Math.sin(s.phase)));
    const dx = Math.round(Math.sin(theta) * 6);
    const dy = Math.round(Math.sin(theta) * 11 - (1 - Math.cos(theta)) * 8);
    const pivY = 286;
    const seatCX = 182 + dx;
    const seatY = 318 + dy;
    const chainLX = seatCX - 15;
    const chainRX = seatCX + 15;

    // 1. Чёткая единая тень на снегу под сиденьем и под подошвами Миши
    const shX = 182 + dx;
    const shY = 340 + Math.round(Math.sin(theta) * 7);
    ctx.fillStyle = "rgba(18, 24, 42, 0.24)";
    ctx.fillRect(snap(shX - 16), snap(shY - 2), 32, 6);
    ctx.fillRect(snap(shX - 12), snap(shY - 4), 24, 10);
    if (S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, 224, 340, 2, { kind: "oval", rx: 6, ry: 2, castY: 3, yBase: 0 });
    }

    // 2. Звенья стальных цепей от крюков перекладины (166, 286) и (198, 286) к краям сиденья
    [[166, chainLX], [198, chainRX]].forEach(([pvx, ex]) => {
      const steps = 15;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const lx = Math.round(pvx + (ex - pvx) * u) - 1;
        const ly = Math.round(pivY + (seatY - pivY) * u);
        ctx.fillStyle = i % 2 === 0 ? "#e8f1fc" : "#9aa8bf";
        ctx.fillRect(lx, ly, 2, 2);
      }
    });

    // 3. Синяя деревянная доска сиденья (36x6 px в (seatCX - 18, seatY))
    const sx0 = seatCX - 18;
    ctx.fillStyle = "#143570";
    ctx.fillRect(sx0, seatY, 36, 6);
    ctx.fillStyle = "#3b8ce0";
    ctx.fillRect(sx0 + 2, seatY + 1, 32, 4);
    ctx.fillStyle = "#85c2ff";
    ctx.fillRect(sx0 + 3, seatY + 1, 30, 2);

    // 4. Каноничная зимняя сидячая Даша (строго scale = 2 -> unit32 = 2 всегда!) + аккуратные ручки в зимних перчатках на цепях
    S.drawSitLieCharacter(ctx, "dasha", "sit", seatCX, seatY + 8, 2, "winter", t);
    [chainLX, chainRX].forEach((gx) => {
      const gy = seatY - 10;
      ctx.fillStyle = "#16141f";
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
      ctx.fillStyle = "#2c3042";
      ctx.fillRect(gx - 2, gy - 2, 4, 4);
      ctx.fillStyle = "#565d78";
      ctx.fillRect(gx - 1, gy - 2, 2, 2);
    });

    // 5. Миша стоит справа при строго целом scale = 2 (maskArms: "outer" во время толчка + естественный зимний рукав пуховика!)
    const pushing = s.push > 0;
    S.drawCharacter(ctx, "misha", 224 - 16, 340 - 46, 2, 0, "winter", false, "left", {
      maskArms: pushing ? "outer" : undefined,
      t,
    });
    if (pushing) {
      const pushK = Math.sin(Math.min(1, s.push / 0.35) * Math.PI);
      const pushExt = Math.round(pushK * 6);
      const shX0 = 220;
      const shY0 = 314;
      const handX = 206 - pushExt;
      const handY = 312;
      const aSteps = 5;
      for (let i = 0; i <= aSteps; i++) {
        const u = i / aSteps;
        const ax = snap(shX0 + (handX - shX0) * u);
        const ay = snap(shY0 + (handY - shY0) * u);
        ctx.fillStyle = "#14131a";
        ctx.fillRect(ax - 2, ay - 3, 6, 6);
        ctx.fillStyle = "#262530";
        ctx.fillRect(ax - 1, ay - 2, 4, 4);
        ctx.fillStyle = "#3f3e4f";
        ctx.fillRect(ax - 1, ay - 2, 4, 1);
      }
      ctx.fillStyle = "#16141f";
      ctx.fillRect(handX - 3, handY - 3, 6, 6);
      ctx.fillStyle = "#2c3042";
      ctx.fillRect(handX - 2, handY - 2, 4, 4);
      ctx.fillStyle = "#565d78";
      ctx.fillRect(handX - 2, handY - 2, 2, 2);
    }

    // 6. Верхняя перекладина (148, 280, 68, 8) чисто перекрывает верхние кольца цепей
    ctx.fillStyle = "#5c250b";
    ctx.fillRect(148, 280, 68, 8);
    ctx.fillStyle = "#e66229";
    ctx.fillRect(150, 282, 64, 4);
    ctx.fillStyle = "#ff9d63";
    ctx.fillRect(151, 282, 62, 1);
    [150, 206].forEach((bx) => {
      ctx.fillStyle = "#32394a";
      ctx.fillRect(bx, 281, 8, 6);
      ctx.fillStyle = "#cfd8e8";
      ctx.fillRect(bx + 2, 283, 2, 2);
    });
  }

  function drawYardVehicles(ctx, t) {
    const S = window.PixelSprites;
    const c = yardCar();
    const cx = Math.round(c.x / 2) * 2;
    const cy = Math.round(c.y / 2) * 2;
    const carSpd = Math.hypot(c.vx || 0, c.vy || 0);
    if (S.drawCar8) {
      S.drawCar8(ctx, cx, cy, 2.2, c.col, c.dir8 != null ? c.dir8 : (c.facingLeft ? 4 : 0), {
        snow: true,
        people: Boolean(state.car),
        moving: Boolean(state.car) && carSpd > 14,
        wheelPhase: c.wheelPhase || 0,
        brake: Boolean(state.car && c.brake),
        hornPulse: c.hornPulse || 0,
        t,
      });
    } else {
      S.drawCar(ctx, cx, cy, 2, c.col, c.facingLeft);
    }
  }

  function startYardScenario() {
    state.yardQuestPlayed = true;
    const yq = {
      stage: "fight", // сразу живой бой без пауз и скриптов!
      timer: 0,
      wave: 1,
      enemies: makeYardWave(1),
      seeds: [],
      pickups: [],
      trails: [],
      slashes: [],
      floats: [],
      hp: 6,
      maxHp: 6,
      invuln: 0.85,
      dashTimer: 0,
      dashCd: 0,
      dashVx: 0,
      dashVy: 0,
      punchCd: 0,
      comboStep: 0,
      ult: 0,
      ultFlash: 0,
      healCooldown: 0,
      dashaX: 463,
      dashaY: 236,
      quote: yardControlsHint(),
    };
    state.yardQuest = yq;
    window.__yardQuest = yq;
    state.player.dir = "up";
    setSpeech("Эй, слышь! Сюда подошёл! - Даша, отойди, я сам разберусь!", 3.2, "misha", "battle");
    updateQuestPill();
    syncYardScenarioHud();
  }

  function stopYardScenario() {
    state.yardQuest = null;
    window.__yardQuest = null;
    const hud = $("school-scenario-hud");
    if (hud) hud.classList.add("hidden");
    const dash = $("btn-boss-dash");
    if (dash) dash.classList.add("hidden");
    const act = $("btn-map-action");
    if (act) act.classList.remove("is-boss-ult-ready");
    if ($("action-icon")) $("action-icon").innerHTML = pxIconHtml("heart");
  }

  function syncYardScenarioHud() {
    const yq = state.yardQuest;
    const hud = $("school-scenario-hud");
    const dash = $("btn-boss-dash");
    const act = $("btn-map-action");
    const actIcon = $("action-icon");
    const actLabel = $("action-label");
    if (!yq || !hud) return;

    hud.classList.remove("hidden");
    hud.classList.add("is-boss");
    hud.classList.toggle("is-phase2", yq.wave === 2);

    const alive = yq.enemies.filter((e) => e.hp > 0);
    const totalHp = yq.enemies.reduce((acc, e) => acc + Math.max(0, e.hp), 0);
    const maxHp = yq.enemies.reduce((acc, e) => acc + e.maxHp, 0) || 1;
    const pct = Math.max(0, Math.ceil((totalHp / maxHp) * 100));

    if (yq.stage === "intro") {
      $("ss-title").textContent = "Двор на ул. Мира, 18";
      $("ss-hearts").innerHTML = pxHeartsHtml(6, 6);
      $("ss-bar-fill").style.width = "100%";
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = yq.quote;
      $("ss-ult").textContent = "Защити Дашу";
      if (dash) dash.classList.add("hidden");
      if (actIcon) actIcon.innerHTML = pxIconHtml("heart");
      if (actLabel) actLabel.textContent = "В бой";
    } else if (yq.stage === "fight") {
      $("ss-title").textContent = yq.wave === 2 ? "Волна 2: главарь" : `Волна 1: двор (${alive.length})`;
      $("ss-hearts").innerHTML = pxHeartsHtml(yq.hp, yq.maxHp);
      $("ss-bar-fill").style.width = `${pct}%`;
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = yq.quote;
      $("ss-ult").textContent = yq.ult >= 100 ? "Удар готов" : `${Math.floor(yq.ult)}%`;
      if (dash) dash.classList.remove("hidden");
      if (act) {
        act.classList.add("is-ready");
        act.classList.toggle("is-boss-ult-ready", yq.ult >= 100);
      }
      if (actIcon) actIcon.innerHTML = pxIconHtml(yq.ult >= 100 ? "crown" : "arrow_right");
      if (actLabel) actLabel.textContent = yq.ult >= 100 ? "За Дашу" : "Удар";
    } else if (yq.stage === "lost") {
      $("ss-title").textContent = "Попробуй ещё раз";
      $("ss-hearts").innerHTML = pxHeartsHtml(0, 6);
      $("ss-bar-fill").style.width = `${pct}%`;
      $("ss-quote").textContent = "Даша: «Миша, вставай»";
      $("ss-ult").textContent = "Реванш";
      if (dash) dash.classList.add("hidden");
      if (act) { act.classList.add("is-ready"); act.classList.remove("is-boss-ult-ready"); }
      if (actIcon) actIcon.innerHTML = pxIconHtml("arrow_right");
      if (actLabel) actLabel.textContent = "Реванш";
    }
  }

  function yardScenarioDash() {
    const yq = state.yardQuest;
    if (!yq || yq.stage !== "fight" || yq.dashCd > 0) return;
    let dx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let dy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    if (state.joyVec) {
      dx += state.joyVec.x;
      dy += state.joyVec.y;
    }
    if (Math.hypot(dx, dy) < 0.08) dx = state.player.facingLeft ? -1 : 1;
    const len = Math.hypot(dx, dy) || 1;
    yq.dashVx = (dx / len) * 520;
    yq.dashVy = (dy / len) * 420;
    yq.dashTimer = 0.22;
    yq.dashCd = 0.6;
    yq.invuln = Math.max(yq.invuln, 0.28);
    sqTone(220, 0.08, "triangle", 0.06, 480);
  }

  function yardScenarioAction() {
    const yq = state.yardQuest;
    if (!yq) return;
    if (yq.stage === "lost") {
      startYardScenario();
      return;
    }
    if (yq.stage !== "fight") return;

    const alive = yq.enemies.filter((e) => e.hp > 0);
    if (!alive.length) return;

    // УЛЬТА «ЗА ДАШУ!» - мощная ударная волна по всем гопникам!
    if (yq.ult >= 100) {
      yq.ult = 0;
      yq.ultFlash = 0.5;
      yq.seeds = [];
      state.camShake = 9;
      state.hitstop = 0.055;
      sqGunshotSfx(true);
      yq.slashes.push({ x: state.player.x, y: state.player.y - 20, ang: 0, r: 96, isUlt: true, life: 0.28 });
      yq.floats.push({ x: state.player.x, y: state.player.y - 48, text: " ЗА ДАШУ!!", color: "#ffe066", life: 1.1 });
      alive.forEach((en) => {
        const d = Math.hypot(en.x - state.player.x, en.y - state.player.y);
        if (d < 220) {
          const dmg = 26;
          en.hp = Math.max(0, en.hp - dmg);
          en.hurtFlash = 0.22;
          const ang = Math.atan2(en.y - state.player.y, en.x - state.player.x);
          en.x = Math.max(240, Math.min(840, en.x + Math.cos(ang) * 55));
          en.y = Math.max(240, Math.min(500, en.y + Math.sin(ang) * 40));
          yq.floats.push({ x: en.x, y: en.y - 42, text: `КРИТ -${dmg}!`, color: "#ffe066", life: 0.9 });
          if (en.hp <= 0) en.state = "ko";
        }
      });
      checkYardWaveClear();
      syncYardScenarioHud();
      return;
    }

    if (yq.punchCd > 0) return;
    yq.punchCd = 0.22;
    yq.comboStep = (yq.comboStep + 1) % 3;

    // Авто-поворот и лёгкий шаг к ближайшему гопнику!
    let nearest = alive[0];
    let bestD = Infinity;
    alive.forEach((e) => {
      const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
      if (d < bestD) { bestD = d; nearest = e; }
    });
    const ang = Math.atan2(nearest.y - state.player.y, nearest.x - state.player.x);
    state.player.facingLeft = Math.cos(ang) < 0;
    state.player.dir = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))
      ? (Math.cos(ang) < 0 ? "left" : "right")
      : (Math.sin(ang) < 0 ? "up" : "down");

    if (bestD < 140 && bestD > 32) {
      const stepX = state.player.x + Math.cos(ang) * 20;
      const stepY = state.player.y + Math.sin(ang) * 16;
      if (stepX >= 230 && stepX <= 850) state.player.x = stepX;
      if (stepY >= 235 && stepY <= 510) state.player.y = stepY;
    }

    yq.slashes.push({ x: state.player.x + Math.cos(ang) * 24, y: state.player.y - 20 + Math.sin(ang) * 16, ang, r: 44, isUlt: false, life: 0.16 });
    sqTone(yq.comboStep === 2 ? 190 : 280, 0.06, "triangle", 0.055, 110);

    let hitAny = false;
    const hitWords = ["БАМ!", "ТЫЩ!", "ХРЯСЬ!"];
    alive.forEach((en) => {
      const d = Math.hypot(en.x - (state.player.x + Math.cos(ang) * 20), en.y - (state.player.y + Math.sin(ang) * 14));
      if (d < 72) {
        hitAny = true;
        const dmg = yq.comboStep === 2 ? 15 : 10;
        en.hp = Math.max(0, en.hp - dmg);
        en.hurtFlash = 0.16;
        en.state = en.hp <= 0 ? "ko" : "hurt";
        en.timer = en.hp <= 0 ? 99 : 0.24;
        const kb = yq.comboStep === 2 ? 34 : 18;
        en.x = Math.max(240, Math.min(840, en.x + Math.cos(ang) * kb));
        en.y = Math.max(240, Math.min(500, en.y + Math.sin(ang) * (kb * 0.7)));
        yq.ult = Math.min(100, yq.ult + 16);
        yq.floats.push({ x: en.x, y: en.y - 38, text: `${hitWords[yq.comboStep]} -${dmg}`, color: yq.comboStep === 2 ? "#ffe066" : "#ff99ac", life: 0.75 });
        for (let k = 0; k < 6; k++) {
          state.mapSparks.push({ x: en.x, y: en.y - 20, vx: (Math.random() - 0.5) * 150, vy: -40 - Math.random() * 80, col: k % 2 ? "#ffe066" : "#ffffff", life: 0.4 });
        }
      }
    });

    if (hitAny) {
      state.camShake = Math.max(state.camShake, yq.comboStep === 2 ? 5.5 : 3);
      state.hitstop = yq.comboStep === 2 ? 0.032 : 0.015;
      sqTone(120, 0.08, "square", 0.06, 60);
      checkYardWaveClear();
      syncYardScenarioHud();
    }
  }

  function checkYardWaveClear() {
    const yq = state.yardQuest;
    if (!yq) return;
    const alive = yq.enemies.filter((e) => e.hp > 0);
    if (alive.length > 0) return;

    if (yq.wave === 1) {
      yq.wave = 2;
      yq.enemies = makeYardWave(2);
      yq.quote = "«А ну сюда! Ща Главарь Борзый разберётся!»";
      setSpeech("Эй, Борзый, тут дерзкий! Покажи ему!", 2.5, "gopnik", "happy");
      sqTone(160, 0.2, "sawtooth", 0.06, 95);
      yq.floats.push({ x: 540, y: 260, text: "ВОЛНА 2: ГЛАВАРЬ БОРЗЫЙ!", color: "#ff4d6d", life: 1.5 });
      return;
    }

    // ПОБЕДА ВО ДВОРЕ ДАШИ -> СТРЕЛКА УКАЗЫВАЕТ ЗАЙТИ В ПОДЪЕЗД №2 (НИКАКИХ ПОЦЕЛУЕВ НА МОРОЗЕ В СНЕГУ!)
    window.__yardGopniksDefeated = true;
    state.gymDone.add("yard_gopniks");
    saveStory();
    state.celebrateTimer = 1.6;
    state.camShake = 7;
    stopYardScenario();
    updateInteriorHud();
    unlockAchievement("yard_hero", "Защитник Даши");
    for (let k = 0; k < 24; k++) {
      const ang = (Math.PI * 2 * k) / 24;
      state.mapSparks.push({ x: state.player.x, y: state.player.y - 24, vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 90 - 50, col: k % 2 ? "#ff4d6d" : "#ffe066", life: 0.9, heart: k % 3 === 0 });
    }
    updateQuestPill();
    setSpeech("Гопники разбежались! Пойдём скорее греться в твой подъезд №2 (нажми E у двери)!", 5.0, "misha", "love");
  }

  function startPorchMakeoutScene() {
    if (!state.interior || state.interior.landmark !== "podiezd") return;
    if (state.yardQuest || state.porchScene || state.dialogueSeq || state.overlayActive) return;
    clearInputs();
    const nookX = 468;
    const nookY = 172;
    state.player.x = nookX;
    state.player.y = nookY;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.target = null;
    state.player.path = [];
    state.player.frame = 0;
    state.player.dir = "down";
    state.emote = null;
    if (state.interior) state.interior.autoKissGuided = true;
    playDialogueSeq([
      { who: "dasha", text: "Ну всё, я дома…", expr: "love" },
      { who: "misha", text: "Пойдём в наш уголок у окна между лестницами — без долгого поцелуя не отпущу", expr: "love" },
    ], () => {
      if (!state.interior || state.interior.landmark !== "podiezd") return;
      clearInputs();
      hideDialogue();
      window.__podiezdKissActive = true;
      state.porchScene = { x: nookX, y: nookY, t: 0, dur: 4.0 };
      state.emote = { kind: "makeout", t: 0, dur: 4.15, sparkT: 0, bumped: false };
      const capEl = $("cine-caption");
      if (capEl) capEl.textContent = "Подъезд №2 · Наш тёплый уголок у окна между лестницами";
      document.body.classList.add("cinematic-open");
      $("map-prompt").classList.add("hidden");
      playSfx("ach");
    }, { focus: { x: nookX, y: nookY - 22, z: 1.40, zTouch: 1.30 } });
  }

  function finishPorchMakeoutScene() {
    if (!state.porchScene) return;
    const nookX = state.porchScene.x;
    const nookY = state.porchScene.y;
    state.porchScene = null;
    window.__podiezdKissActive = false;
    state.emote = null;
    if (!state.cinematic && !state.storyCutscene) {
      document.body.classList.remove("cinematic-open");
    }
    clearInputs();
    state.story.nov = true;
    saveStory();
    advanceChronologyHint(true);
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateInteriorHud();
    updateQuestPill();
    playDialogueSeq([
      { who: "dasha", text: "Как всегда, простояли в подъезде у окна полчаса… люблю тебя", expr: "love" },
      { who: "misha", text: "Каждый раз, когда провожаю тебя — лучший момент дня", expr: "love" },
    ], () => {
      state.story.nov = true;
      saveStory();
      advanceChronologyHint(true);
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      updateInteriorHud();
      updateQuestPill();
    }, { focus: { x: nookX, y: nookY - 20, z: 1.34, zTouch: 1.24 } });
  }

  function updatePodiezdScenario(dt) {
    updateQuestPill();
    if (state.porchScene) {
      state.porchScene.t += dt;
      if (state.porchScene.t >= state.porchScene.dur) {
        finishPorchMakeoutScene();
      }
      return;
    }
    if (!state.interior || state.interior.landmark !== "podiezd") return;
    const activeQ = getActiveQuestId();
    // На Шаге 7 подход в уютный уголок у окна между лестницами автоматически запускает долгий романтичный поцелуй!
    if (!state.story.nov && activeQ !== "q-autumn" && !state.interior.autoKissGuided && !state.dialogueSeq && !state.overlayActive) {
      if (Math.hypot(state.player.x - 468, state.player.y - 172) < 42) {
        state.interior.autoKissGuided = true;
        startPorchMakeoutScene();
      }
    }
  }

  function updateYardScenario(dt) {
    const isAutumnVisit = getActiveQuestId() === "q-autumn";
    window.__yardPeacefulAutumn = isAutumnVisit;
    if (isAutumnVisit) {
      updateQuestPill();
      return;
    }
    if (!state.yardQuest) {
      updateQuestPill();
      if (!state.gymDone.has("yard_gopniks") && !state.yardQuestPlayed && !state.car && !state.swing && state.player.y < 410) {
        startYardScenario();
      }
      return;
    }

    const yq = state.yardQuest;
    for (let i = yq.floats.length - 1; i >= 0; i--) {
      yq.floats[i].y -= 34 * dt;
      yq.floats[i].life -= dt;
      if (yq.floats[i].life <= 0) yq.floats.splice(i, 1);
    }
    for (let i = yq.slashes.length - 1; i >= 0; i--) {
      yq.slashes[i].life -= dt;
      if (yq.slashes[i].life <= 0) yq.slashes.splice(i, 1);
    }

    if (yq.stage === "intro") {
      yq.timer -= dt;
      if (yq.timer <= 0) {
        yq.stage = "fight";
        yq.quote = yardControlsHint();
        setSpeech("Даша, отойди к подъезду - я сам разберусь!", 3, "misha", "battle");
        syncYardScenarioHud();
      }
      return;
    }
    if (yq.stage !== "fight") return;

    yq.invuln = Math.max(0, yq.invuln - dt);
    yq.dashCd = Math.max(0, yq.dashCd - dt);
    yq.punchCd = Math.max(0, yq.punchCd - dt);
    yq.ultFlash = Math.max(0, yq.ultFlash - dt);
    yq.healCooldown = Math.max(0, yq.healCooldown - dt);

    // Даша кидает сердечко поддержки, если здоровье <= 3!
    if (yq.hp <= 3 && yq.healCooldown <= 0 && yq.pickups.length === 0) {
      yq.healCooldown = 9;
      yq.pickups.push({ x: 540 + (Math.random() - 0.5) * 180, y: 290 + Math.random() * 120, life: 8 });
      yq.floats.push({ x: yq.dashaX, y: yq.dashaY - 40, text: " ДЕРЖИСЬ, МИША!", color: "#ff99ac", life: 1.3 });
    }
    for (let i = yq.pickups.length - 1; i >= 0; i--) {
      const pk = yq.pickups[i];
      pk.life -= dt;
      if (Math.hypot(pk.x - state.player.x, pk.y - state.player.y) < 34) {
        yq.hp = Math.min(yq.maxHp, yq.hp + 2);
        yq.ult = Math.min(100, yq.ult + 20);
        yq.floats.push({ x: pk.x, y: pk.y - 18, text: "+2  ЛЮБОВЬ ДАШИ!", color: "#7be088", life: 1.1 });
        sqTone(660, 0.1, "square", 0.05, 990);
        yq.pickups.splice(i, 1);
        syncYardScenarioHud();
        continue;
      }
      if (pk.life <= 0) yq.pickups.splice(i, 1);
    }

    if (yq.dashTimer > 0) {
      yq.dashTimer -= dt;
      const nx = state.player.x + yq.dashVx * dt;
      const ny = state.player.y + yq.dashVy * dt;
      if (nx >= 230 && nx <= 850) state.player.x = nx;
      if (ny >= 235 && ny <= 510) state.player.y = ny;
      yq.trails.push({ x: state.player.x, y: state.player.y, life: 0.2 });
    }
    for (let i = yq.trails.length - 1; i >= 0; i--) {
      yq.trails[i].life -= dt;
      if (yq.trails[i].life <= 0) yq.trails.splice(i, 1);
    }

    function hitMisha() {
      if (yq.invuln > 0) return;
      yq.hp -= 1;
      yq.invuln = 1.2;
      state.camShake = Math.max(state.camShake, 7.5);
      state.damageVignette = 1;
      state.hitstop = 0.035;
      sqTone(140, 0.16, "sawtooth", 0.06, 80);
      yq.floats.push({ x: state.player.x, y: state.player.y - 36, text: "-1  ОЙ!", color: "#ff4d6d", life: 0.9 });
      if (yq.hp <= 0) {
        yq.hp = 4;
        yq.invuln = 1.2;
        yq.seeds = [];
        yq.enemies.forEach((en) => {
          if (en.hp <= 0) return;
          const a = Math.atan2(en.y - state.player.y, en.x - state.player.x);
          en.x = Math.max(240, Math.min(840, en.x + Math.cos(a) * 52));
          en.y = Math.max(240, Math.min(500, en.y + Math.sin(a) * 40));
        });
        yq.floats.push({ x: state.player.x, y: state.player.y - 44, text: "+4  ВТОРОЕ ДЫХАНИЕ!", color: "#7be088", life: 1.1 });
        setSpeech("Миша, держись!!  Я рядом!", 2.5, "dasha", "love");
      }
      syncYardScenarioHud();
    }

    // ИИ гопников (преследуют, замахиваются кулаком, иногда кидают семечку!)
    yq.enemies.forEach((en) => {
      if (en.hp <= 0) return;
      en.hurtFlash = Math.max(0, en.hurtFlash - dt);
      en.cd = Math.max(0, en.cd - dt);
      const dx = state.player.x - en.x;
      const dy = state.player.y - en.y;
      const dist = Math.hypot(dx, dy) || 1;
      en.facingLeft = dx < 0;

      if (en.state === "hurt") {
        en.timer -= dt;
        if (en.timer <= 0) en.state = "walk";
      } else if (en.state === "windup") {
        en.timer -= dt;
        if (en.timer <= 0) {
          en.state = "attack";
          en.timer = 0.24;
          en.cd = en.variant === "boss_gopnik" ? 1.1 : 1.4;
          if (dist < (en.variant === "boss_gopnik" ? 72 : 56)) {
            hitMisha();
          }
        }
      } else if (en.state === "attack") {
        en.timer -= dt;
        if (en.timer <= 0) en.state = "walk";
      } else {
        const spd = en.variant === "skinny" ? 98 : en.variant === "boss_gopnik" ? 86 : 82;
        if (dist > 48) {
          en.x += (dx / dist) * spd * dt;
          en.y += (dy / dist) * spd * dt;
        } else if (en.cd <= 0) {
          en.state = "windup";
          en.timer = en.variant === "boss_gopnik" ? 0.36 : 0.45;
        }
        // Дальняя атака семечкой
        if (en.variant === "skinny" && dist > 110 && en.cd <= 0) {
          en.cd = 2.6;
          yq.seeds.push({ x: en.x, y: en.y - 20, vx: (dx / dist) * 195, vy: (dy / dist) * 195 });
        }
      }
    });

    for (let i = yq.seeds.length - 1; i >= 0; i--) {
      const sd = yq.seeds[i];
      sd.x += sd.vx * dt;
      sd.y += sd.vy * dt;
      if (Math.hypot(sd.x - state.player.x, sd.y - (state.player.y - 16)) < 20) {
        hitMisha();
        yq.seeds.splice(i, 1);
        continue;
      }
      if (sd.x < 180 || sd.x > 900 || sd.y < 210 || sd.y > 540) yq.seeds.splice(i, 1);
    }
  }

  function drawYardScenarioWorld(ctx, t) {
    const yq = state.yardQuest;
    if (!yq) return;

    // Даша стоит в безопасности у подъезда и болеет за Мишу!
    const cheerHop = yq.stage === "fight" ? Math.round(Math.abs(Math.sin(t * 7)) * 3) : 0;
    window.PixelSprites.drawCharacter(ctx, "dasha", yq.dashaX - 18, yq.dashaY - 52 - cheerHop, 2.3, 0, true, false, "down");
    window.PixelSprites.drawPixelHeart(ctx, yq.dashaX - 6, yq.dashaY - 64 + Math.round(Math.sin(t * 5)) * 2, 2, "#ff4d6d", "#ffd0d9");

    // Бонусы-сердечки от Даши
    yq.pickups.forEach((pk) => {
      const bob = Math.round(Math.sin(t * 7) * 4);
      window.PixelSprites.drawPixelHeart(ctx, pk.x - 10, pk.y - 10 + bob, 3, "#ff4d6d", "#fff0f3");
    });

    // Шлейф рывка Миши
    yq.trails.forEach((tr) => {
      ctx.fillStyle = `rgba(114, 239, 221, ${(tr.life * 2.4).toFixed(2)})`;
      ctx.fillRect(Math.round(tr.x - 16), Math.round(tr.y - 44), 32, 46);
    });

    // Гопники!
    yq.enemies.forEach((en) => {
      if (window.PixelSprites && window.PixelSprites.drawGopnik) {
        window.PixelSprites.drawGopnik(ctx, en.x, en.y, en.variant === "boss_gopnik" ? 2.4 : 2.1, {
          t,
          variant: en.variant,
          state: en.hp <= 0 ? "ko" : en.state,
          facingLeft: en.facingLeft,
          hurtFlash: en.hurtFlash > 0,
        });
      }
      if (en.hp > 0 && en.hp < en.maxHp) {
        const bw = 36;
        ctx.fillStyle = "#14161e";
        ctx.fillRect(Math.round(en.x - bw / 2 - 1), Math.round(en.y - 78), bw + 2, 6);
        ctx.fillStyle = "#ff2e4c";
        ctx.fillRect(Math.round(en.x - bw / 2), Math.round(en.y - 77), Math.round((en.hp / en.maxHp) * bw), 4);
      }
    });
  }

  function drawYardScenarioFront(ctx) {
    const yq = state.yardQuest;
    if (!yq) return;

    // Ударные дуги кулаков Миши
    yq.slashes.forEach((sl) => {
      ctx.save();
      ctx.strokeStyle = sl.isUlt ? "#ff4d6d" : "#ffe066";
      ctx.lineWidth = sl.isUlt ? 6 : 4;
      ctx.beginPath();
      if (sl.isUlt) {
        ctx.arc(Math.round(sl.x), Math.round(sl.y), sl.r * (1 - sl.life * 2), 0, Math.PI * 2);
      } else {
        ctx.arc(Math.round(sl.x), Math.round(sl.y), 24, sl.ang - 0.9, sl.ang + 0.9);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Летящие семечки гопников
    yq.seeds.forEach((sd) => {
      ctx.fillStyle = "#14161e";
      ctx.fillRect(Math.round(sd.x - 4), Math.round(sd.y - 4), 8, 8);
      ctx.fillStyle = "#485266";
      ctx.fillRect(Math.round(sd.x - 2), Math.round(sd.y - 2), 4, 4);
    });

    if (yq.ultFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 102, ${(yq.ultFlash * 0.4).toFixed(2)})`;
      ctx.fillRect(200, 220, 680, 320);
    }
  }

  function drawInteriorScene(ctx, vw, vh, t) {
    const room = state.interior.room;
    const z = Math.max(1, state.camZoom.cur || 1);
    const viewW = z > 1.001 ? Math.max(240, Math.min(room.w, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(150, Math.min(room.h, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;
    const shX = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const shY = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const rawCamX = viewW < room.w ? Math.max(0, Math.min(room.w - viewW, state.camera.x)) : -(viewW - room.w) / 2;
    const rawCamY = viewH < room.h ? Math.max(0, Math.min(room.h - viewH, state.camera.y)) : -(viewH - room.h) / 2;
    const camX = Math.floor(rawCamX / 2) * 2 + shX;
    const camY = Math.floor(rawCamY / 2) * 2 + shY;
    const zx = z > 1.001 ? (vw / Math.max(1, viewW)) : 1;
    const zy = z > 1.001 ? (vh / Math.max(1, viewH)) : 1;
    const pctx = ctx;

    // Прямой чёткий 1:1 рендер интерьера в видимый #map-canvas (без промежуточного mapPixCanvas!)
    pctx.save();
    pctx.setTransform(zx, 0, 0, zy, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = room.bgColor || "#12151e";
    pctx.fillRect(0, 0, viewW + 4, viewH + 4);
    pctx.translate(-camX, -camY);

    room.drawBackground(pctx, t, state.player, drawCoupleReflection);

    // Следы ботинок на снегу во дворе Даши
    if (state.interior.landmark === "dasha_house" && state.footprints.length) {
      state.footprints.forEach((fp) => {
        if (fp.max) drawBootPrint(pctx, fp.x, fp.y, fp.horiz, fp.flip, (fp.life / fp.max) * 1.6, "snow");
      });
    }

    // Пиксельные интерактивные площадки внутри помещения (скрываем во время gymLive, кат-сцен, поз отдыха и школьного сценария!)
    if (!state.schoolQuest && !state.gymLive && !state.cinematic && !state.porchScene && !state.worldPose) {
      (room.interactables || []).forEach((it) => {
        const isNear = state.nearSpot && state.nearSpot.id === it.id;
        const pulse = Math.round(Math.sin(t * 4.5) * 2) * 2;
        if (it.kind === "calendar" || it.kind === "podiezd_enter" || it.kind === "dasha_apt" || it.kind === "podiezd_window") {
          drawPixelPad(pctx, it.x, it.y, 18 + pulse, 14 + Math.round(pulse * 0.5), isNear ? "rgba(255, 224, 125, 0.36)" : "rgba(255, 77, 109, 0.24)", isNear ? "#ffe07d" : "#ff4d6d");
          window.PixelSprites.drawPixelHeart(pctx, it.x - 6, it.y - 6, 2, isNear ? "#ffe07d" : "#ff4d6d", "#fff0f3");
        } else if (it.kind === "minigame" || it.kind === "school_scenario") {
          const completed = it.kind === "school_scenario" ? state.gymDone.has("koroleva_boss") : state.gymDone.has(it.gameId);
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            16 + pulse,
            14 + Math.round(pulse * 0.5),
            completed ? "rgba(123, 224, 136, 0.32)" : (isNear ? "rgba(255, 224, 125, 0.42)" : "rgba(255, 122, 56, 0.28)"),
            completed ? "#7be088" : (isNear ? "#ffe07d" : "#ff8547")
          );
        } else if (it.kind === "gym_lounge" || it.kind === "gym_studio") {
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            15 + pulse,
            12 + Math.round(pulse * 0.5),
            isNear ? "rgba(255, 224, 125, 0.42)" : "rgba(114, 239, 221, 0.24)",
            isNear ? "#ffe07d" : "#72efdd"
          );
        } else if (it.kind === "shop_item") {
          const picked = state.story.bag.includes(it.item) || state.story.july >= 2;
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            16 + pulse,
            14 + Math.round(pulse * 0.5),
            picked ? "rgba(123, 224, 136, 0.34)" : (isNear ? "rgba(255, 224, 125, 0.44)" : "rgba(255, 122, 56, 0.28)"),
            picked ? "#7be088" : (isNear ? "#ffe07d" : "#ff8547")
          );
        } else if (it.kind === "shop_pay") {
          const paid = state.story.july >= 2;
          const ready = state.story.bag.includes("soda") && state.story.bag.includes("hrumki");
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            18 + pulse,
            14 + Math.round(pulse * 0.5),
            paid ? "rgba(123, 224, 136, 0.34)" : (ready || isNear ? "rgba(255, 224, 125, 0.44)" : "rgba(217, 37, 46, 0.24)"),
            paid ? "#7be088" : (ready || isNear ? "#ffe07d" : "#ff6b6b")
          );
        } else if (it.kind === "cafe_order" || it.kind === "cafe_treat" || it.kind === "cafe_sit") {
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            15 + pulse,
            12 + Math.round(pulse * 0.5),
            isNear ? "rgba(255, 224, 125, 0.44)" : "rgba(255, 168, 96, 0.26)",
            isNear ? "#ffe07d" : "#ffad66"
          );
        } else if (it.kind === "flavor" || it.kind === "swing") {
          drawPixelPad(pctx, it.x, it.y, 10 + pulse, 8, isNear ? "rgba(255, 224, 125, 0.35)" : "rgba(255, 224, 125, 0.16)", isNear ? "#fff5cc" : "#ffe07d");
          pctx.fillStyle = isNear ? "#fff5cc" : "#ffe07d";
          pctx.fillRect(Math.round(it.x / 2) * 2 - 2, Math.round(it.y / 2) * 2 - 2, 4, 4);
        }
      });
    }

    if (state.player.target && !state.cinematic) {
      const pulse = 6 + Math.round(Math.sin(t * 8)) * 2;
      drawPixelPad(pctx, state.player.target.x, state.player.target.y, pulse, Math.max(4, Math.round(pulse * 0.6)), "rgba(255, 224, 125, 0.16)", "#ffe07d");
    }

    // Бесшовный рендер школьного сценария (учитель/Королёва/снаряды/бонусы прямо внутри класса!)
    if (state.schoolQuest) {
      drawSchoolScenarioWorld(pctx, t);
    }

    // Акт 3 / Миссия у дома Даши: ЗАЩИТА ОТ ГОПНИКОВ!
    if (state.yardQuest) {
      drawYardScenarioWorld(pctx, t);
    }

    // Честная Y-сортировка мебели, тренажёров, перегородок, NPC, упражнений и пары!
    const blinkSkip = (state.schoolQuest && state.schoolQuest.stage === "boss_fight"
      && state.schoolQuest.invuln > 0 && state.schoolQuest.dashTimer <= 0
      && Math.floor(t * 20) % 2 === 0)
      || (state.yardQuest && state.yardQuest.stage === "fight"
      && state.yardQuest.invuln > 0 && state.yardQuest.dashTimer <= 0
      && Math.floor(t * 20) % 2 === 0);
    if (state.interior.landmark === "dasha_house") {
      drawYardVehicles(pctx, t);
    }

    const hideRoomNpcs = Boolean(
      state.schoolQuest
      || state.yardQuest
      || (state.interior.landmark === "dasha_house" && !state.gymDone.has("yard_gopniks") && getActiveQuestId() !== "q-autumn")
      || (state.cinematic && state.cinematic.hideNpcs)
    );
    const depthList = [];
    if (typeof room.getDepthObjects === "function") {
      const objs = room.getDepthObjects(t, state.player, {
        gymLive: state.gymLive,
        worldPose: state.worldPose,
        hideNpcs: hideRoomNpcs,
      });
      for (let i = 0; i < objs.length; i++) depthList.push(objs[i]);
    }
    if (window.PixelInteriors && window.PixelInteriors.getRoomNpcDepthObjects) {
      const npcs = window.PixelInteriors.getRoomNpcDepthObjects(room.id, t, hideRoomNpcs);
      for (let i = 0; i < npcs.length; i++) depthList.push(npcs[i]);
    }

    if (state.gymLive && typeof room.drawExercise === "function") {
      const exY = {
        bar: 578,
        kettlebell: 232,
        true_machine: 480,
        treadmill: 622,
        bench: 590,
      }[state.gymLive.gameId] || Math.round(state.gymLive.y);
      depthList.push({
        y: exY,
        draw: (c) => room.drawExercise(c, state.gymLive.gameId, state.gymLive.lift, t),
      });
    } else if (state.worldPose && state.worldPose.kind === "gym_studio_stretch" && typeof room.drawGymStudioStretch === "function") {
      depthList.push({
        y: 238,
        draw: (c) => room.drawGymStudioStretch(c, t),
      });
    } else if (state.worldPose && state.worldPose.kind === "gym_lounge_sit") {
      // Уже нарисованы на красном диване внутри drawLoungeSofas (y=300)!
    } else if (state.swing && state.interior.landmark === "dasha_house") {
      depthList.push({
        y: 342,
        draw: (c) => drawSwingScene(c, t),
      });
    } else if (!blinkSkip && !state.car && !state.swing) {
      depthList.push({
        y: Math.round(state.player.y),
        draw: (c) => drawCoupleOnMap(c, t, true),
      });
    }

    depthList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < depthList.length; i++) {
      depthList[i].draw(pctx);
    }

    // Пиксельные снаряды и эффекты поверх пары в бою с Королёвой / гопниками
    if (state.schoolQuest) {
      drawSchoolScenarioFront(pctx, t);
    }
    if (state.yardQuest) {
      drawYardScenarioFront(pctx, t);
    }

    // Праздничные пиксельные искорки и сердечки в простое
    state.mapSparks.forEach((sp) => {
      if (sp.heart && window.PixelSprites) {
        window.PixelSprites.drawPixelHeart(pctx, Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, 1, sp.col, "#ffd0d9");
      } else {
        const sz = sp.size || 4;
        pctx.fillStyle = sp.col;
        pctx.fillRect(Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, sz, sz);
      }
    });

    // Потолочные светильники и пылинки СТРОГО до виджета упражнения, чтобы не резать прогресс-бары!
    if (typeof room.drawOverlay === "function") {
      room.drawOverlay(pctx, t);
    }
    if (state.gymLive) {
      drawGymLiveBar(pctx, state.gymLive, t);
    }
    pctx.restore();

    // Чёткие кириллические таблички 1:1 в device pixels на #map-text-canvas (CrispText) + debug-оверлей!
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (state.debugCollisions && state.interior && state.interior.room) {
      ctx.save();
      ctx.setTransform(zx, 0, 0, zy, 0, 0);
      drawDebugCollisionsInterior(ctx, state.interior.room, camX, camY);
      ctx.restore();
    }

    CrispText.begin(camX, camY, viewW, viewH);
    drawSlapEmotePopText();
    if (state.gymLive) {
      const g = state.gymLive;
      const tagTxt = window.GymCanvasGames
        ? window.GymCanvasGames.getTagText(g)
        : `${g.title} · ${g.reps}/${g.goal}`;
      const tagPos = window.GymCanvasGames && window.GymCanvasGames.getTagPos
        ? window.GymCanvasGames.getTagPos(g)
        : { x: g.x, y: g.y - 102 };
      CrispText.tag(tagPos.x, tagPos.y, tagTxt, "#ffe07d", "#ffffff");
    }

    if (Array.isArray(room.labels) && !state.cinematic) {
      room.labels.forEach((l) => {
        if (l.bg || l.border) {
          CrispText.tag(l.x, l.y, l.text, l.border || "#ffe07d", l.color || "#ffffff", l.bg);
        } else {
          CrispText.label(l.x, l.y, l.text, {
            color: l.color || "#ffffff",
            size: l.size || 12,
            outline: l.outline || "#17141a",
            align: l.align || "center",
          });
        }
      });
    }

    if (!state.schoolQuest && !state.yardQuest && !state.cinematic && !state.porchScene && !state.gymLive && !state.worldPose) {
      (room.interactables || []).forEach((it) => {
        const isNear = state.nearSpot && state.nearSpot.id === it.id;
        const bobY = Math.round(Math.sin(t * 4.2 + it.x * 0.02) * 2.5);
        if ((it.kind === "calendar" || it.kind === "podiezd_enter" || it.kind === "dasha_apt" || it.kind === "podiezd_window") && it.shortLabel) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#ff4d6d", "#fff8ea");
        } else if (it.kind === "swing" && it.shortLabel && !state.swing) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#3b8ce0", "#ffffff");
        } else if (it.kind === "minigame" || it.kind === "school_scenario" || it.kind === "yard_scenario") {
          const completed = it.kind === "school_scenario"
            ? state.gymDone.has("koroleva_boss")
            : it.kind === "yard_scenario"
              ? state.gymDone.has("yard_gopniks")
              : state.gymDone.has(it.gameId);
          CrispText.label(it.x, it.y + 5, completed ? "" : "▶", {
            color: completed ? "#d8ffe0" : "#fff8e8",
            size: 12,
            outline: "#17141a",
          });
          if (it.shortLabel) {
            CrispText.tag(
              it.x,
              it.y - 24 + bobY,
              completed ? `${it.shortLabel} ` : it.shortLabel,
              completed ? "#3fb555" : (isNear ? "#ffe07d" : "#ff7b39"),
              "#ffffff"
            );
          }
        } else if ((it.kind === "gym_lounge" || it.kind === "gym_studio") && it.shortLabel && !state.worldPose) {
          CrispText.tag(it.x, it.y - 24 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#56d6c4", "#ffffff");
        } else if (it.kind === "shop_item") {
          const picked = state.story.bag.includes(it.item) || state.story.july >= 2;
          CrispText.label(it.x, it.y + 5, picked ? "" : "▶", {
            color: picked ? "#d8ffe0" : "#fff8e8",
            size: 12,
            outline: "#17141a",
          });
          if (it.shortLabel) {
            CrispText.tag(
              it.x,
              it.y - 24 + bobY,
              picked ? `${it.shortLabel} ` : it.shortLabel,
              picked ? "#3fb555" : (isNear ? "#ffe07d" : "#ff7b39"),
              "#ffffff"
            );
          }
        } else if (it.kind === "shop_pay") {
          const paid = state.story.july >= 2;
          const ready = state.story.bag.includes("soda") && state.story.bag.includes("hrumki");
          CrispText.label(it.x, it.y + 5, paid ? "" : "▶", {
            color: paid ? "#d8ffe0" : "#fff8e8",
            size: 12,
            outline: "#17141a",
          });
          if (it.shortLabel) {
            CrispText.tag(
              it.x,
              it.y - 24 + bobY,
              paid ? `${it.shortLabel} ` : it.shortLabel,
              paid ? "#3fb555" : (ready || isNear ? "#ffe07d" : "#ff7b39"),
              "#ffffff"
            );
          }
        } else if ((it.kind === "cafe_order" || it.kind === "cafe_treat" || it.kind === "cafe_sit") && it.shortLabel) {
          CrispText.tag(it.x, it.y - 24 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#ff9b54", "#ffffff");
        }
      });
    }

    // Всплывающие цифры урона / бонусов прямо внутри класса / двора!
    const activeFloats = state.schoolQuest
      ? state.schoolQuest.floats
      : (state.yardQuest ? state.yardQuest.floats : []);
    if (activeFloats.length) {
      activeFloats.forEach((f) => {
        CrispText.label(f.x, f.y, f.text, {
          size: 24,
          color: f.color,
          outline: "#0b0d14",
          alpha: Math.min(1, f.life * 1.4),
        });
      });
    }

    if (state.damageVignette > 0.02) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(220, 24, 48, ${(state.damageVignette * 0.28).toFixed(2)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawMiniMap(mctx, mw, mh, t) {
    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = "#b8cbe3";
    mctx.fillRect(0, 0, mw, mh);

    const sx = mw / WORLD.w;
    const sy = mh / WORLD.h;

    // Заснеженный школьный стадион
    mctx.fillStyle = "#947a80";
    mctx.beginPath();
    mctx.ellipse(765 * sx, 278 * sy, 130 * sx, 92 * sy, 0, 0, Math.PI * 2);
    mctx.fill();

    // Асфальтовая дорога (маршрут №30)
    mctx.fillStyle = "#2b2f3a";
    mctx.fillRect(0, WORLD.roadTop * sy, mw, (WORLD.roadBottom - WORLD.roadTop) * sy);
    mctx.fillStyle = "#ffe066";
    mctx.fillRect(0, ((WORLD.roadTop + WORLD.roadBottom) / 2) * sy, mw, 1);

    // Наши реальные места (Гимназия, Остановки №30, Астрон)
    getInteractiveSpots().forEach((sp) => {
      mctx.fillStyle = sp.kind === "building" ? "#ff6829" : "#66b2ff";
      mctx.fillRect(Math.round(sp.x * sx - 3), Math.round(sp.y * sy - 3), 6, 6);
    });

    // Жёлтая точка маршрутки №30
    mctx.fillStyle = "#ffe066";
    mctx.fillRect(Math.round(state.bus.x * sx - 3), Math.round(state.bus.y * sy - 2), 7, 4);

    // Мигающая точка игрока
    mctx.fillStyle = Math.sin(t * 8) > 0 ? "#ffffff" : "#ff4d6d";
    mctx.fillRect(Math.round(state.player.x * sx - 3), Math.round(state.player.y * sy - 3), 6, 6);
  }

  /* -------------------- Пиксельный джойстик в стиле Minecraft Bedrock и тап по карте -------------------- */
  function bindGamepad() {
    const joy = $("touch-dpad");
    const knob = $("mc-joy-knob");
    if (joy && knob) {
      let joyPointerId = null;
      let joyTouchId = null;
      const DEAD = 7;

      const resetJoystick = () => {
        state.joyVec = null;
        joy.classList.remove("is-active");
        knob.style.transform = "translate3d(0px, 0px, 0)";
      };

      const applyJoyPoint = (clientX, clientY) => {
        const rect = joy.getBoundingClientRect();
        const kRect = knob.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const maxTravel = Math.max(20, Math.round((rect.width - kRect.width) * 0.5 - 4));

        // Квадратное ограничение ползунка внутри квадратной рамки (1-в-1 как в Minecraft Bedrock)
        const kx = Math.max(-maxTravel, Math.min(maxTravel, dx));
        const ky = Math.max(-maxTravel, Math.min(maxTravel, dy));
        knob.style.transform = `translate3d(${Math.round(kx)}px, ${Math.round(ky)}px, 0)`;

        const dist = Math.hypot(dx, dy);
        if (dist < DEAD) {
          state.joyVec = null;
          return;
        }

        const fullR = Math.max(14, maxTravel * 0.80);
        const mag = Math.min(1, (dist - DEAD) / Math.max(1, fullR - DEAD));
        state.joyVec = { x: (dx / dist) * mag, y: (dy / dist) * mag };

        state.trail.targetS = null;
        state.trail.targetOff = null;
        state.trail.targetX = null;
        state.trail.targetY = null;
        state.trail.route = [];
        state.trail.pendingSpot = null;
        state.trail.pendingSit = null;
        state.player.target = null;
        state.player.path = [];
        state.player.pendingSpot = null;
      };

      const findChangedTouch = (touchList, id) => {
        if (!touchList || id === null) return null;
        for (let i = 0; i < touchList.length; i++) {
          if (touchList[i].identifier === id) return touchList[i];
        }
        return null;
      };

      joy.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (state.screen !== "map" || isIosInstallRequired()) return;
        if (joyTouchId === null && e.changedTouches && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          joyTouchId = t.identifier;
          joyPointerId = null;
          joy.classList.add("is-active");
          applyJoyPoint(t.clientX, t.clientY);
        }
      }, { passive: false });

      joy.addEventListener("touchmove", (e) => {
        e.preventDefault();
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        applyJoyPoint(t.clientX, t.clientY);
      }, { passive: false });

      const releaseJoyTouch = (e) => {
        e.preventDefault();
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        joyTouchId = null;
        resetJoystick();
      };

      joy.addEventListener("touchend", releaseJoyTouch, { passive: false });
      joy.addEventListener("touchcancel", releaseJoyTouch, { passive: false });

      joy.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && "ontouchstart" in window) return;
        if (joyTouchId !== null || state.screen !== "map") return;
        e.preventDefault();
        e.stopPropagation();
        joyPointerId = e.pointerId;
        if (joy.setPointerCapture) {
          try { joy.setPointerCapture(e.pointerId); } catch {}
        }
        joy.classList.add("is-active");
        applyJoyPoint(e.clientX, e.clientY);
      });

      joy.addEventListener("pointermove", (e) => {
        if (joyTouchId !== null || joyPointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        applyJoyPoint(e.clientX, e.clientY);
      });

      const releaseJoyPointer = (e) => {
        if (joyTouchId !== null) return;
        if (joyPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== joyPointerId) return;
        joyPointerId = null;
        resetJoystick();
      };

      joy.addEventListener("pointerup", releaseJoyPointer);
      joy.addEventListener("pointercancel", releaseJoyPointer);
      joy.addEventListener("lostpointercapture", releaseJoyPointer);
      joy.addEventListener("contextmenu", (e) => e.preventDefault());
      joy.addEventListener("selectstart", (e) => e.preventDefault());
    }

    // Тап/клик по канвасу обрабатывает сюжетные диалоги и активные встроенные мини-игры/бои (передвижение по нажатию отключено — Вариант 3А)
    $("map-canvas").addEventListener("pointerdown", () => {
      if ($("trail-chapters-panel") && $("trail-chapters-panel").classList.contains("is-diary-open")) {
        setDiaryMobileOpen(false);
        return;
      }
      if (state.screen !== "map") return;
      if (state.dialogueSeq) {
        playSfx("blip");
        advanceDialogueSeq();
        return;
      }
      if (state.overlayActive || state.storyCutscene || state.actionCutscene || state.cinematic) return;
      if (state.schoolQuest) {
        if (state.schoolQuest.stage === "lesson_notes" || state.schoolQuest.stage === "boss_lost") {
          schoolScenarioAction();
        }
        return;
      }
      if (state.yardQuest) {
        if (state.yardQuest.stage === "fight" || state.yardQuest.stage === "lost") {
          yardScenarioAction();
        }
        return;
      }
      if (state.gymLive) {
        hitGymLive();
      }
    });

    const mapActionBtn = $("btn-map-action");
    if (mapActionBtn) {
      let lastTouchActionAt = 0;
      mapActionBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (isIosInstallRequired()) return;
        lastTouchActionAt = performance.now();
        triggerMapAction();
      }, { passive: false });
      mapActionBtn.addEventListener("click", (e) => {
        if (isIosInstallRequired()) return;
        if (lastTouchActionAt && performance.now() - lastTouchActionAt < 500 && e.detail !== 0) {
          return;
        }
        lastTouchActionAt = 0;
        triggerMapAction();
      });
      mapActionBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      mapActionBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }
    $("map-prompt").addEventListener("click", triggerMapAction);
    if ($("story-overlay")) {
      $("story-overlay").addEventListener("pointerdown", (e) => {
        if (state.overlayActive && typeof state.overlaySkipFn === "function") {
          e.preventDefault();
          e.stopPropagation();
          playSfx("click");
          state.overlaySkipFn();
        }
      });
    }
    if ($("btn-cine-skip")) {
      $("btn-cine-skip").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        skipCinematic();
      });
    }
    if ($("btn-emote")) {
      $("btn-emote").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startEmote();
      });
      updateEmoteLabel();
    }
    if ($("btn-lawn")) {
      $("btn-lawn").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleLawnPose();
      });
      updateLawnButtonLabel();
    }
    const bossDashBtn = $("btn-boss-dash");
    if (bossDashBtn) {
      let lastDashTouchAt = 0;
      const fireBossDash = () => {
        if (state.yardQuest) yardScenarioDash();
        else schoolScenarioDash();
      };
      bossDashBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        e.stopPropagation();
        lastDashTouchAt = performance.now();
        fireBossDash();
      }, { passive: false });
      bossDashBtn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && "ontouchstart" in window) return;
        e.preventDefault();
        if (lastDashTouchAt && performance.now() - lastDashTouchAt < 500) return;
        fireBossDash();
      });
      bossDashBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      bossDashBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }
    const driftBtn = $("btn-car-drift");
    if (driftBtn) {
      let driftTouchId = null;
      const setTouchDrift = (on, e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        state.input.drift = Boolean(on);
        driftBtn.classList.toggle("is-drifting", Boolean(on));
      };
      driftBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (driftTouchId === null && e.changedTouches && e.changedTouches.length > 0) {
          driftTouchId = e.changedTouches[0].identifier;
          setTouchDrift(true, null);
        }
      }, { passive: false });
      const endDriftTouch = (e) => {
        e.preventDefault();
        if (!e.changedTouches || driftTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === driftTouchId) {
            driftTouchId = null;
            setTouchDrift(false, null);
            break;
          }
        }
      };
      driftBtn.addEventListener("touchend", endDriftTouch, { passive: false });
      driftBtn.addEventListener("touchcancel", endDriftTouch, { passive: false });
      driftBtn.addEventListener("pointerdown", (e) => {
        if ((e.pointerType === "touch" && "ontouchstart" in window) || driftTouchId !== null) return;
        try { driftBtn.setPointerCapture(e.pointerId); } catch {}
        setTouchDrift(true, e);
      });
      driftBtn.addEventListener("pointerup", (e) => { if (driftTouchId === null) setTouchDrift(false, e); });
      driftBtn.addEventListener("pointercancel", (e) => { if (driftTouchId === null) setTouchDrift(false, e); });
      driftBtn.addEventListener("lostpointercapture", () => { if (driftTouchId === null) setTouchDrift(false, null); });
      driftBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      driftBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }

    ["screen-map", "screen-title"].forEach((sid) => {
      const scEl = $(sid);
      if (!scEl) return;
      scEl.addEventListener("contextmenu", (e) => e.preventDefault());
      scEl.addEventListener("selectstart", (e) => e.preventDefault());
    });
  }

  /* -------------------- Модалка наших реальных мест -------------------- */
  function openPlacesModal() {
    const grid = $("places-grid");
    grid.innerHTML = "";

    const realPlaces = [
      {
        tag: " МЕДВЕДЕВО",
        name: "Медведевская гимназия",
        sub: "ул. Лермонтова, 13 • зайти внутрь",
        onClick: () => {
          state.player.x = 400;
          state.player.y = 446;
          state.player.target = { x: 400, y: 424 };
        },
      },
      {
        tag: " МАРШРУТ №30",
        name: "Сесть в 30-ю в Медведево",
        sub: "Едем на 30-й за тобой и дальше в «Астрон»!",
        onClick: () => {
          state.player.x = WORLD.stopMedvedevoX;
          state.player.y = 530;
          startMarshrutkaRide("to_astron");
        },
      },
      {
        tag: " ДОМ ДАШИ ",
        name: "ул. Мира, 18 (Двор)",
        sub: "Проводить тебя до подъезда (отбиваемся от гопников!)",
        onClick: () => {
          state.player.x = 1140;
          state.player.y = 452;
          state.player.target = { x: 1140, y: 428 };
          state.player.path = [{ x: 1140, y: 428 }];
        },
      },
      {
        tag: " ЙОШКАР-ОЛА",
        name: "Фитнес-клуб «Астрон»",
        sub: "ул. Йывана Кырли, 42А • 5 тренажёров",
        onClick: () => {
          state.player.x = 1840;
          state.player.y = 456;
          state.player.target = { x: 1840, y: 432 };
        },
      },
      {
        tag: " АЛЬБОМ 2026",
        name: "Календарь (12 месяцев)",
        sub: "Все фотки, голосовые и даты 2026",
        onClick: () => {
          showScreen("calendar");
        },
      },
    ];

    realPlaces.forEach((pl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "place-item";
      btn.innerHTML = `
        <span class="place-item-m">${pl.tag}</span>
        <span class="place-item-p">${escapeHtml(pl.name)}</span>
        <span class="place-item-s">${escapeHtml(pl.sub)}</span>
      `;
      btn.addEventListener("click", () => {
        $("places-modal").classList.add("hidden");
        pl.onClick();
      });
      grid.appendChild(btn);
    });

    $("places-modal").classList.remove("hidden");
  }

  $("btn-map-places").addEventListener("click", () => {
    if (state.interior) {
      state.currentMonthIdx = state.interior.monthIdx;
      state.cursorDay = 1;
      saveLastMonth(state.currentMonthIdx);
      showScreen("calendar");
      return;
    }
    openPlacesModal();
  });
  $("btn-places-close").addEventListener("click", () => $("places-modal").classList.add("hidden"));
  $("places-modal").addEventListener("click", (e) => {
    if (e.target === $("places-modal")) $("places-modal").classList.add("hidden");
  });

  /* ==================== ЭКРАН 3: КАЛЕНДАРЬ МЕСЯЦА ==================== */
  const calWalker = {
    day: 1,
    monthIdx: -1,
    x: 0,
    y: 0,
    cellH: 56,
    dir: "down",
    frame: 0,
    frameAcc: 0,
    walking: false,
    path: [],
    stepIdx: 0,
    stepStart: 0,
    stepDur: 140,
    hopTimer: 0,
    onArrive: null,
    pendingDay: null,
    pendingOpen: false,
    animId: null,
    lastTs: 0,
    offset: 0,
    daysInMonth: 31,
  };

  function stopCalWalker() {
    calWalker.walking = false;
    calWalker.path = [];
    calWalker.onArrive = null;
    calWalker.pendingDay = null;
    calWalker.pendingOpen = false;
    calWalker.hopTimer = 0;
    calWalker.frame = 0;
    calWalker.dir = "down";
    if (calWalker.animId) {
      cancelAnimationFrame(calWalker.animId);
      calWalker.animId = null;
    }
  }

  function getCalGridSlotPos(row, col) {
    const grid = $("cal-grid");
    if (!grid || !grid.children.length) return null;
    const idx = row * 7 + col;
    const el = grid.children[idx];
    if (el) {
      return {
        x: el.offsetLeft + el.offsetWidth / 2,
        y: el.offsetTop + el.offsetHeight - 2,
        cellH: el.offsetHeight || 56,
      };
    }
    const colRef = grid.children[7 + col] || grid.children[col];
    const rowRef = grid.children[row * 7] || grid.children[grid.children.length - 1];
    if (!colRef || !rowRef) return null;
    return {
      x: colRef.offsetLeft + colRef.offsetWidth / 2,
      y: rowRef.offsetTop + rowRef.offsetHeight - 2,
      cellH: rowRef.offsetHeight || 56,
    };
  }

  function dayToRC(day) {
    const idx = calWalker.offset + (day - 1);
    return { r: Math.floor(idx / 7), c: idx % 7 };
  }

  function buildCalPath(fromDay, toDay) {
    const a = dayToRC(fromDay);
    const b = dayToRC(toDay);
    const pts = [{ r: a.r, c: a.c }];
    if (a.r === b.r && a.c === b.c) return pts;

    // Избегаем пустых клеток первой строки при движении влево по 0-й строке
    const horizFirstHitsEmpty = (a.r === 0 && b.c < calWalker.offset)
      || (a.r * 7 + b.c >= calWalker.offset + calWalker.daysInMonth);

    let r = a.r;
    let c = a.c;
    if (horizFirstHitsEmpty) {
      while (r !== b.r) {
        r += Math.sign(b.r - r);
        pts.push({ r, c });
      }
      while (c !== b.c) {
        c += Math.sign(b.c - c);
        pts.push({ r, c });
      }
    } else {
      while (c !== b.c) {
        c += Math.sign(b.c - c);
        pts.push({ r, c });
      }
      while (r !== b.r) {
        r += Math.sign(b.r - r);
        pts.push({ r, c });
      }
    }
    return pts;
  }

  function drawCalWalkerSprite(ts) {
    const canvas = $("cal-walker");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const month = DATA.months[state.currentMonthIdx];
    const calSeason = (month && month.season)
      || ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][state.currentMonthIdx]
      || "winter";
    const sc = 3;
    const dir = calWalker.dir || "down";
    const f = calWalker.frame || 0;
    const mishaFrame = f ? ((f + 1) % 4) + 1 : 0;
    const hop = calWalker.hopTimer > 0
      ? Math.round(Math.sin(Math.min(1, 1 - calWalker.hopTimer / 0.14) * Math.PI) * 7)
      : (f === 0 ? (Math.sin((ts || performance.now()) * 0.0045) > 0.35 ? 2 : 0) : 0);
    const dy = 10 - hop;

    // Тень под парой
    ctx.fillStyle = "rgba(22, 18, 28, 0.22)";
    ctx.fillRect(14, 78, 68, 5);

    if (dir === "left" || dir === "right") {
      const lead = dir === "right" ? 1 : -1;
      const mishaX = 24 + lead * 14;
      const dashaX = 24 - lead * 14;
      window.PixelSprites.drawCharacter(ctx, "misha", mishaX, dy - 2, sc, mishaFrame, calSeason, false, dir);
      window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dy + 2, sc, f, calSeason, false, dir);
    } else {
      window.PixelSprites.drawCharacter(ctx, "dasha", 8, dy + 1, sc, f, calSeason, false, dir);
      window.PixelSprites.drawCharacter(ctx, "misha", 40, dy, sc, mishaFrame, calSeason, false, dir);
    }

    if (!calWalker.walking) {
      window.PixelSprites.drawPixelHeart(ctx, 42, Math.max(0, dy - 8), 2, "#ff4d6d", "#ffd0d9");
    }

    const h = Math.round(Math.max(28, Math.min(84, (calWalker.cellH || 56) * 1.06)));
    const w = Math.round(h * (canvas.width / canvas.height));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.transform = `translate(${Math.round(calWalker.x - w / 2)}px, ${Math.round(calWalker.y - h)}px)`;
  }

  function ensureCalWalkerLoop() {
    if (calWalker.animId) return;
    calWalker.lastTs = performance.now();
    function tick(ts) {
      if (state.screen !== "calendar") {
        calWalker.animId = null;
        return;
      }
      const dt = Math.min((ts - calWalker.lastTs) / 1000, 0.05);
      calWalker.lastTs = ts;

      if (calWalker.walking && calWalker.path.length > 1) {
        const curStep = calWalker.path[calWalker.stepIdx];
        const nextStep = calWalker.path[calWalker.stepIdx + 1];
        const p0 = getCalGridSlotPos(curStep.r, curStep.c);
        const p1 = getCalGridSlotPos(nextStep.r, nextStep.c);
        if (!p0 || !p1) {
          stopCalWalker();
          return;
        }
        calWalker.cellH = p1.cellH;
        const dc = nextStep.c - curStep.c;
        const dr = nextStep.r - curStep.r;
        if (Math.abs(dc) >= Math.abs(dr)) {
          calWalker.dir = dc < 0 ? "left" : "right";
        } else {
          calWalker.dir = dr < 0 ? "up" : "down";
        }

        const t = Math.min(1, (ts - calWalker.stepStart) / calWalker.stepDur);
        calWalker.x = p0.x + (p1.x - p0.x) * t;
        calWalker.y = p0.y + (p1.y - p0.y) * t;

        calWalker.frameAcc += dt * 1000;
        if (calWalker.frameAcc >= 90) {
          calWalker.frameAcc = 0;
          calWalker.frame = (calWalker.frame % 4) + 1;
        }

        if (t >= 1) {
          calWalker.stepIdx += 1;
          calWalker.stepStart = ts;
          // Обновляем промежуточную подсветку клетки
          const cellIdx = nextStep.r * 7 + nextStep.c;
          const midDay = cellIdx - calWalker.offset + 1;
          if (midDay >= 1 && midDay <= calWalker.daysInMonth) {
            calWalker.day = midDay;
            state.cursorDay = midDay;
            updateCalendarCursorClass(midDay);
          }
          if (calWalker.stepIdx >= calWalker.path.length - 1) {
            calWalker.walking = false;
            calWalker.dir = "down";
            calWalker.frame = 0;
            calWalker.x = p1.x;
            calWalker.y = p1.y;
            calWalker.hopTimer = 0.14;
            const arriveCb = calWalker.onArrive;
            calWalker.onArrive = null;

            if (calWalker.pendingDay != null) {
              const nextTarget = calWalker.pendingDay;
              const nextOpen = calWalker.pendingOpen;
              calWalker.pendingDay = null;
              calWalker.pendingOpen = false;
              walkCalToDay(nextTarget, nextOpen);
            } else if (arriveCb) {
              setTimeout(() => {
                if (state.screen === "calendar" && !calWalker.walking) arriveCb();
              }, 120);
            }
          }
        }
      } else if (calWalker.hopTimer > 0) {
        calWalker.hopTimer = Math.max(0, calWalker.hopTimer - dt);
      }

      drawCalWalkerSprite(ts);
      calWalker.animId = requestAnimationFrame(tick);
    }
    calWalker.animId = requestAnimationFrame(tick);
  }

  function updateCalendarCursorClass(day) {
    const grid = $("cal-grid");
    if (!grid) return;
    grid.querySelectorAll(".cal-cell.is-cursor").forEach((el) => el.classList.remove("is-cursor"));
    const target = grid.querySelector(`.cal-cell[data-day="${day}"]`);
    if (target) target.classList.add("is-cursor");
  }

  function placeWalkerAtDay(day, monthIdx) {
    const rc = dayToRC(day);
    const pos = getCalGridSlotPos(rc.r, rc.c);
    if (!pos) return;
    calWalker.day = day;
    calWalker.monthIdx = monthIdx;
    calWalker.x = pos.x;
    calWalker.y = pos.y;
    calWalker.cellH = pos.cellH;
    calWalker.dir = "down";
    calWalker.frame = 0;
    drawCalWalkerSprite(performance.now());
    ensureCalWalkerLoop();
  }

  function walkCalToDay(targetDay, openOnArrive) {
    const monthIdx = state.currentMonthIdx;
    const month = DATA.months[monthIdx];
    const dayMems = (month.memories || []).filter((m) => m.day === targetDay);

    if (calWalker.walking) {
      calWalker.pendingDay = targetDay;
      calWalker.pendingOpen = !!openOnArrive;
      return;
    }

    const fromDay = calWalker.day || state.cursorDay || 1;
    if (fromDay === targetDay) {
      state.cursorDay = targetDay;
      updateCalendarCursorClass(targetDay);
      calWalker.hopTimer = 0.14;
      if (openOnArrive && dayMems.length) {
        setTimeout(() => {
          if (state.screen === "calendar" && state.currentMonthIdx === monthIdx && state.cursorDay === targetDay && !calWalker.walking) {
            openMemoryList(monthIdx, dayMems, 0);
          }
        }, 120);
      }
      return;
    }

    const path = buildCalPath(fromDay, targetDay);
    const steps = Math.max(1, path.length - 1);
    calWalker.path = path;
    calWalker.stepIdx = 0;
    calWalker.stepDur = Math.max(90, Math.min(180, 1500 / steps));
    calWalker.stepStart = performance.now();
    calWalker.frameAcc = 0;
    calWalker.frame = 1;
    calWalker.walking = true;
    calWalker.onArrive = openOnArrive && dayMems.length
      ? () => {
        if (state.currentMonthIdx === monthIdx && state.cursorDay === targetDay) openMemoryList(monthIdx, dayMems, 0);
      }
      : null;
    ensureCalWalkerLoop();
  }

  function renderCalendar(monthIdx) {
    const month = DATA.months[monthIdx];
    const year = DATA.meta.year || 2026;
    $("cal-month-title").innerHTML = `${month.name} <span class="cal-year">${year}</span>`;
    $("cal-subtitle").textContent = month.subtitle || "";
    if (month.place) {
      $("cal-place-tag").textContent = ` ${month.place}`;
      $("cal-place-tag").classList.remove("hidden");
    } else {
      $("cal-place-tag").classList.add("hidden");
    }

    setupVoiceBar(month, monthIdx);

    const firstDay = new Date(year, monthIdx, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    calWalker.offset = offset;
    calWalker.daysInMonth = daysInMonth;

    const memories = month.memories || [];
    const byDay = new Map();
    memories.forEach((mem) => {
      if (!byDay.has(mem.day)) byDay.set(mem.day, []);
      byDay.get(mem.day).push(mem);
    });

    const emptyNote = $("cal-empty-note");
    if (emptyNote) {
      if (!memories.length) {
        emptyNote.textContent = "Первые фотографии и голосовые — в марте";
        emptyNote.classList.remove("hidden");
      } else {
        emptyNote.classList.add("hidden");
      }
    }

    if (calWalker.monthIdx !== monthIdx) {
      stopCalWalker();
      calWalker.monthIdx = monthIdx;
    }

    if (state.cursorDay < 1 || state.cursorDay > daysInMonth) {
      state.cursorDay = memories.length ? memories[0].day : 1;
    }

    const grid = $("cal-grid");
    grid.innerHTML = "";

    for (let i = 0; i < offset; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-cell is-empty";
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dayMems = byDay.get(day) || [];
      const hasMem = dayMems.length > 0;
      const allViewed = hasMem && dayMems.every((m) => state.viewedIds.has(m.id));
      const isCursor = day === state.cursorDay;

      const cell = document.createElement("div");
      cell.className = "cal-cell";
      if (hasMem) cell.classList.add("has-memory");
      if (allViewed) cell.classList.add("is-viewed");
      if (isCursor) cell.classList.add("is-cursor");
      cell.dataset.day = String(day);

      const firstBadgeMem = dayMems.find((m) => m.badge);
      if (firstBadgeMem) cell.classList.add("has-badge");
      const badgeHtml = firstBadgeMem
        ? `<span class="cell-badge badge-${firstBadgeMem.badgeColor || "pink"}">${escapeHtml(firstBadgeMem.badge)}</span>`
        : "";

      const photoMem = dayMems.find((m) => m.type !== "video");
      const circleMem = dayMems.find((m) => m.isCircle || m.type === "video");
      let thumbHtml = "";
      if (photoMem) {
        const pThumb = getMemoryThumb(photoMem);
        if (pThumb) {
          cell.classList.add("has-photo-thumb");
          thumbHtml = `<div class="cell-thumb-strip" aria-hidden="true"><img class="cell-photo-thumb" src="${escapeHtml(pThumb)}" alt="" loading="lazy" /></div>`;
        }
      } else if (circleMem) {
        const cThumb = getMemoryThumb(circleMem);
        cell.classList.add("has-circle-thumb");
        thumbHtml = `<div class="cell-circle-preview" aria-hidden="true">${cThumb ? `<img class="cell-circle-img" src="${escapeHtml(cThumb)}" alt="" loading="lazy" />` : ""}<span class="cell-circle-play">▶</span></div>`;
      }

      const countTag = dayMems.length > 1
        ? `<span class="cell-multi-tag">×${dayMems.length}</span>`
        : "";
      const viewedRibbon = allViewed
        ? `<span class="cell-viewed-ribbon"> ПРОСМОТРЕНО</span>`
        : "";
      cell.innerHTML = `
        <div class="cell-top">
          <span class="cell-day">${day}</span>
          ${hasMem ? `<span class="cell-dot ${allViewed ? "is-viewed" : ""}" aria-hidden="true"></span>` : ""}
        </div>
        ${thumbHtml}
        ${countTag}
        ${viewedRibbon || badgeHtml}
      `;

      cell.addEventListener("click", () => {
        walkCalToDay(day, hasMem);
      });

      grid.appendChild(cell);
    }

    const viewedCount = memories.filter((m) => state.viewedIds.has(m.id)).length;
    $("cal-progress").textContent = memories.length
      ? `просмотрено ${viewedCount} из ${memories.length}` : `Глава ${monthIdx + 1} из 12`;
    applyMetaUI();

    if (!calWalker.walking) {
      requestAnimationFrame(() => placeWalkerAtDay(state.cursorDay, monthIdx));
    }
  }

  /* --------------------------- Голосовой плеер --------------------------- */
  function setupVoiceBar(month, monthIdx) {
    const voice = month.voice || { label: "1 голосовое", src: "", durationText: "0:00", bars: [] };
    $("voice-bar").classList.toggle("hidden", !voice.src);
    $("voice-label").textContent = voice.label || "1 голосовое";
    $("voice-hint").textContent = "";

    const wave = $("voice-wave");
    const rawBars = Array.isArray(voice.bars) && voice.bars.length
      ? voice.bars
      : [4, 7, 10, 6, 12, 8, 5, 9, 13, 7, 11, 6, 8, 12, 5, 9, 7, 10, 6, 4];
    // Интерполируем до ~55 тонких вертикальных столбиков (как на референс-видео!)
    const bars = [];
    for (let i = 0; i < rawBars.length; i++) {
      bars.push(rawBars[i]);
      if (i < rawBars.length - 1) {
        bars.push(Math.round((rawBars[i] + rawBars[i + 1]) * 0.5));
      }
    }

    wave.innerHTML = "";
    bars.forEach((amp) => {
      const b = document.createElement("span");
      b.className = "wave-bar";
      b.style.height = `${Math.max(3, Math.min(20, amp * 1.45))}px`;
      wave.appendChild(b);
    });

    if (state.voiceMonthIdx !== monthIdx) {
      stopVoice();
      state.voiceMonthIdx = monthIdx;
      voiceAudio.removeAttribute("data-active-src");
      const nextSrc = resolveMediaSrc(voice.src) || "";
      if (nextSrc) {
        voiceAudio.src = nextSrc;
        voiceAudio.setAttribute("data-active-src", nextSrc);
      } else {
        voiceAudio.removeAttribute("src");
        voiceAudio.load();
      }
      $("voice-time").textContent = voice.durationText || "0:00";
    }
    updateVoiceVisual();
  }

  function updateVoiceVisual() {
    $("btn-voice-play").innerHTML = state.voicePlaying ? "||" : pxIconHtml("arrow_right");
    const dur = voiceAudio.duration || 0;
    const cur = voiceAudio.currentTime || 0;
    const pct = dur > 0 ? cur / dur : 0;
    const bars = $("voice-wave").querySelectorAll(".wave-bar");
    const filled = Math.round(pct * bars.length);
    bars.forEach((b, i) => b.classList.toggle("is-played", i < filled));
    $("voice-wave").setAttribute("aria-valuenow", String(Math.round(pct * 100)));
    const curMonth = DATA.months[state.currentMonthIdx];
    const fallbackDur = (curMonth && curMonth.voice && curMonth.voice.durationText) || "0:00";
    if (state.voicePlaying || cur > 0.05) {
      $("voice-time").textContent = formatTime(cur);
    } else {
      $("voice-time").textContent = dur > 0 && fallbackDur === "0:00" ? formatTime(dur) : fallbackDur;
    }
  }

  function stopVoice() {
    voiceAudio.pause();
    state.voicePlaying = false;
    $("btn-voice-play").innerHTML = pxIconHtml("arrow_right");
  }

  $("btn-voice-play").addEventListener("click", () => {
    const month = DATA.months[state.currentMonthIdx];
    const src = resolveMediaSrc(month.voice && month.voice.src);
    if (!src) {
      return;
    }
    $("voice-hint").textContent = "";
    if (voiceAudio.getAttribute("data-active-src") !== src) {
      voiceAudio.src = src;
      voiceAudio.setAttribute("data-active-src", src);
    }
    if (voiceAudio.paused) {
      voiceAudio.play().then(() => {
        if (voiceAudio.paused || voiceAudio.getAttribute("data-active-src") !== src) return;
        state.voicePlaying = true;
        updateVoiceVisual();
      }).catch((err) => {
        if (err.name !== "AbortError" && voiceAudio.getAttribute("data-active-src") === src) {
          $("voice-hint").textContent = "Не удалось включить запись. Попробуй ещё раз.";
        }
      });
    } else {
      stopVoice();
    }
  });

  voiceAudio.addEventListener("timeupdate", updateVoiceVisual);
  voiceAudio.addEventListener("ended", () => {
    state.voicePlaying = false;
    voiceAudio.currentTime = 0;
    updateVoiceVisual();
  });

  $("voice-wave").addEventListener("click", (e) => {
    if (!voiceAudio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    voiceAudio.currentTime = ratio * voiceAudio.duration;
    updateVoiceVisual();
  });

  /* ==================== МОДАЛКА ВОСПОМИНАНИЯ ==================== */
  function openMemoryList(monthIdx, list, index) {
    state.activeMemList = list.map((item) => ({ ...item, monthIndex: monthIdx }));
    state.activeMemIndex = index || 0;
    $("memory-modal").classList.remove("hidden");
    renderActiveMemory();
  }

  function renderActiveMemory() {
    const mem = state.activeMemList[state.activeMemIndex];
    if (!mem) return;

    state.viewedIds.add(mem.id);
    saveViewedSet();

    const img = $("mem-img");
    const frame = $("mem-media-frame");
    const vidCtrl = $("mem-video-controls");
    const src = resolveMediaSrc(mem.src);

    memVideo.pause();
    memVideo.removeAttribute("src");
    memVideo.load();
    if (frame) frame.classList.toggle("is-circle", !!(mem.type === "video" && mem.isCircle));

    if (mem.type === "video") {
      stopVoice();
      img.classList.add("hidden");
      memVideo.classList.remove("hidden");
      vidCtrl.classList.remove("hidden");
      memVideo.loop = !!mem.isCircle;
      memVideo.src = src;
      $("btn-vid-play").innerHTML = pxIconHtml("arrow_right");
      if (mem.isCircle) {
        memVideo.play().then(() => { $("btn-vid-play").textContent = "||"; }).catch(() => {});
      }
    } else {
      memVideo.classList.add("hidden");
      vidCtrl.classList.add("hidden");
      img.classList.remove("hidden");
      img.src = src;
    }

    const badge = $("mem-badge");
    if (mem.badge) {
      badge.textContent = mem.badge;
      badge.className = `mem-badge badge-${mem.badgeColor || "pink"}`;
    } else {
      badge.className = "mem-badge hidden";
    }

    $("mem-caption").textContent = mem.caption || "";
    $("mem-date").textContent = mem.day ? formatRuDate(mem.monthIndex, mem.day) : "";

    const many = state.activeMemList.length > 1;
    $("mem-nav-row").classList.toggle("hidden", !many);
    $("mem-counter").textContent = `${state.activeMemIndex + 1} / ${state.activeMemList.length}`;

    if (state.screen === "calendar") renderCalendar(state.currentMonthIdx);
    const { total, viewed } = getStats();
    if (total > 0 && viewed >= total) {
      unlockAchievement("memory_keeper", "Хранители 2026 ");
    }
    applyMetaUI();
  }

  function closeMemoryModal() {
    memVideo.pause();
    $("memory-modal").classList.add("hidden");
  }

  $("btn-mem-close").addEventListener("click", closeMemoryModal);
  $("memory-modal").addEventListener("click", (e) => {
    if (e.target === $("memory-modal")) closeMemoryModal();
  });

  $("btn-mem-prev").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    state.activeMemIndex = (state.activeMemIndex - 1 + state.activeMemList.length) % state.activeMemList.length;
    renderActiveMemory();
  });
  $("btn-mem-next").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    state.activeMemIndex = (state.activeMemIndex + 1) % state.activeMemList.length;
    renderActiveMemory();
  });

  let touchStartX = 0;
  $("memory-card").addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  $("memory-card").addEventListener("touchend", (e) => {
    if (state.activeMemList.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 55) {
      if (dx < 0) $("btn-mem-next").click();
      else $("btn-mem-prev").click();
    }
  }, { passive: true });

  $("btn-vid-play").addEventListener("click", () => {
    if (memVideo.paused) {
      memVideo.play().then(() => { $("btn-vid-play").textContent = "||"; }).catch(() => {});
    } else {
      memVideo.pause();
      $("btn-vid-play").innerHTML = pxIconHtml("arrow_right");
    }
  });
  memVideo.addEventListener("click", () => $("btn-vid-play").click());
  memVideo.addEventListener("ended", () => { $("btn-vid-play").innerHTML = pxIconHtml("arrow_right"); });
  $("btn-vid-mute").addEventListener("click", () => {
    memVideo.muted = !memVideo.muted;
    $("btn-vid-mute").innerHTML = pxIconHtml(memVideo.muted ? "sound_off" : "sound_on");
  });
  $("btn-vid-fs").addEventListener("click", () => {
    if (memVideo.requestFullscreen) memVideo.requestFullscreen();
    else if (memVideo.webkitEnterFullscreen) memVideo.webkitEnterFullscreen();
  });

  /* ==================== ЭКРАН 4: ФИНАЛ (ЖИВОЕ СЕРДЦЕ + УПРУГИЙ DRAG & SPRING-BACK) ==================== */
  let finaleBeatTimer = null;
  let finaleHeart = null;
  let finaleCycleStart = 0;
  let finaleOrbitPhase = 0;
  let finaleElapsed = 0;
  let finaleCardStates = [];

  function sampleHeartPoint(hc, u) {
    const nu = ((u % 1) + 1) % 1;
    const target = hc.L * nu;
    let lo = 0;
    let hi = hc.samples;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (hc.cum[mid] <= target) lo = mid;
      else hi = mid;
    }
    const seg = hc.cum[hi] - hc.cum[lo];
    const frac = seg > 1e-9 ? (target - hc.cum[lo]) / seg : 0;
    const hx = hc.xs[lo] + (hc.xs[hi] - hc.xs[lo]) * frac;
    const hy = hc.ys[lo] + (hc.ys[hi] - hc.ys[lo]) * frac;
    return { x: hc.cx + hx * hc.scale, y: hc.cy + hy * hc.scale };
  }

  function getHeartOrbitTarget(hc, idx, phase, elapsedSec, baseRot) {
    const u = ((((idx / Math.max(1, hc.n)) + phase) % 1) + 1) % 1;
    const pt = sampleHeartPoint(hc, u);
    const breath = 1 + 0.028 * Math.sin(elapsedSec * 2.2);
    const tx = hc.centerX + (pt.x - hc.centerX) * breath;
    const ty = hc.centerY + (pt.y - hc.centerY) * breath;
    const tilt = (baseRot || 0) + Math.sin(elapsedSec * 1.65 + idx * 0.62) * 3.1;
    return { x: tx, y: ty, tilt, breath };
  }

  function renderFinale() {
    applyMetaUI();
    const stage = $("heart-stage");
    stage.innerHTML = "";
    stage.classList.remove("is-beating", "is-cycling");
    finaleHeart = null;
    finaleCycleStart = 0;
    finaleOrbitPhase = 0;
    finaleElapsed = 0;
    finaleCardStates = [];
    if (finaleBeatTimer) {
      clearTimeout(finaleBeatTimer);
      finaleBeatTimer = null;
    }

    // Все 59 воспоминаний 2026 года (45 фото + 14 видео-кружочков с превью в media/thumbs/)!
    const photos = [
      ...getAllMemories().filter((m) => m && m.src),
      ...(DATA.extraPhotos || []).filter((p) => p && p.src).map((p) => ({ ...p, type: "photo", monthIndex: -1 })),
    ];
    if (!photos.length) {
      stage.innerHTML = `<p style="color:#fff;text-align:center;margin-top:30vh;font-size:24px;">Добавь фото в месяцы, чтобы собрать сердце</p>`;
      return;
    }

    const total = photos.length;
    const stepDelayMs = Math.max(20, Math.min(48, Math.round(1800 / Math.max(1, total))));

    photos.forEach((mem, i) => {
      const card = document.createElement("div");
      card.className = "heart-polaroid heart-card is-entering";
      card.dataset.idx = String(i);
      card.draggable = false;
      const baseRot = ((i * 19) % 16) - 8;
      card.style.setProperty("--rot", `${baseRot}deg`);
      const initX = -100 - (i % 4) * 28;
      const initY = Math.round(((24 + ((i * 23) % 52)) / 100) * (stage.clientHeight || window.innerHeight * 0.7));
      card.style.left = `${initX}px`;
      card.style.top = `${initY}px`;
      card.style.transitionDelay = `${i * stepDelayMs}ms`;
      const thumb = getMemoryThumb(mem) || resolveMediaSrc(mem.src);
      card.innerHTML = `<img src="${escapeHtml(thumb)}" alt="" draggable="false" />`;
      const st = {
        card,
        mem,
        idx: i,
        baseRot,
        x: initX,
        y: initY,
        dragging: false,
        spring: null,
        suppressClickUntil: 0,
      };
      finaleCardStates.push(st);
      card.addEventListener("click", () => {
        if (performance.now() < st.suppressClickUntil || st.dragging) return;
        openMemoryList(mem.monthIndex, [mem], 0);
      });
      stage.appendChild(card);
    });

    requestAnimationFrame(() => {
      setTimeout(() => {
        layoutHeartPolaroids(false);
        finaleBeatTimer = setTimeout(() => {
          if (state.screen === "finale") {
            finaleCardStates.forEach((st) => { st.card.style.transitionDelay = "0ms"; });
            finaleCycleStart = performance.now();
            stage.classList.add("is-cycling");
          }
        }, total * stepDelayMs + 780);
      }, 50);
    });
  }

  function layoutHeartPolaroids(instant) {
    const stage = $("heart-stage");
    const cards = [...stage.querySelectorAll(".heart-polaroid")];
    const n = cards.length;
    if (!n) return;
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight * 0.7;

    // Классическая гладкая параметрическая кривая сердца x(u)=16 sin^3(u), y(u)=-(13 cos u - 5 cos 2u - 2 cos 3u - cos 4u),
    // передискретизированная по равной длине дуги (800 точек -> 0 скучивания в верхней ложбинке и нижнем кончике!)
    const SAMPLES = 800;
    const xs = new Float64Array(SAMPLES + 1);
    const ys = new Float64Array(SAMPLES + 1);
    const cum = new Float64Array(SAMPLES + 1);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let k = 0; k <= SAMPLES; k++) {
      const u = (k / SAMPLES) * Math.PI * 2;
      const sn = Math.sin(u);
      const hx = 16 * sn * sn * sn;
      const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
      xs[k] = hx;
      ys[k] = hy;
      if (hx < minX) minX = hx;
      if (hx > maxX) maxX = hx;
      if (hy < minY) minY = hy;
      if (hy > maxY) maxY = hy;
      if (k > 0) {
        cum[k] = cum[k - 1] + Math.hypot(hx - xs[k - 1], hy - ys[k - 1]);
      }
    }
    const L = cum[SAMPLES];
    let pad = 38;
    let scale = Math.min((w - 2 * pad) / Math.max(1, maxX - minX), (h - 2 * pad) / Math.max(1, maxY - minY));
    let polW = Math.max(19, Math.min(52, Math.round((L * scale / n) * 0.90)));
    pad = polW * 0.78 + 12;
    scale = Math.min((w - 2 * pad) / Math.max(1, maxX - minX), (h - 2 * pad) / Math.max(1, maxY - minY));
    polW = Math.max(19, Math.min(52, Math.round((L * scale / n) * 0.90)));

    const midHx = (minX + maxX) * 0.5;
    const midHy = (minY + maxY) * 0.5;
    const cx = w * 0.5 - midHx * scale;
    const cy = h * 0.5 - midHy * scale;
    const centerX = w * 0.5;
    const centerY = h * 0.5;
    const stageTop = stage.offsetTop || 0;
    const stageLeft = stage.offsetLeft || 0;
    finaleHeart = {
      xs,
      ys,
      cum,
      L,
      samples: SAMPLES,
      cx,
      cy,
      centerX,
      centerY,
      stageLeft,
      stageTop,
      radiusApprox: Math.max((maxX - minX) * scale, (maxY - minY) * scale) * 0.54,
      scale,
      polW,
      w,
      h,
      n,
    };

    cards.forEach((card, i) => {
      if (instant) card.style.transitionDelay = "0ms";
      card.style.setProperty("--pol-w", `${polW}px`);
      const st = finaleCardStates[i];
      if (st && st.dragging) {
        card.classList.remove("is-entering");
        return;
      }
      const tgt = getHeartOrbitTarget(finaleHeart, i, finaleOrbitPhase, finaleElapsed, st ? st.baseRot : 0);
      if (st) {
        st.x = tgt.x;
        st.y = tgt.y;
      }
      card.style.left = `${tgt.x.toFixed(1)}px`;
      card.style.top = `${tgt.y.toFixed(1)}px`;
      card.classList.remove("is-entering");
    });
  }

  /* ==================== ИНТЕРАКТИВНЫЙ САЛЮТ ФИНАЛА ==================== */
  const fw = { rockets: [], parts: [], autoT: 0.2, pointer: null };
  const FW_COLORS = ["#ff4d6d", "#ffd95e", "#72efdd", "#c77dff", "#ffffff", "#ff9e3d", "#7be088"];

  function fwLaunch(x, targetY, col) {
    const h = window.innerHeight;
    fw.rockets.push({
      x,
      y: h + 10,
      vx: (Math.random() - 0.5) * 30,
      vy: -(360 + Math.random() * 140),
      targetY: targetY != null ? targetY : h * (0.12 + Math.random() * 0.35),
      col: col || FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      trail: 0,
    });
  }

  function fwExplode(x, y, col, big) {
    const n = big ? 70 : 48;
    const shape = Math.random();
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.08;
      let sp = (big ? 150 : 110) + Math.random() * 70;
      let vx = Math.cos(a) * sp;
      let vy = Math.sin(a) * sp;
      if (shape < 0.28) {
        // Сердечко из искр!
        const tt = a;
        const hx = 16 * Math.pow(Math.sin(tt), 3);
        const hy = -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt));
        vx = hx * 7.5;
        vy = hy * 7.5;
      }
      fw.parts.push({
        x, y, vx, vy,
        life: 1.1 + Math.random() * 0.7,
        max: 1.8,
        col: Math.random() < 0.15 ? "#ffffff" : col,
        size: Math.random() < 0.25 ? 4 : 3,
        twinkle: Math.random() < 0.4,
      });
    }
    Sfx.play("firework", big ? 0.055 : 0.038);
  }

  function fwSparkle(x, y, count) {
    for (let i = 0; i < count; i++) {
      fw.parts.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 90 - 30,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        col: ["#ffd95e", "#ffffff", "#ff8fab", "#72efdd"][Math.floor(Math.random() * 4)],
        size: Math.random() < 0.3 ? 4 : 2,
        twinkle: true,
      });
    }
  }

  function updateDrawFireworks(ctx, dt, w, h, elapsed) {
    fw.autoT -= dt;
    if (fw.autoT <= 0) {
      fw.autoT = 0.45 + Math.random() * 0.75;
      fwLaunch(w * (0.12 + Math.random() * 0.76));
      if (Math.random() < 0.25) fwLaunch(w * (0.12 + Math.random() * 0.76));
    }
    for (let i = fw.rockets.length - 1; i >= 0; i--) {
      const r = fw.rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 120 * dt;
      r.trail += dt;
      if (r.trail > 0.03) {
        r.trail = 0;
        fw.parts.push({ x: r.x, y: r.y + 4, vx: (Math.random() - 0.5) * 20, vy: 30, life: 0.35, max: 0.35, col: "#ffcf7a", size: 2, twinkle: false });
      }
      ctx.fillStyle = "#fff3c4";
      ctx.fillRect(Math.round(r.x) - 2, Math.round(r.y) - 2, 4, 6);
      if (r.y <= r.targetY || r.vy > -40) {
        fwExplode(r.x, r.y, r.col, Math.random() < 0.3);
        fw.rockets.splice(i, 1);
      }
    }
    for (let i = fw.parts.length - 1; i >= 0; i--) {
      const p = fw.parts[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 1.4;
      p.vy = p.vy * (1 - dt * 1.4) + 70 * dt;
      p.life -= dt;
      if (p.life <= 0) { fw.parts.splice(i, 1); continue; }
      if (p.twinkle && Math.sin(elapsed * 40 + i) > 0.6) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.max * 0.6)));
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    if (fw.parts.length > 1400) fw.parts.splice(0, fw.parts.length - 1400);
  }

  function bindFinaleInteractions() {
    const scr = $("screen-finale");
    if (!scr) return;
    let drag = null;
    let sparklePtr = null;

    scr.addEventListener("pointerdown", (e) => {
      if (state.screen !== "finale") return;
      if (e.target.closest("button")) return;
      const card = e.target.closest(".heart-polaroid");
      if (card) {
        e.preventDefault();
        const idx = parseInt(card.dataset.idx || "-1", 10);
        const st = finaleCardStates[idx];
        const stage = $("heart-stage");
        if (!st || !stage) return;
        const stRect = stage.getBoundingClientRect();
        const cRect = card.getBoundingClientRect();
        // Берём реальный экранный центр карточки (безупречно даже во время анимации прилёта или пружины!)
        const curCx = (cRect.left + cRect.width * 0.5) - stRect.left;
        const curCy = (cRect.top + cRect.height * 0.5) - stRect.top;
        const ptrX = e.clientX - stRect.left;
        const ptrY = e.clientY - stRect.top;
        st.x = curCx;
        st.y = curCy;
        st.spring = null;
        card.classList.remove("is-springing");
        drag = {
          st,
          card,
          id: e.pointerId,
          sx: e.clientX,
          sy: e.clientY,
          grabOffX: curCx - ptrX,
          grabOffY: curCy - ptrY,
          dragDist: 0,
          isDrag: false,
        };
        try { scr.setPointerCapture(e.pointerId); } catch {}
        return;
      }
      sparklePtr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY };
      try { scr.setPointerCapture(e.pointerId); } catch {}
      fwSparkle(e.clientX, e.clientY, 8);
    });

    scr.addEventListener("pointermove", (e) => {
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        drag.dragDist = Math.hypot(dx, dy);
        if (!drag.isDrag && drag.dragDist >= 8) {
          drag.isDrag = true;
          drag.st.dragging = true;
          drag.card.style.transitionDelay = "0ms";
          drag.card.classList.remove("is-entering", "is-springing");
          drag.card.classList.add("is-dragging");
          const stage = $("heart-stage");
          if (stage && !stage.classList.contains("is-cycling")) {
            finaleCardStates.forEach((s) => { s.card.style.transitionDelay = "0ms"; });
            stage.classList.add("is-cycling");
          }
        }
        if (drag.isDrag) {
          const stage = $("heart-stage");
          const stRect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
          const nx = (e.clientX - stRect.left) + drag.grabOffX;
          const ny = (e.clientY - stRect.top) + drag.grabOffY;
          drag.st.x = nx;
          drag.st.y = ny;
          drag.card.style.left = `${nx.toFixed(1)}px`;
          drag.card.style.top = `${ny.toFixed(1)}px`;
          if (Math.random() < 0.55) fwSparkle(e.clientX, e.clientY, 1);
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        const d = Math.hypot(e.clientX - sparklePtr.lx, e.clientY - sparklePtr.ly);
        if (Math.hypot(e.clientX - sparklePtr.sx, e.clientY - sparklePtr.sy) > 10) sparklePtr.moved = true;
        const steps = Math.min(6, Math.max(1, Math.round(d / 10)));
        for (let i = 0; i < steps; i++) {
          const u = (i + 1) / steps;
          fwSparkle(sparklePtr.lx + (e.clientX - sparklePtr.lx) * u, sparklePtr.ly + (e.clientY - sparklePtr.ly) * u, 2);
        }
        sparklePtr.lx = e.clientX;
        sparklePtr.ly = e.clientY;
      }
    });

    const end = (e) => {
      if (drag && e.pointerId === drag.id) {
        const { st, card, isDrag } = drag;
        try { scr.releasePointerCapture(e.pointerId); } catch {}
        drag = null;
        card.classList.remove("is-dragging");
        st.dragging = false;
        if (isDrag) {
          // Был перетащен (dragDist >= 8px): модалку НЕ открываем — запускаем упругую пружину возврата ровно в движущуюся точку орбиты!
          st.suppressClickUntil = performance.now() + 360;
          if (finaleHeart) {
            const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, finaleElapsed, st.baseRot);
            st.spring = {
              t: 0,
              dur: 0.56,
              offX: st.x - tgt.x,
              offY: st.y - tgt.y,
            };
            card.classList.add("is-springing");
          }
          fwSparkle(e.clientX, e.clientY, 6);
        } else if (e.type === "pointerup") {
          // Быстрый клик / тап (< 8px): открываем фото или видео-воспоминание!
          st.suppressClickUntil = performance.now() + 360;
          openMemoryList(st.mem.monthIndex, [st.mem], 0);
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        try { scr.releasePointerCapture(e.pointerId); } catch {}
        if (!sparklePtr.moved && e.type === "pointerup") {
          fwLaunch(e.clientX, e.clientY, null);
          const r = fw.rockets[fw.rockets.length - 1];
          if (r) {
            r.x = e.clientX;
            r.y = e.clientY;
            r.targetY = e.clientY + 1;
          }
        }
        sparklePtr = null;
      }
    };
    scr.addEventListener("pointerup", end);
    scr.addEventListener("pointercancel", end);
  }

  function startFinaleCanvas() {
    if (state.finaleAnimId) return;
    const canvas = $("finale-canvas");
    const ctx = canvas.getContext("2d");
    let lastTs = performance.now();
    let elapsed = 0;
    fw.rockets.length = 0;
    fw.parts.length = 0;
    fw.autoT = 0.1;
    setTimeout(() => {
      const w = window.innerWidth;
      [0.25, 0.5, 0.75].forEach((f, i) => setTimeout(() => fwLaunch(w * f), i * 220));
    }, 200);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round((canvas.clientWidth || window.innerWidth) * dpr);
      canvas.height = Math.round((canvas.clientHeight || window.innerHeight) * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function draw(ts) {
      if (state.screen !== "finale") {
        state.finaleAnimId = null;
        return;
      }
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;
      finaleElapsed = elapsed;
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // 1. Мерцающие пиксельные звёзды в ночном небе позади сердца
      stars.forEach((st, sIdx) => {
        const tw = 0.30 + 0.70 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + st.phase));
        const sx = Math.round(st.x * w);
        const sy = Math.round(((st.y * 2.2) % 1) * h);
        ctx.fillStyle = sIdx % 5 === 0
          ? `rgba(255, 205, 224, ${tw.toFixed(2)})`
          : `rgba(255, 242, 204, ${tw.toFixed(2)})`;
        const sz = st.big ? 3 : 2;
        ctx.fillRect(sx, sy, sz, sz);
        if (st.big && tw > 0.78) {
          ctx.fillStyle = `rgba(255, 248, 225, ${(tw * 0.55).toFixed(2)})`;
          ctx.fillRect(sx - 2, sy + 1, 7, 1);
          ctx.fillRect(sx + 1, sy - 2, 1, 7);
        }
      });

      // 2. Тёплая розово-золотая дышащая аура и контурное сияние позади сердца из воспоминаний!
      const stage = $("heart-stage");
      if (finaleHeart && stage) {
        const breath = 1 + 0.028 * Math.sin(elapsed * 2.2);
        const stTop = stage.offsetTop || finaleHeart.stageTop || 0;
        const stLeft = stage.offsetLeft || finaleHeart.stageLeft || 0;
        const hCx = stLeft + finaleHeart.centerX;
        const hCy = stTop + finaleHeart.centerY;
        const auraR = Math.max(120, (finaleHeart.radiusApprox || 180) * 1.18 * breath);
        const grad = ctx.createRadialGradient(hCx, hCy, auraR * 0.08, hCx, hCy, auraR);
        grad.addColorStop(0, "rgba(255, 118, 158, 0.22)");
        grad.addColorStop(0.48, "rgba(255, 188, 134, 0.11)");
        grad.addColorStop(1, "rgba(24, 14, 28, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(0, hCx - auraR), Math.max(0, hCy - auraR), auraR * 2, auraR * 2);

        // Мягкие пиксельные искорки розового золота вдоль самого контура сердца
        for (let k = 0; k < 36; k++) {
          const uSpark = ((k / 36) + finaleOrbitPhase * 0.5) % 1;
          const ptS = sampleHeartPoint(finaleHeart, uSpark);
          const pxS = Math.round(stLeft + finaleHeart.centerX + (ptS.x - finaleHeart.centerX) * breath);
          const pyS = Math.round(stTop + finaleHeart.centerY + (ptS.y - finaleHeart.centerY) * breath);
          const pulseA = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 3.1 + k * 0.9));
          ctx.fillStyle = k % 2 === 0
            ? `rgba(255, 214, 153, ${pulseA.toFixed(2)})`
            : `rgba(255, 138, 174, ${pulseA.toFixed(2)})`;
          ctx.fillRect(pxS - 1, pyS - 1, 3, 3);
        }
      }

      updateDrawFireworks(ctx, dt, w, h, elapsed);

      // 3. Плавное непрерывное скольжение всех 59 карточек вдоль контура сердца + дыхание + упругий spring-back!
      if (stage && finaleHeart && stage.classList.contains("is-cycling")) {
        finaleOrbitPhase = (finaleOrbitPhase + dt * 0.032) % 1;
        for (let i = 0; i < finaleCardStates.length; i++) {
          const st = finaleCardStates[i];
          if (!st || st.dragging) continue;
          const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, elapsed, st.baseRot);
          let nx = tgt.x;
          let ny = tgt.y;
          if (st.spring) {
            st.spring.t += dt;
            const u = Math.min(1, st.spring.t / st.spring.dur);
            if (u >= 1) {
              st.spring = null;
              st.card.classList.remove("is-springing");
            } else {
              // Затухающая упругая пружина прямо в движущуюся точку орбиты (0px скачка при захвате и при возврате!)
              const elastic = Math.exp(-5.2 * u) * Math.cos(u * Math.PI * 1.85) * (1 - u);
              nx += st.spring.offX * elastic;
              ny += st.spring.offY * elastic;
            }
          }
          st.x = nx;
          st.y = ny;
          st.card.style.left = `${nx.toFixed(1)}px`;
          st.card.style.top = `${ny.toFixed(1)}px`;
          st.card.style.setProperty("--rot", `${tgt.tilt.toFixed(2)}deg`);
        }
      }

      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const c = state.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 120 * dt;
        c.life -= dt;
        if (c.life <= 0) { state.confetti.splice(i, 1); continue; }
        ctx.fillStyle = c.color;
        ctx.fillRect(Math.round(c.x), Math.round(c.y), c.size, c.size);
      }
      state.finaleAnimId = requestAnimationFrame(draw);
    }
    state.finaleAnimId = requestAnimationFrame(draw);
  }

  function stopFinaleCanvas() {
    if (state.finaleAnimId) {
      cancelAnimationFrame(state.finaleAnimId);
      state.finaleAnimId = null;
    }
  }

  function burstConfetti() {
    const colors = ["#ffd95e", "#ff4d6d", "#ffafcc", "#ffffff", "#72efdd"];
    const w = window.innerWidth;
    for (let i = 0; i < 65; i++) {
      state.confetti.push({
        x: w * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.25,
        vx: (Math.random() - 0.5) * 260,
        vy: -140 - Math.random() * 180,
        size: 5 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length],
        life: 2.2 + Math.random() * 1.4,
      });
    }
  }

  window.addEventListener("resize", () => {
    if (!isCollapsibleDiaryMode()) setDiaryMobileOpen(false);
    if (state.screen === "finale") layoutHeartPolaroids(true);
    if (state.screen === "calendar" && !calWalker.walking) {
      placeWalkerAtDay(state.cursorDay, state.currentMonthIdx);
    }
  });

  // Полное отключение двойного тапа и щипкового автозума в iOS Safari (не ломая мультитач по кнопкам)
  ["gesturestart", "gesturechange", "gestureend"].forEach((ev) => {
    document.addEventListener(ev, (e) => {
      e.preventDefault();
    }, { passive: false });
  });
  document.addEventListener("dblclick", (e) => {
    e.preventDefault();
  }, { passive: false });

  function initIosInstallGate() {
    const gate = $("ios-install-gate");
    const step1 = $("ios-step-1");
    const step2 = $("ios-step-2");
    const step3 = $("ios-step-3");
    if (!gate) return false;

    const params = new URLSearchParams(window.location.search);
    const iosParam = params.get("ios");
    const forceIos = iosParam === "1" || iosParam === "safari" || iosParam === "inapp";

    const isStandalone = Boolean(
      (window.navigator && window.navigator.standalone === true)
      || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
    if (isStandalone) {
      gate.classList.add("hidden");
      document.body.classList.remove("ios-install-required");
      return false;
    }

    const ua = (window.navigator && window.navigator.userAgent) || "";
    const platform = (window.navigator && window.navigator.platform) || "";
    const maxTP = (window.navigator && window.navigator.maxTouchPoints) || 0;
    const isRealIos = /iPhone|iPod|iPad/i.test(ua)
      || (/Macintosh/i.test(ua) && maxTP > 1)
      || (platform === "MacIntel" && maxTP > 1);

    if (!forceIos && !isRealIos) {
      gate.classList.add("hidden");
      document.body.classList.remove("ios-install-required");
      return false;
    }

    const isNonSafariIos = iosParam === "inapp"
      || (isRealIos && iosParam !== "safari" && (!/Safari\//i.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|Telegram|Instagram|FBAN|FBAV|VKClient|YaBrowser/i.test(ua)));

    if (isNonSafariIos) {
      if (step1) step1.textContent = "Нажми «Открыть в Safari» в меню браузера";
      if (step2) step2.textContent = "В Safari нажми «Поделиться» → «На экран «Домой»»";
      if (step3) step3.textContent = "Нажми «Добавить» и запусти игру с новой иконки";
    } else {
      if (step1) step1.textContent = "Нажми «Поделиться» в Safari (кнопка со стрелкой вверх)";
      if (step2) step2.textContent = "Выбери пункт «На экран «Домой»»";
      if (step3) step3.textContent = "Нажми «Добавить» и открой игру с новой иконки";
    }

    document.body.classList.add("ios-install-required");
    gate.classList.remove("hidden");
    stopTitleCanvas();
    stopMapLoop();
    Sfx.updateNature("none", 0, 0);
    Sfx.stopEngine();
    return true;
  }

  function tryRequestAppFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      if (window.navigator && window.navigator.standalone) return;
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return;
      const root = document.documentElement;
      if (!root) return;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (typeof req === "function") {
        const res = req.call(root);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch (_) {
      // iPhone Safari без Fullscreen API или запрет браузера — тихо игнорируем без ошибок
    }
  }

  /* ==================== НАВИГАЦИЯ И КЛАВИАТУРА ==================== */
  $("btn-start").addEventListener("click", () => {
    if (isIosInstallRequired()) return;
    playSfx("click");
    tryRequestAppFullscreen();
    if ($("reset-confirm-box")) $("reset-confirm-box").classList.add("hidden");
    runSceneTransition(() => showScreen("map"));
  });
  if ($("btn-reset-progress")) {
    $("btn-reset-progress").addEventListener("click", () => {
      playSfx("click");
      if ($("reset-confirm-box")) $("reset-confirm-box").classList.toggle("hidden");
    });
  }
  if ($("btn-reset-cancel")) {
    $("btn-reset-cancel").addEventListener("click", () => {
      playSfx("click");
      if ($("reset-confirm-box")) $("reset-confirm-box").classList.add("hidden");
    });
  }
  if ($("btn-reset-confirm")) {
    $("btn-reset-confirm").addEventListener("click", () => {
      playSfx("click");
      resetAllProgress(false);
    });
  }
  $("btn-map-home").addEventListener("click", () => {
    playSfx("click");
    if (state.interior) {
      exitInterior();
      return;
    }
    runSceneTransition(() => showScreen("title"));
  });
  $("btn-map-finale").addEventListener("click", () => {
    playSfx("click");
    goToFinale();
  });
  $("btn-to-map").addEventListener("click", () => {
    playSfx("click");
    // Без телепорта: возвращаемся ровно туда, где пара стояла
    runSceneTransition(() => showScreen("map"));
  });
  $("btn-finale-map").addEventListener("click", () => {
    playSfx("click");
    if (window.TrailWorld) {
      const chest = window.TrailWorld.getChestSpot(11);
      if (chest) {
        state.trail.s = chest.s;
        saveTrailState();
      }
    }
    runSceneTransition(() => showScreen("map"));
  });

  function stepOpenedMonth(dir) {
    const opened = [...state.trail.opened].sort((a, b) => a - b);
    if (opened.length <= 1) return;
    const pos = opened.indexOf(state.currentMonthIdx);
    const nextIdx = pos === -1
      ? opened[0]
      : opened[(pos + dir + opened.length) % opened.length];
    state.currentMonthIdx = nextIdx;
    const mems = (DATA.months[nextIdx] && DATA.months[nextIdx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(state.currentMonthIdx);
    renderCalendar(state.currentMonthIdx);
  }
  $("btn-prev-month").addEventListener("click", () => stepOpenedMonth(-1));
  $("btn-next-month").addEventListener("click", () => stepOpenedMonth(1));

  $("btn-open-letter").addEventListener("click", () => {
    $("letter-modal").classList.remove("hidden");
    $("letter-modal").querySelector(".letter-card").scrollTop = 0;
    burstConfetti();
  });
  $("btn-letter-close").addEventListener("click", () => $("letter-modal").classList.add("hidden"));
  $("btn-letter-back").addEventListener("click", () => $("letter-modal").classList.add("hidden"));

  // ЭПИЛОГ • 2035: чёрная матовая Ауди на мосту в стиле GTA 6 (Вейс-Сити / Леонида)
  function ensureEpilogueLoaded(cb) {
    if (window.Epilogue && typeof window.Epilogue.start === "function") {
      cb();
      return;
    }
    let tries = 0;
    const poll = () => {
      if (window.Epilogue && typeof window.Epilogue.start === "function") {
        cb();
        return;
      }
      tries += 1;
      if (tries === 1 && !document.querySelector("script[data-epilogue-retry]")) {
        const existingTag = document.querySelector('script[src^="epilogue.js"]');
        const s = document.createElement("script");
        s.src = (existingTag && existingTag.getAttribute("src")) || "epilogue.js?v=93";
        s.async = true;
        s.dataset.epilogueRetry = "1";
        document.head.appendChild(s);
      }
      if (tries < 60) setTimeout(poll, 100);
    };
    poll();
  }

  function openEpilogue() {
    ensureEpilogueLoaded(() => {
      if (!window.Epilogue) return;
      $("letter-modal").classList.add("hidden");
      stopFinaleCanvas();
      Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
      window.Epilogue.start(() => {
        audioSettings = readAudioSettings();
        ambientMusic.on = Boolean(audioSettings.enabled);
        Sfx.syncBuses(false);
        syncMusicButtons();
        if (state.screen === "finale") startFinaleCanvas();
      });
    });
  }
  if ($("btn-epilogue")) $("btn-epilogue").addEventListener("click", openEpilogue);
  if ($("btn-letter-epilogue")) $("btn-letter-epilogue").addEventListener("click", openEpilogue);
  bindFinaleInteractions();
  $("btn-restart").addEventListener("click", () => {
    $("letter-modal").classList.add("hidden");
    showScreen("title");
  });

  function isAnyModalOpen() {
    const isOpen = (id) => {
      const el = $(id);
      return Boolean(el && !el.classList.contains("hidden"));
    };
    return isOpen("memory-modal")
      || isOpen("letter-modal")
      || isOpen("editor-modal")
      || isOpen("places-modal")
      || isOpen("wardrobe-modal")
      || isOpen("game-settings-modal");
  }

  window.addEventListener("keydown", (e) => {
    if (isIosInstallRequired()) return;
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter" || e.key === "e" || e.key === "E" || e.key === "у" || e.key === "У") {
        e.preventDefault();
        playSfx("click");
        state.overlaySkipFn();
      }
      return;
    }
    if (state.screen === "map" && (state.cinematic || state.storyCutscene || state.porchScene)) {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        skipCinematic();
      }
      return;
    }
    if (e.key === "Escape") {
      if (isSoundSettingsPanelOpen()) { e.preventDefault(); closeSoundSettingsPanel(); }
      else if ($("wardrobe-modal") && !$("wardrobe-modal").classList.contains("hidden")) closeWardrobeModal();
      else if ($("game-settings-modal") && !$("game-settings-modal").classList.contains("hidden")) closeGameSettingsModal();
      else if (!$("memory-modal").classList.contains("hidden")) closeMemoryModal();
      else if (!$("letter-modal").classList.contains("hidden")) $("letter-modal").classList.add("hidden");
      else if (!$("editor-modal").classList.contains("hidden")) $("editor-modal").classList.add("hidden");
      else if (!$("places-modal").classList.contains("hidden")) $("places-modal").classList.add("hidden");
      else if (state.screen === "map" && state.dialogueSeq) { e.preventDefault(); playSfx("click"); finishDialogueSeq(); }
      else if (state.screen === "map" && state.gymLive) stopGymLive();
      else if (state.screen === "map" && state.interior) exitInterior();
      return;
    }

    if (state.screen === "map" && !isAnyModalOpen()) {
      const k = e.key.toLowerCase();
      if (state.dialogueSeq) {
        if (e.key === "Enter" || e.key === " " || k === "e" || k === "у") {
          e.preventDefault();
          if (!e.repeat) advanceDialogueSeq();
        } else if (e.key.startsWith("Arrow") || ["w", "a", "s", "d", "ц", "ф", "ы", "в"].includes(k)) {
          e.preventDefault();
        }
        return;
      }
      if (e.key === "ArrowUp" || k === "w" || k === "ц") { state.input.up = true; e.preventDefault(); }
      else if (e.key === "ArrowDown" || k === "s" || k === "ы") { state.input.down = true; e.preventDefault(); }
      else if (e.key === "ArrowLeft" || k === "a" || k === "ф") { state.input.left = true; e.preventDefault(); }
      else if (e.key === "ArrowRight" || k === "d" || k === "в") { state.input.right = true; e.preventDefault(); }
      else if (e.key === "Shift" && ((state.schoolQuest && state.schoolQuest.stage === "boss_fight") || (state.yardQuest && state.yardQuest.stage === "fight"))) {
        e.preventDefault();
        if (state.yardQuest) yardScenarioDash();
        else schoolScenarioDash();
      }
      else if ((k === "q" || k === "й") && !e.repeat) { e.preventDefault(); startEmote(); }
      else if ((k === "r" || k === "к") && !e.repeat && !state.interior && !state.trailCar.driving) { e.preventDefault(); toggleLawnPose(); }
      else if (/^[1-5]$/.test(e.key) && !e.repeat) { e.preventDefault(); startEmote(parseInt(e.key, 10) - 1); }
      else if ((k === "h" || k === "р") && (state.car || state.trailCar.driving)) {
        e.preventDefault();
        if (state.car) state.car.hornPulse = 1;
        if (state.trailCar.driving) state.trailCar.hornPulse = 1;
        playSfx("horn");
      }
      else if (e.key === " " && state.trailCar.driving && !state.interior && !state.dialogueSeq && !state.schoolQuest && !state.yardQuest && !state.gymLive) {
        // Удержание Пробела за рулём включает управляемый дрифт (не выбрасывая из машины и не ломая Пробел в диалогах и мини-играх!)
        e.preventDefault();
        state.input.drift = true;
      }
      else if (e.key === "Enter" || e.key === " " || k === "e" || k === "у") {
        if (e.repeat) { e.preventDefault(); return; }
        if (state.dialogueSeq) { e.preventDefault(); advanceDialogueSeq(); }
        else if (state.schoolQuest) { e.preventDefault(); schoolScenarioAction(); }
        else if (state.yardQuest) { e.preventDefault(); yardScenarioAction(); }
        else if (state.gymLive) { e.preventDefault(); hitGymLive(); }
        else if (state.nearSpot && !e.repeat) { e.preventDefault(); triggerMapAction(); }
      }
      return;
    }

    if (state.screen === "calendar") {
      if (!$("memory-modal").classList.contains("hidden")) {
        if (e.key === "ArrowLeft") $("btn-mem-prev").click();
        if (e.key === "ArrowRight") $("btn-mem-next").click();
        return;
      }
      if (isAnyModalOpen()) return;
      const daysInMonth = new Date(DATA.meta.year || 2026, state.currentMonthIdx + 1, 0).getDate();
      let delta = 0;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft" || k === "a" || k === "ф") delta = -1;
      else if (e.key === "ArrowRight" || k === "d" || k === "в") delta = 1;
      else if (e.key === "ArrowUp" || k === "w" || k === "ц") delta = -7;
      else if (e.key === "ArrowDown" || k === "s" || k === "ы") delta = 7;

      if (delta !== 0) {
        e.preventDefault();
        const baseDay = calWalker.walking && calWalker.pendingDay != null
          ? calWalker.pendingDay
          : (calWalker.day || state.cursorDay);
        const nextDay = Math.max(1, Math.min(daysInMonth, baseDay + delta));
        walkCalToDay(nextDay, false);
      } else if (e.key === "Enter" || e.key === " ") {
        const m = DATA.months[state.currentMonthIdx];
        const list = (m.memories || []).filter((x) => x.day === state.cursorDay);
        if (list.length) { e.preventDefault(); openMemoryList(state.currentMonthIdx, list, 0); }
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (e.key === "ArrowUp" || k === "w" || k === "ц") state.input.up = false;
    else if (e.key === "ArrowDown" || k === "s" || k === "ы") state.input.down = false;
    else if (e.key === "ArrowLeft" || k === "a" || k === "ф") state.input.left = false;
    else if (e.key === "ArrowRight" || k === "d" || k === "в") state.input.right = false;
    else if (e.key === " ") state.input.drift = false;
  });

  /* ==================== ВСТРОЕННЫЙ РЕДАКТОР  ==================== */
  let editorMonthIdx = 0;

  function openEditor() {
    clearInputs();
    editorMonthIdx = state.currentMonthIdx;
    fillEditorGeneral();
    const sel = $("ed-month-select");
    sel.innerHTML = DATA.months.map((m, i) => `<option value="${i}">${i + 1}. ${m.name} (${m.place || ""})</option>`).join("");
    sel.value = String(editorMonthIdx);
    renderEditorMonth();
    renderEditorChecklist();
    $("editor-modal").classList.remove("hidden");
  }

  function fillEditorGeneral() {
    $("ed-title-left").value = DATA.meta.titleLeft || "";
    $("ed-title-right").value = DATA.meta.titleRight || "";
    $("ed-subtitle").value = DATA.meta.subtitle || "";
    $("ed-finale-title").value = DATA.meta.finaleTitle || "";
    $("ed-finale-letter").value = DATA.meta.finaleLetter || "";
    $("ed-show-fab").checked = !!DATA.meta.showEditorButton;
  }

  function bindGeneralInput(id, key) {
    $(id).addEventListener("input", () => {
      DATA.meta[key] = $(id).value;
      saveDraft();
      applyMetaUI();
    });
  }
  bindGeneralInput("ed-title-left", "titleLeft");
  bindGeneralInput("ed-title-right", "titleRight");
  bindGeneralInput("ed-subtitle", "subtitle");
  bindGeneralInput("ed-finale-title", "finaleTitle");
  bindGeneralInput("ed-finale-letter", "finaleLetter");
  $("ed-show-fab").addEventListener("change", () => {
    DATA.meta.showEditorButton = $("ed-show-fab").checked;
    saveDraft();
    applyMetaUI();
  });

  $("btn-open-editor").addEventListener("click", openEditor);
  $("btn-editor-close").addEventListener("click", () => {
    $("editor-modal").classList.add("hidden");
    if (state.screen === "calendar") renderCalendar(state.currentMonthIdx);
    else if (state.screen === "finale") renderFinale();
    else applyMetaUI();
  });

  document.querySelectorAll(".editor-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".editor-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".editor-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $(`pane-${tab.dataset.tab}`).classList.add("active");
      if (tab.dataset.tab === "export") renderEditorChecklist();
    });
  });

  $("ed-month-select").addEventListener("change", (e) => {
    editorMonthIdx = parseInt(e.target.value, 10) || 0;
    renderEditorMonth();
  });

  $("ed-month-place").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].place = e.target.value;
    saveDraft();
  });
  $("ed-month-subtitle").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].subtitle = e.target.value;
    saveDraft();
  });
  $("ed-voice-label").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].voice.label = e.target.value;
    saveDraft();
  });
  $("ed-voice-src").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].voice.src = e.target.value.trim();
    saveDraft();
  });

  $("ed-voice-file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const targetPath = `media/audio/${file.name}`;
    previewUrls.set(targetPath, URL.createObjectURL(file));
    DATA.months[editorMonthIdx].voice.src = targetPath;
    $("ed-voice-src").value = targetPath;
    $("ed-voice-file-note").textContent = `Предпросмотр готов! Положи «${file.name}» в папку media/audio/`;
    state.voiceMonthIdx = -1;
    saveDraft();
  });

  function renderEditorMonth() {
    const m = DATA.months[editorMonthIdx];
    $("ed-month-place").value = m.place || "";
    $("ed-month-subtitle").value = m.subtitle || "";
    $("ed-voice-label").value = (m.voice && m.voice.label) || "1 голосовое";
    $("ed-voice-src").value = (m.voice && m.voice.src) || "";
    $("ed-voice-file-note").textContent = "";

    const list = $("ed-memories-list");
    list.innerHTML = "";
    (m.memories || []).forEach((mem, idx) => {
      const box = document.createElement("div");
      box.className = "ed-mem-item";
      box.innerHTML = `
        <div class="ed-mem-row">
          <label class="ed-field">
            <span>День</span>
            <input type="number" min="1" max="31" value="${mem.day}" data-k="day" />
          </label>
          <label class="ed-field">
            <span>Тип</span>
            <select data-k="type">
              <option value="photo" ${mem.type !== "video" ? "selected" : ""}>Фото</option>
              <option value="video" ${mem.type === "video" ? "selected" : ""}>Видео</option>
            </select>
          </label>
          <button type="button" class="ed-btn-del" data-del="${idx}">Удалить</button>
        </div>
        <label class="ed-field">
          <span>Путь (media/photos/... или media/videos/...)</span>
          <input type="text" value="${escapeHtml(mem.src)}" data-k="src" />
        </label>
        <label class="ed-file-btn">
          Выбрать фото/видео с ПК (предпросмотр)
          <input type="file" accept="image/*,video/*" data-file="${idx}" />
        </label>
        <label class="ed-field">
          <span>Подпись</span>
          <textarea rows="2" data-k="caption">${escapeHtml(mem.caption)}</textarea>
        </label>
        <div class="ed-mem-row-2">
          <label class="ed-field">
            <span>Стикер (необязательно)</span>
            <input type="text" value="${escapeHtml(mem.badge || "")}" placeholder="Например: 14 февраля " data-k="badge" />
          </label>
          <label class="ed-field">
            <span>Цвет</span>
            <select data-k="badgeColor">
              <option value="pink" ${mem.badgeColor === "pink" ? "selected" : ""}>Розовый</option>
              <option value="green" ${mem.badgeColor === "green" ? "selected" : ""}>Зелёный</option>
              <option value="blue" ${mem.badgeColor === "blue" ? "selected" : ""}>Голубой</option>
              <option value="yellow" ${mem.badgeColor === "yellow" ? "selected" : ""}>Жёлтый</option>
            </select>
          </label>
        </div>
      `;

      box.querySelectorAll("[data-k]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.k;
          mem[k] = k === "day" ? Math.max(1, Math.min(31, parseInt(inp.value, 10) || 1)) : inp.value;
          saveDraft();
        });
      });

      box.querySelector("[data-del]").addEventListener("click", () => {
        m.memories.splice(idx, 1);
        saveDraft();
        renderEditorMonth();
      });

      box.querySelector("[data-file]").addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const isVid = file.type.startsWith("video/");
        const targetPath = `${isVid ? "media/videos" : "media/photos"}/${file.name}`;
        previewUrls.set(targetPath, URL.createObjectURL(file));
        mem.type = isVid ? "video" : "photo";
        mem.src = targetPath;
        saveDraft();
        renderEditorMonth();
      });

      list.appendChild(box);
    });
  }

  $("btn-ed-add-mem").addEventListener("click", () => {
    const m = DATA.months[editorMonthIdx];
    m.memories.push({
      id: `${m.id}-${Date.now().toString(36)}`,
      day: 1,
      type: "photo",
      src: "",
      caption: "",
      badge: "",
      badgeColor: "pink",
    });
    saveDraft();
    renderEditorMonth();
  });

  function renderEditorChecklist() {
    const files = new Set();
    DATA.months.forEach((m) => {
      if (m.voice && m.voice.src) files.add(m.voice.src);
      (m.memories || []).forEach((mem) => {
        if (mem.src) files.add(mem.src);
      });
    });
    $("ed-files-checklist").innerHTML = [...files].sort().map((f) => `<li><code>${escapeHtml(f)}</code></li>`).join("");
  }

  $("btn-ed-download").addEventListener("click", () => {
    const content = `/* ==========================================================================\n   data.js - Сгенерировано встроенным редактором\n   ========================================================================== */\nwindow.LOVE_DATA = ${JSON.stringify(DATA, null, 2)};\n`;
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  $("btn-ed-reset").addEventListener("click", () => {
    if (!confirm("Сбросить черновик редактора и вернуть данные из файла data.js?")) return;
    localStorage.removeItem(STORAGE_DRAFT);
    DATA = JSON.parse(JSON.stringify(BASE_DATA));
    fillEditorGeneral();
    renderEditorMonth();
    renderEditorChecklist();
    applyMetaUI();
  });

  /* ==================== НАСТРОЙКИ ИГРЫ И ИНТЕРАКТИВНЫЙ ГАРДЕРОБ (v98) ==================== */
  const STORAGE_GAME_SETTINGS = "md2026_settings_v98";
  const gameSettings = (() => {
    const def = {
      weather: "high",
      showNames: true,
      showHints: true,
      camZoom: true,
      joySize: "medium",
    };
    try {
      const raw = localStorage.getItem(STORAGE_GAME_SETTINGS);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && (p.weather === "high" || p.weather === "medium" || p.weather === "low")) def.weather = p.weather;
        if (p && typeof p.showNames === "boolean") def.showNames = p.showNames;
        if (p && typeof p.showHints === "boolean") def.showHints = p.showHints;
        if (p && typeof p.camZoom === "boolean") def.camZoom = p.camZoom;
        if (p && (p.joySize === "small" || p.joySize === "medium" || p.joySize === "large")) def.joySize = p.joySize;
      }
    } catch {}
    return def;
  })();

  function saveAndApplyGameSettings() {
    try { localStorage.setItem(STORAGE_GAME_SETTINGS, JSON.stringify(gameSettings)); } catch {}
    document.body.classList.toggle("hide-hints", !gameSettings.showHints);
    document.body.classList.toggle("joy-sm", gameSettings.joySize === "small");
    document.body.classList.toggle("joy-lg", gameSettings.joySize === "large");
  }
  saveAndApplyGameSettings();

  const WD_DIRS8 = [
    { id: "down", label: "Спереди" },
    { id: "down_right", label: "Вперёд-право" },
    { id: "right", label: "Справа" },
    { id: "up_right", label: "Назад-право" },
    { id: "up", label: "Со спины" },
    { id: "up_left", label: "Назад-лево" },
    { id: "left", label: "Слева" },
    { id: "down_left", label: "Вперёд-лево" },
  ];
  const WD_SWATCHES = {
    auto: "#e8b858",
    summer: "#232128",
    crop_white: "#eeecf2",
    autumn: "#64321d",
    coat_cream: "#d8c4ae",
    winter: "#14131b",
    jeans: "#4c4d59",
    boots: "#5e2b24",
    jeans_black: "#181822",
    tee_white: "#eeeef4",
    tee_olive: "#3a5038",
    joggers: "#aeb0b5",
    trousers: "#23222b",
    winter_pants: "#434553",
    none: "#cfc2a8",
    bow: "#e63556",
    shades: "#1f2330",
    pin: "#ff4d6d",
    beanie: "#2b2c3a",
    cap: "#262838",
  };

  const wdUi = {
    hero: "dasha",
    slot: "top",
    season: "winter",
    dirIdx: 0,
    walking: false,
    rafId: 0,
  };

  function renderWardrobeItems() {
    const grid = $("wardrobe-items-grid");
    const S = window.PixelSprites;
    if (!grid || !S || !S.WARDROBE_CATALOG || !S.getWardrobe) return;
    const cat = S.WARDROBE_CATALOG[wdUi.hero];
    const list = (cat && cat[wdUi.slot]) || [];
    const cur = S.getWardrobe()[wdUi.hero][wdUi.slot];
    grid.innerHTML = "";
    list.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wd-item-card" + (item.id === cur ? " is-selected" : "");
      const sw = document.createElement("span");
      sw.className = "wd-swatch";
      sw.style.backgroundColor = WD_SWATCHES[item.id] || "#d6be96";
      const lbl = document.createElement("span");
      lbl.textContent = item.label;
      btn.appendChild(sw);
      btn.appendChild(lbl);
      btn.addEventListener("click", () => {
        playSfx("click");
        S.setWardrobe(wdUi.hero, { [wdUi.slot]: item.id });
        const bp = $("btn-dasha-pants");
        if (bp && S.getDashaAutumnPants) {
          const isJeans = S.getDashaAutumnPants() === "jeans";
          bp.textContent = isJeans ? "Джинсы" : "Сапоги";
          bp.classList.toggle("is-hd-active", isJeans);
        }
        renderWardrobeItems();
      });
      grid.appendChild(btn);
    });

    if ($("btn-wardrobe-dasha")) {
      $("btn-wardrobe-dasha").classList.toggle("is-active", wdUi.hero === "dasha");
      $("btn-wardrobe-dasha").setAttribute("aria-selected", wdUi.hero === "dasha" ? "true" : "false");
    }
    if ($("btn-wardrobe-misha")) {
      $("btn-wardrobe-misha").classList.toggle("is-active", wdUi.hero === "misha");
      $("btn-wardrobe-misha").setAttribute("aria-selected", wdUi.hero === "misha" ? "true" : "false");
    }
    document.querySelectorAll(".wd-slot-tab").forEach((el) => {
      const active = el.getAttribute("data-wd-slot") === wdUi.slot;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".wd-season-btn").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-wd-season") === wdUi.season);
    });
    if ($("wd-dir-label")) $("wd-dir-label").textContent = WD_DIRS8[wdUi.dirIdx].label;
    if ($("btn-wd-walk-toggle")) {
      $("btn-wd-walk-toggle").classList.toggle("is-active", wdUi.walking);
      $("btn-wd-walk-toggle").textContent = wdUi.walking ? "Стоять" : "Идти";
    }
  }

  function drawWardrobePreviewLoop(ts) {
    const modal = $("wardrobe-modal");
    const cv = $("wardrobe-preview-canvas");
    const S = window.PixelSprites;
    if (!modal || modal.classList.contains("hidden") || !cv || !S || !S.drawCharacter) {
      wdUi.rafId = 0;
      return;
    }
    const ctx = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    const t = (ts || performance.now()) * 0.001;
    ctx.imageSmoothingEnabled = false;
    const bgSky = wdUi.season === "winter" ? "#263452" : (wdUi.season === "summer" ? "#2c4c48" : "#3a2e3e");
    const bgFloor = wdUi.season === "winter" ? "#c8d9ee" : (wdUi.season === "summer" ? "#548a42" : "#9c6d42");
    ctx.fillStyle = bgSky;
    ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = bgFloor;
    ctx.fillRect(0, 78, w, h - 78);
    ctx.fillStyle = "rgba(24, 18, 28, 0.25)";
    ctx.fillRect(0, 78, w, 4);

    const activeCx = wdUi.hero === "dasha" ? 54 : 114;
    ctx.fillStyle = "rgba(255, 224, 125, 0.42)";
    ctx.fillRect(activeCx - 24, 98, 48, 12);
    ctx.fillStyle = "rgba(24, 18, 28, 0.28)";
    ctx.fillRect(34, 102, 40, 6);
    ctx.fillRect(94, 102, 40, 6);

    const dir = WD_DIRS8[wdUi.dirIdx].id;
    const frame = wdUi.walking ? ((Math.floor(t * 7.5) % 4) + 1) : 0;
    const sc = 2;
    S.drawCharacter(ctx, "dasha", 54 - 8 * sc, 104 - 23 * sc, sc, frame, wdUi.season, false, dir, { t });
    S.drawCharacter(ctx, "misha", 114 - 8 * sc, 104 - 23 * sc, sc, frame, wdUi.season, false, dir, { t });

    wdUi.rafId = requestAnimationFrame(drawWardrobePreviewLoop);
  }

  function openWardrobeModal(initialHero) {
    const modal = $("wardrobe-modal");
    if (!modal) return;
    closeSoundSettingsPanel();
    closeGameSettingsModal();
    clearInputs();
    if (initialHero === "dasha" || initialHero === "misha") wdUi.hero = initialHero;
    if (state.screen === "map" && window.TrailWorld && !state.interior) {
      const sNow = window.TrailWorld.seasonAt(state.player.x, state.player.y);
      wdUi.season = sNow === "winter" ? "winter" : (sNow === "summer" ? "summer" : "autumn");
    }
    renderWardrobeItems();
    modal.classList.remove("hidden");
    if (!wdUi.rafId) wdUi.rafId = requestAnimationFrame(drawWardrobePreviewLoop);
  }

  function closeWardrobeModal() {
    const modal = $("wardrobe-modal");
    if (!modal || modal.classList.contains("hidden")) return false;
    modal.classList.add("hidden");
    if (wdUi.rafId) {
      cancelAnimationFrame(wdUi.rafId);
      wdUi.rafId = 0;
    }
    return true;
  }

  let gsetResetArmTimer = 0;
  function syncGameSettingsUI() {
    document.querySelectorAll("[data-gset-group]").forEach((grp) => {
      const key = grp.getAttribute("data-gset-group");
      grp.querySelectorAll("[data-gset-val]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-gset-val") === gameSettings[key]);
      });
    });
    const setTgl = (id, on) => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle("is-on", Boolean(on));
      el.setAttribute("aria-pressed", on ? "true" : "false");
      el.textContent = on ? "Вкл" : "Выкл";
    };
    setTgl("btn-gset-names", gameSettings.showNames);
    setTgl("btn-gset-hints", gameSettings.showHints);
    setTgl("btn-gset-zoom", gameSettings.camZoom);
    const s = Sfx.getSettings();
    setTgl("btn-gset-sound", ambientMusic.on);
    const setSl = (rngId, valId, v) => {
      const pct = Math.round(Math.max(0, Math.min(1, v)) * 100);
      if ($(rngId)) $(rngId).value = String(pct);
      if ($(valId)) $(valId).textContent = `${pct}%`;
    };
    setSl("rng-gset-steps", "val-gset-steps", s.steps);
    setSl("rng-gset-trees", "val-gset-trees", s.trees);
    setSl("rng-gset-nature", "val-gset-nature", s.nature);
    setSl("rng-gset-typing", "val-gset-typing", s.typingVol);
    if ($("btn-gset-reset-prog")) {
      $("btn-gset-reset-prog").textContent = "Сброс игры";
      $("btn-gset-reset-prog").dataset.armed = "";
    }
  }

  function openGameSettingsModal() {
    const modal = $("game-settings-modal");
    if (!modal) return;
    closeSoundSettingsPanel();
    closeWardrobeModal();
    clearInputs();
    syncGameSettingsUI();
    modal.classList.remove("hidden");
  }

  function closeGameSettingsModal() {
    const modal = $("game-settings-modal");
    if (!modal || modal.classList.contains("hidden")) return false;
    modal.classList.add("hidden");
    if (gsetResetArmTimer) { clearTimeout(gsetResetArmTimer); gsetResetArmTimer = 0; }
    return true;
  }

  ["btn-title-wardrobe", "btn-trail-wardrobe", "btn-map-wardrobe"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); openWardrobeModal(); });
  });
  ["btn-wardrobe-close", "btn-wardrobe-done"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); closeWardrobeModal(); });
  });
  if ($("wardrobe-modal")) {
    $("wardrobe-modal").addEventListener("click", (e) => {
      if (e.target === $("wardrobe-modal")) closeWardrobeModal();
    });
  }
  if ($("btn-wardrobe-dasha")) $("btn-wardrobe-dasha").addEventListener("click", () => { playSfx("click"); wdUi.hero = "dasha"; renderWardrobeItems(); });
  if ($("btn-wardrobe-misha")) $("btn-wardrobe-misha").addEventListener("click", () => { playSfx("click"); wdUi.hero = "misha"; renderWardrobeItems(); });
  document.querySelectorAll(".wd-slot-tab").forEach((el) => {
    el.addEventListener("click", () => {
      playSfx("click");
      wdUi.slot = el.getAttribute("data-wd-slot") || "top";
      renderWardrobeItems();
    });
  });
  document.querySelectorAll(".wd-season-btn").forEach((el) => {
    el.addEventListener("click", () => {
      playSfx("click");
      wdUi.season = el.getAttribute("data-wd-season") || "winter";
      renderWardrobeItems();
    });
  });
  if ($("btn-wd-turn-left")) $("btn-wd-turn-left").addEventListener("click", () => { playSfx("click"); wdUi.dirIdx = (wdUi.dirIdx + WD_DIRS8.length - 1) % WD_DIRS8.length; renderWardrobeItems(); });
  if ($("btn-wd-turn-right")) $("btn-wd-turn-right").addEventListener("click", () => { playSfx("click"); wdUi.dirIdx = (wdUi.dirIdx + 1) % WD_DIRS8.length; renderWardrobeItems(); });
  if ($("btn-wd-walk-toggle")) $("btn-wd-walk-toggle").addEventListener("click", () => { playSfx("click"); wdUi.walking = !wdUi.walking; renderWardrobeItems(); });
  if ($("btn-wardrobe-reset")) {
    $("btn-wardrobe-reset").addEventListener("click", () => {
      playSfx("click");
      if (window.PixelSprites && window.PixelSprites.resetWardrobe) window.PixelSprites.resetWardrobe();
      renderWardrobeItems();
    });
  }

  ["btn-title-settings", "btn-trail-settings", "btn-map-settings"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); openGameSettingsModal(); });
  });
  if ($("btn-gset-close")) $("btn-gset-close").addEventListener("click", () => { playSfx("click"); closeGameSettingsModal(); });
  if ($("game-settings-modal")) {
    $("game-settings-modal").addEventListener("click", (e) => {
      if (e.target === $("game-settings-modal")) closeGameSettingsModal();
    });
  }
  document.querySelectorAll("[data-gset-group]").forEach((grp) => {
    const key = grp.getAttribute("data-gset-group");
    grp.querySelectorAll("[data-gset-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        playSfx("click");
        gameSettings[key] = btn.getAttribute("data-gset-val");
        saveAndApplyGameSettings();
        syncGameSettingsUI();
      });
    });
  });
  if ($("btn-gset-names")) $("btn-gset-names").addEventListener("click", () => { playSfx("click"); gameSettings.showNames = !gameSettings.showNames; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-hints")) $("btn-gset-hints").addEventListener("click", () => { playSfx("click"); gameSettings.showHints = !gameSettings.showHints; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-zoom")) $("btn-gset-zoom").addEventListener("click", () => { playSfx("click"); gameSettings.camZoom = !gameSettings.camZoom; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-sound")) {
    $("btn-gset-sound").addEventListener("click", () => {
      ensureAudioUnlocked();
      toggleAmbientMusic();
      syncSoundSettingsPanelUI();
      syncGameSettingsUI();
    });
  }
  [
    ["rng-gset-steps", "val-gset-steps", "steps"],
    ["rng-gset-trees", "val-gset-trees", "trees"],
    ["rng-gset-nature", "val-gset-nature", "nature"],
    ["rng-gset-typing", "val-gset-typing", "typingVol"],
  ].forEach(([rngId, valId, sKey]) => {
    const rng = $(rngId);
    if (!rng) return;
    rng.addEventListener("input", () => {
      const pct = Math.max(0, Math.min(100, Number(rng.value) || 0));
      if ($(valId)) $(valId).textContent = `${pct}%`;
      Sfx.setSettings({ [sKey]: pct / 100 });
      syncSoundSettingsPanelUI();
    });
  });
  if ($("btn-gset-open-wardrobe")) {
    $("btn-gset-open-wardrobe").addEventListener("click", () => {
      playSfx("click");
      openWardrobeModal();
    });
  }
  if ($("btn-gset-reset-prog")) {
    $("btn-gset-reset-prog").addEventListener("click", () => {
      const btn = $("btn-gset-reset-prog");
      playSfx("click");
      if (btn.dataset.armed !== "1") {
        btn.dataset.armed = "1";
        btn.textContent = "Точно сбросить?";
        if (gsetResetArmTimer) clearTimeout(gsetResetArmTimer);
        gsetResetArmTimer = setTimeout(() => {
          btn.dataset.armed = "";
          btn.textContent = "Сброс игры";
        }, 4000);
        return;
      }
      closeGameSettingsModal();
      resetAllProgress(false);
    });
  }

  /* --------------------------- Инициализация --------------------------- */
  try {
    if (document.fonts && document.fonts.load) {
      document.fonts.load('400 18px "MinecraftPixel"');
      document.fonts.load('700 18px "MinecraftPixel"');
    }
  } catch {}
  try {
    if ($("rotate-couple") && window.PixelSprites && window.PixelSprites.renderRotateCouple) {
      window.PixelSprites.renderRotateCouple($("rotate-couple"), 0, true);
    }
  } catch {}
  // В старых сохранениях победы фиксировались только достижениями и флагом ноября.
  state.gymDone = new Set(state.story.completed || []);
  if (state.story.nov || state.achievements.has("yard_hero")) state.gymDone.add("yard_gopniks");
  if (state.achievements.has("boss_win")) {
    state.gymDone.add("school_bell");
    state.gymDone.add("koroleva_boss");
  }
  if (state.achievements.has("gym_master")) GYM_GAMES.forEach((id) => state.gymDone.add(id));
  try {
    if (window.TrailWorld) {
      window.TrailWorld.init(DATA);
      loadTrailState();
      syncPlayerToTrail();
    }
  } catch (err) {
    console.error("TrailWorld init error:", err);
  }
  bindGamepad();
  bindTrailHud();
  applyMetaUI();
  const iosGateActive = initIosInstallGate();

  // Отладочные диплинки (?story=reset|all&touch=1&screen=map|calendar|finale&month=N&s=S&mem=ID&interior=gym|school|dasha_house|kb_shop&ix=X&iy=Y)
  (function applyDeepLink() {
    const q = new URLSearchParams(window.location.search);
    if (document.fonts && document.fonts.load) {
      document.fonts.load('16px "MinecraftPixel"').catch(() => {});
    }
    if (q.get("touch") === "1") {
      document.documentElement.classList.add("force-touch");
    }
    const storyParam = q.get("story");
    if (storyParam === "reset") {
      resetAllProgress(true);
    } else if (storyParam === "all") {
      const flIds = (window.TrailWorld && window.TrailWorld.storyPoints && window.TrailWorld.storyPoints.flowers.length)
        ? window.TrailWorld.storyPoints.flowers.map((f) => f.id)
        : ["fl-1", "fl-2", "fl-3"];
      state.story = {
        prologue: true,
        diaryFound: true,
        febLesson: true,
        flowers: flIds,
        bonya: true,
        july: 3,
        bag: [],
        aug: true,
        sep: true,
        octLamps: [0, 1, 2, 3],
        nov: true,
        snowAngels: [],
        seenIntro: ["gym", "school", "dasha_house"],
      };
      state.trail.opened = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      state.gymDone = new Set([...GYM_GAMES, "school_bell", "koroleva_boss", "yard_gopniks"]);
      saveStory();
      saveTrailState();
    }
    if (storyParam === "reset" || storyParam === "all") {
      applyMetaUI();
    }
    if (!iosGateActive) {
      const scr = q.get("screen") || (q.get("interior") ? "map" : null);
      const mStr = q.get("month");
      const sStr = q.get("s");
      const memId = q.get("mem");
      const interiorId = q.get("interior");
      const ixStr = q.get("ix");
      const iyStr = q.get("iy");
      if (mStr != null && mStr !== "") {
        const mi = parseInt(mStr, 10);
        if (Number.isFinite(mi) && mi >= 0 && mi < 12) {
          state.currentMonthIdx = mi;
          const mems = (DATA.months[mi] && DATA.months[mi].memories) || [];
          state.cursorDay = mems.length ? mems[0].day : 1;
          if (window.TrailWorld && (!sStr || sStr === "")) {
            const chest = window.TrailWorld.getChestSpot(mi);
            if (chest) state.trail.s = chest.s;
          }
        }
      }
      if (sStr != null && sStr !== "" && window.TrailWorld) {
        const sv = parseFloat(sStr);
        if (Number.isFinite(sv)) state.trail.s = sv;
      }
      if (scr === "map" || scr === "calendar" || scr === "finale") {
        showScreen(scr);
      } else {
        startTitleCanvas();
      }
      if (scr === "map" && interiorId && window.TrailWorld && window.PixelInteriors && window.PixelInteriors.has(interiorId)) {
        let bSpot = window.TrailWorld.spots.find((sp) => sp.kind === "building" && sp.landmark === interiorId);
        if (!bSpot && interiorId === "podiezd") {
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "b-dasha");
          if (dSpot) bSpot = { ...dSpot, id: `b-${interiorId}`, landmark: interiorId };
        }
        if (bSpot) {
          enterInterior(bSpot, { instant: true, skipIntro: q.get("cine") !== "1" });
          const ix = parseFloat(ixStr);
          const iy = parseFloat(iyStr);
          if (Number.isFinite(ix) || Number.isFinite(iy)) {
            setTimeout(() => {
              if (state.interior && state.interior.landmark === interiorId) {
                // Координаты диплинка заменяют автоматические шаги от двери.
                state.player.path = [];
                state.player.target = null;
                if (Number.isFinite(ix)) state.player.x = ix;
                if (Number.isFinite(iy)) state.player.y = iy;
                updateProximitySpot();
                const canvas = $("map-canvas");
                const room = state.interior.room;
                const vw = canvas ? canvas.width : window.innerWidth;
                const vh = canvas ? canvas.height : window.innerHeight;
                state.camera.x = vw >= room.w ? -(vw - room.w) / 2 : Math.max(0, Math.min(room.w - vw, state.player.x - vw / 2));
                state.camera.y = vh >= room.h ? -(vh - room.h) / 2 : Math.max(0, Math.min(room.h - vh, state.player.y - vh / 2));
              }
            }, 260);
          }
        }
      }
      if (memId) {
        for (let mi = 0; mi < DATA.months.length; mi++) {
          const list = DATA.months[mi].memories || [];
          const found = list.find((m) => m.id === memId);
          if (found) {
            const dayList = list.filter((m) => m.day === found.day);
            const idx = Math.max(0, dayList.findIndex((m) => m.id === memId));
            if (scr !== "calendar" || state.currentMonthIdx !== mi) {
              state.currentMonthIdx = mi;
              state.cursorDay = found.day;
              showScreen("calendar");
            }
            setTimeout(() => openMemoryList(mi, dayList, idx), 60);
            break;
          }
        }
      }
    }
    window.__mdState = () => ({
      iosInstallGate: isIosInstallRequired(),
      px: state.player.x,
      py: state.player.y,
      dir: state.player.dir,
      frame: state.player.frame,
      screen: state.screen,
      interior: state.interior ? state.interior.landmark : null,
      driving: state.trailCar.driving,
      dir8: state.trailCar.dir8,
      carAngle: state.trailCar.angle || 0,
      carSpeed: Math.hypot(state.trailCar.vx || 0, state.trailCar.vy || 0),
      drifting: Boolean(state.trailCar.drifting),
      driftAmount: state.trailCar.driftAmount || 0,
      slipAngle: state.trailCar.slipAngle || 0,
      tireTracks: (state.tireTracks || []).length,
      tireSurfaces: [...new Set((state.tireTracks || []).map((t) => t.surf))],
      debug: Boolean(state.debugCollisions),
      openedChapters: [...state.trail.opened],
      diaryFound: Boolean(state.story.diaryFound),
      snowAngels: Array.isArray(state.story.snowAngels) ? state.story.snowAngels.length : 0,
      worldPose: state.worldPose ? state.worldPose.kind : null,
      camZoom: Number((state.camZoom && state.camZoom.cur) || 1),
      viewW: state.lastViewW || 0,
      viewH: state.lastViewH || 0,
      artScale: pickPixelScale(
        window.innerHeight,
        state.interior && state.interior.room ? state.interior.room.h : (window.TrailWorld ? window.TrailWorld.H : WORLD.h)
      ),
      diaryMobileOpen: Boolean($("trail-chapters-panel") && $("trail-chapters-panel").classList.contains("is-diary-open")),
      cinematicActive: Boolean(state.cinematic || state.storyCutscene),
      hasWalkTarget: Boolean((state.trail && state.trail.targetX !== null) || (state.player && (state.player.target !== null || (state.player.path && state.player.path.length > 0)))),
      npcCount: (window.TrailWorld && window.TrailWorld.getNpcCount) ? window.TrailWorld.getNpcCount() : 0,
      interiorNpcCount: (state.interior && window.PixelInteriors && window.PixelInteriors.getRoomNpcCount)
        ? window.PixelInteriors.getRoomNpcCount(state.interior.landmark)
        : 0,
      skipCinematic,
      triggerGymIntro: () => {
        if (state.interior && state.interior.room) {
          startInteriorIntroCinematic(state.interior.landmark, state.interior.room);
        }
      },
      sparks: state.mapSparks.length,
      near: state.nearSpot ? state.nearSpot.id : null,
      district: window.TrailWorld && window.TrailWorld.districtAt ? window.TrailWorld.districtAt(state.player.x, state.player.y).name : "",
      season: window.TrailWorld ? window.TrailWorld.seasonAt(state.player.x, state.player.y) : "",
      setDebug: (v) => { state.debugCollisions = Boolean(v); },
      boardCarInstant: (x, y, ang, raw) => {
        const car = ensureTrailCar();
        state.actionCutscene = null;
        const a0 = typeof ang === "number" ? ang : 0;
        if (typeof x === "number" && typeof y === "number") {
          const safe = raw ? { x, y } : pickSafeCarParkSpot(x, y, a0);
          if (!safe) throw new Error("No free space for the car");
          state.player.x = safe.x;
          state.player.y = safe.y;
          state.trail.x = safe.x;
          state.trail.y = safe.y;
          car.x = safe.x;
          car.y = safe.y;
        }
        car.angle = a0;
        car.dir8 = angleToDir8(car.angle);
        car.vx = 0;
        car.vy = 0;
        car.driftHold = 0;
        car.driftAmount = 0;
        car.drifting = false;
        car.slipAngle = 0;
        car.driving = true;
        car.lastRearL = null;
        car.lastRearR = null;
        updateTrailNextButton();
        updateQuestPill();
      },
      stepTrail: (dt) => updateTrailWalker(dt),
      dialogueOpen: () => Boolean(state.dialogueSeq),
      startTestDialogue: () => {
        playDialogueSeq([
          { who: "misha", text: "Тестовая реплика 1", expr: "happy" },
          { who: "dasha", text: "Тестовая реплика 2", expr: "love" },
        ]);
      },
      toggleCar: toggleTrailCar,
      finishDialogueSeq,
      say: (txt) => setSpeech(String(txt || ""), 4, "misha", "happy"),
      setVoiceDuck: (on) => {
        state.voicePlaying = Boolean(on);
        updateMapNatureAmbience();
      },
      enterInteriorById: (landmarkId) => {
        if (!window.TrailWorld) return false;
        const bSpot = window.TrailWorld.spots.find((sp) => sp.kind === "building" && sp.landmark === landmarkId);
        if (!bSpot) return false;
        return enterInterior(bSpot, { instant: true, skipIntro: true });
      },
      teleportInterior: (x, y) => {
        state.player.x = x;
        state.player.y = y;
        state.player.target = null;
        state.player.path = [];
      },
      teleport: (x, y) => {
        state.actionCutscene = null;
        state.player.x = x;
        state.player.y = y;
        state.trail.x = x;
        state.trail.y = y;
        if (state.trailCar.driving) {
          state.trailCar.x = x;
          state.trailCar.y = y;
          state.trailCar.lastRearL = null;
          state.trailCar.lastRearR = null;
        }
        state.trail.targetX = null;
        state.trail.targetY = null;
        syncPlayerToTrail();
        renderTrailChaptersUI(true);
        updateQuestPill();
      },
    });
    document.body.classList.remove("app-loading");
    if ($("boot-watchdog-box")) $("boot-watchdog-box").classList.add("hidden");
    window.__mdBootReady = true;
  })();
})();
