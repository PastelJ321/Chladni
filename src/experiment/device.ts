import type { Config, Plate } from './types';
import type { InstrumentAssetManifest } from '../scene/assetContract';
import { validateInstrumentAssetManifest } from '../scene/assetContract';

export type MeasurementSource = 'measured' | 'estimated' | 'default' | 'unknown';
export type ConnectorStyle = 'wood-glue' | 'box-tape' | 'thin-wood' | 'bolted';

export interface Measurement {
  value: number | null;
  source: MeasurementSource;
  uncertainty: number | null;
  unit: string;
  reference: string;
  range?: [number, number];
}
export interface DeviceEvidence {
  id: string;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  dataUrl?: string;
}
export interface DeviceObservation {
  id: string;
  particle: string;
  frequency: Measurement;
  description: string;
  reproduced: 'yes' | 'no' | 'unconfirmed';
  date: string | null;
  source: 'user-report' | 'observation';
}
export interface DeviceProfile {
  schema: 'chladni/device/1';
  id: string;
  name: string;
  kind: 'as-built' | 'proposal' | 'ideal';
  construction: 'adhesive' | 'bolted';
  connectorStyle?: ConnectorStyle;
  versionLabel?: string;
  date: string | null;
  calculationAssumption: 'ideal-reference' | 'compliant';
  plate: {
    width: Measurement;
    height: Measurement;
    thickness: Measurement;
    mass: Measurement;
    material: string;
    reference: string;
  };
  speaker: {
    model: string;
    reference: string;
    power: Measurement;
    impedance: Measurement;
    diameter: Measurement;
  };
  connector: {
    length: Measurement;
    width: Measurement;
    depth: Measurement;
    positionX: Measurement;
    positionY: Measurement;
    kz: Measurement;
    krx: Measurement;
    kry: Measurement;
    cz: Measurement;
    crx: Measurement;
    cry: Measurement;
    mass: Measurement;
    contactWidth: Measurement;
    contactHeight: Measurement;
    attachment: string;
  };
  support: string;
  tiltX: Measurement;
  tiltY: Measurement;
  notes: string;
  evidence: DeviceEvidence[];
  observations: DeviceObservation[];
  asset?: {
    file: Omit<DeviceEvidence, 'id' | 'dataUrl'>;
    manifest: InstrumentAssetManifest;
  };
}

export const DEVICE_PRESETS = [
  { id: 'current', label: '현재 장치 · v2 나무토막+글루건', kind: 'as-built' },
  { id: 'box-v1', label: '초기 장치 · v1 박스 접착 (박리 기록)', kind: 'as-built' },
  { id: 'small-plate', label: '추가 실험 · v3 소형 알루미늄판', kind: 'as-built' },
  { id: 'reinforced', label: '개선 검토안 · 얇은 나무 보강', kind: 'proposal' },
  { id: 'ideal', label: '이상 체결 기준 · 볼트 고정', kind: 'ideal' },
] as const;

export function measurement(
  unit: string,
  value: number | null = null,
  source: MeasurementSource = 'unknown',
  reference = '',
): Measurement {
  return { value, source, uncertainty: null, unit, reference };
}

