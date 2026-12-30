import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaign} from '../src/simulation/campaign.mjs';
import {catalogue,closed,weatherNow,affected} from '../src/simulation/incidents.mjs';
import {beginLedger} from '../src/simulation/resources.mjs';
import {transition,capacityAt,restrictions,firstRegion} from '../src/simulation/selected.mjs';
import {recipes} from '../src/simulation/slots.mjs';
const spec=JSON.parse(readFileSync('docs/research-data/detailed-civilian-event-rules-v0.1-2026-12-08.json'));
const {eventSelection,recipes:rules,q1EventBindings:bindings,q1ActivationNote}=spec.designCompletionRevision;
const selected=()=>campaign.prepare({reserve:'reference.HP',seed:12});
const setup=()=>{
  const s=selected();beginLedger(s);s.t=1440;
  return s;
};
const site=ref=>ref.split('.')[ref.startsWith('lot.')?3:ref.startsWith('svc.radio.')?2:1];
const operators={C:'N03',G:'N04',R:'N05',W:'N03'};
const releaseRecipe={distribution:'SVC.supply_interruption',information:'GOV.local_admin_change'};
const sky={heavy_rain:'heavyRain',strong_wind:'wind',snow:'snow',heat:'hot',cold:'veryCold',dry_period:'cool'};
const contexts=['CON.air_conflict_context','CON.shelling_context','CON.ground_force_context'];
const kinds={power:'blackout',thermal:'heating',communication:'signal',sanitation:'sanitation',supply:'supply',water:'water',local:'admin'};
assert.equal(eventSelection.length,51);
assert.deepEqual(eventSelection.map(r=>r.eventDefinitionRef).sort(),Object.keys(catalogue).sort());
assert.equal(rules.length,37);

function physical(s,id,ref,tier,at=s.t){
  const rule=rules.find(r=>r.eventDefinitionRefs.includes(id));
  const duration=rule.tierVariants?.[tier-1].activeMinutes??rule.tierReviewMinutes?.[tier-1]??
    (id==='SVC.sanitation_interruption'?[720,2880,7200][tier-1]:
      id.startsWith('SVC.')?[360,1440,4320][tier-1]:null);
  const e={id,ref,at,target:site(ref),tier,stage:'early',status:'selected',duration,cause:id+ref+at,review:1,revision:1};
  s.draws=[{...e,key:e.cause}];
  return e;
}
function fixture(s,id,ref){
  const at=s.t,cause='check/'+id;
  if(recipes[id])return physical(s,id,ref,2);
  const e={id,at,ref,cause,revision:1};
  const r=e.receipt={at,ref,event:id,authorized:true,committed:true};
  if(id.endsWith('_context')&&id!=='HLT.illness_context')
    Object.assign(r,{text:'수신한 문안',received:true,special:true});
  if(id.startsWith('ENV.')&&!id.endsWith('context')){
    Object.assign(e,{sky:sky[id.slice(4)],until:at+120,dry:2880});
    if(id==='ENV.dry_period')s.region.ground[ref]={wet:true,wetted:at-2880};
  }
  if(['HLT.environment_assessment','HLT.use_hold','GOV.access_restriction'].includes(id)||id.startsWith('REC.')&&/clearance|release|restoration/.test(id)){
    const loc=site(ref),passage=['GOV.access_restriction','REC.restriction_release'].includes(id);
    const service=id==='REC.partial_restoration';
    const p=physical(s,service?ref.startsWith('svc.radio.')?'SVC.communication_interruption':releaseRecipe[ref.split('.').at(-1)]:passage?'PHY.passage_blocked':'PHY.fire',
      service||passage?ref:'zone.'+loc+'.interior',passage?2:1);
    assert.ok(transition(s,p));
    e.parent=e.releases=p.cause;
    if(id.startsWith('REC.')){
      e.at=s.t=at+p.duration+6;
      const actor=ref.startsWith('svc.radio.')?'authority.radio.'+loc:operators[loc];
      const worker=s.npcs.find(n=>n.id===actor);
      if(worker)worker.loc=loc;
      Object.assign(r,{at:s.t-1,started:at+p.duration,action:'search',actor,visible:true,available:true,
        remaining:true,cause:p.cause,revision:1});
    }
  }
  if(id.startsWith('SOC.')||id==='REC.aid_distribution'){
    const actor=ref.startsWith('actor.')?ref.slice(6):'P';
    const person=s.npcs.find(n=>n.id===actor);
    const other=s.npcs.find(n=>person&&n.id!==actor&&n.home===person.home);
    Object.assign(r,{actor,other:other?.id,action:id==='SOC.cooperation'?'handover':id.startsWith('REC.')?'claim_service':'resist',
      loc:site(ref),quantity:1,consent:true,capacity:1,permitted:true,completed:true});
    if(ref.startsWith('edge.')){
      [r.from,r.to]=ref.slice(5).split('-');s.loc=id==='SOC.arrival'?r.to:r.from;
    }
    if(id.startsWith('SOC.household')){
      assert.ok(person&&other);
      other.loc=person.home;
      person.loc=id==='SOC.household_separation'?'G':other.loc;
    }
  }
  if(['REC.aid_plan','REC.aid_arrival','REC.support_cancellation'].includes(id)){
    Object.assign(r,{batch:1,destination:'G',revision:1,due:at+60,W04:true,capacity:252,transported:true});
    if(id!=='REC.aid_plan'){
      const plan=fixture(s,'REC.aid_plan',ref);
      assert.ok(transition(s,plan));
      s.t=e.at=r.at=s.region.plans[1].due;
    }
  }
  Object.assign(r,{demand:2,assessed:true,text:'관측 기록',occupied:3,resolver:'N04',policy:'대면'});
  return e;
}

