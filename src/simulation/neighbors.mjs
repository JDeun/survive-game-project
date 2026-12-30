import {capacityAt,useCapacity} from './selected.mjs';
import {moveLot,units} from './resources.mjs';
import { clock, day, random } from './district.mjs';

// N01–N08 retain their authored schedules. The sixteen B residents share a
// daytime destination per household. N09 is an additional campaign neighbor.
const residents = [
  ["N01", "박지훈", "H1", "H1", "G", "저녁이면 불 켜진 집부터 세게 돼요."],
  ["N02", "이서연", "H1", "H1", "H1", "집에 뭐가 있는지는 말씀드리기 어려워요. 양해해 주세요."],
  ["N03", "김현우", "H2", "C", "C", "물 500mL 한 병이면 건조식 한 팩이랑 바꿔드릴게요. 그게 오늘 조건이에요."],
  ["N04", "한수진", "H2", "G", "G", "내 몫이라고 이름을 써 놓아도 밤새 없어져요."],
  ["N05", "최정민", "H3", "R", "R", "쉴 자리가 필요하신 분이 있으면 알려주세요. 제가 자리를 봐 드릴게요."],
  ["N06", "윤지우", "H3", "H3", "R", "물 한 병만 부탁드려요. 집에 기다리는 사람이 있어서요."],
  ["N07", "강은주", "H4", "H4", "G", "그 소식은 어디서 들으셨어요? 출처를 알면 저도 판단이 돼요."],
  ["N08", "임재현", "H4", "H4", "C", "더 가져가시면 그냥 넘어가지 않을 거예요. 제 몫은 제가 지킬 거예요."],
  ["B1.1", "김민수", "Z1", "G", "Z1"],
  ["B1.2", "이혜진", "Z1", "C", "Z1"],
  ["B1.3", "박도윤", "Z1", "R", "Z1"],
  ["B1.4", "최지은", "Z1", "G", "Z1"],
  ["B2.1", "정준호", "Z2", "G", "Z2"],
  ["B2.2", "강유진", "Z2", "C", "Z2"],
  ["B2.3", "조성민", "Z2", "R", "Z2"],
  ["B2.4", "윤소연", "Z2", "G", "Z2"],
  ["B3.1", "장태현", "Z3", "G", "Z3"],
  ["B3.2", "임서윤", "Z3", "C", "Z3"],
  ["B3.3", "한동현", "Z3", "R", "Z3"],
  ["B3.4", "오지현", "Z3", "G", "Z3"],
  ["B4.1", "서지호", "Z4", "G", "Z4"],
  ["B4.2", "신수현", "Z4", "C", "Z4"],
  ["B4.3", "권하늘", "Z4", "R", "Z4"],
  ["B4.4", "황연우", "Z4", "G", "Z4"],
  ['N09', '문해원', 'R', 'G', 'R', '오늘은 빈 그릇을 돌려드리러 왔어요. 다음엔 뭘 담아 올게요.'],
];

const pools = { H1: 56, H2: 12, H3: 56, H4: 28, Z1: 24, Z2: 56, Z3: 112, Z4: 112, R: 2 };
export function population() {
  const stores = {};
  for (const [place, food] of Object.entries(pools)) stores[place] = { water: 2 * food, food };
  const npcs = residents.map(([id, name, home, morning, afternoon, line], i) => {
    const bag = { water: 1, food: 1, aid: ['N01', 'N05', 'N09'].includes(id) ? 1 : 0 };
    stores[home].water--;
    stores[home].food--;
    return {
      id, name, home, morning, afternoon, line:line??null, bag, trust: 0, met: false,
      loc: ['N03', 'N04', 'N05'].includes(id) ? morning : home,
      deadAt:null, attention:null, consent:{}, observation:null, proposal:null, received:[],
      hunger: 0, talked: 0, aided: 0, busyUntil: 0, shift: i % 4,
    };
  });
  return { npcs, stores, deaths:[], commitments:[], npcClaims:{water:0,food:0}, hasProposals:false, nextSeq:1, job:null };
}

