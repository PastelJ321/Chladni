import type {
  EvidenceMode,
  Grains,
  ParticleGroup,
  ParticleMaterialId,
  ParticlePhysicalProperties,
  ParticleVisualProperties,
  PropertyStatus,
} from '../experiment/types';
import { particleGroup } from '../experiment/config';

export interface ParticlePresetSpec {
  id: ParticleMaterialId;
  label: string;
  englishLabel: string;
  primary: boolean;
  /** True skeletal particle density (kg/m^3) */
  density: number;
  /** Bulk / poured density (kg/m^3), distinct from skeletal density */
  bulkDensity: number;
  /** Nominal equivalent volume diameter (m) */
  diameter: number;
  spread: number;
  sizeDistribution: 'uniform' | 'lognormal' | 'sieve';
  sieve: string;
  /** Kinetic friction coefficient mu_k */
  friction: number;
  /** Static friction coefficient mu_s */
  staticFriction: number;
  /** Interparticle sliding friction mu_pp */
  interparticleFriction: number;
  /** Rolling resistance coefficient mu_r */
  rollingResistance: number;
  /** Normal restitution coefficient e */
  restitution: number;
  /** Wadell sphericity psi (0.2..1) */
  sphericity: number;
  /** Major/minor axis aspect ratio */
  aspectRatio: number;
  /** Surface roughness indicator (0..1) */
  surfaceRoughness: number;
  /** Drag shape correction factor */
  shape: number;
  /** Default conditional cohesion energy (J/m^2) — unmeasured unless recorded */
  cohesionEnergy: number;
  /** Natural appearance hex color */
  color: string;
  /** Research species-identification hex color */
  speciesColor: string;
  roughness: number;
  kind: number;
  status: PropertyStatus;
  source: string;
  moistureNote: string;
}

