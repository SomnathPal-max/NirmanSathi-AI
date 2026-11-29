import type {
  Finding,
  FixProposal,
  Lang,
  PlanData,
  PlanVersion,
  WindowSpec
} from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import type { RuleCheckSummary } from './checks';
import type { ParsedKnowledgeSet } from './knowledgeLoader';

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function ceil2(n: number): number {
  return Math.ceil(n * 100 - 1e-9) / 100;
}

function effectiveWindowAreaSqM(w: WindowSpec): number | null {
  if (typeof w.areaSqM === 'number' && w.areaSqM > 0) return r2(w.areaSqM);
  if (typeof w.widthM === 'number' && w.widthM > 0 && typeof w.heightM === 'number' && w.heightM > 0) {
    return r2(w.widthM * w.heightM);
  }
  return null;
}

export interface VersionDiffEntry {
  item: string;
  field: string;
  before: string;
  after: string;
}

/**
 * Generates deterministic single-change fix proposals directly from confirmed PlanData and knowledge/ rules.
 * Wall moves, room footprint resizing, setbacks, and structural items never become automatic fixes —
 * they receive structuralAskEngineer=true ("Talk to your engineer").
 */
export function generateFixProposals(
  version: PlanVersion,
  knowledge: ParsedKnowledgeSet,
  lang: Lang,
  rejectedIds: string[] = [],
  acceptedIds: string[] = []
): FixProposal[] {
  if (!version.confirmedByOwner) {
    return [];
  }

  const proposals: FixProposal[] = [];
  const p = version.planData;
  const rejectedSet = new Set(rejectedIds);
  const acceptedSet = new Set(acceptedIds);

  const statusFor = (id: string): FixProposal['status'] =>
    rejectedSet.has(id) ? 'rejected' : acceptedSet.has(id) ? 'accepted' : 'proposed';

  // 1. Non-structural Check 2 (light_and_air): widen existing qualifying window where area < rule ratio
  const lightRule = knowledge.rules.find((r) => r.checkType === 'light_and_air' && !r.advisoryOnly);
  if (knowledge.areaFound && lightRule && typeof lightRule.minRatio === 'number') {
    for (const room of p.rooms) {
      if (!['habitable', 'bedroom', 'living', 'dining', 'kitchen', 'kitchen_dining'].includes(room.roomType)) {
        continue;
      }
      const roomArea =
        room.areaSqM ?? (room.widthM && room.lengthM ? r2(room.widthM * room.lengthM) : null);
      const qualifyingWins = p.windows.filter(
        (w) => w.roomId === room.roomId && (w.opensTo === 'exterior' || w.opensTo === 'shaft')
      );

      if (qualifyingWins.length === 0) {
        const pid = `eng_c2_${room.roomId}`;
        proposals.push({
          proposalId: pid,
          versionId: version.versionId,
          findingId: `c2_${room.roomId}`,
          structuralAskEngineer: true,
          title:
            lang === 'hi'
              ? `इंजीनियर से बात करें — ${room.name} में बाहरी खिड़की जोड़ना`
              : lang === 'bn'
                ? `ইঞ্জিনিয়ারের সাথে কথা বলুন — ${room.name}-এ বাইরের জানালা যোগ করা`
                : `Talk to your engineer — add outside/shaft opening for ${room.name}`,
          reason:
            lang === 'hi'
              ? `${room.name} में कोई बाहरी खिड़की नहीं है; दीवार में नई खिड़की काटने से पहले इंजीनियर से पूछें (${lightRule.document} — ${lightRule.clause})।`
              : lang === 'bn'
                ? `${room.name}-এ বাইরের জানালা নেই; দেয়ালে নতুন জানালা কাটার আগে ইঞ্জিনিয়ারের সাথে কথা বলুন (${lightRule.document} — ${lightRule.clause})।`
                : `${room.name} has 0 outside/shaft windows. Cutting a new exterior wall opening affects structure — talk to your engineer (${lightRule.document} — ${lightRule.clause}).`,
          change: null,
          status: statusFor(pid)
        });
        continue;
      }

      if (roomArea === null) continue;
      const winAreas = qualifyingWins.map(effectiveWindowAreaSqM);
      if (winAreas.some((a) => a === null)) continue;

      const totalWinSqM = r2(winAreas.reduce((sum: number, v) => sum + (v || 0), 0));
      if (totalWinSqM / roomArea + 1e-9 >= lightRule.minRatio) continue;

      const targetWin = qualifyingWins[0];
      const oldW = r2(targetWin.widthM ?? 0.6);
      const winH = r2(targetWin.heightM ?? 1.2);
      const targetWinSqM = effectiveWindowAreaSqM(targetWin) ?? 0;
      const otherWinsSqM = r2(totalWinSqM - targetWinSqM);
      const requiredTotalSqM = ceil2(roomArea * lightRule.minRatio);
      const neededWinSqM = Math.max(0.05, r2(requiredTotalSqM - otherWinsSqM));
      const newW = Math.max(ceil2(oldW + 0.05), ceil2(neededWinSqM / winH));
      const deltaW = r2(newW - oldW);
      const reqPct = r2(lightRule.minRatio * 100);
      const pid = `fix_win_${targetWin.windowId}`;

      proposals.push({
        proposalId: pid,
        versionId: version.versionId,
        findingId: `c2_${room.roomId}`,
        structuralAskEngineer: false,
        title:
          lang === 'hi'
            ? `${room.name} की खिड़की (${targetWin.windowId}) की चौड़ाई +${deltaW} m बढ़ाकर ${newW} m करें`
            : lang === 'bn'
              ? `${room.name}-এর জানালা (${targetWin.windowId}) +${deltaW} m বাড়িয়ে ${newW} m করুন`
              : `Widen ${room.name} window (${targetWin.windowId}) by +${deltaW} m to ${newW} m`,
        reason:
          lang === 'hi'
            ? `${lightRule.clause} (${lightRule.document}) के अनुसार ${roomArea} sq m कमरे के लिए कम से कम ${requiredTotalSqM} sq m (${reqPct}%) खिड़की क्षेत्रफल चाहिए। चौड़ाई ${oldW} m से ${newW} m (ऊँचाई ${winH} m) करने से यह पूरा हो जाएगा।`
            : lang === 'bn'
              ? `${lightRule.clause} (${lightRule.document}) অনুযায়ী ${roomArea} sq m ঘরের জন্য অন্তত ${requiredTotalSqM} sq m (${reqPct}%) জানালা দরকার। প্রস্থ ${oldW} m থেকে ${newW} m (উচ্চতা ${winH} m) করলে নিয়ম পূরণ হবে।`
              : `${lightRule.clause} (${lightRule.document}) requires at least ${reqPct}% (${requiredTotalSqM} sq m) window area for ${roomArea} sq m ${room.name}. Widening ${targetWin.windowId} from ${oldW} m to ${newW} m (at ${winH} m height) reaches the rule.`,
        change: {
          targetType: 'window',
          targetId: targetWin.windowId,
          field: 'widthM',
          oldValue: oldW,
          newValue: newW,
          unit: 'm'
        },
        status: statusFor(pid)
      });
    }
  }

  // 2. Non-structural Check 3 (ventilation): widen small bathroom/WC ventilator to rule minimum
  const bathRule = knowledge.rules.find(
    (r) => r.checkType === 'ventilation' && r.subject === 'bathroom_wc_opening'
  );
  for (const room of p.rooms) {
    if (!['bathroom', 'wc', 'bathroom_wc'].includes(room.roomType)) continue;
    const qualifying = p.windows.filter(
      (w) => w.roomId === room.roomId && (w.opensTo === 'exterior' || w.opensTo === 'shaft')
    );
    if (qualifying.length === 0) {
      const pid = `eng_c3_${room.roomId}`;
      proposals.push({
        proposalId: pid,
        versionId: version.versionId,
        findingId: `c3_${room.roomId}`,
        structuralAskEngineer: true,
        title:
          lang === 'hi'
            ? `इंजीनियर से बात करें — ${room.name} में वेंटिलेशन छेद जोड़ना`
            : lang === 'bn'
              ? `ইঞ্জিনিয়ারের সাথে কথা বলুন — ${room.name}-এ ভেন্টিলেশন খোলা`
              : `Talk to your engineer — add ventilation opening for ${room.name}`,
        reason:
          lang === 'hi'
            ? `${room.name} में बाहरी या शाफ़्ट वेंटिलेटर नहीं है; नई कटिंग के लिए इंजीनियर की सलाह लें (${bathRule?.document || 'Building Rules'} — ${bathRule?.clause || 'Ask your municipality'})।`
            : lang === 'bn'
              ? `${room.name}-এ বাইরের বা শাফট ভেন্টিলেটর নেই; দেয়ালে নতুন খোলা কাটার জন্য ইঞ্জিনিয়ারের সাথে কথা বলুন (${bathRule?.document || 'Building Rules'} — ${bathRule?.clause || 'Ask your municipality'})।`
              : `${room.name} has 0 exterior/shaft vents. Cutting or planning a duct shaft affects walls/services — talk to your engineer (${bathRule?.document || 'Building Rules'} — ${bathRule?.clause || 'Ask your municipality'}).`,
        change: null,
        status: statusFor(pid)
      });
      continue;
    }

    if (!knowledge.areaFound || !bathRule) continue;
    const win = qualifying[0];
    const oldArea = effectiveWindowAreaSqM(win);
    const oldW = win.widthM !== null ? r2(win.widthM) : null;
    if (oldArea === null || oldW === null) continue;

    const minArea = bathRule.minAreaSqM ?? 0;
    const minSide = bathRule.minWidthM ?? 0;
    if (oldArea >= minArea && oldW >= minSide) continue;

    const winH = r2(win.heightM ?? 0.6);
    const neededFromArea = minArea > 0 ? ceil2(minArea / winH) : 0;
    const newW = Math.max(ceil2(oldW + 0.05), ceil2(minSide), neededFromArea);
    const deltaW = r2(newW - oldW);
    const pid = `fix_vent_${win.windowId}`;

    proposals.push({
      proposalId: pid,
      versionId: version.versionId,
      findingId: `c3_${room.roomId}`,
      structuralAskEngineer: false,
      title:
        lang === 'hi'
          ? `${room.name} वेंटिलेटर (${win.windowId}) +${deltaW} m बढ़ाकर ${newW} m करें`
          : lang === 'bn'
            ? `${room.name} ভেন্টিলেটর (${win.windowId}) +${deltaW} m বাড়িয়ে ${newW} m করুন`
            : `Widen ${room.name} ventilator (${win.windowId}) by +${deltaW} m to ${newW} m`,
      reason:
        lang === 'hi'
          ? `${bathRule.clause} (${bathRule.document}) के लिए कम से कम ${minArea} sq m और ${minSide} m चौड़ाई आवश्यक है। चौड़ाई ${oldW} m से ${newW} m (ऊँचाई ${winH} m) करने से यह पूरा होगा।`
          : lang === 'bn'
            ? `${bathRule.clause} (${bathRule.document}) অনুযায়ী অন্তত ${minArea} sq m ও ${minSide} m প্রস্থ দরকার। প্রস্থ ${oldW} m থেকে ${newW} m করলে নিয়ম পূরণ হবে।`
            : `${bathRule.clause} (${bathRule.document}) requires at least ${minArea} sq m and ${minSide} m width. Widening ventilator ${win.windowId} from ${oldW} m to ${newW} m (${winH} m height) meets the rule.`,
      change: {
        targetType: 'window',
        targetId: win.windowId,
        field: 'widthM',
        oldValue: oldW,
        newValue: newW,
        unit: 'm'
      },
      status: statusFor(pid)
    });
  }

  // 3. Non-structural Check 4 (stairs): adjust step riser or tread inside existing flight; stair width/headroom stay "Talk to your engineer"
  const nbcStairRule = knowledge.rules.find(
    (r) => r.checkType === 'stairs' && r.subject === 'stair_dimensions_nbc'
  );
  if (nbcStairRule) {
    for (const stair of p.stairs) {
      if (stair.riserM !== null && nbcStairRule.maxRiserM !== undefined && stair.riserM > nbcStairRule.maxRiserM) {
        const oldR = r2(stair.riserM);
        const newR = r2(nbcStairRule.maxRiserM);
        const pid = `fix_stair_riser_${stair.stairId}`;
        proposals.push({
          proposalId: pid,
          versionId: version.versionId,
          findingId: `c4_${stair.stairId}`,
          structuralAskEngineer: false,
          title:
            lang === 'hi'
              ? `सीढ़ी (${stair.stairId}) का राइज़र ${oldR} m से घटाकर ${newR} m करें`
              : lang === 'bn'
                ? `সিঁড়ির (${stair.stairId}) রাইজার ${oldR} m থেকে কমিয়ে ${newR} m করুন`
                : `Lower stair (${stair.stairId}) step riser from ${oldR} m to ${newR} m`,
          reason:
            lang === 'hi'
              ? `${nbcStairRule.clause} (${nbcStairRule.document}) के अनुसार अधिकतम राइज़र ${newR} m होना चाहिए (अभी ${oldR} m है)।`
              : lang === 'bn'
                ? `${nbcStairRule.clause} (${nbcStairRule.document}) অনুযায়ী সর্বোচ্চ রাইজার ${newR} m (বর্তমানে ${oldR} m)।`
                : `${nbcStairRule.clause} (${nbcStairRule.document}) sets max riser height at ${newR} m (currently ${oldR} m).`,
          change: {
            targetType: 'stair',
            targetId: stair.stairId,
            field: 'riserM',
            oldValue: oldR,
            newValue: newR,
            unit: 'm'
          },
          status: statusFor(pid)
        });
      }

      if (stair.treadM !== null && nbcStairRule.minTreadM !== undefined && stair.treadM < nbcStairRule.minTreadM) {
        const oldT = r2(stair.treadM);
        const newT = r2(nbcStairRule.minTreadM);
        const pid = `fix_stair_tread_${stair.stairId}`;
        proposals.push({
          proposalId: pid,
          versionId: version.versionId,
          findingId: `c4_${stair.stairId}`,
          structuralAskEngineer: false,
          title:
            lang === 'hi'
              ? `सीढ़ी (${stair.stairId}) का ट्रेड ${oldT} m से बढ़ाकर ${newT} m करें`
              : lang === 'bn'
                ? `সিঁড়ির (${stair.stairId}) ট্রেড ${oldT} m থেকে বাড়িয়ে ${newT} m করুন`
                : `Widen stair (${stair.stairId}) step tread from ${oldT} m to ${newT} m`,
          reason:
            lang === 'hi'
              ? `${nbcStairRule.clause} (${nbcStairRule.document}) के अनुसार न्यूनतम ट्रेड गहराई ${newT} m चाहिए (अभी ${oldT} m है)।`
              : lang === 'bn'
                ? `${nbcStairRule.clause} (${nbcStairRule.document}) অনুযায়ী ন্যূনতম ট্রেড ${newT} m (বর্তমানে ${oldT} m)।`
                : `${nbcStairRule.clause} (${nbcStairRule.document}) requires min tread depth ${newT} m (currently ${oldT} m).`,
          change: {
            targetType: 'stair',
            targetId: stair.stairId,
            field: 'treadM',
            oldValue: oldT,
            newValue: newT,
            unit: 'm'
          },
          status: statusFor(pid)
        });
      }
    }
  }

  return proposals.filter(
    (prop) => !containsBannedWord(prop.title) && !containsBannedWord(prop.reason)
  );
}

