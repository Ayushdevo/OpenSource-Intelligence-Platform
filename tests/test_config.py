"""Tests for src.config."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from src.config import (
    DEFAULT_REPOSITORIES,
    build_github_headers,
    deduplicate_repositories,
    get_github_token,
    load_repositories_from_file,
    validate_repo_slug,
)


def test_default_repositories_are_valid_and_unique() -> None:
    deduped = deduplicate_repositories(DEFAULT_REPOSITORIES)
    assert len(deduped) == len(DEFAULT_REPOSITORIES)
    assert len(deduped) >= 10


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("openai/openai-cookbook", "openai/openai-cookbook"),
        ("  org/repo.py  ", "org/repo.py"),
        ("org/repo.git", "org/repo"),
    ],
)
def test_validate_repo_slug_valid(raw: str, expected: str) -> None:
    assert validate_repo_slug(raw) == expected


@pytest.mark.parametrize(
    "invalid",
    ["", "   ", "noslash", "a/b/c", "../secret", "org/..", "org/repo with spaces"],
)
def test_validate_repo_slug_invalid(invalid: str) -> None:
    with pytest.raises(ValueError):
        validate_repo_slug(invalid)


def test_deduplicate_repositories_case_insensitive() -> None:
    assert deduplicate_repositories(["Org/Repo", "org/repo", "Other/Lib"]) == [
        "Org/Repo",
        "Other/Lib",
    ]


def test_load_repositories_from_txt(tmp_path: Path) -> None:
    f = tmp_path / "repos.txt"
    f.write_text("# comment\n\norg/one\norg/ONE\norg/two\n", encoding="utf-8")
    assert load_repositories_from_file(f) == ["org/one", "org/two"]


def test_load_repositories_from_json(tmp_path: Path) -> None:
    f = tmp_path / "repos.json"
    f.write_text(json.dumps(["org/alpha", "org/beta"]), encoding="utf-8")
    assert load_repositories_from_file(f) == ["org/alpha", "org/beta"]


def test_load_repositories_from_json_rejects_bad_shape(tmp_path: Path) -> None:
    f = tmp_path / "repos.json"
    f.write_text(json.dumps({"repos": ["org/alpha"]}), encoding="utf-8")
    with pytest.raises(ValueError):
        load_repositories_from_file(f)


def test_load_repositories_from_csv(tmp_path: Path) -> None:
    f = tmp_path / "repos.csv"
    f.write_text("repo_name,stars\norg/a,10\norg/b,20\n", encoding="utf-8")
    assert load_repositories_from_file(f) == ["org/a", "org/b"]


def test_load_repositories_missing_file(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_repositories_from_file(tmp_path / "missing.txt")


def test_build_github_headers_omits_empty_token() -> None:
    headers_no_token = build_github_headers(None)
    assert "Authorization" not in headers_no_token
    headers_blank = build_github_headers("   ")
    assert "Authorization" not in headers_blank
    headers_with_token = build_github_headers("ghp_example123")
    assert headers_with_token["Authorization"] == "Bearer ghp_example123"


def test_get_github_token_trims_and_ignores_blank(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GITHUB_TOKEN", "  secret  ")
    assert get_github_token(load_env=False) == "secret"
    monkeypatch.setenv("GITHUB_TOKEN", "   ")
    assert get_github_token(load_env=False) is None
    monkeypatch.delenv("GITHUB_TOKEN", raising=False)
    assert get_github_token(load_env=False) is None
