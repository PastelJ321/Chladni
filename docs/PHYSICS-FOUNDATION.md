# Physics Foundation — Direct & Inverse Chladni Mixed Particle Separation

## 1. Research Mandate and Scope

This document establishes the physical basis for **Project Chladni (Scientific Digital Twin)** investigating _"입경 통제 및 구동 주파수에 따른 직접·역 클라드니 혼합 입자 분리"_ (Direct and Inverse Chladni Mixed Particle Separation under Size Control and Driving Frequency).

A central design principle of this software is **physical causality without fabricated targets**:

- Neither sugar nor green tea powder receives any species-specific attractive force toward nodal lines or antinodes.
- Both direct and inverse Chladni behaviors emerge solely from the coupled equations of plate kinematics, 3D granular contact mechanics, interparticle DEM collisions, tilted gravity, and reduced-order plate-induced fluid transport.
- Swapping the physical parameters (diameter, density, sphericity, friction) of Species A and Species B reverses their spatial destinations identically (`tests/multiphysics.test.ts` Test `12B.3`).

---

## 2. Literature Review & Explicit Access Disclosure

Per scientific integrity standards, we explicitly disclose what source materials were consulted versus not directly accessible in full PDF form:

| #   | Citation                                                                                                                                                                                         | DOI                                 | Access Scope                                                                                                         | Physical Contribution Incorporated                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | van Gerner, H. J., van der Weele, K., van der Hoef, M. A., & van der Meer, D. (2010). _Inversion of Chladni patterns by tuning the vibrational acceleration_. **Physical Review E**, 82, 012301. | `10.1103/PhysRevE.82.012301`        | Public bibliographic abstract & University of Twente repository summary accessed; paywalled full PDF not downloaded. | Demonstrated that at low dimensionless acceleration $\Gamma = \omega^2 A / g \le 1$, grains stay in contact with the plate and **roll toward antinodes** even in vacuum (mechanical phase–slope coupling), whereas for $\Gamma > 1$ bouncing drives coarse grains to nodal lines.                                                                                                                                                                 |
| 2   | van Gerner, H. J., van der Weele, K., van der Hoef, M. A., & van der Meer, D. (2011). _Air-induced inverse Chladni patterns_. **Journal of Fluid Mechanics**, 689, 203–220.                      | `10.1017/jfm.2011.411`              | Public Cambridge Core abstract & Twente repository/open metadata accessed; paywalled full PDF not downloaded.        | Demonstrated that above a vibrating Chladni plate in air, fine low-inertia grains accumulate at **antinodes** due to oscillating air + steady streaming. Critically distinguished **time-averaged Eulerian velocity** (pointing toward **nodes** near the plate) from **Lagrangian mean transport** including Stokes drift (pointing toward **antinodes** in the lower boundary/streaming cell, rising above antinodes, returning outward aloft). |
| 3   | Hou, Y., et al. (2021). _Particles separation using the inverse Chladni pattern enhanced local Brazil nut effect_. **Extreme Mechanics Letters**, 49, 101466.                                    | `10.1016/j.eml.2021.101466`         | Public ScienceDirect abstract & metadata accessed; full PDF not downloaded.                                          | Showed acoustic streaming vortices and inverse Chladni confinement combine with local granular agitation/segregation (local Brazil nut effect) to separate mixed granular species across nodal/antinodal zones.                                                                                                                                                                                                                                   |
| 4   | Bourrud, F., Perez Compte, A., Lanoy, M., & Robin, O. (2025). _Sorting particles in the air using direct and inverse Chladni patterns of a vibrating plate_. **Powder Technology**, 457, 120867. | `10.1016/j.powtec.2025.120867`      | Public ScienceDirect abstract & bibliographic summary accessed; full PDF not downloaded.                             | Demonstrated decimetric-scale air-assisted particle sorting on a vibrating plate using real granular mixtures (e.g., table salt, lycopodium, iced tea dry mix) by exploiting the direct/inverse crossover via driving frequency and grain size/inertia.                                                                                                                                                                                           |
| 5   | Abramian, A., Protière, S., Lazarus, A., & Devauchelle, O. (2025). _Chladni patterns explained by the space-dependent diffusion of bouncing grains_. **Physical Review Research**, 7, L032001.   | `10.1103/PhysRevResearch.7.L032001` | Open-access APS abstract & arXiv/PRR summary accessed.                                                               | Established that direct Chladni patterns on a vibrating plate are governed quantitatively by **space-dependent diffusion** $D(x,y)$ of bouncing irregular grains: isotropic random bounces scale with local plate velocity/amplitude, so grains perform a spatially inhomogeneous random walk and accumulate where diffusivity $D(x,y)$ is minimal (nodal lines).                                                                                 |

> **Transparency Note**: Exact empirical fitting coefficients reported only inside paywalled figures/tables of Papers 1–4 were **not** guessed or copied as measured constants. All constitutive closures implemented in `src/simulation/fluid.ts` and `src/simulation/multiphysics.ts` are derived from first-principles mechanics and dimensional scaling, explicitly labeled `EXPERIMENTAL APPROXIMATION` where reduced-order fluid closures are used.