/** Only user-supplied qualitative observations are populated. Unknown apparatus dimensions stay null. */
export function createDeviceProfile(id: string = 'current', plate?: Plate): DeviceProfile {
  const ideal = id === 'ideal',
    proposal = id === 'reinforced',
    boxV1 = id === 'box-v1',
    smallPlate = id === 'small-plate';
  const knownDesign = (unit: string, value: number) =>
    measurement(unit, value, 'default', '계산 설계 프리셋 · 실측 아님');
  const connectorStyle: ConnectorStyle = ideal
    ? 'bolted'
    : proposal
      ? 'thin-wood'
      : boxV1
        ? 'box-tape'
        : 'wood-glue';
  const result: DeviceProfile = {
    schema: 'chladni/device/1',
    id,
    name: DEVICE_PRESETS.find((p) => p.id === id)?.label ?? '사용자 장치',
    kind: ideal ? 'ideal' : proposal ? 'proposal' : 'as-built',
    construction: ideal ? 'bolted' : 'adhesive',
    connectorStyle,
    versionLabel: ideal ? 'REF' : proposal ? 'PROPOSAL' : boxV1 ? 'v1' : smallPlate ? 'v3' : 'v2',
    date: null,
    calculationAssumption: 'ideal-reference',
    plate: {
      width: ideal ? knownDesign('m', plate?.width ?? 0.3) : measurement('m'),
      height: ideal ? knownDesign('m', plate?.height ?? 0.3) : measurement('m'),
      thickness: ideal ? knownDesign('m', plate?.thickness ?? 0.002) : measurement('m'),
      mass: measurement('kg'),
      material: 'aluminum',
      reference: smallPlate
        ? '사용자 제공: 소형 알루미늄판 추가 실험 · 정확 치수 미측정(UNKNOWN)'
        : '사용자 제공: 접착식 알루미늄판(무관통) · 규격 미측정(UNKNOWN)',
    },
    speaker: {
      model: '',
      reference: '스피커 + 신호 발생 앱 + 앰프 구동 · 모델·전달함수 미측정',
      power: measurement('W'),
      impedance: measurement('Ω'),
      diameter: measurement('m'),
    },
    connector: {
      length: measurement('m'),
      width: measurement('m'),
      depth: measurement('m'),
      positionX: measurement('Lx'),
      positionY: measurement('Ly'),
      kz: measurement('N/m'),
      krx: measurement('N·m/rad'),
      kry: measurement('N·m/rad'),
      cz: measurement('N·s/m'),
      crx: measurement('N·m·s/rad'),
      cry: measurement('N·m·s/rad'),
      mass: measurement('kg'),
      contactWidth: measurement('m'),
      contactHeight: measurement('m'),
      attachment: ideal
        ? '중앙 볼트·와셔 관통 체결 개념 (이상 기준)'
        : proposal
          ? '얇은 나무 부재를 이용한 접착 보강 검토안 · 판 무관통 · 제작/성능 미확인'
          : boxV1
            ? '박스 기반 중앙 연결부 · 진동 구동 중 접착 박리 문제 발생'
            : smallPlate
              ? '나무토막·글루건 중앙 접착 · 소형 알루미늄판 적용 · 판 무관통'
              : '글루건 + 나무토막 기반 중앙 연결부 · 판에 직접 구멍을 뚫지 못한 접착 조건',
    },
    support: ideal
      ? '이상적인 수평 중앙 지지 개념'
      : '스피커 기반 진동 발생(신호 발생 앱 + 앰프) · 수평계/상세 지지 규격 미기록',
    tiltX: measurement('deg'),
    tiltY: measurement('deg'),
    notes: boxV1
      ? '초기 박스 기반 연결 구조에서 구동 중 접착부 박리 및 흔들림 발생. 이후 나무토막+글루건 구조로 변경.'
      : smallPlate
        ? '소형 알루미늄판 추가 실험 기록용 프로필. 실제 가로·세로·두께·질량 실측 입력 필요.'
        : '',
    evidence: [],
    observations: [],
  };
  if (id === 'current') {
    // Indices [0] (100 Hz sugar) and [1] (green tea instability, null Hz) preserve historical contract
    // while recording all five confirmed qualitative user observations (A, D, B, C, E).
    result.observations = [
      {
        id: 'reported-sugar-100hz',
        particle: '설탕',
        frequency: measurement(
          'Hz',
          100,
          'estimated',
          'OBSERVATION A · 사용자 정성 보고 · 신호 발생 앱 설정값',
        ),
        description:
          'OBSERVATION A: 중앙 사각형과 X자 형태 관찰. 연결부 불안정 이후 재현되지 않음.',
        reproduced: 'no',
        date: null,
        source: 'user-report',
      },
      {
        id: 'reported-tea-instability',
        particle: '녹차분말',
        frequency: measurement('Hz'),
        description:
          'OBSERVATION D: 녹차분말 예비실험에서 장치의 구조적 불안정성 관찰. 주파수·입경·입자 밀도 실측값 미제공.',
        reproduced: 'unconfirmed',
        date: null,
        source: 'user-report',
      },
      {
        id: 'reported-sugar-220hz',
        particle: '설탕',
        frequency: measurement(
          'Hz',
          220,
          'estimated',
          'OBSERVATION B · 사용자 정성 보고 · 신호 발생 앱 설정값',
        ),
        description: 'OBSERVATION B: 중앙 및 양옆의 세 개 긴 선 형태 관찰. 정성적 사용자 보고.',
        reproduced: 'unconfirmed',
        date: null,
        source: 'user-report',
      },
      {
        id: 'reported-sugar-250hz',
        particle: '설탕',
        frequency: measurement(
          'Hz',
          250,
          'estimated',
          'OBSERVATION C · 사용자 정성 보고 · 신호 발생 앱 설정값',
        ),
        description: 'OBSERVATION C: 중앙 집적 이후 원형에 가까운 분포 관찰. 정성적 사용자 보고.',
        reproduced: 'unconfirmed',
        date: null,
        source: 'user-report',
      },
      {
        id: 'reported-sugar-recent-prelim',
        particle: '설탕',
        frequency: measurement('Hz'),
        description:
          'OBSERVATION E: 최근 설탕 예비실험에서 입자의 이동은 관찰했으나 명확한 패턴 형성은 관찰하지 못함.',
        reproduced: 'no',
        date: null,
        source: 'user-report',
      },
    ];
  } else if (boxV1) {
    result.observations = [
      {
        id: 'reported-box-delamination',
        particle: '장치 구조',
        frequency: measurement('Hz'),
        description: '박스 기반 접착 연결부의 박리 및 수평 유지 실패 기록.',
        reproduced: 'yes',
        date: null,
        source: 'user-report',
      },
    ];
  }
  return result;
}

