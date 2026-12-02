# Particle Material System & Provenance Registry

## 1. Primary Research Particles vs Comparison Materials

Project Chladni centers the experiment workflow around the actual research mixture while preserving legacy reference materials for comparative benchmarking:

| Role          | Material ID | Korean / English Name       | Default Diameter                          | Skeletal Density                               | Bulk Density | Sphericity $\psi$ | Default Provenance Status                                        |
| ------------- | ----------- | --------------------------- | ----------------------------------------- | ---------------------------------------------- | ------------ | ----------------- | ---------------------------------------------------------------- |
| **Primary A** | `sugar`     | 설탕 / Granulated Sugar     | `500 µm` (355–650 µm, lognormal)          | `1590 kg/m³`                                   | `850 kg/m³`  | `0.78`            | `LITERATURE` (sucrose crystal; commercial granulated range)      |
| **Primary B** | `tea`       | 녹차분말 / Green Tea Powder | **Unmeasured** (`85 µm` exploratory only) | **Unmeasured** (`1150 kg/m³` exploratory only) | `420 kg/m³`  | `0.55`            | **`UNKNOWN`** in Strict Mode · **`ASSUMED`** in Exploratory Mode |
| Comparison    | `sand`      | 규사 / Silica Sand          | `220 µm` (150–300 µm)                     | `2650 kg/m³`                                   | `1520 kg/m³` | `0.80`            | `LITERATURE` (quartz silica)                                     |
| Comparison    | `salt`      | 소금 / Table Salt           | `420 µm` (300–500 µm)                     | `2160 kg/m³`                                   | `1210 kg/m³` | `0.82`            | `LITERATURE` (NaCl cubic crystal; Bourrud et al., 2025)          |
| Validation    | `glass`     | 유리 비즈 / Glass Beads     | `500 µm` (355–500 µm)                     | `2500 kg/m³`                                   | `1500 kg/m³` | `0.98`            | `LITERATURE` (soda-lime spherical contact benchmark)             |
| Custom        | `custom`    | 사용자 정의 / Custom        | `350 µm`                                  | `1500 kg/m³`                                   | `750 kg/m³`  | `0.85`            | `ESTIMATED` (user-supplied)                                      |

---

## 2. Strict Provenance Taxonomy & Green Tea Powder Integrity

Every particle property carries an explicit provenance tag (`PropertyStatus` in `src/experiment/types.ts`):

- **`MEASURED`**: Directly measured on the research team's actual sample (with measurement range/method recorded).
- **`LITERATURE`**: Established handbook or peer-reviewed material value (e.g., sucrose crystal skeletal density $1590\text{ kg/m}^3$).
- **`ESTIMATED`**: Engineering estimate from related granular systems (e.g., sugar-on-aluminum kinetic friction).
- **`ASSUMED`**: Placeholder exploration hypothesis explicitly enabled by the researcher.
- **`UNKNOWN`**: Confirmed unmeasured parameter; blocks calculation in Strict Research Mode.

### Why Green Tea Powder Has Two Modes

The research team has **not yet measured** the actual particle size distribution (microscopy / laser diffraction / sieving) or true skeletal particle density (pycnometry) of their green tea powder sample. Therefore:

1. **Strict Research Mode (`evidenceMode: 'strict'`)**: Marks green tea diameter and density as `UNKNOWN` (`pending: ['diameter', 'density']`), displays empty inputs with `UNKNOWN` badges, and **blocks** particle simulation until the user enters measured values (`tests/laboratory.test.ts`, `tests/multiphysics.test.ts` Test `03.1`, `tests/browser/digital-twin.spec.ts`).
2. **Assumption Exploration Mode (`evidenceMode: 'exploratory'`)**: Permits parametric hypothesis exploration using explicitly flagged `ASSUMED` nominal values ($d = 85\ \mu\text{m}$, range $30\text{–}180\ \mu\text{m}$; skeletal $\rho_p = 1150\text{ kg/m}^3$, range $950\text{–}1400\text{ kg/m}^3$), displays a persistent amber warning banner in the UI, and stamps every generated simulation run with `dataOrigin: 'HYPOTHETICAL_SCENARIO'`.

