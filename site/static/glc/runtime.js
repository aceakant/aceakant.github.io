// Global Lending Command Centre: a small runtime for the page. It loads the synthetic data files, works out the
// derived tables ("calcs") for the current filters, and redraws every chart that is on screen.
(function () {
  "use strict";
  var root = document.getElementById("glc"); if (!root) return;
  var BASE = root.getAttribute("data-base") || "static/glc/data/", V = root.getAttribute("data-v") || "";
  var SOURCES = { cube: "cube2.json", channels: "channels.json", collections: "collections.json", countries: "countries2.json",
    appetite: "appetite.json", fx: "fx.json", world: "world.json", bench: "bench.json", vintage: "vintage.json", teams: "teams.json", teamnorms: "teams.json" };
  var raw = {}, status = {}, loaders = {}, calcs = {}, cache = {}, draws = {}, order = [], onDataFns = [], state = new WeakMap();
  var DEFAULTS = { region: "", product: "", segment: "", country: "", currency: "USD" }, params = Object.assign({}, DEFAULTS);
  try { var saved = JSON.parse(localStorage.getItem("glc-params") || "null"); if (saved && saved.currency) params.currency = saved.currency; } catch (e) {}
  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; runAll(); }); }
  function invalidate() { cache = {}; schedule(); }
  function calcData(id) {
    if (cache[id]) return cache[id];
    var c = calcs[id], args = [];
    for (var i = 0; i < c.inputs.length; i++) {
      var d = window.dash.data(c.inputs[i]);
      if (d.status === "error") return (cache[id] = { status: "error", data: null });
      if (d.status !== "ok") return { status: "loading", data: null };
      args.push(d.data);
    }
    try { cache[id] = { status: "ok", data: c.fn.apply(null, args) }; }
    catch (e) { console.error("calc " + id, e); cache[id] = { status: "error", data: null }; }
    return cache[id];
  }
  function hiddenUp(el) { for (var n = el; n && n !== document.body; n = n.parentElement) { if (n.hidden) return true; } return false; }
  function runAll() {
    onDataFns.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    order.forEach(function (name) { runDraw(name); });
  }
  function runDraw(name) {
    var spec = draws[name];
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(function (el) {
      var s = state.get(el) || {}; state.set(el, s);
      if (hiddenUp(el)) { if (s.mounted && spec.unmount) { try { spec.unmount(el, s.made); } catch (e) {} } s.mounted = false; return; }
      try {
        if (spec.fn) { spec.fn(el); return; }
        if (!s.mounted) { el.replaceChildren(); s.made = spec.mount ? spec.mount(el) : undefined; s.mounted = true; }
        spec.update(el, s.made);
      } catch (e) { console.error("draw " + name, e); }
    });
  }
  window.dash = {
    colors: ["var(--accent)", "var(--amber)", "#8E7CF8", "#5AA9FF", "#FF8FB1", "#4ADE9A"],
    loader: function (id, o) { loaders[id] = o; },
    calc: function (id, o) { calcs[id] = o; },
    params: function () { return params; },
    setParams: function (p) { Object.keys(p).forEach(function (k) { params[k] = p[k] == null ? "" : p[k]; });
      try { localStorage.setItem("glc-params", JSON.stringify({ currency: params.currency })); } catch (e) {} invalidate(); },
    resetParams: function () { params = Object.assign({}, DEFAULTS); invalidate(); },
    data: function (id) { if (calcs[id]) return calcData(id); var s = status[id] || "loading"; return { status: s, data: s === "ok" ? raw[id] : [] }; },
    onData: function (fn) { onDataFns.push(fn); try { fn(); } catch (e) {} },
    draw: function (name, spec) {
      if (spec === undefined) { if (draws[name]) runDraw(name); return; }
      draws[name] = typeof spec === "function" ? { fn: spec } : spec; if (order.indexOf(name) < 0) order.push(name); schedule();
    },
    rerun: schedule,
    setLink: function (name) { try { history.replaceState(null, "", "#" + name); } catch (e) {} },
    refresh: function () {}
  };
  function loadAll() { Object.keys(SOURCES).forEach(function (id) {
    status[id] = "loading";
    fetch(BASE + SOURCES[id] + (V ? "?v=" + V : "")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        var L = loaders[id];
        if (L) { var out = L.fn({ answer: j }); raw[id] = out.rows || out; }
        else raw[id] = (j && j.rows) ? j.rows : j;
        status[id] = "ok"; invalidate();
      }).catch(function (e) { console.error("load " + id, e); status[id] = "error"; invalidate(); });
  }); }
  // start loading once every page script has run, so each file's reader is registered first
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadAll); else setTimeout(loadAll, 0);
  var lastW = window.innerWidth, rt = null;
  window.addEventListener("resize", function () { if (Math.abs(window.innerWidth - lastW) < 8) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(schedule, 180); });
})();
