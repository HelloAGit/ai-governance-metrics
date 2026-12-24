import { FairnessReport, GroupPerformance } from '../types';

/**
 * Calculates demographic parity gap: Difference in positive prediction rates between sensitive groups.
 * Matches original python implementation in metrics/fairnessMetrics.
 */
export function demographicParity(yPred: number[], sensitive: string[]): number {
  const groupCounts: Record<string, { total: number; positives: number }> = {};

  for (let i = 0; i < yPred.length; i++) {
    const s = sensitive[i];
    if (!groupCounts[s]) {
      groupCounts[s] = { total: 0, positives: 0 };
    }
    groupCounts[s].total += 1;
    if (yPred[i] === 1) {
      groupCounts[s].positives += 1;
    }
  }

  const rates = Object.values(groupCounts).map((g) => (g.total > 0 ? g.positives / g.total : 0));
  if (rates.length === 0) return 0;
  const maxRate = Math.max(...rates);
  const minRate = Math.min(...rates);
  return Math.abs(maxRate - minRate);
}

/**
 * Calculates equal opportunity gap: Difference in true positive rates between sensitive groups.
 * Matches original python implementation in metrics/fairnessMetrics.
 */
export function equalOpportunity(yTrue: number[], yPred: number[], sensitive: string[]): number {
  const groupCounts: Record<string, { actualPositives: number; truePositives: number }> = {};

  for (let i = 0; i < yTrue.length; i++) {
    const s = sensitive[i];
    if (!groupCounts[s]) {
      groupCounts[s] = { actualPositives: 0, truePositives: 0 };
    }
    if (yTrue[i] === 1) {
      groupCounts[s].actualPositives += 1;
      if (yPred[i] === 1) {
        groupCounts[s].truePositives += 1;
      }
    }
  }

  const tprs = Object.values(groupCounts).map((g) =>
    g.actualPositives > 0 ? g.truePositives / g.actualPositives : 0
  );
  if (tprs.length === 0) return 0;
  const maxTpr = Math.max(...tprs);
  const minTpr = Math.min(...tprs);
  return Math.abs(maxTpr - minTpr);
}

/**
 * Comprehensive AI Governance Fairness Evaluation.
 * Calculates Demographic Parity, Equal Opportunity, Disparate Impact (Four-Fifths Rule),
 * Equalized Odds, Predictive Parity, and per-group confusion matrices.
 */
export function computeComprehensiveMetrics(
  yTrue: number[],
  yPred: number[],
  sensitive: string[]
): FairnessReport {
  const groups: Record<string, GroupPerformance> = {};
  let totalTp = 0;
  let totalFp = 0;
  let totalTn = 0;
  let totalFn = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const s = sensitive[i];
    const actual = yTrue[i];
    const pred = yPred[i];

    if (!groups[s]) {
      groups[s] = {
        group: s,
        count: 0,
        positiveRate: 0,
        tpr: 0,
        fpr: 0,
        precision: 0,
        accuracy: 0,
        tp: 0,
        fp: 0,
        tn: 0,
        fn: 0
      };
    }

    const g = groups[s];
    g.count += 1;

    if (actual === 1 && pred === 1) {
      g.tp += 1;
      totalTp += 1;
    } else if (actual === 0 && pred === 1) {
      g.fp += 1;
      totalFp += 1;
    } else if (actual === 0 && pred === 0) {
      g.tn += 1;
      totalTn += 1;
    } else if (actual === 1 && pred === 0) {
      g.fn += 1;
      totalFn += 1;
    }
  }

  const groupKeys = Object.keys(groups);
  const positiveRates: number[] = [];
  const tprs: number[] = [];
  const fprs: number[] = [];
  const precisions: number[] = [];

  for (const key of groupKeys) {
    const g = groups[key];
    const totalPosPred = g.tp + g.fp;
    const totalActualPos = g.tp + g.fn;
    const totalActualNeg = g.tn + g.fp;

    g.positiveRate = g.count > 0 ? totalPosPred / g.count : 0;
    g.tpr = totalActualPos > 0 ? g.tp / totalActualPos : 0;
    g.fpr = totalActualNeg > 0 ? g.fp / totalActualNeg : 0;
    g.precision = totalPosPred > 0 ? g.tp / totalPosPred : 0;
    g.accuracy = g.count > 0 ? (g.tp + g.tn) / g.count : 0;

    positiveRates.push(g.positiveRate);
    tprs.push(g.tpr);
    fprs.push(g.fpr);
    precisions.push(g.precision);
  }

  const maxRate = positiveRates.length > 0 ? Math.max(...positiveRates) : 0;
  const minRate = positiveRates.length > 0 ? Math.min(...positiveRates) : 0;
  const dpGap = maxRate - minRate;
  const dpRatio = maxRate > 0 ? minRate / maxRate : 1.0;

  const maxTpr = tprs.length > 0 ? Math.max(...tprs) : 0;
  const minTpr = tprs.length > 0 ? Math.min(...tprs) : 0;
  const eoGap = maxTpr - minTpr;

  const maxFpr = fprs.length > 0 ? Math.max(...fprs) : 0;
  const minFpr = fprs.length > 0 ? Math.min(...fprs) : 0;
  const fprGap = maxFpr - minFpr;
  const eqOddsGap = Math.max(eoGap, fprGap);

  const maxPrec = precisions.length > 0 ? Math.max(...precisions) : 0;
  const minPrec = precisions.length > 0 ? Math.min(...precisions) : 0;
  const precGap = maxPrec - minPrec;

  const total = yTrue.length;
  const overallAccuracy = total > 0 ? (totalTp + totalTn) / total : 0;
  const overallPosPred = totalTp + totalFp;
  const overallActualPos = totalTp + totalFn;
  const overallPrecision = overallPosPred > 0 ? totalTp / overallPosPred : 0;
  const overallRecall = overallActualPos > 0 ? totalTp / overallActualPos : 0;
  const overallPositiveRate = total > 0 ? overallPosPred / total : 0;

  // Four-Fifths Rule (EEOC Disparate Impact): Selection rate for unprivileged group >= 80% of privileged group
  const isFourFifthsCompliant = dpRatio >= 0.8;

  return {
    demographicParityGap: Number(dpGap.toFixed(4)),
    demographicParityRatio: Number(dpRatio.toFixed(4)),
    equalOpportunityGap: Number(eoGap.toFixed(4)),
    equalizedOddsGap: Number(eqOddsGap.toFixed(4)),
    predictiveParityGap: Number(precGap.toFixed(4)),
    overallAccuracy: Number(overallAccuracy.toFixed(4)),
    overallPrecision: Number(overallPrecision.toFixed(4)),
    overallRecall: Number(overallRecall.toFixed(4)),
    overallPositiveRate: Number(overallPositiveRate.toFixed(4)),
    isFourFifthsCompliant,
    groups
  };
}
