# Loyalty points and membership tiers

The baseline queries for S4.1 and S4.3 calculate totals from invoices. The updated queries read the 2026 totals from `MEMBER_YEAR_STAT`. S4.2 uses the same points history query for both runs. Verify that member 60001 has spent VND 6,400,000 and earned 64 points.

| ID | Before | After | Evidence filename prefix |
|---|---|---|---|
| S4.1 | [S4_01_member_before.sql](S4_01_member_before.sql) | [S4_01_member_after.sql](S4_01_member_after.sql) | `TV4-S4-01-member` |
| S4.2 | [S4_02_history.sql](S4_02_history.sql) | Same SQL | `TV4-S4-02-history` |
| S4.3 | [S4_03_tiers_before.sql](S4_03_tiers_before.sql) | [S4_03_tiers_after.sql](S4_03_tiers_after.sql) | `TV4-S4-03-tiers` |

Follow the [benchmark procedure](../../README.md) and keep the parameters fixed. In table order, the queries return 1, 2 and 3 rows, respectively. Each file in the [evidence folder](../../evidence/loyalty/) uses the prefix above, the run label (`before` or `after`) and the file type (`results`, `messages` or `plan`).
