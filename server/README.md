# Backend Setup — FitLife Hub

This directory contains the Node.js/Express backend for FitLife Hub, which connects to Microsoft SQL Server using the `mssql` driver.

## Backend Structure

Keep each part of the backend in the layer responsible for it. Routes map URLs to controllers, controllers translate HTTP requests and responses, services implement use cases and business rules, and repositories contain SQL queries.

```text
server/
└── src/
    ├── app.js                     # Configure Express and mount the API routes
    ├── config/
    │   └── database.js            # SQL Server configuration and connection pool
    ├── controllers/               # Read request data and send HTTP responses
    ├── errors/
    │   └── AppError.js            # Safe, expected application errors
    ├── middleware/
    │   ├── errorHandler.js        # Convert thrown errors into HTTP responses
    │   └── validate.js            # Run request validators
    ├── repositories/              # Database queries; no HTTP response handling
    ├── routes/                    # URL and HTTP method declarations
    ├── services/                  # Use cases, business rules, and DB error mapping
    └── validators/                # Pure request-data validation rules
```

For a request, the flow is `route → validation middleware → controller → service → repository`; the response returns through the controller. Services should not depend on Express, and repositories should not decide HTTP status codes.

Product, Inventory and Catalog use explicit named controller/service functions,
matching the staff module from the server refactor. Invoice request validation
and phone normalization stay outside repositories. Invoice payment calls
`inventoryRepository.getProductForSale` and `deductStockInTransaction` with its
existing SQL transaction: stock, payment and invoice status commit or roll back
together. There is no standalone stock-deduction endpoint.

Add new resource files to the corresponding layer rather than growing `app.js`.

## 1. Local Development Architecture

Each team member maintains an independent local development environment:

```text
React (localhost:5173)
    ↓ HTTP
Express (localhost:4000)
    ↓ SQL Server connection
Local SQL Server (FitLifeHubDB)
```

SQL Server stores the application's data, while SQL Server Management Studio (SSMS) is used to manage and inspect the database.

## 2. Prerequisites

Before running the backend, ensure that you have:

- Node.js and npm
- Microsoft SQL Server
- SQL Server Management Studio (SSMS)
- Git and access to the project repository

## 3. Local SQL Server Connection Setup

Each team member is responsible for configuring their own local SQL Server instance.

Follow these general steps:

1. **Install and verify SQL Server**
   - Install a supported SQL Server edition and SSMS.
   - Identify the SQL Server instance you intend to use.
   - Verify that you can connect to the instance through SSMS.

2. **Create the project database**
   - Create `FitLifeHubDB` using the SQL scripts in `database/`.
   - Apply schema definitions, constraints, and required database objects in the documented order.

3. **Configure SQL Server networking**
   - Enable TCP/IP for the selected SQL Server instance.
   - Configure a listening port (typically `1433`).
   - Restart the corresponding SQL Server service to apply configuration changes.
   - Verify that SQL Server is accepting TCP connections.

4. **Configure SQL Server authentication**
   - Enable SQL Server Authentication if using a SQL login.
   - Create a dedicated login for the application.
   - Map the login to `FitLifeHubDB` and grant the necessary database permissions.
   - Verify the credentials by connecting through SSMS.

5. **Configure backend environment variables**
   - Copy `server/.env.example` to `server/.env`.
   - Update the database host, port, name, username, and password to match your local SQL Server configuration.
   - Configure encryption and certificate trust settings appropriately for your environment.
   - Never commit `.env` or actual credentials to GitHub.

6. **Verify backend connectivity**
   - Install the project dependencies.
   - Start the Express backend.
   - Verify that the application connects successfully to `FitLifeHubDB`.
   - Test a database-backed API endpoint before implementing additional features.

Consult the official Microsoft SQL Server and `mssql` documentation if you encounter instance, networking, authentication, or connection issues.

## 4. Team Database Workflow

**The team follows this approach: one local SQL Server database per member.**

Each member runs an independent copy of `FitLifeHubDB` on their own computer.

### Shared through GitHub

- Database schema and migration scripts
- Stored procedures, functions, and triggers
- Indexes, partitions, and optimization scripts
- Test data generators and seed scripts
- Backend and frontend source code
- Benchmark scripts, results, and documentation

### Maintained locally

- SQL Server installation and instance configuration
- Local `FitLifeHubDB` database and its actual records
- Database login credentials and `.env`
- Local SQL Server service and networking configuration

### Development Workflow

1. Pull the latest changes from `main`.
2. Apply any new database migration scripts to your local database.
3. Develop and test your assigned functionality against your local SQL Server.
4. Commit the corresponding SQL scripts whenever database objects or schemas change.
5. Create a pull request and request review before merging changes into `main`.
6. After merging, notify teammates if new migrations or seed updates must be applied.

