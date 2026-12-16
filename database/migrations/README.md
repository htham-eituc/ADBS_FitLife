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

Only migrations 001 and 002 are required. The previous experimental migrations 003 through 006 have been removed; their inventory history, thresholds and cross-table service extensions are not part of the current Product/Inventory scope.

002 adds nullable image_url columns to PRODUCT, SERVICE and SERVICE_PLAN, plus database-generated defaults for Product, Service, Amenity, ServicePlan and StockReceipt keys. Existing IDs and foreign keys stay valid. New application inserts omit these IDs. It also checks nonblank catalog names and basic image URL shape. It does not create a new inventory table. It fills only missing branch/product stock pairs with quantity zero, preserving existing quantities. Seed 002 does the same after adding catalog products.

Fresh local database order:

1. Create a new empty fitline_hub_test. Keep any existing database/data you need.
2. Run 001_create_schema.sql.
3. Optionally run ../seeds/001_simple_sample_data.sql before 002: this seed supplies fixed IDs.
4. Run 002_add_images_and_ids.sql once.
5. Optionally run ../seeds/002_products.sql for original UI product names/images. ../seeds/003_service_plans.sql is a separate, optional data seed for the hidden service module; it is not migration 003.

Example after creating the new database:

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/001_create_schema.sql
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/seeds/001_simple_sample_data.sql
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/002_add_images_and_ids.sql
```

Run each migration once and check for success. Do not rerun 001/002 on an already configured database or load fixed-ID seed 001 after the sequences are initialized. Sequence gaps after rollback are normal.

Stock receipts and STOCK already exist in 001. The server saves receipt headers/lines and adds stock in one transaction. Product creation initializes one real zero-stock row at every branch. Adjustments update STOCK directly and check the previous quantity to prevent overwriting a stale value. Zero-stock rows cannot be removed independently. There is no adjustment-history table, low-stock threshold or retry-key requirement in this setup.

The final marked `BEGIN payment setup` block in 002 supports manual payment
confirmation: it generates IDs for INVOICE, PAYMENT_TXN, POINT_TRANSACTION and
MEMBER_PLAN, and permits Chuyển khoản on paid invoices while preserving existing
payment methods. For a database that already ran 002, select and run only this
block. Restricted application-user permissions are listed in server/README.md.
Invoice creation leaves stock unchanged; confirming payment posts stock exactly
once inside the same transaction as the invoice/payment update.

The existing local fitline_hub_test was not reset. Unused columns/tables from earlier experiments are retained to avoid deleting data, but current Product/Inventory queries do not use them. The old TR_STOCK_RECEIPT_LINE_post trigger was removed locally because the server now posts stock. Do not run an older backend that also relies on that trigger.

This setup was verified in a separate newly created database using only 001, sample seed 001 and 002. The temporary verification database was removed afterwards.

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

## 004: Branch management

Apply `004_branch_management.sql` after 001-003. This adds generated branch IDs
and three stored procedures: `usp_SaveBranch`, `usp_SetBranchServices` and
`usp_DeleteBranch`. Existing rows, seed files and indexes are unchanged. The
migration can be rerun: the sequence/default is created once; procedures are
updated with CREATE OR ALTER. Rerun 004 if an earlier version blocked branch
status changes based on gates, managers or PT/staff assignments; the current
version allows choosing either status directly without changing related records.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/004_branch_management.sql
```

Use your database/server name if different. For a restricted application user,
grant EXECUTE on these three procedures and SELECT on BRANCH, BRANCH_PHONE,
ACCESS_GATE, WORK_ASSIGNMENT, PT_APPOINTMENT, CHECKIN, SERVICE_PLAN and
vw_MemberPlanStatus. The existing catalog repositories also require SELECT,
INSERT, UPDATE, DELETE on SERVICE, AMENITY, BRANCH_SERVICE and BRANCH_AMENITY,
and UPDATE on ServiceIdSequence and AmenityIdSequence. No index or schema
modification permission is required by the application.

See [Branch management demo](../../docs/branch-management-demo.md) for setup,
SQL verification, API behavior and ownership boundaries.

## 005: Default service images

Migration 002 already adds `SERVICE.image_url`. Do not rerun 002 on an existing
DB. Run `005_service_images.sql` to fill missing service images with existing UI
assets: Gym/gym.jpg, Yoga/yoga1.jpg, GroupX/groupx.jpg, PT/pt.jpg and
Spa/spaticket.jpg under `/images/packages/`. Existing nonempty URLs are preserved;
the script can be rerun. No table/index or seed file is changed.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/005_service_images.sql
```

The navbar page `/member/facilities` reads `/api/branch-catalog` and shows only
services/amenities assigned to the selected branch. Service images always come
from `SERVICE.image_url`. Uploads use POST `/api/services/image`; saving the
service through PUT `/api/services/:id` persists the URL.

## 006: Service and amenity descriptions

Run `006_service_descriptions.sql` after 001-005 to replace the five short seed
service descriptions with concise Vietnamese text for the member discovery page.
It also fills short descriptions for the ten sample amenities, matching their
original sample IDs and known display names (or original numbered seed names).
Amenity names are not changed.
Only NULL/blank, exact original seed text or the earlier generated descriptions
are updated, so rerunning also shortens the previous version of migration 006. Descriptions
edited by users, service images, branch assignments, plans and seed files are
preserved. The script can be rerun safely and does not change indexes or schema.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/006_service_descriptions.sql
```


