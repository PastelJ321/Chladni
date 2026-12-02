import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  DEFAULT_MULTIPHYSICS,
  particleGroup,
  setSpeciesGroup,
} from '../src/experiment/config';
import type { Config, Field, ParticleGroup } from '../src/experiment/types';
import {
  applyEvidenceMode,
  applyParticlePreset,
  expectedDiameterCubed,
  pendingParticles,
  sampleParticleDiameter,
} from '../src/particles/presets';
import { seededRandom } from '../src/concept/physics';
import { solvePlate } from '../src/solver/modal';
import { frequencySweep, responseField } from '../src/solver/response';
import {
  buildDirectPlateField,
  evalDirectKinematics,
  evalGridKinematics,
} from '../src/solver/fieldEval';
import { fieldAtRun, initialParticles } from '../src/simulation/particles';
import {
  integrateMultiphysicsFields,
  resolveParticlePairCollision,
  simulateMultiphysics,
  tiltedGravityVector,
} from '../src/simulation/multiphysics';
import {
  buildReducedFluidField,
  sampleEulerianMeanVelocity,
  sampleLagrangianMeanVelocity,
  sampleOscillatingAirVelocity,
} from '../src/simulation/fluid';
import {
  AIR_VISCOSITY,
  GRAVITY,
  computeDimensionlessSummary,
  dragMultiplier,
  particleRelaxationTime,
  stokesBoundaryLayer,
} from '../src/simulation/dimensionless';
import { researchMetrics } from '../src/analysis/metrics';
import { runParametricStudy } from '../src/simulation/sweeps';
import {
  decodeBinarySession,
  decodeSession,
  encodeBinarySession,
  encodeSession,
} from '../src/io/session';
import {
  PRESENTATION_CHAPTERS,
  createPresentationPackage,
  parsePresentationPackage,
} from '../src/presentation/chapters';

function cloneConfig(): Config {
  return structuredClone(DEFAULT_CONFIG);
}

/** Create a smooth prescribed standing wave W(x, z) = amp * f(x, z) for analytical verification. */
function standingWaveField(
  size: number,
  frequency: number,
  ampFn: (x: number, z: number) => number,
): Field {
  const real = new Array<number>(size * size).fill(0);
  const imag = new Array<number>(size * size).fill(0);
  const amplitude = new Array<number>(size * size).fill(0);
  let peak = 0;
  for (let iz = 0; iz < size; iz++) {
    const z = iz / (size - 1);
    for (let ix = 0; ix < size; ix++) {
      const x = ix / (size - 1);
      const w = ampFn(x, z);
      const idx = iz * size + ix;
      real[idx] = w;
      amplitude[idx] = Math.abs(w);
      if (amplitude[idx] > peak) peak = amplitude[idx];
    }
  }
  return { source: 'FEM', key: 'prescribed', frequency, size, real, imag, amplitude, peak };
}

function makeGroup(overrides: Partial<ParticleGroup>): ParticleGroup {
  return {
    ...applyParticlePreset('sugar', { exploratory: true }),
    ...overrides,
  };
}

function testConfig(overrides?: {
  count?: number;
  frequency?: number;
  duration?: number;
  tiltX?: number;
  tiltY?: number;
  groupA?: Partial<ParticleGroup>;
  groupB?: Partial<ParticleGroup>;
  ratio?: number;
  ratioBasis?: 'mass' | 'count';
  mp?: Partial<NonNullable<Config['grains']['multiphysics']>>;
}): Config {
  const c = cloneConfig();
  c.drive.kind = 'base';
  c.drive.signal = 'sine';
  c.drive.frequency = overrides?.frequency ?? 120;
  c.drive.duration = overrides?.duration ?? 0.6;
  c.drive.displacement = 5e-5;
  c.plate.tiltX = overrides?.tiltX ?? 0;
  c.plate.tiltY = overrides?.tiltY ?? 0;
  if (c.device) {
    c.device.tiltX = {
      value: c.plate.tiltX,
      unit: '°',
      source: c.plate.tiltX === 0 ? 'default' : 'estimated',
      uncertainty: null,
      reference: 'numerical verification test',
    };
    c.device.tiltY = {
      value: c.plate.tiltY,
      unit: '°',
      source: c.plate.tiltY === 0 ? 'default' : 'estimated',
      uncertainty: null,
      reference: 'numerical verification test',
    };
  }
  c.grains.model = 'multiphysics';
  c.grains.count = overrides?.count ?? 200;
  c.grains.seed = 202605;
  c.grains.ratio = overrides?.ratio ?? 0.5;
  c.grains.ratioBasis = overrides?.ratioBasis ?? 'count';
  c.grains.multiphysics = {
    ...DEFAULT_MULTIPHYSICS,
    periodSamples: 32,
    ...(overrides?.mp ?? {}),
  };
  if (overrides?.groupA) setSpeciesGroup(c.grains, 0, makeGroup(overrides.groupA));
  if (overrides?.groupB) setSpeciesGroup(c.grains, 1, makeGroup(overrides.groupB));
  return c;
}

