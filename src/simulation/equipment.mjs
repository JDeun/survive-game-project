import { bagLimits, DAY, items, random, places } from './district.mjs';
import { affected, weatherNow } from './incidents.mjs';

// One unique lot per perishable find. Exposure starts before discovery.
const perishables = { 'cooked-food': ['R', 720], produce: ['H1', 3 * DAY], 'refrigerated-food': ['H2', 360] };
export const cargo = ['water', 'food', 'aid', 'cell', 'dressing'];
export function equipment() {
  return {
    lots: Object.fromEntries(Object.entries(perishables).map(([key,[loc,limit]]) =>
      [key,{loc,limit,cold:0,warm:0,exposure:0}])),
    packed: {}, batteries: ['light','radio'].map(device=>({device,at:0,spent:0})),
    car: {found:false,loc:'HP',fuel:2,condition:74,spare:3}, sortedUntil:0, spoilage:0, bridge:false,
  };
}
export function ageFood(s) {
  const blackout = affected(s,'blackout');
  for (const lot of Object.values(s.lots)) {
    if (!lot.loc || lot.exposure >= lot.limit) continue;
    if (['HP','R'].includes(lot.loc) && !blackout) {
      lot.cold++;
      lot.exposure += .125;
    } else {
      lot.warm++;
      lot.exposure += weatherNow(s)==='ENV.heat' ? 2 : 1;
    }
  }
}
export const spoiled = (s,k) => !s.legacy && s.lots[k]?.exposure >= s.lots[k]?.limit;
export const load = (s,k) => Object.values(s.packed[k]??{}).reduce((a,b)=>a+b,0);
export const loose = (s,item) => s.bag[item]-Object.values(s.packed).reduce((n,bag)=>n+(bag[item]??0),0);
export function reconcile(s,previous) {
  for(const [k,lot] of Object.entries(s.lots)) {
    if(s.bag[k]) lot.loc='bag';
    else if(previous[k]) lot.loc=s.caches[s.loc][k] ? s.loc : null;
  }
  // Consume loose units first, then units in bags in fixed order.
  for (const item of cargo) {
    let remaining=s.bag[item];
    for (const bag of Object.values(s.packed)) if (bag[item]) {
      bag[item]=Math.min(remaining,bag[item]);
      remaining-=bag[item];
    }
  }
}
export function storageActions(s,add) {
  for (const [k,slots] of Object.entries(bagLimits)) {
    if (!s.bag[k]) continue;
    for(const item of cargo) {
      const label=items[k].name+' · '+items[item].name+' 1개 ';
      if(loose(s,item)>0 && load(s,k)<slots && (k!=='pouch'||items[item].g<=100))
        add('packing','pack:'+k+':'+item,label+'담기',1,'work',()=>{
          const bag=s.packed[k]??={};
          bag[item]=(bag[item]??0)+1;
        });
      if(s.packed[k]?.[item]) add('packing','unpack:'+k+':'+item,label+'꺼내기',1,'work',()=>{
        s.packed[k][item]--;
      });
    }
  }
  if(s.legacy) return;
  if(s.inside && s.loc==='HP' && s.caches.HP.food>40 && s.sortedUntil<=s.t)
    add('stock','sort_stock','비축 상자 방습 점검 · 14일 보호',90,'work',()=>{
      s.sortedUntil=s.t+14*DAY;
      return '상자를 바닥에서 띄우고 젖은 포장을 갈았다.';
    },{indoor:true});
  if(s.inside && s.loc==='G' && !s.bridge && s.depots.R.food>=8 && s.depots.G.food<8 && !affected(s,'supply'))
    add('stock','claim_service:bridge','운반 돕기 · 대피소 건조식 8팩을 회관으로',120,'work',()=>{
      if(affected(s,'supply')||s.depots.R.food<8) return '운반이 중단됐다.';
      s.depots.R.food-=8;
      s.depots.G.food+=8;
      s.bridge=true;
    },{indoor:true});
}
export function vehicleActions(s,add) {
  const car=s.car;
  if(!car.found || car.loc!==s.loc) return;
  if(car.spare && s.loc==='HP' && car.fuel<5) add('vehicle','refuel','보관 연료 1칸 주유',8,'work',()=>{
    car.spare--;car.fuel++;
  });
  if(car.condition<=50 && s.bag.scissors && !car.repaired)
    add('vehicle','repair','가위와 예비 부품으로 응급 정비 · 1회',45,'work',()=>{
      car.condition+=45;car.repaired=true;
    });
}
export function drive(s,add,to,edge,risk,delay,injure) {
  const car=s.car;
  if(!car.found || car.loc!==s.loc || car.condition<=9 || !car.fuel || edge.minutes<=1 || affected(s,'detour')) return;
  const chance=Math.min(95,risk+4);
  const failure=Math.max(2,30-Math.floor(car.condition/3));
  add('move','drive:'+to,places[to][0]+' · 승용차 · 연료 1칸 · 고장 '+failure+'%',
    2+Math.ceil((edge.minutes+delay)/3),'wait',()=>{
      s.transit=null;
      s.companion=null;
      if(!car.condition || random(s,100)<failure){
        car.condition=0;
        return '시동이 꺼졌다. 차를 밀고 출발지로 돌아왔다.';
      }
      car.loc=s.loc=to;
      if(!s.visited.includes(to)) s.visited.push(to);
      if(random(s,100)<chance){
        injure(s,1,'trauma',edge.id);
        return places[to][0]+' 앞에서 차가 미끄러졌다. 부상 '+s.body.I+'단계.';
      }
      return places[to][0]+' 앞에 차를 세웠다.';
    },{to,chance,drive:true});
}
