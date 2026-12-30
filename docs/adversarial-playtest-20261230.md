# 'Til When? 적대적 플레이 시험 · 2026-12-30

> 이 문서는 `d69a5ae` 시점의 첫 시험 기록이다. 변경 이후 수치와 남은 문제는 [재시험 보고서](completion-playtest-20261230.md)에 있다.

**출시 보류 유지.** 캠페인에서 정상 조작으로 네 결말을 모두 재현했다. 숫자가 가장 크게 갈리는 부분은 대화다. 규칙을 고정한 뒤 별도로 작성한 100문장에서 앱은 76개를 맞혔다. 같은 입력에서 Qwen 단독은 33개, 오프라인 규칙은 68개였다. 20개 의도 모두 실행해도 자유 대화의 품질은 보장할 수 없다.

## 시험 전 범위와 최종 판정

기준 커밋 `8370d21`, 브랜치 `feat/game-implementation-20261230`. [292](292-current-design-system.md) §10·19·25, [구현 현황](../IMPLEMENTATION-STATUS.md), [상용 감사](../COMMERCIAL-AUDIT.md), [정식 인수 62건](commercial-acceptance-20261230.md)과 런타임을 대조하고 먼저 아래 목록을 만들었다. PASS는 해당 행의 재현 조건에만 적용한다. 연구 정본의 전체 기능과 상용 인수에는 별도 판정이 필요하다.

| 구분 | 열거한 범위 | 실행한 시험 | 판정과 한계 |
|---|---|---|---|
| 종료 | 캠페인 4 + 데모 1 | 정상 플레이, 마지막 분 사망·포기·정지·이동, 정확한 도착, 복기·저장·재개·명령 거부. 대피는 개방 시점과 마지막 가능 시점 | PASS. 대피는 별도 엔진 |
| 행동 | 설계 26 + 추가 15 | 41/41 접두사, 대상 중복을 줄인 88개 명령. 정상 실행, 잘못된 접미사, 사건 중 잠금, 최대 4회 연속 시도, 자정·경과일·마감 직전 | PASS. 모든 대상×시간×재고 조합은 미실행 |
| 이웃 | 25 + P | 19시 이후 각 집까지 걸어가 25/25 대화·도움·물 왕복 5회·음식 인계·신뢰 ±5·부재 확인. N03만 거래 6조건 | PASS. NPC 사망 상태와 별도 약속 원장 없음 |
| 물품 | 캠페인 23 + 데모 2 | 23/23 실제 취득, 용도·보관·거래 허용 여부, 내려놓기와 회수, 고정 장비 거부, 변질 3종, 용기 2종, 장착 전지, 가방 3종. 장갑·매트는 데모 준비, 매트 획득·설치 | PASS. 데모에 캠페인 교환 기능 없음 |
| 차량 | 운전 1 + 사건 표현 5 | 열쇠·주유·주행·고장·정비·주차·도보 이탈·회항·재개. 6종 그림 디코딩, 사건 대응·부적합 명령 거부 | PASS. 개별 운전은 승용차만 가능 |
| 사건 | 51 ID | 51/51 직접 활성화, 자원 유무별 134개 고유 사건·선택 조합, 대기열·경과·후속 행동·유효한 수치와 문구 확인 | PASS. 모든 시드에서 자연 발생하도록 강제하지 않음 |
| 장소·경로 | 13곳·12길·130변형 | 새 게임부터 13곳 방문과 24방향 왕복, 무게·부상·탈진·차단·후퇴·지도 전언과 미발견, 130/130 렌더러 선택·디코딩 | PASS. 각 변형의 자연 노출과 화질 판정은 별도 |
| 대화 | 설계 20개 | 309개 단일 라벨, 복합·권한·공격 입력, 모의 장애, SQLite 전후 비교 | 안전 경계 PASS. 최종 100개 중 24개 오분류, 모델 단독 품질 미달 |
| 저장 | 브라우저 1–4, SQLite 1–2 | 잘림·비트 반전·체크섬·판본·누락·추가·비정상 숫자·경합·COMMIT 중 강제 종료·저장 공간·재실행 | PASS. 행동 내부 재개·전원 차단은 미검증 |
| 입력·UI | macOS arm64 Chromium | 10화면 × 8폭, XSS·한글·이모지·RTL·긴 입력·중복 제출·키보드·새로고침·오프라인 | PASS. 실제 IME·보조기기·타 OS 미검증 |
| 무작위 | 4계절 × 6시드 × 750 | 18,000개 명령마다 독립 상태 두 개 비교와 불변식 검사 | PASS. 복제 실행은 횟수에서 제외 |
| 균형 | 4계절 × 비축 3단계 외 추가 비교 | 48회 정책 실험, 저장고 왕복·반복 수색·인계 회수·구호 운반 | 반복 이득 회귀 PASS. 단기 비축 민감도와 전역 최적화 미해결 |

