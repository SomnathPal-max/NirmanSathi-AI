import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET_URL = process.env.DAY0_URL || 'http://localhost:3000';
const ARTIFACT_DIR =
  process.env.ARTIFACT_DIR ||
  'C:\\Users\\Somnath\\.gemini\\antigravity\\brain\\a223a91c-b4a1-420e-9628-3e47ee0984f9';
const TEST_IMAGE =
  process.env.TEST_IMAGE ||
  'C:\\Users\\Somnath\\.gemini\\antigravity\\brain\\a223a91c-b4a1-420e-9628-3e47ee0984f9\\scratch\\test-plan-upload.png';

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  if (!fs.existsSync(TEST_IMAGE)) {
    throw new Error(`Missing test image at ${TEST_IMAGE}`);
  }

  const headless = process.env.HEADLESS === 'true';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless,
    args: headless ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] : []
  });

  const consoleErrors = [];
  const pageErrors = [];

  // Pass 1: Clean context (no CDP screencast interference) to test real MediaRecorder + capture full-page screenshots.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true
  });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  try {
    await page.goto(TARGET_URL, { waitUntil: 'networkidle' });

    await page.waitForFunction(() => {
      const text = document.body.innerText;
      return text.includes('Server health') && text.includes('Ready');
    });

    const englishScreenshot = path.join(ARTIFACT_DIR, 'day0-laptop-english.png');
    await page.screenshot({ path: englishScreenshot, fullPage: true });

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const hindiScreenshot = path.join(ARTIFACT_DIR, 'day0-laptop-hindi.png');
    await page.screenshot({ path: hindiScreenshot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const bengaliScreenshot = path.join(ARTIFACT_DIR, 'day0-laptop-bengali.png');
    await page.screenshot({ path: bengaliScreenshot, fullPage: true });

    await page.getByRole('button', { name: 'English' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('NirmanSathi'));

    await page.getByTestId('d7-image-input').setInputFiles(TEST_IMAGE);
    const shrinkSummary = page.getByTestId('d7-shrink-summary');
    await shrinkSummary.waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="d7-shrink-summary"] img');
      return img && img.complete && img.naturalWidth > 0;
    });
    const shrinkText = await shrinkSummary.innerText();
    const imageShrinkScreenshot = path.join(ARTIFACT_DIR, 'day0-laptop-image-shrink.png');
    await page.screenshot({ path: imageShrinkScreenshot, fullPage: true });

    const canvas = page.getByTestId('three-preview-canvas');
    await canvas.waitFor({ state: 'visible' });
    await page.waitForTimeout(400);

    const canvasStats = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="three-preview-canvas"]');
      if (!el) return null;
      return {
        width: el.width,
        height: el.height,
        dataUrlLength: el.toDataURL('image/png').length
      };
    });

    const recordBtn = page.getByTestId('record-walkthrough-btn');
    await recordBtn.waitFor({ state: 'visible' });
    await recordBtn.click();

    const recordedResult = page.getByTestId('recorded-video-result');
    const errorBox = page.locator('.error-box');
    await Promise.race([
      recordedResult.waitFor({ state: 'visible', timeout: 15000 }),
      errorBox.first().waitFor({ state: 'visible', timeout: 15000 })
    ]);
    if (await errorBox.count()) {
      throw new Error('UI error box appeared: ' + (await errorBox.allInnerTexts()).join(' | '));
    }

    await page.waitForFunction(() => {
      const v = document.querySelector('[data-testid="recorded-video-result"] video');
      return v && v.readyState >= 1;
    }, { timeout: 5000 }).catch(() => {});
    const recordedText = await recordedResult.innerText();

    const videoReady = await page.evaluate(() => {
      const v = document.querySelector('[data-testid="recorded-video-result"] video');
      if (!v) return null;
      return { src: Boolean(v.src), readyState: v.readyState, duration: v.duration };
    });

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-testid="recorded-video-result"] a.download-link').click();
    const download = await downloadPromise;
    const downloadedFilename = download.suggestedFilename();
    const downloadedPath = path.join(ARTIFACT_DIR, downloadedFilename);
    await download.saveAs(downloadedPath);
    const downloadedBytes = fs.statSync(downloadedPath).size;

    const finalScreenshot = path.join(ARTIFACT_DIR, 'day0-laptop-3d-recorded.png');
    await page.screenshot({ path: finalScreenshot, fullPage: true });
    await context.close();

    // Pass 2: Full-session video recording at 1440x900 laptop width.
    const videoContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: {
        dir: ARTIFACT_DIR,
        size: { width: 1440, height: 900 }
      }
    });
    const videoPage = await videoContext.newPage();
    const sessionVideo = videoPage.video();
    await videoPage.goto(TARGET_URL, { waitUntil: 'networkidle' });
    await videoPage.waitForTimeout(700);
    await videoPage.getByRole('button', { name: 'हिन्दी' }).click();
    await videoPage.waitForTimeout(500);
    await videoPage.getByRole('button', { name: 'বাংলা' }).click();
    await videoPage.waitForTimeout(500);
    await videoPage.getByRole('button', { name: 'English' }).click();
    await videoPage.getByTestId('d7-image-input').setInputFiles(TEST_IMAGE);
    await videoPage.getByTestId('d7-shrink-summary').waitFor({ state: 'visible' });
    await videoPage.waitForTimeout(1200);
    await videoContext.close();

    const rawVideoPath = await sessionVideo.path();
    const finalSessionVideoPath = path.join(ARTIFACT_DIR, 'day0-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalSessionVideoPath);
    fs.unlinkSync(rawVideoPath);

    await browser.close();

    const report = {
      ok: consoleErrors.length === 0 && pageErrors.length === 0 && downloadedBytes > 50000,
      targetUrl: TARGET_URL,
      viewport: '1440x900',
      consoleErrors,
      pageErrors,
      shrinkText,
      canvasStats,
      recordedText,
      videoReady,
      downloadedFilename,
      downloadedBytes,
      downloadedPath,
      sessionVideoPath: finalSessionVideoPath,
      screenshots: [
        englishScreenshot,
        hindiScreenshot,
        bengaliScreenshot,
        imageShrinkScreenshot,
        finalScreenshot
      ]
    };

    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) {
      process.exitCode = 1;
    }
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
