# TV3 handoff

This folder contains only the SQL, original screenshots and report contribution
needed for TV3's assigned work. Shared seed scripts remain in the parent
benchmark directory; migrations remain in `database/migrations/`.

| Task | Work | Files |
|---|---|---|
| TV3-01 | Report cross-branch rules | [Migration 014](../../migrations/014_report_cross_branch_rules.sql) |
| TV3-02 | Staff assignment and salary history (S2/S5) | [SQL and guide](scripts/staff/), [screenshots](evidence/staff/screenshots/) |
| TV3-03 | Package lookup and expiry (S1/S10) | [SQL and guide](scripts/packages/), [screenshots](evidence/packages/screenshots/) |
| TV3-04 | Branch inventory (S8) | [SQL and guide](scripts/inventory/), [screenshots](evidence/inventory/screenshots/) |
| TV3-05 | Report and combined changes | [Report](report.md), [migration 015](../../migrations/015_staff_assignment_integrity.sql) |

## Submission contents

- `report.md`: explanations and measured results with original screenshots.
- `scripts/`: SQL to reproduce the queries and functional tests in SSMS.
- `evidence/`: original screenshots grouped by task.
- Migration 015: the package index and staff safeguards, stored once in the
  migrations directory and applied after 014.

Open the report first. Follow each script folder's guide to reproduce a test
on a disposable benchmark database. SQL files with database/ID/confirmation
placeholders require editing their declarations before execution. Booking tests
roll back fixture rows but still advance the appointment sequence.

Recorded results are from 25 December 2026. Expiry results depend on server
date; timings are individual runs rather than medians. S1 measures only package
lookup; TV1 owns the full check-in timing. TV2 owns slot conflicts and commission
queries and needs TV3's effective-assignment results. S8 uses the existing
primary key and proposes no extra index.

The screenshots show functional tests and single-query measurements. They do
not establish all committed concurrency outcomes. Migration 015 does not block
direct non-overlapping historical assignment edits or salary-history edits.
Review those limits and the commission attribution rule with the team.
