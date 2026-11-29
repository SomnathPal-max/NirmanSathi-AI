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

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  let serverChild = null;
  let targetUrl = process.env.STEP8_URL || '';

  if (!targetUrl) {
    const port = 3000;
    serverChild = await startLocalServer(port);
    targetUrl = `http://localhost:${port}`;
  }

  const headless = process.env.HEADLESS === 'true';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      ...(headless ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])
    ]
  });

  const consoleErrors = [];
  const expectedForcedConsoleErrors = [];
  const pageErrors = [];
  let forcingVoiceFailure = false;

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['microphone', 'camera'],
    recordVideo: {
      dir: ARTIFACT_DIR,
      size: { width: 1440, height: 900 }
    }
  });
  const page = await context.newPage();
  const sessionVideo = page.video();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      if (forcingVoiceFailure && msg.text().includes('429')) {
        expectedForcedConsoleErrors.push(msg.text());
      } else {
        consoleErrors.push(msg.text());
      }
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Accept consent notice
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Verify /api/live-voice/token in Hindi and Bengali returns short-lived auth_tokens/* and NEVER exposes GEMINI_API_KEY
    const tokenChecks = await page.evaluate(async () => {
      const results = [];
      for (const language of ['hi', 'bn', 'en']) {
        const res = await fetch('/api/live-voice/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language,
            currentStepId: 'west_side',
            completedSteps: ['north_side', 'east_side', 'south_side']
          })
        });
        const data = await res.json();
        results.push({
          language,
          status: res.status,
          ok: Boolean(data?.ok),
          isEphemeralPrefix: typeof data?.token === 'string' && data.token.startsWith('auth_tokens/'),
          model: data?.model,
          containsKeyPattern: JSON.stringify(data).includes('AQ.') || JSON.stringify(data).includes('AIza'),
          resumesAtWest: typeof data?.systemInstruction === 'string' && data.systemInstruction.includes('west_side')
        });
      }
      return results;
    });

    // 3. Switch UI to Hindi and start REAL Gemini Live voice walk using Chrome fake media stream
    await page.getByTestId('step8-voice-walk-card').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));

    await page.getByTestId('voice-step-pill-west_side').click();
    await page.getByTestId('start-voice-walk-btn').click();
    await page.getByTestId('stop-voice-walk-btn').waitFor({ state: 'visible', timeout: 25000 });
    await page.getByTestId('voice-walk-video').waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => {
      const v = document.querySelector('[data-testid="voice-walk-video"]');
      return v && v.readyState >= 2;
    }, null, { timeout: 10000 });
    // Wait briefly so WebSocket setupComplete + initial Hindi exchange starts cleanly
    await page.waitForTimeout(3000);

    // Snap video frame from live stream into sitePhotos ("west_side")
    await page.getByTestId('voice-snap-photo-btn').click();
    await page.getByTestId('site-photo-card').first().waitFor({ state: 'visible', timeout: 10000 });

    const hiQuotaText = await page.getByTestId('voice-walk-quota-badge').innerText();
    const hiShot = path.join(ARTIFACT_DIR, 'step8-voice-live-hi.png');
    await page.screenshot({ path: hiShot, fullPage: true });

    // Stop Hindi session cleanly before testing forced failure instant typed fallback in Bengali
    await page.getByTestId('stop-voice-walk-btn').click();
    await page.getByTestId('start-voice-walk-btn').waitFor({ state: 'visible' });

    // 4. Switch to Bengali, select step #5 (road), and force /api/live-voice/token 429 -> must open typed form at exact step ('road')!
    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    await page.getByTestId('voice-step-pill-road').click();

    forcingVoiceFailure = true;
    await page.route('**/api/live-voice/token', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: false,
          errorKind: 'gemini_busy',
          message: 'Live voice helper is busy right now. Switch to the typed form below.'
        })
      });
    });

    await page.getByTestId('start-voice-walk-btn').click();
    await page.getByTestId('voice-fallback-banner').waitFor({ state: 'visible', timeout: 10000 });
    await page.unroute('**/api/live-voice/token');
    forcingVoiceFailure = false;

    const bnFallbackText = await page.getByTestId('voice-fallback-banner').innerText();
    const selectedTypedSlot = await page.getByTestId('site-photo-slot-select').inputValue();
    const bnShot = path.join(ARTIFACT_DIR, 'step8-fallback-bn.png');
    await page.screenshot({ path: bnShot, fullPage: true });

    await page.getByRole('button', { name: 'English' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('Live Voice Walk'));
    const enShot = path.join(ARTIFACT_DIR, 'step8-voice-en.png');
    await page.screenshot({ path: enShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step8-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        tokenChecks.every(
          (c) =>
            c.ok &&
            c.isEphemeralPrefix &&
            c.model === 'gemini-3.8-live' &&
            !c.containsKeyPattern &&
            c.resumesAtWest
        ) &&
        hiQuotaText.includes('1 / 3') &&
        selectedTypedSlot === 'road' &&
        bnFallbackText.includes('#5'),
      targetUrl,
      viewport: '1440x900',
      tokenChecks,
      hiQuotaText,
      bnFallbackText,
      selectedTypedSlot,
      consoleErrors,
      expectedForcedConsoleErrors,
      pageErrors,
      screenshots: [enShot, hiShot, bnShot],
      sessionVideoPath: finalVideoPath
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) {
      process.exitCode = 1;
    }
  } finally {
    if (serverChild) {
      serverChild.kill();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