### Database Conventions

- **SQL scripts in GitHub are the source of truth for database structure.**
- Do not rely on manual changes made exclusively through SSMS.
- Maintain database changes through version-controlled scripts.
- Do not modify previously applied migration files; create new migrations instead.
- Respect foreign key relationships when generating test data.
- Avoid committing large database backups or generated datasets unless explicitly required.
- Keep performance benchmarks reproducible by documenting the dataset, SQL queries, and optimization settings.

**Important:** Git synchronizes source code and SQL scripts, not the actual database contents. Pulling the repository does not automatically update your local SQL Server database.

## Product and Inventory

The current UI scope is Product Catalog and Inventory. Manager Catalog opens Products directly and includes Branches, Services and Amenities tabs. Sales has Stock receipts and Inventory. Branch selection remains available for stock by location. The ServicePlan screen stays outside module 01; its existing API is unchanged.

### Dependencies

Keep the existing refactor style: route -> validator -> controller -> service -> repository -> mssql. Services use explicit async functions and map database errors to AppError; repositories contain parameterized SQL. The original app.js export and inline listen startup remain in place.

| Module | Route | Controller | Service | Repository | Validator |
| --- | --- | --- | --- | --- | --- |
| Product | productRoutes.js | productController.js | productService.js | productRepository.js | productValidator.js |
| Inventory | inventoryRoutes.js | inventoryController.js | inventoryService.js | inventoryRepository.js | inventoryValidator.js |

validationRules.js shares pure field checks. Product creation inserts the catalog row and one zero-quantity STOCK row for every branch in the same transaction (QT01/QT05). Receiving is a separate Inventory operation. transaction.js handles commit/rollback. Product/Inventory do not depend on the hidden catalog service/controller/error wrapper.

### Database and startup

Only migration 001 and 002 are required; see ../database/migrations/README.md. 002 adds images/generated IDs, including receipt IDs. Receipt/stock consistency is handled in the repository transaction using the original tables; no audit table, threshold columns or request keys are required.

The active local server/.env and server/.env.product-test point to fitline_hub_test. The previous default config is retained locally in the ignored server/.env.before-product-fix file; FitLifeHubDB itself is unchanged. Use a database with migration 002 applied: the current Product API reads image_url. On another machine copy .env.product-test.example, fill local credentials and keep it out of Git. The SQL login needs Product/Stock/receipt CRUD, SELECT on referenced tables and UPDATE on ProductIdSequence/StockReceiptIdSequence. The application is a role-switching demo, not an authentication system.

From the root, with Node 22+:

```powershell
npm run dev:product
```

React runs on localhost:5173; API on port 4000. Vite proxies /api and /uploads. Do not start a second instance if this app already uses those ports.

### API and behavior

- GET/POST /api/products; GET/PUT/DELETE /api/products/:productId. GET accepts branch_id and returns real stock/reference counts. Creation only accepts product fields and initializes real zero-stock rows at every branch. It does not create a receipt; receive goods separately from Stock receipts.
- POST /api/products/image accepts raw JPG/PNG/WebP bytes, up to 5 MB. Files are stored in server/uploads/products (gitignored); keep them across restarts. The DB stores the returned URL. HTTP(S)/site-relative URLs are also accepted.
- GET /api/catalog/options returns branch/staff choices; this existing URL is owned by Inventory.
- GET /api/inventory?branch_id=... returns stock for that branch. PUT /api/inventory/:branchId/:productId accepts quantity and expected_quantity. Stock rows stay present at quantity zero; there is no stock-delete endpoint.
- GET /api/stock-receipts with optional branch_id; POST accepts branch_id, staff_id and distinct product lines containing product_id, quantity, import_price. Each successful submission creates a receipt and adds stock in one transaction. Staff must be assigned to the selected branch.

No history/threshold/correction screens or retry-key API are included. Products with positive stock, receipt or invoice history remain protected from deletion; stop selling instead. A never-used product may be deleted together with its initialized zero-stock rows in one transaction. The storefront shows selling items and real branch quantities; zero/missing stock is out of stock without a separate not-received label. Existing member checkout remains the frontend order demo.

### Data and verification

Seeds are separate from migrations and never run automatically at startup. Seed 002 uses the original UI products. Seed 003 only synchronizes the optional service catalog. User-created data is preserved.

```powershell
npm test
npm run test:products:db -w server
npm run test:inventory:db -w server
npm run build -w client
npm run lint -w client
```

