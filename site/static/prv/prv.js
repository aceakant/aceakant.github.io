// Privacy Risk Checker: 2,000 made-up loan records with names removed. Blur age, area, gender and job, require k
// look-alikes, and see who could still be picked out (k-anonymity), the leak cost and the detail kept.
// Runs entirely in the browser, no AI. Illustrative data only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function pick(r, items, w) { var t = r() * w.reduce(function (a, b) { return a + b; }, 0); for (var i = 0; i < items.length; i++) { t -= w[i]; if (t < 0) return items[i]; } return items[items.length - 1]; }

  var REGIONS = ["Central", "North", "South", "East", "West", "Coast", "Hills", "Lakes"], RW = [26, 15, 14, 12, 11, 9, 7, 6];
  var JOBS = [["Teacher", 0], ["Nurse", 0], ["Engineer", 0], ["Accountant", 0], ["Designer", 0], ["Builder", 1], ["Electrician", 1], ["Chef", 1], ["Farmer", 1], ["Driver", 2], ["Shop worker", 2], ["Student", 3], ["Retired", 3]];
  var GROUPS = ["Professional", "Skilled trade", "Service", "Not working"];
  var INCOME = [46, 41, 58, 55, 44, 38, 42, 31, 34, 33, 24, 9, 21];
  var N = 2000, ROWS = [];
  (function () {
    var r = rng(20270102);
    for (var i = 0; i < N; i++) {
      var region = pick(r, REGIONS, RW), district = region + " " + pick(r, [1, 2, 3, 4, 5], [34, 24, 18, 14, 10]);
      var age = 18 + Math.floor(Math.pow(r(), 1.25) * 62), job;
      if (age <= 24 && r() < 0.55) job = 11; else if (age >= 63 && r() < 0.75) job = 12;
      else job = pick(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [9, 10, 7, 6, 4, 7, 5, 6, 3, 8, 11]);
      var u = r(), gender = u < 0.49 ? "F" : u < 0.985 ? "M" : "X";
      var inc = Math.round(INCOME[job] * (0.75 + r() * 0.5) + (age > 35 && job < 11 ? 6 : 0));
      var p = 0.05 + (age < 30 ? 0.09 : 0) + (inc < 30 ? 0.06 : 0);
      ROWS.push({ age: age, region: region, district: district, gender: gender, job: job, income: inc * 1000, loan: Math.round((4 + r() * 26)) * 500, missed: r() < p });
    }
  })();

  var W_COL = { age: 0.3, area: 0.3, gender: 0.1, job: 0.3 }, LVL = { age: [1, 0.8, 0.6, 0], area: [1, 0.5, 0], gender: [1, 0], job: [1, 0.5, 0] };
  var st = { age: 0, area: 0, gender: 0, job: 0, k: 5, sup: false, cost: 180, cur: "$" }, used = false, talkBox = null, last = null;

  function ageVal(a, lv) {
    if (lv === 0) return String(a); if (lv === 3) return "";
    if (lv === 1) { if (a < 25) return "18–24"; var lo = Math.floor(a / 5) * 5; return lo + "–" + (lo + 4); }
    if (a < 30) return "18–29"; var l = Math.floor(a / 10) * 10; return l + "–" + (l + 9);
  }
  function shown(row, s) {
    return { age: ageVal(row.age, s.age), area: s.area === 0 ? row.district : s.area === 1 ? row.region : "", gender: s.gender === 0 ? ({ F: "Female", M: "Male", X: "Another" })[row.gender] : "",
      job: s.job === 0 ? JOBS[row.job][0] : s.job === 1 ? GROUPS[JOBS[row.job][1]] : "" };
  }
  function keyOf(v) { return v.age + "|" + v.area + "|" + v.gender + "|" + v.job; }
  function detailOf(s) { return W_COL.age * LVL.age[s.age] + W_COL.area * LVL.area[s.area] + W_COL.gender * LVL.gender[s.gender] + W_COL.job * LVL.job[s.job]; }
  function assess(s) {
    var size = {}, keys = ROWS.map(function (row) { var k = keyOf(shown(row, s)); size[k] = (size[k] || 0) + 1; return k; });
    var R = { sizes: keys.map(function (k) { return size[k]; }), unique: 0, under: 0, kept: 0, exp: 0, groups: Object.keys(size).length };
    R.sizes.forEach(function (n) { if (n === 1) R.unique++; if (n < s.k) R.under++; });
    R.keep = R.sizes.map(function (n) { return !(s.sup && n < s.k); });
    R.sizes.forEach(function (n, i) { if (R.keep[i]) { R.kept++; R.exp += 1 / n; } });
    R.left = N - R.kept;
    R.detail = detailOf(s) * R.kept / N;
    // the check: missed payments among under-30s, full file vs what is released
    var all = ROWS.filter(function (r) { return r.age < 30; }), rel = ROWS.filter(function (r, i) { return r.age < 30 && R.keep[i]; });
    R.trueRate = all.filter(function (r) { return r.missed; }).length / all.length;
    R.relRate = rel.length ? rel.filter(function (r) { return r.missed; }).length / rel.length : null;
    R.relN = rel.length; R.allN = all.length;
    return R;
  }
  var COMBOS = []; [0, 1, 2, 3].forEach(function (a) { [0, 1, 2].forEach(function (b) { [0, 1].forEach(function (g) { [0, 1, 2].forEach(function (j) { COMBOS.push({ age: a, area: b, gender: g, job: j }); }); }); }); });
  function withK(c) { return { age: c.age, area: c.area, gender: c.gender, job: c.job, k: st.k, sup: st.sup }; }
  function safest() { // the most detail with nobody under k, nobody left out
    var top = null;
    COMBOS.forEach(function (c) { var s = withK(c); s.sup = false; var R = assess(s); if (R.under === 0 && (!top || R.detail > top.R.detail + 1e-9)) top = { c: c, R: R }; });
    return top;
  }

  function money(v) { var a = Math.abs(v); return st.cur + (a >= 1e6 ? (a / 1e6).toFixed(2) + "m" : a >= 1e4 ? Math.round(a / 1e3) + "k" : Math.round(a).toLocaleString("en-GB")); }
  function pct(v) { return Math.round(v * 100) + "%"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- charts ---------- */
  function nice(x) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  var BK = [[1, 1, "1"], [2, 2, "2"], [3, 4, "3–4"], [5, 9, "5–9"], [10, 19, "10–19"], [20, 49, "20–49"], [50, 1e9, "50+"]];
  function hist(R) {
    var c = BK.map(function (b) { return R.sizes.filter(function (n) { return n >= b[0] && n <= b[1]; }).length; });
    var W = 560, H = 230, L = 40, Rr = 8, Tp = 18, B = H - 36, mx = Math.max.apply(null, c.concat([1]));
    var step = nice(mx / 5), top = Math.ceil(mx / step) * step;
    var Y = function (v) { return B - v / top * (B - Tp); }, bw = (W - L - Rr) / BK.length;
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="People by group size: ' + BK.map(function (b, i) { return b[2] + ": " + c[i]; }).join("; ") + '">';
    for (var v = 0; v <= top; v += step) svg += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + v + "</text>";
    BK.forEach(function (b, i) {
      var x = L + i * bw + 6, h = B - Y(c[i]), bad = b[1] < st.k;
      svg += '<rect x="' + x.toFixed(1) + '" y="' + Y(c[i]).toFixed(1) + '" width="' + (bw - 12).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="3" class="' + (bad ? "prv-bad" : "prv-ok") + (bad && st.sup ? " off" : "") + '"><title>' + c[i] + " people in groups of " + b[2] + "</title></rect>";
      if (c[i]) svg += '<text x="' + (x + (bw - 12) / 2).toFixed(1) + '" y="' + (Y(c[i]) - 4).toFixed(1) + '" text-anchor="middle" class="prv-v">' + c[i] + "</text>";
      svg += '<text x="' + (x + (bw - 12) / 2).toFixed(1) + '" y="' + (B + 14) + '" text-anchor="middle">' + b[2] + "</text>";
    });
    svg += '<text x="' + ((L + W - Rr) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">records in the same group (the person plus look-alikes)</text>';
    $("#prv-hist").innerHTML = svg + "</svg>";
  }
  function map(R) {
    var pts = COMBOS.map(function (c) { var r = assess(withK(c)); return { c: c, x: r.detail, y: r.exp }; });
    pts.forEach(function (p) { p.front = !pts.some(function (q) { return q !== p && q.x >= p.x - 1e-9 && q.y <= p.y + 1e-9 && (q.x > p.x + 1e-9 || q.y < p.y - 1e-9); }); });
    var W = 560, H = 250, L = 44, Rr = 14, Tp = 12, B = H - 34, my = Math.max.apply(null, pts.map(function (p) { return p.y; }).concat([10]));
    var step = nice(my / 5), top = Math.ceil(my / step) * step;
    var X = function (v) { return L + v * (W - L - Rr); }, Y = function (v) { return B - v / top * (B - Tp); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="72 settings by detail kept and people picked out; yours keeps ' + pct(R.detail) + " and " + Math.round(R.exp) + ' people could be picked out">';
    for (var v = 0; v <= top; v += step) svg += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + v + "</text>";
    [0, 0.25, 0.5, 0.75, 1].forEach(function (d) { svg += '<text x="' + X(d).toFixed(1) + '" y="' + (B + 14) + '" text-anchor="middle">' + pct(d) + "</text>"; });
    svg += '<text x="' + ((L + W - Rr) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">detail kept →</text><text x="' + (L + 4) + '" y="' + (Tp + 8) + '">people picked out ↑</text>';
    var fr = pts.filter(function (p) { return p.front; }).sort(function (a, b) { return a.x - b.x; });
    svg += '<path class="prv-front" d="' + fr.map(function (p, i) { return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1); }).join(" ") + '"/>';
    var me = null;
    pts.forEach(function (p, i) {
      var mine = p.c.age === st.age && p.c.area === st.area && p.c.gender === st.gender && p.c.job === st.job; if (mine) me = p;
      svg += '<circle class="prv-pt' + (p.front ? " front" : "") + '" data-i="' + i + '" r="' + (mine ? 5 : 4.2) + '" cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '"><title>' + label(p.c) + ": " + pct(p.x) + " detail, " + Math.round(p.y) + " people picked out</title></circle>";
    });
    if (me) svg += '<circle class="cs-ring" r="9" cx="' + X(me.x).toFixed(1) + '" cy="' + Y(me.y).toFixed(1) + '"/>';
    $("#prv-map").innerHTML = svg + "</svg>";
  }
  function label(c) { return ["age " + ["exact", "5-year bands", "10-year bands", "removed"][c.age], "area " + ["district", "region", "removed"][c.area], "gender " + ["kept", "removed"][c.gender], "job " + ["exact", "grouped", "removed"][c.job]].join(", "); }
  function rowsTable(R) {
    var h = "<tr><th>Age</th><th>Area</th><th>Gender</th><th>Job</th><th>Income</th><th>Missed a payment</th><th>Look-alikes</th></tr>";
    for (var i = 0; i < 8; i++) {
      var v = shown(ROWS[i], st), out = !R.keep[i];
      h += '<tr class="' + (out ? "prv-out" : R.sizes[i] < st.k ? "prv-thin" : "") + '">' + [v.age, v.area, v.gender, v.job].map(function (x) { return "<td>" + (x ? esc(x) : '<i class="prv-x">removed</i>') + "</td>"; }).join("") +
        "<td>" + money(ROWS[i].income) + "</td><td>" + (ROWS[i].missed ? "Yes" : "No") + "</td><td>" + (out ? "left out" : R.sizes[i] - 1) + "</td></tr>";
    }
    $("#prv-rows").innerHTML = "<caption class=\"mono\">The first 8 records, as you would release them</caption>" + h;
  }

  function calc() {
    $("#prv-cost-v").textContent = money(st.cost);
    var R = assess(st); last = R;
    hist(R); map(R); rowsTable(R);
    $("#prv-unique").textContent = R.unique;
    $("#prv-unique-em").textContent = pct(R.unique / N) + " of the file · " + R.groups + " groups";
    $("#prv-risk").textContent = st.sup ? R.left : R.under;
    $("#prv-risk-l").textContent = st.sup ? "records left out to reach " + st.k + " look-alikes" : "records in groups smaller than " + st.k;
    $("#prv-risk").parentNode.className = st.sup ? "" : R.under ? "bad" : "good";
    $("#prv-risk-em").textContent = st.sup ? pct(R.left / N) + " of the file is not shared" : R.under ? "below your rule of " + st.k : "everyone meets your rule";
    $("#prv-exp").textContent = Math.round(R.exp);
    $("#prv-exp-em").textContent = "if the file leaks: " + money(R.exp * st.cost);
    $("#prv-detail").textContent = pct(R.detail);
    $("#prv-detail-em").textContent = R.kept + " of " + N + " records shared";
    var chk = "The check: of under-30s in the full file, " + pct(R.trueRate) + " missed a payment last year (" + R.allN + " people). ";
    if (st.age === 3) chk += "With age removed, the partner can't answer this at all.";
    else if (R.relRate == null) chk += "None of them are left in what you release.";
    else chk += "In what you release: " + pct(R.relRate) + " (" + R.relN + " people)" + (Math.abs(R.relRate - R.trueRate) >= 0.015 ? ". Leaving out the people who stand out has changed the answer." : ", the same answer.");
    $("#prv-check").textContent = chk;
    var S = safest(), story;
    if (R.unique > N * 0.2) story = R.unique.toLocaleString("en-GB") + " of the " + N.toLocaleString("en-GB") + " people are one of a kind on age, area, gender and job. Taking out the names has not made this file anonymous: a neighbour who knows those four things about someone finds their income, loan and missed payments.";
    else if (!st.sup && R.under) story = "Better: " + R.unique + " people are still one of a kind and " + R.under + " have fewer than " + st.k + " look-alikes. Blur one more column, or leave those records out.";
    else if (st.sup) story = "Every record you share has at least " + st.k + " look-alikes, but " + R.left + " people (" + pct(R.left / N) + ") are left out, and they are the unusual ones, so the file no longer looks like your customers.";
    else story = "Every record has at least " + st.k + " look-alikes and nobody is left out. A neighbour's best guess is right about " + Math.round(R.exp) + " times across the whole file.";
    if (S && !(S.c.age === st.age && S.c.area === st.area && S.c.gender === st.gender && S.c.job === st.job && !st.sup)) story += " The safest setting that keeps the most detail for " + st.k + " look-alikes: " + label(S.c) + ", keeping " + pct(S.R.detail) + " of the detail.";
    else if (S && !st.sup) story += " This is the safest setting that keeps the most detail for " + st.k + " look-alikes.";
    $("#prv-story").textContent = story;
    if (talkBox) talkBox.akRefresh();
  }

  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === String(v))); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-privacy-risk-checker-use"); } }
  var BOX = { age: "#prv-age", area: "#prv-area", gender: "#prv-gen", job: "#prv-job", k: "#prv-k" };
  function markAll() { Object.keys(BOX).forEach(function (k) { mark(BOX[k], "v", st[k]); }); }
  Object.keys(BOX).forEach(function (k) {
    Array.prototype.forEach.call(document.querySelectorAll(BOX[k] + " .roi-c"), function (x) { x.addEventListener("click", function () { st[k] = Number(x.dataset.v); mark(BOX[k], "v", st[k]); touch(); calc(); }); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("#prv-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#prv-cur", "c", st.cur); calc(); }); });
  $("#prv-sup").addEventListener("change", function (e) { st.sup = e.target.checked; touch(); calc(); });
  $("#prv-cost").addEventListener("input", function (e) { st.cost = Number(e.target.value); touch(); calc(); });
  $("#prv-best").addEventListener("click", function () { var S = safest(); if (S) { ["age", "area", "gender", "job"].forEach(function (k) { st[k] = S.c[k]; }); st.sup = false; $("#prv-sup").checked = false; markAll(); } touch(); calc(); });
  $("#prv-map").addEventListener("click", function (e) { var c = e.target.closest(".prv-pt"); if (!c) return; var p = COMBOS[Number(c.dataset.i)]; ["age", "area", "gender", "job"].forEach(function (k) { st[k] = p[k]; }); markAll(); touch(); calc(); });

  // settings from a shared link (?b=0101&n=5&s=0&c=180&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search), b = q.get("b") || "";
    if (/^[0-3][0-2][01][0-2]$/.test(b)) { st.age = +b[0]; st.area = +b[1]; st.gender = +b[2]; st.job = +b[3]; }
    var n = Number(q.get("n")); if ([3, 5, 10].indexOf(n) >= 0) st.k = n;
    if (q.get("s") === "1") { st.sup = true; $("#prv-sup").checked = true; }
    var c = Number(q.get("c")); if (c >= 50 && c <= 500 && c % 10 === 0) { st.cost = c; $("#prv-cost").value = c; }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#prv-cur", "c", k); } });
    markAll();
  })();
  function link() { return location.origin + location.pathname + "?b=" + st.age + st.area + st.gender + st.job + "&n=" + st.k + "&s=" + (st.sup ? 1 : 0) + "&c=" + st.cost + "&k=" + CODES[st.cur]; }
  function lines() {
    var R = last;
    return ["Sharing " + N.toLocaleString("en-GB") + " sample loan records with " + label(st) + ", at least " + st.k + " look-alikes" + (st.sup ? ", records below that left out" : ""),
      "Result: " + R.unique + " one of a kind, " + Math.round(R.exp) + " people could be picked out (" + money(R.exp * st.cost) + " if leaked), " + pct(R.detail) + " of the detail kept"];
  }
  calc();
  var holder = $("#prv-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "privacy-risk-checker", toolName: "Privacy Risk Checker", lines: lines, link: link,
    linkNote: "The link in your message reopens the checker with your exact settings. Nothing is stored." });
  window.__prv = { assess: assess, safest: safest, ROWS: ROWS, COMBOS: COMBOS, st: st, detailOf: detailOf };
})();
