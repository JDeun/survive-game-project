import {blocked,restrictions,transition} from './selected.mjs';
import { slots, recipes } from './slots.mjs';
import { DAY, day, places, random } from './district.mjs';

// Keys match WORLD-EVENT-CATALOGUE. Context reports never cause physical damage.
// Each row has a player-facing observation and a response type.
export const catalogue = {
  'CON.air_conflict_context': ['비행기 소리', '방송에서는 먼 곳의 공습을 전했다. 창문에는 아직 테이프가 붙어 있다.', 'record'],
  'CON.shelling_context': ['창이 울린 밤', '포격 소식이 짧게 흘렀다. 어느 동네인지는 끝내 말하지 않았다.', 'record'],
  'CON.ground_force_context': ['끊어진 문장', '지상군이 보였다는 제보가 있다. 두 번째 제보의 지명은 달랐다.', 'record'],
  'CON.nuclear_context': ['확인되지 않은 경보', '핵 관련 경보라는 말이 돈다. 원문을 본 사람은 없었다.', 'record'],
  'CON.biological_context': ['떠도는 전단', '생물학적 위기라는 문구 옆에 발행처가 비어 있다.', 'record'],
  'CON.chemical_context': ['출처 없는 안내', '화학 사고에 관한 소문이다. 방송에서는 아직 확인할 수 없다고 했다.', 'record'],
  'CON.emp_context': ['꺼진 기기들', '통신 장애를 전자기 펄스 탓으로 돌리는 사람이 있다. 근거는 듣지 못했다.', 'record'],
  'ENV.heavy_rain': ['호우', '물받이 통이 넘친다. 오늘은 걷는 시간이 길어진다.', 'shelter'],
  'ENV.snow': ['폭설', '발자국이 금세 묻힌다. 길은 미끄럽고 기온이 내려간다.', 'shelter'],
  'ENV.heat': ['폭염', '벽이 저녁까지 뜨겁다. 평소보다 물이 더 든다.', 'drink'],
  'ENV.cold': ['한파', '유리창 안쪽에 얼음이 잡혔다. 겉옷이나 담요가 필요하다.', 'shelter'],
  'ENV.strong_wind': ['강풍', '빨랫대 하나가 아래로 떨어졌다. 바람이 길을 막는다.', 'shelter'],
  'ENV.dry_period': ['건조한 날', '입술이 자꾸 갈라진다. 남은 물을 다시 센다.', 'drink'],
  'ENV.earthquake_context': ['먼 곳의 진동', '지진 보도가 나왔다. 이 동네의 피해는 확인되지 않았다.', 'record'],
  'PHY.fire': ['계단의 연기', '복도 아래에서 연기가 올라온다. 출입이 중단됐다.', 'fire'],
  'PHY.inundation': ['무릎까지 찬 물', '입구가 잠겼다. 당분간 안으로 들어갈 수 없다.', 'close'],
  'PHY.structural_damage': ['기울어진 문틀', '문 위에 금지 표지가 붙었다. 건물 사용이 중단됐다.', 'close'],
  'PHY.passage_blocked': ['막힌 진입로', '바리케이드 앞에 승용차가 멈춰 섰다. 이곳으로 들어가는 길이 막혔다.', 'block'],
  'PHY.vehicle_damage': ['멈춘 버스', '차축이 내려앉은 버스가 차선을 가로막았다. 걸어서 돌아가야 한다.', 'detour'],
  'PHY.stock_quality_loss': ['부풀어 오른 봉지', '배급 상자에서 젖은 건조식이 나왔다. 먹을 수 없는 몫을 덜어 냈다.', 'spoil'],
  'SVC.power_interruption': ['정전', '냉장고 소리가 멎었다. 손전등 없이는 안쪽을 뒤질 수 없다.', 'blackout'],
  'SVC.water_interruption': ['급수 중단', '수도관에 공기만 찼다. 물 배급도 잠시 멈췄다.', 'water'],
  'SVC.communication_interruption': ['먹통', '공식 채널과 지역 채널이 끊겼다. 주민 방송만 남았다.', 'signal'],
  'SVC.transport_interruption': ['운송 중단', '도로 한가운데 짐수레가 늘어섰다. 보행도 느려졌다.', 'detour'],
  'SVC.thermal_service_interruption': ['차가운 바닥', '보일러가 멎었다. 실내에도 찬 기운이 돈다.', 'heating'],
  'SVC.sanitation_interruption': ['닫힌 세면실', '하수관에서 냄새가 올라온다. 잠을 길게 청하기 어렵다.', 'sanitation'],
  'SVC.supply_interruption': ['빈 배급대', '배급대에 덮개가 씌워졌다. 인도가 잠시 중단된다.', 'supply'],
  'SVC.medical_interruption': ['진료 중단', '의원 문에 휴진이라고 쓰여 있다. 집과 대피소에서는 처치할 수 있다.', 'clinic'],
  'SOC.departure': ['떠나는 사람', '짐을 묶은 자전거를 끌고 가던 이웃이 문 앞에서 한 번 뒤를 돌아본다.', 'departure'],
  'SOC.arrival': ['늦은 도착', '오토바이 짐칸에서 가방을 내린 이웃이 들어섰다. 다들 조금씩 자리를 옮겼다.', 'arrival'],
  'SOC.cooperation': ['한 끼의 몫', '옆집에서 빈 그릇을 들고 왔다. 식탁에 수저를 하나 더 놓을 수 있다.', 'share'],
  'SOC.coercion_loss': ['내놓으라는 손', '누군가 가방 끈을 잡았다. 한 끼만 내놓으라고 한다.', 'coerce'],
  'SOC.group_conflict': ['끊어진 줄', '새치기를 했다는 말에 사람들이 몰린다. 가운데 아이의 신발이 벗겨졌다.', 'conflict'],
  'SOC.household_separation': ['흩어진 식구', '서로 다른 건물로 간 두 사람이 소식을 기다린다.', 'separate'],
  'SOC.household_reunion': ['다시 만난 식구', '멀리서 이름을 부른다. 대답이 돌아오기까지 한참 걸렸다.', 'reunion'],
  'HLT.environment_assessment': ['새 점검표', '입구에 위험 표시가 하나 더 생겼다. 이쪽으로 가는 길이 불안하다.', 'hazard'],
  'HLT.use_hold': ['판정 보류', '검사가 끝날 때까지 건물을 쓰지 말라는 쪽지가 붙었다.', 'hold'],
  'HLT.health_burden': ['돌볼 사람', '누울 자리가 모자란다. 남은 사람들이 교대로 밤을 새운다.', 'care'],
  'HLT.illness_context': ['벽 너머의 기침', '아픈 사람이 늘었다고 한다. 무슨 병인지 아는 사람은 없다.', 'care'],
  'HLT.hygiene_deterioration': ['쌓인 쓰레기', '복도 한쪽을 전부 비닐봉지가 차지했다. 잠을 오래 자기 힘들다.', 'sanitation'],
  'GOV.local_control_change': ['바뀐 통행 규칙', '이름을 적고 지나가야 한다. 길마다 시간이 더 걸린다.', 'detour'],
  'GOV.access_restriction': ['명단 밖', '오늘은 명단에 없는 사람을 들이지 않는다.', 'restrict'],
  'GOV.local_admin_change': ['창구 이전', '담당자가 바뀌었다. 회관 배급이 잠시 멈춘다.', 'admin'],
  'GOV.shelter_access_change': ['좁아진 자리', '대피소에 새로 들어오는 사람을 잠시 받지 않는다.', 'shelterGate'],
  'REC.aid_plan': ['도착 예정', '회관 앞에 구호 일정이 붙었다. 아직 상자가 도착한 것은 아니다.', 'record'],
  'REC.aid_arrival': ['트럭이 왔다', '회관 뒤편에 물과 건조식이 내려졌다. 아직 수량을 세고 있다.', 'unload'],
  'REC.aid_distribution': ['열린 배급대', '회관에 새로 도착한 몫을 찾을 수 있다. 오전 아홉 시부터 오후 다섯 시까지다.', 'distribution'],
  'REC.partial_restoration': ['다시 열린 수도', '급수 중단 안내가 내려갔다. 회관의 남은 물만 받을 수 있다.', 'restore'],
  'REC.restriction_release': ['떼어 낸 명단', '출입 제한이 풀렸다. 다른 이유로 닫힌 문은 여전히 닫혀 있다.', 'release'],
  'REC.assessment_clearance': ['점검 완료', '사용 보류를 알리던 종이가 내려갔다. 건물 점검이 끝났다.', 'clear'],
  'REC.support_cancellation': ['밀린 일정', '구호 차량 도착이 이틀 밀렸다. 집에 남은 것으로 더 버텨야 한다.', 'record'],
};