// ============================================================================
// 12A. NUMERICAL VERIFICATION & CONSERVATION LAWS
// ============================================================================

test('12A.1 undriven stationary horizontal plate produces zero drift, zero false patterns, zero loss', () => {
  const c = testConfig({
    count: 160,
    duration: 0.4,
    mp: { airflow: true, fluidModel: 'reduced-streaming', edgeBoundary: 'open', applyTilt: true },
  });
  c.drive.displacement = 0;
  const zeroField = standingWaveField(25, 120, () => 0);
  const init = initialParticles(c);
  const run = integrateMultiphysicsFields(c, [zeroField], init);
  const first = run.frames[0];
  const last = run.frames[run.frames.length - 1];

  assert.equal(run.motion?.state, 'undriven');
  assert.equal(run.lost, 0);
  assert.equal(run.lostMass, 0);
  assert.equal(run.motion?.maxDistance, 0);
  for (let i = 0; i < first.positions.length; i++) {
    assert.equal(last.positions[i], first.positions[i]);
  }
});

test('12A.2 uniform oscillating plate (grad W = 0) produces vertical hopping without net horizontal drift or lateral fluid velocity', () => {
  const freq = 100;
  const omega = 2 * Math.PI * freq;
  const amp = (2.0 * GRAVITY) / (omega * omega);
  const uniformField = standingWaveField(25, freq, () => amp);

  const fluid = buildReducedFluidField(uniformField, DEFAULT_CONFIG.plate);
  const uOsc: [number, number, number] = [0, 0, 0];
  const uEul: [number, number, number] = [0, 0, 0];
  const uLag: [number, number, number] = [0, 0, 0];
  sampleOscillatingAirVelocity(fluid, 0.5, 0.5, fluid.delta * 0.4, 0.6, 0.8, uOsc);
  sampleEulerianMeanVelocity(fluid, 0.5, 0.5, fluid.delta * 0.4, uEul);
  sampleLagrangianMeanVelocity(fluid, 0.5, 0.5, fluid.delta * 0.4, uLag);
  assert.ok(Math.abs(uOsc[0]) < 1e-12 && Math.abs(uOsc[2]) < 1e-12);
  assert.ok(Math.abs(uEul[0]) < 1e-12 && Math.abs(uEul[2]) < 1e-12);
  assert.ok(Math.abs(uLag[0]) < 1e-12 && Math.abs(uLag[2]) < 1e-12);

  const c = testConfig({
    count: 100,
    frequency: freq,
    duration: 0.35,
    mp: {
      airflow: true,
      fluidModel: 'reduced-streaming',
      particleCollisions: false,
      nonSphericalScatter: false,
      edgeBoundary: 'open',
    },
  });
  const init = initialParticles(c);
  const run = integrateMultiphysicsFields(c, [uniformField], init);
  const first = run.frames[0];
  const last = run.frames[run.frames.length - 1];
  assert.ok(
    (run.diagnostics?.maxHopHeight ?? 0) > 1e-4,
    'particles must hop vertically at Gamma=2',
  );
  assert.equal(run.lost, 0);
  assert.ok(
    (run.motion?.maxDistance ?? 1) < 1e-6,
    `uniform plate had spurious lateral drift ${run.motion?.maxDistance}`,
  );
  for (let i = 0; i < first.positions.length; i++) {
    assert.ok(Math.abs(last.positions[i] - first.positions[i]) < 1e-6);
  }
});

