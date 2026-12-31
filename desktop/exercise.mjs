// Disposable --til-smoke profiles only. No fault controls cross the preload.
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';

export async function exercise({app,win,scenario,gate,worker,db,pending,labEvents}){
  const web=win.webContents;
  const js=source=>web.executeJavaScript(source);
  const call=(op,revision=0,extra={})=>js('til.request('+JSON.stringify({op,revision,slot:1,...extra})+')');
  const report=row=>console.log('LAB_RESULT '+JSON.stringify(row));
  const initial=await call('status');
  const {revision,paused,blocked,backup,engineEpoch,sessionEpoch}=initial;
  const info={revision,paused,blocked,backup,engineEpoch,sessionEpoch};
  assert.ok(gate.state().paused&&paused);
  if(blocked){report(info);app.quit();return;}
  const attempt={requestId:'lab-attempt'};
  if(scenario==='inspect'){
    let receipt=null;
    try{receipt=(await call('receipt',0,attempt)).receipt;}catch{}
    const ack=(await call('receipt',0,{requestId:'acknowledged'})).receipt;
    const view=initial.hasSave?(await call('load',revision)).view:null;
    report({...info,receipt,ack,t:view?.t,job:view?.job,hasSave:initial.hasSave});
    app.quit();return;
  }
  if(scenario==='npc-intake'){
    app.focus({steal:true});win.show();win.focus();
    for(let i=0;i<80&&!win.isFocused();i++)await delay(25);
    web.focus();
    const start=await call('load',revision),old=gate.state();
    assert.equal(start.view.t,959);
    const wait=expr=>js(`(async()=>{
      for(let i=0;i<200;i++){
        if(${expr})return true;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      throw Error('시험 화면 대기 초과');
    })()`);
    const click=key=>js('document.querySelector('+JSON.stringify('[data-key="'+key+'"]')+').click()');
    await wait("document.querySelector('[data-key=continue]')");
    await click('continue');
    await wait("document.querySelector('[data-key=\"do:wait:60\"]')&&!document.querySelector('[aria-busy=true]')");
    const boundary=once(labEvents,'intake');
    await click('do:wait:60');
    const [stage,release]=await boundary;
    assert.deepEqual(stage,{t:960,claims:0,seq:2,elapsed:1});
    await assert.rejects(call('act',revision,{id:'wait:1'}),/처리 중/);
    const input=once(web,'before-input-event');
    web.sendInputEvent({type:'keyDown',keyCode:'Escape'});
    web.sendInputEvent({type:'keyUp',keyCode:'Escape'});
    assert.equal((await input)[1].key,'Escape');
    const minimized=once(win,'minimize');
    win.minimize();await minimized;
    const stopped=gate.state();
    assert.ok(stopped.paused&&stopped.nativeRevision>old.nativeRevision);
    assert.equal(gate.update(old.binding,old.nativeRevision,true),false);
    assert.equal(gate.update('old-binding',stopped.nativeRevision+1,true),false);
    // Deliver the earlier live snapshot late over the actual main-to-utility channel.
    worker().postMessage({snapshot:old});release();
    await wait("document.querySelector('h1')?.textContent==='잠시 멈춤'&&!document.querySelector('[aria-busy=true]')");
    const parked=await call('status');
    assert.ok(parked.paused&&parked.inProgress);assert.equal(parked.revision,revision+1);
    const reader=new DatabaseSync(db,{readOnly:true});
    let t;
    try{
      const payload=JSON.parse(reader.prepare('SELECT payload FROM saves WHERE slot=1').get().payload);
      t=payload.t+payload.turn.elapsed;
      assert.equal(t,960);
    }finally{reader.close();}
    const requestId=await js("localStorage.getItem('til:last-request:1')");
    const pendingReceipt=(await call('receipt',0,{requestId})).receipt;
    assert.equal(pendingReceipt.status,'pending');
    // Restore/focus signals advance the native revision. Finish that actual
    // window transition before sending the explicit resume from the UI.
    const restored=once(win,'restore');
    win.restore();
    await restored;
    win.focus();
    for(let i=0;i<80&&!win.isFocused();i++)await delay(25);
    assert.ok(win.isFocused());
    web.focus();
    await js('til.pause()');
    const positive=gate.state();
    assert.ok(positive.paused&&positive.canResume);
    await assert.rejects(call('act',parked.revision,{id:'wait:1',requestId}),/정지 상태/);
    await click('continue');
    await wait("document.querySelector('.clock strong')?.textContent==='10:59'&&!document.querySelector('[aria-busy=true]')");
    const finalReceipt=(await call('receipt',0,{requestId})).receipt;
    const done=await call('load',finalReceipt.revision);
    assert.equal(done.view.t,1019);assert.equal(done.view.depot.food,start.view.depot.food-1);
    assert.equal(finalReceipt.status,'accepted');assert.equal(finalReceipt.revision,revision+2);
    report({stage,native:'minimize',key:'Escape',nativeRevisions:[old.nativeRevision,stopped.nativeRevision,positive.nativeRevision],
      staleFocusRejected:true,staleBindingRejected:true,normalBusyRejected:true,positiveStayedPaused:true,
      t:[start.view.t,t,done.view.t],requestId,revisions:[revision,parked.revision,done.revision],
      receipt:[pendingReceipt.status,finalReceipt.status]});
  }else if(scenario==='window'){
    app.focus({steal:true});win.show();win.focus();
    for(let i=0;i<80&&!win.isFocused();i++)await delay(25);
    const focused=win.isFocused();web.focus();
    const {view}=await call('load',revision);
    console.log('LAB_WINDOW',focused,win.isVisible());
    const old=gate.state();
    assert.equal(view.job.elapsed,1);
    const busy=call('backup',revision);
    for(let i=0;i<100&&!pending.size;i++)await delay(1);
    assert.ok(pending.size);
    const input=once(web,'before-input-event');
    web.sendInputEvent({type:'keyDown',keyCode:'Escape'});
    web.sendInputEvent({type:'keyUp',keyCode:'Escape'});
    const [,key]=await input;
    assert.equal(key.key,'Escape');
    const negative=focused?'blur':'minimize';
    let nativeEvent=false;
    win.once(negative,()=>{nativeEvent=true;});
    if(focused)win.blur();else win.minimize();
    for(let i=0;i<40&&!nativeEvent;i++)await delay(25);
    assert.ok(nativeEvent);
    const lost=gate.state();
    assert.ok(lost.paused);
    assert.equal(gate.update(old.binding,old.nativeRevision,true),false);
    assert.throws(()=>gate.check(old.binding,'act',true),/정지/);
    const reject=()=>call('act',revision,{id:'resist'}).then(()=>false,()=>true);
    assert.ok(await reject());await busy;
    const focus=once(win,focused?'focus':'restore');
    if(focused)win.focus();else win.restore();
    await Promise.race([focus,delay(1000)]);
    console.log('LAB_SHOW',win.isVisible());
    if(!focused)await js('til.pause()');
    assert.ok(gate.state().paused&&gate.state().canResume);
    assert.ok(await reject());
    const resumed=await call('load',revision);
    assert.deepEqual(resumed.view,view);
    const next=await call('act',revision,{id:'resist'});
    assert.equal(next.view.job.elapsed,2);
    gate.bind();assert.equal(gate.update(old.binding,gate.state().nativeRevision+1,true),false);
    report({focused,negative,key:key.key,nativeEvent,busy:true,revisionOrder:[old.nativeRevision,lost.nativeRevision,gate.state().nativeRevision],
      staleFocus:false,staleBinding:false,pausedBeforeBusy:true,t:[view.t,resumed.view.t,next.view.t],job:view.job});
  }else if(scenario.startsWith('loop-')){
    const kill=()=>scenario==='loop-renderer'?web.forcefullyCrashRenderer():worker().kill();
    const ready=once(web,'did-finish-load');
    kill();await ready;
    const next=await call('status');
    assert.ok(next.paused&&gate.state().paused);
    assert.notEqual(next.sessionEpoch,sessionEpoch);
    assert.equal(next.revision,revision);
    assert.equal(next.engineEpoch===engineEpoch,scenario==='loop-renderer');
    report({reloads:1,paused:true,sessionChanged:true,engineChanged:next.engineEpoch!==engineEpoch});
    kill();return;
  }else if(scenario==='negative'){
    const before=await call('load',revision);
    const bad=[{actor:'N04'},{sessionEpoch:'spoof'},{engineEpoch:'spoof'},{op:'nativeState.update'},
      {id:'../../world.sqlite'},{id:'wait:1; SELECT 1'},{slot:9},{extra:1},{id:'claim_service:water:999'}];
    for(const patch of bad)await assert.rejects(call('act',revision,{id:'wait:1',...patch}));
    assert.deepEqual((await call('load',revision)).view,before.view);
    const hidden=await js("Promise.all(['/desktop/main.mjs','/src/simulation/selected.mjs','/src/simulation/commands.mjs','/docs/','/world.sqlite'].map(async p=>(await fetch(p)).status))");
    assert.ok(hidden.every(x=>x===404));report({rejected:bad.length,sameView:true,hidden});
  }else if(scenario==='race'){
    await call('load',revision);
    const restore=call('recover',revision);
    const late=call('act',revision,{id:'wait:1'}).then(()=>false,()=>true);
    const result=await restore;
    assert.ok(await late);assert.ok(result.paused&&gate.state().paused);
    assert.notEqual(result.sessionEpoch,sessionEpoch);
    report({replaced:true,paused:result.paused,lateRejected:true});
  }else{
    if(scenario==='full'||scenario==='permission'){
      await call('load',revision);
      console.log('LAB_ARMED');
      for(let i=0;i<500&&!existsSync(db+'.go');i++)await delay(25);
      assert.ok(existsSync(db+'.go'));
    }else await call('load',revision);
    report({...info,armed:scenario});
    const op=scenario.startsWith('restore-')?'recover':scenario.startsWith('backup-')?'backup':
      ['retired','delete-db','delete-profile','delete-copies'].includes(scenario)?'delete':'act';
    try{
      const result=await call(op,revision,{...attempt,...(op==='act'?{id:'wait:15'}:{})});
      report({ack:true,t:result.view?.t});
      if(scenario==='after-ack')process.kill(process.pid,'SIGKILL');
    }catch(err){
      report({ack:false,infrastructure:/저장|실행/.test(String(err))});
    }
  }
  app.quit();
}
