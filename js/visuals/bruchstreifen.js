// bruchstreifen.js: fraction bars.
// Modes (config.mode):
//   "zeigen"      {fraction}         one bar; Zähler and Nenner buttons change it live
//   "von"         {fraction, total, unit}   3/8 von 64 €: whole -> 8 parts -> take 3
//   "hauptnenner" {a, b}             two bars -> split further to the Hauptnenner -> add them
//   "vergleichen" {a, b}             two bars -> tap the bigger one -> split further to check
// Empty config = free play with one example per mode.
// Bars are HTML (flex parts), not SVG: crisp text and real buttons at any width.
// Visuals.bruchstreifen.lines(config) returns the math lines it shows (tools/test_visuals.mjs checks them).
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const MINUS = "−";
  const PRESETS = [
    { label: "Bruch zeigen", cfg: { mode: "zeigen", fraction: "3/4" } },
    { label: "„von“", cfg: { mode: "von", fraction: "3/8", total: "64", unit: "€" } },
    { label: "Hauptnenner", cfg: { mode: "hauptnenner", a: "3/4", b: "5/6" } },
    { label: "Vergleichen", cfg: { mode: "vergleichen", a: "4/5", b: "7/9" } },
  ];

  // ---------- small exact fraction helpers ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const lcm = (a, b) => a / gcd(a, b) * b;
  function fr(s) {
    const t = String(s).replace(/−/g, "-").trim().split("/");
    return { n: parseInt(t[0], 10), d: t[1] ? parseInt(t[1], 10) : 1 };
  }
  const red = f => { const g = gcd(f.n, f.d); return { n: f.n / g, d: f.d / g }; };
  const ftxt = f => (f.d === 1 ? String(f.n) : f.n + "/" + f.d).replace("-", MINUS);
  // 19/12 -> "1 7/12"; 3/4 -> "3/4"; 12/12 -> "1"
  function mixed(f) {
    f = red(f);
    if (f.d === 1 || f.n < f.d) return ftxt(f);
    const w = Math.floor(f.n / f.d), r = f.n % f.d;
    return r ? w + " " + r + "/" + f.d : String(w);
  }
  // display text -> HTML with stacked fractions (same look as app.js)
  const fracH = (n, d) => `<span class="frac" aria-label="${n} durch ${d}"><span class="num">${n}</span><span class="den">${d}</span></span>`;
  function mathH(text) {
    return String(text)
      .replace(/(\S) ([−+=·:<>]) (?=\S)/g, "$1 $2 ")
      .replace(/(^|[^\d\/])(\d+) (\d+)\/(\d+)(?![\d\/])/g, (m, p, w, n, d) => `${p}<span class="mixed">${w}${fracH(n, d)}</span>`)
      .replace(/(^|[^\d\/])(\d+)\/(\d+)(?![\d\/])/g, (m, p, n, d) => p + fracH(n, d));
  }

  // ---------- the math each mode shows (pure, testable) ----------
  function lines(cfg) {
    const mode = cfg.mode || "zeigen";
    if (mode === "von") {
      const f = fr(cfg.fraction), tot = fr(cfg.total), u = cfg.unit ? " " + cfg.unit : "";
      const part = red({ n: tot.n, d: tot.d * f.d }), res = red({ n: part.n * f.n, d: part.d });
      return [
        `${ftxt(tot)}${u} : ${f.d} = ${ftxt(part)}${u}`,
        `${f.n} · ${ftxt(part)}${u} = ${ftxt(res)}${u}`,
        `${ftxt(f)} von ${ftxt(tot)}${u} = ${ftxt(res)}${u}`,
      ];
    }
    if (mode === "hauptnenner" || mode === "vergleichen") {
      const a = fr(cfg.a), b = fr(cfg.b), L = lcm(a.d, b.d);
      const A = a.n * L / a.d, B = b.n * L / b.d;
      // "3/4 = 9/12" only when the bar really changes
      const expand = [[a, A], [b, B]].filter(([f]) => f.d !== L).map(([f, X]) => `${ftxt(f)} = ${X}/${L}`);
      if (mode === "hauptnenner") {
        const sum = { n: A + B, d: L };
        const chain = expand.length ? [`${ftxt(a)} + ${ftxt(b)} = ${A}/${L} + ${B}/${L}`, `= ${A + B}/${L}`] : [`${ftxt(a)} + ${ftxt(b)} = ${A + B}/${L}`];
        const r = red(sum);
        if (r.d !== L) chain.push("= " + ftxt(r));
        if (mixed(r) !== ftxt(r)) chain.push("= " + mixed(r));
        return { expand, sum: chain, L, A, B };
      }
      const s = A > B ? ">" : A < B ? "<" : "=";
      const fin = `${ftxt(a)} ${s} ${ftxt(b)}`;
      return { expand: expand.concat(a.d === b.d ? [] : [`${A}/${L} ${s} ${B}/${L}`], [fin]), fin, L, A, B, sign: s };
    }
    const f = fr(cfg.fraction || "3/4");
    return [ftxt(f)];
  }

  // one bar: d parts, the first `on` filled; `group` = old part size (thick edges), `labels` per part
  function barHTML(d, on, opt) {
    opt = opt || {};
    let h = "";
    for (let i = 0; i < d; i++) {
      const edge = i > 0 && opt.group && i % opt.group === 0 ? " edge" : "";
      h += `<span class="bs-p${i < on ? " on" : ""}${edge}" data-i="${i}">${opt.label && (i < (opt.labelAll ? d : on)) ? opt.label : ""}</span>`;
    }
    return `<div class="bs-bar ${opt.color || "a"}${opt.thin ? " thin" : ""}" aria-hidden="true">${h}</div>`;
  }

  window.Visuals.bruchstreifen = function (container, config) {
    config = config || {};
    const free = !config.mode;
    let cfg = free ? PRESETS[0].cfg : config;
    let stage = 0, st = {};

    container.innerHTML = `<div class="bs">
      ${free ? `<p class="wg-lab">Wähle ein Bild:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${i}" aria-pressed="${i === 0}">${p.label}</button>`).join("")}</div>` : ""}
      <div class="bs-pic"></div>
      <p class="wg-say bs-say" role="status" aria-live="polite"></p>
      <div class="lines bs-lines"></div>
      <div class="row bs-btns"><button class="btn primary bs-next" hidden></button><button class="btn bs-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const pic = $(".bs-pic"), say = $(".bs-say"), linesBox = $(".bs-lines"), nextBtn = $(".bs-next"), resetBtn = $(".bs-reset");

    function reset() {
      stage = 0;
      const f = fr(cfg.fraction || "3/4");
      st = { n: f.n, d: f.d, pick: null };
      render();
    }
    const showLines = arr => { linesBox.innerHTML = arr.map(l => `<div class="line">${mathH(l)}</div>`).join(""); };
    const row = (lab, bar, attrs, cls) => `<div class="bs-row${cls || ""}"${attrs || ""}><div class="bs-lab">${mathH(lab)}</div>${bar}</div>`;

    function render() {
      const mode = cfg.mode || "zeigen";
      nextBtn.hidden = true;
      resetBtn.hidden = false;
      linesBox.innerHTML = "";
      let msg = "";
      if (mode === "zeigen") {
        resetBtn.hidden = true;
        pic.innerHTML = row(st.n + "/" + st.d, barHTML(st.d, st.n)) +
          `<div class="bs-ctl">
            <div class="bs-step"><span>Zähler</span><button class="btn bs-b" data-act="n-" aria-label="Zähler kleiner">${MINUS}</button><b>${st.n}</b><button class="btn bs-b" data-act="n+" aria-label="Zähler größer">+</button></div>
            <div class="bs-step"><span>Nenner</span><button class="btn bs-b" data-act="d-" aria-label="Nenner kleiner">${MINUS}</button><b>${st.d}</b><button class="btn bs-b" data-act="d+" aria-label="Nenner größer">+</button></div>
          </div>`;
        msg = `Nenner ${st.d}: ${st.d} gleiche Teile. Zähler ${st.n}: ${st.n} Teile sind farbig.`;
        if (st.n === st.d) msg += ` ${st.n}/${st.d} = 1 Ganzes.`;
        else if (st.n === 0) msg += " Das ist 0.";
      } else if (mode === "von") {
        const f = fr(cfg.fraction), tot = fr(cfg.total), u = cfg.unit ? " " + cfg.unit : "";
        const L = lines(cfg), part = red({ n: tot.n, d: tot.d * f.d });
        const whole = `<div class="bs-bar a" aria-hidden="true"><span class="bs-p whole">${ftxt(tot)}${u}</span></div>`;
        const lab = stage === 0 ? "1" : stage === 1 ? `1/${f.d}` : ftxt(f);
        pic.innerHTML = row(lab, stage === 0 ? whole : barHTML(f.d, stage === 2 ? f.n : 0, { label: ftxt(part) + (f.d <= 8 ? u : ""), labelAll: true }));
        if (stage === 0) msg = `Das ist das Ganze: ${ftxt(tot)}${u}.`;
        if (stage === 1) { msg = `Teile in ${f.d} gleiche Teile. Der Nenner ist ${f.d}.`; showLines(L.slice(0, 1)); }
        if (stage === 2) { msg = `Nimm ${f.n} Teile. Der Zähler ist ${f.n}.`; showLines(L); }
        if (stage < 2) { nextBtn.hidden = false; nextBtn.textContent = stage === 0 ? `In ${f.d} Teile teilen` : `${f.n} Teile nehmen`; }
      } else {
        const a = fr(cfg.a), b = fr(cfg.b), info = lines(cfg), L = info.L;
        const split = stage >= 1;
        const da = split ? L : a.d, db = split ? L : b.d, na = split ? info.A : a.n, nb = split ? info.B : b.n;
        const tapAttr = k => mode === "vergleichen" && stage === 0 && st.pick === null
          ? ` role="button" tabindex="0" data-pick="${k}" aria-label="${k === "a" ? ftxt(a) : ftxt(b)} ist größer"` : "";
        const mark = k => (st.pick === k ? (st.pickRight ? " picked-right" : " picked-wrong") : "");
        pic.innerHTML =
          row(split ? `${na}/${da}` : ftxt(a), barHTML(da, na, { group: split ? L / a.d : 0, color: "a", thin: da > 24 }), tapAttr("a") + ` data-row="a"`, mark("a")) +
          row(split ? `${nb}/${db}` : ftxt(b), barHTML(db, nb, { group: split ? L / b.d : 0, color: "b", thin: db > 24 }), tapAttr("b") + ` data-row="b"`, mark("b"));
        if (mode === "hauptnenner") {
          if (stage === 0) msg = `Die Teile sind verschieden groß. So kannst du nicht plus rechnen.`;
          if (stage >= 1) { msg = `Jetzt haben beide ${L} gleiche Teile. ${L} ist der Hauptnenner.`; showLines(info.expand); }
          if (stage === 2) {
            const tot = info.A + info.B, full = Math.floor(tot / L), rest = tot % L;
            let bars = "";
            for (let i = 0; i < full; i++) bars += row(i === 0 ? "1" : "", barHTML(L, L, { color: "s", thin: L > 24 }));
            if (rest) bars += row(`${rest}/${L}`, barHTML(L, rest, { color: "s", thin: L > 24 }));
            pic.innerHTML += `<p class="wg-lab">Zusammen:</p>` + bars;
            msg = `Zusammen sind es ${tot} Teile. Ein Ganzes hat ${L} Teile.`;
            showLines(info.expand.concat(info.sum));
          }
          if (stage < 2) { nextBtn.hidden = false; nextBtn.textContent = stage === 0 ? `In ${L} Teile teilen` : "Zusammenzählen"; }
        } else {
          const bigger = info.sign === ">" ? "a" : info.sign === "<" ? "b" : null;
          if (stage === 0 && st.pick === null) msg = "Welcher Bruch ist größer? Tippe auf seinen Streifen.";
          else if (stage === 0) msg = st.pickRight ? "Gut geschätzt! Prüfe es jetzt mit dem Hauptnenner."
            : "Schau noch mal. Die Teile sind verschieden groß. Teile weiter.";
          if (stage === 0 && !bigger) msg = "Sind beide gleich groß? Teile weiter und prüfe.";
          if (stage >= 1) {
            msg = info.sign === "=" ? `Beide haben ${info.A} von ${L} Teilen. Sie sind gleich groß.`
              : `${Math.max(info.A, info.B)} Teile sind mehr als ${Math.min(info.A, info.B)} Teile. Also ist ${info.sign === ">" ? ftxt(a) : ftxt(b)} größer.`;
            showLines(info.expand);
          }
          if (stage === 0) { nextBtn.hidden = false; nextBtn.textContent = `In ${L} Teile teilen`; }
        }
      }
      say.innerHTML = mathH(msg);
    }

    function onClick(e) {
      const pre = e.target.closest("[data-preset]");
      if (pre) {
        cfg = PRESETS[Number(pre.dataset.preset)].cfg;
        container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === pre)));
        return reset();
      }
      const act = e.target.closest("[data-act]");
      if (act) {
        const a = act.dataset.act;
        if (a === "n+" && st.n < st.d) st.n++;
        if (a === "n-" && st.n > 0) st.n--;
        if (a === "d+" && st.d < 12) st.d++;
        if (a === "d-" && st.d > 1) { st.d--; st.n = Math.min(st.n, st.d); }
        return render();
      }
      const part = e.target.closest(".bs-p[data-i]");
      if (part && (cfg.mode || "zeigen") === "zeigen") { st.n = Number(part.dataset.i) + 1 === st.n ? st.n - 1 : Number(part.dataset.i) + 1; return render(); }
      const pick = e.target.closest("[data-pick]");
      if (pick) {
        const info = lines(cfg);
        st.pick = pick.dataset.pick;
        st.pickRight = (info.sign === ">" && st.pick === "a") || (info.sign === "<" && st.pick === "b");
        return render();
      }
    }
    function onKey(e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-pick]")) { e.preventDefault(); onClick(e); }
    }
    container.addEventListener("click", onClick);
    container.addEventListener("keydown", onKey);
    nextBtn.addEventListener("click", () => { stage++; render(); });
    resetBtn.addEventListener("click", reset);
    reset();
    return { destroy() { container.removeEventListener("click", onClick); container.removeEventListener("keydown", onKey); container.innerHTML = ""; } };
  };
  window.Visuals.bruchstreifen.lines = lines;
  window.Visuals.bruchstreifen.mixed = mixed;
})();
