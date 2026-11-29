import { GoogleGenAI } from '@google/genai';
import type { FixProposal, Lang } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import { callClaudeStructuredTool, resolveAiProviderKeys } from './claudeFallback';
import { callOllamaStructuredChat, type OllamaConfig } from './ollamaFallback';

const MODEL = 'gemini-3.5-flash-lite';

const LANG_STYLE: Record<Lang, string> = {
  en: 'simple, calm everyday English',
  hi: 'simple everyday Hindi (Devanagari)',
  bn: 'simple everyday Bengali (Bangla)'
};

const PROPOSAL_SCHEMA: Record<string, any> = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['proposalId', 'title', 'reason'],
        properties: {
          proposalId: { type: 'string' },
          title: { type: 'string' },
          reason: { type: 'string' }
        }
      }
    }
  }
};

function numbersInProposal(prop: FixProposal): string[] {
  const nums: string[] = [];
  if (prop.change) {
    if (typeof prop.change.oldValue === 'number') nums.push(String(prop.change.oldValue));
    if (typeof prop.change.newValue === 'number') nums.push(String(prop.change.newValue));
  }
  return nums;
}

/**
 * Optionally turns deterministic fix proposals into warm plain words using free Gemini Flash-Lite.
 * Verifies every numeric change and banned word check; falls back cleanly to template copy on any error.
 */
export async function phraseProposalsWithGemini(
  proposals: FixProposal[],
  lang: Lang,
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfigOpt?: Partial<OllamaConfig> | string | null
): Promise<{ ok: true; usedFallback: boolean; proposals: FixProposal[] }> {
  const { geminiKey, claudeKey, ollamaConfig } = resolveAiProviderKeys(
    apiKey,
    claudeApiKey,
    ollamaConfigOpt
  );
  if (!proposals.length || (!geminiKey && !claudeKey && !ollamaConfig)) {
    return { ok: true, usedFallback: true, proposals };
  }

  const payload = proposals.map((p) => ({
    proposalId: p.proposalId,
    numbersMustKeep: numbersInProposal(p),
    draftTitle: p.title,
    draftReason: p.reason
  }));

  const promptText = `Rewrite each house-plan fix proposal title and reason in ${LANG_STYLE[lang]} for a homeowner.
RULES:
- Keep EVERY number in numbersMustKeep exact with its unit (m or sq m). Do NOT alter measurements or clause citations.
- Keep it to 1–2 short calm sentences.
- NEVER write: approved, safe, compliant, certified, or accurate.
INPUT: ${JSON.stringify(payload)}`;

  const applyValidatedItems = (items: any[]) => {
    const map = new Map<string, { title: string; reason: string }>();
    for (const it of items) {
      if (it && typeof it.proposalId === 'string') {
        map.set(it.proposalId, {
          title: String(it.title || '').trim(),
          reason: String(it.reason || '').trim()
        });
      }
    }

    let keptAny = false;
    const updated = proposals.map((orig) => {
      const alt = map.get(orig.proposalId);
      if (!alt || !alt.title || !alt.reason) return orig;
      if (containsBannedWord(alt.title) || containsBannedWord(alt.reason)) return orig;

      const reqNums = numbersInProposal(orig);
      const combined = `${alt.title} ${alt.reason}`;
      if (reqNums.some((n) => !combined.includes(n))) {
        return orig;
      }

      keptAny = true;
      return { ...orig, title: alt.title, reason: alt.reason };
    });

    return { ok: true as const, usedFallback: !keptAny, proposals: updated };
  };

  if (geminiKey) {
    const client = new GoogleGenAI({ apiKey: geminiKey, apiVersion: 'v1beta' });
    for (const modelName of [MODEL, 'gemini-3.1-flash-lite']) {
      try {
        const interaction = await client.interactions.create(
          {
            model: modelName,
            store: false,
            input: [{ type: 'text', text: promptText }],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: PROPOSAL_SCHEMA
            }
          },
          { timeout_ms: 25_000, retries: { strategy: 'none' } }
        );

        const parsed = JSON.parse((interaction.output_text || '').trim());
        const items = Array.isArray(parsed?.items) ? parsed.items : [];
        return applyValidatedItems(items);
      } catch {
        // try next free fallback model
      }
    }
  }

  if (claudeKey) {
    const claudeRes = await callClaudeStructuredTool<{ items?: any[] }>({
      apiKey: claudeKey,
      tier: 'fast',
      toolName: 'submit_phrased_proposals',
      toolDescription: 'Submit rewritten non-structural fix proposal titles and reasons keeping numbers exact.',
      inputSchema: PROPOSAL_SCHEMA,
      content: [{ type: 'text', text: promptText }]
    });
    if (claudeRes.ok && Array.isArray(claudeRes.data?.items)) {
      return applyValidatedItems(claudeRes.data.items);
    }
  }

  if (ollamaConfig) {
    const ollamaRes = await callOllamaStructuredChat<{ items?: any[] }>({
      config: ollamaConfig,
      tier: 'fast',
      prompt: promptText,
      schema: PROPOSAL_SCHEMA
    });
    if (ollamaRes.ok && Array.isArray(ollamaRes.data?.items)) {
      return applyValidatedItems(ollamaRes.data.items);
    }
  }

  return { ok: true, usedFallback: true, proposals };
}
