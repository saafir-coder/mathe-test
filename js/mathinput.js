// mathinput.js: read and judge a student's typed answer.
// Exact fractions (no floating point). Works in the browser (window.MathInput) and in node (module.exports).
// check(item, input) -> { status, ok, msg }
//   status: right | kuerzen | form | wrong | unreadable | empty | self
(function (root) {
  "use strict";

  // ---------- exact rational numbers ----------
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; }
  function R(n, d) {
    if (d === undefined) d = 1;
    if (d === 0) throw new Error("div0");
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("too big");
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d) || 1;
    return { n: n / g, d: d / g };
  }
  const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
  const sub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
  const mul = (a, b) => R(a.n * b.n, a.d * b.d);
  const div = (a, b) => { if (b.n === 0) throw new Error("div0"); return R(a.n * b.d, a.d * b.n); };
  const eq = (a, b) => a.n === b.n && a.d === b.d;
  function pow(a, e) {
    if (e.d !== 1 || Math.abs(e.n) > 12) throw new Error("bad power");
    let r = R(1);
    for (let i = 0; i < Math.abs(e.n); i++) r = mul(r, a);
    return e.n < 0 ? div(R(1), r) : r;
  }
  function fromDecimal(s) {
    const [i, f = ""] = s.split(".");
    return R(Number(i + f), Math.pow(10, f.length));
  }

  // ---------- normalise display form ----------
  function norm(s) {
    return String(s == null ? "" : s)
      .replace(/[−–—‒﹣－]/g, "-")
      .replace(/\*\*/g, "^")
      .replace(/[·×∙⋅•*]/g, "*")
      .replace(/÷/g, ":")
      .replace(/²/g, "^2").replace(/³/g, "^3")
      .replace(/\[/g, "(").replace(/\]/g, ")")
      .replace(/\s*\/\s*/g, "/")
      .replace(/\s*\^\s*/g, "^")
      .trim().replace(/\s+/g, " ");
  }

  // ---------- parser: + - * / ^ ( ), implicit multiplication, mixed numbers, decimal comma ----------
  function tokenize(s) {
    s = s.replace(/(^|[^\d.,\/])(\d+) (\d+)\/(\d+)/g, "$1($2+$3/$4)"); // mixed number 1 3/4
    s = s.replace(/(\d),(\d)/g, "$1.$2");                             // decimal comma
    s = s.replace(/(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)/g, "($1/$2)");      // fraction bar binds before ":"
    s = s.replace(/:/g, "/");
    if (/\d \d/.test(s)) throw new Error("two numbers");
    s = s.replace(/ /g, "");
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      const m = /^\d+(\.\d+)?/.exec(s.slice(i));
      if (m) { out.push({ t: "num", v: fromDecimal(m[0]) }); i += m[0].length; continue; }
      if (/[a-zA-Z]/.test(c)) { out.push({ t: "var", v: c.toLowerCase() }); i++; continue; }
      if ("+-*/^()".includes(c)) { out.push({ t: c }); i++; continue; }
      throw new Error("bad char " + c);
    }
    return out;
  }

  function parse(str) {
    const tk = tokenize(norm(str));
    let p = 0;
    const peek = () => tk[p] && tk[p].t;
    function expr() {
      let node = term();
      while (peek() === "+" || peek() === "-") { const op = tk[p++].t; node = [op, node, term()]; }
      return node;
    }
    function term() {
      let node = unary();
      for (;;) {
        const t = peek();
        if (t === "*" || t === "/") { p++; node = [t, node, unary()]; }
        else if (t === "num" || t === "var" || t === "(") node = ["*", node, power()];
        else return node;
      }
    }
    function unary() {
      if (peek() === "-") { p++; return ["neg", unary()]; }
      if (peek() === "+") { p++; return unary(); }
      return power();
    }
    function power() {
      const base = atom();
      if (peek() === "^") { p++; return ["^", base, unary()]; }
      return base;
    }
    function atom() {
      const t = tk[p];
      if (!t) throw new Error("end");
      p++;
      if (t.t === "num") return ["num", t.v];
      if (t.t === "var") return ["var", t.v];
      if (t.t === "(") { const e = expr(); if (peek() !== ")") throw new Error("missing )"); p++; return e; }
      throw new Error("unexpected " + t.t);
    }
    if (!tk.length) throw new Error("empty");
    const tree = expr();
    if (p !== tk.length) throw new Error("rest");
    return tree;
  }

  function ev(node, env) {
    switch (node[0]) {
      case "num": return node[1];
      case "var": if (!env || !(node[1] in env)) throw new Error("var " + node[1]); return env[node[1]];
      case "neg": return sub(R(0), ev(node[1], env));
      case "+": return add(ev(node[1], env), ev(node[2], env));
      case "-": return sub(ev(node[1], env), ev(node[2], env));
      case "*": return mul(ev(node[1], env), ev(node[2], env));
      case "/": return div(ev(node[1], env), ev(node[2], env));
      case "^": return pow(ev(node[1], env), ev(node[2], env));
    }
    throw new Error("node");
  }
  function varsOf(node, set) {
    set = set || new Set();
    if (node[0] === "var") set.add(node[1]);
    else if (node[0] !== "num") node.slice(1).forEach(n => varsOf(n, set));
    return set;
  }
  const evaluate = (s, env) => ev(parse(s), env);

  // ---------- helpers ----------
  const UNIT = /\s*[A-Za-zÄÖÜäöüß€][A-Za-zÄÖÜäöüß€.\s]*$/;
  const stripUnits = s => s.replace(UNIT, "").trim();
  const res = (status, msg) => ({ status, ok: status === "right", msg });
  const MSG = {
    right: "Richtig!",
    wrong: "Noch nicht richtig. Lies den Tipp.",
    kuerzen: "Richtig – aber kürze noch.",
    unreadable: "Das kann ich nicht lesen. Schreib nur das Ergebnis, zum Beispiel 3/4.",
    empty: "Schreib zuerst eine Antwort.",
    fertig: "Rechne noch fertig. Schreib nur das Ergebnis.",
  };

  // form of a plain number: int | dec | frac | mixed | expr
  function formOf(s) {
    s = s.trim().replace(/^\+/, "");
    if (/^-?\d+ \d+\/\d+$/.test(s)) return "mixed";
    s = s.replace(/ /g, "");
    if (/^-?\d+$/.test(s)) return "int";
    if (/^-?\d+[.,]\d+$/.test(s)) return "dec";
    if (/^-?\d+\/\d+$/.test(s)) return "frac";
    if (/^-?\d+\+\d+\/\d+$/.test(s)) return "mixed";
    return "expr";
  }
  // fraction or mixed number that is not gekürzt (or a "proper" problem)
  function notReduced(s) {
    s = s.replace(/^[+-]/, "");
    let m = /^(\d+)(?:\s+|\s*\+\s*)(\d+)\/(\d+)$/.exec(s.trim());
    if (m) return gcd(+m[2], +m[3]) > 1 || +m[2] >= +m[3];
    m = /^(\d+)\/(\d+)$/.exec(s.replace(/ /g, ""));
    if (m) return gcd(+m[1], +m[2]) > 1 || +m[2] === 1;
    return false;
  }
  function tryValue(s) { try { return evaluate(s); } catch (e) { return null; } }

  // judge one number against an expected value; allowed = set of forms the task wants (null = any)
  function judgeNumber(raw, expected, allowed) {
    const s = stripUnits(norm(raw));
    if (!s) return res("unreadable", MSG.unreadable);
    const v = tryValue(s);
    if (!v) return res("unreadable", MSG.unreadable);
    if (!eq(v, expected)) return res("wrong", MSG.wrong);
    const f = formOf(s);
    if ((f === "frac" || f === "mixed") && notReduced(s)) return res("kuerzen", MSG.kuerzen);
    if (f === "expr") return res("form", MSG.fertig);
    if (!allowed || allowed.has(f)) return res("right", MSG.right);
    if (allowed.has("mixed") && !allowed.has("frac")) return res("form", "Richtig gerechnet. Schreib es als gemischte Zahl, zum Beispiel 1 1/2.");
    if (allowed.has("frac")) return res("form", "Richtig gerechnet. Schreib es als Bruch, zum Beispiel 3/4.");
    return res("form", "Richtig gerechnet. Schreib es so wie in der Aufgabe.");
  }

  // forms used by the answer and the accept list
  function allowedForms(item, expected) {
    const set = new Set();
    [item.answer].concat(item.accept || []).forEach(a => {
      if (typeof a !== "string") return;
      const s = stripUnits(norm(a));
      const v = tryValue(s);
      if (v && eq(v, expected)) set.add(formOf(s));
    });
    if (set.has("int")) set.add("dec");
    return set.size ? set : null;
  }

  // ---------- task kinds ----------
  const splitList = s => norm(s).split(/\s*(?:;|\bund\b|\boder\b|,\s|\s(?=-?\d)(?!\d+\/))\s*/).map(x => x.trim()).filter(Boolean);

  function checkList(item, input, model) {
    const want = splitList(model).map(x => tryValue(stripUnits(x)));
    const got = splitList(input);
    if (got.length !== want.length) return res("wrong", "Schreib " + want.length + " Zahlen, getrennt mit ; .");
    for (let i = 0; i < want.length; i++) {
      const r = judgeNumber(got[i], want[i], null);
      if (!r.ok) return r;
    }
    return res("right", MSG.right);
  }

  function checkValue(item, input) {
    const listModel = (item.accept || []).find(a => /;|\bund\b/.test(a));
    if (listModel) return checkList(item, input, listModel);
    if (Array.isArray(item.between)) {
      const v = tryValue(stripUnits(norm(input)));
      if (!v) return res("unreadable", MSG.unreadable);
      const lo = evaluate(String(item.between[0])), hi = evaluate(String(item.between[1]));
      const gt = (a, b) => a.n * b.d > b.n * a.d;
      return gt(v, lo) && gt(hi, v) ? res("right", MSG.right) : res("wrong", MSG.wrong);
    }
    const expected = evaluate(item.check.result);
    return judgeNumber(input, expected, allowedForms(item, expected));
  }

  function checkEquation(item, input) {
    const sol = String(item.check.solution).trim();
    let s = norm(input);
    if (/keine|leer|^\{\s*\}$|L\s*=\s*\{\s*\}|^∅$/i.test(s)) return sol === "" ? res("right", MSG.right) : res("wrong", MSG.wrong);
    if (/alle|unendlich|^L\s*=\s*(Q|ℚ|R|ℝ)$/i.test(s)) return sol === "alle" ? res("right", MSG.right) : res("wrong", MSG.wrong);
    const brace = /\{([^}]*)\}/.exec(s);
    if (brace) s = brace[1];
    else if (s.includes("=")) s = s.slice(s.lastIndexOf("=") + 1);
    s = s.trim();
    if (!s) return res("unreadable", MSG.unreadable);
    if (sol === "" || sol === "alle") return res("wrong", MSG.wrong);
    const want = sol.split(";").map(x => evaluate(x));
    const got = splitList(s);
    if (got.length !== want.length) return res("wrong", want.length > 1 ? "Es gibt " + want.length + " Lösungen." : MSG.wrong);
    const used = new Set();
    let pending = null;
    for (const g of got) {
      let hit = null;
      for (let i = 0; i < want.length && !hit; i++) {
        if (used.has(i)) continue;
        const r = judgeNumber(g, want[i], null);
        if (r.status !== "wrong") { hit = r; used.add(i); }
      }
      if (!hit) return res("wrong", MSG.wrong);
      if (!hit.ok && !pending) pending = hit;
    }
    return pending || res("right", MSG.right);
  }

  function checkCompare(item, input) {
    let s = norm(input).toLowerCase();
    s = s.replace(/größer|groesser/g, ">").replace(/kleiner/g, "<").replace(/gleich/g, "=");
    const signs = [...new Set(s.match(/[<>=]/g) || [])];
    if (signs.length !== 1) return res("unreadable", "Wähle <, > oder =.");
    return signs[0] === item.check.sign ? res("right", MSG.right) : res("wrong", MSG.wrong);
  }

  // top-level summands, e.g. "x-4y+4" -> 3
  function summands(s) {
    let depth = 0, n = 1, prev = "";
    for (const c of s) {
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if ((c === "+" || c === "-") && depth === 0 && prev && !"(^*/".includes(prev)) n++;
      prev = c;
    }
    return n;
  }
  const canon = s => norm(s).replace(/\s|\*/g, "").replace(/\^2/g, "²").toLowerCase();

  function checkTerm(item, input) {
    let target, tv, iv;
    try { target = parse(item.check.left); tv = varsOf(target); } catch (e) { return res("self", ""); }
    let tree;
    try { tree = parse(input); iv = varsOf(tree); } catch (e) { return res("unreadable", "Das kann ich nicht lesen. Schreib den Term, zum Beispiel 3x + 2."); }
    for (const v of iv) if (!tv.has(v)) return res("wrong", MSG.wrong);
    const pts = [R(2), R(-3), R(1, 2), R(5), R(-7, 3), R(11, 4), R(-1)];
    const names = [...tv];
    try {
      for (let k = 0; k < pts.length; k++) {
        const env = {};
        names.forEach((v, j) => { env[v] = pts[(k + 2 * j) % pts.length]; });
        if (!eq(ev(target, env), ev(tree, env))) return res("wrong", MSG.wrong);
      }
    } catch (e) { return res("wrong", MSG.wrong); }
    const mine = canon(input);
    const models = [item.answer].concat(item.accept || []).filter(a => typeof a === "string");
    if (models.some(a => canon(a) === mine)) return res("right", MSG.right);
    const model = canon(item.answer);
    if (/\(/.test(model) && !/\(/.test(mine)) return res("form", "Richtig gerechnet. Aber klammere noch aus.");
    if (!/\(/.test(model) && /\(/.test(mine)) return res("form", "Fast! Löse die Klammern noch auf.");
    if (summands(mine) > summands(model)) return res("form", "Fast! Fasse noch zusammen.");
    return res("right", MSG.right);
  }

  function check(item, input) {
    if (input == null || !String(input).trim()) return res("empty", MSG.empty);
    input = String(input);
    if (Array.isArray(item.choices)) return input.trim() === String(item.answer).trim() ? res("right", MSG.right) : res("wrong", MSG.wrong);
    const kind = item.check && item.check.kind;
    try {
      if (kind === "equation") return checkEquation(item, input);
      if (kind === "compare") return checkCompare(item, input);
      if (kind === "identity") return checkTerm(item, input);
      if (kind === "value" || kind === "steps_value") {
        if (item.check.result === undefined) return res("self", "");
        return checkValue(item, input);
      }
    } catch (e) {
      return res("unreadable", MSG.unreadable);
    }
    return res("self", "");
  }

  // which on-screen keys help for this item
  function kindOf(item) {
    if (Array.isArray(item.choices)) return "choice";
    const k = item.check && item.check.kind;
    if (k === "compare") return "compare";
    if (k === "identity") return "term";
    if (k === "equation") return "equation";
    if (k === "value" || k === "steps_value") return "number";
    return "self";
  }

  const api = { check, evaluate, parse, norm, kindOf, formOf, R };
  root.MathInput = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
