// KRI Matrix Builder: fraud risk indicators for the first and second lines of defence, each with an owner,
// amber and red thresholds and an escalation path, on 12 months of made-up data. Runs in the browser only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#kri-set")) return;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var OWNERS = ["Card fraud operations", "Payments fraud operations", "Cheque & branch operations", "Fraud strategy", "Lending operations", "Collections", "Fraud risk (2nd line)", "Credit risk (2nd line)"];

  // hi: true = higher is worse. base/noise/spike shape the made-up 12 months: spike = [month index, extra]
  var PF = {
    pay: { name: "Cards & payments", areas: ["Cards", "Account takeover", "Real-time payments & ACH", "Cheques", "Wires", "Operations", "Whole portfolio"], ind: [
      { id: "cl", name: "Card fraud losses", unit: "bps of spend", type: "KRI", line: 1, area: "Cards", owner: 0, hi: true, a: 6, r: 9, base: 5.2, noise: 0.6, trend: 0.08, spike: [8, 3.2], dp: 1 },
      { id: "ato", name: "Account takeovers", unit: "per 100k accounts", type: "KRI", line: 1, area: "Account takeover", owner: 1, hi: true, a: 12, r: 18, base: 9, noise: 1.4, trend: 0.5, dp: 0 },
      { id: "rtp", name: "Real-time payment & ACH scam losses", unit: "$k a month", type: "KRI", line: 1, area: "Real-time payments & ACH", owner: 1, hi: true, a: 400, r: 650, base: 300, noise: 40, trend: 22, spike: [10, 180], dp: 0 },
      { id: "chq", name: "Cheque fraud stopped before funds released", unit: "%", type: "KPI", line: 1, area: "Cheques", owner: 2, hi: false, a: 85, r: 75, base: 88, noise: 2.5, trend: -0.2, dp: 0 },
      { id: "wire", name: "Wire fraud losses", unit: "$k a month", type: "KRI", line: 1, area: "Wires", owner: 1, hi: true, a: 150, r: 300, base: 90, noise: 30, trend: 0, spike: [5, 260], dp: 0 },
      { id: "bk", name: "Alerts waiting over 24 hours", unit: "%", type: "KPI", line: 1, area: "Operations", owner: 3, hi: true, a: 10, r: 20, base: 7, noise: 2, trend: 0.4, spike: [10, 9], dp: 0 },
      { id: "ed", name: "Fraud caught before the loss", unit: "%", type: "KPI", line: 2, area: "Whole portfolio", owner: 6, hi: false, a: 60, r: 50, base: 64, noise: 2.5, trend: -0.4, dp: 0 },
      { id: "fc", name: "Fraud losses against forecast", unit: "% of forecast", type: "KRI", line: 2, area: "Whole portfolio", owner: 6, hi: true, a: 110, r: 125, base: 100, noise: 5, trend: 1.2, spike: [9, 18, 3], dp: 0 },
      { id: "cf", name: "Control findings past due", unit: "open findings", type: "KRI", line: 2, area: "Whole portfolio", owner: 6, hi: true, a: 3, r: 6, base: 2, noise: 1, trend: 0.25, dp: 0 },
      { id: "rec", name: "Card claims recovered from merchants", unit: "% of disputed value", type: "KPI", line: 1, area: "Cards", owner: 0, hi: false, a: 30, r: 20, base: 34, noise: 3, trend: -0.3, dp: 0 }] },
    lend: { name: "Retail lending", areas: ["Applications", "Documents", "Dealers & sales", "Early defaults", "Collections", "Operations", "Whole portfolio"], ind: [
      { id: "af", name: "Application fraud confirmed", unit: "bps of loans booked", type: "KRI", line: 1, area: "Applications", owner: 4, hi: true, a: 25, r: 40, base: 18, noise: 3, trend: 0.9, spike: [9, 16, 2], dp: 0 },
      { id: "dd", name: "Files with document discrepancies", unit: "%", type: "KRI", line: 1, area: "Documents", owner: 4, hi: true, a: 4, r: 6, base: 3, noise: 0.4, trend: 0.08, dp: 1 },
      { id: "dc", name: "Loans from dealers on the watch list", unit: "% of bookings", type: "KRI", line: 1, area: "Dealers & sales", owner: 3, hi: true, a: 5, r: 8, base: 3.5, noise: 0.6, trend: 0.15, spike: [7, 3], dp: 1 },
      { id: "fpd", name: "First payment missed", unit: "% of new loans", type: "KRI", line: 1, area: "Early defaults", owner: 4, hi: true, a: 2.5, r: 3.5, base: 1.9, noise: 0.25, trend: 0.06, spike: [10, 1.1], dp: 1 },
      { id: "col", name: "Collection fraud cases", unit: "cases a month", type: "KRI", line: 1, area: "Collections", owner: 5, hi: true, a: 15, r: 25, base: 9, noise: 3, trend: 0.3, dp: 0 },
      { id: "ews", name: "Early-warning alerts closed in 30 days", unit: "%", type: "KPI", line: 1, area: "Operations", owner: 3, hi: false, a: 85, r: 70, base: 90, noise: 3, trend: -0.6, dp: 0 },
      { id: "lf", name: "Fraud losses against forecast", unit: "% of forecast", type: "KRI", line: 2, area: "Whole portfolio", owner: 6, hi: true, a: 110, r: 125, base: 98, noise: 5, trend: 1.4, spike: [9, 17, 3], dp: 0 },
      { id: "au", name: "Audit and regulator findings past due", unit: "open findings", type: "KRI", line: 2, area: "Whole portfolio", owner: 7, hi: true, a: 2, r: 4, base: 1, noise: 0.8, trend: 0.15, dp: 0 }] }
  };

  var st = { pf: "pay", m: 10, cfg: {} }, used = false, talkBox = null;
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function series(x, k) {
    var r = rng(97 + k * 13), out = [];
    for (var m = 0; m < 12; m++) { var z = (r() + r() + r() - 1.5) * 1.4, v = x.base + x.trend * m + z * x.noise; if (x.spike) { var n = x.spike[2] || 1; if (m >= x.spike[0] && m < x.spike[0] + n) v += x.spike[1]; else if (m === x.spike[0] + n) v += x.spike[1] * 0.45; } out.push(Math.max(0, +v.toFixed(x.dp))); }
    return out;
  }
  function list() {
    return PF[st.pf].ind.map(function (x, k) {
      var c = st.cfg[st.pf + ":" + x.id] || {};
      return { x: x, on: c.on !== false, a: c.a != null ? c.a : x.a, r: c.r != null ? c.r : x.r, owner: c.owner != null ? c.owner : x.owner, line: c.line || x.line, v: series(x, k) };
    });
  }
  function rag(I, v) { return I.x.hi ? (v >= I.r ? "red" : v >= I.a ? "amber" : "green") : (v <= I.r ? "red" : v <= I.a ? "amber" : "green"); }
  function fmt(I, v) { return v.toFixed(I.x.dp); }
  function withU(I, v) { return fmt(I, v) + (I.x.unit.charAt(0) === "%" ? "" : " ") + I.x.unit; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-kri-matrix"); } }
  function cfg(id) { var k = st.pf + ":" + id; return st.cfg[k] || (st.cfg[k] = {}); }

  /* ---------- step 1 ---------- */
  function drawSet() {
    var h = "<thead><tr><th></th><th>Indicator</th><th>Type</th><th>Line</th><th>Owner</th><th>Amber at</th><th>Red at</th></tr></thead><tbody>";
    list().forEach(function (I) {
      var x = I.x;
      h += '<tr class="' + (I.on ? "" : "kri-off") + '"><td><input type="checkbox" data-id="' + x.id + '" data-k="on"' + (I.on ? " checked" : "") + ' aria-label="Include ' + esc(x.name) + '"></td>' +
        "<td><b>" + esc(x.name) + '</b><small class="kri-u">' + esc(x.unit) + (x.hi ? "" : " · higher is better") + " · " + esc(x.area) + "</small></td>" +
        '<td><span class="kri-t kri-' + x.type.toLowerCase() + '">' + x.type + "</span></td>" +
        '<td><select data-id="' + x.id + '" data-k="line" aria-label="Line of defence"><option value="1"' + (I.line === 1 ? " selected" : "") + '>1st</option><option value="2"' + (I.line === 2 ? " selected" : "") + ">2nd</option></select></td>" +
        '<td><select data-id="' + x.id + '" data-k="owner" aria-label="Owner"><option value="-1"' + (I.owner < 0 ? " selected" : "") + ">No owner</option>" + OWNERS.map(function (o, i) { return '<option value="' + i + '"' + (i === I.owner ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></td>" +
        '<td><input type="number" class="kri-n" step="any" data-id="' + x.id + '" data-k="a" value="' + I.a + '" aria-label="Amber threshold"></td>' +
        '<td><input type="number" class="kri-n" step="any" data-id="' + x.id + '" data-k="r" value="' + I.r + '" aria-label="Red threshold"></td></tr>';
    });
    $("#kri-set").innerHTML = h + "</tbody>";
  }
  $("#kri-set").addEventListener("change", function (e) {
    var t = e.target, id = t.dataset.id, k = t.dataset.k; if (!id) return; touch();
    var c = cfg(id);
    if (k === "on") c.on = t.checked; else if (k === "line") c.line = Number(t.value); else if (k === "owner") c.owner = Number(t.value);
    else { var v = Number(t.value); if (isFinite(v)) c[k] = v; }
    if (k === "on") drawSet(); draw();
  });

  /* ---------- step 2 ---------- */
  function drawHeat(L) {
    var h = '<thead><tr><th class="kri-hn">Indicator</th><th class="kri-hl">Line</th>' + MONTHS.map(function (m, i) { return '<th><button type="button" class="kri-m' + (i === st.m ? " on" : "") + '" data-m="' + i + '" aria-pressed="' + (i === st.m) + '">' + m + "</button></th>"; }).join("") + "</tr></thead><tbody>";
    L.forEach(function (I) {
      if (!I.on) return;
      h += '<tr><th class="kri-hn">' + esc(I.x.name) + '</th><td class="kri-hl">' + (I.line === 1 ? "1st" : "2nd") + "</td>" + I.v.map(function (v, i) { return '<td class="kri-c ' + rag(I, v) + (i === st.m ? " sel" : "") + '" title="' + esc(I.x.name + ", " + MONTHS[i] + ": " + withU(I, v)) + '">' + fmt(I, v) + "</td>"; }).join("") + "</tr>";
    });
    $("#kri-heat").innerHTML = h + "</tbody>";
  }
  $("#kri-heat").addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; st.m = Number(b.dataset.m); touch(); draw(); });

  /* ---------- step 3 ---------- */
  function escalations(L) {
    var out = { owner: [], forum: [], board: [] };
    L.forEach(function (I) {
      if (!I.on) return;
      var c = rag(I, I.v[st.m]), streak = 0;
      for (var m = st.m; m >= 0 && rag(I, I.v[m]) === "red"; m--) streak++;
      var prev = st.m > 0 ? rag(I, I.v[st.m - 1]) : "green", who = I.owner >= 0 ? OWNERS[I.owner] : "nobody (no owner set)";
      var item = { name: I.x.name, val: withU(I, I.v[st.m]), who: who, line: I.line, noOwner: I.owner < 0 };
      if (c === "amber") out.owner.push(item);
      if (c === "red") out.forum.push(item);
      if (c === "red" && (streak >= 3 || (I.line === 2 && prev === "red"))) out.board.push(Object.assign({ why: streak >= 3 ? "red " + streak + " months running" : "second-line indicator red twice in a row" }, item));
    });
    return out;
  }
  function health(L) {
    var on = L.filter(function (I) { return I.on; }), areas = PF[st.pf].areas;
    var missing = areas.filter(function (a) { return !on.some(function (I) { return I.x.area === a; }); });
    var c = [
      [!missing.length, "Every risk area has an indicator", missing.length ? "Missing: " + missing.join(", ") + "." : "All " + areas.length + " areas covered."],
      [on.some(function (I) { return I.line === 1; }) && on.some(function (I) { return I.line === 2; }), "Both lines of defence have indicators", on.filter(function (I) { return I.line === 2; }).length + " second-line and " + on.filter(function (I) { return I.line === 1; }).length + " first-line indicators."],
      [on.every(function (I) { return I.owner >= 0; }), "Every indicator has a named owner", on.filter(function (I) { return I.owner < 0; }).map(function (I) { return I.x.name; }).join(", ") || "All owned."],
      [on.every(function (I) { return I.x.hi ? I.a < I.r : I.a > I.r; }), "Amber comes before red", on.filter(function (I) { return !(I.x.hi ? I.a < I.r : I.a > I.r); }).map(function (I) { return I.x.name; }).join(", ") || "All thresholds in the right order."],
      [on.some(function (I) { return I.x.type === "KRI"; }) && on.some(function (I) { return I.x.type === "KPI"; }), "Both risk (KRI) and performance (KPI) measures", on.filter(function (I) { return I.x.type === "KRI"; }).length + " KRIs, " + on.filter(function (I) { return I.x.type === "KPI"; }).length + " KPIs."],
      [on.every(function (I) { return I.line !== 2 || I.owner >= 6 || I.owner < 0; }), "Second-line indicators are owned by the second line", on.filter(function (I) { return I.line === 2 && I.owner >= 0 && I.owner < 6; }).map(function (I) { return I.x.name; }).join(", ") || "Independent oversight holds."]
    ];
    return c;
  }
  function lane(t, cls, items, empty, extra) {
    return '<div class="kri-lane ' + cls + '"><span class="mono">' + t + "</span>" + (items.length ? "<ul>" + items.map(function (i) {
      return "<li><b>" + esc(i.name) + "</b> " + esc(i.val) + '<small class="' + (i.noOwner ? "kri-bad" : "") + '">' + (i.why ? esc(i.why) + " · " : "") + (i.line === 2 ? "2nd line · " : "1st line · ") + esc(extra(i)) + "</small></li>"; }).join("") + "</ul>" : '<p class="an-sub">' + empty + "</p>") + "</div>";
  }
  var last = null;
  function draw() {
    var L = list(), E = escalations(L), H = health(L), ok = H.filter(function (c) { return c[0]; }).length;
    drawHeat(L);
    $("#kri-esc-h").textContent = "What happens in " + MONTHS[st.m];
    $("#kri-esc").innerHTML = lane("Amber · owner acts within 30 days", "amber", E.owner, "Nothing amber.", function (i) { return i.who; }) +
      lane("Red · CRO risk forum this month", "red", E.forum, "Nothing red. A quiet month.", function (i) { return i.who + " presents"; }) +
      lane("Board risk committee", "board", E.board, "Nothing for the board.", function (i) { return "CRO reports"; });
    $("#kri-checks").innerHTML = H.map(function (c) { return '<li class="' + (c[0] ? "ok" : "bad") + '"><span aria-hidden="true">' + (c[0] ? "✓" : "✕") + "</span><b>" + esc(c[1]) + "</b><small>" + esc(c[2]) + "</small></li>"; }).join("");
    var on = L.filter(function (I) { return I.on; }).length;
    $("#kri-k-red").textContent = E.forum.length; $("#kri-k-red-em").textContent = "of " + on + " indicators · " + MONTHS[st.m];
    $("#kri-k-amber").textContent = E.owner.length; $("#kri-k-amber-em").textContent = E.owner.length ? "owners act within 30 days" : "none";
    $("#kri-k-board").textContent = E.board.length; $("#kri-k-board-em").textContent = E.board.length ? "persistent or oversight red" : "nothing persistent";
    $("#kri-k-cov").textContent = ok + "/" + H.length; $("#kri-k-cov-em").textContent = ok === H.length ? "fit for the CRO forum" : "fix the gaps below"; $("#kri-k-cov-em").className = ok === H.length ? "up" : "down";
    last = { L: L, E: E, H: H, ok: ok };
    if (talkBox) talkBox.akRefresh();
  }

  $("#kri-pf").addEventListener("click", function (e) {
    var b = e.target.closest("[data-p]"); if (!b) return; st.pf = b.dataset.p; touch();
    Array.prototype.forEach.call($("#kri-pf").children, function (x) { x.setAttribute("aria-checked", String(x === b)); });
    drawSet(); draw();
  });
  $("#kri-csv").addEventListener("click", function () {
    touch();
    var rows = [["Indicator", "Unit", "Type", "Line", "Area", "Owner", "Amber", "Red"].concat(MONTHS)];
    last.L.filter(function (I) { return I.on; }).forEach(function (I) { rows.push([I.x.name, I.x.unit, I.x.type, I.line === 1 ? "1st" : "2nd", I.x.area, I.owner >= 0 ? OWNERS[I.owner] : "", I.a, I.r].concat(I.v.map(function (v, i) { return fmt(I, v) + " (" + rag(I, v) + ")"; }))); });
    var csv = rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "kri-matrix-" + st.pf + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  });

  /* ---------- share, note, talk ---------- */
  (function () { var q = new URLSearchParams(location.search), m = Number(q.get("m")); if (q.get("p") === "lend") { st.pf = "lend"; Array.prototype.forEach.call($("#kri-pf").children, function (x) { x.setAttribute("aria-checked", String(x.dataset.p === "lend")); }); } if (q.get("m") && m >= 0 && m < 12) st.m = m; })();
  function link() { return location.origin + location.pathname + "?p=" + st.pf + "&m=" + st.m; }
  function lines() {
    var E = last.E;
    return ["Portfolio: " + PF[st.pf].name + " · " + last.L.filter(function (I) { return I.on; }).length + " indicators · matrix health " + last.ok + "/" + last.H.length,
      MONTHS[st.m] + ": " + E.forum.length + " red for the CRO forum" + (E.forum.length ? " (" + E.forum.map(function (i) { return i.name; }).join(", ") + ")" : "") + " · " + E.owner.length + " amber · " + E.board.length + " for the board"];
  }
  function facts() {
    var E = last.E, f = { data: "illustrative: made-up 12 months of fraud indicators for a " + PF[st.pf].name.toLowerCase() + " portfolio", month: MONTHS[st.m],
      indicators_in_matrix: last.L.filter(function (I) { return I.on; }).length, red_this_month: E.forum.map(function (i) { return i.name + " " + i.val; }).join("; ") || "none",
      amber_this_month: E.owner.map(function (i) { return i.name + " " + i.val; }).join("; ") || "none", for_board_risk_committee: E.board.map(function (i) { return i.name + " (" + i.why + ")"; }).join("; ") || "none",
      matrix_health_checks_passed: last.ok + " of " + last.H.length, matrix_gaps: last.H.filter(function (c) { return !c[0]; }).map(function (c) { return c[1] + ": " + c[2]; }).join("; ") || "none" };
    return f;
  }
  drawSet(); draw();
  var noteHolder = $("#kri-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "kri-matrix", facts: facts });
  var holder = $("#kri-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "kri-matrix", toolName: "KRI Matrix Builder", lines: lines, link: link,
    linkNote: "The link in your message reopens the matrix on your portfolio and month. Nothing is stored." });
  window.__kri = { list: list, escalations: escalations, health: health, st: st, rag: rag };
})();