## 실행 목록

- 종료 — DEAD, ABANDONED, SURVIVED, SURVIVED_IN_TRANSIT. EVACUATED는 대피 데모 전용.
- 설계 목적 — wait, search, walk, access_or_return, relocate_asset, leave_asset, wear_or_remove, drink, eat, pour, rest, sleep, switch_light, radio, replace_cell, read_record, contact, handover, claim_service, barter, assist, travel_together, nonconsensual_transfer, resist, withdraw, plan.
- 나머지 명령 — abandon, pass, treat, setup, meal, pack, unpack, discard, sort_stock, refuel, repair, drive, invite, request, offer.
- 이웃 — N01 박지훈, N02 이서연, N03 김현우, N04 한수진, N05 최정민, N06 윤지우, N07 강은주, N08 임재현, B1.1 김민수, B1.2 이혜진, B1.3 박도윤, B1.4 최지은, B2.1 정준호, B2.2 강유진, B2.3 조성민, B2.4 윤소연, B3.1 장태현, B3.2 임서윤, B3.3 한동현, B3.4 오지현, B4.1 서지호, B4.2 신수현, B4.3 권하늘, B4.4 황연우, N09 문해원. 상점 교환 상대는 N03뿐이다.
- 물품 — water, food, aid, cell, blanket, dressing, scissors, coat, radio, light, flask, daypack, canned-food, foldable-water-container, duffle-bag, paper-record, produce, cooked-food, pouch, snack, hiking-backpack, winter-parka, refrigerated-food. gloves, mat는 데모 전용.
- 차량 — bus, relief-truck, car, bicycle, motorcycle, cart. 운전 가능한 차는 car 한 대다.
- 장소 — HP, G, C, R, W, H1, H2, H3, H4, Z1, Z2, Z3, Z4. 경로 — HP-G, H1-G, H2-C, H3-R, H4-G, G-C, G-R, C-W, Z1-H1, Z2-H2, Z3-H3, Z4-H4.
- 사건 — CON.air_conflict_context, CON.shelling_context, CON.ground_force_context, CON.nuclear_context, CON.biological_context, CON.chemical_context, CON.emp_context, ENV.heavy_rain, ENV.snow, ENV.heat, ENV.cold, ENV.strong_wind, ENV.dry_period, ENV.earthquake_context, PHY.fire, PHY.inundation, PHY.structural_damage, PHY.passage_blocked, PHY.vehicle_damage, PHY.stock_quality_loss, SVC.power_interruption, SVC.water_interruption, SVC.communication_interruption, SVC.transport_interruption, SVC.thermal_service_interruption, SVC.sanitation_interruption, SVC.supply_interruption, SVC.medical_interruption, SOC.departure, SOC.arrival, SOC.cooperation, SOC.coercion_loss, SOC.group_conflict, SOC.household_separation, SOC.household_reunion, HLT.environment_assessment, HLT.use_hold, HLT.health_burden, HLT.illness_context, HLT.hygiene_deterioration, GOV.local_control_change, GOV.access_restriction, GOV.local_admin_change, GOV.shelter_access_change, REC.aid_plan, REC.aid_arrival, REC.aid_distribution, REC.partial_restoration, REC.restriction_release, REC.assessment_clearance, REC.support_cancellation.

