import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROJECT_LIMITS,
  type Finding,
  type FixProposal,
  type Lang,
  type SharePacket,
  type SitePhotoRecord
} from '../contract/types';
import { resolveAnthropicApiKey } from './claudeFallback';
import { phraseFindingsWithGemini } from './findingWriter';
import { resolveOllamaConfig } from './ollamaFallback';
import { phraseProposalsWithGemini } from './fixPhraser';
import { InMemoryLocalShareStore } from './localShares';
import {
  analyzeSitePhotosWithGemini,
  fetchAirQualityOpenMeteo,
  geocodeLocationOpenMeteo
} from './siteStudy';
import { mintLiveVoiceToken, type MintLiveTokenRequest } from './liveVoice';
import {
  getPlanReadJob,
  readPlanWithGemini,
  startPlanReadJob,
  type ReadPlanRequestBody
} from './planReader';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

/** Loads gitignored .env key-value pairs into process.env when not already defined. */
export function loadLocalEnv(rootDir = ROOT_DIR): void {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      const value = line.slice(eqIdx + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore unreadable local .env; server environment variables still work.
  }
}

loadLocalEnv(ROOT_DIR);

export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

/** Reads public Firebase client configuration from AI Studio's config file or env vars. */
export function loadFirebasePublicConfig(rootDir = ROOT_DIR): FirebasePublicConfig | null {
  const appletConfigPath = path.join(rootDir, 'firebase-applet-config.json');
  if (fs.existsSync(appletConfigPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(appletConfigPath, 'utf8'));
      if (raw?.apiKey && raw?.projectId && raw?.appId) {
        return {
          apiKey: String(raw.apiKey),
          authDomain: String(raw.authDomain || `${raw.projectId}.firebaseapp.com`),
          projectId: String(raw.projectId),
          appId: String(raw.appId),
          ...(raw.firestoreDatabaseId ? { firestoreDatabaseId: String(raw.firestoreDatabaseId) } : {})
        };
      }
    } catch {
      return null;
    }
  }

  const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  const appId = process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID;
  const authDomain =
    process.env.FIREBASE_AUTH_DOMAIN ||
    process.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (projectId ? `${projectId}.firebaseapp.com` : undefined);
  const firestoreDatabaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID || process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID;

  if (apiKey && projectId && appId && authDomain) {
    return {
      apiKey,
      authDomain,
      projectId,
      appId,
      ...(firestoreDatabaseId ? { firestoreDatabaseId } : {})
    };
  }

  return null;
}