for(const row of eventSelection){
  const id=row.eventDefinitionRef,rule=rules.find(x=>x.id===row.recipeRef);
  test('G08 '+id+' · '+row.actualOccurrenceRoute,()=>{
    assert.ok(row.selectedInCanonicalRegion&&rule.eventDefinitionRefs.includes(id));
    const refs=bindings[id].actualTarget.refs;
    const dormant=q1ActivationNote.conditionalDormant.includes(id);
    if(recipes[id])assert.deepEqual([...refs].sort(),recipes[id].refs);
    let scopes=rule.semanticTargetRefs.length?rule.semanticTargetRefs:refs.length?refs:['edition.'+id];
    if(id.startsWith('SOC.household'))scopes=setup().npcs.filter(n=>n.id!=='N09').map(n=>'actor.'+n.id);
    else if(rule.eligibleActorRefs&&id.startsWith('SOC.'))scopes=rule.eligibleActorRefs;
    if(id==='REC.aid_distribution')scopes=refs;
    if(/^REC\.(partial|assessment|restriction)/.test(id))scopes=rule.semanticTargetRefs.filter(ref=>ref.startsWith(id==='REC.partial_restoration'?'svc.':'entry.'));
    for(const ref of scopes)for(const tier of recipes[id]?[1,2,3]:[null]){
      const s=setup(),e=tier?physical(s,id,ref,tier):fixture(s,id,ref);
      const before=structuredClone(s),q=s.region,loc=site(ref);
      for(const bad of [{at:s.t+1},{at:s.t-1},{ref:'zone.HP.interior'},{cause:''},
        ...(tier?[{stage:'late'},{revision:2},{duration:42},{target:'HP'}]:
          e.sky?[{sky:'rain'},{until:s.t-1},...(e.sky==='cool'?[{dry:2879}]:[])]:
          e.parent&&!id.startsWith('REC.')?[{parent:'absent'}]:[{receipt:null},{receipt:{...e.receipt,committed:false}}])]){
        assert.equal(transition(s,{...e,...bad}),false,JSON.stringify(bad));assert.deepEqual(s,before);
      }
      if(dormant||id==='PHY.passage_blocked'&&tier===1){
        assert.equal(transition(s,e),false);assert.deepEqual(s,before);continue;
      }
      assert.ok(transition(s,e),ref);
      assert.equal(q.records.at(-1).id,id);assert.equal(q.records.at(-1).ref,ref);
      const after=structuredClone(s);
      assert.equal(transition(s,e),false);assert.deepEqual(s,after);
      for(const key of ['body','bag','power','shop','warehouse','npcs','loc','inside','car','rng'])
        assert.deepEqual(s[key],before[key],key);
      if(id!=='REC.aid_arrival')assert.deepEqual(s.depots,before.depots);
      if(e.sky){
        assert.equal(Object.keys(q.ground).length,8);assert.ok(!q.ground['edge.Z1-H1']);
        for(const edge of scopes){
          const g=q.ground[edge];
          if(e.sky==='snow')assert.ok(g.snow);
          if(e.sky==='heavyRain')assert.equal(g.wet,true);
          if(e.sky==='wind')assert.equal(g.windUntil,e.until);
        }
        if(e.sky==='cool')assert.equal(q.ground[ref].wet,false);
        else {s.t=e.until-1;assert.equal(weatherNow(s),id);s.t++;assert.equal(weatherNow(s),null);}
        assert.deepEqual(q.ground,after.region.ground);
      }else if(tier){
        assert.ok(q.active.every(x=>x.site===loc));
        const active=()=>restrictions(s,loc);
        if(id==='PHY.stock_quality_loss'){
          assert.equal(q.quality[ref],1000-rule.effects.tierQualityLoss[tier-1]);
          const moved=structuredClone(before);moved.ledger.food.forEach(l=>l.held={});
          assert.equal(transition(moved,e),false);assert.equal(moved.draws[0].status,'ineligible');
        }else if(id==='PHY.fire'||id==='PHY.inundation'){
          assert.equal(q.floor[loc],id==='PHY.fire'?undefined:'wet');
          assert.equal(active().some(x=>x.kind==='structure'),tier===3);
          s.t+=e.duration-1;assert.ok(active().some(x=>x.kind==='episode'));s.t++;
          assert.ok(!active().some(x=>x.kind==='episode')&&closed(s,loc));
          assert.equal(active().find(x=>x.kind==='hold').reviewAt,tier===1?s.t:null);
        }else if(id.startsWith('PHY.')){
          s.t+=80000;
          assert.equal(closed(s,loc),tier>1);
          if(id==='PHY.structural_damage')assert.equal(capacityAt(s,'svc.'+loc+'.distribution'),tier===1?1:0);
        }else{
          const a=active()[0];assert.equal(a.kind,kinds[id.split('.')[1].split('_')[0]]);
          assert.equal(a.reviewAt,s.t+e.duration);assert.equal(a.tier,tier);
          s.t=a.reviewAt;assert.ok(active().length,'review alone cannot release');
          const r={id:'REC.partial_restoration',at:s.t,ref,cause:'resolution',releases:e.cause,revision:1,
            receipt:{actor:a.kind==='signal'?'authority.radio.'+loc:({C:'N03',W:'N03',G:'N04',R:'N05'})[loc],
              cause:e.cause,ref,at:s.t,available:true,authorized:true,committed:true,revision:1,remaining:true}};
          s.npcs.find(n=>n.id===r.receipt.actor)?.id && (s.npcs.find(n=>n.id===r.receipt.actor).loc=loc);
          assert.equal(transition(s,{...r,revision:2}),false);
          assert.ok(transition(s,r));assert.equal(active().length,0);
        }
      }else if(e.releases&&id.startsWith('REC.'))assert.equal(q.active.filter(a=>a.ref===ref).length,0);
      else if(id==='REC.aid_arrival')assert.deepEqual(s.depots.G,{water:192,food:96});
      else if(id==='REC.aid_plan')assert.equal(q.plans[1].food,84);
      else if(id==='REC.support_cancellation')assert.equal(q.plans[1].closed,'cancelled');
      else if(id==='GOV.shelter_access_change')assert.equal(capacityAt(s,'svc.R.rest'),1);
      else if(id==='GOV.local_control_change')assert.equal(q.policy[ref],'대면');
      else if(id==='HLT.hygiene_deterioration')assert.equal(capacityAt(s,ref),0);
      else if(!e.parent)assert.deepEqual(q.records.at(-1).receipt,e.receipt);
      s.t+=1440;
      assert.deepEqual(q.records.slice(0,after.region.records.length),after.region.records);
      assert.equal(q.records.length,after.region.records.length+Number(!!tier&&id!=='PHY.stock_quality_loss'&&!id.startsWith('PHY.')));
    }
  });
}

