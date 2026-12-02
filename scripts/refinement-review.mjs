import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import {
  DEFAULT_CONFIG,
  DEFAULT_VIEW,
  cloneConfig,
  validateConfig,
} from '../src/experiment/config.ts';
import { applyParticlePreset } from '../src/particles/presets.ts';

// Identical camera, physical conditions and GPU backend on both sides of the review.
const phase = process.argv[2] ?? 'after';
const dir = `artifacts/refinement/${phase}`;
await mkdir(dir, { recursive: true });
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
  reducedMotion: 'reduce',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const button = (name) => page.getByRole('button', { name, exact: true });
const shot = async (name) => {
  await page.waitForTimeout(350);
  await page
    .locator('.toast')
    .evaluateAll((es) => es.forEach((e) => (e.style.visibility = 'hidden')));
  await page.screenshot({ path: `${dir}/${name}.png` });
  console.log(`Captured ${phase}/${name}`);
};
const ready = () =>
  page.waitForFunction(
    () => document.querySelector('.compute-status')?.textContent === '판 해석 완료',
  );
async function materialShots() {
  if (await button('발표 종료').count()) await button('발표 종료').click();
  if (await button('연출 도구 닫기').count()) await button('연출 도구 닫기').click();
  await button('실험').click();
  for (const id of ['sand', 'salt', 'sugar', 'glass', 'tea']) {
    const fixture = cloneConfig(DEFAULT_CONFIG);
    fixture.grains.kind = 'sand';
    fixture.grains.groups = { sand: applyParticlePreset(id), salt: applyParticlePreset('salt') };
    if (id === 'tea') {
      fixture.grains.groups.sand.pending = [];
      fixture.grains.groups.sand.evidence = {
        size: 'estimated',
        density: 'estimated',
        reference:
          'Synthetic appearance QA: 100 µm / 1000 kg/m³, not measured tea properties; no simulation is run.',
      };
    }
    validateConfig(fixture);
    await page.getByLabel('세션 파일').setInputFiles({
      name: `appearance-${id}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schema: 'chladni/5',
          config: fixture,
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
      () =>
        document.querySelector('.camera-bar button[aria-pressed="true"]')?.textContent === '접사' &&
        document.querySelector('.lab-canvas canvas')?.dataset.lod === 'splats + PBR',
    );
    await shot(`material-${id}`);
  }
}
try {
  await page.goto(process.env.CHLADNI_BASE_URL ?? 'http://127.0.0.1:5173');
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.environment === 'hdr');
  const surface = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (surface !== (phase === 'before' ? 'rgb(7, 26, 43)' : 'rgb(16, 20, 25)'))
    throw Error(`Wrong ${phase} stylesheet: ${surface}`);
  if (process.argv.includes('--materials-only')) {
    await materialShots();
  } else {
    const config = cloneConfig(DEFAULT_CONFIG);
    const bookmarks = [
      {
        id: 'plate-review',
        name: '판 표면',
        pose: { position: [2.5, 4.05, 3.5], target: [0, 2.24, 0], fov: 31 },
      },
      {
        id: 'speaker-review',
        name: '스피커 연결부',
        pose: { position: [2.65, 1.9, 3.8], target: [0, 1.07, 0], fov: 31 },
      },
    ];
    await page.getByLabel('세션 파일').setInputFiles({
      name: 'review.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ schema: 'chladni/4', config, records: [], extras: { bookmarks } }),
      ),
    });
    await page.waitForTimeout(600);
    await shot('01-laboratory');
    await page.locator('.settings-slot').screenshot({ path: `${dir}/02-controls.png` });
    await page.getByLabel('카메라 북마크').selectOption('plate-review');
    await shot('03-aluminum');
    await page.getByLabel('카메라 북마크').selectOption('speaker-review');
    await shot('04-speaker');
    await button('접사').click();
    await page.waitForFunction(
      () => document.querySelector('canvas')?.dataset.lod === 'splats + PBR',
    );
    await shot('06-macro');
    await button('수직').click();
    await shot('05-mixed');
    await button('전경').click();
    await button('장치').click();
    await page.getByLabel('장비 보기').selectOption('exploded');
    await shot('07-exploded');
    await page.getByLabel('장비 보기').selectOption('assembled');
    await button('실험').click();
    await button('스윕 계산').click();
    await ready();
    await page.getByLabel('관찰 주파수').fill('249.625');
    await ready();
    await button('입자 실험').click();
    await page.waitForFunction(
      () => document.querySelector('.compute-status')?.textContent === '입자 계산 완료',
    );
    const performanceSamples = [];
    for (const workspace of ['실험', '분석']) {
      if (workspace === '분석') await button(workspace).click();
      await page.locator('.stage').evaluate((e) => (e.style.height = '754px'));
      await page.getByRole('slider', { name: '실험 시간', exact: true }).fill('0');
      if (await button('재생').count()) await button('재생').click();
      await page.waitForTimeout(1000);
      const sample = await page.evaluate(async () => {
        const times = [];
        let first, last;
        await new Promise((resolve) => {
          function tick(t) {
            first ??= t;
            if (last != null) times.push(t - last);
            last = t;
            if (t - first < 3500) requestAnimationFrame(tick);
            else resolve();
          }
          requestAnimationFrame(tick);
        });
        globalThis.gc?.();
        const c = document.querySelector('canvas');
        return {
          fps: 1000 / (times.reduce((a, b) => a + b, 0) / times.length),
          p95Ms: times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)],
          heapBytes: performance.memory?.usedJSHeapSize,
          physicalCount: c.dataset.physicalCount,
          quality: c.dataset.quality,
          canvasCSS: [c.clientWidth, c.clientHeight],
          pixelRatio: c.width / c.clientWidth,
        };
      });
      performanceSamples.push({ workspace, ...sample });
    }
    await page.locator('.stage').evaluate((e) => (e.style.height = ''));
    if (await button('일시정지').count()) await button('일시정지').click();
    await page.getByRole('slider', { name: '실험 시간', exact: true }).fill('8');
    await page.getByLabel('분석 레이어').selectOption('amplitude');
    await shot('08-resonance');
    await button('장면 연출').click();
    await page.getByLabel('연출 시퀀스').selectOption('resonance');
    await page.getByLabel('연출 타임라인').fill('7');
    await shot('10-resonance-reveal');
    await page.getByLabel('연출 타임라인').fill('10.5');
    await shot('11-nodal-contours');
    await button('연출 도구 닫기').click();
    await button('발표 화면').click();
    await button('장면 연출').click();
    await page.getByLabel('연출 시퀀스').selectOption('reveal');
    await page.getByLabel('연출 타임라인').fill('9');
    await shot('09-presentation');
    if (phase === 'after') await materialShots();
    const report = {
      date: '2026-11-30',
      browser: browser.version(),
      surface,
      backend: 'ANGLE Metal',
      viewport: [1600, 1000],
      deviceScaleFactor: 1.5,
      physicalCount: config.grains.count,
      conditions:
        'Default 8s drift experiment at 249.625 Hz, standard display; 1s warmup + 3.5s sampling; 1242×752 CSS canvas during sampling; identical review cameras; reduced motion for deterministic captures',
      performanceSamples,
      errors,
      materialFixtures:
        'Appearance-only 20k single-species fixtures, no simulation. Tea uses explicitly synthetic 100 µm / 1000 kg/m³ assumptions, not measured properties.',
    };
    await writeFile(`${dir}/report.json`, JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  }
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
