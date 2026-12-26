# Database migrations

Run migrations in numeric order. Files under `../seeds/` contain optional
development data and are separate from schema migrations.

| Order | Migration | Purpose |
| --- | --- | --- |
| 001 | `001_create_schema.sql` | Initial schema and constraints |
| 002 | `002_add_images_and_ids.sql` | Catalog images, generated IDs and payment setup |
| 003 | `003_members_plans.sql` | Member management and plan status |
| 004 | `004_staff_pt.sql` | Staff assignments and PT appointments |
| 005 | `005_branch_management.sql` | Branch management and service assignments |
| 006 | `006_service_images.sql` | Default service images |
| 007 | `007_service_descriptions.sql` | Service and amenity descriptions |
| 008 | `008_billing_reports.sql` | Billing and reporting indexes |
| 009 | `009_checkins.sql` | Gates, check-in/check-out and visit history |
| 010 | `010_auto_branch_manager.sql` | Assign a manager to each new branch |
| 011 | `011_backfill_branch_staff.sql` | Fill missing manager and sales assignments |
| 012 | `012_future_member_plans.sql` | Report future member plans as not started |
| 013 | `013_checkin_fixes.sql` | Spa ticket check-in and suspended-gate exit fixes |
| 014 | `014_report_cross_branch_rules.sql` | Cross-branch gate and PT booking rules |
| 015 | `015_staff_assignment_integrity.sql` | Package lookup index, assignment overlap and transfer safeguards |

For a fresh database, run the scripts below in order. Replace the server and
database names as needed. Optionally load the fictional sample data after 001,
before generated-ID sequences are initialized.

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/001_create_schema.sql
# Optional: sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/seeds/001_simple_sample_data.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/002_add_images_and_ids.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/003_members_plans.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/004_staff_pt.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/005_branch_management.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/006_service_images.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/007_service_descriptions.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/008_billing_reports.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/009_checkins.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/010_auto_branch_manager.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/011_backfill_branch_staff.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/012_future_member_plans.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/013_checkin_fixes.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/014_report_cross_branch_rules.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/015_staff_assignment_integrity.sql
```

## 001: Initial schema

`001_create_schema.sql` creates the 34 tables from the FitLife Hub logical
model, with primary keys, foreign keys, candidate keys and row-level value
checks. It also adds filtered unique indexes for one successful payment per
invoice, one open check-in per member and one non-cancelled trainer appointment
per time slot. It contains no seed data.

1. Create an empty test database, for example `FitLifeHubDB_Test`, in SSMS.
2. Open `001_create_schema.sql` in SSMS and select the test database in the
   query window's database dropdown. The script does not select a database.
3. Execute the entire script. It runs as one transaction and rolls back on an
   error. Check the Messages tab, then refresh the Tables folder.
4. Test constraints with representative valid and invalid records. Once
   reviewed, run the script once in the empty `FitLifeHubDB` database.

This is an initial migration, not a reset script: it does not drop existing
objects or overwrite an existing schema. After it has been applied, put schema
changes in new migration files rather than editing the applied migration.

For a small fictional dataset, run `../seeds/001_simple_sample_data.sql` once
after this migration, with the same empty test database selected in SSMS. The
seed uses fixed 2026 dates, inserts rows inside a transaction, and is intended
for disposable development databases, not existing project data. It includes
five services and three tiers, the full allowed domains, and creates extra rows
where needed for consistent plan purchases and branch/product stock pairs.
It is not a performance or concurrency test dataset.

### Implementation choices and scope

- In migration 001, integer IDs are supplied by the application; they are not identity columns. Migration 002 adds generated defaults for the catalog modules listed below.
  Plan codes and other codes use variable-length strings. Names and Vietnamese
  status values use Unicode. Money uses `decimal(19,2)` and percentages use
  `decimal(5,2)`; these types and lengths should be reviewed by the team.
- The model does not specify phone, email, national ID or card-code formats;
  this migration enforces their required/unique properties but not a format.
- Rules involving other rows or tables are not fully enforced here, including
  subtype exclusivity, plan-specific session limits, tier ordering, payment
  and stock workflows, appointment eligibility and member conflicts, branch
  capacity, assignments, derived totals and reconciliation. They need further
  transactional database or application logic. In particular, the trainer
  slot index does not enforce the separate member slot rule.
- Data types and `NOT NULL` are chosen for operational fields where the logical
  model is silent. Exit fields, pending invoice payment fields, assignment end
  date, trainer average, term-plan remaining sessions, appointment completion
  time and review comment allow NULL as appropriate.

## 002: Images and generated IDs

Run `002_add_images_and_ids.sql` once after 001. It adds catalog image fields,
database-generated defaults for catalog and receipt IDs, and zero-stock rows for
missing branch/product pairs while preserving existing IDs and quantities.

For a fresh local database, run 001, optionally load seed 001, then run 002:

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/001_create_schema.sql
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/002_add_images_and_ids.sql
```

