# 정식 인수 62건 · 2026-12-30

대상은 `096590e`에서 빌드한 0.3.0 비공개 macOS arm64 시험판과 로컬 Chromium이다. 원 장부의 연구 시점 상태는 변경하지 않았다. PASS는 표에 명시한 실행 판정에 한정한다. FAIL은 현재 구현이 원문 조건과 다르거나 필수 구조가 없다는 뜻이다. BLOCKED-HUMAN에는 실제 참여자, 별도 OS·장치, 계정·권리 증빙이 필요한 경우를 포함한다. 실패와 외부 조건이 함께 있으면 확인된 구현 결함을 우선했다. 62건 모두 분류했으며 62건의 제품 시험을 완료했다는 뜻은 아니다.

**PASS 21 · FAIL 14 · BLOCKED-HUMAN 27. 상용 출시 보류.** 게임 16/2/0, 데스크톱 0/10/14, 사용성 0/0/8, 권리 5/2/5 순이다. 기존 BLOCKED-HUMAN 27행은 사유와 당시 관측값까지 그대로 유지했다. 최신 측정은 [재시험 보고서](completion-playtest-20261230.md)에서 확인할 수 있다. 두 OS가 명시된 DRA 항목은 이번 macOS 단독 결과로 통과시키지 않았다.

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
- **L** [파일별 사본과 원본 미확인 표시](../assets-source/lineage.json) · [생성 및 대조](../assets-source/lineage.mjs)

## 게임

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| G01 | 재현과 회차 종료 | PASS | T·H 독립 상태 두 개에 같은 명령을 적용했다. 900개 경계에서 전체 상태가 같았고 생존·사망 후 명령은 거부됐다. |
| G02 | 읽기·현실 정지의 불변성 | PASS | T·H·A 조회와 실제 지연을 넣은 비교, Escape 정지와 명시 재개 전후 저장 문자열 일치. 이 판정은 행동 경계에 한정한다. |
| G03 | 공유 갈등과 중단 | PASS | J 공동 갈등 첫 1분 뒤 SQLite를 닫고 열었다. 늦게 합류해도 기존 seq·예약 1팩·경과 비용·난수·기회를 유지하고 원래 3분에 끝났다. |
| G04 | 시작 요청과 삭제 이후 재전송 | PASS | D 성공·거절된 시작과 삭제를 재시작 후 재전송했다. 동일 요청은 최소 영수증만, 이름이 다른 동일 ID는 충돌을 반환한다. |
| G05 | 동시 접수 순서 | PASS | J 같은 P0 후보의 내부 배열을 뒤집어도 P와 NPC 접수 순서, 선점 결과와 기존 Job 번호가 유지됐다. 선점 형평성은 평가하지 않았다. |
| G06 | 유한 물자와 세 자원 채널 | PASS | J·T 초기 원천별 mL·game kcal·q와 소유자 잔량, 음용·이동·공급·소모·손실을 462개 행동마다 대조했다. 집 한 곳의 무기록 증량도 검출했다. 현행 게임 단위에 한정한다. |
| G07 | 거시 역사와 개인 변화 | PASS | T·H 동일 역사에서 기다리기와 수색·수신의 관측 차이를 확인했다. 26개 고정 앵커와 같은 시드의 일정은 동일했다. |
| G08 | 이벤트 대상·범위·만료 | FAIL | J·C 대상과 해제 원인을 분리하고 동일 종류 원인 3개가 서로 다른 시점에 풀리는 것을 확인했다. 51개 정의별 대상·단계·효과·만료·부적격 경계 전체 대조가 남았다. |
| G09 | 확률과 무발생 | PASS | J Q1 민간 사건 2그룹 × 8주, 세 시기별 백분위와 100개 등급 값을 전수 대조했다. 무발생·대상 없음·통행 1등급 제외와 결과 키 중복 적용 금지를 확인했다. 다른 사건의 효과 일치는 G08에서 다룬다. |
| G10 | 개인 지식의 경계 | PASS | J·H 당사자의 관측·주의·동의를 달리해 배급 제안과 수신·거절이 각각 바뀌는지 대조했다. 공개 뷰와 질문에 타인의 제안·원장·미래 일정은 없다. |
| G11 | 여러 수신기·여러 청취자 | PASS | J 공전지 상태에서는 회관 수신이 불가하다. 한 기기에서 둘이 들어도 2q, 별도 기기를 함께 켜면 합계 분당 4q다. NPC 주의 대상은 하나다. |
| G12 | 채널 전환과 편성 겹침 | PASS | J A/C 동시 청취와 A 종료 후 B 시작을 재현했다. 전환 1분에는 조작자의 수신만 없고 기존 채널을 듣는 이웃에게는 해당 조각이 남았다. |
| G13 | 통신 불량·전원 부족·늦은 도착 | PASS | J·H 통신 장애 9·10분, 지각·이탈·전지 1q를 분리했다. 전력 소모와 잡음·미수신을 구분하고 놓친 정정을 소급해 채우지 않았다. |
| G14 | 오보·정정·정보 노후화 | PASS | J 주민 주장과 지역 정정의 원문 ID·출처·내용 시각·발행·수신을 연결했다. 16분에 실제로 정정을 들은 P만 갱신되고 이탈한 이웃은 그대로였다. |
| G15 | 공급 총량과 접근 가능성 | FAIL | J·T·B 회관 마지막 1팩의 NPC 선점과 P의 인계 실패, 7일차 창고 차감과 공급 중단, 462행동 생존 경로를 확인했다. 기준 집과 비축 3종, 750mL 빈 용기를 포함한 원 준비 표본 80가지의 접근 경로는 미검증이다. |
| G16 | NPC 제안과 반복 행동 | PASS | J 결식한 이웃이 관측 후 P6에 제안하고 다음 P0에서 재검사했다. 만료·이동·재고 고갈·다른 일로 거절된 뒤 같은 관측에서 재시도하지 않았다. |
| G17 | 죽음·행동 완료의 우선순위 | PASS | J·H 마지막 분 P3 사망은 인계를 막고, P4 몸싸움의 사망은 공동 보관분 1팩 인계와 피해를 함께 확정했다. 이미 쓴 비용은 유지됐다. |
| G18 | 복기와 다음 회차 | PASS | D·C 종료 복기 재열람 후 삭제·새 시작을 거쳤다. 이전 resume은 최소 영수증만 돌려주고 새 회차의 수신 기록은 비어 있었다. |

