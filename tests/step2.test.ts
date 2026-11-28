import { describe, expect, it } from 'vitest';
import { PassThrough } from 'node:stream';
import http from 'node:http';
import express from 'express';
import { createApiRouter } from '../server/index';
import { DEFAULT_PROJECT_LIMITS, type Lang } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import {
  canConsumeDailyStep,
  canCreateProject,
  classifyError,
  formatLimitOrErrorMessage,
  type ErrorKind
} from '../app/lib/limits';
import { COPY } from '../app/i18n';

async function invokeGet(app: express.Express, url: string) {
  return await new Promise<{ status: number; body: any }>((resolve, reject) => {
    const socket = new PassThrough() as any;
    const req = new http.IncomingMessage(socket);
    req.method = 'GET';
    req.url = url;
    req.headers = {};

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    res.write = ((c: any, ...a: any[]) => {
      if (c) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      return origWrite(c, ...a);
    }) as any;
    res.end = ((c?: any, ...a: any[]) => {
      if (c && typeof c !== 'function') chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) });
      return origEnd(c, ...a);
    }) as any;
    app(req, res, (e?: any) => e && reject(e));
    req.push(null);
  });
}

describe('Step 2 limits, errors, and safety wording', () => {
  it('exposes approved project and daily limits from GET /api/limits', async () => {
    const app = express();
    app.use('/api', createApiRouter());
    const res = await invokeGet(app, '/api/limits');
    expect(res.status).toBe(200);
    expect(res.body.limits).toEqual(DEFAULT_PROJECT_LIMITS);
    expect(res.body.dateKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('enforces maxProjects = 3 and daily step allowances', () => {
    expect(canCreateProject(0)).toBe(true);
    expect(canCreateProject(2)).toBe(true);
    expect(canCreateProject(3)).toBe(false);

    const counter = {
      sessionId: 's1',
      dateKey: '2026-11-29',
      planReadingsUsed: 3,
      findingWordsUsed: 2,
      voiceWalksUsed: 1,
      openMeteoLookupsByProject: {}
    };
    expect(canConsumeDailyStep(counter, 'plan_reading')).toBe(false);
    expect(canConsumeDailyStep(counter, 'voice_walk')).toBe(true);
    expect(canConsumeDailyStep(counter, 'finding_words')).toBe(true);
  });

  it('classifies Firestore quota and Gemini 429 errors cleanly', () => {
    expect(classifyError(new Error('resource-exhausted: Quota exceeded'))).toBe('firestore_daily');
    expect(classifyError(new Error('HTTP 429 Too Many Requests'))).toBe('gemini_busy');
    expect(classifyError(new Error('Failed to fetch'))).toBe('server_restarted');
  });

  it('provides plain messages in EN, HI, BN with zero banned words', () => {
    const kinds: ErrorKind[] = [
      'gemini_busy',
      'gemini_daily',
      'firestore_daily',
      'owner_daily_limit',
      'project_cap',
      'voice_limit',
      'open_meteo',
      'server_restarted',
      'firebase_unconfigured',
      'unknown'
    ];
    const langs: Lang[] = ['en', 'hi', 'bn'];
    for (const k of kinds) {
      for (const l of langs) {
        const msg = formatLimitOrErrorMessage(k, l);
        expect(msg.length).toBeGreaterThan(10);
        expect(containsBannedWord(msg)).toBeNull();
      }
    }

    for (const l of langs) {
      for (const val of Object.values(COPY[l])) {
        const texts = Array.isArray(val) ? val : [val];
        for (const txt of texts) {
          expect(containsBannedWord(txt), `${l}: ${txt}`).toBeNull();
        }
      }
    }
  });
});
