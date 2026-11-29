import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Lang, PlanData, PlanVersion } from '../contract/types';
import { containsBannedWord, validatePlanData } from '../contract/validators';
import { COPY } from '../app/i18n';
import { buildConfirmedPlanVersion } from '../app/lib/planVersions';
import {
  applyFixProposalToPlanData,
  collectStructuralTalkToEngineerItems,
  comparePlanVersions,
  detectPlanRegressions,
  generateFixProposals,
  runDeterministicRuleChecks
} from '../rule-engine';
import { loadKnowledgeSetFromDisk } from '../rule-engine/knowledgeDisk';

function makeMultiMistakeVersion(): PlanVersion {
  const planData: PlanData = {
    floorsCount: 2,
    areaContext: 'Kolkata',
    northDirectionDeg: 0,
    northConfidence: 'high',
    plot: { widthM: 9.14, depthM: 9.14, areaSqM: 83.54, confidence: 'high' },
    buildingOutline: {
      widthM: 7.5,
      depthM: 7.0,
      footprintSqM: 52.5,
      buildingHeightM: 6.2,
      setbacksM: { frontM: 0.8, rearM: 2.0, leftSideM: 1.2, rightSideM: 1.2 },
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
      },
      {
        roomId: 'r_bath1',
        name: 'Bathroom 1',
        roomType: 'bathroom',
        floorNumber: 1,
        widthM: 1.5,
        lengthM: 2.0,
        areaSqM: 3.0,
        ceilingHeightM: 2.6,
        confidence: 'high'
      }
    ],
    doors: [],
    windows: [
      {
        windowId: 'w_bed',
        roomId: 'r_bed1',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: 0.8,
        heightM: 1.0,
        sillHeightM: 0.9,
        areaSqM: 0.8,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        windowId: 'w_bath',
        roomId: 'r_bath1',
        wallSide: 'E',
        opensTo: 'exterior',
        widthM: 0.25,
        heightM: 0.5,
        sillHeightM: 1.5,
        areaSqM: 0.125,
        positionRatio: 0.5,
        confidence: 'high'
      }
    ],
    stairs: [
      {
        stairId: 's1',
        widthM: 1.0,
        riserM: 0.21,
        treadM: 0.22,
        headroomM: 2.2,
        confidence: 'high'
      }
    ],
    unknownItems: []
  };

  return {
    versionId: 'v1_base',
    versionNumber: 1,
    parentVersionId: null,
    source: 'owner_confirmation',
    confirmedByOwner: true,
    reason: 'Initial plan v1',
    planData,
    createdAt: '2026-11-29T00:00:00Z'
  };
}

