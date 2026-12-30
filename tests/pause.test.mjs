import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {campaign} from '../src/simulation/campaign.mjs';
import {createAuthority} from '../desktop/authority.mjs';
import {storage} from '../desktop/storage.mjs';

function setup(){
  const path=join(mkdtempSync(join(tmpdir(),'til-intake-')),'world.sqlite');
  const s=campaign.prepare({seed:2026});
  s.t=959;s.loc='G';s.calendar=[];s.depots.G.food=1;
  const n=s.npcs[6];n.loc=n.morning='G';n.hunger=1;n.bag.food=0;
  const store=storage(path);
  store.write(1,0,s);
  store.close();
  return {path,s};
}

const header={slot:1,revision:1};
const load=(revision,extra={})=>({...header,op:'load',revision,...extra});
const request={...header,op:'act',id:'wait:60',requestId:'waiting'};
const lookup={...header,op:'receipt',requestId:'waiting'};
const all={beforeMinute:async()=>true,resume:async()=>true};
const read=path=>{
  const db=storage(path);
  try{return db.read(1);}
  finally{db.close();}
};

test('DRA04 persists the minute before NPC P0, resumes after reopen and awards one original receipt',async()=>{
  const {path,s}=setup();
  const open=createAuthority(path);
  await open(load(1));
  const parked=await open(request,{async beforeMinute(stage,elapsed){
    if(elapsed===0)return true;
    assert.equal(stage.t,960);
    assert.equal(stage.npcs[6].proposal.id,'claim_service:food:1');
    assert.equal(stage.depots.G.food,1);
    assert.equal(stage.npcClaims.food,0);
    return false;
  }});
  assert.equal(parked.paused,true);
  assert.equal(parked.revision,2);
  assert.equal(parked.view.t,960);
  assert.deepEqual(parked.view.actions,[]);
  assert.equal((await open(lookup)).receipt.status,'pending');
  assert.equal(read(path).turn.elapsed,1);
  const restarted=createAuthority(path);
  const hello=await restarted({...header,op:'status'});
  assert.equal(hello.inProgress,true);assert.equal(hello.paused,true);
  await assert.rejects(restarted(load(2),{...all,resume:async()=>false}),/정지/);
  assert.equal(read(path).revision,2);
  const done=await restarted(load(2),all);
  const end=read(path);
  assert.equal(done.paused,false);
  assert.equal(done.revision,3);
  assert.equal(done.completedRequestId,'waiting');
  assert.equal(end.turn,undefined);
  assert.equal(end.state.npcClaims.food,1);
  assert.deepEqual(end.state,campaign.dispatch(s,request.id).state);
  const receipt=await restarted(lookup);
  assert.equal(receipt.receipt.status,'accepted');
  assert.equal(receipt.receipt.revision,3);
  assert.deepEqual(await restarted(request,all),receipt);
  assert.equal(read(path).revision,3);
});

test('DRA04 another pause at a parked boundary cannot debit or commit a new revision',async()=>{
  const {path}=setup();
  const run=createAuthority(path);
  const parked=await run(request,{beforeMinute:async(_s,i)=>i===0});
  const before=read(path);
  await assert.rejects(run({...header,op:'act',revision:2,id:'wait:1',requestId:'second'},all),/이어/);
  const paused=await run(load(2),{...all,beforeMinute:async()=>false});
  assert.equal(paused.paused,true);
  assert.deepEqual(paused,parked);
  assert.deepEqual(read(path),before);
});

test('DRA04 a backup with pending intake cannot reactivate an already completed request',async()=>{
  const {path,s}=setup();
  const run=createAuthority(path);
  await run(request,{beforeMinute:async(_s,i)=>i===0});
  await run({...header,op:'backup',revision:2});
  await run(load(2),all);
  await assert.rejects(run({...header,op:'recover',revision:3}),/최근에 확정/);
  const state=read(path);
  assert.equal(state.revision,3);
  assert.deepEqual(state.state,campaign.dispatch(s,request.id).state);
});
