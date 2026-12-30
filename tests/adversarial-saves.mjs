import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {storage} from '../desktop/storage.mjs';
import {campaign,VERSION} from '../src/simulation/campaign.mjs';
import {act,start} from './adversarial-helpers.mjs';

const temp=()=>join(mkdtempSync(join(tmpdir(),'til-adversarial-')),'world.sqlite');
const trace=act(start(),'search','relocate_asset:scissors:1','refuel','drive:G','access_or_return','contact:N04');
test('portable checksum, same-duration edits, broken schema, versions, bounds and deterministic next action',()=>{
  const raw=campaign.save(trace),data=JSON.parse(raw);
  assert.equal(data.version,VERSION);
  assert.deepEqual(act(campaign.restore(raw),'radio:C'),act(trace,'radio:C'));
  for(const k of Object.keys(data)){
    const copy={...data};delete copy[k];
    assert.throws(()=>campaign.restore(JSON.stringify(copy)),k);
  }
  const bytes=Buffer.from(raw);
  const index=raw.indexOf('2026');
  const flip=Buffer.byteLength(raw.slice(0,index));
  bytes[flip]^=1;
  assert.equal(JSON.parse(bytes.toString()).start.seed,3026);
  for(const broken of [null,raw.slice(0,-1),bytes.toString(),raw.replace('refuel','search'),
    raw.replace('2026','1e999'),raw.replace('2026','Infinity'),raw.replace('2026','NaN'),' '.repeat(4000000),
    raw.replace('"checksum":"','"checksum":"wrong'),raw.replace('정민재','가나다')]){
    assert.throws(()=>campaign.restore(broken));
  }
  const {checksum,priorTurns,...unsigned}=data;
  const prior={...unsigned,version:'WAR-KR-01/browser-3'};
  const migrated=campaign.restore(JSON.stringify(prior));
  assert.equal(migrated.classic,true);
  assert.equal(migrated.priorTurns,trace.journal.length);
  assert.deepEqual(migrated.bag,trace.bag);
  assert.equal(migrated.loc,trace.loc);
  assert.deepEqual(campaign.restore(campaign.save(migrated)),migrated);
  const oldDusk={...prior,start:start().start,journal:['wait:15','wait:15','wait:15',...Array(11).fill('wait:1'),'search'],t:61};
  const oldSearch=campaign.restore(JSON.stringify(oldDusk));
  assert.ok(oldSearch.car.found);
  const resumed=act(oldSearch,'wait:1');
  assert.deepEqual(campaign.restore(campaign.save(resumed)),resumed);
  assert.equal(resumed.priorTurns,oldDusk.journal.length);
  for(const patch of [{version:'WAR-KR-01/browser-99'},{extra:0},{t:-1},{t:1e120},{revision:1},{legacy:1},
    {journal:['walk:W']},{journal:['wait:1'.repeat(200)]},{journal:[{}]},{journal:Array(80770).fill('pass')},
    {start:{...prior.start,extra:true}},{start:{...prior.start,seed:1e99}},{start:{...prior.start,prep:{water:-1}}},
    {start:{...prior.start,name:'\u202ereversed'}},{outcome:'EVACUATED'}]){
    assert.throws(()=>campaign.restore(JSON.stringify({...prior,...patch})));
  }
  for(const v of [1,2]){
    const {legacy,...old}=prior;old.version='WAR-KR-01/browser-'+v;
    const state=campaign.restore(JSON.stringify(old));
    assert.ok(state.legacy);
    assert.deepEqual(campaign.restore(campaign.save(state)),state);
  }
  const sameTime=campaign.save(act(start(),'radio:A')).replace('radio:A','radio:B');
  assert.throws(()=>campaign.restore(sameTime));
});

