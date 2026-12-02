# Multiphysics Engine Architecture (`fem-dem-fluid/1.0`)

## 1. Overview & Compute Modes

Project Chladni provides three selectable particle engines via `config.grains.model` and four compute presets via `config.grains.computeMode`:

| Compute Mode   | Particle Engine                      | Integration                                             | Typical Count                             | Purpose                                     |
| -------------- | ------------------------------------ | ------------------------------------------------------- | ----------------------------------------- | ------------------------------------------- |
| `EXPLORE`      | `drift`                              | Cycle-averaged heuristic ($120\text{ Hz}$)              | Up to 50,000                              | Rapid qualitative mode/frequency preview    |
| `RESEARCH`     | `multiphysics` (`fem-dem-fluid/1.0`) | 3D FEM + DEM + Reduced Fluid (`32 spp`)                 | 200–1,200                                 | Quantitative separation & mechanism study   |
| `REFERENCE`    | `multiphysics` (`fem-dem-fluid/1.0`) | 3D FEM + DEM + Reduced Fluid (`64 spp`, direct BFS FEM) | 100–600                                   | Convergence check & high-fidelity reference |
| `PRESENTATION` | Saved Run Playback                   | Zero-recompute GPU interpolation                        | Recorded count (up to 100k visual splats) | Smooth 60 FPS auditorium presentation       |

The legacy `contact` engine (`impact-contact/1.0`, independent 3D spheres without DEM or airflow) is preserved for direct baseline comparison and full regression compatibility.

---

## 2. Structural Plate Engine (Kirchhoff–Love BFS FEM)

- **Elements**: Bogner–Fox–Schmit (BFS) $C^1$-continuous rectangular plate elements (16 DOF per element: $w, w_x, w_y, w_{xy}$ at 4 nodes) in `src/solver/modal.ts`.
- **Configurable fidelity**:
  - Mesh density: `4×4`, `6×6`, `8×8`.
  - Retained modes: `12`, `24` (standard), `36` (`plate.modeCount`).
  - Response field grid resolution: `25×25`, `41×41` (standard), `65×65` (`plate.fieldResolution`).
  - Direct element evaluation (`src/solver/fieldEval.ts`): evaluates complex $W(x,y)$ and exact analytical slopes $\partial W/\partial x, \partial W/\partial y$ directly from BFS Hermite shape functions when `multiphysics.directFemEval` is enabled. Verified against the `41×41` bilinear grid within `< 0.2%` amplitude error (`tests/multiphysics.test.ts` Test `12A.8`).
- **Adaptive frequency sweep**: optional `drive.adaptiveSweep` inserts dense local frequency samples around narrow resonance peaks without altering modal eigenfrequencies.
- **Speaker transfer separation**: `drive.speakerModel` separates prescribed base displacement (`prescribed`) from an explicitly tagged non-measured rolloff curve (`assumed-rolloff`).

---

## 3. 3D Particle Time Integrator (`src/simulation/multiphysics.ts`)

### 3.1 Memory Layout & Determinism

- **Structure-of-Arrays (SoA)** `Float64Array` state (`px, pz, py, vx, vy, vz, wx, wy, wz, radius, mass, invMass, invInertia`) and `Uint8Array` active mask (`1` on-plate, `0` physically exited).
- Deterministic PRNG (`seededRandom`) guarantees bit-identical trajectories for identical seeds across repeated runs (`tests/multiphysics.test.ts` Test `12A.8`).
- Time step:
  $$\Delta t = \min\!\left(\frac{1}{480},\, \frac{1}{N_{\text{spp}} \cdot \max(1, f_{\max})}\right), \qquad N_{\text{spp}} \in \{32, 64, 128\}$$

### 3.2 Body Forces & Exact Exponential Fluid Drag Integrator

Static apparatus tilt $(\theta_x, \theta_y)$ rotates gravity in plate-attached coordinates:
$$\mathbf{g} = \bigl(g\sin\theta_x,\; -g\cos\theta_x\cos\theta_y,\; g\sin\theta_y\cos\theta_x\bigr)$$
With buoyancy factor $B = 1 - \rho_a/\rho_p$ and particle drag relaxation time:
$$\tau_p = \frac{\rho_p d^2}{18 \mu_a\, f_D(Re_p, \psi, K_{\text{shape}})}$$
where $f_D$ is the Haider–Levenspiel (1989) non-spherical drag multiplier (`src/simulation/dimensionless.ts`), velocities update via the **unconditionally stable exact exponential integrator** (preventing stiffness blow-up even for $d = 20\ \mu\text{m}$ powders with $\tau_p \ll \Delta t$):
$$\mathbf{v}^{n+1} = \mathbf{u}_f + \bigl(\mathbf{v}^n - \mathbf{u}_f\bigr) e^{-\Delta t/\tau_p} + B\mathbf{g}\,\tau_p\!\left(1 - e^{-\Delta t/\tau_p}\right)$$

### 3.3 Reduced-Order Plate-Induced Airflow (`src/simulation/fluid.ts`)

> **Model Classification**: `EXPERIMENTAL APPROXIMATION` (one-way fluid→particle coupling; not full 3D Navier–Stokes CFD).

Precomputed once per response field keyframe:

