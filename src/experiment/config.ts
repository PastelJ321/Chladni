import type { Config, Grains, MultiphysicsOptions, ParticleGroup, ViewSettings } from './types';
import { createDeviceProfile, validateDeviceProfile } from './device';

export const MATERIALS = {
  aluminum: { label: '알루미늄', young: 69e9, density: 2700, poisson: 0.33 },
  steel: { label: '강철', young: 200e9, density: 7850, poisson: 0.3 },
  brass: { label: '황동', young: 100e9, density: 8500, poisson: 0.34 },
};

export const DEFAULT_MULTIPHYSICS: MultiphysicsOptions = {
  airflow: true,
  fluidModel: 'reduced-streaming',
  particleCollisions: true,
  rollingResistance: true,
  cohesion: false,
  applyTilt: true,
  nonSphericalScatter: true,
  edgeBoundary: 'open',
  rimHeight: 0.004,
  directFemEval: false,
  periodSamples: 32,
  airflowView: 'lagrangian',
};

export const DEFAULT_CONFIG: Config = {
  device: createDeviceProfile('current'),
  plate: {
    width: 0.3,
    height: 0.3,
    thickness: 0.002,
    density: 2700,
    young: 69e9,
    poisson: 0.33,
    damping: 0.015,
    boundary: 'center',
    supportX: 0.5,
    supportY: 0.5,
    mesh: 6,
    material: 'aluminum',
  },
  drive: {
    kind: 'base',
    frequency: 300,
    start: 40,
    end: 1600,
    samples: 321,
    force: 0.1,
    displacement: 2e-6,
    x: 0.64,
    y: 0.51,
    duration: 8,
    signal: 'sine',
  },
  grains: {
    kind: 'mixture',
    evidenceMode: 'exploratory',
    computeMode: 'explore',
    groups: {
      sand: {
        material: 'sugar',
        label: '설탕',
        diameter: 500e-6,
        spread: 0.25,
        sizeDistribution: 'lognormal',
        density: 1590,
        bulkDensity: 850,
        sphericity: 0.78,
        aspectRatio: 1.35,
        surfaceRoughness: 0.36,
        friction: 0.38,
        staticFriction: 0.45,
        interparticleFriction: 0.42,
        rollingResistance: 0.028,
        restitution: 0.42,
        shape: 1.18,
        sieve: '355–650',
        moistureNote: '습도 증가 시 결정 표면 흡습으로 점착성 상승 가능',
        cohesion: {
          enabled: false,
          surfaceEnergy: 0.00008,
          status: 'ESTIMATED',
          reference: '미측정 대표 응집 계수 · 조건부 활성화 시에만 적용',
        },
        evidence: {
          size: 'literature',
          density: 'literature',
          reference: '자당(sucrose) 결정 문헌 밀도 1590 kg/m³ · 시판 정백당 355–650 µm 범위',
        },
        provenance: {
          diameter: {
            status: 'LITERATURE',
            range: [355e-6, 650e-6],
            reference: '시판 정백당 입경 범위 (문헌)',
          },
          density: {
            status: 'LITERATURE',
            range: [1580, 1600],
            reference: '자당 결정 진밀도 1590 kg/m³ (문헌)',
          },
          bulkDensity: {
            status: 'LITERATURE',
            reference: '벌크 밀도 ~850 kg/m³ (공극 포함, 진밀도와 구분)',
          },
          friction: { status: 'ESTIMATED', reference: '알루미늄판-설탕 마찰 추정값' },
          restitution: { status: 'ESTIMATED', reference: '설탕 결정 반발계수 추정값' },
          rollingResistance: { status: 'ESTIMATED', reference: '각진 결정 구름 저항 추정값' },
          sphericity: { status: 'ESTIMATED', reference: '단사정계 결정 구형도 근사' },
          cohesion: { status: 'ESTIMATED', reference: '건조 조건 미측정' },
        },
      },
      salt: {
        material: 'tea',
        label: '녹차분말',
        diameter: 85e-6,
        spread: 0.45,
        sizeDistribution: 'lognormal',
        density: 1200,
        bulkDensity: 420,
        sphericity: 0.56,
        aspectRatio: 2.1,
        surfaceRoughness: 0.88,
        friction: 0.52,
        staticFriction: 0.62,
        interparticleFriction: 0.58,
        rollingResistance: 0.065,
        restitution: 0.16,
        shape: 1.65,
        sieve: 'custom',
        moistureNote: '미세 식물 섬유·플레이크 구조로 미세 응집 및 흡습 경향 높음',
        cohesion: {
          enabled: false,
          surfaceEnergy: 0.00045,
          status: 'ASSUMED',
          reference: '미측정 가정 응집 계수 · 조건부 활성화 시에만 적용',
        },
        evidence: {
          size: 'assumed',
          density: 'assumed',
          reference:
            '가정 기반 탐색값(ASSUMED): 85 µm · 진밀도 1200 kg/m³ (벌크밀도 420 kg/m³ 구분) · 실측 미확정',
        },
        provenance: {
          diameter: {
            status: 'ASSUMED',
            range: [30e-6, 180e-6],
            reference: '실측 미확정 · 가정 탐색값 (실제 연구 모드에서 실측 필요)',
          },
          density: {
            status: 'ASSUMED',
            range: [900, 1450],
            reference: '실측 미확정 · 식물 세포벽 진밀도 가정 범위 (벌크밀도 아님)',
          },
          bulkDensity: {
            status: 'ASSUMED',
            reference: '벌크(부피) 밀도 가정값 ~420 kg/m³ (입자 진밀도와 구분)',
          },
          friction: { status: 'ASSUMED', reference: '미세 분말 마찰 가정값' },
          restitution: { status: 'ASSUMED', reference: '저반발 유기 분말 가정값' },
          rollingResistance: {
            status: 'ASSUMED',
            reference: '섬유·플레이크 비구형 구름 저항 가정값',
          },
          sphericity: { status: 'ASSUMED', reference: '비구형 분말 형상 가정값' },
          cohesion: { status: 'ASSUMED', reference: '분말 응집력 미측정' },
        },
      },
    },
    diameter: 0.0005,
    spread: 0.25,
    density: 1590,
    saltDensity: 1200,
    shape: 1.18,
    friction: 0.38,
    count: 20000,
    seed: 240519,
    ratio: 0.5,
    distribution: 'uniform',
    spots: [],
    transport: 8,
    multiphysics: structuredClone(DEFAULT_MULTIPHYSICS),
  },
};

