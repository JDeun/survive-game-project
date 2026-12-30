// Capture actual output only after a successful exit. Do not infer formal acceptance from these counts.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const report={runtime:process.version,platform:process.platform,arch:process.arch,
  manifestSHA256:createHash('sha256').update(readFileSync('AssetManifest.json')).digest('hex'),suites:{}};
for(const script of ['test','test:hardening','test:browser','test:campaign-browser','test:access','verify','audio']){
  const output=execFileSync('npm',['run','--silent',script],{encoding:'utf8',timeout:300000});
  let result;
  if(['test','test:browser','test:campaign-browser'].includes(script))result=JSON.parse(output);
  else if(script==='test:access')result=JSON.parse(readFileSync('docs/evidence/access.json'));
  else if(script==='audio')result=JSON.parse(readFileSync('docs/evidence/audio.json'));
  else result=output.trim().split('\n');
  report.suites[script]=result;
  console.log(script,'exited 0',result.totalChecks??result.checkCount??result.checks?.length??'');
}
writeFileSync('docs/evidence/suites.json',JSON.stringify(report,null,2)+'\n');
