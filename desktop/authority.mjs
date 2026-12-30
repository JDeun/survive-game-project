import {readFileSync} from 'node:fs';
import {geography,sourceFiles} from '../prototype/map.mjs';
import { storage } from './storage.mjs';
import { campaign } from '../src/simulation/campaign.mjs';
import { llmDialogue } from '../src/simulation/dialogue.mjs';

export function validateRequest(r) {
  const keys={geometry:[],status:[],load:[],backup:[],recover:[],health:[],export:[],import:['raw'],act:['id'],start:['start'],ask:['question','npc']};
  if(!r || typeof r.op!=='string' || !Object.hasOwn(keys,r.op) || ![1,2,3].includes(r.slot) ||
    !Number.isSafeInteger(r.revision) || r.revision<0 ||
    JSON.stringify(Object.keys(r).sort())!==JSON.stringify(['op','slot','revision',...keys[r.op]].sort())) throw Error('요청 형식 오류');
  if(r.op==='start' && (!r.start || JSON.stringify(Object.keys(r.start).sort())!==JSON.stringify(['name','prep','reserve','season','seed']))) throw Error('준비 형식 오류');
  for(const key of keys[r.op]) if(key!=='start' && (typeof r[key]!=='string'||r[key].length>(key==='raw'?4000000:120))) throw Error('입력 형식 오류');
}
export function createAuthority(path) {
  const store=storage(path);
  let geometry;
  return async function execute(r) {
    validateRequest(r);
    const {op,slot,revision}=r;
    if(op==='status'){
      const {blocked,backup}=store.status();
      const row=blocked?null:store.read(slot);
      return {blocked,backup,revision:row?.revision??0,hasSave:!!row?.state,available:llmDialogue.available};
    }
    if(op==='recover'){ await store.recover();return {}; }
    if(op==='health')return {available:await llmDialogue.health()};
    const row=store.read(slot);
    if(row.revision!==revision) throw Error('저장본이 바뀌었습니다.');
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
    if(op==='load')return {view:campaign.view(row.state),revision};
    const state=op==='start'?campaign.prepare(r.start):op==='import'?campaign.restore(r.raw):campaign.dispatch(row.state,r.id).state;
    const view=campaign.view(state);
    return {revision:store.write(slot,revision,state),view};
  };
}

if(process.parentPort){
  const run=createAuthority(process.argv[2]);
  let pending=Promise.resolve();
  process.parentPort.on('message',({data:{id,request}})=>{
    pending=pending.then(async()=>{
      try {process.parentPort.postMessage({id,result:await run(request)});}
      catch {process.parentPort.postMessage({id,error:'저장 또는 실행에 실패했습니다. 저장본과 여유 공간을 확인하세요.'});}
    });
  });
}
