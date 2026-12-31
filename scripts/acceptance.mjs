// Validate the audit ledger and evidence bindings. A successful check never promotes a verdict.
import {readFileSync,existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {verifyArt} from './art-evidence.mjs';
const json=path=>JSON.parse(readFileSync(path));
const report=name=>json('docs/evidence/'+name+'.json');
const sources=['gameplay-and-ux-validation','desktop-runtime-acceptance','asset-and-data-rights'];
const cases=sources.flatMap(name=>{
  const file=json('docs/research-data/'+name+'-research-v1-2026-12-09.json');
  return file.caseCatalog??file.acceptanceCases;
});
const audit=readFileSync('docs/commercial-acceptance-20261230.md','utf8');
const rows=audit.split('\n').filter(line=>/^\| (G|DRA|U|AR-C)\d+ \|/.test(line)).map(line=>line.split('|').slice(1,-1).map(k=>k.trim()));
assert.equal(cases.length,62);
assert.deepEqual(rows.map(r=>r[0]).sort(),cases.map(c=>c.id).sort());
const counts={PASS:0,FAIL:0,'BLOCKED-HUMAN':0};
for(const [id,title,grade,note] of rows){
  assert.equal(cases.find(c=>c.id===id).title,title);
  assert.ok(Object.hasOwn(counts,grade)&&note.length>15,id);
  counts[grade]++;
}
for(const name of ['COMMERCIAL-AUDIT.md','IMPLEMENTATION-STATUS.md','docs/commercial-acceptance-20261230.md','docs/completion-playtest-20261230.md','docs/completion-acceptance-20261230.md']){
  for(const [,link] of readFileSync(name,'utf8').matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g))
    if(!link.includes('://'))assert.ok(existsSync(new URL('../'+name.split('/').slice(0,-1).concat(link).join('/'),import.meta.url)),link);
}
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const digest=hash('AssetManifest.json');
verifyArt();
assert.equal(report('traces').manifest,digest);
assert.equal(report('suites').manifestSHA256,digest);
assert.equal(report('mac-files').manifest,digest);
const packages=report('packages'),packaged=report('packaged');
assert.equal(packages.manifestHash,digest);
for(const row of json('assets-source/lineage.json'))assert.match(row.commit,/^[0-9a-f]{40}$/,row.path);
assert.equal(packaged.asar,report('desktop').asarSHA256);
const production=packages.dmg.payload,lab=packages.lab.payload;
const runtime=json('AssetManifest.json').assets.filter(a=>!a.path.startsWith('assets-source/')).length;
assert.deepEqual(packages.windows.payload,production);
assert.equal(packages.buildCommit,report('suites').buildCommit);
assert.match(packages.buildCommit,/^[0-9a-f]{40}$/);
for(const [payload,isolated] of [[production,false],[lab,true]]){
  assert.equal(payload.manifest,digest);
  assert.equal(payload.runtime,runtime);
  assert.equal(payload.files,runtime+(isolated?3:2));
  assert.equal(payload.tilLab,isolated);
  assert.equal(payload.exercise,isolated?hash('desktop/exercise.mjs'):null);
}
assert.notEqual(production.asar,lab.asar);
assert.equal(packaged.asar,lab.asar);
for(const name of ['desktop','desktop-faults','packaged'])
  assert.equal(packages.lab.reports[name],hash('docs/evidence/'+name+'.json'),name);
