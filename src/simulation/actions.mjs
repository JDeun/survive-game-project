import {radioActions,heardSummary} from './radio.mjs';
import { history } from './history.mjs';
import { capacity, clock, day, items, places, random, routes, weight } from './district.mjs';
import { clamp, walkMinutes } from './physiology.mjs';
import {regionService,capacityAt,useCapacity} from './selected.mjs';
import { affected, broadcast, closed, weatherNow } from './incidents.mjs';
import { load, spoiled, storageActions, vehicleActions, drive } from './equipment.mjs';
import { canTrade, greet, neighborsAt, settleCommitment } from './neighbors.mjs';

export function injure(s, level, cause, source) {
  if (level <= s.body.I) return;
  s.body.I = level;
  s.injury = { cause, source, at: s.t, stable: false, warmed: false };
  s.stats.injuries++;
  s.morale = Math.max(0, s.morale - 8);
}

function treatment(s, add) {
  const level = s.body.I;
  if (!level || !s.inside || !['HP', 'R', 'G'].includes(s.loc)) return;
  const atClinic = s.loc === 'G';
  if (atClinic && !clinicOpen(s)) return;
  const { stable, warmed, cause } = s.injury;
  const step = (label, minutes, cost, item = 'aid', helper) => {
    if (s.bag[item] < cost) return;
    const key = ['treat', level, item, helper?.id ?? 'self'].join(':');
    add('body', key, label + ' · ' + items[item].name + ' ' + cost, minutes, 'work', () => {
      if (atClinic && !clinicOpen(s)) return '의원 문이 닫혔다. 처치품은 쓰지 않았다.';
      s.bag[item] -= cost;
      if (level === 2 && !stable) {
        s.injury.stable = true;
        return '안정화했다. 자리를 떠나기 전에 본처치가 필요하다.';
      }
      s.body.I--;
      s.injury.stable = false;
      if (!s.body.I) s.injury = null;
      return '부상 ' + level + ' → ' + s.body.I + '단계. 잃은 건강은 돌아오지 않는다.';
    }, { helper: helper?.id, indoor: true, emergency: level === 3 });
  };
  if (level === 3) {
    const helper = neighborsAt(s).find(n => n.trust > 0 || (n.id === 'N04' && n.trust === 0));
    // Work is measured in solo minutes, so rejoining never loses a fraction.
    const left = 120 - (s.injury.progress ?? 0);
    if (helper) step('응급 안정화 · ' + helper.name + '의 도움', Math.ceil(left / 2), s.injury.solo ? 3 : 2, 'aid', helper);
    step('혼자 응급 안정화', left, 3);
  } else if (level === 2 && !stable) {
    if (cause === 'cold' && !warmed) {
      add('body', 'treat:warm', '실내에서 몸 녹이기', s.installed ? 30 : 60, 'wait', () => {
        s.injury.warmed = true;
        return '손끝에 감각이 돌아왔다. 이제 안정화할 수 있다.';
      }, { indoor: true });
      return;
    }
    const minutes = cause === 'trauma' ? 30 : s.bag.scissors ? 20 : cause === 'laceration_burn' ? 45 : 30;
    step('안정화', minutes, 1);
    if (cause !== 'trauma') step('안정화', minutes, 1, 'dressing');
  } else if (level === 2) step('본처치', 30, 1);
  else step('경상 처치', 10, 1);
}

function clinicOpen(s) {
  return !affected(s, 'clinic') && clock(s.t) >= 540 && clock(s.t) < 1020;
}

function eat(s) {
  s.bag.food--;
  s.body.N = clamp(s.body.N + 1680);
  s.stats.eaten++;
}

function drink(s) {
  s.bag.water--;
  s.body.W = clamp(s.body.W + 1800);
  s.stats.drunk++;
}

function record(s, text) {
  s.reports.unshift({ at: s.t, text });
  return text;
}