/**
 * Enhances a proposal list with structural / wall-moving findings marked "Talk to your engineer"
 * so the owner sees why room walls, setbacks, and columns/beams cannot be auto-changed.
 */
export function collectStructuralTalkToEngineerItems(
  summary: RuleCheckSummary,
  lang: Lang
): FixProposal[] {
  const out: FixProposal[] = [];
  for (const f of summary.findings) {
    const isWallOrStructure =
      f.checkName === 'structure' ||
      (f.checkName === 'room_size' && f.label === 'Must fix') ||
      (f.checkName === 'setbacks' && f.label === 'Must fix');

    if (!isWallOrStructure) continue;
    out.push({
      proposalId: `eng_${f.findingId}`,
      versionId: summary.versionId,
      findingId: f.findingId,
      structuralAskEngineer: true,
      title:
        lang === 'hi'
          ? `इंजीनियर से बात करें — ${f.checkName.replace(/_/g, ' ')}`
          : lang === 'bn'
            ? `ইঞ্জিনিয়ারের সাথে কথা বলুন — ${f.checkName.replace(/_/g, ' ')}`
            : `Talk to your engineer — ${f.checkName.replace(/_/g, ' ')}`,
      reason:
        lang === 'hi'
          ? `दीवार हिलाना, नींव/कॉलम या बाहरी सेटबैक बदलना संरचना से जुड़ा काम है। ${f.plainReason} (${f.sourceDocument} — ${f.sourceClause})`
          : lang === 'bn'
            ? `দেয়াল সরানো, কলাম/বিম বা বাইরের সেটব্যাক বদলানো কাঠামোগত বিষয়। ${f.plainReason} (${f.sourceDocument} — ${f.sourceClause})`
            : `Wall moves, room resizing, exterior footprint setbacks, and structure are never proposed automatically — talk to your engineer. ${f.plainReason} (${f.sourceDocument} — ${f.sourceClause})`,
      change: null,
      status: 'proposed'
    });
  }
  return out;
}

