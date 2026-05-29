'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  platform: process.platform,
  isDesktop: true,
  printReceipt: (html) => ipcRenderer.invoke('print-receipt', html),
});
