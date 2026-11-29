import { GoogleGenAI } from '@google/genai';
import type { FixProposal, Lang } from '../contract/types';
import { containsBannedWord } from '../contract/validators';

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
  apiKey: string | undefined = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
): Promise<{ ok: true; usedFallback: boolean; proposals: FixProposal[] }> {
  if (!proposals.length || !apiKey?.trim()) {
    return { ok: true, usedFallback: true, proposals };
  }

  const payload = proposals.map((p) => ({
    proposalId: p.proposalId,
    numbersMustKeep: numbersInProposal(p),
    draftTitle: p.title,
    draftReason: p.reason
  }));

  const client = new GoogleGenAI({ apiKey: apiKey.trim(), apiVersion: 'v1beta' });
  for (const modelName of [MODEL, 'gemini-3.1-flash-lite']) {
    try {
      const interaction = await client.interactions.create(
        {
          model: modelName,
          store: false,
          input: [
            {
              type: 'text',
              text: `Rewrite each house-plan fix proposal title and reason in ${LANG_STYLE[lang]} for a homeowner.
RULES:
- Keep EVERY number in numbersMustKeep exact with its unit (m or sq m). Do NOT alter measurements or clause citations.
- Keep it to 1–2 short calm sentences.
- NEVER write: approved, safe, compliant, certified, or accurate.
INPUT: ${JSON.stringify(payload)}`
            }
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PROPOSAL_SCHEMA
          }
        },
        { timeout_ms: 25_000, retries: { strategy: 'none' } }
      );

      const parsed = JSON.parse((interaction.output_text || '').trim());
      const map = new Map<string, { title: string; reason: string }>();
      if (Array.isArray(parsed?.items)) {
        for (const it of parsed.items) {
          if (it && typeof it.proposalId === 'string') {
            map.set(it.proposalId, {
              title: String(it.title || '').trim(),
              reason: String(it.reason || '').trim()
            });
          }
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

      return { ok: true, usedFallback: !keptAny, proposals: updated };
    } catch {
      // try next free fallback model
    }
  }
  return { ok: true, usedFallback: true, proposals };
}
