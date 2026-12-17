# Database migrations

Run migrations in the order below. Migration files change the schema or application
procedures; files under `../seeds/` are separate, optional development data.

| Order | Migration | Purpose |
| --- | --- | --- |
| 001 | `001_create_schema.sql` | Initial schema, keys, constraints and indexes |
| 002 | `002_add_images_and_ids.sql` | Catalog images, generated IDs and payment setup |
| 003 | `003_members_plans.sql` | Member management and plan status |
| 004 | `004_staff_pt.sql` | Staff assignments and PT appointments |
| 005 | `005_branch_management.sql` | Branch management and service assignments |
| 006 | `006_service_images.sql` | Default service images |
| 007 | `007_service_descriptions.sql` | Service and amenity descriptions |
| 008 | `008_billing_reports.sql` | Billing and reporting indexes |
| 009 | `009_checkins.sql` | Gates, check-in/check-out and visit history |
| 013 | `013_checkin_fixes.sql` | One visit per spa ticket, manual exit at a suspended gate |

## Fresh database setup

Create an empty database and select it explicitly for every command. Replace
`localhost` and `FitLifeHubDB_Test` with your SQL Server and database names.

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/001_create_schema.sql
# Optional fictional sample data: run before generated-ID sequences are initialized.
# sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/seeds/001_simple_sample_data.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/002_add_images_and_ids.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/003_members_plans.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/004_staff_pt.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/005_branch_management.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/006_service_images.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/007_service_descriptions.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/008_billing_reports.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/009_checkins.sql
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/013_checkin_fixes.sql
```

Stop if a command fails. Run each migration once unless its section explicitly
allows rerunning it. Do not rerun 001 or load fixed-ID seed 001 after sequences
have been initialized. Sequence gaps after rollback are normal.

Optional seed `002_products.sql` adds catalog products after migration 002.
`003_service_plans.sql` is a data seed, not migration 003. Sample seed 001 uses
fixed 2026 dates and is intended for disposable development databases.

## Existing databases and renamed files

Apply only migrations that have not already been applied. Keep existing data.
These PR files were renumbered to follow the Staff/PT migration already on main:

| Previous filename | Current filename |
| --- | --- |
| `004_branch_management.sql` | `005_branch_management.sql` |
| `005_service_images.sql` | `006_service_images.sql` |
| `006_service_descriptions.sql` | `007_service_descriptions.sql` |

A renamed file is the same migration; renaming does not require applying it
again. If Staff/PT is missing, apply `004_staff_pt.sql` once even if the old
branch migration was already applied. Do not rerun Staff/PT: it creates sequences,
defaults and indexes without guards for existing objects.

## 001: Initial schema

Creates the 34 tables, primary and foreign keys, candidate keys, value checks
and filtered indexes. It contains no seed data and does not reset an existing
schema. Initial integer IDs are supplied by the application; later migrations
add generated defaults for supported workflows.

Cross-table rules such as appointment eligibility, stock posting and plan limits
also require the later procedures and application transactions. The initial
trainer-slot index alone does not prevent member appointment conflicts.

## 002: Images, generated IDs and payments

Adds catalog image URLs and generated defaults for Product, Service, Amenity,
ServicePlan and StockReceipt IDs, preserving existing IDs. Missing branch/product
stock pairs are initialized to zero without replacing existing quantities.

The final `BEGIN payment setup` block adds generated IDs for INVOICE,
PAYMENT_TXN, POINT_TRANSACTION and MEMBER_PLAN and supports manual bank-transfer
confirmation. For databases that ran an earlier 002 without that block, apply
only the missing block. Invoice creation does not change stock; payment
confirmation posts stock once in the same transaction.

The server posts stock receipt quantities itself. An existing experimental
`TR_STOCK_RECEIPT_LINE_post` trigger must not also post the same receipt.

## 003: Members and plans

Adds generated member IDs, card-code generation and the stored procedures
`usp_CreateMember`, `usp_UpdateMember`, `usp_DeleteMember` and
`usp_RefreshMemberPlanStatus`. These enforce member input and deletion rules.
`vw_MemberSummary` and `vw_MemberPlanStatus` expose member and plan status.
The server refreshes persisted plan status before listing member plans.

Restricted application users need EXECUTE on those four procedures and SELECT
on both views, plus the table access used by the endpoints.

## 004: Staff and PT

Adds generated staff and appointment IDs, active-assignment and member-plan-slot
indexes, and staff/PT procedures. Existing data must have no duplicate active
assignments or duplicate non-cancelled slots for a member plan.

Completing a session after its end time deducts one PT session in the same
transaction. Cancellation preserves the balance. Transfers or departures with
upcoming bookings are rejected until those appointments are handled.

Restricted users need EXECUTE on `usp_CreateStaff`, `usp_UpdateStaff`,
`usp_TransferStaff`, `usp_EndStaffAssignment`, `usp_DeleteStaff`,
`usp_CreatePtAppointment`, `usp_CancelPtAppointment`, `usp_CompletePtAppointment`
and `usp_ReviewTrainer`; SELECT on tables used by staff/PT endpoints; and
INSERT/UPDATE on COMMISSION_RATE for the commission editor.
The current application has no authentication; a supplied trainer ID is not
proof of login.

## 005: Branch management

Adds generated branch IDs and `usp_SaveBranch`, `usp_SetBranchServices` and
`usp_DeleteBranch`. Branch status can be chosen without changing related gate,
staff or PT records. This migration can be rerun to update its procedures;
sequence/default creation is guarded. Existing rows and indexes are preserved.

Older versions of migration 001 created BRANCH_AMENITY without `quantity`.
Migration 005 adds the missing column and initializes existing assignments to 1.
Review these quantities in the catalog because the old schema did not store
counts. Existing quantities are unchanged if the column is already present.
If 005 previously failed with `Invalid column name 'quantity'`, rerun the entire
updated 005 script; then continue with 006 and 007. Do not rerun 001 or 004.

Restricted users need EXECUTE on the three procedures and SELECT on BRANCH,
BRANCH_PHONE, ACCESS_GATE, WORK_ASSIGNMENT, PT_APPOINTMENT, CHECKIN, SERVICE_PLAN
and vw_MemberPlanStatus. Catalog endpoints also require SELECT/INSERT/UPDATE/DELETE
on SERVICE, AMENITY, BRANCH_SERVICE and BRANCH_AMENITY, plus UPDATE on
ServiceIdSequence and AmenityIdSequence.

See [Branch management demo](../../docs/branch-management-demo.md) for API and
SQL examples, and [server setup](../../server/README.md) for application permissions.

## 006: Default service images

Fills missing service images using existing assets under `/images/packages/`.
Migration 002 already adds `SERVICE.image_url`; do not rerun 002 for this purpose.
Existing nonempty image URLs are preserved. This script can be rerun.

## 007: Service and amenity descriptions

Adds nullable `description` columns to SERVICE and AMENITY if an older schema
does not have them. If 007 failed with `Invalid column name 'description'`,
rerun the entire updated script; existing description columns are preserved.

Updates known original seed descriptions and earlier generated descriptions for
the five services and ten sample amenities. It preserves user-edited text,
amenity names, images, assignments and plans. This script can be rerun.

## 008: Billing and reporting indexes

Run `008_billing_reports.sql` after 001-007. It adds indexes for paid-invoice
reporting, member invoice history, and points history. It can be rerun and does
not change payment, inventory, plan activation or tier rules.

A restricted application user also needs `GRANT EXECUTE ON dbo.usp_CreateMember`, `usp_UpdateMember`, `usp_DeleteMember` and `usp_RefreshMemberPlanStatus`, plus `GRANT SELECT ON dbo.vw_MemberSummary` and `dbo.vw_MemberPlanStatus`.

## 009: Check-ins

`009_checkins.sql` covers gates, check-in/check-out and visit history. Run it once after 001-008; the entry check uses `vw_MemberPlanStatus` from 003.

- `CHECKIN.checkin_id` gets a database-generated default (`CheckinIdSequence`). `ACCESS_GATE` gets `status` (`Hoạt động` / `Tạm ngưng`, existing gates become active) and an optional `description`.
- `usp_CreateAccessGate` gives a new gate the next number in its branch. Updating a gate's status and deleting an unused gate are plain statements in the server repository; a gate that already has visits cannot be deleted (FK from `CHECKIN`).
- `usp_GateCheckIn` takes a card code (gate) or a member ID (manual entry at reception) and opens a visit only if the gate is active, the branch is open and within opening hours, the member has a started, unexpired plan with sessions left for a service the branch offers, the member has no open visit, and the branch is below capacity. Entries of one branch are serialized with `sp_getapplock`; `UX_CHECKIN_open_member` still blocks a second open visit when two branches race.
- `usp_GateCheckOut` closes the member's open visit at the same branch. Leaving is allowed after closing time or with an expired plan.
- Rejections throw 50002 with the reason (for example `Ngoài giờ mở cửa của chi nhánh (06:00–22:00).`), returned by the API as 409.
- `vw_CheckinHistory`, `vw_AccessGateSummary` and `vw_BranchOccupancy` feed the history list, the gate list and the occupancy numbers. Times are returned as `YYYY-MM-DDTHH:MM:SS` strings in the database's local time.

```powershell
sqlcmd -S localhost -E -C -I -b -d FitLifeHubDB_Test -f 65001 -i database/migrations/009_checkins.sql
```

A restricted application user also needs `GRANT EXECUTE ON dbo.usp_CreateAccessGate`, `usp_GateCheckIn` and `usp_GateCheckOut`, `GRANT SELECT ON dbo.vw_CheckinHistory`, `dbo.vw_AccessGateSummary` and `dbo.vw_BranchOccupancy`, plus `GRANT UPDATE, DELETE ON dbo.ACCESS_GATE`.

## 013: Check-in fixes

`013_checkin_fixes.sql` runs after 012 (or after 009 if 010-012 are not in the repository yet) and can be rerun. It also keeps the `Chưa bắt đầu` member status from 012, so rerun 013 whenever 012 is rerun. A spa ticket is marked as used when it opens the gate, reception can record an exit at a suspended gate, and `last_check_in` is returned in local time.