export function neighborsAt(s) {
  return s.npcs.filter(n => n.deadAt == null && n.loc === s.loc && n.busyUntil <= s.t);
}

export function canTrade(s) {
  return s.loc === 'C' && s.inside && clock(s.t) >= 540 && clock(s.t) < 1080 &&
    neighborsAt(s).some(n => n.id === 'N03' && n.trust >= 0);
}

// A transaction with W cannot start a journey on the player's behalf.
export function runShift(s) {
  const time = clock(s.t);
  for (const n of s.npcs) {
    if (n.deadAt != null || n.busyUntil > s.t) continue;
    if (n.id === 'N03' && n.hauling) {
      n.hauling = false;
      n.loc = 'C';
      moveLot(s,'food','hauling','shop.consigned',1000);
      s.shop.consigned++;
    }
    if (time % 60 === 0) {
      n.loc = time >= 540 && time < 840 ? n.morning : time >= 840 && time < 1080 ? n.afternoon : n.home;
      if (time === 720 || time === 1140) {
        const pantry = s.stores[n.home];
        let missed = false;
        for (const k of ['water', 'food']) {
          const source = n.bag[k] ? n.bag : pantry[k] ? pantry : s.community;
          if (source[k]) {
            const owner=source===n.bag?n.id:source===pantry?'stores.'+n.home:'community';
            moveLot(s,k,owner,n.id,units[k],'spent');
            source[k]--;
          }
          else missed = true;
          if (!n.bag[k] && pantry[k]) {
            moveLot(s,k,'stores.'+n.home,n.id,units[k]);
            pantry[k]--; n.bag[k]++;
          }
        }
        n.hunger = Math.max(0, n.hunger + (missed ? 1 : -1));
        if (missed && n.hunger === 2) n.trust--;
        if (!s.classic && n.hunger >= 8) { death(s,n); continue; }
      }
      if (n.hunger && time === 600) n.loc = 'G';
      if (time === 900 && n.id.startsWith('B') && random(s, 4) === 0) n.loc = 'R';
    }
    if (n.id === 'N03' && n.loc === 'C' && time >= 540 && time < 1056 &&
        (!s.region||capacityAt(s,'svc.W.storage')) && !s.shop.food && !s.shop.consigned && s.warehouse.food && !n.hauling) {
      if(s.region)useCapacity(s,'svc.W.storage');
      moveLot(s,'food','warehouse','hauling',1000);
      s.warehouse.food--;
      n.hauling = true;
      n.busyUntil = s.t + 22;
      n.loc = 'W';
    }
  }
}

// Pure rendering seam. No dialogue provider can mutate world state or issue commands.
export const templateDialogue = {
  reply({ name, trust, hungry, line, previous, first }) {
    if (trust < 0) return '더 할 얘기 없어요. 가 주세요.';
    if (first) return '저는 ' + name + '입니다. ' + (line ?? '문을 두드려도 한참 있다가 열게 돼요.');
    if (hungry) return '오늘은 아직 아무것도 못 먹었어요. 그릇은 두 개나 있는데.';
    if (previous) return '같은 얘기를 하루에 두 번 하게 되네요.';
    if (trust >= 2) return '문을 세 번 두드려요. 당신인 줄 알 수 있게.';
    return line ?? '저녁이 되면 어제랑 오늘이 잘 구분이 안 돼요.';
  },
};
export { llmDialogue } from './dialogue.mjs';

export function greet(s, n) {
  const previous = n.talked === day(s.t);
  const reply = templateDialogue.reply({
    name: n.name, line: n.line, trust: n.trust, hungry: n.hunger > 0, previous, first: !n.met,
  });
  if (!previous && n.trust >= 0) {
    n.trust++;
    s.morale = Math.min(100, s.morale + 4);
  }
  if(!s.classic) for(const item of ['water','food']) n.consent[item]=!n.hunger || n.bag[item]>1;
  n.met = true;
  n.talked = day(s.t);
  return n.name + '  “' + reply + '”';
}

