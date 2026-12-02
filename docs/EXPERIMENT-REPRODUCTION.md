# Physical Apparatus History & Qualitative Experiment Reproduction

## 1. Chronological Apparatus Profiles (`src/experiment/device.ts`)

Rather than presenting an idealized bolted laboratory shaker as the team's actual hardware, Project Chladni preserves the chronological build history of the real school research apparatus alongside proposed upgrades and idealized references:

| Profile ID            | Label                                | Construction / Coupler Style | Recorded Status & Purpose                                                                                                                                                                  |
| --------------------- | ------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `box-v1`              | 초기 장치 · v1 박스 접착 (박리 기록) | `adhesive` / `box-tape`      | Initial cardboard box + double-sided tape coupling; suffered adhesive peel/delamination during vibration.                                                                                  |
| `current` _(default)_ | 현재 장치 · v2 나무토막+글루건       | `adhesive` / `wood-glue`     | Unperforated aluminum plate bonded via a small wooden block and hot-glue to a woofer cone. Exact plate dimensions, mass, hot-glue stiffness, and level tilt remain unmeasured (`unknown`). |
| `small-plate`         | 소형 판 · v3 추가 확보 알루미늄판    | `adhesive` / `wood-glue`     | Smaller acquired aluminum plate variant (exact dimensions pending caliper measurement; illustrative working dimensions marked `estimated`).                                                |
| `reinforced`          | 개선 제안 · 얇은 나무판 보강 접착    | `adhesive` / `thin-wood`     | Proposed design upgrade: wide thin wooden load-spreading pad + rigid bonding + leveling feet (`estimated` exploration parameters, not measured hardware).                                  |
| `ideal`               | 이상 고정 · 볼트 체결 기준 모델      | `bolted` / `bolted`          | Idealized central bolted clamp benchmark for theoretical FEM and literature comparison.                                                                                                    |

---

## 2. Recorded Preliminary Physical Observations (All 5 Preserved Unaltered)

All five qualitative observations from the team's physical preliminary trials are stored in `createDeviceProfile('current').observations` (`src/experiment/device.ts`) and displayed in both the Apparatus panel (`DeviceProfilePanel.tsx`) and Presentation Chapter 09 (`PresentationOverlay.tsx`):

| ID        | Observation        | Material             | Reported Frequency  | Qualitative Pattern / Finding                                                                                                                   | Replication Status     |
| --------- | ------------------ | -------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Obs A** | `obs-100`          | 설탕 (Sugar)         | `100 Hz`            | Central square combined with an X-like diagonal figure observed once; subsequent trials failed to reproduce after adhesive/coupler instability. | `no` (재현 실패)       |
| **Obs D** | `obs-tea`          | 녹차분말 (Green Tea) | Unrecorded (`null`) | Structural instability of the apparatus observed during green tea preliminary test; particle size and true density unmeasured.                  | `unverified` (확인 전) |
| **Obs B** | `obs-220`          | 설탕 (Sugar)         | `220 Hz`            | Three long parallel-like lines (center and both flanks) reported qualitatively.                                                                 | `unverified` (확인 전) |
| **Obs C** | `obs-250`          | 설탕 (Sugar)         | `250 Hz`            | Central accumulation transitioning toward a roughly circular ring distribution reported qualitatively.                                          | `unverified` (확인 전) |
| **Obs E** | `obs-sugar-recent` | 설탕 (Sugar)         | Unrecorded (`null`) | Recent sugar preliminary run showed visible grain agitation/movement but failed to form a distinct standing Chladni pattern.                    | `no` (재현 실패)       |

---

## 3. Why 100 / 220 / 250 Hz Are NOT Hardcoded as FEM Resonances

On the uncalibrated working reference plate ($300 \times 300 \times 2.0\text{ mm}$ aluminum, ideal central point clamp), the Kirchhoff–Love BFS FEM computes the first 10 natural frequencies at:
`39.9, 39.9, 61.9, 72.6, 105.3, 193.4, 193.4, 251.5, 361.9, 361.9 Hz`.

Notice two critical scientific distinctions:

1. **No forced frequency matching**: Even though `105.3 Hz` and `251.5 Hz` lie numerically near the qualitatively reported `100 Hz` and `250 Hz`, the real physical plate's exact thickness, width, alloy modulus, wooden-block/hot-glue compliance $(k_z, k_{rx}, k_{ry}, c_z)$, eccentric mounting offset, and woofer impedance have **not been measured**. Therefore, agreement or mismatch with `100 / 220 / 250 Hz` is displayed transparently as an **uncalibrated comparison**, never as proof of calibration.
2. **Diagnosing Pattern Formation Failure (`APPARATUS_SENSITIVITY_SCENARIOS`)**: Five built-in sensitivity presets in `DeviceProfilePanel.tsx` and `sweeps.ts` let researchers isolate why real trials (Obs A replication failure, Obs D instability, Obs E motion-without-pattern) fail:
   - `ideal-level`: Ideal level center-supported reference ($\theta = 0^\circ$).
   - `tilted-1.5deg`: $1.5^\circ$ static tilt → continuous downhill gravity bias $g\sin(1.5^\circ) \approx 0.257\text{ m/s}^2$ driving asymmetric edge runoff.
   - `eccentric-5pct`: 5% off-center wood-block placement → breaks nodal symmetry and excites asymmetric mixed modes.
   - `low-stiffness-glue`: Soft compliant hot-glue pad ($k_z = 8\text{ kN/m}$, high damping $c_z$) → shifts resonances downward and attenuates transmissibility so $\Gamma$ stays weak or unstable.
   - `reinforced-thin-wood`: Wider thin-wood load-spreading pad ($55\times 55\text{ mm}$, $k_z = 90\text{ kN/m}$) → restores symmetric mode excitation and improves repeatability.

---

## 4. Physical Measurements Still Required to Calibrate a True Digital Twin

To transition this platform from an **exploratory physics simulator** to a **physically validated digital twin** of the team's actual hardware, the following physical measurements remain necessary:

1. **Plate geometry & mass**: Vernier caliper thickness ($\pm 0.02\text{ mm}$), width/height ($\pm 0.5\text{ mm}$), and digital scale mass ($\pm 0.1\text{ g}$) of each aluminum plate (v2 & v3).
2. **Leveling & eccentricity**: Digital inclinometer $(\theta_x, \theta_y)$ before each trial and ruler measurement of wood-block center offset $(x_c, y_c)$.
3. **Resonance & transfer-function calibration**: Measured resonance peaks (via microphone/accelerometer or high-contrast sugar trials across at least 4–6 repeatable modes) with held-out validation modes imported into `CalibrationPanel.tsx`, plus plate displacement/acceleration amplitude vs speaker drive voltage.
4. **Green tea powder physical characterization**: Optical microscopy or sieve fractionation for PSD (`d10, d50, d90`), liquid/gas pycnometry for skeletal particle density $\rho_p$, and ambient relative humidity / moisture content recording.
5. **Direct separation verification**: Top-down camera footage registered via the 4-corner homography tool (`ObservationPanel.tsx`) paired with physical zone collection & analytical balance weighing of sugar vs green tea purity and recovery.
