import { DataPoint, ModelEvaluationResult } from '../types';
import { computeComprehensiveMetrics } from './fairnessCore';

export interface TrainedModel {
  weights: Record<string, number>;
  bias: number;
  predictProbability: (features: Record<string, number>) => number;
}

// Sigmoid activation function
function sigmoid(z: number): number {
  if (z < -45) return 0;
  if (z > 45) return 1;
  return 1 / (1 + Math.exp(-z));
}

/**
 * Standard Logistic Regression classifier trained via Batch Gradient Descent.
 * Standardizes features internally with mean=0 and variance=1.
 */
export function trainBaselineModel(
  trainData: DataPoint[],
  featureNames: string[],
  epochs: number = 180,
  learningRate: number = 0.08
): TrainedModel {
  // Feature scaling statistics
  const means: Record<string, number> = {};
  const stds: Record<string, number> = {};

  for (const f of featureNames) {
    const vals = trainData.map((d) => d.features[f] || 0);
    const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const variance =
      vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (vals.length || 1);
    means[f] = mean;
    stds[f] = Math.sqrt(variance) || 1;
  }

  // Initialize weights
  const weights: Record<string, number> = {};
  for (const f of featureNames) {
    weights[f] = 0;
  }
  let bias = 0;

  // Training loop
  const n = trainData.length;
  for (let epoch = 0; epoch < epochs; epoch++) {
    const dWeights: Record<string, number> = {};
    for (const f of featureNames) dWeights[f] = 0;
    let dBias = 0;

    for (let i = 0; i < n; i++) {
      const pt = trainData[i];
      let z = bias;
      for (const f of featureNames) {
        const xVal = ((pt.features[f] || 0) - means[f]) / stds[f];
        z += weights[f] * xVal;
      }
      const yHat = sigmoid(z);
      const error = yHat - pt.label;

      dBias += error;
      for (const f of featureNames) {
        const xVal = ((pt.features[f] || 0) - means[f]) / stds[f];
        dWeights[f] += error * xVal;
      }
    }

    bias -= (learningRate * dBias) / n;
    for (const f of featureNames) {
      // L2 regularization term
      weights[f] -= (learningRate * (dWeights[f] / n + 0.001 * weights[f]));
    }
  }

  return {
    weights,
    bias,
    predictProbability: (features: Record<string, number>) => {
      let z = bias;
      for (const f of featureNames) {
        const xVal = ((features[f] || 0) - means[f]) / stds[f];
        z += weights[f] * xVal;
      }
      return sigmoid(z);
    }
  };
}

/**
 * Calculates sample weights to reduce imbalance across sensitive groups and outcome labels.
 * Faithfully ports Python `reweight_samples(X, y, sensitive)` from metrics/mitigation.py.
 */
export function calculateSampleWeights(data: DataPoint[]): number[] {
  const groupLabelCounts: Record<string, number> = {};

  for (const pt of data) {
    const key = `${pt.sensitive}_${pt.label}`;
    groupLabelCounts[key] = (groupLabelCounts[key] || 0) + 1;
  }

  const n = data.length;
  const numClasses = 2;
  const sensitiveGroups = Array.from(new Set(data.map((d) => d.sensitive)));
  const numGroups = sensitiveGroups.length;

  const expectedPerBucket = n / (numGroups * numClasses);

  return data.map((pt) => {
    const key = `${pt.sensitive}_${pt.label}`;
    const count = groupLabelCounts[key] || 1;
    // Normalized inverse frequency weighting
    return expectedPerBucket / count;
  });
}

/**
 * Weighted Logistic Regression trained using sample weights calculated from reweight_samples.
 */
