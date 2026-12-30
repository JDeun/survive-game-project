# 정식 인수 62건 · 2026-12-30

대상은 `fd4351f`의 0.3.0 비공개 macOS arm64 시험판과 로컬 Chromium이다. 원 장부의 연구 시점 상태는 변경하지 않았다. PASS는 표에 명시한 실행 판정에 한정한다. FAIL은 현재 구현이 원문 조건과 다르거나 필수 구조가 없다는 뜻이다. BLOCKED-HUMAN에는 실제 참여자, 별도 OS·장치, 계정·권리 증빙이 필요한 경우를 포함한다. 실패와 외부 조건이 함께 있으면 확인된 구현 결함을 우선했다. 62건 모두 분류했으며 62건의 제품 시험을 완료했다는 뜻은 아니다.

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
- **B** [비축량별 432회](evidence/balance.json) · **S** [음향 실측](evidence/audio.json)

## 게임

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| G01 | 재현과 회차 종료 | PASS | T·H 독립 상태 두 개에 같은 명령을 적용했다. 888개 경계에서 전체 상태가 같았고 생존·사망 후 명령은 거부됐다. |
| G02 | 읽기·현실 정지의 불변성 | PASS | T·H·A 조회와 실제 지연을 넣은 비교, Escape 정지와 명시 재개 전후 저장 문자열 일치. 이 판정은 행동 경계에 한정한다. |
| G03 | 공유 갈등과 중단 | FAIL | H 갈등 응답 직전 DB 재개 결과는 같았다. 3분 공동 작업 중간의 정지·예약·지연 도착을 표현할 Job이 없다. |
| G04 | 시작 요청과 삭제 이후 재전송 | FAIL | H 같은 revision의 중복 시작과 이름 변경을 모두 거부한다. requestId별 과거 결과 조회와 삭제 영수증이 없다. |
| G05 | 동시 접수 순서 | FAIL | H 단일 사용자 쓰기 충돌은 거부한다. NPC 후보 묶음을 고정 순서로 접수하는 accepted_seq가 없다. |
| G06 | 유한 물자와 세 자원 채널 | FAIL | H·C 이동·분할 음용·전지 q·배급·손실 사례는 통과했다. 전체 가구와 개별 lot의 mL·game kcal·q 보존 원장이 없다. |
| G07 | 거시 역사와 개인 변화 | PASS | T·H 동일 역사에서 기다리기와 수색·수신의 관측 차이를 확인했다. 26개 고정 앵커와 같은 시드의 일정은 동일했다. |
| G08 | 이벤트 대상·범위·만료 | FAIL | H·C 런타임 51개 활성화와 유효기간·다른 원인 폐쇄를 대조했다. 원안의 대상별 recipe와 동일 종류 복수 원인 보존은 미충족이다. |
| G09 | 확률과 무발생 | FAIL | H·C 계절별 일정 재현은 통과했다. 주간 날씨와 비복원 24회 추첨은 원안 슬롯별 마스크·무발생 확률과 다르다. |
| G10 | 개인 지식의 경계 | FAIL | H·C·M 공개 뷰에서 일정과 NPC 원장을 제외하고 초기 도로 세 개만 그린다. NPC별 관측·동의·제안 독립성이 완전하지 않다. |
| G11 | 여러 수신기·여러 청취자 | FAIL | H 한 라디오의 분당 2q와 조명 1q는 확인했다. 두 수신기와 복수 청취자 배정이 없다. |
| G12 | 채널 전환과 편성 겹침 | FAIL | H A→B→C 기록과 60q 소모를 확인했다. 1분 채널 전환과 겹치는 편성의 이전 채널 청취자는 없다. |
| G13 | 통신 불량·전원 부족·늦은 도착 | FAIL | H·C 전지 부족 시 동작 제거, 통신 중단 중 소비와 잡음을 확인했다. 수신 도중 이탈·지각자의 조각별 수신 이력은 없다. |
| G14 | 오보·정정·정보 노후화 | FAIL | H 앞서 받은 보고는 이후에도 유지됐다. 발행·내용·수신 시각 및 인물별 정정 계보가 없다. |
| G15 | 공급 총량과 접근 가능성 | FAIL | T·B 466회 결정으로 회관 배급을 이용해 56일을 마쳤다. 실제 접근 경로는 입증했으나 NPC의 동일 배급 재고 선점과 전체 준비 프로필은 빠졌다. |
| G16 | NPC 제안과 반복 행동 | FAIL | H·C 51개 사건에서 0분 통과 후 대기열 감소를 확인했다. NPC는 시간표로 움직이며 P6 제안과 다음 P0 접수 구조가 없다. |
| G17 | 죽음·행동 완료의 우선순위 | FAIL | H·C 치명상 때 처치·도착을 선점하고 출발 연료는 남는다. P4 공동 인계와 동시 사망의 원자 처리 경로가 없다. |
| G18 | 복기와 다음 회차 | FAIL | H·C 복기 재열람과 새 회차 지식 초기화는 통과했다. 과거 resume 요청과 폐쇄된 화면 권한을 구분할 세션 영수증이 없다. |

