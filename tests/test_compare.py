"""Tests for src.compare."""

from __future__ import annotations

import pandas as pd

from src.compare import compare_snapshots, format_comparison_markdown


def test_compare_snapshots_detects_deltas_added_and_removed(sample_repos_df: pd.DataFrame) -> None:
    current = sample_repos_df.copy()
    # Bump alpha stars/forks, drop gamma, add delta
    current.loc[current["repo_name"] == "org/alpha", "stars"] = 12000
    current.loc[current["repo_name"] == "org/alpha", "forks"] = 2500
    current = current[current["repo_name"] != "org/gamma"].copy()
    current = pd.concat(
        [
            current,
            pd.DataFrame(
                [
                    {
                        "repo_name": "org/delta",
                        "description": "New entrant",
                        "language": "Go",
                        "stars": 300,
                        "forks": 30,
                        "watchers": 300,
                        "open_issues": 5,
                        "size_kb": 128,
                        "created_at": "2026-01-01T00:00:00Z",
                        "updated_at": "2026-06-27T00:00:00Z",
                    }
                ]
            ),
        ],
        ignore_index=True,
    )

    deltas, summary = compare_snapshots(sample_repos_df, current)
    assert summary["common_repositories"] == 2
    assert summary["total_stars_delta"] == 2000
    assert summary["total_forks_delta"] == 500
    assert summary["top_gainer"] == "org/alpha"
    assert summary["added_repos"] == ["org/delta"]
    assert summary["removed_repos"] == ["org/gamma"]

    alpha_row = deltas.loc[deltas["repo_name"] == "org/alpha"].iloc[0]
    assert int(alpha_row["stars_delta"]) == 2000
    assert float(alpha_row["stars_pct_change"]) == 20.0

    md = format_comparison_markdown(deltas, summary)
    assert "| org/alpha |" in md
    assert "**Added**: org/delta" in md
    assert "**Removed**: org/gamma" in md


def test_compare_snapshots_no_overlap(sample_repos_df: pd.DataFrame) -> None:
    other = sample_repos_df.copy()
    other["repo_name"] = ["x/1", "x/2", "x/3"]
    deltas, summary = compare_snapshots(sample_repos_df, other)
    assert deltas.empty
    assert summary["common_repositories"] == 0
    assert summary["top_gainer"] is None
    assert "No overlapping repositories" in format_comparison_markdown(deltas, summary)
