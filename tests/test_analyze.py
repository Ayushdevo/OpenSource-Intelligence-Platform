"""Tests for src.analyze."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
import json

import pandas as pd
import pytest

from src.analyze import (
    compute_summary_stats,
    enrich_repository_metrics,
    export_summary_json,
    filter_repositories,
    language_distribution,
    top_repositories,
)


def test_enrich_repository_metrics_computes_expected_columns(
    sample_repos_df: pd.DataFrame, reference_utc: datetime
) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    expected_cols = {
        "size_mb",
        "fork_to_star_ratio",
        "issues_per_1k_stars",
        "age_days",
        "days_since_update",
        "stars_per_day",
        "health_score",
    }
    assert expected_cols.issubset(enriched.columns)

    alpha = enriched.loc[enriched["repo_name"] == "org/alpha"].iloc[0]
    assert alpha["size_mb"] == 2.0
    assert alpha["fork_to_star_ratio"] == 0.2
    assert alpha["issues_per_1k_stars"] == 10.0
    assert alpha["days_since_update"] == 0.0
    assert 0.0 <= alpha["health_score"] <= 100.0


def test_enrich_repository_metrics_handles_zero_stars(reference_utc: datetime) -> None:
    df = pd.DataFrame(
        [
            {
                "repo_name": "org/zero",
                "description": "",
                "language": "Rust",
                "stars": 0,
                "forks": 0,
                "watchers": 0,
                "open_issues": 0,
                "size_kb": 0,
                "created_at": "2026-06-27T00:00:00Z",
                "updated_at": "2026-06-27T00:00:00Z",
            }
        ]
    )
    enriched = enrich_repository_metrics(df, as_of=reference_utc)
    assert enriched.iloc[0]["fork_to_star_ratio"] == 0.0
    assert enriched.iloc[0]["issues_per_1k_stars"] == 0.0
    assert enriched.iloc[0]["age_days"] == 1.0


def test_filter_repositories(sample_repos_df: pd.DataFrame, reference_utc: datetime) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    assert filter_repositories(enriched, language="python")["repo_name"].tolist() == [
        "org/alpha",
        "org/gamma",
    ]
    assert filter_repositories(enriched, min_stars=5000)["repo_name"].tolist() == [
        "org/alpha",
        "org/beta",
    ]
    assert filter_repositories(enriched, max_days_since_update=10)["repo_name"].tolist() == [
        "org/alpha",
        "org/beta",
    ]
    assert filter_repositories(enriched, search="toolkit")["repo_name"].tolist() == ["org/gamma"]


def test_top_repositories_validation(sample_repos_df: pd.DataFrame) -> None:
    assert top_repositories(sample_repos_df, by="forks", n=2)["repo_name"].tolist() == [
        "org/alpha",
        "org/beta",
    ]
    with pytest.raises(ValueError):
        top_repositories(sample_repos_df, by="nonexistent")
    with pytest.raises(ValueError):
        top_repositories(sample_repos_df, by="stars", n=0)
    with pytest.raises(ValueError):
        top_repositories(sample_repos_df, by="stars", n=True)


def test_cli_rejects_nonpositive_top(capsys) -> None:
    from src.analyze import main

    exit_code = main(["--top", "0"])
    assert exit_code == 1
    assert "--top must be a positive integer" in capsys.readouterr().err


def test_language_distribution_and_summary_stats(
    sample_repos_df: pd.DataFrame, reference_utc: datetime
) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    lang_df = language_distribution(enriched)
    assert lang_df.iloc[0]["language"] == "Python"
    assert int(lang_df.iloc[0]["repo_count"]) == 2
    assert int(lang_df.iloc[0]["total_stars"]) == 11000

    stats = compute_summary_stats(enriched)
    assert stats["total_repositories"] == 3
    assert stats["total_stars"] == 16000
    assert stats["top_by_stars"] == "org/alpha"
    assert stats["languages_count"] == 2


def test_export_summary_json(
    sample_repos_df: pd.DataFrame, reference_utc: datetime, tmp_path: Path
) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    out = export_summary_json(enriched, tmp_path / "summary.json", top_n=2)
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert payload["summary"]["total_repositories"] == 3
    assert len(payload["top_repositories"]) == 2
    assert len(payload["language_distribution"]) == 2
