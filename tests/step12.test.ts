import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_PROJECT_LIMITS, type DailyUsageCounter, type Lang } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import { COPY } from '../app/i18n';
import {
  canConsumeDailyStep,
  canCreateProject,
  classifyError,
  formatLimitOrErrorMessage,
  type ErrorKind
} from '../app/lib/limits';
import { savePlanFiles } from '../app/lib/planFiles';
import { canFetchOpenMeteoToday, saveSitePhoto } from '../app/lib/siteStudyStore';
import { startPlanReadJob } from '../server/planReader';

function walkCodeFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkCodeFiles(full));
    } else if (/\.(ts|tsx|js|mjs|html|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Step 12: Limit boundaries, error recovery messages & safety audit', () => {
  it('enforces all 7 free-tier caps cleanly without blank screens', async () => {
    // 1. maxProjects = 3
    expect(canCreateProject(2, DEFAULT_PROJECT_LIMITS)).toBe(true);
    expect(canCreateProject(3, DEFAULT_PROJECT_LIMITS)).toBe(false);

    // 2. maxPlanPagesPerProject = 6
    await expect(
      savePlanFiles(
        {} as any,
        's_test',
        'p_test',
        [
          {
            pageNumber: 1,
            mimeType: 'image/jpeg',
            originalBytes: 1000,
            shrunkBytes: 500,
            widthPx: 800,
            heightPx: 600,
            dataUrl: 'data:image/jpeg;base64,AA'
          }
        ],
        DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject,
        DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject
      )
    ).rejects.toThrow('PAGE_LIMIT_EXCEEDED:6');

    // 3. maxPhotosPerProject = 8
    await expect(
      saveSitePhoto(
        {} as any,
        's_test',
        'p_test',
        { slot: 'road', dataUrl: 'data:image/jpeg;base64,AA', bytes: 100 },
        DEFAULT_PROJECT_LIMITS.maxPhotosPerProject,
        DEFAULT_PROJECT_LIMITS.maxPhotosPerProject
      )
    ).rejects.toThrow('PHOTO_LIMIT_EXCEEDED:8');

    // 4, 5, 6. Daily AI step allowances
    const exhaustedCounter: DailyUsageCounter = {
      sessionId: 's_test',
      dateKey: '2026-11-29',
      planReadingsUsed: DEFAULT_PROJECT_LIMITS.maxPlanReadingsPerDay,
      voiceWalksUsed: DEFAULT_PROJECT_LIMITS.maxVoiceWalksPerDay,
      findingWordsUsed: DEFAULT_PROJECT_LIMITS.maxFindingWordCallsPerDay,
      openMeteoLookupsByProject: { p1: DEFAULT_PROJECT_LIMITS.maxOpenMeteoLookupsPerProjectPerDay }
    };
    expect(canConsumeDailyStep(exhaustedCounter, 'plan_reading')).toBe(false);
    expect(canConsumeDailyStep(exhaustedCounter, 'voice_walk')).toBe(false);
    expect(canConsumeDailyStep(exhaustedCounter, 'finding_words')).toBe(false);

    // 7. Open-Meteo 1 lookup per project per day
    expect(canFetchOpenMeteoToday(exhaustedCounter, 'p1')).toBe(false);
    expect(canFetchOpenMeteoToday(exhaustedCounter, 'p2')).toBe(true);
  });

  it('maps Gemini, Firestore, network restart, and limit failures cleanly in EN/HI/BN', () => {
    expect(classifyError(new Error('429 Too many requests from upstream'))).toBe('gemini_busy');
    expect(classifyError(new Error('Gemini daily free tier limit exceeded'))).toBe('gemini_daily');
    expect(classifyError(new Error('FirebaseError: resource-exhausted'))).toBe('firestore_daily');
    expect(classifyError(new TypeError('Failed to fetch'))).toBe('server_restarted');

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

    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const kind of kinds) {
        const msg = formatLimitOrErrorMessage(kind, lang);
        expect(msg.trim().length).toBeGreaterThan(8);
        expect(containsBannedWord(msg), `Banned word in ${kind}.${lang}`).toBeNull();
        expect(/सुरक्षित|निरापद|অনুমোদিত|সুরক্ষিত/i.test(msg), `Local banned in ${kind}.${lang}`).toBe(
          false
        );
      }
    }

    // Also verify missing server Gemini key returns clean JSON error instead of throwing
    const noKeyJob = startPlanReadJob({ pages: [{ pageNumber: 1, mimeType: 'image/jpeg', dataUrl: 'data:image/jpeg;base64,AA' }] }, '');
    expect(noKeyJob.ok).toBe(false);
    if (!noKeyJob.ok) {
      expect(noKeyJob.error.errorCode).toBe('GEMINI_NOT_CONFIGURED');
    }
  });

  it('passes /safety-audit across runtime directories (no secrets, no sample embeds, no banned claims)', () => {
    const root = path.resolve(__dirname, '..');
    const runtimeDirs = ['app', 'server', 'rule-engine', 'viewer-3d', 'contract'];
    const files = runtimeDirs.flatMap((d) => walkCodeFiles(path.join(root, d)));

    expect(files.length).toBeGreaterThan(20);

    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const rel = path.relative(root, file);
      expect(/AIza[0-9A-Za-z_-]{20,}/.test(text), `Possible Google API key literal in ${rel}`).toBe(false);
      expect(/coming soon/i.test(text), `"coming soon" stub in ${rel}`).toBe(false);
      expect(/samples\//i.test(text), `Sample path reference in runtime file ${rel}`).toBe(false);
    }

    // Consent, localized banned-word scan, & second-opinion required wording checks
    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const [key, raw] of Object.entries(COPY[lang])) {
        if (key === 'safetyLine') continue; // contains the explicit negation "not an approval / मंज़ूरी नहीं / অনুমোদন নয়"
        const txt = Array.isArray(raw) ? raw.join(' ') : String(raw);
        expect(containsBannedWord(txt), `Banned EN word in COPY.${lang}.${key}`).toBeNull();
        expect(
          /सुरक्षित|निरापद|प्रमाणित|मंजूर|अनुमोदित|सटीक|অনুমোদিত|সুরক্ষিত|সঠিকতম/i.test(txt),
          `Banned localized assurance word in COPY.${lang}.${key}`
        ).toBe(false);
      }
    }

    expect(COPY.en.safetyLine).toBe(
      'A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city.'
    );
    expect(COPY.en.consentPoints.join(' ')).toContain('free-tier AI');
    expect(COPY.en.airDisclaimerText).toContain('Regional hint');
    expect(COPY.en.walkthroughNotice).toContain('preview walkthrough');
  });
});