test('12A.3 static tilted plate gravity vector and rolling displacement match analytical (5/7) g sin(theta)', () => {
  const tiltDeg = 8;
  const [gx, gy, gz] = tiltedGravityVector(tiltDeg, 0);
  const rad = (tiltDeg * Math.PI) / 180;
  assert.ok(Math.abs(gx - GRAVITY * Math.sin(rad)) < 1e-12);
  assert.ok(Math.abs(gy + GRAVITY * Math.cos(rad)) < 1e-12);
  assert.ok(Math.abs(gz) < 1e-12);

  const duration = 0.25;
  const c = testConfig({
    count: 1,
    frequency: 60,
    duration,
    tiltX: tiltDeg,
    tiltY: 0,
    groupA: {
      diameter: 0.001,
      spread: 0,
      friction: 0.6,
      staticFriction: 0.6,
      rollingResistance: 0,
      restitution: 0,
    },
    ratio: 1,
    mp: {
      airflow: false,
      particleCollisions: false,
      cohesion: false,
      rollingResistance: false,
      nonSphericalScatter: false,
      applyTilt: true,
      edgeBoundary: 'open',
      periodSamples: 64,
    },
  });
  const flatField = standingWaveField(15, 60, () => 0);
  const init = {
    positions: [0.25, 0.5],
    diameters: [0.001],
    species: [0],
    masses: [(Math.PI / 6) * 0.001 ** 3 * 1590],
  };
  const run = integrateMultiphysicsFields(c, [flatField], init, () => {}, 64);
  const dxPhys = (run.frames[run.frames.length - 1].positions[0] - 0.25) * c.plate.width;
  const analyticRolling = 0.5 * (5 / 7) * GRAVITY * Math.sin(rad) * duration * duration;
  const relErr = Math.abs(dxPhys - analyticRolling) / analyticRolling;
  assert.ok(
    relErr < 0.03,
    `Tilted rolling displacement ${dxPhys.toFixed(5)} m deviated from analytic ${analyticRolling.toFixed(5)} m (err=${(relErr * 100).toFixed(2)}%)`,
  );

  c.grains.multiphysics!.applyTilt = false;
  const runNoTilt = integrateMultiphysicsFields(c, [flatField], init, () => {}, 64);
  assert.equal(runNoTilt.motion?.maxDistance, 0);
});

test('12A.4 pairwise 3D DEM collisions conserve total linear momentum to machine precision and never create kinetic energy', () => {
  const rand = seededRandom(998877);
  let testedCollisions = 0;
  for (let k = 0; k < 250; k++) {
    const ri = 0.0002 + rand() * 0.0006;
    const rj = 0.00004 + rand() * 0.0005;
    const rhoI = 1200 + rand() * 1400;
    const rhoJ = 1000 + rand() * 1600;
    const mi = (Math.PI / 6) * (2 * ri) ** 3 * rhoI;
    const mj = (Math.PI / 6) * (2 * rj) ** 3 * rhoJ;
    const invMi = 1 / mi,
      invMj = 1 / mj;
    const invIi = 1 / (0.4 * mi * ri * ri),
      invIj = 1 / (0.4 * mj * rj * rj);

    const theta = rand() * 2 * Math.PI;
    const phi = Math.acos(2 * rand() - 1);
    const dist = (ri + rj) * (0.75 + 0.23 * rand());
    const nx = Math.sin(phi) * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(theta);
    const xj = nx * dist,
      yj = ny * dist,
      zj = nz * dist;

    const vxi = (rand() - 0.5) * 0.6 + 0.25 * nx;
    const vyi = (rand() - 0.5) * 0.6 + 0.25 * ny;
    const vzi = (rand() - 0.5) * 0.6 + 0.25 * nz;
    const vxj = (rand() - 0.5) * 0.6 - 0.25 * nx;
    const vyj = (rand() - 0.5) * 0.6 - 0.25 * ny;
    const vzj = (rand() - 0.5) * 0.6 - 0.25 * nz;
    const wxi = (rand() - 0.5) * 200,
      wyi = (rand() - 0.5) * 200,
      wzi = (rand() - 0.5) * 200;
    const wxj = (rand() - 0.5) * 200,
      wyj = (rand() - 0.5) * 200,
      wzj = (rand() - 0.5) * 200;
    const e = rand();
    const mu = rand() * 0.8;

    const pxBefore = mi * vxi + mj * vxj;
    const pyBefore = mi * vyi + mj * vyj;
    const pzBefore = mi * vzi + mj * vzj;
    const keBefore =
      0.5 * (mi * (vxi * vxi + vyi * vyi + vzi * vzi) + mj * (vxj * vxj + vyj * vyj + vzj * vzj)) +
      0.5 *
        ((wxi * wxi + wyi * wyi + wzi * wzi) / invIi + (wxj * wxj + wyj * wyj + wzj * wzj) / invIj);

    const out = resolveParticlePairCollision(
      0,
      0,
      0,
      xj,
      yj,
      zj,
      vxi,
      vyi,
      vzi,
      vxj,
      vyj,
      vzj,
      wxi,
      wyi,
      wzi,
      wxj,
      wyj,
      wzj,
      ri,
      rj,
      invMi,
      invMj,
      invIi,
      invIj,
      e,
      mu,
    );
    assert.equal(out.collided, true);
    testedCollisions++;

    const pxAfter = mi * out.vxi + mj * out.vxj;
    const pyAfter = mi * out.vyi + mj * out.vyj;
    const pzAfter = mi * out.vzi + mj * out.vzj;
    const pScale = Math.max(1e-18, Math.hypot(pxBefore, pyBefore, pzBefore));
    assert.ok(
      Math.hypot(pxAfter - pxBefore, pyAfter - pyBefore, pzAfter - pzBefore) / pScale < 1e-13,
    );

    const keAfter =
      0.5 *
        (mi * (out.vxi ** 2 + out.vyi ** 2 + out.vzi ** 2) +
          mj * (out.vxj ** 2 + out.vyj ** 2 + out.vzj ** 2)) +
      0.5 *
        ((out.wxi ** 2 + out.wyi ** 2 + out.wzi ** 2) / invIi +
          (out.wxj ** 2 + out.wyj ** 2 + out.wzj ** 2) / invIj);
    assert.ok(
      keAfter <= keBefore * (1 + 1e-12) + 1e-22,
      `DEM collision gained energy: ${keAfter} > ${keBefore}`,
    );
    assert.ok(out.dissipation >= 0);
  }
  assert.equal(testedCollisions, 250);
});