// The campaign adds N09 after the fixed authoring order.
export const actorUniverse = ['P', ...residents.map(([id]) => id)];

export function settleCommitment(s, n, status) {
  const entry = s.commitments.find(p => p.npc === n.id && p.status === 'open');
  if (!entry) return;
  entry.status = status;
  entry.closed = s.t;
  if (status === 'broken') n.trust--;
}

export function expireCommitments(s) {
  for (const entry of s.commitments) {
    if (entry.status !== 'open' || entry.due >= s.t) continue;
    settleCommitment(s, s.npcs.find(n => n.id === entry.npc), 'broken');
  }
}

function death(s, n) {
  n.deadAt = s.t;
  n.proposal = null;
  n.consent = {};
  if (s.companion === n.id) s.companion = null;
  if (n.id === 'N03') s.agreement = null;
  const witnessed = n.loc === s.loc && !s.transit && n.busyUntil <= s.t;
  s.deaths.push({ npc:n.id, at:s.t, loc:n.loc, cause:'결식', witnessed });
  settleCommitment(s, n, 'void');
  if (witnessed) s.log.unshift({at:s.t,text:(n.met?n.name:'한 이웃')+'의 숨이 멎었다. 곁에 놓인 그릇은 비어 있었다.'});
}

// P6 uses personal evidence only. Seeing the queue, consenting to share and
// seeking a ration are separate decisions. Rejections wait for new evidence.
export function propose(n, at) {
  const seen=n.observation;
  if (n.deadAt != null || !n.hunger || n.busyUntil>at || n.proposal ||
      !seen || seen.at!==at || seen.at===n.lastAttempt || n.loc!==seen.loc || !seen.open) return;
  const item=['food','water'].find(k=>!n.bag[k] && seen[k]>0);
  if (item) n.proposal={actor:n.id, id:'claim_service:'+item+':1', loc:n.loc, at, expires:at+1};
}

export function observeDepot(s, open) {
  for (const n of s.npcs) {
    if(n.deadAt != null || n.busyUntil>s.t || !s.depots[n.loc]) continue;
    const available=open(n.loc,'food');
    n.observation={at:s.t,loc:n.loc,open:available,food:available?s.depots[n.loc].food:0,
      water:open(n.loc,'water')?s.depots[n.loc].water:0};
    // One household rota per week, one designated collection day per resident.
    if ((day(s.t)-1)%7===actorUniverse.indexOf(n.id)%7) propose(n,s.t);
    if(n.proposal) s.hasProposals=true;
  }
}

// P0. Validate the frozen batch against current authority, never a UI-supplied
// cost or an NPC's prior estimate. Earlier jobs keep their sequence.
export function admit(s, player, open) {
  let playerSeq;
  if(player) playerSeq=s.nextSeq++;
  if(!s.hasProposals) return playerSeq;
  s.hasProposals=false;
  const pending=s.npcs.filter(n=>n.proposal).sort((a,b)=>actorUniverse.indexOf(a.id)-actorUniverse.indexOf(b.id));
  for(const n of pending) {
    const p=n.proposal, item=p.id.split(':')[1];
    n.proposal=null;
    n.lastAttempt=p.at;
    const eligible=p.actor===n.id && p.id==='claim_service:'+item+':1' && ['water','food'].includes(item) &&
      n.deadAt==null && n.loc===p.loc && n.busyUntil<=s.t && n.hunger && !n.bag[item] &&
      p.at===s.t && p.expires>s.t && n.observation?.at===p.at && n.observation[item]>0 &&
      open(n.loc,item) && s.depots[n.loc]?.[item]>0;
    n.lastReceipt={...p,accepted_seq:eligible?s.nextSeq++:null,status:eligible?'accepted':'rejected'};
    if(!eligible)continue;
    moveLot(s,item,'depots.'+n.loc,n.id,units[item]);
    s.depots[n.loc][item]--;
    n.bag[item]++;
    s.npcClaims[item]++;
  }
  return playerSeq;
}
