import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {campaign} from '../src/simulation/campaign.mjs';
import {auditResources} from '../src/simulation/resources.mjs';
import {DAY,seasons} from '../src/simulation/district.mjs';
const matrix=JSON.parse(readFileSync('docs/research-data/gameplay-and-ux-validation-research-v1-2026-12-09.json')).preparationInputMatrix;
const stock=JSON.parse(readFileSync('docs/research-data/local-stock-distribution-and-value-rules-v0.1-2026-12-08.json')).finalAuthoringBindings;
const evidence=[];
for(const [i,date] of matrix.seasonStarts.entries())for(const reserve of matrix.reserveProfiles)for(const prep of matrix.cartShapes){
  const input={seed:2026,season:Object.keys(seasons)[i],reserve,prep};
  test('G15 '+date+' '+reserve+' '+JSON.stringify(prep),()=>{
    if(prep.empty750)assert.throws(()=>campaign.prepare(input));
    let s=campaign.prepare(input,{unlocked:true});
    assert.equal(s.bag.water,1+prep.full500);assert.equal(s.bag.food,1);
    assert.equal(s.region.bottle,0);
    const p=s.region.pantry;
    const initial={waterMl:(1+s.caches.HP.water)*500+p.large+p.medium,
      gameKcal:(1+s.caches.HP.food)*1000+p.can*500+p.pouch*500+p.retort*450+p.snack*350};
    const bodies=stock.householdReserveChoices.alternatives.find(x=>x.id===reserve)?.selectedBodies;
    for(const key of Object.keys(initial))assert.equal(initial[key],bodies?
      bodies.reduce((n,b)=>n+b[key],0):key==='waterMl'?6000:6000);
    const trace=[];
    const has=id=>campaign.view(s).actions.some(a=>a.id===id);
    const act=(...ids)=>{
      for(const id of ids){
        const old=s;s=campaign.dispatch(s,id).state;auditResources(s);
        assert.ok(s.t>old.t&&!s.outcome,id);
        trace.push([s.t,id,s.loc,s.bag.water,s.bag.food,s.depots.G.water,s.depots.G.food,s.npcClaims.food]);
        while(campaign.view(s).event){
          const response=has('pass')?'pass':'withdraw';
          s=campaign.dispatch(s,response).state;
          auditResources(s);
          trace.push([s.t,response,s.loc,s.bag.water,s.bag.food,s.depots.G.water,s.depots.G.food,s.npcClaims.food]);
        }
      }
    };
    assert.ok(!has('claim_service:food:1'));
    act('wear_or_remove');
    if(prep.empty750){
      act('pour:750','drink:750','relocate_asset:water:1','pour:750');
      assert.equal(s.region.bottle,750);assert.ok(!has('pour:750'));
      act('drink:750','drink:750','drink:750');
      if(!s.bag.water)act('relocate_asset:water:1');
    }else assert.ok(!has('pour:750'));
    if(bodies)act('drink:large','drink:medium','eat:can','eat:pouch','eat:retort','eat:snack');
    act('sleep:12','meal','relocate_asset:water:1','relocate_asset:food:1','walk:G');
    assert.ok(!s.inside&&!has('claim_service:food:1')&&!has('relocate_asset:food:1'));
    act('access_or_return');
    assert.ok(!has('claim_service:food:1'));
    while(s.t<900)act('wait:15');
    act('claim_service:food:1','wait:1','claim_service:water:1');
    assert.equal(s.stats.claimed,2);
    const origin={...s.warehouse};
    while(s.t<6*DAY){
      if(s.body.W<3600&&s.bag.water)act('drink');
      if(s.body.N<3600&&s.bag.food)act('eat');
      for(const key of ['water','food'])if(s.bag[key]<3&&has('claim_service:'+key+':5'))act('claim_service:'+key+':5');
      if(s.t<6*DAY)act('sleep:4');
    }
    assert.equal(origin.water-s.warehouse.water,24);assert.equal(origin.food-s.warehouse.food,18);
    while(!has('claim_service:water:1')){assert.ok(s.t<7*DAY);act('wait:60');}
    const prior=s.depots.G.water;
    act('claim_service:water:1');
    assert.equal(s.depots.G.water,prior-1);
    assert.deepEqual(campaign.restore(campaign.save(s),{unlocked:true}),s);
    evidence.push({date,...input,initial,trace});
  });
}
test('G15 purchase guards, complete matrix and trace export',()=>{
  assert.equal(new Set(evidence.map(x=>JSON.stringify([x.date,x.reserve,x.prep]))).size,80);
  for(const prep of [{full500:2,empty750:1},{full500:0,empty750:2},{full500:-1,empty750:0},{water:1}])
    assert.throws(()=>campaign.prepare({reserve:'reference.HP',prep},{unlocked:true}));
  if(process.env.TIL_RECORD)writeFileSync('docs/evidence/preparation-80.json',JSON.stringify({
    fields:['minute','action','location','carriedWater','carriedFood','GWater','GFood','npcFoodClaims'],evidence})+'\n');
});

test('G15 a durable first-success grants later attempts and is revoked by profile deletion',async()=>{
  const {storage}=await import('../desktop/storage.mjs');
  const {createAuthority}=await import('../desktop/authority.mjs');
  const {mkdtempSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const path=join(mkdtempSync(join(tmpdir(),'til-preparation-')),'store.sqlite');
  const db=storage(path),s=campaign.prepare({reserve:'reference.HP'});
  s.t=56*DAY-1;
  db.write(1,0,s);db.close();
  const run=createAuthority(path),base={slot:1};
  const status=()=>run({...base,op:'status',revision:0});
  assert.ok(!(await status()).unlocked);
  await run({...base,op:'act',id:'wait:1',revision:1,requestId:'survive-preparation'});
  assert.ok((await status()).unlocked);
  const start={...s.start,prep:{full500:0,empty750:1}};
  await run({...base,op:'start',start,revision:2,requestId:'container-one'});
  assert.ok((await status()).unlocked);
  await run({...base,op:'start',start,revision:3,requestId:'container-two'});
  await run({...base,op:'delete',revision:4,requestId:'reset-profile'});
  assert.ok(!(await status()).unlocked);
  await assert.rejects(run({...base,op:'start',start,revision:0,requestId:'container-locked'}),/예산/);
});
