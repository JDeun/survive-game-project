import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {campaign} from '../src/simulation/campaign.mjs';
import {activate} from '../src/simulation/incidents.mjs';
import {admit,propose,actorUniverse} from '../src/simulation/neighbors.mjs';
import {act,start,at,view,has,reject,total} from './adversarial-helpers.mjs';
import {storage} from '../desktop/storage.mjs';

test('G03 DRA05 three-minute shared opportunity, late response and immutable paused DB',()=>{
  const s=start();activate(s,{id:'SOC.coercion_loss'});
  const a=act(s,'wait:joint');
  assert.equal(a.job.elapsed,1);
  assert.equal(a.job.reserved,1);
  assert.ok(a.body.W<s.body.W);
  const path=join(mkdtempSync(join(tmpdir(),'til-job-')),'world.sqlite');
  const db=storage(path);db.write(1,0,a);db.close();
  const reopened=storage(path),b=reopened.read(1).state;reopened.close();
  assert.deepEqual(b.job,a.job);assert.deepEqual(b.body,a.body);
  const mid=act(b,'resist');
  assert.equal(mid.job.joined,1);assert.equal(mid.job.opportunity,a.job.opportunity);
  assert.equal(mid.job.accepted_seq,a.job.accepted_seq);
  assert.equal(mid.job.roll,a.job.roll);
  reject(mid,'withdraw','eat');
  const end=act(mid,'resist');assert.equal(end.t,3);assert.equal(end.job,null);
  assert.deepEqual(end,act(a,'resist','resist'));
});

test('G17 P3 lethal cost preempts P4, lethal joint impact retains atomic handover',()=>{
  const s=start();s.rng=1972;
  activate(s,{id:'SOC.coercion_loss'});
  const a=act(s,'handover:yield','handover:yield');
  assert.ok(a.job.roll<15);
  a.body.H=12;
  const early=act({...a,body:{...a.body,W:0}},'handover:yield');
  assert.equal(early.outcome,'DEAD');assert.equal(early.bag.food,s.bag.food);
  const end=act(a,'handover:yield');
  assert.equal(end.outcome,'DEAD');assert.equal(end.bag.food,s.bag.food-1);
  assert.equal(end.community.food,1);assert.equal(total(end,'food'),total(s,'food'));
  assert.deepEqual(end.cause,['몸싸움']);
});

test('G05 G10 G15 G16 proposal order, individual observation, stock contention, next P0 guards and no retries',()=>{
  const refs=JSON.parse(readFileSync('docs/research-data/current-action-event-binding-review-v0.1-2026-12-08.json'));
  assert.deepEqual(actorUniverse.slice(0,-1),refs.finalActionAuthoring.bindings.actorUniverse);
  const s=at('G',959);
  s.depots.G.food=1;
  for(const n of s.npcs.slice(0,2)){
    n.hunger=1;n.bag.food=0;n.loc='G';n.morning='G';
  }
  const observed=act(s,'wait:1');
  assert.equal(observed.npcs[0].proposal,null);
  assert.equal(observed.depots.G.food,1);
  for(const n of observed.npcs.slice(0,2))propose(n,observed.t);
  observed.hasProposals=true;
  const reversed=structuredClone(observed);reversed.npcs.reverse();
  for(const state of [observed,reversed]){
    const previous=state.nextSeq;
    assert.equal(admit(state,true,()=>true),previous);
    const one=state.npcs.find(n=>n.id==='N01'), two=state.npcs.find(n=>n.id==='N02');
    assert.equal(one.lastReceipt.accepted_seq,previous+1);
    assert.equal(two.lastReceipt.status,'rejected');
    assert.equal(two.lastReceipt.accepted_seq,null);
    assert.equal(state.depots.G.food,0);assert.equal(one.bag.food,1);
    propose(two,state.t);assert.equal(two.proposal,null);
    assert.equal(state.nextSeq,previous+2);
    assert.equal(view(state).people.find(n=>n.id==='N01').observation,undefined);
  }
  const morning=at('G',959);
  const npc=morning.npcs[6];npc.morning='G';npc.hunger=1;npc.bag.food=0;
  const queued=act(morning,'wait:1');
  assert.ok(queued.npcs[6].proposal);assert.equal(queued.npcClaims.food,0);
  const accepted=act(queued,'wait:1');
  assert.equal(accepted.npcClaims.food,1);
  assert.equal(accepted.depots.G.food,queued.depots.G.food-1);
  for(const change of [s=>s.t++,s=>s.npcs[6].loc='C',s=>s.depots.G.food=0,s=>s.npcs[6].busyUntil+=1000]){
    const bad=structuredClone(queued);change(bad);const end=act(bad,'wait:1');
    assert.equal(end.npcClaims.food,0);assert.equal(end.npcs[6].lastReceipt.status,'rejected');
  }
});