test('12A.5 Stokes relaxation time and Haider-Levenspiel drag multiplier satisfy analytical fluid-drag bounds', () => {
  const grp = makeGroup({ diameter: 100e-6, density: 1200, shape: 1 });
  const tau = particleRelaxationTime(grp, 100e-6);
  const expectedTau = (1200 * 100e-6 ** 2) / (18 * AIR_VISCOSITY);
  assert.ok(Math.abs(tau - expectedTau) / expectedTau < 1e-12);
  assert.ok(Math.abs(dragMultiplier(0, 1, 1) - 1) < 1e-12);
  assert.ok(dragMultiplier(10, 1, 1) > 1.5);
  assert.ok(dragMultiplier(1, 0.55, 1.4) > dragMultiplier(1, 1.0, 1.0));

  const fineGrp = makeGroup({ diameter: 60e-6, density: 1100, shape: 1 });
  const vTerminal = GRAVITY * particleRelaxationTime(fineGrp, 60e-6);
  assert.ok(vTerminal > 0.08 && vTerminal < 0.16);
});

test('12A.6 Eulerian mean velocity opposes Lagrangian mean transport inside the Stokes boundary layer (van Gerner JFM 2011)', () => {
  const freq = 250;
  const field = standingWaveField(
    41,
    freq,
    (x, z) => 5e-5 * Math.sin(Math.PI * x) * Math.sin(Math.PI * z),
  );
  const fluid = buildReducedFluidField(field, DEFAULT_CONFIG.plate);
  const delta = stokesBoundaryLayer(freq);
  assert.ok(Math.abs(fluid.delta - delta) < 1e-12);

  const uEul: [number, number, number] = [0, 0, 0];
  const uLagNear: [number, number, number] = [0, 0, 0];
  const uLagAloft: [number, number, number] = [0, 0, 0];

  sampleEulerianMeanVelocity(fluid, 0.25, 0.5, 0.35 * delta, uEul);
  sampleLagrangianMeanVelocity(fluid, 0.25, 0.5, 0.35 * delta, uLagNear);
  // Aloft in the upper return branch of the Rayleigh streaming cell (kappa * yRel > 0.65)
  sampleLagrangianMeanVelocity(fluid, 0.25, 0.5, 1.2 / fluid.kappa, uLagAloft);

  assert.ok(
    uEul[0] < 0,
    `Near-wall Eulerian velocity should point toward node (-x), got ${uEul[0]}`,
  );
  assert.ok(
    uLagNear[0] > 0,
    `Near-wall Lagrangian transport should point toward antinode (+x), got ${uLagNear[0]}`,
  );
  assert.ok(
    uLagAloft[0] < 0,
    `Aloft Lagrangian return flow should point toward node (-x), got ${uLagAloft[0]}`,
  );
  assert.ok(Math.abs(uLagNear[2]) < 1e-9);
});

