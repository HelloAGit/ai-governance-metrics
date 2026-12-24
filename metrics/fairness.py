"""Core AI fairness and group performance metrics."""

from __future__ import annotations

from typing import Any, Dict, List, Sequence


def _to_list(values: Sequence[Any] | Any) -> List[Any]:
    """Convert Python sequences, NumPy arrays, or pandas Series to a plain list."""
    if hasattr(values, "tolist"):
        return list(values.tolist())
    return list(values)


def _validate_same_length(**arrays: List[Any]) -> None:
    lengths = {name: len(arr) for name, arr in arrays.items()}
    if len(set(lengths.values())) > 1:
        raise ValueError(f"Input arrays must have the same length, got {lengths}.")


def demographic_parity(y_pred: Sequence[int] | Any, sensitive: Sequence[Any] | Any) -> float:
    """Compute the Demographic Parity gap: max(P(y_pred=1|s)) - min(P(y_pred=1|s))."""
    preds = _to_list(y_pred)
    groups = _to_list(sensitive)
    _validate_same_length(y_pred=preds, sensitive=groups)

    counts: Dict[str, List[int]] = {}
    for pred, group in zip(preds, groups):
        key = str(group)
        if key not in counts:
            counts[key] = [0, 0]  # [total, positives]
        counts[key][0] += 1
        if int(pred) == 1:
            counts[key][1] += 1

    if not counts:
        return 0.0

    rates = [pos / total if total > 0 else 0.0 for total, pos in counts.values()]
    return abs(max(rates) - min(rates))


def disparate_impact_ratio(y_pred: Sequence[int] | Any, sensitive: Sequence[Any] | Any) -> float:
    """Compute Disparate Impact ratio (Four-Fifths Rule): min(rate) / max(rate)."""
    preds = _to_list(y_pred)
    groups = _to_list(sensitive)
    _validate_same_length(y_pred=preds, sensitive=groups)

    counts: Dict[str, List[int]] = {}
    for pred, group in zip(preds, groups):
        key = str(group)
        if key not in counts:
            counts[key] = [0, 0]
        counts[key][0] += 1
        if int(pred) == 1:
            counts[key][1] += 1

    if not counts:
        return 1.0

    rates = [pos / total if total > 0 else 0.0 for total, pos in counts.values()]
    max_rate = max(rates)
    min_rate = min(rates)
    return min_rate / max_rate if max_rate > 0 else 1.0


def equal_opportunity(
    y_true: Sequence[int] | Any,
    y_pred: Sequence[int] | Any,
    sensitive: Sequence[Any] | Any,
) -> float:
    """Compute the Equal Opportunity gap: max(TPR_s) - min(TPR_s)."""
    truths = _to_list(y_true)
    preds = _to_list(y_pred)
    groups = _to_list(sensitive)
    _validate_same_length(y_true=truths, y_pred=preds, sensitive=groups)

    counts: Dict[str, List[int]] = {}
    for actual, pred, group in zip(truths, preds, groups):
        key = str(group)
        if key not in counts:
            counts[key] = [0, 0]  # [actual_positives, true_positives]
        if int(actual) == 1:
            counts[key][0] += 1
            if int(pred) == 1:
                counts[key][1] += 1

    if not counts:
        return 0.0

    tprs = [tp / pos if pos > 0 else 0.0 for pos, tp in counts.values()]
    return abs(max(tprs) - min(tprs))


def equalized_odds(
    y_true: Sequence[int] | Any,
    y_pred: Sequence[int] | Any,
    sensitive: Sequence[Any] | Any,
) -> float:
    """Compute Equalized Odds gap: max(TPR gap, FPR gap)."""
    report = compute_comprehensive_metrics(y_true, y_pred, sensitive)
    return float(report["equalized_odds_gap"])


def predictive_parity(
    y_true: Sequence[int] | Any,
    y_pred: Sequence[int] | Any,
    sensitive: Sequence[Any] | Any,
) -> float:
    """Compute Predictive Parity gap: max(precision_s) - min(precision_s)."""
    report = compute_comprehensive_metrics(y_true, y_pred, sensitive)
    return float(report["predictive_parity_gap"])


