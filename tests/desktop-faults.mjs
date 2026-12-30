// Inspect disposable packaged --til-smoke launches interrupted between durable
// acceptance and renderer ACK. Never discover or open the live user database.
import {strict as assert} from 'node:assert';
import {readdirSync,statSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createAuthority} from '../desktop/authority.mjs';
import {hash} from '../desktop/recovery.mjs';
const archive=(process.env.TIL_APP??'dist/mac-arm64/Til When.app')+'/Contents/Resources/app.asar';
const files=readdirSync(tmpdir()).filter(n=>/^til-smoke-[a-zA-Z0-9]{6}$/.test(n))
  .map(n=>join(tmpdir(),n,'fault.json')).filter(p=>existsSync(p)&&statSync(p).mtimeMs>=statSync(archive).mtimeMs);
const output=[];
for(const fault of ['renderer','utility','main']){
  const path=files.find(p=>JSON.parse(readFileSync(p)).fault===fault);
  assert.ok(path,fault);
  const original=JSON.parse(readFileSync(path));
  const db=join(dirname(path),'campaign.sqlite');
  const run=createAuthority(db,{strict:true});
  const base={slot:3,revision:0};
  const status=await run({...base,op:'status'});
  assert.ok(status.paused && !status.blocked);
  assert.notEqual(original.engineEpoch,status.engineEpoch);
  const header={...base,engineEpoch:status.engineEpoch,sessionEpoch:status.sessionEpoch};
  const receipt=await run({...header,op:'receipt',requestId:'smoke-turn'});
  assert.equal(receipt.receipt.revision,2);assert.equal(status.revision,2);
  assert.equal(original.revision,status.revision);
  assert.ok(receipt.historical && !receipt.view);
  const retry=await run({...header,op:'act',revision:1,requestId:'smoke-turn',id:'wait:15'});
  assert.deepEqual(retry,receipt);
  output.push({fault,utilityRuntime:original.utilityRuntime,paused:status.paused,epochChanged:true,receipt,db:hash(readFileSync(db))});
}
writeFileSync('docs/evidence/desktop-faults.json',JSON.stringify({asar:hash(readFileSync(archive)),output},null,2)+'\n');
console.log('Packaged pre-ACK interruptions checked',output.map(row=>row.fault));
