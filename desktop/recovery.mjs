import {createHash,randomUUID} from 'node:crypto';
import {closeSync,existsSync,fstatSync,fsyncSync,openSync,readFileSync,writeSync} from 'node:fs';
import {dirname,join} from 'node:path';

export const hash=data=>createHash('sha256').update(data).digest('hex');
const magic=Buffer.from('SG-RCL-1\n');
const recordHash=bytes=>hash(Buffer.concat([Buffer.from('SG-RECOVERY-RECORD-1\n'),bytes]));
const check=(ok,why)=>{if(!ok)throw Error('복구 보류 · '+why);};
export const profilePath=(path,epoch)=>join(dirname(path),'profile-'+hash(epoch)+'.recovery.log');

export function frames(path) {
  const bytes=readFileSync(path);
  check(bytes.subarray(0,magic.length).equals(magic),'로그 표식');
  const rows=[];
  let prior=null,offset=magic.length;
  while(offset<bytes.length){
    check(offset+4<=bytes.length,'길이 누락');
    const n=bytes.readUInt32BE(offset);offset+=4;
    check(n>0 && n<=67108864 && bytes[offset+n]===10,'불완전한 기록');
    const body=bytes.subarray(offset,offset+n);
    const row=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(body));
    check(row.sequence===rows.length+1 && row.previous===prior &&
      hash(JSON.stringify(row.payload))===row.digest,'로그 연결');
    prior=recordHash(body);
    rows.push({...row,head:prior});
    offset+=n+1;
  }
  return rows;
}

export function append(path,payload,create,kind,checkpoint) {
  const rows=create?[]:frames(path);
  const body=Buffer.from(JSON.stringify({sequence:rows.length+1,previous:rows.at(-1)?.head??null,
    digest:hash(JSON.stringify(payload)),payload}));
  check(body.length<=67108864,'크기 초과');
  const size=Buffer.alloc(4);size.writeUInt32BE(body.length);
  const data=Buffer.concat([...(create?[magic]:[]),size,body,Buffer.from('\n')]);
  // Never recreate a missing published file on append.
  const fd=openSync(path,create?'wx':'r+',0o600);
  try{
    const readSize=fstatSync(fd).size;
    let offset=0;
    while(offset<data.length){
      const n=writeSync(fd,data,offset,data.length-offset,create?offset:readSize+offset);
      check(n,'기록 실패');offset+=n;
    }
    checkpoint(kind+'-append');
    checkpoint(kind+'-fsync',fd);fsyncSync(fd);checkpoint(kind+'-sync');
  }finally{closeSync(fd);}
  const last=frames(path).at(-1);
  check(last.head===recordHash(body),'기록 재검증');
  return last;
}

export function journal(path,db,checkpoint) {
  const global=path+'.control.log';
  const anchor=()=>db.prepare('SELECT * FROM recovery WHERE id=1').get();
  const update=row=>db.prepare('UPDATE recovery SET generation=?,head=?,pending=NULL WHERE id=1').run(row.sequence,row.head);
  if(!db.prepare("SELECT 1 FROM sqlite_schema WHERE name='recovery'").get()){
    check(!existsSync(global),'DB 기준점 누락');
    const first=append(global,{kind:'init',id:randomUUID()},true,'global',checkpoint);
    db.exec('CREATE TABLE recovery(id INTEGER PRIMARY KEY, generation INTEGER,head TEXT,pending TEXT) STRICT');
    db.prepare('INSERT INTO recovery VALUES(1,?,?,NULL)').run(first.sequence,first.head);
  }
  function verify(){
    const rows=frames(global),a=anchor();
    check(a && rows[a.generation-1]?.head===a.head,'DB 기준점 불일치');
    const pending=a.pending && JSON.parse(a.pending);
    check(rows.length===a.generation || (rows.length===a.generation+1 && pending &&
      rows.at(-1).payload.id===pending.id),'미확인 기록');
    const heads=new Map();
    for(const {payload:p} of rows.slice(0,a.generation)){
      if(p.kind==='retire')heads.delete(p.slot);
      if(p.profile)heads.set(p.slot,p);
    }
    for(const [slot,p] of heads){
      const chain=frames(profilePath(path,p.epoch));
      const ahead=pending?.slot===slot && chain.at(-1)?.payload.id===pending.id;
      check(chain.at(ahead?-2:-1)?.head===p.profile,'개인 기록 불일치');
    }
    return {rows,pending,heads};
  }
  function finish(){
    const {pending:p,rows}=verify();
    if(!p)return;
    const {proof,...record}=p;
    if(proof){
      const save=db.prepare('SELECT checksum FROM saves WHERE slot=?').get(p.slot);
      check(save?.checksum===proof,'저장 영수증 불일치');
      const file=profilePath(path,p.epoch);
      const fact={id:p.id,proof,revision:p.revision};
      const existing=existsSync(file)?frames(file).at(-1):null;
      const profile=existing?.payload.id===p.id?existing:append(file,fact,!existing,'profile',checkpoint);
      check(JSON.stringify(profile.payload)===JSON.stringify(fact),'개인 영수증 불일치');
      record.profile=profile.head;
    }
    const last=rows.at(-1);
    const row=last.payload.id===p.id?last:append(global,record,false,'global',checkpoint);
    check(JSON.stringify(row.payload)===JSON.stringify(record),'전역 영수증 불일치');
    db.exec('BEGIN IMMEDIATE');
    try{update(row);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
    checkpoint('anchor');
  }
  function stage(payload) {
    const {heads,pending}=verify();
    check(!pending,'미완료 기록');
    const epoch=heads.get(payload.slot)?.epoch??randomUUID();
    db.prepare('UPDATE recovery SET pending=? WHERE id=1').run(JSON.stringify({id:randomUUID(),epoch,...payload}));
  }
  finish();
  return {stage,finish,records:()=>verify().rows.map(r=>r.payload)};
}
