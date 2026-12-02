import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: [
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=metal',
    '--enable-precise-memory-info',
    '--js-flags=--expose-gc',
  ],
});
const page = await browser.newPage({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1.5,
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const button = (name) => page.getByRole('button', { name, exact: true });
const samples = [];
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
  await page.getByLabel('재생 속도', { exact: true }).selectOption('0.25');
  for (let cycle = 0; cycle < 15; cycle++) {
    await page.getByRole('slider', { name: '실험 시간', exact: true }).fill('0');
    if (await button('재생').count()) await button('재생').click();
    await button(cycle % 2 ? '전경' : '접사').click();
    const sample = await page.evaluate(async () => {
      const times = [];
      let first, last;
      await new Promise((resolve) => {
        function tick(t) {
          first ??= t;
          if (last != null) times.push(t - last);
          last = t;
          if (t - first < 20000) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
      globalThis.gc?.();
      const c = document.querySelector('canvas');
      return {
        fps: (times.length * 1000) / (last - first),
        elapsedMs: last - first,
        heapBytes: performance.memory?.usedJSHeapSize,
        ...c.dataset,
        canvasCount: document.querySelectorAll('.lab-canvas canvas').length,
        modalSolves: document.querySelector('.stage').dataset.modalSolves,
      };
    });
    samples.push({ cycle, ...sample });
    console.log(JSON.stringify(samples.at(-1)));
  }
  const success =
    errors.length === 0 &&
    samples.every(
      (s) => s.canvasCount === 1 && s.physicalCount === '20000' && s.modalSolves === '1',
    ) &&
    Math.max(...samples.map((s) => +s.textures)) - Math.min(...samples.map((s) => +s.textures)) <=
      2 &&
    samples.at(-1).heapBytes < samples[2].heapBytes * 1.2;
  await writeFile(
    'artifacts/refinement/stability.json',
    JSON.stringify(
      {
        date: '2026-11-30',
        browser: browser.version(),
        backend: 'ANGLE Metal',
        scope:
          'Five-minute production smoke: fifteen recorded 20k-particle replays alternating finite manual macro/hero transitions, real motion enabled, post-GC heap and renderer resource counters. Not a multi-hour or thermal certification.',
        samples,
        errors,
        success,
      },
      null,
      2,
    ) + '\n',
  );
  if (!success) throw Error('Stability invariant failed');
} finally {
  await browser.close();
}
