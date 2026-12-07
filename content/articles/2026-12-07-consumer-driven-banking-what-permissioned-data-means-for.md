---
title: 'Consumer-driven banking: what permissioned data means for Canadian lenders'
slug: consumer-driven-banking-what-permissioned-data-means-for
date: '2026-12-07'
category: Credit Risk
status: draft
test_run: false
market: Canada
scenario: a mid-sized Canadian consumer lender (a composite, not a real organisation)
publish_at: null
review_issue: null
reminded: false
summary: Canada has legislated a consumer-driven banking framework, which should let borrowers share verified account data with lenders on their own terms. Here is how a practitioner would turn that data into better credit decisions, and the consent, data and fraud controls needed to do it safely.
hook:
  question: 'Guess the number: how much (in C$ millions) did Canadians report losing to fraud in 2025, according to the Canadian Anti-Fraud Centre?'
  min: 0
  max: 1000
  step: 1
  start: 300
  unit: C$ million
  answer: 704
  answer_label: More than C$704 million
  explain: The Canadian Anti-Fraud Centre received over 112,000 fraud reports in 2025 involving more than C$704 million in reported losses, up from about C$638 million in 2024. The Centre also estimates only 5% to 10% of fraud is reported, so any new data channel into lending needs fraud controls from day one.
  source_url: https://antifraudcentre-centreantifraude.ca/features-vedette/2026/02/top-fraud-2025-fraudes-plus-courantes-eng.htm
star:
  situation: A composite Canadian lender relies on bureau scores and uploaded statements, leaving thin-file applicants declined and manual income checks slow.
  task: Design a consent-based pilot using permissioned account data for affordability, with fraud and privacy controls before any model goes live.
  action: Build a consent ledger, validate data quality, score cash-flow features in shadow mode, and add ownership and mule-account checks.
  result: 'Illustratively: faster income checks, fewer manual files, and a modest relative cut in early-stage losses, all within model governance.'
process:
- title: Build the consent ledger
  detail: Record who agreed to share what, for which purpose and how long, plus revocations. This is your evidence under PIPEDA and provincial privacy law.
- title: Govern and minimise the data
  detail: Pull only what affordability needs, with lineage, ownership and quality checks. Extend third-party risk oversight to aggregators and data recipients.
- title: Engineer cash-flow features
  detail: Create income stability, obligation ratios and balance buffers. Test them in shadow mode against the current scorecard before changing decisions.
- title: Embed fraud and ownership checks
  detail: Match account-holder names, flag new or mule-like accounts and combine with FINTRAC-aligned identity verification.
- title: Validate and monitor the model
  detail: Document purpose, validate performance and fairness, set drift triggers, and keep a human override in line with OSFI model risk expectations.
calculator:
  title: How much analyst time could permissioned data save each year?
  inputs:
  - id: manual_files
    label: Files needing manual income review per month
    value: 1500
    min: 100
    max: 20000
    step: 100
    unit: files
  - id: minutes_saved
    label: Minutes saved per file with verified data
    value: 20
    min: 2
    max: 60
    step: 1
    unit: minutes
  - id: hourly_cost
    label: Loaded analyst cost per hour
    value: 45
    min: 20
    max: 120
    step: 1
    unit: C$
  formula: manual_files * minutes_saved / 60 * hourly_cost * 12
  result_label: Estimated annual analyst-time value
  result_unit: C$ per year
  basis: 'Illustrative model: files x minutes saved / 60 x hourly cost x 12 months. Inputs are placeholders, not benchmarks; it ignores build and run costs.'
roi:
- metric: Annual analyst-time value from faster income verification
  value: About C$270,000
  basis: 'Illustrative model: 1,500 files a month x 20 minutes saved x C$45 per hour x 12 months'
- metric: Annual credit-loss reduction on an unsecured book
  value: About C$300,000
  basis: 'Illustrative model: C$500 million book x 1.2% loss rate x 5% relative reduction'
- metric: Return on investment, year one and year two
  value: About 14% and about 128%
  basis: 'Illustrative model: C$570,000 annual benefit vs C$500,000 year-one cost and C$250,000 annual run cost'
myth_fact:
- statement: Canada's consumer-driven banking framework still rests on the original 2024 Act.
  fact: false
  explain: A first Consumer-Driven Banking Act was enacted in June 2024, but Bill C-15 repealed it and enacted a fuller Act, which received Royal Assent on March 26, 2026. The Bank of Canada, not the FCAC, now supervises the framework, and the supporting regulations were still in draft as of late 2026.
- statement: Under consumer-driven banking, lenders can pull any applicant's bank data without asking.
  fact: false
  explain: All data sharing is consumer-permissioned, and participants other than banks mandated to take part must be accredited by the Bank of Canada. Lenders must also meet privacy law obligations such as PIPEDA, so consent and purpose need to be evidenced.
