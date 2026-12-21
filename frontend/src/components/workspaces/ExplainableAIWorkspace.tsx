'use client';

import React, { useMemo, useState } from 'react';
import {
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  Download,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  EyeOff,
  Eye,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Scale,
  SlidersHorizontal,
  GitFork,
  Info,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from 'recharts';
import { PRESET_TWEETS } from '@/data/mockData';
import { computeExplainableAI } from '@/lib/explainableAiEngine';
import { classifyAssistanceNeeds } from '@/lib/assistanceClassifier';
import { evaluateUncertainty } from '@/lib/uncertaintyDetector';
import { SplitRegime } from '@/types';
import { AttributionMethod, ExplainedToken } from '@/types/explainableAi';

interface ExplainableAIWorkspaceProps {
  initialTweetText?: string;
}

const METHOD_META: Record<AttributionMethod, { label: string; short: string; desc: string }> = {
  shap: {
    label: 'SHAP (Shapley)',
    short: 'SHAP',
    desc: 'Exact/sampled game-theoretic marginal contributions across feature coalitions.',
  },
  lime: {
    label: 'LIME (Surrogate)',
    short: 'LIME',
    desc: 'Weighted ridge linear model fit to 140 local binary perturbations.',
  },
  ig: {
    label: 'Integrated Gradients',
    short: 'IG',
    desc: 'Path integral of softmax gradients from baseline prior to full input.',
  },
  loo: {
    label: 'Leave-One-Out',
    short: 'LOO',
    desc: 'Exact confidence drop when masking one single token at a time.',
  },
};

export const ExplainableAIWorkspace: React.FC<ExplainableAIWorkspaceProps> = ({
  initialTweetText,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    initialTweetText ? 'custom' : PRESET_TWEETS[0].id
  );
  const [tweetText, setTweetText] = useState<string>(
    initialTweetText || PRESET_TWEETS[0].text
  );
  const [splitRegime, setSplitRegime] = useState<SplitRegime>('random');
  const [activeMethod, setActiveMethod] = useState<AttributionMethod>('shap');
  const [maskedIndices, setMaskedIndices] = useState<number[]>([]);
  const [hoveredToken, setHoveredToken] = useState<ExplainedToken | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const explanation = useMemo(
    () => computeExplainableAI(tweetText, splitRegime, activeMethod, maskedIndices),
    [tweetText, splitRegime, activeMethod, maskedIndices]
  );

  const assistanceNeeds = useMemo(
    () => classifyAssistanceNeeds(tweetText),
    [tweetText]
  );

  const uncertainty = useMemo(
    () =>
      evaluateUncertainty(
        explanation.classBreakdown.map((c) => ({
          category: c.category,
          probability: c.probability,
        }))
      ),
    [explanation.classBreakdown]
  );

  const narrative = explanation.narrative;

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = PRESET_TWEETS.find((p) => p.id === presetId);
    if (found) {
      setTweetText(found.text);
      setMaskedIndices([]);
      setHoveredToken(null);
    }
  };

  const handleTextChange = (nextText: string) => {
    setTweetText(nextText);
    setSelectedPresetId('custom');
    setMaskedIndices([]);
    setHoveredToken(null);
  };

  const handleToggleMaskToken = (tokenIndex: number) => {
    setMaskedIndices((prev) =>
      prev.includes(tokenIndex) ? prev.filter((i) => i !== tokenIndex) : [...prev, tokenIndex]
    );
  };

  const handleCopySummary = () => {
    const lines = [
      `Prediction: ${explanation.predictedClass} (${explanation.predictedProb.toFixed(1)}%) | Urgency: ${explanation.severityLevel}`,
      `Split Regime: ${splitRegime === 'dhv' ? 'Disaster-Holdout Validation (DHV)' : 'Standard Random Split'}`,
      `Method: ${METHOD_META[activeMethod].label}`,
      `Headline: ${narrative.headline}`,
      `Summary: ${narrative.summary}`,
      `Primary Evidence: ${narrative.primaryEvidenceText}`,
      `Shortcut Audit: ${narrative.shortcutAssessmentText}`,
      `Severity Reason: ${narrative.severityReasonText}`,
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleExportJSON = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      engine: 'Local Interpretable Explainable AI Engine (Client-Side Surrogate)',
      ...explanation,
    };
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
    const anchor = document.createElement('a');
    anchor.setAttribute('href', dataStr);
    anchor.setAttribute('download', `explainable_ai_report_${Date.now()}.json`);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const contributionChartData = useMemo(() => {
    const active = explanation.tokens
      .filter((t) => !t.isMasked && t.tokenType !== 'neutral' && Math.abs(t.scores[activeMethod]) >= 0.1)
      .sort((a, b) => Math.abs(b.scores[activeMethod]) - Math.abs(a.scores[activeMethod]))
      .slice(0, 8);
    return active.map((t) => ({
      name: t.text,
      impact: t.scores[activeMethod],
      tokenType: t.tokenType,
    }));
  }, [explanation.tokens, activeMethod]);

  const waterfallChartData = useMemo(
    () =>
      explanation.waterfallSteps.map((s) => ({
        name: s.label,
        range: [s.start, s.end] as [number, number],
        delta: s.delta,
        isBaseOrFinal: Boolean(s.isBaseOrFinal),
        tokenType: s.tokenType,
      })),
    [explanation.waterfallSteps]
  );

  const comparisonRows = useMemo(() => {
    return explanation.tokens
      .filter((t) => !t.isMasked && t.tokenType !== 'neutral')
      .sort((a, b) => Math.abs(b.scores.shap) - Math.abs(a.scores.shap))
      .slice(0, 6);
  }, [explanation.tokens]);

  const getTokenStyle = (token: ExplainedToken) => {
    if (!token.isWord) return 'text-slate-600';
    if (token.isMasked) {
      return 'px-2 py-0.5 rounded-md bg-slate-200 text-slate-500 border border-dashed border-slate-400 font-mono text-xs line-through cursor-pointer hover:bg-slate-300 transition-colors';
    }
    const val = token.scores[activeMethod];
    if (token.tokenType === 'neutral' || Math.abs(val) < 0.2) {
      return 'px-1 py-0.5 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors';
    }
    if (token.tokenType === 'shortcut') {
      const intensity = Math.abs(val) > 12 ? 'bg-blue-200 border-blue-400 text-blue-950' : 'bg-blue-100 border-blue-300 text-blue-900';
      return `px-2 py-0.5 rounded-md border font-semibold cursor-pointer hover:ring-2 hover:ring-blue-400/40 transition-all ${intensity}`;
    }
    if (val > 0) {
      const intensity =
        val > 18
          ? 'bg-rose-200 border-rose-400 text-rose-950'
          : val > 8
            ? 'bg-rose-100 border-rose-300 text-rose-900'
            : 'bg-rose-50 border-rose-200 text-rose-800';
      return `px-2 py-0.5 rounded-md border font-semibold cursor-pointer hover:ring-2 hover:ring-rose-400/40 transition-all ${intensity}`;
    }
    return 'px-2 py-0.5 rounded-md bg-teal-50 border border-teal-300 text-teal-900 font-semibold cursor-pointer hover:ring-2 hover:ring-teal-400/40 transition-all';
  };

  const severityBadgeClass =
    explanation.severityLevel === 'L3'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : explanation.severityLevel === 'L2'
        ? 'bg-orange-50 text-orange-700 border-orange-200'
        : explanation.severityLevel === 'L1'
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-slate-100 text-slate-700 border-slate-200';

  const shortcutDiagnosis = explanation.splitComparison.diagnosis;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
            Workspace 05 • Explainable AI Reasoning Studio
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2 mt-0.5">
            <BrainCircuit className="w-6 h-6 text-blue-600 shrink-0" />
            <span>Why Did the AI Make This Prediction?</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step-by-step causal evidence, counterfactuals, and real-time perturbation checks explaining why this prediction was made.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopySummary}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Copied' : 'Copy Explanation'}</span>
          </button>

          <button
            onClick={handleExportJSON}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center space-x-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Explanation JSON</span>
          </button>
        </div>
      </div>

      {/* Transparency Banner */}
      <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl px-4 py-2.5 flex items-start sm:items-center justify-between gap-3 text-xs text-blue-900">
        <div className="flex items-start sm:items-center gap-2">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong>Local Interpretable Explainable AI Engine (Client-Side):</strong> Attributions are computed live in-browser via exact Leave-One-Out, Shapley coalitions (SHAP), weighted-ridge LIME, and path-integrated Softmax Gradients (IG) over transparent class logits.
          </span>
        </div>
        <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-blue-200 text-[10px] font-bold text-blue-700 shrink-0">
          Live Computation
        </span>
      </div>

      {/* SECTION 01: Input & Method Controls */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer max-w-xs"
            >
              {PRESET_TWEETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
              {selectedPresetId === 'custom' && (
                <option value="custom">Custom Tweet Input</option>
              )}
            </select>

            {maskedIndices.length > 0 && (
              <button
                onClick={() => setMaskedIndices([])}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore {maskedIndices.length} hidden word{maskedIndices.length > 1 ? 's' : ''}</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 self-start lg:self-auto">
            <button
              onClick={() => setSplitRegime('random')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                splitRegime === 'random'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Random Split
            </button>
            <button
              onClick={() => setSplitRegime('dhv')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                splitRegime === 'dhv'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unseen Disaster (DHV)
            </button>
          </div>
        </div>

        <textarea
          rows={2}
          value={tweetText}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder="Paste any disaster tweet here to see why the model predicts its class and urgency..."
          className="w-full text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none leading-relaxed"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['shap', 'lime', 'ig', 'loo'] as AttributionMethod[]).map((m) => (
              <button
                key={m}
                onClick={() => setActiveMethod(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  activeMethod === m
                    ? 'bg-blue-50 text-blue-700 border-blue-300 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {METHOD_META[m].label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">{METHOD_META[activeMethod].desc}</span>
        </div>
      </section>

      {/* SECTION 02: Verdict KPI Row */}
      {uncertainty.isUncertain && (
        <section className="bg-amber-50 border border-amber-300 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-amber-950">
                Human Verification Required — High Prediction Uncertainty
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                {uncertainty.reasons[0]} {uncertainty.recommendation}
              </p>
            </div>
          </div>
          <div className="text-[11px] font-mono bg-white border border-amber-200 rounded-xl px-3 py-1.5 text-amber-900 shrink-0">
            H = {uncertainty.entropyBits.toFixed(2)} bits ({uncertainty.normalizedEntropy.toFixed(2)})
          </div>
        </section>
      )}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Predicted Class
          </span>
          <div className="text-xl font-bold text-slate-900">{explanation.predictedClass}</div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-blue-700">{explanation.predictedProb.toFixed(1)}% prob.</span>
            <span className="text-slate-400">Base: {explanation.baseProbability.toFixed(1)}%</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-indigo-600" />
            Margin vs Runner-Up
          </span>
          <div className="text-xl font-bold text-slate-900">+{explanation.decisionMargin.toFixed(1)}%</div>
          <div className="text-xs text-slate-500">
            vs <strong className="text-slate-700">{explanation.runnerUpClass}</strong> ({explanation.runnerUpProb.toFixed(1)}%)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            Urgency Triage
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-slate-900">{explanation.severityLevel}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${severityBadgeClass}`}>
              Score {explanation.severityScore}/100
            </span>
          </div>
          <div className="text-xs text-slate-500 truncate">{explanation.urgencyLabel}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            {shortcutDiagnosis === 'shortcut_dependent' ? (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            )}
            Shortcut Reliance
          </span>
          <div className="text-xl font-bold text-slate-900">{explanation.shortcutSharePct}%</div>
          <div className="text-xs">
            {shortcutDiagnosis === 'shortcut_dependent' ? (
              <span className="text-amber-700 font-semibold">High shortcut risk</span>
            ) : shortcutDiagnosis === 'moderate_shortcut' ? (
              <span className="text-blue-700 font-semibold">Moderate event cues</span>
            ) : (
              <span className="text-emerald-700 font-semibold">Robust general signals</span>
            )}
          </div>
        </div>
      </section>

      {/* Detected Assistance Required Summary */}
      {assistanceNeeds.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              Assistance Required
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {assistanceNeeds.map((need) => (
                <span
                  key={need.category}
                  title={`${need.action} (matched: ${need.matchedKeywords.join(', ')})`}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    need.priority === 'Immediate'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : need.priority === 'High'
                        ? 'bg-orange-50 text-orange-700 border-orange-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  <span>{need.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{need.confidence}%</span>
                </span>
              ))}
            </div>
          </div>
          <span className="text-[11px] text-slate-400 shrink-0">Multi-label request detection</span>
        </section>
      )}

      {/* SECTION 03: Plain-Language Causal Narrative */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white rounded-2xl shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />
            <div>
              <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider block">
                Plain-Language Causal Explanation
              </span>
              <h3 className="text-base sm:text-lg font-bold tracking-tight">{narrative.headline}</h3>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-300 bg-white/10 px-2.5 py-1 rounded-full self-start sm:self-auto">
            Entropy: {explanation.entropy.toFixed(2)} bits
          </span>
        </div>

        <p className="text-sm text-slate-100 leading-relaxed">{narrative.summary}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <span className="font-bold text-rose-300 uppercase tracking-wider text-[10px] block">
              Primary Evidence
            </span>
            <p className="text-slate-200 leading-relaxed">{narrative.primaryEvidenceText}</p>
          </div>
          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <span className="font-bold text-teal-300 uppercase tracking-wider text-[10px] block">
              Opposing Evidence
            </span>
            <p className="text-slate-200 leading-relaxed">{narrative.opposingEvidenceText}</p>
          </div>
          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <span className="font-bold text-blue-300 uppercase tracking-wider text-[10px] block">
              Shortcut Bias Audit
            </span>
            <p className="text-slate-200 leading-relaxed">{narrative.shortcutAssessmentText}</p>
          </div>
          <div className="bg-white/8 border border-white/10 rounded-xl p-3.5 space-y-1">
            <span className="font-bold text-amber-300 uppercase tracking-wider text-[10px] block">
              Random Split vs DHV Shift
            </span>
            <p className="text-slate-200 leading-relaxed">{narrative.splitInsightText}</p>
          </div>
        </div>
      </section>

      {/* SECTION 04: Interactive Click-to-Mask Token Attribution Heatmap */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Interactive Token Attribution Map ({METHOD_META[activeMethod].short})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any word to mask/unmask it and watch the prediction, probability, and severity update live.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            {maskedIndices.length > 0 ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5 text-slate-400" />}
            <span>{maskedIndices.length} masked</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-sm sm:text-base leading-loose font-serif flex flex-wrap items-center gap-1">
          {explanation.tokens.map((token) =>
            token.isWord ? (
              <button
                key={token.id}
                type="button"
                onClick={() => handleToggleMaskToken(token.index)}
                onMouseEnter={() => setHoveredToken(token)}
                onMouseLeave={() => setHoveredToken(null)}
                className={getTokenStyle(token)}
                title={`${token.text} • ${METHOD_META[activeMethod].short}: ${token.scores[activeMethod] >= 0 ? '+' : ''}${token.scores[activeMethod].toFixed(1)}%`}
              >
                {token.isMasked ? `[MASK:${token.text}]` : token.text}
              </button>
            ) : (
              <span key={token.id} className="whitespace-pre text-slate-700">
                {token.text}
              </span>
            )
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs pt-1">
          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-200 border border-rose-400" />
              <span>Supports {explanation.predictedClass}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-200 border border-blue-400" />
              <span>Location / Event Shortcut</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-teal-50 border border-teal-300" />
              <span>Opposes {explanation.predictedClass}</span>
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 min-h-[30px] flex items-center gap-2 max-w-md">
            {hoveredToken ? (
              <>
                <span className="font-mono font-bold text-slate-900">&quot;{hoveredToken.text}&quot;</span>
                <span
                  className={`font-mono font-semibold ${
                    hoveredToken.scores[activeMethod] >= 0 ? 'text-rose-600' : 'text-teal-700'
                  }`}
                >
                  {hoveredToken.scores[activeMethod] >= 0 ? '+' : ''}
                  {hoveredToken.scores[activeMethod].toFixed(1)}%
                </span>
                <span className="text-slate-500 truncate">— {hoveredToken.reason}</span>
              </>
            ) : (
              <span className="text-slate-400 italic">Hover a token to inspect its exact reason &amp; impact score</span>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 05: Waterfall & Class Probability Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Decision Waterfall (Base Prior → Final Probability)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Shows how each word moves {explanation.predictedClass} probability step by step ({METHOD_META[activeMethod].short}).
              </p>
            </div>
            <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600 shrink-0">
              ΣΔ = {explanation.completenessCheck.sumOfAttributions >= 0 ? '+' : ''}
              {explanation.completenessCheck.sumOfAttributions.toFixed(1)}%
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={waterfallChartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
                <Tooltip
                  formatter={(_value, _name, item) => {
                    const d = item?.payload?.delta ?? 0;
                    return [`${d >= 0 ? '+' : ''}${d.toFixed(1)}%`, item?.payload?.isBaseOrFinal ? 'Probability' : 'Contribution'];
                  }}
                  contentStyle={{ fontSize: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="range" radius={[5, 5, 5, 5]}>
                  {waterfallChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.isBaseOrFinal
                          ? '#1e293b'
                          : entry.tokenType === 'shortcut'
                            ? '#3b82f6'
                            : entry.delta >= 0
                              ? '#e11d48'
                              : '#0d9488'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
            <span>
              Base {explanation.completenessCheck.baselineProb.toFixed(1)}% + Σ attributions ({explanation.completenessCheck.sumOfAttributions.toFixed(1)}%) ={' '}
              <strong className="text-slate-700">{explanation.completenessCheck.reconstructedProb.toFixed(1)}%</strong>
            </span>
            <span className="font-mono text-[10px]">
              Residual: {explanation.completenessCheck.residual.toFixed(2)}%
            </span>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Top Positive &amp; Negative Token Contributions
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Right pushes confidence toward {explanation.predictedClass}; left pushes toward competing classes.
            </p>
          </div>

          <div className="h-64 w-full">
            {contributionChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={contributionChartData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#1e293b' }} width={86} />
                  <ReferenceLine x={0} stroke="#64748b" />
                  <Tooltip
                    formatter={(val) => [`${Number(val) >= 0 ? '+' : ''}${Number(val).toFixed(1)}%`, `${METHOD_META[activeMethod].short} impact`]}
                    contentStyle={{ fontSize: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}
                  />
                  <Bar dataKey="impact" radius={[0, 4, 4, 0]}>
                    {contributionChartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.tokenType === 'shortcut'
                            ? '#3b82f6'
                            : entry.impact >= 0
                              ? '#e11d48'
                              : '#0d9488'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No significant attributed tokens in the current unmasked text.
              </div>
            )}
          </div>
          <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            All classes compete via Softmax: top competitors below explain why {explanation.runnerUpClass} lost.
          </div>
        </section>
      </div>

      {/* SECTION 06: Class Probability Decomposition + Severity Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Why {explanation.predictedClass} Beat Every Other Class</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Per-class Softmax probabilities split into generalizable disaster signal vs event shortcut logits.
            </p>
          </div>
          <div className="space-y-3">
            {explanation.classBreakdown.map((cls, idx) => (
              <div key={cls.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${idx === 0 ? 'text-blue-700' : 'text-slate-700'}`}>
                      {cls.category}
                    </span>
                    {idx === 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                        WINNER
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600">
                    <span className="text-slate-400 mr-2">
                      sig {cls.signalContribution >= 0 ? '+' : ''}{cls.signalContribution} | sc +{cls.shortcutContribution}
                    </span>
                    <strong className="text-slate-900">{cls.probability.toFixed(1)}%</strong>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      idx === 0 ? 'bg-blue-600' : idx === 1 ? 'bg-indigo-400' : 'bg-slate-300'
                    }`}
                    style={{ width: `${Math.max(1, cls.probability)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Severity / Urgency Decision Trace ({explanation.severityLevel})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{narrative.severityReasonText}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${severityBadgeClass}`}>
              {explanation.severityScore}/100
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {explanation.severityEvidence.map((ev, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-slate-800 mr-2">{ev.token}</span>
                  <span className="text-slate-500">{ev.label}</span>
                </div>
                <span
                  className={`font-mono font-bold shrink-0 ${
                    ev.kind === 'base'
                      ? 'text-slate-500'
                      : ev.delta >= 0
                        ? 'text-rose-600'
                        : 'text-emerald-600'
                  }`}
                >
                  {ev.kind === 'base' ? ev.delta : `${ev.delta >= 0 ? '+' : ''}${ev.delta}`}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 07: Counterfactual "What-If" Explanations */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <GitFork className="w-4 h-4 text-blue-600" />
            <span>Counterfactual &ldquo;What-If&rdquo; Explanations</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            The smallest edits needed to flip the class, remove shortcut cues, or downgrade urgency. Click Apply to test live.
          </p>
        </div>

        {explanation.counterfactuals.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {explanation.counterfactuals.map((cf) => (
              <div
                key={cf.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white border border-slate-200 text-slate-600">
                    {cf.kind.replace('_', ' ')}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900">{cf.title}</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{cf.description}</p>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono pt-1 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      {cf.originalClass} {cf.originalProb.toFixed(0)}% ({cf.originalSeverity})
                    </span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span
                      className={`px-2 py-0.5 rounded font-bold border ${
                        cf.newClass !== cf.originalClass
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'bg-blue-50 border-blue-200 text-blue-800'
                      }`}
                    >
                      {cf.newClass} {cf.newProb.toFixed(0)}% ({cf.newSeverity})
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setMaskedIndices(cf.maskIndices)}
                  className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Apply What-If Mask
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
            No strong counterfactual edits available — restore masked words or enter a longer tweet.
          </div>
        )}
      </section>

      {/* SECTION 08: Multi-Method Agreement */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <span>Multi-Method Agreement (SHAP vs LIME vs IG vs LOO)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            If multiple independent attribution methods rank the same tokens at the top, the explanation is far more trustworthy.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {explanation.methodAgreement.map((pair) => (
            <div
              key={`${pair.methodA}-${pair.methodB}`}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1"
            >
              <div className="text-[10px] font-bold uppercase text-slate-500">
                {METHOD_META[pair.methodA].short} vs {METHOD_META[pair.methodB].short}
              </div>
              <div className="text-lg font-extrabold font-mono text-blue-700">
                τ = {pair.kendallTau.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Top-3 overlap: {pair.top3Overlap}/3</span>
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3 font-bold">Token</th>
                <th className="py-2 pr-3 font-bold">Type</th>
                <th className="py-2 px-3 font-bold text-right">SHAP</th>
                <th className="py-2 px-3 font-bold text-right">LIME</th>
                <th className="py-2 px-3 font-bold text-right">IG</th>
                <th className="py-2 px-3 font-bold text-right">LOO</th>
                <th className="py-2 pl-3 font-bold">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisonRows.map((tok) => (
                <tr key={tok.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">{tok.text}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        tok.tokenType === 'shortcut'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : tok.tokenType === 'non_disaster'
                            ? 'bg-teal-50 text-teal-700 border-teal-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {tok.tokenType === 'non_disaster' ? 'sympathy' : tok.tokenType}
                    </span>
                  </td>
                  {(['shap', 'lime', 'ig', 'loo'] as AttributionMethod[]).map((m) => (
                    <td
                      key={m}
                      className={`py-2.5 px-3 font-mono text-right font-semibold ${
                        tok.scores[m] >= 0 ? 'text-rose-600' : 'text-teal-700'
                      }`}
                    >
                      {tok.scores[m] >= 0 ? '+' : ''}
                      {tok.scores[m].toFixed(1)}%
                    </td>
                  ))}
                  <td className="py-2.5 pl-3 text-slate-600 max-w-xs truncate">{tok.reason}</td>
                </tr>
              ))}
              {comparisonRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No active attributed tokens to compare.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
