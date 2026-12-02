import type { Config, Field, RecordEntry, Run } from '../experiment/types';
import { fieldAtRun, frameAt } from '../simulation/particles';
import { sampleGrid } from '../solver/response';

export type Region = [number, number, number, number];
export interface AnalysisOptions {
  nodeThreshold: number;
  antinodeThreshold: number;
  roi: Region;
  targetSpecies: 0 | 1;
  basis: 'count' | 'mass';
  bins: number;
}
export const DEFAULT_ANALYSIS: AnalysisOptions = {
  nodeThreshold: 0.15,
  antinodeThreshold: 0.8,
  roi: [0.25, 0.25, 0.75, 0.75],
  targetSpecies: 0,
  basis: 'count',
  bins: 16,
};
export function validRegion(r: Region): boolean {
  return (
    r.length === 4 &&
    r.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
    r[0] < r[2] &&
    r[1] < r[3]
  );
}
export function inRegion(x: number, y: number, r: Region) {
  return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
}
function ratio(n: number, d: number): number | null {
  return d > 0 ? n / d : null;
}
export function totalVariation(a: ArrayLike<number>, b: ArrayLike<number>): number | null {
  if (a.length !== b.length) throw Error('밀도 격자의 크기가 다릅니다.');
  let sumA = 0,
    sumB = 0;
  for (let i = 0; i < a.length; i++) {
    sumA += a[i];
    sumB += b[i];
  }
  if (!sumA || !sumB) return null;
  let distance = 0;
  for (let i = 0; i < a.length; i++) distance += Math.abs(a[i] / sumA - b[i] / sumB);
  return distance / 2;
}

/** Compute area fractions of node, intermediate, and antinode zones directly on the FEM field. */
export function fieldZoneAreaFractions(
  field: Field | null,
  nodeThreshold: number,
  antinodeThreshold: number,
): { nodeArea: number; midArea: number; antinodeArea: number } | null {
  if (!field || !Number.isFinite(field.peak) || field.peak <= 1e-20) return null;
  const samples = 40;
  let node = 0,
    mid = 0,
    anti = 0;
  const total = samples * samples;
  for (let iy = 0; iy < samples; iy++) {
    const y = (iy + 0.5) / samples;
    for (let ix = 0; ix < samples; ix++) {
      const x = (ix + 0.5) / samples;
      const a = sampleGrid(field.amplitude, field.size, x, y) / field.peak;
      if (a <= nodeThreshold) node++;
      else if (a >= antinodeThreshold) anti++;
      else mid++;
    }
  }
  return { nodeArea: node / total, midArea: mid / total, antinodeArea: anti / total };
}

/** Historical API retained for older exports/tests. New UI uses researchMetrics. */
export function metrics(run: Run, time: number) {
  const frame = frameAt(run, time),
    groups = [0, 1].map((species) => {
      let count = 0,
        distance = 0,
        left = 0;
      run.species.forEach((s, i) => {
        if (s === species) {
          count++;
          distance += frame.distance[i];
          if ((!frame.active || frame.active[i] === 1) && frame.positions[i * 2] < 0.5) left++;
        }
      });
      return {
        species,
        count,
        meanDistance: count ? distance / count : 0,
        leftFraction: count ? left / count : 0,
      };
    });
  return {
    groups,
    total: run.species.length,
    lost: run.lost,
    region: 'x < Lx/2 (좌측 절반)',
    time: frame.time,
  };
}

export function densityGrid(
  positions: ArrayLike<number>,
  size = 16,
  active?: ArrayLike<number> | null,
) {
  const bins = new Array<number>(size * size).fill(0);
  for (let i = 0; i < positions.length; i += 2) {
    if (active && active[i >> 1] === 0) continue;
    bins[
      Math.max(0, Math.min(size - 1, Math.floor(positions[i + 1] * size))) * size +
        Math.max(0, Math.min(size - 1, Math.floor(positions[i] * size)))
    ]++;
  }
  return bins;
}

export function speciesDensityGrids(
  positions: ArrayLike<number>,
  species: ArrayLike<number>,
  size = 16,
  active?: ArrayLike<number> | null,
) {
  const a = new Array<number>(size * size).fill(0);
  const b = new Array<number>(size * size).fill(0);
  const count = species.length;
  for (let i = 0; i < count; i++) {
    if (active && active[i] === 0) continue;
    const bx = Math.max(0, Math.min(size - 1, Math.floor(positions[i * 2] * size)));
    const by = Math.max(0, Math.min(size - 1, Math.floor(positions[i * 2 + 1] * size)));
    const cell = by * size + bx;
    if (species[i] === 0) a[cell]++;
    else b[cell]++;
  }
  return { a, b };
}

