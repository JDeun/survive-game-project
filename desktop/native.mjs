import {randomUUID} from 'node:crypto';

// Only main owns the native signal sequence. Focus permits explicit resume.
export function nativeGate() {
  let binding=randomUUID(),nativeRevision=0,paused=true,canResume=true;
  const state=()=>({binding,nativeRevision,paused,canResume});
  function update(token,revision,positive){
    if(token!==binding || !Number.isSafeInteger(revision) || revision<=nativeRevision)return false;
    nativeRevision=revision;
    canResume=positive;
    if(!positive)paused=true;
    return true;
  }
  return {
    state,update,
    bind(){binding=randomUUID();nativeRevision++;paused=true;return state();},
    signal(positive){return update(binding,nativeRevision+1,positive);},
    resume(token,revision){
      if(token!==binding || revision!==nativeRevision || !canResume)return false;
      paused=false;return true;
    },
    check(token,op,busy){
      if(token!==binding)throw Error('닫힌 화면입니다.');
      if(op==='act' && paused)throw Error('정지 상태');
      if(busy)throw Error('처리 중');
    },
  };
}
