# HITMAN 360 — Frontend

This directory contains the HITMAN 360 web dashboard.

## Stack

- Next.js 16.4.6
- React 19 and TypeScript
- Recharts for data visualisation
- Tailwind CSS, Framer Motion, and Lucide icons

## Run locally

Start the FastAPI backend first. From this directory:

```bash
npm ci
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Then run:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Available scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm start` — production server
- `npm run lint` — ESLint

The frontend fetches player profile, format summary, yearly performance, competition, top-innings, and recent-match data from the backend API. The API base URL is controlled by `NEXT_PUBLIC_API_URL`.

For database configuration, Cricsheet ingestion, API routes, data coverage, and project limitations, see the [repository README](../README.md).
