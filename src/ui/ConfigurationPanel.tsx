import { useState } from 'react';
import {
  PARTICLE_PRESETS,
  PARTICLE_ORDER,
  EXPERIMENT_MIXTURE_PRESETS,
  PROPERTY_STATUS_LABELS,
  materialId,
  applyParticlePreset,
  applyEvidenceMode,
  expectedMass,
  estimateCount,
  pendingParticles,
  hasAssumedParticleProperties,
  loadSavedParticleProfiles,
  saveParticleProfile,
  deleteParticleProfile,
  type SavedParticleProfile,
} from '../particles/presets';
import { contactBudget } from '../simulation/contact';
import { multiphysicsBudget } from '../simulation/multiphysics';
import { applyDeviceProfile, createDeviceProfile, DEVICE_PRESETS } from '../experiment/device';
import type { Experiment } from '../experiment/useExperiment';
import {
  cloneConfig,
  DEFAULT_MULTIPHYSICS,
  independentGroups,
  particleGroup,
  setSpeciesGroup,
  SIEVE_RANGES,
  sieveGroup,
  MATERIALS,
} from '../experiment/config';
import type {
  ComputeMode,
  EdgeBoundaryCondition,
  FluidModelKind,
  MultiphysicsOptions,
  ParticleGroup,
  ParticleMaterialId,
  SizeDistributionKind,
} from '../experiment/types';
import { NumberField as N, SelectField as S } from './Fields';

export function AdvancedSettings({ e }: { e: Experiment }) {
  const c = e.config,
    p = c.plate,
    d = c.drive;
  const edit = (section: 'plate' | 'drive' | 'grains', key: string, value: unknown) => {
    const n = cloneConfig(c);
    Object.assign(n[section], { [key]: value });
    e.change(n);
  };
  return (
    <details className="advanced-settings">
      <summary>장비·FEM 고급 설정</summary>
      <p className="help">
        기본 장비는 중앙 구동 알루미늄판입니다. 치수·물성은 실측 전 설계값입니다.
      </p>
      <div className="field-grid">
        <N
          label="가로"
          value={p.width * 1000}
          unit="mm"
          onChange={(v) => edit('plate', 'width', v / 1000)}
        />
        <N
          label="세로"
          value={p.height * 1000}
          unit="mm"
          onChange={(v) => edit('plate', 'height', v / 1000)}
        />
        <N
          label="두께"
          value={p.thickness * 1000}
          unit="mm"
          step={0.1}
          onChange={(v) => edit('plate', 'thickness', v / 1000)}
        />
        <N
          label="감쇠비"
          value={p.damping}
          step={0.001}
          onChange={(v) => edit('plate', 'damping', v)}
        />
      </div>
      <S
        label="판 재질"
        value={p.material}
        options={Object.entries(MATERIALS).map(([id, m]) => [id, m.label])}
        onChange={(id) => {
          const n = cloneConfig(c);
          Object.assign(n.plate, MATERIALS[id as keyof typeof MATERIALS], { material: id });
          e.change(n);
        }}
      />
      <N
        label="탄성계수"
        value={p.young / 1e9}
        unit="GPa"
        onChange={(v) => edit('plate', 'young', v * 1e9)}
      />
      <div className="field-grid">
        <N
          label="판 밀도"
          value={p.density}
          unit="kg/m³"
          onChange={(v) => edit('plate', 'density', v)}
        />
        <N
          label="포아송비"
          value={p.poisson}
          step={0.01}
          onChange={(v) => edit('plate', 'poisson', v)}
        />
      </div>
      <S
        label="경계 조건"
        value={p.boundary}
        options={[
          ['center', '중앙 절점 고정'],
          ['simply-supported', '네 변 단순지지'],
          ['clamped', '네 변 고정'],
          ['cantilever', '한 변 고정'],
        ]}
        onChange={(v) => edit('plate', 'boundary', v)}
      />
      <div className="field-grid">
        <N
          label="고정 x/Lx"
          value={p.supportX}
          step={0.05}
          onChange={(v) => edit('plate', 'supportX', v)}
        />
        <N
          label="고정 y/Ly"
          value={p.supportY}
          step={0.05}
          onChange={(v) => edit('plate', 'supportY', v)}
        />
      </div>
      <div className="field-grid">
        <S
          label="FEM 메시"
          value={p.mesh}
          options={[
            [4, '4 × 4'],
            [6, '6 × 6'],
            [8, '8 × 8'],
          ]}
          onChange={(v) => edit('plate', 'mesh', +v)}
        />
        <S
          label="모드 수"
          value={p.modeCount ?? 24}
          options={[
            [12, '12 모드'],
            [24, '24 모드 (표준)'],
            [36, '36 모드'],
          ]}
          onChange={(v) => edit('plate', 'modeCount', +v)}
        />
      </div>
      <S
        label="응답장 격자 해상도"
        value={p.fieldResolution ?? 41}
        options={[
          [25, '25 × 25 (빠름)'],
          [41, '41 × 41 (표준)'],
          [65, '65 × 65 (정밀)'],
        ]}
        onChange={(v) => edit('plate', 'fieldResolution', +v)}
      />
      <S
        label="기계적 입력"
        value={d.kind}
        options={[
          ['base', '고정부 변위'],
          ['force', '점 힘'],
        ]}
        onChange={(v) => edit('drive', 'kind', v)}
      />
      <S
        label="스피커 전달 응답 가정"
        value={d.speakerModel ?? 'prescribed'}
        options={[
          ['prescribed', '지정 변위 직접 입력 (기본)'],
          ['assumed-rolloff', '가정 롤오프 곡선 (ASSUMED · 비실측)'],
        ]}
        onChange={(v) => edit('drive', 'speakerModel', v)}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={!!d.adaptiveSweep}
          onChange={(ev) => edit('drive', 'adaptiveSweep', ev.target.checked)}
        />
        좁은 공진 피크 적응형 주파수 세밀화
      </label>
      {d.kind === 'force' && (
        <>
          <N
            label="점 힘 진폭"
            value={d.force}
            unit="N"
            step={0.01}
            onChange={(v) => edit('drive', 'force', v)}
          />
          <div className="field-grid">
            <N label="구동 x/Lx" value={d.x} step={0.05} onChange={(v) => edit('drive', 'x', v)} />
            <N label="구동 y/Ly" value={d.y} step={0.05} onChange={(v) => edit('drive', 'y', v)} />
          </div>
        </>
      )}
      <N label="스윕 표본 수" value={d.samples} onChange={(v) => edit('drive', 'samples', v)} />
      <N
        label="이동 경험계수"
        value={c.grains.transport}
        onChange={(v) => edit('grains', 'transport', v)}
      />
    </details>
  );
}

