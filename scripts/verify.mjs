import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,readlinkSync,writeFileSync} from 'node:fs';
import {manifest} from '../assets-source/manifest.mjs';
import {verifyLineage} from '../assets-source/lineage.mjs';
import {allowed} from '../prototype/server.mjs';
import asar from '@electron/asar';
import './region.mjs';
import {verifyArt} from './art-evidence.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const file=JSON.parse(readFileSync('AssetManifest.json'));
assert.deepEqual(file,manifest());
verifyLineage(file.assets);
verifyArt();
assert.equal(file.packEligibility,false);
const runtime=file.assets.filter(a=>!a.path.startsWith('assets-source/'));
const paths=new Set(runtime.map(a=>a.path));
assert.equal(paths.size,runtime.length);
for(const root of ['prototype','src/simulation','desktop','licenses']){
  for(const name of readdirSync(root,{recursive:true})){
    const path=root+'/'+name;
    if(lstatSync(path).isDirectory()||path==='prototype/assets/audio/generate-ui-cues.py'||path==='desktop/exercise.mjs')continue;
    assert.ok(paths.has(path),'Unexpected file '+path);
  }
}
for(const path of allowed.keys())assert.ok(paths.has(path.slice(1)),path);
const config=JSON.parse(readFileSync('package.json'));
assert.ok(!config.tilLab&&!config.build.extraMetadata?.tilLab&&config.build.files.includes('!desktop/exercise.mjs'));
assert.ok(!config.build.files.some(path=>path.includes('experiments/')));
for(const path of ['experiments/u151-review/assets/style-b.png','desktop/exercise.mjs'])
  assert.ok(!paths.has(path)&&!allowed.has('/'+path),path);
assert.equal(hash(readFileSync('prototype/assets/font/NotoSansKR-VF.ttf')),'9e1d729e7e2b36f9ef439da102f8c134c10aabe46f1c843bf0aca5c043b86f76');
assert.equal(hash(readFileSync('prototype/assets/font/OFL.txt')),'6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2');
const bytes=runtime.reduce((n,a)=>n+a.bytes,0);
assert.ok(bytes<75*1024**2,'runtime file budget');
console.log({assets:file.assets.length,runtime:runtime.length,served:allowed.size,bytes});
if(process.argv.includes('--package')){
  const root=(process.env.TIL_APP??'dist/mac-arm64/Til When.app')+'/';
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
  const makeIcon=Buffer.concat([Buffer.from('icns'),Buffer.alloc(4),...['P','P'].map((name,i)=>{
    const pixels=asar.extractFile(archive,'prototype/assets/people'+(i?'-256':'')+'/'+name+'.png');
    const header=Buffer.alloc(8);header.write(i?'ic08':'ic07');header.writeUInt32BE(8+pixels.length,4);
    return Buffer.concat([header,pixels]);
  })]);
  makeIcon.writeUInt32BE(makeIcon.length,4);
  assert.deepEqual(makeIcon,readFileSync(root+'Contents/Resources/icon.icns'));
  const lock=JSON.parse(readFileSync('package-lock.json')).packages;
  const production=Object.keys(lock).filter(k=>k && !lock[k].dev);
  assert.deepEqual(production,[]);
  assert.ok(!list.some(k=>k.startsWith('node_modules/')));
  const electron=readFileSync('node_modules/electron/dist/version','utf8').trim();
  assert.equal(electron,'45.6.1');
  assert.equal(lock['node_modules/electron'].version,electron);
  assert.equal(devDependencies.electron,electron);
  const notices={};
  for(const [name,original] of [['Electron.txt','LICENSE'],['Chromium.html','LICENSES.chromium.html']]){
    const bytes=asar.extractFile(archive,'licenses/'+name);
    assert.deepEqual(bytes,readFileSync('node_modules/electron/dist/'+original));
    notices[name]=hash(bytes);
  }
  const credits=asar.extractFile(archive,'licenses/Chromium.html').toString();
  for(const title of ['Squirrel','Node.js','SwiftShader','ffmpeg'])
    assert.ok(credits.includes('<span class="title">'+title+'</span>'),title);
  const notice=asar.extractFile(archive,'licenses/NOTICE.txt');
  notices['NOTICE.txt']=hash(notice);
  const extra={
    Mantle:['2a8e2123a3931038179ee06105c9e6ec336b12ea',2445,'285eede6f638adc9c352be7d66134611e5ea95044095a84de9867fb864e66eab'],
    ReactiveObjC:['74ab5baccc6f7202c8ac69a8d1e152c29dc1ea76',1093,'095fec1a3d6ad029fe0661fa6092a272d50af016b1771992e0bba9b2a73e7763']
  };
  for(const [ref,length,digest] of Object.values(extra)){
    const marker=ref+'/LICENSE.md\n',pos=notice.indexOf(marker);
    assert.ok(pos>=0);
    assert.equal(hash(notice.subarray(pos+marker.length,pos+marker.length+length)),digest);
  }
  const frameworks=readdirSync(root+'Contents/Frameworks').filter(n=>n.endsWith('.framework')).sort();
  assert.deepEqual(frameworks,['Electron Framework','Mantle','ReactiveObjC','Squirrel'].map(n=>n+'.framework'));
  const libraries=Object.keys(files).filter(k=>k.includes('/Versions/A/') && k.endsWith('.dylib')).map(k=>k.split('/').at(-1));
  assert.deepEqual(libraries,['libffmpeg.dylib','libvk_swiftshader.dylib']);
  const zipSHA256=JSON.parse(readFileSync('node_modules/electron/checksums.json'))['electron-v'+electron+'-darwin-arm64.zip'];
  const runtimeNotices={electron,zipSHA256,production,notices,frameworks,libraries,extra};
  const bundle={files,runtimeNotices,asarPaths:list.length,metadata:hash(asar.extractFile(archive,'package.json')),manifest:hash(asar.extractFile(archive,'AssetManifest.json'))};
  if(process.argv.includes('--record'))writeFileSync('docs/evidence/mac-files.json',JSON.stringify(bundle,null,2)+'\n');
  else assert.deepEqual(JSON.parse(readFileSync('docs/evidence/mac-files.json')),bundle);
  console.log('Verified app payload',list.length,'files and',Object.keys(files).length,'bundle entries');
}