/**
 * Quantitative separation analytics.
 * All denominators use initial integrated input particles (never representative visual grains,
 * and lost particles are excluded from on-plate zones while remaining in initial denominators).
 */
export function researchMetrics(
  run: Run,
  time: number,
  field: Field | null = fieldAtRun(run, time),
  options: Partial<AnalysisOptions> = {},
) {
  const o = { ...DEFAULT_ANALYSIS, ...options };
  if (
    !validRegion(o.roi) ||
    !(o.nodeThreshold >= 0 && o.nodeThreshold < o.antinodeThreshold && o.antinodeThreshold <= 1) ||
    !Number.isInteger(o.bins) ||
    o.bins < 2 ||
    o.bins > 64
  )
    throw Error('분석 영역 또는 진폭 기준을 확인하세요.');
  const frame = frameAt(run, time),
    initial = run.frames[0],
    bandAvailable = !!field && Number.isFinite(field.peak) && field.peak > 1e-20,
    areaFractions = bandAvailable
      ? fieldZoneAreaFractions(field, o.nodeThreshold, o.antinodeThreshold)
      : null;

  let totalLostAtTime = 0,
    totalLostMassAtTime = 0,
    totalInitialMass = 0;

  const groups = [0, 1].map((species) => {
    let count = 0,
      mass = 0,
      remainingCount = 0,
      remainingMass = 0,
      lostCount = 0,
      lostMass = 0,
      distance = 0,
      weightedDistance = 0,
      hopSum = 0,
      maxHop = 0,
      nodeCount = 0,
      midCount = 0,
      antinodeCount = 0,
      nodeMass = 0,
      midMass = 0,
      antinodeMass = 0,
      initialNodeCount = 0,
      initialMidCount = 0,
      initialAntinodeCount = 0,
      initialNodeMass = 0,
      initialMidMass = 0,
      initialAntinodeMass = 0,
      roiCount = 0,
      roiMass = 0,
      initialROICount = 0,
      initialROIMass = 0;
    const density = new Array<number>(o.bins ** 2).fill(0),
      initialDensity = new Array<number>(o.bins ** 2).fill(0),
      massDensity = new Array<number>(o.bins ** 2).fill(0),
      initialMassDensity = new Array<number>(o.bins ** 2).fill(0);
    const bin = (x: number, y: number) =>
      Math.max(0, Math.min(o.bins - 1, Math.floor(y * o.bins))) * o.bins +
      Math.max(0, Math.min(o.bins - 1, Math.floor(x * o.bins)));

    for (let i = 0; i < run.species.length; i++) {
      if (run.species[i] !== species) continue;
      const m = run.masses[i],
        isAlive = !frame.active || frame.active[i] === 1,
        x = frame.positions[i * 2],
        y = frame.positions[i * 2 + 1],
        ix = initial.positions[i * 2],
        iy = initial.positions[i * 2 + 1];
      count++;
      mass += m;
      totalInitialMass += m;
      distance += frame.distance[i];
      weightedDistance += frame.distance[i] * m;
      initialDensity[bin(ix, iy)]++;
      initialMassDensity[bin(ix, iy)] += m;

      if (inRegion(ix, iy, o.roi)) {
        initialROICount++;
        initialROIMass += m;
      }

      if (bandAvailable) {
        const ia = sampleGrid(field!.amplitude, field!.size, ix, iy) / field!.peak;
        if (ia <= o.nodeThreshold) {
          initialNodeCount++;
          initialNodeMass += m;
        } else if (ia >= o.antinodeThreshold) {
          initialAntinodeCount++;
          initialAntinodeMass += m;
        } else {
          initialMidCount++;
          initialMidMass += m;
        }
      }

      if (!isAlive) {
        lostCount++;
        lostMass += m;
        totalLostAtTime++;
        totalLostMassAtTime += m;
        continue;
      }

      remainingCount++;
      remainingMass += m;
      if (frame.heights) {
        const h = frame.heights[i];
        hopSum += h;
        if (h > maxHop) maxHop = h;
      }
      density[bin(x, y)]++;
      massDensity[bin(x, y)] += m;

      if (inRegion(x, y, o.roi)) {
        roiCount++;
        roiMass += m;
      }
      if (bandAvailable) {
        const a = sampleGrid(field!.amplitude, field!.size, x, y) / field!.peak;
        if (a <= o.nodeThreshold) {
          nodeCount++;
          nodeMass += m;
        } else if (a >= o.antinodeThreshold) {
          antinodeCount++;
          antinodeMass += m;
        } else {
          midCount++;
          midMass += m;
        }
      }
    }

    const denominator = o.basis === 'mass' ? mass : count;
    const remDenom = o.basis === 'mass' ? remainingMass : remainingCount;
    const nodeVal = o.basis === 'mass' ? nodeMass : nodeCount;
    const midVal = o.basis === 'mass' ? midMass : midCount;
    const antiVal = o.basis === 'mass' ? antinodeMass : antinodeCount;
    const nodeOnPlateFrac = remDenom > 0 ? nodeVal / remDenom : null;
    const antiOnPlateFrac = remDenom > 0 ? antiVal / remDenom : null;

    return {
      species,
      count,
      mass,
      remainingCount,
      remainingMass,
      lostCount,
      lostMass,
      lossFraction: ratio(o.basis === 'mass' ? lostMass : lostCount, denominator) ?? 0,
      lossMassFraction: ratio(lostMass, mass) ?? 0,
      meanDistance: count ? distance / count : 0,
      meanSpeed: count && frame.time > 1e-9 ? distance / count / frame.time : 0,
      meanHopHeight: remainingCount ? hopSum / remainingCount : 0,
      maxHopHeight: maxHop,
      massWeightedDistance: mass ? weightedDistance / mass : 0,
      density,
      initialDensity,
      massDensity,
      initialMassDensity,
      nodeCount,
      midCount,
      antinodeCount,
      nodeMass,
      midMass,
      antinodeMass,
      nodeFraction: bandAvailable ? ratio(nodeVal, denominator) : null,
      midFraction: bandAvailable ? ratio(midVal, denominator) : null,
      antinodeFraction: bandAvailable ? ratio(antiVal, denominator) : null,
      initialNodeFraction: bandAvailable
        ? ratio(o.basis === 'mass' ? initialNodeMass : initialNodeCount, denominator)
        : null,
      initialMidFraction: bandAvailable
        ? ratio(o.basis === 'mass' ? initialMidMass : initialMidCount, denominator)
        : null,
      initialAntinodeFraction: bandAvailable
        ? ratio(o.basis === 'mass' ? initialAntinodeMass : initialAntinodeCount, denominator)
        : null,
      nodeAreaEnrichment:
        nodeOnPlateFrac != null && areaFractions && areaFractions.nodeArea > 1e-6
          ? nodeOnPlateFrac / areaFractions.nodeArea
          : null,
      antinodeAreaEnrichment:
        antiOnPlateFrac != null && areaFractions && areaFractions.antinodeArea > 1e-6
          ? antiOnPlateFrac / areaFractions.antinodeArea
          : null,
      roiCount,
      roiMass,
      initialROICount,
      initialROIMass,
      distributionChange: totalVariation(
        o.basis === 'mass' ? initialMassDensity : initialDensity,
        o.basis === 'mass' ? massDensity : density,
      ),
    };
  });

  // Node / Mid / Antinode purity and recovery for BOTH species
  const val = (g: (typeof groups)[0], zone: 'node' | 'mid' | 'antinode') =>
    o.basis === 'mass'
      ? zone === 'node'
        ? g.nodeMass
        : zone === 'mid'
          ? g.midMass
          : g.antinodeMass
      : zone === 'node'
        ? g.nodeCount
        : zone === 'mid'
          ? g.midCount
          : g.antinodeCount;
  const initInput = (g: (typeof groups)[0]) => (o.basis === 'mass' ? g.mass : g.count);

  const zoneSummary = (zone: 'node' | 'mid' | 'antinode') => {
    const a = val(groups[0], zone),
      b = val(groups[1], zone),
      tot = a + b;
    return {
      total: tot,
      species: [0, 1].map((s) => {
        const amt = s === 0 ? a : b;
        const inp = initInput(groups[s]);
        const initTot = initInput(groups[0]) + initInput(groups[1]);
        const purity = bandAvailable ? ratio(amt, tot) : null;
        const baselinePurity = ratio(inp, initTot);
        return {
          species: s as 0 | 1,
          amount: amt,
          purity,
          recovery: bandAvailable ? ratio(amt, inp) : null,
          enrichment:
            purity != null && baselinePurity != null && baselinePurity > 0
              ? purity / baselinePurity
              : null,
        };
      }),
    };
  };

  const zones = {
    areaFractions,
    node: zoneSummary('node'),
    mid: zoneSummary('mid'),
    antinode: zoneSummary('antinode'),
  };

  const target = groups[o.targetSpecies],
    allROI = groups.reduce((s, g) => s + (o.basis === 'mass' ? g.roiMass : g.roiCount), 0),
    targetROI = o.basis === 'mass' ? target.roiMass : target.roiCount,
    targetInput = o.basis === 'mass' ? target.mass : target.count,
    initialAllROI = groups.reduce(
      (s, g) => s + (o.basis === 'mass' ? g.initialROIMass : g.initialROICount),
      0,
    ),
    purity = ratio(targetROI, allROI),
    initialPurity = ratio(
      o.basis === 'mass' ? target.initialROIMass : target.initialROICount,
      initialAllROI,
    ),
    speciesDistance = totalVariation(
      o.basis === 'mass' ? groups[0].massDensity : groups[0].density,
      o.basis === 'mass' ? groups[1].massDensity : groups[1].density,
    ),
    initialSpeciesDistance = totalVariation(
      o.basis === 'mass' ? groups[0].initialMassDensity : groups[0].initialDensity,
      o.basis === 'mass' ? groups[1].initialMassDensity : groups[1].initialDensity,
    );

  return {
    source: 'approximation' as const,
    dataOrigin: run.dataOrigin ?? ('PARTICLE_SIMULATION' as const),
    time: frame.time,
    options: o,
    total: run.species.length,
    lost: frame.active ? totalLostAtTime : run.lost,
    lostMass: frame.active ? totalLostMassAtTime : (run.lostMass ?? 0),
    lossFraction:
      ratio(frame.active ? totalLostMassAtTime : (run.lostMass ?? 0), totalInitialMass) ?? 0,
    fieldKey: field?.key ?? null,
    fieldFrequency: field?.frequency ?? null,
    bandAvailable,
    groups,
    zones,
    speciesDistance,
    initialSpeciesDistance,
    speciesDistanceChange:
      speciesDistance != null && initialSpeciesDistance != null
        ? speciesDistance - initialSpeciesDistance
        : null,
    roi: {
      targetSpecies: o.targetSpecies,
      targetInput,
      targetROI,
      allROI,
      purity,
      initialPurity,
      recovery: ratio(targetROI, targetInput),
      enrichment:
        purity != null && initialPurity != null && initialPurity > 0
          ? purity / initialPurity
          : null,
    },
  };
}