const weather = {
  spring: ['heavy_rain', 'strong_wind', 'dry_period', 'cold'],
  summer: ['heat', 'heavy_rain', 'strong_wind', 'dry_period'],
  autumn: ['dry_period', 'strong_wind', 'heavy_rain', 'cold'],
  winter: ['snow', 'cold', 'strong_wind', 'dry_period'],
};
const districts = ['G', 'R', 'C'];
const follow = {
  water: 'REC.partial_restoration', restrict: 'REC.restriction_release',
  hold: 'REC.assessment_clearance', separate: 'SOC.household_reunion', departure: 'SOC.arrival',
};

// Local schedules use a separate stream so changing a route never rerolls history or relief.
export function schedule(seed, season, classic=false) {
  const stream = { rng: seed };
  const events = [];
  const add = (at, id, target = null) => events.push({ at, id, target });
  if(!classic)events.push(...slots(seed,season).events);
  else for (let week = 0; week < 8; week++) {
    const pool = weather[season];
    add((week * 7 + 1 + random(stream, 5)) * DAY, 'ENV.' + pool[random(stream, pool.length)]);
  }
  const pool = Object.keys(catalogue).filter(id => (classic || !recipes[id]) && !id.startsWith('REC.') &&
    (!id.startsWith('ENV.') || id.endsWith('context')) && !Object.values(follow).includes(id));
  const count=Math.min(24,pool.length);
  for (let i = 0; i < count; i++) {
    const id = pool.splice(random(stream, pool.length), 1)[0];
    const type = catalogue[id][2];
    const target = ['close', 'fire', 'block', 'hazard', 'hold', 'restrict'].includes(type) ?
      districts[random(stream, 3)] : null;
    const at = (2 * i + 1) * DAY + 600 + random(stream, 540);
    add(at, id, target);
    if (follow[type]) add(at + DAY, follow[type], target);
  }
  for (const d of [16, 20, 32, 44]) {
    const arrival = (d - 1) * DAY + 840;
    add(arrival - 3 * DAY, 'REC.aid_plan');
    const delay = random(stream, 5) === 0 ? 2 * DAY : 0;
    if (delay) add(arrival - 120, 'REC.support_cancellation');
    add(arrival + delay, 'REC.aid_arrival');
    add(arrival + delay + 60, 'REC.aid_distribution');
  }
  return events.sort((a, b) => a.at - b.at);
}

