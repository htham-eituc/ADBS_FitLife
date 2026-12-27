# TV2 — focused SQL and evidence plan

| Scenario | Decision | Evidence |
|---|---|---|
| S2 slot conflicts | Keep existing unique indexes; test correctness | Two concurrent sessions, their outcomes and final committed rows proving no duplicates |
| S5 commission | Keep design; test correctness | Effective-date attribution and commission reconciliation across transfer boundaries |
| S6 member PT history | Correctness and performance | Same query/member before and after a justified index experiment; identical results, reads, CPU, elapsed and actual plan |
| S9 trainer performance | Correctness and performance | Same branch/date range; reconcile counts/ratings and capture reads, CPU, elapsed and actual plan |

Initial supplied observations: S5 calculation 3 ms, S6 117 ms with displayed
0 ms CPU and 145 PT reads, S9 68 ms with displayed 0 ms CPU. Single runs do
not establish a bottleneck. A later S9 run showed 125 ms, including physical
and read-ahead reads. Investigate S6 and S9 separately with equal warm-up.
No S5 optimization is planned; any S9 index needs evidence from its actual plan.

## SQL files

- `scripts/08-s2-setup.sql` through `scripts/11-s2-verify.sql`: two-session
  trainer-slot concurrency evidence for 8.3 — S2. Follow the steps below.
- `scripts/07-seed-s5-december-demo.sql`: commits a small demo for EXISTING staff
  ID 1 (`@TrainerId`, must already be an HLV) for December 2026: five completed
  sessions at their current branch, real transfer on Dec 15,
  three completed sessions at Branch 1. Set the database name; destination
  resolves `Benchmark branch 1` by name, or set its actual ID. No new staff or
  trainer is created; this changes the selected employee's assignment history.
  Stops if already assigned to the target, source dates do not cover Dec 5,
  existing completed sessions prevent transfer, or unique slot constraints fail.
  Run during December 2026 on/after Dec 18 (transfer policy). Reruns
  stop; this is historical fixture seeding, not a booking/concurrency test.
  It keeps an existing December rate or inserts 100,000 VND if missing.
  Select that trainer + December 2026 in Payroll: 5/3 ADDITIONAL sessions across
  two paying branches, adding 8 × the December rate. Existing sessions remain
  included in payroll, so its full totals may be higher. Fixture data is
  committed for the UI demo; it is not rolled back like the correctness tests.

- `scripts/01-preflight.sql`: row counts, existing indexes and sample IDs.
  Reuse already captured output. Slot samples are discovery only, not future
  booking fixtures. Do not redo shared seeds or TV3 migrations.
- `scripts/02-measure.sql`: S5 correctness results only; historical filename
  retained. Set database, branch and date range. Leave actual plans OFF.
  Slot/member parameters and performance instrumentation have been removed.
  Requires migration 002_finalize_schema.sql and uses the same calculation as the commission API.
- `scripts/06-s5-correctness-tests.sql`: rollback-only S5 fixture tests; set the
  database name and run after migration 002_finalize_schema.sql. Capture detailed Results and PASS
  summary. See `evidence/s2_s5.md` for current S2/S5 logic and verification limits.
- `scripts/03-s6-history.sql`: isolated, read-only S6 measurement.
- `scripts/05-s9-performance.sql`: isolated, read-only S9 measurement; set
  database, branch and a populated date range, using the same values as before.
- `scripts/04-s6-index-experiment.sql`: reversible candidate index experiment;
  changes the selected benchmark database only when executed. Not a migration.

Use a populated, validated disposable benchmark database. Do not delete/reseed
data. Existing captures remain useful; no S2/S5 timing captures are required.

## Step 1 — S6 baseline

1. Set database and SAME member from the initial run in `03-s6-history.sql`.
   Save the configured SQL alongside the evidence.
2. Enable actual plans (`Ctrl+M`). Warm up once, then capture three individual
   runs with matching settings and no competing activity. Do not clear caches.
   Record all three timings rather than choosing the best.
3. Save Results including the parameter manifest, Messages, and actual plan.
   Only the appointment-detail SELECT is measured. Ignore manifest/validation
   plans. One S6 plan screenshot is sufficient.
4. Names: `evidence/before/S6-results.txt`, `S6-messages-run1.txt` through
   `run3`, `S6-plan.sqlplan`, `S6-plan.png`.

A 145-page scan at 18,000 appointments is not automatically a problem. Check
the actual plan and repeated results before deciding to install another index.
If 117 ms does not recur and reads are acceptable, retaining the design is valid.

## Step 2 — optional S6 index experiment

The candidate starts with `member_plan_id` to access history through a member's
plans. It includes cancelled appointments and covers the appointment fields
returned by S6. Existing filtered slot indexes exclude cancelled appointments,
so they are not complete history access paths. The member lookup index on
MEMBER_PLAN is in 003_optimized_schema.sql section 2; do not duplicate it on an
optimized database. A 001 + 002 baseline intentionally does not include it.

