import { contextBridge, ipcRenderer } from "electron";
if (process.isMainFrame)
  contextBridge.exposeInMainWorld("geometryBridge", {
    /** Vyžádá síť pro původní výběr rovinné plochy. */
    mesh: (bytes: Uint8Array, iges: boolean) =>
      ipcRenderer.invoke("geometry:mesh", bytes, iges),
    /** Předá obsah STEP bez přístupu k souborovému systému. */
    measure: (bytes: Uint8Array) =>
      ipcRenderer.invoke("geometry:measure", bytes),
    /** Přeruší úlohu aktuálního okna. */
    cancel: () => ipcRenderer.send("geometry:cancel"),
  });