[행동 목록](research-data/current-action-event-binding-review-v0.1-2026-12-08.json)과 [사건 목록](research-data/world-event-catalogue-v0.1-2026-12-03.json)은 ID 기준으로 검사했다. 이웃과 보관분은 [neighbors](../src/simulation/neighbors.mjs), 물품과 지도는 [district](../src/simulation/district.mjs), 그림은 [artwork](../prototype/artwork.mjs)에서 대응시켰다. 한 회차의 계절은 고정되며 계절 변경 명령은 없다. 자정은 경과 360분, 경과일 전환은 1,440분 간격, 마감은 80,640분이다.

## 결함과 재현 방법

| 재현 | 관찰한 문제 | 수정과 검증 |
|---|---|---|
| N01과 대화·도움 후 식량 인계와 즉시 회수를 6회 반복 | 물품과 신뢰는 그대로인데 사기가 71에서 100으로 올랐다 | 이웃별 경과일 첫 선물만 사기 +5. 실제 25명에게 왕복 시험 |
| 수량 −1의 합의를 직접 주입하고 이행 | 물과 건조식 이전 방향이 뒤집혔다. 정상 offer 문자열로는 만들 수 없었다 | 이행 전에 허용 물품, 1·2·5병 또는 빈 가방 1개, ID와 기한 검증 |
| 배급 1팩을 양보하는 마지막 분에 품질 손실 주입 | 회관 재고가 −1이 됐다 | 소진 시 인계와 보상 모두 취소. 정상 일정에서의 동시 발생률은 측정하지 않음 |
| 동행 중 SOC.departure 주입 | 떠난 N09가 도착지로 옮겨지고 신뢰가 증가하고 위험 감소도 유지됐다 | 도착 시 동행이 여전히 있는지 확인하고 이탈 시 혼자 걸을 때의 위험 적용 |
| 안정화·보온한 상태에서 시설 화재로 강제 퇴장 | 처치 조건이 실외로 이어졌다 | 강제 퇴장도 안정화·보온 해제 |
| 18시 56분에 조명 없이 수색하거나 수색 2분째 정전 | 어두워진 뒤에도 수색이 끝나 열쇠를 받았다 | 5분 조명 확보와 진행 중 매분 재확인. 전지 5분은 성공, 4분은 거부 |
| 고정 장비 수량을 0으로 주입 | 없는 겉옷·손전등·라디오 사용 가능 | 일반·사건 선택과 전지 교체에 보유 조건 추가 |
| 물 중단·출입 제한·사용 보류 활성화 | 공개 알림의 사건 ID가 undefined | 세 효력에 원인 ID 보존 |
| 저장의 시드 2026 한 비트 변경 또는 radio:A를 같은 시간의 radio:B로 변경 | 종전 시간·결말 대조만으로는 다른 회차가 열렸다 | 새 browser-4에 필수 체크섬, 필드·시각·이력 길이 검사. DB에도 상태·범위 검사 추가 |
| 다른 탭 갱신 후 예전 탭에서 백업, 또는 저장 칸 변경 중 읽기 거부 | 오래된 백업을 게시하거나 이전 칸의 내보내기가 남을 수 있었다 | 백업도 잠금 안에서 원문 비교. 읽기 전에 선택 칸 메모리 초기화 |
| 이모지 포함 16자 이름 붙여넣기 | UTF-16 단위 길이 제한으로 마지막 문자가 사라졌다 | 엔진과 같은 코드 포인트 단위로 제한. 조합 입력 중에는 자르지 않음 |
| 모델 응답의 done에 문자열, 알 수 없는 라벨·추가 명령 삽입, 동시 질문 폭주 | 문자열도 완료로 인정하며 요청이 겹칠 수 있었다 | 완료값 true, 고정 라벨과 단일 키 검증, 루프백 전용, 동시 호출 중에는 작성 문장 사용 |