export interface TimelinePoint {
  time: number;
  speciesDistance: number | null;
  nodeFracA: number | null;
  nodeFracB: number | null;
  antinodeFracA: number | null;
  antinodeFracB: number | null;
  nodePurityA: number | null;
  antinodePurityB: number | null;
  nodeRecoveryA: number | null;
  antinodeRecoveryB: number | null;
  lossFractionA: number;
  lossFractionB: number;
}

/** True time-evolution series sampled directly from recorded frames (no fabricated smoothing). */
export function separationTimeline(
  run: Run,
  options: Partial<AnalysisOptions> = {},
  maxPoints = 24,
): TimelinePoint[] {
  const n = run.frames.length;
  if (!n) return [];
  const indices: number[] = [];
  if (n <= maxPoints) {
    for (let i = 0; i < n; i++) indices.push(i);
  } else {
    for (let k = 0; k < maxPoints; k++) indices.push(Math.round((k * (n - 1)) / (maxPoints - 1)));
  }
  const unique = Array.from(new Set(indices));
  return unique.map((idx) => {
    const t = run.frames[idx].time;
    const m = researchMetrics(run, t, fieldAtRun(run, t), options);
    return {
      time: m.time,
      speciesDistance: m.speciesDistance,
      nodeFracA: m.groups[0].nodeFraction,
      nodeFracB: m.groups[1].nodeFraction,
      antinodeFracA: m.groups[0].antinodeFraction,
      antinodeFracB: m.groups[1].antinodeFraction,
      nodePurityA: m.zones.node.species[0].purity,
      antinodePurityB: m.zones.antinode.species[1].purity,
      nodeRecoveryA: m.zones.node.species[0].recovery,
      antinodeRecoveryB: m.zones.antinode.species[1].recovery,
      lossFractionA: m.groups[0].lossFraction,
      lossFractionB: m.groups[1].lossFraction,
    };
  });
}