export const affected = (s, type, loc) => {
  if(s.region)return restrictions(s,loc).some(e=>e.kind===type&&
    (e.tier>1||type==='signal'&&s.t%2===1));
  const matches=e=>e.until>s.t && (!e.target || e.target===loc);
  if(!s.effects[type])return false;
  return matches(s.effects[type]) || (s.effects[type].others??[]).some(matches);
};

export const closed = (s, loc) => s.region?blocked(s,loc):['close', 'fire', 'hold', 'restrict'].some(k => affected(s, k, loc)) ||
  (loc === 'R' && affected(s, 'shelterGate'));

export function activeEffects(s) {
  if(s.region)return restrictions(s,s.loc).filter(e=>e.kind!=='episode'||e.id==='PHY.fire'||e.id==='PHY.inundation')
    .map(({kind:key,id,site:target})=>({key,id,target}));
  return Object.entries(s.effects).flatMap(([key,e])=>[e,...(e.others??[])].filter(x=>x.until>s.t)
    .map(({id,target})=>({key,id,target})));
}
function setEffect(s,key,entries) {
  if(!entries.length)delete s.effects[key];
  else {
    const [head,...others]=entries;
    s.effects[key]={...head,others};
  }
}
function causes(s,key) {
  if(!s.effects[key])return [];
  const {others=[],...head}=s.effects[key];
  return [head,...others].filter(e=>e.until>s.t);
}

export function card(s,id,target,body=catalogue[id][1],actor){
  const [title,,type]=catalogue[id];
  const heading=(target?places[target][0]+' · ':'')+title;
  s.pending.push({id,at:s.t,target,heading,body,type,...(actor?{actor}:{})});
  return heading;
}

