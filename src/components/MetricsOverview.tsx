import React from 'react';
import { FairnessReport } from '../types';
import { Scale, CheckCircle, AlertTriangle, Target, Activity, Award } from 'lucide-react';

interface MetricsOverviewProps {
  currentFairness: FairnessReport;
  baselineFairness: FairnessReport;
  isBaseline: boolean;
}

export const MetricsOverview: React.FC<MetricsOverviewProps> = ({
  currentFairness,
  baselineFairness,
  isBaseline
}) => {
  // Delta helper
  const renderDelta = (current: number, baseline: number, lowerIsBetter: boolean = true) => {
    if (isBaseline) return null;
    const diff = current - baseline;
    if (Math.abs(diff) < 0.0001) {
      return <span className="text-[11px] text-slate-400">No change</span>;
    }
    const isImprovement = lowerIsBetter ? diff < 0 : diff > 0;
    const sign = diff > 0 ? '+' : '';
    const pctChange = baseline !== 0 ? ((diff / baseline) * 100).toFixed(0) : '0';

    return (
      <span
        className={`inline-flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded ${
          isImprovement
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-rose-50 text-rose-700'
        }`}
      >
        {sign}
        {(diff * 100).toFixed(1)}% pts ({sign}
        {pctChange}%) vs Baseline
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Demographic Parity Gap */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Demographic Parity Gap
            </span>
            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {(currentFairness.demographicParityGap * 100).toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400">
              ({currentFairness.demographicParityGap.toFixed(3)})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Difference in positive selection rates between groups (Goal: 0.0)
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Disparate Impact Ratio:</span>
            <span className="font-semibold text-slate-800">
              {(currentFairness.demographicParityRatio * 100).toFixed(1)}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            {currentFairness.isFourFifthsCompliant ? (
              <span className="inline-flex items-center text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <CheckCircle className="w-3 h-3 mr-1" /> Passes 4/5ths Rule (≥80%)
              </span>
            ) : (
              <span className="inline-flex items-center text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                <AlertTriangle className="w-3 h-3 mr-1" /> Fails 4/5ths Rule (&lt;80%)
              </span>
            )}
            {renderDelta(currentFairness.demographicParityGap, baselineFairness.demographicParityGap, true)}
          </div>
        </div>
      </div>

      {/* 2. Equal Opportunity Gap */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Equal Opportunity Gap
            </span>
            <div className="p-1.5 bg-sky-50 text-sky-600 rounded-lg">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {(currentFairness.equalOpportunityGap * 100).toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400">
              ({currentFairness.equalOpportunityGap.toFixed(3)})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Difference in True Positive Rates (Recall) across groups
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500">Target: &le; 5.0%</span>
          {renderDelta(currentFairness.equalOpportunityGap, baselineFairness.equalOpportunityGap, true)}
        </div>
      </div>

      {/* 3. Equalized Odds Gap */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Equalized Odds Gap
            </span>
            <div className="p-1.5 bg-violet-50 text-violet-600 rounded-lg">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {(currentFairness.equalizedOddsGap * 100).toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400">
              ({currentFairness.equalizedOddsGap.toFixed(3)})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Maximum of TPR difference and False Positive Rate difference
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500">Predictive Parity: {(currentFairness.predictiveParityGap * 100).toFixed(1)}%</span>
          {renderDelta(currentFairness.equalizedOddsGap, baselineFairness.equalizedOddsGap, true)}
        </div>
      </div>

      {/* 4. Overall Model Accuracy */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Overall Model Accuracy
            </span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {(currentFairness.overallAccuracy * 100).toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400">
              ({(currentFairness.overallAccuracy).toFixed(3)})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Standard classification accuracy across all test instances
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500">Precision: {(currentFairness.overallPrecision * 100).toFixed(0)}%</span>
          {renderDelta(currentFairness.overallAccuracy, baselineFairness.overallAccuracy, false)}
        </div>
      </div>
    </div>
  );
};
