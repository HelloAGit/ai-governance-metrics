# AI Governance Metrics

A Python library and interactive evaluation platform for fairness metrics, bias detection, bias mitigation, and risk-tier governance audits.

## Features

- **Fairness Metrics**: Demographic parity, disparate impact (EEOC Four-Fifths Rule), equal opportunity, equalized odds, predictive parity, and subgroup confusion matrices.
- **Bias Mitigation**: Sample reweighting (in-processing), baseline logistic training, and group threshold tuning (post-processing).
- **Risk-Tier Classification**: Predictive Shannon entropy, top-2 probability margin sampling, OOD scoring, and human-in-the-loop review triggers.
- **Benchmark Datasets & CLI**: Built-in synthetic benchmark datasets (credit lending, hiring, healthcare triage, criminal justice, higher education, auto insurance, fintech risk-tiering) plus custom CSV support.

## Python Library Installation

Install directly from the repository root:

```bash
pip install .
```

For editable development and test tooling:

```bash
pip install -e ".[dev]"
```

Or install directly from GitHub:

```bash
pip install git+https://github.com/HelloAGit/ai-governance-metrics.git
```

## Quickstart

```python
from metrics import (
    classify_risk_tier,
    demographic_parity,
    equal_opportunity,
    load_dataset,
    reweight_samples,
    train_baseline_model,
)
from metrics.evaluation import _stratified_split, evaluate_pipeline, format_audit_report

dataset = load_dataset("credit_lending")
X_train, X_test, y_train, y_test, s_train, s_test = _stratified_split(
    dataset["X"], dataset["y"], dataset["sensitive"], test_size=0.3
)

results = evaluate_pipeline(X_train, X_test, y_train, y_test, s_train, s_test)
print(format_audit_report(dataset["name"], results))
```

Run the CLI demo:

```bash
ai-gov-metrics --dataset credit_lending
ai-gov-metrics --csv path/to/data.csv --target label --sensitive group --json
```

Run the example script:

```bash
python examples/demo_pipeline.py
```

## Testing & Building Distributions

```bash
pytest
# or with standard library only:
python -m unittest discover -s tests -v

# Build wheel & source distribution:
python -m build
twine check dist/*
```

Tagging a release (e.g., `v0.1.0`) triggers `.github/workflows/python-package.yml` to run tests, build artifacts, and publish to PyPI via trusted publishing.

Before publishing, a PyPI project owner must configure a [trusted publisher](https://docs.pypi.org/trusted-publishers/adding-a-publisher/) for the existing project, or a pending publisher for a new project, with these exact values:

- PyPI project name: `ai-governance-metrics`
- Owner: `HelloAGit`
- Repository name: `ai-governance-metrics`
- Workflow name: `python-package.yml`
- Environment name: `pypi`

The environment name must match the publish job's GitHub environment. If PyPI reports `invalid-publisher`, check these settings on PyPI, then re-run the failed publish job. Updating the repository alone cannot configure PyPI's trusted publisher.