/** Applies a single non-structural FixProposal to a deep copy of PlanData without mutating the source. */
export function applyFixProposalToPlanData(
  planData: PlanData,
  proposal: FixProposal
): PlanData {
  if (proposal.structuralAskEngineer || !proposal.change) {
    throw new Error('CANNOT_APPLY_STRUCTURAL_PROPOSAL');
  }
  const cloned: PlanData = JSON.parse(JSON.stringify(planData));
  const ch = proposal.change;

  if (ch.targetType === 'window' && typeof ch.newValue === 'number') {
    cloned.windows = cloned.windows.map((w) => {
      if (w.windowId !== ch.targetId) return w;
      const next = { ...w, confidence: 'high' as const };
      if (ch.field === 'widthM') {
        next.widthM = r2(ch.newValue as number);
        if (next.heightM !== null) {
          next.areaSqM = r2(next.widthM * next.heightM);
        }
      } else if (ch.field === 'heightM') {
        next.heightM = r2(ch.newValue as number);
        if (next.widthM !== null) {
          next.areaSqM = r2(next.widthM * next.heightM);
        }
      }
      return next;
    });
  } else if (ch.targetType === 'stair' && typeof ch.newValue === 'number') {
    cloned.stairs = cloned.stairs.map((s) => {
      if (s.stairId !== ch.targetId) return s;
      const next = { ...s, confidence: 'high' as const };
      if (ch.field === 'riserM') next.riserM = r2(ch.newValue as number);
      if (ch.field === 'treadM') next.treadM = r2(ch.newValue as number);
      if (ch.field === 'widthM') next.widthM = r2(ch.newValue as number);
      return next;
    });
  } else if (ch.targetType === 'door' && typeof ch.newValue === 'number') {
    cloned.doors = cloned.doors.map((d) =>
      d.doorId === ch.targetId && ch.field === 'widthM'
        ? { ...d, widthM: r2(ch.newValue as number), confidence: 'high' as const }
        : d
    );
  }

  return cloned;
}