export function ConfigurationPanel({
  e,
  paint,
  setPaint,
}: {
  e: Experiment;
  paint: boolean;
  setPaint: (p: boolean) => void;
}) {
  const [targetMass, setTargetMass] = useState(1);
  const [savedProfiles, setSavedProfiles] = useState<SavedParticleProfile[]>(() =>
    loadSavedParticleProfiles(),
  );
  const [profileName, setProfileName] = useState('');

  const c = e.config,
    d = c.drive,
    g = c.grains,
    mp: MultiphysicsOptions = { ...DEFAULT_MULTIPHYSICS, ...(g.multiphysics ?? {}) };

  const edit = (section: 'plate' | 'drive' | 'grains', key: string, value: unknown) => {
    const n = cloneConfig(c);
    Object.assign(n[section], { [key]: value });
    e.change(n);
  };

  function editMultiphysics(patch: Partial<MultiphysicsOptions>) {
    const n = cloneConfig(c);
    n.grains.multiphysics = { ...DEFAULT_MULTIPHYSICS, ...(n.grains.multiphysics ?? {}), ...patch };
    e.change(n);
  }

  function applyComputeMode(mode: ComputeMode) {
    const n = cloneConfig(c);
    n.grains.computeMode = mode;
    if (mode === 'explore') {
      n.grains.model = 'drift';
      if (n.grains.count < 2000) n.grains.count = 10000;
    } else if (mode === 'research') {
      n.grains.model = 'multiphysics';
      n.grains.multiphysics = {
        ...DEFAULT_MULTIPHYSICS,
        ...(n.grains.multiphysics ?? {}),
        periodSamples: 32,
        directFemEval: false,
      };
      const lim = multiphysicsBudget(n, 32).limit;
      if (n.grains.count > lim) n.grains.count = Math.min(400, lim);
      if (n.drive.duration > 4) n.drive.duration = 2;
    } else if (mode === 'reference') {
      n.grains.model = 'multiphysics';
      n.grains.multiphysics = {
        ...DEFAULT_MULTIPHYSICS,
        ...(n.grains.multiphysics ?? {}),
        periodSamples: 64,
        directFemEval: true,
      };
      const lim = multiphysicsBudget(n, 64).limit;
      if (n.grains.count > lim) n.grains.count = Math.min(180, lim);
      if (n.drive.duration > 2) n.drive.duration = 1;
    }
    e.change(n);
  }

  function groupEdit(slot: 0 | 1, patch: Partial<ParticleGroup>) {
    const n = cloneConfig(c);
    const currentGroup = { ...particleGroup(n.grains, slot), ...patch };
    currentGroup.pending = currentGroup.pending?.filter(
      (k) => patch[k as 'diameter' | 'density'] === undefined,
    );
    if (patch.diameter !== undefined || patch.density !== undefined) {
      currentGroup.evidence = {
        size: currentGroup.evidence?.size ?? 'estimated',
        density: currentGroup.evidence?.density ?? 'estimated',
        reference: currentGroup.evidence?.reference ?? '',
        ...(patch.diameter !== undefined ? { size: 'estimated' as const } : {}),
        ...(patch.density !== undefined ? { density: 'estimated' as const } : {}),
      };
      currentGroup.provenance = {
        ...(currentGroup.provenance ?? {}),
        ...(patch.diameter !== undefined
          ? {
              diameter: {
                ...(currentGroup.provenance?.diameter ?? {}),
                status: 'ESTIMATED' as const,
              },
            }
          : {}),
        ...(patch.density !== undefined
          ? {
              density: {
                ...(currentGroup.provenance?.density ?? {}),
                status: 'ESTIMATED' as const,
              },
            }
          : {}),
      };
    }
    if (patch.diameter !== undefined || patch.spread !== undefined) currentGroup.sieve = 'custom';
    setSpeciesGroup(n.grains, slot, currentGroup);
    e.change(n);
  }

  function applyMixPreset(presetId: string) {
    const preset = EXPERIMENT_MIXTURE_PRESETS.find((x) => x.id === presetId);
    if (!preset) return;
    const n = cloneConfig(c);
    n.grains.kind = preset.kind;
    n.grains.evidenceMode = preset.evidenceMode;
    n.grains.ratio = preset.ratio;
    n.grains.ratioBasis = preset.ratioBasis;
    const exp = preset.evidenceMode === 'exploratory';
    setSpeciesGroup(n.grains, 0, applyParticlePreset(preset.speciesA, { exploratory: exp }));
    setSpeciesGroup(n.grains, 1, applyParticlePreset(preset.speciesB, { exploratory: exp }));
    e.change(n);
  }

  const budgetLimit =
    g.model === 'multiphysics'
      ? multiphysicsBudget(c).limit
      : g.model === 'contact'
        ? contactBudget(c).limit
        : 50000;
  const overBudget = g.count > budgetLimit;
  const assumedActive = hasAssumedParticleProperties(g);

  return (
    <aside className="configuration">
      <div className="panel-heading">
        <h2>실험 조건</h2>
        <span>
          {g.model === 'multiphysics'
            ? 'FEM+DEM+유동'
            : g.model === 'contact'
              ? '3D 접촉'
              : '빠른 탐색'}
        </span>
      </div>
      <ol className="workflow">
        <li aria-current={!e.modal ? 'step' : undefined}>1 스윕</li>
        <li aria-current={e.modal && !e.run ? 'step' : undefined}>2 주파수</li>
        <li aria-current={e.run ? 'step' : undefined}>3 입자 실험</li>
      </ol>
      <div className="config-scroll">
        <label className="profile-selector">
          장치 프로필
          <select
            aria-label="실험 장치 프로필"
            value={c.device?.id ?? 'ideal'}
            onChange={(ev) =>
              e.change(
                applyDeviceProfile(
                  c,
                  c.deviceLibrary?.find((p) => p.id === ev.target.value) ??
                    createDeviceProfile(ev.target.value, c.plate),
                ),
              )
            }
          >
            {DEVICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            {c.device && !DEVICE_PRESETS.some((p) => p.id === c.device!.id) && (
              <option value={c.device.id}>{c.device.name}</option>
            )}
          </select>
          <small>
            {c.plate.connection
              ? '유연 연결부 FEM'
              : c.device?.kind === 'as-built'
                ? '실물 연결부 미보정 · 이상 고정 기준'
                : '이상 고정 FEM 기준'}
            {c.plate.tiltX || c.plate.tiltY
              ? ` · 기울기 (${(c.plate.tiltX ?? 0).toFixed(1)}°, ${(c.plate.tiltY ?? 0).toFixed(1)}°)`
              : ''}
          </small>
        </label>

        <S
          label="계산 모드"
          value={g.computeMode ?? (g.model === 'multiphysics' ? 'research' : 'explore')}
          options={[
            ['explore', 'EXPLORE · 빠른 경향 탐색 (드리프트)'],
            ['research', 'RESEARCH · 고정밀 FEM+DEM+유동 (32 spp)'],
            ['reference', 'REFERENCE · 수렴 기준 검증 (64 spp · 직접 FEM)'],
            ['presentation', 'PRESENTATION · 저장 결과 안정 재생'],
          ]}
          onChange={(v) => applyComputeMode(v as ComputeMode)}
        />

        <section className="frequency-section">
          <label className="frequency-input">
            구동 주파수
            <div>
              <input
                aria-label="관찰 주파수"
                type="number"
                min="1"
                max="5000"
                value={d.frequency}
                onChange={(ev) => {
                  const v = +ev.target.value;
                  if (v > 0 && v <= 5000) edit('drive', 'frequency', v);
                }}
              />
              <span>Hz</span>
            </div>
          </label>
          <N
            label="구동 진폭"
            value={d.displacement * 1e6}
            unit="µm"
            step={0.1}
            onChange={(v) => edit('drive', 'displacement', v / 1e6)}
          />
          <details className="sweep-settings">
            <summary>
              스윕 범위 · {d.start}–{d.end} Hz
            </summary>
            <div className="field-grid">
              <N
                label="시작 주파수"
                value={d.start}
                unit="Hz"
                onChange={(v) => edit('drive', 'start', v)}
              />
              <N
                label="끝 주파수"
                value={d.end}
                unit="Hz"
                onChange={(v) => edit('drive', 'end', v)}
              />
            </div>
          </details>
          <details className="drive-details">
            <summary>구동 세부 · {d.duration} s</summary>
            <div className="field-grid">
              <N
                label="실험 시간"
                value={d.duration}
                unit="s"
                step={0.5}
                onChange={(v) => edit('drive', 'duration', v)}
              />
            </div>
            <S
              label="실험 신호"
              value={d.signal}
              options={[
                ['sine', '고정 주파수'],
                ['sweep', '33단계 준정상 스윕'],
              ]}
              onChange={(v) => edit('drive', 'signal', v)}
            />
          </details>
        </section>

        <div className="section-heading">
          <h3>연구 입자군</h3>
          <span>
            {g.count.toLocaleString()}개 ·{' '}
            {Number.isFinite(expectedMass(g))
              ? `약 ${(expectedMass(g) * g.count * 1000).toFixed(2)} g`
              : '질량 미확정'}
          </span>
        </div>

        <S
          label="실험 구성 프리셋"
          value=""
          options={[
            ['', '프리셋 선택 · 설탕/녹차/비교군'],
            ...EXPERIMENT_MIXTURE_PRESETS.map((p) => [p.id, p.label] as [string, string]),
          ]}
          onChange={(v) => {
            if (v) applyMixPreset(v);
          }}
        />

        <div className="evidence-mode-bar">
          <S
            label="물성 검증 모드"
            value={g.evidenceMode ?? 'exploratory'}
            options={[
              ['exploratory', '가정 기반 탐색 모드 (미측정 ASSUMED 허용)'],
              ['strict', '실제 연구 모드 (미측정 UNKNOWN 차단)'],
            ]}
            onChange={(v) => {
              const n = cloneConfig(c);
              n.grains = applyEvidenceMode(n.grains, v as 'strict' | 'exploratory');
              e.change(n);
            }}
          />
          {assumedActive && (
            <p className="assumption-banner" role="note">
              ASSUMED 탐색값 활성: 녹차분말 입경·진밀도는 실측 미확정 가정값이며 실측 결과로
              취급하지 않습니다.
            </p>
          )}
        </div>

        <S
          label="입자 조합"
          value={g.kind}
          options={[
            [
              'mixture',
              PARTICLE_PRESETS[materialId(g, 0)].label +
                ' + ' +
                PARTICLE_PRESETS[materialId(g, 1)].label,
            ],
            ['sand', PARTICLE_PRESETS[materialId(g, 0)].label + '만'],
            ['salt', PARTICLE_PRESETS[materialId(g, 1)].label + '만'],
          ]}
          onChange={(v) => edit('grains', 'kind', v)}
        />

        {([0, 1] as const)
          .filter(
            (slot) => g.kind === 'mixture' || (slot === 0 ? g.kind === 'sand' : g.kind === 'salt'),
          )
          .map((slot) => {
            const legacyKey = slot === 0 ? 'sand' : 'salt';
            const group = particleGroup(g, slot),
              matId = materialId(g, slot),
              preset = PARTICLE_PRESETS[matId],
              name = preset.label;
            const sizeStatus = group.pending?.includes('diameter')
              ? 'UNKNOWN'
              : (group.provenance?.diameter?.status ??
                (group.evidence?.size === 'measured'
                  ? 'MEASURED'
                  : group.evidence?.size === 'assumed'
                    ? 'ASSUMED'
                    : group.evidence?.size === 'literature'
                      ? 'LITERATURE'
                      : 'ESTIMATED'));
            return (
              <section className={`grain-card ${legacyKey} mat-${matId}`} key={slot}>
                <h3>
                  <i />
                  {name}
                  <em className={`status-pill status-${sizeStatus.toLowerCase()}`}>{sizeStatus}</em>
                </h3>
                <S
                  label={`${slot === 0 ? '첫째' : '둘째'} 입자 종류`}
                  value={matId}
                  options={PARTICLE_ORDER.map((id) => [
                    id,
                    PARTICLE_PRESETS[id].primary
                      ? `${PARTICLE_PRESETS[id].label} ★`
                      : PARTICLE_PRESETS[id].label,
                  ])}
                  onChange={(v) => {
                    const n = cloneConfig(c);
                    n.grains.groups = independentGroups(n.grains);
                    // Selecting 'tea' always enters strict pending unless user explicitly toggles exploratory mode
                    const nextGroup = applyParticlePreset(v as ParticleMaterialId, {
                      exploratory: false,
                    });
                    setSpeciesGroup(n.grains, slot, nextGroup);
                    e.change(n);
                  }}
                />
                <div className="field-grid">
                  <N
                    label={`${name} 평균 입경`}
                    value={group.diameter * 1e6}
                    pending={group.pending?.includes('diameter')}
                    unit="µm"
                    onChange={(v) => groupEdit(slot, { diameter: v / 1e6 })}
                  />
                  <N
                    label={`${name} 입경 편차`}
                    value={Math.round(group.spread * 10000) / 100}
                    unit="±%"
                    step={1}
                    onChange={(v) => groupEdit(slot, { spread: v / 100 })}
                  />
                </div>
                <details open={group.pending?.includes('density') || undefined}>
                  <summary>입도분포·밀도·형상·접촉 물성</summary>
                  <S
                    label={`${name} 입경 분포`}
                    value={group.sizeDistribution ?? 'uniform'}
                    options={[
                      ['uniform', '균일 분포'],
                      ['lognormal', '로그정규 분포'],
                      ['sieve', '체가름 구간'],
                      ['histogram', '사용자 히스토그램'],
                    ]}
                    onChange={(v) =>
                      groupEdit(slot, { sizeDistribution: v as SizeDistributionKind })
                    }
                  />
                  <S
                    label={`${name} 체 구간`}
                    value={group.sieve}
                    options={[
                      ['custom', '직접 설정'],
                      ['legacy', 'v0.2 조건'],
                      ...SIEVE_RANGES.map(
                        ([a, b]) => [`${a}–${b}`, `${a}–${b} µm`] as [string, string],
                      ),
                    ]}
                    onChange={(v) => {
                      const range = SIEVE_RANGES.find(([a, b]) => v === `${a}–${b}`);
                      if (range) {
                        const n = cloneConfig(c);
                        setSpeciesGroup(n.grains, slot, sieveGroup(group, range[0], range[1]));
                        e.change(n);
                      }
                    }}
                  />
                  <p className="help">{preset.source}</p>
                  <div className="field-grid">
                    <N
                      label={`${name} 밀도`}
                      value={group.density}
                      pending={group.pending?.includes('density')}
                      unit="kg/m³"
                      onChange={(v) => groupEdit(slot, { density: v })}
                    />
                    <N
                      label={`${name} 벌크 밀도`}
                      value={group.bulkDensity ?? Math.round(group.density * 0.52)}
                      unit="kg/m³"
                      onChange={(v) => groupEdit(slot, { bulkDensity: v })}
                    />
                  </div>
                  <div className="field-grid">
                    <N
                      label={`${name} 마찰 계수`}
                      value={group.friction}
                      step={0.05}
                      onChange={(v) => groupEdit(slot, { friction: v })}
                    />
                    <N
                      label={`${name} 정지 마찰`}
                      value={group.staticFriction ?? +(group.friction * 1.15).toFixed(2)}
                      step={0.05}
                      onChange={(v) => groupEdit(slot, { staticFriction: v })}
                    />
                  </div>
                  <div className="field-grid">
                    <N
                      label={`${name} 구름 저항`}
                      value={group.rollingResistance ?? 0.025}
                      step={0.005}
                      onChange={(v) => groupEdit(slot, { rollingResistance: v })}
                    />
                    <N
                      label={`${name} 반발계수`}
                      value={group.restitution ?? 0.4}
                      step={0.05}
                      onChange={(v) => groupEdit(slot, { restitution: v })}
                    />
                  </div>
                  <div className="field-grid">
                    <N
                      label={`${name} 구형도 ψ`}
                      value={group.sphericity ?? 0.8}
                      step={0.05}
                      onChange={(v) => groupEdit(slot, { sphericity: v })}
                    />
                    <N
                      label={`${name} 형태 계수`}
                      value={group.shape}
                      step={0.1}
                      onChange={(v) => groupEdit(slot, { shape: v })}
                    />
                  </div>
                  <div className="field-grid">
                    <N
                      label={`${name} 종횡비`}
                      value={group.aspectRatio ?? 1.3}
                      step={0.1}
                      onChange={(v) => groupEdit(slot, { aspectRatio: v })}
                    />
                    <N
                      label={`${name} 입자간 마찰`}
                      value={group.interparticleFriction ?? group.friction}
                      step={0.05}
                      onChange={(v) => groupEdit(slot, { interparticleFriction: v })}
                    />
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!group.cohesion?.enabled}
                      onChange={(ev) =>
                        groupEdit(slot, {
                          cohesion: {
                            enabled: ev.target.checked,
                            surfaceEnergy: group.cohesion?.surfaceEnergy ?? preset.cohesionEnergy,
                            status: group.cohesion?.status ?? 'ASSUMED',
                            reference: group.cohesion?.reference ?? '미측정 조건부 응집 가정값',
                          },
                        })
                      }
                    />
                    조건부 분말 응집 활성화 ({group.cohesion?.status ?? 'ASSUMED'})
                  </label>
                  <label>
                    입경·밀도 출처
                    <select
                      aria-label={`${name} 물성 출처`}
                      value={group.evidence?.size ?? 'default'}
                      onChange={(ev) => {
                        const val = ev.target.value as
                          | 'measured'
                          | 'literature'
                          | 'estimated'
                          | 'assumed'
                          | 'default'
                          | 'unknown';
                        const statusMap = {
                          measured: 'MEASURED',
                          literature: 'LITERATURE',
                          estimated: 'ESTIMATED',
                          assumed: 'ASSUMED',
                          default: 'LITERATURE',
                          unknown: 'UNKNOWN',
                        } as const;
                        groupEdit(slot, {
                          evidence: {
                            size: val,
                            density: val,
                            reference: group.evidence?.reference ?? '',
                          },
                          provenance: {
                            ...(group.provenance ?? {}),
                            diameter: {
                              status: statusMap[val],
                              reference: group.evidence?.reference,
                            },
                            density: {
                              status: statusMap[val],
                              reference: group.evidence?.reference,
                            },
                          },
                        });
                      }}
                    >
                      <option value="measured">{PROPERTY_STATUS_LABELS.MEASURED}</option>
                      <option value="literature">{PROPERTY_STATUS_LABELS.LITERATURE}</option>
                      <option value="estimated">{PROPERTY_STATUS_LABELS.ESTIMATED}</option>
                      <option value="assumed">{PROPERTY_STATUS_LABELS.ASSUMED}</option>
                      <option value="unknown">{PROPERTY_STATUS_LABELS.UNKNOWN}</option>
                      <option value="default">대표값 · 미보정</option>
                    </select>
                  </label>
                  <label>
                    물성 기록
                    <input
                      aria-label={`${name} 물성 기록`}
                      value={group.evidence?.reference ?? ''}
                      placeholder="체 선별·현미경·피크노미터 측정 방법"
                      onChange={(ev) =>
                        groupEdit(slot, {
                          evidence: {
                            size: group.evidence?.size ?? 'estimated',
                            density: group.evidence?.density ?? 'estimated',
                            reference: ev.target.value,
                          },
                        })
                      }
                    />
                  </label>
                  <div className="profile-io-row">
                    <input
                      placeholder="프로필 이름으로 저장"
                      value={profileName}
                      onChange={(ev) => setProfileName(ev.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSavedProfiles(
                          saveParticleProfile(profileName || `${name} 프로필`, group),
                        );
                        setProfileName('');
                      }}
                    >
                      저장
                    </button>
                  </div>
                  {savedProfiles.length > 0 && (
                    <div className="saved-profiles">
                      {savedProfiles.map((sp) => (
                        <div key={sp.id} className="saved-profile-row">
                          <button
                            type="button"
                            className="quiet"
                            onClick={() => {
                              const n = cloneConfig(c);
                              setSpeciesGroup(n.grains, slot, structuredClone(sp.group));
                              e.change(n);
                            }}
                          >
                            {sp.name}
                          </button>
                          <button
                            type="button"
                            className="quiet"
                            onClick={() => setSavedProfiles(deleteParticleProfile(sp.id))}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </details>
              </section>
            );
          })}

        <details>
          <summary>입자량 · 질량으로 추정</summary>
          <N label="목표 질량" value={targetMass} unit="g" step={0.1} onChange={setTargetMass} />
          <p className="help">
            {Number.isFinite(expectedMass(g))
              ? `예상 ${estimateCount(g, targetMass / 1000).toLocaleString()}개 · 구형 등가 체적 근사`
              : '입경·입자 진밀도를 먼저 입력하세요.'}
          </p>
          <button
            disabled={
              !Number.isFinite(expectedMass(g)) ||
              estimateCount(g, targetMass / 1000) < 20 ||
              estimateCount(g, targetMass / 1000) > 50000
            }
            onClick={() => edit('grains', 'count', estimateCount(g, targetMass / 1000))}
          >
            예상 입자 수 적용
          </button>
        </details>

        <div className="field-grid">
          <N label="입자 수" value={g.count} onChange={(v) => edit('grains', 'count', v)} />
          {g.kind === 'mixture' && (
            <N
              label="둘째 입자 혼합 비율"
              value={g.ratio * 100}
              unit="%"
              onChange={(v) => edit('grains', 'ratio', v / 100)}
            />
          )}
        </div>
        {g.kind === 'mixture' && (
          <S
            label="혼합 비율 기준"
            value={g.ratioBasis ?? 'count'}
            options={[
              ['count', '개수 비율'],
              ['mass', '질량 비율'],
            ]}
            onChange={(v) => edit('grains', 'ratioBasis', v)}
          />
        )}

        <details className="particle-model" open={g.model === 'multiphysics' || undefined}>
          <summary>
            입자 운동 엔진 ·{' '}
            {g.model === 'multiphysics'
              ? 'FEM+DEM+유동'
              : g.model === 'contact'
                ? '독립 구형 접촉'
                : '집단 이동 근사'}
          </summary>
          <S
            label="입자 운동 모델"
            value={g.model ?? 'drift'}
            options={[
              ['drift', '가속도 구배 · 집단 이동 근사 (EXPLORE)'],
              ['multiphysics', 'FEM + DEM + 유체 수송 (RESEARCH)'],
              ['contact', '독립 구형 입자 · 도약·마찰·회전 (비교용)'],
            ]}
            onChange={(v) => {
              const n = cloneConfig(c);
              n.grains.model = v as 'drift' | 'contact' | 'multiphysics';
              if (v === 'multiphysics') {
                n.grains.computeMode = 'research';
                n.grains.multiphysics ??= structuredClone(DEFAULT_MULTIPHYSICS);
              }
              e.change(n);
            }}
          />

          {g.model === 'multiphysics' ? (
            <div className="multiphysics-controls">
              <p className="help">
                3D DEM + 축약 Stokes 경계층/라그랑주 유동 (EXPERIMENTAL APPROXIMATION). 현재 조건
                최대 {multiphysicsBudget(c).limit.toLocaleString()}개 ·{' '}
                {multiphysicsBudget(c).steps.toLocaleString()} steps.
              </p>
              {overBudget && (
                <button
                  onClick={() =>
                    edit('grains', 'count', Math.min(400, multiphysicsBudget(c).limit))
                  }
                >
                  다중물리 예산 {Math.min(400, multiphysicsBudget(c).limit)}개로 맞춤
                </button>
              )}
              <S
                label="유체 수송 모델"
                value={mp.airflow ? mp.fluidModel : 'none'}
                options={[
                  ['reduced-streaming', '진동판 유도 축약 유동 (Stokes층+라그랑주)'],
                  ['stokes-still', '정지 공기 항력만 (Haider-Levenspiel)'],
                  ['none', '진공 (공기 항력 제외)'],
                ]}
                onChange={(v) =>
                  editMultiphysics({
                    airflow: v !== 'none',
                    fluidModel: v as FluidModelKind,
                  })
                }
              />
              <S
                label="판 경계 조건"
                value={mp.edgeBoundary}
                options={[
                  ['open', '개방 경계 (Open Edge · 실제 이탈 계산)'],
                  ['rim', '물리 턱 (Physical Rim)'],
                  ['reflective', '반사 경계 (Reflective · 비교용)'],
                ]}
                onChange={(v) => editMultiphysics({ edgeBoundary: v as EdgeBoundaryCondition })}
              />
              {mp.edgeBoundary === 'rim' && (
                <N
                  label="턱 높이"
                  value={mp.rimHeight * 1000}
                  unit="mm"
                  step={0.5}
                  onChange={(v) => editMultiphysics({ rimHeight: v / 1000 })}
                />
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.particleCollisions}
                  onChange={(ev) => editMultiphysics({ particleCollisions: ev.target.checked })}
                />
                입자 간 3D DEM 충돌 (Spatial Hash)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.rollingResistance}
                  onChange={(ev) => editMultiphysics({ rollingResistance: ev.target.checked })}
                />
                구름 저항 토크
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.applyTilt}
                  onChange={(ev) => editMultiphysics({ applyTilt: ev.target.checked })}
                />
                장치 기울기 → 3D 중력 벡터 연동
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.nonSphericalScatter}
                  onChange={(ev) => editMultiphysics({ nonSphericalScatter: ev.target.checked })}
                />
                비구형 접촉면 도약 산란 (공간 의존 확산)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.cohesion}
                  onChange={(ev) => editMultiphysics({ cohesion: ev.target.checked })}
                />
                조건부 분말 응집력 (미측정 가정)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={mp.directFemEval}
                  onChange={(ev) => editMultiphysics({ directFemEval: ev.target.checked })}
                />
                FEM 요소 직접 평가 (보간 오차 제거)
              </label>
              <S
                label="주기당 적분 표본"
                value={mp.periodSamples}
                options={[
                  [32, '32 표본/주기 (표준)'],
                  [64, '64 표본/주기 (수렴 확인)'],
                  [128, '128 표본/주기 (정밀 기준)'],
                ]}
                onChange={(v) => editMultiphysics({ periodSamples: +v as 32 | 64 | 128 })}
              />
            </div>
          ) : g.model === 'contact' ? (
            <>
              <p className="help">
                비보정 독립 구형 접촉 해석 · 입자 간 충돌·공기 유동 제외. 1주기 32회 적분, 현재 조건
                최대 {contactBudget(c).limit.toLocaleString()}개.
              </p>
              {g.count > contactBudget(c).limit && (
                <button
                  onClick={() => edit('grains', 'count', Math.min(500, contactBudget(c).limit))}
                >
                  접촉 해석용 {Math.min(500, contactBudget(c).limit)}개로 설정
                </button>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!g.stillAirDrag}
                  onChange={(ev) => edit('grains', 'stillAirDrag', ev.target.checked)}
                />
                정지 공기 Stokes 항력 근사
              </label>
            </>
          ) : (
            <p className="help">
              빠른 경향 탐색용 경험적 드리프트 근사입니다. 입자 간 충돌·개방 경계 이탈·역 클라드니
              유동을 계산하려면 RESEARCH(FEM+DEM+유동) 모드를 선택하세요.
            </p>
          )}
        </details>

        <details>
          <summary>초기 배치·반복 조건</summary>
          <N label="랜덤 시드" value={g.seed} onChange={(v) => edit('grains', 'seed', v)} />
          <S
            label="초기 분포"
            value={g.distribution}
            options={[
              ['uniform', '판 전체'],
              ['spot', '중앙 영역'],
              ['paint', '직접 뿌린 영역'],
            ]}
            onChange={(v) => edit('grains', 'distribution', v)}
          />
          <button className="secondary" onClick={() => setPaint(!paint)}>
            {paint ? '뿌리기 종료' : '판 위에 직접 뿌리기'}
          </button>
          <button className="quiet" onClick={() => edit('grains', 'seed', g.seed + 1)}>
            새 시드로 배치
          </button>
        </details>
        <AdvancedSettings e={e} />
      </div>

      <div className="config-actions">
        <div className="run-actions">
          <button disabled={e.busy} onClick={e.solve}>
            스윕 계산
          </button>
          <button
            className="primary"
            disabled={!e.field || !e.modal || e.busy || pendingParticles(g) || overBudget}
            onClick={e.simulate}
          >
            입자 실험
          </button>
        </div>
        {pendingParticles(g) && (
          <p className="error">
            실제 연구 모드: 미측정(UNKNOWN) 입경·밀도를 입력하거나 가정 탐색 모드로 전환하세요.
          </p>
        )}
        <div
          className="compute-status"
          role="status"
          data-state={e.error ? 'error' : e.busy ? 'busy' : e.modal ? 'ready' : 'idle'}
        >
          {e.status}
          {e.busy && ` · ${Math.round(e.progress * 100)}%`}
        </div>
        {e.run?.motion && (
          <div className="motion-result" role="note">
            {e.run.motion.state === 'undriven'
              ? '입력 진폭 0 · 무구동 결과'
              : e.run.motion.state === 'below-threshold'
                ? '모델 이동 임계 미도달'
                : e.run.motion.state === 'stationary'
                  ? '모델상 유의한 이동 없음'
                  : `${e.run.motion.movingCount.toLocaleString()}개 이동`}
            {e.run.lost > 0 && ` · 경계 이탈 ${e.run.lost.toLocaleString()}개`}
            <small>
              최대 Γ {e.run.motion.maxGamma.toFixed(2)} · 기록 {e.run.recordHz?.toFixed(1) ?? 20} Hz
              {e.run.diagnostics?.particleCollisions
                ? ` · DEM 충돌 ${e.run.diagnostics.particleCollisions.toLocaleString()}`
                : ''}
            </small>
          </div>
        )}
        {e.error && (
          <p role="alert" className="error">
            {e.error}
          </p>
        )}
      </div>
    </aside>
  );
}
