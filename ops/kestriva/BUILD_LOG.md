# Kestriva build log

## Night 1 of 11: Thu 17 Dec 2026
- Start 00:18 IST, end 00:46 IST, duration 0 h 28 m
- Built: growth engine, 10,097,629-record generator (3.48M customers, 3.09M accounts, 1.23M card and 1.42M loan applications, 0.41M wealth accounts, 0.47M cases; 24 months to Nov 2026), 27 monthly tables, 42 headline figures with plan, target and forecast, archive and freeze, checks framework, fault self-test.
- Checks: 71 of 71 passed; 7 of 7 planted faults caught. Page checks (desktop and phone) do not apply yet: there is no page.
- Brought forward: plan, target and forecast for every headline figure (due night 11), because tab 1 needs them.
- Left out on purpose: variance bridge and the chance-of-hitting-the-year gauge (with their tabs), public lock of history (launch day).
- Watch: fixed policy-rate differences make Thailand, Vietnam and Peru low earners; peers and benchmarks are not set yet (night 2).
- Next: night 2. Page shell (four tab groups, brand, disclosure, filters with channel), tab 1 Bank at a glance, AI notes by role; preview.

## Night 2 of 11: Fri 18 Dec 2026
- Start 00:22 IST, end 00:52 IST, duration 0 h 30 m
- Built: page shell (brand, disclosure, four tab groups with 13 tabs, filters for currency, region, market, business line, segment and channel), tab 1 Bank at a glance, AI notes for six roles (browser and worker, both live), page data script, peer ranges, year-end chance per business line.
- Tabs 2 to 13 open a short "being built" page with their headline figures; tab 8 has no headline figures yet (add in metrics.py on night 8).
- Checks: 79 of 79 data checks passed; page checks passed on desktop 1366 and iPhone 13 for all tabs, 8 currencies, every filter value and 3 combinations, with and without motion; screenshots reviewed. The live CEO note test passed (15 numbers checked).
- Fixed on the way: cut chart labels in rupees and dirhams, gap-to-plan sign when the plan is a loss, rounding of point gaps, CET1 in the severe downturn scenario.
- Watch: the health score (97) measures limits, not plan, so it can be high while 24 of 42 figures are off track. Year-end chances are near 0 or 100 because only December is left.
- Not exhaustively checked: the notes for the other five roles were not run live; only their facts and prompts were checked.
- Next: night 3. Tab 2 Customers and channels, tab 3 Accounts, payments and FX.

## Night 3 of 11: Sat 19 Dec 2026
- Start 00:22 IST, end 01:04 IST, duration 0 h 42 m
- Built: tab 2 Customers and channels (customer river, pass rate by channel, branch-to-digital motion chart, branch value by market, main bank, net new current accounts, customer value and pay-back by joining group, customer score and complaints); tab 3 Accounts, payments and FX (a day of payments with moving dots, heat clock, balances and margin by account type, pricing against rivals, money in motion, exchange income and where money travels, scam claims, steadiness of deposits with a withdrawal test). Both have headline figures with plan, forecasts, actions, tools, definitions and AI notes for six roles.
- Data: new table payment_income (exchange and transfer income, ties to the Payments & FX fee line). No frozen month changed.
- Checks: 92 of 92 data checks (94 with the deep rebuild), 7 of 7 planted faults caught; page checks passed on desktop 1366 and iPhone 13 for all tabs, currencies, filters and every choice button. Live CFO note on tab 3 passed (19 numbers checked).
- Went wrong: a late change to axis numbers broke the line and bar charts. It was pushed before the picture was looked at, was live on the unlisted preview for a few minutes, then fixed. page_check.js now fails if a chart is drawn outside its frame or an axis repeats numbers. Look at the pictures before every push, even after a small change.
- Not shown: share of the deposit market, because the dataset has no market size. The tab shows share by account type instead. The map of money sent comes from the smaller slice of payments.
- Watch: branch pay-back is over 10 years in six markets (thin margins in Thailand, Peru, Malaysia, Vietnam, the Philippines and Japan). Exchange margin falls in a straight line. Page checks take about 8 minutes: run them in the background.
- Next: night 4. Tab 4 Premium, wealth and cross-sell, stage 2 checks, preview.