### Skeletal Particle Density vs Bulk Density

- **Skeletal particle density ($\rho_p$)** governs single-grain mass $m = \frac{\pi}{6}\rho_p d^3$, gravitational inertia, and Stokes relaxation time $\tau_p \propto \rho_p d^2$.
- **Bulk density ($\rho_b$)** includes inter-grain void space ($\rho_b = (1 - \varepsilon)\rho_p$) and is tracked separately (`bulkDensity`) so porous plant powders like green tea ($\rho_b \approx 420\text{ kg/m}^3$ vs $\rho_p \approx 1150\text{ kg/m}^3$) are never confused with solid grain density.

---

## 3. Particle Size Distributions (PSD) & Mass-Fraction Sampling

Supported PSD types in `sampleParticleDiameter` and `expectedDiameterCubed` (`src/particles/presets.ts`):

1. **`uniform`**: Symmetric uniform interval $[d(1-s),\, d(1+s)]$.
2. **`lognormal`**: Box–Muller lognormal distribution clipped to $\pm 2.6\sigma$ matching real milled/crystallized powders.
3. **`sieve`**: Bounded sieve aperture interval (e.g., `355–650 µm`, `150–300 µm`).
4. **`histogram`**: User-entered multi-bin particle size histogram `{ min, max, weight }[]` with exact third-moment $\mathbb{E}[d^3] = \frac{\sum w_k (a_k+b_k)(a_k^2+b_k^2)/4}{\sum w_k}$.

When `ratioBasis === 'mass'` is selected for mixtures with large per-grain mass ratios (e.g., 500 µm sugar vs 85 µm green tea, $\approx 270:1$ per-grain mass), `initialParticles` (`src/simulation/particles.ts`) uses cumulative mass-tracking quota assignment so the realized sample mass fraction matches the requested target mass ratio accurately even at moderate particle counts (`tests/laboratory.test.ts`).

---

## 4. Material-Independent Architecture & Profile Library

- All new simulation, analysis, and UI code accesses species via `particleGroup(grains, 0 | 1)`, `speciesPair(grains)`, and `setSpeciesGroup(grains, slot, group)` rather than hardcoding `sand` or `salt`.
- Legacy `groups.sand` / `groups.salt` keys are kept synchronized for 100% backward compatibility with `chladni/2`–`chladni/5` sessions.
- Researchers can save, load, duplicate, and delete custom material profiles in `localStorage` (`loadSavedParticleProfiles`, `saveParticleProfile`, `deleteParticleProfile`), or pick one-click experiment mixture presets (`설탕 + 녹차분말 (가정 탐색)`, `설탕 + 녹차분말 (실제 연구·엄격)`, `설탕 단독`, `녹차분말 단독`, `규사 + 소금`, `유리 비즈`).

---

## 5. Visual Reconstruction & Physical/Display Independence

Physical diameter (`diameterMeters`) and visual rendering scale are strictly decoupled:

- **Granulated Sugar**: Faceted monoclinic crystal geometry (`ParticleRenderer.ts`) with translucent warm-ivory subsurface scattering, micro-roughness, and crisp controlled specular facet glints.
- **Green Tea Powder**: Multi-silhouette irregular fibers, flat leaf flakes, and ~30% micro-agglomerates with matte chlorophyll/olive tonal variation (`roughness ~0.92`, zero artificial green glow).
- **Five visual presets** (`ParticleDisplay.tsx`): `Natural Material`, `Species Identification`, `Actual Scale`, `Observation Enhanced`, and `Scientific Macro`. Changing visual magnification, representative splat count (up to 100,000), or shader preset **never** alters physical mass, diameter, integration trajectories, or analysis denominators.
