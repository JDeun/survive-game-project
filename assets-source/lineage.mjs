// Git identifies a repository copy. It cannot identify an upstream artist,
// a generation prompt, license terms or the date rights were granted.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {manifest} from './manifest.mjs';

const blob=data=>createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
const file='assets-source/lineage.json';
const inputs={portraits:'assets-source/rebuild.py',overlays:'assets-source/artwork.py',
  music:'assets-source/music.py',ambience:'assets-source/ambience.py',ui:'prototype/assets/audio/generate-ui-cues.py'};
const unresolved=new Set(['reference','places','people','items','sprites','symbols','endings','lighting','overlays','portraits','action']);
function lineage({path,sha256,category,lineage:production},commit){
  let parent;
  if(category==='portraits')parent=path.replace(/people-\d+/,'people');
  if(['lighting','overlays'].includes(category))parent=path.replace(/places-variants\/(\w+)-.*\.png$/,'places/$1.png');
  const recipe=inputs[category];
  return {path,sha256,category,gitBlob:blob(readFileSync(path)),commit,
    ...(parent?{parent}:{}),...(recipe?{relatedRecipe:recipe,recipeBlob:blob(readFileSync(recipe))}:{}),
    ...(production?{production}:unresolved.has(category)?{upstreamRecord:'unknown'}:{}),clearedForRelease:false};
}
export function verifyLineage(assets){
  const rows=JSON.parse(readFileSync(file));
  const all=new Set(assets.map(a=>a.path));
  assert.equal(rows.length,assets.length);
  for(const [i,row] of rows.entries()){
    if(row.commit!==null||process.argv.includes('--committed'))assert.match(row.commit,/^[0-9a-f]{40}$/,row.path);
    assert.deepEqual(row,lineage(assets[i],row.commit),row.path);
    if(row.parent)assert.ok(all.has(row.parent),row.parent);
  }
  if(process.argv.includes('--committed')){
    const objects=execFileSync('git',['cat-file','--batch-check=%(objectname)'],{
      input:rows.map(r=>r.commit+':'+r.path+'\n').join(''),encoding:'utf8',
    }).trim().split('\n');
    for(const [i,row] of rows.entries())assert.equal(objects[i],row.gitBlob,row.path);
  }
  assert.equal(rows.filter(r=>r.production).length,249);
  assert.ok(!rows.some(r=>r.upstreamRecord==='unknown'));
  console.log('Lineage',rows.length,'files,',rows.filter(r=>!r.commit).length,'awaiting a committed copy');
}
if(import.meta.main){
  const {assets}=manifest();
  const log=execFileSync('git',['log','--raw','--no-abbrev','--format=%H','--no-renames','--',
    ...assets.map(a=>a.path)],{encoding:'utf8',maxBuffer:8000000});
  const origins=new Map();
  let revision;
  for(const line of log.split('\n')){
    if(/^[0-9a-f]{40}$/.test(line))revision=line;
    else if(line.startsWith(':')){
      const [metadata,path]=line.split('\t');
      origins.set(path+' '+metadata.split(' ')[3],revision);
    }
  }
  const rows=assets.map(a=>{
    const gitBlob=blob(readFileSync(a.path));
    const commit=origins.get(a.path+' '+gitBlob);
    assert.ok(commit||process.argv.includes('--working-tree'),'No committed copy of '+a.path);
    return lineage(a,commit??null);
  });
  writeFileSync(file,JSON.stringify(rows,null,2)+'\n');
  verifyLineage(assets);
}
