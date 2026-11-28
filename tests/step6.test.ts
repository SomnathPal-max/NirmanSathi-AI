import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Lang, PlanData, PlanVersion } from '../contract/types';
import { containsBannedWord, validateFinding } from '../contract/validators';
import { COPY } from '../app/i18n';
import {
  collectBuilderQuestions,
  formatFindingsWithTemplate,
  runDeterministicRuleChecks,
  summarizePlanStrengths
} from '../rule-engine';
import { loadKnowledgeSetFromDisk } from '../rule-engine/knowledgeDisk';
import { phraseFindingsWithGemini } from '../server/findingWriter';

function makeVersion(): PlanVersion {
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
      setbacksM: { frontM: 0.9, rearM: 2.1, leftSideM: 1.2, rightSideM: 1.2 },
      confidence: 'high'
    },
    rooms: [
      {
        roomId: 'r_bed1',
        name: 'Bedroom 1',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 2.2,
        lengthM: 2.6,
        areaSqM: 5.72,
        ceilingHeightM: 2.9,
        confidence: 'high'
      },
      {
        roomId: 'r_kitchen',
        name: 'Kitchen',
        roomType: 'kitchen',
        floorNumber: 1,
        widthM: 2.8,
        lengthM: 3.0,
        areaSqM: 8.4,
        ceilingHeightM: 2.9,
        confidence: 'high'
      }
    ],
    doors: [],
    windows: [
      {
        windowId: 'w1',
        roomId: 'r_bed1',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: 1.0,
        heightM: 1.2,
        sillHeightM: 0.9,
        areaSqM: 1.2,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        windowId: 'w2',
        roomId: 'r_kitchen',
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
    stairs: [],
    unknownItems: []
  };

  return {
    versionId: 'v1_step6',
    versionNumber: 1,
    parentVersionId: null,
    source: 'owner_confirmation',
    confirmedByOwner: true,
    reason: 'Confirmed for Step 6 test',
    planData,
    createdAt: new Date().toISOString()
  };
}

describe('Step 6 findings, EN/HI/BN templates, AI fallback, builder questions, and rules', () => {
  it('generates valid four-part EN/HI/BN template findings preserving exact numbers, units, and sources', () => {
    const knowledge = loadKnowledgeSetFromDisk('Behala, Kolkata');
    const summary = runDeterministicRuleChecks(makeVersion(), knowledge);

    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      const templated = formatFindingsWithTemplate(summary.findings, lang);
      expect(templated.length).toBe(summary.findings.length);
      for (const f of templated) {
        expect(f.language).toBe(lang);
        expect(validateFinding(f), `${lang}:${f.findingId}`).toEqual({ ok: true });
      }
      const strengths = summarizePlanStrengths(templated, lang);
      expect(strengths.headline.length).toBeGreaterThan(5);
      expect(strengths.highlights.length).toBeGreaterThan(0);
    }

    const questions = collectBuilderQuestions(summary.findings);
    expect(questions.length).toBe(summary.findings.length);
    expect(questions[0].label).toBe('Must fix');
  });

  it('falls back cleanly to deterministic template findings when Gemini key is absent or forced offline', async () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata');
    const summary = runDeterministicRuleChecks(makeVersion(), knowledge);

    const hiResult = await phraseFindingsWithGemini(summary.findings, 'hi', '');
    expect(hiResult.ok).toBe(true);
    expect(hiResult.usedFallback).toBe(true);
    expect(hiResult.findings.length).toBe(summary.findings.length);
    for (const f of hiResult.findings) {
      expect(f.language).toBe('hi');
      expect(validateFinding(f)).toEqual({ ok: true });
    }
  });

  it('keeps Step 6 EN/HI/BN UI strings free of banned words and defines firestore findings rules', () => {
    for (const l of ['en', 'hi', 'bn'] as Lang[]) {
      for (const val of Object.values(COPY[l])) {
        const texts = Array.isArray(val) ? val : [val];
        for (const txt of texts) {
          expect(containsBannedWord(txt), `${l}: ${txt}`).toBeNull();
        }
      }
    }

    const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    expect(rules).toContain(
      'match /sessions/{sessionId}/projects/{projectId}/versions/{versionId}/findings/{findingId}'
    );
    expect(rules).toContain('isValidFinding(');
  });
});
