// Fraud Early Warning Builder — built on the RBI Master Directions on Fraud Risk Management in NBFCs (15 July 2024).
// Step 1 checks readiness against the direction, step 2 tests early-warning indicators on an illustrative NBFC loan book,
// step 3 works out a fraud case's deadlines from detection to the RBI report. Everything runs in the browser; paragraph
// references are to the direction, paraphrased, not legal advice.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var used = false; function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-rbi-fraud-ews-use"); } }

  /* ================= step 1 · readiness check ================= */
  var QN = [
    { id: "g1", area: "Governance", para: "2.1", q: "Is there a Board-approved fraud risk policy with the natural-justice steps: a detailed show-cause notice, at least 21 days to reply, and a reasoned order?",
      fix: "Write the natural-justice steps into the policy: what the notice must contain, the 21-day reply window, how replies are examined, and the reasoned order." },
    { id: "g2", area: "Governance", para: "2.2", q: "Has the Board reviewed the policy in the last three years?", fix: "Put a Board review of the fraud risk policy on the calendar; at least every three years." },
    { id: "g3", area: "Governance", para: "2.3", q: "Does a Board committee on fraud (or, for Middle and Base Layer, a Committee of Executives) review cases, including root causes?",
      fix: "Set up the committee (Upper Layer: Special Committee of the Board, at least three members, headed by an independent director) and give it case reviews with root-cause analysis." },
    { id: "g4", area: "Governance", para: "2.4", q: "Does senior management present periodic fraud reviews to the Board or Audit Committee?", fix: "Agree a regular fraud review pack for the Board or Audit Committee." },
    { id: "g5", area: "Governance", para: "2.5", q: "Are whistle-blower complaints about possible fraud examined and concluded?", fix: "Route fraud-related whistle-blower complaints into a tracked process with a conclusion for each." },
    { id: "g6", area: "Governance", para: "2.6", q: "Is a sufficiently senior official named as responsible for fraud monitoring and reporting?", fix: "Name a senior official accountable for fraud monitoring and reporting, with a clear team structure." },
    { id: "e1", area: "Early warning", para: "3.1.2", ews: 1, q: "Does a Board-level committee oversee the early-warning framework, with senior management running it?", fix: "Give a Board-level committee formal oversight of early warning, and name the senior owner who runs it." },
    { id: "e2", area: "Early warning", para: "3.1.3", ews: 1, q: "Are your early-warning indicators written down and reviewed on a set cycle?", fix: "Document every indicator with its threshold and owner, and review the set on a fixed cycle. Step 2 below helps you choose them." },
    { id: "e3", area: "Early warning", para: "3.1.4", ews: 1, q: "Is the framework validated in the way the committee has directed?", fix: "Agree a validation plan with the committee (how often, by whom, what is tested) and keep the evidence." },
    { id: "e4", area: "Early warning", para: "3.2", ews: 1, q: "Is it built into the loan and core systems, with alerts acted on within a set time?", fix: "Feed indicators straight from the loan and core systems, and set a turnaround time for every alert." },
    { id: "e5", area: "Early warning", para: "3.3", ews: 1, q: "For loans, do you use both numbers (e.g. bounces, inflows) and qualitative signals (e.g. field visits, borrower conduct)?",
      fix: "Cover both kinds for loan accounts: quantitative (transactions, financials) and qualitative (market intelligence, borrower conduct)." },
    { id: "e6", area: "Early warning", para: "3.4", ews: 1, q: "Are digital and other non-loan transactions monitored in near real time, including non-KYC and mule accounts, by a dedicated unit?",
      fix: "Set up a dedicated analytics or MIS unit for transaction monitoring, with near-real-time rules for non-KYC and mule-account patterns." },
    { id: "r1", area: "Investigation & reporting", para: "4.1", q: "Do loan agreements let you start an audit, and do you have a policy for appointing external auditors?",
      fix: "Add a lender-initiated audit clause to loan agreements and a policy for engaging external auditors." },
    { id: "r2", area: "Investigation & reporting", para: "4.3", q: "Is staff accountability examined within a set time for every fraud?", fix: "Set a time limit for staff accountability reviews in the internal policy." },
    { id: "r3", area: "Investigation & reporting", para: "5.1–5.2", q: "Is there a nodal officer who reports frauds to the police immediately?", fix: "Name nodal officer(s) for police reporting and coordination; report immediately." },
    { id: "r4", area: "Investigation & reporting", para: "6.2.1", q: "Are fraud reports (FMR) filed with the RBI within 14 days of classification?", fix: "Track every classification date and file the FMR within 14 days; fix accountability for delays (6.2.4)." },
    { id: "r5", area: "Investigation & reporting", para: "7.2", q: "Before selling loans to other lenders or ARCs, do you finish the fraud check and report first?", fix: "Add a fraud-angle check to the loan sale process; report any fraud before the sale." }];
  var QB = [
    { id: "b1", area: "Governance", para: "2.1.1", q: "Is there a Board-approved fraud risk policy with the natural-justice steps: a detailed show-cause notice, at least 21 days to reply, and a reasoned order?",
      fix: "Write the natural-justice steps into the policy: what the notice must set out, the 21-day reply window, how replies are examined, and the reasoned order." },
    { id: "b2", area: "Governance", para: "2.1.3.1", q: "Does the Special Committee of the Board for frauds have at least three members, including a whole-time director and two independent or non-executive directors, chaired by one of them?",
      fix: "Reconstitute the SCBMF: at least three members, a whole-time director plus at least two independent or non-executive directors, chaired by an independent or non-executive director." },
    { id: "b3", area: "Early warning", para: "3.1.2–3.1.3", q: "Does the Risk Management Committee of the Board oversee early warning and approve the indicators?", fix: "Put early-warning oversight and approval of the indicator list with the Risk Management Committee of the Board." },
    { id: "b4", area: "Early warning", para: "3.1.3", q: "Are alerts examined within a set turnaround time, preferably 30 days or less?", fix: "Set a turnaround time of 30 days or less for every alert, and track breaches." },
    { id: "b5", area: "Early warning", para: "3.1.5", q: "Is the early-warning framework validated?", fix: "Agree how and how often the framework is validated, by whom, and keep the evidence." },
    { id: "b6", area: "Early warning", para: "3.2", q: "Is it built into the Core Banking Solution and other operational systems?", fix: "Feed indicators straight from the Core Banking Solution and other systems, not from manual extracts." },
    { id: "b7", area: "Early warning", para: "3.3.1–3.3.2", q: "For loans, do you use numbers and qualitative signals, with a dedicated Data Analytics and Market Intelligence Unit?",
      fix: "Cover quantitative and qualitative indicators for loans, run by a dedicated Data Analytics and Market Intelligence Unit." },
    { id: "b8", area: "Early warning", para: "3.4", q: "Are digital and other non-loan transactions monitored in real time?", fix: "Monitor digital and other non-credit transactions in real time; any lag must not weaken detection." },
    { id: "b9", area: "Red-flagged accounts", para: "3.3.3", q: "Is every early-warning alert assessed for red-flagging, with a fraud-angle investigation when flagged?", fix: "Add a red-flag decision to every alert, and start a fraud-angle investigation for each red-flagged account." },
    { id: "b10", area: "Red-flagged accounts", para: "3.3.4", q: "Are red-flagged accounts with exposure of ₹3 crore or more reported to the RBI (CRILC) within 7 days?", fix: "Report red-flagged accounts of ₹3 crore or more to the RBI through CRILC within 7 days of flagging." },
    { id: "b11", area: "Red-flagged accounts", para: "4.1.5", q: "Is each red flag resolved (fraud, or flag removed) within 180 days of CRILC reporting, with older cases taken to the SCBMF?",
      fix: "Track every red flag against the 180-day limit; take overdue cases to the SCBMF with reasons." },
    { id: "b12", area: "Red-flagged accounts", para: "4.1.6–4.1.7", q: "Are group companies with common promoters examined too, and accounts red-flagged immediately when police or agencies start their own investigation?",
      fix: "Extend each fraud examination to group companies with common promoters or whole-time directors, and red-flag at once when an agency opens its own investigation." },
    { id: "b13", area: "Investigation & reporting", para: "4.1.2", q: "Do loan agreements let you order an audit, and can you decide from your own records if the audit is delayed?", fix: "Add a lender-initiated audit clause to loan agreements and document how you decide when an audit is inconclusive or delayed." },
    { id: "b14", area: "Investigation & reporting", para: "5.1", q: "Are frauds reported immediately to the right agency: police, plus SFIO (private and foreign banks, ₹1 crore+) or CBI (public-sector banks, ₹6 crore+)?",
      fix: "Map every amount band to its agency (police, SFIO or CBI) and report immediately." },
    { id: "b15", area: "Investigation & reporting", para: "6.3.1", q: "Are fraud reports (FMR) filed with the RBI within 14 days of classification?", fix: "Track every classification date and file the FMR within 14 days." },
    { id: "b16", area: "Investigation & reporting", para: "6.2", q: "Do credit and fraud teams use the RBI's Central Fraud Registry in their decisions?", fix: "Build a Central Fraud Registry check into onboarding and credit decisions." }];
  var reg = "nbfc", Q = QN, ans = {}, layer = "upper";
  function needed(q) { return !(reg === "nbfc" && q.ews && layer === "base"); }
  function drawQs() {
    var h = "", area = "";
    Q.forEach(function (q, i) {
      if (q.area !== area) { area = q.area; h += '<p class="mono frm-area">' + area + (area === "Early warning" ? ' <span id="frm-ews-note"></span>' : "") + "</p>"; }
      h += '<fieldset class="mr-q" data-q="' + q.id + '"><legend><span class="mono">' + q.para + "</span>" + esc(q.q) + '</legend><div class="mr-opts">' +
        [["2", "Yes"], ["1", "Partly"], ["0", "No"]].map(function (o) { return '<button type="button" class="mr-opt" data-q="' + q.id + '" data-v="' + o[0] + '" aria-pressed="' + (ans[q.id] === +o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div></fieldset>";
    });
    $("#frm-qs").innerHTML = h;
    all("#frm-qs .mr-opt").forEach(function (b) { b.addEventListener("click", function () { ans[b.dataset.q] = +b.dataset.v; touch(); all('#frm-qs .mr-opt[data-q="' + b.dataset.q + '"]').forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); score(); }); });
    score();
  }
  var S1 = null;
  function score() {
    var qs = Q.filter(needed), done = qs.filter(function (q) { return q.id in ans; }), pts = done.reduce(function (s, q) { return s + ans[q.id]; }, 0);
    if ($("#frm-ews-note")) $("#frm-ews-note").textContent = reg === "bank" ? "" : layer === "base" ? "· good practice for Base Layer, not required (3.1.1)" : "· required for Upper and Middle Layer";
    all("#frm-qs fieldset").forEach(function (f) { var q = Q.filter(function (x) { return x.id === f.dataset.q; })[0]; f.classList.toggle("frm-opt", !needed(q)); });
    $("#frm-left").textContent = done.length + " of " + qs.length + " answered";
    if (done.length < qs.length) { $("#frm-s1").hidden = true; S1 = null; return; }
    var pct = Math.round(pts / (qs.length * 2) * 100), band = pct >= 85 ? ["Inspection-ready", "good"] : pct >= 60 ? ["Mostly there", "warn"] : ["Gaps to close", "bad"];
    var gaps = qs.filter(function (q) { return ans[q.id] < 2; }).sort(function (a, b) { return ans[a.id] - ans[b.id]; });
    S1 = { pct: pct, band: band[0], gaps: gaps.map(function (q) { return q.para + " " + (ans[q.id] ? "partly" : "missing") + ": " + q.fix; }) };
    var by = {}; qs.forEach(function (q) { by[q.area] = by[q.area] || [0, 0]; by[q.area][0] += ans[q.id]; by[q.area][1] += 2; });
    var h = '<div class="frm-score ' + band[1] + '"><b>' + pct + '%</b><span>' + band[0] + "</span></div>";
    h += '<div class="frm-areas">' + Object.keys(by).map(function (a) { var p = Math.round(by[a][0] / by[a][1] * 100); return '<div><span>' + a + '</span><div class="track"><div class="fill" style="width:' + p + '%"></div></div><b>' + p + "%</b></div>"; }).join("") + "</div>";
    h += gaps.length ? '<h3>Fix first</h3><ol class="frm-gaps">' + gaps.map(function (q) { return '<li><span class="mr-pill ' + (ans[q.id] ? "partly" : "gap") + '">' + (ans[q.id] ? "Partly" : "Missing") + "</span> <b>Para " + q.para + ".</b> " + esc(q.fix) + "</li>"; }).join("") + "</ol>"
      : "<p>Every point is covered. Keep the evidence (minutes, policy versions, validation reports) ready for inspection.</p>";
    $("#frm-s1").innerHTML = h; $("#frm-s1").hidden = false;
    if (talkBox) talkBox.akRefresh();
  }
  all("#frm-layer .roi-c").forEach(function (b) { b.addEventListener("click", function () { layer = b.dataset.l; all("#frm-layer .roi-c").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); }); touch(); score(); }); });
  $("#frm-sample").addEventListener("click", function () { var v = reg === "bank" ? [2, 2, 2, 1, 1, 2, 1, 2, 2, 1, 0, 1, 2, 2, 2, 1] : [2, 2, 1, 2, 2, 2, 1, 1, 0, 1, 2, 0, 2, 1, 2, 2, 1]; Q.forEach(function (q, i) { ans[q.id] = v[i]; }); touch(); drawQs(); $("#frm-s1").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

  /* ================= step 2 · indicator designer on an illustrative NBFC book ================= */
  var N = 8000, MONTHS = 12, AVG = 250000;  // loans, months watched, average loan (₹)
  var TYPES = [{ id: "id", name: "Impersonation / fake identity", share: 0.008, loss: [2, 3] }, { id: "doc", name: "Forged income documents", share: 0.006, loss: [4, 8] },
    { id: "div", name: "Diversion of loan funds", share: 0.005, loss: [6, 11] }, { id: "dsa", name: "Dealer or DSA collusion", share: 0.004, loss: [2, 5] },
    { id: "mule", name: "Disbursal to a mule account", share: 0.003, loss: [1, 3] }];
  var IND = [
    { id: "bounce", short: "Repeated EMI bounces", name: "EMI bounces in the last 3 months, at least", kind: "Numbers", para: "3.3", min: 1, max: 4, step: 1, def: 2 },
    { id: "fpd", short: "First EMI not paid", name: "First EMI not paid (first-payment default)", kind: "Numbers", para: "3.3", bool: 1 },
    { id: "inflow", short: "Bank inflows falling", name: "Inflows into the borrower's bank account down by at least (%)", kind: "Numbers", para: "3.3", min: 20, max: 80, step: 5, def: 50 },
    { id: "link", short: "Shared phone or address", name: "Phone or address shared with other borrowers, at least", kind: "Numbers", para: "3.3", min: 1, max: 5, step: 1, def: 2 },
    { id: "dealer", short: "Risky dealer or DSA", name: "Dealer or DSA early-default rate, at least (%)", kind: "Numbers", para: "3.3", min: 2, max: 15, step: 1, def: 6 },
    { id: "contact", short: "Frequent contact changes", name: "Contact details changed in 6 months, at least", kind: "Conduct", para: "3.3", min: 1, max: 4, step: 1, def: 2 },
    { id: "field", short: "Field visit: not found", name: "Field visit: borrower or business not found", kind: "Market intelligence", para: "3.3", bool: 1 },
    { id: "out", short: "Loan money moved out fast", name: "Loan amount moved out of the account within (hours)", kind: "Digital", para: "3.4", min: 1, max: 48, step: 1, def: 6, low: 1 },
    { id: "kyc", short: "Non-KYC account, many inflows", name: "Account not fully KYC'd receiving many inbound transfers", kind: "Digital", para: "3.4", bool: 1 }];
  var on = { bounce: true, fpd: true, inflow: false, link: true, dealer: false, contact: false, field: true, out: false, kyc: false }, thr = {}, team = { inv: 3, per: 40 };
  IND.forEach(function (x) { if (!x.bool) thr[x.id] = x.def; });
  function rng(a) { return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var book = (function () {
    var R = rng(2024), between = function (a, b) { return a + Math.floor(R() * (b - a + 1)); }, yes = function (p) { return R() < p; }, L = [];
    var badDealers = [3, 11, 17, 26, 38], dealerRate = []; for (var d = 0; d < 60; d++) dealerRate.push(badDealers.indexOf(d) >= 0 ? between(8, 16) : between(1, 5));
    for (var i = 0; i < N; i++) {
      var r = R(), t = -1, acc = 0; for (var j = 0; j < TYPES.length; j++) { acc += TYPES[j].share; if (r < acc) { t = j; break; } }
      var ty = t < 0 ? "" : TYPES[t].id, stressed = !ty && yes(0.12), l = { t: t, loss: t < 0 ? null : between(TYPES[t].loss[0], TYPES[t].loss[1]), amt: Math.round(AVG * (0.4 + R() * 1.4)), sig: {} };
      var dealer = ty === "dsa" ? badDealers[between(0, 4)] : between(0, 59);
      var S = function (id, v, m) { l.sig[id] = [v, m]; };
      // value each indicator would show, and the month it would show it (0 = at disbursal)
      S("bounce", ty === "id" ? between(2, 3) : ty === "doc" ? between(1, 3) : ty === "div" ? between(1, 3) : ty === "dsa" ? between(1, 3) : stressed ? between(1, 4) : (yes(0.10) ? between(1, 2) : 0),
        ty === "id" || ty === "dsa" || ty === "mule" ? between(1, 2) : ty === "doc" ? between(3, 6) : ty === "div" ? between(5, 9) : between(1, 11));
      S("fpd", (ty === "id" && yes(0.85)) || (ty === "dsa" && yes(0.6)) || (ty === "mule" && yes(0.5)) || (stressed && yes(0.10)) || (!ty && yes(0.012)) ? 1 : 0, 1);
      S("inflow", ty === "div" ? (yes(0.85) ? between(50, 90) : between(0, 30)) : ty === "doc" ? (yes(0.5) ? between(30, 70) : between(0, 20)) : stressed ? (yes(0.5) ? between(30, 70) : between(0, 25)) : (yes(0.12) ? between(25, 65) : Math.max(0, Math.round((R() - 0.5) * 40))),
        ty === "div" ? between(3, 7) : ty === "doc" ? between(2, 5) : between(1, 11));
      S("link", ty === "dsa" ? (yes(0.7) ? between(2, 6) : 0) : ty === "id" ? (yes(0.4) ? between(1, 4) : 0) : ty === "mule" ? (yes(0.3) ? between(1, 3) : 0) : (yes(0.06) ? between(1, 3) : 0), 0);
      S("dealer", dealerRate[dealer], 3);
      S("contact", ty === "id" || ty === "mule" ? (yes(0.6) ? between(2, 4) : between(0, 1)) : ty === "div" ? (yes(0.3) ? between(1, 3) : 0) : (yes(0.10) ? between(1, 3) : 0), between(1, 4));
      S("field", (ty === "id" && yes(0.7)) || (ty === "div" && yes(0.4)) || (ty === "dsa" && yes(0.3)) || (!ty && yes(0.015)) ? 1 : 0, ty === "id" ? between(1, 3) : between(2, 6));
      S("out", ty === "mule" ? (yes(0.9) ? between(1, 3) : between(10, 48)) : ty === "id" ? (yes(0.35) ? between(1, 6) : 72) : (yes(0.15) ? between(1, 48) : 72), 0);
      S("kyc", (ty === "mule" && yes(0.6)) || (!ty && yes(0.008)) ? 1 : 0, 0);
      L.push(l);
    }
    return L;
  })();
  function fires(x, s) { if (!s) return false; return x.bool ? s[0] === 1 : x.low ? s[0] <= thr[x.id] : s[0] >= thr[x.id]; }
  function run2() {
    var cap = team.inv * team.per, perMonth = []; for (var m = 0; m <= MONTHS; m++) perMonth.push(0);
    var flagged = book.map(function (l) {
      var first = null, by = [];
      IND.forEach(function (x) { if (on[x.id] && fires(x, l.sig[x.id])) { var m = l.sig[x.id][1]; by.push(x.id); if (first === null || m < first) first = m; } });
      if (first !== null) perMonth[first]++;
      return { first: first, by: by };
    });
    var months = perMonth.map(function (n) { return n ? Math.min(1, cap / n) : 1; });
    var fraud = 0, fraudAmt = 0, caught = 0, caughtAmt = 0, lead = 0, alerts = 0, falseA = 0, types = TYPES.map(function (t) { return { name: t.name, n: 0, c: 0 }; }), perInd = {};
    IND.forEach(function (x) { perInd[x.id] = { a: 0, f: 0 }; });
    book.forEach(function (l, i) {
      var f = flagged[i];
      if (f.first !== null) { alerts++; if (l.t < 0) falseA++; }
      f.by.forEach(function (id) { perInd[id].a++; if (l.t >= 0) perInd[id].f++; });
      if (l.t < 0) return;
      fraud++; fraudAmt += l.amt; types[l.t].n++;
      if (f.first !== null && f.first < l.loss) { var sh = months[f.first]; caught += sh; caughtAmt += l.amt * sh; lead += (l.loss - f.first) * sh; types[l.t].c += sh; }
    });
    var R2 = { cap: cap, alertsM: alerts / MONTHS, fraud: fraud, caught: caught, share: fraud ? caught / fraud : 0, amt: fraudAmt, caughtAmt: caughtAmt, lead: caught ? lead / caught : 0,
      perAlert: alerts - falseA ? alerts / (alerts - falseA) : 0, over: perMonth.filter(function (n) { return n > cap; }).length, types: types, perInd: perInd, perMonth: perMonth };
    var kinds = {}; IND.forEach(function (x) { if (on[x.id]) kinds[x.kind] = 1; });
    R2.quant = !!kinds.Numbers; R2.qual = !!(kinds.Conduct || kinds["Market intelligence"]); R2.dig = !!kinds.Digital;
    return R2;
  }
  var cr = function (v) { return "₹" + (v / 1e7).toFixed(2) + " crore"; }, num = function (n) { return Math.round(n).toLocaleString("en-IN"); }, pct = function (v) { return Math.round(v * 100) + "%"; };
  function drawInds() {
    $("#frm-inds").innerHTML = IND.map(function (x) {
      return '<div class="fat-rule' + (on[x.id] ? "" : " off") + '"><label class="fat-on"><input type="checkbox" data-id="' + x.id + '"' + (on[x.id] ? " checked" : "") + "> <b>" + esc(x.short) + '</b><span class="frm-kind">' + x.kind + " · " + x.para + "</span></label>" +
        (x.bool ? '<p class="an-sub frm-boolnote">' + esc(x.name) + "</p>" : '<label class="roi-sl"><span class="roi-top"><span>' + esc(x.name) + '</span><b id="frm-t-' + x.id + '">' + thr[x.id] + '</b></span><input type="range" data-id="' + x.id + '" min="' + x.min + '" max="' + x.max + '" step="' + x.step + '" value="' + thr[x.id] + '"' + (on[x.id] ? "" : " disabled") + "></label>") + "</div>";
    }).join("");
    all("#frm-inds input[type=checkbox]").forEach(function (c) { c.addEventListener("change", function () { on[c.dataset.id] = c.checked; touch(); drawInds(); draw2(); }); });
    all("#frm-inds input[type=range]").forEach(function (s) { s.addEventListener("input", function () { thr[s.dataset.id] = +s.value; $("#frm-t-" + s.dataset.id).textContent = s.value; touch(); draw2(); }); });
  }
  var R2 = null;
  function draw2() {
    R2 = run2();
    $("#frm-k-caught").textContent = pct(R2.share); $("#frm-k-caught-em").textContent = Math.round(R2.caught) + " of " + R2.fraud + " fraud cases, before the loss";
    $("#frm-k-lead").textContent = R2.lead ? R2.lead.toFixed(1) + " months" : "–"; $("#frm-k-lead-em").textContent = "average warning before the loss";
    $("#frm-k-alerts").textContent = num(R2.alertsM) + " a month"; $("#frm-k-alerts-em").textContent = "team can investigate " + num(R2.cap); $("#frm-k-alerts-em").className = R2.alertsM > R2.cap ? "down" : "up";
    $("#frm-k-prec").textContent = R2.perAlert ? "1 in " + Math.max(1, Math.round(R2.perAlert)) : "–"; $("#frm-k-prec-em").textContent = "alerts is real fraud";
    $("#frm-cover").innerHTML = [[R2.quant && R2.qual, "3.3 · loans: numbers and qualitative signals"], [R2.dig, "3.4 · digital and mule-account monitoring"], [R2.alertsM <= R2.cap, reg === "bank" ? "3.1.3 · alerts examined within 30 days (monthly capacity covers them)" : "3.2 · alerts acted on promptly (within team capacity)"]]
      .map(function (c) { return '<span class="mc-chip ' + (c[0] ? "ok" : "no") + '">' + (c[0] ? "✓ " : "✕ ") + c[1] + "</span>"; }).join("");
    var worst = R2.types.slice().sort(function (a, b) { return a.c / a.n - b.c / b.n; })[0];
    $("#frm-story2").textContent = "Your indicators flag " + num(R2.alertsM) + " loans a month and your team can investigate " + num(R2.cap) + ". They catch " + pct(R2.share) + " of fraud cases before the loss, with " +
      (R2.lead ? R2.lead.toFixed(1) : "0") + " months' warning on average, so " + cr(R2.caughtAmt) + " of " + cr(R2.amt) + " in fraudulent loans is flagged in time." + (worst && worst.n && worst.c / worst.n < 0.4 ? " Weakest spot: " + worst.name.charAt(0).toLowerCase() + worst.name.slice(1) + " (" + pct(worst.c / worst.n) + " caught)." : "");
    $("#frm-types").innerHTML = "<thead><tr><th>Fraud type</th><th>Cases</th><th>Caught in time</th></tr></thead><tbody>" + R2.types.map(function (t) { return "<tr><td>" + t.name + "</td><td>" + t.n + "</td><td>" + (t.n ? pct(t.c / t.n) : "–") + "</td></tr>"; }).join("") + "</tbody>";
    $("#frm-indt").innerHTML = "<thead><tr><th>Indicator (switched on)</th><th>Para</th><th>Loans flagged</th><th>Real fraud per alert</th></tr></thead><tbody>" + IND.filter(function (x) { return on[x.id]; }).map(function (x) {
      var p = R2.perInd[x.id]; return "<tr><td>" + esc(x.short) + "</td><td>" + x.para + "</td><td>" + num(p.a) + "</td><td>" + (p.f ? "1 in " + Math.max(1, Math.round(p.a / p.f)) : "none") + "</td></tr>"; }).join("") + "</tbody>";
    chart();
    if (talkBox) talkBox.akRefresh();
  }
  function chart() {
    var W = 560, H = 200, L = 40, Rr = 10, T = 14, B = 28, mx = Math.max(R2.cap * 1.2, Math.max.apply(null, R2.perMonth) * 1.08, 10), bw = (W - L - Rr) / (MONTHS + 1);
    var Y = function (v) { return H - B - v / mx * (H - T - B); }, s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="New alerts each month against the investigation team\'s capacity">';
    [0, Math.round(mx / 2), Math.round(mx)].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="cs-grid"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + num(v) + "</text>"; });
    R2.perMonth.forEach(function (n, m) { var x = L + m * bw + bw * 0.17; s += '<rect x="' + x.toFixed(1) + '" y="' + Y(n).toFixed(1) + '" width="' + (bw * 0.66).toFixed(1) + '" height="' + (Y(0) - Y(n)).toFixed(1) + '" class="' + (n > R2.cap ? "fat-over" : "fat-false") + '"><title>Month ' + m + ": " + n + " alerts</title></rect>"; if (m % 2 === 0) s += '<text x="' + (L + (m + 0.5) * bw).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + (m === 0 ? "disbursal" : "m" + m) + "</text>"; });
    s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(R2.cap).toFixed(1) + '" y2="' + Y(R2.cap).toFixed(1) + '" class="fat-cap"/><text x="' + (W - Rr) + '" y="' + (Y(R2.cap) - 5).toFixed(1) + '" text-anchor="end" class="fat-capt">team capacity ' + num(R2.cap) + "</text>";
    $("#frm-chart").innerHTML = s + "</svg>";
  }
  [["inv", "frm-inv"], ["per", "frm-per"]].forEach(function (p) { var el = $("#" + p[1]); el.addEventListener("input", function () { team[p[0]] = +el.value; $("#" + p[1] + "-v").textContent = el.value; touch(); draw2(); }); });

  /* ================= step 3 · case timeline ================= */
  var D = function (s) { return s ? new Date(s + "T00:00:00") : null; }, add = function (d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; },
    fmt = function (d) { return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–"; }, iso = function (d) { return d.toISOString().slice(0, 10); },
    diff = function (a, b) { return Math.round((b - a) / 864e5); };
  (function () { var t = new Date(); $("#frm-d-detect").value = iso(add(t, -40)); $("#frm-d-notice").value = iso(add(t, -30)); $("#frm-d-order").value = iso(add(t, -5)); $("#frm-d-rfa").value = iso(add(t, -50)); })();
  function draw3() {
    var det = D($("#frm-d-detect").value), not = D($("#frm-d-notice").value), ord = D($("#frm-d-order").value), lea = D($("#frm-d-lea").value), fmr = D($("#frm-d-fmr").value), today = new Date(new Date().toDateString()), rows = [];
    var st = function (ok, txt) { return '<span class="mr-pill ' + (ok === true ? "ready" : ok === false ? "gap" : "partly") + '">' + txt + "</span>"; };
    var B = reg === "bank", P = B ? { det: "8.4.2", scn: "2.1.1.2", ord: "2.1.1.4 · 8.4.3", lea: "5.1", fmr: "6.3.1" } : { det: "7.4.2", scn: "2.1.2", ord: "2.1.4 · 7.4.3", lea: "5.1", fmr: "6.2.1" };
    var amt = +$("#frm-amt").value || 0, own = $("#frm-own").value, rfa = D($("#frm-d-rfa").value);
    if (B && rfa) {
      rows.push(["3.3.3", "Account red-flagged", fmt(rfa), st(null, "Fraud-angle investigation starts"), "Early-warning signals raised a suspicion of fraud."]);
      if (amt >= 3) rows.push(["3.3.4", "Report the red flag to the RBI (CRILC)", "By " + fmt(add(rfa, 7)), st(today <= add(rfa, 7) ? null : (ord ? true : false), today <= add(rfa, 7) ? diff(today, add(rfa, 7)) + " days left" : "Window passed: check it was filed"), "Exposure of ₹3 crore or more: within 7 days of red-flagging."]);
      var lim = add(rfa, 7 + 180);
      rows.push(["4.1.5", "Decide: fraud, or remove the red flag", "By about " + fmt(lim), ord ? st(ord <= lim, ord <= lim ? "Decided in time" : "Past 180 days: to the SCBMF with reasons") : st(today <= lim ? null : false, today <= lim ? diff(today, lim) + " days left" : "Overdue: to the SCBMF"), "Normally within 180 days of CRILC reporting."]);
    }
    rows.push([P.det, "Fraud comes to light (date of detection)", fmt(det), st(null, "Recorded"), "The day it surfaced in the branch, audit or department, not the day it was approved."]);
    if (not) {
      var replyEnd = add(not, 21);
      rows.push([P.scn, "Show-cause notice issued", fmt(not), st(det && not >= det ? true : null, det && not >= det ? diff(det, not) + " days after detection" : "Check the date"), "Detailed notice to the people and entities under examination."]);
      rows.push([P.scn, "Reply window ends (at least 21 days)", fmt(replyEnd), st(today >= replyEnd ? true : null, today >= replyEnd ? "Window closed" : diff(today, replyEnd) + " days left"), "No classification before this date."]);
      if (ord) rows.push([P.ord, "Reasoned order: fraud classified", fmt(ord), st(ord >= replyEnd, ord >= replyEnd ? "After the reply window" : "Too early: before the 21-day window ended"), "Date of classification = competent-authority approval and reasoned order."]);
    }
    if (ord) {
      rows.push(["5.1", "Report to the police", lea ? fmt(lea) : "Immediately", lea ? st(diff(ord, lea) <= 2, diff(ord, lea) <= 2 ? "Done promptly" : diff(ord, lea) + " days after classification") : st(null, "Due now"), B ? (own === "psb" ? (amt >= 6 ? "₹6 crore or more at a public-sector bank: report to the CBI." : "Below ₹6 crore at a public-sector bank: report to State/UT police.") : (amt >= 1 ? "₹1 crore or more at a private or foreign bank: report to the police and also to the SFIO." : "Below ₹1 crore at a private or foreign bank: report to State/UT police.")) : "No amount threshold; through the nodal officer (5.2)."]);
      var due = add(ord, 14);
      rows.push([P.fmr, "Fraud report (FMR) to the RBI", fmr ? fmt(fmr) : "Due by " + fmt(due), fmr ? st(fmr <= due, fmr <= due ? "Within 14 days" : diff(due, fmr) + " days late") : st(today <= due ? null : false, today <= due ? diff(today, due) + " days left" : diff(due, today) + " days overdue"), B ? "Immediately, and no later than 14 days from classification. The FMR feeds the RBI's Central Fraud Registry (6.2)." : "Immediately, and no later than 14 days from classification; staff accountability for delays (6.2.4)."]);
      if (!B) rows.push(["4.3", "Staff accountability examined", "Time-bound", st(null, "Per internal policy"), "Very senior executives: examined by the Audit Committee."]);
      rows.push(["4.4", "Fraudsters barred from new credit", "5 years", st(null, "From full repayment"), "Applies across RBI-regulated lenders, from repayment or settlement."]);
    }
    $("#frm-tl").innerHTML = rows.map(function (r) { return '<li><span class="mono frm-para">' + r[0] + '</span><div><b>' + r[1] + '</b><span class="frm-date">' + r[2] + "</span> " + r[4 - 1] + '<p class="an-sub">' + esc(r[4]) + "</p></div></li>"; }).join("");
  }
  all(".frm-d").forEach(function (i) { i.addEventListener("change", function () { touch(); draw3(); }); });

  /* ================= NBFC / Bank switch ================= */
  function setReg(v) {
    reg = v; Q = v === "bank" ? QB : QN; ans = {}; touch();
    all("#frm-reg .roi-c").forEach(function (x) { x.setAttribute("aria-checked", String(x.dataset.r === v)); });
    $("#frm-layer-row").hidden = v === "bank"; all(".frm-bank").forEach(function (e) { e.hidden = v !== "bank"; }); all(".frm-nbfc").forEach(function (e) { e.hidden = v === "bank"; });
    $("#frm-src-name").textContent = v === "bank" ? "Commercial Banks (incl. RRBs) and AIFIs" : "NBFCs (incl. Housing Finance Companies)";
    $("#frm-src").href = "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=" + (v === "bank" ? "12702" : "12704");
    drawQs(); draw2(); draw3();
  }
  all("#frm-reg .roi-c").forEach(function (b) { b.addEventListener("click", function () { setReg(b.dataset.r); }); });

  /* ================= AI note + Talk to Ajay ================= */
  var talkBox = null;
  function facts() {
    var f = { regulation: reg === "bank" ? "RBI Master Directions on Fraud Risk Management in Commercial Banks (incl. RRBs) and AIFIs, 15 July 2024" : "RBI Master Directions on Fraud Risk Management in NBFCs, 15 July 2024", lender: reg, layer: reg === "nbfc" ? layer : "n/a" };
    if (S1) { f.readiness_score_pct = S1.pct; f.readiness_band = S1.band; f.gaps = S1.gaps.slice(0, 6); }
    if (R2) { f.sample_book = N + " illustrative NBFC loans watched for 12 months"; f.indicators_on = IND.filter(function (x) { return on[x.id]; }).map(function (x) { return x.name + (x.bool ? "" : " " + thr[x.id]) + " (" + x.para + ")"; });
      f.fraud_caught_before_loss_pct = Math.round(R2.share * 100); f.average_warning_months = Math.round(R2.lead * 10) / 10; f.alerts_per_month = Math.round(R2.alertsM); f.team_capacity_per_month = R2.cap;
      f.alerts_per_real_fraud = Math.round(R2.perAlert); f.covers_3_3_numbers_and_qualitative = R2.quant && R2.qual; f.covers_3_4_digital = R2.dig; }
    return f;
  }
  function lines() {
    var l = ["Fraud Early Warning Builder (RBI fraud risk directions, 15 Jul 2024) · " + (reg === "bank" ? "Commercial bank" : "NBFC, " + ({ upper: "Upper Layer", middle: "Middle Layer", base: "Base Layer, ₹500 crore+" })[layer])];
    if (S1) l.push("Readiness: " + S1.pct + "% (" + S1.band + ")" + (S1.gaps.length ? " · first gap: " + S1.gaps[0].split(":")[0] : ""));
    if (R2) l.push("Indicators: " + pct(R2.share) + " of fraud caught before the loss, " + (R2.lead ? R2.lead.toFixed(1) : 0) + " months' warning, " + num(R2.alertsM) + " alerts a month vs capacity " + num(R2.cap));
    return l;
  }
  drawQs(); drawInds(); draw2(); draw3();
  if ($("#frm-note") && window.AkNote) window.AkNote.mount($("#frm-note"), { tool: "rbi-fraud-ews", facts: facts });
  if ($("#frm-talk") && window.AkTalk) talkBox = window.AkTalk.mount($("#frm-talk"), { tool: "rbi-fraud-ews", toolName: "Fraud Early Warning Builder", lines: lines, link: function () { return location.origin + location.pathname; } });
})();
