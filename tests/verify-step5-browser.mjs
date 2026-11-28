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
  let targetUrl = process.env.STEP5_URL || '';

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

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Accept consent gate
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Upload samples/sample-plan.pdf and verify Step 5 stays locked until confirmed
    await page.getByTestId('plan-upload-input').setInputFiles(path.resolve('samples/sample-plan.pdf'));
    await page.getByTestId('uploaded-page-card').first().waitFor({ state: 'visible', timeout: 25000 });
    await page.getByTestId('step5-locked-card').waitFor({ state: 'visible' });

    // 3. Open manual measurements beside uploaded page and enter real dimensions to verify 6 checks
    await page.getByTestId('manual-entry-btn').click();
    await page.getByTestId('north-quick-0').click();

    await page.getByLabel('Plot width (m)').fill('9.14');
    await page.getByLabel('Plot depth (m)').fill('9.14');
    await page.getByLabel('Front setback (m)').fill('0.8');

    const firstRoom = page.getByTestId('room-editor-card').first();
    await firstRoom.getByLabel('Width (m)').fill('2.1');
    await firstRoom.getByLabel('Length (m)').fill('2.5');

    // Add a second room (Kitchen passing Rule 107)
    await page.getByTestId('add-room-btn').click();
    const roomsCount = await page.getByTestId('room-editor-card').count();
    const secondRoom = page.getByTestId('room-editor-card').nth(roomsCount - 1);
    await secondRoom.getByLabel('Type').selectOption('kitchen');
    await secondRoom.getByLabel('Width (m)').fill('3.05');
    await secondRoom.getByLabel('Length (m)').fill('2.74');

    // Confirm -> unlocks Step 5 Six Deterministic Checks
    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('checks-summary-counts').waitFor({ state: 'visible' });

    const areaKolkata = await page.getByTestId('checks-area-label').innerText();
    const summaryText = await page.getByTestId('checks-summary-counts').innerText();
    const cardsCount = await page.getByTestId('rule-check-card').count();
    const firstCardText = await page.getByTestId('rule-check-card').first().innerText();

    const enShot = path.join(ARTIFACT_DIR, 'step5-checks-en.png');
    await page.screenshot({ path: enShot, fullPage: true });

    // 4. Verify missing-rules city triggers "Ask your municipality" cleanly
    const areaInput = page.getByPlaceholder('e.g. Behala, Kolkata or New Town').nth(1);
    await areaInput.fill('Mumbai');
    await page.waitForFunction(() =>
      document.querySelector('[data-testid="checks-area-label"]')?.textContent?.includes('Ask your municipality')
    );
    const areaMumbai = await page.getByTestId('checks-area-label').innerText();
    const muniShot = path.join(ARTIFACT_DIR, 'step5-ask-municipality.png');
    await page.screenshot({ path: muniShot, fullPage: true });

    // Restore Kolkata and capture Hindi & Bengali screenshots
    await areaInput.fill('Behala, Kolkata');
    await page.waitForFunction(() =>
      document.querySelector('[data-testid="checks-area-label"]')?.textContent?.includes('Kolkata')
    );

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const hiShot = path.join(ARTIFACT_DIR, 'step5-checks-hi.png');
    await page.screenshot({ path: hiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const bnShot = path.join(ARTIFACT_DIR, 'step5-checks-bn.png');
    await page.screenshot({ path: bnShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step5-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        cardsCount >= 5 &&
        areaKolkata.includes('Kolkata') &&
        areaMumbai.includes('Ask your municipality'),
      targetUrl,
      viewport: '1440x900',
      areaKolkata,
      areaMumbai,
      summaryText,
      cardsCount,
      firstCardText,
      consoleErrors,
      pageErrors,
      screenshots: [enShot, muniShot, hiShot, bnShot],
      sessionVideoPath: finalVideoPath
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    try {
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'step5-debug-failure.png'), fullPage: true });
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