## Night 4 of 11: Sun 20 Dec 2026
- Start 00:22 IST, end 00:56 IST, duration 0 h 34 m
- Built: tab 4 Premium, wealth and cross-sell (products per customer, product constellation with moving lights, moves up to premium and who is ready, what moved client investments, advised against self-directed clients, first-time investors, a thousand customers offered against the control group, which offers pay with a range, next best offer by segment, a planner for better-aimed offers, Wealth Management results, forecasts, actions, tools, definitions, AI notes for six roles).
- Data: five new tables (products_held, premium_ready, investor_pool, wealth_segment, offers_segment). All earlier tables came out byte for byte the same.
- Stage 2 checks: 115 of 115 data checks (92 with the deep rebuild), 7 of 7 planted faults caught; page checks passed on desktop 1366 and iPhone 13 for all four tabs, currencies, filters and buttons; pictures looked at before the push. Live note for the Chief AI and Data Officer on tab 4 passed (19 numbers checked).
- Fixed on the way: axis labels cut by a few pixels in Singapore and Australian dollars; account colours now match between tabs 3 and 4.
- Watch: the best offer for two segments is a personal loan, before credit losses, so the planner has a "No extra lending" choice. Regions differ little in lift and months to reach. The plan for AI hours saved (9,581) is far below actual (27,385), because the plan was set before the tools went live: look at it on night 10.
- Next: night 5. Tab 5 Card acquisition journey (10 gates).

## Night 5 of 11: Mon 21 Dec 2026
- Start 00:22 IST, end 00:59 IST, duration 0 h 37 m
- Built: tab 5 Card acquisition journey (ten gates as a constellation with moving lights, each gate up close with its owner, time, cost and 24-month pass rate, all gates side by side, channels compared, pass rate by channel and gate, approve/decline/ask a person, two-score grid, underwriter with and without the AI document verifier, time to the virtual card, customers without a credit history, fraud at the gate, offer limit and price, a planner for the last steps, places, forecasts, actions, tools, definitions, AI notes for six roles).
- Data: five new tables (card_journey, card_speed, card_desk, card_offer, card_cost). All earlier tables came out byte for byte the same.
- Checks: 129 of 129 data checks with the deep rebuild, 7 of 7 planted faults caught; page checks passed on desktop 1366 and iPhone 13 for all five tabs, currencies, filters and buttons; pictures looked at before the push. Live COO note on tab 5 passed (15 numbers checked). The other five roles: only their facts were checked.
- Fixed on the way: the COO note quoted a loan figure without saying it was about loans; loan figures are now labelled in this tab's facts (changed after the full page check, then checked on its own for all six roles). An action that advised lowering the cut-off for people who are already all approved was rewritten.
- Watch: cost per gate is shared out by set effort weights, so the total ties to Card Services cost but the split is a setting. Take-up of the offer and first use hardly differ by card tier or channel (except pre-approved). "Within an hour" has not moved in a year although the average wait fell. Partners are one channel: the dataset has no split by partner.
- Next: night 6. Tab 6 Loan journeys (home, auto, personal, SME by channel), stage 3 checks, preview.

