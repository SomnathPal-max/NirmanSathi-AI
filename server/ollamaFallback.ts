export const OLLAMA_CLOUD_BASE_URL = 'https://ollama.com';

// Qwen3-VL 235B (strongest spatial/OCR vision) + Gemma 4 31B/32B (strongest multilingual multimodal fallback).
export const OLLAMA_PLAN_MODELS = [
  'qwen3-vl:235b',
  'gemma4:31b',
  'qwen3-vl:32b',
  'qwen3-vl:235b-cloud',
  'gemma4:31b-cloud'
] as const;

export const OLLAMA_FAST_MODELS = [
  'gemma4:31b',
  'gemma4:26b',
  'qwen3-vl:32b',
  'gemma4:31b-cloud'
] as const;

export interface OllamaConfig {
  baseUrl: string;
  apiKey: string | null;
}

export interface OllamaStructuredRequest {
  config?: OllamaConfig | null;
  tier: 'plan' | 'fast';
  prompt: string;
  schema: Record<string, any>;
  images?: string[];
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export type OllamaStructuredResult<T = Record<string, any>> =
  | { ok: true; modelUsed: string; data: T }
  | {
      ok: false;
      errorCode: 'OLLAMA_NOT_CONFIGURED' | 'OLLAMA_BUSY' | 'OLLAMA_ERROR';
      statusCode: number;
      message: string;
    };

export function resolveOllamaConfig(
  explicit?: Partial<OllamaConfig> | string | null
): OllamaConfig | null {
  if (explicit === null) return null;

  if (typeof explicit === 'string') {
    const trimmed = explicit.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) {
      return { baseUrl: trimmed.replace(/\/+$/, ''), apiKey: null };
    }
    return { baseUrl: OLLAMA_CLOUD_BASE_URL, apiKey: trimmed };
  }

  const rawBaseUrl =
    explicit?.baseUrl !== undefined
      ? explicit.baseUrl
      : process.env.OLLAMA_BASE_URL || process.env.OLLAMA_HOST || '';
  const rawApiKey =
    explicit?.apiKey !== undefined
      ? explicit.apiKey
      : process.env.OLLAMA_API_KEY || '';

  const baseUrl = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  const apiKey = String(rawApiKey || '').trim() || null;

  if (baseUrl) {
    return { baseUrl, apiKey };
  }
  if (apiKey) {
    // Render-first cloud default when OLLAMA_API_KEY is configured without a custom OLLAMA_BASE_URL.
    return { baseUrl: OLLAMA_CLOUD_BASE_URL, apiKey };
  }
  return null;
}

export function buildOllamaChatUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (clean.endsWith('/api')) {
    return `${clean}/chat`;
  }
  return `${clean}/api/chat`;
}

export function extractJsonObjectFromText(rawText: string): Record<string, any> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const tryParse = (candidate: string): Record<string, any> | null => {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, any>;
      }
    } catch {
      // fall through to fenced/brace extraction
    }
    return null;
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    const fromFence = tryParse(fenceMatch[1].trim());
    if (fromFence) return fromFence;
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return tryParse(trimmed.slice(firstBrace, lastBrace + 1));
  }
  return null;
}

async function postOllamaChat(
  chatUrl: string,
  config: OllamaConfig,
  payload: Record<string, any>,
  timeoutMs: number,
  doFetch: typeof fetch
): Promise<{ ok: boolean; status: number; body: any }> {
  const headers: Record<string, string> = {
    'content-type': 'application/json'
  };
  if (config.apiKey) {
    headers.authorization = `Bearer ${config.apiKey}`;
  }

  const res = await doFetch(chatUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs)
  });

  const body: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

/**
 * Last-resort fallback calling Ollama Cloud (`/api/chat` on https://ollama.com) or a custom
 * self-hosted/local OLLAMA_BASE_URL after both free Gemini and Anthropic Claude fail.
 */
