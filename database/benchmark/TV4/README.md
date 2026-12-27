# TV4 · Billing and member loyalty benchmarks

The [SSMS report](report.md) compares query performance and explains the execution plans. The [evidence index](evidence/README.md) links to all 72 files, including query results, Messages output, screenshots and actual execution plans.

| Scenario | SQL and instructions | Evidence |
|---|---|---|
| S3 · Revenue | [Queries](scripts/revenue/README.md) | [SSMS](evidence/revenue/) |
| S4 · Loyalty points and membership tiers | [Queries](scripts/loyalty/README.md) | [SSMS](evidence/loyalty/) |
| S7 · Best-selling plans and products | [Queries](scripts/sales/README.md) | [SSMS](evidence/sales/) |

## Reproducing the tests on a separate database

1. Start with an empty benchmark database and follow the [dataset guide](../README.md). For a new baseline, apply 001_create_schema.sql and 002_finalize_schema.sql. Leave section 1 (billing indexes) of [003_optimized_schema.sql](../../migrations/003_optimized_schema.sql) for the second run. Keep other optimization sections identical on both copies. Load and validate the data with scripts 01–03. If the database already has the billing indexes, use it for the second run. Historical captures retain their original migration numbers; label consolidated-schema captures separately.
2. Select `FitLife_Benchmark_TV4` in SQL Server Management Studio (SSMS). If you use another copy, update the database name in each script’s safety check. If you regenerate the data, verify the member ID, branch ID and date range. Use the same parameters for both runs.
3. Enable **Include Actual Execution Plan**. Run each of the eight baseline queries once to warm up the cache. Run each query again and save the results (.csv), Messages output (.rpt), plan screenshot (.jpg) and actual execution plan (.sqlplan). Use a separate folder to preserve the original evidence.
4. Apply section 1 of 003_optimized_schema.sql once and repeat the tests with the same settings. Use the `_after.sql` files for S4.1 and S4.3. Run the same SQL as before for the other six queries.
5. Check that the results match before comparing execution times and page reads. Repeat the tests under comparable cache conditions to assess how consistent the results are.

## Scope

For S3, we also tested a daily summary table after running the [refresh script](scripts/revenue/00_refresh_daily.sql). See the [S3 guide](scripts/revenue/README.md) to repeat that test. The tests did not measure index maintenance costs during writes, the time to update points during payment or the outcome of two concurrent payments.
