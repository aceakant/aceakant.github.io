// Multi-Agent Credit Desk page.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#cd-run") || !window.AkAgent) return;
  var BRIEF = { gig: "Rosa Mendes, 27, self-employed, asks for 6,000 over 24 months for a used car for work. Short credit file, steady income.", stretched: "Tom Hale, 41, salaried for 9 years, asks for 15,000 over 36 months to consolidate debts. Long credit file, high utilisation." };
  var st = { a: "gig" }, last = null, talkBox = null, used = false;
  var q = new URLSearchParams(location.search); if (BRIEF[q.get("app")]) st.a = q.get("app");
  function brief() { $("#cd-brief").textContent = BRIEF[st.a]; Array.prototype.forEach.call($("#cd-app").children, function (b) { b.setAttribute("aria-checked", String(b.dataset.a === st.a)); }); }
  var desk = window.AkAgent.desk({ mount: $("#cd-run"), appId: function () { return st.a; }, left: $("#cd-left"), onDone: function (res, mode) {
    var recs = res.lanes.map(function (l) { return l.out.recommendation; }), dis = res.lanes.filter(function (l) { return l.out.disagrees_with; });
    $("#cd-story").hidden = false;
    $("#cd-story").textContent = "The desk's decision: " + (window.AkAgent.DECISION[res.decision] || [0, res.decision])[1].toLowerCase() + ". " +
      (dis.length ? dis.map(function (l) { return "The " + l.name.toLowerCase() + " disagreed (" + l.out.disagrees_with + ")"; }).join(". ") + ". That's the point of a checker: one agent catching another." : "All four agents agreed, and each left a written trail of why.") +
      (st.a === "gig" ? " A score-only rule would have declined this customer; the cash-flow evidence is what makes the difference." : " A good salary didn't hide the strain in the numbers.");
    last = { res: res, mode: mode }; if (talkBox) talkBox.akRefresh();
  } });
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-credit-desk"); } }
  $("#cd-app").addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (!b) return; st.a = b.dataset.a; brief(); });
  $("#cd-live").addEventListener("click", function () { touch(); $("#cd-story").hidden = true; desk.start(true); });
  $("#cd-rec").addEventListener("click", function () { touch(); $("#cd-story").hidden = true; desk.start(false); });
  brief(); window.AkAgent.status("desk", $("#cd-left"));
  function lines() { return ["Application: " + $("#cd-app [aria-checked=true]").textContent, last ? "Desk decision: " + (window.AkAgent.DECISION[last.res.decision] || [0, ""])[1] + " (" + last.res.lanes.map(function (l) { return l.name.split(" ")[0] + ": " + (window.AkAgent.DECISION[l.out.recommendation] || [0, l.out.recommendation])[1].toLowerCase(); }).join(", ") + ")" : "Not run yet"]; }
  var holder = $("#cd-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "credit-desk", toolName: "Multi-Agent Credit Desk", lines: lines, link: function () { return location.origin + location.pathname + "?app=" + st.a; }, linkNote: "The link in your message reopens the desk on the same application." });
})();
