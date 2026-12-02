import type {
  Config,
  DimensionlessSpeciesNumbers,
  DimensionlessSummary,
  Field,
  ParticleGroup,
} from '../experiment/types';
import { particleGroup } from '../experiment/config';
import { PARTICLE_PRESETS, materialId } from '../particles/presets';

export const GRAVITY = 9.80665;
export const AIR_DENSITY = 1.204; // kg/m^3 at 20 C, 1 atm
export const AIR_VISCOSITY = 1.81e-5; // Pa*s at 20 C
export const AIR_KINEMATIC_VISCOSITY = AIR_VISCOSITY / AIR_DENSITY; // ~1.503e-5 m^2/s
export const AIR_SOUND_SPEED = 343.0; // m/s

/** Kirchhoff-Love flexural wavenumber k_p = (rho*h*omega^2 / D)^(1/4) bounded below by fundamental plate scale. */
export function plateFlexuralWavenumber(plate: Config['plate'], frequencyHz: number): number {
  const omega = 2 * Math.PI * Math.max(0.1, frequencyHz);
  const D = (plate.young * plate.thickness ** 3) / (12 * (1 - plate.poisson ** 2));
  const kp = ((plate.density * plate.thickness * omega * omega) / Math.max(1e-12, D)) ** 0.25;
  const kMin = Math.PI / Math.max(plate.width, plate.height);
  return Math.max(kMin, kp);
}

/** Stokes viscous boundary layer thickness delta = sqrt(2*nu / omega). */
export function stokesBoundaryLayer(frequencyHz: number): number {
  const omega = 2 * Math.PI * Math.max(0.1, frequencyHz);
  return Math.sqrt((2 * AIR_KINEMATIC_VISCOSITY) / omega);
}

/** Low-Re Stokes relaxation time tau_p = rho_p * d^2 / (18 * mu * K_shape). */
export function particleRelaxationTime(group: ParticleGroup, diameterM = group.diameter): number {
  const kShape = Math.max(0.5, group.shape || 1);
  return (group.density * diameterM * diameterM) / (18 * AIR_VISCOSITY * kShape);
}

/** Haider-Levenspiel (1989) non-spherical drag multiplier relative to spherical Stokes drag 3*pi*mu*d*u. */
export function dragMultiplier(reParticle: number, sphericity = 1, kShape = 1): number {
  const psi = Math.max(0.25, Math.min(1, sphericity));
  const k = Math.max(0.5, kShape);
  if (reParticle <= 1e-6) return k;
  const A = Math.exp(2.3288 - 6.4581 * psi + 2.4486 * psi * psi);
  const B = 0.0964 + 0.5565 * psi;
  const C = Math.exp(4.905 - 13.8944 * psi + 18.4222 * psi * psi - 10.2599 * psi * psi * psi);
  const D = Math.exp(1.4681 + 12.2584 * psi - 20.7322 * psi * psi + 15.8855 * psi * psi * psi);
  const lowReTerm = k * (1 + A * Math.pow(reParticle, B));
  const formDragTerm = (reParticle / 24) * (C / (1 + D / reParticle));
  return lowReTerm + formDragTerm;
}

/** Compute dimensionless fluid-granular parameters for active species at a given plate field. */
export function computeDimensionlessSummary(
  config: Config,
  field: Field | null,
): DimensionlessSummary {
  const frequencyHz = field?.frequency ?? config.drive.frequency;
  const omega = 2 * Math.PI * frequencyHz;
  const peakAmplitudeM =
    field?.peak ?? (config.drive.kind === 'base' ? config.drive.displacement : 0);
  const maxGamma = (omega * omega * peakAmplitudeM) / GRAVITY;
  const stokesLayerM = stokesBoundaryLayer(frequencyHz);
  const flexuralWavenumber = plateFlexuralWavenumber(config.plate, frequencyHz);
  const peakPlateVelocity = omega * peakAmplitudeM;

  const activeSlots: (0 | 1)[] =
    config.grains.kind === 'sand' ? [0] : config.grains.kind === 'salt' ? [1] : [0, 1];

  const species: DimensionlessSpeciesNumbers[] = activeSlots.map((slot) => {
    const grp = particleGroup(config.grains, slot);
    const label = grp.label ?? PARTICLE_PRESETS[materialId(config.grains, slot)].label;
    const d = grp.diameter;
    const tau = particleRelaxationTime(grp, d);
    const stokesNumber = omega * tau;
    const particleReynolds = (AIR_DENSITY * peakPlateVelocity * d) / AIR_VISCOSITY;
    const boundaryLayerRatio = d / Math.max(1e-9, stokesLayerM);

    let bondNumber: number | null = null;
    if (grp.cohesion?.enabled && grp.cohesion.surfaceEnergy > 0) {
      const r = d * 0.5;
      const mass = (grp.density * Math.PI * d * d * d) / 6;
      const fCoh = 1.5 * Math.PI * grp.cohesion.surfaceEnergy * r;
      bondNumber = mass > 0 ? fCoh / (mass * GRAVITY) : null;
    }

    let regimeNote = '정지 / 임계 미만';
    if (maxGamma <= 0.05) {
      regimeNote = '무구동 또는 미소 진동';
    } else if (maxGamma <= 1.0) {
      regimeNote =
        boundaryLayerRatio < 1.2 && stokesNumber < 30
          ? 'Γ≤1 저가속 구름 · 경계층 내부 (역 패턴 후보)'
          : 'Γ≤1 도약 임계 미만 (저마찰 시 구름 역 패턴 가능)';
    } else if (boundaryLayerRatio <= 1.5 && stokesNumber < 45) {
      regimeNote = '경계층 내 저관성 (유동 수송 민감 · 역 클라드니 후보)';
    } else if (stokesNumber > 100) {
      regimeNote = '고관성 도약 지배 (공간 의존적 확산 · 직접 클라드니 후보)';
    } else {
      regimeNote = '도약·공기 항력 경합 구간 (조건 의존)';
    }

    return {
      species: slot,
      label,
      diameterM: d,
      densityKgM3: grp.density,
      relaxationTimeS: tau,
      stokesNumber,
      particleReynolds,
      boundaryLayerRatio,
      bondNumber,
      regimeNote,
    };
  });

  return {
    frequencyHz,
    peakAmplitudeM,
    maxGamma,
    stokesLayerM,
    flexuralWavenumber,
    species,
  };
}
