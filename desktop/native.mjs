import {randomUUID} from 'node:crypto';

export function crashLimit(){
  let last=-Infinity;
  return (now=performance.now())=>{
    if(now-last<60000)return false;
    last=now;
    return true;
  };
}

// Only main owns the native signal sequence. Focus permits explicit resume.
export function nativeGate(publish=()=>{}) {
  let binding=randomUUID(),nativeRevision=0,paused=true,canResume=true;
  const state=()=>({binding,nativeRevision,paused,canResume});
  function update(token,revision,positive){
    if(token!==binding || !Number.isSafeInteger(revision) || revision<=nativeRevision)return false;
    nativeRevision=revision;
    canResume=positive;
    if(!positive)paused=true;
    publish(state());
    return true;
  }
  return {
    state,update,
    bind(){binding=randomUUID();nativeRevision++;paused=true;publish(state());return state();},
    signal(positive){return update(binding,nativeRevision+1,positive);},
    resume(token,revision){
      if(token!==binding || revision!==nativeRevision || !canResume)return false;
      paused=false;nativeRevision++;publish(state());return true;
    },
    check(token,op,busy){
      if(token!==binding)throw Error('닫힌 화면입니다.');
      if(op==='act' && paused)throw Error('정지 상태');
      if(busy)throw Error('처리 중');
    },
  };
}
