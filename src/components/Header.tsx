import React from 'react';
import { Scale, FileText, Code2, RefreshCw, CheckCircle2, AlertTriangle, Play, ShieldAlert } from 'lucide-react';

interface HeaderProps {
  onOpenReport: () => void;
  onOpenPythonCode: () => void;
  onReset: () => void;
  onOpenDemo: () => void;
  onJumpToRisk?: () => void;
  isDemoActive?: boolean;
  isCompliant: boolean;
  activeMethodTitle: string;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenReport,
  onOpenPythonCode,
  onReset,
  onOpenDemo,
  onJumpToRisk,
  isDemoActive,
  isCompliant,
  activeMethodTitle
}) => {
  return (
    <header id="header-section" className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-4 gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-xs">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">AI Governance Metrics</h1>
                <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 rounded-md border border-slate-200">
                  v0.1.0
                </span>
                {isCompliant ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> 4/5ths Rule Pass
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Disparate Impact Alert
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Auditing fairness parity, algorithmic bias detection, and in/post-processing mitigation
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <button
              onClick={onOpenDemo}
              className={`inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-lg shadow-xs transition-all ${
                isDemoActive
                  ? 'bg-emerald-600 text-white ring-2 ring-emerald-400 ring-offset-2'
                  : 'bg-linear-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white ring-1 ring-indigo-500/50 hover:shadow-md'
              }`}
              title="Start 120-second animated interactive demonstration of all features"
            >
              <Play className="w-3.5 h-3.5 mr-1.5 fill-current" />
              {isDemoActive ? 'Demo Playing (120s)' : '120s Animated Demo'}
            </button>

            {onJumpToRisk && (
              <button
                onClick={onJumpToRisk}
                className="inline-flex items-center px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors"
                title="Jump to AI Risk Assessment & Risk-Tier Classifier"
              >
                <ShieldAlert className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                Risk Assessment
              </button>
            )}

            <button
              onClick={onReset}
              className="inline-flex items-center px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 active:bg-slate-100 transition-colors"
              title="Re-run baseline evaluation"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
              Re-run
            </button>

            <button
              onClick={onOpenPythonCode}
              className="inline-flex items-center px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 active:bg-slate-100 transition-colors"
            >
              <Code2 className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
              Python Library
            </button>

            <button
              onClick={onOpenReport}
              className="inline-flex items-center px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 active:bg-black rounded-lg shadow-xs transition-colors"
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              Audit Report
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
