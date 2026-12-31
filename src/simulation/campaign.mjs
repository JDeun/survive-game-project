import {authorize} from './commands.mjs';
import {firstRegion,reviewAtBoundary,transition,aidAtBoundary} from './selected.mjs';
import {beginLedger,foodAvailable,moveLot,transfer,units} from './resources.mjs';
import {radioState,radioMinute} from './radio.mjs';
import { advanceBody, clamp } from './physiology.mjs';
import { createTerminationPolicy } from './termination.mjs';
import { DAY, DEADLINE, capacity, defaultPrep, items, places, routes, price, random, profiles, reserves, seasons, weight } from './district.mjs';
import { slots } from './slots.mjs';
import { activeEffects, activate, affected, card, catalogue, closed, schedule, weatherNow } from './incidents.mjs';
import { neighborsAt, population, runShift, admit, observeDepot, expireCommitments } from './neighbors.mjs';
import { equipment, ageFood, reconcile, fleet, parked } from './equipment.mjs';
import { options, searchLight, serviceOpen } from './actions.mjs';

export const VERSION = 'WAR-KR-01/browser-6';
const BEFORE_CARDS = 'WAR-KR-01/browser-5';
const CLASSIC = 'WAR-KR-01/browser-4';
const PREVIOUS = 'WAR-KR-01/browser-3';
const termination = createTerminationPolicy({ horizon: DEADLINE });
const check = (valid, message) => { if (!valid) throw Error(message); };
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;

function prepare({ name = '정민재', seed = 1, season = 'autumn', reserve = 14, prep } = {},{unlocked=false}={}) {
  check(typeof name === 'string' && name.trim() && [...name].length <= 16 && !/[\p{C}]/u.test(name), '이름을 1~16자로 입력하세요.');
  check(integer(seed, 0, 4294967295), '회차 번호는 0~4294967295 사이의 정수입니다.');
  const selected=typeof reserve==='string'&&Object.hasOwn(profiles,reserve);
  if(prep===undefined)prep=selected?{full500:0,empty750:0}:defaultPrep;
  check(typeof season === 'string' && Object.hasOwn(seasons, season) && (selected||[3, 14, 64].includes(reserve)), '시작 조건을 확인하세요.');
  check(prep && Object.getPrototypeOf(prep) === Object.prototype &&
    (selected?Object.keys(prep).length===2&&integer(prep.full500,0,2)&&integer(prep.empty750,0,unlocked?1:0)&&price(prep)<=4:
    Object.entries(prep).every(([k, n]) => Object.hasOwn(defaultPrep, k) && integer(n, 0, 20)) &&
    price(prep) <= 100), '준비 물품이나 예산을 확인하세요.');
  const bag = Object.fromEntries(Object.keys(items).map(k => [k, 0]));
  Object.assign(bag, { light: 1, coat: 1, radio: 1, flask: 1, daypack: 1 }, selected?{water:1+prep.full500,food:1}:prep);
  const caches = Object.fromEntries(Object.keys(places).map(k => [k, {}]));
  Object.assign(caches.HP, reserves[selected?3:reserve]);
  const s = {
    start: { name: name.trim().normalize('NFC'), seed, season, reserve, prep: { ...prep } },
    t: 0, rng: seed, outcome: null, cause: [], loc: 'HP', inside: true, visited: ['HP'],
    body: { H: 6000, W: 3900, N: 3600, S: 5400, T: 4800, I: 0 }, morale: 65, injury: null,
    bag, flask: 0, foldedWater: 0, worn: false, parka: false, installed: false, lit: false, power: { radio: 120, light: 120 },
    warehouseTip: false, classic:false, legacy:false, ...equipment(),
    transit: null, caches, searched: [], finds: {}, ...population(), agreement: null, companion: null,
    shop: { water: 48, food: 24, consigned: 0 }, warehouse: { food: 48, water: 96, proceeds: 0 },
    depots: { G: { water: 24, food: 12 }, R: { water: 24, food: 8 } },
    clinic: { aid: 4, dressing: 2 }, shipments: 0, community: { water: 0, food: 0 },
    region:null, weather: null, effects: {}, pending: [], calendar: schedule(seed, season), draws: slots(seed,season).receipts, cursor: 0,
    ledger:null, ...radioState(), reports: [], journal: [], priorTurns: 0, log: [{ at: 0, text: '전쟁이 시작됐다. 수도가 끊겼다. 집에 남은 물은 ' + caches.HP.water + '병이다.' }],
    stats: { eaten: 0, drunk: 0, given: 0, lost: 0, claimed: 0, traded: 0, incidents: 0, injuries: 0 },
  };
  check(weight(s) <= capacity, '배낭이 너무 무겁습니다.');
  for (const place of Object.keys(places)) {
    const kind = ['water', 'food', 'cell', 'dressing'][random(s, 4)];
    s.finds[place] = random(s, 4) ? { [kind]: 1 } : {};
  }
  Object.assign(s.finds, { HP: { scissors: 1, dressing: 1 }, C: {}, W: {}, G: { cell: 1 }, R: { dressing: 1 } });
  // Add finite finds without consuming a draw from the browser-1 replay stream.
  for (const [place, item] of Object.entries({
    HP: 'paper-record', G: 'foldable-water-container', R: 'cooked-food', H1: 'produce',
    H2: 'refrigerated-food', H3: 'duffle-bag', H4: 'hiking-backpack', Z1: 'pouch',
    Z2: 'winter-parka', Z3: 'snack', Z4: 'canned-food',
  })) s.finds[place][item] = 1;
  if(selected){
    Object.assign(s,firstRegion(seed,season));
    const [,large,medium,water,food,can,pouch,retort,snack]=profiles[reserve];
    s.caches.HP={water:water-1,food:food-1};
    Object.assign(s.region,{bottle:0,pantry:{large:large*2000,medium:medium*1000,can,pouch,retort,snack}});
    s.log[0].text='집에 남은 생수는 '+(s.caches.HP.water*500+large*2000+medium*1000)+' mL다. 한 병과 건조식 한 팩을 챙겼다.';
    while(s.calendar[s.cursor]?.at===0)activate(s,s.calendar[s.cursor++]);
  }
  return s;
}

