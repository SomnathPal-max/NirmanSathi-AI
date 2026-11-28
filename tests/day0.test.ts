import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PassThrough } from 'node:stream';
import http from 'node:http';
import express from 'express';
import { createApiRouter, loadFirebasePublicConfig } from '../server/index';
import {
  computeScaledDimensions,
  estimateDataUrlBytes,
  FIRESTORE_DOC_LIMIT_BYTES
} from '../app/lib/imageShrink';
import { buildDay0TestRoom, pickSupportedVideoMimeType } from '../viewer-3d/previewScene';
import { COPY } from '../app/i18n';

async function invokeApp(
  app: express.Express,
  method: string,
  url: string
): Promise<{ status: number; body: any }> {
  return await new Promise((resolve, reject) => {
    const socket = new PassThrough() as any;
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {};

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: any, ...args: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return origWrite(chunk, ...args);
    }) as any;

    res.end = ((chunk?: any, ...args: any[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed: any = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // leave as text
      }
      resolve({ status: res.statusCode, body: parsed });
      return origEnd(chunk, ...args);
    }) as any;

    app(req, res, (err?: any) => {
      if (err) reject(err);
    });
    req.push(null);
  });
}

describe('Day 0 image shrinking & Firestore budget', () => {
  it('scales large dimensions so longest side <= maxDim while preserving aspect ratio', () => {
    expect(computeScaledDimensions(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 });
    expect(computeScaledDimensions(800, 600, 1024)).toEqual({ width: 800, height: 600 });
  });

  it('measures UTF-8 bytes of a data URL safely under the 1 MiB Firestore document cap', () => {
    const sample = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
    const bytes = estimateDataUrlBytes(sample);
    expect(bytes).toBe(1023);
    expect(bytes).toBeLessThan(FIRESTORE_DOC_LIMIT_BYTES);
  });
});

describe('Day 0 server API endpoints', () => {
  it('returns /api/health ok and /api/firebase-config unconfigured when no config exists', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-day0-'));
    try {
      const app = express();
      app.use('/api', createApiRouter(tmpDir));

      const health = await invokeApp(app, 'GET', '/api/health');
      expect(health.status).toBe(200);
      expect(health.body.ok).toBe(true);
      expect(health.body.ephemeralDisk).toBe(true);

      const fb = await invokeApp(app, 'GET', '/api/firebase-config');
      expect(fb.status).toBe(200);
      expect(fb.body.configured).toBe(false);
      expect(fb.body.config).toBeNull();

      const gem = await invokeApp(app, 'GET', '/api/gemini-status');
      expect(gem.status).toBe(200);
      expect(typeof gem.body.keyConfigured).toBe('boolean');
      expect(JSON.stringify(gem.body)).not.toContain('AIza');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('reads firebase-applet-config.json when present without crashing', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-day0-fb-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'firebase-applet-config.json'),
        JSON.stringify({
          apiKey: 'public-web-api-key',
          authDomain: 'demo.firebaseapp.com',
          projectId: 'demo-proj',
          appId: '1:123:web:abc',
          firestoreDatabaseId: 'ai-studio-db'
        })
      );
      const loaded = loadFirebasePublicConfig(tmpDir);
      expect(loaded).toEqual({
        apiKey: 'public-web-api-key',
        authDomain: 'demo.firebaseapp.com',
        projectId: 'demo-proj',
        appId: '1:123:web:abc',
        firestoreDatabaseId: 'ai-studio-db'
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Day 0 3D recording & wording safety', () => {
  it('constructs the deterministic 3D Day 0 test room with floor, walls, and openings', () => {
    const room = buildDay0TestRoom();
    expect(room.children.length).toBe(10);
  });

  it('picks the first supported MediaRecorder MIME type', () => {
    expect(pickSupportedVideoMimeType((m) => m === 'video/webm;codecs=vp8')).toBe(
      'video/webm;codecs=vp8'
    );
    expect(pickSupportedVideoMimeType(() => false)).toBeNull();
  });

  it('contains zero banned words across all owner-facing UI strings', () => {
    const banned = /\b(approved|safe|compliant|certified|accurate)\b/i;
    for (const [lang, bundle] of Object.entries(COPY)) {
      for (const [key, value] of Object.entries(bundle)) {
        const text = Array.isArray(value) ? value.join(' ') : value;
        expect(text, `${lang}.${key} matched banned word`).not.toMatch(banned);
      }
    }
  });
});