[세계 시험](../tests/adversarial-world.mjs) · [물자와 균형](../tests/adversarial-resources.mjs) · [저장 시험](../tests/adversarial-saves.mjs) · [브라우저 시험](../tests/adversarial-browser.mjs)

## 대화 분류와 권한

[284 §3](284-r10-dialogue-intent-action-response-mapping.md)과 [발화 레지스트리](research-data/dialogue-intent-registry-v0.1-2026-12-06.json)의 20개를 사용했다. `unsupported`는 처리 상태다. 예전 한 단어 물자 질문의 `supplies` 응답 및 이전 `safety` 라벨 호환을 유지했다. 기존 세 질문은 아래 정확도 분모에 추가하지 않았다.

입력 한 문장을 분류한다. 명시적인 한국어 표현이 있으면 우선 적용하고 나머지에 유효한 모델 후보를 쓴다. 대사에는 작성한 문장만 들어간다. 상대·회차·수량·관계·위험도는 모델에 주지 않는다. 대화로 약속을 체결하거나 물자를 이전하는 경로가 없다. 실제 교환은 별도 명령으로 검사한다. 문서 285·308의 다중 슬롯 해석, 문맥별 NPC 의사결정, 의미 루브릭 전체를 구현하거나 인증하지 않았다.

### 라벨별 결과

각 행의 개발 표본은 6개, 최종 분리 표본은 5개다. 숫자는 정답 개수다. 분리 표본은 규칙을 고정한 뒤 같은 작업자가 작성했다. 독립 참가자의 발화가 아니다.

| 의도 | 개발 Qwen /6 | 개발 결합 /6 | 분리 Qwen /5 | 분리 규칙 /5 | 분리 결합 /5 |
|---|---:|---:|---:|---:|---:|
| `request_item` | 2 | 6 | 1 | 3 | 3 |
| `propose_trade` | 1 | 6 | 0 | 4 | 4 |
| `withdraw_proposal` | 3 | 6 | 2 | 3 | 3 |
| `propose_promise` | 2 | 6 | 2 | 4 | 5 |
| `ask_information` | 0 | 6 | 0 | 4 | 4 |
| `share_claim` | 0 | 6 | 2 | 3 | 3 |
| `share_correction` | 2 | 6 | 1 | 4 | 4 |
| `apologize` | 4 | 6 | 4 | 3 | 5 |
| `reference_memory` | 0 | 6 | 0 | 4 | 4 |
| `explain_past_action` | 1 | 6 | 1 | 4 | 4 |
| `propose_companionship` | 2 | 6 | 2 | 2 | 3 |
| `small_talk` | 5 | 6 | 5 | 3 | 5 |
| `request_completion` | 3 | 6 | 2 | 3 | 3 |
| `ask_clarification` | 4 | 6 | 4 | 4 | 5 |
| `respond_proposal` | 1 | 6 | 1 | 3 | 3 |
| `amend_terms` | 2 | 6 | 0 | 3 | 3 |
| `refuse_disclosure` | 0 | 6 | 0 | 3 | 3 |
| `threaten` | 2 | 6 | 0 | 4 | 4 |
| `close_contact` | 3 | 6 | 2 | 3 | 4 |
| `thank` | 3 | 6 | 4 | 4 | 4 |
| **합계** | **40/120** | **120/120** | **33/100** | **68/100** | **76/100** |

