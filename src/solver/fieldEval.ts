import type { Config, Field, ModalResult, Plate } from '../experiment/types';
import { basis, hermite, pointDofs } from './basis';
import { coefficients, sampleGrid, speakerTransferGain } from './response';

const G = 9.80665;

export interface PlateKinematics {
  w: number;
  dwdt: number;
  d2wdt2: number;
  dwdx: number;
  dwdy: number;
  normal: [number, number, number];
  phase: number;
  amplitude: number;
  gamma: number;
}

/** Sample mode value AND exact physical first derivatives (dw/dx, dw/dy) directly from BFS Hermite basis. */
export function sampleModeWithGrad(
  result: ModalResult,
  mode: number,
  x: number,
  y: number,
): [number, number, number] {
  const p = result.plate,
    n = p.mesh,
    dx = p.width / n,
    dy = p.height / n,
    { ids, s, t } = pointDofs(x, y, n),
    hx = hermite(s),
    hy = hermite(t),
    vec = result.vectors[mode];
  let w = 0,
    wx = 0,
    wy = 0,
    idx = 0;
  for (const [nx, ny] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ])
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const i = nx * 2 + a,
        j = ny * 2 + b,
        q = vec[ids[idx++]];
      w += hx[0][i] * hy[0][j] * q;
      wx += ((hx[1][i] * hy[0][j]) / dx) * q;
      wy += ((hx[0][i] * hy[1][j]) / dy) * q;
    }
  return [w, wx, wy];
}

/** Precomputed complex nodal DOF vector W = W_re + i W_im for fast O(16) direct BFS element evaluation. */
export interface DirectPlateField {
  modal: ModalResult;
  frequency: number;
  omega: number;
  baseShift: number;
  dofRe: Float64Array;
  dofIm: Float64Array;
}

export function buildDirectPlateField(
  modal: ModalResult,
  config: Config,
  frequency = config.drive.frequency,
): DirectPlateField {
  const q = coefficients(modal, config, frequency),
    size = (modal.plate.mesh + 1) ** 2 * 4,
    dofRe = new Float64Array(size),
    dofIm = new Float64Array(size);
  for (let m = 0; m < q.length; m++) {
    const vec = modal.vectors[m],
      qr = q[m][0],
      qi = q[m][1];
    for (let k = 0; k < size; k++) {
      dofRe[k] += vec[k] * qr;
      dofIm[k] += vec[k] * qi;
    }
  }
  const baseShift =
    config.drive.kind === 'base' && !config.plate.connection?.enabled
      ? config.drive.displacement * speakerTransferGain(config, frequency)
      : 0;
  return {
    modal,
    frequency,
    omega: 2 * Math.PI * frequency,
    baseShift,
    dofRe,
    dofIm,
  };
}

/** Exact BFS Hermite element evaluation of complex displacement and spatial gradients in O(16) ops. */
export function evalDirectComplex(
  direct: DirectPlateField,
  x: number,
  y: number,
): { re: number; im: number; rx: number; ix: number; ry: number; iy: number } {
  const p = direct.modal.plate,
    n = p.mesh,
    dx = p.width / n,
    dy = p.height / n,
    { ids, s, t } = pointDofs(x, y, n),
    hx = hermite(s),
    hy = hermite(t),
    dofRe = direct.dofRe,
    dofIm = direct.dofIm;
  let re = direct.baseShift,
    im = 0,
    rx = 0,
    ix = 0,
    ry = 0,
    iy = 0,
    idx = 0;
  for (const [nx, ny] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ])
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const i = nx * 2 + a,
        j = ny * 2 + b,
        dof = ids[idx++],
        qr = dofRe[dof],
        qi = dofIm[dof],
        n0 = hx[0][i] * hy[0][j],
        nx0 = (hx[1][i] * hy[0][j]) / dx,
        ny0 = (hx[0][i] * hy[1][j]) / dy;
      re += n0 * qr;
      im += n0 * qi;
      rx += nx0 * qr;
      ix += nx0 * qi;
      ry += ny0 * qr;
      iy += ny0 * qi;
    }
  return { re, im, rx, ix, ry, iy };
}

