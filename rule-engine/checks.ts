import * as SunCalc from 'suncalc';
import type {
  BuildingOutlineSpec,
  CheckName,
  Finding,
  FindingLabel,
  FindingMeasurement,
  KnowledgeRuleEntry,
  PlanVersion,
  RoomSpec,
  StairSpec,
  WallSide,
  WindowSpec
} from '../contract/types';
import {
  ASK_MUNICIPALITY,
  mapRoomTypeToRuleSubject,
  type ParsedKnowledgeSet
} from './knowledgeLoader';

export interface RuleEngineOptions {
  lat?: number;
  lng?: number;
  locationLabel?: string;
  referenceDate?: Date;
}

export interface RuleCheckSummary {
  versionId: string;
  versionNumber: number;
  areaLabel: string;
  areaFound: boolean;
  findings: Finding[];
  counts: {
    mustFix: number;
    askEngineer: number;
    looksFine: number;
  };
}

const KOLKATA_LAT = 22.5726;
const KOLKATA_LNG = 88.3639;

function r2(val: number): number {
  return Math.round(val * 100) / 100;
}

function makeFinding(params: {
  id: string;
  versionId: string;
  checkName: CheckName;
  label: FindingLabel;
  plainReason: string;
  sourceDocument: string;
  sourceClause: string;
  builderQuestion: string;
  numbersUsed?: FindingMeasurement[];
  positiveNote?: string;
}): Finding {
  return {
    findingId: params.id,
    versionId: params.versionId,
    checkName: params.checkName,
    label: params.label,
    plainReason: params.plainReason,
    sourceDocument: params.sourceDocument,
    sourceClause: params.sourceClause,
    builderQuestion: params.builderQuestion,
    numbersUsed: params.numbersUsed || [],
    positiveNote: params.positiveNote || '',
    language: 'en',
    siteHintNotes: []
  };
}

function effectiveWindowAreaSqM(w: WindowSpec): number | null {
  if (typeof w.areaSqM === 'number' && w.areaSqM > 0) return r2(w.areaSqM);
  if (
    typeof w.widthM === 'number' &&
    w.widthM > 0 &&
    typeof w.heightM === 'number' &&
    w.heightM > 0
  ) {
    return r2(w.widthM * w.heightM);
  }
  return null;
}

function effectiveRoomAreaSqM(room: RoomSpec): number | null {
  if (typeof room.areaSqM === 'number' && room.areaSqM > 0) return r2(room.areaSqM);
  if (
    typeof room.widthM === 'number' &&
    room.widthM > 0 &&
    typeof room.lengthM === 'number' &&
    room.lengthM > 0
  ) {
    return r2(room.widthM * room.lengthM);
  }
  return null;
}

function effectiveRoomShortSideM(room: RoomSpec): number | null {
  if (
    typeof room.widthM === 'number' &&
    room.widthM > 0 &&
    typeof room.lengthM === 'number' &&
    room.lengthM > 0
  ) {
    return r2(Math.min(room.widthM, room.lengthM));
  }
  return null;
}

function selectHeightTierRule(
  tiers: KnowledgeRuleEntry[],
  buildingHeightM: number
): KnowledgeRuleEntry | null {
  const sorted = [...tiers]
    .filter((t) => typeof t.maxBuildingHeightM === 'number')
    .sort((a, b) => (a.maxBuildingHeightM ?? Infinity) - (b.maxBuildingHeightM ?? Infinity));
  for (const tier of sorted) {
    const cap = tier.maxBuildingHeightM ?? Infinity;
    if (buildingHeightM <= cap) return tier;
  }
  return null;
}

