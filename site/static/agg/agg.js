// AI Governance Grid: takes any AI project through eight gates. Six answers set a risk tier; the tier decides which
// controls are mandatory at each stage. Each control has what good looks like, the evidence a reviewer asks for and
// an owner. Runs in the browser only; nothing is sent anywhere except the optional AI note.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!$("#agg-stages")) return;

  /* ---------- the six questions ---------- */
  var QS = [
    { id: "does", q: "What does the AI do?", o: [["Drafts, summarises or searches for staff", 1], ["Recommends a decision a person makes", 2], ["Makes or carries out decisions on its own", 3]] },
    { id: "who", q: "Who does it affect?", o: [["Staff only, internal work", 0], ["Customers, indirectly", 1], ["Customers directly: credit, fraud, pricing, claims", 3]] },
    { id: "data", q: "What data does it use?", o: [["Public or made-up data", 0], ["Internal business data", 1], ["Customers' personal data", 2], ["Sensitive data: identity, health, biometrics", 3]] },
    { id: "kind", q: "What kind of AI is it?", o: [["Rules or a classic scoring model", 1], ["Generative AI on approved documents", 2], ["An agent that calls tools or writes to systems", 3]] },
    { id: "scale", q: "How widely is it used?", o: [["A pilot, under 50 users", 0], ["One department", 1], ["Enterprise-wide or customer-facing", 2]] },
    { id: "flags", q: "Does any of this apply?", multi: true, o: [["It assesses a person's creditworthiness", "credit"], ["It uses a third-party model or vendor API", "vendor"]] }
  ];
  var SAMPLES = [
    { id: "sum", name: "Meeting summariser", a: { does: 0, who: 0, data: 1, kind: 1, scale: 0, flags: ["vendor"] }, at: 6 },
    { id: "doc", name: "AI document checker", a: { does: 1, who: 1, data: 3, kind: 1, scale: 2, flags: [] }, at: 4 },
    { id: "inv", name: "Fraud investigation assistant", a: { does: 0, who: 1, data: 2, kind: 1, scale: 1, flags: ["vendor"] }, at: 3 },
    { id: "cr", name: "Automated credit decisions", a: { does: 2, who: 2, data: 2, kind: 0, scale: 2, flags: ["credit"] }, at: 2 },
    { id: "ref", name: "Refunds agent", a: { does: 2, who: 2, data: 2, kind: 2, scale: 1, flags: ["vendor"] }, at: 1 }
  ];

  /* ---------- the eight stages ----------
     t: tier from which a control is mandatory (1 = always, 2 = Tier 2 and 3, 3 = Tier 3 only)
     when: the control applies only to these projects (genai, agent, vendor, score, customer, credit) */
  var ROLES = ["Business sponsor", "Product owner", "Tech lead", "Data owner & DPO", "Independent validator", "Risk & Compliance", "Board / AI committee"];
  var STAGES = [
    { id: "s1", n: "Problem & value", owner: "Business sponsor", q: "Is this worth doing, and is AI the right tool?",
      why: "Most failed AI projects started from \"we need AI\" rather than a named decision with a number attached. Without a baseline nobody can prove value, and without a single accountable owner nobody answers for harm.",
      gate: "A signed use-case card: the workflow, the success metric and its baseline, the net value case and the accountable executive.",
      refs: "NIST AI RMF: Map · ISO/IEC 42001: AI objectives",
      raci: ["A", "R", "C", "C", "I", "C", "I"],
      c: [
        { id: "p1", n: "Named workflow and decision", t: 1, d: "The exact task, decision or hand-off the AI changes, seen in the real workflow, not a wish list. Shadow the work and find the highest-friction step.", e: "Use-case card with a workflow map" },
        { id: "p2", n: "Success metric with a baseline", t: 1, d: "One measurable outcome (minutes per case, fraud caught, errors avoided) and today's number, measured before anything is built.", e: "Baseline measurement report" },
        { id: "p3", n: "Accountable executive named", t: 1, d: "One senior person accountable for outcomes and harms, not just delivery. They sign every gate.", e: "Signed use-case card" },
        { id: "p4", n: "Net value case", t: 2, d: "Benefit minus model, review, rework, support and oversight costs, per case and at full scale. Popular is not the same as worth it.", e: "Unit-economics model" },
        { id: "p5", n: "Simpler options compared", t: 2, d: "A rule, a process fix or a simpler model compared first. AI is chosen only where it clearly wins.", e: "Options note" }
      ] },
    { id: "s2", n: "Data & rights", owner: "Data owner & DPO", q: "May we use this data, and is it fit for the job?",
      why: "Data problems are the most common reason an AI project is stopped late. Using data without the right or purpose is a legal breach however good the model is; leaked or badly labelled data makes the results look better than they will ever be in real use.",
      gate: "Data approval signed by the data owner and the Data Protection Officer, with a lineage log for every source.",
      refs: "India DPDP Act 2023 · GDPR · EU AI Act Art. 10 (data governance)",
      raci: ["I", "C", "R", "A", "C", "C", "I"],
      c: [
        { id: "d1", n: "Rights and purpose confirmed", t: 1, d: "For every source: the legal basis, notice or consent, and whether this use fits the purpose it was collected for. \"We own it\" is not a legal basis.", e: "Data rights register entry" },
        { id: "d2", n: "Data minimised or de-identified", t: 2, d: "Only the fields the task needs. Personal data masked, tokenised or removed before it leaves the approved boundary; synthetic or redacted samples for design work.", e: "Field-level data map" },
        { id: "d3", n: "Lineage documented", t: 2, d: "Where each field comes from, who owns it, how often it refreshes, and which version of the dataset built which version of the AI.", e: "Lineage log, versioned dataset" },
        { id: "d4", n: "Leakage and time checks", t: 2, when: "score", d: "No feature that is only known after the outcome. Training and testing split by time, so the model never learns from the future.", e: "Feature availability audit" },
        { id: "d5", n: "Labels defensible", t: 2, when: "score", d: "A written definition of each label. Unreviewed cases are not treated as \"good\"; a reviewed sample estimates what the labels miss.", e: "Labelling standard and sample review" },
        { id: "d6", n: "Retention and deletion", t: 2, d: "How long prompts, outputs, logs and training data are kept, and deletion tested end to end, including at any vendor.", e: "Retention schedule, deletion test" }
      ] },
    { id: "s3", n: "Design & build", owner: "Tech lead", q: "Is this the simplest design that is safe by construction?",
      why: "Controls written as instructions in a prompt are requests, not controls. Anything that must always happen (a compliance check, a limit, an approval) belongs in code the model cannot skip, and the AI should hold only the access its task needs.",
      gate: "Architecture and security review signed: design, access, logging and the controls built into the system.",
      refs: "EU AI Act Art. 12 (record-keeping), Art. 15 (robustness and cybersecurity) · OWASP Top 10 for LLM applications",
      raci: ["I", "A", "R", "C", "C", "C", "I"],
      c: [
        { id: "b1", n: "Simplest design that works", t: 1, d: "Fixed code for the predictable steps; the model only where real variation needs judgement. One agent before many.", e: "Architecture diagram and rationale" },
        { id: "b2", n: "Mandatory controls built in code", t: 2, d: "Compliance checks, limits and approvals enforced by the system as a required sequence of steps, never left to the model to remember.", e: "Control design, state diagram" },
        { id: "b3", n: "Least-privilege access", t: 1, d: "The AI has its own credential, scoped to the task, with value and volume limits. No shared or administrator accounts.", e: "Access review" },
        { id: "b4", n: "Defences against untrusted input", t: 2, when: "genai", d: "Uploaded and retrieved text is treated as data, never as instructions. Tools on an allowlist, outputs filtered, and the path attacked on purpose before launch.", e: "Prompt-injection test results" },
        { id: "b5", n: "Safe actions", t: 2, when: "agent", d: "Every action the agent takes is idempotent (a retry can't do it twice), retries are bounded, high-impact actions need a person's approval, and there is a kill switch.", e: "Action catalogue with limits" },
        { id: "b6", n: "Vendor due diligence", t: 1, when: "vendor", d: "Data terms, retention, where data is processed, service levels, cost at real volume, sub-processors and a tested exit route, all in the contract before you commit.", e: "Vendor risk assessment, signed terms" },
        { id: "b7", n: "Full audit logging", t: 2, d: "Every input, output, model and prompt version, user and final decision logged, so any outcome can be reconstructed later.", e: "Logging specification" }
      ] },
    { id: "s4", n: "Evaluation", owner: "Independent validator", q: "Does it really work, on real cases, judged by someone else?",
      why: "A demo on twelve hand-picked examples proves nothing. Results only count when the test set looks like real work, was never used for tuning, and is scored by someone who didn't build the system, against a bar agreed before testing.",
      gate: "Evaluation report signed by an independent validator, against pass marks agreed before testing began.",
      refs: "PRA SS1/23 (independent validation) · NIST AI RMF: Measure",
      raci: ["I", "C", "R", "C", "A", "C", "I"],
      c: [
        { id: "e1", n: "Representative test set", t: 1, d: "Real cases including the hard ones and known failure modes; for generative AI, questions with no answer in the sources and attempts to mislead it.", e: "Test set description" },
        { id: "e2", n: "Comparison with today", t: 1, d: "Measured against the current process on the same cases: better, the same or worse, and by how much.", e: "Baseline comparison" },
        { id: "e3", n: "Untouched holdout", t: 2, d: "Cases set aside before any tuning, used once on the frozen design. A benchmark the team has tuned against is contaminated.", e: "Holdout log" },
        { id: "e4", n: "Risk-weighted scoring and safety floors", t: 2, d: "Errors weighted by what they cost, and a minimum pass bar on high-risk cases that a good average can't buy back.", e: "Scoring method, thresholds" },
        { id: "e5", n: "Rubric with anchor examples", t: 2, when: "genai", d: "A written scoring guide with sample answers for each score, reviewers calibrated on it, and the agreement between reviewers reported.", e: "Rubric, reviewer agreement" },
        { id: "e6", n: "Results by segment", t: 3, d: "Performance broken down by product, region, customer group and language, not just one overall number.", e: "Segment results table" },
        { id: "e7", n: "Adversarial testing", t: 2, when: "genai", d: "A red team tries to make it leak data, break rules or take unsafe actions, and the findings are fixed and retested.", e: "Red-team report" }
      ] },
    { id: "s5", n: "Risk & compliance", owner: "Risk & Compliance", q: "Is it fair, explainable and within the rules?",
      why: "This is where the institution, not the project team, decides whether it is willing to carry the risk. Regulators expect the AI to be in an inventory, inside a board-approved policy, explainable to the person affected, and free of hidden unfair gaps.",
      gate: "Risk and compliance sign-off, with the AI recorded in the inventory at its tier.",
      refs: "RBI FREE-AI report (Aug 2025) · EU AI Act Annex III (credit scoring is high-risk) · FCA Consumer Duty",
      raci: ["C", "R", "C", "C", "C", "A", "I"],
      c: [
        { id: "r1", n: "Recorded in the AI inventory", t: 1, d: "Owner, purpose, tier, model and vendor, version and the date of the next review, in one register the board can see.", e: "Inventory entry" },
        { id: "r2", n: "Regulations mapped", t: 2, d: "Each obligation that applies (RBI directions, EU AI Act, UK rules, data protection law) mapped to the control that meets it.", e: "Obligations map" },
        { id: "r3", n: "Fairness and group checks", t: 3, when: "customer", d: "Errors broken down by customer group; any gap traced to its data or process cause, given an owner, and a fix tested.", e: "Fairness assessment" },
        { id: "r4", n: "Explanations a reviewer can defend", t: 3, d: "Each decision traceable to its evidence, with clear limits and a named person accountable. Asking the model to explain itself afterwards is not enough.", e: "Explanation design, sample decisions" },
        { id: "r5", n: "Scores calibrated", t: 2, when: "score", d: "If the screen shows \"confidence\", 80% must mean right about 80% of the time, checked by segment. Thresholds set against the cost of each error.", e: "Calibration report" },
        { id: "r6", n: "Customers told, with a route to a person", t: 2, when: "customer", d: "Customers know AI is involved, can reach a person and can challenge the outcome.", e: "Customer notice, appeal process" },
        { id: "r7", n: "Inside a board-approved AI policy", t: 3, d: "The use fits the board's AI policy and risk appetite, and the board or its AI committee knows it exists.", e: "Policy reference, committee minute" }
      ] },
    { id: "s6", n: "Launch", owner: "Product owner", q: "Is it safe to switch on, and to switch off?",
      why: "Launch is where good evaluations meet real users. Start small, compare with the current process before anyone relies on it, keep a person on high-impact actions, and make sure the old way still works if the AI has to stop.",
      gate: "A go or no-go meeting against pilot thresholds agreed in advance, and a signed launch checklist.",
      refs: "NIST AI RMF: Manage · RBI FREE-AI (human oversight)",
      raci: ["A", "R", "C", "I", "C", "C", "I"],
      c: [
        { id: "l1", n: "Capped pilot with a go/no-go gate", t: 1, d: "Limited users and volume, with stop-or-scale thresholds written down before the pilot starts.", e: "Pilot plan and thresholds" },
        { id: "l2", n: "Built into the real workflow", t: 1, d: "The output appears in the screen where the decision is made, users are trained on its limits, and their feedback is captured.", e: "Training record, feedback route" },
        { id: "l3", n: "Shadow mode first", t: 2, d: "Runs alongside the current process with no effect on customers, and the two are compared before go-live.", e: "Shadow-run comparison" },
        { id: "l4", n: "A person approves high-impact actions", t: 2, d: "Named approvers and clear thresholds for when a person must approve, review or can override.", e: "Approval matrix" },
        { id: "l5", n: "Fallback and tested rollback", t: 2, d: "A manual route if the AI is switched off, and a rollback to the last good version rehearsed before launch.", e: "Rollback test record" }
      ] },
    { id: "s7", n: "Operate & monitor", owner: "Service owner", q: "Is it still working, and would we know if it stopped?",
      why: "AI degrades quietly: sources get reorganised, customer behaviour shifts, a provider changes the model. Without an owner, monitoring and a rehearsed incident process, a slow decline in quality can run for months before anyone notices.",
      gate: "A monthly health review, with the AI's risk indicators reported to the risk forum.",
      refs: "RBI FREE-AI (AI incident reporting form) · EU AI Act Art. 72 (post-market monitoring), Art. 73 (serious incidents)",
      raci: ["I", "A", "R", "C", "C", "C", "I"],
      c: [
        { id: "o1", n: "Named service owner and run-book", t: 1, d: "One team owns incidents and changes after the project team disbands, with a run-book several people have been trained on.", e: "Service ownership record" },
        { id: "o2", n: "Value and cost tracked", t: 1, d: "Net time saved after corrections, adoption, cost per case and the downstream decision quality, measured in the real workflow.", e: "Value dashboard" },
        { id: "o3", n: "Quality and drift monitoring", t: 2, d: "Input drift, sampled output quality and fixed test questions with known answers, each with an alert band and a person who acts on it.", e: "Monitoring dashboard, alert log" },
        { id: "o4", n: "Incident process", t: 2, d: "Contain or roll back, tell the accountable owners, keep the evidence, assess who was affected, fix the cause, add a regression test, and report where rules require it.", e: "Incident procedure, drill record" },
        { id: "o5", n: "Periodic revalidation", t: 3, d: "Independent revalidation at least once a year, and after any material change.", e: "Revalidation report" }
      ] },
    { id: "s8", n: "Change & retire", owner: "Service owner & Risk", q: "Can we change it, or switch it off, without surprises?",
      why: "Prompts, retrieval settings, thresholds and the model itself all change over a system's life, often by the provider's choice. Each change can quietly undo the evidence gathered at earlier gates.",
      gate: "Change approval with a post-change check; a material change sends the AI back through Evaluation and Risk.",
      refs: "PRA SS1/23 (model change) · ISO/IEC 42001: change control",
      raci: ["I", "A", "R", "C", "C", "C", "I"],
      c: [
        { id: "c1", n: "Everything versioned", t: 1, d: "Prompts, retrieval settings, thresholds, model and provider version under version control, with a record of what ran when.", e: "Configuration repository" },
        { id: "c2", n: "Regression tests before any change", t: 2, d: "Every model, provider, prompt or data change runs the full regression set and the test questions before going live.", e: "Regression results per release" },
        { id: "c3", n: "Material-change rule", t: 2, d: "A written definition of what counts as material, which sends the AI back through Evaluation and Risk.", e: "Change policy" },
        { id: "c4", n: "Exit and retirement plan", t: 2, d: "How to switch it off, delete its data, leave the vendor and tell users, written before it is needed.", e: "Exit plan" }
      ] }
  ];
  var TIERS = {
    1: { n: "Tier 1 · Low", cls: "green", who: "Product owner and business sponsor sign the gates; the AI is recorded in the inventory.", rev: "Review every 2 years or on change" },
    2: { n: "Tier 2 · Medium", cls: "amber", who: "An AI risk committee (Risk, Compliance, Data, Technology) approves the Evaluation, Risk and Launch gates; the validator is independent of the build team.", rev: "Review every year or on change" },
    3: { n: "Tier 3 · High", cls: "red", who: "The Chief Risk Officer approves go-live after independent validation; the board's risk or AI committee is told before launch and sees its risk indicators every quarter.", rev: "Independent revalidation every year and on any material change" }
  };
  var STATUS = [["done", "Done"], ["prog", "In progress"], ["none", "Not started"], ["na", "Not needed"]];

  var st = { a: {}, s: {}, sample: "doc" }, used = false, last = null, talkBox = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function touch() { if (!used) { used = true; if (window.akTrack) window.akTrack("tool-use-ai-governance-grid"); } }

  /* ---------- tier ---------- */
  function profile() {
    var a = st.a, pts = 0, why = [];
    QS.forEach(function (q) { if (!q.multi) pts += q.o[a[q.id]][1]; });
    var fl = a.flags || [];
    if (fl.indexOf("vendor") >= 0) pts += 1;
    var tier = pts <= 5 ? 1 : pts <= 9 ? 2 : 3;
    if (a.does === 2 && a.who === 2) { tier = 3; why.push("decides about customers without a person approving"); }
    if (fl.indexOf("credit") >= 0) { tier = 3; why.push("assesses creditworthiness, which the EU AI Act treats as high-risk"); }
    var tags = { genai: a.kind >= 1, agent: a.kind === 2, vendor: fl.indexOf("vendor") >= 0, score: a.kind === 0, customer: a.who >= 1, credit: fl.indexOf("credit") >= 0 };
    return { pts: pts, tier: tier, why: why, tags: tags };
  }
  function applies(c, P) { return !c.when || P.tags[c.when]; }
  function mandatory(c, P) { return applies(c, P) && P.tier >= c.t; }
  function status(c) { return st.s[c.id] || "none"; }

  function drawQs() {
    var h = "";
    QS.forEach(function (q) {
      h += '<div class="agg-q"><span class="agg-ql">' + esc(q.q) + '</span><div class="agg-opts" role="' + (q.multi ? "group" : "radiogroup") + '" aria-label="' + esc(q.q) + '">';
      q.o.forEach(function (o, i) {
        var on = q.multi ? (st.a.flags || []).indexOf(o[1]) >= 0 : st.a[q.id] === i;
        h += '<button type="button" class="roi-c" role="' + (q.multi ? "checkbox" : "radio") + '" aria-checked="' + on + '" data-q="' + q.id + '" data-i="' + i + '">' + esc(o[0]) + "</button>";
      });
      h += "</div></div>";
    });
    $("#agg-qs").innerHTML = h;
    $("#agg-samples").innerHTML = SAMPLES.map(function (s) { return '<button type="button" class="roi-c" role="radio" aria-checked="' + (st.sample === s.id) + '" data-s="' + s.id + '">' + esc(s.name) + "</button>"; }).join("");
  }
  function loadSample(id) {
    var S = SAMPLES.filter(function (s) { return s.id === id; })[0]; st.sample = id;
    st.a = JSON.parse(JSON.stringify(S.a)); st.s = {};
    // a realistic picture: stages before "at" finished, the stage at "at" part-way, later stages not started
    var P = profile();
    STAGES.forEach(function (S2, k) {
      S2.c.forEach(function (c, j) {
        if (!applies(c, P)) { st.s[c.id] = "na"; return; }
        if (k < S.at) st.s[c.id] = "done";
        else if (k === S.at) st.s[c.id] = ["done", "prog", "none", "done", "prog", "none", "done"][j % 7];
        else st.s[c.id] = "none";
      });
    });
  }

  /* ---------- gates ---------- */
  function gate(S, P) {
    var man = S.c.filter(function (c) { return mandatory(c, P); }), done = 0, prog = 0, none = 0;
    man.forEach(function (c) { var x = status(c); if (x === "done") done++; else if (x === "prog") prog++; else none++; });
    var rec = S.c.filter(function (c) { return applies(c, P) && !mandatory(c, P); });
    var recDone = rec.filter(function (c) { var x = status(c); return x === "done" || x === "na"; }).length;
    return { man: man.length, done: done, prog: prog, none: none, rec: rec.length, recDone: recDone, rag: none ? "red" : prog ? "amber" : "green" };
  }

  function drawTier(P) {
    var T = TIERS[P.tier];
    var h = '<div class="agg-tierbox ' + T.cls + '"><span class="mono">Risk tier</span><b>' + esc(T.n) + "</b><small>" + P.pts + " points" + (P.why.length ? " · lifted to Tier 3 because it " + esc(P.why.join(" and ")) : "") + "</small></div>";
    var flags = [];
    if (P.tags.agent) flags.push("Agent: safe-action controls and a kill switch apply");
    if (P.tags.genai) flags.push("Generative AI: injection defences, rubrics and red-teaming apply");
    if (P.tags.vendor) flags.push("Third-party model: vendor checks and an exit plan apply");
    if (P.tags.score) flags.push("Scoring model: leakage, labels and calibration checks apply");
    if (P.tags.credit) flags.push("Credit about a person: EU AI Act high-risk duties from 2 Dec 2027; fairness and explanations mandatory");
    if (P.tags.customer) flags.push("Customer-facing: notice, a route to a person and fairness checks apply");
    h += '<div class="agg-tierinfo"><p><b>Who approves:</b> ' + esc(T.who) + "</p><p><b>Review cycle:</b> " + esc(T.rev) + "</p>" + (flags.length ? "<ul>" + flags.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
    $("#agg-tier").innerHTML = h;
  }

  function drawStages(P, G, openId) {
    var open = {}; Array.prototype.forEach.call(document.querySelectorAll(".agg-stage[open]"), function (d) { open[d.dataset.id] = true; });
    if (openId) open[openId] = true;
    var h = "";
    STAGES.forEach(function (S, k) {
      var g = G[k], lab = g.rag === "green" ? "Gate passed" : g.rag === "amber" ? "In progress" : "Blocked";
      h += '<details class="agg-stage ' + g.rag + '" data-id="' + S.id + '"' + (open[S.id] ? " open" : "") + "><summary>" +
        '<span class="agg-no">' + (k + 1) + '</span><span class="agg-sn"><b>' + esc(S.n) + "</b><small>" + esc(S.q) + '</small></span><span class="agg-pill ' + g.rag + '">' + lab + " · " + g.done + "/" + g.man + "</span></summary>" +
        '<div class="agg-body"><div class="agg-meta">' +
        '<div><span class="mono">Why it matters</span><p>' + esc(S.why) + "</p></div>" +
        '<div><span class="mono">Gate to pass</span><p>' + esc(S.gate) + "</p></div>" +
        '<div><span class="mono">Accountable</span><p>' + esc(S.owner) + '</p><span class="mono">Frameworks</span><p class="agg-refs">' + esc(S.refs) + "</p></div></div>" +
        '<ul class="agg-cs">';
      S.c.forEach(function (c) {
        var ap = applies(c, P), man = mandatory(c, P), x = status(c);
        h += '<li class="agg-c ' + (ap ? "" : "agg-off ") + "st-" + x + '"><div class="agg-ch"><b>' + esc(c.n) + "</b>" +
          (ap ? '<span class="agg-tag ' + (man ? "man" : "rec") + '">' + (man ? "Mandatory" : "Recommended") + "</span>" : '<span class="agg-tag na">Not applicable</span>') + "</div>" +
          "<p>" + esc(c.d) + '</p><p class="agg-ev"><span class="mono">Evidence</span> ' + esc(c.e) + "</p>" +
          (ap ? '<div class="agg-st" role="radiogroup" aria-label="Status of ' + esc(c.n) + '">' + STATUS.filter(function (s) { return s[0] !== "na" || !man; }).map(function (s) {
            return '<button type="button" class="agg-sb ' + s[0] + '" role="radio" aria-checked="' + (x === s[0]) + '" data-c="' + c.id + '" data-v="' + s[0] + '">' + s[1] + "</button>";
          }).join("") + "</div>" : "") + "</li>";
      });
      h += "</ul>" + (g.rec ? '<p class="an-sub">Recommended at this tier: ' + g.recDone + " of " + g.rec + " done or not needed.</p>" : "") + "</div></details>";
    });
    $("#agg-stages").innerHTML = h;
    $("#agg-track").innerHTML = STAGES.map(function (S, k) { return '<a role="listitem" href="#" class="agg-tk ' + G[k].rag + '" data-open="' + S.id + '" title="' + esc(S.n) + '"><span>' + (k + 1) + "</span><small>" + esc(S.n) + "</small></a>"; }).join("");
  }

  function draw(openId) {
    var P = profile(), G = STAGES.map(function (S) { return gate(S, P); });
    // a project may only move as far as its first gate that isn't green
    var reached = 0; while (reached < G.length && G[reached].rag === "green") reached++;
    var man = 0, done = 0; G.forEach(function (g) { man += g.man; done += g.done; });
    var blockers = [];
    STAGES.forEach(function (S, k) { S.c.forEach(function (c) { if (mandatory(c, P) && status(c) !== "done") blockers.push({ k: k, S: S, c: c, x: status(c) }); }); });
    var next = blockers.filter(function (b) { return b.k === reached; });
    drawTier(P); drawStages(P, G, openId);
    $("#agg-k-tier").textContent = "Tier " + P.tier; $("#agg-k-tier-em").textContent = TIERS[P.tier].n.split("· ")[1].toLowerCase() + " risk";
    $("#agg-k-gates").textContent = reached + "/8"; $("#agg-k-gates-em").textContent = reached === 8 ? "ready to run" : "next: " + STAGES[reached].n;
    $("#agg-k-man").textContent = done + "/" + man; $("#agg-k-man-em").textContent = Math.round(100 * done / Math.max(1, man)) + "% complete";
    $("#agg-k-block").textContent = next.length; $("#agg-k-block-em").textContent = next.length ? "at the " + STAGES[reached].n + " gate" : "nothing blocking"; $("#agg-k-block-em").className = next.length ? "down" : "up";
    $("#agg-sum-h").textContent = reached === 8 ? "All eight gates passed" : reached === 0 ? "Not yet past the first gate" : "Cleared " + reached + " of 8 gates; " + STAGES[reached].n + " is next";
    $("#agg-blockers").innerHTML = next.length ? next.map(function (b) {
      return '<li><b>' + esc(b.c.n) + '</b> <span class="agg-pill ' + (b.x === "prog" ? "amber" : "red") + '">' + (b.x === "prog" ? "In progress" : "Not started") + "</span><small>" + esc(b.c.d) + "</small><small><b>Evidence:</b> " + esc(b.c.e) + " · <b>Owner:</b> " + esc(b.S.owner) + "</small></li>";
    }).join("") : '<li class="agg-ok">' + (reached === 8 ? "Every mandatory control is done. Keep the monthly health review and revalidation cycle running." : "Nothing mandatory is open at this gate.") + "</li>";
    var later = blockers.length - next.length;
    if (later > 0) $("#agg-blockers").insertAdjacentHTML("beforeend", '<li class="agg-later">Then ' + later + " more mandatory control" + (later > 1 ? "s" : "") + " in later stages.</li>");
    $("#agg-approve").innerHTML = '<div class="agg-tierinfo"><p><b>' + esc(TIERS[P.tier].n) + ":</b> " + esc(TIERS[P.tier].who) + "</p><p><b>Review cycle:</b> " + esc(TIERS[P.tier].rev) + "</p></div>";
    var r = "<thead><tr><th>Stage</th>" + ROLES.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
    STAGES.forEach(function (S, k) { r += "<tr><td><b>" + (k + 1) + ". " + esc(S.n) + "</b></td>" + S.raci.map(function (v) { return '<td class="agg-r r-' + v + '">' + v + "</td>"; }).join("") + "</tr>"; });
    $("#agg-raci").innerHTML = r + "</tbody>";
    last = { P: P, G: G, reached: reached, man: man, done: done, next: next, blockers: blockers };
    if (talkBox) talkBox.akRefresh();
  }

  /* ---------- events ---------- */
  $("#agg-samples").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (!b) return; touch(); loadSample(b.dataset.s); drawQs(); draw(); });
  $("#agg-qs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-q]"); if (!b) return; touch(); st.sample = "";
    var q = QS.filter(function (x) { return x.id === b.dataset.q; })[0], i = +b.dataset.i;
    if (q.multi) { var v = q.o[i][1], f = st.a.flags || (st.a.flags = []), p = f.indexOf(v); if (p >= 0) f.splice(p, 1); else f.push(v); }
    else st.a[q.id] = i;
    drawQs(); draw();
  });
  $("#agg-stages").addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return; touch();
    st.s[b.dataset.c] = b.dataset.v; draw(b.closest(".agg-stage").dataset.id);
  });
  $("#agg-track").addEventListener("click", function (e) {
    var a = e.target.closest("[data-open]"); if (!a) return; e.preventDefault();
    var d = document.querySelector('.agg-stage[data-id="' + a.dataset.open + '"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  $("#agg-csv").addEventListener("click", function () {
    touch(); var P = last.P;
    var rows = [["Stage", "Gate status", "Control", "Requirement", "Status", "What good looks like", "Evidence", "Accountable"]];
    STAGES.forEach(function (S, k) { S.c.forEach(function (c) {
      rows.push([(k + 1) + ". " + S.n, last.G[k].rag, c.n, applies(c, P) ? (mandatory(c, P) ? "Mandatory" : "Recommended") : "Not applicable", applies(c, P) ? STATUS.filter(function (s) { return s[0] === status(c); })[0][1] : "", c.d, c.e, S.owner]);
    }); });
    var csv = rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "ai-governance-grid-tier" + P.tier + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  });
  $("#agg-print").addEventListener("click", function () { touch(); Array.prototype.forEach.call(document.querySelectorAll(".agg-stage"), function (d) { d.open = true; }); window.print(); });

  /* ---------- share link, AI note, talk ---------- */
  (function () {
    var q = new URLSearchParams(location.search), s = q.get("s");
    if (s && SAMPLES.some(function (x) { return x.id === s; })) { loadSample(s); return; }
    var a = q.get("a");
    if (a && /^[0-9]{5}[cvn]{0,2}$/.test(a)) {
      st.sample = ""; st.a = { does: +a[0], who: +a[1], data: +a[2], kind: +a[3], scale: +a[4], flags: [] };
      if (a.indexOf("c") > 0) st.a.flags.push("credit"); if (a.indexOf("v") > 0) st.a.flags.push("vendor");
      var ok = QS.every(function (x) { return x.multi || (st.a[x.id] >= 0 && st.a[x.id] < x.o.length); });
      if (ok) return;
    }
    loadSample("doc");
  })();
  function link() {
    if (st.sample) return location.origin + location.pathname + "?s=" + st.sample;
    var a = st.a, f = a.flags || [];
    return location.origin + location.pathname + "?a=" + a.does + a.who + a.data + a.kind + a.scale + (f.indexOf("credit") >= 0 ? "c" : "") + (f.indexOf("vendor") >= 0 ? "v" : "");
  }
  function lines() {
    var L = last;
    return ["AI project: " + QS.filter(function (q) { return !q.multi; }).map(function (q) { return q.o[st.a[q.id]][0]; }).join(" · "),
      TIERS[L.P.tier].n + " · " + L.reached + " of 8 gates passed · " + L.done + "/" + L.man + " mandatory controls done" + (L.next.length ? " · blocking: " + L.next.map(function (b) { return b.c.n; }).join(", ") : "")];
  }
  function facts() {
    var L = last;
    return { data: "an AI project self-assessed against an eight-stage governance grid; statuses are the visitor's own entries, not verified",
      project: lines()[0].replace("AI project: ", ""), risk_tier: TIERS[L.P.tier].n, tier_points: L.P.pts, lifted_to_tier_3_because: L.P.why.join("; ") || "not lifted",
      gates_passed: L.reached + " of 8", next_gate: L.reached < 8 ? STAGES[L.reached].n : "none, all passed",
      gate_status: STAGES.map(function (S, k) { return S.n + " " + L.G[k].rag + " (" + L.G[k].done + "/" + L.G[k].man + " mandatory done)"; }).join("; "),
      blocking_at_next_gate: L.next.map(function (b) { return b.c.n + " (" + (b.x === "prog" ? "in progress" : "not started") + ")"; }).join("; ") || "none",
      mandatory_controls_done: L.done + " of " + L.man, approvers_at_this_tier: TIERS[L.P.tier].who };
  }
  drawQs(); draw();
  var noteHolder = $("#agg-note");
  if (noteHolder && window.AkNote) window.AkNote.mount(noteHolder, { tool: "ai-governance", facts: facts });
  var holder = $("#agg-talk");
  if (holder && window.AkTalk) talkBox = window.AkTalk.mount(holder, { tool: "ai-governance-grid", toolName: "AI Governance Grid", lines: lines, link: link,
    linkNote: "The link in your message reopens the grid with your project's answers (statuses are not stored)." });
  window.__agg = { profile: profile, gate: gate, STAGES: STAGES, st: st, last: function () { return last; } };
})();