test('SQLite truncation, flipped payload, wrong checksum, invalid snapshots and stale writers',()=>{
  for(const damage of ['truncate','flip','checksum','future']){
    const path=temp(),db=storage(path);
    db.write(1,0,trace);db.close();
    if(damage==='truncate')writeFileSync(path,readFileSync(path).subarray(0,111));
    else {
      const sql=new DatabaseSync(path);
      sql.exec({flip:"UPDATE saves SET payload=replace(payload,'2026','3026')",
        checksum:"UPDATE saves SET checksum='0'",future:'PRAGMA user_version=999'}[damage]);
      sql.close();
    }
    const corrupted=readFileSync(path),blocked=storage(path);
    assert.ok(blocked.status().blocked,damage);assert.throws(()=>blocked.read(1));
    assert.deepEqual(readFileSync(path),corrupted);
  }
  const path=temp(),a=storage(path),b=storage(path);
  a.write(1,0,trace);
  for(const patch of [{extra:1},{power:{radio:NaN,light:120}},{morale:Infinity},{t:-1},{t:Infinity},{rng:NaN},{bag:{...trace.bag,water:-2}},
    {body:{...trace.body,H:7000}},{loc:'W2'},{outcome:'alive'},{t:9999999999}]){
    assert.throws(()=>a.write(1,1,{...trace,...patch}));
    assert.equal(a.read(1).revision,1);
  }
  const stale=b.read(1);
  a.write(1,1,act(trace,'wait:1'));
  assert.throws(()=>b.write(1,stale.revision,act(stale.state,'wait:15')));
  assert.equal(b.read(1).state.t,trace.t+1);
  a.close();b.close();
});

test('kill while COMMIT is blocked acquiring EXCLUSIVE, not just before or after it',{timeout:12000},async()=>{
  const path=temp(),db=storage(path);
  db.write(1,0,trace);db.close();
  // DELETE mode: this reader prevents EXCLUSIVE. A new reader gets SQLITE_BUSY
  // only after the writer tries to promote RESERVED to EXCLUSIVE at COMMIT.
  const reader=new DatabaseSync(path);
  reader.exec('BEGIN; SELECT payload FROM saves');
  // A second connection in this process can share the reader's POSIX lock.
  const probe=()=>spawnSync(process.execPath,['--input-type=module','-e',`
    import {DatabaseSync} from 'node:sqlite';
    const db=new DatabaseSync(process.argv[1]);
    try{db.exec('PRAGMA busy_timeout=0; SELECT revision FROM saves');}
    catch(e){if(e.errcode===5)process.exit(5);throw e;}
  `,path]).status;
  assert.equal(probe(),0);
  const child=spawn(process.execPath,['--input-type=module','-e',`
    import {DatabaseSync} from 'node:sqlite';
    const db=new DatabaseSync(process.argv[1]);
    db.exec("PRAGMA busy_timeout=8000; BEGIN IMMEDIATE; UPDATE saves SET revision=2,payload='partial'");
    process.stdout.write('ready');
    db.exec("COMMIT");
  `,path],{stdio:['ignore','pipe','inherit']});
  const exit=once(child,'exit');
  try {
    await once(child.stdout,'data');
    assert.equal(probe(),5,'no pending exclusive lock seen');
    assert.ok(child.kill('SIGKILL'));
    assert.deepEqual(await exit,[null,'SIGKILL']);
  }finally{
    if(child.exitCode===null && !child.signalCode)child.kill('SIGKILL');
    reader.close();
  }
  const reopened=storage(path);
  assert.equal(reopened.read(1).revision,1);
  assert.equal(JSON.stringify(reopened.read(1).state),JSON.stringify(trace));
  reopened.write(1,1,act(trace,'wait:1'));
  reopened.close();
});

test('d69a5ae browser-4 and SQLite v2 retain the same active trip and next turn',()=>{
  const {portable,snapshot}=JSON.parse(readFileSync('tests/save-d69a5ae.json'));
  const browser=campaign.restore(portable);
  assert.equal(campaign.save(browser),portable);
  const path=temp(),db=new DatabaseSync(path);
  db.exec('PRAGMA application_id=0x53564731; PRAGMA user_version=2; CREATE TABLE saves(slot INTEGER PRIMARY KEY, revision INTEGER, payload TEXT, checksum TEXT)');
  const payload=JSON.stringify(snapshot);
  db.prepare('INSERT INTO saves VALUES(1,8,?,?)').run(payload,createHash('sha256').update(JSON.stringify([1,8,payload])).digest('hex'));
  db.close();
  const disk=storage(path);
  assert.equal(disk.status().blocked,false);
  const {state}=disk.read(1);
  assert.equal(state.classic,true);
  assert.equal(campaign.save(state),portable);
  assert.deepEqual(act(state,'wait:15'),act(browser,'wait:15'));
  assert.equal(disk.write(1,8,state),9);
  disk.close();
});
