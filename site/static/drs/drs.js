// Unified Risk Scorecard: 60 made-up dealers (2-3 sales staff each, 12 branches), 6 months of loans, six colluding
// dealers hidden in the data. Visitors weigh six warning signals and see who lands on the stop list. Browser only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#drs-w")) return;
  var SIG = [
    { k: "fpd", name: "First payment missed", short: "1st payment missed", def: 3 },
    { k: "doc", name: "Document problems found", short: "Document problems", def: 3 },
    { k: "dev", name: "Applicants sharing a phone or device", short: "Shared phone/device", def: 4 },
    { k: "canc", name: "Cancelled within 30 days of payout", short: "Early cancellations", def: 1 },
    { k: "ovr", name: "Approved on override", short: "Overrides", def: 2 },
    { k: "conc", name: "Business from one sales person", short: "One-person share", def: 2 }
  ];
  var LOSS = 9000, K = 30;
  var BR = ["Riverside", "Hillcrest", "Lakeside", "Westgate", "Eastfield", "Northbridge", "Southport", "Harbour", "Kingsway", "Oakridge", "Millbrook", "Stonebridge"];
  var A = ["Apex", "Summit", "Metro", "Prime", "Crown", "Valley", "Unity", "Orbit", "Pioneer", "Beacon", "Sterling", "Liberty"], B = ["Motors", "Auto Hub", "Electronics", "Home Store", "Two-Wheelers"];

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var DATA = (function () {
    var r = rng(5150), norm = function () { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); };
    var binom = function (n, p) { var c = 0; for (var i = 0; i < n; i++) if (r() < p) c++; return c; };
    var bad = {}, luck = {}; [7, 13, 22, 31, 44, 52].forEach(function (i) { bad[i] = 1; }); [4, 18, 26, 37, 49, 57].forEach(function (i) { luck[i] = 1; });
    var dealers = [], staff = [];
    for (var i = 0; i < 60; i++) {
      var b = bad[i] ? [3, 7, 3, 7, 10, 1][[7, 13, 22, 31, 44, 52].indexOf(i)] : i % 12;
      var n = i === 22 ? 26 : i === 44 ? 34 : Math.max(15, Math.min(320, Math.round(Math.exp(Math.log(85) + 0.8 * norm()))));
      var m = function (p, sd) { return Math.max(0.002, p * Math.exp(sd * norm())); };
      var p = bad[i] ? { fpd: m(0.06, 0.2), doc: m(0.06, 0.25), dev: m(0.038, 0.3), canc: m(0.024, 0.3), ovr: m(0.07, 0.25), fraud: 0.06 }
        : { fpd: luck[i] ? m(0.06, 0.15) : m(0.022, 0.45), doc: luck[i] && i % 2 ? m(0.05, 0.2) : m(0.028, 0.5), dev: m(0.01, 0.7), canc: m(0.016, 0.5), ovr: m(0.045, 0.45), fraud: 0.004 };
      var nS = 2 + (r() < 0.5 ? 1 : 0), conc = bad[i] ? 0.68 + r() * 0.16 : (nS === 2 ? 0.5 : 0.36) + r() * 0.3;
      var d = { id: i, name: A[i % 12] + " " + B[Math.floor(i / 12)], branch: b, n: n, bad: !!bad[i], conc: conc, fraudN: n * p.fraud, cnt: {} };
      ["fpd", "doc", "dev", "canc", "ovr"].forEach(function (k) { d.cnt[k] = binom(n, p[k]); });
      dealers.push(d);
      // split the dealer's loans across its sales staff; at a colluding dealer one person carries most of the bad ones
      var shares = [conc], rest = 1 - conc;
      for (var s = 1; s < nS; s++) { var sh = s === nS - 1 ? rest : rest * (0.4 + r() * 0.3); shares.push(sh); rest -= sh; }
      shares.forEach(function (sh, s) {
        var st = { id: i * 10 + s, name: "Sales " + (i + 1 < 10 ? "0" : "") + (i + 1) + "-" + "ABC"[s], dealer: d.name, branch: b, n: Math.max(1, Math.round(n * sh)), bad: d.bad && s === 0, conc: sh, cnt: {},
          fraudN: d.fraudN * (d.bad ? (s === 0 ? 0.9 : 0.1 / (nS - 1)) : sh) };
        ["fpd", "doc", "dev", "canc", "ovr"].forEach(function (k) { var c = d.cnt[k]; st.cnt[k] = Math.round(d.bad && k !== "canc" ? (s === 0 ? c * 0.85 : c * 0.15 / (nS - 1)) : c * sh); });
        staff.push(st);
      });
    }
    var branches = BR.map(function (nm, b) {
      var ds = dealers.filter(function (d) { return d.branch === b; }), o = { id: b, name: nm, n: 0, bad: ds.some(function (d) { return d.bad; }), conc: 0, fraudN: 0, cnt: { fpd: 0, doc: 0, dev: 0, canc: 0, ovr: 0 }, dealers: ds.length };
      ds.forEach(function (d) { o.n += d.n; o.fraudN += d.fraudN; o.conc += d.conc * d.n; Object.keys(o.cnt).forEach(function (k) { o.cnt[k] += d.cnt[k]; }); });
      o.conc /= Math.max(1, o.n); return o;
    });
    return { dealer: dealers, staff: staff, branch: branches };
  })();

  var st = { view: "dealer", adj: true, cut: 10, w: SIG.map(function (s) { return s.def; }) }, used = false, talkBox = null, last = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function money(v) { return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "m" : v >= 1e4 ? "$" + Math.round(v / 1e3) + "k" : "$" + num(v); }
  function pct(v, dp) { return (v * 100).toFixed(dp == null ? 0 : dp) + "%"; }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-unified-risk-scorecard"); } }

  function score(view, w, adj, cut) {
    var E = DATA[view], tot = { n: 0, conc: 0 }, sig = {};
    SIG.forEach(function (s) { tot[s.k] = 0; });
    E.forEach(function (e) { tot.n += e.n; tot.conc += e.conc * e.n; ["fpd", "doc", "dev", "canc", "ovr"].forEach(function (k) { tot[k] += e.cnt[k]; }); });
    var mean = {}; SIG.forEach(function (s) { mean[s.k] = tot[s.k] / tot.n; });
    var rows = E.map(function (e) {
      var rate = {};
      SIG.forEach(function (s) { var c = s.k === "conc" ? e.conc * e.n : e.cnt[s.k]; rate[s.k] = adj ? (c + K * mean[s.k]) / (e.n + K) : c / e.n; });
      return { e: e, rate: rate, z: {} };
    });
    SIG.forEach(function (s) {
      var vs = rows.map(function (x) { return x.rate[s.k]; }), mu = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
      var sd = Math.sqrt(vs.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / vs.length) || 1;
      rows.forEach(function (x) { x.z[s.k] = (x.rate[s.k] - mu) / sd; });
      sig[s.k] = mu;
    });
    rows.forEach(function (x) { x.raw = SIG.reduce(function (a, s, i) { return a + w[i] * x.z[s.k]; }, 0); });
    rows.sort(function (a, b) { return b.raw - a.raw; });
    rows.forEach(function (x, i) { x.score = Math.round(100 * (1 - i / Math.max(1, rows.length - 1))); });
    var nStop = Math.max(1, Math.round(rows.length * cut / 100)), stop = rows.slice(0, nStop), badAll = rows.filter(function (x) { return x.e.bad; }).length;
    var found = stop.filter(function (x) { return x.e.bad; }).length, fraudAll = rows.reduce(function (a, x) { return a + x.e.fraudN; }, 0), fraudStop = stop.reduce(function (a, x) { return a + x.e.fraudN; }, 0);
    return { rows: rows, stop: stop, nStop: nStop, found: found, badAll: badAll, fp: nStop - found, fraudShare: fraudStop / fraudAll, lossMonth: fraudStop / 6 * LOSS,
      vol: stop.reduce(function (a, x) { return a + x.e.n; }, 0) / tot.n, mean: sig };
  }

  /* ---------- controls ---------- */
  function drawW() {
    $("#drs-w").innerHTML = '<span class="mono cs-k">Weight of each signal (0 = ignore)</span>' + SIG.map(function (s, i) {
      return '<label class="roi-sl"><span class="roi-top"><span>' + esc(s.name) + '</span><b id="drs-w' + i + '-v">' + st.w[i] + '</b></span><input type="range" min="0" max="5" step="1" value="' + st.w[i] + '" data-i="' + i + '"></label>'; }).join("");
  }
  $("#drs-w").addEventListener("input", function (e) { var i = e.target.dataset.i; if (i == null) return; st.w[+i] = Number(e.target.value); $("#drs-w" + i + "-v").textContent = st.w[+i]; $("#drs-best-msg").textContent = ""; touch(); calc(); });
  $("#drs-view").addEventListener("click", function (e) {
    var b = e.target.closest("[data-v]"); if (!b) return; st.view = b.dataset.v; touch();
    Array.prototype.forEach.call($("#drs-view").children, function (x) { x.setAttribute("aria-checked", String(x === b)); }); calc();
  });
  $("#drs-adj").addEventListener("change", function (e) { st.adj = e.target.checked; touch(); calc(); });
  $("#drs-cut").addEventListener("input", function (e) { st.cut = Number(e.target.value); touch(); calc(); });
  $("#drs-even").addEventListener("click", function () { st.w = SIG.map(function () { return 2; }); drawW(); $("#drs-best-msg").textContent = ""; touch(); calc(); });
  $("#drs-best").addEventListener("click", function () {
    touch();
    var val = function (w) { var R = score(st.view, w, st.adj, st.cut); return R.found * 10 - R.fp; }, start = val(st.w), top = null, topV = -1e9;
    [st.w.slice(), [2, 2, 2, 2, 2, 2], [3, 1, 3, 1, 1, 3]].forEach(function (w0) {
      var w = w0.slice(), best = val(w);
      for (var pass = 0; pass < 3; pass++) for (var i = 0; i < SIG.length; i++) for (var v = 0; v <= 5; v++) { var t = w.slice(); t[i] = v; var s = val(t); if (s > best) { best = s; w = t; } }
      if (best > topV) { topV = best; top = w; }
    });
    var better = topV > start; if (better) st.w = top; drawW(); calc();
    $("#drs-best-msg").textContent = (better ? "Found better weights. " : "Your weights are already the best this simple search finds. ") + "They're fitted on this sample, where we know who colludes, so they flatter the result. In real life, fit weights on past confirmed cases and test them on a later period.";
  });

  /* ---------- drawing ---------- */
  var LAB = { dealer: ["Dealers", "colluding dealers found", "dealer"], staff: ["Sales staff", "colluding sales staff found", "sales person"], branch: ["Branches", "branches with a colluding dealer found", "branch"] };
  function plot(R) {
    var W = 520, H = 230, L = 36, Rm = 10, Tp = 10, Bm = 28, ns = R.rows.map(function (x) { return x.e.n; }), lo = Math.log(Math.min.apply(null, ns)), hi = Math.log(Math.max.apply(null, ns));
    var X = function (n) { return L + (Math.log(n) - lo) / ((hi - lo) || 1) * (W - L - Rm); }, Y = function (s) { return H - Bm - s / 100 * (H - Tp - Bm); };
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Risk score against number of loans for each ' + LAB[st.view][2] + '">';
    [0, 50, 100].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3) + '" text-anchor="end">' + v + "</text>"; });
    var cutS = R.rows[R.nStop - 1].score; s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(cutS - 0.5).toFixed(1) + '" y2="' + Y(cutS - 0.5).toFixed(1) + '" class="fat-cap"/>';
    R.rows.slice().reverse().forEach(function (x, i) {
      var onStop = R.rows.indexOf(x) < R.nStop, rr = Math.max(3, Math.min(9, Math.sqrt(x.e.n) / 2.2));
      s += '<circle cx="' + X(x.e.n).toFixed(1) + '" cy="' + Y(x.score).toFixed(1) + '" r="' + rr.toFixed(1) + '" class="' + (onStop ? "drs-stop" : "drs-ok") + (x.e.bad ? " drs-bad" : "") + '"><title>' + esc(x.e.name) + ": score " + x.score + ", " + num(x.e.n) + " loans</title></circle>";
    });
    [Math.exp(lo), Math.exp((lo + hi) / 2), Math.exp(hi)].forEach(function (n, j) { s += '<text x="' + X(n).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + ["start", "middle", "end"][j] + '">' + num(n) + " loans</text>"; });
    return s + "</svg>";
  }
  function why(R) {
    var x = R.rows[0], W = 520, H = 30 + SIG.length * 30, L = 130, mid = L + 50, sc = 150 / 12;
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Contribution of each signal to the top score"><text x="' + L + '" y="14" class="drs-wt">' + esc(x.e.name) + " · score " + x.score + "</text>";
    s += '<line x1="' + mid + '" x2="' + mid + '" y1="22" y2="' + (H - 4) + '" class="cs-zero"/>';
    SIG.forEach(function (g, i) {
      var c = st.w[i] * x.z[g.k], y = 30 + i * 30, w = Math.min(c >= 0 ? 12 : 4, Math.abs(c)) * sc;
      s += '<text x="' + (L - 8) + '" y="' + (y + 13) + '" text-anchor="end" class="drs-sl">' + esc(g.short) + "</text>";
      s += '<rect x="' + (c >= 0 ? mid : mid - w).toFixed(1) + '" y="' + (y + 3) + '" width="' + Math.max(1, w).toFixed(1) + '" height="14" rx="3" class="' + (c >= 0 ? "drs-up" : "drs-dn") + '"/>';
      s += '<text x="' + (c >= 0 ? mid + w + 5 : mid - w - 5).toFixed(1) + '" y="' + (y + 13) + '" text-anchor="' + (c >= 0 ? "start" : "end") + '">' + (g.k === "conc" ? pct(x.rate[g.k]) : pct(x.rate[g.k], 1)) + " vs " + (g.k === "conc" ? pct(R.mean[g.k]) : pct(R.mean[g.k], 1)) + (st.w[i] ? "" : " · ignored") + "</text>";
    });
    return s + "</svg>";
  }
  function table(R) {
    var h = "<thead><tr><th>#</th><th>" + esc(LAB[st.view][0].replace(/s$/, "")) + "</th>" + (st.view === "branch" ? "<th>Dealers</th>" : "<th>Branch</th>") + "<th>Loans</th><th>Score</th><th>Action</th><th>Test answer</th>" + SIG.map(function (s) { return "<th>" + esc(s.short) + "</th>"; }).join("") + "</tr></thead><tbody>";
    R.rows.slice(0, 15).forEach(function (x, i) {
      var e = x.e, act = i < R.nStop ? ["gap", "Stop & review"] : x.score >= 70 ? ["partly", "Watch"] : ["ready", "OK"];
      h += "<tr><td>" + (i + 1) + "</td><td><b>" + esc(e.name) + "</b>" + (e.dealer ? '<small class="kri-u">' + esc(e.dealer) + "</small>" : "") + "</td><td>" + (st.view === "branch" ? e.dealers : esc(BR[e.branch])) + "</td><td>" + num(e.n) + "</td><td><b>" + x.score + '</b></td><td><span class="mr-pill ' + act[0] + '">' + act[1] + "</span></td><td>" + (e.bad ? '<b class="drs-badt">' + (st.view === "branch" ? "has one" : "colluding") + "</b>" : '<span class="an-sub">honest</span>') + "</td>" +
        SIG.map(function (s) { var z = x.z[s.k]; return '<td class="' + (z > 1.5 ? "drs-hi" : "") + '">' + (s.k === "conc" ? pct(x.rate[s.k]) : pct(x.rate[s.k], 1)) + "</td>"; }).join("") + "</tr>";
    });
    return h + "</tbody>";
  }
  function calc() {
    var R = score(st.view, st.w, st.adj, st.cut), lab = LAB[st.view];
    $("#drs-cut-v").textContent = st.cut + "% (" + R.nStop + ")";
    $("#drs-k-found").textContent = R.found + " of " + R.badAll; $("#drs-k-found-l").textContent = lab[1];
    $("#drs-k-found-em").textContent = R.found === R.badAll ? "all of them" : R.badAll - R.found + " still selling"; $("#drs-k-found-em").className = R.found === R.badAll ? "up" : "down";
    $("#drs-k-fp").textContent = R.fp; $("#drs-k-fp-em").textContent = R.fp ? "reviewed and cleared" : "none: a clean list";
    $("#drs-k-loss").textContent = money(R.lossMonth); $("#drs-k-loss-em").textContent = pct(R.fraudShare) + " of all the fraud loss";
    $("#drs-k-vol").textContent = pct(R.vol); $("#drs-k-vol-em").textContent = "while " + R.nStop + " " + (R.nStop === 1 ? lab[2] : lab[0].toLowerCase()) + " are reviewed";
    $("#drs-list-h").textContent = lab[0] + ", riskiest first";
    $("#drs-plot").innerHTML = plot(R); $("#drs-why").innerHTML = why(R); $("#drs-table").innerHTML = table(R);
    $("#drs-story").textContent = "Stopping the top " + st.cut + "% (" + R.nStop + ") for review catches " + R.found + " of the " + R.badAll + " " + lab[1].replace(" found", "") + " and " + pct(R.fraudShare) + " of the fraud loss, about " + money(R.lossMonth) + " a month, while pausing " + pct(R.vol) + " of new lending. " +
      (R.fp > R.found ? "More honest names than guilty ones on the list: tighten the weights or the cut." : R.found < R.badAll ? "Some are still selling: look at which signals they show in the table." : "A tight list: that's what you take to the head of sales.") +
      (st.adj ? "" : " Size isn't allowed for, so small " + lab[0].toLowerCase() + " with a couple of bad loans jump the queue.");
    last = R; if (talkBox) talkBox.akRefresh();
  }

  /* ---------- share, note, talk ---------- */
  (function () {
    var q = new URLSearchParams(location.search), w = q.get("w"), c = Number(q.get("c"));
    if (w && /^[0-5]{6}$/.test(w)) st.w = w.split("").map(Number);
    if (["staff", "branch"].indexOf(q.get("v")) >= 0) { st.view = q.get("v"); Array.prototype.forEach.call($("#drs-view").children, function (x) { x.setAttribute("aria-checked", String(x.dataset.v === st.view)); }); }
    if (q.get("a") === "0") { st.adj = false; $("#drs-adj").checked = false; }
    if (c >= 3 && c <= 25) { st.cut = c; $("#drs-cut").value = c; }
  })();
  function link() { return location.origin + location.pathname + "?v=" + st.view + "&w=" + st.w.join("") + "&a=" + (st.adj ? 1 : 0) + "&c=" + st.cut; }
  function lines() {
    var R = last, lab = LAB[st.view];
    return ["Scoring: " + lab[0].toLowerCase() + " · weights " + SIG.map(function (s, i) { return s.short + " " + st.w[i]; }).join(", ") + (st.adj ? " · allowing for size" : ""),
      "Stop list (top " + st.cut + "%): " + R.found + " of " + R.badAll + " " + lab[1] + ", " + R.fp + " honest · " + pct(R.fraudShare) + " of fraud loss · " + pct(R.vol) + " of lending paused"];
  }
  function facts() {
    var R = last;
    return { data: "illustrative: 60 made-up dealers, 2-3 sales staff each, 12 branches, 6 months; six dealers collude", scoring: LAB[st.view][0], allow_for_size: st.adj, stop_list_top_percent: st.cut,
      weights: SIG.map(function (s, i) { return s.short + " " + st.w[i]; }).join(", "), on_stop_list: R.nStop, colluders_found: R.found + " of " + R.badAll, honest_on_stop_list: R.fp,
      share_of_fraud_loss_on_stop_list: Math.round(R.fraudShare * 1000) / 1000, fraud_loss_a_month_on_stop_list_usd: Math.round(R.lossMonth), share_of_lending_paused: Math.round(R.vol * 1000) / 1000,
      top_three: R.rows.slice(0, 3).map(function (x) { return x.e.name + " (score " + x.score + ")"; }).join("; ") };
  }
  drawW(); calc();
  var noteHolder = $("#drs-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "unified-scorecard", facts: facts });
  var holder = $("#drs-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "unified-scorecard", toolName: "Unified Risk Scorecard", lines: lines, link: link,
    linkNote: "The link in your message reopens the scorecard with your weights. Nothing is stored." });
  window.__drs = { score: score, st: st, DATA: DATA, SIG: SIG };
})();
