// First-region authoring (Q1). Only the simulation supplies causes and receipts.
import {DAY,random,routes} from './district.mjs';
import {history} from './history.mjs';
import {recipes,slots,weather,stream} from './slots.mjs';

const edges=routes.slice(0,8).map(e=>'edge.'+e.id);
const zones=recipes['PHY.fire'].refs, entries=recipes['PHY.passage_blocked'].refs;
const distribution=recipes['SVC.supply_interruption'].refs;
const radio=recipes['SVC.communication_interruption'].refs;
const admins=['svc.G.information'];
const source='aid.source.external.1';
const announcement=history.find(row=>row[1]==='W04')[0];
const arrivals=[16,20,32,44].map(day=>day*DAY);

// §25.3.1. Only issue the next receipt at its own boundary. The plan owns
// the single delay/cancellation draw, never the UI or a calendar lottery.
export function* aidAtBoundary(s){
  if(s.t<announcement||s.t%DAY)return;
  for(const [index,due] of arrivals.entries()){
    const batch=index+1,plan=s.region.plans[batch],at=s.t;
    const receipt={at,ref:source,batch,destination:'G',revision:1,authorized:true,committed:true};
    let id;
    if(!plan&&at===due-2*DAY){
      id='REC.aid_plan';
      Object.assign(receipt,{W04:true,due});
    }else if(plan&&!plan.closed&&at===plan.due){
      id=plan.cancel||blocked(s,'G')?'REC.support_cancellation':'REC.aid_arrival';
      if(id==='REC.aid_arrival')Object.assign(receipt,{transported:true,capacity:252});
    }else continue;
    yield {id,at,ref:source,target:'G',cause:id+'/'+batch,receipt};
  }
}
const operators={C:'N03',G:'N04',R:'N05',W:'N03'};
const weatherIds={heavyRain:'heavy_rain',snow:'snow',veryCold:'cold',hot:'heat',wind:'strong_wind'};
const conditions=['cool','wind','cold','veryCold'];
const releases=['REC.partial_restoration','REC.assessment_clearance','REC.restriction_release'];
const targets={
  'SOC.departure':edges,'SOC.arrival':edges,'HLT.environment_assessment':entries,
  'HLT.use_hold':entries,'GOV.access_restriction':entries,'GOV.local_control_change':admins,
  'HLT.health_burden':['svc.R.rest','svc.G.distribution'],'HLT.illness_context':zones,
  'HLT.hygiene_deterioration':zones,'GOV.shelter_access_change':['svc.R.admission','svc.R.rest'],
  'REC.aid_plan':[source],'REC.aid_arrival':[source],'REC.support_cancellation':[source],
  'REC.aid_distribution':distribution,
};
const actions={
  'SOC.cooperation':['handover','claim_service','assist','travel_together'],
  'SOC.group_conflict':['nonconsensual_transfer','resist','withdraw'],
  'SOC.coercion_loss':['nonconsensual_transfer','resist','withdraw'],
  'REC.aid_distribution':['claim_service'],
};
const claims=['CON.air_conflict_context','CON.shelling_context','CON.ground_force_context',
  'CON.nuclear_context','CON.biological_context','CON.chemical_context','CON.emp_context','ENV.earthquake_context'];
