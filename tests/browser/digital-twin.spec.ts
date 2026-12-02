import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEFAULT_CONFIG, DEFAULT_MULTIPHYSICS, cloneConfig } from '../../src/experiment/config';

const collectErrors = (page: Page) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  return errs;
};

async function openReady(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lab-canvas canvas')).toHaveAttribute('data-environment', 'hdr');
  await expect(page.locator('.render-error')).toHaveCount(0);
}

test('primary sugar + green tea provenance modes, multiphysics FEM+DEM+Fluid run, new layers and ablation study', async ({
  page,
}) => {
  const errs = collectErrors(page);
  await openReady(page);

  // Verify default research topic is Sugar + Green Tea with explicit ASSUMED banner
  await expect(page.getByLabel('첫째 입자 종류')).toHaveValue('sugar');
  await expect(page.getByLabel('둘째 입자 종류')).toHaveValue('tea');
  await expect(page.locator('.assumption-banner')).toContainText('ASSUMED');

  // Strict research mode MUST mark unmeasured green tea as UNKNOWN and block simulation
  await page.getByLabel('물성 검증 모드').selectOption('strict');
  await expect(page.getByRole('button', { name: '입자 실험', exact: true })).toBeDisabled();
  await expect(page.locator('.grain-card.salt .status-pill')).toHaveText('UNKNOWN');

  // Re-enable exploratory ASSUMED mode explicitly
  await page.getByLabel('물성 검증 모드').selectOption('exploratory');
  await expect(page.locator('.grain-card.salt .status-pill')).toHaveText('ASSUMED');

  // Load a fast multiphysics Sugar + Green Tea configuration with open-edge loss & airflow
  const cfg = cloneConfig(DEFAULT_CONFIG);
  cfg.drive.frequency = 250;
  cfg.drive.displacement = 1.2e-4;
  cfg.drive.duration = 0.5;
  cfg.grains.model = 'multiphysics';
  cfg.grains.computeMode = 'research';
  cfg.grains.count = 140;
  cfg.grains.multiphysics = {
    ...DEFAULT_MULTIPHYSICS,
    airflow: true,
    fluidModel: 'reduced-streaming',
    particleCollisions: true,
    edgeBoundary: 'open',
    applyTilt: true,
  };
  await page.getByLabel('세션 파일').setInputFiles({
    name: 'multiphysics-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schema: 'chladni/6', config: cfg, records: [] })),
  });
  await expect(page.locator('.toast')).toContainText('불러왔습니다');

  await page.getByRole('button', { name: '스윕 계산', exact: true }).click();
  await expect(page.locator('.compute-status')).toHaveText('판 해석 완료');
  await page.getByRole('button', { name: '입자 실험', exact: true }).click();
  await expect(page.locator('.compute-status')).toHaveText('입자 계산 완료', { timeout: 60000 });
  await expect(page.locator('.stage-source')).toContainText('FEM+DEM+축약유동');

  // Inspect all new visualization layers in Analysis workspace
  await page.getByRole('button', { name: '분석', exact: true }).click();
  for (const layer of ['species-density', 'airflow', 'zones', 'contacts', 'edge-loss'] as const) {
    await page.getByLabel('분석 레이어').selectOption(layer);
    await expect(page.locator('.render-error')).toHaveCount(0);
  }

  // Run worker-offloaded ablation study (6 physics toggles ON/OFF)
  await page.getByText('매개변수 스윕 · Ablation · 분리 지도', { exact: true }).click();
  await page.getByRole('button', { name: '물리 기작 Ablation', exact: true }).click();
  await expect(page.locator('.study-report')).toContainText('물리 기작 Ablation', {
    timeout: 90000,
  });
  await expect(page.locator('.study-report tbody tr')).toHaveCount(8);
  expect(errs).toEqual([]);
});

test('apparatus presets, 5 qualitative observations, and 10-chapter Presentation Director + package export', async ({
  page,
}) => {
  const errs = collectErrors(page);
  await openReady(page);

  // Switch between apparatus chronological profiles and inspect 5 recorded observations
  await page.getByRole('button', { name: '장치', exact: true }).click();
  for (const id of ['box-v1', 'small-plate', 'reinforced', 'ideal', 'current'] as const) {
    await page.getByLabel('장치 프로필', { exact: true }).selectOption(id);
  }
  await page.getByText('예비실험·재현 기록', { exact: true }).click();
  await expect(page.locator('.device-observations .device-observation')).toHaveCount(5);

  // Enter 10-chapter Presentation Director
  await page.locator('.export-menu summary').click();
  await page
    .locator('.export-menu')
    .getByRole('button', { name: '발표 화면', exact: true })
    .click();
  await expect(page.locator('.presentation-director-layer')).toBeVisible();
  await expect(page.locator('.chapter-code')).toHaveText('CH 01 / 10');

  // Keyboard navigation + presenter notes + Ch 06 Eulerian vs Lagrangian toggle + Ch 10 conclusion
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.chapter-code')).toHaveText('CH 02 / 10');
  await page.keyboard.press('n');
  await expect(page.getByLabel('발표자 노트')).toBeVisible();
  await page.keyboard.press('n');
  await expect(page.getByLabel('발표자 노트')).toHaveCount(0);

  // Jump to Ch 06 (Airflow Eulerian vs Lagrangian)
  await page.getByLabel('발표 챕터 선택').selectOption('5');
  await expect(page.locator('.chapter-code')).toHaveText('CH 06 / 10');
  await page.getByRole('button', { name: '오일러 (→마디)', exact: true }).click();
  await page.getByRole('button', { name: '라그랑주 (→배)', exact: true }).click();

  // Jump to Ch 09 (Observations) and Ch 10 (Limitations)
  await page.getByLabel('발표 챕터 선택').selectOption('8');
  await expect(page.locator('.pres-obs-item')).toHaveCount(5);
  await page.getByLabel('발표 챕터 선택').selectOption('9');
  await expect(page.locator('.pres-disclaimer')).toBeVisible();

  // Export offline Presentation Package (.json)
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /패키지/ }).click();
  const pkgFile = await dl;
  const pkgData = JSON.parse(await readFile((await pkgFile.path())!, 'utf8'));
  expect(pkgData.schema).toBe('chladni-presentation/1');

  // Hide HUD via 'h' and restore
  await page.keyboard.press('h');
  await expect(page.locator('.presentation-minimal-bar')).toBeVisible();
  await page.getByRole('button', { name: /UI 표시/ }).click();

  // Exit cleanly
  await page.getByRole('button', { name: '발표 종료', exact: true }).click();
  await expect(page.locator('.app-header')).toBeVisible();
  expect(errs).toEqual([]);
});

for (const vp of [
  { name: 'Full HD 1920x1080', width: 1920, height: 1080 },
  { name: 'QHD 2560x1440', width: 2560, height: 1440 },
  { name: 'Tablet 1024x768', width: 1024, height: 768 },
]) {
  test(`responsive layout verified without horizontal overflow at ${vp.name}`, async ({ page }) => {
    const errs = collectErrors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openReady(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.locator('.lab-canvas canvas')).toBeVisible();
    expect(errs).toEqual([]);
  });
}
