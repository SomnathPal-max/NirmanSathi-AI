import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Finding, Lang, PlanVersion, SiteStudy } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import { COPY } from '../app/i18n';
import { buildSharePacketSnapshot, generateShareToken } from '../app/lib/shareAndDeleteStore';
import { InMemoryLocalShareStore } from '../server/localShares';

function makeSampleVersion(): PlanVersion {
  return {
    versionId: 'v2_test',
    versionNumber: 2,
    parentVersionId: 'v1_test',
    source: 'accepted_fix',
    confirmedByOwner: true,
    reason: 'Widen West bedroom window to 1.2 m',
    planData: {
      floorsCount: 1,
      areaContext: 'Kolkata',
      northDirectionDeg: 0,
      northConfidence: 'high',
      plot: { widthM: 9.14, depthM: 9.14, areaSqM: 83.54, confidence: 'high' },
      buildingOutline: {
        widthM: 7.5,
        depthM: 7.0,
        footprintSqM: 52.5,
        buildingHeightM: 2.9,
        setbacksM: { frontM: 1.2, rearM: 1.5, leftSideM: 1.0, rightSideM: 1.0 },
        confidence: 'high'
      },
      rooms: [
        {
          roomId: 'r_bed1',
          name: 'Bedroom 1',
          roomType: 'bedroom',
          floorNumber: 1,
          widthM: 3.0,
          lengthM: 4.0,
          areaSqM: 12.0,
          ceilingHeightM: 2.9,
          confidence: 'high'
        }
      ],
      doors: [
        {
          doorId: 'd1',
          roomId: 'r_bed1',
          wallSide: 'N',
          widthM: 0.9,
          heightM: 2.1,
          confidence: 'high'
        }
      ],
      windows: [
        {
          windowId: 'w_bed',
          roomId: 'r_bed1',
          wallSide: 'W',
          opensTo: 'exterior',
          widthM: 1.2,
          heightM: 1.0,
          sillHeightM: 0.9,
          areaSqM: 1.2,
          positionRatio: 0.5,
          confidence: 'high'
        }
      ],
      stairs: [],
      unknownItems: []
    },
    createdAt: '2026-11-29T00:00:00Z'
  };
}

function makeSampleFindings(): Finding[] {
  return [
    {
      findingId: 'c1_r_bed1',
      versionId: 'v2_test',
      checkName: 'room_size',
      label: 'Looks fine',
      plainReason: 'Bedroom 1 measures 3 m wide by 4 m long (12 sq m area).',
      sourceDocument: 'NBC 2016 Part 3',
      sourceClause: 'Clause 12.4',
      builderQuestion: 'Ask builder to confirm finished wall-to-wall clear width stays above 2.4 m.',
      numbersUsed: [{ label: 'Bedroom 1 area', value: 12, unit: 'sq m' }],
      positiveNote: 'Bedroom 1 meets rule thresholds.',
      language: 'en',
      siteHintNotes: ['From your photos and answers: check West afternoon shade.']
    },
    {
      findingId: 'c5_setbacks',
      versionId: 'v2_test',
      checkName: 'setbacks',
      label: 'Ask engineer',
      plainReason: 'Setback and foundation choices require licensed engineer sign-off.',
      sourceDocument: 'KMC Building Rules 2009',
      sourceClause: 'Rule 62',
      builderQuestion: 'Ask your licensed engineer to verify front setback 1.2 m on site.',
      numbersUsed: [{ label: 'Front setback', value: 1.2, unit: 'm' }],
      positiveNote: '',
      language: 'en',
      siteHintNotes: []
    }
  ];
}

function makeSampleSiteStudy(): SiteStudy {
  return {
    projectId: 'proj_1',
    photos: [
      {
        photoId: 'p1',
        slot: 'west_side',
        dataUrl: 'data:image/jpeg;base64,/9j/SECRET_PHOTO_BLOB',
        bytes: 40000,
        capturedAt: '2026-11-29T00:00:00Z'
      }
    ],
    quickAnswers: {
      monsoonWaterLogging: 'yes',
      roadNoisy: 'no',
      windDirection: 'S'
    },
    environmentNotes: [
      {
        noteId: 'n1',
        text: 'Damp wall near West gate',
        mustCheck: true,
        createdAt: '2026-11-29T00:00:00Z'
      }
    ],
    location: {
      lat: 22.5726,
      lng: 88.3639,
      placeName: 'Salt Lake, Kolkata',
      source: 'geocoding'
    },
    airHint: {
      pm2_5: 38.4,
      pm10: 61.2,
      europeanAqi: 54,
      usAqi: 108,
      fetchedAt: '2026-11-29T00:00:00Z',
      creditUrl: 'https://open-meteo.com/',
      disclaimer: 'Regional hint, not a reading at your plot.'
    },
    sunSummary: {
      dateIso: '2026-11-29T06:00:00Z',
      sunriseIso: '2026-11-29T00:25:00Z',
      sunsetIso: '2026-11-29T11:20:00Z',
      noonAltitudeDeg: 46,
      noonAzimuthDeg: 180
    },
    voiceNotes: [],
    siteHints: ['From your photos and answers: raise plinth level for monsoon water.'],
    updatedAt: '2026-11-29T00:00:00Z'
  };
}

