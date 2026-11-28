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
      const text = chunk.toString();
      process.stdout.write(`[server] ${text}`);
      if (text.includes('listening')) {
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
  let targetUrl = process.env.STEP4_URL || '';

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
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.url().includes('/api/')) {
      console.log('[step4-browser] API response:', res.url(), res.status());
    }
  });

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Accept consent gate
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Upload samples/sample-plan.pdf
    const samplePdfPath = path.resolve('samples/sample-plan.pdf');
    await page.getByTestId('plan-upload-input').setInputFiles(samplePdfPath);
    await page.getByTestId('uploaded-page-card').first().waitFor({ state: 'visible', timeout: 25000 });

    const modelChoice = process.env.READ_MODEL || '';
    if (modelChoice) {
      await page.getByTestId('reader-model-select').selectOption(modelChoice);
    }

    const geminiBadge = await page.getByTestId('gemini-status-badge').isVisible().catch(() => false);
    const geminiBadgeText = geminiBadge ? await page.getByTestId('gemini-status-badge').innerText() : '';
    const readBtnDisabled = await page.getByTestId('read-plan-btn').isDisabled();
    console.log('[step4-browser] pre-click:', { geminiBadge, geminiBadgeText, readBtnDisabled });

    // 3. Click Read floor plan with AI (calls live /api/read-plan)
    await page.getByTestId('read-plan-btn').click();

    await Promise.race([
      page.getByTestId('confirm-status-banner').waitFor({ state: 'visible', timeout: 150000 }),
      page.getByTestId('read-plan-error').waitFor({ state: 'visible', timeout: 150000 }).then(async () => {
        const errTxt = await page.getByTestId('read-plan-error').innerText();
        throw new Error(`Read plan UI error: ${errTxt}`);
      })
    ]);
    await page.getByTestId('plan-overlay-svg').waitFor({ state: 'visible', timeout: 10000 });
    await page.getByTestId('needs-attention-list').waitFor({ state: 'visible' });

    const draftLockText = await page.getByTestId('downstream-lock-status').innerText();
    const roomCount = await page.getByTestId('room-editor-card').count();
    const attentionText = await page.getByTestId('needs-attention-list').innerText();

    const draftShot = path.join(ARTIFACT_DIR, 'step4-draft-en.png');
    await page.screenshot({ path: draftShot, fullPage: true });

    // 4. Test editing north & confirming measurements -> creates immutable v1
    await page.getByTestId('north-quick-0').click();
    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('version-row').first().waitFor({ state: 'visible', timeout: 10000 });

    const confirmedLockText = await page.getByTestId('downstream-lock-status').innerText();
    const versionCount = await page.getByTestId('version-row').count();

    const confirmedEnShot = path.join(ARTIFACT_DIR, 'step4-confirmed-en.png');
    await page.screenshot({ path: confirmedEnShot, fullPage: true });

    // 5. Switch to Hindi and Bengali and verify clean rendering
    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const confirmedHiShot = path.join(ARTIFACT_DIR, 'step4-confirmed-hi.png');
    await page.screenshot({ path: confirmedHiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const confirmedBnShot = path.join(ARTIFACT_DIR, 'step4-confirmed-bn.png');
    await page.screenshot({ path: confirmedBnShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step4-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        roomCount >= 1 &&
        versionCount >= 1,
      targetUrl,
      viewport: '1440x900',
      geminiBadge,
      geminiBadgeText,
      roomCount,
      versionCount,
      draftLockText,
      confirmedLockText,
      attentionSummary: attentionText.slice(0, 300),
      consoleErrors,
      pageErrors,
      screenshots: [draftShot, confirmedEnShot, confirmedHiShot, confirmedBnShot],
      sessionVideoPath: finalVideoPath
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    try {
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'step4-debug-failure.png'), fullPage: true });
    } catch {}
    await browser.close();
    console.error('CONSOLE_ERRORS:', consoleErrors, 'PAGE_ERRORS:', pageErrors);
    console.error(err);
    process.exitCode = 1;
  } finally {
    if (serverChild) {
      serverChild.kill();
    }
  }
}

main();
