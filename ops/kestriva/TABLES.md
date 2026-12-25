# Monthly tables in mart/ (2024-12 to 2026-11)

Numbers in the first columns are positions in the lists in `mart/about.json` (dims). Money is in US dollars, for the month or at month end.

| Table | Rows | Split by | Figures |
| --- | --- | --- | --- |
| accounts | 3,600 | market, acct | accounts, opened, closed, quiet, upgraded_in, upgraded_out, balance, average_balance, interest_paid, rate_paid, rate_rivals, fees, insured_balance, top1pct_balance, stress_outflow_30d, money_moved, money_kept |
| accounts_channel | 4,320 | market, channel | opened, closed, accounts, balance |
| ai_tools | 76 | aitool | uses, hours_saved, accuracy_pct, value, run_cost |
| audit | 639 | region, audit | raised_high, raised_medium, raised_low, closed, closed_late, open, open_high, overdue, opened_before, months_open |
| balance_sheet | 24 | bank | loans, deposits, other_assets, average_loans, average_deposits, average_other_assets, loan_interest, other_interest, deposit_interest, net_interest_income, opening_equity, net_income, dividends, equity, intangibles, rwa, liquid_assets, outflow_30d, inflow_30d, rate_up_100bp, reserve |
| branches | 720 | market | branches, staff, visits, branch_sales, digital_sales, all_sales, cost, customers_in_reach |
| card_cost | 47,407 | market, channel, gate | cost |
| card_desk | 1,050 | market, with_ai | referred, approved, hours, fraud, fraud_caught, observed, late |
| card_journey | 12,920 | market, channel, segment | applications, passed_1, passed_2, passed_3, passed_4, passed_5, passed_6, passed_7, passed_8, passed_9, passed_10, hours_1, hours_2, hours_3, hours_4, hours_5, hours_6, hours_7, hours_8, hours_9, hours_10, thin_checked, thin_passed, thin_booked, auto_approved, auto_declined, referred, referred_approved, ai_documents, approved, booked, limits, fraud_attempts, fraud_caught, fraud_missed, fraud_false_stop, observed, late, thin_observed, thin_late, referred_observed, referred_late |
| card_offer | 2,160 | market, tier | offered, accepted, activated, limit_offered, limit_accepted |
| card_speed | 21,502 | market, channel, route, speed | cards, hours |
| cards | 2,160 | market, tier | cards, opened, active, top_of_wallet, revolvers, sales_volume, balance, limits, limit_increases, limit_added, interest, interchange, rewards, card_fees, instalment_volume, charge_off, past_due_30 |
| cases | 5,760 | market, case | opened, confirmed, closed, waiting, days_to_close, closed_late, amount, loss |
| cohorts | 900 | cohort, segment | joined, customers, main_bank |
| collections | 2,880 | market, bucket | accounts, contacted, promised, kept, cured, balance, cured_balance, cost, hardship_plans |
| commerce | 720 | market | card_sales, travel_bookings, offer_sales, rewards_spent, revenue |
| credit_book | 3,600 | market, product | loans, balance, average_balance, interest, balance_1, loans_1, balance_2, loans_2, balance_3, loans_3, balance_4, loans_4, rolled_in_1, cured_1, rolled_in_2, cured_2, rolled_in_3, cured_3, rolled_in_4, cured_4, charged_off, charge_off, recovered, closed, due, stage1, stage2, stage3, reserve_1, reserve_2, reserve_3, reserve, reserve_build, ltv_weighted, hardship |
| credit_journey | 21,513 | market, product, channel | applications, passed_1, passed_2, passed_3, passed_4, passed_5, passed_6, passed_7, passed_8, passed_9, passed_10, hours_1, hours_2, hours_3, hours_4, hours_5, hours_6, hours_7, hours_8, hours_9, hours_10, thin_checked, thin_passed, auto_approved, auto_declined, referred, referred_approved, ai_documents, approved, booked, amount, hours_booked, fraud_attempts, fraud_caught, fraud_missed, fraud_false_stop |
| customers | 21,600 | market, segment, channel | started, documents_passed, ekyc_passed, checks_passed, joined, funded, customers, left, digital_active, mobile_active, main_bank, branch_visits, complaints, nps_answers, promoters, detractors |
| fairness | 1,320 | region, card, age | decided, approved, auto_approved, observed, bad |
| home_ltv | 3,234 | market, ltv_band | loans, amount |
| investor_pool | 2,160 | market, segment | customers, balance |
| loan_cost | 181,484 | market, product, channel, gate | cost |
| loan_desk | 4,197 | market, product, with_ai | referred, approved, hours, fraud, fraud_caught, observed, late |
| loan_journey | 44,911 | market, product, channel, segment | applications, passed_1, passed_2, passed_3, passed_4, passed_5, passed_6, passed_7, passed_8, passed_9, passed_10, hours_1, hours_2, hours_3, hours_4, hours_5, hours_6, hours_7, hours_8, hours_9, hours_10, thin_checked, thin_passed, thin_booked, auto_approved, auto_declined, referred, referred_approved, ai_documents, approved, booked, amount, amount_offered, amount_accepted, fraud_attempts, fraud_caught, fraud_missed, fraud_false_stop, observed, late, thin_observed, thin_late |
| loan_speed | 34,445 | market, product, channel, speed | loans |
| loan_time | 16,698 | market, product, channel | loans, hours_checks, hours_underwriter, hours_offer, hours_payout |
| market_conditions | 720 | market | rate, unemployment, demand, fraud_pressure, rival_rate_extra, marketing, price_gap, arrears_pressure |
| offers | 4,320 | market, offer | offered, opened, taken, control, control_taken, value |
| offers_segment | 14,400 | market, offer, segment | offered, opened, taken, control, control_taken, value |
| payment_income | 720 | market | fx_value, fx_income, transfer_value, transfer_income |
| premium_ready | 2,160 | market, acct | accounts, balance |
| products_held | 67,095 | market, segment, held | customers, main_bank |
| profit | 5,760 | market, line | net_interest_income, fee_income, revenue, people_cost, technology_cost, marketing_cost, other_cost, fraud_loss, operating_cost, net_charge_off, reserve_build, credit_cost, profit_before_tax, tax, net_income, equity, rwa |
| score_matrix | 1,437 | card, bureau_band, application_band | scored, approved, observed, bad |
| scorecards | 7,189 | region, scorecard, band | scored, observed, bad |
| teams | 960 | region, team | work_items, work_hours, capacity_hours, staff, on_time_pct |
| technology | 24 | bank | uptime_pct, downtime_minutes, major_incidents, minor_incidents, releases, failed_releases, technology_cost, customers |
| transaction_stream | 300,000 | day, hour, market, txtype, txch, segment, to_market | amount |
| transactions | 20,880 | market, txtype, txch | count, value |
| transactions_hour | 20,160 | region, weekday, hour | count |
| transactions_segment | 4,320 | region, txtype, segment | count, value |
| vintages | 7,500 | booked_month, region, product | loans, ever30, ever60, charged_off, original |
| wealth | 1,440 | market, advised | accounts, opened, closed, first_time, opening_assets, market_move, inflow, outflow, assets, fees, clients_affluent, advisors |
| wealth_segment | 2,160 | market, segment | accounts, opened, first_time, assets |
