import React from 'react';
import { FairnessReport, DatasetMeta } from '../types';
import { Users, CheckCircle2, XCircle } from 'lucide-react';

interface GroupBreakdownProps {
  fairness: FairnessReport;
  dataset: DatasetMeta;
  activeMethodName: string;
}

export const GroupBreakdown: React.FC<GroupBreakdownProps> = ({
  fairness,
  dataset,
  activeMethodName
}) => {
  const groups = Object.values(fairness.groups);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center space-x-2.5">
          <Users className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Demographic Subgroup Audit ({activeMethodName})
            </h3>
            <p className="text-xs text-slate-500">
              Detailed performance metrics and confusion matrix breakdown by sensitive group
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {groups.map((g) => {
          const isPrivileged = g.group === dataset.privilegedGroup;
          return (
            <div
              key={g.group}
              className={`p-5 rounded-xl border ${
                isPrivileged
                  ? 'bg-slate-50/70 border-slate-200'
                  : 'bg-indigo-50/30 border-indigo-200'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                <div className="flex items-center space-x-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isPrivileged ? 'bg-indigo-500' : 'bg-pink-500'
                    }`}
                  />
                  <h4 className="text-sm font-bold text-slate-900">{g.group}</h4>
                </div>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                  {g.count} samples (
                  {((g.count / (fairness.overallAccuracy > 0 ? dataset.data.length / 2 : 1)) * 100).toFixed(0)}%)
                </span>
              </div>

              {/* Subgroup Metrics Grid */}
              <div className="grid grid-cols-3 gap-3 my-4 text-center">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] text-slate-400 font-medium">Selection Rate</span>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {(g.positiveRate * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] text-slate-400 font-medium">True Pos. (Recall)</span>
                  <p className="text-sm font-bold text-emerald-700 mt-0.5">
                    {(g.tpr * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] text-slate-400 font-medium">False Pos. Rate</span>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">
                    {(g.fpr * 100).toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Confusion Matrix Visual */}
              <div className="mt-4 pt-3 border-t border-slate-200/60">
                <span className="text-xs font-semibold text-slate-700 block mb-2">
                  Subgroup Confusion Matrix
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-emerald-50/80 border border-emerald-200 p-2.5 rounded-lg">
                    <div className="flex items-center justify-between text-emerald-800">
                      <span className="font-semibold text-[11px]">True Positive (TP)</span>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-base font-extrabold text-emerald-900 mt-1">{g.tp}</p>
                    <span className="text-[10px] text-emerald-700">Qualified & Approved</span>
                  </div>

                  <div className="bg-amber-50/80 border border-amber-200 p-2.5 rounded-lg">
                    <div className="flex items-center justify-between text-amber-800">
                      <span className="font-semibold text-[11px]">False Positive (FP)</span>
                      <XCircle className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-base font-extrabold text-amber-900 mt-1">{g.fp}</p>
                    <span className="text-[10px] text-amber-700">Not qualified & Approved</span>
                  </div>

                  <div className="bg-rose-50/80 border border-rose-200 p-2.5 rounded-lg">
                    <div className="flex items-center justify-between text-rose-800">
                      <span className="font-semibold text-[11px]">False Negative (FN)</span>
                      <XCircle className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-base font-extrabold text-rose-900 mt-1">{g.fn}</p>
                    <span className="text-[10px] text-rose-700">Qualified & Denied (Harm)</span>
                  </div>

                  <div className="bg-slate-100/90 border border-slate-200 p-2.5 rounded-lg">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-semibold text-[11px]">True Negative (TN)</span>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-base font-extrabold text-slate-900 mt-1">{g.tn}</p>
                    <span className="text-[10px] text-slate-600">Not qualified & Denied</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
