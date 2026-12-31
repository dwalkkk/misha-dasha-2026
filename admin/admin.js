(async () => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const api = window.MDContent;
  const allRows = api.catalog();
  const byId = new Map(allRows.map((r) => [r.id, r]));
  const sourceMonths = api.sourceMonths ? api.sourceMonths() : window.LOVE_DATA.months;
  const monthsById = new Map(sourceMonths.map((m) => [m.id, m]));
  const baseMemoryById = new Map();
  for (const m of sourceMonths) {
    for (const mem of m.memories) baseMemoryById.set(mem.id, { month: m, mem });
  }
  const roster = api.speakers ? api.speakers() : [];

  const groups = {
    letter: "Письмо",
    memory: "Фото и видео",
    dialog: "Реплики героев",
    npc: "Жители и дома",
    month: "Календарь",
    end: "Эпилог",
    title: "Заставка и имена",
    changed: "Мои правки",
  };

  const MAX_UPLOAD_BYTES = 4.1 * 1024 * 1024;
  const pendingBlobs = new Map();

  let published, doc, group = "letter", current = null, currentCustom = null, addingMedia = false;
  let invalid = false, stored = true, publishingNow = false, toastTimer = null;

  function warn(text) {
    $("alert").textContent = text;
    $("alert").hidden = !text;
  }

  function showToast(text, linkHref = "", linkLabel = "") {
    const t = $("toast");
    t.replaceChildren(document.createTextNode(text));
    if (linkHref) {
      const a = document.createElement("a");
      a.href = linkHref;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = linkLabel || "Открыть сайт ↗";
      t.append(a);
    }
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 7000);
  }

  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cp = (x) => JSON.parse(JSON.stringify(x));
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const norm = (s) => String(s || "").toLowerCase().replaceAll("ё", "е");

  // Map misha-dasha catalog rows cleanly into dasha-denis categories!
  function uiGroupOf(r) {
    if (!r || r.retired) return null;
    if (r.id === "meta.finaleLetter" || r.id === "meta.finaleTitle") return "letter";
    if (r.id.startsWith("memory.") && r.memoryId) {
      return r.id.endsWith(".caption") ? "memory" : null;
    }
    if (r.id.startsWith("epilogue.")) return "end";
    if (r.id.startsWith("month.") && !r.id.endsWith(".additions") && ["text", "multiline"].includes(r.type)) return "month";
    if (r.id.startsWith("voice.") && r.id.endsWith(".label")) return "month";
    if (r.group === "Оформление" && ["text", "multiline"].includes(r.type)) return "title";
    if (r.id.startsWith("speaker.")) return "title";
    if (r.who || (r.group === "Реплики" && r.id.startsWith("line."))) {
      if (r.dialogueKind && r.dialogueKind !== "story") return "npc";
      return "dialog";
    }
    if (["Реплики", "Катсцены", "Персонажи"].includes(r.group) && ["text", "multiline"].includes(r.type)) return "dialog";
    return null;
  }

  const primaryRows = allRows
    .map((r) => ({ ...r, uiGroup: uiGroupOf(r) }))
    .filter((r) => r.uiGroup !== null);

  // Put Новогоднее письмо first inside letter group!
  primaryRows.sort((a, b) => {
    if (a.id === "meta.finaleLetter") return -1;
    if (b.id === "meta.finaleLetter") return 1;
    return 0;
  });

  const baseVal = (id, fallback) => (own(published.values, id) ? published.values[id] : fallback);
  const curVal = (id, fallback) => (own(doc.values, id) ? doc.values[id] : fallback);
  const setDocVal = (id, v, origDefault) => {
    if (eq(v, origDefault)) delete doc.values[id];
    else doc.values[id] = cp(v);
  };

  const rowBase = (r) => baseVal(r.id, r.value);
  const rowValue = (r) => curVal(r.id, r.value);
  const isDialogue = (r) => Boolean(r && (r.who || (r.group === "Реплики" && r.id.startsWith("line."))));

  function memoryProps(memId) {
    const info = baseMemoryById.get(memId);
    if (!info) return null;
    const m = info.mem;
    return {
      enabled: curVal(`memory.${memId}.enabled`, true),
      day: curVal(`memory.${memId}.day`, m.day),
      type: curVal(`memory.${memId}.type`, m.type),
      src: curVal(`memory.${memId}.src`, m.src),
      thumb: curVal(`memory.${memId}.thumb`, m.thumb || ""),
      caption: curVal(`memory.${memId}.caption`, m.caption || ""),
      badge: curVal(`memory.${memId}.badge`, m.badge || ""),
      badgeColor: curVal(`memory.${memId}.badgeColor`, m.badgeColor || "pink"),
    };
  }

  function memoryDirty(memId) {
    const info = baseMemoryById.get(memId);
    if (!info) return false;
    const m = info.mem;
    const defs = {
      enabled: true, day: m.day, type: m.type, src: m.src,
      thumb: m.thumb || "", caption: m.caption || "", badge: m.badge || "", badgeColor: m.badgeColor || "pink",
    };
    return Object.entries(defs).some(([k, def]) => !eq(curVal(`memory.${memId}.${k}`, def), baseVal(`memory.${memId}.${k}`, def)));
  }

  function monthAdditions(monthId, source = "current") {
    const id = `month.${monthId}.additions`;
    const list = source === "base" ? baseVal(id, []) : curVal(id, []);
    return Array.isArray(list) ? list : [];
  }

  function setMonthAdditions(monthId, list) {
    setDocVal(`month.${monthId}.additions`, list, []);
  }

  function dirtyRow(r) {
    if (r.uiGroup === "memory" && r.memoryId) return memoryDirty(r.memoryId);
    if (isDialogue(r)) {
      return !eq(rowValue(r), rowBase(r))
        || !eq(curVal(r.id + ".who", ""), baseVal(r.id + ".who", ""))
        || !eq(curVal(r.id + ".avatar", ""), baseVal(r.id + ".avatar", ""));
    }
    return !eq(rowValue(r), rowBase(r));
  }

  function countChanges() {
    const touched = new Set();
    const allKeys = new Set([...Object.keys(doc.values), ...Object.keys(published.values)]);
    for (const k of allKeys) {
      const defRow = byId.get(k);
      const def = defRow ? defRow.value : k.endsWith(".enabled") ? true : k.endsWith(".additions") ? [] : "";
      if (!eq(curVal(k, def), baseVal(k, def))) {
        const m = /^memory\.([^.]+)\./.exec(k);
        if (m) touched.add("mem:" + m[1]);
        else touched.add(k.replace(/\.(who|avatar)$/, ""));
      }
    }
    return touched.size;
  }

  function label(r) {
    if (r.id === "meta.finaleLetter") return "Новогоднее письмо";
    if (r.id === "meta.finaleTitle") return "Заголовок письма";
    if (r.uiGroup === "memory" && r.memoryId) {
      const p = memoryProps(r.memoryId);
      return `${r.chapter} · ${p ? p.day : ""} число`;
    }
    return [r.chapter, r.location, r.label].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ");
  }

  function safeFilename(rawName, forceExt) {
    const clean = String(rawName || "media")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const dot = clean.lastIndexOf(".");
    const stem = (dot > 0 ? clean.slice(0, dot) : clean || "media").slice(0, 40);
    const ext = (forceExt || (dot > 0 ? clean.slice(dot + 1) : "jpg")).toLowerCase();
    const stamp = Date.now().toString(36).slice(-5);
    return `${stem}_${stamp}.${ext}`;
  }

  async function compressImageIfNeeded(file) {
    if (!file.type.startsWith("image/") || file.type === "image/gif") {
      return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase() };
    }
    const bmp = await createImageBitmap(file);
    try {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size <= 900 * 1024) {
        return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase() };
      }
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      cv.getContext("2d").drawImage(bmp, 0, 0, w, h);
      const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.86));
      return { blob: blob || file, ext: "jpg" };
    } finally {
      bmp.close?.();
    }
  }

  function captureVideoThumb(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.src = url;
      const finish = (blob) => {
        URL.revokeObjectURL(url);
        resolve(blob);
      };
      v.onloadeddata = () => {
        v.currentTime = Math.min(0.2, v.duration || 0);
      };
      v.onseeked = () => {
        try {
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(v.videoWidth || 1, v.videoHeight || 1));
          const cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round((v.videoWidth || 480) * scale));
          cv.height = Math.max(1, Math.round((v.videoHeight || 480) * scale));
          cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height);
          cv.toBlob((b) => finish(b), "image/jpeg", 0.82);
        } catch {
          finish(null);
        }
      };
      v.onerror = () => finish(null);
      setTimeout(() => finish(null), 4000);
    });
  }

  async function uploadBlobNow(relPath, blob, fallbackName) {
    if (!api.publisherApi) return null;
    const upUrl = `${api.publisherApi}/api/upload-blob?project=${encodeURIComponent(api.projectId)}&path=${encodeURIComponent(relPath)}`;
    const upRes = await fetch(upUrl, { method: "POST", body: blob });
    const upJson = await upRes.json().catch(() => ({}));
    if (!upRes.ok || !upJson.ok || !upJson.url) {
      throw Error(upJson.error || `Не удалось загрузить файл ${fallbackName}`);
    }
    return upJson.url;
  }

  async function prepareChosenFile(file) {
    const isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    if (isVideo) {
      if (file.size > MAX_UPLOAD_BYTES) {
        throw Error("Видео больше 4 МБ — пожалуйста, обрежьте или сожмите видео до 4 МБ.");
      }
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
      const srcPath = "media/videos/" + safeFilename(file.name, ext);
      const srcUrl = URL.createObjectURL(file);

      let thumbPath = "";
      let thumbUrl = "";
      const thumbBlob = await captureVideoThumb(file);
      if (thumbBlob) {
        thumbPath = "media/thumbs/" + safeFilename(file.name, "jpg");
        thumbUrl = URL.createObjectURL(thumbBlob);
      }

      if (api.publisherApi) {
        const remoteSrc = await uploadBlobNow(srcPath, file, file.name);
        const remoteThumb = thumbBlob ? await uploadBlobNow(thumbPath, thumbBlob, "thumb.jpg") : "";
        return { type: "video", src: remoteSrc, thumb: remoteThumb, previewUrl: srcUrl, thumbUrl: thumbUrl || remoteThumb };
      }

      pendingBlobs.set(srcPath, { file, url: srcUrl, name: file.name });
      if (thumbBlob) pendingBlobs.set(thumbPath, { file: thumbBlob, url: thumbUrl, name: "thumb.jpg" });
      return { type: "video", src: srcPath, thumb: thumbPath, previewUrl: srcUrl, thumbUrl };
    }
    const { blob, ext } = await compressImageIfNeeded(file);
    if (blob.size > MAX_UPLOAD_BYTES) {
      throw Error("Фото слишком большое даже после сжатия (макс 4 МБ).");
    }
    const srcPath = "media/photos/" + safeFilename(file.name, ext);
    const previewUrl = URL.createObjectURL(blob);
    if (api.publisherApi) {
      const remoteSrc = await uploadBlobNow(srcPath, blob, file.name);
      return { type: "photo", src: remoteSrc, thumb: remoteSrc, previewUrl, thumbUrl: previewUrl };
    }
    pendingBlobs.set(srcPath, { file: blob, url: previewUrl, name: file.name });
    return { type: "photo", src: srcPath, thumb: srcPath, previewUrl, thumbUrl: previewUrl };
  }

  function resolveMediaUrl(relPath) {
    if (!relPath) return "";
    if (/^https:\/\//i.test(relPath)) return relPath;
    const pending = pendingBlobs.get(relPath);
    if (pending) return pending.url;
    return new URL(relPath, api.baseURL).href;
  }

  // Load published & draft
  try {
    published = api.normalize(await api.loadPublished());
  } catch (e) {
    warn("Не удалось получить данные игры. Обновите страницу. " + e.message);
    return;
  }
  doc = cp(published);
  try {
    const raw = localStorage.getItem(api.draftKey);
    const savedBase = localStorage.getItem(api.draftKey + ":base");
    if (raw) {
      const parsed = api.normalize(JSON.parse(raw));
      if (api.validate(parsed).ok) {
        if (savedBase) {
          const prev = api.normalize(JSON.parse(savedBase));
          if (!eq(prev, published)) {
            // Merge non-conflicting draft changes on top of newer published state
            for (const [k, v] of Object.entries(parsed.values)) {
              if (!eq(v, prev.values[k])) doc.values[k] = cp(v);
            }
          } else {
            doc = parsed;
          }
        } else {
          doc = parsed;
        }
      }
    }
    $("local").checked = localStorage.getItem(api.localKey) === "1";
  } catch {
    doc = cp(published);
  }

  function status() {
    const n = countChanges();
    if (publishingNow) {
      $("state").textContent = "Публикую в сеть…";
    } else {
      $("state").textContent = !stored ? "Не сохранено" : n ? "Сохранено в браузере" : "Без изменений";
    }
    $("reset").disabled = !invalid && (!current || !dirtyRow(current)) && !currentCustom;
    $("discard").disabled = !n || publishingNow;
    const chEl = $("count-changed");
    if (chEl) chEl.textContent = String(n);
    const memEl = $("count-memory");
    if (memEl) {
      const addedCount = sourceMonths.reduce((s, m) => s + monthAdditions(m.id).length, 0);
      memEl.textContent = String(baseMemoryById.size + addedCount);
    }
    $("preview").disabled = invalid || !stored;
    $("manage").disabled = invalid || publishingNow;
    $("local").disabled = invalid || !stored;
    const pubBtn = $("publishNow");
    const pubLbl = $("publishLabel");
    if (pubBtn) pubBtn.disabled = invalid || publishingNow;
    if (pubLbl) {
      pubLbl.textContent = publishingNow
        ? "Публикую…"
        : n > 0
          ? `Опубликовать в сеть (${n})`
          : "Опубликовать в сеть";
    }
  }

  function save() {
    try {
      localStorage.setItem(api.draftKey, JSON.stringify(doc));
      localStorage.setItem(api.draftKey + ":base", JSON.stringify(published));
      stored = true;
    } catch {
      stored = false;
      warn("Хранилище браузера недоступно. Скачайте JSON, чтобы сохранить правки.");
    }
    status();
  }

  function collectReferencedUploads(targetDoc) {
    const refs = new Set();
    for (const v of Object.values(targetDoc.values || {})) {
      if (typeof v === "string" && v.startsWith("media/")) refs.add(v);
      else if (Array.isArray(v)) {
        for (const item of v) {
          if (item?.src) refs.add(item.src);
          if (item?.thumb) refs.add(item.thumb);
        }
      }
    }
    const list = [];
    for (const [path, entry] of pendingBlobs.entries()) {
      if (refs.has(path) && entry.file) list.push({ path, ...entry });
    }
    return list;
  }

  async function publishOneClick() {
    if (publishingNow || invalid) return;
    const check = api.validate(doc);
    if (!check.ok) {
      warn("Исправьте перед публикацией: " + check.errors[0]);
      return;
    }
    if (!api.publisherApi) {
      $("manage").click();
      return;
    }
    publishingNow = true;
    warn("");
    status();
    try {
      const uploads = collectReferencedUploads(doc);
      const uploadedBlobs = [];
      for (let i = 0; i < uploads.length; i++) {
        const u = uploads[i];
        $("state").textContent = `Загружаю медиа ${i + 1} из ${uploads.length}…`;
        const upUrl = `${api.publisherApi}/api/upload-blob?project=${encodeURIComponent(api.projectId)}&path=${encodeURIComponent(u.path)}`;
        const upRes = await fetch(upUrl, { method: "POST", body: u.file });
        const upJson = await upRes.json().catch(() => ({}));
        if (!upRes.ok || !upJson.ok) {
          throw Error(upJson.error || `Не удалось загрузить файл ${u.name}`);
        }
        uploadedBlobs.push({ path: upJson.path, url: upJson.url, sha: upJson.sha });
      }

      $("state").textContent = "Сохраняю на сайт…";
      const pubUrl = `${api.publisherApi}/api/publish?project=${encodeURIComponent(api.projectId)}`;
      const res = await fetch(pubUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrides: doc, blobs: uploadedBlobs }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) {
        throw Error(out.error || `Ошибка сервера (HTTP ${res.status})`);
      }

      for (const u of uploads) {
        const e = pendingBlobs.get(u.path);
        if (e) e.file = null;
      }
      if (out.overrides && api.validate(out.overrides).ok) {
        doc = api.normalize(out.overrides);
      }
      published = cp(doc);
      save();
      render(true);
      if ($("publish").open) $("publish").close();
      showToast(
        "Опубликовано в сеть! Изменения уже работают.",
        (out.liveUrl || "../") + "?v=" + Date.now(),
        "Открыть сайт ↗"
      );
    } catch (err) {
      warn("Не удалось опубликовать в сеть: " + String(err?.message || err));
    } finally {
      publishingNow = false;
      status();
    }
  }

  function showAddMediaForm() {
    if (invalid) { $("text").focus(); return; }
    addingMedia = true;
    current = null;
    currentCustom = null;
    $("empty").hidden = true;
    $("editor").hidden = true;
    $("addMediaCard").hidden = false;
    $("newMonth").value = $("chapter").value || sourceMonths[0].id;
    $("newDay").value = "15";
    $("newCaption").value = "";
    $("newBadge").value = "";
    $("newBadgeColor").value = "pink";
    $("newFileInput").value = "";
    $("newFileLabel").textContent = "Выбрать фото или видео с устройства";
    $("newMediaPreview").hidden = true;
    $("newMediaPreview").replaceChildren();
    for (const node of $("results").children) node.setAttribute("aria-current", "false");
    document.body.classList.add("editing");
    document.querySelector("article").scrollTop = 0;
  }

  function renderMediaStage(type, src, thumb) {
    const img = $("photo");
    const vid = $("videoPreview");
    if (type === "video") {
      img.hidden = true;
      vid.hidden = false;
      vid.src = resolveMediaUrl(src);
      vid.poster = thumb ? resolveMediaUrl(thumb) : "";
    } else {
      vid.hidden = true;
      vid.removeAttribute("src");
      img.hidden = false;
      img.src = resolveMediaUrl(src);
    }
  }

  function chooseCustomMemory(monthId, customId) {
    if (invalid) { $("text").focus(); return; }
    const list = monthAdditions(monthId);
    const item = list.find((x) => x.id === customId);
    if (!item) return;
    addingMedia = false;
    current = null;
    currentCustom = { monthId, id: customId };
    $("addMediaCard").hidden = true;
    $("empty").hidden = true;
    $("editor").hidden = false;
    $("mediaPanel").hidden = false;
    $("speakerPanel").hidden = true;
    $("mediaDeletedNote").hidden = true;
    $("original").hidden = true;

    const month = monthsById.get(monthId);
    $("section").textContent = `ФОТО И ВИДЕО · ${month?.name || monthId} · НОВОЕ`;
    $("field").textContent = `${month?.name || ""} · ${item.day} число`;
    $("textLabel").textContent = "Подпись к фото / видео";
    $("text").rows = 4;
    $("text").value = item.caption || "";
    $("memDay").value = String(item.day || 1);
    $("memBadge").value = item.badge || "";
    renderMediaStage(item.type, item.src, item.thumb);

    const delBtn = $("toggleDeleteBtn");
    delBtn.textContent = "Удалить это фото";
    delBtn.className = "danger-btn";

    for (const node of $("results").children) {
      node.setAttribute("aria-current", String(node.dataset.key === `custom:${monthId}:${customId}`));
    }
    paint();
    status();
  }

  function populateSpeakers(r) {
    const whoSel = $("speakerWho");
    const avSel = $("speakerAvatar");
    whoSel.replaceChildren(new Option("По сцене", ""));
    avSel.replaceChildren(new Option("По сцене", ""));
    for (const p of roster) {
      whoSel.add(new Option(p.label, p.key));
      avSel.add(new Option(p.label, p.key));
    }
    whoSel.value = curVal(r.id + ".who", "");
    avSel.value = curVal(r.id + ".avatar", "");
  }

  function choose(id) {
    if (invalid) { $("text").focus(); return; }
    addingMedia = false;
    currentCustom = null;
    $("addMediaCard").hidden = true;
    current = primaryRows.find((r) => r.id === id) || null;
    $("empty").hidden = !!current;
    $("editor").hidden = !current;
    for (const node of $("results").children) node.setAttribute("aria-current", String(node.dataset.key === id));
    if (!current) return;

    const r = current;
    const isMem = r.uiGroup === "memory" && Boolean(r.memoryId);
    const isDlg = isDialogue(r);
    $("mediaPanel").hidden = !isMem;
    $("speakerPanel").hidden = !isDlg;
    $("original").hidden = false;
    $("section").textContent = groups[r.uiGroup] || r.group;
    $("field").textContent = label(r);
    $("previous").textContent = String(rowBase(r) ?? "");
    $("original").open = false;
    $("textLabel").textContent = isMem ? "Подпись к фото / видео" : "Текст в игре";
    $("text").value = String(rowValue(r) ?? "");
    $("text").rows = r.id === "meta.finaleLetter" ? 12 : isMem ? 4 : 5;

    if (isDlg) populateSpeakers(r);

    if (isMem) {
      const p = memoryProps(r.memoryId);
      renderMediaStage(p.type, p.src, p.thumb);
      $("memDay").value = String(p.day);
      $("memBadge").value = p.badge || "";
      const isDeleted = p.enabled === false;
      $("mediaDeletedNote").hidden = !isDeleted;
      const delBtn = $("toggleDeleteBtn");
      delBtn.textContent = isDeleted ? "Вернуть в календарь" : "Удалить из календаря";
      delBtn.className = isDeleted ? "restore-btn" : "danger-btn";
    }

    paint();
    status();
  }

  function paint() {
    const text = $("text").value;
    const max = current?.maxLength || 2400;
    $("limit").textContent = text.length + " / " + max;
    const grp = current ? current.uiGroup : "memory";
    $("sample").className = grp;
    const titleRow = primaryRows.find((r) => r.id === "meta.finaleTitle");
    $("by").textContent =
      grp === "letter" && current?.id === "meta.finaleLetter" && titleRow
        ? String(rowValue(titleRow) ?? "")
        : ["dialog", "npc"].includes(grp)
          ? (current.speakerLabel || current.label)
          : "";
    $("render").textContent = text;
    $("text").setAttribute("aria-invalid", String(invalid));
  }

  function render(keep = false) {
    const query = norm($("search").value.trim());
    const month = $("chapter").value;
    const inMemoryMode = !query && group === "memory";

    $("chapter").hidden = !!query || !["memory", "month"].includes(group);
    $("addMediaBtn").hidden = !inMemoryMode;

    const hits = primaryRows.filter((r) =>
      query
        ? norm([groups[r.uiGroup], label(r), rowBase(r), rowValue(r)].join(" ")).includes(query)
        : group === "changed"
          ? dirtyRow(r)
          : r.uiGroup === group && (!month || month === r.monthId || r.chapter === monthsById.get(month)?.name)
    );

    const customHits = [];
    if (query || group === "memory" || group === "changed") {
      for (const m of sourceMonths) {
        if (month && month !== m.id && !query) continue;
        const baseList = monthAdditions(m.id, "base");
        const curList = monthAdditions(m.id, "current");
        for (const item of curList) {
          const isNewOrEdited = !eq(item, baseList.find((x) => x.id === item.id));
          if (group === "changed" && !query && !isNewOrEdited) continue;
          if (query && !norm(`${m.name} ${item.day} ${item.caption} ${item.badge}`).includes(query)) continue;
          customHits.push({ month: m, item, dirty: isNewOrEdited });
        }
      }
    }

    const totalHits = hits.length + customHits.length;
    $("listname").textContent = query ? "Найдено · " + totalHits : groups[group];
    for (const btn of $("categories").children) btn.setAttribute("aria-pressed", String(!query && btn.dataset.group === group));
    $("results").replaceChildren();

    for (const ch of customHits) {
      const btn = document.createElement("button");
      const key = `custom:${ch.month.id}:${ch.item.id}`;
      btn.dataset.key = key;
      btn.className = "has-thumb" + (ch.dirty ? " changed" : "");
      const img = document.createElement("img");
      img.className = "r-thumb";
      img.alt = "";
      img.loading = "lazy";
      img.src = resolveMediaUrl(ch.item.thumb || ch.item.src);
      const top = document.createElement("div");
      top.className = "r-meta";
      const title = document.createElement("strong");
      title.textContent = `${ch.month.name} · ${ch.item.day} число`;
      const pill = document.createElement("span");
      pill.className = "pill pill-new";
      pill.textContent = "Новое";
      top.append(title, pill);
      const body = document.createElement("span");
      body.textContent = ch.item.caption || (ch.item.type === "video" ? "Новое видео" : "Новое фото");
      btn.append(img, top, body);
      btn.onclick = () => {
        chooseCustomMemory(ch.month.id, ch.item.id);
        if (!invalid) { document.body.classList.add("editing"); document.querySelector("article").scrollTop = 0; window.scrollTo(0, 0); }
      };
      $("results").append(btn);
    }

    for (const r of hits) {
      const btn = document.createElement("button");
      btn.dataset.key = r.id;
      const isMem = r.uiGroup === "memory" && Boolean(r.memoryId);
      if (isMem) {
        const p = memoryProps(r.memoryId);
        const isDel = p.enabled === false;
        btn.className = "has-thumb" + (dirtyRow(r) ? " changed" : "") + (isDel ? " is-deleted" : "");
        const img = document.createElement("img");
        img.className = "r-thumb";
        img.alt = "";
        img.loading = "lazy";
        img.src = resolveMediaUrl(p.thumb || p.src);
        const top = document.createElement("div");
        top.className = "r-meta";
        const title = document.createElement("strong");
        title.textContent = `${r.chapter} · ${p.day} число`;
        top.append(title);
        if (isDel) {
          const pill = document.createElement("span");
          pill.className = "pill pill-del";
          pill.textContent = "Удалено";
          top.append(pill);
        }
        const body = document.createElement("span");
        body.textContent = p.caption || "Без подписи";
        btn.append(img, top, body);
      } else {
        const title = document.createElement("strong");
        const body = document.createElement("span");
        title.textContent = label(r);
        body.textContent = String(rowValue(r) ?? "");
        btn.classList.toggle("changed", dirtyRow(r));
        btn.append(title, body);
      }
      btn.onclick = () => {
        choose(r.id);
        if (!invalid) { document.body.classList.add("editing"); document.querySelector("article").scrollTop = 0; window.scrollTo(0, 0); }
      };
      $("results").append(btn);
    }

    if (!totalHits) {
      $("results").textContent = group === "changed" && !query ? "Здесь появятся изменённые записи." : "Совпадений нет";
    }

    if (addingMedia) return;
    if (keep && currentCustom && customHits.some((x) => x.month.id === currentCustom.monthId && x.item.id === currentCustom.id)) {
      chooseCustomMemory(currentCustom.monthId, currentCustom.id);
    } else if (keep && current && hits.includes(current)) {
      choose(current.id);
    } else if (hits[0]) {
      choose(hits[0].id);
    } else if (customHits[0]) {
      chooseCustomMemory(customHits[0].month.id, customHits[0].item.id);
    } else {
      choose(null);
    }
  }

  for (const [key, name] of Object.entries(groups)) {
    const btn = document.createElement("button");
    const count = document.createElement("span");
    btn.dataset.group = key;
    btn.textContent = name;
    count.id = "count-" + key;
    count.textContent = String(primaryRows.filter((r) => r.uiGroup === key).length);
    btn.append(count);
    btn.onclick = () => {
      if (invalid) return $("text").focus();
      addingMedia = false;
      group = key;
      $("search").value = "";
      $("chapter").value = "";
      render();
      $("results").scrollTop = 0;
    };
    $("categories").append(btn);
  }

  $("chapter").add(new Option("Все месяцы", ""));
  for (const m of sourceMonths) {
    $("chapter").add(new Option(m.name, m.id));
    $("newMonth").add(new Option(m.name, m.id));
  }
  $("chapter").onchange = $("search").oninput = () => { if (!invalid) { addingMedia = false; render(); } };
  $("back").onclick = () => { if (!invalid) { addingMedia = false; document.body.classList.remove("editing"); render(true); } };

  $("text").oninput = () => {
    const v = $("text").value;
    if (currentCustom) {
      const list = cp(monthAdditions(currentCustom.monthId));
      const idx = list.findIndex((x) => x.id === currentCustom.id);
      if (idx < 0) return;
      list[idx].caption = v;
      const err = api.check(`month.${currentCustom.monthId}.additions`, list);
      if (err) {
        invalid = true; warn(err); status(); $("state").textContent = "Исправьте текст";
      } else {
        invalid = false; warn("");
        setMonthAdditions(currentCustom.monthId, list);
        save();
        const btn = $("results").querySelector('[aria-current="true"]');
        if (btn) btn.lastChild.textContent = v || "Новое фото";
      }
      paint();
      return;
    }
    const r = current;
    if (!r) return;
    const err = api.check(r.id, v);
    if (err) {
      invalid = true; warn(err); status(); $("state").textContent = "Исправьте текст";
    } else {
      invalid = false; warn("");
      setDocVal(r.id, v, r.value);
      save();
      const btn = $("results").querySelector('[aria-current="true"]');
      if (btn) {
        btn.lastChild.textContent = v;
        btn.classList.toggle("changed", dirtyRow(r));
      }
    }
    $("search").disabled = $("chapter").disabled = invalid;
    paint();
  };

  $("speakerWho").onchange = () => {
    if (!current || !isDialogue(current)) return;
    setDocVal(current.id + ".who", $("speakerWho").value, "");
    save();
    render(true);
  };
  $("speakerAvatar").onchange = () => {
    if (!current || !isDialogue(current)) return;
    setDocVal(current.id + ".avatar", $("speakerAvatar").value, "");
    save();
    render(true);
  };

  $("memDay").oninput = () => {
    const day = Number($("memDay").value);
    if (!Number.isInteger(day) || day < 1 || day > 31) return;
    if (currentCustom) {
      const list = cp(monthAdditions(currentCustom.monthId));
      const item = list.find((x) => x.id === currentCustom.id);
      if (!item) return;
      item.day = day;
      setMonthAdditions(currentCustom.monthId, list);
      save();
      render(true);
      return;
    }
    if (!current?.memoryId) return;
    const orig = baseMemoryById.get(current.memoryId).mem;
    setDocVal(`memory.${current.memoryId}.day`, day, orig.day);
    save();
    render(true);
  };

  $("memBadge").oninput = () => {
    const badge = $("memBadge").value;
    if (currentCustom) {
      const list = cp(monthAdditions(currentCustom.monthId));
      const item = list.find((x) => x.id === currentCustom.id);
      if (!item) return;
      if (badge.trim()) item.badge = badge;
      else delete item.badge;
      setMonthAdditions(currentCustom.monthId, list);
      save();
      return;
    }
    if (!current?.memoryId) return;
    const orig = baseMemoryById.get(current.memoryId).mem;
    const err = api.check(`memory.${current.memoryId}.badge`, badge);
    if (err) { warn(err); return; }
    warn("");
    setDocVal(`memory.${current.memoryId}.badge`, badge, orig.badge || "");
    save();
  };

  $("toggleDeleteBtn").onclick = () => {
    if (currentCustom) {
      if (!confirm("Удалить добавленное фото из календаря?")) return;
      const list = cp(monthAdditions(currentCustom.monthId)).filter((x) => x.id !== currentCustom.id);
      setMonthAdditions(currentCustom.monthId, list);
      currentCustom = null;
      save();
      render(false);
      return;
    }
    if (!current?.memoryId) return;
    const memId = current.memoryId;
    const p = memoryProps(memId);
    const nextEnabled = p.enabled === false;
    setDocVal(`memory.${memId}.enabled`, nextEnabled, true);
    save();
    render(true);
  };

  $("replaceFileInput").onchange = async () => {
    const file = $("replaceFileInput").files[0];
    if (!file) return;
    try {
      $("state").textContent = "Обрабатываю файл…";
      const prep = await prepareChosenFile(file);
      if (currentCustom) {
        const list = cp(monthAdditions(currentCustom.monthId));
        const item = list.find((x) => x.id === currentCustom.id);
        if (!item) return;
        item.type = prep.type;
        item.src = prep.src;
        if (prep.thumb) item.thumb = prep.thumb;
        setMonthAdditions(currentCustom.monthId, list);
        save();
        render(true);
      } else if (current?.memoryId) {
        const memId = current.memoryId;
        const orig = baseMemoryById.get(memId).mem;
        setDocVal(`memory.${memId}.type`, prep.type, orig.type);
        setDocVal(`memory.${memId}.src`, prep.src, orig.src);
        setDocVal(`memory.${memId}.thumb`, prep.thumb || "", orig.thumb || "");
        save();
        render(true);
      }
      warn("");
      showToast("Файл заменён! Нажмите «Опубликовать в сеть», чтобы сохранить на сайте.");
    } catch (e) {
      warn(String(e?.message || e));
    } finally {
      $("replaceFileInput").value = "";
      status();
    }
  };

  let preparedNewMedia = null;
  $("addMediaBtn").onclick = () => {
    preparedNewMedia = null;
    showAddMediaForm();
  };
  $("cancelNewMedia").onclick = () => {
    addingMedia = false;
    preparedNewMedia = null;
    $("addMediaCard").hidden = true;
    document.body.classList.remove("editing");
    render(false);
  };
  $("newFileInput").onchange = async () => {
    const file = $("newFileInput").files[0];
    if (!file) return;
    try {
      $("newFileLabel").textContent = "Обрабатываю файл…";
      preparedNewMedia = await prepareChosenFile(file);
      $("newFileLabel").textContent = `Выбран: ${file.name} (нажмите, чтобы заменить)`;
      const box = $("newMediaPreview");
      box.replaceChildren();
      if (preparedNewMedia.type === "video") {
        const v = document.createElement("video");
        v.controls = true;
        v.playsInline = true;
        v.src = preparedNewMedia.previewUrl;
        box.append(v);
      } else {
        const img = document.createElement("img");
        img.alt = "Предпросмотр нового фото";
        img.src = preparedNewMedia.previewUrl;
        box.append(img);
      }
      box.hidden = false;
      warn("");
    } catch (e) {
      preparedNewMedia = null;
      $("newFileLabel").textContent = "Выбрать фото или видео с устройства";
      warn(String(e?.message || e));
    }
  };

  $("saveNewMedia").onclick = () => {
    if (!preparedNewMedia) {
      warn("Сначала выберите фото или видео с устройства.");
      return;
    }
    const monthId = $("newMonth").value;
    const day = Number($("newDay").value);
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      warn("Укажите день месяца от 1 до 31.");
      return;
    }
    const caption = $("newCaption").value.trim();
    const badge = $("newBadge").value.trim();
    const badgeColor = $("newBadgeColor").value;
    const newItem = {
      id: "custom-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      day,
      type: preparedNewMedia.type,
      src: preparedNewMedia.src,
      ...(preparedNewMedia.thumb ? { thumb: preparedNewMedia.thumb } : {}),
      caption,
      ...(badge ? { badge, badgeColor } : {}),
    };
    const nextList = [...cp(monthAdditions(monthId)), newItem];
    const err = api.check(`month.${monthId}.additions`, nextList);
    if (err) {
      warn(err);
      return;
    }
    warn("");
    setMonthAdditions(monthId, nextList);
    save();
    addingMedia = false;
    preparedNewMedia = null;
    $("addMediaCard").hidden = true;
    currentCustom = { monthId, id: newItem.id };
    render(true);
    showToast("Добавлено в календарь! Нажмите «Опубликовать в сеть», чтобы выгрузить на сайт.");
  };

  $("reset").onclick = () => {
    if (currentCustom) {
      const baseList = monthAdditions(currentCustom.monthId, "base");
      const orig = baseList.find((x) => x.id === currentCustom.id);
      const list = cp(monthAdditions(currentCustom.monthId));
      const idx = list.findIndex((x) => x.id === currentCustom.id);
      if (idx >= 0) {
        if (orig) list[idx] = cp(orig);
        else list.splice(idx, 1);
        setMonthAdditions(currentCustom.monthId, list);
        if (!orig) currentCustom = null;
        save();
        render(Boolean(orig));
      }
      return;
    }
    if (!current) return;
    if (current.uiGroup === "memory" && current.memoryId) {
      const m = baseMemoryById.get(current.memoryId).mem;
      const defs = {
        enabled: true, day: m.day, type: m.type, src: m.src,
        thumb: m.thumb || "", caption: m.caption || "", badge: m.badge || "", badgeColor: m.badgeColor || "pink",
      };
      for (const [k, def] of Object.entries(defs)) {
        setDocVal(`memory.${current.memoryId}.${k}`, baseVal(`memory.${current.memoryId}.${k}`, def), def);
      }
      invalid = false;
      warn("");
      save();
      render(true);
      return;
    }
    if (isDialogue(current)) {
      setDocVal(current.id + ".who", baseVal(current.id + ".who", ""), "");
      setDocVal(current.id + ".avatar", baseVal(current.id + ".avatar", ""), "");
    }
    $("text").value = String(rowBase(current) ?? "");
    $("text").oninput();
    if (group === "changed") render(true);
  };

  $("preview").onclick = () => {
    const url = new URL(api.baseURL);
    url.searchParams.set("preview", "admin");
    if (current) url.searchParams.set("field", current.id);
    window.open(url, "_blank", "noopener");
  };

  $("local").onchange = () => {
    try {
      localStorage.setItem(api.localKey, $("local").checked ? "1" : "0");
      $("state").textContent = "Обновите вкладку игры";
    } catch {
      $("local").checked = false;
      warn("Браузер запретил запись.");
    }
  };

  $("publishNow").onclick = publishOneClick;
  $("dialogPublishBtn").onclick = publishOneClick;

  $("manage").onclick = () => {
    $("changes").textContent = "Изменений готово к публикации: " + countChanges();
    $("notice").textContent = "";
    $("publish").showModal();
  };

  $("download").onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2) + "\n"], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "content-overrides.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $("notice").textContent = "Резервная копия content-overrides.json скачана.";
  };

  $("import").onclick = () => $("file").click();
  $("file").onchange = async () => {
    const file = $("file").files[0];
    if (!file) return;
    try {
      if (file.size > 2e6) throw Error("Файл больше 2 МБ.");
      const next = api.normalize(JSON.parse(await file.text()));
      const check = api.validate(next);
      if (!check.ok) throw Error(check.errors[0]);
      if (countChanges() && !confirm("Заменить текущий черновик содержимым файла?")) return;
      doc = next;
      save();
      $("publish").close();
      document.body.classList.remove("editing");
      $("categories").lastChild.click();
    } catch (e) {
      $("notice").textContent = "Импорт отменён. " + e.message;
    } finally {
      $("file").value = "";
    }
  };

  $("discard").onclick = () => {
    if (!confirm("Удалить все неопубликованные правки и вернуть текущую версию из сети?")) return;
    doc = cp(published);
    pendingBlobs.clear();
    currentCustom = null;
    addingMedia = false;
    save();
    render(true);
    $("publish").close();
  };

  render();
  status();
})().catch((err) => {
  document.getElementById("state").textContent = "Ошибка загрузки";
  console.error(err);
});
