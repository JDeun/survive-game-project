import {basename,dirname,join} from 'node:path';
import {frames,hash,journal,profilePath} from './recovery.mjs';
import { DatabaseSync, backup } from 'node:sqlite';
import { closeSync,existsSync,fsyncSync,openSync,readFileSync,readdirSync,renameSync,statSync,unlinkSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { capacity, DEADLINE, items, places, weight } from '../src/simulation/district.mjs';
import { campaign } from '../src/simulation/campaign.mjs';

const digest = (slot,revision,payload) => createHash('sha256').update(JSON.stringify([slot,revision,payload])).digest('hex');
const validateSlot = slot => {
  if (![1,2,3].includes(slot)) throw Error('저장 칸을 확인하세요.');
};
function open(path, readOnly=false) {
  if (existsSync(path) && !statSync(path).size) throw Error('빈 저장 파일');
  const db=new DatabaseSync(path,{readOnly,allowExtension:false});
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2000;');
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('저장소 손상');
    const version=db.prepare('PRAGMA user_version').get().user_version;
    const appId=db.prepare('PRAGMA application_id').get().application_id;
    if((appId && appId!==0x53564731) || (version===2 && !appId))throw Error('다른 앱의 저장 파일');
    if(version>2 || (readOnly && version!==2)) throw Error('저장 판본 불일치');
    if(!readOnly) {
      db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=EXTRA; PRAGMA secure_delete=ON; PRAGMA fullfsync=ON;');
      if(version<2) {
        db.exec('BEGIN IMMEDIATE');
        if(!version) {
          if(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table'").get()) throw Error('알 수 없는 저장소');
          db.exec('CREATE TABLE saves(slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 3),revision INTEGER NOT NULL,payload TEXT NOT NULL) STRICT');
        }
        db.exec('ALTER TABLE saves ADD COLUMN checksum TEXT');
        for(const row of db.prepare('SELECT * FROM saves').all()){
          const payload=JSON.stringify(campaign.restore(row.payload));
          db.prepare('UPDATE saves SET payload=?,checksum=? WHERE slot=?').run(payload,digest(row.slot,row.revision,payload),row.slot);
        }
        db.exec('PRAGMA application_id=0x53564731; PRAGMA user_version=2; COMMIT');
      }
    }
    for(const row of db.prepare('SELECT * FROM saves').all()) decode(row);
    return db;
  } catch(error){ db.close();throw error; }
}
const snapshotFields=Object.keys(campaign.prepare());
function validateSnapshot(state) {
  if (Object.keys(state).length!==snapshotFields.length || !snapshotFields.every(k=>Object.hasOwn(state,k)) ||
      !Number.isSafeInteger(state.priorTurns) || state.priorTurns<0 || state.priorTurns>state.journal.length ||
      !Number.isSafeInteger(state.t) || state.t<0 || state.t>DEADLINE ||
      !Number.isSafeInteger(state.rng) || state.rng<0 || state.rng>0xffffffff ||
      !Object.hasOwn(places,state.loc) || !Array.isArray(state.journal) ||
      ![null,'DEAD','SURVIVED','SURVIVED_IN_TRANSIT','ABANDONED'].includes(state.outcome) ||
      !['H','W','N','S','T','I'].every(k=>Number.isInteger(state.body[k]) && state.body[k]>=0 && state.body[k]<=(k==='I'?3:6000)) ||
      !Object.keys(items).every(k=>Number.isInteger(state.bag[k]) && state.bag[k]>=0) ||
      !Number.isInteger(state.morale) || state.morale<0 || state.morale>100 ||
      !['radio','light'].every(k=>Number.isInteger(state.power[k]) && state.power[k]>=0 && state.power[k]<=120) ||
      !Number.isSafeInteger(weight(state)) || weight(state)>capacity) throw Error('저장 상태 오류');
  campaign.view(state);
}
function decode(row){
  if (!row) return {revision:0,state:null};
  const {slot,revision,payload,checksum}=row;
  validateSlot(slot);
  if (!Number.isSafeInteger(revision) || revision < 1 || digest(slot,revision,payload)!==checksum) throw Error('저장 무결성 오류');
  const {turn,...state}=JSON.parse(payload);
  if(turn && (typeof turn.action!=='string'||turn.action.length>120||!Number.isSafeInteger(turn.elapsed)||turn.elapsed<1||
    turn.elapsed>=DEADLINE-state.t||!/^[a-f0-9]{64}$/.test(turn.proof)||turn.request?.slot!==slot||turn.request.op!=='act'))
    throw Error('진행 중인 행동의 저장 형식 오류');
  state.region??=null;
  if (!Object.hasOwn(state,'priorTurns')) state.priorTurns=state.journal.length;
  if(!Object.hasOwn(state,'classic')){
    // Old snapshots keep their schedule and rules, including in portable exports.
    const initial=campaign.prepare(state.start);
    for(const key of snapshotFields) if(!Object.hasOwn(state,key) && ['ledger','channels','hallQ','hallUntil','received','vehicles','classic','deaths','commitments','npcClaims','hasProposals','nextSeq','job'].includes(key)) state[key]=initial[key];
    state.draws=[];
    state.classic=true;
    state.npcs=state.npcs.map(n=>({...initial.npcs.find(other=>other.id===n.id),...n}));
  }
  validateSnapshot(state);
  return {revision,state,...(turn?{turn}:{})};
}
function sync(path){
  const fd=openSync(path,'r');
  try{fsyncSync(fd);}finally{closeSync(fd);}
}
const remove=file=>{if(existsSync(file))unlinkSync(file);};
const syncDir=path=>{if(process.platform!=='win32')sync(dirname(path));};

export function storage(path,{checkpoint=()=>{}}={}) {
  const prior=path+'.backup',control=path+'.control.log';
  let db, failure, log;
  function block(e){
    failure=e.message;
    db?.close();db=null;
  }
  function barrier(){
    try{log.finish();checkpoint('before-ack');}
    catch(e){block(e);throw e;}
  }
  function publish(record){
    log.stage(record);barrier();
  }
  function records(){return db?log.records():frames(control).map(r=>r.payload);}
  const publication=()=>records().findLast(r=>['backup','retire','deleted'].includes(r.kind));
  function checkBackup(){
    const entry=publication();
    function verify(name,digest){
      if(!['backup','second','third'].includes(name)||!digest||hash(readFileSync(path+'.'+name))!==digest)
        throw Error('게시된 백업을 확인할 수 없습니다.');
    }
    verify(entry?.latest??'backup',entry?.backup);
    if(entry.second)verify(entry.previous??'second',entry.second);
    return entry;
  }
  function sanitizedCopy(target){
    const temp=target+'.pending-'+randomUUID();
    db.prepare('VACUUM INTO ?').run(temp);
    sync(temp);open(temp,true).close();renameSync(temp,target);syncDir(target);
    return hash(readFileSync(target));
  }
  function cleanup(intent){
    const {slot,epoch,request}=intent;
    db.prepare('DELETE FROM saves WHERE slot=?').run(slot);
    checkpoint('delete-db');
    remove(profilePath(path,epoch));checkpoint('delete-profile');
    // Only generated private copies from this installation are eligible.
    for(const name of readdirSync(dirname(path))){
      if(!name.startsWith(basename(path)+'.'))continue;
      const suffix=name.slice(basename(path).length);
      if(/^\.(backup|second|third)$|^\.(?:(?:backup|second|third)\.)?(?:pending-|preserved-)?[a-f0-9-]{36}(?:-journal|-wal|-shm)?$/.test(suffix))
        remove(join(dirname(path),name));
    }
    checkpoint('delete-copies');
    const backup=sanitizedCopy(prior),second=sanitizedCopy(path+'.second');
    for(const file of [prior,path+'.second']){
      const copy=open(file,true);
      try{if(copy.prepare('SELECT 1 FROM saves WHERE slot=?').get(slot))throw Error('삭제 검증 실패');}
      finally{copy.close();}
    }
    publish({kind:'deleted',slot,epoch,request,backup,second});
  }
  try {
    if(!existsSync(path) && [prior,path+'-journal',control].some(existsSync))throw Error('기본 저장 파일 없음');
    db=open(path);
    log=journal(path,db,checkpoint);
    const latest=records().at(-1);
    if(latest.kind==='retire')cleanup(latest);
    if(publication()?.backup)checkBackup();
  }catch(e){block(e);}
  const settings=()=>Object.fromEntries(['journal_mode','synchronous','foreign_keys','secure_delete','trusted_schema','fullfsync','user_version','application_id']
    .map(k=>[k,db.prepare('PRAGMA '+k).get()[k]]));
  function read(slot){
    validateSlot(slot);
    if (!db) throw Error('저장소를 열 수 없습니다. 원본은 보존했습니다.');
    return decode(db.prepare('SELECT * FROM saves WHERE slot=?').get(slot));
  }
  function write(slot,expected,state,request,turn){
    validateSlot(slot);validateSnapshot(state);
    db.exec('BEGIN IMMEDIATE');
    const revision=expected+1,payload=JSON.stringify(turn?{...state,turn}:state),proof=digest(slot,revision,payload);
    try{
      if(read(slot).revision!==expected) throw Error('저장본이 바뀌었습니다. 다시 여세요.');
      db.prepare('INSERT OR REPLACE INTO saves(slot,revision,payload,checksum) VALUES(?,?,?,?)')
        .run(slot,revision,payload,proof);
      log.stage({kind:'save',slot,revision,proof,request,terminal:!!state.outcome,...(request?.op==='act'&&state.outcome?.startsWith('SURVIVED')?{survival:true}:{})});
      checkpoint('before-commit');db.exec('COMMIT');
    }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
    try{checkpoint('after-commit');barrier();}catch(e){block(e);throw e;}
    return revision;
  }
  async function copy(source,destination) {
    const temp=destination+'.pending-'+randomUUID();
    await backup(source,temp);
    sync(temp);open(temp,true).close();
    return temp;
  }
  return {
    unlocked(slot){
      validateSlot(slot);
      const recent=records().findLast(row=>row.slot===slot&&(row.kind==='retire'||row.survival));
      if(recent)return recent.survival===true;
      return !!read(slot).state?.outcome?.startsWith('SURVIVED');
    },
    read,write,settings,close:()=>db?.close(),
    receipt(requestId){
      if(!db)throw Error('복구 보류');
      return records().findLast(r=>r.kind!=='retire' && r.request?.requestId===requestId)?.request;
    },
    remember(request){publish({kind:'receipt',request});},
    retire(slot,request){
      validateSlot(slot);
      publish({kind:'retire',slot,request});
      try{checkpoint('retired');cleanup(records().at(-1));}catch(e){block(e);throw e;}
    },
    status(){
      let valid=false;
      try{checkBackup();valid=true;}catch{}
      return {blocked:!db,backup:valid,failure};
    },
    async backup(){
      const old=publication()?.backup?checkBackup():null;
      const previous=old?(old.latest??'backup'):undefined;
      const obsolete=old?.second?(old.previous??'second'):undefined;
      const latest=['backup','second','third'].find(n=>n!==previous&&n!==obsolete);
      const target=path+'.'+latest,temp=await copy(db,target);
      checkpoint('backup-publish');renameSync(temp,target);syncDir(path);
      checkpoint('backup-renamed');
      publish({kind:'backup',latest,backup:hash(readFileSync(target)),previous,second:old?.backup});
      checkpoint('backup-indexed');
      if(obsolete)remove(path+'.'+obsolete);
    },
    async recover(){
      const entry=checkBackup();
      const source=open(path+'.'+(entry.latest??'backup'),true);
      let temp;
      try {
        const anchor=source.prepare('SELECT * FROM recovery WHERE id=1').get();
        const rows=frames(control);
        if(anchor.pending||rows[anchor.generation-1]?.head!==anchor.head)throw Error('백업 기준점 불일치');
        for(const row of source.prepare('SELECT * FROM saves').all()){
          const {state:saved,turn}=decode(row);
          if(turn&&rows.slice(anchor.generation).some(r=>r.payload.request?.requestId===turn.request.requestId))
            throw Error('더 최근에 확정된 행동을 이전 상태로 복원할 수 없습니다.');
          if(!saved.outcome&&rows.slice(anchor.generation).some(r=>r.payload.slot===row.slot&&r.payload.terminal))
            throw Error('종료된 회차는 복구할 수 없습니다.');
        }
        temp=await copy(source,path);
      } finally {source.close();}
      const candidate=open(temp);
      try {
        for(const row of candidate.prepare('SELECT * FROM saves').all()){
          const revision=1+Math.max(row.revision,db?read(row.slot).revision:0);
          candidate.prepare('UPDATE saves SET revision=?,checksum=? WHERE slot=?')
            .run(revision,digest(row.slot,revision,row.payload),row.slot);
        }
        if(db)publish({kind:'restore-intent',backup:entry.backup});
        // Preserve the installation receipt history across an explicit rollback.
        const head=frames(control).at(-1);
        candidate.prepare('UPDATE recovery SET generation=?,head=?,pending=NULL WHERE id=1').run(head.sequence,head.head);
      } finally {candidate.close();}
      sync(temp);
      db?.close();db=null;
      const quarantine=path+'.preserved-'+randomUUID();
      try{
        if(existsSync(path))renameSync(path,quarantine);
        for(const ext of ['-wal','-shm','-journal']) if(existsSync(path+ext))renameSync(path+ext,quarantine+ext);
        checkpoint('restore-rename');
        renameSync(temp,path);syncDir(path);checkpoint('restore-swapped');
        db=open(path);log=journal(path,db,checkpoint);
        publish({kind:'restored',backup:entry.backup});failure=undefined;
      }catch(e){block(e);throw e;}
    },
  };
}
