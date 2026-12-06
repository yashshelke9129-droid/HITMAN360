# HITMAN 360 — Rohit Sharma Career Intelligence

HITMAN 360 is a cricket data engineering and analytics project that turns Cricsheet men's match JSON into a queryable PostgreSQL database and a career-analysis dashboard for Rohit Sharma.

The application combines a Python data-ingestion pipeline, a FastAPI service, PostgreSQL, and a Next.js dashboard. It focuses on the records available in the configured Cricsheet archive; it should not be interpreted as a guaranteed complete record of every match in the player's career.

## Project links

- **Dashboard:** https://hitman-360-plum.vercel.app/
- **Repository:** https://github.com/yashshelke9129-droid/HITMAN360
- **Cricsheet data:** https://cricsheet.org/downloads/all_male_json.zip
- **Cricsheet licensing:** https://cricsheet.org/licensing/

The deployed dashboard requires a reachable, correctly configured API and database to populate its live statistics.

## What it does

- Scans Cricsheet men's JSON files and identifies matches using Rohit Sharma's Cricsheet registry ID.
- Imports match, innings, delivery, player, team, competition, venue, and player-innings information into PostgreSQL.
- Exposes career profile, format summary, yearly performance, competition, top-innings, and recent-match data through FastAPI.
- Presents career summaries and visual analysis in a Next.js dashboard.
- Separates formats such as Test, ODI, T20I, T20, First-class, and List A where the source records support them.

## Data ingestion snapshot

The committed importer summary records the following run on **4 December 2026**:

| Measure | Recorded value |
|---|---:|
| Cricsheet JSON files scanned | 18,688 |
| Matching match files found | 789 |
| Matches newly inserted | 784 |
| Existing matches skipped | 5 |
| Innings inserted | 1,689 |
| Deliveries inserted | 376,946 |
| Player-innings stat rows inserted | 27,472 |
| Total database rows inserted in that run | 408,271 |

The inserted player, team, competition, and venue rows describe entities encountered across the imported matches; they are not counts of Rohit Sharma's personal records.

**Coverage note:** this snapshot describes one import run and the archive available at that time. Cricsheet coverage varies by competition and season. Dashboard values are limited to imported source coverage and must not be presented as a complete official career record.

## Architecture

```text
Cricsheet men's JSON archive
          |
          v
Python discovery and import scripts
          |
          v
PostgreSQL database
          |
          v
FastAPI career analytics API
          |
          v
Next.js dashboard (React, Recharts)
```

| Layer | Implementation |
|---|---|
| Data source | Cricsheet men's JSON |
| Ingestion | Python, JSON processing, psycopg |
| Database | PostgreSQL |
| API | FastAPI, SQLAlchemy |
| Frontend | Next.js 16, React 19, TypeScript |
| Charts | Recharts |
| UI components | Tailwind CSS, Framer Motion, Lucide |

## API surface

The backend exposes these principal routes:

| Endpoint | Purpose |
|---|---|
| `GET /` | API service information |
| `GET /api` | Available endpoint list |
| `GET /api/health` | Database health and table check |
| `GET /api/career/profile` | Player profile and source coverage note |
| `GET /api/career/summary` | Career totals grouped by format |
| `GET /api/career/competitions` | Competition-level batting summary |
| `GET /api/career/years` | Year-wise performance |
| `GET /api/career/top-innings` | Highest innings |
| `GET /api/matches/recent` | Recent imported matches |
| `GET /api/analytics/coverage` | Source coverage inventory, ingestion status and data-quality checks |
| `GET /api/analytics/advanced` | Score distribution, dispersion, format profile and rolling ten-innings form |

When the backend is running locally, interactive API documentation is available at `http://127.0.0.1:8000/docs`.

## Local development

### 1. Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- A local copy of the Cricsheet men's JSON archive

### 2. Configure PostgreSQL

Create a PostgreSQL database named `hitman360`. Copy `backend/.env.example` to `backend/.env` and enter the connection details for your database:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=hitman360
DB_USER=postgres
DB_PASSWORD=your_local_password
```

Do not commit `backend/.env` or real credentials.

**Database setup:** the repository now includes a versioned PostgreSQL schema migration. Run `python migrate.py` from the `backend` folder before importing. The full importer also applies pending migrations before its first database write (while `--dry-run` remains database-free), and the API applies pending migrations during startup. Migration files are checksummed and previously applied migrations must not be edited.

### 3. Install backend dependencies

On Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create `backend/.env` before starting the API.

### 4. Import Cricsheet data

Download the Cricsheet men's JSON archive from the link above and extract its JSON files into:

```text
HITMAN360/
└── datasets/
    └── cricsheet/
        └── ... JSON match files
