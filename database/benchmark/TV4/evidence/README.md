# TV4 · Benchmark evidence from 26 December 2026

[Read the report](../report.md) · [Run the tests](../README.md)

This folder contains 72 original files from 18 SSMS runs. Each row links to the four files from one run. The links display the original filenames. The repository filenames include the query ID and the type of evidence.

Historical migration 008 is now `003_optimized_schema.sql` section 1. Captures retain their original labels and values.

**Before** records the baseline before migration 008. **After** records the results with migration 008 in place. S4.1 and S4.3 also switched to the annual summary table. **After 2** covers the two S3 queries using daily revenue totals by branch.

## S3 · Revenue

| ID | Run | Results | Messages | Screenshot | Actual Plan |
|---|---|---|---|---|---|
| S3.1 | Before | [s3timebefore.csv](revenue/results/TV4-S3-01-time-before-results.csv) | [s3timebefore.rpt](revenue/messages/TV4-S3-01-time-before-messages.rpt) | [s3timebefore.jpg](revenue/screenshots/TV4-S3-01-time-before-plan.jpg) | [s3timebefore.sqlplan](revenue/plans/TV4-S3-01-time-before-plan.sqlplan) |
| S3.1 | After | [s3timeafter.csv](revenue/results/TV4-S3-01-time-after-results.csv) | [s3timeafter.rpt](revenue/messages/TV4-S3-01-time-after-messages.rpt) | [s3timeafter.jpg](revenue/screenshots/TV4-S3-01-time-after-plan.jpg) | [s3timeafter.sqlplan](revenue/plans/TV4-S3-01-time-after-plan.sqlplan) |
| S3.1 | After 2 | [s3timeafter2.csv](revenue/results/TV4-S3-01-time-after2-results.csv) | [s3timeafter2.rpt](revenue/messages/TV4-S3-01-time-after2-messages.rpt) | [s3timeafter2.jpg](revenue/screenshots/TV4-S3-01-time-after2-plan.jpg) | [s3timeafter2.sqlplan](revenue/plans/TV4-S3-01-time-after2-plan.sqlplan) |
| S3.2 | Before | [s3branchbefore.csv](revenue/results/TV4-S3-02-branch-before-results.csv) | [s3branchbefore.rpt](revenue/messages/TV4-S3-02-branch-before-messages.rpt) | [s3branchbefore.jpg](revenue/screenshots/TV4-S3-02-branch-before-plan.jpg) | [s3branchbefore.sqlplan](revenue/plans/TV4-S3-02-branch-before-plan.sqlplan) |
| S3.2 | After | [s3branchafter.csv](revenue/results/TV4-S3-02-branch-after-results.csv) | [s3branchafter.rpt](revenue/messages/TV4-S3-02-branch-after-messages.rpt) | [s3branchafter.jpg](revenue/screenshots/TV4-S3-02-branch-after-plan.jpg) | [s3branchafter.sqlplan](revenue/plans/TV4-S3-02-branch-after-plan.sqlplan) |
| S3.2 | After 2 | [s3branchafter2.csv](revenue/results/TV4-S3-02-branch-after2-results.csv) | [s3branchafter2.rpt](revenue/messages/TV4-S3-02-branch-after2-messages.rpt) | [s3branchafter2.jpg](revenue/screenshots/TV4-S3-02-branch-after2-plan.jpg) | [s3branchafter2.sqlplan](revenue/plans/TV4-S3-02-branch-after2-plan.sqlplan) |

## S4 · Loyalty points and membership tiers