test('G08 fixed calendars · 16 group slots · no synthetic special, dormant, receipt or aid events',()=>{
  for(const season of ['winter','spring','summer','autumn'])for(let seed=0;seed<40;seed++){
    const {draws,calendar}=firstRegion(seed,season);
    for(const [i,d] of draws.entries()){
      const slot=spec.generation.slots[Math.floor(i/2)];
      assert.equal(d.stage,slot.stage);assert.equal(d.at,slot.applyBoundaryMinute);
    }
    for(const e of calendar)assert.ok(recipes[e.id]||e.id==='thaw'||Object.hasOwn(sky,e.id.slice(4)));
  }
});

test('G08 same entrance · no early observation, duplicate or collateral release, thaw before dry',()=>{
  const s=setup(),a=fixture(s,'REC.assessment_clearance','entry.G');
  const b=physical(s,'PHY.inundation','zone.G.interior',3);
  assert.ok(transition(s,b));
  assert.ok(!transition(s,a));assert.ok(closed(s,'G'));
  const t=setup(),r=fixture(t,'REC.assessment_clearance','entry.G');
  const other=physical(t,'PHY.inundation','zone.G.interior',2);
  assert.ok(transition(t,other));
  assert.ok(!transition(t,{...r,receipt:{...r.receipt,started:r.receipt.started-1}}));
  assert.ok(transition(t,r));assert.ok(!transition(t,r));assert.ok(closed(t,'G'));
  const ref='edge.HP-G',ground=t.region.ground[ref]={snow:true};
  const event={ref,at:t.t,until:t.t+100,sky:'wind',thaw:2880,dry:2880};
  assert.ok(transition(t,{...event,id:'thaw',cause:'thaw'}));
  assert.ok(transition(t,{...event,id:'ENV.dry_period',cause:'dry'}));
  assert.ok(!ground.snow&&ground.wet);
});
test('G08 P1 cost kept, P2 zone restriction preempts P4 handover without moving occupant',()=>{
  const s=setup();s.loc='G';s.t=959;
  const fire=physical(s,'PHY.fire','zone.G.interior',1,960);
  s.calendar=[fire];s.cursor=0;
  const t=campaign.dispatch(s,'claim_service:food:1').state;
  assert.ok(t.body.W<s.body.W&&t.inside&&closed(t,'G'));
  assert.deepEqual(t.bag,s.bag);assert.deepEqual(t.depots,s.depots);
});

