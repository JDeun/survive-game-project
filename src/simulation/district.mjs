// WAR-KR-01. Fictional roles and authored walking times from finalAuthoringBindings.
// No real coordinates, building footprints or live service data.
export const DAY = 1440;
export const DEADLINE = 56 * DAY;
export const clock = t => (1080 + t) % DAY;
export const day = t => Math.floor(t / DAY) + 1;
export const seasons = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export const reserves = {
  3: { water: 12, food: 6 }, 14: { water: 56, food: 28 }, 64: { water: 256, food: 128 },
};

export const places = {
  HP: ['우리 집', '수도꼭지를 끝까지 돌렸다. 배관 속에서 바람 소리만 났다.'],
  G: ['지원 회관', '벽에 붙은 명단은 어제보다 길다. 한 줄씩 지우고 다시 적은 자국이 있다.'],
  C: ['골목 상점', '가격표가 있던 자리에 종이 한 장이 붙었다. 물 한 병에 건조식 한 팩.'],
  R: ['임시 대피소', '체육관 바닥에 테이프로 네모를 그어 놓았다. 한 사람이 누울 만큼씩.'],
  W: ['보관 창고', '문은 관리인이 올 때만 열린다. 여기서 물건을 받을 수는 없다.'],
  H1: ['은행나무집', '현관 앞에 젖은 신발 두 켤레가 가지런히 놓여 있다.'],
  H2: ['금이 간 연립', '창틀 사이로 접은 신문지가 비어져 나온다. 전기는 끊긴 지 오래다.'],
  H3: ['반지하 주택', '물이 찼던 높이까지 벽지 색이 다르다.'],
  H4: ['빈 상가 위층', '계단에 유리 조각이 남았다. 아무도 밟지 않은 쪽으로 발을 옮긴다.'],
  Z1: ['안쪽 가구', '낮은 담 너머로 수저 부딪히는 소리가 잠깐 들린다.'],
  Z2: ['연립 뒷동', '복도에 초를 켠 흔적이 있다. 검게 굳은 심지가 남았다.'],
  Z3: ['지하 셋방', '밖으로 내놓은 이불에서는 아직 물이 떨어진다.'],
  Z4: ['옥탑방', '바람이 불 때마다 물통에 묶인 끈이 난간을 친다.'],
};

export const routes = [
  ['HP', 'G', 16, 2], ['H1', 'G', 20, 3], ['H2', 'C', 29, 5], ['H3', 'R', 24, 4],
  ['H4', 'G', 22, 6], ['G', 'C', 14, 3], ['G', 'R', 9, 2], ['C', 'W', 9, 4],
  ['Z1', 'H1', 1, 1], ['Z2', 'H2', 1, 2], ['Z3', 'H3', 1, 3], ['Z4', 'H4', 1, 4],
].map(([a, b, minutes, risk]) => ({ id: a + '-' + b, a, b, minutes, risk }));

export const items = {
  water: { name: '생수', g: 550, p: 10, note: '500 mL · 수분 +30' },
  food: { name: '건조식', g: 300, p: 10, note: '한 끼 · 영양 +28' },
  aid: { name: '처치품', g: 300, p: 15, note: '부상 단계별로 소모' },
  cell: { name: '새 전지', g: 48, p: 5, note: '조명 120분 또는 수신 60분' },
  blanket: { name: '담요', g: 600, p: 20, note: '실내 설치 · 한기 완화' },
  dressing: { name: '드레싱', g: 60, note: '일부 부상 안정화에 사용' },
  scissors: { name: '가위', g: 85, note: '일부 부상 안정화 시간 단축' },
  coat: { name: '겉옷', g: 420, note: '착용 시 추위 완화' },
  radio: { name: '라디오', g: 250, note: '공식 · 지역 · 주민 방송' },
  light: { name: '손전등', g: 200, note: '어두운 곳 수색 · 야간 이동' },
  flask: { name: '물통', g: 120, note: '1 L · 옮겨 담은 물은 교환 불가' },
  daypack: { name: '소형 배낭', g: 650, note: '기본 장비 · 총 휴대 한도 10 kg' },
  'canned-food': { name: '통조림', g: 400, nutrition: 28 },
  'foldable-water-container': { name: '접이식 물통', g: 160, note: '2 L · 비워야 내려놓을 수 있음' },
  'duffle-bag': { name: '여행 가방', g: 800, trade: true },
  'paper-record': { name: '종이 수첩', g: 60, note: '가게 뒤편의 길에 관한 메모' },
  produce: { name: '채소', g: 250, nutrition: 10 },
  'cooked-food': { name: '조리식', g: 350, nutrition: 24 },
  pouch: { name: '지퍼 파우치', g: 90, trade: true },
  snack: { name: '간식', g: 100, nutrition: 8 },
  'hiking-backpack': { name: '등산 배낭', g: 1100, trade: true },
  'winter-parka': { name: '방한 외투', g: 950, note: '겉옷 대신 착용 · 한기 추가 완화' },
  'refrigerated-food': { name: '냉장 식품', g: 300, nutrition: 18 },
};
export const capacity = 10000;
export const weight = s => (s.region?(s.start.prep.empty750*100+s.region.bottle-30*s.bag.water):0) + s.flask + s.foldedWater + Object.entries(s.bag).reduce((m, [k, n]) => m + items[k].g * n, 0);
export const defaultPrep = { water: 2, food: 2, aid: 2, cell: 2, blanket: 1 };
export const price = prep => Object.hasOwn(prep,'full500')?2*(prep.full500+prep.empty750):Object.entries(prep).reduce((p, [k, n]) => p + items[k].p * n, 0);

export function random(state, limit) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return Math.floor(state.rng / 4294967296 * limit);
}

export const bagLimits = { 'duffle-bag': 6, 'hiking-backpack': 8, pouch: 2 };

export const profiles={
  'reference.HP':['기준 집',0,0,12,6,0,0,0,0],
  'reserve.low':['소량',1,2,4,4,2,1,1,1],
  'reserve.medium':['중간',10,5,6,20,8,4,3,2],
  'reserve.long':['장기',50,20,16,96,32,16,12,8],
};
