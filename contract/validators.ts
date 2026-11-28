import type {
  Finding,
  KnowledgeRuleEntry,
  PlanData,
  RoomSpec,
  SiteStudy
} from './types';

export const BANNED_WORDS = ['approved', 'safe', 'compliant', 'certified', 'accurate'] as const;

const BANNED_WORD_REGEX = /\b(approved|safe|compliant|certified|accurate)\b/i;

const MAX_PLAUSIBLE_DIMENSION_M = 500;
const MAX_PLAUSIBLE_AREA_SQM = 50000;

/** Checks whether text contains any banned owner-facing assurance word. */
export function containsBannedWord(text: string): string | null {
  const match = text.match(BANNED_WORD_REGEX);
  return match ? match[0].toLowerCase() : null;
}

function isValidOptionalPositive(value: number | null, maxVal: number): boolean {
  if (value === null) return true;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= maxVal;
}

function isValidOptionalNonNegative(value: number | null, maxVal: number): boolean {
  if (value === null) return true;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= maxVal;
}

/** Validates an AI-extracted or owner-edited PlanData payload before saving or running checks. */
export function validatePlanData(plan: unknown): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!plan || typeof plan !== 'object') {
    return { ok: false, errors: ['PlanData must be an object.'] };
  }
  const p = plan as PlanData;

  if (!Number.isInteger(p.floorsCount) || p.floorsCount < 1 || p.floorsCount > 50) {
    errors.push('floorsCount must be a whole number between 1 and 50.');
  }

  if (
    p.northDirectionDeg !== null &&
    (typeof p.northDirectionDeg !== 'number' ||
      !Number.isFinite(p.northDirectionDeg) ||
      p.northDirectionDeg < 0 ||
      p.northDirectionDeg >= 360)
  ) {
    errors.push('northDirectionDeg must be null or in [0, 360).');
  }

  if (!p.plot || typeof p.plot !== 'object') {
    errors.push('plot object is required.');
  } else {
    if (!isValidOptionalPositive(p.plot.widthM, MAX_PLAUSIBLE_DIMENSION_M)) {
      errors.push('plot.widthM must be a positive metre value or null.');
    }
    if (!isValidOptionalPositive(p.plot.depthM, MAX_PLAUSIBLE_DIMENSION_M)) {
      errors.push('plot.depthM must be a positive metre value or null.');
    }
    if (!isValidOptionalPositive(p.plot.areaSqM, MAX_PLAUSIBLE_AREA_SQM)) {
      errors.push('plot.areaSqM must be a positive sq m value or null.');
    }
  }

  if (!p.buildingOutline || typeof p.buildingOutline !== 'object') {
    errors.push('buildingOutline object is required.');
  } else {
    if (!isValidOptionalPositive(p.buildingOutline.buildingHeightM, 200)) {
      errors.push('buildingOutline.buildingHeightM must be positive metres or null.');
    }
    const sb = p.buildingOutline.setbacksM;
    if (!sb || typeof sb !== 'object') {
      errors.push('buildingOutline.setbacksM is required.');
    } else {
      for (const side of ['frontM', 'rearM', 'leftSideM', 'rightSideM'] as const) {
        if (!isValidOptionalNonNegative(sb[side], MAX_PLAUSIBLE_DIMENSION_M)) {
          errors.push(`setbacksM.${side} must be non-negative metres or null.`);
        }
      }
    }
  }

  if (!Array.isArray(p.rooms) || p.rooms.length === 0) {
    errors.push('At least one room is required in rooms[].');
  } else {
    p.rooms.forEach((room: RoomSpec, idx: number) => {
      if (!room.roomId || !room.name?.trim()) {
        errors.push(`rooms[${idx}] must have roomId and name.`);
      }
      if (!isValidOptionalPositive(room.widthM, MAX_PLAUSIBLE_DIMENSION_M)) {
        errors.push(`rooms[${idx}].widthM must be > 0 metres or null (no zero-sized rooms).`);
      }
      if (!isValidOptionalPositive(room.lengthM, MAX_PLAUSIBLE_DIMENSION_M)) {
        errors.push(`rooms[${idx}].lengthM must be > 0 metres or null (no zero-sized rooms).`);
      }
      if (!isValidOptionalPositive(room.areaSqM, MAX_PLAUSIBLE_AREA_SQM)) {
        errors.push(`rooms[${idx}].areaSqM must be > 0 sq m or null.`);
      }
    });
  }

  if (!Array.isArray(p.doors) || !Array.isArray(p.windows) || !Array.isArray(p.stairs)) {
    errors.push('doors, windows, and stairs must all be arrays.');
  } else {
    p.windows.forEach((win, idx) => {
      if (!isValidOptionalPositive(win.widthM, 50)) {
        errors.push(`windows[${idx}].widthM must be positive metres or null.`);
      }
      if (!isValidOptionalPositive(win.heightM, 50)) {
        errors.push(`windows[${idx}].heightM must be positive metres or null.`);
      }
    });
    p.stairs.forEach((st, idx) => {
      if (!isValidOptionalPositive(st.widthM, 20)) {
        errors.push(`stairs[${idx}].widthM must be positive metres or null.`);
      }
      if (!isValidOptionalPositive(st.riserM, 1)) {
        errors.push(`stairs[${idx}].riserM must be positive metres (<= 1m) or null.`);
      }
      if (!isValidOptionalPositive(st.treadM, 2)) {
        errors.push(`stairs[${idx}].treadM must be positive metres (<= 2m) or null.`);
      }
    });
  }

  if (!Array.isArray(p.unknownItems)) {
    errors.push('unknownItems must be an array.');
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

/** Verifies AI-phrased or template findings preserve source, label, numbers, and have no banned words. */
export function validateFinding(finding: Finding): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];

  if (!finding.sourceDocument.trim() || !finding.sourceClause.trim()) {
    errors.push('Finding must cite both sourceDocument and sourceClause.');
  }
  if (!finding.plainReason.trim() || !finding.builderQuestion.trim()) {
    errors.push('Finding must include plainReason and builderQuestion.');
  }

  for (const field of [finding.plainReason, finding.builderQuestion, finding.positiveNote]) {
    const hit = containsBannedWord(field);
    if (hit) {
      errors.push(`Banned word "${hit}" is not allowed in owner-facing finding text.`);
    }
  }

  for (const m of finding.numbersUsed) {
    const valStr = String(m.value);
    if (!finding.plainReason.includes(valStr) && !finding.builderQuestion.includes(valStr)) {
      errors.push(`Expected number "${valStr}" (${m.unit}) to appear in finding text.`);
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

/** Ensures every environment note marked mustCheck has text and can be surfaced in findings. */
export function validateSiteStudy(study: SiteStudy): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  for (const note of study.environmentNotes) {
    if (note.mustCheck && !note.text.trim()) {
      errors.push(`Environment note ${note.noteId} with mustCheck=true cannot be empty.`);
    }
  }
  if (study.airHint && study.airHint.creditUrl !== 'https://open-meteo.com/') {
    errors.push('airHint.creditUrl must point to https://open-meteo.com/.');
  }
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

/** Validates a single parsed knowledge rule entry before rule checks run. */
export function validateKnowledgeRuleEntry(
  rule: KnowledgeRuleEntry
): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!rule.ruleId.trim() || !rule.area.trim() || !rule.document.trim() || !rule.clause.trim()) {
    errors.push('Rule entry requires ruleId, area, document, and clause.');
  }
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
