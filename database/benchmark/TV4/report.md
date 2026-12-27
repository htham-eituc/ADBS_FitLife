# TV4 · Revenue, loyalty and sales query performance

> Submission mapping: historical migration numbers below refer to the original
> measured runs. Functional changes now live in `002_finalize_schema.sql`;
> former 008 indexes are in `003_optimized_schema.sql` section 1, former
> 015 package index in section 2, and former 017 CHECKIN optimization in
> section 3. Captured results have not been rerun or relabelled.

## SQL benchmark results

All eight queries returned the same rows and values as the baseline. Total elapsed time fell from 2,110 ms to 1,020 ms across the eight recorded runs. S3 covers revenue only.

| Scenario | Baseline (ms) | Final (ms) | Saved (ms) | Reduction |
|---|---:|---:|---:|---:|
| S3 · Revenue | 397 | 212 | 185 | 46.60% |
| S4 · Member loyalty | 544 | 297 | 247 | 45.40% |
| S7 · Plan and product sales | 1,169 | 511 | 658 | 56.29% |
| **Eight queries** | **2,110** | **1,020** | **1,090** | **51.66%** |

Each query contributes one elapsed time from SSMS Messages. The final times use **After 2** for S3 and **After** for S4 and S7. The total excludes summary refreshes, payment processing and index maintenance. Actual workload costs depend on query frequency and concurrent activity.

### Query results by scenario

| ID | Query | Rows | Logical reads | Read reduction | CPU (ms) | Elapsed (ms) | Elapsed time reduction |
|---|---|---:|---:|---:|---:|---:|---:|
| S3.1 | Revenue over time | 178 | 2,135 → 13 | 99.39% | 219 → 0 | 294 → 160 | 45.58% |
| S3.2 | Revenue by branch | 12 | 2,135 → 5 | 99.77% | 94 → 0 | 103 → 52 | 49.51% |
| S4.1 | Spending and points | 1 | 1,151 → 3 | 99.74% | 16 → 0 | 50 → 48 | 4.00% |
| S4.2 | Points history | 2 | 1,153 → 7 | 99.39% | 16 → 0 | 34 → 21 | 38.24% |
| S4.3 | Membership tier distribution | 3 | 122,425 → 120,910 | 1.24% | 328 → 172 | 460 → 228 | 50.43% |
| S7.1 | Best-selling plans | 4 | 2,754 → 2,241 | 18.63% | 141 → 63 | 225 → 148 | 34.22% |
| S7.2 | Best-selling products | 10 | 2,324 → 1,811 | 22.07% | 94 → 78 | 375 → 105 | 72.00% |
| S7.3 | Six-month plan revenue | 10 | 2,754 → 2,241 | 18.63% | 359 → 219 | 569 → 258 | 54.66% |

### Interpretation and limitations

- **Revenue freshness.** With migration 008 alone, the two S3 queries took 644 ms combined, up from 397 ms. Reusing daily totals reduced that to 212 ms. The [refresh script](scripts/revenue/00_refresh_daily.sql) rebuilds the entire summary in one transaction. For frequent invoice changes, test refreshing only the affected dates and branches, then reconcile the totals against paid invoices.
- **Payment correctness.** S4 measures reads. To assess the write path, time two concurrent payments for distinct invoices belonging to the same member. After both commit, check that each invoice earned points once and that annual spending and points match the invoice totals.
- **Timing variability.** Each configuration has one saved Messages capture. Repeat the runs under comparable cache conditions before using the observed reductions to predict production performance. This matters especially for S7, where physical reads fell substantially.

The [evidence index](evidence/README.md) links to all 18 runs. Each includes a results CSV, Messages output, a plan screenshot and the original execution plan.

[Index of all 72 evidence files](evidence/README.md) · [Reproduction guide](README.md)

## Scope and method

