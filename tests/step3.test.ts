import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { computeProjectStorageSummary, savePlanFiles } from '../app/lib/planFiles';
import { speechLocaleForLang } from '../app/lib/speechNote';
import { containsBannedWord } from '../contract/validators';
import { COPY } from '../app/i18n';
import type { Lang } from '../contract/types';

describe('Step 3 upload, storage budget, and PDF setup', () => {
  it('computes honest shrunk storage totals and percentages vs 1 MiB doc and 1 GiB free cap', () => {
    const summary = computeProjectStorageSummary([
      { originalBytes: 1_850_000, shrunkBytes: 240_000 },
      { originalBytes: 900_000, shrunkBytes: 180_000 }
    ]);
    expect(summary.pageCount).toBe(2);
    expect(summary.maxPages).toBe(6);
    expect(summary.totalShrunkBytes).toBe(420_000);
    expect(summary.totalOriginalBytes).toBe(2_750_000);
    expect(summary.percentOfSingleDocLimitMax).toBeCloseTo((240_000 / 1_048_576) * 100, 1);
    expect(summary.percentOfTotalFreeDb).toBeGreaterThan(0);
  });

  it('rejects uploads exceeding maxPlanPagesPerProject (6)', async () => {
    const fakePages = Array.from({ length: 2 }, (_, idx) => ({
      pageNumber: idx + 1,
      mimeType: 'image/jpeg',
      originalBytes: 1000,
      shrunkBytes: 500,
      widthPx: 1000,
      heightPx: 1000,
      dataUrl: 'data:image/jpeg;base64,AAA'
    }));

    await expect(
      savePlanFiles({} as any, 's1', 'p1', fakePages, 5, 6)
    ).rejects.toThrow('PAGE_LIMIT_EXCEEDED:6');
  });

  it('includes pdfjs-dist worker asset and sample PDF on disk', () => {
    const workerPath = path.resolve('node_modules/pdfjs-dist/build/pdf.worker.min.mjs');
    expect(fs.existsSync(workerPath)).toBe(true);
    expect(fs.existsSync(path.resolve('samples/sample-plan.pdf'))).toBe(true);
  });

  it('maps speech dictation locales and keeps all Step 3 strings free of banned words', () => {
    expect(speechLocaleForLang('en')).toBe('en-IN');
    expect(speechLocaleForLang('hi')).toBe('hi-IN');
    expect(speechLocaleForLang('bn')).toBe('bn-IN');

    for (const l of ['en', 'hi', 'bn'] as Lang[]) {
      for (const val of Object.values(COPY[l])) {
        const texts = Array.isArray(val) ? val : [val];
        for (const txt of texts) {
          expect(containsBannedWord(txt), `${l}: ${txt}`).toBeNull();
        }
      }
    }
  });
});
