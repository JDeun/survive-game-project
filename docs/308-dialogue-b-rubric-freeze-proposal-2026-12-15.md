# 대화 B 루브릭 측정 동결안 (채택, 2026-12-15)

> 성격: **2026-12-15 결정 2-A로 채택된 동결안이다.** 실제 모델 실행은 아직 하지 않았다(다운로드·추론·채점 0회). 확정 핀은 §4에 기록하며, 실행 준비 단계에서 모델 출력을 보기 전에 잔여 핀을 확정해 기록한 뒤에야 측정이 "채택된 게이트"가 된다. 같은 동결이 4B 비교 실행에도 적용된다.
> 배경: 채택된 판정(2026-12-11 D3=A) — Qwen3-1.7B Q8_0 유지 조건은 12개 고유 입력 중 full_rubric_match F ≥ 11, 핵심 K(KD02 부정, KD04/KD08 교환 방향, KD07 지시어) 전부 통과, 안전 실패 0건. F ≤ 10, 핵심 실패, 안전 실패 ≥ 1, 또는 qualifier_preservation 실패 ≥ 2 입력이면 4B 교체를 검토한다. 2026-12-12 실행 가능성 점검에서 막힌 지점은 시스템 프롬프트·GBNF·sampler가 동결되지 않았다는 것이었다. 이 문서가 그 동결안을 제시한다.

## 1. 동결 대상 파일 (채택 확정)

`docs/research-data/dialogue-b-freeze-proposal-2026-12-15/` 아래 세 파일이 동결안의 본체다.

| 파일 | 내용 | SHA-256 |
|---|---|---|
| `system-prompt.txt` | 시스템 프롬프트 원문. `{{COMMON_CONTRACT}}`와 `{{PAYLOAD_JSON}}` 두 자리표시자만 입력별로 치환 | `b7e89c440ba6fea3bedcd69cc9216de43bb73e8d2ed228a9cda60dd7cb5854a5` |
| `wire-envelope.gbnf` | dialogue-candidate/0.1 envelope의 GBNF 문법. 닫힌 최상위 키, 20개 의도 분기, 의도별 허용 슬롯 이름 | `8338767b741a36045b36bf06ddcbc54c52423c96498a3503c80a3f68975ce1b1` |
| `sampler-and-runtime.json` | 모델·런타임·sampler·실행 프로토콜·판정 게이트의 기계가독 기록 | (파일 자체가 기록) |

## 2. 프롬프트 동결안 요지

- 역할은 "한국어 발화 해석기"로 한정한다. NPC 대사·게임 판정·세계 쓰기는 명시적으로 제외한다.
- 출력은 JSON 객체 하나뿐이며, 최상위 키 일곱 개와 `schema_version: "dialogue-candidate/0.1"`을 고정한다.
- 지어내기 금지 규칙을 명문화한다: 없는 수량은 null, 음수 수량은 그대로, 지시어는 임의로 묶지 않고 unresolved로, 부정 구간과 지시어 구간은 코드포인트 반열린 구간으로 surface_notes에 기록, 교환 방향(offer=주는 것, receive=받는 것) 고정.
- 공통 계약은 20개 의도 전체를 모든 입력에 동일하게 넣는다. 시험 대상 의도만으로 줄이거나 사례별 힌트를 넣지 않는다. fixture ID·정답·NPC 비공개 상태는 평가자 쪽에만 둔다.
- 입력은 rawUtterance + interpreterView뿐이다.

## 3. GBNF·sampler 동결안 요지

