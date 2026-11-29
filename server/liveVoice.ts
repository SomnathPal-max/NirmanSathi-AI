import { GoogleGenAI } from '@google/genai';
import type { Lang } from '../contract/types';
import {
  buildLiveWalkSystemInstruction,
  LIVE_WALK_STEPS,
  type LiveWalkStepId
} from '../rule-engine/liveWalk';

export const LIVE_VOICE_MODEL = 'gemini-3.8-live';

export interface MintLiveTokenRequest {
  language?: Lang;
  currentStepId?: string;
  completedSteps?: string[];
}

export type MintLiveTokenResult =
  | {
      ok: true;
      token: string;
      model: string;
      expireTime: string;
      systemInstruction: string;
    }
  | {
      ok: false;
      statusCode: number;
      errorKind: 'gemini_busy' | 'gemini_daily' | 'unknown';
      message: string;
    };

function isValidStepId(id: string | undefined): id is LiveWalkStepId {
  return Boolean(id && LIVE_WALK_STEPS.some((s) => s.id === id));
}

/**
 * Mints a short-lived single-session Gemini Live ephemeral token on the server (`v1alpha`).
 * Never returns or logs GEMINI_API_KEY; locks token use to gemini-3.8-live with finite expiry.
 */
export async function mintLiveVoiceToken(
  reqBody: MintLiveTokenRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
): Promise<MintLiveTokenResult> {
  if (!apiKey?.trim()) {
    return {
      ok: false,
      statusCode: 503,
      errorKind: 'gemini_busy',
      message: 'Live voice is unavailable right now because no server AI key is set.'
    };
  }

  const language: Lang =
    reqBody.language === 'hi' || reqBody.language === 'bn' ? reqBody.language : 'en';
  const currentStepId: LiveWalkStepId = isValidStepId(reqBody.currentStepId)
    ? reqBody.currentStepId
    : 'north_side';
  const completedSteps: LiveWalkStepId[] = Array.isArray(reqBody.completedSteps)
    ? reqBody.completedSteps.filter((id): id is LiveWalkStepId => isValidStepId(id))
    : [];

  const systemInstruction = buildLiveWalkSystemInstruction(
    language,
    currentStepId,
    completedSteps
  );

  try {
    const client = new GoogleGenAI({
      apiKey: apiKey.trim(),
      httpOptions: { apiVersion: 'v1alpha' }
    });
    const expireTime = new Date(Date.now() + 25 * 60_000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 3 * 60_000).toISOString();

    const authToken = await client.authTokens.create({
      config: {
        uses: 5,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: LIVE_VOICE_MODEL
        }
      }
    });

    if (!authToken?.name) {
      return {
        ok: false,
        statusCode: 502,
        errorKind: 'gemini_busy',
        message: 'Could not prepare a voice session right now.'
      };
    }

    return {
      ok: true,
      token: authToken.name,
      model: LIVE_VOICE_MODEL,
      expireTime,
      systemInstruction
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted')) {
      const isDaily = msg.includes('daily') || msg.includes('quota');
      return {
        ok: false,
        statusCode: 429,
        errorKind: isDaily ? 'gemini_daily' : 'gemini_busy',
        message: isDaily
          ? "Today's free live voice limit is full. Switch to the typed form below."
          : 'Live voice helper is busy right now. Switch to the typed form below.'
      };
    }
    return {
      ok: false,
      statusCode: 502,
      errorKind: 'unknown',
      message: 'Live voice could not start right now. Use the typed form below.'
    };
  }
}
