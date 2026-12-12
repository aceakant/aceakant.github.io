// Fair Outcomes Monitor: compare what different customer groups get from the same lender (approvals, pricing,
// arrears, complaints, complaints upheld), then take out the part of each gap that credit risk explains.
// Runs in the browser on an illustrative sample lender. A maker AI can draft the outcomes summary a conduct
// regulator expects; a checker AI checks every gap it reports; then the browser checks the numbers again.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var N = 40000, AVG_LOAN = 9000;
  var GRADES = ["A", "B", "C", "D"];
  var DIMS = {
    age: { name: "Age", ref: "a30", groups: [["a18", "Aged 18–29"], ["a30", "Aged 30–49"], ["a50", "Aged 50–64"], ["a65", "Aged 65+"]] },
    vuln: { name: "Vulnerability", ref: "vn", groups: [["vn", "No signs of vulnerability"], ["vy", "Signs of vulnerability"]] },
    chan: { name: "Channel", ref: "on", groups: [["on", "Online"], ["br", "Branch"], ["bk", "Broker"]] },
  };
  var NAME = {}; Object.keys(DIMS).forEach(function (d) { DIMS[d].groups.forEach(function (g) { NAME[g[0]] = g[1]; }); });
  // outcome: label, unit, worse = which direction harms the customer, denominator for the risk adjustment
  var OUT = {
    approve: { name: "Approval rate", short: "approvals", worse: "low", fmt: function (v) { return (v * 100).toFixed(1) + "%"; } },
    apr: { name: "Average interest rate (APR)", short: "pricing", worse: "high", fmt: function (v) { return v.toFixed(1) + "%"; } },
    arrears: { name: "In arrears within 12 months", short: "arrears", worse: "high", fmt: function (v) { return (v * 100).toFixed(1) + "%"; } },
    complaints: { name: "Complaints per 1,000 customers", short: "complaints", worse: "high", fmt: function (v) { return v.toFixed(1); } },
    upheld: { name: "Complaints upheld", short: "complaints upheld", worse: "high", fmt: function (v) { return (v * 100).toFixed(0) + "%"; } },
  };
  var OKEYS = Object.keys(OUT);
  var st = { dim: "age", out: "approve", tol: 10, cur: "$", focus: null }, used = false, talkBox = null, last = null;

  /* ---------- the sample lender: 40,000 applicants, split by age, vulnerability, channel and credit grade ---------- */
  var AGE_SHARE = { a18: 0.22, a30: 0.40, a50: 0.25, a65: 0.13 };
  var AGE_MIX = { a18: [0.10, 0.25, 0.35, 0.30], a30: [0.30, 0.35, 0.25, 0.10], a50: [0.38, 0.34, 0.20, 0.08], a65: [0.45, 0.32, 0.17, 0.06] };
  var VULN = { a18: 0.14, a30: 0.10, a50: 0.13, a65: 0.22 };
  var VULN_TILT = [0.6, 0.9, 1.2, 1.6]; // customers showing signs of vulnerability sit in riskier grades more often
  var CHAN = { a18: [0.75, 0.10, 0.15], a30: [0.60, 0.15, 0.25], a50: [0.45, 0.25, 0.30], a65: [0.30, 0.45, 0.25] };
  // what each credit grade gets, before any group effect
  var BASE = { approve: [0.92, 0.80, 0.60, 0.35], apr: [7.5, 11.0, 16.0, 23.0], arrears: [0.010, 0.025, 0.055, 0.110], complaints: [3.0, 4.0, 5.5, 7.0], upheld: [0.30, 0.30, 0.30, 0.30] };
  function wobble(i) { var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return 1 + ((x - Math.floor(x)) - 0.5) * 0.04; } // ±2%, the same every time
  var CELLS = (function () {
    var out = [], i = 0;
    ["a18", "a30", "a50", "a65"].forEach(function (a) {
      ["vn", "vy"].forEach(function (v) {
        var mix = AGE_MIX[a].map(function (p, k) { return v === "vy" ? p * VULN_TILT[k] : p; }), s = mix.reduce(function (x, y) { return x + y; }, 0);
        mix = mix.map(function (p) { return p / s; });
        ["on", "br", "bk"].forEach(function (c, ci) {
          GRADES.forEach(function (g, k) {
            i++;
            var apps = N * AGE_SHARE[a] * (v === "vy" ? VULN[a] : 1 - VULN[a]) * CHAN[a][ci] * mix[k];
            // the hidden issues in this sample: a blanket age rule, broker commission in the price, and weaker support
            // and complaint handling for customers in vulnerable circumstances (see "How it's worked out")
            var approve = Math.min(0.99, BASE.approve[k] * (a === "a65" ? 0.85 : 1) * (v === "vy" ? 0.97 : 1) * wobble(i));
            var apr = (BASE.apr[k] + (c === "bk" ? 2.2 : 0)) * wobble(i + 300);
            var arrears = BASE.arrears[k] * (v === "vy" ? 1.45 : 1) * (a === "a18" ? 1.05 : 1) * (c === "bk" ? 1.1 : 1) * wobble(i + 600);
            var complaints = BASE.complaints[k] * (v === "vy" ? 1.6 : 1) * (c === "br" ? 1.15 : 1) * (a === "a65" ? 1.2 : 1) * wobble(i + 900);
            var upheld = Math.min(0.95, (BASE.upheld[k] + (v === "vy" ? 0.20 : 0) + (c === "bk" ? 0.05 : 0)) * wobble(i + 1200));
            out.push({ age: a, vuln: v, chan: c, grade: k, apps: apps, approved: apps * approve, apr: apr, arrears: arrears, complaints: complaints, upheld: upheld });
          });
        });
      });
    });
    return out;
  })();

  /* ---------- the numbers ---------- */
  // for one group: its raw outcome, and its outcome re-weighted to the whole book's mix of credit grades
  // (direct standardisation), so a riskier or safer mix of customers no longer moves the number
  function measure(cells) {
    var g = GRADES.map(function () { return { apps: 0, appr: 0, apr: 0, arr: 0, comp: 0, uph: 0 }; }), t = { apps: 0, appr: 0, apr: 0, arr: 0, comp: 0, uph: 0 };
    cells.forEach(function (c) {
      [g[c.grade], t].forEach(function (x) {
        x.apps += c.apps; x.appr += c.approved; x.apr += c.approved * c.apr; x.arr += c.approved * c.arrears;
        x.comp += c.approved * c.complaints / 1000; x.uph += c.approved * c.complaints / 1000 * c.upheld;
      });
    });
    function rates(x) { return { approve: x.appr / x.apps, apr: x.apr / x.appr, arrears: x.arr / x.appr, complaints: x.comp / x.appr * 1000, upheld: x.uph / x.comp }; }
    return { n: t.apps, loans: t.appr, raw: rates(t), byGrade: g.map(rates), gradeApps: g.map(function (x) { return x.apps; }), gradeLoans: g.map(function (x) { return x.appr; }) };
  }
  var ALL = measure(CELLS);
  var W_APPS = ALL.gradeApps.map(function (x) { return x / ALL.n; }), W_LOANS = ALL.gradeLoans.map(function (x) { return x / ALL.loans; });
  function adjusted(m, o) { var w = o === "approve" ? W_APPS : W_LOANS; return m.byGrade.reduce(function (s, r, k) { return s + w[k] * r[o]; }, 0); }
  function gapPct(v, ref, o) { var d = (v - ref) / ref; return OUT[o].worse === "low" ? -d : d; } // + = worse for the customer
  function status(gap) { return gap > 2 * st.tol / 100 ? "red" : gap > st.tol / 100 ? "amber" : "green"; }

  function assess() {
    var rows = [];
    Object.keys(DIMS).forEach(function (d) {
      var D = DIMS[d], ms = {};
      D.groups.forEach(function (g) { ms[g[0]] = measure(CELLS.filter(function (c) { return c[d] === g[0]; })); });
      var ref = ms[D.ref];
      D.groups.forEach(function (g) {
        if (g[0] === D.ref) return;
        var m = ms[g[0]], r = { dim: d, id: g[0], name: g[1], ref: D.ref, n: m.n, loans: m.loans, m: m, refM: ref, o: {} };
        OKEYS.forEach(function (o) {
          var raw = m.raw[o], rraw = ref.raw[o], adj = adjusted(m, o), radj = adjusted(ref, o);
          var gr = gapPct(raw, rraw, o), ga = gapPct(adj, radj, o);
          r.o[o] = { raw: raw, refRaw: rraw, adj: adj, refAdj: radj, gapRaw: gr, gapAdj: ga, sRaw: status(gr), s: status(ga) };
        });
        rows.push(r);
      });
    });
    var flags = [], explained = [], hidden = [];
    rows.forEach(function (r) { OKEYS.forEach(function (o) {
      var x = r.o[o];
      if (x.s !== "green") flags.push({ r: r, o: o, x: x });
      if (x.sRaw !== "green" && x.s === "green") explained.push({ r: r, o: o, x: x });
      if (x.sRaw === "green" && x.s !== "green") hidden.push({ r: r, o: o, x: x });
    }); });
    flags.sort(function (a, b) { return b.x.gapAdj - a.x.gapAdj; });
    // possible redress: interest paid above the reference group's risk-adjusted rate, for a year, on the average balance
    var redress = 0, redressBy = null;
    rows.forEach(function (r) {
      var x = r.o.apr; if (x.s === "green") return;
      var v = (x.adj - x.refAdj) / 100 * AVG_LOAN * r.loans;
      if (v > redress) { redress = v; redressBy = r; }
    });
    return { rows: rows, flags: flags, explained: explained, hidden: hidden, redress: redress, redressBy: redressBy };
  }

  /* ---------- formats ---------- */
  function money(v) { var a = Math.abs(v), c = st.cur; if (a >= 1e6) return c + (a / 1e6).toFixed(1) + "m"; if (a >= 1e3) return c + Math.round(a / 1e3) + "k"; return c + Math.round(a); }
  function sp(v) { var r = Math.round(v * 100); return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r) + "%"; }
  function pw(v) { var r = Math.round(v * 100); return r === 0 ? "no worse" : Math.abs(r) + "% " + (r > 0 ? "worse" : "better"); }
  function joinAnd(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function byGroup(list) { var m = {}, order = []; list.forEach(function (e) { if (!m[e.r.id]) { m[e.r.id] = { r: e.r, o: [] }; order.push(e.r.id); } m[e.r.id].o.push(OUT[e.o].short); });
    return order.map(function (id) { return m[id].r.name.toLowerCase() + " on " + joinAnd(m[id].o); }).join("; "); }
  function count(n) { return Math.round(n).toLocaleString("en-GB"); }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  var SWORD = { green: "within tolerance", amber: "amber", red: "red" };

  /* ---------- charts ---------- */
  function gapChart(A) {
    var rows = A.rows.filter(function (r) { return r.dim === st.dim; }), o = st.out;
    var W = 560, L = 150, R = 16, rowH = 46, Tp = 26, H = Tp + rows.length * rowH + 28;
    var mx = 0.05; rows.forEach(function (r) { mx = Math.max(mx, Math.abs(r.o[o].gapRaw), Math.abs(r.o[o].gapAdj)); });
    mx = Math.max(mx * 1.15, st.tol / 100 * 2.4);
    var lo = -Math.min(mx, Math.max(0.1, mx * 0.5)), hi = mx;
    var X = function (v) { return L + (v - lo) / (hi - lo) * (W - L - R); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gap in ' + OUT[o].short + " against " + NAME[DIMS[st.dim].ref] + ', before and after taking out credit risk">';
    var y0 = Tp - 6, y1 = H - 28;
    svg += '<rect x="' + X(st.tol / 100).toFixed(1) + '" y="' + y0 + '" width="' + (X(2 * st.tol / 100) - X(st.tol / 100)).toFixed(1) + '" height="' + (y1 - y0) + '" class="fom-zone-a"/>';
    svg += '<rect x="' + X(2 * st.tol / 100).toFixed(1) + '" y="' + y0 + '" width="' + (X(hi) - X(2 * st.tol / 100)).toFixed(1) + '" height="' + (y1 - y0) + '" class="fom-zone-r"/>';
    var step = hi > 0.6 ? 0.2 : hi > 0.3 ? 0.1 : 0.05;
    for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + y0 + '" y2="' + y1 + '" class="' + (Math.abs(v) < 1e-9 ? "cs-zero" : "cs-grid") + '"/><text x="' + X(v).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + sp(v) + "</text>";
    }
    svg += '<text x="' + (X(st.tol / 100) + 3).toFixed(1) + '" y="' + (Tp - 10) + '" class="fom-zt">amber</text><text x="' + (X(2 * st.tol / 100) + 3).toFixed(1) + '" y="' + (Tp - 10) + '" class="fom-zt">red</text>';
    rows.forEach(function (r, i) {
      var x = r.o[o], y = Tp + i * rowH + 8, bx = X(Math.min(0, x.gapAdj)), bw = Math.abs(X(x.gapAdj) - X(0));
      svg += '<text x="' + (L - 8) + '" y="' + (y + 14) + '" text-anchor="end" class="fom-lab">' + esc(r.name) + "</text>";
      svg += '<rect x="' + bx.toFixed(1) + '" y="' + y + '" width="' + Math.max(1, bw).toFixed(1) + '" height="20" rx="4" class="fom-bar fom-' + x.s + '"><title>' + esc(r.name) + ": " + sp(x.gapAdj) + " after credit risk is taken out</title></rect>";
      svg += '<line x1="' + X(x.gapRaw).toFixed(1) + '" x2="' + X(x.gapRaw).toFixed(1) + '" y1="' + (y - 4) + '" y2="' + (y + 24) + '" class="fom-raw"><title>' + esc(r.name) + ": " + sp(x.gapRaw) + " before</title></line>";
      svg += '<text x="' + (X(Math.max(x.gapAdj, x.gapRaw, 0)) + 6).toFixed(1) + '" y="' + (y + 14) + '" class="fom-v">' + sp(x.gapAdj) + "</text>";
    });
    $("#fom-gap").innerHTML = svg + "</svg>";
    $("#fom-gap-cap").textContent = OUT[o].name + ": how much worse each group's outcome is than " + NAME[DIMS[st.dim].ref].toLowerCase() + ". The bar is the gap after taking out credit risk; the thin line is the raw gap. Right of zero is worse for the customer.";
  }

  function gradeChart(A) {
    var rows = A.rows.filter(function (r) { return r.dim === st.dim; });
    var r = rows.filter(function (x) { return x.id === st.focus; })[0] || rows.slice().sort(function (a, b) { return b.o[st.out].gapAdj - a.o[st.out].gapAdj; })[0];
    st.focus = r.id;
    var o = st.out, W = 560, H = 230, L = 46, R = 12, Tp = 16, Bm = 44, mx = 0;
    GRADES.forEach(function (g, k) { mx = Math.max(mx, r.m.byGrade[k][o], r.refM.byGrade[k][o]); });
    mx *= 1.15;
    var gw = (W - L - R) / 4, bw = gw * 0.3, Y = function (v) { return Tp + (H - Tp - Bm) * (1 - v / mx); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + OUT[o].name + " by credit grade, " + esc(r.name) + " against " + esc(NAME[r.ref]) + '">';
    [0, mx / 2, mx / 1.15].forEach(function (v) { svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + OUT[o].fmt(v) + "</text>"; });
    GRADES.forEach(function (g, k) {
      var cx = L + gw * k + gw / 2, a = r.refM.byGrade[k][o], b = r.m.byGrade[k][o];
      svg += '<rect x="' + (cx - bw - 2).toFixed(1) + '" y="' + Y(a).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (Y(0) - Y(a)).toFixed(1) + '" class="fom-gref"><title>' + esc(NAME[r.ref]) + ", grade " + g + ": " + OUT[o].fmt(a) + "</title></rect>";
      svg += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + Y(b).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (Y(0) - Y(b)).toFixed(1) + '" class="fom-ggrp"><title>' + esc(r.name) + ", grade " + g + ": " + OUT[o].fmt(b) + "</title></rect>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 26) + '" text-anchor="middle">Grade ' + g + "</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" class="fom-mix">' + Math.round(r.m.gradeApps[k] / r.n * 100) + "% / " + Math.round(r.refM.gradeApps[k] / r.refM.n * 100) + "%</text>";
    });
    $("#fom-grade").innerHTML = svg + "</svg>";
    $("#fom-grade-cap").innerHTML = "Within each credit grade, so like is compared with like: <i class=\"fom-key fom-ggrp\"></i>" + esc(r.name) + " <i class=\"fom-key fom-gref\"></i>" + esc(NAME[r.ref]) + ". The small figures are each group's share of applicants in that grade. If the gap is still there inside every grade, credit risk doesn't explain it.";
    var sel = $("#fom-focus"); sel.innerHTML = rows.map(function (x) { return '<option value="' + x.id + '"' + (x.id === r.id ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("");
  }

  function table(A) {
    var tb = $("#fom-table"), h = "<tr><th>Group</th><th>Applicants</th>";
    OKEYS.forEach(function (o) { h += "<th>" + esc(OUT[o].name) + "</th>"; });
    h += "</tr>";
    Object.keys(DIMS).forEach(function (d) {
      var D = DIMS[d], refM = A.rows.filter(function (r) { return r.dim === d; })[0].refM;
      h += '<tr class="fom-ref"><td><b>' + esc(NAME[D.ref]) + '</b> <small>(compared against)</small></td><td>' + count(refM.n) + "</td>";
      OKEYS.forEach(function (o) { h += "<td>" + OUT[o].fmt(refM.raw[o]) + "</td>"; });
      h += "</tr>";
      A.rows.filter(function (r) { return r.dim === d; }).forEach(function (r) {
        h += '<tr><td>' + esc(r.name) + "</td><td>" + count(r.n) + "</td>";
        OKEYS.forEach(function (o) {
          var x = r.o[o];
          h += '<td class="fom-c fom-' + x.s + '"><b>' + OUT[o].fmt(x.raw) + "</b><small>" + sp(x.gapRaw) + " raw · " + sp(x.gapAdj) + " after risk</small></td>";
        });
        h += "</tr>";
      });
    });
    tb.innerHTML = h;
  }

  /* ---------- the page ---------- */
  function calc() {
    st.tol = Number($("#fom-tol").value); $("#fom-tol-v").textContent = st.tol + "%";
    var A = assess(); last = A;
    gapChart(A); gradeChart(A); table(A);
    var reds = A.flags.filter(function (f) { return f.x.s === "red"; }).length, ambers = A.flags.length - reds, top = A.flags[0];
    $("#fom-red").textContent = reds + " red · " + ambers + " amber";
    $("#fom-top").textContent = top ? sp(top.x.gapAdj) : "none";
    $("#fom-top-em").textContent = top ? top.r.name + ", " + OUT[top.o].short : "";
    $("#fom-expl").textContent = String(A.explained.length);
    $("#fom-expl-em").textContent = A.hidden.length ? A.hidden.length + " hidden by the mix, only seen after" : "";
    $("#fom-redress").textContent = A.redress > 0 ? money(A.redress) : money(0);
    $("#fom-redress-em").textContent = A.redressBy ? A.redressBy.name + " customers" : "no pricing gap flagged";
    var s;
    if (!A.flags.length) s = "At a " + st.tol + "% tolerance no group's outcome is worse than its comparison group once credit risk is taken out. Tighten the tolerance to see the smaller gaps.";
    else {
      s = "Once credit risk is taken out, the biggest gap is " + top.r.name.toLowerCase() + " on " + OUT[top.o].short + ": " + pw(top.x.gapAdj) + " than " + NAME[top.r.ref].toLowerCase() + " (" + OUT[top.o].fmt(top.x.adj) + " against " + OUT[top.o].fmt(top.x.refAdj) + ").";
      var ex = A.explained.filter(function (e) { return e.x.sRaw === "red"; })[0] || A.explained[0];
      if (ex) s += " Not every raw gap is unfair: " + ex.r.name.toLowerCase() + " look " + pw(ex.x.gapRaw) + " on " + OUT[ex.o].short + ", but within each credit grade they are " + pw(ex.x.gapAdj) + ", so their riskier mix explains it.";
      var hd = A.hidden[0];
      if (hd) s += " And one gap hides in the raw numbers: " + hd.r.name.toLowerCase() + " on " + OUT[hd.o].short + " (" + pw(hd.x.gapRaw) + " raw, " + pw(hd.x.gapAdj) + " like for like).";
    }
    $("#fom-story").textContent = s;
    mark("#fom-dim", "d", st.dim); mark("#fom-out", "o", st.out);
    plain();
    if (st.ai) { st.ai.stale = true; drawAI(); }
    if (talkBox) talkBox.akRefresh();
  }

  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === v)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-fair-outcomes-monitor-use"); } }
  Array.prototype.forEach.call(document.querySelectorAll("#fom-dim .roi-c"), function (x) { x.addEventListener("click", function () { st.dim = x.dataset.d; st.focus = null; touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#fom-out .roi-c"), function (x) { x.addEventListener("click", function () { st.out = x.dataset.o; st.focus = null; touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#fom-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#fom-cur", "c", st.cur); calc(); }); });
  $("#fom-tol").addEventListener("input", function () { touch(); calc(); });
  $("#fom-focus").addEventListener("change", function (e) { st.focus = e.target.value; touch(); gradeChart(last); });

  /* ---------- the outcomes summary: plain draft here, AI maker-checker on request ---------- */
  var api = (function () { var m = document.querySelector('meta[name="ak-api"]'); return m ? m.content.replace(/\/$/, "") : ""; })();
  function gapsPayload() {
    var g = [];
    last.rows.forEach(function (r) { OKEYS.forEach(function (o) {
      var x = r.o[o], dp = o === "apr" || o === "complaints" ? 1 : o === "upheld" ? 0 : 1, k = o === "apr" || o === "complaints" ? 1 : 100;
      g.push({ group: r.id, outcome: o, value: Math.round(x.raw * k * Math.pow(10, dp)) / Math.pow(10, dp), compared_with: Math.round(x.refRaw * k * Math.pow(10, dp)) / Math.pow(10, dp),
        gap_raw_pct: Math.round(x.gapRaw * 100), gap_after_risk_pct: Math.round(x.gapAdj * 100), status: x.s });
    }); });
    return { tolerance_pct: st.tol, currency: CODES[st.cur], possible_redress: Math.round(last.redress), redress_group: last.redressBy ? last.redressBy.id : "", gaps: g };
  }
  function plain() {
    var A = last, h = '<p class="rab-sk mono">Plain draft, made in your browser</p><h4>Customer outcomes summary (draft)</h4>';
    h += "<p>We compared approvals, pricing, arrears, complaints and complaints upheld across age, vulnerability and channel, against a " + st.tol + "% tolerance, after taking out differences in credit risk.</p><ul>";
    if (!A.flags.length) h += "<li>No group's outcome is worse than its comparison group by more than the tolerance.</li>";
    A.flags.slice(0, 6).forEach(function (f) { h += "<li><b>" + esc(f.r.name) + ", " + OUT[f.o].short + " (" + f.x.s + "):</b> " + OUT[f.o].fmt(f.x.raw) + " against " + OUT[f.o].fmt(f.x.refRaw) + " for " + esc(NAME[f.r.ref].toLowerCase()) + "; " + pw(f.x.gapAdj) + " after credit risk is taken out.</li>"; });
    h += "</ul>";
    if (A.explained.length) h += "<p>Explained by credit risk, not by how we treat customers: " + esc(byGroup(A.explained)) + ".</p>";
    if (A.redress > 0) h += "<p>Possible redress to review: about " + money(A.redress) + " a year of interest above the comparison rate for " + esc(A.redressBy.name.toLowerCase()) + " customers.</p>";
    $("#fom-plain").innerHTML = h;
  }
  function hasPct(text, n) { return new RegExp("(^|[^\\d.])" + Math.abs(n) + "(\\s?%|\\s?per ?cent)").test(text); }
  function checkAI() { // the browser's own check: every finding must carry the gap it is about, and that gap must be flagged
    var a = st.ai, by = {}; a.ok = 0; a.n = 0; a.findCheck = [];
    gapsPayload().gaps.forEach(function (g) { by[g.group + ":" + g.outcome] = g; });
    a.summary.findings.forEach(function (f, i) {
      var g = by[f.group + ":" + f.outcome]; a.n++;
      var good = !!g && g.status !== "green" && (hasPct(f.text, g.gap_after_risk_pct) || hasPct(f.text, g.gap_raw_pct));
      a.findCheck[i] = good; if (good) a.ok++;
    });
  }
  function drawAI() {
    var out = $("#fom-ai-out");
    if (!st.ai) { out.hidden = true; out.innerHTML = ""; return; }
    var a = st.ai, s = a.summary, v = { confirmed: 0, corrected: 0, removed: 0 };
    (a.reviews || []).forEach(function (r) { if (r.verdict in v) v[r.verdict]++; });
    var h = '<div class="ainote-memo"><p class="rab-sk mono">Drafted by a maker AI, checked by a checker AI</p><h4>' + esc(s.title) + "</h4><p>" + esc(s.overview) + "</p><ul>";
    s.findings.forEach(function (f, i) { h += "<li><b>" + esc(NAME[f.group] || f.group) + ", " + esc(OUT[f.outcome] ? OUT[f.outcome].short : f.outcome) + ":</b> " + esc(f.text) + (a.findCheck[i] === false ? ' <span class="mr-pill gap">not matched to a flagged gap</span>' : "") + "</li>"; });
    h += "</ul>" + (s.explained ? "<p><b>Explained by credit risk.</b> " + esc(s.explained) + "</p>" : "") + (s.vulnerable ? "<p><b>Customers in vulnerable circumstances.</b> " + esc(s.vulnerable) + "</p>" : "");
    if (s.actions && s.actions.length) h += "<p><b>Actions.</b></p><ul>" + s.actions.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
    h += (s.caveat ? '<p class="ainote-cav">' + esc(s.caveat) + "</p>" : "") + "</div>";
    h += '<div class="ainote-chips"><span class="mr-pill ' + (a.gaps_match === "yes" ? "ready" : a.gaps_match === "partly" ? "partly" : "gap") + '">Checker AI: ' + (a.gaps_match === "yes" ? "every gap matches" : a.gaps_match === "partly" ? "some gaps fixed" : "gaps don't match") + "</span>" +
      '<span class="mr-pill ' + (a.ok === a.n ? "ready" : "gap") + '">Your browser: ' + a.ok + " of " + a.n + " findings carry a flagged gap's exact number</span>" +
      '<span class="mr-pill ready">' + v.confirmed + " confirmed</span>" + (v.corrected ? '<span class="mr-pill partly">' + v.corrected + " corrected</span>" : "") + (v.removed ? '<span class="mr-pill gap">' + v.removed + " removed</span>" : "") + "</div>";
    (a.reviews || []).filter(function (r) { return r.verdict !== "confirmed"; }).forEach(function (r) { h += '<p class="ainote-fix"><b>' + (r.verdict === "removed" ? "Removed" : "Corrected") + " (" + esc(r.part) + "):</b> " + esc(r.note) + "</p>"; });
    if (a.stale) h += '<p class="ainote-fix"><b>Out of date:</b> you have changed the tolerance since this was drafted. Draft it again to match.</p>';
    out.innerHTML = h; out.hidden = false;
  }
  function aiLeft(j) { var el = $("#fom-ai-left"); if (j && j.remaining != null) el.textContent = j.remaining > 0 ? j.remaining + " of " + j.free + " free AI summaries left" : "Free AI summaries used"; }
  if (api) fetch(api + "/status?tool=outcomes").then(function (r) { return r.json(); }).then(aiLeft).catch(function () {});
  else { $("#fom-ai-go").disabled = true; $("#fom-ai-left").textContent = "AI summaries aren't switched on here yet; the plain draft above works."; }
  $("#fom-ai-go").addEventListener("click", function () {
    var go = $("#fom-ai-go"), msg = $("#fom-ai-msg");
    go.disabled = true; go.textContent = "Drafting…"; msg.textContent = "The maker AI is drafting the outcomes summary, then a checker AI checks every gap against your result. About 20 to 40 seconds.";
    touch();
    fetch(api + "/outcomes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(gapsPayload()) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        go.disabled = false; go.textContent = "Draft it again";
        if (d && d.summary) { st.ai = d; checkAI(); msg.textContent = ""; aiLeft(d); drawAI(); if (window.akTrack) window.akTrack("tool-ai-summary-fair-outcomes-monitor"); }
        else msg.textContent = (d && d.error === "not_found") ? "The AI summary service is being switched on. Please try again later; the plain draft above works now." : (d && d.message) || "That didn't finish. Please try again in a minute.";
      })
      .catch(function () { go.disabled = false; go.textContent = "Draft the summary with AI"; msg.textContent = "That didn't finish. Please try again in a minute."; });
  });

  /* ---------- shared link (?v=age&o=apr&t=10&k=GBP) ---------- */
  (function () {
    var q = new URLSearchParams(location.search);
    if (DIMS[q.get("v")]) st.dim = q.get("v");
    if (OUT[q.get("o")]) st.out = q.get("o");
    var t = Number(q.get("t")); if (t >= 5 && t <= 25) $("#fom-tol").value = t;
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#fom-cur", "c", k); } });
  })();
  function link() { return location.origin + location.pathname + "?v=" + st.dim + "&o=" + st.out + "&t=" + st.tol + "&k=" + CODES[st.cur]; }
  function lines() {
    var A = last, top = A.flags[0];
    return ["Sample lender, " + count(N) + " applicants · tolerance " + st.tol + "% · looking at " + DIMS[st.dim].name.toLowerCase() + ", " + OUT[st.out].short,
      "Result: " + A.flags.filter(function (f) { return f.x.s === "red"; }).length + " red and " + A.flags.filter(function (f) { return f.x.s === "amber"; }).length + " amber gaps after credit risk" + (top ? " · biggest: " + top.r.name + ", " + OUT[top.o].short + " " + sp(top.x.gapAdj) : "") + " · " + A.explained.length + " raw gaps explained by risk"];
  }
  calc();
  var holder = $("#fom-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "fair-outcomes", toolName: "Fair Outcomes Monitor", lines: lines, link: link,
    linkNote: "The link in your message reopens the monitor with your exact view and tolerance. Nothing is stored." });
  window.__fom = { assess: assess, measure: measure, CELLS: CELLS, st: st, gapsPayload: gapsPayload, hasPct: hasPct, ALL: ALL };
})();