Do not rerun 001/002 on an existing database or load the fixed-ID seed after
sequences are initialized. Later schema and procedure changes are listed below
and should be applied in numeric order.
## 003: Members and plans

`003_members_plans.sql` covers module 02 (Members, Plans). Run it once after 002.

- `MEMBER.member_id` gets a database-generated default (`MemberIdSequence`, starting after the existing seed IDs). `usp_CreateMember` also generates the card code (`CARD015`, ...) and sets the registration date to today.
- Member create, update and delete run in stored procedures: `usp_CreateMember`, `usp_UpdateMember`, `usp_DeleteMember`. They trim input, check the 16-year age rule and duplicate phone/email/national ID, and throw 50001 (invalid data), 50002 (conflict) or 50004 (not found) with a Vietnamese message that the server returns unchanged. A member who already has plans, invoices, check-ins or yearly stats cannot be deleted.
- `vw_MemberPlanStatus` computes each member plan's end date (last valid day: start date + duration months − 1 day; spa tickets have none) and effective status. `usp_RefreshMemberPlanStatus` writes `Hết hạn` / `Đã dùng hết` back to `MEMBER_PLAN`; the server calls it before listing a member's plans.
- `vw_MemberSummary` returns one row per member with tier, plan summary, last check-in and a status (`Còn hiệu lực`, `Sắp hết hạn` within 14 days, `Hết hạn`, `Chưa có gói`).

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -i database/migrations/003_members_plans.sql
```

A restricted application user also needs `GRANT EXECUTE ON dbo.usp_CreateMember`, `usp_UpdateMember`, `usp_DeleteMember` and `usp_RefreshMemberPlanStatus`, plus `GRANT SELECT ON dbo.vw_MemberSummary` and `dbo.vw_MemberPlanStatus`.

## 004: Staff and PT

Apply `004_staff_pt.sql` after 003. It adds staff assignments and PT appointment
workflows used by the staff and scheduling modules.

## 005: Branch management

Apply `005_branch_management.sql` after 004. It adds branch management
procedures and service/amenity assignments. See
[Branch management demo](../../docs/branch-management-demo.md) for verification.

## 006: Default service images

Run `006_service_images.sql` after 005 to fill missing service images with the
provided UI assets. Existing nonempty URLs are preserved; the script can be
rerun.

## 007: Service and amenity descriptions

Run `007_service_descriptions.sql` after 006. It fills the seeded Vietnamese
descriptions while preserving text edited by users.

## 008: Billing and reporting

Apply `008_billing_reports.sql` after 007. It adds indexes for invoice, payment
and member reporting queries.

## 009: Gates and check-ins (main)

Run `009_checkins.sql` after 008. It generates CHECKIN IDs, adds gate
status/description, and defines `usp_CreateAccessGate`, `usp_GateCheckIn` and
`usp_GateCheckOut`, plus views for visit history and occupancy. The main API is
`/api/gates` and `/api/checkins`.

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/009_checkins.sql
```

Entry requires an active gate, an open branch within its hours, an eligible plan
for a service at that branch, no other open visit for the member, and available
capacity. Check-out closes the open visit at the same branch and is allowed after
closing time or plan expiry. Reception can record a visit manually. A gate with
visit history cannot be deleted.

A restricted application user also needs `GRANT EXECUTE ON dbo.usp_CreateAccessGate`,
`usp_GateCheckIn` and `usp_GateCheckOut`, `GRANT SELECT ON dbo.vw_CheckinHistory`,
`dbo.vw_AccessGateSummary` and `dbo.vw_BranchOccupancy`, plus `GRANT UPDATE, DELETE
ON dbo.ACCESS_GATE`.


## 010: Assign a dedicated manager to each new branch

