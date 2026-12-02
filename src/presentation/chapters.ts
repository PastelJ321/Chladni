import type { DataOrigin, Layer } from '../experiment/types';
import type { SequenceId } from '../animation/director';

export interface PresentationChapter {
  index: number;
  id: string;
  code: string;
  title: string;
  englishTitle: string;
  subtitle: string;
  defaultDuration: number;
  dataOrigin: DataOrigin;
  originLabel: string;
  layer: Layer;
  camera: 'hero' | 'top' | 'macro';
  structure: 'assembled' | 'exploded' | 'cutaway';
  sequence?: SequenceId;
  airflowView?: 'lagrangian' | 'eulerian' | 'oscillating';
  gain?: number;
  keyPoints: string[];
  presenterNotes: string;
  cardKind:
    | 'summary'
    | 'apparatus'
    | 'resonance'
    | 'particles'
    | 'direct'
    | 'inverse'
    | 'mixed'
    | 'analytics'
    | 'observations'
    | 'conclusion';
}

export const PRESENTATION_CHAPTERS: PresentationChapter[] = [
  {
    index: 0,
    id: 'ch01-research-question',
    code: 'CH 01',
    title: '연구 질문과 혼합 입자 분리 목표',
    englishTitle: 'Research Question',
    subtitle: '입경 통제 및 구동 주파수에 따른 직접·역 클라드니 혼합 입자 분리',
    defaultDuration: 12,
    dataOrigin: 'CONCEPTUAL_VISUALIZATION',
    originLabel: '연구 배경 · 개념 시각화',
    layer: 'material',
    camera: 'hero',
    structure: 'assembled',
    sequence: 'reveal',
    gain: 200,
    keyPoints: [
      '연구 질문: 진동판 위의 설탕 결정과 미세 녹차분말을 비접촉 음향·진동 물리만으로 분리할 수 있는가?',
      '직접 클라드니(고관성 입자 → 마디)와 역 클라드니(저관성 미세 분말 → 배)의 경합 조건을 정량화',
      '물리 모델 예측과 실제 학교 제작 장치의 예비실험 관찰·한계를 엄격히 구분하여 검증',
    ],
    presenterNotes:
      '발표 도입(약 40초): 먼저 연구 주제를 소개합니다. 일반적인 클라드니 패턴은 입자가 진동하지 않는 마디(Node)에 모이는 현상이지만, 입경과 구동 조건에 따라 미세 입자가 반대로 배(Antinode)에 모이는 역 클라드니가 나타납니다. 본 연구는 설탕과 녹차분말의 혼합 입자가 입경과 주파수 조건에서 어떻게 거동하고 분리되는지 실험과 다중물리 수치 모델로 탐구합니다.',
    cardKind: 'summary',
  },
  {
    index: 1,
    id: 'ch02-apparatus',
    code: 'CH 02',
    title: '실험 장치 구조와 연결부 진화',
    englishTitle: 'Experimental Apparatus',
    subtitle: '스피커 · 신호발생 앱 · 앰프 · 글루건/나무토막 무관통 접착 알루미늄판',
    defaultDuration: 18,
    dataOrigin: 'CONCEPTUAL_VISUALIZATION',
    originLabel: '장치 구조 기록 · 외형 개념',
    layer: 'material',
    camera: 'hero',
    structure: 'exploded',
    sequence: 'exploded',
    gain: 0,
    keyPoints: [
      '실제 장치: 판에 구멍을 뚫지 못한 조건에서 스피커 위에 나무토막과 글루건으로 알루미늄판을 접착',
      '장치 개선 이력: v1 박스 접착(구동 중 박리) → v2 나무토막+글루건 → v3 소형판 및 얇은 나무 보강 검토',
      '이상 볼트 체결 기준과 실제 접착 장치의 강성·편심·수평 차이를 디지털 트윈에 반영',
    ],
    presenterNotes:
      '장치 설명(약 50초): 화면의 분해 애니메이션으로 구동 구조를 설명합니다. 아래 방진 베이스와 스피커 코일에서 발생한 수직 진동이 중앙 연결부를 통해 알루미늄판에 전달됩니다. 실제 실험에서는 판에 구멍을 뚫기 어려워 글루건과 나무토막으로 접착했고, 이 연결부 강성과 수평 유지가 재현성의 핵심 변수였습니다.',
    cardKind: 'apparatus',
  },
  {
    index: 2,
    id: 'ch03-resonance',
    code: 'CH 03',
    title: '정상파, 공진, 그리고 마디와 배',
    englishTitle: 'Standing Wave & Resonance',
    subtitle: 'Kirchhoff-Love FEM 복소 강제진동 응답과 국소 가속도비 Γ',
    defaultDuration: 14,
    dataOrigin: 'FEM_CALCULATION',
    originLabel: 'FEM 수치해석 (선형 탄성판)',
    layer: 'amplitude',
    camera: 'top',
    structure: 'assembled',
    sequence: 'resonance',
    gain: 1000,
    keyPoints: [
      'BFS Kirchhoff-Love 판 유한요소법으로 고유모드와 복소 강제응답장 W(x,y) 계산',
      '단일 고유모드와 실제 강제진동 저진폭 영역의 차이를 위상·감쇠와 함께 구분',
      '핵심 무차원 지표: 국소 가속도비 Γ = (2πf)²A / g (Γ > 1에서 도약 시작)',
    ],
    presenterNotes:
      '정상파 원리(약 45초): 주파수 스윕으로 공진 피크를 찾고 진폭장과 마디선 등고선을 보여줍니다. 판이 공진할 때 변위가 거의 없는 마디(파란 영역)와 최대 변위를 갖는 배(밝은 영역)가 형성되며, Γ가 1을 넘으면 중력을 이기고 입자가 튀어 오르기 시작합니다.',
    cardKind: 'resonance',
  },
  {
    index: 3,
    id: 'ch04-particles',
    code: 'CH 04',
    title: '연구 입자 물성: 설탕 결정 vs 녹차분말',
    englishTitle: 'Particle Characteristics',
    subtitle: '입경·진밀도·벌크밀도·형상 및 실측/가정 출처 구분',
    defaultDuration: 12,
    dataOrigin: 'HYPOTHETICAL_SCENARIO',
    originLabel: '물성 대조 · 문헌/가정 구분',
    layer: 'material',
    camera: 'macro',
    structure: 'assembled',
    sequence: 'macro',
    gain: 1,
    keyPoints: [
      '설탕: 단사정계 결정(문헌 진밀도 1590 kg/m³, 약 355–650 µm), 큰 관성(St ≫ 1)',
      '녹차분말: 미세 불규칙 섬유·플레이크 구조 — 실제 시료의 입경·진밀도는 아직 미측정(UNKNOWN)',
      '탐색 계산에서는 녹차분말의 추정·가정 범위(ASSUMED)를 명시적으로 구분하며 벌크밀도와 진밀도를 분리',
    ],
    presenterNotes:
      '입자 매크로 비교(약 45초): 접사 뷰로 설탕 결정과 녹차분말의 크기·형상 차이를 비교합니다. 특히 중요한 점은 녹차분말의 정확한 입경과 진밀도가 아직 실측되지 않았다는 사실입니다. 본 플랫폼은 이를 임의의 실측값으로 위장하지 않고 ASSUMED(가정 탐색)와 UNKNOWN(실제 연구 모드)으로 투명하게 구분합니다.',
    cardKind: 'particles',
  },
  {
    index: 4,
    id: 'ch05-direct-chladni',
    code: 'CH 05',
    title: '직접 클라드니 패턴: 도약과 공간 의존적 확산',
    englishTitle: 'Direct Chladni Pattern',
    subtitle: 'Γ > 1에서 비구형 충돌·도약에 의한 마디 영역 집적 (Abramian et al., PRR 2025)',
    defaultDuration: 14,
    dataOrigin: 'PARTICLE_SIMULATION',
    originLabel: '3D 입자 운동 계산 (FEM+DEM)',
    layer: 'zones',
    camera: 'top',
    structure: 'assembled',
    sequence: 'formation',
    gain: 150,
    keyPoints: [
      '고관성 입자(설탕)는 공기 항력보다 판과의 3차원 충돌·중력이 운동을 지배',
      '배 영역에서 큰 진폭으로 반복 도약하며 확산계수 D(x,y)가 커지고, 확산이 작은 마디에 포획됨',
      '인위적인 마디 흡인력 없이 3D 법선 충격, 마찰, 회전, 입자 간 충돌만으로 마디 집적 재현',
    ],
    presenterNotes:
      '직접 패턴 설명(약 50초): 설탕처럼 크고 무거운 입자는 진동 가속도가 중력을 넘으면(Γ>1) 격렬하게 튀어 오릅니다. 최근 2025년 Physical Review Research 논문에서 규명된 공간 의존적 확산 원리처럼, 활발히 튀는 배 영역을 빠져나와 움직임이 멈추는 마디 선에 자연스럽게 갇히게 됩니다.',
    cardKind: 'direct',
  },
  {
    index: 5,
    id: 'ch06-inverse-chladni',
    code: 'CH 06',
    title: '역 클라드니 메커니즘: 공기 유동과 저가속 구름',
    englishTitle: 'Inverse Chladni Pattern',
    subtitle: 'Eulerian vs Lagrangian 수송 (van Gerner, JFM 2011) 및 Γ≤1 구름 (PRE 2010)',
    defaultDuration: 15,
    dataOrigin: 'HYPOTHETICAL_SCENARIO',
    originLabel: '축약 유체 수송 근사 (EXPERIMENTAL)',
    layer: 'airflow',
    camera: 'top',
    structure: 'assembled',
    airflowView: 'lagrangian',
    gain: 250,
    keyPoints: [
      '경로 1 (공기 유동): 진동판 위 점성 Stokes 경계층(δ=√2ν/ω)에서 오일러 평균 유속은 마디를 향하지만, 라그랑주 수송은 배를 향함',
      '경로 2 (저가속 구름): Γ ≤ 1에서는 도약 없이 공기 없는 진공에서도 위상-기울기 결합으로 구름 역패턴 가능',
      '본 엔진은 실시간 3D CFD가 아닌 논문 기반 축약 일방향 유동 모델(EXPERIMENTAL APPROXIMATION)임을 명시',
    ],
    presenterNotes:
      '역 패턴 설명(약 60초): 여기서 화살표 모드를 오일러 평균과 라그랑주 평균으로 전환해 보여줍니다. van Gerner(2011)의 핵심 발견은 시간평균 오일러 유속이 마디를 향함에도, 진동 공기를 따라 움직이는 미세 분말의 라그랑주 평균 이동은 배를 향한다는 점입니다. 또한 Γ≤1 조건에서는 공기 없이도 구름 운동으로 역패턴이 생길 수 있습니다.',
    cardKind: 'inverse',
  },
  {
    index: 6,
    id: 'ch07-mixed-experiment',
    code: 'CH 07',
    title: '혼합 입자 실험: 동시 거동과 분리 전개',
    englishTitle: 'Mixed Particle Experiment',
    subtitle: '초기 균일 혼합 상태에서 시간에 따른 입자군 A/B 공간 분리 재생',
    defaultDuration: 16,
    dataOrigin: 'PARTICLE_SIMULATION',
    originLabel: '계산 결과 재생 · 종별 표적 힘 없음',
    layer: 'species-density',
    camera: 'top',
    structure: 'assembled',
    sequence: 'formation',
    gain: 120,
    keyPoints: [
      '동일 진동장·동일 유동장에서 입경·밀도·Stokes 수 차이에 의해서만 거동이 분기',
      '개방 경계(Open Edge)에서 판 밖으로 이탈하는 손실 입자와 입자 간 DEM 충돌을 함께 추적',
      '분리되지 않거나 함께 집적·이탈하는 조건도 조작 없이 있는 그대로 기록',
    ],
    presenterNotes:
      '혼합 실험 재생(약 50초): 미리 계산해 둔 혼합 입자 시뮬레이션 결과를 재생합니다. 입자 이름에 따라 임의로 목표 방향을 지정하지 않았으며, 오직 입경·밀도·형상에 따른 관성(Stokes 수)과 접촉·유동 방정식으로부터 분리 또는 미분리 결과가 계산됩니다.',
    cardKind: 'mixed',
  },
  {
    index: 7,
    id: 'ch08-analytics',
    code: 'CH 08',
    title: '정량 분리 분석: 순도, 회수율, TV 거리, 손실률',
    englishTitle: 'Quantitative Analysis',
    subtitle: '초기 투입량 기준 분모·영역 면적 보정 농축도·시간 변화 그래프',
    defaultDuration: 14,
    dataOrigin: 'PARTICLE_SIMULATION',
    originLabel: '정량 분석 · 직접 적분 입자 기준',
    layer: 'edge-loss',
    camera: 'top',
    structure: 'assembled',
    gain: 80,
    keyPoints: [
      '순도 = 구역 내 목표 질량 / 구역 내 전체 질량, 회수율 = 구역 내 목표 질량 / 초기 투입 목표 질량',
      '이탈 손실 입자를 초기 분모에 유지해 손실 때문에 회수율이나 순도가 과대평가되는 오류 차단',
      '마디·배 면적 비율을 반영한 면적 농축도와 총변동 거리(TV)의 시간 변화를 함께 평가',
    ],
    presenterNotes:
      '정량 지표 설명(약 45초): 시각적 인상만으로 분리 성공을 판단하지 않고, 마디와 배 영역의 순도·회수율·TV 분리도와 경계 손실률을 정량 비교합니다. 우측 그래프는 실제 계산 프레임에서 추출한 시간별 분리도 변화입니다.',
    cardKind: 'analytics',
  },
  {
    index: 8,
    id: 'ch09-observations',
    code: 'CH 09',
    title: '실제 예비실험 관찰 기록과 FEM 비교',
    englishTitle: 'Physical Experiment Comparison',
    subtitle: '100 Hz · 220 Hz · 250 Hz 설탕 관찰 및 녹차분말 구조 불안정 기록',
    defaultDuration: 14,
    dataOrigin: 'PHYSICAL_OBSERVATION',
    originLabel: '실제 예비실험 정성 기록 (비보정 비교)',
    layer: 'contour',
    camera: 'top',
    structure: 'assembled',
    gain: 300,
    keyPoints: [
      '100 Hz 설탕: 중앙 사각형+X자 관찰 후 연결부 불안정으로 재현 실패 · 220 Hz 세 긴 선 · 250 Hz 중앙 원형 집적',
      '최근 설탕 예비실험에서는 이동은 관찰되었으나 명확한 패턴 미형성, 녹차분말에서는 구조적 불안정성 관찰',
      '100/220/250 Hz를 FEM 공진으로 강제 고정하지 않으며, 실측 치수·강성 미확정에 따른 차이를 그대로 공개',
    ],
    presenterNotes:
      '실제 실험 비교(약 50초): 우리 팀의 실제 예비실험 기록 5건을 FEM 결과와 나란히 비교합니다. 100 Hz, 220 Hz, 250 Hz에서 정성적 패턴을 관찰했지만, 이후 연결부 불안정과 수평 문제로 재현에 어려움을 겪었습니다. 계산 주파수와의 차이는 실제 판 치수·접착 강성·스피커 전달함수를 실측 보정해야 해결할 수 있습니다.',
    cardKind: 'observations',
  },
  {
    index: 9,
    id: 'ch10-conclusion',
    code: 'CH 10',
    title: '연구의 한계, 검증 범위 및 향후 실측 과제',
    englishTitle: 'Limitations & Conclusion',
    subtitle: '시뮬레이션과 실물 실험의 명확한 경계 및 향후 개선 계획',
    defaultDuration: 15,
    dataOrigin: 'CONCEPTUAL_VISUALIZATION',
    originLabel: '과학적 한계 · 검증 요약',
    layer: 'material',
    camera: 'hero',
    structure: 'assembled',
    sequence: 'reveal',
    gain: 120,
    keyPoints: [
      '시뮬레이션의 분리 가능성 탐색 결과는 실제 장치에서의 물리적 분리 성공을 자동으로 증명하지 않음',
      '필요한 후속 실측: ① 판 정밀 치수·질량 ② 녹차분말 현미경 입경·진밀도 ③ 공진 주파수·진폭 실측 보정 ④ 수평·연결부 보강',
      '확립된 Digital Twin 플랫폼을 통해 장치 개선안과 주파수·입경 조건을 체계적으로 사전 설계하고 실물 검증으로 연결',
    ],
    presenterNotes:
      '결론 및 향후 과제(약 45초): 마지막으로 본 연구의 과학적 한계와 결론을 정리합니다. 시뮬레이션은 물리 메커니즘을 분해해 이해하고 실험 조건을 설계하는 도구이며, 실물 분리 성공을 대체하지 않습니다. 향후 연결부 보강, 수평 계측, 녹차분말 입경·밀도 실측을 통해 보정된 디지털 트윈과 실물 분리 검증을 완성하겠습니다.',
    cardKind: 'conclusion',
  },
];

export interface PresentationPackage {
  schema: 'chladni-presentation/1';
  created: string;
  title: string;
  durations: Record<string, number>;
  notes: Record<string, string>;
  sessionJson: string;
}

export function createPresentationPackage(
  sessionJson: string,
  durations: Record<string, number>,
  notes: Record<string, string>,
): PresentationPackage {
  return {
    schema: 'chladni-presentation/1',
    created: new Date().toISOString(),
    title: 'Project Chladni — 혼합 입자 분리 연구 발표 패키지',
    durations,
    notes,
    sessionJson,
  };
}

export function parsePresentationPackage(raw: string): PresentationPackage {
  const parsed = JSON.parse(raw) as PresentationPackage;
  if (
    !parsed ||
    parsed.schema !== 'chladni-presentation/1' ||
    typeof parsed.sessionJson !== 'string'
  )
    throw Error('발표 패키지 형식이 올바르지 않습니다.');
  return parsed;
}
