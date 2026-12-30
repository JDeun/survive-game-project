import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,readlinkSync,writeFileSync} from 'node:fs';
import {manifest} from '../assets-source/manifest.mjs';
import {allowed} from '../prototype/server.mjs';
import asar from '@electron/asar';
import './region.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const file=JSON.parse(readFileSync('AssetManifest.json'));
assert.deepEqual(file,manifest());
assert.equal(file.packEligibility,false);
const runtime=file.assets.filter(a=>!a.path.startsWith('assets-source/'));
const paths=new Set(runtime.map(a=>a.path));
assert.equal(paths.size,runtime.length);
for(const root of ['prototype','src/simulation','desktop','licenses']){
  for(const name of readdirSync(root,{recursive:true})){
    const path=root+'/'+name;
    if(lstatSync(path).isDirectory()||path==='prototype/assets/audio/generate-ui-cues.py')continue;
    assert.ok(paths.has(path),'Unexpected file '+path);
  }
}
for(const path of allowed.keys())assert.ok(paths.has(path.slice(1)),path);
assert.equal(hash(readFileSync('prototype/assets/font/NotoSansKR-VF.ttf')),'9e1d729e7e2b36f9ef439da102f8c134c10aabe46f1c843bf0aca5c043b86f76');
assert.equal(hash(readFileSync('prototype/assets/font/OFL.txt')),'6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2');
const bytes=runtime.reduce((n,a)=>n+a.bytes,0);
assert.ok(bytes<75*1024**2,'runtime file budget');
console.log({assets:file.assets.length,runtime:runtime.length,served:allowed.size,bytes});
if(process.argv.includes('--package')){
  const root='dist/mac-arm64/Til When.app/';
  const archive=root+'Contents/Resources/app.asar';
  const list=asar.listPackage(archive).map(p=>p.slice(1)).filter(p=>!asar.statFile(archive,p).files);
  assert.deepEqual(list.sort(),[...paths,'AssetManifest.json','package.json'].sort());
  for(const item of runtime)assert.equal(hash(asar.extractFile(archive,item.path)),item.sha256,item.path);
  assert.deepEqual(asar.extractFile(archive,'AssetManifest.json'),readFileSync('AssetManifest.json'));
  const {scripts,devDependencies,build,...metadata}=JSON.parse(readFileSync('package.json'));
  assert.deepEqual(JSON.parse(asar.extractFile(archive,'package.json')),metadata);
  const files={};
  for(const name of readdirSync(root,{recursive:true}).sort()){
    const path=root+name;
    const stat=lstatSync(path);
    if(stat.isDirectory())continue;
    files[name]=stat.isSymbolicLink()?{link:readlinkSync(path)}:hash(readFileSync(path));
  }
  const bundle={files,asarPaths:list.length,metadata:hash(asar.extractFile(archive,'package.json')),manifest:hash(asar.extractFile(archive,'AssetManifest.json'))};
  if(process.argv.includes('--record'))writeFileSync('docs/evidence/mac-files.json',JSON.stringify(bundle,null,2)+'\n');
  else assert.deepEqual(JSON.parse(readFileSync('docs/evidence/mac-files.json')),bundle);
  console.log('Verified app payload',list.length,'files and',Object.keys(files).length,'bundle entries');
}
