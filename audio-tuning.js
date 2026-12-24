/* Optional, per-page mix preview. Only ?audioDebug=1 enables it. */
(() => {
  "use strict";
  if (new URLSearchParams(location.search).get("audioDebug") !== "1" || window.AudioTuning) return;
  const controls = [
    ["fireworks", "Fireworks gain", 0, 1, 0.01],
    ["finaleCards", "Finale cards gain", 0, 1, 0.01],
    ["footsteps", "Footsteps gain", 0, 1, 0.01],
    ["uiClicks", "UI clicks gain", 0, 1, 0.01],
    ["finaleLowpassHz", "Finale lowpass Hz", 1200, 8000, 50],
  ];
  window.AudioTuning = Object.freeze({
    createMix(defaults) {
      const preview = { ...defaults };
      if (document.body) mount(preview, defaults);
      else document.addEventListener("DOMContentLoaded", () => mount(preview, defaults), { once: true });
      return preview;
    },
  });
  const changed = () => window.dispatchEvent(new Event("md-audio-tuning"));

  function mount(values, defaults) {
    const panel = document.createElement("details");
    panel.id = "audio-tuning";
    panel.lang = "en";
    const css = document.createElement("style");
    css.textContent = `
      #audio-tuning{position:fixed;z-index:9999;--mix-top:max(6px,env(safe-area-inset-top));top:var(--mix-top);left:50%;transform:translateX(-50%);
        box-sizing:border-box;font:400 16px/1.2 MinecraftPixel,monospace;color:#f5d33f;background:#24191e;
        border:2px solid #886d42;border-radius:4px;box-shadow:0 2px 0 #120e10;text-align:left;color-scheme:dark}
      body:has(#screen-map.active) #audio-tuning{--mix-top:calc(env(safe-area-inset-top,0px) + 52px)}
      #audio-tuning[open]{width:min(252px,calc(100vw - 32px))}
      #audio-tuning summary{padding:9px 12px;min-height:24px;line-height:24px;box-sizing:content-box;cursor:pointer}
      #audio-tuning .mix-controls{box-sizing:border-box;max-height:calc(100vh - var(--mix-top) - 56px);max-height:calc(100dvh - var(--mix-top) - env(safe-area-inset-bottom,0px) - 56px);
        overflow:auto;overscroll-behavior:contain;padding:0 12px 10px}
      #audio-tuning .mix-row{display:grid;grid-template-columns:1fr auto;align-items:center;margin:4px 0 0;color:#ffefcd}
      #audio-tuning output{color:#f5d33f;font-variant-numeric:tabular-nums}
      #audio-tuning input{grid-column:1/-1;width:100%;height:24px;margin:0;accent-color:#f5d33f;touch-action:pan-y}
      #audio-tuning button{font:inherit;background:#382930;color:#f5d33f;border:1px solid #886d42;padding:5px 10px;cursor:pointer}
      #audio-tuning :focus-visible{outline:2px solid #f5d33f;outline-offset:-2px}`;
    const title = document.createElement("summary");
    title.textContent = "Live audio tuning";
    const body = document.createElement("div");
    body.className = "mix-controls";
    const refresh = [];
    for (const [key, text, min, max, step] of controls) {
      const row = document.createElement("div"), label = document.createElement("label");
      row.className = "mix-row";
      label.textContent = text;
      const input = document.createElement("input"), output = document.createElement("output");
      input.id = "mix-" + key;
      input.type = "range"; input.min = min; input.max = max; input.step = step;
      label.htmlFor = input.id;
      output.setAttribute("for", input.id);
      output.setAttribute("aria-hidden", "true");
      const draw = () => {
        input.value = values[key];
        output.value = key === "finaleLowpassHz" ? String(values[key]) : values[key].toFixed(2);
      };
      input.addEventListener("input", () => {
        values[key] = input.valueAsNumber;
        draw();
        changed();
      });
      draw();
      refresh.push(draw);
      row.append(label, output, input);
      body.append(row);
    }
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "Reset";
    reset.addEventListener("click", () => {
      Object.assign(values, defaults);
      refresh.forEach(draw => draw());
      changed();
    });
    panel.addEventListener("keydown", event => {
      event.stopPropagation(); // Range arrows and Space belong to the controls, not the map.
      if (event.key === "Escape" && panel.open) { panel.open = false; title.focus(); }
    });
    body.append(reset);
    panel.append(title, body);
    document.head.append(css);
    document.body.append(panel);
  }
})();
