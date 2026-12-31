import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import asar from '@electron/asar';
import {labApp,labArchive} from '../tests/lab-app.mjs';
import {getCurrentFuseWire} from '@electron/fuses';

const [app,dmg,winZip,electronZip]=process.argv.slice(2).map(p=>resolve(p));
assert.ok(app&&dmg&&winZip&&electronZip,'app, dmg, Windows ZIP and Electron upstream Windows ZIP required');
const expected=JSON.parse(readFileSync('AssetManifest.json'));
const electron='45.6.1';
const lock=JSON.parse(readFileSync('package-lock.json')).packages;
assert.equal(lock['node_modules/electron'].version,electron);
assert.ok(!Object.entries(lock).some(([path,v])=>path&&!v.dev));
const checksums=JSON.parse(readFileSync('node_modules/electron/checksums.json'));
const hash=data=>createHash('sha256').update(data).digest('hex');
const fileHash=p=>hash(readFileSync(p));
const manifestHash=fileHash('AssetManifest.json');
const unpack=(zip,dest)=>execFileSync('unzip',['-q',zip,'-d',dest]);
const files=root=>readdirSync(root,{recursive:true}).sort().filter(n=>!lstatSync(join(root,n)).isDirectory());
const commands=(tool,args)=>execFileSync(tool,args,{encoding:'utf8'});
function artifact(path){return {bytes:statSync(path).size,sha256:fileHash(path)};}
function payload(archive,lab=false){
  const items=asar.listPackage(archive).map(p=>p.slice(1)).filter(n=>!asar.statFile(archive,n).files);
  const runtime=expected.assets.filter(a=>!a.path.startsWith('assets-source/'));
  const extra=lab?['desktop/exercise.mjs']:[];
  assert.deepEqual(items.sort(),[...runtime.map(a=>a.path),'AssetManifest.json','package.json',...extra].sort());
  for(const item of runtime)assert.equal(hash(asar.extractFile(archive,item.path)),item.sha256,item.path);
  assert.equal(hash(asar.extractFile(archive,'AssetManifest.json')),manifestHash);
  const meta=JSON.parse(asar.extractFile(archive,'package.json'));
  assert.equal(meta.main,'desktop/main.mjs');assert.equal(meta.version,'0.3.0');
  assert.ok(!meta.dependencies&&!meta.devDependencies);
  const {scripts,devDependencies,build,...metadata}=JSON.parse(readFileSync('package.json'));
  assert.deepEqual(meta,lab?{...metadata,tilLab:true}:metadata);
  return {asar:fileHash(archive),files:items.length,runtime:runtime.length,manifest:manifestHash,
    tilLab:!!meta.tilLab,exercise:lab?hash(asar.extractFile(archive,extra[0])):null};
}
async function fuses(path){
  const f=await getCurrentFuseWire(path);
  for(const k of [0,2,3])assert.equal(f[k],48,k);
  for(const k of [4,5])assert.equal(f[k],49,k);
  return f;
}
const output={buildCommit:commands('git',['rev-parse','HEAD']).trim(),electron,manifestHash,
  dmg:artifact(dmg),windows:artifact(winZip)};