def compute_comprehensive_metrics(
    y_true: Sequence[int] | Any,
    y_pred: Sequence[int] | Any,
    sensitive: Sequence[Any] | Any,
) -> Dict[str, Any]:
    """Compute full fairness evaluation report matching the web platform.

    Includes Demographic Parity gap and ratio (EEOC Four-Fifths Rule),
    Equal Opportunity gap, Equalized Odds gap, Predictive Parity gap,
    overall accuracy/precision/recall/selection rate, and per-group confusion matrices.
    """
    truths = [int(v) for v in _to_list(y_true)]
    preds = [int(v) for v in _to_list(y_pred)]
    sens = [str(v) for v in _to_list(sensitive)]
    _validate_same_length(y_true=truths, y_pred=preds, sensitive=sens)

    groups: Dict[str, Dict[str, Any]] = {}
    total_tp = total_fp = total_tn = total_fn = 0

    for actual, pred, group in zip(truths, preds, sens):
        if group not in groups:
            groups[group] = {
                "group": group,
                "count": 0,
                "positive_rate": 0.0,
                "tpr": 0.0,
                "fpr": 0.0,
                "precision": 0.0,
                "accuracy": 0.0,
                "tp": 0,
                "fp": 0,
                "tn": 0,
                "fn": 0,
            }

        g = groups[group]
        g["count"] += 1

        if actual == 1 and pred == 1:
            g["tp"] += 1
            total_tp += 1
        elif actual == 0 and pred == 1:
            g["fp"] += 1
            total_fp += 1
        elif actual == 0 and pred == 0:
            g["tn"] += 1
            total_tn += 1
        elif actual == 1 and pred == 0:
            g["fn"] += 1
            total_fn += 1

    positive_rates: List[float] = []
    tprs: List[float] = []
    fprs: List[float] = []
    precisions: List[float] = []

    for g in groups.values():
        total_pos_pred = g["tp"] + g["fp"]
        total_actual_pos = g["tp"] + g["fn"]
        total_actual_neg = g["tn"] + g["fp"]

        g["positive_rate"] = total_pos_pred / g["count"] if g["count"] > 0 else 0.0
        g["tpr"] = g["tp"] / total_actual_pos if total_actual_pos > 0 else 0.0
        g["fpr"] = g["fp"] / total_actual_neg if total_actual_neg > 0 else 0.0
        g["precision"] = g["tp"] / total_pos_pred if total_pos_pred > 0 else 0.0
        g["accuracy"] = (g["tp"] + g["tn"]) / g["count"] if g["count"] > 0 else 0.0

        positive_rates.append(g["positive_rate"])
        tprs.append(g["tpr"])
        fprs.append(g["fpr"])
        precisions.append(g["precision"])

    max_rate = max(positive_rates) if positive_rates else 0.0
    min_rate = min(positive_rates) if positive_rates else 0.0
    dp_gap = max_rate - min_rate
    dp_ratio = min_rate / max_rate if max_rate > 0 else 1.0

    eo_gap = (max(tprs) - min(tprs)) if tprs else 0.0
    fpr_gap = (max(fprs) - min(fprs)) if fprs else 0.0
    eq_odds_gap = max(eo_gap, fpr_gap)
    prec_gap = (max(precisions) - min(precisions)) if precisions else 0.0

    total = len(truths)
    overall_accuracy = (total_tp + total_tn) / total if total > 0 else 0.0
    overall_pos_pred = total_tp + total_fp
    overall_actual_pos = total_tp + total_fn
    overall_precision = total_tp / overall_pos_pred if overall_pos_pred > 0 else 0.0
    overall_recall = total_tp / overall_actual_pos if overall_actual_pos > 0 else 0.0
    overall_positive_rate = overall_pos_pred / total if total > 0 else 0.0

    return {
        "demographic_parity_gap": round(dp_gap, 4),
        "demographic_parity_ratio": round(dp_ratio, 4),
        "equal_opportunity_gap": round(eo_gap, 4),
        "equalized_odds_gap": round(eq_odds_gap, 4),
        "predictive_parity_gap": round(prec_gap, 4),
        "overall_accuracy": round(overall_accuracy, 4),
        "overall_precision": round(overall_precision, 4),
        "overall_recall": round(overall_recall, 4),
        "overall_positive_rate": round(overall_positive_rate, 4),
        "is_four_fifths_compliant": dp_ratio >= 0.8,
        "groups": groups,
    }
