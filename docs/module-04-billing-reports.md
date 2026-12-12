# Billing, loyalty and financial reports

## Scope

The member Billing and Rewards pages and branch/system financial reports now use
SQL-backed data. Tier settings show existing thresholds and discounts read-only.
Payment confirmation, stock posting, plan activation, tier thresholds and point
rules are unchanged. Occupancy, gate access, payroll and editable tier rules
require coordination and are outside this change.

## Setup

Apply migrations 001-007, then run `database/migrations/008_billing_reports.sql`.
008 adds three guarded indexes and is safe to rerun. It has been applied to the
local FitLifeTest database. One integration test temporarily changes an invoice inside a transaction and always rolls it back.

## APIs

- `GET /api/reports/finance?branch_id=1&from=2026-01-01&to=2026-12-31&grain=month&year=2026`
- `GET /api/loyalty?member_id=1&year=2026`
- `GET /api/invoices?member_phone=0900000001&branch_id=1&from=2026-01-01&to=2026-12-31&status=...`

Dates are ISO dates, with inclusive end dates implemented as an exclusive next-day
bound. Invoice history filters creation dates, finance filters payment dates,
and transaction history filters transaction dates. Invalid dates, reversed bounds
and invalid IDs return 400. Missing loyalty members return 404.

Finance returns a summary, branch totals, day/month/year buckets, product/plan
rankings, payment transactions and system-wide tier counts. Tier counts use the
selected calendar year independently of branch/date filters. Ranking revenue is
gross line revenue before invoice discounts; summary revenue is net of discounts.
Only paid invoices contribute to revenue and sales rankings. Payment history
includes every result. Monetary values retain the existing SQL decimal behavior.

Loyalty reads MEMBER_YEAR_STAT rather than recalculating or changing it. Points
history comes from POINT_TRANSACTION. Tier and next-tier progress use current
TIER thresholds. A year with no statistics has zero spending and points. Historical
tier display therefore reflects current thresholds, not a versioned tier policy.

Branch selection is a report filter, not an authorization boundary. The repository
has no authenticated user context; this change does not claim to add authorization.

## Verification

From the repository root (PowerShell):

```powershell
npm run build -w client
npm run lint -w client
$env:TEST_REPORTS_DB='1'
npm test
Remove-Item Env:TEST_REPORTS_DB
```

The integration suite uses server/.env and runs reconciliation against
that database. It checks independent revenue totals, branch/date isolation,
inclusive end dates, monthly/yearly buckets, payment history, loyalty ownership,
missing members, empty years and index presence. Rendering tests cover financial,
billing and loyalty screens, API errors, empty states and highest-tier progress.
The existing database mutation suites remain opt-in through their own scripts.

On the current small FitLifeTest dataset, a representative paid-revenue query
used 2 logical reads from INVOICE and 2 from INVOICE_LINE, with approximately
1 ms execution time. The actual plan used clustered scans on PK_INVOICE and PK_INVOICE_LINE, a merge join and stream aggregates; SQL Server did not choose the new indexes at this seed-data size. This is not a production-scale benchmark. In SSMS enable
Actual Execution Plan and STATISTICS IO/TIME for representative dates/branches
before introducing aggregate tables or additional indexes. Query performance
should be reassessed after representative data volumes are loaded.

Native browser automation was unavailable during this session, so visual browser
interaction was not verified. Client build and server-rendered UI tests are covered.
