import test from 'node:test';
import assert from 'node:assert/strict';
import {campaign} from '../src/simulation/campaign.mjs';
import {bagLimits,capacity,DAY,items,seasons,weight} from '../src/simulation/district.mjs';
import {activate} from '../src/simulation/incidents.mjs';
import {injure} from '../src/simulation/actions.mjs';
import {cargo,load} from '../src/simulation/equipment.mjs';
import {itemArtwork,vehicleArtwork} from '../prototype/artwork.mjs';
import {nextChoice} from './campaign-route.mjs';
import {act,at,has,invariant,reject,start,total,view} from './adversarial-helpers.mjs';

const paths={HP:[],G:['G'],R:['G','R'],H1:['G','H1'],H2:['G','C','H2'],H3:['G','R','H3'],H4:['G','H4']};
for(let i=1;i<=4;i++)paths['Z'+i]=[...paths['H'+i],'Z'+i];
function obtain(key){
  const s=start();
  if(s.bag[key])return s;
  const place=Object.keys(s.finds).find(p=>s.finds[p][key]);
  return act(s,'switch_light',...paths[place].map(p=>'walk:'+p),'search','relocate_asset:'+key+':1');
}
const fixed=['coat','daypack','radio','light','flask'];
test('all 23 campaign items obtained, used, dropped, reclaimed and checked for exchange eligibility',()=>{
  assert.deepEqual(new Set(Object.keys(itemArtwork)),new Set([...Object.keys(items),'mat','gloves']));
  for(const key of Object.keys(itemArtwork)){
    const drop='leave_asset:'+key+':1',take='relocate_asset:'+key+':1';
    const pay=key==='water'?'offer:1':'offer:'+key;
    if(!Object.hasOwn(items,key)){
      reject(start(),take,drop,pay,'eat:'+key);
      continue;
    }
    const s=obtain(key);
    assert.ok(s.bag[key],key);
    assert.deepEqual(campaign.restore(campaign.save(s)),s);
    if(fixed.includes(key))reject(s,drop);
    else{
      const left=act(s,drop);
      assert.equal(left.bag[key],s.bag[key]-1);
      assert.deepEqual(act(left,take).bag,s.bag);
      reject(left,'leave_asset:'+key+':5');
    }
    const shop=at('C');
    shop.bag[key]=1;
    assert.equal(has(shop,pay),key==='water'||!!items[key].trade,key);
    const count=s.bag[key];
    if(items[key].nutrition){
      const done=act(s,'eat:'+key);
      assert.equal(done.bag[key],0);assert.equal(done.stats.eaten,1);
      reject(done,'eat:'+key);
    }else if(bagLimits[key]){
      const packed=act(s,'pack:'+key+':cell');
      assert.equal(load(packed,key),1);reject(packed,drop);
    }else switch(key){
      case 'water':case 'food':{
        const cmd=key==='water'?'drink':'eat';
        const done=act(s,...Array(count).fill(cmd));
        assert.equal(done.bag[key],0);reject(done,cmd,'meal',drop);break;
      }
      case 'cell':assert.equal(act(s,'switch_light','wait:60','wait:60','replace_cell:light').bag.cell,count-1);break;
      case 'coat':assert.ok(act(s,'wear_or_remove').worn);break;
      case 'winter-parka':{
        const worn=act(s,'wear_or_remove:parka');assert.ok(worn.parka);reject(worn,drop,'wear_or_remove');break;
      }
      case 'radio':assert.equal(act(s,'radio:A').power.radio,100);break;
      case 'light':assert.equal(act(s,'switch_light','wait:15').power.light,105);break;
      case 'blanket':assert.ok(act(s,'setup').installed);reject(act(s,'setup'),'setup');break;
      case 'daypack':assert.equal(weight(s)-weight({...s,bag:{...s.bag,daypack:0}}),650);break;
      case 'paper-record':assert.ok(act(s,'read_record:paper').warehouseTip);break;
      case 'aid': case 'dressing': case 'scissors':{
        injure(s,2,'laceration_burn','test');
        const item=key==='scissors'?'aid':key;
        const done=act(s,'treat:2:'+item+':self');
        assert.equal(done.bag[item],s.bag[item]-1);
        assert.equal(done.t-s.t,key==='scissors'?20:45);break;
      }
      case 'flask':case 'foldable-water-container':{
        const field=key==='flask'?'flask':'foldedWater', pours=key==='flask'?2:4;
        const cmd=key==='flask'?'pour':'pour:'+key;
        s.bag.water=pours+1;
        const full=act(s,...Array(pours).fill(cmd));
        assert.equal(full[field],500*pours);reject(full,cmd,drop);
        const empty=act(full,...Array(2*pours).fill('drink:'+key));
        assert.equal(empty[field],0);reject(empty,'drink:'+key);break;
      }
      default:assert.fail(key);
    }
  }
});