There are 55 validation cases, 11 Product DB tests and 9 basic Inventory DB tests. SQL suites explicitly require fitline_hub_test, use only disposable records and clean those records up. They exercise CRUD/images, real zero-stock initialization across every branch, separate receipts, multi-line rollback, staff assignment, integer limits, adjustments and stale quantities. Tests also verify that zero stock cannot be removed and deletion of a referenced product rolls back without losing its stock rows. A separate clean-schema check also verified the API using only 001 + sample seed 001 + 002.

Specification reference: the supplied FitLife logical-design report, QT01 (report page 4), QT05 (page 9) and stock constraints (page 29), requires one STOCK row per branch/product initialized to zero. Creating a new Branch is outside this change; its future implementation must also initialize zero stock for all products. QT03 payment/invoice processing and deduction after successful payment remain a separate, unfinished backend module.


## Payment confirmation and stock availability

The selected member's database phone identifies their invoices. The navbar member
picker loads profiles from GET /api/members and registers new members through
POST /api/members, using the same usp_CreateMember procedure as the front desk.
Migration 003 and its documented procedure/view permissions are required. Only database members are selectable; the frontend demo account has been removed.
Old browser-only profiles are not imported. When no saved selection exists, the
first member returned by the API is used; an empty database shows the member picker
instead of a fabricated profile.
Registration requires name, phone, email, national ID, gender and birth date. Tier,
points and spending come from the database; the member schema has no registration
branch field. Only the selected account ID is kept in sessionStorage.
The invoice discount uses the database member's tier, not the local demo tier.

- POST /api/invoices creates a persisted `Chờ thanh toán` invoice after checking
  branch status, product status, current prices and stock. It does not reserve stock.
- GET /api/invoices?member_phone=... lists member orders; `branch_id` filters staff
  invoices. GET /api/invoice-members supplies real database member choices.
- POST /api/invoices/:id/confirm-payment takes `method` (`Tiền mặt` or `Chuyển khoản`),
  `expected_total` and `expected_prices` (line_no/unit_price). This records the
  employee's confirmation; it does not connect to banks or verify money transfer.
- Changed prices return `price_changed` and the updated invoice without posting
  payment or stock, so the employee can review the new amount and confirm again.
- Confirmation locks the invoice and branch stock in one transaction, records the
  payment, subtracts stock, issues purchased plans and updates points/spending.
  Repeated confirmation of a paid invoice returns `already_paid` without posting
  again. Insufficient stock, a stopped product or a closed branch rejects payment.
  Any error rolls back the whole payment. Paid invoices have no edit/delete API.

Existing databases: run only the marked `BEGIN payment setup` block at the end of
migration 002. It adds generated ID defaults to four existing tables and adds
`Chuyển khoản` to the invoice method constraint. Existing rows/keys and previous
simulated-payment fixtures are preserved. Do not rerun the full 001/002 migration
on an already configured database.

For a restricted SQL app user, a database administrator must grant the following
object permissions (replace `[app_user]` with the actual database user). These are
in addition to the existing Product/Inventory permissions; no database-wide role,
ALTER permission or DELETE permission is needed for the application.

```sql
GRANT SELECT ON dbo.MEMBER TO [app_user];
GRANT SELECT ON dbo.TIER TO [app_user];
GRANT SELECT ON dbo.WORK_ASSIGNMENT TO [app_user];
GRANT SELECT, INSERT, UPDATE ON dbo.INVOICE TO [app_user];
GRANT SELECT, INSERT, UPDATE ON dbo.INVOICE_LINE TO [app_user];
GRANT SELECT, INSERT ON dbo.PRODUCT_LINE TO [app_user];
GRANT SELECT, INSERT ON dbo.PLAN_LINE TO [app_user];
GRANT SELECT, INSERT ON dbo.PAYMENT_TXN TO [app_user];
GRANT SELECT, INSERT ON dbo.MEMBER_PLAN TO [app_user];
GRANT SELECT, INSERT ON dbo.POINT_TRANSACTION TO [app_user];
GRANT SELECT, INSERT, UPDATE ON dbo.MEMBER_YEAR_STAT TO [app_user];
GRANT UPDATE ON OBJECT::dbo.InvoiceIdSequence TO [app_user];
GRANT UPDATE ON OBJECT::dbo.PaymentTxnIdSequence TO [app_user];
GRANT UPDATE ON OBJECT::dbo.PointTransactionIdSequence TO [app_user];
GRANT UPDATE ON OBJECT::dbo.MemberPlanIdSequence TO [app_user];
```

## Branch, branch services and amenities (module 01)

