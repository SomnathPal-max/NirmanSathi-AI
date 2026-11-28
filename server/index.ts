import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PROJECT_LIMITS } from '../contract/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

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
  router.use(express.json({ limit: '1mb' }));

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
    res.json({ keyConfigured });
  });

  router.get('/limits', (_req, res) => {
    res.json({
      limits: DEFAULT_PROJECT_LIMITS,
      dateKey: new Date().toISOString().slice(0, 10)
    });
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
