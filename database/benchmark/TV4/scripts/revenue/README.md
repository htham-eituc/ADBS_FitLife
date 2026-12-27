# Revenue

## Additional test with daily revenue totals

The TV4 benchmark database already contains the summary table. To capture another run in SSMS, enable **Include Actual Execution Plan**, run each script below twice and save the second run under a new name.

| Query | SQL | Suggested filename prefix |
|---|---|---|
| S3.1 | [01_time_daily.sql](01_time_daily.sql) | `s3timeafter2` |
| S3.2 | [02_branch_daily.sql](02_branch_daily.sql) | `s3branchafter2` |

On a new benchmark database with 003_optimized_schema.sql section 1 (former migration 008) applied, or whenever the source data changes, run [00_refresh_daily.sql](00_refresh_daily.sql) once while no writes are in progress. The script creates the table if needed and replaces its contents in a single transaction. Keep the original date range and branch ID. Do not refresh the table between reads.

Use the [evidence index](../../evidence/README.md) to compare all three S3 runs.

## Original comparison before and after migration 008

These are historical labels. The same three billing indexes now live in
`003_optimized_schema.sql` section 1; use 001 + 002 as a new functional baseline
and keep other optimization sections unchanged between copies.

Both queries filter by payment date and deduct the discount once per invoice. S3.1 groups revenue by day, month, quarter and year over the six months of available data. S3.2 groups November 2026 revenue by branch.

| ID | Before | After | Evidence filename prefix |
|---|---|---|---|
| S3.1 | [S3_01_time.sql](S3_01_time.sql) | Same SQL | `TV4-S3-01-time` |
| S3.2 | [S3_02_branch.sql](S3_02_branch.sql) | Same SQL | `TV4-S3-02-branch` |

Follow the [benchmark procedure](../../README.md) and keep the parameters fixed. In table order, the queries return 178 and 12 rows, respectively. Each file in the [evidence folder](../../evidence/revenue/) uses the prefix above, the run label (`before` or `after`) and the file type (`results`, `messages` or `plan`).
