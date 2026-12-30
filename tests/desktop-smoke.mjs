import { readFileSync,writeFileSync,readdirSync,existsSync,statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { getCurrentFuseWire } from '@electron/fuses';
import { createHash } from 'node:crypto';
import { storage } from '../desktop/storage.mjs';
const path=resolve(process.env.TIL_APP??'dist/mac-arm64/Til When.app');
const archive=path+'/Contents/Resources/app.asar';
const start=process.argv.includes('--inspect')?statSync(archive).mtimeMs:Date.now();
if(!process.argv.includes('--inspect')){
  execFileSync('open',['-W','-n',path,'--args','--til-smoke',...(process.argv.includes('--local-dialogue')?['--local-dialogue']:[])],{timeout:40000});
}
const files=readdirSync(tmpdir()).filter(s=>s.startsWith('til-smoke-')).map(s=>join(tmpdir(),s,'result.json'))
  .filter(p=>existsSync(p)&&statSync(p).mtimeMs>=start).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs);
assert.ok(files.length,'No smoke result for this package');
const {probes,...data}=JSON.parse(readFileSync(files[0]));
assert.deepEqual(data.result,{uiClock:'18:05',resume:'18:05',notices:[200,200,200,200,200,200,200,200],deniedPaths:[404,404,404,404],name:'정민재',t:15,denied:true,title:"'Til When?",isolated:true,font:true});
assert.deepEqual(data.utilityRuntime,{node:'24.23.0',electron:'45.6.1',arch:'arm64'});
assert.equal(data.versions.node,data.utilityRuntime.node);
assert.equal(data.versions.electron,data.utilityRuntime.electron);
const dbPath=join(files[0],'..','campaign.sqlite');
assert.equal(readFileSync(dbPath).subarray(0,15).toString(),'SQLite format 3');
const db=new DatabaseSync(dbPath,{readOnly:true});
assert.equal(db.prepare('SELECT revision FROM saves WHERE slot=3').get().revision,2);
db.close();
const store=storage(dbPath);
data.settings=store.settings();store.close();
data.fuses=await getCurrentFuseWire(path);
for(const key of [0,2,3])assert.equal(data.fuses[key],48);
for(const key of [4,5])assert.equal(data.fuses[key],49);
data.asarSHA256=createHash('sha256').update(readFileSync(archive)).digest('hex');
data.asarBytes=statSync(archive).size;
if(probes.length)writeFileSync('docs/evidence/ollama.json',JSON.stringify(probes,null,2)+'\n');
writeFileSync('docs/evidence/desktop.json',JSON.stringify(data,null,2)+'\n');
console.log(data,probes);
