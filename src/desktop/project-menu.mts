import { libraryMenu } from "./library-menu.mts";
import {
  Menu,
  dialog,
  type BrowserWindow,
  type MenuItemConstructorOptions,
} from "electron";
import { randomUUID } from "node:crypto";
import { watchChanges } from "../app/autosave.mts";
import { csProjects, enProjects } from "../i18n/projects.mts";
import type { Source, ProjectList } from "../storage/project-commands.mts";
import type { previewProjects } from "../storage/backup.mts";
import { connectProjects } from "./project-client.mts";

type Item = MenuItemConstructorOptions;
type Result =
  { kind: "revision"; revision: number } | { kind: "conflict"; id: string };

/** Navrhne volný název. Unikátní klíč chrání i před souběžným vložením. */
function unique(name: string, names: Set<string>): string {
  let next = name;
  for (let i = 2; names.has(next); i++) next = name + " (" + i + ")";
  names.add(next);
  return next;
}

/** Přidá systémovou nabídku do odděleného vývojového profilu. */
export async function attachProjects(win: BrowserWindow, profile: string) {
  const client = connectProjects(profile);
  win.once("closed", client.close);
  const request = client.request;
  const page = win.webContents;
  const t =
    (await page.executeJavaScript("document.documentElement.lang")) === "en"
      ? enProjects
      : csProjects;
  const sources = libraryMenu(win, request, t === enProjects);
  let active:
    | { project: string; base: number; session: string; sequence: number }
    | undefined;
  let busy = false;
  let closing = false;
  let allowClose = false;
  let menu: Menu;
  let list: ProjectList = [];
  const names = () => new Set(list.map((p) => p.project));
  const title = (message: string) => {
    if (!win.isDestroyed())
      win.setTitle(
        [t.lab, active?.project, message].filter(Boolean).join(" · "),
      );
  };
  const ask = async (message: string, buttons: string[], detail = "") =>
    (
      await dialog.showMessageBox(win, {
        message,
        detail,
        buttons: [...buttons, t.cancel],
        cancelId: buttons.length,
        defaultId: buttons.length,
      })
    ).response;
  const filters = [{ name: t.file, extensions: ["techbackup"] }];
  const choose = async (message: string) =>
    (
      await dialog.showSaveDialog(win, {
        title: message,
        defaultPath: "TECHNOLOG-" + Date.now() + ".techbackup",
        filters,
      })
    ).filePath;
  // Editor při načtení nebo založení projektu mění objekt opts.
  const same = () =>
    page.executeJavaScript("window.technologActive===opts") as Promise<boolean>;
  const snapshot = async () => {
    const data: unknown = await page.executeJavaScript(`(()=>{
 window.technologSnapshotData=JSON.stringify(projectData());
 const bytes=archive();let text="";
 for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));
 window.technologSnapshot=opts;
 return btoa(text);
 })()`);
    if (typeof data !== "string") throw Error("ARCHIVE");
    return Buffer.from(data, "base64");
  };
  const bind = async (project: string, base: number) => {
    if (
      !(await page.executeJavaScript(
        "window.technologActive=window.technologSnapshot;window.technologSaved=window.technologSnapshotData;window.technologActive===opts",
      ))
    ) {
      active = undefined;
      title(t.switch);
      return;
    }
    active = { project, base, session: randomUUID(), sequence: 0 };
  };
  const draft = async () => {
    if (!active) return;
    if (!(await same())) {
      active = undefined;
      title(t.switch);
      return;
    }
    if (
      await page.executeJavaScript(
        "window.technologSaved===JSON.stringify(projectData())",
      )
    )
      return;
    const current = active;
    const archive = await snapshot();
    if (!(await same())) throw Error("PROJECT_CHANGED");
    const saved = await request<boolean>({
      kind: "draft",
      value: { ...current, sequence: ++current.sequence, archive },
    });
    if (!saved) throw Error("DRAFT_FAILED");
    await page.executeJavaScript(
      "window.technologSaved=window.technologSnapshotData;void 0",
    );
    title(t.autosaved);
  };
  const copy = async (project: string, id: string) => {
    const name = unique(project + " · " + t.label, names());
    await request({ kind: "copy", id, name });
    return name;
  };
  const save = async (asNew: boolean) => {
    if (!asNew && active && !(await same())) {
      active = undefined;
      title(t.switch);
      return;
    }
    const label =
      String(await page.executeJavaScript("opts.title||fileName")).trim() ||
      t.none;
    const base = asNew || !active ? 0 : active.base;
    const project = base && active ? active.project : unique(label, names());
    const archive = await snapshot();
    if (base && !(await same())) throw Error("PROJECT_CHANGED");
    const result = await request<Result>({
      kind: "save",
      project,
      base,
      archive,
    });
    if (result.kind === "conflict") {
      active = undefined;
      title(t.copies);
      if ((await ask(t.conflict, [t.copy])) === 0) {
        await bind(await copy(project, result.id), 1);
        title(t.saved);
      }
      return;
    }
    await bind(project, result.revision);
    title(t.saved + " · " + t.version + " " + result.revision);
  };
  const open = async (source: Source) => {
    if ((await ask(t.confirm, [t.open])) !== 0) return;
    if (active && (await same())) await draft();
    const value = await request<{ archive: Uint8Array; base: number }>({
      kind: "open",
      source,
    });
    const encoded = Buffer.from(value.archive).toString("base64");
    const ok = await page.executeJavaScript(`(async()=>{
 const before=opts;
 await load(new File([Uint8Array.from(atob("${encoded}"),c=>c.charCodeAt(0))],"projekt.tech"));
 window.technologSnapshot=opts;
 window.technologSnapshotData=JSON.stringify(projectData());
 return before!==opts;
 })()`);
    if (!ok) throw Error("OPEN_FAILED");
    await bind(source.project, value.base);
    title((source.kind === "draft" ? t.draft : t.version) + " " + value.base);
  };
  const backup = async (project?: string) => {
    if (active && (await same())) await draft();
    const path = await choose(t.hint);
    if (!path) return;
    await request({
      kind: "export",
      path,
      ...(project ? { selection: [project] } : {}),
    });
    title(t.done);
  };
  const restore = async () => {
    const [path] = (
      await dialog.showOpenDialog(win, { filters, properties: ["openFile"] })
    ).filePaths;
    if (!path) return;
    const { projects, hash } = await request<
      ReturnType<typeof previewProjects>
    >({ kind: "preview", path });
    const collision = projects.some((p) => p.exists);
    const detail = projects
      .map((p) =>
        [
          p.name,
          t.version + " × " + p.versions,
          t.autosaved + " × " + p.drafts,
          t.copies + " × " + p.conflicts,
          p.exists ? t.exists : "",
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .join("\n");
    const index = await ask(
      t.preview,
      collision ? [t.import, t.replace] : [t.import],
      detail,
    );
    if (index !== 0 && !(collision && index === 1)) return;
    const replace = index === 1;
    if (replace && active && (await same())) await draft();
    const safetyPath = replace ? await choose(t.safe) : undefined;
    if (replace && !safetyPath) return;
    const used = names();
    const choices = projects.map(({ name, exists }) => ({
      source: name,
      target: replace ? name : unique(name, used),
      replace: replace && exists,
    }));
    await request({
      kind: "restore",
      path,
      hash,
      choices,
      ...(safetyPath ? { safetyPath } : {}),
    });
    if (replace && active && choices.some((c) => c.target === active?.project))
      active = undefined;
    title(t.restoreHint);
  };
  const run = async (action: () => Promise<unknown>) => {
    if (busy || closing) return;
    busy = true;
    try {
      await action();
      await refresh();
    } catch (error) {
      console.error(error);
      title(t.failed);
      if (!win.isDestroyed())
        await dialog.showMessageBox(win, { type: "error", message: t.failed });
    } finally {
      busy = false;
    }
  };
  const item = (
    label: string,
    action: () => Promise<unknown>,
    enabled = true,
  ): Item => ({ label, enabled, click: () => void run(action) });
  async function refresh(loadSources = false) {
    list = await request<ProjectList>({ kind: "list" });
    if (loadSources) await sources.reload();
    rebuild();
  }
  function rebuild() {
    if (win.isDestroyed()) return;
    const entries: Item[] = list.map(
      ({ project, versions, drafts, conflicts }) => ({
        label: project.replaceAll("&", "&&"),
        submenu: [
          ...versions.map((number) =>
            item(t.version + " " + number, () =>
              open({ kind: "version", project, number }),
            ),
          ),
          ...drafts.map(({ session, base }, i) =>
            item(
              t.draft +
                " " +
                base +
                " · " +
                drafts.slice(i).filter((d) => d.base === base).length,
              () => open({ kind: "draft", project, session }),
            ),
          ),
          ...conflicts.map(({ id }, i) =>
            item(t.copy + " " + (i + 1), () => copy(project, id)),
          ),
          item(t.one, () => backup(project)),
        ],
      }),
    );
    menu = Menu.buildFromTemplate([
      {
        label: t.menu,
        submenu: [
          item(t.add, () => save(true)),
          item(t.save, () => save(false), !!active),
          { type: "separator" },
          ...entries,
          { type: "separator" },
          item(t.backup, () => backup(), !!list.length),
          item(t.restore, restore),
        ],
      },
      sources.template(rebuild, (action) => void run(action)),
    ]);
    win.setMenu(menu);
    win.setAutoHideMenuBar(false);
    win.setMenuBarVisibility(true);
  }
  await page.executeJavaScript(
    `window.technologDirty=false;(${watchChanges.toString()})(document,()=>{window.technologDirty=true});void 0`,
  );
  await refresh(true);
  title(t.none);
  const timer = setInterval(async () => {
    if (!active || busy || closing) return;
    busy = true;
    try {
      if (
        await page.executeJavaScript(
          "(()=>{const dirty=window.technologDirty;window.technologDirty=false;return dirty})()",
        )
      ) {
        await draft();
        await refresh();
      }
    } catch (error) {
      title(t.failed);
      console.error(error);
    } finally {
      busy = false;
    }
  }, 500);
  win.on("close", (event) => {
    if (allowClose || (!active && !busy)) return;
    event.preventDefault();
    if (closing) return;
    if (busy) {
      title(t.busy);
      return;
    }
    closing = true;
    const finish = () => {
      allowClose = true;
      win.close();
    };
    void draft()
      .then(finish)
      .catch(async () => {
        if ((await ask(t.unsaved, [t.leave])) === 0) finish();
        else closing = false;
      });
  });
  win.once("closed", () => clearInterval(timer));
  return {
    get menu() {
      return menu;
    },
    get busy() {
      return busy;
    },
  };
}