export async function callOllamaStructuredChat<T = Record<string, any>>(
  req: OllamaStructuredRequest
): Promise<OllamaStructuredResult<T>> {
  const config = req.config !== undefined ? req.config : resolveOllamaConfig();
  if (!config) {
    return {
      ok: false,
      errorCode: 'OLLAMA_NOT_CONFIGURED',
      statusCode: 503,
      message: 'Ollama backup is not configured.'
    };
  }

  const doFetch = req.fetchImpl || fetch;
  const chatUrl = buildOllamaChatUrl(config.baseUrl);
  const timeoutMs = req.timeoutMs ?? (req.tier === 'plan' ? 60_000 : 25_000);
  const customOverride =
    req.tier === 'plan'
      ? (process.env.OLLAMA_PLAN_MODEL || '').trim()
      : (process.env.OLLAMA_FAST_MODEL || '').trim();

  const models = Array.from(
    new Set([
      ...(customOverride ? [customOverride] : []),
      ...(req.tier === 'plan' ? OLLAMA_PLAN_MODELS : OLLAMA_FAST_MODELS)
    ])
  );

  let lastError: OllamaStructuredResult<T> = {
    ok: false,
    errorCode: 'OLLAMA_ERROR',
    statusCode: 502,
    message: 'Ollama backup request failed.'
  };

  const schemaPromptSuffix = `\n\nReturn ONLY a valid JSON object matching this JSON schema:\n${JSON.stringify(req.schema)}`;

  for (const model of models) {
    try {
      const userMessage: Record<string, any> = {
        role: 'user',
        content: req.prompt
      };
      if (req.images && req.images.length > 0) {
        userMessage.images = req.images;
      }

      let attempt = await postOllamaChat(
        chatUrl,
        config,
        {
          model,
          stream: false,
          messages: [userMessage],
          format: req.schema
        },
        timeoutMs,
        doFetch
      );

      // Some cloud/model gateways accept format: "json" when JSON-schema format rejects with HTTP 400.
      if (!attempt.ok && attempt.status === 400) {
        const errText = String(attempt.body?.error || attempt.body?.message || '').toLowerCase();
        if (errText.includes('format') || errText.includes('schema') || errText.includes('structured')) {
          attempt = await postOllamaChat(
            chatUrl,
            config,
            {
              model,
              stream: false,
              messages: [{ ...userMessage, content: `${req.prompt}${schemaPromptSuffix}` }],
              format: 'json'
            },
            timeoutMs,
            doFetch
          );
        }
      }

      if (!attempt.ok) {
        const errMsg = String(attempt.body?.error || attempt.body?.message || `HTTP ${attempt.status}`);
        const errLower = errMsg.toLowerCase();
        console.error(`[ollamaFallback] ${model} failed status=${attempt.status}:`, errMsg.slice(0, 220));

        if (attempt.status === 401 || attempt.status === 403) {
          return {
            ok: false,
            errorCode: 'OLLAMA_NOT_CONFIGURED',
            statusCode: attempt.status,
            message: 'Ollama API key was rejected.'
          };
        }
        if (attempt.status === 404 || errLower.includes('not found') || errLower.includes('pull')) {
          lastError = {
            ok: false,
            errorCode: 'OLLAMA_ERROR',
            statusCode: 502,
            message: errMsg.slice(0, 200)
          };
          continue;
        }
        if (attempt.status === 429 || attempt.status === 503 || attempt.status === 502) {
          lastError = {
            ok: false,
            errorCode: 'OLLAMA_BUSY',
            statusCode: 429,
            message: 'The backup AI helper is busy. Try again shortly.'
          };
          continue;
        }
        lastError = {
          ok: false,
          errorCode: 'OLLAMA_ERROR',
          statusCode: attempt.status || 502,
          message: errMsg.slice(0, 200)
        };
        continue;
      }

      const rawContent = String(attempt.body?.message?.content ?? attempt.body?.response ?? '');
      const parsed = extractJsonObjectFromText(rawContent);
      if (!parsed) {
        lastError = {
          ok: false,
          errorCode: 'OLLAMA_ERROR',
          statusCode: 422,
          message: 'Ollama did not return valid structured JSON output.'
        };
        continue;
      }

      return { ok: true, modelUsed: model, data: parsed as T };
    } catch (err: any) {
      const msg = String(err?.message || err || '').slice(0, 200);
      console.error(`[ollamaFallback] ${model} exception:`, msg);
      lastError = {
        ok: false,
        errorCode: 'OLLAMA_BUSY',
        statusCode: 502,
        message: msg
      };
    }
  }

  return lastError;
}
