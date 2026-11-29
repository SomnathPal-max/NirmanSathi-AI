import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ARTIFACT_DIR =
  process.env.ARTIFACT_DIR ||
  'C:\\Users\\Somnath\\.gemini\\antigravity\\brain\\a223a91c-b4a1-420e-9628-3e47ee0984f9';

function startLocalServer(port = 3000) {
  return new Promise((resolve, reject) => {
    const tsxCli = path.resolve('node_modules/tsx/dist/cli.mjs');
    const child = spawn(process.execPath, [tsxCli, 'server/index.ts', '--production'], {
      cwd: path.resolve('.'),
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Timed out waiting for local test server to listen.'));
    }, 15000);

    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('listening')) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(`[server-err] ${chunk.toString()}`);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code !== null && code !== 0) {
        reject(new Error(`Server exited early with code ${code}`));
      }
    });
  });
}

// 1x1 tiny PNG base64 buffer for fast synthetic upload limit tests
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC',
  'base64'
);

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  let serverChild = null;
  let targetUrl = process.env.STEP12_URL || '';

  if (!targetUrl) {
    const port = 3000;
    serverChild = await startLocalServer(port);
    targetUrl = `http://localhost:${port}`;
  }

  const headless = process.env.HEADLESS === 'true';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless,
    args: headless ? ['--use-gl=angle', '--use-angle=swiftshader'] : []
  });

  const consoleErrors = [];
  const pageErrors = [];

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // Ignore intentional injected HTTP 429/502 resource console logs during negative limit tests
      if (txt.includes('status of 429') || txt.includes('status of 502')) return;
      consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Verify safety & consent gate wording on first screen
    const consentText = await page.getByTestId('consent-gate').innerText();
    const safetyText = await page.getByTestId('safety-banner').innerText();
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Push past Plan Pages limit (6/6) -> verify banner & disabled input
    const uploadInput = page.getByTestId('plan-upload-input');
    for (let i = 0; i < 6; i += 1) {
      await uploadInput.setInputFiles({
        name: `plan-page-${i + 1}.png`,
        mimeType: 'image/png',
        buffer: TINY_PNG
      });
      await page.waitForFunction(
        (count) => document.querySelectorAll('[data-testid="uploaded-page-card"]').length >= count,
        i + 1
      );
    }
    await page.getByTestId('page-cap-banner').waitFor({ state: 'visible' });
    const pageCapText = await page.getByTestId('page-cap-banner').innerText();
    const uploadDisabledAtCap = await uploadInput.isDisabled();

    // Advance to Step 2 (Read & Confirm)
    await page.getByTestId('step-next-btn').click();
    await page.getByTestId('workspace-step-2').waitFor({ state: 'visible' });

    // 3. Push Gemini Rate Limit (429 GEMINI_BUSY) & Gemini Daily Quota (GEMINI_DAILY) -> clear messages + retry btn
    let readMockMode = 'busy';
    await page.route('**/api/read-plan/jobs', async (route) => {
      if (readMockMode === 'busy') {
        await route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: false,
            errorCode: 'GEMINI_BUSY',
            message: 'The AI helper is busy. Try again in about 2 minutes.'
          })
        });
      } else {
        await route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: false,
            errorCode: 'GEMINI_DAILY',
            message: "Today's free AI limit is used up."
          })
        });
      }
    });

    await page.getByTestId('read-plan-btn').click();
    await page.getByTestId('read-plan-error').waitFor({ state: 'visible' });
    const busyErrText = await page.getByTestId('read-plan-error').innerText();
    const retryBtnVisible = await page.getByTestId('retry-read-btn').isVisible();

    readMockMode = 'daily';
    await page.getByTestId('retry-read-btn').click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="read-plan-error"]')?.textContent?.includes('1:00 pm')
    );
    const dailyErrText = await page.getByTestId('read-plan-error').innerText();
    await page.unroute('**/api/read-plan/jobs');

    // Jump to Step 4 (Site & Sunlight)
    await page.getByTestId('stepper-tab-4').click();
    await page.getByTestId('workspace-step-4').waitFor({ state: 'visible' });

    // 4. Push Site Photos cap (8/8) & Open-Meteo 502 + 1/day cap
    const photoInput = page.getByTestId('site-photo-file-input');
    for (let i = 0; i < 8; i += 1) {
      await photoInput.setInputFiles({
        name: `plot-photo-${i + 1}.png`,
        mimeType: 'image/png',
        buffer: TINY_PNG
      });
      await page.waitForFunction(
        (count) => document.querySelectorAll('[data-testid="site-photo-card"]').length >= count,
        i + 1
      );
    }
    await page.getByTestId('photo-cap-banner').waitFor({ state: 'visible' });
    const photoCapText = await page.getByTestId('photo-cap-banner').innerText();
    const photoDisabledAtCap = await photoInput.isDisabled();

    // Open-Meteo 502 fallback then success -> 1/day cap
    let airMockFail = true;
    await page.route('**/api/air-quality**', async (route) => {
      if (airMockFail) {
        await route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            airHint: {
              pm2_5: 31.2,
              pm10: 55.4,
              europeanAqi: 42,
              usAqi: 91,
              fetchedAt: new Date().toISOString(),
              creditUrl: 'https://open-meteo.com/',
              disclaimer: 'Regional hint, not a reading at your plot.'
            }
          })
        });
      }
    });

    await page.getByTestId('edit-lat-input').fill('22.5726');
    await page.getByTestId('edit-lng-input').fill('88.3639');
    await page.getByTestId('apply-manual-location-btn').click();
    await page.getByTestId('fetch-air-hint-btn').click();
    await page.getByTestId('air-error-box').waitFor({ state: 'visible' });
    const air502Text = await page.getByTestId('air-error-box').innerText();

    airMockFail = false;
    await page.getByTestId('fetch-air-hint-btn').click();
    await page.getByTestId('air-cap-note').waitFor({ state: 'visible' });
    const airCapText = await page.getByTestId('air-cap-note').innerText();
    const airDisabledAfterOne = await page.getByTestId('fetch-air-hint-btn').isDisabled();

    // 5. Voice walk unavailable/cap -> switches to typed fallback
    await page.route('**/api/live-voice/token', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, errorCode: 'VOICE_BUSY', message: 'Voice busy' })
      });
    });
    await page.getByTestId('site-subtab-voice').click();
    await page.getByTestId('start-voice-walk-btn').click();
    await page.getByTestId('voice-fallback-banner').waitFor({ state: 'visible' });
    const voiceFallbackText = await page.getByTestId('voice-fallback-banner').innerText();

    const limitsShot = path.join(ARTIFACT_DIR, 'step12-limits-en.png');
    await page.screenshot({ path: limitsShot, fullPage: true });
    await context.close();
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        safetyText.includes('second opinion') &&
        consentText.includes('free-tier AI') &&
        uploadDisabledAtCap &&
        pageCapText.includes('6') &&
        busyErrText.includes('2 minutes') &&
        retryBtnVisible &&
        dailyErrText.includes('1:00 pm') &&
        photoDisabledAtCap &&
        photoCapText.includes('8 / 8') &&
        air502Text.includes('Air hint unavailable') &&
        airDisabledAfterOne &&
        airCapText.includes('already saved') &&
        voiceFallbackText.includes('typed form'),
      targetUrl,
      pageCapText,
      uploadDisabledAtCap,
      busyErrText,
      retryBtnVisible,
      dailyErrText,
      photoCapText,
      photoDisabledAtCap,
      air502Text,
      airCapText,
      airDisabledAfterOne,
      voiceFallbackText,
      consoleErrors,
      pageErrors,
      screenshot: limitsShot
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } finally {
    if (serverChild) serverChild.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
