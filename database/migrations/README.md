# Database installation

The submission has three migrations. Run them in order in the intended database;
none creates or selects a database. `001_create_schema.sql` is unchanged.
The files in `../seeds/` are optional data, not migrations.

| Order | File | Contents |
| --- | --- | --- |
| 001 | [001_create_schema.sql](001_create_schema.sql) | Original 34-table schema, keys, checks and original filtered unique indexes |
| 002 | [002_finalize_schema.sql](002_finalize_schema.sql) | Generated IDs/images, payment rules, final member/staff/branch/PT/gate workflows, integrity indexes, assignment trigger, required backfills, commissions |
| 003 | [003_optimized_schema.sql](003_optimized_schema.sql) | Reporting/history and package indexes; monthly CHECKIN partitioning, read indexes, hourly summary, optimized read procedures/view |

## Fresh installation

Use SQL Server 2017 or newer and a login allowed to create/alter the required
objects. Select the intended **empty** database in SSMS, keep UTF-8 encoding,
and execute whole files in order. Stop on any error. The files contain `GO`
batch separators; a driver must submit one batch at a time on the same connection.
With `sqlcmd`, use `-b` to stop on an error:

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/001_create_schema.sql
# Optional fixed-ID sample: run BEFORE generated-ID sequences are initialized.
# sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/seeds/001_simple_sample_data.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/002_finalize_schema.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/003_optimized_schema.sql
```

All three are needed before running the current complete app: its check-in,
occupancy and member-care APIs call the read procedures installed by 003.
For isolated SQL baselines, 001 + 002 deliberately omit performance additions.

Optional catalog seeds `../seeds/002_products.sql` and `003_service_plans.sql`
run after schema setup and explicitly require database name `fitline_hub_test`.
Seed 003 needs the standard services from seed 001 or equivalent existing data.
Sample dates are fixed in 2026 and can become historical. An unseeded installation
creates no services, tiers, branches, members or trainers: populate reference data
before demonstrating the app. The app selects a real branch ID from the database.

## Functional schema: 002

- Sequences/defaults preserve existing seed IDs and initialize after their maxima.
  Catalog, stock receipt, member, branch, invoice, payment, loyalty, purchased-plan,
  staff, PT appointment and check-in IDs are generated in the database.
- Catalog image validation and original default images/descriptions are retained;
  custom URLs/text are preserved. Missing branch/product stock pairs are backfilled.
- Member CRUD enforces age and duplicate contact/ID rules. Final plan views show
  future plans as `Chưa bắt đầu`, compute expiry/session status, and return local
  check-in timestamps. Status refresh persists only expired/used-up states.
- Branch creation assigns a dedicated manager and sales employee atomically.
  Existing branches receive only missing roles; existing employees are not moved.
  Generated contacts are placeholders and salary must be entered separately.
- Integrity indexes `UX_WORK_ASSIGNMENT_active` and
  `UX_PT_APPOINTMENT_member_slot` stay in 002. Original trainer-slot, open-visit
  and successful-payment uniqueness stays in unchanged 001. These enforce
  correctness and must remain enabled even on performance baselines.
- Assignment overlap checks, transfer guards and assignment locks during booking
  retain the final policy. Transfers into past months or affecting completed PT
  sessions are rejected; HLV-to-HLV transfers may retain future bookings.
- Final gate entry accepts any eligible member plan, independently of the
  branch's offered services, and does not consume a spa ticket. Reception can
  record an exit at a suspended gate; card scans at that gate remain rejected.
- PT hosting requires a branch offering PT and an effective HLV assignment at
  any branch. Booking validates allowance, future time and conflicts under locks.
- `usp_GetPtCommissions` uses the assignment effective on the session date and
  that month's VND/session rate. Missing/ambiguous assignments or rates raise
  50002; an empty period returns no rows. Hosting and commission branches may differ.

The consolidation preserves these policies; it does not introduce a new booking,
gate, payroll or salary rule. Direct non-overlapping historical assignment edits
are not prohibited by the transfer procedure; restrict direct writes if needed.

## Performance schema: 003

The file has three labelled sections. Normal app setup runs the **whole file**.
For controlled benchmarks only, run the opening `SET` options/prerequisite guard
and the relevant section on a separate copy to isolate its effect:

1. Billing, invoice-member and loyalty-history indexes (former migration 008).
2. `IX_MEMBER_PLAN_member_start` (performance part of former migration 015).
   A same-named index with a different definition is rejected.
3. CHECKIN optimization (former migration 017): `pf_CheckinMonth` /
   `ps_CheckinMonth`, partitioned clustered index, nonclustered primary key,
   open-branch/member-history indexes, `CHECKIN_HOURLY_STAT`, and read procedures.
   `vw_AccessGateSummary` intentionally replaces the baseline view from 002 with
   the existing FORCESEEK version; the performance change belongs with its index.

Partition boundaries cover June 2026 through December 2027 with RANGE RIGHT.
Dates outside the boundaries remain valid in the end partitions; add future
boundaries as maintenance when extending the dataset. Partitions use PRIMARY.
CHECKIN's primary key remains unique globally on `checkin_id`.

003 rebuilds CHECKIN, so run it without competing application writes and with
adequate log/disk space. It keeps existing guards for already-installed indexes,
partition objects and the summary table, and can be rerun after 002. It does not
repair arbitrary schema drift. No benchmark-only revenue summaries or candidate
S6 indexes have been promoted into the migration.

The installation refreshes completed-day hourly summaries. Schedule
`EXEC dbo.usp_RefreshCheckinHourlyStat` after midnight; no scheduler is installed.
After loading/editing historical check-ins, on the intended database run:

```sql
TRUNCATE TABLE dbo.CHECKIN_HOURLY_STAT;
EXEC dbo.usp_RefreshCheckinHourlyStat;
```

Do not benchmark the live app's startup against an unoptimized baseline: some
app read procedures exist only after 003.

## Existing databases and historical evidence

This is a **fresh-install consolidation**, not an upgrade/reset script. Never
replay 001 or 002 against a database that already ran the former incremental
chain. An existing database that applied former 001–017 already has these
objects and needs no action merely because the files were renamed. For a
partially migrated database, identify its installed objects and use the original
missing migrations from version control, or build a separate fresh database.
Do not mix the old chain with the consolidated files.

| Former migration(s) | Submission location |
| --- | --- |
| 002–007, 009–014 | 002 final functional definitions and retained data transformations |
| 015 assignment trigger, transfer and booking procedures | 002 |
| 016 PT commission calculation | 002 |
| 008 reporting indexes | 003 section 1 |
| 015 package lookup index | 003 section 2 |
| 017 CHECKIN optimization | 003 section 3 |

Superseded procedure/view bodies and the intermediate 010/011 branch-save
versions are omitted. The final manager/sales backfill from 011 is retained.
Original benchmark captures retain their historical migration numbers and dates;
their links and runnable prerequisites point to the new locations. New baseline
captures must be labelled separately because 002 includes later functional fixes.

## Permissions and verification

Install with a schema-owner/deployment account. The runtime account needs table
permissions used by the repositories, SELECT on the member/check-in/gate views,
EXECUTE on the corresponding CRUD, booking, check-in, commission and optimized
read procedures, and sequence permissions for inserts using generated defaults.
It does not need CREATE DATABASE or migration privileges to run the app.

For the existing SQL login `fitlife_dev`, an administrator can run
[grant_fitlife_dev.sql](../security/grant_fitlife_dev.sql) in the selected app
database. Set its `@ExpectedDatabase` first. It creates/repairs the database user
and grants CONNECT plus dbo data, procedure and sequence access. It does not
grant db_owner or deployment permissions and does not change the login password.

Before submission, validate fresh seeded and unseeded installations in disposable
databases. Compare columns, defaults, checks, FKs, integrity/performance indexes,
module definitions/settings, sequences, partitions and seeded rows against the
old chain; run the TV2 S5 and TV3 staff correctness scripts and relevant API tests.
Never use the existing app database as a migration test target.

### Consolidation verification — 27 December 2026

The original 001–017 chain and the new 001–003 sequence were installed in
separate disposable SQL Server databases with the same optional sample seed
loaded immediately after 001. Comparison passed for all columns, defaults,
checks, foreign keys, index columns/options/data spaces, module bodies and SET
settings, sequence values, partition boundaries, and every row in every table.
The comparison included 32 modules, 14 sequences and 19 partition boundaries.

Rerunning 003 preserved the same schema and data. A third database confirmed
that all three scripts also install without optional seed data. Smoke calls to
`usp_GetCheckins`, `usp_GetInactiveMembers` and `usp_GetOccupancyByHour` succeeded;
all five TV2 S5 correctness cases passed. The PT availability/commission API and
branch validator suites passed (26 tests). These checks do not replace the
separate two-session booking evidence or large-dataset performance captures.

All disposable databases were removed after verification. The existing app
database was not migrated. 001 was also compared byte-for-byte with its original;
its SHA-256 remains
`b398b0053ee5175bbfb2ef01a3d700e83e703a4ff3965639195da4cadec5c419`.
