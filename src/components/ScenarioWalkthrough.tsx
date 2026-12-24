import React from 'react';
import { DatasetMeta, ModelEvaluationResult, MitigationType } from '../types';
import { BookOpen, Shield, AlertTriangle, CheckCircle2, ArrowRight, Compass, Scale, FileSpreadsheet } from 'lucide-react';

interface ScenarioWalkthroughProps {
  dataset: DatasetMeta;
  activeStrategy: MitigationType;
  activeResult: ModelEvaluationResult;
  baseline: ModelEvaluationResult;
}

export const ScenarioWalkthrough: React.FC<ScenarioWalkthroughProps> = ({
  dataset,
  activeStrategy,
  activeResult,
  baseline
}) => {
  const scenario = dataset.scenario;
  const privGroup = dataset.privilegedGroup;
  const unprivGroup = dataset.unprivilegedGroup;

  // Compute dynamic change impact
  const dpImprovement = (baseline.fairness.demographicParityGap - activeResult.fairness.demographicParityGap) * 100;
  const eoImprovement = (baseline.fairness.equalOpportunityGap - activeResult.fairness.equalOpportunityGap) * 100;
  const accDiff = (activeResult.fairness.overallAccuracy - baseline.fairness.overallAccuracy) * 100;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Regulatory Scenario & Governance Impact Analysis
            </h3>
            <p className="text-xs text-slate-500">
              Domain-specific legal context, mechanism breakdown, and compliance evaluation for this change
            </p>
          </div>
        </div>

        <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
          <Shield className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
          {scenario.regulatoryDomain.split('&')[0]}
        </span>
      </div>

      {/* Scenario Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        {/* Domain Decision Stakes */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Real-World Decision Stakes
            </span>
            <h4 className="text-sm font-bold text-slate-900 mb-2">{dataset.task}</h4>
            <p className="text-slate-600 leading-relaxed">{scenario.decisionImpact}</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 text-[11px] text-slate-500">
            Cohort: <strong className="text-slate-800">{dataset.name}</strong>
          </div>
        </div>

        {/* The Harm & Disparity */}
        <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-1.5 mb-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Baseline Disparity Harm
              </span>
            </div>
            <h4 className="text-sm font-bold text-amber-950 mb-2">Historical Bias Vector</h4>
            <p className="text-amber-900 leading-relaxed">{scenario.baselineHarm}</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-amber-200/60 text-[11px] text-amber-800">
            Baseline DP Gap: <strong>{(baseline.fairness.demographicParityGap * 100).toFixed(1)}%</strong>
          </div>
        </div>

        {/* Change Mechanism Narrative */}
        <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-1.5 mb-1">
              <Scale className="w-3.5 h-3.5 text-indigo-700" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">
                Current Change Mechanism
              </span>
            </div>
            <h4 className="text-sm font-bold text-indigo-950 mb-2">{activeResult.title}</h4>
            <p className="text-indigo-900 leading-relaxed">
              {activeStrategy === 'baseline'
                ? 'Running unmitigated baseline. Demonstrates raw historical disparity before applying algorithmic intervention.'
                : activeStrategy === 'reweighting'
                ? scenario.reweightingEffect
                : scenario.thresholdTuningEffect}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-indigo-200/60 text-[11px] text-indigo-800 flex items-center justify-between">
            <span>Fairness Shift:</span>
            <strong className="text-emerald-700">
              {dpImprovement > 0 ? `+${dpImprovement.toFixed(1)}% Parity` : 'Baseline'}
            </strong>
          </div>
        </div>
      </div>

      {/* Narrative Walkthrough for Active State */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 text-xs text-slate-700">
        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2">
          Change Impact Walkthrough & Regulatory Evaluation
        </h4>
        <div className="space-y-2 leading-relaxed">
          <p>
            • <strong>Disparate Impact Ratio Analysis:</strong> Under the active{' '}
            <span className="font-semibold text-slate-900">{activeResult.title}</span> policy, the model
            attains a selection ratio of{' '}
            <strong className="text-indigo-700 font-bold">
              {(activeResult.fairness.demographicParityRatio * 100).toFixed(1)}%
            </strong>
            .
            {activeResult.fairness.isFourFifthsCompliant ? (
              <span className="text-emerald-700 font-semibold ml-1">
                This satisfies the statutory 80% (Four-Fifths) standard, insulating the institution against
                prima facie discrimination claims under {scenario.regulatoryDomain}.
              </span>
            ) : (
              <span className="text-amber-700 font-semibold ml-1">
                This falls below the statutory 80% boundary, requiring affirmative justification or
                further threshold tuning.
              </span>
            )}
          </p>

          <p>
            • <strong>Opportunity Parity (Recall):</strong> The True Positive Rate disparity between{' '}
            <span className="font-medium text-slate-900">{privGroup}</span> and{' '}
            <span className="font-medium text-slate-900">{unprivGroup}</span> is{' '}
            <strong>{(activeResult.fairness.equalOpportunityGap * 100).toFixed(1)}%</strong> (reduced by{' '}
            <span className="text-emerald-700 font-semibold">
              {Math.max(0, eoImprovement).toFixed(1)}% pts
            </span>{' '}
            vs baseline). Qualified individuals in both demographic cohorts now receive equal chances of
            selection.
          </p>

          <p>
            • <strong>Model Utility & Business Trade-off:</strong> Overall classification accuracy is{' '}
            <strong>{(activeResult.fairness.overallAccuracy * 100).toFixed(1)}%</strong> (a change of{' '}
            <span className={accDiff >= 0 ? 'text-emerald-700' : 'text-slate-600'}>
              {accDiff >= 0 ? `+${accDiff.toFixed(1)}%` : `${accDiff.toFixed(1)}%`}
            </span>{' '}
            against baseline). The minimal efficiency loss validates that fairness does not compromise core
            predictive performance.
          </p>

          <p>
            • <strong>Compliance Officer Recommendation:</strong>{' '}
            <span className="italic">{scenario.recommendedAction}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
