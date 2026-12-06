// AI Document Checker: six made-up loan files (application, payslip, bank statement, ID) and the eight checks a
// document checker runs on them, then the monthly view: staff hours saved and fraud sent for full investigation,
// on 2,000 made-up files. Everything runs in the browser; nothing is sent anywhere.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#dc-files")) return;
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };

  /* ---------- six sample files ---------- */
  // income figures are monthly, in the visitor's currency
  var FILES = [
    { id: "a", who: "Daniel Okafor", app: { name: "Daniel Okafor", dob: "14 Mar 1988", employer: "Harbourline Logistics", income: 5200, address: "22 Elm Row, Leeds", idno: "K4821937" },
      pay: { name: "Daniel Okafor", employer: "Harbourline Logistics", gross: 6400, net: 5200, edited: false, fonts: 1 },
      bank: { name: "Daniel Okafor", credits: [5200, 5200, 5210], from: "Harbourline Logistics", seen: 0 },
      idd: { name: "Daniel Okafor", dob: "14 Mar 1988", address: "22 Elm Row, Leeds", idno: "K4821937" } },
    { id: "b", who: "Marta Kowalska", app: { name: "Marta Kowalska", dob: "02 Aug 1991", employer: "Brightwave Media", income: 6200, address: "9 Quay Street, Bristol", idno: "P2209184" },
      pay: { name: "Marta Kowalska", employer: "Brightwave Media", gross: 7500, net: 6200, edited: true, fonts: 3 },
      bank: { name: "Marta Kowalska", credits: [4100, 4100, 4120], from: "Brightwave Media", seen: 0 },
      idd: { name: "Marta Kowalska", dob: "02 Aug 1991", address: "9 Quay Street, Bristol", idno: "P2209184" } },
    { id: "c", who: "Katherine Doyle", app: { name: "Katherine Doyle", dob: "30 Nov 1979", employer: "St Anne's Hospital", income: 4300, address: "5 Park Lane, Cork", idno: "D7731502" },
      pay: { name: "Kate Doyle", employer: "St Anne's Hospital", gross: 5300, net: 4300, edited: false, fonts: 1 },
      bank: { name: "Katherine Doyle", credits: [4300, 4290, 4310], from: "St Anne's Hospital", seen: 0 },
      idd: { name: "Katherine Doyle", dob: "30 Nov 1979", address: "5 Park Lane, Cork", idno: "D7731502" } },
    { id: "d", who: "Ryan Mercer", app: { name: "Ryan Mercer", dob: "19 Jun 1995", employer: "Kestrel Retail", income: 3900, address: "41 Mill Road, Leicester", idno: "M5510273" },
      pay: { name: "Ryan Mercer", employer: "Kestrel Retail", gross: 4700, net: 3900, edited: false, fonts: 1 },
      bank: { name: "Ryan Mercer", credits: [3900, 3900, 3900], from: "Kestrel Retail", seen: 3 },
      idd: { name: "Ryan Mercer", dob: "19 Jun 1995", address: "Flat 2, 88 Canal Way, Derby", idno: "M5510273" } },
    { id: "e", who: "Aisha Rahman", app: { name: "Aisha Rahman", dob: "08 Jan 1986", employer: "Northwind Engineering", income: 5800, address: "17 Birch Close, Ottawa", idno: "R3398210" },
      pay: { name: "Aisha Rahman", employer: "Northwind Engineering", gross: 7100, net: 5800, edited: false, fonts: 1 },
      bank: { name: "Aisha Rahman", credits: [5790, 5800, 5810], from: "NW Eng Payroll", seen: 0 },
      idd: { name: "Aisha Rahman", dob: "08 Jan 1986", address: "17 Birch Close, Ottawa", idno: "R3398210" } },
    { id: "f", who: "Lucas Moreau", app: { name: "Lucas Moreau", dob: "23 Sep 1990", employer: "Atlas Consulting", income: 8000, address: "3 Rue Verte, Lyon", idno: "F1188034" },
      pay: { name: "Lucas Moreau", employer: "Atlas Consulting", gross: 8000, net: 8000, edited: true, fonts: 2 },
      bank: { name: "Lucas Moreau", credits: [8000, 0, 8000], from: "Transfer", seen: 0 },
      idd: { name: "Lucas Moreau", dob: "23 Sep 1989", address: "3 Rue Verte, Lyon", idno: "F11880" } }
  ];

  // each check: weight added to the risk score when it fails; "warn" adds half
  function first(n) { return String(n).split(" ")[0].toLowerCase(); }
  function last(n) { var p = String(n).split(" "); return p[p.length - 1].toLowerCase(); }
  var CHECKS = [
    { id: "name", name: "Name matches on every document", w: 12, run: function (f) {
      var ns = [f.app.name, f.pay.name, f.bank.name, f.idd.name], exact = ns.every(function (n) { return n === f.app.name; });
      if (exact) return ["pass", "Same name on all four documents."];
      var sameLast = ns.every(function (n) { return last(n) === last(f.app.name); }), short = ns.filter(function (n) { return n !== f.app.name; })[0];
      return sameLast && f.app.name.toLowerCase().indexOf(first(short).slice(0, 3)) === 0 ? ["warn", "\"" + short + "\" on one document: a short form of the same name. Worth a glance, not a red flag."] : ["fail", "The names don't match across documents."]; } },
    { id: "dob", name: "Date of birth matches the ID", w: 25, run: function (f) {
      return f.app.dob === f.idd.dob ? ["pass", "Application and ID agree."] : ["fail", "Application says " + f.app.dob + ", the ID says " + f.idd.dob + "."]; } },
    { id: "idno", name: "ID number is valid and matches", w: 20, run: function (f) {
      return f.app.idno === f.idd.idno && /^[A-Z]\d{7}$/.test(f.idd.idno) ? ["pass", "Valid format, same on the application."] : ["fail", "The ID number " + (/^[A-Z]\d{7}$/.test(f.idd.idno) ? "differs from the application" : "is too short to be a real one (" + f.idd.idno + ")") + "."]; } },
    { id: "addr", name: "Address matches the ID", w: 12, run: function (f) {
      return f.app.address === f.idd.address ? ["pass", "Same address."] : ["fail", "The ID shows a different address: " + f.idd.address + "."]; } },
    { id: "emp", name: "Employer matches the salary credits", w: 10, run: function (f) {
      if (f.bank.from === f.pay.employer && f.pay.employer === f.app.employer) return ["pass", "Salary arrives from " + f.pay.employer + "."];
      if (/transfer/i.test(f.bank.from)) return ["fail", "\"Salary\" arrives as a plain transfer, not from an employer's payroll."];
      return ["warn", "Salary arrives from \"" + f.bank.from + "\": likely the same employer's payroll name. Confirm it."]; } },
    { id: "inc", name: "Declared income arrives in the bank", w: 25, run: function (f) {
      var c = f.bank.credits, avg = c.reduce(function (a, b) { return a + b; }, 0) / c.length, gap = 1 - avg / f.app.income, miss = c.filter(function (x) { return !x; }).length;
      if (miss) return ["fail", "No salary in " + miss + " of the last 3 months."];
      return gap > 0.1 ? ["fail", "Declared " + money(f.app.income) + " a month, but only about " + money(avg) + " arrives: " + Math.round(gap * 100) + "% less."] : ["pass", "About " + money(avg) + " a month arrives, as declared."]; } },
    { id: "slip", name: "Payslip figures add up", w: 10, run: function (f) {
      if (f.pay.net >= f.pay.gross) return ["fail", "Net pay equals gross pay: no tax or deductions at all."];
      return f.pay.net % 1000 === 0 && f.pay.gross % 1000 === 0 ? ["warn", "Very round figures."] : ["pass", "Deductions look normal."]; } },
    { id: "edit", name: "No sign of editing after issue", w: 30, run: function (f) {
      if (f.pay.edited) return ["fail", "The payslip file was changed after it was created, and uses " + f.pay.fonts + " different fonts in the figures."];
      return ["pass", "File details and fonts are consistent."]; } },
    { id: "dup", name: "Not seen in another application", w: 35, run: function (f) {
      return f.bank.seen ? ["fail", "This exact bank statement was in " + f.bank.seen + " other applications in the last 90 days."] : ["pass", "No other application used these documents."]; } }
  ];

  var st = { file: "a", cur: "$", n: 45000, man: 15, fast: 4, cost: 25, th: 45, ctrl: {} }, ran = {}, talkBox = null, used = false;

  /* ---------- formats ---------- */
  function money(v) { var a = Math.abs(v), c = st.cur; if (a >= 1e6) return c + (a / 1e6).toFixed(2) + "m"; if (a >= 1e4) return c + Math.round(a / 1e3) + "k"; return c + Math.round(a).toLocaleString("en-GB"); }
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function pct(v) { return Math.round(v * 100) + "%"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-doc-checker"); } }
  function F() { return FILES.filter(function (f) { return f.id === st.file; })[0]; }

  /* ---------- Step 1: one file ---------- */
  function drawFiles() {
    $("#dc-files").innerHTML = FILES.map(function (f) { return '<button type="button" class="roi-c" role="radio" data-f="' + f.id + '" aria-checked="' + (f.id === st.file) + '">' + esc(f.who) + "</button>"; }).join("");
  }
  function row(k, v, flag) { return '<div class="dc-f' + (flag ? " dc-flag-" + flag : "") + '"><span>' + k + "</span><b>" + esc(v) + "</b></div>"; }
  function drawDocs(res) {
    var f = F(), bad = {};
    (res || []).forEach(function (r) { if (r.v !== "pass") bad[r.id] = r.v; });
    var b = function (id) { return bad[id] || ""; };
    $("#dc-docs").innerHTML =
      '<div class="dc-doc"><span class="mono dc-dt">Application form</span>' + row("Name", f.app.name, b("name")) + row("Date of birth", f.app.dob, b("dob")) + row("Employer", f.app.employer, b("emp")) + row("Income a month", money(f.app.income), b("inc")) + row("Address", f.app.address, b("addr")) + row("ID number", f.app.idno, b("idno")) + "</div>" +
      '<div class="dc-doc"><span class="mono dc-dt">Payslip</span>' + row("Name", f.pay.name, b("name")) + row("Employer", f.pay.employer, b("emp")) + row("Gross pay", money(f.pay.gross), b("slip")) + row("Net pay", money(f.pay.net), b("slip") || b("inc")) + row("File", f.pay.edited ? "Changed after creation" : "Unchanged", b("edit")) + "</div>" +
      '<div class="dc-doc"><span class="mono dc-dt">Bank statement · 3 months</span>' + row("Name", f.bank.name, b("name")) + row("Salary credits", f.bank.credits.map(function (c) { return c ? money(c) : "none"; }).join(" · "), b("inc")) + row("Paid by", f.bank.from, b("emp")) + row("Also used in", f.bank.seen ? f.bank.seen + " other applications" : "no other application", b("dup")) + "</div>" +
      '<div class="dc-doc"><span class="mono dc-dt">ID document</span>' + row("Name", f.idd.name, b("name")) + row("Date of birth", f.idd.dob, b("dob")) + row("Address", f.idd.address, b("addr")) + row("ID number", f.idd.idno, b("idno")) + "</div>";
  }
  function result(f) {
    var res = CHECKS.map(function (c) { var o = c.run(f); return { id: c.id, name: c.name, v: o[0], why: o[1], pts: o[0] === "fail" ? c.w : o[0] === "warn" ? Math.round(c.w / 2) : 0 }; });
    var score = Math.min(100, res.reduce(function (a, r) { return a + r.pts; }, 0));
    return { res: res, score: score };
  }
  function verdictOf(s, R) { var amber = R && R.res.some(function (r) { return r.v !== "pass"; }); return s >= st.th ? ["gap", "Full investigation", "Send to an investigator before any decision. Start with the red items."] : amber ? ["partly", "Quick check, one point to confirm", "A reviewer confirms the amber items, then the file moves on."] : ["ready", "Quick check", "Everything matches. A reviewer confirms in a few minutes."]; }
  function showResult(R, animate) {
    var ol = $("#dc-checks"), box = $("#dc-verdict"), i = 0;
    ol.innerHTML = ""; box.hidden = true; drawDocs(null);
    function one() {
      var r = R.res[i], li = document.createElement("li");
      li.className = "dc-c dc-" + r.v;
      li.innerHTML = '<span class="dc-ic" aria-hidden="true">' + (r.v === "pass" ? "✓" : r.v === "warn" ? "!" : "✕") + "</span><b>" + esc(r.name) + "</b><span>" + esc(r.why) + "</span>" + (r.pts ? '<em class="mono">+' + r.pts + "</em>" : "");
      ol.appendChild(li); i++;
      if (i < R.res.length) { if (animate) setTimeout(one, 220); else one(); }
      else done();
    }
    function done() {
      drawDocs(R.res);
      var v = verdictOf(R.score, R), n = R.res.filter(function (r) { return r.v !== "pass"; }).length;
      box.innerHTML = '<div class="dc-score"><b>' + R.score + '</b><span>risk score out of 100</span></div><div><span class="mr-pill ' + v[0] + '">' + v[1] + "</span><p>" + v[2] + "</p><p class=\"an-sub\">" +
        (n ? n + " of " + R.res.length + " checks need a look, found in seconds rather than after 15 minutes of reading." : "All " + R.res.length + " checks passed.") + " Your threshold for a full investigation is " + st.th + ".</p></div>";
      box.hidden = false;
      if (talkBox) talkBox.akRefresh();
    }
    one();
  }
  $("#dc-files").addEventListener("click", function (e) {
    var b = e.target.closest("[data-f]"); if (!b) return;
    st.file = b.dataset.f; drawFiles(); $("#dc-checks").innerHTML = ""; $("#dc-verdict").hidden = true; drawDocs(null); $("#dc-run").textContent = "Run the checks";
  });
  $("#dc-run").addEventListener("click", function () {
    touch(); ran[st.file] = result(F()); showResult(ran[st.file], true); $("#dc-run").textContent = "Run again";
    if (window.akTrack) window.akTrack("tool-dc-run-" + st.file);
  });

  /* ---------- Step 2: the month ---------- */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var POP = (function () {
    var r = rng(2024), out = [], beta = function (a, b) { var g = function (k) { var s = 0; for (var i = 0; i < k; i++) s -= Math.log(r() || 1e-9); return s; }; var x = g(a), y = g(b); return x / (x + y); };
    for (var i = 0; i < 2000; i++) { var fr = r() < 0.025; out.push({ fraud: fr, s: Math.round(100 * (fr ? beta(6, 2) : (r() < 0.06 ? beta(2.5, 4) : beta(1.1, 9)))) }); }
    return out;
  })();
  function month() {
    var deep = 0, fr = 0, frDeep = 0;
    POP.forEach(function (p) { var d = p.s >= st.th; if (d) deep++; if (p.fraud) { fr++; if (d) frDeep++; } });
    var share = deep / POP.length, avg = share * st.man + (1 - share) * st.fast, hours = st.n * (st.man - avg) / 60;
    return { share: share, avg: avg, hours: hours, fte: hours / 160, saved: hours * st.cost, caught: fr ? frDeep / fr : 0, fr: fr, frDeep: frDeep, deepN: Math.round(st.n * share) };
  }
  function hist() {
    var W = 560, H = 190, L = 34, Rm = 10, Tp = 10, Bm = 26, B = 20, g = [], f = [], i;
    for (i = 0; i < B; i++) { g.push(0); f.push(0); }
    POP.forEach(function (p) { var k = Math.min(B - 1, Math.floor(p.s / (100 / B))); (p.fraud ? f : g)[k]++; });
    var mx = Math.max.apply(null, g.map(function (v, k) { return v + f[k] * 8; })), bw = (W - L - Rm) / B;
    var X = function (v) { return L + v / 100 * (W - L - Rm); }, Y = function (v) { return H - Bm - v / mx * (H - Tp - Bm); };
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Risk scores of 2,000 sample files: genuine files mostly low, fraudulent files mostly high">';
    s += '<rect x="' + X(st.th).toFixed(1) + '" y="' + Tp + '" width="' + (X(100) - X(st.th)).toFixed(1) + '" height="' + (H - Tp - Bm) + '" class="fat-overzone"/>';
    for (i = 0; i < B; i++) {
      var x = L + i * bw + 1, gh = (H - Bm) - Y(g[i]), fh = (H - Bm) - Y(f[i] * 8);
      s += '<rect x="' + x.toFixed(1) + '" y="' + Y(g[i]).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + Math.max(0, gh).toFixed(1) + '" class="fat-false"/>';
      if (f[i]) s += '<rect x="' + x.toFixed(1) + '" y="' + (Y(g[i]) - fh).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + fh.toFixed(1) + '" class="dc-fr"/>';
    }
    [0, 25, 50, 75, 100].forEach(function (v) { s += '<text x="' + X(v).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + v + "</text>"; });
    s += '<line x1="' + X(st.th).toFixed(1) + '" x2="' + X(st.th).toFixed(1) + '" y1="' + Tp + '" y2="' + (H - Bm) + '" class="fat-cap"/><text x="' + (X(st.th) + 5).toFixed(1) + '" y="' + (Tp + 10) + '" class="fat-capt">' + st.th + "</text>";
    s += '<text x="' + (W - Rm) + '" y="' + (Tp + 24) + '" text-anchor="end" class="dc-legf">■ fraudulent (×8 so you can see them)</text><text x="' + (W - Rm) + '" y="' + (Tp + 38) + '" text-anchor="end" class="dc-legg">■ genuine</text>';
    return s + "</svg>";
  }
  function calc() {
    var M = month();
    $("#dc-n-v").textContent = num(st.n); $("#dc-man-v").textContent = st.man + " min"; $("#dc-fast-v").textContent = st.fast + " min"; $("#dc-cost-v").textContent = money(st.cost); $("#dc-th-v").textContent = st.th;
    $("#dc-hist").innerHTML = hist();
    $("#dc-k-hours").textContent = num(M.hours); $("#dc-k-hours-em").textContent = "about " + num(M.fte) + " full-time staff · " + money(M.saved) + " a month";
    $("#dc-k-min").textContent = M.avg.toFixed(1); $("#dc-k-min-em").textContent = "down from " + st.man + " (" + (M.avg < st.man ? "−" + Math.round((1 - M.avg / st.man) * 100) + "%" : "no saving") + ")";
    $("#dc-k-deep").textContent = pct(M.share); $("#dc-k-deep-em").textContent = num(M.deepN) + " files a month";
    $("#dc-k-caught").textContent = pct(M.caught); $("#dc-k-caught-em").textContent = M.caught >= 0.85 ? "the rest still get a quick human check" : "lower the threshold to catch more";
    $("#dc-k-caught-em").className = M.caught >= 0.85 ? "up" : "down";
    $("#dc-story").textContent = "At a threshold of " + st.th + ", the checker sends " + pct(M.share) + " of files, and " + pct(M.caught) + " of the fraudulent ones, for a full investigation. Everyone else gets a " + st.fast + "-minute confirm instead of a " + st.man + "-minute read: " + num(M.hours) + " staff hours a month back for " + num(st.n) + " applications. " +
      (M.caught < 0.85 ? "That threshold lets too much fraud through on a quick check; bring it down." : M.share > 0.25 ? "That's safe but slow: a quarter of files get the full treatment. Try raising it." : "That's the balance most teams aim for.");
    if (talkBox) talkBox.akRefresh();
    return M;
  }
  function bind(id, key) { $(id).addEventListener("input", function (e) { st[key] = Number(e.target.value); touch(); calc(); if (ran[st.file] && key === "th") showResult(ran[st.file], false); }); }
  bind("#dc-n", "n"); bind("#dc-man", "man"); bind("#dc-fast", "fast"); bind("#dc-cost", "cost"); bind("#dc-th", "th");
  $("#dc-cur").addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return; st.cur = b.dataset.c;
    Array.prototype.forEach.call($("#dc-cur").children, function (x) { x.setAttribute("aria-checked", String(x === b)); });
    drawDocs(ran[st.file] ? ran[st.file].res : null); if (ran[st.file]) showResult(ran[st.file], false); calc();
  });

  /* ---------- Step 3: controls ---------- */
  var CTRL = [
    ["consent", "Customers are told, and agree, that documents are checked automatically"],
    ["mask", "Personal details are masked before anything leaves your systems"],
    ["human", "A person makes every credit decision; the checker only advises"],
    ["log", "Every check and every reviewer decision is logged for audit"],
    ["monitor", "Accuracy is tracked monthly, with a named owner"],
    ["release", "New versions are tested and released through a proper pipeline"]
  ];
  function drawCtrl() {
    $("#dc-ctrls").innerHTML = CTRL.map(function (c) { return '<label class="dc-ctrl"><input type="checkbox" data-k="' + c[0] + '"' + (st.ctrl[c[0]] ? " checked" : "") + "> " + esc(c[1]) + "</label>"; }).join("");
    var n = CTRL.filter(function (c) { return st.ctrl[c[0]]; }).length;
    $("#dc-ctrl-score").textContent = n + " of " + CTRL.length + " in place · " + (n === CTRL.length ? "ready to go live" : n >= 4 ? "close: fix the gaps before go-live" : "not ready for live decisions yet");
  }
  $("#dc-ctrls").addEventListener("change", function (e) { var k = e.target.dataset.k; if (!k) return; st.ctrl[k] = e.target.checked; touch(); drawCtrl(); });

  /* ---------- share, note, talk ---------- */
  function link() { return location.origin + location.pathname + "?f=" + st.file + "&n=" + st.n + "&m=" + st.man + "&q=" + st.fast + "&c=" + st.cost + "&t=" + st.th + "&k=" + CODES[st.cur]; }
  (function () {
    var q = new URLSearchParams(location.search), n;
    if (q.get("f") && FILES.some(function (f) { return f.id === q.get("f"); })) st.file = q.get("f");
    [["n", "n", 5000, 100000, "#dc-n"], ["m", "man", 5, 30, "#dc-man"], ["q", "fast", 1, 10, "#dc-fast"], ["c", "cost", 5, 80, "#dc-cost"], ["t", "th", 5, 90, "#dc-th"]].forEach(function (p) {
      n = Number(q.get(p[0])); if (q.get(p[0]) && n >= p[2] && n <= p[3]) { st[p[1]] = n; $(p[4]).value = n; }
    });
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; Array.prototype.forEach.call($("#dc-cur").children, function (x) { x.setAttribute("aria-checked", String(x.dataset.c === k)); }); } });
  })();
  function lines() {
    var M = month(), R = ran[st.file];
    return ["Sample file: " + F().who + (R ? ", risk score " + R.score + " (" + verdictOf(R.score, R)[1].toLowerCase() + ")" : ", checks not run yet"),
      "Monthly view: " + num(st.n) + " applications, " + st.man + " min by hand vs " + M.avg.toFixed(1) + " min with the checker · " + num(M.hours) + " staff hours saved · " + pct(M.share) + " fully investigated · " + pct(M.caught) + " of fraud fully investigated"];
  }
  function facts() {
    var M = month(), R = ran[st.file] || result(F());
    var f = { data: "illustrative: six made-up loan files and 2,000 made-up files for the monthly view, about 2.5% fraudulent", currency: CODES[st.cur], sample_file: F().who, file_risk_score: R.score,
      file_checks_failed: R.res.filter(function (r) { return r.v === "fail"; }).map(function (r) { return r.name; }).join("; ") || "none",
      applications_a_month: st.n, minutes_by_hand: st.man, minutes_to_confirm_cleared_file: st.fast, investigation_threshold: st.th, share_fully_investigated: Math.round(M.share * 1000) / 1000,
      average_minutes_per_file: Math.round(M.avg * 10) / 10, staff_hours_saved_a_month: Math.round(M.hours), full_time_staff_equivalent: Math.round(M.fte), money_saved_a_month: Math.round(M.saved),
      share_of_fraud_fully_investigated: Math.round(M.caught * 1000) / 1000, controls_in_place: CTRL.filter(function (c) { return st.ctrl[c[0]]; }).length + " of " + CTRL.length };
    return f;
  }

  drawFiles(); drawDocs(null); calc(); drawCtrl();
  var noteHolder = $("#dc-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "doc-checker", facts: facts });
  var holder = $("#dc-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "doc-checker", toolName: "AI Document Checker", lines: lines, link: link,
    linkNote: "The link in your message reopens the checker with your file and settings. Nothing is stored." });
  window.__dc = { month: month, result: result, FILES: FILES, st: st };
})();
