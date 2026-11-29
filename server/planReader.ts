import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_PROJECT_LIMITS,
  type Confidence,
  type OpeningExposure,
  type PlanData,
  type RoomType,
  type WallSide
} from '../contract/types';
import { validatePlanData } from '../contract/validators';
import {
  callClaudeStructuredTool,
  normalizeClaudeMediaType,
  resolveAiProviderKeys
} from './claudeFallback';
import { callOllamaStructuredChat, type OllamaConfig } from './ollamaFallback';

export type PlanReaderModel =
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.1-flash-lite';

export const ALLOWED_PLAN_READER_MODELS: readonly PlanReaderModel[] = [
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
] as const;

export const DEFAULT_PLAN_READER_MODEL: PlanReaderModel = 'gemini-3.8-flash';

export interface PlanPagePayload {
  pageNumber: number;
  mimeType: string;
  dataUrl: string;
}

export interface ReadPlanRequestBody {
  pages: PlanPagePayload[];
  city?: string;
  uploadLocation?: string | null;
  builderNotes?: string;
  floorsExpected?: number;
  plotSizeSqMExpected?: number | null;
  model?: string;
}

export type PlanReadResult =
  | {
      ok: true;
      modelUsed: string;
      planData: PlanData;
      rawTextLength: number;
    }
  | {
      ok: false;
      statusCode: number;
      errorCode:
        | 'GEMINI_NOT_CONFIGURED'
        | 'INVALID_REQUEST'
        | 'UNREADABLE_PLAN'
        | 'GEMINI_BUSY'
        | 'GEMINI_DAILY'
        | 'GEMINI_ERROR';
      message: string;
      details?: string[];
    };

const VALID_CONFIDENCES = new Set<Confidence>(['high', 'medium', 'low']);
const VALID_WALL_SIDES = new Set<WallSide>(['N', 'E', 'S', 'W', 'internal', 'unknown']);
const VALID_EXPOSURES = new Set<OpeningExposure>(['exterior', 'shaft', 'internal', 'unknown']);
const VALID_ROOM_TYPES = new Set<RoomType>([
  'habitable',
  'bedroom',
  'living',
  'dining',
  'kitchen',
  'kitchen_dining',
  'pantry',
  'bathroom',
  'wc',
  'bathroom_wc',
  'store',
  'utility',
  'porch',
  'corridor',
  'garage',
  'other'
]);

