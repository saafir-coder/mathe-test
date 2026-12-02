// raster.js: a grid of Kästchen, some grey. "Welcher Anteil ist grau?"
// Config {rows, cols, grey, rest?}: the grey cells are full rows from the top, then a block
// at the left below them. rest = [r, c] is that block's size (default [1, grey mod cols]).
// Item mode (config has rows): stage 0 picture only, "Alle zählen" numbers every cell,
// "Grau zählen" numbers the grey cells and says "9 von 24 Kästchen sind grau".
// It never shows the gekürzt fraction, because that is the answer the student must find.
// Empty config = free play: tap a Kästchen to make it grey or white; the Anteil updates live.
// Visuals.raster.layout(config) and .lines(config) are pure (tools/test_visuals.mjs checks them).
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const PRESETS = [
    { label: "4 · 6", cfg: { rows: 4, cols: 6, grey: 9 } },
    { label: "3 · 4", cfg: { rows: 3, cols: 4, grey: 0 } },
    { label: "2 · 5", cfg: { rows: 2, cols: 5, grey: 0 } },
  ];

  function layout(cfg) {
    const rows = +cfg.rows, cols = +cfg.cols, grey = +cfg.grey || 0;
    const left = grey % cols;
    const [rr, rc] = cfg.rest || (left ? [1, left] : [0, 0]);
    const full = (grey - rr * rc) / cols;
    if (!Number.isInteger(full) || full < 0 || full + rr > rows || rc > cols)
      throw new Error(`raster: ${grey} grau passt nicht zu ${rows} · ${cols} und rest ${rr} · ${rc}`);
    const on = new Set();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      if (r < full || (r < full + rr && c < rc)) on.add(r * cols + c);
    return { rows, cols, grey, full, rr, rc, on };
  }

  function lines(cfg) {
    const L = layout(cfg), all = L.rows * L.cols;
    const part = (n, k) => (n === 1 ? `${k}` : `${n} · ${k}`);
    const parts = [];
    if (L.full) parts.push(part(L.full, L.cols));
    if (L.rr) parts.push(part(L.rr, L.rc));
    const g = parts.length === 1 && !parts[0].includes("·") ? `${L.grey}` : `${parts.join(" + ")} = ${L.grey}`;
    return { all, grey: L.grey, lines: [["Alle:", `${L.rows} · ${L.cols} = ${all}`], ["Grau:", g]] };
  }

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  window.Visuals.raster = function (container, config) {
    config = config || {};
    const free = !config.rows;
    const UI = window.UI || {};
    const math = UI.math || (s => s);
    let cfg = free ? PRESETS[0].cfg : config;
    let L, stage = 0, on;
    container.innerHTML = `<div class="rs">
      ${free ? `<p class="wg-lab">Wähle:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${i}" aria-pressed="${i === 0}">${p.label}</button>`).join("")}</div>` : ""}
      <div class="rs-grid"></div>
      <p class="wg-say rs-say" role="status" aria-live="polite"></p>
      <div class="lines rs-lines"></div>
      <div class="row rs-btns">${free ? "" : `<button class="btn rs-next"></button>`}<button class="btn rs-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const grid = $(".rs-grid"), say = $(".rs-say"), linesBox = $(".rs-lines"), nextBtn = $(".rs-next");

    function start() {
      L = layout(cfg);
      on = new Set(L.on);
      stage = 0;
      draw();
    }

    function draw() {
      const n = L.rows * L.cols;
      grid.style.gridTemplateColumns = `repeat(${L.cols}, 1fr)`;
      grid.style.maxWidth = free ? `${L.cols * 58}px` : `${Math.min(360, L.cols * 52)}px`;
      grid.classList.toggle("small", L.cols > 6);
      let k = 0, html = "";
      for (let i = 0; i < n; i++) {
        const g = on.has(i);
        if (g) k++;
        const label = stage === 1 ? i + 1 : stage === 2 && g ? k : "";
        html += free
          ? `<button class="rs-cell${g ? " on" : ""}" data-i="${i}" aria-pressed="${g}" aria-label="Kästchen ${i + 1}${g ? ", grau" : ""}">${label}</button>`
          : `<div class="rs-cell${g ? " on" : ""}" aria-hidden="true">${label}</div>`;
      }
      grid.innerHTML = html;
      if (free) return drawFree();
      const r = lines(cfg);
      if (stage === 0) {
        say.innerHTML = "Welcher Teil ist grau? Zähle zuerst alle Kästchen.";
        nextBtn.textContent = "Alle zählen";
      } else if (stage === 1) {
        say.innerHTML = `${L.rows} Reihen mit je ${L.cols} Kästchen. Das sind ${r.all} Kästchen.`;
        nextBtn.textContent = "Grau zählen";
      } else {
        say.innerHTML = `${r.grey} von ${r.all} Kästchen sind grau. Das ist ${math(`${r.grey}/${r.all}`)} vom Ganzen. Kannst du kürzen?`;
      }
      nextBtn.hidden = stage === 2;
      linesBox.innerHTML = r.lines.slice(0, stage).map(([lab, l]) =>
        `<div class="line"><span class="rs-lab">${lab}</span> ${math(l)}</div>`).join("");
    }

    function drawFree() {
      const all = L.rows * L.cols, g = on.size, d = gcd(g, all);
      say.innerHTML = g ? `${g} von ${all} Kästchen sind grau.` : "Tippe Kästchen an. Sie werden grau.";
      let l = "";
      if (g && g < all) l = d > 1 ? `${g}/${all} = ${g / d}/${all / d}   | kürzen mit ${d}` : `${g}/${all}`;
      else if (g === all) l = `${g}/${all} = 1`;
      // same look as every Rechenweg line in the app (Kommandostrich drawn by app.js)
      const lineHTML = UI.lineHTML || (s => `<div class="line">${math(s)}</div>`);
      linesBox.innerHTML = l ? `<p class="rs-lab">Anteil grau:</p>${lineHTML(l)}` : "";
    }

    grid.addEventListener("click", e => {
      const b = e.target.closest(".rs-cell[data-i]");
      if (!b) return;
      const i = +b.dataset.i;
      if (on.has(i)) on.delete(i); else on.add(i);
      draw();
    });
    if (nextBtn) nextBtn.addEventListener("click", () => { if (stage < 2) { stage++; draw(); } });
    $(".rs-reset").addEventListener("click", start);
    container.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      cfg = PRESETS[+b.dataset.preset].cfg;
      start();
    }));
    start();
    return { destroy() { container.innerHTML = ""; } };
  };
  window.Visuals.raster.layout = layout;
  window.Visuals.raster.lines = lines;
})();
