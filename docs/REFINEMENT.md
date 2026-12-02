# Chladni refinement — 2026-11-30

기준: `774a33c6614fbebca9bdbaebcae6b6826f3bf070`. 기존 `/Users/pastelj/Desktop/mac_project/Chladni` 체크아웃과 `main` 브랜치에서 작업했다. 작업 시작 시 변경 파일은 없었다. 별도 저장소·worktree·버전 폴더를 만들지 않았다.

## 유지한 범위

실험 / 분석 / 장치 작업 공간, 왼쪽 조건 패널·중앙 3D·하단 재생 구조를 유지했다. FEM 고유모드·응답·연결부·접촉·입자 적분·분석 수식과 프리셋의 물리 입력은 변경하지 않았다. 세션 스키마·기록·실측 자료·보정 근거·오프라인 저장 흐름도 유지했다.

## 실제 변경

| 범위          | 변경과 목적                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI            | 푸른 패널 전반을 중립적인 흑연·강철색으로 정리했다. 선택·준비·계산 중 상태에만 청록/앰버를 사용한다. 입력 테두리·숫자 대비·단위 위계·슬라이더 손잡이·재생 버튼을 정리하고 기존 문구는 보존했다.                                                                                                                                                                                    |
| 분석          | 3D와 응답 그래프가 같은 데스크톱 화면에 들어온다. 선택 주파수, 선택 공진 후보, 실제 스윕 표본 표시, µm·로그 눈금이 분리된다. SVG 여백까지 그래프로 잘못 해석하던 클릭 좌표를 수정하고 방향키·Home·End 선택을 추가했다. 원본 이미지의 네 모서리도 줄어든 뷰에 맞게 비율을 유지하며 표시한다.                                                                                        |
| 알루미늄      | 청색 기색과 과한 반사를 줄이고 브러시 방향·미세 거칠기·금속 기본 반사를 조정했다. 매크로에서 넓은 물결처럼 보이던 텍스처를 미세한 헤어라인으로 바꿨다. 판 형상·두께·FEM 변형 데이터는 그대로 사용한다.                                                                                                                                                                             |
| 스피커·연결부 | 기존 프레임·고무 서라운드·콘·페라이트·구리·접착 연결부 모델을 유지했다. 중립 조명, 재질별 거칠기와 반사, 접촉 그림자로 차이를 읽도록 조정했다. 배경 구체를 제거해 낮은 시점의 검은 경계를 없앴다.                                                                                                                                                                                  |
| 입자          | 소금의 반복적인 둥근 상자를 잘린 결정면의 가벼운 볼록 형상으로 바꾸고 자세·명암을 분산했다. 규사·소금·설탕·유리·녹차의 광택·미세 표면을 구분했다. 뒤집혀 보이지 않던 접촉 그림자의 와인딩과 변형 입자의 접지 높이를 고쳤다. 설탕은 짧은 빗각 결정으로 보정하고 유리의 투명 중심/반사 테두리를 추가 전송 패스 없이 근사한다. 실제 입경·시각 확대·표시 수·연구 통계는 분리된 상태다. |
| 카메라·연출   | 수동 프리셋은 1.15–1.7초 안에 정확히 정지한다. 매크로 접근은 거리의 로그 보간으로 끝부분의 급격한 확대를 줄였다. 전경·분해·공진·접사에 관찰 정지 구간을 두고 분해/조립 카메라의 불필요한 선회를 줄였다. 분해도를 선택하면 부품을 볼 수 있는 사선 시점을 사용한다. 수동 접사 선택 시 이전 연출의 ×1200 변위 확대가 남던 충돌도 제거했다.                                            |
| 자원          | VSM 대신 PCF soft shadow를 사용해 그림자 보조 타깃을 줄였다. 비활성 장치 프로필 캐시에 남은 geometry·material도 renderer 종료 시 함께 해제한다. 입자 PBR 예산과 adaptive quality 정책은 유지한다.                                                                                                                                                                                  |

## 같은 조건의 성능 비교

Apple M5, macOS arm64, Chromium `153.0.8010.12`, ANGLE Metal. 1200×700 CSS, 표준 DPR 1.5 / 저사양 DPR 1, adaptive display 비활성, 18 warmup frames 뒤 3.5초 측정. 원본과 수정본을 같은 설치 라이브러리와 장치에서 순차 실행했다. 기준 서버는 Git 원본을 메모리에서 읽으며 소스를 되돌리거나 복사하지 않는다. CSS 중첩 import도 원본 내용을 직접 연결하고, 캡처 전에 기준/수정본의 실제 배경색을 검사해 작업 트리 스타일이 섞이지 않도록 했다.