```

From the `backend` directory, first run a dry run:

```bash
python import_cricsheet.py --dry-run
```

For a small pilot import:

```bash
python import_cricsheet.py --limit-matches 5
```

For the full available archive:

```bash
python import_cricsheet.py
```

The importer skips source matches already present in the database. Review the generated import summary and error log after ingestion.

### 5. Start the API

From the `backend` directory:

```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 6. Start the frontend

In a second terminal:

```bash
cd frontend
npm ci
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Then run:

```bash
npm run dev
```

Open `http://localhost:3000`.

Available frontend scripts:

| Command | Purpose |
|---|---|
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm start` | Serve a production build |
| `npm run lint` | ESLint |

## Source attribution and license

Match data is sourced from **Cricsheet Men's JSON** and is published under the **Open Data Commons Attribution License (ODC-BY 1.0)**. Attribution is required. Keep the source and license notice when redistributing data-derived work.

- Source: https://cricsheet.org/
- License details: https://cricsheet.org/licensing/

This project is an independent analytics application and is not affiliated with or endorsed by Rohit Sharma, the BCCI, or Cricsheet.

## Engineering hardening added

- A canonical, idempotent PostgreSQL schema bootstrap is stored in `backend/migrations/001_initial_schema.sql`.
- `backend/migrate.py` applies ordered SQL migrations transactionally, stores SHA-256 checksums, and rejects edits to previously applied migrations.
- FastAPI applies pending migrations at application startup; the same runner is available for local setup and deployment operations.
- `backend/analytics_math.py` implements independently testable score-distribution, dispersion, not-out-aware batting-average, boundary-share and rolling-form calculations.
- `backend/tests/test_analytics_math.py` covers empty datasets, not-out denominator handling, distribution/quantile calculations and chronological rolling-form aggregation.
- GitHub Actions runs Python compilation and unit tests plus the Next.js production build on pushes and pull requests to `main`.
- The dashboard now includes a Data Quality & Coverage audit and a Performance Lab, and exposes corresponding API endpoints.
- Data-quality reconciliation covers innings totals against deliveries (penalty-run tolerance), batter totals, legal-ball counts and non-retired wicket rows, alongside negative values, match-key duplicates, missing innings and source identity fields.

## Remaining limitations (explicit, not hidden)

- Cricsheet coverage is not guaranteed to include every international, IPL, franchise or domestic match in a player's career. Dashboard totals remain source-scoped.
- A completeness percentage is intentionally not displayed. It cannot be calculated responsibly without an independent, authoritative inventory of all expected matches for the relevant player and formats.
- Current data-quality checks are database-level integrity checks. They do not replace manual scorecard reconciliation against official scorecards for representative matches.
- Performance Lab metrics are descriptive statistics, not machine-learning predictions. A predictive model should only be added after defining a target, feature availability at prediction time, a time-based train/test split, baseline metrics and leakage controls.
- Cricsheet does not provide physical shot coordinates for a true wagon wheel. HITMAN 360 does not fabricate spatial shot locations.
- A clean database can now be created from the committed schema, but the source dataset itself must still be downloaded separately and its ODC-BY 1.0 attribution retained.

## Quality and analytics workflow

From the repository root:

1. Configure `backend/.env` using `backend/.env.example`.
2. Create an empty PostgreSQL database named `hitman360`.
3. Run `python migrate.py` from `backend/`.
4. Download and extract the Cricsheet men's JSON archive into `datasets/cricsheet/`.
5. Run `python import_cricsheet.py --dry-run`, review the candidate count, then run the import.
6. Run `python -m pip install -r requirements.txt pytest` and `pytest -q` from `backend/`.
7. Start FastAPI and the Next.js frontend using the commands above.

The dashboard's Data Quality & Coverage module reports the actual source range and current checks. The Performance Lab reports observed score distributions and rolling form. Neither module extrapolates unseen matches or labels descriptive statistics as AI.
