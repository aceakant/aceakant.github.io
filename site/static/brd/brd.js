// Boardroom Risk Pack: 26 weeks of a made-up digital lender's board indicators, a shock from week 10 and the
// management responses that soften it, plus a securitisation / portfolio-sale pool picker on 4,000 made-up loans.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#brd-tiles")) return;
  var WEEKS = 26, SHOCK = 10;
  var ACTS = [
    { k: "tight", name: "Tighten approvals", at: 11, owner: "Chief Credit Officer" },
    { k: "hol", name: "Offer payment holidays", at: 11, owner: "Head of Collections" },
    { k: "digi", name: "Move collections to digital", at: 12, owner: "Head of Collections" },
    { k: "squad", name: "Fraud squad on new loans", at: 11, owner: "Head of Fraud" },
    { k: "sell", name: "Sell or securitise a loan pool", at: 15, owner: "CFO and Treasurer" }
  ];
  // hi: higher is worse. a/r: amber and red limits
  var IND = [
    { k: "appr", name: "Approval rate", unit: "%", hi: false, a: 26, r: 20, dp: 0, tgt: "30% or more" },
    { k: "bounce", name: "Repayments bounced", unit: "%", hi: true, a: 8, r: 11, dp: 1, tgt: "under 8%" },
    { k: "dpd", name: "Book 30+ days late", unit: "%", hi: true, a: 4, r: 5.5, dp: 1, tgt: "under 4%" },
    { k: "coll", name: "Collection efficiency", unit: "%", hi: false, a: 92, r: 88, dp: 0, tgt: "92% or more" },
    { k: "fraud", name: "Fraud on new loans", unit: " bps", hi: true, a: 50, r: 70, dp: 0, tgt: "under 50 bps" },
    { k: "head", name: "Funding headroom", unit: " months", hi: false, a: 4, r: 2.5, dp: 1, tgt: "4 months or more" }
  ];
  var DEC = {
    appr: ["Approvals are falling below plan. Agree how much growth to give up for safety, and for how long.", "CEO and Chief Credit Officer"],
    bounce: ["Bounced repayments are rising. Decide on payment holidays or restructuring for customers who can't pay.", "Head of Collections"],
    dpd: ["Late accounts are building. Raise provisions and agree a collections plan by risk segment.", "CRO and CFO"],
    coll: ["Collections are falling short. Add capacity or move to digital channels.", "Head of Collections"],
    fraud: ["Fraud on new loans is up. Add checks on the riskiest channels before approval.", "Head of Fraud"],
    head: ["Funding headroom is short. Raise cash: a portfolio sale, securitisation or new lines.", "CFO and Treasurer"]
  };
  var st = { shock: "lock", wk: 16, acts: { tight: true, hol: false, digi: true, squad: false, sell: false }, cur: "€", sea: 6, tick: 32000, dpd: true, rst: true, hol: false }, used = false, talkBox = null, lastPack = null, lastPool = null;

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var NOISE = (function () { var r = rng(77), o = {}; IND.forEach(function (x) { o[x.k] = []; for (var t = 0; t < WEEKS; t++) o[x.k].push(r() + r() - 1); }); return o; })();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function money(v) { var c = st.cur; return v >= 1e6 ? c + (v / 1e6).toFixed(1) + "m" : v >= 1e4 ? c + Math.round(v / 1e3) + "k" : c + num(v); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-boardroom-pack"); } }

  /* ---------- the 26 weeks ---------- */
  function level(t) {
    if (st.shock === "none" || t < SHOCK) return 0;
    var k = t - SHOCK;
    return st.shock === "lock" ? (k < 6 ? 1 : Math.max(0.35, 1 - (k - 6) * 0.06)) : Math.min(0.45, 0.08 * (k + 1));
  }
  function on(k, t) { var a = ACTS.filter(function (x) { return x.k === k; })[0]; return st.acts[k] && t >= a.at; }
  function ramp(k, t, wks) { var a = ACTS.filter(function (x) { return x.k === k; })[0]; return st.acts[k] && t >= a.at ? Math.min(1, (t - a.at + 1) / wks) : 0; }
  function series() {
    var S = {}; IND.forEach(function (x) { S[x.k] = []; });
    for (var t = 0; t < WEEKS; t++) {
      var L = level(t), avg = 0; for (var j = Math.max(0, t - 4); j <= t; j++) avg += level(j); avg /= Math.min(5, t + 1);
      var demand = st.shock === "lock" ? L * 6 : L * 3;
      S.appr.push(33 + 0.08 * t - demand - 8 * ramp("tight", t, 2) + NOISE.appr[t] * 0.8);
      S.bounce.push(6 + 0.02 * t + 9 * L * (1 - 0.55 * ramp("hol", t, 3)) + NOISE.bounce[t] * 0.3);
      S.dpd.push(3 + 0.01 * t + 4.2 * avg * (1 - 0.6 * ramp("hol", t, 4)) - 0.5 * ramp("tight", t, 8) + NOISE.dpd[t] * 0.12);
      S.coll.push(96.5 - 12 * L * (1 - 0.65 * ramp("digi", t, 4)) + NOISE.coll[t] * 0.6);
      S.fraud.push(34 + 50 * L * (1 - 0.7 * ramp("squad", t, 3)) + NOISE.fraud[t] * 3);
      S.head.push(6.2 - 0.03 * t - 3.6 * avg - 1.2 * L * ramp("hol", t, 2) + 3 * ramp("sell", t, 2) + NOISE.head[t] * 0.1);
    }
    return S;
  }
  function rag(x, v) { return x.hi ? (v >= x.r ? "red" : v >= x.a ? "amber" : "green") : (v <= x.r ? "red" : v <= x.a ? "amber" : "green"); }
  function spark(x, vs, t) {
    var W = 200, H = 46, P = 3, lo = Math.min.apply(null, vs.concat([x.r])), hi = Math.max.apply(null, vs.concat([x.r]));
    if (hi - lo < 1e-6) hi = lo + 1;
    var X = function (i) { return P + i / (WEEKS - 1) * (W - 2 * P); }, Y = function (v) { return H - P - (v - lo) / (hi - lo) * (H - 2 * P); };
    var d = vs.slice(0, t + 1).map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
    var g = vs.map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
    return '<svg class="cs-svg brd-sp" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><line x1="0" x2="' + W + '" y1="' + Y(x.r).toFixed(1) + '" y2="' + Y(x.r).toFixed(1) + '" class="brd-rl"/><line x1="' + X(SHOCK).toFixed(1) + '" x2="' + X(SHOCK).toFixed(1) + '" y1="0" y2="' + H + '" class="brd-sk"/><path d="' + g + '" class="brd-ghost"/><path d="' + d + '" class="brd-ln"/><circle cx="' + X(t).toFixed(1) + '" cy="' + Y(vs[t]).toFixed(1) + '" r="3" class="brd-dot"/></svg>';
  }
  function pack() {
    var S = series(), t = st.wk - 1, tiles = "", dec = [], cnt = { red: 0, amber: 0, green: 0 };
    IND.forEach(function (x) {
      var v = S[x.k][t], c = rag(x, v), p = S[x.k][Math.max(0, t - 4)], ch = v - p; cnt[c]++;
      var arrow = Math.abs(ch) < Math.pow(10, -x.dp) ? "→ flat" : (ch > 0 ? "▲ " : "▼ ") + Math.abs(ch).toFixed(x.dp) + x.unit.trim().replace("months", "mo") + " in 4 weeks";
      var worse = x.hi ? ch > 0 : ch < 0;
      tiles += '<div class="brd-tile ' + c + '"><span class="mono">' + esc(x.name) + '</span><b>' + v.toFixed(x.dp) + "<small>" + esc(x.unit) + '</small></b><em class="' + (Math.abs(ch) < Math.pow(10, -x.dp) ? "" : worse ? "down" : "up") + '">' + arrow + "</em>" + spark(x, S[x.k], t) + '<small class="brd-tg">Target ' + esc(x.tgt) + "</small></div>";
      if (c !== "green") dec.push({ c: c, x: x, v: v });
    });
    dec.sort(function (a, b) { return (a.c === "red" ? 0 : 1) - (b.c === "red" ? 0 : 1); });
    var started = ACTS.filter(function (a) { return on(a.k, t); });
    return { S: S, t: t, tiles: tiles, dec: dec, cnt: cnt, started: started };
  }
  var FIX = { appr: "tight", bounce: "hol", dpd: "hol", coll: "digi", fraud: "squad", head: "sell" };
  function drawPack() {
    var P = pack();
    $("#brd-wk-v").textContent = "week " + st.wk + (st.wk >= SHOCK && st.shock !== "none" ? " (shock week " + (st.wk - SHOCK + 1) + ")" : "");
    $("#brd-h").textContent = "Board risk pack · week " + st.wk + " · " + P.cnt.red + " red, " + P.cnt.amber + " amber, " + P.cnt.green + " green";
    $("#brd-tiles").innerHTML = P.tiles;
    $("#brd-dec").innerHTML = P.dec.length ? P.dec.map(function (d) {
      var a = ACTS.filter(function (x) { return x.k === FIX[d.x.k]; })[0], going = on(a.k, P.t), why = d.x.k === "appr" && on("tight", P.t) ? "Approvals are lower by choice: approvals were tightened in week " + a.at + ". Confirm the board still wants that trade-off." : going ? "In hand: \"" + a.name + "\" started week " + a.at + ". Check it's working; it can take a few weeks to show." : DEC[d.x.k][0];
      return '<li class="' + d.c + '"><span class="mr-pill ' + (d.c === "red" ? "gap" : "partly") + '">' + d.c + "</span><div><b>" + esc(d.x.name) + " " + d.v.toFixed(d.x.dp) + esc(d.x.unit) + "</b><p>" + esc(why) + '</p><small class="mono">Owner: ' + esc(going ? a.owner : DEC[d.x.k][1]) + (going ? "" : " · suggested action: " + esc(a.name.toLowerCase())) + "</small></div></li>";
    }).join("") : '<li class="green"><span class="mr-pill ready">green</span><div><b>All six indicators are green.</b><p>Note the pack and move on: the board\'s time is better spent on strategy this week.</p></div></li>';
    lastPack = P;
  }
  function drawActs() {
    $("#brd-acts").innerHTML = '<span class="mono cs-k">Management responds</span>' + ACTS.map(function (a) { return '<label class="dc-ctrl"><input type="checkbox" data-k="' + a.k + '"' + (st.acts[a.k] ? " checked" : "") + "> <span><b>" + esc(a.name) + "</b><small> from week " + a.at + " · " + esc(a.owner) + "</small></span></label>"; }).join("");
  }
  $("#brd-acts").addEventListener("change", function (e) { var k = e.target.dataset.k; if (!k) return; st.acts[k] = e.target.checked; touch(); drawPack(); refresh(); });
  $("#brd-shock").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (!b) return; st.shock = b.dataset.s; touch(); Array.prototype.forEach.call($("#brd-shock").children, function (x) { x.setAttribute("aria-checked", String(x === b)); }); drawPack(); calcPool(); });
  $("#brd-wk").addEventListener("input", function (e) { st.wk = Number(e.target.value); touch(); drawPack(); refresh(); });

  /* ---------- the pool ---------- */
  var LOANS = (function () {
    var r = rng(31337), out = [], norm = function () { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); };
    for (var i = 0; i < 4000; i++) {
      var sea = Math.floor(r() * 30), tick = Math.max(2000, Math.min(40000, Math.round(Math.exp(Math.log(16500) + 0.5 * norm()) / 100) * 100));
      var ever = r() < 0.06 + sea * 0.006, rst = r() < (ever ? 0.3 : 0.02), hol = r() < 0.18;
      out.push({ sea: sea, tick: tick, bal: tick * Math.max(0.15, 1 - sea / 36), rate: 0.14 + r() * 0.12, ever: ever, rst: rst, hol: hol });
    }
    return out;
  })();
  function el(l) { return 0.012 + (l.ever ? 0.06 : 0) + (l.rst ? 0.1 : 0) + (l.hol && st.shock !== "none" ? 0.03 : 0) + (l.sea < 3 ? 0.02 : l.sea < 6 ? 0.008 : 0) + (l.tick > 25000 ? 0.01 : 0); }
  function pool() {
    var tot = 0, n = 0, bal = 0, elv = 0, rate = 0, sea = 0;
    LOANS.forEach(function (l) {
      tot += l.bal;
      if (l.sea < st.sea || l.tick > st.tick || (st.dpd && l.ever) || (st.rst && l.rst) || (st.hol && l.hol)) return;
      n++; bal += l.bal; elv += el(l) * l.bal; rate += l.rate * l.bal; sea += l.sea * l.bal;
    });
    var EL = bal ? elv / bal : 0, avgSea = bal ? sea / bal : 0, margin = 0.02 + Math.max(0, (6 - avgSea) / 6) * 0.015 + (st.shock === "lock" ? 0.01 : 0);
    var ok = EL < 0.03 && n >= 1000;
    return { n: n, bal: bal, tot: tot, EL: EL, rate: bal ? rate / bal : 0, sea: avgSea, margin: margin, cash: ok ? bal * (1 - EL - margin) : 0, ok: ok };
  }
  function poolBar(P) {
    var W = 520, H = 70, inW = P.bal / P.tot * (W - 20), cashW = P.ok ? P.cash / P.tot * (W - 20) : 0;
    return '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Pool balance against the whole book"><rect x="10" y="14" width="' + (W - 20) + '" height="22" rx="5" class="brd-left"/>' +
      '<rect x="10" y="14" width="' + inW.toFixed(1) + '" height="22" rx="5" class="brd-in"/>' + (cashW ? '<rect x="10" y="14" width="' + cashW.toFixed(1) + '" height="22" rx="5" class="brd-cash"/>' : "") +
      '<text x="10" y="56">' + (P.ok ? "Cash " + money(P.cash) + " · " : "") + "pool " + money(P.bal) + " of " + money(P.tot) + " (" + Math.round(P.bal / P.tot * 100) + "%)</text></svg>";
  }
  function calcPool() {
    var P = pool();
    $("#brd-sea-v").textContent = st.sea; $("#brd-tick-v").textContent = money(st.tick);
    $("#brd-p-n").textContent = num(P.n); $("#brd-p-bal").textContent = money(P.bal); $("#brd-p-el").textContent = (P.EL * 100).toFixed(1) + "%";
    $("#brd-p-cash").textContent = P.ok ? money(P.cash) : "No bid";
    $("#brd-p-inv").textContent = P.ok ? "Investors will bid: discount " + ((P.EL + P.margin) * 100).toFixed(1) + "% (expected loss " + (P.EL * 100).toFixed(1) + "% + margin " + (P.margin * 100).toFixed(1) + "%) · average rate " + (P.rate * 100).toFixed(1) + "% · " + P.sea.toFixed(0) + " months paying"
      : P.n < 1000 ? "No bid: under 1,000 loans is too small for investors." : "No bid: expected loss of " + (P.EL * 100).toFixed(1) + "% is above the 3% investors accept. Tighten the rules.";
    $("#brd-pool").innerHTML = poolBar(P);
    $("#brd-p-story").textContent = P.ok ? "This pool turns " + money(P.bal) + " of loans into about " + money(P.cash) + " of cash now. " + (st.shock === "lock" ? "In a lockdown investors add a 1% margin; a clean, seasoned pool keeps the discount down. " : "") + (st.acts.sell ? "The pack assumes the sale lands from week 15: see funding headroom." : "Tick \"Sell or securitise a loan pool\" above to see what it does for funding headroom.")
      : "Investors won't take this pool yet. The quickest fixes: leave out loans that were ever late or restructured, and loans less than 6 months into repayment.";
    lastPool = P; refresh();
  }
  [["#brd-sea", "sea"], ["#brd-tick", "tick"]].forEach(function (p) { $(p[0]).addEventListener("input", function (e) { st[p[1]] = Number(e.target.value); touch(); calcPool(); }); });
  [["#brd-dpd", "dpd"], ["#brd-rst", "rst"], ["#brd-hol", "hol"]].forEach(function (p) { $(p[0]).addEventListener("change", function (e) { st[p[1]] = e.target.checked; touch(); calcPool(); }); });
  $("#brd-cur").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; st.cur = b.dataset.c; Array.prototype.forEach.call($("#brd-cur").children, function (x) { x.setAttribute("aria-checked", String(x === b)); }); calcPool(); });

  /* ---------- share, note, talk ---------- */
  function refresh() { if (talkBox) talkBox.akRefresh(); }
  (function () {
    var q = new URLSearchParams(location.search), w = Number(q.get("w")), a = q.get("a");
    if (["none", "slow", "lock"].indexOf(q.get("s")) >= 0) st.shock = q.get("s");
    Array.prototype.forEach.call($("#brd-shock").children, function (x) { x.setAttribute("aria-checked", String(x.dataset.s === st.shock)); });
    if (w >= 4 && w <= 26) { st.wk = w; $("#brd-wk").value = w; }
    if (a && /^[01]{5}$/.test(a)) ACTS.forEach(function (x, i) { st.acts[x.k] = a[i] === "1"; });
  })();
  function link() { return location.origin + location.pathname + "?s=" + st.shock + "&w=" + st.wk + "&a=" + ACTS.map(function (x) { return st.acts[x.k] ? 1 : 0; }).join(""); }
  function lines() {
    var P = lastPack, Q = lastPool;
    return ["Shock: " + st.shock + " · responses: " + (ACTS.filter(function (a) { return st.acts[a.k]; }).map(function (a) { return a.name.toLowerCase(); }).join(", ") || "none"),
      "Week " + st.wk + " pack: " + P.cnt.red + " red, " + P.cnt.amber + " amber (" + (P.dec.map(function (d) { return d.x.name; }).join(", ") || "all green") + ")",
      "Loan pool: " + num(Q.n) + " loans, " + money(Q.bal) + ", expected loss " + (Q.EL * 100).toFixed(1) + "%" + (Q.ok ? ", cash " + money(Q.cash) : ", no investor bid")];
  }
  function facts() {
    var P = lastPack, Q = lastPool, f = { data: "illustrative: 26 made-up weeks of a digital lender's board indicators and 4,000 made-up loans", shock: st.shock, board_week: st.wk,
      responses: ACTS.filter(function (a) { return st.acts[a.k]; }).map(function (a) { return a.name + " from week " + a.at; }).join("; ") || "none",
      red: P.dec.filter(function (d) { return d.c === "red"; }).map(function (d) { return d.x.name + " " + d.v.toFixed(d.x.dp) + d.x.unit; }).join("; ") || "none",
      amber: P.dec.filter(function (d) { return d.c === "amber"; }).map(function (d) { return d.x.name + " " + d.v.toFixed(d.x.dp) + d.x.unit; }).join("; ") || "none",
      currency: st.cur, pool_loans: Q.n, pool_balance: Math.round(Q.bal), pool_expected_loss: Math.round(Q.EL * 1000) / 1000, investors_bid: Q.ok, cash_released: Math.round(Q.cash) };
    return f;
  }
  drawActs(); drawPack(); calcPool();
  var noteHolder = $("#brd-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "boardroom-pack", facts: facts });
  var holder = $("#brd-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "boardroom-pack", toolName: "Boardroom Risk Pack", lines: lines, link: link,
    linkNote: "The link in your message reopens the pack with your shock, week and responses. Nothing is stored." });
  window.__brd = { pack: pack, pool: pool, st: st, series: series };
})();
