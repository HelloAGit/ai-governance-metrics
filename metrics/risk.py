"""Risk-tier classification with uncertainty, margin sampling, OOD, and HITL triggers."""

from __future__ import annotations

import math
from typing import Any, List, Sequence, Tuple


def _to_list(values: Sequence[Any] | Any) -> List[Any]:
    if hasattr(values, "tolist"):
        return list(values.tolist())
    return list(values)


def _to_matrix(X: Any) -> List[List[float]]:
    if hasattr(X, "to_numpy"):
        return [[float(v) for v in row] for row in X.to_numpy().tolist()]
    if hasattr(X, "tolist"):
        return [[float(v) for v in row] for row in X.tolist()]
    return [[float(v) for v in row] for row in X]


def shannon_entropy(probs: float | Sequence[float] | Any) -> float | List[float]:
    """Compute binary predictive Shannon entropy H(p) in bits [0, 1].

    Accepts a single float or a sequence/array of probabilities.
    """

    def _entropy_scalar(p: float) -> float:
        clamped = max(1e-6, min(1.0 - 1e-6, float(p)))
        return round(-(clamped * math.log2(clamped) + (1.0 - clamped) * math.log2(1.0 - clamped)), 4)

    if isinstance(probs, (int, float)):
        return _entropy_scalar(float(probs))
    return [_entropy_scalar(p) for p in _to_list(probs)]


def margin_score(probs: float | Sequence[float] | Any) -> float | List[float]:
    """Compute top-2 probability margin sampling M(p) = |p_1 - p_2| = |2p - 1|."""

    def _margin_scalar(p: float) -> float:
        return round(abs(2.0 * float(p) - 1.0), 4)

    if isinstance(probs, (int, float)):
        return _margin_scalar(float(probs))
    return [_margin_scalar(p) for p in _to_list(probs)]


def classify_risk_tier(
    probs: Sequence[float] | Any,
    X_scaled: Any,
    severity_scores: Sequence[float] | Any,
    disparity_mask: Sequence[bool] | Any,
    entropy_th: float = 0.85,
    margin_th: float = 0.30,
    severity_th: float = 0.58,
    ood_th: float = 2.15,
) -> Tuple[List[str], List[bool], List[List[str]]]:
    """Assign risk tiers and human-in-the-loop review triggers for each scored record.

    Returns ``(tiers, review_required, triggers)`` matching the snippet displayed in the app.
    """
    prob_list = [float(p) for p in _to_list(probs)]
    features = _to_matrix(X_scaled)
    severities = [float(s) for s in _to_list(severity_scores)]
    disparities = [bool(d) for d in _to_list(disparity_mask)]

    n = len(prob_list)
    if not (len(features) == len(severities) == len(disparities) == n):
        raise ValueError("probs, X_scaled, severity_scores, and disparity_mask must align in length.")

    entropies = shannon_entropy(prob_list)
    margins = margin_score(prob_list)
    assert isinstance(entropies, list) and isinstance(margins, list)

    tiers: List[str] = []
    review_required: List[bool] = []
    triggers: List[List[str]] = []

    for i in range(n):
        row = features[i]
        ood_z = math.sqrt(sum(v * v for v in row) / len(row)) if row else 0.0
        reasons: List[str] = []

        inherent = (
            38.0 * severities[i]
            + 22.0 * entropies[i]
            + 20.0 * min(1.0, ood_z / 3.0)
            + (12.0 if disparities[i] else 0.0)
        )
        if inherent >= 62.0:
            tier = "High"
        elif inherent >= 40.0 or margins[i] <= 0.42:
            tier = "Medium"
        else:
            tier = "Low"

        if tier == "High":
            reasons.append("High Risk Tier")
        if ood_z >= ood_th:
            reasons.append("OOD Edge Case")
        if entropies[i] >= entropy_th:
            reasons.append("High Entropy")
        if margins[i] <= margin_th and severities[i] >= severity_th:
            reasons.append("Margin + High Severity")
        if disparities[i]:
            reasons.append("Black-Box Disparity")

        tiers.append(tier)
        review_required.append(len(reasons) > 0)
        triggers.append(reasons)

    return tiers, review_required, triggers
