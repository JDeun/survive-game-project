import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {campaign} from '../src/simulation/campaign.mjs';
import {authorize} from '../src/simulation/commands.mjs';
import {admit,propose} from '../src/simulation/neighbors.mjs';
import {createAuthority} from '../desktop/authority.mjs';

test('DRA23 every operation rejects extra keys and stale/forged epochs before execution',async()=>{
  const run=createAuthority(join(mkdtempSync(join(tmpdir(),'til-authority-')),'game.sqlite'),{strict:true});
  const base={slot:1,revision:0},session=await run({...base,op:'status'});
  const start={name:'정민재',seed:1,season:'winter',reserve:14,prep:{}};
  const first=await run({...base,engineEpoch:session.engineEpoch,sessionEpoch:session.sessionEpoch,requestId:'first',op:'start',start});
  const current={slot:1,revision:1,engineEpoch:first.engineEpoch,sessionEpoch:first.sessionEpoch};
  for(const [op,payload] of Object.entries({status:{},start:{start},import:{raw:'{}'},act:{id:'wait:1'},load:{},backup:{},
    export:{},recover:{},health:{},geometry:{},receipt:{},delete:{},ask:{npc:'N04',question:'안녕하세요'}})){
    const request={...current,op,...payload,requestId:'probe'};
    for(const extra of [{engineEpoch:'fake'},{sessionEpoch:'fake'},{actor:'N04'},{sql:'DROP TABLE saves'},{path:'../../world.sqlite'},{nativeRevision:99}])
      await assert.rejects(run({...request,...extra}));
  }
  for(const [i,id] of ['../authority','wait:1; SELECT 1','N04:claim_service:food:1','claim_service:food:1:1'].entries())
    await assert.rejects(run({...current,requestId:'bad'+i,op:'act',id}));
  const check=await run({...current,op:'load',requestId:'verify'});
  assert.deepEqual(check.view,first.view);
});

test('DRA23 bound NPC proposals and P use the same closed command and ration guards',()=>{
  const s=campaign.prepare();s.t=960;s.loc='G';
  const n=s.npcs[0];n.loc='G';n.hunger=1;n.bag.food=0;
  n.observation={at:s.t,loc:'G',open:true,food:1};propose(n,s.t);s.hasProposals=true;
  const p=n.proposal;
  for(const patch of [{actor:'P'},{actor:'N02'},{engineEpoch:'spoof'},{sessionEpoch:'fake'},{available:true},
    {id:3},{id:'claim_service:food:10'},{id:'claim_service:food:1; SELECT 1'},{id:'../../db'},{loc:'R'},{expires:9999},{at:959}]){
    const copy=structuredClone(s);
    const who=copy.npcs[0];Object.assign(who.proposal,patch);
    admit(copy,false);
    assert.deepEqual(copy.depots,s.depots);assert.equal(who.lastReceipt.status,'rejected');
    assert.equal(copy.nextSeq,s.nextSeq);
    assert.ok(!authorize(s,s,{...p,actor:'P',...patch},[]));
  }
  s.effects.supply={until:999,target:'G'};
  assert.throws(()=>campaign.dispatch(s,p.id));
  admit(s,false,()=>true);assert.equal(n.lastReceipt.status,'rejected');
});

test('closed slots reject import and a portable journal cannot grant its own 750 mL unlock',async()=>{
  const path=join(mkdtempSync(join(tmpdir(),'til-import-')),'world.sqlite');
  const run=createAuthority(path);
  const base={slot:1,revision:0};
  const start=campaign.prepare({reserve:'reference.HP'}).start;
  const upgraded=campaign.prepare({...start,prep:{empty750:1,full500:0}},{unlocked:true});
  const raw=campaign.save(upgraded);
  assert.throws(()=>campaign.restore(raw),/예산/);
  assert.deepEqual(campaign.restore(raw,{unlocked:true}),upgraded);
  await assert.rejects(run({...base,op:'import',raw}),/예산/);
  await run({...base,op:'start',start});
  const backup=await run({...base,op:'export',revision:1});
  await run({...base,op:'act',id:'abandon',revision:1});
  await assert.rejects(run({...base,op:'import',...backup,revision:2,requestId:'revive'}),/종료/);
  assert.equal((await run({...base,op:'receipt',requestId:'revive'})).receipt.status,'rejected');
  assert.equal((await run({...base,op:'load',revision:2})).view.outcome,'ABANDONED');
  const ended=await run({...base,op:'export',revision:2});
  await assert.rejects(run({...base,op:'import',slot:2,...ended}),/종료/);
});
