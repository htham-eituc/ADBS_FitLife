# TV4 browser tests

Run these commands from the repository root with the project npm dependencies installed and `server/.env` pointing to a seeded local test database.

```sh
python -m pip install playwright
python -m playwright install chromium
python server/tests/tv4/web.py
```

The first two commands are one-time setup. Set `TV4_CHROMIUM` to a local Chromium executable to override the default. Run one test with `python server/tests/tv4/web.py TV4.test_S42_history`.

The runner starts Express on 127.0.0.1 port 14000 and Vite on port 15173. It closes both on completion. It needs paid plan and product invoices, membership tiers, and at least one points transaction. Use a stable dataset while the tests run. The reference queries in `expected.cjs` read the same database as Express without invoking the report API.

- S3 checks daily, monthly, quarterly and annual chart values, branch totals, branch selection and an empty date range.
- S4 checks spending, points, tier, history, an empty year, tier distribution and CSV row count.
- S7 checks plan and product rankings, rolling six-month plan revenue and CSV values for populated results. If there are no recent plan sales, S7.3 checks the empty state.

Timings include browser interactions and assertions. This suite checks correctness on the configured database. Use the SSMS benchmark for query performance comparisons.