export function trainReweightedModel(
  trainData: DataPoint[],
  featureNames: string[],
  sampleWeights: number[],
  epochs: number = 180,
  learningRate: number = 0.08
): TrainedModel {
  const means: Record<string, number> = {};
  const stds: Record<string, number> = {};

  for (const f of featureNames) {
    const vals = trainData.map((d) => d.features[f] || 0);
    const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const variance =
      vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (vals.length || 1);
    means[f] = mean;
    stds[f] = Math.sqrt(variance) || 1;
  }

  const weights: Record<string, number> = {};
  for (const f of featureNames) weights[f] = 0;
  let bias = 0;

  const n = trainData.length;
  const totalWeight = sampleWeights.reduce((a, b) => a + b, 0) || n;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const dWeights: Record<string, number> = {};
    for (const f of featureNames) dWeights[f] = 0;
    let dBias = 0;

    for (let i = 0; i < n; i++) {
      const pt = trainData[i];
      const w = sampleWeights[i];
      let z = bias;
      for (const f of featureNames) {
        const xVal = ((pt.features[f] || 0) - means[f]) / stds[f];
        z += weights[f] * xVal;
      }
      const yHat = sigmoid(z);
      const weightedError = (yHat - pt.label) * w;

      dBias += weightedError;
      for (const f of featureNames) {
        const xVal = ((pt.features[f] || 0) - means[f]) / stds[f];
        dWeights[f] += weightedError * xVal;
      }
    }

    bias -= (learningRate * dBias) / totalWeight;
    for (const f of featureNames) {
      weights[f] -= (learningRate * (dWeights[f] / totalWeight + 0.001 * weights[f]));
    }
  }

  return {
    weights,
    bias,
    predictProbability: (features: Record<string, number>) => {
      let z = bias;
      for (const f of featureNames) {
        const xVal = ((features[f] || 0) - means[f]) / stds[f];
        z += weights[f] * xVal;
      }
      return sigmoid(z);
    }
  };
}

/**
 * Finds optimal group-specific classification thresholds to reduce demographic parity and
 * equal opportunity gaps while maintaining accuracy.
 */
export function optimizeGroupThresholds(
  probabilities: { actual: number; probability: number; sensitive: string }[],
  targetCriteria: 'demographic_parity' | 'equal_opportunity' = 'equal_opportunity'
): Record<string, number> {
  const groups = Array.from(new Set(probabilities.map((p) => p.sensitive)));
  const defaultThresholds: Record<string, number> = {};
  for (const g of groups) defaultThresholds[g] = 0.5;

  if (groups.length !== 2) {
    return defaultThresholds;
  }

  const [gA, gB] = groups;
  const probsA = probabilities.filter((p) => p.sensitive === gA);
  const probsB = probabilities.filter((p) => p.sensitive === gB);

  let bestScore = Infinity;
  let bestThresholds = { [gA]: 0.5, [gB]: 0.5 };

  // Grid search over potential threshold pairs [0.25, 0.75]
  const candidateThresholds: number[] = [];
  for (let t = 0.25; t <= 0.75; t += 0.05) {
    candidateThresholds.push(Number(t.toFixed(2)));
  }

  for (const tA of candidateThresholds) {
    for (const tB of candidateThresholds) {
      let metricA = 0;
      let metricB = 0;
      let correct = 0;

      if (targetCriteria === 'equal_opportunity') {
        const actualPosA = probsA.filter((p) => p.actual === 1);
        const actualPosB = probsB.filter((p) => p.actual === 1);
        const tpA = actualPosA.filter((p) => p.probability >= tA).length;
        const tpB = actualPosB.filter((p) => p.probability >= tB).length;

        metricA = actualPosA.length > 0 ? tpA / actualPosA.length : 0;
        metricB = actualPosB.length > 0 ? tpB / actualPosB.length : 0;
      } else {
        // demographic parity
        const posA = probsA.filter((p) => p.probability >= tA).length;
        const posB = probsB.filter((p) => p.probability >= tB).length;
        metricA = probsA.length > 0 ? posA / probsA.length : 0;
        metricB = probsB.length > 0 ? posB / probsB.length : 0;
      }

      // Accuracy calculation
      for (const p of probsA) {
        const pred = p.probability >= tA ? 1 : 0;
        if (pred === p.actual) correct += 1;
      }
      for (const p of probsB) {
        const pred = p.probability >= tB ? 1 : 0;
        if (pred === p.actual) correct += 1;
      }

      const acc = correct / probabilities.length;
      const disparityGap = Math.abs(metricA - metricB);
      // Objective: minimize disparity gap + penalty for losing accuracy
      const cost = disparityGap * 2.5 + (1 - acc) * 1.0 + Math.abs(tA - 0.5) * 0.1 + Math.abs(tB - 0.5) * 0.1;

      if (cost < bestScore) {
        bestScore = cost;
        bestThresholds = { [gA]: tA, [gB]: tB };
      }
    }
  }

  return bestThresholds;
}

