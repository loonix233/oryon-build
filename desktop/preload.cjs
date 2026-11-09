// Preload aislado: expone solo las operaciones de escritorio que la web
// necesita. No hay acceso a Node ni a `ipcRenderer` desde la página.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("oryonDesktop", {
  platform: process.platform,
  getSettings: () => ipcRenderer.invoke("oryon:get-settings"),
  setSettings: (patch) => ipcRenderer.invoke("oryon:set-settings", patch),
  notify: (input) => ipcRenderer.invoke("oryon:notify", input),
  restoreBackup: (name) => ipcRenderer.invoke("oryon:restore-backup", name),
  openDataDir: () => ipcRenderer.invoke("oryon:open-data-dir"),
  openLogs: () => ipcRenderer.invoke("oryon:open-logs"),
  relaunch: () => ipcRenderer.invoke("oryon:relaunch"),
});
