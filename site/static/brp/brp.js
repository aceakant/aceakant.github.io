// Board Risk Pack Drafter: this quarter's key risk indicators (KRIs) against triggers and limits, red-amber-green to
// scale, and a one-page board summary: a plain draft in the browser, or a maker-checker AI draft from the Worker's
// /board-pack, which the browser then checks again line by line. Illustrative sample lender; only numbers are sent.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var api = (document.querySelector('meta[name="ak-api"]') || {}).content || "";
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  // the same indicators as the Worker (worker/analyst/src/boardpack.js)
  var K = [
    { id: "cet1", name: "Capital ratio (CET1)", unit: "%", better: "high", dp: 1 },
    { id: "lcr", name: "Liquidity coverage ratio", unit: "%", better: "high", dp: 0 },
    { id: "npl", name: "Loans 90+ days past due", unit: "% of lending", better: "low", dp: 1 },
    { id: "col", name: "Credit losses (annualised)", unit: "% of lending", better: "low", dp: 2 },
    { id: "fraud", name: "Fraud losses this quarter", unit: "m", better: "low", dp: 1, money: true },
    { id: "oprisk", name: "Operational losses this quarter", unit: "m", better: "low", dp: 1, money: true },
    { id: "outage", name: "Critical service downtime", unit: "hours", better: "low", dp: 1 },
    { id: "complaints", name: "Complaints", unit: "per 1,000 customers", better: "low", dp: 1 }];
  var BY = {}; K.forEach(function (k) { BY[k.id] = k; });
  // [last quarter, this quarter, trigger, limit]
  var SAMPLES = {
    quiet: { cet1: [14.0, 14.2, 12.5, 11.0], lcr: [160, 165, 130, 110], npl: [2.2, 2.1, 3.0, 4.0], col: [1.15, 1.10, 1.60, 2.20], fraud: [3.5, 3.2, 5.0, 7.5], oprisk: [0.9, 1.1, 2.0, 4.0], outage: [6.0, 3.5, 8.0, 16.0], complaints: [4.3, 4.1, 6.0, 9.0] },
    credit: { cet1: [13.0, 12.1, 12.5, 11.0], lcr: [150, 142, 130, 110], npl: [3.4, 4.3, 3.0, 4.0], col: [1.60, 2.05, 1.60, 2.20], fraud: [3.3, 3.6, 5.0, 7.5], oprisk: [1.2, 1.4, 2.0, 4.0], outage: [4.0, 5.0, 8.0, 16.0], complaints: [5.2, 6.4, 6.0, 9.0] },
    fraud: { cet1: [13.8, 13.6, 12.5, 11.0], lcr: [158, 150, 130, 110], npl: [2.5, 2.6, 3.0, 4.0], col: [1.25, 1.30, 1.60, 2.20], fraud: [4.6, 8.4, 5.0, 7.5], oprisk: [1.0, 2.6, 2.0, 4.0], outage: [5.0, 18.5, 8.0, 16.0], complaints: [4.4, 7.2, 6.0, 9.0] } };
  var st = { sample: "credit", cur: "$", ai: null, v: {} }, used = false, talkBox = null, last = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fx(k, v) { return Number(v).toFixed(k.dp); }
  function val(k, v) { return k.money ? st.cur + fx(k, v) + "m" : fx(k, v) + (k.unit.charAt(0) === "%" ? k.unit : " " + k.unit); }
  function status(k, v, t, l) { return k.better === "low" ? (v > l ? "red" : v >= t ? "amber" : "green") : (v < l ? "red" : v <= t ? "amber" : "green"); }
  function trend(k, now, prev, t, l) { var tol = Math.abs(t - l) * 0.02, d = now - prev; if (Math.abs(d) <= tol) return "flat"; return (k.better === "low" ? d > 0 : d < 0) ? "worse" : "better"; }
  function headroom(v, t, l) { return (l - v) / (l - t); }
  function lc(n) { return n.charAt(0).toLowerCase() + n.slice(1); }
  function setSample(s) { st.sample = s; K.forEach(function (k) { var a = SAMPLES[s][k.id]; st.v[k.id] = { on: true, last: a[0], now: a[1], trig: a[2], lim: a[3] }; }); }
  setSample("credit");

  /* ---------- the inputs ---------- */
  function drawInputs() {
    var h = "<tr><th>In the pack</th><th>Indicator</th><th>Last quarter</th><th>This quarter</th><th>Trigger</th><th>Limit</th><th>Status</th></tr>";
    K.forEach(function (k) {
      var x = st.v[k.id], step = k.dp ? Math.pow(10, -k.dp) : 1, u = k.money ? st.cur + " m" : k.unit;
      function inp(f, lab) { return '<input type="number" inputmode="decimal" step="' + step + '" min="0" data-id="' + k.id + '" data-f="' + f + '" value="' + fx(k, x[f]) + '" aria-label="' + esc(k.name) + ", " + lab + '">'; }
      h += '<tr data-row="' + k.id + '"' + (x.on ? "" : ' class="off"') + '><td><input type="checkbox" data-on="' + k.id + '"' + (x.on ? " checked" : "") + ' aria-label="Include ' + esc(k.name) + '"></td><td><b>' + esc(k.name) + '</b><small>' + esc(u) + (k.better === "low" ? " · lower is safer" : " · higher is safer") + "</small></td><td>" + inp("last", "last quarter") + "</td><td>" + inp("now", "this quarter") + "</td><td>" + inp("trig", "trigger") + "</td><td>" + inp("lim", "limit") + '</td><td class="brp-st" id="brp-st-' + k.id + '"></td></tr>';
    });
    $("#brp-in").innerHTML = h;
  }

  function rows() {
    var out = [], bad = [];
    K.forEach(function (k) {
      var x = st.v[k.id]; if (!x.on) return;
      var ok = [x.last, x.now, x.trig, x.lim].every(function (n) { return isFinite(n) && n >= 0; }) && (k.better === "low" ? x.trig < x.lim : x.trig > x.lim);
      if (!ok) { bad.push(k); return; }
      out.push({ k: k, last: x.last, now: x.now, trig: x.trig, lim: x.lim, s: status(k, x.now, x.trig, x.lim), sPrev: status(k, x.last, x.trig, x.lim), tr: trend(k, x.now, x.last, x.trig, x.lim), hr: headroom(x.now, x.trig, x.lim), hrPrev: headroom(x.last, x.trig, x.lim) });
    });
    return { rows: out, bad: bad };
  }
  var RANK = { red: 0, amber: 1, green: 2 };
  function ordered(R) { return R.slice().sort(function (a, b) { return RANK[a.s] - RANK[b.s] || a.hr - b.hr; }); }

  /* ---------- charts ---------- */
  function bullets(R) {
    var W = 560, rowH = 44, Tp = 6, L = 8, Rr = 8, H = Tp + Math.max(1, R.length) * rowH + 4;
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Each indicator this quarter and last quarter against its trigger and limit">';
    R.forEach(function (r, i) {
      var k = r.k, vals = [r.now, r.last, r.trig, r.lim], lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.18 || 1;
      lo = Math.max(0, lo - pad); hi += pad;
      var X = function (v) { return L + (v - lo) / (hi - lo) * (W - L - Rr); }, y = Tp + i * rowH, by = y + 17, bh = 12;
      svg += '<text x="' + L + '" y="' + (y + 11) + '" class="rab-lab">' + esc(k.name) + '</text><text x="' + (W - Rr) + '" y="' + (y + 11) + '" text-anchor="end" class="rab-st ' + r.s + '">' + r.s + " · " + esc(val(k, r.now)) + "</text>";
      var zones = k.better === "low" ? [[lo, r.trig, "g"], [r.trig, r.lim, "a"], [r.lim, hi, "r"]] : [[lo, r.lim, "r"], [r.lim, r.trig, "a"], [r.trig, hi, "g"]];
      zones.forEach(function (z) { svg += '<rect x="' + X(z[0]).toFixed(1) + '" y="' + by + '" width="' + Math.max(0, X(z[1]) - X(z[0])).toFixed(1) + '" height="' + bh + '" class="rab-z' + z[2] + '"/>'; });
      var nx = X(r.now), px = X(r.last), cy = by + bh / 2;
      svg += '<line x1="' + px.toFixed(1) + '" x2="' + nx.toFixed(1) + '" y1="' + cy + '" y2="' + cy + '" class="rab-move"/>';
      svg += '<circle cx="' + px.toFixed(1) + '" cy="' + cy + '" r="5" class="brp-prev"><title>Last quarter: ' + esc(val(k, r.last)) + '</title></circle><circle cx="' + nx.toFixed(1) + '" cy="' + cy + '" r="5.5" class="rab-now"><title>This quarter: ' + esc(val(k, r.now)) + "</title></circle>";
      svg += '<text x="' + X(lo).toFixed(1) + '" y="' + (by + bh + 11) + '" class="rab-tick">' + fx(k, lo) + '</text><text x="' + X(hi).toFixed(1) + '" y="' + (by + bh + 11) + '" text-anchor="end" class="rab-tick">' + fx(k, hi) + "</text>";
    });
    $("#brp-bullets").innerHTML = svg + "</svg>";
  }

  function headChart(R) {
    var W = 560, rowH = 30, L = 196, Rr = 14, Tp = 26, H = Tp + Math.max(1, R.length) * rowH + 8, lo = -1, hi = 4;
    var X = function (v) { return L + (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (W - L - Rr); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Headroom to the limit, in trigger-to-limit gaps: ' + R.map(function (r) { return r.k.name + " " + r.hr.toFixed(1); }).join("; ") + '">';
    svg += '<rect x="' + X(lo) + '" y="' + (Tp - 6) + '" width="' + (X(0) - X(lo)).toFixed(1) + '" height="' + (H - Tp - 2) + '" class="rab-zr brp-zone"/><rect x="' + X(0).toFixed(1) + '" y="' + (Tp - 6) + '" width="' + (X(1) - X(0)).toFixed(1) + '" height="' + (H - Tp - 2) + '" class="rab-za brp-zone"/><rect x="' + X(1).toFixed(1) + '" y="' + (Tp - 6) + '" width="' + (X(hi) - X(1)).toFixed(1) + '" height="' + (H - Tp - 2) + '" class="rab-zg brp-zone"/>';
    [[-1, "past"], [0, "limit"], [1, "trigger"], [2, "+1 gap"], [3, "+2"], [4, "+3"]].forEach(function (t) { svg += '<text x="' + X(t[0]).toFixed(1) + '" y="' + (Tp - 10) + '" text-anchor="' + (t[0] === lo ? "start" : t[0] === hi ? "end" : "middle") + '">' + t[1] + "</text>"; });
    ordered(R).forEach(function (r, i) {
      var y = Tp + i * rowH + 14, a = X(r.hrPrev), b = X(r.hr);
      svg += '<text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="rab-lab">' + esc(r.k.name) + "</text>";
      var sg = b > a ? -1 : 1, tip = b + sg * 6; // the tip touches the dot's edge, so the dot doesn't hide it
      if (Math.abs(b - a) > 14) svg += '<line x1="' + a.toFixed(1) + '" x2="' + (tip + sg * 6).toFixed(1) + '" y1="' + y + '" y2="' + y + '" class="brp-arr ' + r.tr + '"/><path d="M' + tip.toFixed(1) + " " + y + "l" + (sg * 7) + " -4.5v9z\" class=\"brp-arrh " + r.tr + '"/>';
      else if (Math.abs(b - a) > 2) svg += '<line x1="' + a.toFixed(1) + '" x2="' + b.toFixed(1) + '" y1="' + y + '" y2="' + y + '" class="brp-arr ' + r.tr + '"/>';
      svg += '<circle cx="' + b.toFixed(1) + '" cy="' + y + '" r="5" class="brp-dot ' + r.s + '"><title>' + esc(r.k.name) + ": headroom " + r.hr.toFixed(2) + " (last quarter " + r.hrPrev.toFixed(2) + ")" + (r.hr < lo || r.hr > hi ? ", off the scale" : "") + "</title></circle>";
      if (r.hr > hi) svg += '<text x="' + (X(hi) - 8) + '" y="' + (y - 7) + '" text-anchor="end">' + r.hr.toFixed(1) + "</text>";
    });
    $("#brp-head").innerHTML = svg + "</svg>";
  }

  /* ---------- the plain draft ---------- */
  var DIR = { low: ["above", "below"], high: ["below", "above"] };
  function line(r) {
    var k = r.k, mv = r.tr === "flat" ? "about the same as last quarter (" + val(k, r.last) + ")" : (r.now > r.last ? "up" : "down") + " from " + val(k, r.last) + " last quarter";
    var pos = r.s === "red" ? DIR[k.better][0] + " its limit of " + val(k, r.lim) : r.s === "amber" ? "past its early-warning trigger of " + val(k, r.trig) + ", still " + DIR[k.better][1] + " its limit of " + val(k, r.lim) : "safely " + DIR[k.better][1] + " its trigger of " + val(k, r.trig) + " (limit " + val(k, r.lim) + ")";
    return k.name + " at " + val(k, r.now) + ", " + mv + "; " + pos + ".";
  }
  function plain(R) {
    var c = { red: 0, amber: 0, green: 0 }; R.forEach(function (r) { c[r.s]++; });
    var O = ordered(R), dec = [];
    O.forEach(function (r) {
      if (r.s === "red") dec.push("Agree the plan to bring " + lc(r.k.name) + " back inside its limit of " + val(r.k, r.lim) + ", with an owner and a date.");
      else if (r.s === "amber" && r.tr === "worse") dec.push("Note that " + lc(r.k.name) + " has passed its trigger and is getting worse; ask management to report back next quarter.");
    });
    var overall = R.length ? c.red + " of " + R.length + " indicators are red, " + c.amber + " amber and " + c.green + " green this quarter." + (c.red ? " The board is asked to act on the red " + (c.red > 1 ? "ones" : "one") + " first." : c.amber ? " Nothing is past its limit, but the amber ones need watching." : " Every indicator is inside its early-warning trigger.") : "Switch on at least three indicators.";
    var h = '<p class="rab-sk mono">Plain draft, filled in from your numbers</p><h4>Board risk summary: this quarter</h4><p>' + esc(overall) + "</p><ul>";
    O.forEach(function (r) { h += '<li><span class="brp-tag ' + r.s + '">' + r.s + "</span> " + esc(line(r)) + "</li>"; });
    h += "</ul>" + (dec.length ? "<p><b>For the board.</b></p><ul>" + dec.slice(0, 4).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul>" : "<p><b>For the board.</b> No decisions needed this quarter.</p>");
    h += '<p class="ainote-cav">Numbers only: this draft doesn\'t know why an indicator moved or what is already being done about it.</p>';
    $("#brp-plain").innerHTML = h;
    return { counts: c, decisions: dec };
  }

  function calc() {
    var RR = rows(), R = RR.rows;
    K.forEach(function (k) { var cell = $("#brp-st-" + k.id), r = R.filter(function (x) { return x.k === k; })[0]; if (!cell) return; cell.innerHTML = !st.v[k.id].on ? "—" : r ? '<span class="brp-tag ' + r.s + '">' + r.s + "</span>" : '<span class="brp-tag off">check</span>'; });
    $("#brp-warn").textContent = RR.bad.length ? "Left out until fixed: " + RR.bad.map(function (k) { return k.name + " (" + (k.better === "low" ? "trigger must be below the limit" : "trigger must be above the limit") + ")"; }).join("; ") + "." : "";
    bullets(R); headChart(R);
    var P = plain(R), c = P.counts, worse = R.filter(function (r) { return r.tr === "worse"; }), close = R.slice().sort(function (a, b) { return a.hr - b.hr; })[0];
    $("#brp-rag").textContent = c.red + " · " + c.amber + " · " + c.green;
    $("#brp-red").textContent = String(c.red);
    $("#brp-red").parentNode.className = c.red ? "bad" : "good";
    $("#brp-red-em").textContent = c.red ? R.filter(function (r) { return r.s === "red"; }).map(function (r) { return lc(r.k.name); }).join(", ") : "nothing past its limit";
    $("#brp-worse").textContent = worse.length + " of " + R.length;
    $("#brp-worse-em").textContent = worse.filter(function (r) { return r.s !== "green" && r.sPrev === "green"; }).length ? worse.filter(function (r) { return r.s !== "green" && r.sPrev === "green"; }).length + " turned from green this quarter" : "";
    $("#brp-close").textContent = close ? close.k.name : "—";
    $("#brp-close-em").textContent = close ? (close.hr < 0 ? "past the limit by " + (-close.hr).toFixed(1) + " gaps" : close.hr.toFixed(1) + " gaps from the limit") : "";
    var story;
    if (R.length < 3) story = "Switch on at least three indicators to make a pack.";
    else {
      story = c.red ? c.red + " indicator" + (c.red > 1 ? "s are" : " is") + " past the limit: " + R.filter(function (r) { return r.s === "red"; }).map(function (r) { return lc(r.k.name) + " at " + val(r.k, r.now) + " against " + val(r.k, r.lim); }).join(", ") + "." : "Nothing is past its limit.";
      var turned = R.filter(function (r) { return RANK[r.s] < RANK[r.sPrev]; });
      if (turned.length) story += " " + turned.length + " got worse in colour this quarter (" + turned.map(function (r) { return lc(r.k.name) + ", " + r.sPrev + " to " + r.s; }).join("; ") + ").";
      if (worse.length) story += " " + worse.length + " of " + R.length + " are moving towards their limits, so next quarter's pack could look worse still.";
      else story += " Nothing is moving towards its limit.";
    }
    $("#brp-story").textContent = story;
    last = { R: R, c: c, worse: worse, close: close, dec: P.decisions };
    if (st.ai) { checkAI(); drawAI(); }
    if (talkBox) talkBox.akRefresh();
  }

  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === v)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-board-risk-pack-use"); } }
  function stale() { if (st.ai) st.ai.stale = true; }
  Array.prototype.forEach.call(document.querySelectorAll("#brp-sample .roi-c"), function (x) { x.addEventListener("click", function () { setSample(x.dataset.s); mark("#brp-sample", "s", x.dataset.s); drawInputs(); touch(); stale(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#brp-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#brp-cur", "c", st.cur); drawInputs(); stale(); calc(); }); });
  $("#brp-in").addEventListener("input", function (e) {
    var i = e.target; if (!i.dataset.f) return;
    var v = Number(i.value); if (i.value === "" || !isFinite(v)) return;
    st.v[i.dataset.id][i.dataset.f] = v; st.sample = null; mark("#brp-sample", "s", "-"); touch(); stale(); calc();
  });
  $("#brp-in").addEventListener("change", function (e) {
    var id = e.target.dataset.on; if (!id) return;
    st.v[id].on = e.target.checked; e.target.closest("tr").className = e.target.checked ? "" : "off"; touch(); stale(); calc();
  });

  /* ---------- the AI summary (maker-checker), checked again here ---------- */
  function payload() { return { currency: CODES[st.cur], kris: last.R.map(function (r) { return { id: r.k.id, now: r.now, last: r.last, trigger: r.trig, limit: r.lim }; }) }; }
  function hasNum(text, k, n) {
    var s = fx(k, n).replace(".", "\\.");
    return new RegExp("(^|[^\\d.])" + s + "(?![\\d])").test(text) || (k.dp && Number(n) === Math.round(n) && new RegExp("(^|[^\\d.])" + Math.round(n) + "(?![\\d.])").test(text));
  }
  function checkAI() { // every line must carry this quarter's exact value and the limit, for the numbers it was drafted from
    var a = st.ai, ok = 0, n = 0; a.lineCheck = {};
    a.summary.items.forEach(function (l) { var x = a.sent[l.kri], k = BY[l.kri]; if (!x || !k) return; n++; var good = hasNum(l.text, k, x.now) && hasNum(l.text, k, x.limit); a.lineCheck[l.kri] = good; if (good) ok++; });
    a.ok = ok; a.n = n;
  }
  function drawAI() {
    var out = $("#brp-ai-out");
    if (!st.ai) { out.hidden = true; out.innerHTML = ""; return; }
    var a = st.ai, s = a.summary, v = { confirmed: 0, corrected: 0, removed: 0 };
    (a.reviews || []).forEach(function (r) { if (r.verdict in v) v[r.verdict]++; });
    var h = '<div class="ainote-memo"><p class="rab-sk mono">Drafted by a maker AI, checked by a checker AI</p><h4>' + esc(s.title) + "</h4><p>" + esc(s.overall) + "</p><ul>";
    s.items.forEach(function (l) { var good = a.lineCheck && a.lineCheck[l.kri]; h += '<li><span class="brp-tag ' + esc(l.status) + '">' + esc(l.status) + "</span> " + esc(l.text) + (good === false ? ' <span class="mr-pill gap">numbers differ from your inputs</span>' : "") + "</li>"; });
    h += "</ul>" + (s.decisions && s.decisions.length ? "<p><b>For the board.</b></p><ul>" + s.decisions.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul>" : "") + (s.caveat ? '<p class="ainote-cav">' + esc(s.caveat) + "</p>" : "") + "</div>";
    h += '<div class="ainote-chips"><span class="mr-pill ' + (a.numbers_match === "yes" ? "ready" : a.numbers_match === "partly" ? "partly" : "gap") + '">Checker AI: ' + (a.numbers_match === "yes" ? "every number matches" : a.numbers_match === "partly" ? "some numbers fixed" : "numbers don't match") + "</span>" +
      '<span class="mr-pill ' + (a.ok === a.n ? "ready" : "gap") + '">Your browser: ' + a.ok + " of " + a.n + " lines carry your exact value and limit</span>" +
      '<span class="mr-pill ready">' + v.confirmed + " confirmed</span>" + (v.corrected ? '<span class="mr-pill partly">' + v.corrected + " corrected</span>" : "") + (v.removed ? '<span class="mr-pill gap">' + v.removed + " removed</span>" : "") + "</div>";
    (a.reviews || []).filter(function (r) { return r.verdict !== "confirmed"; }).forEach(function (r) { h += '<p class="ainote-fix"><b>' + (r.verdict === "removed" ? "Removed" : "Corrected") + " (" + esc(BY[r.part] ? BY[r.part].name : r.part) + "):</b> " + esc(r.note) + "</p>"; });
    if (a.stale) h += '<p class="ainote-fix"><b>Out of date:</b> you have changed the numbers since this was drafted. Draft it again to match.</p>';
    out.innerHTML = h; out.hidden = false;
  }
  function aiLeft(j) { var el = $("#brp-ai-left"); if (j && j.remaining != null) el.textContent = j.remaining > 0 ? j.remaining + " of " + j.free + " free AI drafts left" : "Free AI drafts used"; }
  if (api) fetch(api + "/status?tool=board-pack").then(function (r) { return r.json(); }).then(aiLeft).catch(function () {});
  else { $("#brp-ai-go").disabled = true; $("#brp-ai-left").textContent = "AI drafts aren't switched on here yet; the plain draft above works."; }
  $("#brp-ai-go").addEventListener("click", function () {
    var go = $("#brp-ai-go"), msg = $("#brp-ai-msg");
    if (last.R.length < 3) { msg.textContent = "Switch on at least three indicators first."; return; }
    var body = payload(), sent = {}; body.kris.forEach(function (x) { sent[x.id] = x; });
    go.disabled = true; go.textContent = "Drafting…"; msg.textContent = "The maker AI is drafting your summary, then a checker AI checks every number and status against your inputs. About 20 to 40 seconds.";
    touch();
    fetch(api + "/board-pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        go.disabled = false; go.textContent = "Draft it again";
        if (d && d.summary) { d.sent = sent; st.ai = d; checkAI(); msg.textContent = ""; aiLeft(d); drawAI(); if (window.akTrack) window.akTrack("tool-ai-summary-board-risk-pack"); }
        else msg.textContent = (d && d.error === "not_found") ? "The AI summary service is being switched on. Please try again later; the plain draft above works now." : (d && d.message) || "That didn't finish. Please try again in a minute.";
      })
      .catch(function () { go.disabled = false; go.textContent = "Draft the summary with AI"; msg.textContent = "That didn't finish. Please try again in a minute."; });
  });

  /* ---------- shared link (?v=cet1:13.0:12.1:12.5:11.0,...&k=GBP); an indicator left out of v is switched off ---------- */
  (function () {
    var q = new URLSearchParams(location.search), parts = (q.get("v") || "").split(",").filter(Boolean), got = {};
    parts.forEach(function (p) {
      var a = p.split(":"), k = BY[a[0]], n = a.slice(1).map(Number);
      if (k && n.length === 4 && n.every(function (x) { return isFinite(x) && x >= 0 && x < 1e6; })) { st.v[k.id] = { on: true, last: n[0], now: n[1], trig: n[2], lim: n[3] }; got[k.id] = 1; }
    });
    if (Object.keys(got).length >= 3) { K.forEach(function (k) { if (!got[k.id]) st.v[k.id].on = false; }); st.sample = null; mark("#brp-sample", "s", "-"); }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#brp-cur", "c", k); } });
  })();
  function link() {
    return location.origin + location.pathname + "?v=" + K.filter(function (k) { return st.v[k.id].on; }).map(function (k) { var x = st.v[k.id]; return [k.id, fx(k, x.last), fx(k, x.now), fx(k, x.trig), fx(k, x.lim)].join(":"); }).join(",") + "&k=" + CODES[st.cur];
  }
  function lines() {
    var L = last;
    return ["Sample lender, this quarter: " + L.c.red + " red, " + L.c.amber + " amber, " + L.c.green + " green · " + L.worse.length + " moving towards the limit",
      "Indicators: " + ordered(L.R).map(function (r) { return r.k.name + " " + val(r.k, r.now) + " (" + r.s + ", limit " + val(r.k, r.lim) + ")"; }).join(" · ")];
  }
  drawInputs(); calc();
  var holder = $("#brp-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "board-risk-pack", toolName: "Board Risk Pack Drafter", lines: lines, link: link,
    linkNote: "The link in your message reopens the drafter with your exact indicators, triggers and limits. Nothing is stored." });
  window.__brp = { rows: rows, status: status, trend: trend, headroom: headroom, st: st, K: K, hasNum: hasNum, SAMPLES: SAMPLES };
})();
