import { test, expect } from '@playwright/test';
import { cloneConfig, DEFAULT_CONFIG, DEFAULT_VIEW } from '../../src/experiment/config';
import { applyParticlePreset } from '../../src/particles/presets';

test('response cursor uses plot coordinates at wide aspect ratios and supports keyboard selection', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-environment', 'hdr');
  const config = cloneConfig(DEFAULT_CONFIG);
  config.grains.count = 100;
  config.drive.duration = 0.5;
  await page.getByLabel('세션 파일').setInputFiles({
    name: 'plot-review.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schema: 'chladni/4', config, records: [] })),
  });
  await page.getByRole('button', { name: '스윕 계산', exact: true }).click();
  await expect(page.locator('.compute-status')).toHaveText('판 해석 완료');
  await page.getByRole('button', { name: '분석', exact: true }).click();
  const plot = page.getByRole('img', { name: '주파수 응답 곡선' });
  const readout = page.getByLabel('선택 주파수');
  await plot.focus();
  await page.keyboard.press('Home');
  await expect(readout).toContainText('40.00');
  await page.keyboard.press('End');
  await expect(readout).toContainText('1600.00');
  // In wide layouts the SVG is centered inside a wider element. Click at 25% of the plot,
  // rather than 25% of its bounding box (the old hit mapping confused those coordinates).
  const at = await plot.evaluate((e) => {
    const matrix = (e as SVGSVGElement).getScreenCTM()!;
    const p = new DOMPoint(52 + 622 * 0.25, 70).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  });
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => parseFloat(await readout.innerText())).toBeCloseTo(430, 0);
  await plot.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => parseFloat(await readout.innerText())).toBeGreaterThan(430);
  const candidate = page.locator('.peak-list button').nth(1);
  await candidate.click();
  await expect(candidate).toHaveAttribute('aria-pressed', 'true');
  // The entire scientific plot, including the horizontal axis, fits in the workspace.
  const rect = (await plot.boundingBox())!;
  expect(rect.y + rect.height).toBeLessThanOrEqual(982);
  expect(errors).toEqual([]);
});

test('explicit macro preset releases cinematic deformation without changing the experiment', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-environment', 'hdr');
  await page.getByRole('button', { name: '스윕 계산', exact: true }).click();
  await expect(page.locator('.compute-status')).toHaveText('판 해석 완료');
  await page.getByRole('button', { name: '장면 연출', exact: true }).click();
  await page.getByLabel('연출 시퀀스').selectOption('resonance');
  await page.getByLabel('연출 타임라인').fill('7');
  await expect(page.locator('.layer-caption')).toContainText('1200');
  await page.getByRole('button', { name: '접사', exact: true }).click();
  await expect(page.getByLabel('연출 시퀀스')).toHaveValue('');
  await expect(page.locator('.layer-caption')).toContainText('×1');
  await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-lod', 'splats + PBR');
  await expect(page.locator('.stage')).toHaveAttribute('data-modal-solves', '1');
  await expect(page.locator('.scene-values strong')).toContainText('300.0');
});

test('sugar and glass macro shaders render without manufacturing a simulation result', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-environment', 'hdr');
  for (const [id, label] of [
    ['sugar', '설탕'],
    ['glass', '유리 비즈'],
  ] as const) {
    const config = cloneConfig(DEFAULT_CONFIG);
    config.grains.kind = 'sand';
    config.grains.count = 2000;
    config.grains.groups = { sand: applyParticlePreset(id), salt: applyParticlePreset('salt') };
    await page.getByLabel('세션 파일').setInputFiles({
      name: `${id}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schema: 'chladni/5',
          config,
          records: [],
          extras: { view: { ...DEFAULT_VIEW, camera: 'macro', gain: 1 } },
        }),
      ),
    });
    await expect(page.getByLabel('첫째 입자 종류')).toHaveValue(id);
    await expect(page.getByLabel(`${label} 평균 입경`, { exact: true })).toHaveValue('500');
    await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-lod', 'splats + PBR');
    await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-physical-count', '2000');
    await expect(page.locator('.stage')).toHaveAttribute('data-modal-solves', '0');
    await expect(page.getByRole('button', { name: '재생', exact: true })).toBeDisabled();
  }
  expect(errors).toEqual([]);
});