test('G08 Q0 keeps the same lot in storage and disallows using it as a ration',()=>{
  let s=setup();s.loc='G';s.t=900;s.npcs.find(n=>n.id==='N04').loc='G';
  const ref='lot.stock.reference.G.dry.1';
  for(let i=0;i<2;i++){
    s.t++;
    assert.ok(transition(s,physical(s,'PHY.stock_quality_loss',ref,3)));
  }
  assert.equal(s.region.quality[ref],0);
  const first=s.ledger.food.find(l=>l.ref===ref);
  assert.equal(first.held['depots.G'],1000);
  const next=campaign.dispatch(s,'claim_service:food:1').state;
  assert.equal(next.ledger.food.find(l=>l.ref===ref).held['depots.G'],1000);
  assert.equal(next.bag.food,s.bag.food+1);
});

test('G08 ordinary review uses five actual operator minutes and a later P2 release',()=>{
  let s=setup();s.loc='G';s.t=912;s.npcs.find(n=>n.id==='N04').loc='G';
  const e=physical(s,'PHY.fire','zone.G.interior',1);
  assert.ok(transition(s,e));
  s.calendar=[];s.cursor=0;
  s.t+=e.duration-1;
  const wait=()=>{s=campaign.dispatch(s,'wait:1').state;};
  wait();
  assert.equal(s.region.inspections[e.cause].started,s.t);
  for(let i=0;i<5;i++){assert.ok(closed(s,'G'));wait();}
  assert.ok(closed(s,'G'));wait();assert.ok(!closed(s,'G'));
  assert.ok(s.region.records.some(r=>r.id==='REC.assessment_clearance'));
});

test('G08 movement receipts belong to the actual trip, and one weather interval has one cause',()=>{
  const s=setup();s.t=720;s.calendar=[];s.cursor=0;
  const end=campaign.dispatch(s,'walk:G').state;
  const travel=end.region.records.filter(r=>r.id==='SOC.departure'||r.id==='SOC.arrival');
  assert.deepEqual(travel.map(r=>[r.id,r.at,r.ref]),[['SOC.departure',s.t,'edge.HP-G'],['SOC.arrival',end.t,'edge.HP-G']]);
  assert.equal(end.loc,'G');assert.equal(end.transit,null);
  for(const season of ['spring','summer','autumn','winter'])for(let seed=0;seed<40;seed++){
    const weather=firstRegion(seed,season).calendar.filter(e=>Object.values(sky).includes(e.sky)&&!['thaw','ENV.dry_period'].includes(e.id));
    for(const [i,event] of weather.entries()){
      if(weather[i+1]?.id===event.id)assert.ok(weather[i+1].at>event.until);
      assert.ok(event.until>event.at);
    }
  }
});