const mac=join(app,'Contents');
const macAr=join(mac,'Resources/app.asar');
output.dmg.payload=payload(macAr);
commands('codesign',['--verify','--deep','--strict',labApp]);
output.lab={payload:payload(labArchive,true),fuses:await fuses(labApp)};
assert.notEqual(output.lab.payload.asar,output.dmg.payload.asar);
assert.ok(!existsSync(join(mac,'Resources/default_app.asar')));
commands('codesign',['--verify','--deep','--strict',app]);
output.dmg.fuses=await fuses(app);
const frameworks=files(join(mac,'Frameworks'));
const native=[];
for(const path of ['MacOS/Til When',...frameworks.map(p=>'Frameworks/'+p)]){
  const file=join(mac,path);
  if(lstatSync(file).isSymbolicLink())continue;
  if(!commands('file',['-b',file]).includes('Mach-O'))continue;
  // otool parses parentheses in filenames as archive member syntax.
  let detail;
  if(file.includes('(')){
    const temporary=mkdtempSync(join(tmpdir(),'til-macho-'));
    try{const name=join(temporary,'helper');symlinkSync(file,name);detail=commands('otool',['-L',name]);}
    finally{rmSync(temporary,{recursive:true,force:true});}
  }else detail=commands('otool',['-L',file]);
  const libraries=detail.split('\n').slice(1).map(x=>x.trim().split(' (compatibility')[0]).filter(Boolean);
  for(const dep of libraries){
    assert.match(dep,/^(\/System\/Library\/|\/usr\/lib\/|@rpath\/|@loader_path\/|@executable_path\/)/,path+' '+dep);
    if(dep.startsWith('@rpath/')){
      const relative=dep.slice(7);
      const packaged=existsSync(join(mac,'Frameworks',relative))||
        frameworks.some(n=>n.endsWith('/'+relative)&&!lstatSync(join(mac,'Frameworks',n)).isSymbolicLink());
      assert.ok(packaged,path+' '+dep);
    }
    if(dep.startsWith('@loader_path/'))assert.ok(existsSync(resolve(file,'..',dep.slice(13))),dep);
    if(dep.startsWith('@executable_path/')&&path.startsWith('MacOS/'))
      assert.ok(existsSync(resolve(file,'..',dep.slice(17))),dep);
  }
  native.push({path,sha256:fileHash(file),libraries});
}
output.dmg.native=native;
const temp=mkdtempSync(join(tmpdir(),'til-notices-'));
try{
  const windows=join(temp,'app'),upstream=join(temp,'upstream');
  assert.equal(fileHash(electronZip),checksums['electron-v'+electron+'-win32-x64.zip']);
  unpack(electronZip,upstream);unpack(winZip,windows);
  const listed=files(windows),source=files(upstream).filter(n=>!['version','resources/default_app.asar'].includes(n));
  const renamed={'electron.exe':'Til When.exe',LICENSE:'LICENSE.electron.txt'};
  assert.deepEqual(listed,[...source.map(n=>renamed[n]??n),'resources/app.asar'].sort());
  output.windows.upstream=artifact(electronZip);
  output.windows.files={};
  for(const name of source){
    const emitted=renamed[name]??name,digest=fileHash(join(windows,emitted));
    if(name!=='electron.exe')assert.equal(digest,fileHash(join(upstream,name)),emitted);
    output.windows.files[emitted]=digest;
  }
  const exe=join(windows,'Til When.exe'),pe=readFileSync(exe);
  const offset=pe.readUInt32LE(0x3c);
  assert.equal(pe.readUInt32LE(offset),0x4550);
  assert.equal(pe.readUInt16LE(offset+4),0x8664);
  assert.equal(pe.readUInt32LE(offset+24+112+4*8),0,'unsigned PE');
  output.windows.machine='0x8664';
  output.windows.authenticode=false;
  output.windows.fuses=await fuses(exe);
  output.windows.payload=payload(join(windows,'resources/app.asar'));
  const credits=readFileSync(join(windows,'LICENSES.chromium.html'),'utf8');
  for(const label of ['DirectX-Shader-Compiler','ffmpeg','Node.js','SwiftShader','V8 JavaScript Engine','Vulkan Loader Components'])
    assert.ok(credits.includes('<span class="title">'+label+'</span>'),label);
  output.windows.noticeOwner={electron:'LICENSE.electron.txt',chromium:'LICENSES.chromium.html',
    'dxcompiler.dll':'DirectX-Shader-Compiler','ffmpeg.dll':'ffmpeg','vk_swiftshader.dll':'SwiftShader',
    'vulkan-1.dll':'Vulkan Loader Components','d3dcompiler_47.dll':'upstream Electron distribution; Microsoft redistribution review pending',
    'icudtl.dat':'icu','electron_wer.dll':'Electron distribution'};
}finally{rmSync(temp,{recursive:true,force:true});}
assert.deepEqual(output.windows.payload,output.dmg.payload);
// Only the isolated test app has the harness. Require all three actual runs
// to reference this exact ASAR before publishing any of their reports.
const runs=['desktop','desktop-faults','packaged'].map(name=>{
  const bytes=readFileSync('dist/lab/'+name+'.json');
  const run=JSON.parse(bytes);
  assert.equal(run.asarSHA256??run.asar,output.lab.payload.asar,name);
  return [name,bytes];
});
output.lab.reports=Object.fromEntries(runs.map(([name,bytes])=>[name,hash(bytes)]));
for(const [name,bytes] of runs)writeFileSync('docs/evidence/'+name+'.json',bytes);
writeFileSync('docs/evidence/packages.json',JSON.stringify(output,null,2)+'\n');
console.log('DMG',output.dmg.payload.files,'ASAR files,',native.length,'Mach-O entries. Windows',Object.keys(output.windows.files).length,'upstream files and',output.windows.payload.files,'ASAR files.');
