"""Fetch GitHub repository metadata via the REST API with retries and CLI support."""

from __future__ import annotations

import argparse
import logging
import sys
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

import pandas as pd
import requests

from src.config import (
    DEFAULT_MAX_RETRIES,
    DEFAULT_RAW_DATA_PATH,
    DEFAULT_REPOSITORIES,
    DEFAULT_TIMEOUT_SECONDS,
    GITHUB_API_BASE_URL,
    build_github_headers,
    deduplicate_repositories,
    get_github_token,
    load_repositories_from_file,
    validate_repo_slug,
)

logger = logging.getLogger(__name__)

CORE_COLUMNS: List[str] = [
    "repo_name",
    "description",
    "language",
    "stars",
    "forks",
    "watchers",
    "open_issues",
    "size_kb",
    "created_at",
    "updated_at",
]

EXTENDED_COLUMNS: List[str] = [
    "pushed_at",
    "default_branch",
    "license",
    "topics",
    "archived",
    "disabled",
    "subscribers_count",
]


class FetchError(RuntimeError):
    """Raised when fetching repository metadata fails."""

    def __init__(self, repo: str, message: str, status_code: Optional[int] = None) -> None:
        super().__init__(f"{repo}: {message}")
        self.repo = repo
        self.status_code = status_code
        self.message = message


class RateLimitError(FetchError):
    """Raised when the GitHub API rate limit is exhausted."""

    def __init__(
        self,
        repo: str,
        message: str = "GitHub API rate limit exceeded",
        reset_at: Optional[int] = None,
    ) -> None:
        super().__init__(repo=repo, message=message, status_code=403)
        self.reset_at = reset_at


def _safe_int(value: Any, default: int = 0) -> int:
    try:
        return int(value) if value is not None else default
    except (TypeError, ValueError):
        return default


def parse_repo_payload(data: Mapping[str, Any], include_extended: bool = True) -> Dict[str, Any]:
    """Extract normalized repository fields from a GitHub REST API JSON payload."""
    license_info = data.get("license")
    license_name: Optional[str] = None
    if isinstance(license_info, Mapping):
        license_name = license_info.get("spdx_id") or license_info.get("name")
        if license_name == "NOASSERTION":
            license_name = "Other"

    topics_raw = data.get("topics")
    topics_str = ""
    if isinstance(topics_raw, list):
        topics_str = ";".join(str(t).strip() for t in topics_raw if str(t).strip())

    record: Dict[str, Any] = {
        "repo_name": data.get("full_name"),
        "description": data.get("description") or "",
        "language": data.get("language") or "Unknown",
        "stars": _safe_int(data.get("stargazers_count")),
        "forks": _safe_int(data.get("forks_count")),
        "watchers": _safe_int(data.get("watchers_count")),
        "open_issues": _safe_int(data.get("open_issues_count")),
        "size_kb": _safe_int(data.get("size")),
        "created_at": data.get("created_at"),
        "updated_at": data.get("updated_at"),
    }

    if include_extended:
        record.update(
            {
                "pushed_at": data.get("pushed_at"),
                "default_branch": data.get("default_branch") or "",
                "license": license_name or "",
                "topics": topics_str,
                "archived": bool(data.get("archived", False)),
                "disabled": bool(data.get("disabled", False)),
                "subscribers_count": _safe_int(data.get("subscribers_count")),
            }
        )

    return record


def parse_rate_limit_headers(headers: Mapping[str, str]) -> Dict[str, Optional[int]]:
    """Parse rate-limit metadata from GitHub HTTP response headers."""
    remaining_raw = headers.get("X-RateLimit-Remaining")
    reset_raw = headers.get("X-RateLimit-Reset")
    limit_raw = headers.get("X-RateLimit-Limit")

    def _to_opt_int(val: Optional[str]) -> Optional[int]:
        if val is None:
            return None
        try:
            return int(val)
        except ValueError:
            return None

    return {
        "limit": _to_opt_int(limit_raw),
        "remaining": _to_opt_int(remaining_raw),
        "reset_at": _to_opt_int(reset_raw),
    }


