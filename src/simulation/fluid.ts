import type { Config, Field } from '../experiment/types';
import { sampleGrid } from '../solver/response';
import { AIR_SOUND_SPEED, plateFlexuralWavenumber, stokesBoundaryLayer } from './dimensionless';

/**
 * Reduced-order plate-induced airflow field model (EXPERIMENTAL APPROXIMATION).
 *
 * Physical basis:
 * - Leading-order evanescent flexural-wave potential + viscous Stokes boundary layer
 *   (thickness delta = sqrt(2*nu / omega)) above a vertically oscillating plate W(x,z)e^(i*omega*t).
 * - Separates time-averaged Eulerian streaming velocity u_E (pointing toward nodal lines near
 *   the plate) from Stokes drift u_S and Lagrangian mean transport u_L = u_E + u_S (pointing
 *   toward antinodes inside the boundary layer and returning outward aloft), following
 *   van Gerner, van der Weele, van der Hoef & van der Meer, J. Fluid Mech. 689 (2011).
 *
 * Scope & limitations:
 * - One-way coupling (fluid -> particle); valid only in dilute loading.
 * - Does not solve full 3D incompressible Navier-Stokes CFD or two-way powder feedback.
 * - Plate edge diffraction vortices are not resolved beyond the modal gradient field.
 */
export interface ReducedFluidField {
  size: number;
  width: number;
  height: number;
  frequency: number;
  omega: number;
  delta: number;
  kappa: number;
  real: Float64Array;
  imag: Float64Array;
  gradReX: Float64Array;
  gradImX: Float64Array;
  gradReZ: Float64Array;
  gradImZ: Float64Array;
  gradAmpSqX: Float64Array;
  gradAmpSqZ: Float64Array;
  ampSq: Float64Array;
  meanAmpSq: number;
}

export function buildReducedFluidField(field: Field, plate: Config['plate']): ReducedFluidField {
  const size = field.size,
    cells = size * size,
    width = plate.width,
    height = plate.height,
    frequency = field.frequency,
    omega = 2 * Math.PI * frequency,
    delta = stokesBoundaryLayer(frequency),
    kp = plateFlexuralWavenumber(plate, frequency),
    kAir = omega / AIR_SOUND_SPEED,
    kappa = Math.sqrt(Math.max(kp * kp - kAir * kAir, (Math.PI / Math.max(width, height)) ** 2));

  const real = Float64Array.from(field.real),
    imag = Float64Array.from(field.imag),
    gradReX = new Float64Array(cells),
    gradImX = new Float64Array(cells),
    gradReZ = new Float64Array(cells),
    gradImZ = new Float64Array(cells),
    gradAmpSqX = new Float64Array(cells),
    gradAmpSqZ = new Float64Array(cells),
    ampSq = new Float64Array(cells);

  let sumAmpSq = 0;
  for (let i = 0; i < cells; i++) {
    const a2 = real[i] * real[i] + imag[i] * imag[i];
    ampSq[i] = a2;
    sumAmpSq += a2;
  }
  const meanAmpSq = sumAmpSq / Math.max(1, cells);

  const dx = width / (size - 1),
    dz = height / (size - 1);

  for (let iz = 0; iz < size; iz++) {
    const iz0 = Math.max(0, iz - 1),
      iz1 = Math.min(size - 1, iz + 1),
      spanZ = (iz1 - iz0) * dz;
    for (let ix = 0; ix < size; ix++) {
      const ix0 = Math.max(0, ix - 1),
        ix1 = Math.min(size - 1, ix + 1),
        spanX = (ix1 - ix0) * dx;
      const idx = iz * size + ix;
      const iL = iz * size + ix0,
        iR = iz * size + ix1,
        iD = iz0 * size + ix,
        iU = iz1 * size + ix;
      gradReX[idx] = (real[iR] - real[iL]) / spanX;
      gradImX[idx] = (imag[iR] - imag[iL]) / spanX;
      gradReZ[idx] = (real[iU] - real[iD]) / spanZ;
      gradImZ[idx] = (imag[iU] - imag[iD]) / spanZ;
      gradAmpSqX[idx] = (ampSq[iR] - ampSq[iL]) / spanX;
      gradAmpSqZ[idx] = (ampSq[iU] - ampSq[iD]) / spanZ;
    }
  }

  return {
    size,
    width,
    height,
    frequency,
    omega,
    delta,
    kappa,
    real,
    imag,
    gradReX,
    gradImX,
    gradReZ,
    gradImZ,
    gradAmpSqX,
    gradAmpSqZ,
    ampSq,
    meanAmpSq,
  };
}

/**
 * Evaluate instantaneous oscillating 1st-order air velocity u_1(x, z, yRel, phase).
 * Satisfies no-slip u_1h = 0 and kinematic u_1y = dw/dt at yRel = 0.
 * Zero horizontal velocity on a spatially uniform plate (grad W = 0).
 */
