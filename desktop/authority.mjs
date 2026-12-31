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
  async function execute(r,controls) {
    validateRequest(r);
    const {op,slot,revision}=r;
    if(op==='status'){
      if(r.engineEpoch!==undefined||r.sessionEpoch!==undefined||r.requestId!==undefined)throw Error('상태 요청 형식 오류');
      const {blocked,backup,failure}=store.status();
      const row=blocked?null:store.read(slot);
      if(blocked&&process.parentPort&&process.argv[3])console.log('LAB_BLOCKED '+JSON.stringify(failure?.split(',')[0].slice(0,65)));
      return {...session(),paused:paused||!!row?.turn,blocked,backup,inProgress:!!row?.turn,revision:row?.revision??0,hasSave:!!row?.state,unlocked:!blocked&&store.unlocked(slot),available:llmDialogue.available};
    }
    if((strict||r.engineEpoch!==undefined) && r.engineEpoch!==engineEpoch)throw Error('이전 실행입니다.');
    if((strict||r.sessionEpoch!==undefined) && r.sessionEpoch!==sessionEpoch)throw Error('닫힌 화면입니다.');
    if(op==='recover'){await store.recover();reset();return session();}
    if(op==='health')return {available:await llmDialogue.health()};
    const tracked=['load','start','act','import','delete'].includes(op);
    if((strict && tracked || controls && op==='act') && !r.requestId)throw Error('요청 번호 없음');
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
    if(op==='export'){
      if(row.turn)throw Error('진행 중인 행동을 마친 뒤 기록을 내보내세요. 지금은 백업할 수 있습니다.');
      return {raw:campaign.save(row.state)};
    }
    if(op==='ask'){
      if(row.state.outcome || !campaign.view(row.state).people.some(n=>n.id===r.npc && n.trust!==null))throw Error('대화할 수 없습니다.');
      return llmDialogue.reply(r.question);
    }
    if(row.turn&&op==='load'){
      if(!controls?.resume||!await controls.resume())throw Error('정지 상태입니다. 다시 이어 주세요.');
      paused=false;
      const result=await advance(row.turn.action,row.turn.request,row.turn);
      if(request)store.remember({...request,revision:result.revision});
      return result;
    }
    if(row.turn)throw Error('진행 중인 행동을 먼저 이어 주세요.');
    if(op==='load'){
      if(!row.state)return reject(Error('빈 저장 칸입니다.'));
      if(request)store.remember(request);
      paused=false;
      return {...session(),view:campaign.view(row.state),revision};
    }
    if(op==='act' && controls)return advance(r.id,request);
    let state;
    try{
      if(op==='start')state=campaign.prepare(r.start,{unlocked:store.unlocked(slot)});
      else if(op==='import')state=campaign.importSave(r.raw,{outcome:row.state?.outcome,unlocked:store.unlocked(slot)});
      else state=campaign.dispatch(row.state,r.id).state;
    }
    catch(e){return reject(e);}
    const view=campaign.view(state);
    if(request)request.revision=revision+1;
    const next=store.write(slot,revision,state,request);
    if(op!=='act'){sessionEpoch=randomUUID();paused=false;}
    return {...session(),revision:next,view};

    async function advance(action,original,saved){
      const {state,steps}=campaign.beginTurn(row.state,action);
      // Rehydrate the private iterator from the exact accepted input. Rebuild in memory
      // only, and check the durable boundary before allowing another simulation step.
      let elapsed=0;
      if(saved){
        for(;elapsed<saved.elapsed;elapsed++){
          if(steps.next().done)throw Error('진행 중인 행동의 분 경계 오류');
        }
        if(hash(JSON.stringify(state))!==saved.proof)throw Error('진행 중인 행동의 저장 무결성 오류');
      }
      while(true){
        if(!await controls.beforeMinute(state,elapsed)){
          paused=true;
          if(!elapsed)throw Error('정지 상태');
          const view={...campaign.view(state),actions:[]};
          if(saved?.elapsed===elapsed)
            return {...session(),revision,view,pendingRequestId:original.requestId};
          const pendingRequest={...original,revision:revision+1,status:'pending'};
          const turn={action,elapsed,proof:hash(JSON.stringify(state)),request:pendingRequest};
          const next=store.write(slot,revision,row.state,pendingRequest,turn);
          return {...session(),revision:next,view,pendingRequestId:original.requestId};
        }
        let step;
        try{step=steps.next();}
        catch(error){if(saved)throw error;return reject(error);}
        if(step.done){
          const finalRequest={...original,revision:revision+1,status:'accepted'};
          const next=store.write(slot,revision,state,finalRequest);
          return {...session(),revision:next,view:campaign.view(state),completedRequestId:original.requestId};
        }
        elapsed++;
      }
    }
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
  let pending=Promise.resolve(),native,callback;
  process.parentPort.on('message',({data:{id,request,rotate,snapshot,admission,control}})=>{
    if(control){
      if(callback?.id===id&&callback.kind===control.kind)callback.resolve(control.allowed);
      return;
    }
    if(snapshot){
      if(!native||snapshot.nativeRevision>native.nativeRevision)native=snapshot;
      return;
    }
    pending=pending.then(async()=>{
      if(rotate){run.reset();return;}
      armed=request.requestId==='lab-attempt';
      try {
        let revision=admission?.nativeRevision;
        async function fromMain(kind,data){
          const allowed=await new Promise(resolve=>{
            callback={id,kind,resolve};
            process.parentPort.postMessage({id,...data});
          });
          callback=null;
          return allowed;
        }
        const result=await run(request,{
          async resume(){
            const allowed=await fromMain('resume',{resumeTurn:true});
            revision=native?.nativeRevision;
            return allowed;
          },
          async beforeMinute(state,elapsed){
            // Native snapshots arrive outside the normal command queue.
            await new Promise(resolve=>setImmediate(resolve));
            // Round-trip before NPC intake so a latch already issued by main cannot
            // be overtaken by this P0, even if the utility had a full message queue.
            if(state.hasProposals){
              const allowed=await fromMain('intake',{intakeBoundary:{
                ...(fault==='npc-intake'&&request.op==='act'?{t:state.t,claims:state.npcClaims.food,seq:state.nextSeq,elapsed}:{})
              }});
              if(!allowed)return false;
            }
            return !!native&&!native.paused&&native.binding===admission.binding&&native.nativeRevision>=revision;
          },
        });
        process.parentPort.postMessage({id,result});
      }
      catch (error){
        if(fault)console.log('LAB_ERROR '+JSON.stringify({code:error.code,sqlite:error.errcode,stage:fault}));process.parentPort.postMessage({id,error:'저장 또는 실행에 실패했습니다. 저장본과 여유 공간을 확인하세요.'});}
    });
  });
}