- `FitLife_Benchmark_TV4` contained 90,000 invoices. We ran the baseline queries before applying [migration 008](../../migrations/003_optimized_schema.sql), then created its three indexes. S4.1 and S4.3 also switched to the calendar-year summary table. Those two tests cover reads only. Payment timing and concurrent transactions require separate tests.
- S3.1 and S7 cover 1 June through 30 November 2026. The quarterly and annual totals in S3.1 include only the months within that range. S3.2 covers November. S3 deducts each invoice discount once. S7 uses gross revenue before discounts. S7.1 and S7.2 cover branch 25.
- Each arrow shows the change from before to after. Percentage reduction = (before − after) / before × 100%. SQL Server reports CPU time in milliseconds, so a displayed value of 0 ms can include a small amount of CPU work.
- We saved one Messages capture per query and configuration. We summed logical reads across all tables in each `.rpt` file, including `Worktable` and `Workfile`, and tracked physical reads separately. Timings in the `.sqlplan` files differed from Messages. We used the plans to identify operators, indexes and warnings. Each value represents a single run.
- We compared the CSV files cell by cell in row order after normalizing decimal values. Repeat the tests under comparable cache conditions to assess timing consistency, especially for S3 and S7.

## S3 · Revenue

| Query | Before 008 | With 008 | Daily summary | Time saved vs. baseline | Time saved vs. 008 |
|---|---:|---:|---:|---:|---:|
| S3.1 · Revenue over time | 294 ms | 507 ms | 160 ms | 45.58% | 68.44% |
| S3.2 · Revenue by branch | 103 ms | 137 ms | 52 ms | 49.51% | 62.04% |

Logical reads for S3.1 fell from 2,135 to 1,726 and then to 13. For S3.2, they fell from 2,135 to 1,099 and then to 5. All three approaches returned identical values in every cell across 178 rows for S3.1 and 12 rows for S3.2. Both summary queries used a Clustered Index Seek on `PK_BRANCH_DAILY_REVENUE`.

The table uses elapsed times from the Messages tab for each run. For the final runs, `QueryTimeStats` in the plan files recorded 3 ms and 0 ms, while Messages recorded 160 ms and 52 ms. We used the plans only to analyze how SQL Server accessed the data.

`BRANCH_DAILY_REVENUE` stores invoice counts and revenue by date and branch. The 85,500 paid invoices totaled VND 704,562,020,000. The timings above cover reads only. After invoices change, [refresh the table](scripts/revenue/00_refresh_daily.sql) to bring the reports up to date.

[SQL and instructions](scripts/revenue/README.md)

### S3.1 · Revenue over time

The query selected 85,500 of 90,000 invoices. SQL Server switched from scanning `PK_INVOICE` to an `Index Seek` on `IX_INVOICE_report_paid`. Logical reads on `INVOICE` fell from 1,145 to 632, while `INVOICE_LINE` still required 990 reads. In both plans, `Sort` spilled to `tempdb`. After indexing, `Hash Match` also spilled to `tempdb`, and `Workfile` accounted for 104 reads. Reading the daily summary reduced elapsed time from 507 ms with the index alone to 160 ms.

**Before** · [Results](evidence/revenue/results/TV4-S3-01-time-before-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-01-time-before-messages.rpt) · [Screenshot](evidence/revenue/screenshots/TV4-S3-01-time-before-plan.jpg) · [Actual Plan](evidence/revenue/plans/TV4-S3-01-time-before-plan.sqlplan)

![S3.1 before optimization](evidence/revenue/screenshots/TV4-S3-01-time-before-plan.jpg)

**After** · [Results](evidence/revenue/results/TV4-S3-01-time-after-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-01-time-after-messages.rpt) · [Screenshot](evidence/revenue/screenshots/TV4-S3-01-time-after-plan.jpg) · [Actual Plan](evidence/revenue/plans/TV4-S3-01-time-after-plan.sqlplan)

![S3.1 after optimization](evidence/revenue/screenshots/TV4-S3-01-time-after-plan.jpg)

**S3.1 · After 2** · [Results](evidence/revenue/results/TV4-S3-01-time-after2-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-01-time-after2-messages.rpt) · [Actual Plan](evidence/revenue/plans/TV4-S3-01-time-after2-plan.sqlplan)

![S3.1 with daily revenue totals](evidence/revenue/screenshots/TV4-S3-01-time-after2-plan.jpg)

### S3.2 · Revenue by branch

For November alone, an `Index Seek` on `IX_INVOICE_report_paid` reduced logical reads on `INVOICE` from 1,145 to 109. The `INVOICE_LINE` scan still required 990 reads. With the index alone, CPU time rose by 16 ms and elapsed time by 34 ms. Reading the 336 November summary rows took 52 ms and 5 logical reads. All three runs returned the same totals for each of the 12 branches.

