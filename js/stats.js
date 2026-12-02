// stats.js: anonymous visitor counter, same setup as Biologie 3D (GoatCounter, account "abdillahi").
// No cookies, no IP addresses, no names stored, so no consent banner is needed (DSGVO).
// Runs only on the published https site. Opened from file:// or over Wi-Fi (http) it loads
// nothing and sends nothing, so the offline copy still makes no outside requests.
//
// Dashboard:            https://abdillahi.goatcounter.com  (events start with "mathe/")
// Skip your own visits: open https://<site>/#toggle-goatcounter once on each of your devices.
//
// Events sent by the app (window.Stats.hit):
//   mathe/schritt/4                    a page was opened (once per visit and page)
//   mathe/schritt-fertig/4             a step was finished
//   mathe/test-start/A                 a mock test was started
//   mathe/test-fertig/A/34-von-60/note-3   a mock test was fully scored
(function () {
  "use strict";
  const ENDPOINT = "https://abdillahi.goatcounter.com/count";
  const PREFIX = "mathe/";
  const on = location.protocol === "https:";
  const seen = new Set();
  const waiting = [];

  function send(path) {
    const gc = window.goatcounter;
    if (gc && typeof gc.count === "function") gc.count({ path: PREFIX + path, title: PREFIX + path, event: true });
    else waiting.push(path);
  }

  window.Stats = {
    // once = true: count this path only once per visit (used for page opens)
    hit(path, once) {
      if (!on || !path) return;
      if (once) { if (seen.has(path)) return; seen.add(path); }
      send(path);
    }
  };

  if (!on) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", ENDPOINT);
  s.onload = () => waiting.splice(0).forEach(send);
  document.head.appendChild(s);
})();