function damageCauses(s, moving) {
  const { W, N, T, S, I } = s.body;
  return [!W && '탈수', !N && '굶주림', T < 1200 && '추위', moving && !S && '탈진', I && '부상'].filter(Boolean);
}

function tick(s, action, grams, first) {
  const weather = weatherNow(s);
  const moving = action.activity === 'move' || action.drive;
  const cold = weather === 'ENV.cold' || weather === 'ENV.snow';
  const winter = s.start.season === 'winter';
  const indoor = s.inside && !moving;
  const thermal = indoor ? 5 - (winter ? 2 : 0) - (cold ? 4 : 0) -
    (affected(s, 'heating',s.loc) ? 5 : 0) + (s.installed ? 6 : 0) + (s.worn ? 3 : 0) :
    (winter || cold ? -18 : -5) + (s.worn ? 5 : 0);
  if (s.body.H <= 50) s.cause = damageCauses(s, moving);
  advanceBody(s.body, action.activity, grams, thermal + (s.parka ? 3 : 0));
  if (!s.region && (weather === 'ENV.heat' || weather === 'ENV.dry_period')) s.body.W = clamp(s.body.W - 1);
  if (!s.legacy) ageFood(s);
  if(s.lit)moveLot(s,'cell','light','light',1,'spent');
  if (s.lit) s.batteries.findLast(b=>b.device==='light').spent++;
  if (s.classic && action.id.startsWith('radio:')) s.batteries.findLast(b=>b.device==='radio').spent+=2;
  if (s.lit && --s.power.light === 0) s.lit = false;
  if (s.classic && action.id.startsWith('radio:')) s.power.radio -= 2;
  if(!s.classic && (action.receiver || s.hallUntil>s.t))radioMinute(s,action,first);
  s.t++;
  if(!s.classic && s.t===6*DAY && !affected(s,'supply','G')) {
    for(const [item,quota] of [['food',18],['water',24]]){
      const count=Math.min(item==='food'?foodAvailable(s,'warehouse',s.warehouse.food):s.warehouse[item],quota);
      moveLot(s,item,'warehouse','depots.G',count*(item==='water'?500:1000));
      s.warehouse[item]-=count;
      s.depots.G[item]+=count;
    }
    if(s.loc==='G')s.log.unshift({at:s.t,text:'창고에서 남은 상자를 실어 왔다. 줄이 복도 끝까지 이어졌다.'});
  }
  if (!s.legacy && s.t%(7*DAY)===0 && s.caches.HP.food>40) {
    // Only damp storage weeks damage stock. Smaller losses keep neglected reserves viable.
    const risk={rng:(s.start.seed ^ Math.imul(s.t/(7*DAY),0x9e3779b1))>>>0};
    const checked=s.sortedUntil>=s.t;
    const lost=s.classic ? (checked?0:Math.floor(s.caches.HP.food/4)) :
      random(risk,100)<(checked?25:55) ? Math.floor(s.caches.HP.food/6) : 0;
    if(lost)moveLot(s,'food','caches.HP','damp',lost*1000,'lost');
    s.caches.HP.food-=lost;
    s.spoilage+=lost;
    if(lost && s.loc==='HP') s.log.unshift({at:s.t,text:(checked?'상자 안까지 물이 배었다. 건조식 ':'바닥에 둔 건조식 ')+lost+'팩이 젖었다.'});
  }
  if (s.transit) s.transit.elapsed += action.to ? 1 : -1;
  if (s.t % DAY === 0) s.morale -= s.body.W < 1200 || s.body.N < 1200 ? 10 : 5;
  if (s.t % 60 === 0 || s.npcs.some(n => n.hauling && n.busyUntil === s.t)) runShift(s);
  function apply(event){
    const title = transfer(s,event.id,()=>activate(s,event));
    if(title)s.log.unshift({ at: s.t, text: title });
  }
  while (s.calendar[s.cursor]?.at === s.t) apply(s.calendar[s.cursor++]);
  if(s.region&&s.journal.length>=s.priorTurns&&s.t%DAY===0)
    for(const event of aidAtBoundary(s))apply(event);
  if(s.region)reviewAtBoundary(s);
  if(!s.classic) {
    if(s.commitments.length)expireCommitments(s);
    if(s.t%1440===960) observeDepot(s,(loc,item)=>serviceOpen(s,loc,item));
  }
  if (!s.body.H) s.outcome = 'DEAD';
}

