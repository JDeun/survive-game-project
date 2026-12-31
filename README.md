# 'Til When? (survive-game-project)

한국의 현대 생활권을 배경으로 하는 싱글플레이 턴제 생존 시뮬레이션. 불변 거시 역사 속에서 시작 지역·계절 및 유한 자원과 인물 상태에 따라 개인 생존 이야기가 달라진다.

## 로컬 게임 실행

```sh
npm run play
```

브라우저에서 [게임 열기](http://127.0.0.1:4173/)를 선택한다. Node.js만으로 실행할 수 있고, 저장은 이 브라우저의 이 주소에 남는다. **새로 시작**에서 이름·회차 번호·계절·집의 비축분과 준비 물품을 고른다. **물자**에서 집의 비축분을 챙기고 **생활**에서 먹거나 마신다. 원래 24시간 연구 시제품은 [별도 주소](http://127.0.0.1:4173/prototype/index.html)에 보존했다.

[브라우저 구현 현황과 검증 결과](IMPLEMENTATION-STATUS.md)에 WAR-KR-01의 지원 범위, 사건별 간소화, 남은 인수 과제를 기록했다.

## 시험판 0.3.0

**상용 출시 보류** · [실행 결과와 남은 조건](COMMERCIAL-AUDIT.md) · [인수 62건](docs/commercial-acceptance-20261230.md) · [변경 기록](CHANGELOG.md)

- 첫 회차는 가을·14일분·2026을 권한다. 집에서 배낭에 물과 건조식을 넣고 겉옷을 입는다. 어두울 때는 손전등을 켠다. 수색하면 집에서 승용차와 자전거, 회관에서 마을버스, 상점에서 오토바이, H1에서 손수레, 대피소에서 구호 트럭을 찾는다. **이동**에서 도보와 운전의 시간·위험을 비교한다.
- 추가 가방은 비워야 두거나 교환할 수 있다. 정전과 상온 노출이 길어지면 음식이 변질된다. 회관의 건조식이 부족하면 대피소에서 물자를 옮기는 일을 돕는다. 집에 40팩 넘게 보관할 때는 **물자 → 비축 상자 방습 점검**을 확인한다.
- 회관 수신기에는 전지를 먼저 넣는다. 채널을 바꾸는 1분 동안은 방송을 들을 수 없다. 이웃에게 물을 주기로 약속했다면 12시간 안에 직접 건넨다.
- **정지** 또는 Esc로 멈추고 **계속하기**로 돌아온다. **처음으로 → 저장과 설정**에서 음량·큰 글자·움직임 줄이기와 저장 칸 1~3을 고른다. 소리는 처음에 꺼져 있다. 행동마다 자동 저장한다.
- **기록 내보내기**로 JSON을 보관한다. **기록 가져오기**와 브라우저 백업 복원은 진행 중인 기록을 빈 칸이나 진행 중인 칸으로 옮길 때만 가능하다. 750mL 용기가 있는 기록은 받는 칸에서 이미 해금돼 있어야 한다. 종료 기록은 기존 칸에서 복기한다. 파일에는 이름과 선택 기록이 있다. 두 탭이 같은 칸을 열었다면 저장 실패를 표시한 탭을 닫기 전에 내보낸다. 앱은 SQLite 전체를, 브라우저는 한 칸을 백업한다. 복원하면 백업 이후 변경이 사라진다.

### macOS arm64

Node.js 24.23.0에서 아래 명령을 실행한다. 로컬 브라우저 플레이에는 설치 과정이 필요 없다.

```sh
npm ci
npm run desktop:install
npm run desktop
```

`npm run package:mac`은 서명하지 않은 일반 앱을 `dist/mac-arm64/Til When.app`에 만든다. 일반 앱은 시험 플래그를 무시한다. `npm run package:smoke`는 `dist/lab/mac-arm64/Til When.app`에 장애 주입용 모듈과 `tilLab` 설정을 포함한 별도 앱을 만들고 Apple Silicon 시험용 ad hoc 서명을 적용한다. `npm run test:desktop`은 이 시험 앱의 임시 프로필을 사용한다. 시험 앱은 배포 대상에서 제외한다. 공개 배포용 서명·공증은 없다. 실제 저장 경로는 `~/Library/Application Support/survive-game/storage/v1/world.sqlite3`이다.

선택형 대화는 이미 실행 중인 로컬 Ollama와 qwen3:0.6b가 있을 때 `npm run desktop -- --local-dialogue`로 켠다. **저장과 설정 → 로컬 연결 확인**을 누른 뒤 이웃과 첫 대화를 마치고 짧은 질문을 입력한다. 입력한 질문을 로컬 서버에 보낸다. 20개 발화 의도를 분류한다. 명확한 한국어 표현은 규칙을 우선하고 나머지는 유효한 모델 분류를 참고한다. 연결·응답 검사에 실패하면 기본 대화를 사용한다. 대화만으로 물품이나 관계가 바뀌지 않는다. [분류 정확도와 한계](docs/completion-playtest-20261230.md)를 확인할 수 있다.

### 검증

`npm run test:release`에는 적대적 회귀 시험이 포함된다. 이 묶음만 실행할 때는 `npm run test:adversarial`을 쓴다. 별도의 `npm run test:adversarial-ollama`는 실행 중인 로컬 qwen3:0.6b로 분류를 다시 측정한다. 모델을 다운로드하지 않는다.

```sh
npx playwright install chromium --only-shell
npm run test:release
npm run audio
node scripts/trace.mjs
npm run balance
```

[갤러리 245장](docs/evidence/art-gallery.png) · [화풍·수량과 색 대비 판정](IMPLEMENTATION-STATUS.md#art-b-재제작-판정) · [빌드별 증거 재생성 순서](assets-source/README.md#증거-갱신-순서)

`node scripts/checks.mjs`는 `npm run test:release`를 실행해 회귀 로그와 요약을 갱신하고 사건·준비와 음향 검사를 다시 실행한다. 균형 실험은 기준 커밋 `d69a5ae`를 로컬 Git에서 읽는다. `node scripts/region.mjs`는 고정 자료를 검사한다. 같은 경계로 수집한 OSM XML 경로를 .osm 인수로 넘기면 독립 대조를 다시 수행한다. 일반 앱을 만든 뒤 `node scripts/verify.mjs --package --record`로 해당 빌드의 파일 장부를 만들고 `--record` 없이 재검사한다. 새 빌드의 장부를 기록하기 전에 기존 결과와 변경 범위를 확인한다. `node scripts/acceptance.mjs`는 62개 원문 제목과 판정표, 시험 자료와 패키지 해시의 대응을 검사한다.

## 구현 이전 조사 기록

**남은 항목의 자료 조사·실증 기준 구체화 — REMAINING-RESEARCH-2026-12-09.** [조사 결과 통합306](docs/306-remaining-research-results-and-evidence-plan.md)에 게임/UX·두 OS·국내 출시·에셋/지도/표시명 조사와 미실행 검증 사례62개를 연결했다. 구현 인계 기준은 PRODUCT-DESIGN-READINESS-2026-12-09이며 [재검토서301](docs/301-product-design-readiness-review.md)와 [현재 검토·검증 장부](docs/research-data/product-design-readiness-review-v1-2026-12-09.json)를 따른다. 자료 조사 결과를 실제 제품/OS/권리/판매 인수 통과로 취급하지 않는다. 기존 U21/S3 범위와 공개 유료 출시 보류는 유지한다. 2026-12-15에는 구현을 제외한 남은 항목 중 B01 무로그인 공개 경로 추가 시도([307](docs/307-b01-official-source-public-route-update-2026-12-15.md), 결정 1-A로 건물·도로 기하 주 원천 OSM 확정·NGII 신청 미채택, B01은 여전히 OPEN), 대화 B 루브릭 동결안([308](docs/308-dialogue-b-rubric-freeze-proposal-2026-12-15.md), 2026-12-15 결정 2-A로 채택, 모델 실행·채점은 아직 아님), Q6 표본·62개 인수 사례 정적 대조([309](docs/309-q6-sampling-and-acceptance-cases-static-check-2026-12-15.md), 실행 검증 아님)를 기록했다. 같은 날 결정 3-A로 CI workflow dispatch와 WAV 6개 푸시는 귀국 후 gh 로그인하고 진행하기로 기록만 남겼다.

## 프로젝트 기준

[현행 게임 기획 기준 — GDD](docs/00-current-project-baseline.md) — 플레이 규칙·D01~27·첫 출시 선정·후속 범위 및 개발에 사용할 명세를 한 곳에서 관리한다. 현재 게임값은 DESIGN-COMPLETION, 제품 기술값은 PRODUCT-DESIGN-READINESS-2026-12-09와 각 문서 최신 보완 절을 따른다. 이전 완료 선언/RC/H·미정은 당시 이력이다.

| 영역 | 문서 |
|---|---|
| 남은 항목 조사 | [조사 결과 통합306](docs/306-remaining-research-results-and-evidence-plan.md) · [구조화 조사 장부](docs/research-data/remaining-research-results-v1-2026-12-09.json) · [게임/UX302](docs/302-gameplay-and-ux-validation-research.md) · [OS303](docs/303-desktop-runtime-acceptance-research.md) · [국내 출시304](docs/304-korean-release-prerequisite-research.md) · [권리305](docs/305-asset-and-data-rights-research.md) · [B01 공개 경로307](docs/307-b01-official-source-public-route-update-2026-12-15.md) · [루브릭 동결안308](docs/308-dialogue-b-rubric-freeze-proposal-2026-12-15.md) · [Q6·62 정적 대조309](docs/309-q6-sampling-and-acceptance-cases-static-check-2026-12-15.md) · [데이터·밸런스·핀·U228 310](docs/310-remaining-data-balance-pin-u228-2026-12-15.md) |
| 게임 구조와 결정 | [불변 거시 세계146](docs/146-fixed-macro-world-and-procedural-survival-architecture.md) · [결정 기록03](docs/03-decisions-and-open-questions.md) |
| 설계 완료 재검토 | [현재 재검토서301](docs/301-product-design-readiness-review.md) · [6개 보완·현재 검증 장부](docs/research-data/product-design-readiness-review-v1-2026-12-09.json) |
| 2026-12-08 기술 설계 이력 | [현재 통합본300 §59](docs/300-first-release-scope-selection-proposal.md#59-제품-기술-상세설계와-출시-조건-확정-2026-12-08) · [기술 완료/실제 인수 장부](docs/research-data/product-technical-design-completion-v1-2026-12-08.json) |
| 첫 출시 범위 | [첫 출시 통합본300 §58](docs/300-first-release-scope-selection-proposal.md#58-첫-출시-기획설계-통합본과-완료-기준-2026-12-08) · [현재 선정·완료 장부](docs/research-data/current-design-freeze-readiness-audit-2026-12-08.json)의 completionRevision. 이전 3인 통합 표본을 실제 출시 인구·물자와 합산하지 않음 |
| 기술·데이터 | [현행 TDD290](docs/290-current-technical-design-specification.md) · [통합 계약120](docs/120-canonical-world-interface-and-transition-contract.md) · [출구 감사223](docs/223-integrated-preproduction-exit-audit-and-decision-packet.md) · [현행 데이터 명세291](docs/291-current-data-specification.md) · [첫 지원 구성232](docs/232-first-support-selection-and-ration-opportunity-review.md) |
| UI/UX | [기능 PRD257](docs/257-r10-functional-ui-prd.md) · [상세 화면 HTML 목록](docs/research-prototypes/r10-desktop/README.md) · [디자인 비교269](docs/269-r11-design-direction-comparison-and-evaluation-plan.md) · [디자인 시스템 후보292](docs/292-current-design-system.md) · [경량 에셋 감사299](docs/299-lightweight-asset-design-integration-audit.md) |
| 대화 연구 | [NPC 템플릿283](docs/283-r10-npc-templates-and-intent-first-dialogue.md) · [B 의미 채점287](docs/287-r10-dialogue-b-semantic-rubric-and-first-runtime-study.md) |
| 개발·검증 도구 후보 | [Game-Anything 검토298](docs/298-game-anything-development-harness-adoption-study.md) — 선별 재사용, 채택 미승인 |

## 완료한 설계와 다음 단계

현재 선정은 단일 WAR-KR-01의 56일·4계절, 실제 원천을 연결한 13장소/12경로, 처음부터 개별인 25명, 추가 준비구매 0 기준 1,960몸체와 HP 배타 비축이다. 기존 51사건의 사용28/후속15/대상부재8 구분은 이후 [개발 착수 가이드](DEV-KICKOFF.md) Q1의 51건 전체 선정으로 대체됐고, 26행동·36지원/10보류 구성·A/B/C 방송과 기기·장애·정보 공개를 결속했다. 51주제와 14조건부 주제의 첫 출시/후속 범위를 모두 기록했다.

[완료 장부](docs/research-data/current-design-freeze-readiness-audit-2026-12-08.json)의 completionRevision.validation과 [선정 자료 감사](experiments/selected-release-design-integrity-audit.py)에 실제 자료·원본 보존·참조·격자/수량·native SQLite 재적재/FK 검증을 기록한다. 실행: `python experiments/selected-release-design-integrity-audit.py`. 제품 엔진이나 전체 기간 플레이를 수행하는 명령이 아니다.

제품용 [SQL v1](docs/product-design/product-storage-v1.sql), [저장/복구](docs/research-data/product-storage-and-recovery-contract-v1-2026-12-08.json), [runtime exact manifest](docs/product-design/runtime-manifest-v1.json), [IPC/패키징](docs/research-data/product-runtime-and-packaging-contract-v1-2026-12-08.json), [26행동/20대화/화면 계약](docs/research-data/product-command-and-view-contract-v1-2026-12-08.json)을 구현 인계 기준으로 추가했다. [제작/출시 계약](docs/research-data/product-release-and-production-contract-v1-2026-12-08.json)에 원 계획인 래스터 92장·음향 11역할과 편집 원본·비용·공개 보류 조건을 기록했다. 현행 래스터 수량은 [292 §25.1](docs/292-current-design-system.md#251-art-b-v26-제작-목록-2026-12-11-승인)의 변경 승인에 따라 245장이다.

현재 검산 명령은 `python experiments/product-storage-contract-audit.py` 및 `python experiments/product-command-contract-audit.py`다. 전자는 임시 파일에 실제 제품 DDL을 검사하고, 후자는 닫힌 DTO/선정 연결을 검사한다. 실제 제품 P0–P7/GUI/Windows/macOS 인수는 실행하지 않는다. 원래 game audit와 이 검사들의 실제 보고서는 기술 완료 장부에 연결한다.

남은 실증은 **실제 제품 구현·자산 제작 이후의 통합 플레이·사용성·OS·권리 인수와 외부 판매 조건 확인**이다. 이번 자료 조사는 그 증거와 사례를 구체화했으며, 기존 U21/S3 단계의 변경이나 구현·제작 착수를 뜻하지 않는다. 공개 판매는 한국 거주·게임 관련 사업 등록이 없는 개인의 실제 등록/등급·판매 계정과 Apple 유료 멤버십 부재/선납0원 조건 때문에 현재 보류다. 다른 업종의 사업자등록 상태까지 추정하지 않는다. 판매 후 매출에서 스토어/결제 수수료를 공제하는 것은 사용자 확인 조건으로 허용한다. 제품명·판본·배포 경로·원본 규격의 선정과 실제 권리/계정/서명/판매 인수는 구별한다. [#19](https://github.com/JDeun/survive-game-project/issues/19)가 후속 단계와 명세를 연결한다.

## 검증과 기존 시제품 실험

```sh
npm test
npm run test:prototype
npm run test:browser
npm run test:campaign-browser
npm run demo:ending
npm run experiment:sensitivity
```

브라우저 검사에는 기존 환경과 의존성이 필요하다. 시제품은 기존 제한 범위이며 최신 기능 PRD 전체 구현이 아니다. 실행 결과와 사용자 평가·제품 승인·라이선스 승인은 구별한다.

## 연구 기록

상세 문서/재현 자료는 `docs/`, `docs/research-data/`, `experiments/`에 유지한다. 현행 기준이 대체한 가설을 다시 활성화하지 않는다. 장문의 과거 루트 진행 기록은 [정리 전 README (고정 커밋)](https://github.com/JDeun/survive-game-project/blob/a40e9ca8a2eca496529b1d2a03d9a4fb7ea33ea8/README.md)에서 확인한다.

현재 교차 검산은 `python experiments/product-technical-design-integration-audit.py`이며 [2026-12-09 보고서](docs/research-data/product-design-readiness-integration-audit-2026-12-09.json)에 범위를 명시한다. 이름의 의미 검증은 선정 Electron을 지정한 command audit 결과를 따른다.
