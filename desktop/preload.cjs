const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('til', {
  request: request => ipcRenderer.invoke('game',request),
  onPause: fn => ipcRenderer.on('pause',()=>fn()),
});
