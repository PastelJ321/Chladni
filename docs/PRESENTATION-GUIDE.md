# School-Wide Presentation Director Guide (`CH 01` – `CH 10`)

## 1. Purpose & Stage Design

The **Presentation Director** (`src/presentation/PresentationOverlay.tsx`, `src/presentation/chapters.ts`) transforms Project Chladni into a 16:9 auditorium-ready scientific presentation system (tested at `1920×1080`, `2560×1440`, and `1512×982`) that presents real precomputed data, transparent provenance badges, and live interactive physics toggles without requiring internet access.

---

## 2. Ten-Chapter Narrative Structure

| Chapter   | Title                                           | Default Layer / View        | Data Origin Badge            | Key Live Demonstration                                                                                                                                     |
| --------- | ----------------------------------------------- | --------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CH 01** | 연구 질문과 혼합 입자 분리 목표                 | Natural Material · Hero     | `CONCEPTUAL_VISUALIZATION`   | Research question: contactless acoustic separation of sugar + green tea                                                                                    |
| **CH 02** | 실험 장치 구조 및 제작 이력 (v1 → v2 → 개선안)  | Exploded Wood+Glue · Hero   | `CONCEPTUAL_VISUALIZATION`   | Exploded view of wooden block + hot-glue pad + woofer internals                                                                                            |
| **CH 03** | 판 진동 FEM 해석과 고유모드·강제진동 응답       | Amplitude Heatmap · Hero    | `FEM_CALCULATION`            | Kirchhoff–Love BFS FEM forced response vs single eigenmode                                                                                                 |
| **CH 04** | 연구 입자군 물성: 설탕과 녹차분말의 차이        | Scientific Macro · Close-up | `HYPOTHETICAL_SCENARIO`      | Translucent faceted sugar crystals vs matte fibrous green tea table (`LITERATURE` vs `ASSUMED`)                                                            |
| **CH 05** | 직접 클라드니 메커니즘: 도약과 공간 의존적 확산 | Amplitude · Top             | `PARTICLE_SIMULATION`        | High-inertia coarse bouncing diffusion toward nodal lines (Abramian et al., 2025)                                                                          |
| **CH 06** | 역 클라드니 메커니즘: 공기 유동과 저가속 구름   | Reduced Airflow · Top       | `EXPERIMENTAL APPROXIMATION` | **Live button toggle**: Eulerian mean (amber → **nodes**) vs Lagrangian transport (emerald → **antinodes**), plus $\Gamma$ & Stokes layer $\delta$ readout |
| **CH 07** | 혼합 입자 실험: 동시 거동과 분리 전개           | Species Density (A/B) · Top | `PARTICLE_SIMULATION`        | Simultaneous direct + inverse separation playback with zero species-label target forces                                                                    |
| **CH 08** | 정량 분리 분석: 순도, 회수율, TV 거리, 손실률   | Edge Loss · Top             | `PARTICLE_SIMULATION`        | Live Purity / TV / Open-Edge Loss KPIs + SVG separation time-evolution graph                                                                               |
| **CH 09** | 실제 예비실험 관찰 기록과 FEM 비교              | Nodal Contours · Top        | `PHYSICAL_OBSERVATION`       | Transparent side-by-side display of all 5 qualitative school trials (100/220/250 Hz sugar, tea instability, recent sugar)                                  |
| **CH 10** | 연구의 한계, 검증 범위 및 향후 실측 과제        | Natural Material · Reveal   | `CONCEPTUAL_VISUALIZATION`   | Clear boundary between simulation hypothesis and physical proof + next physical measurements                                                               |

---

## 3. Auditorium Keyboard Shortcuts & Controls

| Shortcut / Button            | Action                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ArrowRight` / `PageDown`    | Next chapter                                                                                                                                                             |
| `ArrowLeft` / `PageUp`       | Previous chapter                                                                                                                                                         |
| `N`                          | Toggle Presenter Notes drawer & per-chapter auto-advance duration (seconds)                                                                                              |
| `H`                          | Hide / show Presentation HUD for unobstructed full-screen 3D projection                                                                                                  |
| `Space`                      | Play / pause active particle simulation or cinematic sequence                                                                                                            |
| `Esc`                        | Exit Presentation Mode cleanly back to the laboratory workspace                                                                                                          |
| **자동 재생 (Auto-Advance)** | Automatically advances through `CH 01 → CH 10` using per-chapter durations                                                                                               |
| **저장 결과 불러오기**       | Instant zero-recompute switching between pre-calculated saved runs (`e.records`)                                                                                         |
| **저장 시점**                | Instant recall of saved camera bookmarks                                                                                                                                 |
| **PNG (Emergency Capture)**  | Captures a high-resolution PNG of the current 3D canvas for backup slides                                                                                                |
| **패키지 (Offline Package)** | Exports a single self-contained `chladni-presentation/1` JSON package containing chapter durations, presenter notes, and the full `chladni/6` session + precomputed runs |

---

## 4. Recommended Pre-Presentation Checklist (Zero-Risk Stage Operation)

1. **Precompute runs before going on stage**: Run and save (`실험 기록`) at least 2–3 key experiments (e.g., `251.5 Hz` Sugar+Tea multiphysics separation, `100 Hz` Sugar standalone comparison, and an Ablation/Air-OFF run) so live switching during `CH 07`–`CH 08` is instantaneous (`0 ms` recompute).
2. **Store offline on the presentation laptop**: Click `저장·도구 → 이 기기에 보관` (IndexedDB + Service Worker) AND export a backup `패키지` JSON file onto a USB drive.
3. **Export emergency PNG slides**: Use the `PNG` button on key chapters (`CH 02`, `CH 04`, `CH 06` Eulerian/Lagrangian, `CH 08`, `CH 09`) in case the venue projector computer restricts WebGL.
4. **Verify projector aspect ratio**: Test at `1920×1080` (16:9) full screen (`F11` or browser fullscreen) — the single-row bottom dock and top-right context card leave the entire center plate completely unobstructed.