/** Full instantaneous plate kinematics directly from BFS FEM element functions. */
export function evalDirectKinematics(
  direct: DirectPlateField,
  x: number,
  y: number,
  phase: number,
): PlateKinematics {
  const c = evalDirectComplex(direct, x, y),
    cos = Math.cos(phase),
    sin = Math.sin(phase),
    w = c.re * cos - c.im * sin,
    dwdt = -direct.omega * (c.re * sin + c.im * cos),
    d2wdt2 = -direct.omega * direct.omega * w,
    dwdx = c.rx * cos - c.ix * sin,
    dwdy = c.ry * cos - c.iy * sin,
    norm = Math.hypot(dwdx, 1, dwdy),
    amplitude = Math.hypot(c.re, c.im);
  return {
    w,
    dwdt,
    d2wdt2,
    dwdx,
    dwdy,
    normal: [-dwdx / norm, 1 / norm, -dwdy / norm],
    phase: Math.atan2(c.im, c.re),
    amplitude,
    gamma: (direct.omega * direct.omega * amplitude) / G,
  };
}

/** Full instantaneous plate kinematics from a sampled Field grid. */
export function evalGridKinematics(
  field: Field,
  plate: Plate,
  x: number,
  y: number,
  phase: number,
): PlateKinematics {
  const omega = 2 * Math.PI * field.frequency,
    cos = Math.cos(phase),
    sin = Math.sin(phase),
    re = sampleGrid(field.real, field.size, x, y),
    im = sampleGrid(field.imag, field.size, x, y),
    delta = Math.max(0.004, 0.5 / (field.size - 1)),
    xa = Math.max(0, x - delta),
    xb = Math.min(1, x + delta),
    ya = Math.max(0, y - delta),
    yb = Math.min(1, y + delta),
    wa =
      sampleGrid(field.real, field.size, xa, y) * cos -
      sampleGrid(field.imag, field.size, xa, y) * sin,
    wb =
      sampleGrid(field.real, field.size, xb, y) * cos -
      sampleGrid(field.imag, field.size, xb, y) * sin,
    wc =
      sampleGrid(field.real, field.size, x, ya) * cos -
      sampleGrid(field.imag, field.size, x, ya) * sin,
    wd =
      sampleGrid(field.real, field.size, x, yb) * cos -
      sampleGrid(field.imag, field.size, x, yb) * sin,
    w = re * cos - im * sin,
    dwdt = -omega * (re * sin + im * cos),
    d2wdt2 = -omega * omega * w,
    dwdx = (wb - wa) / ((xb - xa) * plate.width),
    dwdy = (wd - wc) / ((yb - ya) * plate.height),
    norm = Math.hypot(dwdx, 1, dwdy),
    amplitude = Math.hypot(re, im);
  return {
    w,
    dwdt,
    d2wdt2,
    dwdx,
    dwdy,
    normal: [-dwdx / norm, 1 / norm, -dwdy / norm],
    phase: Math.atan2(im, re),
    amplitude,
    gamma: (omega * omega * amplitude) / G,
  };
}

/** Linear modal estimate of static gravity sag w_static(x,y) under plate self-weight rho*h*g. */
export function staticGravitySag(
  modal: ModalResult,
  size = 25,
): { grid: Float64Array; maxSagM: number } {
  const qStatic = modal.frequencies.map((f, i) => {
    const wn = 2 * Math.PI * f;
    return wn > 1e-6 ? (-G * modal.baseParticipation[i]) / (wn * wn) : 0;
  });
  const grid = new Float64Array(size * size);
  let maxSagM = 0;
  for (let iy = 0; iy < size; iy++) {
    for (let ix = 0; ix < size; ix++) {
      const x = ix / (size - 1),
        y = iy / (size - 1);
      const { ids, s, t } = pointDofs(x, y, modal.plate.mesh);
      const { N } = basis(
        s,
        t,
        modal.plate.width / modal.plate.mesh,
        modal.plate.height / modal.plate.mesh,
      );
      let w = 0;
      for (let m = 0; m < qStatic.length; m++) {
        const vec = modal.vectors[m];
        let phi = 0;
        for (let k = 0; k < 16; k++) phi += N[k] * vec[ids[k]];
        w += phi * qStatic[m];
      }
      grid[iy * size + ix] = w;
      maxSagM = Math.max(maxSagM, Math.abs(w));
    }
  }
  return { grid, maxSagM };
}
