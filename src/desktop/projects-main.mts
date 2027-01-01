import { app } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openEditor } from "./window.mts";
import { attachProjects } from "./project-menu.mts";

const profile = join(app.getPath("appData"), "TECHNOLOG-Projects-Dev");
mkdirSync(profile, { recursive: true });
app.setPath("userData", profile);
app.on("window-all-closed", () => app.quit());
if (!app.requestSingleInstanceLock()) app.quit();
else
  void openEditor(false)
    .then(async (win) => {
      await attachProjects(win, profile);
      win.show();
    })
    .catch((error: unknown) => {
      console.error(error);
      app.exit(1);
    });
