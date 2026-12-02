import { seededRandom } from '../concept/physics';
import type {
  Config,
  Field,
  GrainFrame,
  LostParticleEvent,
  ModalResult,
  MultiphysicsOptions,
  Run,
} from '../experiment/types';
import { configKey, DEFAULT_MULTIPHYSICS, particleGroup } from '../experiment/config';
import { hasAssumedParticleProperties } from '../particles/presets';
import { responseField, sampleGrid } from '../solver/response';
import {
  buildDirectPlateField,
  evalDirectComplex,
  type DirectPlateField,
} from '../solver/fieldEval';
import { impact } from './contact';
import {
  AIR_DENSITY,
  AIR_VISCOSITY,
  GRAVITY,
  computeDimensionlessSummary,
  dragMultiplier,
} from './dimensionless';
import {
  buildReducedFluidField,
  sampleParticleFluidVelocity,
  type ReducedFluidField,
} from './fluid';
import { SpatialHashGrid } from './spatialHash';

export const MULTIPHYSICS_ENGINE_VERSION = 'fem-dem-fluid/1.0';

export interface MultiphysicsInitial {
  positions: number[];
  diameters: number[];
  species: number[];
  masses: number[];
}

export function multiphysicsBudget(c: Config, periodSamples?: 32 | 64 | 128) {
  const mp = c.grains.multiphysics ?? DEFAULT_MULTIPHYSICS;
  const spp = periodSamples ?? mp.periodSamples ?? 32;
  if (![32, 64, 128].includes(spp))
    throw Error('다중물리 적분은 주기당 32·64·128 표본을 사용하세요.');
  const frequency =
    c.drive.signal === 'sweep' ? Math.max(c.drive.start, c.drive.end) : c.drive.frequency;
  const dt = Math.min(1 / 480, 1 / (spp * Math.max(1, frequency)));
  const steps = Math.max(1, Math.ceil(c.drive.duration / dt));
  const limit = Math.min(3000, Math.max(20, Math.floor(24_000_000 / steps)));
  return {
    dt: c.drive.duration / steps,
    steps,
    periodSamples: spp,
    limit,
  };
}

/**
 * Pure 3D solid-sphere pairwise DEM collision impulse + mass-weighted overlap separation.
 * Conserves total linear momentum to machine precision and guarantees passive energy dissipation.
 */
