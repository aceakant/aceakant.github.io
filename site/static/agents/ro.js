// Agent ROI Planner: the business case for an AI agent in one process. Runs in the browser only.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#ro-a")) return;
  var A = [["cases", "Cases a month", 100, 50000, 100, ""], ["man", "Minutes a person spends on a case", 5, 240, 5, " min"], ["queue", "Hours a case waits before a person picks it up", 0, 120, 1, " h"], ["hour", "Cost of a staff hour", 10, 100, 1, "$"], ["herr", "Cases people get wrong", 0, 10, 0.5, "%"]];
  var B = [["share", "Cases the agent handles end to end", 0, 95, 5, "%"], ["review", "Minutes a person spends reviewing an agent case", 0, 60, 1, " min"], ["aerr", "Agent cases that are wrong", 0, 20, 0.5, "%"], ["catch", "Of those, caught in review", 0, 100, 5, "%"], ["miss", "Cost of a mistake that gets through", 0, 5000, 50, "$"], ["ai", "AI cost per case", 0, 5, 0.05, "$"], ["plat", "Platform and support a month", 0, 50000, 500, "$"], ["build", "Cost to build and test", 0, 500000, 5000, "$"]];
  var PRESET = { inv: { cases: 3000, man: 60, queue: 48, hour: 30, herr: 3, share: 70, review: 8, aerr: 6, catch: 85, miss: 400, ai: 0.6, plat: 8000, build: 120000 },
    doc: { cases: 45000, man: 15, queue: 8, hour: 12, herr: 4, share: 85, review: 4, aerr: 3, catch: 80, miss: 150, ai: 0.08, plat: 6000, build: 80000 },
    kyc: { cases: 8000, man: 25, queue: 72, hour: 20, herr: 2, share: 60, review: 6, aerr: 5, catch: 90, miss: 250, ai: 0.3, plat: 5000, build: 90000 } };
  var st = Object.assign({}, PRESET.inv), last = null, talkBox = null, used = false;
  function num(n) { return Math.round(n).toLocaleString("en-GB"); }
  function money(v) { var a = Math.abs(v), s = v < 0 ? "−" : ""; return s + (a >= 1e6 ? "$" + (a / 1e6).toFixed(2) + "m" : a >= 1e4 ? "$" + Math.round(a / 1e3) + "k" : "$" + num(a)); }
  function fmt(d, v) { return d[5] === "$" ? money(v) : d[5] === "%" ? v + "%" : num(v) + d[5]; }
  function slider(d) { return '<label class="roi-sl"><span class="roi-top"><span>' + d[1] + '</span><b id="ro-' + d[0] + '-v"></b></span><input type="range" id="ro-' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + st[d[0]] + '"></label>'; }
  $("#ro-a").innerHTML = '<span class="mono cs-k">The process today</span>' + A.map(slider).join("");
  $("#ro-b").innerHTML = '<span class="mono cs-k">With an AI agent</span>' + B.map(slider).join("");
  function calc0() {
    var s = st.share / 100, avg = s * st.review + (1 - s) * st.man, hours = st.cases * (st.man - avg) / 60;
    var staffToday = st.cases * st.man / 60 * st.hour, staffAgent = st.cases * avg / 60 * st.hour, ai = st.cases * st.ai;
    var errToday = st.cases * st.herr / 100 * st.miss, errAgent = st.cases * (s * st.aerr / 100 * (1 - st.catch / 100) + (1 - s) * st.herr / 100) * st.miss;
    var net = staffToday + errToday - (staffAgent + ai + st.plat + errAgent), pay = net > 0 ? st.build / net : Infinity;
    var tatToday = st.queue + st.man / 60, tatAgent = s * (1 + st.review / 60) + (1 - s) * tatToday;
    return { avg: avg, hours: hours, fte: hours / 160, staffToday: staffToday, staffAgent: staffAgent, ai: ai, errToday: errToday, errAgent: errAgent, net: net, pay: pay, tatToday: tatToday, tatAgent: tatAgent };
  }
  function bars(R) {
    var W = 520, H = 220, L = 90, Rm = 90, rows = [["Today", [[R.staffToday, "ro-staff", "Staff time"], [R.errToday, "ro-err", "Errors"]]], ["With agent", [[R.staffAgent, "ro-staff", "Staff time"], [R.ai, "ro-ai", "AI"], [st.plat, "ro-plat", "Platform"], [R.errAgent, "ro-err", "Errors"]]]];
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1].reduce(function (a, b) { return a + b[0]; }, 0); })) || 1, sc = (W - L - Rm) / mx;
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Monthly cost today and with the agent">';
    rows.forEach(function (r, i) {
      var y = 26 + i * 70, x = L, tot = 0;
      s += '<text x="' + (L - 8) + '" y="' + (y + 22) + '" text-anchor="end" class="drs-sl">' + r[0] + "</text>";
      r[1].forEach(function (p) { var w = p[0] * sc; if (w > 0.5) s += '<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="34" class="' + p[1] + '"><title>' + p[2] + ": " + money(p[0]) + "</title></rect>"; x += w; tot += p[0]; });
      s += '<text x="' + (x + 6).toFixed(1) + '" y="' + (y + 22) + '">' + money(tot) + "</text>";
    });
    var lx = L; [["ro-staff", "Staff time"], ["ro-ai", "AI"], ["ro-plat", "Platform"], ["ro-err", "Errors"]].forEach(function (k) { s += '<rect x="' + lx + '" y="' + (H - 22) + '" width="10" height="10" class="' + k[0] + '"/><text x="' + (lx + 14) + '" y="' + (H - 13) + '">' + k[1] + "</text>"; lx += 92; });
    return s + "</svg>";
  }
  function line(R) {
    var W = 520, H = 220, L = 56, Rm = 12, Tp = 12, Bm = 28, pts = [];
    for (var m = 0; m <= 24; m++) pts.push(-st.build + R.net * m);
    var lo = Math.min(0, Math.min.apply(null, pts)), hi = Math.max(0, Math.max.apply(null, pts)); if (hi - lo < 1) hi = lo + 1;
    var X = function (m) { return L + m / 24 * (W - L - Rm); }, Y = function (v) { return H - Bm - (v - lo) / (hi - lo) * (H - Tp - Bm); };
    var s = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Cumulative saving over 24 months">';
    [lo, 0, hi].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="' + (v === 0 ? "cs-zero" : "cs-grid") + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + money(v) + "</text>"; });
    [0, 6, 12, 18, 24].forEach(function (m) { s += '<text x="' + X(m).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + m + (m === 24 ? " months" : "") + "</text>"; });
    s += '<path d="' + pts.map(function (v, m) { return (m ? "L" : "M") + X(m).toFixed(1) + " " + Y(v).toFixed(1); }).join("") + '" class="pf-line"/>';
    if (isFinite(R.pay) && R.pay <= 24) s += '<circle cx="' + X(R.pay).toFixed(1) + '" cy="' + Y(0).toFixed(1) + '" r="6" class="pf-me"/><text x="' + (X(R.pay) + 8).toFixed(1) + '" y="' + (Y(0) - 8).toFixed(1) + '" class="fat-capt">payback</text>';
    return s + "</svg>";
  }
  function calc() {
    A.concat(B).forEach(function (d) { $("#ro-" + d[0] + "-v").textContent = fmt(d, st[d[0]]); });
    var R = calc0();
    $("#ro-k-hours").textContent = num(R.hours); $("#ro-k-hours-em").textContent = "about " + num(R.fte) + " full-time people";
    $("#ro-k-net").textContent = money(R.net); $("#ro-k-net-em").textContent = R.net > 0 ? money(R.net * 12) + " a year" : "costs more than it saves"; $("#ro-k-net-em").className = R.net > 0 ? "up" : "down";
    $("#ro-k-pay").textContent = isFinite(R.pay) ? (R.pay < 1 ? "< 1 month" : R.pay.toFixed(1) + " months") : "never"; $("#ro-k-pay-em").textContent = "on a build of " + money(st.build);
    $("#ro-k-tat").textContent = R.tatAgent < 1 ? Math.round(R.tatAgent * 60) + " min" : R.tatAgent.toFixed(1) + " h"; $("#ro-k-tat-em").textContent = "down from " + (R.tatToday >= 24 ? (R.tatToday / 24).toFixed(1) + " days" : R.tatToday.toFixed(1) + " h");
    $("#ro-bars").innerHTML = bars(R); $("#ro-line").innerHTML = line(R);
    var errUp = R.errAgent > R.errToday;
    $("#ro-story").textContent = "The agent frees " + num(R.hours) + " staff hours a month and, after AI, platform and error costs, saves " + money(R.net) + " a month" + (isFinite(R.pay) ? ", paying back its " + money(st.build) + " build in " + (R.pay < 1 ? "under a month" : R.pay.toFixed(1) + " months") : "") + ". " +
      (errUp ? "Watch the errors: mistakes that slip past review cost " + money(R.errAgent - R.errToday) + " a month more than today. Spending more review time is often cheaper. " : "Errors cost less than today, because review catches most of the agent's mistakes. ") +
      "Customers get an answer in " + (R.tatAgent < 1 ? Math.round(R.tatAgent * 60) + " minutes" : R.tatAgent.toFixed(1) + " hours") + " on average instead of " + (R.tatToday >= 24 ? (R.tatToday / 24).toFixed(1) + " days" : R.tatToday.toFixed(1) + " hours") + ".";
    last = R; if (talkBox) talkBox.akRefresh();
  }
  A.concat(B).forEach(function (d) { $("#ro-" + d[0]).addEventListener("input", function (e) { st[d[0]] = Number(e.target.value); if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-agent-roi"); } calc(); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#ro-presets [data-p]"), function (b) { b.addEventListener("click", function () { Object.assign(st, PRESET[b.dataset.p]); A.concat(B).forEach(function (d) { $("#ro-" + d[0]).value = st[d[0]]; }); calc(); }); });
  (function () { var q = new URLSearchParams(location.search); A.concat(B).forEach(function (d) { var n = Number(q.get(d[0])); if (q.get(d[0]) && n >= d[2] && n <= d[3]) { st[d[0]] = n; $("#ro-" + d[0]).value = n; } }); })();
  function link() { return location.origin + location.pathname + "?" + A.concat(B).map(function (d) { return d[0] + "=" + st[d[0]]; }).join("&"); }
  function lines() { var R = last; return ["Process: " + num(st.cases) + " cases a month, " + st.man + " min each today; agent handles " + st.share + "% with " + st.review + " min review", "Result: " + num(R.hours) + " hours freed, net " + money(R.net) + " a month, payback " + (isFinite(R.pay) ? R.pay.toFixed(1) + " months" : "never")]; }
  function facts() { var R = last; return { data: "illustrative inputs set by the visitor", currency: "USD", cases_a_month: st.cases, minutes_today: st.man, queue_hours_today: st.queue, staff_hour_cost: st.hour, human_error_pct: st.herr, agent_share_pct: st.share, review_minutes: st.review, agent_error_pct: st.aerr, review_catch_pct: st.catch, cost_per_missed_error: st.miss, ai_cost_per_case: st.ai, platform_a_month: st.plat, build_cost: st.build, staff_hours_freed_a_month: Math.round(R.hours), net_saving_a_month: Math.round(R.net), payback_months: isFinite(R.pay) ? Math.round(R.pay * 10) / 10 : "never", turnaround_hours_today: Math.round(R.tatToday * 10) / 10, turnaround_hours_agent: Math.round(R.tatAgent * 100) / 100, error_cost_today: Math.round(R.errToday), error_cost_agent: Math.round(R.errAgent) }; }
  calc();
  var noteHolder = $("#ro-note"); if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "agent-roi", facts: facts });
  var holder = $("#ro-talk"); if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "agent-roi", toolName: "Agent ROI Planner", lines: lines, link: link, linkNote: "The link in your message reopens the planner with your numbers." });
  window.__ro = { calc0: calc0, st: st, PRESET: PRESET };
})();
