// LLM Answer Checker: is an AI answer grounded in its source? The browser splits the answer into claims and checks
// each against the source text: word overlap with the best-matching source sentence, numbers that aren't in the
// source, a "not" on one side only, and caveats in the source the answer leaves out. Nothing is sent unless the
// visitor asks for the AI review, where a maker AI and a checker AI judge every claim and quote their evidence,
// and the browser then confirms each quote really is in the source.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var CODES = { "$": "USD", "£": "GBP", "€": "EUR", "C$": "CAD" };
  var SAMPLES = [
    { name: "Payment holiday policy",
      q: "Can a customer in financial difficulty get a payment holiday on a personal loan, and what happens to their loan?",
      a: "Yes, a customer in financial difficulty can ask for a payment holiday on a personal loan. The payment holiday can last up to 6 months. No interest is charged during the payment holiday. There is no fee for a payment holiday. It will not affect the customer's credit file.",
      s: "Payment holidays for personal loans. A customer in financial difficulty can ask for a payment holiday of up to 3 months. We only agree a payment holiday after an affordability review with the customer. Interest continues to be charged during the payment holiday, so the total amount repaid goes up. A payment holiday is reported to credit reference agencies as an arrangement to pay. Customers can have no more than one payment holiday in any 12-month period. A payment holiday cannot be offered on a loan that is already more than 90 days in arrears; these customers are referred to the collections team. There is no fee for a payment holiday." },
    { name: "Card dispute rules",
      q: "A customer's card was stolen and used. What will they get back, and by when?",
      a: "The customer must report the payment within 13 months. We refund an unauthorised payment by the end of the next business day after it is reported. The customer may have to pay up to {c}50 of losses from before they reported the card stolen. They pay nothing for payments made after they report the card stolen. The refund is guaranteed in every case.",
      s: "Disputing a card payment. Customers must report an unauthorised card payment within 13 months of the date it was taken. We refund an unauthorised payment by the end of the next business day after it is reported, unless we have reasonable grounds to suspect fraud by the customer. If the card was lost or stolen, the customer may have to pay up to {c}35 of losses from before they told us. The customer pays nothing for payments made after they report the card lost or stolen. A customer who acted with gross negligence, for example by writing their PIN on the card, may be liable for all losses before they reported it. Disputes about goods that did not arrive are handled as a chargeback and must be raised within 120 days." },
    { name: "Model validation standard",
      q: "How often must a high-risk credit model be validated, and what triggers an early review?",
      a: "High-risk models are revalidated every year. A model is reviewed early if its PSI goes above 0.1. A model is also reviewed early if its Gini falls by more than 10 points from development. The validation team must be independent of the team that built the model. Validation uses a holdout sample of at least 20% of the data.",
      s: "Model validation standard. Every credit model must be independently validated before it is first used. After that, high-risk models are revalidated every year. Other models are revalidated every three years. A model is reviewed early if its population stability index (PSI) goes above 0.25, or if its Gini falls by more than 10 points from development. The validation team must be independent of the team that built the model. Findings rated high must be fixed before the model is used, unless the Chief Risk Officer approves a time-limited exception." },
  ];
  var STOP = ("a an the and or of to in on for by at as is are was were be been being it its this that these those with from into than then there their they them we our us you your he she his her i if so do does did can could will would should may might also any all each such about after before over under up which who whom what when where how why yes").split(" ");
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1; });
  var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  var NEG = /\b(not|no|never|cannot|can't|won't|nothing|none|without)\b/i;
  var CAVEAT = /\b(only|unless|except|cannot|can't|must|no more than|at least|subject to|provided|liable|does not apply)\b/i;
  var CAVEAT_ALL = /\b(only|unless|except|cannot|can't|must|no more than|at least|subject to|provided|liable|does not apply)\b/gi;
  var V = { supported: ["Supported", "ok"], partly: ["Partly supported", "part"], number: ["Number not in the source", "bad"], contra: ["Contradicts the source", "bad"], none: ["Not found in the source", "bad"] };
  var st = { sample: 0, cur: "$", edited: false }, used = false, talkBox = null, last = null, timer = null;

  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function fill(t) { return t.split("{c}").join(st.cur); }
  function sentences(text) {
    return String(text).replace(/\s+/g, " ").trim().split(/(?<=[.!?;])\s+(?=[A-Z0-9"'(])/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 2; });
  }
  function stem(w) {
    if (w.length > 5 && /ies$/.test(w)) return w.slice(0, -3) + "y";
    if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
    if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
    if (w.length > 4 && /es$/.test(w) && !/(ss|us)es$/.test(w)) return w.slice(0, -1);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function words(s) {
    var out = {};
    s.toLowerCase().replace(/[’']s\b/g, "").replace(/[^a-z0-9.\s-]/g, " ").replace(/-/g, " ").split(/\s+/).forEach(function (w) {
      w = w.replace(/^\.+|\.+$/g, "");
      if (!w || STOPSET[w] || /^\d/.test(w) || NUMW[w]) return;
      w = stem(w); if (w.length > 1) out[w] = 1;
    });
    return out;
  }
  function numbers(s) {
    var out = [];
    (s.replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) || []).forEach(function (n) { out.push(String(Number(n))); });
    s.toLowerCase().split(/[^a-z]+/).forEach(function (w) { if (NUMW[w]) out.push(String(NUMW[w])); });
    return out;
  }
  function keys(o) { return Object.keys(o); }
  function overlap(a, b) { var k = keys(a); if (!k.length) return 0; var n = 0; k.forEach(function (w) { if (b[w]) n++; }); return n / k.length; }

  /* ---------- the check, in the browser ---------- */
  function check(q, answer, source) {
    var src = sentences(source).map(function (s) { return { text: s, w: words(s), neg: NEG.test(s), cav: CAVEAT.test(s) }; });
    var srcNums = {}; numbers(source).forEach(function (n) { srcNums[n] = 1; });
    var claims = sentences(answer).map(function (c) {
      var w = words(c), best = -1, score = 0;
      src.forEach(function (s, i) { var o = overlap(w, s.w); if (o > score + 1e-9) { score = o; best = i; } });
      var nums = numbers(c), missing = nums.filter(function (n) { return !srcNums[n]; });
      var neg = NEG.test(c), mismatch = best >= 0 && neg !== src[best].neg;
      var v = score < 0.35 ? "none" : missing.length ? "number" : mismatch && score >= 0.4 ? "contra" : score >= 0.6 ? "supported" : "partly";
      return { text: c, score: score, best: best, missing: missing, v: v };
    });
    var asked = words(q + " " + answer), qw = words(q), covered = {};
    // a claim that matches a sentence but drops its condition word ("unless", "only"...) leaves that caveat out too
    claims.forEach(function (c) {
      if (c.best < 0 || c.score < 0.35) return;
      var m = src[c.best].text.match(CAVEAT_ALL) || [], kept = m.every(function (w) { return new RegExp("\\b" + w + "\\b", "i").test(c.text); });
      if (kept) covered[c.best] = 1; else if (covered[c.best] == null) covered[c.best] = 0;
    });
    var caveats = [];
    src.forEach(function (s, i) { if (s.cav && covered[i] !== 1 && (covered[i] === 0 || (overlap(s.w, asked) >= 0.3 && overlap(s.w, qw) >= 0.15))) caveats.push({ i: i, text: s.text, dropped: covered[i] === 0 }); });
    var pts = 0; claims.forEach(function (c) { pts += c.v === "supported" ? 1 : c.v === "partly" ? 0.5 : 0; });
    return { src: src, claims: claims, caveats: caveats, score: claims.length ? Math.round(pts / claims.length * 100) : 0,
      supported: claims.filter(function (c) { return c.v === "supported"; }).length,
      badNums: claims.reduce(function (n, c) { return n + c.missing.length; }, 0) };
  }

  /* ---------- drawing ---------- */
  function bars(R) {
    var W = 560, L = 34, Rm = 96, Tp = 20, rowH = 30, H = Tp + R.claims.length * rowH + 30;
    var X = function (v) { return L + v * (W - L - Rm); };
    var svg = '<svg class="cs-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="How much of each claim\'s wording is found in its best-matching source sentence">';
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (Tp - 6) + '" y2="' + (H - 26) + '" class="cs-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + v * 100 + "%</text>"; });
    [[0.35, "not found below"], [0.6, "supported above"]].forEach(function (t) { svg += '<line x1="' + X(t[0]).toFixed(1) + '" x2="' + X(t[0]).toFixed(1) + '" y1="' + (Tp - 6) + '" y2="' + (H - 26) + '" class="llm-th"/><text x="' + (X(t[0]) + 3).toFixed(1) + '" y="' + (Tp - 9) + '" class="llm-tht">' + t[1] + "</text>"; });
    R.claims.forEach(function (c, i) {
      var y = Tp + i * rowH + 4;
      svg += '<text x="' + (L - 8) + '" y="' + (y + 13) + '" text-anchor="end" class="fom-lab">C' + (i + 1) + "</text>";
      svg += '<rect x="' + L + '" y="' + y + '" width="' + Math.max(1, X(c.score) - L).toFixed(1) + '" height="18" rx="4" class="llm-b llm-' + V[c.v][1] + '"><title>Claim ' + (i + 1) + ": " + Math.round(c.score * 100) + "% of its words found · " + V[c.v][0] + "</title></rect>";
      svg += '<text x="' + (X(c.score) + 5).toFixed(1) + '" y="' + (y + 13) + '" class="fom-v">' + Math.round(c.score * 100) + "%" + (c.v === "number" || c.v === "contra" ? " · " + (c.v === "number" ? "number" : "contradicts") : "") + "</text>";
    });
    $("#llm-bars").innerHTML = svg + "</svg>";
  }
  function marked(R) {
    $("#llm-ans").innerHTML = R.claims.map(function (c, i) { return '<span class="llm-cl llm-' + V[c.v][1] + '" data-i="' + i + '"><sup>C' + (i + 1) + "</sup>" + esc(c.text) + "</span>"; }).join(" ");
    var used = {}, cav = {};
    R.claims.forEach(function (c, i) { if (c.best >= 0 && c.score >= 0.35) (used[c.best] = used[c.best] || []).push("C" + (i + 1)); });
    R.caveats.forEach(function (c) { cav[c.i] = 1; });
    $("#llm-src").innerHTML = R.src.map(function (s, i) {
      return '<span class="llm-ss' + (used[i] ? " llm-used" : "") + (cav[i] ? " llm-cav" : "") + '">' + (used[i] ? "<sup>" + used[i].join(" ") + "</sup>" : cav[i] ? "<sup>missed</sup>" : "") + esc(s.text) + "</span>";
    }).join(" ");
  }
  function table(R) {
    var h = "<tr><th></th><th>Claim in the answer</th><th>Verdict</th><th>Closest source sentence</th></tr>";
    R.claims.forEach(function (c, i) {
      var why = c.v === "number" ? " " + c.missing.join(", ") + " is not anywhere in the source." : c.v === "contra" ? ' One says "not" or "no" and the other doesn\'t.' : "";
      h += "<tr><td class=\"ews-num\">C" + (i + 1) + "</td><td>" + esc(c.text) + '</td><td><span class="mr-pill ' + (V[c.v][1] === "ok" ? "ready" : V[c.v][1] === "part" ? "partly" : "gap") + '">' + V[c.v][0] + "</span><small class=\"llm-why\">" + Math.round(c.score * 100) + "% of its words found." + esc(why) + "</small></td><td>" + (c.best >= 0 && c.score >= 0.35 ? esc(R.src[c.best].text) : "<i>nothing close</i>") + "</td></tr>";
    });
    $("#llm-table").innerHTML = h;
    $("#llm-cavs").innerHTML = R.caveats.length ? "<b>Caveats in the source the answer leaves out:</b><ul>" + R.caveats.map(function (c) { return "<li>" + esc(c.text) + (c.dropped ? " <small>(a claim uses this sentence but drops its condition)</small>" : "") + "</li>"; }).join("") + "</ul>" : "<b>No caveats missed:</b> every condition in the source that bears on the question is covered by a claim.";
  }
  function calc() {
    var q = $("#llm-q").value, a = $("#llm-a").value, s = $("#llm-s").value;
    if (!a.trim() || !s.trim()) { $("#llm-story").textContent = "Add an answer and the source text to check it against."; return; }
    var R = check(q, a, s); last = R;
    bars(R); marked(R); table(R);
    var bad = R.claims.filter(function (c) { return V[c.v][1] === "bad"; });
    $("#llm-score").textContent = R.score + "%";
    $("#llm-score").parentNode.className = R.score >= 80 ? "good" : R.score < 60 ? "bad" : "";
    $("#llm-sup").textContent = R.supported + " of " + R.claims.length;
    $("#llm-nums").textContent = String(R.badNums);
    $("#llm-cav").textContent = String(R.caveats.length);
    var story = R.claims.length + " claims in the answer. " + R.supported + " are supported by the source";
    if (bad.length) story += "; " + bad.length + " " + (bad.length === 1 ? "isn't" : "aren't") + ": " + bad.map(function (c) { return "C" + (R.claims.indexOf(c) + 1) + " (" + V[c.v][0].toLowerCase() + ")"; }).join(", ");
    story += ".";
    if (R.caveats.length) story += " The answer also leaves out " + R.caveats.length + " condition" + (R.caveats.length > 1 ? "s" : "") + " a customer or colleague would need to know.";
    if (!bad.length && !R.caveats.length) story += " Nothing flagged: still read it, as word matching can't judge meaning.";
    $("#llm-story").textContent = story;
    if (st.ai) { st.ai.stale = true; drawAI(); }
    if (talkBox) talkBox.akRefresh();
  }
  function later() { clearTimeout(timer); timer = setTimeout(calc, 250); }

  /* ---------- samples, currency, inputs ---------- */
  function load(i) {
    st.sample = i; st.edited = false; var S = SAMPLES[i];
    $("#llm-q").value = fill(S.q); $("#llm-a").value = fill(S.a); $("#llm-s").value = fill(S.s);
    mark("#llm-samples", "s", String(i)); st.ai = null; drawAI(); calc();
  }
  function mark(box, key, v) { Array.prototype.forEach.call(document.querySelectorAll(box + " .roi-c"), function (x) { x.setAttribute("aria-checked", String(x.dataset[key] === v)); }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-llm-answer-checker-use"); } }
  $("#llm-samples").innerHTML = SAMPLES.map(function (S, i) { return '<button type="button" class="roi-c" role="radio" data-s="' + i + '" aria-checked="' + (i === 0) + '">' + esc(S.name) + "</button>"; }).join("");
  Array.prototype.forEach.call(document.querySelectorAll("#llm-samples .roi-c"), function (x) { x.addEventListener("click", function () { touch(); load(Number(x.dataset.s)); }); });
  Array.prototype.forEach.call(document.querySelectorAll("#llm-cur .roi-c"), function (x) { x.addEventListener("click", function () {
    var old = st.cur; st.cur = x.dataset.c; mark("#llm-cur", "c", st.cur);
    ["#llm-q", "#llm-a", "#llm-s"].forEach(function (id) { var el = $(id); el.value = el.value.split(old).join(st.cur); });
    calc();
  }); });
  ["#llm-q", "#llm-a", "#llm-s"].forEach(function (id) { $(id).addEventListener("input", function () { st.edited = true; mark("#llm-samples", "s", "-"); touch(); later(); }); });
  $("#llm-ans").addEventListener("click", function (e) { var c = e.target.closest(".llm-cl"); if (!c) return; var row = $("#llm-table").rows[Number(c.dataset.i) + 1]; if (row) row.scrollIntoView({ behavior: "smooth", block: "center" }); });

  /* ---------- the AI review: maker-checker, then the browser checks every quote ---------- */
  var api = (function () { var m = document.querySelector('meta[name="ak-api"]'); return m ? (m.content || "").replace(/\/$/, "") : ""; })();
  function norm(s) { return String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase(); }
  function checkAI() {
    var a = st.ai, src = norm($("#llm-s").value); a.qOk = 0; a.qN = 0;
    a.claims.forEach(function (c) { if (c.evidence) { a.qN++; c.found = src.indexOf(norm(c.evidence).replace(/^\.\.\.|\.\.\.$/g, "").trim()) >= 0; if (c.found) a.qOk++; } });
    (a.missing_caveats || []).forEach(function (c) { if (c.quote) { a.qN++; c.found = src.indexOf(norm(c.quote)) >= 0; if (c.found) a.qOk++; } });
  }
  var AV = { supported: ["Supported", "ready"], partly: ["Partly supported", "partly"], unsupported: ["Not in the source", "gap"], contradicted: ["Contradicts the source", "gap"] };
  function drawAI() {
    var out = $("#llm-ai-out");
    if (!st.ai) { out.hidden = true; out.innerHTML = ""; return; }
    var a = st.ai, v = { confirmed: 0, corrected: 0, removed: 0 };
    (a.reviews || []).forEach(function (r) { if (r.verdict in v) v[r.verdict]++; });
    var h = '<div class="ainote-memo"><p class="rab-sk mono">Judged by a maker AI, checked by a checker AI</p><h4>Is the answer grounded? ' + esc({ yes: "Yes", partly: "Partly", no: "No" }[a.grounded] || "Partly") + "</h4><p>" + esc(a.summary) + '</p><ol class="llm-ai-list">';
    a.claims.forEach(function (c) {
      var k = AV[c.verdict] || AV.partly;
      h += '<li><span class="mr-pill ' + k[1] + '">' + k[0] + "</span> " + esc(c.claim) + (c.note ? '<small class="llm-why">' + esc(c.note) + "</small>" : "") +
        (c.evidence ? '<blockquote class="llm-q">' + esc(c.evidence) + (c.found ? "" : ' <span class="mr-pill gap">quote not found in the source</span>') + "</blockquote>" : "") + "</li>";
    });
    h += "</ol>";
    if (a.missing_caveats && a.missing_caveats.length) h += "<p><b>Caveats the answer leaves out.</b></p><ul>" + a.missing_caveats.map(function (c) { return "<li>" + esc(c.why) + (c.quote ? '<blockquote class="llm-q">' + esc(c.quote) + (c.found ? "" : ' <span class="mr-pill gap">quote not found in the source</span>') + "</blockquote>" : "") + "</li>"; }).join("") + "</ul>";
    h += "</div>";
    h += '<div class="ainote-chips"><span class="mr-pill ' + (a.verdicts_hold === "yes" ? "ready" : a.verdicts_hold === "partly" ? "partly" : "gap") + '">Checker AI: ' + (a.verdicts_hold === "yes" ? "every verdict holds" : a.verdicts_hold === "partly" ? "some verdicts changed" : "verdicts changed") + "</span>" +
      '<span class="mr-pill ' + (a.qOk === a.qN ? "ready" : "gap") + '">Your browser: ' + a.qOk + " of " + a.qN + " quotes found word for word in the source</span>" +
      '<span class="mr-pill ready">' + v.confirmed + " confirmed</span>" + (v.corrected ? '<span class="mr-pill partly">' + v.corrected + " corrected</span>" : "") + (v.removed ? '<span class="mr-pill gap">' + v.removed + " removed</span>" : "") + "</div>";
    (a.reviews || []).filter(function (r) { return r.verdict !== "confirmed"; }).forEach(function (r) { h += '<p class="ainote-fix"><b>' + (r.verdict === "removed" ? "Removed" : "Corrected") + " (" + esc(r.part) + "):</b> " + esc(r.note) + "</p>"; });
    if (a.stale) h += '<p class="ainote-fix"><b>Out of date:</b> you have changed the text since this was checked. Run it again to match.</p>';
    out.innerHTML = h; out.hidden = false;
  }
  function aiLeft(j) { var el = $("#llm-ai-left"); if (j && j.remaining != null) el.textContent = j.remaining > 0 ? j.remaining + " of " + j.free + " free AI checks left" : "Free AI checks used"; }
  if (api) fetch(api + "/status?tool=answer-check").then(function (r) { return r.json(); }).then(aiLeft).catch(function () {});
  else { $("#llm-ai-go").disabled = true; $("#llm-ai-left").textContent = "AI checks aren't switched on here yet; the browser check above works."; }
  $("#llm-ai-go").addEventListener("click", function () {
    var go = $("#llm-ai-go"), msg = $("#llm-ai-msg"), q = $("#llm-q").value.trim(), a = $("#llm-a").value.trim(), s = $("#llm-s").value.trim();
    if (a.length < 20 || s.length < 40) { msg.textContent = "Add an answer and a source text first."; return; }
    if (a.length > 2500 || s.length > 8000 || q.length > 400) { msg.textContent = "That's longer than the AI check takes: up to 400 characters of question, 2,500 of answer and 8,000 of source."; return; }
    go.disabled = true; go.textContent = "Checking…"; msg.textContent = "The maker AI is judging each claim and quoting its evidence, then a checker AI checks every verdict. About 20 to 40 seconds.";
    touch();
    fetch(api + "/answer-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, answer: a, source: s }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        go.disabled = false; go.textContent = "Check it again with AI";
        if (d && d.claims) { st.ai = d; checkAI(); msg.textContent = ""; aiLeft(d); drawAI(); if (window.akTrack) window.akTrack("tool-ai-check-llm-answer-checker"); }
        else msg.textContent = (d && d.error === "not_found") ? "The AI check is being switched on. Please try again later; the browser check above works now." : (d && d.message) || "That didn't finish. Please try again in a minute.";
      })
      .catch(function () { go.disabled = false; go.textContent = "Check it with AI"; msg.textContent = "That didn't finish. Please try again in a minute."; });
  });

  /* ---------- shared link (?s=2&k=GBP) ---------- */
  var q0 = new URLSearchParams(location.search), s0 = Number(q0.get("s"));
  Object.keys(CODES).forEach(function (k) { if (CODES[k] === q0.get("k")) { st.cur = k; mark("#llm-cur", "c", k); } });
  function link() { return location.origin + location.pathname + "?s=" + st.sample + "&k=" + CODES[st.cur]; }
  function lines() {
    var R = last;
    return [(st.edited ? "My own question, answer and source" : "Sample: " + SAMPLES[st.sample].name) + " · " + R.claims.length + " claims",
      "Result: grounding score " + R.score + "% · " + R.supported + " supported · " + R.badNums + " number(s) not in the source · " + R.caveats.length + " caveat(s) missed"];
  }
  load(s0 >= 0 && s0 < SAMPLES.length ? s0 : 0);
  var holder = $("#llm-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "llm-answer-checker", toolName: "LLM Answer Checker", lines: lines, link: link,
    linkNote: "The link in your message reopens the checker on the same sample. Text you pasted yourself is not included or stored." });
  window.__llm = { check: check, SAMPLES: SAMPLES, sentences: sentences, words: words, st: st };
})();
