import type { Config, ModalResult, Run } from '../experiment/types';
import {
  cloneConfig,
  DEFAULT_MULTIPHYSICS,
  setSpeciesGroup,
  particleGroup,
} from '../experiment/config';
import { APPARATUS_SENSITIVITY_SCENARIOS } from '../experiment/device';
import { solvePlate } from '../solver/modal';
import { fieldAtRun, simulateParticles } from './particles';
import { researchMetrics, type AnalysisOptions } from '../analysis/metrics';

export type ParametricStudyKind =
  'frequency' | 'amplitude' | 'size-b' | 'seeds' | 'ablation' | 'apparatus' | 'separation-map';

export interface StudyCaseResult {
  id: string;
  label: string;
  parameterValue?: number;
  parameterUnit?: string;
  rowValue?: number;
  colValue?: number;
  maxGamma: number;
  speciesDistance: number | null;
  speciesDistanceChange: number | null;
  nodeFracA: number | null;
  nodeFracB: number | null;
  antinodeFracA: number | null;
  antinodeFracB: number | null;
  nodePurityA: number | null;
  antinodePurityB: number | null;
  nodeRecoveryA: number | null;
  antinodeRecoveryB: number | null;
  lossFraction: number;
  elapsedMs: number;
  dataOrigin: Run['dataOrigin'];
}

export interface ParametricStudyReport {
  kind: ParametricStudyKind;
  title: string;
  created: string;
  model: string;
  particleCount: number;
  durationS: number;
  rows?: number[];
  cols?: number[];
  rowLabel?: string;
  colLabel?: string;
  cases: StudyCaseResult[];
  summary?: {
    meanTV: number | null;
    sdTV: number | null;
    meanLoss: number;
    n: number;
  };
}

function summarizeRun(
  id: string,
  label: string,
  run: Run,
  analysisOptions?: Partial<AnalysisOptions>,
  meta: Partial<StudyCaseResult> = {},
): StudyCaseResult {
  const t = run.config.drive.duration;
  const m = researchMetrics(run, t, fieldAtRun(run, t), analysisOptions);
  return {
    id,
    label,
    maxGamma: run.motion?.maxGamma ?? 0,
    speciesDistance: m.speciesDistance,
    speciesDistanceChange: m.speciesDistanceChange,
    nodeFracA: m.groups[0].nodeFraction,
    nodeFracB: m.groups[1].nodeFraction,
    antinodeFracA: m.groups[0].antinodeFraction,
    antinodeFracB: m.groups[1].antinodeFraction,
    nodePurityA: m.zones.node.species[0].purity,
    antinodePurityB: m.zones.antinode.species[1].purity,
    nodeRecoveryA: m.zones.node.species[0].recovery,
    antinodeRecoveryB: m.zones.antinode.species[1].recovery,
    lossFraction: m.lossFraction,
    elapsedMs: run.elapsedMs,
    dataOrigin: run.dataOrigin ?? 'PARTICLE_SIMULATION',
    ...meta,
  };
}

