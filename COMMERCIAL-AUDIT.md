# 'Til When? · 상용 출시 심사

2026-12-30 · 0.3.0 · WAR-KR-01 · 패키지 입력 `86ad9f6`

**출시 보류.** [정식 인수 62건](docs/commercial-acceptance-20261230.md)에서 게임 2건을 통과로 갱신했다. 데스크톱 9건과 권리 2건은 실행할 수 있는 기술 검증을 마치고 외부 확인으로 넘겼다.

| 분야 | PASS | FAIL | BLOCKED-HUMAN |
|---|---:|---:|---:|
| 게임 | 18 | 0 | 0 |
| 데스크톱 | 0 | 1 | 23 |
| 사용성 | 0 | 0 | 8 |
| 권리와 자산 | 5 | 0 | 7 |
| 전체 | **23** | **1** | **38** |

## 실행 근거

- 첫 지역 사건 51개와 준비 조합 80개, 실제 물자 접근 경로와 저장 재생을 검사했다. 사용자와 NPC의 명령 검증과 배급 인계 권한을 공유한다. [최종 보고서](docs/completion-acceptance-20261230.md) · [회귀 출력](docs/evidence/release-final.log)
- macOS DMG 복사본에서 Electron 45.6.1과 Node 24.23.0 utilityProcess를 확인했다. 강제 종료, 실제 창 입력, 디스크 용량·권한·동기화·이름 교체 오류, 손상·백업·삭제 등 38가지 패키지 시나리오를 기록했다. Windows ZIP은 x64 빌드와 압축 해제 후 파일·고지·fuses를 대조했다. [패키지·고지](docs/evidence/packages.json) · [장애 시험](docs/evidence/packaged.json)
- 계보 미확인 267개 중 266개는 프로젝트 소스로 다시 만들고 바이트를 재대조했다. 기존 ImageGen 편집본 1개는 제작 기록과 실제 입력·출력 해시를 연결했다. 실행 파일·마스터 337개를 [계보 장부](assets-source/lineage.json)에 기록했다. 권리 검토가 남아 `packEligibility=false`다.

## 남은 구현 결함

**DRA04.** macOS 설치 사본에서 실제 창과 입력에 의해 다음 공개 명령이 정지되는 것을 확인했다. 긴 명령 내부의 분 경계에서 NPC P0를 열기 전에 native pause를 반영하려면, 진행 중 작업을 저장하고 재개할 수 있는 실행 구조가 필요하다.

## 외부 검증과 필요한 조치

1. GitHub 게시 단계에서 `gh auth login`과 `gh auth status`가 필요하다. Claude는 로그아웃 상태다. `claude auth login`과 `claude auth status` 이후 다른 모델 계열의 독립 검토자에게 변경과 실행 증거를 검토받는다. 이번 작업은 로컬 커밋으로 끝냈다.
2. **DRA01–03·05–15·18–24 및 AR-C06.** Windows 11 x64 실기기와 같은 identity로 서명한 MSIX 두 판본을 준비한다. 설치·업데이트·Repair·Reset·제거·재설치와 AppData 가상화, 패키지 파일·고지·fuses, SQLite와 NTFS, 창·잠금·종료·절전, 프로세스별 복구와 권한 거절을 기록한다. 실제 오프라인 실행, 기기 성능, 보조 기술 및 전원 차단의 진술 범위를 확인한다.
3. **DRA02·03·16–22·24 및 AR-C08.** Mac 키체인에 개인 키와 Developer ID Application 인증서를 준비한다. notarization, ticket 부착과 Gatekeeper 검증 뒤 오프라인 첫 실행, 호환·비호환 앱 교체를 시험한다. 두 OS에서 실제 IME·화면 낭독·서로 다른 물리 DPI·절전·로그오프·망 차단·장치 캐시 내구성을 확인한다.
4. **U01–08.** 실제 한국어 사용자와 보조 기술 사용자에게 준비·휴식·방송·손실 이해 과제를 관찰한다. Narrator와 VoiceOver, 한글 IME, 무음·확대·고대비, 긴 회차 피로와 재방문을 기록한다.
5. **AR-C01·04·05·06·08·10·11.** 제작 입력과 배포 약관, ImageGen 편집본, 원본 음원·그림 및 Electron에 들어 있는 Windows 구성요소의 재배포 고지를 권리 담당자가 검토한다. 최종 망 차단 제품에서 고지를 읽고, 표시명·유사 상표와 Store 이름 수락을 확인한다.