export const PARTICLE_PRESETS: Record<ParticleMaterialId, ParticlePresetSpec> = {
  sugar: {
    id: 'sugar',
    label: '설탕',
    englishLabel: 'Granulated Sugar',
    primary: true,
    density: 1590,
    bulkDensity: 850,
    diameter: 500e-6,
    spread: 0.25,
    sizeDistribution: 'lognormal',
    sieve: '355–650',
    friction: 0.38,
    staticFriction: 0.45,
    interparticleFriction: 0.42,
    rollingResistance: 0.028,
    restitution: 0.42,
    sphericity: 0.78,
    aspectRatio: 1.35,
    surfaceRoughness: 0.36,
    shape: 1.18,
    cohesionEnergy: 0.00008,
    color: '#efeae0',
    speciesColor: '#e2a84b',
    roughness: 0.28,
    kind: 2,
    status: 'LITERATURE',
    source:
      '자당(sucrose) 결정 밀도 1590 kg/m³(문헌) · 시판 정백당 입경 355–650 µm 범위 · 마찰/반발 추정값',
    moistureNote: '습도 증가 시 결정 표면 흡습으로 점착성 상승 가능',
  },
  tea: {
    id: 'tea',
    label: '녹차분말',
    englishLabel: 'Green Tea Powder',
    primary: true,
    density: 1200,
    bulkDensity: 420,
    diameter: 85e-6,
    spread: 0.45,
    sizeDistribution: 'lognormal',
    sieve: 'custom',
    friction: 0.52,
    staticFriction: 0.62,
    interparticleFriction: 0.58,
    rollingResistance: 0.065,
    restitution: 0.16,
    sphericity: 0.56,
    aspectRatio: 2.1,
    surfaceRoughness: 0.88,
    shape: 1.65,
    cohesionEnergy: 0.00045,
    color: '#5a7341',
    speciesColor: '#52b788',
    roughness: 0.96,
    kind: 5,
    status: 'UNKNOWN',
    source:
      '실측 입경·진밀도 미확정(UNKNOWN) · 가정 탐색값(85 µm, 진밀도 1200 kg/m³, 벌크밀도 420 kg/m³)은 실측 아님',
    moistureNote: '미세 식물 섬유·플레이크 구조로 미세 응집 및 흡습 경향 높음',
  },
  sand: {
    id: 'sand',
    label: '규사',
    englishLabel: 'Silica Sand',
    primary: false,
    density: 2650,
    bulkDensity: 1520,
    diameter: 302.5e-6,
    spread: 105 / 605,
    sizeDistribution: 'sieve',
    sieve: '250–355',
    friction: 0.35,
    staticFriction: 0.42,
    interparticleFriction: 0.4,
    rollingResistance: 0.022,
    restitution: 0.52,
    sphericity: 0.82,
    aspectRatio: 1.25,
    surfaceRoughness: 0.45,
    shape: 1.2,
    cohesionEnergy: 0.00002,
    color: '#b79b6a',
    speciesColor: '#d9a45b',
    roughness: 0.92,
    kind: 0,
    status: 'LITERATURE',
    source: '석영(SiO₂) 문헌 밀도 2650 kg/m³ · 비교 실험용 · 마찰/반발 추정값',
    moistureNote: '건조 조건 기준 · 저응집성 광물 입자',
  },
  salt: {
    id: 'salt',
    label: '소금',
    englishLabel: 'Table Salt',
    primary: false,
    density: 2160,
    bulkDensity: 1200,
    diameter: 427.5e-6,
    spread: 145 / 855,
    sizeDistribution: 'sieve',
    sieve: '355–500',
    friction: 0.3,
    staticFriction: 0.36,
    interparticleFriction: 0.35,
    rollingResistance: 0.024,
    restitution: 0.46,
    sphericity: 0.81,
    aspectRatio: 1.15,
    surfaceRoughness: 0.3,
    shape: 1.05,
    cohesionEnergy: 0.00005,
    color: '#f0eadc',
    speciesColor: '#7fd1e0',
    roughness: 0.52,
    kind: 1,
    status: 'LITERATURE',
    source: 'NaCl 결정 문헌 밀도 2160 kg/m³ · 비교 실험용 · Bourrud et al.(2025) 참조 물질',
    moistureNote: '고습 환경에서 케이킹(caking) 주의',
  },
  glass: {
    id: 'glass',
    label: '유리 비즈',
    englishLabel: 'Glass Beads',
    primary: false,
    density: 2500,
    bulkDensity: 1500,
    diameter: 500e-6,
    spread: 0.1,
    sizeDistribution: 'uniform',
    sieve: '355–500',
    friction: 0.2,
    staticFriction: 0.24,
    interparticleFriction: 0.22,
    rollingResistance: 0.006,
    restitution: 0.78,
    sphericity: 0.98,
    aspectRatio: 1.02,
    surfaceRoughness: 0.06,
    shape: 1,
    cohesionEnergy: 0.00001,
    color: '#9fb8c0',
    speciesColor: '#88c5d8',
    roughness: 0.18,
    kind: 3,
    status: 'LITERATURE',
    source: '소다석회 유리 문헌 밀도 2500 kg/m³ · 구형 접촉 수치 검증 기준 물질',
    moistureNote: '건조 구형 기준 입자',
  },
  custom: {
    id: 'custom',
    label: '사용자 정의',
    englishLabel: 'Custom Granular',
    primary: false,
    density: 1500,
    bulkDensity: 750,
    diameter: 350e-6,
    spread: 0.2,
    sizeDistribution: 'uniform',
    sieve: 'custom',
    friction: 0.35,
    staticFriction: 0.42,
    interparticleFriction: 0.4,
    rollingResistance: 0.025,
    restitution: 0.4,
    sphericity: 0.85,
    aspectRatio: 1.2,
    surfaceRoughness: 0.4,
    shape: 1.1,
    cohesionEnergy: 0.00005,
    color: '#bfaaa0',
    speciesColor: '#b59ee0',
    roughness: 0.72,
    kind: 4,
    status: 'ESTIMATED',
    source: '사용자 지정 물성 · 실측 출처를 별도 기록하세요',
    moistureNote: '표면·수분 상태 미기록',
  },
};

