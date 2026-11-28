import { describe, expect, it } from 'vitest';
import type { PlanData, PlanVersion, Lang } from '../contract/types';
import { containsBannedWord, validateFinding } from '../contract/validators';
import { COPY } from '../app/i18n';
import {
  ASK_MUNICIPALITY,
  runDeterministicRuleChecks,
  selectKnowledgeForArea
} from '../rule-engine';
import {
  loadKnowledgeSetFromDisk,
  readKnowledgeFilesFromDisk
} from '../rule-engine/knowledgeDisk';

function makeConfirmedVersion(planData: PlanData, confirmedByOwner = true): PlanVersion {
  return {
    versionId: 'v1_test',
    versionNumber: 1,
    parentVersionId: null,
    source: 'owner_confirmation',
    confirmedByOwner,
    reason: 'Test confirmation',
    planData,
    createdAt: new Date().toISOString()
  };
}

function makeBrokenTestPlan(): PlanData {
  return {
    floorsCount: 2,
    areaContext: 'Behala, Kolkata',
    northDirectionDeg: 0,
    northConfidence: 'high',
    plot: { widthM: 8, depthM: 10, areaSqM: 80, confidence: 'high' },
    buildingOutline: {
      widthM: 6,
      depthM: 7.5,
      footprintSqM: 45,
      buildingHeightM: 6.0,
      setbacksM: { frontM: 0.8, rearM: 1.5, leftSideM: 1.0, rightSideM: 1.2 },
      confidence: 'high'
    },
    rooms: [
      {
        roomId: 'r_tiny_bed',
        name: 'Small Bedroom',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 2.1,
        lengthM: 2.6,
        areaSqM: 5.46, // violates KMC Rule 106 (min 6.0 sq m & 2.4 m width)
        ceilingHeightM: 2.9,
        confidence: 'high'
      },
      {
        roomId: 'r_west_bed',
        name: 'West Window Bedroom',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 3.0,
        lengthM: 3.2,
        areaSqM: 9.6,
        ceilingHeightM: 2.9,
        confidence: 'high'
      },
      {
        roomId: 'r_bath_dark',
        name: 'Inner Bathroom',
        roomType: 'bathroom',
        floorNumber: 1,
        widthM: 1.5,
        lengthM: 2.0,
        areaSqM: 3.0,
        ceilingHeightM: 2.4,
        confidence: 'high'
      },
      {
        roomId: 'r_kitchen_small_win',
        name: 'Kitchen',
        roomType: 'kitchen',
        floorNumber: 1,
        widthM: 2.0,
        lengthM: 2.5,
        areaSqM: 5.0,
        ceilingHeightM: 2.7,
        confidence: 'high'
      }
    ],
    doors: [],
    windows: [
      {
        // tiny bed has 0.40 sq m / 5.46 sq m = 7.33% < 10% KMC Rule 121
        windowId: 'w_small_bed',
        roomId: 'r_tiny_bed',
        wallSide: 'N',
        opensTo: 'exterior',
        widthM: 0.5,
        heightM: 0.8,
        sillHeightM: 0.9,
        areaSqM: 0.4,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        // West-only habitable room window (triggers sun hint, NOT Must fix)
        windowId: 'w_west_only',
        roomId: 'r_west_bed',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: 1.2,
        heightM: 1.2,
        sillHeightM: 0.9,
        areaSqM: 1.44,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        windowId: 'w_kitchen',
        roomId: 'r_kitchen_small_win',
        wallSide: 'E',
        opensTo: 'exterior',
        widthM: 1.0,
        heightM: 1.0,
        sillHeightM: 0.9,
        areaSqM: 1.0,
        positionRatio: 0.5,
        confidence: 'high'
      }
    ],
    stairs: [
      {
        stairId: 'st1',
        widthM: 0.85, // violates KMC Rule 127 Table 8A (min 1.00 m for <= 7 m)
        riserM: 0.21, // violates NBC 2016 max 0.19 m
        treadM: 0.22, // violates NBC 2016 min 0.25 m
        headroomM: 2.3,
        confidence: 'high'
      }
    ],
    unknownItems: []
  };
}

