"""Pure statistical utilities used by HITMAN 360's analytics API."""

from __future__ import annotations

from collections import Counter, defaultdict
from math import sqrt
from typing import Any, Iterable, Mapping


def _number(value: Any) -> float:
    try:
        number = float(value or 0)
        return number if number >= 0 else 0.0
    except (TypeError, ValueError):
        return 0.0


def _quantile(sorted_values: list[float], probability: float) -> float | None:
    if not sorted_values:
        return None
    if len(sorted_values) == 1:
        return sorted_values[0]
    position = (len(sorted_values) - 1) * probability
    lower = int(position)
    upper = min(lower + 1, len(sorted_values) - 1)
    fraction = position - lower
    return sorted_values[lower] + (sorted_values[upper] - sorted_values[lower]) * fraction


def summarize_innings(rows: Iterable[Mapping[str, Any]]) -> dict[str, Any]:
    """Summarise innings without treating not-outs as dismissals.

    Score dispersion is population standard deviation because the report describes
    the full observed archive slice, not an inferential sample of a larger population.
    """
    values = list(rows)
    scores = sorted(_number(row.get("runs")) for row in values)
    balls = sum(_number(row.get("balls_faced")) for row in values)
    runs = sum(scores)
    fours = sum(_number(row.get("fours")) for row in values)
    sixes = sum(_number(row.get("sixes")) for row in values)
    not_outs = sum(bool(row.get("is_not_out")) for row in values)
    dismissals = max(0, len(values) - not_outs)

    mean = (runs / len(scores)) if scores else None
    median = _quantile(scores, 0.5)
    q1 = _quantile(scores, 0.25)
    q3 = _quantile(scores, 0.75)
    std_dev = (
        sqrt(sum((score - mean) ** 2 for score in scores) / len(scores))
        if scores and mean is not None
        else None
    )
    cv = (100 * std_dev / mean) if std_dev is not None and mean else None
    boundary_runs = fours * 4 + sixes * 6

    distribution = {
        "0–9": sum(0 <= score <= 9 for score in scores),
        "10–24": sum(10 <= score <= 24 for score in scores),
        "25–49": sum(25 <= score <= 49 for score in scores),
        "50–99": sum(50 <= score <= 99 for score in scores),
        "100+": sum(score >= 100 for score in scores),
    }

    return {
        "innings": len(scores),
        "total_runs": int(runs),
        "mean_score": round(mean, 2) if mean is not None else None,
        "median_score": round(median, 2) if median is not None else None,
        "score_std_dev": round(std_dev, 2) if std_dev is not None else None,
        "q1_score": round(q1, 2) if q1 is not None else None,
        "q3_score": round(q3, 2) if q3 is not None else None,
        "score_iqr": round(q3 - q1, 2) if q1 is not None and q3 is not None else None,
        "coefficient_of_variation_pct": round(cv, 2) if cv is not None else None,
        "dismissals": dismissals,
        "not_outs": not_outs,
        "batting_average": round(runs / dismissals, 2) if dismissals else None,
        "balls_faced": int(balls),
        "strike_rate": round(100 * runs / balls, 2) if balls else None,
        "fours": int(fours),
        "sixes": int(sixes),
        "boundary_runs": int(boundary_runs),
        "boundary_run_share_pct": round(100 * boundary_runs / runs, 2) if runs else None,
        "fifties": sum(50 <= score < 100 for score in scores),
        "centuries": sum(score >= 100 for score in scores),
        "top_score": int(max(scores)) if scores else None,
        "score_distribution": distribution,
    }


def build_performance_report(rows: Iterable[Mapping[str, Any]]) -> dict[str, Any]:
    """Build format, distribution and rolling-form summaries from innings rows."""
    ordered = sorted(
        list(rows),
        key=lambda row: (
            str(row.get("match_date") or ""),
            int(row.get("match_id") or 0),
            int(row.get("innings_number") or 0),
        ),
    )

    overall = summarize_innings(ordered)
    by_format: dict[str, list[Mapping[str, Any]]] = defaultdict(list)
    for row in ordered:
        by_format[str(row.get("match_format") or "Unknown")].append(row)

    format_summary = [
        {"match_format": match_format, **summarize_innings(format_rows)}
        for match_format, format_rows in sorted(by_format.items())
    ]

    rolling: list[dict[str, Any]] = []
    for index, row in enumerate(ordered):
        window = ordered[max(0, index - 9): index + 1]
        rolling_mean = sum(_number(item.get("runs")) for item in window) / len(window)
        match_date = row.get("match_date")
        rolling.append(
            {
                "match_date": match_date.isoformat() if hasattr(match_date, "isoformat") else str(match_date or ""),
                "match_id": int(row.get("match_id") or 0),
                "runs": int(_number(row.get("runs"))),
                "rolling_innings": len(window),
                "rolling_10_mean": round(rolling_mean, 2),
                "match_format": str(row.get("match_format") or "Unknown"),
            }
        )

    return {
        "overall": overall,
        "by_format": format_summary,
        "rolling_10": rolling[-40:],
        "recent_10_mean": rolling[-1]["rolling_10_mean"] if rolling else None,
        "source_note": (
            "Descriptive statistics over the currently imported Cricsheet innings only. "
            "The coefficient of variation is a relative dispersion measure, not a prediction "
            "or a quality score. Career completeness cannot be inferred from this archive."
        ),
    }
