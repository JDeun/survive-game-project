# 'Til When? 자산 원본과 재생성

[AssetManifest.json](../AssetManifest.json)은 실행 파일과 오디오 마스터의 경로, 바이트, SHA-256과 제작 근거를 담는다. [파일별 계보 장부](lineage.json)의 Git 객체와 커밋은 일치하는 저장소 사본을 지목한다.

기존 계보 미확인 267개 중 266개가 현재 [재생성 코드](rebuild.py)의 출력이다. 장소 14개는 `51428b9`에 기록된 프로젝트 SVG 원본을 재사용하며, ART-B 격자와 팔레트로 래스터화한다. 초상·아이템·차량·아이콘·종료 화면을 코드로 그린다. 변형과 확대본은 기본 이미지에서 만들고, 행동음 4개는 샘플 없이 합성한다. 나머지 1개는 [U151 ImageGen 비교 이미지의 제작 기록](../experiments/u151-review/assets-generation.json)과 원 입력 이미지 및 양쪽 SHA-256을 확인한 기존 편집본이다. ImageGen 모델의 정확한 판본은 제작 당시 공개되지 않았다. 상업적 사용과 배포 승인 전까지 `packEligibility=false`를 유지한다.

실행 파일을 바꾸면 장부를 갱신하고 해당 변경을 로컬 Git에 기록한 다음 전체 이력이 있는 체크아웃에서 `node assets-source/lineage.mjs`를 실행한다. `npm run verify`는 기록한 경로·SHA-256·Git 객체·부모 경로·관련 생성 코드가 현재 파일과 일치하는지 확인한다. 새 이력으로 상업적 허가를 추정하지 않는다.

## 재생성

저장소 루트에서 실행한다. 이 작업에 사용한 버전은 Python 3.13.13, NumPy 2.4.4, Pillow 12.3.0, Node.js 24.23.0이다. 플레이와 Node 검사에는 파이썬이 필요 없다.

```sh
python3 -B assets-source/ambience.py
python3 -B assets-source/music.py
python3 -B assets-source/rebuild.py
python3 -B assets-source/rebuild.py --verify
node scripts/icon.mjs
node assets-source/manifest.mjs
npm test
```

환경음은 기존 검증 입력과 대조한다. 그림은 저장소의 벡터 원본과 생성 코드에서 다시 그린다. `--verify`는 재실행한 266개 파일의 바이트와 ImageGen 입력·출력 해시, 초상의 피부색 단계와 강건 대비를 검사한다. 의도한 변경일 때만 장부도 갱신한다. 플랫폼의 부동소수점 연산과 PNG 인코더가 달라지면 해시가 다를 수 있다. 마스터와 생성기는 게임 서버의 허용 목록에 없다.

## 오디오

[음악](music.py)은 외부 샘플·녹음·프리셋 없이 만든 4음 동기와 그 변주다. 약간씩 조율이 다른 현과 배음을 합성해 부드럽게 감쇠하는 타건음, 낮고 긴 현악 음색을 만들었다. 각 구간은 72 BPM, 4/4, 16마디다. 음표와 초기 반사음의 꼬리를 다음 반복 시작점에 합산했다. 루프 구간은 프레임 0부터 끝 프레임 미포함이다.

| 역할 | 길이 | 프레임 | 합성본 RMS / 샘플 피크(dBFS) |
|---|---:|---:|---:|
| 중립 N | 53⅓초 | 2,560,000 | −24.73 / −11.37 |
| 긴장 T | 53⅓초 | 2,560,000 | −23.53 / −10.44 |
| 회복 R | 53⅓초 | 2,560,000 | −24.73 / −10.57 |
| 실내·실외 각각 | 30초 | 1,440,000 | 기존 스테이징 C와 대조 |
| 호우 | 8초 | 384,000 | 기존 스테이징 C와 대조 |
| 돌풍 | 4.5초 | 216,000 | 단발 효과음 |

[환경음](ambience.py)은 작업 공간의 스테이징 C 합성 코드에서 환경음 네 역할만 정리했다. 원래 시드와 FFT 필터, 실내·실외 게인, 물방울 합성을 유지했다. 돌풍의 대역 필터는 NumPy로 계산한다. 반복음 세 개는 16비트 렌더를 기존 WAV와 대조한다. 돌풍은 8.3 dB 낮춰 마스터와 실행 파일을 함께 갱신한다. 기존 두 마스터와 아래 SHA-256이 일치했다.

- 실내 `576db750b844580b6983a1aa6f30ca7362471ee1c45116e97a3805d64faf25ec`
- 실외 `b94138749091de1d70fdd1e2ce370040c3b9321c055a3f61d3785b6e65b530db`

[마스터](audio)와 [런타임](../prototype/assets/audio)은 각각 48 kHz 스테레오 PCM24와 PCM16 WAV다. 기존 UI·행동 효과음은 모노 PCM16으로 유지했다. 음악은 Web Audio로 소리 동의 후 필요한 구간만 디코딩한다. 구간 사이 1.5초 전환을 사용하고, 음소거와 사망 시 디코딩 중인 요청도 무효화한다. 긴장 구간은 1.2 dB 높였다. [17개 실측값](../docs/evidence/audio.json)을 기록했다. 반복 청취 검수는 남았다.

## 도트 그림

[artwork.py](artwork.py)는 기존 128×128 초상화 9장에 최근접 이웃 보간을 적용한다. 256×144 장소 그림 13장에는 구도별 벽과 바닥 좌표를 지정해 손상, 젖은 표면과 수색 흔적을 표시한다. 정전과 세 계절의 빛은 팔레트를 조절한다. 가을 낮에는 기본 그림을 쓴다. 64색 상한을 지키며 기존 스테이징의 밤·해 질 녘·호우 파일은 그대로 유지했다. 모든 조합을 그리지는 않는다.

## 선정 지리 자료

[선정 OSM 데이터](../docs/research-data/selected-region-osm-source-evidence-2026-12-08.json)와 [경로 대응표](../docs/research-data/selected-region-source-and-fictional-bindings-2026-12-08.json)의 지리 자료는 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다. 원천 식별자와 변경 방법은 각 파일의 `publication`과 [원천 장부](../docs/research-data/selected-region-osm-source-evidence-2026-12-08.json.manifest.json)에 있다. **이동 → 알고 있는 길의 원자료 보기**에서 가상 배정을 제외한 두 파생 데이터 파일을 내려받는다.

2026-12-08 선정본의 노드 344개와 웨이 68개 중 플레이어가 아는 경로의 노드열과 해당 건물 윤곽만 [지도 모듈](../prototype/map.mjs)에서 그린다. 경도에는 선정 범위 중심 위도의 코사인을 적용한다. 건물 9개에 배정한 13개 역할, 가상 접근로, 건물 내부 연결 4개, 분 단위 이동 시간과 현재 통행 상태는 게임 설정이다. 도로와 건물 사이에 추정 출입구를 그리지 않는다. 새 공식 XML과 선정 개체의 대조 결과는 [독립 검사](../docs/evidence/osm.json)에 있다. 전체 지역 데이터나 현장 통행 안내는 제공하지 않는다. [B01 기록](../docs/307-b01-official-source-public-route-update-2026-12-15.md)의 배포 검토가 남아 있다.
