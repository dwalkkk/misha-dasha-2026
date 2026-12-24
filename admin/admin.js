(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const K = window.MDContent;
  const blank = () => ({ version: 1, values: {} });
  const cp = (x) => JSON.parse(JSON.stringify(x));
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const norm = (s) => String(s ?? "").toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
  const str = (v) => (typeof v === "string" ? v : v === undefined ? "" : JSON.stringify(v, null, 2));

  function el(tag, cls, txt) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function btn(txt, fn, cls) {
    const b = el("button", cls, txt);
    b.type = "button";
    b.onclick = fn;
    return b;
  }

  const TYPES = {
    text: "Текст",
    multiline: "Текст",
    image: "Фото",
    video: "Видео",
    audio: "Аудио",
    media: "Медиа",
    number: "Число",
    boolean: "Переключатель",
    select: "Выбор",
    json: "Список",
  };

  const CATEGORIES = [
    { id: "all", label: "Все", groups: null },
    { id: "lines", label: "Реплики", groups: ["Реплики", "Персонажи", "Катсцены"] },
    { id: "side", label: "Побочные и NPC", test: r => isDialogue(r) && r.dialogueKind && r.dialogueKind !== "story" },
    { id: "no-avatar", label: "Без аватарки", test: r => needsAvatar(r) },
    { id: "chapters", label: "Главы и места", groups: ["Главы", "Голосовые"] },
    { id: "memories", label: "Воспоминания / Фото", groups: ["Воспоминания"] },
    { id: "settings", label: "Настройки текста", groups: ["Оформление", "Финал"] },
  ];

  const OPTION_LABELS = {
    winter: "Зима",
    spring: "Весна",
    summer: "Лето",
    autumn: "Осень",
    pink: "Розовая",
    green: "Зелёная",
    blue: "Голубая",
    yellow: "Жёлтая",
    photo: "Фотография",
    video: "Видео",
    school: "Гимназия",
    dasha_house: "Дом Даши (Мира, 18)",
    kb_shop: "Магазин «К&Б»",
    gym: "Фитнес-клуб «Астрон»",
    coffee_shop: "Кофейня",
    bakery_shop: "Пекарня",
    flower_shop: "Цветочная лавка",
    bridge: "Мост / Бульвар",
    park: "Парк",
    bench: "Лавочка",
    fountain: "Фонтан",
    kremlin: "Царевококшайский кремль",
    bruges: "Набережная Брюгге",
    plaza: "Площадь",
    boulevard: "Бульвар",
  };

  const NPC_LABELS = {
    babushka: "Бабушка",
    ded: "Дедушка",
    school_f1: "Школьница",
    school_f2: "Школьница",
    school_m1: "Школьник",
    school_m2: "Школьник",
    egor: "Житель Егор",
    sonya: "Жительница Соня",
    mama: "Мама",
    alina: "Жительница Алина",
    sasha: "Житель Саша",
    olya: "Жительница Оля",
    max: "Житель Макс",
    katya: "Жительница Катя",
    ilya: "Житель Илья",
    vika: "Вика",
    polina: "Полина",
    artem: "Артём",
    denis: "Денис",
    житель: "Житель",
  };

  const EPILOGUE_LABELS = {
    "epilogue.bridge.title": "Эпилог · Мост (заголовок)",
    "epilogue.bridge.sub": "Эпилог · Мост (подпись)",
    "epilogue.boardwalk.title": "Эпилог · Бульвар у океана (заголовок)",
    "epilogue.boardwalk.sub": "Эпилог · Бульвар у океана (подпись)",
    "epilogue.resorts.title": "Эпилог · Путешествия (заголовок)",
    "epilogue.resorts.subA": "Эпилог · Средиземноморье",
    "epilogue.resorts.subB": "Эпилог · Остров",
    "epilogue.yacht.title": "Эпилог · Яхта (заголовок)",
    "epilogue.yacht.sub": "Эпилог · Яхта (подпись)",
  };

  const rootURL = new URL("../", location.href);
  const GH_UPLOAD = "https://github.com/dwalkkk/misha-dasha-2026/upload/main/";
  const PAGE_SIZE = 16;

  let all = [];
  let byId = new Map();
  let pub = blank();
  let doc = blank();
  let active = null;
  let pinnedActiveId = null;
  let category = "all";
  let group = "";
  let chapter = "";
  let query = "";
  let onlyChanged = false;
  let page = 0;
  let dirtyInvalid = false;
  let lastField = null;
  let undoStack = [];
  let redoStack = [];
  let localFiles = new Map();
  let stored = true;
  let warning = "";

  const val = (r, d = doc) => (own(d.values, r.id) ? d.values[r.id] : r.value);
  const isDialogue = r => !!r && (Boolean(r.who) || (r.group === "Реплики" && r.id.startsWith("line.")));
  const metaField = (r, prop) => ({ id: r.id + "." + prop, value: "" });
  const parts = r => isDialogue(r) ? [r, metaField(r,"who"), metaField(r,"avatar")] : [r];
  const changed = r => parts(r).some(x => !eq(val(x), val(x, pub)));
  const visible = r => !r.retired || parts(r).some(x => own(doc.values,x.id) || own(pub.values,x.id));
  const person = (key, fallback, d = doc) => K.speakerName(key, fallback, d);
  const meta = (r, d = doc) => K.dialogueMeta(r.id, r.who, r.avatar, d);
  function nameOfLine(r, d = doc) {
    const m=meta(r,d);
    return (!m.speakerChanged && r.speakerLabel) || person(m.speaker,undefined,d);
  }
  function needsAvatar(r) {
    if (!isDialogue(r)) return false;
    const m=meta(r);
    return !m.speakerChanged && !m.avatarChanged && (r.portraitUnassigned || !K.portraitInfo(m.avatar));
  }
  function compareValue(r,d) {
    const value=readableValue(r,val(r,d));
    if(!isDialogue(r))return value;
    const m=meta(r,d);
    return nameOfLine(r,d)+" · аватарка: "+(roster.get(m.avatar)?.label || "из сцены")+"\n"+value;
  }
  function restoreEntry(r, source) {
    remember(null);
    for(const f of parts(r)) {
      const v=source ? val(f,source) : f.value;
      if(eq(v,f.value)) delete doc.values[f.id];
      else doc.values[f.id]=cp(v);
    }
    stash();
  }
  const inCategory=(r,c)=>visible(r) && (!c.groups || c.groups.includes(r.group)) && (!c.test || c.test(r));
  const roster=new Map((K?.speakers?.() || []).map(x=>[x.key,x]));
  let drawSelectedPortrait=null;

  function readableOption(v) {
    if (v && typeof v === "object") return v.label || String(v.value);
    const s = String(v ?? "");
    return OPTION_LABELS[s] || s;
  }

  function readableValue(r, v) {
    if (typeof v === "boolean") return v ? "Включено" : "Выключено";
    if (Array.isArray(v)) return v.length ? `Элементов: ${v.length}` : "Список пуст";
    if (r.type === "select") return readableOption(v);
    if (r.optionalReply && !v) return "Без ответа продавца";
    return str(v).replace(/\s+/g, " ").trim() || "Пусто";
  }

  function inferLocationLabel(r) {
    if (r.location) return r.location;
    if (r.chapter) return r.chapter;
    if (r.id.startsWith("epilogue.")) return "Эпилог";
    if (r.id.startsWith("speaker.")) return "Имя в субтитрах";
    if (r.group === "Оформление") return "Стартовый экран";
    if (r.group === "Финал") return "Финал";
    const t = norm(`${r.label} ${val(r)}`);
    if (t.includes("гимназ") || t.includes("королев") || t.includes("урок") || t.includes("доск") || t.includes("камчатк")) return "Гимназия";
    if (t.includes("астрон") || t.includes("тренаж") || t.includes("растяж") || t.includes("гир") || t.includes("жим")) return "Астрон";
    if (t.includes("к&б") || t.includes("газяв") || t.includes("хрумк") || t.includes("кассир")) return "К&Б";
    if (t.includes("кофей") || t.includes("раф") || t.includes("какао")) return "Кофейня";
    if (t.includes("пекарн") || t.includes("круассан") || t.includes("печ")) return "Пекарня";
    if (t.includes("цветоч") || t.includes("пион") || t.includes("оранжере")) return "Цветочная";
    if (t.includes("подъезд") || t.includes("лестниц") || t.includes("квартир") || t.includes("мира, 18")) return "Дом Даши";
    if (t.includes("маршрутк") || t.includes("30-")) return "Маршрутка №30";
    if (t.includes("дневник")) return "Начало пути";
    if (t.includes("боня") || t.includes("щен")) return "Луг за мостиком";
    if (t.includes("фонар")) return "Осенняя аллея";
    if (t.includes("ангел") || t.includes("снег")) return "Зимний двор";
    if (t.includes("гопник")) return "Двор вечером";
    return "";
  }

  function displayTitle(r) {
    if (EPILOGUE_LABELS[r.id]) return EPILOGUE_LABELS[r.id];
    if (r.who && meta(r).speakerChanged) return nameOfLine(r);

    const lbl = String(r.label || "");
    if (lbl.startsWith("NPC · ")) {
      const who = lbl.slice(6).trim();
      return NPC_LABELS[who] || `Житель (${who})`;
    }
    if (r.group === "Воспоминания" && r.memoryId && r.chapter) {
      return `${r.chapter} · ${lbl}`;
    }
    return lbl;
  }

  function displayContext(r) {
    const chips = [];
    const loc = inferLocationLabel(r);
    if (loc) chips.push({ text: loc, kind: "loc" });
    else if (r.group) chips.push({ text: r.group, kind: "group" });
    if (r.group === "Воспоминания" && r.memoryId && r.label && !r.id.endsWith(".caption")) {
      const cap = all.find((x) => x.memoryId === r.memoryId && x.id.endsWith(".caption"));
      if (cap) {
        const capTxt = String(val(cap) || "").trim();
        if (capTxt) chips.push({ text: capTxt.slice(0, 28) + (capTxt.length > 28 ? "…" : ""), kind: "sub" });
      }
    }
    if (TYPES[r.type] && !["text", "multiline"].includes(r.type)) {
      chips.push({ text: TYPES[r.type], kind: "type" });
    }
    return chips;
  }

  function setStatus(msg, bad = false, dirty = false) {
    const st = $("saveState");
    const wrap = $("saveStateWrap");
    if (st) st.textContent = msg;
    if (wrap) {
      wrap.dataset.bad = String(bad);
      wrap.dataset.dirty = String(!bad && dirty);
    }
  }

  function docOK(d) {
    try {
      const x = K.validate(d);
      if (!x || !x.ok) {
        return (x?.errors || []).map((e) => (typeof e === "string" ? e : e.message || str(e))).slice(0, 3).join("; ") || "Некорректный файл.";
      }
      return "";
    } catch (e) {
      return String(e.message || e);
    }
  }

  function stash() {
    queueLive(false);
    try {
      localStorage.setItem(K.draftKey, JSON.stringify(doc));
      localStorage.setItem(K.draftKey + ":base", JSON.stringify(pub));
      stored = true;
    } catch {
      stored = false;
    }
    refreshStatus();
  }

  function refreshStatus() {
    const count = all.filter(changed).length;
    if (!stored) {
      setStatus("Не сохранено в браузере: скачайте JSON", true, false);
    } else if (count > 0) {
      setStatus(`Черновик сохранён · ${count} изм.`, false, true);
    } else {
      setStatus("Совпадает с опубликованной версией", false, false);
    }
    $("undo").disabled = !undoStack.length;
    $("redo").disabled = !redoStack.length;
    const badge = $("changedBadge");
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }
    const pubLabel = $("publishLabel");
    if (pubLabel) {
      pubLabel.textContent = count > 0 ? `Сохранить и перенести (${count})` : "Сохранить и перенести";
    }
    renderCategoryChips();
  }

  function remember(id) {
    if (id && lastField === id) return;
    undoStack.push(cp(doc));
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    lastField = id || null;
  }

  function put(r, v, session) {
    const error = K.check(r.id, v);
    if (error) return error;
    if (!eq(val(r), v)) {
      remember(session ? r.id : null);
      if (eq(v, r.value)) delete doc.values[r.id];
      else doc.values[r.id] = cp(v);
      stash();
    }
    return "";
  }

  function captureEditorCursor() {
    const ed = $("editor");
    const lst = $("list");
    const fld = $("fieldValue");
    const snap = {
      editorScroll: ed ? ed.scrollTop : 0,
      listScroll: lst ? lst.scrollTop : 0,
      winScroll: window.scrollY,
      focusedField: document.activeElement === fld,
      selStart: null,
      selEnd: null,
      selDir: "none",
    };
    if (fld && snap.focusedField && typeof fld.selectionStart === "number") {
      try {
        snap.selStart = fld.selectionStart;
        snap.selEnd = fld.selectionEnd;
        snap.selDir = fld.selectionDirection || "none";
      } catch {}
    }
    return snap;
  }

  function restoreEditorCursor(snap) {
    if (!snap) return;
    const ed = $("editor");
    const lst = $("list");
    const fld = $("fieldValue");
    if (fld && snap.focusedField) {
      try {
        fld.focus({ preventScroll: true });
        if (snap.selStart !== null && typeof fld.setSelectionRange === "function") {
          const max = fld.value.length;
          fld.setSelectionRange(Math.min(snap.selStart, max), Math.min(snap.selEnd ?? snap.selStart, max), snap.selDir);
        }
      } catch {}
    }
    if (ed) ed.scrollTop = snap.editorScroll;
    if (lst) lst.scrollTop = snap.listScroll;
    if (Math.abs(window.scrollY - snap.winScroll) > 1) {
      window.scrollTo({ top: snap.winScroll, behavior: "instant" });
    }
  }

  function editHistory(undo) {
    if (!canLeave()) return;
    const from = undo ? undoStack : redoStack;
    const to = undo ? redoStack : undoStack;
    if (!from.length) return;
    const snap = captureEditorCursor();
    to.push(cp(doc));
    doc = from.pop();
    lastField = null;
    stash();
    list();
    form(true);
    requestAnimationFrame(() => restoreEditorCursor(snap));
  }

  function canLeave() {
    if (dirtyInvalid && !confirm("Это поле содержит ошибку и не сохранено. Отбросить незавершённый ввод?")) {
      return false;
    }
    dirtyInvalid = false;
    return true;
  }

  function activeCategoryObj() {
    return CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
  }

  function matchesCategory(r) {
    const cat = activeCategoryObj();
    return inCategory(r,cat);
  }

  function renderCategoryChips() {
    const host = $("catChips");
    if (!host) return;
    host.replaceChildren();
    for (const c of CATEGORIES) {
      const cnt=all.filter(r=>inCategory(r,c)).length;

      const b = el("button", "cat-chip");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(category === c.id));
      b.setAttribute("aria-label", `${c.label} (${cnt})`);
      b.append(el("span", "", c.label), el("span", "chip-count", String(cnt)));
      b.onclick = () => {
        category = c.id;
        group = "";
        chapter = "";
        pinnedActiveId = null;
        page = 0;
        headerFilters();
        renderCategoryChips();
        list();
      };
      host.append(b);
    }
  }

  function choices(s, vals, empty, sel) {
    s.replaceChildren(new Option(empty, ""));
    vals.forEach((x) => s.append(new Option(x, x)));
    s.value = vals.includes(sel) ? sel : "";
  }

  function headerFilters() {
    const groups = [...new Set(all.filter(matchesCategory).map((r) => r.group).filter(Boolean))];
    const help=$("categoryHelp");
    help.hidden=!["side","no-avatar"].includes(category);
    if(!help.hidden)help.textContent=category==="side"?"Дома, жители города, задания и разговоры в помещениях.":"Реплики без собственного портрета: в игре используется собеседник из сцены или текст без лица.";
    choices($("group"), groups, "Все разделы", group);
    group = $("group").value;

    const chapters = [...new Set(all.filter((r) => matchesCategory(r) && (!group || r.group === group)).map((r) => r.chapter).filter(Boolean))];
    const chSel = $("chapter");
    const chLbl = $("chapterLabel");
    if (chapters.length) {
      choices(chSel, chapters, "Все главы", chapter);
      chSel.disabled = false;
      chLbl?.classList.remove("is-disabled");
      chapter = chSel.value;
    } else {
      choices(chSel, [], "Без глав", "");
      chSel.disabled = true;
      chLbl?.classList.add("is-disabled");
      chapter = "";
    }
  }

  function filtered() {
    const words = norm(query).split(/\s+/).filter(Boolean);
    return all.filter((r) => {
      if (!matchesCategory(r)) return false;
      if (group && r.group !== group) return false;
      if (chapter && r.chapter !== chapter) return false;
      if (onlyChanged && !changed(r)) return false;
      if (!words.length) return true;
      const m=isDialogue(r)?meta(r):{};
      const hay = norm([r.label, displayTitle(r), r.group, r.chapter, r.id, inferLocationLabel(r), r.speakerLabel, m.speaker, m.avatar, roster.get(m.avatar)?.label, readableValue(r, val(r)), r.value].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }

  function list() {
    const rs = filtered();
    const totalPages = Math.max(1, Math.ceil(rs.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, totalPages - 1));
    $("total").textContent = String(all.filter(visible).length);
    $("hits").textContent = `Найдено: ${rs.length}`;

    const listEl = $("list");
    listEl.replaceChildren();

    function makeRow(r, pinned) {
      const isDirty = changed(r);
      const b = btn("", () => select(r, true), "row" + (isDirty ? " dirty" : ""));
      b.setAttribute("role", "listitem");
      if (r === active) b.setAttribute("aria-current", "true");

      const top = el("div", "row-top");
      top.append(el("span", "row-title", displayTitle(r)));
      if (isDirty) {
        const dot = el("i", "row-dirty-dot");
        dot.title = "Изменено";
        top.append(dot);
      }
      b.append(top);

      const meta = el("div", "row-meta");
      if (pinned) meta.append(el("span", "row-chip is-active-pin", "Открыто сейчас"));
      if (isDirty) meta.append(el("span", "row-chip is-changed", "Изменено"));
      for (const ch of displayContext(r)) {
        meta.append(el("span", "row-chip" + (ch.kind === "loc" ? " is-loc" : ""), ch.text));
      }
      if (meta.childNodes.length) b.append(meta);

      b.append(el("small", "row-preview", readableValue(r, val(r))));
      return b;
    }

    // Keep actively edited row visible only if it was already opened before its edited text stopped matching the current search
    const showPinnedActive = Boolean(
      active &&
      pinnedActiveId === active.id &&
      query.trim() &&
      !rs.includes(active) &&
      matchesCategory(active) &&
      (!group || active.group === group) &&
      (!chapter || active.chapter === chapter) &&
      (!onlyChanged || changed(active))
    );
    if (showPinnedActive) {
      listEl.append(makeRow(active, true));
    }

    const slice = rs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    for (const r of slice) {
      listEl.append(makeRow(r, false));
    }

    if (!rs.length && !showPinnedActive) {
      const emptyMsg = onlyChanged && !all.some(changed)
        ? "Изменений пока нет. Выберите любую запись из каталога, чтобы начать правку."
        : "Ничего не найдено. Попробуйте другое слово или сбросьте фильтры.";
      listEl.append(el("p", "empty-state", emptyMsg));
    }

    $("page").textContent = rs.length
      ? `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, rs.length)} из ${rs.length}`
      : "0 из 0";
    $("prev").disabled = page <= 0;
    $("next").disabled = (page + 1) * PAGE_SIZE >= rs.length;
    $("pages").hidden = rs.length <= PAGE_SIZE;
  }

  function select(r, mobile) {
    if (!canLeave()) return;
    active = r;
    pinnedActiveId = r ? r.id : null;
    lastField = null;
    list();
    form(false);
    if (mobile) document.body.dataset.view = "edit";
    if (mobile && window.matchMedia("(max-width:780px)").matches) {
      $("formTitle").focus({ preventScroll: true });
      $("editor").scrollIntoView();
    }
  }

  function hint(m = "", isError = false) {
    const x = $("fieldHint");
    if (x) {
      x.textContent = m;
      x.classList.toggle("err", isError);
    }
  }

  function clearFile(id) {
    const old = localFiles.get(id);
    if (old) {
      URL.revokeObjectURL(old.url);
      localFiles.delete(id);
    }
  }

  function clearAdditionFiles(fieldId) {
    const prefix = `add:${fieldId}:`;
    for (const [k, entry] of [...localFiles.entries()]) {
      if (k.startsWith(prefix)) {
        if (entry?.url) URL.revokeObjectURL(entry.url);
        localFiles.delete(k);
      }
    }
  }

  function repoMedia(s) {
    if (!s || typeof s !== "string" || !s.startsWith("media/") || /[?#\\%\u0000-\u001f]/.test(s) || s.split("/").some((v) => !v || v === "." || v === "..")) {
      return null;
    }
    const u = new URL(s.split("/").map(encodeURIComponent).join("/"), rootURL);
    return u.origin === rootURL.origin ? u.href : null;
  }

  function mediaType(p, r) {
    if (r.type === "audio" || r.type === "video" || r.type === "image") return r.type;
    if (/\.(mp4|mov|m4v|webm|ogv)$/i.test(p)) return "video";
    if (/\.(mp3|wav|m4a|ogg|aac|opus)$/i.test(p)) return "audio";
    return "image";
  }

  function mediaBlock(r) {
    const wrap = el("div");
    const box = el("div", "media-preview");
    const label = el("span", "note");
    const pick = el("label", "button secondary filelabel", "Выбрать файл с устройства");
    const inp = el("input");
    inp.type = "file";
    inp.accept = r.type === "media" ? "image/*,video/*" : r.type === "image" ? "image/*" : r.type + "/*";
    pick.append(inp);
    const upload = el("a", "button", "Загрузить в GitHub");
    upload.target = "_blank";
    upload.rel = "noopener noreferrer";
    const buttons = el("div", "btns");
    buttons.append(pick, upload);
    wrap.append(box, label, buttons);

    function draw() {
      const p = String(val(r) || "");
      const t = mediaType(p, r);
      const local = localFiles.get(r.id);
      const u = local?.path === p ? local.url : repoMedia(p);
      const def = r.id.endsWith(".thumb") ? "media/thumbs" : t === "video" ? "media/videos" : t === "audio" ? "media/audio" : "media/photos";
      const dir = repoMedia(p) ? p.split("/").slice(0, -1).join("/") : def;
      upload.href = GH_UPLOAD + dir.split("/").map(encodeURIComponent).join("/");
      label.textContent = `Папка в репозитории: ${dir}/. Выбранный файл сразу появится в живом окне игры как локальное превью; чтобы он отображался на GitHub Pages, загрузите этот же файл в ${dir}/.`;

      box.replaceChildren();
      if (!u) {
        box.append(el("span", "note", p ? "Некорректный путь к медиа." : "Файл пока не выбран."));
        return;
      }
      const media = el(t === "image" ? "img" : t);
      if (t === "image") {
        media.alt = "Предпросмотр выбранного изображения";
        media.loading = "lazy";
      } else {
        media.controls = true;
        media.preload = "metadata";
        if (t === "video") media.playsInline = true;
      }
      media.onerror = () => {
        box.replaceChildren(el("span", "note", "Файл не найден по указанному пути. Проверьте имя или выберите файл с устройства."));
      };
      media.src = u;
      box.append(media);
      if (local?.path === p) {
        box.append(el("span", "tag tag-dirty", "Локальный файл с устройства (только превью)"));
      }
    }

    inp.onchange = () => {
      const f = inp.files[0];
      if (!f) return;
      const t = mediaType(f.name, r);
      const dir = r.id.endsWith(".thumb") ? "media/thumbs" : t === "video" ? "media/videos" : t === "audio" ? "media/audio" : "media/photos";
      const p = `${dir}/${f.name}`;
      const err = K.check(r.id, p);
      if (err || !repoMedia(p)) {
        hint(err || "Упростите имя файла: без %, #, ? и вложенных папок.", true);
        inp.value = "";
        return;
      }
      const blobUrl = URL.createObjectURL(f);
      const prevLocal = localFiles.get(r.id);
      localFiles.set(r.id, { path: p, url: blobUrl });
      const e = put(r, p, false);
      if (e) {
        URL.revokeObjectURL(blobUrl);
        if (prevLocal) localFiles.set(r.id, prevLocal);
        else localFiles.delete(r.id);
        hint(e, true);
        return;
      }
      if (prevLocal && prevLocal.url !== blobUrl) URL.revokeObjectURL(prevLocal.url);
      const fv = $("fieldValue");
      if (fv) fv.value = p;
      dirtyInvalid = false;
      hint("Локальное превью обновлено. Для публикации на GitHub Pages загрузите файл в " + dir + "/.");
      list();
      draw();
      queueLive(false);
    };

    draw();
    return { wrap, draw };
  }

  function additionForm(r, outer, onSave) {
    const finale = r.id === "finale.extraPhotos";
    const hold = el("div", "box");
    outer.append(hold);

    function drawList() {
      const entries = Array.isArray(val(r)) ? val(r) : [];
      hold.replaceChildren();
      hold.append(el("h3", "", finale ? "Дополнительные фотографии сердца" : "Добавленные воспоминания"));

      if (!entries.length) {
        hold.append(el("p", "note", finale ? "Дополнительных фотографий пока нет." : "В этом месяце пока нет добавленных вручную фото или видео."));
      }

      entries.forEach((v, i) => {
        const line = el("div", "entry-row");
        const info = el("div", "entry-info");
        info.append(el("strong", "", `${i + 1}. ${v.caption || v.src || v.id}`));
        const metaParts = [];
        if (!finale && v.day) metaParts.push(`${v.day} число`);
        metaParts.push(v.type === "video" ? "Видео" : "Фото");
        if (v.badge) metaParts.push(v.badge);
        info.append(el("small", "", metaParts.join(" · ")));

        const acts = el("div", "btns");
        acts.append(
          btn("Изменить", () => openEntryEditor(i), "small-btn"),
          btn("Удалить", () => {
            if (confirm("Убрать эту запись из черновика?")) {
              const a = cp(entries);
              a.splice(i, 1);
              onSave(a);
            }
          }, "small-btn danger-soft")
        );
        line.append(info, acts);
        hold.append(line);
      });

      hold.append(btn(finale ? "Добавить фотографию" : "Добавить фото / видео", () => openEntryEditor(-1), "secondary"));
    }

    function openEntryEditor(i) {
      if (hold.querySelector("fieldset")) return;
      const entries = Array.isArray(val(r)) ? val(r) : [];
      const item = i < 0 ? {} : entries[i];
      const fs = el("fieldset", "box");
      fs.append(el("legend", "", i < 0 ? "Новая запись" : "Редактирование записи"));
      const ins = {};

      const fields = [
        ["type", "Формат", "select"],
        ["day", "День месяца", "number"],
        ["src", "Путь к фото или видео", "text"],
        ["thumb", "Миниатюра (для видео обязательна)", "text"],
        ["caption", "Подпись", "textarea"],
        ["badge", "Наклейка (необязательно)", "text"],
        ["badgeColor", "Цвет наклейки", "select"],
      ];

      for (const [k, l, t] of fields) {
        if (finale && ["type", "day", "badge", "badgeColor"].includes(k)) continue;
        const L = el("label", "", l);
        const f = el(t === "select" ? "select" : t === "textarea" ? "textarea" : "input");
        if (t === "select") {
          if (k === "type") {
            f.add(new Option("Фотография", "photo"));
            f.add(new Option("Видео", "video"));
          } else if (k === "badgeColor") {
            for (const c of ["pink", "green", "blue", "yellow"]) {
              f.add(new Option(OPTION_LABELS[c], c));
            }
          }
        } else if (t !== "textarea") {
          f.type = t;
        }
        f.value = item[k] ?? (k === "day" ? "1" : k === "type" ? "photo" : k === "badgeColor" ? "pink" : "");
        if (k === "src") f.placeholder = "media/photos/example.jpg";
        if (k === "thumb") f.placeholder = "media/thumbs/example.jpg";
        if (k === "day") {
          f.min = 1;
          f.max = 31;
        }
        ins[k] = f;
        L.append(f);
        fs.append(L);

        if (k === "src" || k === "thumb") {
          const actions = el("div", "btns");
          const file = el("input");
          file.type = "file";
          file.accept = k === "thumb" || finale ? "image/*" : "image/*,video/*";
          const pick = el("label", "button secondary small-btn filelabel", "Выбрать файл с устройства");
          pick.append(file);
          const pv = el("div", "");
          const dir = () => (k === "thumb" ? "media/thumbs" : ins.type?.value === "video" ? "media/videos" : "media/photos");
          const ghLink = el("a", "button small-btn", "Загрузить в GitHub");
          ghLink.target = "_blank";
          ghLink.rel = "noopener noreferrer";
          ghLink.href = GH_UPLOAD + dir();
          if (ins.type) ins.type.addEventListener("change", () => { ghLink.href = GH_UPLOAD + dir(); });

          file.onchange = () => {
            const chosen = file.files[0];
            if (!chosen) return;
            const isVideo = k === "src" && /\.(mp4|mov|m4v|webm)$/i.test(chosen.name);
            if (k === "src" && ins.type) {
              ins.type.value = isVideo ? "video" : "photo";
            }
            const path = `${dir()}/${chosen.name}`;
            if (!repoMedia(path)) {
              msg.textContent = "Упростите имя файла: без %, #, ? и вложенных папок.";
              file.value = "";
              return;
            }
            f.value = path;
            dirtyInvalid = true;
            const m = el(isVideo ? "video" : "img");
            if (isVideo) {
              m.controls = true;
              m.playsInline = true;
              m.preload = "metadata";
            } else {
              m.alt = "Предпросмотр файла с устройства";
            }
            const url = URL.createObjectURL(chosen);
            const lkey = `add:${r.id}:${k}`;
            const prior = localFiles.get(lkey);
            if (prior) URL.revokeObjectURL(prior.url);
            localFiles.set(lkey, { url, path });
            m.src = url;
            pv.className = "media-preview";
            pv.replaceChildren(m);
            msg.textContent = `Файл подставлен (${path}). Нажмите «Сохранить», чтобы увидеть в игре.`;
          };

          actions.append(pick, ghLink);
          fs.append(actions, pv);
        }
      }

      const msg = el("p", "hint err");
      msg.setAttribute("role", "alert");

      const bar = el("div", "btns");
      bar.append(
        btn("Сохранить", () => {
          const dayNum = finale ? undefined : Number(ins.day.value);
          if (!finale && (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31)) {
            msg.textContent = "Укажите день месяца от 1 до 31.";
            return;
          }
          const v = {
            ...item,
            id: item.id || "custom-" + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
            type: ins.type?.value || "photo",
            ...(!finale ? { day: dayNum } : {}),
            src: ins.src.value.trim(),
          };
          for (const k of ["thumb", "caption", "badge", "badgeColor"]) {
            if (!ins[k]) continue;
            const txt = ins[k].value.trim();
            if (txt) v[k] = txt;
            else delete v[k];
          }
          const a = cp(entries);
          if (i < 0) a.push(v);
          else a[i] = v;
          const err = K.check(r.id, a);
          if (err) {
            msg.textContent = err;
            return;
          }
          onSave(a);
          queueLive(true);
        }, "primary"),
        btn("Отмена", () => {
          dirtyInvalid = false;
          clearAdditionFiles(r.id);
          fs.remove();
        })
      );

      fs.oninput = () => {
        dirtyInvalid = true;
      };
      fs.append(msg, bar);
      hold.append(fs);
      (ins.type || ins.src).focus();
    }

    drawList();
    return { drawList };
  }

  function buildCompareBox(r) {
    const box = el("div", "compare-box");
    const head = el("span", "previewtag", "БЫЛО / СТАЛО (ОТЛИЧИЕ ОТ ОПУБЛИКОВАННОЙ ВЕРСИИ)");
    const grid = el("div", "compare-grid");
    const colBefore = el("div", "compare-col");
    colBefore.append(el("span", "compare-label", "БЫЛО (ОПУБЛИКОВАНО)"), el("div", "compare-val", compareValue(r,pub)));
    const colAfter = el("div", "compare-col is-after");
    const afterVal = el("div", "compare-val", compareValue(r,doc));
    colAfter.append(el("span", "compare-label", "СТАЛО (ВАШ ЧЕРНОВИК)"), afterVal);
    grid.append(colBefore, colAfter);
    box.append(head, grid);
    return { box, afterVal };
  }

  function dialogueControls(r, box, onChanged) {
    const group=el("fieldset","dialogue-controls");
    group.append(el("legend","","Говорящий и аватарка"));
    const controls=el("div","dialogue-grid");
    const picture=el("div","dialogue-picture");
    const cv=el("canvas","dialogue-portrait");
    cv.width=48;cv.height=48;cv.id="dialoguePortrait";cv.setAttribute("role","img");
    const caption=el("span","dialogue-portrait-caption");
    picture.append(cv,caption);
    const fields=el("div","dialogue-pickers");
    const selects={};
    function paint() {
      const m=meta(r), label=roster.get(m.avatar)?.label || "Из сцены";
      cv.dataset.avatar=m.avatar || "";cv.setAttribute("aria-label","Портрет черновика: "+label);
      const ctx=cv.getContext("2d");if(!ctx)return;
      ctx.clearRect(0,0,48,48);ctx.imageSmoothingEnabled=false;
      const defaultWho=r.speakerLabel || person(r.who,r.label,doc);
      selects.who.options[0].textContent="По сцене · "+defaultWho;
      selects.avatar.options[0].textContent="По сцене · "+(roster.get(meta(r,{values:{...doc.values,[r.id+".avatar"]:""}}).avatar)?.label || "портрет собеседника");
      let sprites;
      try { sprites=player.contentWindow?.PixelSprites; } catch {}
      const info=K.portraitInfo(m.avatar,r.interior==="podiezd"||r.interior==="dasha_house"?"winter":"summer");
      if(!info) {caption.textContent="Выбирается в сцене";cv.hidden=true;return;}
      if(!sprites?.drawPortrait16) {caption.textContent="Загружаем портрет…";cv.hidden=true;return;}
      cv.hidden=false;sprites.drawPortrait16(ctx,info,0);caption.textContent=label;
    }
    for(const [key,title] of [["who","Говорящий"],["avatar","Аватарка"]]) {
      const label=el("label","",title), select=el("select");
      select.id=key==="who"?"dialogueWho":"dialogueAvatar";
      select.add(new Option("По сцене",""));
      for(const [isPreset,groupTitle] of [[false,"Главные герои и роли"],[true,"Жители и сотрудники"]]) {
        const choices=el("optgroup");choices.label=groupTitle;
        for(const p of roster.values())if(!!p.preset===isPreset)choices.append(new Option(p.label,p.key));
        select.append(choices);
      }
      selects[key]=select;
      select.value=val(metaField(r,key));
      select.onchange=()=>{
        if(dirtyInvalid){select.value=val(metaField(r,key));hint("Сначала исправьте текст реплики.",true);return;}
        const error=put(metaField(r,key),select.value,false);if(error){hint(error,true);return;}
        paint();onChanged();queueLive(true);
        hint(stored?"Говорящий и аватарка сохранены в черновике.":"Правка только в памяти. Скачайте JSON.",!stored);
      };
      label.append(select);fields.append(label);
    }
    controls.append(picture,fields);group.append(controls);
    group.append(el("p","hint",r.dialogueKind==="farm"
      ?"На даче это текстовая подсказка. Здесь можно подготовить вариант для экспорта; сама ферма пока не читает эти поля."
      :"Смените говорящего, чтобы поменять и имя, и портрет. Чтобы оставить другое лицо, выберите аватарку отдельно."));
    box.append(group);drawSelectedPortrait=paint;paint();
  }

  function form(keepContext = false) {
    drawSelectedPortrait=null;
    queueLive(!keepContext);
    const r = active;
    const box = $("body");
    box.replaceChildren();

    if (!r) {
      $("formTitle").textContent = "Выберите запись";
      box.append(el("p", "note", "Найдите запись в каталоге слева, чтобы начать редактирование."));
      return;
    }

    $("formTitle").textContent = displayTitle(r);

    const crumbs = el("div", "crumb");
    if (changed(r)) crumbs.append(el("span", "tag tag-dirty", "Изменено"));
    [r.group, r.chapter, inferLocationLabel(r) !== r.chapter ? inferLocationLabel(r) : "", TYPES[r.type] || r.type]
      .filter(Boolean)
      .filter((x, i, a) => a.indexOf(x) === i)
      .forEach((x) => crumbs.append(el("span", "tag" + (x === r.chapter ? " tag-loc" : ""), x)));
    box.append(crumbs);

    if (warning) box.append(el("p", "notice", warning));

    const l = el(
      "label",
      "",
      r.type === "boolean"
        ? "Состояние"
        : r.type === "media" || ["image", "video", "audio"].includes(r.type)
          ? "Путь к файлу внутри media/"
          : r.type === "json"
            ? "Содержимое списка (JSON)"
            : isDialogue(r) ? "Текст реплики" : "Значение"
    );

    const isTextArea = ["multiline", "json"].includes(r.type) || (r.type === "text" && str(val(r)).length > 68);
    const f = el(r.type === "boolean" || r.type === "select" ? "select" : isTextArea ? "textarea" : "input");
    f.id = "fieldValue";
    f.setAttribute("aria-describedby", "fieldHint");
    if (f.tagName === "INPUT") f.type = r.type === "number" ? "number" : "text";
    if (r.type === "boolean") {
      f.add(new Option("Включено", "true"));
      f.add(new Option("Выключено", "false"));
    }
    if (r.type === "select") {
      for (const v of r.options || []) {
        const rawVal = v && typeof v === "object" ? v.value : v;
        f.add(new Option(readableOption(v), rawVal));
      }
    }
    if(r.optionalReply)f.placeholder="Необязательно: оставьте пустым, и продавец не будет прерывать разговор.";
    f.value = str(val(r));
    l.append(f);

    if(isDialogue(r))dialogueControls(r,box,()=>{
      updateCompare();revert.disabled=!changed(r);$("formTitle").textContent=displayTitle(r);list();
    });
    const isAdd = r.type === "json" && (r.id.endsWith(".additions") || r.id === "finale.extraPhotos");
    let addWidget = null;
    if (isAdd) {
      addWidget = additionForm(r, box, (a) => {
        const err = put(r, a, false);
        if (err) {
          hint(err, true);
          return;
        }
        dirtyInvalid = false;
        list();
        form(false);
      });
      const d = el("details");
      d.append(el("summary", "", "Расширенно: редактировать список как JSON"), l);
      box.append(d);
    } else {
      box.append(l);
    }

    const h = el("p", "hint", r.optionalReply ? "Если вписать ответ, продавец скажет его при заказе между репликами героев. Пустое поле оставляет сцену без изменений." : "Изменения сохраняются в черновик автоматически.");
    h.id = "fieldHint";
    h.setAttribute("role", "status");
    box.append(h);

    let example = null;
    let media = null;
    if (["media", "image", "video", "audio"].includes(r.type)) {
      media = mediaBlock(r);
      box.append(media.wrap);
    } else if (r.type === "text" || r.type === "multiline") {
      const pv = el("div", "subtitle-preview");
      pv.append(el("small", "previewtag", "КАК ВЫГЛЯДИТ ТЕКСТ"));
      example = el("span", "", str(val(r)));
      pv.append(example);
      box.append(pv);
    }

    let compareRef = null;
    const compareHolder = el("div");
    box.append(compareHolder);
    function updateCompare() {
      if (changed(r)) {
        if (!compareRef) {
          compareRef = buildCompareBox(r);
          compareHolder.replaceChildren(compareRef.box);
        } else {
          compareRef.afterVal.textContent = compareValue(r,doc);
        }
      } else {
        compareRef = null;
        const d = el("details");
        d.append(el("summary", "", "Показать исходное опубликованное значение"), el("pre", "diff", compareValue(r,pub)));
        compareHolder.replaceChildren(d);
      }
    }
    updateCompare();

    const toolbar = el("div", "fieldtools");
    const revert = btn(
      "Вернуть опубликованное",
      () => {
        restoreEntry(r,pub);
        clearFile(r.id);
        dirtyInvalid = false;
        list();
        form(true);
      },
      ""
    );
    revert.disabled = !changed(r);
    toolbar.append(revert);

    if (parts(r).some(x=>!eq(val(x,pub),x.value))) {
      toolbar.append(
        btn("Вернуть оригинал игры", () => {
          restoreEntry(r,null);
          clearFile(r.id);
          dirtyInvalid = false;
          list();
          form(true);
        })
      );
    }
    box.append(toolbar);

    const relatedKey = r.id.startsWith("memory.") ? r.id.split(".").slice(0, 2).join(".") + "." : null;
    if (relatedKey) {
      const rel = all.filter((x) => x.id.startsWith(relatedKey) && x !== r);
      if (rel.length) {
        const d = el("details");
        d.open = true;
        d.append(el("summary", "", "Другие поля этого воспоминания"));
        const b = el("div", "btns");
        for (const x of rel) {
          const shortLbl = String(x.label || "").replace(/^\d+\s*·\s*/, "");
          b.append(btn(shortLbl || x.label, () => select(x, false), "small-btn" + (changed(x) ? " secondary" : "")));
        }
        d.append(b);
        box.append(d);
      }
    }

    function change() {
      let v = f.value;
      if (r.type === "json") {
        try {
          v = JSON.parse(v);
        } catch {
          dirtyInvalid = true;
          f.setAttribute("aria-invalid", "true");
          hint("JSON пока не завершён: проверьте скобки и запятые.", true);
          updateLiveInvalidNotice("Невалидный JSON в поле — исправьте синтаксис для обновления сцены.");
          return;
        }
      } else if (r.type === "number") {
        v = f.value === "" ? NaN : Number(f.value);
      } else if (r.type === "boolean") {
        v = v === "true";
      }

      const err = put(r, v, true);
      dirtyInvalid = !!err;
      f.setAttribute("aria-invalid", String(!!err));
      if (err) {
        hint(err, true);
        updateLiveInvalidNotice("Поле невалидно: " + err);
        return;
      }

      if (example) example.textContent = str(v);
      if (media) media.draw();
      if (addWidget) addWidget.drawList();
      updateCompare();
      hint(stored ? "Сохранено в черновике." : "Изменение только в памяти. Скачайте резервный JSON.", !stored);
      revert.disabled = !changed(r);
      list();
    }

    f.addEventListener(f.tagName === "SELECT" ? "change" : "input", change);
    f.addEventListener("blur", () => {
      lastField = null;
    });
  }

  function askPublish() {
    if (dirtyInvalid) {
      hint("Сначала исправьте значение в этом поле.", true);
      $("fieldValue")?.focus();
      return false;
    }
    const err = docOK(doc);
    if (err) {
      $("pubStatus").textContent = err;
      setStatus("Проверьте черновик: " + err, true);
      alert("Перед просмотром или сохранением исправьте: " + err);
      return false;
    }
    return true;
  }

  function jsonText() {
    return JSON.stringify(doc, null, 2) + "\n";
  }

  function imported(raw) {
    let d;
    try {
      d = JSON.parse(raw.replace(/^\uFEFF/, ""));
    } catch {
      throw Error("Это не JSON: сохраните файл в формате JSON.");
    }
    const e = docOK(d);
    if (e) throw Error(e);
    return K.normalize(d);
  }

  async function boot() {
    if (!K || typeof K.catalog !== "function") throw Error("Не загружен игровой каталог.");
    all = K.catalog();
    byId = new Map(all.map((r) => [r.id, r]));
    pub = K.normalize(await K.loadPublished());
    const e = docOK(pub);
    if (e) throw Error(e);
    doc = cp(pub);

    try {
      const raw = localStorage.getItem(K.draftKey);
      const base = localStorage.getItem(K.draftKey + ":base");
      if (raw) {
        const parsed = JSON.parse(raw);
        const storedError = docOK(parsed);
        const saved = K.normalize(parsed);
        if (storedError) {
          if (
            !saved ||
            saved.version !== 1 ||
            !saved.values ||
            typeof saved.values !== "object" ||
            Array.isArray(saved.values) ||
            Object.keys(saved).some((k) => !["version", "values"].includes(k)) ||
            Object.entries(saved.values).some(([k, v]) => K.check(k, v))
          ) {
            throw Error(storedError);
          }
          warning = "Восстановлен незавершённый черновик. Перед переносом исправьте: " + storedError;
        }
        if (base) {
          const previous = imported(base);
          if (!eq(previous, pub)) {
            let conflicting = 0;
            for (const r of all.flatMap(parts)) {
              if (!eq(val(r, saved), val(r, previous))) {
                if (!eq(val(r, previous), val(r, pub)) && !eq(val(r, saved), val(r, pub))) conflicting++;
                if (eq(val(r, saved), r.value)) delete doc.values[r.id];
                else doc.values[r.id] = cp(val(r, saved));
              }
            }
            warning = conflicting
              ? `Опубликованная версия обновилась. У ${conflicting} полей пересеклись правки — сохранён ваш черновик, сравните отличия.`
              : "Учтены последние правки из опубликованной версии.";
          } else {
            doc = saved;
          }
        } else {
          doc = saved;
        }
      }
    } catch {
      warning = "Старый черновик не удалось прочитать. Открыта опубликованная версия; при необходимости импортируйте резервный JSON.";
    }

    $("addMemory").onclick = () => {
      if (!canLeave()) return;
      const options = all.filter((r) => r.id.endsWith(".additions"));
      const sel = $("newMonth");
      sel.replaceChildren();
      options.forEach((r) => sel.add(new Option(r.chapter || r.label, r.id)));
      const match = options.find((r) => r.chapter === chapter);
      if (match) sel.value = match.id;
      $("newMemory").hidden = !$("newMemory").hidden;
      if (!$("newMemory").hidden) sel.focus();
    };

    $("cancelNewMemory").onclick = () => {
      $("newMemory").hidden = true;
    };

    $("openAddition").onclick = () => {
      const r = byId.get($("newMonth").value);
      if (!r) return;
      category = "memories";
      group = "Воспоминания";
      chapter = r.chapter || "";
      query = "";
      onlyChanged = false;
      $("changes").checked = false;
      $("search").value = "";
      headerFilters();
      renderCategoryChips();
      page = 0;
      select(r, true);
      $("newMemory").hidden = true;
      document.querySelector("#body .box > button.secondary")?.click();
    };

    const likely = all.find((r) => r.group === "Реплики");
    active = likely || all[0];
    category = likely ? "lines" : "all";
    group = likely ? "Реплики" : "";
    headerFilters();
    renderCategoryChips();
    list();
    form(false);
    refreshStatus();
    $("workspace").hidden = false;

    $("search").oninput = (ev) => {
      query = ev.target.value;
      pinnedActiveId = null;
      page = 0;
      list();
    };
    $("group").onchange = (ev) => {
      group = ev.target.value;
      chapter = "";
      pinnedActiveId = null;
      headerFilters();
      page = 0;
      list();
    };
    $("chapter").onchange = (ev) => {
      chapter = ev.target.value;
      pinnedActiveId = null;
      page = 0;
      list();
    };
    $("changes").onchange = (ev) => {
      onlyChanged = ev.target.checked;
      pinnedActiveId = null;
      page = 0;
      list();
    };
    $("clear").onclick = () => {
      category = "all";
      group = "";
      chapter = "";
      query = "";
      onlyChanged = false;
      pinnedActiveId = null;
      $("changes").checked = false;
      $("search").value = "";
      headerFilters();
      renderCategoryChips();
      page = 0;
      list();
    };
    $("prev").onclick = () => {
      page--;
      list();
      $("list").scrollTop = 0;
    };
    $("next").onclick = () => {
      page++;
      list();
      $("list").scrollTop = 0;
    };
    $("back").onclick = () => {
      if (canLeave()) {
        document.body.dataset.view = "catalog";
        form(true);
        $("search").focus({ preventScroll: true });
        $("list").scrollIntoView();
      }
    };

    $("undo").onclick = () => editHistory(true);
    $("redo").onclick = () => editHistory(false);

    document.addEventListener("keydown", (ev) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        editHistory(!ev.shiftKey);
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") {
        ev.preventDefault();
        editHistory(false);
      }
    });

    $("preview").onclick = () => {
      if (!askPublish()) return;
      stash();
      if (!stored) {
        alert("Браузер не разрешил сохранить черновик. Скачайте JSON или разрешите локальное хранилище.");
        return;
      }
      window.open(new URL("?preview=admin", rootURL).href, "_blank", "noopener");
    };

    $("publish").setAttribute("aria-controls", "publishing");
    $("publish").setAttribute("aria-expanded", "false");
    $("publish").onclick = () => {
      if (!askPublish()) return;
      const p = $("publishing");
      p.hidden = !p.hidden;
      $("publish").setAttribute("aria-expanded", String(!p.hidden));
      if (!p.hidden) {
        $("pubtitle").focus();
        p.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };
    $("closePub").onclick = () => {
      $("publishing").hidden = true;
      $("publish").setAttribute("aria-expanded", "false");
      $("publish").focus();
    };

    $("copy").onclick = async () => {
      if (!askPublish()) return;
      try {
        await navigator.clipboard.writeText(jsonText());
        $("pubStatus").textContent = "JSON скопирован в буфер обмена.";
      } catch {
        const t = $("copyFallback");
        t.hidden = false;
        t.value = jsonText();
        t.focus();
        t.select();
        $("pubStatus").textContent = "Браузер не разрешил автокопирование — скопируйте выделенный текст вручную.";
      }
    };

    $("download").onclick = () => {
      if (!askPublish()) return;
      const url = URL.createObjectURL(new Blob([jsonText()], { type: "application/json;charset=utf-8" }));
      const a = el("a");
      a.href = url;
      a.download = "content-overrides.json";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      $("pubStatus").textContent = "Файл content-overrides.json подготовлен и скачан.";
    };

    $("import").onchange = async (ev) => {
      const input = ev.target;
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 2 * 1024 * 1024) throw Error("Файл слишком большой (максимум 2 МБ).");
        const d = imported(await file.text());
        if (!confirm("Заменить текущий черновик содержимым файла? Это можно отменить.")) return;
        remember(null);
        doc = d;
        dirtyInvalid = false;
        stash();
        list();
        form(true);
        $("pubStatus").textContent = "Файл импортирован. Правки сохранены в этом браузере.";
      } catch (x) {
        $("pubStatus").textContent = "Не удалось импортировать: " + x.message;
      } finally {
        input.value = "";
      }
    };

    $("reset").onclick = () => {
      if (!confirm("Заменить весь черновик опубликованной версией? Это можно отменить.")) return;
      remember(null);
      doc = cp(pub);
      for (const id of [...localFiles.keys()]) clearFile(id);
      dirtyInvalid = false;
      stash();
      list();
      form(true);
      $("pubStatus").textContent = "Восстановлена опубликованная версия.";
    };

    window.addEventListener("beforeunload", (ev) => {
      if (dirtyInvalid) {
        ev.preventDefault();
        ev.returnValue = "";
      }
    });
  }

  // Live preview integration (permanently mounted #live + #play iframe)
  const player = $("play");
  const live = $("live");
  const note = $("liveNote");
  const liveBadge = $("liveBadge");
  const btnBefore = $("liveModeBefore");
  const btnAfter = $("liveModeAfter");
  const btnReplay = $("replayLive");

  let liveTimer;
  let liveMode = "after";
  let liveLoaded = false;
  let frameLoading = false;
  let lastSyncedField = null;
  let livePendingForce = false;

  function scaleLiveFrame() {
    const parent = player?.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    if (w > 0) player.style.transform = `scale(${w / 844})`;
  }
  new ResizeObserver(scaleLiveFrame).observe(player.parentElement);

  function setLiveMode(mode) {
    liveMode = mode === "before" ? "before" : "after";
    if (btnBefore) btnBefore.setAttribute("aria-pressed", String(liveMode === "before"));
    if (btnAfter) btnAfter.setAttribute("aria-pressed", String(liveMode === "after"));
    if (liveBadge) {
      liveBadge.textContent = liveMode === "before" ? "Было" : "Стало";
      liveBadge.dataset.mode = liveMode;
    }
    syncLive(isDialogue(active));
  }

  if (btnBefore) btnBefore.onclick = () => setLiveMode("before");
  if (btnAfter) btnAfter.onclick = () => setLiveMode("after");
  if (btnReplay) btnReplay.onclick = () => syncLive(true);
  $("restartLive").onclick = () => {
    liveLoaded = false;
    lastSyncedField = null;
    loadIframeOnce(true);
  };

  function updateLiveInvalidNotice(msg) {
    if (note) note.textContent = msg || "Исправьте ошибку в поле, чтобы обновить живой предпросмотр.";
  }

  function collectLocalMedia() {
    const map = {};
    for (const entry of localFiles.values()) {
      if (entry && entry.path && entry.url) map[entry.path] = entry.url;
    }
    return map;
  }

  function queueLive(forceContext = false) {
    if (forceContext) livePendingForce = true;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const fc = livePendingForce;
      livePendingForce = false;
      syncLive(fc);
    }, 120);
  }

  function loadIframeOnce(force=false) {
    const r = active;
    if (!r || (frameLoading && !force)) return;
    frameLoading=true;
    const q = new URLSearchParams({ preview: "admin", studio: "1", touch: "1", embed: "1", field: r.id });
    note.textContent = "Загружаю живой предпросмотр игры…";
    player.onload = () => {
      const w = player.contentWindow;
      let tries = 0;
      const waitBoot = () => {
        try {
          if (w && w.__mdBootReady && typeof w.__mdStudioSync === "function") {
            frameLoading=false;liveLoaded = true;
            drawSelectedPortrait?.();
            syncLive(true);
            return;
          }
        } catch {
          frameLoading=false;
          note.textContent = "Встроенный просмотр недоступен из-за ограничений встраивания. Откройте «Проверить в игре».";
          return;
        }
        if (++tries < 80) setTimeout(waitBoot, 50);
        else {frameLoading=false;note.textContent = "Предпросмотр не ответил. Нажмите «Заново» или откройте «Проверить в игре».";}
      };
      waitBoot();
    };
    player.src = new URL("?" + q, rootURL).href;
  }

  function syncLive(forceContext = false) {
    const r = active;
    if (!r || (document.body.dataset.view === "catalog" && !document.querySelector(".editor").offsetWidth)) {
      live.hidden = true;
      return;
    }
    live.hidden = false;
    scaleLiveFrame();

    drawSelectedPortrait?.();
    const activeEl = document.activeElement;
    const docToApply = liveMode === "before" ? pub : doc;
    const err = liveMode === "after"
      ? (dirtyInvalid ? "Исправьте ошибку в поле для обновления предпросмотра." : docOK(doc))
      : docOK(pub);
    if (err) {
      updateLiveInvalidNotice(err);
      return;
    }
    if (!liveLoaded || !player.getAttribute("src")) {
      loadIframeOnce();
      return;
    }
    try {
      const w = player.contentWindow;
      if (!w || !w.__mdBootReady || typeof w.__mdStudioSync !== "function") {
        loadIframeOnce();
        return;
      }
      const isNewField = lastSyncedField !== r.id;
      lastSyncedField = r.id;
      const res = w.__mdStudioSync({
        doc: docToApply,
        fieldId: r.id,
        mode: liveMode,
        forceContext: Boolean(forceContext || isNewField),
        localMedia: collectLocalMedia(),
      });
      const prefix = liveMode === "before" ? "Было (опубликовано). " : "Стало (черновик). ";
      note.textContent = prefix + (res?.message || "Сцена обновлена без перезагрузки. Прогресс и звук изолированы.");
      if (activeEl && document.contains(activeEl) && document.activeElement !== activeEl) {
        try {
          activeEl.focus({ preventScroll: true });
        } catch {}
      }
    } catch {
      liveLoaded = false;
      loadIframeOnce();
    }
  }

  boot().catch((err) => {
    const f = $("fatal");
    f.hidden = false;
    f.textContent = "Не удалось открыть мастерскую. Обновите страницу через минуту. " + String(err?.message || err);
    setStatus("Каталог недоступен", true);
  });
})();