export const DEFAULT_VIEW: ViewSettings = {
  layer: 'material',
  camera: 'hero',
  structure: 'assembled',
  sectionAxis: 'z',
  sectionPosition: 0,
  explosion: 1,
  assembly: 1,
  gain: 200,
  mode: 0,
  showMode: false,
  particles: true,
  selected: null,
  quality: 'standard',
  phase: 0,
  airflowView: 'lagrangian',
  particleVisual: {
    mode: 'observe',
    apparentSize: 1,
    minimumPixelDiameter: 1.8,
    displayMagnification: 2.5,
    count: 0,
    LOD: 'auto',
    shadingMode: 'material',
    visualPreset: 'natural',
  },
};

export const cloneConfig = (c: Config): Config => JSON.parse(JSON.stringify(c));

export const configKey = (c: Config) => {
  if (!c.device) return JSON.stringify(c); // archived v0.2–v0.4 keys stay byte-compatible
  const plate = { ...c.plate },
    grains = structuredClone(c.grains);
  if (plate.connection) {
    plate.connection = { ...plate.connection };
    delete plate.connection.ranges;
    plate.connection.reference = '';
    plate.connection.status = 'estimated';
  }
  const stripMeta = (group: ParticleGroup) => {
    delete group.evidence;
    delete group.provenance;
    delete group.moistureNote;
    if (group.cohesion) {
      group.cohesion = {
        enabled: group.cohesion.enabled,
        surfaceEnergy: group.cohesion.surfaceEnergy,
        status: 'ESTIMATED',
      };
    }
  };
  if (grains.groups) for (const group of Object.values(grains.groups)) stripMeta(group);
  if (grains.species) for (const group of grains.species) stripMeta(group);
  return JSON.stringify({ plate, drive: c.drive, grains });
};

