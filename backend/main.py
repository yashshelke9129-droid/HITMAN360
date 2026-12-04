from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from sqlalchemy import text

from database import engine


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


app = FastAPI(
    title=APP_TITLE,
    description="Rohit Sharma Career Intelligence Platform",
    version="2.1.0",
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
        "version": "2.1.0",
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