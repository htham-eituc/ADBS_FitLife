# TV3-04: Branch inventory

This task checks the **existing** branch inventory query and its primary key.
The SQL files are read-only and do not create or remove indexes.

1. In SSMS, select your benchmark database (`FitLifeTest` if that is the one
   you used for task 3). Run `01-branches.sql`. Choose a branch with stock rows.
2. Open `02-inventory.sql`. Set `@expected_database` and `@branch_id` in the
   two declarations at the top. Change only those declarations; keep the
   placeholder inside the `IF` check unchanged.
3. Enable **Include Actual Execution Plan** (`Ctrl+M`). Run the whole file
   once to warm up, then run it again (`F5`).
4. Capture the **Results** grid (database, branch, row counts and sample
   products), **Messages** (logical reads, CPU and elapsed time), and the
   **Execution Plan** for the inventory SELECT. Save these as S8 evidence.
5. In the plan, inspect the `STOCK` operator. Hover over it to see its full
   index name and access method. A seek on `PK_STOCK` supports the existing
   design; a scan is also possible for small tables and should be reported as
   observed rather than forced. Check that the report count equals the stock
   count and that no quantities are negative.

Record the database, branch, `STOCK` row count, logical reads and times. The
shared dataset targets roughly 6,000 stock rows and 500 products per branch;
these are targets, not assertions. `0 ms` is a rounded measurement. The
assignment does not require every table to exceed 70,000 rows.

No before/after index comparison is needed if you retain the existing primary
key and do not propose a new index. If measurements show an actual problem,
investigate a candidate on a disposable database and compare the same query and
data before making a recommendation. This script covers the inventory API query,
not the separate all-branch operations report.
