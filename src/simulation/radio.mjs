import {moveLot} from './resources.mjs';
import {history} from './history.mjs';
import {affected,broadcast} from './incidents.mjs';
import {day} from './district.mjs';

export function radioState() {
  return {channels:{radio:'A',hall:'A'},hallQ:0,hallUntil:0,received:[]};
}

// A and B alternate. C overlaps both. A minute carries one authored fragment,
// never the unwitnessed rest of its bulletin.
function fragment(s,channel) {
  const minute=s.t%30, cycle=s.t-minute;
  if(affected(s,'signal',channel) && (channel!=='C'||!affected(s,'signal')))
    return {status:'noise',text:'잡음 뒤로 아무 소리도 들리지 않는다.'};
  if(channel==='A' && minute>=15 || channel==='B' && minute<15)
    return {status:'off',text:'아직 이 채널의 방송 시간이 아니다.'};
  const [issued,ref,title,detail]=history.findLast(row=>row[0]<=s.t);
  const source=channel==='A'?'공식':channel==='B'?'지역':'주민';
  const issuedAt=cycle+(channel==='B'?15:0);
  const base={source,issuedAt,contentAt:issuedAt,status:'heard'};
  if(channel==='A')return {...base,contentAt:issued,claim:ref,text:minute%2?detail:title};
  if(channel==='C' && minute>=5 && minute<10)
    return {...base,issuedAt:cycle+5,claim:'queue-'+cycle,text:'“회관 배급이 저녁 여섯 시까지라던데요.”'};
  if(channel==='B' && minute<20)
    return {...base,claim:'hours-'+cycle,corrects:'queue-'+cycle,contentAt:cycle+5,text:'정정합니다. 회관 배급 마감은 오후 다섯 시입니다.'};
  return {...base,claim:channel+'-'+cycle,text:broadcast(s,channel),tip:channel==='C' && day(s.t)%3===1};
}

export function reception(s, device, listeners, switching=false) {
  const channel=s.channels[device];
  const charge=device==='radio'?s.power.radio:s.hallQ;
  if(charge<2)return;
  moveLot(s,'cell',device,device,2,'spent');
  if(device==='radio')s.power.radio-=2;
  else s.hallQ-=2;
  s.batteries.findLast(b=>b.device===device).spent+=2;
  if(!listeners.length)return;
  const data={device,channel,receivedAt:s.t+1,minute:s.t,...fragment(s,channel)};
  for(const listener of listeners){
    if(listener===s && switching)continue;
    if(data.corrects)for(const r of listener.received){
      if(r.claim===data.corrects && !r.correctedAt)r.correctedAt=data.receivedAt;
    }
    listener.received.push({...data});
    if(listener===s && data.tip)s.warehouseTip=true;
  }
}

export function radioMinute(s, action, first) {
  const {receiver,channel}=action;
  const hallOn=s.hallUntil>s.t || receiver==='hall';
  if(!receiver && !hallOn)return;
  const local=s.loc==='G' && s.inside && !s.transit;
  const people=s.npcs.filter(n=>n.loc==='G' && n.deadAt==null && n.busyUntil<=s.t);
  for(const device of ['radio','hall']){
    if(device==='radio' ? receiver!=='radio' : !hallOn)continue;
    const listeners=people.filter(n=>n.attention===device && (device==='hall'||local));
    if(device===receiver && (device!=='hall'||local))listeners.push(s);
    const switching=first && device===receiver && channel!==s.channels[device];
    reception(s,device,listeners,switching);
    if(switching)s.channels[device]=channel;
  }
}

export function heardSummary(s,from,channel) {
  const fragments=s.received.slice(from);
  const heard=fragments.filter(r=>r.status==='heard');
  const last=heard.at(-1)??fragments.at(-1);
  if(!last)return '채널을 바꾸는 동안에는 듣지 못했다.';
  const text=channel+' 채널 · '+[...new Set((heard.length?heard:fragments).map(r=>r.text))].join(' ');
  s.reports.unshift({...last,at:s.t,text,fragments:fragments.map(r=>r.minute)});
  return text;
}

export function radioActions(s,add){
  const local=s.loc==='G' && s.inside;
  if(local && !s.hallQ && s.bag.cell)
    add('radio','replace_cell:hall','회관 수신기에 전지 넣기',2,'work',()=>{
      s.bag.cell--;s.hallQ=120;s.batteries.push({device:'hall',at:s.t,spent:0});
    },{indoor:true});
  for(const device of ['radio','hall']){
    const hall=device==='hall';
    if(hall?!local:!s.bag.radio)continue;
    const q=hall?s.hallQ:s.power.radio;
    if(q<2)continue;
    for(const [channel,label] of Object.entries({A:'공식',B:'지역',C:'주민'})){
      const prefix=hall?'회관 ':'';
      const changed=channel!==s.channels[device];
      const from=s.received.length;
      const meta={receiver:device,channel,indoor:hall};
      const finish=()=>heardSummary(s,from,channel);
      if(q>=20)add('radio','radio:'+(hall?'hall:':'')+channel,
        prefix+channel+' · '+label+' 방송'+(changed?' · 전환 1분 포함':''),10,'wait',finish,meta);
      add('radio','radio:minute:'+device+':'+channel,prefix+channel+(changed?'로 전환':' 1분 듣기'),1,'wait',finish,meta);
    }
  }
  if(local && s.hallQ>=2)add('radio','radio:relay','회관 수신기를 켜 둔다 · 최대 10분',1,'wait',()=>{
    s.hallUntil=s.t+10;
  },{indoor:true});
}
