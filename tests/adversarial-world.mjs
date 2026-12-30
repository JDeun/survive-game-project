import test from 'node:test';
import assert from 'node:assert/strict';
import {campaign} from '../src/simulation/campaign.mjs';
import {createEngine} from '../src/simulation/core.mjs';
import {activate,catalogue} from '../src/simulation/incidents.mjs';
import {injure} from '../src/simulation/actions.mjs';
import {DAY,DEADLINE,places,routes,seasons,weight} from '../src/simulation/district.mjs';
import {diagram,mapState} from '../prototype/map.mjs';
import {endingArtwork,incidentVehicles,vehicleArtwork} from '../prototype/artwork.mjs';
import registry from '../docs/research-data/current-action-event-binding-review-v0.1-2026-12-08.json' with {type:'json'};
import evacuation from '../scenarios/winter-evacuation-demo.json' with {type:'json'};
import {nextChoice} from './campaign-route.mjs';
import {act,at,has,invariant,reject,start,total,view} from './adversarial-helpers.mjs';

function terminal(s,outcome,real=true){
  assert.equal(s.outcome,outcome);
  invariant(s);
  const {receipt:r,actions}=view(s);
  assert.deepEqual(actions,[]);
  assert.deepEqual([r.outcome,r.at,r.location,r.transit,r.grams,r.turns,r.inventory,r.stats],
    [outcome,s.t,s.loc,s.transit,weight(s),s.journal.length,s.bag,s.stats]);
  assert.equal(!!r.causes.length,outcome==='DEAD');
  reject(s,'wait:1','abandon','meal','walk:G','pass','search',...s.journal.slice(-1));
  if(real){
    const copy=campaign.restore(campaign.save(s));
    assert.deepEqual(copy,s);
    assert.deepEqual(view(copy).receipt,r);
    reject(copy,'wait:15','abandon');
  }
}
test('four real campaign endings, replay and terminal priority at the boundary',()=>{
  const cases={ABANDONED:act(start(),'search','abandon')};
  for(const outcome of ['DEAD','SURVIVED','SURVIVED_IN_TRANSIT']){
    const transit=outcome==='SURVIVED_IN_TRANSIT';
    let s=start({reserve:transit?64:14});
    while(!s.outcome && s.journal.length<750){
      let id=nextChoice(view(s));
      if(!s.pending.length){
        if(outcome==='DEAD')id=has(s,'sleep:12')?'sleep:12':'wait:60';
        if(transit && has(s,'sort_stock'))id='sort_stock';
        if(transit && DEADLINE-s.t<=720){
          const left=DEADLINE-s.t-1;
          id=left===0?'walk:G':'wait:'+(left>=60?60:left>=15?15:1);
        }
      }
      s=act(s,id);
    }
    cases[outcome]=s;
  }
  assert.deepEqual(new Set(Object.keys(cases)),new Set(Object.keys(endingArtwork)));
  for(const [outcome,s] of Object.entries(cases))terminal(s,outcome);
  const edge=at('HP',DEADLINE-1);
  terminal(act(edge,'wait:1'),'SURVIVED',false);
  terminal(act(edge,'walk:G'),'SURVIVED_IN_TRANSIT',false);
  terminal(act(edge,'abandon'),'ABANDONED',false);
  Object.assign(edge.body,{H:12,W:0});
  terminal(act(edge,'drink'),'DEAD',false);
  assert.equal(act(edge,'drink').bag.water,edge.bag.water);
});

test('real demo evacuation at open and last admissible departure with immutable ending',()=>{
  const e=createEngine(evacuation);
  const initial=e.prepare([['g','gloves',0,0],['m','mat',1,0]]);
  for(const t of [180,350]){
    let s=initial;
    for(const edge of ['HM','GM'])s=e.dispatch(s,{type:'move',edge}).state;
    s=e.dispatch(s,{type:'wait',minutes:t-s.t}).state;
    const end=e.dispatch(s,{type:'evacuate'}).state;
    assert.equal(end.outcome,'EVACUATED');
    assert.equal(end.t,t+10);
    const copy=e.restore(e.save(end));
    assert.deepEqual(e.view(copy),e.view(end));
    for(const command of [{type:'evacuate'},{type:'abandon'},{type:'wait',minutes:1}])
      assert.throws(()=>e.dispatch(copy,command));
  }
});