// Choices are derived again against the private state, including for a replay.
// No UI-provided cost, RNG result, item count or effect is ever applied.
function* minutes(s, id) {
  const action = authorize(s,s,{actor:'P',loc:s.loc,at:s.t,expires:s.t+1,id},options(s));
  check(action, '지금은 실행할 수 없는 행동입니다.');
  const start = s.t, grams = weight(s), startLoc=s.loc, helper=action.helper;
  if(!s.classic)beginLedger(s);
  const previous={...s.bag};
  const encounter=action.joint?s.pending[0]:null;
  const seq=s.classic?null:admit(s,!s.job && id!=='abandon');
  if(action.joint) {
    const e=s.pending[0];
    s.job??={accepted_seq:seq,opportunity:e.id+'@'+e.at,participants:['P',e.actor??'상대'],
      started:s.t,elapsed:0,reserved:e.type==='coerce' && s.bag.food ? 1:0,
      roll:random(s,100),response:null,joined:null};
    if(!s.job.response && id!=='wait:joint') {
      s.job.response=id;
      s.job.joined=s.t;
    }
  }
  if (action.drive) {
    const spec=fleet[action.vehicle], v=action.vehicle==='car'?s.car:s.vehicles[action.vehicle];
    v.fuel-=spec.fuel;
    v.condition=Math.max(0,v.condition-spec.wear);
  }
  const edge=action.to&&routes.find(e=>e.a===s.loc&&e.b===action.to||e.b===s.loc&&e.a===action.to);
  function movementEvent(event,extra){
    if(!s.region||!edge)return;
    const ref='edge.'+edge.id,at=s.t;
    transition(s,{id:event,ref,at,cause:event+'/'+ref+'/'+at,
      receipt:{event,ref,at,committed:true,actor:'P',from:startLoc,to:action.to,...extra}});
  }
  if (action.to) {
    s.transit = { from: s.loc, to: action.to, elapsed: 0, duration: action.minutes };
    s.inside = false;
    s.installed = false;
    if (s.injury) { s.injury.stable = false; s.injury.warmed = false; }
    if(action.minutes>0)movementEvent('SOC.departure',{permitted:true});
  }
  let interrupted = false;
  for (let i = 0; i < action.minutes && s.t < DEADLINE; i++) {
    // The preceding minute is complete. No NPC has entered the next P0 yet.
    if(i)yield;
    if (id === 'search' && s.journal.length >= s.priorTurns && !searchLight(s, 1)) { interrupted = true; break; }
    if(i && s.hasProposals)admit(s,false);
    tick(s, action, grams, i===0);
    if(action.joint)s.job.elapsed++;
    if (s.outcome) break;
    if (action.emergency && action.helper && !neighborsAt(s).some(n => n.id === action.helper) && i + 1 < action.minutes) {
      interrupted = true;
      break;
    }
    if (action.to && affected(s, 'block', action.to)) {
      interrupted = true;
      break;
    }
    if ((action.indoor && (!s.inside||s.region&&closed(s,s.loc))) || (id === 'plan' && s.pending.length)) {
      interrupted = true;
      break;
    }
  }
  const claim=s.region&&id.startsWith('claim_service:')?id.split(':')[1]:null;
  const aidHeld=()=>s.ledger[claim]?.reduce((n,lot)=>n+(lot.origin.startsWith('aid.')?lot.held.P??0:0),0)??0;
  const beforeAid=claim?aidHeld():0;
  let message;
  if (interrupted && action.emergency) {
    if (!action.helper) s.injury.solo = true;
    const progress = (s.injury.progress ?? 0) + (s.t - start) * (action.helper ? 2 : 1);
    s.injury.progress = Math.min(119, progress);
  }
  if (interrupted && action.to) message = '진입로가 막혔다. 지나온 길로 돌아가야 한다.';
  else if (s.outcome === 'DEAD') message = '행동을 마치지 못했다. ' + s.cause.join(' · ');
  else if (interrupted && action.emergency && action.helper)
    message = '도움이 끊겼다. 응급 안정화 진행 ' + Math.floor((s.injury.progress ?? 0) / 1.2) + '%. 처치품은 쓰지 않았다.';
  else if (interrupted || s.t - start < action.minutes || (id.startsWith('barter:') && s.t === DEADLINE)) message = action.label + ' 도중 멈췄다.';
  else if (action.joint && s.job.elapsed<3) message='가방 끈이 팽팽하다. '+(3-s.job.elapsed)+'분 남았다.';
  else if (action.npc && !neighborsAt(s).some(n => n.id === action.npc)) message = '상대가 먼저 자리를 떴다.';
  else message = (action.finish ? transfer(s,id,action.finish) : null) ?? action.label;
  if(s.region && !interrupted && !s.outcome){
    if(action.to===s.loc&&s.loc!==startLoc&&!s.transit)
      movementEvent('SOC.arrival',{completed:true,capacity:1});
    const actionName=id.split(':')[0],at=s.t,loc=s.loc;
    function project(event,ref,extra={}){
      return transition(s,{id:event,cause:event+'@'+at,ref,at,
        receipt:{event,ref,committed:true,actor:'P',action:actionName,at,loc,...extra}});
    }
    // A crowded entrance creates a choice, not a completed transfer. Keep
    // the same local participant until the three-minute response settles.
    if(id==='access_or_return'&&s.inside&&s.depots[loc]&&!s.pending.length&&
       s.journal.length>=s.priorTurns&&at%60<57){
      const queue=neighborsAt(s).filter(n=>!['N04','N05','N09'].includes(n.id));
      if(queue.length>=2){
        const event=loc==='G'&&s.bag.food?'SOC.coercion_loss':'SOC.group_conflict';
        card(s,event,loc,undefined,queue[0].id);
        s.stats.incidents++;
      }
    }
    if(encounter&&s.job.elapsed===3){
      project(encounter.id,'actor.P',{other:encounter.actor,action:id==='handover:yield'?'nonconsensual_transfer':id,
        quantity:previous.food-s.bag.food,opportunity:s.job.opportunity});
    }
    if(actionName==='claim_service'&&s.depots[loc]){
      const item=id.split(':')[1],quantity=s.bag[item]-previous[item];
      if(quantity>0){
        const aidReceived=(aidHeld()-beforeAid)/units[item];
        if(s.journal.length>=s.priorTurns&&aidReceived>0&&
           project('REC.aid_distribution','svc.'+loc+'.distribution',{quantity:aidReceived,item})){
          card(s,'REC.aid_distribution',loc,'구호 물자에서 '+items[item].name+' '+aidReceived+'개를 받았다. 가방에 넣고 명단에 표시했다.');
          s.stats.incidents++;
        }
        project('SOC.cooperation','actor.P',{quantity,item});
      }
    }
    if(actionName==='handover'&&previous[id.split(':')[1]]>s.bag[id.split(':')[1]])project('SOC.cooperation','actor.P',{other:id.split(':').at(-1)});
    if(actionName==='nonconsensual_transfer'&&s.bag.food>previous.food){
      project('SOC.coercion_loss','actor.P');
      project('SOC.group_conflict','actor.P');
    }
    if(actionName==='travel_together'&&loc!==startLoc&&s.npcs.some(n=>n.id===helper&&n.loc===loc))
      project('SOC.cooperation','actor.P',{other:helper});
  }
  // A fatal P4 impact and its receipt are one committed result.
  if(!s.body.H)s.outcome='DEAD';
  if(s.job && (s.job.elapsed===3 || s.outcome))s.job=null;
  reconcile(s,previous);
  s.morale = Math.min(100, Math.max(0, s.morale));
  for (const n of s.npcs) n.trust = Math.max(-5, Math.min(5, n.trust));
  s.outcome ??= termination.deadlineOutcome(s);
  s.journal.push(id);
  s.log.unshift({ at: s.t, text: message, cost: s.t - start });
  s.log.length = Math.min(120, s.log.length);
  check(weight(s) <= capacity && Object.values(s.bag).every(x => integer(x, 0, 10000)), '소지품 정산 오류');
  return message;
}