- Flexural evanescent decay wavenumber $\kappa = \sqrt{\max(k_p^2 - (\omega/c_0)^2, (\pi/L_{\max})^2)}$ and Stokes layer thickness $\delta = \sqrt{2\nu_a / \omega}$.
- **First-order oscillating flow** $\mathbf{u}_1(x,z,y_{\text{rel}},t)$ satisfying no-slip $\mathbf{u}_{1,h}(0)=0$ and kinematic matching $u_{1,y}(0) = \dot w$, vanishing identically laterally on a uniform plate ($\nabla W = 0$).
- **Eulerian mean velocity** $\mathbf{u}_E$ (visualization & validation): points toward **nodes** ($-\nabla_h |W|^2$) inside the Stokes layer, vanishing at the wall.
- **Lagrangian mean transport** $\mathbf{u}_L = \mathbf{u}_E + \mathbf{u}*S$: uses a two-scale profile across the inner Stokes layer ($\delta$) and outer Rayleigh streaming cell ($\kappa^{-1}$):
  $$g_L(y_{\text{rel}}) = (1 - 1.55\,\kappa y_{\text{rel}})\,e^{-1.55\,\kappa y_{\text{rel}}}\bigl(0.7 + 0.45\,e^{-0.8\,y_{\text{rel}}/\delta}\bigr)$$
  pointing **toward antinodes** ($+\nabla_h |W|^2$) for $\kappa y*{\text{rel}} < 0.65$ and reversing smoothly to outward return flow aloft ($\kappa y_{\text{rel}} > 0.65$).

### 3.4 Plate–Particle Contact, Friction, Rolling Resistance & Non-Spherical Scatter

When particle height penetrates the vibrating plate surface ($y_p < w(x,z,t) + r/n_y$):

1. Position is projected onto the local surface; normal approach velocity $v_n = \mathbf{v}_{\text{rel}} \cdot \mathbf{n}$ determines ballistic bounce ($v_n < -\max(0.001, 2g\Delta t)$) vs sustained contact ($e = 0$).
2. For ballistic bounces with `nonSphericalScatter` enabled, an isotropic zero-mean random facet normal tilt $\sigma_\theta = 0.65\sqrt{1 - \psi}$ with uniform azimuth $\phi \in [0, 2\pi)$ captures crystal corner/facet bouncing diffusion (Abramian et al., 2025).
3. Contact slip speed selects static friction $\mu_s$ vs kinetic friction $\mu_k$, and `impact()` (`src/simulation/contact.ts`) applies exact 3D solid-sphere normal + Coulomb tangential impulse (guaranteed passive energy dissipation).
4. During sustained non-bouncing contact, rolling resistance decelerates pure rolling consistently at $\Delta v = -\tfrac{5}{7}\mu_r j_n$, $\Delta \omega = \Delta v / r$, preserving the $v = \omega r$ rolling constraint.

### 3.5 $O(N)$ Spatial-Hash 3D DEM Collisions & Conditional Cohesion

- `SpatialHashGrid` (`src/simulation/spatialHash.ts`) uses preallocated flat `Int32Array` cell heads and linked-list indices (zero per-step heap allocations) with cell size $\max(2.5 d_{\max}, 2.5\text{ mm})$.
- `resolveParticlePairCollision` computes exact 3D rigid-sphere normal restitution + tangential Coulomb friction impulses (`mEffT = (2/7) mEffN`) and mass-weighted overlap separation. Verified across 250 random 3D impacts to conserve linear momentum to $< 10^{-13}$ and strictly dissipate kinetic energy (`tests/multiphysics.test.ts` Test `12A.4`).
- Optional short-range JKR-like pull-off cohesion (`1.5 π γ_eff R_eff`, cutoff $1.25(r_i + r_j)$) applies equal-and-opposite momentum-conserving impulses when explicitly enabled.

### 3.6 Edge Boundary Conditions

- `open` (default): particles whose centers exit $[0, L_x] \times [0, L_y]$ transition to `active[i] = 0`, increment `lost` and `lostMass`, and append a `LostParticleEvent` (`id, species, time, x, y, mass`).
- `rim`: physical retaining wall of height `rimHeight` reflects grains with `gap < rimHeight` and allows over-rim escape when `gap >= rimHeight`.
- `reflective`: idealized closed wall retained strictly as a comparison benchmark.

---

## 4. Measured Performance & Scaling (Apple M5, Node / ANGLE Metal)

### Multiphysics Solver Scaling (`251.5 Hz`, `1.0 s`, `32 spp` = `8,049` substeps, DEM + Reduced Fluid + Open Edge)

Measured via `artifacts/digital-twin/after/multiphysics-benchmark.json` (FEM modal solve: `142.8 ms` cached once per plate):

| Particles | Substeps | Elapsed Time | Plate Impacts | DEM Collisions | Open-Edge Lost | Scaling      |
| --------- | -------- | ------------ | ------------- | -------------- | -------------- | ------------ |
| 100       | 8,049    | 740.2 ms     | 23,581        | 2              | 10             | 1.00×        |
| 300       | 8,049    | 1,624.8 ms   | 67,419        | 16             | 43             | 2.19× (3× N) |
| 600       | 8,049    | 2,944.8 ms   | 129,844       | 128            | 80             | 3.98× (6× N) |

### Off-Thread Architecture & Session Schema (`chladni/6`)

- FEM modal solves, frequency sweeps, particle integration, calibration, and parametric/ablation studies all run in dedicated Web Workers (`src/solver/worker.ts`, `src/solver/calibrationWorker.ts`) using zero-copy `ArrayBuffer` transfers (`positions`, `distance`, `heights`, `active`).
- Session schema `chladni/6` persists `frame.active`, `lost`, `lostMass`, `lossEvents`, `dimensionless`, `diagnostics`, and full provenance metadata while remaining backward-compatible with `chladni/2`–`chladni/5`.
