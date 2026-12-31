"""Shared pytest fixtures for OpenSource Intelligence Platform tests."""

from __future__ import annotations

from datetime import datetime, timezone

import pandas as pd
import pytest


@pytest.fixture
def sample_repos_df() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "repo_name": "org/alpha",
                "description": "Fast agent framework",
                "language": "Python",
                "stars": 10000,
                "forks": 2000,
                "watchers": 10000,
                "open_issues": 100,
                "size_kb": 2048,
                "created_at": "2024-01-01T00:00:00Z",
                "updated_at": "2026-06-27T00:00:00Z",
            },
            {
                "repo_name": "org/beta",
                "description": "TypeScript SDK for LLM apps",
                "language": "TypeScript",
                "stars": 5000,
                "forks": 500,
                "watchers": 5000,
                "open_issues": 250,
                "size_kb": 1024,
                "created_at": "2025-01-01T00:00:00Z",
                "updated_at": "2026-06-20T00:00:00Z",
            },
            {
                "repo_name": "org/gamma",
                "description": "Evaluation toolkit",
                "language": "Python",
                "stars": 1000,
                "forks": 50,
                "watchers": 1000,
                "open_issues": 10,
                "size_kb": 512,
                "created_at": "2025-06-27T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
            },
        ]
    )


@pytest.fixture
def reference_utc() -> datetime:
    return datetime(2026, 6, 27, 0, 0, 0, tzinfo=timezone.utc)