function finish(iterator){
  let step;
  do{step=iterator.next();}while(!step.done);
  return step.value;
}

function beginTurn(state,id){
  const next=structuredClone(state);
  return {state:next,steps:minutes(next,id)};
}

function receipt(s) {
  return {
    outcome: s.outcome, at: s.t, location: s.loc, transit: s.transit, spent: price(s.start.prep),
    causes: s.outcome === 'DEAD' ? s.cause : [], inventory: s.bag, grams: weight(s), stats: s.stats,
    visited: s.visited.length, connections: s.npcs.filter(n => n.met && n.trust > 0).map(n => n.name),
    turns: s.journal.length,
  };
}

function view(s) {
  const weather = weatherNow(s);
  const nearby = s.transit ? [] : neighborsAt(s);
  const {actor,...event}=s.pending[0]??{};
  return structuredClone({
    start: s.start, phase: s.outcome ? 'TERMINAL' : 'ACTIVE', outcome: s.outcome, t: s.t,
    location: s.loc, transit: s.transit, inside: s.inside, closed: Boolean(closed(s, s.loc)), visited: s.visited,
    weather: weather ? catalogue[weather][0] : '흐림', body: s.body, morale: s.morale, injury: s.injury,
    hunger: 6000 - s.body.N, thirst: 6000 - s.body.W, fatigue: 6000 - s.body.S,
    notices: activeEffects(s),
    bottle750:s.region&&s.start.prep.empty750?s.region.bottle:null,
    bag: s.bag, weightG: weight(s), flask: s.flask, foldedWater: s.foldedWater,
    lots:Object.fromEntries(Object.entries(s.lots).filter(([k])=>!s.legacy && (s.bag[k] || s.caches[s.loc][k]))),
    packed:s.packed, batteries:s.batteries.filter(b=>b.device!=='hall'||(s.loc==='G'&&s.inside)), car:s.car.found && s.car.loc===s.loc ? s.car : null,
    vehicles:parked(s).map(([key,v])=>({key,...v,...{name:fleet[key].name,detail:fleet[key].detail,
      motor:!!fleet[key].fuel,wear:fleet[key].wear,atBase:s.loc===fleet[key].base}})),
    stockCare:s.loc==='HP' && !s.legacy ? {classic:s.classic,until:s.sortedUntil,lost:s.spoilage}:null,
    corrections:s.received.filter(r=>r.correctedAt).map(r=>r.minute),
    receiver:s.classic?null:{channel:s.channels.radio,...(s.loc==='G'&&s.inside?{hall:s.channels.hall,hallQ:s.hallQ}: {})},
    power: s.power, lit: s.lit, worn: s.worn, parka: s.parka, warehouseTip: s.warehouseTip,
    installed: s.installed, searched: s.searched.includes(s.loc), cache: s.caches[s.loc],
    depot: s.inside ? s.depots[s.loc] : null, event: s.transit ? null : s.pending.length?event:undefined, reports: s.reports, log: s.log,
    job:s.job && {elapsed:s.job.elapsed,reserved:s.job.reserved,response:s.job.response},
    commitments:s.commitments.map(({npc,at,due,status})=>({npc,at,due,status:status==='void'?(s.deaths.some(d=>d.npc===npc&&d.witnessed)?'closed':s.t>due?'broken':'open'):status})),
    people: nearby.map(n => ({ id: n.id, name: n.met || n.id.startsWith('N') ? n.name : '낯선 이웃',
      trust: n.met ? n.trust : null, hungry: n.met && n.hunger > 0 })),
    actions: options(s).map(({ finish, ...action }) => action),
    receipt: s.outcome ? receipt(s) : null,
  });
}

