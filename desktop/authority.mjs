import {randomUUID} from 'node:crypto';
import {hash} from './recovery.mjs';
import {readFileSync,closeSync,mkdirSync} from 'node:fs';
import {geography,sourceFiles} from '../prototype/map.mjs';
import { storage } from './storage.mjs';
import { campaign } from '../src/simulation/campaign.mjs';
import { llmDialogue } from '../src/simulation/dialogue.mjs';

export function validateRequest(r) {
  const keys={delete:[],receipt:[],geometry:[],status:[],load:[],backup:[],recover:[],health:[],export:[],import:['raw'],act:['id'],start:['start'],ask:['question','npc']};
  if(!r || Object.getPrototypeOf(r)!==Object.prototype || typeof r.op!=='string' || !Object.hasOwn(keys,r.op) || ![1,2,3].includes(r.slot) ||
    !Number.isSafeInteger(r.revision) || r.revision<0 ||
    JSON.stringify(Object.keys(r).sort())!==JSON.stringify(['op','slot','revision',...keys[r.op],...['requestId','engineEpoch','sessionEpoch'].filter(k=>Object.hasOwn(r,k))].sort())) throw Error('요청 형식 오류');
  for(const key of ['engineEpoch','sessionEpoch','requestId'])
    if(Object.hasOwn(r,key) && (typeof r[key]!=='string'||!(/^[a-zA-Z0-9_-]{1,80}$/).test(r[key])))throw Error('요청 식별자 오류');
  if((r.op==='receipt'||r.op==='delete')&&!r.requestId)throw Error('요청 번호 없음');
  if(r.op==='start' && (!r.start || JSON.stringify(Object.keys(r.start).sort())!==JSON.stringify(['name','prep','reserve','season','seed']))) throw Error('준비 형식 오류');
  for(const key of keys[r.op]) if(key!=='start' && (typeof r[key]!=='string'||r[key].length>(key==='raw'?4000000:120))) throw Error('입력 형식 오류');
}
const canonical=value=>value && typeof value==='object'?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;

