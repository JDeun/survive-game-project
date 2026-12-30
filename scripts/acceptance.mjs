// Validate the audit ledger and evidence bindings. A successful check never promotes a verdict.
import {readFileSync,existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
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
for(const name of ['COMMERCIAL-AUDIT.md','IMPLEMENTATION-STATUS.md','docs/commercial-acceptance-20261230.md']){
  for(const [,link] of readFileSync(name,'utf8').matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g))
    if(!link.includes('://'))assert.ok(existsSync(new URL('../'+name.split('/').slice(0,-1).concat(link).join('/'),import.meta.url)),link);
}
const digest=createHash('sha256').update(readFileSync('AssetManifest.json')).digest('hex');
assert.equal(report('traces').manifest,digest);
assert.equal(report('suites').manifestSHA256,digest);
assert.equal(report('mac-files').manifest,digest);
assert.equal(report('mac-files').files['Contents/Resources/app.asar'],report('desktop').asarSHA256);
assert.equal(report('balance').rows.length,12);
assert.equal(report('osm').diff.length,0);
assert.equal(report('audio').rows.filter(x=>x.pass).length,17);
assert.equal(report('access').screens.length,9);
assert.ok(report('ollama').slice(1).every(row=>row.result.fallback===false));
console.log('62 verdicts, source titles, links and evidence checked',counts);