## 데스크톱

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| DRA01 | 네이티브 패키지·utilityProcess 시작 | FAIL | M arm64 패키지와 utilityProcess가 시작됐다. Electron 45.8.3과 내장 Node 24.24.0은 선정 45.6.1과 24.23.0과 다르다. Windows 실행도 없다. |
| DRA02 | 정지·잠금·절전·복귀 | BLOCKED-HUMAN | A·M 경계 정지와 복귀 UI, blur·최소화·잠금·절전 콜백을 구현했다. 실기기 전환과 양 OS 이벤트 순서는 미측정이다. |
| DRA03 | OS 종료 경로 분리 | BLOCKED-HUMAN | H SQLite 자식 프로세스를 예고 없이 중단했다. 실제 Windows 로그오프와 macOS 종료 콜백을 시험하지 않았다. |
| DRA04 | 늦은 양성 native 상태·우선 pause | FAIL | M main 정지 래치는 있으나 nativeRevision과 오래된 binding 거부 계약이 없다. 사용자 입력 중 순서 경합 전수 검증도 없다. |
| DRA05 | 공유 갈등 도중 세계 정지 | FAIL | H 갈등 직전 재개는 가능하다. 진행 중인 공동 Job의 분 단위 정지와 예약 보존은 없다. |
| DRA06 | main·utility·renderer 분리 중단 | FAIL | M 렌더러 재로드 후 18시 05분을 복원했다. 세 프로세스 각각의 중단·engineEpoch·동일 요청 영수증 복구가 없다. |
| DRA07 | 실제 DB 설정 readback | BLOCKED-HUMAN | H·M·T 실제 파일 재개와 PRAGMA readback을 확인했다. DELETE·3·1·1·0·fullfsync 1, application_id 0x53564731이다. Windows 실측이 없다. |
| DRA08 | SQL·복구 로그·ACK 사이 중단 | FAIL | H COMMIT 전후 SIGKILL로 각각 0분·15분을 복구했다. 별도 profile/global log와 ACK 장벽이 없어 해당 중단점은 실행 불가다. |
| DRA09 | 부분 log·누락 이름·불일치 anchor | FAIL | H 헤더 손상·행 해시 변경·기본 파일 누락·다른 앱·미래 판본을 차단했다. 별도 로그 끝 프레임과 anchor 불일치는 검증할 구조가 없다. |
| DRA10 | 용량·권한·sync·rename 실패 | FAIL | H SQL 실패와 백업 게시 실패를 주입해 기존 상태를 보존했다. log sync와 복원 중 rename 실패의 완전한 복구는 미충족이다. |
| DRA11 | 백업·복원·세션 교체 | FAIL | H·M SQLite backup API, 검증된 후보·명시 복원과 이전 revision 차단을 시험했다. 별도 게시 장벽·세션 epoch 계약은 없다. |
| DRA12 | 프로필 삭제 중단과 보존 사본 정리 | FAIL | H 슬롯 교체만 지원한다. 프로필 폐기 장벽과 폐기 후 보존 사본 정리가 없다. |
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
| DRA23 | renderer 권한·공개 IPC 경계 | FAIL | M·H 임의 SQL·추가 키·상태 사칭·잘못된 슬롯·오래된 revision과 비공개 경로를 거부했다. 전체 engineEpoch와 NPC 공통 command 계약은 미충족이다. |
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
| AR-C01 | 모든 배포 파일의 계보 | FAIL | V 해시와 범주·권리 보류 표시를 연결했다. 초기 그림별 원본·생성 이력이 불완전하여 packEligibility=false다. |
| AR-C02 | 선정 TTF와 동반 고지 | PASS | V 지정 커밋의 TTF 원본 10,415,420바이트와 루트 OFL 4,301바이트, 내장 저작권·버전 및 동봉 고지를 대조했다. |
| AR-C03 | 폰트 변경의 별도 검토 | PASS | V 선택한 원본과 실행 TTF 해시 일치. 임의 변환이 없어 변경 심사 조건은 미발생이다. 새 변환에 대한 승인은 없다. |
| AR-C04 | 그림 입력의 실제 권리 | BLOCKED-HUMAN | V 초기 그림 원본·브러시·입력 이용 조건이 일부 없다. 원 제작자 자료와 권리 담당자의 판단이 필요하다. |
| AR-C05 | 음향 입력의 실제 권리 | BLOCKED-HUMAN | V·S 프로젝트 합성과 무샘플 표기 및 PCM 대조는 있다. 기존 행동음 등의 원 작업 자료와 직접 저작 증빙 확인이 남았다. |
| AR-C06 | 실제 런타임 의존성 고지 | FAIL | V·M macOS 앱의 Electron 및 Chromium 고지와 잠금 파일을 확인했다. 최종 MSIX·DMG 종속물 대조는 미완료다. |
| AR-C07 | ODbL 파생 자료 제공 | PASS | R·V 선정 노드·웨이와 경로 노드열, ODbL 전문을 해시로 고정했다. M에서 패키지 내 자료 URL 응답을 확인했다. |
| AR-C08 | 오프라인 출처 표시 | BLOCKED-HUMAN | M 고지 여덟 경로가 로컬에서 200을 반환했다. 최종 설치 제품의 망 차단 상태 가독성 확인이 필요하다. |
| AR-C09 | 허구 상태와 지리 제공의 구분 | PASS | R·M 배포용 추출물은 기하와 노드열만 포함한다. Electron은 내부 대응표를 거부하고 초기 경로 3개의 SVG만 반환했다. |
| AR-C10 | AI 제작 옵션의 개별 권리 | BLOCKED-HUMAN | V 생성 시트 사용 기록은 있다. 입력·출력·서비스별 적용 약관·표시 의무를 확인할 원 제작 이력이 부족하다. |
| AR-C11 | 표시명의 권리와 Store 수락 | BLOCKED-HUMAN | 표시명 유사 표장·지정상품 검토와 실제 판매처 이름 응답이 없다. 법률 검토와 판매자 계정이 필요하다. |
| AR-C12 | 검수 후 재출력의 판본 변경 | PASS | V 장부를 재산출해 고지·파일별 해시를 대조했다. 변경된 음원과 서체는 새 해시이며 권리·품질 승인 자동 승계가 없다. |