def fetch_repo_metadata(
    repo: str,
    session: Optional[requests.Session] = None,
    headers: Optional[Mapping[str, str]] = None,
    timeout: int = DEFAULT_TIMEOUT_SECONDS,
    max_retries: int = DEFAULT_MAX_RETRIES,
    backoff_seconds: float = 1.0,
    sleep_fn: Callable[[float], None] = time.sleep,
    include_extended: bool = True,
    api_base_url: str = GITHUB_API_BASE_URL,
) -> Dict[str, Any]:
    """Fetch and parse metadata for a single GitHub repository with retry support."""
    slug = validate_repo_slug(repo)
    url = f"{api_base_url.rstrip('/')}/repos/{slug}"
    client = session or requests.Session()
    req_headers = dict(headers) if headers is not None else build_github_headers()

    last_error: Optional[Exception] = None
    attempts = max(1, max_retries)

    for attempt in range(1, attempts + 1):
        try:
            response = client.get(url, headers=req_headers, timeout=timeout)
        except requests.RequestException as exc:
            last_error = FetchError(slug, f"network error: {exc}")
            if attempt < attempts:
                delay = backoff_seconds * (2 ** (attempt - 1))
                logger.warning("Transient network error for %s (attempt %d/%d), retrying in %.1fs", slug, attempt, attempts, delay)
                sleep_fn(delay)
                continue
            raise last_error from exc

        rate_info = parse_rate_limit_headers(response.headers)
        if response.status_code == 200:
            if rate_info["remaining"] is not None and rate_info["remaining"] <= 5:
                logger.warning("GitHub API rate limit low: %d requests remaining", rate_info["remaining"])
            return parse_repo_payload(response.json(), include_extended=include_extended)

        if response.status_code == 429 or (
            response.status_code == 403 and rate_info["remaining"] == 0
        ):
            raise RateLimitError(
                slug,
                message=f"rate limit exhausted (reset_at={rate_info['reset_at']})",
                reset_at=rate_info["reset_at"],
            )

        if 500 <= response.status_code < 600:
            last_error = FetchError(slug, f"server error HTTP {response.status_code}", status_code=response.status_code)
            if attempt < attempts:
                delay = backoff_seconds * (2 ** (attempt - 1))
                logger.warning("Server error %d for %s (attempt %d/%d), retrying in %.1fs", response.status_code, slug, attempt, attempts, delay)
                sleep_fn(delay)
                continue
            raise last_error

        raise FetchError(slug, f"HTTP {response.status_code}", status_code=response.status_code)

    raise last_error or FetchError(slug, "unknown fetch failure")


def fetch_repositories(
    repos: Sequence[str],
    session: Optional[requests.Session] = None,
    token: Optional[str] = None,
    timeout: int = DEFAULT_TIMEOUT_SECONDS,
    max_retries: int = DEFAULT_MAX_RETRIES,
    backoff_seconds: float = 1.0,
    sleep_fn: Callable[[float], None] = time.sleep,
    include_extended: bool = True,
    stop_on_rate_limit: bool = True,
) -> Tuple[pd.DataFrame, List[Dict[str, Any]]]:
    """Fetch metadata for multiple repositories and return ``(dataframe, errors)``."""
    unique_repos = deduplicate_repositories(repos)
    headers = build_github_headers(token=token)
    client = session or requests.Session()
    owns_session = session is None

    records: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []

    try:
        for repo in unique_repos:
            logger.info("Fetching %s...", repo)
            try:
                record = fetch_repo_metadata(
                    repo,
                    session=client,
                    headers=headers,
                    timeout=timeout,
                    max_retries=max_retries,
                    backoff_seconds=backoff_seconds,
                    sleep_fn=sleep_fn,
                    include_extended=include_extended,
                )
                records.append(record)
            except RateLimitError as exc:
                errors.append({"repo": repo, "status_code": exc.status_code, "error": str(exc)})
                logger.error("Stopping fetch due to rate limit: %s", exc)
                if stop_on_rate_limit:
                    break
            except (FetchError, ValueError) as exc:
                status_code = exc.status_code if isinstance(exc, FetchError) else None
                errors.append({"repo": repo, "status_code": status_code, "error": str(exc)})
                logger.warning("Failed to fetch %s: %s", repo, exc)
    finally:
        if owns_session:
            client.close()

    columns = CORE_COLUMNS + (EXTENDED_COLUMNS if include_extended else [])
    df = pd.DataFrame(records, columns=columns) if not records else pd.DataFrame(records)
    return df, errors