export function firstRegion(seed,season){
  const {receipts}=slots(seed,season);
  const calendar=[],days=[];
  for(let block=0;block<5;block++){
    const variant=random(stream(seed,'environment/'+season+'/'+block),100)<70?0:1;
    for(const [count,name] of weather[season][variant])for(let i=0;i<count;i++)days.push(name);
  }
  for(const d of receipts)if(d.status==='selected'){
    const review=random(stream(seed,'review/'+d.key),100);
    calendar.push({...d,cause:d.key,review:review<70?1:review<90?2:0,revision:1});
  }
  let dry=0,thaw=0;
  for(let i=0;i<days.length && i*DAY-1080<56*DAY;i++){
    const sky=days[i],at=Math.max(0,i*DAY-1080),end=(i+1)*DAY-1080;
    if(!conditions.includes(sky))dry=0;
    if(['snow','cool','cold','veryCold'].includes(sky))thaw=0;
    const add=(id,time,until=end)=>calendar.push({id,at:time,sky,until,ref:edges[0],cause:id+'@'+time,dry,thaw});
    if(weatherIds[sky]&&sky!==days[i-1]){
      let last=i+1;
      while(days[last]===sky)last++;
      add('ENV.'+weatherIds[sky],at,last*DAY-1080);
    }
    if(!['snow','cool','cold','veryCold'].includes(sky)){
      if(thaw<2880 && thaw+end-at>=2880){add('thaw',at+2880-thaw);calendar.at(-1).thaw=2880;}
      thaw+=end-at;
    }
    if(conditions.includes(sky)){
      const previous=dry;
      dry+=end-at;
      if(previous<2880&&dry>=2880){
        let last=i+1;
        while(conditions.includes(days[last]))last++;
        add('ENV.dry_period',end-dry+2880,last*DAY-1080);
      }
    }
  }
  return {calendar:calendar.filter((e,i)=>calendar.findLastIndex(x=>x.cause===e.cause)===i).sort((a,b)=>a.at-b.at),draws:receipts,
    region:{seen:{},active:[],ground:{},floor:{},quality:{},records:[],plans:{},usage:{},policy:{},inspections:{},occupancy:0}};
}
const place=ref=>ref.startsWith('lot.')?ref.split('.')[3]:ref.startsWith('svc.radio.')?ref.at(-1):ref.split('.')[1];
const operator=(s,site)=>s.npcs.find(n=>n.id===operators[site] && n.deadAt==null && n.loc===site && n.busyUntil<=s.t);
const current=(s,e)=>e.until==null || e.until>s.t;
export const restrictions=(s,site)=>s.region.active.filter(e=>current(s,e)&&e.site===site);
export const blocked=(s,site)=>restrictions(s,site).some(e=>e.kind==='hold'||e.kind==='entry'||e.kind==='hygiene'||e.kind==='structure'&&e.tier>1);
export function capacityAt(s,ref,item){
  const site=place(ref),rest=ref==='svc.R.rest';
  let cap=rest?4:2;
  for(const e of restrictions(s,site)){
    if(e.kind==='structure'||e.ref===ref && (e.kind!=='water'||item==='water'))
      cap=Math.min(cap,e.tier===1?(rest?2:1):0);
  }
  if(rest)return Math.max(0,cap-s.region.occupancy);
  const u=s.region.usage[ref];
  if(u?.at===s.t)return 0;
  const window=ref==='svc.C.exchange'?6:2;
  return Math.max(0,cap-(u && Math.floor(u.at/window)===Math.floor(s.t/window)?u.count:0));
}
export function useCapacity(s,ref){
  const u=s.region.usage[ref],window=ref==='svc.C.exchange'?6:2;
  s.region.usage[ref]={at:s.t,count:1+(u&&Math.floor(u.at/window)===Math.floor(s.t/window)?u.count:0)};
}
export function regionService(s,site,item){
  return !!operator(s,site)&&!blocked(s,site)&&capacityAt(s,'svc.'+site+'.distribution',item)>0;
}

function authorize(s,e){
  const {id,ref,receipt:r}=e;
  if(!r || r.at!==s.t || r.ref!==ref || r.committed!==true || r.event!==id)return false;
  if(targets[id]&&!targets[id].includes(ref))return false;
  if(claims.includes(id)){
    const i=claims.indexOf(id);
    return r.received&&r.authorized&&r.text && (i<3?ref==='INFO.C'+(i+1):ref==='edition.'+id&&r.special);
  }
  const actor=id=>id==='P'?s:s.npcs.find(n=>n.id===id && n.id!=='N09' && n.deadAt==null);
  if(actions[id])return actor(r.actor)&&actions[id].includes(r.action)&&
    (id==='REC.aid_distribution'?r.quantity>0&&r.loc===place(ref):ref==='actor.'+r.actor);
  if(id==='SOC.arrival'||id==='SOC.departure'){
    const person=actor(r.actor);
    return person&&edges.includes(ref)&&[r.from+'-'+r.to,r.to+'-'+r.from].includes(ref.slice(5))&&
      (id==='SOC.arrival'?r.completed&&r.capacity>0&&person.loc===r.to:r.permitted&&person.loc===r.from);
  }
  if(id==='SOC.household_separation'||id==='SOC.household_reunion'){
    const a=actor(r.actor),b=actor(r.other);
    return a&&b&&a!==b&&a.home&&a.home===b.home&&ref==='actor.'+r.actor&&
      (id==='SOC.household_reunion'?a.loc===b.loc&&r.consent:a.loc!==b.loc);
  }
  if(!r.authorized)return false;
  switch(id){
    case 'GOV.shelter_access_change':return Number.isInteger(r.occupied)&&r.occupied>=0&&r.occupied<=4;
    case 'GOV.local_control_change':return r.resolver==='N04'&&operator(s,'G')&&typeof r.policy==='string';
    case 'HLT.health_burden':return Number.isInteger(r.demand)&&r.demand>0;
    case 'HLT.illness_context':return !!r.text;
    case 'HLT.hygiene_deterioration':return !!r.assessed;
    default:return false;
  }
}

