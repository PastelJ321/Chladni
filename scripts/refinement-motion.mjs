import { chromium } from '@playwright/test';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const output = 'artifacts/refinement/motion';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=metal'],
});
const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1.5,
  recordVideo: { dir: output, size: { width: 1600, height: 1000 } },
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const button = (name) => page.getByRole('button', { name, exact: true });
const report = {
  date: '2026-11-30',
  browser: browser.version(),
  backend: 'ANGLE Metal',
  scope:
    'Real-time presentation sequences with reduced motion disabled, exact finite preset settling and manual takeover.',
  sequences: [],
  errors,
};
try {
  await page.goto(process.env.CHLADNI_BASE_URL ?? 'http://127.0.0.1:4173');
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.environment === 'hdr');
  await button('스윕 계산').click();
  await page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '판 해석 완료',
  );
  await page.getByLabel('관찰 주파수').fill('249.625');
  await page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '판 해석 완료',
  );
  await button('입자 실험').click();
  await page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '입자 계산 완료',
  );
  if (await button('일시정지').count()) await button('일시정지').click();
  await button('접사').click();
  await page.waitForTimeout(2300);
  const canvas = page.locator('.lab-canvas canvas');
  const hash = (b) => createHash('sha256').update(b).digest('hex');
  const first = hash(await canvas.screenshot());
  await page.waitForTimeout(500);
  report.finitePresetStable = first === hash(await canvas.screenshot());
  if (!report.finitePresetStable)
    throw Error('Manual preset continued drifting after its endpoint');
  await button('전경').click();
  await page.waitForTimeout(1500);
  await button('발표 화면').click();
  await button('장면 연출').click();
  for (const [id, duration] of [
    ['reveal', 9],
    ['exploded', 18],
    ['resonance', 12],
    ['macro', 10],
  ]) {
    await page.getByLabel('연출 시퀀스').selectOption(id);
    await page.waitForTimeout(duration * 500);
    await page.screenshot({ path: `${output}/${id}-midpoint.png` });
    await page.waitForTimeout(duration * 500 + 300);
    await page.screenshot({ path: `${output}/${id}-endpoint.png` });
    report.sequences.push({ id, duration, rendered: true });
    console.log(`Rendered real-time ${id}`);
  }
  await page.getByLabel('연출 시퀀스').selectOption('resonance');
  await page.waitForTimeout(800);
  const b = await canvas.boundingBox();
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.77, b.y + b.height * 0.62, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  report.manualTakeover = (await page.locator('.director-controls').innerText()).includes(
    '직접 조작',
  );
  if (!report.manualTakeover || errors.length) throw Error('Presentation interaction check failed');
  report.success = true;
} finally {
  const video = page.video();
  await context.close();
  if (video) await rename(await video.path(), `${output}/presentation.webm`);
  await browser.close();
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2) + '\n');
}
