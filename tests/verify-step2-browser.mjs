import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET_URL = process.env.STEP2_URL || 'http://localhost:3000';
const ARTIFACT_DIR =
  process.env.ARTIFACT_DIR ||
  'C:\\Users\\Somnath\\.gemini\\antigravity\\brain\\a223a91c-b4a1-420e-9628-3e47ee0984f9';

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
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
    await page.goto(TARGET_URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 1. Verify safety banner and consent gate appear before workspace
    await page.getByTestId('safety-banner').waitFor({ state: 'visible' });
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    const continueBtn = page.getByTestId('consent-continue-btn');
    if (await continueBtn.isEnabled()) {
      throw new Error('Continue button must be disabled before checkbox is ticked.');
    }

    const consentEnShot = path.join(ARTIFACT_DIR, 'step2-consent-en.png');
    await page.screenshot({ path: consentEnShot, fullPage: true });

    // Switch languages on consent screen
    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const consentHiShot = path.join(ARTIFACT_DIR, 'step2-consent-hi.png');
    await page.screenshot({ path: consentHiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const consentBnShot = path.join(ARTIFACT_DIR, 'step2-consent-bn.png');
    await page.screenshot({ path: consentBnShot, fullPage: true });

    await page.getByRole('button', { name: 'English' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('NirmanSathi'));

    // 2. Accept consent and enter main workspace
    await page.getByTestId('consent-checkbox').check();
    await continueBtn.click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // Verify honest message / status on workspace
    await page.waitForFunction(() => document.body.innerText.includes('Server health'));
    const workspaceShot = path.join(ARTIFACT_DIR, 'step2-workspace-en.png');
    await page.screenshot({ path: workspaceShot, fullPage: true });

    // 3. Test blank title guard and local unconfigured database banner
    await page.getByTestId('create-project-btn').click();
    await page.getByTestId('limit-or-error-banner').waitFor({ state: 'visible' });
    const errText = await page.getByTestId('limit-or-error-banner').innerText();

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step2-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok: consoleErrors.length === 0 && pageErrors.length === 0,
      targetUrl: TARGET_URL,
      viewport: '1440x900',
      consoleErrors,
      pageErrors,
      errText,
      screenshots: [consentEnShot, consentHiShot, consentBnShot, workspaceShot],
      sessionVideoPath: finalVideoPath
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (err) {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    throw err;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
