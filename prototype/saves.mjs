const campaign=window.til?null:(await import('../src/simulation/campaign.mjs')).campaign;
const llmDialogue=window.til?null:(await import('../src/simulation/dialogue.mjs')).llmDialogue;

export const desktop=!!window.til;
export const slots={slot:1,revision:0,hasSave:false,backup:false,blocked:false,unsaved:false,available:false};
let state,base;
const key=()=> 'survive:WAR-KR-01:v1'+(slots.slot===1?'':':'+slots.slot);
const earned=()=>localStorage.getItem(key()+':first-success')==='1';
function savedSurvival(raw){
  try{return JSON.parse(raw)?.outcome?.startsWith('SURVIVED')===true&&campaign.restore(raw).outcome.startsWith('SURVIVED');}
  catch{return false;}
}
const request=(op,fields={})=>window.til.request({op,slot:slots.slot,revision:slots.revision,...fields});
export async function select(slot){
  if(![1,2,3].includes(slot))throw Error('저장 칸 오류');
  slots.slot=slot;
  slots.unsaved=false;
  state=null;
  if(desktop) Object.assign(slots,await request('status'));
  else {
    base=null;
    slots.hasSave=slots.backup=false;
    try{
      base=localStorage.getItem(key());
      slots.hasSave=base!==null;
      slots.unlocked=earned()||savedSurvival(base);
      slots.backup=!!localStorage.getItem(key()+':backup');
      slots.blocked=false;
    } catch {slots.blocked=true;}
  }
}
async function write(raw,success=false){
  const name=key();
  if(!navigator.locks) throw Error('저장 잠금을 지원하지 않습니다. 기록을 내보내세요.');
  await navigator.locks.request(name,()=>{
    if(localStorage.getItem(name)!==base)throw Error('다른 탭에서 기록을 바꿨습니다. 이 회차는 내보내기로 보관하세요.');
    const next=JSON.stringify({...JSON.parse(raw),revision:crypto.randomUUID()});
    localStorage.setItem(name,next);
    base=next;
    if(success||slots.unlocked){localStorage.setItem(name+':first-success','1');slots.unlocked=true;}
  });
  slots.unsaved=false;
  slots.hasSave=true;
}
export async function run(op,fields={}){
  if(desktop){
    const result=await request(op,fields);
    slots.revision=result.revision;
    slots.hasSave=true;
    return {view:result.view,paused:!result.historical&&result.paused};
  }
  if(op==='load'){
    if(!slots.unsaved)state=campaign.restore(base,{unlocked:slots.unlocked});
    return {view:campaign.view(state)};
  }
  let next;
  if(op==='import'){
    let outcome=state?.outcome;
    // A corrupt slot still needs its backup. The write lock compares base
    // again before replacing it, including after a terminal write elsewhere.
    try{outcome||=JSON.parse(base)?.outcome;}catch{}
    next=campaign.importSave(fields.raw,{outcome,unlocked:earned()});
  }else if(op==='start')next=campaign.prepare(fields.start,{unlocked:earned()||savedSurvival(base)});
  else next=campaign.dispatch(state,fields.id).state;
  try {await write(campaign.save(next),op==='act'&&next.outcome?.startsWith('SURVIVED'));}
  catch(error){
    if(op==='import')throw error;
    slots.unsaved=true;
    state=next;
    return {view:campaign.view(next),warning:error.message};
  }
  state=next;
  return {view:campaign.view(state)};
}
export async function saveAgain(){if(slots.unsaved) await write(campaign.save(state));}
export async function backup(){
  if(desktop) await request('backup');
  else{
    const name=key();
    await navigator.locks.request(name,()=>{
      if(localStorage.getItem(name)!==base)throw Error('다른 탭에서 기록을 바꿨습니다.');
      campaign.restore(base,{unlocked:slots.unlocked});
      localStorage.setItem(name+':backup',base);
    });
  }
  slots.backup=true;
}
export async function recover(){
  if(desktop)await request('recover');
  else await run('import',{raw:localStorage.getItem(key()+':backup')});
  await select(slots.slot);
}
export async function exportSave(){
  const raw=desktop?(await request('export')).raw:slots.unsaved?campaign.save(state):base;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  a.download='til-when-'+slots.slot+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export async function ask(npc,question){
  const result=desktop?await request('ask',{npc,question}):await llmDialogue.reply(question);
  if(result.fallback)slots.available=false;
  return result;
}
export async function health(){
  slots.available=desktop && (await request('health')).available;
}

export async function deleteProfile(){
  if(!desktop)throw Error('데스크톱 전용입니다.');
  await request('delete');
  await select(slots.slot);
}