function checkRoomSizes(
  versionId: string,
  rooms: RoomSpec[],
  knowledge: ParsedKnowledgeSet
): Finding[] {
  const findings: Finding[] = [];
  const roomRules = knowledge.rules.filter((r) => r.checkType === 'room_size');

  for (const room of rooms) {
    const subject = mapRoomTypeToRuleSubject(room.roomType);
    if (!subject) continue;

    if (!knowledge.areaFound || roomRules.length === 0) {
      findings.push(
        makeFinding({
          id: `c1_${room.roomId}`,
          versionId,
          checkName: 'room_size',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — no written minimum room-size rule was found in knowledge/ for "${knowledge.areaLabel}" to check ${room.name}.`,
          sourceDocument: 'Knowledge Folder Coverage',
          sourceClause: ASK_MUNICIPALITY,
          builderQuestion: `What are the local municipal minimum area (sq m) and width (m) rules for ${room.name} in ${knowledge.areaLabel}?`
        })
      );
      continue;
    }

    const rule = roomRules.find((r) => r.subject === subject);
    if (!rule) {
      findings.push(
        makeFinding({
          id: `c1_${room.roomId}`,
          versionId,
          checkName: 'room_size',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — no room-size rule entry was found in knowledge/ for room type "${room.roomType}" (${room.name}).`,
          sourceDocument: 'Knowledge Folder Coverage',
          sourceClause: ASK_MUNICIPALITY,
          builderQuestion: `Which municipal size rule applies to ${room.name} (${room.roomType})?`
        })
      );
      continue;
    }

    const areaSqM = effectiveRoomAreaSqM(room);
    const shortSideM = effectiveRoomShortSideM(room);

    if (areaSqM === null || shortSideM === null) {
      findings.push(
        makeFinding({
          id: `c1_${room.roomId}`,
          versionId,
          checkName: 'room_size',
          label: 'Ask engineer',
          plainReason: `${room.name} is missing confirmed width (m) or length (m), so it could not be compared with the minimum ${rule.minAreaSqM ?? '?'} sq m rule.`,
          sourceDocument: rule.document,
          sourceClause: rule.clause,
          builderQuestion: `What are the exact interior width and length (in m) of ${room.name}?`,
          numbersUsed:
            rule.minAreaSqM !== undefined
              ? [{ label: 'Minimum area', value: rule.minAreaSqM, unit: 'sq m' }]
              : []
        })
      );
      continue;
    }

    const issues: string[] = [];
    const measurements: FindingMeasurement[] = [
      { label: `${room.name} area`, value: areaSqM, unit: 'sq m' }
    ];

    if (rule.minAreaSqM !== undefined && areaSqM < rule.minAreaSqM) {
      issues.push(
        `floor area is ${areaSqM} sq m, below the minimum ${rule.minAreaSqM} sq m`
      );
      measurements.push({ label: 'Rule minimum area', value: rule.minAreaSqM, unit: 'sq m' });
    }
    if (rule.minWidthM !== undefined && shortSideM < rule.minWidthM) {
      issues.push(
        `shorter side is ${shortSideM} m, below the minimum ${rule.minWidthM} m`
      );
      measurements.push({ label: `${room.name} width`, value: shortSideM, unit: 'm' });
      measurements.push({ label: 'Rule minimum width', value: rule.minWidthM, unit: 'm' });
    }
    if (
      rule.minHeightM !== undefined &&
      room.ceilingHeightM !== null &&
      room.ceilingHeightM < rule.minHeightM
    ) {
      const ch = r2(room.ceilingHeightM);
      issues.push(
        `ceiling height is ${ch} m, below the minimum ${rule.minHeightM} m`
      );
      measurements.push({ label: `${room.name} ceiling height`, value: ch, unit: 'm' });
      measurements.push({ label: 'Rule minimum ceiling height', value: rule.minHeightM, unit: 'm' });
    }

    if (issues.length > 0) {
      findings.push(
        makeFinding({
          id: `c1_${room.roomId}`,
          versionId,
          checkName: 'room_size',
          label: 'Must fix',
          plainReason: `${room.name}: ${issues.join(' and ')}.`,
          sourceDocument: rule.document,
          sourceClause: rule.clause,
          builderQuestion: `Can we widen or reshape ${room.name} so it meets at least ${rule.minAreaSqM ?? areaSqM} sq m${rule.minWidthM ? ` and ${rule.minWidthM} m minimum side` : ''}?`,
          numbersUsed: measurements
        })
      );
    } else {
      const passNotes: string[] = [
        `${room.name} measures ${areaSqM} sq m (minimum ${rule.minAreaSqM ?? 'N/A'} sq m)`
      ];
      if (rule.minWidthM !== undefined) {
        passNotes.push(`shorter side ${shortSideM} m (minimum ${rule.minWidthM} m)`);
        measurements.push({ label: `${room.name} width`, value: shortSideM, unit: 'm' });
        measurements.push({ label: 'Minimum width', value: rule.minWidthM, unit: 'm' });
      }
      if (rule.minAreaSqM !== undefined) {
        measurements.push({ label: 'Minimum area', value: rule.minAreaSqM, unit: 'sq m' });
      }
      findings.push(
        makeFinding({
          id: `c1_${room.roomId}`,
          versionId,
          checkName: 'room_size',
          label: 'Looks fine',
          plainReason: `${passNotes.join(', ')}.`,
          sourceDocument: rule.document,
          sourceClause: rule.clause,
          builderQuestion: `Please confirm clear internal finish dimensions will remain at least ${shortSideM} m wide.`,
          numbersUsed: measurements,
          positiveNote: `${room.name} meets the floor space dimensions in ${rule.clause}.`
        })
      );
    }
  }

  return findings;
}

