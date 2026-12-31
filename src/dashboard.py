"""Interactive Plotly chart builders and standalone HTML dashboard exporter."""

from __future__ import annotations

import argparse
import html
import sys
from pathlib import Path
from typing import Dict, Optional, Sequence

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

from src.analyze import compute_summary_stats, enrich_repository_metrics, language_distribution
from src.config import DEFAULT_OUTPUT_DIR, DEFAULT_RAW_DATA_PATH
from src.validation import load_and_clean_csv


def _ensure_metrics(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty or {"fork_to_star_ratio", "stars_per_day", "issues_per_1k_stars", "health_score"}.issubset(df.columns):
        return df
    return enrich_repository_metrics(df)


def _empty_figure(title: str, message: str = "No repository data available") -> go.Figure:
    fig = go.Figure()
    fig.update_layout(
        title=title,
        xaxis={"visible": False},
        yaxis={"visible": False},
        annotations=[
            {
                "text": message,
                "xref": "paper",
                "yref": "paper",
                "x": 0.5,
                "y": 0.5,
                "showarrow": False,
                "font": {"size": 14, "color": "#64748b"},
            }
        ],
        template="plotly_white",
    )
    return fig


def _slice_top(df: pd.DataFrame, by: str, top_n: Optional[int], ascending: bool = False) -> pd.DataFrame:
    ordered = df.sort_values(by, ascending=ascending)
    if top_n is not None and top_n > 0:
        ordered = ordered.head(top_n)
    return ordered.reset_index(drop=True)


def build_stars_bar_chart(df: pd.DataFrame, top_n: Optional[int] = None) -> go.Figure:
    """Build a bar chart ranking repositories by GitHub stars."""
    title = "Top AI Repositories by GitHub Stars"
    if df.empty:
        return _empty_figure(title)

    data = _slice_top(df, "stars", top_n)
    fig = px.bar(
        data,
        x="repo_name",
        y="stars",
        color="language",
        hover_data=["forks", "open_issues"],
        title=title,
        labels={"repo_name": "Repository", "stars": "Stars", "language": "Language"},
        template="plotly_white",
    )
    fig.update_layout(xaxis_tickangle=-30)
    return fig


def build_language_breakdown_chart(df: pd.DataFrame, metric: str = "repo_count") -> go.Figure:
    """Build a breakdown chart of primary languages by repo count or total stars."""
    valid_metrics = {"repo_count": "Repositories", "total_stars": "Total Stars"}
    if metric not in valid_metrics:
        raise ValueError(f"Unsupported metric {metric!r}; choose from {sorted(valid_metrics)}")

    title = f"Language Distribution ({valid_metrics[metric]})"
    if df.empty:
        return _empty_figure(title)

    lang_df = language_distribution(df)
    fig = px.pie(
        lang_df,
        names="language",
        values=metric,
        hole=0.4,
        title=title,
        template="plotly_white",
    )
    return fig


def build_stars_vs_forks_scatter(df: pd.DataFrame) -> go.Figure:
    """Build a scatter plot comparing stars against forks with issue count sizing."""
    title = "Stars vs Forks (Bubble Size = Open Issues)"
    if df.empty:
        return _empty_figure(title)

    plot_df = df.copy()
    plot_df["_bubble"] = plot_df["open_issues"].clip(lower=1)
    fig = px.scatter(
        plot_df,
        x="stars",
        y="forks",
        size="_bubble",
        color="language",
        hover_name="repo_name",
        hover_data={"_bubble": False, "open_issues": True},
        title=title,
        labels={"stars": "Stars", "forks": "Forks", "language": "Language"},
        template="plotly_white",
    )
    return fig


def build_velocity_chart(df: pd.DataFrame, top_n: Optional[int] = None) -> go.Figure:
    """Build a horizontal bar chart showing stars gained per day."""
    title = "Star Velocity (Stars per Day)"
    if df.empty:
        return _empty_figure(title)

    data = _ensure_metrics(df)
    ranked = _slice_top(data, "stars_per_day", top_n).sort_values("stars_per_day", ascending=True)
    fig = px.bar(
        ranked,
        x="stars_per_day",
        y="repo_name",
        orientation="h",
        color="stars_per_day",
        color_continuous_scale="Blues",
        title=title,
        labels={"stars_per_day": "Stars / Day", "repo_name": "Repository"},
        template="plotly_white",
    )
    fig.update_layout(coloraxis_showscale=False)
    return fig


def build_issues_ratio_chart(df: pd.DataFrame, top_n: Optional[int] = None) -> go.Figure:
    """Build a bar chart showing open issues per 1,000 stars."""
    title = "Maintenance Load (Open Issues per 1,000 Stars)"
    if df.empty:
        return _empty_figure(title)

    data = _ensure_metrics(df)
    ranked = _slice_top(data, "issues_per_1k_stars", top_n)
    fig = px.bar(
        ranked,
        x="repo_name",
        y="issues_per_1k_stars",
        color="issues_per_1k_stars",
        color_continuous_scale="OrRd",
        title=title,
        labels={"issues_per_1k_stars": "Open Issues / 1k Stars", "repo_name": "Repository"},
        template="plotly_white",
    )
    fig.update_layout(xaxis_tickangle=-30, coloraxis_showscale=False)
    return fig


def build_health_score_chart(df: pd.DataFrame, top_n: Optional[int] = None) -> go.Figure:
    """Build a horizontal bar chart ranking repositories by composite health score."""
    title = "Composite Repository Health Score (0-100)"
    if df.empty:
        return _empty_figure(title)

    data = _ensure_metrics(df)
    ranked = _slice_top(data, "health_score", top_n).sort_values("health_score", ascending=True)
    fig = px.bar(
        ranked,
        x="health_score",
        y="repo_name",
        orientation="h",
        color="health_score",
        range_x=[0, 100],
        color_continuous_scale="Tealgrn",
        title=title,
        labels={"health_score": "Health Score", "repo_name": "Repository"},
        template="plotly_white",
    )
    fig.update_layout(coloraxis_showscale=False)
    return fig


def build_all_figures(df: pd.DataFrame, top_n: Optional[int] = None) -> Dict[str, go.Figure]:
    """Return the complete dictionary of dashboard figures."""
    enriched = _ensure_metrics(df)
    return {
        "stars": build_stars_bar_chart(enriched, top_n=top_n),
        "languages": build_language_breakdown_chart(enriched, metric="repo_count"),
        "stars_vs_forks": build_stars_vs_forks_scatter(enriched),
        "velocity": build_velocity_chart(enriched, top_n=top_n),
        "issues_ratio": build_issues_ratio_chart(enriched, top_n=top_n),
        "health_score": build_health_score_chart(enriched, top_n=top_n),
    }


def render_dashboard_html(
    df: pd.DataFrame,
    top_n: Optional[int] = None,
    title: str = "OpenSource Intelligence Platform Dashboard",
    include_plotlyjs: str | bool = "cdn",
) -> str:
    """Render a self-contained HTML dashboard with KPI cards and Plotly charts."""
    enriched = _ensure_metrics(df)
    summary = compute_summary_stats(enriched)
    figures = build_all_figures(enriched, top_n=top_n)

    chart_blocks = []
    for idx, fig in enumerate(figures.values()):
        js_mode = include_plotlyjs if idx == 0 else False
        snippet = fig.to_html(full_html=False, include_plotlyjs=js_mode)
        chart_blocks.append(f'<section class="card chart">{snippet}</section>')

    avg_health = summary.get("avg_health_score")
    health_display = f"{avg_health:.1f}/100" if avg_health is not None else "N/A"
    safe_title = html.escape(title)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{safe_title}</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      margin: 0;
      padding: 24px;
      background: #f8fafc;
      color: #0f172a;
    }}
    header {{ margin-bottom: 20px; }}
    h1 {{ margin: 0 0 6px; font-size: 1.75rem; }}
    .subtitle {{ color: #475569; margin: 0; font-size: 0.95rem; }}
    .kpis {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }}
    .card {{
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }}
    .kpi-label {{ color: #64748b; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; }}
    .kpi-value {{ font-size: 1.5rem; font-weight: 700; margin-top: 6px; }}
    .charts {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(460px, 1fr));
      gap: 16px;
    }}
  </style>
</head>
<body>
  <header>
    <h1>{safe_title}</h1>
    <p class="subtitle">Interactive repository metrics, velocity, maintenance load, and composite health scores.</p>
  </header>
  <section class="kpis">
    <div class="card"><div class="kpi-label">Repositories</div><div class="kpi-value">{summary['total_repositories']}</div></div>
    <div class="card"><div class="kpi-label">Total Stars</div><div class="kpi-value">{summary['total_stars']:,}</div></div>
    <div class="card"><div class="kpi-label">Total Forks</div><div class="kpi-value">{summary['total_forks']:,}</div></div>
    <div class="card"><div class="kpi-label">Open Issues</div><div class="kpi-value">{summary['total_open_issues']:,}</div></div>
    <div class="card"><div class="kpi-label">Avg Health Score</div><div class="kpi-value">{health_display}</div></div>
  </section>
  <main class="charts">
    {''.join(chart_blocks)}
  </main>
</body>
</html>
"""


def export_dashboard_html(
    df: pd.DataFrame,
    output_path: str | Path,
    top_n: Optional[int] = None,
    include_plotlyjs: str | bool = "cdn",
) -> Path:
    """Write the rendered HTML dashboard to disk."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    html_content = render_dashboard_html(df, top_n=top_n, include_plotlyjs=include_plotlyjs)
    path.write_text(html_content, encoding="utf-8")
    return path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Generate an interactive Plotly HTML dashboard for GitHub repository metrics."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_RAW_DATA_PATH,
        help=f"Input CSV path (default: {DEFAULT_RAW_DATA_PATH}).",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_DIR / "dashboard.html",
        help=f"Output HTML file path (default: {DEFAULT_OUTPUT_DIR / 'dashboard.html'}).",
    )
    parser.add_argument("--top", type=int, help="Limit bar charts to the top N repositories.")
    parser.add_argument(
        "--offline-js",
        action="store_true",
        help="Bundle Plotly.js inline inside the HTML output for offline viewing.",
    )
    parser.add_argument(
        "--show",
        action="store_true",
        help="Open the stars bar chart interactively via Plotly.",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        cleaned, _ = load_and_clean_csv(args.input)
    except (FileNotFoundError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    enriched = enrich_repository_metrics(cleaned)
    include_js: str | bool = True if args.offline_js else "cdn"
    out_path = export_dashboard_html(enriched, args.output, top_n=args.top, include_plotlyjs=include_js)
    print(f"Dashboard written to {out_path}")

    if args.show:
        build_stars_bar_chart(enriched, top_n=args.top).show()

    return 0


if __name__ == "__main__":
    sys.exit(main())
