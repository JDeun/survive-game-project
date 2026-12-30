import { bagLimits, DAY, items, random, places, weight } from './district.mjs';
import { affected, weatherNow } from './incidents.mjs';

// One unique lot per perishable find. Exposure starts before discovery.
const perishables = { 'cooked-food': ['R', 720], produce: ['H1', 3 * DAY], 'refrigerated-food': ['H2', 360] };
export const cargo = ['water', 'food', 'aid', 'cell', 'dressing'];
export function equipment() {
  return {
    lots: Object.fromEntries(Object.entries(perishables).map(([key,[loc,limit]]) =>
      [key,{loc,limit,cold:0,warm:0,exposure:0}])),
    packed: {}, batteries: ['light','radio'].map(device=>({device,at:0,spent:0})),
    vehicles:Object.fromEntries(Object.entries(fleet).filter(([k])=>k!=='car').map(([key,spec])=>[key,{
      found:false,loc:spec.base,condition:80,fuel:spec.fuel?3:0,spare:spec.fuel?3:0,
      ...(spec.cargo?{load:{water:0,food:0}}:{})
    }])),
    car: {found:false,loc:'HP',fuel:2,condition:74,spare:3}, sortedUntil:0, spoilage:0, bridge:false,
  };
}
export function ageFood(s) {

  for (const lot of Object.values(s.lots)) {
    if (!lot.loc || lot.exposure >= lot.limit) continue;
    if (['HP','R'].includes(lot.loc) && !affected(s,'blackout',lot.loc)) {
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
    add('stock','sort_stock',s.classic?'비축 상자 방습 점검 · 14일 보호':'비축 상자 방습 점검 · 14일간 손실 위험 감소',90,'work',()=>{
      s.sortedUntil=s.t+14*DAY;
      return '상자를 바닥에서 띄우고 젖은 포장을 갈았다.';
    },{indoor:true});
  if(s.inside && s.loc==='G' && !s.bridge && s.depots.R.food>=8 && s.depots.G.food<8 && !affected(s,'supply',s.loc))
    add('stock','claim_service:bridge','운반 돕기 · 대피소 건조식 8팩을 회관으로',120,'work',()=>{
      if(affected(s,'supply',s.loc)||s.depots.R.food<8) return '운반이 중단됐다.';
      s.depots.R.food-=8;
      s.depots.G.food+=8;
      s.bridge=true;
    },{indoor:true});
}
// Starting parking place, allowed roads, wear and fuel are part of the vehicle,
// not the driver. Cargo stays with a parked or broken vehicle.
export const fleet = {
  car:{name:'승용차',base:'HP',speed:3,start:2,wear:9,fuel:1,risk:4,detail:'한 구간에 연료 1칸'},
  bus:{name:'마을버스',base:'G',speed:2,start:4,wear:7,fuel:2,risk:1,roads:['G-R','G-C','HP-G'],detail:'집·상점·대피소 노선 · 동행자 탑승 가능'},
  bicycle:{name:'자전거',base:'HP',speed:2,start:1,wear:4,fuel:0,risk:2,max:6500,detail:'배낭 6.5kg 이하 · 페달을 밟는 동안 체력 소모'},
  motorcycle:{name:'오토바이',base:'C',speed:4,start:1,wear:12,fuel:1,risk:9,max:8000,detail:'배낭 8kg 이하 · 미끄러짐 주의'},
  cart:{name:'손수레',base:'H1',speed:.75,start:1,wear:3,fuel:0,risk:-1,cargo:6,detail:'보관한 물과 식량 6개까지 운반 · 도보보다 느림'},
  'relief-truck':{name:'구호 트럭',base:'R',speed:2.5,start:3,wear:10,fuel:2,risk:3,cargo:16,roads:['G-R','G-C','HP-G','C-W'],detail:'큰길만 운행 · 보관 물자 16개까지 운반'},
};

export function parked(s) {
  return Object.entries({car:s.car,...s.vehicles}).filter(([,v])=>v.found && v.loc===s.loc);
}
export function vehicleActions(s,add) {
  for(const [key,v] of parked(s)){
    const spec=fleet[key], suffix=key==='car'?'':':'+key;
    const action=(id,label,minutes,fn)=>add('vehicle',id+suffix,label,minutes,'work',fn,{vehicle:key});
    if(v.spare && s.loc===spec.base && v.fuel<5)
      action('refuel','보관 연료 1칸 주유',key==='motorcycle'?4:8,()=>{v.spare--;v.fuel++;});
    if(v.condition<=50 && s.bag.scissors && !v.repaired)
      action('repair','가위와 예비 부품으로 응급 정비 · 1회',spec.fuel?45:20,()=>{v.condition+=45;v.repaired=true;});
    if(!spec.cargo || (s.loc==='HP'&&!s.inside))continue;
    const cache=s.caches[s.loc];
    for(const item of ['water','food']){
      if(cache[item] && v.load.water+v.load.food<spec.cargo)
        action('load:'+item,items[item].name+' 1개 싣기',1,()=>{cache[item]--;v.load[item]++;});
      if(v.load[item])
        action('unload:'+item,items[item].name+' 1개 내리기',1,()=>{v.load[item]--;cache[item]=(cache[item]??0)+1;});
    }
  }
}
export function drive(s,add,to,edge,risk,delay,injure) {
  if(edge.minutes<=1)return;
  for(const [key,v] of parked(s)){
    const spec=fleet[key];
    if(v.condition<=spec.wear || v.fuel<spec.fuel || (spec.roads&&!spec.roads.includes(edge.id)) ||
        (spec.max && weight(s)>spec.max) || (spec.fuel && affected(s,'detour',edge.id)))continue;
    const chance=Math.max(0,Math.min(95,risk+spec.risk));
    const failure=Math.max(2,30-Math.floor(v.condition/3));
    const passenger=key==='bus' && s.npcs.find(n=>n.id===s.companion && n.consent.travel && n.loc===s.loc && n.deadAt==null);
    const label=places[to][0]+' · '+spec.name+(spec.fuel?' · 연료 '+spec.fuel+'칸':'')+' · 고장 '+failure+'%'+(passenger?' · '+passenger.name+' 동승':'');
    add('move','drive:'+(key==='car'?'':key+':')+to,label,
      spec.start+Math.ceil((edge.minutes+delay)/spec.speed),spec.fuel?'wait':'move',()=>{
        s.transit=null;s.companion=null;
        if(!v.condition || random(s,100)<failure){
          v.condition=0;
          return spec.name+' 운행을 멈췄다. 출발지에 세워 두었다.';
        }
        if(passenger && passenger.loc===s.loc && passenger.busyUntil<=s.t && passenger.deadAt==null)passenger.loc=to;
        v.loc=s.loc=to;
        if(!s.visited.includes(to))s.visited.push(to);
        if(random(s,100)<chance){
          injure(s,1,'trauma',edge.id);
          return places[to][0]+' 앞에서 미끄러졌다. 부상 '+s.body.I+'단계.';
        }
        return places[to][0]+' 앞에 '+(s.classic?'차를 세웠다.':spec.name+' 운행을 마치고 세웠다.');
      },{to,chance,drive:true,vehicle:key});
  }
}
