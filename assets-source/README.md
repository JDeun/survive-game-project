# 'Til When? 자산 원본과 재생성

[AssetManifest.json](../AssetManifest.json)에 실행 파일 311개와 오디오 마스터 7개의 경로, 크기, SHA-256과 제작 근거를 담았다. [파일별 계보](lineage.json)는 파일 바이트의 Git 객체와 해당 사본을 기록한 커밋을 구분한다. 커밋 전에는 `--working-tree`로 작성하고 미기록 사본은 `commit: null`로 표시한다. 파일이 이력에 들어간 뒤 전체 이력이 있는 체크아웃에서 `node assets-source/lineage.mjs`로 다시 생성하고 `node scripts/verify.mjs --committed`로 확인한다. 상용 인수는 비어 있는 커밋을 허용하지 않는다.

[재생성 코드](rebuild.py)는 [출력 목록](rebuild-record.json)과 프로젝트 소스로 PNG 245장과 행동음 4개를 만든다. 장소 14장의 구도는 `51428b9`에서 온 프로젝트 벡터를 사용한다. [참고 그림 제작 기록](../experiments/u151-review/assets-generation.json)은 저장소에만 보관한다. 해당 PNG는 실행 목록과 서버 및 일반 패키지에서 제외했다. 권리 검토가 남아 `packEligibility=false`다.

## 재생성

저장소 루트에서 실행한다. 이 작업에 사용한 버전은 Python 3.13.13, NumPy 2.4.4, Pillow 12.3.0, Node.js 24.23.0이다. 플레이와 Node 검사에는 파이썬이 필요 없다.

```sh
python3 -B assets-source/ambience.py
python3 -B assets-source/music.py
python3 -B assets-source/rebuild.py
python3 -B assets-source/rebuild.py --verify
node scripts/icon.mjs
node assets-source/manifest.mjs
node assets-source/lineage.mjs --working-tree
node tests/access.mjs --record-art
npm run verify
npm test
```

`--verify`는 출력 249개를 다시 만들어 파일 바이트와 제작 기록을 대조한다. 네이티브 원본에 대해 크기와 2×2 복제 여부를 검사한다. 개별 초상은 128px 얼굴 영역(x 26–101, y 20–97)에 V07의 RGB 선별식을 적용하고 피부 6단계 및 p1–p99 대비 5 대 1 이상을 확인한다. PNG 인코더와 부동소수점 환경에 따라 바이트가 달라질 수 있다.

그림이나 화면을 의도적으로 변경한 뒤에만 `--record-art`로 Chromium 화면을 새로 찍는다. [검사기](../scripts/art-evidence.mjs)는 화면 PNG, 모든 게임 PNG와 화면 소스·서체의 SHA-256을 대조한다. 촬영 때 수신한 파일의 해시와 렌더링 크기도 기록한다. `npm run verify`는 기존 증거를 덮어쓰지 않는다. 해시 일치로 화풍과 권리 승인을 판정하지 않는다.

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

초상은 128×128에서 그린 뒤 P와 N01–N08만 최근접 이웃 방식으로 256·384판을 출력한다. 물품과 시설 표식은 64×64, 글리프는 32×32, 차량은 128×64로 그린다. [artwork.py](artwork.py)의 구도별 벽과 바닥 좌표를 활용해 256×144 장소 그림 13곳에 각각 10가지 변형을 만든다. 생존 엔딩은 아침 창과 식탁, 식기, 수첩을 별도로 그린다. 참고 원화에 비해 얼굴과 실내의 묘사가 단순해 ART-B 화풍은 미달이다.

## 선정 지리 자료

[선정 OSM 데이터](../docs/research-data/selected-region-osm-source-evidence-2026-12-08.json)와 [경로 대응표](../docs/research-data/selected-region-source-and-fictional-bindings-2026-12-08.json)의 지리 자료는 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다. 원천 식별자와 변경 방법은 각 파일의 `publication`과 [원천 장부](../docs/research-data/selected-region-osm-source-evidence-2026-12-08.json.manifest.json)에 있다. **이동 → 알고 있는 길의 원자료 보기**에서 가상 배정을 제외한 두 파생 데이터 파일을 내려받는다.

2026-12-08 선정본의 노드 344개와 웨이 68개 중 플레이어가 아는 경로의 노드열과 해당 건물 윤곽만 [지도 모듈](../prototype/map.mjs)에서 그린다. 경도에는 선정 범위 중심 위도의 코사인을 적용한다. 건물 9개에 배정한 13개 역할, 가상 접근로, 건물 내부 연결 4개, 분 단위 이동 시간과 현재 통행 상태는 게임 설정이다. 도로와 건물 사이에 추정 출입구를 그리지 않는다. 새 공식 XML과 선정 개체의 대조 결과는 [독립 검사](../docs/evidence/osm.json)에 있다. 전체 지역 데이터나 현장 통행 안내는 제공하지 않는다. [B01 기록](../docs/307-b01-official-source-public-route-update-2026-12-15.md)의 배포 검토가 남아 있다.