export interface ApparatusSensitivityScenario {
  id: string;
  label: string;
  description: string;
  apply: (config: Config) => Config;
}

/** Explicit sensitivity comparison scenarios for failure-mode exploration (Section 08). */
export const APPARATUS_SENSITIVITY_SCENARIOS: ApparatusSensitivityScenario[] = [
  {
    id: 'ideal-level',
    label: '이상적 수평 상태',
    description: '기울기 0°, 중앙 대칭 지지(0.50, 0.50), 이상 고정 기준',
    apply: (base) => {
      const p = createDeviceProfile('ideal', base.plate);
      p.tiltX = measurement('deg', 0, 'default', '수평 기준 시나리오');
      p.tiltY = measurement('deg', 0, 'default', '수평 기준 시나리오');
      return applyDeviceProfile(base, p);
    },
  },
  {
    id: 'slight-tilt',
    label: '미세한 기울기 (0.8° / 0.4°)',
    description: '수평 불량 시나리오: 정적 기울기가 3D 중력 벡터에 투영되어 편향·이탈 유발',
    apply: (base) => {
      const p = structuredClone(base.device ?? createDeviceProfile('current', base.plate));
      p.tiltX = measurement('deg', 0.8, 'estimated', '민감도 비교 시나리오 (가정 기울기)');
      p.tiltY = measurement('deg', 0.4, 'estimated', '민감도 비교 시나리오 (가정 기울기)');
      return applyDeviceProfile(base, p);
    },
  },
  {
    id: 'eccentric-support',
    label: '연결부 편심 (0.46, 0.53)',
    description: '글루건 접착 위치 오차 시나리오: 중심 편심으로 비대칭 모드 및 편향 발생',
    apply: (base) => {
      const p = structuredClone(base.device ?? createDeviceProfile('current', base.plate));
      p.connector.positionX = measurement('Lx', 0.46, 'estimated', '민감도 비교 · 가정 편심');
      p.connector.positionY = measurement('Ly', 0.53, 'estimated', '민감도 비교 · 가정 편심');
      p.tiltX = measurement('deg', 0, 'estimated', '편심 단독 효과 분리');
      p.tiltY = measurement('deg', 0, 'estimated', '편심 단독 효과 분리');
      return applyDeviceProfile(base, p);
    },
  },
  {
    id: 'low-stiffness-connector',
    label: '낮은 연결부 강성 (접착 이완 가정)',
    description: '가정 유연 연결부: kz=8,000 N/m, kr=4 N·m/rad (가정 기반 민감도 탐색)',
    apply: (base) => {
      const p = structuredClone(base.device ?? createDeviceProfile('current', base.plate));
      p.calculationAssumption = 'compliant';
      p.connector.kz = measurement('N/m', 8000, 'estimated', '접착 이완 민감도 가정값');
      p.connector.krx = measurement('N·m/rad', 4, 'estimated', '접착 이완 민감도 가정값');
      p.connector.kry = measurement('N·m/rad', 4, 'estimated', '접착 이완 민감도 가정값');
      p.connector.cz = measurement('N·s/m', 0.4, 'estimated', '접착 감쇠 민감도 가정값');
      p.connector.contactWidth = measurement('m', 0.03, 'estimated', '접착 패치 가정 크기');
      p.connector.contactHeight = measurement('m', 0.03, 'estimated', '접착 패치 가정 크기');
      p.connector.mass = measurement('kg', 0.015, 'estimated', '나무토막·글루건 가정 질량');
      return applyDeviceProfile(base, p);
    },
  },
  {
    id: 'reinforced-connector',
    label: '보강된 연결 구조 (얇은 나무 검토안)',
    description: '가정 보강 연결부: kz=120,000 N/m, kr=80 N·m/rad (가정 기반 비교안)',
    apply: (base) => {
      const p = createDeviceProfile('reinforced', base.plate);
      p.calculationAssumption = 'compliant';
      p.connector.kz = measurement('N/m', 120000, 'estimated', '얇은 나무 보강 검토 가정값');
      p.connector.krx = measurement('N·m/rad', 80, 'estimated', '얇은 나무 보강 검토 가정값');
      p.connector.kry = measurement('N·m/rad', 80, 'estimated', '얇은 나무 보강 검토 가정값');
      p.connector.cz = measurement('N·s/m', 0.15, 'estimated', '보강 연결 감쇠 가정값');
      p.connector.contactWidth = measurement('m', 0.045, 'estimated', '넓은 보강 패치 가정');
      p.connector.contactHeight = measurement('m', 0.045, 'estimated', '넓은 보강 패치 가정');
      p.connector.mass = measurement('kg', 0.012, 'estimated', '얇은 나무 부재 가정 질량');
      return applyDeviceProfile(base, p);
    },
  },
];

