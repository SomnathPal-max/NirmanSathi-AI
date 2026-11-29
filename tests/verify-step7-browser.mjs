import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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

async function createLargePlotPhotoFixture(page, destPath) {
  const base64Png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1800;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d9e8f5';
    ctx.fillRect(0, 0, 2400, 1800);
    ctx.fillStyle = '#3b6e4c';
    ctx.fillRect(0, 1100, 2400, 700);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(200, 500, 480, 650);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(1950, 360, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('WEST BOUNDARY PLOT VIEW', 740, 920);
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl.split(',')[1];
  });
  fs.writeFileSync(destPath, Buffer.from(base64Png, 'base64'));
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  let serverChild = null;
  let targetUrl = process.env.STEP7_URL || '';

  if (!targetUrl) {
    const port = 3000;
    serverChild = await startLocalServer(port);
    targetUrl = `http://localhost:${port}`;
  }

  const tmpPhotoPath = path.join(os.tmpdir(), `nirmansathi_west_plot_${Date.now()}.png`);
  const headless = process.env.HEADLESS === 'true';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless,
    args: headless ? ['--use-gl=angle', '--use-angle=swiftshader'] : []
  });

  const consoleErrors = [];
  const expectedForcedConsoleErrors = [];
  const pageErrors = [];
  let forcingAirFailure = false;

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
      if (forcingAirFailure && msg.text().includes('502')) {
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

    // Generate real 2400x1800 plot image fixture in OS temp dir (not inside repo)
    await createLargePlotPhotoFixture(page, tmpPhotoPath);

    // 1. Accept consent gate
    await page.getByTestId('consent-gate').waitFor({ state: 'visible' });
    await page.getByTestId('consent-checkbox').check();
    await page.getByTestId('consent-continue-btn').click();
    await page.getByTestId('main-workspace').waitFor({ state: 'visible' });

    // 2. Confirm manual plan with a West-facing exterior window on Bedroom 1
    await page.getByTestId('manual-entry-btn').click();
    await page.getByTestId('north-quick-0').click();
    await page.getByLabel('Plot width (m)').fill('9.14');
    await page.getByLabel('Plot depth (m)').fill('9.14');
    await page.getByLabel('Front setback (m)').fill('1.2');

    const firstRoom = page.getByTestId('room-editor-card').first();
    await firstRoom.getByLabel('Width (m)').fill('3.0');
    await firstRoom.getByLabel('Length (m)').fill('3.2');

    await page.getByRole('button', { name: '+ Add window' }).click();
    await page.getByLabel('Wall side').first().selectOption('W');
    await page.getByTestId('confirm-plan-btn').click();
    await page.getByTestId('positive-summary-box').waitFor({ state: 'visible' });

    // 3. Site Study: upload oversized 2400x1800 West plot photo -> auto-shrunk <= 1,024 px
    await page.getByTestId('step7-site-study-section').waitFor({ state: 'visible' });
    await page.getByTestId('site-photo-slot-select').selectOption('west_side');
    await page.getByTestId('site-photo-file-input').setInputFiles(tmpPhotoPath);
    await page.getByTestId('site-photo-card').first().waitFor({ state: 'visible' });

    const shrunkDims = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="site-photo-card"] img');
      return img ? { naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight } : null;
    });

    // 4. Answer 3 quick questions + add Must-check environment note
    await page.getByTestId('q-monsoon-yes').click();
    await page.getByTestId('q-road-yes').click();
    await page.getByTestId('q-wind-SW').click();

    await page.getByTestId('env-note-input').fill('Damp moss line near West boundary drain');
    await page.getByTestId('add-env-note-btn').click();
    await page.getByTestId('env-note-row').first().waitFor({ state: 'visible' });

    // 5. Real Open-Meteo location lookup -> SunCalc updates automatically
    await page.getByTestId('place-search-input').fill('Salt Lake Kolkata');
    await page.getByTestId('find-place-btn').click();
    await page.getByTestId('resolved-location-box').waitFor({ state: 'visible', timeout: 20000 });
    await page.getByTestId('sun-path-summary').waitFor({ state: 'visible' });

    const resolvedCoords = {
      lat: Number(await page.getByTestId('edit-lat-input').inputValue()),
      lng: Number(await page.getByTestId('edit-lng-input').inputValue())
    };

    // 6. Test Air unavailable fallback first, then real Open-Meteo lookup (1/day cap)
    forcingAirFailure = true;
    await page.route('**/api/air-quality*', async (route) => {
      await route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"message":"Air hint unavailable right now."}' });
    });
    await page.getByTestId('fetch-air-hint-btn').click();
    await page.getByTestId('air-error-box').waitFor({ state: 'visible' });
    const airErrorText = await page.getByTestId('air-error-box').innerText();
    await page.unroute('**/api/air-quality*');
    forcingAirFailure = false;

    await page.getByTestId('fetch-air-hint-btn').click();
    await page.getByTestId('air-hint-box').waitFor({ state: 'visible', timeout: 35000 });
    const airBoxText = await page.getByTestId('air-hint-box').innerText();
    const creditHref = await page.getByTestId('open-meteo-credit-link').getAttribute('href');
    const airBtnDisabledAfterLookup = await page.getByTestId('fetch-air-hint-btn').isDisabled();

    // Direct Open-Meteo comparison check from Node for the exact coordinates
    const directRes = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${resolvedCoords.lat}&longitude=${resolvedCoords.lng}&current=pm2_5,pm10,european_aqi,us_aqi&timezone=auto`
    );
    const directJson = await directRes.json();
    const directPm25 =
      typeof directJson?.current?.pm2_5 === 'number'
        ? Math.round(directJson.current.pm2_5 * 10) / 10
        : null;
    const directUsAqi =
      typeof directJson?.current?.us_aqi === 'number' ? Math.round(directJson.current.us_aqi) : null;

    // 7. Save Site Study & verify Findings updated with "from your photos and answers" + Must check
    await page.getByTestId('save-site-study-btn').click();
    await page.getByTestId('site-study-save-status').waitFor({ state: 'visible' });

    const allCardsText = await page.getByTestId('rule-check-card').allInnerTexts();
    const checklistText = await page.getByTestId('builder-questions-card').innerText();
    const enShot = path.join(ARTIFACT_DIR, 'step7-site-study-en.png');
    await page.screenshot({ path: enShot, fullPage: true });

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('निर्माणसाथी'));
    const hiShot = path.join(ARTIFACT_DIR, 'step7-site-study-hi.png');
    await page.screenshot({ path: hiShot, fullPage: true });

    await page.getByRole('button', { name: 'বাংলা' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('নির্মাণসাথী'));
    const bnShot = path.join(ARTIFACT_DIR, 'step7-site-study-bn.png');
    await page.screenshot({ path: bnShot, fullPage: true });

    await context.close();
    const rawVideoPath = await sessionVideo.path();
    const finalVideoPath = path.join(ARTIFACT_DIR, 'step7-session-recording.webm');
    fs.copyFileSync(rawVideoPath, finalVideoPath);
    fs.unlinkSync(rawVideoPath);
    await browser.close();

    const westFindingUpdated = allCardsText.some(
      (txt) =>
        txt.toLowerCase().includes('from your photos and answers') &&
        txt.toLowerCase().includes('west')
    );
    const mustCheckFindingAdded = allCardsText.some(
      (txt) =>
        txt.includes('Damp moss line near West boundary drain') &&
        txt.toLowerCase().includes('from your photos and answers')
    );
    const openMeteoMatchesDirect =
      (directPm25 === null || airBoxText.includes(String(directPm25))) &&
      (directUsAqi === null || airBoxText.includes(String(directUsAqi)));

    const report = {
      ok:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        shrunkDims &&
        shrunkDims.naturalWidth <= 1024 &&
        shrunkDims.naturalHeight <= 1024 &&
        airErrorText.includes('Air hint unavailable right now.') &&
        creditHref === 'https://open-meteo.com/' &&
        airBoxText.includes('Regional hint, not a reading at your plot.') &&
        airBtnDisabledAfterLookup &&
        westFindingUpdated &&
        mustCheckFindingAdded &&
        openMeteoMatchesDirect &&
        checklistText.includes('Damp moss line near West boundary drain'),
      targetUrl,
      viewport: '1440x900',
      shrunkDims,
      resolvedCoords,
      directOpenMeteo: { pm2_5: directPm25, us_aqi: directUsAqi },
      airBoxText,
      airErrorText,
      airBtnDisabledAfterLookup,
      westFindingUpdated,
      mustCheckFindingAdded,
      openMeteoMatchesDirect,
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
    if (fs.existsSync(tmpPhotoPath)) {
      fs.unlinkSync(tmpPhotoPath);
    }
    if (serverChild) {
      serverChild.kill();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
