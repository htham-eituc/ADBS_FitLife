# FitLife Hub

**FitLife Hub** is a database-driven management system for a fitness center chain, developed as part of **CSC12002 – Advanced Database Systems** at the University of Science, VNU-HCM.

The system manages multiple fitness branches, members, service subscriptions, gym check-ins, personal trainer bookings, billing, loyalty programs, inventory, and staff operations.

The project focuses on **physical database design, transaction management, query optimization, indexing, partitioning, and performance evaluation** using Microsoft SQL Server.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | Microsoft SQL Server |
| Database Management | SQL Server Management Studio (SSMS) |

## Architecture

```text
React + Vite (localhost:5173)
          |
          | HTTP / REST API
          v
Node.js + Express (localhost:4000)
          |
          | mssql driver
          v
Microsoft SQL Server
      FitLifeHubDB
```

Each team member uses a **local SQL Server instance** for independent development. Database schemas, migrations, and scripts are synchronized through GitHub.

## Project Structure

```text
fitlife-hub/
├── client/         # React frontend
├── server/         # Express REST API
├── database/       # SQL scripts, migrations, seeds, benchmarks
├── docs/           # Project documentation and reports
├── latex-docs/     # LaTeX source for the FitLife report
├── scripts/        # Development utilities
└── README.md
```

## Getting Started

### 1. Prerequisites

- Node.js and npm
- Microsoft SQL Server
- SQL Server Management Studio (SSMS)
- Git

### 2. Clone and install

```bash
git clone <repository-url>
cd fitlife-hub
npm install
```

### 3. Set up the database

Create an empty database in SSMS, for example:

```sql
CREATE DATABASE FitLifeHubDB;
```

Connect with an account that can create and alter database objects and read and write the project tables. In SSMS, select the intended database in the query window's database dropdown before running each file. Open each SQL file, make sure no text is selected, and press **F5**. Keep the files encoded as UTF-8 so Vietnamese text is preserved.

For a fresh database, run these files in order:

1. `database/migrations/001_create_schema.sql`.
2. **Optional:** `database/seeds/001_simple_sample_data.sql` for fictional sample data. Run this once, immediately after migration 001 and before migration 002; it requires an empty project schema and uses fixed IDs.
3. Run every remaining migration in numerical order:
   - `002_add_images_and_ids.sql`
   - `003_members_plans.sql`
   - `004_staff_pt.sql`
   - `005_branch_management.sql`
   - `006_service_images.sql`
   - `007_service_descriptions.sql`
   - `008_billing_reports.sql`
   - `009_checkins.sql`
   - `013_checkin_fixes.sql`
   - `014_report_cross_branch_rules.sql`
   - `015_staff_assignment_integrity.sql`
4. **Optional UI catalog seeds:** `database/seeds/002_products.sql`, then `database/seeds/003_service_plans.sql`. Both explicitly require the selected database to be named `fitline_hub_test` and run after migration 002. Seed 003 also needs the services inserted by seed 001 (or equivalent existing services); otherwise it skips plans for missing services. These seeds add or update demo catalog data and retire certain unchanged legacy fixtures.

For all three seeds, create and select a disposable database named `fitline_hub_test` instead of `FitLifeHubDB`, and set `DB_NAME=fitline_hub_test` in `server/.env`. Seed 001 contains fixed dates, so sample plan and report data may become historical.

Stop and resolve any errors before continuing. Apply migrations once unless their documentation explicitly says they are safe to rerun. For an existing database, apply only missing migrations; do not rerun migration 001 or load seed 001 after generated-ID sequences have been initialized. Some scripts contain multiple batches separated by `GO`, so check the full SSMS Messages output for errors.

See the [migration guide](database/migrations/README.md) for `sqlcmd` examples, permissions and existing-database notes, and the [backend setup guide](server/README.md) for connection configuration.

### 4. Configure environment variables

Create `server/.env` from `server/.env.example` and update the database connection settings:

```dotenv
PORT=4000

DB_SERVER=127.0.0.1
DB_PORT=1433
DB_NAME=FitLifeHubDB
DB_USER=fitlife_dev
DB_PASSWORD=your_password

DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true
```

The encryption settings shown are intended for local development only. Never commit actual credentials to GitHub.

If required, also create `client/.env` from `client/.env.example`.

### 5. Start the application

From the repository root:

```bash
npm run dev
```

Or start the applications separately:

```bash
npm run dev:server
npm run dev:client
```

Once running:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:4000 |
| API Health Check | http://localhost:4000/api/health |

These commands assume the npm workspace scripts and API health endpoint have been configured.

## Development Workflow

1. Pull the latest changes from `main`.
2. Apply new database migrations to your local SQL Server.
3. Create a feature branch for your assigned task.
4. Implement and test your changes locally.
5. Commit source code and relevant SQL scripts.
6. Open a pull request for review before merging.

**Note:** Git synchronizes SQL scripts, not live database contents. Every member is responsible for keeping their local database up to date.

## Documentation

- [Backend Setup Guide](server/README.md)
- [Database Scripts](database/)
- [Project Documentation](docs/)
- [TV3 tasks, scripts and evidence](database/benchmark/TV3/)
- [LaTeX report source](latex-docs/)
