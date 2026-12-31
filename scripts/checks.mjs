// Record the real release command once. A count from a separate run cannot prove its exit.
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root='docs/evidence/';
const hash=data=>createHash('sha256').update(data).digest('hex');
const read=name=>JSON.parse(readFileSync(root+name+'.json'));
const buildCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const manifestSHA256=hash(readFileSync('AssetManifest.json'));
const header='Build '+buildCommit+'\nAssetManifest SHA-256 '+manifestSHA256+'\n';
function record(cmd,args,name,env=process.env){
  console.log([cmd,...args].join(' '));
  const run=spawnSync(cmd,args,{encoding:'utf8',timeout:600000,env,maxBuffer:16*1024**2});
  const log=header+run.stdout+run.stderr+'\nEXIT '+run.status+'\n';
  writeFileSync(root+name+'.log',log);
  if(run.error)throw run.error;
  assert.equal(run.status,0,log.slice(-2500));
  return log;
}
const log=record('npm',['run','test:release'],'release-final');
const headers=[...log.matchAll(/^> survive-game-project@\S+ ([\w:-]+)\n> [^\n]+\n/gm)];
const sections=Object.fromEntries(headers.map((m,i)=>[m[1],log.slice(m.index+m[0].length,headers[i+1]?.index).trim()]));
function counts(output){
  const result=Object.fromEntries([...output.matchAll(/^ℹ (tests|pass|fail|skipped|cancelled|todo) (\d+)$/gm)].map(m=>[m[1],+m[2]]));
  assert.ok(result.tests>0 && result.tests===result.pass && result.fail===0 && result.skipped===0,output.slice(-600));
  return result;
}
const suites={};
for(const name of ['test','test:browser','test:campaign-browser'])suites[name]=JSON.parse(sections[name]);
suites['test:hardening']=counts(sections['test:hardening']);
suites.verify=sections.verify.split('\n');
suites['test:access']=read('access');
const adversarial=sections['test:adversarial'];
const [,screens,widths,variants,decoded]=adversarial.match(/Chromium abuse passed, (\d+) screens × (\[[\s\d,]+\]) and \[ (\d+), (\d+) \] variant \/ total images decoded/);
suites['test:adversarial']={...counts(adversarial),chromium:{screens:+screens,widths:JSON.parse(widths),variantImages:+variants,decodedImages:+decoded}};
suites['test:release']={exit:0,logSHA256:hash(log)};
const prep=record('node',['--test','tests/incidents.test.mjs','tests/preparation.test.mjs'],'definitions-and-preparation',{...process.env,TIL_RECORD:'1'});
suites.preparation={...counts(prep),logSHA256:hash(prep),traceSHA256:hash(readFileSync(root+'preparation-80.json'))};
execFileSync('node',['scripts/audio.mjs']);
suites.audio=read('audio');
assert.equal(hash(readFileSync('AssetManifest.json')),manifestSHA256);
const report={runtime:process.version,platform:process.platform,arch:process.arch,manifestSHA256,buildCommit,suites};
writeFileSync(root+'suites.json',JSON.stringify(report,null,2)+'\n');
for(const [name,suite] of Object.entries(suites))console.log(name,suite.totalChecks??suite.checkCount??suite.pass??suite.checks?.length??'exit 0');
