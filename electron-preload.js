import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  printReceiptSilent: (options) => ipcRenderer.invoke('print-receipt-silent', options),
});
