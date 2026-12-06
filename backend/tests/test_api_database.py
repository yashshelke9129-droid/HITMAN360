"""PostgreSQL integration tests for migrations and analytics endpoints."""

import os

import pytest
from sqlalchemy import text

if os.getenv("DB_NAME") != "hitman360_test":
    pytest.skip(
        "PostgreSQL integration tests require DB_NAME=hitman360_test",
        allow_module_level=True,
    )

from database import engine
from main import advanced_performance_analytics, analytics_coverage, health_check
from migrate import run_migrations, split_sql_statements


def _execute(sql: str, params: dict | None = None):
    with engine.begin() as connection:
        return connection.execute(text(sql), params or {})


def setup_module():
    run_migrations()

    source_id = _execute(
        """
        INSERT INTO data_sources (source_name, source_type, source_url, license_notes)
        VALUES (:name, 'test', 'https://cricsheet.org/', 'ODC-BY 1.0')
        ON CONFLICT (source_name)
        DO UPDATE SET source_url = EXCLUDED.source_url
        RETURNING source_id
        """,
        {"name": "Cricsheet Men's JSON"},
    ).scalar_one()

    india_id = _execute(
        """
        INSERT INTO teams (team_name, team_category)
        VALUES ('HITMAN360 Test India', 'international')
        ON CONFLICT (team_name) DO UPDATE SET team_category = EXCLUDED.team_category
        RETURNING team_id
        """
    ).scalar_one()
    opponent_id = _execute(
        """
        INSERT INTO teams (team_name, team_category)
        VALUES ('HITMAN360 Test Opponent', 'international')
        ON CONFLICT (team_name) DO UPDATE SET team_category = EXCLUDED.team_category
        RETURNING team_id
        """
    ).scalar_one()
    competition_id = _execute(
        """
        INSERT INTO competitions (competition_name, competition_type)
        VALUES ('HITMAN360 CI Cup', 'international')
        ON CONFLICT (competition_name, competition_type)
        DO UPDATE SET competition_name = EXCLUDED.competition_name
        RETURNING competition_id
        """
    ).scalar_one()
    venue_id = _execute(
        """
        INSERT INTO venues (venue_name, city, country)
        VALUES ('HITMAN360 CI Ground', 'Mumbai', 'India')
        RETURNING venue_id
        """
    ).scalar_one()
    player_id = _execute(
        """
        INSERT INTO players (full_name, display_name, country, cricsheet_id)
        VALUES ('Rohit Sharma', 'Rohit Sharma', 'India', '740742ef')
        ON CONFLICT (cricsheet_id) WHERE cricsheet_id IS NOT NULL
        DO UPDATE SET full_name = EXCLUDED.full_name
        RETURNING player_id
        """
    ).scalar_one()

    match_id = _execute(
        """
        INSERT INTO matches (
            source_id, source_match_id, competition_id, season, match_format,
            match_date, venue_id, team_a_id, team_b_id, match_status
        )
        VALUES (
            :source_id, 'hitman360-ci-fixture', :competition_id, '2024',
            'ODI', DATE '2024-01-01', :venue_id, :team_a, :team_b, 'completed'
        )
        ON CONFLICT (source_id, source_match_id)
        DO UPDATE SET match_date = EXCLUDED.match_date
        RETURNING match_id
        """,
        {
            "source_id": source_id,
            "competition_id": competition_id,
            "venue_id": venue_id,
            "team_a": india_id,
            "team_b": opponent_id,
        },
    ).scalar_one()

    _execute("DELETE FROM innings WHERE match_id = :match_id", {"match_id": match_id})
    innings_id = _execute(
        """
        INSERT INTO innings (
            match_id, innings_number, batting_team_id, bowling_team_id,
            total_runs, wickets_lost, legal_balls, extras
        )
        VALUES (:match_id, 1, :batting, :bowling, 90, 0, 50, 15)
        RETURNING innings_id
        """,
        {"match_id": match_id, "batting": india_id, "bowling": opponent_id},
    ).scalar_one()

    batter_runs = [4] * 6 + [6] * 2 + [1] * 39 + [0] * 3
    with engine.begin() as connection:
        for sequence, batter_run in enumerate(batter_runs, start=1):
            extras = 15 if sequence == len(batter_runs) else 0
            connection.execute(
                text(
                    """
                    INSERT INTO deliveries (
                        innings_id, delivery_sequence, over_number, delivery_number_in_over,
                        batter_id, non_striker_id, bowler_id, batter_runs, extra_runs,
                        total_runs, is_legal_delivery, is_wicket
                    )
                    VALUES (
                        :innings_id, :sequence, :over_no, :ball_no, :batter,
                        :batter, :bowler, :batter_runs, :extras, :total, TRUE, FALSE
                    )
                    """
                ),
                {
                    "innings_id": innings_id,
                    "sequence": sequence,
                    "over_no": ((sequence - 1) // 6) + 1,
                    "ball_no": ((sequence - 1) % 6) + 1,
                    "batter": player_id,
                    "bowler": player_id,
                    "batter_runs": batter_run,
                    "extras": extras,
                    "total": batter_run + extras,
                },
            )

    _execute(
        """
        INSERT INTO player_innings_stats (
            innings_id, player_id, batting_position, runs, balls_faced,
            fours, sixes, is_not_out, balls_bowled, maidens, runs_conceded,
            wickets, wides, no_balls, catches, stumpings, run_outs
        )
        VALUES (
            :innings_id, :player_id, 1, 75, 50, 6, 2, TRUE,
            0, 0, 0, 0, 0, 0, 0, 0, 0
        )
        ON CONFLICT (innings_id, player_id) DO UPDATE
        SET runs = EXCLUDED.runs, balls_faced = EXCLUDED.balls_faced
        """,
        {"innings_id": innings_id, "player_id": player_id},
    )

    _execute(
        """
        INSERT INTO ingestion_runs (
            source_id, data_domain, run_status, records_read,
            records_inserted, records_updated, completed_at
        )
        VALUES (:source_id, 'ci_fixture', 'completed', 1, 1, 0, NOW())
        """,
        {"source_id": source_id},
    )


def test_migrations_are_idempotent():
    assert run_migrations() == []


def test_health_check_can_query_migrated_schema():
    result = health_check()
    assert result["status"] == "healthy"
    assert result["database"] == "connected"
    assert result["table_count"] >= 10


def test_coverage_endpoint_reports_observed_rows_and_quality():
    result = analytics_coverage()
    assert result["coverage"]["matches"] == 1
    assert result["coverage"]["innings"] == 1
    assert result["coverage"]["deliveries"] == 50
    assert result["player_coverage"]["recorded_matches"] == 1
    assert result["player_coverage"]["recorded_runs"] == 75
    assert result["quality"]["failures"] == 0
    batting_runs_check = next(
        item for item in result["quality"]["checks"]
        if item["key"] == "player_runs_mismatches"
    )
    assert batting_runs_check["count"] == 0
    legal_balls_check = next(
        item for item in result["quality"]["checks"]
        if item["key"] == "legal_ball_mismatches"
    )
    wicket_check = next(
        item for item in result["quality"]["checks"]
        if item["key"] == "wicket_mismatches"
    )
    assert legal_balls_check["count"] == 0
    assert wicket_check["count"] == 0
    assert result["completeness"]["percentage"] is None
    assert result["schema_version"] == "001_initial_schema"


def test_advanced_endpoint_uses_not_out_aware_and_format_scoped_statistics():
    result = advanced_performance_analytics(match_format="ODI")
    assert result["format"] == "ODI"
    assert result["overall"]["innings"] == 1
    assert result["overall"]["total_runs"] == 75
    assert result["overall"]["mean_score"] == 75.0
    assert result["overall"]["batting_average"] is None
    assert result["overall"]["strike_rate"] == 150.0
    assert result["overall"]["score_distribution"]["50–99"] == 1
    assert result["by_format"][0]["match_format"] == "ODI"
    assert len(result["rolling_10"]) == 1



def test_sql_splitter_ignores_semicolons_inside_comments_and_literals():
    sql = (
        "-- Header comment; its semicolon is not a delimiter.\n"
        "CREATE TABLE sample (value TEXT);\n"
        "/* Nested comment; /* still a comment; */ still one comment. */\n"
        "INSERT INTO sample VALUES ('value;with;semicolons');"
    )
    statements = split_sql_statements(sql)
    assert len(statements) == 2
    assert statements[0].lstrip().startswith("-- Header comment")
    assert statements[1].startswith("/* Nested comment")


def test_scorecard_reconciliation_check_detects_out_of_range_total():
    with engine.begin() as connection:
        row = connection.execute(
            text(
                "SELECT innings_id, total_runs, extras "
                "FROM innings ORDER BY innings_id LIMIT 1"
            )
        ).one()
        innings_id = int(row[0])
        original_total = int(row[1])
        extras = int(row[2] or 0)
        connection.execute(
            text("UPDATE innings SET total_runs = :total WHERE innings_id = :id"),
            {"total": original_total + extras + 1, "id": innings_id},
        )

    try:
        report = analytics_coverage()
        check = next(
            item for item in report["quality"]["checks"]
            if item["key"] == "innings_scorecard_mismatches"
        )
        assert check["count"] == 1
        assert check["status"] == "fail"
    finally:
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE innings SET total_runs = :total WHERE innings_id = :id"),
                {"total": original_total, "id": innings_id},
            )


