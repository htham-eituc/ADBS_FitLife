# FitLife report dataset

For TV3's package, staff history and inventory measurements, see the
[TV3 handoff](TV3/README.md). Its scripts and captured evidence are separate
from the dataset seed scripts below.

This is fictional, set-based SQL Server data for the ten scenarios in
`docs/db-advanced-plan.md`. It is a seed and validation suite; it does not
apply proposed benchmark indexes or execute the before/after measurements.

## Before running

Use a **dedicated FitLife benchmark database** with `001_create_schema.sql` and
`002_finalize_schema.sql` already applied. Apply `003_optimized_schema.sql` for
the complete app or an optimized benchmark copy, after loading the data. To
isolate an optimization, follow the scenario guide and apply only its section
on a disposable copy. After loading past check-ins on an already optimized
database, rebuild CHECKIN_HOURLY_STAT as documented in the migration guide. The seed scripts require it to be empty and do not
delete or reset anything. If it contains disposable data, the optional
`00_delete_existing_data.sql` deletes **all FitLife rows**, including application
and sample data. It is not restricted to benchmark-generated rows. Never use it
on a database whose existing data must be kept.

To run `00`, open it in SSMS, select the benchmark database, set
`@ExpectedDatabase` to that database's exact name and set `@ConfirmDelete` to
`DELETE ALL FITLIFE DATA`, then execute it. The delete runs in one transaction,
with constraints enabled, and displays per-table deletion counts. It may require
substantial transaction-log space. It preserves schema, indexes, and sequence
positions; it does not reset existing indexes to a benchmark baseline. Unexpected
foreign-key references from custom tables cause the transaction to fail and roll
back. Backups and external resources are not touched.

The first seed script rejects nonempty parent tables; the second rejects a
nonempty workload.
They are not designed to merge with existing fixtures or run concurrently
with the application. Run both parts in the same calendar month.

Allow space for 2.16 million check-ins, indexes and transaction logs. Each seed
part is transactional: a failure rolls back that part, but SQL Server sequences
can advance on rollback. Rerun the failed part only after addressing the error;
never rerun a completed part. The seed uses the project's sequences so future
application inserts do not collide with seeded keys.

From PowerShell, in the repository root, replace both server and database with
your own values. `127.0.0.1,1433` is an example, not a discovered endpoint.
The example uses Windows authentication; use your established `sqlcmd`
authentication options if your instance requires something else.

```powershell
$benchmarkServer = '127.0.0.1,1433'
$benchmarkDatabase = 'FitLifeBenchmark'
sqlcmd -S $benchmarkServer -d $benchmarkDatabase -E -C -b -I -f 65001 -i database/benchmark/01_seed_parent_tables.sql
# Continue only if the previous command succeeded (PowerShell: $LASTEXITCODE -eq 0).
sqlcmd -S $benchmarkServer -d $benchmarkDatabase -E -C -b -I -f 65001 -i database/benchmark/02_seed_large_tables.sql
# Continue only if the previous command succeeded.
sqlcmd -S $benchmarkServer -d $benchmarkDatabase -E -C -b -I -f 65001 -i database/benchmark/03_validate_data.sql
```

In SSMS, select the benchmark database and run the three UTF-8 scripts in the
same order. Do not continue if a script reports an error. The validator reports
counts and distributions, throws on failed business checks, and runs
`DBCC CHECKCONSTRAINTS`; inspect its output for violations as well.

## Dataset and assumptions

The workload begins six complete calendar months before the current month.
It contains 60,000 members (51,000 opening members and 1,500 registrations
per month), 120,000 member plans, 90,000 invoices, 180,000 invoice lines,
2,160,000 check-ins and 18,000 PT appointments. Three years of yearly member
statistics include the current year and the two preceding years. `03` lists
the other expected counts.

Most visits occur in the six completed months. The final 120 rows represent
currently open visits and occur in the current month; they remain within the
2.16 million total. Six months of booked/complete/cancelled PT demand are
represented by 80% completed, 10% cancelled and 10% future bookings. Existing
member plans are opening balances: the schema does not link a member plan to
the invoice line that sold it. Synthetic plan sales therefore represent
independent sales rather than an auditable purchase history for every plan.

Initial stock receipts occur immediately before the six-month window. Current
stock is calculated as received quantities less paid product sales. Failed
payment attempts do not award points; successful payments and annual statistics
are calculated from the invoice lines. Historical zero-spend years are explicit
zero rows, not inferred past sales. Dates cover the current and previous year
when the six-month interval crosses New Year.

All branches offer all services. All members receive a one-year term plan;
1,000 opening members have a term plan expiring within approximately one week.
45,000 also receive a PT plan and the remaining 15,000 receive a used spa
ticket. Work assignments change halfway through the period, with trainer
appointment branches chosen from the assignment valid on the appointment date.
This is deterministic synthetic data, not an estimate of actual FitLife activity.
Approximately 85% of historical visits start in the 17:00–20:00 peak window;
this is a workload assumption, not a measured demand curve.
The unassigned 27,000 monthly events mentioned in the size document are not
invented.

`MEMBER_YEAR_STAT` follows the existing calendar-year implementation. It does
not implement a rolling 12-month loyalty rule. Similarly, loading valid data does
not by itself prove concurrency safety, index effectiveness, partition pruning,
or the 50 ms check-in objective; those require their own report experiments.