describe('Step 9: Fixes, immutable versions, re-run checks, undo & compare', () => {
  it('generates non-structural single-change fixes strictly from knowledge/ and keeps structure/setbacks as Talk to engineer', () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata', path.resolve(__dirname, '..', 'knowledge'));
    const v1 = makeMultiMistakeVersion();
    const summary1 = runDeterministicRuleChecks(v1, knowledge, { locationLabel: 'Kolkata' });

    const proposals = generateFixProposals(v1, knowledge, 'en');
    const structural = collectStructuralTalkToEngineerItems(summary1, 'en');

    // Should propose Bedroom window widen, Bathroom vent widen, Stair riser lower, Stair tread widen
    expect(proposals.length).toBeGreaterThanOrEqual(4);
    expect(proposals.every((p) => !p.structuralAskEngineer && p.change !== null)).toBe(true);

    // Front setback deficit + structural boundary stay "Talk to your engineer" (never wall/footprint edits)
    expect(structural.some((s) => s.findingId === 'c5_setbacks' && s.structuralAskEngineer)).toBe(true);
    expect(structural.some((s) => s.findingId === 'c_structure_boundary' && s.structuralAskEngineer)).toBe(
      true
    );

    for (const item of [...proposals, ...structural]) {
      expect(containsBannedWord(item.title)).toBeNull();
      expect(containsBannedWord(item.reason)).toBeNull();
    }
  });

  it('creates immutable child versions (leaving v1 untouched), resolves findings on re-run, and compares diffs', () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata', path.resolve(__dirname, '..', 'knowledge'));
    const v1 = makeMultiMistakeVersion();
    const proposals1 = generateFixProposals(v1, knowledge, 'en');

    // 1. Accept bedroom window widening
    const winFix = proposals1.find((p) => p.proposalId === 'fix_win_w_bed')!;
    const v2Plan = applyFixProposalToPlanData(v1.planData, winFix);
    expect(validatePlanData(v2Plan).ok).toBe(true);
    // Verify original v1 stayed untouched
    expect(v1.planData.windows[0].widthM).toBe(0.8);

    const v2 = buildConfirmedPlanVersion({
      planData: v2Plan,
      parentVersionId: v1.versionId,
      existingVersionCount: 1,
      reason: winFix.title,
      source: 'accepted_fix'
    });
    expect(v2.versionNumber).toBe(2);
    expect(v2.parentVersionId).toBe(v1.versionId);

    const summary2 = runDeterministicRuleChecks(v2, knowledge, { locationLabel: 'Kolkata' });
    expect(summary2.findings.find((f) => f.findingId === 'c2_r_bed1')?.label).toBe('Looks fine');

    // 2. Accept bathroom ventilator widening -> creates v3 pointing to v2
    const proposals2 = generateFixProposals(v2, knowledge, 'en');
    const ventFix = proposals2.find((p) => p.proposalId === 'fix_vent_w_bath')!;
    const v3Plan = applyFixProposalToPlanData(v2.planData, ventFix);
    const v3 = buildConfirmedPlanVersion({
      planData: v3Plan,
      parentVersionId: v2.versionId,
      existingVersionCount: 2,
      reason: ventFix.title,
      source: 'accepted_fix'
    });
    const summary3 = runDeterministicRuleChecks(v3, knowledge, { locationLabel: 'Kolkata' });
    expect(summary3.findings.find((f) => f.findingId === 'c3_r_bath1')?.label).toBe('Looks fine');

    // Compare v1 vs v3
    const diffs = comparePlanVersions(v1, v3);
    expect(diffs.some((d) => d.item === 'Window w_bed' && d.field === 'Width (m)')).toBe(true);
    expect(diffs.some((d) => d.item === 'Window w_bath' && d.field === 'Width (m)')).toBe(true);

    // Reject leaves plan data unchanged
    const rejectedProposals = generateFixProposals(v3, knowledge, 'en', ['fix_stair_riser_s1']);
    expect(rejectedProposals.find((p) => p.proposalId === 'fix_stair_riser_s1')?.status).toBe(
      'rejected'
    );
    expect(v3.planData.stairs[0].riserM).toBe(0.21);
  });

  it('detects new/worsened findings (regressions) and supports non-destructive Undo back to v1', () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata', path.resolve(__dirname, '..', 'knowledge'));
    const v1 = makeMultiMistakeVersion();
    const s1 = runDeterministicRuleChecks(v1, knowledge, { locationLabel: 'Kolkata' });

    // Simulate a manual fix/edit version introducing a broken room width regression
    const regressedPlan: PlanData = JSON.parse(JSON.stringify(v1.planData));
    regressedPlan.rooms[0].widthM = 2.0; // below 2.4 m rule
    const vBad = buildConfirmedPlanVersion({
      planData: regressedPlan,
      parentVersionId: v1.versionId,
      existingVersionCount: 1,
      reason: 'Simulated regression',
      source: 'accepted_fix'
    });
    const sBad = runDeterministicRuleChecks(vBad, knowledge, { locationLabel: 'Kolkata' });
    const regs = detectPlanRegressions(s1, sBad);
    expect(regs.some((r) => r.findingId === 'c1_r_bed1' && r.label === 'Must fix')).toBe(true);

    // Undo creates v3 restoring v1 plan data while keeping v1 and v2 untouched
    const vUndo = buildConfirmedPlanVersion({
      planData: JSON.parse(JSON.stringify(v1.planData)),
      parentVersionId: vBad.versionId,
      existingVersionCount: 2,
      reason: 'Undo v2 -> restored v1',
      source: 'undo_revert'
    });
    const sUndo = runDeterministicRuleChecks(vUndo, knowledge, { locationLabel: 'Kolkata' });
    expect(sUndo.findings.find((f) => f.findingId === 'c1_r_bed1')?.label).toBe('Looks fine');
  });

  it('keeps zero banned words across Step 9 EN/HI/BN i18n strings and includes proposals rules', () => {
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const [k, v] of Object.entries(COPY[lang])) {
        const txt = Array.isArray(v) ? v.join(' ') : String(v);
        expect(containsBannedWord(txt), `Banned word in COPY.${lang}.${k}`).toBeNull();
      }
    }
    const rules = fs.readFileSync(path.resolve(__dirname, '..', 'firestore.rules'), 'utf8');
    expect(rules).toContain('match /proposals/{proposalId}');
  });
});
