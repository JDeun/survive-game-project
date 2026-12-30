import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createServer,get} from 'node:http';
import {duplexPair} from 'node:stream';
import {once} from 'node:events';
import {buffer} from 'node:stream/consumers';
import {storage} from '../desktop/storage.mjs';
import {createAuthority,validateRequest} from '../desktop/authority.mjs';
import {campaign as game} from '../src/simulation/campaign.mjs';
import {createDialogue} from '../src/simulation/dialogue.mjs';
import {activate,affected,catalogue,schedule} from '../src/simulation/incidents.mjs';
import {history} from '../src/simulation/history.mjs';
import {weight} from '../src/simulation/district.mjs';
import {nextChoice} from './campaign-route.mjs';

const temp=()=>join(mkdtempSync(join(tmpdir(),'til-db-')),'world.sqlite');
const prepare=()=>game.prepare({seed:2026});
const act=(s,...ids)=>ids.reduce((state,id)=>game.dispatch(state,id).state,s);
const has=(s,id)=>game.view(s).actions.some(a=>a.id===id);
const start=prepare().start;

test('G01 / G02 independent states, real idle and reads, terminal freeze',async()=>{
  let a=prepare(),b=prepare();
  for(const id of ['search','read_record','radio:A','sleep:4','abandon']){
    a=act(a,id);
    const original=structuredClone(b);
    game.view(b);game.view(b);await new Promise(r=>setTimeout(r,5));
    assert.deepEqual(b,original);
    b=act(b,id);assert.deepEqual(b,a);
  }
  assert.throws(()=>act(b,'wait:1'));assert.deepEqual(game.view(b).actions,[]);
});
test('G07 historical anchors and schedules independent of route',()=>{
  const before=structuredClone(history);
  const a=act(prepare(),'wait:15'), b=act(prepare(),'search','radio:A');
  assert.notDeepEqual(a.reports,b.reports);
  assert.deepEqual(a.calendar,b.calendar);
  assert.deepEqual(history,before);
  assert.equal(a.t,b.t);
  assert.equal(history.length,26);
});
test('G08/G09 all 51 runtime definitions, target and expiration boundaries',()=>{
  for(const id of Object.keys(catalogue)){
    const s=prepare();
    activate(s,{id,target:'G'});
    assert.equal(s.pending[0].id,id);
    for(const [type,e] of Object.entries(s.effects)){
      s.t=e.until-1;
      assert.ok(affected(s,type,'G'));
      assert.ok(!affected(s,type,'C'));
      s.t++;assert.ok(!affected(s,type,'G'));
    }
  }
  for(const season of ['spring','summer','autumn','winter']){
    const a=schedule(2026,season);
    assert.deepEqual(a,schedule(2026,season));
    assert.ok(a.every((e,i)=>catalogue[e.id] && (!i||a[i-1].at<=e.at)));
  }
});
test('G10 / G18 public view omits schedule, fresh run resets reports and learned routes',()=>{
  const a=act(prepare(),'radio:C','abandon');
  for(const key of ['npcs','calendar','finds','rng','stores','journal'])assert.ok(!(key in game.view(a)));
  assert.ok(a.warehouseTip);assert.equal(game.view(prepare()).reports.length,0);
  assert.equal(prepare().warehouseTip,false);
});
test('G06 G11 G13 device ledger, replacement and simultaneous illumination',()=>{
  const s=act(prepare(),'switch_light',...Array(6).fill('radio:A'));
  assert.equal(s.power.radio,0);assert.equal(s.power.light,60);
  assert.equal(has(s,'radio:C'),false);
  const t=act(s,'replace_cell:radio','radio:B');
  assert.deepEqual(t.batteries.map(b=>b.spent),[72,120,20]);
  assert.equal(t.bag.cell,1);
  assert.deepEqual(game.restore(game.save(t)),t);
  activate(t,{id:'SVC.communication_interruption'});
  const r=act(t,'pass','radio:A');
  assert.match(r.reports[0].text,/잡음/);
  assert.equal(r.power.radio,80);
});
test('G15 public route consumes actual supplies over 56 days and records each decision',()=>{
  let s=prepare();
  while(!s.outcome && s.journal.length<650)s=act(s,nextChoice(game.view(s)));
  assert.equal(s.outcome,'SURVIVED');assert.ok(s.stats.claimed>0);
  assert.deepEqual(game.restore(game.save(s)),s);
});
test('G17 death during drive retains fuel without awarding arrival',()=>{
  const s=act(prepare(),'search');
  s.body.H=1;s.body.W=0;
  const t=act(s,'drive:G');
  assert.equal(t.outcome,'DEAD');assert.equal(t.car.fuel,1);
  assert.equal(t.loc,'HP');assert.equal(t.t,s.t+1);
});
test('vehicle key, refuel, time and risk, parking and deterministic recovery',()=>{
  const s=prepare();
  assert.ok(!has(s,'drive:G'));
  const t=act(s,'search','refuel');
  assert.equal(t.car.spare,2);
  const action=id=>game.view(t).actions.find(a=>a.id===id);
  assert.ok(action('drive:G').minutes<action('walk:G').minutes);
  assert.ok(action('drive:G').chance>action('walk:G').chance);
  const arrived=act(t,'drive:G');
  assert.equal(arrived.car.loc,'G');assert.equal(arrived.car.fuel,2);
  assert.deepEqual(game.restore(game.save(arrived)),arrived);
  assert.equal(game.view(act(arrived,'walk:HP')).car,null);
  activate(arrived,{id:'PHY.vehicle_damage'});
  assert.equal(arrived.car.condition,35);assert.ok(!has(act(arrived,'pass'),'drive:HP'));
});
test('breakdown costs time, requires repair, no fuel duplication',()=>{
  const s=act(prepare(),'search','relocate_asset:scissors:1');
  s.rng=0;s.car.condition=12;
  const t=act(s,'drive:G');
  assert.equal(t.car.condition,0);assert.equal(t.car.fuel,1);assert.ok(t.t>s.t);
  assert.equal(t.loc,'HP');
  assert.equal(act(t,'repair').car.condition,45);
  assert.ok(!has(act(t,'repair'),'repair'));
  t.car.fuel=0;
  assert.ok(!has(act(t,'repair'),'drive:G'));
});
test('cold history continues before discovery, through blackout, carrying and spoilage',()=>{
  const s=prepare();s.loc='R';
  const cold=act(s,'search','wait:60');
  assert.equal(cold.lots['cooked-food'].cold,65);
  activate(cold,{id:'SVC.power_interruption'});
  const warm=act(cold,'pass','wait:60','relocate_asset:cooked-food:1');
  assert.equal(warm.lots['cooked-food'].warm,61);
  warm.lots['cooked-food'].exposure=719;
  const bad=act(warm,'wait:1');
  assert.ok(!has(bad,'eat:cooked-food'));
  assert.equal(act(bad,'discard:cooked-food').bag['cooked-food'],0);
});
test('two bag limits, shared weight, consumption and no loaded bag transfer',()=>{
  const s=prepare();
  Object.assign(s.bag,{pouch:1,'duffle-bag':1,food:6});
  const t=act(s,'pack:pouch:cell','pack:pouch:cell',...Array(6).fill('pack:duffle-bag:food'));
  assert.equal(weight(t),weight(s));assert.ok(!has(t,'pack:pouch:water'));
  assert.ok(!has(t,'pack:duffle-bag:aid'));assert.ok(!has(t,'leave_asset:pouch:1'));
  assert.equal(act(t,'eat').packed['duffle-bag'].food,5);
  assert.equal(act(t,'unpack:pouch:cell','unpack:pouch:cell','leave_asset:pouch:1').bag.pouch,0);
});
test('SQLite migration from v1 journal to v2 snapshot, real pragma readback, stale revision',()=>{
  const path=temp(),old=new DatabaseSync(path);
  old.exec('CREATE TABLE saves(slot INTEGER PRIMARY KEY,revision INTEGER,payload TEXT);PRAGMA user_version=1');
  old.prepare('INSERT INTO saves VALUES (1,4,?)').run(game.save(prepare()));old.close();
  const db=storage(path);
  assert.deepEqual(db.settings(),{journal_mode:'delete',synchronous:3,foreign_keys:1,secure_delete:1,trusted_schema:0,fullfsync:1,user_version:2,application_id:0x53564731});
  assert.equal(db.read(1).state.start.name,start.name);
  const second=storage(path);
  db.write(1,4,act(prepare(),'wait:1'));
  assert.throws(()=>second.write(1,4,prepare()));
  assert.equal(second.read(1).state.t,1);assert.equal(second.read(2).state,null);
  second.close();db.close();
});
test('DRA09/11 database corruption blocked, explicit verified backup restore preserves original',async()=>{
  const path=temp(),db=storage(path);
  db.write(1,0,act(prepare(),'wait:15'));
  await db.backup();db.close();
  writeFileSync(path,'damaged');
  const bad=storage(path);assert.ok(bad.status().blocked);assert.throws(()=>bad.read(1));
  await bad.recover();assert.equal(bad.read(1).state.t,15);
  assert.throws(()=>bad.write(1,1,prepare()));
  assert.equal(readFileSync(path,'utf8').slice(0,6),'SQLite');
  const preserved=readdirSync(join(path,'..')).find(f=>f.includes('.preserved-'));
  assert.equal(readFileSync(join(path,'..',preserved),'utf8'),'damaged');bad.close();
});
test('DRA09/10 corrupt backup, missing primary and failed backup publication preserve prior state',async()=>{
  const path=temp(),db=storage(path);db.write(1,0,prepare());
  mkdirSync(path+'.backup');await assert.rejects(db.backup());
  assert.equal(db.read(1).revision,1);
  renameSync(path+'.backup',path+'.old');writeFileSync(path+'.backup','bad');
  await assert.rejects(db.recover());assert.equal(db.read(1).revision,1);
  db.close();renameSync(path,path+'.original');assert.ok(storage(path).status().blocked);
});
test('DRA09 payload digest mismatch, foreign DB and future schema fail closed',()=>{
  for(const sql of ["UPDATE saves SET payload='{}'",'PRAGMA application_id=5','PRAGMA user_version=99']){
    const path=temp(),db=storage(path);db.write(1,0,prepare());db.close();
    const edit=new DatabaseSync(path);edit.exec(sql);edit.close();
    assert.ok(storage(path).status().blocked);
  }
});
test('DRA23 authority closed requests, malformed, stale, export/import, tampered command',async()=>{
  const run=createAuthority(temp()), base={revision:0,slot:1};
  for(const bad of [{op:'nativeState.update'},{op:'load',sql:'SELECT'},{op:'backup',slot:4},{op:'act',id:'a'.repeat(121)},{op:'start',start:{...start,extra:1}}])
    assert.throws(()=>validateRequest({...base,...bad}));
  const {view}=await run({...base,op:'start',start});
  assert.equal(view.t,0);
  await assert.rejects(run({...base,op:'act',id:'wait:1'}));
  const {raw}=await run({...base,op:'export',revision:1});
  const copy=await run({...base,op:'import',slot:2,raw});
  assert.deepEqual(copy.view,view);
  await assert.rejects(run({...base,op:'import',revision:1,raw:raw.replace('[]','["bad"]')}));
  assert.equal((await run({...base,op:'status'})).revision,1);
});