export function allDeviceMeasurements(p: DeviceProfile): Measurement[] {
  return [
    p.plate.width,
    p.plate.height,
    p.plate.thickness,
    p.plate.mass,
    p.speaker.power,
    p.speaker.impedance,
    p.speaker.diameter,
    ...(
      [
        'length',
        'width',
        'depth',
        'positionX',
        'positionY',
        'kz',
        'krx',
        'kry',
        'cz',
        'crx',
        'cry',
        'mass',
        'contactWidth',
        'contactHeight',
      ] as const
    ).map((k) => p.connector[k]),
    p.tiltX,
    p.tiltY,
    ...p.observations.map((o) => o.frequency),
  ];
}

export function validateDeviceProfile(value: unknown): asserts value is DeviceProfile {
  const p = value as DeviceProfile;
  if (
    !p ||
    p.schema !== 'chladni/device/1' ||
    !['as-built', 'proposal', 'ideal'].includes(p.kind) ||
    !['adhesive', 'bolted'].includes(p.construction) ||
    !['ideal-reference', 'compliant'].includes(p.calculationAssumption) ||
    typeof p.id !== 'string' ||
    typeof p.name !== 'string' ||
    p.name.length > 120 ||
    !p.plate ||
    !p.connector ||
    !p.speaker ||
    !['aluminum', 'steel', 'brass'].includes(p.plate.material) ||
    !Array.isArray(p.observations) ||
    p.observations.length > 100 ||
    !Array.isArray(p.evidence) ||
    p.evidence.length > 6
  )
    throw Error('장치 프로필 형식이 올바르지 않습니다.');
  for (const m of allDeviceMeasurements(p)) {
    if (
      !m ||
      !['measured', 'estimated', 'default', 'unknown'].includes(m.source) ||
      (m.value !== null && !Number.isFinite(m.value)) ||
      (m.uncertainty !== null && (!Number.isFinite(m.uncertainty) || m.uncertainty < 0)) ||
      typeof m.unit !== 'string' ||
      typeof m.reference !== 'string' ||
      (m.source === 'unknown' && m.value !== null) ||
      (m.source === 'measured' && (m.value === null || !m.reference.trim())) ||
      (m.range &&
        (!Array.isArray(m.range) ||
          m.range.length !== 2 ||
          !m.range.every(Number.isFinite) ||
          m.range[0] > m.range[1] ||
          (m.value !== null && (m.value < m.range[0] || m.value > m.range[1]))))
    )
      throw Error('장치 측정값·출처·불확도를 확인하세요. 실측값에는 측정 방법을 기록하세요.');
  }
  for (const m of [
    p.plate.width,
    p.plate.height,
    p.plate.thickness,
    p.plate.mass,
    p.connector.length,
    p.connector.width,
    p.connector.depth,
    p.connector.contactWidth,
    p.connector.contactHeight,
  ])
    if (m.value !== null && m.value <= 0) throw Error('장치 길이와 질량은 양수로 입력하세요.');
  for (const m of [
    p.connector.kz,
    p.connector.krx,
    p.connector.kry,
    p.connector.cz,
    p.connector.crx,
    p.connector.cry,
    p.connector.mass,
  ])
    if (m.value !== null && m.value < 0) throw Error('연결부 강성·감쇠·질량은 음수일 수 없습니다.');
  for (const m of [p.connector.positionX, p.connector.positionY])
    if (m.value !== null && (m.value < 0 || m.value > 1))
      throw Error('연결 위치는 0–1 사이입니다.');
  for (const m of [p.tiltX, p.tiltY])
    if (m.value !== null && (m.value < -30 || m.value > 30))
      throw Error('장치 기울기는 -30°에서 +30° 사이로 입력하세요.');
  if (p.date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(p.date))
    throw Error('장치 기록 날짜를 확인하세요.');
  for (const e of p.evidence)
    if (
      typeof e.name !== 'string' ||
      !Number.isFinite(e.size) ||
      e.size < 0 ||
      (e.dataUrl &&
        (!/^data:image\/(png|jpeg|webp);base64,/.test(e.dataUrl) || e.dataUrl.length > 3_000_000))
    )
      throw Error('장치 사진이 올바르지 않습니다.');
  for (const o of p.observations)
    if (
      typeof o.id !== 'string' ||
      typeof o.description !== 'string' ||
      o.description.length > 20000 ||
      typeof o.particle !== 'string' ||
      !['yes', 'no', 'unconfirmed'].includes(o.reproduced) ||
      !['user-report', 'observation'].includes(o.source) ||
      (o.date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(o.date))
    )
      throw Error('장치 관찰 기록이 올바르지 않습니다.');
  if (p.asset) {
    validateInstrumentAssetManifest(p.asset.manifest);
    const f = p.asset.file;
    if (
      !f ||
      typeof f.name !== 'string' ||
      !Number.isFinite(f.size) ||
      f.size < 0 ||
      f.size > 32 * 1024 * 1024 ||
      !Number.isFinite(f.lastModified) ||
      typeof f.type !== 'string'
    )
      throw Error('장치 모델의 파일 참조가 올바르지 않습니다.');
  }
}