export function activate(s, event) {
  if(s.region){
    if(!transition(s,event))return null;
    s.stats.incidents++;
    const {id,target,receipt}=event;
    if(s.journal.length<s.priorTurns)return target===s.loc&&id!=='SVC.communication_interruption'?catalogue[id][0]:null;
    if(id==='REC.aid_arrival'){
      // The remaining two shares stay with the community. Settle all three
      // in the same transfer so their batch origin survives the split.
      for(const [item,n] of [['water',112],['food',56]]){
        s.depots.G[item]-=n;
        s.community[item]+=n;
      }
    }
    if(!s.t||id==='thaw'||id==='SVC.communication_interruption'||target&&(target!==s.loc||s.transit))return null;
    if(id==='REC.support_cancellation')return card(s,id,target,'이번 구호 차량은 오지 않는다. 이미 들어온 배급분은 그대로 남는다.');
    if(id==='REC.aid_plan'){
      const due=s.region.plans[receipt.batch].due;
      return card(s,id,target,'회관 게시판에 '+receipt.batch+'차 구호 일정이 붙었다. 도착 예정은 '+day(due)+'일째 저녁이다. 아직 받은 물자는 없다.');
    }
    return card(s,id,target??null);
  }
  const { id, target } = event;
  const [title, body, type] = catalogue[id];
  const weatherEvent = id.startsWith('ENV.') && type !== 'record';
  const stock=target==='C'?s.shop:target==='W'?s.warehouse:s.depots[target??'G'];
  if(event.cause && event.status==='selected'){
    const receipt=s.draws.find(d=>d.key===event.cause);
    if(!receipt || receipt.status!=='selected')return null;
    receipt.status=affected(s,type,target)?'suppressed':type==='spoil'&&!stock?.food?'ineligible':'applied';
    if(receipt.status!=='applied')return null;
  }
  if (weatherEvent) s.weather = { id, until: s.t + (event.duration??DAY) };
  const extended=['water','restrict','hold'].includes(type);
  if (extended || ['fire','close','block','detour','blackout','signal','heating','sanitation',
    'supply','clinic','hazard','admin','shelterGate','care'].includes(type)) {
    const duration=event.duration===null?56*DAY:event.duration??(extended?DAY+1:720);
    const effect={id,until:s.t+duration,target,cause:event.cause??id+'@'+s.t+'#'+s.stats.incidents};
    setEffect(s,type,[effect,...(s.classic?[]:causes(s,type))]);
  }
  const end={restore:'water',release:'restrict',clear:'hold'}[type];
  if(end){
    const entries=causes(s,end);
    const index=entries.findIndex(e=>(!target||e.target===target) && (!event.releases||e.cause===event.releases));
    if(index>=0)entries.splice(index,1);
    setEffect(s,end,entries);
  }
  if (id === 'PHY.vehicle_damage') s.car.condition=Math.max(0,s.car.condition-30);
  if (type === 'spoil' && stock) stock.food = Math.max(0, stock.food - (event.ref?1:3));
  if (type === 'unload') s.shipments++;
  if (type === 'distribution' && s.shipments > 0) {
    s.shipments--;
    s.depots.G.water += 56;
    s.depots.G.food += 28;
    s.community.water += 112;
    s.community.food += 56;
  }
  const neighbor = s.npcs.find(n => n.id === (['separate', 'reunion'].includes(type) ? 'N02' : 'N09'));
  if (neighbor.deadAt==null && ['departure', 'separate', 'arrival', 'reunion'].includes(type)) {
    const away = ['departure', 'separate'].includes(type);
    neighbor.loc = away ? 'R' : neighbor.home;
    neighbor.busyUntil = s.t + (away ? DAY : 0);
  }
  // A new entry restriction does not evict occupants who are already inside.
  if (closed(s, s.loc) && (s.classic || ['fire','close','hold','shelterGate'].includes(type))) {
    s.inside = false;
    s.installed = false;
    if (s.injury && s.journal.length >= s.priorTurns) { s.injury.stable = false; s.injury.warmed = false; }
  }
  const scopedChannel=type==='signal' && target;
  const heading = (target ? (scopedChannel?target+' 채널':places[target]?.[0]??target) + ' · ' : '') + title;
  s.pending.push({ id, at: s.t, target, heading, body:scopedChannel?target+' 채널에서 잡음만 이어진다. 다른 채널의 소리를 확인해 보자.':body, type });
  s.stats.incidents++;
  return heading;
}

export function weatherNow(s) {
  return s.weather?.until > s.t ? s.weather.id : null;
}

export function broadcast(s, channel) {
  if ((affected(s,'signal',channel) && (channel !== 'C' || !affected(s,'signal')))) return '잡음 뒤로 아무 소리도 들리지 않는다.';
  if (channel === 'B') return s.shipments ? '회관에서 구호 물품을 정리 중입니다.' :
    affected(s, 'supply') ? '오늘 배급이 중단됐습니다.' :
    '배급은 회관 09–17시, 대피소 09–19시입니다. 방문 전 재고는 보장하지 않습니다.';
  if (channel === 'C') {
    const report = day(s.t) % 3;
    if (report === 1 && s.classic) s.warehouseTip = true;
    return ['“가게 주인은 아홉 시쯤에 와요. 저녁 여섯 시면 갑니다.”',
    '“골목 상점 뒤로 창고까지 갔는데 문이 잠겨 있어요.”',
    '“다들 마시는 물부터 세요. 먹을 게 먼저 떨어질 수도 있는데.”'][report];
  }
}