def test_legal_ball_and_wicket_reconciliation_checks_detect_bad_innings():
    with engine.begin() as connection:
        row = connection.execute(
            text(
                "SELECT innings_id, legal_balls, wickets_lost "
                "FROM innings ORDER BY innings_id LIMIT 1"
            )
        ).one()
        innings_id = int(row[0])
        original_legal_balls = int(row[1])
        original_wickets_lost = int(row[2])
        connection.execute(
            text(
                "UPDATE innings SET legal_balls = :balls, wickets_lost = :wickets "
                "WHERE innings_id = :id"
            ),
            {
                "balls": original_legal_balls - 1,
                "wickets": original_wickets_lost + 1,
                "id": innings_id,
            },
        )

    try:
        report = analytics_coverage()
        checks = {item["key"]: item for item in report["quality"]["checks"]}
        assert checks["legal_ball_mismatches"]["count"] == 1
        assert checks["legal_ball_mismatches"]["status"] == "fail"
        assert checks["wicket_mismatches"]["count"] == 1
        assert checks["wicket_mismatches"]["status"] == "fail"
    finally:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "UPDATE innings SET legal_balls = :balls, wickets_lost = :wickets "
                    "WHERE innings_id = :id"
                ),
                {
                    "balls": original_legal_balls,
                    "wickets": original_wickets_lost,
                    "id": innings_id,
                },
            )