function checkLightAndAir(
  versionId: string,
  rooms: RoomSpec[],
  windows: WindowSpec[],
  knowledge: ParsedKnowledgeSet
): Finding[] {
  const findings: Finding[] = [];
  const primaryRule = knowledge.rules.find(
    (r) => r.checkType === 'light_and_air' && !r.advisoryOnly
  );
  const advisoryRule = knowledge.rules.find(
    (r) => r.checkType === 'light_and_air' && r.advisoryOnly
  );

  const habitableOrKitchen = rooms.filter((r) =>
    ['habitable', 'bedroom', 'living', 'dining', 'kitchen', 'kitchen_dining'].includes(r.roomType)
  );

  for (const room of habitableOrKitchen) {
    if (!knowledge.areaFound || !primaryRule || primaryRule.minRatio === undefined) {
      findings.push(
        makeFinding({
          id: `c2_${room.roomId}`,
          versionId,
          checkName: 'light_and_air',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — no written window-to-floor light and air ratio rule was found in knowledge/ for ${knowledge.areaLabel} to check ${room.name}.`,
          sourceDocument: 'Knowledge Folder Coverage',
          sourceClause: ASK_MUNICIPALITY,
          builderQuestion: `What window-to-floor ratio is required for ${room.name} in ${knowledge.areaLabel}?`
        })
      );
      continue;
    }

    const roomArea = effectiveRoomAreaSqM(room);
    const qualifyingWins = windows.filter(
      (w) => w.roomId === room.roomId && (w.opensTo === 'exterior' || w.opensTo === 'shaft')
    );

    if (qualifyingWins.length === 0) {
      findings.push(
        makeFinding({
          id: `c2_${room.roomId}`,
          versionId,
          checkName: 'light_and_air',
          label: 'Must fix',
          plainReason: `${room.name} has 0 windows opening to outside air or an open ventilation shaft, while ${primaryRule.clause} requires ${r2(primaryRule.minRatio * 100)}% of floor area.`,
          sourceDocument: primaryRule.document,
          sourceClause: primaryRule.clause,
          builderQuestion: `Where will ${room.name} get an outside or ventilation-shaft window to provide daylight and fresh air?`,
          numbersUsed: [
            { label: 'Exterior/shaft windows', value: 0, unit: 'sq m' },
            { label: 'Required window share', value: r2(primaryRule.minRatio * 100), unit: 'percent' }
          ]
        })
      );
      continue;
    }

    const winAreas = qualifyingWins.map(effectiveWindowAreaSqM);
    if (roomArea === null || winAreas.some((a) => a === null)) {
      findings.push(
        makeFinding({
          id: `c2_${room.roomId}`,
          versionId,
          checkName: 'light_and_air',
          label: 'Ask engineer',
          plainReason: `${room.name} shows ${qualifyingWins.length} exterior/shaft window(s), but exact window width/height (m) are missing on the drawing, so the ${r2(primaryRule.minRatio * 100)}% light-and-air rule could not be calculated.`,
          sourceDocument: primaryRule.document,
          sourceClause: primaryRule.clause,
          builderQuestion: `What will be the openable width and height (in m) of each window in ${room.name}?`,
          numbersUsed: [
            { label: 'Required minimum window share', value: r2(primaryRule.minRatio * 100), unit: 'percent' }
          ]
        })
      );
      continue;
    }

    const totalWinSqM = r2(winAreas.reduce((sum: number, v) => sum + (v || 0), 0));
    const ratioPct = r2((totalWinSqM / roomArea) * 100);
    const minReqPct = r2(primaryRule.minRatio * 100);

    if (totalWinSqM / roomArea + 1e-9 < primaryRule.minRatio) {
      findings.push(
        makeFinding({
          id: `c2_${room.roomId}`,
          versionId,
          checkName: 'light_and_air',
          label: 'Must fix',
          plainReason: `${room.name} has ${totalWinSqM} sq m of exterior/shaft windows across ${roomArea} sq m floor area (${ratioPct}%), below the required ${minReqPct}%.`,
          sourceDocument: primaryRule.document,
          sourceClause: primaryRule.clause,
          builderQuestion: `Can we increase the window size in ${room.name} above ${r2(roomArea * primaryRule.minRatio)} sq m total openable area?`,
          numbersUsed: [
            { label: 'Total window area', value: totalWinSqM, unit: 'sq m' },
            { label: 'Room area', value: roomArea, unit: 'sq m' },
            { label: 'Window share', value: ratioPct, unit: 'percent' },
            { label: 'Required share', value: minReqPct, unit: 'percent' }
          ]
        })
      );
    } else {
      const advisoryPct =
        advisoryRule?.minRatio !== undefined ? r2(advisoryRule.minRatio * 100) : null;
      const comfortLine =
        advisoryPct !== null && ratioPct < advisoryPct && advisoryRule
          ? ` Advisory comfort note: ${advisoryRule.document} suggests ${advisoryPct}% openable window area in warm-humid climates.`
          : '';
      findings.push(
        makeFinding({
          id: `c2_${room.roomId}`,
          versionId,
          checkName: 'light_and_air',
          label: 'Looks fine',
          plainReason: `${room.name} has ${totalWinSqM} sq m of outside/shaft windows (${ratioPct}% of ${roomArea} sq m), meeting the ${minReqPct}% minimum.${comfortLine}`,
          sourceDocument: primaryRule.document,
          sourceClause: primaryRule.clause,
          builderQuestion: `Please confirm the full ${totalWinSqM} sq m window opening uses sliding/casement frames that actually open to outside air.`,
          numbersUsed: [
            { label: 'Total window area', value: totalWinSqM, unit: 'sq m' },
            { label: 'Window share', value: ratioPct, unit: 'percent' },
            { label: 'Room area', value: roomArea, unit: 'sq m' },
            { label: 'Required share', value: minReqPct, unit: 'percent' }
          ],
          positiveNote: `${room.name} gets adequate daylight and air openings.`
        })
      );
    }
  }

  return findings;
}

function checkVentilation(
  versionId: string,
  rooms: RoomSpec[],
  windows: WindowSpec[],
  buildingOutline: BuildingOutlineSpec,
  knowledge: ParsedKnowledgeSet
): Finding[] {
  const findings: Finding[] = [];
  const bathOpeningRule = knowledge.rules.find(
    (r) => r.checkType === 'ventilation' && r.subject === 'bathroom_wc_opening'
  );
  const indivShaftRules = knowledge.rules.filter(
    (r) => r.checkType === 'ventilation' && r.subject === 'individual_vent_shaft'
  );

  const wetOrKitchenRooms = rooms.filter((r) =>
    ['bathroom', 'wc', 'bathroom_wc', 'kitchen', 'kitchen_dining'].includes(r.roomType)
  );

  for (const room of wetOrKitchenRooms) {
    const isBath = ['bathroom', 'wc', 'bathroom_wc'].includes(room.roomType);
    const qualifying = windows.filter(
      (w) => w.roomId === room.roomId && (w.opensTo === 'exterior' || w.opensTo === 'shaft')
    );

    const refDoc = bathOpeningRule?.document || indivShaftRules[0]?.document || 'Knowledge Rules';
    const refClause = bathOpeningRule?.clause || indivShaftRules[0]?.clause || ASK_MUNICIPALITY;

    if (!knowledge.areaFound && !bathOpeningRule) {
      findings.push(
        makeFinding({
          id: `c3_${room.roomId}`,
          versionId,
          checkName: 'ventilation',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — no written bathroom/kitchen ventilation rules exist in knowledge/ for ${knowledge.areaLabel} (${room.name}).`,
          sourceDocument: 'Knowledge Folder Coverage',
          sourceClause: ASK_MUNICIPALITY,
          builderQuestion: `What ventilation opening size (sq m) is required for ${room.name} in ${knowledge.areaLabel}?`
        })
      );
      continue;
    }

    if (qualifying.length === 0) {
      findings.push(
        makeFinding({
          id: `c3_${room.roomId}`,
          versionId,
          checkName: 'ventilation',
          label: 'Must fix',
          plainReason: `${room.name} has 0 openings directly to exterior air or a ventilation shaft.`,
          sourceDocument: refDoc,
          sourceClause: refClause,
          builderQuestion: `How will ${room.name} vent steam, moisture, and odours directly outside or to a ventilation shaft?`,
          numbersUsed: [{ label: 'Ventilation openings', value: 0, unit: 'sq m' }]
        })
      );
      continue;
    }

    const shaftWin = qualifying.find((w) => w.opensTo === 'shaft');
    const shaftHintRule =
      shaftWin && buildingOutline.buildingHeightM !== null
        ? selectHeightTierRule(indivShaftRules, buildingOutline.buildingHeightM)
        : indivShaftRules[0] || null;

    if (isBath && bathOpeningRule) {
      const areas = qualifying.map(effectiveWindowAreaSqM);
      if (areas.some((a) => a === null) || qualifying.some((w) => w.widthM === null)) {
        findings.push(
          makeFinding({
            id: `c3_${room.roomId}`,
            versionId,
            checkName: 'ventilation',
            label: 'Ask engineer',
            plainReason: `${room.name} shows a ventilation opening to ${qualifying[0].opensTo}, but its width (m) or area (sq m) is missing on the plan to verify the minimum ${bathOpeningRule.minAreaSqM ?? '?'} sq m and ${bathOpeningRule.minWidthM ?? '?'} m side rule.`,
            sourceDocument: bathOpeningRule.document,
            sourceClause: bathOpeningRule.clause,
            builderQuestion: `Please confirm the ventilator size in ${room.name} is at least ${bathOpeningRule.minAreaSqM ?? ASK_MUNICIPALITY} sq m with minimum side ${bathOpeningRule.minWidthM ?? ASK_MUNICIPALITY} m${shaftHintRule ? ` (and if using a shaft, shaft >= ${shaftHintRule.minAreaSqM} sq m, min width ${shaftHintRule.minWidthM} m)` : ''}.`,
            numbersUsed: [
              ...(bathOpeningRule.minAreaSqM !== undefined
                ? [{ label: 'Minimum opening area', value: bathOpeningRule.minAreaSqM, unit: 'sq m' as const }]
                : []),
              ...(bathOpeningRule.minWidthM !== undefined
                ? [{ label: 'Minimum opening side', value: bathOpeningRule.minWidthM, unit: 'm' as const }]
                : [])
            ]
          })
        );
        continue;
      }

      const maxWinArea = r2(Math.max(...areas.map((a) => a || 0)));
      const maxWinSide = r2(Math.max(...qualifying.map((w) => w.widthM || 0)));
      const minArea = bathOpeningRule.minAreaSqM ?? 0;
      const minSide = bathOpeningRule.minWidthM ?? 0;

      if (maxWinArea < minArea || maxWinSide < minSide) {
        findings.push(
          makeFinding({
            id: `c3_${room.roomId}`,
            versionId,
            checkName: 'ventilation',
            label: 'Must fix',
            plainReason: `${room.name} ventilator measures ${maxWinArea} sq m (width ${maxWinSide} m), below the minimum ${minArea} sq m and ${minSide} m side.`,
            sourceDocument: bathOpeningRule.document,
            sourceClause: bathOpeningRule.clause,
            builderQuestion: `Can we widen the ${room.name} ventilator to at least ${minArea} sq m with ${minSide} m minimum width?`,
            numbersUsed: [
              { label: 'Opening area', value: maxWinArea, unit: 'sq m' },
              { label: 'Minimum opening area', value: minArea, unit: 'sq m' },
              { label: 'Opening side', value: maxWinSide, unit: 'm' },
              { label: 'Minimum opening side', value: minSide, unit: 'm' }
            ]
          })
        );
      } else {
        findings.push(
          makeFinding({
            id: `c3_${room.roomId}`,
            versionId,
            checkName: 'ventilation',
            label: 'Looks fine',
            plainReason: `${room.name} ventilator measures ${maxWinArea} sq m (side ${maxWinSide} m) opening to ${qualifying[0].opensTo}, meeting the ${minArea} sq m and ${minSide} m rule.`,
            sourceDocument: bathOpeningRule.document,
            sourceClause: bathOpeningRule.clause,
            builderQuestion: `Please confirm an exhaust fan provision will stay clear of obstructions.`,
            numbersUsed: [
              { label: 'Opening area', value: maxWinArea, unit: 'sq m' },
              { label: 'Minimum opening area', value: minArea, unit: 'sq m' },
              { label: 'Opening side', value: maxWinSide, unit: 'm' },
              { label: 'Minimum opening side', value: minSide, unit: 'm' }
            ],
            positiveNote: `${room.name} opens directly to fresh air / shaft.`
          })
        );
      }
    } else {
      findings.push(
        makeFinding({
          id: `c3_${room.roomId}`,
          versionId,
          checkName: 'ventilation',
          label: 'Looks fine',
          plainReason: `${room.name} has ${qualifying.length} opening(s) directly to ${qualifying[0].opensTo} for kitchen smoke/air exhaust.`,
          sourceDocument: indivShaftRules[0]?.document || refDoc,
          sourceClause: indivShaftRules[0]?.clause || refClause,
          builderQuestion: `Please confirm a chimney or exhaust outlet can be vented through this ${qualifying[0].opensTo} opening.`,
          positiveNote: `${room.name} has direct ${qualifying[0].opensTo} ventilation.`
        })
      );
    }
  }

  return findings;
}