// In-process HTTP transport, including real parsing on both ends, works with listen(2) denied.
function mockServer(t,respond){
  const server=createServer(respond);
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const [client,peer]=duplexPair();
    server.emit('connection',peer);
    const req=get(url,{method:opts.method,signal:opts.signal,createConnection:()=>client});
    try{
      const [response]=await once(req,'response');
      return new Response(await buffer(response),{status:response.statusCode});
    }finally{peer.destroy();client.destroy();}
  });
}
test('Ollama health, validated intent and schema rejection without model text exposure',async t=>{
  let malicious=false;
  mockServer(t,(req,res)=>res.end(JSON.stringify(req.url==='/api/tags'?{models:[{name:'qwen3:0.6b'}]}:
    {done:true,response:JSON.stringify(malicious?{intent:'safety',command:'abandon'}:{intent:'safety'})})));
  const model=createDialogue({enabled:true});
  assert.ok(!model.available);assert.ok(await model.health());
  assert.equal((await model.reply('길')).fallback,false);
  malicious=true;
  assert.deepEqual(await model.reply('물'),{intent:'supplies',text:'“얼마나 남았는지는 직접 세어 봐야 해요.”',fallback:true});
  assert.ok(!model.available);await assert.rejects(model.reply('x'.repeat(121)));
});
test('Ollama disabled, absent or timed out uses deterministic templates',async t=>{
  mockServer(t,(req,res)=>setTimeout(()=>res.end('{}'),80));
  const model=createDialogue({enabled:true,timeout:15});
  assert.equal(await model.health(),false);
  const off=createDialogue();
  assert.equal(await off.health(),false);
  assert.deepEqual(await model.reply('길'),await off.reply('길'));
});