function resolve(s,e){
  const q=s.region,r=e.receipt;
  const a=q.active.find(a=>a.cause===e.releases && a.ref===e.ref && a.revision===e.revision && current(s,a));
  if(!a||!r||!Number.isSafeInteger(r.at)||r.authorized!==true||r.ref!==a.ref||r.cause!==a.cause||r.revision!==a.revision||
    a.reviewAt==null||s.t<a.reviewAt||r.at>s.t||r.at<a.reviewAt||!r.committed)return false;
  if(a.kind==='hold'||a.kind==='entry'){
    if(e.id!==releases[a.kind==='hold'?1:2] || r.action!=='search' || r.started<a.reviewAt ||
      !Number.isSafeInteger(r.started)||r.at-r.started!==5 || r.at>=s.t || !r.visible || r.actor!==operator(s,a.site)?.id ||
      restrictions(s,a.site).some(x=>x.kind==='structure'&&x.tier>1))return false;
  }else if(a.kind==='hygiene'){
    if(e.id!==releases[1]||!r.assessed)return false;
  }else if(e.id!==releases[0] || !r.available || (a.kind==='signal' ?
    r.actor!=='authority.radio.'+a.site||!r.remaining : !operator(s,a.site)||r.actor!==operators[a.site]||blocked(s,a.site)))return false;
  q.active.splice(q.active.indexOf(a),1);
  return true;
}

function aid(s,e){
  const {receipt:r,id,ref}=e,q=s.region;
  if(ref!==source||!r?.authorized||!r.committed||r.at!==s.t||r.ref!==ref||r.destination!=='G'||
     !Number.isInteger(r.batch)||r.batch<1||r.batch>4||r.revision!==1)return false;
  const plan=q.plans[r.batch];
  if(id==='REC.aid_plan'){
    if(plan||!r.W04||!Number.isSafeInteger(r.due)||r.due<=s.t)return false;
    const roll=random(stream(s.start.seed,'aid/'+r.batch),100);
    q.plans[r.batch]={due:r.due+(roll>=70&&roll<90?2*DAY:0),cancel:roll>=90,water:168,food:84};
  }else{
    if(!plan||plan.closed)return false;
    if(id==='REC.support_cancellation'){
      plan.closed='cancelled';
    }else{
      if(plan.cancel||s.t!==plan.due||!r.transported||r.capacity<252||!Number.isFinite(r.capacity))return false;
      for(const item of ['water','food']){
        s.depots.G[item]+=plan[item];
        plan[item]=0;
      }
      plan.closed='delivered';
    }
  }
  return true;
}

