import { useMemo, useState } from 'react';
import { PARTICLE_PRESETS, materialId } from '../particles/presets';
import type { Experiment } from '../experiment/useExperiment';
import type { Field, ViewSettings } from '../experiment/types';
import { SelectField as S } from './Fields';
import { layerLabels } from '../render/layers';
import {
  DEFAULT_ANALYSIS,
  researchMetrics,
  repeatability,
  separationTimeline,
  metricsCSV,
  type AnalysisOptions,
  type Region,
} from '../analysis/metrics';
import { computeDimensionlessSummary } from '../simulation/dimensionless';
import { fieldAtRun } from '../simulation/particles';
import { download } from '../io/session';
import { SeparationStudies } from './SeparationStudies';

const percent = (n: number | null) => (n == null ? '—' : `${(n * 100).toFixed(1)}%`);

function DensityMap({
  data,
  color,
  roi,
  label,
}: {
  data: number[];
  color: string;
  roi: Region;
  label: string;
}) {
  const n = Math.sqrt(data.length),
    max = Math.max(1e-30, ...data);
  return (
    <figure className="density-map">
      <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label}>
        <rect width={n} height={n} fill="#0e161d" />
        {data.map((v, i) =>
          v > 0 ? (
            <rect
              key={i}
              x={i % n}
              y={Math.floor(i / n)}
              width="1"
              height="1"
              fill={color}
              opacity={Math.sqrt(v / max)}
            />
          ) : null,
        )}
        <rect
          x={roi[0] * n}
          y={roi[1] * n}
          width={(roi[2] - roi[0]) * n}
          height={(roi[3] - roi[1]) * n}
          fill="none"
          stroke="#eef6f3"
          strokeWidth=".12"
        />
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function AnalysisTools({
  e,
  view,
  setView,
  comparison,
  setComparison,
  region,
  setRegion,
  field,
  options,
  onOptionsChange,
}: {
  e: Experiment;
  view: ViewSettings;
  setView: (v: ViewSettings) => void;
  comparison: string;
  setComparison: (s: string) => void;
  region: string;
  setRegion: (r: string) => void;
  field?: Field | null;
  options?: AnalysisOptions;
  onOptionsChange?: (options: AnalysisOptions) => void;
}) {
  const [local, setLocal] = useState<AnalysisOptions>(DEFAULT_ANALYSIS),
    o = options ?? local,
    edit = (patch: Partial<AnalysisOptions>) => {
      const next = { ...o, ...patch };
      setLocal(next);
      onOptionsChange?.(next);
    },
    sampleTime = e.playing ? Math.floor(e.time * 10) / 10 : e.time;

  const activeField = e.run
    ? e.run.config.drive.signal === 'sweep'
      ? fieldAtRun(e.run, sampleTime)
      : (field ?? fieldAtRun(e.run, sampleTime))
    : (field ?? null);

  const stats = useMemo(
    () => (e.run ? researchMetrics(e.run, sampleTime, activeField, o) : null),
    [e.run, sampleTime, activeField, o],
  );
  const timeline = useMemo(() => (e.run ? separationTimeline(e.run, o, 20) : []), [e.run, o]);
  const dimensionless = useMemo(
    () => computeDimensionlessSummary(e.config, activeField),
    [e.config, activeField],
  );
  const repeated = useMemo(() => repeatability(e.records, e.config, o), [e.records, e.config, o]);
  const name = (i: number) => `${PARTICLE_PRESETS[materialId(e.config.grains, i as 0 | 1)].label}`;

  return (
    <aside className="analysis-tools">
      <div className="panel-heading">
        <h2>정량 분리 분석</h2>
        <span>{stats ? `${stats.time.toFixed(2)} s` : '계산 대기'}</span>
      </div>
      <S
        label="분석 레이어"
        value={view.layer}
        options={[
          'material',
          'amplitude',
          'displacement',
          'contour',
          'zones',
          'species-density',
          'airflow',
          'trace',
          'contacts',
          'edge-loss',
          'density',
        ].map((id) => [id, layerLabels[id as keyof typeof layerLabels]])}
        onChange={(id) => setView({ ...view, layer: id as ViewSettings['layer'] })}
      />
      {view.layer === 'airflow' && (
        <div className="airflow-mode-panel">
          <S
            label="유동장 표현 (축약 모델)"
            value={view.airflowView ?? 'lagrangian'}
            options={[
              ['lagrangian', '라그랑주 평균 수송 u_L (경계층 내 → 배)'],
              ['eulerian', '오일러 평균 유속 u_E (경계층 내 → 마디)'],
              ['oscillating', '순간 진동 유동 u_1(t)'],
            ]}
            onChange={(v) =>
              setView({
                ...view,
                airflowView: v as ViewSettings['airflowView'],
              })
            }
          />
          <p className="help">
            EXPERIMENTAL APPROXIMATION · Stokes 경계층 δ=
            {(dimensionless.stokesLayerM * 1e6).toFixed(0)} µm. 오일러 평균과 라그랑주 수송 방향의
            반전을 비교하세요.
          </p>
        </div>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={view.showMode}
          onChange={(ev) =>
            setView({
              ...view,
              showMode: ev.target.checked,
              layer: ev.target.checked ? 'displacement' : 'material',
            })
          }
        />
        계산된 고유모드
      </label>
      {view.showMode && e.modal && (
        <>
          <S
            label="고유모드"
            value={view.mode}
            options={e.modal.frequencies.map((f, i) => [i, `${i + 1} · ${f.toFixed(2)} Hz`])}
            onChange={(v) => setView({ ...view, mode: +v })}
          />
          <p className="help">
            최대 변위 1 µm로 정규화한 형상입니다. 통계는 강제 응답을 사용합니다.
          </p>
        </>
      )}
      <label className="amplify-control">
        변위 표시 ×{view.gain}
        <input
          aria-label="변위 확대 배율"
          type="range"
          min="0"
          max="4000"
          step="50"
          value={view.gain}
          onChange={(ev) => setView({ ...view, gain: +ev.target.value })}
        />
      </label>
      <S
        label="궤적 관찰 영역"
        value={region}
        options={[
          ['center', '중앙 영역'],
          ['all', '판 전체'],
          ['left', '좌측 반판'],
          ['right', '우측 반판'],
        ]}
        onChange={setRegion}
      />

      {/* Dimensionless Physics Parameters */}
      <details className="dimensionless-panel" open>
        <summary>
          무차원 물리량 · Γ {dimensionless.maxGamma.toFixed(2)} · δ{' '}
          {(dimensionless.stokesLayerM * 1e6).toFixed(0)} µm
        </summary>
        <div className="dim-grid">
          {dimensionless.species.map((sp) => (
            <div key={sp.species} className="dim-card">
              <strong>
                {sp.label} ({(sp.diameterM * 1e6).toFixed(0)} µm)
              </strong>
              <dl>
                <div>
                  <dt>완화시간 τp</dt>
                  <dd>{(sp.relaxationTimeS * 1000).toFixed(1)} ms</dd>
                </div>
                <div>
                  <dt>Stokes 수 St</dt>
                  <dd>{sp.stokesNumber.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>입자 Re_p</dt>
                  <dd>{sp.particleReynolds.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>d / δ</dt>
                  <dd>{sp.boundaryLayerRatio.toFixed(2)}</dd>
                </div>
                {sp.bondNumber != null && (
                  <div>
                    <dt>응집 Bond 수</dt>
                    <dd>{sp.bondNumber.toFixed(2)}</dd>
                  </div>
                )}
              </dl>
              <small>{sp.regimeNote}</small>
            </div>
          ))}
        </div>
      </details>

      <div className="section-heading">
        <h3>조건과 분포</h3>
      </div>
      <S
        label="조건 비교"
        value={comparison}
        options={[
          ['', '현재 실험'],
          ...(e.run ? [['before', '초기 / 최종'] as [string, string]] : []),
          ...e.records.map((r) => [r.id, `현재 / ${r.name}`] as [string, string]),
        ]}
        onChange={setComparison}
      />
      <S
        label="집계 기준"
        value={o.basis}
        options={[
          ['count', '개수'],
          ['mass', '구형 등가 질량'],
        ]}
        onChange={(basis) => edit({ basis: basis as AnalysisOptions['basis'] })}
      />

      {stats ? (
        <>
          <div className="measurement-list">
            {stats.groups
              .filter((g) => g.count > 0)
              .map((g) => (
                <div key={g.species}>
                  <span>
                    {name(g.species)} · 잔존 {g.remainingCount.toLocaleString()}/
                    {g.count.toLocaleString()}개 · {(g.remainingMass * 1000).toFixed(3)} g
                  </span>
                  <strong>
                    {(g.meanDistance * 1000).toFixed(2)} <small>mm 이동</small>{' '}
                    {g.lostCount > 0 && (
                      <small className="loss-tag">이탈 {percent(g.lossFraction)}</small>
                    )}
                  </strong>
                  <dl className="band-metrics">
                    <div>
                      <dt>마디 집적</dt>
                      <dd>
                        {percent(g.initialNodeFraction)} → {percent(g.nodeFraction)}
                        {g.nodeAreaEnrichment != null && ` (${g.nodeAreaEnrichment.toFixed(2)}×)`}
                      </dd>
                    </div>
                    <div>
                      <dt>중간 영역</dt>
                      <dd>{percent(g.midFraction)}</dd>
                    </div>
                    <div>
                      <dt>배 집적</dt>
                      <dd>
                        {percent(g.initialAntinodeFraction)} → {percent(g.antinodeFraction)}
                        {g.antinodeAreaEnrichment != null &&
                          ` (${g.antinodeAreaEnrichment.toFixed(2)}×)`}
                      </dd>
                    </div>
                    <div>
                      <dt>초기 대비 TV</dt>
                      <dd>{g.distributionChange?.toFixed(3) ?? '—'}</dd>
                    </div>
                    {g.maxHopHeight > 0 && (
                      <div>
                        <dt>도약 높이</dt>
                        <dd>최대 {(g.maxHopHeight * 1000).toFixed(2)} mm</dd>
                      </div>
                    )}
                    <div>
                      <dt>경계 손실</dt>
                      <dd>
                        {g.lostCount}개 ({percent(g.lossMassFraction)})
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
          </div>

          {/* Node & Antinode Zone Purity / Recovery table */}
          {stats.bandAvailable && (
            <div className="zone-purity-box">
              <div className="zone-area-note">
                면적비: 마디 {percent(stats.zones.areaFractions?.nodeArea ?? null)} · 중간{' '}
                {percent(stats.zones.areaFractions?.midArea ?? null)} · 배{' '}
                {percent(stats.zones.areaFractions?.antinodeArea ?? null)}
              </div>
              <table className="zone-table">
                <thead>
                  <tr>
                    <th>영역</th>
                    <th>{name(0)} 순도/회수</th>
                    <th>{name(1)} 순도/회수</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>마디</td>
                    <td>
                      {percent(stats.zones.node.species[0].purity)} /{' '}
                      {percent(stats.zones.node.species[0].recovery)}
                    </td>
                    <td>
                      {percent(stats.zones.node.species[1].purity)} /{' '}
                      {percent(stats.zones.node.species[1].recovery)}
                    </td>
                  </tr>
                  <tr>
                    <td>배</td>
                    <td>
                      {percent(stats.zones.antinode.species[0].purity)} /{' '}
                      {percent(stats.zones.antinode.species[0].recovery)}
                    </td>
                    <td>
                      {percent(stats.zones.antinode.species[1].purity)} /{' '}
                      {percent(stats.zones.antinode.species[1].recovery)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {!stats.bandAvailable && (
            <p className="help">응답 진폭이 0이므로 마디·배 비율을 정의하지 않습니다.</p>
          )}
          <div className="distribution-stat">
            <span>입자군 간 분포 TV</span>
            <strong>
              {stats.initialSpeciesDistance?.toFixed(3) ?? '—'} →{' '}
              {stats.speciesDistance?.toFixed(3) ?? '—'}
            </strong>
          </div>

          {/* Real Data Separation Time-Evolution SVG Graph */}
          {timeline.length >= 2 && (
            <figure className="timeline-chart">
              <svg viewBox="0 0 260 96" role="img" aria-label="시간별 분리도 변화 그래프">
                <rect x="26" y="8" width="226" height="64" fill="#111820" />
                {[0, 0.5, 1].map((v) => (
                  <g key={v}>
                    <line
                      x1="26"
                      x2="252"
                      y1={72 - v * 64}
                      y2={72 - v * 64}
                      stroke="#2a3642"
                      strokeDasharray={v === 0 ? undefined : '2 2'}
                    />
                    <text x="22" y={75 - v * 64} textAnchor="end" fontSize="8" fill="#8b9aa7">
                      {v.toFixed(1)}
                    </text>
                  </g>
                ))}
                <path
                  fill="none"
                  stroke="#70b9bd"
                  strokeWidth="1.7"
                  d={timeline
                    .map((pt, i) => {
                      const x = 26 + (i / (timeline.length - 1)) * 226;
                      const y = 72 - Math.max(0, Math.min(1, pt.speciesDistance ?? 0)) * 64;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <path
                  fill="none"
                  stroke="#e2a84b"
                  strokeWidth="1.3"
                  d={timeline
                    .map((pt, i) => {
                      const x = 26 + (i / (timeline.length - 1)) * 226;
                      const y = 72 - Math.max(0, Math.min(1, pt.nodeFracA ?? 0)) * 64;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <path
                  fill="none"
                  stroke="#52b788"
                  strokeWidth="1.3"
                  d={timeline
                    .map((pt, i) => {
                      const x = 26 + (i / (timeline.length - 1)) * 226;
                      const y = 72 - Math.max(0, Math.min(1, pt.antinodeFracB ?? 0)) * 64;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <text x="139" y="88" textAnchor="middle" fontSize="8" fill="#9fb0bd">
                  0 → {timeline.at(-1)!.time.toFixed(1)} s · 청록=TV · 황색={name(0)}마디 · 녹색=
                  {name(1)}배
                </text>
              </svg>
            </figure>
          )}

          <div className="density-pair">
            {stats.groups
              .filter((g) => g.count > 0)
              .map((g) => (
                <DensityMap
                  key={g.species}
                  label={`${name(g.species)} 공간 밀도`}
                  data={o.basis === 'mass' ? g.massDensity : g.density}
                  color={g.species ? '#52b788' : '#e2a84b'}
                  roi={o.roi}
                />
              ))}
          </div>
          <p className="help">
            {o.bins}×{o.bins} 격자 · 잔존 입자 기준. TV=0(동일 분포) ~ 1(완전 분리). 이탈 입자는
            초기 분모에 유지됩니다.
          </p>
          <details className="analysis-definition">
            <summary>마디·배의 집계 기준</summary>
            <label>
              마디 주변: 최대 진폭의 {Math.round(o.nodeThreshold * 100)}% 이하
              <input
                aria-label="마디 진폭 기준"
                type="range"
                min=".01"
                max=".4"
                step=".01"
                value={o.nodeThreshold}
                onChange={(ev) => edit({ nodeThreshold: +ev.target.value })}
              />
            </label>
            <label>
              배 주변: 최대 진폭의 {Math.round(o.antinodeThreshold * 100)}% 이상
              <input
                aria-label="배 진폭 기준"
                type="range"
                min=".5"
                max=".99"
                step=".01"
                value={o.antinodeThreshold}
                onChange={(ev) => edit({ antinodeThreshold: +ev.target.value })}
              />
            </label>
            <p className="help">
              같은 시점의 FEM 진폭장으로 초기·현재 위치를 분류합니다. 분모는 해당 입자군의 초기 투입{' '}
              {o.basis === 'mass' ? '총질량' : '개수'}입니다.
            </p>
          </details>
          <details className="roi-analysis" open>
            <summary>회수 구역</summary>
            <S
              label="회수 대상"
              value={o.targetSpecies}
              options={[
                [0, `첫째 · ${name(0)}`],
                [1, `둘째 · ${name(1)}`],
              ]}
              onChange={(v) => edit({ targetSpecies: +v as 0 | 1 })}
            />
            <div className="field-grid roi-fields">
              {['x 시작', 'y 시작', 'x 끝', 'y 끝'].map((label, i) => (
                <label key={label}>
                  {label} (%)
                  <input
                    aria-label={`회수 구역 ${label}`}
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={+(o.roi[i] * 100).toFixed(1)}
                    onChange={(ev) => {
                      const roi = [...o.roi] as Region;
                      roi[i] = +ev.target.value / 100;
                      if (roi[0] < roi[2] && roi[1] < roi[3] && roi.every((v) => v >= 0 && v <= 1))
                        edit({ roi });
                    }}
                  />
                </label>
              ))}
            </div>
            <dl className="roi-results">
              <div>
                <dt>순도</dt>
                <dd>{percent(stats.roi.purity)}</dd>
              </div>
              <div>
                <dt>회수율</dt>
                <dd>{percent(stats.roi.recovery)}</dd>
              </div>
              <div>
                <dt>초기 순도</dt>
                <dd>{percent(stats.roi.initialPurity)}</dd>
              </div>
            </dl>
            <p className="help">
              순도 = 구역 내 대상 / 구역 내 전체. 회수율 = 구역 내 대상 / 초기 투입 대상.{' '}
              {o.basis === 'mass' ? '질량' : '개수'} 기준이며 빈 구역은 —로 표시합니다.
            </p>
          </details>
          <details>
            <summary>반복 실험 편차</summary>
            <p className="help">
              같은 조건 기록 {repeated.records}개 · 서로 다른 시드 {repeated.independentSeeds}개.
              같은 시드는 독립 표본에서 제외합니다.
            </p>
            {repeated.groups.map((g) =>
              g.meanDistance?.sampleDeviation != null ? (
                <p className="repeat-stat" key={g.species}>
                  {name(g.species)} 평균 이동 {(g.meanDistance.mean * 1000).toFixed(3)} ±{' '}
                  {(g.meanDistance.sampleDeviation * 1000).toFixed(3)} mm (표본 SD, n=
                  {g.meanDistance.n})
                </p>
              ) : null,
            )}
          </details>
          <button
            className="secondary"
            onClick={() => download(metricsCSV(stats), 'chladni-analysis.csv', 'text/csv')}
          >
            분석 CSV 저장
          </button>
          <p className="help">
            직접 적분한 입자만 집계합니다. 분리되지 않은 결과도 조작 없이 그대로 표시합니다.
          </p>
        </>
      ) : (
        <p className="help">
          입자 실험을 실행하면 마디·배 순도/회수율, TV 분리도, 시간 변화 및 경계 이탈을 분석할 수
          있습니다.
        </p>
      )}

      <SeparationStudies e={e} analysisOptions={o} />

      <details className="advanced-settings">
        <summary>추가 분석 레이어</summary>
        <S
          label="고급 레이어"
          value={view.layer}
          options={Object.entries(layerLabels)}
          onChange={(v) => setView({ ...view, layer: v as ViewSettings['layer'] })}
        />
      </details>
    </aside>
  );
}