export function resolveParticlePairCollision(
  xi: number,
  yi: number,
  zi: number,
  xj: number,
  yj: number,
  zj: number,
  vxi: number,
  vyi: number,
  vzi: number,
  vxj: number,
  vyj: number,
  vzj: number,
  wxi: number,
  wyi: number,
  wzi: number,
  wxj: number,
  wyj: number,
  wzj: number,
  ri: number,
  rj: number,
  invMi: number,
  invMj: number,
  invIi: number,
  invIj: number,
  restitution: number,
  mu: number,
): {
  collided: boolean;
  overlap: number;
  dissipation: number;
  dxi: number;
  dyi: number;
  dzi: number;
  dxj: number;
  dyj: number;
  dzj: number;
  vxi: number;
  vyi: number;
  vzi: number;
  vxj: number;
  vyj: number;
  vzj: number;
  wxi: number;
  wyi: number;
  wzi: number;
  wxj: number;
  wyj: number;
  wzj: number;
} {
  const dx = xj - xi,
    dy = yj - yi,
    dz = zj - zi;
  const rSum = ri + rj;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq >= rSum * rSum) {
    return {
      collided: false,
      overlap: 0,
      dissipation: 0,
      dxi: 0,
      dyi: 0,
      dzi: 0,
      dxj: 0,
      dyj: 0,
      dzj: 0,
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
    };
  }
  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-12 ? dx / dist : 1,
    ny = dist > 1e-12 ? dy / dist : 0,
    nz = dist > 1e-12 ? dz / dist : 0;
  const overlap = rSum - dist;
  const invMSum = invMi + invMj;
  const corr = Math.max(0, overlap - 1e-7) * 0.8;
  const wI = invMi / invMSum,
    wJ = invMj / invMSum;
  const dxi = -nx * corr * wI,
    dyi = -ny * corr * wI,
    dzi = -nz * corr * wI;
  const dxj = nx * corr * wJ,
    dyj = ny * corr * wJ,
    dzj = nz * corr * wJ;

  // Contact arm vectors: r_i = +ri*n, r_j = -rj*n
  const rix = ri * nx,
    riy = ri * ny,
    riz = ri * nz;
  const rjx = -rj * nx,
    rjy = -rj * ny,
    rjz = -rj * nz;

  // Contact point velocity: v_rel = (v_j + w_j x r_j) - (v_i + w_i x r_i)
  const vrx = vxj + (wyj * rjz - wzj * rjy) - (vxi + (wyi * riz - wzi * riy));
  const vry = vyj + (wzj * rjx - wxj * rjz) - (vyi + (wzi * rix - wxi * riz));
  const vrz = vzj + (wxj * rjy - wyj * rjx) - (vzi + (wxi * riy - wyi * rix));

  const vn = vrx * nx + vry * ny + vrz * nz;
  if (vn >= 0) {
    return {
      collided: true,
      overlap,
      dissipation: 0,
      dxi,
      dyi,
      dzi,
      dxj,
      dyj,
      dzj,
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
    };
  }

  const mEffN = 1 / invMSum;
  const jn = -(1 + restitution) * mEffN * vn;

  // Tangential slip
  const tx = vrx - vn * nx,
    ty = vry - vn * ny,
    tz = vrz - vn * nz;
  const tSpeed = Math.hypot(tx, ty, tz);
  // Effective tangential mass for two solid spheres: 1/m_t = 7/2 * (1/m_i + 1/m_j)
  const mEffT = (2 / 7) * mEffN;
  const jt = Math.min(mEffT * tSpeed, mu * jn);
  const ts = tSpeed > 1e-15 ? -jt / tSpeed : 0;

  const Jx = jn * nx + tx * ts,
    Jy = jn * ny + ty * ts,
    Jz = jn * nz + tz * ts;

  const keBefore =
    0.5 *
      ((vxi * vxi + vyi * vyi + vzi * vzi) / invMi + (vxj * vxj + vyj * vyj + vzj * vzj) / invMj) +
    0.5 *
      ((wxi * wxi + wyi * wyi + wzi * wzi) / invIi + (wxj * wxj + wyj * wyj + wzj * wzj) / invIj);

  const nvxi = vxi - Jx * invMi,
    nvyi = vyi - Jy * invMi,
    nvzi = vzi - Jz * invMi;
  const nvxj = vxj + Jx * invMj,
    nvyj = vyj + Jy * invMj,
    nvzj = vzj + Jz * invMj;

  // Torque impulse on i is r_i x (-J), on j is r_j x (+J)
  const nwxi = wxi - (riy * Jz - riz * Jy) * invIi,
    nwyi = wyi - (riz * Jx - rix * Jz) * invIi,
    nwzi = wzi - (rix * Jy - riy * Jx) * invIi;
  const nwxj = wxj + (rjy * Jz - rjz * Jy) * invIj,
    nwyj = wyj + (rjz * Jx - rjx * Jz) * invIj,
    nwzj = wzj + (rjx * Jy - rjy * Jx) * invIj;

  const keAfter =
    0.5 *
      ((nvxi * nvxi + nvyi * nvyi + nvzi * nvzi) / invMi +
        (nvxj * nvxj + nvyj * nvyj + nvzj * nvzj) / invMj) +
    0.5 *
      ((nwxi * nwxi + nwyi * nwyi + nwzi * nwzi) / invIi +
        (nwxj * nwxj + nwyj * nwyj + nwzj * nwzj) / invIj);

  return {
    collided: true,
    overlap,
    dissipation: Math.max(0, keBefore - keAfter),
    dxi,
    dyi,
    dzi,
    dxj,
    dyj,
    dzj,
    vxi: nvxi,
    vyi: nvyi,
    vzi: nvzi,
    vxj: nvxj,
    vyj: nvyj,
    vzj: nvzj,
    wxi: nwxi,
    wyi: nwyi,
    wzi: nwzi,
    wxj: nwxj,
    wyj: nwyj,
    wzj: nwzj,
  };
}

/** Gravity vector in plate-attached coordinates (X width, Y upward normal, Z height). */
export function tiltedGravityVector(tiltXDeg: number, tiltYDeg: number): [number, number, number] {
  const tx = (tiltXDeg * Math.PI) / 180;
  const ty = (tiltYDeg * Math.PI) / 180;
  return [
    GRAVITY * Math.sin(tx),
    -GRAVITY * Math.cos(tx) * Math.cos(ty),
    GRAVITY * Math.sin(ty) * Math.cos(tx),
  ];
}

export function simulateMultiphysics(
  c: Config,
  modal: ModalResult,
  initial: MultiphysicsInitial,
  progress: (v: number) => void = () => {},
): Run {
  const mp = c.grains.multiphysics ?? DEFAULT_MULTIPHYSICS;
  const fieldRes = c.plate.fieldResolution ?? 41;
  const fields = Array.from({ length: c.drive.signal === 'sweep' ? 33 : 1 }, (_, i) =>
    responseField(
      modal,
      c,
      c.drive.signal === 'sweep'
        ? c.drive.start + ((c.drive.end - c.drive.start) * i) / 32
        : c.drive.frequency,
      fieldRes,
    ),
  );
  const direct =
    mp.directFemEval && c.drive.signal === 'sine'
      ? buildDirectPlateField(modal, c, c.drive.frequency)
      : null;
  return integrateMultiphysicsFields(c, fields, initial, progress, mp.periodSamples, direct);
}

