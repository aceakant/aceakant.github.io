---
title: What the Danske Bank Estonia case still teaches AML teams
slug: what-the-danske-bank-estonia-case-still-teaches-aml-teams
date: '2026-12-28'
category: Fraud Risk
status: draft
test_run: false
market: Denmark
scenario: a mid-sized Danish bank with a small foreign branch (a composite, not a real institution)
publish_at: null
review_issue: null
reminded: false
summary: The Danske Bank Estonia case is still the clearest Danish lesson in how fragmented data, weak oversight and ignored warnings let a risk grow for years. Here are the monitoring, data and governance controls that would have raised the alarm earlier, and a simple model of what they are worth.
hook:
  question: Roughly how many billions of euros flowed through Danske Bank's Estonian non-resident portfolio between 2007 and 2015?
  min: 0
  max: 500
  step: 10
  start: 100
  unit: EUR bn
  answer: 200
  answer_label: about EUR 200 bn
  explain: The 2018 Bruun & Hjejle investigation for Danske Bank put the combined incoming and outgoing flow for the non-resident customers it examined (about 15,000) at roughly EUR 200 billion over 2007-2015. The bank said it could not state how much of that flow was suspicious. At the DKK/EUR central rate of 7.46038, EUR 200 billion is roughly DKK 1.5 trillion.
  source_url: https://danskebank.com/-/media/danske-bank-com/file-cloud/2018/9/report-on-the-non-resident-portfolio-at-danske-banks-estonian-branch.pdf
star:
  situation: A composite Danish bank's small foreign branch grows fast on non-resident clients, running on its own local systems.
  task: Give group compliance and the board one early-warning view of branch risk, before profit hides it.
  action: Unify customer data, add corridor and network analytics, set branch KRIs, and track every warning to board closure.
  result: Illustratively, the first board escalation comes within one quarter, and analysts reclaim around 667 triage hours a month.
process:
- title: Unify customer and payment data
  detail: Bring branch customers, beneficial owners and transactions into one group-level store with common identifiers and lineage.
- title: Add corridor and concentration analytics
  detail: Track flows by corridor, top-customer share and non-resident income share, so unusual business models stand out.
- title: Map ownership and counterparty networks
  detail: Use graph analytics to link shared directors, addresses and counterparties, and surface clusters of related shell-like entities.
- title: Set branch KRIs with triggers
  detail: Define amber and red thresholds for each indicator. A red trigger escalates automatically to a named board-level owner.
- title: Track warnings to closure
  detail: Keep one register of whistleblower, audit and correspondent-bank warnings with owners, deadlines and ageing reported to the board.
calculator:
  title: How many analyst hours could better triage give back each month?
  inputs:
  - id: alerts
    label: Monthly alerts on high-risk corridors and non-resident customers
    value: 4000
    min: 500
    max: 20000
    step: 100
    unit: alerts
  - id: minutes
    label: Average analyst time per alert
    value: 25
    min: 5
    max: 90
    step: 5
    unit: minutes
  - id: auto_share
    label: Share of alerts auto-closed or fast-tracked by scoring
    value: 40
    min: 5
    max: 80
    step: 5
    unit: '%'
  formula: alerts * minutes * (auto_share / 100) / 60
  result_label: Analyst hours returned per month
  result_unit: hours
  basis: 'Illustrative model: hours saved = alerts x minutes per alert x share auto-closed or fast-tracked / 60. Inputs are assumptions, not benchmarks; replace them with your own queue data.'
roi:
- metric: Scale of the non-resident flows (2007-2015, in and out combined)
  value: about EUR 200 bn (roughly DKK 1.5 trillion)
  basis: Bruun & Hjejle report for Danske Bank, 19 September 2018; DKK conversion at the ERM II central rate of 7.46038 (Danmarks Nationalbank)
- metric: Analyst hours returned per month
  value: about 667 hours (about 8,000 a year)
  basis: 'Illustrative model: 4,000 alerts x 25 minutes x 40% auto-closed or fast-tracked / 60'
- metric: Annual capacity value redirected to high-risk cases
  value: about DKK 4.4 million
  basis: 'Illustrative model: about 8,000 hours x an assumed DKK 550 loaded hourly cost'
myth_fact:
- statement: The EUR 200 billion figure means all of it was confirmed to be laundered money.
  fact: false
  explain: The EUR 200 billion is the combined incoming and outgoing flow for the customers examined. The bank said it could not state how much of that flow was suspicious, so it was never proven to be all laundering.
- statement: The Estonian branch ran on a separate local IT platform rather than the group's own systems.
  fact: true
  explain: The 2018 Bruun & Hjejle report says the branch had its own IT platform. As a result it was not covered by the group's customer systems and monitoring, and the group had less insight into it.