export function deviceCalculationStatus(p: DeviceProfile, connection?: Plate['connection']) {
  const tiltActive =
    (p.tiltX.value != null && p.tiltX.value !== 0) ||
    (p.tiltY.value != null && p.tiltY.value !== 0);
  return {
    label:
      p.calculationAssumption === 'compliant'
        ? connection?.status === 'calibrated'
          ? '등가 연결부 · 보정 적용'
          : connection?.status === 'measured'
            ? '실측 연결부 · 선형 근사'
            : '등가 연결부 · 미보정'
        : '이상 고정 기준 · 실물 연결부 미반영',
    tiltLinked: tiltActive
      ? `기울기(${(p.tiltX.value ?? 0).toFixed(2)}°, ${(p.tiltY.value ?? 0).toFixed(2)}°) → 3D 입자 중력 연동`
      : '수평 기준 (기울기 0°)',
    excluded: [
      '스피커 전기·기계 실측 전달함수',
      '글루건 접착부 비선형 박리·파손',
      '연결부 유격에 의한 비정상 흔들림',
    ],
  };
}

/** Only quantities actually mapped into the plate solve; notes and evidence never replace a fit. */
export function devicePhysicsKey(p: DeviceProfile) {
  return JSON.stringify([
    p.calculationAssumption,
    p.plate.material,
    ...(['width', 'height', 'thickness', 'mass'] as const).map((k) => p.plate[k].value),
    ...(
      [
        'positionX',
        'positionY',
        'kz',
        'krx',
        'kry',
        'cz',
        'crx',
        'cry',
        'mass',
        'contactWidth',
        'contactHeight',
      ] as const
    ).map((k) => p.connector[k].value),
    p.tiltX.value,
    p.tiltY.value,
  ]);
}