test('all unowned uses, zero, negative, duplicate, huge and exactly 10 kg',()=>{
  const s=start({prep:{}});
  for(const k of Object.keys(items))s.bag[k]=0;
  for(const id of ['drink','meal','eat','pour','switch_light','radio:A','setup','wear_or_remove','wear_or_remove:parka',
    'read_record:paper','replace_cell:radio','pour:foldable-water-container','drink:flask','repair'])reject(s,id);
  for(const k in items)reject(s,'leave_asset:'+k+':1','eat:'+k,'pack:'+k+':cell','offer:'+k);
  for(const n of [0,-1,1.5,1e99,Number.MAX_SAFE_INTEGER,NaN,Infinity,'1:1','01']){
    for(const prefix of ['relocate_asset:water:','leave_asset:food:','claim_service:food:','offer:'])
      reject(prefix==='offer:'?at('C'):prefix.startsWith('claim')?at('G'):start(),prefix+n);
    if(n!==0)assert.throws(()=>start({prep:{water:n}}));
  }
  assert.equal(start({prep:{cell:20}}).bag.cell,20);
  assert.throws(()=>start({prep:{cell:20,water:1}}));
  const exact=start({prep:{}});
  Object.assign(exact.bag,{water:9,food:8,'canned-food':1,dressing:1});
  const max=act(exact,'relocate_asset:water:1');
  assert.equal(weight(max),capacity);reject(max,'relocate_asset:water:1','relocate_asset:food:1');
  assert.equal(weight(act(max,'leave_asset:water:1','relocate_asset:water:1')),capacity);
});

test('all bag capacities and cargo, loaded after agreement, consume from packed stock',()=>{
  for(const [bag,slots] of Object.entries(bagLimits))for(const item of cargo){
    const s=at('C');
    s.bag[bag]=1;s.bag[item]=slots+1;
    const pack='pack:'+bag+':'+item;
    if(bag==='pouch' && items[item].g>100){reject(s,pack);continue;}
    const agreed=act(s,'offer:'+bag);
    const full=act(agreed,...Array(slots).fill(pack));
    assert.equal(weight(full),weight(s));assert.equal(load(full,bag),slots);
    reject(full,pack,'offer:'+bag,'leave_asset:'+bag+':1','barter:901','wait:trade');
    if(item==='food'||item==='water'){
      const cmd=item==='food'?'eat':'drink';
      assert.equal(load(act(full,cmd),bag),slots);
      assert.equal(load(act(full,cmd,cmd),bag),slots-1);
    }
    const empty=act(full,...Array(slots).fill('unpack:'+bag+':'+item));
    reject(empty,'unpack:'+bag+':'+item);
    assert.ok(has(empty,'offer:'+bag));assert.ok(has(empty,'leave_asset:'+bag+':1'));
  }
});

