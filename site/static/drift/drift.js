// Model Drift Monitor: a credit scorecard built on a development sample, then watched for 12 months of new applicants.
// Three kinds of change can creep in from month 4: a different mix of applicants (population drift), defaults rising
// across the board (the economy), and a new risk the model can't see (concept drift). The monitor tracks the population
// stability index (PSI), Gini and actual-vs-expected bad rate, with traffic lights and a recommended action.
// Runs entirely in the browser, no AI.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var N0 = 10000, N = 4000, MONTHS = 12, LOAN = 8000, LGD = 0.6, APPROVE = 0.6;
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var PRESETS = { steady: [0, 0, 0], channel: [80, 0, 0], downturn: [0, 0, 70], debt: [10, 80, 20] };
  var CHARS = [["hist", "Length of credit history"], ["util", "Card utilisation"], ["inc", "Income stability"], ["chan", "Application channel"]];
  var st = { seed: 23, cur: "$", scen: "channel", shift: 80, decay: 0, rise: 0, month: 12 }, used = false, talkBox = null, last = null, BASE = null;

  /* ---------- formats ---------- */
  function money(v) { var a = Math.abs(v), s = v < 0 ? "−" : "", c = st.cur;
    if (a >= 1e6) return s + c + (a / 1e6).toFixed(2) + "m"; if (a >= 1e4) return s + c + Math.round(a / 1e3) + "k"; return s + c + Math.round(a).toLocaleString("en-GB"); }
  function pc(v, dp) { return (v * 100).toFixed(dp == null ? 1 : dp) + "%"; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ramp(t) { return clamp((t - 3) / 6, 0, 1); }  // nothing changes until month 3; the change is complete by month 9

  /* ---------- the applicants ---------- */
  // the random draws are made once per sample, so moving a slider changes the world, not the dice
  function draws(seed) {
    var r = rng(seed), make = function (n) { var a = []; for (var i = 0; i < n; i++) a.push([gauss(r), gauss(r), gauss(r), gauss(r), gauss(r), r()]); return a; };
    var out = { dev: make(N0), months: [] }; for (var m = 0; m < MONTHS; m++) out.months.push(make(N)); return out;
  }
  // s = shift in who applies, d = new risk the model can't see, u = defaults rising across the board (each 0 to 1)
  function cohort(D, s, d, u) {
    var a = 0.85 * d, k = Math.sqrt(1 - a * a);
    return D.map(function (x) {
      var partner = x[5] < 0.15 + 0.45 * s, z = x[0] - (partner ? 0.5 : 0);
      var hist = 0.6 * z + 0.8 * x[1] - (partner ? 0.6 : 0), util = -0.55 * z + 0.835 * x[2], inc = 0.5 * z + 0.866 * x[3];
      var q = k * z + a * x[4], pd = 1 / (1 + Math.exp(2.75 + 1.1 * q - 0.9 * u));
      var score = Math.round(clamp(600 + 40 * (0.45 * hist - 0.4 * util + 0.35 * inc) - 12 * (partner ? 1 : 0), 300, 900));
      return { hist: hist, util: util, inc: inc, chan: partner ? 1 : 0, pd: pd, score: score };
    });
  }

  /* ---------- the monitoring statistics ---------- */
  function quantiles(vals, n) { var s = vals.slice().sort(function (a, b) { return a - b; }), q = []; for (var i = 1; i < n; i++) q.push(s[Math.floor(i * s.length / n)]); return q; }
  function binOf(v, cuts) { var b = 0; while (b < cuts.length && v >= cuts[b]) b++; return b; }
  function shares(rows, f, cuts, nb) { var c = new Array(nb).fill(0); rows.forEach(function (p) { c[binOf(f(p), cuts)]++; }); return c.map(function (x) { return x / rows.length; }); }
  function psi(e, a) { var t = 0; for (var i = 0; i < e.length; i++) { var ei = Math.max(e[i], 1e-4), ai = Math.max(a[i], 1e-4); t += (ai - ei) * Math.log(ai / ei); } return t; }
  function gini(rows) { // expected outcomes: each applicant is pd "bad" and 1 - pd "good"; Gini = 2 x AUC - 1
    var by = {}; rows.forEach(function (p) { var g = by[p.score] || (by[p.score] = [0, 0]); g[0] += 1 - p.pd; g[1] += p.pd; });
    var keys = Object.keys(by).map(Number).sort(function (a, b) { return a - b; }), B = 0, G = 0, auc = 0;
    keys.forEach(function (k) { var g = by[k]; auc += g[0] * (B + 0.5 * g[1]); B += g[1]; G += g[0]; });
    return 2 * auc / (G * B) - 1;
  }
  function light(kind, v) {
    if (kind === "psi") return v < 0.1 ? "g" : v < 0.25 ? "a" : "r";
    if (kind === "gini") return v < 0.05 ? "g" : v < 0.1 ? "a" : "r";            // drop in Gini, in points / 100
    var x = Math.abs(Math.log(v)); return x < Math.log(1.2) ? "g" : x < Math.log(1.5) ? "a" : "r";  // actual / expected
  }
  var WORD = { g: "green", a: "amber", r: "red" };

  function run() {
    if (!BASE || BASE.seed !== st.seed) { BASE = draws(st.seed); BASE.seed = st.seed; }
    var s = st.shift / 100, d = st.decay / 100, u = st.rise / 100;
    var dev = cohort(BASE.dev, 0, 0, 0);
    var bandCuts = quantiles(dev.map(function (p) { return p.score; }), 10), nb = 10;
    var devShare = shares(dev, function (p) { return p.score; }, bandCuts, nb);
    var bandPd = new Array(nb).fill(0), bandN = new Array(nb).fill(0);
    dev.forEach(function (p) { var b = binOf(p.score, bandCuts); bandPd[b] += p.pd; bandN[b]++; });
    bandPd = bandPd.map(function (x, i) { return bandN[i] ? x / bandN[i] : 0; });
    var cut = quantiles(dev.map(function (p) { return p.score; }), 100)[Math.round((1 - APPROVE) * 100) - 1];
    var charCuts = CHARS.map(function (c) { return c[0] === "chan" ? [0.5] : quantiles(dev.map(function (p) { return p[c[0]]; }), 5); });
    var charDev = CHARS.map(function (c, j) { return shares(dev, function (p) { return p[c[0]]; }, charCuts[j], charCuts[j].length + 1); });
    var g0 = gini(dev), devBad = dev.reduce(function (t, p) { return t + p.pd; }, 0) / N0;
    var months = [];
    for (var m = 1; m <= MONTHS; m++) {
      var w = ramp(m), rows = cohort(BASE.months[m - 1], s * w, d * w, u * w);
      var sh = shares(rows, function (p) { return p.score; }, bandCuts, nb);
      var exp = 0, act = 0, eA = 0, aA = 0, nA = 0, bandAct = new Array(nb).fill(0), bandCnt = new Array(nb).fill(0);
      rows.forEach(function (p) { var b = binOf(p.score, bandCuts); exp += bandPd[b]; act += p.pd; bandAct[b] += p.pd; bandCnt[b]++;
        if (p.score >= cut) { eA += bandPd[b]; aA += p.pd; nA++; } });
      var gm = gini(rows);
      months.push({ m: m, share: sh, psi: psi(devShare, sh), gini: gm, drop: g0 - gm, exp: exp / N, act: act / N, ae: act / exp,
        bandAct: bandAct.map(function (x, i) { return bandCnt[i] ? x / bandCnt[i] : null; }), approved: nA,
        extraLoss: (aA - eA) * LOAN * LGD, expLoss: eA * LOAN * LGD, chan: rows.filter(function (p) { return p.chan; }).length / N,
        csi: CHARS.map(function (c, j) { return psi(charDev[j], shares(rows, function (p) { return p[c[0]]; }, charCuts[j], charCuts[j].length + 1)); }) });
    }
    months.forEach(function (x) { x.l = { psi: light("psi", x.psi), gini: light("gini", x.drop), ae: light("ae", x.ae) }; });
    return { dev: { share: devShare, gini: g0, bad: devBad, bandPd: bandPd, cuts: bandCuts, cut: cut }, months: months };
  }
  function action(x) {
    if (x.l.gini === "r") return ["r", "Rebuild", "The model no longer ranks good and bad applicants apart well enough. Recalibrating won't fix that: it needs new data and a rebuild."];
    if (x.l.gini === "a") return ["a", "Plan a rebuild", "The model's power is slipping. Start gathering data for a rebuild, and look for the risk it can't see."];
    if (x.l.ae !== "g") return [x.l.ae, "Recalibrate", "The model still ranks applicants in the right order, but its bad-rate predictions are " + (x.ae > 1 ? "too low" : "too high") + ". Re-fit the score-to-probability mapping and review the cut-off."];
    if (x.l.psi !== "g") return [x.l.psi, "Investigate the new mix", "Different applicants are coming in, but the model still ranks and predicts well for them. Check the new segment's outcomes as they mature."];
    return ["g", "Keep monitoring", "Stable mix, steady power, predictions on target."];
  }

  /* ---------- charts ---------- */
  var W = 560, H = 220, L = 46, R = 14, Tp = 12, Bm = 30;
  function X(m) { return L + (m - 1) / (MONTHS - 1) * (W - L - R); }
  function frame(label) { return '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + label + '">'; }
  function monthAxis() { var t = ""; for (var m = 1; m <= MONTHS; m++) t += '<text x="' + X(m).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle"' + (m === st.month ? ' class="dr-on"' : "") + ">" + m + "</text>"; return t + '<text x="' + (W - R) + '" y="' + (H - 1) + '" text-anchor="end">month after launch →</text>'; }
  function bands(Y, cuts, top) { // green / amber / red zones (cuts ascending in data units; "top" = worst at top)
    var ys = [Y(0)].concat(cuts.map(Y)).concat([Y(top)]), cls = ["dr-zg", "dr-za", "dr-zr"], t = "";
    for (var i = 0; i < 3; i++) t += '<rect x="' + L + '" width="' + (W - L - R) + '" y="' + Math.min(ys[i], ys[i + 1]).toFixed(1) + '" height="' + Math.abs(ys[i] - ys[i + 1]).toFixed(1) + '" class="' + cls[i] + '"/>';
    return t;
  }
  function line(pts, cls) { return '<path d="' + pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ") + '" class="' + cls + '"/>'; }
  function cursor() { var x = X(st.month); return '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + Tp + '" y2="' + (H - Bm) + '" class="dr-cur"/>'; }
  function psiChart(res) {
    var ymax = Math.max(0.4, Math.ceil(Math.max.apply(null, res.months.map(function (x) { return x.psi; })) * 10 + 0.5) / 10);
    var Y = function (v) { return Tp + (H - Tp - Bm) * (1 - Math.min(v, ymax) / ymax); };
    var svg = frame("Population stability index by month, with green, amber and red zones") + bands(Y, [0.1, 0.25], ymax);
    var step = ymax > 1 ? 0.5 : ymax > 0.6 ? 0.2 : 0.1;
    for (var v = 0; v <= ymax + 1e-9; v += step) svg += '<text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + v.toFixed(2) + "</text>";
    svg += monthAxis() + cursor() + line(res.months.map(function (x) { return [X(x.m), Y(x.psi)]; }), "dr-line");
    res.months.forEach(function (x) { svg += '<circle cx="' + X(x.m).toFixed(1) + '" cy="' + Y(x.psi).toFixed(1) + '" r="' + (x.m === st.month ? 6 : 4) + '" class="dr-pt dr-' + x.l.psi + '"><title>Month ' + x.m + ": PSI " + x.psi.toFixed(3) + "</title></circle>"; });
    $("#dr-psi").innerHTML = svg + "</svg>";
  }
  function giniChart(res) {
    var g0 = res.dev.gini, lo = Math.max(0, Math.floor((Math.min.apply(null, res.months.map(function (x) { return x.gini; }).concat([g0 - 0.15])) - 0.02) * 20) / 20), hi = Math.ceil((g0 + 0.04) * 20) / 20;
    var Y = function (v) { return Tp + (H - Tp - Bm) * (1 - (v - lo) / (hi - lo)); };
    var svg = frame("Gini by month against the development Gini, with green, amber and red zones");
    // zones: within 5 points of development = green, 5 to 10 = amber, more = red
    svg += '<rect x="' + L + '" width="' + (W - L - R) + '" y="' + Y(hi).toFixed(1) + '" height="' + (Y(g0 - 0.05) - Y(hi)).toFixed(1) + '" class="dr-zg"/>';
    svg += '<rect x="' + L + '" width="' + (W - L - R) + '" y="' + Y(g0 - 0.05).toFixed(1) + '" height="' + (Y(g0 - 0.1) - Y(g0 - 0.05)).toFixed(1) + '" class="dr-za"/>';
    svg += '<rect x="' + L + '" width="' + (W - L - R) + '" y="' + Y(g0 - 0.1).toFixed(1) + '" height="' + (Y(lo) - Y(g0 - 0.1)).toFixed(1) + '" class="dr-zr"/>';
    for (var v = lo; v <= hi + 1e-9; v += 0.05) svg += '<text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + Math.round(v * 100) + "</text>";
    svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g0).toFixed(1) + '" y2="' + Y(g0).toFixed(1) + '" class="dr-ref"/><text x="' + (L + 6) + '" y="' + (Tp + 11) + '" class="dr-reft">dashed line: ' + Math.round(g0 * 100) + " at development</text>";
    svg += monthAxis() + cursor() + line(res.months.map(function (x) { return [X(x.m), Y(x.gini)]; }), "dr-line");
    res.months.forEach(function (x) { svg += '<circle cx="' + X(x.m).toFixed(1) + '" cy="' + Y(x.gini).toFixed(1) + '" r="' + (x.m === st.month ? 6 : 4) + '" class="dr-pt dr-' + x.l.gini + '"><title>Month ' + x.m + ": Gini " + (x.gini * 100).toFixed(1) + "</title></circle>"; });
    $("#dr-gini").innerHTML = svg + "</svg>";
  }
  function aeChart(res) {
    var ymax = Math.ceil(Math.max.apply(null, res.months.map(function (x) { return Math.max(x.act, x.exp); }).concat([0.1])) * 50 + 0.5) / 50;
    var Y = function (v) { return Tp + (H - Tp - Bm) * (1 - v / ymax); };
    var svg = frame("Actual against expected bad rate by month");
    for (var v = 0; v <= ymax + 1e-9; v += ymax > 0.2 ? 0.05 : 0.02) svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + pc(v, 0) + "</text>";
    svg += monthAxis() + cursor();
    svg += line(res.months.map(function (x) { return [X(x.m), Y(x.exp)]; }), "dr-exp") + line(res.months.map(function (x) { return [X(x.m), Y(x.act)]; }), "dr-act");
    res.months.forEach(function (x) { svg += '<circle cx="' + X(x.m).toFixed(1) + '" cy="' + Y(x.act).toFixed(1) + '" r="' + (x.m === st.month ? 6 : 4) + '" class="dr-pt dr-' + x.l.ae + '"><title>Month ' + x.m + ": actual " + pc(x.act) + ", expected " + pc(x.exp) + "</title></circle>"; });
    $("#dr-ae").innerHTML = svg + "</svg>";
  }
  function mixChart(res, x) {
    var nb = 10, ymax = Math.ceil(Math.max.apply(null, x.share.concat(res.dev.share)) * 20 + 0.5) / 20, gw = (W - L - R) / nb, bw = gw * 0.36;
    var Y = function (v) { return Tp + (H - Tp - Bm) * (1 - v / ymax); };
    var svg = frame("Share of applicants in each score band: development sample against month " + x.m);
    for (var v = 0; v <= ymax + 1e-9; v += 0.05) svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + pc(v, 0) + "</text>";
    for (var b = 0; b < nb; b++) {
      var cx = L + gw * b + gw / 2;
      [[res.dev.share[b], "dr-bd", -1], [x.share[b], "dr-bm", 1]].forEach(function (q) { var y = Y(q[0]);
        svg += '<rect x="' + (cx + (q[2] < 0 ? -bw - 1 : 1)).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (Y(0) - y).toFixed(1) + '" rx="2" class="' + q[1] + '"><title>' + pc(q[0]) + "</title></rect>"; });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + (b + 1) + "</text>";
    }
    svg += '<text x="' + L + '" y="' + (H - 1) + '">riskiest</text><text x="' + (W - R) + '" y="' + (H - 1) + '" text-anchor="end">safest · score band →</text>';
    $("#dr-mix").innerHTML = svg + "</svg>";
  }
  function bandTable(res, x) {
    var cuts = res.dev.cuts, t = "<thead><tr><th>Score band</th><th>Scores</th><th>Development</th><th>Month " + x.m + "</th><th>Adds to PSI</th><th>Expected bad rate</th><th>Actual bad rate</th></tr></thead><tbody>";
    for (var b = 0; b < 10; b++) {
      var e = Math.max(res.dev.share[b], 1e-4), a = Math.max(x.share[b], 1e-4), c = (a - e) * Math.log(a / e), lo = b ? cuts[b - 1] : 300, hi = b < 9 ? cuts[b] - 1 : 900;
      var ab = x.bandAct[b], off = ab != null && res.dev.bandPd[b] ? ab / res.dev.bandPd[b] : 1;
      t += "<tr><td>" + (b + 1) + (b === 0 ? " (riskiest)" : b === 9 ? " (safest)" : "") + "</td><td>" + lo + "–" + hi + "</td><td>" + pc(res.dev.share[b]) + "</td><td>" + pc(x.share[b]) + '</td><td class="' + (c >= 0.025 ? "dr-hot" : "") + '">' + c.toFixed(3) + "</td><td>" + pc(res.dev.bandPd[b]) + '</td><td class="' + (Math.abs(Math.log(off)) >= Math.log(1.2) ? "dr-hot" : "") + '">' + (ab == null ? "—" : pc(ab)) + "</td></tr>";
    }
    t += '<tr class="dr-tot"><td colspan="4">Total</td><td>' + x.psi.toFixed(3) + "</td><td>" + pc(x.exp) + "</td><td>" + pc(x.act) + "</td></tr>";
    $("#dr-bands").innerHTML = t + "</tbody>";
  }
  function csiBars(x) {
    var mx = Math.max(0.3, Math.max.apply(null, x.csi) * 1.1);
    $("#dr-csi").innerHTML = CHARS.map(function (c, j) { var v = x.csi[j], l = light("psi", v);
      return '<div class="dr-csi-row"><span>' + c[1] + '</span><span class="dr-track"><i class="dr-f' + l + '" style="width:' + Math.max(0.6, v / mx * 100).toFixed(1) + '%"></i><em style="left:' + (0.1 / mx * 100).toFixed(1) + '%"></em><em style="left:' + (0.25 / mx * 100).toFixed(1) + '%"></em></span><b class="dr-t' + l + '">' + v.toFixed(3) + "</b></div>"; }).join("");
  }

  /* ---------- the page ---------- */
  function calc() {
    ["shift", "decay", "rise"].forEach(function (k) { $("#dr-" + k + "-v").textContent = st[k] + "%"; });
    $("#dr-m-v").textContent = "Month " + st.month;
    var res = run(), x = res.months[st.month - 1], act = action(x);
    psiChart(res); giniChart(res); aeChart(res); mixChart(res, x); bandTable(res, x); csiBars(x);
    var lab = function (id, txt, l) { var b = $("#" + id); b.textContent = txt; b.parentNode.className = "dr-k dr-k" + l; };
    lab("dr-kpsi", x.psi.toFixed(3), x.l.psi); $("#dr-kpsi-em").textContent = WORD[x.l.psi] + " · under 0.10 is stable, 0.25+ is a major shift";
    lab("dr-kgini", Math.round(x.gini * 100) + "", x.l.gini); $("#dr-kgini-em").textContent = WORD[x.l.gini] + " · " + Math.round(res.dev.gini * 100) + " at development (" + (x.drop >= 0 ? "−" : "+") + Math.abs(x.drop * 100).toFixed(1) + " points)";
    lab("dr-kae", pc(x.act) + " vs " + pc(x.exp), x.l.ae); $("#dr-kae-em").textContent = WORD[x.l.ae] + " · actual is " + (x.ae >= 1 ? pc(x.ae - 1, 0) + " above" : pc(1 - x.ae, 0) + " below") + " expected";
    var cum = res.months.slice(0, st.month).reduce(function (t, y) { return t + y.extraLoss; }, 0), year = res.months.reduce(function (t, y) { return t + y.extraLoss; }, 0);
    var kl = $("#dr-kloss"); kl.textContent = (cum >= 0 ? "" : "−") + money(Math.abs(cum)); kl.parentNode.className = "dr-k " + (cum > 0 ? "dr-kr" : "dr-kg");
    $("#dr-kloss-em").textContent = (cum >= 0 ? "more" : "less") + " than forecast on approved loans, months 1–" + st.month;
    var ab = $("#dr-action"); ab.className = "dr-action dr-k" + act[0]; ab.innerHTML = "<span class=\"mono\">Month " + x.m + " · recommended action</span><b>" + act[1] + "</b><p>" + act[2] + "</p>";
    var first = function (k) { for (var i = 0; i < res.months.length; i++) if (res.months[i].l[k] !== "g") return res.months[i]; return null; };
    var fp = first("psi"), fg = first("gini"), fa = first("ae");
    var bits = [];
    if (fp) bits.push("the mix (PSI) turned " + WORD[fp.l.psi] + " in month " + fp.m);
    if (fa) bits.push("predictions (actual vs expected) in month " + fa.m);
    if (fg) bits.push("power (Gini) in month " + fg.m);
    var story = bits.length ? "Something changed from month 4. The first warnings: " + bits.join(", ") + "." : "Nothing has changed enough to trip a light in 12 months: the model is doing its job.";
    var topChar = x.csi.indexOf(Math.max.apply(null, x.csi));
    if (x.l.psi !== "g") story += " In month " + x.m + ", the biggest shift is in " + CHARS[topChar][1].toLowerCase() + (CHARS[topChar][0] === "chan" ? " (" + pc(x.chan, 0) + " now apply through the partner channel, against 15% at development)" : "") + ".";
    if (fp && !fg && x.l.gini === "g") story += " The mix moved but the model still ranks well: PSI tells you to look, not to rebuild.";
    if (fg) story += " Gini fell because outcomes now depend on something the model's inputs don't show; PSI alone would have missed it" + (fp && fp.m <= fg.m ? " or blamed the mix" : "") + ".";
    var yearExp = res.months.reduce(function (t, y) { return t + y.expLoss; }, 0);
    if (Math.abs(year) >= 0.05 * yearExp) story += " Over the year, losses on approved loans run " + money(Math.abs(year)) + (year > 0 ? " above" : " below") + " what the model forecast (" + pc(Math.abs(year) / yearExp, 0) + (year > 0 ? " more" : " less") + ").";
    $("#dr-story").textContent = story;
    last = { res: res, x: x, act: act, cum: cum, year: year };
    if (talkBox) talkBox.akRefresh();
  }
  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === v)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-model-drift-monitor-use"); } }
  function setPreset(p) { st.scen = p; var v = PRESETS[p]; st.shift = v[0]; st.decay = v[1]; st.rise = v[2]; ["shift", "decay", "rise"].forEach(function (k) { $("#dr-" + k).value = st[k]; }); mark("#dr-scen", "s", p); }
  Array.prototype.forEach.call(document.querySelectorAll("#dr-scen .roi-c"), function (x) { x.addEventListener("click", function () { if (!PRESETS[x.dataset.s]) return; setPreset(x.dataset.s); touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#dr-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#dr-cur", "c", st.cur); calc(); }); });
  ["shift", "decay", "rise"].forEach(function (k) { $("#dr-" + k).addEventListener("input", function (e) { st[k] = Number(e.target.value); st.scen = "custom"; mark("#dr-scen", "s", "custom");
    Object.keys(PRESETS).forEach(function (p) { if (PRESETS[p][0] === st.shift && PRESETS[p][1] === st.decay && PRESETS[p][2] === st.rise) { st.scen = p; mark("#dr-scen", "s", p); } }); touch(); calc(); }); });
  $("#dr-m").addEventListener("input", function (e) { st.month = Number(e.target.value); touch(); calc(); });
  $("#dr-new").addEventListener("click", function () { st.seed = 1 + Math.floor(Math.random() * 9999); touch(); calc(); });

  // settings from a shared link (?s=seed&p=80,0,0&m=12&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search), n = parseInt(q.get("s"), 10);
    if (n > 0 && n < 100000) st.seed = n;
    var p = (q.get("p") || "").split(",").map(Number);
    if (p.length === 3 && p.every(function (v) { return v >= 0 && v <= 100 && v % 5 === 0; })) {
      st.shift = p[0]; st.decay = p[1]; st.rise = p[2]; st.scen = "custom";
      Object.keys(PRESETS).forEach(function (k) { if (PRESETS[k].join() === p.join()) st.scen = k; });
      ["shift", "decay", "rise"].forEach(function (k) { $("#dr-" + k).value = st[k]; }); mark("#dr-scen", "s", st.scen);
    }
    n = parseInt(q.get("m"), 10); if (n >= 1 && n <= MONTHS) { st.month = n; $("#dr-m").value = n; }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#dr-cur", "c", k); } });
  })();
  function link() { return location.origin + location.pathname + "?s=" + st.seed + "&p=" + [st.shift, st.decay, st.rise].join(",") + "&m=" + st.month + "&k=" + CODES[st.cur]; }
  function lines() {
    var L = last, x = L.x;
    return ["Scenario: " + ({ steady: "steady", channel: "new partner channel", downturn: "downturn", debt: "new kind of debt", custom: "my own mix" })[st.scen] + " · shift in applicants " + st.shift + "% · new hidden risk " + st.decay + "% · defaults rising " + st.rise + "%",
      "Month " + x.m + ": PSI " + x.psi.toFixed(3) + " (" + WORD[x.l.psi] + "), Gini " + Math.round(x.gini * 100) + " vs " + Math.round(L.res.dev.gini * 100) + " (" + WORD[x.l.gini] + "), bad rate " + pc(x.act) + " vs " + pc(x.exp) + " expected (" + WORD[x.l.ae] + ") · action: " + L.act[1]];
  }
  calc();
  var holder = $("#dr-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "model-drift", toolName: "Model Drift Monitor", lines: lines, link: link,
    linkNote: "The link in your message reopens the monitor with your exact sample and settings. Nothing is stored." });
  window.__drift = { run: run, action: action, psi: psi, gini: gini, light: light, st: st, last: function () { return last; } };
})();