function respond(s, add) {
  const { type, id, heading, body, target } = s.pending[0];
  const joint=!s.classic && (type==='coerce'||type==='conflict');
  const choice = (key, label, minutes, effect, activity = 'wait') => {
    if(joint && s.job?.response && key!==s.job.response)return;
    add('event', key, s.job?.response?'계속 · '+label:label, joint?1:minutes, activity, () => {
      s.pending.shift();
      return effect();
    },{joint});
  };
  if (type === 'coerce' || type === 'conflict') {
    if(joint && (s.job?.elapsed??0)<2 && !s.job?.response)
      choice('wait:joint','대응을 늦춘다 · 남은 시간은 줄어든다',1);
    choice('resist', type === 'coerce' ? '손을 뿌리친다 · 부상 위험' : '사이에 선다 · 부상 위험', 3, () => {
      if ((s.job?.roll ?? random(s, 100)) < 40) {
        injure(s, 1 + random(s, 3), 'trauma', id);
        return '물건은 지켰다. 몸을 일으키기 어렵다. 부상 ' + s.body.I + '단계.';
      }
      s.morale += 4;
      return '한 사람이 먼저 손을 내렸다. 사람들은 흩어졌다.';
    }, 'work');
    if (s.bag.food && type === 'coerce') choice('handover:yield', '건조식 한 팩을 내준다', 3, () => {
      s.bag.food--;
      s.stats.lost++;
      if(s.job){
        s.community.food++;
        // P4 transfer and impact are a single result. Earlier lethal damage skips both.
        if(s.job.roll<15){
          s.body.H=clamp(s.body.H-60);
          if(!s.body.H){s.cause=['몸싸움'];s.outcome='DEAD';}
          return '한 팩을 내줬다. 밀려 넘어지며 바닥에 어깨를 찧었다.';
        }
      }
      return '가방 끈을 놓는다. 한 끼가 사라졌다.';
    }, 'work');
    choice('withdraw', '뒤로 물러난다', 3, () => {
      s.morale -= 6;
      return '모퉁이를 돌아서도 뒤를 자꾸 보게 된다.';
    }, 'work');
    return;
  }
  if (type === 'share' && s.bag.food) choice('handover:meal', '건조식 한 팩을 나눠 먹는다', 15, () => {
    s.bag.food--;
    s.body.N = clamp(s.body.N + 840);
    s.stats.given++;
    s.morale += 12;
    return '반씩 접시에 덜었다. 숟가락을 놓고도 한참 앉아 있었다.';
  });
  if (['water', 'drink', 'supply'].includes(type) && s.bag.water) choice('drink:weather', '물 한 병을 마신다', 5, () => {
    drink(s);
    return '빈 병을 거꾸로 세워 마지막 한 방울까지 받았다.';
  });
  if (type === 'blackout' && s.bag.light && !s.lit && s.power.light) {
    choice('switch_light:event', '손전등을 켠다', 1, () => {
      s.lit = true;
      return '손전등 아래 손바닥만 한 곳이 밝아졌다.';
    });
  }
  if (type === 'heating' && s.bag.coat && !s.worn) {
    choice('wear_or_remove:event', '겉옷을 꺼내 입는다', 1, () => {
      s.worn = true;
      return '지퍼를 끝까지 올렸다. 방 안에서 입김이 났다.';
    });
  }
  if (type === 'distribution' && s.depots.G.food) {
    choice('handover:relief', '배급 한 끼를 다른 사람에게 양보한다', 1, () => {
      if (!s.depots.G.food) return '남은 배급이 없어 양보하지 못했다.';
      s.depots.G.food--;
      s.community.food++;
      s.stats.given++;
      s.morale += 5;
      return '명단에서 내 몫 하나를 지웠다. 다음 사람의 이름을 부른다.';
    });
  }
  if (type === 'signal' && s.bag.radio && s.power.radio >= 20) {
    if(s.classic)choice('radio:backup', '주민 방송에 맞춘다', 10, () => record(s, broadcast(s, 'C')));
    else {
      const from=s.received.length;
      add('event','radio:backup','주민 방송에 맞춘다',10,'wait',()=>{
        s.pending.shift();return heardSummary(s,from,'C');
      },{receiver:'radio',channel:'C'});
    }
  }
  if (['detour', 'close', 'block', 'restrict', 'hold', 'hazard', 'shelterGate'].includes(type)) {
    choice('wait:watch', '한 시간 동안 변화를 살핀다', 60, () =>
      affected(s, type, target) ? '한 시간이 지났다. 사정은 그대로다.' : '제한이 풀렸다.');
  }
  if (type === 'fire' && s.loc === target) choice('search:fire', '가까이서 확인한다 · 화상 위험', 5, () => {
    if (random(s, 2)) {
      injure(s, 2, 'laceration_burn', id);
      return '손등에 열기가 남아 있다. 부상을 확인한다.';
    }
    return '검게 그을린 문에는 손잡이가 없었다.';
  }, 'work');
  if (type === 'shelter' && s.inside) choice('wait:shelter', '실내에서 날씨를 살핀다', 60, () => {
    s.morale += 3;
    return '바깥을 내다보며 한 시간을 보냈다.';
  });
  if (['care', 'arrival', 'reunion', 'unload', 'separate', 'departure'].includes(type)) {
    choice('assist:event', '시간을 내어 돕는다', 30, () => {
      s.morale += 6;
      const n = neighborsAt(s)[0];
      if (n) n.trust++;
      return '할 수 있는 일만 했다. 돌아설 때 누군가 고개를 숙였다.';
    }, 'work');
  }
  choice('read_record:event', '수첩에 남긴다', 2, () => record(s, heading + ' — ' + body));
  choice('pass', '지나간다', 0, () => '발길을 돌렸다.');
}

