import {auditResources} from '../src/simulation/resources.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {campaign} from '../src/simulation/campaign.mjs';
import {random,seasons} from '../src/simulation/district.mjs';
import {nextChoice} from './campaign-route.mjs';
import {start,act,view,invariant} from './adversarial-helpers.mjs';

const seeds=[0,1,42,2026,0x80000000,0xffffffff];
for(const season of Object.keys(seasons))test('paired random walks · '+season,()=>{
  let ends=0,minutes=0,uniform=0;
  const families=new Set();
  for(const [i,seed] of seeds.entries()){
    const stream={rng:seed^0xc0ffee}, config={seed,season,reserve:[3,14,64][i%3]};
    let s=start(config),copy=start(config);
    for(let step=0;step<750;step++){
      if(s.outcome){
        assert.deepEqual(campaign.restore(campaign.save(s)),s);
        ends++;s=start(config);copy=start(config);
      }
      const v=view(s);
      const legal=v.actions.filter(a=>a.id!=='abandon');
      // Mix fully random decisions with needs-driven play and long calendar jumps.
      const roll=random(stream,10);
      let id=legal[random(stream,legal.length)].id;
      if(!v.transit && !v.event && roll<3 && ['HP','G','R'].includes(s.loc))id=nextChoice(v);
      else if(roll===9)id=legal.reduce((a,b)=>a.minutes>b.minutes?a:b).id;
      else uniform++;
      try{
        const next=act(s,id);
        copy=act(copy,id);
        assert.deepEqual(next,copy);
        invariant(next,s);auditResources(next);
        families.add(id.split(':')[0]);
        minutes+=next.t-s.t;s=next;
      }catch(error){throw Error(JSON.stringify({season,seed,step,id,t:s.t,loc:s.loc}),{cause:error});}
    }
    assert.deepEqual(campaign.restore(campaign.save(s)),s);
  }
  assert.ok(uniform>=2500);
  console.log({season,seeds,actions:4500,uniform,ends,minutes,families:families.size});
});
