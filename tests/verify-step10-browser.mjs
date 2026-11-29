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
  let targetUrl = process.env.STEP10_URL || '';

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

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: ARTIFACT_DIR,
      size: { width: 1440, height: 900 }
    }
  });
  const page = await context.newPage();
  const sessionVideo = page.video();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Accept consent gate
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Confirm v1 with 1 Bedroom (12 sq m), 1 Door, 1 narrow West Window (0.8m x 1.0m)
    await page.getByTestId('manual-entry-btn').click();
    await page.getByTestId('north-quick-0').click();
    await page.getByLabel('Plot width (m)').fill('9.14');
    await page.getByLabel('Plot depth (m)').fill('9.14');

    const section = page.getByTestId('step4-confirm-section');
    const firstRoom = page.getByTestId('room-editor-card').first();
    await firstRoom.getByLabel(/^Width \(m\)/).fill('3.0');
    await firstRoom.getByLabel(/^Length \(m\)/).fill('4.0');

    await page.getByRole('button', { name: '+ Add door' }).click();
    await page.getByRole('button', { name: '+ Add window' }).click();
    await section.getByLabel(/^Wall side/).first().selectOption('W');
    await section.getByLabel(/^Width \(m\)/).nth(1).fill('0.8');
    await section.getByLabel(/^Height \(m\)/).first().fill('1.0');

    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('step10-3d-section').waitFor({ state: 'visible' });

    // 3. Verify 3D counts match confirmed PlanData on v1
    const v1CountsBar = await page.getByTestId('viewer3d-counts-bar').innerText();

    // 4. Accept Window fix -> creates v2 (1.2m window) so Before/After toggle activates!
    await page.locator('[data-testid^="accept-fix-fix_win_"]').first().click();
    await page.getByTestId('viewer3d-before-after-toggle').waitFor({ state: 'visible' });

    await page.getByTestId('viewer3d-btn-before').click();
    const toggleBeforeText = await page.getByTestId('viewer3d-counts-bar').innerText();
    await page.getByTestId('viewer3d-btn-after').click();
    const toggleAfterText = await page.getByTestId('viewer3d-counts-bar').innerText();

    // 5. Move Sun Slider morning -> late afternoon & check canvas pixel variance
    await page.getByTestId('viewer3d-sun-slider').fill('480');
    const morningSunLabel = await page.locator('label[for="sun-time-slider"]').innerText();
    await page.getByTestId('viewer3d-sun-slider').fill('1020');
    const afternoonSunLabel = await page.locator('label[for="sun-time-slider"]').innerText();
    await page.waitForTimeout(300);

    const canvasStats = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="viewer3d-canvas"]');
      if (!c) return null;
      const ctx = c.getContext('2d');
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let nonWhiteOrVar = 0;
      const firstR = data[0];
      for (let i = 0; i < data.length; i += 64) {
        if (Math.abs(data[i] - firstR) > 3) nonWhiteOrVar += 1;
      }
      return { width: c.width, height: c.height, nonWhiteOrVar };
    });

    // 6. Record real ~15s preview walkthrough & verify blob download link
    await page.getByTestId('record-walkthrough-btn').click();
    await page.getByTestId('download-walkthrough-btn').waitFor({ state: 'visible', timeout: 25000 });
    const downloadHref = await page.getByTestId('download-walkthrough-btn').getAttribute('href');
    const clipBannerText = await page.getByTestId('walkthrough-clip-ready').innerText();

    const enShot = path.join(ARTIFACT_DIR, 'step10-3d-en.png');
    await page.screenshot({ path: enShot, fullPage: true });

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('3D मॉडल'));
    const hiShot = path.join(ARTIFACT_DIR, 'step10-3d-hi.png');
    await page.screenshot({ path: hiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('3D মডেল'));
    const bnShot = path.join(ARTIFACT_DIR, 'step10-3d-bn.png');
    await page.screenshot({ path: bnShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step10-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);

    // 7. Unsupported canvas recording guard check (simulate missing captureStream like iOS Safari)
    const unsupportedCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const uPage = await unsupportedCtx.newPage();
    await uPage.addInitScript(() => {
      Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', {
        value: undefined,
        configurable: true
      });
    });
    await uPage.goto(targetUrl, { waitUntil: 'networkidle' });
    await uPage.evaluate(() => localStorage.clear());
    await uPage.reload({ waitUntil: 'networkidle' });
    await uPage.getByTestId('consent-checkbox').check();
    await uPage.getByTestId('consent-continue-btn').click();
    await uPage.getByTestId('manual-entry-btn').click();
    await uPage.getByTestId('room-editor-card').first().getByLabel(/^Width \(m\)/).fill('3.0');
    await uPage.getByTestId('room-editor-card').first().getByLabel(/^Length \(m\)/).fill('4.0');
    await uPage.getByTestId('confirm-plan-btn').click();
    await uPage.getByTestId('recording-unsupported-note').waitFor({ state: 'visible' });
    const recordBtnHiddenCount = await uPage.getByTestId('record-walkthrough-btn').count();
    const unsupportedText = await uPage.getByTestId('recording-unsupported-note').innerText();
    await unsupportedCtx.close();

    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        v1CountsBar.includes('Rooms: 1') &&
        v1CountsBar.includes('Doors: 1') &&
        v1CountsBar.includes('Windows: 1') &&
        v1CountsBar.includes('2.9 m') &&
        toggleBeforeText.includes('v1') &&
        toggleAfterText.includes('v2') &&
        morningSunLabel.includes('8:00 AM') &&
        afternoonSunLabel.includes('5:00 PM') &&
        Boolean(canvasStats && canvasStats.width >= 480 && canvasStats.nonWhiteOrVar > 100) &&
        Boolean(downloadHref && downloadHref.startsWith('blob:')) &&
        recordBtnHiddenCount === 0 &&
        unsupportedText.includes('captureStream'),
      targetUrl,
      viewport: '1440x900',
      v1CountsBar,
      toggleBeforeText,
      toggleAfterText,
      morningSunLabel,
      afternoonSunLabel,
      canvasStats,
      clipBannerText,
      downloadHref,
      recordBtnHiddenCount,
      unsupportedText,
      consoleErrors,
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