test('DRA08/24 process kill on either side of SQLite COMMIT retains only the durable state',async()=>{
  const {spawnSync}=await import('node:child_process');
  const path=temp(),db=storage(path);
  db.write(1,0,prepare());db.close();
  for (const phase of ['before','after']) {
    const child=spawnSync(process.execPath,['--input-type=module','-e',`
      import {DatabaseSync} from 'node:sqlite';
      import {storage} from './desktop/storage.mjs';
      import {campaign} from './src/simulation/campaign.mjs';
      const path=process.argv[1];
      if(process.argv[2]==='before'){
        const raw=new DatabaseSync(path);
        raw.exec("BEGIN IMMEDIATE; UPDATE saves SET payload='incomplete'");
      }else{
        const db=storage(path);
        db.write(1,1,campaign.dispatch(db.read(1).state,'wait:15').state);
      }
      process.kill(process.pid,'SIGKILL');
    `,path,phase]);
    assert.equal(child.signal,'SIGKILL',String(child.stderr));
    const reopened=storage(path);
    assert.equal(reopened.read(1).state.t,phase==='before'?0:15);
    reopened.close();
  }
});
test('DRA10 injected SQL write failure publishes no time or revision',async()=>{
  const path=temp(),authority=createAuthority(path);
  await authority({op:'start',slot:1,revision:0,start});
  const raw=new DatabaseSync(path);
  raw.exec("CREATE TRIGGER deny BEFORE INSERT ON saves BEGIN SELECT RAISE(ABORT,'disk full fixture'); END;");
  raw.close();
  await assert.rejects(authority({op:'act',slot:1,revision:1,id:'wait:15'}),/disk full/);
  const {view}=await authority({op:'load',slot:1,revision:1});
  assert.equal(view.t,0);
});
test('G03 conflict stays pending across a boundary reload and cannot be rerolled with a read',()=>{
  const s=prepare();activate(s,{id:'SOC.group_conflict'});
  const path=temp(),db=storage(path);db.write(1,0,s);db.close();
  const reopened=storage(path),copy=reopened.read(1).state;
  game.view(copy);game.view(copy);
  assert.equal(JSON.stringify(act(copy,'resist')),JSON.stringify(act(s,'resist')));
  reopened.close();
});
test('G04 / G05 duplicate start CAS and stale actor input do not create a second world',async()=>{
  const run=createAuthority(temp());
  const req={op:'start',slot:1,revision:0,start};
  await run(req);
  await assert.rejects(run(req));await assert.rejects(run({...req,start:{...start,name:'다른 이름'}}));
  await assert.rejects(run({op:'act',id:'contact:N01',slot:1,revision:1}));
  assert.equal((await run({op:'load',slot:1,revision:1})).view.start.name,start.name);
});
test('G12/G14 reports are received only on request and persist after later broadcasts',()=>{
  const a=act(prepare(),'radio:A');
  const b=act(a,'radio:B','radio:C','sleep:8');
  assert.equal(b.reports.length,3);
  assert.deepEqual(a.reports[0],b.reports.at(-1));
  assert.equal(b.power.radio,60);
  assert.deepEqual(b.reports.map(r=>r.at),[30,20,10]);
});
test('G16 no zero-time nonterminal cycle in the starting, transit and event menus',()=>{
  const sample=prepare();
  for(const id of Object.keys(catalogue)){
    const s=structuredClone(sample);
    activate(s,{id,target:'G'});
    for(const action of game.view(s).actions.filter(a=>!a.minutes && a.id!=='abandon')){
      const next=act(s,action.id);
      assert.ok(next.pending.length<s.pending.length);
      assert.ok(game.view(next).actions.every(a=>a.id==='abandon'||a.minutes>0));
    }
  }
});