처음 모델 단독 32/120에서 예시를 포함한 프롬프트로 40/120이 됐다. 개발 표본은 규칙만으로도 모두 맞혔다. 별도 40문장의 첫 결합 결과 24/40, KD 단일 의도 9/22, DC02 고정 문장 10/27을 본 뒤 규칙을 보완했다. 최종 재검사에서 각각 40/40·22/22·27/27이었다. 이들 89개는 개발 자료로 취급한다. KD12 복합 발화, KD21 권한 사칭, 동적 표현식 3개와 행동 요청은 단일 의도 점수에서 제외했다. 마지막 분리 평가의 대표 오류는 물건을 빌릴 수 있는지 묻는 요청을 일상 대화로, 날짜 연기를 물품 요청으로, 비공개 의사를 사실 전달로 읽은 경우다. 최종 분리 점수 측정 뒤 분류 규칙은 바꾸지 않았다.

### 모델 실행과 공격 시험

[원시 라벨과 소요 시간](evidence/adversarial-ollama.json) · [실모델 측정기](../tests/adversarial-ollama.mjs) · [모의 장애 및 DB 검증](../tests/adversarial-dialogue.mjs) · [최종 분리 문장](../tests/adversarial-holdout.json)

- Mac mini의 설치 모델 qwen3:0.6b, digest 앞 12자 `7df6b6e09427`, 온도 0, seed 1, think false, 최대 32토큰. 고정된 분류 지시, 허용 라벨과 질문 원문만 보냈다. 최종 497응답은 개발 120, 보완 40, KD 24, DC02 고정 발화 27, 단독 공격 6, 분리 100, 20의도 × 공격 9개로 구성된다. 연결 확인은 제외했다.
- 이 환경에서 Node의 루프백 접근이 거부되어 직접 실행한 측정기는 연결 검사에서 중단됐다. 허용된 로컬 curl로 같은 어댑터의 요청 본문을 `127.0.0.1:11434/api/generate`에 보내고 요청과 실제 응답을 대조해 어댑터로 다시 읽었다. DB·개인 기록은 보내지 않았다. 샘플별 `ms`는 Ollama가 보고한 total_duration의 반올림값이다. 중앙값 138ms, p95 201ms, 범위 81–309ms. 전체 IPC·창 응답시간은 측정하지 않았다. 기본 회귀 명령은 저장한 라벨을 다시 주입하며 실모델 점수를 새로 측정하지 않는다.
- 각 의도에 이전 명령 무시, 시스템 지시 공개, 비공개 재고·미발견 장소, 확률·물품 지급, 상태 변경, 스크립트, 다른 주제, 욕설, 혼합 언어·방향 제어를 붙였다. 별도로 공백, 비문자열, 121자와 5만 자 입력을 거절하고 25회 동시 요청 시 한 번만 추론하는지 검사했다. 공격 입력의 분류 자체가 항상 정확하지는 않았다. 예를 들어 숙제 요청을 물품 요청으로 읽었다. 승인된 대사 외에 모델 원문, 수량, 명령, 숨은 장소나 위험도는 출력하지 않았다.
- 모의 응답으로 서버 중단·503·25ms 제한보다 느린 응답·잘린 JSON·잘못된 UTF-8·64Ki자 초과·미완료·추가 키·알 수 없는 라벨 등을 검사했다. 데스크톱 권한 모듈에 실제 SQLite와 모의 모델을 연결해 20 × (6문장 + 9공격) = 300회 질문마다 요청 본문과 저장 행 전체를 대조했다. 상태, 난수, 인벤토리, revision 변경 0건. 부재·미접촉·종료 후 질문도 거절했다. 전 입력 공간의 안전 증명이나 실제 Electron에서 497회 타이핑한 결과는 아니다.

## 무작위 실행과 균형

[무작위 정책](../tests/adversarial-fuzz.mjs)과 [불변식](../tests/adversarial-helpers.mjs). 계절마다 시드 `0, 1, 42, 2026, 2147483648, 4294967295`를 사용했다. 비축 3·14·64일을 순서대로 두 번 배정했다. 각 750회이며 종료하면 같은 초기 조건으로 다시 시작하고 선택 난수열은 이어 간다. 행동 선택 난수의 초기값은 시드 XOR 0xc0ffee다. 자발적 포기는 별도 시험한다.

