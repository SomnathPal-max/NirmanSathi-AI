import type { AirQualityHint, Lang, ResolvedLocation, SitePhotoRecord } from '../../contract/types';

export async function geocodePlace(
  query: string
): Promise<{ ok: true; results: ResolvedLocation[] } | { ok: false; message: string }> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
  return res.json();
}

export async function fetchRegionalAirQuality(
  lat: number,
  lng: number
): Promise<{ ok: true; airHint: AirQualityHint } | { ok: false; message: string }> {
  const res = await fetch(
    `/api/air-quality?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
  );
  return res.json();
}

export async function requestSitePhotoHints(
  photos: SitePhotoRecord[],
  language: Lang
): Promise<{ ok: true; hints: string[]; usedAi: boolean }> {
  const res = await fetch('/api/site-photo-hints', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photos, language })
  });
  return res.json();
}