function inventory(s, add) {
  const b = s.bag;
  if(s.region){
    const p=s.region.pantry;
    if(s.start.prep.empty750){
      if(b.water&&s.region.bottle<=250)add('bag','pour:750','750 mL 용기에 생수 500 mL 옮기기',5,'work',()=>{
        b.water--;s.region.bottle+=500;
      });
      if(s.region.bottle)add('body','drink:750','750 mL 용기에서 250 mL 마시기',3,'wait',()=>{
        s.region.bottle-=250;s.body.W=clamp(s.body.W+900);s.stats.drunk+=0.5;
      });
    }
    if(s.loc==='HP'&&s.inside){
      for(const [key,label] of [['large','2 L'],['medium','1 L']])if(p[key])
        add('stock','drink:'+key,label+' 병에서 500 mL 마시기 · 남은 양 '+p[key]+' mL',5,'work',()=>{
          p[key]-=500;s.body.W=clamp(s.body.W+1800);s.stats.drunk++;
        });
      for(const [key,label,kcal] of [['can','통조림',500],['pouch','파우치식',500],['retort','레토르트',450],['snack','간식',350]])
        if(p[key])add('stock','eat:'+key,label+' 먹기 · '+p[key]+'개 남음',4,'work',()=>{
          p[key]--;s.body.N=clamp(s.body.N+Math.round(1.68*kcal));s.stats.eaten++;
        });
    }
  }
  if (b.water) add('body', 'drink', '물 마시기', 5, 'work', () => { drink(s); });
  if (b.food) add('body', 'eat', '건조식 먹기', 4, 'work', () => { eat(s); });
  for (const [k, item] of Object.entries(items)) {
    if (!b[k] || !item.nutrition) continue;
    if (spoiled(s,k)) {
      add('bag','discard:'+k,item.name+' 폐기',1,'work',()=>{ b[k]--; });
      continue;
    }
    add('body', 'eat:' + k, item.name + ' 먹기 · 영양 +' + item.nutrition, 4, 'work', () => {
      b[k]--;
      if (spoiled(s,k)) return '상한 냄새가 나서 버렸다.';
      s.body.N = clamp(s.body.N + item.nutrition * 60);
      s.stats.eaten++;
    });
  }
  if (b.water && b.food) add('body', 'meal', '한 끼와 물 한 병', 9, 'work', () => { eat(s); drink(s); });
  for (const [k, field, size] of [['flask', 'flask', 1000], ['foldable-water-container', 'foldedWater', 2000]]) {
    if (!b[k]) continue;
    const name = items[k].name;
    if (b.water && s[field] + 500 <= size)
      add('bag', k === 'flask' ? 'pour' : 'pour:' + k, name + '으로 옮기기 · 500 mL', 5, 'work', () => {
        b.water--;
        s[field] += 500;
      });
    if (s[field]) add('body', 'drink:' + k, name + '에서 마시기 · 250 mL', 3, 'wait', () => {
      s[field] -= 250;
      s.body.W = clamp(s.body.W + 900);
      s.stats.drunk += 0.5;
    });
  }
  if (b['paper-record']) add('bag', 'read_record:paper', '수첩 펼치기', 2, 'wait', () => {
    s.warehouseTip = true;
    return record(s, '수첩 · “골목 상점 뒤로 돌아가면 창고가 있다. 문은 잠겨 있었다.”');
  });
  if (b.coat && !s.parka) add('bag', 'wear_or_remove', s.worn ? '겉옷 벗기' : '겉옷 입기', 1, 'work', () => { s.worn = !s.worn; });
  if (b['winter-parka'] && (!s.worn || s.parka))
    add('bag', 'wear_or_remove:parka', s.parka ? '방한 외투 벗기' : '방한 외투 입기', 1, 'work', () => {
      s.worn = s.parka = !s.parka;
    });
  if (b.blanket && s.inside && !s.installed) add('body', 'setup', '담요 펴기', 30, 'work', () => {
    s.installed = true;
  }, { indoor: true });
  if (b.light && s.power.light) add('bag', 'switch_light', s.lit ? '손전등 끄기' : '손전등 켜기', 1, 'wait', () => {
    s.lit = !s.lit && s.power.light > 0;
  });
  if (b.cell) for (const k of ['radio', 'light']) {
    if (!b[k] || s.power[k] || (k === 'light' && s.lit)) continue;
    add('bag', 'replace_cell:' + k, items[k].name + ' 전지 교체', 2, 'work', () => {
      s.batteries.push({device:k,at:s.t,spent:0});
      s.power[k] = 120;
      b.cell--;
    });
  }
  const cache = s.caches[s.loc];
  for (const [k, n] of Object.entries(b)) {
    if (!n || load(s,k) || ['daypack', 'coat', 'flask', 'light', 'radio'].includes(k) ||
      (k === 'winter-parka' && s.parka) || (k === 'foldable-water-container' && s.foldedWater)) continue;
    for (const qty of [1, 5].filter(q => q <= n)) {
      add('bag', 'leave_asset:' + k + ':' + qty, items[k].name + ' ' + qty + '개 두기', qty, 'work', () => {
        b[k] -= qty;
        if (!b.blanket) s.installed = false;
        cache[k] = (cache[k] ?? 0) + qty;
      });
    }
  }
  if (s.loc === 'HP' && !s.inside) return;
  for (const [k, n] of Object.entries(cache)) {
    for (const qty of [1, 5].filter(q => q <= n && weight(s) + items[k].g * q <= capacity)) {
      add('stock', 'relocate_asset:' + k + ':' + qty, items[k].name + ' ' + qty + '개 챙기기', qty, 'work', () => {
        cache[k] -= qty;
        b[k] += qty;
      });
    }
  }
}

