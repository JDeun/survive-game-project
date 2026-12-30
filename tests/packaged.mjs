// Run against a copy of the mounted app. Only create and touch disposable profiles.
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';
import {spawn,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,renameSync,chmodSync,existsSync,
  rmdirSync,statfsSync,lstatSync,openSync,closeSync,writeSync,unlinkSync} from 'node:fs';
import {campaign} from '../src/simulation/campaign.mjs';
import {activate} from '../src/simulation/incidents.mjs';
import {storage} from '../desktop/storage.mjs';
import {hash,frames,profilePath} from '../desktop/recovery.mjs';

const app=process.env.TIL_APP??'dist/mac-arm64/Til When.app';
const output={asar:hash(readFileSync(app+'/Contents/Resources/app.asar')),cases:[]};
const only=process.argv.slice(2);
const volume='/Volumes/TilFaultLab';
const dmg='dist/TilFaultLab.dmg';
const scan=dir=>Object.fromEntries(readdirSync(dir,{recursive:true}).sort().map(n=>[n,hash(readFileSync(join(dir,n)))]));
const snapshot=file=>{
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    const {generation,head,pending}=db.prepare('SELECT * FROM recovery').get();
    const states=db.prepare('SELECT slot,revision,payload FROM saves ORDER BY slot').all().map(({slot,revision,payload})=>{
      const s=JSON.parse(payload);
      return {slot,revision,t:s.t,job:s.job,rng:s.rng,resources:hash(JSON.stringify([s.body,s.bag,s.ledger])),observations:s.received.length,terminal:s.outcome};
    });
    return {generation,head,pending:!!pending,states};
  }finally{db.close();}
};
function launch(uuid,name,path){
  return new Promise((resolve,reject)=>{
    const args=['--til-smoke','--til-lab='+uuid,'--til-case='+name];
    const gui=name==='window'||name==='npc-intake',out=path+'.stdout',err=path+'.stderr';
    const child=spawn(gui?'open':app+'/Contents/MacOS/Til When',gui?['-n','-W','--stdout',out,'--stderr',err,app,'--args',...args]:args,
      {stdio:['ignore','pipe','pipe'],timeout:32000});
    let text='',armed=false,systemError;
    child.on('error',reject);
    function capture(data){
      text+=data;
      if(!armed&&text.includes('LAB_ARMED')){
        armed=true;
        if(name==='permission'){
          chmodSync(path+'.control.log',0o400);
          try{closeSync(openSync(path+'.control.log','r+'));}catch(e){systemError=e.code;}
        }else{
          const {blocks,bsize}=statfsSync(volume);
          assert.ok(path.startsWith(volume+'/til-lab-')&&blocks*bsize<32*1024*1024);
          const fd=openSync(path+'.fill','wx');
          try{
            const block=Buffer.alloc(65536,42);
            for(let i=0;i<512;i++)writeSync(fd,block);
          }catch(e){systemError=e.code;}finally{closeSync(fd);}
        }
        renameSync(path+'.ready',path+'.go');
      }
    }
    child.stdout.on('data',capture);child.stderr.on('data',capture);
    child.on('close',(code,signal)=>{
      if(gui)for(const file of [out,err])if(existsSync(file)){text+=readFileSync(file,'utf8');unlinkSync(file);}
      const rows=[...text.matchAll(/LAB_RESULT (\{.*\})/g)].map(x=>JSON.parse(x[1]));
      if(!rows.length||code===2||signal==='SIGTERM')return reject(Error(name+' '+code+' '+signal+' '+text.slice(-1800)));
      const errors=[...text.matchAll(/LAB_ERROR (\{.*\})/g)].map(x=>JSON.parse(x[1]));
      const stopped=text.match(/LAB_STOP (\w+)/)?.[1];
      resolve({code,signal,rows,stopped,systemError,errors,blockedReason:text.match(/LAB_BLOCKED (.*)/)?.[1]});
    });
  });
}
const corrupt=['partial','middle','anchor-mismatch','missing','global','profile-tail','missing-backup'];
const deletion=['retired','delete-db','delete-profile','delete-copies'];
const cuts=['before-commit','after-commit','profile-append','profile-sync','global-append','global-sync','anchor','before-ack','after-ack','kill-renderer','kill-utility','kill-main'];
const swaps=['backup-publish','backup-renamed','backup-indexed','restore-rename','restore-swapped'];
const others=['window','npc-intake','negative','loop-renderer','loop-utility','race','backup-error','restore-error','sync-error','permission','full'];
const token='삭제검사별무리';
for(const name of [...others,...cuts,...corrupt,...swaps,...deletion]){
  if(only.length&&!only.includes(name))continue;
  console.log('running',name);
  if(name==='full'){
    assert.ok(!existsSync(volume));
    if(!existsSync(dmg))execFileSync('hdiutil',['create','-size','24m','-fs','HFS+','-volname','TilFaultLab',dmg]);
    execFileSync('hdiutil',['attach','-nobrowse',dmg]);
  }
  try{
    const id=randomUUID(),dir=join(name==='full'?volume:tmpdir(),'til-lab-'+id);
    mkdirSync(dir,{mode:0o700});
    const path=join(dir,'world.sqlite'),log=path+'.control.log';
    let s=campaign.prepare({seed:2026,name:token});
    const act=id=>{s=campaign.dispatch(s,id).state;};
    act('radio:A');
    if(deletion.includes(name))act('abandon');
    if(name==='npc-intake'){
      s.t=959;s.loc='G';s.calendar=[];s.depots.G.food=1;s.nextSeq=1;
      const n=s.npcs[6];n.morning=n.loc='G';n.hunger=1;n.bag.food=0;
      // Start with a single pre-existing ration and initialize the ledger at the action.
      s.ledger=null;
    }
    if(name==='window'){activate(s,{id:'SOC.coercion_loss'});act('wait:joint');}
    const store=storage(path);
    store.write(1,0,s,{slot:1,op:'start',requestId:'acknowledged',revision:1,status:'accepted'});
    store.write(2,0,campaign.prepare({name:'보존할이웃'}));
    await store.backup();await store.backup();
    if(name==='race'||swaps.includes(name))store.write(1,1,campaign.dispatch(s,'wait:1').state);
    store.close();
    const profile=profilePath(path,frames(log)[1].payload.epoch);
    if(corrupt.includes(name)){
      if(name==='anchor-mismatch'){
        const db=new DatabaseSync(path);db.exec("UPDATE recovery SET head='wrong'");db.close();
      }else if(['missing','global','missing-backup'].includes(name)){
        const file=name==='missing'?profile:name==='global'?log:path+'.second';renameSync(file,file+'.hidden');
      }else{
        const file=name==='profile-tail'?profile:log;
        const bytes=readFileSync(file);
        if(name==='middle'){bytes[Math.floor(bytes.length/2)]^=1;writeFileSync(file,bytes);}
        else writeFileSync(file,bytes.subarray(0,-2));
      }
    }
    const before=scan(dir),start=snapshot(path);
    if(['permission','full'].includes(name))writeFileSync(path+'.ready','');
    const tempBefore=new Set(readdirSync(tmpdir()));
    const run=await launch(id,name,path);
    const last=run.rows.at(-1);
    const result={name,before,start,run};
    if(corrupt.includes(name)){
      assert.ok(last.blocked&&last.paused);assert.deepEqual(scan(dir),before);
    }else if(name==='npc-intake'){
      assert.equal(run.code,0);
      assert.deepEqual(last.t,[959,960,1019]);assert.deepEqual(last.receipt,['pending','accepted']);
      const store=storage(path);
      const after=store.read(1);
      assert.equal(after.turn,undefined);
      const continuous=campaign.dispatch(s,'wait:60').state;
      assert.deepEqual(after.state,continuous);
      assert.equal(after.state.npcClaims.food,1);
      assert.equal(store.receipt(last.requestId).revision,3);
      result.finalStateSha256=hash(JSON.stringify(after.state));
      result.uninterruptedStateSha256=hash(JSON.stringify(continuous));
      store.close();
    }else if(name==='window'){
      assert.equal(run.code,0);assert.deepEqual(last.t,[11,11,12]);
      const after=snapshot(path).states[0],prior=start.states[0];
      assert.equal(after.rng,prior.rng);
      for(const key of ['opportunity','accepted_seq','participants','reserved','roll'])assert.deepEqual(after.job[key],prior.job[key]);
    }else if(name==='negative'||name==='race'){
      assert.equal(run.code,0);
      if(name==='race')assert.equal(snapshot(path).states[0].t,10);
    }else if(name.startsWith('loop-')){
      assert.equal(run.stopped,name.slice(5));assert.equal(last.reloads,1);
    }else if(['permission','full','sync-error','backup-error','restore-error'].includes(name)){
      if(name==='backup-error')rmdirSync(path+'.third');
      if(name==='restore-error')rmdirSync(path);
      assert.equal(last.ack,false);assert.ok(last.infrastructure);
      if(name==='permission'){assert.equal(run.systemError,'EACCES');chmodSync(log,0o600);}
      if(name==='full'){assert.equal(run.systemError,'ENOSPC');unlinkSync(path+'.fill');}
      for(const key of ['world.sqlite.backup','world.sqlite.second'])assert.equal(scan(dir)[key],before[key]);
      assert.ok(run.errors.length);
    }else{
      assert.ok(run.code===1||run.signal==='SIGKILL',name+' '+JSON.stringify(run));
      assert.equal(!!last.ack,name==='after-ack');
      result.atCut=scan(dir);
      const next=await launch(id,'inspect',path);
      const recovered=next.rows[0];result.recovered=recovered;
      assert.ok(recovered.paused&&recovered.engineEpoch!==run.rows[0].engineEpoch);
      if(name==='restore-rename'){
        assert.ok(recovered.blocked);assert.ok(Object.keys(result.atCut).some(n=>n.includes('preserved-')));
      }else{
        assert.ok(!recovered.blocked);
        assert.equal(recovered.ack.revision,1);
        if(cuts.includes(name)){
          assert.equal(recovered.t,name==='before-commit'?10:25);
          assert.equal(recovered.receipt?.revision,name==='before-commit'?undefined:2);
        }
        if(swaps.includes(name)){
          assert.ok(recovered.backup);
          assert.equal(recovered.t,name==='restore-swapped'?10:11);
          const entry=frames(log).findLast(r=>r.payload.kind==='backup').payload;
          assert.equal(entry.latest,name==='backup-indexed'?'third':'second');
        }
        if(deletion.includes(name)){
          assert.equal(recovered.hasSave,false);assert.ok(!existsSync(profile));
          assert.equal(recovered.receipt.op,'delete');
          const smokeRoots=readdirSync(tmpdir()).filter(n=>/^til-smoke-[a-zA-Z0-9]{6}$/.test(n)&&!tempBefore.has(n));
          assert.equal(smokeRoots.length,2);
          const privateFiles=smokeRoots.flatMap(root=>readdirSync(join(tmpdir(),root),{recursive:true}).map(n=>join(tmpdir(),root,n)))
            .filter(file=>lstatSync(file).isFile());
          for(const file of privateFiles)assert.ok(!readFileSync(file).includes(Buffer.from(token)),file);
          result.scannedChromiumFiles=privateFiles.length;
          for(const n of readdirSync(dir,{recursive:true}))assert.ok(!readFileSync(join(dir,n)).includes(Buffer.from(token)),n);
          for(const suffix of ['','.backup','.second'])assert.deepEqual(snapshot(path+suffix).states.map(s=>s.slot),[2]);
        }
      }
    }
    result.after=scan(dir);if(existsSync(path)&&!corrupt.includes(name))result.end=snapshot(path);
    output.cases.push(result);console.log('ok',name,run.errors);
  }finally{if(name==='full')execFileSync('hdiutil',['detach',volume]);}
}
writeFileSync(only.length?'dist/partial.json':'docs/evidence/packaged.json',JSON.stringify(output,null,2)+'\n');
console.log(output.cases.length,'packaged checks');
