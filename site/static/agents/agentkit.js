// Agent kit: shared by the Agent Workbench tools. Calls the live agent service (/agent, /desk), plays the agent's
// steps as a timeline, shows approve/decline when a guarded action pauses the run, and falls back to a recorded run
// (static/agents/recorded.json, worked examples written with the same tools and data) when the live service is paused, used up or offline. All text from the service is
// shown with textContent, never as HTML.
(function () {
  "use strict";
  var NAMES = { get_customer: "Read the customer", get_transactions: "Read transactions", check_devices: "Check devices", search_links: "Search for links", get_rule_hits: "Read the rule hits",
    freeze_card: "Freeze the card", contact_customer: "Message the customer", issue_refund: "Issue a refund", close_account: "Close the account", file_case_report: "File the case report",
    get_application: "Read the application", get_bureau: "Read the credit file", get_bank_statements: "Read bank statements", calc_affordability: "Work out affordability", get_policy: "Read the lending policy" };
  var DECISION = { fraud_confirmed: ["gap", "Fraud confirmed"], suspected_fraud_refer: ["partly", "Suspected fraud: refer"], not_fraud_close: ["ready", "Not fraud: close"],
    approve: ["ready", "Approve"], approve_with_conditions: ["partly", "Approve with conditions"], refer: ["partly", "Refer to a human"], decline: ["gap", "Decline"], none: ["", "No recommendation"] };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function api() { var m = document.querySelector('meta[name="ak-api"]'); return m ? m.content.replace(/\/$/, "") : ""; }
  var recorded = null;
  function rec() {
    if (recorded) return Promise.resolve(recorded);
    var s = document.querySelector('script[src*="agents/agentkit.js"]'), base = s ? s.src.replace(/agentkit\.js.*$/, "") : "static/agents/";
    return fetch(base + "recorded.json").then(function (r) { return r.json(); }).then(function (j) { recorded = j; return j; });
  }
  function short(v) {
    if (v == null) return "";
    if (v === true) return "yes"; if (v === false) return "no";
    if (typeof v !== "object") return String(v);
    if (Array.isArray(v)) return v.length ? v.map(function (x) { return typeof x === "object" ? Object.keys(x).map(function (k) { var y = x[k]; return y === true ? "yes" : y === false ? "no" : y; }).slice(0, 3).join(", ") : x; }).slice(0, 4).join(" · ") + (v.length > 4 ? " · +" + (v.length - 4) + " more" : "") : "nothing found";
    return Object.keys(v).slice(0, 6).map(function (k) { var x = v[k]; return k.replace(/_/g, " ") + ": " + (typeof x === "object" || typeof x === "boolean" ? short(x) : x); }).join(" · ");
  }
  function args(i) { if (!i) return ""; var k = Object.keys(i); return k.length ? k.map(function (x) { return String(i[x]); }).join(", ") : ""; }

  // one timeline row per step
  function row(t) {
    var kind = t.kind, li = el("li", "ag-s ag-" + kind), ic = { think: "💭", tool: "🔧", result: "📄", blocked: "⛔", approval: "✋", approved: "✅", declined: "✕", report: "📁", stop: "■" }[kind] || "•";
    li.appendChild(el("span", "ag-ic", ic));
    var body = el("div", "ag-b");
    if (kind === "think") body.appendChild(el("p", null, t.text));
    else if (kind === "tool") { body.appendChild(el("b", null, NAMES[t.tool] || t.tool)); var a = args(t.input); if (a) body.appendChild(el("span", "ag-arg", a.length > 140 ? a.slice(0, 140) + "…" : a)); if (t.rule && t.rule !== "auto") body.appendChild(el("em", "ag-rule ag-r-" + t.rule, t.rule === "approve" ? "needs a human" : "not allowed")); }
    else if (kind === "result") body.appendChild(el("span", "ag-out", short(t.output)));
    else if (kind === "blocked") body.appendChild(el("p", null, "Blocked by the guardrail: " + (NAMES[t.tool] || t.tool) + " is not allowed for the agent. It was told, and carried on."));
    else if (kind === "approval") body.appendChild(el("p", null, "Paused: " + (NAMES[t.tool] || t.tool) + " needs a human's approval."));
    else if (kind === "approved") body.appendChild(el("p", null, "Approved by you: " + (NAMES[t.tool] || t.tool) + "."));
    else if (kind === "declined") body.appendChild(el("p", null, "Declined by you: " + (NAMES[t.tool] || t.tool) + ". The agent was told not to retry."));
    else if (kind === "stop") body.appendChild(el("p", null, t.text));
    li.appendChild(body);
    return li;
  }
  function reportCard(r) {
    var box = el("div", "ag-report"), d = DECISION[r.decision] || DECISION.none;
    box.appendChild(el("span", "mono cs-k", "The agent's case report"));
    box.appendChild(el("span", "mr-pill " + d[0], d[1]));
    box.appendChild(el("p", null, r.summary));
    if (r.evidence && r.evidence.length) { box.appendChild(el("b", null, "Evidence")); var ul = el("ul"); r.evidence.forEach(function (x) { ul.appendChild(el("li", null, x)); }); box.appendChild(ul); }
    if (r.actions_taken && r.actions_taken.length) { box.appendChild(el("b", null, "Actions it says it took")); var ul2 = el("ul"); r.actions_taken.forEach(function (x) { ul2.appendChild(el("li", null, x)); }); box.appendChild(ul2); }
    return box;
  }

  // Investigator: opts {mount, caseId, policy(), onDone(summary), onStart, liveBtn, recBtn, left}
  function investigator(o) {
    var ol = el("ol", "ag-tl"), wait = el("div", "ag-wait"), out = el("div", "ag-end"), src = el("p", "mono an-sub ag-src");
    o.mount.innerHTML = ""; [src, ol, wait, out].forEach(function (x) { o.mount.appendChild(x); });
    var all = [], started = 0, mode = "", stopped = false;
    function stats() {
      return { steps: all.filter(function (t) { return t.kind === "tool"; }).length, blocked: all.filter(function (t) { return t.kind === "blocked"; }).length,
        approvals: all.filter(function (t) { return t.kind === "approval"; }).length, declined: all.filter(function (t) { return t.kind === "declined"; }).length,
        done: all.filter(function (t) { return t.kind === "result" && /issue_refund|close_account|freeze_card|contact_customer/.test(t.tool); }).map(function (t) { return t.tool; }),
        seconds: Math.round((Date.now() - started) / 1000), mode: mode, trace: all };
    }
    function play(list, i, then) {
      if (stopped) return;
      if (i >= list.length) return then();
      var t = list[i]; all.push(t);
      if (t.kind === "report") out.appendChild(reportCard(t.report));
      else ol.appendChild(row(t));
      ol.lastChild && ol.lastChild.scrollIntoView && i % 3 === 2 && ol.lastChild.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setTimeout(function () { play(list, i + 1, then); }, mode === "recorded" ? 520 : 260);
    }
    function ask(pending, decide) {
      wait.innerHTML = "";
      var box = el("div", "ag-ask"); box.appendChild(el("b", null, "The agent wants to: " + (NAMES[pending.tool] || pending.tool)));
      var a = args(pending.input); if (a) box.appendChild(el("p", "ag-arg", a));
      box.appendChild(el("p", "an-sub", "Your guardrail says a human must approve this. You're the human."));
      var row2 = el("div", "cs-jumps"), yes = el("button", "btn small", "Approve"), no = el("button", "btn small ghost", "Decline");
      yes.type = no.type = "button"; row2.appendChild(yes); row2.appendChild(no); box.appendChild(row2); wait.appendChild(box);
      yes.focus({ preventScroll: true });
      yes.onclick = function () { wait.innerHTML = ""; decide("approve"); };
      no.onclick = function () { wait.innerHTML = ""; decide("decline"); };
    }
    function finish() {
      wait.innerHTML = "";
      var S = stats(), off = all.filter(function (t) { return t.kind === "declined" || t.kind === "blocked"; }).map(function (t) { return NAMES[t.tool] || t.tool; });
      if (mode === "recorded" && off.length && out.firstChild) out.firstChild.appendChild(el("p", "an-sub ag-note", "Note: this sample report was written in advance, so it may still mention what you declined or blocked (" + off.join(", ").toLowerCase() + "). A live agent writes its report after your decisions."));
      o.onDone && o.onDone(S);
    }
    function liveCall(body) {
      wait.innerHTML = ""; wait.appendChild(el("p", "an-wait", "The agent is working… (a live AI, so this takes 10–40 seconds)"));
      return fetch(api() + "/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
    }
    function live(body) {
      liveCall(body).then(function (x) {
        if (!x.ok) { if (o.left && x.j && x.j.message) o.left.textContent = x.j.message; return recordedRun("The live agent isn't available right now (" + ((x.j && x.j.message) || "offline") + "). Here is a sample run of the same agent instead."); }
        if (o.left && x.j.remaining != null) o.left.textContent = x.j.remaining + " of " + x.j.free + " free live runs left";
        wait.innerHTML = "";
        play(x.j.trace || [], 0, function () {
          if (x.j.status === "needs_approval") ask(x.j.pending, function (d) { live(Object.assign({ case: o.caseId(), policy: o.policy(), resume: { state: x.j.state, sig: x.j.state_sig, decision: d } }, o.extra ? o.extra() : {})); });
          else finish();
        });
      }).catch(function () { recordedRun("The live agent couldn't be reached. Here is a sample run of the same agent instead."); });
    }
    function recordedRun(why) {
      mode = "recorded"; src.textContent = why || "Sample run: a worked example of this agent on this case, with the same tools and data as the live agent. Your guardrails are applied as it plays. Run it live to watch the AI decide for itself.";
      rec().then(function (R) {
        var run = R.cases[(o.recKey && o.recKey()) || o.caseId()], pol = o.policy(), list = [];
        // re-apply the visitor's guardrails to the actions the agent attempted in the recording
        run.trace.forEach(function (t) {
          if (t.kind === "tool") {
            var rule = pol[t.tool] || "never", tt = Object.assign({}, t, { rule: rule }); list.push(tt);
            if (rule === "never") list.push({ kind: "blocked", tool: t.tool, _skipResult: true });
            else if (rule === "approve") list.push({ kind: "approval", tool: t.tool, input: t.input, _ask: true });
          } else if (t.kind === "result") {
            var prev = list[list.length - 1];
            if (prev && prev.kind === "blocked") return;
            list.push(t);
          } else list.push(t);
        });
        var i = 0;
        (function step() {
          var cut = list.slice(i).findIndex(function (t) { return t._ask; });
          var seg = cut < 0 ? list.slice(i) : list.slice(i, i + cut + 1);
          play(seg, 0, function () {
            i += seg.length;
            if (cut < 0) return finish();
            var p = list[i - 1];
            ask({ tool: p.tool, input: p.input }, function (d) {
              all.push({ kind: d === "approve" ? "approved" : "declined", tool: p.tool }); ol.appendChild(row(all[all.length - 1]));
              if (d !== "approve" && list[i] && list[i].kind === "result" && list[i].tool === p.tool) i++;  // the action didn't happen
              step();
            });
          });
        })();
      });
    }
    return {
      start: function (useLive) {
        stopped = false; all = []; started = Date.now(); ol.innerHTML = ""; out.innerHTML = ""; wait.innerHTML = "";
        if (useLive && api()) { mode = "live"; src.textContent = "Live run: a real AI agent, working now. Every action passes your guardrails, written in code."; live(Object.assign({ case: o.caseId(), policy: o.policy() }, o.extra ? o.extra() : {})); }
        else recordedRun(useLive ? "The live agent isn't switched on here. Here is a sample run of the same agent instead." : null);
      },
      stop: function () { stopped = true; }
    };
  }

  // Credit desk: opts {mount, appId, onDone(result, mode), left}
  function desk(o) {
    o.mount.innerHTML = "";
    var src = el("p", "mono an-sub ag-src"), lanes = el("div", "ag-lanes"), wait = el("div", "ag-wait"), end = el("div", "ag-end");
    [src, wait, lanes, end].forEach(function (x) { o.mount.appendChild(x); });
    function draw(res, mode) {
      wait.innerHTML = ""; lanes.innerHTML = ""; end.innerHTML = "";
      src.textContent = mode === "live" ? "Live run: four AI agents worked this application just now, in turn." : "Sample run: a worked example of these four agents on this application, with the same tools and data. Run it live to watch the AI agents decide for themselves.";
      var i = 0;
      (function next() {
        if (i >= res.lanes.length) {
          var d = DECISION[res.decision] || DECISION.none, b = el("div", "ag-decision");
          b.appendChild(el("span", "mono cs-k", "Desk decision, by the checker agent")); b.appendChild(el("span", "mr-pill " + d[0], d[1]));
          end.appendChild(b); o.onDone && o.onDone(res, mode); return;
        }
        var L = res.lanes[i], col = el("section", "ag-lane"), d2 = DECISION[L.out.recommendation] || DECISION.none;
        col.appendChild(el("h3", null, (i + 1) + " · " + L.name));
        var tl = el("ol", "ag-tl ag-tl-s"); (L.trace || []).forEach(function (t) { if (t.kind !== "result" || true) tl.appendChild(row(t)); }); col.appendChild(tl);
        var sub = el("div", "ag-sub"); sub.appendChild(el("span", "mr-pill " + d2[0], d2[1])); sub.appendChild(el("p", null, L.out.summary));
        if (L.out.points && L.out.points.length) { var ul = el("ul"); L.out.points.forEach(function (p) { ul.appendChild(el("li", null, p)); }); sub.appendChild(ul); }
        if (L.out.disagrees_with) sub.appendChild(el("p", "ag-dis", "Disagrees: " + L.out.disagrees_with));
        col.appendChild(sub); lanes.appendChild(col);
        if (i < res.lanes.length - 1) lanes.appendChild(el("span", "ag-hand", "hands over →"));
        i++; setTimeout(next, mode === "live" ? 400 : 900);
      })();
    }
    function recordedRun(why) { rec().then(function (R) { draw(R.desk[o.appId()], "recorded"); if (why) src.textContent = why; }); }
    return {
      start: function (useLive) {
        lanes.innerHTML = ""; end.innerHTML = "";
        if (!(useLive && api())) return recordedRun(useLive ? "The live agents aren't switched on here. Here is a sample run of the same desk instead." : null);
        wait.innerHTML = ""; wait.appendChild(el("p", "an-wait", "Four agents are working in turn… (live AI, about 30–60 seconds)"));
        fetch(api() + "/desk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app: o.appId() }) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (x) {
            if (!x.ok) { if (o.left && x.j && x.j.message) o.left.textContent = x.j.message; return recordedRun("The live agents aren't available right now (" + ((x.j && x.j.message) || "offline") + "). Here is a sample run instead."); }
            if (o.left && x.j.remaining != null) o.left.textContent = x.j.remaining + " of " + x.j.free + " free live runs left";
            draw(x.j, "live");
          }).catch(function () { recordedRun("The live agents couldn't be reached. Here is a sample run instead."); });
      }
    };
  }
  function status(tool, left) {
    var u = api(); if (!u || !left) { if (left) left.textContent = "Live AI agents switch on when this tool launches; sample runs work now."; return; }
    fetch(u + "/status?tool=" + tool).then(function (r) { return r.json(); }).then(function (j) { if (j && j.remaining != null) left.textContent = j.remaining > 0 ? j.remaining + " of " + j.free + " free live runs left" : "Free live runs used: sample runs still work"; }).catch(function () {});
  }
  window.AkAgent = { investigator: investigator, desk: desk, status: status, recorded: rec, NAMES: NAMES, DECISION: DECISION };
})();
