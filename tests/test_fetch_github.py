"""Tests for src.fetch_github using mocked HTTP responses."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional
from unittest.mock import MagicMock

import pandas as pd
import pytest
import requests

from src.fetch_github import (
    CORE_COLUMNS,
    FetchError,
    RateLimitError,
    fetch_repo_metadata,
    fetch_repositories,
    parse_rate_limit_headers,
    parse_repo_payload,
    save_dataset,
)


def _mock_response(
    status_code: int = 200,
    payload: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    resp.headers = headers or {}
    resp.json.return_value = payload or {}
    return resp


def test_parse_repo_payload_extended_and_defaults() -> None:
    payload = {
        "full_name": "org/demo",
        "description": None,
        "language": None,
        "stargazers_count": 42,
        "forks_count": 5,
        "watchers_count": 42,
        "open_issues_count": 3,
        "size": 100,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
        "pushed_at": "2026-01-02T00:00:00Z",
        "default_branch": "main",
        "license": {"spdx_id": "MIT", "name": "MIT License"},
        "topics": ["ai", "agents"],
        "archived": False,
        "disabled": False,
        "subscribers_count": 9,
    }
    row = parse_repo_payload(payload, include_extended=True)
    assert row["repo_name"] == "org/demo"
    assert row["description"] == ""
    assert row["language"] == "Unknown"
    assert row["license"] == "MIT"
    assert row["topics"] == "ai;agents"
    assert row["subscribers_count"] == 9

    core_row = parse_repo_payload(payload, include_extended=False)
    assert list(core_row.keys()) == CORE_COLUMNS


def test_parse_repo_payload_noassertion_license() -> None:
    row = parse_repo_payload({"full_name": "org/x", "license": {"spdx_id": "NOASSERTION"}})
    assert row["license"] == "Other"


def test_parse_rate_limit_headers() -> None:
    info = parse_rate_limit_headers(
        {"X-RateLimit-Limit": "60", "X-RateLimit-Remaining": "12", "X-RateLimit-Reset": "9999"}
    )
    assert info == {"limit": 60, "remaining": 12, "reset_at": 9999}
    assert parse_rate_limit_headers({"X-RateLimit-Remaining": "bad"})["remaining"] is None


def test_fetch_repo_metadata_retries_on_500_then_succeeds() -> None:
    session = MagicMock()
    session.get.side_effect = [
        _mock_response(503),
        _mock_response(200, {"full_name": "org/demo", "stargazers_count": 10}),
    ]
    sleeps: List[float] = []
    record = fetch_repo_metadata(
        "org/demo",
        session=session,
        max_retries=3,
        backoff_seconds=0.5,
        sleep_fn=sleeps.append,
    )
    assert record["repo_name"] == "org/demo"
    assert record["stars"] == 10
    assert sleeps == [0.5]


def test_fetch_repo_metadata_retries_on_network_error_then_raises() -> None:
    session = MagicMock()
    session.get.side_effect = requests.ConnectionError("boom")
    sleeps: List[float] = []
    with pytest.raises(FetchError, match="network error"):
        fetch_repo_metadata(
            "org/demo",
            session=session,
            max_retries=2,
            backoff_seconds=0.25,
            sleep_fn=sleeps.append,
        )
    assert sleeps == [0.25]


def test_fetch_repo_metadata_raises_rate_limit_error() -> None:
    session = MagicMock()
    session.get.return_value = _mock_response(
        403,
        headers={"X-RateLimit-Remaining": "0", "X-RateLimit-Reset": "1700000000"},
    )
    with pytest.raises(RateLimitError) as exc_info:
        fetch_repo_metadata("org/demo", session=session, max_retries=1)
    assert exc_info.value.reset_at == 1700000000


def test_fetch_repositories_stops_on_rate_limit() -> None:
    session = MagicMock()
    session.get.side_effect = [
        _mock_response(200, {"full_name": "org/one", "stargazers_count": 1}),
        _mock_response(429, headers={"X-RateLimit-Remaining": "0"}),
        _mock_response(200, {"full_name": "org/three", "stargazers_count": 3}),
    ]
    df, errors = fetch_repositories(
        ["org/one", "org/two", "org/three"],
        session=session,
        max_retries=1,
        stop_on_rate_limit=True,
    )
    assert df["repo_name"].tolist() == ["org/one"]
    assert len(errors) == 1
    assert errors[0]["repo"] == "org/two"


def test_fetch_repositories_collects_404_error_and_continues() -> None:
    session = MagicMock()
    session.get.side_effect = [
        _mock_response(404),
        _mock_response(200, {"full_name": "org/two", "stargazers_count": 5}),
    ]
    df, errors = fetch_repositories(["org/missing", "org/two"], session=session, max_retries=1)
    assert df["repo_name"].tolist() == ["org/two"]
    assert errors[0]["status_code"] == 404


def test_save_dataset_append_deduplicates_keeping_newer(tmp_path: Path) -> None:
    out = tmp_path / "repos.csv"
    old_df = pd.DataFrame(
        [
            {"repo_name": "org/alpha", "stars": 100, "updated_at": "2026-01-01T00:00:00Z"},
            {"repo_name": "org/beta", "stars": 50, "updated_at": "2026-01-01T00:00:00Z"},
        ]
    )
    new_df = pd.DataFrame(
        [
            {"repo_name": "Org/Alpha", "stars": 250, "updated_at": "2026-06-01T00:00:00Z"},
            {"repo_name": "org/gamma", "stars": 10, "updated_at": "2026-06-01T00:00:00Z"},
        ]
    )
    save_dataset(old_df, out)
    save_dataset(new_df, out, append=True)

    loaded = pd.read_csv(out)
    assert len(loaded) == 3
    alpha_stars = loaded.loc[loaded["repo_name"].str.lower() == "org/alpha", "stars"].iloc[0]
    assert int(alpha_stars) == 250