// Only stiffness/mass/constraint/modeCount inputs affect the eigensystem. Damping and tilt belong outside modal solve.
export const plateKey = (p: Config['plate']) => {
  const key: unknown[] = [
    p.width,
    p.height,
    p.thickness,
    p.young,
    p.density,
    p.poisson,
    p.mesh,
    p.boundary,
    p.boundary === 'center' ? Math.round(p.supportX * p.mesh) : 0,
    p.boundary === 'center' ? Math.round(p.supportY * p.mesh) : 0,
  ];
  if (p.modeCount !== undefined && p.modeCount !== 24) key.push(['modes', p.modeCount]);
  if (p.connection?.enabled) {
    const q = p.connection;
    key.push([
      'compliant-patch',
      p.supportX,
      p.supportY,
      q.kz,
      q.krx,
      q.kry,
      q.mass,
      q.width,
      q.height,
    ]);
  }
  return JSON.stringify(key);
};

export const legacyPlateKey = (p: Config['plate']) => JSON.stringify(p);

export const responseKey = (c: Config, frequency = c.drive.frequency) =>
  JSON.stringify([
    plateKey(c.plate),
    c.plate.damping,
    c.drive.kind,
    c.drive.kind === 'base' ? c.drive.displacement : c.drive.force,
    c.drive.kind === 'force' ? [c.drive.x, c.drive.y] : null,
    frequency,
    ...(c.plate.fieldResolution !== undefined && c.plate.fieldResolution !== 41
      ? [['fieldRes', c.plate.fieldResolution]]
      : []),
    ...(c.drive.speakerModel && c.drive.speakerModel !== 'prescribed'
      ? [['speakerModel', c.drive.speakerModel]]
      : []),
    ...(c.plate.connection?.enabled
      ? [[c.plate.connection.cz, c.plate.connection.crx, c.plate.connection.cry]]
      : []),
  ]);

export const sweepKey = (c: Config) =>
  JSON.stringify([
    responseKey(c, 0),
    c.drive.start,
    c.drive.end,
    c.drive.samples,
    ...(c.drive.adaptiveSweep ? ['adaptive'] : []),
  ]);