test('G10 personal consent, kept, withdrawn, expired promises, death and no resurrection',()=>{
  const s=act(start(),'walk:G','contact:N04','assist:N04','promise:N04');
  assert.equal(s.commitments[0].status,'open');
  assert.equal(act(s,'handover:water:N04').commitments[0].status,'kept');
  assert.equal(act(s,'cancel_promise:N04').commitments[0].status,'broken');
  assert.deepEqual(campaign.restore(campaign.save(s)),s);
  s.commitments[0].due=s.t;
  assert.equal(act(s,'wait:1').commitments[0].status,'broken');
  s.npcs[3].consent.water=false;
  assert.equal(has(s,'request:water:N04'),false);
  assert.ok(has(s,'request:food:N04'));
  const home=at('H1',59),n=home.npcs[0];
  n.bag.food=home.stores.H1.food=0;n.hunger=7;n.met=true;
  const dead=act(home,'wait:1');
  assert.equal(dead.deaths[0].at,60);assert.equal(dead.npcs[0].deadAt,60);
  assert.ok(!has(act(dead,'wait:60'),'contact:N01'));
  assert.equal(view(dead).deaths,undefined);
});

test('all five additional vehicles discovered from home, distinct access, fuel, parking, wear, failure and repair',()=>{
  for(const [key,path,to] of [['bicycle',[],'G'],['bus',['G'],'R'],['motorcycle',['G','C'],'G'],['cart',['G','H1'],'G'],['relief-truck',['G','R'],'G']]){
    let s=act(start(),'search','relocate_asset:scissors:1','switch_light',...path.map(k=>'walk:'+k));
    if(path.length)s=act(s,'search');
    const id='drive:'+key+':'+to;
    const v=s.vehicles[key],motor=v.fuel>0;
    assert.ok(has(s,id),key);
    if(motor){
      s=act(s,'refuel:'+key);
      assert.equal(s.vehicles[key].spare,2);
      const empty=structuredClone(s);empty.vehicles[key].fuel=0;reject(empty,id);
    }else reject(s,'refuel:'+key);
    if(v.load)s=act(s,'leave_asset:water:1','load:water:'+key);
    assert.deepEqual(campaign.restore(campaign.save(s)),s);
    const damaged=structuredClone(s);damaged.rng=0;damaged.vehicles[key].condition=16;
    const broken=act(damaged,id);
    assert.equal(broken.vehicles[key].condition,0);assert.equal(broken.loc,s.loc);
    assert.equal(act(broken,'repair:'+key).vehicles[key].condition,45);
    const moved=act(s,id);
    assert.equal(moved.loc,to);assert.equal(moved.vehicles[key].loc,to);
    assert.ok(moved.vehicles[key].condition<v.condition);
    if(v.load)assert.equal(act(moved,'unload:water:'+key).caches[to].water,1);
    assert.deepEqual(campaign.restore(campaign.save(moved)),moved);
    const back=act(moved,'walk:'+s.loc);
    reject(back,id);
    assert.ok(!view(back).vehicles.some(x=>x.key===key));
  }
  const heavy=act(start(),'search','relocate_asset:water:5');
  reject(heavy,'drive:bicycle:G');
  reject(act(start(),'walk:G','search'),'drive:bus:H1');
});

import {groups,drawSlot,slots,recipes} from '../src/simulation/slots.mjs';
import {affected,closed} from '../src/simulation/incidents.mjs';

test('G08 overlapping causes, target guard, exact release and expiration preserve unrelated closures',()=>{
  const s=start();
  activate(s,{id:'GOV.access_restriction',cause:'one',target:'G',duration:5});
  activate(s,{id:'GOV.access_restriction',cause:'two',target:'G',duration:10});
  activate(s,{id:'GOV.access_restriction',cause:'three',target:'R',duration:20});
  assert.equal(view(s).notices.length,3);
  activate(s,{id:'REC.restriction_release',releases:'one',target:'G'});
  assert.ok(closed(s,'G'));assert.ok(!closed(s,'C'));
  s.t=9;assert.ok(affected(s,'restrict','G'));
  s.t=10;assert.ok(!closed(s,'G'));assert.ok(closed(s,'R'));
  s.t=20;assert.ok(!closed(s,'R'));
});

