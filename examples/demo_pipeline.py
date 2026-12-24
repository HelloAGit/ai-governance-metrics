"""Runnable demo reproducing the AI Governance Metrics web pipeline."""

from metrics import (
    classify_risk_tier,
    demographic_parity,
    equal_opportunity,
    load_dataset,
    reweight_samples,
    train_baseline_model,
)
from metrics.evaluation import _stratified_split, evaluate_pipeline, format_audit_report


def main() -> None:
    dataset = load_dataset("credit_lending")
    X_train, X_test, y_train, y_test, s_train, s_test = _stratified_split(
        dataset["X"], dataset["y"], dataset["sensitive"], test_size=0.3
    )

    # Direct metric & mitigation calls (matching PythonCodeModal)
    baseline_model = train_baseline_model(X_train, y_train)
    baseline_probs = [row[1] for row in baseline_model.predict_proba(X_test)]
    y_pred_baseline = [1 if p >= 0.5 else 0 for p in baseline_probs]

    print(f"[Baseline] Demographic Parity Gap: {demographic_parity(y_pred_baseline, s_test):.3f}")
    print(f"[Baseline] Equal Opportunity Gap:  {equal_opportunity(y_test, y_pred_baseline, s_test):.3f}")

    weights_train = reweight_samples(X_train, y_train, s_train)
    reweighted_model = train_baseline_model(X_train, y_train, sample_weight=weights_train)
    y_pred_reweighted = [1 if row[1] >= 0.5 else 0 for row in reweighted_model.predict_proba(X_test)]

    print(f"[Reweighted] Demographic Parity Gap: {demographic_parity(y_pred_reweighted, s_test):.3f}")
    print(f"[Reweighted] Equal Opportunity Gap:  {equal_opportunity(y_test, y_pred_reweighted, s_test):.3f}")

    # Full comparison pipeline
    report = evaluate_pipeline(X_train, X_test, y_train, y_test, s_train, s_test)
    print()
    print(format_audit_report(dataset["name"], report))

    # Example risk-tier classification
    dummy_scaled = [[0.2, -0.1, 0.3, 0.0] for _ in baseline_probs]
    severities = [0.6 if p < 0.5 else 0.35 for p in baseline_probs]
    disparities = [s == "Unprivileged (Group B)" for s in s_test]
    tiers, review_required, _ = classify_risk_tier(
        baseline_probs, dummy_scaled, severities, disparities
    )
    print(
        f"\nRisk Tiers -> High: {tiers.count('High')}, "
        f"Medium: {tiers.count('Medium')}, Low: {tiers.count('Low')} | "
        f"HITL Review Required: {sum(review_required)}/{len(review_required)}"
    )


if __name__ == "__main__":
    main()
