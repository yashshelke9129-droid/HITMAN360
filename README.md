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

**Database setup limitation:** the current repository does not include a complete standalone schema/migration bootstrap for a brand-new empty database. The tables expected by the API and importer must be provisioned before ingestion and API queries can run. This is a reproducibility item to address in a future project update.

### 3. Install backend dependencies

On Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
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

## Current limitations and next engineering steps

- Add a versioned database schema and migration/bootstrap workflow so a clean local database can be created reproducibly.
- Add automated API and data-ingestion integration tests using a disposable test database.
- Surface import coverage and last-updated timestamps directly in the dashboard.
- Continue validating scorecard calculations against independent scorecards for representative matches.
- Expand data-source coverage only where reliable source records and licensing permit it.
