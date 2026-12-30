# 'Til When? · 0.3.0 완료 검증

2026-12-30 · `feat/game-implementation-20261230` · 패키지 빌드 입력 `b6d9606`

**PASS 23 (±0) · FAIL 0 (−1) · BLOCKED-HUMAN 39 (+1). 상용 출시 보류.** 전체 62건의 근거와 외부 조치는 [정식 인수 장부](commercial-acceptance-20261230.md)와 [상용 감사](../COMMERCIAL-AUDIT.md)에 있다.

## 게임과 권한 검증

- G08은 원래 51개 정의와 37개 recipe를 대조한다. 저작 fixture에서 타깃, 강도, 시작 전·시작·만료, 금지 입력, 동일 원인 중복, 부수 변경을 검사한다. 이동 영수증은 실제 도보 행동에서, 출입 해제는 담당자의 5분 작업과 다음 P2에서 검증했다. 화재나 침수의 종료와 건물 보류는 각기 유지된다. Q0 건조식은 물리 수량을 잃지 않고 인계 대상에서 제외된다. 첫 지역 특별 문안과 외부 구호, 권한 기반 사건은 해당 저작 증거가 있는 조건부 사례로 시험했다. 배경 문안과 휴면 3종은 별도 물리 피해를 생성하지 않는다. [사건 회귀 시험](../tests/incidents.test.mjs)
- G15는 계절 4종 × 기준 집과 비축 3종 × 장바구니 5종을 seed 2026으로 실행했다. 실제 준비 수량을 계산하고 수면을 거쳐 집의 물과 식품을 쓰고, 회관까지 걸어가 운영자와 운영 시간이 갖춰졌을 때 배급받았다. 7일차 창고 이동과 그 뒤 인계, 재고 보존, 저장 재생을 각 회차에서 확인했다. 750mL 용기는 빈 채 지급되며 최대 용량과 250mL 단위 음용을 확인했다. 최초 생존 자격은 이후 회차에도 이어지고 프로필 삭제 뒤에는 다시 잠긴다. 이 시험은 80개의 물자 접근 경로를 검사한다. [대상별 실행 추적](evidence/preparation-80.json)
- DRA23은 공통 명령 검증과 배급 인계를 사용한다. 공개 IPC에 세계 시간·권한·SQL·자산 경로 변경 기능을 제공하지 않는다. 사용자/NPC 입력 모두 사칭, 추가 필드, 권한 범위 초과를 거절하는 시험을 통과했다. [권한 회귀 시험](../tests/authority.test.mjs)

## 패키지와 복구

| 결과물 | 실행 및 파일 대조 |
|---|---|
| macOS arm64 ad hoc DMG | 읽기 전용 마운트 뒤 복사한 앱에서 준비, 한글 이름 저장과 다시 열기를 실행했다. main과 utilityProcess는 Electron 45.6.1·Node 24.23.0·arm64를 보고했다. SQLite 헤더와 PRAGMA, fuses를 확인했다. ASAR 332개, 앱의 파일·링크 760개와 Mach-O 28개를 대조했다. |
| Windows x64 unsigned ZIP | electron-builder의 ZIP 대상으로 빌드하고 별도 임시 경로에 풀었다. PE x64, Authenticode 미서명, fuses, ASAR 332개와 공식 Electron ZIP에 대응하는 외부 파일 71개를 검사했다. Windows Chromium 고지와 Electron 고지, 네이티브 DLL의 대상 목록을 기록했다. Windows 11 실행과 MSIX 시험은 남아 있다. |

| 파일 | 크기 | SHA-256 |
|---|---:|---|
| `dist/Til When-0.3.0-arm64-dra04.dmg` | 178,788,153 B | `91d595bac3fba5deaedb4b9bf4114c4cc25ea1dd5f0cc07ac699ba7dffca6369` |
| `dist/windows/Til When-0.3.0-win.zip` | 200,706,155 B | `ac2a18aaff094a75cf93e5b6841488e72d5aa5a84765a0ce594947a1c729e5ac` |

[패키지 파일·fuses·라이브러리](evidence/packages.json) · [macOS 실행](evidence/desktop.json) · [macOS 파일 전체 해시](evidence/mac-files.json)

재현에는 `npm run package:smoke`, `hdiutil create -format UDZO -volname 'Til When 0.3.0' -srcfolder dist/mac-arm64 'dist/Til When-0.3.0-arm64-dra04.dmg'`, Windows ZIP용 `npm run package:windows`를 사용한다. DMG를 마운트해 앱을 복사한 뒤 `TIL_APP`을 해당 앱 사본으로 지정해 `npm run test:desktop`과 `npm run test:packaged`를 실행한다. 긴 명령 정지와 다른 창 정지를 함께 재현하려면 `npm run test:packaged -- npc-intake window`를 사용한다. [파일 대조 스크립트](../scripts/reconcile-packages.mjs)는 앱 사본, DMG, Windows ZIP, Electron 원 배포 ZIP을 인수로 받는다.

