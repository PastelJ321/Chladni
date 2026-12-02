export type Boundary = 'center' | 'simply-supported' | 'clamped' | 'cantilever';
export type ConnectionParameter = 'kz' | 'krx' | 'kry' | 'cz' | 'mass';

export type PropertyStatus = 'MEASURED' | 'LITERATURE' | 'ESTIMATED' | 'ASSUMED' | 'UNKNOWN';
export type DataOrigin =
  | 'PHYSICAL_OBSERVATION'
  | 'FEM_CALCULATION'
  | 'PARTICLE_SIMULATION'
  | 'CALIBRATED_ESTIMATE'
  | 'HYPOTHETICAL_SCENARIO'
  | 'CONCEPTUAL_VISUALIZATION';

export interface PropertyProvenance {
  status: PropertyStatus;
  range?: [number, number];
  reference?: string;
}

export interface PlateConnection {
  enabled: true;
  kz: number;
  krx: number;
  kry: number;
  cz: number;
  crx: number;
  cry: number;
  mass: number;
  width: number;
  height: number;
  status: 'estimated' | 'measured' | 'calibrated';
  reference: string;
  ranges?: Partial<Record<ConnectionParameter, [number, number]>>;
}

export interface Plate {
  width: number;
  height: number;
  thickness: number;
  density: number;
  young: number;
  poisson: number;
  damping: number;
  boundary: Boundary;
  supportX: number;
  supportY: number;
  mesh: number;
  material: string;
  connection?: PlateConnection;
  /** Number of modal eigenvectors retained in synthesis (default 24). */
  modeCount?: number;
  /** Sampling grid resolution for field evaluation (default 41). */
  fieldResolution?: number;
  /** Static apparatus tilt angles (deg) projected into particle gravity vector. */
  tiltX?: number;
  tiltY?: number;
  dampingSource?: {
    method: 'half-power';
    frequency: number;
    lowerHz: number;
    upperHz: number;
    reference: string;
  };
}

export interface Drive {
  kind: 'base' | 'force';
  frequency: number;
  start: number;
  end: number;
  samples: number;
  force: number;
  displacement: number;
  x: number;
  y: number;
  duration: number;
  signal: 'sine' | 'sweep';
  /** Optional adaptive frequency refinement around narrow resonance peaks. */
  adaptiveSweep?: boolean;
  /** Explicitly distinguish prescribed displacement from an assumed speaker transfer curve. */
  speakerModel?: 'prescribed' | 'assumed-rolloff';
}

export type ParticleMaterialId = 'sugar' | 'tea' | 'sand' | 'salt' | 'glass' | 'custom';
export type SizeDistributionKind = 'uniform' | 'lognormal' | 'sieve' | 'histogram';
export type EdgeBoundaryCondition = 'open' | 'rim' | 'reflective';
export type ComputeMode = 'explore' | 'research' | 'reference' | 'presentation';
export type ParticleModelKind = 'drift' | 'contact' | 'multiphysics';
export type FluidModelKind = 'none' | 'stokes-still' | 'reduced-streaming';
export type EvidenceMode = 'strict' | 'exploratory';

export type NumericArray = number[] | Float32Array;

export interface ParticleHistogramBin {
  /** Lower bound in meters */
  min: number;
  /** Upper bound in meters */
  max: number;
  /** Relative weight (non-negative) */
  weight: number;
}

export interface ParticleCohesion {
  enabled: boolean;
  /** Effective work of adhesion / surface energy gamma_eff (J/m^2); unmeasured unless recorded */
  surfaceEnergy: number;
  /** Optional ambient relative humidity (% RH) note */
  moistureRH?: number;
  status: PropertyStatus;
  reference?: string;
}

export interface ParticlePhysicalProperties {
  diameterMeters: number;
  density: number;
  bulkDensity?: number;
  shape: number;
  sphericity?: number;
  aspectRatio?: number;
  friction: number;
  staticFriction?: number;
  rollingResistance?: number;
  restitution?: number;
  species: ParticleMaterialId;
}

export type VisualPresentationMode = 'natural' | 'species' | 'actual' | 'observe' | 'macro';

export interface ParticleVisualProperties {
  mode: 'actual' | 'observe';
  apparentSize: number;
  minimumPixelDiameter: number;
  displayMagnification: number;
  count: number;
  LOD: 'auto' | 'sprites';
  shadingMode: 'material' | 'species';
  /** Optional preset visual mode selector mapped cleanly onto mode/shadingMode/camera */
  visualPreset?: VisualPresentationMode;
  overrides?: Partial<Record<'sand' | 'salt' | 'a' | 'b', { color: string; roughness: number }>>;
}

