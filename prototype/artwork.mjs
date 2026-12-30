function artworkMap(folder, descriptions, filename = id => id.replace('.', '_')) {
  return Object.fromEntries(Object.entries(descriptions).map(([id, alt]) =>
    [id, { src: `./assets/${folder}/${filename(id)}.png`, alt }]));
}

export const artwork = artworkMap('places', {
  HP: '그릇이 쌓인 싱크대 옆에 빈 페트병이 놓여 있다.',
  G: '빈 의자 너머로 종이가 빼곡히 붙은 회관 게시판이 보인다.',
  C: '텅 빈 진열대 한쪽에 물 한 병과 건조식 한 팩이 남아 있다.',
  R: '체육관 마룻바닥에 테이프로 구역을 나누고 침구를 깔아 놓았다.',
  W: '내려진 철제 셔터 양쪽 손잡이를 사슬과 자물쇠로 잠갔다.',
  H1: '은행잎이 떨어진 현관 앞에 젖은 운동화 두 켤레가 놓여 있다.',
  H2: '금이 간 벽 사이 창틀에 접은 신문지가 끼어 있고 전구는 꺼져 있다.',
  H3: '지면과 맞닿은 창 아래로 벽지가 물에 잠겼던 높이까지 검게 변했다.',
  H4: '깨진 창에서 빛이 들어와 계단에 흩어진 유리 조각에 반사된다.',
  Z1: '노을빛이 비친 골목 담장 아래에 밥그릇과 수저가 놓여 있다.',
  Z2: '어두운 복도 창턱에 짧은 초가 남아 있고 촛농이 길게 흘러내렸다.',
  Z3: '지하 창문 앞에 널어 둔 이불에서 물방울이 떨어진다.',
  Z4: '옥상 물탱크에서 난간까지 굵은 줄이 늘어져 있다.',
  title: '노을이 진 서울 주택가 골목 위로 전선이 얽혀 있고 멀리 아파트가 보인다.',
});

const scenes = {
  night: '밤', dusk: '해 질 녘', rain: '호우', wet: '젖은 바닥', damaged: '갈라진 벽과 잔해',
  'power-out': '정전', traces: '수색 뒤 흩어진 종이', spring: '봄빛', summer: '여름빛', winter: '겨울빛',
};
export const placeVariants = artworkMap('places-variants', Object.fromEntries(
  Object.entries(artwork).filter(([id]) => id !== 'title').flatMap(([id, { alt }]) =>
    Object.entries(scenes).map(([variant, label]) => [id + '-' + variant, label + ' · ' + alt]))));

export function placeImage(id, minute, raining, { inside, notices = [], searched, start } = {}) {
  const active = key => notices.some(e => e.id === key && (!e.target || e.target === id));
  if (active('PHY.structural_damage') || active('PHY.fire')) return placeVariants[id + '-damaged'];
  if (active('PHY.inundation') || (inside && raining)) return placeVariants[id + '-wet'];
  if (active('SVC.power_interruption')) return placeVariants[id + '-power-out'];
  if (raining) return placeVariants[id + '-rain'];
  if (minute < 360 || minute >= 1140) return placeVariants[id + '-night'];
  if (minute < 420 || minute >= 1080) return placeVariants[id + '-dusk'];
  if (searched) return placeVariants[id + '-traces'];
  return placeVariants[id + '-' + start?.season] ?? artwork[id];
}

export const markerArtwork = artworkMap('markers', {
  residential: '주거 시설', commercial: '상업 시설', public: '공공 시설', support: '지원 시설', transport: '운송 시설',
}, id => 'marker-' + id);

export const facility = {
  HP: 'residential', G: 'public', C: 'commercial', R: 'support', W: 'transport',
  H1: 'residential', H2: 'residential', H3: 'residential', H4: 'residential',
  Z1: 'residential', Z2: 'residential', Z3: 'residential', Z4: 'residential',
};

// Staging B numbers glyphs in this order. Each is paired with visible UI text.
export const glyphArtwork = Object.fromEntries([
  'move', 'search', 'sleep', 'eat', 'drink', 'talk', 'trade', 'bag', 'repair', 'wait', 'hide',
  'health', 'hunger', 'thirst', 'fatigue', 'cold', 'injury', 'illness', 'morale', 'danger', 'unknown',
  'home', 'shop', 'public', 'transport', 'support', 'hazard', 'blocked', 'route', 'fog', 'save',
].map((id, i) => [id, { src: `./assets/glyphs/glyph-${String(i + 1).padStart(2, '0')}-${id}.png`, alt: '' }]));

export const vehicleArtwork = artworkMap('vehicles', {
  bus: '회색 버스', 'relief-truck': '흰색 구호 물자 트럭', car: '회색 승용차',
  bicycle: '검은 자전거', motorcycle: '짐칸이 달린 오토바이', cart: '상자를 실은 짐수레',
});

export const incidentVehicles = {
  'PHY.passage_blocked': 'car', 'SOC.departure': 'bicycle', 'SOC.arrival': 'motorcycle',
  'PHY.vehicle_damage': 'bus', 'SVC.transport_interruption': 'cart',
  'REC.aid_arrival': 'relief-truck', 'REC.support_cancellation': 'relief-truck',
};

