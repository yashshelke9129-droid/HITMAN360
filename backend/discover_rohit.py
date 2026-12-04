#!/usr/bin/env python3
"""Discover Rohit Sharma's Cricsheet registry ID(s) without importing data.

This read-only scanner examines Cricsheet men's JSON files and reports exact
registry-name candidates plus how often those IDs occur in the archive.
It does not modify PostgreSQL or any source JSON files.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

# Strong aliases commonly used in cricket scorecards. "R Sharma" is marked
# as a weaker candidate because an initial plus surname is not globally unique.
STRONG_ALIASES = {
    "rohit sharma",
    "rg sharma",
    "r g sharma",
    "r.g. sharma",
}
WEAK_ALIASES = {"r sharma", "r. sharma"}


def normalize_name(value: str) -> str:
    value = value.casefold().replace(".", " ")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return " ".join(value.split())


def iter_deliveries(data: dict[str, Any]):
    for innings in data.get("innings", []) or []:
        for over in innings.get("overs", []) or []:
            for delivery in over.get("deliveries", []) or []:
                yield delivery


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Find likely Rohit Sharma Cricsheet registry identifiers."
    )
    parser.add_argument(
        "--data-dir",
        default=None,
        help="Cricsheet JSON directory (defaults to ../datasets/cricsheet).",
    )
    parser.add_argument(
        "--output",
        default="rohit_registry_candidates.json",
        help="Report filename (written beside this script by default).",
    )
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    data_dir = (
        Path(args.data_dir).expanduser().resolve()
        if args.data_dir
        else (script_dir.parent / "datasets" / "cricsheet").resolve()
    )

    if not data_dir.exists() or not data_dir.is_dir():
        print(f"ERROR: Cricsheet directory not found: {data_dir}", file=sys.stderr)
        return 2

    files = sorted(data_dir.rglob("*.json"))
    if not files:
        print(f"ERROR: No JSON files found in: {data_dir}", file=sys.stderr)
        return 2

    # Per registry ID, aggregate exact registry aliases and evidence counts.
    candidates: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "registry_id": "",
            "registry_names": set(),
            "strong_aliases": set(),
            "weak_aliases": set(),
            "match_files": set(),
            "team_sheet_matches": set(),
            "batter_deliveries": 0,
            "non_striker_deliveries": 0,
            "bowler_deliveries": 0,
            "dismissed_player_occurrences": 0,
            "sample_files": [],
        }
    )
    suspicious_names: dict[str, set[str]] = defaultdict(set)
    unreadable = 0

    for index, file_path in enumerate(files, start=1):
        try:
            with file_path.open("r", encoding="utf-8") as handle:
                data = json.load(handle)
        except (OSError, json.JSONDecodeError, UnicodeDecodeError):
            unreadable += 1
            continue

        info = data.get("info") or {}
        registry_people = ((info.get("registry") or {}).get("people") or {})
        id_by_normalized_name: dict[str, str] = {}

        for display_name, registry_id in registry_people.items():
            if not isinstance(display_name, str) or not isinstance(registry_id, str):
                continue
            normalized = normalize_name(display_name)
            id_by_normalized_name[normalized] = registry_id
            if "sharma" in normalized or "rohit" in normalized:
                suspicious_names[normalized].add(display_name)

            if normalized in STRONG_ALIASES or normalized in WEAK_ALIASES:
                item = candidates[registry_id]
                item["registry_id"] = registry_id
                item["registry_names"].add(display_name)
                if normalized in STRONG_ALIASES:
                    item["strong_aliases"].add(display_name)
                else:
                    item["weak_aliases"].add(display_name)
                item["match_files"].add(str(file_path))
                if len(item["sample_files"]) < 5:
                    item["sample_files"].append(file_path.name)

        # Check squad lists as independent evidence for the aliases.
        for team_name, squad in (info.get("players") or {}).items():
            if not isinstance(squad, list):
                continue
            for player_name in squad:
                if not isinstance(player_name, str):
                    continue
                normalized = normalize_name(player_name)
                if normalized in STRONG_ALIASES or normalized in WEAK_ALIASES:
                    registry_id = id_by_normalized_name.get(normalized)
                    if registry_id:
                        candidates[registry_id]["team_sheet_matches"].add(str(file_path))

        # Count actual delivery involvement for candidate IDs, resolving names
        # through this match's registry mapping.
        for delivery in iter_deliveries(data):
            for field, counter in (
                ("batter", "batter_deliveries"),
                ("non_striker", "non_striker_deliveries"),
                ("bowler", "bowler_deliveries"),
            ):
                person_name = delivery.get(field)
                if isinstance(person_name, str):
                    registry_id = id_by_normalized_name.get(normalize_name(person_name))
                    if registry_id in candidates:
                        candidates[registry_id][counter] += 1

            for wicket in delivery.get("wickets", []) or []:
                person_name = wicket.get("player_out") if isinstance(wicket, dict) else None
                if isinstance(person_name, str):
                    registry_id = id_by_normalized_name.get(normalize_name(person_name))
                    if registry_id in candidates:
                        candidates[registry_id]["dismissed_player_occurrences"] += 1

        if index % 2500 == 0:
            print(f"Scanned {index:,} / {len(files):,} JSON files...")

    report_candidates = []
    for registry_id, item in candidates.items():
        report_candidates.append(
            {
                "registry_id": registry_id,
                "registry_names": sorted(item["registry_names"]),
                "strong_aliases": sorted(item["strong_aliases"]),
                "weak_aliases": sorted(item["weak_aliases"]),
                "match_file_count": len(item["match_files"]),
                "team_sheet_match_count": len(item["team_sheet_matches"]),
                "batter_deliveries": item["batter_deliveries"],
                "non_striker_deliveries": item["non_striker_deliveries"],
                "bowler_deliveries": item["bowler_deliveries"],
                "dismissed_player_occurrences": item["dismissed_player_occurrences"],
                "sample_files": item["sample_files"],
            }
        )

    report_candidates.sort(
        key=lambda item: (
            bool(item["strong_aliases"]),
            item["match_file_count"],
            item["batter_deliveries"],
        ),
        reverse=True,
    )

    report = {
        "dataset_directory": str(data_dir),
        "json_files_found": len(files),
        "unreadable_files": unreadable,
        "candidate_count": len(report_candidates),
        "candidates": report_candidates,
        "other_names_containing_rohit_or_sharma": {
            name: sorted(values) for name, values in sorted(suspicious_names.items())
        },
        "note": (
            "Do not import until the registry ID is confirmed. Prefer a candidate "
            "with strong_aliases and substantial batter/team-sheet evidence. "
            "A weak-only R Sharma match is ambiguous."
        ),
    }

    output_path = Path(args.output)
    if not output_path.is_absolute():
        output_path = script_dir / output_path
    output_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print("\nCRICSHEET ROHIT SHARMA REGISTRY DISCOVERY")
    print("=" * 48)
    print(f"Dataset files scanned : {len(files):,}")
    print(f"Unreadable JSON files : {unreadable:,}")
    print(f"Candidate IDs found   : {len(report_candidates):,}")
    print(f"Report saved to       : {output_path}")

    if not report_candidates:
        print("\nNo exact aliases were found. Review the names in the JSON report.")
        return 1

    for number, item in enumerate(report_candidates, start=1):
        print(f"\nCandidate {number}")
        print(f"  Registry ID        : {item['registry_id']}")
        print(f"  Registry names     : {', '.join(item['registry_names'])}")
        print(f"  Strong aliases     : {', '.join(item['strong_aliases']) or 'None'}")
        print(f"  Weak aliases       : {', '.join(item['weak_aliases']) or 'None'}")
        print(f"  Match files        : {item['match_file_count']:,}")
        print(f"  Team-sheet matches : {item['team_sheet_match_count']:,}")
        print(f"  Batter deliveries  : {item['batter_deliveries']:,}")
        print(f"  Non-striker balls  : {item['non_striker_deliveries']:,}")
        print(f"  Bowler deliveries  : {item['bowler_deliveries']:,}")
        print(f"  Dismissals         : {item['dismissed_player_occurrences']:,}")
        print(f"  Sample files       : {', '.join(item['sample_files'])}")

    print("\nDo not guess from the name alone. Send the candidate output for verification.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