Apply migrations 001-004, then 005_branch_management.sql. `/admin/catalog?tab=branches`, `services`
and `amenities` provide the new management tabs alongside Products.
GET/POST `/api/branches`, GET/PUT/DELETE `/api/branches/:branchId` use the new
branch route/validator/controller/service/repository layers. SQL-heavy branch
writes and service-removal checks use stored procedures. Branch list/detail
queries and existing amenity CRUD stay in parameterized repositories.

Branch status can be selected directly as open or temporarily closed, including
on creation. Saving does not require a gate, manager or service, and does not
block on assignments, booked PT appointments or attendance. Basic validation
still checks hours, positive capacity, references and amenity quantities.
Branch edits do not change gate, check-in, staff or appointment records. A never-used closed branch with zero
stock can be deleted; branches with history/assignments/gates cannot.

Both Branch and existing Services APIs call `usp_SetBranchServices`. Services
can be removed without changing appointments or branch status, including the
last service on an open branch. Removing a service with active
member entitlements requires `confirm_service_removal: true`. This warning
counts entitled members system-wide: purchased plans have no branch field.
It does not revoke plans or change gate eligibility. Relationships take effect
immediately; no new historical catalog tables are introduced.

As elsewhere in this app, role selection is a demo, not authenticated access
control. These screens do not implement login/branch authorization; production
permissions need an authenticated user context shared by the team. Gate/device,
HR/transfer, PT booking and plan-catalog interfaces remain owned by modules 02/03.

Tests: `npm run test:branches:db -w server` runs isolated prefix-tagged fixtures
against fitline_hub_test using .env.product-test, and cleans them afterwards.
It requires the existing Windows administrator sqlcmd access for test fixtures;
application requests still use the configured SQL app login.

Demo and SQL checks: [docs/branch-management-demo.md](../docs/branch-management-demo.md).

## Member service and amenity discovery

`/member/facilities` is available from the member navbar. GET `/api/branch-catalog`
returns public branch details, assigned services with DB image URLs, and amenities
with quantities per branch. It does not return staff/member counts or management
assignments. The member page filters by selected branch, supports search and shows
closed/empty/error states. Focus/catalog-change events refresh the data.

SERVICE.image_url is already in migration 002. Migration 005 fills only missing
URLs from the existing UI package assets; existing custom images are preserved.
POST `/api/services/image` validates raw JPG/PNG/WebP bytes (5 MB max), stores them
under `server/uploads/services`, and returns the URL. PUT `/api/services/:id`
persists the chosen URL when Save is pressed. Product uploads are unchanged.
Service and plan images are independent: no plan prices, entitlements or plan
images are changed. See the demo guide section 8 for verification.


## Module 02: members, gates, check-in/out and Spa

New endpoints (after migrations 010-011):

| Method | URL | Behavior |
|---|---|---|
| GET | /api/gate-context?branch_id=ID | Gates, branch hours/status/capacity, occupancy, current SQL Server time |
| GET | /api/check-ins?branch_id=ID or member_id=ID | Latest 200 visits in the requested scope |
| POST | /api/gate-scans | `{branch_id, gate_no, card_code, direction:"in" or "out"}`; only server time is used |
| POST | /api/branches/:id/gates | `{gate_no}` creates a physical-gate identifier in DB |
| DELETE | /api/branches/:id/gates/:gateNo | Rejects referenced gates and the last gate at an open branch |
| POST | /api/members/:id/spa-usage | `{member_plan_id}`; validates ownership and consumes once |

A database administrator must grant these procedures to the actual application
user (the current local test user is `fitlife_catalog_test`):

```sql
GRANT EXECUTE ON dbo.usp_GetGateContext TO [app_user];
GRANT EXECUTE ON dbo.usp_ListCheckins TO [app_user];
GRANT EXECUTE ON dbo.usp_SaveAccessGate TO [app_user];
GRANT EXECUTE ON dbo.usp_ScanGate TO [app_user];
GRANT EXECUTE ON dbo.usp_UseSpaTicket TO [app_user];
```

The reception visit page no longer writes manual visits. Recovered devices must
scan normally, as required by QT06. Member profile, owned packages, visit history
and Spa confirmation read/write real API data. Gate scans do not deduct sessions;
only Spa confirmation consumes a Spa ticket. Package purchase still uses the
existing simulated payment flow, with non-overlapping term renewals.

Run DB checks using `npm run test:module02:db -w server`, create persistent demo
data using `npm run seed:module02 -w server`. `server/tests/module02.browser.cjs`
provides a browser smoke test using Edge CDP at port 9222 plus Web/API at
5173/4000; its temporary members/invoices/branches are removed afterwards.