/** JSON Schema passed to Gemini Interactions API structured output for PlanData. */
export const PLAN_DATA_JSON_SCHEMA: Record<string, any> = {
  type: 'object',
  additionalProperties: false,
  required: [
    'floorsCount',
    'areaContext',
    'northDirectionDeg',
    'northConfidence',
    'plot',
    'buildingOutline',
    'rooms',
    'doors',
    'windows',
    'stairs',
    'unknownItems'
  ],
  properties: {
    floorsCount: { type: 'integer', minimum: 1, maximum: 50 },
    areaContext: { type: ['string', 'null'] },
    northDirectionDeg: { type: ['number', 'null'] },
    northConfidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    plot: {
      type: 'object',
      additionalProperties: false,
      required: ['widthM', 'depthM', 'areaSqM', 'confidence'],
      properties: {
        widthM: { type: ['number', 'null'] },
        depthM: { type: ['number', 'null'] },
        areaSqM: { type: ['number', 'null'] },
        confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
      }
    },
    buildingOutline: {
      type: 'object',
      additionalProperties: false,
      required: ['widthM', 'depthM', 'footprintSqM', 'buildingHeightM', 'setbacksM', 'confidence'],
      properties: {
        widthM: { type: ['number', 'null'] },
        depthM: { type: ['number', 'null'] },
        footprintSqM: { type: ['number', 'null'] },
        buildingHeightM: { type: ['number', 'null'] },
        setbacksM: {
          type: 'object',
          additionalProperties: false,
          required: ['frontM', 'rearM', 'leftSideM', 'rightSideM'],
          properties: {
            frontM: { type: ['number', 'null'] },
            rearM: { type: ['number', 'null'] },
            leftSideM: { type: ['number', 'null'] },
            rightSideM: { type: ['number', 'null'] }
          }
        },
        confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
      }
    },
    rooms: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'roomId',
          'name',
          'roomType',
          'floorNumber',
          'widthM',
          'lengthM',
          'areaSqM',
          'ceilingHeightM',
          'boundsM',
          'confidence'
        ],
        properties: {
          roomId: { type: 'string' },
          name: { type: 'string' },
          roomType: { type: 'string', enum: Array.from(VALID_ROOM_TYPES) },
          floorNumber: { type: 'integer', minimum: 1, maximum: 50 },
          widthM: { type: ['number', 'null'] },
          lengthM: { type: ['number', 'null'] },
          areaSqM: { type: ['number', 'null'] },
          ceilingHeightM: { type: ['number', 'null'] },
          boundsM: {
            type: 'object',
            additionalProperties: false,
            required: ['xM', 'yM', 'widthM', 'lengthM'],
            properties: {
              xM: { type: 'number' },
              yM: { type: 'number' },
              widthM: { type: 'number' },
              lengthM: { type: 'number' }
            }
          },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
        }
      }
    },
    doors: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['doorId', 'roomId', 'wallSide', 'widthM', 'heightM', 'positionRatio', 'confidence'],
        properties: {
          doorId: { type: 'string' },
          roomId: { type: 'string' },
          wallSide: { type: 'string', enum: Array.from(VALID_WALL_SIDES) },
          widthM: { type: ['number', 'null'] },
          heightM: { type: ['number', 'null'] },
          positionRatio: { type: ['number', 'null'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
        }
      }
    },
    windows: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'windowId',
          'roomId',
          'wallSide',
          'opensTo',
          'widthM',
          'heightM',
          'sillHeightM',
          'areaSqM',
          'positionRatio',
          'confidence'
        ],
        properties: {
          windowId: { type: 'string' },
          roomId: { type: 'string' },
          wallSide: { type: 'string', enum: Array.from(VALID_WALL_SIDES) },
          opensTo: { type: 'string', enum: Array.from(VALID_EXPOSURES) },
          widthM: { type: ['number', 'null'] },
          heightM: { type: ['number', 'null'] },
          sillHeightM: { type: ['number', 'null'] },
          areaSqM: { type: ['number', 'null'] },
          positionRatio: { type: ['number', 'null'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
        }
      }
    },
    stairs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['stairId', 'widthM', 'riserM', 'treadM', 'headroomM', 'confidence'],
        properties: {
          stairId: { type: 'string' },
          widthM: { type: ['number', 'null'] },
          riserM: { type: ['number', 'null'] },
          treadM: { type: ['number', 'null'] },
          headroomM: { type: ['number', 'null'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
        }
      }
    },
    unknownItems: {
      type: 'array',
      items: { type: 'string' }
    }
  }
};