**Before** · [Results](evidence/revenue/results/TV4-S3-02-branch-before-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-02-branch-before-messages.rpt) · [Screenshot](evidence/revenue/screenshots/TV4-S3-02-branch-before-plan.jpg) · [Actual Plan](evidence/revenue/plans/TV4-S3-02-branch-before-plan.sqlplan)

![S3.2 before optimization](evidence/revenue/screenshots/TV4-S3-02-branch-before-plan.jpg)

**After** · [Results](evidence/revenue/results/TV4-S3-02-branch-after-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-02-branch-after-messages.rpt) · [Screenshot](evidence/revenue/screenshots/TV4-S3-02-branch-after-plan.jpg) · [Actual Plan](evidence/revenue/plans/TV4-S3-02-branch-after-plan.sqlplan)

![S3.2 after optimization](evidence/revenue/screenshots/TV4-S3-02-branch-after-plan.jpg)

**S3.2 · After 2** · [Results](evidence/revenue/results/TV4-S3-02-branch-after2-results.csv) · [Messages](evidence/revenue/messages/TV4-S3-02-branch-after2-messages.rpt) · [Actual Plan](evidence/revenue/plans/TV4-S3-02-branch-after2-plan.sqlplan)

![S3.2 with daily revenue totals](evidence/revenue/screenshots/TV4-S3-02-branch-after2-plan.jpg)

## S4 · Loyalty points and membership tiers

[SQL and instructions](scripts/loyalty/README.md)

### S4.1 · Spending and points

SQL Server used `PK_MEMBER_YEAR_STAT` to look up the annual totals directly, replacing the invoice scan and line-item lookups. Both approaches returned VND 6,400,000 in spending and 64 points for member 60001. Logical reads dropped sharply, while elapsed time fell by just 2 ms.

**Before** · [Results](evidence/loyalty/results/TV4-S4-01-member-before-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-01-member-before-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-01-member-before-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-01-member-before-plan.sqlplan)

![S4.1 before optimization](evidence/loyalty/screenshots/TV4-S4-01-member-before-plan.jpg)

**After** · [Results](evidence/loyalty/results/TV4-S4-01-member-after-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-01-member-after-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-01-member-after-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-01-member-after-plan.sqlplan)

![S4.1 after optimization](evidence/loyalty/screenshots/TV4-S4-01-member-after-plan.jpg)

### S4.2 · Points history

The updated plan used an `Index Seek` on both `IX_INVOICE_member_history` and `IX_POINT_TRANSACTION_history`. The invoice table required 3 logical reads and the points table required 4. The selected member had only 2 transactions. A member with a longer history would provide a useful additional test.

**Before** · [Results](evidence/loyalty/results/TV4-S4-02-history-before-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-02-history-before-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-02-history-before-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-02-history-before-plan.sqlplan)

![S4.2 before optimization](evidence/loyalty/screenshots/TV4-S4-02-history-before-plan.jpg)

**After** · [Results](evidence/loyalty/results/TV4-S4-02-history-after-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-02-history-after-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-02-history-after-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-02-history-after-plan.sqlplan)

![S4.2 after optimization](evidence/loyalty/screenshots/TV4-S4-02-history-after-plan.jpg)

### S4.3 · Membership tier distribution

Scanning `MEMBER_YEAR_STAT` instead of aggregating invoices eliminated the `Hash Match` that spilled to `tempdb`. Elapsed time fell by 232 ms. `TIER` still accounted for 120,002 logical reads in both runs, which explains the small reduction in total reads.

**Before** · [Results](evidence/loyalty/results/TV4-S4-03-tiers-before-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-03-tiers-before-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-03-tiers-before-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-03-tiers-before-plan.sqlplan)

![S4.3 before optimization](evidence/loyalty/screenshots/TV4-S4-03-tiers-before-plan.jpg)

**After** · [Results](evidence/loyalty/results/TV4-S4-03-tiers-after-results.csv) · [Messages](evidence/loyalty/messages/TV4-S4-03-tiers-after-messages.rpt) · [Screenshot](evidence/loyalty/screenshots/TV4-S4-03-tiers-after-plan.jpg) · [Actual Plan](evidence/loyalty/plans/TV4-S4-03-tiers-after-plan.sqlplan)