/** Fixed physical conditions, independent seeds. Repeated identical seeds are not independent samples. */
export function repeatConditionKey(config: Config) {
  const copy = structuredClone(config) as Config & { device?: unknown };
  delete (copy.grains as Partial<Config['grains']>).seed;
  delete copy.device;
  return JSON.stringify(copy);
}
function summary(values: number[]) {
  if (!values.length) return null;
  const mean = values.reduce((s, x) => s + x, 0) / values.length;
  return {
    n: values.length,
    mean,
    sampleDeviation:
      values.length > 1
        ? Math.sqrt(values.reduce((s, x) => s + (x - mean) ** 2, 0) / (values.length - 1))
        : null,
  };
}
export function repeatability(
  records: RecordEntry[],
  config: Config,
  options: Partial<AnalysisOptions> = {},
) {
  const matching = records.filter(
      (r) => r.run && repeatConditionKey(r.config) === repeatConditionKey(config),
    ),
    unique = new Map<number, RecordEntry>();
  for (const r of matching)
    if (!unique.has(r.config.grains.seed)) unique.set(r.config.grains.seed, r);
  const results = [...unique.values()].map((r) =>
    researchMetrics(
      r.run!,
      r.config.drive.duration,
      fieldAtRun(r.run!, r.config.drive.duration),
      options,
    ),
  );
  return {
    records: matching.length,
    independentSeeds: unique.size,
    groups: [0, 1].map((i) => ({
      species: i,
      meanDistance: summary(results.map((r) => r.groups[i].meanDistance)),
      nodeFraction: summary(
        results.flatMap((r) =>
          r.groups[i].nodeFraction == null ? [] : [r.groups[i].nodeFraction!],
        ),
      ),
      antinodeFraction: summary(
        results.flatMap((r) =>
          r.groups[i].antinodeFraction == null ? [] : [r.groups[i].antinodeFraction!],
        ),
      ),
      lossFraction: summary(results.map((r) => r.groups[i].lossFraction)),
    })),
    speciesDistance: summary(
      results.flatMap((r) => (r.speciesDistance == null ? [] : [r.speciesDistance])),
    ),
  };
}

