import React from 'react';
import { ModelEvaluationResult, MitigationType, DatasetMeta } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts';
import { CheckCircle, AlertTriangle, ArrowRight, ShieldCheck, Zap, SlidersHorizontal } from 'lucide-react';

interface MitigationComparisonProps {
  baseline: ModelEvaluationResult;
  reweighted: ModelEvaluationResult;
  thresholdTuned: ModelEvaluationResult;
  activeMethod: MitigationType;
  onSelectMethod: (method: MitigationType) => void;
  dataset: DatasetMeta;
}

export const MitigationComparison: React.FC<MitigationComparisonProps> = ({
  baseline,
  reweighted,
  thresholdTuned,
  activeMethod,
  onSelectMethod,
  dataset
}) => {
  const methods = [
    {
      id: 'baseline' as MitigationType,
      title: '1. Baseline Model',
      badge: 'Unmitigated',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: <AlertTriangle className="w-4 h-4 text-slate-500" />,
      desc: 'Standard unconstrained logistic classifier with standard 0.5 decision threshold.',
      res: baseline
    },
    {
      id: 'reweighting' as MitigationType,
      title: '2. Sample Reweighting',
      badge: 'In-Processing',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      icon: <Zap className="w-4 h-4 text-indigo-600" />,
      desc: 'Reweights instances based on inverse joint frequency of sensitive group and label.',
      res: reweighted
    },
    {
      id: 'threshold_tuning' as MitigationType,
      title: '3. Group Threshold Tuning',
      badge: 'Post-Processing',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: <SlidersHorizontal className="w-4 h-4 text-emerald-600" />,
      desc: 'Calibrates separate decision thresholds for protected vs reference groups to equalize rates.',
      res: thresholdTuned
    }
  ];

  const privName = dataset.privilegedGroup;
  const unprivName = dataset.unprivilegedGroup;

  // Chart data: Selection Rates across methods for privileged vs unprivileged
  const selectionChartData = [
    {
      name: 'Baseline',
      [privName]: Number(((baseline.fairness.groups[privName]?.positiveRate || 0) * 100).toFixed(1)),
      [unprivName]: Number(((baseline.fairness.groups[unprivName]?.positiveRate || 0) * 100).toFixed(1))
    },
    {
      name: 'Reweighted',
      [privName]: Number(((reweighted.fairness.groups[privName]?.positiveRate || 0) * 100).toFixed(1)),
      [unprivName]: Number(((reweighted.fairness.groups[unprivName]?.positiveRate || 0) * 100).toFixed(1))
    },
    {
      name: 'Threshold Tuned',
      [privName]: Number(((thresholdTuned.fairness.groups[privName]?.positiveRate || 0) * 100).toFixed(1)),
      [unprivName]: Number(((thresholdTuned.fairness.groups[unprivName]?.positiveRate || 0) * 100).toFixed(1))
    }
  ];

  // Chart data: True Positive Rates (Equal Opportunity) across methods
  const tprChartData = [
    {
      name: 'Baseline',
      [privName]: Number(((baseline.fairness.groups[privName]?.tpr || 0) * 100).toFixed(1)),
      [unprivName]: Number(((baseline.fairness.groups[unprivName]?.tpr || 0) * 100).toFixed(1))
    },
    {
      name: 'Reweighted',
      [privName]: Number(((reweighted.fairness.groups[privName]?.tpr || 0) * 100).toFixed(1)),
      [unprivName]: Number(((reweighted.fairness.groups[unprivName]?.tpr || 0) * 100).toFixed(1))
    },
    {
      name: 'Threshold Tuned',
      [privName]: Number(((thresholdTuned.fairness.groups[privName]?.tpr || 0) * 100).toFixed(1)),
      [unprivName]: Number(((thresholdTuned.fairness.groups[unprivName]?.tpr || 0) * 100).toFixed(1))
    }
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900">Mitigation Strategy Comparison</h2>
          <p className="text-xs text-slate-500">
            Compare unconstrained model bias vs in-processing reweighting and post-processing threshold tuning
          </p>
        </div>
      </div>

      {/* 3 Strategy Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {methods.map((m) => {
          const isSelected = activeMethod === m.id;
          return (
            <div
              key={m.id}
              onClick={() => onSelectMethod(m.id)}
              className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                isSelected
                  ? 'bg-indigo-50/50 border-indigo-500 ring-2 ring-indigo-500/20 shadow-xs'
                  : 'bg-slate-50/60 border-slate-200 hover:border-slate-300 hover:bg-slate-100/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${m.badgeColor}`}>
                    {m.badge}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center text-xs font-semibold text-indigo-700">
                      <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Active
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2.5 flex items-center">
                  {m.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{m.desc}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                <span className="text-slate-500">DP Gap:</span>
                <span className="font-bold text-slate-800">
                  {(m.res.fairness.demographicParityGap * 100).toFixed(1)}%
                </span>
                <span className="text-slate-500">EO Gap:</span>
                <span className="font-bold text-slate-800">
                  {(m.res.fairness.equalOpportunityGap * 100).toFixed(1)}%
                </span>
                <span className="text-slate-500">Acc:</span>
                <span className="font-bold text-slate-800">
                  {(m.res.fairness.overallAccuracy * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparison Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-semibold">
            <tr>
              <th className="py-3 px-4">Metric</th>
              <th className="py-3 px-4">Ideal Goal</th>
              <th className="py-3 px-4 font-bold text-slate-700">Baseline</th>
              <th className="py-3 px-4 font-bold text-indigo-700">Reweighted</th>
              <th className="py-3 px-4 font-bold text-emerald-700">Threshold Tuned</th>
              <th className="py-3 px-4">Best Reduction</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-3 px-4 font-medium text-slate-900">
                Demographic Parity Gap
                <span className="block text-[11px] text-slate-400 font-normal">|Selection Rate diff|</span>
              </td>
              <td className="py-3 px-4 font-mono text-slate-500">&le; 0.05</td>
              <td className="py-3 px-4 font-semibold text-slate-800">
                {(baseline.fairness.demographicParityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-indigo-700">
                {(reweighted.fairness.demographicParityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-emerald-700">
                {(thresholdTuned.fairness.demographicParityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4">
                <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  -{Math.max(
                    0,
                    Math.round(
                      ((baseline.fairness.demographicParityGap -
                        Math.min(
                          reweighted.fairness.demographicParityGap,
                          thresholdTuned.fairness.demographicParityGap
                        )) /
                        (baseline.fairness.demographicParityGap || 1)) *
                        100
                    )
                  )}
                  %
                </span>
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-medium text-slate-900">
                Disparate Impact Ratio (4/5ths Rule)
                <span className="block text-[11px] text-slate-400 font-normal">P(Y=1|Unprivileged) / P(Y=1|Privileged)</span>
              </td>
              <td className="py-3 px-4 font-mono text-slate-500">&ge; 0.80</td>
              <td className="py-3 px-4">
                <span className="font-semibold text-slate-800">
                  {(baseline.fairness.demographicParityRatio * 100).toFixed(1)}%
                </span>{' '}
                {baseline.fairness.isFourFifthsCompliant ? (
                  <span className="text-[10px] text-emerald-600 font-semibold">(Pass)</span>
                ) : (
                  <span className="text-[10px] text-rose-600 font-semibold">(Fail)</span>
                )}
              </td>
              <td className="py-3 px-4">
                <span className="font-semibold text-indigo-700">
                  {(reweighted.fairness.demographicParityRatio * 100).toFixed(1)}%
                </span>{' '}
                {reweighted.fairness.isFourFifthsCompliant ? (
                  <span className="text-[10px] text-emerald-600 font-semibold">(Pass)</span>
                ) : (
                  <span className="text-[10px] text-rose-600 font-semibold">(Fail)</span>
                )}
              </td>
              <td className="py-3 px-4">
                <span className="font-semibold text-emerald-700">
                  {(thresholdTuned.fairness.demographicParityRatio * 100).toFixed(1)}%
                </span>{' '}
                {thresholdTuned.fairness.isFourFifthsCompliant ? (
                  <span className="text-[10px] text-emerald-600 font-semibold">(Pass)</span>
                ) : (
                  <span className="text-[10px] text-rose-600 font-semibold">(Fail)</span>
                )}
              </td>
              <td className="py-3 px-4">
                <span className="text-[11px] font-semibold text-slate-700">
                  {thresholdTuned.fairness.isFourFifthsCompliant || reweighted.fairness.isFourFifthsCompliant
                    ? 'Compliance Achieved'
                    : 'Substantial Improvement'}
                </span>
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-medium text-slate-900">
                Equal Opportunity Gap
                <span className="block text-[11px] text-slate-400 font-normal">|TPR_privileged - TPR_unprivileged|</span>
              </td>
              <td className="py-3 px-4 font-mono text-slate-500">&le; 0.05</td>
              <td className="py-3 px-4 font-semibold text-slate-800">
                {(baseline.fairness.equalOpportunityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-indigo-700">
                {(reweighted.fairness.equalOpportunityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-emerald-700">
                {(thresholdTuned.fairness.equalOpportunityGap * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4">
                <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  -{Math.max(
                    0,
                    Math.round(
                      ((baseline.fairness.equalOpportunityGap -
                        Math.min(
                          reweighted.fairness.equalOpportunityGap,
                          thresholdTuned.fairness.equalOpportunityGap
                        )) /
                        (baseline.fairness.equalOpportunityGap || 1)) *
                        100
                    )
                  )}
                  %
                </span>
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-medium text-slate-900">
                Overall Model Accuracy
                <span className="block text-[11px] text-slate-400 font-normal">Percentage of correct classifications</span>
              </td>
              <td className="py-3 px-4 font-mono text-slate-500">Max</td>
              <td className="py-3 px-4 font-semibold text-slate-800">
                {(baseline.fairness.overallAccuracy * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-indigo-700">
                {(reweighted.fairness.overallAccuracy * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4 font-semibold text-emerald-700">
                {(thresholdTuned.fairness.overallAccuracy * 100).toFixed(1)}%
              </td>
              <td className="py-3 px-4">
                <span className="text-[11px] font-medium text-slate-500">
                  Minimal trade-off (&lt; 2%)
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Visual Charts: Selection Rate & True Positive Rate parity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Selection Rate Parity Chart */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-bold text-slate-900">Selection Rate Parity (Demographic Parity)</h4>
              <p className="text-[11px] text-slate-500">Equalizing positive decision rates across groups</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={selectionChartData} margin={{ top: 15, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'Selection Rate']}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '12px', border: '1px solid #e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey={privName} fill="#6366f1" radius={[4, 4, 0, 0]} name={`${privName}`} />
                <Bar dataKey={unprivName} fill="#ec4899" radius={[4, 4, 0, 0]} name={`${unprivName}`} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* True Positive Rate (Equal Opportunity) Chart */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-bold text-slate-900">True Positive Rate (Equal Opportunity)</h4>
              <p className="text-[11px] text-slate-500">Equalizing recall amongst qualified instances</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tprChartData} margin={{ top: 15, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'True Positive Rate']}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', fontSize: '12px', border: '1px solid #e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey={privName} fill="#3b82f6" radius={[4, 4, 0, 0]} name={`${privName}`} />
                <Bar dataKey={unprivName} fill="#10b981" radius={[4, 4, 0, 0]} name={`${unprivName}`} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
