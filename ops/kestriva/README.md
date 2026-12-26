# Kestriva Bank: data engine

About 10 million records of a synthetic dataset, built month by month, then summarised for the command centre.

| File | Job |
| --- | --- |
| config.py | Markets, business lines, targets, lists, seed, opening record counts |
| engine.py | Growth engine: world cycle and regional shocks, turned into rates, unemployment, demand and fraud pressure per market |
| generate.py | Builds every record and the monthly tables (about one minute) |
| metrics.py | The 42 headline figures: formula, plan, target, 12-month forecast with a range, status |
| archive.py | Fingerprints of every frozen month; quarterly archive for months older than 24 |
| checks.py | The checks; `--deep` also proves that adding months leaves history alone |
| peers.py | Peer ranges shown on the page (settings inside the synthetic dataset) |
| build_pages.py | Writes the page files in site/static/kcc/data/ from mart/ and out/ |
| page_check.js | Opens the built page on desktop and phone: every tab, filter and currency |
| board_pack.js | Prints tab 13 of the built page to `site/static/kcc/board-pack.pdf` (whole bank, US dollars) |
| selftest.py | Plants seven faults and confirms the checks catch them |
| review.py | Prints the economics for a human read |
| run.py | All of the above in order; replaces nothing unless every check passes |

    pip install -r requirements.txt          # exact versions: another numpy could shift the random draws
    python run.py "reason"                   # build phase: may refreeze history, reason is logged
    KESTRIVA_LAST=2026-12 python run.py      # monthly update: adds a month, earlier months must match (also raise LAST in config.py)
    python archive.py publish                # on public launch day: history locks for good

## For the nights that build tabs
- Read `out/headlines.json` (bank), `out/headlines.csv.gz` (region, market, business line) and `out/forecast.csv.gz` for every headline figure. Never work one out again in a tab.
- Read `mart/*.csv.gz` for charts; `TABLES.md` lists every table and column, `mart/about.json` the names behind the numbers.
- Page files go to `site/static/kcc/data/`, one per tab, written by a script in this folder so they can be rebuilt.
- A fix goes into the generator or metrics.py, never into one page. Extra columns can be added to a table without touching frozen ones.
- Same results need an x86-64 machine with AVX2 (tested with and without AVX-512). If frozen months do not match, stop: publish nothing.

## How the numbers fit
- Products belong to customers of the same market; a customer with a live loan or card cannot leave.
- Business lines are funded at each market's policy rate, so their net interest income adds exactly to the bank's.
- Equity is shared by risk-weighted assets; dividends hold CET1 near 14%.
- The yearly plan is set each January from the December level and never looks ahead. The plan for 2027 appears once December 2026 is added.
- AI tools go live inside the data: contact-time optimiser Sep 2025, support reply assistant Jun 2025, document verifier Jan 2026, investigator data assistant Apr 2026.
- The draw for late 2026 is a downturn, so several figures sit behind plan in November 2026. That is the story, not a fault.

