import { GoogleGenAI } from '@google/genai';
import type { AirQualityHint, Lang, ResolvedLocation, SitePhotoRecord } from '../contract/types';
import { containsBannedWord } from '../contract/validators';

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
  apiKey: string | undefined = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
): Promise<{ ok: true; hints: string[]; usedAi: boolean }> {
  if (!photos.length || !apiKey?.trim()) {
    return { ok: true, hints: [], usedAi: false };
  }

  const imageInputs: any[] = [];
  for (const photo of photos.slice(0, 8)) {
    const match = String(photo.dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) continue;
    imageInputs.push({ type: 'text', text: `Photo slot: ${photo.slot}` });
    imageInputs.push({ type: 'image', data: match[2], mime_type: match[1] });
  }

  if (imageInputs.length === 0) {
    return { ok: true, hints: [], usedAi: false };
  }

  const langPrompt =
    language === 'hi' ? 'Hindi' : language === 'bn' ? 'Bengali' : 'plain English';

  const client = new GoogleGenAI({ apiKey: apiKey.trim(), apiVersion: 'v1beta' });
  for (const modelName of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
    try {
      const interaction = await client.interactions.create(
        {
          model: modelName,
          store: false,
          input: [
            {
              type: 'text',
              text: `Inspect these plot site-study photos carefully and output 2 to 4 concise practical hints for a homeowner in ${langPrompt}.
RULES:
- NEVER state numeric distances or pretend to measure lengths/setbacks/heights from photos.
- Focus only on visible shading, tall neighbouring buildings, road traffic/narrowness, standing water/dampness stains, overhead wires, or tree cover.
- Word hints conservatively as visual observations ("From your photos and answers: ...").
- NEVER use words: approved, safe, compliant, certified, accurate.`
            },
            ...imageInputs
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: HINTS_SCHEMA
          }
        },
        { timeout_ms: 30_000, retries: { strategy: 'none' } }
      );

      const parsed = JSON.parse((interaction.output_text || '').trim());
      const rawHints: string[] = Array.isArray(parsed?.hints) ? parsed.hints : [];
      const safeHints = rawHints
        .map((h) => String(h).trim())
        .filter((h) => h.length > 4 && !containsBannedWord(h))
        .slice(0, 6);
      return { ok: true, hints: safeHints, usedAi: safeHints.length > 0 };
    } catch {
      // try next free fallback model
    }
  }
  return { ok: true, hints: [], usedAi: false };
}
