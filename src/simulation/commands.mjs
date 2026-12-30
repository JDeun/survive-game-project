import {clock,capacity,items,weight} from './district.mjs';
import {affected,closed} from './incidents.mjs';
import {regionService,useCapacity} from './selected.mjs';
import {foodAvailable,moveLot,units} from './resources.mjs';

export function serviceOpen(s,loc,item){
  return !!s.depots[loc] && clock(s.t)>=540 && clock(s.t)<(loc==='R'?1140:1020) &&
    (s.region?regionService(s,loc,item):!closed(s,loc) && !affected(s,'supply',loc) &&
      !(loc==='G'&&affected(s,'admin',loc)) && !(item==='water'&&affected(s,'water',loc)));
}

function ration(s,who,item,qty){
  const player=who===s;
  return ['water','food'].includes(item)&&[1,5,10].includes(qty)&&
    (player?who.inside&&!who.transit&&weight(s)+items[item].g*qty<=capacity:
      qty===1&&who.hunger>0&&!who.bag[item]&&who.observation?.open&&
      who.observation.loc===who.loc&&who.observation.at===s.t&&who.observation[item]>0)&&
    serviceOpen(s,who.loc,item)&&
    (item==='food'?foodAvailable(s,'depots.'+who.loc,s.depots[who.loc].food):s.depots[who.loc].water)>=qty;
}

// Identity comes from the caller's bound participant, never from the command.
export function authorize(s,who,p,offers){
  const player=who===s;
  if(!p||Object.getPrototypeOf(p)!==Object.prototype||Object.keys(p).sort().join(',')!=='actor,at,expires,id,loc'||
     !['actor','at','expires','id','loc'].every(k=>Object.hasOwn(p,k))||typeof p.id!=='string'||p.id.length>128||
     s.outcome||p.actor!==(player?'P':who.id)||p.loc!==who.loc||p.at!==s.t||p.expires!==s.t+1||
     (!player&&(!s.npcs.includes(who)||who.deadAt!=null||who.busyUntil>s.t||who.proposal!==p||who.lastAttempt===s.t)))return;
  const offer=player?offers.find(a=>a.id===p.id):null;
  if(player&&!offer)return;
  const match=/^claim_service:(food|water):(1|5|10)$/.exec(p.id);
  if(!match)return offer;
  const item=match[1],qty=Number(match[2]);
  if(!ration(s,who,item,qty))return;
  return player?offer:{id:p.id,item,qty};
}

export function handover(s,who,item,qty){
  if(!ration(s,who,item,qty))return false;
  if(s.region)useCapacity(s,'svc.'+who.loc+'.distribution');
  if(who!==s)moveLot(s,item,'depots.'+who.loc,who.id,units[item]*qty);
  s.depots[who.loc][item]-=qty;
  who.bag[item]+=qty;
  if(who===s)s.stats.claimed+=qty;
  else s.npcClaims[item]+=qty;
  return true;
}