## 007: Automatically assign a manager to new branches

Run `007_auto_branch_manager.sql` after 004-006. Apply 007 again if 004 is rerun,
as 004 contains the older definition of `usp_SaveBranch`.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/007_auto_branch_manager.sql
```

New branches, including temporarily closed branches, get exactly one current
`WORK_ASSIGNMENT` with position `Quản lý chi nhánh`, starting today. The procedure
first reuses a former manager with no current or future assignment in any role.
If no one is available, it creates a STAFF placeholder named `Quản lý CN<id> -
<branch name>`, with a `000`-prefixed placeholder phone. HR must replace the
placeholder name/contact with the real employee details. No salary is invented;
HR must configure salary separately. Existing/future assignments are preserved.

Branch configuration, zero-stock rows, STAFF creation and assignment share one
transaction. A failure rolls everything back. Edits do not create extra managers;
existing branches are not backfilled. Auto-assigned branches now have personnel
history, so the existing DELETE guard rejects deletion until that history is
resolved through the appropriate personnel workflow; use Tạm đóng to retain it.

No new application grants are needed: the existing `EXECUTE` permission on
`usp_SaveBranch` reaches the helper and tables through the dbo ownership chain.
The Branch API returns `manager_count` and `manager_names` for verification.


## 008: Create a dedicated manager for every new branch

Run `008_dedicated_branch_manager.sql` after 007. This replaces 007's reuse policy:
every new branch now creates a new STAFF row and one current WORK_ASSIGNMENT
for that branch, even if an idle former manager exists. Existing employees and
all their assignments are preserved. Editing a branch does not create another
manager. The records still share the branch creation transaction.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/008_dedicated_branch_manager.sql
```

Generated name/contact are placeholders as described in 007; no salary is
invented. Apply migrations in order; if 007 is rerun, rerun 008 afterwards.


## 009: Fill missing managers and sales employees

Apply `009_backfill_branch_staff.sql` after 008. It creates a new STAFF row and
current WORK_ASSIGNMENT for each branch missing a current manager, and another
for each branch missing a current `Nhân viên bán hàng`. Existing employees and
assignments are never moved or replaced. This covers closed branches as well.
The backfill is atomic and repeatable: rerunning with all roles present creates
zero employees. Future new branches create both roles in the branch transaction.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/009_backfill_branch_staff.sql
```

Names and `000`-prefixed phones are placeholders; no salary is generated. Verify
current assignments using `/api/catalog/options` (also used by receipt forms)
and manager names via `/api/branches`. Rerun 009 after rerunning 007/008.


## 010-011: Module 02 gate and plan eligibility

Apply `010_module02_gate.sql` then `011_future_member_plans.sql` after 009.
010 generates CHECKIN IDs and adds transactional scan, gate maintenance, visit
history, context/occupancy and Spa-use procedures. 011 shows future plans as
`Chưa bắt đầu` without storing that computed value in MEMBER_PLAN. Reapply 011
if 003 is rerun. Existing history and indexes are preserved.

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/010_module02_gate.sql
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/011_future_member_plans.sql
```

Grant only EXECUTE on `usp_GetGateContext`, `usp_ListCheckins`,
`usp_SaveAccessGate`, `usp_ScanGate`, `usp_UseSpaTicket` to the application's DB
user. The application needs no direct CHECKIN/SPA_USAGE writes or sequence
permission; dbo ownership chaining covers the procedure bodies.

The gate takes time from SQL Server, checks one open visit globally, branch
capacity/hours/status and any qualifying owned plan. Entry never consumes PT/Spa.
Exit checks the existing branch and chronology but allows closed/outside-hours
branches and expired packages. Spa use checks ownership and decrements once.
Branch/member locks serialize conflicting scans, with the existing unique open
member index as a final safeguard. Payment locks the member while creating term
renewals so periods of the same service do not overlap.

```powershell
npm run test:module02:db -w server
npm run seed:module02 -w server
```

The seed creates reserved DEMO M02 branches/members and pays simulated invoices
before granting packages. Only reserved expired/future/exhausted entitlement
fixtures are adjusted using Windows SQL admin access. It preserves visit history
and does not replenish used Spa tickets. See `docs/module-02-demo.md` for actual
IDs/card codes and browser steps. The role switcher remains a demo, not real
account authentication; gate input simulates a device scan, not physical hardware.
