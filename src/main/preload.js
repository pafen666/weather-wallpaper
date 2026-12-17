'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('weatherWallpaper', {
  getState: () => ipcRenderer.invoke('state:get'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  refresh: () => ipcRenderer.invoke('weather:refresh'),
  searchCity: (query) => ipcRenderer.invoke('weather:search', query),
  locate: () => ipcRenderer.invoke('weather:locate'),
  restore: () => ipcRenderer.invoke('wallpaper:restore'),
  openLog: () => ipcRenderer.invoke('app:openLog'),
  getInfo: () => ipcRenderer.invoke('app:info'),
  onState: (callback) => ipcRenderer.on('weather:state', (_event, payload) => callback(payload)),
  onResult: (callback) => ipcRenderer.on('weather:result', (_event, payload) => callback(payload))
});
