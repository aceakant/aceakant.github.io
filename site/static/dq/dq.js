// Data Quality Scorecard: scores a table for completeness, validity, consistency, uniqueness and freshness, and ranks
// the fixes that matter most for risk reporting. Works on three illustrative sample files or the visitor's own CSV,
// which is read in the browser and never sent anywhere. No AI.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var DIMS = [["complete", "Completeness", 25], ["valid", "Validity", 25], ["consistent", "Consistency", 20], ["unique", "Uniqueness", 15], ["fresh", "Freshness", 15]];
  var MAX_ROWS = 100000, MAX_BYTES = 25 * 1024 * 1024;
  var st = { data: "loans", cur: "$", report: "2026-11-30", stale: 35, target: 95 }, used = false, talkBox = null, last = null, T = null, upName = "";

  /* ---------- formats ---------- */
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function money(v) { var a = Math.abs(v), s = v < 0 ? "−" : "", c = st.cur;
    if (a >= 1e9) return s + c + (a / 1e9).toFixed(2) + "bn"; if (a >= 1e6) return s + c + (a / 1e6).toFixed(2) + "m"; if (a >= 1e4) return s + c + Math.round(a / 1e3) + "k"; return s + c + Math.round(a).toLocaleString("en-GB"); }
  function count(n) { return Math.round(n).toLocaleString("en-GB"); }
  function pc(v, dp) { return (v * 100).toFixed(dp == null ? 1 : dp) + "%"; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------- reading a CSV ---------- */
  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    var first = text.slice(0, text.indexOf("\n") > 0 ? text.indexOf("\n") : text.length);
    var delim = [",", ";", "\t", "|"].sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var rows = [], row = [], cell = "", q = false, i = 0, n = text.length, c;
    for (; i < n; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"' && cell === "") { q = true; continue; }
      if (c === delim) { row.push(cell); cell = ""; continue; }
      if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; if (rows.length > MAX_ROWS) break; continue; }
      cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    if (rows.length < 2) return null;
    var head = rows[0].map(function (h, k) { return h.trim() || "column " + (k + 1); });
    var body = rows.slice(1, MAX_ROWS + 1).map(function (r) { var o = []; for (var k = 0; k < head.length; k++) o.push(r[k] == null ? "" : r[k]); return o; });
    return { head: head, rows: body, cut: rows.length - 1 > MAX_ROWS };
  }

  /* ---------- value tests ---------- */
  var MISSING = /^\s*$|^\s*(na|n\/a|null|none|nan|nil|-|--|\?|missing|unknown)\s*$/i;
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function num(s) { s = String(s).trim().replace(/^[$£€]|^C\$|\s/g, ""); if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); return /^-?\d+(\.\d+)?$|^-?\.\d+$/.test(s) ? Number(s) : NaN; }
  function dim(y, m) { return [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  function shape(s, dayFirst) { // -> {y,m,d,fmt} or null if it doesn't look like a date
    s = String(s).trim(); var m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T][\d:.]+Z?)?$/.exec(s))) return { y: +m[1], m: +m[2], d: +m[3], fmt: "YYYY-MM-DD" };
    if ((m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s))) return { y: +m[1], m: +m[2], d: +m[3], fmt: "YYYY/MM/DD" };
    if ((m = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/.exec(s))) return dayFirst ? { y: +m[3], m: +m[2], d: +m[1], fmt: "DD/MM/YYYY" } : { y: +m[3], m: +m[1], d: +m[2], fmt: "MM/DD/YYYY" };
    if ((m = /^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})$/.exec(s)) && MON[m[2].toLowerCase()]) return { y: +m[3], m: MON[m[2].toLowerCase()], d: +m[1], fmt: "DD-Mon-YYYY" };
    return null;
  }
  function realDate(p) { return p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= dim(p.y, p.m) && p.y > 1900 && p.y < 2100; }
  function dayNo(p) { return Date.UTC(p.y, p.m - 1, p.d) / 864e5; }
  function norm(s) { return String(s).toLowerCase().replace(/[\s_\-\.]+/g, ""); }

  /* ---------- what each column is ---------- */
  function roleOf(name) {
    var h = " " + name.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
    return {
      id: /( id |^ id | no | number | ref | reference |_id)/.test(h) || /(loan|account|customer|txn|transaction|card|client)(id| id)/.test(h.replace(/ /g, " ")),
      amount: /balance|amount|exposure|outstanding|principal|limit|income|salary|value| amt /.test(h),
      exposure: /balance|outstanding|exposure|principal|amount/.test(h) && !/limit|income|salary/.test(h),
      limit: /limit/.test(h),
      age: / age /.test(h), dob: /birth| dob /.test(h),
      rate: / rate | pct | percent /.test(h) || /interest/.test(h), ratio: / ltv | dti |utili[sz]ation| ratio /.test(h),
      dpd: / dpd |days past due|days late|arrears days|days in arrears/.test(h),
      email: /e ?mail/.test(h), country: /country/.test(h), status: /status|stage/.test(h),
      start: /open|start|disburs|origination|booked|application|txn date|transaction date| trade /.test(h),
      end: /close|closed| end |maturity|settle|posted|expiry/.test(h),
      future: /maturity|expiry| due |next |review/.test(h),
      update: /as of|asof|updated|update|snapshot|refresh|extract|loaded|batch date|report date/.test(h),
      optional: /close|closed| end |maturity|write ?off|note|comment|middle|address 2|line 2|reason|second/.test(h)
    };
  }
  function profile(T) {
    return T.head.map(function (name, k) {
      var role = roleOf(name), vals = T.rows.map(function (r) { return r[k]; }), present = vals.filter(function (v) { return !MISSING.test(v); });
      var col = { k: k, name: name, role: role, n: present.length, type: "text" };
      if (!present.length) { col.type = "empty"; return col; }
      var nums = present.filter(function (v) { return !isNaN(num(v)); }).length;
      var dayFirst = true; present.forEach(function (v) { var m = /^(\d{1,2})[\/.](\d{1,2})[\/.]\d{4}$/.exec(String(v).trim()); if (m && +m[2] > 12) dayFirst = false; });
      col.dayFirst = dayFirst;
      var dates = present.filter(function (v) { return shape(v, dayFirst); }).length;
      var distinct = {}; present.forEach(function (v) { distinct[v] = 1; }); col.distinct = Object.keys(distinct).length;
      if (dates >= 0.8 * present.length) col.type = "date";
      else if (nums >= 0.8 * present.length) col.type = "number";
      else if (col.distinct <= 30 || col.distinct <= 0.02 * present.length) col.type = "category";
      if (role.id && col.distinct >= 0.9 * present.length && col.type !== "date") col.type = "id";
      if (col.type === "date") { var fm = {}; present.forEach(function (v) { var p = shape(v, dayFirst); if (p) fm[p.fmt] = (fm[p.fmt] || 0) + 1; }); col.fmt = Object.keys(fm).sort(function (a, b) { return fm[b] - fm[a]; })[0]; }
      if (role.country) col.iso = present.filter(function (v) { return /^[A-Za-z]{2}$/.test(String(v).trim()); }).length >= 0.8 * present.length;
      if (col.type === "category") { // spelling variants: the most common spelling of each normalised value is the "right" one
        var BOOL = { y: 1, yes: 1, "true": 1, t: 1, "1": 1, n: 0, no: 0, "false": 0, f: 0, "0": 0 };
        col.bool = present.every(function (v) { return BOOL[norm(v)] != null; });
        col.kf = col.bool ? function (v) { return BOOL[norm(v)] ? "T" : "F"; } : norm;
        var byNorm = {}; present.forEach(function (v) { var key = col.kf(v); (byNorm[key] = byNorm[key] || {})[v] = (byNorm[key][v] || 0) + 1; });
        col.canon = {}; Object.keys(byNorm).forEach(function (key) { var sp = byNorm[key]; col.canon[key] = Object.keys(sp).sort(function (a, b) { return sp[b] - sp[a]; })[0]; });
      }
      return col;
    });
  }

  /* ---------- the checks ---------- */
  var WHY = {
    missing: ["Blank values drop records from totals or get filled with guesses, so reports under- or over-state exposure.", "Make the field mandatory at source and backfill from the system of record."],
    notnum: ["Text in a number column breaks totals and model inputs.", "Validate the type at entry; clean the stray text in the feed."],
    neg: ["A negative balance or amount is usually a sign or loading error, and it nets off real exposure.", "Check the sign convention in the feed; refunds belong in their own field."],
    range: ["Impossible values distort averages, limits monitoring and model inputs.", "Add a range check at entry and correct the records at source."],
    baddate: ["Impossible dates break vintage, ageing and roll-rate reports.", "Reject dates that don't exist; fix the records from source documents."],
    placeholder: ["Placeholder dates like 01/01/1900 or 31/12/9999 hide a missing value and distort ages and terms.", "Store a blank with a reason code instead of a dummy date."],
    future: ["A date after the report date usually means a typing or time-zone error.", "Reject future dates at entry unless the field is meant to hold one."],
    dob: ["An age outside 18 to 110 is a wrong date of birth, which breaks affordability and eligibility checks.", "Re-verify against identity documents."],
    email: ["Invalid contact details mean you can't reach the customer for collections or fraud alerts.", "Validate the format at entry; confirm with a code."],
    country: ["Unknown country codes break sanctions screening and geographic risk reports.", "Use a reference list of ISO country codes."],
    fmt: ["Mixed date formats get read wrongly: 03/04 can be 3 April or 4 March.", "Agree one date format for the feed (YYYY-MM-DD is safest)."],
    variant: ["Spelling variants split one category into several in every report.", "Use a drop-down or reference table instead of free text."],
    order: ["An end date before the start date means one of the two is wrong.", "Add a cross-field check; correct from source documents."],
    statusdpd: ["Status and days past due disagree, so arrears counts depend on which field a report uses.", "Derive the status from days past due by one agreed rule."],
    overlimit: ["Balances far above the limit are either a loading error or an over-limit risk nobody flagged.", "Reconcile with the card system; flag genuine over-limit accounts."],
    dupid: ["The same record loaded twice double-counts exposure and losses.", "Enforce a unique key and de-duplicate the load."],
    duprow: ["Exact copies of a row double-count everything on it.", "De-duplicate the load and find the step that repeats it."],
    stale: ["Old records make the report describe the past, not today.", "Find the feed that stopped updating and set an alert on its age."]
  };
  var LABEL = { missing: "Blank values", notnum: "Text in a number column", neg: "Negative values", range: "Impossible values", baddate: "Dates that don't exist", placeholder: "Placeholder dates",
    future: "Dates in the future", dob: "Age outside 18 to 110", email: "Invalid email addresses", country: "Unknown country codes", fmt: "Mixed date formats", variant: "Spelling variants",
    order: "End date before start date", statusdpd: "Status disagrees with days past due", overlimit: "Balance far above the limit", dupid: "Duplicate IDs", duprow: "Exact duplicate rows", stale: "Records not updated recently" };
  var DIM_OF = { missing: "complete", notnum: "valid", neg: "valid", range: "valid", baddate: "valid", placeholder: "valid", future: "valid", dob: "valid", email: "valid", country: "valid",
    fmt: "consistent", variant: "consistent", order: "consistent", statusdpd: "consistent", overlimit: "consistent", dupid: "unique", duprow: "unique", stale: "fresh" };

  function check(T, cols, reportDay, staleDays) {
    var R = T.rows, N = R.length, issues = {}, cell = {}, D = {};
    DIMS.forEach(function (d) { D[d[0]] = { checks: 0, fails: 0 }; });
    function flag(type, col, i, note) {
      var key = type + "|" + (col ? col.name : ""); var it = issues[key] || (issues[key] = { type: type, col: col ? col.name : "", rows: [], ex: [] });
      if (it.rows[it.rows.length - 1] !== i) { it.rows.push(i); if (it.ex.length < 3 && note != null) it.ex.push(note); }
      var ck = i + ":" + (col ? col.k : -1); if (!cell[ck]) cell[ck] = LABEL[type];
    }
    var colFails = cols.map(function () { return { complete: 0, valid: 0, consistent: 0, vchecks: 0, cchecks: 0 }; });
    cols.forEach(function (col, ci) {
      var k = col.k, r = col.role, cf = colFails[ci];
      for (var i = 0; i < N; i++) {
        var v = R[i][k], miss = MISSING.test(v);
        if (!col.role.optional && col.type !== "empty") { D.complete.checks++; if (miss) { D.complete.fails++; cf.complete++; flag("missing", col, i); } }
        else if (col.type === "empty" && !col.role.optional) { D.complete.checks++; D.complete.fails++; cf.complete++; flag("missing", col, i); }
        if (miss) continue;
        var bad = null, x;
        if (col.type === "number" || ((r.amount || r.age || r.rate || r.ratio || r.dpd) && col.type !== "date" && col.type !== "id")) {
          x = num(v);
          if (isNaN(x)) bad = "notnum";
          else if (r.amount && x < 0) bad = "neg";
          else if (r.age && (x < 18 || x > 110)) bad = "range";
          else if (r.dpd && (x < 0 || x > 3650 || x % 1)) bad = "range";
          else if (r.rate && !r.ratio && (x < 0 || x > 100)) bad = "range";
          else if (r.ratio && (x < 0 || x > 200)) bad = "range";
          D.valid.checks++; cf.vchecks++;
        } else if (col.type === "date") {
          var p = shape(v, col.dayFirst); D.valid.checks++; cf.vchecks++;
          if (!p) bad = "baddate";
          else {
            if (p.y <= 1900 || p.y >= 2100) bad = "placeholder";
            else if (!realDate(p)) bad = "baddate";
            else if (dayNo(p) > reportDay && !r.future) bad = "future";
            else if (r.dob) { var age = (reportDay - dayNo(p)) / 365.25; if (age < 18 || age > 110) bad = "dob"; }
            D.consistent.checks++; cf.cchecks++;
            if (p.fmt !== col.fmt) { D.consistent.fails++; cf.consistent++; flag("fmt", col, i, v); }
          }
        } else if (r.email) { D.valid.checks++; cf.vchecks++; if (!/^[^\s@,;]+@[^\s@,;]+\.[A-Za-z]{2,}$/.test(String(v).trim())) bad = "email"; }
        else if (r.country && col.iso) { D.valid.checks++; cf.vchecks++; var cc = String(v).trim(); if (!/^[A-Z]{2}$/.test(cc) || /^(XX|ZZ|AA|QQ|UK|EU)$/.test(cc)) bad = "country"; }
        if (bad) { D.valid.fails++; cf.valid++; flag(bad, col, i, v); }
        if (col.type === "category" && col.canon) {
          D.consistent.checks++; cf.cchecks++;
          if (col.canon[col.kf(v)] !== v) { D.consistent.fails++; cf.consistent++; flag("variant", col, i, v + " → " + col.canon[col.kf(v)]); }
        }
      }
    });
    // checks across fields
    function find(f) { for (var j = 0; j < cols.length; j++) if (f(cols[j])) return cols[j]; return null; }
    var cStart = find(function (c) { return c.type === "date" && c.role.start && !c.role.end; }), cEnd = find(function (c) { return c.type === "date" && c.role.end; });
    var cDpd = find(function (c) { return c.role.dpd && c.type === "number"; }), cStat = find(function (c) { return c.role.status && c.type === "category"; });
    var cLim = find(function (c) { return c.role.limit && c.type === "number"; }), cBal = find(function (c) { return c.role.exposure && c.type === "number" && c !== cLim; });
    var cUpd = find(function (c) { return c.type === "date" && c.role.update; }), cId = find(function (c) { return c.type === "id" || (c.role.id && c.distinct > 0.8 * c.n); });
    for (var i = 0; i < N; i++) {
      var row = R[i];
      if (cStart && cEnd) { var a = shape(row[cStart.k], cStart.dayFirst), b = shape(row[cEnd.k], cEnd.dayFirst);
        if (a && b && realDate(a) && realDate(b)) { D.consistent.checks++; if (dayNo(b) < dayNo(a)) { D.consistent.fails++; flag("order", cEnd, i, row[cStart.k] + " → " + row[cEnd.k]); } } }
      if (cDpd && cStat) { var dp = num(row[cDpd.k]), s = norm(row[cStat.k]);
        if (!isNaN(dp) && !MISSING.test(row[cStat.k])) { D.consistent.checks++;
          var current = /^(current|uptodate|performing|ok|good|active|normal|regular)$/.test(s), late = /arrear|delinq|default|pastdue|late|npa|stage3|writ/.test(s);
          if ((dp >= 30 && current) || (dp === 0 && late)) { D.consistent.fails++; flag("statusdpd", cStat, i, String(row[cStat.k]).trim() + " at " + dp + " days"); } } }
      if (cLim && cBal) { var bl = num(row[cBal.k]), lm = num(row[cLim.k]);
        if (!isNaN(bl) && !isNaN(lm) && lm > 0) { D.consistent.checks++; if (bl > lm * 1.1) { D.consistent.fails++; flag("overlimit", cBal, i, Math.round(bl) + " vs " + Math.round(lm)); } } }
    }
    // uniqueness: duplicate IDs, and exact copies of a row
    var seenId = {}, seenRow = {}, dupRows = {};
    for (i = 0; i < N; i++) {
      var key = R[i].join("\u0001");
      if (seenRow[key] != null) { dupRows[i] = 1; flag("duprow", null, i, "row " + (seenRow[key] + 2) + " and row " + (i + 2)); } else seenRow[key] = i;
      if (cId && !MISSING.test(R[i][cId.k])) { var id = String(R[i][cId.k]).trim();
        if (seenId[id] != null && !dupRows[i]) { dupRows[i] = 1; flag("dupid", cId, i, id); } else if (seenId[id] == null) seenId[id] = i; }
    }
    D.unique.checks = N; D.unique.fails = Object.keys(dupRows).length;
    // freshness: records whose last-updated date is older than the window
    var freshCol = cUpd;
    if (freshCol) for (i = 0; i < N; i++) { var u = shape(R[i][freshCol.k], freshCol.dayFirst);
      if (u && realDate(u)) { D.fresh.checks++; if (reportDay - dayNo(u) > staleDays) { D.fresh.fails++; flag("stale", freshCol, i, R[i][freshCol.k]); } } }
    // scores
    var score = {}, wsum = 0, tot = 0;
    DIMS.forEach(function (d) { var x = D[d[0]]; score[d[0]] = x.checks ? 100 * (1 - x.fails / x.checks) : null; if (x.checks) { wsum += d[2]; tot += d[2] * score[d[0]]; } });
    var overall = wsum ? tot / wsum : 0;
    // records with any issue, and the money on them
    var anyRow = {}, list = Object.keys(issues).map(function (key) { var it = issues[key]; it.rows.forEach(function (r) { anyRow[r] = 1; }); return it; });
    var expo = function (rows) { if (!cBal) return null; var s = 0; rows.forEach(function (r) { var x = num(R[r][cBal.k]); if (!isNaN(x)) s += Math.abs(x); }); return s; };
    list.forEach(function (it) { it.n = it.rows.length; it.exposure = expo(it.rows); it.dim = DIM_OF[it.type]; });
    // rank: money first (where there's a balance column), then records; weight by how much the dimension counts
    var wDim = {}; DIMS.forEach(function (d) { wDim[d[0]] = d[2]; });
    list.sort(function (a, b) { var ka = (a.exposure != null ? a.exposure : a.n) * wDim[a.dim], kb = (b.exposure != null ? b.exposure : b.n) * wDim[b.dim]; return kb - ka || b.n - a.n; });
    var totalExpo = expo(R.map(function (_, j) { return j; }));
    var anyList = Object.keys(anyRow).map(Number);
    return { N: N, cols: cols, colFails: colFails, D: D, score: score, overall: overall, issues: list, anyRows: anyList, anyExpo: expo(anyList), totalExpo: totalExpo, cell: cell,
      cBal: cBal, cUpd: freshCol, cId: cId };
  }

  /* ---------- the sample files ---------- */
  function ymd(day) { var d = new Date(day * 864e5); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function dmy(day) { var d = new Date(day * 864e5); return pad(d.getUTCDate()) + "/" + pad(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); }
  var REP = Date.UTC(2026, 10, 30) / 864e5;
  var FIRST = ["Alex", "Sam", "Maria", "Jonas", "Aisha", "Liam", "Noor", "Elena", "Tom", "Yuki", "Omar", "Clara", "Mateo", "Ines", "Ravi", "Zoe", "Hugo", "Lena", "Kofi", "Mia"];
  var LAST = ["Novak", "Berg", "Silva", "Okafor", "Moreau", "Kim", "Rossi", "Haddad", "Larsen", "Costa", "Nagy", "Walsh", "Duarte", "Fischer", "Ito", "Mensah", "Petrov", "Lindqvist", "Byrne", "Santos"];
  function sample(id) {
    var r = rng(id === "loans" ? 7 : id === "cards" ? 19 : 31), rows = [], head, i;
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    if (id === "loans") {
      head = ["loan_id", "customer_id", "product", "region", "open_date", "close_date", "balance", "credit_limit", "interest_rate", "days_past_due", "status", "borrower_age", "last_updated"];
      for (i = 0; i < 1500; i++) {
        var prod = pick(["Personal loan", "Personal loan", "Credit card", "Credit card", "Car loan", "Mortgage"]), reg = pick(["North", "South", "East", "West"]);
        var open = REP - 30 - Math.floor(r() * 1400), lim = prod === "Mortgage" ? 150000 + Math.floor(r() * 250000) : prod === "Car loan" ? 8000 + Math.floor(r() * 22000) : prod === "Credit card" ? 1000 + Math.floor(r() * 9000) : 3000 + Math.floor(r() * 17000);
        var bal = Math.round(lim * (prod === "Credit card" ? 0.1 + 0.8 * r() : 0.35 + 0.6 * r()));
        var u = r(), dpd = u < 0.88 ? 0 : u < 0.93 ? 1 + Math.floor(r() * 29) : u < 0.96 ? 30 + Math.floor(r() * 30) : u < 0.98 ? 60 + Math.floor(r() * 30) : 90 + Math.floor(r() * 120);
        var row = ["L" + (100001 + i), "C" + (50001 + Math.floor(r() * 1300)), prod, reg, ymd(open), "", String(bal), String(lim),
          (prod === "Mortgage" ? 3 + 3 * r() : prod === "Car loan" ? 5 + 6 * r() : prod === "Credit card" ? 18 + 10 * r() : 7 + 12 * r()).toFixed(2),
          String(dpd), dpd >= 90 ? "Default" : dpd >= 30 ? "Arrears" : "Current", String(21 + Math.floor(r() * 50)), reg === "East" && r() < 0.62 ? "2026-09-30" : ymd(REP - Math.floor(r() * 3))];
        if (r() < 0.04) row[5] = ymd(Math.min(open + 200 + Math.floor(r() * 400), REP - 5));
        rows.push(row);
      }
      // the problems a real loan file tends to have
      rows.forEach(function (row, j) {
        var u = r();
        if (u < 0.035) row[3] = ""; else if (u < 0.05) row[11] = ""; else if (u < 0.058) row[8] = "NULL";
        if (r() < 0.005) row[11] = pick(["212", "3", "199", "-1"]);
        if (r() < 0.006) row[6] = "-" + row[6];
        if (r() < 0.003) row[8] = pick(["145.00", "250.00"]);
        if (r() < 0.004) row[4] = "2025-02-31";
        if (r() < 0.003) row[4] = "1900-01-01";
        if (r() < 0.022) { var p = row[4].split("-"); if (p.length === 3 && +p[1] <= 12 && row[4] !== "2025-02-31") row[4] = p[2] + "/" + p[1] + "/" + p[0]; }
        if (r() < 0.03) row[10] = pick(["current", "CURRENT", "Current ", "arrears", "DEFAULT"]).replace(/ $/, " ");
        if (row[9] !== "0" && +row[9] >= 30 && r() < 0.12) row[10] = "Current";
        if (row[5] && r() < 0.15) row[5] = ymd(REP - 1500 - Math.floor(r() * 200));
        if (row[2] === "Credit card" && r() < 0.02) row[6] = String(Math.round(+row[7] * (1.4 + r())));
      });
      for (i = 0; i < 18; i++) { var d = rows[Math.floor(r() * rows.length)].slice(); d[6] = String(Math.round(+d[6] * 0.97)); rows.splice(Math.floor(r() * rows.length), 0, d); }
      for (i = 0; i < 6; i++) rows.splice(Math.floor(r() * rows.length), 0, rows[Math.floor(r() * rows.length)].slice());
      return { head: head, rows: rows, name: "Sample loan book", report: "2026-11-30", stale: 35, about: "1,500 loans from four regions, with the problems real loan files tend to have." };
    }
    if (id === "cards") {
      head = ["txn_id", "card_id", "txn_date", "posted_date", "amount", "currency", "merchant_category", "country", "channel", "fraud_flag", "extract_date"];
      for (i = 0; i < 2400; i++) {
        var td = REP - 2 - Math.floor(r() * 30), amt = Math.round(Math.exp(3 + 1.4 * r() + r() * r() * 3) * 100) / 100;
        var batchOld = r() < 0.03;
        rows.push(["T" + (9000001 + i), "K" + (40001 + Math.floor(r() * 700)), ymd(td), ymd(td + (r() < 0.8 ? 1 : 2)), amt.toFixed(2), pick(["USD", "USD", "EUR", "GBP"]),
          pick(["Groceries", "Fuel", "Travel", "Electronics", "Restaurants", "Online retail", "Gift cards", "Utilities"]), pick(["US", "US", "GB", "DE", "FR", "CA", "NL", "ES", "IE"]),
          pick(["Online", "Online", "In store", "In store", "ATM"]), r() < 0.012 ? "Y" : "N", batchOld ? ymd(REP - 47) : ymd(REP)]);
      }
      rows.forEach(function (row) {
        var u = r();
        if (u < 0.03) row[6] = ""; else if (u < 0.042) row[7] = "";
        if (r() < 0.008) row[4] = "-" + row[4];
        if (r() < 0.004) row[4] = "n/a";
        if (r() < 0.006) row[7] = pick(["XX", "Unknown", "U.S."]);
        if (r() < 0.025) row[9] = pick(["yes", "no", "1", "0", "No", "Yes"]);
        if (r() < 0.006) row[3] = ymd(REP - 40);
        if (r() < 0.003) row[2] = ymd(REP + 3 + Math.floor(r() * 30));
        if (r() < 0.02) row[8] = pick(["online", "ONLINE", "in-store", "In Store"]);
      });
      var batch = rows.slice(800, 836).map(function (x) { return x.slice(); });
      batch.forEach(function (x) { rows.splice(820 + Math.floor(r() * 400), 0, x); });
      return { head: head, rows: rows, name: "Sample card transactions", report: "2026-11-30", stale: 7, about: "A month of card payments, including a batch that was loaded twice." };
    }
    head = ["customer_id", "full_name", "email", "date_of_birth", "country", "annual_income", "employment_status", "segment", "kyc_review_due", "last_updated"];
    for (i = 0; i < 900; i++) {
      var fn = pick(FIRST), ln = pick(LAST), dob = REP - Math.floor((19 + r() * 60) * 365.25), inc = Math.round((18000 + Math.exp(r() * 2.2) * 15000) / 100) * 100;
      rows.push(["C" + (50001 + i), fn + " " + ln, (fn + "." + ln + (r() < 0.5 ? Math.floor(r() * 90 + 10) : "")).toLowerCase() + "@" + pick(["example.com", "mail.example", "post.example"]), ymd(dob),
        pick(["GB", "IE", "DE", "FR", "NL", "US", "CA", "ES", "IT", "SE"]), String(inc), pick(["Employed", "Employed", "Employed", "Self-employed", "Retired", "Student"]),
        pick(["Mass", "Mass", "Affluent", "Small business"]), ymd(REP + 30 + Math.floor(r() * 700)), r() < 0.06 ? ymd(REP - 200 - Math.floor(r() * 400)) : ymd(REP - Math.floor(r() * 20))]);
    }
    rows.forEach(function (row) {
      var u = r();
      if (u < 0.065) row[5] = ""; else if (u < 0.09) row[2] = ""; else if (u < 0.1) row[6] = "Unknown";
      if (r() < 0.02) row[2] = row[2].replace("@", " at ");
      if (r() < 0.006) row[2] = row[2].replace(/\.(com|example)$/, "");
      if (r() < 0.006) row[3] = ymd(REP - Math.floor(r() * 3000));
      if (r() < 0.004) row[3] = "1900-01-01";
      if (r() < 0.04) row[6] = pick(["self employed", "Self Employed", "SELF-EMPLOYED", "employed", "Employed "]);
      if (r() < 0.015) row[3] = dmy(Date.UTC(+row[3].slice(0, 4), +row[3].slice(5, 7) - 1, +row[3].slice(8, 10)) / 864e5);
      if (r() < 0.004) row[5] = "-" + row[5];
      if (r() < 0.006) row[4] = pick(["XX", "UK", "Germany"]);
    });
    for (i = 0; i < 9; i++) { var c = rows[Math.floor(r() * rows.length)].slice(); c[2] = c[2].toUpperCase(); rows.splice(Math.floor(r() * rows.length), 0, c); }
    return { head: head, rows: rows, name: "Sample customer records", report: "2026-11-30", stale: 90, about: "900 customer records from ten countries, as a CRM export often looks." };
  }

  /* ---------- charts and tables ---------- */
  function dimChart(res) {
    var W = 560, H = 244, L = 104, R = 46, Tp = 22, row = 40, bh = 22;
    var X = function (v) { return L + v / 100 * (W - L - R); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Score for each data-quality dimension out of 100, with the score needed for risk reporting">';
    [0, 25, 50, 75, 100].forEach(function (v) { svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + Tp + '" y2="' + (Tp + row * 5) + '" class="cs-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (Tp + row * 5 + 14) + '" text-anchor="middle">' + v + "</text>"; });
    DIMS.forEach(function (d, i) {
      var y = Tp + i * row + (row - bh) / 2, s = res.score[d[0]];
      svg += '<text x="' + (L - 8) + '" y="' + (y + bh / 2 + 4) + '" text-anchor="end" class="dq-dl">' + d[1] + "</text>";
      svg += '<rect x="' + L + '" y="' + y + '" width="' + (W - L - R) + '" height="' + bh + '" rx="4" class="dq-track"/>';
      if (s == null) { svg += '<text x="' + (L + 8) + '" y="' + (y + bh / 2 + 4) + '" class="dq-na">not measured' + (d[0] === "fresh" ? ": no last-updated date column" : "") + "</text>"; return; }
      var cls = s >= st.target ? "dq-g" : s >= st.target - 10 ? "dq-a" : "dq-r";
      svg += '<rect x="' + L + '" y="' + y + '" width="' + Math.max(1, X(s) - L).toFixed(1) + '" height="' + bh + '" rx="4" class="' + cls + '"><title>' + d[1] + ": " + s.toFixed(1) + " out of 100</title></rect>";
      svg += '<text x="' + (X(s) + 6).toFixed(1) + '" y="' + (y + bh / 2 + 4) + '" class="dq-v">' + s.toFixed(1) + "</text>";
    });
    var tx = X(st.target);
    svg += '<line x1="' + tx.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y1="' + (Tp - 4) + '" y2="' + (Tp + row * 5) + '" class="dq-tl"/><text x="' + (tx + (st.target > 85 ? -4 : 4)).toFixed(1) + '" y="12" text-anchor="' + (st.target > 85 ? "end" : "start") + '" class="dq-tt">your bar: ' + st.target + "</text>";
    $("#dq-dims").innerHTML = svg + "</svg>";
  }
  function heat(res) {
    var h = '<div class="dq-heat" role="table" aria-label="Score by column"><div class="dq-hr dq-hh" role="row"><span role="columnheader">Column</span><span role="columnheader">Type</span><span role="columnheader">Complete</span><span role="columnheader">Valid</span><span role="columnheader">Consistent</span></div>';
    res.cols.forEach(function (c, i) {
      var f = res.colFails[i], N = res.N;
      var comp = c.role.optional && c.type !== "empty" ? null : 1 - f.complete / N, val = f.vchecks ? 1 - f.valid / f.vchecks : null, con = f.cchecks ? 1 - f.consistent / f.cchecks : null;
      var cellH = function (v, note) { if (v == null) return '<span class="dq-c dq-cn" role="cell">' + (note || "—") + "</span>";
        var s = v * 100, cls = s >= st.target ? "dq-cg" : s >= st.target - 10 ? "dq-ca" : "dq-cr"; return '<span class="dq-c ' + cls + '" role="cell">' + (s >= 99.95 ? "100" : s.toFixed(1)) + "</span>"; };
      h += '<div class="dq-hr" role="row"><span class="dq-cname" role="cell" title="' + esc(c.name) + '">' + esc(c.name) + '</span><span class="dq-ctype" role="cell">' + ({ id: "ID", number: "number", date: "date", category: "category", text: "text", empty: "empty" })[c.type] + "</span>" +
        cellH(comp, "optional") + cellH(val) + cellH(con) + "</div>";
    });
    $("#dq-heat").innerHTML = h + "</div>";
  }
  function fixes(res) {
    var top = res.issues.slice(0, 8), ex = res.cBal != null;
    var t = "<thead><tr><th>#</th><th>Problem</th><th>Column</th><th>Records</th>" + (ex ? "<th>Balance on them</th>" : "") + "<th>Why it matters · how to fix</th></tr></thead><tbody>";
    if (!top.length) t += '<tr><td colspan="6">No problems found by these checks.</td></tr>';
    top.forEach(function (it, i) {
      t += "<tr><td>" + (i + 1) + "</td><td><b>" + LABEL[it.type] + '</b><small class="dq-dim">' + DIMS.filter(function (d) { return d[0] === it.dim; })[0][1] + (it.ex.length ? " · e.g. " + it.ex.map(function (x) { return "“" + esc(String(x).slice(0, 40)) + "”"; }).join(", ") : "") + "</small></td><td>" + esc(it.col || "whole row") + "</td><td>" + count(it.n) + " <small>(" + pc(it.n / res.N, 1) + ")</small></td>" +
        (ex ? "<td>" + (it.exposure != null ? money(it.exposure) : "—") + "</td>" : "") + '<td class="dq-why">' + WHY[it.type][0] + " <em>" + WHY[it.type][1] + "</em></td></tr>";
    });
    $("#dq-fix").innerHTML = t + "</tbody>";
  }
  function preview(res) {
    var bad = res.anyRows.slice(0, 8), h = "<thead><tr><th>Row</th>" + T.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
    bad.forEach(function (i) {
      var whole = res.cell[i + ":-1"];
      h += "<tr" + (whole ? ' class="dq-dup" title="' + esc(whole) + '"' : "") + "><td>" + (i + 2) + "</td>" + T.rows[i].map(function (v, k) { var f = res.cell[i + ":" + k];
        return "<td" + (f ? ' class="dq-bad" title="' + esc(f) + '"' : "") + ">" + (MISSING.test(v) ? '<i class="dq-blank">' + (v.trim() ? esc(v) : "blank") + "</i>" : esc(String(v).slice(0, 32))) + "</td>"; }).join("") + "</tr>";
    });
    $("#dq-rows").innerHTML = h + "</tbody>";
  }

  /* ---------- the page ---------- */
  function calc() {
    $("#dq-f-v").textContent = st.stale + " days"; $("#dq-t-v").textContent = st.target + " / 100";
    if (!T) return;
    var rep = shape(st.report, true), repDay = rep && realDate(rep) ? dayNo(rep) : REP;
    var cols = T.cols || (T.cols = profile(T));
    var res = check(T, cols, repDay, st.stale);
    dimChart(res); heat(res); fixes(res); preview(res);
    var s = res.overall, measured = DIMS.filter(function (d) { return res.score[d[0]] != null; }), low = Math.min.apply(null, measured.map(function (d) { return res.score[d[0]]; }));
    // readiness is set by the weakest dimension: a good average can't hide a feed that stopped updating
    var lab = low >= st.target ? "Ready for risk reporting" : low >= st.target - 10 ? "Usable after the fixes below" : "Not ready for risk reporting";
    $("#dq-score").textContent = s.toFixed(1); $("#dq-score").parentNode.className = low >= st.target ? "good" : low >= st.target - 10 ? "warn" : "bad";
    $("#dq-score-em").textContent = lab;
    $("#dq-recs").textContent = count(res.N); $("#dq-recs-em").textContent = T.head.length + " columns" + (T.cut ? " · first " + count(MAX_ROWS) + " rows" : "");
    $("#dq-any").textContent = pc(res.anyRows.length / res.N, 1); $("#dq-any-em").textContent = count(res.anyRows.length) + " records have at least one problem";
    if (res.cBal) { $("#dq-exp").textContent = money(res.anyExpo); $("#dq-exp-em").textContent = pc(res.totalExpo ? res.anyExpo / res.totalExpo : 0, 1) + " of the " + money(res.totalExpo) + " in “" + res.cBal.name + "”"; }
    else { $("#dq-exp").textContent = "—"; $("#dq-exp-em").textContent = "no balance or amount column found"; }
    var worst = DIMS.filter(function (d) { return res.score[d[0]] != null; }).sort(function (a, b) { return res.score[a[0]] - res.score[b[0]]; })[0];
    var story = "“" + T.name + "” scores " + s.toFixed(1) + " out of 100 overall.";
    if (worst && res.score[worst[0]] < 99.5) story += " Its weakest area is " + worst[1].toLowerCase() + " at " + res.score[worst[0]].toFixed(1) + (res.score[worst[0]] < st.target ? ", below your bar of " + st.target : "") + ", so it is " + lab.toLowerCase() + ".";
    else story += " Every area meets your bar of " + st.target + ".";
    if (res.issues[0]) story += " Fix first: " + LABEL[res.issues[0].type].toLowerCase() + (res.issues[0].col ? " in “" + res.issues[0].col + "”" : "") + ", on " + count(res.issues[0].n) + " records" + (res.issues[0].exposure != null ? " holding " + money(res.issues[0].exposure) : "") + ".";
    var stale = res.issues.filter(function (x) { return x.type === "stale"; })[0];
    if (stale && stale.n / res.N > 0.03) {
      story += " " + pc(stale.n / res.N, 0) + " of records haven't been updated in over " + st.stale + " days";
      var src = null; // does one source (a region, a channel, a product) account for most of them?
      res.cols.forEach(function (c) { if (c.type !== "category" || src) return; var tally = {}, all = {};
        T.rows.forEach(function (row, i) { var v = String(row[c.k]).trim(); all[v] = (all[v] || 0) + 1; }); stale.rows.forEach(function (i) { var v = String(T.rows[i][c.k]).trim(); tally[v] = (tally[v] || 0) + 1; });
        Object.keys(tally).forEach(function (v) { if (!src && v && tally[v] >= 0.6 * stale.n && all[v] <= 0.4 * res.N) src = { col: c.name, v: v, share: tally[v] / stale.n }; }); });
      story += src ? ", and " + pc(src.share, 0) + " of them have " + src.col + " “" + src.v + "”: that source looks like it stopped sending." : ": check whether one source stopped sending.";
    }
    $("#dq-story").textContent = story;
    $("#dq-name").textContent = T.name; $("#dq-about").textContent = T.about || "";
    last = { res: res, s: s, lab: lab };
    if (talkBox) talkBox.akRefresh();
  }
  function load(id) {
    var s = sample(id); st.data = id; upName = "";
    T = { head: s.head, rows: s.rows, name: s.name, about: s.about };
    st.report = s.report; st.stale = s.stale; $("#dq-rep").value = st.report; $("#dq-f").value = st.stale;
    mark("#dq-data", "d", id); calc();
  }
  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === v)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-data-quality-scorecard-use"); } }
  function readFile(f) {
    var msg = $("#dq-msg");
    if (!f) return;
    if (f.size > MAX_BYTES) { msg.textContent = "That file is over 25 MB. Try a smaller extract (up to " + count(MAX_ROWS) + " rows)."; return; }
    var fr = new FileReader();
    fr.onload = function () {
      var p = parseCSV(String(fr.result));
      if (!p || !p.rows.length) { msg.textContent = "Couldn't read a table from that file. It needs a header row and at least one data row, separated by commas, semicolons or tabs."; return; }
      touch(); upName = f.name; st.data = "upload"; mark("#dq-data", "d", "upload");
      T = { head: p.head, rows: p.rows, cut: p.cut, name: f.name, about: "Your file, read in this browser tab only. Nothing was uploaded." };
      var t = new Date(); st.report = t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate()); $("#dq-rep").value = st.report;
      msg.textContent = "Read " + count(p.rows.length) + " rows and " + p.head.length + " columns from " + f.name + (p.cut ? " (only the first " + count(MAX_ROWS) + " rows are checked)" : "") + ".";
      calc();
    };
    fr.onerror = function () { msg.textContent = "Couldn't open that file."; };
    fr.readAsText(f);
  }
  Array.prototype.forEach.call(document.querySelectorAll("#dq-data .roi-c[data-d]"), function (x) { x.addEventListener("click", function () { if (x.dataset.d === "upload") { $("#dq-file").click(); return; } touch(); $("#dq-msg").textContent = ""; load(x.dataset.d); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#dq-cur .roi-c"), function (x) { x.addEventListener("click", function () { st.cur = x.dataset.c; mark("#dq-cur", "c", st.cur); calc(); }); });
  $("#dq-file").addEventListener("change", function (e) { readFile(e.target.files[0]); e.target.value = ""; });
  var drop = $("#dq-drop");
  ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("on"); }); });
  ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("on"); }); });
  drop.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });
  $("#dq-f").addEventListener("input", function (e) { st.stale = Number(e.target.value); touch(); calc(); });
  $("#dq-t").addEventListener("input", function (e) { st.target = Number(e.target.value); touch(); calc(); });
  $("#dq-rep").addEventListener("change", function (e) { if (e.target.value) { st.report = e.target.value; touch(); calc(); } });

  // settings from a shared link (?d=loans&r=2026-11-30&f=35&t=95&k=GBP)
  var q = new URLSearchParams(location.search), start = /^(loans|cards|customers)$/.test(q.get("d") || "") ? q.get("d") : "loans";
  Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#dq-cur", "c", k); } });
  load(start);
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get("r") || "")) { st.report = q.get("r"); $("#dq-rep").value = st.report; }
  [["f", "stale", "#dq-f"], ["t", "target", "#dq-t"]].forEach(function (p) { var v = Number(q.get(p[0])), i = $(p[2]); if (q.get(p[0]) && v >= Number(i.min) && v <= Number(i.max)) { st[p[1]] = v; i.value = v; } });
  calc();
  function link() { return location.origin + location.pathname + "?d=" + (st.data === "upload" ? "loans" : st.data) + "&r=" + st.report + "&f=" + st.stale + "&t=" + st.target + "&k=" + CODES[st.cur]; }
  function lines() {
    var L = last, res = L.res;
    return ["Data: " + (st.data === "upload" ? "my own file (" + count(res.N) + " records, " + T.head.length + " columns; the file itself is not shared)" : T.name + ", " + count(res.N) + " records") + " · stale after " + st.stale + " days · bar " + st.target + "/100",
      "Result: " + L.s.toFixed(1) + "/100, " + L.lab.toLowerCase() + " · " + DIMS.map(function (d) { return d[1] + " " + (res.score[d[0]] == null ? "n/a" : res.score[d[0]].toFixed(1)); }).join(", ") +
      (res.issues[0] ? " · top fix: " + LABEL[res.issues[0].type].toLowerCase() + (res.issues[0].col ? " in " + res.issues[0].col : "") : "")];
  }
  var holder = $("#dq-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "data-quality", toolName: "Data Quality Scorecard", lines: lines, link: link,
    linkNote: "The link in your message reopens the scorecard with the same sample and settings. Your own file is never included or stored." });
  window.__dq = { parseCSV: parseCSV, profile: profile, check: check, sample: sample, shape: shape, st: st, T: function () { return T; }, last: function () { return last; } };
})();
