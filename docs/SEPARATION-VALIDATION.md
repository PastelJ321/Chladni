# Separation Validation, Numerical Verification & Performance Report

## 1. Quantitative Separation Metrics (`src/analysis/metrics.ts`)

All separation metrics are computed strictly from **directly integrated physical particles** — never from visual representative splats — and use **initial input mass/count denominators** so particles lost over open edges can never artificially inflate recovery or purity:

- **Zone Classification**: Using the active FEM amplitude field normalized by `field.peak`:
  - Node zone: $|W|/|W|_{\max} \le \tau_{\text{node}}$ (default `0.15`)
  - Intermediate zone: $\tau_{\text{node}} < |W|/|W|_{\max} < \tau_{\text{anti}}$
  - Antinode zone: $|W|/|W|_{\max} \ge \tau_{\text{anti}}$ (default `0.80`)
- **Area Enrichment**: $\text{Enrichment}_Z = \frac{f_{i,Z,\text{on-plate}}}{A_Z / A_{\text{plate}}}$ accounts for the true geometric area fraction of nodal and antinodal regions on the FEM field.
- **Purity** (within zone $Z$): $\text{Purity}_{i,Z} = \frac{M_{i,Z}}{M_{A,Z} + M_{B,Z}}$ (`null` if zone is empty).
- **Recovery** (initial input denominator): $\text{Recovery}_{i,Z} = \frac{M_{i,Z}}{M_{i,\text{initial}}}$ — satisfies the exact conservation identity:
  $$\text{Recovery}_{i,\text{node}} + \text{Recovery}_{i,\text{mid}} + \text{Recovery}_{i,\text{antinode}} + \text{LossFraction}_i = 1$$
- **Total Variation Spatial Separation (TV)**: $\text{TV}(P_A, P_B) = \tfrac{1}{2}\sum_{k} |p_{A,k} - p_{B,k}| \in [0, 1]$ on $16\times 16$ on-plate spatial density grids (`speciesDensityGrids`), tracked over time via `separationTimeline`.

---

## 2. Automated Verification & Emergent Physics Validation (`npm test`)

All **85 / 85 unit & multiphysics tests** pass (`node --import tsx --test tests/*.test.ts`), including **14 dedicated verification tests** in `tests/multiphysics.test.ts`:

### 2.1 Numerical Verification & Conservation Laws (Section 12A)

| Test    | Phenomenon Verified                                                                                 | Quantitative Result                                                                                                                              | Status |
| ------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| `12A.1` | Undriven stationary horizontal plate                                                                | `maxDistance === 0`, `lost === 0`, `state === 'undriven'`                                                                                        | PASS   |
| `12A.2` | Uniform oscillating plate ($\nabla W = 0$, $\Gamma = 2$)                                            | Vertical hopping $> 0.1\text{ mm}$; lateral drift $< 10^{-6}\text{ m}$; lateral $\mathbf{u}_1, \mathbf{u}_E, \mathbf{u}_L < 10^{-12}\text{ m/s}$ | PASS   |
| `12A.3` | Static $8^\circ$ tilted plate rolling vs analytic $\tfrac{1}{2}\cdot\tfrac{5}{7} g\sin(8^\circ)t^2$ | Relative displacement error $< 3\%$; disabling `applyTilt` gives `0` motion                                                                      | PASS   |
| `12A.4` | 250 random 3D DEM pairwise collisions (`resolveParticlePairCollision`)                              | Linear momentum conserved to $< 10^{-13}$; passive energy dissipation ($\Delta E \le 0$) on 250/250 pairs                                        | PASS   |
| `12A.5` | Stokes $\tau_p$ & Haider–Levenspiel non-spherical drag                                              | Exact analytical agreement ($< 10^{-12}$); monotonic increase with $Re_p$ and $1-\psi$                                                           | PASS   |
| `12A.6` | Eulerian vs Lagrangian streaming direction (van Gerner JFM 2011)                                    | At $y=0.35\delta$: $u_{E,x} < 0$ (toward node) while $u_{L,x} > 0$ (toward antinode); aloft ($y=1.2/\kappa$): $u_{L,x} < 0$ (return flow)        | PASS   |
| `12A.7` | Open-edge loss, physical rim & mass conservation ($22^\circ$ tilt)                                  | `remainingMass + lostMass === initialMass` ($< 10^{-9}$); `sum(recoveries) + lossFraction === 1`; `reflective` & `rim` retain 100%               | PASS   |
| `12A.8` | Timestep refinement (`32/64/128 spp`), direct BFS FEM vs `41×41` grid & determinism                 | Direct vs grid amplitude error $< 0.2\%$; bit-identical replay for identical seed                                                                | PASS   |