def save_dataset(df: pd.DataFrame, output_path: str | Path, append: bool = False) -> Path:
    """Save fetched repository metadata to CSV, optionally merging with an existing file."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    result = df.copy()
    if append and path.exists() and not df.empty:
        existing = pd.read_csv(path)
        combined = pd.concat([existing, result], ignore_index=True)
        if "repo_name" in combined.columns:
            combined["_key"] = combined["repo_name"].astype(str).str.lower()
            if "updated_at" in combined.columns:
                combined["_updated"] = pd.to_datetime(combined["updated_at"], utc=True, errors="coerce")
                combined = combined.sort_values("_updated", ascending=True, na_position="first")
            combined = combined.drop_duplicates(subset=["_key"], keep="last")
            combined = combined.drop(columns=[c for c in ["_key", "_updated"] if c in combined.columns])
        result = combined.reset_index(drop=True)

    result.to_csv(path, index=False)
    return path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Fetch metadata for GitHub repositories and save to CSV."
    )
    parser.add_argument(
        "--repos",
        nargs="+",
        help="Explicit owner/name repository slugs to fetch.",
    )
    parser.add_argument(
        "--repos-file",
        type=Path,
        help="Path to a .txt, .json, or .csv file containing repository slugs.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_RAW_DATA_PATH,
        help=f"Output CSV path (default: {DEFAULT_RAW_DATA_PATH}).",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=DEFAULT_TIMEOUT_SECONDS,
        help=f"HTTP timeout per request in seconds (default: {DEFAULT_TIMEOUT_SECONDS}).",
    )
    parser.add_argument(
        "--max-retries",
        type=int,
        default=DEFAULT_MAX_RETRIES,
        help=f"Maximum retry attempts for transient failures (default: {DEFAULT_MAX_RETRIES}).",
    )
    parser.add_argument(
        "--append",
        action="store_true",
        help="Merge with existing CSV and deduplicate by repository name.",
    )
    parser.add_argument(
        "--core-only",
        action="store_true",
        help="Collect only the core 10 schema columns.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate repository slugs and print the fetch plan without making API calls.",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Enable debug logging.",
    )
    return parser


def resolve_repositories(args: argparse.Namespace) -> List[str]:
    repos: List[str] = []
    if args.repos_file:
        repos.extend(load_repositories_from_file(args.repos_file))
    if args.repos:
        repos.extend(args.repos)
    if not repos:
        repos = list(DEFAULT_REPOSITORIES)
    return deduplicate_repositories(repos)


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(levelname)s: %(message)s",
    )

    try:
        repos = resolve_repositories(args)
    except (FileNotFoundError, ValueError) as exc:
        logger.error("%s", exc)
        return 2

    if args.dry_run:
        print(f"Dry run: {len(repos)} repositories would be fetched into {args.output}")
        for slug in repos:
            print(f"  - {slug}")
        return 0

    token = get_github_token()
    if not token:
        logger.info("No GITHUB_TOKEN set; using unauthenticated GitHub API requests.")

    df, errors = fetch_repositories(
        repos,
        token=token,
        timeout=args.timeout,
        max_retries=args.max_retries,
        include_extended=not args.core_only,
    )

    if df.empty:
        logger.error("No repository data collected (%d errors).", len(errors))
        return 1

    saved_path = save_dataset(df, args.output, append=args.append)
    print(f"Saved {len(df)} repositories to {saved_path}")
    if errors:
        print(f"Encountered {len(errors)} error(s):")
        for err in errors:
            print(f"  - {err['repo']}: {err['error']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
