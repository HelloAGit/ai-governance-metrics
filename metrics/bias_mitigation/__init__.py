"""Bias mitigation subpackage (re-exports from ``metrics.mitigation``)."""

from metrics.mitigation import (
    SimpleLogisticRegression,
    optimize_group_thresholds,
    reweight_samples,
    train_baseline_model,
    train_reweighted_model,
)

__all__ = [
    "SimpleLogisticRegression",
    "reweight_samples",
    "train_baseline_model",
    "train_reweighted_model",
    "optimize_group_thresholds",
]