describe('Step 5 deterministic rule engine & six checks against knowledge/kolkata/', () => {
  it('parses knowledge/kolkata/ rules cleanly without hard-coded thresholds and selects matching area', () => {
    const knowledge = loadKnowledgeSetFromDisk('Behala, Kolkata');
    expect(knowledge.areaFound).toBe(true);
    expect(knowledge.defaultFloorHeightM).toBe(2.9);
    expect(knowledge.rules.some((r) => r.checkType === 'room_size' && r.minAreaSqM === 6.0)).toBe(true);
    expect(knowledge.rules.some((r) => r.checkType === 'light_and_air' && r.minRatio === 0.1)).toBe(true);
    expect(knowledge.rules.some((r) => r.checkType === 'light_and_air' && r.advisoryOnly)).toBe(true);
    expect(knowledge.rules.some((r) => r.checkType === 'setbacks' && r.rearSetbackM === 2.0)).toBe(true);
    expect(knowledge.rules.some((r) => r.checkType === 'stairs' && r.maxRiserM === 0.19)).toBe(true);
  });

  it('refuses to run checks on unconfirmed AI data', () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata');
    const unconfirmed = makeConfirmedVersion(makeBrokenTestPlan(), false);
    expect(() => runDeterministicRuleChecks(unconfirmed, knowledge)).toThrow('UNCONFIRMED_PLAN_DATA');
  });

  it('catches all planted KMC & NBC issues, keeps West-sun as advisory Looks fine, and passes validateFinding', () => {
    const knowledge = loadKnowledgeSetFromDisk('Behala, Kolkata');
    const summary = runDeterministicRuleChecks(makeConfirmedVersion(makeBrokenTestPlan()), knowledge, {
      locationLabel: 'Behala, Kolkata'
    });

    // Check 1: Small Bedroom breaks Rule 106 (area & width), West Bed/Bath/Kitchen pass
    const tinyRoom = summary.findings.find((f) => f.findingId === 'c1_r_tiny_bed');
    expect(tinyRoom?.label).toBe('Must fix');
    expect(tinyRoom?.sourceClause).toContain('Rule 106');

    // Check 2: Small Bedroom light/air 7.33% < 10%
    const tinyLight = summary.findings.find((f) => f.findingId === 'c2_r_tiny_bed');
    expect(tinyLight?.label).toBe('Must fix');
    expect(tinyLight?.sourceClause).toContain('Rule 121');

    // Check 3: Inner Bathroom has 0 exterior/shaft windows
    const bathVent = summary.findings.find((f) => f.findingId === 'c3_r_bath_dark');
    expect(bathVent?.label).toBe('Must fix');

    // Check 4: Stairs break width, riser, and tread
    const stairFinding = summary.findings.find((f) => f.findingId === 'c4_st1');
    expect(stairFinding?.label).toBe('Must fix');
    expect(stairFinding?.plainReason).toContain('0.85 m');
    expect(stairFinding?.plainReason).toContain('0.21 m');
    expect(stairFinding?.plainReason).toContain('0.22 m');

    // Check 5: Setbacks break front (0.8 < 1.2), rear (1.5 < 2.0), side (1.0 < 1.2)
    const setbackFinding = summary.findings.find((f) => f.findingId === 'c5_setbacks');
    expect(setbackFinding?.label).toBe('Must fix');
    expect(setbackFinding?.sourceClause).toContain('Rule 62');

    // Check 6: West Window Bedroom flagged as sun hint (never Must fix)
    const sunFinding = summary.findings.find((f) => f.findingId === 'c6_west_sun');
    expect(sunFinding?.label).toBe('Looks fine');
    expect(sunFinding?.plainReason).toContain('West Window Bedroom');

    // Structural boundary always Ask engineer
    const structFinding = summary.findings.find((f) => f.checkName === 'structure');
    expect(structFinding?.label).toBe('Ask engineer');

    // Every generated finding must satisfy validateFinding (sources, numbers present verbatim, no banned words)
    for (const f of summary.findings) {
      const valid = validateFinding(f);
      expect(valid, `${f.findingId}: ${JSON.stringify(valid)}`).toEqual({ ok: true });
    }
  });

  it('outputs "Ask your municipality" when area or building-height rule is missing from knowledge/', () => {
    const rawFiles = readKnowledgeFilesFromDisk();
    const mumbai = selectKnowledgeForArea(rawFiles, 'Mumbai');
    expect(mumbai.areaFound).toBe(false);
    expect(mumbai.askMunicipalityMessage).toContain(ASK_MUNICIPALITY);

    const mumbaiSummary = runDeterministicRuleChecks(
      makeConfirmedVersion(makeBrokenTestPlan()),
      mumbai
    );
    const municipalChecks = mumbaiSummary.findings.filter(
      (f) => f.checkName !== 'sun_and_direction'
    );
    expect(municipalChecks.every((f) => f.label === 'Ask engineer')).toBe(true);
    expect(
      municipalChecks.every((f) => f.plainReason.includes(ASK_MUNICIPALITY) || f.checkName === 'structure')
    ).toBe(true);

    // Tall Kolkata building (> 20.0 m) exceeds Rule 62 table in knowledge/
    const kolkata = loadKnowledgeSetFromDisk('Kolkata');
    const tallPlan = makeBrokenTestPlan();
    tallPlan.buildingOutline.buildingHeightM = 24.5;
    const tallSummary = runDeterministicRuleChecks(makeConfirmedVersion(tallPlan), kolkata);
    const tallSetback = tallSummary.findings.find((f) => f.checkName === 'setbacks');
    expect(tallSetback?.label).toBe('Ask engineer');
    expect(tallSetback?.plainReason).toContain(ASK_MUNICIPALITY);
  });

  it('keeps Step 5 EN/HI/BN UI strings free of banned words', () => {
    for (const l of ['en', 'hi', 'bn'] as Lang[]) {
      for (const val of Object.values(COPY[l])) {
        const texts = Array.isArray(val) ? val : [val];
        for (const txt of texts) {
          expect(containsBannedWord(txt), `${l}: ${txt}`).toBeNull();
        }
      }
    }
  });
});
