import React from 'react';
import { DatasetMeta } from '../types';
import { SlidersHorizontal, Sparkles, RefreshCw } from 'lucide-react';

interface InteractiveThresholdsProps {
  dataset: DatasetMeta;
  thresholds: Record<string, number>;
  onChangeThreshold: (group: string, value: number) => void;
  onOptimizeCriteria: (criteria: 'equal_opportunity' | 'demographic_parity') => void;
  onResetThresholds: () => void;
  currentDpGap: number;
  currentEoGap: number;
  currentAccuracy: number;
}

export const InteractiveThresholds: React.FC<InteractiveThresholdsProps> = ({
  dataset,
  thresholds,
  onChangeThreshold,
  onOptimizeCriteria,
  onResetThresholds,
  currentDpGap,
  currentEoGap,
  currentAccuracy
}) => {
  const privGroup = dataset.privilegedGroup;
  const unprivGroup = dataset.unprivilegedGroup;

  const thPriv = thresholds[privGroup] ?? 0.5;
  const thUnpriv = thresholds[unprivGroup] ?? 0.5;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center space-x-2.5">
          <SlidersHorizontal className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Interactive Decision Threshold Calibration
            </h3>
            <p className="text-xs text-slate-500">
              Tune group-specific decision boundaries $\tau$ to dynamically navigate fairness-accuracy trade-offs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onOptimizeCriteria('equal_opportunity')}
            className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1" />
            Auto-Tune for Equal Opportunity
          </button>
          <button
            onClick={() => onOptimizeCriteria('demographic_parity')}
            className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1" />
            Auto-Tune for Demographic Parity
          </button>
          <button
            onClick={onResetThresholds}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            title="Reset to 0.50 default"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Privileged Group Slider */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 mr-2"></span>
              {privGroup} Threshold ($\tau_1$)
            </span>
            <span className="text-xs font-mono font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {thPriv.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.10"
            max="0.90"
            step="0.01"
            value={thPriv}
            onChange={(e) => onChangeThreshold(privGroup, parseFloat(e.target.value))}
            className="w-full accent-indigo-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>0.10 (High Approval)</span>
            <span>0.50 (Default)</span>
            <span>0.90 (High Strictness)</span>
          </div>
        </div>

        {/* Unprivileged Group Slider */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500 mr-2"></span>
              {unprivGroup} Threshold ($\tau_0$)
            </span>
            <span className="text-xs font-mono font-bold text-pink-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {thUnpriv.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.10"
            max="0.90"
            step="0.01"
            value={thUnpriv}
            onChange={(e) => onChangeThreshold(unprivGroup, parseFloat(e.target.value))}
            className="w-full accent-pink-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>0.10 (High Approval)</span>
            <span>0.50 (Default)</span>
            <span>0.90 (High Strictness)</span>
          </div>
        </div>
      </div>

      {/* Live impact bar */}
      <div className="p-3.5 bg-slate-100/70 rounded-lg flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center space-x-2">
          <span className="text-slate-500 font-medium">Dynamic Outcome:</span>
          <span className="font-semibold text-slate-800">
            DP Gap: {(currentDpGap * 100).toFixed(1)}%
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-semibold text-slate-800">
            EO Gap: {(currentEoGap * 100).toFixed(1)}%
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-semibold text-slate-800">
            Accuracy: {(currentAccuracy * 100).toFixed(1)}%
          </span>
        </div>
        <span className="text-[11px] text-slate-500 italic">
          Updates instantly as you adjust decision boundaries
        </span>
      </div>
    </div>
  );
};
