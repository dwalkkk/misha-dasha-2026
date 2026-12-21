/* The finale's open photo contour and complete album. */
(function () {
  "use strict";
  const get = (id) => document.getElementById(id);
  const modal = get("finale-gallery-modal");
  const opener = get("btn-open-finale-gallery");
  const dismiss = get("btn-close-finale-gallery");
  const grid = get("finale-gallery-grid");
  const filter = get("finale-gallery-filter");
  const count = get("finale-gallery-count");
  if (!modal || !grid || !opener) return;

  let entries = [];
  let adapter = null;
  let cards = new Map();

  function label(node, text, cls) {
    const span = document.createElement("span");
    span.textContent = text;
    if (cls) span.className = cls;
    node.appendChild(span);
    return span;
  }

  // Match the source game's empty heart contour. Wide low viewports use authored
  // equal-feeling spacings on the same outline so actual touch boxes do not overlap.
  const sourceCurve = Array.from({ length: 97 }, (_, i) => {
    const t = Math.PI * i / 96;
    return {
      x: Math.sin(t) ** 3,
      y: -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)),
    };
  });
  const minCurveY = Math.min(...sourceCurve.map((p) => p.y));
  const curveHeight = sourceCurve.at(-1).y - minCurveY;
  const wideProfiles = [
    // Rounded lobes, one low central tip; the right hand side mirrors to the left.
    [[.29,.156],[.57,.025],[.84,.045],[1,.34],[.91,.64],[.62,.79],[.32,.914]],
    [[.33,.16],[.65,.018],[.88,.085],[1,.40],[.89,.69],[.51,.865]],
    [[.34,.10],[.67,.02],[1,.29],[.86,.64],[.50,.84]],
    [[.40,.085],[.76,0],[1,.40],[.68,.74],[.35,.90]],
    [[.40,.075],[.79,.02],[1,.42],[.64,.77]],
  ];

  const calViewport = get("cal-grid-wrap");
  const calBook = get("calendar-book");
  const calHint = calBook?.querySelector(".cal-scroll-hint");
  function syncCalendarHint() {
    if (!calViewport || !calBook || !calHint) return;
    const range = Math.max(0, calViewport.scrollHeight - calViewport.clientHeight);
    calBook.toggleAttribute("data-cal-scroll", range > 2);
    if (range <= 2) return;
    calHint.textContent = calViewport.scrollTop <= 2 ? "Листай недели ↓"
      : calViewport.scrollTop >= range - 2 ? "Предыдущие недели ↑" : "Листай недели ↑↓";
  }
  calViewport?.addEventListener("scroll", syncCalendarHint, { passive: true });

  function show() {
    if (!entries.length || !adapter) return;
    filter.value = "all";
    render();
    modal.classList.remove("hidden");
    grid.parentElement.scrollTop = 0;
    window.__playUiCue?.("confirm");
  }

  function render() {
    const group = filter.value;
    const visible = entries.map((mem, index) => ({ mem, index }))
      .filter(({ mem }) => group === "all" || String(mem.monthIndex) === group);
    cards = new Map();
    const list = document.createDocumentFragment();
    const inAlbum = visible.map(({ mem }) => mem);
    for (const [position, { mem, index }] of visible.entries()) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "finale-gallery-tile";
      const date = adapter.date(mem);
      const kind = mem.type === "video" ? "Видео" : "Фото";
      tile.setAttribute("aria-label", `${kind} ${index + 1} из ${entries.length}. ${date}${mem.badge ? ". " + mem.badge : ""}`);
      tile.dataset.memoryId = String(mem.id);
      if (adapter.viewed(mem.id)) tile.classList.add("is-seen");

      const frame = label(tile, "", "finale-gallery-preview");
      const thumb = adapter.thumb(mem);
      if (thumb) {
        const image = document.createElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.src = thumb;
        frame.appendChild(image);
      }
      const marker = label(frame, mem.type === "video" ? "▶" : "◇", "finale-gallery-kind");
      marker.setAttribute("aria-hidden", "true");
      const line = label(tile, "", "finale-gallery-tileline");
      label(line, date || kind);
      label(line, String(index + 1).padStart(2, "0"), "finale-gallery-index");
      tile.addEventListener("click", () => {
        window.__playUiCue?.("confirm");
        adapter.select(inAlbum, position);
      });
      cards.set(mem.id, tile);
      list.appendChild(tile);
    }
    grid.replaceChildren(list);
    count.textContent = group === "all" ? `Всего: ${entries.length}` : `${visible.length} из ${entries.length}`;
  }

  function close(manual = false) {
    if (manual && !modal.classList.contains("hidden")) window.__playUiCue?.("back");
    modal.classList.add("hidden");
  }
  opener.addEventListener("click", show);
  dismiss.addEventListener("click", () => close(true));
  modal.addEventListener("click", (e) => { if (e.target === modal) close(true); });
  filter.addEventListener("change", () => { render(); grid.parentElement.scrollTop = 0; });

  window.FinaleGallery = {
    configure(memories, options) {
      entries = memories;
      adapter = options;
      opener.disabled = !entries.length;
      get("finale-gallery-total").textContent = entries.length ? String(entries.length) : "";
      const groups = new Map();
      for (const mem of entries) {
        if (!groups.has(mem.monthIndex)) groups.set(mem.monthIndex, options.month(mem));
      }
      filter.replaceChildren(new Option("Весь год", "all"));
      for (const [id, title] of groups) filter.appendChild(new Option(title, String(id)));
      close();
      grid.replaceChildren();
      cards.clear();
    },
    syncCalendarHint,
    isOpen: () => !modal.classList.contains("hidden"),
    close,
    setViewed(id) { const tile = cards.get(id); if (tile) tile.classList.add("is-seen"); },
  };
})();