export const PARTICLE_ORDER: ParticleMaterialId[] = [
  'sugar',
  'tea',
  'sand',
  'salt',
  'glass',
  'custom',
];

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, string> = {
  MEASURED: '실측 (MEASURED)',
  LITERATURE: '문헌 (LITERATURE)',
  ESTIMATED: '추정 (ESTIMATED)',
  ASSUMED: '가정 (ASSUMED)',
  UNKNOWN: '미측정 (UNKNOWN)',
};

export function materialId(g: Grains, slot: 0 | 1): ParticleMaterialId {
  return particleGroup(g, slot).material ?? (slot ? 'salt' : 'sand');
}

export function applyParticlePreset(
  id: ParticleMaterialId,
  options: { exploratory?: boolean } = {},
): ParticleGroup {
  const p = PARTICLE_PRESETS[id];
  const isStrictTea = id === 'tea' && !options.exploratory;
  const sizeStatus: PropertyStatus =
    id === 'tea' ? (options.exploratory ? 'ASSUMED' : 'UNKNOWN') : p.status;
  const densityStatus: PropertyStatus =
    id === 'tea' ? (options.exploratory ? 'ASSUMED' : 'UNKNOWN') : p.status;
  return {
    material: id,
    label: p.label,
    diameter: p.diameter,
    spread: p.spread,
    sizeDistribution: p.sizeDistribution,
    density: p.density,
    bulkDensity: p.bulkDensity,
    sphericity: p.sphericity,
    aspectRatio: p.aspectRatio,
    surfaceRoughness: p.surfaceRoughness,
    friction: p.friction,
    staticFriction: p.staticFriction,
    interparticleFriction: p.interparticleFriction,
    rollingResistance: p.rollingResistance,
    restitution: p.restitution,
    shape: p.shape,
    sieve: p.sieve,
    moistureNote: p.moistureNote,
    cohesion: {
      enabled: false,
      surfaceEnergy: p.cohesionEnergy,
      status: id === 'tea' ? 'ASSUMED' : 'ESTIMATED',
      reference: '미측정 대표 응집 계수 · 조건부 활성화 시에만 적용',
    },
    ...(isStrictTea ? { pending: ['diameter', 'density'] as ('diameter' | 'density')[] } : {}),
    evidence: {
      size:
        sizeStatus === 'UNKNOWN'
          ? 'unknown'
          : sizeStatus === 'ASSUMED'
            ? 'assumed'
            : sizeStatus === 'LITERATURE'
              ? 'literature'
              : 'default',
      density:
        densityStatus === 'UNKNOWN'
          ? 'unknown'
          : densityStatus === 'ASSUMED'
            ? 'assumed'
            : densityStatus === 'LITERATURE'
              ? 'literature'
              : 'default',
      reference:
        id === 'tea' && options.exploratory
          ? '가정 기반 탐색값(ASSUMED): 85 µm · 진밀도 1200 kg/m³ (벌크밀도 420 kg/m³ 구분) · 실측 전 가상 탐색용'
          : p.source,
    },
    provenance: {
      diameter: {
        status: sizeStatus,
        range:
          id === 'tea'
            ? [30e-6, 180e-6]
            : [p.diameter * (1 - p.spread), p.diameter * (1 + p.spread)],
        reference: p.source,
      },
      density: {
        status: densityStatus,
        range: id === 'tea' ? [900, 1450] : [p.density * 0.95, p.density * 1.05],
        reference: p.source,
      },
      bulkDensity: {
        status: id === 'tea' ? 'ASSUMED' : 'LITERATURE',
        reference: '벌크(부피) 밀도는 공극을 포함하며 입자 진밀도와 구분됨',
      },
      friction: { status: 'ESTIMATED', reference: '판·입자 마찰 실측 보정 필요' },
      restitution: { status: 'ESTIMATED', reference: '낙하 반발 실측 보정 필요' },
      rollingResistance: { status: 'ESTIMATED', reference: '비구형 입자 구름 저항 근사' },
      sphericity: { status: 'ESTIMATED', reference: '현미경 형상 계측 전 대표값' },
      cohesion: { status: 'ASSUMED', reference: '습도·표면 에너지 미측정' },
    },
  };
}

