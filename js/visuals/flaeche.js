// flaeche.js: area model for ausmultiplizieren and the binomische Formeln.
// Modes (config.mode), sides are "3", "x", "2x", "a" …:
//   "a(b+c)"      {a, b, c}   rectangle a × (b + c) -> two pieces a·b, a·c
//   "(a+b)²"      {a, b}      square a + b -> pieces a², ab, ab, b² -> add the two ab
//   "(a−b)²"      {a, b}      square a -> cut a strip right, a strip below, give the corner back
//   "(a+b)(a−b)"  {a, b}      square a -> take the corner b² away -> move the strip -> rectangle
// Empty config = free play with one example per mode.
// Visuals.flaeche.lines(config) returns the math lines it shows (tools/test_visuals.mjs checks them).
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const MINUS = "−";
  const PRESETS = [
    { label: "a(b + c)", cfg: { mode: "a(b+c)", a: "3", b: "x", c: "4" } },
    { label: "(a + b)²", cfg: { mode: "(a+b)²", a: "x", b: "3" } },
    { label: "(a − b)²", cfg: { mode: "(a−b)²", a: "x", b: "3" } },
    { label: "(a + b)(a − b)", cfg: { mode: "(a+b)(a−b)", a: "x", b: "3" } },
  ];
  const RULES = {
    "(a+b)²": "1. binomische Formel: (a + b)² = a² + 2ab + b²",
    "(a−b)²": "2. binomische Formel: (a − b)² = a² − 2ab + b²",
    "(a+b)(a−b)": "3. binomische Formel: (a + b)(a − b) = a² − b²",
  };
  const normMode = m => String(m || "").replace(/-/g, MINUS).replace(/\^2/g, "²").replace(/\s/g, "");

  // ---------- tiny monomial algebra: {c: number, v: "x" | "xx" | "ab" | ""} ----------
  function mono(s) {
    const m = String(s).replace(/−/g, "-").replace(/\s/g, "").match(/^(-?\d*)([a-z]?)$/);
    if (!m) throw new Error("side " + s);
    const c = m[1] === "" ? 1 : m[1] === "-" ? -1 : parseInt(m[1], 10);
    return { c, v: m[2] };
  }
  const mul = (p, q) => ({ c: p.c * q.c, v: (p.v + q.v).split("").sort().join("") });
  const neg = p => ({ c: -p.c, v: p.v });
  function vtxt(v) {
    let out = "";
    for (const ch of [...new Set(v.split(""))]) { const k = v.split(ch).length - 1; out += ch + (k === 2 ? "²" : k === 3 ? "³" : ""); }
    return out;
  }
  // |term| as text: 3x, x², 9, ab
  const absTxt = p => (p.v ? (Math.abs(p.c) === 1 ? "" : Math.abs(p.c)) + vtxt(p.v) : String(Math.abs(p.c)));
  const mtxt = p => (p.c < 0 ? MINUS : "") + absTxt(p);
  const factor = p => (p.c < 0 ? `(${mtxt(p)})` : mtxt(p));
  function poly(terms) {
    return terms.map((t, i) => (i === 0 ? (t.c < 0 ? MINUS : "") : t.c < 0 ? ` ${MINUS} ` : " + ") + absTxt(t)).join("") || "0";
  }
  function combine(terms) {
    const out = [];
    for (const t of terms) { const o = out.find(u => u.v === t.v); if (o) o.c += t.c; else out.push({ ...t }); }
    return out.filter(t => t.c !== 0);
  }

  // ---------- the math each mode shows (pure, testable) ----------
  function parts(cfg) {
    const mode = normMode(cfg.mode);
    const a = mono(cfg.a), b = mono(cfg.b), A = mtxt(a), B = mtxt(b);
    if (mode === "a(b+c)") {
      const c = mono(cfg.c), C = mtxt(c), ab = mul(a, b), ac = mul(a, c);
      const head = (a.c === 1 && !a.v ? "" : a.c === -1 && !a.v ? MINUS : A) + `(${B} + ${C})`;
      return { mode, a, b, c, A, B, C, head, terms: [ab, ac],
        expand: `${factor(a)} · ${factor(b)} + ${factor(a)} · ${factor(c)}` };
    }
    const aa = mul(a, a), abm = mul(a, b), bb = mul(b, b);
    if (mode === "(a+b)²") return { mode, a, b, A, B, head: `(${A} + ${B})²`, terms: [aa, abm, abm, bb] };
    if (mode === "(a−b)²") return { mode, a, b, A, B, head: `(${A} ${MINUS} ${B})²`, terms: [aa, neg(abm), neg(abm), bb] };
    if (mode === "(a+b)(a−b)") return { mode, a, b, A, B, head: `(${A} + ${B})(${A} ${MINUS} ${B})`, terms: [aa, neg(abm), abm, neg(bb)] };
    throw new Error("mode " + cfg.mode);
  }
  function lines(cfg) {
    const P = parts(cfg), sum = poly(combine(P.terms));
    if (P.mode === "a(b+c)") return [`${P.head} = ${P.expand}`, `= ${sum}`];
    return [`${P.head} = ${poly(P.terms)}`, `= ${sum}`];
  }

  // ---------- geometry: a length (in units) for every side ----------
  function lengths(P) {
    const nums = [P.a, P.b, P.c].filter(m => m && !m.v).map(m => Math.abs(m.c));
    const maxN = Math.max(1, ...nums);
    const minus = P.mode !== "a(b+c)" && P.mode !== "(a+b)²";
    const big = Math.max(5, (minus ? 2.2 : 1.4) * maxN);
    const letters = [];
    [P.a, P.b, P.c].forEach(m => { if (m && m.v && !letters.includes(m.v)) letters.push(m.v); });
    const L = {};
    letters.forEach((v, i) => { L[v] = big * [1, 0.45, 0.7][i]; });
    return m => Math.max(1.2, Math.abs(m.c) * (m.v ? L[m.v] : 1));
  }

  // shapes: {x, y, w, h, cls, label, hit, aria}; dims: {side, from, to, text}
  function scene(P, stage) {
    const len = lengths(P), S = [], D = [];
    if (P.mode === "a(b+c)") {
      const h = len(P.a), w1 = len(P.b), w2 = len(P.c);
      if (stage === 0) S.push({ x: 0, y: 0, w: w1 + w2, h, cls: "fl-aa", label: P.head });
      else {
        S.push({ x: 0, y: 0, w: w1, h, cls: "fl-ab", label: mtxt(P.terms[0]), hit: `${factor(P.a)} · ${factor(P.b)} = ${mtxt(P.terms[0])}` });
        S.push({ x: w1, y: 0, w: w2, h, cls: "fl-bb", label: mtxt(P.terms[1]), hit: `${factor(P.a)} · ${factor(P.c)} = ${mtxt(P.terms[1])}` });
      }
      D.push({ side: "top", from: 0, to: w1, text: P.B }, { side: "top", from: w1, to: w1 + w2, text: P.C }, { side: "left", from: 0, to: h, text: P.A });
      return { S, D, W: w1 + w2, H: h };
    }
    const A = len(P.a), B = len(P.b);
    if (P.mode === "(a+b)²") {
      const T = A + B;
      if (stage === 0) S.push({ x: 0, y: 0, w: T, h: T, cls: "fl-aa", label: P.head });
      else {
        const [aa, ab, , bb] = P.terms;
        S.push({ x: 0, y: 0, w: A, h: A, cls: "fl-aa", label: mtxt(aa), hit: `${P.A} · ${P.A} = ${mtxt(aa)}` });
        S.push({ x: A, y: 0, w: B, h: A, cls: "fl-ab", label: mtxt(ab), hit: `${P.A} · ${P.B} = ${mtxt(ab)}` });
        S.push({ x: 0, y: A, w: A, h: B, cls: "fl-ab", label: mtxt(ab), hit: `${P.B} · ${P.A} = ${mtxt(ab)}` });
        S.push({ x: A, y: A, w: B, h: B, cls: "fl-bb", label: mtxt(bb), hit: `${P.B} · ${P.B} = ${mtxt(bb)}` });
      }
      D.push({ side: "top", from: 0, to: A, text: P.A }, { side: "top", from: A, to: T, text: P.B },
        { side: "left", from: 0, to: A, text: P.A }, { side: "left", from: A, to: T, text: P.B });
      return { S, D, W: T, H: T };
    }
    const r = A - B, aa = mtxt(P.terms[0]), ab = absTxt(P.terms[1]), bb = absTxt(P.terms[3]);
    const rest = `${P.A} ${MINUS} ${P.B}`;
    if (P.mode === "(a−b)²") {
      S.push({ x: 0, y: 0, w: A, h: A, cls: "fl-aa", label: stage === 0 ? aa : "" });
      if (stage === 3) S.push({ x: 0, y: 0, w: r, h: r, cls: "fl-goal", label: P.head });
      else S.push({ x: 0, y: 0, w: r, h: r, cls: "fl-target", label: stage === 0 ? "" : P.head });
      if (stage >= 1) S.push({ x: r, y: 0, w: B, h: A, cls: "fl-gone", label: "" }, { x: r, y: 0, w: B, h: r, cls: "fl-none", label: MINUS + " " + ab });
      if (stage >= 2) S.push({ x: 0, y: r, w: A, h: B, cls: "fl-gone", label: "" }, { x: 0, y: r, w: r, h: B, cls: "fl-none", label: MINUS + " " + ab });
      if (stage === 2) S.push({ x: r, y: r, w: B, h: B, cls: "fl-none", label: "zweimal" });
      if (stage === 3) S.push({ x: r, y: r, w: B, h: B, cls: "fl-back", label: "+ " + bb });
      D.push({ side: "top", from: 0, to: r, text: rest }, { side: "top", from: r, to: A, text: P.B },
        { side: "left", from: 0, to: r, text: rest }, { side: "left", from: r, to: A, text: P.B },
        { side: "bottom", from: 0, to: A, text: P.A }, { side: "right", from: 0, to: A, text: P.A });
      return { S, D, W: A, H: A };
    }
    // (a+b)(a−b)
    if (stage === 0) {
      S.push({ x: 0, y: 0, w: A, h: A, cls: "fl-aa", label: "" }, { x: r, y: r, w: B, h: B, cls: "fl-mark", label: "" },
        { x: 0, y: 0, w: A, h: r, cls: "fl-label", label: aa });
    } else if (stage === 1) {
      S.push({ x: 0, y: 0, w: A, h: r, cls: "fl-aa", label: "" }, { x: 0, y: r, w: r, h: B, cls: "fl-ab", label: "" },
        { x: r, y: r, w: B, h: B, cls: "fl-hole", label: MINUS + " " + bb });
    }
    if (stage < 2) {
      D.push({ side: "top", from: 0, to: A, text: P.A }, { side: "left", from: 0, to: r, text: rest }, { side: "left", from: r, to: A, text: P.B });
    } else {
      S.push({ x: 0, y: 0, w: A, h: r, cls: "fl-aa", label: "" });
      S.push({ x: 0, y: r, w: r, h: B, cls: "fl-hole", label: "" });
      S.push({ x: A, y: 0, w: B, h: r, cls: "fl-ab", label: "" });
      S.push({ x: 0, y: 0, w: A + B, h: r, cls: "fl-label", label: `${poly([P.terms[0], P.terms[3]])}` });
      D.push({ side: "top", from: 0, to: A, text: P.A }, { side: "top", from: A, to: A + B, text: P.B }, { side: "left", from: 0, to: r, text: rest });
    }
    return { S, D, W: A + B, H: A };
  }

  const ML = 64, MT = 34, MR = 34, MB = 34, DW = 270, DH = 250;
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  function svg(sc) {
    const k = Math.min(DW / sc.W, DH / sc.H), W = sc.W * k, H = sc.H * k;
    const vw = ML + W + MR, vh = MT + H + MB;
    let out = `<svg class="fl-svg" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="Flächenbild">`;
    sc.S.forEach((s, i) => {
      const x = ML + s.x * k, y = MT + s.y * k, w = s.w * k, h = s.h * k;
      let f = Math.max(12, Math.min(24, Math.min(w, h) * 0.34));
      const tl = s.label.length;
      if (tl * f * 0.58 > w - 6) f = Math.max(11, (w - 6) / (tl * 0.58));
      const rect = s.cls.includes("fl-label") ? "" : `<rect class="fl-pc ${s.cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/>`;
      const text = s.label ? `<text class="fl-t" x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2).toFixed(1)}" font-size="${f.toFixed(1)}">${esc(s.label)}</text>` : "";
      out += s.hit
        ? `<g class="fl-hit" role="button" tabindex="0" data-pc="${i}" aria-label="${esc(s.hit)}">${rect}${text}</g>`
        : rect + text;
    });
    for (const d of sc.D) {
      const a = d.from * k, b = d.to * k, mid = (a + b) / 2;
      let l, t;
      if (d.side === "top") { l = [ML + a, MT - 10, ML + b, MT - 10]; t = [ML + mid, MT - 16, "middle"]; }
      if (d.side === "bottom") { l = [ML + a, MT + H + 10, ML + b, MT + H + 10]; t = [ML + mid, MT + H + 28, "middle"]; }
      if (d.side === "left") { l = [ML - 8, MT + a, ML - 8, MT + b]; t = [ML - 14, MT + mid + 5, "end"]; }
      if (d.side === "right") { l = [ML + W + 8, MT + a, ML + W + 8, MT + b]; t = [ML + W + 14, MT + mid + 5, "start"]; }
      const cap = d.side === "top" || d.side === "bottom"
        ? `M${l[0] + 1},${l[1] - 4}v8M${l[2] - 1},${l[3] - 4}v8` : `M${l[0] - 4},${l[1] + 1}h8M${l[2] - 4},${l[3] - 1}h8`;
      out += `<path class="fl-dim" d="M${l[0] + 1},${l[1]}L${l[2] - (l[0] === l[2] ? 0 : 1)},${l[3] - (l[0] === l[2] ? 1 : 0)}${cap}"/>`;
      out += `<text class="fl-dt" x="${t[0].toFixed(1)}" y="${t[1].toFixed(1)}" text-anchor="${t[2]}">${esc(d.text)}</text>`;
    }
    return out + "</svg>";
  }

  const nb = s => String(s).replace(/ ([−+=·]) /g, " $1 ");
  window.Visuals.flaeche = function (container, config) {
    config = config || {};
    const free = !config.mode;
    let cfg = free ? PRESETS[0].cfg : config;
    let stage = 0, last = "";
    container.innerHTML = `<div class="fl">
      ${free ? `<p class="wg-lab">Wähle ein Bild:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${i}" aria-pressed="${i === 0}">${p.label}</button>`).join("")}</div>` : ""}
      <div class="fl-pic"></div>
      <p class="wg-say fl-say" role="status" aria-live="polite"></p>
      <div class="lines fl-lines"></div>
      <p class="fl-rule" hidden></p>
      <div class="row fl-btns"><button class="btn primary fl-next" hidden></button><button class="btn fl-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const pic = $(".fl-pic"), say = $(".fl-say"), linesBox = $(".fl-lines"), rule = $(".fl-rule"), nextBtn = $(".fl-next");

    function render() {
      const P = parts(cfg), L = lines(cfg), mode = P.mode, ab = absTxt(P.terms[1]), bb = absTxt(P.terms[3] || P.terms[1]);
      const last3 = { "a(b+c)": 1, "(a+b)²": 2, "(a−b)²": 3, "(a+b)(a−b)": 2 }[mode];
      pic.innerHTML = svg(scene(P, stage));
      let msg = "", btn = "", show = [];
      if (mode === "a(b+c)") {
        if (stage === 0) { msg = `Ein Rechteck: ${P.A} breit, ${P.B} + ${P.C} lang. Fläche: ${P.head}.`; btn = "Rechteck teilen"; }
        else { msg = "Zwei Teile. Die Zahl vor der Klammer mal jedes Glied."; show = L; }
      } else if (mode === "(a+b)²") {
        if (stage === 0) { msg = `Ein Quadrat mit der Seite ${P.A} + ${P.B}. Fläche: ${P.head}.`; btn = "Quadrat teilen"; }
        if (stage === 1) { msg = "Vier Teile. Tippe auf ein Teil."; show = L.slice(0, 1); btn = "Zusammenfassen"; }
        if (stage === 2) { msg = `Zwei Teile sind gleich: ${ab} + ${ab} = ${mtxt(combine([P.terms[1], P.terms[2]])[0])}. Das ist das Mittelglied.`; show = L; }
      } else if (mode === "(a−b)²") {
        if (stage === 0) { msg = `Großes Quadrat: Seite ${P.A}, Fläche ${mtxt(P.terms[0])}. Gesucht ist ${P.head}.`; btn = `Rechts ${P.B} wegschneiden`; }
        if (stage === 1) { msg = `Der Streifen rechts ist weg: ${P.A} · ${P.B} = ${ab}.`; btn = `Unten ${P.B} wegschneiden`; }
        if (stage === 2) { msg = `Unten auch ${MINUS} ${ab}. Die Ecke ${P.B} · ${P.B} ist jetzt zweimal weg.`; btn = "Ecke zurückgeben"; }
        if (stage === 3) { msg = `Gib die Ecke einmal zurück: + ${bb}.`; show = L; }
      } else {
        if (stage === 0) { msg = `Ein Quadrat mit der Seite ${P.A}. Fläche: ${mtxt(P.terms[0])}.`; btn = `Ecke ${P.B} · ${P.B} wegnehmen`; }
        if (stage === 1) { msg = `Die Ecke ist weg. Es bleibt ${poly([P.terms[0], P.terms[3]])}.`; btn = "Streifen umlegen"; }
        if (stage === 2) { msg = `Jetzt ein Rechteck: ${P.A} + ${P.B} lang, ${P.A} ${MINUS} ${P.B} hoch. Die Fläche bleibt gleich.`; show = L; }
      }
      if (last && stage >= 1 && (mode === "a(b+c)" || mode === "(a+b)²")) msg = `Dieses Teil: ${last}.`;
      say.textContent = nb(msg);
      linesBox.innerHTML = show.map(l => `<div class="line">${esc(nb(l))}</div>`).join("");
      rule.hidden = !(stage === last3 && RULES[mode]);
      const [rn, rf] = (RULES[mode] || ": ").split(": ");
      rule.innerHTML = `${esc(rn)}:<span class="fl-formula">${esc(nb(rf))}</span>`;
      nextBtn.hidden = !btn;
      nextBtn.textContent = btn;
    }
    function reset() { stage = 0; last = ""; render(); }
    function onClick(e) {
      const pre = e.target.closest("[data-preset]");
      if (pre) {
        cfg = PRESETS[Number(pre.dataset.preset)].cfg;
        container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === pre)));
        return reset();
      }
      const pc = e.target.closest("[data-pc]");
      if (pc) {
        last = pc.getAttribute("aria-label");
        render();
        const again = container.querySelector(`[data-pc="${pc.dataset.pc}"] rect`);
        if (again) again.classList.add("fl-sel");
      }
    }
    function onKey(e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-pc]")) { e.preventDefault(); onClick(e); }
    }
    container.addEventListener("click", onClick);
    container.addEventListener("keydown", onKey);
    nextBtn.addEventListener("click", () => { stage++; last = ""; render(); });
    $(".fl-reset").addEventListener("click", reset);
    reset();
    return { destroy() { container.removeEventListener("click", onClick); container.removeEventListener("keydown", onKey); container.innerHTML = ""; } };
  };
  window.Visuals.flaeche.lines = lines;
})();
