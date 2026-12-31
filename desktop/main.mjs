import {nativeGate,crashLimit} from './native.mjs';
import {app,BrowserWindow,ipcMain,protocol,session,utilityProcess,powerMonitor,dialog} from 'electron';
import {writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {allowed,security} from '../prototype/server.mjs';
import {once,EventEmitter} from 'node:events';
import {validateRequest} from './authority.mjs';
import metadata from '../package.json' with {type:'json'};

const here=dirname(fileURLToPath(import.meta.url));
const home='til://game/prototype/game.html';
const smoke=(!app.isPackaged||metadata.tilLab===true)&&process.argv.includes('--til-smoke');
const lab=smoke&&process.argv.find(v=>/^--til-lab=[a-f0-9-]{36}$/.test(v))?.slice(10);
const scenario=lab&&process.argv.find(v=>/^--til-case=[a-z0-9-]+$/.test(v))?.slice(11);
if(smoke)app.setPath('userData',await mkdtemp(join(tmpdir(),'til-smoke-')));
else {
  app.setName('survive-game');
  const userData=join(app.getPath('appData'),'survive-game');
  await mkdir(join(userData,'storage/v1'),{recursive:true});
  app.setPath('userData',userData);
}
protocol.registerSchemesAsPrivileged([{scheme:'til',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
if(!app.requestSingleInstanceLock())app.quit();
else {
  if(smoke) setTimeout(()=>app.exit(2),25000).unref();
  start().catch(async error=>{
    if(lab)console.error(error.stack);
    if(smoke)await writeFile(join(app.getPath('userData'),'error.txt'),String(error.stack));
    else dialog.showErrorBox('시작 실패','게임 파일과 저장소를 확인하세요.');
    app.exit(1);
  });
}

async function start(){
  await app.whenReady();
  protocol.handle('til',async req=>{
    const url=new URL(req.url),mime=allowed.get(url.pathname);
    if(url.pathname.startsWith('/docs/'))return new Response(null,{status:404});
    if(url.pathname.startsWith('/src/') && url.pathname!=='/src/simulation/district.mjs')return new Response(null,{status:404});
    if(url.host!=='game'||!mime||req.method!=='GET')return new Response(null,{status:404});
    const file=process.platform==='win32'&&url.pathname==='/licenses/Chromium.html'?
      join(dirname(process.execPath),'LICENSES.chromium.html'):join(here,'..',url.pathname);
    return new Response(await readFile(file),{headers:{...security,'Content-Type':mime}});
  });
  session.defaultSession.setPermissionRequestHandler((w,p,reply)=>reply(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  const win=new BrowserWindow({width:1260,height:840,minWidth:360,minHeight:520,show:!smoke,
    webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,devTools:!app.isPackaged,
      preload:join(here,'preload.cjs')}});
  const web=win.webContents;
  web.setWindowOpenHandler(()=>({action:'deny'}));
  web.on('will-navigate',e=>e.preventDefault());
  web.on('will-attach-webview',e=>e.preventDefault());
  let seq=0,stopping=false;
  const pending=new Map(),labEvents=new EventEmitter();
  if(process.argv.includes('--local-dialogue'))process.env.TIL_OLLAMA='1';
  const labRoot=lab&&join(scenario==='full'?'/Volumes/TilFaultLab':tmpdir(),'til-lab-'+lab);
  const db=lab?join(labRoot,'world.sqlite'):join(app.getPath('userData'),smoke?'campaign.sqlite':'storage/v1/world.sqlite3');
  const retryUtility=crashLimit(),retryRenderer=crashLimit();
  let worker;
  let utilityRuntime;
  const fault=smoke && process.argv.find(arg=>arg.startsWith('--til-fault='))?.split('=')[1];
  function launch(){
  worker=utilityProcess.fork(join(here,'authority.mjs'),[db,...(lab?[scenario]:[])]);
  worker.on('message',({id,error,result,runtime,resumeTurn,intakeBoundary})=>{
    if(id===0){utilityRuntime=runtime;return;}
    const p=pending.get(id);
    if(!p)return;
    if(intakeBoundary){
      const release=()=>worker.postMessage({id,control:{kind:'intake',
        allowed:gate.state().binding===p.token&&!gate.state().paused}});
      if(scenario==='npc-intake'&&intakeBoundary.elapsed===1&&p.op==='act')labEvents.emit('intake',intakeBoundary,release);
      else release();
      return;
    }
    if(resumeTurn){
      p.opened=p.op==='load'&&gate.resume(p.token,p.nativeRevision);
      worker.postMessage({id,control:{kind:'resume',allowed:p.opened}});
      return;
    }
    pending.delete(id);
    if(!error&&p.requestId==='lab-attempt'&&['kill-main','kill-renderer','kill-utility'].includes(scenario)){
      console.log('LAB_KILL '+scenario);
      if(scenario==='kill-main')process.kill(process.pid,'SIGKILL');
      if(scenario==='kill-renderer')web.forcefullyCrashRenderer();
      else worker.kill();
      return;
    }
    if(!error && p.requestId==='smoke-turn' && ['main','utility','renderer'].includes(fault)){
      writeFileSync(join(app.getPath('userData'),'fault.json'),JSON.stringify({fault,utilityRuntime,engineEpoch:result.engineEpoch,revision:result.revision}));
      if(fault==='main')process.kill(process.pid,'SIGKILL');
      if(fault==='utility')worker.kill();
      if(fault==='renderer')web.forcefullyCrashRenderer();
      return;
    }
    if(error)p.reject(Error(error)); else p.resolve({result,opened:p.opened});
  });
  worker.on('exit',()=>{
    for(const p of pending.values())p.reject(Error('저장 프로세스 종료'));
    pending.clear();
    if(!stopping){
      gate.bind();
      if((!smoke||scenario==='loop-utility')&&retryUtility()){
        launch();win.loadURL(home);return;
      }
      if(lab)console.log('LAB_STOP utility');
      if(!smoke)dialog.showErrorBox('저장 프로세스 종료','마지막 저장본은 그대로입니다. 다시 실행하세요.');
      app.exit(1);
    }
  });
  }
  const gate=nativeGate(snapshot=>worker?.postMessage({snapshot}));
  launch();
  web.on('did-start-navigation',(_event,details)=>{if(details.isMainFrame!==false && !details.isSameDocument)gate.bind();});
  const trusted=event=>event.sender===web && event.senderFrame===web.mainFrame && event.senderFrame.url===home;
  ipcMain.handle('binding',event=>{
    if(!trusted(event))throw Error('접근 거부');
    return gate.state().binding;
  });
  ipcMain.handle('pause-world',(event,token)=>{
    if(!trusted(event) || gate.state().binding!==token)throw Error('접근 거부');
    gate.signal(false);
    if(win.isFocused()||smoke)gate.signal(true);
  });
  function pause(){
    gate.signal(false);
    if(!web.isDestroyed())web.send('pause');
  }
  web.on('before-input-event',(_event,input)=>{
    if(input.type==='keyDown'&&input.key==='Escape'&&!input.isComposing&&!gate.state().paused){
      pause();
      if(win.isFocused()||smoke)gate.signal(true);
    }
  });
  for (const event of ['suspend','lock-screen','shutdown','user-did-resign-active'])powerMonitor.on(event,pause);
  for (const event of ['blur','hide','minimize','session-end','query-session-end'])win.on(event,pause);
  for(const event of ['focus','restore'])win.on(event,()=>{if(win.isFocused())gate.signal(true);});
  for(const event of ['resume','unlock-screen','user-did-become-active'])powerMonitor.on(event,()=>{if(win.isFocused())gate.signal(true);});
  ipcMain.handle('game',async(event,token,r)=>{
    if(!trusted(event))throw Error('접근 거부');
    validateRequest(r);
    gate.check(token,r.op,pending.size>=4 || (r.op==='act' && [...pending.values()].some(p=>p.op!=='geometry')));
    const rev=gate.state().nativeRevision;
    const {result,opened}=await new Promise((resolve,reject)=>{
      const id=++seq;
      pending.set(id,{resolve,reject,op:r.op,requestId:r.requestId,token,nativeRevision:rev});
      worker.postMessage({id,request:r,admission:gate.state()});
    });
    if(!opened&&!result.historical && ['load','start','import'].includes(r.op) && !gate.resume(token,rev))
      throw Error('정지 상태입니다. 다시 이어 주세요.');
    if(r.op==='recover'||r.op==='delete'){gate.signal(false);gate.signal(win.isFocused()||smoke);}
    if(['act','load'].includes(r.op)&&!result.historical&&gate.state().paused)return {...result,paused:true};
    return result;

  });
  web.on('render-process-gone',()=>{gate.bind();
    if(fault==='renderer'||scenario==='kill-renderer'){app.exit(1);return;}
    if(!stopping&&retryRenderer()){
      worker.postMessage({rotate:true});
      win.loadURL(home);
    }else{
      if(lab)console.log('LAB_STOP renderer');
      app.quit();
    }});
  app.on('before-quit',()=>{stopping=true;worker.kill();});
  win.on('closed',()=>app.quit());
  await win.loadURL(home);
  if(lab){
    const {exercise}=await import('./exercise.mjs');
    await exercise({app,win,gate,scenario,db,worker:()=>worker,pending,labEvents});
    return;
  }
  if(smoke){
    const probes=[];
      if(process.argv.includes('--local-dialogue')){
        const {createDialogue}=await import('../src/simulation/dialogue.mjs');
        const model=createDialogue({enabled:true});
        for(const input of [null,'물은 얼마나 남았어요?','골목길이 안전할까요?','안녕하세요']){
          const start=performance.now();
          const result=input?await model.reply(input):await model.health();
          probes.push({input,result,ms:Math.round(performance.now()-start)});
        }
      }
      const result=await web.executeJavaScript(`(async()=>{
        const wait=async selector=>{
          for(let i=0;i<150;i++){
            const el=document.querySelector(selector);
            if(el)return el;
            await new Promise(resolve=>setTimeout(resolve,20));
          }
          throw Error('Missing '+selector);
        };
        const title=(await wait('h1')).textContent;
        (await wait('[data-key=prepare]')).click();
        (await wait('button[type=submit]')).click();
        (await wait('[data-key="do:search"]')).click();
        await wait('[data-key="do:relocate_asset:scissors:1"]');
        const uiClock=document.querySelector('.clock strong').textContent;
        const notices=await Promise.all(['/licenses/NOTICE.txt','/licenses/ODbL-1.0.txt','/prototype/assets/font/OFL.txt','/licenses/Electron.txt','/licenses/Chromium.html','/RegionPackage.json','/licenses/osm-objects.json','/licenses/osm-paths.json'].map(async url=>(await fetch(url)).status));
        const call=(op,revision=0,extra={})=>til.request({op,revision,slot:3,...extra});
        const start={name:'정민재',seed:2026,season:'autumn',reserve:14,prep:{}};
        const deniedPaths=await Promise.all(['/src/simulation/campaign.mjs','/desktop/storage.mjs','/src/simulation/history.mjs','/docs/research-data/selected-region-source-and-fictional-bindings-2026-12-08.json'].map(async path=>(await fetch(path)).status));
        await call('start',0,{start});
        await call('act',1,{id:'wait:15',requestId:'smoke-turn'});
        const {svg}=await call('geometry',2);
        if(!svg.includes('선정 도로 3개')||svg.includes('창고'))throw Error('지도 관측 오류');
        await call('backup',2);
        const {view}=await call('load',2);
        let denied=false;
        try{await call('load',2,{sql:'SELECT 1'})}catch{denied=true}
        return {uiClock,notices,deniedPaths,name:view.start.name,t:view.t,denied,title,
          isolated:typeof require==='undefined'&&typeof process==='undefined',font:await document.fonts.ready.then(()=>document.fonts.check('16px "Noto Sans KR"'))};
      })()`);
      const reloaded=once(web,'did-finish-load');
      web.reload();
      await reloaded;
      result.resume=await web.executeJavaScript(`(async()=>{
        for(let i=0;i<100;i++){
          const button=document.querySelector('[data-key=continue]');
          if(button){button.click();break;}
          await new Promise(r=>setTimeout(r,20));
        }
        for(let i=0;i<100;i++){
          const clock=document.querySelector('.clock strong');
          if(clock)return clock.textContent;
          await new Promise(r=>setTimeout(r,20));
        }
      })()`);
      await writeFile(join(app.getPath('userData'),'result.json'),JSON.stringify({result,probes,versions:process.versions,utilityRuntime,arch:process.arch}));
      console.log('TIL_SMOKE',JSON.stringify(result));
      app.quit();

  }
}
