# 정식 인수 62건 · 2026-12-30

> 이 문서는 과거 판정과 당시 수치를 보존한다. 아래 `evidence/`의 공용 경로는 재실행하면 갱신된다. 12월 30일 원본은 `git show ace9d1e:docs/evidence/<파일명>`으로 확인한다. [현재 검증 범위](../IMPLEMENTATION-STATUS.md#빌드와-증거)를 별도로 기록했다.

빌드 입력은 `b6d9606`이고 시험판은 0.3.0이다. G08과 G15는 준비 화면의 **첫 지역** 경로를 기준으로 실행했다. 기존 자유 준비 저장본은 해당 판본의 규칙으로 재생된다. 데스크톱 시험은 DMG에서 복사한 macOS arm64 앱을 사용했다. Windows x64 ZIP은 압축을 풀어 정적으로 검사했다. 원 연구 장부의 당시 승인과 판정은 그대로 보존했다.

**2026-12-30 당시 집계 · PASS 23 · FAIL 0 · BLOCKED-HUMAN 39. 상용 출시 보류.** 분야별 합계는 게임 18/0/0, 데스크톱 0/0/24, 사용성 0/0/8, 권리 5/0/7이다. [당시 보고서](completion-acceptance-20261230.md)에 실제 실행과 외부 조건을 기록했다.

## 2026-12-31 정정과 원 기준 재시험

**기준 축소를 정식 승인받은 기록이 없다.** 아래 표의 G01·G02·G06 PASS는 당시 확정 행동의 끝만 확인한 축소 판정이다. [원 기준](302-gameplay-and-ux-validation-research.md)은 대응하는 확정 P7에서의 일치와 구간별 보존을 요구한다. G06은 원천별 물리량과 세 채널의 거래·소비·손실을 대조해야 한다. G03·G17의 당시 갈등 시험은 미리 만든 상태에서 출발해 첫 지역의 실제 카드 발생을 검증하지 못했다. 아래 재시험은 별도 결과이며 62행의 과거 표결을 새 빌드로 승계하지 않는다.

[새 회귀 시험](../tests/region-play.test.mjs) · [실행 출력](evidence/review-release-20261231.log). 모두 첫 지역의 장기 비축으로 시작해 화면에서 허용한 명령만 사용했다. 시계, 인물, 대기열, 구호 영수증을 주입하지 않았다.

| 항목 | 이번 실행과 결과 |
|---|---|
| 재현 G01 | 시드 2의 두 독립 회차에 206개 명령을 적용했다. 다음 분의 접수 전 또는 행동 완료 직후, 24,037개 대응 분 경계에서 전체 상태와 반환값이 일치했다. 시간 비용이 없는 포기까지 비교하고 두 회차의 후속 행동 거부와 시간 불변을 확인했다. |
| 정지 G02 | 한쪽에 조회·저장 직렬화와 실제 대기 7회를 넣어 매분 일치했다. 별도 60분 행동은 23분째 SQLite에 정지하고 영수증을 조회했다. 재개 거절 후 명시 재개하여 중단 없는 실행과 매분 및 최종 저장 상태를 대조했다. 설정·OS 신호 전 조합은 이 경로에서 검사하지 않았다. |
| 원천 G06 | 같은 24,037분 동안 매분 물 mL·식품 game kcal·전지 q의 소유량과 원천별 잔존·소비·손실을 대조했다. 물통 부분 음용, 조명, 인계, 식품 22,000 game kcal 손실, 구호 도착과 실제 인출을 포함한다. 별도 시드 9에서 4배치의 지연·취소·재생 후 보존을 확인했다. |
| 공동 갈등 G03 | 시드 2에서 12시간과 4시간 수면 뒤 회관으로 걸어 들어갔다. 강탈 카드 첫 1분 뒤 SQLite를 다시 열어 늦게 저항했다. 참가자·예약·난수·접수 순서·기회를 유지하고 총 3분 뒤 중단 없는 상태와 일치했다. 먼저 식사한 분기에서는 집단 갈등과 철수를 확인했다. |
| 사망 순서 G17 | 시드 4에서 회관 입장 전 대기 2분만 달리했다. 마지막 분 탈수는 인계를 막아 가방 1팩·공동 0팩, 몸싸움은 인계와 사망을 함께 확정해 가방 0팩·공동 1팩이었다. 두 분기 모두 종료 후 저장 재생과 행동 거부를 확인했다. |

이 결과는 현재 엔진이 노출하는 분 경계의 표본이다. 모든 명령의 P0–P7 내부 단계나 매분 디스크 확정까지 인증하지 않았다. 당시 `b7c39e3`에서 이전 빌드의 추적·시험·설치본 해시가 달라 통합 검사가 실패했다. [새 빌드의 대조 결과](../COMMERCIAL-AUDIT.md)는 별도 기록이다. 화풍 미달과 국내 판매 선행요건은 [상용 감사](../COMMERCIAL-AUDIT.md)에 별도로 기록했다.

## 원문과 근거

- [gameplay-and-ux-validation-research-v1-2026-12-09.json](research-data/gameplay-and-ux-validation-research-v1-2026-12-09.json)
- [desktop-runtime-acceptance-research-v1-2026-12-09.json](research-data/desktop-runtime-acceptance-research-v1-2026-12-09.json)
- [asset-and-data-rights-research-v1-2026-12-09.json](research-data/asset-and-data-rights-research-v1-2026-12-09.json)

근거 기호는 다음 실행 자료를 가리킨다. 세부 단언은 각 검사 코드의 사례명 또는 ID로 찾을 수 있다.

- **H** [저장·경계·음성 모델 시험](../tests/hardening.test.mjs) 및 [실행 로그](evidence/suites.json)
- **C** [캠페인 규칙](../tests/campaign.mjs)과 [Chromium 경로](../tests/campaign-browser.mjs)
- **T** [세 회차 행동별 대조](evidence/traces.json)와 [측정 요약](evidence/performance.json). P7의 비교 단위로 현재 엔진의 확정 행동 경계를 썼다. 명세 전체의 분 단위 P0–P7 구현을 인증하지 않는다.
- **A** [접근성](evidence/access.json) · [확대](evidence/layouts.json) · [대비](evidence/contrast.json)
- **M** [앱 시험과 fuse](evidence/desktop.json) · [실행 코드](../desktop/main.mjs) · [번들 대조](evidence/mac-files.json)
- **V** [파일 장부](../AssetManifest.json) · [검사기](../scripts/verify.mjs) · [제작·권리 고지](../licenses/NOTICE.txt)
- **R** [독립 XML 대조](evidence/osm.json) · [선정 패키지](../RegionPackage.json) · [공개 범위 검사](../scripts/region.mjs)
- **B** [비축량별 432회](evidence/balance-completion.json) · **S** [음향 실측](evidence/audio.json)

- **J** [분 단위 갈등·NPC·물자·방송·슬롯 시험](../tests/completion.test.mjs) · **D** [저장 및 중단 시험](../tests/recovery.test.mjs) · [패키지 중단 3종](evidence/desktop-faults.json)
- **L** [배포 자산의 파일별 제작 근거](../AssetManifest.json) · [Git 사본 계보](../assets-source/lineage.json) · [재생성 증거](evidence/provenance-replay.log)
- **Q** [51개 사건과 80개 준비 행렬의 회귀 시험](evidence/definitions-and-preparation.log) · [80개 원천 접근 추적](evidence/preparation-80.json)
- **F** [DMG 설치 사본의 장애 시험 39건](evidence/packaged.json) · [DMG와 Windows ZIP 대조](evidence/packages.json) · [전체 회귀 시험](evidence/release-final.log)

## 게임

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| G01 | 재현과 회차 종료 | PASS | 당시 축소 기준 T·H. 행동 종료 900곳에서 상태가 일치하고 생존·사망 후 명령을 거부했다. 분 경계 결과는 위 정정 참조. |
| G02 | 읽기·현실 정지의 불변성 | PASS | 당시 축소 기준 T·H·A. 조회·지연·Escape 정지와 명시 재개 전후 저장 문자열을 행동 경계에서만 비교했다. |
| G03 | 공유 갈등과 중단 | PASS | 당시 J는 미리 만든 갈등을 1분 뒤 중단하고 재개했다. 실제 회관 진입부터의 재시험은 위 정정 참조. |
| G04 | 시작 요청과 삭제 이후 재전송 | PASS | D 성공·거절된 시작과 삭제를 재시작 후 재전송했다. 동일 요청은 최소 영수증만, 이름이 다른 동일 ID는 충돌을 반환한다. |
| G05 | 동시 접수 순서 | PASS | J 같은 P0 후보의 내부 배열을 뒤집어도 P와 NPC 접수 순서, 선점 결과와 기존 Job 번호가 유지됐다. 선점 형평성은 평가하지 않았다. |
| G06 | 유한 물자와 세 자원 채널 | PASS | 당시 축소 기준 J·T. 초기 원천별 mL·game kcal·q와 보유·소비·손실을 462개 행동의 끝에서 대조하고 무기록 증량을 검출했다. |
| G07 | 거시 역사와 개인 변화 | PASS | T·H 동일 역사에서 기다리기와 수색·수신의 관측 차이를 확인했다. 26개 고정 앵커와 같은 시드의 일정은 동일했다. |
| G08 | 이벤트 대상·범위·만료 | PASS | Q 37개 recipe를 참조해 51개 정의를 각각 실행했다. 대상·계층·단계, 시작 전과 종료 경계, 중복과 부적격을 대조했다. 실제 이동 영수증, 5분 점검 뒤 해제, Q0 낱개 재고의 섭취 제한, 복합 원인의 독립 만료를 확인했다. 조건부 사건은 저작 영수증 fixture를 사용했고 휴면 3종은 첫 지역에서 효과를 내지 않았다. |
| G09 | 확률과 무발생 | PASS | J Q1 민간 사건 2그룹 × 8주, 세 시기별 백분위와 100개 등급 값을 전수 대조했다. 무발생·대상 없음·통행 1등급 제외와 결과 키 중복 적용 금지를 확인했다. 다른 사건의 효과 일치는 G08에서 다룬다. |
| G10 | 개인 지식의 경계 | PASS | J·H 당사자의 관측·주의·동의를 달리해 배급 제안과 수신·거절이 각각 바뀌는지 대조했다. 공개 뷰와 질문에 타인의 제안·원장·미래 일정은 없다. |
| G11 | 여러 수신기·여러 청취자 | PASS | J 공전지 상태에서는 회관 수신이 불가하다. 한 기기에서 둘이 들어도 2q, 별도 기기를 함께 켜면 합계 분당 4q다. NPC 주의 대상은 하나다. |
| G12 | 채널 전환과 편성 겹침 | PASS | J A/C 동시 청취와 A 종료 후 B 시작을 재현했다. 전환 1분에는 조작자의 수신만 없고 기존 채널을 듣는 이웃에게는 해당 조각이 남았다. |
| G13 | 통신 불량·전원 부족·늦은 도착 | PASS | J·H 통신 장애 9·10분, 지각·이탈·전지 1q를 분리했다. 전력 소모와 잡음·미수신을 구분하고 놓친 정정을 소급해 채우지 않았다. |
| G14 | 오보·정정·정보 노후화 | PASS | J 주민 주장과 지역 정정의 원문 ID·출처·내용 시각·발행·수신을 연결했다. 16분에 실제로 정정을 들은 P만 갱신되고 이탈한 이웃은 그대로였다. |
| G15 | 공급 총량과 접근 가능성 | PASS | Q 계절 4 × 비축 4 × 장바구니 5의 80개 회차를 실행했다. 750mL 용기는 빈 채 지급되며 실제 옮겨 담고 마신 양을 대조했다. 수면·도보·입장·배급 시간과 권한, 창고 차감과 재공급 뒤 인계를 각 경로에서 확인했다. J의 마지막 팩 NPC 선점 회귀와 저장 재생도 통과했다. |
| G16 | NPC 제안과 반복 행동 | PASS | J 결식한 이웃이 관측 후 P6에 제안하고 다음 P0에서 재검사했다. 만료·이동·재고 고갈·다른 일로 거절된 뒤 같은 관측에서 재시도하지 않았다. |
| G17 | 죽음·행동 완료의 우선순위 | PASS | 당시 J·H는 주입한 갈등에서 P3 사망과 P4 인계·피해를 구분했다. 실제 첫 지역의 두 사망 분기는 위 정정 참조. |
| G18 | 복기와 다음 회차 | PASS | D·C 종료 복기 재열람 후 삭제·새 시작을 거쳤다. 이전 resume은 최소 영수증만 돌려주고 새 회차의 수신 기록은 비어 있었다. |

## 데스크톱

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| DRA01 | 네이티브 패키지·utilityProcess 시작 | BLOCKED-HUMAN | F·M DMG에서 복사한 앱으로 준비 진입과 utilityProcess를 실행했다. macOS main·utility Electron 45.6.1, Node 24.23.0, arm64, SQLite 설정·헤더 및 fuses를 확인했다. Windows 11 x64에서 서명된 설치본으로 같은 절차를 실행해야 한다. |
| DRA02 | 정지·잠금·절전·복귀 | BLOCKED-HUMAN | A·M 경계 정지와 복귀 UI, blur·최소화·잠금·절전 콜백을 구현했다. 실기기 전환과 양 OS 이벤트 순서는 미측정이다. |
| DRA03 | OS 종료 경로 분리 | BLOCKED-HUMAN | H SQLite 자식 프로세스를 예고 없이 중단했다. 실제 Windows 로그오프와 macOS 종료 콜백을 시험하지 않았다. |
| DRA04 | 늦은 양성 native 상태·우선 pause | BLOCKED-HUMAN | F macOS DMG 설치 사본에서 60분 대기 중 NPC P0 직전인 960분에 Escape와 실제 창 최소화로 멈췄다. 재고 차감 전 진행과 대기 영수증을 보존했다. 이전 revision·binding을 거절했고 양성 신호만으로는 재개하지 않았다. 계속하기 뒤 1019분에 같은 요청을 한 번 완료했다. 최종 저장 해시는 중단 없는 실행과 같았다. Windows 11 설치본에서 같은 경로와 창·전원 이벤트 순서를 실행해야 한다. |
| DRA05 | 공유 갈등 도중 세계 정지 | BLOCKED-HUMAN | F macOS 설치 사본에서 기존 공동 Job을 열어 실제 정지 신호를 넣었다. 게임 시각 11→11→12, 참가자·예약·accepted_seq·기회와 난수 보존을 확인했다. Windows 11 설치본으로 동일 경로를 실행해야 한다. |
| DRA06 | main·utility·renderer 분리 중단 | BLOCKED-HUMAN | F macOS 설치 사본의 main·utility·renderer 각각을 ACK 전에 종료하고, 다시 열어 이전 수락 영수증과 정지·세션 교체를 확인했다. utility와 renderer 각각 60초 내 자동 복구 1회 뒤 멈췄다. Windows 11에서 각 프로세스 종료와 복구 창을 반복해야 한다. |
| DRA07 | 실제 DB 설정 readback | BLOCKED-HUMAN | H·M·T 실제 파일 재개와 PRAGMA readback을 확인했다. DELETE·3·1·1·0·fullfsync 1, application_id 0x53564731이다. Windows 실측이 없다. |
| DRA08 | SQL·복구 로그·ACK 사이 중단 | BLOCKED-HUMAN | F macOS 설치 사본에서 COMMIT 전후, 두 로그 append·sync, anchor, ACK 직전과 직후 9곳을 중단했다. 중단 당시와 재개 후 파일 해시, 기준점, 세계 시각, 원 영수증을 기록했다. Windows 11에서 같은 지점과 SQLite/NTFS 기록을 대조해야 한다. |
| DRA09 | 부분 log·누락 이름·불일치 anchor | BLOCKED-HUMAN | F macOS 실제 파일에서 부분 기록, 중간 변조, 기준점 불일치, 개인 로그·전역 로그·게시 백업 이름 누락 등 7종을 넣었다. 파일 해시 전수 일치와 복구 보류를 확인했다. Windows 11 NTFS에 같은 오류를 적용해야 한다. |
| DRA10 | 용량·권한·sync·rename 실패 | BLOCKED-HUMAN | F macOS 24MiB 시험 볼륨의 실제 ENOSPC, 로그 EACCES, 실제 fsync의 EBADF, 게시·복원 rename EISDIR에서 성공 ACK가 없었고 기존 두 백업이 보존됐다. EBADF는 열린 FD를 닫아 재현했다. Windows 11에서 별도 제한 볼륨과 ACL, sync·rename 오류를 시험해야 한다. |
| DRA11 | 백업·복원·세션 교체 | BLOCKED-HUMAN | F macOS에서 SQLite API 복사 후 후보의 해시와 anchor를 검증했다. 게시 전·이름 교체 후·인덱스 확정 뒤, 원본 격리와 복원 교체 사이를 중단했다. 이전 사본·세션 지연 명령·종료 회차 재활성 금지를 대조했다. Windows 11 설치본에서 동일한 백업 교체와 세션 경합을 실행해야 한다. |
| DRA12 | 프로필 삭제 중단과 보존 사본 정리 | BLOCKED-HUMAN | F macOS에서 폐기 장벽과 후속 삭제·로그·사본 정리 4곳을 중단했다. 원 저장소·두 사본·Chromium 시험 프로필 전체의 파일과 다른 칸의 상태를 대조했다. 삭제 영수증만 돌아왔다. Windows 11 설치본에서 같은 격리 트리 전체를 스캔해야 한다. |
| DRA13 | MSIX 신규 설치·같은 identity 업데이트 | BLOCKED-HUMAN | Windows 11 x64와 동일 identity MSIX 설치·업데이트 패키지가 없다. macOS 앱으로 대체하지 않았다. |
| DRA14 | MSIX Repair와 Reset 구분 | BLOCKED-HUMAN | Windows 11 MSIX Repair·Reset 복제 설치 환경이 없다. |
| DRA15 | MSIX 제거·재설치·비패키지 잔재 | BLOCKED-HUMAN | Windows 11 MSIX 제거·재설치와 AppData 가상화 확인 환경이 없다. |
| DRA16 | Mac 서명·공증·오프라인 첫 실행 | BLOCKED-HUMAN | M 로컬 ad hoc 시험판이다. 유효한 서명 항목 0개. Developer ID, 공증 인증, ticket과 네트워크 차단 첫 설치가 필요하다. |
| DRA17 | Mac 전체 앱 교체와 저장 호환성 | BLOCKED-HUMAN | M 별도 서명된 호환·비호환 두 앱과 Applications 전체 교체 시험이 필요하다. SQLite 미래 판본 차단만 별도 확인했다. |
| DRA18 | 한글 IME 조합과 확인 키 | BLOCKED-HUMAN | A·M 합성 조합과 한글 저장 왕복을 확인했다. Windows 및 macOS 실제 IME 조합·선택 치환·붙여넣기 관찰이 필요하다. |
| DRA19 | 키보드·Narrator·VoiceOver와 정보 경계 | BLOCKED-HUMAN | A·C 키보드·axe·익명 초상·대체 문구를 확인했다. Narrator와 VoiceOver 실제 낭독 및 AX 트리 대조가 남았다. |
| DRA20 | DPI·텍스트 크기·다중 디스플레이 | BLOCKED-HUMAN | A 320px 및 1280·1440·1920 논리 폭, 본문 100·200%를 시험했다. 다른 물리 DPI 화면 간 이동은 미측정이다. |
| DRA21 | 실제 성능과 보조 기술 비용 | BLOCKED-HUMAN | A·T 로컬 로딩과 SQLite 888회, 긴 행동 203회를 계측했다. 양 OS 최소 기기·보조 기술·프로세스 메모리·지도 FPS 자료가 없다. |
| DRA22 | 오프라인 플레이와 패키지 공개 자원 | BLOCKED-HUMAN | M·C 로컬 프로토콜과 기본 모델 비활성 상태의 준비·저장·재개를 시험했다. 양 OS 물리 망 차단 재설치와 프로세스 네트워크 추적은 없다. |
| DRA23 | renderer 권한·공개 IPC 경계 | BLOCKED-HUMAN | F·Q 사용자와 NPC의 명령 접수 및 배급 인계 검증을 공유한다. macOS 설치본에 9가지 부정 IPC 요청과 숨은 경로 5개를 실행했다. 엔진에서 전체 공개 연산의 epoch·추가 키·SQL/경로 및 NPC 사칭을 검증했다. Windows 11의 생산 sandbox·preload·fuses에서 같은 시험을 실행해야 한다. |
| DRA24 | 물리 전원 손실 주장 범위 | BLOCKED-HUMAN | H 자식 프로세스 종료에 한정했다. VM·실제 전원 차단과 장치 캐시 내구성 검증은 하지 않았다. |

## 사용성

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| U01 | 최초·다음 회차 시작 | BLOCKED-HUMAN | A·C 준비, 교체 확인, 포기 후 재시작을 자동 조작했다. 첫 사용자 과제와 도움·오해 관찰이 필요하다. |
| U02 | 한글 조합과 이름 확인 | BLOCKED-HUMAN | A·M 합성 조합 Enter 억제와 NFC 이름, 패키지 정민재 왕복을 확인했다. 두 OS의 실제 한글 IME와 참가자 확인이 필요하다. |
| U03 | 현실 휴식과 돌아오기 | BLOCKED-HUMAN | A 정지·명시 재개 전후 변동 없음. 휴식 뒤 사용자가 스스로 재개를 찾는지 관찰하지 않았다. |
| U04 | 방송 선택과 놓친 정보 | BLOCKED-HUMAN | C·H 세 채널과 잡음 기록을 확인했다. 놓친 정보와 진위를 구분하는지 참가자에게 확인해야 한다. |
| U05 | 키보드·읽기 확대·무음 | BLOCKED-HUMAN | A 첫 Tab, Enter, Escape, 무음, 확대와 초점 복귀를 자동 검사했다. 보조 기술 사용자와 배경 그림 대비 검토가 남았다. |
| U06 | 손실과 원인 이해 | BLOCKED-HUMAN | T·C 사망·포기·생존·이동 중 생존 화면을 실행했다. 손실 원인을 참가자가 설명한 기록은 없다. |
| U07 | 정보의 실제 가치 | BLOCKED-HUMAN | H·C 수신 시각과 비용만 확인했다. 정보의 가치와 학습 순서 효과를 평가할 관찰 자료가 없다. |
| U08 | 입력 밀도와 장기 플레이 | BLOCKED-HUMAN | T·C 캠페인 한 경로의 466회 조작을 확인했다. 실제 피로·중단 사유·재방문은 측정하지 않았다. |

## 권리와 자산

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| AR-C01 | 모든 배포 파일의 계보 | BLOCKED-HUMAN | L 미확인 267개 중 266개를 원본 프로젝트 코드로 재생성해 바이트를 재대조했다. 1개는 기존 ImageGen 편집본의 제작 기록과 실제 입력·출력 해시를 대조했다. 미확인 계보 0건, Git 사본 337개다. ImageGen 편집본 및 포함 자산의 상업적 이용·고지 의무를 권리 담당자가 승인해야 한다. packEligibility=false다. |
| AR-C02 | 선정 TTF와 동반 고지 | PASS | V 지정 커밋의 TTF 원본 10,415,420바이트와 루트 OFL 4,301바이트, 내장 저작권·버전 및 동봉 고지를 대조했다. |
| AR-C03 | 폰트 변경의 별도 검토 | PASS | V 선택한 원본과 실행 TTF 해시 일치. 임의 변환이 없어 변경 심사 조건은 미발생이다. 새 변환에 대한 승인은 없다. |
| AR-C04 | 그림 입력의 실제 권리 | BLOCKED-HUMAN | L 새 픽셀 그림의 버전 관리 원본, 파생 코드와 해시를 확인했다. U151 ImageGen 편집본과 프로젝트 소스의 상업적 배포 조건은 권리 담당자가 확인해야 한다. |
| AR-C05 | 음향 입력의 실제 권리 | BLOCKED-HUMAN | L·S 행동음 4개를 버전 관리된 무샘플 합성 코드로 재생성했다. 전체 음향의 원본과 배포 조건을 권리 담당자가 확인해야 한다. |
| AR-C06 | 실제 런타임 의존성 고지 | BLOCKED-HUMAN | F·M DMG와 Windows x64 ZIP 각각 ASAR 파일 332개를 대조했다. Mac 번들 760개와 Mach-O 28개, Windows 원 배포 파일 71개, 플랫폼별 고지와 잠금판본, 실행 npm 의존성 0개를 확인했다. 최종 서명 MSIX의 파일·고지 대조와 Microsoft 구성요소 재배포 권리 확인이 필요하다. |
| AR-C07 | ODbL 파생 자료 제공 | PASS | R·V 선정 노드·웨이와 경로 노드열, ODbL 전문을 해시로 고정했다. M에서 패키지 내 자료 URL 응답을 확인했다. |
| AR-C08 | 오프라인 출처 표시 | BLOCKED-HUMAN | M 고지 여덟 경로가 로컬에서 200을 반환했다. 최종 설치 제품의 망 차단 상태 가독성 확인이 필요하다. |
| AR-C09 | 허구 상태와 지리 제공의 구분 | PASS | R·M 배포용 추출물은 기하와 노드열만 포함한다. Electron은 내부 대응표를 거부하고 초기 경로 3개의 SVG만 반환했다. |
| AR-C10 | AI 제작 옵션의 개별 권리 | BLOCKED-HUMAN | L U151 ImageGen 입력 1개와 편집 출력 1개의 실제 해시 및 제작 기록이 연결됐다. 당시 도구의 모델 판본은 공개되지 않았다. 적용 약관, 출력 배포권과 표시 의무를 검토해야 한다. |
| AR-C11 | 표시명의 권리와 Store 수락 | BLOCKED-HUMAN | 표시명 유사 표장·지정상품 검토와 실제 판매처 이름 응답이 없다. 법률 검토와 판매자 계정이 필요하다. |
| AR-C12 | 검수 후 재출력의 판본 변경 | PASS | V 장부를 재산출해 고지·파일별 해시를 대조했다. 변경된 음원과 서체는 새 해시이며 권리·품질 승인 자동 승계가 없다. |