/** Toggle strict research mode vs assumption exploration mode on a Grains object */
export function applyEvidenceMode(g: Grains, mode: EvidenceMode): Grains {
  const next: Grains = structuredClone(g);
  next.evidenceMode = mode;
  const slots: [0, 1] = [0, 1];
  const groupA = { ...particleGroup(next, 0) };
  const groupB = { ...particleGroup(next, 1) };
  const pair: [ParticleGroup, ParticleGroup] = [groupA, groupB];
  for (const s of slots) {
    const grp = pair[s];
    if (grp.material !== 'tea') continue;
    const sizeMeasured =
      grp.evidence?.size === 'measured' || grp.provenance?.diameter?.status === 'MEASURED';
    const densityMeasured =
      grp.evidence?.density === 'measured' || grp.provenance?.density?.status === 'MEASURED';
    if (mode === 'strict') {
      const pending: ('diameter' | 'density')[] = [];
      if (!sizeMeasured) pending.push('diameter');
      if (!densityMeasured) pending.push('density');
      grp.pending = pending;
      if (!sizeMeasured && grp.provenance?.diameter) grp.provenance.diameter.status = 'UNKNOWN';
      if (!densityMeasured && grp.provenance?.density) grp.provenance.density.status = 'UNKNOWN';
      if (grp.evidence) {
        if (!sizeMeasured) grp.evidence.size = 'unknown';
        if (!densityMeasured) grp.evidence.density = 'unknown';
      }
    } else {
      grp.pending = [];
      if (!sizeMeasured) {
        if (grp.provenance?.diameter) grp.provenance.diameter.status = 'ASSUMED';
        if (grp.evidence) grp.evidence.size = 'assumed';
      }
      if (!densityMeasured) {
        if (grp.provenance?.density) grp.provenance.density.status = 'ASSUMED';
        if (grp.evidence) grp.evidence.density = 'assumed';
      }
    }
  }
  next.species = pair;
  next.groups = { sand: pair[0], salt: pair[1] };
  return next;
}

export interface ExperimentMixturePreset {
  id: string;
  label: string;
  description: string;
  kind: Grains['kind'];
  evidenceMode: EvidenceMode;
  speciesA: ParticleMaterialId;
  speciesB: ParticleMaterialId;
  ratio: number;
  ratioBasis: 'count' | 'mass';
}