DMG 설치 사본에서 39가지 사례를 실행했다. DRA04의 60분 대기에서 시각 959에 시작하고 NPC 접수 직전인 960에 멈췄다. 실제 Escape와 창 최소화가 진행 중 요청보다 우선했다. 늦은 이전 focus와 창 binding은 거절했고 양성 상태는 재개 가능 여부만 바꿨다. 화면의 계속하기를 누른 뒤 시각 1019에 배급 1회와 원 요청의 완료 영수증을 확인했다. 중단 없는 실행과 최종 저장 해시가 일치했다. macOS 세션이 잠겨 있었으므로 실제 창 이벤트는 최소화·복원으로 재현했다. [분 경계 회귀 시험](../tests/pause.test.mjs)

긴 명령은 분마다 utility 메시지 루프에 제어권을 넘긴다. NPC 접수 직전에는 main이 현재 창과 정지 상태를 확인한다. 마지막 분 경계에 도달하면 진행 위치와 상태 검증용 해시, 원 요청 번호를 SQLite에 함께 확정한다. 재개 시 시작 스냅샷에서 이미 수행한 분의 진행을 메모리에서 복원해 해시를 검증한 뒤 남은 작업만 확정한다. 완료한 회차의 JSON 형식은 유지한다. 진행 중 정지 상태는 SQLite 백업으로 보관할 수 있고, JSON 내보내기는 명령 완료 뒤 사용할 수 있다.

공동 Job의 정지 전후 시각 11·11·12와 참여자, 난수, 예약도 대조했다. main·utility·renderer는 ACK 직전에 각각 중단했다. renderer와 utility는 각각 60초 안에 한 번 복구한 뒤 두 번째 종료에서 멈췄다. COMMIT과 로그·anchor·ACK 전후 9개 경계의 영수증, 파일 해시와 시각을 대조했다.

손상 7종의 전후 전체 파일 해시가 같았다. HFS+ 24MiB 볼륨을 실제로 채워 `ENOSPC`와 SQLite `SQLITE_FULL` (13)을 얻었다. `chmod`로 `EACCES`, 파일 핸들을 닫고 실제 `fsync`를 호출해 `EBADF`, 교체 대상에 디렉터리를 둬 두 `rename` 경계에서 `EISDIR`를 얻었다. 실패한 인프라 요청은 성공 ACK를 반환하지 않았다. 백업 교체는 직전 두 verified copy를 유지하고 복원 후 기존 세션을 차단했다. 프로필 삭제 중단 4곳에서는 원 DB와 두 사본, 사례당 110개에 이르는 격리된 Chromium 사용자 데이터 파일을 읽어 삭제 표식과 다른 칸의 보존을 확인했다. 장치 전원 차단은 별도 시험이다. [장애별 기록](evidence/packaged.json)

## 자산과 외부 인수

기존 미확인 267개에 계보를 채웠다. 266개는 프로젝트 SVG 원본이나 새 프로그램 소스에서 결정적으로 다시 만든 도트 이미지와 무샘플 행동음이다. 두 번째 실행에서 각 출력 바이트가 같았다. 1개는 U151 ImageGen 편집본으로, 당시 기록의 입력·출력 해시를 모두 재검산했다. 정확한 모델 판본은 공개되지 않았다. 무료·상업 이용 약관과 표시 의무를 권리 담당자가 검토하기 전에는 `packEligibility=false`다. [제작 근거](../AssetManifest.json) · [재생성 로그](evidence/provenance-replay.log)

| 시험 | 최종 결과 |
|---|---|
| `npm test` | 314건 통과 |
| `test:hardening` | 191건 통과. 분 경계 3건, 사건 57건과 준비 82건 포함 |
| `test:browser` · `test:campaign-browser` | 각각 15건·74건 통과 |
| `test:access` | 19건 통과 |
| `test:adversarial` | Node 27건 통과. Chromium 10화면 × 8너비, 이미지 161개 디코딩 |
| `test:release` | 전체 명령 정상 종료 |
| 저장 호환·복구 재확인 | 16건 통과 |
| 음향 계측 | 17개 통과 |

[전체 시험 로그](evidence/release-final.log) · [저장 호환·복구](evidence/save-migration-final.log) · [음향 실측](evidence/audio.json). [저장·플레이 추적](evidence/traces.json)은 기존 규칙의 종료까지 900개 경계를 대조했다.

상용 출시 전에는 Windows 11 x64 실기기와 같은 identity의 서명 MSIX 두 판본, macOS Developer ID Application과 공증·티켓, 실제 한글 IME·Narrator·VoiceOver·장시간 플레이 참여자, 기기·오프라인 확인, 권리·표시명·Store 검토가 필요하다. GitHub 게시가 승인되면 `gh auth login`을 실행하고, 반대 계열 독립 리뷰는 `claude auth login`으로 세션을 연 뒤 요청한다.