export function sampleOscillatingAirVelocity(
  fluid: ReducedFluidField,
  x: number,
  z: number,
  yRel: number,
  cosPhase: number,
  sinPhase: number,
  out: [number, number, number],
): [number, number, number] {
  if (fluid.omega <= 0) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    return out;
  }
  const yr = Math.max(0, yRel);
  const decay = Math.exp(-fluid.kappa * yr);
  const eta = yr / fluid.delta;
  const eEta = Math.exp(-eta);
  const cEta = Math.cos(eta),
    sEta = Math.sin(eta);
  // Complex Stokes boundary layer factor F_delta = (1 - e^-eta cos eta) + i (e^-eta sin eta)
  const fr = 1 - eEta * cEta,
    fi = eEta * sEta;
  // Multiply -i * F_delta * e^(i*phase) = (fr*sin + fi*cos) - i*(fr*cos - fi*sin)
  const cr = fr * sinPhase + fi * cosPhase;
  const ci = -(fr * cosPhase - fi * sinPhase);
  const scaleH = (fluid.omega / fluid.kappa) * decay;

  const wrx = sampleGrid(fluid.gradReX, fluid.size, x, z);
  const wix = sampleGrid(fluid.gradImX, fluid.size, x, z);
  const wrz = sampleGrid(fluid.gradReZ, fluid.size, x, z);
  const wiz = sampleGrid(fluid.gradImZ, fluid.size, x, z);
  const wr = sampleGrid(fluid.real, fluid.size, x, z);
  const wi = sampleGrid(fluid.imag, fluid.size, x, z);

  out[0] = scaleH * (wrx * cr - wix * ci);
  out[1] = -fluid.omega * decay * (wr * sinPhase + wi * cosPhase);
  out[2] = scaleH * (wrz * cr - wiz * ci);
  return out;
}

/**
 * Evaluate time-averaged Eulerian streaming velocity u_E(x, z, yRel) near the plate.
 * Per van Gerner et al. (JFM 2011), near-wall Eulerian mean inside the Stokes layer points
 * toward NODES (-grad |W|^2), while vanishing at the no-slip wall yRel = 0.
 */
export function sampleEulerianMeanVelocity(
  fluid: ReducedFluidField,
  x: number,
  z: number,
  yRel: number,
  out: [number, number, number],
): [number, number, number] {
  if (fluid.omega <= 0) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    return out;
  }
  const yr = Math.max(0, yRel);
  const eta = yr / fluid.delta;
  const ky = fluid.kappa * yr;
  const decay2 = Math.exp(-2 * ky);
  const pref = (fluid.omega / (4 * fluid.kappa * fluid.delta)) * decay2;
  // Near-wall Eulerian streaming flows toward nodal lines (-grad |W|^2); vanishes at wall (no-slip).
  const gE = -0.45 * (1 - Math.exp(-1.6 * eta)) * Math.exp(-0.22 * eta);
  const gx = sampleGrid(fluid.gradAmpSqX, fluid.size, x, z);
  const gz = sampleGrid(fluid.gradAmpSqZ, fluid.size, x, z);
  const a2 = sampleGrid(fluid.ampSq, fluid.size, x, z);
  // Continuity-consistent vertical circulation
  const vScale =
    -0.18 * fluid.omega * fluid.kappa * (a2 - fluid.meanAmpSq) * eta * Math.exp(-0.6 * eta);

  out[0] = pref * gE * gx;
  out[1] = vScale;
  out[2] = pref * gE * gz;
  return out;
}

/**
 * Evaluate Lagrangian mean transport u_L = u_E + u_S across the two-scale streaming cell:
 * - Inner Stokes boundary layer (delta = sqrt(2*nu/omega)) rectifies plate oscillation into
 *   positive Stokes drift opposing near-wall Eulerian velocity.
 * - Outer Rayleigh streaming vortex (height ~ 1/kappa ~ several mm) sweeps hovering fine powder
 *   INWARD toward ANTINODES (+grad |W|^2) in the lower cell (kappa*yRel < ~0.65), rises above
 *   antinodes, and returns OUTWARD toward nodes aloft (kappa*yRel > ~0.65).
 * Reference: van Gerner et al., J. Fluid Mech. 689 (2011); Hou et al., EML 49 (2021).
 */
export function sampleLagrangianMeanVelocity(
  fluid: ReducedFluidField,
  x: number,
  z: number,
  yRel: number,
  out: [number, number, number],
): [number, number, number] {
  if (fluid.omega <= 0) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    return out;
  }
  const yr = Math.max(0, yRel);
  const eta = yr / fluid.delta;
  const ky = fluid.kappa * yr;
  const pref = fluid.omega / (4 * fluid.kappa * fluid.delta);

  // Two-scale vertical profile: positive (toward antinode) throughout the Stokes layer and lower
  // Rayleigh streaming cell (ky < 0.65), smoothly reversing to outward return flow aloft (ky > 0.65)
  // so net horizontal mass flux across the cell integrates cleanly to zero.
  const gL = (1 - 1.55 * ky) * Math.exp(-1.55 * ky) * (0.7 + 0.45 * Math.exp(-0.8 * eta));

  const gx = sampleGrid(fluid.gradAmpSqX, fluid.size, x, z);
  const gz = sampleGrid(fluid.gradAmpSqZ, fluid.size, x, z);
  const a2 = sampleGrid(fluid.ampSq, fluid.size, x, z);

  // Upward streaming plume above antinodes, downward return above nodes, zero at plate (y=0)
  const vLag =
    0.45 *
    fluid.omega *
    fluid.kappa *
    (a2 - fluid.meanAmpSq) *
    Math.min(2.5, ky * 3) *
    Math.exp(-1.4 * ky);

  out[0] = pref * gL * gx;
  out[1] = vLag;
  out[2] = pref * gL * gz;
  return out;
}

/**
 * Combined instantaneous fluid velocity seen by a particle at height yRel above the plate:
 * oscillating 1st-order flow u_1(t) + steady Lagrangian streaming closure u_L(yRel).
 */
export function sampleParticleFluidVelocity(
  fluid: ReducedFluidField,
  x: number,
  z: number,
  yRel: number,
  cosPhase: number,
  sinPhase: number,
  out: [number, number, number],
  tmp: [number, number, number],
): [number, number, number] {
  sampleOscillatingAirVelocity(fluid, x, z, yRel, cosPhase, sinPhase, out);
  sampleLagrangianMeanVelocity(fluid, x, z, yRel, tmp);
  out[0] += tmp[0];
  out[1] += tmp[1];
  out[2] += tmp[2];
  return out;
}
