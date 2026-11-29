import { GoogleGenAI } from '@google/genai';
import type { AirQualityHint, Lang, ResolvedLocation, SitePhotoRecord } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import {
  callClaudeStructuredTool,
  normalizeClaudeMediaType,
  resolveAiProviderKeys
} from './claudeFallback';
import { callOllamaStructuredChat, type OllamaConfig } from './ollamaFallback';

export type GeocodeResult =
  | { ok: true; results: ResolvedLocation[] }
  | { ok: false; message: string };

export type AirQualityLookupResult =
  | { ok: true; airHint: AirQualityHint }
  | { ok: false; message: string };

async function fetchGeocodeHits(queryText: string): Promise<ResolvedLocation[] | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(queryText)}&count=5&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(22_000) });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    results?: Array<{
      latitude?: number;
      longitude?: number;
      name?: string;
      admin1?: string;
      country?: string;
    }>;
  };
  const items = Array.isArray(data?.results) ? data.results : [];
  return items
    .filter((item) => typeof item.latitude === 'number' && typeof item.longitude === 'number')
    .map((item) => ({
      lat: Math.round(item.latitude! * 10000) / 10000,
      lng: Math.round(item.longitude! * 10000) / 10000,
      placeName: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
      source: 'geocoding'
    }));
}

/** Searches place names cleanly via Open-Meteo's free Geocoding API (non-commercial), falling back to city token when a locality prefix returns empty. */
export async function geocodeLocationOpenMeteo(query: string): Promise<GeocodeResult> {
  const q = query.trim();
  if (q.length < 2) {
    return { ok: false, message: 'Enter at least 2 letters to look up a place.' };
  }
  try {
    const primary = await fetchGeocodeHits(q);
    if (primary === null) {
      return { ok: false, message: 'Place lookup unavailable right now.' };
    }
    if (primary.length > 0) {
      return { ok: true, results: primary };
    }

    // Build fallback candidates (e.g. "Behala, Kolkata" -> "Kolkata" or "Behala")
    const commaParts = q.split(',').map((s) => s.trim()).filter((s) => s.length >= 2);
    const spaceTokens = q.split(/[\s,]+/).map((s) => s.trim()).filter((s) => s.length >= 3);
    const candidates = Array.from(
      new Set([
        ...(commaParts.length > 1 ? [commaParts[commaParts.length - 1], commaParts[0]] : []),
        ...(spaceTokens.length > 1 ? [spaceTokens[spaceTokens.length - 1], spaceTokens[0]] : [])
      ])
    ).filter((c) => c.toLowerCase() !== q.toLowerCase());

    for (const alt of candidates.slice(0, 3)) {
      const hits = await fetchGeocodeHits(alt);
      if (hits && hits.length > 0) {
        return { ok: true, results: hits };
      }
    }

    return { ok: true, results: [] };
  } catch {
    return { ok: false, message: 'Place lookup unavailable right now.' };
  }
}

/** Fetches regional air quality hint from Open-Meteo (non-commercial; cached <= 1/project/day). */
export async function fetchAirQualityOpenMeteo(
  lat: number,
  lng: number
): Promise<AirQualityLookupResult> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { ok: false, message: 'Invalid coordinates for air quality hint.' };
  }
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lng))}&current=pm2_5,pm10,european_aqi,us_aqi&timezone=auto`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(22_000) });
    if (!res.ok) {
      return { ok: false, message: 'Air hint unavailable right now.' };
    }
    const data = (await res.json()) as {
      current?: {
        pm2_5?: number;
        pm10?: number;
        european_aqi?: number;
        us_aqi?: number;
      };
    };
    const cur = data?.current;
    if (!cur) {
      return { ok: false, message: 'Air hint unavailable right now.' };
    }
    return {
      ok: true,
      airHint: {
        pm2_5: typeof cur.pm2_5 === 'number' ? Math.round(cur.pm2_5 * 10) / 10 : null,
        pm10: typeof cur.pm10 === 'number' ? Math.round(cur.pm10 * 10) / 10 : null,
        europeanAqi: typeof cur.european_aqi === 'number' ? Math.round(cur.european_aqi) : null,
        usAqi: typeof cur.us_aqi === 'number' ? Math.round(cur.us_aqi) : null,
        fetchedAt: new Date().toISOString(),
        creditUrl: 'https://open-meteo.com/',
        disclaimer: 'Regional hint, not a reading at your plot.'
      }
    };
  } catch {
    return { ok: false, message: 'Air hint unavailable right now.' };
  }
}

const HINTS_SCHEMA: Record<string, any> = {
  type: 'object',
  additionalProperties: false,
  required: ['hints'],
  properties: {
    hints: {
      type: 'array',
      items: { type: 'string' }
    }
  }
};

/** Uses free Gemini Flash-Lite to summarize visual observations from plot photos as plain hints (never measurements). */
export async function analyzeSitePhotosWithGemini(
  photos: SitePhotoRecord[],
  language: Lang,
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfigOpt?: Partial<OllamaConfig> | string | null
): Promise<{ ok: true; hints: string[]; usedAi: boolean }> {
  const { geminiKey, claudeKey, ollamaConfig } = resolveAiProviderKeys(
    apiKey,
    claudeApiKey,
    ollamaConfigOpt
  );

  if (!photos.length || (!geminiKey && !claudeKey && !ollamaConfig)) {
    return { ok: true, hints: [], usedAi: false };
  }

  const parsedImages: Array<{ slot: string; mimeType: string; base64Data: string }> = [];
  for (const photo of photos.slice(0, 8)) {
    const match = String(photo.dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) continue;
    parsedImages.push({ slot: photo.slot, mimeType: match[1], base64Data: match[2] });
  }

  if (parsedImages.length === 0) {
    return { ok: true, hints: [], usedAi: false };
  }

  const langPrompt =
    language === 'hi' ? 'Hindi' : language === 'bn' ? 'Bengali' : 'plain English';
  const promptText = `Inspect these plot site-study photos carefully and output 2 to 4 concise practical hints for a homeowner in ${langPrompt}.