export function validateConfig(c: Config) {
  if (c.device) validateDeviceProfile(c.device);
  if (c.deviceLibrary) {
    if (!Array.isArray(c.deviceLibrary) || c.deviceLibrary.length > 10)
      throw Error('장치 프로필은 최대 10개입니다.');
    c.deviceLibrary.forEach(validateDeviceProfile);
  }
  const p = c?.plate,
    d = c?.drive,
    g = c?.grains;
  if (!p || !d || !g) throw Error('실험 조건이 누락되었습니다.');
  const within = (v: number, a: number, b: number) => Number.isFinite(v) && v >= a && v <= b;
  if (
    !within(p.width, 0.08, 0.6) ||
    !within(p.height, 0.08, 0.6) ||
    !within(p.thickness, 0.0004, 0.006) ||
    p.thickness / Math.min(p.width, p.height) > 0.04
  )
    throw Error('얇은 판 범위를 벗어났습니다. 두께/짧은 변 ≤ 0.04를 사용하세요.');
  if (
    !within(p.young, 1e9, 300e9) ||
    !within(p.density, 500, 20000) ||
    !within(p.poisson, 0.05, 0.45) ||
    !within(p.damping, 0.001, 0.2) ||
    ![4, 6, 8].includes(p.mesh) ||
    !['center', 'simply-supported', 'clamped', 'cantilever'].includes(p.boundary) ||
    (p.modeCount !== undefined &&
      (!Number.isInteger(p.modeCount) || !within(p.modeCount, 6, 48))) ||
    (p.fieldResolution !== undefined &&
      (!Number.isInteger(p.fieldResolution) || !within(p.fieldResolution, 15, 81))) ||
    (p.tiltX !== undefined && !within(p.tiltX, -30, 30)) ||
    (p.tiltY !== undefined && !within(p.tiltY, -30, 30))
  )
    throw Error('판 물성 또는 메시 조건이 올바르지 않습니다.');
  const connection = p.connection;
  if (connection) {
    if (
      connection.enabled !== true ||
      p.boundary !== 'center' ||
      !within(connection.kz, 1, 1e10) ||
      !within(connection.krx, 1e-5, 1e7) ||
      !within(connection.kry, 1e-5, 1e7) ||
      !within(connection.cz, 0, 1e6) ||
      !within(connection.crx, 0, 1e5) ||
      !within(connection.cry, 0, 1e5) ||
      !within(connection.mass, 0, 5) ||
      !within(connection.width, 0.001, p.width) ||
      !within(connection.height, 0.001, p.height) ||
      !['estimated', 'measured', 'calibrated'].includes(connection.status) ||
      typeof connection.reference !== 'string' ||
      p.supportX * p.width < connection.width / 2 ||
      (1 - p.supportX) * p.width < connection.width / 2 ||
      p.supportY * p.height < connection.height / 2 ||
      (1 - p.supportY) * p.height < connection.height / 2
    )
      throw Error('연결부 강성·감쇠·접촉 영역을 확인하세요. 접촉 영역은 판 안에 있어야 합니다.');
    if (
      connection.ranges &&
      Object.entries(connection.ranges).some(
        ([key, range]) =>
          !['kz', 'krx', 'kry', 'cz', 'mass'].includes(key) ||
          !Array.isArray(range) ||
          range.length !== 2 ||
          !range.every(Number.isFinite) ||
          range[0] < 0 ||
          range[1] < range[0],
      )
    )
      throw Error('연결부 추정 범위를 확인하세요.');
  }
  if (
    ![p.supportX, p.supportY, d.x, d.y].every((v) => within(v, 0, 1)) ||
    !within(d.frequency, 1, 5000) ||
    !within(d.start, 1, 4999) ||
    !within(d.end, d.start + 1, 5000) ||
    !within(d.samples, 40, 600) ||
    !Number.isInteger(d.samples) ||
    !within(d.force, 0, 5) ||
    !within(d.displacement, 0, 200e-6) ||
    !within(d.duration, 0.2, 30) ||
    !['base', 'force'].includes(d.kind) ||
    !['sine', 'sweep'].includes(d.signal)
  )
    throw Error('구동 조건을 확인하세요.');

  const validateGroup = (group: ParticleGroup | undefined) => {
    if (
      !group ||
      !within(group.diameter, 1e-6, 0.003) ||
      !within(group.spread, 0, 0.85) ||
      !within(group.density, 10, 15000) ||
      !within(group.friction, 0.02, 1.5) ||
      !within(group.shape, 0.5, 3) ||
      (group.bulkDensity !== undefined && !within(group.bulkDensity, 10, 15000)) ||
      (group.sphericity !== undefined && !within(group.sphericity, 0.2, 1)) ||
      (group.aspectRatio !== undefined && !within(group.aspectRatio, 1, 10)) ||
      (group.staticFriction !== undefined && !within(group.staticFriction, 0.02, 2)) ||
      (group.interparticleFriction !== undefined &&
        !within(group.interparticleFriction, 0.02, 1.5)) ||
      (group.rollingResistance !== undefined && !within(group.rollingResistance, 0, 0.5)) ||
      (group.surfaceRoughness !== undefined && !within(group.surfaceRoughness, 0, 1)) ||
      (group.sizeDistribution !== undefined &&
        !['uniform', 'lognormal', 'sieve', 'histogram'].includes(group.sizeDistribution)) ||
      (group.material !== undefined &&
        !['sand', 'salt', 'sugar', 'tea', 'glass', 'custom'].includes(group.material)) ||
      (group.pending &&
        (!Array.isArray(group.pending) ||
          group.pending.some((k) => !['diameter', 'density'].includes(k)))) ||
      (group.restitution !== undefined && !within(group.restitution, 0, 1)) ||
      (group.cohesion !== undefined &&
        (!Number.isFinite(group.cohesion.surfaceEnergy) ||
          group.cohesion.surfaceEnergy < 0 ||
          group.cohesion.surfaceEnergy > 1))
    )
      throw Error('입자군별 조건을 확인하세요.');
  };
  if (g.groups) {
    validateGroup(g.groups.sand);
    validateGroup(g.groups.salt);
  }
  if (g.species) {
    if (!Array.isArray(g.species) || g.species.length !== 2)
      throw Error('입자군 배열은 2종 구성이어야 합니다.');
    g.species.forEach(validateGroup);
  }
  if (g.multiphysics) {
    const mp = g.multiphysics;
    if (
      !['none', 'stokes-still', 'reduced-streaming'].includes(mp.fluidModel) ||
      !['open', 'rim', 'reflective'].includes(mp.edgeBoundary) ||
      !within(mp.rimHeight, 0.0005, 0.05) ||
      ![32, 64, 128].includes(mp.periodSamples)
    )
      throw Error('다중물리 입자 엔진 옵션을 확인하세요.');
  }
  if (
    !within(g.count, 1, 50000) ||
    !Number.isInteger(g.count) ||
    (g.model !== undefined && !['drift', 'contact', 'multiphysics'].includes(g.model)) ||
    (g.ratioBasis !== undefined && !['count', 'mass'].includes(g.ratioBasis)) ||
    (g.evidenceMode !== undefined && !['strict', 'exploratory'].includes(g.evidenceMode)) ||
    (g.computeMode !== undefined &&
      !['explore', 'research', 'reference', 'presentation'].includes(g.computeMode)) ||
    !within(g.diameter, 0.00001, 0.003) ||
    !within(g.spread, 0, 0.85) ||
    !within(g.density, 100, 15000) ||
    !within(g.saltDensity, 100, 15000) ||
    !within(g.shape, 0.5, 3) ||
    !within(g.friction, 0.02, 1.5) ||
    !within(g.ratio, 0, 1) ||
    !within(g.transport, 0, 40) ||
    !Number.isInteger(g.seed) ||
    !['sand', 'salt', 'mixture'].includes(g.kind) ||
    !['uniform', 'spot', 'paint'].includes(g.distribution) ||
    !Array.isArray(g.spots) ||
    g.spots.length > 200 ||
    !g.spots.every((s) => s.length === 2 && s.every((v) => within(v, 0, 1)))
  )
    throw Error('입자 조건을 확인하세요.');
}

