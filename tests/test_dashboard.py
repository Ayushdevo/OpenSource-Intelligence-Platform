"""Tests for src.dashboard."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go
import pytest

from src.analyze import enrich_repository_metrics
from src.dashboard import (
    build_all_figures,
    build_health_score_chart,
    build_issues_ratio_chart,
    build_language_breakdown_chart,
    build_stars_bar_chart,
    build_stars_vs_forks_scatter,
    build_velocity_chart,
    export_dashboard_html,
    render_dashboard_html,
)


def test_all_chart_builders_return_figures(
    sample_repos_df: pd.DataFrame, reference_utc: datetime
) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    figs = build_all_figures(enriched, top_n=2)
    assert set(figs.keys()) == {
        "stars",
        "languages",
        "stars_vs_forks",
        "velocity",
        "issues_ratio",
        "health_score",
    }
    for fig in figs.values():
        assert isinstance(fig, go.Figure)
        assert len(fig.data) >= 1


def test_empty_dataframe_renders_placeholder_figures() -> None:
    empty = pd.DataFrame(
        columns=["repo_name", "language", "stars", "forks", "open_issues", "size_kb", "created_at", "updated_at"]
    )
    for builder in (
        build_stars_bar_chart,
        build_language_breakdown_chart,
        build_stars_vs_forks_scatter,
        build_velocity_chart,
        build_issues_ratio_chart,
        build_health_score_chart,
    ):
        fig = builder(empty)
        assert isinstance(fig, go.Figure)
        assert len(fig.layout.annotations) == 1


def test_language_chart_rejects_invalid_metric(sample_repos_df: pd.DataFrame) -> None:
    with pytest.raises(ValueError, match="Unsupported metric"):
        build_language_breakdown_chart(sample_repos_df, metric="invalid")


def test_render_and_export_dashboard_html(
    sample_repos_df: pd.DataFrame, reference_utc: datetime, tmp_path: Path
) -> None:
    enriched = enrich_repository_metrics(sample_repos_df, as_of=reference_utc)
    html_text = render_dashboard_html(enriched, top_n=2, title="Test <Dashboard>", include_plotlyjs="cdn")
    assert "Test &lt;Dashboard&gt;" in html_text
    assert "16,000" in html_text

    out_path = export_dashboard_html(enriched, tmp_path / "dash.html", include_plotlyjs="cdn")
    assert out_path.exists()
    assert out_path.stat().st_size > 1000
