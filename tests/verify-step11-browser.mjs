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
  let targetUrl = process.env.STEP11_URL || '';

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

  const unexpectedConsoleErrors = [];
  const pageErrors = [];
  let allowExpectedShare404 = false;

  const ownerCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: ARTIFACT_DIR,
      size: { width: 1440, height: 900 }
    }
  });
  const ownerPage = await ownerCtx.newPage();
  const ownerVideo = ownerPage.video();

  const attachErrorListeners = (p) => {
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (allowExpectedShare404 && text.includes('status of 404')) return;
        unexpectedConsoleErrors.push(text);
      }
    });
    p.on('pageerror', (err) => pageErrors.push(err.message));
  };
  attachErrorListeners(ownerPage);

  try {
    await ownerPage.goto(targetUrl, { waitUntil: 'networkidle' });
    await ownerPage.evaluate(() => localStorage.clear());
    await ownerPage.reload({ waitUntil: 'networkidle' });

    // 1. Owner accepts consent
    await ownerPage.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await ownerPage.getByTestId('consent-checkbox').check();
    await ownerPage.getByTestId('consent-continue-btn').click();
    await ownerPage.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Confirm manual plan v1 & accept one fix -> v2
    await ownerPage.getByTestId('manual-entry-btn').click();
    await ownerPage.getByTestId('north-quick-0').click();
    await ownerPage.getByLabel('Plot width (m)').fill('9.14');
    await ownerPage.getByLabel('Plot depth (m)').fill('9.14');

    const section = ownerPage.getByTestId('step4-confirm-section');
    const firstRoom = ownerPage.getByTestId('room-editor-card').first();
    await firstRoom.getByLabel(/^Width \(m\)/).fill('3.0');
    await firstRoom.getByLabel(/^Length \(m\)/).fill('4.0');

    await ownerPage.getByRole('button', { name: '+ Add door' }).click();
    await ownerPage.getByRole('button', { name: '+ Add window' }).click();
    await section.getByLabel(/^Wall side/).first().selectOption('W');
    await section.getByLabel(/^Width \(m\)/).nth(1).fill('0.8');
    await section.getByLabel(/^Height \(m\)/).first().fill('1.0');

    await ownerPage.getByTestId('confirm-plan-btn').click();
    await ownerPage.getByTestId('step11-share-delete-section').waitFor({ state: 'visible' });

    await ownerPage.locator('[data-testid^="accept-fix-fix_win_"]').first().click();
    await ownerPage.waitForTimeout(300);

    // 3. Create Share Packet link
    await ownerPage.getByTestId('create-share-btn').click();
    await ownerPage.getByTestId('share-link-anchor').waitFor({ state: 'visible' });
    const shareUrl = await ownerPage.getByTestId('share-link-anchor').getAttribute('href');
    const activeBadgeText = await ownerPage.getByTestId('share-active-badge').innerText();

    // 4. Separate unauthenticated incognito stranger opens shareUrl directly (no sign-in, no consent wall)
    const strangerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const strangerPage = await strangerCtx.newPage();
    attachErrorListeners(strangerPage);

    await strangerPage.goto(shareUrl, { waitUntil: 'networkidle' });
    await strangerPage.getByTestId('public-share-view').waitFor({ state: 'visible' });
    const shareFindingsCount = await strangerPage.locator('[data-testid="share-findings-list"] .item-editor-card').count();
    const shareQuestionsCount = await strangerPage.locator('[data-testid="share-builder-questions"] li').count();
    const share3dCounts = await strangerPage.getByTestId('viewer3d-counts-bar').innerText();
    const consentWallOnShareCount = await strangerPage.getByTestId('consent-gate').count();

    const enShareShot = path.join(ARTIFACT_DIR, 'step11-public-share-en.png');
    await strangerPage.screenshot({ path: enShareShot, fullPage: true });

    await strangerPage.getByRole('button', { name: 'हिन्दी' }).click();
    await strangerPage.waitForFunction(() => document.body.innerText.includes('रीड-ओनली'));
    const hiShareShot = path.join(ARTIFACT_DIR, 'step11-public-share-hi.png');
    await strangerPage.screenshot({ path: hiShareShot, fullPage: true });

    await strangerPage.getByRole('button', { name: 'বাংলা' }).click();
    await strangerPage.waitForFunction(() => document.body.innerText.includes('রিড-অনলি'));

    // 5. Turn off sharing -> stranger is immediately blocked
    await ownerPage.getByTestId('revoke-share-btn').click();
    await ownerPage.getByTestId('share-inactive-badge').waitFor({ state: 'visible' });

    allowExpectedShare404 = true;
    await strangerPage.reload({ waitUntil: 'networkidle' });
    await strangerPage.getByTestId('share-revoked-notice').waitFor({ state: 'visible' });
    const revokedViewCount = await strangerPage.getByTestId('public-share-view').count();
    const revokedShot = path.join(ARTIFACT_DIR, 'step11-revoked.png');
    await strangerPage.screenshot({ path: revokedShot, fullPage: true });
    allowExpectedShare404 = false;

    // 6. Re-enable share -> stranger sees it again
    await ownerPage.getByTestId('reopen-share-btn').click();
    await ownerPage.getByTestId('share-active-badge').waitFor({ state: 'visible' });
    await strangerPage.reload({ waitUntil: 'networkidle' });
    await strangerPage.getByTestId('public-share-view').waitFor({ state: 'visible' });

    // 7. Delete my data -> verified wipe & share link destroyed
    await ownerPage.getByTestId('delete-my-data-btn').click();
    await ownerPage.getByTestId('confirm-delete-all-btn').click();
    await ownerPage.getByTestId('delete-verified-banner').waitFor({ state: 'visible' });
    const verifiedBannerText = await ownerPage.getByTestId('delete-verified-banner').innerText();
    const remainingShareBoxCount = await ownerPage.getByTestId('share-link-box').count();
    const deletedShot = path.join(ARTIFACT_DIR, 'step11-deleted.png');
    await ownerPage.screenshot({ path: deletedShot, fullPage: true });

    allowExpectedShare404 = true;
    await strangerPage.reload({ waitUntil: 'networkidle' });
    await strangerPage.getByTestId('share-revoked-notice').waitFor({ state: 'visible' });
    const postDeleteViewCount = await strangerPage.getByTestId('public-share-view').count();
    allowExpectedShare404 = false;

    await strangerCtx.close();
    await ownerCtx.close();

    const rawVideoPath = await ownerVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step11-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);

    await browser.close();

    const report = {
      ok:
        unexpectedConsoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        Boolean(shareUrl && /\/share\/[A-Za-z0-9_-]{24,}$/.test(shareUrl)) &&
        consentWallOnShareCount === 0 &&
        shareFindingsCount >= 2 &&
        shareQuestionsCount >= 2 &&
        share3dCounts.includes('Rooms: 1') &&
        revokedViewCount === 0 &&
        remainingShareBoxCount === 0 &&
        postDeleteViewCount === 0 &&
        verifiedBannerText.toLowerCase().includes('verified'),
      targetUrl,
      viewport: '1440x900',
      shareUrl,
      activeBadgeText,
      consentWallOnShareCount,
      shareFindingsCount,
      shareQuestionsCount,
      share3dCounts,
      revokedViewCount,
      remainingShareBoxCount,
      postDeleteViewCount,
      verifiedBannerText,
      unexpectedConsoleErrors,
      pageErrors,
      screenshots: [enShareShot, hiShareShot, revokedShot, deletedShot],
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
