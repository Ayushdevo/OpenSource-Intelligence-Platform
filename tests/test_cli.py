"""End-to-end CLI tests against the baseline CSV snapshot."""

from __future__ import annotations

import json
from pathlib import Path

from src import analyze, compare, dashboard, fetch_github

BASELINE_CSV = Path(__file__).resolve().parent.parent / "data" / "raw" / "github_ai_repos.csv"


def test_fetch_cli_dry_run(capsys) -> None:
    code = fetch_github.main(["--repos", "org/one", "org/two", "--dry-run"])
    assert code == 0
    out = capsys.readouterr().out
    assert "2 repositories would be fetched" in out


def test_analyze_cli_json_and_exports(tmp_path: Path, capsys) -> None:
    out_csv = tmp_path / "enriched.csv"
    out_json = tmp_path / "summary.json"
    code = analyze.main(
        [
            "--input",
            str(BASELINE_CSV),
            "--top",
            "3",
            "--format",
            "json",
            "--export-csv",
            str(out_csv),
            "--export-json",
            str(out_json),
        ]
    )
    assert code == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["summary"]["total_repositories"] == 10
    assert len(payload["top_repositories"]) == 3
    assert out_csv.exists()
    assert out_json.exists()


def test_dashboard_cli_exports_html(tmp_path: Path) -> None:
    out_html = tmp_path / "report.html"
    code = dashboard.main(["--input", str(BASELINE_CSV), "--output", str(out_html), "--top", "5"])
    assert code == 0
    assert out_html.exists()
    text = out_html.read_text(encoding="utf-8")
    assert "OpenSource Intelligence Platform Dashboard" in text


def test_compare_cli_markdown(tmp_path: Path) -> None:
    out_md = tmp_path / "diff.md"
    code = compare.main(
        [
            "--baseline",
            str(BASELINE_CSV),
            "--current",
            str(BASELINE_CSV),
            "--format",
            "markdown",
            "--output",
            str(out_md),
        ]
    )
    assert code == 0
    text = out_md.read_text(encoding="utf-8")
    assert "Repository Snapshot Comparison" in text
    assert "**Net star change**: +0" in text