export function runParametricStudy(
  baseConfig: Config,
  modal: ModalResult,
  kind: ParametricStudyKind,
  analysisOptions: Partial<AnalysisOptions> = {},
  onProgress: (v: number, label: string) => void = () => {},
): ParametricStudyReport {
  const created = new Date().toISOString();
  const base = cloneConfig(baseConfig);
  // Keep study budget bounded & fast while using the actual selected engine
  if (base.grains.model === 'multiphysics') {
    base.grains.count = Math.min(base.grains.count, 320);
    base.drive.duration = Math.min(base.drive.duration, 1.5);
  } else if (base.grains.model === 'contact') {
    base.grains.count = Math.min(base.grains.count, 300);
    base.drive.duration = Math.min(base.drive.duration, 1.5);
  } else {
    base.grains.count = Math.min(base.grains.count, 3000);
    base.drive.duration = Math.min(base.drive.duration, 4);
  }

  const cases: StudyCaseResult[] = [];
  let title = '';
  let rows: number[] | undefined;
  let cols: number[] | undefined;
  let rowLabel: string | undefined;
  let colLabel: string | undefined;

  if (kind === 'frequency') {
    title = '구동 주파수 스윕 분리 분석';
    const freqs = modal.frequencies
      .filter((f) => f >= base.drive.start && f <= base.drive.end)
      .slice(0, 6);
    const list = freqs.length >= 3 ? freqs : [100, 180, 220, 250, 320, 450];
    list.forEach((f, idx) => {
      onProgress(idx / list.length, `주파수 ${f.toFixed(1)} Hz 계산`);
      const cfg = cloneConfig(base);
      cfg.drive.frequency = f;
      cfg.drive.signal = 'sine';
      const run = simulateParticles(cfg, modal);
      cases.push(
        summarizeRun(`f-${idx}`, `${f.toFixed(1)} Hz`, run, analysisOptions, {
          parameterValue: f,
          parameterUnit: 'Hz',
        }),
      );
    });
  } else if (kind === 'amplitude') {
    title = '구동 진폭 스윕 (Γ 전이 탐색)';
    const ampsUm = [0.5, 1, 2, 4, 8, 14];
    ampsUm.forEach((um, idx) => {
      onProgress(idx / ampsUm.length, `진폭 ${um} µm 계산`);
      const cfg = cloneConfig(base);
      cfg.drive.displacement = um * 1e-6;
      const run = simulateParticles(cfg, modal);
      cases.push(
        summarizeRun(`a-${idx}`, `${um} µm`, run, analysisOptions, {
          parameterValue: um,
          parameterUnit: 'µm',
        }),
      );
    });
  } else if (kind === 'size-b') {
    title = '둘째 입자 입경 스윕 (St 변화 탐색)';
    const sizesUm = [40, 75, 120, 200, 350, 500];
    sizesUm.forEach((um, idx) => {
      onProgress(idx / sizesUm.length, `입경 ${um} µm 계산`);
      const cfg = cloneConfig(base);
      const grp = { ...particleGroup(cfg.grains, 1), diameter: um * 1e-6, pending: [] };
      setSpeciesGroup(cfg.grains, 1, grp);
      const run = simulateParticles(cfg, modal);
      cases.push(
        summarizeRun(`d-${idx}`, `${um} µm`, run, analysisOptions, {
          parameterValue: um,
          parameterUnit: 'µm',
        }),
      );
    });
  } else if (kind === 'seeds') {
    title = '독립 난수 시드 반복성 검증 (n=5)';
    for (let k = 0; k < 5; k++) {
      onProgress(k / 5, `반복 시드 ${k + 1}/5 계산`);
      const cfg = cloneConfig(base);
      cfg.grains.seed = base.grains.seed + k * 7919;
      const run = simulateParticles(cfg, modal);
      cases.push(
        summarizeRun(`s-${k}`, `시드 #${k + 1} (${cfg.grains.seed})`, run, analysisOptions, {
          parameterValue: cfg.grains.seed,
          parameterUnit: 'seed',
        }),
      );
    }
  } else if (kind === 'ablation') {
    title = '물리 기작 Ablation Study (기능별 기여도)';
    const mpBase = cloneConfig(base);
    mpBase.grains.model = 'multiphysics';
    mpBase.grains.count = Math.min(mpBase.grains.count, 240);
    mpBase.drive.duration = Math.min(mpBase.drive.duration, 1.2);
    mpBase.grains.multiphysics = { ...DEFAULT_MULTIPHYSICS, ...(mpBase.grains.multiphysics ?? {}) };

    const variants: { id: string; label: string; mutate: (c: Config) => void }[] = [
      { id: 'full', label: '전체 다중물리 (기준)', mutate: () => {} },
      {
        id: 'no-airflow',
        label: '공기 유동 OFF (진공)',
        mutate: (c) => {
          c.grains.multiphysics!.airflow = false;
          c.grains.multiphysics!.fluidModel = 'none';
        },
      },
      {
        id: 'still-air',
        label: '정지 공기 항력만 (유동장 OFF)',
        mutate: (c) => {
          c.grains.multiphysics!.airflow = true;
          c.grains.multiphysics!.fluidModel = 'stokes-still';
        },
      },
      {
        id: 'no-dem',
        label: '입자 간 DEM 충돌 OFF',
        mutate: (c) => {
          c.grains.multiphysics!.particleCollisions = false;
        },
      },
      {
        id: 'no-rolling',
        label: '구름 저항 OFF',
        mutate: (c) => {
          c.grains.multiphysics!.rollingResistance = false;
        },
      },
      {
        id: 'with-cohesion',
        label: '조건부 분말 응집 ON (가정값)',
        mutate: (c) => {
          c.grains.multiphysics!.cohesion = true;
          for (const slot of [0, 1] as const) {
            const g = { ...particleGroup(c.grains, slot) };
            if (g.cohesion) g.cohesion = { ...g.cohesion, enabled: true };
            setSpeciesGroup(c.grains, slot, g);
          }
        },
      },
      {
        id: 'tilted-1deg',
        label: '장치 기울기 +1.0° 적용',
        mutate: (c) => {
          c.plate.tiltX = 1.0;
          c.grains.multiphysics!.applyTilt = true;
        },
      },
      {
        id: 'reflective-edge',
        label: '반사 경계 (이탈 OFF)',
        mutate: (c) => {
          c.grains.multiphysics!.edgeBoundary = 'reflective';
        },
      },
    ];

    variants.forEach((v, idx) => {
      onProgress(idx / variants.length, `Ablation: ${v.label}`);
      const cfg = cloneConfig(mpBase);
      v.mutate(cfg);
      const run = simulateParticles(cfg, modal);
      cases.push(summarizeRun(v.id, v.label, run, analysisOptions));
    });
  } else if (kind === 'apparatus') {
    title = '장치 조건 민감도 비교 (기울기·편심·연결 강성)';
    const scenarios = APPARATUS_SENSITIVITY_SCENARIOS;
    scenarios.forEach((sc, idx) => {
      onProgress(idx / scenarios.length, `장치 비교: ${sc.label}`);
      const cfg = sc.apply(cloneConfig(base));
      const localModal =
        cfg.plate.connection ||
        cfg.plate.supportX !== modal.plate.supportX ||
        cfg.plate.supportY !== modal.plate.supportY
          ? solvePlate(cfg.plate)
          : modal;
      const run = simulateParticles(cfg, localModal);
      cases.push(summarizeRun(sc.id, sc.label, run, analysisOptions));
    });
  } else if (kind === 'separation-map') {
    title = '주파수 × 진폭 분리 가능성 지도';
    const freqs = modal.frequencies
      .filter((f) => f >= base.drive.start && f <= base.drive.end)
      .slice(0, 4);
    cols = freqs.length >= 2 ? freqs : [120, 220, 250, 380];
    rows = [1, 3, 7]; // displacement amplitude in um
    colLabel = '주파수 (Hz)';
    rowLabel = '구동 진폭 (µm)';
    const total = rows.length * cols.length;
    let done = 0;
    for (const um of rows) {
      for (const f of cols) {
        onProgress(done / total, `지도 ${f.toFixed(0)} Hz · ${um} µm`);
        const cfg = cloneConfig(base);
        cfg.drive.frequency = f;
        cfg.drive.displacement = um * 1e-6;
        const run = simulateParticles(cfg, modal);
        cases.push(
          summarizeRun(
            `map-${um}-${f.toFixed(1)}`,
            `${f.toFixed(0)} Hz · ${um} µm`,
            run,
            analysisOptions,
            {
              rowValue: um,
              colValue: f,
            },
          ),
        );
        done++;
      }
    }
  }

  onProgress(1, '연구 스윕 완료');

  const tvs = cases.flatMap((c) => (c.speciesDistance != null ? [c.speciesDistance] : []));
  const meanTV = tvs.length ? tvs.reduce((a, b) => a + b, 0) / tvs.length : null;
  const sdTV =
    tvs.length > 1 && meanTV != null
      ? Math.sqrt(tvs.reduce((s, x) => s + (x - meanTV) ** 2, 0) / (tvs.length - 1))
      : null;
  const meanLoss = cases.length ? cases.reduce((s, c) => s + c.lossFraction, 0) / cases.length : 0;

  return {
    kind,
    title,
    created,
    model: base.grains.model ?? 'drift',
    particleCount: base.grains.count,
    durationS: base.drive.duration,
    rows,
    cols,
    rowLabel,
    colLabel,
    cases,
    summary: { meanTV, sdTV, meanLoss, n: cases.length },
  };
}