- statement: The EU's new AML authority, AMLA, is based in Frankfurt and is due to directly supervise selected high-risk cross-border institutions from 2028.
  fact: true
  explain: AMLA was established by Regulation (EU) 2024/1620 and has its seat in Frankfurt. Direct supervision of selected entities is due to start in 2028, following a selection process in 2027.
image: media/what-the-danske-bank-estonia-case-still-teaches-aml-teams/star-card.png
factcheck:
  status: needs-review
  summary: '3 corrected, 8 verified · Needs review: The assumed loaded analyst cost of DKK 550/hour and the 1,700 productive hours per FTE are illustrative assumptions with no Danish source. They are labelled as such, but the author may want to replace them with an internal or published benchmark.; The statement that the branch''s profitability dulled risk signals is interpretive. The Danish FSA and the Bruun & Hjejle report discuss high profitability, but the exact phrasing was not checked line by line.'
sources:
- title: Danske Bank / Bruun & Hjejle, Report on the Non-Resident Portfolio (2018)
  url: https://danskebank.com/-/media/danske-bank-com/file-cloud/2018/9/report-on-the-non-resident-portfolio-at-danske-banks-estonian-branch.pdf
- title: Danske Bank, Estonia investigations conference call, 19 Sept 2018
  url: https://danskebank.com/-/media/danske-bank-com/file-cloud/2018/9/speech-from-conference-call-about-the-findings-of-the-estonia-investigations.pdf
- title: Danmarks Nationalbank, Questions regarding fixed exchange rate policy
  url: https://www.nationalbanken.dk/en/frequently-asked-questions/questions-regarding-fixed-exchange-rate-policy
- title: Finanstilsynet (Danish FSA), Decision on Danske Bank, 3 May 2018
  url: https://www.dfsa.dk/supervision/rulings/2018/decision-concerning-danske-banks-management-and-control-in-the-estonian-money-laundering-case
- title: Danske Bank, Investigations into the Estonian branch
  url: https://danskebank.com/investigations
- title: EUR-Lex, Regulation (EU) 2024/1624 summary
  url: https://eur-lex.europa.eu/legal-content/EN/LSU/?uri=OJ:L_202401624
- title: EUR-Lex, Regulation (EU) 2024/1620 (AMLA Regulation)
  url: https://eur-lex.europa.eu/eli/reg/2024/1620/oj/eng
- title: Finanstilsynet (Danish FSA), Whistleblower system page
  url: https://www.dfsa.dk/whistleblower/internal-wb
- title: Danske Bank, Findings of the Estonia investigations (press release)
  url: https://danskebank.com/news-and-insights/news-archive/press-releases/2018/pr19092018
linkedin_post: 'The Danske Bank Estonia case is now years old, and I still think it is one of the best AML case studies Denmark has.


  The headline number is about EUR 200 billion in combined incoming and outgoing flows for the non-resident customers examined at one small branch between 2007 and 2015. But the lessons are not about size. They are about structure.


  Three things I keep coming back to:


  1. If a branch runs on its own platform, group monitoring has a blind spot, however good the rules are.

  2. Corridor and concentration analytics ask the question single-payment alerts cannot: why is this unit moving so much money for so few customers?

  3. A warning is only a control if it has an owner, a deadline and a board that sees it ageing.


  Some alert queues behave like a smoke detector with a dying battery. Everybody hears the chirp, and nobody wants to fetch the ladder.


  The fix is not exotic: one data view, a few well-chosen KRIs, network analytics, and a register that does not let warnings disappear.


  In your organisation, if a red flag was raised in a small, profitable unit tomorrow, who would be obliged to answer for it, and by when?'
linkedin_shared: false
---

## The problem

People still ask about Danske Bank's Estonian branch, and I think it is because the case is not really about one bank. It is about what happens when a profitable corner of a business sits just far enough from the centre that nobody looks at it properly.

The headline figure comes from the investigation Danske Bank commissioned from the law firm Bruun & Hjejle, published in September 2018. It put the combined incoming and outgoing flow for the non-resident customers it examined (about 15,000) at roughly EUR 200 billion between 2007 and 2015. At the krone's peg to the euro (central rate 7.46038), that is around DKK 1.5 trillion. Not every krone of it was proven to be criminal, and it matters to say so. The bank said it could not state how much of the flow was suspicious, though most of the customers it had analysed were. That is plenty to learn from.

Where did it break down? I see four layers, and none of them is exotic.

**Data.** The branch operated on its own IT platform, separate from the group's. If group compliance cannot see a customer, a payment and a beneficial owner in one place, it cannot monitor them in one place.

