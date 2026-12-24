import React from 'react';
import { ModelEvaluationResult, DatasetMeta, RiskTierSummary } from '../types';
import { FileText, Download, Printer, CheckCircle, AlertTriangle, ShieldCheck, X } from 'lucide-react';

interface AuditReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset: DatasetMeta;
  baseline: ModelEvaluationResult;
  activeResult: ModelEvaluationResult;
  riskSummary?: RiskTierSummary;
}

export const AuditReportModal: React.FC<AuditReportModalProps> = ({
  isOpen,
  onClose,
  dataset,
  baseline,
  activeResult,
  riskSummary
}) => {
  if (!isOpen) return null;

  const handleDownloadJSON = () => {
    const reportData = {
      title: 'AI Governance Model Fairness Audit Card',
      generatedAt: new Date().toISOString(),
      governanceFramework: 'NIST AI RMF / EU AI Act Conformity Assessment / EEOC Uniform Guidelines',
      regulatoryScenario: dataset.scenario,
      dataset: {
        id: dataset.id,
        name: dataset.name,
        task: dataset.task,
        sampleCount: dataset.data.length,
        sensitiveAttribute: dataset.sensitiveAttributeName,
        privilegedGroup: dataset.privilegedGroup,
        unprivilegedGroup: dataset.unprivilegedGroup,
        features: dataset.featureNames
      },
      baselineEvaluation: {
        demographicParityGap: baseline.fairness.demographicParityGap,
        disparateImpactRatio: baseline.fairness.demographicParityRatio,
        equalOpportunityGap: baseline.fairness.equalOpportunityGap,
        equalizedOddsGap: baseline.fairness.equalizedOddsGap,
        overallAccuracy: baseline.fairness.overallAccuracy,
        fourFifthsRuleCompliant: baseline.fairness.isFourFifthsCompliant
      },
      mitigatedEvaluation: {
        strategy: activeResult.title,
        demographicParityGap: activeResult.fairness.demographicParityGap,
        disparateImpactRatio: activeResult.fairness.demographicParityRatio,
        equalOpportunityGap: activeResult.fairness.equalOpportunityGap,
        equalizedOddsGap: activeResult.fairness.equalizedOddsGap,
        overallAccuracy: activeResult.fairness.overallAccuracy,
        fourFifthsRuleCompliant: activeResult.fairness.isFourFifthsCompliant,
        decisionThresholds: activeResult.thresholds
      },
      subgroupAudit: activeResult.fairness.groups,
      riskTierAssessment: riskSummary
        ? {
            naiveResidualRisk: riskSummary.naiveResidualRisk,
            naiveResidualScore: riskSummary.naiveResidualScore,
            effectiveResidualRisk: riskSummary.effectiveResidualRisk,
            effectiveResidualScore: riskSummary.effectiveResidualScore,
            humanReviewRatePct: riskSummary.reviewRatePct,
            tierCounts: riskSummary.tierCounts,
            oodCaptured: `${riskSummary.oodCapturedCount}/${riskSummary.oodCount}`,
            highSeverityCaptureRatePct: riskSummary.effectiveBiasAdjustedCapturePct,
            automationBiasFailures: riskSummary.automationBiasFailures,
            triggerBreakdown: riskSummary.triggerBreakdown
          }
        : undefined
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai_governance_audit_${dataset.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const isCompliant = activeResult.fairness.isFourFifthsCompliant;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-600 text-white rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                AI Model Governance & Fairness Audit Card
              </h3>
              <p className="text-xs text-slate-500">
                EU AI Act & EEOC Uniform Guidelines on Employee Selection Procedures Compliance Report
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700">
          {/* Executive Summary Banner */}
          <div
            className={`p-4 rounded-xl border flex items-start space-x-3.5 ${
              isCompliant
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : 'bg-amber-50/80 border-amber-200 text-amber-900'
            }`}
          >
            {isCompliant ? (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <h4 className="font-bold text-sm">
                Compliance Status:{' '}
                {isCompliant
                  ? 'Four-Fifths Rule & Fairness Thresholds Satisfied'
                  : 'Action Required — Disparate Impact Detected'}
              </h4>
              <p className="text-xs mt-1 leading-relaxed opacity-90">
                Under the current {activeResult.title} policy, the model exhibits a Disparate Impact
                Ratio of {(activeResult.fairness.demographicParityRatio * 100).toFixed(1)}% (EEOC 80%
                threshold). Demographic parity gap is reduced to{' '}
                {(activeResult.fairness.demographicParityGap * 100).toFixed(1)}% and equal opportunity
                gap to {(activeResult.fairness.equalOpportunityGap * 100).toFixed(1)}%.
              </p>
            </div>
          </div>

          {/* Model & Dataset Metadata */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2.5">
              1. System & Dataset Specification
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">Dataset Cohort</span>
                <span className="font-semibold text-slate-800">{dataset.name}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Sensitive Attribute</span>
                <span className="font-semibold text-indigo-700">{dataset.sensitiveAttributeName}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Classification Objective</span>
                <span className="font-semibold text-slate-800">{dataset.task}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Privileged Group</span>
                <span className="font-semibold text-slate-800">{dataset.privilegedGroup}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Protected / Unprivileged</span>
                <span className="font-semibold text-slate-800">{dataset.unprivilegedGroup}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Active Policy</span>
                <span className="font-semibold text-slate-800">{activeResult.title}</span>
              </div>
            </div>

            {dataset.scenario && (
              <div className="mt-2.5 p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 text-xs">
                <span className="font-bold text-indigo-900 block mb-1">
                  Regulatory Mandate: {dataset.scenario.regulatoryDomain}
                </span>
                <p className="text-indigo-800 leading-relaxed">
                  {dataset.scenario.baselineHarm}
                </p>
              </div>
            )}
          </div>

          {/* Comparative Audit Table */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2.5">
              2. Algorithmic Impact Assessment
            </h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/70 border-b border-slate-200 font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Metric Standard</th>
                    <th className="py-2.5 px-3">Regulatory Benchmark</th>
                    <th className="py-2.5 px-3">Baseline</th>
                    <th className="py-2.5 px-3 font-bold text-indigo-700">Mitigated Post-Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-3 font-medium">Demographic Parity Gap</td>
                    <td className="py-2.5 px-3 text-slate-500">&le; 0.05</td>
                    <td className="py-2.5 px-3">{(baseline.fairness.demographicParityGap * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-bold text-indigo-700">
                      {(activeResult.fairness.demographicParityGap * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-medium">Disparate Impact Ratio</td>
                    <td className="py-2.5 px-3 text-slate-500">&ge; 80.0% (4/5ths Rule)</td>
                    <td className="py-2.5 px-3">{(baseline.fairness.demographicParityRatio * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-bold text-indigo-700">
                      {(activeResult.fairness.demographicParityRatio * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-medium">Equal Opportunity Gap (TPR)</td>
                    <td className="py-2.5 px-3 text-slate-500">&le; 0.05</td>
                    <td className="py-2.5 px-3">{(baseline.fairness.equalOpportunityGap * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-bold text-indigo-700">
                      {(activeResult.fairness.equalOpportunityGap * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-medium">Overall Accuracy</td>
                    <td className="py-2.5 px-3 text-slate-500">Preserve Model Utility</td>
                    <td className="py-2.5 px-3">{(baseline.fairness.overallAccuracy * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-bold text-indigo-700">
                      {(activeResult.fairness.overallAccuracy * 100).toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Subgroup Breakdown Table */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2.5">
              3. Demographic Subgroup Audit Summary
            </h4>
            <div className="grid grid-cols-2 gap-3">
              {Object.values(activeResult.fairness.groups).map((g) => (
                <div key={g.group} className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-900 text-xs">{g.group}</span>
                  <div className="grid grid-cols-2 gap-2 mt-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Selection Rate:</span>
                      <span className="font-semibold text-slate-800">{(g.positiveRate * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">True Pos. (TPR):</span>
                      <span className="font-semibold text-emerald-700">{(g.tpr * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">False Pos. (FPR):</span>
                      <span className="font-semibold text-slate-800">{(g.fpr * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Subgroup Accuracy:</span>
                      <span className="font-semibold text-slate-800">{(g.accuracy * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {riskSummary && (
            <div>
              <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2.5">
                4. Risk-Tier Classifier &amp; Residual Risk Summary
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px]">
                <div>
                  <span className="text-slate-400 block font-medium">Effective Residual</span>
                  <span className="font-bold text-slate-900">
                    {riskSummary.effectiveResidualRisk} ({riskSummary.effectiveResidualScore}/100)
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">HITL Queue Rate</span>
                  <span className="font-bold text-indigo-700">
                    {riskSummary.reviewRatePct}% ({riskSummary.totalReviewCount}/{riskSummary.totalCases})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">OOD Escalated</span>
                  <span className="font-bold text-slate-900">
                    {riskSummary.oodCapturedCount}/{riskSummary.oodCount}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Automation Bias Misses</span>
                  <span className="font-bold text-rose-700">
                    {riskSummary.automationBiasFailures} cases
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Export compliant with IEEE 7003 & NIST SP 1270 AI Standards
          </span>
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
              Print Card
            </button>
            <button
              onClick={handleDownloadJSON}
              className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Export JSON Audit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
