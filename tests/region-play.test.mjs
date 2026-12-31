import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {campaign} from '../src/simulation/campaign.mjs';
import {auditResources} from '../src/simulation/resources.mjs';
import {DAY,clock} from '../src/simulation/district.mjs';
import {createAuthority} from '../desktop/authority.mjs';
import {storage} from '../desktop/storage.mjs';

const start=seed=>campaign.prepare({reserve:'reserve.long',seed});
const play=(s,...ids)=>ids.reduce((state,id)=>{
  assert.ok(campaign.view(state).actions.some(a=>a.id===id),id+' at '+state.t);
  return campaign.dispatch(state,id).state;
},s);
const enter=['sleep:12','sleep:4','walk:G','access_or_return'];

test('G02 first region · paused SQLite turn matches uninterrupted play at every minute',async()=>{
  const path=join(mkdtempSync(join(tmpdir(),'til-pause-')),'world.sqlite');
  const run=createAuthority(path),initial=start(2),reference=campaign.beginTurn(initial,'wait:60');
  const slot=1;
  await run({slot,revision:0,op:'start',start:initial.start});
  let checked=0;
  const beforeMinute=async(state,elapsed)=>{
    assert.equal(elapsed,checked);
    assert.deepEqual(state,reference.state);
    checked++;
    reference.steps.next();
    return true;
  };
  const stop=await run({slot,revision:1,op:'act',id:'wait:60',requestId:'waiting'},{
    beforeMinute:(state,i)=>i===23?false:beforeMinute(state,i),
  });
  assert.ok(stop.paused);
  assert.equal(stop.view.t,23);
  const request={slot,revision:stop.revision,op:'load'};
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal((await run({...request,op:'receipt',requestId:'waiting'})).receipt.status,'pending');
  await assert.rejects(run(request,{resume:async()=>false}),/정지/);
  const done=await run(request,{resume:async()=>true,beforeMinute});
  assert.equal(checked,60);
  assert.deepEqual(done.view,campaign.view(reference.state));
  const db=storage(path);
  try{assert.deepEqual(db.read(slot).state,reference.state);}finally{db.close();}
});

test('G03 first region · real queue, late response and paused SQLite restart',async()=>{
  const path=join(mkdtempSync(join(tmpdir(),'til-queue-')),'world.sqlite');
  let run=createAuthority(path),revision=0;
  const request=async(op,fields={})=>{
    const result=await run({op,slot:1,revision,...fields});
    revision=result.revision;
    return result.view;
  };
  await request('start',{start:start(2).start});
  for(const id of enter)await request('act',{id});
  const queued=await request('load');
  assert.equal(queued.event.id,'SOC.coercion_loss');
  assert.ok(!('actor' in queued.event));
  const paused=await request('act',{id:'wait:joint'});
  assert.ok(paused.body.W<queued.body.W);
  assert.deepEqual(paused.job,{elapsed:1,reserved:1,response:null});
  const read=()=>{const db=storage(path);try{return db.read(1).state;}finally{db.close();}};
  const before=read();
  assert.equal(before.job.participants[1],'B1.1');
  run=createAuthority(path);
  assert.ok((await run({op:'status',slot:1,revision})).paused);
  assert.deepEqual(await request('load'),paused);
  await request('act',{id:'resist'});
  const mid=read();
  for(const key of ['accepted_seq','reserved','roll','opportunity','participants'])
    assert.deepEqual(mid.job[key],before.job[key]);
  assert.equal(mid.job.joined,queued.t+1);
  await assert.rejects(request('act',{id:'withdraw'}));
  const end=await request('act',{id:'resist'});
  assert.equal(end.t,queued.t+3);
  assert.equal(end.job,null);
  assert.deepEqual(read(),play(start(2),...enter,'wait:joint','resist','resist'));
  assert.equal(read().region.records.at(-1).receipt.action,'resist');
  const crowd=play(start(2),'eat',...enter);
  assert.equal(campaign.view(crowd).event.id,'SOC.group_conflict');
  assert.equal(play(crowd,'withdraw','withdraw','withdraw').region.records.at(-1).receipt.action,'withdraw');
});

test('G17 first region · two more minutes without water preempt the same final handover',()=>{
  const approach=play(start(4),'sleep:12','sleep:12','sleep:4','relocate_asset:food:1','eat',
    'sleep:4','sleep:4','walk:G',...Array(4).fill('wait:60'),'wait:15',...Array(4).fill('wait:1'));
  for(const early of [false,true]){
    const mid=play(approach,...(early?['wait:1','wait:1']:[]),'access_or_return','handover:yield','handover:yield');
    assert.ok(mid.job.roll<15&&mid.job.elapsed===2&&mid.body.H>0);
    const end=play(mid,'handover:yield');
    assert.equal(end.t,mid.t+1);
    assert.equal(end.outcome,'DEAD');
    assert.deepEqual(end.cause,[early?'탈수':'몸싸움']);
    assert.equal(end.bag.food,early?1:0);
    assert.equal(end.community.food,early?0:1);
    assert.equal(end.region.records.filter(r=>r.id==='SOC.coercion_loss').length,early?0:1);
    assert.deepEqual(campaign.restore(campaign.save(end)),end);
    assert.throws(()=>campaign.dispatch(end,'wait:1'));
    auditResources(end);
  }
});