After reviewing the baseline, set the database and `@Action='create'` in
`04-s6-index-experiment.sql` and execute it only if the experiment is warranted.
Rerun unchanged `03-s6-history.sql` with equal warm-up/capture settings. Save
equivalent files in `evidence/after/`. Compare every result row, reads, CPU,
elapsed and chosen index. Multiple plans can still require a final sort.

Record candidate storage from the index script. Before retaining it as a
deployment migration, assess insert/update maintenance costs as well as read
benefits. If improvement is negligible, set `@Action='drop'` to remove this test
index. No optimization has been executed by the assistant; no speedup is claimed.

## S9 baseline and optimization decision

Run `05-s9-performance.sql` independently, with Ctrl+M enabled. Warm up once,
then capture three runs using the same branch/date range. Save Results and
parameter manifest, Messages for each run, and one actual plan in
`evidence/before/` using `S9-` filenames. Capture only the trainer-report SELECT;
skip validation/manifest plans. Keep the NULL-elimination warning visible.

Inspect joins, scans, estimates and waits if elapsed time remains high despite
low CPU. Do not assume 125 ms proves an index problem. If a reporting index or
query change is justified, test it separately from the S6 index and capture
equivalent `evidence/after/S9-` files, checking identical counts/ratings. Do not
index small STAFF/BRANCH tables just because they appear in the plan. Preserve
TRAINER_REVIEW's existing primary key. No S9 index has been applied yet.

## Step 3 — correctness tests

- For the trainer-slot test (8.3 — S2):
  1. In a disposable populated benchmark database, set `@ExpectedDatabase` in
     `08-s2-setup.sql`, execute it, and **keep this connection open**. Setup
     discovers two different members with eligible PT plans for tomorrow and
     one free trainer/date/hour at an open PT branch. Save the parameters and
     BEFORE count (zero). If suitable data is missing, setup stops without
     changing application data. Do not run competing app activity during capture.
  2. Open **two additional SSMS query windows with different connections** and
     select that same database in both. Disable actual execution plans; timings
     and plans are not required for this correctness test.
  3. Execute all of `09-s2-session-a.sql` in window A. When its Messages tab
     says **A HOLDING**, immediately execute all of `10-s2-session-b.sql` in
     window B, within the 20-second hold. A has called the real booking
     procedure inside an outer transaction; its locks stay held until the
     outer commit. B calls the same procedure for the identical trainer/day/hour
     using the other member's plan. B should block, then reject the conflict.
  4. Capture A's Results and HOLDING message, and B's Results (including its
     error number/message). A should show `COMMITTED`; B should show `REJECTED`
     (normally error 50002). Error 1205 (deadlock), 1222 (timeout), invalid data,
     or other errors remain visible as `UNEXPECTED ERROR`, not a passing test.
     Each script rolls back any remaining transaction after a failure.
  5. Once both finish, run `11-s2-verify.sql` in the original setup window.
     Save all grids: parameter manifest, two outcomes with distinct SPIDs and
     overlapping attempt times, final committed appointment row, and `PASS`
     with `final_active_bookings = 1`. A late B fails the overlap check; repeat
     with a fresh setup instead of treating a sequential run as concurrency.
     Suggested captures: `evidence/S2-session-a.txt`, `S2-session-b.txt`, and
     `S2-final-committed.txt` (screenshots may accompany these).
  6. The winning appointment **stays committed** for inspection. These scripts
     do not alter constraints, seed members, or delete/cancel bookings. After
     saving evidence, close all three connections to release the global
     temporary tables before another run. Each rerun discovers a free slot;
     another valid plan/slot is needed if previous tests exhaust allowances.
     This is the trainer-conflict case only; the cross-trainer member-conflict
     case below remains separate. No execution evidence is supplied by merely
     adding these scripts.
- S2 needs a separate two-session procedure test using valid future slots:
  different members competing for one trainer, then one member competing across
  trainers. Capture both outcomes and final committed rows. Earlier SELECT
  probes do not establish concurrency safety. Keep constraints enabled.
- S5 in `02-measure.sql` calls `usp_GetPtCommissions` from migration 002_finalize_schema.sql and attributes completed sessions to the HLV assignment
  effective on the session date, using inclusive boundaries. It rejects missing
  or ambiguous assignments/rates. Reconcile a transferred trainer's sessions
  before/on/after the boundary. Monthly rate is a VND amount per completed
  session. Reuse TV3's assignment evidence.
- S9 in `05-s9-performance.sql` attributes sessions to the hosting branch. Reconcile
  completed counts and review averages. Unreviewed sessions count as completed;
  AVG ignores missing ratings. The NULL-elimination warning is expected.

002_finalize_schema.sql permits cross-branch hosting. S5 assignment attribution and
S9 host attribution can therefore differ legitimately. Results from the report
queries alone are not yet a completed boundary/reconciliation test suite.

## Step 4 — report

Report correctness for all scenarios and performance decisions for S6/S9. Identify existing
protections separately from new changes. If an index helps, show before/after
results and costs; otherwise explain why it was not retained. No extra indexes
for small tables merely to demonstrate optimization.