---

## 3. Distinguishing the Physical Mechanisms

A common misconception is that inverse Chladni patterns arise from a single cause (such as "low density floats" or "air blows everything to antinodes"). Real granular separation on a vibrating plate reflects the competition of **seven distinct physical mechanisms**:

### 3.1 Plate Flexural Kinematics

The Kirchhoff–Love thin-plate finite element solver (`src/solver/modal.ts`, `src/solver/response.ts`, `src/solver/fieldEval.ts`) computes the steady-state complex deflection field $W(x,y) = W_r(x,y) + i W_i(x,y)$:
$$w(x,y,t) = \operatorname{Re}\!\left[W(x,y) e^{i\omega t}\right] = W_r \cos(\omega t) - W_i \sin(\omega t)$$
From $W(x,y)$ we obtain consistent surface velocity $\dot w$, vertical acceleration $\ddot w$, surface slopes $\partial w/\partial x, \partial w/\partial y$, unit normal $\mathbf{n} = (-\partial w/\partial x,\, 1,\, -\partial w/\partial y)/\sqrt{1 + (\partial w/\partial x)^2 + (\partial w/\partial y)^2}$, local phase $\phi = \operatorname{atan2}(W_i, W_r)$, and local dimensionless acceleration:
$$\Gamma(x,y) = \frac{\omega^2 |W(x,y)|}{g}$$
Because forced response is a complex superposition of damped modes, **low-amplitude valleys of forced response are never conflated with single undamped eigenmode nodes**.

### 3.2 Direct Chladni: Space-Dependent Diffusion of Bouncing Grains ($\Gamma > 1$, High $St$)

When $\Gamma > 1$, grains detach ballistically from the plate. Because real crystals (sugar, sand, salt) are non-spherical and faceted ($\psi < 1$), each impact transfers vertical kinetic energy into lateral velocity with an isotropic zero-mean angular scatter $\sigma_\theta \propto \sqrt{1 - \psi}$. Larger plate amplitude $|W(x,y)|$ creates higher launch speeds $v_y \sim \omega |W|$, longer flight times $t_{\text{fly}} \sim 2 v_y / g$, and larger local horizontal diffusivity $D(x,y) \propto (\Delta x_{\text{hop}})^2 / (2 t_{\text{fly}})$ (Abramian et al., 2025). Grains diffuse away from high-amplitude antinodes and become trapped in low-amplitude nodal zones where $\Gamma(x,y) \lesssim 1$.

### 3.3 Inverse Chladni Mechanism 1: Mechanical Rolling Inversion ($\Gamma \le 1$, Even in Vacuum)

When $\Gamma \le 1$, grains do not detach ballistically. On a vibrating slope $w_x = A'(x)\cos(\omega t)$, the effective normal force varies in phase with the plate vertical acceleration:
$$N(t) = m\bigl(g + \ddot w\bigr) = m\bigl(g - \omega^2 A(x) \cos(\omega t)\bigr)$$
For a solid sphere rolling without slip along the slope, the instantaneous lateral acceleration is $a_x(t) = -\frac{5}{7}(g + \ddot w) w_x$. Averaging over one oscillation period ($\langle \cos\omega t \rangle = 0$, $\langle \cos^2\omega t \rangle = \tfrac{1}{2}$) yields a net drift **toward antinodes**:
$$\langle a_x \rangle = +\frac{5}{14} \omega^2 A(x) A'(x) = +\frac{5}{28} \omega^2 \frac{\partial (A^2)}{\partial x} > 0$$
This purely mechanical inversion occurs **in strict vacuum** when rolling resistance $\mu_r$ is sufficiently low (van Gerner et al., 2010), and is reproduced quantitatively by our 3D discrete contact integrator (`tests/multiphysics.test.ts` Test `12B.2`: glass spheres at 25 Hz, $\Gamma = 0.92$, vacuum enrich antinodes from 15.4% → 50.8%; single-sphere displacement matches the analytic formula within 1.1%).

### 3.4 Inverse Chladni Mechanism 2: Air-Induced Streaming Transport ($\Gamma > 1$, Low $St$)

In ambient air ($\rho_a = 1.204\text{ kg/m}^3$, $\mu_a = 1.81\times 10^{-5}\text{ Pa}\cdot\text{s}$), a vibrating plate generates:

1. A **viscous Stokes boundary layer** of thickness $\delta = \sqrt{2\nu_a / \omega}$ ($\approx 138\ \mu\text{m}$ at 250 Hz).
2. A **first-order oscillating airflow** $\mathbf{u}_1(\mathbf{x}, t)$ decaying vertically with the flexural evanescent wavenumber $\kappa = \sqrt{\max(k_p^2 - k_{\text{air}}^2,\, k_{\min}^2)}$.
3. **Second-order steady streaming** (Rayleigh / Schlichting streaming) spanning the lower boundary cell ($y_{\text{rel}} \lesssim 0.65\kappa^{-1}$) with an outward return flow aloft.

Crucially (van Gerner et al., 2011):