**Monitoring.** Volume, customer type and geography were the warning signs. Non-resident companies, often in opaque ownership structures, moving large sums in foreign currency through a small branch is a pattern that a basic corridor and concentration report should flag.

**Oversight.** Finanstilsynet's May 2018 decision criticised the bank's governance and its management of money laundering risk. Warnings, including a whistleblower report at the end of 2013, did not travel to where they could change enough.

**Incentives.** The business was profitable, and profit is a very effective noise-cancelling headphone for risk signals.

Some alert queues behave like a smoke detector with a dying battery. Everyone hears the chirp and nobody wants to fetch the ladder. The Estonia lesson is that someone has to own the ladder.

## How I'd solve it

This is an illustrative scenario, not a description of any real institution. Picture a mid-sized Danish bank with a small foreign branch that has grown quickly by serving non-resident corporate clients. The branch is profitable and runs on its own platform. Head office gets a quarterly summary. Nobody is acting in bad faith; the structure just hides things.

Here is how I would approach it.

**1. Get one customer and payment view.** Before any model, I would bring branch customer, ownership and transaction data into a single group store. The principle is the one behind BCBS 239: you cannot govern risk you cannot aggregate. This step is unglamorous and it is the one that matters most.

**2. Monitor corridors, not just transactions.** Rule-based alerts catch individual payments. Corridor analytics ask a different question: why is this branch moving so much money, for so few customers, between these particular jurisdictions? I would add concentration measures (top-customer share of flows, non-resident share of branch income) and a velocity view by corridor.

**3. Map the networks.** Shell-company risk lives in relationships. Graph analytics on shared directors, addresses, nominee owners and counterparties will surface clusters that no single-account rule can see. GenAI can help here, by summarising ownership documents for analysts or drafting case narratives, but it should assist the investigator and never be the decision-maker.

**4. Set branch-level KRIs with hard triggers.** Examples: share of non-resident customers, share of income from high-risk corridors, volume of correspondent-bank enquiries, overdue KYC refreshes. Each has an amber and a red threshold, and red means automatic escalation to a named board-level owner, not a note in a pack.

**5. Track every warning to closure.** Whistleblower reports, audit findings and correspondent-bank questions go into one register with an owner and a due date. The board risk committee sees ageing, not just counts. Denmark's whistleblower law, which implements the EU directive, already pushes firms towards secure internal channels. The register makes sure the channel leads somewhere.

In the illustrative scenario, the first red KRI would trigger board attention within a quarter, not after years of accumulated flow. That is the point of the whole design: shorten the time between a signal and a senior person having to answer for it.

## Benefit evaluation

I want to be honest about what can and cannot be modelled. The big benefit, avoiding a failure of this scale, is real but cannot be forecast with a decimal point. The operational benefit can be sized, so let me show the arithmetic.

Assume, illustratively, that the branch and its related high-risk corridors generate 4,000 monitoring alerts a month, and an analyst spends 25 minutes on each. That is 100,000 minutes, or about 1,667 hours a month. If network and corridor scoring lets the team auto-close or fast-track 40% of the low-risk alerts, the saving is:

4,000 × 25 × 40% ÷ 60 ≈ **667 hours a month**, or about 8,000 hours a year.

At around 1,700 productive hours per analyst, that is roughly 4.7 full-time equivalents redirected to the cases that matter. At an assumed loaded cost of DKK 550 an hour, it is roughly DKK 4.4 million a year in capacity. All of this is an illustrative model, so replace the inputs with your own.

The analytics value is not just in the saving. Fewer false positives means analysts have time to look properly at the alerts that are real. The governance value is that escalation becomes a process rather than a personality. And the regulatory direction supports the investment. The EU's AML Regulation (2024/1624) applies from 10 July 2027, and the new EU Anti-Money Laundering Authority (AMLA) in Frankfurt is set to directly supervise selected high-risk cross-border institutions from 2028. Cross-border groups should assume the questions will get sharper, not softer.

## Takeaways

- **Data fragmentation is a risk in itself.** If a branch's customers and payments cannot be seen in one group view, monitoring is guesswork.
- **Monitor the business model, not just the transaction.** Concentration, corridors and non-resident share are early signals that rules on single payments will miss.
- **Escalation needs an owner and a clock.** Every warning should have a named owner, a due date and board visibility until it is closed.
- **Profit is not a control.** Treat unusually high returns from a small unit as a reason to ask more questions, not fewer.
- **Use automation to free up judgement.** Triage models and GenAI summaries should hand analysts more time for the hard cases, not replace their decisions.