## The page (from night 2)
- Template `site/templates/bank-command-centre.html`; code in `site/static/kcc/`: `runtime.js` (data loading and redraw), `core.js` (formats, filters, tabs, plan layer, shared cards), one file per tab (`glance.js` is tab 1, `customers.js` tab 2, `accounts.js` tab 3, `wealth.js` tab 4, `cardjourney.js` tab 5, `loanjourney.js` tab 6, `cards.js` tab 7, `scorecards.js` tab 8, `portfolio.js` tab 9, `collections.js` tab 10, `fraud.js` tab 11, `teams.js` tab 12, `results.js` tab 13), `kcc.css`.
- To add a tab: write its data file in `build_pages.py` and list it in `runtime.js` (SOURCES); add `<section class="tab" id="tab-NAME" hidden>` to the template; set the tab's fifth value to `true` in `K.TABS`; add the script name in `base.html`; add its checks to `pages()` in `checks.py`.
- `K.at(T, key)` gives a headline figure for the chosen filters with plan, forecast and status. Mark each card with `data-follows="region market ..."`: it then says which chosen filters do not change it.
- Night order: `python build_pages.py`, `python checks.py mart out`, `python3 ../../site/build.py`, `node page_check.js /tmp/shots`, then look at the pictures.
- AI notes: roles live in `worker/analyst/src/note.js` (NOTE_ROLES); the facts each role gets are in `ROLE_KEYS` in `glance.js`.
- Shared pieces for new tabs are in `core.js`: `K.seg` (choice buttons), `K.factGrid`, `K.table`, `K.lines` (lines or stacked bars with a crosshair), `K.key`, `K.note` (AI note box) and `K.tabFacts` (the facts a note starts from; the worker keeps 40 facts of 160 characters). In `build_pages.py`, `headline_block` copies a tab's headline figures and `grid` turns a monthly table into page arrays. Colours for categories are `K.S` (checked for colour-blind readers, dark and light); regions keep `K.C`.
- Customer value by joining group (tab 2) gives every customer the bank's average margin for the month; only the cost to win and the number who stay differ by group.
- Cross-sell tables (from night 4) are made in `cross_sell` in `generate.py` from the month-end records. `products_held.held` is a set of bits: 1 everyday account, 2 premium account, 4 credit card, 8 loan, 16 investments. `offers_segment` splits each market's offers by segment with its own seed (20) and always adds back to `offers`.
- Adding a table never needs a new draw in an existing seed. Before a refreeze, compare the rebuilt files in `mart/` with the old ones byte for byte.
- Card journey tables (from night 5) are made in `card_journey` in `generate.py` and draw nothing: `card_journey` (gates by market, channel, segment), `card_speed` (time to the virtual card), `card_desk` (underwriter with and without the AI document verifier), `card_offer` (tier, limit) and `card_cost`. Night 6 can reuse the same function for loans by changing the product filter.
- `card_cost` shares out the part of Card Services cost that applications drive (the 9 x applications term in the cost driver). The effort weights are `CARD_WORK`, the marketing weights `CARD_MKT`. Gate 0 is marketing.
- "Checked" at a gate is not always everyone who arrives: the bureau gate skips customers with no credit history, the thin-file gate sees only them, the underwriter sees only referred cases. `seen` in `cardjourney.js` holds that rule.
- Loan journey tables (from night 6) are made in `loan_journey` in `generate.py` and draw nothing: `loan_journey` (gates by market, loan, channel, segment), `loan_time` (four parts of the time to money), `loan_speed`, `loan_desk`, `home_ltv` and `loan_cost` (the application part of Home Lending, Auto & Personal Lending and Business Banking). In `tab6.json` the time at a gate is in minutes, so small cells do not round to zero.
- `K.J` holds helpers that `cardjourney.js` shares with later tabs (durations, chance ranges, place lists). A sentence on a page that explains a figure must be checked against the data, not only the figure in it.
- `run.py "reason"` clears the archive before it checks. If a check then fails, run `git checkout archive` before trying again, or the log of reasons is lost.
- Tab 7 (from night 7) needs no new table: `tab7` in `build_pages.py` reads `cards` (by tier), the card part of `credit_book`, `profit` for Card Services and Connected Commerce, `commerce`, and `card_cost` with `card_journey` for the cost to win a card (the same figure as tab 5). Card Services fees are interchange - rewards + card fees + 3.5% of instalment plans, exactly as in `generate.py`.
- Draw names must be unique across tabs: tab 2 uses `c-`, so tab 7 uses `cc-`. Check with `grep -o 'data-draw="[^"]*"' site/templates/bank-command-centre.html | sort | uniq -d` before adding a tab.
- The new-card planner in `cards.js` (`unit`, `model`) is a set of stated assumptions on top of the data: cards won evenly over year 1, balances build over about three months, losses start after six, 1.5% more spend for each 0.1 point of rewards (capped at 30%).
- Tab 8 (from night 8) needs no new table: `tab8` in `build_pages.py` reads `scorecards`, `fairness` and `score_matrix`. Three headline figures were added in `metrics.py` (`sc_gini`, `early_bad`, `age_gap`); only the headline file's fingerprints were refrozen, every table in `mart/` stayed byte for byte the same.
- A headline figure that is not a ratio of sums takes `calc=` in `H(...)`: a function of one scope's rows that returns a value per month (`gini3`, `age_gap`). Tables kept by region only (`scorecards`, `fairness`) give bank and region views; on the page a chosen market shows its region.
- Figures that need an outcome six months on are empty before June 2025, and their plan starts in 2026 (no plan for a year whose December was not yet known). The gap is filled only to fit plan and forecast, never shown.
- Gini and KS on tab 8 pool the latest three months of known outcomes, as the headline does; drift (PSI) compares each month's band mix with the first six months. Both are worked out in `build_pages.py`, not in the page.
- Reject inference (`infer` in `build_pages.py`): a logistic fit of bad odds = bureau band effect x application band effect on the last 12 months of known outcomes, per product. A check proves it gives back the known bad on the approved cells. The page's "worse than the fit" factor (default 1.25) is a stated assumption.
- The cut-off planner keeps today's decisions in every cell its line does not cross; a cell moved inside is approved at the rate of the best cell today.
- Tabs 9 and 10 (from night 9) need no new table and no new headline figure. `tab9` in `build_pages.py` reads `credit_book` (by market and product), `vintages`, the behaviour scorecard in `scorecards`, `market_conditions` and the credit part of `profit`; `tab10` reads `collections`, the late and charged-off parts of `credit_book`, the Collections team in `teams`, Collections cases in `cases` and the contact-time optimiser in `ai_tools`.
- Lateness states in `generate.py`: 1 up to date, 2 1–30 days, 3 31–60, 4 61–90, 5 90+, 6 charged off, 7 closed. `rolled_in_k` counts loans that moved one stage later into stage k this month; `cured_k` loans in stage k last month that are up to date now. A roll rate is `rolled_in_(k+1)` / `loans_k` of the month before. `collections.accounts` for a stage equals the book's `loans_k` of the month before exactly; `collections.cured` can be a little above the book's `cured_k`, because a loan brought up to date can then close in the same month.
- Vintages: `vint[c][booked month][months on book]` comes from the snapshot taken `months on book` months after booking; cells after the latest month are `null`. They are kept by region.
- Credit cost by product (`prod` in `tab9.json`) uses the headline formulas and `plan_for` from `metrics.py` on each product, for the bank and each region. Plans by product are not headline figures; the bank's headline stays the one in `out/`.
- Draw names: tab 9 uses `pf-`, tab 10 `co-`; element ids `c9-` and `c10-`. The stage what-if (tab 9) and the reach planner (tab 10) are stated assumptions on top of the data: moved balances take today's cover of their new stage; extra customers reached promise and keep at today's rates, and an account brought back would otherwise follow today's roll rates to charge-off.
- `KCC_TABS=portfolio,collections node page_check.js /tmp/shots` checks only the tabs named, for quick work; the full run before a push checks every tab.
- Tabs 11 and 12 (from night 10) add one table and no headline figure. `audit` (internal audit findings by region and area: raised by severity, fixed, fixed late, open, high open, overdue) is made in `audit_month` in `generate.py` from its own seed (21) and draws nothing from the other seeds; every earlier table stayed byte for byte the same. Open = open last month + raised - fixed, checked every month. Findings open at the start come from `audit_open`.
- `tab11` in `build_pages.py` reads `cases` (by market and kind of case), `credit_journey` (application fraud by market, product and channel), `transactions`, the fraud loss in `profit`, `audit`, the Financial crime team and the AI investigator data assistant. `tab12` reads `teams` (all eight), `technology`, `ai_tools`, `branches`, technology and people cost in `profit` and customers by market. `live` in `tab12.json` gives the month each AI tool went live.
- Draw names: tab 11 uses `fr-`, tab 12 `te-`; element ids `c11-` and `c12-`. Count charts with small numbers use `fi` as their format, so axis numbers never repeat.
- Stated assumptions: the fraud planner takes a fraudulent application that gets through to draw the average amount of the application fraud cases opened and lose all of it; the team planner uses the bank's people cost over its staff, not a team's own pay. Work per person is not shown for decision science and technology, whose work is counted in models and systems looked after.
- Tab 13 (from night 11) adds two headline figures in `metrics.py`, `rotce` (return on tangible equity) and `tbv` (tangible book value), both from `balance_sheet`, bank only; now 47. Every table in `mart/` stayed byte for byte the same; only the headline file's fingerprints were refrozen. Medium-term ambitions (from January 2027) are `AMBITIONS` and `AMBITION_GROWTH` in `config.py`.
- `tab13` in `build_pages.py` writes the profit parts by market and line (revenue, operating cost, credit cost and net income are added up on the page, so they always tie), the bank's balance sheet, policy rates and the calendar quarters inside the live months (`quarters`, with `full`). `headline_block(..., lines=True)` adds the business-line view. The page also reads `tab1.json` for plans by line and place, the chance of the year's plan and the scenario model (`K.scenario`, presets `K.PRE`).
- Bridges on tab 13: gap to plan by business line (the plan is linear in the data, so line plans add to the place's plan; checked) and what moved net income (`K.bridge`): volume = change in risk-weighted assets x last year's revenue per 1 of them; mix = the same at each market and line's own rate less volume; market rates = last year's net interest income x the bank's sensitivity (rate_up_100bp / 12 / net interest income) x the change in policy rates; price = the rest of the revenue change; risk = credit cost and fraud; costs; tax; one-offs (none in the data). The steps add up exactly by construction.
- Draw names: tab 13 uses `rs-`, element ids `c13-`. The stress test runs four presets of the tab 1 scenario planner for a year.
- Board pack: after the page checks pass, `python3 site/build.py && node ops/kestriva/board_pack.js && python3 site/build.py`. "Print this tab" on the page switches to the light theme for printing.
- Monthly update (first Friday of each month): `KESTRIVA_LAST=YYYY-MM python run.py` (and raise `LAST` in `config.py`), `checks.py`, site build, `page_check.js`, `board_pack.js`, look at the pictures, push only if every check passes. In January, April, July and October the quarter just closed appears complete on tab 13.
