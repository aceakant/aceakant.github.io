// AML Scenario Tuner: a made-up month of 30,000 customers in three segments, ~0.4% laundering through four
// patterns, and four monitoring scenarios with a threshold per segment. Above- and below-the-line testing for any
// scenario and segment. Runs in the browser only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#aml-grid")) return;
  var CODES = { "€": "EUR", "£": "GBP", "$": "USD", "C$": "CAD" };
  var SEG = [{ k: "ret", name: "Retail", n: 24000, bad: 0.002 }, { k: "sme", name: "Small business", n: 5000, bad: 0.006 }, { k: "hr", name: "Higher-risk", n: 1000, bad: 0.03 }];
  var SCN = [
    { k: "cash", name: "Large cash deposits", unit: "money", step: 1000, def: { ret: 10000, sme: 50000, hr: 10000 }, help: "cash paid in during the month" },
    { k: "rapid", name: "Rapid movement", unit: "pct", step: 1, def: { ret: 90, sme: 95, hr: 80 }, help: "% of money in that leaves within 48 hours" },
    { k: "struct", name: "Structuring", unit: "count", step: 1, def: { ret: 3, sme: 4, hr: 2 }, help: "cash deposits just under the reporting limit" },
    { k: "hrc", name: "Higher-risk countries", unit: "money", step: 500, def: { ret: 5000, sme: 25000, hr: 2000 }, help: "sent to higher-risk countries" }
  ];
  var DETECT = 0.9, SAMPLE = 50;
  var st = { cur: "€", inv: 8, per: 120, th: {}, sel: { s: "rapid", g: "ret" } }, used = false, talkBox = null, last = null;
  function resetTh() { SCN.forEach(function (c) { st.th[c.k] = Object.assign({}, c.def); }); }
  resetTh();

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var POP = (function () {
    var r = rng(4711), out = [], norm = function () { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); };
    var ln = function (med, sd) { return Math.exp(Math.log(med) + sd * norm()); };
    var beta = function (a, b) { var g = function (k) { var s = 0; for (var i = 0; i < k; i++) s -= Math.log(r() || 1e-9); return s; }; var x = g(a), y = g(b); return x / (x + y); };
    var pois = function (l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
    SEG.forEach(function (g) {
      for (var i = 0; i < g.n; i++) {
        var c = { g: g.k, bad: r() < g.bad, typ: "" };
        if (g.k === "ret") { c.cash = r() < 0.4 ? 0 : ln(350, 1.3); c.inflow = ln(3200, 0.7); c.rapid = c.inflow >= 5000 ? 100 * beta(2, 4) : null; c.struct = r() < 0.985 ? 0 : 1 + pois(0.6); c.hrc = r() < 0.94 ? 0 : ln(700, 1.1); }
        else if (g.k === "sme") { c.cash = r() < 0.3 ? 0 : ln(9000, 1.1); c.inflow = ln(30000, 0.8); c.rapid = c.inflow >= 5000 ? 100 * beta(3, 2.6) : null; c.struct = r() < 0.93 ? 0 : 1 + pois(0.9); c.hrc = r() < 0.85 ? 0 : ln(5000, 1.1); }
        else { c.cash = r() < 0.2 ? 0 : ln(5000, 1.2); c.inflow = ln(20000, 0.9); c.rapid = c.inflow >= 5000 ? 100 * beta(3, 2.4) : null; c.struct = r() < 0.8 ? 0 : 1 + pois(0.8); c.hrc = r() < 0.5 ? 0 : ln(1500, 1.2); }
        if (c.bad) {
          // each launderer uses one pattern; many sit close to the usual thresholds, some just under
          var u = r(), d = function (k) { return SCN.filter(function (s) { return s.k === k; })[0].def[g.k]; };
          var under = r() < (g.k === "ret" ? 0.35 : 0.2), pos = under ? 0.86 + 0.13 * r() : 1 + 1.4 * r();
          if (u < 0.28) { c.typ = "Cash placement"; c.cash = d("cash") * pos; }
          else if (u < 0.5) { c.typ = "Structuring"; c.struct = Math.max(1, under ? d("struct") - 1 : d("struct") + Math.floor(r() * 3)); c.cash = Math.max(c.cash, c.struct * 9300); }
          else if (u < 0.78) { c.typ = "Money mule"; c.inflow = Math.max(c.inflow, 6000 + r() * 20000); c.rapid = under ? d("rapid") * pos : d("rapid") + (100 - d("rapid")) * r(); }
          else { c.typ = "Cross-border"; c.hrc = d("hrc") * pos; }
        }
        out.push(c);
      }
    });
    return out;
  })();
  var BADN = POP.filter(function (c) { return c.bad; }).length;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function pct(v, dp) { return (v * 100).toFixed(dp == null ? 0 : dp) + "%"; }
  function fmtTh(s, v) { return s.unit === "money" ? st.cur + num(v) : s.unit === "pct" ? v + "%" : v + " deposits"; }
  function val(c, k) { return k === "rapid" ? c.rapid : c[k]; }
  function hit(c, s, t) { var v = val(c, s.k); return v != null && v >= t && (s.unit !== "money" || v > 0); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-aml-scenario-tuner"); } }

  function run() {
    var cells = {}, alerts = 0, flagged = {};
    SCN.forEach(function (s) { SEG.forEach(function (g) { cells[s.k + ":" + g.k] = { n: 0, bad: 0 }; }); });
    POP.forEach(function (c, i) {
      SCN.forEach(function (s) {
        if (hit(c, s, st.th[s.k][c.g])) { var x = cells[s.k + ":" + c.g]; x.n++; if (c.bad) x.bad++; alerts++; flagged[i] = 1; }
      });
    });
    var badCaught = 0, alertedCust = 0; Object.keys(flagged).forEach(function (i) { alertedCust++; if (POP[i].bad) badCaught++; });
    var cap = st.inv * st.per, worked = Math.min(1, cap / Math.max(1, alerts));
    var reports = badCaught * DETECT * worked;
    return { cells: cells, alerts: alerts, cap: cap, worked: worked, reports: reports, conv: alerts ? badCaught * DETECT / alerts : 0, cov: BADN ? badCaught * DETECT / BADN : 0, missed: BADN - badCaught };
  }
  function bands(sk, gk) {
    var s = SCN.filter(function (x) { return x.k === sk; })[0], t = st.th[sk][gk], B;
    if (s.unit === "count") B = [[t - 2, t - 2, "2 below"], [t - 1, t - 1, "1 below"], [t, t, "at the line"], [t + 1, t + 1, "1 above"], [t + 2, 1e9, "2+ above"]].filter(function (b) { return b[1] >= 1; }).map(function (b) { return { lo: b[0], hi: b[1] + 0.5, lab: b[2], below: b[0] < t }; });
    else B = [[0.7, 0.8, "20–30% below"], [0.8, 0.9, "10–20% below"], [0.9, 1, "0–10% below"], [1, 1.2, "0–20% above"], [1.2, 1.5, "20–50% above"], [1.5, 1e9, "50%+ above"]].map(function (b) { return { lo: t * b[0], hi: t * b[1], lab: b[2], below: b[0] < 1 }; }).filter(function (b) { return s.unit !== "pct" || b.lo < 100; });
    B.forEach(function (b) {
      var n = 0, bad = 0;
      POP.forEach(function (c) { if (c.g !== gk) return; var v = val(c, sk); if (v == null || (s.unit === "money" && v <= 0)) return; if (v >= b.lo && v < b.hi) { n++; if (c.bad) bad++; } });
      b.n = n; b.bad = bad; b.sample = b.below ? Math.min(SAMPLE, n) : n; b.found = b.below ? Math.round(bad / Math.max(1, n) * b.sample * DETECT) : Math.round(bad * DETECT);
      b.rate = b.sample ? b.found / b.sample : 0; b.est = b.below ? b.rate * n : b.found;
    });
    var below = B.filter(function (b) { return b.below; }), above = B.filter(function (b) { return !b.below; });
    var just = below[below.length - 1], first = above[0], suggest = null, why;
    if (just && first && just.found >= 3 && just.rate >= Math.max(0.01, Math.min(first.rate * 0.5, 0.05))) {
      suggest = s.unit === "count" ? t - 1 : Math.min(t - s.step, Math.round((t * 0.9) / s.step) * s.step);
      why = "The band just below the line finds suspicious customers at " + (just.rate * 100).toFixed(1) + " per 100, against " + (first.rate * 100).toFixed(1) + " per 100 just above it. Laundering is sitting under the threshold: lower it to " + fmtTh(s, suggest) + ".";
    } else if (first && first.n >= 20 && first.rate < 0.01 && just && just.found === 0) {
      suggest = s.unit === "count" ? t + 1 : Math.max(t + s.step, Math.round((t * 1.2) / s.step) * s.step);
      why = "Alerts just above the line almost never lead to a report (" + (first.rate * 100).toFixed(1) + " per 100) and the band below finds nothing. Raise it to " + fmtTh(s, suggest) + " and spend the time elsewhere.";
    } else why = "The evidence supports the current threshold: the band below finds little, and the alerts above it are worth working. Keep it and test again next quarter.";
    return { s: s, t: t, B: B, suggest: suggest, why: why };
  }

  /* ---------- drawing ---------- */
  function drawGrid(R) {
    var h = "<thead><tr><th>Scenario</th>" + SEG.map(function (g) { return "<th>" + g.name + "</th>"; }).join("") + "</tr></thead><tbody>";
    SCN.forEach(function (s) {
      h += "<tr><td><b>" + esc(s.name) + '</b><small class="kri-u">' + esc(s.help) + "</small></td>" + SEG.map(function (g) {
        var c = R.cells[s.k + ":" + g.k], conv = c.n ? c.bad * DETECT / c.n : 0, sel = st.sel.s === s.k && st.sel.g === g.k;
        return '<td class="aml-cell' + (sel ? " sel" : "") + '"><label class="aml-in"><span class="sr">' + esc(s.name + ", " + g.name) + " threshold</span>" + (s.unit === "money" ? st.cur : "") +
          '<input type="number" min="0" step="' + s.step + '" value="' + st.th[s.k][g.k] + '" data-s="' + s.k + '" data-g="' + g.k + '">' + (s.unit === "pct" ? "%" : "") + "</label>" +
          '<button type="button" class="aml-pick" data-s="' + s.k + '" data-g="' + g.k + '" aria-pressed="' + sel + '">' + num(c.n) + " alerts · " + '<b class="' + (c.n && conv < 0.01 ? "lo" : conv >= 0.05 ? "hi" : "") + '">' + pct(conv, 1) + "</b></button></td>";
      }).join("") + "</tr>";
    });
    $("#aml-grid").innerHTML = h + "</tbody>";
  }
  function ladder(T) {
    var W = 520, H = 220, L = 40, Rm = 10, Tp = 14, Bm = 40, n = T.B.length, mx = Math.max(0.05, Math.max.apply(null, T.B.map(function (b) { return b.rate; })) * 1.15), bw = (W - L - Rm) / n;
    var Y = function (v) { return H - Bm - v / mx * (H - Tp - Bm); };
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Suspicious customers found per 100 reviewed, by band around the threshold">';
    [0, mx / 2, mx].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + (v * 100).toFixed(1) + "</text>"; });
    var line = null;
    T.B.forEach(function (b, i) {
      var x = L + i * bw + 6, w = bw - 12;
      if (!b.below && line == null) line = L + i * bw;
      s += '<rect x="' + x.toFixed(1) + '" y="' + Y(b.rate).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(0, H - Bm - Y(b.rate)).toFixed(1) + '" rx="3" class="' + (b.below ? "aml-btl" : "aml-atl") + '"/>';
      s += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (Y(b.rate) - 5).toFixed(1) + '" text-anchor="middle">' + (b.rate * 100).toFixed(1) + "</text>";
      s += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 24) + '" text-anchor="middle" class="aml-bl">' + esc(b.lab.split(" ")[0]) + '</text><text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 11) + '" text-anchor="middle" class="aml-bl">' + esc(b.lab.split(" ").slice(1).join(" ")) + "</text>";
    });
    if (line != null) s += '<line x1="' + line.toFixed(1) + '" x2="' + line.toFixed(1) + '" y1="' + Tp + '" y2="' + (H - Bm) + '" class="fat-cap"/><text x="' + (line - 4).toFixed(1) + '" y="' + (Tp + 8) + '" text-anchor="end" class="fat-capt">threshold ' + esc(fmtTh(T.s, T.t)) + "</text>";
    return s + "</svg>";
  }
  function drawTest() {
    var T = bands(st.sel.s, st.sel.g), g = SEG.filter(function (x) { return x.k === st.sel.g; })[0];
    $("#aml-test-h").textContent = T.s.name + " · " + g.name + " · threshold " + fmtTh(T.s, T.t);
    $("#aml-ladder").innerHTML = ladder(T);
    var missed = T.B.filter(function (b) { return b.below; }).reduce(function (a, b) { return a + b.est; }, 0);
    $("#aml-verdict").innerHTML = '<span class="mr-pill ' + (T.suggest == null ? "ready" : T.suggest < T.t ? "gap" : "partly") + '">' + (T.suggest == null ? "Keep" : T.suggest < T.t ? "Lower it" : "Raise it") + "</span><p>" + esc(T.why) + "</p>" +
      '<p class="an-sub">Below the line, the test estimates about ' + num(missed) + " suspicious customer" + (Math.round(missed) === 1 ? "" : "s") + " a month in this segment that this scenario misses.</p>";
    $("#aml-apply").hidden = T.suggest == null; $("#aml-apply").textContent = T.suggest == null ? "" : "Apply: set to " + fmtTh(T.s, T.suggest);
    var h = "<thead><tr><th>Band</th><th>Customers in band</th><th>Reviewed</th><th>Suspicious found</th><th>Per 100 reviewed</th></tr></thead><tbody>";
    T.B.forEach(function (b) { h += "<tr" + (b.below ? ' class="aml-below"' : "") + "><td>" + esc(b.lab) + (b.below ? " · below the line" : " · alerts") + "</td><td>" + num(b.n) + "</td><td>" + num(b.sample) + (b.below ? " (sample)" : " (all)") + "</td><td>" + num(b.found) + "</td><td>" + (b.rate * 100).toFixed(1) + "</td></tr>"; });
    $("#aml-bands").innerHTML = h + "</tbody>";
    return T;
  }
  function calc() {
    var R = run();
    $("#aml-inv-v").textContent = st.inv; $("#aml-per-v").textContent = st.per;
    drawGrid(R); var T = drawTest();
    $("#aml-k-alerts").textContent = num(R.alerts); $("#aml-k-alerts-em").textContent = R.worked < 1 ? "team can close " + num(R.cap) + ": " + num(R.alerts - R.cap) + " wait" : "within the team's " + num(R.cap);
    $("#aml-k-alerts-em").className = R.worked < 1 ? "down" : "up";
    $("#aml-k-conv").textContent = pct(R.conv, 1); $("#aml-k-conv-em").textContent = num(Math.round(R.alerts * (1 - R.conv))) + " closed as not suspicious";
    $("#aml-k-cov").textContent = pct(R.cov); $("#aml-k-cov-em").textContent = R.missed + " of " + BADN + " never alert";
    $("#aml-k-sar").textContent = num(R.reports); $("#aml-k-sar-em").textContent = R.worked < 1 ? "the rest wait in the backlog" : "all alerts worked this month";
    var worst = null; SCN.forEach(function (s) { SEG.forEach(function (g) { var c = R.cells[s.k + ":" + g.k]; if (c.n >= 30) { var cv = c.bad * DETECT / c.n; if (!worst || cv < worst.cv) worst = { s: s, g: g, cv: cv, n: c.n }; } }); });
    $("#aml-story").textContent = num(R.alerts) + " alerts a month; " + pct(R.conv, 1) + " end in a report, and " + pct(R.cov) + " of the customers who are really laundering money get caught. " +
      (R.worked < 1 ? "The team can only close " + num(R.cap) + " a month, so a backlog builds: regulators treat that as a failure in its own right. " : "") +
      (worst ? worst.s.name + " for " + worst.g.name.toLowerCase() + " customers raises " + num(worst.n) + " alerts at only " + pct(worst.cv, 1) + " conversion: the first place to test. " : "") +
      "Use the test below before moving any threshold.";
    $("#aml-hint").textContent = "Testing: " + T.s.name + " for " + SEG.filter(function (x) { return x.k === st.sel.g; })[0].name.toLowerCase() + " customers.";
    last = { R: R, T: T }; if (talkBox) talkBox.akRefresh();
  }

  /* ---------- events ---------- */
  $("#aml-grid").addEventListener("change", function (e) { var t = e.target; if (!t.dataset.s) return; var v = Number(t.value); if (isFinite(v) && v >= 0) st.th[t.dataset.s][t.dataset.g] = v; st.sel = { s: t.dataset.s, g: t.dataset.g }; touch(); calc(); });
  $("#aml-grid").addEventListener("click", function (e) { var b = e.target.closest(".aml-pick"); if (!b) return; st.sel = { s: b.dataset.s, g: b.dataset.g }; touch(); calc(); if (window.matchMedia("(max-width:900px)").matches) $("#aml-test-h").scrollIntoView({ behavior: "smooth", block: "start" }); });
  [["#aml-inv", "inv"], ["#aml-per", "per"]].forEach(function (p) { $(p[0]).addEventListener("input", function (e) { st[p[1]] = Number(e.target.value); touch(); calc(); }); });
  $("#aml-reset").addEventListener("click", function () { resetTh(); touch(); calc(); });
  $("#aml-apply").addEventListener("click", function () { var T = last.T; if (T.suggest == null) return; st.th[st.sel.s][st.sel.g] = T.suggest; touch(); calc(); });
  $("#aml-cur").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; st.cur = b.dataset.c; Array.prototype.forEach.call($("#aml-cur").children, function (x) { x.setAttribute("aria-checked", String(x === b)); }); calc(); });

  /* ---------- share, note, talk ---------- */
  (function () {
    var q = new URLSearchParams(location.search), n;
    SCN.forEach(function (s) { SEG.forEach(function (g) { var k = s.k + "_" + g.k; n = Number(q.get(k)); if (q.get(k) && isFinite(n) && n >= 0) st.th[s.k][g.k] = n; }); });
    if (q.get("sel") && /^(cash|rapid|struct|hrc):(ret|sme|hr)$/.test(q.get("sel"))) { var p = q.get("sel").split(":"); st.sel = { s: p[0], g: p[1] }; }
    n = Number(q.get("inv")); if (n >= 1 && n <= 40) { st.inv = n; $("#aml-inv").value = n; }
    n = Number(q.get("per")); if (n >= 40 && n <= 300) { st.per = n; $("#aml-per").value = n; }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; Array.prototype.forEach.call($("#aml-cur").children, function (x) { x.setAttribute("aria-checked", String(x.dataset.c === k)); }); } });
  })();
  function link() {
    var q = []; SCN.forEach(function (s) { SEG.forEach(function (g) { if (st.th[s.k][g.k] !== s.def[g.k]) q.push(s.k + "_" + g.k + "=" + st.th[s.k][g.k]); }); });
    return location.origin + location.pathname + "?sel=" + st.sel.s + ":" + st.sel.g + "&inv=" + st.inv + "&per=" + st.per + "&k=" + CODES[st.cur] + (q.length ? "&" + q.join("&") : "");
  }
  function lines() {
    var R = last.R, T = last.T;
    return ["Monitoring: " + num(R.alerts) + " alerts a month, " + pct(R.conv, 1) + " end in a report, " + pct(R.cov) + " of suspicious customers caught · team capacity " + num(R.cap),
      "Test: " + T.s.name + " (" + SEG.filter(function (x) { return x.k === st.sel.g; })[0].name + ") at " + fmtTh(T.s, T.t) + ": " + (T.suggest == null ? "keep" : (T.suggest < T.t ? "lower to " : "raise to ") + fmtTh(T.s, T.suggest))];
  }
  function facts() {
    var R = last.R, T = last.T, f = { data: "illustrative: a made-up month of 30,000 customers (24,000 retail, 5,000 small business, 1,000 higher-risk), about 0.4% laundering", currency: CODES[st.cur],
      alerts_a_month: R.alerts, team_capacity_a_month: R.cap, alert_to_report_conversion: Math.round(R.conv * 1000) / 1000, share_of_suspicious_customers_caught: Math.round(R.cov * 1000) / 1000,
      reports_a_month: Math.round(R.reports), suspicious_customers_never_alerting: R.missed,
      thresholds: SCN.map(function (s) { return s.name + ": " + SEG.map(function (g) { return g.name + " " + fmtTh(s, st.th[s.k][g.k]); }).join(", "); }).join("; "),
      tested_scenario: T.s.name + " for " + SEG.filter(function (x) { return x.k === st.sel.g; })[0].name, test_bands: T.B.map(function (b) { return b.lab + ": " + b.found + " of " + b.sample + " reviewed"; }).join("; "), test_suggestion: T.why };
    return f;
  }
  calc();
  var noteHolder = $("#aml-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "aml-tuner", facts: facts });
  var holder = $("#aml-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "aml-tuner", toolName: "AML Scenario Tuner", lines: lines, link: link,
    linkNote: "The link in your message reopens the tuner with your thresholds. Nothing is stored." });
  window.__aml = { run: run, bands: bands, st: st, SCN: SCN, SEG: SEG };
})();
