/**
 * AI Service — DeepSeek-first (OpenAI fallback), reused from the getkitso
 * scaffold and adapted for Stokvelsaka. Used for:
 *   • forecastInsights() — predict the club's future from a JSON payload of
 *     contributions, withdrawals and penalties (tolerant of missing values)
 *   • summarizeMinutes() — condense meeting minutes
 *
 * Configure with: VITE_AI_PROVIDER, VITE_DEEPSEEK_API_KEY, VITE_OPENAI_API_KEY.
 * If no key is set, callers fall back to the deterministic forecast.
 */
import type { ForecastPayload } from '../lib/forecast';

const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

type Msg = { role: 'system' | 'user'; content: string };

function provider(): 'deepseek' | 'openai' | null {
  const explicit = (import.meta.env.VITE_AI_PROVIDER || '').toLowerCase().trim();
  if (explicit === 'deepseek' && import.meta.env.VITE_DEEPSEEK_API_KEY) return 'deepseek';
  if (explicit === 'openai' && import.meta.env.VITE_OPENAI_API_KEY) return 'openai';
  if (import.meta.env.VITE_DEEPSEEK_API_KEY) return 'deepseek';
  if (import.meta.env.VITE_OPENAI_API_KEY) return 'openai';
  return null;
}

export function isAIConfigured(): boolean {
  return provider() !== null;
}

async function callAI(messages: Msg[], json = false): Promise<string> {
  const p = provider();
  if (!p) throw new Error('No AI provider configured');

  if (p === 'deepseek') {
    const res = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages,
        temperature: 0.4,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!res.ok) throw new Error(`DeepSeek error: ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? '';
  }

  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${import.meta.env.VITE_OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      temperature: 0.4,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// ── Forecast insights ──────────────────────────────────────────
export interface AIForecast {
  outlook: string;            // 2–3 sentence narrative prediction
  predicted_balance_note: string;
  risks: string[];
  recommendations: string[];
  confidence: 'low' | 'medium' | 'high';
}

const FORECAST_SYSTEM =
  `You are a pragmatic financial analyst for a South African stokvel (a community savings club). ` +
  `You receive a JSON payload describing the club's contributions, withdrawals and penalties. ` +
  `Some values may be missing, zero, or sparse — in that case reason qualitatively and say so, ` +
  `do not invent precise numbers. Predict the club's financial future over the next 3–6 months ` +
  `and give meaningful, practical guidance a treasurer can act on. Amounts are in the club's currency. ` +
  `Respond ONLY with JSON of shape: ` +
  `{"outlook": string, "predicted_balance_note": string, "risks": string[], "recommendations": string[], "confidence": "low"|"medium"|"high"}.`;

export async function forecastInsights(payload: ForecastPayload): Promise<AIForecast> {
  const content = await callAI(
    [
      { role: 'system', content: FORECAST_SYSTEM },
      { role: 'user', content: `Club data payload:\n${JSON.stringify(payload, null, 2)}` },
    ],
    true
  );
  try {
    const parsed = JSON.parse(content);
    return {
      outlook: parsed.outlook ?? '',
      predicted_balance_note: parsed.predicted_balance_note ?? '',
      risks: Array.isArray(parsed.risks) ? parsed.risks : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      confidence: parsed.confidence ?? 'low',
    };
  } catch {
    return { outlook: content.slice(0, 600), predicted_balance_note: '', risks: [], recommendations: [], confidence: 'low' };
  }
}

// ── Meeting minutes: structure & summarize ─────────────────────
export type SummaryStyle = 'concise' | 'detailed';

const STYLE_PROMPT: Record<SummaryStyle, string> = {
  concise:
    'Produce a SHORT structured summary with these headings, each on its own line: ' +
    '"Themes:", "Decisions:", "Action items:" (with owners if mentioned), "Next steps:". ' +
    'Keep it tight — a few bullets per section, one bullet per line starting with "•".',
  detailed:
    'Produce a DETAILED structured summary with these headings, each on its own line: ' +
    '"Overview:", "Key themes:", "Discussion:", "Decisions:", "Action items:" (with owners and dates if mentioned), ' +
    '"Risks/Concerns:", "Next steps:". Use bullets ("•") under each heading and capture nuance.',
};

/**
 * Structure and summarize meeting minutes.
 * - style: 'concise' or 'detailed'
 * - preserves the original voice/tone (does not rewrite into corporate-speak)
 */
export async function summarizeMinutes(
  minutes: string,
  style: SummaryStyle = 'concise'
): Promise<string> {
  const content = await callAI([
    {
      role: 'system',
      content:
        'You structure and summarize South African stokvel meeting minutes. ' +
        'Preserve the original voice and tone of the minutes — do not formalize, translate, ' +
        'or invent content. Only organize what is actually there. ' +
        STYLE_PROMPT[style],
    },
    { role: 'user', content: minutes.slice(0, 8000) },
  ]);
  return content.trim();
}