test('G09 every group, stage, percentile and tier agrees with Q1 weights, absence and tier masks retain none mass',()=>{
  const ref=JSON.parse(readFileSync('docs/research-data/detailed-civilian-event-rules-v0.1-2026-12-08.json'));
  assert.deepEqual(groups,ref.generation.groups);
  for(const [id,r] of Object.entries(recipes))assert.deepEqual(r.refs,ref.designCompletionRevision.q1EventBindings[id].actualTarget.refs.sort());
  for(const group of groups)for(const stage of ['early','middle','late']){
    let offset=0;
    for(const [i,count] of group.weights[stage].entries()){
      const id=group.eventMap[group.outcomes[i]];
      for(let j=0;j<count;j++,offset++) for(let level=0;level<100;level++){
        const result=drawSlot(group,stage,'mild',offset,level,0);
        const tier=level<60?1:level<90?2:3;
        assert.equal(result.status,!id?'none':id==='PHY.passage_blocked' && tier===1?'tier-mask':'selected');
        assert.equal(result.id,id);
        if(id)assert.equal(result.tier,tier);
        assert.equal(drawSlot(group,stage,'mild',offset,level,0,{}).status,id?'masked':'none');
      }
    }
    assert.equal(offset,100);
  }
  assert.equal(drawSlot(groups[0],'early','heavyRain',68,0,0).id,'PHY.passage_blocked');
  for(const season of ['spring','summer','autumn','winter']){
    const s=start({season});
    assert.equal(new Set(s.draws.map(d=>d.key)).size,16);
    assert.deepEqual(s.draws,slots(2026,season).receipts);
    for(const d of s.draws){
      const events=s.calendar.filter(e=>e.cause===d.key);
      assert.equal(events.length,d.status==='selected'?1:0);
      if(!events.length)continue;
      const [event]=events;
      s.t=event.at;
      activate(s,event);
      const count=s.stats.incidents;
      assert.equal(activate(s,event),null);
      assert.equal(count,s.stats.incidents);
    }
  }
});

test('G15 early redistribution has a finite source and no supply during closure',()=>{
  const s=at('G',6*1440-1);
  const got=act(s,'wait:1');
  for(const item of ['water','food']){
    assert.equal(total(got,item),total(s,item));
    assert.equal(got.depots.G[item]-s.depots.G[item],s.warehouse[item]-got.warehouse[item]);
  }
  activate(s,{id:'SVC.supply_interruption',target:'G'});
  assert.deepEqual(act(s,'pass','wait:1').depots,s.depots);
});

test('G11 G12 independent receivers, switch operator misses a minute, others hear previous channel',()=>{
  const s=at('G',0),n=s.npcs[3];n.met=true;n.trust=2;
  assert.equal(s.hallQ,0);
  reject(s,'radio:hall:A');
  const setup=act(s,'replace_cell:hall','radio:attention:radio:N04','radio:relay');
  const shared=act(setup,'radio:minute:radio:A');
  assert.equal(shared.power.radio,118);assert.equal(shared.hallQ,118);
  assert.equal(shared.npcs[3].received.length,1);
  assert.equal(shared.npcs[3].received[0].claim,shared.received[0].claim);
  const switched=act(shared,'radio:minute:radio:C');
  assert.equal(switched.t,shared.t+1);
  assert.equal(switched.received.length,1);
  assert.equal(switched.npcs[3].received.at(-1).channel,'A');
  assert.equal(switched.channels.radio,'C');
  const separate=act(switched,'radio:attention:hall:N04','radio:minute:radio:C');
  assert.equal(separate.npcs[3].received.at(-1).channel,'A');
  assert.equal(separate.received.at(-1).channel,'C');
  assert.equal(separate.npcs[3].received.at(-1).minute,separate.received.at(-1).minute);
  assert.equal(separate.hallQ,112);assert.equal(separate.power.radio,114);
  assert.ok(!separate.warehouseTip);
  const offline=act({...separate,hallQ:1},'wait:1');
  assert.deepEqual(offline.npcs[3].received,separate.npcs[3].received);
});

