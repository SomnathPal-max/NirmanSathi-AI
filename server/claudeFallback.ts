import { PLAN_DATA_JSON_SCHEMA } from './planReader';
import { resolveOllamaConfig, type OllamaConfig } from './ollamaFallback';

export const CLAUDE_PLAN_MODELS = [
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'claude-sonnet-4-5',
  'claude-haiku-4-5'
] as const;

export const CLAUDE_FAST_MODELS = [
  'claude-haiku-5-5',
  'claude-haiku-4-5',
  'claude-sonnet-5-5'
] as const;

export type ClaudeMediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

export type ClaudeContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: {
        type: 'base64';
        media_type: ClaudeMediaType;
        data: string;
      };
    };

export interface ClaudeStructuredRequest {
  apiKey?: string;
  tier: 'plan' | 'fast';
  toolName: string;
  toolDescription: string;
  inputSchema: Record<string, any>;
  content: ClaudeContentBlock[];
  maxTokens?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export type ClaudeStructuredResult<T = Record<string, any>> =
  | { ok: true; modelUsed: string; data: T }
  | {
      ok: false;
      errorCode: 'CLAUDE_NOT_CONFIGURED' | 'CLAUDE_BUSY' | 'CLAUDE_CREDIT_EMPTY' | 'CLAUDE_ERROR';
      statusCode: number;
      message: string;
    };

export function resolveAnthropicApiKey(
  explicitKey: string | undefined = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY
): string | null {
  const trimmed = String(explicitKey || '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveAiProviderKeys(
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfig?: Partial<OllamaConfig> | string | null
): { geminiKey: string; claudeKey: string | null; ollamaConfig: OllamaConfig | null } {
  const geminiKey =
    apiKey !== undefined
      ? String(apiKey).trim()
      : String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  // Passing apiKey === '' with omitted fallback arguments explicitly disables env fallbacks in tests.
  const disableEnvFallbacks = apiKey === '' && claudeApiKey === undefined && ollamaConfig === undefined;
  const claudeKey = disableEnvFallbacks ? null : resolveAnthropicApiKey(claudeApiKey);
  const resolvedOllama =
    disableEnvFallbacks || (apiKey === '' && claudeApiKey !== undefined && ollamaConfig === undefined)
      ? null
      : resolveOllamaConfig(ollamaConfig);
  return { geminiKey, claudeKey, ollamaConfig: resolvedOllama };
}

export function normalizeClaudeMediaType(mimeType: string): ClaudeMediaType {
  const lower = mimeType.toLowerCase();
  if (lower === 'image/png') return 'image/png';
  if (lower === 'image/webp') return 'image/webp';
  if (lower === 'image/gif') return 'image/gif';
  return 'image/jpeg';
}

/**
 * Anthropic tool input_schema requires standard JSON Schema draft ("type": "object", etc.);
 * strips OpenAI/Gemini null-array nullable unions like `["number", "null"]` cleanly if present
 * or preserves clean JSON schema objects. We convert any `type: ['X', 'null']` array cleanly into `anyOf`.
 */
export function toAnthropicCompatibleSchema(schema: Record<string, any>): Record<string, any> {
  if (!schema || typeof schema !== 'object') return schema;
  if (Array.isArray(schema)) {
    return schema.map((item) => toAnthropicCompatibleSchema(item)) as any;
  }
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'type' && Array.isArray(v)) {
      const nonNull = v.filter((t) => t !== 'null');
      if (v.includes('null') && nonNull.length > 0) {
        out.anyOf = [...nonNull.map((t) => ({ type: t })), { type: 'null' }];
      } else {
        out.type = nonNull[0] || 'string';
      }
    } else if (v && typeof v === 'object') {
      out[k] = toAnthropicCompatibleSchema(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Calls Anthropic Messages API strictly with forced structured tool output (`tool_choice`).
 * Intended ONLY as a fallback after free Gemini models fail so Owner credit is conserved.
 */
export async function callClaudeStructuredTool<T = Record<string, any>>(
  req: ClaudeStructuredRequest
): Promise<ClaudeStructuredResult<T>> {
  const apiKey = resolveAnthropicApiKey(req.apiKey);
  if (!apiKey) {
    return {
      ok: false,
      errorCode: 'CLAUDE_NOT_CONFIGURED',
      statusCode: 503,
      message: 'Anthropic backup API key is not configured.'
    };
  }

  const doFetch = req.fetchImpl || fetch;
  const customOverride =
    req.tier === 'plan'
      ? (process.env.ANTHROPIC_PLAN_MODEL || '').trim()
      : (process.env.ANTHROPIC_FAST_MODEL || '').trim();

  const models = Array.from(
    new Set([
      ...(customOverride ? [customOverride] : []),
      ...(req.tier === 'plan' ? CLAUDE_PLAN_MODELS : CLAUDE_FAST_MODELS)
    ])
  );

  const compatibleSchema = toAnthropicCompatibleSchema(req.inputSchema);
  let lastError: ClaudeStructuredResult<T> = {
    ok: false,
    errorCode: 'CLAUDE_ERROR',
    statusCode: 502,
    message: 'Anthropic backup request failed.'
  };

  for (const model of models) {
    try {
      const res = await doFetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model,
          max_tokens: req.maxTokens ?? (req.tier === 'plan' ? 4096 : 2048),
          messages: [{ role: 'user', content: req.content }],
          tools: [
            {
              name: req.toolName,
              description: req.toolDescription,
              input_schema: compatibleSchema
            }
          ],
          tool_choice: { type: 'tool', name: req.toolName }
        }),
        signal: AbortSignal.timeout(req.timeoutMs ?? (req.tier === 'plan' ? 60_000 : 25_000))
      });

      const body: any = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = String(body?.error?.message || `HTTP ${res.status}`);
        const errType = String(body?.error?.type || '').toLowerCase();
        console.error(`[claudeFallback] ${model} failed status=${res.status}:`, errMsg.slice(0, 220));

        if (res.status === 404 || errType.includes('not_found') || errMsg.toLowerCase().includes('model')) {
          lastError = {
            ok: false,
            errorCode: 'CLAUDE_ERROR',
            statusCode: 502,
            message: errMsg.slice(0, 200)
          };
          continue;
        }
        if (errMsg.toLowerCase().includes('credit') || errMsg.toLowerCase().includes('balance')) {
          return {
            ok: false,
            errorCode: 'CLAUDE_CREDIT_EMPTY',
            statusCode: 402,
            message: 'Backup AI credit balance is low or exhausted.'
          };
        }
        if (res.status === 429 || res.status === 529 || res.status === 503) {
          lastError = {
            ok: false,
            errorCode: 'CLAUDE_BUSY',
            statusCode: 429,
            message: 'The backup AI helper is busy. Try again shortly.'
          };
          continue;
        }
        return {
          ok: false,
          errorCode: 'CLAUDE_ERROR',
          statusCode: res.status || 502,
          message: errMsg.slice(0, 200)
        };
      }

      const contentBlocks: any[] = Array.isArray(body?.content) ? body.content : [];
      const toolBlock = contentBlocks.find(
        (b) => b && b.type === 'tool_use' && b.name === req.toolName && b.input && typeof b.input === 'object'
      );

      if (!toolBlock?.input) {
        lastError = {
          ok: false,
          errorCode: 'CLAUDE_ERROR',
          statusCode: 422,
          message: 'Backup AI did not return structured JSON output.'
        };
        continue;
      }

      return { ok: true, modelUsed: model, data: toolBlock.input as T };
    } catch (err: any) {
      const msg = String(err?.message || err || '').slice(0, 200);
      console.error(`[claudeFallback] ${model} exception:`, msg);
      lastError = {
        ok: false,
        errorCode: 'CLAUDE_BUSY',
        statusCode: 502,
        message: msg
      };
    }
  }

  return lastError;
}

export function getClaudePlanJsonSchema(): Record<string, any> {
  return toAnthropicCompatibleSchema(PLAN_DATA_JSON_SCHEMA);
}