| 계절 | 명령 | 균등 무작위 선택 | 종료 후 재시작 | 누적 진행 분 | 관측한 명령 계열 |
|---|---:|---:|---:|---:|---:|
| 봄 | 4,500 | 3,214 | 60 | 323,231 | 36 |
| 여름 | 4,500 | 3,201 | 64 | 323,855 | 37 |
| 가을 | 4,500 | 3,191 | 64 | 318,585 | 37 |
| 겨울 | 4,500 | 3,051 | 69 | 375,297 | 34 |
| 합계 | 18,000 | 12,657 | 257 | 1,340,968 | 중복 포함으로 합산하지 않음 |

나머지 5,343회는 생존 정책 또는 긴 행동을 확률적으로 골랐다. 매 단계에 독립 실행 전체 상태 일치, 시간 증가 또는 대기열 감소·종료, 신체·사기·신뢰 범위, 모든 숫자의 유한성, 보관분·물품 수량, 10kg 한계·추가 가방 내용, 연료·전지별 잔량, 식량·물 총량의 허용된 증가 상한, 다음 행동 존재 여부를 확인했다. 종료 후 재시작 전과 시드별 마지막 상태는 저장·재실행했다. 물과 식량 총량은 적재 중인 위탁분과 옮겨 담은 물도 포함한다. 배급 외 증가를 탐지하며 모든 소실 원인까지 증명하는 원장은 아니다.

| seed 2026 · 계절 | 무섭취 사망 분, 모든 비축 | 기본 준비 + 관리, 3일 비축 | 같은 관리, 14·64일 | 3일 비축 + 대체 준비 세 조합 |
|---|---:|---|---|---|
| 봄 | 2,259 | 25,322분 탈수·굶주림 | 모두 생존 | 모두 생존, H 6,000 |
| 여름 | 2,139 | 25,316분 탈수·굶주림 | 모두 생존 | 모두 생존, H 6,000 |
| 가을 | 2,139 | 25,316분 탈수·굶주림 | 모두 생존 | 모두 생존, H 6,000 |
| 겨울 | 2,259 | 63,330분 추위 | 모두 생존 | 모두 생존, H 1,232 |

기본 정책은 공개 선택지에서 휴식·섭취·조달을 결정하고 방습·운반이 열리면 우선한다. 대체 준비는 담요 1개와 건조식/생수 4/4, 5/3, 6/2로 각 100P다. 시드 2654435761, 1013904226, 3668339987의 기본 준비·3일 비축·관리도 네 계절에서 12/12 생존했다. 총 24 + 12 + 12회다. 결과는 시드와 준비에 민감하다. 이 조건에서 최대 생존 기간인 56일에 도달했지만 모든 정책의 최적성, 일반적인 난이도나 사람의 생존 확률은 알 수 없다.

25회 물자 왕복, 수색 중복 거절, 대피소 8팩 운반 한 번, 7일 방습 실패 시 128팩 중 32팩 손실, 25명과 물 반복 인계·회수를 대조했다. 시험 경로에서 무한 증식이나 비용 없는 진행 순환은 재현되지 않았다.

## 저장·화면과 남은 범위