describe('Step 11: Share packet & delete-my-data guarantees', () => {
  it('generates unguessable URL-safe share tokens (>= 24 chars) with zero duplicates', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const tok = generateShareToken();
      expect(tok.length).toBeGreaterThanOrEqual(24);
      expect(/^[A-Za-z0-9_-]+$/.test(tok)).toBe(true);
      tokens.add(tok);
    }
    expect(tokens.size).toBe(40);
  });

  it('builds a read-only SharePacketSnapshot with findings, questions, 3D data, and zero photo blobs', () => {
    const snapshot = buildSharePacketSnapshot({
      projectTitle: 'Salt Lake Family Home',
      latestVersion: makeSampleVersion(),
      findings: makeSampleFindings(),
      siteStudy: makeSampleSiteStudy(),
      lang: 'en'
    });

    expect(snapshot.projectTitle).toBe('Salt Lake Family Home');
    expect(snapshot.versionNumber).toBe(2);
    expect(snapshot.planData.rooms).toHaveLength(1);
    expect(snapshot.findings).toHaveLength(2);
    expect(snapshot.builderQuestions).toHaveLength(2);
    expect(snapshot.siteStudySummary?.siteHints[0]).toContain('monsoon water');
    expect(snapshot.siteStudySummary?.airHint?.creditUrl).toBe('https://open-meteo.com/');
    expect(JSON.stringify(snapshot)).not.toContain('SECRET_PHOTO_BLOB');
  });

  it('supports instant toggle off/on and complete session deletion in InMemoryLocalShareStore', () => {
    const store = new InMemoryLocalShareStore();
    const snapshot = buildSharePacketSnapshot({
      projectTitle: 'House 1',
      latestVersion: makeSampleVersion(),
      findings: makeSampleFindings(),
      siteStudy: makeSampleSiteStudy(),
      lang: 'en'
    });

    const p1 = store.upsert({
      token: generateShareToken(),
      projectId: 'proj_a',
      sessionId: 'sess_owner_1',
      active: true,
      snapshot,
      createdAt: '2026-11-29T00:00:00Z',
      updatedAt: '2026-11-29T00:00:00Z'
    });
    const p2 = store.upsert({
      token: generateShareToken(),
      projectId: 'proj_b',
      sessionId: 'sess_owner_2',
      active: true,
      snapshot,
      createdAt: '2026-11-29T00:00:00Z',
      updatedAt: '2026-11-29T00:00:00Z'
    });

    expect(store.getActive(p1.token)).not.toBeNull();
    store.setActive(p1.token, false);
    expect(store.getActive(p1.token)).toBeNull();

    store.setActive(p1.token, true);
    expect(store.getActive(p1.token)?.active).toBe(true);

    const removed = store.deleteBySession('sess_owner_1');
    expect(removed).toBe(1);
    expect(store.getActive(p1.token)).toBeNull();
    expect(store.getActive(p2.token)).not.toBeNull();
    expect(store.countAll()).toBe(1);
  });

  it('keeps zero banned words across all Step 11 EN/HI/BN COPY strings', () => {
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const [k, v] of Object.entries(COPY[lang])) {
        const txt = Array.isArray(v) ? v.join(' ') : String(v);
        expect(containsBannedWord(txt), `Banned word in COPY.${lang}.${k}`).toBeNull();
      }
    }
  });

  it('enforces Step 11 share isolation (no unauthenticated list) and owner cleanup in firestore.rules', () => {
    const rules = fs.readFileSync(path.resolve(__dirname, '..', 'firestore.rules'), 'utf8').replace(/\r\n/g, '\n');
    expect(rules).toContain('match /shares/{shareToken}');
    expect(rules).toContain(
      'allow get: if resource.data.active == true ||\n                    (isAuthenticated() && resource.data.sessionId == request.auth.uid);'
    );
    expect(rules).toContain(
      'allow list: if isAuthenticated() && resource.data.sessionId == request.auth.uid;'
    );
    expect(rules).toContain('match /sessions/{sessionId}/projects/{projectId}/versions/{versionId}');
    expect(rules).toContain('allow update: if false;\n      allow delete: if isOwner(sessionId);');
    expect(rules).toContain("allow delete: if isOwner(sessionId) && docId == 'current';");
  });
});
