# TV3-03: Package lookup and expiry

## Before you start

Use a **separate disposable benchmark database**, not your working database.
It should contain the shared benchmark dataset and migrations 001_create_schema.sql
and 002_finalize_schema.sql. Do not apply 003 section 2 before capturing the
package-lookup baseline; keep other optimization sections identical between runs. The benchmark's target is 120,000
`MEMBER_PLAN` rows. See `database/benchmark/README.md` for dataset setup; do
not run its optional delete script on the working database.

Run each file in SSMS with the benchmark database selected. Execute the **whole
file** (F5), not selected text. The measure file reads data only. The index file
changes the selected database and requires you to type its exact name first.

## 1. Check the dataset

Run `01-check.sql`. Save its Results: database name, current date, row counts,
index status and sample members. Choose a member ID with an active plan. If
the proposed index already exists, stop: the database is not a clean baseline.
If there are no active or expiring plans, use suitable benchmark data first.

## 2. Capture before

Open `02-measure.sql`. Set `@member_id` to the member you chose and
`@expected_database` to the exact benchmark database name. Save the file. Turn
on **Include Actual Execution Plan** (Ctrl+M) and run it once to warm up, then
run it again. Capture Results, Messages and the plans for the S1 and S10 SELECTs
(there may be additional plans for setup statements). Label them `S1_before`
and `S10_before`. Record the member ID, database, date, row counts, number of
matching rows, logical reads, CPU and elapsed time. Use the original plan
screenshots as evidence in the report.

S1 measures the **package lookup inside check-in**, not the whole check-in
procedure. S10 measures a filtered query over the existing application summary
view for members marked `Sắp hết hạn` (the view's threshold is fewer than 14
days); the current member-list API fetches the view without this SQL filter. It is a
system-wide summary, not a branch-specific report. The index is keyed by member,
so it may help S1 more than S10; measure both rather than assuming improvement.

## 3. Create the proposed index on the test database

Open `03-create-test-index.sql`. Set `@expected_database` to the exact benchmark
database name and the confirmation phrase as instructed in the file. Confirm
the SSMS toolbar also shows that database, then run the file. It refuses to run
if the index name already exists. **Never run it on your working database.**

## 4. Capture after and decide

Run the **same saved** `02-measure.sql` with the same member and database,
first as a warm-up and then again for capture. Keep the data unchanged and run
both captures on the same day: the views use the database server's current date.
Save Results, Messages and plans as `S1_after` / `S10_after`. Confirm the same
rows were returned (save the S10 result grids as CSV for comparison), then
compare logical reads, CPU, elapsed time and the index used. Matching counts
alone do not prove matching rows. `0 ms` is a rounded measurement, not proof
that the query costs nothing.

Report whether the index helps each query; describe write/storage overhead as a
potential trade-off unless you measure it. Do not infer an improvement solely
from an index seek. No production migration is
created by this test. If the index is not worth keeping, remove it **only from
the disposable benchmark database** with `04-remove-test-index.sql` after filling
in its database name and confirmation phrase. If you want to keep it, record
the evidence for 003_optimized_schema.sql section 2 rather than applying it to the
working database now.
