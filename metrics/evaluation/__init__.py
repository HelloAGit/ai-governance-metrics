"""End-to-end fairness evaluation pipeline and audit report formatting."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional, Sequence

from metrics.fairness import compute_comprehensive_metrics
from metrics.mitigation import (
    optimize_group_thresholds,
    train_baseline_model,
    train_reweighted_model,
)


def _positive_probs(model: Any, X: Any) -> List[float]:
    proba = model.predict_proba(X)
    if hasattr(proba, "tolist"):
        rows = proba.tolist()
    else:
        rows = list(proba)
    return [float(row[1]) for row in rows]


def _stratified_split(
    X: List[List[float]],
    y: List[int],
    sensitive: List[str],
    test_size: float = 0.3,
) -> tuple[
    List[List[float]],
    List[List[float]],
    List[int],
    List[int],
    List[str],
    List[str],
]:
    """Deterministic split preserving approximate label order without external dependencies."""
    split_idx = max(1, min(len(X) - 1, int(round(len(X) * (1.0 - test_size)))))
    return (
        X[:split_idx],
        X[split_idx:],
        y[:split_idx],
        y[split_idx:],
        sensitive[:split_idx],
        sensitive[split_idx:],
    )


def evaluate_pipeline(
    X_train: Any,
    X_test: Any,
    y_train: Sequence[int] | Any,
    y_test: Sequence[int] | Any,
    sensitive_train: Sequence[Any] | Any,
    sensitive_test: Sequence[Any] | Any,
    threshold: float = 0.5,
    target_criteria: str = "equal_opportunity",
    custom_thresholds: Optional[Dict[str, float]] = None,
    use_sklearn: bool = True,
) -> Dict[str, Any]:
    """Run Baseline vs Sample Reweighting vs Group Threshold Tuning evaluation pipeline."""
    y_test_list = [int(v) for v in (y_test.tolist() if hasattr(y_test, "tolist") else list(y_test))]
    s_test_list = [
        str(v)
        for v in (sensitive_test.tolist() if hasattr(sensitive_test, "tolist") else list(sensitive_test))
    ]

    # 1. Baseline model
    baseline_model = train_baseline_model(X_train, y_train, use_sklearn=use_sklearn)
    baseline_probs = _positive_probs(baseline_model, X_test)
    baseline_preds = [1 if p >= threshold else 0 for p in baseline_probs]
    baseline_fairness = compute_comprehensive_metrics(y_test_list, baseline_preds, s_test_list)

    # 2. Sample reweighting (in-processing)
    reweighted_model, sample_weights = train_reweighted_model(
        X_train, y_train, sensitive_train, use_sklearn=use_sklearn
    )
    reweighted_probs = _positive_probs(reweighted_model, X_test)
    reweighted_preds = [1 if p >= threshold else 0 for p in reweighted_probs]
    reweighted_fairness = compute_comprehensive_metrics(y_test_list, reweighted_preds, s_test_list)

    # 3. Group threshold tuning (post-processing)
    optimal_thresholds = custom_thresholds or optimize_group_thresholds(
        y_test_list, baseline_probs, s_test_list, target_criteria=target_criteria
    )
    tuned_preds = [
        1 if p >= optimal_thresholds.get(s, threshold) else 0
        for p, s in zip(baseline_probs, s_test_list)
    ]
    tuned_fairness = compute_comprehensive_metrics(y_test_list, tuned_preds, s_test_list)

    return {
        "baseline": {
            "mitigation_type": "baseline",
            "title": "Baseline Standard Model",
            "thresholds": {g: threshold for g in dict.fromkeys(s_test_list)},
            "fairness": baseline_fairness,
        },
        "reweighted": {
            "mitigation_type": "reweighting",
            "title": "Sample Reweighting (In-Processing)",
            "thresholds": {g: threshold for g in dict.fromkeys(s_test_list)},
            "sample_weights_count": len(sample_weights),
            "fairness": reweighted_fairness,
        },
        "threshold_tuned": {
            "mitigation_type": "threshold_tuning",
            "title": "Group Threshold Tuning (Post-Processing)",
            "thresholds": optimal_thresholds,
            "fairness": tuned_fairness,
        },
    }


def format_audit_report(
    dataset_name: str,
    pipeline_results: Dict[str, Any],
    as_json: bool = False,
) -> str:
    """Format pipeline evaluation results as readable text or structured JSON model card."""
    if as_json:
        return json.dumps(
            {"dataset": dataset_name, "evaluation": pipeline_results},
            indent=2,
            sort_keys=False,
        )

    lines = [
        f"AI Governance Metrics Audit Report — {dataset_name}",
        "=" * 64,
    ]
    for key in ("baseline", "reweighted", "threshold_tuned"):
        section = pipeline_results[key]
        f = section["fairness"]
        lines.extend(
            [
                f"\n[{section['title']}]",
                f"  Accuracy:                {f['overall_accuracy']:.4f}",
                f"  Demographic Parity Gap:  {f['demographic_parity_gap']:.4f}",
                f"  Disparate Impact Ratio:  {f['demographic_parity_ratio']:.4f}",
                f"  Equal Opportunity Gap:   {f['equal_opportunity_gap']:.4f}",
                f"  Equalized Odds Gap:      {f['equalized_odds_gap']:.4f}",
                f"  Predictive Parity Gap:   {f['predictive_parity_gap']:.4f}",
                f"  Four-Fifths Compliant:   {'Yes' if f['is_four_fifths_compliant'] else 'No'}",
                f"  Thresholds:              {section['thresholds']}",
            ]
        )
    return "\n".join(lines)


__all__ = ["evaluate_pipeline", "format_audit_report", "_stratified_split"]
