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

## 004: Staff and PT

Run `004_staff_pt.sql` once after 003. It adds generated staff and appointment IDs, an active-assignment index, staff and PT stored procedures. The server uses these procedures for changes that span records or require concurrency checks. Availability and commission inputs are read directly. An existing database must have no duplicate active assignments or duplicate non-cancelled slots for the same member plan before the new indexes are created.

The trainer marks a booked session complete after its end time. The procedure deducts one PT session and records completion in one transaction. Cancellation leaves the session balance unchanged. Transfers or departures with upcoming booked sessions are rejected until those appointments are handled. The current application has no authentication; the trainer ID supplied to completion identifies the trainer for the selected appointment but is not proof of login.

Restricted application users need `EXECUTE` on `usp_CreateStaff`, `usp_UpdateStaff`, `usp_TransferStaff`, `usp_EndStaffAssignment`, `usp_DeleteStaff`, `usp_CreatePtAppointment`, `usp_CancelPtAppointment`, `usp_CompletePtAppointment`, and `usp_ReviewTrainer`, plus read access to the staff, branch, plan, appointment, review, and commission tables used by the endpoints. The commission-rate editor also needs update and insert access to `COMMISSION_RATE`.
