// zahlenstrahl.js: number line. Drag a number card onto its place (or tap the card, then tap the line).
// It snaps to the nearest allowed place and says right / wrong (with a direction).
// Config: { min, max, step, points: ["−3", "3/10", "1 1/2"], labels?: [...], caption? }. Empty config = free play.
// Snap size = the biggest unit that hits every tick and every point exactly (gcd of step and points − min).
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const NS = "http://www.w3.org/2000/svg";
  const MINUS = "−";
  const PRESETS = [
    { label: "Brüche 0 bis 2", cfg: { min: "0", max: "2", step: "1/10", points: ["4/5", "3/10", "23/20", "6/6", "6/15"] } },
    { label: "Negative Zahlen", cfg: { min: "-5", max: "5", step: "1", points: ["-3", "2", "-1/2", "3 1/2"] } },
    { label: "Viertel", cfg: { min: "0", max: "1", step: "1/4", points: ["1/2", "3/4", "1/4"] } },
  ];

  // ---------- exact fractions {n, d}, d > 0 ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const R = (n, d) => { d = d || 1; if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  function parse(s) {
    let t = String(s).replace(/−/g, "-").trim(), sign = 1;
    if (t[0] === "-") { sign = -1; t = t.slice(1).trim(); }
    const m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (m) return R(sign * (Number(m[1]) * Number(m[3]) + Number(m[2])), Number(m[3]));
    const [n, d] = t.split("/");
    return R(sign * Number(n), d ? Number(d) : 1);
  }
  const sub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
  const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
  const mulI = (a, k) => R(a.n * k, a.d);
  const eq = (a, b) => a.n === b.n && a.d === b.d;
  const num = a => a.n / a.d;
  const txt = a => (a.d === 1 ? String(a.n) : a.n + "/" + a.d).replace("-", MINUS);
  const show = s => String(s).replace(/-/g, MINUS);
  // gcd of a list of fractions
  function fgcd(list) {
    const D = list.reduce((acc, f) => acc / gcd(acc, f.d) * f.d, 1);
    const g = list.reduce((acc, f) => gcd(acc, f.n * (D / f.d)), 0);
    return R(g, D);
  }
  // HTML for a value, fractions stacked
  const fracH = (n, d) => `<span class="frac"><span class="num">${n}</span><span class="den">${d}</span></span>`;
  const fracs = s => String(s).replace(/(\d+)\/(\d+)/g, (x, n, d) => fracH(n, d));
  const valH = s => show(s).replace(/^(−?)(?:(\d+) )?(\d+)\/(\d+)$/, (m, sg, w, n, d) => `${sg}${w ? w + " " : ""}${fracH(n, d)}`);

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  // stacked fraction (or plain number) as SVG text centred at x; y = baseline of a plain number
  function svgVal(g, x, y, value, cls) {
    const m = show(value).match(/^(−?)(?:(\d+) )?(\d+)\/(\d+)$/);
    if (!m) { el("text", { x, y, class: cls }, g).textContent = show(value); return; }
    const pre = m[1] + (m[2] ? m[2] : "");
    const off = pre ? pre.length * 4 : 0;
    if (pre) el("text", { x: x + off - 10, y, class: cls, "text-anchor": "end" }, g).textContent = pre;
    el("text", { x: x + off, y: y - 8, class: cls }, g).textContent = m[3];
    el("line", { x1: x + off - 8, x2: x + off + 8, y1: y - 4.5, y2: y - 4.5, class: "zs-fl" }, g);
    el("text", { x: x + off, y: y + 8, class: cls }, g).textContent = m[4];
  }

  window.Visuals.zahlenstrahl = function (container, config) {
    config = config || {};
    const free = !config.points || !config.points.length;
    let cfg = free ? PRESETS[0].cfg : config;
    let min, max, step, snap, pts, sel, wrong, msg, dragging;
    const W = 340, X0 = 22, LEN = 296, LINE_Y = 78, H = 122;

    container.innerHTML = `<div class="zs">
      ${free ? `<p class="wg-lab">Wähle einen Zahlenstrahl:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${i}" aria-pressed="${i === 0}">${p.label}</button>`).join("")}</div>` : ""}
      <p class="zs-cap"></p>
      <div class="zs-pic"></div>
      <p class="wg-say zs-say" role="status" aria-live="polite"></p>
      <div class="zs-cards"></div>
      <div class="wg-win zs-win" hidden><b>Alles richtig!</b><p>Jede Zahl steht an ihrem Platz.</p></div>
      <div class="row"><button class="btn zs-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const pic = $(".zs-pic"), say = $(".zs-say"), cards = $(".zs-cards"), cap = $(".zs-cap"), win = $(".zs-win");

    const xOf = v => X0 + (num(v) - num(min)) / (num(max) - num(min)) * LEN;
    function valueAt(clientX) {
      const svg = pic.querySelector("svg"), r = svg.getBoundingClientRect();
      const x = (clientX - r.left) / r.width * W;
      const k = Math.round((x - X0) / LEN * (num(max) - num(min)) / num(snap));
      const kMax = Math.round((num(max) - num(min)) / num(snap));
      return add(min, mulI(snap, Math.max(0, Math.min(kMax, k))));
    }

    function reset() {
      min = parse(cfg.min); max = parse(cfg.max); step = parse(cfg.step || "1");
      pts = cfg.points.map((p, i) => ({ raw: p, v: parse(p), label: cfg.labels && cfg.labels[i], done: false }));
      snap = fgcd([step].concat(pts.map(p => sub(p.v, min))).filter(f => f.n !== 0));
      sel = null; wrong = null; msg = "";
      cap.textContent = cfg.caption || "";
      cap.hidden = !cfg.caption;
      render();
    }

    function place(i, v) {
      const p = pts[i];
      if (!p || p.done) return;
      if (eq(v, p.v)) {
        p.done = true; wrong = null; sel = null;
        msg = `Richtig! ${show(p.raw)}${txt(p.v) !== show(p.raw) ? " = " + txt(p.v) : ""} liegt hier.`;
      } else {
        wrong = { v, i };
        msg = `Nicht ganz. ${txt(v)} ist hier. ${show(p.raw)} liegt weiter ${num(p.v) < num(v) ? "links" : "rechts"}.`;
      }
      render();
    }

    function render() {
      drawLine();
      cards.innerHTML = pts.map((p, i) => `<button class="zs-chip${p.done ? " done" : ""}${sel === i ? " sel" : ""}" data-i="${i}"
        ${p.done ? 'aria-disabled="true"' : ""} aria-pressed="${sel === i}" aria-label="${show(p.raw)}${p.label ? ", " + p.label : ""}">
        <span class="zs-v">${p.done ? "✓ " : ""}${valH(p.raw)}</span>${p.label ? `<small>${fracs(p.label)}</small>` : ""}</button>`).join("");
      const left = pts.filter(p => !p.done).length;
      win.hidden = left > 0;
      let m = msg;
      if (!m) m = sel !== null ? `Wo liegt ${show(pts[sel].raw)}? Tippe jetzt auf den Strahl.` : "Ziehe eine Zahl auf den Strahl. Oder tippe die Zahl an, dann den Strahl.";
      else if (sel !== null && wrong) m += " Tippe noch mal.";
      say.innerHTML = fracs(m);
      say.hidden = !left && !wrong;
      msg = "";
    }

    function drawLine() {
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "zs-svg", role: "img",
        "aria-label": `Zahlenstrahl von ${txt(min)} bis ${txt(max)}.` });
      // drop zones: one per snap place (invisible), used for tap and drag targets
      const nSnap = Math.round((num(max) - num(min)) / num(snap));
      const zw = LEN / nSnap;
      for (let k = 0; k <= nSnap; k++) {
        const v = add(min, mulI(snap, k));
        el("rect", { x: xOf(v) - zw / 2, y: 0, width: zw, height: H, class: "zs-zone", "data-v": txt(v).replace(MINUS, "-") }, svg);
      }
      el("line", { x1: X0 - 12, x2: X0 + LEN + 12, y1: LINE_Y, y2: LINE_Y, class: "zs-axis" }, svg);
      el("path", { d: `M${X0 + LEN + 16} ${LINE_Y} l-9 -5 v10 z`, class: "zs-arrow" }, svg);
      // ticks + labels
      const nTick = Math.round((num(max) - num(min)) / num(step)), px = LEN / nTick;
      const intStep = step.d === 1;
      const every = intStep ? Math.max(1, Math.ceil(34 / px)) : 1;
      for (let k = 0; k <= nTick; k++) {
        const v = add(min, mulI(step, k)), x = xOf(v), isInt = v.d === 1;
        el("line", { x1: x, x2: x, y1: LINE_Y - (isInt ? 10 : 6), y2: LINE_Y + (isInt ? 10 : 6), class: isInt ? "zs-tick big" : "zs-tick" }, svg);
        let lab = false;
        if (intStep) lab = (v.n / step.n) % every === 0;
        else lab = px >= 30 || (isInt && px * (1 / num(step)) >= 24);
        if (lab) svgVal(svg, x, LINE_Y + 30, txt(v), "zs-lab");
      }
      // placed points (staggered so labels don't collide)
      const done = pts.filter(p => p.done).sort((a, b) => num(a.v) - num(b.v));
      let lastX = -99, lvl = 0;
      for (const p of done) {
        const x = xOf(p.v);
        lvl = x - lastX < 34 ? (lvl + 1) % 2 : 0;
        lastX = x;
        const y = LINE_Y - 22 - lvl * 26;
        el("line", { x1: x, x2: x, y1: y + 6, y2: LINE_Y, class: "zs-stem" }, svg);
        el("circle", { cx: x, cy: LINE_Y, r: 6, class: "zs-dot" }, svg);
        svgVal(svg, x, y, show(p.raw), "zs-pv");
      }
      if (wrong) {
        const x = xOf(wrong.v);
        el("circle", { cx: x, cy: LINE_Y, r: 7, class: "zs-bad" }, svg);
        el("text", { x, y: LINE_Y - 14, class: "zs-badx" }, svg).textContent = "✕";
      }
      pic.replaceChildren(svg);
    }

    // ---------- events: tap a card, then the line; or drag a card onto the line ----------
    function onCardDown(e) {
      const c = e.target.closest(".zs-chip");
      if (!c || pts[c.dataset.i].done) return;
      dragging = { i: Number(c.dataset.i), c, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    }
    function onMove(e) {
      if (!dragging || e.pointerId !== dragging.id) return;
      const dx = e.clientX - dragging.x0, dy = e.clientY - dragging.y0;
      if (!dragging.moved && Math.hypot(dx, dy) < 8) return;
      dragging.moved = true;
      dragging.c.classList.add("drag");
      dragging.c.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    function onUp(e) {
      if (!dragging || e.pointerId !== dragging.id) return;
      const d = dragging;
      dragging = null;
      d.c.classList.remove("drag");
      d.c.style.transform = "";
      if (!d.moved) return; // a plain tap: handled by click
      d.c.dataset.dragged = "1";
      const r = pic.getBoundingClientRect();
      if (e.clientY < r.top - 30 || e.clientY > r.bottom + 30) { msg = "Lass die Zahl auf dem Strahl los."; return render(); }
      sel = d.i;
      place(d.i, valueAt(e.clientX));
    }
    function onCardClick(e) {
      const c = e.target.closest(".zs-chip");
      if (!c || c.dataset.dragged) return;
      const i = Number(c.dataset.i);
      if (pts[i].done) return;
      sel = sel === i ? null : i;
      wrong = null;
      render();
    }
    function onLineClick(e) {
      if (sel === null) { msg = "Tippe zuerst eine Zahl unten an."; return render(); }
      place(sel, valueAt(e.clientX));
    }
    function onPreset(e) {
      const b = e.target.closest("[data-preset]");
      if (!b) return;
      cfg = PRESETS[Number(b.dataset.preset)].cfg;
      container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      reset();
    }
    cards.addEventListener("pointerdown", onCardDown);
    cards.addEventListener("pointermove", onMove);
    cards.addEventListener("pointerup", onUp);
    cards.addEventListener("pointercancel", onUp);
    cards.addEventListener("click", onCardClick);
    pic.addEventListener("click", onLineClick);
    $(".zs-reset").addEventListener("click", reset);
    const presets = $(".wg-presets");
    if (presets) presets.addEventListener("click", onPreset);

    reset();
    return { destroy() { container.innerHTML = ""; } };
  };
})();
