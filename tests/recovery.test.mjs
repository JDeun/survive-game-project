import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readFileSync,writeFileSync,mkdtempSync,renameSync,readdirSync,existsSync} from 'node:fs';
import {storage} from '../desktop/storage.mjs';
import {nativeGate} from '../desktop/native.mjs';
import {frames,hash,profilePath} from '../desktop/recovery.mjs';
import {createAuthority} from '../desktop/authority.mjs';
import {campaign} from '../src/simulation/campaign.mjs';
const file=()=>join(mkdtempSync(join(tmpdir(),'til-barrier-')),'world.sqlite');
const start=campaign.prepare({seed:2026,name:'남겨선안될이름'}).start;
const req={op:'start',slot:1,revision:0,start,requestId:'first'};
const status={op:'status',slot:1,revision:0};
const epoch=({engineEpoch,sessionEpoch})=>({engineEpoch,sessionEpoch});

test('G04 G18 accepted, rejected and deleted profile receipts are historical only',async()=>{
  const path=file(),run=createAuthority(path);
  const first=await run(req);assert.equal(first.view.t,0);
  const rejected={...req,requestId:'invalid',revision:1,start:{...start,name:''}};
  await assert.rejects(run(rejected));
  const resume={op:'load',slot:1,revision:1,requestId:'resume'};
  await run(resume);
  const terminal=await run({op:'act',slot:1,revision:1,id:'abandon',requestId:'stop'});
  assert.ok(terminal.view.receipt);
  await run({op:'load',slot:1,revision:2,requestId:'review'});
  const del={op:'delete',slot:1,revision:2,requestId:'remove'};
  await run(del);
  const after=createAuthority(path);
  for(const r of [req,rejected,resume,del]){
    const historic=await after(r);
    assert.deepEqual(Object.keys(historic),['receipt','historical']);
    assert.equal(historic.receipt.status,r===rejected?'rejected':'accepted');
    assert.equal(historic.receipt.requestId,r.requestId);
    assert.ok(!JSON.stringify(historic).includes(start.name));
  }
  await assert.rejects(after({...req,start:{...start,name:'다른 사람'}}),/다른 내용/);
  assert.equal((await after(status)).hasSave,false);
  const next=await after({...req,requestId:'new'});
  assert.deepEqual(next.view.reports,[]);
  assert.ok(!(await after(resume)).view);
  assert.deepEqual((await after({op:'load',revision:1,slot:1})).view,next.view);
});

test('DRA04 lower native revisions, obsolete windows, pause before busy and positive state only permits resume',()=>{
  const gate=nativeGate(),{binding}=gate.state();
  assert.ok(gate.resume(binding,0));
  assert.ok(gate.update(binding,4,false));
  assert.ok(!gate.update(binding,3,true));
  assert.throws(()=>gate.check(binding,'act',true),/정지/);
  assert.ok(gate.update(binding,5,true));
  assert.equal(gate.state().paused,true);
  assert.ok(!gate.resume(binding,4));assert.ok(gate.resume(binding,5));
  const next=gate.bind();assert.ok(next.paused);
  assert.throws(()=>gate.check(binding,'act',false),/닫힌/);
  assert.equal(gate.update(binding,99,true),false);
});

test('DRA06 DRA11 DRA23 restart and restore replace sessions, reject stale input and retain minimal receipt',async()=>{
  const path=file(),run=createAuthority(path,{strict:true});
  const initial=await run(status);assert.ok(initial.paused);
  const started=await run({...req,...epoch(initial)});
  const command={...epoch(started),slot:1,revision:1,op:'act',id:'wait:15',requestId:'turn'};
  await run({...epoch(started),op:'backup',slot:1,revision:1});
  await run(command);
  const resumed=await run({...epoch(started),op:'recover',slot:1,revision:2});
  assert.ok(resumed.paused);assert.notEqual(resumed.sessionEpoch,started.sessionEpoch);
  await assert.rejects(run(command),/닫힌/);
  const next=createAuthority(path,{strict:true}),current=await next(status);
  assert.ok(current.paused);assert.notEqual(current.engineEpoch,started.engineEpoch);
  await assert.rejects(next(command),/이전/);
  await assert.rejects(next({...command,...epoch(current),requestId:'other'}),/정지/);
  const receipt=await next({...epoch(current),slot:1,revision:0,op:'receipt',requestId:'turn'});
  assert.equal(receipt.receipt.revision,2);assert.ok(receipt.historical);
  const loaded=await next({...epoch(current),slot:1,op:'load',revision:current.revision,requestId:'load'});
  assert.equal(loaded.view.t,0);assert.equal(loaded.view.npcs,undefined);
  for(const r of [{op:'nativeState.update'},{op:'load',sql:'x'},{op:'act',id:'wait:15',actor:'N04'},{op:'load',slot:9}])
    await assert.rejects(next({...command,...epoch(current),...r}));
});

function crash(path,phase,op='act'){
  const result=spawnSync(process.execPath,['--input-type=module','-e',`
    import {createAuthority} from './desktop/authority.mjs';
    const [path,phase,op]=process.argv.slice(1);
    const run=createAuthority(path,{checkpoint:key=>{if(key===phase)process.kill(process.pid,'SIGKILL');}});
    await run({op,slot:1,revision:1,requestId:'crash',...(op==='act'?{id:'wait:15'}:{})});
    if(phase==='after-ack')process.kill(process.pid,'SIGKILL');
  `,path,phase,op]);
  assert.equal(result.signal,'SIGKILL',String(result.stderr));
}

