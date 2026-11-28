import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { readPlanWithGemini, type PlanReaderModel } from '../server/planReader';

const TARGET_URL = process.env.BENCHMARK_URL || 'http://localhost:3000';
const SCRATCH_OUT =
  process.env.D5_OUT ||
  'C:\\Users\\Somnath\\.gemini\\antigravity\\brain\\a223a91c-b4a1-420e-9628-3e47ee0984f9\\scratch\\d5-sample-check.json';

function parseRunsArg(): number {
  const arg = process.argv.find((a) => a.startsWith('--runs='));
  const parsed = arg ? Number(arg.slice('--runs='.length)) : 1;
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 3 ? parsed : 1;
}

async function renderSamplePdfFirstPageJpeg(): Promise<string> {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(TARGET_URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('plan-upload-input').setInputFiles(path.resolve('samples/sample-plan.pdf'));
    const img = page.locator('[data-testid="uploaded-page-card"] img').first();
    await img.waitFor({ state: 'visible', timeout: 25000 });
    const src = await img.getAttribute('src');
    if (!src || !src.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Failed to obtain shrunk JPEG data URL from uploaded sample PDF.');
    }
    return src;
  } finally {
    await browser.close();
  }
}

async function main() {
  const runsPerModel = parseRunsArg();
  const dataUrl = await renderSamplePdfFirstPageJpeg();
  const models: PlanReaderModel[] = ['gemini-3.8-flash', 'gemini-4-hydrogen'];
  const report: Record<string, any[]> = {};

  for (const model of models) {
    report[model] = [];
    for (let i = 0; i < runsPerModel; i += 1) {
      if (i > 0) {
        // Respect 5 RPM free-tier ceiling safely (~13s spacing per model)
        await new Promise((r) => setTimeout(r, 13000));
      }
      const startedAt = Date.now();
      const result = await readPlanWithGemini({
        pages: [{ pageNumber: 1, mimeType: 'image/jpeg', dataUrl }],
        city: 'Kolkata',
        uploadLocation: 'Kolkata ground floor plan',
        floorsExpected: 1,
        model
      });
      const elapsedMs = Date.now() - startedAt;
      report[model].push({
        run: i + 1,
        elapsedMs,
        ok: result.ok,
        ...(result.ok
          ? {
              roomsCount: result.planData.rooms.length,
              doorsCount: result.planData.doors.length,
              windowsCount: result.planData.windows.length,
              stairsCount: result.planData.stairs.length,
              northDirectionDeg: result.planData.northDirectionDeg,
              plot: result.planData.plot,
              unknownItemsCount: result.planData.unknownItems.length,
              planData: result.planData
            }
          : { errorCode: result.errorCode, message: result.message, details: result.details })
      });
      console.log(
        `[${model} run ${i + 1}/${runsPerModel}] ok=${result.ok} (${elapsedMs}ms)` +
          (result.ok
            ? ` rooms=${result.planData.rooms.length} doors=${result.planData.doors.length} windows=${result.planData.windows.length}`
            : ` err=${result.errorCode}: ${result.message}`)
      );
    }
  }

  fs.mkdirSync(path.dirname(SCRATCH_OUT), { recursive: true });
  fs.writeFileSync(SCRATCH_OUT, JSON.stringify(report, null, 2));
  console.log(`Saved D5 sample output to ${SCRATCH_OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
