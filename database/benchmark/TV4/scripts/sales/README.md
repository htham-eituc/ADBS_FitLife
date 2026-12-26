# Best-selling plans and products

Use 1 June through 30 November 2026, inclusive. S7.1 and S7.2 rank plans and products by units sold at branch 25. S7.3 ranks plans by gross revenue across all branches.

| ID | Before | After | Evidence filename prefix |
|---|---|---|---|
| S7.1 | [S7_01_plan.sql](S7_01_plan.sql) | Same SQL | `TV4-S7-01-plan` |
| S7.2 | [S7_02_product.sql](S7_02_product.sql) | Same SQL | `TV4-S7-02-product` |
| S7.3 | [S7_03_revenue.sql](S7_03_revenue.sql) | Same SQL | `TV4-S7-03-revenue` |

Follow the [benchmark procedure](../../README.md) and keep the parameters fixed. In table order, the queries return 4, 10 and 10 rows, respectively. Each file in the [evidence folder](../../evidence/sales/) uses the prefix above, the run label (`before` or `after`) and the file type (`results`, `messages` or `plan`).
