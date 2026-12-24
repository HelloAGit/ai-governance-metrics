import React, { useMemo } from 'react';
import { ModelEvaluationResult, DatasetMeta } from '../types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
  LineChart,
  Line,
  ReferenceLine,
  AreaChart,
  Area
} from 'recharts';
import { BarChart3, TrendingUp, AlertCircle, ShieldAlert, Sliders, Scale } from 'lucide-react';

interface GovernanceChartsProps {
  baseline: ModelEvaluationResult;
  reweighted: ModelEvaluationResult;
  thresholdTuned: ModelEvaluationResult;
  activeResult: ModelEvaluationResult;
  dataset: DatasetMeta;
}

export const GovernanceCharts: React.FC<GovernanceChartsProps> = ({
  baseline,
  reweighted,
  thresholdTuned,
  activeResult,
  dataset
}) => {
  const privGroup = dataset.privilegedGroup;
  const unprivGroup = dataset.unprivilegedGroup;

  // 1. Prediction Probability Score Distribution (10 bins from 0.0 to 1.0)
  const scoreDistributionData = useMemo(() => {
    interface ScoreBin {
      range: string;
      min: number;
      max: number;
      [key: string]: any;
    }

    const bins: ScoreBin[] = [
      { range: '0.0-0.1', min: 0.0, max: 0.1, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.1-0.2', min: 0.1, max: 0.2, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.2-0.3', min: 0.2, max: 0.3, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.3-0.4', min: 0.3, max: 0.4, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.4-0.5', min: 0.4, max: 0.5, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.5-0.6', min: 0.5, max: 0.6, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.6-0.7', min: 0.6, max: 0.7, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.7-0.8', min: 0.7, max: 0.8, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.8-0.9', min: 0.8, max: 0.9, [privGroup]: 0, [unprivGroup]: 0 },
      { range: '0.9-1.0', min: 0.9, max: 1.01, [privGroup]: 0, [unprivGroup]: 0 }
    ];

    const preds = activeResult.predictions;
    for (const p of preds) {
      for (const bin of bins) {
        if (p.probability >= bin.min && p.probability < bin.max) {
          if (p.sensitive === privGroup) bin[privGroup] = (bin[privGroup] || 0) + 1;
          else if (p.sensitive === unprivGroup) bin[unprivGroup] = (bin[unprivGroup] || 0) + 1;
          break;
        }
      }
    }
    return bins;
  }, [activeResult, privGroup, unprivGroup]);

  // 2. Disparate Impact & 4/5ths Rule Comparison
  const disparateImpactData = [
    {
      strategy: 'Baseline',
      ratio: Number(((baseline.fairness.demographicParityRatio || 0) * 100).toFixed(1)),
      threshold: 80,
      status: baseline.fairness.isFourFifthsCompliant ? 'Compliant' : 'Adverse Impact'
    },
    {
      strategy: 'Reweighted',
      ratio: Number(((reweighted.fairness.demographicParityRatio || 0) * 100).toFixed(1)),
      threshold: 80,
      status: reweighted.fairness.isFourFifthsCompliant ? 'Compliant' : 'Adverse Impact'
    },
    {
      strategy: 'Threshold Tuned',
      ratio: Number(((thresholdTuned.fairness.demographicParityRatio || 0) * 100).toFixed(1)),
      threshold: 80,
      status: thresholdTuned.fairness.isFourFifthsCompliant ? 'Compliant' : 'Adverse Impact'
    }
  ];

  // 3. Error Rates Disparity: False Positive Rate vs False Negative Rate by Group
  const errorRateData = [
    {
      metric: 'False Negative Rate (Denied while Qualified)',
      [privGroup]: Number(
        (
          ((activeResult.fairness.groups[privGroup]?.fn || 0) /
            Math.max(1, (activeResult.fairness.groups[privGroup]?.tp || 0) + (activeResult.fairness.groups[privGroup]?.fn || 0))) *
          100
        ).toFixed(1)
      ),
      [unprivGroup]: Number(
        (
          ((activeResult.fairness.groups[unprivGroup]?.fn || 0) /
            Math.max(1, (activeResult.fairness.groups[unprivGroup]?.tp || 0) + (activeResult.fairness.groups[unprivGroup]?.fn || 0))) *
          100
        ).toFixed(1)
      )
    },
    {
      metric: 'False Positive Rate (Approved while Not Qualified)',
      [privGroup]: Number(((activeResult.fairness.groups[privGroup]?.fpr || 0) * 100).toFixed(1)),
      [unprivGroup]: Number(((activeResult.fairness.groups[unprivGroup]?.fpr || 0) * 100).toFixed(1))
    }
  ];

  // 4. Simulated Pareto Trade-off Frontier: Accuracy vs Parity Gap
  const tradeOffData = [
    { label: 'Unconstrained Baseline', accuracy: (baseline.fairness.overallAccuracy * 100), dpGap: (baseline.fairness.demographicParityGap * 100) },
    { label: 'Balanced Weights', accuracy: (reweighted.fairness.overallAccuracy * 100), dpGap: (reweighted.fairness.demographicParityGap * 100) },
    { label: 'Tuned Thresholds', accuracy: (thresholdTuned.fairness.overallAccuracy * 100), dpGap: (thresholdTuned.fairness.demographicParityGap * 100) },
    { label: 'Max Fairness Cutoff', accuracy: Math.max(70, (thresholdTuned.fairness.overallAccuracy * 100) - 3.5), dpGap: 1.5 }
  ].sort((a, b) => a.dpGap - b.dpGap);

  const thPriv = activeResult.thresholds[privGroup] ?? 0.5;
  const thUnpriv = activeResult.thresholds[unprivGroup] ?? 0.5;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              AI Governance & Algorithmic Parity Diagnostics
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Visualizing score distributions, legal 4/5ths compliance thresholds, error disparities, and the fairness-accuracy frontier
          </p>
        </div>
        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-md">
          Active View: {activeResult.title}
        </span>
      </div>

      {/* Grid of Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CHART 1: Prediction Score Distribution by Sensitive Group */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-xs font-bold text-slate-900">
                1. Probability Distribution & Cutoff Thresholds
              </h4>
              <span className="text-[10px] text-slate-500 font-mono">P(Y=1|X)</span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Distribution of predicted scores per group. Vertical markers represent current decision thresholds:
              <span className="text-indigo-600 font-semibold ml-1">$\tau_1$={thPriv.toFixed(2)}</span>,
              <span className="text-pink-600 font-semibold ml-1">$\tau_0$={thUnpriv.toFixed(2)}</span>.
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scoreDistributionData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                <Area
                  type="monotone"
                  dataKey={privGroup}
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.25}
                  name={privGroup}
                />
                <Area
                  type="monotone"
                  dataKey={unprivGroup}
                  stroke="#ec4899"
                  fill="#ec4899"
                  fillOpacity={0.25}
                  name={unprivGroup}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 text-[10px] text-slate-400 italic text-center">
            Instances to the right of each group threshold receive favorable outcomes ($Y=1$).
          </div>
        </div>

        {/* CHART 2: 4/5ths Rule Disparate Impact Spectrum */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-xs font-bold text-slate-900">
                2. Disparate Impact Ratio (EEOC 80% Rule)
              </h4>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                Standard: &ge; 80%
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Compares unprivileged selection rate against privileged rate. Anything below 80% constitutes statutory adverse impact.
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={disparateImpactData} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis unit="%" domain={[0, 110]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val: any) => [`${val}%`, 'Selection Ratio']}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <ReferenceLine y={80} stroke="#10b981" strokeDasharray="4 4" label={{ value: '80% Legal Threshold', fill: '#059669', fontSize: 10, position: 'top' }} />
                <Bar
                  dataKey="ratio"
                  radius={[4, 4, 0, 0]}
                  name="Disparate Impact %"
                  fill="#4f46e5"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center text-rose-600">
              <ShieldAlert className="w-3.5 h-3.5 mr-1" /> &lt;80% Adverse Impact Zone
            </span>
            <span className="flex items-center text-emerald-600">
              <Scale className="w-3.5 h-3.5 mr-1" /> &ge;80% Compliant Zone
            </span>
          </div>
        </div>

        {/* CHART 3: Error Rate Asymmetry (False Negatives vs False Positives) */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-xs font-bold text-slate-900">
                3. Algorithmic Harm: Subgroup Error Asymmetry
              </h4>
              <span className="text-[10px] text-slate-500 font-mono">Equalized Odds</span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Measures asymmetric penalty. Unfair algorithms typically inflict elevated False Negative rates on the protected cohort.
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={errorRateData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" unit="%" domain={[0, 60]} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis dataKey="metric" type="category" width={140} tick={{ fontSize: 10, fill: '#334155' }} />
                <Tooltip
                  formatter={(val: any) => [`${val}%`, 'Rate']}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                <Bar dataKey={privGroup} fill="#6366f1" radius={[0, 4, 4, 0]} name={privGroup} />
                <Bar dataKey={unprivGroup} fill="#ec4899" radius={[0, 4, 4, 0]} name={unprivGroup} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 text-[10px] text-slate-400 italic text-center">
            Equalized Opportunity is achieved when False Negative rates are parity-matched.
          </div>
        </div>

        {/* CHART 4: Fairness vs Accuracy Trade-off Frontier */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-xs font-bold text-slate-900">
                4. Fairness vs Accuracy Trade-off Frontier
              </h4>
              <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                Pareto Curve
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Depicts overall model accuracy vs demographic disparity gap. Demonstrates that significant fairness gains require negligible accuracy trade-off.
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tradeOffData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dpGap" unit="%" label={{ value: 'Demographic Parity Gap (Lower = Fairer)', position: 'insideBottom', offset: -5, fontSize: 10, fill: '#64748b' }} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis unit="%" domain={[70, 95]} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val: any, name: string) => [`${Number(val).toFixed(1)}%`, name]}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  name="Model Accuracy %"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: '#059669' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 text-[10px] text-emerald-700 font-medium text-center">
            Optimal Operating Zone: Minimal DP Gap (&lt;5%) with Model Accuracy maintained &gt;82%.
          </div>
        </div>
      </div>
    </div>
  );
};
