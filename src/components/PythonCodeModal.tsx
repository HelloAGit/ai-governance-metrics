import React, { useState } from 'react';
import { Code2, Copy, Check, X } from 'lucide-react';
import { DatasetMeta } from '../types';

interface PythonCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset: DatasetMeta;
}

export const PythonCodeModal: React.FC<PythonCodeModalProps> = ({ isOpen, onClose, dataset }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const pythonSnippet = `# ==========================================================
# AI Governance Metrics: Fairness Evaluation & Mitigation
# Using HelloAGit/ai-governance-metrics package
# ==========================================================
import pandas as pd
from sklearn.model_selection import train_test_split
from metrics import demographic_parity, equal_opportunity
from metrics.mitigation import train_baseline_model, reweight_samples

# 1. Load dataset
# Dataset: ${dataset.name}
# Target: ${dataset.targetLabelName} | Sensitive: ${dataset.sensitiveAttributeName}
df = pd.read_csv("data/${dataset.id}.csv")
y = df["${dataset.targetLabelName}"]
s = df["${dataset.sensitiveAttributeName}"]
X = df.drop(columns=["${dataset.targetLabelName}", "${dataset.sensitiveAttributeName}"])

# 2. Train/Test Stratified Split
X_train, X_test, y_train, y_test, s_train, s_test = train_test_split(
    X, y, s, test_size=0.3, random_state=42, stratify=y
)

# 3. Train Baseline Standard Classifier
baseline_model = train_baseline_model(X_train, y_train)
y_pred_baseline = (baseline_model.predict_proba(X_test)[:, 1] >= 0.5).astype(int)

# 4. Compute Baseline Fairness Disparities
dp_baseline = demographic_parity(y_pred_baseline, s_test)
eo_baseline = equal_opportunity(y_test, y_pred_baseline, s_test)
print(f"[Baseline] Demographic Parity Gap: {dp_baseline:.3f}")
print(f"[Baseline] Equal Opportunity Gap:  {eo_baseline:.3f}")

# 5. In-Processing Mitigation: Sample Reweighting
weights_train = reweight_samples(X_train, y_train, s_train)
reweighted_model = train_baseline_model(X_train, y_train, sample_weight=weights_train)
y_pred_reweighted = (reweighted_model.predict_proba(X_test)[:, 1] >= 0.5).astype(int)

dp_reweighted = demographic_parity(y_pred_reweighted, s_test)
eo_reweighted = equal_opportunity(y_test, y_pred_reweighted, s_test)
print(f"[Reweighted] Demographic Parity Gap: {dp_reweighted:.3f}")
print(f"[Reweighted] Equal Opportunity Gap:  {eo_reweighted:.3f}")

# 6. Risk-Tier Classifier with Human-Review Conditions
import numpy as np

def shannon_entropy(p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return -(p * np.log2(p) + (1 - p) * np.log2(1 - p))

def classify_risk_tier(probs, X_scaled, severity_scores, disparity_mask,
                       entropy_th=0.85, margin_th=0.30, severity_th=0.58, ood_th=2.15):
    entropy = shannon_entropy(probs)
    margin = np.abs(2 * probs - 1)  # |p_1 - p_2| top-2 margin sampling
    ood_z = np.sqrt(np.mean(X_scaled ** 2, axis=1))

    tiers, review_required, triggers = [], [], []
    for i in range(len(probs)):
        reasons = []
        inherent = 38 * severity_scores[i] + 22 * entropy[i] + 20 * min(1, ood_z[i] / 3.0) + (12 if disparity_mask[i] else 0)
        tier = "High" if inherent >= 62 else ("Medium" if inherent >= 40 or margin[i] <= 0.42 else "Low")
        if tier == "High": reasons.append("High Risk Tier")
        if ood_z[i] >= ood_th: reasons.append("OOD Edge Case")
        if entropy[i] >= entropy_th: reasons.append("High Entropy")
        if margin[i] <= margin_th and severity_scores[i] >= severity_th: reasons.append("Margin + High Severity")
        if disparity_mask[i]: reasons.append("Black-Box Disparity")
        tiers.append(tier)
        review_required.append(len(reasons) > 0)
        triggers.append(reasons)
    return tiers, review_required, triggers
`;

  const handleCopy = () => {
    navigator.clipboard.writeText(pythonSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-indigo-600 text-white rounded-lg">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Python Script (`metrics` package)</h3>
              <p className="text-[11px] text-slate-500">
                Reproduce this evaluation pipeline using the core Python library
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-hidden">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-mono text-slate-500">demo_pipeline.py</span>
            <button
              onClick={handleCopy}
              className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 mr-1.5" /> Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500 mr-1.5" /> Copy Code
                </>
              )}
            </button>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed max-h-[60vh]">
            <code>{pythonSnippet}</code>
          </pre>
        </div>

        <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