/**
 * Runs full pipeline: Baseline vs Reweighting vs Threshold Tuning.
 */
export function runFairnessPipeline(
  testData: DataPoint[],
  baselineModel: TrainedModel,
  reweightedModel: TrainedModel,
  customThresholds?: Record<string, number>
): {
  baseline: ModelEvaluationResult;
  reweighted: ModelEvaluationResult;
  thresholdTuned: ModelEvaluationResult;
} {
  const groups = Array.from(new Set(testData.map((d) => d.sensitive)));

  // 1. Baseline predictions (default 0.5 threshold)
  const baselineDefaultThresholds: Record<string, number> = {};
  for (const g of groups) baselineDefaultThresholds[g] = 0.5;

  const baselinePreds = testData.map((pt) => {
    const prob = baselineModel.predictProbability(pt.features);
    const th = baselineDefaultThresholds[pt.sensitive] ?? 0.5;
    return {
      id: pt.id,
      actual: pt.label,
      probability: Number(prob.toFixed(4)),
      predicted: prob >= th ? 1 : 0,
      sensitive: pt.sensitive
    };
  });

  const baselineFairness = computeComprehensiveMetrics(
    baselinePreds.map((p) => p.actual),
    baselinePreds.map((p) => p.predicted),
    baselinePreds.map((p) => p.sensitive)
  );

  // 2. Reweighted model predictions (default 0.5 threshold)
  const reweightedPreds = testData.map((pt) => {
    const prob = reweightedModel.predictProbability(pt.features);
    return {
      id: pt.id,
      actual: pt.label,
      probability: Number(prob.toFixed(4)),
      predicted: prob >= 0.5 ? 1 : 0,
      sensitive: pt.sensitive
    };
  });

  const reweightedFairness = computeComprehensiveMetrics(
    reweightedPreds.map((p) => p.actual),
    reweightedPreds.map((p) => p.predicted),
    reweightedPreds.map((p) => p.sensitive)
  );

  // 3. Threshold tuned predictions (using optimal or user-tuned thresholds on baseline probabilities)
  const optimalThresholds =
    customThresholds ||
    optimizeGroupThresholds(
      baselinePreds.map((p) => ({
        actual: p.actual,
        probability: p.probability,
        sensitive: p.sensitive
      })),
      'equal_opportunity'
    );

  const tunedPreds = baselinePreds.map((p) => {
    const th = optimalThresholds[p.sensitive] ?? 0.5;
    return {
      ...p,
      predicted: p.probability >= th ? 1 : 0
    };
  });

  const tunedFairness = computeComprehensiveMetrics(
    tunedPreds.map((p) => p.actual),
    tunedPreds.map((p) => p.predicted),
    tunedPreds.map((p) => p.sensitive)
  );

  return {
    baseline: {
      mitigationType: 'baseline',
      title: 'Baseline Standard Model',
      description: 'Standard logistic classifier trained without fairness constraints.',
      predictions: baselinePreds,
      thresholds: baselineDefaultThresholds,
      fairness: baselineFairness
    },
    reweighted: {
      mitigationType: 'reweighting',
      title: 'Sample Reweighting (In-Processing)',
      description: 'Samples weighted inversely by joint group and label frequency.',
      predictions: reweightedPreds,
      thresholds: baselineDefaultThresholds,
      fairness: reweightedFairness
    },
    thresholdTuned: {
      mitigationType: 'threshold_tuning',
      title: 'Group Threshold Tuning (Post-Processing)',
      description: 'Optimized group-specific decision boundaries to equalize opportunity rates.',
      predictions: tunedPreds,
      thresholds: optimalThresholds,
      fairness: tunedFairness
    }
  };
}
