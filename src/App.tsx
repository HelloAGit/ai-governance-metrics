import React, { useState, useMemo, useEffect } from 'react';
import { DatasetMeta, MitigationType, RiskTierClassifierConfig } from './types';
import {
  getCreditDataset,
  getHiringDataset,
  getHealthcareDataset,
  getCriminalJusticeDataset,
  getEducationDataset,
  getInsuranceDataset,
  getFintechRiskTierDataset,
  generateSyntheticDataset
} from './lib/datasets';
import {
  trainBaselineModel,
  trainReweightedModel,
  calculateSampleWeights,
  runFairnessPipeline,
  optimizeGroupThresholds
} from './lib/models';
import { classifyRiskTiers, DEFAULT_RISK_CONFIG } from './lib/riskAssessment';
import { Header } from './components/Header';
import { DatasetSelector } from './components/DatasetSelector';
import { ScenarioWalkthrough } from './components/ScenarioWalkthrough';
import { MetricsOverview } from './components/MetricsOverview';
import { GovernanceCharts } from './components/GovernanceCharts';
import { MitigationComparison } from './components/MitigationComparison';
import { GroupBreakdown } from './components/GroupBreakdown';
import { InteractiveThresholds } from './components/InteractiveThresholds';
import { RiskAssessmentSection } from './components/RiskAssessmentSection';
import { AuditReportModal } from './components/AuditReportModal';
import { PythonCodeModal } from './components/PythonCodeModal';
import { AnimatedDemoController } from './components/AnimatedDemoController';

