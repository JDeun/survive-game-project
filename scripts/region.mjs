import { XMLParser } from 'fast-xml-parser';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import { sourceFiles } from '../prototype/map.mjs';
import { routes } from '../src/simulation/district.mjs';
const hash = data=>createHash('sha256').update(data).digest('hex');
const [source,bindings]=sourceFiles.map(file=>readFileSync('.'+file));
const geo=JSON.parse(source), map=JSON.parse(bindings);
const manifest=JSON.parse(readFileSync('.'+sourceFiles[0]+'.manifest.json'));
assert.equal(hash(source),manifest.artifactSha256);
assert.equal(hash(source),map.sourceEvidenceSha256);
assert.equal(map.sourceSha256,geo.sourceFingerprint.sha256);
const objects=new Map(geo.objects.map(o=>[o.sourceRef,o]));
assert.equal(objects.size,412);
const ways=geo.objects.filter(o=>o.nodeRefs);
assert.equal(ways.length,68);
const segments=new Set();
for (const way of ways) {
  for(const [i,n] of way.nodeRefs.entries()){
    assert.ok(objects.get(n)?.coordinatesWgs84);
    if(i) segments.add([n,way.nodeRefs[i-1]].sort().join(','));
  }
}
for(const p of map.places){
  assert.equal(objects.get(p.sourceGeometryRef).version,p.sourceVersion);
  assert.equal(p.roleIsFictional,true);
}
for(const r of map.routes){
  const path=r.sourcePathNodeRefs;
  for(let i=1;i<path.length;i++) assert.ok(segments.has([path[i],path[i-1]].sort().join(',')),r.id);
}
assert.deepEqual([...map.routes,...map.backgroundInternalConnectors].map(r=>r.id).sort(),routes.map(r=>'edge.'+r.id).sort());
// Publish the geographic derivative without fictional identities, roles or gameplay permissions.
const publicFiles=['/licenses/osm-objects.json','/licenses/osm-paths.json'];
const attribution='© OpenStreetMap contributors';
const derivative=[
  {attribution,license:'ODbL 1.0',objects:geo.objects},
  {attribution,license:'ODbL 1.0',bbox:map.bboxWgs84,paths:map.routes.map(r=>r.sourcePathNodeRefs)},
];
for(const [i,path] of publicFiles.entries()){
  if(process.argv.includes('--build'))writeFileSync('.'+path,JSON.stringify(derivative[i])+'\n');
  const output=readFileSync('.'+path);
  assert.deepEqual(JSON.parse(output),derivative[i]);
  assert.doesNotMatch(output.toString(),/place\.|actor\.|journal|authoredRole|private_home|profile_epoch/);
}
const pkg={schema:'RegionPackage/1',id:geo.actualRegionPackageId,attribution:'© OpenStreetMap contributors',
  license:'ODbL 1.0',source:geo.sourceFingerprint,files:[...publicFiles,'/licenses/ODbL-1.0.txt'].map(path=>({path,sha256:hash(readFileSync('.'+path))})),
  nodes:344,ways:68,roadPaths:map.routes.length,fictionalInteriors:map.backgroundInternalConnectors.length,
  limitations:'선정 부분집합. 시설 역할, 출입구, 실내 연결과 통행 시간은 허구다. 실제 안내에 사용할 수 없다.'};
if(process.argv.includes('--build')) writeFileSync('RegionPackage.json',JSON.stringify(pkg,null,2)+'\n');
else assert.deepEqual(JSON.parse(readFileSync('RegionPackage.json')),pkg);
console.log('412 identities, 13 bindings and 12 routes checked');
const path=process.argv.find(arg=>arg.endsWith('.osm'));
if(path){
  const xml=readFileSync(path);
  const parsed=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'',processEntities:false}).parse(xml).osm;
  const diff=[],counts={};
  for(const type of ['node','way']){
    const all=new Map(parsed[type].map(el=>[type+'/'+el.id,el]));
    assert.equal(all.size,parsed[type].length);
    counts[type]={total:all.size,matched:0};
    for(const [ref,obj] of objects){
      if(!ref.startsWith(type+'/'))continue;
      const current=all.get(ref);
      const equal=current && (type==='node' ? +current.lon===obj.coordinatesWgs84[0] && +current.lat===obj.coordinatesWgs84[1] :
        current.nd.map(nd=>'node/'+nd.ref).join(',')===obj.nodeRefs.join(','));
      if(equal && +current.version===obj.version) counts[type].matched++;
      else diff.push({ref,selected:obj.version,current:current?.version??null,geometryEqual:Boolean(equal)});
    }
  }
  const result={url:pkg.source.url,bytes:xml.length,sha256:hash(xml),sameXml:hash(xml)===pkg.source.sha256,counts,diff};
  writeFileSync('docs/evidence/osm.json',JSON.stringify(result,null,2)+'\n');
  console.log(result);
  if(diff.length)process.exitCode=1;
}
