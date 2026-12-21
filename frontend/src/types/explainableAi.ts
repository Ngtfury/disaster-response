import { DisasterCategory, SeverityLevel, SplitRegime } from './index';

export type AttributionMethod = 'shap' | 'lime' | 'ig' | 'loo';

export type TokenCategory = 'threat' | 'shortcut' | 'non_disaster' | 'neutral';

export interface ClassScoreBreakdown {
  category: DisasterCategory;
  logit: number;
  probability: number; // 0..100
  baseBias: number;
  signalContribution: number;
  shortcutContribution: number;
}

export interface ExplainedToken {
  id: string;
  index: number;
  text: string;
  clean: string;
  isWord: boolean;
  isMasked: boolean;
  tokenType: TokenCategory;
  reason: string;
  // Probability impact on the predicted class (percentage points, e.g. +18.4 or -6.2)
  scores: Record<AttributionMethod, number>;
  logitWeight: number;
  severityWeight: number;
}

export interface CounterfactualScenario {
  id: string;
  kind: 'flip_class' | 'reduce_severity' | 'remove_shortcuts' | 'confidence_drop';
  title: string;
  description: string;
  maskIndices: number[];
  removedTokens: string[];
  originalClass: DisasterCategory;
  newClass: DisasterCategory;
  originalProb: number;
  newProb: number;
  originalSeverity: SeverityLevel;
  newSeverity: SeverityLevel;
  deltaProb: number;
}

export interface SeverityEvidenceStep {
  label: string;
  token: string;
  delta: number;
  kind: 'escalate' | 'deescalate' | 'base';
}

export interface MethodAgreementPair {
  methodA: AttributionMethod;
  methodB: AttributionMethod;
  kendallTau: number;
  top3Overlap: number; // 0..3
}

export interface SplitComparisonSummary {
  randomClass: DisasterCategory;
  randomProb: number;
  randomShortcutShare: number;
  dhvClass: DisasterCategory;
  dhvProb: number;
  dhvShortcutShare: number;
  probabilityShift: number; // dhvProb - randomProb
  predictionFlipped: boolean;
  diagnosis: 'robust' | 'moderate_shortcut' | 'shortcut_dependent';
}

export interface NarrativeExplanation {
  headline: string;
  summary: string;
  primaryEvidenceText: string;
  opposingEvidenceText: string;
  shortcutAssessmentText: string;
  splitInsightText: string;
  severityReasonText: string;
}

export interface WaterfallStep {
  label: string;
  start: number;
  end: number;
  delta: number;
  isBaseOrFinal?: boolean;
  tokenType?: TokenCategory;
}

export interface ExplainableAIResult {
  text: string;
  splitRegime: SplitRegime;
  activeMethod: AttributionMethod;
  maskedIndices: number[];

  predictedClass: DisasterCategory;
  predictedProb: number; // 0..100
  runnerUpClass: DisasterCategory;
  runnerUpProb: number; // 0..100
  decisionMargin: number; // predictedProb - runnerUpProb
  baseProbability: number; // P(predictedClass | empty baseline) in 0..100
  entropy: number; // Shannon entropy in bits
  classBreakdown: ClassScoreBreakdown[];

  severityLevel: SeverityLevel;
  severityScore: number; // 0..100
  urgencyLabel: string;
  severityEvidence: SeverityEvidenceStep[];

  tokens: ExplainedToken[];
  topPositiveTokens: ExplainedToken[];
  topNegativeTokens: ExplainedToken[];
  shortcutTokens: ExplainedToken[];
  threatTokens: ExplainedToken[];

  shortcutSharePct: number;
  generalSignalSharePct: number;
  completenessCheck: {
    baselineProb: number;
    sumOfAttributions: number;
    reconstructedProb: number;
    actualProb: number;
    residual: number;
  };

  waterfallSteps: WaterfallStep[];
  counterfactuals: CounterfactualScenario[];
  methodAgreement: MethodAgreementPair[];
  splitComparison: SplitComparisonSummary;

  narrative: NarrativeExplanation;
}
