// Mule Network Explorer: one account is reported by a scam victim. Follow the money to the rest of the ring, and compare
// that with a rule that looks at one account at a time. Runs entirely in the browser, no AI.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var REPORT = 24, MAXD = 96, MIN_IN = 800, CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var st = { seed: 17, pass: 80, hrs: 12, payers: 2, hops: 4, delay: 24, dev: true, cur: "$", view: "net", reveal: false, sel: null };
  var used = false, talkBox = null, last = null, world = null, pos = null, posKey = "";

  /* ---------- formats and repeatable randomness ---------- */
  function money(v) {
    var a = Math.abs(v), s = v < 0 ? "−" : "", c = st.cur;
    return s + c + (a >= 1e6 ? (a / 1e6).toFixed(2) + "m" : a >= 1e4 ? (a / 1e3).toFixed(1) + "k" : Math.round(a).toLocaleString("en-GB"));
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function stream(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
  function keyed(key) { return stream(hash(st.seed + "|" + key))(); } // the same payment always behaves the same way, with or without a freeze

  /* ---------- the sample: a ring of 11 mule accounts among ordinary customers ---------- */
  function build() {
    var r = stream(st.seed * 7919 + 17), N = [], T = [], by = {};
    function node(id, kind, role, dev) { var n = { id: id, kind: kind, role: role, dev: dev || null }; N.push(n); by[id] = n; return n; }
    function pay(t, a, b, amt) { T.push({ t: t, a: a, b: b, amt: Math.round(amt) }); }
    function u(a, b) { return a + (b - a) * r(); }
    var i, C = ["C1", "C2", "C3", "C4"], L = ["L1", "L2", "L3", "L4", "L5"], X = ["X1", "X2"];
    C.forEach(function (id) { node(id, "mule", "Collector: takes the victims' payments"); });
    L.forEach(function (id) { node(id, "mule", "Middle layer: mixes and moves the money"); });
    X.forEach(function (id) { node(id, "mule", "Cash-out: takes the money out of the bank"); });
    // who sends to whom inside the ring
    var ls = L.slice().sort(function () { return r() - 0.5; }), next = {}, slow = ls[4];
    next.C1 = [ls[0], ls[1]]; next.C2 = [ls[1], ls[2]]; next.C3 = [ls[2], ls[4]]; next.C4 = [ls[3]];
    next[ls[0]] = [r() < 0.5 ? ls[3] : "X1"]; next[ls[1]] = ["X1"]; next[ls[2]] = ["X2"]; next[ls[3]] = ["X2"]; next[ls[4]] = ["X1"];
    by[slow].role = "Patient mule: waits two days before moving the money";
    ["C1", "C3", slow].forEach(function (k) { by[k].dev = "A"; });
    ["X1", "X2"].forEach(function (k) { by[k].dev = "B"; });
    // victims: 12 scam payments over about five days
    var victims = [], order = ["C1", "C2", "C3", "C1", "C2", "C3", "C1", "C2", "C4", "C1", "C3", "C2"];
    for (i = 0; i < 12; i++) {
      node("V" + i, "good", "Scam victim");
      victims.push({ t: i === 0 ? 0 : i * 9.5 + u(-3, 3), a: "V" + i, b: order[i], amt: Math.round(u(9, 48)) * 100 });
    }
    // ordinary life
    node("EMP", "good", "Employer paying wages"); node("SH1", "good", "Grocery shop"); node("SH2", "good", "Café"); node("SUP", "good", "Wholesaler");
    node("LAND", "good", "Landlord"); node("TRE", "good", "Flat-share treasurer: collects rent and pays the landlord"); node("ORG", "good", "Trip organiser: collects from friends and pays the travel agent");
    node("TRAV", "good", "Travel agent"); node("MKT", "good", "Online seller"); node("SAV", "good", "Savings account"); node("BIKE", "good", "Sold a bike to a mule, then bought a new one"); node("CYC", "good", "Bike shop");
    node("FLT", "good", "Flatmate who shares a tablet with a mule", "C"); by.C2.dev = "C";
    var staff = []; for (i = 0; i < 14; i++) { node("P" + i, "good", "Ordinary customer"); staff.push("P" + i); }
    by.P0.dev = "D"; by.P1.dev = "D"; // a couple sharing a laptop: nothing to do with the ring
    var paid = staff.slice(0, 9).concat(["FLT", "V3", "V7", "C2"]);
    [-96, 66].forEach(function (t) { paid.forEach(function (p) { pay(t + u(0, 1), "EMP", p, u(1500, 2600)); }); });
    staff.concat(["FLT", "V1", "V5", "V8", "C1", "C3", "L2"]).forEach(function (p) { [0, 1].forEach(function (k) { pay(u(-90, 118), p, r() < 0.6 ? "SH1" : "SH2", u(15, 140)); }); });
    [-60, 30, 100].forEach(function (t) { pay(t, "SH1", "SUP", u(500, 900)); pay(t + 6, "SH2", "SUP", u(200, 400)); });
    ["P9", "P10", "P11", "P12", "P13"].forEach(function (p) { pay(10 + u(0, 4), p, "TRE", u(520, 640)); }); pay(17, "TRE", "LAND", 2850);
    ["P2", "P4", "P6", "P8", "P10", "V10"].forEach(function (p) { pay(26 + u(0, 5), p, "ORG", u(260, 420)); }); pay(34, "ORG", "TRAV", 1950);
    ["P1", "P3", "P5", "P7", "V2", "V6"].forEach(function (p, k) { pay(-50 + k * 13, p, "MKT", u(90, 260)); }); pay(44, "MKT", "SAV", 700);
    pay(20, ls[1], "BIKE", 950); pay(25, "BIKE", "CYC", 930);
    // account numbers give nothing away
    var nums = {}; N.forEach(function (n) { var x; do { x = 1000 + Math.floor(r() * 9000); } while (nums[x]); nums[x] = 1; n.no = x; });
    return { N: N, by: by, T: T, victims: victims, next: next, slow: slow, mules: N.filter(function (n) { return n.kind === "mule"; }).length };
  }

  // Run the stolen money through the ring. With a freeze, frozen accounts can't send or receive from that hour on.
  function run(w, frozen, at) {
    var q = [], bal = {}, tx = [], lost = 0, stopped = 0, total = 0;
    function push(e) { q.push(e); }
    w.victims.forEach(function (v, i) { push({ t: v.t, kind: "in", a: v.a, b: v.b, amt: v.amt, key: "v" + i }); total += v.amt; });
    function blocked(id, t) { return frozen && frozen[id] && t >= at; }
    function plan(id, t, key) { // the mule moves the money on, keeping a small cut
      var slow = id === w.slow, wait = slow ? 40 + keyed(key + id) * 18 : id[0] === "X" ? 1 + keyed(key + id) * 5 : 1.5 + keyed(key + id) * 6;
      if (id[0] === "X") { push({ t: t + wait, kind: "out", a: id, share: 0.97, key: key + id }); return; }
      var to = w.next[id]; to.forEach(function (b, k) { push({ t: t + wait + k * 1.5, kind: "fwd", a: id, b: b, share: k === to.length - 1 ? 0.95 : 0.5, key: key + id + k }); });
    }
    while (q.length) {
      q.sort(function (x, y) { return x.t - y.t; });
      var e = q.shift(), amt;
      if (e.kind === "in") {
        if (blocked(e.b, e.t)) { stopped += e.amt; continue; }
        amt = e.amt;
      } else {
        if (blocked(e.a, e.t) || (e.b && blocked(e.b, e.t))) continue;
        amt = Math.floor((bal[e.a] || 0) * e.share); if (amt < 20) continue;
        bal[e.a] -= amt;
      }
      if (e.kind === "out") { lost += amt; tx.push({ t: e.t, a: e.a, b: "OUT", amt: amt, ring: true }); continue; }
      bal[e.b] = (bal[e.b] || 0) + amt; tx.push({ t: e.t, a: e.a, b: e.b, amt: amt, ring: true });
      plan(e.b, e.t, e.key);
    }
    return { tx: tx, lost: lost, stopped: stopped, total: total };
  }

  /* ---------- what the bank can see by a given hour ---------- */
  function stats(w, tx, t) {
    var s = {}; w.N.forEach(function (n) { s[n.id] = { ins: [], outs: [], tin: 0, tout: 0, from: {}, to: {} }; });
    tx.forEach(function (x) {
      if (x.t > t) return;
      var a = s[x.a], b = s[x.b];
      if (a) { a.outs.push(x); a.tout += x.amt; a.to[x.b] = (a.to[x.b] || 0) + x.amt; }
      if (b) { b.ins.push(x); b.tin += x.amt; b.from[x.a] = (b.from[x.a] || 0) + x.amt; }
    });
    return s;
  }
  // First money in is the first money out; what share left again within H hours? Money that arrived less than H hours ago and
  // hasn't moved yet isn't judged: it may still be about to go.
  function passShare(x, H, now) {
    if (!x.tin) return 0;
    var left = x.ins.map(function (i) { return { t: i.t, amt: i.amt }; }), quick = 0, k = 0;
    x.outs.forEach(function (o) {
      var need = o.amt;
      while (need > 0 && k < left.length && left[k].t <= o.t) {
        var take = Math.min(need, left[k].amt); left[k].amt -= take; need -= take;
        if (o.t - left[k].t <= H) quick += take;
        if (left[k].amt <= 0) k++; else break;
      }
    });
    var pending = 0; for (; k < left.length; k++) if (now - left[k].t < H) pending += left[k].amt;
    x.judged = x.tin - pending; return x.judged > 0 ? quick / x.judged : 0;
  }
  function detect(w, s, now) {
    var ps = {}, rule = {}, net = {}, H = st.hrs, X = st.pass / 100;
    w.N.forEach(function (n) { ps[n.id] = passShare(s[n.id], H, now); });
    function payers(id) { return Object.keys(s[id].from).length; }
    rule.C1 = "reported by a victim"; net.C1 = "reported by a victim";
    w.N.forEach(function (n) { if (!rule[n.id] && ps[n.id] >= X && s[n.id].judged >= MIN_IN && payers(n.id) >= st.payers) rule[n.id] = plural(payers(n.id), "payer") + ", " + Math.round(ps[n.id] * 100) + "% passed on within " + H + "h"; });
    var front = ["C1"];
    for (var h = 1; h <= st.hops && front.length; h++) {
      var nextF = [];
      front.forEach(function (id) {
        Object.keys(s[id].from).concat(Object.keys(s[id].to)).forEach(function (o) {
          if (net[o] || !w.by[o]) return;
          if (ps[o] >= X && s[o].judged >= MIN_IN) { net[o] = (h === 1 ? "1 step" : h + " steps") + " away, " + Math.round(ps[o] * 100) + "% passed on within " + H + "h"; nextF.push(o); }
        });
        if (st.dev && w.by[id].dev) w.N.forEach(function (n) { if (!net[n.id] && n.dev === w.by[id].dev && s[n.id].ins.length + s[n.id].outs.length) { net[n.id] = "shares a device with account " + w.by[id].no; nextF.push(n.id); } });
      });
      front = nextF;
    }
    return { ps: ps, rule: rule, net: net };
  }
  function measure(w, flags, at, base) {
    var f = run(w, flags, at), ids = Object.keys(flags);
    return { found: ids.filter(function (i) { return w.by[i].kind === "mule"; }).length, wrong: ids.filter(function (i) { return w.by[i].kind !== "mule"; }).length, saved: base.lost - f.lost, lost: f.lost };
  }
  function sweep(w, base, all) {
    var out = [];
    for (var d = 0; d <= MAXD; d += 4) { var at = REPORT + d, g = detect(w, stats(w, all, at), at); out.push({ d: d, net: measure(w, g.net, at, base).saved, rule: measure(w, g.rule, at, base).saved }); }
    return out;
  }

  /* ---------- the map ---------- */
  function narrow() { return window.innerWidth < 640; }
  function layout(w, all, W, H) { // a simple spring layout, worked out once per sample so nothing jumps while you explore
    var r = stream(st.seed * 31 + 5), P = {}, E = {}, ids = w.N.map(function (n) { return n.id; }).concat(["OUT"]);
    ids.forEach(function (id) { P[id] = { x: W * (0.2 + 0.6 * r()), y: H * (0.2 + 0.6 * r()) }; });
    all.forEach(function (x) { if (P[x.a] && P[x.b]) E[x.a + ">" + x.b] = [x.a, x.b]; });
    var es = Object.keys(E).map(function (k) { return E[k]; }), k = Math.sqrt(W * H / ids.length) * 0.82, temp = W / 8;
    for (var it = 0; it < 420; it++) {
      var D = {}; ids.forEach(function (i) { D[i] = { x: (W / 2 - P[i].x) * 0.16 * (H / W), y: (H / 2 - P[i].y) * 0.16 * (W / H) }; });
      for (var a = 0; a < ids.length; a++) for (var b = a + 1; b < ids.length; b++) {
        var p = P[ids[a]], q = P[ids[b]], dx = p.x - q.x, dy = p.y - q.y, d = Math.max(1, Math.sqrt(dx * dx + dy * dy)), f = k * k / d / d;
        D[ids[a]].x += dx * f; D[ids[a]].y += dy * f; D[ids[b]].x -= dx * f; D[ids[b]].y -= dy * f;
      }
      es.forEach(function (e) { var p = P[e[0]], q = P[e[1]], dx = p.x - q.x, dy = p.y - q.y, d = Math.max(1, Math.sqrt(dx * dx + dy * dy)), f = d / k * 0.55; D[e[0]].x -= dx * f; D[e[0]].y -= dy * f; D[e[1]].x += dx * f; D[e[1]].y += dy * f; });
      ids.forEach(function (i) { var l = Math.max(0.01, Math.sqrt(D[i].x * D[i].x + D[i].y * D[i].y)), m = Math.min(l, temp); P[i].x += D[i].x / l * m; P[i].y += D[i].y / l * m; });
      temp = Math.max(0.6, temp * 0.985);
    }
    // stretch to fill the frame, then nudge apart any dots that ended up too close
    function fit(ax, size, a, b) { var v = ids.map(function (i) { return P[i][ax]; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); ids.forEach(function (i) { P[i][ax] = a + (P[i][ax] - lo) / (hi - lo) * (size - a - b); }); }
    fit("x", W, 24, 24); fit("y", H, 30, 18);
    for (var z = 0; z < 60; z++) for (var c = 0; c < ids.length; c++) for (var e2 = c + 1; e2 < ids.length; e2++) {
      var m1 = P[ids[c]], m2 = P[ids[e2]], ex = m2.x - m1.x || 0.1, ey = m2.y - m1.y, dd = Math.sqrt(ex * ex + ey * ey), gap = ids[e2] === "OUT" ? 36 : 25;
      if (dd < gap) { var push = (gap - dd) / 2 / dd; m1.x = Math.max(24, Math.min(W - 24, m1.x - ex * push)); m1.y = Math.max(30, Math.min(H - 18, m1.y - ey * push)); m2.x = Math.max(24, Math.min(W - 24, m2.x + ex * push)); m2.y = Math.max(30, Math.min(H - 18, m2.y + ey * push)); }
    }
    return P;
  }
  function drawMap(L) {
    var W = narrow() ? 400 : 1000, H = narrow() ? 540 : 520, key = st.seed + ":" + W;
    if (posKey !== key) { pos = layout(world, L.all, W, H); posKey = key; }
    var flags = st.view === "net" ? L.det.net : L.det.rule, agg = {}, svg, w = world;
    L.all.forEach(function (x) { if (x.t > L.at) return; var k = x.a + ">" + x.b; agg[k] = agg[k] || { a: x.a, b: x.b, amt: 0 }; agg[k].amt += x.amt; });
    svg = '<svg class="cs-svg mn-map" viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="Map of payments between accounts. ' + Object.keys(flags).length + ' accounts flagged.">';
    svg += '<defs><marker id="mn-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" class="mn-arr"/></marker><marker id="mn-b" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" class="mn-arrf"/></marker></defs>';
    if (st.dev && st.view === "net") { // shared devices, as dotted links
      var seen = {}; w.N.forEach(function (n) { if (!n.dev) return; if (seen[n.dev]) { var p = pos[seen[n.dev]], q = pos[n.id]; if (flags[n.id] && flags[seen[n.dev]]) svg += '<line x1="' + p.x.toFixed(1) + '" y1="' + p.y.toFixed(1) + '" x2="' + q.x.toFixed(1) + '" y2="' + q.y.toFixed(1) + '" class="mn-dev"/>'; } else seen[n.dev] = n.id; });
    }
    Object.keys(agg).map(function (k) { return agg[k]; }).sort(function (x, y) { return (flags[x.a] ? 1 : 0) - (flags[y.a] ? 1 : 0); }).forEach(function (e) {
      var p = pos[e.a], q = pos[e.b]; if (!p || !q) return;
      var hot = flags[e.a] && (flags[e.b] || e.b === "OUT"), selE = st.sel && (e.a === st.sel || e.b === st.sel), d = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), g = e.b === "OUT" ? 17 : 10;
      svg += '<line x1="' + p.x.toFixed(1) + '" y1="' + p.y.toFixed(1) + '" x2="' + (q.x - (q.x - p.x) / d * g).toFixed(1) + '" y2="' + (q.y - (q.y - p.y) / d * g).toFixed(1) + '" stroke-width="' + (0.8 + e.amt / 3500).toFixed(2) + '" class="mn-e' + (hot ? " hot" : "") + (selE ? " sel" : "") + '" marker-end="url(#' + (hot ? "mn-b" : "mn-a") + ')"/>';
    });
    if (agg[Object.keys(agg).filter(function (k) { return /OUT$/.test(k); })[0]]) svg += '<g class="mn-out"><circle cx="' + pos.OUT.x.toFixed(1) + '" cy="' + pos.OUT.y.toFixed(1) + '" r="15"/><text x="' + pos.OUT.x.toFixed(1) + '" y="' + (pos.OUT.y + 3.5).toFixed(1) + '" text-anchor="middle">cash</text></g>';
    w.N.forEach(function (n) {
      var s = L.s[n.id]; if (!s.ins.length && !s.outs.length) return;
      var p = pos[n.id], f = flags[n.id], cls = "mn-n" + (n.id === "C1" ? " rep" : f ? " flag" : "") + (st.reveal ? (n.kind === "mule" ? (f ? " hit" : " miss") : f ? " wrong" : "") : "") + (st.sel === n.id ? " on" : "");
      svg += '<g class="' + cls + '" data-id="' + n.id + '" tabindex="0" role="button" aria-label="Account ' + n.no + (f ? ", flagged" : "") + '"><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="14" class="mn-hit"/><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (f ? 8 : 6) + '" class="mn-c"/>';
      if (f || st.sel === n.id || (st.reveal && n.kind === "mule")) svg += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 12).toFixed(1) + '" text-anchor="middle" class="mn-t">' + n.no + "</text>";
      svg += "</g>";
    });
    $("#mn-map").innerHTML = svg + "</svg>";
  }

  function card(L) {
    var box = $("#mn-card"), n = st.sel && world.by[st.sel]; box.innerHTML = "";
    function add(tag, cls, t) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = t; box.appendChild(e); return e; }
    if (!n) { add("b", "", "Tap any account"); add("p", "", "See who paid it, how fast the money moved on, and why it was or wasn't flagged."); return; }
    var s = L.s[n.id], fr = Object.keys(s.from), to = Object.keys(s.to);
    add("span", "mono cs-k", n.id === "C1" ? "Reported by a victim" : "Account"); add("b", "mn-no", String(n.no));
    if (st.reveal) add("p", n.kind === "mule" ? "mn-bad" : "mn-ok", (n.kind === "mule" ? "Mule. " : "Genuine. ") + n.role + ".");
    var dl = document.createElement("dl");
    [["Paid in", money(s.tin) + " from " + plural(fr.length, "account")], ["Paid out", money(s.tout) + " to " + plural(to.length, "account")], ["Passed on within " + st.hrs + "h", s.tin ? Math.round(L.det.ps[n.id] * 100) + "%" : "nothing paid in"],
      ["One-account rule", L.det.rule[n.id] ? "Flagged: " + L.det.rule[n.id] : "Not flagged"], ["Network view", L.det.net[n.id] ? "Flagged: " + L.det.net[n.id] : "Not flagged"]].forEach(function (r) { var a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = r[0]; b.textContent = r[1]; dl.appendChild(a); dl.appendChild(b); });
    box.appendChild(dl);
  }

  /* ---------- charts ---------- */
  function barChart(L) {
    var W = narrow() ? 360 : 560, H = 230, rows = [["Mules found", L.mNet.found, L.mRule.found, "ok"], ["Mules missed", world.mules - L.mNet.found, world.mules - L.mRule.found, "bad"], ["Genuine customers frozen", L.mNet.wrong, L.mRule.wrong, "bad"]];
    var mx = world.mules, L0 = 12, R = 34, svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + rows.map(function (r) { return r[0] + ": network view " + r[1] + ", one-account rule " + r[2]; }).join("; ") + '">';
    rows.forEach(function (r, i) {
      var y = 8 + i * 74, sc = (W - L0 - R - 106) / mx;
      svg += '<text x="' + L0 + '" y="' + (y + 10) + '" class="mn-bl">' + r[0] + "</text>";
      [["Network view", r[1], "mn-net"], ["One-account rule", r[2], "mn-rule"]].forEach(function (b, k) {
        var yy = y + 18 + k * 23; svg += '<text x="' + L0 + '" y="' + (yy + 12) + '">' + b[0] + '</text><rect x="' + (L0 + 106) + '" y="' + yy + '" width="' + Math.max(1, b[1] * sc).toFixed(1) + '" height="17" rx="3" class="' + b[2] + '"/><text x="' + (L0 + 112 + b[1] * sc).toFixed(1) + '" y="' + (yy + 12.5) + '" class="mn-bv">' + b[1] + "</text>";
      });
    });
    $("#mn-bars").innerHTML = svg + "</svg>";
  }
  function timeChart(L) {
    var W = narrow() ? 360 : 560, H = 230, l = 48, R = 14, Tp = 16, Bm = 40, mx = L.base.lost;
    var X = function (d) { return l + d / MAXD * (W - l - R); }, Y = function (v) { return Tp + (H - Tp - Bm) * (1 - v / mx); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Money protected by how many hours after the report you act">';
    [0, 0.25, 0.5, 0.75, 1].forEach(function (p) { svg += '<line x1="' + l + '" x2="' + (W - R) + '" y1="' + Y(mx * p).toFixed(1) + '" y2="' + Y(mx * p).toFixed(1) + '" class="cs-grid"/><text x="' + (l - 6) + '" y="' + (Y(mx * p) + 3).toFixed(1) + '" text-anchor="end">' + money(mx * p) + "</text>"; });
    ["rule", "net"].forEach(function (k) { svg += '<path d="' + L.sw.map(function (p, i) { return (i ? "L" : "M") + X(p.d).toFixed(1) + " " + Y(p[k]).toFixed(1); }).join(" ") + '" class="mn-ln mn-ln-' + k + '"/>'; });
    svg += '<line x1="' + X(st.delay).toFixed(1) + '" x2="' + X(st.delay).toFixed(1) + '" y1="' + Tp + '" y2="' + (H - Bm) + '" class="cs-cutline" stroke-dasharray="4 3"/><circle cx="' + X(st.delay).toFixed(1) + '" cy="' + Y(L.mNet.saved).toFixed(1) + '" r="5" class="mn-d-net"/><circle cx="' + X(st.delay).toFixed(1) + '" cy="' + Y(L.mRule.saved).toFixed(1) + '" r="5" class="mn-d-rule"/>';
    [0, 24, 48, 72, 96].forEach(function (d) { svg += '<text x="' + X(d).toFixed(1) + '" y="' + (H - 24) + '" text-anchor="middle">' + d + "h</text>"; });
    svg += '<text x="' + ((l + W - R) / 2) + '" y="' + (H - 8) + '" text-anchor="middle">hours after the first report</text>';
    $("#mn-time").innerHTML = svg + "</svg>";
  }
  function table(L) {
    var tb = $("#mn-list"); tb.innerHTML = "";
    var ids = world.N.map(function (n) { return n.id; }).filter(function (i) { return L.det.net[i] || L.det.rule[i]; });
    function row(cells, th) { var tr = document.createElement("tr"); cells.forEach(function (c) { var d = document.createElement(th ? "th" : "td"); d.textContent = c; tr.appendChild(d); }); tb.appendChild(tr); return tr; }
    row(["Account", "Paid in", "Passed on fast", "Network view", "One-account rule"].concat(st.reveal ? ["Really"] : []), true);
    ids.sort(function (a, b) { return L.s[b].tin - L.s[a].tin; }).forEach(function (i) { var n = world.by[i]; row([String(n.no), money(L.s[i].tin), Math.round(L.det.ps[i] * 100) + "%", L.det.net[i] || "not flagged", L.det.rule[i] || "not flagged"].concat(st.reveal ? [(n.kind === "mule" ? "Mule. " : "Genuine. ") + n.role] : [])); });
  }

  /* ---------- the page ---------- */
  function compute() {
    var base = run(world, null, 0), all = world.T.concat(base.tx).sort(function (x, y) { return x.t - y.t; }), at = REPORT + st.delay, s = stats(world, all, at), det = detect(world, s, at);
    return { base: base, all: all, at: at, s: s, det: det, mNet: measure(world, det.net, at, base), mRule: measure(world, det.rule, at, base), sw: sweep(world, base, all) };
  }
  function calc() {
    ["pass", "hrs", "payers", "hops", "delay"].forEach(function (k) { st[k] = Number($("#mn-" + k).value); });
    $("#mn-pass-v").textContent = st.pass + "%"; $("#mn-hrs-v").textContent = plural(st.hrs, "hour"); $("#mn-payers-v").textContent = st.payers + " or more"; $("#mn-hops-v").textContent = plural(st.hops, "step"); $("#mn-delay-v").textContent = st.delay ? plural(st.delay, "hour") + " later" : "at once";
    var L = last = compute(), mules = world.mules;
    drawMap(L); card(L); barChart(L); timeChart(L); table(L);
    $("#mn-found").textContent = L.mNet.found + " of " + mules; $("#mn-found-e").textContent = "one-account rule: " + L.mRule.found;
    $("#mn-wrong").textContent = L.mNet.wrong; $("#mn-wrong-e").textContent = "one-account rule: " + L.mRule.wrong;
    $("#mn-saved").textContent = money(L.mNet.saved); $("#mn-saved-e").textContent = "one-account rule: " + money(L.mRule.saved);
    $("#mn-lost").textContent = money(L.mNet.lost); $("#mn-lost-e").textContent = "if nobody acts: " + money(L.base.lost);
    var best = L.sw.reduce(function (a, p) { return p.net > a.net ? p : a; }, L.sw[0]), dm = L.mNet.found - L.mRule.found, t;
    t = "Starting from one reported account, the network view finds " + L.mNet.found + " of the " + mules + " mules" + (dm > 0 ? ", " + dm + " more than the one-account rule." : dm < 0 ? ", " + (-dm) + " fewer than the one-account rule." : ", the same as the one-account rule.");
    t += " It protects " + money(L.mNet.saved) + " of victims' money" + (L.mNet.saved > L.mRule.saved + 50 ? ", against " + money(L.mRule.saved) + " for the rule." : L.mNet.saved < L.mRule.saved - 50 ? "; the rule protects more here, " + money(L.mRule.saved) + "." : ", about the same as the rule.");
    if (L.mNet.wrong) t += " The price: " + plural(L.mNet.wrong, "genuine customer") + " frozen by mistake, so someone should check before freezing.";
    if (best.net > L.mNet.saved + 500) t += best.d < st.delay ? " Acting " + (best.d ? "at " + best.d + " hours" : "at once") + " would have protected " + money(best.net) + ": every hour lets more money out." : " Waiting until " + best.d + " hours would show more of the ring and protect " + money(best.net) + ".";
    $("#mn-story").textContent = t;
    $("#mn-reveal").textContent = st.reveal ? "Hide who the mules are" : "Show who the mules are"; $("#mn-key-truth").hidden = !st.reveal;
    if (talkBox) talkBox.akRefresh();
  }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-mule-network-explorer-use"); } }
  function mark(box, key, val) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === val)); }); }
  function radios(box, key, fn) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.addEventListener("click", function () { mark(box, key, x.dataset[key]); fn(x.dataset[key]); touch(); calc(); }); }); }
  radios("#mn-view", "v", function (v) { st.view = v; }); radios("#mn-dev", "d", function (v) { st.dev = v === "1"; }); radios("#mn-cur", "c", function (v) { st.cur = v; });
  ["pass", "hrs", "payers", "hops", "delay"].forEach(function (k) { $("#mn-" + k).addEventListener("input", function () { touch(); calc(); }); });
  $("#mn-reveal").addEventListener("click", function () { st.reveal = !st.reveal; touch(); calc(); });
  $("#mn-new").addEventListener("click", function () { st.seed = 1 + Math.floor(Math.random() * 9999); st.reveal = false; st.sel = null; world = build(); touch(); calc(); });
  function pick(e) { var g = e.target.closest && e.target.closest(".mn-n"); if (!g) return; var id = g.dataset.id; st.sel = st.sel === id ? null : id; touch(); drawMap(last); card(last); var again = document.querySelector('.mn-n[data-id="' + id + '"]'); if (again && e.type === "keydown") again.focus(); }
  $("#mn-map").addEventListener("click", pick);
  $("#mn-map").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } });
  var wasNarrow = narrow(); window.addEventListener("resize", function () { if (narrow() !== wasNarrow) { wasNarrow = narrow(); calc(); } });

  // settings from a shared link (?s=seed&p=80&h=12&m=3&n=4&a=24&d=1&k=GBP)
  (function () {
    var q = new URLSearchParams(location.search), n = parseInt(q.get("s"), 10); if (n > 0 && n < 100000) st.seed = n;
    [["p", "pass"], ["h", "hrs"], ["m", "payers"], ["n", "hops"], ["a", "delay"]].forEach(function (p) { if (q.get(p[0]) == null) return; var v = Number(q.get(p[0])), i = $("#mn-" + p[1]); if (v >= Number(i.min) && v <= Number(i.max)) i.value = v; });
    if (q.get("d") === "0") { st.dev = false; mark("#mn-dev", "d", "0"); }
    Object.keys(CODES).forEach(function (k) { if (CODES[k] === q.get("k")) { st.cur = k; mark("#mn-cur", "c", k); } });
  })();
  world = build(); calc();
  var holder = $("#mn-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "mule-network", toolName: "Mule Network Explorer",
    lines: function () { var L = last; return ["Settings: " + st.pass + "% passed on within " + st.hrs + "h · " + plural(st.hops, "step") + " from the reported account · shared devices " + (st.dev ? "on" : "off") + " · acting " + st.delay + "h after the report",
      "Network view: " + L.mNet.found + " of " + world.mules + " mules, " + L.mNet.wrong + " genuine frozen, " + money(L.mNet.saved) + " protected. One-account rule (" + st.payers + "+ payers): " + L.mRule.found + " mules, " + L.mRule.wrong + " genuine frozen, " + money(L.mRule.saved) + " protected"]; },
    link: function () { return location.origin + location.pathname + "?s=" + st.seed + "&p=" + st.pass + "&h=" + st.hrs + "&m=" + st.payers + "&n=" + st.hops + "&a=" + st.delay + "&d=" + (st.dev ? 1 : 0) + "&k=" + CODES[st.cur]; },
    linkNote: "The link in your message reopens the map with your exact sample and settings. Nothing is stored." });
  window.__mn = { st: st, get last() { return last; }, get world() { return world; }, build: build, compute: compute, run: run, set: function (seed) { st.seed = seed; world = build(); return compute(); } };
})();
