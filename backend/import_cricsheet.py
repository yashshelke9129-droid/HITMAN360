"""Import Cricsheet men's JSON matches featuring Rohit Sharma into HITMAN 360.

Source data: Cricsheet men's JSON archive (ODC-BY 1.0).
The importer imports only matches where the verified Cricsheet person ID appears
as a player in the team sheet or in a delivery event.

Examples:
    python import_cricsheet.py --dry-run
    python import_cricsheet.py --limit-matches 5
    python import_cricsheet.py

The importer is idempotent at match level: a source match already present in
public.matches is skipped. Each match is imported in one database transaction.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

import psycopg
from dotenv import load_dotenv


# Verified using Cricsheet registry discovery across the local archive.
ROHIT_CRICSHEET_ID = "740742ef"
ROHIT_CANONICAL_NAME = "Rohit Sharma"
SOURCE_NAME = "Cricsheet Men's JSON"
SOURCE_URL = "https://cricsheet.org/downloads/all_male_json.zip"
SOURCE_LICENSE = (
    "Cricsheet men's JSON match data. Open Data Commons Attribution License "
    "(ODC-BY 1.0); attribution is required. Keep the source and license notice. "
    "License details: https://cricsheet.org/licensing/"
)

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
DEFAULT_DATASET_DIR = PROJECT_DIR / "datasets" / "cricsheet"
ERROR_LOG = BACKEND_DIR / "cricsheet_import_errors.log"
SUMMARY_FILE = BACKEND_DIR / "cricsheet_import_summary.json"

CREDITED_WICKET_KINDS = {
    "bowled",
    "caught",
    "caught and bowled",
    "lbw",
    "stumped",
    "hit wicket",
}

FORMAT_MAP = {
    "Test": "Test",
    "ODI": "ODI",
    "IT20": "T20I",
    "ODM": "List A",
    "MDM": "First-class",
}

FRANCHISE_COMPETITION_HINTS = (
    "indian premier league",
    "ipl",
    "big bash",
    "bbl",
    "pakistan super league",
    "psl",
    "bangladesh premier league",
    "bpl",
    "caribbean premier league",
    "cpl",
    "sa20",
    "ilt20",
    "major league cricket",
    "mlc",
    "the hundred",
    "t20 blast",
    "lanka premier league",
    "lpl",
)


class ImportDataError(Exception):
    """Raised when a Cricsheet match cannot be safely imported."""


def load_environment() -> None:
    load_dotenv(BACKEND_DIR / ".env")
    required = ("DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD")
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise RuntimeError(
            "Missing database settings in backend/.env: " + ", ".join(missing)
        )


def get_connection() -> psycopg.Connection:
    load_environment()
    return psycopg.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        sslmode=os.getenv("DB_SSLMODE") or "prefer",
        connect_timeout=10,
        application_name="HITMAN360_Cricsheet_Importer",
    )


def load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8-sig") as handle:
        payload = json.load(handle)
    if not isinstance(payload, dict):
        raise ImportDataError("Top-level JSON value is not an object")
    return payload


def get_rohit_aliases(info: dict[str, Any]) -> set[str]:
    people = (info.get("registry") or {}).get("people") or {}
    return {
        str(name)
        for name, person_id in people.items()
        if str(person_id).lower() == ROHIT_CRICSHEET_ID
    }


def match_features_player(
    payload: dict[str, Any], aliases: set[str]
) -> bool:
    """Require the registry ID to occur in a player/ball event, not just metadata."""
    if not aliases:
        return False

    info = payload.get("info") or {}
    players_by_team = info.get("players") or {}
    for team_players in players_by_team.values():
        if any(str(player) in aliases for player in (team_players or [])):
            return True

    for innings in payload.get("innings") or []:
        for over in innings.get("overs") or []:
            for delivery in over.get("deliveries") or []:
                for key in ("batter", "non_striker", "bowler"):
                    if str(delivery.get(key, "")) in aliases:
                        return True
                for wicket in delivery.get("wickets") or []:
                    if str(wicket.get("player_out", "")) in aliases:
                        return True
    return False


def scan_dataset(dataset_dir: Path) -> tuple[list[Path], int, int, dict[str, int]]:
    if not dataset_dir.exists() or not dataset_dir.is_dir():
        raise FileNotFoundError(f"Cricsheet folder does not exist: {dataset_dir}")

    files = sorted(dataset_dir.rglob("*.json"))
    matched: list[Path] = []
    unreadable = 0
    scanned = 0
    format_counts: dict[str, int] = defaultdict(int)

    print(f"Found {len(files):,} JSON files. Searching for registry ID {ROHIT_CRICSHEET_ID}...")
    for index, path in enumerate(files, start=1):
        scanned += 1
        try:
            payload = load_json(path)
        except Exception:
            unreadable += 1
            continue

        info = payload.get("info") or {}
        aliases = get_rohit_aliases(info)
        if aliases and match_features_player(payload, aliases):
            matched.append(path)
            raw_type = str(info.get("match_type") or "Other")
            team_type = str(info.get("team_type") or "").lower()
            fmt = normalize_format(raw_type, team_type)
            format_counts[fmt] += 1

        if index % 2500 == 0:
            print(f"Scanned {index:,} / {len(files):,} files...")

    return matched, scanned, unreadable, dict(format_counts)


def normalize_format(raw_type: str, team_type: str) -> str:
    if raw_type == "T20" and team_type == "international":
        return "T20I"
    return FORMAT_MAP.get(raw_type, "T20" if raw_type == "T20" else "Other")


def classify_team(team_type: str, event_name: str) -> str:
    if team_type.lower() == "international":
        return "international"
    normalized_event = event_name.lower()
    if any(hint in normalized_event for hint in FRANCHISE_COMPETITION_HINTS):
        return "franchise"
    return "domestic"


def safe_int(value: Any, default: int = 0) -> int:
    try:
        if value is None:
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def get_match_date(info: dict[str, Any]) -> date:
    dates = info.get("dates") or []
    if not dates:
        raise ImportDataError("Match has no info.dates value")
    try:
        return date.fromisoformat(str(dates[0]))
    except ValueError as exc:
        raise ImportDataError(f"Invalid match date: {dates[0]!r}") from exc


def ensure_source(conn: psycopg.Connection) -> int:
    row = conn.execute(
        """
        INSERT INTO public.data_sources
            (source_name, source_type, source_url, license_notes)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (source_name) DO NOTHING
        RETURNING source_id
        """,
        (SOURCE_NAME, "historical_match_data", SOURCE_URL, SOURCE_LICENSE),
    ).fetchone()
    if row:
        return int(row[0])
    row = conn.execute(
        "SELECT source_id FROM public.data_sources WHERE source_name = %s",
        (SOURCE_NAME,),
    ).fetchone()
    if not row:
        raise RuntimeError("Could not create or find Cricsheet data source")
    return int(row[0])


def ensure_team(
    conn: psycopg.Connection,
    team_name: str | None,
    team_type: str,
    event_name: str,
    inserted: dict[str, int],
) -> int | None:
    if not team_name:
        return None
    team_name = str(team_name).strip()
    if not team_name:
        return None

    row = conn.execute(
        """
        INSERT INTO public.teams (team_name, team_category)
        VALUES (%s, %s)
        ON CONFLICT (team_name) DO NOTHING
        RETURNING team_id
        """,
        (team_name, classify_team(team_type, event_name)),
    ).fetchone()
    if row:
        inserted["teams"] += 1
        return int(row[0])

    row = conn.execute(
        "SELECT team_id FROM public.teams WHERE team_name = %s",
        (team_name,),
    ).fetchone()
    if not row:
        raise RuntimeError(f"Could not create or find team {team_name!r}")
    return int(row[0])


def ensure_competition(
    conn: psycopg.Connection,
    competition_name: str | None,
    competition_type: str,
    inserted: dict[str, int],
) -> int | None:
    if not competition_name:
        return None
    competition_name = str(competition_name).strip()
    if not competition_name:
        return None

    row = conn.execute(
        """
        INSERT INTO public.competitions (competition_name, competition_type)
        VALUES (%s, %s)
        ON CONFLICT (competition_name, competition_type) DO NOTHING
        RETURNING competition_id
        """,
        (competition_name, competition_type),
    ).fetchone()
    if row:
        inserted["competitions"] += 1
        return int(row[0])

    row = conn.execute(
        """
        SELECT competition_id
        FROM public.competitions
        WHERE competition_name = %s
          AND competition_type = %s
        """,
        (competition_name, competition_type),
    ).fetchone()
    if not row:
        raise RuntimeError(f"Could not create or find competition {competition_name!r}")
    return int(row[0])


def ensure_venue(
    conn: psycopg.Connection,
    venue_name: str | None,
    city: str | None,
    inserted: dict[str, int],
) -> int | None:
    if not venue_name:
        return None
    venue_name = str(venue_name).strip()
    if not venue_name:
        return None
    city_value = str(city).strip() if city else None

    row = conn.execute(
        """
        SELECT venue_id
        FROM public.venues
        WHERE venue_name = %s
          AND city IS NOT DISTINCT FROM %s
          AND country IS NULL
        LIMIT 1
        """,
        (venue_name, city_value),
    ).fetchone()
    if row:
        return int(row[0])

    row = conn.execute(
        """
        INSERT INTO public.venues (venue_name, city, country)
        VALUES (%s, %s, NULL)
        RETURNING venue_id
        """,
        (venue_name, city_value),
    ).fetchone()
    inserted["venues"] += 1
    return int(row[0])


def ensure_player(
    conn: psycopg.Connection,
    name: str | None,
    registry_people: dict[str, str],
    player_cache_by_id: dict[str, int],
    player_cache_by_name: dict[str, int],
    inserted: dict[str, int],
) -> int | None:
    if not name:
        return None
    name = str(name).strip()
    if not name:
        return None

    registry_id = registry_people.get(name)
    if registry_id:
        registry_id = str(registry_id).lower()
        if registry_id in player_cache_by_id:
            return player_cache_by_id[registry_id]

        row = conn.execute(
            "SELECT player_id FROM public.players WHERE cricsheet_id = %s",
            (registry_id,),
        ).fetchone()
        if row:
            player_id = int(row[0])
            player_cache_by_id[registry_id] = player_id
            player_cache_by_name[name] = player_id
            return player_id

        canonical_name = (
            ROHIT_CANONICAL_NAME if registry_id == ROHIT_CRICSHEET_ID else name
        )
        display_name = canonical_name

        # Attach the verified Cricsheet ID to an existing manually seeded Rohit row.
        if registry_id == ROHIT_CRICSHEET_ID:
            row = conn.execute(
                """
                UPDATE public.players
                SET cricsheet_id = %s,
                    full_name = %s,
                    display_name = %s
                WHERE player_id = (
                    SELECT player_id
                    FROM public.players
                    WHERE full_name = %s AND cricsheet_id IS NULL
                    ORDER BY player_id
                    LIMIT 1
                )
                RETURNING player_id
                """,
                (registry_id, canonical_name, display_name, canonical_name),
            ).fetchone()
            if row:
                player_id = int(row[0])
                player_cache_by_id[registry_id] = player_id
                player_cache_by_name[name] = player_id
                return player_id

        row = conn.execute(
            """
            INSERT INTO public.players
                (full_name, display_name, cricsheet_id)
            VALUES (%s, %s, %s)
            ON CONFLICT (cricsheet_id)
                WHERE cricsheet_id IS NOT NULL
            DO NOTHING
            RETURNING player_id
            """,
            (canonical_name, display_name, registry_id),
        ).fetchone()
        if row:
            inserted["players"] += 1
            player_id = int(row[0])
        else:
            row = conn.execute(
                "SELECT player_id FROM public.players WHERE cricsheet_id = %s",
                (registry_id,),
            ).fetchone()
            if not row:
                raise RuntimeError(f"Could not create or find Cricsheet player {registry_id}")
            player_id = int(row[0])

        player_cache_by_id[registry_id] = player_id
        player_cache_by_name[name] = player_id
        return player_id

    if name in player_cache_by_name:
        return player_cache_by_name[name]

    # Name-only fallback is deliberately restricted to rows without a registry ID.
    row = conn.execute(
        """
        SELECT player_id
        FROM public.players
        WHERE full_name = %s AND cricsheet_id IS NULL
        ORDER BY player_id
        LIMIT 1
        """,
        (name,),
    ).fetchone()
    if row:
        player_id = int(row[0])
    else:
        row = conn.execute(
            """
            INSERT INTO public.players (full_name, display_name)
            VALUES (%s, %s)
            RETURNING player_id
            """,
            (name, name),
        ).fetchone()
        inserted["players"] += 1
        player_id = int(row[0])

    player_cache_by_name[name] = player_id
    return player_id


def make_result_description(outcome: dict[str, Any]) -> str | None:
    if not outcome:
        return None
    winner = outcome.get("winner")
    result = outcome.get("result")
    margin = outcome.get("by") or {}
    method = outcome.get("method")

    if winner:
        if margin.get("runs") is not None:
            description = f"{winner} won by {margin['runs']} runs"
        elif margin.get("wickets") is not None:
            description = f"{winner} won by {margin['wickets']} wickets"
        elif margin.get("innings") is not None:
            description = f"{winner} won by an innings"
        else:
            description = f"{winner} won"
    elif result:
        description = str(result)
    elif outcome.get("eliminator"):
        description = f"Tie; {outcome['eliminator']} won the eliminator"
    elif outcome.get("bowl_out"):
        description = f"Tie; {outcome['bowl_out']} won the bowl-out"
    else:
        description = None

    if description and method:
        description += f" ({method})"
    return description


def get_player_name_id(
    name: str | None,
    registry_people: dict[str, str],
    player_cache_by_id: dict[str, int],
    player_cache_by_name: dict[str, int],
) -> int | None:
    if not name:
        return None
    registry_id = registry_people.get(name)
    if registry_id and str(registry_id).lower() in player_cache_by_id:
        return player_cache_by_id[str(registry_id).lower()]
    return player_cache_by_name.get(name)


def import_one_match(
    conn: psycopg.Connection,
    path: Path,
    payload: dict[str, Any],
    source_id: int,
    inserted: dict[str, int],
) -> bool:
    info = payload.get("info") or {}
    registry_people = (info.get("registry") or {}).get("people") or {}
    aliases = get_rohit_aliases(info)
    if not aliases or not match_features_player(payload, aliases):
        return False

    source_match_id = path.stem
    existing = conn.execute(
        """
        SELECT match_id
        FROM public.matches
        WHERE source_id = %s AND source_match_id = %s
        """,
        (source_id, source_match_id),
    ).fetchone()
    if existing:
        return False

    teams = [str(team).strip() for team in (info.get("teams") or []) if str(team).strip()]
    if len(teams) != 2 or teams[0] == teams[1]:
        raise ImportDataError(f"Expected two distinct teams; found {teams!r}")

    match_date = get_match_date(info)
    raw_match_type = str(info.get("match_type") or "Other")
    team_type = str(info.get("team_type") or "").lower()
    match_format = normalize_format(raw_match_type, team_type)
    event = info.get("event") or {}
    event_name = str(event.get("name") or "").strip() if isinstance(event, dict) else str(event).strip()
    competition_type = "international" if team_type == "international" else "club"

    player_cache_by_id: dict[str, int] = {}
    player_cache_by_name: dict[str, int] = {}

    # Seed every player named in team sheets, then include delivery-only substitutes/fielders.
    all_player_names: set[str] = set()
    for team_players in (info.get("players") or {}).values():
        all_player_names.update(str(player) for player in (team_players or []) if player)
    for innings in payload.get("innings") or []:
        for over in innings.get("overs") or []:
            for delivery in over.get("deliveries") or []:
                for key in ("batter", "non_striker", "bowler"):
                    if delivery.get(key):
                        all_player_names.add(str(delivery[key]))
                for wicket in delivery.get("wickets") or []:
                    if wicket.get("player_out"):
                        all_player_names.add(str(wicket["player_out"]))
                    for fielder in wicket.get("fielders") or []:
                        if fielder.get("name"):
                            all_player_names.add(str(fielder["name"]))
    for name in (info.get("player_of_match") or []):
        all_player_names.add(str(name))

    for player_name in sorted(all_player_names):
        ensure_player(
            conn,
            player_name,
            registry_people,
            player_cache_by_id,
            player_cache_by_name,
            inserted,
        )

    event_name_for_team = event_name
    team_ids = {
        team_name: ensure_team(
            conn, team_name, team_type, event_name_for_team, inserted
        )
        for team_name in teams
    }
    competition_id = ensure_competition(
        conn, event_name or None, competition_type, inserted
    )
    venue_id = ensure_venue(
        conn, info.get("venue"), info.get("city"), inserted
    )

    outcome = info.get("outcome") or {}
    winner_name = (
        outcome.get("winner")
        or outcome.get("eliminator")
        or outcome.get("bowl_out")
    )
    winner_id = team_ids.get(winner_name) if winner_name else None
    toss = info.get("toss") or {}
    toss_winner_id = team_ids.get(toss.get("winner")) if toss.get("winner") else None
    pom_names = info.get("player_of_match") or []
    player_of_match_id = (
        get_player_name_id(
            str(pom_names[0]),
            registry_people,
            player_cache_by_id,
            player_cache_by_name,
        )
        if pom_names
        else None
    )

    result_value = str(outcome.get("result") or "").lower()
    if result_value == "no result":
        match_status = "no_result"
    elif result_value == "abandoned":
        match_status = "abandoned"
    else:
        match_status = "completed"

    match_row = conn.execute(
        """
        INSERT INTO public.matches (
            source_id, source_match_id, competition_id, season, match_format,
            match_date, venue_id, team_a_id, team_b_id, toss_winner_id,
            toss_decision, winner_id, player_of_match_id,
            result_description, match_status
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING match_id
        """,
        (
            source_id,
            source_match_id,
            competition_id,
            str(info.get("season") or match_date.year),
            match_format,
            match_date,
            venue_id,
            team_ids[teams[0]],
            team_ids[teams[1]],
            toss_winner_id,
            toss.get("decision"),
            winner_id,
            player_of_match_id,
            make_result_description(outcome),
            match_status,
        ),
    ).fetchone()
    match_id = int(match_row[0])
    inserted["matches"] += 1

    innings_list = payload.get("innings") or []
    for innings_index, innings_data in enumerate(innings_list, start=1):
        batting_team_name = str(innings_data.get("team") or "").strip()
        batting_team_id = team_ids.get(batting_team_name)
        if batting_team_name and batting_team_id is None:
            batting_team_id = ensure_team(
                conn, batting_team_name, team_type, event_name_for_team, inserted
            )
            team_ids[batting_team_name] = batting_team_id

        bowling_team_id = None
        for known_team in teams:
            if known_team != batting_team_name:
                bowling_team_id = team_ids.get(known_team)
                break

        target = innings_data.get("target") or {}
        is_super_over = bool(innings_data.get("super_over", False))
        over_data_list = innings_data.get("overs") or []
        delivery_rows: list[tuple[Any, ...]] = []
        innings_player_stats: dict[int, dict[str, Any]] = {}
        batting_order: dict[int, int] = {}
        dismissed_kinds: dict[int, str] = {}
        over_bowling: dict[tuple[int, int], dict[str, int]] = defaultdict(
            lambda: {"legal_balls": 0, "runs_conceded": 0}
        )

        total_runs = 0
        total_extras = 0
        wickets_lost = 0
        legal_balls = 0
        delivery_sequence = 0

        def stat_for(player_id: int) -> dict[str, Any]:
            if player_id not in innings_player_stats:
                innings_player_stats[player_id] = {
                    "batting_position": None,
                    "runs": 0,
                    "balls_faced": 0,
                    "fours": 0,
                    "sixes": 0,
                    "is_not_out": False,
                    "dismissal_kind": None,
                    "balls_bowled": 0,
                    "maidens": 0,
                    "runs_conceded": 0,
                    "wickets": 0,
                    "wides": 0,
                    "no_balls": 0,
                    "catches": 0,
                    "stumpings": 0,
                    "run_outs": 0,
                }
            return innings_player_stats[player_id]

        for over_data in over_data_list:
            over_zero_based = safe_int(over_data.get("over"), 0)
            over_number = over_zero_based + 1
            for delivery_index, delivery in enumerate(over_data.get("deliveries") or [], start=1):
                delivery_sequence += 1
                extras = delivery.get("extras") or {}
                runs = delivery.get("runs") or {}
                batter_runs = safe_int(runs.get("batter", runs.get("batsman", 0)))
                extra_runs = safe_int(runs.get("extras", 0))
                total_delivery_runs = safe_int(runs.get("total", batter_runs + extra_runs))
                is_legal = not (safe_int(extras.get("wides", 0)) > 0 or safe_int(extras.get("noballs", 0)) > 0)
                if is_legal:
                    legal_balls += 1

                total_runs += total_delivery_runs
                total_extras += extra_runs

                batter_name = str(delivery.get("batter") or "")
                non_striker_name = str(delivery.get("non_striker") or "")
                bowler_name = str(delivery.get("bowler") or "")
                batter_id = get_player_name_id(
                    batter_name, registry_people, player_cache_by_id, player_cache_by_name
                )
                non_striker_id = get_player_name_id(
                    non_striker_name, registry_people, player_cache_by_id, player_cache_by_name
                )
                bowler_id = get_player_name_id(
                    bowler_name, registry_people, player_cache_by_id, player_cache_by_name
                )
                if batter_id is None or bowler_id is None:
                    raise ImportDataError(
                        f"Delivery has no resolvable batter/bowler: {batter_name!r}/{bowler_name!r}"
                    )

                batter_stat = stat_for(batter_id)
                if batter_id not in batting_order:
                    batting_order[batter_id] = len(batting_order) + 1
                    batter_stat["batting_position"] = batting_order[batter_id]
                batter_stat["runs"] += batter_runs
                # Official balls-faced figures exclude wides, but include no-balls.
                if safe_int(extras.get("wides", 0)) == 0:
                    batter_stat["balls_faced"] += 1
                if not bool(runs.get("non_boundary", False)):
                    if batter_runs == 4:
                        batter_stat["fours"] += 1
                    elif batter_runs == 6:
                        batter_stat["sixes"] += 1

                bowler_stat = stat_for(bowler_id)
                if is_legal:
                    bowler_stat["balls_bowled"] += 1
                wides = safe_int(extras.get("wides", 0))
                no_balls = safe_int(extras.get("noballs", 0))
                bowler_runs = batter_runs + wides + no_balls
                bowler_stat["runs_conceded"] += bowler_runs
                bowler_stat["wides"] += wides
                bowler_stat["no_balls"] += no_balls
                over_bowling[(bowler_id, over_number)]["legal_balls"] += int(is_legal)
                over_bowling[(bowler_id, over_number)]["runs_conceded"] += bowler_runs

                wicket_list = delivery.get("wickets") or []
                wicket_kind = None
                dismissed_player_id = None
                if wicket_list:
                    first_wicket = wicket_list[0]
                    wicket_kind = first_wicket.get("kind")
                    dismissed_name = first_wicket.get("player_out")
                    dismissed_player_id = get_player_name_id(
                        str(dismissed_name) if dismissed_name else None,
                        registry_people,
                        player_cache_by_id,
                        player_cache_by_name,
                    )

                for wicket in wicket_list:
                    kind = str(wicket.get("kind") or "unknown").lower()
                    out_name = wicket.get("player_out")
                    out_id = get_player_name_id(
                        str(out_name) if out_name else None,
                        registry_people,
                        player_cache_by_id,
                        player_cache_by_name,
                    )
                    if kind != "retired hurt":
                        wickets_lost += 1
                        if out_id is not None:
                            dismissed_kinds[out_id] = kind
                            stat_for(out_id)["dismissal_kind"] = kind
                    if kind in CREDITED_WICKET_KINDS:
                        bowler_stat["wickets"] += 1

                    fielders = [
                        str(fielder.get("name"))
                        for fielder in (wicket.get("fielders") or [])
                        if fielder.get("name")
                    ]
                    if kind == "caught":
                        for fielder_name in fielders:
                            fielder_id = get_player_name_id(
                                fielder_name, registry_people, player_cache_by_id, player_cache_by_name
                            )
                            if fielder_id is not None:
                                stat_for(fielder_id)["catches"] += 1
                    elif kind == "caught and bowled":
                        bowler_stat["catches"] += 1
                    elif kind == "stumped":
                        for fielder_name in fielders:
                            fielder_id = get_player_name_id(
                                fielder_name, registry_people, player_cache_by_id, player_cache_by_name
                            )
                            if fielder_id is not None:
                                stat_for(fielder_id)["stumpings"] += 1
                    elif kind == "run out":
                        for fielder_name in fielders:
                            fielder_id = get_player_name_id(
                                fielder_name, registry_people, player_cache_by_id, player_cache_by_name
                            )
                            if fielder_id is not None:
                                stat_for(fielder_id)["run_outs"] += 1

                extras_type = ",".join(sorted(str(key) for key in extras.keys())) or None
                delivery_rows.append(
                    (
                        delivery_sequence,
                        over_number,
                        delivery_index,
                        batter_id,
                        non_striker_id,
                        bowler_id,
                        batter_runs,
                        extra_runs,
                        total_delivery_runs,
                        is_legal,
                        extras_type,
                        bool(wicket_list),
                        str(wicket_kind) if wicket_kind else None,
                        dismissed_player_id,
                        None,
                    )
                )

        # Apply any penalty runs recorded outside delivery-level extras.
        penalty_runs = innings_data.get("penalty_runs") or {}
        innings_penalties = safe_int(penalty_runs.get("pre", 0)) + safe_int(
            penalty_runs.get("post", 0)
        )
        total_runs += innings_penalties
        total_extras += innings_penalties

        for (bowler_id, _over_no), over_stats in over_bowling.items():
            if (
                over_stats["runs_conceded"] == 0
                and over_stats["legal_balls"] >= safe_int(info.get("balls_per_over"), 6)
            ):
                stat_for(bowler_id)["maidens"] += 1

        for player_id, stats in innings_player_stats.items():
            if stats["batting_position"] is not None:
                stats["is_not_out"] = player_id not in dismissed_kinds

        innings_row = conn.execute(
            """
            INSERT INTO public.innings (
                match_id, innings_number, batting_team_id, bowling_team_id,
                target_runs, total_runs, wickets_lost, legal_balls, extras,
                is_declared, is_super_over
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING innings_id
            """,
            (
                match_id,
                innings_index,
                batting_team_id,
                bowling_team_id,
                safe_int(target.get("runs")) if target.get("runs") is not None else None,
                total_runs,
                wickets_lost,
                legal_balls,
                total_extras,
                bool(innings_data.get("declared", False)),
                is_super_over,
            ),
        ).fetchone()
        innings_id = int(innings_row[0])
        inserted["innings"] += 1

        if delivery_rows:
            with conn.cursor() as cursor:
                cursor.executemany(
                    """
                    INSERT INTO public.deliveries (
                        innings_id, delivery_sequence, over_number,
                        delivery_number_in_over, batter_id, non_striker_id,
                        bowler_id, batter_runs, extra_runs, total_runs,
                        is_legal_delivery, extras_type, is_wicket,
                        wicket_kind, dismissed_player_id, commentary
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                            %s, %s, %s, %s, %s, %s)
                    """,
                    [
                        (innings_id, *row)
                        for row in delivery_rows
                    ],
                )
                inserted["deliveries"] += cursor.rowcount

        stats_rows = []
        for player_id, stats in innings_player_stats.items():
            stats_rows.append(
                (
                    innings_id,
                    player_id,
                    stats["batting_position"],
                    stats["runs"],
                    stats["balls_faced"],
                    stats["fours"],
                    stats["sixes"],
                    stats["is_not_out"],
                    stats["dismissal_kind"],
                    stats["balls_bowled"],
                    stats["maidens"],
                    stats["runs_conceded"],
                    stats["wickets"],
                    stats["wides"],
                    stats["no_balls"],
                    stats["catches"],
                    stats["stumpings"],
                    stats["run_outs"],
                )
            )

        if stats_rows:
            with conn.cursor() as cursor:
                cursor.executemany(
                    """
                    INSERT INTO public.player_innings_stats (
                        innings_id, player_id, batting_position, runs,
                        balls_faced, fours, sixes, is_not_out, dismissal_kind,
                        balls_bowled, maidens, runs_conceded, wickets, wides,
                        no_balls, catches, stumpings, run_outs
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                            %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (innings_id, player_id) DO NOTHING
                    """,
                    stats_rows,
                )
                inserted["player_innings_stats"] += cursor.rowcount

    return True


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Import Cricsheet matches featuring Rohit Sharma into HITMAN 360."
    )
    parser.add_argument(
        "--dataset",
        type=Path,
        default=DEFAULT_DATASET_DIR,
        help=f"Cricsheet JSON directory (default: {DEFAULT_DATASET_DIR})",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Scan and report candidate matches without writing to PostgreSQL.",
    )
    parser.add_argument(
        "--limit-matches",
        type=int,
        default=None,
        help="Import only the first N matching files (useful for a pilot run).",
    )
    args = parser.parse_args()

    if args.limit_matches is not None and args.limit_matches < 1:
        parser.error("--limit-matches must be a positive integer")

    print("\nHITMAN 360 — CRICSHEET HISTORICAL IMPORTER")
    print("=" * 55)
    print(f"Dataset: {args.dataset}")
    print(f"Player : {ROHIT_CANONICAL_NAME} ({ROHIT_CRICSHEET_ID})")

    try:
        matching_files, scanned, unreadable, format_counts = scan_dataset(args.dataset)
    except Exception as exc:
        print(f"DATASET SCAN FAILED: {exc}", file=sys.stderr)
        return 1

    print("\nSCAN RESULTS")
    print("-" * 55)
    print(f"JSON files scanned      : {scanned:,}")
    print(f"Unreadable JSON files   : {unreadable:,}")
    print(f"Matching Rohit matches  : {len(matching_files):,}")
    for fmt, count in sorted(format_counts.items()):
        print(f"  {fmt:<20}: {count:,}")

    if not matching_files:
        print("No matches were found for the verified player registry ID.")
        return 2

    print("Sample matching files:")
    for path in matching_files[:10]:
        print(f"  {path.name}")

    if args.dry_run:
        print("\nDRY RUN COMPLETE — no database records were changed.")
        print("To import a small pilot batch, run: python import_cricsheet.py --limit-matches 5")
        print("To import all matching matches, run: python import_cricsheet.py")
        return 0

    files_to_import = matching_files
    if args.limit_matches is not None:
        files_to_import = matching_files[: args.limit_matches]

    # Render executes this importer during the build, before the API starts.
    # Apply the same schema migrations here so a new database is ready before
    # the first insert. The dry-run path intentionally remains database-free.
    try:
        load_environment()
        from migrate import run_migrations

        applied_migrations = run_migrations()
        print(
            "Database schema ready; migrations applied: "
            + (", ".join(applied_migrations) if applied_migrations else "none")
        )
    except Exception as exc:
        print(
            f"DATABASE MIGRATION FAILED: {type(exc).__name__}: {exc}",
            file=sys.stderr,
        )
        return 1

    inserted = {
        "players": 0,
        "teams": 0,
        "competitions": 0,
        "venues": 0,
        "matches": 0,
        "innings": 0,
        "deliveries": 0,
        "player_innings_stats": 0,
    }
    skipped_existing = 0
    errors: list[str] = []
    run_id: int | None = None

    try:
        with get_connection() as conn:
            source_id = ensure_source(conn)
            run_row = conn.execute(
                """
                INSERT INTO public.ingestion_runs (
                    source_id, data_domain, run_status, records_read,
                    records_inserted, records_updated
                )
                VALUES (%s, %s, 'running', 0, 0, 0)
                RETURNING ingestion_id
                """,
                (source_id, "rohit_sharma_cricsheet_matches"),
            ).fetchone()
            run_id = int(run_row[0])
            conn.commit()

            print(f"\nImporting {len(files_to_import):,} matching files...")
            for index, path in enumerate(files_to_import, start=1):
                try:
                    payload = load_json(path)
                    with conn.transaction():
                        was_imported = import_one_match(
                            conn, path, payload, source_id, inserted
                        )
                        if not was_imported:
                            skipped_existing += 1
                except Exception as exc:
                    message = f"{path.name}: {type(exc).__name__}: {exc}"
                    errors.append(message)
                    with ERROR_LOG.open("a", encoding="utf-8") as handle:
                        handle.write(f"{datetime.now(timezone.utc).isoformat()}  {message}\n")

                if index % 25 == 0 or index == len(files_to_import):
                    inserted_total = sum(inserted.values())
                    print(
                        f"Processed {index:,}/{len(files_to_import):,} | "
                        f"new matches: {inserted['matches']:,} | "
                        f"inserted rows: {inserted_total:,} | "
                        f"skipped: {skipped_existing:,} | errors: {len(errors):,}"
                    )
                    conn.execute(
                        """
                        UPDATE public.ingestion_runs
                        SET records_read = %s,
                            records_inserted = %s,
                            records_updated = 0
                        WHERE ingestion_id = %s
                        """,
                        (index, inserted_total, run_id),
                    )
                    conn.commit()

            inserted_total = sum(inserted.values())
            final_status = "completed" if not errors else "failed"
            error_text = "\n".join(errors[:30]) if errors else None
            conn.execute(
                """
                UPDATE public.ingestion_runs
                SET completed_at = NOW(),
                    run_status = %s,
                    records_read = %s,
                    records_inserted = %s,
                    records_updated = 0,
                    error_message = %s
                WHERE ingestion_id = %s
                """,
                (final_status, len(files_to_import), inserted_total, error_text, run_id),
            )
            conn.commit()

    except Exception as exc:
        print(f"\nDATABASE IMPORT FAILED: {type(exc).__name__}: {exc}", file=sys.stderr)
        if run_id is not None:
            try:
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE public.ingestion_runs
                        SET completed_at = NOW(), run_status = 'failed', error_message = %s
                        WHERE ingestion_id = %s
                        """,
                        (str(exc)[:5000], run_id),
                    )
                    conn.commit()
            except Exception:
                pass
        return 1

    summary = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "player": ROHIT_CANONICAL_NAME,
        "cricsheet_registry_id": ROHIT_CRICSHEET_ID,
        "dataset_directory": str(args.dataset),
        "json_files_scanned": scanned,
        "matching_files_found": len(matching_files),
        "matching_files_selected": len(files_to_import),
        "skipped_existing_matches": skipped_existing,
        "errors": errors,
        "inserted": inserted,
        "inserted_rows_total": sum(inserted.values()),
        "ingestion_id": run_id,
        "data_source": SOURCE_NAME,
        "license": "Open Data Commons Attribution License (ODC-BY 1.0)",
    }
    SUMMARY_FILE.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print("\nIMPORT SUMMARY")
    print("=" * 55)
    print(f"Ingestion ID             : {run_id}")
    print(f"New matches              : {inserted['matches']:,}")
    print(f"New innings              : {inserted['innings']:,}")
    print(f"New deliveries           : {inserted['deliveries']:,}")
    print(f"New player-stat rows     : {inserted['player_innings_stats']:,}")
    print(f"New players              : {inserted['players']:,}")
    print(f"New teams                : {inserted['teams']:,}")
    print(f"New competitions         : {inserted['competitions']:,}")
    print(f"New venues               : {inserted['venues']:,}")
    print(f"Skipped existing matches : {skipped_existing:,}")
    print(f"Errors                   : {len(errors):,}")
    print(f"Summary file             : {SUMMARY_FILE}")
    if errors:
        print(f"Error log                : {ERROR_LOG}")
        print("Import finished with errors. Review the error log before relying on totals.")
        return 3

    print("Import completed successfully.")
    print("Attribution: Data from Cricsheet.org; licensed under ODC-BY 1.0.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
