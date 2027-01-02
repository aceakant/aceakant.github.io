// Collections Strategy Lab: a month of early arrears (1-29 days late) in five risk bands. Pick a treatment per band
// (text, call, payment plan, specialist team) within the agents' hours; see catch-ups, expected loss, cost and saving.
// Runs entirely in the browser, no AI. Illustrative figures only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var BANDS = [
    { id: "A", n: 1400, bal: 2400, hard: 0.02, pd: 0.25 },
    { id: "B", n: 1200, bal: 3100, hard: 0.04, pd: 0.35 },
    { id: "C", n: 1000, bal: 3800, hard: 0.07, pd: 0.45 },
    { id: "D", n: 800, bal: 4500, hard: 0.12, pd: 0.55 },
    { id: "E", n: 600, bal: 5200, hard: 0.18, pd: 0.65 }];
  var T = ["text", "call", "plan", "spec"];
  var TN = { text: "Text reminder", call: "Phone call", plan: "Payment plan", spec: "Specialist team" };
  var CURE = { text: [0.80, 0.66, 0.52, 0.36, 0.22], call: [0.86, 0.76, 0.66, 0.52, 0.34], plan: [0.84, 0.74, 0.68, 0.60, 0.44], spec: [0.83, 0.73, 0.65, 0.58, 0.50] };
  var FEE = { text: 0.5, call: 5, plan: 12, spec: 10 };   // per customer
  var SHARE = { text: 0, call: 0, plan: 0.03, spec: 0.08 }; // of the balance of customers who catch up
  var MIN = { text: 0, call: 12, plan: 30, spec: 0 };      // agent minutes per customer
  var LGD = 0.65, AGENT_COST = 4500, AGENT_MIN = 110 * 60, MAXA = 30;
  var st = { cur: "$", agents: 6, fair: true, t: ["text", "text", "text", "text", "text"] }, used = false, talkBox = null, last = null;

  function money(v) {
    var s = v < 0 ? "−" : "", a = Math.abs(v);
    return s + st.cur + (a >= 1e6 ? (a / 1e6).toFixed(2) + "m" : a >= 1e4 ? Math.round(a / 1e3) + "k" : a >= 1e3 ? (a / 1e3).toFixed(1) + "k" : Math.round(a));
  }
  function count(n) { return Math.round(n).toLocaleString("en-GB"); }
  function pct(v) { return Math.round(v * 100) + "%"; }
  function needsPerson(b) { return b.hard >= 0.1 - 1e-9; }
  function fairOk(t) { return BANDS.every(function (b, i) { return !needsPerson(b) || t[i] === "call" || t[i] === "plan"; }); }

  // one band under one treatment, for `share` of its customers (the rest get the text reminder)
  function bandRes(i, tr, share) {
    var b = BANDS[i], out = { n: b.n, cured: 0, loss: 0, cost: 0, min: 0 };
    [[tr, share], ["text", 1 - share]].forEach(function (p) {
      var t = p[0], n = b.n * p[1]; if (n <= 0) return;
      var c = CURE[t][i];
      out.cured += n * c;
      out.loss += n * (1 - c) * b.pd * LGD * b.bal;
      out.cost += n * FEE[t] + n * c * b.bal * SHARE[t];
      out.min += n * MIN[t];
    });
    return out;
  }
  function run(t, agents) {
    var need = 0; BANDS.forEach(function (b, i) { need += b.n * MIN[t[i]]; });
    var cap = agents * AGENT_MIN, share = need > cap ? cap / need : 1;
    var rows = BANDS.map(function (b, i) { return bandRes(i, t[i], MIN[t[i]] > 0 ? share : 1); });
    var R = { rows: rows, need: need, cap: cap, share: share, cured: 0, loss: 0, tcost: 0, min: 0 };
    rows.forEach(function (r) { R.cured += r.cured; R.loss += r.loss; R.tcost += r.cost; R.min += r.min; });
    R.team = agents * AGENT_COST; R.cost = R.tcost + R.team;
    R.save = BASE.loss + BASE.tcost - R.loss - R.cost;
    return R;
  }
  var BASE = { loss: 0, tcost: 0 };
  (function () { var r = BANDS.map(function (b, i) { return bandRes(i, "text", 1); }); r.forEach(function (x) { BASE.loss += x.loss; BASE.tcost += x.cost; }); BASE.cured = r.reduce(function (s, x) { return s + x.cured; }, 0); BASE.rows = r; })();

  // every one of the 4^5 plans; the best that fits the team (and the fair rule) without running short of hours
  var ALL = []; (function () { for (var k = 0; k < 1024; k++) { var t = [], x = k; for (var i = 0; i < 5; i++) { t.push(T[x % 4]); x = Math.floor(x / 4); } ALL.push(t); } })();
  function best(agents, fair) {
    var top = null;
    ALL.forEach(function (t) {
      if (fair && !fairOk(t)) return;
      var R = run(t, agents); if (R.share < 1 - 1e-9) return;
      if (!top || R.save > top.R.save + 1e-6) top = { t: t, R: R };
    });
    return top;
  }
  var CURVE = {};
  function curve(fair) {
    var k = fair ? "f" : "n"; if (CURVE[k]) return CURVE[k];
    var c = []; for (var a = 0; a <= MAXA; a++) { var b = best(a, fair); c.push({ a: a, save: b ? b.R.save : null, t: b ? b.t : null }); }
    return (CURVE[k] = c);
  }

  /* ---------- table ---------- */
  function table(R) {
    var h = "<tr><th>Band</th><th>Customers</th><th>Average balance</th><th>In difficulty</th><th>Treatment</th><th>Catch up</th><th>Losses expected</th><th>Cost</th><th>Agent hours</th></tr>";
    BANDS.forEach(function (b, i) {
      var r = R.rows[i], warn = st.fair && needsPerson(b) && !(st.t[i] === "call" || st.t[i] === "plan");
      h += '<tr' + (warn ? ' class="col-warn"' : "") + '><td><b class="col-band b' + i + '">' + b.id + "</b></td><td>" + count(b.n) + "</td><td>" + money(b.bal) + "</td><td>" + pct(b.hard) + (needsPerson(b) ? ' <span class="col-flag" title="1 in 10 or more are in financial difficulty">●</span>' : "") + "</td>" +
        '<td><select data-b="' + i + '" aria-label="Treatment for band ' + b.id + '">' + T.map(function (t) { return '<option value="' + t + '"' + (st.t[i] === t ? " selected" : "") + ">" + TN[t] + "</option>"; }).join("") + "</select></td>" +
        "<td>" + pct(r.cured / b.n) + "</td><td>" + money(r.loss) + "</td><td>" + money(r.cost) + "</td><td>" + count(r.min / 60) + "</td></tr>";
    });
    h += '<tr class="col-tot"><td>All</td><td>' + count(5000) + "</td><td></td><td></td><td>" + (R.share < 1 ? "Short of hours" : "") + "</td><td>" + pct(R.cured / 5000) + "</td><td>" + money(R.loss) + "</td><td>" + money(R.tcost) + " + team " + money(R.team) + "</td><td>" + count(R.min / 60) + " of " + count(R.cap / 60) + "</td></tr>";
    $("#col-table").innerHTML = h;
  }

  /* ---------- charts ---------- */
  function bandChart(R) {
    var W = 560, rowH = 40, L = 34, Rr = 74, Tp = 14, H = Tp + 5 * rowH + 22;
    var mx = 0; BANDS.forEach(function (b, i) { mx = Math.max(mx, BASE.rows[i].loss + BASE.rows[i].cost, R.rows[i].loss + R.rows[i].cost); });
    var step = niceStep(mx / 5), top = Math.ceil(mx / step) * step, X = function (v) { return L + v / top * (W - L - Rr); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="By band, losses plus cost with your plan against the loss with texts only: ' + BANDS.map(function (b, i) { return b.id + " " + money(R.rows[i].loss + R.rows[i].cost) + " against " + money(BASE.rows[i].loss); }).join("; ") + '">';
    for (var v = 0; v <= top + 1e-9; v += step) svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + Tp + '" y2="' + (H - 18) + '" class="cs-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + money(v) + "</text>";
    BANDS.forEach(function (b, i) {
      var y = Tp + i * rowH + 6, r = R.rows[i], base = BASE.rows[i].loss;
      svg += '<text x="' + (L - 10) + '" y="' + (y + 17) + '" text-anchor="end" class="col-al">' + b.id + "</text>";
      svg += '<rect x="' + X(0) + '" y="' + y + '" width="' + (X(r.loss) - X(0)).toFixed(1) + '" height="24" class="col-loss"><title>Band ' + b.id + " losses expected: " + money(r.loss) + "</title></rect>";
      svg += '<rect x="' + X(r.loss).toFixed(1) + '" y="' + y + '" width="' + Math.max(0, X(r.loss + r.cost) - X(r.loss)).toFixed(1) + '" height="24" class="col-costb"><title>Band ' + b.id + " cost of collecting: " + money(r.cost) + "</title></rect>";
      svg += '<rect x="' + X(0) + '" y="' + (y - 3) + '" width="' + (X(base) - X(0)).toFixed(1) + '" height="30" class="col-base"><title>Band ' + b.id + " loss with texts only: " + money(base) + "</title></rect>";
      var d = base + BASE.rows[i].cost - r.loss - r.cost;
      svg += '<text x="' + (Math.max(X(base), X(r.loss + r.cost)) + 6).toFixed(1) + '" y="' + (y + 16) + '" class="col-v' + (d > 0.5 ? " up" : d < -0.5 ? " down" : "") + '">' + (Math.abs(d) < 0.5 ? "no change" : (d > 0 ? "saves " : "costs ") + money(Math.abs(d))) + "</text>";
    });
    $("#col-bands").innerHTML = svg + '</svg><p class="col-key"><span class="k1"></span>losses expected <span class="k2"></span>cost of collecting <span class="k3"></span>loss with texts only</p>';
  }
  function niceStep(x) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }

  function teamChart(R) {
    var C = curve(st.fair), W = 560, H = 230, L = 56, Rr = 14, Tp = 14, B = H - 34;
    var vals = C.filter(function (c) { return c.save != null; }).map(function (c) { return c.save; }).concat([R.save, 0]);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), step = niceStep((hi - lo) / 4);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
    var X = function (a) { return L + a / MAXA * (W - L - Rr); }, Y = function (v) { return B - (v - lo) / (hi - lo) * (B - Tp); };
    var pk = C.reduce(function (m, c) { return c.save != null && (m == null || c.save > m.save + 1e-6) ? c : m; }, null);
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Best possible saving by team size; the best is ' + pk.a + " agents saving " + money(pk.save) + "; your plan saves " + money(R.save) + " with " + st.agents + ' agents">';
    for (var v = lo; v <= hi + 1e-9; v += step) svg += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="' + (Math.abs(v) < 1e-9 ? "cs-zero" : "cs-grid") + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + money(v) + "</text>";
    [0, 5, 10, 15, 20, 25, 30].forEach(function (a) { svg += '<text x="' + X(a).toFixed(1) + '" y="' + (B + 14) + '" text-anchor="middle">' + a + "</text>"; });
    svg += '<text x="' + ((L + W - Rr) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">agents</text>';
    var pts = C.filter(function (c) { return c.save != null; });
    svg += '<path class="cs-line" d="' + pts.map(function (c, i) { return (i ? "L" : "M") + X(c.a).toFixed(1) + " " + Y(c.save).toFixed(1); }).join(" ") + '"/>';
    var gapTo = C.filter(function (c) { return c.save == null; }).length;
    if (gapTo) svg += '<text x="' + (X(0) + 4).toFixed(1) + '" y="' + (Y(0) - 8).toFixed(1) + '" class="col-gap">' + (gapTo === 1 ? "0" : "0–" + (gapTo - 1)) + " agents: can't call everyone" + (st.fair ? " the fair rule needs" : "") + "</text>";
    svg += '<circle class="cs-ring" r="8" cx="' + X(pk.a).toFixed(1) + '" cy="' + Y(pk.save).toFixed(1) + '"><title>Best team: ' + pk.a + " agents, saving " + money(pk.save) + "</title></circle>";
    svg += '<circle class="cs-dot" r="5.5" cx="' + X(st.agents).toFixed(1) + '" cy="' + Y(R.save).toFixed(1) + '"><title>Your plan: ' + st.agents + " agents, saving " + money(R.save) + "</title></circle>";
    var lx = X(pk.a), anchor = lx > W - 150 ? "end" : lx < L + 80 ? "start" : "middle";
    svg += '<text x="' + lx.toFixed(1) + '" y="' + Math.max(Tp + 8, Y(pk.save) - 13).toFixed(1) + '" text-anchor="' + anchor + '" class="col-pk">best: ' + pk.a + " agents</text>";
    $("#col-team").innerHTML = svg + "</svg>";
    return pk;
  }

  function calc() {
    $("#col-agents-v").textContent = st.agents + " agent" + (st.agents === 1 ? "" : "s") + " · " + count(st.agents * 110) + " hours";
    var R = run(st.t, st.agents); last = R;
    table(R); bandChart(R); var pk = teamChart(R);
    $("#col-cured").textContent = count(R.cured);
    $("#col-cured-em").textContent = pct(R.cured / 5000) + " · texts only " + pct(BASE.cured / 5000);
    $("#col-loss").textContent = money(R.loss);
    $("#col-loss-em").textContent = "texts only " + money(BASE.loss);
    $("#col-cost").textContent = money(R.cost);
    $("#col-cost-em").textContent = "treatments " + money(R.tcost) + " · team " + money(R.team);
    $("#col-save").textContent = money(R.save);
    $("#col-save").parentNode.className = R.save >= 0 ? "good" : "bad";
    var B = best(st.agents, st.fair);
    $("#col-save-em").textContent = B ? (R.save >= B.R.save - 1 ? "the best plan for this team" : "best for this team: " + money(B.R.save)) : "";
    var cap = "Agent hours: your plan needs " + count(R.need / 60) + " of the team's " + count(R.cap / 60) + ".";
    if (R.share < 1) cap += " That's more than you have, so only " + pct(R.share) + " of the calls and plans happen; the other customers get a text.";
    $("#col-cap").textContent = cap;
    $("#col-cap").className = "an-sub" + (R.share < 1 ? " col-short" : "");
    var warn = BANDS.filter(function (b, i) { return needsPerson(b) && !(st.t[i] === "call" || st.t[i] === "plan"); }).map(function (b) { return b.id; });
    var s = "With " + st.agents + " agent" + (st.agents === 1 ? "" : "s") + ", your plan gets " + count(R.cured) + " of 5,000 customers back on track (texts alone: " + count(BASE.cured) + ") and " + (R.save >= 0 ? "saves " : "loses ") + money(Math.abs(R.save)) + " against texts only, after the team's cost.";
    if (R.share < 1) s += " But it needs " + count(R.need / 60) + " agent hours and the team has " + count(R.cap / 60) + ": plan for the team you have, or hire.";
    else if (!B) s += " No plan fits a team this small" + (st.fair ? " under the fair treatment rule: calling bands D and E alone takes " + count(1400 * 12 / 60) + " agent hours." : ".");
    else if (R.save < B.R.save - 1) s += " The best plan for this team saves " + money(B.R.save) + ": " + B.t.map(function (t, i) { return BANDS[i].id + " " + TN[t].toLowerCase(); }).join(", ") + ".";
    if (warn.length && st.fair) s += " Band" + (warn.length > 1 ? "s " : " ") + warn.join(" and ") + " break" + (warn.length > 1 ? "" : "s") + " your fair treatment rule: too many customers there are in financial difficulty to leave them with only texts or an outside firm.";
    s += " The best team size for this book is " + pk.a + " agents" + (pk.a === st.agents ? ", which is what you have." : ", saving " + money(pk.save) + ".");
    $("#col-story").textContent = s;
    if (talkBox) talkBox.akRefresh();
  }

  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === String(v))); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-collections-strategy-use"); } }
  Array.prototype.forEach.call(document.querySelectorAll("#col-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#col-cur", "c", st.cur); calc(); }); });
  $("#col-agents").addEventListener("input", function (e) { st.agents = Number(e.target.value); touch(); calc(); });
  $("#col-fair").addEventListener("change", function (e) { st.fair = e.target.checked; touch(); calc(); });
  $("#col-table").addEventListener("change", function (e) { var i = e.target.dataset.b; if (i == null) return; st.t[Number(i)] = e.target.value; touch(); calc(); });
  $("#col-best").addEventListener("click", function () { var B = best(st.agents, st.fair); if (B) st.t = B.t.slice(); touch(); calc(); });
  $("#col-reset").addEventListener("click", function () { st.t = ["text", "text", "text", "text", "text"]; touch(); calc(); });

  // settings from a shared link (?t=tcpps&g=6&f=1&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search), t = q.get("t") || "", L = { t: "text", c: "call", p: "plan", s: "spec" };
    if (/^[tcps]{5}$/.test(t)) st.t = t.split("").map(function (c) { return L[c]; });
    var g = Number(q.get("g")); if (q.get("g") && g >= 0 && g <= MAXA && g === Math.round(g)) { st.agents = g; $("#col-agents").value = g; }
    if (q.get("f") === "0") { st.fair = false; $("#col-fair").checked = false; }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#col-cur", "c", k); } });
  })();
  function link() { return location.origin + location.pathname + "?t=" + st.t.map(function (t) { return t.charAt(0); }).join("") + "&g=" + st.agents + "&f=" + (st.fair ? 1 : 0) + "&k=" + CODES[st.cur]; }
  function lines() {
    var R = last;
    return ["Early arrears: 5,000 customers in 5 risk bands, " + st.agents + " agents" + (st.fair ? ", fair treatment rule on" : ""),
      "My plan: " + st.t.map(function (t, i) { return BANDS[i].id + " " + TN[t].toLowerCase(); }).join(", "),
      "Result: " + count(R.cured) + " catch up, losses expected " + money(R.loss) + ", cost " + money(R.cost) + ", saving " + money(R.save) + " against texts only"];
  }
  calc();
  var holder = $("#col-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "collections-strategy", toolName: "Collections Strategy Lab", lines: lines, link: link,
    linkNote: "The link in your message reopens the lab with your exact plan, team size and currency. Nothing is stored." });
  window.__col = { run: run, best: best, curve: curve, st: st, BANDS: BANDS, CURE: CURE, BASE: BASE, fairOk: fairOk };
})();
