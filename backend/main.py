from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
import logging

from sqlalchemy import text

from analytics_math import build_performance_report
from database import engine
from migrate import run_migrations

LOGGER = logging.getLogger("hitman360.api")


# =========================================================
# HITMAN 360 - ROHIT SHARMA CAREER INTELLIGENCE API
# =========================================================

APP_TITLE = "HITMAN 360"
PLAYER_REGISTRY_ID = "740742ef"
PLAYER_NAME = "Rohit Sharma"
SOURCE_NAME = "Cricsheet Men's JSON"

ALLOWED_FORMATS = {
    "ODI",
    "Test",
    "T20I",
    "T20",
    "First-class",
    "List A",
    "Other",
}


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Run versioned database migrations before the API accepts requests."""
    try:
        applied = run_migrations()
        LOGGER.info(
            "Database schema ready; migrations applied: %s",
            ", ".join(applied) if applied else "none",
        )
    except Exception:
        LOGGER.exception("Database migration failed during application startup")
        raise
    yield


app = FastAPI(
    title=APP_TITLE,
    description="Rohit Sharma Career Intelligence Platform",
    version="2.2.0",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# DATABASE HELPERS
# =========================================================

def fetch_all(query: str, params: dict = None):
    with engine.connect() as connection:
        result = connection.execute(
            text(query),
            params or {}
        )

        return [
            dict(row._mapping)
            for row in result.fetchall()
        ]


def fetch_one(query: str, params: dict = None):
    with engine.connect() as connection:
        result = connection.execute(
            text(query),
            params or {}
        )

        row = result.fetchone()

        return dict(row._mapping) if row else None


def prepare_format_filter(
    match_format: Optional[str],
    column: str,
    params: dict,
    prefix: str = "AND",
) -> str:
    """
    Add a format condition only when a format is provided.

    This avoids passing NULL into an untyped PostgreSQL
    expression such as :match_format IS NULL.
    """

    if match_format is None:
        return ""

    params["match_format"] = match_format

    return f" {prefix} {column} = :match_format "


def validate_format(match_format: Optional[str]):
    if (
        match_format is not None
        and match_format not in ALLOWED_FORMATS
    ):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported match format: {match_format}"
        )


def response(data):
    return jsonable_encoder(data)


# =========================================================
# HOME
# =========================================================

@app.get("/")
def home():
    return {
        "project": APP_TITLE,
        "player": PLAYER_NAME,
        "status": "running",
        "version": "2.2.0",
        "message": "Welcome to HITMAN 360 Career Intelligence API"
    }


@app.get("/api")
def api_information():
    return {
        "project": APP_TITLE,
        "version": "2.1.0",
        "available_endpoints": [
            "/api/health",
            "/api/career/profile",
            "/api/career/summary",
            "/api/career/competitions",
            "/api/career/years",
            "/api/career/top-innings",
            "/api/matches/recent",
            "/api/players/search",
            "/api/players/compare",
            "/api/matches/archive",
            "/api/career/venues",
            "/api/career/scoring-outcomes",
            "/api/career/scoring-phases",
            "/api/analytics/coverage",
            "/api/analytics/advanced",
            "/docs",
        ]
    }


# =========================================================
# HEALTH CHECK
# =========================================================

@app.get("/api/health")
def health_check():
    try:
        database = fetch_one("""
            SELECT
                current_database() AS database_name,
                CURRENT_TIMESTAMP AS server_time
        """)

        tables = fetch_all("""
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_type = 'BASE TABLE'
            ORDER BY table_name
        """)

        return response({
            "status": "healthy",
            "database": "connected",
            "database_name": database["database_name"],
            "table_count": len(tables),
            "tables": [
                item["table_name"] for item in tables
            ]
        })

    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"Database connection failed: {str(error)}"
        )


# =========================================================
# PLAYER PROFILE
# =========================================================

@app.get("/api/career/profile")
def player_profile():

    query = """
        SELECT
            player_id,
            full_name,
            display_name,
            date_of_birth,
            country,
            batting_style,
            bowling_style,
            playing_role,
            cricsheet_id
        FROM players
        WHERE cricsheet_id = :registry_id
    """

    player = fetch_one(
        query,
        {"registry_id": PLAYER_REGISTRY_ID}
    )

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found."
        )

    return response({
        "player": player,
        "data_source": SOURCE_NAME,
        "coverage_note": (
            "Statistics reflect available Cricsheet records "
            "and do not necessarily represent the complete career."
        )
    })


# =========================================================
# CAREER SUMMARY
# =========================================================

@app.get("/api/career/summary")
def career_summary(
    match_format: Optional[str] = Query(
        default=None,
        alias="format"
    )
):

    validate_format(match_format)

    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
    }

    format_filter = prepare_format_filter(
        match_format,
        "match_format",
        params,
        prefix="WHERE",
    )

    query = f"""
        WITH player_rows AS (

            SELECT
                m.match_id,
                m.match_format,
                i.innings_id,

                pis.runs,
                pis.balls_faced,
                pis.fours,
                pis.sixes,
                pis.is_not_out,
                pis.batting_position,

                pis.balls_bowled,
                pis.runs_conceded,
                pis.wickets,

                pis.catches,
                pis.stumpings,
                pis.run_outs

            FROM players p

            JOIN player_innings_stats pis
                ON pis.player_id = p.player_id

            JOIN innings i
                ON i.innings_id = pis.innings_id

            JOIN matches m
                ON m.match_id = i.match_id

            JOIN data_sources ds
                ON ds.source_id = m.source_id

            WHERE p.cricsheet_id = :registry_id
              AND ds.source_name = :source_name
        )

        SELECT
            match_format,

            COUNT(DISTINCT match_id)
                AS matches_with_player_activity,

            COUNT(*) FILTER (
                WHERE batting_position IS NOT NULL
            ) AS batting_innings,

            COALESCE(
                SUM(runs) FILTER (
                    WHERE batting_position IS NOT NULL
                ), 0
            ) AS runs,

            COALESCE(
                SUM(balls_faced) FILTER (
                    WHERE batting_position IS NOT NULL
                ), 0
            ) AS balls_faced,

            COALESCE(
                COUNT(*) FILTER (
                    WHERE batting_position IS NOT NULL
                      AND is_not_out = true
                ), 0
            ) AS not_outs,

            COALESCE(
                MAX(runs) FILTER (
                    WHERE batting_position IS NOT NULL
                ), 0
            ) AS highest_score,

            ROUND(
                COALESCE(
                    SUM(runs) FILTER (
                        WHERE batting_position IS NOT NULL
                    ), 0
                )::numeric
                /
                NULLIF(
                    COUNT(*) FILTER (
                        WHERE batting_position IS NOT NULL
                          AND is_not_out = false
                    ), 0
                ),
                2
            ) AS batting_average,

            ROUND(
                100.0 *
                COALESCE(
                    SUM(runs) FILTER (
                        WHERE batting_position IS NOT NULL
                    ), 0
                )
                /
                NULLIF(
                    SUM(balls_faced) FILTER (
                        WHERE batting_position IS NOT NULL
                    ), 0
                ),
                2
            ) AS strike_rate,

            COALESCE(
                SUM(fours) FILTER (
                    WHERE batting_position IS NOT NULL
                ), 0
            ) AS fours,

            COALESCE(
                SUM(sixes) FILTER (
                    WHERE batting_position IS NOT NULL
                ), 0
            ) AS sixes,

            COUNT(*) FILTER (
                WHERE batting_position IS NOT NULL
                  AND runs >= 100
            ) AS centuries,

            COUNT(*) FILTER (
                WHERE batting_position IS NOT NULL
                  AND runs >= 50
                  AND runs < 100
            ) AS fifties,

            COUNT(*) FILTER (
                WHERE batting_position IS NOT NULL
                  AND runs = 0
                  AND is_not_out = false
            ) AS ducks,

            COUNT(*) FILTER (
                WHERE COALESCE(balls_bowled, 0) > 0
                   OR COALESCE(wickets, 0) > 0
            ) AS bowling_innings,

            COALESCE(SUM(balls_bowled), 0)
                AS balls_bowled,

            COALESCE(SUM(runs_conceded), 0)
                AS runs_conceded,

            COALESCE(SUM(wickets), 0)
                AS wickets,

            ROUND(
                COALESCE(SUM(runs_conceded), 0)::numeric
                /
                NULLIF(SUM(wickets), 0),
                2
            ) AS bowling_average,

            ROUND(
                COALESCE(SUM(runs_conceded), 0)::numeric * 6
                /
                NULLIF(SUM(balls_bowled), 0),
                2
            ) AS economy_rate,

            COALESCE(SUM(catches), 0) AS catches,
            COALESCE(SUM(stumpings), 0) AS stumpings,
            COALESCE(SUM(run_outs), 0) AS run_outs

        FROM player_rows

        {format_filter}

        GROUP BY match_format

        ORDER BY
            CASE match_format
                WHEN 'Test' THEN 1
                WHEN 'ODI' THEN 2
                WHEN 'T20I' THEN 3
                WHEN 'T20' THEN 4
                ELSE 5
            END
    """

    formats = fetch_all(query, params)

    return response({
        "player": PLAYER_NAME,
        "registry_id": PLAYER_REGISTRY_ID,
        "data_source": SOURCE_NAME,
        "coverage": "Available Cricsheet historical records",
        "formats": formats
    })


# =========================================================
# COMPETITION ANALYSIS
# =========================================================

@app.get("/api/career/competitions")
def competition_analysis(
    match_format: Optional[str] = Query(
        default=None,
        alias="format"
    )
):

    validate_format(match_format)

    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
    }

    format_filter = prepare_format_filter(
        match_format,
        "m.match_format",
        params,
    )

    query = f"""
        SELECT
            m.match_format,

            COALESCE(
                c.competition_name,
                'Unspecified competition'
            ) AS competition,

            COUNT(DISTINCT m.match_id)
                AS matches_with_player_activity,

            COUNT(DISTINCT pis.innings_id) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ) AS batting_innings,

            COALESCE(
                SUM(pis.runs) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS runs,

            COALESCE(
                SUM(pis.fours) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS fours,

            COALESCE(
                SUM(pis.sixes) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS sixes

        FROM players p

        JOIN player_innings_stats pis
            ON pis.player_id = p.player_id

        JOIN innings i
            ON i.innings_id = pis.innings_id

        JOIN matches m
            ON m.match_id = i.match_id

        JOIN data_sources ds
            ON ds.source_id = m.source_id

        LEFT JOIN competitions c
            ON c.competition_id = m.competition_id

        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name

        {format_filter}

        GROUP BY
            m.match_format,
            c.competition_name

        ORDER BY
            m.match_format,
            runs DESC
    """

    records = fetch_all(query, params)

    return response({
        "player": PLAYER_NAME,
        "competitions": records
    })


# =========================================================
# YEAR-WISE PERFORMANCE
# =========================================================

@app.get("/api/career/years")
def year_wise_performance(
    match_format: Optional[str] = Query(
        default=None,
        alias="format"
    )
):

    validate_format(match_format)

    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
    }

    format_filter = prepare_format_filter(
        match_format,
        "m.match_format",
        params,
    )

    query = f"""
        SELECT
            EXTRACT(YEAR FROM m.match_date)::integer AS year,

            m.match_format,

            COUNT(DISTINCT m.match_id)
                AS matches_with_player_activity,

            COUNT(DISTINCT pis.innings_id) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ) AS batting_innings,

            COALESCE(
                SUM(pis.runs) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS runs,

            COALESCE(
                SUM(pis.balls_faced) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS balls_faced,

            COALESCE(
                SUM(pis.fours) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS fours,

            COALESCE(
                SUM(pis.sixes) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0
            ) AS sixes

        FROM players p

        JOIN player_innings_stats pis
            ON pis.player_id = p.player_id

        JOIN innings i
            ON i.innings_id = pis.innings_id

        JOIN matches m
            ON m.match_id = i.match_id

        JOIN data_sources ds
            ON ds.source_id = m.source_id

        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name

        {format_filter}

        GROUP BY
            EXTRACT(YEAR FROM m.match_date),
            m.match_format

        ORDER BY
            year,
            m.match_format
    """

    records = fetch_all(query, params)

    return response({
        "player": PLAYER_NAME,
        "yearly_performance": records
    })


# =========================================================
# TOP BATTING INNINGS
# =========================================================

@app.get("/api/career/top-innings")
def top_innings(
    match_format: Optional[str] = Query(
        default=None,
        alias="format"
    ),
    limit: int = Query(
        default=20,
        ge=1,
        le=100
    )
):

    validate_format(match_format)

    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
        "limit": limit,
    }

    format_filter = prepare_format_filter(
        match_format,
        "m.match_format",
        params,
    )

    query = f"""
        SELECT
            m.match_id,
            m.match_date,
            m.match_format,
            m.season,

            COALESCE(
                c.competition_name,
                'Unknown'
            ) AS competition,

            COALESCE(
                v.venue_name,
                'Unknown'
            ) AS venue,

            i.innings_number,

            pis.runs,
            pis.balls_faced,
            pis.fours,
            pis.sixes,
            pis.is_not_out,
            pis.dismissal_kind,

            ROUND(
                100.0 * pis.runs
                / NULLIF(pis.balls_faced, 0),
                2
            ) AS strike_rate

        FROM players p

        JOIN player_innings_stats pis
            ON pis.player_id = p.player_id

        JOIN innings i
            ON i.innings_id = pis.innings_id

        JOIN matches m
            ON m.match_id = i.match_id

        JOIN data_sources ds
            ON ds.source_id = m.source_id

        LEFT JOIN competitions c
            ON c.competition_id = m.competition_id

        LEFT JOIN venues v
            ON v.venue_id = m.venue_id

        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
          AND pis.batting_position IS NOT NULL

        {format_filter}

        ORDER BY
            pis.runs DESC,
            pis.balls_faced DESC

        LIMIT :limit
    """

    records = fetch_all(query, params)

    return response({
        "player": PLAYER_NAME,
        "top_innings": records
    })


# =========================================================
# RECENT MATCHES
# =========================================================

@app.get("/api/matches/recent")
def recent_matches(
    match_format: Optional[str] = Query(
        default=None,
        alias="format"
    ),
    limit: int = Query(
        default=20,
        ge=1,
        le=100
    )
):

    validate_format(match_format)

    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
        "limit": limit,
    }

    format_filter = prepare_format_filter(
        match_format,
        "m.match_format",
        params,
    )

    query = f"""
        SELECT DISTINCT
            m.match_id,
            m.source_match_id,
            m.match_date,
            m.match_format,
            m.season,

            c.competition_name AS competition,
            v.venue_name AS venue,
            v.city,

            ta.team_name AS team_a,
            tb.team_name AS team_b,
            tw.team_name AS winner,

            m.result_description,
            m.match_status

        FROM players p

        JOIN player_innings_stats pis
            ON pis.player_id = p.player_id

        JOIN innings i
            ON i.innings_id = pis.innings_id

        JOIN matches m
            ON m.match_id = i.match_id

        JOIN data_sources ds
            ON ds.source_id = m.source_id

        LEFT JOIN competitions c
            ON c.competition_id = m.competition_id

        LEFT JOIN venues v
            ON v.venue_id = m.venue_id

        LEFT JOIN teams ta
            ON ta.team_id = m.team_a_id

        LEFT JOIN teams tb
            ON tb.team_id = m.team_b_id

        LEFT JOIN teams tw
            ON tw.team_id = m.winner_id

        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name

        {format_filter}

        ORDER BY
            m.match_date DESC,
            m.match_id DESC

        LIMIT :limit
    """

    records = fetch_all(query, params)

    return response({
        "player": PLAYER_NAME,
        "matches": records
    })


# =========================================================
# EXTENDED PLAYER INTELLIGENCE
# =========================================================

@app.get("/api/players/search")
def player_search(
    q: str = Query(..., min_length=2, max_length=80),
    limit: int = Query(default=12, ge=2, le=30),
):
    """Search players who have innings statistics in the imported source coverage."""
    term = f"%{q.strip()}%"
    records = fetch_all(
        """
        SELECT
            p.player_id,
            COALESCE(NULLIF(p.display_name, ''), p.full_name) AS full_name,
            p.country,
            p.batting_style,
            p.playing_role,
            COUNT(DISTINCT m.match_id) AS recorded_matches
        FROM players p
        JOIN player_innings_stats pis ON pis.player_id = p.player_id
        JOIN innings i ON i.innings_id = pis.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        WHERE ds.source_name = :source_name
          AND (
              p.full_name ILIKE :term
              OR COALESCE(p.display_name, '') ILIKE :term
          )
        GROUP BY p.player_id, p.full_name, p.display_name,
                 p.country, p.batting_style, p.playing_role
        ORDER BY
            CASE
                WHEN LOWER(p.full_name) = LOWER(:exact) THEN 0
                WHEN LOWER(COALESCE(p.display_name, '')) = LOWER(:exact) THEN 1
                ELSE 2
            END,
            recorded_matches DESC,
            full_name
        LIMIT :limit
        """,
        {
            "source_name": SOURCE_NAME,
            "term": term,
            "exact": q.strip(),
            "limit": limit,
        },
    )
    return response({
        "query": q.strip(),
        "players": records,
        "source_note": (
            "Search results are limited to players represented in matches "
            "available in the imported Cricsheet archive."
        ),
    })


@app.get("/api/players/compare")
def compare_players(
    player_ids: str = Query(..., min_length=3, max_length=100),
    match_format: Optional[str] = Query(default=None, alias="format"),
):
    """Compare 2–4 players using the same imported Cricsheet match coverage."""
    validate_format(match_format)
    try:
        ids = list(dict.fromkeys(int(value.strip()) for value in player_ids.split(",") if value.strip()))
    except ValueError:
        raise HTTPException(status_code=400, detail="player_ids must be comma-separated numeric IDs.")

    if len(ids) < 2 or len(ids) > 4 or any(value <= 0 for value in ids):
        raise HTTPException(status_code=400, detail="Select between two and four valid players.")

    params = {"source_name": SOURCE_NAME}
    placeholders = []
    for index, player_id in enumerate(ids):
        key = f"player_id_{index}"
        params[key] = player_id
        placeholders.append(f":{key}")

    format_filter = prepare_format_filter(match_format, "m.match_format", params)
    query = f"""
        SELECT
            p.player_id,
            COALESCE(NULLIF(p.display_name, ''), p.full_name) AS full_name,
            p.country,
            COUNT(DISTINCT m.match_id) AS matches,
            COUNT(*) FILTER (WHERE pis.batting_position IS NOT NULL) AS innings,
            COALESCE(SUM(pis.runs) FILTER (WHERE pis.batting_position IS NOT NULL), 0) AS runs,
            COALESCE(SUM(pis.balls_faced) FILTER (WHERE pis.batting_position IS NOT NULL), 0) AS balls_faced,
            COALESCE(SUM(pis.fours) FILTER (WHERE pis.batting_position IS NOT NULL), 0) AS fours,
            COALESCE(SUM(pis.sixes) FILTER (WHERE pis.batting_position IS NOT NULL), 0) AS sixes,
            COUNT(*) FILTER (
                WHERE pis.batting_position IS NOT NULL
                  AND pis.is_not_out = false
            ) AS dismissals,
            COUNT(*) FILTER (
                WHERE pis.batting_position IS NOT NULL
                  AND pis.is_not_out = true
            ) AS not_outs,
            COALESCE(MAX(pis.runs) FILTER (WHERE pis.batting_position IS NOT NULL), 0) AS highest_score,
            COUNT(*) FILTER (
                WHERE pis.batting_position IS NOT NULL AND pis.runs >= 100
            ) AS centuries,
            COUNT(*) FILTER (
                WHERE pis.batting_position IS NOT NULL AND pis.runs BETWEEN 50 AND 99
            ) AS fifties,
            COALESCE(SUM(pis.wickets), 0) AS wickets,
            ROUND(
                COALESCE(SUM(pis.runs) FILTER (WHERE pis.batting_position IS NOT NULL), 0)::numeric
                / NULLIF(COUNT(*) FILTER (
                    WHERE pis.batting_position IS NOT NULL AND pis.is_not_out = false
                ), 0),
                2
            ) AS batting_average,
            ROUND(
                100.0 * COALESCE(SUM(pis.runs) FILTER (WHERE pis.batting_position IS NOT NULL), 0)
                / NULLIF(SUM(pis.balls_faced) FILTER (WHERE pis.batting_position IS NOT NULL), 0),
                2
            ) AS strike_rate
        FROM players p
        JOIN player_innings_stats pis ON pis.player_id = p.player_id
        JOIN innings i ON i.innings_id = pis.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        WHERE p.player_id IN ({", ".join(placeholders)})
          AND ds.source_name = :source_name
          {format_filter}
        GROUP BY p.player_id, p.full_name, p.display_name, p.country
        ORDER BY runs DESC, full_name
    """
    records = fetch_all(query, params)
    found_ids = {int(row["player_id"]) for row in records}
    missing = [value for value in ids if value not in found_ids]
    if missing:
        raise HTTPException(
            status_code=404,
            detail=f"No comparison statistics found for player IDs: {missing}",
        )

    return response({
        "players": records,
        "format": match_format or "All formats",
        "source": SOURCE_NAME,
        "coverage_note": (
            "All selected players are compared only within the same imported match archive. "
            "This is not a complete official career comparison for every player."
        ),
    })


# =========================================================
# SEARCHABLE MATCH ARCHIVE
# =========================================================

@app.get("/api/matches/archive")
def match_archive(
    match_format: Optional[str] = Query(default=None, alias="format"),
    season: Optional[str] = Query(default=None, min_length=1, max_length=30),
    q: Optional[str] = Query(default=None, min_length=1, max_length=100),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=10000),
):
    """Return a filterable archive of matches containing Rohit Sharma."""
    validate_format(match_format)
    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
        "limit": limit,
        "offset": offset,
    }
    filters = []
    if match_format:
        params["match_format"] = match_format
        filters.append("m.match_format = :match_format")
    if season:
        params["season"] = f"%{season.strip()}%"
        filters.append("CAST(m.season AS TEXT) ILIKE :season")
    if q:
        params["search"] = f"%{q.strip()}%"
        filters.append("""
            (
                COALESCE(ta.team_name, '') ILIKE :search
                OR COALESCE(tb.team_name, '') ILIKE :search
                OR COALESCE(c.competition_name, '') ILIKE :search
                OR COALESCE(v.venue_name, '') ILIKE :search
                OR COALESCE(v.city, '') ILIKE :search
                OR COALESCE(m.result_description, '') ILIKE :search
                OR CAST(m.season AS TEXT) ILIKE :search
            )
        """)
    filter_sql = " AND ".join(filters)
    if filter_sql:
        filter_sql = " AND " + filter_sql

    from_sql = """
        FROM matches m
        JOIN data_sources ds ON ds.source_id = m.source_id
        JOIN innings i ON i.match_id = m.match_id
        JOIN player_innings_stats pis ON pis.innings_id = i.innings_id
        JOIN players p ON p.player_id = pis.player_id
        LEFT JOIN competitions c ON c.competition_id = m.competition_id
        LEFT JOIN venues v ON v.venue_id = m.venue_id
        LEFT JOIN teams ta ON ta.team_id = m.team_a_id
        LEFT JOIN teams tb ON tb.team_id = m.team_b_id
        LEFT JOIN teams tw ON tw.team_id = m.winner_id
        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
    """

    count_row = fetch_one(
        f"""
        SELECT COUNT(DISTINCT m.match_id) AS total
        {from_sql}
        {filter_sql}
        """,
        params,
    )
    records = fetch_all(
        f"""
        SELECT DISTINCT
            m.match_id,
            m.source_match_id,
            m.match_date,
            m.match_format,
            m.season,
            c.competition_name AS competition,
            v.venue_name AS venue,
            v.city,
            ta.team_name AS team_a,
            tb.team_name AS team_b,
            tw.team_name AS winner,
            m.result_description,
            m.match_status
        {from_sql}
        {filter_sql}
        ORDER BY m.match_date DESC, m.match_id DESC
        LIMIT :limit OFFSET :offset
        """,
        params,
    )
    return response({
        "total": int((count_row or {}).get("total") or 0),
        "limit": limit,
        "offset": offset,
        "matches": records,
        "coverage_note": (
            "This archive contains matches with Rohit Sharma activity that are "
            "present in the imported Cricsheet dataset."
        ),
    })


# =========================================================
# VENUE INTELLIGENCE
# =========================================================

@app.get("/api/career/venues")
def venue_analysis(
    match_format: Optional[str] = Query(default=None, alias="format"),
    limit: int = Query(default=20, ge=1, le=100),
):
    validate_format(match_format)
    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
        "limit": limit,
    }
    format_filter = prepare_format_filter(match_format, "m.match_format", params)
    records = fetch_all(
        f"""
        SELECT
            COALESCE(v.venue_name, 'Venue not recorded') AS venue,
            v.city,
            m.match_format,
            COUNT(DISTINCT m.match_id) AS matches,
            COUNT(DISTINCT i.innings_id) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ) AS batting_innings,
            COALESCE(SUM(pis.runs) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ), 0) AS runs,
            COALESCE(SUM(pis.fours) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ), 0) AS fours,
            COALESCE(SUM(pis.sixes) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ), 0) AS sixes,
            ROUND(
                COALESCE(SUM(pis.runs) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                ), 0)::numeric
                / NULLIF(COUNT(*) FILTER (
                    WHERE pis.batting_position IS NOT NULL
                      AND pis.is_not_out = false
                ), 0),
                2
            ) AS batting_average
        FROM players p
        JOIN player_innings_stats pis ON pis.player_id = p.player_id
        JOIN innings i ON i.innings_id = pis.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        LEFT JOIN venues v ON v.venue_id = m.venue_id
        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
          {format_filter}
        GROUP BY v.venue_name, v.city, m.match_format
        ORDER BY runs DESC, matches DESC
        LIMIT :limit
        """,
        params,
    )
    return response({
        "venues": records,
        "format": match_format or "All formats",
        "source": SOURCE_NAME,
    })


# =========================================================
# BALL-BY-BALL SCORING LAB (NO SPATIAL COORDINATES CLAIMED)
# =========================================================

@app.get("/api/career/scoring-outcomes")
def scoring_outcomes(
    match_format: Optional[str] = Query(default=None, alias="format"),
):
    validate_format(match_format)
    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
    }
    format_filter = prepare_format_filter(match_format, "m.match_format", params)
    records = fetch_all(
        f"""
        SELECT
            CASE
                WHEN d.batter_runs IN (0, 1, 2, 3, 4, 6) THEN CAST(d.batter_runs AS TEXT)
                ELSE 'Other'
            END AS outcome,
            COUNT(*) AS deliveries,
            COALESCE(SUM(d.batter_runs), 0) AS batter_runs,
            ROUND(
                100.0 * COUNT(*)::numeric
                / NULLIF(SUM(COUNT(*)) OVER (), 0),
                2
            ) AS share_percent
        FROM deliveries d
        JOIN players p ON p.player_id = d.batter_id
        JOIN innings i ON i.innings_id = d.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
          {format_filter}
        GROUP BY outcome
        ORDER BY MIN(
            CASE
                WHEN d.batter_runs IN (0, 1, 2, 3, 4, 6) THEN d.batter_runs
                ELSE 7
            END
        )
        """,
        params,
    )
    return response({
        "player": PLAYER_NAME,
        "outcomes": records,
        "format": match_format or "All formats",
        "source": SOURCE_NAME,
        "note": (
            "Cricsheet delivery records provide scoring outcomes but not reliable "
            "physical shot coordinates. This endpoint does not infer a wagon wheel."
        ),
    })


@app.get("/api/career/scoring-phases")
def scoring_phases(
    match_format: str = Query(default="T20I", alias="format"),
):
    validate_format(match_format)
    limited_overs = {"T20", "T20I", "ODI", "List A"}
    if match_format not in limited_overs:
        raise HTTPException(
            status_code=400,
            detail="Scoring phases are available only for T20, T20I, ODI and List A records.",
        )
    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
        "match_format": match_format,
    }
    records = fetch_all(
        """
        SELECT
            m.match_format,
            CASE
                WHEN m.match_format IN ('T20', 'T20I') AND d.over_number <= 6 THEN 'Powerplay'
                WHEN m.match_format IN ('T20', 'T20I') AND d.over_number <= 15 THEN 'Middle'
                WHEN m.match_format IN ('ODI', 'List A') AND d.over_number <= 10 THEN 'Powerplay'
                WHEN m.match_format IN ('ODI', 'List A') AND d.over_number <= 40 THEN 'Middle'
                ELSE 'Death'
            END AS phase,
            COUNT(*) AS deliveries,
            COALESCE(SUM(d.batter_runs), 0) AS batter_runs,
            ROUND(AVG(d.batter_runs)::numeric, 2) AS average_batter_runs_per_delivery,
            COUNT(*) FILTER (WHERE d.batter_runs = 4) AS scoring_fours,
            COUNT(*) FILTER (WHERE d.batter_runs = 6) AS scoring_sixes
        FROM deliveries d
        JOIN players p ON p.player_id = d.batter_id
        JOIN innings i ON i.innings_id = d.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
          AND m.match_format = :match_format
        GROUP BY m.match_format, phase
        ORDER BY MIN(d.over_number)
        """,
        params,
    )
    return response({
        "player": PLAYER_NAME,
        "format": match_format,
        "phases": records,
        "note": (
            "Powerplay, middle and death phases use over-number bands for the selected "
            "limited-overs format. They are not ball-tracking or shot-location data."
        ),
    })



# =========================================================
# DATA COVERAGE, QUALITY AND ADVANCED PERFORMANCE ANALYTICS
# =========================================================

@app.get("/api/analytics/coverage")
def analytics_coverage():
    """Report observed source coverage and transparent data-quality checks."""
    source = fetch_one(
        """
        SELECT source_id, source_name, source_type, source_url, license_notes
        FROM data_sources
        WHERE source_name = :source_name
        """,
        {"source_name": SOURCE_NAME},
    )
    if not source:
        raise HTTPException(status_code=503, detail="The configured Cricsheet data source is not registered.")

    source_id = int(source["source_id"])
    params = {"source_id": source_id, "registry_id": PLAYER_REGISTRY_ID}

    matches = fetch_one(
        """
        SELECT
            COUNT(*) AS match_count,
            COUNT(DISTINCT season) AS season_count,
            MIN(match_date) AS first_match_date,
            MAX(match_date) AS last_match_date,
            COUNT(*) FILTER (WHERE venue_id IS NULL) AS missing_venue_count
        FROM matches
        WHERE source_id = :source_id
        """,
        params,
    ) or {}

    innings = fetch_one(
        """
        SELECT
            COUNT(DISTINCT i.innings_id) AS innings_count,
            COUNT(d.delivery_id) AS delivery_count
        FROM matches m
        JOIN innings i ON i.match_id = m.match_id
        LEFT JOIN deliveries d ON d.innings_id = i.innings_id
        WHERE m.source_id = :source_id
        """,
        params,
    ) or {}

    player_count = fetch_one(
        """
        SELECT COUNT(DISTINCT pis.player_id) AS player_count
        FROM matches m
        JOIN innings i ON i.match_id = m.match_id
        JOIN player_innings_stats pis ON pis.innings_id = i.innings_id
        WHERE m.source_id = :source_id
        """,
        params,
    ) or {}

    formats = fetch_all(
        """
        SELECT match_format, COUNT(*) AS matches
        FROM matches
        WHERE source_id = :source_id
        GROUP BY match_format
        ORDER BY matches DESC, match_format
        """,
        params,
    )

    rohit = fetch_one(
        """
        SELECT
            COUNT(DISTINCT m.match_id) AS recorded_matches,
            COUNT(DISTINCT i.innings_id) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ) AS batting_innings,
            COALESCE(SUM(pis.runs) FILTER (
                WHERE pis.batting_position IS NOT NULL
            ), 0) AS recorded_runs,
            MIN(m.match_date) AS first_recorded_match,
            MAX(m.match_date) AS last_recorded_match
        FROM players p
        JOIN player_innings_stats pis ON pis.player_id = p.player_id
        JOIN innings i ON i.innings_id = pis.innings_id
        JOIN matches m ON m.match_id = i.match_id
        WHERE p.cricsheet_id = :registry_id
          AND m.source_id = :source_id
        """,
        params,
    ) or {}

    latest_ingestion = fetch_one(
        """
        SELECT
            ingestion_id,
            run_status,
            records_read,
            records_inserted,
            records_updated,
            started_at,
            completed_at,
            error_message
        FROM ingestion_runs
        WHERE source_id = :source_id
        ORDER BY ingestion_id DESC
        LIMIT 1
        """,
        params,
    )

    quality = fetch_one(
        """
        SELECT
            (
                SELECT COUNT(*)
                FROM matches m
                WHERE m.source_id = :source_id
                  AND (m.match_date IS NULL OR m.match_format IS NULL)
            ) AS missing_match_identity,
            (
                SELECT COUNT(*)
                FROM player_innings_stats pis
                JOIN innings i ON i.innings_id = pis.innings_id
                JOIN matches m ON m.match_id = i.match_id
                WHERE m.source_id = :source_id
                  AND (
                      pis.runs < 0 OR pis.balls_faced < 0
                      OR pis.fours < 0 OR pis.sixes < 0
                      OR pis.wickets < 0 OR pis.balls_bowled < 0
                  )
            ) AS negative_player_statistics,
            (
                SELECT COUNT(*)
                FROM deliveries d
                JOIN innings i ON i.innings_id = d.innings_id
                JOIN matches m ON m.match_id = i.match_id
                WHERE m.source_id = :source_id
                  AND (
                      d.batter_runs < 0 OR d.extra_runs < 0 OR d.total_runs < 0
                  )
            ) AS negative_delivery_values,
            (
                SELECT COUNT(*)
                FROM (
                    SELECT source_match_id
                    FROM matches
                    WHERE source_id = :source_id
                    GROUP BY source_match_id
                    HAVING COUNT(*) > 1
                ) duplicate_keys
            ) AS duplicate_source_match_keys,
            (
                SELECT COUNT(*)
                FROM matches m
                WHERE m.source_id = :source_id
                  AND NOT EXISTS (
                      SELECT 1 FROM innings i WHERE i.match_id = m.match_id
                  )
            ) AS matches_without_innings,
            (
                SELECT COUNT(*)
                FROM (
                    SELECT
                        i.innings_id,
                        i.total_runs,
                        i.extras,
                        COALESCE(SUM(d.total_runs), 0) AS delivery_runs
                    FROM innings i
                    JOIN matches m ON m.match_id = i.match_id
                    LEFT JOIN deliveries d ON d.innings_id = i.innings_id
                    WHERE m.source_id = :source_id
                    GROUP BY i.innings_id, i.total_runs, i.extras
                    HAVING
                        (i.total_runs - COALESCE(SUM(d.total_runs), 0)) < 0
                        OR (i.total_runs - COALESCE(SUM(d.total_runs), 0)) > i.extras
                ) scorecard_mismatches
            ) AS innings_scorecard_mismatches,
            (
                SELECT COUNT(*)
                FROM (
                    SELECT
                        i.innings_id,
                        COALESCE(ps.player_runs, 0) AS player_runs,
                        COALESCE(d.delivery_batter_runs, 0) AS delivery_batter_runs
                    FROM innings i
                    JOIN matches m ON m.match_id = i.match_id
                    LEFT JOIN (
                        SELECT
                            innings_id,
                            SUM(runs) FILTER (WHERE batting_position IS NOT NULL) AS player_runs
                        FROM player_innings_stats
                        GROUP BY innings_id
                    ) ps ON ps.innings_id = i.innings_id
                    LEFT JOIN (
                        SELECT
                            innings_id,
                            SUM(batter_runs) AS delivery_batter_runs
                        FROM deliveries
                        GROUP BY innings_id
                    ) d ON d.innings_id = i.innings_id
                    WHERE m.source_id = :source_id
                ) run_reconciliation
                WHERE player_runs <> delivery_batter_runs
            ) AS player_runs_mismatches,
            (
                SELECT COUNT(*)
                FROM (
                    SELECT
                        i.innings_id,
                        COALESCE(i.legal_balls, 0) AS innings_legal_balls,
                        COUNT(d.delivery_id) FILTER (
                            WHERE d.is_legal_delivery
                        ) AS delivery_legal_balls
                    FROM innings i
                    JOIN matches m ON m.match_id = i.match_id
                    LEFT JOIN deliveries d ON d.innings_id = i.innings_id
                    WHERE m.source_id = :source_id
                    GROUP BY i.innings_id, i.legal_balls
                    HAVING COALESCE(i.legal_balls, 0) <> COUNT(d.delivery_id) FILTER (
                        WHERE d.is_legal_delivery
                    )
                ) legal_ball_reconciliation
            ) AS legal_ball_mismatches,
            (
                SELECT COUNT(*)
                FROM (
                    SELECT
                        i.innings_id,
                        COALESCE(i.wickets_lost, 0) AS innings_wickets_lost,
                        COUNT(d.delivery_id) FILTER (
                            WHERE d.is_wicket
                              AND LOWER(COALESCE(d.wicket_kind, '')) <> 'retired hurt'
                        ) AS recorded_non_retired_wicket_rows
                    FROM innings i
                    JOIN matches m ON m.match_id = i.match_id
                    LEFT JOIN deliveries d ON d.innings_id = i.innings_id
                    WHERE m.source_id = :source_id
                    GROUP BY i.innings_id, i.wickets_lost
                    HAVING COALESCE(i.wickets_lost, 0) <> COUNT(d.delivery_id) FILTER (
                        WHERE d.is_wicket
                          AND LOWER(COALESCE(d.wicket_kind, '')) <> 'retired hurt'
                    )
                ) wicket_reconciliation
            ) AS wicket_mismatches
        """,
        params,
    ) or {}

    checks = [
        {
            "key": "missing_match_identity",
            "label": "Match identity fields",
            "count": int(quality.get("missing_match_identity") or 0),
            "severity": "error",
            "detail": "Matches missing a date or format.",
        },
        {
            "key": "negative_player_statistics",
            "label": "Player-stat value ranges",
            "count": int(quality.get("negative_player_statistics") or 0),
            "severity": "error",
            "detail": "Player-innings rows containing negative runs, balls, boundaries or wickets.",
        },
        {
            "key": "negative_delivery_values",
            "label": "Delivery value ranges",
            "count": int(quality.get("negative_delivery_values") or 0),
            "severity": "error",
            "detail": "Delivery rows containing negative run values.",
        },
        {
            "key": "duplicate_source_match_keys",
            "label": "Source match uniqueness",
            "count": int(quality.get("duplicate_source_match_keys") or 0),
            "severity": "error",
            "detail": "Duplicate source match identifiers within this source.",
        },
        {
            "key": "matches_without_innings",
            "label": "Match innings presence",
            "count": int(quality.get("matches_without_innings") or 0),
            "severity": "warning",
            "detail": "Matches with no imported innings. Review source completeness for these records.",
        },
        {
            "key": "innings_scorecard_mismatches",
            "label": "Innings score reconciliation",
            "count": int(quality.get("innings_scorecard_mismatches") or 0),
            "severity": "error",
            "detail": "Innings totals should reconcile to delivery totals, allowing only penalty runs included in extras.",
        },
        {
            "key": "player_runs_mismatches",
            "label": "Batting runs reconciliation",
            "count": int(quality.get("player_runs_mismatches") or 0),
            "severity": "error",
            "detail": "The sum of player batting scores should equal batter runs recorded ball by ball for each innings.",
        },
        {
            "key": "legal_ball_mismatches",
            "label": "Legal delivery reconciliation",
            "count": int(quality.get("legal_ball_mismatches") or 0),
            "severity": "error",
            "detail": "Legal balls in the innings summary must equal the legal deliveries stored ball by ball.",
        },
        {
            "key": "wicket_mismatches",
            "label": "Wicket-row reconciliation",
            "count": int(quality.get("wicket_mismatches") or 0),
            "severity": "error",
            "detail": "Wickets lost must equal recorded non-retired-hurt wicket rows. The delivery schema stores one wicket description per delivery.",
        },
    ]
    for check in checks:
        check["status"] = "pass" if check["count"] == 0 else (
            "warning" if check["severity"] == "warning" else "fail"
        )

    schema_version = fetch_one(
        "SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1"
    )

    return response({
        "source": {
            "name": source["source_name"],
            "type": source.get("source_type"),
            "url": source.get("source_url"),
            "license": source.get("license_notes"),
        },
        "coverage": {
            "matches": int(matches.get("match_count") or 0),
            "innings": int(innings.get("innings_count") or 0),
            "deliveries": int(innings.get("delivery_count") or 0),
            "players": int(player_count.get("player_count") or 0),
            "seasons": int(matches.get("season_count") or 0),
            "first_match_date": matches.get("first_match_date"),
            "last_match_date": matches.get("last_match_date"),
            "matches_missing_venue": int(matches.get("missing_venue_count") or 0),
            "formats": formats,
        },
        "player_coverage": {
            "player": PLAYER_NAME,
            "recorded_matches": int(rohit.get("recorded_matches") or 0),
            "batting_innings": int(rohit.get("batting_innings") or 0),
            "recorded_runs": int(rohit.get("recorded_runs") or 0),
            "first_recorded_match": rohit.get("first_recorded_match"),
            "last_recorded_match": rohit.get("last_recorded_match"),
        },
        "quality": {
            "checks": checks,
            "passed": sum(check["status"] == "pass" for check in checks),
            "warnings": sum(check["status"] == "warning" for check in checks),
            "failures": sum(check["status"] == "fail" for check in checks),
        },
        "latest_ingestion": latest_ingestion,
        "schema_version": schema_version.get("version") if schema_version else None,
        "completeness": {
            "percentage": None,
            "status": "not_measurable_from_single_source",
            "explanation": (
                "The archive reports what it contains, not every match the player should have. "
                "A completeness percentage requires an independently defined official match inventory."
            ),
        },
        "generated_at": fetch_one("SELECT CURRENT_TIMESTAMP AS generated_at")["generated_at"],
    })


@app.get("/api/analytics/advanced")
def advanced_performance_analytics(
    match_format: Optional[str] = Query(default=None, alias="format"),
):
    """Descriptive distribution, dispersion and rolling-form analytics."""
    validate_format(match_format)
    params = {
        "registry_id": PLAYER_REGISTRY_ID,
        "source_name": SOURCE_NAME,
    }
    format_filter = prepare_format_filter(match_format, "m.match_format", params)
    rows = fetch_all(
        f"""
        SELECT
            m.match_id,
            m.match_date,
            m.match_format,
            i.innings_number,
            pis.runs,
            pis.balls_faced,
            pis.fours,
            pis.sixes,
            pis.is_not_out
        FROM players p
        JOIN player_innings_stats pis ON pis.player_id = p.player_id
        JOIN innings i ON i.innings_id = pis.innings_id
        JOIN matches m ON m.match_id = i.match_id
        JOIN data_sources ds ON ds.source_id = m.source_id
        WHERE p.cricsheet_id = :registry_id
          AND ds.source_name = :source_name
          AND pis.batting_position IS NOT NULL
          {format_filter}
        ORDER BY m.match_date, m.match_id, i.innings_number
        """,
        params,
    )
    report = build_performance_report(rows)
    report.update({
        "player": PLAYER_NAME,
        "format": match_format or "All formats",
        "innings_scope": len(rows),
        "data_source": SOURCE_NAME,
    })
    return response(report)
