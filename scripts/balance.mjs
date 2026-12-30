import { nextChoice } from '../tests/campaign-route.mjs';
import { campaign } from '../src/simulation/campaign.mjs';
import { seasons, reserves } from '../src/simulation/district.mjs';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = 'd69a5ae';
const dir = mkdtempSync(join(tmpdir(),'til-balance-'));
execFileSync('tar',['-x','-C',dir], {input:execFileSync('git',['archive',base,'src/simulation'])});
const baseline = (await import(join(dir,'src/simulation/campaign.mjs'))).campaign;
const seeds = Array.from({length:Number(process.env.SEEDS || 12)},(_,i)=>Math.imul(i+1,2654435761)>>>0);
function play(engine, season, reserve, seed, plan) {
  let s = engine.prepare({season,reserve,seed});
  while (!s.outcome && s.journal.length < 1100) {
    const v = engine.view(s);
    let id = nextChoice(v);
    // Test the advertised home-only strategy separately from seeking relief.
    if (reserve===64 && id==='walk:G') id=v.actions.some(a=>a.id==='sleep:12')?'sleep:12':'wait:60';
    if (plan && !v.event && !v.transit && v.inside) {
      const has = key => v.actions.some(a=>a.id===key);
      if (has('sort_stock')) id='sort_stock';
      else if (has('claim_service:bridge')) id='claim_service:bridge';
    }
    s = engine.dispatch(s,id).state;
  }
  if (!s.outcome) throw Error('policy stalled');
  return [s.outcome, s.t, s.stats.claimed, s.journal.length, s.cause];
}
const rows=[];
for(const season in seasons) for (const level in reserves) {
  const reserve=Number(level);
  const row={season,reserve};
  for(const [name,engine,plan] of [['before',baseline,false],['after',campaign,false],['planning',campaign,true]]) {
    const runs=seeds.map(seed=>play(engine,season,reserve,seed,plan));
    row[name]={survived:runs.filter(([o])=>o.startsWith('SURVIVED')).length,runs};
  }
  rows.push(row);
  console.log(season, reserve, row.before.survived,row.after.survived,row.planning.survived);
  writeFileSync('docs/evidence/balance-completion.json',JSON.stringify({base,seeds,columns:['outcome','minutes','claimed','turns','causes'],rows})+'\n');
}