function people(s, add) {
  for (const n of neighborsAt(s)) {
    const talk = (id, label, minutes, activity, effect, meta = {}) =>
      add('people', id + ':' + n.id, label, minutes, activity, effect, { npc: n.id, ...meta });
    const desk=s.region&&n.id==='N04'&&s.loc==='G';
    if(!desk||capacityAt(s,'svc.G.information'))
      talk('contact', n.met ? '안부 묻기' : '말 걸기', 1, 'wait', () => {
        if(desk){
          if(!capacityAt(s,'svc.G.information'))return '안내 창구가 닫혔다.';
          useCapacity(s,'svc.G.information');
        }
        return greet(s,n);
      });
    if (!n.met) continue;
    if(!s.classic && s.loc==='G' && s.inside && n.trust>0){
      for(const [receiver,label] of [['radio','휴대 라디오'],['hall','회관 수신기'],[null,'청취 중단']]){
        if(n.attention===receiver || (receiver==='hall'&&!s.hallQ))continue;
        talk('radio:attention:'+(receiver??'off'),label+(receiver?' 함께 듣기 제안':''),1,'wait',()=>{
          n.attention=receiver;
          return receiver?'“옆에서 같이 들을게요.”':'“저는 먼저 일어날게요.”';
        });
      }
    }
    const promise=s.commitments.find(p=>p.npc===n.id && p.status==='open');
    if (!s.classic && !promise && n.trust>0 && !s.commitments.some(p=>p.npc===n.id && day(p.at)===day(s.t))) {
      talk('promise','물 한 병 건네기로 약속 · 12시간',1,'wait',()=>{
        s.commitments.push({npc:n.id,at:s.t,due:s.t+720,status:'open',item:'water'});
        return '“열두 시간 동안 기다릴게요.”';
      });
    }
    if(promise) talk('cancel_promise','물 약속 거두기 · 신뢰 하락',1,'wait',()=>{
      settleCommitment(s,n,'broken');
      return '“미리 말해 주셔서 다른 데라도 가 볼 수 있겠네요.”';
    });
    if (n.aided !== day(s.t)) talk('assist', '쉴 자리 살피기', 3, 'work', () => {
      n.trust++;
      n.aided = day(s.t);
      s.morale += 2;
      return n.name + ' 옆에 앉아 잠깐 짐을 맡았다.';
    });
    for (const k of ['water', 'food']) {
      if (s.bag[k]) talk('handover:' + k, items[k].name + ' 건네기', 1, 'work', () => {
        s.bag[k]--;
        n.bag[k]++;
        if(k==='water') settleCommitment(s,n,'kept');
        n.trust += 2;
        s.stats.given++;
        // A gift immediately requested back must not farm morale on every cycle.
        if (s.journal.length < s.priorTurns || n.giftDay !== day(s.t)) s.morale += 5;
        n.giftDay = day(s.t);
        return n.name + '의 손으로 ' + items[k].name + ' 한 개가 넘어갔다.';
      });
      if (n.consent[k]!==false && n.trust >= 2 && n.bag[k] && weight(s) + items[k].g <= capacity)
        talk('request:' + k, items[k].name + ' 부탁하기', 1, 'work', () => {
          if (!n.bag[k]) return '이제 나눠 줄 몫이 없다.';
          n.bag[k]--;
          s.bag[k]++;
          n.trust -= 2;
          return '“오늘은 드릴게요. 내일은 모르겠어요.”';
        });
    }
    if (n.trust > -5 && n.bag.food && s.loc !== 'W' && weight(s) + items.food.g <= capacity)
      talk('nonconsensual_transfer', '식량 빼앗기 · 부상 위험', 3, 'work', () => {
        if (!n.bag.food) return '가방 안에 남은 식량이 없다.';
        n.trust = -5;
        s.morale -= 20;
        if (random(s, 2)) {
          injure(s, 1 + random(s, 3), 'trauma', 'SOC.group_conflict');
          return '몸싸움 끝에 다쳤다. 아무것도 얻지 못했다.';
        }
        n.bag.food--;
        s.bag.food++;
        return '건조식 한 팩을 빼앗았다. 상대는 말없이 얼굴을 기억한다.';
      }, { confirm: true });
    if (n.bag.aid && n.trust >= 2 && weight(s) + items.aid.g <= capacity) {
      talk('request:aid', '처치품 부탁하기', 1, 'work', () => {
        n.bag.aid--;
        s.bag.aid++;
        n.trust -= 2;
        return '“이게 제가 가진 마지막 거예요.”';
      });
    }
    if (n.trust >= 2 && !['N03', 'N04', 'N05'].includes(n.id)) {
      talk('invite', '다음 길 동행 제안', 1, 'wait', () => {
        n.consent.travel=true;
        s.companion = n.id;
        return '“다음 길까지만 같이 가요.” 이동에서 동행을 선택할 수 있다.';
      });
    }
  }
  if (!canTrade(s)) return;
  for (const pay of Object.keys(items).filter(k => k === 'water' || items[k].trade)) {
    for (const qty of pay === 'water' ? [1, 2, 5] : [1]) {
      if (load(s,pay) || s.bag[pay] < qty || weight(s) + (items.food.g - items[pay].g) * qty > capacity) continue;
      const offer = pay === 'water' ? '물 ' + qty + '병' : items[pay].name + ' 1개';
      add('trade', 'offer:' + (pay === 'water' ? qty : pay), offer + ' ↔ 건조식 ' + qty + '팩 제안', 1, 'wait', () => {
        if (!canTrade(s)) return '상대가 자리를 비웠다.';
        s.agreement = { id: s.t, qty, pay, offer, expires: s.t + 30 };
        return '김현우가 고개를 끄덕였다. 30분 안에 교환을 마쳐야 한다.';
      });
    }
  }
  const a = s.agreement;
  if (!a || !Number.isSafeInteger(a.id) || a.id < 0 || a.id > s.t || a.expires !== a.id + 30 ||
    !(a.pay === 'water' ? [1, 2, 5].includes(a.qty) : items[a.pay]?.trade && a.qty === 1) ||
    load(s,a.pay) || s.t + 3 > a.expires || s.bag[a.pay] < a.qty ||
    weight(s) + (items.food.g - items[a.pay].g) * a.qty > capacity) return;
  if (s.t % 3) {
    add('trade', 'wait:trade', '교환 순서 기다리기', 3 - s.t % 3, 'wait');
    return;
  }
  add('trade', 'barter:' + a.id, '합의 이행 · ' + a.offer + ' ↔ ' + a.qty + '팩', 3, 'work', () => {
    const shop = s.shop;
    if (s.region&&!capacityAt(s,'svc.C.exchange') || !canTrade(s) || s.t > a.expires || shop.food + (a.pay === 'water' ? shop.consigned : 0) < a.qty)
      return '교환이 성립하지 않았다. 양쪽 모두 그대로다.';
    const own = Math.min(a.qty, shop.food), fromW = a.qty - own;
    if(s.region)useCapacity(s,'svc.C.exchange');
    shop.food -= own;
    shop.consigned -= fromW;
    shop[a.pay] = (shop[a.pay] ?? 0) + own;
    s.warehouse.proceeds += fromW;
    s.bag[a.pay] -= a.qty;
    s.bag.food += a.qty;
    s.stats.traded += a.qty;
    s.agreement = null;
    return a.offer + ' ↔ 건조식 ' + a.qty + '팩 교환을 마쳤다.' + (fromW ? ' 창고 위탁분 ' + fromW + '팩.' : '');
  });
}