test('all authored purposes and additional command families execute, repeat or reject atomically',()=>{
  const s=start({reserve:64}), shop=at('C'), hall=at('G'), injured=at('HP'), packed=start(),bad=start();
  Object.assign(hall.npcs[3],{met:true,trust:3});
  Object.assign(hall.npcs[0],{loc:'G',met:true,trust:3});hall.companion='N01';
  injure(injured,1,'trauma','test');
  packed.bag.pouch=1;packed.power.light=0;packed.batteries[0].spent=120;
  bad.bag.produce=1;bad.lots.produce.exposure=bad.lots.produce.limit;
  const car=act(start(),'search','relocate_asset:scissors:1');
  car.car.condition=50;
  const fixtures=[s,hall,act(hall,'promise:N04'),shop,act(shop,'offer:1'),act(shop,'offer:1','wait:trade'),injured,car,
    packed,act(packed,'pack:pouch:cell'),bad,act(start(),'walk:G')];
  for(const id of ['SOC.group_conflict','SOC.cooperation','SOC.coercion_loss','ENV.cold']){
    const event=start();activate(event,{id,target:null});fixtures.push(event);
  }
  const found=new Set(), variants=new Set();
  for(const state of fixtures)for(const {id} of view(state).actions){
    const stem=id.split(':')[0];
    // Sample one NPC per operation here. The roster is walked independently below.
    const variant=id.replace(/:(N\d+|B\d\.\d)$/,':npc');
    if(variants.has(variant))continue;
    variants.add(variant);found.add(stem);
    const blocked=state.pending.length?start():fixtures.at(-1);
    reject(state,id+':-1',id+':0',id+':9007199254740992');
    if(id!=='abandon')reject(blocked,id);
    let cursor=state;
    for(let i=0;i<4;i++){
      if(!has(cursor,id)){reject(cursor,id);break;}
      const next=act(cursor,id);
      invariant(next,cursor);
      cursor=next;
    }
    for(const t of [359,DAY-1,DEADLINE-1]){
      const edge={...state,t};
      if(has(edge,id))invariant(act(edge,id),edge);
      else reject(edge,id);
    }
  }
  const extras='abandon pass treat setup meal pack unpack discard sort_stock refuel repair drive invite request offer promise cancel_promise'.split(' ');
  const expected=new Set([...registry.actions.map(a=>a.id.slice(7)),...extras]);
  assert.equal(expected.size,43);assert.deepEqual(found,expected);
  console.log('command families',found.size,'distinct samples',variants.size);
});

test('51 incidents, every offered response with and without resources, competing effects',()=>{
  const seen=new Set(),art=new Set();
  for(const id of Object.keys(catalogue))for(const empty of [false,true]){
    const s=at('G');
    if(empty){
      s.bag.food=s.bag.water=s.power.radio=s.power.light=0;
      for(const b of s.batteries)b.spent=120;
      s.depots.G.food=0;s.inside=false;
    }else if(id==='REC.aid_distribution')s.shipments=1;
    const target=['fire','close','block','hazard','restrict','hold'].includes(catalogue[id][2])?'G':null;
    activate(s,{id,target});
    const v=view(s);
    assert.equal(v.event.id,id);
    for(const e of v.notices)assert.equal(e.id,id);
    for(const text of [v.event.heading,v.event.body])assert.doesNotMatch(text,/NaN|undefined/);
    if(incidentVehicles[id])art.add(incidentVehicles[id]);
    const choices=v.actions.filter(a=>a.group==='event');
    assert.ok(choices.length>=2);
    for(const option of choices){
      let next=act(s,option.id);
      invariant(next,s);
      assert.equal(next.t,s.t+option.minutes);
      while(next.job) next=act(next,next.job.response??'withdraw');
      assert.equal(next.pending.length,0);
      assert.doesNotMatch(next.log[0].text,/undefined|NaN/);
      assert.ok(has(next,'wait:1'));
      seen.add(id+'/'+option.id);
    }
  }
  assert.equal(Object.keys(catalogue).length,51);
  assert.deepEqual(art,new Set(Object.keys(vehicleArtwork)));
  console.log('unique incident-choice pairs',seen.size);
  const overlap=at('G');overlap.depots.G.food=1;
  activate(overlap,{id:'REC.aid_distribution',target:null});
  overlap.calendar=[{at:901,id:'PHY.stock_quality_loss',target:null}];
  const end=act(overlap,'handover:relief');
  invariant(end,overlap);assert.equal(end.community.food,0);
  assert.equal(end.pending[0].id,'PHY.stock_quality_loss');
  const exit=at('G');injure(exit,2,'cold','test');
  Object.assign(exit.injury,{stable:true,warmed:true});
  activate(exit,{id:'PHY.fire',target:'G'});
  assert.ok(!exit.inside&&!exit.injury.stable&&!exit.injury.warmed);
});

