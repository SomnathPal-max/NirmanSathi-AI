import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { DailyUsageCounter, Lang, PlanData, PlanVersion, SiteStudy } from '../contract/types';
import { containsBannedWord, validateFinding, validateSiteStudy } from '../contract/validators';
import { COPY } from '../app/i18n';
import { computeScaledDimensions } from '../app/lib/imageShrink';
import { canFetchOpenMeteoToday } from '../app/lib/siteStudyStore';
import {
  applySiteStudyToFindings,
  buildSiteHintsList,
  collectBuilderQuestions,
  computeSunPathSummary,
  formatFindingsWithTemplate,
  runDeterministicRuleChecks
} from '../rule-engine';
import { loadKnowledgeSetFromDisk } from '../rule-engine/knowledgeDisk';
import { fetchAirQualityOpenMeteo, geocodeLocationOpenMeteo } from '../server/siteStudy';

function makeConfirmedVersion(): PlanVersion {
  const planData: PlanData = {
    floorsCount: 1,
    areaContext: 'Behala, Kolkata',
    northDirectionDeg: 0,
    northConfidence: 'high',
    plot: { widthM: 9.14, depthM: 9.14, areaSqM: 83.54, confidence: 'high' },
    buildingOutline: {
      widthM: 8.0,
      depthM: 7.5,
      footprintSqM: 60.0,
      buildingHeightM: 3.1,
      setbacksM: { frontM: 1.2, rearM: 2.1, leftSideM: 1.2, rightSideM: 1.2 },
      confidence: 'high'
    },
    rooms: [
      {
        roomId: 'r_bed1',
        name: 'Bedroom 1',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 3.0,
        lengthM: 3.2,
        areaSqM: 9.6,
        ceilingHeightM: 2.9,
        confidence: 'high'
      }
    ],
    doors: [],
    windows: [
      {
        windowId: 'w_west',
        roomId: 'r_bed1',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: 1.2,
        heightM: 1.2,
        sillHeightM: 0.9,
        areaSqM: 1.44,
        positionRatio: 0.5,
        confidence: 'high'
      }
    ],
    stairs: [],
    uncertainFields: [],
    overallNotes: ''
  };

  return {
    versionId: 'v1_step7_test',
    versionNumber: 1,
    parentVersionId: null,
    createdAt: '2026-11-29T00:00:00Z',
    changeReason: 'Step 7 test',
    confirmedByOwner: true,
    planData
  };
}

function makeRichSiteStudy(): SiteStudy {
  const sunSummary = computeSunPathSummary(22.5726, 88.3639, new Date('2026-06-21T06:00:00Z'));
  return {
    projectId: 'proj_1',
    photos: [
      {
        photoId: 'ph1',
        slot: 'west_side',
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        bytes: 1200,
        capturedAt: '2026-11-29T00:00:00Z'
      },
      {
        photoId: 'ph2',
        slot: 'tall_buildings',
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        bytes: 1100,
        capturedAt: '2026-11-29T00:00:00Z'
      }
    ],
    quickAnswers: {
      monsoonWaterLogging: 'yes',
      roadNoisy: 'yes',
      windDirection: 'SW'
    },
    environmentNotes: [
      {
        noteId: 'n1',
        text: 'Damp moss line near West boundary drain',
        mustCheck: true,
        createdAt: '2026-11-29T00:00:00Z'
      }
    ],
    location: {
      lat: 22.5726,
      lng: 88.3639,
      placeName: 'Kolkata, West Bengal, India',
      source: 'geocoding'
    },
    airHint: {
      pm2_5: 42.5,
      pm10: 78.2,
      europeanAqi: 55,
      usAqi: 118,
      fetchedAt: '2026-11-29T00:00:00Z',
      creditUrl: 'https://open-meteo.com/',
      disclaimer: 'Regional hint, not a reading at your plot.'
    },
    sunSummary,
    voiceNotes: [],
    siteHints: [],
    updatedAt: '2026-11-29T00:00:00Z'
  };
}

