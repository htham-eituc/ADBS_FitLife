# TV3-02: Staff history and transfer tests

Use `history-lookup.sql` to reproduce the focused history query shown in the
plan screenshot (sample staff 7000 on 2026-12-25). Enable the actual plan with
Ctrl+M and select your benchmark database. Use `staff-tests.sql` for the
transfer and booking correctness cases below.

Run `staff-tests.sql` in SSMS against a **disposable test database** with
001_create_schema.sql and 002_finalize_schema.sql applied. Select that database in the toolbar first; the script
does not select one. Use UTF-8, enable **Include Actual Execution Plan**
(Ctrl+M), then execute the entire file (F5).

The script creates isolated fixture rows inside a transaction for each case and
rolls them back. It uses reserved IDs `-200000001` through `-200000003` and
stops if they or the fixture plan code are already in use. Successful booking
still advances `PtAppointmentIdSequence`: SQL Server sequences do not roll back.
Do not use a shared or production database. The script requires permission to
insert fixture data and execute the procedures. Do not run it inside an existing
transaction; it rolls back the entire transaction when a test raises an error.

Results appear in **Results**, with detailed as-of rows for case 1, and a final
summary. **Messages** contains `STATISTICS IO/TIME` for the as-of queries;
**Execution Plan** contains their actual plans. A `FAIL` result means the test
did not behave as expected. Cases 5 and 10 verify overlapping inserts are
rejected; case 6 verifies a completed appointment blocks the transfer. Cases
7–9 verify the past-month and future-booking rules.

Capture:

1. Case 1 rows: before transfer = A and 10 million; on/after = B and 12 million;
   before employment = no assignment/salary. Capture the execution plan and
   Messages showing IO and CPU/elapsed time. Check the plan; do not assume a
   seek on this tiny fixture. Run the same lookup against benchmark-sized data
   for representative performance evidence.
2. Cases 2–4: summary showing cross-branch booking succeeds, no effective HLV
   assignment fails, and a host without PT fails. Include the error messages.
3. Cases 5–10: capture the summary and error messages. Share the transfer
   behavior with TV2 for the commission report.

For before/after performance evidence, run the same lookup and parameters on
equivalent benchmark databases before and after a *proposed* change, capturing
plan, IO, CPU, elapsed time and results. Existing primary keys are the baseline;
these functional tests alone are not an optimization benchmark.