- statement: OSFI's model risk guideline E-23 expects governance of models, including those using AI and machine learning.
  fact: true
  explain: OSFI published the final Guideline E-23 on September 11, 2025, with an effective date of May 1, 2027. It covers enterprise-wide model risk management, including AI/ML models, at federally regulated financial institutions.
image: media/consumer-driven-banking-what-permissioned-data-means-for/star-card.png
factcheck:
  status: needs-review
  summary: '6 corrected, 9 verified · Needs review: Final Consumer-Driven Banking Regulations and the staggered coming-into-force dates were not yet published as of December 2026; re-check the Department of Finance Canada and Bank of Canada pages before publication.; Confirm whether the intended audience (mid-sized consumer lenders) is federally regulated; OSFI B-10 and E-23 apply formally only to federally regulated institutions, and the text now presents them as benchmarks for others.; The Bank of Canada was consulting on draft accreditation guidelines (announced Nov 2, 2026); check whether final guidance has been issued.; The CAFC 2025 figure (''more than C$704 million'') comes from the CAFC Top 10 frauds page; the CAFC annual statistical report for 2025 may restate it slightly, as happened for 2024 (C$638 million headline vs C$643.7 million in the annual report).'
sources:
- title: Canadian Anti-Fraud Centre, Top 10 frauds in 2025
  url: https://antifraudcentre-centreantifraude.ca/features-vedette/2026/02/top-fraud-2025-fraudes-plus-courantes-eng.htm
- title: Competition Bureau Canada, Fraud Prevention Month news release
  url: https://www.canada.ca/en/competition-bureau/news/2025/02/fraud-prevention-month-to-focus-on-impersonation-fraud-one-of-the-fastest-growing-forms-of-fraud.html
- title: Office of the Privacy Commissioner of Canada, Issue Sheets on Bill C-15
  url: https://www.priv.gc.ca/en/privacy-and-transparency-at-the-opc/proactive-disclosure/opc-parl-bp/banc_20251204/is_20251204/
- title: Bank of Canada, Consumer-driven banking
  url: https://www.bankofcanada.ca/regulatory-oversight/consumer-driven-banking/
- title: Department of Finance Canada, Next steps on Consumer-Driven Banking (Nov 2026)
  url: https://www.canada.ca/en/department-finance/news/2026/11/canada-takes-next-steps-in-implementing-the-consumer-driven-banking-framework.html
- title: OSFI, Guideline E-23 Model Risk Management (2027)
  url: https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/guideline-e-23-model-risk-management-2027
- title: OSFI, Response to draft Guideline B-10 consultation feedback
  url: https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/osfi-response-draft-guideline-b-10-consultation-feedback-third-party-risk-management
- title: 'Office of the Privacy Commissioner of Canada, PIPEDA Principle 3: Consent'
  url: https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_consent/
- title: Blake, Cassels & Graydon, New Quebec privacy law obligations
  url: https://www.blakes.com/insights/new-quebec-privacy-law-obligations-coming-is-your/
- title: FINTRAC, Methods to verify the identity of persons and entities
  url: https://fintrac-canafe.canada.ca/guidance-directives/client-clientele/guide11/11-eng
linkedin_post: 'Every underwriting team has met the bank statement PDF that arrives rotated 90 degrees and cropped at the one line you needed.


  Canada''s consumer-driven banking framework is meant to retire that ritual. A first Act was enacted in 2024 and then replaced by a fuller one in March 2026, with the Bank of Canada as supervisor. Customers can consent to share verified account data with accredited parties instead of handing over passwords. The rules are still being finalised, so check the latest before you build.


  Three things I''d focus on as a risk practitioner:


  1. Build the consent ledger first. If you can''t show what a customer agreed to, the data isn''t an asset, it''s a liability.

  2. Put fraud checks in the same flow. Canadians reported more than C$704 million in fraud losses to the Canadian Anti-Fraud Centre in 2025, and richer data pipes attract richer attacks.

  3. Run cash-flow features in shadow mode and validate them against OSFI''s E-23 model risk expectations before they touch a decision.


  In my illustrative maths, the automation savings arrive first and the loss benefits come later and more modestly. That''s fine. Boring and durable beats exciting and fragile.


  If you could verify one thing automatically in your credit process tomorrow, what would it be?'
linkedin_shared: false
---

## The problem

Every lender has a favourite underwriting document. It is the bank statement PDF that arrives rotated 90 degrees, cropped at the one line that mattered, and somehow still takes an analyst 25 minutes to read.

That is the problem in a nutshell. Credit decisions in Canada lean heavily on bureau data, which is valuable but backward-looking and thin for newcomers, young borrowers and the self-employed. When bureau data runs out, lenders fall back on documents that are slow to review and easy to doctor.

