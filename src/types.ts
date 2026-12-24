export interface DataPoint {
  id: string;
  features: Record<string, number>;
  label: number; // 0 or 1
  sensitive: string; // Group identifier (e.g. '0' vs '1' or 'Female' vs 'Male')
}

export interface GovernanceScenario {
  regulatoryDomain: string;
  decisionImpact: string;
  baselineHarm: string;
  reweightingEffect: string;
  thresholdTuningEffect: string;
  recommendedAction: string;
}

export interface DatasetMeta {
  id: string;
  name: string;
  tag: string;
  description: string;
  task: string;
  sensitiveAttributeName: string;
  privilegedGroup: string;
  unprivilegedGroup: string;
  targetLabelName: string;
  data: DataPoint[];
  featureNames: string[];
  scenario: GovernanceScenario;
}

export interface GroupPerformance {
  group: string;
  count: number;
  positiveRate: number; // Selection rate P(Y_pred=1)
  tpr: number; // True Positive Rate (Recall)
  fpr: number; // False Positive Rate
  precision: number; // Positive Predictive Value
  accuracy: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface FairnessReport {
  demographicParityGap: number; // max(rate) - min(rate)
  demographicParityRatio: number; // min(rate) / max(rate) (Disparate Impact)
  equalOpportunityGap: number; // max(tpr) - min(tpr)
  equalizedOddsGap: number; // max(tpr_gap, fpr_gap)
  predictiveParityGap: number; // max(precision) - min(precision)
  overallAccuracy: number;
  overallPrecision: number;
  overallRecall: number;
  overallPositiveRate: number;
  isFourFifthsCompliant: boolean; // disparate impact ratio >= 0.8
  groups: Record<string, GroupPerformance>;
}

export type MitigationType = 'baseline' | 'reweighting' | 'threshold_tuning';

export interface ModelEvaluationResult {
  mitigationType: MitigationType;
  title: string;
  description: string;
  predictions: {
    id: string;
    actual: number;
    probability: number;
    predicted: number;
    sensitive: string;
  }[];
  thresholds: Record<string, number>;
  fairness: FairnessReport;
}

export type RiskTier = 'Low' | 'Medium' | 'High';

export type HarmCategory =
  | 'Allocative Harm'
  | 'Representational Harm'
  | 'Operational / Financial'
  | 'Explainability / Legal';

export interface StakeholderImpact {
  id: string;
  stakeholder: string;
  role: 'Directly Affected' | 'Institutional Operator' | 'Regulator / Auditor' | 'Downstream Ecosystem';
  harmCategory: HarmCategory;
  harmDescription: string;
  severity: number; // 1-5
  likelihood: number; // 1-5
  inherentScore: number; // severity * likelihood (1-25)
  inherentTier: RiskTier;
  mitigationControl: string;
  residualScore: number; // 1-25
  residualTier: RiskTier;
  priorityRank: number;
  isPrioritized?: boolean;
}

export interface RiskTierClassifierConfig {
  entropyThreshold: number; // 0.30 - 0.99 (Shannon entropy bits)
  marginThreshold: number; // 0.05 - 0.60 (|p1 - p2| margin sampling cutoff)
  severityThreshold: number; // 0.35 - 0.95 (normalized financial/decision severity)
  oodThreshold: number; // 1.2 - 4.0 (standardized Euclidean/z-score distance)
  enableOodGate: boolean;
  enableEntropyGate: boolean;
  enableMarginSeverityGate: boolean;
  enableBlackBoxDisparityGate: boolean;
  mediumTierReviewRate: number; // 0 - 100 (% audited in Medium tier)
  lowTierAuditRate: number; // 0 - 50 (% random blind audit in Low tier)
  automationBiasRate: number; // 0 - 80 (% chance reviewer rubber-stamps confident model label)
  enforceBlindReview: boolean; // Hides model confidence/label from reviewer to reduce automation bias
}

export interface CaseRiskEvaluation {
  id: string;
  sensitive: string;
  actual: number;
  probability: number;
  predicted: number;
  isError: boolean;
  isHighSeverityError: boolean; // FN on qualified or FP high-value default
  entropy: number; // Shannon entropy [0, 1]
  margin: number; // |p1 - p2| = |2p - 1| in [0, 1]
  epistemicVariance: number; // proxy variance from baseline vs reweighted divergence
  oodScore: number; // standardized distance from training centroid
  isOod: boolean;
  severityScore: number; // [0, 1]
  localInterpretability: number; // [0, 1], low = black-box / conflicted predictors
  topDriver: string;
  disparityExposure: boolean;
  inherentRiskScore: number; // [0, 100]
  riskTier: RiskTier;
  requiresHumanReview: boolean;
  reviewTriggers: string[];
  automationBiasVulnerable: boolean;
  effectiveMitigatedError: boolean; // true if error remains uncaptured even after HITL due to automation bias or skipped review
}

export interface RiskTierSummary {
  totalCases: number;
  tierCounts: Record<RiskTier, number>;
  tierReviewCounts: Record<RiskTier, number>;
  tierErrorCounts: Record<RiskTier, number>;
  tierUncapturedErrorCounts: Record<RiskTier, number>;
  totalReviewCount: number;
  reviewRatePct: number;
  oodCount: number;
  oodCapturedCount: number;
  highSeverityErrorsTotal: number;
  highSeverityErrorsCaptured: number;
  highSeverityCaptureRatePct: number;
  effectiveBiasAdjustedCapturePct: number;
  mediumTierErrorRatePct: number;
  mediumTierReviewRatePct: number;
  naiveResidualRisk: 'Low' | 'Medium' | 'High' | 'Critical';
  effectiveResidualRisk: 'Low' | 'Medium' | 'High' | 'Critical';
  effectiveResidualScore: number; // 0-100
  naiveResidualScore: number; // 0-100
  automationBiasFailures: number;
  blackBoxDisparityCount: number;
  triggerBreakdown: Record<string, number>;
  cases: CaseRiskEvaluation[];
}

export interface RiskScenarioOption {
  id: string;
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export interface RiskAssessmentScenario {
  id: string;
  number: number;
  title: string;
  frameworkTag: string;
  recommendedDatasetId: string;
  prompt: string;
  options: RiskScenarioOption[];
  solution: string;
  keyMechanism: string;
  presetLabel: string;
  presetConfig: Partial<RiskTierClassifierConfig>;
  presetStrategy?: MitigationType;
}