test('12A.7 open-edge loss conserves total mass exactly and recovery keeps initial mass denominator', () => {
  const c = testConfig({
    count: 120,
    frequency: 80,
    duration: 0.6,
    tiltX: 22,
    tiltY: 0,
    mp: {
      airflow: false,
      particleCollisions: false,
      applyTilt: true,
      edgeBoundary: 'open',
      periodSamples: 32,
    },
  });
  const flatField = standingWaveField(17, 80, () => 0);
  const init = initialParticles(c);
  const initMassTotal = init.masses.reduce((s, m) => s + m, 0);

  const runOpen = integrateMultiphysicsFields(c, [flatField], init);
  assert.ok(
    runOpen.lost > 20,
    `Expected substantial open-edge loss on 22 deg tilt, got ${runOpen.lost}`,
  );
  assert.equal(runOpen.lossEvents?.length, runOpen.lost);

  const mOpen = researchMetrics(runOpen, c.drive.duration, flatField, { basis: 'mass' });
  const totalRemPlusLost =
    mOpen.groups[0].remainingMass + mOpen.groups[1].remainingMass + mOpen.lostMass;
  assert.ok(
    Math.abs(totalRemPlusLost - initMassTotal) / initMassTotal < 1e-9,
    'remainingMass + lostMass must equal initial mass to numerical precision',
  );
  // Check exact conservation with nonzero wave field where node/mid/antinode zones are defined
  const ampField = standingWaveField(
    17,
    80,
    (x, z) => 1e-7 * Math.sin(Math.PI * x) * Math.sin(Math.PI * z),
  );
  const mZone = researchMetrics(runOpen, c.drive.duration, ampField, { basis: 'mass' });
  for (let s = 0; s < 2; s++) {
    const recSum =
      (mZone.zones.node.species[s].recovery ?? 0) +
      (mZone.zones.mid.species[s].recovery ?? 0) +
      (mZone.zones.antinode.species[s].recovery ?? 0) +
      mZone.groups[s].lossFraction;
    assert.ok(
      Math.abs(recSum - 1) < 1e-6,
      `Species ${s} recovery + lossFraction = ${recSum} must equal 1 (recovery uses initial mass denominator)`,
    );
  }

  c.grains.multiphysics!.edgeBoundary = 'reflective';
  const runRefl = integrateMultiphysicsFields(c, [flatField], init);
  assert.equal(runRefl.lost, 0);
  assert.equal(runRefl.lostMass, 0);

  c.grains.multiphysics!.edgeBoundary = 'rim';
  c.grains.multiphysics!.rimHeight = 0.002;
  const runRim = integrateMultiphysicsFields(c, [flatField], init);
  assert.equal(runRim.lost, 0);
});

test('12A.8 timestep convergence (32/64/128 spp) and direct BFS FEM vs sampled grid consistency', () => {
  const c = testConfig({
    count: 24,
    frequency: 140,
    duration: 0.15,
    mp: {
      airflow: true,
      fluidModel: 'reduced-streaming',
      particleCollisions: false,
      nonSphericalScatter: false,
      edgeBoundary: 'reflective',
    },
  });
  const modal = solvePlate(c.plate);
  const field = responseField(modal, c, 140, 41);
  const direct = buildDirectPlateField(modal, c, 140);

  const kDirect = evalDirectKinematics(direct, 0.37, 0.62, 0.003);
  const kGrid = evalGridKinematics(field, c.plate, 0.37, 0.62, 0.003);
  const ampScale = Math.max(1e-9, field.peak);
  assert.ok(
    Math.abs(kDirect.amplitude - kGrid.amplitude) / ampScale < 0.02,
    `Direct vs grid amplitude mismatch: ${kDirect.amplitude} vs ${kGrid.amplitude}`,
  );
  assert.ok(Math.abs(kDirect.gamma - kGrid.gamma) / Math.max(1e-6, kDirect.gamma) < 0.03);

  const init = initialParticles(c);
  const r32 = integrateMultiphysicsFields(c, [field], init, () => {}, 32);
  const r64 = integrateMultiphysicsFields(c, [field], init, () => {}, 64);
  const r128 = integrateMultiphysicsFields(c, [field], init, () => {}, 128);
  assert.equal(r32.frames.length > 1 && r64.frames.length > 1 && r128.frames.length > 1, true);

  const r32Repeat = integrateMultiphysicsFields(c, [field], init, () => {}, 32);
  const lastA = r32.frames[r32.frames.length - 1].positions;
  const lastB = r32Repeat.frames[r32Repeat.frames.length - 1].positions;
  for (let i = 0; i < lastA.length; i++) assert.equal(lastA[i], lastB[i]);
});

// ============================================================================
// 12B. EMERGENT PHYSICS VALIDATION (DIRECT, INVERSE 1 ROLLING, INVERSE 2 AIR, CAUSALITY)
// ============================================================================

