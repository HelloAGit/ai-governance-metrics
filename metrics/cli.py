"""Command-line interface for running AI Governance Metrics evaluations."""

from __future__ import annotations

import argparse
import csv
from pathlib import Path
from typing import List, Optional

from metrics.datasets import DATASET_BUILDERS, load_dataset
from metrics.evaluation import _stratified_split, evaluate_pipeline, format_audit_report


def _load_csv_dataset(csv_path: str, target_col: str, sensitive_col: str) -> dict:
    path = Path(csv_path)
    with path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError("CSV file is missing a header row.")
        if target_col not in reader.fieldnames:
            raise ValueError(f"Target column '{target_col}' not found in CSV headers.")
        if sensitive_col not in reader.fieldnames:
            raise ValueError(f"Sensitive column '{sensitive_col}' not found in CSV headers.")

        feature_names = [
            col for col in reader.fieldnames if col not in (target_col, sensitive_col)
        ]
        X: List[List[float]] = []
        y: List[int] = []
        sensitive: List[str] = []

        for row in reader:
            raw_target = (row[target_col] or "").strip().lower()
            label = 1 if raw_target in ("1", "true", "yes") else 0
            group = (row[sensitive_col] or "Unknown").strip()
            features: List[float] = []
            for f in feature_names:
                try:
                    features.append(float(row[f]))
                except (TypeError, ValueError):
                    features.append(0.0)
            X.append(features)
            y.append(label)
            sensitive.append(group)

    return {
        "id": path.stem,
        "name": path.name,
        "feature_names": feature_names,
        "sensitive_attribute": sensitive_col,
        "target_name": target_col,
        "X": X,
        "y": y,
        "sensitive": sensitive,
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="ai-gov-metrics",
        description="Evaluate AI fairness metrics and mitigation strategies.",
    )
    parser.add_argument(
        "--dataset",
        choices=sorted(DATASET_BUILDERS),
        default="credit_lending",
        help="Built-in benchmark dataset to evaluate (ignored if --csv is supplied).",
    )
    parser.add_argument("--csv", help="Optional path to a custom CSV dataset.")
    parser.add_argument("--target", help="Target label column name when using --csv.")
    parser.add_argument("--sensitive", help="Sensitive group column name when using --csv.")
    parser.add_argument(
        "--test-size",
        type=float,
        default=0.3,
        help="Fraction of records reserved for evaluation (default: 0.3).",
    )
    parser.add_argument(
        "--criteria",
        choices=["equal_opportunity", "demographic_parity"],
        default="equal_opportunity",
        help="Fairness criterion for threshold tuning.",
    )
    parser.add_argument("--json", action="store_true", help="Output structured JSON report.")
    args = parser.parse_args(argv)

    if args.csv:
        if not args.target or not args.sensitive:
            parser.error("--csv requires both --target and --sensitive.")
        dataset = _load_csv_dataset(args.csv, args.target, args.sensitive)
    else:
        dataset = load_dataset(args.dataset)

    X_train, X_test, y_train, y_test, s_train, s_test = _stratified_split(
        dataset["X"], dataset["y"], dataset["sensitive"], test_size=args.test_size
    )
    results = evaluate_pipeline(
        X_train,
        X_test,
        y_train,
        y_test,
        s_train,
        s_test,
        target_criteria=args.criteria,
    )
    print(format_audit_report(dataset["name"], results, as_json=args.json))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
