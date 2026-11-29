// RBI Circular Copilot: keyword search over RBI Master Direction paragraphs in the browser (a port of
// kits/rbi-circular-copilot/copilot/search.py), then a maker-checker AI answer from the analyst service.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var api = (document.querySelector('meta[name="ak-api"]') || {}).content || "";
  var DATA = null, IDX = null, scopePick = "", last = null, used = false;

  // ---- search (keep in step with copilot/search.py) ----
  var STOP = {};
  ("a an and are as at be by for from has have in is it its of on or shall that the their there these this to was were which with " +
   "will may any such all other under per not been also into than then them they who whom what when where how do does can i we our " +
   "nbfc nbfcs bank banks applicable directions direction rbi reserve india").split(" ").forEach(function (w) { STOP[w] = 1; });
  var PHRASES = [[/non[- ]performing (assets?|accounts?|loans?|investments?)/g, "npa"], [/\bnpas\b/g, "npa"],
    [/know your customer/g, "kyc"], [/early warning signals?/g, "ews"],
    [/video[- ]based customer identification process/g, "vcip"], [/v-cip/g, "vcip"],
    [/it strategy committee/g, "itsc"], [/fraud monitoring returns?/g, "fmr"],
    [/red[- ]flagg(ed|ing)/g, "redflag"], [/\brfa\b/g, "redflag"], [/show cause notices?/g, "scn"]];
  var SYN = { frm: "fraud" }, K1 = 1.4, B = 0.75;
  function stem(w) {
    var sufs = ["ings", "ing", "ies", "ied", "es", "ed", "s"];
    for (var i = 0; i < sufs.length; i++) {
      var s = sufs[i];
      if (w.length > s.length + 3 && w.slice(-s.length) === s) { w = w.slice(0, -s.length) + (s === "ies" || s === "ied" ? "y" : ""); break; }
    }
    return w.length > 4 && w.slice(-1) === "e" ? w.slice(0, -1) : w;
  }
  function tokens(text) {
    text = String(text).toLowerCase();
    PHRASES.forEach(function (p) { text = text.replace(p[0], p[1]); });
    var out = [];
    (text.match(/[a-z0-9]+/g) || []).forEach(function (w) {
      w = SYN[w] || w;
      w.split(" ").forEach(function (part) { if (!STOP[part] && part.length > 1) out.push(stem(part)); });
    });
    return out;
  }
  function terms(text) { var w = tokens(text), out = w.slice(); for (var i = 0; i + 1 < w.length; i++) out.push(w[i] + "_" + w[i + 1]); return out; }
  function scopeOf(q) {
    q = q.toLowerCase();
    var nb = /\bnbfcs?\b|non-banking/.test(q), cb = /\bbanks?\b|commercial bank/.test(q);
    return nb && !cb ? "NBFC" : cb && !nb ? "CB" : "";
  }
  function build() {
    var docs = [], df = {}, total = 0;
    DATA.passages.forEach(function (p) {
      var c = {}, n = 0;
      terms(p[2] + " " + p[2] + " " + p[3].slice(0, 220) + " " + p[3]).forEach(function (t) { c[t] = (c[t] || 0) + 1; n++; });
      Object.keys(c).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
      docs.push({ c: c, n: n }); total += n;
    });
    var N = docs.length, idf = {};
    Object.keys(df).forEach(function (t) { idf[t] = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5)); });
    IDX = { docs: docs, idf: idf, avg: total / N };
  }
  function search(q, k, filter) {
    var qt = terms(q), f = filter || scopeOf(q), out = [];
    DATA.passages.forEach(function (p, i) {
      if (f && p[0].indexOf(f + "-") !== 0) return;
      var d = IDX.docs[i], s = 0;
      qt.forEach(function (t) { var tf = d.c[t]; if (tf) s += IDX.idf[t] * tf * (K1 + 1) / (tf + K1 * (1 - B + B * d.n / IDX.avg)); });
      if (s > 0) out.push([s, p]);
    });
    out.sort(function (a, b) { return b[0] - a[0]; });
    return out.slice(0, k || 6);
  }
  window.__rcc = { tokens: tokens, search: function (q, k, f) { return search(q, k, f); }, ready: function () { return !!IDX; } };

  // ---- page ----
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function msg(t) { $("#rcc-msg").textContent = t || ""; }
  function load() {
    if (DATA) return Promise.resolve();
    msg("Loading the rulebook (about 750 KB, once)…");
    return fetch("static/rcc/passages.json?v=" + (window.AK_V || "1")).then(function (r) { return r.json(); }).then(function (j) {
      DATA = j; build(); msg(""); var b = $("#rcc-built"); if (b) b.textContent = j.built;
    });
  }
  function doc(p) { return DATA.docs[p[0].split(":")[0]] || { title: p[0], url: "https://rbi.org.in" }; }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-rbi-circular-copilot-use"); } }
  function question() { var q = $("#rcc-q").value.trim(); return q || $("#rcc-q").placeholder; }

  function showList(hits) {
    var ol = $("#rcc-list"); ol.replaceChildren();
    $("#rcc-ph").hidden = $("#rcc-psub").hidden = false;
    if (!hits.length) { ol.appendChild(el("li", "rcc-none", "No paragraph matches those words. Try other words, or switch Rules for to Banks and NBFCs.")); return; }
    hits.forEach(function (h) {
      var p = h[1], d = doc(p), li = el("li", "rcc-p"); li.id = "rcc-" + p[0].replace(/[^\w]/g, "-");
      var head = el("div", "rcc-ph");
      head.appendChild(el("b", "mono", p[0].replace(":", " ¶")));
      head.appendChild(el("span", "", d.title + (p[2] ? " · " + p[2] : "")));
      li.appendChild(head);
      var txt = el("p", "rcc-txt", p[3].length > 420 ? p[3].slice(0, 420) + "…" : p[3]);
      li.appendChild(txt);
      var row = el("div", "rcc-prow");
      if (p[3].length > 420) {
        var more = el("button", "btn small ghost", "Show the full paragraph"); more.type = "button";
        more.addEventListener("click", function () { var full = txt.textContent.length < p[3].length; txt.textContent = full ? p[3] : p[3].slice(0, 420) + "…"; more.textContent = full ? "Show less" : "Show the full paragraph"; });
        row.appendChild(more);
      }
      var a = el("a", "mono", "Open on rbi.org.in ↗"); a.href = d.url; a.target = "_blank"; a.rel = "noopener"; row.appendChild(a);
      li.appendChild(row); ol.appendChild(li);
    });
  }
  function find() {
    return load().then(function () {
      var q = question(), hits = search(q, 6, scopePick);
      last = { q: q, hits: hits, answer: null };
      showList(hits); $("#rcc-answer").hidden = true; touch();
      return hits;
    });
  }

  function quoteBlock(p) {
    var box = el("li", "rcc-pt");
    box.appendChild(el("p", "rcc-claim", p.text));
    var q = el("blockquote", "rcc-quote");
    q.appendChild(document.createTextNode("“" + p.quote + "”  "));
    var cite = el("a", "mono", p.id.replace(":", " ¶")); cite.href = "#rcc-" + p.id.replace(/[^\w]/g, "-");
    q.appendChild(cite); box.appendChild(q);
    return box;
  }
  function showAnswer(j) {
    var box = $("#rcc-answer"); box.replaceChildren(); box.hidden = false;
    box.appendChild(el("h2", "rcc-h", j.covered ? "Answer" : "Not found in these paragraphs"));
    if (!j.covered) box.appendChild(el("p", "an-sub", "The AI could not answer from the matching paragraphs, so it says so instead of guessing. Read the paragraphs below, try other words, or the topic may sit in a Direction not loaded here."));
    var ul = el("ul", "rcc-pts"); (j.points || []).forEach(function (p) { ul.appendChild(quoteBlock(p)); }); box.appendChild(ul);
    if (j.caveat) box.appendChild(el("p", "rcc-cav", "Check: " + j.caveat));
    var rm = j.removed || [];
    var sum = el("p", "mono rcc-sum", (j.points || []).length + " point" + ((j.points || []).length === 1 ? "" : "s") + " passed the quote check and the checker AI" + (rm.length ? " · " + rm.length + " removed" : ""));
    box.appendChild(sum);
    if (rm.length) {
      var det = el("details", "rcc-rm"); det.appendChild(el("summary", "", "What the checks removed"));
      var l = el("ul"); rm.forEach(function (p) { var li = el("li"); li.appendChild(el("b", "", p.text)); li.appendChild(el("span", "", " — " + p.reason + " (" + p.id + ")")); l.appendChild(li); });
      det.appendChild(l); box.appendChild(det);
    }
  }
  function left(j) { var e = $("#rcc-left"); if (j && j.remaining != null) e.textContent = j.remaining > 0 ? j.remaining + " of " + j.free + " free AI answers left" : "Free AI answers used"; }
  function ask() {
    if (!api) { msg("AI answers aren't switched on here yet. The paragraph search works."); find(); return; }
    var btn = $("#rcc-ask"); btn.disabled = true;
    find().then(function (hits) {
      if (!hits.length) { btn.disabled = false; return; }
      msg("The maker AI is drafting, then the quotes and points are checked… (about 20 seconds)");
      var payload = { question: last.q, passages: hits.map(function (h) { var p = h[1]; return { id: p[0], para: p[1], section: p[2], text: p[3], title: doc(p).title }; }) };
      return fetch(api + "/circular", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok) { msg(res.j.message || "That didn't finish. Please try again in a minute."); left(res.j); return; }
          // second line of defence: re-check every quote in the browser against the paragraph text
          var byId = {}; hits.forEach(function (h) { byId[h[1][0]] = h[1][3]; });
          var n = function (s) { return String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(); };
          res.j.points = (res.j.points || []).filter(function (p) {
            var ok = byId[p.id] && n(byId[p.id]).indexOf(n(p.quote)) >= 0;
            if (!ok) (res.j.removed = res.j.removed || []).push({ text: p.text, id: p.id, reason: "quote not found by your browser's check" });
            return ok;
          });
          if (!res.j.points.length) res.j.covered = false;
          last.answer = res.j; msg(""); showAnswer(res.j); left(res.j);
        });
    }).catch(function () { msg("That didn't finish. Please try again in a minute."); })
      .then(function () { btn.disabled = false; });
  }

  document.querySelectorAll("#rcc-scope .roi-c").forEach(function (b) {
    b.addEventListener("click", function () {
      scopePick = b.getAttribute("data-s");
      document.querySelectorAll("#rcc-scope .roi-c").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      if (last) find();
    });
  });
  document.querySelectorAll("#rcc-eg [data-q]").forEach(function (b) {
    b.addEventListener("click", function () { $("#rcc-q").value = b.getAttribute("data-q"); find(); });
  });
  $("#rcc-find").addEventListener("click", find);
  $("#rcc-ask").addEventListener("click", ask);
  $("#rcc-q").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); find(); } });
  if (api) fetch(api + "/status?tool=circular").then(function (r) { return r.json(); }).then(left).catch(function () {});
  load().catch(function () { msg("The rulebook didn't load. Please refresh the page."); });

  var holder = $("#rcc-talk");
  if (holder && window.AkTalk) window.AkTalk.mount(holder, { tool: "rbi-circular-copilot", toolName: "RBI Circular Copilot",
    lines: function () {
      if (!last) return ["I'd like to talk about the RBI Circular Copilot for our compliance team."];
      var L = ["Question: " + last.q, "Paragraphs found: " + last.hits.map(function (h) { return h[1][0]; }).join(", ")];
      if (last.answer) L.push("Answer: " + (last.answer.points || []).map(function (p) { return p.text + " [" + p.id + "]"; }).join(" · "));
      return L;
    }, link: location.href.split("#")[0] });
})();
