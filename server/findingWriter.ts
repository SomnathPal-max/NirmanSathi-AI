import { GoogleGenAI } from '@google/genai';
import type { Finding, Lang } from '../contract/types';
import { containsBannedWord, validateFinding } from '../contract/validators';
import { formatFindingsWithTemplate } from '../rule-engine/findingTemplates';
import { callClaudeStructuredTool, resolveAiProviderKeys } from './claudeFallback';
import { callOllamaStructuredChat, type OllamaConfig } from './ollamaFallback';

export const FINDING_WRITER_MODEL = 'gemini-3.5-flash-lite';

export interface PhraseFindingsResult {
  ok: true;
  usedFallback: boolean;
  modelUsed: string | null;
  fallbackReason: string | null;
  findings: Finding[];
}

const LANG_NAME: Record<Lang, string> = {
  en: 'simple plain English',
  hi: 'simple everyday Hindi (Devanagari script, avoid heavy Sanskrit words)',
  bn: 'simple everyday Bengali (Bangla script, avoid heavy formal words)'
};

const PHRASED_ITEMS_SCHEMA: Record<string, any> = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['findingId', 'plainReason', 'builderQuestion', 'positiveNote'],
        properties: {
          findingId: { type: 'string' },
          plainReason: { type: 'string' },
          builderQuestion: { type: 'string' },
          positiveNote: { type: 'string' }
        }
      }
    }
  }
};

function buildPrompt(findings: Finding[], lang: Lang): string {
  const payload = findings.map((f) => ({
    findingId: f.findingId,
    checkName: f.checkName,
    label: f.label,
    sourceDocument: f.sourceDocument,
    sourceClause: f.sourceClause,
    numbersMustKeepVerbatim: f.numbersUsed.map((m) => `${m.value} ${m.unit}`),
    draftReason: f.plainReason,
    draftQuestion: f.builderQuestion,
    draftPositiveNote: f.positiveNote
  }));

  return [
    `Rewrite these home-plan findings into warm, helpful, short ${LANG_NAME[lang]} for a first-time homeowner.`,
    'STRICT RULES YOU MUST OBEY:',
    '1. Do NOT change, round, or drop ANY number in numbersMustKeepVerbatim — copy every digit cleanly with its unit (m, sq m, %, deg).',
    '2. Keep findings polite and framed as helpful observations/questions, never accusations.',
    '3. Do NOT change the findingId, label, sourceDocument, or sourceClause.',
    '4. NEVER use these words anywhere: approved, safe, compliant, certified, accurate (or Hindi/Bengali equivalents like मंजूर, सुरक्षित, অনুমোদিত, সুরক্ষিত).',
    '5. Keep each plainReason under 2 short sentences and each builderQuestion as 1 polite question.',
    '',
    'Input findings JSON:',
    JSON.stringify(payload)
  ].join('\n');
}

const LOCAL_BANNED_REGEX = /मंजूर|मंज़ूरी|सुरक्षित|प्रमाणित|सटीक|অনুমোদিত|সুরক্ষিত|সঠিকতম/i;

function isSafeAiRewrite(original: Finding, rewritten: Finding): boolean {
  if (LOCAL_BANNED_REGEX.test(rewritten.plainReason)) return false;
  if (LOCAL_BANNED_REGEX.test(rewritten.builderQuestion)) return false;
  if (LOCAL_BANNED_REGEX.test(rewritten.positiveNote)) return false;
  if (
    containsBannedWord(rewritten.plainReason) ||
    containsBannedWord(rewritten.builderQuestion) ||
    containsBannedWord(rewritten.positiveNote)
  ) {
    return false;
  }
  const check = validateFinding(rewritten);
  return check.ok && rewritten.sourceDocument === original.sourceDocument && rewritten.sourceClause === original.sourceClause;
}

/**
 * Uses free Gemini Flash-Lite (`gemini-3.5-flash-lite`) to phrase deterministic check results
 * cleanly in EN/HI/BN, validating every output and falling back deterministically on any failure.
 */
