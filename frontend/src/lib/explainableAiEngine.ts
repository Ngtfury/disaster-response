import { DisasterCategory, SeverityLevel, SplitRegime } from '@/types';
import {
  AttributionMethod,
  ClassScoreBreakdown,
  CounterfactualScenario,
  ExplainableAIResult,
  ExplainedToken,
  MethodAgreementPair,
  NarrativeExplanation,
  SeverityEvidenceStep,
  TokenCategory,
  WaterfallStep,
} from '@/types/explainableAi';

export const EXPLAINABLE_CLASSES: DisasterCategory[] = [
  'Flood',
  'Hurricane',
  'Wildfire',
  'Earthquake',
  'Explosion',
  'Non-Disaster',
];

const BASE_BIASES: Record<DisasterCategory, number> = {
  Flood: 0.05,
  Hurricane: 0.02,
  Wildfire: 0.0,
  Earthquake: -0.02,
  Explosion: -0.04,
  Accident: -0.5,
  Other: -0.5,
  'Non-Disaster': 0.35,
};

type ClassWeights = Partial<Record<DisasterCategory, number>>;

interface FeatureLexiconEntry {
  weights: ClassWeights;
  tokenType: TokenCategory;
  severity?: number;
  reason: string;
}

const FEATURE_LEXICON: Record<string, FeatureLexiconEntry> = {
  // === FLOOD ===
  flood: {
    weights: { Flood: 2.35, Hurricane: 0.35, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 16,
    reason: 'Direct flood hazard indicator',
  },
  flooded: {
    weights: { Flood: 2.3, Hurricane: 0.25, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 20,
    reason: 'Active flooding impact on location',
  },
  floods: {
    weights: { Flood: 2.1, Hurricane: 0.3, 'Non-Disaster': -0.7 },
    tokenType: 'threat',
    severity: 15,
    reason: 'Recurring or widespread flood signal',
  },
  floodwaters: {
    weights: { Flood: 2.4, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 22,
    reason: 'Active hazardous floodwater noun',
  },
  floodrescue: {
    weights: { Flood: 1.9, 'Non-Disaster': -0.7 },
    tokenType: 'shortcut',
    severity: 18,
    reason: 'Event rescue hashtag (can overfit across events)',
  },
  flash: {
    weights: { Flood: 1.35, 'Non-Disaster': -0.3 },
    tokenType: 'threat',
    severity: 12,
    reason: 'Rapid-onset modifier (commonly paired with flood)',
  },
  water: {
    weights: { Flood: 1.45, 'Non-Disaster': -0.25 },
    tokenType: 'threat',
    severity: 8,
    reason: 'Water-related hazard keyword',
  },
  waters: {
    weights: { Flood: 1.6, 'Non-Disaster': -0.35 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Rising/moving water hazard signal',
  },
  rising: {
    weights: { Flood: 1.35, 'Non-Disaster': -0.3 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Escalating physical threat verb',
  },
  drown: {
    weights: { Flood: 2.0, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 28,
    reason: 'Severe water-related life threat',
  },
  boat: {
    weights: { Flood: 1.15, Hurricane: 0.2 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Water evacuation/rescue equipment cue',
  },

  // === HURRICANE / STORM ===
  hurricane: {
    weights: { Hurricane: 2.6, Flood: 0.35, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Direct hurricane event keyword',
  },
  typhoon: {
    weights: { Hurricane: 2.4, Flood: 0.45, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Tropical cyclone hazard keyword',
  },
  storm: {
    weights: { Hurricane: 1.65, Flood: 0.35, 'Non-Disaster': 0.15 },
    tokenType: 'threat',
    severity: 6,
    reason: 'Meteorological storm term (sometimes used in news/sympathy)',
  },
  wind: {
    weights: { Hurricane: 1.3, Wildfire: 0.55 },
    tokenType: 'threat',
    severity: 8,
    reason: 'High-wind weather condition (Hurricane / Wildfire risk)',
  },
  gusts: {
    weights: { Hurricane: 1.25, Wildfire: 0.6 },
    tokenType: 'threat',
    severity: 8,
    reason: 'Severe wind gusts spreading hazard',
  },
  cyclone: {
    weights: { Hurricane: 2.4, Flood: 0.3, 'Non-Disaster': -0.75 },
    tokenType: 'threat',
    severity: 16,
    reason: 'Direct cyclone hazard term',
  },
  surge: {
    weights: { Hurricane: 1.5, Flood: 0.9 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Coastal storm surge indicator',
  },

  // === EARTHQUAKE ===
  earthquake: {
    weights: { Earthquake: 2.7, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Direct seismic event keyword',
  },
  quake: {
    weights: { Earthquake: 2.4, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 16,
    reason: 'Seismic tremor hazard keyword',
  },
  sismo: {
    weights: { Earthquake: 2.6, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Spanish earthquake term (cross-lingual seismic signal)',
  },
  terremoto: {
    weights: { Earthquake: 2.5, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Spanish major earthquake term',
  },
  escombros: {
    weights: { Earthquake: 2.1, Explosion: 0.55, 'Non-Disaster': -0.7 },
    tokenType: 'threat',
    severity: 24,
    reason: 'Debris/rubble indicator ("escombros")',
  },
  collapse: {
    weights: { Earthquake: 1.65, Explosion: 0.9, 'Non-Disaster': -0.6 },
    tokenType: 'threat',
    severity: 24,
    reason: 'Structural collapse crisis indicator',
  },
  tremor: {
    weights: { Earthquake: 1.9, 'Non-Disaster': -0.4 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Ground shaking indicator',
  },
  aftershock: {
    weights: { Earthquake: 2.0, 'Non-Disaster': -0.4 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Secondary seismic event signal',
  },
  shaking: {
    weights: { Earthquake: 1.55, Explosion: 0.72, 'Non-Disaster': -0.45 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Ambiguous vibration cue (Earthquake or nearby Explosion)',
  },
  ground: {
    weights: { Earthquake: 0.65, 'Non-Disaster': -0.1 },
    tokenType: 'threat',
    severity: 6,
    reason: 'Ground-level hazard context (often seismic)',
  },
  burning: {
    weights: { Wildfire: 1.4, Explosion: 0.92, 'Non-Disaster': -0.5 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Active burning cue (ambiguous between Wildfire and Explosion)',
  },

  // === WILDFIRE ===
  wildfire: {
    weights: { Wildfire: 2.7, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Direct wildfire hazard term',
  },
  fire: {
    weights: { Wildfire: 1.95, Explosion: 0.45, 'Non-Disaster': -0.5 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Active fire hazard term',
  },
  blaze: {
    weights: { Wildfire: 2.15, Explosion: 0.35, 'Non-Disaster': -0.6 },
    tokenType: 'threat',
    severity: 16,
    reason: 'Intense uncontrolled fire term',
  },
  smoke: {
    weights: { Wildfire: 1.85, Explosion: 0.55, 'Non-Disaster': -0.35 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Dense smoke environmental hazard cue',
  },
  camp: {
    weights: { Wildfire: 0.85 },
    tokenType: 'shortcut',
    severity: 4,
    reason: 'Specific wildfire event name ("Camp Fire")',
  },
  spreading: {
    weights: { Wildfire: 1.25, Flood: 0.3 },
    tokenType: 'threat',
    severity: 12,
    reason: 'Active hazard expansion verb',
  },

  // === EXPLOSION ===
  explosion: {
    weights: { Explosion: 2.8, 'Non-Disaster': -0.9 },
    tokenType: 'threat',
    severity: 22,
    reason: 'Direct explosion hazard keyword',
  },
  blast: {
    weights: { Explosion: 2.55, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 22,
    reason: 'Direct blast/detonation term',
  },
  bomb: {
    weights: { Explosion: 2.3, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 25,
    reason: 'Explosive device indicator',
  },
  fertilizer: {
    weights: { Explosion: 1.5 },
    tokenType: 'shortcut',
    severity: 4,
    reason: 'Event-specific West Texas shortcut term',
  },
  plant: {
    weights: { Explosion: 0.9 },
    tokenType: 'shortcut',
    severity: 4,
    reason: 'Facility context tied to industrial blast dataset',
  },
  firefighters: {
    weights: { Explosion: 1.2, Wildfire: 1.1, 'Non-Disaster': -0.55 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Emergency response personnel signal',
  },

  // === CROSS-DISASTER DISTRESS / URGENCY ===
  urgent: {
    weights: { Flood: 0.55, Earthquake: 0.55, Explosion: 0.55, Wildfire: 0.55, Hurricane: 0.55, 'Non-Disaster': -0.85 },
    tokenType: 'threat',
    severity: 24,
    reason: 'Explicit urgency marker requiring triage',
  },
  trapped: {
    weights: { Flood: 0.7, Earthquake: 0.8, Explosion: 0.5, Wildfire: 0.4, 'Non-Disaster': -0.95 },
    tokenType: 'threat',
    severity: 34,
    reason: 'Immediate life-threat rescue keyword (L3 trigger)',
  },
  atrapadas: {
    weights: { Earthquake: 1.0, Flood: 0.6, 'Non-Disaster': -0.9 },
    tokenType: 'threat',
    severity: 32,
    reason: 'Spanish trapped victims signal ("atrapadas")',
  },
  stranded: {
    weights: { Flood: 0.85, Hurricane: 0.55, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 26,
    reason: 'Isolated victims needing evacuation/rescue',
  },
  rescue: {
    weights: { Flood: 0.65, Earthquake: 0.55, Hurricane: 0.45, Explosion: 0.4, 'Non-Disaster': -0.75 },
    tokenType: 'threat',
    severity: 22,
    reason: 'Active rescue request or operation',
  },
  muertos: {
    weights: { Earthquake: 0.9, Explosion: 0.6, Flood: 0.4, 'Non-Disaster': -0.95 },
    tokenType: 'threat',
    severity: 34,
    reason: 'Reported fatalities signal in Spanish ("muertos")',
  },
  dead: {
    weights: { Explosion: 0.75, Earthquake: 0.7, Flood: 0.55, Wildfire: 0.55, 'Non-Disaster': -0.9 },
    tokenType: 'threat',
    severity: 34,
    reason: 'Reported fatalities signal',
  },
  killed: {
    weights: { Explosion: 0.8, Earthquake: 0.8, Flood: 0.5, Wildfire: 0.5, 'Non-Disaster': -0.9 },
    tokenType: 'threat',
    severity: 34,
    reason: 'Fatalities confirmation term',
  },
  injured: {
    weights: { Explosion: 0.85, Earthquake: 0.75, Flood: 0.4, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 24,
    reason: 'Active casualty / medical injury term',
  },
  casualties: {
    weights: { Explosion: 0.8, Earthquake: 0.8, Flood: 0.6, 'Non-Disaster': -0.9 },
    tokenType: 'threat',
    severity: 32,
    reason: 'Mass casualty distress signal',
  },
  evacuation: {
    weights: { Wildfire: 0.85, Hurricane: 0.7, Explosion: 0.65, Flood: 0.55, 'Non-Disaster': -0.6 },
    tokenType: 'threat',
    severity: 14,
    reason: 'Evacuation advisory / displacement signal',
  },
  mandatory: {
    weights: { Wildfire: 0.75, Hurricane: 0.6, 'Non-Disaster': -0.4 },
    tokenType: 'threat',
    severity: 12,
    reason: 'Official mandatory order escalation',
  },
  closed: {
    weights: { Wildfire: 0.55, Flood: 0.45, Hurricane: 0.35 },
    tokenType: 'threat',
    severity: 8,
    reason: 'Infrastructure / roadway closure indicator',
  },
  hospital: {
    weights: { Earthquake: 0.75, Explosion: 0.75, 'Non-Disaster': -0.35 },
    tokenType: 'threat',
    severity: 18,
    reason: 'Critical medical infrastructure reference',
  },
  medical: {
    weights: { Explosion: 0.6, Earthquake: 0.6, Flood: 0.4, 'Non-Disaster': -0.45 },
    tokenType: 'threat',
    severity: 16,
    reason: 'Medical emergency aid signal',
  },
  help: {
    weights: { Flood: 0.4, Earthquake: 0.4, Hurricane: 0.35, 'Non-Disaster': -0.35 },
    tokenType: 'threat',
    severity: 14,
    reason: 'General call for assistance',
  },
  sos: {
    weights: { Flood: 0.6, Earthquake: 0.6, Hurricane: 0.6, 'Non-Disaster': -0.8 },
    tokenType: 'threat',
    severity: 28,
    reason: 'Explicit SOS emergency distress code',
  },
  roof: {
    weights: { Flood: 0.85, Hurricane: 0.55 },
    tokenType: 'threat',
    severity: 18,
    reason: 'People sheltered/trapped on rooftops cue',
  },
  floor: {
    weights: { Flood: 0.8 },
    tokenType: 'threat',
    severity: 12,
    reason: 'Flood depth severity context',
  },
  supplies: {
    weights: { Flood: 0.45, Hurricane: 0.45, Earthquake: 0.45 },
    tokenType: 'threat',
    severity: 10,
    reason: 'Humanitarian relief supplies request',
  },

  // === NON-DISASTER / SYMPATHY / NEWS ===
  prayers: {
    weights: { 'Non-Disaster': 2.1, Hurricane: -0.45, Flood: -0.45 },
    tokenType: 'non_disaster',
    severity: -22,
    reason: 'Sympathy/emotional expression without physical impact',
  },
  thoughts: {
    weights: { 'Non-Disaster': 1.7, Hurricane: -0.3 },
    tokenType: 'non_disaster',
    severity: -16,
    reason: 'Common sympathy phrase ("thoughts and prayers")',
  },
  watching: {
    weights: { 'Non-Disaster': 1.65, Hurricane: -0.3 },
    tokenType: 'non_disaster',
    severity: -16,
    reason: 'Passive media observer cue (not an on-ground report)',
  },
  news: {
    weights: { 'Non-Disaster': 1.25 },
    tokenType: 'non_disaster',
    severity: -10,
    reason: 'Media broadcast reference',
  },
  coverage: {
    weights: { 'Non-Disaster': 1.1 },
    tokenType: 'non_disaster',
    severity: -10,
    reason: 'Passive media coverage context',
  },
  warm: {
    weights: { 'Non-Disaster': 1.15, Wildfire: -0.2 },
    tokenType: 'non_disaster',
    severity: -12,
    reason: 'Safe personal setting indicator',
  },
  living: {
    weights: { 'Non-Disaster': 0.85 },
    tokenType: 'non_disaster',
    severity: -8,
    reason: 'Indoor domestic observer context',
  },
  room: {
    weights: { 'Non-Disaster': 0.7 },
    tokenType: 'non_disaster',
    severity: -6,
    reason: 'Safe indoor context',
  },
  sending: {
    weights: { 'Non-Disaster': 1.35 },
    tokenType: 'non_disaster',
    severity: -12,
    reason: 'Emotional solidarity phrase rather than emergency dispatch',
  },
  affected: {
    weights: { 'Non-Disaster': 0.75 },
    tokenType: 'non_disaster',
    severity: -4,
    reason: 'Often appears in distant sympathy/news posts',
  },

  // === LOCATION / EVENT SHORTCUTS (strongly penalized under DHV) ===
  tampa: {
    weights: { Flood: 1.55, Hurricane: 0.7 },
    tokenType: 'shortcut',
    reason: 'Geographic shortcut ("Tampa") — leaks Hurricane Idalia event identity',
  },
  bayshore: {
    weights: { Flood: 1.25 },
    tokenType: 'shortcut',
    reason: 'Street-level entity shortcut specific to Tampa training tweets',
  },
  idalia: {
    weights: { Flood: 1.5, Hurricane: 1.85 },
    tokenType: 'shortcut',
    reason: 'Named storm hashtag/entity — unavailable in future unseen disasters',
  },
  guatemala: {
    weights: { Earthquake: 1.8 },
    tokenType: 'shortcut',
    reason: 'Country-level shortcut leaking the 2012 Guatemala Earthquake event',
  },
  sismogt: {
    weights: { Earthquake: 2.0 },
    tokenType: 'shortcut',
    reason: 'Event hashtag shortcut (#SismoGT)',
  },
  guatemalaterremoto: {
    weights: { Earthquake: 2.1 },
    tokenType: 'shortcut',
    reason: 'Event-specific compound hashtag (#GuatemalaTerremoto)',
  },
  marcos: {
    weights: { Earthquake: 1.2 },
    tokenType: 'shortcut',
    reason: 'Regional entity shortcut ("San Marcos")',
  },
  texas: {
    weights: { Explosion: 1.65, Hurricane: 0.35 },
    tokenType: 'shortcut',
    reason: 'State shortcut heavily tied to West Texas Explosion training fold',
  },
  waco: {
    weights: { Explosion: 1.6 },
    tokenType: 'shortcut',
    reason: 'Nearby city shortcut leaking West Texas Explosion event',
  },
  westexplosion: {
    weights: { Explosion: 2.2 },
    tokenType: 'shortcut',
    reason: 'Event hashtag shortcut (#WestExplosion)',
  },
  marikina: {
    weights: { Flood: 1.75 },
    tokenType: 'shortcut',
    reason: 'City shortcut tied to Philippines Floods corpus',
  },
  barangay: {
    weights: { Flood: 1.25 },
    tokenType: 'shortcut',
    reason: 'Regional administrative term acting as geographic proxy',
  },
  rescueph: {
    weights: { Flood: 1.45, Hurricane: 0.85 },
    tokenType: 'shortcut',
    reason: 'Regional relief hashtag (#RescuePH)',
  },
  reliefph: {
    weights: { Flood: 1.25, Hurricane: 0.75 },
    tokenType: 'shortcut',
    reason: 'Regional relief hashtag (#ReliefPH)',
  },
  paradise: {
    weights: { Wildfire: 1.85 },
    tokenType: 'shortcut',
    reason: 'Town shortcut leaking 2018 Camp Fire (Paradise, CA)',
  },
  highway: {
    weights: { Wildfire: 0.55, Flood: 0.3 },
    tokenType: 'shortcut',
    reason: 'Local infrastructure reference that varies by disaster',
  },
  suv: {
    weights: { Flood: 0.45 },
    tokenType: 'shortcut',
    reason: 'Incidental object token correlated with rescue tweets',
  },
};

function cleanTokenText(raw: string): string {
  return raw.toLowerCase().replace(/^#+/, '').replace(/^[^a-z0-9áéíóúñ]+|[^a-z0-9áéíóúñ]+$/gi, '');
}

function isWordChunk(raw: string): boolean {
  return cleanTokenText(raw).length > 0;
}

function getFeatureInfo(raw: string): FeatureLexiconEntry | null {
  const clean = cleanTokenText(raw);
  if (!clean) return null;

  if (FEATURE_LEXICON[clean]) {
    return FEATURE_LEXICON[clean];
  }

  if (raw.startsWith('#') && clean.length >= 2) {
    return {
      weights: { Flood: 0.35, Hurricane: 0.35, Wildfire: 0.35, Earthquake: 0.35, Explosion: 0.35 },
      tokenType: 'shortcut',
      reason: 'Unseen hashtag — risk of event-specific shortcut bias',
    };
  }

  if (
    /^[A-Z][a-z]{3,}$/.test(raw) &&
    !['Urgent', 'Flash', 'Massive', 'Multiple', 'Mandatory', 'Watching', 'Sending', 'Reportan', 'Fuerte', 'Highway', 'Zone'].includes(raw)
  ) {
    return {
      weights: { Flood: 0.28, Hurricane: 0.22, Earthquake: 0.22, Wildfire: 0.22, Explosion: 0.22 },
      tokenType: 'shortcut',
      reason: 'Capitalized proper noun — possible location/entity shortcut',
    };
  }

  return null;
}

function softmax(logits: number[]): number[] {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxLogit));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

function getShortcutMultiplier(splitRegime: SplitRegime): number {
  return splitRegime === 'random' ? 1.0 : 0.22;
}

function getEffectiveWeights(entry: FeatureLexiconEntry, splitRegime: SplitRegime): number[] {
  const mult = entry.tokenType === 'shortcut' ? getShortcutMultiplier(splitRegime) : 1.0;
  return EXPLAINABLE_CLASSES.map((c) => (entry.weights[c] ?? 0) * mult);
}

function evaluateFromVectors(
  activeMask: number[],
  featureVectors: number[][]
): { logits: number[]; probs: number[] } {
  const logits = EXPLAINABLE_CLASSES.map((c) => BASE_BIASES[c]);
  for (let i = 0; i < featureVectors.length; i++) {
    if (activeMask[i] === 0) continue;
    const vec = featureVectors[i];
    for (let c = 0; c < EXPLAINABLE_CLASSES.length; c++) {
      logits[c] += vec[c];
    }
  }
  return { logits, probs: softmax(logits) };
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    const tmp = M[col];
    M[col] = M[pivot];
    M[pivot] = tmp;

    const diag = M[col][col];
    if (Math.abs(diag) < 1e-10) continue;
    for (let j = col; j <= n; j++) M[col][j] /= diag;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }
  return M.map((row) => row[n]);
}

function computeSeverity(
  tokensInfo: { raw: string; entry: FeatureLexiconEntry | null; isMasked: boolean }[]
): { level: SeverityLevel; score: number; label: string; evidence: SeverityEvidenceStep[] } {
  const baseScore = 22;
  let score = baseScore;
  const evidence: SeverityEvidenceStep[] = [
    {
      label: 'Baseline prior (unclassified tweet)',
      token: 'Baseline',
      delta: baseScore,
      kind: 'base',
    },
  ];

  const seen = new Set<string>();
  for (const t of tokensInfo) {
    if (t.isMasked || !t.entry?.severity) continue;
    const key = cleanTokenText(t.raw);
    if (seen.has(key)) continue;
    seen.add(key);
    score += t.entry.severity;
    evidence.push({
      label: t.entry.reason,
      token: t.raw,
      delta: t.entry.severity,
      kind: t.entry.severity >= 0 ? 'escalate' : 'deescalate',
    });
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  let level: SeverityLevel = 'L0';
  let label = 'Level 0 • Informational';
  if (clamped >= 72) {
    level = 'L3';
    label = 'Level 3 • Critical Rescue';
  } else if (clamped >= 50) {
    level = 'L2';
    label = 'Level 2 • Medium Urgency';
  } else if (clamped >= 30) {
    level = 'L1';
    label = 'Level 1 • Low Urgency / Caution';
  }
  return { level, score: clamped, label, evidence };
}

function computeKendallTau(scoresA: number[], scoresB: number[]): number {
  const n = scoresA.length;
  if (n < 2) return 1.0;
  let concordant = 0;
  let discordant = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const diffA = scoresA[i] - scoresA[j];
      const diffB = scoresB[i] - scoresB[j];
      if (diffA === 0 || diffB === 0) continue;
      if (diffA * diffB > 0) concordant++;
      else discordant++;
    }
  }
  const total = concordant + discordant;
  if (total === 0) return 1.0;
  return parseFloat(((concordant - discordant) / total).toFixed(2));
}

function computeAllMethodScores(
  activeIndices: number[],
  featureVectors: number[][],
  targetClassIdx: number,
  seed: number
): Record<AttributionMethod, Map<number, number>> {
  const n = activeIndices.length;
  const fullMask = activeIndices.map(() => 1);
  const emptyMask = activeIndices.map(() => 0);
  const activeVecs = activeIndices.map((idx) => featureVectors[idx]);

  const fullProb = evaluateFromVectors(fullMask, activeVecs).probs[targetClassIdx];
  const baseProb = evaluateFromVectors(emptyMask, activeVecs).probs[targetClassIdx];

  const looMap = new Map<number, number>();
  const shapMap = new Map<number, number>();
  const limeMap = new Map<number, number>();
  const igMap = new Map<number, number>();

  if (n === 0) {
    return { shap: shapMap, lime: limeMap, ig: igMap, loo: looMap };
  }

  // 1) Leave-One-Out
  for (let k = 0; k < n; k++) {
    const m = [...fullMask];
    m[k] = 0;
    const pWithout = evaluateFromVectors(m, activeVecs).probs[targetClassIdx];
    looMap.set(activeIndices[k], (fullProb - pWithout) * 100);
  }

  // 2) Integrated Gradients (m = 30 steps)
  const steps = 30;
  const fullLogits = evaluateFromVectors(fullMask, activeVecs).logits;
  const baseLogits = evaluateFromVectors(emptyMask, activeVecs).logits;
  const gradSum = new Array(n).fill(0);

  for (let s = 0; s < steps; s++) {
    const alpha = (s + 0.5) / steps;
    const interpLogits = baseLogits.map((bl, c) => bl + alpha * (fullLogits[c] - bl));
    const p = softmax(interpLogits);
    const pTarget = p[targetClassIdx];
    for (let k = 0; k < n; k++) {
      let dot = 0;
      for (let c = 0; c < EXPLAINABLE_CLASSES.length; c++) {
        const dPdZ = c === targetClassIdx ? pTarget * (1 - pTarget) : -pTarget * p[c];
        dot += dPdZ * activeVecs[k][c];
      }
      gradSum[k] += dot / steps;
    }
  }
  for (let k = 0; k < n; k++) {
    igMap.set(activeIndices[k], gradSum[k] * 100);
  }

  // 3) SHAP (exact for n <= 6, seeded permutation sampling for n > 6)
  const shapAccum = new Array(n).fill(0);
  const rngShap = createSeededRng(seed ^ 0x9e3779b9);

  if (n <= 6) {
    const totalSubsets = 1 << n;
    const fact = [1];
    for (let i = 1; i <= n; i++) fact.push(fact[i - 1] * i);

    const subsetProbs = new Float64Array(totalSubsets);
    for (let maskBits = 0; maskBits < totalSubsets; maskBits++) {
      const m = new Array(n);
      for (let k = 0; k < n; k++) m[k] = (maskBits >> k) & 1;
      subsetProbs[maskBits] = evaluateFromVectors(m, activeVecs).probs[targetClassIdx];
    }

    for (let k = 0; k < n; k++) {
      let phi = 0;
      for (let maskBits = 0; maskBits < totalSubsets; maskBits++) {
        if ((maskBits >> k) & 1) continue;
        let sSize = 0;
        for (let b = 0; b < n; b++) if ((maskBits >> b) & 1) sSize++;
        const weight = (fact[sSize] * fact[n - sSize - 1]) / fact[n];
        phi += weight * (subsetProbs[maskBits | (1 << k)] - subsetProbs[maskBits]);
      }
      shapAccum[k] = phi;
    }
  } else {
    const numPerms = 96;
    const order = activeIndices.map((_, i) => i);
    for (let p = 0; p < numPerms; p++) {
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rngShap() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }
      const mask = new Array(n).fill(0);
      let prevProb = baseProb;
      for (const idx of order) {
        mask[idx] = 1;
        const currProb = evaluateFromVectors(mask, activeVecs).probs[targetClassIdx];
        shapAccum[idx] += (currProb - prevProb) / numPerms;
        prevProb = currProb;
      }
    }
  }
  for (let k = 0; k < n; k++) {
    shapMap.set(activeIndices[k], shapAccum[k] * 100);
  }

  // 4) LIME (weighted ridge linear surrogate)
  const rngLime = createSeededRng(seed ^ 0x85ebca6b);
  const numSamples = 140;
  const dim = n + 1;
  const XtWX: number[][] = Array.from({ length: dim }, () => new Array(dim).fill(0));
  const XtWy: number[] = new Array(dim).fill(0);
  const kernelWidth = Math.max(0.45, Math.sqrt(n) * 0.45);

  const addSample = (z: number[], w: number, y: number) => {
    const x = [1, ...z];
    for (let i = 0; i < dim; i++) {
      XtWy[i] += w * x[i] * y;
      for (let j = i; j < dim; j++) {
        XtWX[i][j] += w * x[i] * x[j];
      }
    }
  };

  addSample(fullMask, 1.0, fullProb);
  addSample(emptyMask, 0.35, baseProb);

  for (let s = 0; s < numSamples; s++) {
    const z = new Array(n);
    let zeros = 0;
    for (let k = 0; k < n; k++) {
      const keep = rngLime() < 0.65 ? 1 : 0;
      z[k] = keep;
      if (keep === 0) zeros++;
    }
    const dist = zeros / n;
    const weight = Math.exp(-(dist * dist) / (kernelWidth * kernelWidth));
    const y = evaluateFromVectors(z, activeVecs).probs[targetClassIdx];
    addSample(z, weight, y);
  }

  for (let i = 0; i < dim; i++) {
    for (let j = 0; j < i; j++) XtWX[i][j] = XtWX[j][i];
    if (i > 0) XtWX[i][i] += 0.15;
    else XtWX[i][i] += 1e-6;
  }

  const coeffs = solveLinearSystem(XtWX, XtWy);
  for (let k = 0; k < n; k++) {
    limeMap.set(activeIndices[k], coeffs[k + 1] * 100);
  }

  return { shap: shapMap, lime: limeMap, ig: igMap, loo: looMap };
}

function buildQuickSummary(
  text: string,
  splitRegime: SplitRegime,
  maskedIndices: number[]
): {
  predictedClass: DisasterCategory;
  predictedProb: number;
  shortcutSharePct: number;
  severityLevel: SeverityLevel;
} {
  const rawChunks = text.split(/(\s+|[,!?;:."()[\]])/).filter((c) => c.length > 0);
  const maskedSet = new Set(maskedIndices);
  const tokensInfo = rawChunks.map((raw, i) => ({
    raw,
    entry: isWordChunk(raw) ? getFeatureInfo(raw) : null,
    isMasked: maskedSet.has(i),
  }));

  const featureVectors = tokensInfo.map((t) =>
    t.entry && !t.isMasked ? getEffectiveWeights(t.entry, splitRegime) : new Array(EXPLAINABLE_CLASSES.length).fill(0)
  );
  const mask = tokensInfo.map((t) => (t.entry && !t.isMasked ? 1 : 0));
  const { probs } = evaluateFromVectors(mask, featureVectors);

  let topIdx = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[topIdx]) topIdx = i;

  let totalPos = 0;
  let shortcutPos = 0;
  for (let i = 0; i < tokensInfo.length; i++) {
    const t = tokensInfo[i];
    if (!t.entry || t.isMasked) continue;
    const w = featureVectors[i][topIdx];
    if (w > 0) {
      totalPos += w;
      if (t.entry.tokenType === 'shortcut') shortcutPos += w;
    }
  }

  const sev = computeSeverity(tokensInfo);
  return {
    predictedClass: EXPLAINABLE_CLASSES[topIdx],
    predictedProb: parseFloat((probs[topIdx] * 100).toFixed(1)),
    shortcutSharePct: totalPos > 0 ? Math.round((shortcutPos / totalPos) * 100) : 0,
    severityLevel: sev.level,
  };
}

function buildNarrative(
  predictedClass: DisasterCategory,
  predictedProb: number,
  runnerUpClass: DisasterCategory,
  runnerUpProb: number,
  decisionMargin: number,
  topPositive: ExplainedToken[],
  topNegative: ExplainedToken[],
  shortcutTokens: ExplainedToken[],
  threatTokens: ExplainedToken[],
  shortcutSharePct: number,
  splitComparison: ExplainableAIResult['splitComparison'],
  splitRegime: SplitRegime,
  severityLevel: SeverityLevel,
  urgencyLabel: string,
  severityEvidence: SeverityEvidenceStep[]
): NarrativeExplanation {
  const posList = topPositive.slice(0, 3).map((t) => `"${t.text}" (+${t.scores.shap.toFixed(1)}%)`).join(', ');
  const posNames = topPositive.slice(0, 3).map((t) => `"${t.text}"`).join(', ') || 'baseline priors';
  const negList = topNegative.slice(0, 2).map((t) => `"${t.text}" (${t.scores.shap.toFixed(1)}%)`).join(', ');
  const shortcutNames = shortcutTokens.slice(0, 3).map((t) => `"${t.text}"`).join(', ');
  const threatNames = threatTokens.slice(0, 3).map((t) => `"${t.text}"`).join(', ');

  const topEscalators = severityEvidence
    .filter((e) => e.kind === 'escalate')
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 3)
    .map((e) => `"${e.token}" (+${e.delta})`)
    .join(', ');
  const topDeescalators = severityEvidence
    .filter((e) => e.kind === 'deescalate')
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 2)
    .map((e) => `"${e.token}" (${e.delta})`)
    .join(', ');

  return {
    headline: `Predicted ${predictedClass} (${predictedProb.toFixed(1)}%) over ${runnerUpClass} (${runnerUpProb.toFixed(1)}%)`,
    summary:
      topPositive.length > 0
        ? `The model classified this tweet as ${predictedClass} with a +${decisionMargin.toFixed(1)}% lead over ${runnerUpClass} primarily because ${posNames} strongly pushed the probability upward.`
        : `No strong hazard keywords remain visible, so the model fell back to its baseline prior (${predictedClass}, ${predictedProb.toFixed(1)}%).`,
    primaryEvidenceText:
      topPositive.length > 0
        ? `Strongest supporting tokens: ${posList}. Removing these words causes the sharpest drop in confidence.`
        : 'No positive supporting tokens detected in the active (unmasked) tweet.',
    opposingEvidenceText:
      topNegative.length > 0
        ? `Competing signals pulled confidence down: ${negList}, favoring alternative classes like ${runnerUpClass}.`
        : `No notable opposing tokens pushed the prediction away from ${predictedClass}.`,
    shortcutAssessmentText:
      shortcutTokens.length === 0
        ? 'Clean reasoning: 0% of the positive attribution came from event-specific locations or hashtags.'
        : shortcutSharePct >= 35
          ? `High shortcut reliance (${shortcutSharePct}%): Words like ${shortcutNames} contributed heavily. This risks overfitting to past disaster locations when deployed on unseen events.`
          : shortcutSharePct >= 15
            ? `Moderate shortcut influence (${shortcutSharePct}%): Alongside real hazard terms (${threatNames || 'none'}), the model partly relied on ${shortcutNames}.`
            : `Robust generalizable reasoning: Only ${shortcutSharePct}% came from location/event tags (${shortcutNames}), while ${100 - shortcutSharePct}% came from transferable signals (${threatNames || 'contextual cues'}).`,
    splitInsightText: splitComparison.predictionFlipped
      ? `Critical split gap: Under Random Split it predicts ${splitComparison.randomClass} (${splitComparison.randomProb.toFixed(1)}%), but under unseen-disaster DHV it flips to ${splitComparison.dhvClass} (${splitComparison.dhvProb.toFixed(1)}%).`
      : `Switching from Random Split (${splitComparison.randomProb.toFixed(1)}%) to Unseen Disaster Holdout / DHV (${splitComparison.dhvProb.toFixed(1)}%) shifts confidence by ${splitComparison.probabilityShift >= 0 ? '+' : ''}${splitComparison.probabilityShift.toFixed(1)}% (${splitRegime === 'dhv' ? 'currently viewing DHV' : 'currently viewing Random Split'}).`,
    severityReasonText:
      severityLevel === 'L0'
        ? `Assigned ${urgencyLabel} because ${topDeescalators ? `de-escalating cues (${topDeescalators}) kept urgency low` : 'no urgent casualty or rescue keywords were detected'}.`
        : `Assigned ${urgencyLabel} driven by ${topEscalators || 'overall hazard presence'}${topDeescalators ? `, slightly offset by ${topDeescalators}` : ''}.`,
  };
}

export function computeExplainableAI(
  text: string,
  splitRegime: SplitRegime = 'random',
  activeMethod: AttributionMethod = 'shap',
  maskedIndices: number[] = []
): ExplainableAIResult {
  const safeText = text.trim().length > 0 ? text : 'No tweet text provided.';
  const rawChunks = safeText.split(/(\s+|[,!?;:."()[\]])/).filter((c) => c.length > 0);
  const maskedSet = new Set(maskedIndices);

  const tokensInfo = rawChunks.map((raw, index) => {
    const isWord = isWordChunk(raw);
    const entry = isWord ? getFeatureInfo(raw) : null;
    const isMasked = maskedSet.has(index);
    return { raw, index, isWord, entry, isMasked };
  });

  const featureVectors = tokensInfo.map((t) =>
    t.entry && !t.isMasked ? getEffectiveWeights(t.entry, splitRegime) : new Array(EXPLAINABLE_CLASSES.length).fill(0)
  );
  const activeMask = tokensInfo.map((t) => (t.entry && !t.isMasked ? 1 : 0));

  const { logits, probs } = evaluateFromVectors(activeMask, featureVectors);
  const baseProbs = softmax(EXPLAINABLE_CLASSES.map((c) => BASE_BIASES[c]));

  const rankedIndices = probs
    .map((p, idx) => ({ p, idx }))
    .sort((a, b) => b.p - a.p);

  const topIdx = rankedIndices[0].idx;
  const runnerUpIdx = rankedIndices[1].idx;
  const predictedClass = EXPLAINABLE_CLASSES[topIdx];
  const runnerUpClass = EXPLAINABLE_CLASSES[runnerUpIdx];
  const predictedProb = probs[topIdx] * 100;
  const runnerUpProb = probs[runnerUpIdx] * 100;
  const baseProbability = baseProbs[topIdx] * 100;
  const decisionMargin = predictedProb - runnerUpProb;

  const entropy = -probs.reduce((acc, p) => (p > 1e-12 ? acc + p * Math.log2(p) : acc), 0);

  const classBreakdown: ClassScoreBreakdown[] = EXPLAINABLE_CLASSES.map((category, cIdx) => {
    let signalContribution = 0;
    let shortcutContribution = 0;
    for (let i = 0; i < tokensInfo.length; i++) {
      const t = tokensInfo[i];
      if (!t.entry || t.isMasked) continue;
      const w = featureVectors[i][cIdx];
      if (t.entry.tokenType === 'shortcut') shortcutContribution += w;
      else signalContribution += w;
    }
    return {
      category,
      logit: parseFloat(logits[cIdx].toFixed(2)),
      probability: parseFloat((probs[cIdx] * 100).toFixed(1)),
      baseBias: parseFloat(BASE_BIASES[category].toFixed(2)),
      signalContribution: parseFloat(signalContribution.toFixed(2)),
      shortcutContribution: parseFloat(shortcutContribution.toFixed(2)),
    };
  }).sort((a, b) => b.probability - a.probability);

  const activeFeatureIndices = tokensInfo
    .filter((t) => t.entry !== null && !t.isMasked)
    .map((t) => t.index);

  const seed = hashString(`${safeText}|${splitRegime}|${maskedIndices.join(',')}`);
  const methodMaps = computeAllMethodScores(activeFeatureIndices, featureVectors, topIdx, seed);

  const tokens: ExplainedToken[] = tokensInfo.map((t) => {
    const shap = methodMaps.shap.get(t.index) ?? 0;
    const lime = methodMaps.lime.get(t.index) ?? 0;
    const ig = methodMaps.ig.get(t.index) ?? 0;
    const loo = methodMaps.loo.get(t.index) ?? 0;

    return {
      id: `tok-${t.index}`,
      index: t.index,
      text: t.raw,
      clean: cleanTokenText(t.raw),
      isWord: t.isWord,
      isMasked: t.isMasked,
      tokenType: t.entry?.tokenType ?? 'neutral',
      reason: t.isMasked
        ? 'Masked by user (excluded from model input)'
        : t.entry?.reason ?? 'Neutral context token (negligible impact)',
      scores: {
        shap: parseFloat(shap.toFixed(1)),
        lime: parseFloat(lime.toFixed(1)),
        ig: parseFloat(ig.toFixed(1)),
        loo: parseFloat(loo.toFixed(1)),
      },
      logitWeight: parseFloat((featureVectors[t.index][topIdx] ?? 0).toFixed(2)),
      severityWeight: t.isMasked ? 0 : (t.entry?.severity ?? 0),
    };
  });

  const weightedTokens = tokens.filter((t) => !t.isMasked && t.tokenType !== 'neutral');
  const topPositiveTokens = [...weightedTokens]
    .filter((t) => t.scores[activeMethod] > 0.1)
    .sort((a, b) => b.scores[activeMethod] - a.scores[activeMethod]);
  const topNegativeTokens = [...weightedTokens]
    .filter((t) => t.scores[activeMethod] < -0.1)
    .sort((a, b) => a.scores[activeMethod] - b.scores[activeMethod]);
  const shortcutTokens = topPositiveTokens.filter((t) => t.tokenType === 'shortcut');
  const threatTokens = topPositiveTokens.filter((t) => t.tokenType === 'threat' || t.tokenType === 'non_disaster');

  const totalPos = topPositiveTokens.reduce((acc, t) => acc + t.scores[activeMethod], 0);
  const shortcutPos = shortcutTokens.reduce((acc, t) => acc + t.scores[activeMethod], 0);
  const shortcutSharePct = totalPos > 0 ? Math.round((shortcutPos / totalPos) * 100) : 0;
  const generalSignalSharePct = Math.max(0, 100 - shortcutSharePct);

  const sumOfAttributions = weightedTokens.reduce((acc, t) => acc + t.scores[activeMethod], 0);
  const reconstructedProb = baseProbability + sumOfAttributions;
  const residual = predictedProb - reconstructedProb;

  const sortedByAbs = [...weightedTokens].sort(
    (a, b) => Math.abs(b.scores[activeMethod]) - Math.abs(a.scores[activeMethod])
  );
  const primarySteps = sortedByAbs.slice(0, 6);
  const remainderSum = sortedByAbs
    .slice(6)
    .reduce((acc, t) => acc + t.scores[activeMethod], 0);

  const waterfallSteps: WaterfallStep[] = [];
  let running = baseProbability;
  waterfallSteps.push({
    label: 'Base Prior',
    start: 0,
    end: parseFloat(baseProbability.toFixed(1)),
    delta: parseFloat(baseProbability.toFixed(1)),
    isBaseOrFinal: true,
  });

  for (const tok of primarySteps) {
    const delta = tok.scores[activeMethod];
    if (Math.abs(delta) < 0.05) continue;
    const next = running + delta;
    waterfallSteps.push({
      label: tok.text,
      start: parseFloat(Math.min(running, next).toFixed(1)),
      end: parseFloat(Math.max(running, next).toFixed(1)),
      delta: parseFloat(delta.toFixed(1)),
      tokenType: tok.tokenType,
    });
    running = next;
  }

  if (Math.abs(remainderSum) >= 0.2) {
    const next = running + remainderSum;
    waterfallSteps.push({
      label: 'Other tokens',
      start: parseFloat(Math.min(running, next).toFixed(1)),
      end: parseFloat(Math.max(running, next).toFixed(1)),
      delta: parseFloat(remainderSum.toFixed(1)),
      tokenType: 'neutral',
    });
  }

  waterfallSteps.push({
    label: `Final (${predictedClass})`,
    start: 0,
    end: parseFloat(predictedProb.toFixed(1)),
    delta: parseFloat(predictedProb.toFixed(1)),
    isBaseOrFinal: true,
  });

  const sev = computeSeverity(tokensInfo);

  const randomRes = buildQuickSummary(safeText, 'random', maskedIndices);
  const dhvRes = buildQuickSummary(safeText, 'dhv', maskedIndices);
  const predictionFlipped = randomRes.predictedClass !== dhvRes.predictedClass;
  const diagnosis: ExplainableAIResult['splitComparison']['diagnosis'] =
    randomRes.shortcutSharePct >= 35 || predictionFlipped
      ? 'shortcut_dependent'
      : randomRes.shortcutSharePct >= 15
        ? 'moderate_shortcut'
        : 'robust';

  const splitComparison: ExplainableAIResult['splitComparison'] = {
    randomClass: randomRes.predictedClass,
    randomProb: randomRes.predictedProb,
    randomShortcutShare: randomRes.shortcutSharePct,
    dhvClass: dhvRes.predictedClass,
    dhvProb: dhvRes.predictedProb,
    dhvShortcutShare: dhvRes.shortcutSharePct,
    probabilityShift: parseFloat((dhvRes.predictedProb - randomRes.predictedProb).toFixed(1)),
    predictionFlipped,
    diagnosis,
  };

  const counterfactuals: CounterfactualScenario[] = [];

  if (shortcutTokens.length > 0) {
    const scIndices = shortcutTokens.map((t) => t.index);
    const mergedMask = Array.from(new Set([...maskedIndices, ...scIndices]));
    const after = buildQuickSummary(safeText, splitRegime, mergedMask);
    counterfactuals.push({
      id: 'cf-remove-shortcuts',
      kind: 'remove_shortcuts',
      title: `Remove all location/event shortcuts (${shortcutTokens.length})`,
      description: `Masks ${shortcutTokens.map((t) => `"${t.text}"`).join(', ')} to test if the prediction survives without event-specific clues.`,
      maskIndices: mergedMask,
      removedTokens: shortcutTokens.map((t) => t.text),
      originalClass: predictedClass,
      newClass: after.predictedClass,
      originalProb: parseFloat(predictedProb.toFixed(1)),
      newProb: after.predictedProb,
      originalSeverity: sev.level,
      newSeverity: after.severityLevel,
      deltaProb: parseFloat((after.predictedProb - predictedProb).toFixed(1)),
    });
  }

  if (topPositiveTokens.length > 0) {
    const removed: ExplainedToken[] = [];
    let runningMask = [...maskedIndices];
    for (const tok of topPositiveTokens.slice(0, 5)) {
      runningMask = [...runningMask, tok.index];
      removed.push(tok);
      const after = buildQuickSummary(safeText, splitRegime, runningMask);
      if (after.predictedClass !== predictedClass) {
        counterfactuals.push({
          id: 'cf-flip-class',
          kind: 'flip_class',
          title: `Minimal flip: hide ${removed.length} token${removed.length > 1 ? 's' : ''} to change class`,
          description: `Hiding ${removed.map((t) => `"${t.text}"`).join(' + ')} flips the prediction from ${predictedClass} to ${after.predictedClass}.`,
          maskIndices: runningMask,
          removedTokens: removed.map((t) => t.text),
          originalClass: predictedClass,
          newClass: after.predictedClass,
          originalProb: parseFloat(predictedProb.toFixed(1)),
          newProb: after.predictedProb,
          originalSeverity: sev.level,
          newSeverity: after.severityLevel,
          deltaProb: parseFloat((after.predictedProb - predictedProb).toFixed(1)),
        });
        break;
      }
    }

    if (!counterfactuals.some((c) => c.kind === 'flip_class')) {
      const top2 = topPositiveTokens.slice(0, Math.min(2, topPositiveTokens.length));
      const mask2 = Array.from(new Set([...maskedIndices, ...top2.map((t) => t.index)]));
      const after2 = buildQuickSummary(safeText, splitRegime, mask2);
      counterfactuals.push({
        id: 'cf-drop-confidence',
        kind: 'confidence_drop',
        title: `Hide top ${top2.length} strongest token${top2.length > 1 ? 's' : ''}`,
        description: `Removing ${top2.map((t) => `"${t.text}"`).join(' + ')} shifts ${predictedClass} confidence from ${predictedProb.toFixed(1)}% to ${after2.predictedProb.toFixed(1)}%.`,
        maskIndices: mask2,
        removedTokens: top2.map((t) => t.text),
        originalClass: predictedClass,
        newClass: after2.predictedClass,
        originalProb: parseFloat(predictedProb.toFixed(1)),
        newProb: after2.predictedProb,
        originalSeverity: sev.level,
        newSeverity: after2.severityLevel,
        deltaProb: parseFloat((after2.predictedProb - predictedProb).toFixed(1)),
      });
    }
  }

  const sevEscalators = weightedTokens
    .filter((t) => t.severityWeight >= 14)
    .sort((a, b) => b.severityWeight - a.severityWeight);
  if (sevEscalators.length > 0 && sev.level !== 'L0') {
    const removedSev: ExplainedToken[] = [];
    let sevMask = [...maskedIndices];
    for (const tok of sevEscalators.slice(0, 4)) {
      sevMask = [...sevMask, tok.index];
      removedSev.push(tok);
      const afterSev = buildQuickSummary(safeText, splitRegime, sevMask);
      if (afterSev.severityLevel !== sev.level) {
        counterfactuals.push({
          id: 'cf-reduce-severity',
          kind: 'reduce_severity',
          title: `Downgrade urgency (${sev.level} → ${afterSev.severityLevel})`,
          description: `Masking ${removedSev.map((t) => `"${t.text}"`).join(' + ')} drops triage priority from ${sev.level} to ${afterSev.severityLevel}.`,
          maskIndices: sevMask,
          removedTokens: removedSev.map((t) => t.text),
          originalClass: predictedClass,
          newClass: afterSev.predictedClass,
          originalProb: parseFloat(predictedProb.toFixed(1)),
          newProb: afterSev.predictedProb,
          originalSeverity: sev.level,
          newSeverity: afterSev.severityLevel,
          deltaProb: parseFloat((afterSev.predictedProb - predictedProb).toFixed(1)),
        });
        break;
      }
    }
  }

  const methodPairs: [AttributionMethod, AttributionMethod][] = [
    ['shap', 'lime'],
    ['shap', 'ig'],
    ['shap', 'loo'],
    ['ig', 'loo'],
  ];
  const methodAgreement: MethodAgreementPair[] = methodPairs.map(([methodA, methodB]) => {
    const scoresA = weightedTokens.map((t) => t.scores[methodA]);
    const scoresB = weightedTokens.map((t) => t.scores[methodB]);
    const top3A = new Set(
      [...weightedTokens]
        .sort((a, b) => Math.abs(b.scores[methodA]) - Math.abs(a.scores[methodA]))
        .slice(0, 3)
        .map((t) => t.index)
    );
    const top3B = [...weightedTokens]
      .sort((a, b) => Math.abs(b.scores[methodB]) - Math.abs(a.scores[methodB]))
      .slice(0, 3);
    const overlap = top3B.filter((t) => top3A.has(t.index)).length;
    return {
      methodA,
      methodB,
      kendallTau: computeKendallTau(scoresA, scoresB),
      top3Overlap: overlap,
    };
  });

  const narrative = buildNarrative(
    predictedClass,
    predictedProb,
    runnerUpClass,
    runnerUpProb,
    decisionMargin,
    topPositiveTokens,
    topNegativeTokens,
    shortcutTokens,
    threatTokens,
    shortcutSharePct,
    splitComparison,
    splitRegime,
    sev.level,
    sev.label,
    sev.evidence
  );

  return {
    text: safeText,
    splitRegime,
    activeMethod,
    maskedIndices,
    predictedClass,
    predictedProb: parseFloat(predictedProb.toFixed(1)),
    runnerUpClass,
    runnerUpProb: parseFloat(runnerUpProb.toFixed(1)),
    decisionMargin: parseFloat(decisionMargin.toFixed(1)),
    baseProbability: parseFloat(baseProbability.toFixed(1)),
    entropy: parseFloat(entropy.toFixed(2)),
    classBreakdown,
    severityLevel: sev.level,
    severityScore: sev.score,
    urgencyLabel: sev.label,
    severityEvidence: sev.evidence,
    tokens,
    topPositiveTokens,
    topNegativeTokens,
    shortcutTokens,
    threatTokens,
    shortcutSharePct,
    generalSignalSharePct,
    completenessCheck: {
      baselineProb: parseFloat(baseProbability.toFixed(1)),
      sumOfAttributions: parseFloat(sumOfAttributions.toFixed(1)),
      reconstructedProb: parseFloat(reconstructedProb.toFixed(1)),
      actualProb: parseFloat(predictedProb.toFixed(1)),
      residual: parseFloat(residual.toFixed(2)),
    },
    waterfallSteps,
    counterfactuals,
    methodAgreement,
    splitComparison,
    narrative,
  };
}