function routeTo(target,from='HP',previous=null){
  if(from===target)return [];
  for(const edge of routes){
    const to=edge.a===from?edge.b:edge.b===from?edge.a:null;
    if(!to||to===previous)continue;
    const path=routeTo(target,to,from);
    if(path)return ['walk:'+to,...path];
  }
}
test('visit the 13 places in real play, return by all 12 routes, check knowledge and abuse',()=>{
  const first=start(), initial=mapState(view(first));
  assert.equal(initial.nodes.W,'undiscovered');
  assert.ok(!diagram(view(first)).includes(places.W[0]));
  assert.equal(mapState(view(act(first,'radio:C'))).nodes.W,'hearsay');
  const traversed=new Set();
  for(const loc of Object.keys(places)){
    const path=routeTo(loc);
    let s=first;
    for(const dest of [...path.map(x=>x.slice(5)),...['HP',...path.map(x=>x.slice(5))].reverse().slice(1)]){
      assert.ok(['known','observed'].includes(mapState(view(s)).nodes[dest]));
      traversed.add(s.loc+'>'+dest);
      s=act(s,'walk:'+dest);
      assert.equal(s.loc,dest);assert.equal(mapState(view(s)).nodes[dest],'observed');
      assert.ok(diagram(view(s)).includes(places[dest][0]));
    }
    assert.equal(s.loc,'HP');
    assert.deepEqual(campaign.restore(campaign.save(s)),s);
  }
  assert.equal(traversed.size,24);
  for(const {a,b} of routes)for(const [from,to] of [[a,b],[b,a]]){
    const s=at(from),id='walk:'+to;
    const duration=state=>view(state).actions.find(a=>a.id===id).minutes;
    const healthy=duration(s);
    s.body.S=0;injure(s,2,'trauma','test');s.bag.water=10;
    assert.ok(duration(s)>healthy);
    invariant(act(s,id),s);
    s.bag.water=100;reject(s,id);s.bag.water=2;
    activate(s,{id:'PHY.passage_blocked',target:to});
    reject(act(s,'pass'),id,'drive:'+to);
  }
});

test('every resident reached by walking home after 19:00, met and tested for reciprocal transfers',()=>{
  const base=act(start(),'wait:60');
  assert.equal(base.npcs.length,25);
  for(const n of base.npcs){
    const id=n.id,home=act(base,...routeTo(n.home));
    const contact='contact:'+id,give='handover:water:'+id,ask='request:water:'+id;
    assert.ok(view(home).people.some(p=>p.id===id && p.trust===null),id);
    reject(home,give,ask,'assist:'+id);
    let s=act(home,contact,contact,'assist:'+id);
    const actor=state=>state.npcs.find(p=>p.id===id);
    assert.equal(actor(s).trust,2);
    reject(s,'assist:'+id,'offer:'+id);
    const before=s.morale;
    for(let i=0;i<5;i++){
      const sent=act(s,give);
      assert.equal(actor(sent).bag.water,actor(s).bag.water+1);
      assert.equal(sent.bag.water,s.bag.water-1);
      const back=act(sent,ask);
      assert.equal(total(back,'water'),total(s,'water'));assert.deepEqual(back.bag,s.bag);
      s=back;
    }
    assert.equal(s.morale,before+5);
    assert.deepEqual(campaign.restore(campaign.save(s)),s);
    s=act(s,'handover:food:'+id,'handover:food:'+id);
    assert.equal(actor(s).trust,5);reject(s,'handover:food:'+id);
    actor(s).trust=-5;
    reject(s,ask,'nonconsensual_transfer:'+id,'invite:'+id);
    assert.equal(actor(act(s,contact)).trust,-5);
    actor(s).busyUntil=s.t+60;
    reject(s,give,contact);
  }
  const escort=at('R',59);
  Object.assign(escort.npcs.at(-1),{loc:'R',met:true,trust:3});
  escort.companion='N09';escort.calendar=[{at:60,id:'SOC.departure',target:null}];
  escort.rng=1997; // draw 1 falls between the accompanied and solo risk thresholds
  const moved=act(escort,'travel_together:G');
  assert.equal(moved.body.I,1);
  assert.deepEqual(moved.body,act(escort,'walk:G').body);
  assert.equal(moved.npcs.at(-1).loc,'R');
  assert.equal(moved.npcs.at(-1).trust,3);
});

test('season-specific nights, blackout during search, exact battery and deadline boundaries',()=>{
  for(const season in seasons){
    const s=start({season});s.t=55;
    assert.ok(act(s,'search').car.found);
    s.t=56;reject(s,'search');
    s.t=359;assert.equal(act(s,'wait:1').t,360);
    s.t=719;reject(s,'search');assert.ok(has(act(s,'wait:1'),'search'));
    s.t=100;s.lit=true;s.power.light=5;s.batteries[0].spent=115;
    const done=act(s,'search');
    assert.equal(done.power.light,0);assert.equal(done.lit,false);assert.ok(done.car.found);
    s.power.light=4;reject(s,'search');
    s.t=DEADLINE-2;assert.equal(act(s,'sleep:12').t,DEADLINE);
  }
  const s=start();s.calendar=[{at:2,id:'SVC.power_interruption',target:null}];
  const cut=act(s,'search');
  assert.equal(cut.t,2);assert.deepEqual(cut.searched,[]);assert.equal(cut.car.found,false);
  assert.ok(act(cut,'switch_light:event','search').car.found);
});
