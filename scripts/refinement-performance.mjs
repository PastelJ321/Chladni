import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';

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
try {
  const targets = [
    ['before', 5174],
    ['after', 5175],
  ].filter(([phase]) => !process.argv.includes('--after') || phase === 'after');
  for (const [phase, port] of targets) {
    await page.goto(`http://127.0.0.1:${port}/benchmarks/index.html`);
    await page.waitForFunction(() => typeof window.chladniBenchmark === 'function');
    const results = [];
    const cases = process.argv.includes('--materials')
      ? [
          [20000, 'standard', true, 'sugar'],
          [20000, 'standard', true, 'glass'],
        ]
      : [
          [5000, 'standard', false],
          [20000, 'standard', false],
          [50000, 'standard', false],
          [100000, 'standard', false],
          [100000, 'low', false],
          [20000, 'standard', true],
        ];
    for (const [count, quality, macro, material] of cases) {
      const r = await page.evaluate(
        ([n, q, m, material]) => window.chladniBenchmark(n, q, m, material),
        [count, quality, macro, material],
      );
      results.push(r);
      console.log(
        JSON.stringify({
          phase,
          count,
          quality,
          macro,
          material,
          fps: r.averageFPS,
          cpuMs: r.cpuSubmitMs,
          calls: r.renderCalls,
          triangles: r.triangles,
          disposed: r.resourcesAfterDispose,
        }),
      );
    }
    await mkdir(`artifacts/refinement/${phase}`, { recursive: true });
    await writeFile(
      `artifacts/refinement/${phase}/${process.argv.includes('--materials') ? 'material-performance' : 'performance'}.json`,
      JSON.stringify(
        {
          date: '2026-11-30',
          browser: browser.version(),
          cpu: os.cpus()[0]?.model,
          platform: `${process.platform}/${process.arch}`,
          baseline: '774a33c6614fbebca9bdbaebcae6b6826f3bf070',
          measurement:
            '1200×700 CSS, DPR 1.5 standard / 1 low, adaptive display disabled, 18 warmup frames + 3500 ms, sequential before/after on ANGLE Metal, same installed dependencies',
          results,
          errors,
        },
        null,
        2,
      ) + '\n',
    );
  }
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
