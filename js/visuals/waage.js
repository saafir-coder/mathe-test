// waage.js: balance scale with packages (x) and balls (1).
// Tap a package or a ball: the same thing goes away on BOTH sides.
// Tap a Tüte (dashed bag = Klammer): all Tüten open (| T).
// When one side is only packages and the other only balls: "Teile durch n".
// The equation and the Kommandostrich lines update with every move.
// Config: { left: {x, ones, bags, bag: {x, ones}}, right: {…} }. Empty config = free play with examples.
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const NS = "http://www.w3.org/2000/svg";
  const MINUS = "−";
  const PRESETS = [
    { left: { x: 5, ones: 2 }, right: { x: 2, ones: 14 } },
    { left: { x: 4, ones: 1 }, right: { x: 1, ones: 7 } },
    { left: { x: 2, ones: 10 }, right: { x: 4, ones: 4 } },
    { left: { bags: 2, bag: { x: 2, ones: 1 }, ones: 0 }, right: { x: 1, ones: 14 } },
  ];

  const side = s => ({ x: (s && s.x) || 0, ones: (s && s.ones) || 0, bags: (s && s.bags) || 0,
    bag: { x: (s && s.bag && s.bag.x) || 0, ones: (s && s.bag && s.bag.ones) || 0 } });
  const xTerm = n => (n === 1 ? "x" : n + "x");
  function lin(x, ones) {
    const p = [];
    if (x) p.push(xTerm(x));
    if (ones) p.push(String(ones));
    return p.join(" + ") || "0";
  }
  function term(s) {
    const p = [];
    if (s.bags) p.push((s.bags === 1 ? "" : s.bags) + "(" + lin(s.bag.x, s.bag.ones) + ")");
    if (s.x) p.push(xTerm(s.x));
    if (s.ones) p.push(String(s.ones));
    return p.join(" + ") || "0";
  }
  const eqText = st => term(st.L) + " = " + term(st.R);
  const words = (n, one, many) => (n === 1 ? "1 " + one : n + " " + many);
  function describe(s) {
    const p = [];
    if (s.bags) p.push(words(s.bags, "Tüte", "Tüten"));
    if (s.x) p.push(words(s.x, "Paket", "Pakete"));
    if (s.ones) p.push(words(s.ones, "Kugel", "Kugeln"));
    if (!p.length) return "nichts";
    return p.length === 1 ? p[0] : p.slice(0, -1).join(", ") + " und " + p[p.length - 1];
  }
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  window.Visuals.waage = function (container, config) {
    config = config || {};
    const free = !config.left || !config.right;
    let start = free ? PRESETS[0] : config;
    let st, lines, won, pendingMsg;

    container.innerHTML = `<div class="wg">
      ${free ? `<p class="wg-lab">Wähle eine Waage:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${i}" aria-pressed="${i === 0}">${term(side(p.left))} = ${term(side(p.right))}</button>`).join("")}</div>` : ""}
      <div class="wg-pic"></div>
      <div class="wg-eq" aria-label="Gleichung"></div>
      <p class="wg-say" role="status" aria-live="polite"></p>
      <p class="wg-lab">So schreibst du es ins Heft:</p>
      <div class="lines wg-lines"></div>
      <div class="wg-win" hidden></div>
      <div class="row wg-btns"><button class="btn primary wg-div" hidden></button><button class="btn wg-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const pic = $(".wg-pic"), say = $(".wg-say"), eqBox = $(".wg-eq"), linesBox = $(".wg-lines"), winBox = $(".wg-win"), divBtn = $(".wg-div");

    function reset() {
      st = { L: side(start.left), R: side(start.right) };
      lines = [{ eq: eqText(st), op: null }];
      won = false;
      pendingMsg = "";
      render();
    }

    // one move: change the state, then add (or merge) the Kommandostrich line
    function move(kind, n, opText) {
      const last = lines[lines.length - 1];
      const prev = lines[lines.length - 2];
      if (prev && prev.op && prev.op.kind === kind && (kind === "x" || kind === "ones")) {
        prev.op.n += n;
        prev.op.text = kind === "x" ? MINUS + " " + xTerm(prev.op.n) : MINUS + " " + prev.op.n;
        last.eq = eqText(st);
      } else {
        last.op = { kind, n, text: opText };
        lines.push({ eq: eqText(st), op: null });
      }
    }

    function tapKind(sideKey, kind) {
      if (won) return;
      const me = st[sideKey], other = st[sideKey === "L" ? "R" : "L"];
      const otherName = sideKey === "L" ? "Rechts" : "Links";
      if (kind === "bag") {
        let opened = 0;
        for (const s of [st.L, st.R]) {
          if (!s.bags) continue;
          s.x += s.bags * s.bag.x; s.ones += s.bags * s.bag.ones; s.bags = 0; opened++;
        }
        if (opened) { move("T", 0, "T"); pendingMsg = "Die Tüten sind offen. Das heißt: Klammer auflösen. Schreib | T."; }
        return render();
      }
      if (kind === "inbag") { pendingMsg = "Das liegt in einer Tüte. Tippe zuerst auf die Tüte."; return render(); }
      const nameOne = kind === "x" ? "Paket" : "Kugel";
      if (!other[kind]) {
        const inBag = other.bags && other.bag[kind];
        pendingMsg = inBag ? `${otherName} liegt das ${nameOne} in einer Tüte. Öffne zuerst die Tüten.`
          : `${otherName} ist kein${kind === "x" ? "" : "e"} ${nameOne} mehr. Nimm etwas anderes weg.`;
        return render();
      }
      me[kind]--; other[kind]--;
      move(kind, 1, kind === "x" ? MINUS + " x" : MINUS + " 1");
      pendingMsg = `Links und rechts ${kind === "x" ? "ein Paket" : "eine Kugel"} weg. Die Waage bleibt gerade.`;
      render();
    }

    // x alone? -> {xSide, n, ones}
    function pure() {
      for (const [a, b] of [["L", "R"], ["R", "L"]]) {
        const A = st[a], B = st[b];
        if (A.x > 0 && !A.ones && !A.bags && !B.x && !B.bags) return { a, n: A.x, ones: B.ones };
      }
      return null;
    }

    function divide() {
      const p = pure();
      if (!p || p.n < 2 || p.ones % p.n) return;
      st[p.a].x = 1;
      st[p.a === "L" ? "R" : "L"].ones = p.ones / p.n;
      move("div", p.n, ": " + p.n);
      
      render();
    }

    function render() {
      const p = pure();
      if (p && p.n === 1 && !won) {
        won = true;
        lines.push({ eq: "L = {" + p.ones + "}", op: null, plain: true });
      }
      drawPicture();
      eqBox.textContent = eqText(st);
      linesBox.innerHTML = lines.map((l, i) => {
        const cur = i === lines.length - 1 && !won || (won && i === lines.length - 2) ? " cur" : "";
        return l.op ? `<div class="line kl${cur}"><span>${l.eq}</span><span class="kl-op">${l.op.text}</span></div>`
          : `<div class="line${cur}">${l.eq}</div>`;
      }).join("");
      // the sentence under the picture
      // (the picture's aria-label says what lies on each side; the sentence says what to do)
      const anyBag = st.L.bags || st.R.bags;
      let msg;
      if (won) msg = "";
      else if (p && p.n > 1) {
        const xs = p.a === "L" ? "links" : "rechts", os = p.a === "L" ? "rechts" : "links";
        msg = (pendingMsg ? pendingMsg + " " : "") + (p.ones % p.n ? "Das geht nicht glatt auf."
          : `Nur Pakete ${xs}, nur Kugeln ${os}. Teile beide Seiten durch ${p.n}.`);
      }
      else msg = pendingMsg || (anyBag ? "Tippe auf eine Tüte. Dann geht sie auf." : "Tippe auf ein Paket oder eine Kugel. Es geht auf beiden Seiten weg.");
      pendingMsg = "";
      say.textContent = msg;
      say.hidden = !msg;
      divBtn.hidden = !(p && p.n > 1 && !(p.ones % p.n) && !won);
      if (!divBtn.hidden) divBtn.textContent = `Teile durch ${p.n}`;
      winBox.hidden = !won;
      if (won) winBox.innerHTML = `<b>Geschafft! x steht allein.</b><p>x = ${p.ones}. L = {${p.ones}}.<br>Ein Paket wiegt ${p.ones} kg.</p>`;
      container.querySelector(".wg").classList.toggle("is-won", won);
    }

    // ---------- picture ----------
    const W = 340, PANW = 160, CELL = 40, PER = 4;
    const PAN = { L: 85, R: 255 };
    function sideRows(s) {
      // bottom-up list of rows; each row {kind, items:[...]} ; bags get their own row
      const rows = [];
      for (let i = 0; i < s.bags; i++) rows.push({ kind: "bag", n: 1 });
      if (s.x) rows.push({ kind: "x", n: s.x, h: Math.ceil(s.x / PER) * CELL });
      if (s.ones) rows.push({ kind: "ones", n: s.ones, h: Math.ceil(s.ones / PER) * CELL });
      rows.forEach(r => { if (r.kind === "bag") r.h = CELL + 4; });
      return rows;
    }
    const rowsH = rows => rows.reduce((a, r) => a + r.h + 8, 0);

    function pkg(g, cx, cy, size) {
      el("rect", { x: cx - size / 2, y: cy - size / 2, width: size, height: size, rx: 4, class: "wg-pkg" }, g);
      const t = el("text", { x: cx, y: cy + 1, class: "wg-t", "font-size": size * 0.55 }, g);
      t.textContent = "x";
    }
    function ball(g, cx, cy, r) {
      el("circle", { cx, cy, r, class: "wg-ball" }, g);
      const t = el("text", { x: cx, y: cy + 1, class: "wg-t", "font-size": r * 1.1 }, g);
      t.textContent = "1";
    }
    function hit(svg, sideKey, kind, x, y, w, h, label) {
      const g = el("g", { class: "wg-hit", "data-side": sideKey, "data-kind": kind, role: "button", tabindex: won ? "-1" : "0", "aria-label": label }, svg);
      el("rect", { x, y, width: w, height: h, fill: "transparent", class: "wg-hitbox" }, g);
      return g;
    }

    function drawPicture() {
      const rL = sideRows(st.L), rR = sideRows(st.R);
      const stack = Math.max(rowsH(rL), rowsH(rR), CELL + 8);
      const baseY = 10 + stack;
      const H = baseY + 58;
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "wg-svg", role: "img",
        "aria-label": `Waage im Gleichgewicht. Links ${describe(st.L)}, rechts ${describe(st.R)}.` });
      // stand: fulcrum, beam, plates
      el("path", { d: `M${W / 2} ${baseY + 10} L${W / 2 - 22} ${baseY + 46} L${W / 2 + 22} ${baseY + 46} Z`, class: "wg-stand" }, svg);
      el("rect", { x: W / 2 - 60, y: baseY + 46, width: 120, height: 6, rx: 3, class: "wg-stand" }, svg);
      el("rect", { x: 20, y: baseY + 6, width: W - 40, height: 6, rx: 3, class: "wg-beam" }, svg);
      for (const k of ["L", "R"]) {
        el("rect", { x: PAN[k] - 3, y: baseY + 2, width: 6, height: 6, class: "wg-beam" }, svg);
        el("rect", { x: PAN[k] - PANW / 2, y: baseY - 2, width: PANW, height: 6, rx: 3, class: "wg-plate" }, svg);
      }
      el("text", { x: W / 2, y: baseY + 35, class: "wg-eqsign" }, svg).textContent = "=";

      for (const [k, rows] of [["L", rL], ["R", rR]]) {
        const s = st[k];
        let y = baseY - 3; // bottom of the next row
        const left = PAN[k] - PANW / 2;
        for (const r of rows) {
          const top = y - r.h;
          if (r.kind === "bag") {
            const g = hit(svg, k, "bag", left, top - 4, PANW, r.h + 8, "Tüte öffnen");
            el("rect", { x: left + 2, y: top, width: PANW - 4, height: r.h, rx: 10, class: "wg-bag" }, g);
            const n = s.bag.x + s.bag.ones, cell = Math.min(30, (PANW - 16) / Math.max(n, 1));
            let cx = PAN[k] - (n * cell) / 2 + cell / 2;
            const cy = top + r.h / 2;
            for (let i = 0; i < s.bag.x; i++, cx += cell) pkg(g, cx, cy, cell - 6);
            for (let i = 0; i < s.bag.ones; i++, cx += cell) ball(g, cx, cy, (cell - 6) / 2);
          } else {
            const label = (r.kind === "x" ? "Paket" : "Kugel") + " wegnehmen";
            const g = hit(svg, k, r.kind, left, top - 4, PANW, r.h + 8, label);
            for (let i = 0; i < r.n; i++) {
              const row = Math.floor(i / PER), col = i % PER;
              const inRow = Math.min(PER, r.n - row * PER);
              const cx = PAN[k] - (inRow * CELL) / 2 + CELL / 2 + col * CELL;
              const cy = y - row * CELL - CELL / 2;
              if (r.kind === "x") pkg(g, cx, cy, CELL - 8); else ball(g, cx, cy, (CELL - 10) / 2);
            }
          }
          y = top - 8;
        }
      }
      pic.replaceChildren(svg);
    }

    // ---------- events ----------
    function onTap(e) {
      const g = e.target.closest && e.target.closest(".wg-hit");
      if (!g || !pic.contains(g)) return;
      tapKind(g.dataset.side, g.dataset.kind);
    }
    function onKey(e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      const g = e.target.closest && e.target.closest(".wg-hit");
      if (!g) return;
      e.preventDefault();
      tapKind(g.dataset.side, g.dataset.kind);
      const again = pic.querySelector(`.wg-hit[data-side="${g.dataset.side}"][data-kind="${g.dataset.kind}"]`);
      if (again) again.focus();
    }
    function onPreset(e) {
      const b = e.target.closest("[data-preset]");
      if (!b) return;
      start = PRESETS[Number(b.dataset.preset)];
      container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      reset();
    }
    pic.addEventListener("click", onTap);
    pic.addEventListener("keydown", onKey);
    divBtn.addEventListener("click", divide);
    $(".wg-reset").addEventListener("click", reset);
    const presets = $(".wg-presets");
    if (presets) presets.addEventListener("click", onPreset);

    reset();
    return {
      destroy() {
        pic.removeEventListener("click", onTap);
        pic.removeEventListener("keydown", onKey);
        container.innerHTML = "";
      },
    };
  };
})();
