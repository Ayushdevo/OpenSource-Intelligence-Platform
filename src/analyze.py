"""Analytics, health scoring, filtering, and reporting for GitHub repositories."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from numbers import Integral
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

import numpy as np
import pandas as pd

from src.config import DEFAULT_RAW_DATA_PATH
from src.validation import clean_repository_dataframe, load_and_clean_csv

SORTABLE_COLUMNS = {
    "stars",
    "forks",
    "watchers",
    "open_issues",
    "size_kb",
    "size_mb",
    "fork_to_star_ratio",
    "issues_per_1k_stars",
    "stars_per_day",
    "age_days",
    "days_since_update",
    "health_score",
}


def _resolve_as_of(df: pd.DataFrame, as_of: Optional[datetime] = None) -> pd.Timestamp:
    """Resolve reference UTC timestamp for age/freshness metrics."""
    if as_of is not None:
        ts = pd.Timestamp(as_of)
        return ts.tz_localize("UTC") if ts.tzinfo is None else ts.tz_convert("UTC")
    if "updated_at" in df.columns and df["updated_at"].notna().any():
        return pd.to_datetime(df["updated_at"], utc=True, errors="coerce").max()
    return pd.Timestamp(datetime.now(timezone.utc))


def _min_max_normalize(series: pd.Series) -> pd.Series:
    if series.empty:
        return pd.Series(dtype=float, index=series.index)
    min_val = series.min()
    max_val = series.max()
    if pd.isna(min_val) or pd.isna(max_val) or max_val == min_val:
        return pd.Series(1.0 if max_val and max_val > 0 else 0.0, index=series.index)
    return (series - min_val) / (max_val - min_val)


def enrich_repository_metrics(
    df: pd.DataFrame,
    as_of: Optional[datetime] = None,
) -> pd.DataFrame:
    """Clean repository data and append derived popularity, velocity, and health metrics.

    Health score (0-100) weights:
      - 40% adoption (log-scaled stars normalized across cohort)
      - 25% engagement (fork-to-star ratio, capped at 0.30)
      - 20% freshness (exponential-style decay over ``days_since_update``)
      - 15% issue load (lower ``issues_per_1k_stars`` scores higher, capped at 50)
    """
    cleaned, _ = clean_repository_dataframe(df)
    if cleaned.empty:
        empty_cols = list(cleaned.columns) + [
            "size_mb",
            "fork_to_star_ratio",
            "issues_per_1k_stars",
            "age_days",
            "days_since_update",
            "stars_per_day",
            "health_score",
        ]
        return pd.DataFrame(columns=empty_cols)

    ref_time = _resolve_as_of(cleaned, as_of=as_of)

    stars = cleaned["stars"].astype(float)
    forks = cleaned["forks"].astype(float)
    issues = cleaned["open_issues"].astype(float)

    cleaned["size_mb"] = (cleaned["size_kb"] / 1024.0).round(2)
    cleaned["fork_to_star_ratio"] = np.where(stars > 0, forks / stars, 0.0).round(4)
    cleaned["issues_per_1k_stars"] = np.where(stars > 0, (issues / stars) * 1000.0, 0.0).round(2)

    age_delta = (ref_time - cleaned["created_at"]).dt.total_seconds() / 86400.0
    cleaned["age_days"] = age_delta.clip(lower=1.0).fillna(1.0).round(1)

    update_delta = (ref_time - cleaned["updated_at"]).dt.total_seconds() / 86400.0
    cleaned["days_since_update"] = update_delta.clip(lower=0.0).fillna(0.0).round(1)

    cleaned["stars_per_day"] = (stars / cleaned["age_days"]).round(2)

    # Composite health score (0-100)
    adoption = _min_max_normalize(np.log1p(stars))
    engagement = (cleaned["fork_to_star_ratio"] / 0.30).clip(lower=0.0, upper=1.0)
    freshness = (1.0 - (cleaned["days_since_update"] / 365.0)).clip(lower=0.0, upper=1.0)
    issue_health = (1.0 - (cleaned["issues_per_1k_stars"] / 50.0)).clip(lower=0.0, upper=1.0)

    cleaned["health_score"] = (
        (adoption * 40.0) + (engagement * 25.0) + (freshness * 20.0) + (issue_health * 15.0)
    ).round(1)

    return cleaned.sort_values("stars", ascending=False).reset_index(drop=True)


def filter_repositories(
    df: pd.DataFrame,
    language: Optional[str] = None,
    min_stars: Optional[int] = None,
    max_days_since_update: Optional[float] = None,
    search: Optional[str] = None,
) -> pd.DataFrame:
    """Filter repositories by language, minimum stars, freshness, or keyword."""
    filtered = df.copy()
    if filtered.empty:
        return filtered

    if language:
        target = language.strip().lower()
        filtered = filtered[filtered["language"].astype(str).str.lower() == target]

    if min_stars is not None:
        filtered = filtered[filtered["stars"] >= min_stars]

    if max_days_since_update is not None and "days_since_update" in filtered.columns:
        filtered = filtered[filtered["days_since_update"] <= max_days_since_update]

    if search:
        needle = search.strip().lower()
        name_match = filtered["repo_name"].astype(str).str.lower().str.contains(needle, regex=False)
        desc_series = (
            filtered["description"].astype(str).str.lower()
            if "description" in filtered.columns
            else pd.Series("", index=filtered.index)
        )
        desc_match = desc_series.str.contains(needle, regex=False)
        filtered = filtered[name_match | desc_match]

    return filtered.reset_index(drop=True)


def top_repositories(
    df: pd.DataFrame,
    by: str = "stars",
    n: int = 5,
    ascending: bool = False,
) -> pd.DataFrame:
    """Return the top ``n`` repositories sorted by ``by``."""
    if by not in df.columns:
        raise ValueError(f"Column {by!r} not found in dataset. Available: {', '.join(df.columns)}")
    if isinstance(n, bool) or not isinstance(n, Integral) or n <= 0:
        raise ValueError(f"n must be a positive integer, got {n!r}")
    return df.sort_values(by, ascending=ascending).head(n).reset_index(drop=True)


def language_distribution(df: pd.DataFrame) -> pd.DataFrame:
    """Aggregate repository count, total stars, and mean stars by primary language."""
    if df.empty:
        return pd.DataFrame(columns=["language", "repo_count", "total_stars", "avg_stars", "share_pct"])

    grouped = (
        df.groupby("language", dropna=False)
        .agg(
            repo_count=("repo_name", "count"),
            total_stars=("stars", "sum"),
            avg_stars=("stars", "mean"),
        )
        .reset_index()
    )
    total_repos = float(len(df))
    grouped["avg_stars"] = grouped["avg_stars"].round(1)
    grouped["share_pct"] = ((grouped["repo_count"] / total_repos) * 100.0).round(1)
    return grouped.sort_values(["repo_count", "total_stars"], ascending=[False, False]).reset_index(drop=True)


def compute_summary_stats(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute cohort-level summary statistics for JSON or console reporting."""
    if df.empty:
        return {
            "total_repositories": 0,
            "total_stars": 0,
            "total_forks": 0,
            "total_open_issues": 0,
            "median_stars": 0.0,
            "mean_stars": 0.0,
            "languages_count": 0,
            "top_by_stars": None,
            "top_by_velocity": None,
            "top_by_health": None,
        }

    stats: Dict[str, Any] = {
        "total_repositories": int(len(df)),
        "total_stars": int(df["stars"].sum()),
        "total_forks": int(df["forks"].sum()),
        "total_open_issues": int(df["open_issues"].sum()),
        "median_stars": round(float(df["stars"].median()), 1),
        "mean_stars": round(float(df["stars"].mean()), 1),
        "languages_count": int(df["language"].nunique()),
        "top_by_stars": str(df.sort_values("stars", ascending=False).iloc[0]["repo_name"]),
        "top_by_velocity": (
            str(df.sort_values("stars_per_day", ascending=False).iloc[0]["repo_name"])
            if "stars_per_day" in df.columns
            else None
        ),
        "top_by_health": (
            str(df.sort_values("health_score", ascending=False).iloc[0]["repo_name"])
            if "health_score" in df.columns
            else None
        ),
    }

    if "health_score" in df.columns:
        stats["avg_health_score"] = round(float(df["health_score"].mean()), 1)
    if "stars_per_day" in df.columns:
        stats["avg_stars_per_day"] = round(float(df["stars_per_day"].mean()), 2)

    return stats


