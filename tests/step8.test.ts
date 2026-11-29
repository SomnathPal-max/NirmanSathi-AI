import { describe, expect, it } from 'vitest';
import type { DailyUsageCounter, Lang, SiteStudy } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import { COPY } from '../app/i18n';
import { canConsumeDailyStep } from '../app/lib/limits';
import { floatTo16kPcmBase64, pcm24kBase64ToFloat32 } from '../app/lib/liveVoiceClient';
import {
  buildLiveWalkSystemInstruction,
  buildSiteHintsList,
  detectRetakeRequest,
  formatVoiceWalkNote,
  getNextLiveWalkStepId,
  LIVE_WALK_STEPS
} from '../rule-engine';
import { mintLiveVoiceToken } from '../server/liveVoice';

describe('Step 8: Live voice walk (Gemini Live + instant typed fallback)', () => {
  it('defines all 10 photo slots plus quick questions in exact sequence', () => {
    expect(LIVE_WALK_STEPS).toHaveLength(11);
    expect(LIVE_WALK_STEPS.map((s) => s.id)).toEqual([
      'north_side',
      'east_side',
      'south_side',
      'west_side',
      'road',
      'neighbours',
      'tall_buildings',
      'trees',
      'monsoon_water_marks',
      'compass',
      'quick_questions'
    ]);
    expect(getNextLiveWalkStepId('west_side')).toBe('road');
    expect(getNextLiveWalkStepId('quick_questions')).toBeNull();
  });

  it('builds localized EN/HI/BN resume prompts preserving completed steps with zero banned words', () => {
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      const prompt = buildLiveWalkSystemInstruction(lang, 'west_side', [
        'north_side',
        'east_side',
        'south_side'
      ]);
      expect(prompt).toContain('west_side');
      expect(prompt).toContain('north_side, east_side, south_side');
      expect(prompt).toContain('Retake');
      expect(containsBannedWord(prompt.replace(/NEVER use the words:.*$/m, ''))).toBeNull();
    }
  });

  it('detects EN/HI/BN camera retake requests without false positives', () => {
    expect(detectRetakeRequest('Too blurry, please retake slowly')).toBe(true);
    expect(detectRetakeRequest('फ़ोटो थोड़ा धुंधला और अंधेरा है, दोबारा दिखाएँ')).toBe(true);
    expect(detectRetakeRequest('ছবিটা একটু ঝাপসা, আবার দেখান')).toBe(true);
    expect(detectRetakeRequest('West wall looks clear, moving to road next.')).toBe(false);
  });

  it('formats clean voice notes and surfaces them inside site hints', () => {
    const note = formatVoiceWalkNote('west_side', 'Afternoon sun hits lower window wall directly', 'en');
    expect(note).toBe('[West side] Afternoon sun hits lower window wall directly');
    expect(formatVoiceWalkNote('west_side', 'Looks approved and safe', 'en')).toBeNull();

    const study: SiteStudy = {
      projectId: 'p1',
      photos: [],
      quickAnswers: { monsoonWaterLogging: 'unknown', roadNoisy: 'unknown', windDirection: 'unknown' },
      environmentNotes: [],
      location: null,
      airHint: null,
      sunSummary: null,
      voiceNotes: [note!],
      siteHints: [],
      updatedAt: '2026-11-29T00:00:00Z'
    };
    const hints = buildSiteHintsList(study, 'en');
    expect(hints.some((h) => h.includes(note!))).toBe(true);
  });

  it('downsamples browser audio cleanly to 16 kHz mono PCM and decodes 24 kHz playback samples', () => {
    const samples48k = new Float32Array(480);
    for (let i = 0; i < samples48k.length; i += 1) {
      samples48k[i] = Math.sin((i / 480) * Math.PI * 2) * 0.5;
    }
    const pcmB64 = floatTo16kPcmBase64(samples48k, 48000);
    const decoded = pcm24kBase64ToFloat32(pcmB64);
    // 480 samples at 48 kHz -> 160 samples at 16 kHz
    expect(decoded.length).toBe(160);
    for (const s of decoded) {
      expect(s).toBeGreaterThanOrEqual(-1);
      expect(s).toBeLessThanOrEqual(1);
    }
  });

  it('enforces max 3 daily voice walks per owner and rejects missing server key safely', async () => {
    const counter: DailyUsageCounter = {
      sessionId: 's1',
      dateKey: '2026-11-29',
      planReadingsUsed: 0,
      findingWordsUsed: 0,
      voiceWalksUsed: 2,
      openMeteoLookupsByProject: {}
    };
    expect(canConsumeDailyStep(counter, 'voice_walk')).toBe(true);
    expect(canConsumeDailyStep({ ...counter, voiceWalksUsed: 3 }, 'voice_walk')).toBe(false);

    const noKey = await mintLiveVoiceToken({ language: 'hi', currentStepId: 'north_side' }, '');
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) {
      expect(noKey.statusCode).toBe(503);
    }
  });

  it('keeps zero banned words across all Step 8 EN/HI/BN i18n strings', () => {
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const [key, val] of Object.entries(COPY[lang])) {
        const text = Array.isArray(val) ? val.join(' ') : String(val);
        expect(containsBannedWord(text), `Banned word in COPY.${lang}.${key}`).toBeNull();
      }
    }
  });
});