export function metricsCSV(result: ReturnType<typeof researchMetrics>) {
  const o = result.options;
  const rows = [
    'source,data_origin,time_s,basis,species,input_count,input_mass_kg,remaining_count,remaining_mass_kg,lost_count,lost_mass_kg,loss_fraction,mean_distance_m,node_fraction,mid_fraction,antinode_fraction,node_purity,node_recovery,antinode_purity,antinode_recovery,node_area_fraction,antinode_area_fraction,distribution_tv,roi_target,roi_x0,roi_y0,roi_x1,roi_y1,roi_purity,roi_recovery,node_amplitude_threshold,antinode_amplitude_threshold',
  ];
  for (const g of result.groups) {
    const zNode = result.zones.node.species[g.species];
    const zAnti = result.zones.antinode.species[g.species];
    rows.push(
      [
        'approximation',
        result.dataOrigin,
        result.time,
        o.basis,
        g.species,
        g.count,
        g.mass,
        g.remainingCount,
        g.remainingMass,
        g.lostCount,
        g.lostMass,
        g.lossFraction,
        g.meanDistance,
        g.nodeFraction ?? '',
        g.midFraction ?? '',
        g.antinodeFraction ?? '',
        zNode.purity ?? '',
        zNode.recovery ?? '',
        zAnti.purity ?? '',
        zAnti.recovery ?? '',
        result.zones.areaFractions?.nodeArea ?? '',
        result.zones.areaFractions?.antinodeArea ?? '',
        g.distributionChange ?? '',
        o.targetSpecies,
        ...o.roi,
        result.roi.purity ?? '',
        result.roi.recovery ?? '',
        o.nodeThreshold,
        o.antinodeThreshold,
      ].join(','),
    );
  }
  return rows.join('\n');
}
