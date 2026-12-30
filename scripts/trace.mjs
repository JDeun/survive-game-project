import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {campaign as game,VERSION} from '../src/simulation/campaign.mjs';
import {nextChoice} from '../tests/campaign-route.mjs';
import {storage} from '../desktop/storage.mjs';
import {history} from '../src/simulation/history.mjs';

const hash=v=>createHash('sha256').update(v).digest('hex');
const traces=[],durable=[],long=[],db=storage(join(mkdtempSync(join(tmpdir(),'til-durable-')),'world.sqlite'));
let revision=0;
for(const variant of ['aid','home','no_intake']){
  const initial={seed:2026,reserve:variant==='home'?64:14,season:'autumn'};
  let a=game.prepare(initial),b=game.prepare(initial);
  const rows=[];
  while(!a.outcome){
    const v=game.view(a);
    let cmd=nextChoice(v);
    if(variant==='no_intake'&&!v.event)cmd=v.actions.some(a=>a.id==='sleep:12')?'sleep:12':'wait:60';
    if(variant==='home'&&v.actions.some(a=>a.id==='sort_stock'))cmd='sort_stock';
    const before=a;
    const time=performance.now();
    a=game.dispatch(a,cmd).state;
    const elapsed=performance.now()-time;
    if(a.t-before.t>=480)long.push(elapsed);
    game.view(b);game.view(b);
    b=game.dispatch(b,cmd).state;
    assert.deepEqual(a,b);
    const start=performance.now();
    revision=db.write(1,revision,a);
    durable.push(performance.now()-start);
    const delta=key=>a.bag[key]-before.bag[key];
    rows.push([revision,a.t,cmd,a.cursor-before.cursor,a.rng,delta('food'),delta('water'),a.body.H,a.power.radio,a.power.light,
      a.depots.G.food,a.depots.G.water,a.loc,hash(JSON.stringify(a))]);
    assert.ok(rows.length<1100);
  }
  assert.throws(()=>game.dispatch(a,'wait:1'));
  assert.equal(a.outcome,variant==='no_intake'?'DEAD':'SURVIVED');
  const stored=db.read(1).state;
  assert.equal(JSON.stringify(stored),JSON.stringify(a));
  traces.push({initial,variant,terminal:a.outcome,at:a.t,turns:rows.length,rows});
}
const summary=values=>{
  const sorted=values.sort((a,b)=>a-b);
  const pct=q=>+sorted[Math.ceil(q*sorted.length)-1].toFixed(3);
  return {n:sorted.length,median:pct(.5),p95:pct(.95),max:pct(1)};
};
const perf={node:process.version,platform:process.platform,arch:process.arch,pragmas:db.settings(),
  fixture:'SQLite snapshot write incl. BEGIN IMMEDIATE, stale revision check and COMMIT; paired simulations separately timed',durableMs:summary(durable),longTurnMs:summary(long)};
db.close();
const meta={version:VERSION,manifest:hash(readFileSync('AssetManifest.json')),fixedHistorySHA:hash(JSON.stringify(history)),
  columns:['revision','minute','command','activated','rng','deltaFood','deltaWater','H','radioQ','lightQ','hallFood','hallWater','location','stateSHA256']};
writeFileSync('docs/evidence/traces.json',JSON.stringify({...meta,traces})+'\n');
writeFileSync('docs/evidence/performance.json',JSON.stringify(perf,null,2)+'\n');
console.log(perf,traces.map(t=>[t.variant,t.terminal,t.at,t.turns]));
assert.ok(perf.durableMs.p95<150 && perf.longTurnMs.p95<2000);
