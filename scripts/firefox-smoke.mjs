import { firefox } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { DEFAULT_CONFIG, DEFAULT_VIEW, cloneConfig } from '../src/experiment/config.ts';
import { applyParticlePreset } from '../src/particles/presets.ts';
const browser = await firefox.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE_PATH,
  firefoxUserPrefs: { 'webgl.force-enabled': true },
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const report = {
  date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }),
  browser: browser.version(),
  scope:
    'Firefox desktop native WebGL initialization, worker solve, particle playback, PBR macro, analysis, device clipping, resize and JSON export smoke',
  errors,
};
try {
  await page.goto('http://127.0.0.1:4173/');
  await page.waitForFunction(
    () => document.querySelector('.lab-canvas canvas')?.dataset.environment === 'hdr',
  );
  const config = cloneConfig(DEFAULT_CONFIG);
  config.grains.count = 1000;
  config.drive.duration = 1;
  await page.getByLabel('세션 파일').setInputFiles({
    name: 'synthetic-browser-config.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schema: 'chladni/5', config, records: [] })),
  });
  await page.waitForFunction(() =>
    document.querySelector('.toast')?.textContent?.includes('불러왔습니다'),
  );
  await page.getByRole('button', { name: '스윕 계산', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '판 해석 완료',
  );
  await page.getByRole('button', { name: '입자 실험', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '입자 계산 완료',
  );
  await page.getByRole('button', { name: '접사', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.lab-canvas canvas')?.dataset.lod === 'splats + PBR',
  );
  await page.screenshot({ path: 'artifacts/laboratory-firefox-macro.png' });
  await page.getByRole('button', { name: '분석', exact: true }).click();
  await page.getByLabel('분석 레이어').selectOption('contour');
  await page.screenshot({ path: 'artifacts/laboratory-firefox.png' });
  await page.getByRole('button', { name: '장치', exact: true }).click();
  await page.getByLabel('장비 보기').selectOption('cutaway');
  await page.setViewportSize({ width: 1000, height: 760 });
  await page.locator('.export-menu summary').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '세션 JSON 저장', exact: true }).click();
  const exported = await download;
  report.exportName = exported.suggestedFilename();
  await page.getByRole('button', { name: '실험', exact: true }).click();
  for (const id of ['sugar', 'glass']) {
    const appearance = cloneConfig(config);
    appearance.grains.kind = 'sand';
    appearance.grains.groups = { sand: applyParticlePreset(id), salt: applyParticlePreset('salt') };
    await page.getByLabel('세션 파일').setInputFiles({
      name: `${id}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schema: 'chladni/5',
          config: appearance,
          records: [],
          extras: { view: { ...DEFAULT_VIEW, camera: 'macro', gain: 1 } },
        }),
      ),
    });
    await page.waitForFunction(
      (id) => document.querySelector('.grain-card.sand select')?.value === id,
      id,
    );
    await page.waitForFunction(
      () => document.querySelector('.lab-canvas canvas')?.dataset.lod === 'splats + PBR',
    );
    await page.screenshot({ path: `artifacts/laboratory-firefox-${id}.png` });
  }
  report.opticalMaterials = ['sugar', 'glass'];
  report.physicalCount = await page
    .locator('.lab-canvas canvas')
    .getAttribute('data-physical-count');
  report.success = errors.length === 0 && report.physicalCount === '1000';
} catch (e) {
  report.success = false;
  report.error = String(e);
} finally {
  await writeFile(
    'artifacts/laboratory-firefox-smoke.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  await browser.close();
  console.log(JSON.stringify(report));
}
if (!report.success) process.exitCode = 1;