test('all six tenders, exact stock, absent merchant, broken promises and double spend',()=>{
  for(const pay of ['water',...Object.keys(bagLimits)])for(const qty of pay==='water'?[1,2,5]:[1]){
    const s=at('C'),offer='offer:'+(pay==='water'?qty:pay),barter='barter:901';
    s.bag[pay]=qty;s.shop.food=qty;
    const agreed=act(s,offer,'wait:trade');
    assert.deepEqual(agreed.bag,s.bag);
    const paid=act(agreed,barter);
    assert.equal(paid.bag[pay],0);assert.equal(paid.bag.food,s.bag.food+qty);
    assert.equal(paid.shop.food,0);
    assert.equal(paid.shop[pay],(s.shop[pay]??0)+qty);
    reject(paid,barter,offer);
    reject(act(agreed,'wait:60'),barter);
    reject(act(agreed,'leave_asset:'+pay+':1'),barter,offer);
    reject(act(agreed,offer),barter);
    for(const bad of [0,-1,1e20,1.25,NaN]){
      reject({...agreed,agreement:{...agreed.agreement,qty:bad}},barter);
    }
    for(const overrides of [{loc:'W'},{busyUntil:1000},{trust:-5}]){
      const missing=structuredClone(agreed);
      Object.assign(missing.npcs[2],overrides);reject(missing,barter,offer);
    }
    const poor=structuredClone(agreed);poor.shop.food--;
    const failed=act(poor,barter);
    assert.deepEqual(failed.bag,poor.bag);
    assert.equal(failed.stats.traded,0);
  }
  const last=at('C',1434);
  const late=act(last,'offer:1','wait:trade','barter:1435');
  assert.equal(late.t,1440);assert.equal(late.stats.traded,0);
  const exact=act(at('C',902),'offer:1');
  assert.equal(act({...exact,t:930},'barter:903').stats.traded,1);
  reject({...exact,t:931},'barter:903');
  const real=act(start(),'sleep:12','sleep:4','walk:G','walk:C','access_or_return','offer:1');
  const restored=campaign.restore(campaign.save(real));
  const ready=has(restored,'wait:trade')?act(restored,'wait:trade'):restored;
  assert.equal(act(ready,'barter:'+ready.agreement.id).stats.traded,1);
});

test('all three perishable cutoffs, heat, powered cold, blackout and active cells',()=>{
  for(const key of Object.keys(start().lots)){
    const s=obtain(key);const lot=s.lots[key];
    lot.exposure=lot.limit-1;
    assert.ok(has(s,'eat:'+key));
    const after=act(s,'wait:1');reject(after,'eat:'+key);
    assert.equal(act(after,'discard:'+key).lots[key].loc,null);
    assert.equal(act(s,'eat:'+key).stats.eaten,0);
    lot.exposure=lot.limit-5;
    assert.equal(act(s,'eat:'+key).stats.eaten,1);
    const warm=act(s,'leave_asset:'+key+':1');
    warm.lots[key].loc='R';
    const cold=act(warm,'wait:1');
    assert.equal(cold.lots[key].exposure-warm.lots[key].exposure,.125);
    activate(warm,{id:'SVC.power_interruption',target:null});
    activate(warm,{id:'ENV.heat',target:null});
    assert.equal(act(warm,'pass','pass','wait:1').lots[key].exposure-warm.lots[key].exposure,2);
  }
  const s=act(start(),'switch_light',...Array(6).fill('radio:C'),'wait:60');
  invariant(s);reject(s,'radio:A','switch_light');
  const t=act(s,'replace_cell:radio','replace_cell:light');
  invariant(t);assert.equal(t.bag.cell,0);reject(t,'replace_cell:radio','replace_cell:light');
});

test('car rejects malformed drives, exact fuel, real breakdown and one repair, blocked retreat and parking',()=>{
  const found=act(start(),'search');
  for(const key of Object.keys(vehicleArtwork))reject(found,'drive:'+key,'refuel:'+key,'repair:'+key);
  const fueled=act(found,'refuel','refuel','refuel');
  assert.equal(fueled.car.fuel,5);assert.equal(fueled.car.spare,0);reject(fueled,'refuel');
  const parked=act(fueled,'drive:G','walk:HP');
  assert.equal(parked.car.loc,'G');reject(parked,'drive:G','refuel');
  assert.equal(view(act(parked,'walk:G')).car.fuel,4);
  assert.deepEqual(campaign.restore(campaign.save(parked)),parked);
  const broken=act(start({seed:187}),'search','relocate_asset:scissors:1','drive:G');
  assert.equal(broken.car.condition,0);reject(broken,'drive:G');
  const repaired=act(broken,'repair');
  assert.equal(repaired.car.condition,45);reject(repaired,'repair');
  assert.deepEqual(campaign.restore(campaign.save(repaired)),repaired);
  found.car.fuel=1;found.calendar=[{at:8,id:'PHY.passage_blocked',target:'G'}];
  const blocked=act(found,'drive:G');
  assert.equal(blocked.transit.elapsed,3);
  assert.equal(blocked.car.fuel,0);assert.equal(blocked.car.loc,'HP');
  const back=act(blocked,'access_or_return:retreat','pass');
  assert.equal(back.t,11);reject(back,'drive:G');
  back.t=800;reject(back,'drive:G');
});