| ID | Run | Results | Messages | Screenshot | Actual Plan |
|---|---|---|---|---|---|
| S4.1 | Before | [s4memberbefore.csv](loyalty/results/TV4-S4-01-member-before-results.csv) | [s4memberbefore.rpt](loyalty/messages/TV4-S4-01-member-before-messages.rpt) | [s4memberbefore.jpg](loyalty/screenshots/TV4-S4-01-member-before-plan.jpg) | [s4memberbefore.sqlplan](loyalty/plans/TV4-S4-01-member-before-plan.sqlplan) |
| S4.1 | After | [s4memberafter.csv](loyalty/results/TV4-S4-01-member-after-results.csv) | [s4memberafter.rpt](loyalty/messages/TV4-S4-01-member-after-messages.rpt) | [s4memberafter.jpg](loyalty/screenshots/TV4-S4-01-member-after-plan.jpg) | [s4memberafter.sqlplan](loyalty/plans/TV4-S4-01-member-after-plan.sqlplan) |
| S4.2 | Before | [s4historybefore.csv](loyalty/results/TV4-S4-02-history-before-results.csv) | [s4historybefore.rpt](loyalty/messages/TV4-S4-02-history-before-messages.rpt) | [s4historybefore.jpg](loyalty/screenshots/TV4-S4-02-history-before-plan.jpg) | [s4historybefore.sqlplan](loyalty/plans/TV4-S4-02-history-before-plan.sqlplan) |
| S4.2 | After | [s4historyafter.csv](loyalty/results/TV4-S4-02-history-after-results.csv) | [s4historyafter.rpt](loyalty/messages/TV4-S4-02-history-after-messages.rpt) | [s4historyafter.jpg](loyalty/screenshots/TV4-S4-02-history-after-plan.jpg) | [s4historyafter.sqlplan](loyalty/plans/TV4-S4-02-history-after-plan.sqlplan) |
| S4.3 | Before | [s4tiersbefore.csv](loyalty/results/TV4-S4-03-tiers-before-results.csv) | [s4tiersbefore.rpt](loyalty/messages/TV4-S4-03-tiers-before-messages.rpt) | [s4tiersbefore.jpg](loyalty/screenshots/TV4-S4-03-tiers-before-plan.jpg) | [s4tiersbefore.sqlplan](loyalty/plans/TV4-S4-03-tiers-before-plan.sqlplan) |
| S4.3 | After | [s4tiersafter.csv](loyalty/results/TV4-S4-03-tiers-after-results.csv) | [s4tiersafter.rpt](loyalty/messages/TV4-S4-03-tiers-after-messages.rpt) | [s4tiersafter.jpg](loyalty/screenshots/TV4-S4-03-tiers-after-plan.jpg) | [s4tiersafter.sqlplan](loyalty/plans/TV4-S4-03-tiers-after-plan.sqlplan) |

## S7 · Best-selling plans and products

| ID | Run | Results | Messages | Screenshot | Actual Plan |
|---|---|---|---|---|---|
| S7.1 | Before | [s7planbefore.csv](sales/results/TV4-S7-01-plan-before-results.csv) | [s7planbefore.rpt](sales/messages/TV4-S7-01-plan-before-messages.rpt) | [s7planbefore.jpg](sales/screenshots/TV4-S7-01-plan-before-plan.jpg) | [s7planbefore.sqlplan](sales/plans/TV4-S7-01-plan-before-plan.sqlplan) |
| S7.1 | After | [s7planafter.csv](sales/results/TV4-S7-01-plan-after-results.csv) | [s7planafter.rpt](sales/messages/TV4-S7-01-plan-after-messages.rpt) | [s7planafter.jpg](sales/screenshots/TV4-S7-01-plan-after-plan.jpg) | [s7planafter.sqlplan](sales/plans/TV4-S7-01-plan-after-plan.sqlplan) |
| S7.2 | Before | [s7productbefore.csv](sales/results/TV4-S7-02-product-before-results.csv) | [s7productbefore.rpt](sales/messages/TV4-S7-02-product-before-messages.rpt) | [s7productbefore.jpg](sales/screenshots/TV4-S7-02-product-before-plan.jpg) | [s7productbefore.sqlplan](sales/plans/TV4-S7-02-product-before-plan.sqlplan) |
| S7.2 | After | [s7productafter.csv](sales/results/TV4-S7-02-product-after-results.csv) | [s7productafter.rpt](sales/messages/TV4-S7-02-product-after-messages.rpt) | [s7productafter.jpg](sales/screenshots/TV4-S7-02-product-after-plan.jpg) | [s7productafter.sqlplan](sales/plans/TV4-S7-02-product-after-plan.sqlplan) |
| S7.3 | Before | [s7revenuebefore.csv](sales/results/TV4-S7-03-revenue-before-results.csv) | [s7revenuebefore.rpt](sales/messages/TV4-S7-03-revenue-before-messages.rpt) | [s7revenuebefore.jpg](sales/screenshots/TV4-S7-03-revenue-before-plan.jpg) | [s7revenuebefore.sqlplan](sales/plans/TV4-S7-03-revenue-before-plan.sqlplan) |
| S7.3 | After | [s7revenueafter.csv](sales/results/TV4-S7-03-revenue-after-results.csv) | [s7revenueafter.rpt](sales/messages/TV4-S7-03-revenue-after-messages.rpt) | [s7revenueafter.jpg](sales/screenshots/TV4-S7-03-revenue-after-plan.jpg) | [s7revenueafter.sqlplan](sales/plans/TV4-S7-03-revenue-after-plan.sqlplan) |
