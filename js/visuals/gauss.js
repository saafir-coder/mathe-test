// gauss.js: the kleine Gauß. 1 + 2 + … + n as pairs: the smallest with the biggest.
// Config {n}. Stage 0: all numbers. Stage 1: pair columns (small on top, big below), tap a
// column to make the pair, "Alle Paare" does the rest. Stage 2: count the pairs, multiply.
// Odd n: the middle number stays alone and is added at the end.
// n > 20: only the first and last 3 pairs are drawn, with "…" between.
// Empty config = free play (n = 10, 20, 100).
// Visuals.gauss.lines(config) returns the math lines it shows (tools/test_visuals.mjs checks them).
(function () {
  "use strict";
  window.Visuals = window.Visuals || {};
  const PRESETS = [10, 20, 100];

  function lines(cfg) {
    const n = Math.max(2, parseInt(cfg.n, 10) || 10), s = n + 1, k = Math.floor(n / 2);
    const total = n * (n + 1) / 2;
    if (n % 2 === 0) return { n, s, k, mid: 0, total, lines: [
      ["Paare:", `1 + ${n} = ${s}`], ["Anzahl Paare:", `${n} : 2 = ${k}`], ["Summe:", `${k} · ${s} = ${total}`]] };
    const mid = (n + 1) / 2;
    return { n, s, k, mid, total, lines: [
      ["Paare:", `1 + ${n} = ${s}`], ["Anzahl Paare:", `(${n} − 1) : 2 = ${k}`], ["Mitte:", `${mid}`],
      ["Summe:", `${k} · ${s} + ${mid} = ${total}`]] };
  }

  window.Visuals.gauss = function (container, config) {
    config = config || {};
    const free = !config.n;
    let n = free ? PRESETS[0] : parseInt(config.n, 10);
    let stage = 0, paired = new Set(), lastPair = 0;
    container.innerHTML = `<div class="gs">
      ${free ? `<p class="wg-lab">Wähle:</p><div class="words wg-presets">${PRESETS.map((p, i) =>
        `<button class="chip" data-preset="${p}" aria-pressed="${i === 0}">1 bis ${p}</button>`).join("")}</div>` : ""}
      <div class="gs-pic"></div>
      <p class="wg-say gs-say" role="status" aria-live="polite"></p>
      <div class="lines gs-lines"></div>
      <div class="gs-win" hidden></div>
      <div class="row gs-btns"><button class="btn primary gs-next" hidden></button><button class="btn gs-reset">Neu starten</button></div>
    </div>`;
    const $ = s => container.querySelector(s);
    const pic = $(".gs-pic"), say = $(".gs-say"), linesBox = $(".gs-lines"), win = $(".gs-win"), nextBtn = $(".gs-next");

    // which pair columns are drawn (1-based: pair i = i + (n + 1 − i))
    function shown(info) {
      const all = Array.from({ length: info.k }, (_, i) => i + 1);
      return info.k > 10 ? [1, 2, 3, 0, info.k - 2, info.k - 1, info.k] : all;
    }
    function render() {
      const info = lines({ n }), done = paired.size === info.k;
      if (stage === 1 && done) stage = 2;
      let msg = "", btn = "";
      if (stage === 0) {
        const nums = n <= 20 ? Array.from({ length: n }, (_, i) => i + 1) : [1, 2, 3, 4, 5, 0, n - 4, n - 3, n - 2, n - 1, n];
        pic.innerHTML = `<div class="gs-row">${nums.map(v => `<span class="gs-num">${v || "…"}</span>`).join("")}</div>`;
        msg = `Addiere alle Zahlen von 1 bis ${n}. Mit Paaren geht es schnell.`;
        btn = "Paare bilden";
      } else {
        const cols = shown(info).map(i => {
          if (!i) return `<div class="gs-col gs-dots" aria-hidden="true">…</div>`;
          const on = paired.has(i);
          return `<div class="gs-col${on ? " on" : ""}"${on ? "" : ` role="button" tabindex="0" aria-label="Paar ${i} und ${n + 1 - i}"`} data-pair="${i}">
            <span class="gs-a">${i}</span><span class="gs-plus">+</span><span class="gs-b">${n + 1 - i}</span><span class="gs-sum">${on ? "= " + info.s : ""}</span></div>`;
        }).join("");
        const mid = info.mid ? `<div class="gs-col gs-mid"><span class="gs-a">${info.mid}</span><span class="gs-plus"></span><span class="gs-b"></span><span class="gs-sum">Mitte</span></div>` : "";
        pic.innerHTML = `<div class="gs-pairs">${cols}${mid}</div>`;
        if (stage === 1) {
          msg = lastPair ? `${lastPair} + ${n + 1 - lastPair} = ${info.s}. Noch ${info.k - paired.size} Paare.`
            : "Oben die kleinen Zahlen, unten die großen. Tippe auf ein Paar.";
          btn = "Alle Paare";
        } else {
          msg = `Jedes Paar hat die Summe ${info.s}. Es sind ${info.k} Paare.` + (info.mid ? ` Die ${info.mid} bleibt allein.` : "");
        }
      }
      say.textContent = msg.replace(/ ([+=·]) /g, " $1 ");
      linesBox.innerHTML = stage === 2 ? info.lines.map(([lab, m]) => `<div class="line"><span class="gs-lab">${lab}</span> ${m.replace(/ ([−+=·:]) /g, " $1 ")}</div>`).join("") : "";
      win.hidden = stage !== 2;
      win.innerHTML = `<b>1 + 2 + … + ${n} = ${info.total}</b>`;
      nextBtn.hidden = !btn;
      nextBtn.textContent = btn;
    }
    function reset() { stage = 0; paired = new Set(); lastPair = 0; render(); }
    function onClick(e) {
      const pre = e.target.closest("[data-preset]");
      if (pre) {
        n = Number(pre.dataset.preset);
        container.querySelectorAll("[data-preset]").forEach(x => x.setAttribute("aria-pressed", String(x === pre)));
        return reset();
      }
      const col = e.target.closest("[data-pair][role=button]");
      if (col && stage === 1) { lastPair = Number(col.dataset.pair); paired.add(lastPair); render(); }
    }
    function onKey(e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-pair]")) { e.preventDefault(); onClick(e); }
    }
    container.addEventListener("click", onClick);
    container.addEventListener("keydown", onKey);
    nextBtn.addEventListener("click", () => {
      if (stage === 0) stage = 1;
      else { const k = lines({ n }).k; for (let i = 1; i <= k; i++) paired.add(i); }
      render();
    });
    $(".gs-reset").addEventListener("click", reset);
    reset();
    return { destroy() { container.removeEventListener("click", onClick); container.removeEventListener("keydown", onKey); container.innerHTML = ""; } };
  };
  window.Visuals.gauss.lines = lines;
})();