export function serviceOpen(s, loc, item) {
  return !!s.depots[loc] && clock(s.t)>=540 && clock(s.t)<(loc==='R'?1140:1020) &&
    (s.region?regionService(s,loc,item):!closed(s,loc) && !affected(s,'supply',loc) && !(loc==='G' && affected(s,'admin',loc)) &&
    !(item==='water' && affected(s,'water',loc)));
}

function services(s, add) {
  if (!s.inside) return;
  const depot = s.depots[s.loc];
  const open = () => serviceOpen(s,s.loc,'food');
  if (depot && open()) for (const k of ['water', 'food']) {
    if (!serviceOpen(s,s.loc,k)) continue;
    for (const qty of [1, 5, 10]) {
      if (depot[k] < qty || weight(s) + items[k].g * qty > capacity) continue;
      add('stock', 'claim_service:' + k + ':' + qty, items[k].name + ' ' + qty + '개 배급받기', qty, 'wait', () => {
        if (!serviceOpen(s,s.loc,k) || depot[k] < qty) return '배급이 멈췄다. 받은 것은 없다.';
        if(s.region)useCapacity(s,'svc.'+s.loc+'.distribution');
        depot[k] -= qty;
        s.bag[k] += qty;
        s.stats.claimed += qty;
      }, { indoor: true });
    }
  }
  if (s.loc === 'G' && clinicOpen(s)) for (const k of ['aid', 'dressing']) {
    if (!s.clinic[k]) continue;
    for (const pay of ['water', 'food']) if (s.bag[pay]) {
      add('stock', 'claim_service:' + k + ':' + pay, items[pay].name + ' 1개로 ' + items[k].name + ' 받기', 1, 'work', () => {
        if (!clinicOpen(s)) return '진료 시간이 지났다.';
        s.clinic[k]--;
        s.community[pay]++;
        s.bag[pay]--;
        s.bag[k]++;
      }, { indoor: true });
    }
  }
}