function homeChoice(v){
  if(!v.worn)return 'wear_or_remove';
  if(v.body.W<3600)return v.bag.water?'drink':'drink:large';
  if(v.body.N<3600&&v.bag.food)return 'eat';
  if(v.bag.food<2&&v.actions.some(a=>a.id==='relocate_asset:food:5'))return 'relocate_asset:food:5';
  if(v.body.N<3600)return ['eat:can','eat:pouch','eat:retort','eat:snack'].find(id=>v.actions.some(a=>a.id===id));
  return 'sleep:12';
}

test('first region · four finite batches, cancellation, delay and no reroll after replay',()=>{
  let s=start(9);
  while(s.t<47*DAY&&!s.outcome){
    const v=campaign.view(s);
    s=play(s,v.event?'pass':homeChoice(v));
    auditResources(s);
  }
  assert.ok(!s.outcome);
  const records=s.region.records.filter(r=>r.id.startsWith('REC.aid_')||r.id==='REC.support_cancellation');
  assert.deepEqual(records.filter(r=>r.id==='REC.aid_plan').map(r=>r.at),[14,18,30,42].map(d=>d*DAY));
  assert.equal(records.length,8);
  assert.ok(records.some(r=>r.id==='REC.support_cancellation'));
  assert.ok(records.some(r=>r.id==='REC.aid_arrival'&&r.at===([16,20,32,44][r.receipt.batch-1]+2)*DAY));
  for(const [item,amount] of [['food',84000],['water',84000]]){
    const lots=s.ledger[item].filter(l=>l.origin.startsWith('aid.'));
    assert.equal(lots.length,4);
    for(const l of lots){
      assert.equal(l.amount,amount);
      assert.equal(l.held[l.origin]??0,s.region.plans[l.origin.slice(4)].closed==='cancelled'?amount:0);
    }
  }
  assert.deepEqual(campaign.restore(campaign.save(s)),s);
});

test('G01 G02 G06 first region · independent minute boundaries through actual delivery and claim',async t=>{
  let a=start(2),b=start(2),minutes=0,pauses=0;
  const cards=new Set();
  async function act(id){
    assert.ok(campaign.view(a).actions.some(x=>x.id===id),id+' at '+a.t);
    const left=campaign.beginTurn(a,id),right=campaign.beginTurn(b,id);
    a=left.state;b=right.state;
    for(;;){
      const at=a.t,one=left.steps.next();
      if(!one.done&&a.t%3600===1){
        const snapshot=structuredClone(b);
        campaign.view(b);campaign.save(b);
        await new Promise(resolve=>setTimeout(resolve,1));
        assert.deepEqual(b,snapshot);
        pauses++;
      }
      const two=right.steps.next();
      assert.deepEqual(one,two);
      assert.deepEqual(a,b);
      assert.ok(a.t-at===1||one.done&&a.t===at);
      minutes+=a.t-at;
      auditResources(a);
      if(one.done)break;
    }
    while(campaign.view(a).event){
      const v=campaign.view(a);
      cards.add(v.event.id);
      await act(v.actions.some(x=>x.id==='pass')?'pass':'withdraw');
    }
  }
  for(const id of ['pour','drink:flask','switch_light','wait:15','switch_light'])await act(id);
  // Give the on-duty neighbor enough supplies to be alive when aid arrives.
  for(const id of [...enter,'contact:N04'])await act(id);
  for(let trip=0;trip<2;trip++){
    for(const [item,n] of [['water',10],['food',10],...(trip?[['food',5],['water',5]]:[])]){
      await act('claim_service:'+item+':'+n);
      for(let i=0;i<n;i++)await act('handover:'+item+':N04');
    }
    await act('walk:HP');await act('access_or_return');
    if(!trip){
      while(a.t<9200)await act(homeChoice(campaign.view(a)));
      while(clock(a.t)<540||clock(a.t)>800)await act('sleep:1');
      await act('walk:G');await act('access_or_return');
    }
  }
  while(a.t<21500)await act(homeChoice(campaign.view(a)));
  await act('relocate_asset:water:5');
  await act('walk:G');await act('access_or_return');
  while(a.t<18*DAY&&!cards.has('REC.aid_distribution')){
    const v=campaign.view(a);
    if(v.body.W<3600&&v.bag.water)await act('drink');
    else if(v.body.N<3600&&v.bag.food)await act('eat');
    else if(a.t>=16*DAY&&v.actions.some(x=>x.id==='claim_service:food:5'))await act('claim_service:food:5');
    else await act('sleep:4');
  }
  assert.ok(cards.has('REC.aid_arrival')&&cards.has('REC.aid_distribution'));
  const claim=a.region.records.find(r=>r.id==='REC.aid_distribution');
  assert.ok(claim.receipt.quantity>0&&claim.receipt.quantity<=5);
  assert.equal(a.ledger.food.find(l=>l.origin==='aid.1').held.P,claim.receipt.quantity*1000);
  assert.equal(minutes,a.t);assert.ok(pauses>0);
  assert.deepEqual(campaign.restore(campaign.save(a)),a);
  const totals=auditResources(a);
  for(const channel of ['mL','gameKcal','q'])assert.ok(totals[channel].spent>0);
  assert.ok(totals.gameKcal.lost>0);
  await act('abandon');
  for(const state of [a,b]){
    assert.equal(state.outcome,'ABANDONED');
    assert.throws(()=>campaign.dispatch(state,'wait:1'));
    assert.equal(state.t,minutes);
  }
  t.diagnostic('game kcal lost '+totals.gameKcal.lost);
  t.diagnostic(minutes+' paired minutes, '+pauses+' real waits, '+a.journal.length+' commands');
});
