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
  let targetUrl = process.env.STEP9_URL || '';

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

    // 1. Accept consent notice
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Enter confirmed manual plan v1 with window deficit + stair riser/tread deficits + front setback issue
    await page.getByTestId('manual-entry-btn').click();
    await page.getByTestId('north-quick-0').click();
    await page.getByLabel('Plot width (m)').fill('9.14');
    await page.getByLabel('Plot depth (m)').fill('9.14');
    await page.getByLabel('Front setback (m)').fill('0.8');

    const section = page.getByTestId('step4-confirm-section');
    const firstRoom = page.getByTestId('room-editor-card').first();
    await firstRoom.getByLabel(/^Width \(m\)/).fill('3.0');
    await firstRoom.getByLabel(/^Length \(m\)/).fill('4.0');

    await page.getByRole('button', { name: '+ Add window' }).click();
    await section.getByLabel(/^Wall side/).first().selectOption('W');
    await section.getByLabel(/^Width \(m\)/).nth(1).fill('0.8');
    await section.getByLabel(/^Height \(m\)/).first().fill('1.0');

    await page.getByRole('button', { name: '+ Add stair' }).click();
    await section.getByLabel(/^Riser \(m\)/).first().fill('0.21');
    await section.getByLabel(/^Tread \(m\)/).first().fill('0.22');

    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('step9-fixes-section').waitFor({ state: 'visible' });

    // Initial counts & structural badge check
    const initialFindingsSummary = await page.getByTestId('checks-summary-counts').innerText();
    const acceptBtnsInitial = await page.locator('[data-testid^="accept-fix-"]').count();
    const structuralCardsCount = await page.getByTestId('structural-talk-badge').count();

    // 3. Accept Fix #1 (widen bedroom window) -> v2
    await page.locator('[data-testid^="accept-fix-fix_win_"]').first().click();
    await page.getByTestId('fix-rerun-banner').waitFor({ state: 'visible' });
    const v2FindingsSummary = await page.getByTestId('checks-summary-counts').innerText();

    // 4. Accept Fix #2 (lower stair riser) -> v3
    await page.locator('[data-testid^="accept-fix-fix_stair_riser_"]').first().click();
    await page.waitForFunction(() => {
      const rows = document.querySelectorAll('[data-testid="fix-version-history-row"]');
      return rows.length === 3;
    });

    // 5. Reject Fix #3 (stair tread) -> version count must stay 3, badge shows rejected
    await page.locator('[data-testid^="reject-fix-fix_stair_tread_"]').first().click();
    await page.getByTestId('rejected-fix-badge').first().waitFor({ state: 'visible' });
    const countAfterReject = await page.getByTestId('fix-version-history-row').count();

    // 6. Verify v1 -> v3 side-by-side diffs show both window width & stair riser changes
    const diffText = await page.getByTestId('version-diffs-list').innerText();

    // 7. Click Undo last fix -> creates v4 restoring v2 without deleting v1..v3
    await page.getByTestId('undo-last-fix-btn').click();
    await page.waitForFunction(() => {
      const rows = document.querySelectorAll('[data-testid="fix-version-history-row"]');
      return rows.length === 4;
    });

    const versionRowsText = await page.getByTestId('fix-version-history-row').allInnerTexts();
    const enShot = path.join(ARTIFACT_DIR, 'step9-fixes-en.png');
    await page.screenshot({ path: enShot, fullPage: true });

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('सुझाए गए सुधार'));
    const hiShot = path.join(ARTIFACT_DIR, 'step9-fixes-hi.png');
    await page.screenshot({ path: hiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('প্রস্তাবিত সমাধান'));
    const bnShot = path.join(ARTIFACT_DIR, 'step9-fixes-bn.png');
    await page.screenshot({ path: bnShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step9-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        acceptBtnsInitial >= 3 &&
        structuralCardsCount >= 2 &&
        initialFindingsSummary !== v2FindingsSummary &&
        countAfterReject === 3 &&
        diffText.includes('Width (m)') &&
        diffText.includes('Riser (m)') &&
        versionRowsText.length === 4 &&
        versionRowsText.some((r) => r.includes('v1')),
      targetUrl,
      viewport: '1440x900',
      initialFindingsSummary,
      v2FindingsSummary,
      acceptBtnsInitial,
      structuralCardsCount,
      countAfterReject,
      diffText,
      versionRowsCount: versionRowsText.length,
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