- **Eulerian mean velocity** $\mathbf{u}_E$ near the plate points **toward nodes** ($-\nabla_h |W|^2$).
- **Lagrangian mean transport** $\mathbf{u}_L = \mathbf{u}_E + \mathbf{u}_S$ (incorporating Stokes drift from the vertically oscillating boundary) points **toward antinodes** ($+\nabla_h |W|^2$) inside the lower streaming cell, rises above antinodes, and returns outward toward nodes aloft.

Whether a particle follows this inward streaming depends on its **Stokes relaxation time** and **Stokes number**:
$$\tau_p = \frac{\rho_p d^2}{18 \mu_a K_{\text{shape}}}, \qquad St = \omega \tau_p, \qquad \frac{d}{\delta}$$
At $f = 250\text{ Hz}$ ($\delta = 138\ \mu\text{m}$):

- **Granulated sugar** ($d \approx 500\ \mu\text{m}$, $\rho_p = 1590\text{ kg/m}^3$): $\tau_p \approx 1034\text{ ms}$, $St \approx 1634$, $d/\delta \approx 3.62$ → inertial bouncing dominates (**Direct Chladni → nodes**).
- **Green tea powder** (exploratory ASSUMED $d \approx 85\ \mu\text{m}$, $\rho_p = 1150\text{ kg/m}^3$): $\tau_p \approx 16.1\text{ ms}$, $St \approx 25.5$, $d/\delta \approx 0.62$ → once airborne ($\Gamma > 1$ breaks surface friction), fluid drag couples strongly to $\mathbf{u}_L$ (**Air-induced Inverse Chladni → antinodes**).

### 3.5 Interparticle Collisions, Friction, Rolling Resistance, Cohesion, Tilt & Open Edges

- **3D DEM interparticle collisions** (`resolveParticlePairCollision`): conserve 3D linear momentum to machine precision ($< 10^{-13}$) and strictly dissipate kinetic energy ($\Delta E \le 0$). Prevent unphysical particle overlap and mediate crowding/segregation at nodal lines and antinode heaps.
- **Static vs kinetic friction & rolling resistance**: higher friction and rolling resistance suppress low-$\Gamma$ rolling inversion and elevate the onset amplitude required for motion.
- **Conditional short-range cohesion** (JKR-like pull-off, default OFF unless enabled): fine powders can exhibit high Bond number $Bo = F_{\text{coh}} / (mg)$ causing agglomeration and suppressed separation; because surface energy is unmeasured for green tea powder, cohesion is explicitly gated and labeled `ESTIMATED/ASSUMED`.
- **Static apparatus tilt** ($\theta_x, \theta_y$): rotates gravity $\mathbf{g} = (g\sin\theta_x,\,-g\cos\theta_x\cos\theta_y,\,g\sin\theta_y\cos\theta_x)$ in plate coordinates, producing continuous downhill bias and asymmetric edge loss.
- **Open-edge boundary**: unrimmed plates allow grains whose centers cross $x \notin [0, L_x]$ or $y \notin [0, L_y]$ to physically fall off the plate; lost particles remain in the initial mass denominator for recovery and loss-rate reporting.

---

## 4. Mapping Between Physical Reality and Software Models

| Phenomenon                                    | Physical Reality                                                         | Implementation Status in Project Chladni                                                                                                   | Classification                                            |
| --------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Plate bending modes & forced complex response | 3D elastic plate + real adhesive/wood coupler                            | 2D Kirchhoff–Love BFS FEM + optional rank-3 lumped compliant connector (`modal.ts`, `response.ts`, `compliantResponse.ts`)                 | `FEM_CALCULATION` (ideal or uncalibrated unless measured) |
| Plate–particle impact & rolling               | 3D faceted rigid/viscoelastic contact                                    | 3D solid-sphere impulse + static/kinetic Coulomb friction + rolling resistance + zero-mean facet scatter (`multiphysics.ts`, `contact.ts`) | `PARTICLE_SIMULATION`                                     |
| Particle–particle collisions                  | Polyhedral/fibrous multi-body DEM                                        | $O(N)$ spatial-hash 3D sphere impulse DEM + optional JKR cohesion (`spatialHash.ts`, `multiphysics.ts`)                                    | `PARTICLE_SIMULATION`                                     |
| Vibrating-plate airflow                       | Full 3D unsteady Navier–Stokes + two-way powder coupling + edge vortices | Reduced-order two-scale Stokes boundary layer + Rayleigh Lagrangian/Eulerian streaming (one-way coupling) (`fluid.ts`)                     | **`EXPERIMENTAL APPROXIMATION`** (NOT full 3D CFD)        |
| Green tea powder properties                   | Unmeasured actual sample PSD, skeletal density, moisture, electrostatics | Blocked in `strict` mode (`UNKNOWN`); explicitly flagged `ASSUMED` in `exploratory` mode                                                   | `HYPOTHETICAL_SCENARIO` until measured                    |
| Speaker electromechanical drive               | Nonlinear frequency-dependent voice-coil/cone transfer function          | Prescribed base displacement or optional explicitly marked `ASSUMED` rolloff                                                               | `ASSUMED` unless laser/accelerometer measured             |