function travel(s, add) {
  const weather = weatherNow(s);
  const dark = clock(s.t) < 360 || clock(s.t) >= 1140;
  const companion = neighborsAt(s).find(n => n.id === s.companion && n.consent.travel!==false && n.trust >= 2);
  for (const edge of routes.filter(e => [e.a, e.b].includes(s.loc))) {
    const to = edge.a === s.loc ? edge.b : edge.a;
    if (affected(s, 'block', to)) continue;
    const storm = !s.region && ['ENV.heavy_rain', 'ENV.snow', 'ENV.strong_wind'].includes(weather);
    const delay = (storm ? 8 : 0) + (affected(s, 'detour') ? 10 : 0) + (s.morale < 25 ? 5 : 0);
    const ground=s.region?.ground['edge.'+edge.id];
    const minutes = Math.max(walkMinutes(edge.minutes + delay, weight(s), s.body),
      ground?.snow||ground?.windUntil>s.t?Math.ceil(edge.minutes*4/3):0);
    const risk = edge.risk + (storm ? 6 : 0) + (dark && (!s.lit || s.power.light < minutes) ? 5 : 0) + (affected(s, 'hazard', to) ? 10 : 0);
    drive(s,add,to,edge,risk,delay,injure);
    for (const escort of companion ? [null, companion] : [null]) {
      const chance = escort ? Math.floor(risk / 2) : risk;
      const id = (escort ? 'travel_together:' : 'walk:') + to;
      add('move', id, places[to][0] + (escort ? ' · ' + escort.name + ' 동행' : ''), minutes, 'move', () => {
        const stillTogether = escort && (s.journal.length < s.priorTurns || neighborsAt(s).includes(escort));
        s.loc = to;
        s.transit = null;
        s.companion = null;
        if (stillTogether) { escort.loc = to; escort.trust++; }
        if (!s.visited.includes(to)) s.visited.push(to);
        if (random(s, 100) < (stillTogether ? chance : risk)) {
          const level = random(s, 100) < 85 ? 1 : 2;
          injure(s, level, weather === 'ENV.cold' ? 'cold' : 'trauma', edge.id);
          return places[to][0] + ' 앞에 닿았다. 발을 헛디뎠다. 부상 ' + s.body.I + '단계.';
        }
        return places[to][0] + ' 입구에 섰다.';
      }, { to, chance, helper: escort?.id });
    }
  }
}