Canada's answer is the consumer-driven banking framework. A first Consumer-Driven Banking Act was enacted in June 2024, and it was then repealed and replaced by a fuller Act through Bill C-15, which received Royal Assent on March 26, 2026. The idea is simple: a consumer can direct their financial institution to share their data with an accredited third party, with their consent, through a secure API-based standard rather than by handing over a password. The Department of Finance Canada estimates that approximately nine million Canadians currently share financial data through screen scraping, and the framework is designed to replace that with something safer and more accountable. The Bank of Canada will supervise participants and maintain a public registry. The regulations were pre-published in June 2026 and are not yet final, so before you build anything, confirm where the rules and timelines stand today with the Department of Finance Canada and the Bank of Canada.

For a risk team, the opportunity is verified, current, transaction-level data: income that actually lands, rent that actually gets paid, and cash buffers that actually exist. The risk is that a richer data pipe is also a richer attack surface. The Canadian Anti-Fraud Centre reported more than C$704 million in fraud losses for 2025, up from about C$638 million in 2024, and it estimates that only 5% to 10% of fraud is reported. Fraudsters follow data, so permissioned data without controls just moves the problem upstream.

## How I'd solve it

Here is the approach I would take, described through an illustrative scenario: a mid-sized Canadian consumer lender. This is a composite, not a real organisation, and the numbers are for explaining the maths, not reporting results.

The lender has a solid bureau-based scorecard, but about a third of unsecured applications need manual income and affordability review. Thin-file applicants are mostly declined, even though many look fine on cash flow.

**Step 1: Start with consent, not data.** I would build a consent ledger before touching a single transaction. It records who consented, to what purpose, for what period, and when it was revoked. Under PIPEDA (and Quebec's Law 25 where it applies), consent must be meaningful and purposes must be clear. If you cannot show a regulator or a customer exactly what they agreed to, you do not have consent, you have a hope.

**Step 2: Minimise and govern the data.** Pull only what affordability needs. I would apply disciplined data governance here: clear lineage, owners, quality checks and reconciliation. If you are federally regulated, OSFI's third-party risk guideline (B-10) matters too, since aggregators and data recipients become part of your risk perimeter. If you are not, it is still a handy benchmark.

**Step 3: Turn transactions into features.** Think income stability, the ratio of recurring obligations to inflows, overdraft frequency, and the minimum balance over 90 days. These are cash-flow features a credit officer would recognise, not a black box. I would run them in shadow mode alongside the existing scorecard first and compare decisions without changing any outcomes.

**Step 4: Put fraud controls in the same flow.** Permissioned data is only useful if the account belongs to the applicant. I would check account-holder name against application identity, look for newly opened accounts with suspiciously clean history, and flag inbound and outbound patterns typical of mule accounts. Pair this with FINTRAC-aligned identity verification, not instead of it.

**Step 5: Govern the model.** OSFI's updated model risk guideline (E-23) expects lifecycle governance, including for machine-learning models. It applies to federally regulated institutions from May 1, 2027, and is a sensible yardstick for everyone else. That means documented purpose, validation, monitoring, and a clear fallback. Fair-lending checks belong here too: cash-flow features can quietly proxy for things you did not intend.

In the scenario, the pilot is limited to unsecured lending, applicants opt in, and a human can always override.

## Benefit evaluation

I like to keep the maths on the back of an envelope, so here is an illustrative model. Treat every input as a placeholder you replace with your own.

**Automation.** Suppose 1,500 files a month need manual income review, and verified data saves 20 minutes per file. That is 500 hours a month. At a loaded cost of C$45 an hour, that is C$22,500 a month, or about C$270,000 a year. The people are not removed, they are redeployed to complex cases and customer conversations.

**Credit losses.** Take a C$500 million unsecured book with a 1.2% annual loss rate, which is C$6 million. If better affordability assessment reduces losses by a relative 5%, that is C$300,000 a year. That is deliberately modest. Larger gains can come from approving good thin-file customers who were previously declined, but that is revenue upside and I would not bank it until a shadow test shows it.

**Costs.** Assume C$500,000 in year one for build, consent tooling, vendor onboarding and validation, and C$250,000 a year to run afterwards.

Add the benefits (C$570,000) against year-one cost and you get a return of roughly 14%. In year two, against the run cost, it is about 128%. The shape matters more than the decimals: year one is about getting the foundations right, and the return shows up once the pipeline is stable.

There is also analytics value that does not fit neatly in a spreadsheet: early-warning signals on existing customers (with consent), better collections strategies, and cleaner audit trails. And a cost that is easy to miss on the other side: a single consent or privacy failure can wipe out several years of savings.

## Takeaways

- Permissioned data can improve affordability and thin-file decisions, but only if it is treated as a governed data product, not a feed.
- Build the consent ledger first. If you cannot evidence consent, you cannot defend the decision.
- Add account-ownership and mule-account checks in the same flow, because richer data attracts richer fraud.
- Run in shadow mode, validate against OSFI's model risk expectations, and keep a human override.
- Model the ROI honestly: automation pays early, loss reduction is modest, and upside from new approvals must be proven before it is counted.
