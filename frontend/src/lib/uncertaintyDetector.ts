import { UncertaintyAssessment } from '@/types';

export interface ClassProbabilityInput {
  category: string;
  probability: number; // 0..100
}

export interface UncertaintyThresholds {
  confidenceThreshold?: number; // % minimum top probability (default 60)
  entropyThreshold?: number; // 0..1 normalized Shannon entropy maximum (default 0.65)
  marginThreshold?: number; // % minimum top1 - top2 gap (default 15)
}

export const DEFAULT_UNCERTAINTY_THRESHOLDS = {
  confidenceThreshold: 60,
  entropyThreshold: 0.65,
  marginThreshold: 15,
};

/**
 * Evaluates prediction uncertainty from a class probability distribution (0..100)
 * using both Softmax probability thresholding and normalized Shannon entropy.
 *
 * H(p) = -sum(p_i * log2(p_i))
 * Normalized H_norm = H(p) / log2(K)  in [0, 1]
 */
export function evaluateUncertainty(
  classProbabilities: ClassProbabilityInput[],
  thresholds: UncertaintyThresholds = {}
): UncertaintyAssessment {
  const confidenceThreshold =
    thresholds.confidenceThreshold ?? DEFAULT_UNCERTAINTY_THRESHOLDS.confidenceThreshold;
  const entropyThreshold =
    thresholds.entropyThreshold ?? DEFAULT_UNCERTAINTY_THRESHOLDS.entropyThreshold;
  const marginThreshold =
    thresholds.marginThreshold ?? DEFAULT_UNCERTAINTY_THRESHOLDS.marginThreshold;

  const sorted = [...classProbabilities].sort((a, b) => b.probability - a.probability);
  const total = sorted.reduce((acc, item) => acc + Math.max(0, item.probability), 0) || 100;
  const probs = sorted.map((item) => Math.max(0, item.probability) / total);

  const entropyBits = -probs.reduce(
    (acc, p) => (p > 1e-12 ? acc + p * Math.log2(p) : acc),
    0
  );
  const maxEntropy = sorted.length > 1 ? Math.log2(sorted.length) : 1;
  const normalizedEntropy = Math.max(0, Math.min(1, entropyBits / maxEntropy));

  const top = sorted[0] ?? { category: 'Other', probability: 0 };
  const runnerUp = sorted[1] ?? { category: 'Other', probability: 0 };
  const topProbability = parseFloat(top.probability.toFixed(1));
  const runnerUpProbability = parseFloat(runnerUp.probability.toFixed(1));
  const decisionMargin = parseFloat((topProbability - runnerUpProbability).toFixed(1));

  const reasons: string[] = [];
  if (topProbability < confidenceThreshold) {
    reasons.push(
      `Top probability (${topProbability.toFixed(1)}%) is below the ${confidenceThreshold}% confidence threshold.`
    );
  }
  if (normalizedEntropy > entropyThreshold) {
    reasons.push(
      `Normalized prediction entropy (${normalizedEntropy.toFixed(2)}) exceeds the ${entropyThreshold.toFixed(2)} uncertainty limit.`
    );
  }
  if (decisionMargin < marginThreshold) {
    reasons.push(
      `Margin between ${top.category} and ${runnerUp.category} (+${decisionMargin.toFixed(1)}%) is narrower than ${marginThreshold}%.`
    );
  }

  const isUncertain = reasons.length > 0;

  return {
    isUncertain,
    status: isUncertain ? 'human_verification_required' : 'confident',
    statusLabel: isUncertain ? 'Human Verification Required' : 'Auto-Classification Confident',
    topClass: top.category,
    topProbability,
    runnerUpProbability,
    decisionMargin,
    entropyBits: parseFloat(entropyBits.toFixed(2)),
    normalizedEntropy: parseFloat(normalizedEntropy.toFixed(2)),
    confidenceThreshold,
    entropyThreshold,
    marginThreshold,
    reasons,
    recommendation: isUncertain
      ? 'Route this message to a human crisis operator before dispatching emergency units. Model probabilities are spread across multiple competing disaster types or resemble an unseen event.'
      : `Confidence (${topProbability.toFixed(1)}%) and entropy (${normalizedEntropy.toFixed(2)}) meet automated triage thresholds.`,
  };
}