![S4.3 after optimization](evidence/loyalty/screenshots/TV4-S4-03-tiers-after-plan.jpg)

## S7 · Best-selling plans and products

[SQL and instructions](scripts/sales/README.md)

### S7.1 · Best-selling plans

An `Index Seek` on the invoice table saved 513 logical reads. SQL Server still scanned `PLAN_LINE` and `INVOICE_LINE`. The query returned 4 distinct plan codes for branch 25 despite the limit of 10.

**Before** · [Results](evidence/sales/results/TV4-S7-01-plan-before-results.csv) · [Messages](evidence/sales/messages/TV4-S7-01-plan-before-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-01-plan-before-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-01-plan-before-plan.sqlplan)

![S7.1 before optimization](evidence/sales/screenshots/TV4-S7-01-plan-before-plan.jpg)

**After** · [Results](evidence/sales/results/TV4-S7-01-plan-after-results.csv) · [Messages](evidence/sales/messages/TV4-S7-01-plan-after-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-01-plan-after-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-01-plan-after-plan.sqlplan)

![S7.1 after optimization](evidence/sales/screenshots/TV4-S7-01-plan-after-plan.jpg)

### S7.2 · Best-selling products

An `Index Seek` on the invoice table saved 513 logical reads. `PRODUCT_LINE` and `INVOICE_LINE` still required 1,179 reads in total. This query had the largest percentage reduction in elapsed time. Physical reads also fell from 280 to 7, so cache conditions may have contributed substantially.

**Before** · [Results](evidence/sales/results/TV4-S7-02-product-before-results.csv) · [Messages](evidence/sales/messages/TV4-S7-02-product-before-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-02-product-before-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-02-product-before-plan.sqlplan)

![S7.2 before optimization](evidence/sales/screenshots/TV4-S7-02-product-before-plan.jpg)

**After** · [Results](evidence/sales/results/TV4-S7-02-product-after-results.csv) · [Messages](evidence/sales/messages/TV4-S7-02-product-after-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-02-product-after-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-02-product-after-plan.sqlplan)

![S7.2 after optimization](evidence/sales/screenshots/TV4-S7-02-product-after-plan.jpg)

### S7.3 · Six-month plan revenue

The updated plan used `IX_INVOICE_report_paid` to find invoices and continued to scan `PLAN_LINE` and `INVOICE_LINE`. Elapsed time fell by 311 ms, the largest absolute reduction. Physical reads also fell from 513 to 6, so the data cannot attribute the entire improvement to the index.

**Before** · [Results](evidence/sales/results/TV4-S7-03-revenue-before-results.csv) · [Messages](evidence/sales/messages/TV4-S7-03-revenue-before-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-03-revenue-before-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-03-revenue-before-plan.sqlplan)

![S7.3 before optimization](evidence/sales/screenshots/TV4-S7-03-revenue-before-plan.jpg)

**After** · [Results](evidence/sales/results/TV4-S7-03-revenue-after-results.csv) · [Messages](evidence/sales/messages/TV4-S7-03-revenue-after-messages.rpt) · [Screenshot](evidence/sales/screenshots/TV4-S7-03-revenue-after-plan.jpg) · [Actual Plan](evidence/sales/plans/TV4-S7-03-revenue-after-plan.sqlplan)

![S7.3 after optimization](evidence/sales/screenshots/TV4-S7-03-revenue-after-plan.jpg)

## Browser checks

All eight checks passed on `fitline_hub_test` with 51 paid invoices. The [Playwright suite](../../../server/tests/tv4/README.md) compared the director and member screens with independent SQL queries against the same database.

| Scenario | Checks | Passed |
|---|---|---:|
| S3 | Daily, monthly, quarterly and annual revenue, branch totals, branch selection and an empty period | 2/2 |
| S4 | Annual spending, points, tier, points history, an empty year, tier distribution and CSV row count | 3/3 |
| S7 | Plan and product rankings, six-month plan revenue and exported values | 3/3 |

The finance API calculates revenue from invoice lines and uses a rolling six-month window for plan revenue. The SQL benchmark uses fixed dates and tests a daily revenue summary for S3. The 51.66% reduction applies only to the eight SQL reads. Full browser testing against the 90,000-invoice database remains open.
