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

- Integer IDs are supplied by the application; they are not identity columns.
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
