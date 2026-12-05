// mocktest.js: Probetest mode (#/test, #/test/A) and the answer key of the Übungs-Klassenarbeit (#/loesungen).
// Flow: choose A or B (timer on/off) → work on paper → "Fertig – jetzt prüfen" → reveal each Rechenweg,
// give yourself points → total + Note from the Notenschlüssel. State stays in localStorage (no personal data).
// Uses window.UI (esc, math, lineHTML, mountVisual) from app.js; app.js loads after this file.
(function () {
  "use strict";
  window.Pages = window.Pages || {};
  const KEY = "mathe-test-v1-probe";
  let ST;
  try { ST = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { ST = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* private mode */ } };
  const NAMES = { 1: "sehr gut", 2: "gut", 3: "befriedigend", 4: "ausreichend", 5: "mangelhaft", 6: "ungenügend" };
  const data = () => window.DATA || {};
  // short mock tests A/B, then the teacher's Übungs-Klassenarbeit and the full generated papers (90 min, 100 P.)
  const tests = () => {
    const d = data(), ua = d.uebungsarbeit;
    return [...((d.probetest && d.probetest.tests) || []),
      ...(ua ? [{ ...ua, id: "UA", title: "Übungsarbeit vom Lehrer", minutes: 90 }] : []),
      ...((d.varianten && d.varianten.tests) || [])];
  };

  // 52.5 -> "52,5"
  const num = n => String(Math.round(n * 10) / 10).replace(".", ",");
  // highest note whose "ab" the points reach
  function noteFor(pts, key) {
    const rows = key.slice().sort((a, b) => b.ab - a.ab);
    for (const r of rows) if (pts >= r.ab - 1e-9) return r.note;
    return 6;
  }
  // score buttons: half points up to 1 point (and for odd halves), whole points above
  function options(p) {
    const step = p <= 1 || p % 1 ? 0.5 : 1;
    const out = [];
    for (let v = 0; v <= p + 1e-9; v += step) out.push(Math.round(v * 2) / 2);
    return out;
  }
  // "PA5a" -> "a)", "A1d1" -> "d1)", "PA6" -> ""
  const letter = id => { const s = String(id).replace(/^(?:P[AB]\d+|V\d+(?:A\d+|Z)|A\d+|Z)/, ""); return s ? s + ")" : ""; };
  const allItems = t => t.aufgaben.flatMap(a => a.items);
  const keyTable = (key, hit) => `<table class="nk"><thead><tr><th>Note</th><th>ab Punkten</th></tr></thead><tbody>${
    key.map(r => `<tr${r.note === hit ? ' class="hit"' : ""}><td><b>${r.note}</b> ${NAMES[r.note] || ""}</td><td>${num(r.ab)}</td></tr>`).join("")}</tbody></table>`;

  // ---------- timer ----------
  let tick = null;
  const stopTick = () => { if (tick) clearInterval(tick); tick = null; };
  window.addEventListener("hashchange", stopTick);
  function clockText(t, s) {
    if (!s.timer) return { text: "Ohne Uhr", over: false };
    const left = Math.ceil((t.minutes * 60000 - (Date.now() - s.started)) / 1000);
    if (left <= 0) return { text: "Zeit ist um!", over: true };
    const m = Math.floor(left / 60), sec = left % 60;
    return { text: `Noch ${m}:${String(sec).padStart(2, "0")} min`, over: false };
  }

  // ---------- #/test ----------
  function choose(el) {
    const { esc } = window.UI;
    const card = t => {
      const s = ST[t.id];
      const pts = s && allItems(t).every(it => s.pts && s.pts[it.id] != null)
        ? allItems(t).reduce((a, it) => a + s.pts[it.id], 0) : null;
      const state = !s ? "" : pts != null ? `Letztes Ergebnis: ${num(pts)} Punkte · Note ${noteFor(pts, t.notenschluessel)}`
        : s.phase === "check" ? "Angefangen: du prüfst gerade." : "Angefangen.";
      return `<section class="card mt-pick">
        <h2>${esc(t.title)}</h2>
        <p>${t.aufgaben.length} Aufgaben · ${num(t.total_points)} Punkte · ${t.minutes} Minuten</p>
        ${state ? `<p class="mt-state">${esc(state)}</p>` : ""}
        <div class="row">${s && pts == null
          ? `<a class="btn primary" href="#/test/${t.id}">Weitermachen</a><button class="btn" data-start="${t.id}">Neu anfangen</button>`
          : `<button class="btn primary" data-start="${t.id}">${esc(t.title)} starten</button>`}</div>
      </section>`;
    };
    el.innerHTML = `<a class="back" href="#/">← Zurück zum Weg</a>
      <h1>Probetest</h1>
      ${window.UI.credit()}
      <p>So übst du den echten Test.</p>
      <ol class="mt-how"><li>Rechne auf Papier.</li><li>Schreib jeden Schritt auf.</li><li>Dann prüfe hier und gib dir Punkte.</li></ol>
      <section class="card mt-tipps" id="tipps">
        <h2>Tipps für den Test</h2>
        <ol>
          <li>Lies jede Aufgabe zweimal. Unterstreiche das Verb: berechne, löse, vereinfache …</li>
          <li>Schreib jeden Schritt auf. Ohne Rechenweg gibt es 0 Punkte.</li>
          <li>Lass keine Aufgabe leer. Schreib den ersten Schritt auf.</li>
          <li>Du kommst nicht weiter? Mal einen Stern daneben. Mach später weiter.</li>
          <li>Am Ende prüfen: Probe, gekürzt, L = {…}, Antwortsatz.</li>
          <li>Geh nicht früher. Nutze die Zeit zum Prüfen.</li>
          <li>Frag vorher: Darf ich ein Wörterbuch benutzen?</li>
        </ol>
      </section>
      <p class="lab">Uhr:</p>
      <div class="langs" role="group" aria-label="Uhr">
        <button data-timer="1" aria-pressed="${!ST.noTimer}">Mit Uhr</button>
        <button data-timer="0" aria-pressed="${!!ST.noTimer}">Ohne Uhr</button></div>
      <h2>Kurz: 45 Minuten</h2>
      <p class="group-note">Fang hier an. Erst Probetest A, dann B.</p>
      ${tests().filter(t => t.minutes <= 45).map(card).join("")}
      <h2>Lang: 90 Minuten</h2>
      <p class="group-note">Länger und schwerer als der echte Test. Gut, wenn dein Weg fertig ist.</p>
      <p class="group-note">Übungsarbeit 1 und 2 sind nicht bei „Mehr üben“. Schreib sie wie den echten Test, mit Uhr.</p>
      ${tests().filter(t => t.minutes > 45).map(card).join("")}
      <a class="btn wide" href="#/loesungen">Lösungen der Übungs-Klassenarbeit</a>`;
    el.querySelectorAll("[data-timer]").forEach(b => b.addEventListener("click", () => {
      ST.noTimer = b.dataset.timer === "0"; save();
      el.querySelectorAll("[data-timer]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    }));
    el.querySelectorAll("[data-start]").forEach(b => b.addEventListener("click", () => {
      ST[b.dataset.start] = { started: Date.now(), timer: !ST.noTimer, phase: "paper", pts: {} };
      save();
      window.UI.stat(`test-start/${b.dataset.start}`);
      location.hash = "#/test/" + b.dataset.start;
    }));
  }

  // ---------- #/test/A ----------
  function run(el, t) {
    const { esc, math, lineHTML, mountVisual } = window.UI;
    stopTick();
    let s = ST[t.id];
    if (!s) { s = ST[t.id] = { started: Date.now(), timer: !ST.noTimer, phase: "paper", pts: {} }; save(); }
    const check = s.phase === "check";
    const items = allItems(t);
    const head = (a) => `<h2>Aufgabe ${a.nr} <span class="pill gold">${num(a.points)} P.</span></h2>
      <h3>${esc(a.title)}</h3>${a.instruction ? `<p>${math(a.instruction)}</p>` : ""}
      ${a.waage ? `<div class="visual pic-only" data-waage="a${a.nr}"></div>` : ""}`;
    const prompt = it => `<p class="prompt"><b>${letter(it.id)}</b> ${math(it.prompt)}${it.choices ? ` <i>(${it.choices.map(esc).join(" / ")})</i>` : ""} <span class="mt-pts">(${num(it.points)} P.)</span></p>
      ${it.waage ? `<div class="visual pic-only" data-waage="${esc(it.id)}"></div>` : ""}`;
    const paperItem = it => `<div class="mt-item">${prompt(it)}</div>`;
    const checkItem = it => `<div class="mt-item" data-id="${esc(it.id)}">${prompt(it)}
      <button class="btn" data-reveal>Rechenweg zeigen</button>
      <div class="mt-way" hidden><div class="lines">${(it.steps || []).map(l => lineHTML(l)).join("")}</div>
        <div class="answer-box">Antwort: ${math(it.answer)}</div>
        ${it.mistake ? `<p class="mistake"><b>Typischer Fehler:</b> ${math(it.mistake)}</p>` : ""}</div>
      <p class="lab">Deine Punkte:</p>
      <div class="mt-score" role="group" aria-label="Deine Punkte für ${esc(letter(it.id) || "die Aufgabe")}">${options(it.points).map(v =>
        `<button class="chip" data-score="${v}" aria-pressed="false">${num(v)}</button>`).join("")}</div></div>`;

    el.innerHTML = `<a class="back" href="#/test">← Zurück</a>
      ${window.UI.credit()}
      <h1>${esc(t.title)}</h1>
      <div class="mt-bar" id="mt-bar" role="status"></div>
      ${check
        ? `<p class="mt-lead">Jetzt prüfen. Tippe auf „Rechenweg zeigen“. Vergleiche mit deinem Blatt. Gib dir dann Punkte.</p>
           <p class="note">Ohne Rechenweg gibt es im Test 0 Punkte.</p>`
        : `<p class="mt-lead">${esc((data().probetest || {}).hinweis || "Rechne auf Papier.")}</p>`}
      ${t.aufgaben.map(a => `<section class="card mt-task" data-task="${a.nr}">${head(a)}
        ${a.items.map(check ? checkItem : paperItem).join("")}
        ${check ? `<div class="mt-sub"><span data-sub="${a.nr}"></span><button class="btn" data-all="${a.nr}">Alles richtig ✓</button></div>` : ""}
      </section>`).join("")}
      ${check ? `<section class="card mt-result" id="mt-result" aria-live="polite"></section>`
        : `<button class="btn primary wide" id="mt-done">Fertig – jetzt prüfen</button>`}`;

    // Waage pictures: picture only (no live equation, that would give the answer away)
    t.aufgaben.forEach(a => {
      if (a.waage) mountVisual(el.querySelector(`[data-waage="a${a.nr}"]`), "waage", a.waage);
      a.items.forEach(it => { if (it.waage) mountVisual(el.querySelector(`[data-waage="${it.id}"]`), "waage", it.waage); });
    });

    const bar = el.querySelector("#mt-bar");
    if (!check) {
      const draw = () => { const c = clockText(t, s); bar.textContent = c.text; bar.classList.toggle("over", c.over); };
      draw();
      if (s.timer) tick = setInterval(draw, 1000);
      el.querySelector("#mt-done").addEventListener("click", () => {
        stopTick();
        s.phase = "check"; s.stopped = Date.now(); save();
        run(el, t);
        window.scrollTo(0, 0);
      });
      return;
    }

    // ----- check phase -----
    function update() {
      const got = items.reduce((a, it) => a + (s.pts[it.id] || 0), 0);
      const open = items.filter(it => s.pts[it.id] == null).length;
      el.querySelectorAll(".mt-item[data-id]").forEach(d => {
        const v = s.pts[d.dataset.id];
        d.querySelectorAll("[data-score]").forEach(b => b.setAttribute("aria-pressed", String(v != null && Number(b.dataset.score) === v)));
      });
      t.aufgaben.forEach(a => {
        const sub = a.items.reduce((x, it) => x + (s.pts[it.id] || 0), 0);
        const done = a.items.every(it => s.pts[it.id] != null);
        el.querySelector(`[data-sub="${a.nr}"]`).textContent = done ? `${num(sub)} von ${num(a.points)} Punkten` : `Noch nicht fertig`;
      });
      bar.textContent = `Punkte: ${num(got)} von ${num(t.total_points)}`;
      const res = el.querySelector("#mt-result");
      if (open) {
        res.innerHTML = `<h2>Ergebnis</h2><p>Noch <b>${open}</b> ${open === 1 ? "Teilaufgabe" : "Teilaufgaben"} ohne Punkte.</p><p>Gib dir für jede Teilaufgabe Punkte.</p>`;
        return;
      }
      const note = noteFor(got, t.notenschluessel);
      if (!s.counted) { s.counted = true; save(); window.UI.stat(`test-fertig/${t.id}/${num(got)}-von-${num(t.total_points)}/note-${note}`); }
      const mins = s.timer && s.stopped ? Math.max(1, Math.round((s.stopped - s.started) / 60000)) : null;
      res.innerHTML = `<h2>Ergebnis</h2>
        <p class="mt-total">Du hast <b>${num(got)} von ${num(t.total_points)}</b> Punkten.</p>
        <p class="mt-note">Note <b>${note}</b> (${NAMES[note]})</p>
        ${mins ? `<p>Du hast ${mins} ${mins === 1 ? "Minute" : "Minuten"} gebraucht.</p>` : ""}
        <p>${note <= 4 ? "Bestanden! Übe weiter, dann wird es noch besser." : "Noch nicht bestanden. Übe die Schritte im Weg. Dann versuche es noch einmal."}</p>
        <p class="lab">Notenschlüssel:</p>${keyTable(t.notenschluessel, note)}
        <div class="row stack"><a class="btn primary" href="#/">Zum Weg</a><a class="btn" href="#/test">Anderen Test wählen</a></div>`;
    }
    el.querySelectorAll(".mt-item[data-id]").forEach(d => {
      const it = items.find(x => x.id === d.dataset.id);
      d.querySelector("[data-reveal]").addEventListener("click", ev => {
        d.querySelector(".mt-way").hidden = false;
        ev.currentTarget.hidden = true;
      });
      d.querySelectorAll("[data-score]").forEach(b => b.addEventListener("click", () => {
        s.pts[it.id] = Number(b.dataset.score); save(); update();
      }));
    });
    el.querySelectorAll("[data-all]").forEach(b => b.addEventListener("click", () => {
      t.aufgaben.find(a => String(a.nr) === b.dataset.all).items.forEach(it => { s.pts[it.id] = it.points; });
      save(); update();
    }));
    update();
  }

  window.Pages.test = function (el, arg) {
    const t = arg && tests().find(x => x.id === arg);
    if (t) run(el, t); else choose(el);
  };

  // ---------- #/loesungen ----------
  window.Pages.loesungen = function (el) {
    const { esc, math, lineHTML } = window.UI;
    const u = data().uebungsarbeit;
    if (!u) { el.innerHTML = `<a class="back" href="#/">← Zurück zum Weg</a><h1>Lösungen</h1><p>Keine Daten.</p>`; return; }
    const item = it => `<div class="mt-item">
      <p class="prompt"><b>${letter(it.id)}</b> ${math(it.prompt)}${it.choices ? ` <i>(${it.choices.map(esc).join(" / ")})</i>` : ""} <span class="mt-pts">(${num(it.points)} P.)</span></p>
      <div class="lines">${(it.steps || []).map(l => lineHTML(l)).join("")}</div>
      <div class="answer-box">Antwort: ${math(it.answer)}</div>
      ${it.mistake ? `<p class="mistake"><b>Typischer Fehler:</b> ${math(it.mistake)}</p>` : ""}</div>`;
    el.innerHTML = `<a class="back" href="#/">← Zurück zum Weg</a>
      <h1>Lösungen</h1>
      ${window.UI.credit()}
      <p>${esc(u.title)}.</p>
      <p>Rechne erst selbst. Dann vergleiche. Tippe auf eine Aufgabe.</p>
      ${u.note ? `<p class="note">${esc(u.note)}</p>` : ""}
      ${u.aufgaben.map(a => `<details class="card mt-sol" data-nr="${a.nr}">
        <summary><span>${a.label ? esc(a.title) : `Aufgabe ${a.nr}: ${esc(a.title)}`}</span><span class="pill gold">${num(a.points)} P.${a.bonus ? " extra" : ""}</span></summary>
        ${a.instruction ? `<p>${math(a.instruction)}</p>` : ""}
        ${a.items.map(item).join("")}
      </details>`).join("")}
      <h2>Notenschlüssel</h2>
      <p>${num(u.total_points)} Punkte${u.bonus_points ? ` (+ ${num(u.bonus_points)} Zusatzpunkte)` : ""}.</p>
      ${keyTable(u.notenschluessel)}`;
  };

  // for tests (tests/flows/t14-test.json)
  window.MockTest = { noteFor, options, num };
})();
