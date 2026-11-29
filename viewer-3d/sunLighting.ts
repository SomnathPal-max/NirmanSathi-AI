import * as SunCalc from 'suncalc';

export interface SceneSunState {
  minuteOfDay: number;
  timeLabel: string;
  altitudeDeg: number;
  azimuthDeg: number;
  position: [number, number, number];
  intensity: number;
  lightHex: number;
  skyHex: number;
}

/** Formats minutes past midnight cleanly as 12-hour clock label (e.g. 960 -> "4:00 PM"). */
export function formatMinuteOfDay(minuteOfDay: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(minuteOfDay)));
  const hh24 = Math.floor(clamped / 60);
  const mm = clamped % 60;
  const suffix = hh24 >= 12 ? 'PM' : 'AM';
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

/**
 * Computes real 3D directional sunlight position and intensity for a date, plot coordinates,
 * plan North angle, and time-of-day minute using SunCalc (azimuth clockwise from North).
 */
export function computeSceneSunState(params: {
  minuteOfDay: number;
  lat: number;
  lng: number;
  northDirectionDeg: number | null;
  dateIso?: string;
}): SceneSunState {
  const hh = Math.floor(params.minuteOfDay / 60);
  const mm = params.minuteOfDay % 60;
  const baseDate = params.dateIso || new Date().toISOString().slice(0, 10);
  // Build local-offset approximate IST/solar timestamp from date + minute
  const dateObj = new Date(`${baseDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+05:30`);
  const pos = SunCalc.getPosition(dateObj, params.lat, params.lng);

  const altitudeDeg = Math.round(pos.altitude * 100) / 100;
  const azimuthDeg = Math.round(pos.azimuth * 100) / 100;

  // Map azimuth CW from North (0=-Z, 90=+X, 180=+Z, 270=-X) accounting for plan North rotation
  const adjustedAzDeg = (azimuthDeg - (params.northDirectionDeg ?? 0) + 360) % 360;
  const azRad = (adjustedAzDeg * Math.PI) / 180;
  const altRad = (Math.max(4, altitudeDeg) * Math.PI) / 180;

  const radius = 24;
  const horiz = radius * Math.cos(altRad);
  const x = Math.round(horiz * Math.sin(azRad) * 100) / 100;
  const y = Math.round(radius * Math.sin(altRad) * 100) / 100;
  const z = Math.round(-horiz * Math.cos(azRad) * 100) / 100;

  const isDay = altitudeDeg > 0;
  const altFactor = Math.max(0, Math.min(1, altitudeDeg / 65));
  const intensity = isDay ? Math.round((0.65 + altFactor * 1.15) * 100) / 100 : 0.25;
  const lightHex = !isDay ? 0x94a3b8 : altitudeDeg < 18 ? 0xfdba74 : 0xfffbeb;
  const skyHex = !isDay ? 0x334155 : altitudeDeg < 18 ? 0xfed7aa : 0xdbeafe;

  return {
    minuteOfDay: params.minuteOfDay,
    timeLabel: formatMinuteOfDay(params.minuteOfDay),
    altitudeDeg,
    azimuthDeg,
    position: [x, y, z],
    intensity,
    lightHex,
    skyHex
  };
}