const RANK: Record<Finding['label'], number> = {
  'Looks fine': 0,
  'Ask engineer': 1,
  'Must fix': 2
};

/** Detects newly introduced or worsened problems after applying a fix and re-running all 6 checks. */
export function detectPlanRegressions(
  prevSummary: RuleCheckSummary,
  nextSummary: RuleCheckSummary
): Finding[] {
  const prevMap = new Map(prevSummary.findings.map((f) => [f.findingId, f]));
  const regressions: Finding[] = [];

  for (const nextF of nextSummary.findings) {
    const prevF = prevMap.get(nextF.findingId);
    if (!prevF) {
      if (nextF.label === 'Must fix') regressions.push(nextF);
      continue;
    }
    if (RANK[nextF.label] > RANK[prevF.label]) {
      regressions.push(nextF);
    }
  }
  return regressions;
}

/** Computes owner-readable measurement diffs (with units) between any two confirmed versions. */
export function comparePlanVersions(
  olderVer: PlanVersion,
  newerVer: PlanVersion
): VersionDiffEntry[] {
  const diffs: VersionDiffEntry[] = [];
  const a = olderVer.planData;
  const b = newerVer.planData;

  for (const bw of b.windows) {
    const aw = a.windows.find((x) => x.windowId === bw.windowId);
    if (!aw) {
      diffs.push({
        item: `Window ${bw.windowId}`,
        field: 'added',
        before: '—',
        after: `${bw.widthM ?? '?'} m × ${bw.heightM ?? '?'} m`
      });
      continue;
    }
    if (aw.widthM !== bw.widthM) {
      diffs.push({
        item: `Window ${bw.windowId}`,
        field: 'Width (m)',
        before: `${aw.widthM ?? 'N/A'} m`,
        after: `${bw.widthM ?? 'N/A'} m`
      });
    }
    if (aw.areaSqM !== bw.areaSqM) {
      diffs.push({
        item: `Window ${bw.windowId}`,
        field: 'Area (sq m)',
        before: `${aw.areaSqM ?? 'N/A'} sq m`,
        after: `${bw.areaSqM ?? 'N/A'} sq m`
      });
    }
  }

  for (const bs of b.stairs) {
    const as = a.stairs.find((x) => x.stairId === bs.stairId);
    if (!as) continue;
    if (as.riserM !== bs.riserM) {
      diffs.push({
        item: `Stair ${bs.stairId}`,
        field: 'Riser (m)',
        before: `${as.riserM ?? 'N/A'} m`,
        after: `${bs.riserM ?? 'N/A'} m`
      });
    }
    if (as.treadM !== bs.treadM) {
      diffs.push({
        item: `Stair ${bs.stairId}`,
        field: 'Tread (m)',
        before: `${as.treadM ?? 'N/A'} m`,
        after: `${bs.treadM ?? 'N/A'} m`
      });
    }
    if (as.widthM !== bs.widthM) {
      diffs.push({
        item: `Stair ${bs.stairId}`,
        field: 'Width (m)',
        before: `${as.widthM ?? 'N/A'} m`,
        after: `${bs.widthM ?? 'N/A'} m`
      });
    }
  }

  for (const br of b.rooms) {
    const ar = a.rooms.find((x) => x.roomId === br.roomId);
    if (!ar) continue;
    if (ar.areaSqM !== br.areaSqM) {
      diffs.push({
        item: br.name,
        field: 'Area (sq m)',
        before: `${ar.areaSqM ?? 'N/A'} sq m`,
        after: `${br.areaSqM ?? 'N/A'} sq m`
      });
    }
  }

  return diffs;
}