| 표시 / 적분 | 조건        | FPS 전 → 후 | p95 ms 전 → 후 | draw calls 전 → 후 | CPU submit ms 전 → 후 |
| ----------- | ----------- | ----------- | -------------- | ------------------ | --------------------- |
| 5k / 5k     | 전경·표준   | 60.0 → 60.0 | 16.8 → 16.7    | 123 → 123          | 1.74 → 2.94           |
| 20k / 20k   | 전경·표준   | 60.0 → 60.0 | 16.8 → 16.8    | 123 → 123          | 2.57 → 2.74           |
| 50k / 50k   | 전경·표준   | 60.0 → 60.0 | 16.8 → 16.7    | 123 → 123          | 2.48 → 3.64           |
| 100k / 50k  | 전경·표준   | 60.0 → 60.0 | 16.8 → 16.8    | 123 → 123          | 3.06 → 3.66           |
| 100k / 50k  | 전경·저사양 | 60.0 → 60.0 | 16.7 → 16.7    | 123 → 123          | 2.68 → 3.11           |
| 20k / 20k   | 접사·표준   | 60.0 → 60.0 | 16.7 → 16.7    | 60 → 60            | 2.78 → 1.74           |

접사 삼각형은 274,770 → 209,236개로 약 24% 감소했다. 20k 조건 GPU 자산 추정은 38.23 → 26.19 MiB다. 실제 VRAM 측정이 아니며 프레임버퍼·드라이버·전역 LTC 텍스처는 제외한다. 해제 후 geometry 계수는 1 → 0, texture 계수는 양쪽 모두 3이었다.

모든 CPU 표본이 개선된 것은 아니다. 일부 전경 조건의 submit 시간이 증가했지만 이번 측정의 FPS·p95·draw call은 후퇴하지 않았다. 이 짧은 표본으로 다른 장치나 장시간 열 상태의 성능을 보장하지 않는다. 100k 표시는 50k 적분의 대표 시각 확장으로, 추가 표시는 분석·질량에 포함되지 않는다.

원자료: [before](../artifacts/refinement/before/performance.json), [after](../artifacts/refinement/after/performance.json). 2만 개 설탕·유리 접사의 별도 비교는 [재질별 원본](../artifacts/refinement/before/material-performance.json), [재질별 수정본](../artifacts/refinement/after/material-performance.json)에 기록한다.

[전체 비교 갤러리](../artifacts/refinement/index.html)에서 원본 이미지와 실제 속도 발표 영상을 함께 볼 수 있다.

설탕·유리 접사 추가 조건도 각각 60.0 → 60.0fps, draw calls 57 → 57이었다. 설탕 삼각형은 304,470 → 174,424개, 유리는 594,850 → 593,636개다.

## 전후 화면

1600×1000 창, DPR 1.5, 동일 조건·저장 시점. 정지 비교는 reduced motion으로 재현했고 별도 실제 속도 연출도 기록한다. 분석 화면 높이와 분해도 기본 시점의 차이는 의도한 동작 개선이다. 연출 장면의 카메라 경로는 전후가 다르다.

| 장면             | 전                                                           | 후                                                          |
| ---------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| 전체 실험        | [전](../artifacts/refinement/before/01-laboratory.png)       | [후](../artifacts/refinement/after/01-laboratory.png)       |
| 설정 패널        | [전](../artifacts/refinement/before/02-controls.png)         | [후](../artifacts/refinement/after/02-controls.png)         |
| 알루미늄 근접    | [전](../artifacts/refinement/before/03-aluminum.png)         | [후](../artifacts/refinement/after/03-aluminum.png)         |
| 스피커·연결부    | [전](../artifacts/refinement/before/04-speaker.png)          | [후](../artifacts/refinement/after/04-speaker.png)          |
| 혼합 입자 전체   | [전](../artifacts/refinement/before/05-mixed.png)            | [후](../artifacts/refinement/after/05-mixed.png)            |
| 입자 매크로      | [전](../artifacts/refinement/before/06-macro.png)            | [후](../artifacts/refinement/after/06-macro.png)            |
| 분해도           | [전](../artifacts/refinement/before/07-exploded.png)         | [후](../artifacts/refinement/after/07-exploded.png)         |
| 진폭·응답 그래프 | [전](../artifacts/refinement/before/08-resonance.png)        | [후](../artifacts/refinement/after/08-resonance.png)        |
| 발표 화면        | [전](../artifacts/refinement/before/09-presentation.png)     | [후](../artifacts/refinement/after/09-presentation.png)     |
| 공진 연출        | [전](../artifacts/refinement/before/10-resonance-reveal.png) | [후](../artifacts/refinement/after/10-resonance-reveal.png) |
| 마디선 연출      | [전](../artifacts/refinement/before/11-nodal-contours.png)   | [후](../artifacts/refinement/after/11-nodal-contours.png)   |