export function createAuthority(path,{strict=false,checkpoint}={}) {
  const store=storage(path,{checkpoint});
  const engineEpoch=randomUUID();
  let sessionEpoch=randomUUID(),paused=true;
  const session=()=>({engineEpoch,sessionEpoch,paused});
  const reset=()=>{sessionEpoch=randomUUID();paused=true;};
  let geometry;
  async function execute(r) {
    validateRequest(r);
    const {op,slot,revision}=r;
    if(op==='status'){
      if(r.engineEpoch!==undefined||r.sessionEpoch!==undefined||r.requestId!==undefined)throw Error('상태 요청 형식 오류');
      const {blocked,backup,failure}=store.status();
      const row=blocked?null:store.read(slot);
      if(blocked&&process.parentPort&&process.argv[3])console.log('LAB_BLOCKED '+JSON.stringify(failure?.split(',')[0].slice(0,65)));
      return {...session(),blocked,backup,revision:row?.revision??0,hasSave:!!row?.state,unlocked:!!row?.state?.outcome?.startsWith('SURVIVED'),available:llmDialogue.available};
    }
    if((strict||r.engineEpoch!==undefined) && r.engineEpoch!==engineEpoch)throw Error('이전 실행입니다.');
    if((strict||r.sessionEpoch!==undefined) && r.sessionEpoch!==sessionEpoch)throw Error('닫힌 화면입니다.');
    if(op==='recover'){await store.recover();reset();return session();}
    if(op==='health')return {available:await llmDialogue.health()};
    const tracked=['load','start','act','import','delete'].includes(op);
    if(strict && tracked && !r.requestId)throw Error('요청 번호 없음');
    const {engineEpoch:engine,sessionEpoch:screen,...body}=r;
    const fingerprint=hash(JSON.stringify(canonical(body)));
    const request=tracked && r.requestId?{requestId:r.requestId,slot,op,fingerprint,status:'accepted',revision}:undefined;
    const prior=r.requestId && store.receipt(r.requestId);
    if(op==='receipt'||prior){
      if(!prior||prior.slot!==slot)throw Error('영수증 없음');
      if(op!=='receipt' && prior.fingerprint!==fingerprint)throw Error('같은 요청 번호에 다른 내용입니다.');
      const {fingerprint:privateHash,...receipt}=prior;
      return {receipt,historical:true};
    }
    if(strict && paused && op==='act')throw Error('정지 상태');
    const row=store.read(slot);
    function reject(error){
      if(request)store.remember({...request,status:'rejected'});
      throw error;
    }
    if(row.revision!==revision)return reject(Error('저장본이 바뀌었습니다.'));
    if(op==='delete'){
      if(!row.state)return reject(Error('빈 저장 칸입니다.'));
      store.retire(slot,request);reset();
      return {...session(),revision:0};
    }
    if(op==='backup'){await store.backup();return {};}
    if(op==='geometry'){
      geometry??=sourceFiles.map(path=>JSON.parse(readFileSync(new URL('..'+path,import.meta.url))));
      return {svg:geography(campaign.view(row.state),...geometry)};
    }
    if(op==='export')return {raw:campaign.save(row.state)};
    if(op==='ask'){
      if(row.state.outcome || !campaign.view(row.state).people.some(n=>n.id===r.npc && n.trust!==null))throw Error('대화할 수 없습니다.');
      return llmDialogue.reply(r.question);
    }
    if(op==='load'){
      if(!row.state)return reject(Error('빈 저장 칸입니다.'));
      if(request)store.remember(request);
      paused=false;
      return {...session(),view:campaign.view(row.state),revision};
    }
    let state;
    try{state=op==='start'?campaign.prepare(r.start,{unlocked:!!row.state?.outcome?.startsWith('SURVIVED')}):op==='import'?campaign.restore(r.raw):campaign.dispatch(row.state,r.id).state;}
    catch(e){return reject(e);}
    const view=campaign.view(state);
    if(request)request.revision=revision+1;
    const next=store.write(slot,revision,state,request);
    if(op!=='act'){sessionEpoch=randomUUID();paused=false;}
    return {...session(),revision:next,view};
  }
  return Object.assign(execute,{reset});
}

if(process.parentPort){
  let armed=false;
  const fault=process.argv[3];
  const run=createAuthority(process.argv[2],{strict:true,checkpoint:(key,fd)=>{
    if(!armed||!fault)return;
    if(fault==='restore-error'&&key==='restore-rename')mkdirSync(process.argv[2]);
    if(fault==='backup-error'&&key==='backup-publish')mkdirSync(process.argv[2]+'.third');
    if(fault==='sync-error'&&key==='profile-fsync')closeSync(fd);
    if(fault===key){
      console.log('LAB_KILL '+key);
      process.kill(process.pid,'SIGKILL');
    }
  }});
  process.parentPort.postMessage({id:0,runtime:{node:process.versions.node,electron:process.versions.electron,arch:process.arch}});
  let pending=Promise.resolve(),native;
  process.parentPort.on('message',({data:{id,request,rotate,snapshot,admission}})=>{
    if(snapshot){
      if(!native||snapshot.nativeRevision>native.nativeRevision)native=snapshot;
      return;
    }
    pending=pending.then(async()=>{
      if(rotate){run.reset();return;}
      armed=request.requestId==='lab-attempt';
      try {
        if(request.op==='act'){
          await new Promise(resolve=>setImmediate(resolve));
          if(!native||native.paused||native.binding!==admission.binding||
              native.nativeRevision!==admission.nativeRevision)throw Error('정지 상태');
        }
        process.parentPort.postMessage({id,result:await run(request)});
      }
      catch (error){
        if(fault)console.log('LAB_ERROR '+JSON.stringify({code:error.code,sqlite:error.errcode,stage:fault}));process.parentPort.postMessage({id,error:'저장 또는 실행에 실패했습니다. 저장본과 여유 공간을 확인하세요.'});}
    });
  });
}
