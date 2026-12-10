// Payment Friction Planner: a made-up month of instant payments with ~0.1% scams of four kinds, and four layers of
// friction (payee-name check, scam warning, 24-hour delay, call-back). Shows scam money stopped against genuine
// payments slowed or abandoned, and the net benefit. Runs in the browser only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#pf-layers")) return;
  var CODES = { "£": "GBP", "€": "EUR", "$": "USD", "C$": "CAD" };
  var N = 40000;
  var TYPES = [
    { k: "inv", name: "Investment", w: 0.3, amt: 2600, newp: 0.85, mis: 0.1, sa: 4, sb: 2.6 },
    { k: "rom", name: "Romance", w: 0.15, amt: 1400, newp: 0.45, mis: 0.08, sa: 2.4, sb: 3 },
    { k: "imp", name: "Impersonation", w: 0.35, amt: 3100, newp: 0.9, mis: 0.55, sa: 4.2, sb: 2.4 },
    { k: "pur", name: "Purchase", w: 0.2, amt: 420, newp: 0.8, mis: 0.12, sa: 3, sb: 3 }
  ];
  // share of each scam type a layer stops, and share of genuine payments it loses (assumptions, shown in the table)
  var EFF = {
    cop: { name: "Payee-name check", stop: { inv: 0.4, rom: 0.3, imp: 0.5, pur: 0.4 }, lose: 0.08, note: "on a name mismatch" },
    warn: { name: "Scam warning", stop: { inv: 0.12, rom: 0.05, imp: 0.25, pur: 0.2 }, lose: 0.004, note: "" },
    delay: { name: "24-hour delay", stop: { inv: 0.35, rom: 0.2, imp: 0.6, pur: 0.5 }, lose: 0.025, note: "new payees only" },
    call: { name: "Call-back", stop: { inv: 0.55, rom: 0.35, imp: 0.75, pur: 0.6 }, lose: 0.01, note: "" }
  };
  var COST = { slow: 2, lost: 150, call: 6 };
  var PRESET = { light: { cop: true, w: 70, d: 90, c: 95, a: 5000 }, bal: { cop: true, w: 45, d: 65, c: 78, a: 1000 }, hard: { cop: true, w: 20, d: 40, c: 55, a: 300 } };
  var st = { cur: "£", vol: 1000000, share: 0.5, cap: 40, cop: true, w: 45, d: 65, c: 78, a: 1000 }, used = false, talkBox = null, last = null;

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var PAY = (function () {
    var r = rng(9091), out = [], norm = function () { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); };
    var beta = function (a, b) { var g = function (k) { var s = 0, n = Math.floor(k); for (var i = 0; i < n; i++) s -= Math.log(r() || 1e-9); if (k > n) s -= Math.log(r() || 1e-9) * (k - n); return s; }; var x = g(a), y = g(b); return x / (x + y); };
    for (var i = 0; i < N; i++) {
      if (r() < 0.001 * 4) {
        // scams are over-sampled 4x for stable numbers and weighted back down by 1/4
        var u = r(), t = TYPES[0], acc = 0; for (var j = 0; j < TYPES.length; j++) { acc += TYPES[j].w; if (u <= acc) { t = TYPES[j]; break; } }
        out.push({ scam: t.k, wt: 0.25, amt: Math.round(Math.exp(Math.log(t.amt) + 0.7 * norm())), newp: r() < t.newp, mis: r() < t.mis, s: Math.round(100 * beta(t.sa, t.sb)) });
      } else {
        var np = r() < 0.15;
        out.push({ scam: "", wt: 1, amt: Math.round(Math.exp(Math.log(110) + 1.0 * norm())), newp: np, mis: r() < (np ? 0.06 : 0.01), s: Math.min(100, Math.round(100 * (r() < 0.025 ? beta(3, 2.6) : beta(1.3, 8)) + (np ? 12 : 0))) });
      }
    }
    return out;
  })();
  var GEN = PAY.reduce(function (a, p) { return a + (p.scam ? 0 : 1); }, 0);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function money(v) { var c = st.cur, a = Math.abs(v), s = v < 0 ? "−" : ""; return s + (a >= 1e6 ? c + (a / 1e6).toFixed(2) + "m" : a >= 1e4 ? c + Math.round(a / 1e3) + "k" : c + num(a)); }
  function pct(v, dp) { return (v * 100).toFixed(dp == null ? 0 : dp) + "%"; }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-payment-friction-planner"); } }

  function run(S) {
    var scale = S.vol / GEN, R = { byType: {}, scamAmt: 0, stopAmt: 0, scamN: 0, stopN: 0, slowed: 0, lost: 0, calls: 0, layer: { cop: [0, 0, 0], warn: [0, 0, 0], delay: [0, 0, 0], call: [0, 0, 0] } };
    TYPES.forEach(function (t) { R.byType[t.k] = { amt: 0, stop: 0 }; });
    // first pass: how many call-backs are wanted, against capacity
    var want = 0; PAY.forEach(function (p) { if (p.s >= S.c && p.amt >= S.a) want += p.wt; });
    var callsWanted = want * scale, callCap = S.cap * 30, callShare = callsWanted > 0 ? Math.min(1, callCap / callsWanted) : 1;
    PAY.forEach(function (p) {
      var hits = [];
      if (S.cop && p.mis) hits.push("cop");
      if (p.s >= S.w) hits.push("warn");
      if (p.newp && p.s >= S.d) hits.push("delay");
      if (p.s >= S.c && p.amt >= S.a) hits.push("call");
      var w = p.wt * scale;
      if (p.scam) {
        var through = 1;
        hits.forEach(function (h) { var s = EFF[h].stop[p.scam] * (h === "call" ? callShare : 1); R.layer[h][0] += w * p.amt * through * s; through *= 1 - s; });
        var stop = 1 - through;
        R.byType[p.scam].amt += w * p.amt; R.byType[p.scam].stop += w * p.amt * stop;
        R.scamAmt += w * p.amt; R.stopAmt += w * p.amt * stop; R.scamN += w; R.stopN += w * stop;
      } else if (hits.length) {
        var kept = 1;
        hits.forEach(function (h) { var l = EFF[h].lose * (h === "call" ? callShare : 1); R.layer[h][1] += w * kept * l; R.layer[h][2] += w; kept *= 1 - l; });
        R.slowed += w; R.lost += w * (1 - kept);
      }
      if (hits.indexOf("call") >= 0) R.calls += w * callShare;
    });
    R.callsWanted = callsWanted; R.callShare = callShare;
    R.saved = R.stopAmt * S.share; R.cost = (R.slowed - R.lost) * COST.slow + R.lost * COST.lost + R.calls * COST.call; R.net = R.saved - R.cost;
    R.touchRate = R.slowed / S.vol; R.stopRate = R.scamAmt ? R.stopAmt / R.scamAmt : 0;
    return R;
  }

  /* ---------- layer controls ---------- */
  function drawLayers() {
    $("#pf-layers").innerHTML =
      '<label class="fat-on"><input type="checkbox" id="pf-cop"' + (st.cop ? " checked" : "") + '> <b>Payee-name check</b> warns when the name doesn\'t match the account</label>' +
      '<label class="roi-sl"><span class="roi-top"><span>Scam warning when risk score is at least</span><b id="pf-w-v"></b></span><input type="range" id="pf-w" min="0" max="100" step="1" value="' + st.w + '"></label>' +
      '<label class="roi-sl"><span class="roi-top"><span>24-hour delay for new payees when score is at least</span><b id="pf-d-v"></b></span><input type="range" id="pf-d" min="0" max="100" step="1" value="' + st.d + '"></label>' +
      '<label class="roi-sl"><span class="roi-top"><span>Call-back when score is at least</span><b id="pf-c-v"></b></span><input type="range" id="pf-c" min="0" max="100" step="1" value="' + st.c + '"></label>' +
      '<label class="roi-sl"><span class="roi-top"><span>… and the payment is at least</span><b id="pf-a-v"></b></span><input type="range" id="pf-a" min="100" max="10000" step="100" value="' + st.a + '"></label>';
  }
  $("#pf-layers").addEventListener("input", function (e) {
    var id = e.target.id; touch();
    if (id === "pf-cop") st.cop = e.target.checked; else if (id) st[id.slice(3)] = Number(e.target.value);
    calc();
  });

  /* ---------- charts ---------- */
  function types(R) {
    var W = 520, H = 200, L = 110, Rm = 120, mx = Math.max.apply(null, TYPES.map(function (t) { return R.byType[t.k].amt; })) || 1, bh = 26;
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Scam money a month by type, stopped and got through">';
    TYPES.forEach(function (t, i) {
      var b = R.byType[t.k], y = 16 + i * 44, ws = b.stop / mx * (W - L - Rm), wt = (b.amt - b.stop) / mx * (W - L - Rm);
      s += '<text x="' + (L - 8) + '" y="' + (y + 17) + '" text-anchor="end" class="drs-sl">' + t.name + "</text>";
      s += '<rect x="' + L + '" y="' + y + '" width="' + Math.max(0, ws).toFixed(1) + '" height="' + bh + '" rx="3" class="pf-stop"/>';
      s += '<rect x="' + (L + ws).toFixed(1) + '" y="' + y + '" width="' + Math.max(0, wt).toFixed(1) + '" height="' + bh + '" rx="3" class="pf-thru"/>';
      s += '<text x="' + (L + ws + wt + 6).toFixed(1) + '" y="' + (y + 17) + '">' + pct(b.amt ? b.stop / b.amt : 0) + " of " + money(b.amt) + "</text>";
    });
    return s + "</svg>";
  }
  function curve(R) {
    var W = 520, H = 220, L = 46, Rm = 14, Tp = 12, Bm = 34, pts = [];
    for (var d = 0; d <= 100; d += 5) { var S = Object.assign({}, st, { d: d }), q = run(S); pts.push({ d: d, x: q.touchRate, y: q.stopRate }); }
    var mxX = Math.max(0.01, Math.max.apply(null, pts.map(function (p) { return p.x; })) * 1.08);
    var X = function (v) { return L + v / mxX * (W - L - Rm); }, Y = function (v) { return H - Bm - v * (H - Tp - Bm); };
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Scam money stopped against genuine payments slowed, for each delay threshold">';
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3) + '" text-anchor="end">' + pct(v) + "</text>"; });
    [0, mxX / 2, mxX].forEach(function (v, j) { s += '<text x="' + X(v).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="' + ["start", "middle", "end"][j] + '">' + pct(v, 1) + "</text>"; });
    s += '<text x="' + (W - Rm) + '" y="' + (H - 4) + '" text-anchor="end">genuine payments slowed →</text>';
    s += '<path d="' + pts.map(function (p, i) { return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1); }).join("") + '" class="pf-line"/>';
    pts.forEach(function (p) { if (p.d === 0 || p.d === 30 || p.d === 60) s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="2.5" class="pf-dot"/><text x="' + (X(p.x) + 5).toFixed(1) + '" y="' + (Y(p.y) - 5).toFixed(1) + '" class="pf-dl">' + p.d + "</text>"; });
    s += '<circle cx="' + X(R.touchRate).toFixed(1) + '" cy="' + Y(R.stopRate).toFixed(1) + '" r="7" class="pf-me"/>';
    return s + "</svg>";
  }
  function table(R) {
    var h = "<thead><tr><th>Layer</th><th>Scam money it stops</th><th>Genuine payments it meets</th><th>Genuine payments it loses</th><th>Assumed: stops (inv / rom / imp / pur) · loses</th></tr></thead><tbody>";
    ["cop", "warn", "delay", "call"].forEach(function (k) {
      var e = EFF[k], L = R.layer[k], on = k !== "cop" || st.cop;
      h += "<tr" + (on ? "" : ' class="kri-off"') + "><td><b>" + esc(e.name) + "</b>" + (e.note ? '<small class="kri-u">' + esc(e.note) + "</small>" : "") + "</td><td>" + money(L[0]) + "</td><td>" + num(L[2]) + "</td><td>" + num(L[1]) + "</td><td>" +
        TYPES.map(function (t) { return pct(e.stop[t.k]); }).join(" / ") + " · " + pct(e.lose, 1) + "</td></tr>";
    });
    return h + "</tbody>";
  }

  function calc() {
    var R = run(st);
    $("#pf-vol-v").textContent = num(st.vol); $("#pf-cap-v").textContent = num(st.cap);
    $("#pf-w-v").textContent = st.w; $("#pf-d-v").textContent = st.d; $("#pf-c-v").textContent = st.c; $("#pf-a-v").textContent = money(st.a);
    $("#pf-k-stop").textContent = pct(R.stopRate); $("#pf-k-stop-em").textContent = money(R.stopAmt) + " of " + money(R.scamAmt) + " a month";
    $("#pf-k-touch").textContent = pct(R.touchRate, 1); $("#pf-k-touch-em").textContent = num(R.slowed) + " payments a month";
    $("#pf-k-lost").textContent = num(R.lost); $("#pf-k-lost-em").textContent = "customers who give up or go elsewhere";
    $("#pf-k-net").textContent = money(R.net); $("#pf-k-net-em").textContent = st.share ? money(R.saved) + " less reimbursed − " + money(R.cost) + " friction" : "you don't reimburse, so friction is pure cost";
    $("#pf-k-net-em").className = R.net >= 0 ? "up" : "down";
    $("#pf-types").innerHTML = types(R); $("#pf-curve").innerHTML = curve(R); $("#pf-table").innerHTML = table(R);
    var weak = TYPES.slice().sort(function (a, b) { var A = R.byType[a.k], B = R.byType[b.k]; return (A.stop / (A.amt || 1)) - (B.stop / (B.amt || 1)); })[0];
    $("#pf-story").textContent = "These settings stop " + pct(R.stopRate) + " of scam money (" + money(R.stopAmt) + " a month) by slowing " + pct(R.touchRate, 1) + " of genuine payments, and lose about " + num(R.lost) + " genuine payments a month. " +
      (R.callShare < 1 ? "Your call-back team can only make " + pct(R.callShare) + " of the calls these settings ask for; the rest go through unchecked. " : "") +
      weak.name + " scams get through most: " + (weak.k === "rom" ? "the customer trusts the payee, so warnings rarely work; a call from a person does more. " : "look at which layer reaches them in the table. ") +
      (st.share === 0 ? "With customers bearing the loss, friction never pays on your own books, which is why regulators have moved liability to banks." : R.net >= 0 ? "At your share of losses, the friction pays for itself." : "At your share of losses, this much friction costs more than it saves: ease off where it touches many genuine payments.");
    last = R; if (talkBox) talkBox.akRefresh();
  }

  /* ---------- events ---------- */
  [["#pf-vol", "vol"], ["#pf-cap", "cap"]].forEach(function (p) { $(p[0]).addEventListener("input", function (e) { st[p[1]] = Number(e.target.value); touch(); calc(); }); });
  function mark(sel, attr, val) { Array.prototype.forEach.call($(sel).children, function (x) { x.setAttribute("aria-checked", String(x.dataset[attr] === String(val))); }); }
  $("#pf-cur").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; st.cur = b.dataset.c; mark("#pf-cur", "c", st.cur); touch(); calc(); });
  $("#pf-share").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (!b) return; st.share = Number(b.dataset.s); mark("#pf-share", "s", b.dataset.s); touch(); calc(); });
  ["light", "bal", "hard"].forEach(function (k) { $("#pf-" + k).addEventListener("click", function () { Object.assign(st, PRESET[k]); drawLayers(); touch(); calc(); }); });

  /* ---------- share, note, talk ---------- */
  (function () {
    var q = new URLSearchParams(location.search), n;
    [["w", 0, 100], ["d", 0, 100], ["c", 0, 100], ["a", 100, 10000], ["vol", 100000, 5000000], ["cap", 5, 500]].forEach(function (p) { n = Number(q.get(p[0])); if (q.get(p[0]) && n >= p[1] && n <= p[2]) st[p[0]] = n; });
    if (q.get("cop") === "0") st.cop = false;
    if (["0", "0.5", "1"].indexOf(q.get("s")) >= 0) { st.share = Number(q.get("s")); mark("#pf-share", "s", q.get("s")); }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#pf-cur", "c", k); } });
    $("#pf-vol").value = st.vol; $("#pf-cap").value = st.cap;
  })();
  function link() { return location.origin + location.pathname + "?w=" + st.w + "&d=" + st.d + "&c=" + st.c + "&a=" + st.a + "&cop=" + (st.cop ? 1 : 0) + "&s=" + st.share + "&vol=" + st.vol + "&cap=" + st.cap + "&k=" + CODES[st.cur]; }
  function lines() {
    var R = last;
    return ["Friction: payee-name check " + (st.cop ? "on" : "off") + " · warning at score " + st.w + " · 24h delay for new payees at " + st.d + " · call-back at " + st.c + " and " + money(st.a) + "+",
      "Result: " + pct(R.stopRate) + " of scam money stopped (" + money(R.stopAmt) + " a month), " + pct(R.touchRate, 1) + " of genuine payments slowed, " + num(R.lost) + " abandoned · net " + money(R.net) + " a month"];
  }
  function facts() {
    var R = last, f = { data: "illustrative: a made-up month of instant payments, about 0.1% scams (investment, romance, impersonation, purchase)", currency: CODES[st.cur], payments_a_month: st.vol,
      your_share_of_scam_losses: st.share, payee_name_check: st.cop, warning_score: st.w, delay_score_new_payees: st.d, callback_score: st.c, callback_min_amount: st.a, callbacks_per_day_capacity: st.cap,
      share_of_scam_money_stopped: Math.round(R.stopRate * 1000) / 1000, scam_money_stopped_a_month: Math.round(R.stopAmt), genuine_payments_slowed_share: Math.round(R.touchRate * 10000) / 10000,
      genuine_payments_abandoned_a_month: Math.round(R.lost), callbacks_made: Math.round(R.calls), callbacks_wanted: Math.round(R.callsWanted), net_benefit_a_month: Math.round(R.net),
      stopped_by_type: TYPES.map(function (t) { var b = R.byType[t.k]; return t.name + " " + Math.round((b.stop / (b.amt || 1)) * 100) + "%"; }).join(", ") };
    return f;
  }
  drawLayers(); calc();
  var noteHolder = $("#pf-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "payment-friction", facts: facts });
  var holder = $("#pf-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "payment-friction", toolName: "Payment Friction Planner", lines: lines, link: link,
    linkNote: "The link in your message reopens the planner with your layers and settings. Nothing is stored." });
  window.__pf = { run: run, st: st, PRESET: PRESET };
})();