// The calendar and P7 receipts are private. No renderer operation accepts an event.
export function transition(s,e){
  const q=s.region,{id,ref,cause,at,tier}=e;
  if(!q||!cause||Object.hasOwn(q.seen,cause)||s.outcome||s.t!==at||!ref)return false;
  const site=place(ref);
  const add=(kind,scope=ref,until=null,reviewAt=null,level=tier)=>
    q.active.push({kind,id,ref:scope,cause,site,revision:1,until,reviewAt,tier:level});
  if(recipes[id]){
    const d=s.draws.find(x=>x.key===cause);
    if(!d||d.status!=='selected'||!recipes[id].refs.includes(ref)||e.revision!==1||
       ['at','stage','ref','target','tier','duration','id'].some(k=>e[k]!==d[k])||
       e.target!==site||![1,2,3].includes(tier)||e.duration!==(recipes[id].minutes?.[tier-1]??null)||
       ![0,1,2].includes(e.review)||id==='PHY.passage_blocked'&&tier===1)return false;
    if(q.active.some(a=>a.ref===ref&&a.id===id&&current(s,a))){d.status='suppressed';return false;}
    const end=at+e.duration,review=e.review?at+e.review*e.duration:null;
    const entry='entry.'+site;
    if(id==='PHY.stock_quality_loss'){
      const owner={C:'shop',W:'warehouse',G:'depots.G',R:'depots.R'}[site];
      const lot=s.ledger?.food?.find(l=>l.ref===ref);
      if(!lot||lot.held[owner]!==lot.amount||q.quality[ref]===0){d.status='ineligible';return false;}
      q.quality[ref]=Math.max(0,(q.quality[ref]??1000)-[100,250,500][tier-1]);
    }else if(id==='PHY.fire'||id==='PHY.inundation'){
      add('episode',ref,end);
      add('hold',entry,null,tier===1?end:null);
      if(tier===3)add('structure');
      if(id==='PHY.inundation')q.floor[site]='wet';
    }else if(id==='PHY.structural_damage')add('structure');
    else if(id==='PHY.passage_blocked')add('entry',ref,null,review);
    else {
      const kind={'SVC.power_interruption':'blackout','SVC.water_interruption':'water',
        'SVC.communication_interruption':'signal','SVC.thermal_service_interruption':'heating',
        'SVC.sanitation_interruption':'sanitation','SVC.supply_interruption':'supply',
        'GOV.local_admin_change':'admin'}[id];
      if(kind!=='signal'&&!s.npcs.some(n=>n.id===operators[site]&&n.deadAt==null)){d.status='ineligible';return false;}
      add(kind,ref,null,review);
    }
    d.status='applied';
  }else if(id==='thaw'||id.startsWith('ENV.')&&!id.endsWith('context')){
    if(!edges.includes(ref)||!Number.isFinite(e.until)||e.until<at||
       (id==='thaw'?!(e.thaw>=2880 && !['cool','snow','cold','veryCold'].includes(e.sky)):
       id==='ENV.dry_period'?!(conditions.includes(e.sky)&&e.dry>=2880):!Object.hasOwn(weatherIds,e.sky)||id!=='ENV.'+weatherIds[e.sky]))return false;
    for(const edge of edges){
      const g=q.ground[edge]??={};
      if(id==='ENV.heavy_rain')Object.assign(g,{wet:true,wetted:at});
      if(id==='ENV.snow')g.snow=true;
      if(id==='thaw'&&g.snow)Object.assign(g,{snow:false,wet:true,wetted:at});
      if(id==='ENV.dry_period'&&g.wet&&!g.ingress&&at-g.wetted>=2880)g.wet=false;
      if(id==='ENV.strong_wind')g.windUntil=e.until;
    }
    if(id==='ENV.dry_period')q.dryUntil=e.until;
    else if(id!=='thaw')s.weather={id,until:e.until};
  }else if(releases.includes(id)){
    if(!resolve(s,e))return false;
  }else if(['REC.aid_plan','REC.aid_arrival','REC.support_cancellation'].includes(id)){
    if(!aid(s,e))return false;
  }else if(['HLT.environment_assessment','HLT.use_hold','GOV.access_restriction'].includes(id)){
    const a=q.active.find(x=>x.ref===ref&&x.cause===e.parent&&x.revision===e.revision&&['hold','entry'].includes(x.kind));
    if(!a||!entries.includes(ref)||id==='HLT.use_hold'&&a.kind!=='hold'||id==='GOV.access_restriction'&&a.kind!=='entry')return false;
  }else{
    if(!authorize(s,e))return false;
    if(id==='HLT.hygiene_deterioration')add('hygiene',ref,null,at+DAY,2);
    if(id==='GOV.shelter_access_change')q.occupancy=e.receipt.occupied;
    if(id==='GOV.local_control_change')q.policy[ref]=e.receipt.policy;
  }
  q.seen[cause]=true;
  if(['PHY.fire','PHY.inundation','PHY.passage_blocked'].includes(id)){
    for(const child of ['HLT.environment_assessment',id==='PHY.passage_blocked'?'GOV.access_restriction':'HLT.use_hold'])
      transition(s,{id:child,at,cause:cause+'/'+child,parent:cause,revision:1,ref:'entry.'+site});
  }
  q.records.push({id,at,ref,cause,...(e.receipt?{receipt:structuredClone(e.receipt)}:{})});
  return true;
}

export function reviewAtBoundary(s){
  const q=s.region;
  if(s.t<q.dryUntil){
    for(const ground of Object.values(q.ground))if(ground.wet&&!ground.ingress&&s.t-ground.wetted>=2880)ground.wet=false;
  }
  for(const a of [...q.active]){
    if(!a.reviewAt||a.reviewAt>s.t||a.kind==='hygiene')continue;
    if(a.kind==='entry'||a.kind==='hold'){
      const {ref,site,cause,revision}=a, person=operator(s,site), job=q.inspections[cause];
      const safe=!restrictions(s,site).some(e=>e.kind==='structure'&&e.tier>1||e.kind==='episode');
      if(job){
        const custodian=s.npcs.find(n=>n.id===job.actor);
        if(!safe||custodian?.loc!==site||custodian.deadAt!=null)delete q.inspections[cause];
        else if(s.t>job.started+5){
          transition(s,{id:releases[a.kind==='hold'?1:2],at:s.t,ref,cause:'review/'+cause,releases:cause,revision,
            receipt:{actor:job.actor,started:job.started,ref,cause,revision,at:job.started+5,
              action:'search',authorized:true,committed:true,visible:true}});
          delete q.inspections[cause];
        }
      }else if(safe&&person){
        person.busyUntil=s.t+5;
        q.inspections[cause]={actor:person.id,started:s.t};
      }
      continue;
    }
    if(a.reviewAt!==s.t&&s.t%60!==0)continue;
    const {ref,site,cause,revision}=a;
    const actor=a.kind==='signal'?'authority.radio.'+site:operators[site];
    transition(s,{id:releases[0],at:s.t,ref,cause:'release/'+cause,releases:cause,revision,
      receipt:{actor,ref,cause,revision,at:s.t,authorized:true,committed:true,available:true,remaining:s.t<56*DAY-30}});
  }
}
