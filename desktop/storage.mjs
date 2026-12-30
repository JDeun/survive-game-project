import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, renameSync, statSync } from 'node:fs';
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
  const state=JSON.parse(payload);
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
  return {revision,state};
}
export function storage(path) {
  let db, failure;
  try {
    if(!existsSync(path) && (existsSync(path+'.backup')||existsSync(path+'-journal'))) throw Error('기본 저장 파일 없음');
    db=open(path);
  } catch(e){failure=e.message;}
  const prior=path+'.backup';
  const settings=()=>Object.fromEntries(['journal_mode','synchronous','foreign_keys','secure_delete','trusted_schema','fullfsync','user_version','application_id']
    .map(k=>[k,db.prepare('PRAGMA '+k).get()[k]]));
  function read(slot){
    validateSlot(slot);
    if (!db) throw Error('저장소를 열 수 없습니다. 원본은 보존했습니다.');
    return decode(db.prepare('SELECT * FROM saves WHERE slot=?').get(slot));
  }
  function write(slot,expected,state){
    validateSlot(slot);
    validateSnapshot(state);
    db.exec('BEGIN IMMEDIATE');
    try{
      if(read(slot).revision!==expected) throw Error('저장본이 바뀌었습니다. 다시 여세요.');
      const revision=expected+1,payload=JSON.stringify(state);
      db.prepare('INSERT OR REPLACE INTO saves(slot,revision,payload,checksum) VALUES(?,?,?,?)')
        .run(slot,revision,payload,digest(slot,revision,payload));
      db.exec('COMMIT');
      return revision;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  async function copy(source,destination) {
    const temp=destination+'.'+randomUUID();
    await backup(source,temp);
    open(temp,true).close();
    return temp;
  }
  return {
    read,write,settings,close:()=>db?.close(),
    status:()=>({blocked:!db,backup:existsSync(prior),failure}),
    async backup(){renameSync(await copy(db,prior),prior);},
    async recover(){
      const source=open(prior,true);
      let temp;
      try {temp=await copy(source,path);} finally {source.close();}
      // Ensure commands from before a restore cannot apply to the replacement.
      const candidate=open(temp);
      try {
        for(const row of candidate.prepare('SELECT * FROM saves').all()){
          const revision=1+Math.max(row.revision,db?read(row.slot).revision:0);
          candidate.prepare('UPDATE saves SET revision=?,checksum=? WHERE slot=?')
            .run(revision,digest(row.slot,revision,row.payload),row.slot);
        }
      } finally {candidate.close();}
      db?.close();db=null;
      const quarantine=path+'.preserved-'+randomUUID();
      if(existsSync(path))renameSync(path,quarantine);
      for(const ext of ['-wal','-shm','-journal']) if(existsSync(path+ext))renameSync(path+ext,quarantine+ext);
      renameSync(temp,path);
      db=open(path);failure=undefined;
    },
  };
}