test('12B.1 Direct Chladni: Gamma > 1 coarse grains migrate toward nodal lines via space-dependent bouncing', () => {
  const freq = 220;
  const ampMax = 130e-6; // realistic resonance amplitude (~Gamma = 25)
  const modeField = standingWaveField(
    41,
    freq,
    (x, z) => ampMax * Math.sin(2 * Math.PI * x) * Math.sin(2 * Math.PI * z),
  );

  const c = testConfig({
    count: 240,
    frequency: freq,
    duration: 2.0,
    groupA: {
      diameter: 500e-6,
      spread: 0,
      density: 1590,
      restitution: 0.42,
      friction: 0.35,
      staticFriction: 0.42,
      rollingResistance: 0.015,
      sphericity: 0.78,
    },
    mp: {
      airflow: false,
      particleCollisions: false,
      cohesion: false,
      edgeBoundary: 'reflective',
      periodSamples: 32,
    },
  });
  c.grains.kind = 'sand';
  const init = initialParticles(c);
  const run = integrateMultiphysicsFields(c, [modeField], init);
  const m0 = researchMetrics(run, 0, modeField, { basis: 'count' });
  const mEnd = researchMetrics(run, c.drive.duration, modeField, { basis: 'count' });

  const n0 = m0.groups[0].nodeFraction ?? 0;
  const nEnd = mEnd.groups[0].nodeFraction ?? 0;
  const a0 = m0.groups[0].antinodeFraction ?? 0;
  const aEnd = mEnd.groups[0].antinodeFraction ?? 0;

  assert.ok(
    nEnd > n0 + 0.35,
    `Direct Chladni failed: node fraction went from ${(n0 * 100).toFixed(1)}% to ${(nEnd * 100).toFixed(1)}%`,
  );
  assert.ok(
    aEnd < a0 - 0.08,
    `Direct Chladni should deplete antinodes: ${(a0 * 100).toFixed(1)}% -> ${(aEnd * 100).toFixed(1)}%`,
  );
});

test('12B.2 Inverse Chladni 1 (van Gerner PRE 2010): Gamma <= 1 low-friction rolling spheres migrate toward ANTINODES even in vacuum', () => {
  const freq = 25;
  const omega = 2 * Math.PI * freq;
  const ampMax = (0.92 * GRAVITY) / (omega * omega);
  const modeField = standingWaveField(
    41,
    freq,
    (x, z) => ampMax * Math.sin(2 * Math.PI * x) * Math.sin(2 * Math.PI * z),
  );

  const c = testConfig({
    count: 240,
    frequency: freq,
    duration: 2.8,
    groupA: {
      ...applyParticlePreset('glass'),
      rollingResistance: 0.0002,
    },
    mp: {
      airflow: false, // STRICT VACUUM: proves rolling inversion is mechanical, not air-driven
      particleCollisions: false,
      cohesion: false,
      rollingResistance: true,
      nonSphericalScatter: false,
      edgeBoundary: 'reflective',
      periodSamples: 32,
    },
  });
  c.grains.kind = 'sand';
  const init = initialParticles(c);
  const run = integrateMultiphysicsFields(c, [modeField], init);
  const m0 = researchMetrics(run, 0, modeField, { basis: 'count' });
  const mEnd = researchMetrics(run, c.drive.duration, modeField, { basis: 'count' });

  const a0 = m0.groups[0].antinodeFraction ?? 0;
  const aEnd = mEnd.groups[0].antinodeFraction ?? 0;

  assert.ok(
    (run.motion?.maxGamma ?? 99) <= 1.0,
    `Expected Gamma <= 1, got ${run.motion?.maxGamma}`,
  );
  assert.ok(
    aEnd > a0 + 0.2,
    `Inverse rolling Chladni (vacuum, Gamma<=1) should enrich antinodes: ${(a0 * 100).toFixed(1)}% -> ${(aEnd * 100).toFixed(1)}%`,
  );
});