def export_summary_json(
    df: pd.DataFrame,
    output_path: str | Path,
    top_n: int = 5,
    sort_by: str = "stars",
) -> Path:
    """Write summary statistics, top repositories, and language breakdown to JSON."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    cols = [
        c
        for c in [
            "repo_name",
            "language",
            "stars",
            "forks",
            "open_issues",
            "stars_per_day",
            "fork_to_star_ratio",
            "issues_per_1k_stars",
            "health_score",
        ]
        if c in df.columns
    ]
    payload = {
        "summary": compute_summary_stats(df),
        "top_repositories": top_repositories(df, by=sort_by, n=top_n)[cols].to_dict(orient="records")
        if not df.empty
        else [],
        "language_distribution": language_distribution(df).to_dict(orient="records"),
    }
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Analyze GitHub repository snapshot metrics and export summaries."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_RAW_DATA_PATH,
        help=f"Input CSV path (default: {DEFAULT_RAW_DATA_PATH}).",
    )
    parser.add_argument("--top", type=int, default=5, help="Number of top repositories to display.")
    parser.add_argument(
        "--sort-by",
        default="stars",
        choices=sorted(SORTABLE_COLUMNS),
        help="Metric to rank repositories by.",
    )
    parser.add_argument("--language", help="Filter by primary language (case-insensitive).")
    parser.add_argument("--min-stars", type=int, help="Filter repositories with at least N stars.")
    parser.add_argument("--search", help="Keyword filter matched against repo name and description.")
    parser.add_argument("--export-csv", type=Path, help="Optional path to write enriched CSV.")
    parser.add_argument("--export-json", type=Path, help="Optional path to write summary JSON.")
    parser.add_argument(
        "--format",
        choices=["table", "json"],
        default="table",
        help="Output format for stdout.",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.top <= 0:
        print(f"Error: --top must be a positive integer, got {args.top}", file=sys.stderr)
        return 1

    try:
        cleaned, report = load_and_clean_csv(args.input)
    except (FileNotFoundError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    enriched = enrich_repository_metrics(cleaned)
    filtered = filter_repositories(
        enriched,
        language=args.language,
        min_stars=args.min_stars,
        search=args.search,
    )

    if args.export_csv:
        args.export_csv.parent.mkdir(parents=True, exist_ok=True)
        filtered.to_csv(args.export_csv, index=False)

    if args.export_json:
        export_summary_json(filtered, args.export_json, top_n=args.top, sort_by=args.sort_by)

    summary = compute_summary_stats(filtered)
    ranked = top_repositories(filtered, by=args.sort_by, n=args.top) if not filtered.empty else filtered
    langs = language_distribution(filtered)

    display_cols = [
        c
        for c in ["repo_name", "language", "stars", "forks", "stars_per_day", "health_score"]
        if c in ranked.columns
    ]

    if args.format == "json":
        payload = {
            "validation": report.to_dict(),
            "summary": summary,
            "top_repositories": ranked[display_cols].to_dict(orient="records") if not ranked.empty else [],
            "language_distribution": langs.to_dict(orient="records"),
        }
        print(json.dumps(payload, indent=2))
        return 0

    print(f"Dataset Summary ({summary['total_repositories']} repositories)")
    print(f"  Total Stars : {summary['total_stars']:,}")
    print(f"  Total Forks : {summary['total_forks']:,}")
    print(f"  Open Issues : {summary['total_open_issues']:,}")
    print(f"  Median Stars: {summary['median_stars']:,.1f}")
    if summary.get("avg_health_score") is not None:
        print(f"  Avg Health  : {summary['avg_health_score']:.1f}/100")

    print(f"\nTop {len(ranked)} by {args.sort_by}")
    if ranked.empty:
        print("  (no repositories matched filters)")
    else:
        print(ranked[display_cols].to_string(index=False))

    print("\nLanguage Distribution")
    if langs.empty:
        print("  (none)")
    else:
        print(langs.to_string(index=False))

    return 0


if __name__ == "__main__":
    sys.exit(main())