export const App: React.FC = () => {
  // Current Dataset State
  const [datasetId, setDatasetId] = useState<string>('credit_lending');
  const [syntheticBias, setSyntheticBias] = useState<number>(0.35);
  const [customDataset, setCustomDataset] = useState<DatasetMeta | null>(null);

  // Active Strategy View
  const [activeStrategy, setActiveStrategy] = useState<MitigationType>('threshold_tuning');

  // Interactive Custom Thresholds
  const [customThresholds, setCustomThresholds] = useState<Record<string, number>>({});

  // Modals & 120s Demo Tour
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);
  const [showCodeModal, setShowCodeModal] = useState<boolean>(false);
  const [isDemoActive, setIsDemoActive] = useState<boolean>(false);

  // Risk-Tier Classifier Configuration
  const [riskConfig, setRiskConfig] = useState<RiskTierClassifierConfig>(DEFAULT_RISK_CONFIG);

  // Resolved Dataset
  const currentDataset = useMemo<DatasetMeta>(() => {
    if (customDataset && customDataset.id === datasetId) {
      return customDataset;
    }
    switch (datasetId) {
      case 'tech_hiring':
        return getHiringDataset();
      case 'healthcare_triage':
        return getHealthcareDataset();
      case 'criminal_justice':
        return getCriminalJusticeDataset();
      case 'higher_education':
        return getEducationDataset();
      case 'auto_insurance':
        return getInsuranceDataset();
      case 'fintech_risk_tier':
        return getFintechRiskTierDataset();
      case 'synthetic_bias':
        return generateSyntheticDataset(syntheticBias);
      case 'credit_lending':
      default:
        return getCreditDataset();
    }
  }, [datasetId, syntheticBias, customDataset]);

  // Train/Test Split & Models Training
  const pipelineResults = useMemo(() => {
    const data = currentDataset.data;
    const n = data.length;
    // Stratified 70/30 split
    const trainCount = Math.floor(n * 0.7);
    const trainData = data.slice(0, trainCount);
    const testData = data.slice(trainCount);

    const featureNames = currentDataset.featureNames;

    // 1. Train Baseline
    const baselineModel = trainBaselineModel(trainData, featureNames);

    // 2. Train Reweighted
    const weights = calculateSampleWeights(trainData);
    const reweightedModel = trainReweightedModel(trainData, featureNames, weights);

    // 3. Initial threshold optimization
    const results = runFairnessPipeline(
      testData,
      baselineModel,
      reweightedModel,
      Object.keys(customThresholds).length > 0 ? customThresholds : undefined
    );

    return {
      baseline: results.baseline,
      reweighted: results.reweighted,
      thresholdTuned: results.thresholdTuned,
      trainData,
      testData,
      baselineModel,
      reweightedModel
    };
  }, [currentDataset, customThresholds]);

  // Sync custom thresholds default on dataset change
  useEffect(() => {
    const groups = [currentDataset.privilegedGroup, currentDataset.unprivilegedGroup];
    const initialTh: Record<string, number> = {};
    for (const g of groups) {
      initialTh[g] = pipelineResults.thresholdTuned.thresholds[g] ?? 0.5;
    }
    setCustomThresholds(initialTh);
  }, [currentDataset.id]);

  const activeResult = useMemo(() => {
    switch (activeStrategy) {
      case 'baseline':
        return pipelineResults.baseline;
      case 'reweighting':
        return pipelineResults.reweighted;
      case 'threshold_tuning':
      default:
        return pipelineResults.thresholdTuned;
    }
  }, [activeStrategy, pipelineResults]);

  const riskSummary = useMemo(
    () =>
      classifyRiskTiers(
        currentDataset,
        pipelineResults.trainData,
        pipelineResults.testData,
        pipelineResults.baselineModel,
        pipelineResults.reweightedModel,
        activeResult,
        riskConfig
      ),
    [currentDataset, pipelineResults, activeResult, riskConfig]
  );

  const handleChangeThreshold = (group: string, value: number) => {
    setCustomThresholds((prev) => ({
      ...prev,
      [group]: value
    }));
    setActiveStrategy('threshold_tuning');
  };

  const handleOptimizeCriteria = (criteria: 'equal_opportunity' | 'demographic_parity') => {
    const predictions = pipelineResults.baseline.predictions;
    const optimal = optimizeGroupThresholds(
      predictions.map((p) => ({
        actual: p.actual,
        probability: p.probability,
        sensitive: p.sensitive
      })),
      criteria
    );
    setCustomThresholds(optimal);
    setActiveStrategy('threshold_tuning');
  };

  const handleResetThresholds = () => {
    const resetTh = {
      [currentDataset.privilegedGroup]: 0.5,
      [currentDataset.unprivilegedGroup]: 0.5
    };
    setCustomThresholds(resetTh);
  };

  const handleSelectDatasetId = (id: string) => {
    setDatasetId(id);
    setCustomThresholds({});
  };

  const handleCustomDatasetLoaded = (meta: DatasetMeta) => {
    setCustomDataset(meta);
    setDatasetId(meta.id);
    setCustomThresholds({});
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Application Header */}
      <Header
        onOpenReport={() => setShowAuditModal(true)}
        onOpenPythonCode={() => setShowCodeModal(true)}
        onReset={() => {
          setCustomThresholds({});
          setActiveStrategy('threshold_tuning');
        }}
        onOpenDemo={() => setIsDemoActive(true)}
        onJumpToRisk={() => {
          const el = document.getElementById('section-risk-assessment');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        isDemoActive={isDemoActive}
        isCompliant={activeResult.fairness.isFourFifthsCompliant}
        activeMethodTitle={activeResult.title}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* 1. Dataset Selection, Exploration & CSV Studio */}
        <div id="section-dataset-selector" className="scroll-mt-24 transition-all duration-300">
          <DatasetSelector
            currentDataset={currentDataset}
            onSelectDatasetId={handleSelectDatasetId}
            syntheticBias={syntheticBias}
            onChangeSyntheticBias={setSyntheticBias}
            onCustomDatasetLoaded={handleCustomDatasetLoaded}
          />
        </div>

        {/* 2. Regulatory Scenario & Governance Impact Narrative */}
        <div id="section-scenario-walkthrough" className="scroll-mt-24 transition-all duration-300">
          <ScenarioWalkthrough
            dataset={currentDataset}
            activeStrategy={activeStrategy}
            activeResult={activeResult}
            baseline={pipelineResults.baseline}
          />
        </div>

        {/* 3. Primary Fairness & Utility KPI Cards */}
        <div id="section-metrics-overview" className="scroll-mt-24 transition-all duration-300">
          <MetricsOverview
            currentFairness={activeResult.fairness}
            baselineFairness={pipelineResults.baseline.fairness}
            isBaseline={activeStrategy === 'baseline'}
          />
        </div>

        {/* 4. Comprehensive Governance Metrics Visual Diagnostics */}
        <div id="section-governance-charts" className="scroll-mt-24 transition-all duration-300">
          <GovernanceCharts
            baseline={pipelineResults.baseline}
            reweighted={pipelineResults.reweighted}
            thresholdTuned={pipelineResults.thresholdTuned}
            activeResult={activeResult}
            dataset={currentDataset}
          />
        </div>

        {/* 5. 3-Strategy Comparison: Baseline vs In-Processing vs Post-Processing */}
        <div id="section-mitigation-comparison" className="scroll-mt-24 transition-all duration-300">
          <MitigationComparison
            baseline={pipelineResults.baseline}
            reweighted={pipelineResults.reweighted}
            thresholdTuned={pipelineResults.thresholdTuned}
            activeMethod={activeStrategy}
            onSelectMethod={setActiveStrategy}
            dataset={currentDataset}
          />
        </div>

        {/* 6. Interactive Group Threshold Tuner */}
        <div id="section-interactive-thresholds" className="scroll-mt-24 transition-all duration-300">
          <InteractiveThresholds
            dataset={currentDataset}
            thresholds={customThresholds}
            onChangeThreshold={handleChangeThreshold}
            onOptimizeCriteria={handleOptimizeCriteria}
            onResetThresholds={handleResetThresholds}
            currentDpGap={pipelineResults.thresholdTuned.fairness.demographicParityGap}
            currentEoGap={pipelineResults.thresholdTuned.fairness.equalOpportunityGap}
            currentAccuracy={pipelineResults.thresholdTuned.fairness.overallAccuracy}
          />
        </div>

        {/* 7. Demographic Subgroup Confusion Matrices & Disparities */}
        <div id="section-group-breakdown" className="scroll-mt-24 transition-all duration-300">
          <GroupBreakdown
            fairness={activeResult.fairness}
            dataset={currentDataset}
            activeMethodName={activeResult.title}
          />
        </div>

        {/* 8. AI Risk Assessment & Impact + Risk-Tier Classifier with Human-Review Conditions */}
        <div id="section-risk-assessment" className="scroll-mt-24 transition-all duration-300">
          <RiskAssessmentSection
            dataset={currentDataset}
            activeResult={activeResult}
            riskConfig={riskConfig}
            onChangeRiskConfig={setRiskConfig}
            riskSummary={riskSummary}
            onSelectDatasetId={handleSelectDatasetId}
            onSelectStrategy={setActiveStrategy}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            AI Governance Metrics Suite &bull; Ported from{' '}
            <strong className="text-slate-700">HelloAGit/ai-governance-metrics</strong>
          </span>
          <span className="text-slate-400">
            Demographic Parity &bull; Equal Opportunity &bull; Sample Reweighting &bull; Threshold Tuning &bull; EEOC 4/5ths Rule
          </span>
        </div>
      </footer>

      {/* 120-Second Animated Demo Controller */}
      <AnimatedDemoController
        isOpen={isDemoActive}
        onClose={() => setIsDemoActive(false)}
        onSelectDatasetId={handleSelectDatasetId}
        onSelectStrategy={setActiveStrategy}
        onOptimizeCriteria={handleOptimizeCriteria}
        onOpenReport={() => setShowAuditModal(true)}
        onCloseReport={() => setShowAuditModal(false)}
        currentDataset={currentDataset}
        activeStrategy={activeStrategy}
      />

      {/* Modals */}
      <AuditReportModal
        isOpen={showAuditModal}
        onClose={() => setShowAuditModal(false)}
        dataset={currentDataset}
        baseline={pipelineResults.baseline}
        activeResult={activeResult}
        riskSummary={riskSummary}
      />

      <PythonCodeModal
        isOpen={showCodeModal}
        onClose={() => setShowCodeModal(false)}
        dataset={currentDataset}
      />
    </div>
  );
};