RULES:
- NEVER state numeric distances or pretend to measure lengths/setbacks/heights from photos.
- Focus only on visible shading, tall neighbouring buildings, road traffic/narrowness, standing water/dampness stains, overhead wires, or tree cover.
- Word hints conservatively as visual observations ("From your photos and answers: ...").
- NEVER use words: approved, safe, compliant, certified, accurate.`;

  const filterSafeHints = (rawHints: unknown[]) =>
    rawHints
      .map((h) => String(h).trim())
      .filter((h) => h.length > 4 && !containsBannedWord(h))
      .slice(0, 6);

  if (geminiKey) {
    const imageInputs = parsedImages.flatMap((p) => [
      { type: 'text' as const, text: `Photo slot: ${p.slot}` },
      { type: 'image' as const, data: p.base64Data, mime_type: p.mimeType }
    ]);
    const client = new GoogleGenAI({ apiKey: geminiKey, apiVersion: 'v1beta' });
    for (const modelName of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
      try {
        const interaction = await client.interactions.create(
          {
            model: modelName,
            store: false,
            input: [{ type: 'text', text: promptText }, ...imageInputs],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: HINTS_SCHEMA
            }
          },
          { timeout_ms: 30_000, retries: { strategy: 'none' } }
        );

        const parsed = JSON.parse((interaction.output_text || '').trim());
        const safeHints = filterSafeHints(Array.isArray(parsed?.hints) ? parsed.hints : []);
        return { ok: true, hints: safeHints, usedAi: safeHints.length > 0 };
      } catch {
        // try next free fallback model
      }
    }
  }

  if (claudeKey) {
    const claudeBlocks = parsedImages.flatMap((p) => [
      { type: 'text' as const, text: `Photo slot: ${p.slot}` },
      {
        type: 'image' as const,
        source: {
          type: 'base64' as const,
          media_type: normalizeClaudeMediaType(p.mimeType),
          data: p.base64Data
        }
      }
    ]);
    const claudeRes = await callClaudeStructuredTool<{ hints?: string[] }>({
      apiKey: claudeKey,
      tier: 'fast',
      toolName: 'submit_site_photo_hints',
      toolDescription: 'Submit conservative visual site observations from plot photos without inventing distances.',
      inputSchema: HINTS_SCHEMA,
      content: [{ type: 'text', text: promptText }, ...claudeBlocks]
    });
    if (claudeRes.ok) {
      const safeHints = filterSafeHints(
        Array.isArray(claudeRes.data?.hints) ? claudeRes.data.hints : []
      );
      return { ok: true, hints: safeHints, usedAi: safeHints.length > 0 };
    }
  }

  if (ollamaConfig) {
    const slotOrderNote = parsedImages.map((p, idx) => `Image ${idx + 1}: ${p.slot}`).join(', ');
    const ollamaRes = await callOllamaStructuredChat<{ hints?: string[] }>({
      config: ollamaConfig,
      tier: 'fast',
      prompt: `${promptText}\nPhoto order: ${slotOrderNote}`,
      images: parsedImages.map((p) => p.base64Data),
      schema: HINTS_SCHEMA
    });
    if (ollamaRes.ok) {
      const safeHints = filterSafeHints(
        Array.isArray(ollamaRes.data?.hints) ? ollamaRes.data.hints : []
      );
      return { ok: true, hints: safeHints, usedAi: safeHints.length > 0 };
    }
  }

  return { ok: true, hints: [], usedAi: false };
}
