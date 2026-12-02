import type { Experiment } from '../experiment/useExperiment';
import type { AnalysisOptions } from '../analysis/metrics';
import type { ParametricStudyKind, ParametricStudyReport } from '../simulation/sweeps';
import { download } from '../io/session';
import { pendingParticles } from '../particles/presets';

const pct = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);

function studyToCSV(report: ParametricStudyReport): string {
  const header =
    'study_kind,model,case_id,label,parameter,unit,max_gamma,species_tv,tv_change,node_frac_a,antinode_frac_b,node_purity_a,antinode_purity_b,node_recovery_a,antinode_recovery_b,loss_fraction,data_origin';
  const rows = report.cases.map((c) =>
    [
      report.kind,
      report.model,
      c.id,
      `"${c.label.replace(/"/g, '""')}"`,
      c.parameterValue ?? '',
      c.parameterUnit ?? '',
      c.maxGamma.toFixed(4),
      c.speciesDistance ?? '',
      c.speciesDistanceChange ?? '',
      c.nodeFracA ?? '',
      c.antinodeFracB ?? '',
      c.nodePurityA ?? '',
      c.antinodePurityB ?? '',
      c.nodeRecoveryA ?? '',
      c.antinodeRecoveryB ?? '',
      c.lossFraction,
      c.dataOrigin ?? '',
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

const STUDY_BUTTONS: { kind: ParametricStudyKind; label: string; hint: string }[] = [
  {
    kind: 'ablation',
    label: '물리 기작 Ablation',
    hint: '공기 유동·DEM·구름·응집·기울기·경계 ON/OFF 비교',
  },
  { kind: 'frequency', label: '주파수 스윕 분리', hint: '모드 주파수별 분리도·손실률 계산' },
  { kind: 'amplitude', label: '진폭 스윕 (Γ 전이)', hint: '저가속 구름↔고진폭 도약 전이 탐색' },
  { kind: 'size-b', label: '둘째 입경 스윕', hint: '40–500 µm 입경 변화에 따른 St·분리 변화' },
  { kind: 'seeds', label: '5-시드 반복성 검증', hint: '독립 난수 시드 5회 반복 평균 ± 표준편차' },
  {
    kind: 'apparatus',
    label: '장치 조건 민감도',
    hint: '수평·기울기·편심·저강성·보강 구조 5종 비교',
  },
  {
    kind: 'separation-map',
    label: '주파수×진폭 분리 지도',
    hint: '계산된 격자만 채우는 2D 분리 가능성 지도',
  },
];

export function SeparationStudies({
  e,
  analysisOptions,
}: {
  e: Experiment;
  analysisOptions: AnalysisOptions;
}) {
  const report = e.studyReport;
  const blocked = e.busy || pendingParticles(e.config.grains);

  return (
    <details className="separation-studies">
      <summary>매개변수 스윕 · Ablation · 분리 지도</summary>
      <p className="help">
        실제 Worker 물리 엔진으로 조건군을 순차 계산합니다. 계산하지 않은 영역에 가상 수치를 채우지
        않습니다.
      </p>
      <div className="study-button-grid">
        {STUDY_BUTTONS.map((b) => (
          <button
            key={b.kind}
            disabled={blocked}
            title={b.hint}
            onClick={() => e.runStudy(b.kind, analysisOptions)}
          >
            {b.label}
          </button>
        ))}
      </div>

      {report && (
        <div className="study-report">
          <div className="study-report-head">
            <strong>{report.title}</strong>
            <small>
              {report.model} · {report.particleCount}개 · {report.durationS}s
            </small>
          </div>

          {report.kind === 'separation-map' && report.rows && report.cols ? (
            <div className="separation-map-wrap">
              <table className="separation-map-table">
                <thead>
                  <tr>
                    <th>
                      {report.rowLabel} \ {report.colLabel}
                    </th>
                    {report.cols.map((f) => (
                      <th key={f}>{f.toFixed(0)} Hz</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((um) => (
                    <tr key={um}>
                      <th>{um} µm</th>
                      {report.cols!.map((f) => {
                        const cell = report.cases.find(
                          (c) => c.rowValue === um && c.colValue === f,
                        );
                        if (!cell) {
                          return (
                            <td key={f} className="uncomputed">
                              미계산
                            </td>
                          );
                        }
                        const tv = cell.speciesDistance ?? 0;
                        const alpha = Math.min(0.85, Math.max(0.1, tv));
                        return (
                          <td
                            key={f}
                            style={{ backgroundColor: `rgba(82, 183, 136, ${alpha.toFixed(2)})` }}
                            title={`Γ=${cell.maxGamma.toFixed(2)}, 손실=${pct(cell.lossFraction)}`}
                          >
                            <strong>{cell.speciesDistance?.toFixed(2) ?? '—'}</strong>
                            <small>Γ {cell.maxGamma.toFixed(1)}</small>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="study-table-wrap">
              <table className="study-table">
                <thead>
                  <tr>
                    <th>조건</th>
                    <th>Γ</th>
                    <th>TV</th>
                    <th>A마디</th>
                    <th>B배</th>
                    <th>손실</th>
                  </tr>
                </thead>
                <tbody>
                  {report.cases.map((c) => (
                    <tr key={c.id}>
                      <td>{c.label}</td>
                      <td>{c.maxGamma.toFixed(1)}</td>
                      <td>{c.speciesDistance?.toFixed(3) ?? '—'}</td>
                      <td>{pct(c.nodeFracA)}</td>
                      <td>{pct(c.antinodeFracB)}</td>
                      <td>{pct(c.lossFraction)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.summary && (
            <p className="help">
              n={report.summary.n} · 평균 TV {report.summary.meanTV?.toFixed(3) ?? '—'}
              {report.summary.sdTV != null ? ` ± ${report.summary.sdTV.toFixed(3)} (SD)` : ''} ·
              평균 경계 손실 {pct(report.summary.meanLoss)}
            </p>
          )}
          <div className="study-actions">
            <button
              className="secondary"
              onClick={() =>
                download(studyToCSV(report), `chladni-study-${report.kind}.csv`, 'text/csv')
              }
            >
              연구 결과 CSV 저장
            </button>
          </div>
        </div>
      )}
    </details>
  );
}