// A synchronous corruption check for the portable journal, not an authenticity claim.
// The browser's CAS revision is transport metadata, independent of the journal.
function checksum({version,legacy,priorTurns,start,journal,t,outcome}) {
  const text = JSON.stringify([version,legacy,priorTurns,start,journal,t,outcome]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function save(s) {
  // Pre-spoilage runs retain their browser-3 compatibility envelope.
  const data = { version: s.legacy ? PREVIOUS : s.classic ? CLASSIC : VERSION, legacy:s.legacy, start:s.start,
    journal:s.journal, priorTurns:s.priorTurns, t:s.t, outcome:s.outcome };
  return JSON.stringify({ ...data, checksum:checksum(data) });
}

function restore(raw,{unlocked=false}={}) {
  check(typeof raw === 'string' && raw.length < 4000000, '저장 파일 크기가 올바르지 않습니다.');
  const data = JSON.parse(raw);
  const old = ['WAR-KR-01/browser-1','WAR-KR-01/browser-2'].includes(data?.version);
  const fields = ['version','legacy','priorTurns','start','journal','t','outcome','revision','checksum'];
  const modern=[BEFORE_CARDS,VERSION].includes(data?.version);
  check((old || modern || [PREVIOUS,CLASSIC].includes(data?.version)) &&
    Object.keys(data).every(k => fields.includes(k)) &&
    (data.revision === undefined || (typeof data.revision === 'string' && /^[a-f0-9-]{36}$/i.test(data.revision))) &&
    (old ? data.legacy === undefined : typeof data.legacy === 'boolean') &&
    (!(modern||data.version===CLASSIC) || data.legacy === false) &&
    data.start && Object.getPrototypeOf(data.start) === Object.prototype && Object.keys(data.start).length === 5 &&
    ['name', 'seed', 'season', 'reserve', 'prep'].every(k => Object.hasOwn(data.start, k)) &&
    integer(data.t,0,DEADLINE) && Array.isArray(data.journal) && data.journal.length <= data.t + 128 &&
    [null,'DEAD','ABANDONED','SURVIVED','SURVIVED_IN_TRANSIT'].includes(data.outcome),
    '지원하지 않는 저장 형식입니다.');
  if (modern || data.version===CLASSIC || data.checksum !== undefined)
    check(integer(data.priorTurns,0,data.journal.length) && data.checksum === checksum(data), '저장 무결성 오류');
  else check(data.priorTurns === undefined, '이전 기록 형식 오류');
  const s = prepare(data.start,{unlocked});
  check(!s.region||modern,'지원하지 않는 첫 지역 저장 형식입니다.');
  s.legacy = old || data.legacy;
  s.classic = !modern;
  if(s.classic){s.calendar=schedule(s.start.seed,s.start.season,true);s.draws=[];}
  // Preserve the old rules only for already completed turns, including on subsequent exports.
  s.priorTurns = s.region&&data.version===BEFORE_CARDS?data.journal.length:data.priorTurns ?? data.journal.length;
  for (const id of data.journal) {
    check(typeof id==='string' && id.length<=128,'행동 형식 오류');
    finish(minutes(s,id));
  }
  check(s.t === data.t && s.outcome === data.outcome, '저장 기록을 재현할 수 없습니다.');
  return s;
}

export const campaign = {
  prepare, view, save, restore, beginTurn,
  importSave(raw,{outcome,unlocked}){
    check(!outcome,'종료된 회차는 복구할 수 없습니다.');
    const next=restore(raw,{unlocked});
    check(!next.outcome,'종료된 회차는 가져올 수 없습니다.');
    return next;
  },
  dispatch(state, id) {
    const turn=beginTurn(state,id);
    return {state:turn.state,result:finish(turn.steps)};
  },
};
