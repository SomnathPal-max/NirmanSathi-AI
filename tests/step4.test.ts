import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPlanReaderFallbackChain,
  buildPlanReadingPrompt,
  getPlanReadJob,
  normalizeRawPlanData,
  readPlanWithGemini,
  resolvePlanReaderModel,
  startPlanReadJob
} from '../server/planReader';
import {
  buildConfirmedPlanVersion,
  collectNeedsAttentionItems,
  sortRoomsAttentionFirst,
  withUpdatedRoomMetrics
} from '../app/lib/planVersions';
import { containsBannedWord, validatePlanData } from '../contract/validators';
import { COPY } from '../app/i18n';
import type { Lang, PlanData } from '../contract/types';

function makeSampleNormalized(): PlanData {
  return normalizeRawPlanData(
    {
      floorsCount: 1,
      northDirectionDeg: null,
      northConfidence: 'low',
      plot: { widthM: 9.14, depthM: 9.14, areaSqM: 83.54, confidence: 'high' },
      buildingOutline: {
        widthM: 8.0,
        depthM: 7.5,
        footprintSqM: 60.0,
        buildingHeightM: null,
        setbacksM: { frontM: 1.0, rearM: 0.64, leftSideM: 0.57, rightSideM: 0.57 },
        confidence: 'medium'
      },
      rooms: [
        {
          roomId: 'r1',
          name: 'Living Room',
          roomType: 'living',
          floorNumber: 1,
          widthM: 3.6,
          lengthM: 4.2,
          areaSqM: 15.12,
          ceilingHeightM: null,
          confidence: 'high'
        },
        {
          roomId: 'r2',
          name: 'Bedroom 2',
          roomType: 'bedroom',
          floorNumber: 1,
          widthM: null,
          lengthM: 3.0,
          areaSqM: null,
          ceilingHeightM: null,
          confidence: 'low'
        }
      ],
      doors: [
        {
          doorId: 'd1',
          roomId: 'r1',
          wallSide: 'N',
          widthM: 0.9,
          heightM: 2.1,
          positionRatio: 0.5,
          confidence: 'high'
        }
      ],
      windows: [
        {
          windowId: 'w1',
          roomId: 'r2',
          wallSide: 'unknown',
          opensTo: 'unknown',
          widthM: null,
          heightM: null,
          sillHeightM: null,
          areaSqM: null,
          positionRatio: null,
          confidence: 'low'
        }
      ],
      stairs: [],
      unknownItems: ['Bedroom 2 width dimension was blurry on print.']
    },
    { city: 'Kolkata', uploadLocation: 'Behala' }
  );
}

describe('Step 4 Plan Reader, Validation, Priority Review, and Immutable Versions', () => {
  it('only allows approved free models and embeds location context without guessing', () => {
    expect(resolvePlanReaderModel('gemini-4-hydrogen')).toBe('gemini-4-hydrogen');
    expect(resolvePlanReaderModel('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(resolvePlanReaderModel('gemini-2.5-pro')).toBe('gemini-3.8-flash');
    expect(buildPlanReaderFallbackChain('gemini-3.8-flash')).toEqual([
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite'
    ]);

    const prompt = buildPlanReadingPrompt({
      pages: [],
      city: 'Kolkata',
      uploadLocation: 'New Town',
      builderNotes: 'Builder mentioned ground floor ceiling 2.9m'
    });
    expect(prompt).toContain('New Town, Kolkata');
    expect(prompt).toContain('NEVER GUESS');
    expect(prompt).toContain('METRES (m)');
  });

  it('rejects missing key / bad input honestly without fake output', async () => {
    const noKey = await readPlanWithGemini({ pages: [] }, '');
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.errorCode).toBe('GEMINI_NOT_CONFIGURED');

    const noPages = await readPlanWithGemini({ pages: [] }, 'dummy-key');
    expect(noPages.ok).toBe(false);
    if (!noPages.ok) expect(noPages.errorCode).toBe('INVALID_REQUEST');

    const badJob = startPlanReadJob({ pages: [] }, '');
    expect(badJob.ok).toBe(false);
    expect(getPlanReadJob('missing-job-id')).toBeNull();
  });

  it('flags missing north and low-confidence / unknown items first before confirmation', () => {
    const plan = makeSampleNormalized();
    const validation = validatePlanData(plan);
    expect(validation.ok).toBe(true);

    const attention = collectNeedsAttentionItems(plan);
    expect(attention[0].kind).toBe('north');
    expect(attention.some((a) => a.kind === 'room' && a.label === 'Bedroom 2')).toBe(true);
    expect(attention.some((a) => a.kind === 'window')).toBe(true);

    const sorted = sortRoomsAttentionFirst(plan.rooms);
    expect(sorted[0].roomId).toBe('r2');
  });

  it('recomputes room area in sq m and creates immutable confirmed versions with parent pointers', () => {
    const plan = makeSampleNormalized();
    const fixedRooms = plan.rooms.map((r) =>
      r.roomId === 'r2' ? withUpdatedRoomMetrics(r, { widthM: 3.1, confidence: 'high' }) : r
    );
    expect(fixedRooms[1].areaSqM).toBe(9.3);

    const updatedPlan: PlanData = {
      ...plan,
      northDirectionDeg: 0,
      northConfidence: 'high',
      rooms: fixedRooms
    };

    const v1 = buildConfirmedPlanVersion({
      planData: updatedPlan,
      parentVersionId: null,
      existingVersionCount: 0,
      reason: 'Initial owner confirmation'
    });
    expect(v1.versionNumber).toBe(1);
    expect(v1.confirmedByOwner).toBe(true);
    expect(v1.source).toBe('owner_confirmation');

    const v2 = buildConfirmedPlanVersion({
      planData: updatedPlan,
      parentVersionId: v1.versionId,
      existingVersionCount: 1,
      reason: 'Adjusted window size'
    });
    expect(v2.versionNumber).toBe(2);
    expect(v2.parentVersionId).toBe(v1.versionId);

    const broken: PlanData = { ...updatedPlan, rooms: [] };
    expect(() =>
      buildConfirmedPlanVersion({
        planData: broken,
        parentVersionId: v1.versionId,
        existingVersionCount: 1,
        reason: 'Invalid'
      })
    ).toThrow('INVALID_PLAN_DATA:');
  });

  it('keeps Step 4 EN/HI/BN strings free of banned words and versions immutable in firestore.rules', () => {
    for (const l of ['en', 'hi', 'bn'] as Lang[]) {
      for (const val of Object.values(COPY[l])) {
        const texts = Array.isArray(val) ? val : [val];
        for (const txt of texts) {
          expect(containsBannedWord(txt), `${l}: ${txt}`).toBeNull();
        }
      }
    }

    const rulesText = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    expect(rulesText).toContain('match /sessions/{sessionId}/projects/{projectId}/versions/{versionId}');
    expect(rulesText).toContain('allow update: if false;');
    expect(rulesText).toContain('allow delete: if isOwner(sessionId);');
  });
});
