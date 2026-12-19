// Stress Test Sandbox: choose an economic scenario and follow a sample bank for 12 quarters: defaults, expected credit
// losses (IFRS 9 stages) and the capital ratio, with management actions and a reverse stress test. Browser only, no AI.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var Q = 12, BOOK = 10000, MINR = 0.045, BUF = 0.07, TAX = 0.25, PAYOUT = 0.4, CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  // pd: defaults a year today · lgd: loss if it defaults · rw: risk weight · inc: income a year after running costs, before credit losses
  // bu/br: how strongly defaults react to unemployment and rates (log-odds per point) · h: extra loss per unit fall in house prices
  // s2: share of loans already in stage 2 · life: average remaining years · k: how fast risk weights follow defaults
  var P = [
    { id: "mort", name: "Mortgages", pd: 0.008, lgd: null, rw: 0.35, inc: 0.009, bu: 0.13, br: 0.07, s2: 0.08, life: 8, k: 0.25 },
    { id: "pers", name: "Personal loans", pd: 0.035, lgd: 0.65, rw: 0.75, inc: 0.050, bu: 0.12, br: 0.05, s2: 0.10, life: 2.5, k: 0.2, un: true },
    { id: "card", name: "Credit cards", pd: 0.040, lgd: 0.75, rw: 0.75, inc: 0.075, bu: 0.13, br: 0.03, s2: 0.12, life: 3, k: 0.2, un: true },
    { id: "sme", name: "Small business", pd: 0.028, lgd: 0.42, rw: 0.85, inc: 0.026, bu: 0.12, br: 0.07, s2: 0.12, life: 3, k: 0.25, h: 0.3 },
    { id: "corp", name: "Large companies", pd: 0.010, lgd: 0.40, rw: 0.90, inc: 0.014, bu: 0.14, br: 0.06, s2: 0.08, life: 3, k: 0.25, h: 0.15 }];
  var MIX = { home: [0.78, 0.05, 0.04, 0.08, 0.05], bal: [0.50, 0.12, 0.08, 0.18, 0.12], cons: [0.12, 0.42, 0.32, 0.10, 0.04] };
  var MIXN = { home: "home-loan bank", bal: "balanced bank", cons: "consumer lender" };
  var SC = { base: [0, 0, 0], adv: [3, 15, 1.5], sev: [6, 30, 3] }, SCN = { base: "baseline", adv: "adverse", sev: "severe", own: "your own" };
  var LTV = [[0.50, 0.35], [0.65, 0.25], [0.80, 0.25], [0.92, 0.15]];
  var st = { mix: "bal", sc: "adv", u: 3, h: 15, r: 1.5, cet: 13, div: false, slow: false, raise: false, cur: "$" }, used = false, talkBox = null, last = null;

  function money(m) { var a = Math.abs(m), s = m < 0 ? "−" : ""; return s + st.cur + (a >= 1000 ? (a / 1000).toFixed(2) + "bn" : a >= 100 ? Math.round(a) + "m" : a.toFixed(1) + "m"); }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 1 : d) + "%"; }
  function pp(v) { return Math.abs(v) < 0.0005 ? "0.0" : (v < 0 ? "−" : "+") + Math.abs(v * 100).toFixed(1); }

  /* ---------- the model ---------- */
  function shapeU(q) { return q <= 6 ? q / 6 : 1 - 0.55 * (q - 6) / 6; }        // unemployment peaks in quarter 6, then part-recovers
  function shapeH(q) { return q <= 7 ? q / 7 : 1 - 0.2 * (q - 7) / 5; }         // house prices bottom out in quarter 7
  function shapeR(q) { return q <= 3 ? q / 3 : q <= 6 ? 1 : 1 - 0.5 * (q - 6) / 6; } // rates move first, then ease
  function path(s, q) { return { u: s.u * shapeU(q), h: s.h / 100 * shapeH(q), r: s.r * shapeR(q) }; }
  function pdAt(p, e) { var z = Math.log(p.pd / (1 - p.pd)) + p.bu * e.u + p.br * e.r; return 1 / (1 + Math.exp(-z)); }
  function lgdAt(p, e) {
    if (p.lgd == null) return 0.03 + LTV.reduce(function (a, b) { return a + b[1] * Math.max(0, 1 - (1 - e.h) * 0.85 / b[0]); }, 0); // forced sale at 15% below market
    return Math.min(0.95, p.lgd * (p.un ? 1 + 0.02 * e.u : 1) + (p.h || 0) * e.h);
  }
  function stages(p, pd) { // stage 2 grows as defaults rise; stage 2 loans are 8 times as likely to default as stage 1
    var s2 = Math.min(0.6, p.s2 * Math.pow(pd / p.pd, 0.8)), pd1 = pd / (1 - s2 + 8 * s2);
    return { s2: s2, pd1: pd1, pd2: Math.min(0.9, 8 * pd1) };
  }
  // s: {u, h, r, cet, mix} · act: {div, slow, raise}
  function project(s, act) {
    var mix = MIX[s.mix], ports = P.map(function (p, i) {
      var qd = BOOK * mix[i] * (1 - Math.pow(1 - p.pd, 0.25));
      return { p: p, E0: BOOK * mix[i], stock: [qd, qd, qd, qd], ecl: 0, q: [] };
    });
    function alw(x, e, E) {
      var pd = pdAt(x.p, e), l = lgdAt(x.p, e), g = stages(x.p, pd), d = x.stock.reduce(function (a, b) { return a + b; }, 0);
      var e1 = E * (1 - g.s2) * g.pd1 * l, e2 = E * g.s2 * (1 - Math.pow(1 - g.pd2, x.p.life)) * l, e3 = d * l;
      return { E: E, pd: pd, lgd: l, s2: g.s2, d: d, e1: e1, e2: e2, e3: e3, ecl: e1 + e2 + e3, rwa: E * x.p.rw * Math.pow(pd / x.p.pd, x.p.k) + d * (1 - l) };
    }
    var e0 = path(s, 0), out = [], cap, rwa0 = 0;
    ports.forEach(function (x) { var a = alw(x, e0, x.E0); x.ecl = a.ecl; x.q[0] = a; rwa0 += a.rwa; });
    cap = s.cet / 100 * rwa0;
    out[0] = { q: 0, cap: cap, rwa: rwa0, ratio: cap / rwa0, inc: 0, loss: 0, tax: 0, div: 0, raised: 0, e: e0, ecl: ports.reduce(function (a, x) { return a + x.ecl; }, 0) };
    var capRaise = 0.01 * rwa0;
    for (var q = 1; q <= Q; q++) {
      var e = path(s, q), inc = 0, loss = 0, rwa = 0, ecl = 0, f = act && act.slow && q >= 3 ? Math.pow(0.98, q - 2) : 1;
      ports.forEach(function (x) {
        var E = x.E0 * f, pd = pdAt(x.p, e), old = x.stock.shift(), l = lgdAt(x.p, e);
        x.stock.push(E * (1 - Math.pow(1 - pd, 0.25)));         // new defaults; written off after four quarters
        var a = alw(x, e, E), charge = a.ecl - x.ecl + old * l;  // charge = build-up in the allowance + write-offs
        x.ecl = a.ecl; a.charge = charge; x.q[q] = a;
        inc += E * x.p.inc / 4 * Math.max(0, 1 - 0.04 * e.u); loss += charge; rwa += a.rwa; ecl += a.ecl;
      });
      var pbt = inc - loss, tax = pbt > 0 ? pbt * TAX : 0, pat = pbt - tax, prev = out[q - 1];
      var div = pat > 0 && !(act && act.div && prev.ratio < 0.11) ? pat * PAYOUT : 0, raised = act && act.raise && q === 5 ? capRaise : 0;
      cap += pat - div + raised;
      out[q] = { q: q, cap: cap, rwa: rwa, ratio: cap / rwa, inc: inc, loss: loss, tax: tax, div: div, raised: raised, e: e, ecl: ecl };
    }
    var low = out.reduce(function (a, o) { return o.ratio < a.ratio ? o : a; }, out[0]), peak = out.reduce(function (a, o) { return o.ecl > a.ecl ? o : a; }, out[0]);
    return { out: out, ports: ports, low: low, peak: peak, loss: out.reduce(function (a, o) { return a + o.loss; }, 0) };
  }
  function anyAct() { return st.div || st.slow || st.raise; }
  function settings(m) { m = m == null ? 1 : m; return { u: st.u * m, h: Math.min(95, st.h * m), r: st.r * m, cet: st.cet, mix: st.mix }; }
  function reverse(act) { // how much harsher (or milder) than the chosen scenario before the low point touches 7%?
    if (!st.u && !st.h && !st.r) return null;
    var f = function (m) { return project(settings(m), act).low.ratio; }, lo = 0, hi = 4;
    if (f(0) < BUF) return { m: 0 }; if (f(hi) >= BUF) return { m: null };
    for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (f(mid) >= BUF) lo = mid; else hi = mid; }
    return { m: lo };
  }
  function bridge(R) { // from today's ratio to the low point, in percentage points of risk-weighted assets; the parts add up exactly
    var o = R.out, L = R.low, R0 = o[0].rwa, s = { inc: 0, loss: 0, td: 0, raised: 0 };
    for (var q = 1; q <= L.q; q++) { s.inc += o[q].inc; s.loss += o[q].loss; s.td += o[q].tax + o[q].div; s.raised += o[q].raised; }
    var b = [["Today", o[0].ratio, "t"], ["Income", s.inc / R0], ["Credit losses", -s.loss / R0], ["Tax, dividends", -s.td / R0]];
    if (s.raised) b.push(["New capital", s.raised / R0]);
    b.push(["Risk weights", L.cap / L.rwa - L.cap / R0]); b.push(["Lowest", L.ratio, "t"]);
    return b;
  }

  /* ---------- charts ---------- */
  function narrow() { return window.innerWidth < 640; }
  function frame(label, H) { var W = narrow() ? 360 : 560; return { W: W, H: H, open: '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + label + '">' }; }
  function econChart(R) {
    var rows = [["Unemployment, points above today", "u", 8, function (v) { return "+" + v.toFixed(1); }], ["House prices, change from today", "h", 0.4, function (v) { return (v > 0.0005 ? "−" : "") + (v * 100).toFixed(0) + "%"; }], ["Interest rates, points from today", "r", 5, function (v) { return (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1); }]];
    var F = frame("The scenario by quarter", 250), l = 12, rr = 50, svg = F.open, ph = 44;
    rows.forEach(function (r, i) {
      var top = 20 + i * 74, neg = r[1] === "r" && st.r < 0, flip = r[1] === "h" || neg, X = function (q) { return l + q / Q * (F.W - l - rr); }, Y = function (v) { return flip ? top + 4 + Math.abs(v) / r[2] * ph : top + 4 + ph * (1 - v / r[2]); };
      svg += '<text x="' + l + '" y="' + (top - 6) + '" class="sts-t">' + r[0] + '</text><line x1="' + l + '" x2="' + (F.W - rr) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="cs-zero"/>';
      var d = R.out.map(function (o, q) { return (q ? "L" : "M") + X(q).toFixed(1) + " " + Y(o.e[r[1]]).toFixed(1); }).join(" ");
      svg += '<path d="' + d + "L" + X(Q).toFixed(1) + " " + Y(0).toFixed(1) + "L" + X(0) + " " + Y(0).toFixed(1) + 'Z" class="sts-ar sts-' + r[1] + '"/><path d="' + d + '" class="sts-l sts-l' + r[1] + '"/>';
      var pk = R.out.reduce(function (a, o) { return Math.abs(o.e[r[1]]) > Math.abs(a.e[r[1]]) + 1e-9 ? o : a; }, R.out[0]);
      svg += '<text x="' + (F.W - rr + 6) + '" y="' + (Math.max(top + 12, Math.min(top + ph + 4, Y(pk.e[r[1]]) + 4))).toFixed(1) + '" class="sts-v">' + r[3](pk.e[r[1]]) + "</text>";
    });
    [0, 3, 6, 9, 12].forEach(function (q) { svg += '<text x="' + (l + q / Q * (F.W - l - rr)).toFixed(1) + '" y="' + (F.H - 6) + '" text-anchor="' + (q ? "middle" : "start") + '">' + (q ? "Q" + q : "today") + "</text>"; });
    $("#sts-econ").innerHTML = svg + "</svg>";
  }
  function capChart(R, A) {
    var F = frame("Capital ratio by quarter; lowest point " + pct((A || R).low.ratio) + " in quarter " + (A || R).low.q, 250), l = 40, rr = 14, tp = 14, bm = 28, all = R.out.concat(A ? A.out : []).map(function (o) { return o.ratio; });
    var mx = Math.ceil(Math.max.apply(null, all) * 100 / 2 + 0.2) * 2 / 100, mn = Math.min(0, Math.floor(Math.min.apply(null, all) * 50) / 50);
    var X = function (q) { return l + q / Q * (F.W - l - rr); }, Y = function (v) { return tp + (F.H - tp - bm) * (1 - (v - mn) / (mx - mn)); }, svg = F.open, step = mx - mn > 0.16 ? 0.04 : 0.02;
    svg += '<rect x="' + l + '" y="' + Y(BUF).toFixed(1) + '" width="' + (F.W - l - rr) + '" height="' + (Y(MINR) - Y(BUF)).toFixed(1) + '" class="sts-zb"/><rect x="' + l + '" y="' + Y(MINR).toFixed(1) + '" width="' + (F.W - l - rr) + '" height="' + (Y(mn) - Y(MINR)).toFixed(1) + '" class="sts-zm"/>';
    for (var v = mn; v <= mx + 1e-9; v += step) svg += '<line x1="' + l + '" x2="' + (F.W - rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (l - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + Math.round(v * 100) + "%</text>";
    svg += '<text x="' + (l + 6) + '" y="' + (Y(BUF) + 12).toFixed(1) + '" class="sts-zt">buffer zone, 4.5% to 7%</text><text x="' + (l + 6) + '" y="' + (Y(MINR) + 12).toFixed(1) + '" class="sts-zt2">below the 4.5% minimum</text>';
    function line(o, c) { svg += '<path d="' + o.map(function (x, q) { return (q ? "L" : "M") + X(q).toFixed(1) + " " + Y(x.ratio).toFixed(1); }).join(" ") + '" class="' + c + '"/>'; }
    line(R.out, A ? "sts-cap0" : "sts-cap"); if (A) line(A.out, "sts-cap");
    var lw = (A || R).low, left = lw.q > 9; svg += '<circle cx="' + X(lw.q).toFixed(1) + '" cy="' + Y(lw.ratio).toFixed(1) + '" r="5" class="cs-dot"/><text x="' + X(lw.q).toFixed(1) + '" y="' + (Y(lw.ratio) - 10).toFixed(1) + '" text-anchor="' + (left ? "end" : "middle") + '" class="sts-v">' + pct(lw.ratio) + "</text>";
    [0, 3, 6, 9, 12].forEach(function (q) { svg += '<text x="' + X(q).toFixed(1) + '" y="' + (F.H - 8) + '" text-anchor="' + (q === 12 ? "end" : "middle") + '">' + (q ? "Q" + q : "today") + "</text>"; });
    $("#sts-cap").innerHTML = svg + "</svg>";
  }
  function eclChart(R) {
    var F = frame("Expected credit losses by loan type, today and at the peak", 250), L0 = R.ports.map(function (x) { return [x.p.name, x.q[0], x.q[R.peak.q]]; }), mx = Math.max.apply(null, L0.map(function (r) { return Math.max(r[1].ecl, r[2].ecl); })), l = 104, rr = 58, svg = F.open, sc = (F.W - l - rr) / mx;
    L0.forEach(function (r, i) {
      var y = 10 + i * 47; svg += '<text x="0" y="' + (y + 19) + '" class="sts-t">' + r[0] + "</text>";
      [[r[1], "today"], [r[2], "peak"]].forEach(function (b, k) {
        var yy = y + k * 17, x = l; [["e1", "sts-s1"], ["e2", "sts-s2"], ["e3", "sts-s3"]].forEach(function (s) { var w = b[0][s[0]] * sc; svg += '<rect x="' + x.toFixed(1) + '" y="' + yy + '" width="' + w.toFixed(1) + '" height="14" class="' + s[1] + (k ? "" : " dim") + '"/>'; x += w; });
        svg += '<text x="' + (x + 5).toFixed(1) + '" y="' + (yy + 11) + '" class="' + (k ? "sts-v" : "") + '">' + money(b[0].ecl) + "</text>";
      });
    });
    $("#sts-ecl").innerHTML = svg + "</svg>";
  }
  function bridgeChart(R) {
    var b = bridge(R), F = frame(b.map(function (x) { return x[0] + " " + (x[2] ? pct(x[1]) : pp(x[1]) + " points"); }).join(", "), 250), l = 8, tp = 22, bm = 34, lv = [], run = 0, hi = 0, lo = 0;
    b.forEach(function (x) { if (x[2]) { lv.push([0, x[1]]); run = x[1]; } else { lv.push([run, run + x[1]]); run += x[1]; } hi = Math.max(hi, lv[lv.length - 1][0], lv[lv.length - 1][1]); lo = Math.min(lo, lv[lv.length - 1][0], lv[lv.length - 1][1]); });
    var w = (F.W - 2 * l) / b.length, Y = function (v) { return tp + (F.H - tp - bm) * (1 - (v - lo) / (hi - lo)); }, svg = F.open + '<line x1="' + l + '" x2="' + (F.W - l) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="cs-zero"/>';
    b.forEach(function (x, i) {
      var a = Math.max(lv[i][0], lv[i][1]), z = Math.min(lv[i][0], lv[i][1]), cx = l + w * (i + 0.5), words = x[0].split(" ");
      svg += '<rect x="' + (l + w * i + w * 0.12).toFixed(1) + '" y="' + Y(a).toFixed(1) + '" width="' + (w * 0.76).toFixed(1) + '" height="' + Math.max(1, Y(z) - Y(a)).toFixed(1) + '" rx="2" class="' + (x[2] ? "sts-tot" : x[1] >= 0 ? "sts-up" : "sts-dn") + '"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (Y(a) - 5).toFixed(1) + '" text-anchor="middle" class="sts-v">' + (x[2] ? pct(x[1]) : pp(x[1])) + "</text>";
      words.forEach(function (t, k) { svg += '<text x="' + cx.toFixed(1) + '" y="' + (F.H - 20 + k * 11) + '" text-anchor="middle"' + (narrow() ? ' style="font-size:8.5px"' : "") + ">" + t + "</text>"; });
    });
    $("#sts-bridge").innerHTML = svg + "</svg>";
  }
  function table(R) {
    var tb = $("#sts-table"); tb.innerHTML = "";
    function row(c, th) { var tr = document.createElement("tr"); c.forEach(function (t) { var d = document.createElement(th ? "th" : "td"); d.textContent = t; tr.appendChild(d); }); tb.appendChild(tr); }
    row(["Loans", "Size today", "Default rate a year", "Loss if it defaults", "In stage 2", "Expected losses set aside", "Charge over 3 years"], true);
    R.ports.forEach(function (x) {
      var a = x.q[0], m = function (k) { return Math.max.apply(null, x.q.map(function (o) { return o[k]; })); }, ch = x.q.slice(1).reduce(function (s, o) { return s + o.charge; }, 0);
      row([x.p.name, money(x.E0), pct(a.pd) + " → " + pct(m("pd")), pct(a.lgd, 0) + " → " + pct(m("lgd"), 0), pct(a.s2, 0) + " → " + pct(m("s2"), 0), money(a.ecl) + " → " + money(m("ecl")), money(ch)]);
    });
  }

  /* ---------- the page ---------- */
  function calc() {
    ["u", "h", "r", "cet"].forEach(function (k) { st[k] = Number($("#sts-" + k).value); });
    $("#sts-u-v").textContent = "+" + st.u.toFixed(1) + " points"; $("#sts-h-v").textContent = st.h ? "−" + st.h + "%" : "no change"; $("#sts-r-v").textContent = (st.r < 0 ? "−" : "+") + Math.abs(st.r).toFixed(1) + " points"; $("#sts-cet-v").textContent = st.cet.toFixed(1) + "%";
    st.sc = "own"; Object.keys(SC).forEach(function (k) { if (SC[k][0] === st.u && SC[k][1] === st.h && SC[k][2] === st.r) st.sc = k; }); mark("#sts-sc", "s", st.sc);
    var act = { div: st.div, slow: st.slow, raise: st.raise }, R = project(settings(), null), A = anyAct() ? project(settings(), act) : null, M = A || R, rev = reverse(A ? act : null);
    last = { R: R, A: A, M: M, rev: rev };
    econChart(M); capChart(R, A); eclChart(M); bridgeChart(M); table(M);
    var gap = (M.low.ratio - BUF) * M.low.rwa;
    $("#sts-low").textContent = pct(M.low.ratio); $("#sts-low").parentNode.className = M.low.ratio >= BUF ? "good" : "bad"; $("#sts-low-e").textContent = M.low.q ? "in quarter " + M.low.q + ", from " + pct(M.out[0].ratio) + " today" : "that's today: it only rises";
    $("#sts-loss").textContent = money(M.loss); $("#sts-loss-e").textContent = pct(M.loss / BOOK) + " of loans";
    $("#sts-ecl-k").textContent = money(M.out[0].ecl) + " → " + money(M.peak.ecl); $("#sts-ecl-e").textContent = M.peak.q ? "peak in quarter " + M.peak.q : "no rise";
    $("#sts-gap").textContent = money(Math.abs(gap)); $("#sts-gap").parentNode.className = gap >= 0 ? "good" : "bad"; $("#sts-gap-l").textContent = gap >= 0 ? "spare above the 7% line at the lowest point" : "short of the 7% line at the lowest point";
    var worst = M.ports.map(function (x) { return [x.p.name, x.q.slice(1).reduce(function (s, o) { return s + o.charge; }, 0), x.E0]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
    var name = st.sc === "own" ? "In your own scenario" : "In the " + SCN[st.sc] + " scenario", t;
    t = name + " this " + MIXN[st.mix] + "'s capital ratio " + (M.low.q ? "falls from " + pct(M.out[0].ratio) + " to a low of " + pct(M.low.ratio) + " in quarter " + M.low.q : "never falls below today's " + pct(M.out[0].ratio)) + (M.low.ratio < MINR ? ", below the 4.5% minimum." : M.low.ratio < BUF ? ", inside its buffer: payouts would be restricted." : ", above the 7% line.");
    t += " " + worst[0] + " cause the biggest share of losses: " + pct(worst[1] / M.loss, 0) + " of the total, from " + pct(worst[2] / BOOK, 0) + " of the loans.";
    if (A) t += " Your actions lift the low point by " + ((A.low.ratio - R.low.ratio) * 100).toFixed(1) + " points.";
    $("#sts-story").textContent = t;
    var rt; if (!rev) rt = "Pick a scenario with some stress in it to see how far it is from the 7% line."; else if (rev.m === null) rt = "Even four times this scenario would leave the ratio above 7%."; else if (rev.m === 0) rt = "The ratio would be under 7% even with no stress at all.";
    else rt = "The ratio touches 7% at " + rev.m.toFixed(2) + " times this scenario: unemployment +" + (st.u * rev.m).toFixed(1) + " points, house prices −" + Math.min(95, st.h * rev.m).toFixed(0) + "%, rates " + (st.r < 0 ? "−" : "+") + Math.abs(st.r * rev.m).toFixed(1) + " points." + (rev.m < 1 ? " Your scenario is already past it." : "");
    $("#sts-rev").textContent = rt; $("#sts-leg0").hidden = !A;
    if (talkBox) talkBox.akRefresh();
  }
  function mark(box, key, val) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === val)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-stress-test-sandbox-use"); } }
  function radios(box, key, fn) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.addEventListener("click", function () { mark(box, key, x.dataset[key]); fn(x.dataset[key]); touch(); calc(); }); }); }
  radios("#sts-mix", "m", function (v) { st.mix = v; }); radios("#sts-cur", "c", function (v) { st.cur = v; });
  radios("#sts-sc", "s", function (v) { $("#sts-u").value = SC[v][0]; $("#sts-h").value = SC[v][1]; $("#sts-r").value = SC[v][2]; });
  ["u", "h", "r", "cet"].forEach(function (k) { $("#sts-" + k).addEventListener("input", function () { touch(); calc(); }); });
  ["div", "slow", "raise"].forEach(function (k) { $("#sts-a-" + k).addEventListener("change", function () { st[k] = this.checked; touch(); calc(); }); });
  var wasNarrow = narrow(); window.addEventListener("resize", function () { if (narrow() !== wasNarrow) { wasNarrow = narrow(); calc(); } });

  // settings from a shared link (?m=bal&u=3&h=15&r=1.5&t=13&a=110&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search);
    if (MIX[q.get("m")]) { st.mix = q.get("m"); mark("#sts-mix", "m", st.mix); }
    [["u", "u"], ["h", "h"], ["r", "r"], ["t", "cet"]].forEach(function (p) { if (q.get(p[0]) == null || q.get(p[0]) === "") return; var v = Number(q.get(p[0])), i = $("#sts-" + p[1]); if (v >= Number(i.min) && v <= Number(i.max)) i.value = v; });
    var a = q.get("a") || ""; ["div", "slow", "raise"].forEach(function (k, i) { if (a[i] === "1") { st[k] = true; $("#sts-a-" + k).checked = true; } else $("#sts-a-" + k).checked = false; });
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#sts-cur", "c", k); } });
  })();
  calc();
  var holder = $("#sts-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "stress-test", toolName: "Stress Test Sandbox",
    lines: function () { var M = last.M; return ["Bank: " + MIXN[st.mix] + ", capital ratio " + st.cet.toFixed(1) + "% today · Scenario: unemployment +" + st.u.toFixed(1) + " points, house prices " + (st.h ? "−" + st.h + "%" : "unchanged") + ", rates " + (st.r < 0 ? "−" : "+") + Math.abs(st.r).toFixed(1) + " points" + (anyAct() ? " · Actions: " + [st.div && "stop dividends", st.slow && "lend less", st.raise && "raise capital"].filter(Boolean).join(", ") : ""),
      "Result: ratio low point " + pct(M.low.ratio) + " in quarter " + M.low.q + " · credit losses " + money(M.loss) + " over 3 years · expected losses set aside " + money(M.out[0].ecl) + " → " + money(M.peak.ecl)]; },
    link: function () { return location.origin + location.pathname + "?m=" + st.mix + "&u=" + st.u + "&h=" + st.h + "&r=" + st.r + "&t=" + st.cet + "&a=" + (st.div ? 1 : 0) + (st.slow ? 1 : 0) + (st.raise ? 1 : 0) + "&k=" + CODES[st.cur]; },
    linkNote: "The link in your message reopens the sandbox with your exact bank and scenario. Nothing is stored." });
  window.__sts = { st: st, project: project, bridge: bridge, reverse: reverse, get last() { return last; } };
})();
