from analytics_math import build_performance_report, summarize_innings


def test_empty_summary_is_safe():
    result = summarize_innings([])
    assert result["innings"] == 0
    assert result["total_runs"] == 0
    assert result["mean_score"] is None
    assert result["batting_average"] is None
    assert result["score_distribution"]["100+"] == 0


def test_not_outs_are_excluded_from_batting_average_denominator():
    rows = [
        {"runs": 40, "balls_faced": 30, "is_not_out": False, "fours": 4, "sixes": 1},
        {"runs": 60, "balls_faced": 35, "is_not_out": True, "fours": 5, "sixes": 2},
    ]
    result = summarize_innings(rows)
    assert result["total_runs"] == 100
    assert result["dismissals"] == 1
    assert result["not_outs"] == 1
    assert result["batting_average"] == 100.0
    assert result["strike_rate"] == round(100 * 100 / 65, 2)


def test_distribution_and_dispersion_are_consistent():
    rows = [{"runs": score, "balls_faced": 10, "is_not_out": False} for score in [0, 10, 20, 50, 100]]
    result = summarize_innings(rows)
    assert result["score_distribution"] == {
        "0–9": 1, "10–24": 2, "25–49": 0, "50–99": 1, "100+": 1
    }
    assert result["mean_score"] == 36.0
    assert result["median_score"] == 20.0
    assert result["q1_score"] == 10.0
    assert result["q3_score"] == 50.0
    assert result["score_iqr"] == 40.0


def test_performance_report_groups_formats_and_sorts_chronologically():
    rows = [
        {"match_id": 2, "match_date": "2024-02-01", "innings_number": 1, "match_format": "ODI", "runs": 70},
        {"match_id": 1, "match_date": "2024-01-01", "innings_number": 1, "match_format": "Test", "runs": 30},
    ]
    result = build_performance_report(rows)
    assert [point["match_id"] for point in result["rolling_10"]] == [1, 2]
    assert [item["match_format"] for item in result["by_format"]] == ["ODI", "Test"]
    assert result["recent_10_mean"] == 50.0
    assert "not a prediction" in result["source_note"]
