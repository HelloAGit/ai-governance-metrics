"""AI Governance Metrics: fairness metrics, bias detection, mitigation, and risk-tiering."""

from metrics.datasets import (
    DATASET_BUILDERS,
    generate_synthetic_dataset,
    get_auto_insurance_dataset,
    get_credit_dataset,
    get_criminal_justice_dataset,
    get_fintech_risk_tier_dataset,
    get_healthcare_dataset,
    get_higher_education_dataset,
    get_hiring_dataset,
    load_dataset,
    save_dataset_csv,
)
from metrics.evaluation import evaluate_pipeline, format_audit_report
from metrics.fairness import (
    compute_comprehensive_metrics,
    demographic_parity,
    disparate_impact_ratio,
    equal_opportunity,
    equalized_odds,
    predictive_parity,
)
from metrics.mitigation import (
    SimpleLogisticRegression,
    optimize_group_thresholds,
    reweight_samples,
    train_baseline_model,
    train_reweighted_model,
)
from metrics.risk import classify_risk_tier, margin_score, shannon_entropy

__version__ = "0.1.0"

__all__ = [
    "__version__",
    "demographic_parity",
    "equal_opportunity",
    "equalized_odds",
    "predictive_parity",
    "disparate_impact_ratio",
    "compute_comprehensive_metrics",
    "reweight_samples",
    "train_baseline_model",
    "train_reweighted_model",
    "optimize_group_thresholds",
    "SimpleLogisticRegression",
    "shannon_entropy",
    "margin_score",
    "classify_risk_tier",
    "evaluate_pipeline",
    "format_audit_report",
    "DATASET_BUILDERS",
    "load_dataset",
    "save_dataset_csv",
    "get_credit_dataset",
    "get_hiring_dataset",
    "get_healthcare_dataset",
    "get_criminal_justice_dataset",
    "get_higher_education_dataset",
    "get_auto_insurance_dataset",
    "get_fintech_risk_tier_dataset",
    "generate_synthetic_dataset",
]
