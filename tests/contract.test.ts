import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROJECT_LIMITS,
  type Finding,
  type KnowledgeRuleEntry,
  type PlanData,
  type SiteStudy
} from '../contract/types';
import {
  containsBannedWord,
  validateFinding,
  validateKnowledgeRuleEntry,
  validatePlanData,
  validateSiteStudy
} from '../contract/validators';

function makeSampleValidPlan(): PlanData {
  return {
    floorsCount: 1,
    areaContext: 'Kolkata',
    northDirectionDeg: 0,
    northConfidence: 'high',
    plot: {
      widthM: 9.14,
      depthM: 9.14,
      areaSqM: 83.61,
      confidence: 'high'
    },
    buildingOutline: {
      widthM: 9.14,
      depthM: 8.0,
      footprintSqM: 73.12,
      buildingHeightM: null,
      setbacksM: {
        frontM: 1.14,
        rearM: 0,
        leftSideM: 0,
        rightSideM: 0
      },
      confidence: 'medium'
    },
    rooms: [
      {
        roomId: 'r1',
        name: 'Bedroom 1',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 3.35,
        lengthM: 3.66,
        areaSqM: 12.26,
        ceilingHeightM: null,
        confidence: 'high'
      }
    ],
    doors: [
      {
        doorId: 'd1',
        roomId: 'r1',
        wallSide: 'S',
        widthM: null,
        heightM: null,
        positionRatio: 0.5,
        confidence: 'low'
      }
    ],
    windows: [
      {
        windowId: 'w1',
        roomId: 'r1',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: null,
        heightM: null,
        sillHeightM: null,
        areaSqM: null,
        positionRatio: 0.5,
        confidence: 'low'
      }
    ],
    stairs: [],
    unknownItems: ['door d1 width', 'window w1 width', 'ceiling height']
  };
}

describe('Step 1 Data Contract validation', () => {
  it('accepts valid PlanData with null unknown fields and explicit units', () => {
    const plan = makeSampleValidPlan();
    expect(validatePlanData(plan)).toEqual({ ok: true });
  });

  it('rejects zero-sized rooms and implausible or negative dimensions', () => {
    const bad = makeSampleValidPlan();
    bad.rooms[0].widthM = 0;
    bad.buildingOutline.setbacksM.frontM = -1;
    const res = validatePlanData(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes('widthM'))).toBe(true);
      expect(res.errors.some((e) => e.includes('frontM'))).toBe(true);
    }
  });

  it('enforces four-part findings, exact numbers, and zero banned words', () => {
    const validFinding: Finding = {
      findingId: 'f1',
      versionId: 'v1',
      checkName: 'room_size',
      label: 'Looks fine',
      plainReason: 'Bedroom 1 measures 12.26 sq m and 3.35 m wide, meeting the 6.0 sq m and 2.4 m minimum.',
      sourceDocument: 'Kolkata Municipal Corporation Building Rules, 2009',
      sourceClause: 'Rule 106',
      builderQuestion: 'Can you confirm the finished wall-to-wall dimensions stay 3.35 m by 3.66 m?',
      numbersUsed: [
        { label: 'roomArea', value: 12.26, unit: 'sq m' },
        { label: 'minArea', value: 6.0, unit: 'sq m' }
      ],
      positiveNote: 'Bedroom 1 exceeds minimum size requirements.',
      language: 'en',
      siteHintNotes: []
    };
    expect(validateFinding(validFinding)).toEqual({ ok: true });

    const bannedFinding: Finding = {
      ...validFinding,
      plainReason: 'Bedroom 1 is 12.26 sq m and 6.0 sq m safe and compliant.'
    };
    const res = validateFinding(bannedFinding);
    expect(res.ok).toBe(false);
    expect(containsBannedWord('This plan is approved')).toBe('approved');
  });

  it('validates site study mustCheck notes and Open-Meteo credit URL', () => {
    const study: SiteStudy = {
      projectId: 'p1',
      photos: [],
      quickAnswers: {
        monsoonWaterLogging: 'yes',
        roadNoisy: 'no',
        windDirection: 'S'
      },
      environmentNotes: [
        {
          noteId: 'n1',
          text: 'Open drain runs along west boundary',
          mustCheck: true,
          createdAt: '2026-11-29T00:00:00.000Z'
        }
      ],
      location: { lat: 22.5726, lng: 88.3639, placeName: 'Kolkata', source: 'manual' },
      airHint: {
        pm2_5: 45,
        pm10: 80,
        europeanAqi: 62,
        usAqi: 124,
        fetchedAt: '2026-11-29T00:00:00.000Z',
        creditUrl: 'https://open-meteo.com/',
        disclaimer: 'Regional hint, not a reading at your plot.'
      },
      sunSummary: null,
      voiceNotes: [],
      siteHints: ['From your photos and answers: monsoon drain near west wall.'],
      updatedAt: '2026-11-29T00:00:00.000Z'
    };
    expect(validateSiteStudy(study)).toEqual({ ok: true });
  });

  it('validates knowledge rule entries and approved free-tier caps', () => {
    const rule: KnowledgeRuleEntry = {
      ruleId: 'kmc-106-habitable',
      area: 'kolkata',
      checkType: 'room_size',
      subject: 'habitable',
      minAreaSqM: 6.0,
      minWidthM: 2.4,
      minHeightM: 2.9,
      unit: 'sq m',
      document: 'Kolkata Municipal Corporation Building Rules, 2009',
      clause: 'Rule 106',
      advisoryOnly: false
    };
    expect(validateKnowledgeRuleEntry(rule)).toEqual({ ok: true });
    expect(DEFAULT_PROJECT_LIMITS).toEqual({
      maxProjects: 3,
      maxPlanPagesPerProject: 6,
      maxPhotosPerProject: 8,
      maxPlanReadingsPerDay: 3,
      maxVoiceWalksPerDay: 3,
      maxFindingWordCallsPerDay: 15,
      maxOpenMeteoLookupsPerProjectPerDay: 1
    });
  });
});
