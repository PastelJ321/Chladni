import type { Sweep } from '../experiment/types';
import { useId } from 'react';

export interface MeasuredPoint {
  frequency: number;
  amplitude: number;
}

export function ResponsePlot({
  sweep,
  frequency,
  onSelect,
  measured = [],
  absolute = false,
}: {
  sweep: Sweep | null;
  frequency: number;
  onSelect: (f: number) => void;
  measured?: MeasuredPoint[];
  absolute?: boolean;
}) {
  const id = useId();
  const points = sweep?.points ?? [],
    min = points[0]?.frequency ?? 0,
    max = points.at(-1)?.frequency ?? 1600,
    peak = Math.max(1e-12, ...points.map((p) => p.rms), ...measured.map((p) => p.amplitude)),
    bottom = Math.log10(peak) - 4;

  const x = (f: number) => 52 + ((f - min) / Math.max(1, max - min)) * 622,
    y = (a: number) =>
      126 - ((Math.max(bottom, Math.log10(Math.max(1e-30, a))) - bottom) / 4) * 100;

  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.frequency)},${y(p.rms)}`).join(' ');
  const areaPath = points.length
    ? `${path} L${x(points.at(-1)!.frequency)},126 L${x(points[0].frequency)},126 Z`
    : '';
  const measuredPath = measured
    .map((p, i) => `${i ? 'L' : 'M'}${x(p.frequency)},${y(p.amplitude)}`)
    .join(' ');
  const curX = Math.max(52, Math.min(674, x(frequency)));
  const selected = points.findIndex((p) => Math.abs(p.frequency - frequency) < 0.0001);

  return (
    <section className="response-panel">
      <div className="chart-header">
        <div>
          <h3>주파수 응답</h3>
          <span>질량 가중 {absolute ? '절대' : '상대'} RMS 변위 · 로그 축 (µm)</span>
        </div>
        <div className="chart-legend">
          <output className="chart-readout" aria-label="선택 주파수">
            {frequency.toFixed(2)} <small>Hz</small>
          </output>
          <span>
            <i className="fem" />
            FEM
          </span>
          {measured.length > 0 && (
            <span>
              <i className="measured" />
              실측
            </span>
          )}
          <span className="source-tag">FEM 계산</span>
        </div>
      </div>
      <svg
        className="response-chart"
        viewBox="0 0 700 156"
        role="img"
        aria-label="주파수 응답 곡선"
        tabIndex={sweep ? 0 : undefined}
        onKeyDown={(e) => {
          if (!points.length || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
          e.preventDefault();
          const nearest =
            selected >= 0
              ? selected
              : points.reduce(
                  (best, p, i) =>
                    Math.abs(p.frequency - frequency) < Math.abs(points[best].frequency - frequency)
                      ? i
                      : best,
                  0,
                );
          const index =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? points.length - 1
                : Math.max(
                    0,
                    Math.min(points.length - 1, nearest + (e.key === 'ArrowRight' ? 1 : -1)),
                  );
          onSelect(points[index].frequency);
        }}
        onClick={(e) => {
          if (!points.length) return;
          // Account for SVG letterboxing when the plot reaches its maximum height.
          const matrix = e.currentTarget.getScreenCTM();
          if (!matrix) return;
          const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()).x;
          const f = min + Math.max(0, Math.min(1, (pos - 52) / 622)) * (max - min);
          onSelect(
            points.reduce((a, b) => (Math.abs(b.frequency - f) < Math.abs(a.frequency - f) ? b : a))
              .frequency,
          );
        }}
      >
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x="51" y="23" width="624" height="105" />
          </clipPath>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#70b9bd" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#70b9bd" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <rect x="52" y="24" width="622" height="102" fill="#12181e" />
        <text x="52" y="14">
          µm
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="52"
              x2="674"
              y1={26 + i * 25}
              y2={26 + i * 25}
              stroke="#34404a"
              strokeDasharray={i === 4 ? undefined : '2 3'}
            />
            <text x="45" y={30 + i * 25} textAnchor="end">
              {((peak * 1e6) / 10 ** i).toPrecision(2)}
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((u) => {
          const f = min + u * (max - min);
          return (
            <g key={u}>
              <line x1={x(f)} x2={x(f)} y1="26" y2="126" stroke="#29343e" />
              <text x={x(f)} y="146" textAnchor="middle">
                {f.toFixed(0)} Hz
              </text>
            </g>
          );
        })}
        <g clipPath={`url(#${id}-clip)`}>
          {areaPath && <path d={areaPath} fill={`url(#${id}-fill)`} />}
          {path && <path d={path} fill="none" stroke="#8dc9cb" strokeWidth="1.5" />}
          {measuredPath && (
            <path
              d={measuredPath}
              fill="none"
              stroke="#d9a152"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
          )}
          <line
            x1={curX}
            x2={curX}
            y1="22"
            y2="128"
            stroke="#73dce8"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          {sweep?.peaks.map((p) => (
            <g key={p.frequency}>
              <circle cx={x(p.frequency)} cy={y(p.rms)} r="5.5" fill="rgba(62,194,211,0.18)" />
              <circle cx={x(p.frequency)} cy={y(p.rms)} r="2.6" fill="#73dce8" />
            </g>
          ))}
          {selected >= 0 && (
            <circle
              className="selected-sample"
              cx={curX}
              cy={y(points[selected].rms)}
              r="3.5"
              fill="#d9ad70"
              stroke="#171e25"
              strokeWidth="1.5"
            />
          )}
        </g>
        {!sweep && (
          <text x="363" y="80" textAnchor="middle">
            판 해석을 실행하면 응답 곡선이 나타납니다.
          </text>
        )}
      </svg>
      <div className="peak-list">
        <span>공진 후보</span>
        {sweep?.peaks.slice(0, 6).map((p) => (
          <button
            key={p.frequency}
            aria-pressed={Math.abs(frequency - p.frequency) < 0.05}
            onClick={() => onSelect(p.frequency)}
          >
            {p.frequency.toFixed(1)} Hz
          </button>
        ))}
        {sweep && !sweep.peaks.length && <span>범위 내 피크 없음</span>}
      </div>
    </section>
  );
}
