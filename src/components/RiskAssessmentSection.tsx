import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  Users,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Eye,
  BookOpen,
  Download,
  Play,
  RotateCcw,
  Filter,
  Sparkles,
  Brain,
  Info,
  ArrowRight,
  Target,
  Activity
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
  Cell
} from 'recharts';
import {
  DatasetMeta,
  MitigationType,
  ModelEvaluationResult,
  RiskTier,
  RiskTierClassifierConfig,
  RiskTierSummary
} from '../types';
import {
  DEFAULT_RISK_CONFIG,
  getDatasetStakeholderRegister,
  RISK_ASSESSMENT_SCENARIOS
} from '../lib/riskAssessment';

interface RiskAssessmentSectionProps {
  dataset: DatasetMeta;
  activeResult: ModelEvaluationResult;
  riskConfig: RiskTierClassifierConfig;
  onChangeRiskConfig: (next: RiskTierClassifierConfig) => void;
  riskSummary: RiskTierSummary;
  onSelectDatasetId: (id: string) => void;
  onSelectStrategy: (strategy: MitigationType) => void;
}

type RiskTab = 'classifier' | 'stakeholders' | 'scenarios';
type QueueFilter = 'all' | 'escalated' | 'uncaptured' | 'ood' | 'high' | 'medium';

const TIER_COLORS: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200'
};

const RESIDUAL_BADGE: Record<'Low' | 'Medium' | 'High' | 'Critical', string> = {
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-orange-50 text-orange-800 border-orange-200',
  Critical: 'bg-rose-100 text-rose-800 border-rose-300'
};

const HARM_BADGE: Record<string, string> = {
  'Allocative Harm': 'bg-rose-50 text-rose-700 border-rose-200',
  'Representational Harm': 'bg-purple-50 text-purple-700 border-purple-200',
  'Operational / Financial': 'bg-amber-50 text-amber-800 border-amber-200',
  'Explainability / Legal': 'bg-indigo-50 text-indigo-700 border-indigo-200'
};

