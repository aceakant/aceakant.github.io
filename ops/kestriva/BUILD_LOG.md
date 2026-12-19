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