export const EXPERIMENT_MIXTURE_PRESETS: ExperimentMixturePreset[] = [
  {
    id: 'sugar-tea-exploratory',
    label: '설탕 + 녹차분말 (가정 탐색)',
    description: '연구 주제 혼합물 · 녹차분말은 명시적 ASSUMED 가정값 사용',
    kind: 'mixture',
    evidenceMode: 'exploratory',
    speciesA: 'sugar',
    speciesB: 'tea',
    ratio: 0.5,
    ratioBasis: 'count',
  },
  {
    id: 'sugar-tea-strict',
    label: '설탕 + 녹차분말 (실제 연구·엄격)',
    description: '미측정 녹차 물성을 UNKNOWN으로 표시 · 실측값 입력 후 계산',
    kind: 'mixture',
    evidenceMode: 'strict',
    speciesA: 'sugar',
    speciesB: 'tea',
    ratio: 0.5,
    ratioBasis: 'count',
  },
  {
    id: 'sugar-only',
    label: '설탕 단독 (예비실험 비교)',
    description: '100/220/250 Hz 예비실험 기록 비교용 설탕 단독 조건',
    kind: 'sand',
    evidenceMode: 'strict',
    speciesA: 'sugar',
    speciesB: 'tea',
    ratio: 0.5,
    ratioBasis: 'count',
  },
  {
    id: 'tea-only-exploratory',
    label: '녹차분말 단독 (가정 탐색)',
    description: '역 클라드니 공기 유동 민감도 탐색용 녹차 단독 조건(ASSUMED)',
    kind: 'salt',
    evidenceMode: 'exploratory',
    speciesA: 'sugar',
    speciesB: 'tea',
    ratio: 0.5,
    ratioBasis: 'count',
  },
  {
    id: 'sand-salt-reference',
    label: '규사 + 소금 (비교 기준)',
    description: '기존 v0.4 비교 실험 및 고밀도 광물·결정 비교 조건',
    kind: 'mixture',
    evidenceMode: 'strict',
    speciesA: 'sand',
    speciesB: 'salt',
    ratio: 0.5,
    ratioBasis: 'count',
  },
  {
    id: 'glass-beads-validation',
    label: '유리 비즈 (구형 수치 검증)',
    description: '구형도 0.98 저마찰 구형 입자 · 구름/충돌 검증용',
    kind: 'sand',
    evidenceMode: 'strict',
    speciesA: 'glass',
    speciesB: 'salt',
    ratio: 0.5,
    ratioBasis: 'count',
  },
];

export function physicalProperties(
  g: Grains,
  slot: 0 | 1,
  diameterMeters: number,
): ParticlePhysicalProperties {
  const p = particleGroup(g, slot);
  return {
    diameterMeters,
    density: p.density,
    bulkDensity: p.bulkDensity,
    shape: p.shape,
    sphericity: p.sphericity,
    aspectRatio: p.aspectRatio,
    friction: p.friction,
    staticFriction: p.staticFriction,
    rollingResistance: p.rollingResistance,
    restitution: p.restitution,
    species: materialId(g, slot),
  };
}

export const DEFAULT_PARTICLE_VISUAL: ParticleVisualProperties = {
  mode: 'observe',
  apparentSize: 1,
  minimumPixelDiameter: 1.8,
  displayMagnification: 2.5,
  count: 0,
  LOD: 'auto',
  shadingMode: 'material',
  visualPreset: 'natural',
};

/** Sample a single particle's equivalent volume diameter from the species PSD. */
export function sampleParticleDiameter(group: ParticleGroup, u1: number, u2: number): number {
  const dist = group.sizeDistribution ?? 'uniform';
  if (dist === 'histogram' && group.histogram && group.histogram.length > 0) {
    let total = 0;
    for (const b of group.histogram) total += Math.max(0, b.weight);
    if (total > 0) {
      let acc = 0;
      const target = u1 * total;
      for (const b of group.histogram) {
        acc += Math.max(0, b.weight);
        if (target <= acc) {
          return Math.max(1e-6, b.min + u2 * Math.max(0, b.max - b.min));
        }
      }
      const last = group.histogram[group.histogram.length - 1];
      return Math.max(1e-6, (last.min + last.max) * 0.5);
    }
  }
  if (dist === 'lognormal' && group.spread > 0) {
    // Box-Muller normal sample clipped to [-2.6, 2.6] sigma so extreme outliers stay physical.
    const z = Math.max(
      -2.6,
      Math.min(2.6, Math.sqrt(-2 * Math.log(Math.max(1e-12, u1))) * Math.cos(2 * Math.PI * u2)),
    );
    const sigma = Math.sqrt(Math.log(1 + (group.spread * 0.65) ** 2));
    const mu = Math.log(group.diameter) - 0.5 * sigma * sigma;
    return Math.max(2e-6, Math.min(0.004, Math.exp(mu + sigma * z)));
  }
  // Uniform or sieve-bounded uniform distribution
  return Math.max(1e-6, group.diameter * (1 + group.spread * (2 * u1 - 1)));
}

