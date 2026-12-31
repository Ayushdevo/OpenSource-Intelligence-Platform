"""Configuration, defaults, and repository registry helpers."""

from __future__ import annotations

import csv
import json
import os
import re
from pathlib import Path
from typing import Iterable, List, Optional

from dotenv import load_dotenv

DEFAULT_RAW_DATA_PATH = Path("data/raw/github_ai_repos.csv")
DEFAULT_PROCESSED_DATA_PATH = Path("data/processed/github_ai_repos_enriched.csv")
DEFAULT_OUTPUT_DIR = Path("outputs")

GITHUB_API_BASE_URL = "https://api.github.com"
GITHUB_API_VERSION = "2022-11-28"
USER_AGENT = "OpenSource-Intelligence-Platform/0.2.0"

DEFAULT_TIMEOUT_SECONDS = 15
DEFAULT_MAX_RETRIES = 3

DEFAULT_REPOSITORIES: List[str] = [
    "langchain-ai/langchain",
    "crewAIInc/crewAI",
    "microsoft/autogen",
    "openai/openai-cookbook",
    "run-llama/llama_index",
    "deepset-ai/haystack",
    "huggingface/transformers",
    "langflow-ai/langflow",
    "chainlit/chainlit",
    "mem0ai/mem0",
]

_REPO_SLUG_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")


def validate_repo_slug(slug: str) -> str:
    """Validate and normalize a GitHub ``owner/name`` repository slug."""
    if not isinstance(slug, str):
        raise ValueError(f"Repository slug must be a string, got {type(slug).__name__}")

    cleaned = slug.strip()
    if cleaned.endswith(".git"):
        cleaned = cleaned[:-4]

    if not cleaned or not _REPO_SLUG_RE.match(cleaned):
        raise ValueError(f"Invalid repository slug: {slug!r} (expected 'owner/name')")

    owner, name = cleaned.split("/", 1)
    if owner in {".", ".."} or name in {".", ".."} or ".." in owner or ".." in name:
        raise ValueError(f"Invalid repository slug path segment: {slug!r}")

    return cleaned


def deduplicate_repositories(repos: Iterable[str]) -> List[str]:
    """Validate and deduplicate repository slugs case-insensitively."""
    seen = set()
    result: List[str] = []
    for raw in repos:
        slug = validate_repo_slug(raw)
        key = slug.lower()
        if key not in seen:
            seen.add(key)
            result.append(slug)
    return result


def load_repositories_from_file(path: str | Path) -> List[str]:
    """Load repository slugs from a ``.txt``, ``.json``, or ``.csv`` file."""
    file_path = Path(path)
    if not file_path.exists():
        raise FileNotFoundError(f"Repository list file not found: {file_path}")

    suffix = file_path.suffix.lower()
    entries: List[str] = []

    if suffix == ".json":
        payload = json.loads(file_path.read_text(encoding="utf-8"))
        if not isinstance(payload, list) or not all(isinstance(item, str) for item in payload):
            raise ValueError("JSON repository file must contain a list of 'owner/name' strings")
        entries = payload
    elif suffix == ".csv":
        with file_path.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            if not reader.fieldnames:
                raise ValueError(f"CSV repository file is empty: {file_path}")
            column = "repo_name" if "repo_name" in reader.fieldnames else reader.fieldnames[0]
            for row in reader:
                value = (row.get(column) or "").strip()
                if value:
                    entries.append(value)
    else:
        for line in file_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            entries.append(stripped)

    return deduplicate_repositories(entries)


def get_github_token(env_var: str = "GITHUB_TOKEN", load_env: bool = True) -> Optional[str]:
    """Return the configured GitHub token, or ``None`` if unset or blank."""
    if load_env:
        load_dotenv()
    token = os.getenv(env_var)
    if not token:
        return None
    stripped = token.strip()
    return stripped or None


def build_github_headers(token: Optional[str] = None) -> dict[str, str]:
    """Build standard GitHub REST API headers without sending empty auth tokens."""
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": USER_AGENT,
    }
    cleaned = token.strip() if isinstance(token, str) else ""
    if cleaned:
        headers["Authorization"] = f"Bearer {cleaned}"
    return headers
