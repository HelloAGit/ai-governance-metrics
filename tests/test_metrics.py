"""Unit tests for the AI Governance Metrics Python library."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from metrics import (
    classify_risk_tier,
    compute_comprehensive_metrics,
    demographic_parity,
    disparate_impact_ratio,
    equal_opportunity,
    equalized_odds,
    evaluate_pipeline,
    format_audit_report,
    generate_synthetic_dataset,
    load_dataset,
    margin_score,
    optimize_group_thresholds,
    predictive_parity,
    reweight_samples,
    save_dataset_csv,
    shannon_entropy,
    train_baseline_model,
)
from metrics.bias_mitigation import reweight_samples as bias_reweight_samples
from metrics.cli import main as cli_main
from metrics.evaluation import _stratified_split


class TestFairnessMetrics(unittest.TestCase):
    def test_demographic_parity_and_disparate_impact(self) -> None:
        y_pred = [1, 1, 1, 0, 1, 0, 0, 0]
        sensitive = ["A", "A", "A", "A", "B", "B", "B", "B"]

        self.assertAlmostEqual(demographic_parity(y_pred, sensitive), 0.5, places=4)
        self.assertAlmostEqual(disparate_impact_ratio(y_pred, sensitive), 1.0 / 3.0, places=4)

    def test_equal_opportunity_and_equalized_odds(self) -> None:
        y_true = [1, 1, 0, 0, 1, 1, 0, 0]
        y_pred = [1, 1, 0, 0, 1, 0, 1, 0]
        sensitive = ["A", "A", "A", "A", "B", "B", "B", "B"]

        self.assertAlmostEqual(equal_opportunity(y_true, y_pred, sensitive), 0.5, places=4)
        self.assertAlmostEqual(equalized_odds(y_true, y_pred, sensitive), 0.5, places=4)
        self.assertAlmostEqual(predictive_parity(y_true, y_pred, sensitive), 0.5, places=4)

    def test_comprehensive_metrics_report(self) -> None:
        y_true = [1, 0, 1, 0, 1, 0, 1, 0]
        y_pred = [1, 0, 1, 0, 1, 0, 1, 0]
        sensitive = ["A", "A", "A", "A", "B", "B", "B", "B"]

        report = compute_comprehensive_metrics(y_true, y_pred, sensitive)
        self.assertEqual(report["demographic_parity_gap"], 0.0)
        self.assertEqual(report["equal_opportunity_gap"], 0.0)
        self.assertEqual(report["overall_accuracy"], 1.0)
        self.assertTrue(report["is_four_fifths_compliant"])
        self.assertIn("A", report["groups"])
        self.assertIn("B", report["groups"])

    def test_length_mismatch_raises(self) -> None:
        with self.assertRaises(ValueError):
            demographic_parity([1, 0], ["A"])


class TestMitigationAndPipeline(unittest.TestCase):
    def test_reweight_samples_balances_buckets(self) -> None:
        X = [[1.0], [2.0], [3.0], [4.0], [5.0], [6.0]]
        y = [1, 1, 1, 0, 1, 0]
        sensitive = ["A", "A", "A", "A", "B", "B"]
        weights = list(reweight_samples(X, y, sensitive))
        self.assertEqual(len(weights), 6)
        self.assertAlmostEqual(sum(weights), 6.0, places=4)
        # Underrepresented (A, 0) bucket gets higher weight than majority (A, 1) bucket
        self.assertGreater(weights[3], weights[0])
        # Re-export compatibility
        self.assertEqual(list(bias_reweight_samples(X, y, sensitive)), weights)

    def test_pipeline_and_report_pure_python(self) -> None:
        dataset = load_dataset("credit_lending")
        X_train, X_test, y_train, y_test, s_train, s_test = _stratified_split(
            dataset["X"], dataset["y"], dataset["sensitive"], test_size=0.3
        )
        results = evaluate_pipeline(
            X_train,
            X_test,
            y_train,
            y_test,
            s_train,
            s_test,
            use_sklearn=False,
        )
        self.assertIn("baseline", results)
        self.assertIn("reweighted", results)
        self.assertIn("threshold_tuned", results)
        self.assertGreater(results["baseline"]["fairness"]["overall_accuracy"], 0.6)

        text_report = format_audit_report(dataset["name"], results)
        self.assertIn("Baseline Standard Model", text_report)

        json_report = format_audit_report(dataset["name"], results, as_json=True)
        parsed = json.loads(json_report)
        self.assertEqual(parsed["dataset"], dataset["name"])

    def test_threshold_optimization_and_baseline_model(self) -> None:
        dataset = generate_synthetic_dataset(bias_strength=0.4, sample_size=120)
        model = train_baseline_model(dataset["X"][:80], dataset["y"][:80], use_sklearn=False)
        probs = [row[1] for row in model.predict_proba(dataset["X"][80:])]
        thresholds = optimize_group_thresholds(
            dataset["y"][80:], probs, dataset["sensitive"][80:], target_criteria="equal_opportunity"
        )
        self.assertEqual(len(thresholds), 2)
        for th in thresholds.values():
            self.assertGreaterEqual(th, 0.25)
            self.assertLessEqual(th, 0.75)


class TestRiskAndDatasets(unittest.TestCase):
    def test_entropy_and_margin(self) -> None:
        self.assertAlmostEqual(shannon_entropy(0.5), 1.0, places=3)
        self.assertLess(shannon_entropy(0.99), 0.1)
        self.assertEqual(margin_score(0.5), 0.0)
        self.assertEqual(margin_score(0.8), 0.6)

    def test_classify_risk_tier(self) -> None:
        probs = [0.5, 0.95, 0.48]
        X_scaled = [[2.5, 2.6], [0.1, 0.2], [0.3, -0.2]]
        severities = [0.85, 0.2, 0.75]
        disparities = [True, False, False]

        tiers, review, triggers = classify_risk_tier(probs, X_scaled, severities, disparities)
        self.assertEqual(tiers[0], "High")
        self.assertTrue(review[0])
        self.assertIn("OOD Edge Case", triggers[0])
        self.assertIn("Black-Box Disparity", triggers[0])
        self.assertEqual(tiers[1], "Low")
        self.assertFalse(review[1])
        self.assertIn("Margin + High Severity", triggers[2])

    def test_save_dataset_and_cli(self) -> None:
        dataset = load_dataset("fintech_risk_tier")
        with tempfile.TemporaryDirectory() as tmp:
            csv_path = Path(tmp) / "fintech.csv"
            save_dataset_csv(dataset, csv_path)
            self.assertTrue(csv_path.exists())
            rc = cli_main(
                [
                    "--csv",
                    str(csv_path),
                    "--target",
                    dataset["target_name"],
                    "--sensitive",
                    dataset["sensitive_attribute"],
                    "--json",
                ]
            )
            self.assertEqual(rc, 0)


if __name__ == "__main__":
    unittest.main()
