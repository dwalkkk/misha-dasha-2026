/* ==========================================================================
   app.js - Игровой движок "ДАША  МИША - Игра о нашем 2026 • Йошкар-Ола"
   ========================================================================== */
(async function () {
  "use strict";
  if (window.__mdVersionBlocked) return;
  // Non-blocking, idempotent. Trail fixtures are redrawn in Y order every frame.
  window.PixelSprites?.nanoWorld?.preload();
  // Wait for this deployment's data before the engine snapshots LOVE_DATA.
  // file:// and offline/malformed overrides still start with the authored defaults.
  if (window.MDContent) {
    try { await window.MDContent.start(); }
    catch (e) { console.warn("Не удалось применить настройки содержания:", e.message); }
  }
  function authoredText(s) { return window.MDContent?.line(s) ?? s; }
  const studio = new URLSearchParams(location.search).get("preview") === "admin";
  const studioQuery = new URLSearchParams(location.search).get("studio") === "1";
  const studioStage = studio && (studioQuery || new URLSearchParams(location.search).has("field"));
  if ((studio || studioQuery) && document.body) {
    document.body.classList.add("studio-mode");
  }
  // The draft is read by content-runtime. Gameplay in the studio is disposable.
  const scratch = new Map();
  const localStorage = studio ? {
    getItem: key => scratch.get(key) ?? null,
    setItem: (key,value) => scratch.set(key,String(value)),
    removeItem: key => scratch.delete(key)
  } : {
    getItem: key => window.localStorage.getItem(key),
    setItem: (key,value) => window.localStorage.setItem(key,value),
    removeItem: key => window.localStorage.removeItem(key)
  };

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
    input: { up: false, down: false, left: false, right: false, drift: false, sprint: false },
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
  let saveWarningShown = false;
  function writeProgress(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      if (saveWarningShown) return;
      saveWarningShown = true;
      const notice = $("save-warning");
      notice.classList.remove("hidden");
      setTimeout(() => notice.classList.add("hidden"), 6000);
    }
  }
  function loadViewedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_VIEWED) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveViewedSet() {
    writeProgress(STORAGE_VIEWED, [...state.viewedIds]);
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
    writeProgress(STORAGE_ACH, [...state.achievements]);
  }
  function loadLastMonth() {
    try {
      const n = Number(localStorage.getItem(STORAGE_MONTH));
      return Number.isInteger(n) && n >= 0 && n < 12 ? n : 0;
    } catch { return 0; }
  }
  function saveLastMonth(idx) {
    writeProgress(STORAGE_MONTH, idx);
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
    writeProgress(STORAGE_TRAIL, {
      x: Math.round(state.trail.x ?? 1160),
      y: Math.round(state.trail.y ?? 640),
      s: Math.round(state.trail.s || 0),
      opened: [...state.trail.opened],
    });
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
      sideItems: [],
      sideMet: [],
      sideDone: [],
      talkedHouses: [],
      talkedNpcs: [],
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
        if (Array.isArray(raw.sideMet)) base.sideMet = [...new Set(raw.sideMet.filter(id => typeof id === "string"))];
        if (Array.isArray(raw.sideItems)) {
          base.sideItems = [...new Set(raw.sideItems.filter((x) => typeof x === "string"))];
        }
        if (Array.isArray(raw.sideDone)) {
          base.sideDone = [...new Set(raw.sideDone.filter((x) => typeof x === "string"))];
        }
        if (Array.isArray(raw.talkedHouses)) {
          base.talkedHouses = [...new Set(raw.talkedHouses.filter((x) => typeof x === "string"))];
        }
        if (Array.isArray(raw.talkedNpcs)) {
          base.talkedNpcs = [...new Set(raw.talkedNpcs.filter((x) => typeof x === "string"))];
        }
        // Обратная совместимость со старыми сохранениями: если уже были открыты задания — дневник уже найден!
        const hasLegacyProgress = base.febLesson || base.flowers.length > 0 || base.bonya || base.july > 0 || base.aug || base.sep || base.octLamps.length > 0 || base.nov || (base.completed && base.completed.length > 0);
        base.diaryFound = typeof raw.diaryFound === "boolean" ? raw.diaryFound : hasLegacyProgress;
      }
    } catch {}
    return base;
  }
  function saveStory() {
    writeProgress(STORAGE_STORY, { ...state.story, completed: [...state.gymDone] });
  }
  function loadDraftOrBase() {
    // The full old in-game draft is kept, but cannot mask an active published override.
    if (window.MDContent?.hasOverrides()) return JSON.parse(JSON.stringify(BASE_DATA));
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
    clearInputs();
    hideChapterBanner();
    if (state.schoolQuest) stopSchoolScenario();
    if (state.yardQuest) stopYardScenario();
    if (state.gymLive) stopGymLive();
    if (state.car) exitYardCar(true);
    if (state.swing) stopSwing();
    Sfx.stopEngine();
    clearTimeout(state.achTimer);
    $("achievement-toast").classList.add("hidden");
    for (const key of [STORAGE_STORY, STORAGE_TRAIL, STORAGE_ACH, STORAGE_VIEWED, STORAGE_MONTH]) {
      writeProgress(key, null);
    }
    state.currentMonthIdx = 0;
    state.cursorDay = 1;
    state.schoolQuestPlayed = false;
    emoteCycle = 0;
    updateEmoteLabel();
    state.footprints = [];
    state.idleTime = state.camShake = state.damageVignette = state.hitstop = 0;
    state.actionCutscene = state.storyCutscene = state.porchScene = null;
    state.nearSpot = state.emote = null;
    window.__podiezdKissActive = false;
    window.__schoolPoopTrophy = null;
    Object.assign(state.player, { dir: "down", frame: 0, walkTimer: 0, vx: 0, vy: 0, facingLeft: false });
    state.story = defaultStory();
    if (window.TrailWorld && typeof window.TrailWorld.resetSideQuestItems === "function") {
      try { window.TrailWorld.resetSideQuestItems(); } catch {}
    }
    state.trail.opened = new Set();
    deliveryPins.clear();
    npcQuoteIdx.clear();
    state.trail.beforeDelivery = null;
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
    trailRain.clockStarted = false;
    trailRain.cutsceneDone = false;
    trailRain.cutsceneShowerId = 0;
    trailRain.cutsceneDrivingOpen = false;
    trailRain.open = 0;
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
    Object.assign(state.trailCar, { angle: 0, dir8: 0, facingLeft: false, driftHold: 0,
      slipAngle: 0, lastRearL: null, lastRearR: null, brake: false });
    state.tireTracks = [];
    state.trailPrints = [];
    state.mapSparks = [];
    $("app").classList.remove("is-driving");
    $("minimap-wrap").classList.remove("hidden");
    if ($("btn-car-drift")) $("btn-car-drift").classList.add("hidden");
    saveStory();
    syncPlayerToTrail();
    updateLawnButtonLabel();
    saveTrailState();
    setDiaryTab("quests");
    updateQuestPill();
    if (state.screen === "map") showScreen("title");
    else applyMetaUI();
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
    const editorEnabled = !!(DATA.meta.showEditorButton || forceEdit);
    $("btn-open-editor").classList.toggle("hidden", !editorEnabled);
    $("settings-editor-link")?.classList.toggle("hidden", !editorEnabled);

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
    if (studioStage) { cb?.(); return; } // The editor owns its scene; no delayed game callbacks.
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
      wakeBench();
      if (state.actionCutscene?.kind === "door_enter" || state.actionCutscene?.kind === "umbrella_open") {
        state.actionCutscene = null;
        trailRain.cutsceneDrivingOpen = false;
      }
      state.cinematic = null;
      state.storyCutscene = null;
      document.body.classList.remove("cinematic-open");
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
    if (state.screen === "finale" && name !== "finale") { stopFinaleCanvas(); finalePaused = false; }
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
      if (!studioStage && !state.interior && !state.story.prologue && !state.dialogueSeq) {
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

  const releaseHeldMapInputs = new Set();
  const narrowPortrait = window.matchMedia("(orientation: portrait) and (max-width: 900px)");
  let rotationPaused = false;
  let portraitFocusReturn = null;

  function isPortraitGameViewport() {
    return window.innerWidth <= 900 && window.innerHeight > window.innerWidth;
  }

  function syncRotationPause() {
    // WebKit can dispatch resize before updating matchMedia's orientation value.
    const next = isPortraitGameViewport() && !isIosInstallRequired();
    // Keep the visual prompt in lockstep with the input pause even when WebKit
    // has not yet updated the orientation media query.
    $("rotate-overlay").style.display = next ? "flex" : "none";
    if (next === rotationPaused) return;
    rotationPaused = next;
    clearInputs();
    const app = $("app");
    if (next) {
      // The rotate card covers the game; don't let held directions or momentum keep driving it.
      portraitFocusReturn = document.activeElement;
      for (const mover of [state.player, state.trailCar, state.car]) {
        if (!mover) continue;
        mover.vx = 0;
        mover.vy = 0;
      }
      app.inert = true;
      Sfx.stopEngine();
      Sfx.silenceSpeech();
      pauseDialogueReveal();
    } else {
      app.inert = false;
      resumeDialogueReveal();
      if (portraitFocusReturn?.getClientRects().length) portraitFocusReturn.focus({ preventScroll: true });
      portraitFocusReturn = null;
    }
  }

  window.addEventListener("resize", syncRotationPause);
  window.visualViewport?.addEventListener("resize", syncRotationPause);
  window.addEventListener("orientationchange", () => requestAnimationFrame(syncRotationPause));
  if (narrowPortrait.addEventListener) narrowPortrait.addEventListener("change", syncRotationPause);
  else if (narrowPortrait.addListener) narrowPortrait.addListener(syncRotationPause);

  const heldActionKeys = new Set(), heldShiftKeys = new Set(), heldMoveKeys = new Set(), movementNeedsUp = new Set();
  const calHeldDirs = [];
  function actionCode(e) {
    if (["KeyE", "Space", "Enter", "NumpadEnter"].includes(e.code)) return e.code;
    return ({e:"KeyE", "у":"KeyE", " ":"Space", enter:"Enter"})[e.key?.toLowerCase()] || "";
  }
  function movementCode(e) {
    return /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(e.code) ? e.code :
      ({w:"KeyW",a:"KeyA",s:"KeyS",d:"KeyD","ц":"KeyW","ф":"KeyA","ы":"KeyS","в":"KeyD"})[e.key?.toLowerCase()];
  }
  function resetPhysicalKeys() {
    heldShiftKeys.clear(); heldMoveKeys.clear(); movementNeedsUp.clear();
    calHeldDirs.length = 0;
    if (typeof calWalker !== "undefined") calWalker.queuedDir = null;
    // Keyup may be delivered to another tab. Ignore repeats until a fresh press.
    heldActionKeys.clear();
    needsActionRelease = false;
    clearInputs();
  }
  window.addEventListener("blur", resetPhysicalKeys);
  function clearInputs() {
    for (const release of releaseHeldMapInputs) release();
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
    state.input.drift = false;
    state.input.sprint = false;
    for (const code of heldMoveKeys) movementNeedsUp.add(code);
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

  window.addEventListener("pagehide", () => { if (state.screen === "finale") stopFinaleCanvas(); });
  window.addEventListener("pageshow", () => {
    resumeActiveScreenLoop();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { resetPhysicalKeys(); if (state.screen === "finale") stopFinaleCanvas(); }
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
        // A locked portrait camera keeps trunks and ground on the same raster;
        // the crown, wind and characters supply the motion, not a stepped pan.
        const baseCamX = 2*Math.round(Math.max(0,Math.min(TW.W-vw,heroX-vw*.25))/2);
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
        ctx.fillStyle = "rgba(43, 26, 51, 0.29)";
        ctx.fillRect(0, 0, vw + 4, vh + 4);
        const dusk = ctx.createLinearGradient(0, 0, 0, vh);
        dusk.addColorStop(0, "rgba(255,174,90,0.22)");
        dusk.addColorStop(0.58, "rgba(252,149,106,0.03)");
        dusk.addColorStop(1, "rgba(41,24,64,0.24)");
        ctx.fillStyle = dusk;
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

  // Keep the view in world units, but quantize translations on the visible
  // backing pixel, not a 2-world-unit sprite texel. For a moving subject,
  // subtract the unsnapped camera before rounding: rounding the two motions
  // separately produces a sawtooth even at identical velocities.
  function mapFrame(canvas,cx,cy,w,h) {
    const sx=canvas.width/w, sy=canvas.height/h;
    const x=Math.round(cx*sx)/sx, y=Math.round(cy*sy)/sy;
    return {x,y,sx,sy,point(wx,wy) {
      return {x:x+Math.round((wx-cx)*sx)/sx, y:y+Math.round((wy-cy)*sy)/sy};
    }};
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
    let rasterX=1, rasterY=1;
    // Snap on the world canvas first; only then upscale the anchor to the
    // text canvas. Glyphs themselves still use its native device resolution.
    const screenX=wx=>Math.round(Math.round((wx-camX)*rasterX)*(kx/rasterX));
    const screenY=wy=>Math.round(Math.round((wy-camY)*rasterY)*(ky/rasterY));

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

    function begin(frame, vw, vh) {
      if (!ensure()) return;
      camX = frame.x;
      camY = frame.y;
      rasterX=frame.sx; rasterY=frame.sy;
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
      const sx = screenX(wx);
      const sy = screenY(wy);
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
      const sx = screenX(wx);
      const sy = screenY(wy);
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

    function focus(wx, wy, text) {
      if (!ensure() || !text) return;
      const dpr=Math.min(window.devicePixelRatio || 1,3), small=(canvas.clientHeight||390)<=500;
      const u=Math.max(1,Math.round(dpr*(small?1:1.55)));
      const font=Math.max(8,8*Math.round((small?12:16)*dpr/8));
      const ax=screenX(wx), ay=screenY(wy);
      if (ax<0 || ax>canvas.width || ay>canvas.height+6*u) return;
      tctx.save(); tctx.font=font+'px "MinecraftPixel", monospace';
      const maxW=Math.max(40,canvas.width-12*u), pad=4*u, lines=[];
      for (const word of text.split(/\s+/)) {
        const last=lines.length-1, joined=last<0?word:lines[last]+" "+word;
        if(last<0 || tctx.measureText(joined).width>maxW-2*pad) lines.push(word); else lines[last]=joined;
      }
      const w=Math.min(maxW,Math.ceil(Math.max(...lines.map(s=>tctx.measureText(s).width)))+2*pad);
      const h=lines.length*font+4*u, arrowH=8*u;
      const tip=Math.max(h+arrowH+5*u,ay-2*u), top=tip-h-arrowH-u;
      const left=Math.round(Math.max(2*u,Math.min(canvas.width-w-2*u,ax-w/2)));
      tctx.fillStyle="#302018"; tctx.fillRect(left,top,w,h);
      drawPixelBorder(left,top,w,h,u,"#ffd36b");
      tctx.fillStyle="#fff6d3"; tctx.textAlign="center";tctx.textBaseline="middle";
      lines.forEach((s,i)=>tctx.fillText(s,Math.round(left+w/2),top+2*u+(i+.5)*font,maxW-2*pad));
      // Integer pixels, dark silhouette and a pale highlight remain legible on snow and grass.
      const rows=["...###...","...#+#...","...#+#...","#########",".#+++++#.","..#+++#..","...#+#...","....#...."];
      rows.forEach((r,j)=>{for(let i=0;i<r.length;i++) if(r[i]!=="."){
        tctx.fillStyle=r[i]==="#"?"#3a271b":(i===3?"#fff0b0":"#ffc347");
        tctx.fillRect(ax+(i-4)*u,tip-arrowH+j*u,u,u);
      }});
      tctx.restore();
      return {left:left/canvas.width, top:top/canvas.height, width:w/canvas.width, height:(h+arrowH+u)/canvas.height};
    }

    function box(wx, topWy, line1, line2, isNear) {
      if (!ensure()) return;
      const fontPx = snapFontPx(12);
      const op = Math.max(1, Math.round(fontPx / 8));
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const padK = ch <= 500 ? Math.min(k, op * 0.72) : k;
      const bdr = op * 2;
      const sx = screenX(wx);
      const topSy = screenY(topWy);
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

    return { resizeText, clear, begin, label, tag, box, focus };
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
    steps: 0.80,
    trees: 0.22,
    nature: 0.50,
    typingOn: true,
    typing: 0.93,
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
    if (studio && window.parent !== window) {
      return {
        enabled: false,
        steps: DEFAULT_AUDIO_SETTINGS.steps,
        trees: DEFAULT_AUDIO_SETTINGS.trees,
        nature: DEFAULT_AUDIO_SETTINGS.nature,
        typingOn: DEFAULT_AUDIO_SETTINGS.typingOn,
        typing: DEFAULT_AUDIO_SETTINGS.typing,
      };
    }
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
        steps: Math.round(clamp01(audioSettings.steps, DEFAULT_AUDIO_SETTINGS.steps) * 1000) / 1000,
        trees: Math.round(clamp01(audioSettings.trees, DEFAULT_AUDIO_SETTINGS.trees) * 1000) / 1000,
        nature: Math.round(clamp01(audioSettings.nature, DEFAULT_AUDIO_SETTINGS.nature) * 1000) / 1000,
        typingOn: Boolean(audioSettings.typingOn),
        typing: Math.round(clamp01(audioSettings.typing, DEFAULT_AUDIO_SETTINGS.typing) * 1000) / 1000,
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

  // The nature mixer looks up five layers per frame. Merge only when a source changes.
  let catalogCache;
  function getSfxCatalog() {
    const base = window.SFX_CATALOG;
    const cozy = window.SFX_COZY_CATALOG;
    const local = localOverrideActive && isLocalhostHost() ? localSfxCatalog : null;
    if (!catalogCache || catalogCache.base !== base || catalogCache.cozy !== cozy || catalogCache.local !== local) {
      catalogCache = { base, cozy, local, files: Object.assign({}, DEFAULT_SFX_FILES, base, cozy, local) };
    }
    return catalogCache.files;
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

  const FINALE_CUE_GAP_MS = 240;
  // These are the approved live-panel trims, before cue headroom, ducking and player volume.
  const PRODUCTION_AUDIO_MIX = Object.freeze({
    fireworks: 0.38,
    finaleCards: 0.57,
    footsteps: 1.00,
    uiClicks: 0.52,
    finaleLowpassHz: 1200,
  });
  const audioMix = window.AudioTuning?.createMix?.(PRODUCTION_AUDIO_MIX) ?? PRODUCTION_AUDIO_MIX;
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
    let uiBus = null;
    let transportBus = null;
    let storyBus = null, finaleFilter = null;
    const finaleBuses = {};
    let engineNode = null;
    let engineGain = null;
    let typeTickCount = 0;
    let uiCueCount = 0;
    let lastUiCue = "";
    let lastUiCueFile = "";
    let lastUiCueAt = -Infinity;
    let inputSequence = 0;
    let activeInput = 0;
    let lastUiInput = 0;
    let cueGeneration = 0;
    let catalogSignature = "";
    const transportAttempts = new Map();
    const storyAttempts = new Map();
    const recentCueEvents = [];
    let mediaFallbackArmed = false;
    const mediaShots = new Set();
    const uiSounds = {
      click: ["ui_browse", 0.16], browse: ["ui_browse", 0.16],
      back: ["ui_back", 0.17], confirm: ["ui_confirm", 0.19],
      dialogue: ["ui_dialogue", 0.13], page: ["ui_page", 0.14],
      pickup: ["ui_pickup", 0.26], achievement: ["ui_achievement", 0.23],
    };
    const transportSounds = {
      car_door_open: [0.15, "clink"],
      car_door_close: [0.10, "punch"],
      room_door_open: [0.14, "clink"],
    };
    let lastFinaleStart = -Infinity;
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
      uiBus: 1.0,
      transportBus: 1.0,
    };

    function ac() { return ambientMusic.ctx; }
    function enabled() { return Boolean(ambientMusic.on && audioSettings.enabled && (ac() || mediaFallbackArmed) && !document.hidden); }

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
      busGainTargets.footstepBus = sliderToGain(audioSettings.steps) * audioMix.footsteps;
      busGainTargets.ambienceDuckBus = currentDuck;
      busGainTargets.treesBus = sliderToGain(audioSettings.trees);
      busGainTargets.natureBus = sliderToGain(audioSettings.nature);
      busGainTargets.dialogueBus = audioSettings.typingOn ? sliderToGain(audioSettings.typing) : 0.0;
      busGainTargets.sfxBus = 1.0;
      const underVoice = currentDuck < 0.99;
      busGainTargets.storyBus = underVoice ? 0.66 : 1.0;
      busGainTargets.uiBus = busGainTargets.storyBus * audioMix.uiClicks;
      // Even at maximum tuning, two full-scale bursts sum to less than 0.22.
      busGainTargets.finaleFireworks = 0.36 * audioMix.fireworks;
      busGainTargets.finaleCards = 0.48 * audioMix.finaleCards;
      busGainTargets.finaleUi = 0.42 * busGainTargets.uiBus;
      busGainTargets.finaleStory = 0.42 * busGainTargets.storyBus;
      busGainTargets.transportBus = underVoice ? 0.53 : 1.0;
      for (const entry of mediaShots) applyMediaVolume(entry);

      if (!masterBus) return;
      applyParamSmooth(masterBus.gain, busGainTargets.masterBus, immediate);
      applyParamSmooth(footstepBus.gain, busGainTargets.footstepBus, immediate);
      applyParamSmooth(ambienceDuckBus.gain, busGainTargets.ambienceDuckBus, immediate);
      applyParamSmooth(treesBus.gain, busGainTargets.treesBus, immediate);
      applyParamSmooth(natureBus.gain, busGainTargets.natureBus, immediate);
      applyParamSmooth(dialogueBus.gain, busGainTargets.dialogueBus, immediate);
      applyParamSmooth(sfxBus.gain, busGainTargets.sfxBus, immediate);
      applyParamSmooth(uiBus.gain, busGainTargets.uiBus, immediate);
      applyParamSmooth(storyBus.gain, busGainTargets.storyBus, immediate);
      applyParamSmooth(finaleFilter.frequency, audioMix.finaleLowpassHz, immediate);
      for (const [mix, bus] of Object.entries(finaleBuses)) applyParamSmooth(bus.gain, busGainTargets[mix], immediate);
      applyParamSmooth(transportBus.gain, busGainTargets.transportBus, immediate);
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
        uiBus = c.createGain();
        uiBus.connect(sfxBus);
        storyBus = c.createGain();
        storyBus.connect(sfxBus);
        finaleFilter = c.createBiquadFilter();
        finaleFilter.type = "lowpass";
        finaleFilter.Q.value = 0.65;
        const softKnee = c.createDynamicsCompressor();
        softKnee.threshold.value = -18; softKnee.knee.value = 12; softKnee.ratio.value = 3;
        softKnee.attack.value = 0.008; softKnee.release.value = 0.16;
        finaleFilter.connect(softKnee);
        softKnee.connect(sfxBus);
        for (const mix of ["finaleFireworks", "finaleCards", "finaleUi", "finaleStory"]) {
          finaleBuses[mix] = c.createGain();
          finaleBuses[mix].connect(finaleFilter);
        }
        transportBus = c.createGain();
        transportBus.connect(sfxBus);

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
      const embedded = !isLocalOverrideUrl && (window.SFX_COZY_PRIME?.[url] || window.SFX_OFFLINE?.[url] || window.SFX_DATA?.[url]);
      if (embedded) {
        try {
          abPromise = Promise.resolve(dataUriToArrayBuffer(embedded));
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

    let primed = false;
    function preloadAll() {
      if (!ac() || !audioSettings.enabled) return;
      const cat = getSfxCatalog();
      const signature = JSON.stringify(cat);
      if (signature === catalogSignature) return;
      catalogSignature = signature;
      primed = true;
      // Prime the first touch, the prologue ticks, and frequent UI before longer ambience.
      const priority = ["ui_confirm", "ui_browse", "ui_back", "ui_dialogue", "ui_page", "ui_pickup", "type_click", "step_snow", "step_wood", "step_stone", "step_carpet", "trees_wind"];
      // Leave network and decoder capacity for the player's actual first action.
      // dispatchCue can request any unprimed clip immediately, sharing load's promise.
      const first = state.screen === "calendar" ? "ui_page" :
        state.screen === "map" ? "bus_door_open" : "ui_confirm";
      const queue = [...new Set([first, "ui_page", "car_door_open", ...priority, ...Object.keys(cat)]
        .filter(k => k !== "nature_pond").flatMap(k => cat[k] || []))];
      async function primeNext() {
        while (queue.length && catalogSignature === signature) await load(queue.shift());
      }
      for (let i = 0; i < 4; i++) primeNext();
    }

    const remainingVariants = new Map();
    function pickNoRepeat(name) {
      const l = list(name);
      if (!l.length) return null;
      if (l.length === 1) return l[0];
      const prev = lastPickIdx.get(name);
      if (name === "type_click" || name === "shake" || name.startsWith("step_")) {
        let bag = remainingVariants.get(name);
        if (!bag?.length || bag.source !== l) {
          bag = l.map((_,i)=>i);
          bag.source = l;
          if (prev != null && prev < l.length) [bag[prev],bag[l.length-1]] = [bag[l.length-1],prev];
          remainingVariants.set(name,bag);
        }
        // Exclude the previous cycle's last sound only on the first draw.
        const count = bag.length === l.length && bag[bag.length-1] === prev ? bag.length-1 : bag.length;
        const [index] = bag.splice(Math.floor(Math.random()*count),1);
        lastPickIdx.set(name,index);
        return l[index];
      }
      let idx = Math.floor(Math.random() * (l.length - (prev == null ? 0 : 1)));
      if (prev != null && idx >= prev) idx++;
      lastPickIdx.set(name, idx);
      return l[idx];
    }

    // Two fixed timbres from the isolated recording, always at their native
    // pitch. Line text, punctuation and repeated taps never switch the tone.
    function planDialogue(who) {
      const family = ["dasha","koroleva","cashier"].includes(who) ? "dasha" : "misha";
      const file = list("type_click").find(src => src.endsWith("/dialog-iso-"+family+"-1.wav"));
      const beat = window.SFX_DIALOG_SECONDS?.[file];
      return beat > 0 ? {file, rate:1, beat, cps:46} : null;
    }

    let speechVersion = 0, speechGain, speechSource;
    function silenceSpeech() {
      speechVersion++;
      if (speechGain) {
        const source = speechSource;
        const now = speechGain.context.currentTime;
        speechGain.gain.setTargetAtTime(0, now, .009);
        if (source) try { source.stop(now + .045); } catch {}
        speechGain = null;
        speechSource = null;
      }
      for (const entry of mediaShots) if (entry.group === "typing") {
        entry.cancelled = true;
        entry.audio.pause();
        mediaShots.delete(entry);
      }
    }

    function playUrl(url, vol, rate, bus, offset = 0, loop = false) {
      const c = ac();
      if (!enabled() || !c || c.state !== "running" || !ensureBuses()) return null;
      const b = buffers.get(url);
      if (!b) { load(url); return null; }
      const src = c.createBufferSource();
      src.buffer = b;
      src.loop = loop;
      src.playbackRate.value = rate || 1;
      const g = c.createGain();
      g.gain.value = vol;
      if (bus === dialogueBus) { speechGain = g; speechSource = src; }
      src.connect(g);
      g.connect(bus || sfxBus);
      src.onended = () => {
        if (speechSource === src) { speechSource = null; speechGain = null; }
        src.disconnect();
        g.disconnect();
      };
      src.start(0, Math.min(Math.max(0, offset), Math.max(0, b.duration - 0.03)));
      return src;
    }

    function recordCue(kind, group, file, backend) {
      if (group === "ui") {
        lastUiCue = kind;
        lastUiCueFile = file;
        uiCueCount += 1;
      }
      recentCueEvents.push({ kind, group, file, backend, ms: Math.round(performance.now()) });
      if (recentCueEvents.length > 48) recentCueEvents.shift();
    }

    function applyMediaVolume(entry) {
      const gainByGroup = {
        transport: busGainTargets.transportBus, ui: busGainTargets.uiBus, story: busGainTargets.storyBus,
        steps: busGainTargets.footstepBus, typing: busGainTargets.dialogueBus, effects: busGainTargets.sfxBus,
      };
      // HTMLAudio-only engines cannot filter; give the same mix extra headroom.
      const gain = entry.mix ? busGainTargets[entry.mix] * 0.75 : (gainByGroup[entry.group] ?? 1);
      entry.audio.volume = Math.min(1, Math.max(0, entry.volume * gain));
    }

    function cancelMediaShots() {
      for (const entry of mediaShots) {
        entry.cancelled = true;
        try { if (entry.cancel) entry.cancel(); else entry.audio.pause(); } catch {}
      }
      mediaShots.clear();
    }

    function mayStartFinaleShot(run, reserved = false) {
      return finaleOwns(run) && !finaleCalm() && !finaleCovered() &&
        run.shots.size - (reserved ? 1 : 0) < 2 && performance.now() - lastFinaleStart >= FINALE_CUE_GAP_MS;
    }

    function playMediaCue(kind, group, file, vol, rate, offset, voiceSync, owner, mix) {
      if (!mediaFallbackArmed || !enabled() || !file || mediaShots.size >= 12) return false;
      // Linux/Windows WebKit builds may have HTMLAudio but omit Web Audio entirely.
      // This remains a real sample, is armed only by a trusted gesture, and does not touch the voice/video elements.
      if (group === "ui") {
        for (const entry of mediaShots) {
          if (entry.group === "ui" && !entry.started) {
            entry.cancelled = true;
            entry.audio.pause();
            mediaShots.delete(entry);
          }
        }
      }
      const audio = new Audio();
      const entry = { audio, group, mix, volume: vol, started: false, cancelled: false };
      if (owner) audio.muted = true; // Buffer silently until its actual onset can claim the shared cooldown.
      const generation = cueGeneration;
      const deadline = performance.now() + (group === "ui" ? 500 : 545);
      const release = () => { mediaShots.delete(entry); owner?.shots.delete(cancel); };
      const cancel = () => { entry.cancelled = true; audio.pause(); release(); };
      entry.cancel = cancel;
      owner?.shots.add(cancel);
      audio.preload = "auto";
      audio.playbackRate = rate;
      // Reusing the same HTMLAudio element avoids the native-loop pause bug
      // observed in Windows WebKit. A Web Audio source uses its native loop.
      audio.loop = false;
      if ("preservesPitch" in audio) audio.preservesPitch = false;
      else if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = false;
      applyMediaVolume(entry);
      if (offset > 0) audio.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(offset, Math.max(0, audio.duration - 0.03));
      }, { once: true });
      audio.addEventListener("error", release, { once: true });
      if (voiceSync?.loop) {
        let restarting = false;
        const restart = () => {
          if (restarting || entry.cancelled || !entry.started || !mediaShots.has(entry) ||
              !enabled() || generation !== cueGeneration || rotationPaused || document.hidden) return;
          restarting = true;
          // Some WebKit implementations fire both pause and ended at the seam.
          // Let only one callback rewind the already-authorized element.
          setTimeout(() => {
            restarting = false;
            if (entry.cancelled || !mediaShots.has(entry) || !enabled() ||
                generation !== cueGeneration || rotationPaused || document.hidden) return;
            try {
              audio.currentTime = 0;
              const promise = audio.play();
              if (promise) promise.catch(release);
            } catch { release(); }
          }, 0);
        };
        audio.addEventListener("ended", restart);
        audio.addEventListener("pause", () => {
          if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - .035)) restart();
        });
      } else {
        audio.addEventListener("ended", release, { once: true });
      }
      // In some WebKit media backends the clock advances without dispatching
      // "playing". Only a real playing event or a moving, non-paused timeline
      // may release subtitles; a resolved play() alone does not prove playback.
      const markStarted = () => {
        if (entry.cancelled || (owner && !finaleOwns(owner))) { audio.pause(); release(); return; }
        if (entry.started || !mediaShots.has(entry)) return;
        if (!enabled() || generation !== cueGeneration || performance.now() > deadline) {
          audio.pause(); release(); return;
        }
        if (owner) {
          if (!mayStartFinaleShot(owner, true)) { cancel(); return; }
          lastFinaleStart = performance.now();
          audio.muted = false;
        }
        entry.started = true;
        audio.removeEventListener("timeupdate", observeProgress);
        recordCue(kind, group, file, "html-audio");
        voiceSync?.onStart?.();
      };
      const observeProgress = () => {
        if (!audio.paused && !audio.ended && audio.currentTime > 0) markStarted();
      };
      audio.addEventListener("playing", markStarted, { once: true });
      // Tiny recorded opening/closing cues can also finish without a "playing"
      // notification in WebKit. Confirm their clock just like a looped voice.
      // The same missing-playing event also affects short archived WAV effects on WebKit.
      audio.addEventListener("timeupdate", observeProgress);
      // Some media engines accept MP3 files but reject data: MP3 URIs. Use the actual source here.
      audio.src = file;
      if (kind === "dialogue_voice") {
        // Setting src resets playbackRate to defaultPlaybackRate in WebKit. Set
        // both after selecting the source and restore it when metadata arrives.
        audio.defaultPlaybackRate = rate;
        audio.playbackRate = rate;
        audio.addEventListener("loadedmetadata", () => { audio.playbackRate = rate; }, {once:true});
      }
      mediaShots.add(entry);
      try {
        const promise = audio.play();
        if (promise) promise.then(observeProgress, release);
        const later = fn => owner ? finaleLater(owner,fn,20) : setTimeout(fn,20);
        const probeStart = () => {
          if (entry.started || entry.cancelled || !mediaShots.has(entry)) return;
          if (performance.now() > deadline) { if (owner) cancel(); return; }
          observeProgress();
          if (!entry.started) later(probeStart);
        };
        later(probeStart);
      } catch {
        release();
        return false;
      }
      return true;
    }

    function dispatchCue(kind, group, url, vol, rate, fallback, offset = 0, voiceSync = null, owner = null) {
      // Enforce ownership at the engine boundary too, including legacy foley callers.
      const burst = kind === "card_spread" ? "finaleCards" : /^(firework|firework_launch)$/.test(kind) ? "finaleFireworks" : null;
      if ((owner || burst) && !mayStartFinaleShot(owner)) return false;
      const onHeart = state.screen === "finale" && !window.__mdEpilogueOpen && !window.__mdDachaOpen;
      const mix = burst || (onHeart && group === "ui" ? "finaleUi" :
        onHeart && (group === "story" || group === "effects") ? "finaleStory" : null);
      if (mix) vol = Math.min(vol, mix === "finaleCards" ? 0.16 : 0.30);
      const c = ac();
      if (!enabled()) return false;
      if (!c) {
        const mediaFile = url || (fallback ? pickNoRepeat(fallback) : null);
        return playMediaCue(kind, group, mediaFile, vol, rate, url ? offset : 0, voiceSync, owner, mix);
      }
      if (c.state === "closed" || !ensureBuses()) return false;
      const alternate = fallback ? pickNoRepeat(fallback) : null;
      const generation = cueGeneration;
      const deadline = performance.now() + (group === "transport" ? 260 : 205);
      const busByGroup = { transport: transportBus, ui: uiBus, story: storyBus, steps: footstepBus, typing: dialogueBus, effects: sfxBus };
      const bus = finaleBuses[mix] || busByGroup[group] || sfxBus;
      const soundUrl = url || alternate;
      if (!soundUrl) return false;

      const speechId = speechVersion;
      const submit = (target) => {
        if ((owner && !finaleOwns(owner)) || (group === "typing" && speechId !== speechVersion)) return;
        if (!enabled() || ac() !== c || generation !== cueGeneration || performance.now() > deadline) return;
        // A genuine touch already requested resume. Wait briefly for its promise, never for a later gesture.
        if (c.state === "suspended" || c.state === "interrupted") {
          if (owner) finaleLater(owner, () => submit(target), 18);
          else setTimeout(() => submit(target), 18);
          return;
        }
        // Multiple asynchronous decodes may finish in one tick. Gate the actual start, too.
        if (owner && !mayStartFinaleShot(owner)) return;
        const source = playUrl(target, vol, rate, bus, target === url ? offset : 0, Boolean(voiceSync?.loop));
        if (!source) return;
        if (owner) {
          lastFinaleStart = performance.now();
          const cancel = () => { try { source.disconnect(); source.stop(); } catch {} };
          owner.shots.add(cancel);
          source.addEventListener("ended", () => owner.shots.delete(cancel), {once:true});
        }
        recordCue(kind, group, target, "webaudio");
        voiceSync?.onStart?.();
      };
      if (buffers.has(soundUrl)) submit(soundUrl);
      else load(soundUrl).then((decoded) => {
        if (decoded) submit(soundUrl);
        else if (alternate && alternate !== soundUrl) {
          if (buffers.has(alternate)) submit(alternate);
          else load(alternate).then((ok) => { if (ok) submit(alternate); });
        }
      });
      return true;
    }

    function syncMediaDucking() {
      const want = (state.voicePlaying || (memVideo && !memVideo.paused && !memVideo.muted)) ? 0.22 : 1;
      if (Math.abs(want - currentDuck) > 0.001) {
        currentDuck = want;
        syncBuses(false);
      }
    }

    function makeLoop(url, bus) {
      const c = ac();
      if (!enabled() || !c || c.state !== "running" || !ensureBuses()) return null;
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
      cueGeneration++;
      if (muted) cancelMediaShots();
      lastUiCueAt = -Infinity;
      transportAttempts.clear();
      storyAttempts.clear();
      audioSettings.enabled = !muted;
      ambientMusic.on = !muted;
      syncBuses(false);
    }

    return {
      preloadAll,
      primeGesture() { if (!primed) preloadAll(); },
      chip(freq, dur, type, vol, end = freq, delay = 0) {
        const c = ac();
        if (!enabled() || !c || c.state !== "running" || !ensureBuses()) return false;
        const start = c.currentTime + delay;
        const osc = c.createOscillator(), env = c.createGain();
        osc.type = type === "triangle" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(end || freq, start + dur * 0.8);
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(vol * 0.45, start + 0.009);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(env);
        env.connect(sfxBus);
        osc.start(start);
        osc.stop(start + dur);
        return true;
      },
      setMasterMute,
      syncBuses,
      has(name) { return list(name).some((u) => buffers.has(u)); },
      syncMediaDucking,
      noteTrustedInput() {
        const input = ++inputSequence;
        activeInput = input;
        setTimeout(() => { if (activeInput === input) activeInput = 0; }, 0);
      },
      armMediaFallback() { mediaFallbackArmed = true; },
      cancelPending() { cueGeneration++; cancelMediaShots(); },
      ui(kind = "click") {
        if (!enabled()) return false;
        const now = performance.now();
        // Separate quick taps remain separate. Only layers sharing the same native event,
        // or duplicate programmatic calls in its absence, are coalesced.
        if (activeInput ? activeInput === lastUiInput : now - lastUiCueAt < 55) return false;
        const [key, level] = uiSounds[kind] || uiSounds.click;
        lastUiInput = activeInput;
        lastUiCueAt = now;
        return dispatchCue(kind, "ui", pickNoRepeat(key), level * (0.95 + Math.random() * 0.10),
          0.98 + Math.random() * 0.04, kind === "page" ? "paper" : "step_wood");
      },
      story(kind) {
        if (!enabled() || !uiSounds[kind]) return false;
        const now = performance.now();
        const previous = storyAttempts.get(kind) ?? -Infinity;
        if (now - previous < 100) return false;
        storyAttempts.set(kind, now);
        const [key, level] = uiSounds[kind];
        return dispatchCue(kind, "story", pickNoRepeat(key), level, 0.985 + Math.random() * 0.03, "clink");
      },
      transport(kind, volume, fallback) {
        if (!enabled()) return false;
        const now = performance.now();
        const previous = transportAttempts.get(kind) ?? -Infinity;
        if (now - previous < 70) return false;
        transportAttempts.set(kind, now);
        const [level, defaultFallback, offset] = transportSounds[kind] || [0.18, null, 0];
        return dispatchCue(kind, "transport", pickNoRepeat(kind), volume == null ? level : volume,
          0.985 + Math.random() * 0.03, fallback ?? defaultFallback, offset || 0);
      },
      step(surface) {
        const resolved = list(`step_${surface}`).length ? String(surface) : "grass";
        lastStepSurface = resolved;
        if (!enabled() || audioSettings.steps <= 0.001) return;
        // Both walking loops and the farm emit actual animation contacts; do not debounce them again.
        const u = pickNoRepeat(`step_${resolved}`);
        // Тактильная 16-bit Stardew вариация высоты (±5.5%) и громкости (±1.5 dB) без эффекта «пулемёта»
        const rate = 0.945 + Math.random() * 0.11;
        const contact = { snow: 0.87, grass: 0.94, dirt: 0.96, stone: 1.0, wood: 0.95, leaves: 0.84, carpet: 0.78 }[resolved] ?? 0.94;
        const vol = 0.16 * contact * (0.85 + Math.random() * 0.31);
        if (u) dispatchCue("step_" + resolved, "steps", u, vol, rate);
      },
      previewStep() {
        if (!enabled() || audioSettings.steps <= 0.001) return;
        const surf = state.interior ? interiorSurface() : (state.screen === "map" ? trailSurfaceAt(state.player.x, state.player.y) : "wood");
        const resolved = list(`step_${surf}`).length ? surf : "wood";
        const u = pickNoRepeat(`step_${resolved}`);
        if (u) dispatchCue("step_" + resolved, "steps", u, 0.16, 1.0);
      },
      silenceSpeech,
      dialogueTurn(final) {
        silenceSpeech();
        if (final || rotationPaused || document.hidden || !enabled() || !audioSettings.typingOn || audioSettings.typing <= 0.001) return;
        const file = pickNoRepeat("ui_dialogue");
        if (file) dispatchCue("dialog_next", "typing", file, 0.08, 0.98 + Math.random() * 0.04);
      },
      planDialogue,
      dialogueVoice(who, text = "", voiceSync = null, plan = planDialogue(who,text)) {
        if (rotationPaused || document.hidden || !enabled() || !audioSettings.typingOn || audioSettings.typing <= 0.001) return false;
        silenceSpeech();
        if (!plan || !dispatchCue("dialogue_voice","typing",plan.file,.11,plan.rate,null,0,voiceSync)) return false;
        typeTickCount++;
        return true;
      },
      previewTypeTick() {
        this.dialogueVoice("dasha");
      },
      gymNote(index, perfect) {
        if (!enabled()) return;
        const bank = index === 6 ? "gym_note" : perfect ? "gym_star" : index % 2 ? "gym_bell" : "gym_note";
        const file = list(bank)[index];
        if (file) dispatchCue("gym_note","effects",file,perfect ? 0.225 : 0.19,1);
      },
      play(name, vol, owner = null) {
        if (!enabled() || (owner && !finaleOwns(owner))) return false;
        const u = pickNoRepeat(name);
        return !!u && dispatchCue(name, "effects", u, vol == null ? 0.16 : vol, 0.95 + Math.random() * 0.1, null, 0, null, owner);
      },
      foley(name, vol) {
        if (!enabled()) return;
        if (name === "page") name = "paper";
        const key = list(name).length ? name : (list(`step_${name}`).length ? `step_${name}` : "step_leaves");
        const u = pickNoRepeat(key);
        if (u) dispatchCue(key, "effects", u, vol == null ? 0.14 : vol, 0.93 + Math.random() * 0.14);
      },
      updateNature(mode, baseLevel, pondWeight, treesFactor) {
        syncMediaDucking();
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
        const lp = makeLoop(url, transportBus);
        if (!lp) return;
        engineNode = lp.node;
        engineGain = lp.gain;
        engineGain.gain.setTargetAtTime(0.09, c.currentTime, 0.25);
      },
      setEngineSpeed(k) {
        const c = ac();
        const target = 0.80 + Math.max(0, Math.min(1, k)) * 0.56;
        if (engineNode && c) {
          try {
            engineNode.playbackRate.setTargetAtTime(target, c.currentTime, 0.08);
          } catch {
            engineNode.playbackRate.value = target;
          }
        } else if (state.trailCar.driving || state.car) this.startEngine();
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
        catalogSignature = "";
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
          mix: { ...audioMix },
          busGains: {
            masterBus: Math.round(busGainTargets.masterBus * 10000) / 10000,
            footstepBus: Math.round(busGainTargets.footstepBus * 10000) / 10000,
            ambienceDuckBus: Math.round(busGainTargets.ambienceDuckBus * 10000) / 10000,
            treesBus: Math.round(busGainTargets.treesBus * 10000) / 10000,
            natureBus: Math.round(busGainTargets.natureBus * 10000) / 10000,
            dialogueBus: Math.round(busGainTargets.dialogueBus * 10000) / 10000,
            sfxBus: Math.round(busGainTargets.sfxBus * 10000) / 10000,
            uiBus: Math.round(busGainTargets.uiBus * 10000) / 10000,
            transportBus: Math.round(busGainTargets.transportBus * 10000) / 10000,
          },
          activeLoops,
          loadedCount: buffers.size,
          typeTickCount,
          uiCueCount,
          lastUiCue,
          lastUiCueFile,
          contextState: ac()?.state || (mediaFallbackArmed ? "html-audio" : "not-created"),
          recentCueEvents: recentCueEvents.slice(),
          lastStepSurface,
          localOverrideActive: Boolean(localOverrideActive && isLocalhostHost()),
          localOverrideKeys: [...localOverrideKeys],
        };
      },
    };
  })();
  Sfx.syncBuses(true);
  window.addEventListener("md-audio-tuning", () => Sfx.syncBuses(false));
  window.__playFoley = (name, vol) => Sfx.foley(name, vol);
  window.__playUiCue = kind => Sfx.ui(kind);
  // Dacha uses the same recorded samples, mixer buses, mute and trusted-gesture unlock as the trail.
  window.__mdPlayStep = surface => Sfx.step(String(surface || "grass").replace(/^step_/, ""));
  window.__mdPlaySfx = (key, volume, who) => {
    if (typeof key !== "string") return false;
    if (key.startsWith("step_")) return window.__mdPlayStep(key);
    if (key === "blip" || key === "type_click") return Sfx.dialogueVoice(who === "dasha" ? "dasha" : "misha");
    if (key === "room_door_open" || key === "room_door_close") return Sfx.transport(key, volume, "clink");
    if (["pickup","ui_pickup","ach","achievement","ui_achievement"].includes(key))
      return Sfx.story(key.includes("pickup") ? "pickup" : "achievement");
    const ui = {click:"click",browse:"browse",ui_browse:"browse",ui_confirm:"confirm",confirm:"confirm",back:"back",ui_back:"back",page:"page"};
    if (Object.hasOwn(ui,key)) return Sfx.ui(ui[key]);
    if (key.startsWith("firework")) return false; // Only the live finale may own these voices.
    return Sfx.play(key,volume);
  };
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
    } else if (kind === "ach" || kind === "pickup") {
      Sfx.story(kind === "ach" ? "achievement" : kind);
    } else Sfx.ui(kind === "blip" ? "dialogue" : kind);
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

  const trailRain={inside:false,clockStarted:false,clock:0,next:0,showers:0,raining:false,level:0,open:0,cutsceneDone:false,cutsceneShowerId:0,cutsceneDrivingOpen:false};
  function advanceTrailRain(dt) {
    const TW = window.TrailWorld;
    const outside=state.screen==="map" && !state.interior && !state.seasonActive;
    const playerAutumnW = outside && TW
      ? (TW.seasonWeightAt ? TW.seasonWeightAt(state.player.x, state.player.y, "autumn", 160) : (TW.seasonAt(state.player.x, state.player.y) === "autumn" ? 1 : 0))
      : 0;
    const autumnNear = outside && TW
      ? (TW.seasonWeightAt ? TW.seasonWeightAt(state.player.x, state.player.y, "autumn", 820) > 0.01 : (TW.seasonAt(state.player.x, state.player.y) === "autumn"))
      : false;
    const umbrellaScene=Boolean(state.actionCutscene && state.actionCutscene.kind==="umbrella_open");
    const onFoot=outside && !state.trailCar.driving && (!state.actionCutscene || umbrellaScene);
    trailRain.cutsceneDrivingOpen=umbrellaScene;
    window.WorldWind?.stepRain(trailRain,autumnNear,onFoot,dt,shotMotion.matches,playerAutumnW);
    if (!trailRain.raining && trailRain.level<0.05) {
      trailRain.cutsceneDone=false;
    }
    // Короткая живая мини-катсцена: когда начинается новый осенний дождь, Миша достаёт сложенный зонт и раскрывает его над Дашей!
    // (При переходе границы лето<->осень в рамках того же дождя зонт плавно раскрывается на ходу без повторной паузы.)
    if (playerAutumnW>0.55 && onFoot && trailRain.raining && trailRain.level>0.14
      && !trailRain.cutsceneDone && trailRain.cutsceneShowerId!==trailRain.showers && trailRain.open<0.15
      && !state.nearSpot && !state.actionCutscene && !state.cinematic && !state.dialogueSeq && !state.storyCutscene
      && !state.worldPose && !state.overlayActive && !state.emote && !state.schoolQuest && !state.yardQuest
      && !shotMotion.matches) {
      trailRain.cutsceneDone=true;
      trailRain.cutsceneShowerId=trailRain.showers;
      trailRain.open=0;
      clearInputs();
      state.player.vx=0;
      state.player.vy=0;
      state.player.frame=0;
      state.actionCutscene={
        kind:"umbrella_open",
        t:0,
        dur:1.95,
        reachSfx:false,
        openSfx:false,
        heartSpawned:false,
        dropTimer:0,
      };
      setSpeech("Ой, осенний дождик пошёл!", 1.4, "dasha", "happy");
    }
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
    const autumnW = TW.seasonWeightAt ? TW.seasonWeightAt(state.player.x, state.player.y, "autumn", 240) : (mode === "autumn" ? 1 : 0);
    if (mode === "autumn") {
      Sfx.updateNature("autumn", 0.34 * trailRain.level * Math.max(0.2, autumnW), 0, 1.0);
    } else if (mode === "summer" && autumnW > 0.08 && trailRain.level > 0.15) {
      // Soft ambient summer attenuation near rainy autumn border so sound crossfades gently
      Sfx.updateNature("summer", 0.34 * (1 - autumnW * 0.45 * trailRain.level), 0, 1.0);
    } else {
      Sfx.updateNature(mode, 0.34, 0, 1.0);
    }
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

  function ensureAudioUnlocked(event) {
    if (!audioSettings.enabled || isIosInstallRequired() || (event && !event.isTrusted)) return;
    if (event) Sfx.noteTrustedInput();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        if (typeof Audio === "function" && (event?.isTrusted || navigator.userActivation?.isActive)) Sfx.armMediaFallback();
        return;
      }
      if (!ambientMusic.ctx) ambientMusic.ctx = new AC();
      const ctx = ambientMusic.ctx;
      if (ctx.state === "suspended" || ctx.state === "interrupted") ctx.resume().catch(() => {});
      Sfx.primeGesture();
      Sfx.syncBuses(false);
    } catch {}
  }

  ["pointerdown", "pointerup", "keydown", "touchstart", "touchend", "click"].forEach((ev) => {
    window.addEventListener(ev, ensureAudioUnlocked, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      Sfx.cancelPending();
      Sfx.silenceSpeech();
      pauseDialogueReveal();
      Sfx.stopEngine();
      Sfx.updateNature("none", 0, 0, 0);
    } else {
      resumeDialogueReveal();
    }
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
      clearPendingDialogueVoice();
      Sfx.silenceSpeech();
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

  let soundSettingsOpener = null;

  function closeSoundSettingsPanel(restoreFocus = true) {
    const panel = $("sound-settings-panel");
    if (!panel || panel.classList.contains("hidden")) return false;
    panel.classList.add("hidden");
    if (restoreFocus && soundSettingsOpener && soundSettingsOpener.getClientRects().length) {
      soundSettingsOpener.focus({ preventScroll: true });
    }
    soundSettingsOpener = null;
    return true;
  }

  function toggleSoundSettingsPanel(triggerEl) {
    const panel = $("sound-settings-panel");
    if (!panel) return;
    if (!panel.classList.contains("hidden")) {
      closeSoundSettingsPanel();
      return;
    }
    soundSettingsOpener = triggerEl || document.activeElement;
    clearInputs();
    ensureAudioUnlocked();
    const fromTitle = Boolean((triggerEl && triggerEl.id === "btn-title-music") || state.screen === "title");
    playSfx("click");
    panel.classList.toggle("is-from-title", fromTitle);
    syncSoundSettingsPanelUI();
    panel.classList.remove("hidden");
    // The Settings dialog releases its inert siblings in a mutation microtask.
    queueMicrotask(() => {
      if (isSoundSettingsPanelOpen()) $("btn-sound-close")?.focus({ preventScroll: true });
    });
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
      playSfx("back");
      closeSoundSettingsPanel();
    });
  }
  if ($("btn-sound-master")) {
    $("btn-sound-master").addEventListener("click", () => {
      setMasterSoundEnabled(!audioSettings.enabled);
      if (audioSettings.enabled) playSfx("confirm");
    });
  }
  if ($("btn-sound-typing")) {
    $("btn-sound-typing").addEventListener("click", () => {
      audioSettings.typingOn = !audioSettings.typingOn;
      if (!audioSettings.typingOn) {
        clearPendingDialogueVoice();
        Sfx.silenceSpeech();
      }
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
    closeSoundSettingsPanel(false);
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
    koroleva: "КОРОЛЁВА",
    gopnik: "ГОПНИК",
    bus: "МАРШРУТКА №30",
    cashier: "КАССИР К&Б",
    barista: "БАРИСТА",
    baker: "ПЕКАРЬ",
    florist: "ФЛОРИСТ",
  };
  let interactCooldownUntil = 0;
  let afterDialogueCooldown = 0, needsActionRelease = false;
  function dialogueReleaseGuard() { return needsActionRelease || performance.now() < afterDialogueCooldown; }
  const npcQuoteIdx = new Map();
  function setInteractCooldown(ms = 360) {
    interactCooldownUntil = Math.max(interactCooldownUntil, performance.now() + ms);
  }
  function isInteractOnCooldown() {
    return dialogueReleaseGuard() || performance.now() < interactCooldownUntil;
  }
  function nextNpcQuote(npc) {
    if (!npc) return "Хорошего вам дня, ребята!";
    const list = Array.isArray(npc.quotes) && npc.quotes.length
      ? npc.quotes
      : (npc.quote ? [npc.quote] : ["Хорошего вам дня, ребята!"]);
    const key = npc.id || npc.name || "npc";
    const idx = npcQuoteIdx.get(key) || 0;
    const line = list[idx % list.length];
    npcQuoteIdx.set(key, (idx + 1) % list.length);
    return line;
  }
  function resolvePortraitSeason() {
    if (state.interior) {
      const lm = state.interior.landmark;
      if (lm === "dasha_house" || lm === "podiezd") return "winter";
      if (lm === "coffee_shop" || lm === "bakery_shop") return "autumn";
      return "summer";
    }
    if (window.TrailWorld && typeof window.TrailWorld.seasonAt === "function") {
      return window.TrailWorld.seasonAt(state.player.x, state.player.y);
    }
    return "winter";
  }
  const portraitAliases = {narrator:"misha", memory:"dasha", house:"dasha", sign:"misha", neighbor:"npc", "миша":"misha", "даша":"dasha"};
  function portraitInfo(key, actor) {
    const raw = String(key || "").toLowerCase();
    const who = portraitAliases[raw] || raw;
    const presets = window.PixelSprites?.NPC_PRESET_KEYS || [];
    if (presets.includes(who)) return {who:"npc", npcPreset:who};
    if (who === "npc" || (!Object.hasOwn(SPEAKER_NAMES, who) && actor)) {
      const preset = actor?.preset || actor?.look || actor?.sprite;
      return {who:"npc", npcPreset:presets.includes(preset) ? preset : "alina"};
    }
    return {who:Object.hasOwn(SPEAKER_NAMES, who) ? who : "misha", npcPreset:null};
  }
  let portraitInk;
  function updateDialoguePortrait(tSec) {
    const cv = $("rpg-portrait"), d = state.dialogue;
    if (!cv || !d.active) return;
    if (cv.width !== 16 || cv.height !== 16) cv.width = cv.height = 16;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    // The source drawer uses a 20px square. Sample the whole face, not a cropped
    // center, onto the actual 16×16 backing store. CSS scales only that pixel grid.
    if (!portraitInk) {
      const source = document.createElement("canvas");
      source.width = source.height = 20;
      portraitInk = source.getContext("2d");
    }
    ctx.imageSmoothingEnabled = false;
    if (portraitInk && window.PixelSprites?.drawPortrait16) {
      try {
        window.PixelSprites.drawPortrait16(portraitInk, {...d.portrait, season:d.season, actor:d.actor}, tSec);
        ctx.drawImage(portraitInk.canvas, 0, 0, 16, 16);
        return;
      } catch { /* An incomplete sheet must not interrupt the dialogue or the map loop. */ }
    }
    // A readable face even if the optional art provider hasn't loaded yet.
    ctx.fillStyle="#2e2839";ctx.fillRect(0,0,16,16);
    ctx.fillStyle="#6a4637";ctx.fillRect(4,2,8,7);
    ctx.fillStyle="#f1c79f";ctx.fillRect(5,5,6,6);
    ctx.fillStyle="#322838";ctx.fillRect(6,7,1,1);ctx.fillRect(9,7,1,1);
    ctx.fillStyle="#bf825f";ctx.fillRect(7,9,2,1);
    ctx.fillStyle="#7597b3";ctx.fillRect(3,12,10,4);
  }

  function inferDialogueMeta(text) {
    const t = String(text || "");
    if (t.includes("ОЙ-ОЙ-ОЙ") || t.includes("5 автоматом") || t.includes("5 АВТОМАТОМ") || /^Королёва\s*:/i.test(t)) {
      return { who: "koroleva", expr: /5\s*автоматом/i.test(t) ? "defeated" : "rage" };
    }
    if (t.includes("30-") || t.includes("30-ке") || t.includes("маршрутке") || t.includes("Приехали")) {
      return { who: "bus", expr: "happy" };
    }
    if (/^Даша\s*:/i.test(t)) {
      return { who: "dasha", expr: "happy" };
    }
    return { who: "misha", expr: "happy" };
  }

  let pendingVoice = null, pendingVoicePlan = null;
  function clearPendingDialogueVoice() {
    clearTimeout(pendingVoice);
    pendingVoice = null;
    pendingVoicePlan = null;
    state.dialogue.waitingVoice = false;
  }
  function openDialogueReveal(d) {
    d.waitingVoice = false;
    d.revealBase = d.typeTimer;
    d.revealClockAt = performance.now();
  }
  function launchDialogueReveal(d) {
    if (!d.active || d.shownLen >= d.fullText.length || rotationPaused || document.hidden) return;
    d.waitingVoice = true;
    d.voiceGateDeadline = performance.now() + 570;
    const token = d.lineToken;
    const onStart = () => {
      if (d.active && d.lineToken === token && d.waitingVoice && d.shownLen < d.fullText.length && !rotationPaused && !document.hidden) {
        openDialogueReveal(d);
      }
    };
    if (!Sfx.dialogueVoice(d.who, d.fullText, {loop:true, onStart}, d.voicePlan)) openDialogueReveal(d);
  }
  function pauseDialogueReveal() {
    const d = state.dialogue;
    if (!d.active || d.shownLen >= d.fullText.length) return;
    pausePendingDialogueVoice();
    d.revealResume = !pendingVoicePlan;
    d.revealClockAt = null;
    d.waitingVoice = false;
  }
  function resumeDialogueReveal() {
    const d = state.dialogue;
    if (rotationPaused || document.hidden || !d.active || d.shownLen >= d.fullText.length || mapMenuOpen()) return;
    if (pendingVoicePlan) {
      resumePendingDialogueVoice();
      return;
    }
    if (d.revealResume) {
      d.revealResume = false;
      launchDialogueReveal(d);
    }
  }
  function completeDialogueReveal(d) {
    clearPendingDialogueVoice();
    Sfx.silenceSpeech();
    d.revealClockAt = null;
    d.revealResume = false;
    d.shownLen = d.fullText.length;
    d.typeTimer = d.shownLen;
    const txt = $("rpg-text");
    if (txt) txt.textContent = d.fullText;
  }
  function pausePendingDialogueVoice() {
    if (!pendingVoicePlan || pendingVoice == null) return;
    clearTimeout(pendingVoice);
    pendingVoice = null;
    pendingVoicePlan.remaining = Math.max(0, pendingVoicePlan.due - performance.now());
  }
  function resumePendingDialogueVoice() {
    if (!pendingVoicePlan || pendingVoice != null || rotationPaused || document.hidden) return;
    const plan = pendingVoicePlan;
    plan.due = performance.now() + plan.remaining;
    pendingVoice = setTimeout(() => {
      pendingVoice = null;
      pendingVoicePlan = null;
      if (state.dialogue.active && state.dialogue.who === plan.speaker && state.dialogue.fullText === plan.utterance) {
        launchDialogueReveal(state.dialogue);
      }
    }, plan.remaining);
  }
  function showDialogue(who, text, opts) {
    clearPendingDialogueVoice();
    const o = opts || {};
    const d = state.dialogue;
    const source = String(text || "");
    const baseWho = who || inferDialogueMeta(source).who;
    const actor = o.actor || null;
    const baseAvatar = o.avatar || o.npcPreset || actor?.preset || actor?.look || actor?.sprite || baseWho;
    const meta = window.MDContent?.dialogueMeta?.(o.sourceId || source, baseWho, baseAvatar);
    const speaker = meta?.speaker || baseWho;
    d.active = true;
    d.actor = meta?.speakerChanged && speaker !== baseWho ? null : actor;
    d.who = portraitInfo(speaker, d.actor).who;
    d.portrait = portraitInfo(meta?.avatar || baseAvatar, d.actor);
    d.npcPreset = d.portrait.npcPreset;
    const fallbackName = (!meta?.speakerChanged && o.speaker) || SPEAKER_NAMES[speaker] || d.actor?.name || SPEAKER_NAMES[d.who] || "Житель города";
    d.displayName = (!meta?.speakerChanged && o.speaker) || window.MDContent?.speakerName?.(speaker, fallbackName) || fallbackName;
    d.season = o.season || resolvePortraitSeason();
    d.expr = o.expr || "happy";
    d.fullText = o.sourceId ? (window.MDContent?.lineFor?.(o.sourceId, source) ?? window.MDContent?.line(source) ?? source)
      : (window.MDContent?.line(source) ?? source);
    d.shownLen = 0;
    d.timer = o.timer || 4.4;
    // Doorway text may have been rewritten in /admin. Count the actual display
    // text, and start this hold only once updateDialogue finishes revealing it.
    if (state.dialogueSeq?.readingHold) d.timer = Math.max(d.timer, 1.35 + d.fullText.length / 12);
    d.typeTimer = 0;
    d.lineToken = (d.lineToken || 0) + 1;
    d.revealClockAt = null;
    d.revealResume = false;
    d.waitingVoice = false;
    d.voicePlan = d.fullText.trim() ? Sfx.planDialogue(d.who,d.fullText) : null;
    // The chosen take's measured length divided by its actual playback rate is
    // one phrase. Round to whole phrases so the last letter lands on the ending.
    const clip = d.voicePlan?.beat, targetCps = d.voicePlan?.cps || 46;
    const cycles = clip ? Math.max(1, Math.round(d.fullText.length/(targetCps*clip)),
      Math.ceil(d.fullText.length/(52*clip))) : 0;
    const duration = d.fullText.length === 1 ? .085 : clip ? clip*cycles : d.fullText.length/targetCps;
    d.revealRate = d.fullText.length ? d.fullText.length / duration : 46;

    const box = $("rpg-dialogue");
    const spk = $("rpg-speaker");
    const txt = $("rpg-text");
    const hintEl = $("rpg-next-hint");
    if (!box || !spk || !txt) return;

    spk.textContent = authoredText(d.displayName);
    box.dataset.speaker = d.who || "misha";
    if (d.fullText.trim()) {
      if (audioSettings.enabled && audioSettings.typingOn && audioSettings.typing > .001) {
        if (!o.afterTurn) Sfx.dialogueTurn(false);
        pendingVoicePlan = { speaker: d.who, utterance: d.fullText, remaining: 55, due: 0 };
        resumePendingDialogueVoice();
      } else {
        openDialogueReveal(d);
      }
    }
    if (hintEl) hintEl.textContent = state.dialogueSeq ? "нажми, чтобы продолжить" : "далее";
    txt.textContent = "";
    box.classList.remove("hidden");
    document.body.classList.add("dialogue-open");
    updateDialoguePortrait(performance.now() * 0.001);
  }

  function hideDialogue(keepClosingSound = false) {
    if (state.dialogue.active) {
      afterDialogueCooldown = performance.now() + 550;
      needsActionRelease = heldActionKeys.size > 0;
      setInteractCooldown(550);
    }
    clearPendingDialogueVoice();
    if (!keepClosingSound) Sfx.silenceSpeech();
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
    setInteractCooldown(360);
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
    hideFocusButton();

    state.dialogueSeq = {
      lines,
      i: 0,
      onDone: onDone || null,
      focus: o.focus || null,
      readingHold: Boolean(o.readingHold),
    };
    document.body.classList.add("dialogue-seq-open");
    const first = lines[0];
    showDialogue(first.who, first.text || "", {
      ...first, expr: first.expr || "happy",
      actor: first.actor || null,
      timer: first.timer || 7.5,
    });
  }

  function advanceDialogueSeq() {
    const seq = state.dialogueSeq;
    if (!seq) return false;
    const d = state.dialogue;
    if (d.active && d.shownLen < d.fullText.length) {
      completeDialogueReveal(d);
      return true;
    }
    seq.i += 1;
    if (seq.i < seq.lines.length) {
      Sfx.dialogueTurn(false);
      const nxt = seq.lines[seq.i];
      showDialogue(nxt.who, nxt.text || "", {
        ...nxt, afterTurn: true, expr: nxt.expr || "happy",
        actor: nxt.actor || null,
        timer: nxt.timer || 7.5,
      });
    } else {
      finishDialogueSeq();
      if (!state.dialogue.active) Sfx.dialogueTurn(true);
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
    txtEl.textContent = authoredText(baseCaption);
    if (subEl) subEl.textContent = authoredText(touchControls() ? "Коснись экрана, чтобы продолжить" : "Пробел или тап — далее");
    Sfx.foley("whoosh", 0.10);
    storyOverlayBeatTimer = setTimeout(() => {
      if (finished) return;
      txtEl.textContent = authoredText(beatText || `${baseCaption} · Лучший вечер сентября`);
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
      txtEl.textContent = authoredText(line);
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
    if (subEl) subEl.textContent = authoredText("До Нового 2027 года…");
    let n = 10;
    const tick = () => {
      if (n >= 1) {
        txtEl.textContent = String(n);
        playSfx("blip");
        n -= 1;
        storyOverlayTimer = setTimeout(tick, 600);
      } else {
        txtEl.textContent = authoredText("С НОВЫМ 2027! ");
        if (subEl) subEl.textContent = authoredText("Даша  Миша");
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
      capEl.textContent = authoredText(kind === "july_bench" ? "Газява, хрумки и тёплый закат на нашей лавочке" : "");
    }
    document.body.classList.add("cinematic-open");
    hideFocusButton();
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

  // Voluntary bench rest. Read real elapsed time only while this surface is active;
  // never take ownership of movement, dialogue, scene transitions, or menus.
  function wakeBench() {
    const wp = state.worldPose;
    if (wp?.kind === "bench_sit") { wp.stillSince = null; wp.restBlend = 0; }
    $("screen-map")?.classList.remove("bench-quiet");
  }
  function syncBenchRest(now) {
    const wp = state.worldPose, map = $("screen-map");
    if (wp?.kind !== "bench_sit") {
      if (map.classList.contains("bench-quiet")) map.classList.remove("bench-quiet");
      return;
    }
    if (state.screen !== "map" || state.interior || document.hidden || rotationPaused || state.dialogueSeq ||
        state.storyCutscene || state.actionCutscene || state.cinematic || state.overlayActive || state.emote ||
        isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen()) { wakeBench(); return; }
    if (wp.stillSince == null) wp.stillSince = now;
    const quiet = now - wp.stillSince >= 4000;
    wp.restBlend = quiet ? (shotMotion.matches ? 1 : Math.min(1, (now-wp.stillSince-4000)/900)) : 0;
    map.classList.toggle("bench-quiet",quiet);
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

  function setSpeech(text, timer, who, expr, opts) {
    // Всплывающие подсказки не должны отменять диалог и его onDone.
    if (state.dialogueSeq) return;
    // A built-in control hint belongs on a button, not in Dasha's voice.
    // An author's custom replacement remains a real, fully readable line.
    if (!text || (opts?.controlHint && authoredText(text) === text)) { hideDialogue(); return; }
    const meta = who ? { who, expr: expr || "happy" } : inferDialogueMeta(text);
    state.speechBubble = { text, timer: timer || 4 };
    showDialogue(meta.who, text, { ...opts, expr: meta.expr, timer: timer || 4 });
  }


  function updateDialogue(dt) {
    const d = state.dialogue;
    if (!d.active || rotationPaused || document.hidden) return;
    updateDialoguePortrait(performance.now() * 0.001);
    if (d.shownLen < d.fullText.length) {
      if (pendingVoicePlan) return;
      if (d.waitingVoice) {
        if (performance.now() < d.voiceGateDeadline) return;
        // A silenced device or a failed audio request must never block the text.
        Sfx.silenceSpeech();
        openDialogueReveal(d);
      }
      if (d.revealClockAt == null) openDialogueReveal(d);
      const prevLen = d.shownLen;
      d.typeTimer = Math.min(d.fullText.length, d.revealBase + (performance.now() - d.revealClockAt) * d.revealRate / 1000);
      const nextLen = Math.min(Math.max(0, d.fullText.length - 1), Math.floor(d.typeTimer) + 1);
      if (d.typeTimer >= d.fullText.length) {
        completeDialogueReveal(d);
      } else if (nextLen > prevLen) {
        d.shownLen = nextLen;
        const txt = $("rpg-text");
        if (txt) txt.textContent = d.fullText.slice(0, d.shownLen);
      }
    } else {
      d.timer -= dt;
      if (d.timer <= 0) {
        if (state.dialogueSeq) advanceDialogueSeq();
        else hideDialogue();
      }
    }
  }

  function advanceActiveDialogue() {
    if (state.dialogueSeq) return advanceDialogueSeq();
    const d = state.dialogue;
    if (!d.active) return false;
    if (d.shownLen < d.fullText.length) completeDialogueReveal(d);
    else { Sfx.dialogueTurn(true); hideDialogue(true); }
    return true;
  }
  $("rpg-dialogue")?.addEventListener("click", (e) => {
    e.stopPropagation();
    advanceActiveDialogue();
  });

  function unlockAchievement(id, title, { silent = false } = {}) {
    if (!id || state.achievements.has(id)) return;
    state.achievements.add(id);
    saveAchievements();
    const toast = $("achievement-toast");
    const tEl = $("ach-title");
    if (!toast || !tEl) return;
    tEl.textContent = title;
    toast.classList.remove("hidden");
    if (!silent) playSfx("ach");
    if (state.achTimer) clearTimeout(state.achTimer);
    state.achTimer = setTimeout(() => toast.classList.add("hidden"), 3600);
  }

  function touchControls() {
    return document.documentElement.classList.contains("force-touch")
      || Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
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
      } else if (!state.story.nov) {
        window.__yardArrowTarget = "podiezd";
        txt.textContent = "Качели слева · В подъезд №2 можно пройти без боя.";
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

    const shop = state.interior?.landmark;
    if (shop === "coffee_shop" || shop === "bakery_shop" || shop === "flower_shop") {
      const flowers = shop === "flower_shop";
      const item = flowers ? "bouquet" : shop === "coffee_shop" ? "coffee" : "croissant";
      txt.textContent = state.carryingTreat === item
        ? (flowers ? "Букет у нас · Присядем под аркой?" : "Заказ готов · Выбирай столик")
        : (flowers ? "Выбери букет у прилавка" : "Подойди к прилавку за заказом");
      return;
    }

    // Открытый 2D-мир 2026: тёплая хронология через найденный «Дневник 2026» + свобода открытого мира!
    const TW = window.TrailWorld;
    const distInfo = TW && typeof TW.districtAt === "function"
      ? TW.districtAt(state.player.x, state.player.y)
      : { name: "Йошкар-Ола 2026" };
    if (!state.story.diaryFound && !state.trail.waypoint?.delivery) {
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
    if (direction === "to_astron") Sfx.transport("bus_door_open");
    else Sfx.transport("bus_pullaway");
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
      if (b.timer - dt < 0.52 && b.timer >= 0.52) Sfx.transport("bus_door_close");
      if (b.timer > 0.75) {
        b.phase = "to_dasha";
        b.timer = 0;
        Sfx.transport("bus_pullaway");
      }
    } else if (b.phase === "to_dasha") {
      b.x += 340 * dt;
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.x >= WORLD.stopDashaX) {
        b.x = WORLD.stopDashaX;
        b.phase = "pickup_dasha";
        b.timer = 0;
        Sfx.transport("bus_door_open");
        setSpeech("Я уже здесь! Бегу к тебе в 30-ю ", 2.8, "dasha", "love");
      }
    } else if (b.phase === "pickup_dasha") {
      b.timer += dt;
      // Даша подбегает с остановки к двери маршрутки!
      b.dashaRunY = Math.min(600, b.dashaRunY + 95 * dt);
      state.player.x = b.x;
      state.player.y = b.y;
      if (b.timer - dt < 0.52 && b.timer >= 0.52) Sfx.transport("bus_signal");
      if (b.timer - dt < 0.72 && b.timer >= 0.72) Sfx.transport("bus_door_close");
      if (b.timer > 0.95) {
        Sfx.transport("bus_pullaway");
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
        Sfx.transport("bus_air_brake");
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
        Sfx.transport("bus_air_brake");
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
      caption: window.MDContent?.line(cfg.caption || "") ?? (cfg.caption || ""),
      choreo: cfg.choreo || null,
      hideNpcs: Boolean(cfg.hideNpcs),
      onDone: typeof cfg.onDone === "function" ? cfg.onDone : null,
      sparkTimer: 0,
    };
    const capEl = $("cine-caption");
    if (capEl) capEl.textContent = state.cinematic.caption;
    document.body.classList.add("cinematic-open");
    hideFocusButton();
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
    if (c.choreo === "petals" && !shotMotion.matches && c.sparkTimer > .12) {
      c.sparkTimer = 0;
      const n = Math.floor(c.t * 7);
      state.mapSparks.push({x: state.player.x + Math.sin(n * 2.4) * 24,
        y: state.player.y - 48 - (n % 5) * 3, vx: 9 + Math.cos(n) * 12,
        vy: 5, gravity: 8, life: 1.1, size: n % 3 === 0 ? 3 : 2,
        col: ["#ffd7d9", "#d88caa", "#f7e5a6"][n % 3]});
    }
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

  const drawnActors = Object.create(null);
  function resetDrawnActors() {
    for (const k in drawnActors) delete drawnActors[k];
  }
  function reportActor(key, x, y, height, grounded = true) {
    if (!key || !Number.isFinite(x) || !Number.isFinite(y)) return;
    drawnActors[key] = { x, y, height: height || 58, grounded: grounded !== false };
  }
  window.__mdReportActor = reportActor;

  const SPEAKER_CUE_PAL = {
    misha: { hi: "#fff6ca", fill: "#ffd260", ring: "rgba(255, 210, 96, 0.42)", out: "#3b2318" },
    dasha: { hi: "#ffe4f0", fill: "#ff8cb8", ring: "rgba(255, 140, 184, 0.42)", out: "#3f1c2e" },
    koroleva: { hi: "#ffe0d8", fill: "#ff7b6b", ring: "rgba(255, 123, 107, 0.44)", out: "#401a1a" },
    gopnik: { hi: "#ffe0d8", fill: "#ff7b6b", ring: "rgba(255, 123, 107, 0.44)", out: "#401a1a" },
    cashier: { hi: "#e8ffd6", fill: "#a8e070", ring: "rgba(168, 224, 112, 0.42)", out: "#20361b" },
    npc: { hi: "#e8ffd6", fill: "#a8e070", ring: "rgba(168, 224, 112, 0.42)", out: "#20361b" },
  };

  function speakingActor() {
    const d = state.dialogue, sq = state.schoolQuest, yard = state.yardQuest;
    if (sq && !sq.bossFled && (sq.stage === "boss_intro" ||
        (sq.stage === "boss_fight" && !["windup", "vulnerable"].includes(sq.bossState)) ||
        (sq.stage === "boss_defeated" && d.active && d.who === "koroleva"))) {
      const live = drawnActors.koroleva;
      return live
        ? { ...live, who: "koroleva" }
        : { x: sq.bossX, y: sq.bossY, height: 88, grounded: true, who: "koroleva" };
    }
    if (!d.active) return null;
    if (d.actor) {
      const liveNpc = d.actor.id ? drawnActors[`npc:${d.actor.id}`] : null;
      if (liveNpc) return { ...liveNpc, who: "npc" };
      const nx = (typeof d.actor.cx === "number" ? d.actor.cx : d.actor.x) + (d.actor.dodgeX || 0);
      const ny = (typeof d.actor.cy === "number" ? d.actor.cy : d.actor.y) + (d.actor.dodgeY || 0);
      if (Number.isFinite(nx + ny)) return { x: nx, y: ny, height: 58, grounded: true, who: "npc" };
    }
    if (d.who === "koroleva") {
      if (drawnActors.koroleva) return { ...drawnActors.koroleva, who: "koroleva" };
      if (state.interior?.landmark === "school") return { x: 640, y: 206, height: 84, grounded: true, who: "koroleva" };
    }
    if (d.who === "cashier" || d.who === "barista" || d.who === "baker" || d.who === "florist") {
      if (drawnActors[d.who]) return { ...drawnActors[d.who], who: d.who };
      if (state.interior) return { x: state.player.x, y: state.player.y - 36, height: 64, grounded: true, who: d.who };
    }
    if (d.who === "gopnik") {
      if (drawnActors.gopnik) return { ...drawnActors.gopnik, who: "gopnik" };
      const enemy = yard?.enemies.find((e) => e.hp > 0 && e.variant !== "boss_gopnik");
      return enemy ? { x: enemy.x, y: enemy.y, height: 84, grounded: true, who: "gopnik" } : null;
    }
    if (!["misha", "dasha"].includes(d.who)) return null;
    if (state.car || state.trailCar.driving || state.gymLive || state.swing) return null;
    if (drawnActors[d.who]) return { ...drawnActors[d.who], who: d.who };
    const left = d.who === "dasha";
    if (yard && left) return { x: yard.dashaX, y: yard.dashaY, height: 66, grounded: true, who: "dasha" };
    const p = state.worldPose?.kind === "indoor_sit" || state.worldPose?.kind === "bench_sit" ? state.worldPose : state.player;
    const offset = yard ? 0 : state.interior ? 14 : 16;
    const bank = state.interior ? 0 : getCoupleBankShift(p.x, p.y);
    return { x: p.x + bank + (left ? -offset : offset), y: p.y, height: state.interior ? 64 : 56, grounded: true, who: d.who };
  }

  const SPEAKER_GLOW_PAL = {
    misha:    { core: "rgba(255, 224, 118, 0.56)", mid: "rgba(255, 190, 74, 0.24)",  edge: "rgba(255, 190, 74, 0)" },
    dasha:    { core: "rgba(255, 152, 196, 0.56)", mid: "rgba(255, 108, 168, 0.24)", edge: "rgba(255, 108, 168, 0)" },
    koroleva: { core: "rgba(255, 118, 102, 0.56)", mid: "rgba(255, 82, 68, 0.24)",   edge: "rgba(255, 82, 68, 0)" },
    gopnik:   { core: "rgba(255, 118, 102, 0.56)", mid: "rgba(255, 82, 68, 0.24)",   edge: "rgba(255, 82, 68, 0)" },
    cashier:  { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    barista:  { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    baker:    { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    florist:  { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    npc:      { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
  };

  function drawSpeakerBackGlow(ctx, cx, footY, who, t, sc = 2) {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(footY)) return;
    const pal = SPEAKER_GLOW_PAL[who] || SPEAKER_GLOW_PAL.npc;
    const pulse = 1 + 0.07 * Math.sin((t || 0) * 4.6);
    const gx = Math.round(cx);
    const gy = Math.round(footY - 12 * sc);
    const r = Math.round(11.5 * sc * pulse);
    ctx.save();
    const grad = ctx.createRadialGradient(gx, gy, Math.max(2, r * 0.14), gx, gy, r);
    grad.addColorStop(0, pal.core);
    grad.addColorStop(0.55, pal.mid);
    grad.addColorStop(1, pal.edge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(gx, gy, r * 0.86, r * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  window.__mdDrawSpeakerBackGlow = drawSpeakerBackGlow;
  window.__mdIsSpeakerNpc = (npcId) => Boolean(
    state.dialogue && state.dialogue.active && state.dialogue.actor && state.dialogue.actor.id === npcId
  );

  function getActiveSpeakerKey() {
    const a = speakingActor();
    return a ? a.who : null;
  }

  function drawSpeakerCue() {
    // Ground ring & overhead triangle stay removed; subtle glow is drawn strictly behind the speaker.
    return;
  }

  function getDesiredCameraZoom() {
    const school = state.schoolQuest;
    if (school && school.stage === "boss_fight") {
      return { target: 1, fx: null, fy: null, speed: 6.5 };
    }
    if (school && school.stage !== "lesson_notes") {
      return { target: 1, fx: school.bossX, fy: school.bossY - 8, speed: 6.5 };
    }
    if (state.yardQuest?.stage === "fight") {
      return { target: 1, fx: null, fy: null, speed: 6.5 };
    }
    const group = state.dialogueSeq?.focus;
    if (group?.group) {
      const p=state.player, w=state.mapBaseVW || 800, h=state.mapBaseVH || 400;
      const zoom=Math.max(1,Math.min(touchControls()?1.35:1.48, w/(Math.abs(p.x-group.x)*2+155), h/(Math.abs(p.y-group.y)*2+145)));
      return {target:shotMotion.matches?1:zoom, fx:group.x, fy:group.y, speed:4.7, isSpeaker:true, group:true};
    }
    const a = speakingActor();
    const allowSpeakerZoom = a && !state.actionCutscene && !state.storyCutscene &&
      !state.cinematic && !state.gymLive && !state.porchScene && !state.swing &&
      Number.isFinite(a.x + a.y) &&
      !(state.worldPose?.kind === "gym_lounge_sit" || state.worldPose?.kind === "gym_studio_stretch" || state.worldPose?.kind === "snow_angels");
    if (allowSpeakerZoom) {
      return { target: touchControls() ? 1.60 : 1.72, fx: a.x, fy: a.y - 26, speed: 5.5, isSpeaker: true };
    }
    if (state.cinematic) {
      const kf = sampleCinematicFrame(state.cinematic);
      return { target: Math.max(1, kf.z || 1.35), fx: kf.fx, fy: kf.fy, speed: 4.5 };
    }
    if (state.interior && state.gymLive) {
      const cfg = GYM_ZOOM_CONFIGS[state.gymLive.gameId];
      if (cfg) {
        const isTouch = touchControls();
        return {
          target: Math.max(isTouch ? 1.50 : 1.56, isTouch ? cfg.zTouch : cfg.z),
          fx: isTouch && typeof cfg.touchFx === "number" ? cfg.touchFx : cfg.fx,
          fy: isTouch && typeof cfg.touchFy === "number" ? cfg.touchFy : cfg.fy,
          speed: 5.6,
        };
      }
      return { target: 1.58, fx: state.gymLive.x, fy: state.gymLive.y - 16, speed: 5.6 };
    }
    if (state.interior && state.worldPose) {
      const isTouch = touchControls();
      if (state.worldPose.kind === "gym_lounge_sit") {
        return { target: isTouch ? 1.48 : 1.54, fx: 350, fy: 266, speed: 4.6 };
      }
      if (state.worldPose.kind === "gym_studio_stretch") {
        return isTouch
          ? { target: 1.46, fx: 1086, fy: 150, speed: 4.6 }
          : { target: 1.54, fx: 1066, fy: 204, speed: 4.6 };
      }
    }
    if (state.interior && state.porchScene) {
      const isTouch = touchControls();
      return { target: isTouch ? 1.48 : 1.56, fx: state.porchScene.x, fy: state.porchScene.y - 22, speed: 4.0 };
    }
    if (state.interior && state.swing) {
      return { target: 1.32, fx: 182, fy: 318, speed: 4.0 };
    }
    if (!state.interior && state.worldPose?.kind === "bench_sit" && state.worldPose.restBlend > 0 && !shotMotion.matches) {
      const wp=state.worldPose;
      return {target:1 + (touchControls() ? .18 : .24)*wp.restBlend, fx:wp.x, fy:wp.y-24, speed:3.2};
    }
    if (!state.interior && state.worldPose && state.worldPose.kind === "snow_angels") {
      return { target: 1.38, fx: state.worldPose.x, fy: state.worldPose.y, speed: 3.8 };
    }
    if (!state.interior && state.actionCutscene && (state.actionCutscene.kind === "car_board" || state.actionCutscene.kind === "car_exit")) {
      return { target: touchControls() ? 1.24 : 1.32, fx: state.actionCutscene.carX, fy: state.actionCutscene.carY, speed: 3.8 };
    }
    if (!state.interior && state.actionCutscene && state.actionCutscene.kind === "umbrella_open") {
      return { target: touchControls() ? 1.24 : 1.30, fx: state.player.x, fy: state.player.y - 18, speed: 4.4 };
    }
    if (!state.interior && state.storyCutscene && state.storyCutscene.kind === "july_bench") {
      return { target: 1.48, fx: state.storyCutscene.x, fy: state.storyCutscene.y, speed: 3.8 };
    }
    if (state.dialogueSeq) {
      const isTouch = touchControls();
      const f = state.dialogueSeq.focus;
      const fx = f && typeof f.x === "number" ? f.x : state.player.x;
      const fy = f && typeof f.y === "number" ? f.y : (state.player.y - 16);
      const zDesktop = f && typeof f.z === "number" ? Math.max(f.z, f.z <= 1.01 ? f.z : 1.56) : 1.58;
      const zMobile = f && typeof f.zTouch === "number" ? Math.max(f.zTouch, f.zTouch <= 1.01 ? f.zTouch : 1.48) : 1.50;
      return { target: isTouch ? zMobile : zDesktop, fx, fy, speed: 4.8 };
    }
    return { target: 1, fx: null, fy: null, speed: 5.2 };
  }

  // An establishing shot follows an actual detail in each room, then settles
  // on the players, not an arbitrary screen coordinate. All timings are seconds.
  const ROOM_POSTCARDS = Object.freeze({
    coffee_shop: { caption: "Две чашки у окна", motif: "steam", origin: [391,108], detail: [417,143], second: [583,192] },
    bakery_shop: { caption: "У тёплой печи", motif: "flour", origin: [316,146], detail: [172,145], second: [342,159] },
    flower_shop: { caption: "Между пионами и розами", motif: "petal", origin: [165,158], detail: [175,173], second: [320,168] },
    kb_shop: { caption: "За газявой и хрумками", motif: "glass", origin: [165,100], detail: [170,134], second: [414,194] },
    podiezd: { caption: "Свет на лестничной площадке", motif: "window", origin: [469,100], detail: [466,125], second: [407,215] },
  });
  const shotMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function playRoomPostcard(room, cue, onDone) {
    const [fx,fy] = cue.detail, [sx,sy] = cue.second;
    const px = state.player.x, py = state.player.y - 20;
    const quiet = shotMotion.matches;
    startCinematic({
      id: "postcard_" + room.id, caption: cue.caption, choreo: quiet ? "still" : "postcard",
      dur: quiet ? 1.65 : 2.45,
      keyframes: quiet ? [{ t: 0, fx: px, fy: py, z: 1 }] : [
        { t: 0, fx, fy, z: 1.34 }, { t: .29, fx: fx + 5, fy, z: 1.36 },
        { t: .65, fx: sx, fy: sy, z: 1.20 }, { t: 1, fx: px, fy: py, z: 1 },
      ], onDone,
    });
  }

  // Local optical accents, behind visitors and furniture in the depth stack.
  // Stepped glass reflections and flecks are anchored to the art in world pixels.
  function drawRoomPostcardAccent(ctx, room) {
    const c = state.cinematic, q = ROOM_POSTCARDS[room.id];
    if (!q || !c || c.choreo !== "postcard" || shotMotion.matches) return;
    const [ax,ay] = q.origin, t = c.t;
    const fade = Math.min(1, t * 4, Math.max(0, c.dur - t) * 2.5);
    ctx.save();
    if (q.motif === "glass") {
      // Keep the oblique reflection inside each of the three glass panes.
      ctx.fillStyle = "#dcfcff";
      for (let i=0; i<3; i++) {
        const pane = ax - 86 + i * 57, x = pane + Math.round((9 + t * 13) % 40);
        ctx.globalAlpha = fade * .42;
        for (let j=0; j<5; j++) ctx.fillRect(x + 4 - j, ay - 17 + j * 2, 3, 2);
      }
    } else {
      const petal = q.motif === "petal", steam = q.motif === "steam";
      const palette = petal ? ["#ffd7dc","#e5a5bb"] :
        steam ? ["#fff4e6","#ffe5bc"] : ["#ffdeb0","#fff2c6"];
      for (let i=0; i<(steam ? 3 : 7); i++) {
        const phase = (i*.38197 + t*(steam ? .38 : .24)) % 1;
        const span = steam ? 18 : (q.motif === "window" ? 64 : 48);
        const x = ax + ((i*23+7)%span - span/2) + Math.sin(i*2.7 + phase*4)*(petal ? 9 : 3);
        const y = ay + (petal || q.motif === "window" ? 1 : -1)*phase*(steam ? 27 : 45);
        ctx.globalAlpha = fade*Math.sin(Math.PI*phase)*(steam ? .54 : .8);
        ctx.fillStyle = palette[i % 2];
        ctx.fillRect(Math.round(x), Math.round(y), steam ? 6 : (petal ? 4 : 2), 2);
        if (steam || petal) ctx.fillRect(Math.round(x+2), Math.round(y-2), steam ? 3 : 2, 2);
      }
    }
    ctx.restore();
  }

  function startInteriorIntroCinematic(landmark, room, onDone) {
    if (!room) { if (onDone) onDone(); return; }
    if (!Array.isArray(state.story.seenIntro)) state.story.seenIntro = [];
    if (!state.story.seenIntro.includes(landmark)) {
      state.story.seenIntro.push(landmark);
      saveStory();
    }
    if (ROOM_POSTCARDS[landmark]) {
      playRoomPostcard(room, ROOM_POSTCARDS[landmark], onDone);
    } else if (landmark === "gym") {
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
      if (opts?.doorAction && (state.actionCutscene !== opts.doorAction || state.screen !== "map")) return;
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
        if (studioStage) return;
        if (spot.landmark === "school") {
          setSpeech(state.story.febLesson ? "Помнишь нашу парту на Камчатке?" : "Зайди в класс — Королёва уже ждёт у доски", 4, "misha", "happy");
        } else if (spot.landmark === "dasha_house") {
          const isAutumnStep = getActiveQuestId() === "q-autumn";
          window.__yardPeacefulAutumn = isAutumnStep;
          if (isAutumnStep) {
            setSpeech("Твой родной дом на ул. Мира, 18! Пойдём скорее в подъезд №2 и к тебе в квартиру", 4.6, "misha", "love");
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
          setSpeech(state.story.july >= 2 ? "Всё купили! Пойдём на нашу лавочку?" : "Так, газява и хрумки — и на кассу!", 4.5, "dasha", "happy");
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
      const wantsIntro = !skipIntro && (ROOM_POSTCARDS[spot.landmark] || ["gym", "school", "dasha_house"].includes(spot.landmark)) && !seenList.includes(spot.landmark);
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
    // The summer line belongs to the deliberate shop visit, not to an invisible region boundary.
    const summerIntro=spot.landmark==="kb_shop" && getActiveQuestId()==="q-kb" && state.story.july===0;
    if (summerIntro) { state.story.july=1; saveStory(); }
    state.actionCutscene = {
      kind: "door_enter",
      summerIntro,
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
      const shortTitle = { coffee_shop: "КОФЕ С СОБОЙ", bakery_shop: "ПЕКАРНЯ", flower_shop: "ЦВЕТЫ", kb_shop: "КРАСНОЕ & БЕЛОЕ", school: "ГИМНАЗИЯ", dasha_house: "МИРА, 18" };
      $("hud-city").textContent = (touchControls() && shortTitle[state.interior.landmark]) || room.title || "ВНУТРИ";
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

      const beginLanding = () => {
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
      };
      if (!state.story.seenIntro?.includes("podiezd")) {
        startInteriorIntroCinematic("podiezd", podRoom, beginLanding);
      } else {
        beginLanding();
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
    if (state.story.sep) {
      playSfx("click");
      setSpeech("Мы уже заходили к тебе в сентябре — тепло там и уютно", 3.2, "dasha", "love");
      setInteractCooldown(360);
      return true;
    }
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
  function walkingSpeed(full) { return full * (state.input.sprint ? 1 : .68); }
  function walkingBeat() { return state.input.sprint ? .115 : .165; } // Two frames per foot contact.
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
    const rawX = typeof state.trail.x === "number" ? state.trail.x : ((TW.START_POS && TW.START_POS.x) || 1160);
    const rawY = typeof state.trail.y === "number" ? state.trail.y : ((TW.START_POS && TW.START_POS.y) || 640);
    const clampedX = Math.max(110, Math.min(TW.W - 110, rawX));
    const clampedY = Math.max(120, Math.min(TW.H - 110, rawY));
    const safe = state.trailCar.driving
      ? { x: clampedX, y: clampedY }
      : findNearestWalkableTrailPoint(clampedX, clampedY, 13, 8);
    state.player.x = safe.x;
    state.player.y = safe.y;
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

  function walkOpenWorldTo(wx, wy) {
    if (!window.TrailWorld || state.trail.bannerActive || state.actionCutscene || state.dialogueSeq) return;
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
    tr.pendingSpot = null; // Navigation never grants permission to interact on arrival.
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
    playSfx("page");
    state.currentMonthIdx = idx;
    const mems = (DATA.months[idx] && DATA.months[idx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(idx);
    runSceneTransition(() => showScreen("calendar"));
  }

  function goToFinale() {
    // Открытый мир: финал доступен на Центральной площади или по кнопке в любой момент!
    playSfx("confirm");
    runSceneTransition(() => showScreen("finale"));
  }

  // Пара сама подходит к лавочке (без телепорта) и садится
  function walkToBenchThenSit(spot, pt, onSit) {
    // Use the accessible approach, not the seat's collider. Cancelling the walk
    // also cancels this specific request and never consumes the story groceries.
    walkOpenWorldTo(spot.doorX, spot.doorY);
    if (state.trail.targetX != null) state.trail.pendingSit = {x:pt.x, y:pt.y, onSit};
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

  // Exact visual ground-contact OBB for the parked Audi RS matching the rendered dir8 sprite
  function getParkedCarFootObb(cx, cy, dir8) {
    const d = ((Math.round(dir8 || 0) % 8) + 8) % 8;
    const ang = (d * Math.PI) / 4;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    let hl = 66, hw = 28, yOff = -22;
    if (d === 0 || d === 4) { hl = 70; hw = 28; yOff = -16; }
    else if (d === 2 || d === 6) { hl = 58; hw = 36; yOff = -22; }
    const oy = cy + yOff;
    return [
      [hl, -hw], [hl, hw], [-hl, hw], [-hl, -hw],
    ].map(([u, v]) => ({
      x: cx + (u * ca - v * sa),
      y: oy + (u * sa + v * ca) * CAR_FORESHORTEN_Y,
    }));
  }

  // Y coordinate of the car's ground-contact centerline at world X = px (handles all 8 orientations including diagonals)
  function getCarDepthLineY(px, cx, cy, dir8) {
    const d = ((Math.round(dir8 || 0) % 8) + 8) % 8;
    const ang = (d * Math.PI) / 4;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const yOff = (d === 0 || d === 4) ? -16 : -22;
    const midY = cy + yOff;
    if (d === 2 || d === 6) return midY;
    const xF = cx + 64 * ca;
    const yF = midY + 64 * sa * CAR_FORESHORTEN_Y;
    const xR = cx - 64 * ca;
    const yR = midY - 64 * sa * CAR_FORESHORTEN_Y;
    const denom = xF - xR;
    if (Math.abs(denom) < 1e-4) return midY;
    const t = Math.max(0, Math.min(1, (px - xR) / denom));
    return yR + (yF - yR) * t;
  }

  function getCarSortY(cy, angle) {
    const corners = getCarObbCorners(0, cy, angle);
    return Math.max(cy - 10, corners[0].y, corners[1].y, corners[2].y, corners[3].y);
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

  function kioskSideBumperClearance(angle) {
    // At right-hand kiosk walls, the side-view front splitter projects ahead of the
    // wheel footprint: west 78 vs 62 px, east 78 vs 62 px. Fade into the
    // diagonal to avoid a collider jump while turning. No change to the OBB.
    const facing = Math.cos(angle || 0);
    return 16 * Math.max(0, (Math.abs(facing) - 0.88) / 0.12);
  }

  function carVsTrailObstacle(corners, obstacle, cx, cy, rightSideClearance) {
    if (obstacle.kind !== "kiosk" || rightSideClearance < 0.01
        || cx <= obstacle.x1 || cx - obstacle.x1 > 86
        || cy < obstacle.y0 - 50 || cy > obstacle.y1 + 70) return obbVsAabbMtv(corners, obstacle);
    return obbVsAabbMtv(corners, {...obstacle, x1: obstacle.x1 + rightSideClearance});
  }

  function carHitsAnyObstacle(cx, cy, angle) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return false;
    const obs = TW.getObstacles();
    const corners = getCarObbCorners(cx, cy, angle);
    const clearance = kioskSideBumperClearance(angle);
    for (let i = 0; i < obs.length; i++) {
      if (carVsTrailObstacle(corners, obs[i], cx, cy, clearance)) return true;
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
        const clearance = kioskSideBumperClearance(na);
        let collided = false;
        for (let i = 0; i < obs.length; i++) {
          const mtv = carVsTrailObstacle(corners, obs[i], nx, ny, clearance);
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
      const carDir8 = state.trailCar.dir8 != null ? state.trailCar.dir8 : angleToDir8(state.trailCar.angle || 0);
      const carCorners = getParkedCarFootObb(state.trailCar.x, state.trailCar.y, carDir8);
      const footBox = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
      if (obbVsAabbMtv(carCorners, footBox)) return true;
      // For the walking couple (hw >= 12), check BOTH Dasha's and Misha's individual feet
      // so neither partner can clip under the parked car's wheels/fenders!
      if (hw >= 12 && typeof getCoupleWalkingAnchors === "function") {
        const a = getCoupleWalkingAnchors(x, y, false);
        const dBox = { x0: a.dX - 9, y0: a.dY - 6, x1: a.dX + 9, y1: a.dY + 6 };
        const mBox = { x0: a.mX - 9, y0: a.mY - 6, x1: a.mX + 9, y1: a.mY + 6 };
        if (obbVsAabbMtv(carCorners, dBox) || obbVsAabbMtv(carCorners, mBox)) return true;
      }
    }
    return false;
  }

  function findNearestWalkableTrailPoint(x, y, hw = 13, hh = 8) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return { x, y };
    const minX = 110, maxX = TW.W - 110, minY = 120, maxY = TW.H - 110;
    const cx = Math.max(minX, Math.min(maxX, x));
    const cy = Math.max(minY, Math.min(maxY, y));
    const isSafe = (px, py) => (
      px >= minX && px <= maxX && py >= minY && py <= maxY
      && !footHitsObstacle(px, py, hw, hh, true)
      && !(TW.isWaterAt && TW.isWaterAt(px, py, 8))
    );
    if (isSafe(cx, cy)) return { x: cx, y: cy };
    for (let r = 8; r <= 240; r += 8) {
      const steps = Math.max(12, Math.round(r * 0.5));
      for (let i = 0; i < steps; i++) {
        const ang = (Math.PI * 2 * i) / steps;
        const nx = Math.round(cx + Math.cos(ang) * r);
        const ny = Math.round(cy + Math.sin(ang) * r);
        if (isSafe(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x: cx, y: cy };
  }

  function resolveTrailObstacles(candX, candY, oldX, oldY, hw, hh, opts) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return { x: candX, y: candY };
    const ignoreCar = Boolean(opts && opts.ignoreParkedCar);
    if (footHitsObstacle(oldX, oldY, hw, hh, ignoreCar)) {
      if (!footHitsObstacle(candX, candY, hw, hh, ignoreCar)) return { x: candX, y: candY };
      // If somehow starting slightly overlapping the parked car (e.g. old save), allow walking away from it
      if (!ignoreCar && !footHitsObstacle(candX, candY, hw, hh, true) && state.trailCar && typeof state.trailCar.x === "number") {
        const carCy = state.trailCar.y + CAR_CENTER_Y_OFF;
        const oldD = Math.hypot(oldX - state.trailCar.x, oldY - carCy);
        const newD = Math.hypot(candX - state.trailCar.x, candY - carCy);
        if (newD > oldD + 0.05) return { x: candX, y: candY };
      }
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

  function getTrailCarTransferPlan(x, y, angle, dir, party, exiting) {
    const TW = window.TrailWorld;
    const S = window.PixelSprites;
    if (!TW || !S || !S.getAudiDoorLayout) return null;
    const snapX = Math.round(x / 2) * 2, snapY = Math.round(y / 2) * 2;
    const drawDoors = S.getAudiDoorLayout(dir);
    const c = Math.cos(angle), s = Math.sin(angle);
    const project = (u, v) => ({
      x: x + c * u - s * v, y: y + CAR_CENTER_Y_OFF + CAR_FORESHORTEN_Y * (s * u + c * v),
    });
    const corners = getParkedCarFootObb(x, y, dir);
    const obs = TW.getObstacles().filter((o) => o.x1 >= x - 240 && o.x0 <= x + 240 && o.y1 >= y - 190 && o.y0 <= y + 190);
    // Check the *rendered* walking/door paths, not just the two final poses.
    // The animation may tuck into its own car, but never into a world obstacle.
    // Sweep each 16x12 foot box exactly along a segment (expanded AABB slabs).
    const validTransfer = (routes) => {
      const inWorld = p => p && Number.isFinite(p.x + p.y) &&
        p.x >= 115 && p.x <= TW.W - 115 && p.y >= 125 && p.y <= TW.H - 116;
      const throughWall = (a, b, wall) => {
        let start = 0, end = 1;
        const axis = (pos, delta, low, high) => {
          if (Math.abs(delta) < 1e-8) return pos > low && pos < high;
          const u = (low - pos) / delta, v = (high - pos) / delta;
          start = Math.max(start, Math.min(u, v));
          end = Math.min(end, Math.max(u, v));
          return start < end;
        };
        return axis(a.x, b.x - a.x, wall.x0 - 8, wall.x1 + 8) &&
               axis(a.y, b.y - a.y, wall.y0 - 6, wall.y1 + 6);
      };
      return routes.every(points => points?.length >= 2 && points.every(inWorld) &&
        points.slice(1).every((b, i) => !obs.some(wall => throughWall(points[i], b, wall))));
    };
    const safeFoot = (p) => {
      if (p.x < 115 || p.x > TW.W - 115 || p.y < 125 || p.y > TW.H - 116) return false;
      const foot = {x0: p.x - 8, x1: p.x + 8, y0: p.y - 6, y1: p.y + 6};
      if (obs.some((b) => foot.x0 < b.x1 && foot.x1 > b.x0 && foot.y0 < b.y1 && foot.y1 > b.y0)) return false;
      return !obbVsAabbMtv(corners, foot);
    };
    const between = (a, b) => {
      const n = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 6));
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        if (!safeFoot({x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f})) return false;
      }
      return true;
    };
    const pivots = [
      [-104, 0], [-96, -68], [-96, 68], [-47, -72], [-47, 72], [18, -72], [18, 72],
      [96, -68], [96, 68], [104, 0], [-120, -84], [-120, 84], [112, -84], [112, 84],
      [-114, -56], [-114, 56], [114, -56], [114, 56],
    ].map(([u, v]) => project(u, v)).filter(safeFoot);
    const localUV = (pt) => {
      const dx0 = pt.x - snapX;
      const dy0 = (pt.y - (snapY + CAR_CENTER_Y_OFF)) / CAR_FORESHORTEN_Y;
      return { u: dx0 * c + dy0 * s, v: -dx0 * s + dy0 * c };
    };
    const path = (from, to) => {
      if (!from || !to) return null;
      const pts = [from, to, ...pivots];
      const cost = pts.map((_, i) => i ? Infinity : 0), previous = pts.map(() => -1);
      const done = new Set();
      for (;;) {
        let cur = -1;
        for (let i = 0; i < pts.length; i++) if (!done.has(i) && (cur < 0 || cost[i] < cost[cur])) cur = i;
        if (cur < 0 || !Number.isFinite(cost[cur])) break;
        if (cur === 1) break;
        done.add(cur);
        for (let i = 1; i < pts.length; i++) {
          if (done.has(i) || i === cur) continue;
          const d = Math.hypot(pts[i].x - pts[cur].x, pts[i].y - pts[cur].y);
          if (cost[cur] + d < cost[i] && between(pts[cur], pts[i])) {
            previous[i] = cur;
            cost[i] = cost[cur] + d;
          }
        }
      }
      if (Number.isFinite(cost[1])) {
        const result = [];
        for (let i = 1; i >= 0; i = previous[i]) result.unshift(pts[i]);
        return {points: result, length: cost[1]};
      }
      // Graceful OBB-safe fallback: walk cleanly around the two outer bumper corners, never cutting through the car body
      const uvFrom = localUV(from), uvTo = localUV(to);
      const vFrom = uvFrom.v >= 0 ? 58 : -58;
      const vTo = uvTo.v >= 0 ? 58 : -58;
      let ptsFb;
      if (vFrom === vTo) {
        ptsFb = [from, project((uvFrom.u + uvTo.u) * 0.5, vFrom), to];
      } else {
        const uEnd = (uvFrom.u + uvTo.u) >= 0 ? 102 : -102;
        ptsFb = [from, project(uEnd, vFrom), project(uEnd, vTo), to];
      }
      let lenFb = 0;
      for (let i = 1; i < ptsFb.length; i++) lenFb += Math.hypot(ptsFb[i].x - ptsFb[i - 1].x, ptsFb[i].y - ptsFb[i - 1].y);
      return {points: ptsFb, length: Math.max(1, lenFb)};
    };
    const doorway = (who) => {
      const d = drawDoors[who], sill = {x: snapX + d.x, y: snapY + d.y};
      for (const spread of [22, 30, 38, 46]) {
        const apron = {x: sill.x + d.ox * spread, y: sill.y + d.oy * spread};
        if (!safeFoot(apron)) continue;
        let outsideObstruction = false;
        for (let i = 0; i <= 8; i++) {
          const u = i / 8;
          const px = sill.x + (apron.x - sill.x) * u, py = sill.y + (apron.y - sill.y) * u;
          if (obs.some((o) => px + 6 > o.x0 && px - 6 < o.x1 && py + 4 > o.y0 && py - 4 < o.y1)) {
            outsideObstruction = true;
            break;
          }
        }
        if (!outsideObstruction) return {sill, apron, far: d.far, ox: d.ox, oy: d.oy, fx: d.fx, fy: d.fy};
      }
      // Fallback apron directly outside door sill so characters always stay visible & aligned
      const apron = {x: sill.x + d.ox * 24, y: sill.y + d.oy * 24};
      return {sill, apron, far: d.far, ox: d.ox, oy: d.oy, fx: d.fx, fy: d.fy};
    };
    const mDoor = doorway("misha"), dDoor = doorway("dasha");
    if (!mDoor || !dDoor) return null;
    // Where Misha stands politely beside Dasha's passenger door while opening/holding it for her
    const pickHoldSpot = (door) => {
      const candidates = [
        {x: door.apron.x + door.fx * 18 + door.ox * 6, y: door.apron.y + door.fy * 18 + door.oy * 6},
        {x: door.apron.x - door.fx * 18 + door.ox * 6, y: door.apron.y - door.fy * 18 + door.oy * 6},
        {x: door.apron.x + door.ox * 14, y: door.apron.y + door.oy * 14},
      ];
      for (const pt of candidates) if (safeFoot(pt)) return pt;
      return candidates[0];
    };
    const mHold = pickHoldSpot(dDoor);
    const standPoints = exiting ? [
      [dDoor.apron.x - x - dDoor.fx * 14, dDoor.apron.y - y - dDoor.fy * 14],
      null,
    ] : null;
    const findExitStand = () => {
      const rawCandidates = [
        {x: dDoor.apron.x + dDoor.ox * 14, y: dDoor.apron.y + dDoor.oy * 14},
        {x: dDoor.apron.x + dDoor.ox * 22, y: dDoor.apron.y + dDoor.oy * 22},
        project(14, 82), project(14, -82), project(-49, 77), project(-49, -77),
        project(-96, 0), project(96, 0), project(-99, 27), project(-99, -27),
      ];
      for (const st of rawCandidates) {
        if (!safeFoot(st)) continue;
        const a = getCoupleWalkingAnchors(st.x, st.y, false);
        if (safeFoot({x: a.mX, y: a.mY}) && safeFoot({x: a.dX, y: a.dY})) return st;
      }
      return {x: dDoor.apron.x, y: dDoor.apron.y};
    };
    void standPoints;
    const stand = exiting ? findExitStand() : party;
    const aStand = getCoupleWalkingAnchors(stand.x, stand.y, false);
    const mStand = {x: aStand.mX, y: aStand.mY};
    const dStand = {x: aStand.dX, y: aStand.dY};
    const walkSpeed = 165;
    const openDur = 0.22;
    const stepDur = 0.44;
    const closeDur = 0.20;

    if (!exiting) {
      // BOARDING CHOREOGRAPHY (ALL 8 ORIENTATIONS):
      // 1) Both walk together visibly to Dasha's RIGHT (passenger) door
      // 2) Misha opens Dasha's door -> Dasha steps inside visibly -> Misha closes her door
      // 3) Misha walks smoothly around the hood/trunk to the LEFT (driver) door
      // 4) Misha opens driver door -> steps inside visibly -> closes door -> start engine!
      const dToDoor = path(dStand, dDoor.apron);
      const mToPass = path(mStand, mHold);
      const mAround = path(mHold, mDoor.apron);
      if (!validTransfer([dToDoor?.points, mToPass?.points, mAround?.points,
        [mDoor.sill, mDoor.apron], [dDoor.sill, dDoor.apron]])) return null;
      const walkToPassT = Math.max(0.32, Math.max(dToDoor.length, mToPass.length) / walkSpeed);
      const dOpenStart = walkToPassT;
      const dStepStart = dOpenStart + openDur;
      const dStepEnd = dStepStart + stepDur;
      const dCloseEnd = dStepEnd + closeDur;
      const mWalkAroundStart = dCloseEnd + 0.04;
      const mWalkAroundDur = Math.max(0.36, mAround.length / walkSpeed);
      const mOpenStart = mWalkAroundStart + mWalkAroundDur;
      const mStepStart = mOpenStart + openDur;
      const mStepEnd = mStepStart + stepDur;
      const mCloseEnd = mStepEnd + closeDur;
      return {
        exiting: false,
        stand,
        dDoor, mDoor, mHold,
        dToDoor, mToPass, mAround,
        t: {
          dOpenStart, dStepStart, dStepEnd, dCloseEnd,
          mWalkAroundStart, mOpenStart, mStepStart, mStepEnd, mCloseEnd,
        },
        duration: mCloseEnd + 0.14,
      };
    } else {
      // EXITING CHOREOGRAPHY (ALL 8 ORIENTATIONS):
      // 1) Car stops -> Misha opens LEFT (driver) door -> steps out visibly -> closes door
      // 2) Misha walks smoothly around hood/trunk to Dasha's RIGHT (passenger) door
      // 3) Misha opens Dasha's door -> Dasha steps out visibly -> Misha closes her door
      // 4) Both walk visibly side-by-side to `stand`!
      const mAround = path(mDoor.apron, mHold);
      const dToStand = path(dDoor.apron, dStand);
      const mToStand = path(mHold, mStand);
      if (!validTransfer([mAround?.points, dToStand?.points, mToStand?.points,
        [mDoor.sill, mDoor.apron], [dDoor.sill, dDoor.apron]])) return null;
      const mOpenStart = 0.08;
      const mStepStart = mOpenStart + openDur;
      const mStepEnd = mStepStart + stepDur;
      const mCloseEnd = mStepEnd + closeDur;
      const mWalkAroundStart = mCloseEnd + 0.04;
      const mWalkAroundDur = Math.max(0.36, mAround.length / walkSpeed);
      const dOpenStart = mWalkAroundStart + mWalkAroundDur;
      const dStepStart = dOpenStart + openDur;
      const dStepEnd = dStepStart + stepDur;
      const dCloseEnd = dStepEnd + closeDur;
      const walkOutStart = dCloseEnd + 0.02;
      const walkOutDur = Math.max(0.26, Math.max(dToStand.length, mToStand.length) / walkSpeed);
      return {
        exiting: true,
        stand,
        dDoor, mDoor, mHold,
        mAround, dToStand, mToStand,
        t: {
          mOpenStart, mStepStart, mStepEnd, mCloseEnd,
          mWalkAroundStart, dOpenStart, dStepStart, dStepEnd, dCloseEnd,
          walkOutStart, walkOutEnd: walkOutStart + walkOutDur,
        },
        duration: walkOutStart + walkOutDur + 0.14,
      };
    }
  }

  function getTrailCarTransferFrame(ac) {
    const info = ac.transfer;
    const ease = (u) => u * u * (3 - 2 * u);
    const sat = (u) => Math.max(0, Math.min(1, u));
    const t = Math.max(0, ac.t - (ac.pullDur || 0));
    const T = info.t;
    const result = {
      kind: ac.kind,
      t,
      doors: { misha: 0, dasha: 0 },
      occupants: { misha: false, dasha: false },
      poses: {},
    };
    const walkRoute = (route, ratio) => {
      if (!route || !route.points || !route.points.length) return {x: info.stand.x, y: info.stand.y, dir: "down"};
      let left = sat(ratio) * Math.max(0, route.length || 0);
      const pts = route.points;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (left <= len || i === pts.length - 1) {
          const f = len > 0.001 ? sat(left / len) : 1;
          return {x: a.x + dx * f, y: a.y + dy * f, dir: len > 0.5 ? vecToDir8(dx, dy) : "down"};
        }
        left -= len;
      }
      const last = pts[pts.length - 1];
      return {x: last.x, y: last.y, dir: "down"};
    };
    const doorOpenAmount = (openStart, closeEnd) => {
      if (t <= openStart || t >= closeEnd) return 0;
      const openK = sat((t - openStart) / 0.20);
      const closeK = sat((closeEnd - t) / 0.20);
      return ease(Math.min(openK, closeK));
    };

    if (!info.exiting) {
      // --- BOARDING ---
      result.doors.dasha = doorOpenAmount(T.dOpenStart, T.dCloseEnd);
      result.doors.misha = doorOpenAmount(T.mOpenStart, T.mCloseEnd);
      result.occupants.dasha = t >= T.dStepEnd;
      result.occupants.misha = t >= T.mStepEnd;

      // Dasha pose: walks visibly to passenger door -> waits while Misha opens it -> steps in visibly!
      if (t < T.dOpenStart) {
        const p = walkRoute(info.dToDoor, t / Math.max(0.01, T.dOpenStart));
        result.poses.dasha = {...p, phase: "walk", draw: true, tuck: 0, far: info.dDoor.far};
      } else if (t < T.dStepStart) {
        const dFace = vecToDir8(info.dDoor.sill.x - info.dDoor.apron.x, info.dDoor.sill.y - info.dDoor.apron.y);
        result.poses.dasha = {x: info.dDoor.apron.x, y: info.dDoor.apron.y, dir: dFace, phase: "wait", draw: true, tuck: 0, far: info.dDoor.far};
      } else if (t < T.dStepEnd) {
        const k = ease(sat((t - T.dStepStart) / Math.max(0.01, T.dStepEnd - T.dStepStart)));
        const dFace = vecToDir8(info.dDoor.sill.x - info.dDoor.apron.x, info.dDoor.sill.y - info.dDoor.apron.y);
        result.poses.dasha = {
          x: info.dDoor.apron.x + (info.dDoor.sill.x - info.dDoor.apron.x) * k,
          y: info.dDoor.apron.y + (info.dDoor.sill.y - info.dDoor.apron.y) * k,
          dir: dFace,
          phase: "door",
          draw: true,
          tuck: k * 0.55,
          far: info.dDoor.far,
        };
      } else {
        result.poses.dasha = {x: info.dDoor.sill.x, y: info.dDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.dDoor.far};
      }

      // Misha pose: walks to Dasha's door -> opens/holds/closes for her -> walks around car -> opens driver door -> steps in visibly!
      if (t < T.dOpenStart) {
        const p = walkRoute(info.mToPass, t / Math.max(0.01, T.dOpenStart));
        result.poses.misha = {...p, phase: "walk", draw: true, tuck: 0, far: info.dDoor.far};
      } else if (t < T.mWalkAroundStart) {
        const mFace = vecToDir8(info.dDoor.sill.x - info.mHold.x, info.dDoor.sill.y - info.mHold.y);
        result.poses.misha = {x: info.mHold.x, y: info.mHold.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.dDoor.far};
      } else if (t < T.mOpenStart) {
        const p = walkRoute(info.mAround, (t - T.mWalkAroundStart) / Math.max(0.01, T.mOpenStart - T.mWalkAroundStart));
        result.poses.misha = {...p, phase: "walk", draw: true, tuck: 0, far: false};
      } else if (t < T.mStepStart) {
        const mFace = vecToDir8(info.mDoor.sill.x - info.mDoor.apron.x, info.mDoor.sill.y - info.mDoor.apron.y);
        result.poses.misha = {x: info.mDoor.apron.x, y: info.mDoor.apron.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.mDoor.far};
      } else if (t < T.mStepEnd) {
        const k = ease(sat((t - T.mStepStart) / Math.max(0.01, T.mStepEnd - T.mStepStart)));
        const mFace = vecToDir8(info.mDoor.sill.x - info.mDoor.apron.x, info.mDoor.sill.y - info.mDoor.apron.y);
        result.poses.misha = {
          x: info.mDoor.apron.x + (info.mDoor.sill.x - info.mDoor.apron.x) * k,
          y: info.mDoor.apron.y + (info.mDoor.sill.y - info.mDoor.apron.y) * k,
          dir: mFace,
          phase: "door",
          draw: true,
          tuck: k * 0.55,
          far: info.mDoor.far,
        };
      } else {
        result.poses.misha = {x: info.mDoor.sill.x, y: info.mDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.mDoor.far};
      }
    } else {
      // --- EXITING ---
      result.doors.misha = doorOpenAmount(T.mOpenStart, T.mCloseEnd);
      result.doors.dasha = doorOpenAmount(T.dOpenStart, T.dCloseEnd);
      result.occupants.misha = t < T.mStepStart;
      result.occupants.dasha = t < T.dStepStart;

      // Misha exits LEFT driver door visibly -> walks around hood/trunk -> opens RIGHT passenger door -> stands side-by-side!
      if (t < T.mStepStart) {
        result.poses.misha = {x: info.mDoor.sill.x, y: info.mDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.mDoor.far};
      } else if (t < T.mStepEnd) {
        const k = ease(sat((t - T.mStepStart) / Math.max(0.01, T.mStepEnd - T.mStepStart)));
        const mFace = vecToDir8(info.mDoor.apron.x - info.mDoor.sill.x, info.mDoor.apron.y - info.mDoor.sill.y);
        result.poses.misha = {
          x: info.mDoor.sill.x + (info.mDoor.apron.x - info.mDoor.sill.x) * k,
          y: info.mDoor.sill.y + (info.mDoor.apron.y - info.mDoor.sill.y) * k,
          dir: mFace,
          phase: "door",
          draw: true,
          tuck: (1 - k) * 0.55,
          far: info.mDoor.far,
        };
      } else if (t < T.mWalkAroundStart) {
        const mFace = vecToDir8(info.mDoor.sill.x - info.mDoor.apron.x, info.mDoor.sill.y - info.mDoor.apron.y);
        result.poses.misha = {x: info.mDoor.apron.x, y: info.mDoor.apron.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.mDoor.far};
      } else if (t < T.dOpenStart) {
        const p = walkRoute(info.mAround, (t - T.mWalkAroundStart) / Math.max(0.01, T.dOpenStart - T.mWalkAroundStart));
        result.poses.misha = {...p, phase: "walk", draw: true, tuck: 0, far: false};
      } else if (t < T.walkOutStart) {
        const mFace = vecToDir8(info.dDoor.sill.x - info.mHold.x, info.dDoor.sill.y - info.mHold.y);
        result.poses.misha = {x: info.mHold.x, y: info.mHold.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.dDoor.far};
      } else {
        const r = sat((t - T.walkOutStart) / Math.max(0.01, T.walkOutEnd - T.walkOutStart));
        const p = walkRoute(info.mToStand, r);
        result.poses.misha = {...p, dir: r >= 0.98 ? "down" : p.dir, phase: r < 0.98 ? "walk" : "wait", draw: true, tuck: 0, far: false};
      }

      // Dasha waits inside -> Misha opens her passenger door -> she steps out visibly -> walks side-by-side!
      if (t < T.dStepStart) {
        result.poses.dasha = {x: info.dDoor.sill.x, y: info.dDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.dDoor.far};
      } else if (t < T.dStepEnd) {
        const k = ease(sat((t - T.dStepStart) / Math.max(0.01, T.dStepEnd - T.dStepStart)));
        const dFace = vecToDir8(info.dDoor.apron.x - info.dDoor.sill.x, info.dDoor.apron.y - info.dDoor.sill.y);
        result.poses.dasha = {
          x: info.dDoor.sill.x + (info.dDoor.apron.x - info.dDoor.sill.x) * k,
          y: info.dDoor.sill.y + (info.dDoor.apron.y - info.dDoor.sill.y) * k,
          dir: dFace,
          phase: "door",
          draw: true,
          tuck: (1 - k) * 0.55,
          far: info.dDoor.far,
        };
      } else if (t < T.walkOutStart) {
        const dFace = vecToDir8(info.mHold.x - info.dDoor.apron.x, info.mHold.y - info.dDoor.apron.y);
        result.poses.dasha = {x: info.dDoor.apron.x, y: info.dDoor.apron.y, dir: dFace, phase: "wait", draw: true, tuck: 0, far: info.dDoor.far};
      } else {
        const r = sat((t - T.walkOutStart) / Math.max(0.01, T.walkOutEnd - T.walkOutStart));
        const p = walkRoute(info.dToStand, r);
        result.poses.dasha = {...p, dir: r >= 0.98 ? "down" : p.dir, phase: r < 0.98 ? "walk" : "wait", draw: true, tuck: 0, far: false};
      }
    }
    return result;
  }

  function playTrailCarTransferSfx(ac) {
    if (!ac.audioDone) ac.audioDone = new Set();
    const t = Math.max(0, ac.t - (ac.pullDur || 0));
    const T = ac.transfer.t;
    const cue = (id, when, key, legacy) => {
      if (t < when || ac.audioDone.has(id)) return;
      ac.audioDone.add(id);
      if (Sfx.transport) Sfx.transport(key);
      else if (legacy) Sfx.foley(legacy, 0.13);
    };
    if (!ac.transfer.exiting) {
      cue("dOpen", T.dOpenStart, "car_door_open", "clink");
      if (t >= T.dOpenStart && !ac.audioDone.has("dSpark")) {
        ac.audioDone.add("dSpark");
        setSpeech("Прошу, принцесса — пристёгивайся!", 2.4, "misha", "love");
        state.mapSparks.push({ x: ac.carX, y: ac.carY - 34, vx: 0, vy: -22, col: "#ff4d6d", life: 0.9, heart: true, gravity: 10 });
      }
      cue("dClose", T.dStepEnd, "car_door_close", "punch");
      cue("dBelt", T.dStepEnd + 0.08, "car_belt");
      cue("mOpen", T.mOpenStart, "car_door_open", "clink");
      cue("mClose", T.mStepEnd, "car_door_close", "punch");
      cue("mBelt", T.mStepEnd + 0.08, "car_belt");
    } else {
      cue("mOpen", T.mOpenStart, "car_door_open", "clink");
      cue("mClose", T.mStepEnd, "car_door_close", "punch");
      cue("dOpen", T.dOpenStart, "car_door_open", "clink");
      if (t >= T.dOpenStart && !ac.audioDone.has("dHand")) {
        ac.audioDone.add("dHand");
        setSpeech("Осторожно, подай руку", 2.4, "misha", "love");
      }
      cue("dClose", T.dStepEnd, "car_door_close", "punch");
    }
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
    const heavy = driftAmt > 0.16 || Boolean(braking);
    const now = performance.now() / 1000;
    state.tireTracks = state.tireTracks || [];
    const sampleWheel = (key, w) => {
      const prev = car[key];
      if (!prev) { car[key] = w; return; }
      const dist = Math.hypot(w.x - prev.x, w.y - prev.y);
      if (dist < 3) return;
      car[key] = w;
      if (dist > 64) return;
      // Split long steps across boundaries; a track never borrows the other wheel's material.
      const pieces = Math.max(1, Math.ceil(dist / 4));
      for (let i = 0; i < pieces; i++) {
        const a = i / pieces, b = (i + 1) / pieces;
        const x0 = prev.x + (w.x - prev.x) * a, y0 = prev.y + (w.y - prev.y) * a;
        const x1 = prev.x + (w.x - prev.x) * b, y1 = prev.y + (w.y - prev.y) * b;
        const surf = classifyTireSurface((x0 + x1) * 0.5, (y0 + y1) * 0.5);
        if (!heavy && (surf === "road" || surf === "road_winter")) continue;
        state.tireTracks.push({
          x0, y0, x1, y1, surf, heavy,
          intensity: Math.min(1, heavy ? 0.62 + driftAmt * 0.38 : 0.42),
          born: now,
          life: heavy ? 7.0 : 5.8,
        });
      }
    };
    sampleWheel("lastRearL", wheels.left);
    sampleWheel("lastRearR", wheels.right);
    // Keep room for two independent segments for each former pair.
    if (state.tireTracks.length > 1800) state.tireTracks.splice(0, state.tireTracks.length - 1800);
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

  function drawAllTireTracks(ctx, camX, camY, viewW, viewH) {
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
      if (Math.max(tr.x0, tr.x1) < camX - 6 || Math.min(tr.x0, tr.x1) > camX + viewW + 6
          || Math.max(tr.y0, tr.y1) < camY - 6 || Math.min(tr.y0, tr.y1) > camY + viewH + 6) continue;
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
        drawPixelTrackLine(ctx, tr.x0, tr.y0 + 2, tr.x1, tr.y1 + 2, 2);
      }
      ctx.fillStyle = col;
      drawPixelTrackLine(ctx, tr.x0, tr.y0, tr.x1, tr.y1, w);
    }
  }

  function spawnCarPuffs(x, y, angle, speed, dt, carObj) {
    const ang = typeof angle === "number" ? angle : 0;
    const driftAmt = carObj.driftAmount || 0;
    if (speed < 45 && driftAmt < 0.1) return;
    carObj.exhaustT = (carObj.exhaustT || 0) + dt;
    const interval = driftAmt > 0.22 ? 0.068 : 0.16;
    if (carObj.exhaustT < interval) return;
    carObj.exhaustT = 0;

    const wheels = getCarRearWheels(x, y, ang);
    const bx = -Math.cos(ang);
    const by = -Math.sin(ang);
    const pts = driftAmt > 0.22 ? [wheels.left, wheels.right] : [Math.random() > 0.5 ? wheels.left : wheels.right];
    pts.forEach((w) => {
      const surf = classifyTireSurface(w.x, w.y);
      if (driftAmt <= 0.18 && !(speed > 155 && (surf === "snow" || surf === "dirt" || surf === "grass" || surf === "grass_autumn"))) return;
      const colors = {
        snow: ["rgba(242, 249, 255, 0.78)", "rgba(196, 218, 246, 0.66)"],
        grass: ["rgba(92, 148, 56, 0.62)", "rgba(156, 134, 96, 0.52)"],
        grass_autumn: ["rgba(198, 124, 42, 0.64)", "rgba(156, 118, 78, 0.52)"],
        dirt: ["rgba(178, 139, 94, 0.57)", "rgba(141, 103, 70, 0.52)"],
      };
      const palette = colors[surf] || ["rgba(210, 204, 194, 0.56)", "rgba(176, 170, 162, 0.46)"];
      state.mapSparks.push({
        x: w.x + (Math.random() - 0.5) * 3,
        y: w.y + (Math.random() - 0.5) * 2,
        vx: bx * (18 + speed * 0.07) + (Math.random() - 0.5) * 16,
        vy: by * (10 + speed * 0.05) - 8 - Math.random() * 10,
        col: palette[Math.random() > 0.5 ? 0 : 1],
        life: 0.26 + Math.random() * 0.14,
        gravity: 12,
        size: driftAmt > 0.35 ? 4 : 2,
      });
    });
    if (state.mapSparks.length > 90) state.mapSparks.splice(0, state.mapSparks.length - 90);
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

  function boardingDistance(spot, baseDistance, radius) {
    // Rotated car: include a small interaction patch at its actual safe exit,
    // without enlarging the global range or stealing priority from a closer door.
    const anchor = state.trailCar.boardingAnchor;
    if (!anchor || anchor.carX !== spot.x || anchor.carY !== spot.y) return baseDistance;
    const fromAnchor = Math.hypot(state.player.x - anchor.x, state.player.y - anchor.y);
    return Math.min(baseDistance, radius - 28 + fromAnchor);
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
      setActionLabel(lbl,isWin ? "Ангелы" : "На травку");
    } else if (state.worldPose.kind === "snow_angels") {
      setActionLabel(lbl,"Встать");
    } else if (state.worldPose.kind === "lawn_sit") {
      setActionLabel(lbl,isWin ? "Ангелы" : "Поваляться");
    } else {
      setActionLabel(lbl,"Встать");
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

  const HOUSE_NEIGHBOR_DIALOGUES = {
    "306,465": {
      speaker: "Тётя Люда с 3-го этажа",
      npcPreset: "mama",
      firstLine: "Ой, ребята, из нашей гимназии идёте? Заходите греться, у меня пироги с капустой только из духовки!",
      secondLine: "Из окошка третьего этажа тётя Люда снова приветливо помахала нам рукой.",
    },
    "1520,485": {
      speaker: "Дядя Вася",
      npcPreset: "ded",
      firstLine: "Морозец в Медведево сегодня крепкий! Я с утра крыльцо расчистил, а снег всё равно сыплет.",
      secondLine: "Дядя Вася коротко кивнул нам с крыльца и пошёл заваривать иван-чай.",
    },
    "1390,925": {
      speaker: "Соседка Оксана",
      npcPreset: "olya",
      firstLine: "Смотрите, как у нас под окнами снегири на рябине расселись! Весь двор оживили.",
      secondLine: "За морозным стеклом мелькнула улыбка, и рыжий кот зевнул на подоконнике.",
    },
    "1710,1050": {
      speaker: "Дедушка Геннадий",
      npcPreset: "ded_nikolay",
      firstLine: "До остановки 30-й маршрутки отсюда рукой подать — берегите щёки от ветра, молодёжь!",
      secondLine: "В домофоне тихо пожелали счастливой прогулки и попрощались.",
    },
    "2600,470": {
      speaker: "Бабушка Тамара",
      npcPreset: "babushka",
      firstLine: "Окна распахнула с самого утра — с луга так яблонями и свежей травой тянет!",
      secondLine: "Бабушка Тамара улыбнулась с подоконника и вернулась поливать герань.",
    },
    "3480,480": {
      speaker: "Сосед Андрей",
      npcPreset: "max",
      firstLine: "У нас с пятого этажа весь весенний ручей и мостик как на ладони — красота невероятная!",
      secondLine: "Андрей махнул нам с балкона — сегодня в парке особенно солнечно.",
    },
    "2320,975": {
      speaker: "Хозяйка домика Ирина",
      npcPreset: "marina_blvd",
      firstLine: "Каждый май у нас перед калиткой расцветают тюльпаны. Если по пути — любуйтесь на здоровье!",
      secondLine: "У калитки тихо шелестят тюльпаны, а из окна слышен звон чайных чашек.",
    },
    "3540,1085": {
      speaker: "Сосед Сергей",
      npcPreset: "ilya",
      firstLine: "По вечерам из беседки рядом слышно, как поют соловьи — лучший уголок Йошкар-Олы!",
      secondLine: "В доме спокойно играет тихое радио — не будем отвлекать соседей.",
    },
    "2070,2225": {
      speaker: "Тётя Надя с Бульвара",
      npcPreset: "babushka_galina",
      firstLine: "Ох, как летом на нашем Бульваре 75-летия Победы шумно и весело! Из пекарни прямо к нам ванилью пахнет.",
      secondLine: "Тётя Надя приветливо кивнула нам из тенистого окошка.",
    },
    "3050,2375": {
      speaker: "Сосед Роман",
      npcPreset: "artem",
      firstLine: "После тренировки в «Астроне» люблю пройтись по вечерней аллее — летом тут самый тёплый ветер.",
      secondLine: "Роман показал нам большой палец из-за занавески и пожелал доброго вечера.",
    },
    "1355,1655": {
      speaker: "Соседка Лена",
      npcPreset: "ksyusha_coffee",
      firstLine: "Осенью у нас во дворе золотой ковёр из кленовых листьев. Заглядывайте в кофейню напротив за рафом!",
      secondLine: "В окне на втором этаже уютно горит настольная лампа — всё спокойно.",
    },
    "470,2245": {
      speaker: "Дядя Митя",
      npcPreset: "ded_petr",
      firstLine: "К вечеру в октябре холодает, зато фонари вдоль аллеи зажигаются так красиво, что уходить не хочется.",
      secondLine: "Дядя Митя тепло помахал нам в окошко и поправил занавеску.",
    },
    "1560,2255": {
      speaker: "Соседка Светлана",
      npcPreset: "sonya",
      firstLine: "Я сегодня шарлотку с антоновкой испекла — на весь переулок яблоками и корицей пахнет!",
      secondLine: "Из приоткрытой форточки всё ещё тянет тёплым запахом яблочного пирога.",
    },
    "1755,2245": {
      speaker: "Сосед Паша",
      npcPreset: "pavel_coffee",
      firstLine: "Хорошо здесь жить: шаг на запад — осенние фонари, шаг на восток — уже летний бульвар!",
      secondLine: "На крыльце красного домика спокойно — Паша уже пожелал нам хорошей дороги.",
    },
    "370,1655": {
      speaker: "Бабушка Зина с Кирова",
      npcPreset: "babushka_nina",
      firstLine: "На улице Кирова осенью так тихо и душевно… Приятно видеть вас вдвоём, гуляйте подольше!",
      secondLine: "Бабушка Зина улыбнулась нам из окна первого этажа и кивнула на прощание.",
    },
  };
  const HOUSE_NEIGHBOR_FALLBACK = [
    {
      speaker: "Соседка Марина",
      npcPreset: "babushka_nina",
      firstLine: "В нашем квартале сегодня удивительно уютно — хорошей вам прогулки, ребята!",
      secondLine: "Из окна дома нам ещё раз тепло кивнули на прощание.",
    },
    {
      speaker: "Сосед Виктор",
      npcPreset: "ded_petr",
      firstLine: "Хорошая погода для прогулки по Йошкар-Оле! Заглядывайте ещё.",
      secondLine: "У подъезда тихо — соседи уже вернулись к домашним делам.",
    },
  ];
  function getHouseNeighborEntry(spot) {
    const key = `${Math.round(spot.x)},${Math.round(spot.y)}`;
    if (HOUSE_NEIGHBOR_DIALOGUES[key]) return { key, ...HOUSE_NEIGHBOR_DIALOGUES[key] };
    const idx = Math.abs(Math.round(spot.x * 3 + spot.y * 7)) % HOUSE_NEIGHBOR_FALLBACK.length;
    return { key, ...HOUSE_NEIGHBOR_FALLBACK[idx] };
  }
  function getTalkedHouseSet() {
    if (!Array.isArray(state.story.talkedHouses)) state.story.talkedHouses = [];
    return new Set(state.story.talkedHouses);
  }
  function getTalkedNpcSet() {
    if (!Array.isArray(state.story.talkedNpcs)) state.story.talkedNpcs = [];
    return new Set(state.story.talkedNpcs);
  }

  function activateWorldInteract(spot) {
    if (!spot || state.dialogueSeq || state.dialogue.active || isInteractOnCooldown()) return;
    const p = state.player, approachX = spot.approachX ?? spot.doorX;
    const dist = Math.hypot(p.x - approachX, p.y - spot.doorY);
    if (dist > 34) {
      walkOpenWorldTo(approachX, spot.doorY);
      // This approach was explicitly requested on the focused action, not via a waypoint.
      if (state.trail.targetX != null) state.trail.pendingSpot = spot;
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
      state.worldPose = { kind: "bench_sit", x: spot.seatX, y: spot.seatY, subKind: ik, sortY:spot.sortY, stage: 0, t: 0 };
      Sfx.foley("whoosh", 0.11);
      setSpeech(
        ik === "log"
          ? "Присели на тёплое лесное брёвнышко… слышишь, как шумит листва?"
          : touchControls() ? "Ещё одно нажатие — поцелуй. Чтобы встать, сдвинь джойстик."
          : "Присели отдохнуть вдвоём на лавочку (нажми E ещё раз - поцеловаться, стрелки - встать)",
        4.2, "dasha", "love", {controlHint: ik === "bench"}
      );
      updateLawnButtonLabel();
    } else if (ik === "pergola" || ik === "playground") {
      state.worldPose = { kind: "swing_sit", x: spot.seatX, y: spot.seatY, subKind: ik, seatScale: spot.seatScale, sortY: spot.sortY, t: 0 };
      Sfx.foley("whoosh", 0.13);
      setSpeech("Качаемся вдвоём! Выше-выше!", 3.8, "dasha", "love");
      updateLawnButtonLabel();
    } else if (ik === "gazebo") {
      state.worldPose = { kind: "gazebo_dance", x: spot.seatX, y: spot.seatY, t: 0 };
      playSfx("ach");
      setSpeech("Медленный танец вдвоём под тёплым фонариком беседки…", 4.2, "misha", "love");
      updateLawnButtonLabel();
    } else if (ik === "fountain") {
      Sfx.play("action_coins", 0.20);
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
        { x: 3545, y: 1874, name: "Фитнес-клуб «Астрон»" },
      ];
      state.busDestIdx = (state.busDestIdx + 1) % stops.length;
      const dst = stops[state.busDestIdx];
      if (Math.hypot(p.x - dst.x, p.y - dst.y) < 180) {
        state.busDestIdx = (state.busDestIdx + 1) % stops.length;
      }
      const targetStop = stops[state.busDestIdx];
      startTrailBusBoarding(spot, targetStop);
    } else if (ik === "doorbell") {
      const entry = getHouseNeighborEntry(spot);
      const talked = getTalkedHouseSet();
      if (!talked.has(entry.key)) {
        talked.add(entry.key);
        state.story.talkedHouses = [...talked];
        saveStory();
        Sfx.play("step_wood", 0.12);
        playDialogueSeq(
          [{ speaker: entry.speaker, npcPreset: entry.npcPreset, who: "npc", text: entry.firstLine, expr: "happy", timer: 4.4 }],
          null,
          conversationShot(spot)
        );
      } else {
        playSfx("click");
        setSpeech(entry.secondLine, 2.6, "misha", "happy");
      }
      setInteractCooldown(480);
    }
  }

  function startTrailBusBoarding(spot, destination) {
    if (state.actionCutscene || state.transitioning || state.player.y < spot.boardY + 12) return;
    clearInputs();
    state.emote = null;
    state.worldPose = null;
    state.player.path = [];
    state.player.target = null;
    state.trail.route = [];
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    state.trail.pendingSit = null;
    state.actionCutscene = {
      kind: "bus_board", t: 0, dur: 1.65,
      startX: state.player.x, startY: state.player.y,
      standX: spot.doorX, standY: spot.doorY,
      doorX: spot.boardX, doorY: spot.boardY, destination,
    };
  }

  function getTrailBusBoardPose(ac) {
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const pose = (side, enterAt) => {
      const walk = clamp01(ac.t / 0.56);
      const step = clamp01((ac.t - enterAt) / 0.38);
      const wx = ac.startX + side + (ac.standX - ac.startX) * walk;
      const wy = ac.startY + (ac.standY - ac.startY) * walk;
      return {
        x: wx + (ac.doorX - wx) * step,
        y: wy + (ac.doorY - wy) * step,
        alpha: clamp01((1 - step) / 0.34),
        walking: walk < 1 || (step > 0 && step < 1),
      };
    };
    const dasha = pose(-16, 0.56), misha = pose(16, 0.95);
    return {
      dasha, misha,
      hasDasha: dasha.alpha === 0,
      hasMisha: misha.alpha === 0,
      doorOpen: Math.min(clamp01((ac.t - 0.18) / 0.22), clamp01((1.58 - ac.t) / 0.22)),
    };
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
      const parkAngle = needPullUp ? (sideDir === 4 ? Math.PI : 0) : (car.angle || 0);
      const parkDir = needPullUp ? sideDir : ((car.dir8 || 0) % 8);
      const safePark = needPullUp ? pickSafeCarParkSpot(parkX, parkY, parkAngle) : { x: parkX, y: parkY };
      if (!safePark || carHitsAnyObstacle(safePark.x, safePark.y, parkAngle)) {
        setSpeech("Тут машине тесно. Давай выйдем на дорогу!", 2.6, "misha");
        return;
      }
      const transfer = getTrailCarTransferPlan(safePark.x, safePark.y, parkAngle, parkDir, p, false);
      if (!transfer) {
        setSpeech("Дверь загорожена. Подойдём с другой стороны?", 2.6, "misha");
        return;
      }
      car.dir8 = parkDir;
      car.angle = parkAngle;
      car.facingLeft = parkDir >= 3 && parkDir <= 5;
      car.drifting = false;
      car.driftAmount = 0;
      car.lastRearL = null;
      car.lastRearR = null;
      const pullDur = needPullUp ? 0.48 : 0;
      state.actionCutscene = {
        kind: "car_board",
        t: 0,
        pullDur,
        dur: pullDur + transfer.duration,
        fromCarX: needPullUp ? (safePark.x - (sideDir === 4 ? -140 : 140)) : safePark.x,
        fromCarY: safePark.y,
        carX: safePark.x,
        carY: safePark.y,
        sideDir,
        transfer,
        startPX: p.x,
        startPY: p.y,
        openedPassSfx: false,
        closedPassSfx: false,
        openedDrvSfx: false,
      };
      if (needPullUp) playSfx("horn");
    } else {
      const heading = car.angle || 0;
      const dir = (car.dir8 || 0) % 8;
      const sideDir = (dir >= 3 && dir <= 5) ? 4 : 0;
      const {x, y} = state.player;
      // Keep the parked car's exact angle; test that same footprint.
      if (carHitsAnyObstacle(x, y, heading)) {
        setSpeech("Для парковки мало места. Отъедем чуть дальше?", 2.6, "dasha");
        return;
      }
      const transfer = getTrailCarTransferPlan(x, y, heading, dir, null, true);
      if (!transfer) {
        setSpeech("Дверь не открыть. Отъедем чуть дальше?", 2.6, "dasha");
        return;
      }
      car.driving = false;
      car.x = x;
      car.y = y;
      car.boardingAnchor = {carX: x, carY: y, x: transfer.stand.x, y: transfer.stand.y};
      car.vx = 0;
      car.vy = 0;
      car.brake = false;
      Sfx.stopEngine();
      car.facingLeft = dir >= 3 && dir <= 5;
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
        dur: transfer.duration,
        carX: car.x,
        carY: car.y,
        sideDir,
        transfer,
        endX: transfer.stand.x,
        endY: transfer.stand.y,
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
    if (state.trail.waypoint?.delivery || (!forcePin && state.trail.waypoint?.id === "custom")) return;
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
    playSfx("pickup");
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
    state.trail.waypoint = deliveryPins.get(id) || { x, y, label, id: id || "" };
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
  }

  function updateTrailNextButton() {
    const lbl = $("trail-next-label");
    const prevBtn = $("btn-trail-prev");
    if (!lbl || !window.TrailWorld) return;
    const nextBtn = $("btn-trail-next");
    if (nextBtn) nextBtn.classList.remove("hidden");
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
      // The heart in the top toolbar is already the direct action for the finale.
      if (nextBtn) nextBtn.classList.add("hidden");
    }
  }

  function isCollapsibleDiaryMode() {
    return window.innerHeight <= 500 || document.documentElement.classList.contains("force-touch");
  }

  function isDiaryReading() {
    return $("app").classList.contains("is-diary-reading");
  }

  function setDiaryMobileOpen(open) {
    const panel = $("trail-chapters-panel");
    const toggleBtn = $("btn-diary-toggle");
    if (!panel) return;
    const next = Boolean(open) && isCollapsibleDiaryMode();
    const wasOpen = panel.classList.contains("is-diary-open");
    if (next && !wasOpen) clearInputs();
    panel.classList.toggle("is-diary-open", next);
    $("app").classList.toggle("is-diary-reading", next);
    const drawer = $("diary-panel-body");
    if (drawer) {
      if (next) {
        drawer.setAttribute("role", "dialog");
        drawer.setAttribute("aria-modal", "true");
        drawer.setAttribute("aria-label", "Дневник 2026");
        drawer.setAttribute("aria-describedby", "diary-pause-note");
      } else {
        for (const attr of ["role", "aria-modal", "aria-label", "aria-describedby"]) drawer.removeAttribute(attr);
      }
    }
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
        guideEl.textContent = authoredText(nextQ.note);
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
          setDiaryMobileOpen(false);
          if (state.trail.opened.has(i)) {
            openMonthAlbum(i);
            return;
          }
          playSfx("click");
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

  function groupFocus(x, y) {
    return {group:true, x:(state.player.x+x)/2, y:(state.player.y+y)/2-18};
  }
  function challengeChest(spot) {
    const idx=spot.monthIdx;
    if (state.seasonActive || state.dialogueSeq || state.trail.opened.has(idx)) return;
    playDialogueSeq([{who:"dasha", text:"Слышишь, внутри что-то звенит. Давай откроем вместе?", expr:"love", timer:2.5}], () => {
      if (state.screen !== "map" || state.interior || state.trail.opened.has(idx)) return;
      clearInputs();
      state.seasonActive=true;
      Seasons.boss(idx,won=>{
        state.seasonActive=false;
        clearInputs(); setInteractCooldown(550);
        if (!won) return;
        state.trail.opened.add(idx);
        saveTrailState(); renderTrailChaptersUI(true); updateTrailNextButton(); updateQuestPill();
        playSfx("ach");
        openMonthAlbum(idx);
      });
    }, {focus:groupFocus(spot.x,spot.y)});
  }

  function getSideQuestCollectedSet() {
    if (!Array.isArray(state.story.sideItems)) state.story.sideItems = [];
    return new Set(state.story.sideItems);
  }
  function getSideQuestDoneSet() {
    if (!Array.isArray(state.story.sideDone)) state.story.sideDone = [];
    return new Set(state.story.sideDone);
  }
  const deliveryPins = new Map();
  function trackDelivery(q) {
    const id = "delivery-"+q.id;
    const npc = window.TrailWorld?.getWorldNpcs?.().find(n=>n.id===q.npcId);
    if (!npc) return null;
    // Use the same coordinates as the NPC renderer, including sidesteps around
    // the car. A re-pin from the route button must not turn these into a snapshot.
    const wp = {id, label:q.npcName, delivery:true,
      get x() { return npc.cx+(npc.dodgeX||0); },
      get y() { return npc.cy+(npc.dodgeY||0); }};
    deliveryPins.delete(id);
    deliveryPins.set(id,wp);
    return wp;
  }
  function selectDelivery(wp) {
    if (!wp) return;
    if (!state.trail.waypoint?.delivery) state.trail.beforeDelivery = state.trail.waypoint;
    pinWaypoint(wp.x,wp.y,wp.label,wp.id);
  }
  function finishDelivery(q) {
    const id = "delivery-"+q.id;
    deliveryPins.delete(id);
    if (state.trail.waypoint?.id !== id) return;
    const next = Array.from(deliveryPins.values()).pop();
    if (next) { selectDelivery(next); return; }
    const previous = state.trail.beforeDelivery;
    state.trail.beforeDelivery = null;
    state.trail.waypoint = null;
    if (previous?.id === "custom" || previous?.id?.startsWith("chest-")) {
      pinWaypoint(previous.x,previous.y,previous.label,previous.id);
    } else if (state.story.diaryFound) {
      advanceChronologyHint(true);
    } else if (window.TrailWorld?.DIARY_POS) {
      const dp = window.TrailWorld.DIARY_POS;
      pinWaypoint(dp.x,dp.y,"Дневник 2026","story-diary");
    }
  }
  function drawOtherDeliveryPins(ctx, locate) {
    if (!deliveryPins.size) return;
    for (const wp of deliveryPins.values()) {
      if (wp === state.trail.waypoint) continue;
      const pos = locate(wp);
      if (!pos) continue;
      const [x,y,s] = pos;
      ctx.fillStyle = "#342319";
      ctx.fillRect(x-2*s,y-3*s,4*s,4*s);
      ctx.fillRect(x-s,y+s,2*s,s);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(x-s,y-2*s,2*s,3*s);
    }
  }
  function syncSideQuestItemsToWorld() {
    if (window.TrailWorld && typeof window.TrailWorld.setCollectedSideQuestItems === "function") {
      try { window.TrailWorld.setCollectedSideQuestItems([...getSideQuestCollectedSet()]); } catch {}
    }
    // Rebuild pending recipients in pickup order for old and new saves alike.
    const quests = window.TrailWorld?.getSideQuests?.() || [];
    const done = getSideQuestDoneSet();
    let last = null;
    for (const id of getSideQuestCollectedSet()) {
      const q = quests.find(q=>q.itemIds.includes(id));
      if (q && !done.has(q.id)) last = trackDelivery(q);
    }
    selectDelivery(last);
  }
  function findSideQuestById(qid) {
    if (!qid || !window.TrailWorld || typeof window.TrailWorld.getSideQuests !== "function") return null;
    return window.TrailWorld.getSideQuests().find((q) => q.id === qid) || null;
  }
  function collectWorldSideQuestItem(item) {
    if (!item || !item.id) return;
    const collected = getSideQuestCollectedSet();
    if (collected.has(item.id)) return;
    collected.add(item.id);
    state.story.sideItems = [...collected];
    saveStory();
    if (window.TrailWorld && typeof window.TrailWorld.collectSideQuestItem === "function") {
      try { window.TrailWorld.collectSideQuestItem(item.id); } catch {}
    }
    playSfx("pickup");
    for (let k = 0; k < 12; k++) {
      const a = (Math.PI * 2 * k) / 12;
      state.mapSparks.push({
        x: item.x,
        y: item.y - 10,
        vx: Math.cos(a) * (28 + Math.random() * 26),
        vy: Math.sin(a) * 24 - 28,
        col: k % 2 ? "#ffe066" : "#ff8fab",
        life: 0.9,
        heart: k % 3 === 0,
        gravity: 30,
      });
    }
    const q = findSideQuestById(item.questId);
    if (q) {
      const have = (q.itemIds || []).filter((id) => collected.has(id)).length;
      const need = q.need || (q.itemIds ? q.itemIds.length : 1);
      const hints = {
        sq_glasses: "Очки нашлись! Отнеси их дедушке Николаю.",
        sq_croissant: "Круассан готов! Отнеси его бабушке Нине.",
        sq_water: "Вода нашлась! Отнеси бутылку спортсменке Полине.",
        sq_maple_leaves: have >= need ? "Все три листа собраны! Отнеси их художнице Алине." :
          `Лист для художницы Алины: ${have} из ${need}. Осталось найти ${need-have}.`
      };
      if (!getSideQuestDoneSet().has(q.id)) selectDelivery(trackDelivery(q));
      setSpeech(hints[q.id] || `${item.label || q.title}. Получатель: ${q.npcName}.`,4.2,"dasha","happy");
    } else {
      setSpeech(`Нашли: ${item.label || "вещь"}!`, 3.2, "dasha", "happy");
    }
    setInteractCooldown(360);
  }
  function npcPoint(npc) {
    return {x:(npc.cx ?? npc.x)+(npc.dodgeX||0), y:(npc.cy ?? npc.y)+(npc.dodgeY||0)};
  }
  function faceCardinal(dx, dy, fallback = "down") {
    if (!dx && !dy) return fallback;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
  }
  function conversationShot(point, npc = null) {
    const {x,y} = point, p = state.player;
    const dx = x - p.x, dy = y - p.y;
    p.dir = faceCardinal(dx, dy, p.dir);
    p.facingLeft = isLeftDir(p.dir);
    p.walkTimer = 0;
    if (npc) {
      npc.dir = faceCardinal(-dx, -dy, {up:"down",down:"up",left:"right",right:"left"}[p.dir]);
      npc.frame = 0;
    }
    const focus = {...groupFocus(x,y), talkAt:{x,y}, npc};
    if (npc?.fixed && state.interior?.landmark === "gym") {
      // The room owns five composite exercise poses, separate from walking NPCs.
      // Replace only the speaker for the duration of this shot.
      const room = state.interior.room;
      const slot = ["artem","vika","denis","polina","katya"].indexOf(npc.preset);
      if (slot !== -1) {
        const view = Object.create(room);
        const idle = (ctx, footY=y, mirror=false) => {
          const dir = mirror ? ({up:"down",down:"up"}[npc.dir] || npc.dir) : npc.dir;
          window.PixelSprites.drawNpcCharacter(ctx,npc.preset,x,footY,2,0,"gym",dir,{noShadow:mirror});
        };
        view.pushGymNpcObjects = function(list,t) {
          const poses = [];
          room.pushGymNpcObjects.call(this,poses,t);
          if (poses[slot]) poses[slot] = {y:poses[slot].y, draw:c=>idle(c)};
          list.push(...poses);
        };
        if (npc.preset === "katya") view.drawStudioAthlete = (c,t,mirrorY) =>
          idle(c,Number.isFinite(mirrorY) ? mirrorY : y,Number.isFinite(mirrorY));
        focus.roomView = view;
      }
    }
    return {focus};
  }
  function counterShot(role) {
    const pos = drawnActors["counter_"+role] || drawnActors.cashier || state.nearSpot;
    return conversationShot(pos || state.player);
  }
  function advancePatrols(dt) {
    const focus=state.dialogueSeq?.focus;
    if (focus?.group && !focus.talkAt) return; // Other staged group scenes hold the whole set.
    const n=focus?.npc, pause=n?.pause, hold=Number.isFinite(pause);
    const dodgeX=n?.dodgeX, dodgeY=n?.dodgeY;
    if (hold) n.pause=Infinity;
    try {
      if (state.interior) window.PixelInteriors?.updateRoomNpcs?.(state.interior.landmark,dt);
      else window.TrailWorld?.updateNpcs?.(dt,state.player,state.trailCar);
    } finally {
      if (hold) {
        n.pause=pause; n.frame=0;
        if (dodgeX!==undefined) n.dodgeX=dodgeX;
        if (dodgeY!==undefined) n.dodgeY=dodgeY;
      }
    }
  }
  function canStartQuestEncounter() {
    return state.screen === "map" && !studioStage && !isDiaryReading() && !isAnyModalOpen() && !isSoundSettingsPanelOpen()
      && !rotationPaused && !document.hidden && !state.transitioning && !state.dialogue.active && !state.dialogueSeq
      && !state.overlayActive && !state.cinematic && !state.actionCutscene && !state.storyCutscene && !state.trail.bannerActive
      && !state.schoolQuest && !state.yardQuest && !state.gymLive && !state.seasonActive && !state.worldPose && !state.car && !state.swing
      && !state.trailCar.driving && !isInteractOnCooldown();
  }
  function maybeStartQuestNpc(spot) {
    if (!spot?.npc?.sideQuestId || !canStartQuestEncounter()) return false;
    const npc=spot.npc, q=findSideQuestById(npc.sideQuestId);
    if (!q || getSideQuestDoneSet().has(q.id)) return false;
    const pos=npcPoint(npc);
    if (Math.hypot(pos.x-state.player.x,pos.y-state.player.y)>40) return false;
    const collected=getSideQuestCollectedSet();
    const ready=(q.itemIds||[]).filter(id=>collected.has(id)).length >= (q.need || q.itemIds?.length || 1);
    // Only the introduction and completed hand-in interrupt a walk, once each.
    if (!ready && state.story.sideMet?.includes(q.id)) return false;
    handleNpcConversation(npc); return true;
  }
  function handleNpcConversation(npc) {
    if (!npc || state.dialogueSeq || state.dialogue.active || isInteractOnCooldown()) return;
    playSfx("click");
    const q = npc.sideQuestId ? findSideQuestById(npc.sideQuestId) : null;
    const npcKey = npc.id || npc.name || "npc";
    const npcMeta = { actor: npc, speaker: npc.name || "Житель города", npcPreset: npc.preset || npc.look || npc.sprite };
    const say = (text, timer, expr) => {
      playDialogueSeq([{ ...npcMeta, who: "npc", text, timer, expr }], null, conversationShot(npcPoint(npc), npc));
    };
    const sayBrief = (text, timer = 2.8, expr = "happy") => {
      setSpeech(text, timer, "npc", expr, npcMeta);
    };
    const talkedNpcs = getTalkedNpcSet();
    const wasQuestMet = Boolean(q && state.story.sideMet?.includes(q.id));
    const questWasOpen = q && !getSideQuestDoneSet().has(q.id);
    if (questWasOpen && !wasQuestMet) {
      (state.story.sideMet ||= []).push(q.id);
      saveStory();
    }
    if (q) {
      const collected = getSideQuestCollectedSet();
      const done = getSideQuestDoneSet();
      const have = (q.itemIds || []).filter((id) => collected.has(id)).length;
      const need = q.need || (q.itemIds ? q.itemIds.length : 1);
      const lines = npc.sideQuestLines || {};
      if (done.has(q.id)) {
        const doneKey = `${npcKey}:done`;
        if (!talkedNpcs.has(doneKey)) {
          talkedNpcs.add(doneKey);
          state.story.talkedNpcs = [...talkedNpcs];
          saveStory();
          say(lines.done || nextNpcQuote(npc), 4.2, "happy");
        } else {
          sayBrief("Удачи вам на прогулке, ребята!", 2.4, "happy");
        }
        setInteractCooldown(480);
        return;
      }
      if (have >= need) {
        done.add(q.id);
        state.story.sideDone = [...done];
        finishDelivery(q);
        saveStory();
        playSfx("ach");
        unlockAchievement(`sq_${q.id}`, q.rewardText || q.title || "Доброе дело");
        for (let k = 0; k < 16; k++) {
          state.mapSparks.push({
            x: (npc.cx ?? state.player.x) + (Math.random() - 0.5) * 28,
            y: (npc.cy ?? state.player.y) - 34,
            vx: (Math.random() - 0.5) * 44,
            vy: -26 - Math.random() * 28,
            col: k % 2 ? "#ffe066" : "#ff6b8b",
            life: 1.0,
            heart: k % 2 === 0,
            gravity: 34,
          });
        }
        const thank = lines.ready || q.thanksLine || "Спасибо вам огромное, ребятки!";
        say(thank, 4.6, "love");
        setInteractCooldown(480);
        return;
      }
      if (have > 0 || wasQuestMet) {
        const waitLine = lines.waiting || `${q.hint || q.title} (${have}/${need})`;
        sayBrief(waitLine, 3.2, "happy");
        setInteractCooldown(480);
        return;
      }
      if (lines.ask) {
        say(lines.ask, 4.6, "happy");
        setInteractCooldown(480);
        return;
      }
    }
    const quotes = Array.isArray(npc.quotes) && npc.quotes.length
      ? npc.quotes
      : (npc.quote ? [npc.quote] : ["Хорошего вам дня, ребята!"]);
    if (!talkedNpcs.has(npcKey)) {
      talkedNpcs.add(npcKey);
      state.story.talkedNpcs = [...talkedNpcs];
      saveStory();
      npcQuoteIdx.set(npcKey, 1);
      say(quotes[0], 4.2, "happy");
    } else {
      const seenIdx = npcQuoteIdx.get(npcKey) ?? 1;
      if (seenIdx < quotes.length) {
        npcQuoteIdx.set(npcKey, seenIdx + 1);
        sayBrief(quotes[seenIdx], 3.0, "happy");
      } else {
        sayBrief("Ещё увидимся в городе, хорошей прогулки!", 2.4, "happy");
      }
    }
    setInteractCooldown(480);
  }
  function manualQuestObjects(TW, activeId) {
    const st=state.story;
    if (activeId === "q-flowers") return (TW.storyPoints.flowers||[]).filter(fl=>!st.flowers.includes(fl.id)).map((fl)=>({
      ...fl, id:"flower-"+fl.id, source:fl, kind:"quest_flower", label:"Цветок "+(fl.colorIdx+1)+"/3", actionText:"Сорвать", radius:48
    }));
    if (activeId === "q-autumn" && st.sep) return (TW.storyPoints.octLamps||[]).filter(lm=>!st.octLamps.includes(lm.idx)).map(lm=>({
      ...lm,id:"lamp-"+lm.idx,source:lm,kind:"quest_lamp",label:"Фонарь "+(lm.idx+1)+"/4",actionText:"Зажечь",radius:62
    }));
    return [];
  }
  function useQuestObject(spot) {
    const TW=window.TrailWorld, p=state.player;
    if (spot.kind==="quest_flower" && getActiveQuestId()==="q-flowers" && !state.story.flowers.includes(spot.source.id)) {
      const fl=spot.source;
      state.story.flowers.push(fl.id);
      saveStory();
      playSfx("click");
      advanceChronologyHint(true);
      if (state.story.flowers.length >= 3) {
        const giveBouquet = () => playDialogueSeq([
          { who: "misha", text: "Этот букетик — тебе, Даш", expr: "love" },
          { who: "dasha", text: "Миш, они такие нежные… спасибо!", expr: "love" },
        ], () => {
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          updateQuestPill();
        });
        const quiet = shotMotion.matches;
        startCinematic({
          id: "story_spring_bouquet", caption: "Три цветка для Даши",
          choreo: quiet ? "still" : "petals", dur: quiet ? 1.45 : 2.05,
          keyframes: quiet ? [{t: 0, fx: p.x, fy: p.y, z: 1}] : [
            {t: 0, fx: fl.x, fy: fl.y - 10, z: 1.08},
            {t: .52, fx: p.x, fy: p.y - 22, z: 1.24},
            {t: 1, fx: p.x, fy: p.y - 12, z: 1.05},
          ], onDone: giveBouquet,
        });
      } else {
        setSpeech(`Цветы для тебя: ${state.story.flowers.length}/3`, 2.4, "misha", "happy");
      }
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      updateQuestPill();
    } else if (spot.kind==="quest_lamp" && getActiveQuestId()==="q-autumn" && state.story.sep && !state.story.octLamps.includes(spot.source.idx)) {
      const lm=spot.source;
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
  function openTrailSpot(spot) {
    if (!spot || state.trail.bannerActive || state.overlayActive || state.actionCutscene || (state.dialogue.active && spot.kind !== "trail_car") || state.dialogueSeq || isInteractOnCooldown()) return;
    if (spot.kind === "trail_car") {
      toggleTrailCar();
      return;
    }
    if (state.storyCutscene) return;
    if (state.trailCar.driving && !["chest", "memory", "finale"].includes(spot.kind)) {
      setSpeech("Давай припаркуемся и выйдем из машины.", 2.4, "dasha");
      return;
    }
    if (spot.kind === "quest_flower" || spot.kind === "quest_lamp") return useQuestObject(spot);
    if (spot.kind === "chest") {
      const idx = spot.monthIdx;
      if (!state.trail.opened.has(idx)) {
        if (Seasons.has(idx)) return challengeChest(spot);
        Sfx.play("step_wood", 0.10);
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
          const sit = () => {
            if (s.july !== 2) return;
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
          };
          if (Math.hypot(state.player.x-pt.x,state.player.y-pt.y)<56) sit();
          else walkToBenchThenSit(spot,pt,sit);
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
    } else if (spot.kind === "side_quest_item" && spot.item) {
      collectWorldSideQuestItem(spot.item);
    } else if (spot.kind === "npc_chat" && spot.npc) {
      handleNpcConversation(spot.npc);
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
      // Let the door finish opening, then hold both actors at the threshold.
      const door = state.actionCutscene;
      if (door?.kind === "door_enter" && door.openedSfx) door.t = Math.min(0.76, door.t + dt);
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
      if (ac.kind === "bus_board") {
        // The sliding leaf starts at .18, closes from 1.36 to 1.58.
        // The closing sample enters 145 ms into the recording, putting its latch on the final contact.
        if (ac.t >= 0.18 && !ac.openedSfx) {
          ac.openedSfx = true;
          Sfx.transport("bus_door_open");
        }
        if (ac.t >= 0.96 && !ac.validatorSfx) {
          ac.validatorSfx = true;
          Sfx.transport("bus_signal");
        }
        if (ac.t >= 1.36 && !ac.closedSfx) {
          ac.closedSfx = true;
          Sfx.transport("bus_door_close");
        }
        if (ac.t >= ac.dur && !ac.departing) {
          ac.departing = true;
          Sfx.transport("bus_pullaway");
          runSceneTransition(() => {
            if (state.actionCutscene !== ac) return;
            state.actionCutscene = null;
            state.trail.x = ac.destination.x;
            state.trail.y = ac.destination.y;
            syncPlayerToTrail();
            state.player.dir = "down";
            state.player.frame = 0;
            saveTrailState();
            setSpeech(`Доехали вдвоём на маршрутке №30: ${ac.destination.name}!`, 4.0, "dasha", "love");
            updateQuestPill();
          });
        }
        return;
      }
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
          if (ac.transfer) playTrailCarTransferSfx(ac);
          if (!ac.transfer && bt >= 0.52 && !ac.openedPassSfx) {
            ac.openedPassSfx = true;
            Sfx.transport("car_door_open");
            setSpeech("Прошу, принцесса - пристёгивайся!", 2.4, "misha", "love");
            state.mapSparks.push({ x: ac.carX, y: ac.carY - 34, vx: 0, vy: -22, col: "#ff4d6d", life: 0.9, heart: true, gravity: 10 });
          }
          if (!ac.transfer && bt >= 1.27 && !ac.closedPassSfx) {
            ac.closedPassSfx = true;
            Sfx.transport("car_door_close");
          }
          if (!ac.transfer && bt >= 1.43 && !ac.beltPassSfx) {
            ac.beltPassSfx = true;
            Sfx.transport("car_belt");
          }
          if (!ac.transfer && bt >= 2.12 && !ac.openedDrvSfx) {
            ac.openedDrvSfx = true;
            Sfx.transport("car_door_open");
          }
          if (!ac.transfer && bt >= 2.32 && !ac.closedDrvSfx) {
            ac.closedDrvSfx = true;
            Sfx.transport("car_door_close");
          }
          if (!ac.transfer && bt >= 2.49 && !ac.beltDrvSfx) {
            ac.beltDrvSfx = true;
            Sfx.transport("car_belt");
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
        if (ac.transfer) playTrailCarTransferSfx(ac);
        if (ac.t >= 0.55 && !ac.openedSfx) {
          ac.openedSfx = true;
          if (!ac.transfer) Sfx.transport("car_door_open");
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
          if (!ac.transfer) Sfx.transport("car_door_close");
          updateTrailNextButton();
          updateQuestPill();
        }
        return;
      }
      if (ac.kind === "door_enter") {
        ac.t = Math.min(ac.t, ac.dur);
        if (ac.t >= 0.42 && !ac.openedSfx) {
          ac.openedSfx = true;
          Sfx.transport("room_door_open");
          const lines = [{who:ac.lineWho,text:ac.lineText,expr:"love",timer:3.4}];
          if (ac.summerIntro) lines.unshift({who:"dasha",text:"Жарко… заглянем в 9-этажное К&Б за газявой?",expr:"happy",timer:3});
          playDialogueSeq(lines, null, {
            readingHold: true, focus: { x: ac.doorX, y: ac.doorY - 12, z: 1, zTouch: 1 },
          });
        }
        p.x = ac.doorX;
        p.y = ac.doorY;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur && !ac.entering) {
          // Keep the action locked until the fade swaps scenes (even on double tap).
          ac.entering = true;
          enterInteriorImmediate(ac.spot, { doorAction: ac });
        }
        return;
      }
      if (ac.kind === "door_exit_out") {
        const k = Math.min(1, ac.t / Math.max(0.01, ac.dur));
        if (k >= 0.80 && !ac.closedSfx) {
          ac.closedSfx = true;
          Sfx.transport("room_door_close");
        }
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
      if (ac.kind === "umbrella_open") {
        // Короткая уютная мини-катсцена: Миша достаёт сложенный зонт (0.45..0.92), раскрывает его (0.92..1.38), Даша прижимается ближе!
        p.vx = 0;
        p.vy = 0;
        p.frame = 0;
        if (hasMoveInput && ac.t > 0.75) {
          trailRain.open = 1;
          trailRain.cutsceneDrivingOpen = false;
          state.actionCutscene = null;
          return;
        }
        if (ac.t < 0.45) {
          trailRain.open = 0;
          ac.dropTimer = (ac.dropTimer || 0) + dt;
          if (ac.dropTimer >= 0.14) {
            ac.dropTimer = 0;
            state.mapSparks.push({
              x: p.x + (Math.random() - 0.5) * 34,
              y: p.y - 44 - Math.random() * 10,
              vx: -14 + (Math.random() - 0.5) * 14,
              vy: 28 + Math.random() * 18,
              col: "#d8f0fa",
              size: 2,
              life: 0.35,
              gravity: 80,
            });
          }
        } else if (ac.t < 0.92) {
          if (!ac.reachSfx) {
            ac.reachSfx = true;
            Sfx.foley("action_fabric", 0.14);
            setSpeech("Секунду — иди под зонтик!", 2.0, "misha", "love");
          }
          const k = (ac.t - 0.45) / 0.47;
          trailRain.open = 0.04 + 0.30 * k;
        } else if (ac.t < 1.38) {
          if (!ac.openSfx) {
            ac.openSfx = true;
            Sfx.foley("whoosh", 0.18);
            Sfx.foley("action_latch", 0.14);
            for (let s = 0; s < 6; s++) {
              const ang = -Math.PI + (s / 5) * Math.PI;
              state.mapSparks.push({
                x: p.x + Math.cos(ang) * 18,
                y: p.y - 62 + Math.sin(ang) * 6,
                vx: Math.cos(ang) * 44,
                vy: -24 + Math.sin(ang) * 20,
                col: s % 2 ? "#e6f6ff" : "#98cde0",
                size: 2,
                life: 0.42,
                gravity: 110,
              });
            }
          }
          const k = (ac.t - 0.92) / 0.46;
          trailRain.open = 0.34 + 0.66 * k;
        } else {
          trailRain.open = 1;
          if (!ac.heartSpawned) {
            ac.heartSpawned = true;
            state.mapSparks.push({
              x: p.x - 4,
              y: p.y - 72,
              vx: 0,
              vy: -18,
              col: "#ff4d6d",
              life: 0.85,
              heart: true,
              gravity: 8,
            });
          }
        }
        if (ac.t >= ac.dur) {
          trailRain.open = 1;
          trailRain.cutsceneDrivingOpen = false;
          state.actionCutscene = null;
          p.dir = "down";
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
        const pace = walkingSpeed(TRAIL_SPEED);
        const candX = Math.max(minX, Math.min(maxX, oldX + vx * pace * dt));
        const candY = Math.max(minY, Math.min(maxY, oldY + vy * pace * dt));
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
      const step = (driving ? TRAIL_CAR_SPEED * 0.72 : walkingSpeed(TRAIL_SPEED)) * dt;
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
            sit.onSit();
          } else if (arriveSpot && Math.hypot(p.x - (arriveSpot.approachX ?? arriveSpot.doorX), p.y - arriveSpot.doorY) < 34) {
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

    // Arrival only updates navigation. Object actions (including flower/lamp
    // quest items and both types of chest) are dispatched by triggerMapAction.

    const dxw = p.x - oldX;
    const dyw = p.y - oldY;
    const movedDist = Math.hypot(dxw, dyw);
    if (driving) {
      const carSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
      tcar.dir8 = angleToDir8(tcar.angle || 0, tcar.dir8);
      tcar.facingLeft = (tcar.dir8 === 3 || tcar.dir8 === 4 || tcar.dir8 === 5);
      tcar.wheelPhase = (tcar.wheelPhase || 0) + movedDist * 0.14;
      Sfx.setEngineSpeed(Math.min(1, carSpd / Math.max(1, TRAIL_CAR_SPEED)));
      // Smooth engine hum only — action_skid (Kenney scratch_002) removed per @audio audit.
      recordRearTireTracks(p.x, p.y, tcar.angle || 0, carSpd, tcar.driftAmount || 0, tcar.brake, false);
      spawnCarPuffs(p.x, p.y, tcar.angle || 0, carSpd, dt, tcar);
    } else if (tcar.lastRearL) {
      tcar.lastRearL = null;
      tcar.lastRearR = null;
    }
    const isMoving = movedDist > 0.35 * dt * 60;
    if (!isMoving) p.walkTimer = 0;
    if (isMoving || (!driving && vLen > 0.05)) {
      if (vLen > 0.05) {
        p.dir = vecToDir8(vx, vy);
      } else if (isMoving) {
        p.dir = vecToDir8(dxw, dyw);
      }
      p.facingLeft = isLeftDir(p.dir);
      if (isMoving) {
        p.walkTimer += dt;
        const beat=driving ? .12 : walkingBeat();
        if (p.walkTimer >= beat) {
          p.walkTimer %= beat;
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

  let lastSpotList, photoBoardDepths=[];
  function crossingPhotoBoard(spots,x,y) {
    if (lastSpotList!==spots) {lastSpotList=spots; photoBoardDepths=spots.filter(sp=>sp.kind==="memory");}
    return photoBoardDepths.find(sp=>Math.abs(sp.x-x)<61 && Math.abs(sp.y-y)<11);
  }
  function drawTrailMap(ctx, vw, vh, t) {
    if (!window.TrailWorld) return;
    resetDrawnActors();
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
    const frame=mapFrame(ctx.canvas,rawCamX,rawCamY,viewW,viewH);
    const {x:camX,y:camY}=frame;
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
          drawAllTireTracks(c, camX, camY, viewW, viewH);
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
    let parkedCarInfo = null;
    if (!tcar.driving && !isCarCutscene && tcar.s != null) {
      const cp = trailCarPos();
      const parkedDir8 = tcar.dir8 != null ? tcar.dir8 : angleToDir8(tcar.angle || 0);
      const parkedAng = (parkedDir8 * Math.PI) / 4;
      const parkedCarActor = {
        x: cp.x,
        y: getCarSortY(cp.y, parkedAng),
        draw: (c) => {
          const isWin = TW.seasonAt(cp.x, cp.y) === "winter";
          S.drawCar8(c, Math.round(cp.x / 2) * 2, Math.round(cp.y / 2) * 2, 2.4, tcar.col, parkedDir8, {
            snow: isWin, people: false, angle: tcar.angle, t,
          });
        },
      };
      actors.push(parkedCarActor);
      parkedCarInfo = { x: cp.x, y: cp.y, dir8: parkedDir8, actor: parkedCarActor };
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

    const busBoard = ac && ac.kind === "bus_board" ? getTrailBusBoardPose(ac) : null;
    if (busBoard) {
      const season = TW.seasonAt(ac.standX, ac.standY);
      const frame = 1 + (Math.floor(ac.t * 11) % 4);
      for (const who of ["dasha", "misha"]) {
        const p = busBoard[who];
        if (p.alpha <= 0) continue;
        actors.push({
          x: p.x, y: Math.max(ac.doorY + 9, p.y),
          draw: (c) => {
            c.save();
            c.globalAlpha *= p.alpha;
            S.drawCharacter(c, who, p.x - 16, p.y - 46, 2, p.walking ? frame : 0, season, false, "up", {t});
            c.restore();
          },
        });
      }
    } else if (isCarCutscene && ac.transfer) {
      const cx = Math.round(tcar.x / 2) * 2, cy = Math.round(tcar.y / 2) * 2;
      const view = getTrailCarTransferFrame(ac);
      const season = TW.seasonAt(cx, cy);
      const carAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
      const ca = Math.cos(carAng), sa = Math.sin(carAng);
      const carMidY = cy + CAR_CENTER_Y_OFF;
      const sortY = getCarSortY(cy, carAng);
      const both = view.occupants.misha && view.occupants.dasha;
      actors.push({x: cx, y: sortY, draw: (c) => S.drawCar8(c, cx, cy, 2.4, tcar.col, tcar.dir8, {
        people: both, occupants: view.occupants, doors: view.doors, angle: tcar.angle,
        moving: ac.kind === "car_board" && ac.t < (ac.pullDur || 0),
        wheelPhase: tcar.wheelPhase || 0,
        t,
      })});
      const isActorBehindCar = (p) => {
        if (p.phase === "door" || p.phase === "wait") return Boolean(p.far);
        // Walking around the car: compare against the car's exact ground-contact depth line at world X = p.x
        return p.y < getCarDepthLineY(p.x, cx, cy, tcar.dir8 || 0) + 2;
      };
      for (const who of ["misha", "dasha"]) {
        const p = view.poses[who];
        if (!p || !p.draw) continue;
        const wf = p.phase === "walk" || p.phase === "door" ? 1 + (Math.floor(ac.t * 11) % 4) : 0;
        const behind = isActorBehindCar(p);
        // Far door actors sort cleanly BEHIND the car body (so legs tuck behind roof instead of standing on top of it);
        // near/side door actors sort cleanly IN FRONT (so they never vanish underneath the car!).
        const actorSortY = behind ? (sortY - 2) : (sortY + 2);
        const doorInfo = who === "misha" ? ac.transfer.mDoor : ac.transfer.dDoor;
        actors.push({
          x: p.x, y: actorSortY,
          draw: (c) => {
            c.save();
            const tuck = p.phase === "door" ? (p.tuck || 0) : 0;
            const duckY = p.phase === "door" ? Math.round((p.far ? 10 : 5) * tuck) : 0;
            // Smooth fade only as the character finishes sliding into/out of the seat cabin
            if (p.phase === "door" && tuck > 0.32) {
              const fade = Math.max(0.18, 1 - ((tuck - 0.32) / 0.25) * 0.82);
              c.globalAlpha *= fade;
            }
            // For near doors, clip cleanly below the lower door sill while stepping inside so boots enter the cabin
            if (p.phase === "door" && !p.far && tuck > 0.14 && doorInfo && doorInfo.sill) {
              const sillBottom = Math.round(doorInfo.sill.y + 8);
              c.beginPath();
              c.rect(p.x - 28, p.y - 72, 56, Math.max(24, sillBottom - (p.y - 72)));
              c.clip();
            }
            S.drawCharacter(c, who, p.x - 16, p.y - 46 + duckY, 2, wf, season, false, p.dir, {t});
            c.restore();
          },
        });
      }
    } else if (isCarCutscene) {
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
          angle: tcar.angle,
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
        const by = Math.round(cs.y / 2) * 2 - 2;
        if (S.drawSitLieCharacter) {
          S.drawSitLieCharacter(c, "dasha", "sit", bx - 11, by - 4, 2, "summer", t, "right");
          S.drawSitLieCharacter(c, "misha", "sit", bx + 11, by - 4, 2, "summer", t, "left");
        } else {
          S.drawCharacter(c, "dasha", bx - 24, by - 38, 2, 0, "summer", false, "down");
          S.drawCharacter(c, "misha", bx, by - 38, 2, 0, "summer", false, "down");
        }
        reportActor("dasha", bx - 11, by - 4, 52, true);
        reportActor("misha", bx + 11, by - 4, 52, true);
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
      const poseSortY=wp.sortY ?? (by+6);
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
            reportActor("dasha", bx + saOff.dOx * 2, by + saOff.dOy * 2, 34, false);
            reportActor("misha", bx + saOff.mOx * 2, by + saOff.mOy * 2, 34, false);
            S.drawPixelHeart(c, bx - 6, by - 46 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "lawn_sit" || wp.kind === "lawn_lie") {
            const isLie = wp.kind === "lawn_lie";
            if (S.drawPicnicBlanket) S.drawPicnicBlanket(c, bx, by + 2, 2, season, isLie);
            S.drawSitLieCharacter(c, "dasha", isLie ? "lie" : "sit", bx - (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "right");
            S.drawSitLieCharacter(c, "misha", isLie ? "lie" : "sit", bx + (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "left");
            reportActor("dasha", bx - (isLie ? 17 : 12), by + (isLie ? 6 : 2), isLie ? 40 : 52, true);
            reportActor("misha", bx + (isLie ? 17 : 12), by + (isLie ? 6 : 2), isLie ? 40 : 52, true);
            if (!isLie && state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx, by - 8, 2, state.carryingTreat, t);
            }
            S.drawPixelHeart(c, bx - 6, by - (isLie ? 52 : 58) + Math.round(Math.sin(t * 4.2) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "bench_sit") {
            const seatY=wp.subKind==="log" ? by+4 : by;
            drawQuietBenchCouple(c,bx,seatY,season,t,wp);
            const boff = wp.stage === 1 ? 10 : wp.subKind==="log" ? 14 : 12;
            reportActor("dasha", bx - boff, seatY - 4, 52, true);
            reportActor("misha", bx + boff, seatY - 4, 52, true);
            if (state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx - 24, by - 14, 2, state.carryingTreat, t);
            }
            if (!(wp.restBlend > 0)) S.drawPixelHeart(c, bx - 6, by - 62 + Math.round(Math.sin(t * 4.8) * 2), 2, "#ff4d6d", "#ffe07d");
          } else if (wp.kind === "swing_sit") {
            const seatScale=wp.seatScale || 3, motion=S.swingOffset(t);
            const sw=seatScale*motion.x, lift=seatScale*motion.y, off=wp.subKind==="playground"?11:15;
            S.drawSitLieCharacter(c, "dasha", "sit", bx-off+sw, by+lift, 2, season, t, "right");
            S.drawSitLieCharacter(c, "misha", "sit", bx+off+sw, by+lift, 2, season, t, "left");
            reportActor("dasha", bx-off+sw, by+lift, 52, false);
            reportActor("misha", bx+off+sw, by+lift, 52, false);
            S.drawPixelHeart(c, bx - 6 + sw, by - 64 + lift, 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "gazebo_dance") {
            const sway = Math.round(Math.sin(t * 2.6) * 4);
            S.drawCharacter(c, "dasha", bx - 10 + sway - 16, by - 46, 2, 0, season, false, "right", { t });
            S.drawCharacter(c, "misha", bx + 10 + sway - 16, by - 46, 2, 0, season, false, "left", { t });
            reportActor("dasha", bx - 10 + sway, by, 56, true);
            reportActor("misha", bx + 10 + sway, by, 56, true);
            S.drawPixelHeart(c, bx - 6 + sway, by - 62 + Math.round(Math.cos(t * 4) * 2), 2, "#ff4d6d", "#ffe07d");
          }
          if(trailRain.open && wp.kind!=="snow_angels") drawPairUmbrella(c,trailRain.open,t);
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
      const pose=walkingPose(frame,false,t);
      const drawCoupleFn = (c,part=null) => drawPairInFrame(c,t,false,pose,part);
      if (isHdChars) hiResDrawList.push(drawCoupleFn);
      const p = state.player;
      const ax = pose.x, ay = pose.y;
      const anchors = getCoupleWalkingAnchors(ax, ay, false);
      const revealAnchors=!state.cinematic && !state.dialogueSeq
        ? [{x:anchors.dX,y:anchors.dY},{x:anchors.mX,y:anchors.mY}] : null;
      const board=crossingPhotoBoard(TW.spots,ax,ay);
      // New easels expose their physical post-foot plane. Older stands used their
      // origin as the sort key and painted two 2px rows underneath it.
      const nativePlane=Number.isFinite(board?.postFootY);
      const base=nativePlane ? board.postFootY : board ? 2*Math.round(board.y/2)+4 : 0;
      const sortFoot=fy=>!board || nativePlane ? fy : fy<base ? Math.min(fy,board.y-.01) : Math.max(fy,board.y+.01);
      const nearParkedCar = Boolean(
        parkedCarInfo && Math.abs(ax - parkedCarInfo.x) < 126 && Math.abs(ay - (parkedCarInfo.y - 22)) < 104
      );
      let dBehindCar = false, mBehindCar = false, carMidDepthY = 0;
      if (nearParkedCar) {
        dBehindCar = anchors.dY < getCarDepthLineY(anchors.dX, parkedCarInfo.x, parkedCarInfo.y, parkedCarInfo.dir8);
        mBehindCar = anchors.mY < getCarDepthLineY(anchors.mX, parkedCarInfo.x, parkedCarInfo.y, parkedCarInfo.dir8);
        carMidDepthY = getCarDepthLineY(ax, parkedCarInfo.x, parkedCarInfo.y, parkedCarInfo.dir8);
        if (!dBehindCar && !mBehindCar) {
          parkedCarInfo.actor.y = Math.min(carMidDepthY, Math.min(ay, anchors.dY, anchors.mY) - 1);
        } else if (dBehindCar && mBehindCar) {
          parkedCarInfo.actor.y = Math.max(carMidDepthY, Math.max(ay, anchors.dY, anchors.mY) + 2);
        } else {
          parkedCarInfo.actor.y = carMidDepthY;
        }
      }
      if (board && !state.emote && !state.cinematic && !state.dialogueSeq && anchors.mY<base && anchors.dY>=base) {
        actors.push({x:anchors.mX,y:sortFoot(anchors.mY),hiRes:isHdChars,revealAnchors,pixelOffset:pose.offset,draw:c=>drawCoupleFn(c,"misha")});
        actors.push({x:anchors.dX,y:sortFoot(anchors.dY),hiRes:isHdChars,pixelOffset:pose.offset,draw:c=>drawCoupleFn(c,"dasha")});
      } else if (nearParkedCar && !board && !state.emote && !state.cinematic && !state.dialogueSeq && dBehindCar !== mBehindCar) {
        const cySplit = parkedCarInfo.actor.y;
        const mY = mBehindCar ? Math.min(anchors.mY, cySplit - 1) : Math.max(anchors.mY, cySplit + 1);
        const dY = dBehindCar ? Math.min(anchors.dY, cySplit - 1) : Math.max(anchors.dY, cySplit + 1);
        actors.push({x:anchors.mX,y:mY,hiRes:isHdChars,revealAnchors,pixelOffset:pose.offset,draw:c=>drawCoupleFn(c,"misha")});
        actors.push({x:anchors.dX,y:dY,hiRes:isHdChars,pixelOffset:pose.offset,draw:c=>drawCoupleFn(c,"dasha")});
      } else {
        actors.push({x:p.x,y:board ? sortFoot(ay) : p.y+1,hiRes:isHdChars,revealAnchors,pixelOffset:pose.offset,draw:drawCoupleFn});
      }
      if (state.story.bonya && S && S.drawPuppy) {
        const bf = state.bonyaFollow;
        const bx = Math.round((bf.x != null ? bf.x : state.player.x - 34) / 2) * 2;
        const by = Math.round((bf.y != null ? bf.y : state.player.y + 6) / 2) * 2;
        let bonyaSortY = by;
        if (parkedCarInfo && Math.abs(bx - parkedCarInfo.x) < 110 && Math.abs(by - (parkedCarInfo.y - 22)) < 90) {
          const bonyaBehind = by < getCarDepthLineY(bx, parkedCarInfo.x, parkedCarInfo.y, parkedCarInfo.dir8);
          bonyaSortY = bonyaBehind ? Math.min(by, parkedCarInfo.actor.y - 0.5) : Math.max(by, parkedCarInfo.actor.y + 0.5);
        }
        actors.push({
          x: bx,
          y: bonyaSortY,
          draw: (c) => S.drawPuppy(c, bx, by, 2, t, { dir: bf.dir || "left", moving: bf.moving, phase: bf.phase }),
        });
      }
    }

    if (state.dialogue.active) actors.push({x:state.player.x,y:TW.H+99,draw:c=>drawSpeakerCue(c,t)});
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
      collectedSideQuestItems: getSideQuestCollectedSet(),
      nearSideQuestItemId: state.nearSpot && state.nearSpot.kind === "side_quest_item" && state.nearSpot.item ? state.nearSpot.item.id : null,
      isChestLocked: () => false,
      waypoint: state.trail.waypoint,
      openDoor: openDoorInfo,
      busBoard,
      hideNpcs: Boolean(state.cinematic && state.cinematic.hideNpcs),
      frame, scaleX: zx, scaleY: zy, rainLevel:trailRain.level,
      weatherStep: gameSettings.weather === "low" ? 4 : (gameSettings.weather === "medium" ? 2 : 1),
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

    CrispText.begin(frame, viewW, viewH);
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
    const pin=state.trail.waypoint, near=state.nearSpot;
    // The route still exists in the diary/minimap. At the destination its
    // navigation arrow yields to the single, actionable focus arrow.
    const pinAtFocus=pin && near && (pin.id===near.id ||
      Math.hypot(pin.x-(near.doorX ?? near.x),pin.y-(near.doorY ?? near.y))<8 ||
      Math.hypot(pin.x-near.x,pin.y-near.y)<8);
    TW.drawOverlay(ctx, camX, camY, viewW, viewH, t, {
      nearSpotId: state.nearSpot ? state.nearSpot.id : null,
      nextChest: nextChestIdx,
      story: state.story,
      activeQuestId: curActiveQuestId,
      collectedSideQuestItems: getSideQuestCollectedSet(),
      nearSideQuestItemId: state.nearSpot && state.nearSpot.kind === "side_quest_item" && state.nearSpot.item ? state.nearSpot.item.id : null,
      isChestLocked: () => false,
      waypoint: (state.cinematic || !gameSettings.showHints || pinAtFocus) ? null : pin,
      skipCrispText: Boolean(state.cinematic),
      weatherStep: gameSettings.weather === "low" ? 4 : (gameSettings.weather === "medium" ? 2 : 1),
    });
    if (!state.cinematic && gameSettings.showHints && deliveryPins.size) {
      drawOtherDeliveryPins(ctx,wp=>{
        const x=2*Math.round((wp.x-camX)/2), y=2*Math.round((wp.y-camY-66)/2);
        return x>=0 && x<viewW && y>=0 && y<viewH ? [x,y,2] : null;
      });
    }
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
        if (deliveryPins.size) drawOtherDeliveryPins(mctx,wp=>{
          const x=Math.round(wp.x*mini.width/TW.W), y=Math.round(wp.y*mini.height/TW.H);
          return Math.abs(wp.x-state.player.x)*mini.width/TW.W<4 && Math.abs(wp.y-state.player.y)*mini.height/TW.H<4 ? null : [x,y,1];
        });
      }
    }

    if (!cs && !state.cinematic && !tcar.driving && !isCarCutscene && !busBoard && !state.worldPose?.restBlend && gameSettings.showNames) {
      // Белые пиксельные имена «Миша» и «Даша» над парой через CrispText!
      const p = state.player, wp = state.worldPose;
      const nameDepth = wp ? playerSortY : p.y + 1;
      const nameLabel = (x, y, text) => {
        y-=20*smoothCover(trailRain.open);
        if (!TW.isNameOccluded || !TW.isNameOccluded(x, y, nameDepth)) {
          CrispText.label(x, y, text, { color: "#ffffff", size: 12 });
        }
      };
      if (state.emote && S && S.getEmoteCoupleLayout) {
        const bShift = getCoupleBankShift(p.x, p.y);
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
        nameLabel(Math.round(dLx), Math.round(lay.dFootY) - 56, DATA.meta.girlName || "Даша");
        nameLabel(Math.round(mLx), Math.round(lay.mFootY) - 56, DATA.meta.boyName || "Миша");
      } else {
        const d=drawnActors.dasha, m=drawnActors.misha;
        if(d) nameLabel(d.x-5,d.y-(wp ? d.height+5 : 59),DATA.meta.girlName || "Даша");
        if(m) nameLabel(m.x+5,m.y-(wp ? m.height+5 : 63),DATA.meta.boyName || "Миша");
      }
    }
    drawFocusedTarget();
  }

  function setDiaryTab(tab) {
    state.trail.panelTab = tab;
    for (const id of ["quests", "albums"]) {
      const button = $("tab-btn-" + id);
      button.classList.toggle("is-active", tab === id);
      button.setAttribute("aria-selected", String(tab === id));
    }
    renderTrailChaptersUI(true);
  }

  function bindTrailHud() {
    const btnNext = $("btn-trail-next");
    const btnPrev = $("btn-trail-prev");
    const btnFin = $("btn-trail-finale");
    const btnHome = $("btn-trail-home");

    for (const tab of ["quests", "albums"]) {
      $("tab-btn-" + tab).addEventListener("click", () => {
        if (state.trail.panelTab !== tab) playSfx("page");
        setDiaryTab(tab);
      });
    }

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
    if (btnDiaryToggle) {
      btnDiaryToggle.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("page");
        setDiaryMobileOpen(true);
      });
    }
    if (btnDiaryClose) {
      btnDiaryClose.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("back");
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
          pinWaypoint(dp.x, dp.y, "Дневник 2026", "story-diary");
          walkOpenWorldTo(dp.x, dp.y);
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
          pinWaypoint(dp.x, dp.y, "Дневник 2026", "story-diary");
          walkOpenWorldTo(dp.x, dp.y);
          setSpeech("Идём за нашим «Дневником 2026»!", 2.6, "dasha", "love");
          return;
        }
        const qs = getOpenWorldQuests();
        const pin = state.trail.waypoint;
        const nextQ = pin ? qs.find((q) => q.id === pin.id) || pin : qs.find((q) => !q.done);
        if (nextQ) {
          pinWaypoint(nextQ.x, nextQ.y, nextQ.label, nextQ.id);
          walkOpenWorldTo(nextQ.x, nextQ.y);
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

  function mapMenuOpen() {
    return isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen();
  }

  function startMapLoop() {
    if (state.mapAnimId) return;
    const canvas = $("map-canvas");
    const ctx = canvas.getContext("2d");
    const mini = $("minimap-canvas");
    const mctx = mini.getContext("2d");
    let menuPaused = false;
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
        const raster=Math.max(1,Math.min(3,Math.round(cw/vw)));
        canvas.width = vw*raster;
        canvas.height = vh*raster;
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
        // Preserve the FOV and nearest-neighbour art. Only translation needs
        // finer resolution; don't allocate a full 3x-DPR phone framebuffer.
        const raster=Math.max(1,Math.min(4,Math.round(cw/artW)));
        canvas.width = artW*raster;
        canvas.height = artH*raster;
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
      if (rotationPaused || state.seasonActive) {
        if (state.worldPose?.kind === "bench_sit") wakeBench();
        state.mapAnimId = requestAnimationFrame(step);
        return;
      }
      const paused = mapMenuOpen();
      if (paused !== menuPaused) {
        menuPaused = paused;
        if (paused) {
          pauseDialogueReveal();
          Sfx.silenceSpeech();
          Sfx.stopEngine();
        } else resumeDialogueReveal();
      }
      if (!paused) elapsed += dt;

      const vw = state.mapBaseVW || (isInt ? canvas.width : canvas.width * 2);
      const vh = state.mapBaseVH || (isInt ? canvas.height : canvas.height * 2);

      if (!paused) updateDialogue(dt);
      state.camShake = Math.max(0, state.camShake - dt * 28);
      state.damageVignette = Math.max(0, state.damageVignette - dt * 2.4);

      if (paused) {
        // Keep painting for resize/rotation, without advancing driving, fights or dialogue.
      } else if (state.hitstop > 0) {
        state.hitstop -= dt;
      } else if (state.cinematic) {
        updateCinematic(dt);
        if (state.interior && window.PixelInteriors && window.PixelInteriors.updateRoomNpcs) {
          window.PixelInteriors.updateRoomNpcs(state.interior.landmark, dt);
        } else if (!state.interior && window.TrailWorld && window.TrailWorld.updateNpcs) {
          window.TrailWorld.updateNpcs(dt, state.player, state.trailCar);
        }
      } else if (state.interior) {
        advancePatrols(dt);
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
        advancePatrols(dt);
      }
      advanceTrailRain(dt);
      updateMapNatureAmbience();
      syncBenchRest(ts);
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
    if (state.dialogueSeq || state.porchScene || state.overlayActive || (state.schoolQuest && state.schoolQuest.stage !== "boss_fight")) {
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
          p.pendingSpot = null; // Reaching a path's end is not a button press.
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
    const speed = walkingSpeed(235);
    if (len > 0.01) {
      const nx = (dx / len) * speed * dt;
      const ny = (dy / len) * speed * dt;
      const startX = p.x, startY = p.y;

      if (canWalkTo(p.x + nx, p.y)) {
        p.x += nx;
      } else if (Math.abs(nx) > 0.2 && Math.abs(ny) < 0.2) {
        // Плавное проскальзывание в дверные проёмы при ручном управлении!
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + nx, p.y + slide)) {
            p.y += Math.sign(slide) * speed * 0.65 * dt;
            break;
          }
        }
      }

      if (canWalkTo(p.x, p.y + ny)) {
        p.y += ny;
      } else if (Math.abs(ny) > 0.2 && Math.abs(nx) < 0.2) {
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + slide, p.y + ny)) {
            p.x += Math.sign(slide) * speed * 0.65 * dt;
            break;
          }
        }
      }

      const moved = Math.hypot(p.x-startX,p.y-startY) > 21*dt;
      if (!moved && (p.target || (p.path && p.path.length))) {
        p.target = null;
        p.path = [];
        p.pendingSpot = null;
      }

      if (Math.hypot(dx, dy) > 0.1) {
        p.dir = vecToDir8(dx, dy);
        p.facingLeft = isLeftDir(p.dir);
      }
      if (!moved) {
        p.frame = 0;
        p.walkTimer = 0;
      } else p.walkTimer += dt;
      const beat = walkingBeat();
      if (p.walkTimer >= beat) {
        p.walkTimer %= beat;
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
      p.walkTimer = 0;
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
    const allowZoom = Boolean(gameSettings.camZoom);
    const desired = allowZoom
      ? rawDesired
      : { target: 1, fx: rawDesired.isSpeaker && !rawDesired.group ? null : rawDesired.fx, fy: rawDesired.isSpeaker && !rawDesired.group ? null : rawDesired.fy, speed: 6, isSpeaker: Boolean(rawDesired.group) };
    state.camZoom.target = desired.target;
    state.camZoom.focusX = desired.fx;
    state.camZoom.focusY = desired.fy;
    const stepDt = Math.min(0.05, Math.max(0, dt || 0));
    const zEase = 1 - Math.exp(-(desired.speed || 5.2) * stepDt);
    state.camZoom.cur += (desired.target - state.camZoom.cur) * zEase;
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
    const minVW = state.interior ? 240 : 320;
    const minVH = state.interior ? 150 : 180;
    const viewW = z > 1.001 ? Math.max(minVW, Math.min(worldW, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(minVH, Math.min(worldH, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;

    let goalFx = typeof desired.fx === "number" ? desired.fx : state.player.x;
    let goalFy = typeof desired.fy === "number" ? desired.fy : state.player.y;
    // Account for visible subtitle box height so the speaker stays framed cleanly above #rpg-dialogue.
    if (desired.isSpeaker && state.dialogue.active) {
      const dlgEl = $("rpg-dialogue");
      const cvEl = $("map-canvas");
      if (dlgEl && !dlgEl.classList.contains("hidden") && cvEl) {
        const dlgH = dlgEl.getBoundingClientRect().height || 0;
        const cvH = cvEl.getBoundingClientRect().height || window.innerHeight || 390;
        if (dlgH > 12 && cvH > 60) {
          const dlgWorldH = (dlgH / cvH) * viewH;
          goalFy += dlgWorldH * 0.44;
        }
      }
    }
    if (!state.camFocus || !Number.isFinite(state.camFocus.x) || Math.hypot(goalFx - state.camFocus.x, goalFy - state.camFocus.y) > 900) {
      state.camFocus = { x: goalFx, y: goalFy };
    } else {
      const fRate = desired.isSpeaker ? 5.6 : (state.cinematic ? 6.5 : 8.5);
      const fEase = 1 - Math.exp(-fRate * stepDt);
      state.camFocus.x += (goalFx - state.camFocus.x) * fEase;
      state.camFocus.y += (goalFy - state.camFocus.y) * fEase;
    }
    const fx = state.camFocus.x;
    const fy = state.camFocus.y;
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
    const camEase = 1 - Math.exp(-(state.cinematic ? 6.8 : (desired.isSpeaker ? 6.4 : 9.2)) * stepDt);
    state.camera.x += (targetX - state.camera.x) * camEase;
    state.camera.y += (targetY - state.camera.y) * camEase;
    if (viewW < worldW) state.camera.x = Math.max(0, Math.min(worldW - viewW, state.camera.x));
    else state.camera.x = -(viewW - worldW) / 2;
    if (viewH < worldH) state.camera.y = Math.max(0, Math.min(worldH - viewH, state.camera.y));
    else state.camera.y = -(viewH - worldH) / 2;
  }

  // Height from the authored fixture base to the part that accepts the action.
  // Buildings use their door (not the roof of a multi-storey house).
  const fixtureLift={bench:40,log:28,gazebo:126,pergola:91,playground:86,
    fountain:62,snowman:54,flower_bed:27,notice_board:72};
  const focusDate = new Intl.DateTimeFormat("ru", {day:"numeric",month:"long",timeZone:"UTC"});
  function focusedName(sp) {
    if (!sp) return "";
    if (sp.kind === "chest") return (window.Seasons?.has(sp.monthIdx) && !state.trail.opened.has(sp.monthIdx) ? "Испытание: " : "Сундук: ")+sp.label;
    if (state.worldPose?.kind==="bench_sit" && (sp.interactKind==="bench" || sp.interactKind==="log")) return "Поговорить";
    if (sp.interactKind === "doorbell") return "Домофон: "+sp.label;
    if (sp.kind === "memory") {
      const date=sp.mem?.day && Number.isInteger(sp.monthIdx)
        ? focusDate.format(new Date(Date.UTC(DATA.meta.year||2026,sp.monthIdx,sp.mem.day))) : sp.label;
      return (sp.mem?.type==="video"?"Видео: ":"Фото: ")+date;
    }
    if (sp.kind === "npc_chat") return "Поговорить: "+(sp.npc.name || "Житель");
    if (sp.kind === "side_quest_item") return "Взять: "+(sp.item.label || "Находка");
    if (sp.kind === "exit") return "Выйти";
    if (sp.kind === "shop_item" || sp.kind === "shop_pay") return (sp.title || sp.actionText).trim();
    if (sp.isPavilion) return ({coffee_shop:"Зайти за кофе",bakery_shop:"Зайти в пекарню",flower_shop:"Зайти за цветами"})[sp.landmark] || sp.label;
    if (sp.kind === "yard_scenario") return "Дворовое испытание";
    if (sp.kind === "world_pose_stand") return "Встать";
    if (sp.kind === "trail_car") return state.trailCar.driving ? "Выйти из Audi RS" : "Сесть в Audi RS";
    if (sp.kind === "yard_car") return state.car ? "Выйти из машины" : "Сесть в машину";
    return (sp.label || sp.shortLabel || sp.badge || sp.title || sp.actionText || "Действие").trim();
  }
  let focusButton=null, focusGeometry="";
  function hideFocusButton() {
    if(focusButton && !focusButton.hidden) focusButton.hidden=true;
  }
  function drawFocusedTarget() {
    const sp=state.nearSpot;
    if (!sp || state.dialogue.active || state.dialogueSeq || state.cinematic || state.storyCutscene || state.porchScene ||
        state.schoolQuest || state.yardQuest || state.gymLive || isDiaryReading() || isAnyModalOpen()) {
      hideFocusButton(); return;
    }
    let x=sp.x ?? sp.doorX, y=sp.y ?? sp.doorY, dy=fixtureLift[sp.interactKind] || 32;
    if (sp.kind==="memory") {y=sp.postFootY ?? sp.y;dy=Number.isFinite(sp.postFootY)?76:64;}
    else if (sp.kind==="npc_chat") {
      const drawn=drawnActors[`npc:${sp.npc.id}`], p=npcPoint(sp.npc);
      // Room sprites are planted on a two-world-unit grid; outdoor NPCs
      // report the camera-relative pixel actually used for their sprite.
      x=drawn?.x ?? 2*Math.round(p.x/2); y=drawn?.y ?? 2*Math.round(p.y/2); dy=62;
    }
    else if (sp.kind==="building") {const door=resolveBuildingDoorThreshold(sp); x=door.x;y=door.y;dy=54;}
    else if (sp.interactKind==="doorbell") {x=sp.doorX; y=sp.y;dy=58;}
    else if (sp.interactKind==="bus30") {x=sp.boardX ?? sp.doorX;y=sp.boardY ?? sp.doorY;dy=68;}
    else if (sp.kind==="chest") dy=window.Seasons?.has(sp.monthIdx) ? 68 : 48;
    else if (sp.kind==="finale") dy=124;
    else if (sp.kind==="trail_car") dy=54;
    else if (sp.kind==="yard_car") {y=yardCar().y;dy=54;}
    else if (sp.kind==="swing") dy=66;
    else if (sp.kind==="quest_lamp") dy=88;
    else if (sp.kind==="quest_flower" || sp.kind==="side_quest_item") dy=25;
    else if (sp.kind==="minigame" || sp.kind==="yard_scenario") dy=58;
    else if (sp.kind==="world_pose_stand" && state.worldPose) {
      x=state.worldPose.x ?? x; y=state.worldPose.y ?? y; dy=62;
    }
    const label=focusedName(sp), touch=touchControls();
    const box=Number.isFinite(x) && Number.isFinite(y) && CrispText.focus(x,y-dy,(touch?"":"[E] ")+label);
    if (!box || touch || !focusButton) { hideFocusButton(); return; }
    // The existing keyboard/mouse button is just the hit area of the painted
    // label. No second piece of visible UI and no off-screen tab stop.
    const geom=`left:${100*box.left}%;top:${100*box.top}%;width:${100*box.width}%;height:${100*box.height}%`;
    if(focusGeometry!==geom){
      focusButton.style.cssText=geom; focusGeometry=geom;
    }
    const desc=label+" · "+(sp.actionText || "Действие");
    if(focusButton.getAttribute("aria-label")!==desc) focusButton.setAttribute("aria-label",desc);
    focusButton.hidden=false;
  }

  function setActionLabel(el,txt) {
    if(el && el.textContent!==txt) el.textContent=txt;
  }

  function updateProximitySpot() {
    const actionBtn = $("btn-map-action");
    const actionLabel = $("action-label");
    const hasTouch = touchControls();
    $("app").classList.toggle("is-touch-hud", hasTouch);

    if (state.dialogue.active || state.dialogueSeq || state.overlayActive || state.transitioning || isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen()) {
      state.nearSpot = null;
      if (actionLabel && state.dialogue.active) setActionLabel(actionLabel,"Далее");
      actionBtn?.classList.remove("is-ready");
      return;
    }

    if (state.interior) {
      if (state.cinematic || state.schoolQuest || state.yardQuest) {
        state.nearSpot = null;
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
      if (yardChallengeAvailable() && !state.car && !state.swing) {
        const d = Math.hypot(state.player.x - YARD_CHALLENGE.x, state.player.y - YARD_CHALLENGE.y);
        if (d >= YARD_CHALLENGE.radius) state.interior.yardJustLeft = false;
        else if (!state.interior.yardJustLeft && d < bestDist) { best = YARD_CHALLENGE; bestDist = d; }
      }
      if (!state.gymLive && !state.worldPose && window.PixelInteriors?.findNearRoomNpc) {
        const npc = window.PixelInteriors.findNearRoomNpc(state.interior.landmark, state.player.x, state.player.y, false);
        const nd=npc ? Math.hypot(npc.cx-state.player.x,npc.cy-state.player.y) : Infinity;
        if (nd < bestDist) {
          bestDist=nd;
          best = {
            id: `npc_${npc.id}`,
            kind: "npc_chat",
            npc,
            x: npc.cx,
            y: npc.cy,
            badge: npc.name || "РЯДОМ",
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
      if (maybeStartQuestNpc(best)) return;
      state.nearSpot = best;
      if (best) {
        actionBtn.classList.add("is-ready");
        setActionLabel(actionLabel,best.actionText || "ДЕЙСТВИЕ");
        $("gamepad-hint").classList.add("hidden");
      } else {
        actionBtn.classList.remove("is-ready");
        setActionLabel(actionLabel,"ОСМОТРИСЬ");
        $("gamepad-hint").classList.remove("hidden");
      }
      return;
    }

    if (state.bus.active) {
      state.nearSpot = null;
      actionBtn.classList.remove("is-ready");
      setActionLabel(actionLabel,"ЕДЕМ №30");
      return;
    }

    if (window.TrailWorld) {
      if (state.trail.bannerActive || state.overlayActive || state.storyCutscene || state.actionCutscene || state.dialogueSeq || state.cinematic) {
        state.nearSpot = null;
        if (actionBtn) actionBtn.classList.remove("is-ready");
        return;
      }
      updateLawnButtonLabel();
      const TW=window.TrailWorld, st=state.story, activeId=getActiveQuestId(), p=state.player;
      let best=null, bestDist=Infinity;
      const consider=(sp, distance, radius)=>{
        if (distance<radius && distance<bestDist) { best=sp; bestDist=distance; }
      };
      const car=makeTrailCarSpot();
      if (state.trailCar.driving) best=car;
      else {
        consider(car,boardingDistance(car,Math.hypot(p.x-car.x,p.y-(car.y+10)),88),88);
        for (const sp of TW.spots) {
          if (sp.interactKind==="bus30" && p.y < sp.boardY+12) continue;
          if (sp.kind==="story" && (
              sp.storyId==="diary" && st.diaryFound ||
              sp.storyId==="bonya" && (st.bonya || activeId!=="q-bonya") ||
              sp.storyId==="july_bench" && (st.july!==2 || activeId!=="q-kb"))) continue;
          consider(sp,Math.hypot(p.x-(sp.approachX ?? sp.doorX),p.y-sp.doorY),sp.radius || 76);
        }
        for (const sp of manualQuestObjects(TW,activeId)) consider(sp,Math.hypot(p.x-sp.x,p.y-sp.y),sp.radius);
        if (!state.worldPose) {
          const item=TW.findNearSideQuestItem?.(p.x,p.y,getSideQuestCollectedSet());
          if (item) consider({id:"sqi_"+item.id,kind:"side_quest_item",item,x:item.x,y:item.y,doorX:item.x,doorY:item.y,
            label:item.label,place:"Предмет для задания",actionText:"Взять"},Math.hypot(p.x-item.x,p.y-item.y),54);
          const npc=TW.findNearNpc?.(p.x,p.y);
          if (npc) {
            const pos=npcPoint(npc);
            consider({id:"wnpc_"+npc.id,kind:"npc_chat",npc,...pos,doorX:pos.x,doorY:pos.y,label:npc.name,
              place:npc.sideQuestId&&!getSideQuestDoneSet().has(npc.sideQuestId)?"Поговорить о просьбе":"Помахать и поболтать",actionText:"Привет"},
              Math.hypot(p.x-pos.x,p.y-pos.y),50);
          }
        }
      }
      if (maybeStartQuestNpc(best)) return;
      state.nearSpot = best;
      // The contextual touch action already covers the same lawn/snow pose when no other target is near.
      $("trail-quick-poses").classList.toggle("is-same-action", !best);
      if (best) {
        const seated = state.worldPose?.kind === "bench_sit" && (best.interactKind === "bench" || best.interactKind === "log");
        const verb = seated ? "Поговорить" : (best.actionText || "Открыть");
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) setActionLabel(actionLabel,verb);
      } else {
        const isWin = window.TrailWorld.seasonAt(state.player.x, state.player.y) === "winter";
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) {
          setActionLabel(actionLabel,!state.worldPose
            ? (isWin ? "Ангелы" : "На травку")
            : (state.worldPose.kind === "lawn_sit" ? (isWin ? "Ангелы" : "Поваляться") : "Встать"));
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
      actionBtn.classList.add("is-ready");
      setActionLabel(actionLabel,best.actionText || "ВОЙТИ");
      $("gamepad-hint").classList.add("hidden");
    } else {
      actionBtn.classList.remove("is-ready");
      setActionLabel(actionLabel,"ИДИ К МЕТКЕ");
      $("gamepad-hint").classList.remove("hidden");
    }
  }

  function triggerMapAction() {
    if (state.screen !== "map" || state.seasonActive || isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen()) return;
    if (advanceActiveDialogue() || dialogueReleaseGuard()) return;
    try { if (navigator.vibrate) navigator.vibrate(10); } catch {}
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      state.overlaySkipFn();
      return;
    }
    if (state.cinematic || state.porchScene || state.storyCutscene) {
      skipCinematic();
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
    if (state.actionCutscene) {
      if (state.actionCutscene.kind === "umbrella_open") {
        trailRain.open = 1;
        trailRain.cutsceneDrivingOpen = false;
        state.actionCutscene = null;
        state.player.dir = "down";
        state.player.frame = 0;
      }
      return;
    }
    if (isInteractOnCooldown() && !state.gymLive && !state.schoolQuest && !state.yardQuest) return;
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
          Sfx.play("action_bag", 0.23);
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
          Sfx.play("action_coins", 0.23);
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
          updateInteriorHud();
          updateQuestPill();
          setSpeech("Бежим на нашу лавочку на бульваре! ", 4, "dasha", "love");
        }, counterShot("cashier"));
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
        setSpeech("Кофе тебе, смузи мне. Посидим ещё немного? Чтобы встать, начни движение.", 4.2, "dasha", "love");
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
        setSpeech("Танцуем перед зеркалом! Чтобы закончить, просто отойди.", 4.2, "dasha", "love");
      } else if (state.nearSpot.kind === "npc_chat" && state.nearSpot.npc) {
        handleNpcConversation(state.nearSpot.npc);
      } else if (state.nearSpot.kind === "cafe_order") {
        const sh = state.nearSpot.shop;
        playSfx("pickup");
        if (sh === "coffee") {
          state.carryingTreat = "coffee";
          playDialogueSeq([
            { who: "misha", text: "Один ванильный раф для Даши и горячее какао с маршмеллоу!", expr: "happy" },
            ...[window.MDContent?.shopReply?.("barista")].filter(Boolean),
            { who: "dasha", text: "Ммм, стаканчики такие тёплые! Пойдём за столик у окна?", expr: "love" },
          ], null, counterShot("barista"));
        } else if (sh === "bakery") {
          state.carryingTreat = "croissant";
          playDialogueSeq([
            { who: "dasha", text: "Возьмём два горячих круассана и синнабон с корицей!", expr: "love" },
            ...[window.MDContent?.shopReply?.("baker")].filter(Boolean),
            { who: "misha", text: "Свежайшие, прямо тают! Садимся пить чай", expr: "happy" },
          ], null, counterShot("baker"));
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
            ...[window.MDContent?.shopReply?.("florist")].filter(Boolean),
            { who: "dasha", text: "Миша… они невероятно пахнут, спасибо!", expr: "love" },
          ], null, counterShot("florist"));
        }
        updateQuestPill();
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
        const seat = state.nearSpot;
        state.player.target = null;
        state.player.path = [];
        state.worldPose = {
          kind: "indoor_sit",
          x: seat.seatX ?? seat.x,
          y: seat.seatY ?? (seat.y - 12),
          standX: state.player.x,
          standY: state.player.y,
          seatKind: seat.seatKind,
          t: 0,
        };
        document.body.classList.add("world-pose-open");
        state.player.x = state.worldPose.x;
        state.player.y = state.worldPose.y;
        const msg = state.nearSpot.seatKind === "bakery_table"
          ? "Сидим за чайным столиком и кормим друг друга тёплыми круассанами!"
          : (state.nearSpot.seatKind === "flower_bench"
            ? "Сидим вдвоём под цветущей аркой из роз…"
            : "Как хорошо вдвоём у окна. Чтобы встать, начни движение.");
        setSpeech(msg, 4.2, "dasha", "love");
      } else if (state.nearSpot.kind === "flavor") {
        playSfx("blip");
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

    // Rendering never chooses or changes the interaction target. The proximity
    // pass owns the target shared by input, the HUD and the in-world marker.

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
        if (!window.PixelSprites.nanoWorld.lamp(pctx,item.lx,item.ly,true))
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
    // Contact effects belong to the animation frame, not the initial tap.
    if (e.kind !== "bump" && e.kind !== "slap") Sfx.play("action_" + e.kind, 0.18);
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
      Sfx.play("action_slap", 0.13);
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
      Sfx.play("action_bump", 0.15);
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

  const smoothCover=v=>v*v*(3-2*v);
  // Misha pulls out the folded umbrella upright (open 0..0.35), then snaps the ribs
  // open over both heads with a subtle bounce (0.35..1.0) and rain taps on the canopy.
  function drawPairUmbrella(g,open,t) {
    const m=drawnActors.misha,d=drawnActors.dasha;
    if(!m || !d || open<=.005 || Math.hypot(m.x-d.x,m.y-d.y)>74)return;
    const now=typeof t==="number"?t:performance.now()/1000;
    const stowAlpha = open < 0.20 ? smoothCover(open / 0.20) : 1;
    const foldPhase=Math.min(1,open/.36);
    const rise=smoothCover(Math.min(1,open/.62));
    const spreadRaw=Math.max(0,Math.min(1,(open-.32)/.68));
    const spread=smoothCover(spreadRaw);
    const popBounce=spreadRaw>0 && spreadRaw<1 ? Math.sin(spreadRaw*Math.PI)*2 : 0;
    const grid=v=>2*Math.round(v/2), toward=d.x<m.x?-1:1;
    const hx=grid(m.x+toward*(4+5*rise)), hy=grid(m.y-10-16*rise);
    const cx=grid(hx+((m.x+d.x)*.5-hx)*spread);
    const high=Math.min(m.y-m.height,d.y-d.height)-20-popBounce;
    const foldedTop=grid(hy-26*foldPhase);
    const top=grid(foldedTop+(high-foldedTop)*spread);
    const px=(x,y,w,h,ink)=>{g.fillStyle=ink;g.fillRect(cx+x*2,top+y*2,w*2,h*2);};

    g.save();
    g.globalAlpha *= stowAlpha;

    // Shaft from umbrella tip into Misha's raised palm + J-hook wooden handle
    for(let y=top+4;y<=hy+2;y+=2){
      const u=(y-top)/Math.max(2,hy-top),x=grid(cx+(hx-cx)*u);
      g.fillStyle="#554536";g.fillRect(x,y,2,2);
    }
    g.fillStyle="#493b39";g.fillRect(hx-2,hy+2,4,4);
    g.fillStyle="#ba844e";g.fillRect(hx-2,hy+4,3,2);
    g.fillStyle="#59424a";g.fillRect(hx+(toward<0?2:-5),hy+1,4,4);
    g.fillStyle="#e0a182";g.fillRect(hx-2,hy-2,5,4);
    g.fillStyle="#ffcfaa";g.fillRect(hx-2,hy-2,3,2);

    if (spreadRaw <= 0.04) {
      // Clearly recognizable folded vertical umbrella held upright while pulling out or stowing away!
      const hFold=Math.max(3,Math.round(9*foldPhase));
      px(-1,1,3,hFold,"#243e45");
      px(0,1,2,Math.max(2,hFold-1),"#4e8984");
      px(0,1,1,Math.max(1,hFold-2),"#88b5a4");
      if (hFold>=5) px(-1,Math.floor(hFold*0.62),3,1,"#d4ad79"); // strap around folded fabric
      px(0,-1,1,2,"#a89468"); // brass tip
      g.restore();
      return;
    }

    const half=2+Math.round((Math.max(17,Math.abs(m.x-d.x)/4+10)-2)*spread);
    const depth=8+Math.round(2*(1-spread));
    // Hand-plotted canvas ribs. Each cloth panel has a dipped scalloped hem.
    for(let x=-half;x<=half;x++) {
      const n=x/half, a=Math.abs(n);
      const roof=Math.round(depth*(1-Math.sqrt(Math.max(0,1-a*a))));
      const edge=depth+Math.round((1-Math.abs(Math.cos((n+1)*Math.PI*2)))*2*spread);
      px(x,roof,1,edge-roof+1,"#243e45");
      const fill=n<-.47?"#528985":n<.04?"#629c94":n<.56?"#417c79":"#356265";
      if(edge>roof+1)px(x,roof+1,1,edge-roof-1,fill);
      if(a<.88 && n<.57)px(x,roof+1,1,1,n<.06?"#99b8a5":"#77a393");
      if(a<.98)px(x,edge,1,1,"#d4ad79");
    }
    for(const direction of [-1,1])for(let y=2;y<depth;y++){
      const x=Math.round(direction*half*.51*Math.sqrt(y/depth));
      px(x,y,1,1,direction<0?"#507e75":"#396c6a");
    }
    px(0,-1,1,2,"#594e41");
    // Tiny animated raindrop taps bouncing off the top of the open umbrella!
    if (spread > 0.82 && trailRain.level > 0.18) {
      for (let k = 0; k < 2; k++) {
        const ph = (now * 3.1 + k * 0.53) % 1;
        if (ph > 0.36) continue;
        const rx = k === 0 ? -Math.round(half * 0.45) : Math.round(half * 0.35);
        const rn = rx / half;
        const ry = Math.round(depth * (1 - Math.sqrt(Math.max(0, 1 - rn * rn)))) - 1;
        px(rx - (ph > 0.18 ? 1 : 0), ry - (ph > 0.18 ? 1 : 0), 1, 1, "#e6f7ff");
        if (ph > 0.16) px(rx + 1, ry - 1, 1, 1, "#b4d9e8");
      }
    }
    g.restore();
  }
  function getCoupleWalkingAnchors(x, y, indoor) {
    // Walking direction rotates the sprites, not who occupies each lane.
    const spacing = indoor ? 14 : 16-5*smoothCover(trailRain.open);
    return { dX: x - spacing, dY: y + 2, mX: x + spacing, mY: y - 2 };
  }

  function getCoupleBankShift(x, y) {
    const TW = window.TrailWorld;
    if (!TW || !TW.isWaterAt) return 0;
    const span = 18;
    const wetL = TW.isWaterAt(x - span, y, 6);
    const wetR = TW.isWaterAt(x + span, y, 6);
    if (wetL && !wetR && !TW.isWaterAt(x + span + 18, y, 4)) return 18;
    if (wetR && !wetL && !TW.isWaterAt(x - span - 18, y, 4)) return -18;
    return 0;
  }

  // Tilt only Dasha's upper body. Integer scan bands keep her authored face,
  // seasonal clothing and blinking intact; boots remain on the same seat pixels.
  function drawQuietBenchCouple(c, bx, by, season, t, wp) {
    const S=window.PixelSprites, rest=wp.restBlend || 0, off=wp.stage===1 ? 10 : wp.subKind==="log" ? 14 : 12;
    S.drawSitLieCharacter(c,"misha","sit",bx+off,by-4,2,season,t,"left");
    // A single rigid lean about the seated hip. Never stretch or redraw
    // individual strips: at fractional camera zoom those strips leave seams.
    c.save();
    if(rest){
      const hipX=bx-off,hipY=by-16;
      c.translate(hipX,hipY);c.rotate(.115*rest);c.translate(-hipX,-hipY);
    }
    S.drawSitLieCharacter(c,"dasha","sit",bx-off,by-4,2,season,t,"right");
    c.restore();
  }

  let bankPose=null;
  function walkingPose(frame,indoor,t) {
    const p=state.player;
    let bank=indoor ? 0 : getCoupleBankShift(p.x,p.y);
    // The pair is one actor, not a spring-following second character. Only
    // its river-bank clearance changes lanes; don't pop both people by 18.
    if(!indoor && bankPose && t>=bankPose.t && t-bankPose.t<.15 && Math.hypot(p.x-bankPose.x,p.y-bankPose.y)<64){
      bank=bankPose.bank+(bank-bankPose.bank)*(-Math.expm1(-12*(t-bankPose.t)));
    }
    bankPose=indoor ? null : {x:p.x,y:p.y,t,bank};
    const wx=p.x+bank, wy=p.y, bx=2*Math.round(wx/2), by=2*Math.round(wy/2);
    const point=frame.point(wx,wy);
    // Special choreography already owns its world-space pose/foot anchors.
    if(state.worldPose || state.emote || state.cinematic || state.dialogueSeq || state.yardQuest)
      return {x:bx,y:by,bx,by,offset:{x:0,y:0}};
    return {...point,bx,by,offset:{x:point.x-bx,y:point.y-by}};
  }

  function drawPairInFrame(ctx,t,indoors,pose,part=null) {
    ctx.save(); ctx.translate(pose.offset.x,pose.offset.y);
    drawCoupleOnMap(ctx,t,indoors,part,pose);
    if(!indoors && part!=="misha" && trailRain.open) drawPairUmbrella(ctx,trailRain.open,t);
    ctx.restore();
    // Nameplates and speaker cues consume the feet that were actually painted,
    // including the foreground/rear split on opposite sides of a photo easel.
    for(const key of (part ? [part] : ["misha","dasha"])){
      const a=drawnActors[key];
      if(a){a.x+=pose.offset.x; a.y+=pose.offset.y;}
    }
  }

  function drawCoupleOnMap(ctx, t, forceIndoor, part = null, pose = null) {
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
    const bouquetShot = !forceIndoor && state.cinematic?.id === "story_spring_bouquet";
    const px = pose ? pose.bx : 2*Math.round((p.x+(forceIndoor ? 0 : getCoupleBankShift(p.x,p.y)))/2);
    const py = pose ? pose.by : 2*Math.round(p.y/2);

    // Во время драки с гопниками во дворе Даша стоит в безопасности у подъезда, а Миша дерётся спереди!
    const speakerNow = getActiveSpeakerKey();
    if (state.yardQuest && (state.yardQuest.stage === "fight" || state.yardQuest.stage === "intro" || state.yardQuest.stage === "lost")) {
      if (window.PixelSprites && window.PixelSprites.drawUnifiedShadowWorld) {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "oval", rx: 6, ry: 2, castY: 3, yBase: 0 });
      }
      const dy = Math.round((py - 23 * sc - bob) / 2) * 2;
      if (speakerNow === "misha") drawSpeakerBackGlow(ctx, px, py, "misha", t, sc);
      window.PixelSprites.drawCharacter(ctx, "misha", Math.round((px - 8 * sc) / 2) * 2, dy, sc, p.frame, "winter", false, dir);
      reportActor("misha", px, py, Math.round(25 * sc), true);
      if (state.yardQuest) reportActor("dasha", state.yardQuest.dashaX, state.yardQuest.dashaY, 64, true);
      return;
    }

    // Единая пиксельная SE-тень вплотную от подошв обуви Даши и Миши (0px просвета, единый цвет и функция!)
    if (window.PixelSprites && window.PixelSprites.drawUnifiedShadowWorld && !state.emote && !(forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit")) {
      if (state.dialogueSeq || bouquetShot) {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "box", xLeft: -15, xRight: 15, yBase: 0, height: 18, scale: 0.22 });
      } else {
        const a = getCoupleWalkingAnchors(px, py, forceIndoor);
        const contact = { kind: "oval", rx: 6, ry: 2, castY: 3, yBase: 0 };
        if (part !== "dasha") window.PixelSprites.drawUnifiedShadowWorld(ctx, a.mX, a.mY, 2, contact);
        if (part !== "misha") window.PixelSprites.drawUnifiedShadowWorld(ctx, a.dX, a.dY, 2, contact);
      }
    }

    const dy = Math.round((py - 23 * sc - bob) / 2) * 2;
    const mishaFrame = p.frame === 0 ? 0 : (p.frame === 1 ? 3 : p.frame === 3 ? 1 : p.frame);

    // Посиделки за уютным столиком в Кофейне, Пекарне или Оранжерее!
    if (forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit" && window.PixelSprites.drawSitLieCharacter) {
      const sx = Math.round(state.worldPose.x / 2) * 2;
      const sy = Math.round(state.worldPose.y / 2) * 2;
      if (speakerNow === "dasha") drawSpeakerBackGlow(ctx, sx - 12, sy, "dasha", t, sc);
      window.PixelSprites.drawSitLieCharacter(ctx, "dasha", "sit", sx - 12, sy, sc, season, t, "right");
      if (speakerNow === "misha") drawSpeakerBackGlow(ctx, sx + 12, sy, "misha", t, sc);
      window.PixelSprites.drawSitLieCharacter(ctx, "misha", "sit", sx + 12, sy, sc, season, t, "left");
      reportActor("dasha", sx - 12, sy, 58, true);
      reportActor("misha", sx + 12, sy, 58, true);
      if (state.carryingTreat && window.PixelSprites.drawHeldTreat) {
        window.PixelSprites.drawHeldTreat(ctx, sx, sy - 16, 2, state.carryingTreat, t);
      }
      window.PixelSprites.drawPixelHeart(ctx, sx - 6, sy - 64 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffe07d");
      return;
    }

    // Обнимашки на месте: объятие, чмок, кружение, бум лбами, сердечки
    if (state.emote) {
      if (speakerNow === "dasha") drawSpeakerBackGlow(ctx, px - 10, py, "dasha", t, sc);
      if (speakerNow === "misha") drawSpeakerBackGlow(ctx, px + 10, py, "misha", t, sc);
      drawEmotePose(ctx, px, py, sc, season, t);
      reportActor("dasha", px - 10, py, Math.round(25 * sc), true);
      reportActor("misha", px + 10, py, Math.round(25 * sc), true);
      return;
    }

    if (state.dialogueSeq || bouquetShot) {
      const is32 = !window.PixelSprites || !window.PixelSprites.getCharRes || window.PixelSprites.getCharRes() === "32";
      const shelter=forceIndoor?0:4*smoothCover(trailRain.open);
      const dOff = forceIndoor ? 14 * sc : (is32 ? 32 : 28)-shelter;
      const mOff = forceIndoor ? 2 * sc : (is32 ? 0 : 4)+shelter;
      const dashaX = Math.round((px - dOff) / 2) * 2;
      const mishaX = Math.round((px - mOff) / 2) * 2;
      const typing = state.dialogue && state.dialogue.active && state.dialogue.shownLen < state.dialogue.fullText.length;
      const talkBob = typing && Math.sin(t * 11) > 0.3 ? 2 : 0;
      const dBob = (typing && state.dialogue.who === "dasha") ? talkBob : 0;
      const mBob = (typing && state.dialogue.who === "misha") ? talkBob : 0;
      if (speakerNow === "dasha") drawSpeakerBackGlow(ctx, dashaX + 8 * sc, py - dBob, "dasha", t, sc);
      const at = state.dialogueSeq?.focus?.talkAt;
      const dDir = at ? faceCardinal(at.x-dashaX-8*sc, at.y-py, dir) : "right";
      const mDir = at ? faceCardinal(at.x-mishaX-8*sc, at.y-py, dir) : "left";
      window.PixelSprites.drawCharacter(ctx, "dasha", dashaX, dy - dBob, sc, 0, season, false, dDir, { t });
      if (speakerNow === "misha") drawSpeakerBackGlow(ctx, mishaX + 8 * sc, py - mBob, "misha", t, sc);
      window.PixelSprites.drawCharacter(ctx, "misha", mishaX, dy - mBob, sc, 0, season, false, mDir, { t });
      reportActor("dasha", dashaX + 8 * sc, py, Math.round(25 * sc), true);
      reportActor("misha", mishaX + 8 * sc, py, Math.round(25 * sc), true);
    } else {
      const a = getCoupleWalkingAnchors(px, py, forceIndoor);
      const mishaX = Math.round((a.mX - 8 * sc) / 2) * 2;
      const dashaX = Math.round((a.dX - 8 * sc) / 2) * 2;
      const umbAc = !forceIndoor && state.actionCutscene && state.actionCutscene.kind === "umbrella_open" ? state.actionCutscene : null;
      const mDrawDir = umbAc ? (umbAc.t < 1.38 ? "left" : "down") : dir;
      const dDrawDir = umbAc ? (umbAc.t < 1.38 ? "right" : "down") : dir;
      const mDrawFrame = umbAc ? 0 : mishaFrame;
      const dDrawFrame = umbAc ? (umbAc.t >= 1.15 && umbAc.t < 1.48 ? ((Math.floor(t * 9) % 4) + 1) : 0) : p.frame;
      if (part !== "dasha") {
        if (speakerNow === "misha") drawSpeakerBackGlow(ctx,a.mX,a.mY,"misha",t,sc);
        window.PixelSprites.drawCharacter(ctx,"misha",mishaX,dy+a.mY-py,sc,mDrawFrame,season,false,mDrawDir);
        reportActor("misha",a.mX,a.mY,Math.round(25*sc),true);
      }
      if (part !== "misha") {
        if (speakerNow === "dasha") drawSpeakerBackGlow(ctx,a.dX,a.dY,"dasha",t,sc);
        window.PixelSprites.drawCharacter(ctx,"dasha",dashaX,dy+a.dY-py,sc,dDrawFrame,season,false,dDrawDir);
        reportActor("dasha",a.dX,a.dY,Math.round(25*sc),true);
      }
    }
    if (bouquetShot && window.PixelSprites.drawHeldTreat) {
      const c = state.cinematic;
      const u = c.choreo === "still" ? 1 : Math.max(0, Math.min(1, (c.t/c.dur - .2) / .55));
      const s = u*u*(3-2*u);
      const handX = px + 6 - 16*s, handY = dy + 29 - 3*Math.sin(Math.PI*s);
      window.PixelSprites.drawHeldTreat(ctx, Math.round(handX/2)*2, Math.round(handY/2)*2, 2, "bouquet", t);
    } else if (state.carryingTreat && window.PixelSprites.drawHeldTreat && !isUpDir(dir)) {
      if (part !== "misha") window.PixelSprites.drawHeldTreat(ctx, px - 20, dy + 34, 2, state.carryingTreat, t);
      if (part !== "dasha" && (state.carryingTreat === "coffee" || state.carryingTreat === "croissant")) {
        window.PixelSprites.drawHeldTreat(ctx, px + 18, dy + 34, 2, state.carryingTreat, t);
      }
    }
    if (part === "misha") return; // the rear pass must not duplicate shared effects
    if(forceIndoor || !trailRain.open) window.PixelSprites.drawPixelHeart(ctx, px - 6, dy - 10 + Math.round(Math.sin(t * 4)) * 2, forceIndoor ? 1.5 : 2, "#ff4d6d", "#ffd0d9");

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
    const a = getCoupleWalkingAnchors(cx, bottomY, true);
    const mishaX = Math.round((a.mX - 8 * sc) / 2) * 2;
    const dashaX = Math.round((a.dX - 8 * sc) / 2) * 2;
    S.drawCharacter(ctx, "dasha", dashaX, dy + bottomY - a.dY, sc, p.frame, false, false, reflDir);
    S.drawCharacter(ctx, "misha", mishaX, dy + bottomY - a.mY, sc, mishaFrame, false, false, reflDir);
  }

  /* ==========================================================================
     БЕСШОВНЫЙ ШКОЛЬНЫЙ СЦЕНАРИЙ ПРЯМО В КАБИНЕТЕ (БЕЗ ОТДЕЛЬНЫХ ОКОН!)
     Акт 1: записки на уроке. Акт 2: три раунда у доски с Королёвой.
     ========================================================================== */
  function sqTone(freq, dur, type, vol, slideTo) {
    if (Sfx.chip(freq, dur, type, vol, slideTo)) return;
    if (freq >= 400) Sfx.foley("clink", 0.13);
    else if (slideTo && slideTo > freq) Sfx.foley("whoosh", 0.13);
    else Sfx.foley("punch", 0.14);
  }

  function sqGunshotSfx(isUlt) {
    if (!ambientMusic.on) return;
    Sfx.play(isUlt ? "burst" : "pistol", isUlt ? 0.21 : 0.15);
  }

  function startSchoolScenario(startAt) {
    state.schoolQuestPlayed = true;
    window.__schoolPoopTrophy = null;
    const isBoss = startAt !== "lesson";
    const sq = {
      stage: isBoss ? "boss_intro" : "lesson_notes",
      timer: isBoss ? 1.8 : 0,

      // Акт 1: Записки на уроке прямо за вашей партой (712, 468)
      noteProg: 0,
      noteFly: 0,
      teacherState: "write", // write | warn | look
      teacherTimer: 2.0,

      // Акт 2: Битва с боссом КОРОЛЁВОЙ прямо на паркете кабинета!
      bossHp: 210,
      bossMaxHp: 210,
      patternIndex: 0,
      attacksSinceBreak: 0,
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
      ammo: 6,
      reload: 0,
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
      state.player.x = Math.max(396, Math.min(900, state.player.x));
      state.player.y = Math.max(264, Math.min(482, state.player.y));
      state.player.target = null;
      state.player.path = [];
      state.player.dir = "up";
      sqTone(180, 0.22, "sawtooth", 0.06, 95);
    } else {
      state.player.x = 712;
      state.player.y = 468;
      state.player.dir = "up";
      setSpeech(touchControls() ? "Пока учитель пишет, жми кнопку справа, чтобы передать записку!" : "Пока учитель пишет, передавай записки! Жми пробел или кнопку действия.", 4, "dasha", "happy");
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
      $("ss-quote").textContent = authoredText(sq.quote);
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
      $("ss-quote").textContent = authoredText(sq.quote);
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
      $("ss-quote").textContent = authoredText(sq.bossState === "vulnerable" ? "Стреляй! Двойной урон" :
        sq.bossState === "windup" ? ({
          aimed_twos: "Двойки! Уйди с линии",
          pointer_laser: "Указка! Выйди из полосы",
          pop_quiz_rain: "Контрольная! Смотри вверх",
          bell_shockwave: "Звонок! Рывок сквозь волну",
          bouncing_chalk: "Мел отскакивает от стен"
        })[sq.pendingAttack] : `Королёва: «${authoredText(sq.quote)}»`);
      $("ss-ult").textContent = sq.ult >= 100 ? "Залп готов" : `${Math.floor(sq.ult)}%`;
      if (dash) dash.classList.remove("hidden");
      if (act) {
        act.classList.add("is-ready");
        act.classList.toggle("is-boss-ult-ready", sq.ult >= 100);
      }
      if (actIcon) actIcon.innerHTML = pxIconHtml(sq.ult >= 100 ? "crown" : "arrow_right");
      if (actLabel) actLabel.textContent = sq.ult >= 100 ? "Залп" : sq.reload > 0 ? "Зарядка" : "Огонь " + sq.ammo;
    } else if (sq.stage === "boss_defeated") {
      $("ss-title").innerHTML = `${pxIconHtml("crown")} Королёва повержена · 5 автоматом!`;
      $("ss-hearts").innerHTML = pxHeartsHtml(sq.hp, sq.maxHp);
      $("ss-bar-fill").style.width = "0%";
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = `Королёва: «${authoredText(sq.quote)}»`;
      $("ss-ult").textContent = "Победа!";
      if (dash) dash.classList.add("hidden");
      if (act) { act.classList.remove("is-boss-ult-ready"); }
      if (actIcon) actIcon.innerHTML = pxIconHtml("crown");
      if (actLabel) actLabel.textContent = "Победа";
    } else if (sq.stage === "boss_lost") {
      $("ss-title").textContent = "Пересдача, попробуй ещё раз";
      $("ss-hearts").innerHTML = pxHeartsHtml(0, 5);
      $("ss-bar-fill").style.width = `${Math.ceil((sq.bossHp / sq.bossMaxHp) * 100)}%`;
      $("ss-quote").textContent = authoredText("Королёва: «Пересдача прямо сейчас»");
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
    sq.countered = false;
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
          state.story.febLesson = true;
          saveStory();
          advanceChronologyHint(true);
          renderTrailChaptersUI(true);
          updateTrailNextButton();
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
          sq.shells.push({ x: gunStartX + i * 4, y: gunStartY, vx: (Math.random() > 0.5 ? 1 : -1) * (50 + Math.random() * 50), vy: -80 - Math.random() * 40, floorY: state.player.y + 4, life: 0.7 });
        }
        syncSchoolScenarioHud();
        return;
      }
      if (sq.shootCd > 0 || sq.reload > 0) return;
      if (--sq.ammo === 0) sq.reload = 1.25;
      syncSchoolScenarioHud();
      sq.shootCd = 0.19;
      sq.gunRecoil = 4;
      sq.muzzleFlash = 0.08;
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
        dmg: 5,
        isUlt: false,
        homing: true,
      });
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
    if (!state.schoolQuest) {
      window.__korolevaDefeated = state.gymDone.has("koroleva_boss");
      if (!state.gymDone.has("koroleva_boss") && state.player.x >= 396 &&
          Math.hypot(state.player.x - 604, state.player.y - 202) <= 165 && canStartQuestEncounter()) {
        playDialogueSeq([{ who: "koroleva", text: "К доске, ребята. Готовы начать?", timer: 3.0 }], () => {
          if (state.screen === "map" && state.interior?.landmark === "school" && !state.gymDone.has("koroleva_boss")) startSchoolScenario("boss");
        }, { focus: groupFocus(604, 202) });
      }
      return;
    }

    const sq = state.schoolQuest;
    for (let i = sq.floats.length - 1; i >= 0; i--) {
      sq.floats[i].y -= 34 * dt;
      sq.floats[i].life -= dt;
      if (sq.floats[i].life <= 0) sq.floats.splice(i, 1);
    }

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

    sq.hurtFlash = Math.max(0, sq.hurtFlash - dt);
    sq.invuln = Math.max(0, sq.invuln - dt);
    sq.dashCd = Math.max(0, sq.dashCd - dt);
    sq.shootCd = Math.max(0, sq.shootCd - dt);
    if (sq.reload > 0) {
      sq.reload = Math.max(0, sq.reload - dt);
      if (!sq.reload) {
        sq.ammo = 6;
        Sfx.play("rack", 0.15);
        syncSchoolScenarioHud();
      }
    }
    sq.ultFlash = Math.max(0, sq.ultFlash - dt);
    sq.gunRecoil = Math.max(0, sq.gunRecoil - dt * 28);
    sq.muzzleFlash = Math.max(0, sq.muzzleFlash - dt);
    sq.gunAngle = Math.atan2((sq.bossY - 34) - (state.player.y - 24), sq.bossX - state.player.x);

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

    sq.bossX += (sq.bossTargetX - sq.bossX) * Math.min(1, dt * (sq.phase2 ? 4.4 : 2.8));
    sq.bossTimer -= dt;
    if (sq.bossTimer <= 0) {
      if (sq.bossState === "idle" || sq.bossState === "vulnerable") {
        const pool = sq.phase2
          ? ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave", "bouncing_chalk"]
          : ["aimed_twos", "pointer_laser", "pop_quiz_rain", "bell_shockwave"];
        const chosen = pool[sq.patternIndex++ % pool.length];
        sq.aimX = state.player.x;
        sq.aimY = state.player.y;
        sq.lastAttack = chosen;
        sq.pendingAttack = chosen;
        sq.bossState = "windup";
        sq.bossTimer = sq.phase2 ? 0.67 : 0.9;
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
          const base = Math.atan2(sq.aimY - sq.bossY, sq.aimX - sq.bossX);
          const spd = sq.phase2 ? 155 : 125;
          for (let i = 0; i < count; i++) {
            const off = (i - (count - 1) / 2) * 0.34;
            sq.enemyBullets.push({ x: sq.bossX, y: sq.bossY + 6, vx: Math.cos(base + off) * spd, vy: Math.sin(base + off) * spd, kind: "two", r: 10, bounces: 0 });
          }
          sq.bossTimer = sq.phase2 ? 1.15 : 1.45;
        } else if (kind === "pointer_laser") {
          sq.lasers.push({ x: sq.aimX, w: 46, timer: 0.85, active: false, hitDone: false });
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
        if (++sq.attacksSinceBreak >= 2) {
          sq.attacksSinceBreak = 0;
          Sfx.play("action_bell", 0.19);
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
      if (sq.dashTimer > 0) {
        if (!sq.countered) {
          sq.countered = true;
          sq.ammo = 6;
          sq.reload = 0;
          sq.ult = Math.min(100, sq.ult + 25);
          sq.dashCd = 0.15;
          sq.floats.push({ x: state.player.x, y: state.player.y - 42, text: "УВОРОТ +25%", color: "#72efdd", life: 0.85 });
          Sfx.play("rack", 0.15);
          syncSchoolScenarioHud();
        }
        return;
      }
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
        if (!s.isUlt && sq.bossState === "vulnerable") s.dmg *= 2;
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
        sq.ult = Math.min(100, sq.ult + (s.isUlt ? 0 : crit ? 12 : 5));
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

    for (let i = sq.shockwaves.length - 1; i >= 0; i--) {
      const sw = sq.shockwaves[i];
      sw.r += (sw.epic ? 245 : (sq.phase2 ? 210 : 175)) * dt;
      if (!sw.visualOnly) {
        const dist = Math.hypot(state.player.x - sw.x, state.player.y - sw.y);
        if (!sw.hitDone && Math.abs(dist - sw.r) < 14) {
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

    if (sq.phase2 && sq.stage !== "boss_defeated") {
      ctx.fillStyle = "rgba(180, 18, 42, 0.17)";
      ctx.fillRect(362, 136, 578, 384);
    }

    if (window.PixelSprites && window.PixelSprites.drawSchoolVictoryTrophy) {
      window.PixelSprites.drawSchoolVictoryTrophy(ctx, {
        x: sq.poopPile ? sq.poopPile.x : null,
        y: sq.poopPile ? sq.poopPile.y : null,
        drops: sq.poopDrops,
        splatters: sq.bloodSplatters,
      }, t);
    }

    if (sq.stage === "lesson_notes") {
      const tx = 604;
      const ty = 152;
      window.PixelInteriors?.drawSchoolTeacher?.(ctx, t, sq.teacherState);
      if (sq.teacherState !== "write") {
        const warning = sq.teacherState === "warn";
        ctx.fillStyle = warning ? "#f2c54b" : "#e63946";
        ctx.fillRect(tx + 18, ty - 18, 16, 22);
        ctx.fillStyle = warning ? "#14161e" : "#ffffff";
        ctx.fillRect(tx + 24, ty - 14, 4, 10);
        ctx.fillRect(tx + 24, ty - 2, 4, 4);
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

    if (sq.stage === "boss_fight" && sq.bossState === "windup") {
      ctx.save();
      ctx.fillStyle = "rgba(255, 90, 100, .25)";
      if (sq.pendingAttack === "pointer_laser") ctx.fillRect(Math.round(sq.aimX) - 23, 140, 46, 370);
      if (sq.pendingAttack === "aimed_twos") {
        const angle = Math.atan2(sq.aimY - sq.bossY, sq.aimX - sq.bossX);
        const count = sq.phase2 ? 4 : 3;
        ctx.fillStyle = "#ffae85";
        for (let i = 0; i < count; i++) {
          const a = angle + (i - (count - 1) / 2) * 0.34;
          for (let d = 24; d < 340; d += 14)
            ctx.fillRect(Math.round(sq.bossX + Math.cos(a) * d), Math.round(sq.bossY + Math.sin(a) * d), 4, 4);
        }
      }
      ctx.restore();
    }
    if (!sq.bossFled && window.PixelSprites && window.PixelSprites.drawKorolevaBoss) {
      const isPanic = sq.stage === "boss_defeated";
      const isRunning = isPanic && sq.defeatTimer >= 1.35;
      reportActor("koroleva", Math.round(sq.bossX), Math.round(sq.bossY), 88, true);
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

    if (sq.stage === "boss_fight") {
      const ang = sq.gunAngle || -Math.PI / 2;
      const rec = sq.gunRecoil || 0;
      [-14, 14].forEach((side) => {
        ctx.save();
        ctx.translate(Math.round(state.player.x + side), Math.round(state.player.y - 22));
        ctx.rotate(ang);
        const rx = -Math.round(rec);
        ctx.fillStyle = "#0e1018"; ctx.fillRect(rx - 2, -5, 16, 8);
        ctx.fillStyle = "#5c667a"; ctx.fillRect(rx, -3, 12, 4);
        ctx.fillStyle = "#aeb8cc"; ctx.fillRect(rx + 2, -3, 8, 2);
        ctx.fillStyle = "#2b221e"; ctx.fillRect(rx - 2, 1, 5, 5);
        ctx.restore();
      });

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

    sq.playerShots.forEach((s) => {
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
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
    Sfx.gymNote(6, true);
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
      unlockAchievement("gym_master", "Легенды «Астрона»", { silent: true });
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
    Sfx.play(spot.gameId === "treadmill" ? "step_stone" : "clink", 0.24);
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
    const mixing = g.gameId === "bar" && g.reps >= 3;
    const res = window.GymCanvasGames
      ? window.GymCanvasGames.hit(g)
      : { ok: g.cursor >= 0.22 && g.cursor <= 0.78, done: false, tone: 440, colors: ["#7be088", "#ffe07d"] };
    if (res.ok) {
      if (mixing) {
        Sfx.play("shake", 0.23);
      } else if (g.gameId !== "treadmill") {
        g.soundStreak = (g.soundStreak || 0) + 1;
        if (!res.done && g.reps < g.goal) Sfx.gymNote(Math.min(5,g.soundStreak-1),res.perfect);
      }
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
      g.soundStreak = 0;
      if (g.gameId !== "treadmill" || res.stumble) Sfx.play("action_miss", 0.16);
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
    if (g.gameId === "treadmill" && g.reps < g.goal) {
      const marker = Math.floor(g.reps / 20);
      if (marker > (g.lastSoundMarker || 0)) {
        g.lastSoundMarker = marker;
        Sfx.gymNote(marker - 1, false);
      }
    }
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

  // A side activity, not a gate on the route to the door or the swings.
  const YARD_CHALLENGE = Object.freeze({id:"yard_challenge", kind:"yard_scenario",
    x:730, y:345, radius:58, badge:"ПО ЖЕЛАНИЮ", title:"Дворовое испытание · можно пройти мимо", actionText:"Начать бой"});
  function yardChallengeAvailable() {
    return state.interior?.landmark === "dasha_house" && !state.yardQuest && !state.cinematic &&
      getActiveQuestId() !== "q-autumn" && !state.gymDone.has("yard_gopniks");
  }
  function leaveYardChallenge() {
    if (!state.yardQuest || state.interior?.landmark !== "dasha_house") return;
    clearInputs(); hideDialogue(); stopYardScenario();
    state.interior.yardJustLeft = true;
    state.hitstop = 0; state.camShake = 0; state.damageVignette = 0;
    updateInteriorHud(); updateQuestPill(); updateProximitySpot();
    $("btn-map-action")?.focus({preventScroll:true});
  }
  function startYardScenario() {
    if (!state.yardQuest && !yardChallengeAvailable()) return;
    clearInputs();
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
    $("btn-yard-leave")?.classList.remove("hidden");
    state.player.dir = "up";
    setSpeech("Эй, слышь! Сюда подошёл! - Даша, отойди, я сам разберусь!", 3.2, "misha", "battle");
    updateQuestPill();
    syncYardScenarioHud();
  }

  function stopYardScenario() {
    state.yardQuest = null;
    window.__yardQuest = null;
    $("btn-yard-leave")?.classList.add("hidden");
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
      $("ss-quote").textContent = authoredText(yq.quote);
      $("ss-ult").textContent = "Защити Дашу";
      if (dash) dash.classList.add("hidden");
      if (actIcon) actIcon.innerHTML = pxIconHtml("heart");
      if (actLabel) actLabel.textContent = "В бой";
    } else if (yq.stage === "fight") {
      $("ss-title").textContent = yq.wave === 2 ? "Волна 2: главарь" : `Волна 1: двор (${alive.length})`;
      $("ss-hearts").innerHTML = pxHeartsHtml(yq.hp, yq.maxHp);
      $("ss-bar-fill").style.width = `${pct}%`;
      $("ss-bar-mid").classList.add("hidden");
      $("ss-quote").textContent = authoredText(yq.quote);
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
      $("ss-quote").textContent = authoredText("Даша: «Миша, вставай»");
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
      Sfx.play("impact", 0.24);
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
      Sfx.play(yq.comboStep === 2 ? "impact" : "punch", 0.2);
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
    setSpeech("Гопники разбежались! Пойдём греться в подъезд №2. " + (touchControls() ? "У двери нажми кнопку справа." : "Нажми E у двери."), 5.0, "misha", "love");
  }

  function startPorchMakeoutScene() {
    if (!state.interior || state.interior.landmark !== "podiezd") return;
    if (state.yardQuest || state.porchScene || state.dialogueSeq || state.overlayActive) return;
    if (state.story.nov) {
      playSfx("click");
      setSpeech("Наш тёплый уголок у окна между лестницами. Люблю тебя!", 3.2, "dasha", "love");
      setInteractCooldown(360);
      return;
    }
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
      hideFocusButton();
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
    // The window's own action starts the scene; walking past the stairs never does.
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
    resetDrawnActors();
    const room = state.dialogueSeq?.focus?.roomView || state.interior.room;
    const z = Math.max(1, state.camZoom.cur || 1);
    const viewW = z > 1.001 ? Math.max(240, Math.min(room.w, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(150, Math.min(room.h, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;
    const shX = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const shY = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const rawCamX = viewW < room.w ? Math.max(0, Math.min(room.w - viewW, state.camera.x)) : -(viewW - room.w) / 2;
    const rawCamY = viewH < room.h ? Math.max(0, Math.min(room.h - viewH, state.camera.y)) : -(viewH - room.h) / 2;
    const frame=mapFrame(ctx.canvas,rawCamX+shX,rawCamY+shY,viewW,viewH);
    const {x:camX,y:camY,sx:zx,sy:zy}=frame;
    const pctx = ctx;

    // Прямой чёткий 1:1 рендер интерьера в видимый #map-canvas (без промежуточного mapPixCanvas!)
    pctx.save();
    pctx.setTransform(zx, 0, 0, zy, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = room.bgColor || "#12151e";
    pctx.fillRect(0, 0, viewW + 4, viewH + 4);
    pctx.translate(-camX, -camY);

    room.drawBackground(pctx, t, state.player, drawCoupleReflection);
    drawRoomPostcardAccent(pctx, room);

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
            it.padX ?? it.x,
            it.padY ?? it.y,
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
      || (state.cinematic && state.cinematic.hideNpcs)
    );
    const depthList = [];
    if (yardChallengeAvailable() && window.PixelSprites?.drawGopnik) {
      const {x,y} = YARD_CHALLENGE;
      depthList.push({ y, draw: c => window.PixelSprites.drawGopnik(c, x,y,2.1,{t,variant:"adidas",state:"squat",facingLeft:true}) });
    }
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
        draw: (c) => {
          // Rasterize once at world resolution so camera zoom cannot soften fillRect edges.
          const g = state.gymLive;
          if (!g.layer) {
            g.layer = document.createElement("canvas");
            g.layer.width = 384;
            g.layer.height = 320;
          }
          const x = Math.round(g.x)-192, y = Math.round(g.y)-160;
          const ink = g.layer.getContext("2d");
          ink.setTransform(1,0,0,1,-x,-y);
          ink.imageSmoothingEnabled = false;
          ink.clearRect(x,y,384,320);
          room.drawExercise(ink,g.gameId,g.lift,t,g);
          c.save();
          c.imageSmoothingEnabled = false;
          c.drawImage(g.layer,x,y);
          c.restore();
        },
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
      const pose=walkingPose(frame,true,t);
      depthList.push({
        y: Math.round(state.player.y),
        draw: (c) => drawPairInFrame(c,t,true,pose),
      });
    }

    // Мягкое свечение строго ЗА говорящим NPC/боссом в интерьере (Y-сортировка на 0.5px позади)
    const indoorSpeaker = speakingActor();
    if (indoorSpeaker && indoorSpeaker.who !== "misha" && indoorSpeaker.who !== "dasha" && Number.isFinite(indoorSpeaker.x + indoorSpeaker.y)) {
      depthList.push({
        y: Math.round(indoorSpeaker.y) - 0.5,
        draw: (c) => drawSpeakerBackGlow(c, indoorSpeaker.x, indoorSpeaker.y, indoorSpeaker.who, t, 2.2),
      });
    }

    depthList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < depthList.length; i++) {
      depthList[i].draw(pctx);
    }

    if (state.schoolQuest) {
      drawSchoolScenarioFront(pctx, t);
    }
    if (state.yardQuest) {
      drawYardScenarioFront(pctx, t);
    }
    drawSpeakerCue(pctx,t);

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

    CrispText.begin(frame, viewW, viewH);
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
        if (state.nearSpot?.id === it.id) return; // replaced by the one focused callout
        const bobY = Math.round(Math.sin(t * 4.2 + it.x * 0.02) * 2.5);
        if ((it.kind === "calendar" || it.kind === "dasha_apt" || it.kind === "podiezd_window") && it.shortLabel) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, "#ff4d6d", "#fff8ea");
        } else if (it.kind === "swing" && it.shortLabel && !state.swing) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, "#3b8ce0", "#ffffff");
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
              completed ? "#3fb555" : "#ff7b39",
              "#ffffff"
            );
          }
        } else if ((it.kind === "gym_lounge" || it.kind === "gym_studio") && it.shortLabel && !state.worldPose) {
          CrispText.tag(it.x, it.y - 24 + bobY, it.shortLabel, "#56d6c4", "#ffffff");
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
              picked ? "#3fb555" : "#ff7b39",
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
              paid ? "#3fb555" : (ready ? "#ffe07d" : "#ff7b39"),
              "#ffffff"
            );
          }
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
    drawFocusedTarget();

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

  /* -------------------- Полуплавающий пиксельный джойстик (возникает под пальцем, центр не смещается) -------------------- */
  function bindGamepad() {
    const canUseMapTouch = () => state.screen === "map" && !rotationPaused
      && !isIosInstallRequired() && !isDiaryReading() && !isAnyModalOpen() && !isSoundSettingsPanelOpen();
    const joy = $("touch-dpad");
    const knob = $("mc-joy-knob");
    const mapScreen = $("screen-map");
    if (joy && knob) {
      let joyPointerId = null;
      let joyTouchId = null;
      let joyOriginX = 0;
      let joyOriginY = 0;
      let joyRadius = 48;
      let joyMaxTravel = 28;

      const isTouchJoyVisible = () => {
        const cs = window.getComputedStyle(joy);
        return cs.display !== "none" && cs.visibility !== "hidden" && joy.offsetWidth > 0;
      };

      const isSemiFloatZone = (target, clientX, clientY) => {
        if (!isTouchJoyVisible() || !canUseMapTouch() || state.dialogueSeq || state.dialogue.active) return false;
        if (state.overlayActive || state.storyCutscene || state.actionCutscene || state.cinematic) return false;
        if (state.schoolQuest || state.yardQuest || state.gymLive) return false;
        if (target && target !== joy && joy.contains(target)) return true;
        if (target === joy) return true;
        if (target && target.closest && target.closest("button, a, input, select, textarea, .map-hud, .map-topbar, .touch-right, .diary-drawer, .modal, .sound-settings-panel, #rpg-dialogue, .editor-fab")) return false;
        // Left ~48% working area below the top HUD bar
        const vw = window.innerWidth || 844;
        return clientX <= vw * 0.48 && clientY >= 52;
      };

      const anchorSemiFloating = (clientX, clientY, onHomePad) => {
        // Measure resting home box cleanly with transform cleared
        joy.style.transform = "";
        const rect = joy.getBoundingClientRect();
        const kRect = knob.getBoundingClientRect();
        const homeCx = rect.left + rect.width * 0.5;
        const homeCy = rect.top + rect.height * 0.5;
        joyRadius = Math.max(24, Math.min(rect.width, rect.height) * 0.5);
        joyMaxTravel = Math.max(16, Math.round((rect.width - kRect.width) * 0.5 - 4));

        const distFromHome = Math.hypot(clientX - homeCx, clientY - homeCy);
        if (onHomePad && distFromHome > joyRadius * 0.55) {
          // Rim-tap directly on resting pad keeps home center (preserves legacy rim taps too)
          joyOriginX = homeCx;
          joyOriginY = homeCy;
        } else {
          // Semi-floating: appear centered exactly under the finger (clamped inside viewport margins)
          // and lock that center in place until the finger lifts!
          const vw = window.innerWidth || 844;
          const vh = window.innerHeight || 390;
          const pad = joyRadius + 6;
          joyOriginX = Math.max(pad, Math.min(vw * 0.52, clientX));
          joyOriginY = Math.max(54 + joyRadius * 0.5, Math.min(vh - pad, clientY));
          const shiftX = Math.round(joyOriginX - homeCx);
          const shiftY = Math.round(joyOriginY - homeCy);
          if (Math.abs(shiftX) > 1 || Math.abs(shiftY) > 1) {
            joy.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0)`;
          }
        }
        joy.classList.add("is-active");
      };

      const resetJoystick = () => {
        state.joyVec = null;
        joy.classList.remove("is-active");
        joy.style.transform = "";
        knob.style.transform = "translate3d(0px, 0px, 0)";
      };

      releaseHeldMapInputs.add(() => {
        const captured = joyPointerId;
        joyPointerId = null;
        joyTouchId = null;
        resetJoystick();
        if (captured !== null && joy.hasPointerCapture?.(captured)) {
          try { joy.releasePointerCapture(captured); } catch {}
        }
      });

      const applyJoyPoint = (clientX, clientY) => {
        const dx = clientX - joyOriginX;
        const dy = clientY - joyOriginY;
        const dead = Math.max(6, Math.round(joyRadius * 0.14));
        const maxTravel = joyMaxTravel;

        // Semi-floating: base center stays fixed; knob stays cleanly clamped within the frame
        const kx = Math.max(-maxTravel, Math.min(maxTravel, dx));
        const ky = Math.max(-maxTravel, Math.min(maxTravel, dy));
        knob.style.transform = `translate3d(${Math.round(kx)}px, ${Math.round(ky)}px, 0)`;

        const dist = Math.hypot(dx, dy);
        if (dist <= dead) {
          state.joyVec = null;
          return;
        }

        // Keep a useful slow band between the dead zone and full movement.
        const fullR = Math.max(dead + 12, Math.round(joyRadius * 0.7));
        const mag = Math.min(1, (dist - dead) / (fullR - dead));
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

      const zoneHost = mapScreen || joy;

      zoneHost.addEventListener("touchstart", (e) => {
        if (joyTouchId !== null || !e.changedTouches || !e.changedTouches.length) return;
        const t = e.changedTouches[0];
        const onHome = e.target === joy || joy.contains(e.target);
        if (!onHome && !isSemiFloatZone(e.target, t.clientX, t.clientY)) return;
        if (!canUseMapTouch() || state.dialogueSeq) return;
        e.preventDefault();
        joyTouchId = t.identifier;
        joyPointerId = null;
        anchorSemiFloating(t.clientX, t.clientY, onHome);
        applyJoyPoint(t.clientX, t.clientY);
      }, { passive: false });

      zoneHost.addEventListener("touchmove", (e) => {
        if (joyTouchId === null) return;
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        e.preventDefault();
        applyJoyPoint(t.clientX, t.clientY);
      }, { passive: false });

      const releaseJoyTouch = (e) => {
        if (joyTouchId === null) return;
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        e.preventDefault();
        joyTouchId = null;
        resetJoystick();
      };

      zoneHost.addEventListener("touchend", releaseJoyTouch, { passive: false });
      zoneHost.addEventListener("touchcancel", releaseJoyTouch, { passive: false });

      zoneHost.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && "ontouchstart" in window) return;
        if (joyTouchId !== null || joyPointerId !== null || e.button !== 0) return;
        const onHome = e.target === joy || joy.contains(e.target);
        if (!onHome && !isSemiFloatZone(e.target, e.clientX, e.clientY)) return;
        if (!canUseMapTouch() || state.dialogueSeq) return;
        e.preventDefault();
        e.stopPropagation();
        joyPointerId = e.pointerId;
        if (joy.setPointerCapture) {
          try { joy.setPointerCapture(e.pointerId); } catch {}
        }
        anchorSemiFloating(e.clientX, e.clientY, onHome);
        applyJoyPoint(e.clientX, e.clientY);
      });

      const onJoyPointerMove = (e) => {
        if (joyTouchId !== null || joyPointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        applyJoyPoint(e.clientX, e.clientY);
      };

      const releaseJoyPointer = (e) => {
        if (joyTouchId !== null) return;
        if (joyPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== joyPointerId) return;
        joyPointerId = null;
        resetJoystick();
      };

      window.addEventListener("pointermove", onJoyPointerMove);
      window.addEventListener("pointerup", releaseJoyPointer);
      window.addEventListener("pointercancel", releaseJoyPointer);
      joy.addEventListener("lostpointercapture", releaseJoyPointer);
      joy.addEventListener("contextmenu", (e) => e.preventDefault());
      joy.addEventListener("selectstart", (e) => e.preventDefault());
    }

    // Тап/клик по канвасу обрабатывает сюжетные диалоги и активные встроенные мини-игры/бои (передвижение по нажатию отключено — Вариант 3А)
    // The backdrop belongs to the screen, not to the inert game canvas.
    $("screen-map").addEventListener("click", (event) => {
      if (isDiaryReading() && event.target === $("screen-map")) setDiaryMobileOpen(false);
    });
    $("map-canvas").addEventListener("pointerdown", () => {
      if (isDiaryReading()) return;
      if (state.screen !== "map") return;
      if (advanceActiveDialogue() || dialogueReleaseGuard()) return;
      if (state.overlayActive || state.storyCutscene || state.actionCutscene || state.cinematic) return;
      if (state.schoolQuest) {
        if (state.schoolQuest.stage === "lesson_notes" || state.schoolQuest.stage === "boss_fight" || state.schoolQuest.stage === "boss_lost") {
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
        if (!canUseMapTouch()) return;
        lastTouchActionAt = performance.now();
        triggerMapAction();
      }, { passive: false });
      mapActionBtn.addEventListener("click", (e) => {
        if (!canUseMapTouch()) return;
        if (lastTouchActionAt && performance.now() - lastTouchActionAt < 500 && e.detail !== 0) {
          return;
        }
        lastTouchActionAt = 0;
        triggerMapAction();
      });
      mapActionBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      mapActionBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }
    focusButton=$("map-prompt");
    focusButton.hidden=true;
    focusButton.id="map-focus-action";
    focusButton.className="";
    focusButton.replaceChildren();
    focusButton.addEventListener("click", triggerMapAction);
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
    const wakeSeatedPair = () => { if (state.worldPose?.kind === "bench_sit") wakeBench(); };
    $("screen-map").addEventListener("pointerdown", wakeSeatedPair, true);
    $("screen-map").addEventListener("focusin", wakeSeatedPair, true);
    window.addEventListener("keydown", wakeSeatedPair, true);
    document.addEventListener("visibilitychange", wakeSeatedPair);
    $("btn-yard-leave")?.addEventListener("click", leaveYardChallenge);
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
        else if (state.schoolQuest) schoolScenarioDash();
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
      releaseHeldMapInputs.add(() => {
        driftTouchId = null;
        setTouchDrift(false, null);
      });
      driftBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!canUseMapTouch()) return;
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
        if (!canUseMapTouch() || (e.pointerType === "touch" && "ontouchstart" in window) || driftTouchId !== null) return;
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
        name: "Найти остановку №30",
        sub: "Маршрутка на посадочной площадке рядом с «Астроном»",
        onClick: () => {
          const bus = window.TrailWorld && window.TrailWorld.spots.find((s) => s.interactKind === "bus30");
          if (bus) pinWaypoint(bus.doorX, bus.doorY, bus.label, bus.id);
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
    queuedDir: null,
    animId: null,
    lastTs: 0,
    offset: 0,
    daysInMonth: 31,
  };

  function calKeyToDir(e) {
    const mc = movementCode(e);
    if (mc === "ArrowLeft" || mc === "KeyA") return "left";
    if (mc === "ArrowRight" || mc === "KeyD") return "right";
    if (mc === "ArrowUp" || mc === "KeyW") return "up";
    if (mc === "ArrowDown" || mc === "KeyS") return "down";
    return "";
  }

  function getHeldCalDir() {
    return calHeldDirs.length ? calHeldDirs[calHeldDirs.length - 1] : "";
  }

  function stepCalDayInDir(fromDay, dir) {
    const rc = dayToRC(fromDay);
    let r = rc.r;
    let c = rc.c;
    if (dir === "left") c -= 1;
    else if (dir === "right") c += 1;
    else if (dir === "up") r -= 1;
    else if (dir === "down") r += 1;
    else return null;
    if (c < 0 || c > 6 || r < 0) return null;
    const cellIdx = r * 7 + c;
    const nextDay = cellIdx - calWalker.offset + 1;
    if (nextDay < 1 || nextDay > calWalker.daysInMonth) return null;
    return nextDay;
  }

  function walkCalStepInDir(dir, continuous = false) {
    const fromDay = calWalker.day || state.cursorDay || 1;
    const nextDay = stepCalDayInDir(fromDay, dir);
    calWalker.pendingDay = null;
    calWalker.pendingOpen = false;
    calWalker.onArrive = null;
    if (nextDay == null) {
      calWalker.dir = dir;
      if (!continuous) drawCalWalkerSprite(performance.now());
      return false;
    }
    const a = dayToRC(fromDay);
    const b = dayToRC(nextDay);
    calWalker.path = [{ r: a.r, c: a.c }, { r: b.r, c: b.c }];
    calWalker.stepIdx = 0;
    calWalker.stepDur = 135;
    calWalker.stepStart = performance.now();
    calWalker.dir = dir;
    if (!continuous) {
      calWalker.frameAcc = 0;
      calWalker.frame = 1;
    }
    calWalker.walking = true;
    ensureCalWalkerLoop();
    return true;
  }

  function stopCalWalker() {
    calHeldDirs.length = 0;
    calWalker.walking = false;
    calWalker.path = [];
    calWalker.onArrive = null;
    calWalker.pendingDay = null;
    calWalker.pendingOpen = false;
    calWalker.queuedDir = null;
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

    let r = a.r;
    let c = a.c;
    // Both corner cells can be blank when the first and last weeks are short.
    // In that case turn on the first full week along the route.
    const turn = r * 7 + b.c;
    if (turn < calWalker.offset || turn >= calWalker.offset + calWalker.daysInMonth) {
      r += Math.sign(b.r - r);
      pts.push({ r, c });
    }
    while (c !== b.c) {
      c += Math.sign(b.c - c);
      pts.push({ r, c });
    }
    while (r !== b.r) {
      r += Math.sign(b.r - r);
      pts.push({ r, c });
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
            calWalker.x = p1.x;
            calWalker.y = p1.y;
            const arriveCb = calWalker.onArrive;
            calWalker.onArrive = null;

            if (calWalker.pendingDay != null) {
              calWalker.walking = false;
              const nextTarget = calWalker.pendingDay;
              const nextOpen = calWalker.pendingOpen;
              calWalker.pendingDay = null;
              calWalker.pendingOpen = false;
              walkCalToDay(nextTarget, nextOpen);
            } else {
              const nextDir = calWalker.queuedDir || getHeldCalDir();
              calWalker.queuedDir = null;
              if (nextDir && !arriveCb && walkCalStepInDir(nextDir, true)) {
                // Keep stepping smoothly along the held axis without dropping to idle.
              } else {
                calWalker.walking = false;
                calWalker.dir = "down";
                calWalker.frame = 0;
                calWalker.hopTimer = 0.14;
                if (arriveCb) {
                  setTimeout(() => {
                    if (state.screen === "calendar" && !calWalker.walking) arriveCb();
                  }, 120);
                }
              }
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
    if (target) {
      target.classList.add("is-cursor");
      if (document.activeElement?.matches("#cal-grid .cal-cell") && !calWalker.onArrive) {
        target.focus({ preventScroll: true });
      }
      const viewport = $("cal-grid-wrap");
      if (viewport && viewport.scrollHeight > viewport.clientHeight) {
        const top = target.offsetTop;
        const bottom = top + target.offsetHeight;
        if (top < viewport.scrollTop) viewport.scrollTop = top;
        if (bottom > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = bottom - viewport.clientHeight;
      }
    }
  }

  function placeWalkerAtDay(day, monthIdx) {
    if (state.screen !== "calendar" || monthIdx !== state.currentMonthIdx || calWalker.walking) return;
    const rc = dayToRC(day);
    const pos = getCalGridSlotPos(rc.r, rc.c);
    if (!pos) return;
    window.FinaleGallery?.syncCalendarHint();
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
    calHeldDirs.length = 0;
    calWalker.queuedDir = null;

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
    $("calendar-book").dataset.month = String(monthIdx + 1);
    const year = DATA.meta.year || 2026;
    $("cal-month-title").innerHTML = `${escapeHtml(month.name)} <span class="cal-year">${Number(year)}</span>`;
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
      const viewport = $("cal-grid-wrap");
      if (viewport) viewport.scrollTop = 0;
    }

    if (state.cursorDay < 1 || state.cursorDay > daysInMonth) {
      state.cursorDay = memories.length ? memories[0].day : 1;
    }

    const grid = $("cal-grid");
    grid.innerHTML = "";

    for (let i = 0; i < offset; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-cell is-empty";
      empty.setAttribute("aria-hidden", "true");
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
      cell.tabIndex = hasMem ? 0 : -1;

      const firstBadgeMem = dayMems.find((m) => m.badge);
      if (firstBadgeMem) cell.classList.add("has-badge");
      if (hasMem) {
        cell.setAttribute("role", "button");
        cell.setAttribute("aria-label", `${formatRuDate(monthIdx, day)}. ${dayMems.length} ${pluralMemories(dayMems.length)}${firstBadgeMem ? ". " + firstBadgeMem.badge : ""}${allViewed ? ". Просмотрено" : ""}`);
        if (firstBadgeMem) cell.title = firstBadgeMem.badge;
      }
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
          ${countTag}
        </div>
        ${thumbHtml}
        ${viewedRibbon || badgeHtml}
      `;

      cell.addEventListener("click", () => {
        walkCalToDay(day, hasMem);
      });
      if (hasMem) cell.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) walkCalToDay(day, true);
      });

      grid.appendChild(cell);
    }

    for (let i = offset + daysInMonth; i < 42; i++) {
      const blank = document.createElement("div");
      blank.className = "cal-cell is-empty";
      blank.setAttribute("aria-hidden", "true");
      grid.appendChild(blank);
    }

    const viewedCount = memories.filter((m) => state.viewedIds.has(m.id)).length;
    $("cal-progress").textContent = memories.length
      ? `просмотрено ${viewedCount} из ${memories.length}` : `Глава ${monthIdx + 1} из 12`;
    applyMetaUI();

    if (!calWalker.walking) {
      updateCalendarCursorClass(state.cursorDay);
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
    const playButton = $("btn-voice-play");
    const label = state.voicePlaying ? "Приостановить голосовое" : "Воспроизвести голосовое";
    if (playButton.getAttribute("aria-label") !== label) {
      playButton.setAttribute("aria-label", label);
      playButton.innerHTML = state.voicePlaying ? "||" : pxIconHtml("arrow_right");
    }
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
    updateVoiceVisual();
  }

  $("btn-voice-play").addEventListener("click", () => {
    const month = DATA.months[state.currentMonthIdx];
    const src = resolveMediaSrc(month.voice && month.voice.src);
    if (!src) {
      return;
    }
    playSfx("blip");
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
  ["play", "playing", "pause", "ended"].forEach((type) => {
    voiceAudio.addEventListener(type, () => {
      state.voicePlaying = !voiceAudio.paused && !voiceAudio.ended;
      updateVoiceVisual();
      Sfx.syncMediaDucking();
    });
  });
  ["play", "playing", "pause", "ended", "volumechange"].forEach((type) => {
    memVideo.addEventListener(type, Sfx.syncMediaDucking);
  });
  voiceAudio.addEventListener("ended", () => {
    state.voicePlaying = false;
    voiceAudio.currentTime = 0;
    updateVoiceVisual();
  });

  $("voice-wave").addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (!Object.hasOwn(steps, e.key) && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    e.stopPropagation();
    const length = voiceAudio.duration;
    if (!Number.isFinite(length) || length <= 0) return;
    const next = e.key === "Home" ? 0 : e.key === "End" ? length : voiceAudio.currentTime + steps[e.key];
    voiceAudio.currentTime = Math.max(0, Math.min(length, next));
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
    playSfx("confirm");
    state.activeMemList = list.map((item) => ({ ...item, monthIndex: item.monthIndex ?? monthIdx }));
    state.activeMemIndex = index || 0;
    const modal = $("memory-modal");
    modal.classList.toggle("finale-memory", state.screen === "finale");
    modal.classList.remove("hidden");
    renderActiveMemory();
  }

  let activeMemoryRequest;

  function renderActiveMemory() {
    activeMemoryRequest?.abort();
    const request = activeMemoryRequest = new AbortController();
    const mem = state.activeMemList[state.activeMemIndex];
    if (!mem) return;

    const img = $("mem-img");
    const frame = $("mem-media-frame");
    const vidCtrl = $("mem-video-controls");
    const src = resolveMediaSrc(mem.src);

    const modal = $("memory-modal");
    const isCurrent = () => !request.signal.aborted && !modal.classList.contains("hidden");
    const status = $("mem-load-note"), retry = $("btn-mem-retry");
    const notify = (text, failed = false) => {
      if (!isCurrent() || !status || !retry) return;
      status.textContent = text;
      status.parentElement.classList.toggle("hidden", !text && !failed);
      retry.classList.toggle("hidden", !failed);
    };
    const seen = () => {
      if (!isCurrent() || state.viewedIds.has(mem.id)) return;
      state.viewedIds.add(mem.id);
      saveViewedSet();
      window.FinaleGallery?.setViewed(mem.id);
      if (state.screen === "calendar") {
        // Rebuilding the grid replaces the button that opened the viewer.
        const openerDay = focusReturns.get(modal)?.dataset.day;
        renderCalendar(state.currentMonthIdx);
        const replacement = openerDay && $("cal-grid").querySelector('[data-day="' + openerDay + '"]');
        if (replacement) focusReturns.set(modal, replacement);
      }
      const { total, viewed } = getStats();
      if (total > 0 && viewed >= total) {
        unlockAchievement("memory_keeper", "Хранители 2026 ");
      }
      applyMetaUI();
    };
    notify("Загружается…");
    const kind = mem.type === "video" ? memVideo : img;
    const listen = (event, fn) => kind.addEventListener(event, fn, {signal: request.signal});
    const valid = () => isCurrent() && kind.currentSrc === new URL(src, document.baseURI).href;
    listen("error", () => { if (isCurrent() && (kind === img ? img.complete && !img.naturalWidth : memVideo.error)) notify("Не удалось открыть. Проверь соединение.", true); });
    if (kind === img) {
      listen("load", () => { if (valid() && img.naturalWidth) { notify(""); seen(); } });
    } else {
      listen("loadedmetadata", () => { if (valid() && memVideo.readyState >= 1) notify(""); });
      listen("playing", () => { if (valid() && !memVideo.paused) { notify(""); seen(); } });
    }
    memVideo.pause();
    memVideo.removeAttribute("src");
    memVideo.load();
    if (frame) frame.classList.toggle("is-circle", !!(state.screen !== "finale" && mem.type === "video" && mem.isCircle));

    if (mem.type === "video") {
      stopVoice();
      img.classList.add("hidden");
      memVideo.classList.remove("hidden");
      vidCtrl.classList.remove("hidden");
      memVideo.loop = !!mem.isCircle;
      memVideo.src = src;
      syncVideoButton();
      $("btn-vid-fs").classList.toggle("hidden", !(memVideo.webkitEnterFullscreen ||
        (memVideo.requestFullscreen && document.fullscreenEnabled)));
      // The play button starts media only by an explicit gesture.
    } else {
      memVideo.classList.add("hidden");
      vidCtrl.classList.add("hidden");
      img.classList.remove("hidden");
      img.removeAttribute("src");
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
    $("mem-date").textContent = mem.day && mem.monthIndex >= 0 ? formatRuDate(mem.monthIndex, mem.day) : "";

    const many = state.activeMemList.length > 1;
    $("mem-nav-row").classList.toggle("hidden", !many);
    $("mem-counter").textContent = `${state.activeMemIndex + 1} / ${state.activeMemList.length}`;


  }

  function closeMemoryModal() {
    if ($("memory-modal").classList.contains("hidden")) return;
    activeMemoryRequest?.abort();
    memVideo.pause();
    Sfx.syncMediaDucking();
    playSfx("back");
    $("memory-modal").classList.add("hidden");
  }

  $("btn-mem-retry")?.addEventListener("click", renderActiveMemory);
  $("btn-mem-close").addEventListener("click", closeMemoryModal);
  $("memory-modal").addEventListener("click", (e) => {
    if (e.target === $("memory-modal")) closeMemoryModal();
  });

  $("btn-mem-prev").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    playSfx("page");
    state.activeMemIndex = (state.activeMemIndex - 1 + state.activeMemList.length) % state.activeMemList.length;
    renderActiveMemory();
  });
  $("btn-mem-next").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    playSfx("page");
    state.activeMemIndex = (state.activeMemIndex + 1) % state.activeMemList.length;
    renderActiveMemory();
  });

  let memorySwipe = null;
  $("memory-card").addEventListener("touchstart", (e) => {
    memorySwipe = e.touches.length === 1 && !e.target.closest("button") ? e.touches[0] : null;
  }, { passive: true });
  $("memory-card").addEventListener("touchcancel", () => { memorySwipe = null; }, { passive: true });
  $("memory-card").addEventListener("touchend", (e) => {
    const start = memorySwipe, end = e.changedTouches[0];
    memorySwipe = null;
    if (!start || start.identifier !== end.identifier || e.touches.length || state.activeMemList.length < 2) return;
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) $("btn-mem-next").click();
      else $("btn-mem-prev").click();
    }
  }, { passive: true });

  function syncVideoButton() {
    const btn = $("btn-vid-play");
    btn.setAttribute("aria-label", memVideo.paused ? "Воспроизвести видео" : "Пауза");
    btn.innerHTML = memVideo.paused ? pxIconHtml("arrow_right") : "||";
  }
  memVideo.addEventListener("play", syncVideoButton);
  memVideo.addEventListener("pause", syncVideoButton);
  $("btn-vid-play").addEventListener("click", () => {
    playSfx("blip");
    if (memVideo.paused) {
      memVideo.play().catch(syncVideoButton);
    } else {
      memVideo.pause();
    }
  });
  memVideo.addEventListener("click", () => $("btn-vid-play").click());
  $("btn-vid-mute").addEventListener("click", () => {
    memVideo.muted = !memVideo.muted;
    $("btn-vid-mute").setAttribute("aria-label", memVideo.muted ? "Включить звук" : "Выключить звук");
    if (!memVideo.muted) playSfx("blip");
    $("btn-vid-mute").innerHTML = pxIconHtml(memVideo.muted ? "sound_off" : "sound_on");
  });
  $("btn-vid-fs").addEventListener("click", async () => {
    playSfx("click");
    try {
      if (memVideo.requestFullscreen && document.fullscreenEnabled) await memVideo.requestFullscreen();
      else memVideo.webkitEnterFullscreen?.();
    } catch {
      // The platform may reject fullscreen even during a tap. Inline playback stays usable.
      $("btn-vid-fs").classList.add("hidden");
    }
  });

  // One owner for this visit: its only animation loop, delayed cues, in-flight
  // decodes (guarded by identity) and playing Web Audio / HTMLAudio shots.
  let finaleRun = null, epilogueOpening = false;
  function finaleOnTop() {
    return state.screen === "finale" && !epilogueOpening && !window.__mdDachaOpen && !window.__mdEpilogueOpen;
  }
  function finaleOwns(run) { return run != null && run === finaleRun && finaleOnTop(); }
  function finaleLater(run, fn, delay) {
    if (!finaleOwns(run)) return;
    const id = setTimeout(() => { run.timers.delete(id); if (finaleOwns(run)) fn(); }, delay);
    run.timers.add(id);
  }
  function finaleSound(key, volume) {
    if (!finaleOwns(finaleRun) || finaleCalm() || finaleCovered()) return;
    Sfx.play(key,volume,finaleRun);
  }
  let finaleIntro = { age: 0, layout: false, readyAt: 0, cue: 0 };
  let finalePaused = false;
  const finaleCalm = () => finalePaused;
  const finaleSoft = () => finaleReducedMotion.matches;
  const finaleCovered = () => !finaleOnTop() || rotationPaused || document.hidden || isAnyModalOpen()
    || window.FinaleGallery?.isOpen() || Boolean(document.querySelector(".epilogue-overlay"));
  const finaleReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finalePhoneLayout = window.matchMedia("(orientation: landscape) and (max-width: 950px) and (max-height: 520px)");
  let finaleHeart = null;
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
    finaleOrbitPhase = 0;
    finaleElapsed = 0;
    finaleCardStates = [];
    finaleIntro = { age: 0, layout: false, readyAt: 0, cue: 0, spreadSfx: false };
    fw.rockets.length = fw.parts.length = fw.interactive.length = fw.stardust.length = 0;
    fw.autoT = 2.8;
    fw.side = 0;
    syncFinaleMotion();

    // Все 59 воспоминаний 2026 года (45 фото + 14 видео-кружочков с превью в media/thumbs/)!
    const photos = [
      ...getAllMemories().filter((m) => m && m.src),
      ...(DATA.extraPhotos || []).filter((p) => p && p.src).map((p) => ({ ...p, type: "photo", monthIndex: -1 })),
    ];
    window.FinaleGallery?.configure(photos, {
      thumb: getMemoryThumb,
      original: (mem) => resolveMediaSrc(mem.src),
      viewed: (id) => state.viewedIds.has(id),
      date: (mem) => mem.day && mem.monthIndex >= 0 ? formatRuDate(mem.monthIndex, mem.day).split(",")[0] : "Без даты",
      month: (mem) => DATA.months[mem.monthIndex]?.name || "Дополнительно",
      select: (list, index) => openMemoryList(list[index].monthIndex, list, index),
    });
    if (!photos.length) {
      stage.innerHTML = `<p style="color:#fff;text-align:center;margin-top:30vh;font-size:24px;">Добавь фото в месяцы, чтобы собрать сердце</p>`;
      return;
    }

    const total = photos.length;
    const stepDelayMs = Math.min(32, 980 / Math.max(1, total - 1));

    photos.forEach((mem, i) => {
      const card = document.createElement("div");
      card.className = "heart-polaroid heart-card is-entering";
      card.dataset.idx = String(i);
      card.dataset.memoryId = String(mem.id);
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", (mem.type === "video" ? "Видео " : "Фото ") + (i + 1));
      card.tabIndex = 0;
      card.draggable = false;
      const baseRot = ((i * 19) % 16) - 8;
      card.style.setProperty("--rot", `${baseRot}deg`);
      const initX = -100 - (i % 4) * 28;
      const initY = Math.round(((24 + ((i * 23) % 52)) / 100) * (stage.clientHeight || window.innerHeight * 0.7));
      card.style.left = `${initX}px`;
      card.style.top = `${initY}px`;
      card.style.transitionProperty = "box-shadow"; // Positions, rotation and opacity share one animation clock.
      card.style.opacity = "0";
      const thumb = getMemoryThumb(mem) || resolveMediaSrc(mem.src);
      card.innerHTML = `<img src="${escapeHtml(thumb)}" alt="" draggable="false" />`;
      const st = {
        card,
        mem,
        idx: i,
        baseRot, entryDelay:i * stepDelayMs / 1000, assembled:false,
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
      card.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        card.click();
      });
      stage.appendChild(card);
    });

    finaleIntro.readyAt = (Math.max(0, total - 1) * stepDelayMs) / 1000 + .86;
  }

  function finishFinaleAssembly(stage) {
    if (!finaleIntro.layout) layoutHeartPolaroids(true);
    finaleIntro.layout = true;
    if (finaleCalm()) {
      finaleCardStates.forEach(st => { st.assembled = true; st.card.style.opacity = "1"; });
      layoutHeartPolaroids(true);
    }
    stage.classList.add("is-cycling");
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

    if (finalePhoneLayout.matches) {
      // The side controls leave the whole safe height to the original curve.
      // Reserve enough room for the corners of a tilted print plus the 2.8% pulse.
      const fit = (inset) => Math.min(
        (w - inset * 2) / ((maxX - minX) * 1.028),
        (h - inset * 2) / ((maxY - minY) * 1.028)
      );
      const mobileWidth = Math.max(19, Math.min(37, Math.round(h * 0.075)));
      polW = mobileWidth;
      scale = Math.max(0.01, fit(Math.ceil(mobileWidth * 0.63 + 6)));
    }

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

    if (!instant && !finaleIntro.spreadSfx && !finaleCalm()) {
      finaleIntro.spreadSfx = true;
      const spreadCount = Math.min(4, Math.max(1, Math.ceil(cards.length / 15)));
      for (let sIdx = 0; sIdx < spreadCount; sIdx++) {
        finaleLater(finaleRun, () => finaleSound("card_spread", sIdx === 0 ? .16 : .12), sIdx * (FINALE_CUE_GAP_MS + 20));
      }
    }
    cards.forEach((card, i) => {
      card.classList.remove("is-entering");
      card.style.setProperty("--pol-w", `${polW}px`);
      const st = finaleCardStates[i];
      if (st && st.dragging) {
        card.classList.remove("is-entering");
        return;
      }
      const tgt = getHeartOrbitTarget(finaleHeart, i, finaleOrbitPhase, finaleElapsed, st ? st.baseRot : 0);
      if (st && !st.assembled && !finaleCalm()) return;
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
  const fw = { rockets: [], parts: [], interactive: [], stardust: [], autoT: 2.8, side: 0, touchHue: 0, dustT: 0 };
  const FW_TOUCH = ["#ff88c4", "#86f4df", "#ffd882", "#c5a5ff"];
  const FW_HEART_PIXELS = [
    "0110110", "1111111", "1111111", "0111110", "0011100", "0001000",
  ];
  function finaleRipple(x, y, heart, brush = false) {
    if (finaleCalm()) return;
    if (!brush) finaleSound("card_spread", heart ? 0.15 : 0.11);
    if (fw.interactive.length >= 36) fw.interactive.shift();
    fw.interactive.push({
      x, y, heart, brush, age: 0, life: brush ? 0.66 : 0.82,
      col: FW_TOUCH[fw.touchHue++ % FW_TOUCH.length],
      spin: fw.touchHue * 0.71,
    });
  }

  function drawFinaleTouches(ctx, dt, soft) {
    for (let i = fw.interactive.length - 1; i >= 0; i--) {
      const fx = fw.interactive[i];
      fx.age += dt;
      const t = fx.age / fx.life;
      if (t >= 1) { fw.interactive.splice(i, 1); continue; }
      const lift = fx.brush ? 18 : fx.heart ? 26 : 4;
      const y = fx.y - t * lift;
      ctx.fillStyle = fx.col;
      ctx.globalAlpha = (soft ? 0.66 : 0.94) * (1 - t);
      if (fx.heart) {
        const unit = fx.brush ? 2 : 3;
        const x0 = Math.round(fx.x - 3.5 * unit), y0 = Math.round(y - 3 * unit);
        FW_HEART_PIXELS.forEach((row, ry) => {
          for (let x = 0; x < row.length; x++) {
            if (row[x] === "1") ctx.fillRect(x0 + x * unit, y0 + ry * unit, unit, unit);
          }
        });
      }
      if (!fx.brush) {
        const radius = 7 + (soft ? 26 : 47) * (1 - Math.pow(1 - t, 2));
        for (let k = 0; k < (soft ? 12 : 20); k++) {
          const ang = fx.spin + k * Math.PI / (soft ? 6 : 10);
          const x = Math.round(fx.x + Math.cos(ang) * radius);
          const py = Math.round(y + Math.sin(ang) * radius * 0.82);
          ctx.fillRect(x, py, 3, 3);
          if (!soft && k % 5 === 0) {
            ctx.fillRect(x - 2, py + 1, 7, 1);
            ctx.fillRect(x + 1, py - 2, 1, 7);
          }
        }
      } else if (!fx.heart) {
        const x = Math.round(fx.x), py = Math.round(y);
        ctx.fillRect(x - 3, py, 7, 1);
        ctx.fillRect(x, py - 3, 1, 7);
        ctx.fillRect(x - 1, py - 1, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  const FW_OPENING = [
    { time: 0.16, x: 0.255, y: 0.28, color: "#ff71a0", heart: true },
    { time: 0.48, x: 0.745, y: 0.28, color: "#ffd95e", heart: false },
    { time: 1.33, x: 0.74, y: 0.64, color: "#72efdd", heart: true },
    { time: 1.83, x: 0.26, y: 0.60, color: "#c77dff", heart: false },
  ];
  const FW_COLORS = ["#ff4d6d", "#ffd95e", "#72efdd", "#c77dff", "#ffffff", "#ff9e3d", "#7be088"];

  function fwLaunch(x, targetY, col, { startY, feature = false, heart = false } = {}) {
    const h = window.innerHeight;
    fw.rockets.push({
      x,
      y: startY ?? h + 10,
      feature, heart,
      vx: (Math.random() - 0.5) * 30,
      vy: -(startY == null ? 360 + Math.random() * 140 : 270 + h * 0.24),
      targetY: targetY != null ? targetY : h * (0.12 + Math.random() * 0.35),
      col: col || FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      trail: 0,
    });
    if (!finaleCalm()) {
      finaleSound("firework_launch", feature ? 0.14 : 0.09);
    }
  }

  function fwExplode(x, y, col, big, feature, heart = false) {
    const soft = finaleSoft();
    const n = soft ? (feature ? 46 : 32) : feature ? 84 : big ? 70 : 48;
    const shape = heart ? 0 : feature ? 1 : Math.random();
    const scale = Math.max(0.7, Math.min(1.25, window.innerHeight / 400));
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
      const core = !soft && i % 4 === 0;
      const life = (feature ? 1.25 : 0.95) + Math.random() * 0.55;
      const gain = scale * (feature ? 1.18 : 1) * (soft ? 0.73 : 1);
      fw.parts.push({
        x, y, vx: vx * gain, vy: vy * gain,
        life, max: life, col,
        core, size: feature ? (core ? 4 : 3) : (core ? 3 : 2),
        twinkle: !soft && !feature && Math.random() < 0.25,
      });
    }
    if (!finaleCalm()) {
      finaleSound("firework", big ? 0.30 : 0.22);
    }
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
      fw.autoT = 0.85 + Math.random() * 0.67;
      const beat = fw.side++;
      const side = beat % 2;
      const x = w * ((side ? 0.25 : 0.75) + (Math.random() - 0.5) * 0.08);
      // Bring the opening palette back between spontaneous bursts, alternating sides.
      const accent = beat % 3 === 0 ? FW_OPENING[(beat / 3) % FW_OPENING.length] : null;
      fwLaunch(x, h * (0.25 + Math.random() * 0.33), accent?.color, {
        startY: h * 0.83, feature: !!accent, heart: !!accent?.heart,
      });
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
        fwExplode(r.x, r.y, r.col, r.feature || Math.random() < 0.3, r.feature, r.heart);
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
      ctx.globalAlpha = (finaleSoft() ? 0.73 : 1) * Math.max(0, Math.min(1, p.life / (p.max * 0.6)));
      const px = Math.round(p.x), py = Math.round(p.y);
      ctx.fillStyle = p.col;
      ctx.fillRect(px, py, p.size, p.size);
      if (p.core && p.life > p.max * 0.45) {
        ctx.fillStyle = "#fff2ce";
        ctx.fillRect(px + 1, py + 1, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    if (fw.parts.length > 720) fw.parts.splice(0, fw.parts.length - 720);
  }

  function syncFinaleMotion() {
    const button = $("btn-finale-motion");
    $("screen-finale").toggleAttribute("data-quiet-motion", finaleCalm());
    $("screen-finale").toggleAttribute("data-soft-motion", finaleSoft());
    if (button) {
      button.setAttribute("aria-pressed", String(finaleCalm()));
      button.textContent = finaleCalm() ? "Продолжить" : "Пауза";
    }
  }

  function bindFinaleInteractions() {
    const scr = $("screen-finale");
    if (!scr) return;
    let drag = null;
    let sparklePtr = null;
    $("btn-replay-finale")?.addEventListener("click", () => {
      if (state.screen !== "finale" || finaleCovered()) return;
      playSfx("confirm");
      finalePaused = false;
      stopFinaleCanvas();
      renderFinale();
      startFinaleCanvas();
    });

    $("btn-finale-motion")?.addEventListener("click", () => {
      if (state.screen !== "finale" || finaleCovered()) return;
      finalePaused = !finalePaused;
      playSfx(finalePaused ? "back" : "confirm");
      syncFinaleMotion();
    });
    scr.addEventListener("pointerdown", (e) => {
      if (state.screen !== "finale" || finaleCovered()) return;
      if (e.target.closest("button") || !e.isPrimary) return;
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
          lastFxX: e.clientX,
          lastFxY: e.clientY,
          isDrag: false,
        };
        try { scr.setPointerCapture(e.pointerId); } catch {}
        return;
      }
      if (finaleCalm()) return;
      sparklePtr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY };
      try { scr.setPointerCapture(e.pointerId); } catch {}
      finaleRipple(e.clientX, e.clientY, false);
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
          // Picking up one arriving print must not snap the other 58 to their destinations.
          drag.st.assembled = true;
          drag.card.style.opacity = "1";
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
          if (Math.hypot(e.clientX - drag.lastFxX, e.clientY - drag.lastFxY) >= 13) {
            finaleRipple(e.clientX, e.clientY, true, true);
            if (!finaleCalm()) fwSparkle(e.clientX, e.clientY, 2);
            drag.lastFxX = e.clientX;
            drag.lastFxY = e.clientY;
          }
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        const d = Math.hypot(e.clientX - sparklePtr.lx, e.clientY - sparklePtr.ly);
        if (Math.hypot(e.clientX - sparklePtr.sx, e.clientY - sparklePtr.sy) > 10) sparklePtr.moved = true;
        if (d < 8) return;
        const steps = Math.min(5, Math.max(1, Math.round(d / 12)));
        for (let i = 0; i < steps; i++) {
          const u = (i + 1) / steps;
          const x = sparklePtr.lx + (e.clientX - sparklePtr.lx) * u;
          const y = sparklePtr.ly + (e.clientY - sparklePtr.ly) * u;
          finaleRipple(x, y, (fw.touchHue % 3) === 0, true);
          if (!finaleCalm() && i === steps - 1) fwSparkle(x, y, 2);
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
          if (finaleHeart && finaleCalm()) layoutHeartPolaroids(true);
          else if (finaleHeart) {
            const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, finaleElapsed, st.baseRot);
            st.spring = {
              t: 0,
              dur: 0.56,
              offX: st.x - tgt.x,
              offY: st.y - tgt.y,
            };
            card.classList.add("is-springing");
          }
          if (!finaleCalm() && e.type === "pointerup") {
            finaleRipple(e.clientX, e.clientY, true);
            fwSparkle(e.clientX, e.clientY, 8);
          }
        } else if (e.type === "pointerup") {
          // Быстрый клик / тап (< 8px): открываем фото или видео-воспоминание!
          st.suppressClickUntil = performance.now() + 360;
          card.focus({ preventScroll: true });
          openMemoryList(st.mem.monthIndex, [st.mem], 0);
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        try { scr.releasePointerCapture(e.pointerId); } catch {}
        if (!sparklePtr.moved && e.type === "pointerup" && !finaleCalm()) {
          finaleRipple(e.clientX, e.clientY, true);
          if (!finaleSoft()) fwSparkle(e.clientX, e.clientY, 10);
        }
        sparklePtr = null;
      }
    };
    scr.addEventListener("pointerup", end);
    scr.addEventListener("pointercancel", end);
  }

  function drawFinaleGlow(ctx, w, h, elapsed, soft) {
    // Paper-lantern lights only in the upper side pockets, clear of the heart.
    const inset = Math.min(42, w * 0.055);
    const run = Math.min(150, w * 0.18);
    const ceiling = Math.max(12, Math.round(h * 0.051));
    const sag = Math.max(10, Math.min(22, h * 0.068));
    const strands = [
      { x: inset, dx: run, phase: 0 },
      { x: w - inset, dx: -run, phase: 2 },
    ];
    for (const strand of strands) {
      const pxAt = u => Math.round(strand.x + strand.dx * u);
      const pyAt = u => Math.round(ceiling + sag * Math.sin(u * Math.PI));
      ctx.fillStyle = "#644155";
      for (let k = 0; k < 18; k++) {
        const u = k / 18, v = (k + 1) / 18;
        ctx.fillRect(Math.min(pxAt(u), pxAt(v)), pyAt(u), Math.abs(pxAt(v) - pxAt(u)) + 1, 1);
      }
      for (let k = 0; k < 4; k++) {
        const u = (k + 1) / 5;
        const x = pxAt(u), y = pyAt(u) + 3;
        const shimmer = 0.73 + 0.12 * Math.sin(elapsed * (soft ? 0.32 : 0.68) + k * 0.9 + strand.phase);
        ctx.fillStyle = "#8c5a50";
        ctx.fillRect(x, y - 3, 1, 4);
        ctx.globalAlpha = shimmer * 0.20;
        ctx.fillStyle = "#f3a05d";
        ctx.fillRect(x - 5, y - 2, 11, 9);
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = k % 3 === 1 ? "#ffb78d" : "#ffd891";
        ctx.fillRect(x - 2, y, 5, 5);
        ctx.fillStyle = "#fff1c8";
        ctx.fillRect(x - 1, y + 1, 3, 2);
        ctx.globalAlpha = 1;
      }
    }
    // Warm fireflies drift only alongside the paper, never on top of it.
    for (let i = 0; i < 10; i++) {
      const edgeX = (i < 5 ? .18 : .82) * w;
      const x = Math.round(edgeX + (((i * 23) % 51) - 25) + Math.sin(elapsed * .48 + i * 1.31) * 11);
      const y = Math.round(h * (.62 + ((i * 17) % 22) * .01) + 8 * Math.cos(elapsed * .73 + i));
      ctx.globalAlpha = .26 + .28 * (.5 + .5 * Math.sin(elapsed * .9 + i * 1.9));
      ctx.fillStyle = "#ffc980";
      ctx.fillRect(x, y, 2, 2);
      if (i % 3 === 0) ctx.fillRect(x - 2, y + 1, 6, 1);
    }
    ctx.globalAlpha = 1;
  }

  function startFinaleCanvas() {
    if (!finaleOnTop() || finaleRun) return;
    const run = finaleRun = {raf:0, timers:new Set(), shots:new Set()};
    const canvas = $("finale-canvas");
    const ctx = canvas.getContext("2d");
    let lastTs = performance.now();
    let wasCalm = finaleCalm();
    let lastSize = "";
    let stageSize = "";

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round((canvas.clientWidth || window.innerWidth) * dpr);
      const height = Math.round((canvas.clientHeight || window.innerHeight) * dpr);
      const size = width + "x" + height;
      if (lastSize === size) return;
      lastSize = size;
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function draw(ts) {
      if (!finaleOwns(run)) { if (run === finaleRun) stopFinaleCanvas(); return; }
      if (rotationPaused !== isPortraitGameViewport()) syncRotationPause();
      const dt = Math.max(0, Math.min((ts - lastTs) / 1000, 0.05));
      lastTs = ts;
      if (finaleCovered()) {
        state.finaleAnimId = run.raf = requestAnimationFrame(draw);
        return;
      }
      const calm = finaleCalm();
      const stage = $("heart-stage");
      const soft = finaleSoft();
      $("screen-finale").toggleAttribute("data-soft-motion", soft);
      const nextStageSize = stage.clientWidth + "x" + stage.clientHeight;
      const layoutChanged = stageSize !== nextStageSize;
      if (layoutChanged && stageSize && finaleIntro.layout) layoutHeartPolaroids(true);
      stageSize = nextStageSize;
      resize();
      if (calm) {
        if (!stage.classList.contains("is-cycling")) finishFinaleAssembly(stage);
        if (!wasCalm || layoutChanged) fw.rockets.length = fw.parts.length = fw.interactive.length = 0;
        state.confetti.length = 0;
      } else {
        finaleElapsed += dt * (soft ? 0.64 : 1);
        finaleIntro.age += dt;
        if (!finaleIntro.layout) {
          layoutHeartPolaroids(false);
          finaleIntro.layout = true;
        }
        if (finaleIntro.age >= finaleIntro.readyAt && !stage.classList.contains("is-cycling")) {
          finishFinaleAssembly(stage);
        }
      }
      wasCalm = calm;
      const elapsed = finaleElapsed;
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (!calm) {
        const cue = FW_OPENING[finaleIntro.cue];
        if (cue && finaleIntro.age >= cue.time) {
          fwLaunch(w * cue.x, h * cue.y, cue.color, { startY: h * 0.65 + h * cue.y * 0.29, feature: true, heart: cue.heart });
          finaleIntro.cue++;
        }
      }
      ctx.clearRect(0, 0, w, h);
      drawFinaleGlow(ctx, w, h, elapsed, soft);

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
      if (finaleHeart && stage) {
        const breath = 1 + 0.028 * Math.sin(elapsed * 2.2);
        const stTop = stage.offsetTop || finaleHeart.stageTop || 0;
        const stLeft = stage.offsetLeft || finaleHeart.stageLeft || 0;
        const hCx = stLeft + finaleHeart.centerX;
        const hCy = stTop + finaleHeart.centerY;
        const auraR = Math.max(120, (finaleHeart.radiusApprox || 180) * 1.18 * breath);
        const grad = ctx.createRadialGradient(hCx, hCy, auraR * 0.08, hCx, hCy, auraR);
        grad.addColorStop(0, "rgba(255, 118, 158, 0.22)");
        grad.addColorStop(0.48, "rgba(255, 188, 134, 0.15)");
        grad.addColorStop(1, "rgba(24, 14, 28, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(0, hCx - auraR), Math.max(0, hCy - auraR), auraR * 2, auraR * 2);

        // Мягкие пиксельные искорки розового золота вдоль самого контура сердца
        for (let k = 0; k < 36; k++) {
          const uSpark = ((k / 36) + finaleOrbitPhase * 0.5) % 1;
          const ptS = sampleHeartPoint(finaleHeart, uSpark);
          const pxS = Math.round(stLeft + finaleHeart.centerX + (ptS.x - finaleHeart.centerX) * breath);
          const pyS = Math.round(stTop + finaleHeart.centerY + (ptS.y - finaleHeart.centerY) * breath);
          const pulseA = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(elapsed * 3.1 + k * 0.9));
          ctx.fillStyle = k % 2 === 0
            ? `rgba(255, 214, 153, ${pulseA.toFixed(2)})`
            : `rgba(255, 138, 174, ${pulseA.toFixed(2)})`;
          ctx.fillRect(pxS - 1, pyS - 1, 3, 3);
        }

        // Тёплое золотисто-розовое пульсирующее кольцо-ореол вокруг сердца
        if (!calm) {
          const haloWave = (elapsed * 0.36) % 1;
          const haloAlpha = (1 - haloWave) * (1 - haloWave) * (soft ? 0.16 : 0.26);
          const haloScale = (0.98 + haloWave * 0.26) * breath;
          ctx.strokeStyle = `rgba(255, 200, 152, ${haloAlpha.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 60; k++) {
            const ptH = sampleHeartPoint(finaleHeart, k / 60);
            const hx = stLeft + finaleHeart.centerX + (ptH.x - finaleHeart.centerX) * haloScale;
            const hy = stTop + finaleHeart.centerY + (ptH.y - finaleHeart.centerY) * haloScale;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();

          // Мерцающая звёздная пыль, плавно разлетающаяся от сердца
          fw.dustT -= dt;
          if (fw.dustT <= 0 && fw.stardust.length < (soft ? 28 : 56)) {
            fw.dustT = soft ? 0.16 : 0.08;
            const uDust = Math.random();
            const ptD = sampleHeartPoint(finaleHeart, uDust);
            const dx0 = ptD.x - finaleHeart.centerX;
            const dy0 = ptD.y - finaleHeart.centerY;
            const dLen = Math.max(1, Math.hypot(dx0, dy0));
            const spd = 10 + Math.random() * 18;
            fw.stardust.push({
              x: stLeft + ptD.x,
              y: stTop + ptD.y,
              vx: (dx0 / dLen) * spd + (Math.random() - 0.5) * 6,
              vy: (dy0 / dLen) * spd - 6 - Math.random() * 10,
              life: 1.6 + Math.random() * 1.4,
              max: 3.0,
              col: ["#ffe3a3", "#ffb0cb", "#fff6de", "#ffd08a"][Math.floor(Math.random() * 4)],
              sz: Math.random() < 0.35 ? 3 : 2,
              phase: Math.random() * Math.PI * 2,
            });
          }
          for (let i = fw.stardust.length - 1; i >= 0; i--) {
            const ds = fw.stardust[i];
            ds.x += ds.vx * dt;
            ds.y += ds.vy * dt;
            ds.life -= dt;
            if (ds.life <= 0) { fw.stardust.splice(i, 1); continue; }
            const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 6.5 + ds.phase));
            ctx.globalAlpha = Math.min(1, ds.life / 0.8) * tw * (soft ? 0.55 : 0.85);
            ctx.fillStyle = ds.col;
            const dxp = Math.round(ds.x), dyp = Math.round(ds.y);
            ctx.fillRect(dxp, dyp, ds.sz, ds.sz);
            if (ds.sz === 3 && tw > 0.72) {
              ctx.fillRect(dxp - 1, dyp + 1, 5, 1);
              ctx.fillRect(dxp + 1, dyp - 1, 1, 5);
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      if (!calm) {
        updateDrawFireworks(ctx, dt, w, h, elapsed);
        drawFinaleTouches(ctx, dt, soft);
      }

      // 3. Плавное непрерывное скольжение всех 59 карточек вдоль контура сердца + дыхание + упругий spring-back!
      if (!calm && stage && finaleHeart) {
        const cycling = stage.classList.contains("is-cycling");
        if (cycling) finaleOrbitPhase = (finaleOrbitPhase + dt * (soft ? 0.020 : 0.032)) % 1;
        for (let i = 0; i < finaleCardStates.length; i++) {
          const st = finaleCardStates[i];
          if (!st || st.dragging) continue;
          const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, elapsed, st.baseRot);
          let nx = tgt.x;
          let ny = tgt.y, tilt = tgt.tilt;
          if (!st.assembled) {
            const u = Math.max(0,Math.min(1,(finaleIntro.age - st.entryDelay) / .86));
            const ease = u*u*(3-2*u), left = 1-ease;
            // Each print floats in from its own short radial arc, ending precisely on
            // the breathing orbit, with zero relative velocity at the hand-off.
            const spread = soft ? .07 : .24;
            nx += left*((tgt.x-finaleHeart.centerX)*spread + (soft?0:Math.sin(st.idx*2.7)*11));
            ny += left*((tgt.y-finaleHeart.centerY)*spread + (soft?3:13));
            tilt += left*(soft?0:((st.idx%7)-3)*3);
            st.card.style.opacity = String(Math.min(1,ease*1.5));
            if (u===1) st.assembled = true;
          }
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
          st.card.style.setProperty("--rot", `${tilt.toFixed(2)}deg`);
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
      state.finaleAnimId = run.raf = requestAnimationFrame(draw);
    }
    state.finaleAnimId = run.raf = requestAnimationFrame(draw);
  }

  function stopFinaleCanvas() {
    const run = finaleRun;
    if (!run) return;
    finaleRun = null;
    cancelAnimationFrame(run.raf);
    state.finaleAnimId = null;
    for (const id of run.timers) clearTimeout(id);
    run.timers.clear();
    for (const cancel of run.shots) cancel();
    run.shots.clear();
    fw.rockets.length = fw.parts.length = fw.interactive.length = fw.stardust.length = 0;
    fw.dustT = 0; fw.autoT = 1.15;
    state.confetti.length = 0;
  }
  window.__mdStopFinale = stopFinaleCanvas;
  window.__mdResumeFinale = () => { if (finaleOnTop() && !document.hidden) startFinaleCanvas(); };

  function burstConfetti() {
    if (state.screen === "finale" && finaleCalm()) return;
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
    if (!isPortraitGameViewport() && !isCollapsibleDiaryMode()) setDiaryMobileOpen(false);
    if (state.screen === "calendar" && !calWalker.walking) {
      updateCalendarCursorClass(state.cursorDay);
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
    if (isStandalone || (studio && window.parent !== window)) {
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
    playSfx("confirm");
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
    playSfx("back");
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
    playSfx("page");
    state.currentMonthIdx = nextIdx;
    const mems = (DATA.months[nextIdx] && DATA.months[nextIdx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(state.currentMonthIdx);
    renderCalendar(state.currentMonthIdx);
  }
  $("btn-prev-month").addEventListener("click", () => stepOpenedMonth(-1));
  $("btn-next-month").addEventListener("click", () => stepOpenedMonth(1));

  $("btn-open-letter").addEventListener("click", () => {
    playSfx("page");
    $("letter-modal").classList.remove("hidden");
    $("letter-modal").querySelector(".letter-card").scrollTop = 0;
    $("letter-body").scrollTop = 0;
    burstConfetti();
  });
  const closeLetterWithCue = () => {
    if (!$("letter-modal").classList.contains("hidden")) playSfx("back");
    $("letter-modal").classList.add("hidden");
  };
  $("btn-letter-close").addEventListener("click", closeLetterWithCue);
  $("btn-letter-back").addEventListener("click", closeLetterWithCue);

  // ЭПИЛОГ • 2035: чёрная матовая Ауди на мосту в стиле GTA 6 (Вейс-Сити / Леонида)
  function ensureEpilogueLoaded(cb, unavailable) {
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
        s.src = (existingTag && existingTag.getAttribute("src")) || ("epilogue.js?v=" + encodeURIComponent(window.__MD_APP_VERSION || "131"));
        s.async = true;
        s.dataset.epilogueRetry = "1";
        document.head.appendChild(s);
      }
      if (tries < 60) setTimeout(poll, 100); else unavailable?.();
    };
    poll();
  }

  function openEpilogue() {
    if (!finaleOnTop()) return;
    epilogueOpening = true;
    stopFinaleCanvas();
    playSfx("page");
    ensureEpilogueLoaded(() => {
      epilogueOpening = false;
      if (!window.Epilogue || !finaleOnTop()) return;
      $("letter-modal").classList.add("hidden");
      stopFinaleCanvas();
      Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
      const resume = () => {
        audioSettings = readAudioSettings();
        ambientMusic.on = Boolean(audioSettings.enabled);
        Sfx.syncBuses(false);
        syncMusicButtons();
        if (state.screen === "finale") startFinaleCanvas();
      };
      const launchDacha = (fromEpilogue) => {
        if (window.Seasons && typeof window.Seasons.openDacha === "function") {
          window.Seasons.openDacha({ storage: localStorage, fromEpilogue: Boolean(fromEpilogue), onClose: resume });
        } else if (window.Seasons && typeof window.Seasons.garden === "function") {
          window.Seasons.garden(localStorage, resume);
        } else {
          resume();
        }
      };
      window.Epilogue.start((garden) => {
        if (garden) launchDacha(true);
        else resume();
      }, {
        onContinueToFarm: () => launchDacha(true),
      });
    }, () => { epilogueOpening = false; window.__mdResumeFinale?.(); });
  }
  function openDachaDirect() {
    playSfx("page");
    $("letter-modal").classList.add("hidden");
    stopFinaleCanvas();
    Sfx.updateNature("none", 0, 0, 0);
    Sfx.stopEngine();
    const resume = () => { if (state.screen === "finale") startFinaleCanvas(); };
    if (window.Seasons && typeof window.Seasons.openDacha === "function") {
      window.Seasons.openDacha({ storage: localStorage, fromEpilogue: false, onClose: resume });
    } else if (window.Seasons && typeof window.Seasons.garden === "function") {
      window.Seasons.garden(localStorage, resume);
    }
  }
  if ($("btn-epilogue")) $("btn-epilogue").addEventListener("click", openEpilogue);
  if ($("btn-letter-epilogue")) $("btn-letter-epilogue").addEventListener("click", openEpilogue);
  if ($("btn-dacha")) $("btn-dacha").addEventListener("click", openDachaDirect);
  bindFinaleInteractions();
  $("btn-restart").addEventListener("click", () => {
    $("letter-modal").classList.add("hidden");
    showScreen("title");
  });

  // Observe only actual dialog roots, not the HUD and its per-frame class updates.
  const uiDialogs = Array.from(document.querySelectorAll('#app [role="dialog"][aria-modal="true"], #diary-panel-body'));
  const focusReturns = new WeakMap();
  const uiInert = new Set();
  let activeUiDialog = null;
  function isolateUiDialog(dialog) {
    const scopes = new Set();
    for (let node = dialog; node && node !== $("app"); node = node.parentElement) {
      if (!node.parentElement) break;
      for (const sibling of node.parentElement.children) {
        if (sibling !== node) scopes.add(sibling);
      }
    }
    for (const el of uiInert) {
      if (!scopes.has(el)) {
        el.inert = false;
        uiInert.delete(el);
      }
    }
    for (const el of scopes) {
      if (!el.inert) {
        el.inert = true;
        uiInert.add(el);
      }
    }
  }
  const isUiVisible = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility === "visible");
  const tabbables = (dialog) => Array.from(dialog.querySelectorAll('button, a[href], input, select, textarea, [tabindex]'))
    .filter((el) => !el.disabled && el.tabIndex >= 0 && isUiVisible(el));
  function focusDialogEntry(dialog) {
    const first = dialog.querySelector('#btn-diary-close, [aria-label^="Закрыть"]') || tabbables(dialog)[0];
    if (first && isUiVisible(first)) first.focus({ preventScroll: true });
  }
  function syncUiDialogFocus() {
    const next = uiDialogs.slice().reverse().find((el) => el.getAttribute("aria-modal") === "true" && isUiVisible(el)) || null;
    if (next === activeUiDialog) return;
    const prev = activeUiDialog;
    const priorFocus = prev && focusReturns.get(prev);
    const currentFocus = document.activeElement;
    activeUiDialog = next;
    isolateUiDialog(next);
    if (next) {
      if (priorFocus && next.contains(priorFocus) && isUiVisible(priorFocus)) {
        priorFocus.focus({ preventScroll: true });
      } else if (!next.contains(currentFocus)) {
        let opener = next.id === "diary-panel-body" ? $("btn-diary-toggle") : currentFocus;
        // A replacement sibling dialog (Settings → Wardrobe) inherits the original opener.
        if (prev && !isUiVisible(prev) && (!opener || opener === document.body || prev.contains(opener))) opener = priorFocus;
        if (opener && opener !== document.body) focusReturns.set(next, opener);
        else focusReturns.delete(next);
        focusDialogEntry(next);
      }
    } else if (!isSoundSettingsPanelOpen()) {
      if (isUiVisible(priorFocus)) priorFocus.focus({ preventScroll: true });
      else if (prev?.id === "diary-panel-body" && isUiVisible($("tab-btn-quests"))) $("tab-btn-quests").focus({ preventScroll: true });
    }
  }
  const uiDialogObserver = new MutationObserver(syncUiDialogFocus);
  uiDialogs.forEach((dialog) => uiDialogObserver.observe(dialog, { attributes: true, attributeFilter: ["class", "aria-modal"] }));
  document.addEventListener("focusin", (event) => {
    if (activeUiDialog && isUiVisible(activeUiDialog) && !activeUiDialog.contains(event.target)) focusDialogEntry(activeUiDialog);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !activeUiDialog || !isUiVisible(activeUiDialog)) return;
    const items = tabbables(activeUiDialog);
    const index = items.indexOf(document.activeElement);
    if (!items.length || index === -1 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
      event.preventDefault();
      (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
    }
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
    if (isIosInstallRequired() || rotationPaused) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (isSoundSettingsPanelOpen()) {
      if (e.key === "Escape") { e.preventDefault(); playSfx("back"); closeSoundSettingsPanel(); }
      return; // Give native range controls their arrow keys; no map hotkeys here.
    }
    if (isDiaryReading()) {
      if (e.key === "Escape") { e.preventDefault(); playSfx("back"); setDiaryMobileOpen(false); }
      return;
    }
    if (state.seasonActive) return;
    const ac = actionCode(e), mc = movementCode(e);
    const mapInput = state.screen === "map" && !isAnyModalOpen();
    const exitKey = mapInput && ac === "KeyE" && state.trailCar.driving && !state.dialogueSeq;
    if (mapInput && mc) {
      heldMoveKeys.add(mc);
      if (state.dialogueSeq || movementNeedsUp.has(mc)) { movementNeedsUp.add(mc); e.preventDefault(); return; }
    }
    if (mapInput && (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.key === "Shift")) heldShiftKeys.add(e.code || "Shift");
    if (mapInput) state.input.sprint = !state.dialogueSeq && (heldShiftKeys.size > 0 || e.shiftKey);
    if (mapInput && ac) {
      if (e.repeat) { e.preventDefault(); return; }
      const nativeControl=e.target?.closest?.("button,a,input,select,textarea,[contenteditable]");
      if ((!state.dialogue.active || nativeControl?.matches(":focus-visible")) && !state.dialogueSeq && !state.overlayActive && !state.cinematic && !state.storyCutscene && !state.porchScene &&
        (ac === "Space" || ac.includes("Enter")) && nativeControl && !nativeControl.matches("#map-focus-action,#btn-map-action,#rpg-dialogue") && !needsActionRelease) return;
      const held = heldActionKeys.has(ac);
      heldActionKeys.add(ac);
      e.preventDefault();
      if (held || needsActionRelease) return;
      if (!exitKey && (advanceActiveDialogue() || dialogueReleaseGuard())) return;
    }
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      if (e.key === "Escape" || ac) {
        e.preventDefault();
        playSfx("click");
        state.overlaySkipFn();
      }
      return;
    }
    if (state.screen === "map" && (state.cinematic || state.storyCutscene || state.porchScene)) {
      if (e.key === "Escape" || ac) {
        e.preventDefault();
        skipCinematic();
      }
      return;
    }
    if (e.key === "Escape") {
      if ($("wardrobe-modal") && !$("wardrobe-modal").classList.contains("hidden")) closeWardrobeModal();
      else if ($("game-settings-modal") && !$("game-settings-modal").classList.contains("hidden")) closeGameSettingsModal();
      else if (!$("memory-modal").classList.contains("hidden")) closeMemoryModal();
      else if (window.FinaleGallery?.isOpen()) window.FinaleGallery.close(true);
      else if (!$("letter-modal").classList.contains("hidden")) closeLetterWithCue();
      else if (!$("editor-modal").classList.contains("hidden")) $("editor-modal").classList.add("hidden");
      else if (!$("places-modal").classList.contains("hidden")) $("places-modal").classList.add("hidden");
      else if (state.screen === "map" && state.dialogueSeq) { e.preventDefault(); playSfx("click"); finishDialogueSeq(); }
      else if (state.screen === "map" && state.yardQuest) { e.preventDefault(); leaveYardChallenge(); }
      else if (state.screen === "map" && state.gymLive) stopGymLive();
      else if (state.screen === "map" && state.interior) exitInterior();
      return;
    }

    if (state.screen === "map" && !isAnyModalOpen()) {
      const k = e.key.toLowerCase();
      if (state.dialogueSeq) return;
      if (e.key === "ArrowUp" || k === "w" || k === "ц") { state.input.up = true; e.preventDefault(); }
      else if (e.key === "ArrowDown" || k === "s" || k === "ы") { state.input.down = true; e.preventDefault(); }
      else if (e.key === "ArrowLeft" || k === "a" || k === "ф") { state.input.left = true; e.preventDefault(); }
      else if (e.key === "ArrowRight" || k === "d" || k === "в") { state.input.right = true; e.preventDefault(); }
      else if (e.key === "Shift" && (state.schoolQuest?.stage === "boss_fight" || state.yardQuest?.stage === "fight")) {
        e.preventDefault();
        if (state.schoolQuest?.stage === "boss_fight") schoolScenarioDash();
        else yardScenarioDash();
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
      else if (exitKey) {
        // Passenger chatter hides the proximity prompt; parking is a driver command, not a nearby object.
        if (!state.transitioning && !state.overlayActive && !state.trail.bannerActive && performance.now() >= interactCooldownUntil) toggleTrailCar();
      }
      else if (ac && (state.schoolQuest || state.yardQuest || state.gymLive || state.nearSpot)) {
        e.preventDefault(); triggerMapAction();
      }
      return;
    }

    if ((state.screen === "calendar" || state.screen === "finale") && !$("memory-modal").classList.contains("hidden")) {
      if (!document.fullscreenElement && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        $(e.key === "ArrowLeft" ? "btn-mem-prev" : "btn-mem-next").click();
      }
      return;
    }
    if (state.screen === "calendar") {
      if (isAnyModalOpen()) return;
      const calDir = calKeyToDir(e);
      if (calDir) {
        e.preventDefault();
        const prevIdx = calHeldDirs.indexOf(calDir);
        if (prevIdx !== -1) calHeldDirs.splice(prevIdx, 1);
        calHeldDirs.push(calDir);
        calWalker.pendingDay = null;
        calWalker.pendingOpen = false;
        calWalker.onArrive = null;
        if (!e.repeat) {
          if (!calWalker.walking) walkCalStepInDir(calDir, false);
          else calWalker.queuedDir = calDir;
        }
      } else if (e.key === "Enter" || e.key === " ") {
        if (e.target?.closest?.("button,input,select,textarea,a,[role=button],[role=slider]")) return;
        const m = DATA.months[state.currentMonthIdx];
        const list = (m.memories || []).filter((x) => x.day === state.cursorDay);
        if (list.length) { e.preventDefault(); openMemoryList(state.currentMonthIdx, list, 0); }
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const ac = actionCode(e), mc = movementCode(e);
    const calDir = calKeyToDir(e);
    if (calDir) {
      const idx = calHeldDirs.indexOf(calDir);
      if (idx !== -1) calHeldDirs.splice(idx, 1);
    }
    if (ac && heldActionKeys.delete(ac)) {
      e.preventDefault();
      if (!heldActionKeys.size) needsActionRelease = false;
    }
    if (mc) { heldMoveKeys.delete(mc); movementNeedsUp.delete(mc); }
    if (e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      heldShiftKeys.delete(e.code || "Shift");
      state.input.sprint = heldShiftKeys.size > 0;
    }
    const k = e.key.toLowerCase();
    if (e.key === "ArrowUp" || k === "w" || k === "ц") state.input.up = false;
    else if (e.key === "ArrowDown" || k === "s" || k === "ы") state.input.down = false;
    else if (e.key === "ArrowLeft" || k === "a" || k === "ф") state.input.left = false;
    else if (e.key === "ArrowRight" || k === "d" || k === "в") state.input.right = false;
    else if (e.key === " ") state.input.drift = false;
  }, true); // Release even when a newly opened scene handles keyup in its subtree.

  /* ==================== ВСТРОЕННЫЙ РЕДАКТОР  ==================== */
  let editorMonthIdx = 0;

  function openEditor() {
    clearInputs();
    editorMonthIdx = state.currentMonthIdx;
    fillEditorGeneral();
    const sel = $("ed-month-select");
    sel.innerHTML = DATA.months.map((m, i) => `<option value="${i}">${i + 1}. ${escapeHtml(m.name)} (${escapeHtml(m.place || "")})</option>`).join("");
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

  $("btn-open-editor").addEventListener("click", () => {
    if (window.MDContent && location.protocol !== "file:") location.assign(new URL("admin/", window.MDContent.baseURL));
    else openEditor();
  });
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
    const focusedItem = grid.contains(document.activeElement) ? document.activeElement.dataset.wardrobeItem : null;
    grid.innerHTML = "";
    list.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wd-item-card" + (item.id === cur ? " is-selected" : "");
      btn.dataset.wardrobeItem = item.id;
      btn.setAttribute("aria-pressed", item.id === cur ? "true" : "false");
      const sw = document.createElement("span");
      sw.className = "wd-swatch";
      sw.style.backgroundColor = WD_SWATCHES[item.id] || "#d6be96";
      const lbl = document.createElement("span");
      lbl.textContent = item.label;
      btn.appendChild(sw);
      btn.appendChild(lbl);
      btn.addEventListener("click", () => {
        Sfx.play("action_fabric", 0.22);
        S.setWardrobe(wdUi.hero, { [wdUi.slot]: item.id });
        renderWardrobeItems();
      });
      grid.appendChild(btn);
      if (focusedItem === item.id) btn.focus({ preventScroll: true });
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
        const selected = btn.getAttribute("data-gset-val") === gameSettings[key];
        btn.classList.toggle("is-active", selected);
        btn.setAttribute("aria-pressed", String(selected));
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
  if ($("btn-gset-open-sound")) {
    $("btn-gset-open-sound").addEventListener("click", () => {
      playSfx("click");
      closeGameSettingsModal();
      const entryId = state.screen === "title" ? "btn-title-settings"
        : (state.interior ? "btn-map-settings" : "btn-trail-settings");
      toggleSoundSettingsPanel($(entryId));
    });
  }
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
  // Only legacy saves without the explicit completion list infer the old mandatory fight from November.
  if ((!Array.isArray(state.story.completed) && state.story.nov) || state.achievements.has("yard_hero")) state.gymDone.add("yard_gopniks");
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
  syncRotationPause();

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
        ...defaultStory(),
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
            if (scr !== "calendar" || state.currentMonthIdx !== mi || state.cursorDay !== found.day) {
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
      carTransfer: state.actionCutscene && state.actionCutscene.transfer ? getTrailCarTransferFrame(state.actionCutscene) : null,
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
      camX: Number((state.camera && state.camera.x) || 0),
      camY: Number((state.camera && state.camera.y) || 0),
      speaker: speakingActor(),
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
      dialogueActive: () => Boolean(state.dialogue.active),
      dialogueText: () => (state.dialogue.active ? state.dialogue.fullText : ""),
      dialogueSpeaker: () => (state.dialogue.active ? state.dialogue.displayName : ""),
      talkedHouses: () => [...(state.story.talkedHouses || [])],
      talkedNpcs: () => [...(state.story.talkedNpcs || [])],
      calWalker: () => ({
        day: calWalker.day,
        ...dayToRC(calWalker.day),
        x: Math.round(calWalker.x),
        y: Math.round(calWalker.y),
        dir: calWalker.dir,
        walking: calWalker.walking,
        offset: calWalker.offset,
        daysInMonth: calWalker.daysInMonth,
      }),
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
    syncSideQuestItemsToWorld();

    window.__mdBootReady = true;

    // Live zero-reload studio bridge for /admin/ (isolated progress & muted audio by default)
    if (studio) {
      let ringEl = null;
      let ringSpec = null;
      let studioFieldState = { fieldId: null, lineWho: null, lineValue: null, memId: null, monthIdx: -1 };

      function ensureStudioRing() {
        if (ringEl && document.body.contains(ringEl)) return ringEl;
        ringEl = document.createElement("div");
        ringEl.id = "studio-focus-ring";
        ringEl.setAttribute("aria-hidden", "true");
        ringEl.style.cssText = [
          "position:fixed",
          "left:0",
          "top:0",
          "width:0",
          "height:0",
          "pointer-events:none",
          "z-index:99999",
          "border:2px solid #ffe066",
          "box-shadow:0 0 0 2px #1c2420, 0 0 12px rgba(255,224,102,0.55)",
          "border-radius:6px",
          "box-sizing:border-box",
          "display:none",
        ].join(";");
        document.body.appendChild(ringEl);
        return ringEl;
      }

      function hideStudioRing() {
        ringSpec = null;
        if (ringEl) ringEl.style.display = "none";
      }

      function trackStudioRing() {
        if (ringSpec) {
          const el = ensureStudioRing();
          let box = null;
          if (ringSpec.kind === "dom") {
            const target = typeof ringSpec.selector === "function"
              ? ringSpec.selector()
              : (ringSpec.selector.startsWith("#") ? $(ringSpec.selector.slice(1)) : document.querySelector(ringSpec.selector));
            if (target && !target.classList.contains("hidden")) {
              const r = target.getBoundingClientRect();
              if (r.width > 1 && r.height > 1) {
                box = { x: r.left - 3, y: r.top - 3, w: r.width + 6, h: r.height + 6 };
              }
            }
          } else if (ringSpec.kind === "actor") {
            const cv = $("map-canvas");
            const act = drawnActors[ringSpec.actorKey] || speakingActor();
            if (cv && act && state.screen === "map" && state.lastViewW > 0 && state.lastViewH > 0) {
              const r = cv.getBoundingClientRect();
              const sx = r.width / state.lastViewW;
              const sy = r.height / state.lastViewH;
              const camX = state.camera?.x || 0;
              const camY = state.camera?.y || 0;
              const cx = r.left + (act.x - camX) * sx;
              const cy = r.top + (act.y - (act.height || 56) * 0.55 - camY) * sy;
              const bw = Math.max(28, 42 * sx);
              const bh = Math.max(36, ((act.height || 58) + 12) * sy);
              if (cx + bw > r.left && cx - bw < r.right && cy + bh > r.top && cy - bh < r.bottom) {
                box = { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
              }
            }
          }
          if (box) {
            el.style.display = "block";
            el.style.transform = `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)`;
            el.style.width = `${Math.round(box.w)}px`;
            el.style.height = `${Math.round(box.h)}px`;
          } else {
            el.style.display = "none";
          }
        }
        requestAnimationFrame(trackStudioRing);
      }
      requestAnimationFrame(trackStudioRing);

      function inferLineContext(row) {
        const lbl = String(row.label || "").toLowerCase();
        const txt = String(row.value || "").toLowerCase();
        const combined = lbl + " " + txt;
        const who = Object.keys(SPEAKER_NAMES).find((k) =>
          lbl.includes(SPEAKER_NAMES[k].trim().toLowerCase().split(" ")[0])
        ) || (combined.includes("даша") && lbl.startsWith("даша") ? "dasha"
          : (combined.includes("миша") && lbl.startsWith("миша") ? "misha" : "misha"));
        let interior = null;
        if (who === "koroleva" || combined.includes("гимназ") || combined.includes("урок") || combined.includes("доск")) interior = "school";
        else if (who === "cashier" || combined.includes("к&б") || combined.includes("газяв") || combined.includes("хрумк")) interior = "kb_shop";
        else if (combined.includes("кофей") || combined.includes("раф") || combined.includes("какао")) interior = "coffee_shop";
        else if (combined.includes("пекарн") || combined.includes("круассан")) interior = "bakery_shop";
        else if (combined.includes("цветоч") || combined.includes("оранжере") || combined.includes("пион")) interior = "flower_shop";
        else if (combined.includes("астрон") || combined.includes("тренаж") || combined.includes("растяж")) interior = "gym";
        else if (combined.includes("подъезд") || combined.includes("лестниц") || combined.includes("квартир")) interior = "podiezd";
        else if (who === "gopnik" || combined.includes("гопник") || combined.includes("двор") || combined.includes("мира, 18")) interior = "dasha_house";
        return {who:row.who || who, interior:row.interior || (row.location === "world" ? null : interior)};
      }

      function openStudioInterior(landmarkId, pos) {
        if (!window.TrailWorld || !window.PixelInteriors?.has(landmarkId)) return false;
        if (state.screen !== "map") showScreen("map");
        const place = () => {
          if (pos && state.interior && state.interior.landmark === landmarkId) {
            state.player.x = pos.x;
            state.player.y = pos.y;
            state.player.target = null;
            state.player.path = [];
            state.camFocus = { x: pos.x, y: pos.y };
          }
        };
        if (state.interior && state.interior.landmark === landmarkId) {
          place();
          return true;
        }
        let bSpot = window.TrailWorld.spots.find((sp) => sp.kind === "building" && sp.landmark === landmarkId);
        if (!bSpot && landmarkId === "podiezd") {
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "b-dasha");
          if (dSpot) bSpot = { ...dSpot, id: "b-podiezd", landmark: "podiezd" };
        }
        if (!bSpot) return false;
        enterInteriorImmediate(bSpot, { skipIntro: true });
        place();
        return true;
      }

      function applyMemoryModalInPlace(monthIdx, memId) {
        const m = DATA.months[monthIdx];
        if (!m) return false;
        const mem = (m.memories || []).find((x) => x.id === memId);
        if (!mem) return false;
        const modal = $("memory-modal");
        if (modal.classList.contains("hidden") || !state.activeMemList.length || state.activeMemList[state.activeMemIndex]?.id !== memId) {
          const dayList = (m.memories || []).filter((x) => x.day === mem.day);
          const idx = Math.max(0, dayList.findIndex((x) => x.id === memId));
          openMemoryList(monthIdx, dayList.length ? dayList : [mem], idx);
          return true;
        }
        // Preserve video playback time & scroll state by updating changed fields in-place!
        state.activeMemList[state.activeMemIndex] = { ...mem, monthIndex: monthIdx };
        const badge = $("mem-badge");
        if (mem.badge) {
          badge.textContent = mem.badge;
          badge.className = `mem-badge badge-${mem.badgeColor || "pink"}`;
        } else {
          badge.className = "mem-badge hidden";
        }
        $("mem-caption").textContent = mem.caption || "";
        $("mem-date").textContent = mem.day && monthIdx >= 0 ? formatRuDate(monthIdx, mem.day) : "";
        const frame = $("mem-media-frame");
        if (frame) frame.classList.toggle("is-circle", !!(state.screen !== "finale" && mem.type === "video" && mem.isCircle));
        const desiredSrc = resolveMediaSrc(mem.src);
        const absDesired = desiredSrc ? new URL(desiredSrc, document.baseURI).href : "";
        const img = $("mem-img");
        if (mem.type === "video") {
          if (memVideo.classList.contains("hidden") || memVideo.currentSrc !== absDesired) {
            renderActiveMemory();
          }
        } else {
          if (img.classList.contains("hidden") || img.currentSrc !== absDesired) {
            renderActiveMemory();
          }
        }
        return true;
      }

      window.__mdStudioSync = function (payload) {
        if (!payload || !payload.doc || !window.MDContent) return { ok: false, message: "Нет данных для предпросмотра." };
        // 1. Sync locally selected photos/videos/audio from /admin/ before publishing
        previewUrls.clear();
        if (payload.localMedia && typeof payload.localMedia === "object") {
          for (const [path, url] of Object.entries(payload.localMedia)) {
            if (path && url) previewUrls.set(path, url);
          }
        }
        // 2. Preserve scroll positions before hot-applying data
        const letterBody = $("letter-body");
        const savedLetterScroll = letterBody ? letterBody.scrollTop : 0;
        const calWrap = $("cal-grid-wrap");
        const savedCalScroll = calWrap ? calWrap.scrollTop : 0;

        // 3. Hot-apply draft or published doc without reloading iframe
        try {
          window.MDContent.apply(payload.doc);
          DATA = window.LOVE_DATA;
        } catch (err) {
          return { ok: false, message: "Невалидный черновик: " + String(err?.message || err) };
        }
        applyMetaUI();
        if (letterBody) letterBody.scrollTop = savedLetterScroll;

        const fieldId = payload.fieldId || studioFieldState.fieldId;
        const row = window.MDContent.catalog().find((r) => r.id === fieldId);
        if (!row) {
          hideStudioRing();
          return { ok: true, message: "Поле применено." };
        }
        const forceContext = Boolean(payload.forceContext || studioFieldState.fieldId !== fieldId);
        studioFieldState.fieldId = fieldId;
        const [kind, key, prop] = fieldId.split(".");
        const mi = DATA.months.findIndex((m) => String(m.id) === String(row.monthId ?? key));
        let message = "Сцена обновлена в реальном контексте без перезагрузки.";

        if (kind === "line") {
          const ctxInfo = inferLineContext(row);
          if (forceContext) {
            state.dialogueSeq=null;
            document.body.classList.remove("dialogue-seq-open");
            closeMemoryModal();
            $("letter-modal")?.classList.add("hidden");
            if (ctxInfo.interior) {
              const targetPos = ctxInfo.interior === "school"
                ? { x: 640, y: 295 }
                : ctxInfo.interior === "kb_shop"
                  ? { x: 760, y: 265 }
                  : null;
              openStudioInterior(ctxInfo.interior, targetPos);
            } else {
              if (state.interior) state.interior = null;
              if (state.screen !== "map") showScreen("map");
              if (state.player.x < 120 || state.player.x > 3700) {
                state.player.x = 1160;
                state.player.y = 640;
              }
            }
          }
          // Keep the source identity across before/after, even when only the
          // speaker or portrait changed and the line itself did not.
          if (row.optionalReply && !window.MDContent.lineFor?.(row.id)?.trim()) {
            hideDialogue(); hideStudioRing(); ringSpec=null;
            return {ok:true, message:"Ответ не задан: в игре продавец не прерывает заказ."};
          }
          showDialogue(row.who || ctxInfo.who, row.value, {
            sourceId: row.id, avatar:row.avatar, timer:90,
            speaker:row.speakerLabel || (ctxInfo.who === "npc" ? row.label : undefined),
          });
          completeDialogueReveal(state.dialogue);
          ringSpec = { kind: "dom", selector: "#rpg-dialogue" };
          message = ctxInfo.interior === "school"
            ? "Реплика показана в классе гимназии без перезагрузки."
            : ctxInfo.interior === "kb_shop"
              ? "Реплика показана в магазине К&Б без перезагрузки."
              : "Реплика обновляется прямо в живой сцене.";
        } else if (kind === "memory") {
          const monthIdx = mi >= 0 ? mi : 0;
          if (forceContext || state.screen !== "calendar" || state.currentMonthIdx !== monthIdx) {
            $("letter-modal")?.classList.add("hidden");
            state.currentMonthIdx = monthIdx;
            if (state.screen !== "calendar") showScreen("calendar");
            else renderCalendar(monthIdx);
          } else {
            renderCalendar(monthIdx);
          }
          if (calWrap) calWrap.scrollTop = savedCalScroll;
          const openModalProps = ["caption", "badge", "badgeColor", "src", "type", "isCircle"];
          const m = DATA.months[monthIdx];
          const memObj = (m?.memories || []).find((x) => x.id === row.memoryId);
          if (!memObj) {
            closeMemoryModal();
            ringSpec = { kind: "dom", selector: "#cal-grid" };
            message = "Воспоминание скрыто (Показывать = Выключено) — показано состояние календаря.";
          } else if (openModalProps.includes(prop)) {
            applyMemoryModalInPlace(monthIdx, row.memoryId);
            const selMap = {
              caption: "#mem-caption",
              badge: "#mem-badge",
              badgeColor: "#mem-badge",
              src: "#mem-media-frame",
              type: "#mem-media-frame",
              isCircle: "#mem-media-frame",
            };
            ringSpec = { kind: "dom", selector: selMap[prop] || "#mem-media-frame" };
            message = "Изменение отображается прямо в открытом воспоминании (локальные файлы поддерживаются).";
          } else {
            closeMemoryModal();
            const dayNum = memObj.day;
            ringSpec = { kind: "dom", selector: () => document.querySelector(`.cal-cell[data-day="${dayNum}"]`) || $("cal-grid") };
            message = `Показана ячейка ${dayNum}-го числа в календаре главы.`;
          }
        } else if (kind === "voice") {
          const monthIdx = mi >= 0 ? mi : 0;
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          state.currentMonthIdx = monthIdx;
          if (state.screen !== "calendar") showScreen("calendar");
          else renderCalendar(monthIdx);
          if (calWrap) calWrap.scrollTop = savedCalScroll;
          ringSpec = { kind: "dom", selector: "#voice-bar" };
          message = "Голосовой плеер главы обновлён на месте.";
        } else if (kind === "month") {
          const monthIdx = mi >= 0 ? mi : 0;
          if (["mapX", "mapY", "season", "landmark"].includes(prop)) {
            hideStudioRing();
            message = "Неподдерживаемо в мгновенном превью: координаты/сезон/объект главы на 2D-карте пересобираются при полном запуске («Проверить в игре»).";
            return { ok: true, unsupported: true, message };
          }
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          state.currentMonthIdx = monthIdx;
          if (state.screen !== "calendar") showScreen("calendar");
          else renderCalendar(monthIdx);
          if (calWrap) calWrap.scrollTop = savedCalScroll;
          const sel = { name: "#cal-month-title", subtitle: "#cal-subtitle", place: "#cal-place-tag", additions: "#cal-grid" }[prop] || "#cal-grid";
          ringSpec = { kind: "dom", selector: sel };
          message = prop === "additions"
            ? "Добавленные фото и видео видны в сетке календаря месяца."
            : "Заголовок и детали главы обновлены на месте.";
        } else if (fieldId === "meta.finaleTitle" || fieldId === "meta.finaleLetter") {
          closeMemoryModal();
          if (state.screen !== "finale") showScreen("finale");
          const lm = $("letter-modal");
          if (lm && lm.classList.contains("hidden")) {
            lm.classList.remove("hidden");
          }
          if (letterBody) letterBody.scrollTop = savedLetterScroll;
          ringSpec = { kind: "dom", selector: fieldId === "meta.finaleTitle" ? "#letter-title" : "#letter-body" };
          message = "Изменение видно прямо в открытом новогоднем письме с сохранением прокрутки.";
        } else if (fieldId === "finale.extraPhotos") {
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          if (state.screen !== "finale") showScreen("finale");
          ringSpec = { kind: "dom", selector: "#finale-canvas" };
          message = "Финальное сердце обновлено (для полной пересборки коллажа с новыми локальными фото нажмите «Заново»).";
        } else if (fieldId === "meta.boyName" || fieldId === "meta.girlName") {
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          if (state.interior) state.interior = null;
          if (state.screen !== "map") showScreen("map");
          ringSpec = { kind: "actor", actorKey: fieldId === "meta.boyName" ? "misha" : "dasha" };
          message = "Кольцо привязано к герою на карте и следует за камерой.";
        } else if (fieldId === "meta.year") {
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          if (state.screen !== "calendar") showScreen("calendar");
          else renderCalendar(state.currentMonthIdx);
          ringSpec = { kind: "dom", selector: "#cal-month-title" };
          message = "Год обновлён прямо в заголовке календаря.";
        } else if (["meta.titleLeft", "meta.titleRight", "meta.subtitle", "meta.showEditorButton"].includes(fieldId)) {
          closeMemoryModal();
          $("letter-modal")?.classList.add("hidden");
          if (state.screen !== "title") showScreen("title");
          if (fieldId === "meta.showEditorButton" && !DATA.meta.showEditorButton) {
            hideStudioRing();
            message = "Кнопка редактора скрыта (Выключено) — переключите на «Включено», чтобы увидеть её на стартовом экране.";
          } else {
            const sel = {
              "meta.titleLeft": "#title-left",
              "meta.titleRight": "#title-right",
              "meta.subtitle": "#title-subtitle",
              "meta.showEditorButton": "#btn-open-editor",
            }[fieldId];
            ringSpec = { kind: "dom", selector: sel };
            message = "Стартовый экран обновлён без перезагрузки.";
          }
        } else {
          hideStudioRing();
          message = "Для этого поля нет отдельной сцены предпросмотра — используйте «Проверить в игре».";
        }
        return { ok: true, message };
      };

      // Support direct initial URL field open if opened standalone (?preview=admin&field=...)
      if (q.has("field") && !q.has("embed")) {
        const initDoc = { version: 1, values: {} };
        try {
          const raw = window.localStorage.getItem(window.MDContent.draftKey);
          if (raw) Object.assign(initDoc, JSON.parse(raw));
        } catch {}
        window.__mdStudioSync({ doc: initDoc, fieldId: q.get("field"), mode: "after", forceContext: true, localMedia: {} });
      }
    }
  })();
})();
