// Risk Function Maturity Check: 10 questions across 5 areas, a maturity score by area, the gaps against an aim, and a
// 90-day plan that fits the team's time and budget. Runs entirely in the browser, no AI. Illustrative planning figures.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var LV = ["", "Basic", "Developing", "Established", "Leading"];
  var AREAS = [
    { id: "strategy", name: "Strategy" }, { id: "data", name: "Data" }, { id: "models", name: "Models" },
    { id: "governance", name: "Governance" }, { id: "people", name: "People" }];
  var WEIGHTS = {
    digital: { strategy: 1.0, data: 1.3, models: 1.4, governance: 1.0, people: 1.0 },
    bank: { strategy: 1.2, data: 1.1, models: 1.0, governance: 1.4, people: 1.0 },
    payments: { strategy: 1.0, data: 1.4, models: 1.1, governance: 1.0, people: 1.2 } };
  var ORG = { digital: "digital lender", bank: "bank", payments: "payments firm" };
  var STEPV = [0, 1.5, 1.2, 1.0]; // value of a first, second and third step up
  var START = [0, 0, 2, 4];       // the week each kind of step starts (0 = week 1)
  // each question: four answers, then one action per step up: [text, team days, outside spend in thousands, weeks]
  var Q = [
    { id: "s1", area: "strategy", t: "Risk appetite", a: ["Not written down; limits live in people's heads", "Written, but rarely used when decisions are made", "Board-approved limits and triggers, reviewed yearly, cascaded to business limits", "Drives planning and pricing; tracked monthly with early-warning triggers"],
      act: [["Draft a one-page risk appetite with 6 to 8 board limits", 12, 0, 6], ["Add early-warning triggers and cascade limits to each business line", 15, 10, 8], ["Link appetite to the plan and pricing; report usage monthly", 20, 25, 9]] },
    { id: "s2", area: "strategy", t: "Risk in planning and new products", a: ["Risk hears about new products at launch", "Consulted on the big launches only", "A formal new-product process with a risk sign-off", "Risk-adjusted returns decide where the firm grows"],
      act: [["Set up a simple new-product checklist with risk sign-off", 6, 0, 4], ["Run every launch and big change through a product approval forum", 10, 0, 6], ["Measure risk-adjusted return by product and use it in the plan", 18, 30, 9]] },
    { id: "d1", area: "data", t: "Risk data and reporting", a: ["Spreadsheets built by hand; the month-end pack takes weeks", "Partly automated; numbers often reconciled afterwards", "One reporting source with data owners; the pack is ready in days", "Daily, automated, one version of the truth, traceable to source"],
      act: [["List the 20 numbers the board sees and where each comes from", 10, 0, 5], ["Automate the month-end risk pack from one reporting source", 25, 60, 10], ["Daily risk data with lineage from source to report", 35, 120, 9]] },
    { id: "d2", area: "data", t: "Data quality controls", a: ["Problems are found when a report looks wrong", "Ad-hoc checks on a few key fields", "Written rules, owners and a quality score, tracked monthly", "Automated checks at source; issues fixed at the root, with deadlines"],
      act: [["Agree owners and 10 quality checks for the critical fields", 8, 0, 4], ["Score data quality monthly and track issues to closure", 14, 15, 7], ["Automate checks at source with service levels for fixes", 22, 50, 9]] },
    { id: "m1", area: "models", t: "Model inventory and validation", a: ["No full list of the models in use", "A list exists; validation is patchy", "Full inventory, risk-tiered, with independent validation", "Ongoing monitoring with drift triggers and clear rules to retire models"],
      act: [["Build a model inventory with owners and a risk tier", 8, 0, 4], ["Validate every high-tier model independently", 25, 60, 10], ["Monitor stability and power monthly with drift triggers", 15, 20, 8]] },
    { id: "m2", area: "models", t: "Analytics and AI", a: ["Rules and judgement only", "A few scorecards, mostly bought in", "In-house credit and fraud models, monitored", "AI and machine learning with explainability and fairness testing"],
      act: [["Pick one decision to score and set up its data", 12, 10, 6], ["Build and monitor an in-house credit or fraud model", 30, 40, 10], ["Add explainability, fairness tests and AI governance", 20, 35, 8]] },
    { id: "g1", area: "governance", t: "Three lines of defence", a: ["Who owns which risk is unclear", "Roles are defined on paper", "The business owns risk, risk challenges, audit checks independently", "Challenge is evidenced and acted on; escalation is clear and used"],
      act: [["Write a one-page who-owns-what for the top 10 risks", 6, 0, 3], ["Set up risk-and-control self-assessments in the business", 18, 15, 8], ["Record second-line challenge and track it to action", 10, 0, 6]] },
    { id: "g2", area: "governance", t: "Board and committee reporting", a: ["Long packs with no clear asks", "A regular pack, mostly looking back", "Key risk indicators against limits, red-amber-green, with actions", "Forward-looking with scenarios; decisions minuted and tracked"],
      act: [["Cut the board pack to the key indicators and the decisions needed", 5, 0, 3], ["Report indicators against limits with red-amber-green and owners", 8, 5, 5], ["Add scenarios and a tracker of board decisions", 12, 10, 7]] },
    { id: "p1", area: "people", t: "Skills and capacity", a: ["A few generalists, stretched thin", "Key roles filled; gaps in data and analytics", "The right mix of risk, data and analytics, with a training plan", "A strong bench, succession for key roles, moves with the business"],
      act: [["Map skills against needs and fill the most urgent gap", 6, 40, 6], ["Hire or train for data and analytics; agree a training plan", 10, 60, 10], ["Succession plans and rotations with the business", 8, 15, 8]] },
    { id: "p2", area: "people", t: "Risk culture", a: ["Risk is seen as the department of no", "Issues are raised late, and reluctantly", "Issues and near misses are raised early", "People are recognised for raising risks; risk is in everyone's goals"],
      act: [["Leaders talk openly about one recent near miss; set up an easy way to report", 4, 0, 3], ["Track near misses and how fast issues are raised", 8, 5, 6], ["Put risk behaviours into goals and recognition", 10, 10, 8]] }];
  var BY = {}; Q.forEach(function (q) { BY[q.id] = q; });
  var SAMPLES = {
    fintech: { s1: 1, s2: 2, d1: 2, d2: 1, m1: 1, m2: 3, g1: 1, g2: 2, p1: 2, p2: 3 },
    lender: { s1: 2, s2: 2, d1: 2, d2: 2, m1: 2, m2: 2, g1: 3, g2: 2, p1: 2, p2: 2 },
    bank: { s1: 3, s2: 3, d1: 2, d2: 3, m1: 3, m2: 2, g1: 3, g2: 3, p1: 3, p2: 2 } };
  var TOP = { digital: ["models", "data"], bank: ["governance", "strategy"], payments: ["data", "people"] };
  var BUD = 25; // thousands per step of the budget slider
  var st = { sample: "lender", org: "digital", aim: 3, cur: "$", days: 120, bud: 6, ans: {} }, used = false, talkBox = null, last = null;
  Object.keys(SAMPLES.lender).forEach(function (k) { st.ans[k] = SAMPLES.lender[k]; });

  function money(k) { var v = k * 1000; return v >= 1e6 ? st.cur + (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "m" : v ? st.cur + Math.round(v / 1000) + "k" : st.cur + "0"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  /* ---------- the assessment ---------- */
  function aimOf(q) { return st.aim === 4 && TOP[st.org].indexOf(q.area) >= 0 ? 4 : 3; }
  function assess() {
    var W = WEIGHTS[st.org], acts = [], gapW = 0, gapN = 0;
    Q.forEach(function (q) {
      var now = st.ans[q.id], aim = aimOf(q), gap = Math.max(0, aim - now);
      gapW += gap * W[q.area]; gapN += gap;
      if (gap > 0) { var a = q.act[now - 1]; acts.push({ q: q, from: now, to: now + 1, text: a[0], days: a[1], spend: a[2], weeks: a[3], value: W[q.area] * STEPV[now] }); }
    });
    // pick by value for the share of time and budget used, while both last (a question moves one step at most)
    var D = st.days, B = st.bud * BUD, useD = 0, useB = 0;
    acts.forEach(function (a) { a.ratio = a.value / (a.days / Math.max(1, D) + (B > 0 ? a.spend / B : (a.spend > 0 ? 99 : 0)) + 1e-9); });
    var order = acts.slice().sort(function (a, b) { return b.ratio - a.ratio || b.value - a.value; }), picked = [], skipped = [];
    order.forEach(function (a) {
      if (useD + a.days <= D && useB + a.spend <= B) { useD += a.days; useB += a.spend; a.start = START[a.from]; a.end = Math.min(13, a.start + a.weeks); picked.push(a); }
      else skipped.push(a);
    });
    picked.sort(function (a, b) { return a.start - b.start || b.value - a.value; });
    var areas = AREAS.map(function (ar) {
      var qs = Q.filter(function (q) { return q.area === ar.id; }), now = 0, after = 0, aim = 0;
      qs.forEach(function (q) { now += st.ans[q.id]; aim += aimOf(q); after += st.ans[q.id] + (picked.some(function (a) { return a.q === q; }) ? 1 : 0); });
      return { id: ar.id, name: ar.name, now: now / qs.length, after: after / qs.length, aim: aim / qs.length, w: W[ar.id], gap: Math.max(0, aim - now) / qs.length };
    });
    var overall = areas.reduce(function (s, a) { return s + a.now; }, 0) / areas.length, overallAfter = areas.reduce(function (s, a) { return s + a.after; }, 0) / areas.length;
    var closedW = picked.reduce(function (s, a) { return s + WEIGHTS[st.org][a.q.area]; }, 0);
    var weak = areas.slice().sort(function (a, b) { return (b.gap * b.w) - (a.gap * a.w) || a.now - b.now; })[0];
    return { areas: areas, overall: overall, overallAfter: overallAfter, gapW: gapW, gapN: gapN, picked: picked, skipped: skipped, useD: useD, useB: useB, closedW: closedW, weak: weak, acts: acts };
  }

  /* ---------- charts ---------- */
  function areaChart(R) {
    var W = 560, rowH = 40, L = 96, Rr = 34, Tp = 22, H = Tp + R.areas.length * rowH + 16;
    var X = function (v) { return L + v / 4 * (W - L - Rr); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Maturity by area on a scale of 0 to 4: ' + R.areas.map(function (a) { return a.name + " " + f1(a.now) + " today, " + f1(a.after) + " after 90 days, aim " + f1(a.aim); }).join("; ") + '">';
    [0, 1, 2, 3, 4].forEach(function (v) { svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (Tp - 4) + '" y2="' + (H - 14) + '" class="cs-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (Tp - 8) + '" text-anchor="middle">' + v + (v ? " " + LV[v] : "") + "</text>"; });
    R.areas.forEach(function (a, i) {
      var y = Tp + i * rowH + 6, bh = 18;
      svg += '<text x="' + (L - 8) + '" y="' + (y + 13) + '" text-anchor="end" class="rfm-al">' + esc(a.name) + "</text>";
      if (a.after > a.now) svg += '<rect x="' + X(a.now).toFixed(1) + '" y="' + y + '" width="' + (X(a.after) - X(a.now)).toFixed(1) + '" height="' + bh + '" class="rfm-after"><title>After 90 days: ' + f1(a.after) + "</title></rect>";
      svg += '<rect x="' + X(0).toFixed(1) + '" y="' + y + '" width="' + (X(a.now) - X(0)).toFixed(1) + '" height="' + bh + '" class="rfm-now' + (a.id === R.weak.id && R.weak.gap > 0 ? " weak" : "") + '"><title>Today: ' + f1(a.now) + "</title></rect>";
      svg += '<line x1="' + X(a.aim).toFixed(1) + '" x2="' + X(a.aim).toFixed(1) + '" y1="' + (y - 4) + '" y2="' + (y + bh + 4) + '" class="rfm-aim"/>';
      svg += '<text x="' + (X(Math.max(a.after, a.aim)) + 6).toFixed(1) + '" y="' + (y + 13) + '" class="rfm-v">' + f1(a.now) + (a.after > a.now ? "→" + f1(a.after) : "") + "</text>";
    });
    $("#rfm-areas").innerHTML = svg + "</svg>";
  }

  function gantt(R) {
    var P = R.picked, W = 560, rowH = 32, L = 8, Rr = 8, Tp = 22, H = Tp + Math.max(1, P.length) * rowH + 20;
    var X = function (w) { return L + w / 13 * (W - L - Rr); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + (P.length ? "90-day plan: " + P.map(function (a) { return a.text + ", weeks " + (a.start + 1) + " to " + a.end; }).join("; ") : "No actions fit the time and budget") + '">';
    [0, 2, 4, 6, 8, 10, 12, 13].forEach(function (w) { svg += '<line x1="' + X(w).toFixed(1) + '" x2="' + X(w).toFixed(1) + '" y1="' + (Tp - 4) + '" y2="' + (H - 16) + '" class="cs-grid"/>' + (w < 13 ? '<text x="' + (X(w) + 2).toFixed(1) + '" y="' + (Tp - 8) + '">wk ' + (w + 1) + "</text>" : ""); });
    if (!P.length) svg += '<text x="' + (W / 2) + '" y="' + (Tp + 18) + '" text-anchor="middle" class="rfm-al">Nothing fits yet: add team time or budget, or raise your aim.</text>';
    P.forEach(function (a, i) { // the label sits above its bar, so it is never squeezed or cut off
      var y = Tp + i * rowH, x0 = X(a.start), x1 = X(a.end), label = a.q.t + " → " + LV[a.to], fits = x0 + label.length * 5.8 <= W - 2;
      svg += '<text x="' + (fits ? x0 : W - 2).toFixed(1) + '" y="' + (y + 10) + '"' + (fits ? "" : ' text-anchor="end"') + ' class="rfm-bt">' + esc(label) + "</text>";
      svg += '<rect x="' + x0.toFixed(1) + '" y="' + (y + 14) + '" width="' + (x1 - x0).toFixed(1) + '" height="12" rx="4" class="rfm-bar s' + a.from + '"><title>' + esc(a.text) + ": weeks " + (a.start + 1) + "–" + a.end + ", " + a.days + " team days, " + money(a.spend) + "</title></rect>";
    });
    svg += '<text x="' + X(0) + '" y="' + (H - 4) + '">' + R.useD + " of " + st.days + " team days · " + money(R.useB) + " of " + money(st.bud * BUD) + "</text>";
    $("#rfm-gantt").innerHTML = svg + "</svg>";
  }

  function planTable(R) {
    var tb = $("#rfm-plan"); tb.innerHTML = "";
    var head = ["Weeks", "Action", "Area · question", "Step", "Team days", "Outside spend"];
    var trh = document.createElement("tr"); head.forEach(function (h) { var th = document.createElement("th"); th.textContent = h; trh.appendChild(th); }); tb.appendChild(trh);
    R.picked.forEach(function (a) {
      var r = document.createElement("tr");
      [(a.start + 1) + "–" + a.end, a.text, AREAS.filter(function (x) { return x.id === a.q.area; })[0].name + " · " + a.q.t, LV[a.from] + " → " + LV[a.to], String(a.days), money(a.spend)].forEach(function (c) { var td = document.createElement("td"); td.textContent = c; r.appendChild(td); });
      tb.appendChild(r);
    });
    if (!R.picked.length) { var r = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 6; td.textContent = R.acts.length ? "No action fits the time and budget you set." : "No gaps against your aim: you're there. Try aiming higher."; r.appendChild(td); tb.appendChild(r); }
    var left = R.skipped.slice().sort(function (a, b) { return b.value - a.value; });
    $("#rfm-left").textContent = left.length ? "Next in line, once time or budget allows: " + left.slice(0, 3).map(function (a) { return a.text.charAt(0).toLowerCase() + a.text.slice(1) + " (" + a.days + " days, " + money(a.spend) + ")"; }).join("; ") + "." : "";
  }

  /* ---------- the questions ---------- */
  function drawQs() {
    var h = "";
    AREAS.forEach(function (ar) {
      h += '<fieldset class="rfm-area"><legend class="mono">' + ar.name + "</legend>";
      Q.filter(function (q) { return q.area === ar.id; }).forEach(function (q) {
        h += '<label class="rfm-q"><span>' + esc(q.t) + '</span><select data-q="' + q.id + '" aria-label="' + esc(q.t) + '">' + q.a.map(function (t, i) { return '<option value="' + (i + 1) + '"' + (st.ans[q.id] === i + 1 ? " selected" : "") + ">" + (i + 1) + " " + LV[i + 1] + ": " + esc(t) + "</option>"; }).join("") + "</select></label>";
      });
      h += "</fieldset>";
    });
    $("#rfm-qs").innerHTML = h;
  }

  function calc() {
    $("#rfm-days-v").textContent = st.days + " days";
    $("#rfm-bud-v").textContent = money(st.bud * BUD);
    var R = assess(); last = R;
    areaChart(R); gantt(R); planTable(R);
    $("#rfm-overall").textContent = f1(R.overall);
    $("#rfm-overall-em").textContent = LV[Math.max(1, Math.min(4, Math.floor(R.overall + 1e-9)))] + (R.overallAfter > R.overall ? " · " + f1(R.overallAfter) + " after 90 days" : "");
    $("#rfm-weak").textContent = R.weak.gap > 0 ? R.weak.name : "None";
    $("#rfm-weak-em").textContent = R.weak.gap > 0 ? f1(R.weak.now) + " today, aim " + f1(R.weak.aim) : "every area meets your aim";
    $("#rfm-gaps").textContent = String(R.gapN);
    $("#rfm-gaps").nextElementSibling.textContent = "steps up to reach your aim, across " + Q.filter(function (q) { return aimOf(q) > st.ans[q.id]; }).length + " questions";
    $("#rfm-gaps-em").textContent = "weighted for a " + ORG[st.org] + ": " + f1(R.gapW);
    $("#rfm-closed").textContent = R.picked.length + " of " + R.acts.length;
    $("#rfm-closed-em").textContent = R.useD + " team days · " + money(R.useB);
    $("#rfm-closed").parentNode.className = R.acts.length && R.picked.length === R.acts.length ? "good" : "";
    var story;
    if (!R.acts.length) story = "Every answer already meets your aim. Either you're in great shape, or the answers are kinder than the evidence. Try aiming for Leading where it counts.";
    else {
      story = "Overall you are at " + f1(R.overall) + " of 4 (" + LV[Math.max(1, Math.floor(R.overall + 1e-9))].toLowerCase() + "). For a " + ORG[st.org] + ", the biggest weighted gap is " + R.weak.name.toLowerCase() + " (" + f1(R.weak.now) + " against an aim of " + f1(R.weak.aim) + ").";
      if (R.picked.length) {
        var first = R.picked[0];
        story += " With " + st.days + " team days and " + money(st.bud * BUD) + ", the plan starts " + R.picked.length + " of the " + R.acts.length + " steps you need, beginning with \"" + first.text.charAt(0).toLowerCase() + first.text.slice(1) + "\".";
      } else story += " Nothing fits the time and budget you set: even the smallest step needs more.";
      var miss = R.skipped.filter(function (a) { return a.from === 1; });
      if (miss.length) story += " " + miss.length + " foundation step" + (miss.length > 1 ? "s don't" : " doesn't") + " fit yet; those come before anything clever.";
      else if (R.skipped.length) story += " " + R.skipped.length + " more step" + (R.skipped.length > 1 ? "s wait" : " waits") + " for the next 90 days.";
    }
    $("#rfm-story").textContent = story;
    if (talkBox) talkBox.akRefresh();
  }

  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === String(v))); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-risk-function-maturity-use"); } }
  function setSample(s) { st.sample = s; Object.keys(SAMPLES[s]).forEach(function (k) { st.ans[k] = SAMPLES[s][k]; }); mark("#rfm-sample", "s", s); drawQs(); }
  Array.prototype.forEach.call(document.querySelectorAll("#rfm-sample .roi-c"), function (x) { x.addEventListener("click", function () { setSample(x.dataset.s); touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#rfm-org .roi-c"), function (x) { x.addEventListener("click", function () { st.org = x.dataset.o; mark("#rfm-org", "o", st.org); touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#rfm-aim .roi-c"), function (x) { x.addEventListener("click", function () { st.aim = Number(x.dataset.a); mark("#rfm-aim", "a", st.aim); touch(); calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#rfm-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#rfm-cur", "c", st.cur); calc(); }); });
  $("#rfm-days").addEventListener("input", function (e) { st.days = Number(e.target.value); touch(); calc(); });
  $("#rfm-bud").addEventListener("input", function (e) { st.bud = Number(e.target.value); touch(); calc(); });
  $("#rfm-qs").addEventListener("change", function (e) {
    var id = e.target.dataset.q; if (!id) return;
    st.ans[id] = Number(e.target.value); st.sample = null; mark("#rfm-sample", "s", "-"); touch(); calc();
  });

  // settings from a shared link (?a=2223322222&o=d&m=3&t=120&b=6&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search), a = q.get("a") || "";
    if (/^[1-4]{10}$/.test(a)) { Q.forEach(function (x, i) { st.ans[x.id] = Number(a.charAt(i)); }); st.sample = null; mark("#rfm-sample", "s", "-"); }
    var o = { d: "digital", b: "bank", p: "payments" }[q.get("o")]; if (o) { st.org = o; mark("#rfm-org", "o", o); }
    if (q.get("m") === "4") { st.aim = 4; mark("#rfm-aim", "a", 4); }
    var t = Number(q.get("t")); if (t >= 20 && t <= 300 && t % 10 === 0) { st.days = t; $("#rfm-days").value = t; }
    var b = Number(q.get("b")); if (q.get("b") && b >= 0 && b <= 20 && b === Math.round(b)) { st.bud = b; $("#rfm-bud").value = b; }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#rfm-cur", "c", k); } });
  })();
  function link() { return location.origin + location.pathname + "?a=" + Q.map(function (x) { return st.ans[x.id]; }).join("") + "&o=" + st.org.charAt(0) + "&m=" + st.aim + "&t=" + st.days + "&b=" + st.bud + "&k=" + CODES[st.cur]; }
  function lines() {
    var R = last;
    return ["Self-assessment as a " + ORG[st.org] + ", aiming for " + (st.aim === 4 ? "Leading where it counts" : "Established everywhere") + ": overall " + f1(R.overall) + " of 4",
      "By area: " + R.areas.map(function (a) { return a.name + " " + f1(a.now); }).join(" · "),
      "90-day plan (" + st.days + " team days, " + money(st.bud * BUD) + "): " + (R.picked.length ? R.picked.map(function (a) { return a.text; }).join("; ") : "nothing fits yet")];
  }
  drawQs(); calc();
  var holder = $("#rfm-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "risk-function-maturity", toolName: "Risk Function Maturity Check", lines: lines, link: link,
    linkNote: "The link in your message reopens the check with your exact answers, aim, time and budget. Nothing is stored." });
  window.__rfm = { assess: assess, st: st, Q: Q, WEIGHTS: WEIGHTS, aimOf: aimOf };
})();