export const SIEVE_RANGES = [
  [38, 75],
  [75, 125],
  [125, 250],
  [250, 355],
  [355, 500],
  [355, 650],
  [500, 710],
  [710, 1000],
] as const;

/** Material-name-independent accessor for species 0 (Species A) and 1 (Species B). */
export function particleGroup(g: Grains, species: 0 | 1): ParticleGroup {
  return (
    g.groups?.[species ? 'salt' : 'sand'] ??
    g.species?.[species] ?? {
      diameter: g.diameter,
      spread: g.spread,
      density: species ? g.saltDensity : g.density,
      friction: g.friction,
      shape: g.shape,
      sieve: 'legacy',
    }
  );
}

/** Material-name-independent tuple [Species A, Species B]. */
export function speciesPair(g: Grains): [ParticleGroup, ParticleGroup] {
  return [particleGroup(g, 0), particleGroup(g, 1)];
}

/** Update a species slot by index without tying caller code to sand/salt naming. */
export function setSpeciesGroup(g: Grains, slot: 0 | 1, nextGroup: ParticleGroup): void {
  const pair: [ParticleGroup, ParticleGroup] = [
    { ...particleGroup(g, 0) },
    { ...particleGroup(g, 1) },
  ];
  pair[slot] = nextGroup;
  g.groups = { sand: pair[0], salt: pair[1] };
  if (g.species) g.species = pair;
}

export function independentGroups(g: Grains) {
  return { sand: { ...particleGroup(g, 0) }, salt: { ...particleGroup(g, 1) } };
}

export function sieveGroup(group: ParticleGroup, lower: number, upper: number): ParticleGroup {
  return {
    ...group,
    diameter: (lower + upper) * 0.5e-6,
    spread: (upper - lower) / (upper + lower),
    sizeDistribution: 'sieve',
    sieve: `${lower}–${upper}`,
    ...(group.pending ? { pending: group.pending.filter((k) => k !== 'diameter') } : {}),
  };
}