/** Creates the Express app with Day 0 health and config endpoints. */
export function createApiRouter(rootDir = ROOT_DIR) {
  const router = express.Router();
  router.use(express.json({ limit: '10mb' }));
  const localShareStore = new InMemoryLocalShareStore();

  router.get('/health', (_req, res) => {
    const isProd = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
    res.json({
      ok: true,
      mode: isProd ? 'production' : 'development',
      ephemeralDisk: true,
      timestamp: new Date().toISOString()
    });
  });

  router.get('/firebase-config', (_req, res) => {
    const config = loadFirebasePublicConfig(rootDir);
    res.json({
      configured: config !== null,
      config
    });
  });

  router.get('/gemini-status', (_req, res) => {
    const keyConfigured = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
    const claudeConfigured = Boolean(resolveAnthropicApiKey());
    const ollamaConfigured = Boolean(resolveOllamaConfig());
    res.json({ keyConfigured, claudeConfigured, ollamaConfigured });
  });

  router.get('/limits', (_req, res) => {
    res.json({
      limits: DEFAULT_PROJECT_LIMITS,
      dateKey: new Date().toISOString().slice(0, 10)
    });
  });

  router.post('/read-plan', async (req, res) => {
    const body = (req.body || {}) as ReadPlanRequestBody;
    const result = await readPlanWithGemini(body);
    if (!result.ok) {
      res.status(result.statusCode).json(result);
      return;
    }
    res.json(result);
  });

  router.post('/read-plan/jobs', (req, res) => {
    const body = (req.body || {}) as ReadPlanRequestBody;
    const started = startPlanReadJob(body);
    if (!started.ok) {
      const errRes = started.error;
      res.status(errRes.ok ? 400 : errRes.statusCode).json(errRes);
      return;
    }
    res.status(202).json({
      ok: true,
      jobId: started.job.jobId,
      status: started.job.status
    });
  });

  router.get('/read-plan/jobs/:jobId', (req, res) => {
    const job = getPlanReadJob(String(req.params.jobId || ''));
    if (!job) {
      res.status(404).json({
        ok: false,
        errorCode: 'JOB_NOT_FOUND',
        message: 'Plan reading job expired or the server restarted. Please retry.'
      });
      return;
    }
    if (job.status === 'running' || !job.result) {
      res.json({ ok: true, jobId: job.jobId, status: 'running' });
      return;
    }
    if (!job.result.ok) {
      res.status(job.result.statusCode).json(job.result);
      return;
    }
    res.json({ ...job.result, status: 'completed' });
  });

  router.post('/phrase-findings', async (req, res) => {
    const body = (req.body || {}) as { findings?: Finding[]; language?: Lang };
    const findings = Array.isArray(body.findings) ? body.findings : [];
    const language: Lang = body.language === 'hi' || body.language === 'bn' ? body.language : 'en';
    const phrased = await phraseFindingsWithGemini(findings, language);
    res.json(phrased);
  });

  router.get('/geocode', async (req, res) => {
    const q = String(req.query.q || '');
    const result = await geocodeLocationOpenMeteo(q);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  router.get('/air-quality', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const result = await fetchAirQualityOpenMeteo(lat, lng);
    if (!result.ok) {
      res.status(502).json(result);
      return;
    }
    res.json(result);
  });

  router.post('/site-photo-hints', async (req, res) => {
    const body = (req.body || {}) as { photos?: SitePhotoRecord[]; language?: Lang };
    const photos = Array.isArray(body.photos) ? body.photos : [];
    const language: Lang = body.language === 'hi' || body.language === 'bn' ? body.language : 'en';
    const out = await analyzeSitePhotosWithGemini(photos, language);
    res.json(out);
  });

  router.post('/live-voice/token', async (req, res) => {
    const body = (req.body || {}) as MintLiveTokenRequest;
    const out = await mintLiveVoiceToken(body);
    if (!out.ok) {
      res.status(out.statusCode).json(out);
      return;
    }
    res.json(out);
  });

  router.post('/phrase-proposals', async (req, res) => {
    const body = (req.body || {}) as { proposals?: FixProposal[]; language?: Lang };
    const proposals = Array.isArray(body.proposals) ? body.proposals : [];
    const language: Lang = body.language === 'hi' || body.language === 'bn' ? body.language : 'en';
    const out = await phraseProposalsWithGemini(proposals, language);
    res.json(out);
  });

  // Ephemeral local-only share endpoints (inactive when Cloud Firestore is configured)
  router.post('/local-shares', (req, res) => {
    if (loadFirebasePublicConfig(rootDir) !== null) {
      res.status(404).json({ ok: false, message: 'Use Cloud Firestore sharing on deployed server.' });
      return;
    }
    const packet = req.body as SharePacket;
    if (!packet?.token || !packet?.snapshot) {
      res.status(400).json({ ok: false, message: 'Invalid share packet payload.' });
      return;
    }
    res.json({ ok: true, packet: localShareStore.upsert(packet) });
  });

  router.post('/local-shares/:token/active', (req, res) => {
    if (loadFirebasePublicConfig(rootDir) !== null) {
      res.status(404).json({ ok: false });
      return;
    }
    const updated = localShareStore.setActive(req.params.token, Boolean(req.body?.active));
    if (!updated) {
      res.status(404).json({ ok: false, message: 'Share link not found.' });
      return;
    }
    res.json({ ok: true, packet: updated });
  });

  router.get('/local-shares/:token', (req, res) => {
    if (loadFirebasePublicConfig(rootDir) !== null) {
      res.status(404).json({ ok: false });
      return;
    }
    const found = localShareStore.getActive(req.params.token);
    if (!found) {
      res.status(404).json({ ok: false, status: 'revoked_or_missing' });
      return;
    }
    res.json({ ok: true, packet: found });
  });

  router.delete('/local-shares/session/:sessionId', (req, res) => {
    if (loadFirebasePublicConfig(rootDir) !== null) {
      res.status(404).json({ ok: false });
      return;
    }
    const deletedCount = localShareStore.deleteBySession(req.params.sessionId);
    res.json({ ok: true, deletedCount, remainingCount: localShareStore.countAll() });
  });

  return router;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.argv.includes('--production') || process.env.NODE_ENV === 'production';

  app.use('/api', createApiRouter(ROOT_DIR));

  if (isProd) {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
      configFile: path.join(ROOT_DIR, 'vite.config.ts')
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NirmanSathi server listening on http://localhost:${port}`);
  });
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