Run `010_auto_branch_manager.sql` after 009. It updates `usp_SaveBranch` so each
new branch receives a dedicated manager in the same transaction. Existing
employees are never reassigned. Generated STAFF records use placeholder contact
details; HR must enter real details and salary.

## 011: Fill missing branch staff

Apply `011_backfill_branch_staff.sql` after 010. It updates `usp_SaveBranch` so
new branches also receive a sales employee, then fills only missing manager or
sales assignments on existing branches. It is atomic and repeatable; existing
employees and assignments are not moved or replaced.

## 012: Future member plan status

`012_future_member_plans.sql` updates plan-status reporting so future plans show
`Chưa bắt đầu`. Apply it after 011, and reapply it if 003 is rerun.

## 013: Check-in fixes

Run `013_checkin_fixes.sql` after 012. It marks a spa ticket as used when it
opens a gate, allows reception to record an exit at a suspended gate, and returns
`last_check_in` in local time. It can be rerun; rerun 013 after 012 if 012 is
reapplied.

## 014: Cross-branch gate and PT booking

Apply `014_report_cross_branch_rules.sql` after 013. Gate entry accepts any
eligible member plan regardless of the services offered at the branch and does
not consume a spa ticket. PT booking requires an effective trainer assignment
at any branch and PT service at the hosting branch. The application still needs
a separate spa usage operation to record and consume a spa visit.

Reapply 014 and then 015 after rerunning 004; reapply 014 and then 015 after
rerunning 013. These older migrations replace procedure definitions. On a
disposable test database, verify cross-branch entry, a spa-only member whose
ticket remains unused, a trainer assigned to a different branch, rejection at
a branch without PT, and rejection when the trainer has no effective assignment.

## 015: Assignment integrity and transfers

Apply `015_staff_assignment_integrity.sql` after 014. Its trigger rejects
overlapping assignment intervals for affected staff, including multi-row writes.
It also creates `IX_MEMBER_PLAN_member_start` for package lookups, or accepts
an existing same-named index only if its definition matches.
The transfer procedure rejects dates in past months and transfers that would
change the assignment of an already completed PT appointment. A trainer may
transfer while keeping future bookings; changing away from HLV requires those
bookings to be resolved. Booking locks the effective assignment until its
transaction completes. Direct changes to historical non-overlapping rows are
not prevented by the transfer procedure; restrict direct writes if the complete
no-retroactive-edit policy is required. Salary-history writes are unchanged.

The trigger does not repair or scan existing data at installation. Review and
resolve existing overlapping intervals before applying it:

```sql
SELECT a.staff_id, a.start_date AS first_start, a.end_date AS first_end,
       b.start_date AS second_start, b.end_date AS second_end
FROM dbo.WORK_ASSIGNMENT a
JOIN dbo.WORK_ASSIGNMENT b ON b.staff_id = a.staff_id
 AND b.start_date > a.start_date
 AND (a.end_date IS NULL OR b.start_date <= a.end_date);
```

Rerunning 004 replaces the transfer and booking procedures; rerunning 014
replaces booking. Reapply 015 afterwards. Apply only to the intended database.

## 016: PT commission calculation

Apply `016_pt_commission_calculation.sql` after 015 before using the updated
commission API or TV2 S5 script. It creates the shared `usp_GetPtCommissions`
procedure, with inclusive date bounds and an optional assignment-branch filter.
Completed sessions use `appt_date` for the month/rate and the HLV assignment
effective on that date for branch attribution. Hosting branch remains unchanged
on appointments. Missing/ambiguous assignments and missing rates raise 50002
(HTTP 409 in the API); periods without completed sessions return an empty list.
Rates are VND per completed session; zero is allowed. No new index is added.

## 017: Check-in optimization

Apply `017_checkin_optimization.sql` after 014 (015 and 016 are not required). It
partitions `CHECKIN` by month, adds three indexes and the hourly summary table
`CHECKIN_HOURLY_STAT`, and creates the read procedures used by the check-in,
report and member-care pages. Apply it before running the updated app.
It rebuilds `CHECKIN`, so install it while nobody is using the app.
Run `EXEC dbo.usp_RefreshCheckinHourlyStat` once after midnight. After loading
or editing check-ins of past days, truncate `CHECKIN_HOURLY_STAT` and run it again.