export function applyDeviceProfile(config: Config, profile: DeviceProfile): Config {
  validateDeviceProfile(profile);
  const next: Config = structuredClone(config);
  next.device = structuredClone(profile);
  const library = new Map((config.deviceLibrary ?? []).map((p) => [p.id, p]));
  if (config.device) library.set(config.device.id, config.device);
  library.set(profile.id, profile);
  if (library.size > 10) throw Error('장치 프로필은 세션당 최대 10개입니다.');
  next.deviceLibrary = Array.from(library.values(), (p) => structuredClone(p));
  for (const key of ['width', 'height', 'thickness'] as const)
    if (profile.plate[key].value !== null) next.plate[key] = profile.plate[key].value;
  // Constitutive values are material design presets, independent of the evidence record.
  const materials = {
    aluminum: { young: 69e9, poisson: 0.33, density: 2700 },
    steel: { young: 200e9, poisson: 0.3, density: 7850 },
    brass: { young: 100e9, poisson: 0.34, density: 8500 },
  };
  if (next.plate.material !== profile.plate.material)
    Object.assign(next.plate, materials[profile.plate.material as keyof typeof materials]);
  // A measured plate mass defines an effective uniform density. No geometry is inferred from mass alone.
  if (profile.plate.mass.value !== null)
    next.plate.density =
      profile.plate.mass.value / (next.plate.width * next.plate.height * next.plate.thickness);
  else if (
    config.device?.plate.mass.value !== null &&
    config.device?.plate.mass.value !== undefined
  )
    next.plate.density = materials[profile.plate.material as keyof typeof materials].density;
  next.plate.material = profile.plate.material;
  if (profile.connector.positionX.value !== null)
    next.plate.supportX = profile.connector.positionX.value;
  if (profile.connector.positionY.value !== null)
    next.plate.supportY = profile.connector.positionY.value;

  // Link static tilt angles directly into plate config so particle gravity vector rotates accurately.
  if (profile.tiltX.value !== null && profile.tiltX.value !== 0)
    next.plate.tiltX = profile.tiltX.value;
  else delete next.plate.tiltX;
  if (profile.tiltY.value !== null && profile.tiltY.value !== 0)
    next.plate.tiltY = profile.tiltY.value;
  else delete next.plate.tiltY;

  next.plate.boundary = 'center';
  delete next.plate.connection;
  if (profile.calculationAssumption === 'compliant') {
    const c = profile.connector;
    if (
      ![c.kz, c.krx, c.kry, c.contactWidth, c.contactHeight].every(
        (m) => m.value !== null && m.value > 0,
      )
    )
      throw Error(
        '유연 연결부에는 수직·회전 강성과 접촉 가로·세로의 추정값 또는 실측값이 필요합니다.',
      );
    const used = [c.kz, c.krx, c.kry, c.cz, c.crx, c.cry, c.mass, c.contactWidth, c.contactHeight];
    next.plate.connection = {
      enabled: true,
      kz: c.kz.value!,
      krx: c.krx.value!,
      kry: c.kry.value!,
      cz: c.cz.value ?? 0,
      crx: c.crx.value ?? 0,
      cry: c.cry.value ?? 0,
      mass: c.mass.value ?? 0,
      width: c.contactWidth.value!,
      height: c.contactHeight.value!,
      status: used.every((m) => m.source === 'measured') ? 'measured' : 'estimated',
      reference:
        used
          .filter((m) => m.value !== null)
          .map((m) => `${m.unit}: ${m.reference || m.source}`)
          .join('; ') +
        (used.some((m) => m.value === null) ? '; 미입력 감쇠·질량 효과 제외(0)' : ''),
      ranges: Object.fromEntries(
        (['kz', 'krx', 'kry', 'cz', 'mass'] as const)
          .filter((k) => c[k].range)
          .map((k) => [k, c[k].range!]),
      ),
    };
    if (
      config.device &&
      devicePhysicsKey(config.device) === devicePhysicsKey(profile) &&
      config.plate.connection?.enabled
    )
      next.plate.connection = structuredClone(config.plate.connection);
  }
  return next;
}
