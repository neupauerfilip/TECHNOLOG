import {
  dialog,
  type BrowserWindow,
  type MenuItemConstructorOptions as Item,
} from "electron";
import { areas, type Reference } from "../core/library.mts";
import { cs, en, csSources, enSources } from "../i18n/library.mts";
import type { Entry } from "../storage/library.mts";
import type { connectProjects } from "./project-client.mts";

type Summary = Pick<Entry, "id" | "revision"> &
  Pick<Reference, "code" | "title" | "areas">;

/** Nativní nabídka čte metadata mimo webovou stránku. Selhání zdrojů neblokuje projekty. */
export function libraryMenu(
  win: BrowserWindow,
  request: ReturnType<typeof connectProjects>["request"],
  english: boolean,
) {
  const t = english ? enSources : csSources;
  const labels = english ? en : cs;
  let entries: Summary[] = [];
  let failed = false;
  async function reload() {
    try {
      entries = await request<Summary[]>({ kind: "references" });
      failed = false;
    } catch {
      entries = [];
      failed = true;
    }
  }
  async function show(entry: Summary) {
    let revision = entry.revision;
    while (!win.isDestroyed()) {
      const current = await request<Entry | undefined>({
        kind: "reference",
        id: entry.id,
        revision,
      });
      if (!current) throw Error("REFERENCE_MISSING");
      const r = current.data;
      const links = r.uses.map(
        (u) => u.target + " · " + u.location + " · " + u.scope,
      );
      const detail = [
        [r.publisher, r.year].filter(Boolean).join(" · "),
        t.edition + " · " + (r.edition ?? "—"),
        t.revision + " · " + revision + " / " + entry.revision,
        r.areas.map((a) => labels[a]).join(", "),
        t.availability + " · " + t[r.availability],
        t.status + " · " + t[r.status],
        t.distribution + " · " + t[r.distribution],
        r.evidence,
        r.url,
        ...(links.length ? ["", t.uses, ...links] : []),
      ]
        .filter((line) => line !== null)
        .join("\n")
        .trim();
      const buttons = [t.close];
      if (revision > 1) buttons.push(t.previous);
      if (revision < entry.revision) buttons.push(t.next);
      const { response } = await dialog.showMessageBox(win, {
        message: r.code + " · " + r.title,
        detail,
        buttons,
        cancelId: 0,
        defaultId: 0,
      });
      if (buttons[response] === t.previous) revision--;
      else if (buttons[response] === t.next) revision++;
      else break;
    }
  }
  function template(refresh: () => void): Item {
    const submenu: Item[] = [];
    if (failed) submenu.push({ label: t.failed, enabled: false });
    for (const area of areas) {
      const matches = entries.filter((e) => e.areas.includes(area));
      if (matches.length)
        submenu.push({
          label: labels[area],
          submenu: matches.map((e) => ({
            label: [
              e.code,
              e.title,
              e.id.startsWith("base:") ? t.base : t.personal,
            ]
              .join(" · ")
              .replaceAll("&", "&&"),
            click: () =>
              void show(e).catch(() => {
                if (!win.isDestroyed())
                  void dialog.showMessageBox(win, {
                    type: "error",
                    message: t.failed,
                  });
              }),
          })),
        });
    }
    submenu.push(
      { type: "separator" },
      {
        label: t.reload,
        click: () => void reload().then(refresh),
      },
    );
    return { label: t.menu, submenu };
  }
  return { reload, template };
}