/** Builds the strict metric floor-plan extraction prompt with location context and no guessing. */
export function buildPlanReadingPrompt(req: ReadPlanRequestBody): string {
  const areaParts = [req.uploadLocation?.trim(), req.city?.trim()].filter(Boolean);
  const locationLine =
    areaParts.length > 0 ? areaParts.join(', ') : 'India (no specific locality supplied)';

  const contextLines = [
    `Owner location context (for regional drawing conventions only): ${locationLine}.`,
    req.floorsExpected ? `Owner stated floors: ${req.floorsExpected}.` : '',
    req.plotSizeSqMExpected ? `Owner stated plot size: ${req.plotSizeSqMExpected} sq m.` : '',
    req.builderNotes?.trim() ? `Owner/builder notes: ${req.builderNotes.trim()}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'You are reading an architectural house floor plan drawing for an Indian homeowner.',
    'Extract structured facts strictly into the requested JSON schema using METRES (m) and SQUARE METRES (sq m).',
    '',
    'CRITICAL RULES — NEVER GUESS:',
    '1. Convert all feet/inches dimensions to metres (1 ft = 0.3048 m, 1 in = 0.0254 m), rounded to 2 decimal places.',
    '2. If a measurement, room label, setback, door width, window size, ceiling height, or stair riser/tread is missing or illegible on the drawing, set that numeric field to null (do NOT invent standard defaults), mark its confidence as "low", and add a clear plain-English description of what was unreadable to unknownItems[].',
    '3. North arrow: if a north symbol is clearly drawn, set northDirectionDeg (0 = up/top of sheet, 90 = right/east, 180 = down/south, 270 = left/west) with confidence "high" or "medium". If no north arrow is drawn or it is unclear, set northDirectionDeg to null, northConfidence to "low", and mention missing north arrow in unknownItems[].',
    '4. For every room, estimate rectangular overlay coordinates boundsM { xM, yM, widthM, lengthM } in metres measured from top-left of the drawing/plot (xM to the right, yM downward) so it overlays cleanly back over the picture.',
    '5. For every door and window visible on room walls, record wallSide ("N" = top wall if north is up, "E" = right, "S" = bottom, "W" = left, "internal", or "unknown"), opensTo ("exterior", "shaft", "internal", or "unknown"), widthM/heightM/areaSqM if written (else null), and positionRatio (0.0 to 1.0 along that wall, or null).',
    '6. Never output 0 or negative sizes for any room, window, door, or stair — use null if unknown.',
    '',
    contextLines
  ].join('\n');
}

function toFiniteOrNull(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return null;
  return Math.round(val * 100) / 100;
}

function toNonNegOrNull(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return null;
  return Math.round(val * 100) / 100;
}

function pickConfidence(val: unknown): Confidence {
  return VALID_CONFIDENCES.has(val as Confidence) ? (val as Confidence) : 'low';
}

function pickWallSide(val: unknown): WallSide {
  return VALID_WALL_SIDES.has(val as WallSide) ? (val as WallSide) : 'unknown';
}

function pickExposure(val: unknown): OpeningExposure {
  return VALID_EXPOSURES.has(val as OpeningExposure) ? (val as OpeningExposure) : 'unknown';
}

function pickRoomType(val: unknown, fallbackName: string): RoomType {
  if (VALID_ROOM_TYPES.has(val as RoomType)) return val as RoomType;
  const lower = fallbackName.toLowerCase();
  if (lower.includes('bed')) return 'bedroom';
  if (lower.includes('living') || lower.includes('hall') || lower.includes('drawing')) return 'living';
  if (lower.includes('dining')) return 'dining';
  if (lower.includes('kitchen')) return 'kitchen';
  if (lower.includes('bath') || lower.includes('toilet')) return 'bathroom_wc';
  if (lower.includes('wc')) return 'wc';
  if (lower.includes('porch') || lower.includes('verandah') || lower.includes('balcony')) return 'porch';
  if (lower.includes('corridor') || lower.includes('passage')) return 'corridor';
  if (lower.includes('store')) return 'store';
  if (lower.includes('utility')) return 'utility';
  return 'other';
}

/** Normalizes raw AI JSON into a safe PlanData structure ready for validatePlanData. */
export function normalizeRawPlanData(raw: any, req?: Partial<ReadPlanRequestBody>): PlanData {
  const floorsCountRaw = Number(raw?.floorsCount);
  const floorsCount =
    Number.isInteger(floorsCountRaw) && floorsCountRaw >= 1 && floorsCountRaw <= 50
      ? floorsCountRaw
      : Math.max(1, Math.min(50, Math.round(req?.floorsExpected || 1)));

  const rawNorth = raw?.northDirectionDeg;
  const northDirectionDeg =
    typeof rawNorth === 'number' && Number.isFinite(rawNorth)
      ? ((rawNorth % 360) + 360) % 360
      : null;

  const plotW = toFiniteOrNull(raw?.plot?.widthM);
  const plotD = toFiniteOrNull(raw?.plot?.depthM);
  const plotArea =
    toFiniteOrNull(raw?.plot?.areaSqM) ??
    (plotW !== null && plotD !== null ? Math.round(plotW * plotD * 100) / 100 : null);

  const bW = toFiniteOrNull(raw?.buildingOutline?.widthM);
  const bD = toFiniteOrNull(raw?.buildingOutline?.depthM);
  const bFootprint =
    toFiniteOrNull(raw?.buildingOutline?.footprintSqM) ??
    (bW !== null && bD !== null ? Math.round(bW * bD * 100) / 100 : null);

  const rawRooms = Array.isArray(raw?.rooms) ? raw.rooms : [];
  const rooms = rawRooms
    .filter((r: any) => r && typeof r === 'object' && String(r.name || '').trim())
    .map((r: any, idx: number) => {
      const name = String(r.name).trim();
      const widthM = toFiniteOrNull(r.widthM);
      const lengthM = toFiniteOrNull(r.lengthM);
      const areaSqM =
        toFiniteOrNull(r.areaSqM) ??
        (widthM !== null && lengthM !== null ? Math.round(widthM * lengthM * 100) / 100 : null);

      const rawBounds = r.boundsM;
      const boundsM =
        rawBounds &&
        typeof rawBounds === 'object' &&
        typeof rawBounds.xM === 'number' &&
        typeof rawBounds.yM === 'number' &&
        typeof rawBounds.widthM === 'number' &&
        typeof rawBounds.lengthM === 'number' &&
        rawBounds.widthM > 0 &&
        rawBounds.lengthM > 0
          ? {
              xM: Math.round(Math.max(0, rawBounds.xM) * 100) / 100,
              yM: Math.round(Math.max(0, rawBounds.yM) * 100) / 100,
              widthM: Math.round(rawBounds.widthM * 100) / 100,
              lengthM: Math.round(rawBounds.lengthM * 100) / 100
            }
          : undefined;

      return {
        roomId: String(r.roomId || `room_${idx + 1}`).trim() || `room_${idx + 1}`,
        name,
        roomType: pickRoomType(r.roomType, name),
        floorNumber:
          Number.isInteger(r.floorNumber) && r.floorNumber >= 1 && r.floorNumber <= 50
            ? r.floorNumber
            : 1,
        widthM,
        lengthM,
        areaSqM,
        ceilingHeightM: toFiniteOrNull(r.ceilingHeightM),
        ...(boundsM ? { boundsM } : {}),
        confidence: pickConfidence(r.confidence)
      };
    });

  const rawDoors = Array.isArray(raw?.doors) ? raw.doors : [];
  const doors = rawDoors
    .filter((d: any) => d && typeof d === 'object')
    .map((d: any, idx: number) => ({
      doorId: String(d.doorId || `door_${idx + 1}`),
      roomId: String(d.roomId || rooms[0]?.roomId || 'unknown'),
      wallSide: pickWallSide(d.wallSide),
      widthM: toFiniteOrNull(d.widthM),
      heightM: toFiniteOrNull(d.heightM),
      positionRatio:
        typeof d.positionRatio === 'number' && Number.isFinite(d.positionRatio)
          ? Math.max(0, Math.min(1, Math.round(d.positionRatio * 100) / 100))
          : null,
      confidence: pickConfidence(d.confidence)
    }));

  const rawWindows = Array.isArray(raw?.windows) ? raw.windows : [];
  const windows = rawWindows
    .filter((w: any) => w && typeof w === 'object')
    .map((w: any, idx: number) => {
      const widthM = toFiniteOrNull(w.widthM);
      const heightM = toFiniteOrNull(w.heightM);
      const areaSqM =
        toFiniteOrNull(w.areaSqM) ??
        (widthM !== null && heightM !== null ? Math.round(widthM * heightM * 100) / 100 : null);
      return {
        windowId: String(w.windowId || `win_${idx + 1}`),
        roomId: String(w.roomId || rooms[0]?.roomId || 'unknown'),
        wallSide: pickWallSide(w.wallSide),
        opensTo: pickExposure(w.opensTo),
        widthM,
        heightM,
        sillHeightM: toNonNegOrNull(w.sillHeightM),
        areaSqM,
        positionRatio:
          typeof w.positionRatio === 'number' && Number.isFinite(w.positionRatio)
            ? Math.max(0, Math.min(1, Math.round(w.positionRatio * 100) / 100))
            : null,
        confidence: pickConfidence(w.confidence)
      };
    });

  const rawStairs = Array.isArray(raw?.stairs) ? raw.stairs : [];
  const stairs = rawStairs
    .filter((s: any) => s && typeof s === 'object')
    .map((s: any, idx: number) => ({
      stairId: String(s.stairId || `stair_${idx + 1}`),
      widthM: toFiniteOrNull(s.widthM),
      riserM: toFiniteOrNull(s.riserM),
      treadM: toFiniteOrNull(s.treadM),
      headroomM: toFiniteOrNull(s.headroomM),
      confidence: pickConfidence(s.confidence)
    }));

  const areaParts = [req?.uploadLocation?.trim(), req?.city?.trim()].filter(Boolean);
  const areaContext =
    typeof raw?.areaContext === 'string' && raw.areaContext.trim()
      ? raw.areaContext.trim().slice(0, 120)
      : areaParts.length > 0
        ? areaParts.join(', ').slice(0, 120)
        : null;

  const unknownItems: string[] = Array.isArray(raw?.unknownItems)
    ? raw.unknownItems.map((item: unknown) => String(item).trim()).filter(Boolean)
    : [];

  if (northDirectionDeg === null && !unknownItems.some((x) => x.toLowerCase().includes('north'))) {
    unknownItems.unshift('North direction / arrow could not be confirmed from drawing.');
  }

  return {
    floorsCount,
    areaContext,
    northDirectionDeg,
    northConfidence: northDirectionDeg === null ? 'low' : pickConfidence(raw?.northConfidence),
    plot: {
      widthM: plotW,
      depthM: plotD,
      areaSqM: plotArea,
      confidence: pickConfidence(raw?.plot?.confidence)
    },
    buildingOutline: {
      widthM: bW,
      depthM: bD,
      footprintSqM: bFootprint,
      buildingHeightM: toFiniteOrNull(raw?.buildingOutline?.buildingHeightM),
      setbacksM: {
        frontM: toNonNegOrNull(raw?.buildingOutline?.setbacksM?.frontM),
        rearM: toNonNegOrNull(raw?.buildingOutline?.setbacksM?.rearM),
        leftSideM: toNonNegOrNull(raw?.buildingOutline?.setbacksM?.leftSideM),
        rightSideM: toNonNegOrNull(raw?.buildingOutline?.setbacksM?.rightSideM)
      },
      confidence: pickConfidence(raw?.buildingOutline?.confidence)
    },
    rooms,
    doors,
    windows,
    stairs,
    unknownItems
  };
}

function extractBase64Payload(dataUrl: string): { mimeType: string; base64Data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64Data: match[2] };
}

/** Validates model choice against approved free-tier models only. */
export function resolvePlanReaderModel(requested?: string): PlanReaderModel {
  if (requested === 'gemini-4-hydrogen') return 'gemini-4-hydrogen';
  if (requested === 'gemini-3.5-flash-lite') return 'gemini-3.5-flash-lite';
  if (requested === 'gemini-3.1-flash-lite') return 'gemini-3.1-flash-lite';
  if (requested === 'gemini-3.8-flash') return 'gemini-3.8-flash';
  return DEFAULT_PLAN_READER_MODEL;
}

/** Ordered list of free-tier fallback models when a primary model is rate-limited or in high demand. */
export function buildPlanReaderFallbackChain(primary: PlanReaderModel): PlanReaderModel[] {
  const order: PlanReaderModel[] = [
    primary,
    'gemini-3.8-flash',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite'
  ];
  return Array.from(new Set(order));
}

function isRetryableQuotaOrDemandError(status: number, msgLower: string): boolean {
  return (
    status === 429 ||
    status === 503 ||
    status === 504 ||
    status === 404 ||
    msgLower.includes('429') ||
    msgLower.includes('503') ||
    msgLower.includes('rate limit') ||
    msgLower.includes('resource_exhausted') ||
    msgLower.includes('high demand') ||
    msgLower.includes('unavailable') ||
    msgLower.includes('not found')
  );
}

function isDailyQuotaMessage(msgLower: string): boolean {
  return (
    msgLower.includes('daily') ||
    msgLower.includes('per day') ||
    msgLower.includes('requests per day') ||
    msgLower.includes('limit: 0') ||
    msgLower.includes('limit: 20')
  );
}

/**
 * Calls free Gemini Interactions API first with structured output, falling back to
 * Anthropic Claude, and then free local/self-hosted Ollama if earlier providers fail.
 */
export async function readPlanWithGemini(
  req: ReadPlanRequestBody,
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfigOpt?: Partial<OllamaConfig> | string | null
): Promise<PlanReadResult> {
  const { geminiKey, claudeKey, ollamaConfig } = resolveAiProviderKeys(
    apiKey,
    claudeApiKey,
    ollamaConfigOpt
  );

  if (!geminiKey && !claudeKey && !ollamaConfig) {
    return {
      ok: false,
      statusCode: 503,
      errorCode: 'GEMINI_NOT_CONFIGURED',
      message: 'Server Gemini key is not set yet.'
    };
  }

  if (!Array.isArray(req.pages) || req.pages.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_REQUEST',
      message: 'Please upload at least one plan page before reading.'
    };
  }

  if (req.pages.length > DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_REQUEST',
      message: `Maximum ${DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject} pages allowed per request.`
    };
  }

  const imageInputs: Array<{
    type: 'image';
    data: string;
    mime_type: string;
    resolution: 'high';
  }> = [];

  for (const page of req.pages) {
    const parsedImg = extractBase64Payload(String(page.dataUrl || ''));
    if (!parsedImg) {
      return {
        ok: false,
        statusCode: 400,
        errorCode: 'INVALID_REQUEST',
        message: 'Plan page must be a valid shrunk image data URL.'
      };
    }
    imageInputs.push({
      type: 'image',
      data: parsedImg.base64Data,
      mime_type: parsedImg.mimeType,
      resolution: 'high'
    });
  }

  const promptText = buildPlanReadingPrompt(req);
  const failures: Array<{ model: PlanReaderModel; status: number; rawMsg: string; isDaily: boolean }> = [];

  if (geminiKey) {
    const primaryModel = resolvePlanReaderModel(req.model);
    const candidateModels = buildPlanReaderFallbackChain(primaryModel);
    const client = new GoogleGenAI({ apiKey: geminiKey, apiVersion: 'v1beta' });

    for (const modelUsed of candidateModels) {
      const t0 = Date.now();
      console.log(`[planReader] starting model=${modelUsed} pages=${imageInputs.length}`);

      try {
        const interactionPayload: Record<string, any> = {
          model: modelUsed,
          store: false,
          input: [{ type: 'text', text: promptText }, ...imageInputs],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PLAN_DATA_JSON_SCHEMA
          }
        };
        if (modelUsed === 'gemini-3.8-flash' || modelUsed === 'gemini-4-hydrogen') {
          interactionPayload.generation_config = { thinking_level: 'low' };
        }

        const interaction = await client.interactions.create(
          interactionPayload as any,
          {
            timeout_ms: 90_000,
            retries: { strategy: 'none' }
          }
        );

        const rawText = (interaction.output_text || '').trim();
        console.log(`[planReader] finished model=${modelUsed} ms=${Date.now() - t0} len=${rawText.length}`);
        if (!rawText) {
          return {
            ok: false,
            statusCode: 422,
            errorCode: 'UNREADABLE_PLAN',
            message: 'We could not read this page clearly',
            details: ['Empty structured response from Gemini.']
          };
        }

        let rawJson: any;
        try {
          rawJson = JSON.parse(rawText);
        } catch {
          return {
            ok: false,
            statusCode: 422,
            errorCode: 'UNREADABLE_PLAN',
            message: 'We could not read this page clearly',
            details: ['Gemini returned malformed JSON.']
          };
        }

        const normalized = normalizeRawPlanData(rawJson, req);
        const validation = validatePlanData(normalized);
        if (!validation.ok) {
          return {
            ok: false,
            statusCode: 422,
            errorCode: 'UNREADABLE_PLAN',
            message: 'We could not read this page clearly',
            details: validation.errors
          };
        }

        return {
          ok: true,
          modelUsed,
          planData: normalized,
          rawTextLength: rawText.length
        };
      } catch (err: any) {
        const rawMsg = String(err?.message || err || '');
        const msgLower = rawMsg.toLowerCase();
        const status = Number(err?.status || err?.statusCode || 0);
        console.error(`[planReader] ${modelUsed} failure:`, status, rawMsg.slice(0, 260));

        if (isRetryableQuotaOrDemandError(status, msgLower)) {
          failures.push({
            model: modelUsed,
            status,
            rawMsg,
            isDaily: isDailyQuotaMessage(msgLower)
          });
          continue;
        }

        // Unexpected Gemini failure — still fall through to Claude if configured
        failures.push({
          model: modelUsed,
          status: status || 502,
          rawMsg,
          isDaily: false
        });
        break;
      }
    }
  }

  let claudeErrorResult: PlanReadResult | null = null;

  // 2nd fallback: Anthropic Claude strictly after Gemini has failed (or wasn't configured)
  if (claudeKey) {
    console.log(`[planReader] Gemini unavailable, falling back to Anthropic Claude pages=${imageInputs.length}`);
    const claudeRes = await callClaudeStructuredTool({
      apiKey: claudeKey,
      tier: 'plan',
      toolName: 'submit_floor_plan_data',
      toolDescription: 'Submit extracted house plan dimensions and confidence fields strictly in metres and square metres.',
      inputSchema: PLAN_DATA_JSON_SCHEMA,
      content: [
        ...imageInputs.map((img) => ({
          type: 'image' as const,
          source: {
            type: 'base64' as const,
            media_type: normalizeClaudeMediaType(img.mime_type),
            data: img.data
          }
        })),
        { type: 'text' as const, text: promptText }
      ]
    });

    if (claudeRes.ok) {
      const normalized = normalizeRawPlanData(claudeRes.data, req);
      const validation = validatePlanData(normalized);
      if (!validation.ok) {
        return {
          ok: false,
          statusCode: 422,
          errorCode: 'UNREADABLE_PLAN',
          message: 'We could not read this page clearly',
          details: validation.errors
        };
      }
      return {
        ok: true,
        modelUsed: claudeRes.modelUsed,
        planData: normalized,
        rawTextLength: JSON.stringify(claudeRes.data).length
      };
    }

    claudeErrorResult =
      claudeRes.errorCode === 'CLAUDE_CREDIT_EMPTY'
        ? {
            ok: false,
            statusCode: 429,
            errorCode: 'GEMINI_DAILY',
            message: "Today's free AI limit is used up and the backup credit balance is exhausted."
          }
        : {
            ok: false,
            statusCode: claudeRes.statusCode,
            errorCode: 'GEMINI_BUSY',
            message: 'The AI helper is busy. Try again in about 2 minutes.'
          };
  }

  // 3rd fallback: Free local/self-hosted Ollama via OLLAMA_BASE_URL (or OLLAMA_USE_LOCAL=true)
  if (ollamaConfig) {
    console.log(`[planReader] Trying Ollama backup (${ollamaConfig.baseUrl}) pages=${imageInputs.length}`);
    const ollamaRes = await callOllamaStructuredChat({
      config: ollamaConfig,
      tier: 'plan',
      prompt: promptText,
      images: imageInputs.map((img) => img.data),
      schema: PLAN_DATA_JSON_SCHEMA
    });

    if (ollamaRes.ok) {
      const normalized = normalizeRawPlanData(ollamaRes.data, req);
      const validation = validatePlanData(normalized);
      if (!validation.ok) {
        return {
          ok: false,
          statusCode: 422,
          errorCode: 'UNREADABLE_PLAN',
          message: 'We could not read this page clearly',
          details: validation.errors
        };
      }
      return {
        ok: true,
        modelUsed: ollamaRes.modelUsed,
        planData: normalized,
        rawTextLength: JSON.stringify(ollamaRes.data).length
      };
    }

    if (claudeErrorResult && claudeErrorResult.ok === false && claudeErrorResult.errorCode === 'GEMINI_DAILY') {
      return claudeErrorResult;
    }
    return {
      ok: false,
      statusCode: ollamaRes.statusCode,
      errorCode: 'GEMINI_BUSY',
      message: 'The AI helper is busy. Try again in about 2 minutes.'
    };
  }

  if (claudeErrorResult) {
    return claudeErrorResult;
  }

  const last = failures[failures.length - 1];
  if (failures.length > 0 && failures.every((f) => f.isDaily)) {
    return {
      ok: false,
      statusCode: 429,
      errorCode: 'GEMINI_DAILY',
      message:
        "Today's free AI limit is used up. It refills around 1:00 pm India time (midnight Pacific)."
    };
  }
  if (last && !isRetryableQuotaOrDemandError(last.status, last.rawMsg.toLowerCase())) {
    return {
      ok: false,
      statusCode: 502,
      errorCode: 'GEMINI_ERROR',
      message: 'We could not read this page clearly',
      details: [last.rawMsg.slice(0, 200)]
    };
  }
  return {
    ok: false,
    statusCode: last?.status === 503 ? 503 : 429,
    errorCode: 'GEMINI_BUSY',
    message: 'The AI helper is busy. Try again in about 2 minutes.'
  };
}

export interface PlanReadJob {
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  createdAt: number;
  updatedAt: number;
  result?: PlanReadResult;
}

const PLAN_READ_JOBS = new Map<string, PlanReadJob>();
const JOB_TTL_MS = 15 * 60 * 1000;

function pruneExpiredJobs(): void {
  const cutoff = Date.now() - JOB_TTL_MS;
  for (const [id, job] of PLAN_READ_JOBS.entries()) {
    if (job.updatedAt < cutoff) {
      PLAN_READ_JOBS.delete(id);
    }
  }
}

/** Validates request synchronously and runs Gemini/Claude/Ollama plan reading asynchronously to avoid proxy timeouts. */
export function startPlanReadJob(
  req: ReadPlanRequestBody,
  apiKey?: string,
  claudeApiKey?: string,
  ollamaConfigOpt?: Partial<OllamaConfig> | string | null
): { ok: true; job: PlanReadJob } | { ok: false; error: PlanReadResult } {
  pruneExpiredJobs();
  const { geminiKey, claudeKey, ollamaConfig } = resolveAiProviderKeys(
    apiKey,
    claudeApiKey,
    ollamaConfigOpt
  );

  if (!geminiKey && !claudeKey && !ollamaConfig) {
    return {
      ok: false,
      error: {
        ok: false,
        statusCode: 503,
        errorCode: 'GEMINI_NOT_CONFIGURED',
        message: 'Server Gemini key is not set yet.'
      }
    };
  }

  if (!Array.isArray(req.pages) || req.pages.length === 0) {
    return {
      ok: false,
      error: {
        ok: false,
        statusCode: 400,
        errorCode: 'INVALID_REQUEST',
        message: 'Please upload at least one plan page before reading.'
      }
    };
  }

  const now = Date.now();
  const jobId = `job_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const job: PlanReadJob = {
    jobId,
    status: 'running',
    createdAt: now,
    updatedAt: now
  };
  PLAN_READ_JOBS.set(jobId, job);

  readPlanWithGemini(req, apiKey, claudeApiKey, ollamaConfigOpt)
    .then((res) => {
      job.result = res;
      job.status = res.ok ? 'completed' : 'failed';
      job.updatedAt = Date.now();
    })
    .catch((err) => {
      job.result = {
        ok: false,
        statusCode: 502,
        errorCode: 'GEMINI_ERROR',
        message: 'We could not read this page clearly',
        details: [err instanceof Error ? err.message : String(err)]
      };
      job.status = 'failed';
      job.updatedAt = Date.now();
    });

  return { ok: true, job };
}

/** Returns a tracked plan-reading job by ID (null if missing or cleared after restart). */
export function getPlanReadJob(jobId: string): PlanReadJob | null {
  pruneExpiredJobs();
  return PLAN_READ_JOBS.get(jobId) || null;
}