## 데스크톱

| ID | 원래 기준 | 판정 | 실행 근거와 미충족 조건 |
|---|---|---|---|
| DRA01 | 네이티브 패키지·utilityProcess 시작 | FAIL | M macOS arm64 main과 utility 모두 Electron 45.6.1·Node 24.23.0이다. 실제 fuse·DB를 확인했다. Windows 11 x64 설치 패키지의 실행 자료가 없다. |
| DRA02 | 정지·잠금·절전·복귀 | BLOCKED-HUMAN | A·M 경계 정지와 복귀 UI, blur·최소화·잠금·절전 콜백을 구현했다. 실기기 전환과 양 OS 이벤트 순서는 미측정이다. |
| DRA03 | OS 종료 경로 분리 | BLOCKED-HUMAN | H SQLite 자식 프로세스를 예고 없이 중단했다. 실제 Windows 로그오프와 macOS 종료 콜백을 시험하지 않았다. |
| DRA04 | 늦은 양성 native 상태·우선 pause | FAIL | D 낮은 nativeRevision·이전 창 binding 거부, 정지 우선과 명시 재개를 확인했다. 두 OS의 실제 창 이벤트와 입력 순서 경합 검증이 남았다. |
| DRA05 | 공유 갈등 도중 세계 정지 | FAIL | J 저장·재개 때 공동 Job의 1분 진행·예약·기회가 유지됐다. 양 OS 패키지에서 실제 정지 신호를 넣는 시험이 남았다. |
| DRA06 | main·utility·renderer 분리 중단 | FAIL | D·M macOS 앱에서 ACK 직전 renderer·utility·main을 각각 중단했다. 새 Node 권한 프로세스에서 정지·epoch 교체와 과거 영수증을 확인했다. 양 OS 설치 앱의 재실행·반복 복구 제한은 미검증이다. |
| DRA07 | 실제 DB 설정 readback | BLOCKED-HUMAN | H·M·T 실제 파일 재개와 PRAGMA readback을 확인했다. DELETE·3·1·1·0·fullfsync 1, application_id 0x53564731이다. Windows 실측이 없다. |
| DRA08 | SQL·복구 로그·ACK 사이 중단 | FAIL | D COMMIT·프로필/전역 로그 append와 sync·anchor·ACK 전후 9개 지점에서 자식 프로세스를 종료했다. 양 OS 설치 패키지의 전체 복구 경계는 미검증이다. |
| DRA09 | 부분 log·누락 이름·불일치 anchor | FAIL | D 잘린 끝·중간 손상·게시 이름 누락·anchor 불일치에서 열린 저장소를 차단하고 원본 바이트를 대조했다. Windows 파일 시스템과 양 OS 설치본 검증이 남았다. |
| DRA10 | 용량·권한·sync·rename 실패 | FAIL | D·H DB·로그·게시·복원 rename 오류 주입에서 성공 응답을 막고 원본을 보존했다. 실제 용량 소진·권한·장치 sync 실패를 양 OS에서 재현하지 못했다. |
| DRA11 | 백업·복원·세션 교체 | FAIL | D·M 게시된 해시 확인과 복원 후 sessionEpoch 교체·이전 명령 거부를 검증했다. 양 OS의 백업 교체 도중 중단과 세션 경합은 미검증이다. |
| DRA12 | 프로필 삭제 중단과 보존 사본 정리 | FAIL | D 폐기 기록·DB 삭제·프로필 로그 제거·보존 사본 정리 4개 경계에서 재시작했다. 두 사본의 삭제와 다른 칸 보전을 확인했다. 양 OS 설치본의 잔재 전수 대조는 남았다. |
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
| DRA23 | renderer 권한·공개 IPC 경계 | FAIL | D·M 이전 epoch·native 사칭·추가 키·SQL·숨은 경로를 거절했다. NPC 배급 접수와 사용자 명령 전체에 동일한 권한 계약을 적용하는 작업 및 Windows 검증이 남았다. |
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
| AR-C01 | 모든 배포 파일의 계보 | FAIL | L·V 334개 경로의 정확한 Git 사본을 확인했다. 그림·행동음 267개는 상위 원본 기록 미확인이다. 최종 배포물 전체 계보와 권리 증빙이 없어 packEligibility=false다. |
| AR-C02 | 선정 TTF와 동반 고지 | PASS | V 지정 커밋의 TTF 원본 10,415,420바이트와 루트 OFL 4,301바이트, 내장 저작권·버전 및 동봉 고지를 대조했다. |
| AR-C03 | 폰트 변경의 별도 검토 | PASS | V 선택한 원본과 실행 TTF 해시 일치. 임의 변환이 없어 변경 심사 조건은 미발생이다. 새 변환에 대한 승인은 없다. |
| AR-C04 | 그림 입력의 실제 권리 | BLOCKED-HUMAN | V 초기 그림 원본·브러시·입력 이용 조건이 일부 없다. 원 제작자 자료와 권리 담당자의 판단이 필요하다. |
| AR-C05 | 음향 입력의 실제 권리 | BLOCKED-HUMAN | V·S 프로젝트 합성과 무샘플 표기 및 PCM 대조는 있다. 기존 행동음 등의 원 작업 자료와 직접 저작 증빙 확인이 남았다. |
| AR-C06 | 실제 런타임 의존성 고지 | FAIL | V·M macOS 앱에 별도 npm 실행 의존성 0개. 프레임워크 4개·동적 라이브러리 2개, Electron·Chromium 배포 고지와 Mantle·ReactiveObjC 원문을 대조했다. 최종 MSIX·DMG 대조는 남았다. |
| AR-C07 | ODbL 파생 자료 제공 | PASS | R·V 선정 노드·웨이와 경로 노드열, ODbL 전문을 해시로 고정했다. M에서 패키지 내 자료 URL 응답을 확인했다. |
| AR-C08 | 오프라인 출처 표시 | BLOCKED-HUMAN | M 고지 여덟 경로가 로컬에서 200을 반환했다. 최종 설치 제품의 망 차단 상태 가독성 확인이 필요하다. |
| AR-C09 | 허구 상태와 지리 제공의 구분 | PASS | R·M 배포용 추출물은 기하와 노드열만 포함한다. Electron은 내부 대응표를 거부하고 초기 경로 3개의 SVG만 반환했다. |
| AR-C10 | AI 제작 옵션의 개별 권리 | BLOCKED-HUMAN | V 생성 시트 사용 기록은 있다. 입력·출력·서비스별 적용 약관·표시 의무를 확인할 원 제작 이력이 부족하다. |
| AR-C11 | 표시명의 권리와 Store 수락 | BLOCKED-HUMAN | 표시명 유사 표장·지정상품 검토와 실제 판매처 이름 응답이 없다. 법률 검토와 판매자 계정이 필요하다. |
| AR-C12 | 검수 후 재출력의 판본 변경 | PASS | V 장부를 재산출해 고지·파일별 해시를 대조했다. 변경된 음원과 서체는 새 해시이며 권리·품질 승인 자동 승계가 없다. |