export interface ParticleGroup {
  material?: ParticleMaterialId;
  label?: string;
  /** Mean equivalent volume diameter (m) */
  diameter: number;
  /** Relative spread / half-width (uniform) or geometric CV (lognormal) */
  spread: number;
  /** Size distribution family */
  sizeDistribution?: SizeDistributionKind;
  /** Optional user-entered size histogram (for sizeDistribution === 'histogram') */
  histogram?: ParticleHistogramBin[];
  /** True skeletal particle density rho_p (kg/m^3), distinct from bulk density */
  density: number;
  /** Bulk / poured powder density rho_bulk (kg/m^3), distinct from particle density */
  bulkDensity?: number;
  /** Wadell sphericity psi in (0.2, 1.0] used in non-spherical drag */
  sphericity?: number;
  /** Aspect ratio (major/minor axis) >= 1 */
  aspectRatio?: number;
  /** Surface roughness indicator (0 smooth .. 1 rough) */
  surfaceRoughness?: number;
  /** Kinetic sliding friction coefficient mu_k */
  friction: number;
  /** Static friction coefficient mu_s */
  staticFriction?: number;
  /** Interparticle sliding friction coefficient mu_pp */
  interparticleFriction?: number;
  /** Rolling resistance coefficient mu_r */
  rollingResistance?: number;
  /** Drag shape correction factor */
  shape: number;
  sieve: string;
  pending?: ('diameter' | 'density')[];
  evidence?: {
    size: 'measured' | 'estimated' | 'default' | 'literature' | 'assumed' | 'unknown';
    density: 'measured' | 'estimated' | 'default' | 'literature' | 'assumed' | 'unknown';
    reference: string;
  };
  /** Detailed per-property provenance & uncertainty ranges */
  provenance?: Partial<
    Record<
      | 'diameter'
      | 'density'
      | 'bulkDensity'
      | 'friction'
      | 'restitution'
      | 'rollingResistance'
      | 'sphericity'
      | 'cohesion',
      PropertyProvenance
    >
  >;
  restitution?: number;
  cohesion?: ParticleCohesion;
  moistureNote?: string;
}

export interface MultiphysicsOptions {
  /** Oscillating viscous boundary layer + streaming air transport */
  airflow: boolean;
  fluidModel: FluidModelKind;
  /** 3D spatial-hash particle-particle DEM collisions */
  particleCollisions: boolean;
  /** Rolling resistance torque */
  rollingResistance: boolean;
  /** Conditional particle cohesion (requires explicit enable; unmeasured unless recorded) */
  cohesion: boolean;
  /** Project device tiltX/tiltY into 3D gravity vector */
  applyTilt: boolean;
  /** Non-spherical facet impact scatter parameterized by (1 - sphericity) */
  nonSphericalScatter: boolean;
  /** Edge boundary condition */
  edgeBoundary: EdgeBoundaryCondition;
  /** Physical rim height (m) when edgeBoundary === 'rim' */
  rimHeight: number;
  /** Direct BFS Hermite element evaluation vs grid interpolation */
  directFemEval: boolean;
  /** Samples per oscillation period for time integration */
  periodSamples: 32 | 64 | 128;
  /** Airflow vector visualization mode */
  airflowView?: 'lagrangian' | 'eulerian' | 'oscillating';
}

export interface Grains {
  /** Legacy v0.3–v0.5 keyed slots; kept synchronized with species[0]/species[1] */
  groups?: { sand: ParticleGroup; salt: ParticleGroup };
  /** Material-name-independent species array [Species A, Species B] */
  species?: [ParticleGroup, ParticleGroup];
  /** 'sand' = Species A only, 'salt' = Species B only, 'mixture' = Species A + B */
  kind: 'sand' | 'salt' | 'mixture';
  diameter: number;
  spread: number;
  density: number;
  saltDensity: number;
  shape: number;
  friction: number;
  count: number;
  seed: number;
  ratio: number;
  distribution: 'uniform' | 'spot' | 'paint';
  spots: [number, number][];
  transport: number;
  ratioBasis?: 'count' | 'mass';
  model?: ParticleModelKind;
  stillAirDrag?: boolean;
  /** Research mode: strict blocks UNKNOWN measurements; exploratory permits ASSUMED values */
  evidenceMode?: EvidenceMode;
  /** High-level computation mode selector */
  computeMode?: ComputeMode;
  /** Multiphysics ablation & numerical parameters */
  multiphysics?: MultiphysicsOptions;
}

export interface Config {
  plate: Plate;
  drive: Drive;
  grains: Grains;
  device?: import('./device').DeviceProfile;
  deviceLibrary?: import('./device').DeviceProfile[];
}

