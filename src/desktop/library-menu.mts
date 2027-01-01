import { csEditor, enEditor } from "../i18n/material-editor.mts";
import { showMaterial, editMaterial } from "./material-window.mts";
import type { MaterialDetail, materialIndex } from "../storage/material.mts";
import { csMaterial, enMaterial } from "../i18n/material.mts";
import { searchReferences } from "./reference-search.mts";
import type { Area, ReferenceResult } from "../core/library.mts";
import { collectCitation } from "./citation-form.mts";
import {
  dialog,
  type BrowserWindow,
  type MenuItemConstructorOptions as Item,
} from "electron";
import { areas, citationFields, type Reference } from "../core/library.mts";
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
  let personal = false;
  const material = english ? enMaterial : csMaterial;
  let cards: ReturnType<typeof materialIndex> = [];
  const editor = english ? enEditor : csEditor;
  let enabled = false;
  let cardsFailed = false;
  async function reload() {
    try {
      personal = await request<boolean>({ kind: "libraryStatus" });
      entries = await request<Summary[]>({ kind: "references" });
      failed = false;
    } catch {
      entries = [];
      failed = true;
    }
    enabled = false;
    cards = [];
    cardsFailed = false;
    if (personal && !failed) {
      try {
        enabled = await request<boolean>({ kind: "materialStatus" });
        cards = await request({ kind: "materialIndex" });
      } catch {
        cardsFailed = true;
      }
    }
  }
  async function show(
    entry: Summary,
    run: (action: () => Promise<void>) => void,
  ) {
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
      if (revision === entry.revision && entry.id.startsWith("personal:"))
        buttons.push(t.edit);
      const { response } = await dialog.showMessageBox(win, {
        message: r.code + " · " + r.title,
        detail,
        buttons,
        cancelId: 0,
        defaultId: 0,
      });
      if (buttons[response] === t.previous) revision--;
      else if (buttons[response] === t.next) revision++;
      else {
        if (buttons[response] === t.edit) run(() => write(current));
        break;
      }
    }
  }
  async function search(
    run: (action: () => Promise<void>) => void,
    area: Area | "" = "",
  ) {
    const rows = await request<ReferenceResult[]>({ kind: "referenceIndex" });
    if (win.isDestroyed()) return;
    const selected = await searchReferences(
      win,
      t,
      labels,
      english,
      rows,
      area,
    );
    if (selected) await show(selected, run);
  }
  async function create() {
    const { response } = await dialog.showMessageBox(win, {
      message: t.setup,
      detail: t.confirm,
      buttons: [t.setup, t.cancel],
      cancelId: 1,
      defaultId: 1,
    });
    if (response !== 0) return;
    let path: string;
    try {
      path = await request<string>({ kind: "setupLibrary" });
    } catch {
      await reload();
      await dialog.showMessageBox(win, {
        type: "error",
        message: t.setupFailed,
      });
      return;
    }
    await reload();
    await dialog.showMessageBox(win, {
      message: t.ready,
      detail: t.saved + "\n" + path,
    });
  }
  async function write(entry?: Entry) {
    const saved = await collectCitation(
      win,
      t,
      labels,
      english,
      (input) => request({ kind: "addCitation", input }),
      entry
        ? {
            initial: citationFields(entry.data),
            submit: (input) =>
              request({
                kind: "editCitation",
                id: entry.id,
                revision: entry.revision,
                input,
              }),
          }
        : undefined,
    );
    if (saved || entry) await reload();
  }
  async function activateMaterials() {
    const { response } = await dialog.showMessageBox(win, {
      message: editor.setup,
      detail: editor.notice,
      buttons: [editor.setup, t.cancel],
      cancelId: 1,
      defaultId: 1,
    });
    if (response !== 0) return;
    try {
      const path = await request<string>({ kind: "setupMaterials" });
      await dialog.showMessageBox(win, {
        message: editor.ready,
        detail: t.saved + "\n" + path,
      });
    } catch {
      await dialog.showMessageBox(win, {
        type: "error",
        message: t.setupFailed,
      });
    }
    await reload();
  }
  async function writeCard(previous?: { id: string; detail: MaterialDetail }) {
    const options = entries.map(({ id, revision, code, title }) => ({
      id,
      revision,
      code,
      title,
    }));
    previous?.detail.sources.forEach((source, i) => {
      const link = previous.detail.card.records[i]?.source;
      if (
        link &&
        source.status === "found" &&
        !options.some((r) => r.id === link.id && r.revision === link.revision)
      )
        options.push({
          id: link.id,
          revision: link.revision,
          code: source.code,
          title: source.title,
        });
    });
    await editMaterial(
      win,
      english,
      previous?.detail.card ?? null,
      options,
      async (card, copy) => {
        if (previous && !copy)
          await request({
            kind: "editMaterial",
            id: previous.id,
            revision: previous.detail.revision,
            card,
          });
        else await request({ kind: "addMaterial", card });
      },
    );
    await reload();
  }
  function template(
    refresh: () => void,
    run: (action: () => Promise<void>) => void,
  ): Item {
    const submenu: Item[] = [];
    const openSearch = (area: Area | "" = "") =>
      void search(run, area).catch(() => {
        if (!win.isDestroyed())
          void dialog.showMessageBox(win, { type: "error", message: t.failed });
      });
    if (failed) submenu.push({ label: t.failed, enabled: false });
    for (const area of areas) {
      const matches = entries.filter((e) => e.areas.includes(area));
      if (matches.length)
        submenu.push({
          label: labels[area],
          submenu:
            matches.length > 20
              ? [
                  {
                    label: t.showAll + " (" + matches.length + ")",
                    click: () => openSearch(area),
                  },
                ]
              : matches.map((e) => ({
                  label: [
                    e.code,
                    e.title,
                    e.id.startsWith("base:") ? t.base : t.personal,
                  ]
                    .join(" · ")
                    .replaceAll("&", "&&"),
                  click: () =>
                    void show(e, run).catch(() => {
                      if (!win.isDestroyed())
                        void dialog.showMessageBox(win, {
                          type: "error",
                          message: t.failed,
                        });
                    }),
                })),
        });
    }
    if (!failed && personal)
      submenu.unshift(
        { label: t.add, click: () => run(write) },
        { type: "separator" },
      );
    if (!failed)
      submenu.unshift({
        label: t.search,
        click: () => openSearch(),
      });
    if (personal && !failed && !cardsFailed)
      submenu.unshift(
        enabled
          ? { label: editor.add, click: () => run(() => writeCard()) }
          : { label: editor.setup, click: () => run(activateMaterials) },
      );
    if (cardsFailed)
      submenu.push({ label: material.menu + " · " + t.failed, enabled: false });
    if (cards.length) {
      const items = (start: number) =>
        cards.slice(start, start + 20).map(({ name, id, revision }, i) => ({
          label: start + i + 1 + " · " + name.replaceAll("&", "&&"),
          click: () =>
            run(async () => {
              const detail = await request<MaterialDetail | undefined>({
                kind: "materialDetail",
                id,
                revision,
              });
              if (!detail) throw Error("MATERIAL_MISSING");
              if (await showMaterial(win, detail, english))
                await writeCard({ id, detail });
            }),
        }));
      submenu.unshift({
        label: material.menu,
        submenu:
          cards.length <= 20
            ? items(0)
            : Array.from({ length: Math.ceil(cards.length / 20) }, (_, i) => ({
                label: 20 * i + 1 + "–" + Math.min(cards.length, 20 * i + 20),
                submenu: items(20 * i),
              })),
      });
    }
    submenu.push({ type: "separator" });
    if (!failed)
      submenu.push(
        personal
          ? { label: t.ready, enabled: false }
          : { label: t.setup, click: () => run(create) },
      );
    submenu.push({
      label: t.reload,
      click: () => void reload().then(refresh),
    });
    return { label: t.menu, submenu };
  }
  return { reload, template };
}