export const endingArtwork = artworkMap('endings', {
  DEAD: '어두운 방에 빈 요와 접힌 이불만 남았다.',
  ABANDONED: '해 질 녘 골목에 배낭 하나가 놓여 있다.',
  SURVIVED: '아침 햇살이 부엌 창문을 지나 식탁에 비친다.',
  SURVIVED_IN_TRANSIT: '해 뜰 무렵 젖은 길 위로 버스 한 대가 멀어진다.',
}, id => 'ending-' + id.toLowerCase().replaceAll('_', '-'));

export const portraitArtwork = artworkMap('people', {
  P: '짧은 검은 머리에 갈색 옷을 입은 주인공',
  'anon-1': '짧은 머리의 인물 윤곽', 'anon-2': '단발머리의 인물 윤곽', 'anon-3': '후드를 쓴 인물 윤곽',
});

const portraitIds = ['P', 'N01', 'N02', 'N03', 'N04', 'N05', 'N06', 'N07', 'N08'];
export const scaledPortraits = Object.fromEntries([256, 384].map(size =>
  [size, Object.fromEntries(portraitIds.map(id => [id, { src: `./assets/people-${size}/${id}.png` }]))]));

// Describe visible features so a portrait never gives away an unmet neighbor's name.
export const peopleArtwork = artworkMap('people', {
  N01: '남색 패딩을 목까지 잠근 이웃',
  N02: '단발머리에 짙은 회색 목도리를 두른 이웃',
  N03: '네모난 안경을 쓰고 갈색 재킷을 입은 이웃',
  N04: '머리를 뒤로 묶고 자주색 카디건을 입은 이웃',
  N05: '희끗한 곱슬머리에 갈색 외투를 입은 이웃',
  N06: '긴 머리를 늘어뜨리고 베이지색 후드 점퍼를 입은 이웃',
  N07: '짧은 곱슬머리에 청록색 스웨터를 입은 이웃',
  N08: '검은 야구 모자를 쓰고 검은 점퍼를 입은 이웃',
  N09: '주황색 카디건을 입고 양손으로 그릇을 든 이웃',
  'B1.1': '헝클어진 검은 머리에 회색 후드티를 입은 이웃',
  'B1.2': '머리를 낮게 묶고 겨자색 스웨터를 입은 이웃',
  'B1.3': '턱수염을 짧게 기르고 청재킷을 입은 이웃',
  'B1.4': '턱까지 오는 단발머리에 올리브색 코트를 입은 이웃',
  'B2.1': '이마가 넓고 갈색 패딩 조끼를 입은 이웃',
  'B2.2': '어깨까지 오는 웨이브 머리에 자주색 재킷을 입은 이웃',
  'B2.3': '둥근 안경을 쓰고 검은 목폴라를 입은 이웃',
  'B2.4': '머리를 올려 묶고 크림색 스웨터를 입은 이웃',
  'B3.1': '짧게 깎은 흰머리에 남색 점퍼를 입은 이웃',
  'B3.2': '긴 검은 머리를 한쪽 어깨로 넘기고 보라색 코트를 입은 이웃',
  'B3.3': '짙은 눈썹에 황갈색 재킷을 입은 이웃',
  'B3.4': '앞머리를 내린 단발에 짙은 녹색 스웨터를 입은 이웃',
  'B4.1': '짧은 갈색 머리에 어두운 후드 점퍼를 입은 이웃',
  'B4.2': '긴 곱슬머리에 적갈색 코트를 입은 이웃',
  'B4.3': '짧은 단발머리에 연한 하늘색 후드티를 입은 이웃',
  'B4.4': '콧수염을 기르고 짙은 자주색 패딩을 입은 이웃',
});

export const itemArtwork = artworkMap('items', {
  water: '파란 뚜껑이 달린 생수병',
  food: '갈색 봉투에 든 건조식',
  aid: '흰 십자 표시가 있는 붉은 처치품 가방',
  cell: '노란색 원통형 전지',
  blanket: '겹겹이 접은 회색 담요',
  dressing: '흰 포장지에 싸인 드레싱',
  scissors: '검은 손잡이가 달린 가위',
  coat: '주머니가 달린 긴 겨울 겉옷',
  radio: '안테나를 뽑은 휴대용 라디오',
  light: '검은 손전등',
  flask: '뚜껑에 고리가 달린 녹색 물통',
  gloves: '붉은 작업장갑 한 켤레',
  mat: '둘둘 말아 묶은 단열 매트',
  daypack: '작은 회색 배낭',
  'canned-food': '금속 통조림',
  'foldable-water-container': '접이식 물통',
  'duffle-bag': '손잡이가 달린 남색 여행 가방',
  'paper-record': '종이 수첩과 연필',
  produce: '양배추와 당근',
  'cooked-food': '김이 나는 한 끼 식사',
  pouch: '지퍼가 달린 노란 파우치',
  snack: '포장을 뜯은 간식',
  'hiking-backpack': '붉은 등산 배낭',
  'winter-parka': '털이 달린 초록색 방한 외투',
  'refrigerated-food': '반찬통과 우유 팩',
});
