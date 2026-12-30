// Q1-51 group weights, targets and tier durations. Compared with the authoring
// files in completion.test.mjs. No external geography or live weather input.
import {DAY,random} from './district.mjs';

export const groups = [
  {"id":"civil_site","outcomes":["none","access","fire","inundation","structure","quality"],"weights":{"early":[70,12,5,3,4,6],"middle":[60,15,5,5,5,10],"late":[75,10,3,3,3,6]},"eventMap":{"access":"PHY.passage_blocked","fire":"PHY.fire","inundation":"PHY.inundation","structure":"PHY.structural_damage","quality":"PHY.stock_quality_loss"}},
  {"id":"civil_service","outcomes":["none","power","water","communication","thermal","supply","sanitation","administration"],"weights":{"early":[60,10,7,6,5,7,3,2],"middle":[50,12,9,6,6,10,4,3],"late":[75,5,4,3,3,6,2,2]},"eventMap":{"power":"SVC.power_interruption","water":"SVC.water_interruption","communication":"SVC.communication_interruption","thermal":"SVC.thermal_service_interruption","supply":"SVC.supply_interruption","sanitation":"SVC.sanitation_interruption","administration":"GOV.local_admin_change"}},
];
export const recipes = {
  'PHY.fire':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":[120,360,720]},
  'PHY.inundation':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":[360,1440,2880]},
  'PHY.structural_damage':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":null},
  'PHY.passage_blocked':{"refs":["entry.C","entry.G","entry.R","entry.W"],"minutes":[360,1440,4320]},
  'PHY.stock_quality_loss':{"refs":["lot.stock.reference.C.dry.1","lot.stock.reference.G.dry.1","lot.stock.reference.R.dry.1","lot.stock.reference.W.dry.1"],"minutes":null},
  'SVC.power_interruption':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":[360,1440,4320]},
  'SVC.water_interruption':{"refs":["svc.G.distribution","svc.R.distribution"],"minutes":[360,1440,4320]},
  'SVC.communication_interruption':{"refs":["svc.radio.A","svc.radio.B","svc.radio.C"],"minutes":[180,720,2880]},
  'SVC.thermal_service_interruption':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":[360,1440,4320]},
  'SVC.sanitation_interruption':{"refs":["zone.C.interior","zone.G.interior","zone.R.interior","zone.W.interior"],"minutes":[720,2880,7200]},
  'SVC.supply_interruption':{"refs":["svc.G.distribution","svc.R.distribution"],"minutes":[360,1440,4320]},
  'GOV.local_admin_change':{"refs":["svc.G.information"],"minutes":[720,2880,7200]},
};
export const weather = {
  spring:[[[4,"mild"],[2,"cool"],[2,"rain"],[4,"mild"],[2,"wind"]],[[3,"cool"],[3,"rain"],[2,"wind"],[4,"mild"],[2,"cool"]]],
  summer:[[[4,"warm"],[3,"rain"],[3,"mild"],[2,"hot"],[2,"warm"]],[[3,"warm"],[1,"heavyRain"],[3,"rain"],[1,"mild"],[4,"hot"],[2,"warm"]]],
  autumn:[[[5,"mild"],[2,"rain"],[3,"cool"],[2,"mild"],[2,"wind"]],[[3,"mild"],[3,"cool"],[2,"rain"],[4,"cool"],[2,"wind"]]],
  winter:[[[4,"cold"],[2,"snow"],[3,"cold"],[2,"mild"],[3,"veryCold"]],[[4,"veryCold"],[3,"snow"],[4,"cold"],[1,"mild"],[2,"veryCold"]]],
};

export function stream(seed,domain) {
  let rng=seed;
  for (const c of domain) rng=Math.imul(rng^c.charCodeAt(0),16777619)>>>0;
  return {rng};
}

export function drawSlot(group,stage,sky,roll,severity,select,available=recipes) {
  const weights=[...group.weights[stage]];
  const shift=(name,points)=>{
    weights[0]-=points;
    weights[group.outcomes.indexOf(name)]+=points;
  };
  if(group.id==='civil_site'){
    if(sky==='heavyRain') shift('inundation',4);
    if(sky==='hot') shift('quality',3);
  }else if(['hot','veryCold'].includes(sky) && available[group.eventMap.thermal]?.refs.length)shift('thermal',4);
  let index=0;
  while(roll>=weights[index])roll-=weights[index++];
  if(!index)return {status:'none'};
  const id=group.eventMap[group.outcomes[index]], pool=available[id]?.refs;
  if(!pool?.length)return {status:'masked',id};
  const tier=severity<60?1:severity<90?2:3;
  if(id==='PHY.passage_blocked' && tier===1)return {status:'tier-mask',id,tier};
  const ref=pool[Math.floor(select*pool.length)];
  const target=ref.startsWith('lot.')?ref.split('.')[3]:ref.startsWith('svc.radio.')?ref.at(-1):ref.split('.')[1];
  return {status:'selected',id,tier,ref,target,duration:recipes[id].minutes?.[tier-1]??null};
}

export function slots(seed,season) {
  const days=[], events=[], receipts=[];
  const weatherIds={heavyRain:'heavy_rain',snow:'snow',veryCold:'cold',hot:'heat',wind:'strong_wind',cool:'dry_period'};
  for(let block=0;block<5;block++){
    const variant=random(stream(seed,'environment/'+season+'/'+block),100)<70?0:1;
    for(const [count,name] of weather[season][variant]){
      const at=days.length*DAY-1080;
      if(at>=0 && at<56*DAY && weatherIds[name])
        events.push({at,id:'ENV.'+weatherIds[name],duration:count*DAY,target:null});
      for(let i=0;i<count;i++)days.push(name);
    }
  }
  for(let week=0;week<8;week++)for(const group of groups){
    const key='civil-week.'+week+'/'+group.id;
    const source=stream(seed,key);
    const stage=week===0?'early':week<6?'middle':'late';
    const at=(week*7+1)*DAY;
    const draw=drawSlot(group,stage,days[week*7+1],random(source,100),random(source,100),random(source,4294967296)/4294967296);
    receipts.push({key,at,stage,...draw});
    if(draw.status==='selected'){
      events.push({at,...draw,cause:key});
      if(draw.id==='SVC.water_interruption')
        events.push({at:at+draw.duration,id:'REC.partial_restoration',target:draw.target,releases:key});
    }
  }
  return {events,receipts};
}
