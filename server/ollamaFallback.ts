export const DEFAULT_LOCAL_OLLAMA_BASE_URL = 'http://127.0.0.1:11434';

// Best free local open-weight models for vision plan reading and fast local text phrasing.
export const OLLAMA_PLAN_MODELS = [
  'qwen3-vl:8b',
  'gemma4:e4b',
  'qwen2.5vl:7b',
  'llama3.2-vision'
] as const;

export const OLLAMA_FAST_MODELS = [
  'gemma4:e4b',
  'qwen3-vl:8b',
  'qwen2.5vl:7b',
  'llama3.2'
] as const;

export interface OllamaConfig {
  baseUrl: string;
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

/**
 * Resolves a free local or self-hosted Ollama endpoint (never paid Ollama Cloud).
 * Active when OLLAMA_BASE_URL / OLLAMA_HOST is set (or OLLAMA_USE_LOCAL=true).
 */
export function resolveOllamaConfig(
  explicit?: Partial<OllamaConfig> | string | null
): OllamaConfig | null {
  if (explicit === null) return null;

  if (typeof explicit === 'string') {
    const trimmed = explicit.trim();
    if (!trimmed) return null;
    if (trimmed === 'local') {
      return { baseUrl: DEFAULT_LOCAL_OLLAMA_BASE_URL };
    }
    return { baseUrl: trimmed.replace(/\/+$/, '') };
  }

  const rawBaseUrl =
    explicit?.baseUrl !== undefined
      ? explicit.baseUrl
      : process.env.OLLAMA_BASE_URL ||
        process.env.OLLAMA_HOST ||
        (process.env.OLLAMA_USE_LOCAL === 'true' ? DEFAULT_LOCAL_OLLAMA_BASE_URL : '');

  const baseUrl = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return null;
  }
  return { baseUrl };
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
  payload: Record<string, any>,
  timeoutMs: number,
  doFetch: typeof fetch
): Promise<{ ok: boolean; status: number; body: any }> {
  const res = await doFetch(chatUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs)
  });

  const body: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

/**
 * Last-resort fallback calling a free local or self-hosted Ollama instance (`/api/chat`)
 * after both Gemini and Claude fail or are unavailable.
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
      message: 'Local Ollama endpoint is not configured.'
    };
  }

  const doFetch = req.fetchImpl || fetch;
  const chatUrl = buildOllamaChatUrl(config.baseUrl);
  const timeoutMs = req.timeoutMs ?? (req.tier === 'plan' ? 90_000 : 30_000);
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
    message: 'Local Ollama request failed.'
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
        {
          model,
          stream: false,
          messages: [userMessage],
          format: req.schema
        },
        timeoutMs,
        doFetch
      );

      // Fallback cleanly to format: "json" if a local model rejects full schema grammar.
      if (!attempt.ok && attempt.status === 400) {
        const errText = String(attempt.body?.error || attempt.body?.message || '').toLowerCase();
        if (errText.includes('format') || errText.includes('schema') || errText.includes('structured')) {
          attempt = await postOllamaChat(
            chatUrl,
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
