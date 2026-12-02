import type { Config, Field, ModalResult, Sweep } from '../experiment/types';
import { responseKey, sweepKey } from '../experiment/config';
import { sampleMode } from './modal';
import { compliantCoefficients } from './compliantResponse';

/** Assumed speaker frequency transfer rolloff (ONLY when explicitly enabled; never a measured calibration). */
export function speakerTransferGain(c: Config, frequency: number): number {
  if (c.drive.speakerModel !== 'assumed-rolloff') return 1;
  // Illustrative assumed electro-mechanical rolloff: low-frequency suspension rolloff (~45 Hz)
  // and high-frequency cone/coil mass rolloff (~650 Hz). Clearly flagged as ASSUMED.
  const fLow = 45,
    fHigh = 650;
  const lowPass = 1 / Math.sqrt(1 + (frequency / fHigh) ** 2);
  const highPass = (frequency / fLow) ** 2 / Math.sqrt(1 + (frequency / fLow) ** 4);
  return Math.max(0.05, Math.min(1.5, lowPass * highPass));
}

export function coefficients(modal: ModalResult, c: Config, frequency: number) {
  const gain = speakerTransferGain(c, frequency);
  if (c.plate.connection?.enabled) {
    const coeffs = compliantCoefficients(modal, c, frequency);
    if (gain === 1) return coeffs;
    return coeffs.map(([re, im]) => [re * gain, im * gain] as [number, number]);
  }
  const w = 2 * Math.PI * frequency;
  return modal.frequencies.map((f, i) => {
    const wn = 2 * Math.PI * f,
      a = wn * wn - w * w,
      b = 2 * c.plate.damping * wn * w;
    const force =
      (c.drive.kind === 'base'
        ? modal.baseParticipation[i] * w * w * c.drive.displacement
        : sampleMode(modal, i, c.drive.x, c.drive.y) * c.drive.force) * gain;
    return [(force * a) / (a * a + b * b), (-force * b) / (a * a + b * b)];
  });
}

export function responseField(
  modal: ModalResult,
  c: Config,
  frequency = c.drive.frequency,
  size = c.plate.fieldResolution ?? 41,
): Field {
  const q = coefficients(modal, c, frequency),
    gain = speakerTransferGain(c, frequency),
    real: number[] = [],
    imag: number[] = [],
    amplitude: number[] = [];
  let peak = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let re =
          c.drive.kind === 'base' && !c.plate.connection?.enabled ? c.drive.displacement * gain : 0,
        im = 0;
      for (let i = 0; i < q.length; i++) {
        const shape = sampleMode(modal, i, x / (size - 1), y / (size - 1));
        re += shape * q[i][0];
        im += shape * q[i][1];
      }
      const amp = Math.hypot(re, im);
      real.push(re);
      imag.push(im);
      amplitude.push(amp);
      peak = Math.max(peak, amp);
    }
  return {
    source: 'FEM',
    key: responseKey(c, frequency),
    size,
    real,
    imag,
    amplitude,
    peak,
    frequency,
  };
}

export function frequencySweep(modal: ModalResult, c: Config): Sweep {
  const evalRms = (frequency: number) => {
    const q = coefficients(modal, c, frequency);
    return {
      frequency,
      rms: Math.sqrt(q.reduce((s, v) => s + v[0] ** 2 + v[1] ** 2, 0) / modal.mass),
    };
  };
  let points = Array.from({ length: c.drive.samples }, (_, i) => {
    const frequency = c.drive.start + ((c.drive.end - c.drive.start) * i) / (c.drive.samples - 1);
    return evalRms(frequency);
  });

  // Optional adaptive refinement around modal frequencies inside the sweep window (captures narrow high-Q peaks).
  if (c.drive.adaptiveSweep) {
    const extraFreqs = new Set<number>();
    const dfBase = (c.drive.end - c.drive.start) / Math.max(1, c.drive.samples - 1);
    for (const fn of modal.frequencies) {
      if (fn < c.drive.start || fn > c.drive.end) continue;
      const bw = Math.max(0.5, 2 * c.plate.damping * fn);
      const span = Math.min(dfBase * 1.5, bw * 2.5);
      for (const offset of [-1, -0.5, -0.2, 0, 0.2, 0.5, 1]) {
        const f = fn + offset * span;
        if (f > c.drive.start && f < c.drive.end) extraFreqs.add(Math.round(f * 1000) / 1000);
      }
    }
    if (extraFreqs.size > 0) {
      const merged = [...points, ...Array.from(extraFreqs, evalRms)].sort(
        (a, b) => a.frequency - b.frequency,
      );
      points = merged.filter((p, i) => i === 0 || p.frequency - merged[i - 1].frequency > 1e-4);
    }
  }

  const peaks = points
    .filter(
      (v, i) =>
        i > 0 &&
        i < points.length - 1 &&
        v.rms > points[i - 1].rms &&
        v.rms >= points[i + 1].rms &&
        v.rms > 1e-15,
    )
    .sort((a, b) => b.rms - a.rms)
    .slice(0, 12)
    .sort((a, b) => a.frequency - b.frequency);
  return { source: 'FEM', key: sweepKey(c), points, peaks };
}

export function sampleGrid(values: ArrayLike<number>, size: number, x: number, y: number) {
  const gx = Math.max(0, Math.min(size - 1.000001, x * (size - 1))),
    gy = Math.max(0, Math.min(size - 1.000001, y * (size - 1))),
    ix = Math.floor(gx),
    iy = Math.floor(gy),
    tx = gx - ix,
    ty = gy - iy;
  return (
    (values[iy * size + ix] * (1 - tx) + values[iy * size + ix + 1] * tx) * (1 - ty) +
    (values[(iy + 1) * size + ix] * (1 - tx) + values[(iy + 1) * size + ix + 1] * tx) * ty
  );
}