test('hoarding, bridge depletion, repeated searches, and no-intake deaths vs managed runs',()=>{
  const stock=start({reserve:64,seed:1});stock.t=7*DAY-1;
  const loss=act(stock,'wait:1');
  assert.equal(loss.spoilage,21);
  assert.equal(total(stock,'food')-total(loss,'food'),21);
  const hall=at('G');hall.depots.G.food=7;
  const moved=act(hall,'claim_service:bridge');
  assert.equal(moved.depots.R.food,0);assert.equal(total(moved,'food'),total(hall,'food'));
  reject(moved,'claim_service:bridge');
  let loop=act(start(),'search');
  for(let i=0;i<25;i++){
    const next=act(loop,'relocate_asset:water:1','leave_asset:water:1');
    assert.equal(total(next,'water'),total(loop,'water'));reject(next,'search');loop=next;
  }
  function play(season,reserve,manage,options={}){
    let s=start({season,reserve,...options});
    while(!s.outcome && s.journal.length<1100){
      const v=view(s),available=id=>v.actions.some(a=>a.id===id);
      let id=nextChoice(v);
      if(!s.pending.length&&!s.transit){
        if(!manage)id=available('sleep:12')?'sleep:12':'wait:60';
        else if(v.closed && !v.inside && v.location==='G' && available('walk:R'))id='walk:R';
        else if(available('sort_stock'))id='sort_stock';
        else if(available('claim_service:bridge'))id='claim_service:bridge';
      }
      s=act(s,id);
    }
    assert.ok(s.outcome);
    return s;
  }
  for(const season in seasons){
    for(const reserve of [3,14,64]){
      const idle=play(season,reserve,false),managed=play(season,reserve,true);
      assert.equal(idle.outcome,'DEAD');
      if(reserve>=14)assert.equal(managed.outcome,'SURVIVED');
      console.log(season,reserve,idle.outcome,idle.t,managed.outcome,managed.t);
    }
    for(const food of [4,5,6]){
      const best=play(season,3,true,{prep:{water:8-food,food,blanket:1}});
      assert.equal(best.outcome,'SURVIVED');
      console.log(season,'3d food',food,'H',best.body.H);
    }
    for(const seed of [2654435761,1013904226,3668339987]){
      const route=play(season,3,true,{seed});
      assert.equal(route.outcome,'SURVIVED');
    }
  }
});

test('service opening, last complete minute, closing and mid-claim outage',()=>{
  for(const [loc,close,command] of [['G',1380,'claim_service:water:1'],['R',1500,'claim_service:water:1'],
    ['G',1380,'claim_service:aid:food'],['C',1440,'offer:1']]){
    reject(at(loc,899),command);
    assert.ok(has(at(loc,900),command));
    const valid=at(loc,close-2),finished=act(valid,command);
    if(loc==='C')assert.ok(finished.agreement);
    else assert.notDeepEqual(finished.bag,valid.bag);
    const last=at(loc,close-1),cut=act(last,command);
    assert.deepEqual(cut.bag,last.bag);
    assert.deepEqual(cut.clinic,last.clinic);
    assert.deepEqual(cut.depots,last.depots);
    assert.equal(cut.agreement,null);
    reject(at(loc,close),command);
    reject({...valid,inside:false},command);
  }
  for(const id of ['SVC.water_interruption','SVC.supply_interruption','GOV.local_admin_change','PHY.fire']){
    const s=at('G');
    s.calendar=[{at:902,id,target:id==='PHY.fire'?'G':null}];
    const done=act(s,'claim_service:water:5');
    assert.deepEqual(done.bag,s.bag);assert.deepEqual(done.depots,s.depots);
    assert.equal(done.pending[0].id,id);
  }
});