export async function phraseFindingsWithGemini(
  findings: Finding[],
  language: Lang,
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfigOpt?: Partial<OllamaConfig> | string | null
): Promise<PhraseFindingsResult> {
  const safeLanguage: Lang = language === 'hi' || language === 'bn' ? language : 'en';
  const templateFallback = formatFindingsWithTemplate(findings, safeLanguage);

  if (findings.length === 0) {
    return { ok: true, usedFallback: false, modelUsed: null, fallbackReason: null, findings: [] };
  }

  const { geminiKey, claudeKey, ollamaConfig } = resolveAiProviderKeys(
    apiKey,
    claudeApiKey,
    ollamaConfigOpt
  );

  if (!geminiKey && !claudeKey && !ollamaConfig) {
    return {
      ok: true,
      usedFallback: true,
      modelUsed: null,
      fallbackReason: 'GEMINI_NOT_CONFIGURED',
      findings: templateFallback
    };
  }

  const mergeValidatedItems = (
    items: any[],
    modelName: string
  ): PhraseFindingsResult => {
    const byId = new Map<string, any>();
    for (const item of items) {
      if (item && typeof item.findingId === 'string') {
        byId.set(item.findingId, item);
      }
    }

    let fallbackCount = 0;
    const merged: Finding[] = findings.map((orig, idx) => {
      const fb = templateFallback[idx];
      const aiItem = byId.get(orig.findingId);
      if (!aiItem) {
        fallbackCount += 1;
        return fb;
      }
      const candidate: Finding = {
        ...orig,
        plainReason: String(aiItem.plainReason || '').trim() || fb.plainReason,
        builderQuestion: String(aiItem.builderQuestion || '').trim() || fb.builderQuestion,
        positiveNote: String(aiItem.positiveNote || fb.positiveNote || '').trim(),
        language: safeLanguage
      };
      if (!isSafeAiRewrite(orig, candidate)) {
        fallbackCount += 1;
        return fb;
      }
      return candidate;
    });

    const allFallback = fallbackCount === findings.length;
    return {
      ok: true,
      usedFallback: allFallback,
      modelUsed: allFallback ? null : modelName,
      fallbackReason: fallbackCount > 0 ? `${fallbackCount}/${findings.length} used template check` : null,
      findings: merged
    };
  };

  let lastErrMsg = '';
  if (geminiKey) {
    const client = new GoogleGenAI({ apiKey: geminiKey, apiVersion: 'v1beta' });
    const modelsToTry = [FINDING_WRITER_MODEL, 'gemini-3.1-flash-lite'] as const;

    for (const modelName of modelsToTry) {
      try {
        const interaction = await client.interactions.create(
          {
            model: modelName,
            store: false,
            input: buildPrompt(findings, safeLanguage),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: PHRASED_ITEMS_SCHEMA
            }
          },
          {
            timeout_ms: 45_000,
            retries: { strategy: 'none' }
          }
        );

        const rawText = (interaction.output_text || '').trim();
        const parsed = JSON.parse(rawText);
        const items = Array.isArray(parsed?.items) ? parsed.items : [];
        return mergeValidatedItems(items, modelName);
      } catch (err: any) {
        lastErrMsg = String(err?.message || err || '').slice(0, 160);
        console.warn(`[findingWriter] ${modelName} fallback:`, lastErrMsg);
      }
    }
  }

  // Fallback to Anthropic Claude strictly after Gemini fails (or isn't set)
  if (claudeKey) {
    const claudeRes = await callClaudeStructuredTool<{ items?: any[] }>({
      apiKey: claudeKey,
      tier: 'fast',
      toolName: 'submit_phrased_findings',
      toolDescription: 'Submit rewritten homeowner findings in plain EN/HI/BN while keeping all digits, units, and sources verbatim.',
      inputSchema: PHRASED_ITEMS_SCHEMA,
      content: [{ type: 'text', text: buildPrompt(findings, safeLanguage) }]
    });
    if (claudeRes.ok && Array.isArray(claudeRes.data?.items)) {
      return mergeValidatedItems(claudeRes.data.items, claudeRes.modelUsed);
    }
    if (!claudeRes.ok) {
      lastErrMsg = claudeRes.message;
    }
  }

  // 3rd fallback: Free local/self-hosted Ollama via OLLAMA_BASE_URL (or OLLAMA_USE_LOCAL=true)
  if (ollamaConfig) {
    const ollamaRes = await callOllamaStructuredChat<{ items?: any[] }>({
      config: ollamaConfig,
      tier: 'fast',
      prompt: buildPrompt(findings, safeLanguage),
      schema: PHRASED_ITEMS_SCHEMA
    });
    if (ollamaRes.ok && Array.isArray(ollamaRes.data?.items)) {
      return mergeValidatedItems(ollamaRes.data.items, ollamaRes.modelUsed);
    }
    if (!ollamaRes.ok) {
      lastErrMsg = ollamaRes.message;
    }
  }

  return {
    ok: true,
    usedFallback: true,
    modelUsed: null,
    fallbackReason: lastErrMsg || 'AI_UNAVAILABLE',
    findings: templateFallback
  };
}
