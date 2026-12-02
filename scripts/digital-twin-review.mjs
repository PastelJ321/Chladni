import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import {
  DEFAULT_CONFIG,
  DEFAULT_MULTIPHYSICS,
  cloneConfig,
} from '../src/experiment/config.ts';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const mode = process.env.CHLADNI_GPU_MODE ?? 'metal';
const devURL = process.env.CHLADNI_DEV_URL ?? 'http://127.0.0.1:5175';
const previewURL = process.env.CHLADNI_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const outDir = 'artifacts/digital-twin/after';

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath,
  args: [
    '--enable-webgl',
    '--use-gl=angle',
    `--use-angle=${mode}`,
    '--enable-precise-memory-info',
    '--js-flags=--expose-gc',
    ...(mode === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : []),
  ],
});

const errors = [];

try {
  // 1. Apples-to-apples performance benchmark (identical viewport/DPR/cases to before/performance.json)
  if (!process.argv.includes('--skip-perf')) {
    const perfPage = await browser.newPage({
      viewport: { width: 1600, height: 1000 },
      deviceScaleFactor: 1.5,
    });
    perfPage.on('pageerror', (e) => errors.push(`perf: ${e.message}`));
    perfPage.on('console', (m) => {
      if (m.type() === 'error') errors.push(`perf: ${m.text()}`);
    });
    await perfPage.goto(`${devURL}/benchmarks/index.html`);
    await perfPage.waitForFunction(() => typeof window.chladniBenchmark === 'function');
    const results = [];
    const cases = [
      [5000, 'standard', false],
      [20000, 'standard', false],
      [50000, 'standard', false],
      [100000, 'standard', false],
      [100000, 'low', false],
      [20000, 'standard', true],
    ];
    for (const [count, quality, macro] of cases) {
      const r = await perfPage.evaluate(
        ([n, q, m]) => window.chladniBenchmark(n, q, m),
        [count, quality, macro],
      );
      results.push(r);
      console.log(
        JSON.stringify({
          bench: true,
          count,
          quality,
          macro,
          fps: +r.averageFPS.toFixed(2),
          cpuMs: +r.cpuSubmitMs.toFixed(2),
          gpuMs: r.gpuMs ? +r.gpuMs.toFixed(2) : null,
          calls: r.renderCalls,
          triangles: r.triangles,
        }),
      );
    }
    await writeFile(
      `${outDir}/performance.json`,
      JSON.stringify(
        {
          date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }),
          browser: browser.version(),
          cpu: os.cpus()[0]?.model,
          platform: `${process.platform}/${process.arch}`,
          measurement:
            '1200×700 CSS, DPR 1.5 standard / 1 low, adaptive display disabled, 18 warmup frames + 3500 ms, ANGLE Metal',
          results,
          errors: errors.filter((e) => e.startsWith('perf:')),
        },
        null,
        2,
      ) + '\n',
    );
    await perfPage.close();
  }

  // 2. Identical-condition visual review & presentation showcase screenshots (1512x982 + 1920x1080)
  const page = await browser.newPage({
    viewport: { width: 1512, height: 982 },
    deviceScaleFactor: 1,
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(`ui: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`ui: ${m.text()}`);
  });

  const shot = async (name) => {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${outDir}/${name}.png` });
    console.log(`captured ${outDir}/${name}.png`);
  };

  await page.goto(`${previewURL}/`);
  await page.waitForFunction(
    () => document.querySelector('.lab-canvas canvas')?.dataset.environment === 'hdr',
  );

  // Scene 01: Main laboratory view (identical viewport to before/01-laboratory.png)
  await shot('01-laboratory-sugar-tea');

  // Scene 02: Scientific macro of translucent sugar crystals + matte green tea fibers
  await page.getByRole('button', { name: '접사', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.lab-canvas canvas')?.dataset.lod === 'splats + PBR',
  );
  await shot('02-macro-sugar-tea');
  await page.getByRole('button', { name: '전경', exact: true }).click();

  // Scene 03–07: Real FEM + DEM + Reduced Fluid multiphysics Sugar + Green Tea separation run!
  const cfg = cloneConfig(DEFAULT_CONFIG);
  cfg.drive.frequency = 251.5;
  cfg.drive.displacement = 4e-6;
  cfg.drive.duration = 2.5;
  cfg.grains.model = 'multiphysics';
  cfg.grains.computeMode = 'research';
  cfg.grains.count = 400;
  cfg.grains.ratio = 0.5;
  cfg.grains.ratioBasis = 'count';
  cfg.grains.multiphysics = {
    ...DEFAULT_MULTIPHYSICS,
    airflow: true,
    fluidModel: 'reduced-streaming',
    particleCollisions: true,
    edgeBoundary: 'open',
    applyTilt: true,
  };
  await page.getByLabel('세션 파일').setInputFiles({
    name: 'multiphysics-showcase.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schema: 'chladni/6', config: cfg, records: [] })),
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
    undefined,
    { timeout: 120000 },
  );
  await page.getByRole('button', { name: '일시정지', exact: true }).click();
  await page.getByRole('slider', { name: '실험 시간', exact: true }).fill('2.5');
  await page.getByRole('button', { name: '수직', exact: true }).click();
  await shot('03-multiphysics-separation-top');

  // Switch to Analysis workspace for new layers
  await page.getByRole('button', { name: '분석', exact: true }).click();
  await page.getByLabel('분석 레이어').selectOption('species-density');
  await shot('04-species-density');

  await page.getByLabel('분석 레이어').selectOption('airflow');
  await shot('05-airflow-lagrangian');

  await page.getByLabel('분석 레이어').selectOption('zones');
  await shot('06-zones-overlay');

  await page.getByLabel('분석 레이어').selectOption('edge-loss');
  await shot('07-edge-loss');

  // Scene 08: Exploded v2 wood-block + hot-glue apparatus view
  await page.getByRole('button', { name: '장치', exact: true }).click();
  await page.getByRole('button', { name: '전경', exact: true }).click();
  await page.getByRole('button', { name: '장면 연출', exact: true }).click();
  await page.getByLabel('연출 시퀀스').selectOption('exploded');
  await page.getByLabel('연출 타임라인').fill('9');
  await shot('08-exploded-wood-glue');
  await page.getByRole('button', { name: '연출 정지', exact: true }).click();
  await page.getByRole('button', { name: '연출 도구 닫기', exact: true }).click();

  // Scene 09–12: 16:9 Full HD Presentation Director (1920x1080)
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.locator('.export-menu summary').click();
  await page
    .locator('.export-menu')
    .getByRole('button', { name: '발표 화면', exact: true })
    .click();
  await page.waitForSelector('.presentation-director-layer');
  await shot('09-presentation-ch01');

  await page.getByLabel('발표 챕터 선택').selectOption('5'); // CH 06 Airflow
  await shot('10-presentation-ch06-airflow-lagrangian');
  await page.getByRole('button', { name: '오일러 (→마디)', exact: true }).click();
  await shot('11-presentation-ch06-airflow-eulerian');

  await page.getByLabel('발표 챕터 선택').selectOption('7'); // CH 08 Analytics
  await shot('12-presentation-ch08-metrics');

  await page.getByLabel('발표 챕터 선택').selectOption('8'); // CH 09 Observations
  await shot('13-presentation-ch09-observations');

  await writeFile(
    `${outDir}/review-report.json`,
    JSON.stringify({ date: new Date().toISOString(), errors, success: errors.length === 0 }, null, 2) +
      '\n',
  );
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