test('DRA08 process interruption before/after COMMIT, both log append/sync, anchor and ACK',async()=>{
  for(const phase of ['before-commit','after-commit','profile-append','profile-sync','global-append','global-sync','anchor','before-ack','after-ack']){
    const path=file();await createAuthority(path)(req);
    crash(path,phase);
    const store=storage(path),ok=phase!=='before-commit';
    assert.equal(store.status().blocked,false,phase+' '+store.status().failure);
    assert.equal(store.read(1).state.t,ok?15:0);
    assert.equal(store.receipt('crash')?.revision,ok?2:undefined);
    const snapshot=[path,path+'.control.log'].map(p=>hash(readFileSync(p)));
    store.close();
    const again=storage(path);assert.equal(again.read(1).state.t,ok?15:0);again.close();
    assert.deepEqual([path,path+'.control.log'].map(p=>hash(readFileSync(p))),snapshot);
    console.log(phase,snapshot,ok?'receipt 2':'no receipt');
  }
});

test('DRA09 partial tails, wrong anchors, middle corruption and missing published names preserve all bytes',async()=>{
  for(const phase of ['partial','middle','anchor','missing','global','profile-tail','backup']){
    const path=file(),db=storage(path);db.write(1,0,campaign.prepare());await db.backup();db.close();
    const log=path+'.control.log',profile=profilePath(path,frames(log)[1].payload.epoch);
    if(phase==='anchor'){
      const edit=new DatabaseSync(path);edit.exec("UPDATE recovery SET head='wrong'");edit.close();
    }else if(phase==='missing')renameSync(profile,profile+'.hidden');
    else if(phase==='global')renameSync(log,log+'.hidden');
    else if(phase==='backup')renameSync(path+'.backup',path+'.hidden');
    else {
      const target=phase==='profile-tail'?profile:log;
      const bytes=readFileSync(target);
      if(phase==='middle'){bytes[Math.floor(bytes.length/2)]^=1;writeFileSync(target,bytes);}
      else writeFileSync(target,bytes.subarray(0,-1));
    }
    const hashes=()=>readdirSync(join(path,'..')).sort().map(name=>[name,hash(readFileSync(join(path,'..',name)))]);
    const before=hashes(),bad=storage(path);
    assert.ok(bad.status().blocked,phase);assert.throws(()=>bad.read(1));
    assert.deepEqual(hashes(),before);
  }
});

test('DRA10 injected log and publication errors never ACK, preservation on failed restore rename',async()=>{
  for(const phase of ['profile-append','profile-sync','global-append','global-sync','backup-publish','restore-rename']){
    const path=file(),db=storage(path);db.write(1,0,campaign.prepare());await db.backup();db.close();
    const before=hash(readFileSync(path+'.backup'));
    const store=storage(path,{checkpoint:k=>{if(k===phase)throw Error('EIO '+phase);}});
    if(phase==='restore-rename')await assert.rejects(store.recover(),/EIO/);
    else if(phase==='backup-publish')await assert.rejects(store.backup(),/EIO/);
    else {
      assert.throws(()=>store.write(1,1,campaign.dispatch(store.read(1).state,'wait:15').state),/EIO/);
      assert.throws(()=>store.read(1));
    }
    assert.equal(hash(readFileSync(path+'.backup')),before);
    if(phase==='restore-rename')assert.ok(readdirSync(join(path,'..')).some(f=>f.includes('.preserved-')));
  }
});

test('DRA12 durable retirement survives every cleanup interruption and sanitizes both copies',async()=>{
  for(const phase of ['retired','delete-db','delete-profile','delete-copies']){
    const path=file(),run=createAuthority(path);
    await run(req);
    await run({...req,slot:2,requestId:'other',start:{...start,name:'보관할기록'}});
    await run({op:'backup',slot:1,revision:1});
    const profile=profilePath(path,frames(path+'.control.log')[1].payload.epoch);
    crash(path,phase,'delete');
    const store=storage(path);
    assert.ok(!store.status().blocked,store.status().failure);
    assert.equal(store.receipt('crash').op,'delete');
    assert.equal(store.read(1).state,null);assert.equal(store.read(2).state.start.name,'보관할기록');
    assert.ok(!existsSync(profile));store.close();
    for(const suffix of ['','.backup','.second','.control.log'])assert.ok(!readFileSync(path+suffix).includes(Buffer.from(start.name)));
    const reopened=storage(path);
    await reopened.recover();
    assert.equal(reopened.read(1).state,null);
    assert.equal(reopened.read(2).state.start.name,'보관할기록');reopened.close();
  }
});

test('DRA06 one automatic recovery per process per rolling minute',async()=>{
  const {crashLimit}=await import('../desktop/native.mjs');
  const renderer=crashLimit(),utility=crashLimit();
  assert.ok(renderer(100)&&utility(100));
  assert.ok(!renderer(60099)&&!utility(60099));
  assert.ok(renderer(60100)&&utility(60100));
});
test('DRA11 interrupted publication retains previous pair and restore cannot reopen terminal',async()=>{
  const path=file(),db=storage(path);
  const s=campaign.prepare();db.write(1,0,s);await db.backup();await db.backup();db.close();
  const hashes=()=>['.backup','.second'].map(ext=>hash(readFileSync(path+ext)));
  const prior=hashes();
  const broken=storage(path,{checkpoint:k=>{if(k==='backup-renamed')throw Error('중단');}});
  await assert.rejects(broken.backup());broken.close();assert.deepEqual(hashes(),prior);
  const live=storage(path);
  live.write(1,1,campaign.dispatch(s,'abandon').state);
  await assert.rejects(live.recover(),/종료/);
  assert.equal(live.read(1).state.outcome,'ABANDONED');live.close();
});