export interface ModalResult {
  source: 'FEM';
  key: string;
  plate: Plate;
  frequencies: number[];
  vectors: number[][];
  baseParticipation: number[];
  freeDofs: number;
  residuals: number[];
  mass: number;
  support: [number, number];
  elapsedMs: number;
  connector?: { displacement: number[]; rotationX: number[]; rotationY: number[] };
}

export interface Field {
  size: number;
  real: number[];
  imag: number[];
  amplitude: number[];
  peak: number;
  frequency: number;
  source: 'FEM';
  key: string;
}

export interface SweepPoint {
  frequency: number;
  rms: number;
}

export interface Sweep {
  points: SweepPoint[];
  peaks: SweepPoint[];
  source: 'FEM';
  key: string;
}

export interface GrainFrame {
  time: number;
  positions: NumericArray;
  distance: NumericArray;
  heights?: NumericArray;
  /** Per-particle active mask (1 = on plate, 0 = lost off edge). Absent in reflective runs. */
  active?: Uint8Array | number[];
}

export interface LostParticleEvent {
  id: number;
  species: 0 | 1;
  time: number;
  /** Normalized exit coordinates on plate boundary [0..1] */
  x: number;
  y: number;
  mass: number;
}

export interface DimensionlessSpeciesNumbers {
  species: 0 | 1;
  label: string;
  diameterM: number;
  densityKgM3: number;
  relaxationTimeS: number;
  stokesNumber: number;
  particleReynolds: number;
  boundaryLayerRatio: number;
  bondNumber: number | null;
  regimeNote: string;
}

export interface DimensionlessSummary {
  frequencyHz: number;
  peakAmplitudeM: number;
  maxGamma: number;
  stokesLayerM: number;
  flexuralWavenumber: number;
  species: DimensionlessSpeciesNumbers[];
}

export interface Run {
  key: string;
  source: 'approximation';
  dataOrigin?: DataOrigin;
  config: Config;
  fields: Field[];
  frames: GrainFrame[];
  diameters: number[];
  species: number[];
  masses: number[];
  lost: number;
  lostMass?: number;
  lossEvents?: LostParticleEvent[];
  recordHz?: number;
  precision?: 'float32';
  motion?: {
    state: 'undriven' | 'below-threshold' | 'stationary' | 'moving';
    maxGamma: number;
    movingCount: number;
    maxDistance: number;
    totalMass: number;
  };
  dt: number;
  elapsedMs: number;
  model?: 'cycle-averaged-drift' | 'impact-contact' | 'fem-dem-fluid';
  engineVersion?: string;
  dimensionless?: DimensionlessSummary;
  diagnostics?: {
    impacts: number;
    particleCollisions?: number;
    energyDissipated: number;
    particleInteractions: boolean;
    stillAirDrag: boolean;
    airflowModel?: FluidModelKind;
    edgeBoundary?: EdgeBoundaryCondition;
    tiltApplied?: [number, number];
    maxPenetration: number;
    maxInterparticleOverlap?: number;
    substeps: number;
    maxHopHeight?: number;
    rollingResistance?: boolean;
    cohesionEnabled?: boolean;
    directFemEval?: boolean;
    momentumResidual?: number;
    assumptions?: string[];
  };
}

export interface RecordEntry {
  id: string;
  name: string;
  config: Config;
  modal: ModalResult;
  sweep: Sweep;
  run: Run | null;
  created: string;
  notes?: {
    observation: string;
    discrepancy: string;
    reproducibility: 'unknown' | 'single' | 'reproduced' | 'failed';
  };
  observations?: import('../analysis/observationTypes').ObservationSnapshot;
  calibration?: import('../solver/calibration').CalibrationReport;
}

export type Workspace = 'experiment' | 'analyze' | 'device';
export type Layer =
  | 'material'
  | 'amplitude'
  | 'displacement'
  | 'velocity'
  | 'acceleration'
  | 'contour'
  | 'mesh'
  | 'trace'
  | 'density'
  | 'vector'
  | 'species-density'
  | 'airflow'
  | 'zones'
  | 'contacts'
  | 'edge-loss';

export interface ViewSettings {
  layer: Layer;
  camera: 'hero' | 'top' | 'macro';
  structure: 'assembled' | 'exploded' | 'assembly' | 'section' | 'cutaway' | 'ghost';
  sectionAxis: 'x' | 'y' | 'z';
  sectionPosition: number;
  explosion: number;
  assembly: number;
  gain: number;
  mode: number;
  showMode: boolean;
  particles: boolean;
  selected: string | null;
  quality: 'high' | 'standard' | 'low';
  phase: number;
  airflowView?: 'lagrangian' | 'eulerian' | 'oscillating';
  particleVisual?: ParticleVisualProperties;
}