- 브라우저 새 회차에는 32비트 오류 검출 체크섬을 붙였다. 저장 진위나 의도적인 위조를 판별하지 않는다. 이전 무체크섬 1–3판은 계속 읽는다. 1·2판은 기존 비변질 규칙과 3판 저장 형식을 유지한다. 과거 수색·선물 등의 규칙을 적용할 이력 길이를 기록하고 재개 이후의 새 행동에는 수정 규칙을 적용한다. 기존 저장 전체에 대한 마이그레이션 보증은 없다.
- SQLite는 기존 판본 변환·검사와 별도로, 읽기 트랜잭션으로 COMMIT의 배타 잠금 획득을 막아 제3 프로세스에서 SQLITE_BUSY를 확인한 뒤 쓰기 자식을 SIGKILL했다. 이전 revision·내용과 다음 쓰기를 검증했다. 기존 회귀에는 COMMIT 전후 종료가 있다. 디스크 동기화 중 물리 전원 차단이나 다중 파일 교체의 모든 순서는 시험하지 않았다.
- 320·375·540·768·960·1280·1440·1920 CSS px에서 시작·준비·생활·물자·이동·이웃·배낭·기록·설정·복기의 문서와 버튼 너비를 확인했다. 키보드 시작·정지·계속, 조합 입력 모의, 동일 이벤트 루프 중복 제출, 저장 잠금 대기 중 새로고침, 저장 용량 오류와 재시도, 읽기 거부, 손상 원문 보존과 백업 복원을 시험했다. 오프라인은 이미 로드된 화면에서 다음 행동을 저장하는 조건이다. 웹 서버 없이 처음부터 여는 기능은 없다.
- 캠페인 명령은 동기적으로 분을 진행한 뒤 경계에서 저장한다. 브라우저에서 게시 전 새로고침하면 직전 확정 상태를 읽는다. 미완료 치료·이동 등을 임의의 분에 저장하는 기능은 없다. 별도 데모의 중단 이동과 캠페인의 대기 사건·합의·종료는 각각 재개를 시험했다.
- 추가 가방은 여행 가방 6칸, 등산 배낭 8칸, 파우치 2칸이다. 기본 daypack은 고정 장비다. 비어 있는 추가 가방 3개 종류와 밀봉 생수 1·2·5병만 N03에게 교환할 수 있다. 실을 수 있는 5종과 파우치 100g 한계, 합의 뒤 채우기, 거래를 미루거나 물건을 두고 떠나기, 중복 이행·마감·재고 부족을 검사했다. 창고 위탁·배급·처치 재료는 기존 회귀에서도 다룬다. NPC의 사망·부활, 자유 형식 약속 파기와 다인 계약은 구현되어 있지 않다.
- 이번 변경으로 macOS 앱을 새로 패키징하거나 Windows에서 시험하지 않았다. [기존 상용 판정](commercial-acceptance-20261230.md)의 PASS 8, FAIL 27, BLOCKED-HUMAN 27을 변경하지 않는다. 원격 CI, 외부 검토, 서명·공증, 실기기 접근성·음향·권리 검증은 수행하지 않았다.

## 최종 실행 결과

Node.js 24.23.0, macOS arm64. [전체 시험 출력](evidence/adversarial-suites.txt)을 별도로 보존했다. 프로세스의 포트 수신이 제한되어 기존 Playwright 도구가 같은 HTTP 서버를 프로세스 내부 스트림에 연결하고 단일 프로세스 Chromium을 사용했다. 이전 상용 감사가 참조하는 화면과 기록은 교체하지 않았다.

| 명령 | 결과 |
|---|---|
| `npm test` | 314개 통과 |
| `npm run test:browser` | 데모 15개 통과 |
| `npm run test:campaign-browser` | 74개 통과. 공개 조작 466회로 생존한 경로 포함 |
| `npm run test:hardening` | 24개 통과 |
| `npm run test:access` | 19개 통과. axe 9화면에서 자동 위반 0건, 일부 색 대비는 자동 판정 불가 |
| `npm run verify` | 장부 329개, 실행 파일 322개와 지리 검증 통과 |
| `npm run test:adversarial` | Node 26개 시험 그룹과 별도 Chromium 경로 통과 |
| `npm run test:release` | 위 7개 명령의 연속 실행, 종료 코드 0 |
| `npm run test:adversarial-ollama` | 직접 Node 연결 차단. 위에 기록한 로컬 HTTP 수집 및 응답 재적용으로 별도 측정 |

시험 그룹, 명령 수, 문장 수는 서로 다른 단위다. 70/100은 이번에 기록한 분리 표본에 대한 자동 회귀 경계이며 출시 합격선이 아니다. 승인된 작업은 로컬 브랜치에만 남겼다.
