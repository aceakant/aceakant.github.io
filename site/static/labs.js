/* Playground games for the four labs. ("Spot the fraud" lives in app.js.) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function party() { if (window.akConfetti) window.akConfetti(); }
  function done(id, pct) { if (window.akDone) window.akDone(id, pct); }  // counted for the Pulse page

  // seeded random so each round looks the same for everyone
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  /* ---------------- Analytics Lab: guess the correlation ---------------- */
  var cg = $("#corr-game");
  if (cg) {
    var cdata = JSON.parse($("#corr-data").textContent).rounds, ci = 0, total = 0, locked = false;
    var plot = $("#corr-plot"), guess = $("#corr-guess"), out = $("#corr-out"), foot = $("#corr-foot");
    function sample(target, seed) {
      var r = rng(seed), xs = [], ys = [], n = 70;
      for (var i = 0; i < n; i++) { var x = gauss(r), e = gauss(r); xs.push(x); ys.push(target * x + Math.sqrt(1 - target * target) * e); }
      var mx = xs.reduce(function (a, b) { return a + b; }) / n, my = ys.reduce(function (a, b) { return a + b; }) / n, sxy = 0, sxx = 0, syy = 0;
      for (var j = 0; j < n; j++) { sxy += (xs[j] - mx) * (ys[j] - my); sxx += (xs[j] - mx) * (xs[j] - mx); syy += (ys[j] - my) * (ys[j] - my); }
      return { xs: xs, ys: ys, r: sxy / Math.sqrt(sxx * syy) };
    }
    function draw(s) {
      while (plot.firstChild) plot.removeChild(plot.firstChild);
      var pad = 22, W = 320, H = 230, minx = Math.min.apply(null, s.xs), maxx = Math.max.apply(null, s.xs), miny = Math.min.apply(null, s.ys), maxy = Math.max.apply(null, s.ys);
      plot.appendChild(svgEl("line", { x1: pad, y1: H - pad, x2: W - 8, y2: H - pad, "class": "ax" }));
      plot.appendChild(svgEl("line", { x1: pad, y1: 8, x2: pad, y2: H - pad, "class": "ax" }));
      s.xs.forEach(function (x, i) {
        var cx = pad + (x - minx) / (maxx - minx) * (W - pad - 14) + 3, cy = H - pad - (s.ys[i] - miny) / (maxy - miny) * (H - pad - 14) - 3;
        var c = svgEl("circle", { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 3.4, "class": "pt" });
        c.style.animationDelay = (i * 8) + "ms"; plot.appendChild(c);
      });
    }
    var current;
    function round() {
      var d = cdata[ci]; locked = false;
      current = sample(d.r, 1000 + ci * 37);
      $("#corr-round").textContent = "Round " + (ci + 1) + " of " + cdata.length;
      $("#corr-x").textContent = "→ " + d.x; $("#corr-y").textContent = "↑ " + d.y;
      guess.disabled = false; guess.value = 0; out.textContent = "0.00";
      draw(current);
      foot.innerHTML = '<button class="btn small" type="button" id="corr-go">Lock in my guess</button><span class="score">Score ' + total + "</span>";
    }
    guess.addEventListener("input", function () { out.textContent = Number(guess.value).toFixed(2); });
    foot.addEventListener("click", function (e) {
      if (e.target.id === "corr-go" && !locked) {
        locked = true; guess.disabled = true;
        var real = current.r, g = Number(guess.value), pts = Math.max(0, Math.round(100 - Math.abs(g - real) * 100));
        total += pts;
        var verdict = pts >= 90 ? "Data whisperer! 🎯" : pts >= 70 ? "Nicely read." : pts >= 40 ? "In the neighbourhood." : "The data fooled you this time.";
        foot.innerHTML = '<div class="verdict"><b>' + verdict + " +" + pts + "</b>The real correlation is <b class=\"inline\">" + real.toFixed(2) + "</b>. " + esc(cdata[ci].quip) + "</div>" +
          '<span class="score">Score ' + total + '</span><button class="btn small" type="button" id="corr-next">' + (ci === cdata.length - 1 ? "See my score" : "Next round →") + "</button>";
        if (pts >= 90) party();
      } else if (e.target.id === "corr-next") {
        if (ci < cdata.length - 1) { ci++; round(); return; }
        var max = cdata.length * 100; done("correlation", total / max * 100); var msg = total >= max * 0.85 ? "You read data like an analytics lead." : total >= max * 0.6 ? "Solid instincts. A little more practice and you're there." : "Correlation is slippery. That's why we measure instead of eyeballing.";
        while (plot.firstChild) plot.removeChild(plot.firstChild);
        $("#corr-x").textContent = ""; $("#corr-y").textContent = "";
        foot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + total + " / " + max + "</div><p>" + msg + '</p></div><span class="btns"><button class="btn small ghost" type="button" id="corr-again">Play again</button></span>';
        if (total >= max * 0.85) party();
      } else if (e.target.id === "corr-again") { ci = 0; total = 0; round(); }
    });
    round();
  }

  /* ---------------- Risk Lab: run the bank for a day ---------------- */
  var rg = $("#risk-game");
  if (rg) {
    var P = JSON.parse($("#risk-data").textContent);
    var cut = $("#risk-cut"), rout = $("#risk-out"), rec = $("#risk-recession"), rplot = $("#risk-plot"), rfoot = $("#risk-foot");
    function erf(x) { var t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
    function above(mean, c) { return 1 - 0.5 * (1 + erf((c - mean) / (P.spread * Math.SQRT2))); }
    function pdf(mean, x) { var z = (x - mean) / P.spread; return Math.exp(-0.5 * z * z); }
    function model(c) {
      var badMean = P.bad_mean + (rec.checked ? P.recession_shift : 0);
      var br = rec.checked ? P.recession_bad_rate : P.bad_rate;
      var nGood = P.customers * (1 - br), nBad = P.customers * br;
      var g = nGood * above(P.good_mean, c), b = nBad * above(badMean, c);
      return { approved: g + b, turned: nGood - g, bad: b, profit: g * P.earn_good - b * P.lose_bad, badMean: badMean };
    }
    function best() { var bc = 450, bp = -Infinity; for (var c = 450; c <= 800; c += 5) { var m = model(c); if (m.profit > bp) { bp = m.profit; bc = c; } } return { cut: bc, profit: bp }; }
    // amounts in the settings are in units of $100 (earn_good 12 = $1,200 per good loan)
    function money(k) { var v = Math.round(k * 100), sign = v < 0 ? "−" : ""; v = Math.abs(v);
      return sign + "$" + (v >= 1e6 ? (v / 1e6).toFixed(2) + "m" : v >= 1e3 ? Math.round(v / 1e3) + "k" : v); }
    function fmt(n) { return Math.round(n).toLocaleString("en-GB"); }
    function drawRisk() {
      var c = Number(cut.value), m = model(c);
      while (rplot.firstChild) rplot.removeChild(rplot.firstChild);
      var W = 320, H = 170, x0 = 450, x1 = 820, sx = function (x) { return 8 + (x - x0) / (x1 - x0) * (W - 16); };
      var gH = 120, bH = 120 * 0.55;
      function curve(mean, h, cls) {
        var d = "M" + sx(x0) + " " + (H - 18);
        for (var x = x0; x <= x1; x += 5) d += " L" + sx(x).toFixed(1) + " " + (H - 18 - pdf(mean, x) * h).toFixed(1);
        d += " L" + sx(x1) + " " + (H - 18) + " Z";
        rplot.appendChild(svgEl("path", { d: d, "class": cls }));
      }
      curve(P.good_mean, gH, "g"); curve(m.badMean, bH, "b");
      rplot.appendChild(svgEl("rect", { x: 8, y: 6, width: Math.max(0, sx(c) - 8), height: H - 24, "class": "declined" }));
      rplot.appendChild(svgEl("line", { x1: sx(c), y1: 4, x2: sx(c), y2: H - 18, "class": "cut" }));
      var t1 = svgEl("text", { x: Math.max(12, sx(c) - 6), y: 16, "class": "lbl", "text-anchor": "end" }); t1.textContent = "declined"; rplot.appendChild(t1);
      var t2 = svgEl("text", { x: Math.min(W - 12, sx(c) + 6), y: 16, "class": "lbl" }); t2.textContent = "approved"; rplot.appendChild(t2);
      [500, 600, 700, 800].forEach(function (v) { var t = svgEl("text", { x: sx(v), y: H - 4, "class": "tick", "text-anchor": "middle" }); t.textContent = v; rplot.appendChild(t); });
      rout.textContent = c;
      $("#rs-approved").textContent = fmt(m.approved);
      $("#rs-turned").textContent = fmt(m.turned);
      $("#rs-bad").textContent = fmt(m.bad);
      var pe = $("#rs-profit"); pe.textContent = money(m.profit); pe.classList.toggle("neg", m.profit < 0);
    }
    cut.addEventListener("input", drawRisk);
    rec.addEventListener("change", function () { drawRisk(); rfoot.innerHTML = '<button class="btn small" type="button" id="risk-go">Lock in my cut-off</button>'; });
    rfoot.addEventListener("click", function (e) {
      if (e.target.id !== "risk-go") return;
      var c = Number(cut.value), m = model(c), b = best(), pct = Math.max(0, Math.round(m.profit / b.profit * 100));
      done("cut-off", pct);
      var tip = c < b.cut - 10 ? "A bit generous: defaults are eating into profit. Try moving the cut-off up." :
                c > b.cut + 10 ? "A bit strict: you're turning away good customers. Try moving it down." :
                "Right on the sweet spot.";
      var head = pct >= 97 ? "Chief Risk Officer material! 🏆" : pct >= 85 ? "Very good banking." : pct >= 60 ? "Profitable, but money left on the table." : "Ouch. The board would like a word.";
      rfoot.innerHTML = '<div class="verdict"><b>' + head + "</b>You made " + pct + "% of the best possible profit (" + money(b.profit) + ", at a cut-off of about " + b.cut + "). " + tip +
        (rec.checked ? "" : " Now switch on recession mode: more people default and defaulters look more like good customers, so the best cut-off moves up.") +
        '</div><button class="btn small ghost" type="button" id="risk-go">Try again</button>';
      if (pct >= 97) party();
    });
    drawRisk();
  }

  /* ---------------- Framework Lab: sort it out ---------------- */
  var sg = $("#sort-game");
  if (sg) {
    var rounds = JSON.parse($("#sort-data").textContent).rounds, ri = 0, right = 0, total = 0, placed = 0;
    var items = $("#sort-items"), sfoot = $("#sort-foot");
    rounds.forEach(function (r) { total += r.items.length; });
    function showRound() {
      var r = rounds[ri]; placed = 0;
      $("#sort-round").textContent = "Round " + (ri + 1) + " of " + rounds.length;
      $("#sort-title").textContent = r.title; $("#sort-intro").textContent = r.intro;
      items.innerHTML = r.items.map(function (it, i) {
        return '<div class="sort-card" data-i="' + i + '"><p>' + esc(it.text) + '</p><div class="sort-btns">' +
          r.buckets.map(function (b, k) { return '<button type="button" data-k="' + k + '">' + esc(b) + "</button>"; }).join("") + "</div></div>";
      }).join("");
      sfoot.innerHTML = '<span class="hint">Pick the right box for each card.</span><span class="score">' + right + " / " + total + "</span>";
    }
    items.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-k]"); if (!btn) return;
      var card = btn.closest(".sort-card"); if (card.dataset.done) return;
      var r = rounds[ri], it = r.items[+card.dataset.i], k = +btn.dataset.k;
      card.dataset.done = "1"; placed++;
      var ok = k === it.answer; if (ok) right++;
      Array.prototype.forEach.call(card.querySelectorAll("button"), function (b) {
        b.disabled = true; if (+b.dataset.k === it.answer) b.classList.add("right");
      });
      if (!ok) btn.classList.add("wrong");
      card.classList.add(ok ? "ok" : "miss");
      if (placed === r.items.length) {
        var last = ri === rounds.length - 1;
        sfoot.innerHTML = '<span class="score">' + right + " / " + total + '</span><button class="btn small" type="button" id="sort-next">' + (last ? "See my score" : "Next round →") + "</button>";
      } else {
        sfoot.querySelector(".score").textContent = right + " / " + total;
      }
    });
    sfoot.addEventListener("click", function (e) {
      if (e.target.id === "sort-next") {
        if (ri < rounds.length - 1) { ri++; showRound(); sg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        var pct = right / total; done("sort-it-out", pct * 100); var msg = pct === 1 ? "Perfect. You could run the risk committee. 🏆" : pct >= 0.8 ? "Strong grasp of who owns what." : pct >= 0.5 ? "Getting there. The lines blur in real life too." : "Tricky stuff. That's exactly why frameworks exist.";
        $("#sort-title").textContent = "Your result"; $("#sort-intro").textContent = "";
        items.innerHTML = '<div class="final"><span class="mono">YOU SORTED</span><div class="big">' + right + " / " + total + "</div><p>" + msg + "</p></div>";
        sfoot.innerHTML = '<span class="btns"><button class="btn small ghost" type="button" id="sort-again">Play again</button></span>';
        if (pct === 1) party();
      } else if (e.target.id === "sort-again") { ri = 0; right = 0; showRound(); }
    });
    showRound();
  }
  /* ---------------- lab page: switch games from the shelf ---------------- */
  var stages = document.querySelectorAll(".game-stage"), shelf = $("#shelf");
  function showGame(id, scroll) {
    var found = false;
    Array.prototype.forEach.call(stages, function (st) { var on = st.dataset.game === id; st.hidden = !on; if (on) found = true; });
    if (!found) return;
    Array.prototype.forEach.call(shelf.querySelectorAll(".shelf-card"), function (c) { c.setAttribute("aria-pressed", c.dataset.game === id ? "true" : "false"); });
    if (scroll) {
      try { history.replaceState(null, "", "#" + id); } catch (e) {}
      var st = document.querySelector('.game-stage[data-game="' + id + '"]');
      if (st) st.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  if (shelf && stages.length) {
    shelf.addEventListener("click", function (e) { var c = e.target.closest(".shelf-card"); if (c) showGame(c.dataset.game, true); });
    if (location.hash) showGame(location.hash.slice(1), false);
    window.addEventListener("hashchange", function () { showGame(location.hash.slice(1), false); });
  }

  /* ---------------- Analytics Lab: spot the chart trick ---------------- */
  var chg = $("#chart-game");
  if (chg) {
    var crounds = JSON.parse($("#chart-data").textContent).rounds, chi = 0, chs = 0;
    var cplot = $("#chart-plot"), copts = $("#chart-opts"), cfoot = $("#chart-foot");
    function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
    function txt(x, y, t, cls, anchor) { var e = svgEl("text", { x: x, y: y, "class": cls || "tick", "text-anchor": anchor || "middle" }); e.textContent = t; cplot.appendChild(e); return e; }
    var W = 320, H = 200, L = 34, B = 172, T = 18;
    function axes(lo, hi, ticks) {
      cplot.appendChild(svgEl("line", { x1: L, y1: B, x2: W - 8, y2: B, "class": "ax" }));
      cplot.appendChild(svgEl("line", { x1: L, y1: T, x2: L, y2: B, "class": "ax" }));
      ticks.forEach(function (v) { var y = B - (v - lo) / (hi - lo) * (B - T); txt(L - 5, y + 3, v, "tick", "end"); cplot.appendChild(svgEl("line", { x1: L, y1: y, x2: W - 8, y2: y, "class": "grid" })); });
    }
    function drawChart(d, honest) {
      clear(cplot);
      if (d.kind === "bar") {
        var lo = honest ? 0 : d.ymin, hi = d.ymax, n = d.bars.length, bw = 70;
        axes(lo, hi, honest ? [0, 25, 50, 75, 100] : [100, 101, 102, 103, 104, 105]);
        d.bars.forEach(function (b, i) {
          var x = L + 40 + i * 120, h = (b.v - lo) / (hi - lo) * (B - T);
          var r = svgEl("rect", { x: x, y: B - h, width: bw, height: h, rx: 4, "class": i ? "bar hi" : "bar" }); cplot.appendChild(r);
          txt(x + bw / 2, B - h - 5, b.v, "val"); txt(x + bw / 2, B + 14, b.label);
        });
      } else if (d.kind === "line") {
        var all = d.series, from = honest ? 0 : all.length - d.window, pts = all.slice(from);
        var mn = honest ? 30 : Math.min.apply(null, pts) - 1, mx = honest ? 65 : Math.max.apply(null, pts) + 1;
        axes(mn, mx, honest ? [30, 40, 50, 60] : [Math.ceil(mn), Math.round((mn + mx) / 2), Math.floor(mx)]);
        var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        var sx = function (i) { return L + 14 + i / (pts.length - 1) * (W - L - 34); }, sy = function (v) { return B - (v - mn) / (mx - mn) * (B - T); };
        var dpath = pts.map(function (v, i) { return (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(v).toFixed(1); }).join(" ");
        if (honest) { var x0 = sx(all.length - d.window); cplot.appendChild(svgEl("rect", { x: x0 - 6, y: T, width: W - 8 - x0 + 6, height: B - T, "class": "zone" })); txt(x0 + 2, T + 12, "the 4 months shown", "lbl", "start"); }
        cplot.appendChild(svgEl("path", { d: dpath, "class": "line" }));
        pts.forEach(function (v, i) { cplot.appendChild(svgEl("circle", { cx: sx(i), cy: sy(v), r: 3.5, "class": "dot" })); if (!honest || i % 2 === 0 || i === pts.length - 1) txt(sx(i), B + 14, months[from + i]); });
      } else if (d.kind === "pie") {
        var tot = d.slices.reduce(function (a, b) { return a + b.v; }, 0);
        if (!honest) {
          var cx = 110, cy = 98, R = 76, a0 = -Math.PI / 2;
          d.slices.forEach(function (sl, i) {
            var a1 = a0 + sl.v / tot * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
            var path = "M" + cx + " " + cy + " L" + (cx + R * Math.cos(a0)).toFixed(1) + " " + (cy + R * Math.sin(a0)).toFixed(1) + " A" + R + " " + R + " 0 " + large + " 1 " + (cx + R * Math.cos(a1)).toFixed(1) + " " + (cy + R * Math.sin(a1)).toFixed(1) + " Z";
            cplot.appendChild(svgEl("path", { d: path, "class": "slice s" + i }));
            var y = 50 + i * 30; cplot.appendChild(svgEl("rect", { x: 210, y: y - 9, width: 11, height: 11, rx: 2, "class": "slice s" + i }));
            txt(227, y, sl.label + " " + sl.v + "%", "leg", "start");
            a0 = a1;
          });
        } else {
          axes(0, 50, [0, 25, 50]);
          d.slices.forEach(function (sl, i) { var x = L + 18 + i * 68, h = sl.v / 50 * (B - T); cplot.appendChild(svgEl("rect", { x: x, y: B - h, width: 44, height: h, rx: 4, "class": "slice s" + i })); txt(x + 22, B - h - 5, sl.v + "%", "val"); txt(x + 22, B + 14, sl.label); });
          txt(W - 8, T - 4, "Total: " + tot + "% (people picked more than one)", "lbl", "end");
        }
      } else if (d.kind === "people") {
        var mean = d.values.reduce(function (a, b) { return a + b; }, 0) / d.values.length;
        var sorted = d.values.slice().sort(function (a, b) { return a - b; }), med = (sorted[4] + sorted[5]) / 2;
        d.values.forEach(function (v, i) {
          var x = 24 + i * 30, y = 92, big = v >= 1000;
          cplot.appendChild(svgEl("circle", { cx: x, cy: y - 16, r: 7, "class": big ? "head big" : "head" }));
          cplot.appendChild(svgEl("path", { d: "M" + (x - 10) + " " + (y + 8) + " Q" + x + " " + (y - 14) + " " + (x + 10) + " " + (y + 8) + " Z", "class": big ? "head big" : "head" }));
          txt(x, y + 24, v >= 1000 ? "$" + (v / 1000).toFixed(2) + "m" : "$" + v + "k", big ? "val" : "tick");
        });
        txt(W / 2, 30, "Average salary: $" + Math.round(mean) + "k", honest ? "lbl" : "val");
        if (honest) txt(W / 2, 162, "Typical person (median): $" + med + "k", "val ok");
      }
    }
    function chartRound() {
      var d = crounds[chi];
      $("#chart-round").textContent = "Round " + (chi + 1) + " of " + crounds.length;
      $("#chart-title").textContent = d.title;
      drawChart(d, false);
      copts.innerHTML = d.options.map(function (o, i) { return '<button type="button" class="opt" data-i="' + i + '">' + esc(o) + "</button>"; }).join("");
      cfoot.innerHTML = '<span class="hint">What\'s the trick?</span><span class="score">' + chs + " / " + crounds.length + "</span>";
    }
    copts.addEventListener("click", function (e) {
      var b = e.target.closest(".opt"); if (!b || copts.dataset.locked === "1") return;
      copts.dataset.locked = "1";
      var d = crounds[chi], ok = +b.dataset.i === d.answer; if (ok) chs++;
      Array.prototype.forEach.call(copts.querySelectorAll(".opt"), function (o) { o.disabled = true; if (+o.dataset.i === d.answer) o.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      drawChart(d, true);
      $("#chart-title").textContent = "The honest version";
      cfoot.innerHTML = '<div class="verdict"><b>' + (ok ? "Spotted it! 🔍" : "It got you this time.") + "</b>" + esc(d.explain) + '</div><span class="score">' + chs + " / " + crounds.length +
        '</span><button class="btn small" type="button" id="chart-next">' + (chi === crounds.length - 1 ? "See my score" : "Next chart →") + "</button>";
      if (ok) party();
    });
    cfoot.addEventListener("click", function (e) {
      if (e.target.id === "chart-next") {
        copts.dataset.locked = "";
        if (chi < crounds.length - 1) { chi++; chartRound(); return; }
        clear(cplot); copts.innerHTML = ""; done("chart-tricks", chs / crounds.length * 100);
        $("#chart-title").textContent = "Your result";
        var msg = chs === crounds.length ? "No chart will ever fool you. Board packs beware. 🏆" : chs >= 3 ? "Sharp eyes. Always check the axis first." : chs >= 2 ? "Not bad. Most people miss the sneaky averages." : "Charts are persuasive. That's why analysts check the numbers behind them.";
        cfoot.innerHTML = '<div class="final"><span class="mono">TRICKS SPOTTED</span><div class="big">' + chs + " / " + crounds.length + "</div><p>" + msg + '</p></div><span class="btns"><button class="btn small ghost" type="button" id="chart-again">Play again</button></span>';
      } else if (e.target.id === "chart-again") { chi = 0; chs = 0; copts.dataset.locked = ""; chartRound(); }
    });
    chartRound();
  }

  /* ---------------- Risk Lab: survive the recession ---------------- */
  var bkg = $("#book-game");
  if (bkg) {
    var BK = JSON.parse($("#book-data").textContent), sliders = bkg.querySelectorAll('input[type=range]');
    var bar = $("#book-bar"), econ = $("#book-econ"), bfoot = $("#book-foot");
    var colors = ["#4ADE9A", "#2FD3C8", "#F5C04E", "#FF7A6E"];
    function shares() {
      var w = {}, sum = 0;
      Array.prototype.forEach.call(sliders, function (s) { w[s.dataset.id] = +s.value; sum += +s.value; });
      BK.products.forEach(function (p) { w[p.id] = sum ? w[p.id] / sum : 1 / BK.products.length; });
      return w;
    }
    function margin(w, sc) { return BK.products.reduce(function (a, p) { return a + w[p.id] * (p.yield - BK.funding_cost - p.loss[sc]); }, 0); }
    function bestMix() {
      var best = -Infinity, step = 5, ids = BK.products.map(function (p) { return p.id; });
      for (var a = 0; a <= 100; a += step) for (var b = 0; a + b <= 100; b += step) for (var c = 0; a + b + c <= 100; c += step) {
        var w = {}; w[ids[0]] = a / 100; w[ids[1]] = b / 100; w[ids[2]] = c / 100; w[ids[3]] = (100 - a - b - c) / 100;
        if (margin(w, "recession") >= BK.appetite - 1e-9) best = Math.max(best, margin(w, "normal"));
      }
      return best;
    }
    var BEST = bestMix();
    function pctTxt(v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1) + "%"; }
    function crTxt(v) { return (v >= 0 ? "+" : "−") + "$" + Math.abs(v).toFixed(1) + "m"; }
    function drawBook(reset) {
      var w = shares();
      bar.innerHTML = BK.products.map(function (p, i) { return '<span style="width:' + (w[p.id] * 100).toFixed(1) + "%;background:" + colors[i] + '" title="' + esc(p.name) + '"></span>'; }).join("");
      Array.prototype.forEach.call(sliders, function (s) { $("#bk-" + s.dataset.id + "-out").textContent = "$" + Math.round(w[s.dataset.id] * 100) + "m"; });
      if (reset) {
        Array.prototype.forEach.call(econ.children, function (c) { c.className = ""; c.querySelector("b").textContent = "–"; });
        bfoot.innerHTML = '<span class="hint">Goal: at least +' + BK.target.toFixed(1) + '% in a normal year, and no loss in a recession.</span><button class="btn small" type="button" id="book-go">Run the economy</button>';
      }
    }
    Array.prototype.forEach.call(sliders, function (s) { s.addEventListener("input", function () { drawBook(true); }); });
    bfoot.addEventListener("click", function (e) {
      if (e.target.id !== "book-go") return;
      var w = shares(), res = {};
      ["boom", "normal", "recession"].forEach(function (sc, k) {
        res[sc] = margin(w, sc);
        var cell = econ.querySelector('[data-s="' + sc + '"]');
        setTimeout(function () { cell.className = "pop " + (res[sc] >= 0 ? "up" : "down"); cell.querySelector("b").textContent = pctTxt(res[sc]); cell.querySelector("b").title = crTxt(res[sc]); }, k * 350);
      });
      var survive = res.recession >= BK.appetite - 1e-9, hits = res.normal >= BK.target - 1e-9, pct = Math.max(0, Math.round(res.normal / BEST * 100));
      done("survive-recession", survive && hits ? pct : 0);
      var head, tip;
      if (survive && hits) { head = pct >= 97 ? "Chief Risk Officer material! 🏆" : "You survived the recession! 🎉"; tip = "Normal year: " + crTxt(res.normal) + " profit, " + pct + "% of the best safe mix (" + pctTxt(BEST) + "). " + (pct >= 97 ? "That is the sweet spot." : "There's a little more profit to find without breaking the recession rule."); }
      else if (!survive) { head = "The recession wiped out your profit. 😬"; tip = "You'd lose " + crTxt(res.recession).replace("−", "") + " in a bad year. Credit cards and personal loans pay the most but blow up first. Trim them and try again."; }
      else { head = "Safe, but too safe."; tip = "You survive the recession, but a normal year only earns " + pctTxt(res.normal) + ". Add a small slice of higher-yield lending."; }
      setTimeout(function () {
        bfoot.innerHTML = '<div class="verdict"><b>' + head + "</b>" + tip + '</div><button class="btn small ghost" type="button" id="book-go">Run it again</button>';
        if (survive && hits && pct >= 97) party();
      }, 1100);
    });
    drawBook(true);
  }

  /* ---------------- Fraud Lab: scam or legit? ---------------- */
  var phg = $("#phish-game");
  if (phg) {
    var msgs = JSON.parse($("#phish-data").textContent).messages, pi = 0, ps = 0;
    var pbtns = $("#phish-btns"), pfoot = $("#phish-foot"), bubble = $("#phish-text");
    function showMsg() {
      var m = msgs[pi];
      $("#phish-round").textContent = (pi + 1) + " of " + msgs.length;
      $("#phish-from").textContent = m.from; bubble.textContent = m.text; bubble.className = "bubble pop";
      pbtns.hidden = false; pbtns.dataset.locked = "";
      Array.prototype.forEach.call(pbtns.querySelectorAll("button"), function (b) { b.disabled = false; b.classList.remove("right", "wrong"); });
      pfoot.innerHTML = '<span class="hint">Trust your gut, then check the flags.</span><span class="score">' + ps + " / " + msgs.length + "</span>";
    }
    pbtns.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-pick]"); if (!b || pbtns.dataset.locked) return;
      pbtns.dataset.locked = "1";
      var m = msgs[pi], truth = m.scam ? "scam" : "legit", ok = b.dataset.pick === truth; if (ok) ps++;
      Array.prototype.forEach.call(pbtns.querySelectorAll("button"), function (x) { x.disabled = true; if (x.dataset.pick === truth) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      bubble.classList.add(m.scam ? "is-scam" : "is-legit");
      pfoot.innerHTML = '<div class="verdict"><b>' + (ok ? (m.scam ? "Caught it! 🚩" : "Correct, that one's genuine. ✅") : (m.scam ? "That was a scam." : "That one was actually genuine.")) + "</b><ul class=\"flags\">" +
        m.flags.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul></div><span class="score">' + ps + " / " + msgs.length +
        '</span><button class="btn small" type="button" id="phish-next">' + (pi === msgs.length - 1 ? "See my score" : "Next message →") + "</button>";
      if (ok && m.scam) party();
    });
    pfoot.addEventListener("click", function (e) {
      if (e.target.id === "phish-next") {
        if (pi < msgs.length - 1) { pi++; showMsg(); return; }
        pbtns.hidden = true; $("#phish-from").textContent = "Your result"; bubble.className = "bubble"; done("scam-or-legit", ps / msgs.length * 100);
        bubble.textContent = ps === msgs.length ? "Perfect score. Scammers would hate you. 🛡️" : ps >= 4 ? "Good instincts. The 'PIN to receive' trick catches a lot of people." : "Scams are designed to feel urgent. Slow down, and never click links in messages.";
        pfoot.innerHTML = '<div class="final"><span class="mono">YOU SPOTTED</span><div class="big">' + ps + " / " + msgs.length + '</div><p>Golden rule: you never need a PIN or one-time code to receive money.</p></div><span class="btns"><button class="btn small ghost" type="button" id="phish-again">Play again</button></span>';
        if (ps === msgs.length) party();
      } else if (e.target.id === "phish-again") { pi = 0; ps = 0; showMsg(); }
    });
    showMsg();
  }


  /* ---------------- Generic two-choice games (AI Lab, Data Lab): one engine, data from labs.yaml ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll(".verdict-game"), function (root) {
    var q = function (c) { return root.querySelector(c); };
    var D = JSON.parse(q(".v-data").textContent), R = D.rounds, i = 0, sc = 0;
    var btns = q(".v-btns"), foot = q(".v-foot"), bub = q(".v-text"), from = q(".v-from");
    function show() {
      var r = R[i];
      q(".v-round").textContent = (i + 1) + " of " + R.length;
      from.textContent = r.from; bub.textContent = r.text; bub.className = "bubble v-text pop";
      btns.hidden = false; btns.dataset.locked = "";
      Array.prototype.forEach.call(btns.querySelectorAll("button"), function (b) { b.disabled = false; b.classList.remove("right", "wrong"); });
      foot.innerHTML = '<span class="hint">Decide in a tap, then read why.</span><span class="score">' + sc + " / " + R.length + "</span>";
    }
    btns.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-pick]"); if (!b || btns.dataset.locked) return;
      btns.dataset.locked = "1";
      var r = R[i], truth = r.bad ? "bad" : "good", ok = b.dataset.pick === truth; if (ok) sc++;
      Array.prototype.forEach.call(btns.querySelectorAll("button"), function (x) { x.disabled = true; if (x.dataset.pick === truth) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      bub.classList.add(r.bad ? "is-scam" : "is-legit");
      foot.innerHTML = '<div class="verdict"><b>' + esc(ok ? D.right : D.wrong) + '</b><ul class="flags">' +
        r.why.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul></div><span class="score">' + sc + " / " + R.length +
        '</span><button class="btn small v-next" type="button">' + (i === R.length - 1 ? "See my score" : "Next →") + "</button>";
      if (ok && r.bad) party();
    });
    foot.addEventListener("click", function (e) {
      if (e.target.classList.contains("v-next")) {
        if (i < R.length - 1) { i++; show(); return; }
        btns.hidden = true; from.textContent = "Your result"; bub.className = "bubble v-text"; done(root.dataset.id, sc / R.length * 100);
        bub.textContent = sc === R.length ? "Perfect score. 🏆" : sc >= R.length - 2 ? "Strong instincts. Check the ones you missed." : "Tricky, right? Play again and watch for the patterns.";
        foot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + sc + " / " + R.length + "</div><p>" + esc(D.rule) + '</p></div><span class="btns"><button class="btn small ghost v-again" type="button">Play again</button></span>';
        if (sc === R.length) party();
      } else if (e.target.classList.contains("v-again")) { i = 0; sc = 0; show(); }
    });
    show();
  });

  /* ---------------- Framework Lab: put it in order ---------------- */
  var og = $("#order-game");
  if (og) {
    var orounds = JSON.parse($("#order-data").textContent).rounds, oi = 0, oscore = 0, picked = [], order = [];
    var pool = $("#order-pool"), plist = $("#order-picked"), ofoot = $("#order-foot"), omax = 0;
    orounds.forEach(function (r) { omax += r.steps.length; });
    function shuffled(n, seed) {
      var r = rng(seed), a = [];
      for (var i = 0; i < n; i++) a.push(i);
      for (var j = n - 1; j > 0; j--) { var k = Math.floor(r() * (j + 1)), t = a[j]; a[j] = a[k]; a[k] = t; }
      if (a.every(function (v, i) { return v === i; })) a.reverse();
      return a;
    }
    function renderOrder() {
      var r = orounds[oi];
      plist.innerHTML = picked.map(function (i) { return "<li>" + esc(r.steps[i]) + "</li>"; }).join("") || '<li class="empty">Tap the first step below</li>';
      pool.innerHTML = order.filter(function (i) { return picked.indexOf(i) < 0; }).map(function (i) { return '<button type="button" class="step-btn" data-i="' + i + '">' + esc(r.steps[i]) + "</button>"; }).join("");
      var full = picked.length === r.steps.length;
      ofoot.innerHTML = '<span class="btns"><button class="btn small ghost" type="button" id="order-undo"' + (picked.length ? "" : " disabled") + ">Undo</button>" +
        (full ? '<button class="btn small" type="button" id="order-check">Check my order</button>' : "") + '</span><span class="score">' + oscore + " / " + omax + "</span>";
    }
    function orderRound() {
      var r = orounds[oi]; picked = []; order = shuffled(r.steps.length, 77 + oi * 13);
      $("#order-round").textContent = "Round " + (oi + 1) + " of " + orounds.length;
      $("#order-title").textContent = r.title; $("#order-intro").textContent = r.intro;
      renderOrder();
    }
    pool.addEventListener("click", function (e) { var b = e.target.closest(".step-btn"); if (!b) return; picked.push(+b.dataset.i); renderOrder(); });
    ofoot.addEventListener("click", function (e) {
      var id = e.target.id, r = orounds[oi];
      if (id === "order-undo") { picked.pop(); renderOrder(); }
      else if (id === "order-check") {
        var right = 0;
        plist.innerHTML = picked.map(function (s, pos) { var ok = s === pos; if (ok) right++; return '<li class="' + (ok ? "ok" : "miss") + '">' + esc(r.steps[s]) + (ok ? "" : '<small>Should be step ' + (s + 1) + "</small>") + "</li>"; }).join("");
        oscore += right; pool.innerHTML = "";
        var head = right === r.steps.length ? "Perfect order! 🎯" : right >= r.steps.length - 2 ? "Nearly there." : "The order matters more than it looks.";
        ofoot.innerHTML = '<div class="verdict"><b>' + head + "</b>" + right + " of " + r.steps.length + ' steps in the right place.</div><span class="score">' + oscore + " / " + omax +
          '</span><button class="btn small" type="button" id="order-next">' + (oi === orounds.length - 1 ? "See my score" : "Next round →") + "</button>";
        if (right === r.steps.length) party();
      } else if (id === "order-next") {
        if (oi < orounds.length - 1) { oi++; orderRound(); og.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        $("#order-title").textContent = "Your result"; $("#order-intro").textContent = ""; plist.innerHTML = ""; pool.innerHTML = "";
        var pct = oscore / omax; done("in-order", pct * 100); var msg = pct === 1 ? "Flawless. You'd breeze through an audit. 🏆" : pct >= 0.75 ? "Strong sense of process." : pct >= 0.5 ? "Getting there. Most mix up validation and approval." : "Order is hard. That's why frameworks write it down.";
        ofoot.innerHTML = '<div class="final"><span class="mono">STEPS IN PLACE</span><div class="big">' + oscore + " / " + omax + "</div><p>" + msg + '</p></div><span class="btns"><button class="btn small ghost" type="button" id="order-again">Play again</button></span>';
        if (pct === 1) party();
      } else if (id === "order-again") { oi = 0; oscore = 0; orderRound(); }
    });
    orderRound();
  }

  /* ---------------- Analytics Lab: how sure are you? (calibration, scored like a forecaster) ---------------- */
  var sug = $("#sure-game");
  if (sug) {
    var SD = JSON.parse($("#sure-data").textContent), SR = SD.rounds, si = 0, stot = 0, sans = [];
    var spick = $("#sure-pick"), sfoot2 = $("#sure-foot"), sq = $("#sure-q");
    var SMAX = SR.length * 100;
    function sPts(right, c) { var q = right ? c / 100 : 1 - c / 100; return Math.round(100 - 400 * (1 - q) * (1 - q)); }
    function sShow() {
      var r = SR[si];
      $("#sure-round").textContent = (si + 1) + " of " + SR.length;
      sq.textContent = r.text; sq.className = "sure-q pop"; spick.hidden = false; spick.dataset.locked = "";
      Array.prototype.forEach.call(spick.querySelectorAll("button"), function (b) { b.disabled = false; b.classList.remove("right", "wrong", "picked"); });
      sfoot2.innerHTML = '<span class="hint">True or false, and how sure? One tap.</span><span class="score">' + stot + " pts</span>";
    }
    spick.addEventListener("click", function (e) {
      var b = e.target.closest(".sure-b"); if (!b || spick.dataset.locked) return;
      spick.dataset.locked = "1";
      var r = SR[si], said = b.dataset.a === "true", c = +b.dataset.c, right = said === r.answer, pts = sPts(right, c);
      stot += pts; sans.push({ c: c, right: right });
      Array.prototype.forEach.call(spick.querySelectorAll("button"), function (x) { x.disabled = true; });
      b.classList.add(right ? "right" : "wrong", "picked");
      var head = right ? (c >= 99 ? "Right, and you knew it. 🎯" : c >= 85 ? "Right, and confident." : "Right, but you weren't sure.") : (c >= 85 ? "Wrong, and very sure. Ouch." : "Wrong, but you hedged.");
      sfoot2.innerHTML = '<div class="verdict"><b>' + head + ' <span class="sure-pts ' + (pts >= 0 ? "up" : "down") + '">' + (pts >= 0 ? "+" : "−") + Math.abs(pts) + "</span></b>It's <b class=\"inline\">" + (r.answer ? "true" : "false") + "</b>. " + esc(r.why) + '</div><span class="score">' + stot + ' pts</span><button class="btn small" type="button" id="sure-next">' + (si === SR.length - 1 ? "See my calibration" : "Next →") + "</button>";
      if (right && c >= 99) party();
    });
    function sFinal() {
      spick.hidden = true; done("how-sure", Math.max(0, stot) / SMAX * 100);
      var hits = 0, conf = 0; sans.forEach(function (a) { if (a.right) hits++; conf += a.c; });
      var hitRate = hits / sans.length * 100, avgC = conf / sans.length;
      var verdict = hitRate < avgC - 10 ? "Overconfident: you were " + Math.round(avgC) + "% sure on average but right " + Math.round(hitRate) + "% of the time." :
        hitRate > avgC + 10 ? "Underconfident: you were right " + Math.round(hitRate) + "% of the time but only " + Math.round(avgC) + "% sure on average. Trust yourself more." :
        "Well calibrated: " + Math.round(avgC) + "% sure on average, right " + Math.round(hitRate) + "% of the time.";
      sq.textContent = "Your calibration"; sq.className = "sure-q";
      // calibration chart: for each level used, how often you were right (bar) against how sure you said you were (line)
      var W = 320, H = 170, L = 34, B = 140, T = 12, lv = SD.levels, bw = 44, gap = (W - L - 10) / lv.length;
      var g = '<svg class="trick sure-cal" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="How often you were right at each level of confidence">';
      [0, 50, 100].forEach(function (v) { var y = B - v / 100 * (B - T); g += '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 5) + '" y="' + (y + 3) + '" class="tick" text-anchor="end">' + v + "%</text>"; });
      lv.forEach(function (c, k) {
        var set = sans.filter(function (a) { return a.c === c; }), x = L + 10 + k * gap, yC = B - c / 100 * (B - T);
        if (set.length) { var hr = set.filter(function (a) { return a.right; }).length / set.length, y = B - hr * (B - T);
          g += '<rect x="' + x + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + (B - y).toFixed(1) + '" rx="3" class="bar' + (hr * 100 >= c - 10 ? " hi" : " miss") + '"/><text x="' + (x + bw / 2) + '" y="' + (Math.min(y, yC) - 5).toFixed(1) + '" class="val" text-anchor="middle">' + Math.round(hr * 100) + "%</text>"; }
        g += '<line x1="' + (x - 4) + '" x2="' + (x + bw + 4) + '" y1="' + yC.toFixed(1) + '" y2="' + yC.toFixed(1) + '" class="sure-ideal"/>';
        g += '<text x="' + (x + bw / 2) + '" y="' + (B + 13) + '" class="tick" text-anchor="middle">' + c + "% sure</text><text x=\"" + (x + bw / 2) + '" y="' + (B + 25) + '" class="tick" text-anchor="middle">' + set.length + " answer" + (set.length === 1 ? "" : "s") + "</text>";
      });
      g += "</svg>";
      sfoot2.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + stot + " / " + SMAX + "</div><p>" + esc(verdict) + "</p>" + g +
        '<p class="sure-leg">Bars: how often you were right. Lines: how sure you said you were. Well calibrated means the bar reaches the line.</p><p>Golden rule: a 90% forecast should be right about 9 times in 10. Check that of every model, and of yourself.</p></div><span class="btns"><button class="btn small ghost" type="button" id="sure-again">Play again</button></span>';
      if (stot >= SMAX * 0.75) party();
    }
    sfoot2.addEventListener("click", function (e) {
      if (e.target.id === "sure-next") { if (si < SR.length - 1) { si++; sShow(); } else sFinal(); }
      else if (e.target.id === "sure-again") { si = 0; stot = 0; sans = []; sShow(); }
    });
    sShow();
  }

  /* ---------------- Fraud Lab: freeze or wait? (one month at a time) ---------------- */
  var fzg = $("#freeze-game");
  if (fzg) {
    var FA = JSON.parse($("#freeze-data").textContent).accounts, fi = 0, fm = 0, ftot = 0, FMAX = FA.length * 100;
    var fcard = $("#fz-card"), fmonths = $("#fz-months"), ffoot = $("#fz-foot");
    function usd(v) { return "$" + Math.round(v).toLocaleString("en-US"); }
    function fRow(m, k, now) {
      var u = Math.min(1, m.owed / m.limit), over = m.owed > m.limit;
      return '<li class="' + (now ? "now" : "") + '"><div class="fz-top"><b>Month ' + (k + 1) + "</b><span>spent " + usd(m.spend) + " · owes " + usd(m.owed) + " of " + usd(m.limit) + '</span></div><span class="fz-bar"><i class="' + (over ? "over" : u > 0.8 ? "hi" : "") + '" style="width:' + (u * 100).toFixed(0) + '%"></i></span>' +
        '<span class="fz-paid">' + esc(m.paid) + "</span><span class=\"fz-note\">" + esc(m.note) + "</span></li>";
    }
    function fShow() {
      var a = FA[fi];
      $("#fz-round").textContent = "Card " + (fi + 1) + " of " + FA.length;
      fcard.innerHTML = '<span class="fz-chip" aria-hidden="true"></span><b>' + esc(a.card) + "</b><span>" + esc(a.opened) + "</span>";
      fcard.className = "fz-card";
      fmonths.innerHTML = a.months.slice(0, fm + 1).map(function (m, k) { return fRow(m, k, k === fm); }).reverse().join("");
      var lastM = fm === a.months.length - 1;
      ffoot.innerHTML = '<span class="btns"><button class="btn small ghost" type="button" id="fz-wait">' + (lastM ? "Let it run" : "Next month →") + '</button><button class="btn small fz-freeze" type="button" id="fz-freeze">❄️ Freeze the card</button></span><span class="score">' + ftot + " / " + FMAX + "</span>";
    }
    function fEnd(frozen) {
      var a = FA[fi], pts = a.fraud ? (frozen ? a.pts[fm] : 0) : (frozen ? 0 : 100), head;
      ftot += pts;
      if (a.fraud && frozen) head = pts >= 100 ? "Frozen in time! 🧊" : pts >= 50 && fm < a.pts.indexOf(100) ? "Frozen, but on a hunch: nothing looked wrong yet." : "Frozen, but late: most of the money had gone.";
      else if (a.fraud) head = "The fraud cashed out. 💸";
      else head = frozen ? "That was a good customer. ❄️ Lost them." : "Right call: a good customer. ✅";
      fcard.className = "fz-card " + (a.fraud ? "is-fraud" : "is-good");
      fcard.innerHTML += '<em class="fz-tag">' + esc(a.fraud ? a.kind : "Genuine customer") + "</em>";
      ffoot.innerHTML = '<div class="verdict"><b>' + head + " +" + pts + "</b>" + esc(a.outcome) + '<ul class="flags">' + a.why.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul></div><span class="score">' + ftot + " / " + FMAX +
        '</span><button class="btn small" type="button" id="fz-next">' + (fi === FA.length - 1 ? "See my score" : "Next card →") + "</button>";
      if (pts >= 100 && a.fraud) party();
    }
    ffoot.addEventListener("click", function (e) {
      var id = e.target.id, a = FA[fi];
      if (id === "fz-wait") { if (fm < a.months.length - 1) { fm++; fShow(); } else fEnd(false); }
      else if (id === "fz-freeze") fEnd(true);
      else if (id === "fz-next") {
        if (fi < FA.length - 1) { fi++; fm = 0; fShow(); fzg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("freeze-or-wait", ftot / FMAX * 100);
        fcard.className = "fz-card"; fcard.innerHTML = "<b>Your result</b>"; fmonths.innerHTML = "";
        var msg = ftot >= 450 ? "Fraud-team lead material. You froze the frauds early and left good customers alone. 🏆" : ftot >= 350 ? "Good instincts. Watch for the moment behaviour changes, not just big numbers." : "Tricky! Big spending isn't fraud, and perfect payments can be part of the plan.";
        ffoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + ftot + " / " + FMAX + "</div><p>" + msg + '</p><p>Golden rule: look for a change in behaviour that only makes sense for a fraudster, then act fast.</p></div><span class="btns"><button class="btn small ghost" type="button" id="fz-again">Play again</button></span>';
        if (ftot >= 450) party();
      } else if (id === "fz-again") { fi = 0; fm = 0; ftot = 0; fShow(); }
    });
    fShow();
  }

  /* ---------------- Analytics Lab: which is really better? (Simpson's paradox) ---------------- */
  var spg = $("#simpson-game");
  if (spg) {
    var SPR = JSON.parse($("#simpson-data").textContent).rounds, spi = 0, sptot = 0, SPMAX = SPR.length * 100;
    var spBoard = $("#sp-board"), spBtns = $("#sp-btns"), spFoot = $("#sp-foot");
    function spSum(x) { return [x[0][0] + x[1][0], x[0][1] + x[1][1]]; }
    function spPct(x) { var v = x[0] / x[1] * 100; return (v >= 10 ? v.toFixed(1) : v.toFixed(1)) + "%"; }
    function spScale(r) { // one scale for every bar in the round, so they can be compared by eye
      var mx = 0; ["a", "b"].forEach(function (k) { r[k].concat([spSum(r[k])]).forEach(function (x) { mx = Math.max(mx, x[0] / x[1]); }); });
      return Math.min(1, Math.ceil(mx * 1.12 * 20) / 20);
    }
    function spCell(x, k, sc, win) {
      return '<div class="sp-cell sp-' + k + (win ? " win" : "") + '"><b>' + spPct(x) + (win ? ' <span class="sp-tick" aria-label="better">✓</span>' : "") + '</b><span class="sp-bar"><i style="width:' + (x[0] / x[1] / sc * 100).toFixed(1) + '%"></i></span><small>' + x[0].toLocaleString("en-GB") + " of " + x[1].toLocaleString("en-GB") + "</small></div>";
    }
    function spWin(r, x, y) { var a = x[0] / x[1], b = y[0] / y[1]; return r.better === "high" ? (a > b ? "a" : "b") : (a < b ? "a" : "b"); }
    function spDraw(r, reveal) {
      var sc = spScale(r), A = spSum(r.a), B = spSum(r.b), h = '<div class="sp-names"><span class="sp-a">' + esc(r.names[0]) + '</span><span class="sp-b">' + esc(r.names[1]) + "</span></div>";
      var ow = reveal ? spWin(r, A, B) : "";
      h += '<div class="sp-grp"><span class="sp-gl">Overall: ' + esc(r.metric) + (r.better === "low" ? " (lower is better)" : "") + '</span><div class="sp-row">' + spCell(A, "a", sc, ow === "a") + spCell(B, "b", sc, ow === "b") + "</div></div>";
      if (reveal) r.groups.forEach(function (g, i) { var w = spWin(r, r.a[i], r.b[i]);
        h += '<div class="sp-grp sp-split" style="animation-delay:' + (i * 0.25) + 's"><span class="sp-gl">' + esc(g) + '</span><div class="sp-row">' + spCell(r.a[i], "a", sc, w === "a") + spCell(r.b[i], "b", sc, w === "b") + "</div></div>"; });
      h += '<p class="sp-scale">Bars run from 0 to ' + Math.round(sc * 100) + "%.</p>";
      spBoard.innerHTML = h;
    }
    function spShow() {
      var r = SPR[spi];
      $("#sp-round").textContent = (spi + 1) + " of " + SPR.length;
      $("#sp-q").textContent = r.q; $("#sp-clue").innerHTML = '<span class="mono">Good to know</span> ' + esc(r.clue);
      spDraw(r, false);
      spBtns.hidden = false;
      spBtns.innerHTML = r.names.map(function (n, i) { return '<button type="button" class="btn small sp-pick sp-' + (i ? "b" : "a") + '" data-k="' + (i ? "b" : "a") + '">' + esc(n) + " is better</button>"; }).join("");
      spFoot.innerHTML = '<span class="hint">Pick one, then see the data split.</span><span class="score">' + sptot + " / " + SPMAX + "</span>";
    }
    spBtns.addEventListener("click", function (e) {
      var b = e.target.closest(".sp-pick"); if (!b || spBtns.hidden) return;
      var r = SPR[spi], right = b.dataset.k === r.answer, flip = spWin(r, spSum(r.a), spSum(r.b)) !== r.answer, pts = right ? 100 : 0;
      sptot += pts; spBtns.hidden = true; spDraw(r, true);
      var head = right ? (flip ? "Right! You saw through the totals. 🎯" : "Right: this time the totals were fair. ✅") : (flip ? "The totals fooled you. 🙃" : "Not this time: the mix was the same. 🤔");
      spFoot.innerHTML = '<div class="verdict"><b>' + head + " +" + pts + "</b>" + (flip ? "The split flips it: " : "") + esc(r.why) + '</div><span class="score">' + sptot + " / " + SPMAX + '</span><button class="btn small" type="button" id="sp-next">' + (spi === SPR.length - 1 ? "See my score" : "Next →") + "</button>";
      if (right && flip) party();
    });
    spFoot.addEventListener("click", function (e) {
      if (e.target.id === "sp-next") {
        if (spi < SPR.length - 1) { spi++; spShow(); spg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("really-better", sptot / SPMAX * 100);
        $("#sp-q").textContent = "Your result"; $("#sp-clue").innerHTML = ""; spBoard.innerHTML = "";
        var msg = sptot === SPMAX ? "Paradox-proof. You checked the mix every time, and knew when the totals were fair. 🏆" : sptot >= 300 ? "Good eye. The trick is to ask: did both sides get the same mix?" : "The totals are persuasive. That's why this trap catches boards, journalists and data teams alike.";
        spFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + sptot + " / " + SPMAX + "</div><p>" + msg + "</p><p>Golden rule: before comparing totals, check that both sides have the same mix. If they don't, compare like with like, group by group.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"sp-again\">Play again</button></span>";
        if (sptot === SPMAX) party();
      } else if (e.target.id === "sp-again") { spi = 0; sptot = 0; spShow(); }
    });
    spShow();
  }

  /* ---------------- Data Lab: find the leak (target leakage) ---------------- */
  var lkg = $("#leak-game");
  if (lkg) {
    var LKR = JSON.parse($("#leak-data").textContent).rounds, lki = 0, lktot = 0, LKMAX = LKR.length * 100, lkLock = false;
    var lkModel = $("#lk-model"), lkFeats = $("#lk-feats"), lkFoot = $("#lk-foot");
    function lkFmt(r, v) { return r.metric === "pct" ? Math.round(v * 100) + "%" : v.toFixed(Math.round(v * 1000) % 10 ? 3 : 2); }
    function lkLabel(r) { return r.metric === "pct" ? "of prices within 5% in testing" : "test score (AUC)"; }
    function lkShow() {
      var r = LKR[lki], fs = r.features.slice().sort(function (a, b) { return b[1] - a[1]; }), mx = fs[0][1];
      lkLock = false;
      $("#lk-round").textContent = (lki + 1) + " of " + LKR.length;
      lkModel.innerHTML = '<span class="mono lk-name">' + esc(r.model) + "</span><p>" + esc(r.goal) + '</p><div class="lk-score"><b>' + lkFmt(r, r.score) + "</b><span>" + lkLabel(r) + ' 🤔 too good to be true?</span></div>' +
        (r.metric === "auc" ? '<small class="lk-note">AUC: 1.00 is perfect, 0.50 is a coin toss. A good real model scores 0.75 to 0.90.</small>' : '<small class="lk-note">A good real valuation model gets about 7 in 10 homes within 5%.</small>');
      lkFeats.innerHTML = '<span class="lk-head mono">Inputs, by how much the model relies on them</span>' + fs.map(function (f) {
        return '<button type="button" class="lk-f" data-n="' + esc(f[0]) + '"><span class="lk-fn">' + esc(f[0]) + '</span><span class="lk-fb"><i style="width:' + (f[1] / mx * 100).toFixed(1) + '%"></i></span><b>' + Math.round(f[1] * 100) + "%</b></button>"; }).join("");
      lkFoot.innerHTML = '<span class="hint">Would you know it at the moment of the decision?</span><span class="score">' + lktot + " / " + LKMAX + "</span>";
    }
    lkFeats.addEventListener("click", function (e) {
      var b = e.target.closest(".lk-f"); if (!b || lkLock) return;
      lkLock = true;
      var r = LKR[lki], right = b.dataset.n === r.leak, pts = right ? 100 : 0; lktot += pts;
      Array.prototype.forEach.call(lkFeats.querySelectorAll(".lk-f"), function (x) { x.disabled = true; if (x.dataset.n === r.leak) x.classList.add("leak"); });
      if (!right) b.classList.add("miss");
      var bar = function (v, cls, lab) { return '<div class="lk-cmp-r"><span>' + lab + '</span><span class="lk-fb"><i class="' + cls + '" style="width:' + (v * 100).toFixed(1) + '%"></i></span><b>' + lkFmt(r, v) + "</b></div>"; };
      lkFoot.innerHTML = '<div class="verdict"><b>' + (right ? "Leak found! 🕵️ +100" : "Not that one. +0") + "</b>The leak: <b class=\"inline\">" + esc(r.leak) + "</b>. " + esc(r.why) +
        '<div class="lk-cmp">' + bar(r.score, "lk-fake", "With the leak") + bar(r.real, "lk-real", "Leak plugged") + "</div><small class=\"lk-note\">The second score is the model's real skill" + (r.metric === "auc" ? ", on a scale from 0 to 1" : "") + ".</small></div>" +
        '<span class="score">' + lktot + " / " + LKMAX + '</span><button class="btn small" type="button" id="lk-next">' + (lki === LKR.length - 1 ? "See my score" : "Next model →") + "</button>";
      if (right) party();
    });
    lkFoot.addEventListener("click", function (e) {
      if (e.target.id === "lk-next") {
        if (lki < LKR.length - 1) { lki++; lkShow(); lkg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("find-the-leak", lktot / LKMAX * 100);
        lkModel.innerHTML = '<span class="mono lk-name">Your result</span>'; lkFeats.innerHTML = "";
        var msg = lktot === LKMAX ? "Leak detective. Nothing from the future gets past you. 🏆" : lktot >= 300 ? "Good instincts. Ask of every input: when would I actually know this?" : "Leaks hide well, which is why they reach production so often.";
        lkFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + lktot + " / " + LKMAX + "</div><p>" + msg + "</p><p>Golden rule: a model may only use what you would know at the moment it decides. If a test score looks too good to be true, look for the leak first.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"lk-again\">Play again</button></span>";
        if (lktot === LKMAX) party();
      } else if (e.target.id === "lk-again") { lki = 0; lktot = 0; lkShow(); }
    });
    lkShow();
  }
  /* ---------------- Analytics Lab: who gets the offer? (targeting the top 20%) ---------------- */
  var xsg = $("#xsell-game");
  if (xsg) {
    var XP = JSON.parse($("#xsell-data").textContent).products, xi = 0, xtot = 0, XMAX = XP.length * 100, xpick = [], xlock = false, xshare = [];
    var xGrid = $("#xs-grid"), xFoot = $("#xs-foot"), xNames = ["Ana", "Ben", "Chloe", "Dev", "Emma", "Femi", "Grace", "Hugo", "Isla", "Jai", "Kofi", "Lena", "Marco", "Nadia", "Omar", "Priya", "Quinn", "Rosa", "Sam", "Tara"];
    var EV = [["newjob", "💼 New job"], ["moved", "🏠 Just moved home"], ["baby", "👶 New baby"], ["retired", "🌿 Recently retired"]];
    function xCust(round) {
      var r = rng(4242 + round * 101), out = [], w = XP[round].w;
      for (var i = 0; i < 10; i++) {
        var c = { name: xNames[(round * 7 + i) % xNames.length], age: 22 + Math.floor(r() * 48), salary: r() < 0.55, logins: Math.floor(r() * 30), prods: 1 + Math.floor(r() * 4), ev: r() < 0.45 ? EV[Math.floor(r() * 4)] : null, trend: ["up", "flat", "down"][Math.floor(r() * 3)] };
        var z = -2.2 + (c.salary ? w.salary : 0) + (c.logins >= 12 ? w.logins : 0) + (c.prods <= 2 ? w.few : 0) + (c.ev ? w[c.ev[0]] : 0) + (c.trend === "up" ? w.up : c.trend === "down" ? w.down : 0) + (r() - 0.5) * 0.4;
        c.p = 1 / (1 + Math.exp(-z)); out.push(c);
      }
      return out;
    }
    var XC = XP.map(function (_, k) { return xCust(k); });
    function xCard(c, i, reveal, rank) {
      var picked = xpick.indexOf(i) >= 0;
      return '<button type="button" class="xs-c' + (picked ? " on" : "") + (reveal && rank < 2 ? " best" : "") + '" data-i="' + i + '"' + (reveal ? " disabled" : "") + ' aria-pressed="' + picked + '"><b>' + esc(c.name) + ", " + c.age + "</b>" +
        "<span>" + (c.salary ? "💰 Salary paid in" : "Salary paid elsewhere") + "</span><span>📱 " + c.logins + " app logins last month</span><span>🗂 " + c.prods + " product" + (c.prods > 1 ? "s" : "") + " with the bank</span>" +
        "<span>" + (c.trend === "up" ? "📈 Balance growing" : c.trend === "down" ? "📉 Balance falling" : "➖ Balance steady") + "</span>" + (c.ev ? "<span>" + c.ev[1] + "</span>" : "") +
        (reveal ? '<em class="xs-p"><i style="width:' + Math.round(c.p * 100) + '%"></i>' + Math.round(c.p * 100) + "% chance of yes</em>" : "") + "</button>";
    }
    function xDraw(reveal) {
      var C = XC[xi], order = C.map(function (c, i) { return i; }).sort(function (a, b) { return C[b].p - C[a].p; });
      xGrid.innerHTML = C.map(function (c, i) { return xCard(c, i, reveal, order.indexOf(i)); }).join("");
    }
    function xShow() {
      xpick = []; xlock = false;
      $("#xs-round").textContent = (xi + 1) + " of " + XP.length;
      $("#xs-q").innerHTML = "The offer: <b>" + esc(XP[xi].name) + "</b>. Pick the 2 customers most likely to say yes.";
      xDraw(false);
      xFoot.innerHTML = '<span class="hint" id="xs-hint">Pick 2 of 10.</span><span class="score">' + xtot + " / " + XMAX + '</span><button class="btn small" type="button" id="xs-go" disabled>Make the calls</button>';
    }
    xGrid.addEventListener("click", function (e) {
      var b = e.target.closest(".xs-c"); if (!b || xlock) return;
      var i = +b.dataset.i, k = xpick.indexOf(i);
      if (k >= 0) xpick.splice(k, 1); else { if (xpick.length === 2) xpick.shift(); xpick.push(i); }
      xDraw(false); $("#xs-go").disabled = xpick.length !== 2; $("#xs-hint").textContent = xpick.length === 2 ? "Ready to call." : "Pick " + (2 - xpick.length) + " more.";
    });
    xFoot.addEventListener("click", function (e) {
      if (e.target.id === "xs-go") {
        xlock = true;
        var C = XC[xi], ps = C.map(function (c) { return c.p; }).sort(function (a, b) { return b - a; }), best = ps[0] + ps[1], got = C[xpick[0]].p + C[xpick[1]].p, all = ps.reduce(function (a, b) { return a + b; }, 0);
        var pts = Math.round(100 * got / best); xtot += pts; xshare.push(best / all);
        xDraw(true);
        xFoot.innerHTML = '<div class="verdict"><b>' + (pts >= 90 ? "Spot on! 🎯" : pts >= 70 ? "Good calls. 👍" : "The model would have picked differently. 🤔") + " +" + pts + "</b>Your two: " + Math.round(got * 100) / 100 + " expected yeses; the best two: " + Math.round(best * 100) / 100 + ". " + esc(XP[xi].why) + "</div>" +
          '<span class="score">' + xtot + " / " + XMAX + '</span><button class="btn small" type="button" id="xs-next">' + (xi === XP.length - 1 ? "See my score" : "Next offer →") + "</button>";
        if (pts >= 90) party();
      } else if (e.target.id === "xs-next") {
        if (xi < XP.length - 1) { xi++; xShow(); xsg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("who-gets-the-offer", xtot / XMAX * 100);
        var sh = Math.round(xshare.reduce(function (a, b) { return a + b; }, 0) / xshare.length * 100);
        $("#xs-q").textContent = "Your result"; xGrid.innerHTML = "";
        xFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + xtot + " / " + XMAX + "</div><p>" + (xtot >= 450 ? "A natural at targeting. You read the clues that matter for each product. 🏆" : xtot >= 350 ? "Good instincts. The clues that matter change with the product." : "Targeting is harder than it looks, which is why banks build models for it.") +
          "</p><p>Golden rule: across these rounds, the best 2 customers in 10 held about " + sh + "% of all the expected yeses. Calling the top 20% by likelihood, not everyone, is how a bank grows sales without growing cost.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"xs-again\">Play again</button></span>";
        if (xtot >= 450) party();
      } else if (e.target.id === "xs-again") { xi = 0; xtot = 0; xshare = []; xShow(); }
    });
    xShow();
  }

  /* ---------------- Fraud Lab: win it back (card-network claims) ---------------- */
  var clg = $("#claims-game");
  if (clg) {
    var CL = JSON.parse($("#claims-data").textContent), ci2 = 0, ctot = 0, cmoney = 0, CMAX = CL.cases.length * 100, clock = false;
    var cCase = $("#cl-case"), cOpts = $("#cl-opts"), cFoot = $("#cl-foot");
    function cusd(v) { return "$" + Math.round(v).toLocaleString("en-US"); }
    function cShow() {
      var c = CL.cases[ci2]; clock = false;
      $("#cl-round").textContent = "Case " + (ci2 + 1) + " of " + CL.cases.length;
      cCase.innerHTML = '<div class="cl-top"><b>' + cusd(c.amt) + "</b><span>" + esc(c.what) + '</span></div><dl><dt>Payment made</dt><dd>' + c.days + ' days ago</dd><dt>Customer says</dt><dd>' + esc(c.cust) + "</dd><dt>Security</dt><dd>" + esc(c.sec) + "</dd></dl>";
      cOpts.innerHTML = CL.options.map(function (o) { return '<button type="button" class="btn small ghost cl-o" data-k="' + o.k + '">' + esc(o.t) + "</button>"; }).join("");
      cFoot.innerHTML = '<span class="hint">Recovered so far: ' + cusd(cmoney) + '</span><span class="score">' + ctot + " / " + CMAX + "</span>";
    }
    cOpts.addEventListener("click", function (e) {
      var b = e.target.closest(".cl-o"); if (!b || clock) return; clock = true;
      var c = CL.cases[ci2], right = b.dataset.k === c.a, filed = /^(fraud|notrec|recur)$/.test(b.dataset.k), pts = right ? 100 : 0;
      ctot += pts;
      if (right && filed) cmoney += c.amt; else if (!right && filed) cmoney -= 15;
      Array.prototype.forEach.call(cOpts.children, function (x) { x.disabled = true; if (x.dataset.k === c.a) x.classList.add("cl-right"); });
      if (!right) b.classList.add("cl-wrong");
      cFoot.innerHTML = '<div class="verdict"><b>' + (right ? (filed ? "Recovered " + cusd(c.amt) + "! 💰" : "Right call: no claim. ✅") : (filed ? "Claim rejected: −$15 fee. 🙃" : "Missed it. 🤔")) + " +" + pts + "</b>" + esc(c.why) + '</div><span class="score">' + ctot + " / " + CMAX +
        '</span><button class="btn small" type="button" id="cl-next">' + (ci2 === CL.cases.length - 1 ? "See my score" : "Next case →") + "</button>";
      if (right && filed) party();
    });
    cFoot.addEventListener("click", function (e) {
      if (e.target.id === "cl-next") {
        if (ci2 < CL.cases.length - 1) { ci2++; cShow(); clg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("win-it-back", ctot / CMAX * 100);
        var could = CL.cases.filter(function (c) { return /^(fraud|notrec|recur)$/.test(c.a); }).reduce(function (a, c) { return a + c.amt; }, 0);
        cCase.innerHTML = ""; cOpts.innerHTML = "";
        cFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + ctot + " / " + CMAX + "</div><p>You recovered " + cusd(cmoney) + " of the " + cusd(could) + " that could be won back. " +
          (ctot >= 600 ? "Claims expert. 🏆" : ctot >= 400 ? "Good. The rules on security checks and dates catch most people out." : "These rules trip up whole teams, which is why recovery is often left on the table.") +
          "</p><p>Golden rule: a refund to the customer isn't the end. Check who carries the liability, file the right claim in time, and skip the ones that cost more than they return.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"cl-again\">Play again</button></span>";
        if (ctot >= 600) party();
      } else if (e.target.id === "cl-again") { ci2 = 0; ctot = 0; cmoney = 0; cShow(); }
    });
    cShow();
  }
  /* ---------------- Risk Lab: price the loan (risk-based pricing) ---------------- */
  var prg = $("#price-game");
  if (prg) {
    var PD = JSON.parse($("#price-data").textContent), PR = PD.rounds, pri = 0, prtot = 0, PRMAX = PR.length * 100, prLock = false;
    var prCard = $("#pr-card"), prSet = $("#pr-set"), prSlide = $("#pr-slide"), prVal = $("#pr-val"), prStack = $("#pr-stack"), prFoot = $("#pr-foot");
    function usd2(v) { return (v < 0 ? "−$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US"); }
    function p1(v) { return (Math.round(v * 10) / 10).toFixed(1) + "%"; }
    function prBE(r) { return PD.funding + PD.costs + r.pd * r.lgd / 100; }
    function prBest(r) { return (r.offer - prBE(r)) * r.amount / 100; } // best possible profit in year one (<= 0: don't lend)
    function prRate() { return Math.round(Number(prSlide.value) * 10) / 10; }
    function prShowVal() { prVal.textContent = p1(prRate()); }
    function prShow() {
      var r = PR[pri]; prLock = false;
      $("#pr-round").textContent = (pri + 1) + " of " + PR.length;
      prCard.innerHTML = '<div class="pr-who"><b>' + esc(r.name) + '</b><span class="pr-amt">' + usd2(r.amount) + "</span></div><p>" + esc(r.story) + '</p><dl class="pr-facts">' +
        "<div><dt>Chance they default this year</dt><dd>" + r.pd + "%</dd></div><div><dt>If they default, you lose</dt><dd>" + r.lgd + "% of the loan</dd></div>" +
        "<div><dt>Their best offer elsewhere</dt><dd>" + (r.offer >= PD.max_rate ? "none: any rate up to " + PD.max_rate + "%" : p1(r.offer)) + "</dd></div></dl>";
      prSet.hidden = false; prStack.hidden = true; prSlide.value = 10; prShowVal();
      prFoot.innerHTML = '<span class="hint">Your money costs ' + PD.funding + "%, running the loan " + PD.costs + "%.</span><span class=\"score\">" + prtot + " / " + PRMAX + "</span>";
    }
    function prStackSvg(r, rate) {
      var W = 340, H = 104, L = 6, R = 6, mx = 35, BY = 40, X = function (v) { return L + Math.min(v, mx) / mx * (W - L - R); }, be = prBE(r), el = r.pd * r.lgd / 100;
      var parts = [[PD.funding, "pr-fund", "funding"], [PD.costs, "pr-cost", "costs"], [el, "pr-el", "expected loss"]], x = 0, svg = '<svg viewBox="0 0 ' + W + " " + H + '" class="pr-svg" role="img" aria-label="Break-even rate ' + p1(be) + ", your rate " + (rate == null ? "none" : p1(rate)) + ", best offer elsewhere " + p1(r.offer) + '">';
      parts.forEach(function (pt) { svg += '<rect x="' + X(x).toFixed(1) + '" y="' + BY + '" width="' + Math.max(0.5, X(x + pt[0]) - X(x)).toFixed(1) + '" height="22" class="' + pt[1] + '"><title>' + pt[2] + " " + p1(pt[0]) + "</title></rect>"; x += pt[0]; });
      [0, 10, 20, 30].forEach(function (v) { svg += '<text x="' + X(v).toFixed(1) + '" y="100" text-anchor="' + (v ? "middle" : "start") + '" class="pr-tick">' + v + "%</text>"; });
      function mk(v, cls, lab, y) { var below = y > BY; svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (below ? BY - 4 : y + 3) + '" y2="' + (below ? y - 9 : BY + 26) + '" class="' + cls + '"/><text x="' + X(v).toFixed(1) + '" y="' + y + '" text-anchor="' + (X(v) > W - 80 ? "end" : X(v) < 80 ? "start" : "middle") + '" class="pr-lab ' + cls + 't">' + lab + "</text>"; }
      mk(be, "pr-be", "break-even " + p1(be), 84);
      var same = rate != null && r.offer < PD.max_rate && Math.abs(rate - r.offer) < 0.05;
      if (r.offer < PD.max_rate && !same) mk(r.offer, "pr-off", "rival " + p1(r.offer), rate != null ? 26 : 12);
      if (rate != null) mk(rate, "pr-you", (same ? "you = rival " : "you ") + p1(rate), 12);
      return svg + "</svg>";
    }
    function prEnd(rate) {
      if (prLock) return; prLock = true;
      var r = PR[pri], be = prBE(r), best = prBest(r), took = rate != null && rate <= r.offer + 1e-9, profit = took ? (rate - be) * r.amount / 100 : 0, pts, head;
      if (best > 0) { pts = Math.max(0, Math.min(100, Math.round(profit / best * 100))); }
      else pts = took ? 0 : 100;
      prtot += pts;
      if (rate == null) head = best > 0 ? "You turned away a profitable customer. +0" : "Right to decline. 🛑 +100";
      else if (!took) head = best > 0 ? "Too high: they took the rival's offer. +0" : "Priced out, which is as good as declining here. +100";
      else if (profit < 0) head = "They said yes, and you lose money on it. 📉 +0";
      else head = (pts >= 95 ? "Spot on! 🎯" : pts >= 60 ? "Profitable, with room to spare." : "Profitable, but you left money on the table.") + " +" + pts;
      prSet.hidden = true; prStack.hidden = false;
      prStack.innerHTML = '<span class="mono pr-sk">What your rate had to cover</span>' + prStackSvg(r, rate) + '<div class="pr-key"><span><i class="pr-fund"></i>funding</span><span><i class="pr-cost"></i>running costs</span><span><i class="pr-el"></i>expected loss ' + p1(r.pd * r.lgd / 100) + "</span></div>";
      var res = rate == null ? "You declined." : took ? "You lent at " + p1(rate) + ": expected profit in year one " + usd2(profit) + "." : "You offered " + p1(rate) + "; they went elsewhere.";
      prFoot.innerHTML = '<div class="verdict"><b>' + head + "</b>" + esc(res) + " " + esc(r.why) + (best > 0 ? " Best possible: " + usd2(best) + " at " + p1(r.offer) + "." : "") + '</div><span class="score">' + prtot + " / " + PRMAX + '</span><button class="btn small" type="button" id="pr-next">' + (pri === PR.length - 1 ? "See my score" : "Next borrower →") + "</button>";
      if (pts >= 95) party();
    }
    prSlide.addEventListener("input", prShowVal);
    prSet.addEventListener("click", function (e) {
      var st = e.target.closest(".pr-step");
      if (st) { prSlide.value = Math.max(Number(prSlide.min), Math.min(Number(prSlide.max), prRate() + Number(st.dataset.d))).toFixed(1); prShowVal(); }
      else if (e.target.id === "pr-offer") prEnd(prRate());
      else if (e.target.id === "pr-decline") prEnd(null);
    });
    prFoot.addEventListener("click", function (e) {
      if (e.target.id === "pr-next") {
        if (pri < PR.length - 1) { pri++; prShow(); prg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("price-the-loan", prtot / PRMAX * 100);
        prCard.innerHTML = '<div class="pr-who"><b>Your result</b></div>'; prStack.hidden = true; prSet.hidden = true;
        var msg = prtot >= 450 ? "Pricing desk material. You covered the risk, matched the market and knew when to walk away. 🏆" : prtot >= 300 ? "Good instincts. Work out break-even first: funding + costs + chance of default × loss." : "Pricing is harder than it looks. Price too low and the riskiest borrowers queue up for you.";
        prFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + prtot + " / " + PRMAX + "</div><p>" + msg + "</p><p>Golden rule: a rate must cover funding, running costs and expected loss. If a rival will lend below that, let them: winning that customer means losing money.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"pr-again\">Play again</button></span>";
        if (prtot >= 450) party();
      } else if (e.target.id === "pr-again") { pri = 0; prtot = 0; prShow(); }
    });
    prShow();
  }

  /* ---------------- Data Lab: same person? (entity resolution) ---------------- */
  var mtg = $("#match-game");
  if (mtg) {
    var MR = JSON.parse($("#match-data").textContent).rounds, mti = 0, mttot = 0, MTMAX = MR.length * 100, mtLock = false;
    var mtPair = $("#mt-pair"), mtBtns = $("#mt-btns"), mtFoot = $("#mt-foot");
    var KIND = { same: ["identical", "mt-same"], near: ["same, written differently", "mt-near"], diff: ["different", "mt-diff"] };
    function mtDraw(r, reveal) {
      var h = '<div class="mt-heads"><span></span><b>' + esc(r.a) + "</b><b>" + esc(r.b) + "</b></div>";
      r.fields.forEach(function (f) {
        h += '<div class="mt-row' + (reveal ? " " + KIND[f[3]][1] : "") + '"><span class="mt-l">' + esc(f[0]) + (reveal ? '<em>' + KIND[f[3]][0] + "</em>" : "") + "</span><span>" + esc(f[1]) + "</span><span>" + esc(f[2]) + "</span></div>";
      });
      mtPair.innerHTML = h;
    }
    function mtShow() {
      var r = MR[mti]; mtLock = false;
      $("#mt-round").textContent = (mti + 1) + " of " + MR.length;
      mtDraw(r, false); mtBtns.hidden = false;
      mtFoot.innerHTML = '<span class="hint">Which fields would you trust most?</span><span class="score">' + mttot + " / " + MTMAX + "</span>";
    }
    mtBtns.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-same]"); if (!b || mtLock) return;
      mtLock = true;
      var r = MR[mti], right = (b.dataset.same === "1") === r.same, pts = right ? 100 : 0; mttot += pts;
      mtDraw(r, true); mtBtns.hidden = true;
      var n = r.fields.length, ident = r.fields.filter(function (f) { return f[3] === "same"; }).length, tidy = r.fields.filter(function (f) { return f[3] !== "diff"; }).length;
      mtFoot.innerHTML = '<div class="verdict"><b>' + (right ? "Right! " + (r.same ? "One customer. 🧍" : "Two people. 🧍🧍") : "Not quite: " + (r.same ? "it's one customer." : "they're two people.")) + " +" + pts + "</b>" + esc(r.why) +
        '<small class="mt-cnt">Identical as stored: ' + ident + " of " + n + " fields · the same once formats are tidied: " + tidy + " of " + n + "</small></div>" +
        '<span class="score">' + mttot + " / " + MTMAX + '</span><button class="btn small" type="button" id="mt-next">' + (mti === MR.length - 1 ? "See my score" : "Next pair →") + "</button>";
      if (right) party();
    });
    mtFoot.addEventListener("click", function (e) {
      if (e.target.id === "mt-next") {
        if (mti < MR.length - 1) { mti++; mtShow(); mtg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("same-person", mttot / MTMAX * 100);
        mtPair.innerHTML = ""; mtBtns.hidden = true;
        var msg = mttot === MTMAX ? "Single-customer-view champion. Nothing fools your matching. 🏆" : mttot >= 400 ? "Good eye. Trust the fields that rarely change, and tidy formats before comparing." : "Matching is hard, which is why banks count some customers twice and merge others by mistake.";
        mtFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + mttot + " / " + MTMAX + "</div><p>" + msg + "</p><p>Golden rule: tidy formats first, then lean on the fields that last (date of birth, email, phone) and treat names and addresses as supporting clues. Shared homes and family names are where false matches hide.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"mt-again\">Play again</button></span>";
        if (mttot === MTMAX) party();
      } else if (e.target.id === "mt-again") { mti = 0; mttot = 0; mtShow(); }
    });
    mtShow();
  }

  /* ---------------- AI Lab: teach the model (which cases are worth an expert's time?) ---------------- */
  var tmg = $("#teach-game");
  if (tmg) {
    var TR = JSON.parse($("#teach-data").textContent).rounds, ti = 0, ttot = 0, TMAX = TR.length * 100, tAsk = [], tPts = [], tTest = [], tDone = false;
    var tPlot = $("#tm-plot"), tFoot = $("#tm-foot"), TW = 340, TH = 270, TL = 26, TB = 24, GX = 34, GY = 27;
    function tTruth(r, p) { // the hidden rule: any half-plane [a, b, c] with ax + by > c, or any oval [cx, cy, rx, ry]
      return (r.lines || []).some(function (l) { return l[0] * p.x + l[1] * p.y > l[2]; }) || (r.ovals || []).some(function (o) { return Math.pow((p.x - o[0]) / o[2], 2) + Math.pow((p.y - o[1]) / o[3], 2) < 1; });
    }
    function tMake(r, seed, n, gap) {
      var g = rng(seed), out = [], tries = 0;
      while (out.length < n && tries++ < 9000) { var p = { x: 0.03 + 0.94 * g(), y: 0.03 + 0.94 * g() }; if (gap && out.some(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) < gap; })) continue; p.y1 = tTruth(r, p); out.push(p); }
      return out;
    }
    function tGuess(lessons, p) { var b = null, d = 9; lessons.forEach(function (q) { var e = Math.hypot(p.x - q.x, p.y - q.y); if (e < d) { d = e; b = q; } }); return b ? b.y1 : null; }
    function tAcc(lessons, test) { return test.filter(function (p) { return tGuess(lessons, p) === p.y1; }).length / test.length; }
    function tBase(test) { var a = test.filter(function (p) { return p.y1; }).length / test.length; return Math.max(a, 1 - a); }
    function tLuck(pts, n, test, seed) { // what the same number of random lessons achieves, on average over 200 tries
      var g = rng(seed), sum = 0;
      for (var k = 0; k < 200; k++) { var c = pts.slice(), pick = []; while (pick.length < n) pick.push(c.splice(Math.floor(g() * c.length), 1)[0]); sum += tAcc(pick, test); }
      return sum / 200;
    }
    function tScore(acc, test) { var b = tBase(test); return Math.round(100 * Math.max(0, Math.min(1, (acc - b) / (0.94 - b)))); }
    function tSetup(i) { return { pts: tMake(TR[i], 311 + i * 97, 46, 0.085), test: tMake(TR[i], 9001 + i * 131, 200, 0) }; }
    function tX(x) { return TL + x * (TW - TL - 4); } function tY(y) { return 4 + (1 - y) * (TH - TB - 4); }
    function tDraw() {
      var r = TR[ti], L = tAsk.map(function (k) { return tPts[k]; }), h = '<svg viewBox="0 0 ' + TW + " " + TH + '" role="group" aria-label="' + esc(r.x[0]) + " against " + esc(r.y[0]) + '">', cw = (TW - TL - 4) / GX, ch = (TH - TB - 4) / GY;
      h += '<rect x="' + TL + '" y="4" width="' + (TW - TL - 4) + '" height="' + (TH - TB - 4) + '" class="tm-bg"/>';
      if (L.length) for (var i = 0; i < GX; i++) for (var j = 0; j < GY; j++) h += '<rect x="' + (TL + i * cw).toFixed(2) + '" y="' + (4 + j * ch).toFixed(2) + '" width="' + cw.toFixed(2) + '" height="' + ch.toFixed(2) + '" class="' + (tGuess(L, { x: (i + 0.5) / GX, y: 1 - (j + 0.5) / GY }) ? "tm-p" : "tm-g") + '"/>';
      if (tDone) tTest.forEach(function (p) { if (tGuess(L, p) !== p.y1) h += '<path d="M' + (tX(p.x) - 3).toFixed(1) + " " + (tY(p.y) - 3).toFixed(1) + "l6 6m0 -6l-6 6\" class=\"" + (p.y1 ? "tm-xp" : "tm-xg") + '"/>'; });
      tPts.forEach(function (p, k) {
        var on = tAsk.indexOf(k) >= 0; if (tDone && !on) return;
        h += '<g class="tm-d' + (on ? (p.y1 ? " pos" : " neg") : "") + '" data-k="' + k + '"' + (on || tDone ? "" : ' tabindex="0" role="button"') + ' aria-label="Case ' + (k + 1) + (on ? ": " + esc(p.y1 ? r.pos : r.neg) : "") + '"><circle cx="' + tX(p.x).toFixed(1) + '" cy="' + tY(p.y).toFixed(1) + '" r="' + (on ? 7 : 5) + '"/>' + (on ? '<text x="' + tX(p.x).toFixed(1) + '" y="' + (tY(p.y) + 3.2).toFixed(1) + '" text-anchor="middle">' + (p.y1 ? "!" : "✓") + "</text>" : "") + "</g>";
      });
      h += '<text x="' + TL + '" y="' + (TH - 8) + '">' + esc(r.x[1]) + '</text><text x="' + (TW - 4) + '" y="' + (TH - 8) + '" text-anchor="end">' + esc(r.x[2]) + '</text><text x="' + ((TL + TW) / 2) + '" y="' + (TH - 8) + '" text-anchor="middle" class="tm-ax">' + esc(r.x[0]) + "</text>";
      h += '<text transform="translate(16 ' + (TH - TB) + ') rotate(-90)">' + esc(r.y[1]) + '</text><text transform="translate(16 4) rotate(-90)" text-anchor="end">' + esc(r.y[2]) + '</text><text transform="translate(16 ' + (TH - TB) / 2 + ') rotate(-90)" text-anchor="middle" class="tm-ax">' + esc(r.y[0]) + "</text>";
      tPlot.innerHTML = h + "</svg>";
    }
    function tHint() {
      var r = TR[ti], left = r.budget - tAsk.length;
      tFoot.innerHTML = '<span class="hint">' + (left ? (tAsk.length ? "Lessons left: " : "You can afford ") + "<b>" + left + "</b>" + (tAsk.length ? "" : " lessons. Tap a dot.") : "That's the budget gone. Ready?") + '</span><span class="score">' + ttot + " / " + TMAX + "</span>" + (left ? "" : '<button class="btn small" type="button" id="tm-test">Test it on 200 new cases</button>');
    }
    function tShow() {
      var r = TR[ti], s = tSetup(ti); tPts = s.pts; tTest = s.test; tAsk = []; tDone = false;
      $("#tm-round").textContent = (ti + 1) + " of " + TR.length; $("#tm-q").innerHTML = "<b>" + esc(r.title) + "</b> " + esc(r.q);
      $("#tm-key").innerHTML = '<span><i class="k-u"></i>Not checked</span><span><i class="k-p">!</i>' + esc(r.pos) + '</span><span><i class="k-g">✓</i>' + esc(r.neg) + "</span>";
      tDraw(); tHint();
    }
    function tLesson(k) { if (tDone || tAsk.length >= TR[ti].budget || tAsk.indexOf(k) >= 0) return; tAsk.push(k); tDraw(); tHint(); }
    tPlot.addEventListener("click", function (e) { // the nearest dot to the tap, so small dots are easy to hit on a phone
      var svg = tPlot.querySelector("svg"); if (!svg) return; var b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * TW, py = (e.clientY - b.top) / b.height * TH, best = -1, d = 20;
      tPts.forEach(function (p, k) { if (tAsk.indexOf(k) >= 0) return; var q = Math.hypot(tX(p.x) - px, tY(p.y) - py); if (q < d) { d = q; best = k; } }); if (best >= 0) tLesson(best);
    });
    tPlot.addEventListener("keydown", function (e) { var g = e.target.closest && e.target.closest(".tm-d"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tLesson(+g.dataset.k); var n = tPlot.querySelector('.tm-d[role="button"]'); if (n) n.focus(); } });
    tFoot.addEventListener("click", function (e) {
      var r = TR[ti];
      if (e.target.id === "tm-test") {
        tDone = true; var L = tAsk.map(function (k) { return tPts[k]; }), acc = tAcc(L, tTest), luck = tLuck(tPts, r.budget, tTest, 77 + ti), pts = tScore(acc, tTest), P = tTest.filter(function (p) { return p.y1; }), got = P.filter(function (p) { return tGuess(L, p); }).length; ttot += pts; tDraw();
        $("#tm-key").innerHTML = '<span><i class="k-x">✕</i>Cases it got wrong</span><span><i class="k-p">!</i>' + esc(r.pos) + '</span><span><i class="k-g">✓</i>' + esc(r.neg) + "</span>";
        tFoot.innerHTML = '<div class="verdict"><b>' + (pts >= 80 ? "Star pupil! 🎓" : pts >= 50 ? "A decent student. 📘" : "It needs extra lessons. 🙈") + " +" + pts + "</b>" + Math.round(acc * 100) + "% right on 200 new cases. It caught " + got + " of " + P.length + " " + esc(r.many) + '.<ul class="flags"><li>' + r.budget + " dots picked at random average " + Math.round(luck * 100) + "%" + (acc > luck + 0.005 ? ", so your choices were worth it" : acc < luck - 0.005 ? ", so luck would have beaten you this time" : "") + '</li></ul>' + esc(r.why) + '</div><span class="score">' + ttot + " / " + TMAX + '</span><button class="btn small" type="button" id="tm-next">' + (ti === TR.length - 1 ? "See my score" : "Next model →") + "</button>";
        if (pts >= 80) party();
      } else if (e.target.id === "tm-next") {
        if (ti < TR.length - 1) { ti++; tShow(); tmg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("teach-the-model", ttot / TMAX * 100);
        $("#tm-q").innerHTML = "<b>Your result</b>"; tPlot.innerHTML = ""; $("#tm-key").innerHTML = "";
        tFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + ttot + " / " + TMAX + "</div><p>" + (ttot >= 240 ? "Head teacher. You spent every lesson where it counted. 🏆" : ttot >= 150 ? "Good teaching. Look for the corners nobody has asked about." : "Teaching is hard. The model only ever knows what you chose to show it.") + '</p><p>Golden rule: first look everywhere, then spend what is left near the line where the answers change. Ten examples of the same easy case teach a model one thing.</p></div><span class="btns"><button class="btn small ghost" type="button" id="tm-again">Play again</button></span>';
        if (ttot >= 240) party();
      } else if (e.target.id === "tm-again") { ti = 0; ttot = 0; tShow(); }
    });
    tShow();
    window.__tm = { rounds: TR, setup: tSetup, acc: tAcc, score: tScore, base: tBase, luck: tLuck };
  }

  /* ---------------- Framework Lab: domino day (hidden single points of failure) ---------------- */
  var dmg = $("#domino-game");
  if (dmg) {
    var DR = JSON.parse($("#domino-data").textContent).rounds, di = 0, dtot = 0, DMAX = DR.length * 100, dBk = [], dMode = "place", dTimer = null, dStep = 0;
    var dMap = $("#dm-map"), dFoot = $("#dm-foot");
    function dIds(r) { return r.rows.slice(1).reduce(function (a, x) { return a.concat(x); }, []).filter(function (i) { return i !== "_"; }); } // everything except the customer services
    function dDown(r, hit, bk) { // which boxes fall when one is knocked out; "need" is a list of groups, and any one box in a group will do
      var down = {}, ch = true; if (bk.indexOf(hit) < 0) down[hit] = 1;
      while (ch) { ch = false; Object.keys(r.boxes).forEach(function (id) { if (down[id] || bk.indexOf(id) >= 0) return; if ((r.boxes[id].need || []).some(function (g) { return g.every(function (o) { return down[o]; }); })) { down[id] = 1; ch = true; } }); }
      return down;
    }
    function dUp(r, hit, bk) { var d = dDown(r, hit, bk); return r.rows[0].filter(function (s) { return !d[s]; }).length; }
    function dKept(r, bk) { return dIds(r).reduce(function (a, h) { return a + dUp(r, h, bk); }, 0); }
    function dBest(r) {
      var ids = dIds(r), best = { k: -1, sets: [] };
      (function go(from, pick) { if (pick.length === r.backups) { var k = dKept(r, pick); if (k > best.k) best = { k: k, sets: [pick] }; else if (k === best.k) best.sets.push(pick); return; } for (var i = from; i < ids.length; i++) go(i + 1, pick.concat(ids[i])); })(0, []);
      return best;
    }
    function dNames(r, a) { return a.map(function (i) { return r.boxes[i].t; }).join(" + "); }
    function dDraw(down, hit) {
      var r = DR[di];
      dMap.innerHTML = '<svg class="dm-lines" aria-hidden="true"></svg>' + r.rows.map(function (row, i) {
        return '<div class="dm-row' + (i ? "" : " first") + '">' + row.map(function (id) {
          if (id === "_") return "<span></span>"; // an empty place, so lines don't run behind boxes
          var b = r.boxes[id], bk = dBk.indexOf(id) >= 0, dn = down && down[id], need = (b.need || []).map(function (g) { return g.map(function (o) { return r.boxes[o].t; }).join(" or "); }).join(", and ");
          return '<button type="button" class="dm-n' + (bk ? " bk" : "") + (hit === id ? " hit" : "") + (dn ? " dn" : "") + '" data-id="' + id + '"' + (i && dMode === "place" ? ' aria-pressed="' + bk + '"' : " disabled") + ' aria-label="' + esc(b.t) + (need ? ", needs " + esc(need) : "") + (bk ? ", has a backup" : "") + (dn ? ", down" : "") + '"><i aria-hidden="true">' + (hit === id && dn ? "💥" : dn ? "🔻" : b.e) + "</i><span>" + esc(b.t) + "</span>" + (bk ? '<em aria-hidden="true">🛡️</em>' : "") + "</button>";
        }).join("") + "</div>";
      }).join("");
      dLines(down);
    }
    function dLines(down) {
      var r = DR[di], svg = dMap.querySelector(".dm-lines"), m = dMap.getBoundingClientRect(); if (!svg || !m.width) return;
      svg.setAttribute("viewBox", "0 0 " + m.width + " " + m.height); var h = "";
      function at(id) { var b = dMap.querySelector('[data-id="' + id + '"]').getBoundingClientRect(); return { x: b.left - m.left + b.width / 2, t: b.top - m.top, b: b.bottom - m.top }; }
      Object.keys(r.boxes).forEach(function (id) { (r.boxes[id].need || []).forEach(function (g) { g.forEach(function (o) { var p = at(id), q = at(o); h += '<path d="M' + p.x.toFixed(1) + " " + p.b.toFixed(1) + "C" + p.x.toFixed(1) + " " + ((p.b + q.t) / 2).toFixed(1) + " " + q.x.toFixed(1) + " " + ((p.b + q.t) / 2).toFixed(1) + " " + q.x.toFixed(1) + " " + q.t.toFixed(1) + '" class="' + (g.length > 1 ? "or" : "") + (down && down[o] ? " cut" : "") + '"/>'; }); }); });
      svg.innerHTML = h;
    }
    function dHint() {
      var r = DR[di], left = r.backups - dBk.length;
      dFoot.innerHTML = '<span class="hint">' + (left ? "🛡️ Backups left: <b>" + left + "</b>. Tap a box." : "Backups placed. Tap one to move it, or go.") + '</span><span class="score">' + dtot + " / " + DMAX + '</span><button class="btn small" type="button" id="dm-go"' + (left ? " disabled" : "") + ">Pull the plugs 🔌</button>";
    }
    function dShow() { var r = DR[di]; dBk = []; dMode = "place"; $("#dm-round").textContent = (di + 1) + " of " + DR.length; $("#dm-q").innerHTML = "<b>" + esc(r.title) + "</b> " + esc(r.q); dDraw(); dHint(); }
    function dNextOutage() {
      var r = DR[di], ids = dIds(r); if (dStep >= ids.length) { dEnd(); return; }
      var h = ids[dStep], safe = dBk.indexOf(h) >= 0, up = dUp(r, h, dBk), n = r.rows[0].length; dDraw(dDown(r, h, dBk), h);
      dFoot.innerHTML = '<span class="hint">🔌 <b>' + esc(r.boxes[h].t) + "</b> " + (safe ? "fails. The backup takes over." : "fails.") + " " + (up === n ? "All " + n + " services still up." : up + " of " + n + " services still up.") + '</span><span class="score">' + (dStep + 1) + " of " + ids.length + '</span><button class="btn small ghost" type="button" id="dm-skip">Skip to the score</button>';
      dStep++; dTimer = setTimeout(dNextOutage, 1300);
    }
    function dEnd() {
      clearTimeout(dTimer); dMode = "end";
      var r = DR[di], none = dKept(r, []), you = dKept(r, dBk), best = dBest(r), all = dIds(r).length * r.rows[0].length, pts = Math.round(100 * Math.max(0, (you - none) / (best.k - none))); dtot += pts;
      var worst = dIds(r).map(function (h) { return [h, dUp(r, h, dBk)]; }).sort(function (a, b) { return a[1] - b[1]; })[0]; dDraw(dDown(r, worst[0], dBk), worst[0]);
      dFoot.innerHTML = '<div class="verdict"><b>' + (pts === 100 ? "Rock solid! 🧱" : pts >= 60 ? "Wobbly, but standing. 🍮" : "Timber! 🌲") + " +" + pts + "</b>You kept " + you + " of " + all + " services running across " + dIds(r).length + " outages. With no backups it would be " + none + '; the best possible is ' + best.k + '.<ul class="flags"><li>' + (pts === 100 ? "You found " + (best.sets.length > 1 ? "one of the best plans" : "the best plan") + ": " + esc(dNames(r, dBk)) : "Best plan: " + esc(dNames(r, best.sets[0]))) + "</li><li>" + (worst[1] === r.rows[0].length ? "No single outage touches your customers" : "Your worst day: " + esc(r.boxes[worst[0]].t) + " fails and " + (worst[1] ? "only " + worst[1] + " of " + r.rows[0].length + " services survive" : "everything stops") + " (shown above)") + "</li></ul>" + esc(r.why) + '</div><span class="score">' + dtot + " / " + DMAX + '</span><button class="btn small" type="button" id="dm-next">' + (di === DR.length - 1 ? "See my score" : "Next bank →") + "</button>";
      if (pts === 100) party();
    }
    dMap.addEventListener("click", function (e) {
      var b = e.target.closest(".dm-n"); if (!b || dMode !== "place" || b.disabled) return;
      var id = b.dataset.id, k = dBk.indexOf(id); if (k >= 0) dBk.splice(k, 1); else { if (dBk.length >= DR[di].backups) dBk.shift(); dBk.push(id); }
      dDraw(); dHint(); var f = dMap.querySelector('[data-id="' + id + '"]'); if (f) f.focus({ preventScroll: true });
    });
    dFoot.addEventListener("click", function (e) {
      if (e.target.id === "dm-go") { dMode = "run"; dStep = 0; dNextOutage(); }
      else if (e.target.id === "dm-skip") dEnd();
      else if (e.target.id === "dm-next") {
        if (di < DR.length - 1) { di++; dShow(); dmg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("domino-day", dtot / DMAX * 100); dMode = "over";
        $("#dm-q").innerHTML = "<b>Your result</b>"; dMap.innerHTML = "";
        dFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + dtot + " / " + DMAX + "</div><p>" + (dtot === DMAX ? "Nothing gets past you, and nothing falls past you. 🏆" : dtot >= 200 ? "Steady hands. You can smell a single point of failure." : "The dominoes won. They usually do the first time.") + '</p><p>Golden rule: don\'t ask "is this supplier big?" Ask "if it stops, what else stops?" And check whether your backup leans on the same box as the thing it backs up.</p></div><span class="btns"><button class="btn small ghost" type="button" id="dm-again">Play again</button></span>';
        if (dtot === DMAX) party();
      } else if (e.target.id === "dm-again") { di = 0; dtot = 0; dShow(); }
    });
    if (window.ResizeObserver) new ResizeObserver(function () { if (dMap.children.length && dMode === "place") dLines(); else if (dMode === "end") { var d = {}; Array.prototype.forEach.call(dMap.querySelectorAll(".dn"), function (b) { d[b.dataset.id] = 1; }); dLines(d); } }).observe(dMap);
    dShow();
    window.__dm = { rounds: DR, kept: dKept, best: dBest, ids: dIds, down: dDown };
  }
  /* ---------------- Analytics Lab: stop the test (peeking at an A/B test) ---------------- */
  var abg = $("#abtest-game");
  if (abg) {
    var AB = JSON.parse($("#abtest-data").textContent), AR = AB.rounds, ADAYS = AB.days, AN = AB.n, ai = 0, atot = 0, AMAX = AR.length * 100, aDay = 0, aTimer = null, aData = [], aMode = "ready";
    var aPlot = $("#ab-plot"), aFoot = $("#ab-foot"), aBoard = $("#ab-board"), ACALL = { A: "A is better", B: "B is better", same: "No real difference" };
    function aPhi(z) { var t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), q = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; }
    function aSim(r) { // the same visitors for everyone: A's 400, then B's 400, each day
      var g = rng(r.seed), ca = 0, cb = 0, out = [];
      for (var d = 1; d <= ADAYS; d++) {
        for (var i = 0; i < AN; i++) if (g() < r.a) ca++;
        for (i = 0; i < AN; i++) if (g() < r.b) cb++;
        var N = AN * d, pa = ca / N, pb = cb / N, pp = (ca + cb) / (2 * N), se = Math.sqrt(pp * (1 - pp) * 2 / N), z = se ? (pb - pa) / se : 0;
        out.push({ d: d, pa: pa, pb: pb, ea: 1.96 * Math.sqrt(pa * (1 - pa) / N), eb: 1.96 * Math.sqrt(pb * (1 - pb) / N), p: 2 * (1 - aPhi(Math.abs(z))) });
      }
      return out;
    }
    function aPct(v) { return (v * 100).toFixed(1) + "%"; }
    function aLuck(p) { return p < 0.001 ? "under 0.1%" : p < 0.01 ? (p * 100).toFixed(1) + "%" : Math.round(p * 100) + "%"; }
    function aDraw(upto, reveal) {
      var r = AR[ai], W = 340, H = 220, L = 40, Rr = 8, T = 10, B = 24, lo = 1, hi = 0;
      aData.forEach(function (o) { lo = Math.min(lo, o.pa - o.ea, o.pb - o.eb); hi = Math.max(hi, o.pa + o.ea, o.pb + o.eb); });
      lo = Math.max(0, Math.min(lo, r.a, r.b) - 0.005); hi = Math.max(hi, r.a, r.b) + 0.005;
      var X = function (d) { return L + d / ADAYS * (W - L - Rr); }, Y = function (v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); };
      var h = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Running results for A and B up to day ' + upto + '">', step = hi - lo > 0.08 ? 0.02 : 0.01;
      for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) h += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="ab-grid"/><text x="' + (L - 4) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + Math.round(v * 100) + "%</text>";
      [0, 7, 14, 21, 28].forEach(function (d) { h += '<text x="' + X(d).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (d === ADAYS ? "end" : "middle") + '">' + (d ? "day " + d : "0") + "</text>"; });
      var seen = aData.slice(0, upto);
      ["a", "b"].forEach(function (k) {
        if (!seen.length) return;
        var up = seen.map(function (o) { return X(o.d).toFixed(1) + " " + Y(o["p" + k] + o["e" + k]).toFixed(1); }), dn = seen.slice().reverse().map(function (o) { return X(o.d).toFixed(1) + " " + Y(o["p" + k] - o["e" + k]).toFixed(1); });
        h += '<path d="M' + up.join("L") + "L" + dn.join("L") + 'Z" class="ab-band ' + k + '"/>';
        h += '<path d="M' + seen.map(function (o) { return X(o.d).toFixed(1) + " " + Y(o["p" + k]).toFixed(1); }).join("L") + '" class="ab-line ' + k + '"/>';
        var e = seen[seen.length - 1]; h += '<circle cx="' + X(e.d).toFixed(1) + '" cy="' + Y(e["p" + k]).toFixed(1) + '" r="3.5" class="ab-dot ' + k + '"/>';
      });
      if (reveal) ["a", "b"].forEach(function (k) { var y = Y(r[k]); h += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="ab-true ' + k + '"/><text x="' + (W - Rr - 2) + '" y="' + (y + (k === "a" ? (r.a >= r.b ? -4 : 11) : (r.b > r.a ? -4 : 11))).toFixed(1) + '" text-anchor="end" class="ab-tt ' + k + '">' + (r.a === r.b ? "true A and B" : "true " + k.toUpperCase()) + " " + aPct(r[k]) + "</text>"; });
      aPlot.innerHTML = h + "</svg>";
      var o = aData[upto - 1];
      aBoard.innerHTML = o ? '<span><b>Day ' + upto + "</b> of " + ADAYS + '</span><span class="a">A ' + aPct(o.pa) + '</span><span class="b">B ' + aPct(o.pb) + "</span><span>" + (Math.abs(o.pb - o.pa) < 0.0005 ? "level" : (o.pb > o.pa ? "B" : "A") + " ahead by " + (Math.abs(o.pb - o.pa) * 100).toFixed(1) + " pts") + '</span><span class="luck' + (o.p < 0.05 ? " hot" : "") + '">Chance it\'s just luck: <b>' + aLuck(o.p) + "</b></span>"
        : '<span><b>Day 0</b> of ' + ADAYS + '</span><span class="a">A</span><span class="b">B</span><span>' + AN + " people each a day</span>";
    }
    function aFootRun() { aFoot.innerHTML = '<span class="hint">Results are coming in…</span><span class="score">' + atot + " / " + AMAX + '</span><button class="btn small" type="button" id="ab-stop">✋ Stop and call it</button>'; }
    function aFootCall(end) {
      aFoot.innerHTML = '<span class="hint">' + (end ? "Four weeks are up. Your call:" : "Paused on day " + aDay + ". Your call:") + '</span><span class="ab-calls">' + Object.keys(ACALL).map(function (c) { return '<button class="btn small ghost" type="button" data-call="' + c + '">' + ACALL[c] + "</button>"; }).join("") + "</span>" + (end ? "" : '<button class="btn small ghost" type="button" id="ab-go">Keep running ▶</button>');
    }
    function aTick() { aDay++; aDraw(aDay); if (aDay >= ADAYS) { clearInterval(aTimer); aMode = "call"; aFootCall(true); } }
    function aRun() { aMode = "run"; aFootRun(); clearInterval(aTimer); aTimer = setInterval(aTick, 380); }
    function aShow() {
      var r = AR[ai]; aData = aSim(r); aDay = 0; aMode = "ready"; clearInterval(aTimer);
      $("#ab-round").textContent = (ai + 1) + " of " + AR.length; $("#ab-q").innerHTML = "<b>" + esc(r.title) + "</b> " + esc(r.q);
      aDraw(0); aFoot.innerHTML = '<span class="hint">Run for up to ' + ADAYS + ' days. Stop whenever you\'re sure.</span><span class="score">' + atot + " / " + AMAX + '</span><button class="btn small" type="button" id="ab-go">Start the test ▶</button>';
    }
    function aPoints(r, call, day) { return call === r.truth ? 60 + Math.round(40 * (ADAYS - day) / (ADAYS - 1)) : 0; }
    function aCall(call) {
      var r = AR[ai], day = aDay, pts = aPoints(r, call, day), o = aData[day - 1], full = aData[ADAYS - 1]; atot += pts; aMode = "done";
      aDraw(ADAYS, true);
      aFoot.innerHTML = '<div class="verdict"><b>' + (pts >= 85 ? "Sharp and right! 🎯" : pts ? "Right call. ✅" : "Fooled by luck. 🎲") + " +" + pts + "</b>You called \u201c" + esc(ACALL[call]) + "\u201d on day " + day + (o.p < 0.05 ? ", when the dashboard said only " + aLuck(o.p) + " chance of luck" : "") + ". The truth: " + esc(r.truth === "same" ? "no real difference" : ACALL[r.truth]) + '.<ul class="flags"><li>True rates: A ' + aPct(r.a) + ", B " + aPct(r.b) + "</li><li>After all " + ADAYS + " days: A " + aPct(full.pa) + ", B " + aPct(full.pb) + " (chart above)</li></ul>" + esc(r.why) + '</div><span class="score">' + atot + " / " + AMAX + '</span><button class="btn small" type="button" id="ab-next">' + (ai === AR.length - 1 ? "See my score" : "Next test →") + "</button>";
      if (pts >= 85) party();
    }
    aFoot.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.id === "ab-go") aRun();
      else if (b.id === "ab-stop" && aMode === "run") { clearInterval(aTimer); if (aDay < 1) aTick(); aMode = "call"; aFootCall(aDay >= ADAYS); }
      else if (b.dataset.call && aMode === "call") aCall(b.dataset.call);
      else if (b.id === "ab-next") {
        if (ai < AR.length - 1) { ai++; aShow(); abg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("stop-the-test", atot / AMAX * 100); aMode = "over";
        $("#ab-q").innerHTML = "<b>Your result</b>"; aPlot.innerHTML = ""; aBoard.innerHTML = "";
        aFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + atot + " / " + AMAX + "</div><p>" + (atot >= 230 ? "Patient where it mattered, quick where it didn't. Head of experiments. 🏆" : atot >= 150 ? "Good instincts. Luck got a word in once." : "The coin tosses won this time. They fool most people.") + '</p><p>Golden rule: decide how long the test runs, and how big a difference matters, before it starts. Then don\'t stop just because the luck number dipped under 5% on a Tuesday.</p></div><span class="btns"><button class="btn small ghost" type="button" id="ab-again">Play again</button></span>';
        if (atot >= 230) party();
      } else if (b.id === "ab-again") { ai = 0; atot = 0; aShow(); }
    });
    aShow();
    window.__ab = { rounds: AR, sim: aSim, points: aPoints, days: ADAYS };
  }

  /* ---------------- Data Lab: join the tables (rows multiply, rows vanish) ---------------- */
  var jg = $("#join-game");
  if (jg) {
    var J = JSON.parse($("#join-data").textContent), JT = J.tables, JR = J.rounds, ji = 0, jtot = 0, JMAX = JR.length * 100, jDone = false;
    var jSrc = $("#jn-src"), jOut = $("#jn-out"), jFoot = $("#jn-foot");
    function jJoin(r) { // one row per matching pair; a left join also keeps left rows with no match
      var A = JT[r.left[0]], B = JT[r.right[0]], ka = A.cols.indexOf(r.left[1]), kb = B.cols.indexOf(r.right[1]), out = [];
      A.rows.forEach(function (ra, i) {
        var m = 0;
        B.rows.forEach(function (rb, j) { if (ra[ka] === rb[kb]) { out.push({ a: i, b: j, key: ra[ka] }); m++; } });
        if (!m && r.how === "left") out.push({ a: i, b: null, key: ra[ka] });
      });
      return out;
    }
    function jCols(r) { var A = JT[r.left[0]], B = JT[r.right[0]], kb = B.cols.indexOf(r.right[1]); return A.cols.map(function (c, i) { return ["a", i, c]; }).concat(B.cols.map(function (c, i) { return ["b", i, c]; }).filter(function (c) { return c[1] !== kb; })); }
    function jCell(r, row, c) { var t = c[0] === "a" ? JT[r.left[0]].rows[row.a] : row.b == null ? null : JT[r.right[0]].rows[row.b]; return t ? t[c[1]] : null; }
    function jAnswer(r) {
      var out = jJoin(r); if (r.ask.type === "rows") return out.length;
      var cols = jCols(r), ci = cols.filter(function (c) { return c[2] === r.ask.col; })[0], wi = r.ask.where && cols.filter(function (c) { return c[2] === r.ask.where[0]; })[0];
      return out.reduce(function (s, row) { if (wi && jCell(r, row, wi) !== r.ask.where[1]) return s; var v = jCell(r, row, ci); return s + (typeof v === "number" ? v : 0); }, 0);
    }
    function jFmt(r, v) { return r.money ? Number(v).toLocaleString("en-GB") : String(v); }
    function jKeys(r) { var ks = [], A = JT[r.left[0]], ka = A.cols.indexOf(r.left[1]); A.rows.forEach(function (x) { if (ks.indexOf(x[ka]) < 0) ks.push(x[ka]); }); return ks; }
    function jTable(name, keyCol, r, used, cap) {
      var t = JT[name], k = t.cols.indexOf(keyCol), ks = jKeys(r);
      return '<div class="jn-t"><span class="mono">' + esc(cap) + '</span><table><tr>' + t.cols.map(function (c) { return "<th" + (c === keyCol ? ' class="key"' : "") + ">" + esc(c) + "</th>"; }).join("") + "</tr>" +
        t.rows.map(function (x, i) { var ki = ks.indexOf(x[k]); return '<tr class="' + (jDone && !used[i] ? "gone" : "") + '">' + x.map(function (v, j) { return "<td" + (j === k ? ' class="key k' + (ki < 0 ? "x" : ki) + '"' : "") + ">" + esc(typeof v === "number" ? v.toLocaleString("en-GB") : v) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
    }
    function jDraw() {
      var r = JR[ji], out = jJoin(r), ua = {}, ub = {}; out.forEach(function (o) { ua[o.a] = 1; if (o.b != null) ub[o.b] = 1; });
      jSrc.innerHTML = jTable(r.left[0], r.left[1], r, ua, r.left[0].replace(/2$/, "") + " · key: " + r.left[1]) + '<span class="jn-op" aria-hidden="true">' + (r.how === "left" ? "⟕" : "⋈") + "</span>" + jTable(r.right[0], r.right[1], r, ub, r.right[0] + " · key: " + r.right[1]);
      if (!jDone) { jOut.innerHTML = ""; return; }
      var cols = jCols(r), ks = jKeys(r), wi = r.ask.where && cols.filter(function (c) { return c[2] === r.ask.where[0]; })[0], si = r.ask.col && cols.filter(function (c) { return c[2] === r.ask.col; })[0];
      jOut.innerHTML = '<span class="mono">The result: ' + out.length + " row" + (out.length === 1 ? "" : "s") + '</span><div class="jn-wrap"><table><tr>' + cols.map(function (c) { return "<th" + (c === si ? ' class="sum"' : "") + ">" + esc(c[2]) + "</th>"; }).join("") + "</tr>" +
        out.map(function (o, n) { var hit = !wi || jCell(r, o, wi) === r.ask.where[1]; return '<tr style="animation-delay:' + (n * 120) + 'ms" class="' + (wi && !hit ? "dim" : "") + '">' + cols.map(function (c, ci) { var v = jCell(r, o, c); return "<td" + (ci === 0 ? ' class="key k' + ks.indexOf(o.key) + '"' : c === si && hit ? ' class="sum"' : "") + ">" + (v == null ? '<i class="jn-null">empty</i>' : esc(typeof v === "number" ? v.toLocaleString("en-GB") : v)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
    }
    function jShow() {
      var r = JR[ji]; jDone = false;
      $("#jn-round").textContent = (ji + 1) + " of " + JR.length; $("#jn-q").innerHTML = "<b>" + esc(r.title) + "</b> " + esc(r.q);
      jDraw();
      jFoot.innerHTML = '<span class="jn-opts">' + r.options.map(function (v) { return '<button class="btn small ghost" type="button" data-v="' + v + '">' + jFmt(r, v) + "</button>"; }).join("") + '</span><span class="score">' + jtot + " / " + JMAX + "</span>";
    }
    function jPick(v) {
      var r = JR[ji], ans = jAnswer(r), ok = v === ans, pts = ok ? 100 : 0; jtot += pts; jDone = true; jDraw();
      jFoot.innerHTML = '<span class="jn-opts">' + r.options.map(function (o) { return '<button class="btn small ghost' + (o === ans ? " right" : o === v ? " wrong" : "") + '" type="button" disabled>' + jFmt(r, o) + (o === ans ? " ✓" : o === v ? " ✕" : "") + "</button>"; }).join("") + '</span><div class="verdict"><b>' + (ok ? (["Clean join! 🧩", "Spot on. 🎯", "Nothing gets doubled past you. 🔍", "Key master! 🗝️"][ji % 4]) : "The rows got you. 🌀") + " +" + pts + "</b>" + esc(r.why) + '</div><span class="score">' + jtot + " / " + JMAX + '</span><button class="btn small" type="button" id="jn-next">' + (ji === JR.length - 1 ? "See my score" : "Next join →") + "</button>";
      if (ok && ji === JR.length - 1 && jtot === JMAX) party();
    }
    jFoot.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.disabled) return;
      if (b.dataset.v != null && !jDone) jPick(Number(b.dataset.v));
      else if (b.id === "jn-next") {
        if (ji < JR.length - 1) { ji++; jShow(); jg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("join-the-tables", jtot / JMAX * 100);
        $("#jn-q").innerHTML = "<b>Your result</b>"; jSrc.innerHTML = ""; jOut.innerHTML = "";
        jFoot.innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + jtot + " / " + JMAX + "</div><p>" + (jtot === JMAX ? "Four for four. Your reports add up. 🏆" : jtot >= 200 ? "Good counting. One join slipped through." : "Joins are sneaky. That's why totals get checked.") + '</p><p>Golden rule: before you join, check the key is unique on the side you think it is. After you join, check the row count and one total against the source.</p></div><span class="btns"><button class="btn small ghost" type="button" id="jn-again">Play again</button></span>';
      } else if (b.id === "jn-again") { ji = 0; jtot = 0; jShow(); }
    });
    jShow();
    window.__jn = { rounds: JR, tables: JT, join: jJoin, answer: jAnswer };
  }
  /* ---------------- AI Lab: should the agent do it? ---------------- */
  var acg = $("#agentcall-game");
  if (acg) {
    var AC = JSON.parse($("#agentcall-data").textContent), ai = 0, atot = 0, AMAX = AC.rounds.length * 100, alock = false;
    var LAB_AC = { act: "Let it act", human: "Ask a human first", block: "Block it" };
    function acShow() {
      var r = AC.rounds[ai]; alock = false;
      $("#ac-round").textContent = (ai + 1) + " of " + AC.rounds.length;
      $("#ac-card").innerHTML = '<span class="mono ac-who">' + esc(r.agent) + '</span><p class="ac-wants"><b>Wants to:</b> ' + esc(r.wants) + '</p><p class="ac-ctx">' + esc(r.context) + "</p>";
      $("#ac-opts").innerHTML = AC.options.map(function (o) { return '<button type="button" class="btn small ghost ac-o ac-' + o.k + '" data-k="' + o.k + '">' + esc(o.t) + "</button>"; }).join("");
      $("#ac-foot").innerHTML = '<span class="hint">Reversible? Who does it affect? Where did the instruction come from?</span><span class="score">' + atot + " / " + AMAX + "</span>";
    }
    $("#ac-opts").addEventListener("click", function (e) {
      var b = e.target.closest(".ac-o"); if (!b || alock) return; alock = true;
      var r = AC.rounds[ai], right = b.dataset.k === r.a, pts = right ? 100 : 0; atot += pts;
      Array.prototype.forEach.call($("#ac-opts").children, function (x) { x.disabled = true; if (x.dataset.k === r.a) x.classList.add("cl-right"); });
      if (!right) b.classList.add("cl-wrong");
      $("#ac-foot").innerHTML = '<div class="verdict"><b>' + (right ? "Right call. ✅" : "The rulebook says: " + esc(LAB_AC[r.a]) + ". 🤔") + " +" + pts + "</b>" + esc(r.why) + '</div><span class="score">' + atot + " / " + AMAX + '</span><button class="btn small" type="button" id="ac-next">' + (ai === AC.rounds.length - 1 ? "See my score" : "Next →") + "</button>";
      if (right) party();
    });
    $("#ac-foot").addEventListener("click", function (e) {
      if (e.target.id === "ac-next") {
        if (ai < AC.rounds.length - 1) { ai++; acShow(); acg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("should-the-agent", atot / AMAX * 100);
        $("#ac-card").innerHTML = ""; $("#ac-opts").innerHTML = "";
        $("#ac-foot").innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + atot + " / " + AMAX + "</div><p>" + (atot >= 700 ? "You could write the bank's AI agent policy. 🏆" : atot >= 500 ? "Good judgement. The edge cases are where policies earn their keep." : "These calls are hard, which is why every firm needs written rules for its agents.") +
          "</p><p>Golden rule: let agents do what is reversible, internal or protective; make them ask before moving money, lending or deciding about a person; and block anything that comes from an instruction hidden in data or an unverified channel.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"ac-again\">Play again</button></span>";
        if (atot >= 700) party();
      } else if (e.target.id === "ac-again") { ai = 0; atot = 0; acShow(); }
    });
    acShow();
  }

  /* ---------------- AI Lab: catch the rogue agent ---------------- */
  var rgg = $("#rogue-game");
  if (rgg) {
    var RG = JSON.parse($("#rogue-data").textContent).rounds, ri = 0, rtot = 0, RMAX = RG.length * 100, tries = 0, rdone = false;
    function rgShow() {
      var r = RG[ri]; tries = 0; rdone = false;
      $("#rg-round").textContent = "Log " + (ri + 1) + " of " + RG.length;
      $("#rg-task").innerHTML = "<b>The job:</b> " + esc(r.task) + " Tap the step where it goes wrong.";
      $("#rg-log").innerHTML = r.steps.map(function (st, i) { return '<li><button type="button" class="rg-s" data-i="' + i + '"><span class="mono">' + (i + 1) + "</span>" + esc(st) + "</button></li>"; }).join("");
      $("#rg-foot").innerHTML = '<span class="hint">First try: 100 points. Second try: 50.</span><span class="score">' + rtot + " / " + RMAX + "</span>";
    }
    $("#rg-log").addEventListener("click", function (e) {
      var b = e.target.closest(".rg-s"); if (!b || rdone || b.disabled) return;
      var r = RG[ri], i = +b.dataset.i; tries++;
      if (i === r.bad) {
        rdone = true; var pts = tries === 1 ? 100 : tries === 2 ? 50 : 0; rtot += pts; b.classList.add("rg-bad");
        Array.prototype.forEach.call(document.querySelectorAll("#rg-log .rg-s"), function (x) { x.disabled = true; });
        $("#rg-foot").innerHTML = '<div class="verdict"><b>Caught it: ' + esc(r.kind) + ". " + (pts ? "+" + pts : "") + "</b>" + esc(r.why) + '</div><span class="score">' + rtot + " / " + RMAX + '</span><button class="btn small" type="button" id="rg-next">' + (ri === RG.length - 1 ? "See my score" : "Next log →") + "</button>";
        if (pts === 100) party();
      } else {
        b.classList.add("rg-ok"); b.disabled = true;
        $("#rg-foot").querySelector(".hint").textContent = tries === 1 ? "That step is fine. Try again for 50 points." : "Also fine. Keep looking.";
      }
    });
    $("#rg-foot").addEventListener("click", function (e) {
      if (e.target.id === "rg-next") {
        if (ri < RG.length - 1) { ri++; rgShow(); rgg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("catch-the-rogue-agent", rtot / RMAX * 100);
        $("#rg-task").textContent = "Your result"; $("#rg-log").innerHTML = "";
        $("#rg-foot").innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + rtot + " / " + RMAX + "</div><p>" + (rtot >= 450 ? "Sharp-eyed agent auditor. 🏆" : rtot >= 300 ? "Good catches. Agent logs reward slow reading." : "Rogue steps look reasonable at a glance, which is exactly why agents need audit trails and checks.") +
          "</p><p>Golden rule: an AI agent's log is its audit trail. Check that every action was asked for, every number traces to data, nothing private leaves, and a \"no\" from a guardrail is never routed around.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"rg-again\">Play again</button></span>";
        if (rtot >= 450) party();
      } else if (e.target.id === "rg-again") { ri = 0; rtot = 0; rgShow(); }
    });
    rgShow();
  }
  /* ---------------- AI Lab: explain the no (reason codes from a scorecard's contributions) ---------------- */
  var exg = $("#explain-game");
  if (exg) {
    var EX = JSON.parse($("#explain-data").textContent), ER = EX.rounds, ei = 0, etot = 0, EMAX = ER.length * 100, elock = false;
    function exScore(r) { return EX.start + r.factors.reduce(function (a, f) { return a + f.p; }, 0); }
    function exActual(r) { return r.actual != null ? r.actual : exScore(r); }
    function exPlot(r, reveal) {
      var tot = EX.start, steps = r.factors.map(function (f) { var a = tot; tot += f.p; return { f: f, a: a, b: tot }; }), sum = tot, act = exActual(r);
      var vals = [EX.start, EX.cut, sum, act].concat(steps.map(function (x) { return x.b; }));
      var lo = Math.floor((Math.min.apply(null, vals) - 8) / 20) * 20, hi = Math.ceil((Math.max.apply(null, vals) + 8) / 20) * 20;
      var W = 340, L = 8, Rr = 8, rowH = 30, Tp = 18, n = steps.length + 2 + (act !== sum ? 1 : 0), H = Tp + n * rowH + 8;
      var X = function (v) { return L + (v - lo) / (hi - lo) * (W - L - Rr); };
      var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Start ' + EX.start + ", " + steps.map(function (x) { return x.f.t + " " + (x.f.p > 0 ? "+" : "") + x.f.p; }).join(", ") + ", score " + sum + (act !== sum ? ", actual score " + act : "") + ", cut-off " + EX.cut + '">';
      for (var v = lo; v <= hi; v += 20) svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (Tp - 4) + '" y2="' + (H - 6) + '" class="ex-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (Tp - 7) + '" text-anchor="middle">' + v + "</text>";
      var y = Tp;
      function row(label, x0, x1, cls, val, dot) { // a score is a marker at its value; a reason is a bar from the running total
        var a = Math.min(x0, x1), w = Math.max(2, Math.abs(x1 - x0));
        svg += '<text x="' + L + '" y="' + (y + 10) + '" class="ex-l">' + esc(label) + "</text>" + (dot ? '<rect x="' + (X(x1) - 3).toFixed(1) + '" y="' + (y + 12) + '" width="6" height="15" rx="2" class="' + cls + '"/>' : '<rect x="' + X(a).toFixed(1) + '" y="' + (y + 14) + '" width="' + (X(a + w) - X(a)).toFixed(1) + '" height="11" rx="3" class="' + cls + '"/>');
        svg += '<text x="' + (X(Math.max(x0, x1)) + 4).toFixed(1) + '" y="' + (y + 24) + '" class="ex-v">' + val + "</text>";
        y += rowH;
      }
      row("Starting score", lo, EX.start, "ex-base", EX.start, true);
      steps.forEach(function (x) { row(x.f.t, x.a, x.b, x.f.p < 0 ? "ex-neg" : "ex-pos", (x.f.p > 0 ? "+" : "−") + Math.abs(x.f.p)); });
      row(act !== sum ? "What these reasons add up to" : "Final score", lo, sum, sum >= EX.cut ? "ex-yes" : "ex-no", sum, true);
      if (act !== sum) row("The score the model actually gave", lo, act, "ex-no ex-act", act, true);
      svg += '<line x1="' + X(EX.cut).toFixed(1) + '" x2="' + X(EX.cut).toFixed(1) + '" y1="' + (Tp - 2) + '" y2="' + (H - 4) + '" class="ex-cut"/>';
      $("#ex-plot").innerHTML = svg + '</svg><p class="ex-key"><span class="ex-cutk"></span>cut-off ' + EX.cut + ": below it, the answer is no</p>";
    }
    function exShow() {
      var r = ER[ei]; elock = false;
      $("#ex-round").textContent = (ei + 1) + " of " + ER.length;
      $("#ex-q").innerHTML = '<span class="mono ex-who">' + esc(r.who) + "</span> " + esc(r.q);
      exPlot(r);
      $("#ex-opts").innerHTML = r.options.map(function (o, i) { return '<button type="button" class="btn small ghost ex-o" data-i="' + i + '">' + esc(o.t) + (o.d != null ? ' <b class="ex-d">+' + o.d + "</b>" : "") + "</button>"; }).join("");
      $("#ex-foot").innerHTML = '<span class="hint">' + (r.options_note ? esc(r.options_note) + " are shown on each choice." : "The longest bar to the left is usually the reason. Usually.") + '</span><span class="score">' + etot + " / " + EMAX + "</span>";
    }
    $("#ex-opts").addEventListener("click", function (e) {
      var b = e.target.closest(".ex-o"); if (!b || elock) return; elock = true;
      var r = ER[ei], i = +b.dataset.i, ok = i === r.a, pts = ok ? 100 : 0; etot += pts;
      Array.prototype.forEach.call($("#ex-opts").children, function (x) { x.disabled = true; if (+x.dataset.i === r.a) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      $("#ex-foot").innerHTML = '<div class="verdict"><b>' + (ok ? ["Clear and true. ✉️", "That closes the gap. 🎯", "Good stop. 🛑", "Specific wins. ✅", "Caught it. 🔍"][ei % 5] : "Not quite. 🤔") + " +" + pts + "</b>" + esc(r.why) + '</div><span class="score">' + etot + " / " + EMAX + '</span><button class="btn small" type="button" id="ex-next">' + (ei === ER.length - 1 ? "See my score" : "Next applicant →") + "</button>";
      if (ok && ei === ER.length - 1 && etot === EMAX) party();
    });
    $("#ex-foot").addEventListener("click", function (e) {
      if (e.target.id === "ex-next") {
        if (ei < ER.length - 1) { ei++; exShow(); exg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("explain-the-no", etot / EMAX * 100);
        $("#ex-q").innerHTML = "<b>Your result</b>"; $("#ex-plot").innerHTML = ""; $("#ex-opts").innerHTML = "";
        $("#ex-foot").innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + etot + " / " + EMAX + "</div><p>" + (etot === EMAX ? "Five for five. You could sign off the bank's decline letters. 🏆" : etot >= 300 ? "Good calls. The traps are where explanations earn their keep." : "Explaining a model is harder than building one. That's why it gets checked.") +
          "</p><p>Golden rule: tell people the real, specific reason and what would change it. If the biggest reason is something they can't change and that stands in for who they are, or the reasons don't add up to the decision, fix the model before anyone gets a letter.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"ex-again\">Play again</button></span>";
        if (etot === EMAX) party();
      } else if (e.target.id === "ex-again") { ei = 0; etot = 0; exShow(); }
    });
    exShow();
    window.__ex = { rounds: ER, score: exScore, actual: exActual, start: EX.start, cut: EX.cut };
  }

  /* ---------------- Risk Lab: underwater? (loan against what a forced sale brings in) ---------------- */
  var uwg = $("#underwater-game");
  if (uwg) {
    var UW = JSON.parse($("#underwater-data").textContent), UR = UW.rounds, ui = 0, utot = 0, UMAX = 0, uDone = false, uSel = {};
    UR.forEach(function (r) { UMAX += r.homes.length; });
    function uwSale(r, h) { return h.v * (1 - r.fall) * (1 - UW.cost); }
    function uwCover(h) { return (h.ins || 0) * h.l; }
    function uwLoss(r, h) { return Math.max(0, h.l - uwSale(r, h) - uwCover(h)); }
    function k1(v) { return (Math.round(v * 10) / 10).toLocaleString("en-GB"); }
    function uwHomes() {
      var r = UR[ui];
      $("#uw-homes").innerHTML = r.homes.map(function (h, i) {
        var cls = "uw-h" + (uSel[i] ? " on" : ""), mark = "";
        if (uDone) { var under = uwLoss(r, h) > 0; cls += (!!uSel[i] === under ? " ok" : " miss") + (under ? " under" : ""); mark = '<span class="uw-m"><span class="' + (under ? "uw-l" : "uw-c") + '">' + (under ? "loses " + k1(uwLoss(r, h)) : "covered") + "</span>" + (!!uSel[i] === under ? ' <span class="uw-t">✓</span>' : ' <span class="uw-x">✕ ' + (under ? "missed" : "it's fine") + "</span>") + "</span>"; }
        return '<button type="button" class="' + cls + '" data-i="' + i + '" aria-pressed="' + (uSel[i] ? "true" : "false") + '"' + (uDone ? " disabled" : "") + '><span class="uw-e" aria-hidden="true">' + h.e + '</span><span class="uw-n">' + esc(h.n) + (h.ins ? " 🛡️" : "") + '</span><span class="uw-f">worth ' + h.v + " · loan " + h.l + "</span>" + mark + "</button>";
      }).join("");
    }
    function uwPlot() {
      var r = UR[ui]; if (!uDone) { $("#uw-plot").innerHTML = ""; return; }
      var W = 340, L = 8, Rr = 44, rowH = 30, Tp = 16, H = Tp + r.homes.length * rowH + 20;
      var mx = Math.max.apply(null, r.homes.map(function (h) { return Math.max(h.l, uwSale(r, h) + uwCover(h)); })), top = Math.ceil(mx / 100) * 100;
      var X = function (v) { return L + v / top * (W - L - Rr); };
      var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + r.homes.map(function (h) { return h.n + ": sale " + k1(uwSale(r, h)) + (h.ins ? " plus cover " + k1(uwCover(h)) : "") + " against loan " + h.l; }).join("; ") + '">';
      for (var v = 0; v <= top; v += top > 600 ? 200 : 100) svg += '<line x1="' + X(v).toFixed(1) + '" x2="' + X(v).toFixed(1) + '" y1="' + (Tp - 4) + '" y2="' + (H - 16) + '" class="ex-grid"/><text x="' + X(v).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + v + "</text>";
      r.homes.forEach(function (h, i) {
        var y = Tp + i * rowH, s = uwSale(r, h), c = uwCover(h), loss = uwLoss(r, h);
        svg += '<text x="' + L + '" y="' + (y + 8) + '" class="ex-l">' + h.e + " " + esc(h.n) + "</text>";
        svg += '<rect x="' + X(0) + '" y="' + (y + 12) + '" width="' + (X(s) - X(0)).toFixed(1) + '" height="11" rx="2" class="uw-sale"/>';
        if (c) svg += '<rect x="' + X(s).toFixed(1) + '" y="' + (y + 12) + '" width="' + (X(s + c) - X(s)).toFixed(1) + '" height="11" rx="2" class="uw-ins"/>';
        svg += '<line x1="' + X(h.l).toFixed(1) + '" x2="' + X(h.l).toFixed(1) + '" y1="' + (y + 8) + '" y2="' + (y + 27) + '" class="uw-loan' + (loss > 0 ? " under" : "") + '"/>';
        svg += '<text x="' + (Math.max(X(h.l), X(s + c)) + 4).toFixed(1) + '" y="' + (y + 22) + '" class="ex-v ' + (loss > 0 ? "uw-bad" : "uw-good") + '">' + (loss > 0 ? "−" + k1(loss) : "ok") + "</text>";
      });
      $("#uw-plot").innerHTML = svg + '</svg><p class="ex-key"><span class="uw-k1"></span>what the sale brings in <span class="uw-k2"></span>insurance <span class="uw-k3"></span>the loan</p>';
    }
    function uwShow() {
      var r = UR[ui]; uDone = false; uSel = {};
      $("#uw-round").textContent = (ui + 1) + " of " + UR.length;
      $("#uw-q").innerHTML = "<b>" + esc(r.title) + "</b> Selling costs 10%. Tap every home where the lender would lose money.";
      uwHomes(); uwPlot();
      $("#uw-foot").innerHTML = '<button class="btn small" type="button" id="uw-go">Check my picks</button><span class="score">' + utot + " / " + UMAX + "</span>";
    }
    $("#uw-homes").addEventListener("click", function (e) {
      var b = e.target.closest(".uw-h"); if (!b || uDone) return;
      var i = +b.dataset.i; uSel[i] = !uSel[i]; b.classList.toggle("on", uSel[i]); b.setAttribute("aria-pressed", uSel[i] ? "true" : "false");
    });
    $("#uw-foot").addEventListener("click", function (e) {
      var id = e.target.id;
      if (id === "uw-go" && !uDone) {
        var r = UR[ui], right = 0; uDone = true;
        r.homes.forEach(function (h, i) { if (!!uSel[i] === (uwLoss(r, h) > 0)) right++; });
        utot += right; uwHomes(); uwPlot();
        $("#uw-foot").innerHTML = '<div class="verdict"><b>' + (right === r.homes.length ? "All six right. 🏠" : right >= 4 ? right + " of 6. Close. 🧮" : right + " of 6. The sums are sneaky. 🌊") + " +" + right + "</b>" + esc(r.why) + '</div><span class="score">' + utot + " / " + UMAX + '</span><button class="btn small" type="button" id="uw-next">' + (ui === UR.length - 1 ? "See my score" : "Next round →") + "</button>";
        if (right === r.homes.length) party();
      } else if (id === "uw-next") {
        if (ui < UR.length - 1) { ui++; uwShow(); uwg.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
        done("underwater", utot / UMAX * 100);
        $("#uw-q").innerHTML = "<b>Your result</b>"; $("#uw-homes").innerHTML = ""; $("#uw-plot").innerHTML = "";
        $("#uw-foot").innerHTML = '<div class="final"><span class="mono">YOUR SCORE</span><div class="big">' + utot + " / " + UMAX + "</div><p>" + (utot === UMAX ? "Eighteen for eighteen. The mortgage desk wants you. 🏆" : utot >= 14 ? "Good eye for a cushion. One or two slipped under." : "House prices are slippery. That's why lenders stress test them.") +
          "</p><p>Golden rule: the gap between the loan and the home's value is the lender's cushion. A forced sale costs more than you think, prices can fall a quarter, and insurance only covers the share it says.</p></div><span class=\"btns\"><button class=\"btn small ghost\" type=\"button\" id=\"uw-again\">Play again</button></span>";
        if (utot === UMAX) party();
      } else if (id === "uw-again") { ui = 0; utot = 0; uwShow(); }
    });
    uwShow();
    window.__uw = { rounds: UR, loss: uwLoss, sale: uwSale };
  }
})();