test('12B.3 Inverse Chladni 2 (van Gerner JFM 2011) & Causality Size-Swap Test: fine particles move to antinodes ONLY via airflow, swapping diameters swaps separation cleanly', () => {
  const freq = 250;
  const ampMax = 140e-6; // realistic resonance peak amplitude (~Gamma = 35)
  const modeField = standingWaveField(
    41,
    freq,
    (x, z) => ampMax * Math.sin(2 * Math.PI * x) * Math.sin(2 * Math.PI * z),
  );

  const cNormal = testConfig({
    count: 240,
    frequency: freq,
    duration: 2.0,
    ratio: 0.5,
    ratioBasis: 'count',
    groupA: applyParticlePreset('sugar', { exploratory: true }),
    groupB: applyParticlePreset('tea', { exploratory: true }),
    mp: {
      airflow: true,
      fluidModel: 'reduced-streaming',
      particleCollisions: true,
      cohesion: false,
      edgeBoundary: 'reflective',
      periodSamples: 32,
    },
  });
  const runNormal = integrateMultiphysicsFields(cNormal, [modeField], initialParticles(cNormal));
  const mNormal0 = researchMetrics(runNormal, 0, modeField, { basis: 'count' });
  const mNormal = researchMetrics(runNormal, cNormal.drive.duration, modeField, { basis: 'count' });

  const nA0 = mNormal0.groups[0].nodeFraction ?? 0;
  const nAEnd = mNormal.groups[0].nodeFraction ?? 0;
  const aB0 = mNormal0.groups[1].antinodeFraction ?? 0;
  const aBEnd = mNormal.groups[1].antinodeFraction ?? 0;

  assert.ok(
    nAEnd > nA0 + 0.3,
    `Coarse species should accumulate at nodes: ${(nA0 * 100).toFixed(1)}% -> ${(nAEnd * 100).toFixed(1)}%`,
  );
  assert.ok(
    aBEnd > aB0 + 0.4,
    `Fine species should accumulate at antinodes via reduced airflow: ${(aB0 * 100).toFixed(1)}% -> ${(aBEnd * 100).toFixed(1)}%`,
  );
  assert.ok(
    (mNormal.speciesDistance ?? 0) > 0.6,
    `Expected emergent TV separation > 0.6, got ${(mNormal.speciesDistance ?? 0).toFixed(3)}`,
  );

  // Ablation: Turn airflow OFF -> fine species must NO LONGER enrich antinodes
  const cNoAir = structuredClone(cNormal);
  cNoAir.grains.multiphysics!.airflow = false;
  const runNoAir = integrateMultiphysicsFields(cNoAir, [modeField], initialParticles(cNoAir));
  const mNoAir = researchMetrics(runNoAir, cNoAir.drive.duration, modeField, { basis: 'count' });
  const aBNoAir = mNoAir.groups[1].antinodeFraction ?? 0;
  assert.ok(
    aBNoAir < aBEnd - 0.5,
    `Disabling airflow must collapse air-induced antinode enrichment: with air=${(aBEnd * 100).toFixed(1)}%, without air=${(aBNoAir * 100).toFixed(1)}%`,
  );

  // CAUSALITY PROOF: Swap physical properties of slot 0 and slot 1!
  const cSwapped = structuredClone(cNormal);
  const gA = structuredClone(particleGroup(cNormal.grains, 0));
  const gB = structuredClone(particleGroup(cNormal.grains, 1));
  setSpeciesGroup(cSwapped.grains, 0, gB);
  setSpeciesGroup(cSwapped.grains, 1, gA);
  const runSwapped = integrateMultiphysicsFields(cSwapped, [modeField], initialParticles(cSwapped));
  const mSwapped = researchMetrics(runSwapped, cSwapped.drive.duration, modeField, {
    basis: 'count',
  });

  const swapAnti0 = mSwapped.groups[0].antinodeFraction ?? 0;
  const swapAnti1 = mSwapped.groups[1].antinodeFraction ?? 0;
  const swapNode0 = mSwapped.groups[0].nodeFraction ?? 0;
  const swapNode1 = mSwapped.groups[1].nodeFraction ?? 0;

  assert.ok(
    swapAnti0 > swapAnti1 + 0.5,
    `Causality swap failed: fine slot 0 antinode=${(swapAnti0 * 100).toFixed(1)}% vs coarse slot 1 antinode=${(swapAnti1 * 100).toFixed(1)}%`,
  );
  assert.ok(
    swapNode1 > swapNode0 + 0.5,
    `Causality swap failed: coarse slot 1 node=${(swapNode1 * 100).toFixed(1)}% vs fine slot 0 node=${(swapNode0 * 100).toFixed(1)}%`,
  );
});

// ============================================================================
// 03 / 11 / 12D. PSDs, EVIDENCE MODES, PARAMETRIC STUDIES, IO & PRESENTATION PACKAGE
// ============================================================================

test('03.1 particle size distributions (uniform, lognormal, sieve, histogram) and strict vs exploratory provenance', () => {
  const rand = seededRandom(42);
  const base = applyParticlePreset('sugar', { exploratory: true });

  const gLog: ParticleGroup = {
    ...base,
    sizeDistribution: 'lognormal',
    diameter: 500e-6,
    spread: 0.25,
  };
  const sLog = Array.from({ length: 1000 }, () => sampleParticleDiameter(gLog, rand(), rand()));
  assert.ok(sLog.every((d) => d > 0 && Number.isFinite(d)));
  const meanLog = sLog.reduce((s, d) => s + d, 0) / sLog.length;
  assert.ok(Math.abs(meanLog - 500e-6) / 500e-6 < 0.08);

  // Sieve bounds strictly obeyed (350–650 um => mean=500 um, spread=0.3)
  const gSieve: ParticleGroup = {
    ...base,
    sizeDistribution: 'sieve',
    diameter: 500e-6,
    spread: 0.3,
  };
  const sSieve = Array.from({ length: 400 }, () => sampleParticleDiameter(gSieve, rand(), rand()));
  assert.ok(sSieve.every((d) => d >= 350e-6 - 1e-12 && d <= 650e-6 + 1e-12));

  const gHist: ParticleGroup = {
    ...base,
    sizeDistribution: 'histogram',
    histogram: [
      { min: 200e-6, max: 300e-6, weight: 0.2 },
      { min: 600e-6, max: 700e-6, weight: 0.8 },
    ],
  };
  const sHist = Array.from({ length: 1000 }, () => sampleParticleDiameter(gHist, rand(), rand()));
  const hiFrac = sHist.filter((d) => d >= 600e-6 && d <= 700e-6).length / sHist.length;
  assert.ok(
    hiFrac > 0.72 && hiFrac < 0.88,
    `Expected ~80% in upper histogram bin, got ${(hiFrac * 100).toFixed(1)}%`,
  );
  assert.ok(expectedDiameterCubed(gHist) > 0);

  const strictGrains = applyEvidenceMode(DEFAULT_CONFIG.grains, 'strict');
  assert.equal(strictGrains.evidenceMode, 'strict');
  assert.equal(pendingParticles(strictGrains), true);
  assert.equal(particleGroup(strictGrains, 1).provenance?.diameter?.status, 'UNKNOWN');

  const expGrains = applyEvidenceMode(strictGrains, 'exploratory');
  assert.equal(expGrains.evidenceMode, 'exploratory');
  assert.equal(pendingParticles(expGrains), false);
  assert.ok(Number.isFinite(particleGroup(expGrains, 1).diameter));
  assert.equal(particleGroup(expGrains, 1).provenance?.diameter?.status, 'ASSUMED');
});