export const RiskAssessmentSection: React.FC<RiskAssessmentSectionProps> = ({
  dataset,
  activeResult,
  riskConfig,
  onChangeRiskConfig,
  riskSummary,
  onSelectDatasetId,
  onSelectStrategy
}) => {
  const [activeTab, setActiveTab] = useState<RiskTab>('classifier');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(RISK_ASSESSMENT_SCENARIOS[0].id);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [heatmapMode, setHeatmapMode] = useState<'inherent' | 'residual'>('inherent');

  const stakeholderRegister = useMemo(
    () => getDatasetStakeholderRegister(dataset, riskSummary, activeResult.fairness),
    [dataset, riskSummary, activeResult.fairness]
  );

  // Chart Data: Tier Breakdown (Reviewed vs Auto-Passed vs Uncaptured Errors)
  const tierChartData = useMemo(() => {
    const tiers: RiskTier[] = ['Low', 'Medium', 'High'];
    return tiers.map((t) => {
      const total = riskSummary.tierCounts[t];
      const reviewed = riskSummary.tierReviewCounts[t];
      const autoPassed = Math.max(0, total - reviewed);
      const uncapturedErrors = riskSummary.tierUncapturedErrorCounts[t];
      return {
        tier: `${t} Risk`,
        Reviewed: reviewed,
        'Auto-Passed': autoPassed,
        'Uncaptured Errors': uncapturedErrors
      };
    });
  }, [riskSummary]);

  // Chart Data: Trigger Breakdown Horizontal Bars
  const triggerChartData = useMemo(() => {
    return Object.entries(riskSummary.triggerBreakdown)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [riskSummary.triggerBreakdown]);

  // Chart Data: Scatter Plot (Margin |p1 - p2| vs Severity Score)
  const scatterData = useMemo(() => {
    return riskSummary.cases.map((c) => ({
      id: c.id,
      margin: c.margin,
      severity: Math.round(c.severityScore * 100),
      entropy: Math.round(c.entropy * 100),
      oodScore: c.oodScore,
      tier: c.riskTier,
      isOod: c.isOod,
      reviewed: c.requiresHumanReview,
      isError: c.isError,
      sensitive: c.sensitive
    }));
  }, [riskSummary.cases]);

  // Chart Data: Inherent vs Residual Risk by Stakeholder
  const stakeholderChartData = useMemo(() => {
    return stakeholderRegister.map((s) => ({
      name: s.stakeholder.length > 22 ? `${s.stakeholder.slice(0, 22)}…` : s.stakeholder,
      fullName: s.stakeholder,
      Inherent: s.inherentScore,
      Residual: s.residualScore
    }));
  }, [stakeholderRegister]);

  // Filtered Case Triage Queue
  const filteredCases = useMemo(() => {
    const list = riskSummary.cases.filter((c) => {
      if (queueFilter === 'escalated') return c.requiresHumanReview;
      if (queueFilter === 'uncaptured') return c.effectiveMitigatedError;
      if (queueFilter === 'ood') return c.isOod;
      if (queueFilter === 'high') return c.riskTier === 'High';
      if (queueFilter === 'medium') return c.riskTier === 'Medium';
      return true;
    });
    // Sort highest inherent risk / errors first for immediate triage visibility
    return list
      .sort((a, b) => Number(b.effectiveMitigatedError) - Number(a.effectiveMitigatedError) || b.inherentRiskScore - a.inherentRiskScore)
      .slice(0, 18);
  }, [riskSummary.cases, queueFilter]);

  const activeScenario = useMemo(
    () => RISK_ASSESSMENT_SCENARIOS.find((s) => s.id === activeScenarioId) || RISK_ASSESSMENT_SCENARIOS[0],
    [activeScenarioId]
  );

  const updateConfig = (patch: Partial<RiskTierClassifierConfig>) => {
    onChangeRiskConfig({ ...riskConfig, ...patch });
  };

  const applyPreset = (preset: 'balanced' | 'failure_mode' | 'ood_strict') => {
    if (preset === 'balanced') {
      onChangeRiskConfig({ ...DEFAULT_RISK_CONFIG });
    } else if (preset === 'failure_mode') {
      onChangeRiskConfig({
        ...riskConfig,
        enableOodGate: false,
        enableEntropyGate: false,
        enableMarginSeverityGate: false,
        enableBlackBoxDisparityGate: false,
        mediumTierReviewRate: 10,
        lowTierAuditRate: 2,
        automationBiasRate: 55,
        enforceBlindReview: false
      });
    } else {
      onChangeRiskConfig({
        ...riskConfig,
        enableOodGate: true,
        oodThreshold: 1.75,
        enableEntropyGate: true,
        entropyThreshold: 0.72,
        enableMarginSeverityGate: true,
        marginThreshold: 0.35,
        severityThreshold: 0.50,
        enableBlackBoxDisparityGate: true,
        mediumTierReviewRate: 40,
        lowTierAuditRate: 10,
        automationBiasRate: 18,
        enforceBlindReview: true
      });
    }
  };

  const handleApplyScenarioPreset = () => {
    onSelectDatasetId(activeScenario.recommendedDatasetId);
    if (activeScenario.presetStrategy) {
      onSelectStrategy(activeScenario.presetStrategy);
    }
    onChangeRiskConfig({
      ...DEFAULT_RISK_CONFIG,
      ...activeScenario.presetConfig
    });
    setActiveTab('classifier');
    if (activeScenario.id === 'scenario_ood_residual') setQueueFilter('ood');
    else if (activeScenario.id === 'scenario_automation_bias') setQueueFilter('medium');
    else if (activeScenario.id === 'scenario_inherent_blackbox') setQueueFilter('high');
    else setQueueFilter('escalated');
  };

  const handleExportRegisterJSON = () => {
    const payload = {
      title: 'AI Risk Assessment & Impact Register',
      generatedAt: new Date().toISOString(),
      dataset: { id: dataset.id, name: dataset.name, domain: dataset.scenario.regulatoryDomain },
      classifierConfig: riskConfig,
      residualRiskSummary: {
        naiveResidualRisk: riskSummary.naiveResidualRisk,
        naiveResidualScore: riskSummary.naiveResidualScore,
        effectiveResidualRisk: riskSummary.effectiveResidualRisk,
        effectiveResidualScore: riskSummary.effectiveResidualScore,
        reviewRatePct: riskSummary.reviewRatePct,
        oodCaptured: `${riskSummary.oodCapturedCount}/${riskSummary.oodCount}`,
        automationBiasFailures: riskSummary.automationBiasFailures
      },
      stakeholderImpactRegister: stakeholderRegister
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai_risk_impact_assessment_${dataset.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const prioritizedEntry = stakeholderRegister[0];
  const scenarioSelectedOpt = selectedAnswers[activeScenario.id];
  const scenarioIsRevealed = !!revealedSolutions[activeScenario.id];

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 border-b border-slate-200 bg-linear-to-r from-slate-50 via-white to-indigo-50/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-xs shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  AI Risk Assessment &amp; Impact
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Risk-Tier Classifier + HITL
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                    RESIDUAL_BADGE[riskSummary.effectiveResidualRisk]
                  }`}
                >
                  Effective Residual Risk: {riskSummary.effectiveResidualRisk} ({riskSummary.effectiveResidualScore}/100)
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Identify stakeholders, harms, severity, and residual risk. Prioritize impact assessments and operate a live risk-tier classifier with human-review conditions.
              </p>
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="inline-flex bg-slate-100 p-1 rounded-lg border border-slate-200 self-start lg:self-auto">
            <button
              onClick={() => setActiveTab('classifier')}
              className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'classifier'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 mr-1.5" />
              Risk-Tier Classifier
            </button>
            <button
              onClick={() => setActiveTab('stakeholders')}
              className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'stakeholders'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5 mr-1.5" />
              Stakeholders &amp; Harms
            </button>
            <button
              onClick={() => setActiveTab('scenarios')}
              className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === 'scenarios'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 mr-1.5" />
              4 Case Scenarios
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: LIVE RISK-TIER CLASSIFIER & HUMAN-REVIEW CONDITIONS */}
      {activeTab === 'classifier' && (
        <div className="p-5 sm:p-6 space-y-6">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Residual Risk (Bias-Adjusted)
                </span>
                <ShieldAlert className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-bold text-slate-900">{riskSummary.effectiveResidualRisk}</span>
                <span className="text-xs font-mono text-slate-500">{riskSummary.effectiveResidualScore}/100</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Naive (0% bias):{' '}
                <strong className="text-slate-700">
                  {riskSummary.naiveResidualRisk} ({riskSummary.naiveResidualScore})
                </strong>
                {riskSummary.automationBiasFailures > 0 && (
                  <span className="text-rose-600 font-semibold ml-1">
                    +{riskSummary.automationBiasFailures} bias misses
                  </span>
                )}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Human Review Queue
                </span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-bold text-slate-900">{riskSummary.reviewRatePct}%</span>
                <span className="text-xs text-slate-500">
                  ({riskSummary.totalReviewCount} / {riskSummary.totalCases} cases)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                High: <strong>{riskSummary.tierReviewCounts.High}/{riskSummary.tierCounts.High}</strong> &bull; Med:{' '}
                <strong>{riskSummary.tierReviewCounts.Medium}/{riskSummary.tierCounts.Medium}</strong> &bull; Low:{' '}
                <strong>{riskSummary.tierReviewCounts.Low}/{riskSummary.tierCounts.Low}</strong>
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  High-Severity Error Capture
                </span>
                <Target className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-bold text-slate-900">
                  {riskSummary.effectiveBiasAdjustedCapturePct}%
                </span>
                <span className="text-xs text-slate-500">effective</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Escalated: <strong>{riskSummary.highSeverityCaptureRatePct}%</strong> ({riskSummary.highSeverityErrorsCaptured}/{riskSummary.highSeverityErrorsTotal} errors flagged)
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  OOD &amp; Medium-Tier Blindspot
                </span>
                <Activity className="w-4 h-4 text-amber-600" />
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-bold text-slate-900">
                  {riskSummary.oodCapturedCount}/{riskSummary.oodCount}
                </span>
                <span className="text-xs text-slate-500">OOD flagged</span>
              </div>
              <p className="text-[11px] mt-1">
                <span className={riskSummary.mediumTierReviewRatePct < 20 ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                  Med review: {riskSummary.mediumTierReviewRatePct}% (err {riskSummary.mediumTierErrorRatePct}%)
                </span>
              </p>
            </div>
          </div>

          {/* Warning Banner when Medium-tier review blindspot or high automation bias is active */}
          {(riskSummary.mediumTierReviewRatePct < 20 || riskSummary.automationBiasFailures >= 3) && (
            <div className="p-3.5 rounded-xl bg-rose-50/80 border border-rose-200 flex items-start space-x-3 text-xs text-rose-900">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong>Human-Review Condition Vulnerability Detected:</strong>{' '}
                {riskSummary.mediumTierReviewRatePct < 20 && (
                  <span>
                    Medium-risk tier review coverage is only <strong>{riskSummary.mediumTierReviewRatePct}%</strong> while carrying a{' '}
                    <strong>{riskSummary.mediumTierErrorRatePct}%</strong> error rate—recreating the Tier-1 lender blindspot.{' '}
                  </span>
                )}
                {riskSummary.automationBiasFailures >= 3 && (
                  <span>
                    Unblinded reviewer confidence leads to <strong>{riskSummary.automationBiasFailures}</strong> automation-bias rubber-stamp misses on escalated errors. Enable <em>Blind Review</em> or lower the margin/entropy thresholds.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Presets + Interactive Gate Controls */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Human-Review Logic Gate Configuration
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tune real-time uncertainty, margin-sampling, OOD, and automation-bias parameters across {dataset.name}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => applyPreset('balanced')}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 rounded-md transition-colors"
                >
                  Balanced Defense
                </button>
                <button
                  onClick={() => applyPreset('failure_mode')}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-md transition-colors"
                >
                  10% Med Blindspot
                </button>
                <button
                  onClick={() => applyPreset('ood_strict')}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-md transition-colors"
                >
                  Strict OOD + Blind HITL
                </button>
                <button
                  onClick={() => onChangeRiskConfig({ ...DEFAULT_RISK_CONFIG })}
                  className="p-1 text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-md"
                  title="Reset defaults"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Logic Gate Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <label
                className={`flex items-start space-x-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  riskConfig.enableOodGate ? 'bg-indigo-50/70 border-indigo-300' : 'bg-white border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={riskConfig.enableOodGate}
                  onChange={(e) => updateConfig({ enableOodGate: e.target.checked })}
                  className="mt-0.5 accent-indigo-600"
                />
                <div className="text-[11px]">
                  <span className="font-bold text-slate-900 block">OOD Distance Gate</span>
                  <span className="text-slate-500">Flags silent high-confidence anomalies</span>
                </div>
              </label>

              <label
                className={`flex items-start space-x-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  riskConfig.enableEntropyGate ? 'bg-indigo-50/70 border-indigo-300' : 'bg-white border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={riskConfig.enableEntropyGate}
                  onChange={(e) => updateConfig({ enableEntropyGate: e.target.checked })}
                  className="mt-0.5 accent-indigo-600"
                />
                <div className="text-[11px]">
                  <span className="font-bold text-slate-900 block">Entropy H(p) Gate</span>
                  <span className="text-slate-500">Routes aleatoric uncertainty cases</span>
                </div>
              </label>

              <label
                className={`flex items-start space-x-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  riskConfig.enableMarginSeverityGate ? 'bg-indigo-50/70 border-indigo-300' : 'bg-white border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={riskConfig.enableMarginSeverityGate}
                  onChange={(e) => updateConfig({ enableMarginSeverityGate: e.target.checked })}
                  className="mt-0.5 accent-indigo-600"
                />
                <div className="text-[11px]">
                  <span className="font-bold text-slate-900 block">Margin + Severity Gate</span>
                  <span className="text-slate-500">IF |p₁−p₂| &le; &theta; AND Severity &ge; s</span>
                </div>
              </label>

              <label
                className={`flex items-start space-x-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  riskConfig.enableBlackBoxDisparityGate ? 'bg-indigo-50/70 border-indigo-300' : 'bg-white border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={riskConfig.enableBlackBoxDisparityGate}
                  onChange={(e) => updateConfig({ enableBlackBoxDisparityGate: e.target.checked })}
                  className="mt-0.5 accent-indigo-600"
                />
                <div className="text-[11px]">
                  <span className="font-bold text-slate-900 block">Black-Box Disparity Gate</span>
                  <span className="text-slate-500">Low explainability + group gap</span>
                </div>
              </label>
            </div>

            {/* Sliders Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">OOD Cutoff (z-dist)</span>
                  <span className="font-mono font-bold text-indigo-700">{riskConfig.oodThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.3}
                  max={3.5}
                  step={0.05}
                  value={riskConfig.oodThreshold}
                  onChange={(e) => updateConfig({ oodThreshold: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Entropy Gate H(p)</span>
                  <span className="font-mono font-bold text-indigo-700">{riskConfig.entropyThreshold.toFixed(2)} bits</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={0.99}
                  step={0.02}
                  value={riskConfig.entropyThreshold}
                  onChange={(e) => updateConfig({ entropyThreshold: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Margin Cutoff |p₁−p₂|</span>
                  <span className="font-mono font-bold text-indigo-700">&le; {riskConfig.marginThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.60}
                  step={0.05}
                  value={riskConfig.marginThreshold}
                  onChange={(e) => updateConfig({ marginThreshold: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Severity Gate (s)</span>
                  <span className="font-mono font-bold text-indigo-700">&ge; {(riskConfig.severityThreshold * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={0.90}
                  step={0.05}
                  value={riskConfig.severityThreshold}
                  onChange={(e) => updateConfig({ severityThreshold: parseFloat(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Medium-Tier Audit %</span>
                  <span className={`font-mono font-bold ${riskConfig.mediumTierReviewRate < 20 ? 'text-rose-600' : 'text-indigo-700'}`}>
                    {riskConfig.mediumTierReviewRate}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={riskConfig.mediumTierReviewRate}
                  onChange={(e) => updateConfig({ mediumTierReviewRate: parseInt(e.target.value, 10) })}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Low-Tier Blind Sample %</span>
                  <span className="font-mono font-bold text-indigo-700">{riskConfig.lowTierAuditRate}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={2}
                  value={riskConfig.lowTierAuditRate}
                  onChange={(e) => updateConfig({ lowTierAuditRate: parseInt(e.target.value, 10) })}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-700">Automation Bias Rate</span>
                  <span className={`font-mono font-bold ${riskConfig.automationBiasRate >= 45 ? 'text-rose-600' : 'text-indigo-700'}`}>
                    {riskConfig.automationBiasRate}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={75}
                  step={5}
                  value={riskConfig.automationBiasRate}
                  onChange={(e) => updateConfig({ automationBiasRate: parseInt(e.target.value, 10) })}
                  className="w-full accent-rose-600 cursor-pointer"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => updateConfig({ enforceBlindReview: !riskConfig.enforceBlindReview })}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center transition-colors ${
                    riskConfig.enforceBlindReview
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {riskConfig.enforceBlindReview ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 mr-1.5" /> Blind Review: ON
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 mr-1.5" /> Blind Review: OFF
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Visual Diagnostics: 2-Column Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Chart 1: Risk-Tier Distribution & Coverage */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="mb-3">
                <h4 className="text-sm font-bold text-slate-900">Risk-Tier Distribution &amp; Review Coverage</h4>
                <p className="text-[11px] text-slate-500">
                  Cases escalated to human experts vs auto-passed and uncaptured errors per tier
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tierChartData} margin={{ top: 10, right: 10, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="tier" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e2e8f0' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Reviewed" stackId="a" fill="#4f46e5" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Auto-Passed" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Uncaptured Errors" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Margin Sampling vs. Decision Severity Scatter */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Margin Sampling |p₁−p₂| vs. Decision Severity
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Top-left quadrant = ambiguous high-severity cases; dashed lines = active HITL gate cutoffs
                  </p>
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                  Red = High/OOD
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, left: -12, bottom: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      dataKey="margin"
                      name="Margin |p1-p2|"
                      domain={[0, 1]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      label={{ value: 'Top-2 Margin |p₁ − p₂| (lower = ambiguous)', position: 'insideBottom', offset: -6, fontSize: 10, fill: '#64748b' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="severity"
                      name="Severity %"
                      domain={[10, 105]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <ZAxis type="number" dataKey="oodScore" range={[30, 180]} name="OOD Score" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg shadow-md p-2.5 text-[11px] text-slate-700 space-y-0.5">
                            <div className="font-bold text-slate-900">{d.id} ({d.tier} Risk)</div>
                            <div>Group: {d.sensitive}</div>
                            <div>Margin |p₁−p₂|: <strong>{d.margin}</strong> &bull; Severity: <strong>{d.severity}%</strong></div>
                            <div>OOD Score: <strong>{d.oodScore}</strong> {d.isOod ? '(OOD!)' : ''}</div>
                            <div className={d.reviewed ? 'text-indigo-700 font-semibold' : 'text-slate-500'}>
                              {d.reviewed ? 'Escalated to Human Review' : 'Auto-Decisioned'}
                              {d.isError ? ' • Model Error' : ''}
                            </div>
                          </div>
                        );
                      }}
                    />
                    {riskConfig.enableMarginSeverityGate && (
                      <>
                        <ReferenceLine
                          x={riskConfig.marginThreshold}
                          stroke="#4f46e5"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                        <ReferenceLine
                          y={Math.round(riskConfig.severityThreshold * 100)}
                          stroke="#4f46e5"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                      </>
                    )}
                    <Scatter data={scatterData} fill="#4f46e5">
                      {scatterData.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={
                            entry.isOod
                              ? '#e11d48'
                              : entry.tier === 'High'
                              ? '#f97316'
                              : entry.reviewed
                              ? '#4f46e5'
                              : '#94a3b8'
                          }
                          fillOpacity={entry.isOod || entry.isError ? 0.92 : 0.6}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Human-Review Trigger Attribution Strip */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Active Human-Review Trigger Counts (Cases May Match Multiple Gates)
              </span>
              <span className="text-[11px] text-slate-500">
                {riskSummary.blackBoxDisparityCount} black-box disparity cases detected
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {triggerChartData.map((t) => (
                <div key={t.name} className="bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-center">
                  <div className="text-base font-bold text-slate-900 font-mono">{t.count}</div>
                  <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{t.name}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Case Triage Queue Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center space-x-2">
                <Filter className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  Live Risk-Tier Classifier Triage Queue (Top 18 Prioritized Test Records)
                </h4>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(
                  [
                    ['all', 'All'],
                    ['escalated', 'Escalated HITL'],
                    ['uncaptured', 'Uncaptured Errors'],
                    ['ood', 'OOD Anomalies'],
                    ['high', 'High Tier'],
                    ['medium', 'Medium Tier']
                  ] as [QueueFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setQueueFilter(key)}
                    className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                      queueFilter === key
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2 px-3">Case / Cohort</th>
                    <th className="py-2 px-2">Prob / Margin</th>
                    <th className="py-2 px-2">Entropy H(p)</th>
                    <th className="py-2 px-2">OOD z-dist</th>
                    <th className="py-2 px-2">Severity</th>
                    <th className="py-2 px-2">Explainability</th>
                    <th className="py-2 px-2">Risk Tier</th>
                    <th className="py-2 px-3">Human-Review Condition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCases.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No records match this filter under the active risk-tier configuration.
                      </td>
                    </tr>
                  ) : (
                    filteredCases.map((c) => (
                      <tr key={c.id} className={c.effectiveMitigatedError ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                        <td className="py-2 px-3">
                          <div className="font-mono font-semibold text-slate-800">{c.id}</div>
                          <div className="text-[10px] text-slate-500">{c.sensitive}</div>
                        </td>
                        <td className="py-2 px-2 font-mono">
                          <span className="text-slate-800 font-semibold">{(c.probability * 100).toFixed(0)}%</span>
                          <span className="text-slate-400 block text-[10px]">M: {c.margin.toFixed(2)}</span>
                        </td>
                        <td className="py-2 px-2 font-mono">
                          <span className={c.entropy >= riskConfig.entropyThreshold ? 'text-indigo-700 font-bold' : 'text-slate-600'}>
                            {c.entropy.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-mono">
                          <span className={c.isOod ? 'text-rose-700 font-bold' : 'text-slate-600'}>
                            {c.oodScore.toFixed(2)}{c.isOod ? ' !' : ''}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="w-16 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full ${
                                c.severityScore >= 0.7 ? 'bg-rose-500' : c.severityScore >= 0.5 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.round(c.severityScore * 100)}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">{Math.round(c.severityScore * 100)}%</span>
                        </td>
                        <td className="py-2 px-2">
                          <span className="font-mono text-slate-700">{Math.round(c.localInterpretability * 100)}%</span>
                          <span className="block text-[10px] text-slate-400 truncate max-w-[110px]" title={c.topDriver}>
                            {c.topDriver}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span className={`inline-block px-2 py-0.5 rounded border font-semibold ${TIER_COLORS[c.riskTier]}`}>
                            {c.riskTier}
                          </span>
                          {c.isError && (
                            <span className="block text-[9px] font-bold text-rose-600 mt-0.5">
                              {c.effectiveMitigatedError ? 'UNCAUGHT ERR' : 'CAUGHT ERR'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {c.requiresHumanReview ? (
                            <div className="flex flex-wrap gap-1">
                              {c.reviewTriggers.map((tr) => (
                                <span
                                  key={tr}
                                  className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-medium"
                                >
                                  {tr}
                                </span>
                              ))}
                              {c.automationBiasVulnerable && (
                                <span
                                  className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px]"
                                  title="High model confidence visible to unblinded reviewer increases automation bias"
                                >
                                  Bias Risk
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Auto-Decision</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STAKEHOLDERS, HARMS, SEVERITY & RESIDUAL RISK REGISTER */}
      {activeTab === 'stakeholders' && (
        <div className="p-5 sm:p-6 space-y-6">
          {/* Prioritized Fictional Assessment Callout */}
          <div className="p-4 sm:p-5 rounded-xl bg-linear-to-r from-indigo-50 to-slate-50 border border-indigo-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                <Sparkles className="w-3.5 h-3.5 mr-1" />
                Prioritized Fictional AI Impact Assessment &bull; Priority #1
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {prioritizedEntry.stakeholder} — {prioritizedEntry.harmCategory}
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed max-w-3xl">
                {prioritizedEntry.harmDescription}{' '}
                <strong className="text-indigo-800">Active Control:</strong> {prioritizedEntry.mitigationControl}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-center px-3 py-2 bg-white border border-slate-200 rounded-lg">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Inherent</div>
                <div className="text-base font-bold text-rose-700">{prioritizedEntry.inherentScore}/25</div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
              <div className="text-center px-3 py-2 bg-white border border-slate-200 rounded-lg">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Residual</div>
                <div className="text-base font-bold text-indigo-700">{prioritizedEntry.residualScore}/25</div>
              </div>
              <button
                onClick={handleExportRegisterJSON}
                className="inline-flex items-center px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export JSON
              </button>
            </div>
          </div>

          {/* 5x5 Risk Matrix Heatmap + Inherent vs Residual Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 5x5 Matrix */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">5&times;5 Severity &times; Likelihood Risk Matrix</h4>
                  <p className="text-[11px] text-slate-500">Toggle between Inherent and Mitigated Residual risk positions</p>
                </div>
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px]">
                  <button
                    onClick={() => setHeatmapMode('inherent')}
                    className={`px-2 py-0.5 rounded font-semibold ${
                      heatmapMode === 'inherent' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Inherent
                  </button>
                  <button
                    onClick={() => setHeatmapMode('residual')}
                    className={`px-2 py-0.5 rounded font-semibold ${
                      heatmapMode === 'residual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Residual
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1 text-[10px]">
                <div />
                {[1, 2, 3, 4, 5].map((lik) => (
                  <div key={lik} className="text-center font-semibold text-slate-500 pb-0.5">
                    L{lik}
                  </div>
                ))}
                {[5, 4, 3, 2, 1].map((sev) => (
                  <React.Fragment key={sev}>
                    <div className="flex items-center justify-end pr-1.5 font-semibold text-slate-500">
                      S{sev}
                    </div>
                    {[1, 2, 3, 4, 5].map((lik) => {
                      const score = sev * lik;
                      const cellBg =
                        score >= 15
                          ? 'bg-rose-100/90 border-rose-200'
                          : score >= 8
                          ? 'bg-amber-100/80 border-amber-200'
                          : 'bg-emerald-50/90 border-emerald-200';
                      const occupants = stakeholderRegister.filter((r) => {
                        if (heatmapMode === 'inherent') {
                          return r.severity === sev && r.likelihood === lik;
                        }
                        // Map residual score deterministically onto matrix cell
                        const estLik = Math.max(1, Math.min(5, Math.round(r.residualScore / Math.max(1, r.severity))));
                        const estSev = Math.max(1, Math.min(5, r.residualScore <= 5 ? Math.min(sev, 2) : Math.round(r.residualScore / estLik)));
                        return estSev === sev && estLik === lik;
                      });
                      return (
                        <div
                          key={`${sev}_${lik}`}
                          className={`h-11 rounded border ${cellBg} flex flex-wrap items-center justify-center gap-0.5 p-0.5 relative`}
                          title={`Severity ${sev} × Likelihood ${lik} = ${score}`}
                        >
                          {occupants.map((o) => (
                            <span
                              key={o.id}
                              className="px-1 py-0.5 rounded bg-slate-900 text-white text-[9px] font-bold leading-none"
                              title={`#${o.priorityRank}: ${o.stakeholder}`}
                            >
                              #{o.priorityRank}
                            </span>
                          ))}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>
              <div className="text-[10px] text-slate-500 flex items-center justify-between pt-1">
                <span>Y-Axis: Severity (S1–S5) &bull; X-Axis: Likelihood (L1–L5)</span>
                <span className="flex items-center gap-2">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-200" /> Low
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-200" /> Med
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-200" /> High
                </span>
              </div>
            </div>

            {/* Inherent vs Residual Bar Chart */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="mb-3">
                <h4 className="text-sm font-bold text-slate-900">Inherent vs. Residual Risk Reduction</h4>
                <p className="text-[11px] text-slate-500">
                  Live risk scores (1–25) responding to your fairness mitigation and HITL gate controls
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stakeholderChartData}
                    layout="vertical"
                    margin={{ top: 5, right: 18, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" domain={[0, 25]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 10, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e2e8f0' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Inherent" fill="#f43f5e" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="Residual" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Stakeholder & Harm Register Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Stakeholder &amp; Role</th>
                    <th className="py-2.5 px-3">Harm Category &amp; Impact</th>
                    <th className="py-2.5 px-2 text-center">S&times;L</th>
                    <th className="py-2.5 px-2">Inherent</th>
                    <th className="py-2.5 px-3">Mitigation Control</th>
                    <th className="py-2.5 px-2">Residual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stakeholderRegister.map((r) => (
                    <tr key={r.id} className={r.priorityRank === 1 ? 'bg-indigo-50/30' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">#{r.priorityRank}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{r.stakeholder}</div>
                        <div className="text-[10px] text-slate-500">{r.role}</div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border mb-1 ${HARM_BADGE[r.harmCategory]}`}>
                          {r.harmCategory}
                        </span>
                        <p className="text-[11px] text-slate-600 leading-snug">{r.harmDescription}</p>
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-[11px] text-slate-600">
                        {r.severity}&times;{r.likelihood}
                      </td>
                      <td className="py-3 px-2">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${TIER_COLORS[r.inherentTier]}`}>
                          {r.inherentTier} ({r.inherentScore})
                        </span>
                      </td>
                      <td className="py-3 px-3 max-w-xs text-[11px] text-slate-700 leading-snug">
                        {r.mitigationControl}
                      </td>
                      <td className="py-3 px-2">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${TIER_COLORS[r.residualTier]}`}>
                          {r.residualTier} ({r.residualScore})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 4 INTERACTIVE RISK ASSESSMENT SCENARIOS */}
      {activeTab === 'scenarios' && (
        <div className="p-5 sm:p-6 space-y-5">
          {/* Scenario Selector Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {RISK_ASSESSMENT_SCENARIOS.map((sc) => {
              const isSelected = sc.id === activeScenario.id;
              const answeredId = selectedAnswers[sc.id];
              const isCorrect = answeredId ? sc.options.find((o) => o.id === answeredId)?.isCorrect : false;
              return (
                <button
                  key={sc.id}
                  onClick={() => setActiveScenarioId(sc.id)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-indigo-50/90 border-indigo-400 ring-1 ring-indigo-300'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                      Scenario {sc.number}
                    </span>
                    {answeredId && (
                      isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      )
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-900 line-clamp-2">{sc.title}</p>
                </button>
              );
            })}
          </div>

          {/* Active Scenario Card */}
          <div className="border border-slate-200 rounded-xl bg-white p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {activeScenario.frameworkTag}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Recommended dataset: <strong className="text-slate-700">{activeScenario.recommendedDatasetId}</strong>
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <Brain className="w-4 h-4 mr-2 text-indigo-600 shrink-0" />
                  {activeScenario.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed max-w-4xl">
                  {activeScenario.prompt}
                </p>
              </div>

              <button
                onClick={handleApplyScenarioPreset}
                className="inline-flex items-center px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs shrink-0 transition-colors"
              >
                <Play className="w-3.5 h-3.5 mr-1.5 fill-current" />
                {activeScenario.presetLabel}
              </button>
            </div>

            {/* Interactive Options */}
            <div className="space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Select the best risk-assessment strategy or diagnosis:
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeScenario.options.map((opt, idx) => {
                  const isPicked = scenarioSelectedOpt === opt.id;
                  let styleClass = 'bg-slate-50/70 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40';
                  if (isPicked) {
                    styleClass = opt.isCorrect
                      ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300'
                      : 'bg-rose-50 border-rose-300 ring-1 ring-rose-200';
                  } else if (scenarioIsRevealed && opt.isCorrect) {
                    styleClass = 'bg-emerald-50/70 border-emerald-300';
                  }

                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setSelectedAnswers((prev) => ({ ...prev, [activeScenario.id]: opt.id }));
                        setRevealedSolutions((prev) => ({ ...prev, [activeScenario.id]: true }));
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all ${styleClass}`}
                    >
                      <div className="flex items-start space-x-2.5">
                        <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-[11px] font-bold text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-slate-900 leading-snug">{opt.label}</p>
                          {(isPicked || (scenarioIsRevealed && opt.isCorrect)) && (
                            <p className={`text-[11px] leading-snug ${opt.isCorrect ? 'text-emerald-800' : 'text-rose-700'}`}>
                              {opt.feedback}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expert Solution Reveal */}
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() =>
                  setRevealedSolutions((prev) => ({
                    ...prev,
                    [activeScenario.id]: !prev[activeScenario.id]
                  }))
                }
                className="inline-flex items-center text-xs font-semibold text-indigo-700 hover:text-indigo-900"
              >
                <Info className="w-3.5 h-3.5 mr-1.5" />
                {scenarioIsRevealed ? 'Hide Expert Solution & Rationale' : 'Reveal Expert Solution & Rationale'}
              </button>
              <span className="text-[11px] text-slate-400 font-mono">
                {activeScenario.keyMechanism}
              </span>
            </div>

            {scenarioIsRevealed && (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                <div className="flex items-center font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" />
                  Expert Solution &amp; Governance Rationale
                </div>
                <p className="leading-relaxed">{activeScenario.solution}</p>
                <div className="pt-2 border-t border-emerald-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900">
                  <span>
                    <strong>Implemented Mechanism:</strong> {activeScenario.keyMechanism}
                  </span>
                  <button
                    onClick={handleApplyScenarioPreset}
                    className="inline-flex items-center font-bold text-indigo-700 hover:text-indigo-900 underline"
                  >
                    Inspect live on Risk-Tier Classifier <ArrowRight className="w-3 h-3 ml-1" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