### 2.2 Emergent Physics & Causality Proof (Section 12B)

| Test / Case                              | Configuration                                                                                                                      | Node Fraction ($t_0 \to t_{\text{end}}$)            | Antinode Fraction ($t_0 \to t_{\text{end}}$)        | Spatial TV | Physical Interpretation                                                                                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Direct Chladni** (`12B.1`)             | Sugar $500\ \mu\text{m}$, vacuum, $220\text{ Hz}$, $\Gamma = 25.3$                                                                 | **25.4% → 79.2%**                                   | **15.4% → 2.9%**                                    | —          | Pure space-dependent bouncing diffusion (Abramian et al., 2025)                                                                                                           |
| **Inverse Chladni 1** (`12B.2`)          | Glass $500\ \mu\text{m}$, **strict vacuum**, $25\text{ Hz}$, $\Gamma = 0.92 \le 1$                                                 | 25.4% → 19.2%                                       | **15.4% → 50.8%**                                   | —          | Pure mechanical phase–slope rolling inversion without air or hopping (van Gerner PRE 2010; single-sphere trace within **1.1%** of analytic $+\tfrac{5}{14}\omega^2 A A'$) |
| **Mixed Separation — Air ON** (`12B.3a`) | Slot 0 Sugar ($500\ \mu\text{m}$) + Slot 1 Tea ($85\ \mu\text{m}$, ASSUMED), $250\text{ Hz}$, $\Gamma = 35.2$, DEM + Reduced Fluid | Sugar: **25.4% → 67.8%**<br>Tea: 25.4% → 11.5%      | Sugar: 16.1% → 5.9%<br>Tea: **14.8% → 78.7%**       | **0.868**  | Simultaneous Direct (sugar → nodes) + Air-Induced Inverse (tea → antinodes)                                                                                               |
| **Ablation — Air OFF** (`12B.3b`)        | Identical mixture with `airflow = false`                                                                                           | Sugar: **84.7%**<br>Tea: **82.0%**                  | Tea: **1.6%**                                       | 0.618      | Disabling airflow collapses fine-powder antinode enrichment from **78.7% → 1.6%** (both migrate to nodes)                                                                 |
| **Causality Size-Swap** (`12B.3c`)       | **Swapped**: Slot 0 = Tea ($85\ \mu\text{m}$), Slot 1 = Sugar ($500\ \mu\text{m}$)                                                 | Slot 0 (Tea): **6.8%**<br>Slot 1 (Sugar): **73.8%** | Slot 0 (Tea): **82.2%**<br>Slot 1 (Sugar): **6.6%** | **0.901**  | **Proof of zero species-label target bias**: physical inertia/drag alone governs node vs antinode destination                                                             |

### 2.3 Real FEM Resonant Plate Run (`251.5 Hz`, `4 µm` base drive, `Γ = 38.3`, Open Edge)

Captured in `artifacts/digital-twin/after/03-multiphysics-separation-top.png` and `12-presentation-ch08-metrics.png` (400 particles, 2.5 s, open unrimmed boundary):

- Sugar ($500\ \mu\text{m}$, $St = 1633.9$, $d/\delta = 3.62$): node accumulation enriched **27.5% → 40.6%** (**2.24×** area enrichment), node sugar purity **75.7%**.
- Open-edge boundary loss: **27.4%** of initial mixture physically exited the unrimmed edges (tracked via `lossEvents` and displayed on the `edge-loss` layer).
- Spatial separation TV: **0.719**.

---

## 3. Browser, Cross-Browser, Stability & Performance Verification

### 3.1 Browser E2E & Cross-Browser Matrix

- **Chromium Playwright Suite (`19 / 19` PASS, zero console/page errors)**:
  - `tests/browser/laboratory.spec.ts` (9 tests: dark laboratory, Sugar+Tea macro PBR, sweep/replay/binary session IO, apparatus persistence + CAD reference, connector calibration, strict tea UNKNOWN enforcement + contact engine, cinematic director/cutaway/section/ghost/WebGL context loss recovery/fullscreen presentation, offline Service Worker + IndexedDB reload, mobile `390×844` low-quality mode, worker cancellation).
  - `tests/browser/refinement.spec.ts` (3 tests: wide-aspect SVG plot cursor + keyboard, macro preset release, sugar/glass macro shaders).
  - `tests/browser/research.spec.ts` (2 tests: synthetic 4-corner image homography + manual counting, video frame offset + session restore).
  - `tests/browser/digital-twin.spec.ts` (5 tests: Sugar+Tea provenance strict/exploratory blocking, multiphysics FEM+DEM+Fluid run + 5 new visualization layers + 8-case Worker ablation study, 5 apparatus profiles + 5 observations + 10-chapter Presentation Director + Ch 06 Eulerian/Lagrangian toggle + Presentation Package export, responsive zero-overflow checks at `1920×1080`, `2560×1440`, and `1024×768`).
- **Firefox Desktop Native WebGL Smoke (`scripts/firefox-smoke.mjs`, Firefox 159.0)**: `success: true`, `errors: []`, optical materials `['sugar', 'glass']`, physical count verified (`artifacts/laboratory-firefox-smoke.json`).

### 3.2 Before vs After Rendering Performance (Apple M5, ANGLE Metal, 1200×700 CSS, DPR 1.5)

Measured under identical viewport, DPR, warmup (18 frames), and 3500 ms sampling (`artifacts/digital-twin/before/performance.json` vs `artifacts/digital-twin/after/performance.json`):

| Scenario                            | Before (`main` `5413dd0`)           | After (`feat/scientific-digital-twin`)  | Delta              |
| ----------------------------------- | ----------------------------------- | --------------------------------------- | ------------------ |
| 5,000 particles · Hero · Standard   | 60.00 FPS · CPU 2.94 ms · 123 calls | **60.00 FPS · CPU 2.25 ms · 120 calls** | **−23% CPU**       |
| 20,000 particles · Hero · Standard  | 60.00 FPS · CPU 2.74 ms · 123 calls | **60.00 FPS · CPU 2.18 ms · 120 calls** | **−20% CPU**       |
| 50,000 particles · Hero · Standard  | 60.00 FPS · CPU 3.64 ms · 123 calls | **60.00 FPS · CPU 2.46 ms · 120 calls** | **−32% CPU**       |
| 100,000 splats · Hero · Standard    | 60.00 FPS · CPU 3.66 ms · 123 calls | **60.00 FPS · CPU 2.83 ms · 120 calls** | **−23% CPU**       |
| 100,000 splats · Hero · Low (DPR 1) | 60.00 FPS · CPU 3.11 ms · 123 calls | **60.00 FPS · CPU 3.17 ms · 120 calls** | Stable 60 FPS      |
| 20,000 particles · Macro PBR        | 60.00 FPS · 60 calls · 209k tris    | **60.00 FPS · 57 calls · 179k tris**    | **−15% triangles** |

### 3.3 60-Second Continuous Stability Smoke (`scripts/stability.mjs`, ANGLE Metal)

- 6 consecutive 10-second playback cycles (20,000 particles): locked **60.00 FPS** across all 6 cycles.
- Main JS heap stabilized at **72.92 MB** (`72.15 → 72.57 → 72.89 → 72.92 → 72.92 → 72.92 MB`), `canvasCount = 1`, `modalSolves = 1`, `errors = []`.

---

## 4. Explicit Scope & Limitations

1. **Not yet a calibrated physical digital twin**: Simulation separation outcomes explore physical hypotheses under stated assumptions and **do not** prove physical separation on the school team's uncalibrated apparatus.
2. **Reduced-order airflow**: `src/simulation/fluid.ts` is an `EXPERIMENTAL APPROXIMATION` (one-way Stokes/Rayleigh streaming closure). It omits full 3D incompressible Navier–Stokes turbulence, two-way dense powder loading feedback, and plate-edge acoustic diffraction vortices.
3. **DEM geometry & electrostatics**: Interparticle collisions use equivalent-volume 3D spheres rather than polyhedral/fibrous multi-sphere meshes; electrostatic charging and capillary humidity bridges are not explicitly modeled beyond optional JKR cohesion.
4. **Green tea properties**: Until measured by microscopy/sieving and pycnometry, green tea runs represent `HYPOTHETICAL_SCENARIO` explorations only.
