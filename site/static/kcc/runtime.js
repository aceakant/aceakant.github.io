// Kestriva Bank command centre: a small runtime for the page. Each tab's data file loads the first time a chart asks
// for it; derived tables ("calcs") follow the filters; every chart that is on screen redraws when a filter changes.
(function () {
  "use strict";
  var root = document.getElementById("kcc"); if (!root) return;
  var BASE = root.getAttribute("data-base") || "static/kcc/data/", V = root.getAttribute("data-v") || "";
  var SOURCES = { shared: "shared.json", tab1: "tab1.json", tab2: "tab2.json", tab3: "tab3.json", tab4: "tab4.json", tab5: "tab5.json", tab6: "tab6.json", tab7: "tab7.json", tab8: "tab8.json", tab9: "tab9.json", tab10: "tab10.json", tab11: "tab11.json", tab12: "tab12.json", tab13: "tab13.json", customers: "customers.json", fx: "fx.json", world: "world.json" };
  var raw = {}, status = {}, calcs = {}, cache = {}, draws = {}, order = [], onDataFns = [], state = new WeakMap();
  var DEFAULTS = { currency: "USD", region: "", market: "", line: "", segment: "", channel: "" }, params = Object.assign({}, DEFAULTS);
  try { var saved = JSON.parse(localStorage.getItem("kcc-params") || "null"); if (saved && saved.currency) params.currency = saved.currency; } catch (e) {}
  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; runAll(); }); }
  function invalidate() { cache = {}; schedule(); }
  function load(id) {
    status[id] = "loading";
    fetch(BASE + SOURCES[id] + (V ? "?v=" + V : "")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { raw[id] = (j && j.rows) ? j.rows : j; status[id] = "ok"; invalidate(); })
      .catch(function (e) { console.error("load " + id, e); status[id] = "error"; invalidate(); });
  }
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
  function hiddenUp(el) { return !!(el.closest && el.closest("[hidden]")); }
  function runAll() { onDataFns.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); order.forEach(runDraw); }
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
    source: function (id, file) { SOURCES[id] = file; },
    calc: function (id, o) { calcs[id] = o; },
    params: function () { return params; },
    setParams: function (p) { Object.keys(p).forEach(function (k) { params[k] = p[k] == null ? "" : String(p[k]); });
      try { localStorage.setItem("kcc-params", JSON.stringify({ currency: params.currency })); } catch (e) {} invalidate(); },
    resetParams: function () { var c = params.currency; params = Object.assign({}, DEFAULTS, { currency: c }); invalidate(); },
    data: function (id) { if (calcs[id]) return calcData(id); if (SOURCES[id] && !status[id]) load(id); var s = status[id] || "loading"; return { status: s, data: s === "ok" ? raw[id] : null }; },
    onData: function (fn) { onDataFns.push(fn); },
    draw: function (name, spec) {
      if (spec === undefined) { if (draws[name]) runDraw(name); return; }
      draws[name] = typeof spec === "function" ? { fn: spec } : spec; if (order.indexOf(name) < 0) order.push(name); schedule();
    },
    rerun: schedule,
    setLink: function (name) { try { history.replaceState(null, "", "#" + name); } catch (e) {} }
  };
  var lastW = window.innerWidth, rt = null;
  window.addEventListener("resize", function () { if (Math.abs(window.innerWidth - lastW) < 8) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(schedule, 180); });
})();