입자 종류별 근접 확인: [규사](../artifacts/refinement/after/material-sand.png) · [소금](../artifacts/refinement/after/material-salt.png) · [설탕](../artifacts/refinement/after/material-sugar.png) · [유리](../artifacts/refinement/after/material-glass.png) · [녹차](../artifacts/refinement/after/material-tea.png). 이 화면은 계산하지 않은 외형 검사다. 녹차 100 µm·1000 kg/m³는 검사에만 사용한 합성 가정이며 실측 물성이 아니다.

## 기능 검증

- 수치·상태 테스트 71/71: FEM·연결부·접촉·입자·분석·기록의 기존 70개와 매크로 상대 배율 보간 검사 1개. [실행 로그](../artifacts/refinement/unit-tests.log)
- TypeScript / Vite production 빌드 통과.
- production Chromium / SwiftShader 브라우저 검사 14/14, flaky 0, 실패 0. 기존 11개 흐름과 그래프 좌표·키보드 선택, 연출 → 수동 매크로 전환과 설탕·유리 매크로 셰이더도 확인했다. [원자료](../artifacts/refinement/browser.json)
- 축소된 분석 뷰에서 실측 원본의 모서리가 잘리던 회귀를 테스트에서 발견해 비율 보존 맞춤으로 고친 뒤, 사진·영상 정합을 포함한 전체 검사를 다시 통과했다.
- 300.24초 production 연속 재생: 20k 입자, 실제 모션 활성, 15회 되감기 및 전경/접사 교대. 59.75–60.00fps, 캔버스 1개·FEM solve 1회·geometry 125개·texture 17개 유지. GC 후 주 스레드 heap 68.59–69.07 MiB, 처음 72,203,775 → 마지막 71,972,339 bytes. 이 5분 범위에서 자원 누적이나 오류는 관찰되지 않았다. [원자료](../artifacts/refinement/stability.json)

- 실제 속도 발표: 전경 9초·분해/조립 18초·공진 12초·접사 10초를 production/Metal에서 렌더했다. 프리셋 종료 후 두 캔버스 캡처의 해시가 같고, 직접 드래그 시 자동 카메라가 중단되는 것을 확인했다. [영상](../artifacts/refinement/motion/presentation.webm), [검증 원자료](../artifacts/refinement/motion/report.json)
- Firefox 159 네이티브 WebGL: Worker 계산·재생·분석·절개·JSON 내보내기·PBR 접사와 설탕/유리 셰이더 확인. [원자료](../artifacts/laboratory-firefox-smoke.json)
- 수동 프리셋의 마지막 인계 보정은 production에서 별도로 통과했다. 연출 시작 시점으로 되돌아가지 않고 현재 카메라에서 이동한다. [검사 결과](../artifacts/refinement/camera-handoff-final.json)

## 한계

장비 형상과 광학 재질은 여전히 실측 CAD·광학 보정 결과가 아닌 개념 모델이다. 입자는 제한된 PBR 메시와 스플랫의 조합이며 투과·다중 산란을 정밀 광학 계산하지 않는다. 그림자는 실시간 근사이고 입자 매크로 그림자는 시각용 접촉 셰이더다. 실측 FEM 보정·실제 역패턴·입자 간 DEM·공기 유동 등 기존 계산 한계는 그대로다. Safari·실기 모바일과 수 시간 열 안정성은 별도 검증이 필요하다. Three.js/앱 청크의 500 kB 빌드 경고도 남는다.

## 재현

```sh
npm test
npm run build
npm run test:browser
# 원본·현재 서버를 같은 체크아웃에서 실행 (5174 / 5175, HMR 비활성)
node scripts/refinement-baseline.mjs 774a33c
node scripts/refinement-performance.mjs
node scripts/refinement-performance.mjs --materials
CHLADNI_BASE_URL=http://127.0.0.1:5174 node --import tsx scripts/refinement-review.mjs before
CHLADNI_BASE_URL=http://127.0.0.1:5175 node --import tsx scripts/refinement-review.mjs after
# production preview :4173 실행 후
node scripts/refinement-stability.mjs
node scripts/refinement-motion.mjs
python3 scripts/refinement-gallery.py # ffmpeg 필요
```

브라우저 실행 파일이 기본 Playwright 설치와 다르면 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`를 설정한다.