/** E[d³] for a species' configured size distribution. */
export function expectedDiameterCubed(p: ParticleGroup): number {
  const dist = p.sizeDistribution ?? 'uniform';
  if (dist === 'histogram' && p.histogram && p.histogram.length > 0) {
    let wSum = 0,
      d3Sum = 0;
    for (const b of p.histogram) {
      const w = Math.max(0, b.weight);
      if (w <= 0) continue;
      // Exact E[d^3] on uniform [a,b] = (b^4 - a^4) / (4(b - a)) = (a+b)(a^2+b^2)/4
      const e3 = ((b.min + b.max) * (b.min * b.min + b.max * b.max)) / 4;
      wSum += w;
      d3Sum += w * e3;
    }
    if (wSum > 0) return d3Sum / wSum;
  }
  if (dist === 'lognormal' && p.spread > 0) {
    const sigma2 = Math.log(1 + (p.spread * 0.65) ** 2);
    return p.diameter ** 3 * Math.exp(3 * sigma2);
  }
  return p.diameter ** 3 * (1 + p.spread ** 2);
}

/** E[m] for the configured species/mixture; ratio is converted consistently via numberRatio. */
export function expectedMass(g: Grains) {
  if (pendingParticles(g)) return NaN;
  const mean = (slot: 0 | 1) => {
    const p = particleGroup(g, slot);
    return ((p.density * Math.PI) / 6) * expectedDiameterCubed(p);
  };
  const ratio = numberRatio(g);
  return g.kind === 'mixture'
    ? mean(0) * (1 - ratio) + mean(1) * ratio
    : mean(g.kind === 'salt' ? 1 : 0);
}

export function pendingParticles(g: Grains) {
  return (g.kind === 'salt' ? [1] : g.kind === 'sand' ? [0] : [0, 1]).some(
    (s) => (particleGroup(g, s as 0 | 1).pending?.length ?? 0) > 0,
  );
}

export function hasAssumedParticleProperties(g: Grains): boolean {
  return (g.kind === 'salt' ? [1] : g.kind === 'sand' ? [0] : [0, 1]).some((s) => {
    const grp = particleGroup(g, s as 0 | 1);
    return (
      grp.evidence?.size === 'assumed' ||
      grp.evidence?.density === 'assumed' ||
      grp.provenance?.diameter?.status === 'ASSUMED' ||
      grp.provenance?.density?.status === 'ASSUMED'
    );
  });
}

export function numberRatio(g: Grains) {
  if (g.ratioBasis !== 'mass') return g.ratio;
  const mass = (s: 0 | 1) => {
    const p = particleGroup(g, s);
    return p.density * expectedDiameterCubed(p);
  };
  const a = mass(0),
    b = mass(1),
    den = g.ratio * a + (1 - g.ratio) * b;
  return den > 0 ? (g.ratio * a) / den : 0;
}

export function estimateCount(g: Grains, massKg: number) {
  return Math.round(massKg / expectedMass(g));
}

export interface SavedParticleProfile {
  id: string;
  name: string;
  created: string;
  group: ParticleGroup;
}

const PROFILE_STORAGE_KEY = 'chladni-saved-particle-profiles-v1';

export function loadSavedParticleProfiles(): SavedParticleProfile[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveParticleProfile(name: string, group: ParticleGroup): SavedParticleProfile[] {
  const list = loadSavedParticleProfiles();
  const entry: SavedParticleProfile = {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now()}`,
    name: name.trim() || group.label || '저장 입자 프로필',
    created: new Date().toISOString().slice(0, 10),
    group: structuredClone(group),
  };
  const next = [entry, ...list].slice(0, 16);
  try {
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Storage quota or unavailable in headless tests */
  }
  return next;
}

export function deleteParticleProfile(id: string): SavedParticleProfile[] {
  const next = loadSavedParticleProfiles().filter((p) => p.id !== id);
  try {
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}
