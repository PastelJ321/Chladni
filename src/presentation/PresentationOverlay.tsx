import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  FileText,
  EyeOff,
  Eye,
  Camera,
  Download,
  X,
} from 'lucide-react';
import type { Experiment } from '../experiment/useExperiment';
import type { Field, RecordEntry, ViewSettings } from '../experiment/types';
import { PRESENTATION_CHAPTERS, type PresentationChapter } from './chapters';
import type { Bookmark } from './session';
import { researchMetrics, separationTimeline, type AnalysisOptions } from '../analysis/metrics';
import { computeDimensionlessSummary } from '../simulation/dimensionless';
import { PARTICLE_PRESETS, materialId } from '../particles/presets';
import { particleGroup } from '../experiment/config';
import { fieldAtRun } from '../simulation/particles';

const pct = (v: number | null | undefined) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);

export function PresentationOverlay({
  e,
  view,
  setView,
  field,
  analysisOptions,
  bookmarks,
  chapterIndex,
  onSelectChapter,
  autoAdvance,
  onToggleAutoAdvance,
  chapterDurations,
  onChangeDuration,
  onLoadRecord,
  onRecallBookmark,
  onCapturePNG,
  onExportPackage,
  onOpenDirector,
  onExit,
}: {
  e: Experiment;
  view: ViewSettings;
  setView: (v: ViewSettings) => void;
  field: Field | null;
  analysisOptions: AnalysisOptions;
  bookmarks: Bookmark[];
  chapterIndex: number;
  onSelectChapter: (idx: number) => void;
  autoAdvance: boolean;
  onToggleAutoAdvance: () => void;
  chapterDurations: Record<string, number>;
  onChangeDuration: (id: string, sec: number) => void;
  onLoadRecord: (r: RecordEntry) => void;
  onRecallBookmark: (id: string) => void;
  onCapturePNG: () => void;
  onExportPackage: () => void;
  onOpenDirector: () => void;
  onExit: () => void;
}) {
  const [showNotes, setShowNotes] = useState(false);
  const [hideHud, setHideHud] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const chapter: PresentationChapter =
    PRESENTATION_CHAPTERS[Math.max(0, Math.min(PRESENTATION_CHAPTERS.length - 1, chapterIndex))];
  const duration = chapterDurations[chapter.id] ?? chapter.defaultDuration;

  useEffect(() => {
    setElapsed(0);
  }, [chapterIndex]);

  useEffect(() => {
    if (!autoAdvance) return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= duration) {
          if (chapterIndex < PRESENTATION_CHAPTERS.length - 1) {
            onSelectChapter(chapterIndex + 1);
            return 0;
          }
          onToggleAutoAdvance();
          return duration;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => clearInterval(timer);
  }, [autoAdvance, duration, chapterIndex, onSelectChapter, onToggleAutoAdvance]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement).matches('input,select,textarea')) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') {
        ev.preventDefault();
        if (chapterIndex < PRESENTATION_CHAPTERS.length - 1) onSelectChapter(chapterIndex + 1);
      } else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') {
        ev.preventDefault();
        if (chapterIndex > 0) onSelectChapter(chapterIndex - 1);
      } else if (ev.key === 'n' || ev.key === 'N') {
        setShowNotes((v) => !v);
      } else if (ev.key === 'h' || ev.key === 'H') {
        setHideHud((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chapterIndex, onSelectChapter]);

  const stats = useMemo(() => {
    if (!e.run) return null;
    const t = e.time || e.run.config.drive.duration;
    return researchMetrics(e.run, t, fieldAtRun(e.run, t), analysisOptions);
  }, [e.run, e.time, analysisOptions]);

  const timeline = useMemo(
    () =>
      e.run && chapter.cardKind === 'analytics'
        ? separationTimeline(e.run, analysisOptions, 16)
        : [],
    [e.run, chapter.cardKind, analysisOptions],
  );

  const dim = useMemo(() => computeDimensionlessSummary(e.config, field), [e.config, field]);

  const grpA = particleGroup(e.config.grains, 0),
    grpB = particleGroup(e.config.grains, 1);
  const nameA = grpA.label ?? PARTICLE_PRESETS[materialId(e.config.grains, 0)].label;
  const nameB = grpB.label ?? PARTICLE_PRESETS[materialId(e.config.grains, 1)].label;

  if (hideHud) {
    return (
      <div className="presentation-minimal-bar">
        <button className="glass" onClick={() => setHideHud(false)} aria-label="발표 UI 표시">
          <Eye size={14} /> UI 표시 (H)
        </button>
        <button className="glass" onClick={onExit}>
          <X size={14} /> 발표 종료
        </button>
      </div>
    );
  }

  return (
    <div className="presentation-director-layer" role="region" aria-label="발표 디렉터">
      {/* Top chapter header */}
      <div className="presentation-header glass">
        <div className="presentation-title-block">
          <div className="presentation-badges">
            <span className="chapter-code">{chapter.code} / 10</span>
            <span className={`origin-badge origin-${chapter.dataOrigin.toLowerCase()}`}>
              {chapter.originLabel}
            </span>
          </div>
          <h2>{chapter.title}</h2>
          <p>{chapter.subtitle}</p>
        </div>
        <div className="presentation-header-actions">
          <button onClick={() => setShowNotes((v) => !v)} aria-pressed={showNotes}>
            <FileText size={14} /> 발표자 노트
          </button>
          <button onClick={() => setHideHud(true)} title="UI 숨기기 (H)">
            <EyeOff size={14} /> UI 숨김
          </button>
          <button onClick={onCapturePNG} title="긴급 정적 PNG 저장">
            <Camera size={14} /> PNG
          </button>
          <button onClick={onExportPackage} title="발표 패키지 저장">
            <Download size={14} /> 패키지
          </button>
          <button className="exit-btn" onClick={onExit}>
            <X size={14} /> 발표 종료
          </button>
        </div>
      </div>

      {/* Right contextual scientific card */}
      <aside className="presentation-card glass" aria-label="챕터 과학 데이터">
        <ul>
          {chapter.keyPoints.map((pt, i) => (
            <li key={i}>{pt}</li>
          ))}
        </ul>

        {chapter.cardKind === 'particles' && (
          <div className="pres-data-table">
            <table>
              <thead>
                <tr>
                  <th>물성</th>
                  <th>{nameA}</th>
                  <th>{nameB}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>입경</td>
                  <td>
                    {(grpA.diameter * 1e6).toFixed(0)} µm
                    <small>{grpA.provenance?.diameter?.status ?? 'LITERATURE'}</small>
                  </td>
                  <td>
                    {grpB.pending?.includes('diameter')
                      ? '미측정 (UNKNOWN)'
                      : `${(grpB.diameter * 1e6).toFixed(0)} µm`}
                    <small>{grpB.provenance?.diameter?.status ?? 'ASSUMED'}</small>
                  </td>
                </tr>
                <tr>
                  <td>진밀도</td>
                  <td>{grpA.density} kg/m³</td>
                  <td>{grpB.pending?.includes('density') ? 'UNKNOWN' : `${grpB.density} kg/m³`}</td>
                </tr>
                <tr>
                  <td>벌크밀도</td>
                  <td>{grpA.bulkDensity ?? '—'} kg/m³</td>
                  <td>{grpB.bulkDensity ?? '—'} kg/m³</td>
                </tr>
                <tr>
                  <td>구형도 ψ</td>
                  <td>{grpA.sphericity?.toFixed(2) ?? '—'}</td>
                  <td>{grpB.sphericity?.toFixed(2) ?? '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {chapter.cardKind === 'inverse' && (
          <div className="pres-airflow-controls">
            <div className="pres-kv">
              <span>최대 Γ: {dim.maxGamma.toFixed(2)}</span>
              <span>Stokes 경계층 δ: {(dim.stokesLayerM * 1e6).toFixed(0)} µm</span>
            </div>
            <div className="pres-toggle-row">
              {(
                [
                  ['lagrangian', '라그랑주 (→배)'],
                  ['eulerian', '오일러 (→마디)'],
                  ['oscillating', '순간 진동'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  aria-pressed={(view.airflowView ?? 'lagrangian') === mode}
                  onClick={() => setView({ ...view, layer: 'airflow', airflowView: mode })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {chapter.cardKind === 'analytics' && (
          <div className="pres-analytics">
            {stats ? (
              <>
                <div className="pres-metrics-grid">
                  <div>
                    <span>공간 TV 분리도</span>
                    <strong>{stats.speciesDistance?.toFixed(3) ?? '—'}</strong>
                  </div>
                  <div>
                    <span>마디 {nameA} 순도</span>
                    <strong>{pct(stats.zones.node.species[0].purity)}</strong>
                  </div>
                  <div>
                    <span>배 {nameB} 순도</span>
                    <strong>{pct(stats.zones.antinode.species[1].purity)}</strong>
                  </div>
                  <div>
                    <span>경계 이탈 손실</span>
                    <strong>{pct(stats.lossFraction)}</strong>
                  </div>
                </div>
                {timeline.length >= 2 && (
                  <svg
                    className="pres-mini-chart"
                    viewBox="0 0 260 92"
                    role="img"
                    aria-label="분리도 시간 변화 그래프"
                  >
                    <rect x="26" y="8" width="224" height="64" fill="#10171f" rx="2" />
                    {[0, 0.5, 1].map((v) => (
                      <line
                        key={v}
                        x1="26"
                        x2="250"
                        y1={72 - v * 64}
                        y2={72 - v * 64}
                        stroke="#283542"
                        strokeDasharray="2 2"
                      />
                    ))}
                    <path
                      fill="none"
                      stroke="#70b9bd"
                      strokeWidth="1.8"
                      d={timeline
                        .map((pt, i) => {
                          const x = 26 + (i / Math.max(1, timeline.length - 1)) * 224;
                          const y = 72 - Math.max(0, Math.min(1, pt.speciesDistance ?? 0)) * 64;
                          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                    <path
                      fill="none"
                      stroke="#e2a84b"
                      strokeWidth="1.4"
                      d={timeline
                        .map((pt, i) => {
                          const x = 26 + (i / Math.max(1, timeline.length - 1)) * 224;
                          const y = 72 - Math.max(0, Math.min(1, pt.nodeFracA ?? 0)) * 64;
                          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                    <path
                      fill="none"
                      stroke="#52b788"
                      strokeWidth="1.4"
                      d={timeline
                        .map((pt, i) => {
                          const x = 26 + (i / Math.max(1, timeline.length - 1)) * 224;
                          const y = 72 - Math.max(0, Math.min(1, pt.antinodeFracB ?? 0)) * 64;
                          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                    <text x="22" y="13" textAnchor="end" fill="#8b9aa7" fontSize="8">
                      1.0
                    </text>
                    <text x="22" y="74" textAnchor="end" fill="#8b9aa7" fontSize="8">
                      0
                    </text>
                    <text x="138" y="86" textAnchor="middle" fill="#9fb0bd" fontSize="8">
                      시간(s) · 청록=TV · 황색={nameA}마디 · 녹색={nameB}배
                    </text>
                  </svg>
                )}
              </>
            ) : (
              <p className="help">
                저장된 실험 기록을 선택하거나 실험을 계산하면 실제 분리 지표와 시간 그래프가
                표시됩니다.
              </p>
            )}
          </div>
        )}

        {chapter.cardKind === 'observations' && (
          <div className="pres-obs-list">
            {(e.config.device?.observations ?? []).map((o) => (
              <div key={o.id} className="pres-obs-item">
                <strong>
                  {o.particle}
                  {o.frequency.value != null ? ` · ${o.frequency.value} Hz` : ' · 주파수 미기록'}
                </strong>
                <span>
                  {o.reproduced === 'no'
                    ? '재현 실패'
                    : o.reproduced === 'yes'
                      ? '재현됨'
                      : '확인 전'}
                </span>
                <p>{o.description}</p>
              </div>
            ))}
          </div>
        )}

        {chapter.cardKind === 'conclusion' && (
          <div className="pres-disclaimer">
            시뮬레이션 계산 결과 ≠ 실제 실험 분리 입증. 실측 보정 전 연구 탐색 모델임을 명확히
            유지합니다.
          </div>
        )}
      </aside>

      {/* Presenter notes drawer */}
      {showNotes && (
        <div className="presentation-notes glass" role="note" aria-label="발표자 노트">
          <div className="notes-head">
            <strong>발표자 노트 — {chapter.code}</strong>
            <label>
              챕터 시간(s)
              <input
                type="number"
                min="4"
                max="120"
                value={duration}
                onChange={(ev) => onChangeDuration(chapter.id, Math.max(4, +ev.target.value || 10))}
              />
            </label>
          </div>
          <p>{chapter.presenterNotes}</p>
        </div>
      )}

      {/* Bottom 16:9 presentation transport shelf */}
      <div className="presentation-shelf glass">
        <button
          aria-label="이전 챕터"
          disabled={chapterIndex <= 0}
          onClick={() => onSelectChapter(chapterIndex - 1)}
        >
          <ChevronLeft size={15} /> 이전
        </button>
        <select
          aria-label="발표 챕터 선택"
          value={chapterIndex}
          onChange={(ev) => onSelectChapter(+ev.target.value)}
        >
          {PRESENTATION_CHAPTERS.map((c) => (
            <option key={c.id} value={c.index}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
        <button
          aria-label="다음 챕터"
          disabled={chapterIndex >= PRESENTATION_CHAPTERS.length - 1}
          onClick={() => onSelectChapter(chapterIndex + 1)}
        >
          다음 <ChevronRight size={15} />
        </button>
        <button aria-pressed={autoAdvance} onClick={onToggleAutoAdvance} title="챕터 자동 진행">
          {autoAdvance ? <Pause size={14} /> : <Play size={14} />}
          {autoAdvance ? `${Math.max(0, duration - elapsed).toFixed(0)}s` : '자동 재생'}
        </button>
        <select
          aria-label="발표 기록"
          disabled={!e.records.some((r) => r.run)}
          value=""
          onChange={(ev) => {
            const r = e.records.find((r) => r.id === ev.target.value);
            if (r) onLoadRecord(r);
          }}
        >
          <option value="">저장 결과 불러오기</option>
          {e.records
            .filter((r) => r.run)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.config.drive.frequency.toFixed(1)} Hz
              </option>
            ))}
        </select>
        <button onClick={onOpenDirector}>장면 연출</button>
        <select
          aria-label="발표 카메라 시점"
          value=""
          onChange={(ev) => onRecallBookmark(ev.target.value)}
        >
          <option value="">저장 시점</option>
          {bookmarks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
