import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET_URL = process.env.STEP3_URL || 'http://localhost:3000';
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

    // 1. Accept consent gate
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Upload samples/sample-plan.pdf into the Step 3 uploader
    const samplePdfPath = path.resolve('samples/sample-plan.pdf');
    if (!fs.existsSync(samplePdfPath)) {
      throw new Error(`Missing sample PDF at ${samplePdfPath}`);
    }

    const uploadInput = page.getByTestId('plan-upload-input');
    await uploadInput.waitFor({ state: 'visible' });
    await uploadInput.setInputFiles(samplePdfPath);

    // Wait for pdfjs-dist worker rendering + JPEG shrink card
    const firstCard = page.getByTestId('uploaded-page-card').first();
    await firstCard.waitFor({ state: 'visible', timeout: 25000 });

    const imgLoaded = await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="uploaded-page-card"] img');
      return Boolean(img && img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0);
    });
    if (!imgLoaded) {
      throw new Error('Uploaded plan preview thumbnail did not render cleanly.');
    }

    const cardCount = await page.getByTestId('uploaded-page-card').count();
    const cardText = await firstCard.innerText();
    const storageSummaryText = await page.getByTestId('storage-summary').innerText();
    const hasLocalWarning = await page.getByTestId('local-preview-warning').isVisible().catch(() => false);
    const imgDimensions = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="uploaded-page-card"] img');
      return img instanceof HTMLImageElement
        ? { naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, dataUrlLen: img.src.length }
        : null;
    });

    const uploadEnShot = path.join(ARTIFACT_DIR, 'step3-upload-en.png');
    await page.screenshot({ path: uploadEnShot, fullPage: true });

    // 3. Verify Hindi and Bengali views preserve the uploaded page card cleanly
    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const uploadHiShot = path.join(ARTIFACT_DIR, 'step3-upload-hi.png');
    await page.screenshot({ path: uploadHiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const uploadBnShot = path.join(ARTIFACT_DIR, 'step3-upload-bn.png');
    await page.screenshot({ path: uploadBnShot, fullPage: true });

    await page.getByRole('button', { name: 'English' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('NirmanSathi'));

    // 4. Verify deleting a page works in local preview
    await firstCard.getByRole('button').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="uploaded-page-card"]').length === 0
    );

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step3-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        cardCount === 1 &&
        Boolean(imgDimensions && imgDimensions.naturalWidth > 0),
      targetUrl: TARGET_URL,
      viewport: '1440x900',
      consoleErrors,
      pageErrors,
      hasLocalWarning,
      cardCount,
      cardText,
      storageSummaryText,
      imgDimensions,
      screenshots: [uploadEnShot, uploadHiShot, uploadBnShot],
      sessionVideoPath: finalVideoPath
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    await browser.close();
    console.error(err);
    process.exitCode = 1;
  }
}

main();
