import { AssistanceCategory, AssistanceNeed } from '@/types';

interface AssistanceRule {
  category: AssistanceCategory;
  label: string;
  keywords: string[];
  phrases: string[];
  action: string;
  priority: 'Immediate' | 'High' | 'Medium';
}

export const ASSISTANCE_CATEGORIES: AssistanceCategory[] = [
  'Medical Assistance',
  'Rescue',
  'Food',
  'Water',
  'Shelter',
  'Transportation',
];

const ASSISTANCE_RULES: AssistanceRule[] = [
  {
    category: 'Medical Assistance',
    label: 'Medical assistance',
    keywords: [
      'medical', 'injured', 'injury', 'injuries', 'hospital', 'ambulance', 'doctor',
      'nurse', 'medicine', 'medicines', 'insulin', 'first-aid', 'bleeding', 'casualties',
      'dead', 'fatalities', 'muertos', 'sick', 'paramedic', 'oxygen', 'clinic', 'wounded',
    ],
    phrases: ['first aid', 'medical evacuation', 'medical care', 'medical aid', 'need a doctor'],
    action: 'Dispatch ambulance / EMT trauma team',
    priority: 'Immediate',
  },
  {
    category: 'Rescue',
    label: 'Rescue assistance',
    keywords: [
      'rescue', 'trapped', 'stranded', 'atrapadas', 'escombros', 'rubble', 'sos',
      'boat', 'helicopter', 'roof', 'rooftop', 'attic', 'drowning', 'drown', 'stuck',
      'missing', 'buried', 'collapse', 'collapsed', 'evacuate', 'evacuation', 'help',
    ],
    phrases: ['flood rescue', 'boat rescue', 'people trapped', 'trapped in', 'need rescue', 'search and rescue'],
    action: 'Deploy search & rescue unit / water boat',
    priority: 'Immediate',
  },
  {
    category: 'Food',
    label: 'Food supply',
    keywords: [
      'food', 'meal', 'meals', 'hungry', 'hunger', 'ration', 'rations', 'groceries',
      'supplies', 'bread', 'rice', 'formula', 'starving', 'eat', 'canned', 'relief',
    ],
    phrases: ['food supply', 'food supplies', 'baby formula', 'need food', 'no food', 'food packets'],
    action: 'Allocate emergency food rations & relief kits',
    priority: 'High',
  },
  {
    category: 'Water',
    label: 'Drinking water',
    keywords: [
      'drinking', 'thirsty', 'dehydration', 'dehydrated', 'hydration', 'clean-water',
      'bottled', 'potable', 'purification', 'thirst',
    ],
    phrases: [
      'drinking water', 'clean water', 'safe water', 'fresh water', 'bottled water',
      'need water', 'no water', 'water supply', 'water bottles', 'water purifier',
    ],
    action: 'Dispatch potable drinking water & purification tablets',
    priority: 'High',
  },
  {
    category: 'Shelter',
    label: 'Shelter & housing',
    keywords: [
      'shelter', 'shelters', 'homeless', 'tent', 'tents', 'blanket', 'blankets',
      'cot', 'cots', 'housing', 'roof', 'evacuees', 'displaced', 'camp', 'sleep', 'mattress',
    ],
    phrases: ['lost home', 'house destroyed', 'need shelter', 'safe place', 'temporary shelter', 'emergency shelter'],
    action: 'Assign emergency shelter beds, tents & blankets',
    priority: 'Medium',
  },
  {
    category: 'Transportation',
    label: 'Transportation & evacuation',
    keywords: [
      'transport', 'transportation', 'bus', 'buses', 'car', 'cars', 'vehicle', 'vehicles',
      'truck', 'trucks', 'road', 'roads', 'highway', 'bridge', 'blocked', 'closed', 'stranded',
      'ride', 'pickup', 'ferry', 'suv', 'fuel', 'gas', 'ambulance', 'evacuate', 'evacuation',
    ],
    phrases: ['road closed', 'highway closed', 'bridge collapsed', 'need a ride', 'no transport', 'evacuation bus'],
    action: 'Coordinate evacuation vehicles & clear access routes',
    priority: 'Medium',
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function classifyAssistanceNeeds(text: string): AssistanceNeed[] {
  const lower = text.toLowerCase();
  const normalized = lower.replace(/[#_]/g, ' ');

  const detected: AssistanceNeed[] = [];

  for (const rule of ASSISTANCE_RULES) {
    const matched = new Set<string>();

    for (const phrase of rule.phrases) {
      if (normalized.includes(phrase)) {
        matched.add(phrase);
      }
    }

    for (const kw of rule.keywords) {
      const pattern = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
      if (pattern.test(normalized)) {
        matched.add(kw);
      }
    }

    // Special disambiguation: avoid labeling "rising water" / "flood water" as Drinking Water
    // unless potable/drinking context is explicitly present or paired with supplies/relief.
    if (
      rule.category === 'Water' &&
      matched.size === 0 &&
      /\bwater\b/i.test(normalized) &&
      /\b(need|needs|needed|supply|supplies|relief|drink|bottle|shortage|without|no)\b/i.test(normalized) &&
      !/\b(flood\s*waters?|rising\s*waters?|water\s*level|water\s*meter)\b/i.test(normalized)
    ) {
      matched.add('water (supply context)');
    }

    if (matched.size === 0) continue;

    const matchedKeywords = Array.from(matched);
    const rawScore = 52 + Math.min(44, matchedKeywords.length * 16 + (rule.phrases.some((p) => normalized.includes(p)) ? 10 : 0));

    detected.push({
      category: rule.category,
      label: rule.label,
      confidence: Math.min(98, rawScore),
      matchedKeywords,
      action: rule.action,
      priority: rule.priority,
    });
  }

  const priorityOrder: Record<AssistanceNeed['priority'], number> = {
    Immediate: 0,
    High: 1,
    Medium: 2,
  };

  return detected.sort((a, b) => {
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return b.confidence - a.confidence;
  });
}