## Night 6 of 11: Tue 22 Dec 2026
- Start 00:22 IST, end 01:00 IST, duration 0 h 38 m
- Built: tab 6 Loan journeys (a loan picker with home, auto, personal and small business side by side; the loan race with moving lights; what happens to every 100 applications; time to money by band and by step; pass rate by loan and by channel; all ten gates; channels compared; approve, decline or ask a person; why the money paid out changed; underwriter with and without the AI document verifier; rate and take-up; loan as a share of the home's value; customers without a credit history; fraud; a planner for a faster journey; places, forecasts, actions, tools, definitions, AI notes for six roles).
- Data: six new tables (loan_journey, loan_time, loan_speed, loan_desk, home_ltv, loan_cost). All earlier tables came out byte for byte the same.
- Stage 3 checks: 142 of 142 data checks with the deep rebuild, 7 of 7 planted faults caught; page checks passed on desktop 1366 and iPhone 13 for all six tabs, currencies, filters and buttons; pictures looked at before the push. Live Chief Risk Officer note on tab 6 passed (19 numbers checked). The Chief Compliance Officer note has not been run live yet.
- Fixed on the way: a sentence that said few customers without a credit history take a home loan was wrong and was replaced (their share is the same as everyone's); an offer table was cut on desktop; average loans now show in full. The first run stopped because a new check did not allow for cells that hold only older loans; the check was corrected, not the data.
- Watch: regions hardly differ in the share decided without a person (68% in each). Late rates do not depend on the loan's share of the home's value, because the dataset does not link the two, so the tab shows the mix only. On a phone, two of the three step marks on the personal loan lane sit under the finish circle. The business line filter does not change this tab; the loan picker does that job.
- Next: night 7. Tab 7 Cards and connected commerce (card book, spend, rewards, travel and offers, instalment plans, new card proposal with break-even).

## Night 7 of 11: Wed 23 Dec 2026
- Start 00:22 IST, end 00:47 IST, duration 0 h 25 m
- Built: tab 7 Cards and connected commerce (tier picker for Classic, Rewards and Premium; spend and balances by tier; what a card balance earns, a waterfall from interest to net income in money or as a share of balances; card losses against plan with late and charged-off rates by tier; where card spend goes, a flow with moving lights into instalment plans, travel, partner offers and everything else; main card, used and paying interest by tier; limit increases; what rewards cost against interchange; travel, offers and our shop; instalment plans; three tiers side by side; a new-card planner with fee, rewards, cards won and cost to win, five-year profit and break-even month; Card Services and Connected Commerce as businesses; places, forecasts, actions, tools, definitions, AI notes for six roles).
- Data: no new table and no change to the generator; tab7.json is built from cards, credit_book, profit, commerce, card_cost and card_journey. No frozen month changed.
- Checks: 145 of 145 data checks (4 new for tab 7: headlines rebuilt, card balances equal the card book, fee parts add to Card Services fees within 0.001%, commerce revenue equals Connected Commerce fees, line results equal tab 1, cards won and their cost equal tab 5); page checks passed on desktop 1366 and iPhone 13 for all seven tabs, currencies, filters and buttons; pictures looked at before the push. Live CFO note on tab 7 passed (20 numbers checked, 2 wordings corrected by the checker).
- Fixed on the way: draw names clashed with tab 2 (both used "c-"), which would have broken tab 2; tab 7 now uses "cc-" and the README says how to check. The wording scan caught a word that is part of a real bank's name; the sentence was reworded. The headline said "kept −" when a place made a loss; it now says "lost".
- Watch: instalment plans are always 4.5% of spend and their fee 3.5%, so that share never moves. The CFO note leaned on whole-bank figures more than the card figures; the facts were there. The planner's spend response to rewards and the timing of losses are stated assumptions, not data. Charged-off rates by tier are before recoveries, so they sit above the headline net rate.
- Next: night 8. Tab 8 Scorecards and cut-offs (add its headline figures in metrics.py), stage 4 checks, preview.

## Night 8 of 11: Thu 24 Dec 2026
- Start 00:22 IST, end 01:01 IST, duration 0 h 39 m
- Built: tab 8 Scorecards and cut-offs (register of the six scorecards with Gini now and in their first six months, KS, drift, bands in order, status and owner; one scorecard up close: strength over time, bad met against good given up, bad rate by band, band mix against the first six months; the two-score matrix for cards or loans with a cut-off planner you move by tapping cells, swap-ins and swap-outs; reject inference with a "declined are worse than the fit" setting; champion and challenger test size and months to read; fairness by age band and region with approval against bad rate; regions compared; forecasts, actions, tools, definitions, AI notes for six roles).
- Data: three new headline figures in metrics.py (application scorecard Gini, early bad rate, approval gap across age bands), now 45. Every table in mart/ and every earlier headline row came out byte for byte the same; only the headline file's fingerprints were refrozen (reason logged). Figures that need an outcome six months on start in June 2025 and have a plan from 2026; nothing is filled in on the page.
- Stage 4 checks: 151 of 151 data checks with the deep rebuild (6 new for tab 8: headline copies, page Gini equals the headline for bank and regions, early bad rate and age gap rebuilt, matrix and fairness count the same decisions and outcomes, no cell grows, reject inference gives back the known bad); page checks passed on desktop 1366 and iPhone 13 for all eight tabs, currencies, filters and buttons; pictures looked at before the push. Live Chief Compliance Officer note on tab 8 passed (14 numbers checked, 6 wordings corrected by the checker): the first live run for that role.
- Fixed on the way: the small line in a headline card broke when early months had no figure; "Gini at first" for a region was too noisy over three months, so it now pools six; the planner showed swaps at today's cut-offs, so cells the line does not cross now keep today's decisions; a cut axis label.
- Watch: drift is close to zero for every scorecard, because the synthetic dataset does not move who applies. The collections scorecard has bands out of order at the safe end. The thin-file scorecard is weak (Gini about 19%). The approval gap by age is mostly matched by higher bad rates for 18–25s. The CCO note leaned on whole-bank figures (scams, complaints) as well as the tab's. The "declined are worse" factor and the champion test sizes are stated assumptions.
- Next: night 9. Tab 9 Portfolio and credit cost, tab 10 Collections and recoveries.
