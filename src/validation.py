"""Dataset schema validation and cleaning utilities."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Tuple

import pandas as pd

REQUIRED_COLUMNS: List[str] = [
    "repo_name",
    "stars",
    "forks",
    "watchers",
    "open_issues",
    "size_kb",
    "created_at",
    "updated_at",
]

NUMERIC_COLUMNS: List[str] = ["stars", "forks", "watchers", "open_issues", "size_kb"]
TIMESTAMP_COLUMNS: List[str] = ["created_at", "updated_at"]


@dataclass
class ValidationReport:
    """Summary of transformations applied during dataset cleaning."""

    input_rows: int = 0
    output_rows: int = 0
    dropped_invalid_name: int = 0
    duplicates_removed: int = 0
    missing_descriptions_filled: int = 0
    missing_languages_filled: int = 0
    coerced_numeric_cells: int = 0
    clamped_negative_cells: int = 0
    invalid_timestamps: Dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, object]:
        return {
            "input_rows": self.input_rows,
            "output_rows": self.output_rows,
            "dropped_invalid_name": self.dropped_invalid_name,
            "duplicates_removed": self.duplicates_removed,
            "missing_descriptions_filled": self.missing_descriptions_filled,
            "missing_languages_filled": self.missing_languages_filled,
            "coerced_numeric_cells": self.coerced_numeric_cells,
            "clamped_negative_cells": self.clamped_negative_cells,
            "invalid_timestamps": dict(self.invalid_timestamps),
        }


def validate_schema(df: pd.DataFrame) -> None:
    """Raise ``ValueError`` if required repository columns are missing."""
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing required column(s): {', '.join(missing)}")


def clean_repository_dataframe(df: pd.DataFrame) -> Tuple[pd.DataFrame, ValidationReport]:
    """Validate, normalize, and deduplicate a repository metadata DataFrame."""
    validate_schema(df)
    report = ValidationReport(input_rows=len(df))
    cleaned = df.copy()

    # Drop rows without usable repository names
    name_series = cleaned["repo_name"].astype(str).str.strip()
    valid_name_mask = cleaned["repo_name"].notna() & (name_series != "")
    report.dropped_invalid_name = int((~valid_name_mask).sum())
    cleaned = cleaned.loc[valid_name_mask].copy()
    cleaned["repo_name"] = cleaned["repo_name"].astype(str).str.strip()

    # Normalize optional text columns
    if "description" not in cleaned.columns:
        cleaned["description"] = ""
    else:
        missing_desc = cleaned["description"].isna()
        report.missing_descriptions_filled = int(missing_desc.sum())
        cleaned["description"] = cleaned["description"].fillna("").astype(str).str.strip()

    if "language" not in cleaned.columns:
        cleaned["language"] = "Unknown"
    else:
        lang_str = cleaned["language"].fillna("").astype(str).str.strip()
        missing_lang = lang_str == ""
        report.missing_languages_filled = int(missing_lang.sum())
        cleaned["language"] = lang_str.mask(missing_lang, "Unknown")

    # Coerce numeric fields, treat non-finite values as invalid, and clamp negatives to 0
    for col in NUMERIC_COLUMNS:
        orig_na = cleaned[col].isna()
        numeric = pd.to_numeric(cleaned[col], errors="coerce")
        nonfinite_mask = numeric.isin([float("inf"), float("-inf")])
        if nonfinite_mask.any():
            numeric = numeric.mask(nonfinite_mask)
        report.coerced_numeric_cells += int((numeric.isna() & ~orig_na).sum())
        neg_mask = numeric < 0
        report.clamped_negative_cells += int(neg_mask.sum())
        cleaned[col] = numeric.fillna(0).clip(lower=0).astype("int64")

    # Parse ISO-8601 UTC timestamps
    for col in TIMESTAMP_COLUMNS:
        orig_na = cleaned[col].isna()
        parsed = pd.to_datetime(cleaned[col], utc=True, errors="coerce")
        invalid_count = int((parsed.isna() & ~orig_na).sum())
        if invalid_count:
            report.invalid_timestamps[col] = invalid_count
        cleaned[col] = parsed

    # Deduplicate case-insensitively, keeping the most recently updated snapshot
    before_dedup = len(cleaned)
    cleaned["_repo_key"] = cleaned["repo_name"].str.lower()
    cleaned = cleaned.sort_values("updated_at", ascending=True, na_position="first")
    cleaned = cleaned.drop_duplicates(subset=["_repo_key"], keep="last")
    cleaned = cleaned.drop(columns=["_repo_key"])
    report.duplicates_removed = before_dedup - len(cleaned)

    cleaned = cleaned.sort_values("stars", ascending=False).reset_index(drop=True)
    report.output_rows = len(cleaned)
    return cleaned, report


def load_and_clean_csv(path: str | Path) -> Tuple[pd.DataFrame, ValidationReport]:
    """Read a CSV snapshot from disk and return ``(cleaned_df, report)``."""
    csv_path = Path(path)
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset file not found: {csv_path}")
    raw_df = pd.read_csv(csv_path)
    return clean_repository_dataframe(raw_df)
