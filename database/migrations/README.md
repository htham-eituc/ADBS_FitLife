# Database migrations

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

## 010: Automatically assign a manager to new branches

Run `010_auto_branch_manager.sql` after 009. It updates `usp_SaveBranch` to
reuse an available former manager or create a placeholder employee when needed.
If 004 is rerun, reapply 010.

## 011: Create a dedicated manager for every new branch

Run `011_dedicated_branch_manager.sql` after 010. This replaces the reuse policy:
every new branch gets a dedicated STAFF row and current WORK_ASSIGNMENT. Existing
employees and assignments are preserved. If 010 is rerun, reapply 011 afterwards.

## 012: Fill missing managers and sales employees

Apply `012_backfill_branch_staff.sql` after 011. It creates staff and current
assignments only for branches missing a current manager or sales employee. It is
atomic and repeatable; existing employees and assignments are not moved or
replaced.

## 013: Future member plan status

`013_future_member_plans.sql` updates plan-status reporting so future plans show
`Chưa bắt đầu`. Apply it after 012, and reapply it if 003 is rerun.