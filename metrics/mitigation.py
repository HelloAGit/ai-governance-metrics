"""Bias mitigation strategies: sample reweighting, baseline training, and threshold tuning."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Sequence, Tuple


def _to_list(values: Sequence[Any] | Any) -> List[Any]:
    if hasattr(values, "tolist"):
        return list(values.tolist())
    return list(values)


def _to_matrix(X: Any) -> List[List[float]]:
    """Convert a pandas DataFrame, NumPy 2D array, or list of lists to List[List[float]]."""
    if hasattr(X, "to_numpy"):
        return [[float(v) for v in row] for row in X.to_numpy().tolist()]
    if hasattr(X, "tolist"):
        raw = X.tolist()
        return [[float(v) for v in row] for row in raw]
    return [[float(v) for v in row] for row in X]


def _sigmoid(z: float) -> float:
    if z < -45.0:
        return 0.0
    if z > 45.0:
        return 1.0
    return 1.0 / (1.0 + math.exp(-z))


class SimpleLogisticRegression:
    """Pure-Python standardized logistic regression fallback when scikit-learn is unavailable."""

    def __init__(
        self,
        epochs: int = 180,
        learning_rate: float = 0.08,
        l2_reg: float = 0.001,
    ) -> None:
        self.epochs = epochs
        self.learning_rate = learning_rate
        self.l2_reg = l2_reg
        self.means_: List[float] = []
        self.stds_: List[float] = []
        self.weights_: List[float] = []
        self.bias_: float = 0.0

    def fit(
        self,
        X: Any,
        y: Sequence[int] | Any,
        sample_weight: Optional[Sequence[float] | Any] = None,
    ) -> "SimpleLogisticRegression":
        rows = _to_matrix(X)
        targets = [float(v) for v in _to_list(y)]
        n = len(rows)
        if n == 0:
            raise ValueError("Cannot fit model on empty dataset.")
        d = len(rows[0])

        if sample_weight is None:
            weights_in = [1.0] * n
        else:
            weights_in = [float(w) for w in _to_list(sample_weight)]
            if len(weights_in) != n:
                raise ValueError("sample_weight length must match number of training rows.")

        self.means_ = []
        self.stds_ = []
        for col in range(d):
            vals = [row[col] for row in rows]
            mean = sum(vals) / n
            variance = sum((v - mean) ** 2 for v in vals) / n
            std = math.sqrt(variance) or 1.0
            self.means_.append(mean)
            self.stds_.append(std)

        scaled = [
            [(row[col] - self.means_[col]) / self.stds_[col] for col in range(d)]
            for row in rows
        ]

        self.weights_ = [0.0] * d
        self.bias_ = 0.0
        total_weight = sum(weights_in) or float(n)

        for _ in range(self.epochs):
            grad_w = [0.0] * d
            grad_b = 0.0
            for i in range(n):
                x_i = scaled[i]
                z = self.bias_ + sum(self.weights_[c] * x_i[c] for c in range(d))
                err = (_sigmoid(z) - targets[i]) * weights_in[i]
                grad_b += err
                for c in range(d):
                    grad_w[c] += err * x_i[c]

            self.bias_ -= self.learning_rate * (grad_b / total_weight)
            for c in range(d):
                self.weights_[c] -= self.learning_rate * (
                    grad_w[c] / total_weight + self.l2_reg * self.weights_[c]
                )

        return self

    def predict_proba(self, X: Any) -> List[List[float]]:
        rows = _to_matrix(X)
        d = len(self.weights_)
        probs: List[List[float]] = []
        for row in rows:
            z = self.bias_
            for c in range(d):
                z += self.weights_[c] * ((row[c] - self.means_[c]) / self.stds_[c])
            p1 = _sigmoid(z)
            probs.append([1.0 - p1, p1])
        return probs

    def predict(self, X: Any, threshold: float = 0.5) -> List[int]:
        return [1 if row[1] >= threshold else 0 for row in self.predict_proba(X)]


def train_baseline_model(
    X_train: Any,
    y_train: Sequence[int] | Any,
    sample_weight: Optional[Sequence[float] | Any] = None,
    use_sklearn: bool = True,
) -> Any:
    """Train a standardized Logistic Regression classifier.

    Uses scikit-learn when available (supporting ``model.predict_proba(X_test)[:, 1]``)
    and falls back to :class:`SimpleLogisticRegression` in pure-Python environments.
    """
    if use_sklearn:
        try:
            from sklearn.linear_model import LogisticRegression
            from sklearn.pipeline import Pipeline
            from sklearn.preprocessing import StandardScaler

            model = Pipeline(
                [
                    ("scaler", StandardScaler()),
                    ("classifier", LogisticRegression(max_iter=1000, random_state=42)),
                ]
            )
            fit_kwargs: Dict[str, Any] = {}
            if sample_weight is not None:
                fit_kwargs["classifier__sample_weight"] = sample_weight
            model.fit(X_train, y_train, **fit_kwargs)
            return model
        except ImportError:
            pass

    fallback = SimpleLogisticRegression()
    fallback.fit(X_train, y_train, sample_weight=sample_weight)
    return fallback


def reweight_samples(
    X: Any,
    y: Sequence[int] | Any,
    sensitive: Sequence[Any] | Any,
) -> Any:
    """Calculate inverse-frequency sample weights across (sensitive group, label) buckets.

    Returns a NumPy float array when NumPy is installed, otherwise a Python ``list[float]``.
    """
    del X  # Accepted for API parity with documented signature reweight_samples(X, y, sensitive)
    labels = [int(v) for v in _to_list(y)]
    groups = [str(v) for v in _to_list(sensitive)]
    if len(labels) != len(groups):
        raise ValueError("y and sensitive must have the same length.")

    n = len(labels)
    if n == 0:
        return []

    counts: Dict[Tuple[str, int], int] = {}
    for g, label in zip(groups, labels):
        key = (g, label)
        counts[key] = counts.get(key, 0) + 1

    num_groups = len(set(groups))
    num_classes = len(set(labels)) or 2
    expected_per_bucket = n / (num_groups * num_classes)

    weights = [expected_per_bucket / counts[(g, label)] for g, label in zip(groups, labels)]
    try:
        import numpy as np

        return np.asarray(weights, dtype=float)
    except ImportError:
        return weights


def train_reweighted_model(
    X_train: Any,
    y_train: Sequence[int] | Any,
    sensitive_train: Sequence[Any] | Any,
    use_sklearn: bool = True,
) -> Tuple[Any, Any]:
    """Compute fairness sample weights and train a reweighted baseline classifier."""
    weights = reweight_samples(X_train, y_train, sensitive_train)
    model = train_baseline_model(X_train, y_train, sample_weight=weights, use_sklearn=use_sklearn)
    return model, weights


def optimize_group_thresholds(
    y_true: Sequence[int] | Any,
    y_prob: Sequence[float] | Any,
    sensitive: Sequence[Any] | Any,
    target_criteria: str = "equal_opportunity",
) -> Dict[str, float]:
    """Grid-search per-group decision thresholds in [0.25, 0.75] to balance fairness and accuracy."""
    truths = [int(v) for v in _to_list(y_true)]
    probs = [float(v) for v in _to_list(y_prob)]
    groups_raw = [str(v) for v in _to_list(sensitive)]
    if not (len(truths) == len(probs) == len(groups_raw)):
        raise ValueError("y_true, y_prob, and sensitive must have the same length.")

    unique_groups = list(dict.fromkeys(groups_raw))
    default_thresholds = {g: 0.5 for g in unique_groups}
    if len(unique_groups) != 2:
        return default_thresholds

    if target_criteria not in {"equal_opportunity", "demographic_parity"}:
        raise ValueError("target_criteria must be 'equal_opportunity' or 'demographic_parity'.")

    g_a, g_b = unique_groups
    records_a = [(a, p) for a, p, g in zip(truths, probs, groups_raw) if g == g_a]
    records_b = [(a, p) for a, p, g in zip(truths, probs, groups_raw) if g == g_b]
    candidates = [round(0.25 + 0.05 * step, 2) for step in range(11)]

    best_cost = float("inf")
    best_thresholds = {g_a: 0.5, g_b: 0.5}
    total = len(truths) or 1

    for t_a in candidates:
        for t_b in candidates:
            if target_criteria == "equal_opportunity":
                pos_a = [p for a, p in records_a if a == 1]
                pos_b = [p for a, p in records_b if a == 1]
                metric_a = sum(1 for p in pos_a if p >= t_a) / len(pos_a) if pos_a else 0.0
                metric_b = sum(1 for p in pos_b if p >= t_b) / len(pos_b) if pos_b else 0.0
            else:
                metric_a = (
                    sum(1 for _, p in records_a if p >= t_a) / len(records_a) if records_a else 0.0
                )
                metric_b = (
                    sum(1 for _, p in records_b if p >= t_b) / len(records_b) if records_b else 0.0
                )

            correct = sum(1 for a, p in records_a if (1 if p >= t_a else 0) == a)
            correct += sum(1 for a, p in records_b if (1 if p >= t_b else 0) == a)
            acc = correct / total
            gap = abs(metric_a - metric_b)
            cost = gap * 2.5 + (1.0 - acc) + abs(t_a - 0.5) * 0.1 + abs(t_b - 0.5) * 0.1

            if cost < best_cost:
                best_cost = cost
                best_thresholds = {g_a: t_a, g_b: t_b}

    return best_thresholds
