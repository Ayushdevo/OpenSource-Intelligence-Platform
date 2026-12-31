"""Compare two repository metadata CSV snapshots to measure growth over time."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd

from src.validation import clean_repository_dataframe, load_and_clean_csv


def _pct_change(delta: pd.Series, baseline: pd.Series) -> pd.Series:
    return pd.Series(
        np.where(baseline > 0, (delta / baseline) * 100.0, 0.0),
        index=delta.index,
    ).round(2)


def compare_snapshots(
    baseline_df: pd.DataFrame,
    current_df: pd.DataFrame,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Compare two repository snapshots and return ``(deltas_df, summary)``."""
    base_clean, _ = clean_repository_dataframe(baseline_df)
    curr_clean, _ = clean_repository_dataframe(current_df)

    base_clean["_key"] = base_clean["repo_name"].str.lower()
    curr_clean["_key"] = curr_clean["repo_name"].str.lower()

    base_keys = set(base_clean["_key"])
    curr_keys = set(curr_clean["_key"])

    added_repos: List[str] = sorted(
        curr_clean.loc[curr_clean["_key"].isin(curr_keys - base_keys), "repo_name"].tolist()
    )
    removed_repos: List[str] = sorted(
        base_clean.loc[base_clean["_key"].isin(base_keys - curr_keys), "repo_name"].tolist()
    )

    merged = curr_clean.merge(
        base_clean[["_key", "stars", "forks", "open_issues", "size_kb"]],
        on="_key",
        suffixes=("_current", "_baseline"),
        how="inner",
    )

    if merged.empty:
        empty_deltas = pd.DataFrame(
            columns=[
                "repo_name",
                "stars_baseline",
                "stars_current",
                "stars_delta",
                "stars_pct_change",
                "forks_delta",
                "forks_pct_change",
                "open_issues_delta",
                "size_kb_delta",
            ]
        )
        summary: Dict[str, Any] = {
            "common_repositories": 0,
            "total_stars_delta": 0,
            "total_forks_delta": 0,
            "total_open_issues_delta": 0,
            "top_gainer": None,
            "added_repos": added_repos,
            "removed_repos": removed_repos,
        }
        return empty_deltas, summary

    merged["stars_delta"] = merged["stars_current"] - merged["stars_baseline"]
    merged["stars_pct_change"] = _pct_change(merged["stars_delta"], merged["stars_baseline"])
    merged["forks_delta"] = merged["forks_current"] - merged["forks_baseline"]
    merged["forks_pct_change"] = _pct_change(merged["forks_delta"], merged["forks_baseline"])
    merged["open_issues_delta"] = merged["open_issues_current"] - merged["open_issues_baseline"]
    merged["size_kb_delta"] = merged["size_kb_current"] - merged["size_kb_baseline"]

    cols = [
        "repo_name",
        "stars_baseline",
        "stars_current",
        "stars_delta",
        "stars_pct_change",
        "forks_delta",
        "forks_pct_change",
        "open_issues_delta",
        "size_kb_delta",
    ]
    deltas_df = merged[cols].sort_values("stars_delta", ascending=False).reset_index(drop=True)

    summary = {
        "common_repositories": int(len(deltas_df)),
        "total_stars_delta": int(deltas_df["stars_delta"].sum()),
        "total_forks_delta": int(deltas_df["forks_delta"].sum()),
        "total_open_issues_delta": int(deltas_df["open_issues_delta"].sum()),
        "top_gainer": str(deltas_df.iloc[0]["repo_name"]),
        "added_repos": added_repos,
        "removed_repos": removed_repos,
    }
    return deltas_df, summary


def format_comparison_markdown(deltas_df: pd.DataFrame, summary: Dict[str, Any]) -> str:
    """Format snapshot comparison results as a Markdown report."""
    lines = [
        "# Repository Snapshot Comparison",
        "",
        f"- **Common repositories**: {summary['common_repositories']}",
        f"- **Net star change**: {summary['total_stars_delta']:+,}",
        f"- **Net fork change**: {summary['total_forks_delta']:+,}",
        f"- **Net open issue change**: {summary['total_open_issues_delta']:+,}",
    ]
    if summary.get("top_gainer"):
        lines.append(f"- **Top star gainer**: `{summary['top_gainer']}`")
    if summary.get("added_repos"):
        lines.append(f"- **Added**: {', '.join(summary['added_repos'])}")
    if summary.get("removed_repos"):
        lines.append(f"- **Removed**: {', '.join(summary['removed_repos'])}")

    lines.append("")
    if deltas_df.empty:
        lines.append("_No overlapping repositories between snapshots._")
        return "\n".join(lines)

    lines.extend(
        [
            "| Repository | Stars (Base) | Stars (Curr) | Star Delta | Growth % | Fork Delta | Issue Delta |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ]
    )
    for _, row in deltas_df.iterrows():
        lines.append(
            f"| {row['repo_name']} | {int(row['stars_baseline']):,} | {int(row['stars_current']):,} "
            f"| {int(row['stars_delta']):+,} | {float(row['stars_pct_change']):+.2f}% "
            f"| {int(row['forks_delta']):+,} | {int(row['open_issues_delta']):+,} |"
        )
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Compare two GitHub repository CSV snapshots and report growth deltas."
    )
    parser.add_argument("--baseline", type=Path, required=True, help="Path to earlier CSV snapshot.")
    parser.add_argument("--current", type=Path, required=True, help="Path to newer CSV snapshot.")
    parser.add_argument("--output", type=Path, help="Optional file path to write comparison output.")
    parser.add_argument(
        "--format",
        choices=["table", "markdown", "json"],
        default="table",
        help="Output format (default: table).",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        baseline_df, _ = load_and_clean_csv(args.baseline)
        current_df, _ = load_and_clean_csv(args.current)
    except (FileNotFoundError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    deltas_df, summary = compare_snapshots(baseline_df, current_df)

    if args.format == "json":
        rendered = json.dumps(
            {"summary": summary, "deltas": deltas_df.to_dict(orient="records")},
            indent=2,
        )
    elif args.format == "markdown":
        rendered = format_comparison_markdown(deltas_df, summary)
    else:
        header = (
            f"Compared {summary['common_repositories']} common repos | "
            f"Stars: {summary['total_stars_delta']:+,} | "
            f"Forks: {summary['total_forks_delta']:+,} | "
            f"Issues: {summary['total_open_issues_delta']:+,}"
        )
        body = deltas_df.to_string(index=False) if not deltas_df.empty else "(no overlapping repositories)"
        rendered = f"{header}\n\n{body}"

    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered, encoding="utf-8")
        print(f"Comparison written to {args.output}")
    else:
        print(rendered)

    return 0


if __name__ == "__main__":
    sys.exit(main())