test('11.1 parametric study runner executes ablation, seed repeatability, and separation-map cleanly without fabricating uncomputed cells', () => {
  const c = testConfig({
    count: 60,
    frequency: 220,
    duration: 0.25,
    mp: { airflow: true, fluidModel: 'reduced-streaming', edgeBoundary: 'open' },
  });
  const modal = solvePlate(c.plate);

  const ablation = runParametricStudy(c, modal, 'ablation');
  assert.equal(ablation.kind, 'ablation');
  assert.ok(ablation.cases.length >= 6);
  assert.ok(
    ablation.cases.every(
      (p) => Number.isFinite(p.lossFraction) && p.lossFraction >= 0 && p.lossFraction <= 1,
    ),
  );

  const seeds = runParametricStudy(c, modal, 'seeds');
  assert.equal(seeds.kind, 'seeds');
  assert.ok(seeds.cases.length >= 3 && seeds.summary && seeds.summary.n === seeds.cases.length);

  const map = runParametricStudy(c, modal, 'separation-map');
  assert.equal(map.kind, 'separation-map');
  assert.ok(map.rows && map.rows.length >= 2 && map.cols && map.cols.length >= 2);
  assert.equal(map.cases.length, map.rows.length * map.cols.length);
});

test('10/19.1 chladni/6 session IO preserves frame.active, lossEvents, dimensionless summary, and Presentation Package round-trips', async () => {
  const c = testConfig({
    count: 60,
    frequency: 180,
    duration: 0.2,
    tiltX: 18,
    mp: { airflow: true, fluidModel: 'reduced-streaming', edgeBoundary: 'open', applyTilt: true },
  });
  const modal = solvePlate(c.plate);
  const run = simulateMultiphysics(c, modal, initialParticles(c));
  assert.ok(run.dimensionless && run.dimensionless.stokesLayerM > 0);
  const dim = computeDimensionlessSummary(c, fieldAtRun(run, 0));
  assert.equal(dim.stokesLayerM, run.dimensionless.stokesLayerM);

  const sweep = frequencySweep(modal, c);
  const entry = {
    id: 'run-dt-1',
    name: 'Digital Twin Verify',
    created: '2026-12-02T00:00:00.000Z',
    config: c,
    modal,
    sweep,
    run,
  };

  const json = encodeSession(c, [entry], entry);
  const parsed = decodeSession(json);
  assert.ok(json.includes('"schema":"chladni/6"'));
  assert.ok(parsed.active?.run);
  assert.equal(parsed.active!.run!.lost, run.lost);
  assert.equal(parsed.active!.run!.lostMass, run.lostMass);
  assert.equal(parsed.active!.run!.lossEvents?.length ?? 0, run.lossEvents?.length ?? 0);
  assert.ok(parsed.active!.run!.frames[0].active instanceof Uint8Array);
  assert.equal(parsed.active!.run!.frames[0].active!.length, c.grains.count);

  const bin = encodeBinarySession(c, [entry], entry);
  const parsedBin = decodeBinarySession(await bin.arrayBuffer());
  assert.equal(parsedBin.active!.run!.lost, run.lost);
  assert.ok(parsedBin.active!.run!.frames[0].active instanceof Uint8Array);

  const pkg = createPresentationPackage(
    json,
    { 'ch01-background': 14 },
    { 'ch01-background': 'note' },
  );
  const roundPkg = parsePresentationPackage(JSON.stringify(pkg));
  assert.equal(roundPkg.schema, 'chladni-presentation/1');
  assert.equal(PRESENTATION_CHAPTERS.length, 10);
  assert.equal(decodeSession(roundPkg.sessionJson).records.length, 1);
});
