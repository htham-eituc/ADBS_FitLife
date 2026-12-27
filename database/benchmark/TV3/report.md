# TV3 — evidence summary

Report prepared from the supplied SSMS screenshots and additional
checks against `FitLifeTest` on 25 December 2026. Original screenshots imported
from the supplied ZIP are included below without altering their image bytes.
Times below are individual observed runs, not averages or service-level claims.

## S1 — package eligibility lookup

The check-in package predicate was measured for member 300015 using 120,000
`MEMBER_PLAN` rows. Both screenshots returned `has_eligible_plan = 1`.

| Measure | Before test index | After test index |
|---|---:|---:|
| `MEMBER_PLAN` logical reads | 386 | 3 |
| Elapsed time | 3 ms | 2 ms |
| CPU time shown | 15 ms | 0 ms |
| Plan access | Clustered index scan | Nonclustered index seek |

The observed read reduction for that table was approximately 99.2%. SQL Server
times are rounded and vary by run; `0 ms` does not mean no CPU was used. This
measurement covers the package predicate, not the full check-in transaction or
the assignment's 50 ms end-to-end target. The proposed index consumes storage
and must be maintained during writes; those costs were not measured here.

Original before and after execution plans:

![S1 before index](evidence/packages/screenshots/TV3-03-S1-before-plan.png)

![S1 after index](evidence/packages/screenshots/TV3-03-S1-after-plan.png)

Original Messages captures (each contains both S1 and S10):

![Before Messages](evidence/packages/screenshots/TV3-03-S1-S10-before-messages.png)

![After Messages](evidence/packages/screenshots/TV3-03-S1-S10-after-messages.png)

## S10 — members approaching package expiry

The test filtered `vw_MemberSummary` for `Sắp hết hạn`; the member-list API
currently fetches the full view rather than issuing that exact filtered query.
In the supplied screenshots, the before/after runs both returned 467 rows. One
captured run showed 726 ms elapsed / 1,688 ms CPU before and 548 ms elapsed /
1,310 ms CPU after. Other runs differed, so this is not a median or a reliable
typical speedup.

The expiry status uses the server date and a window of fewer than 14 days.

Original before and after results:

![Before package results](evidence/packages/screenshots/TV3-03-S1-S10-before-results.png)

![After package results](evidence/packages/screenshots/TV3-03-S1-S10-after-results.png)

Original before and after expiry plans:

![S10 before index](evidence/packages/screenshots/TV3-03-S10-before-plan.png)

![S10 after index](evidence/packages/screenshots/TV3-03-S10-after-plan.png)

The [baseline dataset screenshot](evidence/packages/screenshots/TV3-03-dataset-baseline.png)
records the absent index and table sizes.

## S2 / S5 — staff history and transfers

The original test screenshot showed assignment and salary boundaries matching
the expected dates, but a direct write could create overlapping historical
assignments. It also showed the previous transfer procedure rejecting a
completed appointment on or after the effective transfer date. The separately
captured history lookup plan showed clustered index seeks on `WORK_ASSIGNMENT`
and `SALARY_HISTORY` for the selected employee. The supplied Messages capture
showed 8 logical reads for each table and 0 ms CPU/elapsed, but it is not a
measurement of the complete transfer or of concurrent workload.

The updated functional test screenshot shows all 10 cases passing. It covers
assignment boundaries, booking eligibility, overlap rejection and transfer rules.

Original functional test results:

![Staff tests before](evidence/staff/screenshots/TV3-02-before-tests.png)

![Staff tests after](evidence/staff/screenshots/TV3-02-after-tests.png)

Original history lookup evidence:

![History lookup plan](evidence/staff/screenshots/TV3-02-history-plan.png)

![History Messages](evidence/staff/screenshots/TV3-02-history-messages.png)

## S8 — inventory at one branch

For branch 71, the supplied screenshot showed 6,000 total stock rows, 500 rows
for the branch, 500 report rows and zero negative quantities. Its plan used a
clustered index seek on `PK_STOCK` and scanned the 500-row `PRODUCT` table.
The captured Messages output showed 4 logical reads for `STOCK`, 9 for
`PRODUCT`, 0 ms displayed CPU and 2 ms elapsed. This test does not establish a
before/after improvement; no additional inventory index is proposed from it.

Original inventory evidence:

![Inventory results](evidence/inventory/screenshots/TV3-04-S8-results.png)

![Inventory Messages](evidence/inventory/screenshots/TV3-04-S8-messages.png)

![Inventory execution plan](evidence/inventory/screenshots/TV3-04-S8-plan.png)

## Combined migration and remaining work

The original captures used migration 015. In the submission, the same staff
safeguards and booking/transfer definitions are in 002_finalize_schema.sql;
the package index is in 003_optimized_schema.sql section 2. Captured results
retain their original dates and labels.

Before sharing or deployment, review the migration with the team, check for
existing overlapping assignments using the query in the migration instructions,
and coordinate the salary/commission attribution rule with TV2. Direct edits to
past non-overlapping assignment rows and retroactive salary-history edits are not
blocked by the assignment rules in 002. Further committed-outcome concurrency testing on an
isolated database and repeated timing runs would strengthen the evidence.