function checkStairs(
  versionId: string,
  floorsCount: number,
  stairs: StairSpec[],
  buildingHeightM: number | null,
  knowledge: ParsedKnowledgeSet
): Finding[] {
  const widthTierRules = knowledge.rules.filter(
    (r) => r.checkType === 'stairs' && r.subject === 'stair_width_tier'
  );
  const nbcStairRule = knowledge.rules.find(
    (r) => r.checkType === 'stairs' && r.subject === 'stair_dimensions_nbc'
  );

  if (stairs.length === 0) {
    if (floorsCount > 1) {
      return [
        makeFinding({
          id: 'c4_missing_stair',
          versionId,
          checkName: 'stairs',
          label: 'Ask engineer',
          plainReason: `Your plan lists ${floorsCount} floors, but no staircase was confirmed on the floor plan.`,
          sourceDocument: widthTierRules[0]?.document || nbcStairRule?.document || 'Building Staircase Rules',
          sourceClause: widthTierRules[0]?.clause || nbcStairRule?.clause || ASK_MUNICIPALITY,
          builderQuestion: `Where is the staircase located for the ${floorsCount} floors, and what are its width, riser, and tread dimensions (m)?`
        })
      ];
    }
    return [
      makeFinding({
        id: 'c4_single_floor',
        versionId,
        checkName: 'stairs',
        label: 'Looks fine',
        plainReason: 'Single-floor plan (1 floor) — no internal staircase is required between storeys.',
        sourceDocument: widthTierRules[0]?.document || nbcStairRule?.document || 'Building Staircase Rules',
        sourceClause: widthTierRules[0]?.clause || nbcStairRule?.clause || 'Single-Storey Exemption',
        builderQuestion: 'If you plan a future second floor later, ask your engineer where a stair will fit cleanly.',
        positiveNote: 'Single-level layout keeps circulation simple.'
      })
    ];
  }

  const findings: Finding[] = [];
  for (const stair of stairs) {
    if (!knowledge.areaFound && !nbcStairRule) {
      findings.push(
        makeFinding({
          id: `c4_${stair.stairId}`,
          versionId,
          checkName: 'stairs',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — no written staircase width rules exist in knowledge/ for ${knowledge.areaLabel}.`,
          sourceDocument: 'Knowledge Folder Coverage',
          sourceClause: ASK_MUNICIPALITY,
          builderQuestion: `What minimum stair width, max riser, and min tread (in m) apply in ${knowledge.areaLabel}?`
        })
      );
      continue;
    }

    const assumedHeight =
      buildingHeightM ??
      (floorsCount <= 2 && knowledge.defaultFloorHeightM !== null
        ? floorsCount * knowledge.defaultFloorHeightM
        : null);
    const tierRule =
      assumedHeight !== null && widthTierRules.length > 0
        ? selectHeightTierRule(widthTierRules, assumedHeight)
        : null;

    if (buildingHeightM !== null && widthTierRules.length > 0 && !tierRule) {
      findings.push(
        makeFinding({
          id: `c4_${stair.stairId}`,
          versionId,
          checkName: 'stairs',
          label: 'Ask engineer',
          plainReason: `${ASK_MUNICIPALITY} — confirmed building height is ${r2(buildingHeightM)} m, above the staircase height tiers stored in knowledge/.`,
          sourceDocument: widthTierRules[0].document,
          sourceClause: widthTierRules[0].clause,
          builderQuestion: `For a ${r2(buildingHeightM)} m tall building, what minimum stair width does the municipality require?`,
          numbersUsed: [{ label: 'Building height', value: r2(buildingHeightM), unit: 'm' }]
        })
      );
      continue;
    }

    const requiredWidthM = tierRule?.minWidthM ?? nbcStairRule?.minWidthM;
    const widthDoc = tierRule?.document || nbcStairRule?.document || 'NBC 2016 Part 3';
    const widthClause = tierRule?.clause || nbcStairRule?.clause || 'Staircase Requirements';

    const broken: string[] = [];
    const missing: string[] = [];
    const brokenMeasurements: FindingMeasurement[] = [];
    const allMeasurements: FindingMeasurement[] = [];

    if (stair.widthM === null) {
      missing.push('stair width (m)');
    } else {
      const w = r2(stair.widthM);
      allMeasurements.push({ label: 'Stair width', value: w, unit: 'm' });
      if (requiredWidthM !== undefined && w < requiredWidthM) {
        broken.push(`width ${w} m is below minimum ${requiredWidthM} m`);
        brokenMeasurements.push({ label: 'Stair width', value: w, unit: 'm' });
        brokenMeasurements.push({ label: 'Minimum stair width', value: requiredWidthM, unit: 'm' });
      }
    }

    if (stair.riserM === null) {
      missing.push('riser height (m)');
    } else if (nbcStairRule?.maxRiserM !== undefined) {
      const rs = r2(stair.riserM);
      allMeasurements.push({ label: 'Riser height', value: rs, unit: 'm' });
      if (rs > nbcStairRule.maxRiserM) {
        broken.push(`riser ${rs} m exceeds maximum ${nbcStairRule.maxRiserM} m`);
        brokenMeasurements.push({ label: 'Riser height', value: rs, unit: 'm' });
        brokenMeasurements.push({ label: 'Maximum riser', value: nbcStairRule.maxRiserM, unit: 'm' });
      }
    }

    if (stair.treadM === null) {
      missing.push('tread depth (m)');
    } else if (nbcStairRule?.minTreadM !== undefined) {
      const tr = r2(stair.treadM);
      allMeasurements.push({ label: 'Tread depth', value: tr, unit: 'm' });
      if (tr < nbcStairRule.minTreadM) {
        broken.push(`tread ${tr} m is below minimum ${nbcStairRule.minTreadM} m`);
        brokenMeasurements.push({ label: 'Tread depth', value: tr, unit: 'm' });
        brokenMeasurements.push({ label: 'Minimum tread', value: nbcStairRule.minTreadM, unit: 'm' });
      }
    }

    if (stair.headroomM !== null && nbcStairRule?.minHeightM !== undefined) {
      const hr = r2(stair.headroomM);
      if (hr < nbcStairRule.minHeightM) {
        broken.push(`headroom ${hr} m is below minimum ${nbcStairRule.minHeightM} m`);
        brokenMeasurements.push({ label: 'Headroom', value: hr, unit: 'm' });
        brokenMeasurements.push({ label: 'Minimum headroom', value: nbcStairRule.minHeightM, unit: 'm' });
      }
    }

    if (broken.length > 0) {
      const stairParts: string[] = [];
      if (requiredWidthM !== null) stairParts.push(`width >= ${requiredWidthM} m`);
      if (nbcStairRule?.maxRiserM !== undefined) stairParts.push(`riser <= ${nbcStairRule.maxRiserM} m`);
      if (nbcStairRule?.minTreadM !== undefined) stairParts.push(`tread >= ${nbcStairRule.minTreadM} m`);
      const stairTargetMsg = stairParts.length > 0 ? stairParts.join(', ') : ASK_MUNICIPALITY;
      findings.push(
        makeFinding({
          id: `c4_${stair.stairId}`,
          versionId,
          checkName: 'stairs',
          label: 'Must fix',
          plainReason: `Staircase (${stair.stairId}): ${broken.join(' and ')}.`,
          sourceDocument: nbcStairRule && (broken.some((b) => b.includes('riser') || b.includes('tread') || b.includes('headroom')))
            ? `${widthDoc} & ${nbcStairRule.document}`
            : widthDoc,
          sourceClause: `${widthClause}${nbcStairRule ? ` / ${nbcStairRule.clause}` : ''}`,
          builderQuestion: `Can we adjust the stair flight so ${stairTargetMsg}?`,
          numbersUsed: brokenMeasurements
        })
      );
    } else if (missing.length > 0) {
      findings.push(
        makeFinding({
          id: `c4_${stair.stairId}`,
          versionId,
          checkName: 'stairs',
          label: 'Ask engineer',
          plainReason: `Staircase (${stair.stairId}) is missing confirmed ${missing.join(', ')}, so full stair rules cannot be verified yet.`,
          sourceDocument: nbcStairRule?.document || widthDoc,
          sourceClause: nbcStairRule?.clause || widthClause,
          builderQuestion: `What are the confirmed ${missing.join(', ')} for the staircase/steps (${stair.stairId})?`
        })
      );
    } else {
      findings.push(
        makeFinding({
          id: `c4_${stair.stairId}`,
          versionId,
          checkName: 'stairs',
          label: 'Looks fine',
          plainReason: `Staircase (${stair.stairId}) width ${r2(stair.widthM!)} m, riser ${r2(stair.riserM!)} m, and tread ${r2(stair.treadM!)} m meet the rules.`,
          sourceDocument: widthDoc,
          sourceClause: widthClause,
          builderQuestion: 'Please confirm handrail height and non-slip nosing on every step.',
          numbersUsed: allMeasurements,
          positiveNote: 'Stair geometry is comfortable to climb.'
        })
      );
    }
  }

  return findings;
}

function checkSetbacks(
  versionId: string,
  floorsCount: number,
  buildingOutline: BuildingOutlineSpec,
  knowledge: ParsedKnowledgeSet
): Finding[] {
  const setbackTiers = knowledge.rules.filter(
    (r) => r.checkType === 'setbacks' && r.subject === 'residential_setbacks'
  );

  if (!knowledge.areaFound || setbackTiers.length === 0) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Ask engineer',
        plainReason: `${ASK_MUNICIPALITY} — no written setback table was found in knowledge/ for ${knowledge.areaLabel}.`,
        sourceDocument: 'Knowledge Folder Coverage',
        sourceClause: ASK_MUNICIPALITY,
        builderQuestion: `What front, rear, and side open-space setbacks (in m) does ${knowledge.areaLabel} require for your plot?`
      })
    ];
  }

  const sb = buildingOutline.setbacksM;
  const anySetbackGiven =
    sb.frontM !== null || sb.rearM !== null || sb.leftSideM !== null || sb.rightSideM !== null;

  if (!anySetbackGiven) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Ask engineer',
        plainReason: 'Front, rear, and side boundary setback distances (m) are missing on the confirmed plan, so open-space rules could not be checked.',
        sourceDocument: setbackTiers[0].document,
        sourceClause: setbackTiers[0].clause,
        builderQuestion: `What open setback gaps (in m) are left on front, rear, left, and right sides from your plot boundary?`
      })
    ];
  }

  const heightUsed =
    buildingOutline.buildingHeightM ??
    (floorsCount <= 2 && knowledge.defaultFloorHeightM !== null
      ? floorsCount * knowledge.defaultFloorHeightM
      : null);

  if (heightUsed === null) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Ask engineer',
        plainReason: 'Total building height (m) is missing for multi-floor setback lookup.',
        sourceDocument: setbackTiers[0].document,
        sourceClause: setbackTiers[0].clause,
        builderQuestion: `What is the total building height (in m) up to roof slab level?`
      })
    ];
  }

  const tier = selectHeightTierRule(setbackTiers, heightUsed);
  if (!tier) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Ask engineer',
        plainReason: `${ASK_MUNICIPALITY} — building height ${r2(heightUsed)} m exceeds the residential setback tiers stored in knowledge/.`,
        sourceDocument: setbackTiers[0].document,
        sourceClause: setbackTiers[0].clause,
        builderQuestion: `What setback rules apply for a ${r2(heightUsed)} m tall building in ${knowledge.areaLabel}?`,
        numbersUsed: [{ label: 'Building height', value: r2(heightUsed), unit: 'm' }]
      })
    ];
  }

  const deficits: string[] = [];
  const missingSides: string[] = [];
  const brokenMeasurements: FindingMeasurement[] = [];
  const allMeasurements: FindingMeasurement[] = [];

  if (sb.frontM === null) {
    missingSides.push('front');
  } else if (tier.frontSetbackM !== undefined) {
    const f = r2(sb.frontM);
    allMeasurements.push({ label: 'Front setback', value: f, unit: 'm' });
    if (f < tier.frontSetbackM) {
      deficits.push(`front gap ${f} m < required ${tier.frontSetbackM} m`);
      brokenMeasurements.push({ label: 'Front setback', value: f, unit: 'm' });
      brokenMeasurements.push({ label: 'Required front setback', value: tier.frontSetbackM, unit: 'm' });
    }
  }

  if (sb.rearM === null) {
    missingSides.push('rear');
  } else if (tier.rearSetbackM !== undefined) {
    const rear = r2(sb.rearM);
    allMeasurements.push({ label: 'Rear setback', value: rear, unit: 'm' });
    if (rear < tier.rearSetbackM) {
      deficits.push(`rear gap ${rear} m < required ${tier.rearSetbackM} m`);
      brokenMeasurements.push({ label: 'Rear setback', value: rear, unit: 'm' });
      brokenMeasurements.push({ label: 'Required rear setback', value: tier.rearSetbackM, unit: 'm' });
    }
  }

  if (sb.leftSideM === null || sb.rightSideM === null) {
    missingSides.push('left/right side');
  } else if (tier.side1SetbackM !== undefined && tier.side2SetbackM !== undefined) {
    const smallSide = r2(Math.min(sb.leftSideM, sb.rightSideM));
    const largeSide = r2(Math.max(sb.leftSideM, sb.rightSideM));
    const reqSmall = Math.min(tier.side1SetbackM, tier.side2SetbackM);
    const reqLarge = Math.max(tier.side1SetbackM, tier.side2SetbackM);
    allMeasurements.push({ label: 'Smaller side setback', value: smallSide, unit: 'm' });
    allMeasurements.push({ label: 'Larger side setback', value: largeSide, unit: 'm' });
    if (smallSide < reqSmall || largeSide < reqLarge) {
      deficits.push(
        `side gaps (${smallSide} m, ${largeSide} m) < required (${reqSmall} m, ${reqLarge} m)`
      );
      brokenMeasurements.push({ label: 'Smaller side setback', value: smallSide, unit: 'm' });
      brokenMeasurements.push({ label: 'Larger side setback', value: largeSide, unit: 'm' });
      brokenMeasurements.push({ label: 'Required side-1 setback', value: reqSmall, unit: 'm' });
      if (reqLarge !== reqSmall) {
        brokenMeasurements.push({ label: 'Required side-2 setback', value: reqLarge, unit: 'm' });
      }
    }
  }

  if (deficits.length > 0) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Must fix',
        plainReason: `Boundary setback issue(s): ${deficits.join('; ')}.`,
        sourceDocument: tier.document,
        sourceClause: tier.clause,
        builderQuestion: `Can we trim the footprint or shift placement so front (${tier.frontSetbackM} m), rear (${tier.rearSetbackM} m), and side (${tier.side1SetbackM} m / ${tier.side2SetbackM} m) gaps meet ${tier.clause}?`,
        numbersUsed: brokenMeasurements
      })
    ];
  }

  if (missingSides.length > 0) {
    return [
      makeFinding({
        id: 'c5_setbacks',
        versionId,
        checkName: 'setbacks',
        label: 'Ask engineer',
        plainReason: `Missing ${missingSides.join(', ')} setback distance(s) on the drawing to complete ${tier.clause} open-space checks.`,
        sourceDocument: tier.document,
        sourceClause: tier.clause,
        builderQuestion: `Please confirm the exact ${missingSides.join(', ')} boundary setbacks (in m).`
      })
    ];
  }

  return [
    makeFinding({
      id: 'c5_setbacks',
      versionId,
      checkName: 'setbacks',
      label: 'Looks fine',
      plainReason: `Confirmed setbacks (front ${r2(sb.frontM!)} m, rear ${r2(sb.rearM!)} m, sides ${r2(sb.leftSideM!)} m and ${r2(sb.rightSideM!)} m) meet ${tier.clause}.`,
      sourceDocument: tier.document,
      sourceClause: tier.clause,
      builderQuestion: 'Please confirm chajja/balcony projections stay within permitted limits.',
      numbersUsed: allMeasurements,
      positiveNote: 'Boundary setbacks leave room for light, airflow, and access.'
    })
  ];
}

function sheetWallToCompassDeg(wallSide: WallSide, northDirectionDeg: number): number | null {
  let sheetDeg: number;
  switch (wallSide) {
    case 'N':
      sheetDeg = 0;
      break;
    case 'E':
      sheetDeg = 90;
      break;
    case 'S':
      sheetDeg = 180;
      break;
    case 'W':
      sheetDeg = 270;
      break;
    default:
      return null;
  }
  return (360 - northDirectionDeg + sheetDeg) % 360;
}

function compassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function checkSunAndDirection(
  versionId: string,
  rooms: RoomSpec[],
  windows: WindowSpec[],
  northDirectionDeg: number | null,
  options: RuleEngineOptions
): Finding[] {
  if (northDirectionDeg === null) {
    return [
      makeFinding({
        id: 'c6_north_missing',
        versionId,
        checkName: 'sun_and_direction',
        label: 'Ask engineer',
        plainReason: 'North direction is unknown, so direct sun angles on windows could not be computed.',
        sourceDocument: 'SunCalc Solar Geometry',
        sourceClause: 'Daylight & Orientation Advisory Hint',
        builderQuestion: 'Which edge of the plot faces true North so we can check west sun heat on bedrooms?'
      })
    ];
  }

  const lat = options.lat ?? KOLKATA_LAT;
  const lng = options.lng ?? KOLKATA_LNG;
  // Compare SunCalc azimuth (v2: degrees clockwise from North, 0=N, 90=E, 180=S, 270=W)
  const refDate = options.referenceDate || new Date('2026-06-21T06:00:00Z');
  const times = SunCalc.getTimes(refDate, lat, lng);
  const sunsetTime = times.sunset || refDate;
  const afternoonTime = new Date(sunsetTime.getTime() - 90 * 60 * 1000);
  const afternoonPos = SunCalc.getPosition(afternoonTime, lat, lng);
  const noonPos = SunCalc.getPosition(times.solarNoon, lat, lng);

  const westSunAz = r2(afternoonPos.azimuth);
  const noonAlt = r2(noonPos.altitude);

  const westOnlyRooms: string[] = [];
  const eastMorningRooms: string[] = [];

  for (const room of rooms) {
    if (!['bedroom', 'living', 'habitable', 'dining'].includes(room.roomType)) continue;
    const extWins = windows.filter(
      (w) => w.roomId === room.roomId && (w.opensTo === 'exterior' || w.opensTo === 'shaft')
    );
    const dirs = extWins
      .map((w) => sheetWallToCompassDeg(w.wallSide, northDirectionDeg))
      .filter((d): d is number => d !== null);
    if (dirs.length === 0) continue;

    const allWest = dirs.every((d) => d >= 225 && d <= 315);
    if (allWest) {
      westOnlyRooms.push(room.name);
    }
    if (dirs.some((d) => d >= 45 && d <= 135)) {
      eastMorningRooms.push(room.name);
    }
  }

  const locationTxt = options.locationLabel || 'Kolkata (22.57° N)';
  const findings: Finding[] = [];

  if (westOnlyRooms.length > 0) {
    findings.push(
      makeFinding({
        id: 'c6_west_sun',
        versionId,
        checkName: 'sun_and_direction',
        label: 'Looks fine',
        plainReason: `Sun hint for ${locationTxt}: ${westOnlyRooms.join(', ')} only has window(s) facing West/SW (${compassLabel(westSunAz)}), which receives direct late-afternoon sun (solar azimuth ${westSunAz} deg, solar noon altitude ${noonAlt} deg). Sun hints are advisory, not a rule violation.`,
        sourceDocument: 'SunCalc v2 Solar Geometry (Advisory Hint)',
        sourceClause: `North ${r2(northDirectionDeg)} deg — West Afternoon Sun`,
        builderQuestion: `Can we add deep sunshades (chajja) or cross-ventilation for ${westOnlyRooms.join(', ')} to cut afternoon heat?`,
        numbersUsed: [
          { label: 'Afternoon sun azimuth', value: westSunAz, unit: 'deg' },
          { label: 'Solar noon altitude', value: noonAlt, unit: 'deg' }
        ],
        positiveNote: 'Orientation analysis shows exact window sun exposure before walls are built.'
      })
    );
  } else {
    findings.push(
      makeFinding({
        id: 'c6_sun_summary',
        versionId,
        checkName: 'sun_and_direction',
        label: 'Looks fine',
        plainReason: `Sun hint for ${locationTxt}: with North at ${r2(northDirectionDeg)} deg, no habitable room relies solely on West windows (afternoon sun azimuth ${westSunAz} deg, noon altitude ${noonAlt} deg).${eastMorningRooms.length > 0 ? ` Morning sun reaches ${eastMorningRooms.join(', ')}.` : ''}`,
        sourceDocument: 'SunCalc v2 Solar Geometry (Advisory Hint)',
        sourceClause: `Orientation Check (North ${r2(northDirectionDeg)} deg)`,
        builderQuestion: 'Ask your builder about exterior window sunshades (chajja) to keep monsoon rain and harsh glare out.',
        numbersUsed: [
          { label: 'North angle', value: r2(northDirectionDeg), unit: 'deg' },
          { label: 'Afternoon sun azimuth', value: westSunAz, unit: 'deg' },
          { label: 'Noon sun altitude', value: noonAlt, unit: 'deg' }
        ],
        positiveNote: 'Rooms are well oriented for balanced daylight without isolated West overheating.'
      })
    );
  }

  return findings;
}

/**
 * Runs all 6 deterministic checks + structural boundary on an OWNER-CONFIRMED PlanVersion.
 * Never invents rule numbers; uses only rules parsed from knowledge/.
 */
export function runDeterministicRuleChecks(
  version: PlanVersion,
  knowledge: ParsedKnowledgeSet,
  options: RuleEngineOptions = {}
): RuleCheckSummary {
  if (!version.confirmedByOwner) {
    throw new Error('UNCONFIRMED_PLAN_DATA: Owner must confirm measurements before checks run.');
  }

  const p = version.planData;
  const findings: Finding[] = [
    ...checkRoomSizes(version.versionId, p.rooms, knowledge),
    ...checkLightAndAir(version.versionId, p.rooms, p.windows, knowledge),
    ...checkVentilation(version.versionId, p.rooms, p.windows, p.buildingOutline, knowledge),
    ...checkStairs(
      version.versionId,
      p.floorsCount,
      p.stairs,
      p.buildingOutline.buildingHeightM,
      knowledge
    ),
    ...checkSetbacks(version.versionId, p.floorsCount, p.buildingOutline, knowledge),
    ...checkSunAndDirection(version.versionId, p.rooms, p.windows, p.northDirectionDeg, options),
    makeFinding({
      id: 'c_structure_boundary',
      versionId: version.versionId,
      checkName: 'structure',
      label: 'Ask engineer',
      plainReason: 'Structural strength (columns, beams, foundations, slab thickness, concrete grade, and seismic reinforcement) cannot be judged from a floor-plan layout alone.',
      sourceDocument: 'Structural Engineering Boundary',
      sourceClause: 'Licensed Structural Engineer Sign-Off',
      builderQuestion: 'Please have a licensed structural engineer design and stamp the foundation, column, and beam drawings before casting.'
    })
  ];

  const counts = {
    mustFix: findings.filter((f) => f.label === 'Must fix').length,
    askEngineer: findings.filter((f) => f.label === 'Ask engineer').length,
    looksFine: findings.filter((f) => f.label === 'Looks fine').length
  };

  return {
    versionId: version.versionId,
    versionNumber: version.versionNumber,
    areaLabel: knowledge.areaLabel,
    areaFound: knowledge.areaFound,
    findings,
    counts
  };
}