test('G13 G14 partial reception, late listener, noise, actual correction only and no replay of a missed bulletin',()=>{
  const s=at('G',4);
  const n=s.npcs[3];n.attention='radio';n.busyUntil=8;
  s.calendar=[{id:'SVC.communication_interruption',target:'C',at:9,duration:2}];
  const heard=act(s,'radio:C');
  assert.equal(heard.power.radio,100);
  assert.match(view(heard).event.heading,/C 채널/);assert.doesNotMatch(view(heard).event.body,/공식 채널/);
  assert.equal(heard.received[0].minute,5);
  assert.equal(heard.npcs[3].received[0].minute,8);
  assert.deepEqual(heard.received.filter(r=>r.status==='noise').map(r=>r.minute),[9,10]);
  const claim=heard.npcs[3].received[0];
  assert.equal(claim.claim,'queue-0');assert.equal(claim.receivedAt,9);assert.equal(claim.issuedAt,5);
  heard.npcs[3].attention=null;
  const updated=act(heard,'pass','radio:B');
  assert.ok(updated.received.some(r=>r.corrects===claim.claim && r.contentAt===5 && r.issuedAt===15));
  assert.equal(updated.received[0].correctedAt,16);
  assert.equal(updated.npcs[3].received[0].correctedAt,undefined);
  updated.npcs[3].attention='radio';
  const late=act(updated,'radio:minute:radio:B');
  assert.ok(!late.npcs[3].received.some(r=>r.corrects));
  assert.ok(!view(late).received);
  const copy=act(start(),'radio:C','wait:1','radio:B');
  assert.deepEqual(campaign.restore(campaign.save(copy)),copy);
});

import {auditResources} from '../src/simulation/resources.mjs';
import {nextChoice} from './campaign-route.mjs';
test('G06 every owner and source batch: mL split, gift, storage, charge and exact losses',()=>{
  const s=act(start(),'pour','drink:flask','switch_light','radio:A','leave_asset:food:1','relocate_asset:food:1',
    'walk:G','contact:N04','handover:water:N04','request:water:N04','access_or_return','replace_cell:hall','radio:hall:C');
  const summary=auditResources(s);
  assert.equal(summary.mL.spent,250);
  assert.equal(summary.q.spent,s.batteries.reduce((n,b)=>n+b.spent,0));
  assert.equal(s.ledger.water.find(l=>l.origin==='P').held.flask,250);
  assert.deepEqual(auditResources(campaign.restore(campaign.save(s))),summary);
  const t=start({reserve:64,seed:1});t.t=10079;t.calendar=[];
  t.calendar.push({id:'PHY.stock_quality_loss',target:'G',at:10080});
  assert.equal(auditResources(act(t,'wait:1')).gameKcal.lost,24000);
  s.stores.Z1.water++;assert.throws(()=>auditResources(s));
});
test('G06 full public run reconciles personal, household, warehouse and relief ledgers at every command',()=>{
  let s=start();
  while(!s.outcome){
    s=act(s,nextChoice(view(s)));
    auditResources(s);
  }
  assert.equal(s.outcome,'SURVIVED');
  assert.equal(s.ledger.water.filter(l=>l.origin==='depots.G').length,5);
  for(const row of Object.values(auditResources(s)))assert.equal(row.issued,row.spent+row.remaining+row.lost);
});

test('G15 a ration visible at admission cannot be claimed twice when an NPC takes it before handover',()=>{
  const s=at('G',959);
  const n=s.npcs[6];
  n.morning='G';n.hunger=1;n.bag.food=0;
  s.depots.G.food=1;
  const before=act(s,'wait:1');
  assert.ok(has(before,'claim_service:food:1'));
  const next=act(before,'claim_service:food:1');
  assert.equal(next.t,961);
  assert.equal(next.npcClaims.food,1);
  assert.equal(next.depots.G.food,0);
  assert.equal(next.bag.food,before.bag.food);
  assert.equal(next.stats.claimed,0);
  assert.equal(total(next,'food'),total(before,'food'));
  auditResources(next);
});

test('damp checks reduce ordinary losses, severe damp can still reach the raised boxes',()=>{
  for(const [seed,expected] of [[1,0],[2654435761,21]]){
    const initial=start({reserve:64,seed});initial.calendar=[];
    const checked=act(initial,'sort_stock');
    for(const state of [initial,checked])state.t=7*1440-1;
    assert.equal(act(initial,'wait:1').spoilage,21);
    const result=act(checked,'wait:1');
    assert.equal(result.spoilage,expected);
    auditResources(result);
  }
});
