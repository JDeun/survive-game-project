const { contextBridge, ipcRenderer } = require('electron');
const binding=ipcRenderer.invoke('binding');
let session;
contextBridge.exposeInMainWorld('til', {
  request: async request => {
    const token=await binding;
    if(request.op!=='status' && !session)throw Error('저장 칸을 다시 여세요.');
    if('sessionEpoch' in request || 'engineEpoch' in request)throw Error('실행 정보는 직접 지정할 수 없습니다.');
    const r={...request};
    if(r.op!=='status')Object.assign(r,session);
    if(['load','start','act','import','delete'].includes(r.op))r.requestId??=crypto.randomUUID();
    const key='til:last-request:'+r.slot;
    const before=localStorage.getItem(key);
    if(r.requestId && r.op!=='receipt' && (r.op!=='load'||!before))localStorage.setItem(key,r.requestId);
    const result=await ipcRenderer.invoke('game',token,r);
    if(r.op==='status' && !result.blocked && localStorage.getItem(key)){
      try{
        const previous=await ipcRenderer.invoke('game',token,{op:'receipt',slot:r.slot,revision:0,
          requestId:localStorage.getItem(key),engineEpoch:result.engineEpoch,sessionEpoch:result.sessionEpoch});
        result.lastReceipt=previous.receipt.status;
      }catch{result.lastReceipt='unknown';}
    }
    if(result.pendingRequestId)localStorage.setItem(key,result.pendingRequestId);
    else if(r.requestId && r.op!=='receipt' &&
      [r.requestId,...(r.op==='load'&&!result.historical?[before]:[])].includes(localStorage.getItem(key)))localStorage.removeItem(key);
    if(result.engineEpoch)session={engineEpoch:result.engineEpoch,sessionEpoch:result.sessionEpoch};
    return result;
  },
  pause: async()=>ipcRenderer.invoke('pause-world',await binding),
  onPause: fn => ipcRenderer.on('pause',()=>fn()),
});