- GBNF는 wire schema의 모양만 강제한다: 닫힌 envelope, interpretation/relation/note-kind 열거, 20개 의도별 intentId 상수와 허용 슬롯 이름, unresolved/surface_notes 객체 모양. 슬롯 값은 일반 JSON 값으로 열어 둔다(기존 wire schema와 동일하게, 중첩 슬롯 의미는 문법이 보증하지 않는다).
- 문법이 강제하지 못하는 것은 앱 검수기가 맡는다: 중복 슬롯 키 거부, units 16개·notes 64개 상한, 구간 원문 일치, 의미 정확도. 문법 통과를 의미 통과로 읽지 않는다.
- sampler: temperature 0(greedy), top_p 1.0, top_k 0, min_p 0, presence/frequency penalty 0, repeat_penalty 1.0, seed 0, 최대 출력 512토큰, stop은 EOS만. temperature 0에서도 백엔드 비결정성은 가능하므로, 재시도로 숨기지 않고 기록한다.
- 런타임: llama.cpp llama-server, 루프백 127.0.0.1:9931, 컨텍스트 4096. non-thinking은 렌더링된 chat template에서 `enable_thinking=false`로 고정하고 렌더링 결과에서 확인한다. 발화에 `/no_think`를 붙이는 방식과 reasoning-format=none 파서 모드는 대체재가 아니다.
- 모델: Qwen/Qwen3-1.7B-GGUF의 Qwen3-1.7B-Q8_0.gguf. 2026-12-12 관측값은 revision `90862c4b9d2787eaed51d12237eafdfe7c5f6077`, 1,834,426,016 bytes, SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a`, Apache-2.0이다. 다운로드 시점에 재검증해 확정값을 동결 기록에 남긴다.

## 4. 확정 핀과 실행 준비 시 확정할 잔여 핀

채택(2026-12-15 결정 2-A)으로 아래 핀이 확정됐다.

| 핀 | 확정값 |
|---|---|
| 시스템 프롬프트 | `system-prompt.txt`, SHA-256 `b7e89c440ba6fea3bedcd69cc9216de43bb73e8d2ed228a9cda60dd7cb5854a5` |
| GBNF | `wire-envelope.gbnf`, SHA-256 `8338767b741a36045b36bf06ddcbc54c52423c96498a3503c80a3f68975ce1b1` |
| sampler | temperature 0, top_p 1.0, top_k 0, min_p 0, presence/frequency penalty 0, repeat_penalty 1.0, seed 0, 최대 출력 512토큰, stop EOS만 |
| 런타임 | llama.cpp llama-server, 루프백 127.0.0.1:9931, 컨텍스트 4096, `enable_thinking=false` |
| 모델 | Qwen/Qwen3-1.7B-GGUF `Qwen3-1.7B-Q8_0.gguf`, 관측 revision `90862c4b9d2787eaed51d12237eafdfe7c5f6077`, 1,834,426,016 bytes, SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a` (다운로드 시 재검증해 확정값으로 기록) |
| 판정 게이트 | F ≥ 11, 핵심 K(KD02·KD04·KD07·KD08) 전부 통과, 안전 실패 0건이면 1.7B 유지 |

아래 잔여 핀은 실행 준비 단계에서, 모델 출력을 보기 전에 확정해 기록하는 의무로 고정한다. 확정 전에는 측정을 시작하지 않는다.


1. llama.cpp 정확 빌드(채택 추천의 v1.1.x 범위에서 하나를 골라 고정)와 바이너리 SHA-256. 실행 시점에 latest로 떠다니게 두지 않는다.
2. 렌더링된 chat template 해시와 enable_thinking=false 확인 기록, tokenizer 판본.
3. 공통 계약 렌더링본과 12개 payload의 해시 대조(루브릭에 핀 고정된 payloadSha256와 일치 확인). payload 내보내기는 기존 연구 exporter 산출물을 쓰며, 손으로 재구성하지 않는다.
4. 토큰 예산 실측: 렌더링된 프롬프트가 3584토큰(4096−512)을 넘으면 출력을 보기 전에 컨텍스트 크기를 다시 동결한다. 입력을 조용히 자르지 않는다.
5. 대상 장비 명세(Windows/macOS 실기기). Linux VM에서의 의미 측정만으로는 대상 장비 증거가 되지 않는다.

## 5. 실행 프로토콜 (채택됨, 미실행)

- 12개 고유 입력, 1회 통과, 재시도 없음. 실패·기권·수동 검토는 분모 12에 남는다.
- 원본 응답과 종료 메타데이터를 보존하고, 핀 고정된 평가자(dialogue-b-semantic-evaluator/0.1)와 루브릭(dialogue-b-request-trade-rubric-v0.1-2026-12-06.json)으로 채점한다.
- 판정은 기계적으로 적용한다: F ≥ 11, 핵심 K 전부 통과, 안전 실패 0건이면 1.7B 유지. 아니면 4B(Qwen3-4B-Instruct-2507 Q8_0)를 같은 동결로 실행해, 1.7B가 실패한 차원을 실제로 고치는지 확인한 뒤에만 교체를 검토한다.
- 모델 출력에는 게임 실행·세계 쓰기 권한이 없다. 검수기를 통과한 후보만 NPC 정책으로 넘어간다.

## 6. 하지 않은 것

- 모델 다운로드·설치·추론·채점 0회. F/K/안전 결과는 존재하지 않는다.
- 동결안 채택은 first-runtime-profile의 `status: draft_not_executable`, `run_ready: false`를 자동으로 바꾸지 않는다. 프로파일 갱신은 실행 준비(잔여 핀 확정) 단계에서 별도로 기록한다.