/**
 * Core 3D FEM + DEM + Fluid Transport time integrator.
 * Accepts prescribed fields for analytical numerical verification benchmarks as well as FEM fields.
 */
export function integrateMultiphysicsFields(
  c: Config,
  fields: Field[],
  initial: MultiphysicsInitial,
  progress: (v: number) => void = () => {},
  periodSamples?: 32 | 64 | 128,
  directField: DirectPlateField | null = null,
): Run {
  const begin = performance.now();
  const mp: MultiphysicsOptions = { ...DEFAULT_MULTIPHYSICS, ...(c.grains.multiphysics ?? {}) };
  const budget = multiphysicsBudget(c, periodSamples ?? mp.periodSamples);
  const count = c.grains.count;
  if (count > budget.limit) {
    throw Error(
      `다중물리(FEM+DEM+유동) 해석은 현재 조건에서 ${budget.limit.toLocaleString()}개 이하를 사용하세요. 1주기 ${budget.periodSamples}회 적분·계산량 제한입니다.`,
    );
  }
  if (!fields.length || fields.some((f) => f.size < 2 || f.size > 100)) {
    throw Error('다중물리 해석의 진동장을 확인하세요.');
  }

  const dt = budget.dt,
    steps = budget.steps,
    size = fields[0].size,
    cells = size * size,
    width = c.plate.width,
    heightM = c.plate.height,
    invW = 1 / width,
    invH = 1 / heightM;

  // Structure-of-Arrays (SoA) TypedArrays for cache-efficient integration
  const px = new Float64Array(count), // normalized [0..1]
    pz = new Float64Array(count), // normalized [0..1]
    py = new Float64Array(count), // physical height in meters
    vx = new Float64Array(count),
    vy = new Float64Array(count),
    vz = new Float64Array(count),
    wx = new Float64Array(count),
    wy = new Float64Array(count),
    wz = new Float64Array(count),
    radius = new Float64Array(count),
    mass = new Float64Array(count),
    invMass = new Float64Array(count),
    invInertia = new Float64Array(count),
    distance = new Float64Array(count),
    gap = new Float64Array(count),
    peakGap = new Float64Array(count),
    active = new Uint8Array(count);

  const speciesArr = Uint8Array.from(initial.species);
  const groups = [particleGroup(c.grains, 0), particleGroup(c.grains, 1)];
  let maxDiam = 0;
  for (let i = 0; i < count; i++) {
    px[i] = initial.positions[i * 2];
    pz[i] = initial.positions[i * 2 + 1];
    const d = initial.diameters[i];
    maxDiam = Math.max(maxDiam, d);
    radius[i] = d * 0.5;
    mass[i] = initial.masses[i];
    invMass[i] = 1 / mass[i];
    invInertia[i] = 1 / (0.4 * mass[i] * radius[i] * radius[i]);
    active[i] = 1;
  }

  // Gravity vector rotated by static apparatus tilt
  const tiltXDeg = mp.applyTilt ? (c.plate.tiltX ?? c.device?.tiltX.value ?? 0) : 0;
  const tiltYDeg = mp.applyTilt ? (c.plate.tiltY ?? c.device?.tiltY.value ?? 0) : 0;
  const [gx, gy, gz] = tiltedGravityVector(tiltXDeg, tiltYDeg);

  // Field working buffers
  const real = new Float64Array(cells),
    imag = new Float64Array(cells),
    realRate = new Float64Array(cells),
    imagRate = new Float64Array(cells);

  // Precompute reduced fluid fields per field keyframe (reused during sine runs with zero extra cost)
  const useReducedFluid = mp.airflow && mp.fluidModel === 'reduced-streaming';
  const useStillAir = mp.airflow && mp.fluidModel === 'stokes-still';
  const fluidFields: ReducedFluidField[] | null = useReducedFluid
    ? fields.map((f) => buildReducedFluidField(f, c.plate))
    : null;

  const updateField = (fraction: number) => {
    const index = fraction * (fields.length - 1),
      lo = Math.floor(index),
      hi = Math.min(fields.length - 1, lo + 1),
      a = fields[lo],
      b = fields[hi],
      blend = index - lo,
      rate = a === b ? 0 : (fields.length - 1) / c.drive.duration;
    for (let j = 0; j < cells; j++) {
      real[j] = a.real[j] + (b.real[j] - a.real[j]) * blend;
      imag[j] = a.imag[j] + (b.imag[j] - a.imag[j]) * blend;
      realRate[j] = (b.real[j] - a.real[j]) * rate;
      imagRate[j] = (b.imag[j] - a.imag[j]) * rate;
    }
    return {
      frequency: a.frequency + (b.frequency - a.frequency) * blend,
      fluid: fluidFields ? fluidFields[blend < 0.5 ? lo : hi] : null,
    };
  };

  const evalSurfaceAndNormal = (
    x: number,
    z: number,
    cos: number,
    sin: number,
    w: number,
    outN: [number, number, number],
  ): [number, number] => {
    if (directField) {
      const ev = evalDirectComplex(directField, x, z);
      const h = ev.re * cos - ev.im * sin;
      const sx = ev.rx * cos - ev.ix * sin;
      const sz = ev.ry * cos - ev.iy * sin;
      const norm = Math.hypot(sx, 1, sz);
      outN[0] = -sx / norm;
      outN[1] = 1 / norm;
      outN[2] = -sz / norm;
      const plateV = -w * (ev.re * sin + ev.im * cos);
      return [h, plateV];
    }
    const wr = sampleGrid(real, size, x, z),
      wi = sampleGrid(imag, size, x, z);
    const h = wr * cos - wi * sin;
    const delta = Math.max(0.004, 0.5 / (size - 1)),
      xa = Math.max(0, x - delta),
      xb = Math.min(1, x + delta),
      za = Math.max(0, z - delta),
      zb = Math.min(1, z + delta);
    const hxa = sampleGrid(real, size, xa, z) * cos - sampleGrid(imag, size, xa, z) * sin,
      hxb = sampleGrid(real, size, xb, z) * cos - sampleGrid(imag, size, xb, z) * sin,
      hza = sampleGrid(real, size, x, za) * cos - sampleGrid(imag, size, x, za) * sin,
      hzb = sampleGrid(real, size, x, zb) * cos - sampleGrid(imag, size, x, zb) * sin;
    const sx = (hxb - hxa) / ((xb - xa) * width),
      sz = (hzb - hza) / ((zb - za) * heightM),
      norm = Math.hypot(sx, 1, sz);
    outN[0] = -sx / norm;
    outN[1] = 1 / norm;
    outN[2] = -sz / norm;
    const plateV =
      -w * (wr * sin + wi * cos) +
      sampleGrid(realRate, size, x, z) * cos -
      sampleGrid(imagRate, size, x, z) * sin;
    return [h, plateV];
  };

  const tmpN: [number, number, number] = [0, 1, 0];
  const uFluid: [number, number, number] = [0, 0, 0];
  const uTmp: [number, number, number] = [0, 0, 0];
  const firstState = updateField(0);
  const firstFreq = firstState.frequency;
  for (let i = 0; i < count; i++) {
    const [h] = evalSurfaceAndNormal(px[i], pz[i], 1, 0, 2 * Math.PI * firstFreq, tmpN);
    py[i] = h + radius[i] / tmpN[1];
  }

  // Uniform spatial hash broad phase for DEM particle-particle collisions
  const hashGrid =
    mp.particleCollisions || mp.cohesion
      ? new SpatialHashGrid(width, heightM, Math.max(2.5 * maxDiam, 0.0025), count)
      : null;

  const stride = Math.max(
    1,
    Math.ceil(1 / (60 * dt)),
    Math.ceil((steps * count * 5 * 4) / (96 * 1024 * 1024)),
  );

  const packPositions = () => {
    const out = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      out[i * 2] = px[i];
      out[i * 2 + 1] = pz[i];
    }
    return out;
  };

  const frames: GrainFrame[] = [
    {
      time: 0,
      positions: packPositions(),
      distance: Float32Array.from(distance),
      heights: new Float32Array(count),
      active: Uint8Array.from(active),
    },
  ];

  let maxGamma = 0,
    impacts = 0,
    particleCollisions = 0,
    energyDissipated = 0,
    maxPenetration = 0,
    maxInterparticleOverlap = 0,
    maxHopHeight = 0,
    lostCount = 0,
    lostMass = 0;
  const lossEvents: LostParticleEvent[] = [];
  const scatterRand = seededRandom((c.grains.seed ^ 0x5f3759df) >>> 0);

  if (fields.length === 1) {
    const w0 = 2 * Math.PI * firstFreq;
    for (let j = 0; j < cells; j++)
      maxGamma = Math.max(maxGamma, (w0 * w0 * Math.hypot(real[j], imag[j])) / GRAVITY);
  }

  // Per-species cached physical constants
  const spDensity = [groups[0].density, groups[1].density];
  const spSphericity = [groups[0].sphericity ?? 0.85, groups[1].sphericity ?? 0.85];
  const spShape = [groups[0].shape || 1, groups[1].shape || 1];
  const spMuK = [groups[0].friction, groups[1].friction];
  const spMuS = [
    groups[0].staticFriction ?? groups[0].friction * 1.15,
    groups[1].staticFriction ?? groups[1].friction * 1.15,
  ];
  const spMuPP = [
    groups[0].interparticleFriction ?? groups[0].friction,
    groups[1].interparticleFriction ?? groups[1].friction,
  ];
  const spMuRoll = [groups[0].rollingResistance ?? 0.02, groups[1].rollingResistance ?? 0.02];
  const spRest = [groups[0].restitution ?? 0.4, groups[1].restitution ?? 0.4];
  const spCohEnergy = [
    mp.cohesion && groups[0].cohesion?.enabled ? groups[0].cohesion.surfaceEnergy : 0,
    mp.cohesion && groups[1].cohesion?.enabled ? groups[1].cohesion.surfaceEnergy : 0,
  ];
  const spBuoy = [1 - AIR_DENSITY / spDensity[0], 1 - AIR_DENSITY / spDensity[1]];
  // Zero-mean isotropic facet/eccentricity impact scatter angle for non-spherical grains
  // (Abramian et al., Phys. Rev. Research 7, L032001, 2025: space-dependent bouncing diffusion)
  const spScatterRad = [
    mp.nonSphericalScatter ? Math.sqrt(Math.max(0, 1 - spSphericity[0])) * 0.65 : 0,
    mp.nonSphericalScatter ? Math.sqrt(Math.max(0, 1 - spSphericity[1])) * 0.65 : 0,
  ];

  const vStickThresh = Math.max(1e-4, 2 * GRAVITY * dt);

  for (let step = 1; step <= steps; step++) {
    const t = step * dt;
    const state = fields.length > 1 ? updateField(step / steps) : firstState;
    const f = state.frequency;
    const w = 2 * Math.PI * f;
    const phase =
      2 *
      Math.PI *
      (c.drive.signal === 'sweep'
        ? c.drive.start * t + (0.5 * (c.drive.end - c.drive.start) * t * t) / c.drive.duration
        : f * t);
    const cos = Math.cos(phase),
      sin = Math.sin(phase);
    const fluid = state.fluid;

    if (fields.length > 1) {
      const wRate = (2 * Math.PI * (c.drive.end - c.drive.start)) / c.drive.duration;
      for (let j = 0; j < cells; j++)
        maxGamma = Math.max(
          maxGamma,
          Math.abs(
            -w * w * (real[j] * cos - imag[j] * sin) -
              2 * w * (realRate[j] * sin + imagRate[j] * cos) -
              wRate * (real[j] * sin + imagRate[j] * cos),
          ) / GRAVITY,
        );
    }

    // 1. Body forces (tilted gravity + fluid drag) & position update
    for (let i = 0; i < count; i++) {
      if (!active[i]) continue;
      const sp = speciesArr[i];
      const r = radius[i],
        d = 2 * r;
      const oldX = px[i],
        oldZ = pz[i];

      const buoy = spBuoy[sp];
      const agx = gx * buoy,
        agy = gy * buoy,
        agz = gz * buoy;

      if (useReducedFluid && fluid) {
        const yRel = Math.max(r, gap[i] + r);
        sampleParticleFluidVelocity(fluid, oldX, oldZ, yRel, cos, sin, uFluid, uTmp);
        const relSpeed = Math.hypot(uFluid[0] - vx[i], uFluid[1] - vy[i], uFluid[2] - vz[i]);
        const reP = (AIR_DENSITY * relSpeed * d) / AIR_VISCOSITY;
        const fDrag = dragMultiplier(reP, spSphericity[sp], spShape[sp]);
        const tau = Math.max(1e-7, (spDensity[sp] * d * d) / (18 * AIR_VISCOSITY * fDrag));
        const expFactor = Math.exp(-dt / tau);
        const oneMinus = 1 - expFactor;
        vx[i] = uFluid[0] + (vx[i] - uFluid[0]) * expFactor + agx * tau * oneMinus;
        vy[i] = uFluid[1] + (vy[i] - uFluid[1]) * expFactor + agy * tau * oneMinus;
        vz[i] = uFluid[2] + (vz[i] - uFluid[2]) * expFactor + agz * tau * oneMinus;
      } else if (useStillAir) {
        const speed = Math.hypot(vx[i], vy[i], vz[i]);
        const reP = (AIR_DENSITY * speed * d) / AIR_VISCOSITY;
        const fDrag = dragMultiplier(reP, spSphericity[sp], spShape[sp]);
        const tau = Math.max(1e-7, (spDensity[sp] * d * d) / (18 * AIR_VISCOSITY * fDrag));
        const expFactor = Math.exp(-dt / tau);
        const oneMinus = 1 - expFactor;
        vx[i] = vx[i] * expFactor + agx * tau * oneMinus;
        vy[i] = vy[i] * expFactor + agy * tau * oneMinus;
        vz[i] = vz[i] * expFactor + agz * tau * oneMinus;
      } else {
        vx[i] += agx * dt;
        vy[i] += agy * dt;
        vz[i] += agz * dt;
      }

      let x = oldX + vx[i] * dt * invW;
      let z = oldZ + vz[i] * dt * invH;
      py[i] += vy[i] * dt;

      // 2. Edge boundary conditions: Open edge / Physical rim / Reflective
      const rx = r * invW,
        rz = r * invH;
      let onPlate = true;

      if (mp.edgeBoundary === 'reflective') {
        if (x < rx || x > 1 - rx) {
          x = Math.max(rx, Math.min(1 - rx, x));
          vx[i] *= -spRest[sp];
        }
        if (z < rz || z > 1 - rz) {
          z = Math.max(rz, Math.min(1 - rz, z));
          vz[i] *= -spRest[sp];
        }
      } else if (mp.edgeBoundary === 'rim') {
        const localGap = Math.max(0, gap[i]);
        if (x < rx || x > 1 - rx) {
          if (localGap < mp.rimHeight) {
            x = Math.max(rx, Math.min(1 - rx, x));
            vx[i] *= -spRest[sp];
          } else {
            onPlate = false;
          }
        }
        if (z < rz || z > 1 - rz) {
          if (localGap < mp.rimHeight) {
            z = Math.max(rz, Math.min(1 - rz, z));
            vz[i] *= -spRest[sp];
          } else {
            onPlate = false;
          }
        }
      } else {
        // 'open' edge: real unrimmed plate — particles exiting [0, 1]^2 lose plate support and fall off
        if (x < 0 || x > 1 || z < 0 || z > 1) {
          onPlate = false;
        }
      }

      if (!onPlate) {
        // Record physical loss once the center clears the plate boundary
        const exitX = Math.max(0, Math.min(1, x));
        const exitZ = Math.max(0, Math.min(1, z));
        px[i] = exitX;
        pz[i] = exitZ;
        gap[i] = 0;
        active[i] = 0;
        lostCount++;
        lostMass += mass[i];
        lossEvents.push({
          id: i,
          species: sp as 0 | 1,
          time: t,
          x: exitX,
          y: exitZ,
          mass: mass[i],
        });
        continue;
      }

      // 3. Plate-particle 3D contact + static/kinetic friction + rolling resistance + non-spherical bounce scatter
      const [h, plateV] = evalSurfaceAndNormal(x, z, cos, sin, w, tmpN);
      const surfaceY = h + r / tmpN[1];
      const penetration = surfaceY - py[i];

      if (penetration > 0) {
        maxPenetration = Math.max(maxPenetration, penetration);
        py[i] = surfaceY;

        let nx = tmpN[0],
          ny = tmpN[1],
          nz = tmpN[2];
        const relN = vx[i] * nx + (vy[i] - plateV) * ny + vz[i] * nz;
        const bounce = relN < -Math.max(0.001, 2 * GRAVITY * dt);

        // Non-spherical angular facet scatter on ballistic impacts (zero-mean random azimuth, zero directional bias)
        if (bounce && spScatterRad[sp] > 0) {
          const tiltAngle = spScatterRad[sp] * (scatterRand() * 2 - 1);
          const azim = scatterRand() * 2 * Math.PI;
          const sx = nx + Math.sin(tiltAngle) * Math.cos(azim);
          const sz = nz + Math.sin(tiltAngle) * Math.sin(azim);
          const normS = Math.hypot(sx, ny, sz);
          nx = sx / normS;
          ny = ny / normS;
          nz = sz / normS;
        }

        // Static vs kinetic friction selection based on instantaneous contact slip speed
        // Contact arm r_c = -r * n => (w x r_c)_x = r*(wz*ny - wy*nz), (w x r_c)_z = r*(wy*nx - wx*ny)
        const slipX = vx[i] - relN * nx + r * (wz[i] * ny - wy[i] * nz);
        const slipZ = vz[i] - relN * nz + r * (wy[i] * nx - wx[i] * ny);
        const mu = Math.hypot(slipX, slipZ) < vStickThresh ? spMuS[sp] : spMuK[sp];
        const e = bounce ? spRest[sp] : 0;

        const res = impact(
          [vx[i], vy[i], vz[i]],
          [wx[i], wy[i], wz[i]],
          [nx, ny, nz],
          plateV,
          r,
          e,
          mu,
        );
        vx[i] = res.v[0];
        vy[i] = res.v[1];
        vz[i] = res.v[2];
        wx[i] = res.omega[0];
        wy[i] = res.omega[1];
        wz[i] = res.omega[2];
        if (bounce) impacts++;
        energyDissipated += res.dissipation * mass[i];

        // Rolling resistance opposing pure rolling (a_roll = -(5/7) * mu_r * N/m preserves v = omega * r)
        if (mp.rollingResistance && spMuRoll[sp] > 0 && !bounce) {
          const jnPerMass = Math.max(0, -relN);
          const dvRoll = (5 / 7) * spMuRoll[sp] * jnPerMass;
          const dwRoll = dvRoll / r;
          const wHoriz = Math.hypot(wx[i], wz[i]);
          if (wHoriz > 1e-12) {
            const wScale = Math.max(0, 1 - dwRoll / wHoriz);
            wx[i] *= wScale;
            wz[i] *= wScale;
          }
          const vHoriz = Math.hypot(vx[i], vz[i]);
          if (vHoriz > 1e-12) {
            const vScale = Math.max(0, 1 - dvRoll / vHoriz);
            vx[i] *= vScale;
            vz[i] *= vScale;
          }
        }
      }

      gap[i] = Math.max(0, py[i] - surfaceY);
      if (gap[i] > peakGap[i]) peakGap[i] = gap[i];
      if (gap[i] > maxHopHeight) maxHopHeight = gap[i];
      px[i] = x;
      pz[i] = z;
      distance[i] += Math.hypot((x - oldX) * width, (z - oldZ) * heightM);
    }

    // 4. O(N) Spatial-Hash 3D Particle-Particle DEM Collisions & Conditional Cohesion
    if (hashGrid && count > 1) {
      hashGrid.build(count, px, pz, active, width, heightM);
      hashGrid.forEachCandidatePair((i, j) => {
        const xi = px[i] * width,
          zi = pz[i] * heightM;
        const xj = px[j] * width,
          zj = pz[j] * heightM;
        const spi = speciesArr[i],
          spj = speciesArr[j];

        if (mp.particleCollisions) {
          const ePP = 0.5 * (spRest[spi] + spRest[spj]);
          const muPP = 0.5 * (spMuPP[spi] + spMuPP[spj]);
          const col = resolveParticlePairCollision(
            xi,
            py[i],
            zi,
            xj,
            py[j],
            zj,
            vx[i],
            vy[i],
            vz[i],
            vx[j],
            vy[j],
            vz[j],
            wx[i],
            wy[i],
            wz[i],
            wx[j],
            wy[j],
            wz[j],
            radius[i],
            radius[j],
            invMass[i],
            invMass[j],
            invInertia[i],
            invInertia[j],
            ePP,
            muPP,
          );
          if (col.collided) {
            particleCollisions++;
            if (col.overlap > maxInterparticleOverlap) maxInterparticleOverlap = col.overlap;
            energyDissipated += col.dissipation;
            px[i] = Math.max(0, Math.min(1, px[i] + col.dxi * invW));
            py[i] += col.dyi;
            pz[i] = Math.max(0, Math.min(1, pz[i] + col.dzi * invH));
            px[j] = Math.max(0, Math.min(1, px[j] + col.dxj * invW));
            py[j] += col.dyj;
            pz[j] = Math.max(0, Math.min(1, pz[j] + col.dzj * invH));
            vx[i] = col.vxi;
            vy[i] = col.vyi;
            vz[i] = col.vzi;
            vx[j] = col.vxj;
            vy[j] = col.vyj;
            vz[j] = col.vzj;
            wx[i] = col.wxi;
            wy[i] = col.wyi;
            wz[i] = col.wzi;
            wx[j] = col.wxj;
            wy[j] = col.wyj;
            wz[j] = col.wzj;
          }
        }

        // Conditional short-range cohesion (JKR-like pull-off force, equal & opposite -> momentum conserved)
        if (mp.cohesion && (spCohEnergy[spi] > 0 || spCohEnergy[spj] > 0)) {
          const gammaEff =
            spCohEnergy[spi] > 0 && spCohEnergy[spj] > 0
              ? Math.sqrt(spCohEnergy[spi] * spCohEnergy[spj])
              : 0.5 * (spCohEnergy[spi] + spCohEnergy[spj]);
          const dx = xj - xi,
            dy = py[j] - py[i],
            dz = zj - zi;
          const dist = Math.hypot(dx, dy, dz);
          const rSum = radius[i] + radius[j];
          const cutoff = rSum * 1.25;
          if (dist > 1e-12 && dist < cutoff) {
            const rEff = (radius[i] * radius[j]) / rSum;
            const sep = Math.max(0, dist - rSum);
            const decay = 1 - sep / (0.25 * rSum);
            const fCoh = 1.5 * Math.PI * gammaEff * rEff * decay;
            // Cap per-step cohesive impulse for numerical stability
            const mRed = 1 / (invMass[i] + invMass[j]);
            const jCoh = Math.min(fCoh * dt, 0.05 * mRed * (rSum / dt));
            const nx = dx / dist,
              ny = dy / dist,
              nz = dz / dist;
            vx[i] += nx * jCoh * invMass[i];
            vy[i] += ny * jCoh * invMass[i];
            vz[i] += nz * jCoh * invMass[i];
            vx[j] -= nx * jCoh * invMass[j];
            vy[j] -= ny * jCoh * invMass[j];
            vz[j] -= nz * jCoh * invMass[j];
          }
        }
      });
    }

    if (step % stride === 0 || step === steps) {
      frames.push({
        time: t,
        positions: packPositions(),
        distance: Float32Array.from(distance),
        heights: Float32Array.from(gap),
        active: Uint8Array.from(active),
      });
    }
    if (step % Math.max(1, Math.floor(steps / 100)) === 0) progress(step / steps);
  }

  let movingCount = 0,
    maxDistance = 0,
    totalMass = 0;
  for (let i = 0; i < count; i++) {
    if (distance[i] > 1e-7 || peakGap[i] > 1e-7 || !active[i]) movingCount++;
    if (distance[i] > maxDistance) maxDistance = distance[i];
    totalMass += mass[i];
  }

  const assumptions: string[] = [
    '판 운동: 선형 정상상태 Kirchhoff-Love FEM 복소 응답 (입자→판 양방향 연성 제외)',
    mp.particleCollisions
      ? '입자 간 접촉: 3D 강체 구 충격량 DEM + 질량 가중 겹침 보정 (비구형 다중구 미적용)'
      : '입자 간 충돌 비활성화 (독립 입자 근사)',
    useReducedFluid
      ? '유체 수송: EXPERIMENTAL APPROXIMATION — 논문 기반 축약 Stokes 경계층 + 라그랑주 스트리밍 모델 (일방향 연성, 실시간 3D CFD 아님)'
      : useStillAir
        ? '유체 항력: 정지 공기 Haider-Levenspiel 항력 (공기 유동장 제외)'
        : '진공 조건 (공기 항력 및 유동 제외)',
    mp.cohesion ? '응집력: 조건부 JKR 근사 활성화 (표면 에너지 미측정 가정값)' : '응집력 비활성화',
    `경계 조건: ${mp.edgeBoundary === 'open' ? '개방 경계 (실제 이탈 계산)' : mp.edgeBoundary === 'rim' ? `물리 턱 (${(mp.rimHeight * 1000).toFixed(1)} mm)` : '반사 경계 (비교 기준)'}`,
  ];

  const dimensionless = computeDimensionlessSummary(c, fields[0]);

  return {
    source: 'approximation',
    dataOrigin: hasAssumedParticleProperties(c.grains)
      ? 'HYPOTHETICAL_SCENARIO'
      : 'PARTICLE_SIMULATION',
    model: 'fem-dem-fluid',
    engineVersion: MULTIPHYSICS_ENGINE_VERSION,
    key: configKey(c),
    config: structuredClone(c),
    fields,
    frames,
    diameters: initial.diameters,
    species: initial.species,
    masses: initial.masses,
    lost: lostCount,
    lostMass,
    lossEvents,
    dt,
    recordHz: 1 / (stride * dt),
    precision: 'float32',
    elapsedMs: performance.now() - begin,
    dimensionless,
    diagnostics: {
      impacts,
      particleCollisions,
      energyDissipated,
      particleInteractions: mp.particleCollisions,
      stillAirDrag: useStillAir,
      airflowModel: mp.airflow ? mp.fluidModel : 'none',
      edgeBoundary: mp.edgeBoundary,
      tiltApplied: [tiltXDeg, tiltYDeg],
      maxPenetration,
      maxInterparticleOverlap,
      substeps: steps,
      maxHopHeight,
      rollingResistance: mp.rollingResistance,
      cohesionEnabled: mp.cohesion,
      directFemEval: !!directField,
      assumptions,
    },
    motion: {
      state:
        (c.drive.kind === 'base' ? c.drive.displacement : c.drive.force) === 0 &&
        tiltXDeg === 0 &&
        tiltYDeg === 0
          ? 'undriven'
          : movingCount > 0
            ? 'moving'
            : 'stationary',
      maxGamma,
      movingCount,
      maxDistance,
      totalMass,
    },
  };
}
