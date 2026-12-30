import assert from 'node:assert/strict';
import {campaign} from '../src/simulation/campaign.mjs';
import {bagLimits,capacity,DEADLINE,items,places,weight} from '../src/simulation/district.mjs';
import {cargo,load,loose} from '../src/simulation/equipment.mjs';

export const start=options=>campaign.prepare({seed:2026,...options});
export const view=campaign.view;
export const at=(loc,t=900)=>Object.assign(start(),{loc,t,calendar:[],inside:true});
export const act=(s,...ids)=>ids.reduce((state,id)=>campaign.dispatch(state,id).state,s);
export const has=(s,id)=>view(s).actions.some(a=>a.id===id);
export function reject(s,...ids){
  const before=structuredClone(s);
  for(const id of ids)assert.throws(()=>act(s,id),/실행할 수 없는 행동|소지품 정산/,String(id));
  assert.deepEqual(s,before);
}
const count=(n,max=10000)=>assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=max,String(n)+' outside 0..'+max);
function finite(x){
  if(typeof x==='number')assert.ok(Number.isFinite(x));
  else if(x && typeof x==='object')for(const key in x)finite(x[key]);
}

// Count sealed bottles plus transferred water. Include goods in transit and W's receipts.
export function total(s,key){
  const stocks=[...Object.values(s.vehicles).filter(v=>v.load).map(v=>v.load),s.bag,s.community,s.shop,s.warehouse,...Object.values(s.caches),...Object.values(s.finds),
    ...Object.values(s.stores),...Object.values(s.depots),...s.npcs.map(n=>n.bag)];
  const extra=key==='water'?s.warehouse.proceeds+(s.flask+s.foldedWater)/500:
    s.shop.consigned+s.npcs.filter(n=>n.hauling).length;
  return stocks.reduce((n,b)=>n+(b[key]??0),extra);
}
export function invariant(s,before){
  finite(s);
  count(s.t,DEADLINE);
  assert.ok(Object.hasOwn(places,s.loc));
  for(const [key,n] of Object.entries(s.body))count(n,key==='I'?3:6000);
  assert.equal(!s.body.H,s.outcome==='DEAD');
  assert.equal(!!s.injury,s.body.I>0);
  count(s.morale,100);count(weight(s),capacity);
  count(s.flask,1000);count(s.foldedWater,2000);
  count(s.car.fuel,5);count(s.car.spare,3);count(s.car.condition,100);
  count(s.shipments);
  assert.deepEqual(Object.keys(s.bag),Object.keys(items));
  for(const stock of [s.bag,s.community,s.clinic,s.shop,s.warehouse,...Object.values(s.stores),...Object.values(s.depots),
    ...Object.values(s.caches),...Object.values(s.finds),...s.npcs.map(n=>n.bag)]){
    for(const n of Object.values(stock))count(n);
  }
  for(const n of s.npcs)count(n.trust+5,10);
  for(const [bag,contents] of Object.entries(s.packed)){
    count(load(s,bag),s.bag[bag]*bagLimits[bag]);
    for(const [key,n] of Object.entries(contents)){
      count(n);assert.ok(cargo.includes(key) && (bag!=='pouch'||items[key].g<=100));
    }
  }
  for(const key of cargo)count(loose(s,key));
  for(const key of ['light','radio']){
    count(s.power[key],120);
    const cells=s.batteries.filter(b=>b.device===key);
    for(const c of cells)count(c.spent,120);
    assert.equal(cells.reduce((sum,c)=>sum+c.spent,0)+s.power[key],120*cells.length);
  }
  const v=view(s);
  if(s.outcome)assert.deepEqual(v.actions,[]);
  else assert.ok(v.actions.some(a=>a.id!=='abandon' && (a.minutes>0||s.pending.length)), 'no progress available');
  assert.equal(new Set(v.actions.map(a=>a.id)).size,v.actions.length);
  for(const a of v.actions)assert.doesNotMatch(a.label,/NaN|undefined|Infinity/);
  if(!before)return;
  assert.ok(s.t>=before.t && (s.t>before.t||s.outcome||s.pending.length<before.pending.length));
  assert.ok(s.body.H<=before.body.H);
  const drops=s.calendar.slice(before.cursor,s.cursor).filter(e=>e.id==='REC.aid_distribution').length;
  for(const k of ['water','food'])assert.ok(total(s,k)<=total(before,k)+drops*(k==='water'?168:84),k+' created');
}
