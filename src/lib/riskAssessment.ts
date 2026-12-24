import {
  CaseRiskEvaluation,
  DatasetMeta,
  DataPoint,
  FairnessReport,
  ModelEvaluationResult,
  RiskAssessmentScenario,
  RiskTier,
  RiskTierClassifierConfig,
  RiskTierSummary,
  StakeholderImpact
} from '../types';
import { TrainedModel } from './models';

export const DEFAULT_RISK_CONFIG: RiskTierClassifierConfig = {
  entropyThreshold: 0.85,
  marginThreshold: 0.30,
  severityThreshold: 0.58,
  oodThreshold: 2.15,
  enableOodGate: true,
  enableEntropyGate: true,
  enableMarginSeverityGate: true,
  enableBlackBoxDisparityGate: true,
  mediumTierReviewRate: 35,
  lowTierAuditRate: 5,
  automationBiasRate: 30,
  enforceBlindReview: false
};

// Deterministic hash in [0, 1) so audit sampling & automation bias simulation stay stable per record
function deterministicUnitHash(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Predictive Shannon Entropy H(p) in bits [0, 1]
 * Peaked at 1.0 when p = 0.5 (maximum aleatoric uncertainty)
 */
export function computeEntropy(p: number): number {
  const clamped = Math.max(1e-6, Math.min(1 - 1e-6, p));
  return Number((-(clamped * Math.log2(clamped) + (1 - clamped) * Math.log2(1 - clamped))).toFixed(4));
}

/**
 * Top-2 Probability Margin Sampling M(p) = |p_1 - p_2| = |2p - 1| in [0, 1]
 * Small margin indicates an ambiguous decision boundary case.
 */
export function computeMargin(p: number): number {
  return Number(Math.abs(2 * p - 1).toFixed(4));
}

function getTierFromScore25(score: number): RiskTier {
  if (score >= 15) return 'High';
  if (score >= 8) return 'Medium';
  return 'Low';
}

function getResidualLabel(score100: number): 'Low' | 'Medium' | 'High' | 'Critical' {
  if (score100 >= 70) return 'Critical';
  if (score100 >= 48) return 'High';
  if (score100 >= 25) return 'Medium';
  return 'Low';
}

/**
 * Core Risk-Tier Classifier with Uncertainty, Margin Sampling, OOD Detection,
 * Black-Box Disparity Conditions, and Automation-Bias-Adjusted Residual Risk.
 */
export function classifyRiskTiers(
  dataset: DatasetMeta,
  trainData: DataPoint[],
  testData: DataPoint[],
  baselineModel: TrainedModel,
  reweightedModel: TrainedModel,
  activeResult: ModelEvaluationResult,
  config: RiskTierClassifierConfig
): RiskTierSummary {
  const features = dataset.featureNames;

  // 1. Compute training feature statistics (centroid + std) for standardized OOD scoring
  const means: Record<string, number> = {};
  const stds: Record<string, number> = {};
  const mins: Record<string, number> = {};
  const maxs: Record<string, number> = {};

  for (const f of features) {
    const vals = trainData.map((d) => d.features[f] ?? 0);
    const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const variance =
      vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (vals.length || 1);
    means[f] = mean;
    stds[f] = Math.sqrt(variance) || 1;
    mins[f] = Math.min(...vals);
    maxs[f] = Math.max(...vals);
  }

  // 2. Compute cohort-level disparity signals from active fairness report
  const fairness: FairnessReport = activeResult.fairness;
  const groups = Object.values(fairness.groups);
  const maxTpr = groups.length ? Math.max(...groups.map((g) => g.tpr)) : 0;
  const maxFpr = groups.length ? Math.max(...groups.map((g) => g.fpr)) : 0;

  const disadvantagedGroups = new Set<string>();
  for (const g of groups) {
    if (maxTpr - g.tpr > 0.08 || maxFpr - g.fpr > 0.08 || (g.group === dataset.unprivilegedGroup && !fairness.isFourFifthsCompliant)) {
      disadvantagedGroups.add(g.group);
    }
  }

  // Map test records by id for feature lookup
  const testMap = new Map<string, DataPoint>();
  for (const pt of testData) testMap.set(pt.id, pt);

  const tierCounts: Record<RiskTier, number> = { Low: 0, Medium: 0, High: 0 };
  const tierReviewCounts: Record<RiskTier, number> = { Low: 0, Medium: 0, High: 0 };
  const tierErrorCounts: Record<RiskTier, number> = { Low: 0, Medium: 0, High: 0 };
  const tierUncapturedErrorCounts: Record<RiskTier, number> = { Low: 0, Medium: 0, High: 0 };
  const triggerBreakdown: Record<string, number> = {
    'High Risk Tier': 0,
    'OOD Edge Case': 0,
    'High Entropy (Uncertainty)': 0,
    'Margin + High Severity': 0,
    'Black-Box Disparity': 0,
    'Medium-Tier Audit Sample': 0,
    'Low-Tier Blind Sample': 0
  };

  let totalReviewCount = 0;
  let oodCount = 0;
  let oodCapturedCount = 0;
  let highSeverityErrorsTotal = 0;
  let highSeverityErrorsCaptured = 0;
  let effectiveBiasAdjustedCaptured = 0;
  let automationBiasFailures = 0;
  let blackBoxDisparityCount = 0;

  const cases: CaseRiskEvaluation[] = activeResult.predictions.map((pred) => {
    const pt = testMap.get(pred.id);
    const featVals = pt?.features ?? {};

    // Probability signals
    const pBase = baselineModel.predictProbability(featVals);
    const pRew = reweightedModel.predictProbability(featVals);
    const pActive = pred.probability;

    // Shannon entropy (aleatoric uncertainty) & margin (top-2 probability gap)
    const entropy = computeEntropy(pActive);
    const margin = computeMargin(pActive);

    // Epistemic disagreement proxy: variance between baseline and reweighted models
    const epistemicVariance = Number(Math.pow(pBase - pRew, 2).toFixed(4));

    // OOD standardized RMS z-score distance from training distribution
    let sumSqZ = 0;
    let absContribSum = 0;
    let maxContribAbs = 0;
    let topDriver = features[0] || 'feature';
    let posContrib = 0;
    let negContrib = 0;

    for (const f of features) {
      const z = ((featVals[f] ?? means[f]) - means[f]) / stds[f];
      sumSqZ += z * z;
      const contrib = z * (baselineModel.weights[f] ?? 0);
      const absC = Math.abs(contrib);
      absContribSum += absC;
      if (contrib >= 0) posContrib += absC;
      else negContrib += absC;
      if (absC > maxContribAbs) {
        maxContribAbs = absC;
        topDriver = f;
      }
    }

    const rmsZ = Math.sqrt(sumSqZ / (features.length || 1));
    // Boost OOD signal gently when epistemic disagreement is notable
    const oodScore = Number((rmsZ + Math.min(0.8, Math.sqrt(epistemicVariance) * 2.2)).toFixed(2));
    const isOod = oodScore >= config.oodThreshold;

    // Local interpretability proxy [0, 1]: high when one direction/feature dominates cleanly,
    // low when opposing predictor contributions cancel each other out ("black-box conflict")
    const directionalAgreement = absContribSum > 1e-6 ? Math.abs(posContrib - negContrib) / absContribSum : 0;
    const dominance = absContribSum > 1e-6 ? maxContribAbs / absContribSum : 0;
    const localInterpretability = Number(
      Math.max(0.12, Math.min(0.98, 0.55 * directionalAgreement + 0.45 * dominance)).toFixed(2)
    );

    // Domain severity score [0, 1]
    // Prioritizes high loan amount / income exposure / debt burden / unfavorable adverse decisions
    let severityScore = 0.42;
    const sizeKey = features.find((f) =>
      ['loan_amount_k', 'annual_income_k', 'priors_count', 'comorbidity_index', 'annual_miles_k'].includes(f)
    );
    const riskKey = features.find((f) =>
      ['debt_to_income', 'cashflow_volatility', 'symptom_severity', 'hard_braking_events', 'juvenile_charges'].includes(f)
    );

    if (sizeKey) {
      const range = maxs[sizeKey] - mins[sizeKey] || 1;
      const norm = Math.max(0, Math.min(1, ((featVals[sizeKey] ?? means[sizeKey]) - mins[sizeKey]) / range));
      severityScore += norm * 0.34;
    } else {
      severityScore += Math.min(0.28, rmsZ * 0.12);
    }

    if (riskKey) {
      const range = maxs[riskKey] - mins[riskKey] || 1;
      const norm = Math.max(0, Math.min(1, ((featVals[riskKey] ?? means[riskKey]) - mins[riskKey]) / range));
      severityScore += norm * 0.22;
    }

    // Denials on potentially qualified or approvals on extreme exposure elevate severity
    if (pred.predicted === 0 && pActive >= 0.35) severityScore += 0.08;
    if (isOod) severityScore += 0.1;
    severityScore = Number(Math.max(0.15, Math.min(0.99, severityScore)).toFixed(2));

    const disparityExposure = disadvantagedGroups.has(pred.sensitive);
    const isBlackBoxDisparity = disparityExposure && localInterpretability < 0.52;
    if (isBlackBoxDisparity) blackBoxDisparityCount++;

    // Composite Inherent Risk Score [0, 100]
    const inherentRiskScore = Math.round(
      Math.min(
        100,
        severityScore * 38 +
          entropy * 22 +
          Math.min(1, oodScore / 3.0) * 20 +
          (disparityExposure ? 12 : 0) +
          (1 - localInterpretability) * 8
      )
    );

    // Risk Tier assignment
    let riskTier: RiskTier = 'Low';
    if (inherentRiskScore >= 62 || (isOod && severityScore >= 0.65) || (isBlackBoxDisparity && severityScore >= 0.68)) {
      riskTier = 'High';
    } else if (inherentRiskScore >= 40 || margin <= 0.42 || disparityExposure) {
      riskTier = 'Medium';
    } else {
      riskTier = 'Low';
    }

    // Evaluate Human-Review Conditions (Logic Gates)
    const reviewTriggers: string[] = [];

    if (riskTier === 'High') {
      reviewTriggers.push('High Risk Tier');
    }
    if (config.enableOodGate && isOod) {
      reviewTriggers.push('OOD Edge Case');
    }
    if (config.enableEntropyGate && entropy >= config.entropyThreshold) {
      reviewTriggers.push('High Entropy (Uncertainty)');
    }
    if (config.enableMarginSeverityGate && margin <= config.marginThreshold && severityScore >= config.severityThreshold) {
      reviewTriggers.push('Margin + High Severity');
    }
    if (config.enableBlackBoxDisparityGate && isBlackBoxDisparity) {
      reviewTriggers.push('Black-Box Disparity');
    }

    // Sampling controls for Medium and Low tiers (to catch drift & measure automation bias)
    const sampleRoll = deterministicUnitHash(`${dataset.id}_${pred.id}_sample`) * 100;
    if (reviewTriggers.length === 0 && riskTier === 'Medium' && sampleRoll < config.mediumTierReviewRate) {
      reviewTriggers.push('Medium-Tier Audit Sample');
    }
    if (reviewTriggers.length === 0 && riskTier === 'Low' && sampleRoll < config.lowTierAuditRate) {
      reviewTriggers.push('Low-Tier Blind Sample');
    }

    const requiresHumanReview = reviewTriggers.length > 0;
    for (const trig of reviewTriggers) {
      triggerBreakdown[trig] = (triggerBreakdown[trig] || 0) + 1;
    }

    // Outcome error checks
    const isError = pred.predicted !== pred.actual;
    const isHighSeverityError = isError && (severityScore >= 0.55 || (pred.actual === 1 && pred.predicted === 0 && disparityExposure) || (pred.actual === 0 && pred.predicted === 1 && isOod));

    // Automation bias simulation:
    // When model appears confident (large margin) and blind review is NOT enforced, reviewers rubber-stamp errors.
    const confidenceBoost = margin >= 0.5 ? 1.25 : 0.72;
    const blindReduction = config.enforceBlindReview ? 0.35 : 1.0;
    const effectiveBiasProb = Math.min(0.92, (config.automationBiasRate / 100) * confidenceBoost * blindReduction);
    const biasRoll = deterministicUnitHash(`${dataset.id}_${pred.id}_bias`);
    const automationBiasVulnerable = requiresHumanReview && margin >= 0.45 && !config.enforceBlindReview;
    const reviewerMissedError = requiresHumanReview && isError && biasRoll < effectiveBiasProb;

    if (reviewerMissedError) {
      automationBiasFailures++;
    }

    const effectiveMitigatedError = isError && (!requiresHumanReview || reviewerMissedError);

    // Aggregate counters
    tierCounts[riskTier]++;
    if (requiresHumanReview) {
      tierReviewCounts[riskTier]++;
      totalReviewCount++;
    }
    if (isError) tierErrorCounts[riskTier]++;
    if (effectiveMitigatedError) tierUncapturedErrorCounts[riskTier]++;

    if (isOod) {
      oodCount++;
      if (requiresHumanReview) oodCapturedCount++;
    }
    if (isHighSeverityError) {
      highSeverityErrorsTotal++;
      if (requiresHumanReview) {
        highSeverityErrorsCaptured++;
        if (!reviewerMissedError) {
          effectiveBiasAdjustedCaptured++;
        }
      }
    }

    return {
      id: pred.id,
      sensitive: pred.sensitive,
      actual: pred.actual,
      probability: pActive,
      predicted: pred.predicted,
      isError,
      isHighSeverityError,
      entropy,
      margin,
      epistemicVariance,
      oodScore,
      isOod,
      severityScore,
      localInterpretability,
      topDriver,
      disparityExposure,
      inherentRiskScore,
      riskTier,
      requiresHumanReview,
      reviewTriggers,
      automationBiasVulnerable,
      effectiveMitigatedError
    };
  });

  const totalCases = cases.length || 1;
  const reviewRatePct = Number(((totalReviewCount / totalCases) * 100).toFixed(1));

  const highSeverityCaptureRatePct =
    highSeverityErrorsTotal > 0
      ? Number(((highSeverityErrorsCaptured / highSeverityErrorsTotal) * 100).toFixed(1))
      : 100;

  const effectiveBiasAdjustedCapturePct =
    highSeverityErrorsTotal > 0
      ? Number(((effectiveBiasAdjustedCaptured / highSeverityErrorsTotal) * 100).toFixed(1))
      : 100;

  const mediumTierErrorRatePct =
    tierCounts.Medium > 0
      ? Number(((tierErrorCounts.Medium / tierCounts.Medium) * 100).toFixed(1))
      : 0;

  const mediumTierReviewRatePct =
    tierCounts.Medium > 0
      ? Number(((tierReviewCounts.Medium / tierCounts.Medium) * 100).toFixed(1))
      : 0;

  // Residual risk scores (0-100): combine uncaptured high-severity errors, OOD gaps, Medium-tier blindspots, and fairness disparity
  const uncapturedOod = Math.max(0, oodCount - oodCapturedCount);
  const oodPenalty = oodCount > 0 ? (uncapturedOod / oodCount) * 28 : 0;
  const naiveErrorPenalty = (1 - highSeverityCaptureRatePct / 100) * 45;
  const effectiveErrorPenalty = (1 - effectiveBiasAdjustedCapturePct / 100) * 52;
  const disparityPenalty = Math.min(25, fairness.demographicParityGap * 85);
  const medBlindspotPenalty =
    tierCounts.Medium > 0 && mediumTierReviewRatePct < 20 ? Math.min(18, mediumTierErrorRatePct * 0.45) : 0;

  const naiveResidualScore = Math.round(Math.min(100, naiveErrorPenalty + oodPenalty * 0.65 + disparityPenalty * 0.6));
  const effectiveResidualScore = Math.round(
    Math.min(100, effectiveErrorPenalty + oodPenalty + disparityPenalty * 0.7 + medBlindspotPenalty)
  );

  return {
    totalCases,
    tierCounts,
    tierReviewCounts,
    tierErrorCounts,
    tierUncapturedErrorCounts,
    totalReviewCount,
    reviewRatePct,
    oodCount,
    oodCapturedCount,
    highSeverityErrorsTotal,
    highSeverityErrorsCaptured,
    highSeverityCaptureRatePct,
    effectiveBiasAdjustedCapturePct,
    mediumTierErrorRatePct,
    mediumTierReviewRatePct,
    naiveResidualRisk: getResidualLabel(naiveResidualScore),
    effectiveResidualRisk: getResidualLabel(effectiveResidualScore),
    effectiveResidualScore,
    naiveResidualScore,
    automationBiasFailures,
    blackBoxDisparityCount,
    triggerBreakdown,
    cases
  };
}

/**
 * Generates prioritized fictional AI Impact Assessment stakeholder & harm register
 * tailored to the currently selected dataset.
 */
export function getDatasetStakeholderRegister(
  dataset: DatasetMeta,
  summary: RiskTierSummary,
  fairness: FairnessReport
): StakeholderImpact[] {
  const isLending = dataset.id === 'fintech_risk_tier' || dataset.id === 'credit_lending';
  const unpriv = dataset.unprivilegedGroup;
  const priv = dataset.privilegedGroup;

  const disparityHigh = !fairness.isFourFifthsCompliant || fairness.equalOpportunityGap > 0.08;
  const oodHigh = summary.oodCount > 0 && summary.oodCapturedCount < summary.oodCount;

  const rows: Omit<StakeholderImpact, 'inherentScore' | 'inherentTier' | 'residualScore' | 'residualTier'>[] = [
    {
      id: 'stk_1',
      priorityRank: 1,
      isPrioritized: true,
      stakeholder: `${unpriv} Applicants / Subjects`,
      role: 'Directly Affected',
      harmCategory: 'Allocative Harm',
      harmDescription: isLending
        ? `Disproportionate denial of credit, elevated interest tiers, or exclusion of creditworthy ${unpriv.toLowerCase()} borrowers relative to ${priv.toLowerCase()} cohorts.`
        : `Systematic denial of favorable decisions (${dataset.targetLabelName}) causing tangible economic, clinical, or liberty loss.`,
      severity: 5,
      likelihood: disparityHigh ? 4 : 3,
      mitigationControl:
        'Group threshold calibration + Black-Box Disparity HITL escalation for low-interpretability adverse decisions.'
    },
    {
      id: 'stk_2',
      priorityRank: 2,
      isPrioritized: oodHigh,
      stakeholder: 'Borderline & Out-of-Distribution (OOD) Edge Cases',
      role: 'Directly Affected',
      harmCategory: 'Operational / Financial',
      harmDescription:
        'Silent high-confidence model failures on thin-file, gig-economy, or non-stationary profiles not well-represented in historical training data.',
      severity: 4,
      likelihood: oodHigh ? 5 : 2,
      mitigationControl:
        'Standardized OOD distance detector + Predictive Shannon Entropy gate routing uncertain/anomalous cases to senior domain experts.'
    },
    {
      id: 'stk_3',
      priorityRank: 3,
      stakeholder: 'Human-in-the-Loop Underwriters / Reviewers',
      role: 'Institutional Operator',
      harmCategory: 'Explainability / Legal',
      harmDescription:
        'Automation bias causes reviewers to rubber-stamp high-confidence model recommendations without scrutinizing conflicted features—institutionalizing hidden Medium-tier errors.',
      severity: 4,
      likelihood: summary.automationBiasFailures > 0 ? 4 : 2,
      mitigationControl:
        'Blind-review UI (masking model confidence on Medium-tier audits), mandatory margin-sampling justification notes, and reviewer calibration tracking.'
    },
    {
      id: 'stk_4',
      priorityRank: 4,
      stakeholder: `${unpriv} Communities (Public Perception)`,
      role: 'Downstream Ecosystem',
      harmCategory: 'Representational Harm',
      harmDescription:
        'Opaque black-box rejections perpetuate stigmatizing assumptions about subgroup creditworthiness, employability, or risk propensity without individualized explanation.',
      severity: 4,
      likelihood: disparityHigh ? 3 : 2,
      mitigationControl:
        'Local feature attribution checks + adverse-action notice auditing prior to final automated denial.'
    },
    {
      id: 'stk_5',
      priorityRank: 5,
      stakeholder: 'Financial Institution / Model Operator',
      role: 'Institutional Operator',
      harmCategory: 'Operational / Financial',
      harmDescription: isLending
        ? 'Concentrated default surge in the under-reviewed Medium risk tier (10% review rate blindspot), eroding portfolio solvency and capital reserves.'
        : 'Costly false negatives/positives degrading institutional safety, revenue, and operational trust.',
      severity: 3,
      likelihood: summary.mediumTierReviewRatePct < 20 ? 4 : 2,
      mitigationControl:
        'Dynamic Medium-tier audit sampling (>= 30%) + Margin Sampling gate paired with high predicted decision severity.'
    },
    {
      id: 'stk_6',
      priorityRank: 6,
      stakeholder: 'Regulators & Model Risk Auditors',
      role: 'Regulator / Auditor',
      harmCategory: 'Explainability / Legal',
      harmDescription: `Non-compliance with ${dataset.scenario.regulatoryDomain.split('&')[0]} auditability mandates due to insufficient local interpretability or missing residual risk documentation.`,
      severity: 3,
      likelihood: fairness.isFourFifthsCompliant ? 2 : 4,
      mitigationControl:
        'Exportable NIST AI RMF Model Governance Card capturing inherent risk, HITL triggers, OOD rates, and automation-bias-adjusted residual risk.'
    }
  ];

  // Dynamic residual scores based on active classifier controls
  return rows.map((r) => {
    const inherentScore = r.severity * r.likelihood;
    let mitigationDrop = 4;
    if (r.id === 'stk_1') mitigationDrop = fairness.isFourFifthsCompliant ? 9 : 4;
    if (r.id === 'stk_2') mitigationDrop = oodHigh ? 3 : 10;
    if (r.id === 'stk_3') mitigationDrop = summary.automationBiasFailures > 2 ? 3 : 9;
    if (r.id === 'stk_4') mitigationDrop = disparityHigh ? 3 : 7;
    if (r.id === 'stk_5') mitigationDrop = summary.mediumTierReviewRatePct >= 25 ? 7 : 2;
    if (r.id === 'stk_6') mitigationDrop = fairness.isFourFifthsCompliant && summary.effectiveResidualRisk !== 'Critical' ? 7 : 3;

    const residualScore = Math.max(2, inherentScore - mitigationDrop);
    return {
      ...r,
      inherentScore,
      inherentTier: getTierFromScore25(inherentScore),
      residualScore,
      residualTier: getTierFromScore25(residualScore)
    };
  });
}

/**
 * The 4 Exact User Scenarios converted into interactive decision studios
 * with live Risk-Tier Classifier simulation presets.
 */
export const RISK_ASSESSMENT_SCENARIOS: RiskAssessmentScenario[] = [
  {
    id: 'scenario_ood_residual',
    number: 1,
    title: 'OOD Residual Risk & Uncertainty-Based Routing',
    frameworkTag: 'SR 11-7 / NIST AI RMF — Residual Risk',
    recommendedDatasetId: 'fintech_risk_tier',
    prompt:
      "You are conducting an AI Impact Assessment for a credit-scoring model used by a major bank. After implementing adversarial debiasing and rigorous feature selection, the 'Residual Risk' remains 'Medium' due to potential 'out-of-distribution' (OOD) edge cases where the model's confidence may be high but accuracy is historically low. Which of the following technical strategies best addresses this residual risk within a risk-tier classifier framework?",
    options: [
      {
        id: 'opt_a',
        label: 'Raise the global approval threshold from 0.50 to 0.70 across all demographic groups to suppress defaults.',
        isCorrect: false,
        feedback: 'Global thresholding reduces approvals uniformly and worsens allocative harm without detecting OOD silent failures.'
      },
      {
        id: 'opt_b',
        label: 'Identify aleatoric/epistemic uncertainty via entropy, variance, and OOD distance metrics and trigger threshold-based human review.',
        isCorrect: true,
        feedback: 'Correct! Routing high-uncertainty and OOD cases directly to human experts mitigates silent real-time operational failure.'
      },
      {
        id: 'opt_c',
        label: 'Re-run demographic parity audits once per quarter and log the aggregate accuracy in the compliance report.',
        isCorrect: false,
        feedback: 'Periodic fairness reporting is necessary for compliance, but cannot intercept real-time OOD edge cases during production scoring.'
      },
      {
        id: 'opt_d',
        label: 'Remove the protected demographic attribute from the feature pipeline and rely solely on overall model confidence.',
        isCorrect: false,
        feedback: 'Fairness through unawareness fails to address proxy bias and ignores the exact problem: high confidence on historically inaccurate OOD records.'
      }
    ],
    solution:
      "In high-stakes risk assessment, residual risk is often best managed by identifying 'aleatoric' or 'epistemic' uncertainty via entropy or variance metrics and routing those cases to human experts. While regulatory classification and fairness metrics are necessary for compliance and bias mitigation, they do not inherently provide a mechanism for managing real-time operational residual risk. Implementing a threshold-based human-review trigger directly addresses the risk of silent model failure in borderline cases.",
    keyMechanism: 'Predictive Shannon Entropy H(p) + Epistemic Model Variance + OOD Distance Gate → Human Expert Escalation',
    presetLabel: 'Activate OOD & Entropy Gates (Fintech Dataset)',
    presetStrategy: 'reweighting',
    presetConfig: {
      enableOodGate: true,
      oodThreshold: 1.85,
      enableEntropyGate: true,
      entropyThreshold: 0.78,
      enableMarginSeverityGate: false,
      enableBlackBoxDisparityGate: false,
      mediumTierReviewRate: 25,
      automationBiasRate: 20,
      enforceBlindReview: true
    }
  },
  {
    id: 'scenario_inherent_blackbox',
    number: 2,
    title: 'Inherent Risk & Black-Box Allocative/Representational Harms',
    frameworkTag: 'NIST AI RMF — Inherent Risk Prioritization',
    recommendedDatasetId: 'credit_lending',
    prompt:
      "A senior ML engineer is designing an automated Risk-Tier Classifier to prioritize models for deep human impact assessment. According to standard AI Risk Management Frameworks (like NIST AI RMF), which of the following technical scenarios represents the highest 'Inherent Risk' requiring mandatory human-in-the-loop (HITL) review, regardless of reported aggregate accuracy?",
    options: [
      {
        id: 'opt_a',
        label: 'A transparent linear model with 84% global accuracy and balanced error rates across every demographic subgroup.',
        isCorrect: false,
        feedback: 'High local interpretability and balanced subgroup errors correspond to low inherent allocative risk.'
      },
      {
        id: 'opt_b',
        label: 'A marketing click-through model with mild drift and 72% aggregate accuracy affecting ad ordering only.',
        isCorrect: false,
        feedback: 'Low decision severity means lower inherent risk compared to high-stakes allocative or representational harms.'
      },
      {
        id: 'opt_c',
        label: 'Significant performance disparities across demographic groups coupled with low local interpretability (black-box high-stakes decisions).',
        isCorrect: true,
        feedback: 'Correct! Global accuracy masks localized allocative/representational harms, and low interpretability prevents auditing failures.'
      },
      {
        id: 'opt_d',
        label: 'A high-accuracy credit model experiencing minor training latency increases with zero subgroup TPR gap.',
        isCorrect: false,
        feedback: 'Latency is an infrastructure issue rather than a high-severity demographic harm requiring mandatory HITL.'
      }
    ],
    solution:
      "In AI Risk Assessment, high severity is often driven by 'allocative' or 'representational' harms, which are technically signaled by significant performance disparities across demographic groups. When coupled with low local interpretability (the inability to explain a specific high-stakes decision), the 'Residual Risk' remains high because the failure modes are neither predictable nor easily auditable. Effective risk-tiering must prioritize these 'black-box' disparities over stable global metrics which can mask localized harms.",
    keyMechanism: 'Subgroup Disparity Signal (>8% TPR/FPR Gap) ∧ Low Local Interpretability → Mandatory HITL Escalation',
    presetLabel: 'Isolate Black-Box Disparity Risk (Baseline Credit)',
    presetStrategy: 'baseline',
    presetConfig: {
      enableBlackBoxDisparityGate: true,
      enableOodGate: false,
      enableEntropyGate: false,
      enableMarginSeverityGate: false,
      mediumTierReviewRate: 15,
      automationBiasRate: 25,
      enforceBlindReview: false
    }
  },
  {
    id: 'scenario_automation_bias',
    number: 3,
    title: 'Automation Bias & Medium-Tier Human-Review Failure',
    frameworkTag: 'Human Factors & Total System Risk',
    recommendedDatasetId: 'fintech_risk_tier',
    prompt:
      "A Tier-1 financial institution implements an automated risk-tier classifier to determine which loan applications require manual human review. The system categorizes applications into 'Low', 'Medium', and 'High' risk based on historical default data. To mitigate residual risk, any 'High' risk application is automatically flagged for human intervention. However, after six months, the institution notes a sharp increase in defaults specifically from the 'Medium' risk tier, which had a human-review rate of only 10%. Why does this scenario represent a failure in the 'Human-Review Conditions' design of the risk assessment?",
    options: [
      {
        id: 'opt_a',
        label: 'It falsely assumes HITL is a perfect safeguard while ignoring automation bias and under-auditing the Medium-risk tier.',
        isCorrect: true,
        feedback: 'Correct! Treating humans as infallible and leaving Medium-risk cases at 10% review with visible model confidence institutionalizes errors.'
      },
      {
        id: 'opt_b',
        label: 'Three risk tiers are mathematically forbidden under SR 11-7; only binary Pass/Fail tiers are permitted.',
        isCorrect: false,
        feedback: 'Multi-tier risk classification is standard practice; the flaw lies in review coverage conditions and ignoring human automation bias.'
      },
      {
        id: 'opt_c',
        label: 'Manual reviewers should never inspect Medium-risk applications because only High-risk applications default.',
        isCorrect: false,
        feedback: 'The sharp rise in Medium-tier defaults specifically disproves the assumption that defaults occur only in the High tier.'
      },
      {
        id: 'opt_d',
        label: 'The model should display a bolder confidence percentage badge so human reviewers approve loans faster.',
        isCorrect: false,
        feedback: 'Emphasizing confidence badges amplifies automation bias rather than mitigating it. Blind review is safer.'
      }
    ],
    solution:
      "In advanced AI risk assessments, the 'human-in-the-loop' is often erroneously treated as a perfect mitigation for residual risk, ignoring the psychological tendency of reviewers to favor algorithmic suggestions (automation bias). If the classifier designates a case as 'Low Risk' with high confidence, a human reviewer is statistically less likely to scrutinize the underlying features, effectively institutionalizing the model's errors as truth. Robust risk frameworks must treat human fallibility as part of the total system risk rather than a guaranteed safeguard.",
    keyMechanism: 'Simulate 10% Medium-Tier Review + 55% Automation Bias (Unblinded) vs Blind-Reviewed Safeguards',
    presetLabel: 'Simulate Failure Mode (10% Medium + High Bias)',
    presetStrategy: 'baseline',
    presetConfig: {
      enableOodGate: false,
      enableEntropyGate: false,
      enableMarginSeverityGate: false,
      enableBlackBoxDisparityGate: false,
      mediumTierReviewRate: 10,
      lowTierAuditRate: 2,
      automationBiasRate: 55,
      enforceBlindReview: false
    }
  },
  {
    id: 'scenario_margin_sampling',
    number: 4,
    title: 'Margin Sampling & High-Severity Human-Review Logic Gate',
    frameworkTag: 'Fintech Underwriting — Production Logic Gate',
    recommendedDatasetId: 'fintech_risk_tier',
    prompt:
      "You are designing an automated AI Risk Assessment pipeline for a fintech lender. The system must classify loan applications into 'Low', 'Medium', or 'High' risk tiers. To mitigate 'residual risk' in high-impact scenarios, you must implement a logic gate that triggers an 'Expert Human Review.' Which of the following conditions for triggering human review most effectively addresses the risk of high-severity classification errors in a production environment?",
    options: [
      {
        id: 'opt_a',
        label: 'Randomly review 5% of all incoming loan applications regardless of loan size or predicted probability.',
        isCorrect: false,
        feedback: 'Pure random sampling wastes human capital on trivial low-severity cases while missing high-impact ambiguous loans.'
      },
      {
        id: 'opt_b',
        label: 'Combine high predicted severity with high model uncertainty using top-2 probability margin sampling (|p₁ - p₂| ≤ θ).',
        isCorrect: true,
        feedback: 'Correct! Margin sampling paired with high severity targets ambiguous, high-stakes cases to maximize error capture per human review.'
      },
      {
        id: 'opt_c',
        label: 'Review only applications flagged by global feature importance rankings calculated once during training.',
        isCorrect: false,
        feedback: 'Global importance cannot detect case-level ambiguity near the decision boundary during live inference.'
      },
      {
        id: 'opt_d',
        label: 'Route only applications with predicted approval probability > 0.90 to expert underwriters.',
        isCorrect: false,
        feedback: 'Focusing only on high-confidence approvals leaves ambiguous borderline decisions (p ≈ 0.50) completely unreviewed.'
      }
    ],
    solution:
      "In high-stakes risk-tiering, human review is most effectively triggered by a combination of high predicted severity and high model uncertainty. Using the margin between the top two predicted probabilities (margin sampling) identifies 'ambiguous' cases where the model lacks a clear preference, ensuring human intervention is prioritized for high-risk, low-confidence edge cases. This approach optimizes human capital better than simple thresholding or global feature importance.",
    keyMechanism: 'IF (|p₁ − p₂| ≤ 0.30) AND (Severity ≥ 0.58) → Route to Expert Underwriter Review',
    presetLabel: 'Apply Optimal Margin + Severity Logic Gate',
    presetStrategy: 'threshold_tuning',
    presetConfig: {
      enableMarginSeverityGate: true,
      marginThreshold: 0.30,
      severityThreshold: 0.58,
      enableOodGate: true,
      oodThreshold: 2.15,
      enableEntropyGate: false,
      enableBlackBoxDisparityGate: true,
      mediumTierReviewRate: 30,
      automationBiasRate: 20,
      enforceBlindReview: true
    }
  }
];
