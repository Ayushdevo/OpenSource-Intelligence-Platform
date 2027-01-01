"""Tests for src.validation."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from src.validation import clean_repository_dataframe, load_and_clean_csv, validate_schema


def test_validate_schema_raises_on_missing_columns() -> None:
    with pytest.raises(ValueError, match="missing required column"):
        validate_schema(pd.DataFrame({"repo_name": ["org/a"]}))


def test_clean_repository_dataframe_handles_noise_and_duplicates() -> None:
    raw = pd.DataFrame(
        [
            {
                "repo_name": "  org/alpha ",
                "description": None,
                "language": "   ",
                "stars": "100",
                "forks": -5,
                "watchers": "bad",
                "open_issues": None,
                "size_kb": 10,
                "created_at": "2024-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
            },
            {
                "repo_name": "ORG/ALPHA",
                "description": "Updated",
                "language": "Python",
                "stars": 500,
                "forks": 20,
                "watchers": 500,
                "open_issues": 5,
                "size_kb": 20,
                "created_at": "2024-01-01T00:00:00Z",
                "updated_at": "2026-06-01T00:00:00Z",
            },
            {
                "repo_name": "   ",
                "description": "invalid row",
                "language": "Go",
                "stars": 1,
                "forks": 0,
                "watchers": 1,
                "open_issues": 0,
                "size_kb": 1,
                "created_at": "not-a-date",
                "updated_at": "2026-01-01T00:00:00Z",
            },
        ]
    )
    cleaned, report = clean_repository_dataframe(raw)
    assert len(cleaned) == 1
    assert cleaned.iloc[0]["repo_name"] == "ORG/ALPHA"
    assert cleaned.iloc[0]["stars"] == 500
    assert report.dropped_invalid_name == 1
    assert report.duplicates_removed == 1
    assert report.missing_descriptions_filled == 1
    assert report.missing_languages_filled == 1
    assert report.coerced_numeric_cells == 1
    assert report.clamped_negative_cells == 1


def test_clean_repository_dataframe_coerces_nonfinite_numbers() -> None:
    raw = pd.DataFrame(
        [
            {
                "repo_name": "org/inf",
                "description": "edge case",
                "language": "Python",
                "stars": float("inf"),
                "forks": float("-inf"),
                "watchers": 10,
                "open_issues": 0,
                "size_kb": 100,
                "created_at": "2024-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
            }
        ]
    )
    cleaned, report = clean_repository_dataframe(raw)
    assert cleaned.iloc[0]["stars"] == 0
    assert cleaned.iloc[0]["forks"] == 0
    assert report.coerced_numeric_cells == 2


def test_load_and_clean_csv_missing_file(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_and_clean_csv(tmp_path / "nope.csv")
