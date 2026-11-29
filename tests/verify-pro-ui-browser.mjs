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
  let targetUrl = process.env.PRO_UI_URL || '';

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
  let allowExpectedShare404 = false;

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: ARTIFACT_DIR,
      size: { width: 1440, height: 900 }
    }
  });
  const page = await context.newPage();
  const sessionVideo = page.video();

  const attachErrorWatch = (p) => {
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (allowExpectedShare404 && text.includes('status of 404')) return;
        consoleErrors.push(text);
      }
    });
    p.on('pageerror', (err) => pageErrors.push(err.message));
  };
  attachErrorWatch(page);

  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // Front Hero + How It Works + Consent Notice
    await page.getByTestId('hero-how-it-works').waitFor({ state: 'visible' });
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    const heroShot = path.join(ARTIFACT_DIR, 'pro-ui-front-hero-en.png');
    await page.screenshot({ path: heroShot, fullPage: true });

    // Check Status Modal from Header without leaving workspace clean
    await page.getByTestId('open-status-modal-btn').click();
    await page.getByTestId('status-limits-modal').waitFor({ state: 'visible' });
    await page.getByTestId('close-status-modal-btn').click();

    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('workspace-step-1').waitFor({ state: 'visible' });

    const step1Shot = path.join(ARTIFACT_DIR, 'pro-ui-step1-project.png');
    await page.screenshot({ path: step1Shot, fullPage: true });

    // Step 1 -> Step 2
    await page.getByTestId('step-next-btn').click();
    await page.getByTestId('workspace-step-2').waitFor({ state: 'visible' });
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

    const step2Shot = path.join(ARTIFACT_DIR, 'pro-ui-step2-confirm.png');
    await page.screenshot({ path: step2Shot, fullPage: true });

    // Confirming advances smoothly to Step 3 (Findings & Questions)
    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('workspace-step-3').waitFor({ state: 'visible' });
    const step3Shot = path.join(ARTIFACT_DIR, 'pro-ui-step3-findings.png');
    await page.screenshot({ path: step3Shot, fullPage: true });

    // Step 3 -> Step 4 (Site & Sunlight)
    await page.getByTestId('step-next-btn').click();
    await page.getByTestId('workspace-step-4').waitFor({ state: 'visible' });
    const step4Shot = path.join(ARTIFACT_DIR, 'pro-ui-step4-site.png');
    await page.screenshot({ path: step4Shot, fullPage: true });

    // Step 4 -> Step 5 (Fixes & Version Compare)
    await page.getByTestId('step-next-btn').click();
    await page.getByTestId('workspace-step-5').waitFor({ state: 'visible' });
    await page.locator('[data-testid^="accept-fix-fix_win_"]').first().click();
    await page.getByTestId('fix-rerun-banner').waitFor({ state: 'visible' });
    const step5Shot = path.join(ARTIFACT_DIR, 'pro-ui-step5-fixes.png');
    await page.screenshot({ path: step5Shot, fullPage: true });

    // Step 5 -> Step 6 (3D House Studio, Share & Delete)
    await page.getByTestId('step-next-btn').click();
    await page.getByTestId('workspace-step-6').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    await page.getByTestId('create-share-btn').click();
    await page.getByTestId('share-link-anchor').waitFor({ state: 'visible' });
    const shareUrl = await page.getByTestId('share-link-anchor').getAttribute('href');

    const step6Shot = path.join(ARTIFACT_DIR, 'pro-ui-step6-3d-share.png');
    await page.screenshot({ path: step6Shot, fullPage: true });

    // Test Bengali language switch cleanly across Step 6 & Share view
    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('3D মডেল'));

    const strangerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const strangerPage = await strangerCtx.newPage();
    attachErrorWatch(strangerPage);
    await strangerPage.goto(shareUrl, { waitUntil: 'networkidle' });
    await strangerPage.getByTestId('public-share-view').waitFor({ state: 'visible' });

    await page.getByRole('button', { name: 'English' }).click();
    await page.getByTestId('delete-my-data-btn').click();
    await page.getByTestId('confirm-delete-all-btn').click();
    await page.getByTestId('delete-verified-banner').waitFor({ state: 'visible' });

    allowExpectedShare404 = true;
    await strangerPage.reload({ waitUntil: 'networkidle' });
    await strangerPage.getByTestId('share-revoked-notice').waitFor({ state: 'visible' });
    allowExpectedShare404 = false;

    await strangerCtx.close();
    await context.close();

    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'pro-ui-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);

    await browser.close();

    const report = {
      ok: consoleErrors.length === 0 && pageErrors.length === 0 && Boolean(shareUrl),
      viewport: '1440x900',
      shareUrl,
      consoleErrors,
      pageErrors,
      screenshots: [heroShot, step1Shot, step2Shot, step3Shot, step4Shot, step5Shot, step6Shot],
      sessionVideoPath: finalVideoPath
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