export function searchLight(s, minutes) {
  if (s.journal.length < s.priorTurns)
    return (clock(s.t) >= 360 && clock(s.t) < 1140 && !affected(s, 'blackout',s.loc)) || (s.lit && s.power.light >= minutes);
  const daylight = clock(s.t) >= 360 && clock(s.t) + minutes <= 1140 && !affected(s, 'blackout',s.loc);
  return daylight || (s.bag.light && s.lit && s.power.light >= minutes);
}

export function options(s) {
  const out = [];
  function add(group, id, label, minutes, activity, finish, meta = {}) {
    out.push({ group, id, label, minutes, activity, finish, ...meta });
  }
  if (s.outcome) return out;
  add('system', 'abandon', '회차 포기', 0, 'wait', () => { s.outcome = 'ABANDONED'; }, { confirm: true });
  if (s.transit) {
    add('body', 'access_or_return:retreat', '지나온 길로 돌아가기', s.transit.elapsed, 'move', () => {
      s.transit = null;
      return places[s.loc][0] + ' 입구로 돌아왔다.';
    });
    return out;
  }
  if (s.pending.length) {
    respond(s, add);
    return out;
  }
  if (!s.inside && !closed(s, s.loc) && s.loc !== 'W' && (!s.region||s.loc!=='R'||capacityAt(s,'svc.R.admission'))) {
    const privateHome = s.loc !== 'HP' && /^[HZ]/.test(s.loc);
    if (!privateHome || neighborsAt(s).some(n => n.home === s.loc && n.trust >= 2))
      add('place', 'access_or_return', '안으로 들어가기', 1, 'wait', () => {
        if (closed(s, s.loc)) return '입구가 닫혔다.';
        if(s.region&&s.loc==='R'){
          if(!capacityAt(s,'svc.R.admission'))return '입구가 닫혔다.';
          useCapacity(s,'svc.R.admission');
        }
        s.inside = true;
      });
  }
  for (const minutes of [1, 15, 60]) add('place', 'wait:' + minutes, '기다리기', minutes, 'wait');
  if (s.inside && (!s.region||!closed(s,s.loc)&& (s.loc!=='R'||capacityAt(s,'svc.R.rest')))) {
    add('body', 'rest', '잠깐 쉬기', 30, 'rest', () => { s.morale++; }, { indoor: true });
    add('body', 'plan', '휴식 두 번 이어서', 60, 'rest', () => { s.morale += 2; }, { indoor: true });
    if (s.loc !== 'C') for (const hours of [1, 4, 8, 12]) {
      if (!s.region && hours > 4 && (affected(s, 'sanitation',s.loc) || affected(s, 'care',s.loc))) continue;
      add('body', 'sleep:' + hours, '잠들기', hours * 60, 'rest', () => {
        if (hours >= 4) s.morale++;
      }, { indoor: true });
    }
  }
  if (!s.searched.includes(s.loc) && searchLight(s, 5) && s.loc !== 'W')
    add('place', 'search', '주변 수색', 5, 'work', () => {
      s.searched.push(s.loc);
      if(s.loc==='HP') s.car.found=true;
      if(!s.classic)for(const vehicle of Object.values(s.vehicles))if(vehicle.loc===s.loc)vehicle.found=true;
      const finds = s.finds[s.loc];
      delete s.finds[s.loc];
      for (const [k, n] of Object.entries(finds)) s.caches[s.loc][k] = (s.caches[s.loc][k] ?? 0) + n;
      return Object.keys(finds).length ? (s.loc==='HP' ? '차 열쇠를 찾았다. 이동에서 차를 쓸 수 있다. ' : '') + '발견한 물건을 보관 목록에 적었다. ' +
        Object.entries(finds).map(([k, n]) => items[k].name + ' ' + n).join(' · ') : '서랍 안에는 먼지만 남았다.';
    });
  add('place', 'read_record', '게시물 읽기', 2, 'wait', () =>
    record(s, '게시판 · ' + history.findLast(row => row[0] <= s.t)[2] + ' / 회관 배급 09–17시 · 대피소 09–19시 · 상점 교환 09–18시'));
  if(!s.classic)radioActions(s,add);
  else if (s.bag.radio && s.power.radio >= 20) for (const [key, name] of Object.entries({ A: '공식', B: '지역', C: '주민' })) {
    add('radio', 'radio:' + key, key + ' · ' + name + ' 방송', 10, 'wait', () => {
      const report = history.findLast(row => row[0] <= s.t);
      return record(s, key + ' 채널 · ' + (broadcast(s, key) ?? report[2] + ' — ' + report[3]));
    });
  }
  storageActions(s,add);
  vehicleActions(s,add);
  inventory(s, add);
  treatment(s, add);
  services(s, add);
  people(s, add);
  travel(s, add);
  return out;
}