describe('Step 7: Site study (photos, answers, SunCalc, Open-Meteo, finding hints)', () => {
  it('computes SunCalc solar path in degrees clockwise from North', () => {
    const sun = computeSunPathSummary(22.5726, 88.3639, new Date('2026-06-21T06:00:00Z'));
    expect(sun.dateIso).toBe('2026-06-21');
    expect(sun.sunriseIso).toBeTruthy();
    expect(sun.sunsetIso).toBeTruthy();
    expect(sun.noonAltitudeDeg).toBeGreaterThan(75);
    expect(sun.noonAzimuthDeg).toBeGreaterThanOrEqual(0);
    expect(sun.noonAzimuthDeg).toBeLessThan(360);
  });

  it('shrinks large photo dimensions proportionally to max 1,024 px', () => {
    expect(computeScaledDimensions(4096, 2048, 1024)).toEqual({ width: 1024, height: 512 });
    expect(computeScaledDimensions(800, 600, 1024)).toEqual({ width: 800, height: 600 });
  });

  it('builds localized site hints referencing photos and answers with zero banned words', () => {
    const study = makeRichSiteStudy();
    expect(validateSiteStudy(study).ok).toBe(true);

    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      const hints = buildSiteHintsList(study, lang);
      expect(hints.length).toBeGreaterThanOrEqual(5);
      for (const h of hints) {
        expect(containsBannedWord(h)).toBeNull();
      }
      if (lang === 'en') {
        expect(hints.some((h) => h.toLowerCase().includes('from your photos and answers'))).toBe(true);
      }
      expect(hints.some((h) => h.includes('Must check'))).toBe(true);
      expect(hints.some((h) => h.includes('regional hint, not a reading at your plot'))).toBe(true);
    }
  });

  it('updates West-window sun finding and adds guaranteed Must-Check findings while passing validateFinding', () => {
    const ver = makeConfirmedVersion();
    const knowledge = loadKnowledgeSetFromDisk(path.resolve(__dirname, '..', 'knowledge'), 'Kolkata');
    const summary = runDeterministicRuleChecks(ver, knowledge, { locationLabel: 'Kolkata' });
    const study = makeRichSiteStudy();

    const baseEn = formatFindingsWithTemplate(summary.findings, 'en');
    const updatedEn = applySiteStudyToFindings(baseEn, study, ver.planData, 'en');

    const westSun = updatedEn.find((f) => f.checkName === 'sun_and_direction');
    expect(westSun).toBeDefined();
    expect(westSun!.plainReason.toLowerCase()).toContain('from your photos and answers');
    expect(westSun!.siteHintNotes.length).toBeGreaterThan(0);

    const mustCheck = updatedEn.find((f) => f.findingId.startsWith('site_mustcheck_'));
    expect(mustCheck).toBeDefined();
    expect(mustCheck!.label).toBe('Ask engineer');
    expect(mustCheck!.plainReason).toContain('Damp moss line near West boundary drain');
    expect(mustCheck!.plainReason.toLowerCase()).toContain('from your photos and answers');

    const overview = updatedEn.find((f) => f.findingId === 'site_study_overview');
    expect(overview).toBeDefined();
    expect(overview!.plainReason).toContain('https://open-meteo.com/');
    expect(overview!.plainReason).toContain('Regional hint, not a reading at your plot.');

    for (const f of updatedEn) {
      const check = validateFinding(f);
      expect(check.ok).toBe(true);
    }

    const checklist = collectBuilderQuestions(updatedEn);
    expect(checklist.some((q) => q.question.includes('Damp moss line near West boundary drain'))).toBe(
      true
    );
  });

  it('enforces max 1 Open-Meteo air lookup per project per day', () => {
    const counter: DailyUsageCounter = {
      sessionId: 's1',
      dateKey: '2026-11-29',
      planReadingsUsed: 0,
      findingWordsUsed: 0,
      voiceWalksUsed: 0,
      openMeteoLookupsByProject: { proj_1: 1 }
    };
    expect(canFetchOpenMeteoToday(counter, 'proj_1')).toBe(false);
    expect(canFetchOpenMeteoToday(counter, 'proj_2')).toBe(true);
  });

  it('rejects short geocode queries and invalid air-quality coordinates cleanly', async () => {
    const g = await geocodeLocationOpenMeteo('x');
    expect(g.ok).toBe(false);
    const a = await fetchAirQualityOpenMeteo(200, 300);
    expect(a.ok).toBe(false);
  });

  it('keeps zero banned words across all EN/HI/BN i18n copy strings', () => {
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      const copyObj = COPY[lang];
      for (const [k, val] of Object.entries(copyObj)) {
        const text = Array.isArray(val) ? val.join(' ') : String(val);
        expect(containsBannedWord(text), `Banned word in COPY.${lang}.${k}`).toBeNull();
      }
    }
  });

  it('includes Step 7 sitePhotos and siteStudy collections in firestore.rules', () => {
    const rulesText = fs.readFileSync(path.resolve(__dirname, '..', 'firestore.rules'), 'utf8');
    expect(rulesText).toContain('match /sitePhotos/{photoId}');
    expect(rulesText).toContain('match /siteStudy/{docId}');
  });
});
