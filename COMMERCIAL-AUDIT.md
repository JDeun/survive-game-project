# 'Til When? · 상용 출시 심사

2026-12-30 · 0.3.0 · WAR-KR-01 · macOS arm64 빌드 입력 `096590e`

**출시 보류.** [정식 인수 62건](docs/commercial-acceptance-20261230.md)에서 게임 13건을 추가로 통과했다. 자동 회귀 시험 결과는 별도로 집계했다. 양 OS를 요구하는 항목은 macOS에서 성공해도 FAIL을 유지했다. 기존 BLOCKED-HUMAN 27행과 연구 당시 승인 상태는 그대로다.

| 분야 | PASS | FAIL | BLOCKED-HUMAN |
|---|---:|---:|---:|
| 게임 | 16 | 2 | 0 |
| 데스크톱 | 0 | 10 | 14 |
| 사용성 | 0 | 0 | 8 |
| 권리와 자산 | 5 | 2 | 5 |
| 전체 | **21** | **14** | **27** |

## 코드와 실험

[재시험 보고서](docs/completion-playtest-20261230.md) · [전체 명령 출력](docs/evidence/completion-suites.txt) · [원시 측정](docs/evidence/suites.json)

- 20개 한국어 의도의 앱 결합 점수는 이전 표본 100/100, 규칙 동결 뒤 새 표본 94/100이다. 기존 표본은 개발 중 본 자료다. 새 표본에서 오프라인 규칙 93/100, Qwen 단독 27/100이다. 사람의 대화 품질과 복합 의도는 아직 평가하지 않았다.
- 차량 6종을 발견하고 운행할 수 있다. 이웃의 관측과 동의, 결식 사망, 약속, 다음 접수 시점의 재고 선점, 3분 공동 갈등과 수신기별 청취 이력을 구현했다. 무작위 18,000행동과 실제 56일 플레이 경로에서 보존·복기·재개를 대조했다.
- [432회 비교](docs/evidence/balance-completion.json)에서 기본 정책의 생존은 3일 0→32, 14일 42→35, 64일 0→27이었다. 분모는 각각 48이다. 64일 관리 시 44회 생존했다. 중간 비축의 하락과 장기 비축 우위가 남아 있다.

## 패키지와 복구

- `dist/mac-arm64/Til When.app`은 로컬 ad hoc 서명을 적용한 시험 앱이다. [검사 결과](docs/evidence/desktop.json)에서 main과 utility의 Electron 45.6.1·Node 24.23.0·arm64를 대조했다. Chromium 156.0.8078.129, SQLite 3.54.1이다. 공개 서명과 공증은 없다.
- [번들 장부](docs/evidence/mac-files.json)는 ASAR 안의 329개 파일과 앱의 파일·링크 761개를 기록했다. ASAR SHA-256은 `11f4da9c51d6b8d3ab948b790906b8f130dcf6fd552245e86b2634a2892b7bdf`다. 실행 npm 의존성 0개, 프레임워크 4개, 동적 라이브러리 2개를 대조했다. [Electron 선정 버전의 의존성](https://github.com/electron/electron/blob/v45.6.1/DEPS)에 고정된 [Mantle](https://github.com/Mantle/Mantle/blob/2a8e2123a3931038179ee06105c9e6ec336b12ea/LICENSE.md)과 [ReactiveObjC](https://github.com/ReactiveCocoa/ReactiveObjC/blob/74ab5baccc6f7202c8ac69a8d1e152c29dc1ea76/LICENSE.md) 고지를 [동봉 파일](licenses/NOTICE.txt)에 추가했다. Electron과 Chromium 배포 고지는 설치한 원문과 일치했다.
- [앱 중단 기록](docs/evidence/desktop-faults.json)에서 main·utility·renderer를 별도로 중단했다. [저장 시험](tests/recovery.test.mjs)에서는 기록과 ACK 사이 9개 지점 및 삭제 단계 4곳에 강제 종료를 주입했다. SQLite 스냅샷과 프로필·전역 로그, 기준 해시, 게시된 백업을 검증한다. 물리 전원 손실과 Windows의 이름 교체·동기화는 검증하지 않았다.
- [파일별 계보](assets-source/lineage.json)의 경로·Git 객체 334개를 해당 커밋의 실제 바이트와 대조했다. 원본·제작 이력이 불명확한 267개에는 미확인 표시를 남겼다. [자산 장부](AssetManifest.json)의 `packEligibility`는 false다.

## 남은 FAIL 14건

| 항목 | 다음 통과에 필요한 근거 |
|---|---|
| G08 | 51개 사건마다 원안의 적격·부적격 대상, 강도, 시작·종료, 복합 원인과 공개 범위 대조 |
| G15 | 기준 집을 포함한 비축 4종과 준비 용기 5형을 4계절에 적용한 실제 원천별 접근 경로. 현재 비축 3종과 공급 경합만 확인 |
| DRA01 | 동일 버전 Windows 11 x64 설치본의 main·utility·DB·fuse 자료 |
| DRA04·05 | 양 OS의 실제 창 상태 경합과 진행 중 공동 Job 정지·명시 재개 |
| DRA06 | 두 설치 앱에서 프로세스별 중단 후 재실행·반복 복구 제한 검증 |
| DRA08·09·10 | 양 OS의 로그·ACK·손상·게시 파일·용량·권한·동기화 실패 시험 |
| DRA11·12 | 양 OS 백업 교체·이전 세션 차단과 삭제 중단 뒤 잔존 사본 전수 대조 |
| DRA23 | 사용자와 NPC의 전체 명령을 같은 권한 검사로 통합하고 양 OS에서 재검증 |
| AR-C01·06 | 개별 제작 원천과 이용 허가 보완, 최종 MSIX 및 DMG의 파일·종속물·고지 대조 |

## 외부 검증과 필요한 조치

1. GitHub에서 `gh auth login` 뒤 `gh auth status`로 확인한다. Claude는 `claude auth login` 후 `claude auth status`를 확인한다. 다른 모델 계열의 독립 검토자가 `d69a5ae..HEAD` 변경과 인수 근거를 검토해야 한다. 이번 작업은 로컬에만 커밋했다.
2. **DRA02·03·07·13–22·24**에 Windows 11 x64 실기기와 같은 identity의 서명 MSIX 두 버전이 필요하다. 설치·업데이트·Repair·Reset·제거·재설치와 AppData 가상화를 확인한다. Mac 키체인에는 개인 키가 있는 Developer ID Application 인증서와 공증 자격을 준비한다. 서명·공증·티켓 부착 후 오프라인 첫 실행, 호환·비호환 앱 교체를 확인한다. 양 OS에서 종료·잠금·절전·DB 설정·망 차단·성능과 장치 내구성 시험을 기록한다.
3. **U01–08**에 실제 한국어 사용자와 보조 기술 사용자의 과제·오해·피로·재방문 기록이 필요하다. 양 OS의 한글 IME, Narrator·VoiceOver, 다른 DPI의 실제 화면, 무음·확대, 놓친 방송과 손실 원인 이해를 관찰한다. 자동 검사에서 미확정인 여섯 화면의 색 대비도 검토한다.
4. **AR-C04·05·08·10·11**에 원 제작자의 그림·음향·AI 입력/출력 및 당시 약관, 배포권 증빙과 법률 검토가 필요하다. 최종 설치본의 오프라인 고지 가독성, 표시명·유사 상표와 Store 이름 수락을 확인한다.
