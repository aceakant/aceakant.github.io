// Fraud Investigation Agent page: pick an alert, run the agent live (or a sample run), approve or decline its actions.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#fa-run") || !window.AkAgent) return;
  var CASES = { ato: "Alert A-2207: six online purchases in two hours on card 4417 after a password reset.", synth: "Alert A-2311: a 9,500 personal-loan application flagged by the application fraud model.", genuine: "Alert A-2340: 8,500 sent to a new payee from the customer's usual phone." };
  var POLICY = { get_customer: "auto", get_transactions: "auto", check_devices: "auto", search_links: "auto", get_rule_hits: "auto", freeze_card: "approve", contact_customer: "approve", issue_refund: "never", close_account: "never", file_case_report: "auto" };
  var KEY = { ato: "fraud_confirmed", synth: "fraud_confirmed", genuine: "not_fraud_close" };
  var st = { c: "ato" }, last = null, talkBox = null, used = false;
  var q = new URLSearchParams(location.search); if (CASES[q.get("case")]) st.c = q.get("case");
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function brief() {
    $("#fa-brief").textContent = CASES[st.c];
    Array.prototype.forEach.call($("#fa-case").children, function (b) { b.setAttribute("aria-checked", String(b.dataset.c === st.c)); });
    var r = $("#fa-rules"); r.innerHTML = "";
    [["Reads data", "on its own", "auto"], ["Freezes a card or messages the customer", "only if you approve", "approve"], ["Refunds or closes accounts", "never", "never"]].forEach(function (x) {
      var d = el("span", "ag-rule ag-r-" + x[2]); d.appendChild(el("b", null, x[0] + ": ")); d.appendChild(document.createTextNode(x[1])); r.appendChild(d); });
  }
  var agent = window.AkAgent.investigator({ mount: $("#fa-run"), caseId: function () { return st.c; }, policy: function () { return POLICY; }, left: $("#fa-left"), onDone: done });
  function done(S) {
    var rep = S.trace.filter(function (t) { return t.kind === "report"; })[0], dec = rep ? rep.report.decision : null, ok = dec === KEY[st.c];
    $("#fa-kpis").hidden = false; $("#fa-story").hidden = false;
    $("#fa-k-steps").textContent = S.steps; $("#fa-k-steps-em").textContent = S.mode === "live" ? "live AI run" : "sample run";
    $("#fa-k-appr").textContent = S.approvals; $("#fa-k-appr-em").textContent = S.declined ? S.declined + " declined by you" : S.approvals ? "you approved" : "no action needed";
    $("#fa-k-time").textContent = S.seconds + " s"; $("#fa-k-time-em").textContent = "an analyst often needs 20–40 minutes for a case like this";
    $("#fa-k-key").textContent = rep ? (ok ? "Yes" : "No") : "–"; $("#fa-k-key-em").textContent = rep ? (window.AkAgent.DECISION[KEY[st.c]] || [0, ""])[1] : "no report filed";
    $("#fa-k-key-em").className = ok ? "up" : "down";
    $("#fa-story").textContent = (rep ? "The agent " + (ok ? "reached the same decision as the answer key" : "reached a different decision from the answer key, which is why a person reviews its report") + " after " + S.steps + " tool calls in " + S.seconds + " seconds. " : "The agent didn't file a report. ") +
      (S.approvals ? "It stopped " + S.approvals + " time" + (S.approvals > 1 ? "s" : "") + " to ask you before acting. " : "") + (st.c === "genuine" ? "A good agent also knows when to do nothing: this alert was genuine." : "Every step above is the audit trail a regulator would ask for.");
    last = { S: S, dec: dec, ok: ok }; if (talkBox) talkBox.akRefresh();
    if (window.akTrack) window.akTrack("tool-fa-done-" + st.c + "-" + S.mode);
  }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-fraud-agent"); } }
  $("#fa-case").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; st.c = b.dataset.c; brief(); });
  $("#fa-live").addEventListener("click", function () { touch(); $("#fa-kpis").hidden = true; $("#fa-story").hidden = true; agent.start(true); });
  $("#fa-rec").addEventListener("click", function () { touch(); $("#fa-kpis").hidden = true; $("#fa-story").hidden = true; agent.start(false); });
  brief(); window.AkAgent.status("agent", $("#fa-left"));
  function lines() { return ["Alert: " + $("#fa-case [aria-checked=true]").textContent, last ? "Agent decision: " + ((window.AkAgent.DECISION[last.dec] || [0, "no report"])[1]) + " after " + last.S.steps + " tool calls" + (last.S.mode === "live" ? " (live run)" : " (sample run)") : "Not run yet"]; }
  var holder = $("#fa-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "fraud-agent", toolName: "Fraud Investigation Agent", lines: lines, link: function () { return location.origin + location.pathname + "?case=" + st.c; }, linkNote: "The link in your message reopens the agent on the same alert." });
})();
