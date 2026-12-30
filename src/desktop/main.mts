import { app } from "electron";
import { openEditor } from "./window.mts";
app.on("window-all-closed", () => app.quit());
void openEditor(true).catch(() => {
  console.error("EDITOR_START_FAILED");
  app.exit(1);
});