assert.equal(packages.windows.authenticode,false);
assert.equal(packages.windows.machine,'0x8664');
assert.equal(new Set(packaged.cases.map(r=>r.name)).size,39);
const intake=packaged.cases.find(r=>r.name==='npc-intake');
const stopped=intake.run.rows[0];
assert.deepEqual(stopped.t,[959,960,1019]);
assert.deepEqual(stopped.stage,{t:960,claims:0,seq:2,elapsed:1});
assert.deepEqual(stopped.revisions,[1,2,3]);
assert.deepEqual(stopped.receipt,['pending','accepted']);
assert.ok(stopped.normalBusyRejected&&stopped.staleFocusRejected&&stopped.staleBindingRejected&&stopped.positiveStayedPaused);
assert.match(intake.finalStateSha256,/^[a-f0-9]{64}$/);
assert.equal(intake.finalStateSha256,intake.uninterruptedStateSha256);
assert.equal(packaged.cases.filter(r=>r.scannedChromiumFiles>0).length,4);
assert.equal(packaged.cases.find(r=>r.name==='full').run.systemError,'ENOSPC');
assert.equal(packaged.cases.find(r=>r.name==='permission').run.systemError,'EACCES');
assert.equal(packaged.cases.find(r=>r.name==='sync-error').run.errors[0].code,'EBADF');
assert.equal(new Set(report('preparation-80').evidence.map(r=>JSON.stringify([r.season,r.reserve,r.prep]))).size,80);
const release=report('suites').suites;
assert.equal(release['test:release'].exit,0);
assert.equal(release['test:hardening'].fail,0);
assert.equal(release['test:adversarial'].fail,0);
assert.match(readFileSync('docs/evidence/release-final.log','utf8'),/\nEXIT 0\s*$/);
assert.match(readFileSync('docs/evidence/definitions-and-preparation.log','utf8'),/ℹ pass 139\b/);
assert.equal(report('mac-files').files['Contents/Resources/app.asar'],production.asar);
assert.equal(report('mac-files').asarPaths,production.files);
for(const [file,suite] of [['release-final',release['test:release']],['definitions-and-preparation',release.preparation]]){
  const path='docs/evidence/'+file+'.log';
  assert.equal(suite.logSHA256,hash(path));
  assert.ok(readFileSync(path,'utf8').startsWith('Build '+packages.buildCommit+'\nAssetManifest SHA-256 '+digest+'\n'));
}
assert.equal(release.preparation.traceSHA256,hash('docs/evidence/preparation-80.json'));
assert.equal(release.preparation.pass,139);
const faults=report('desktop-faults');
assert.equal(faults.asar,report('desktop').asarSHA256);
assert.deepEqual(faults.output.map(f=>f.fault),['renderer','utility','main']);
for(const row of faults.output){
  assert.deepEqual(row.utilityRuntime,report('desktop').utilityRuntime);
  assert.ok(row.paused && row.epochChanged && row.receipt.historical && !row.receipt.view);
  assert.equal(row.receipt.receipt.revision,2);
}
assert.equal(report('desktop').utilityRuntime.electron,report('mac-files').runtimeNotices.electron);
assert.equal(report('desktop').utilityRuntime.node,readFileSync('.nvmrc','utf8').trim());
const balance=report('balance-completion');
assert.equal(balance.base,'d69a5ae');
assert.equal(new Set(balance.seeds).size,12);
assert.equal(new Set(balance.rows.map(r=>r.season+'-'+r.reserve)).size,12);
for(const k of ['before','after','planning'])for(const r of balance.rows){
  assert.equal(r[k].runs.length,12);
  assert.equal(r[k].survived,r[k].runs.filter(([o])=>o.startsWith('SURVIVED')).length);
}
const predictions=report('dialogue-frozen');
assert.equal(new Set(predictions.map(p=>p.question)).size,597);
for(const set of ['holdout','fresh']){
  const test=predictions.filter(p=>p.set===set);
  assert.equal(test.length,100);
  for(const k of ['combined','fallback'])assert.ok(test.filter(p=>p[k]===p.expected).length>=90);
}
assert.equal(report('traces').traces.reduce((n,t)=>n+t.turns,0),report('performance').durableMs.n);
assert.ok(audit.includes('PASS '+counts.PASS+' · FAIL '+counts.FAIL+' · BLOCKED-HUMAN '+counts['BLOCKED-HUMAN']));
assert.equal(report('balance').rows.length,12);
assert.equal(report('osm').diff.length,0);
assert.equal(report('audio').rows.filter(x=>x.pass).length,17);
const {screens,errors}=report('access');
assert.equal(screens.length,9);
assert.deepEqual(errors,[]);
assert.deepEqual(screens,release['test:access'].screens);
let measured=0;
for(const screen of screens){
  assert.deepEqual(screen.violations,[]);
  assert.deepEqual(screen.incomplete,[]);
  if(screen.axeIncomplete.includes('color-contrast'))assert.ok(screen.contrast.length>0,screen.name);
  for(const row of screen.contrast){
    assert.ok(row.samples>0&&row.minimum>=4.5,screen.name+' '+row.selector);
    measured++;
  }
}
console.log('Current build',packages.buildCommit,'production',production.files,'lab',lab.files,'files,',measured,'rendered contrast checks');
console.log('Historical checks only: balance, frozen dialogue/Ollama and independent OSM sample. No new external acceptance.');
assert.ok(report('ollama').slice(1).every(row=>row.result.fallback===false));
console.log('62 verdicts, source titles, links and evidence checked',counts);
