import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import { csEditor } from "../src/i18n/material-editor.mts";
import { connectProjects } from "../src/desktop/project-client.mts";
import type {
  MaterialDetail,
  materialIndex,
} from "../src/storage/material.mts";
import { saveMaterial } from "../src/storage/material.mts";
import { csMaterial } from "../src/i18n/material.mts";
import { DatabaseSync } from "node:sqlite";
import { hasLibrary, saveReference } from "../src/storage/library.mts";
import { personalCitation, stepReference } from "../src/core/library.mts";
import { cs, csSources } from "../src/i18n/library.mts";
import { app, dialog, type MenuItem } from "electron";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { openEditor } from "../src/desktop/window.mts";
import { attachProjects } from "../src/desktop/project-menu.mts";
import { csProjects as t } from "../src/i18n/projects.mts";
import {
  executeProject,
  type ProjectList,
} from "../src/storage/project-commands.mts";

const folder = mkdtempSync(join(tmpdir(), "TECHNOLOG menu-"));
const database = join(folder, "projects.sqlite");
const backup = join(folder, "test.techbackup");
app.setPath("userData", folder);
app.disableHardwareAcceleration();

/** Vyvolá skutečné akce nabídky. Systémové výběry souborů a potvrzení odpovídají automaticky. */
async function verify() {
  const win = await openEditor(false);
  const page = win.webContents;
  const bytes = readFileSync("fixtures/v32-45.tech").toString("base64");
  await page.executeJavaScript(`(async()=>{
 window.confirm=()=>true;
 window.alert=m=>{throw Error(m)};
 if(guided)document.getElementById("mode").click();
 await load(new File([Uint8Array.from(atob("${bytes}"),c=>c.charCodeAt(0))],"test.tech"));
 opts.title="Páka";
 go(0);
 })()`);
  const prompts: string[] = [];
  const details: string[] = [];
  const answers: number[] = [];
  const actions: string[][] = [];
  Object.assign(dialog, {
    showMessageBox: async (
      _win: unknown,
      options: { message: string; detail?: string; buttons?: string[] },
    ) => {
      prompts.push(options.message);
      actions.push(options.buttons ?? []);
      details.push(options.detail ?? "");
      return { response: answers.shift() ?? 0 };
    },
    showSaveDialog: async () => ({ filePath: backup }),
    showOpenDialog: async () => ({ filePaths: [backup] }),
  });
  const ui = await attachProjects(win, folder);
  const list = () => executeProject(database, { kind: "list" }) as ProjectList;
  const until = async (test: () => boolean) => {
    for (let i = 0; i < 300; i++) {
      if (!ui.busy && test()) return;
      await wait(50);
    }
    throw Error("MENU_TIMEOUT " + win.getTitle());
  };
  const click = async (...labels: string[]) => {
    await until(() => true);
    let entry: MenuItem | undefined = ui.menu.items[0];
    for (const label of labels) {
      const items: MenuItem[] = entry?.submenu?.items ?? [];
      entry = items.find((item: MenuItem) => item.label === label);
      assert.ok(
        entry?.enabled,
        label + " " + items.map((i) => i.label).join("|"),
      );
    }
    assert.ok(entry);
    console.log("PROJECT MENU", labels.join("/"));
    entry.click(entry, win, {});
    await until(() => true);
    assert.ok(!prompts.includes(t.failed));
  };
  const sourceMenu = () =>
    ui.menu.items.find((i) => i.label === csSources.menu)!.submenu!.items;
  const openSource = (area: keyof typeof cs, code: string) => {
    const entry = sourceMenu()
      .find((i) => i.label === cs[area])
      ?.submenu?.items.find((i) => i.label.startsWith(code));
    assert.ok(entry?.enabled);
    entry.click(entry, win, {});
  };
  const reload = async () => {
    const old = ui.menu;
    const item = sourceMenu().find((i) => i.label === csSources.reload)!;
    item.click(item, win, {});
    await until(() => ui.menu !== old);
  };
  assert.ok(!sourceMenu().some((item) => item.label === csSources.add));
  const original = readFileSync(database);
  openSource("14", "occt-wasm");
  await until(() => details.length === 1);
  assert.match(details[0]!, /OcctKernel.getVolume/);
  assert.ok(!actions[0]?.includes(csSources.edit));
  assert.deepEqual(readFileSync(database), original);
  const setup = async (answer: number) => {
    const button = sourceMenu().find((item) => item.label === csSources.setup);
    assert.ok(button?.enabled);
    answers.push(answer);
    button.click(button, win, {});
    await until(() => answers.length === 0);
  };
  await setup(1);
  assert.deepEqual(readFileSync(database), original);
  assert.equal(prompts.at(-1), csSources.setup);
  await setup(0);
  assert.equal(prompts.at(-1), csSources.ready);
  const safety = details.at(-1)?.split("\n")[1];
  assert.ok(safety && existsSync(safety));
  assert.ok(!sourceMenu().some((item) => item.label === csSources.setup));
  assert.ok(
    sourceMenu().some(
      (item) => item.label === csSources.ready && !item.enabled,
    ),
  );
  console.log("LIBRARY MENU SETUP OK · cancel, create, backup, repeat guard");
  const formWindow = async (edit = false) => {
    if (edit) {
      answers.push(actions.at(-1)!.indexOf(csSources.edit));
      openSource("04", "MOJE-1");
    } else {
      const button = sourceMenu().find((item) => item.label === csSources.add);
      assert.ok(button?.enabled);
      button.click(button, win, {});
    }
    for (let i = 0; i < 200; i++) {
      const child = win.getChildWindows()[0];
      if (
        child &&
        !child.isDestroyed() &&
        child.webContents.getURL() === "about:blank" &&
        (await child.webContents.executeJavaScript(
          "!!document.querySelector('form')?.onsubmit",
        ))
      )
        return child;
      await wait(50);
    }
    throw Error("CITATION_FORM_TIMEOUT");
  };
  const draft = await formWindow();
  assert.equal(
    await draft.webContents.executeJavaScript("typeof require"),
    "undefined",
  );
  await draft.webContents.executeJavaScript(
    "document.querySelector('[name=code]').value='CANCEL';setTimeout(()=>document.querySelector('button[type=button]').click(),10);void 0",
  );
  await until(() => draft.isDestroyed());
  assert.deepEqual(
    executeProject(database, { kind: "references", query: "CANCEL" }),
    [],
  );
  const form = await formWindow();
  const result = await form.webContents.executeJavaScript(`(()=>{
    const f=document.forms[0],fields=f.elements;
    const checks=[fields.area.options.length,f.checkValidity()];
    fields.code.value='MOJE-1';fields.title.value='   ';fields.area.value='04';
    checks.push(f.checkValidity());
    fields.title.value='Vlastní příručka';fields.year.value='2026';fields.publisher.value='Dílna';fields.edition.value='2';
    fields.url.value='http://example.org';checks.push(f.checkValidity());
    fields.url.value='https://example.org';checks.push(f.checkValidity());
    return checks
  })()`);
  assert.deepEqual(result, [17, false, false, false, true]);
  await form.webContents.executeJavaScript(
    "setTimeout(()=>document.forms[0].requestSubmit(),10);void 0",
  );
  await until(() => form.isDestroyed());
  const count = details.length;
  openSource("04", "MOJE-1");
  await until(() => details.length > count);
  assert.match(details.at(-1)!, /Dílna · 2026/);
  assert.ok(details.at(-1)?.includes(csSources.unknown));
  assert.ok(details.at(-1)?.includes(csSources.unprocessed));
  console.log("PERSONAL CITATION UI OK · cancel, validation, create, detail");
  const canceled = await formWindow(true);
  await canceled.webContents.executeJavaScript(
    "document.forms[0].elements.title.value='NEULOŽIT';setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})),10);void 0",
  );
  await until(() => canceled.isDestroyed());
  assert.deepEqual(
    executeProject(database, { kind: "references", query: "NEULOŽIT" }),
    [],
  );
  const firstEdit = await formWindow(true);
  assert.deepEqual(
    await firstEdit.webContents.executeJavaScript(
      "Object.fromEntries(new FormData(document.forms[0]))",
    ),
    {
      code: "MOJE-1",
      title: "Vlastní příručka",
      area: "04",
      year: "2026",
      edition: "2",
      publisher: "Dílna",
      url: "https://example.org",
    },
  );
  const submitTitle = (title: string) =>
    `document.forms[0].elements.title.value=${JSON.stringify(title)};setTimeout(()=>document.forms[0].requestSubmit(),10);void 0`;
  await firstEdit.webContents.executeJavaScript(
    submitTitle("Změněná příručka"),
  );
  await until(() => firstEdit.isDestroyed());
  const historyStart = prompts.length;
  answers.push(1, 1, 0);
  openSource("04", "MOJE-1");
  await until(() => prompts.length === historyStart + 3);
  assert.deepEqual(prompts.slice(historyStart), [
    "MOJE-1 · Změněná příručka",
    "MOJE-1 · Vlastní příručka",
    "MOJE-1 · Změněná příručka",
  ]);
  assert.ok(!actions.at(-2)?.includes(csSources.edit));
  const stale = await formWindow(true);
  const current = executeProject(database, {
    kind: "references",
    query: "MOJE-1",
  }) as { id: string; revision: number }[];
  const concurrent = {
    code: "MOJE-1",
    title: "Jiný zápis",
    area: "04" as const,
    year: "",
    edition: "",
    publisher: "",
    url: "",
  };
  executeProject(database, {
    kind: "editCitation",
    id: current[0]!.id,
    revision: 2,
    input: concurrent,
  });
  await stale.webContents.executeJavaScript(submitTitle("Rozepsaná změna"));
  for (let i = 0; i < 100; i++) {
    if (
      await stale.webContents.executeJavaScript(
        "!!document.querySelector('output').textContent",
      )
    )
      break;
    await wait(50);
  }
  assert.deepEqual(
    await stale.webContents.executeJavaScript(
      "[document.forms[0].elements.title.value,document.querySelector('output').textContent,document.querySelector('button[type=submit]').textContent]",
    ),
    ["Rozepsaná změna", csSources.conflict, csSources.saveCopy],
  );
  await stale.webContents.executeJavaScript(
    "setTimeout(()=>document.forms[0].requestSubmit(),10);void 0",
  );
  await until(() => stale.isDestroyed());
  const after = executeProject(database, {
    kind: "references",
    query: "MOJE-1",
  }) as { id: string; revision: number; title: string }[];
  assert.equal(after.length, 2);
  assert.equal(
    after.find((row) => row.id === current[0]!.id)?.title,
    "Jiný zápis",
  );
  assert.equal(
    after.find((row) => row.revision === 1)?.title,
    "Rozepsaná změna",
  );
  console.log(
    "CITATION REVISION UI OK · prefill, history, concurrent edit, save copy",
  );
  const openSearch = async (
    button = sourceMenu().find((item) => item.label === csSources.search),
  ) => {
    assert.ok(button?.enabled);
    button.click(button, win, {});
    for (let i = 0; i < 200; i++) {
      const child = win.getChildWindows()[0];
      if (
        child &&
        !child.isDestroyed() &&
        child.webContents.getURL() === "about:blank" &&
        (await child.webContents.executeJavaScript(
          "!!document.querySelector('input[type=search]')?.oninput",
        ))
      )
        return child;
      await wait(50);
    }
    throw Error("REFERENCE_SEARCH_TIMEOUT");
  };
  const search = await openSearch();
  const results = await search.webContents.executeJavaScript(`(()=>{
    const input=document.querySelector('input'),area=document.querySelector('select');
    function filter(value,category=""){
      input.value=value;input.dispatchEvent(new Event('input'));
      area.value=category;area.dispatchEvent(new Event('change'));
      return [...document.querySelectorAll("main strong")].map(el=>el.textContent).sort();
    }
    const checks=[typeof require,area.options.length,filter('moje-1'),filter('JINÝ ZÁPIS'),filter(' jiny zapis ','04'),filter('zmena','14'),document.querySelector('main p')?.textContent,filter('occtkernel.getvolume','14').length,filter('příručka').length];
    document.querySelector("header button").click();
    checks.push(input.value,area.value,document.querySelectorAll('main button').length);
    filter('jiny zapis','04');
    return checks;
  })()`);
  const chosen = "MOJE-1 · Jiný zápis";
  assert.deepEqual(results, [
    "undefined",
    17,
    [chosen, "MOJE-1 · Rozepsaná změna"],
    [chosen],
    [chosen],
    [],
    csSources.empty,
    1,
    0,
    "",
    "",
    3,
  ]);
  const start = prompts.length;
  answers.push(1, 1, 0);
  await search.webContents.executeJavaScript(
    "setTimeout(()=>document.querySelector('main button').click(),10);void 0",
  );
  await until(() => search.isDestroyed() && prompts.length === start + 3);
  assert.deepEqual(prompts.slice(start), [
    chosen,
    "MOJE-1 · Změněná příručka",
    "MOJE-1 · Vlastní příručka",
  ]);
  const canceledSearch = await openSearch();
  await canceledSearch.webContents.executeJavaScript(
    "setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})),10);void 0",
  );
  await until(() => canceledSearch.isDestroyed());
  assert.equal(prompts.length, start + 3);
  console.log(
    "REFERENCE SEARCH UI OK · Czech, categories, duplicates, reset, exact history, cancel",
  );
  prompts.length = 0;
  details.length = 0;
  const fixture = new DatabaseSync(database);
  try {
    assert.equal(hasLibrary(fixture), true);
    const record = {
      ...stepReference(),
      code: "TEST",
      areas: ["01", "14"] as ("01" | "14")[],
    };
    saveReference(fixture, "personal:menu", 0, { ...record, title: "První" });
    saveReference(fixture, "personal:menu", 1, { ...record, title: "Druhá" });
    await reload();
    answers.push(1, 1, 0);
    openSource("01", "TEST");
    await until(() => prompts.length === 3);
    assert.deepEqual(prompts.slice(0), [
      "TEST · Druhá",
      "TEST · První",
      "TEST · Druhá",
    ]);
    assert.ok(details[1]?.includes(csSources.revision + " · 1 / 2"));
    fixture.exec("UPDATE library_meta SET version=77");
    await reload();
    assert.ok(
      sourceMenu().some((i) => i.label === csSources.failed && !i.enabled),
    );
    assert.ok(!sourceMenu().some((i) => i.label === cs["01"]));
    await click(t.add);
    fixture.exec("UPDATE library_meta SET version=1");
    await reload();
    assert.ok(sourceMenu().some((i) => i.label === cs["01"]));
  } finally {
    fixture.close();
  }
  console.log(
    "REFERENCE MENU OK · v4, exact history, reload, independent project access",
  );
  assert.deepEqual(list()[0]?.versions, [1]);
  const edit = async (note: string) =>
    page.executeJavaScript(`(()=>{
 go(0);
 const field=document.querySelector('input[onchange="opts.note=this.value"]');
 field.value=${JSON.stringify(note)};
 field.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
  await edit("Automatická kopie");
  await until(() => !!list()[0]?.drafts.length);
  await click(t.save);
  assert.deepEqual(list()[0]?.versions, [2, 1]);
  await click("Páka", t.version + " 1");
  assert.equal(await page.executeJavaScript('opts.note||""'), "");
  await edit("Jiná práce");
  await click(t.save);
  assert.ok(prompts.includes(t.conflict));
  const copy = "Páka · " + t.label;
  await click(copy, t.version + " 1");
  assert.equal(await page.executeJavaScript("opts.note"), "Jiná práce");
  assert.equal(list().find((p) => p.project === "Páka")?.drafts.length, 1);
  await click("Páka", t.draft + " 1 · 1");
  assert.equal(await page.executeJavaScript("opts.note"), "Automatická kopie");
  await click(t.backup);
  assert.ok(existsSync(backup));
  await click(t.restore);
  assert.ok(prompts.includes(t.preview));
  assert.equal(list().length, 4);
  await click("Páka (2)", t.version + " 2");
  assert.equal(await page.executeJavaScript("opts.note"), "Automatická kopie");
  assert.equal(await page.executeJavaScript("typeof require"), "undefined");
  console.log("PROJECT UI AUTOSAVE CONFLICT BACKUP OK");
  const bulk = new DatabaseSync(database);
  try {
    bulk.exec("BEGIN IMMEDIATE");
    const insert = bulk.prepare(
      "INSERT INTO library_sources(id,revision,data) VALUES(?,1,?)",
    );
    for (let i = 0; i < 5000; i++) {
      const code = "LOAD-" + String(i).padStart(4, "0");
      const record = personalCitation({
        code,
        title: "Zkušební zdroj " + i,
        area: "16",
        publisher: "Škola",
        year: "2020",
        edition: "1",
        url: "",
      });
      insert.run("personal:" + code, JSON.stringify(record));
    }
    bulk.exec("COMMIT");
  } finally {
    bulk.close();
  }
  const started = performance.now();
  await reload();
  const menuMs = performance.now() - started;
  const big = sourceMenu().find((i) => i.label === cs["16"])!.submenu!.items;
  assert.equal(big.length, 1);
  const opened = performance.now();
  const bigWin = await openSearch(big[0]);
  const searchMs = performance.now() - opened;
  const state = await bigWin.webContents.executeJavaScript(`(()=>{
    const q=document.querySelector("input"), list=document.querySelector("main");
    const t=performance.now();
    q.value="zkusebni";
    q.dispatchEvent(new Event('input'));
    void list.scrollHeight;
    const elapsed=performance.now()-t;
    q.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
    return [document.querySelector("select").value,list.childElementCount,document.querySelector("nav output").textContent,elapsed];
  })()`);
  assert.deepEqual(state.slice(0, 3), ["16", 50, "100 / 100"]);
  const n = prompts.length;
  await bigWin.webContents.executeJavaScript(
    "setTimeout(()=>document.querySelector('main button:last-child').click(),10);void 0",
  );
  await until(() => bigWin.isDestroyed() && prompts.length > n);
  assert.equal(prompts.at(-1), "LOAD-4999 · Zkušební zdroj 4999");
  console.log(
    "REFERENCE LARGE OK · 5000 · menu/search/filter ms",
    Math.round(menuMs),
    Math.round(searchMs),
    state[3],
  );
  await until(() => true);
  function trigger(item: MenuItem | undefined) {
    assert.ok(item?.enabled);
    item.click(item, win, {});
  }
  trigger(sourceMenu().find((item) => item.label === csEditor.setup));
  await until(() => sourceMenu().some((item) => item.label === csEditor.add));
  assert.equal(prompts.at(-1), csEditor.ready);
  assert.ok(existsSync(details.at(-1)!.split("\n").at(-1)!));
  const store = new DatabaseSync(database);
  try {
    saveMaterial(store, "personal:sheet", 0, {
      name: "TEST <b>01</b>",
      designations: [],
      records: [
        {
          property: "Rm",
          unit: "MPa",
          scope: {},
          value: { kind: "typical", amount: 1 },
          source: { id: "personal:menu", revision: 1, location: "TEST" },
        },
        {
          property: "Z",
          unit: "%",
          scope: {},
          value: { kind: "experimental", amount: 0 },
          source: null,
        },
      ],
    });
  } finally {
    store.close();
  }
  await reload();
  const childWith = async (selector: string, parent = win) => {
    for (let i = 0; i < 200; i++) {
      const child = parent.getChildWindows()[0];
      if (
        child &&
        !child.isDestroyed() &&
        (await child.webContents.executeJavaScript(
          "!!document.querySelector(" + JSON.stringify(selector) + ")",
        ))
      )
        return child;
      await wait(50);
    }
    throw Error("MATERIAL_WINDOW_TIMEOUT " + selector);
  };
  const openCatalog = async (term: string, history = false) => {
    trigger(sourceMenu().find((item) => item.label === csMaterial.menu));
    const catalog = await childWith("article button");
    const count = await catalog.webContents.executeJavaScript(`(()=>{
     const q=document.querySelector("input");
     q.value=${JSON.stringify(term)};
     q.dispatchEvent(new Event("input"));
     const matches=document.querySelectorAll("article");
     if(matches.length===1)matches[0].querySelector("button:${history ? "last" : "first"}-child").click();
     return matches.length
    })()`);
    assert.equal(count, 1);
    return catalog;
  };
  const catalog = await openCatalog("01</b>");
  const child = await childWith("aside strong", catalog);
  const values = await child.webContents.executeJavaScript(`(()=>{
     const result=[typeof require,document.querySelector('h1').textContent,document.querySelector('aside').innerText];
     document.querySelectorAll('section button')[1].click();
     result.push(document.querySelector('aside').innerText);
     setTimeout(()=>document.querySelector('footer button').click(),10);
     return result})()`);
  assert.equal(values[0], "undefined");
  assert.equal(values[1], "TEST <b>01</b>");
  assert.match(values[2], /První/);
  assert.match(values[3], /0 %/);
  await untilClosed(child);
  catalog.close();
  await until(() => catalog.isDestroyed());
  console.log("MATERIAL UI OK · exact source, text, zero, sandbox");
  trigger(sourceMenu().find((item) => item.label === csEditor.add));
  const create = await childWith("form");
  await create.webContents.executeJavaScript(`(()=>{
    document.querySelector("[name=name]").value="TEST NEW";
    document.querySelector("aside>button").click();
    document.querySelector("[name=amount]").value="12,5";
    setTimeout(()=>document.querySelector("form").requestSubmit(),20)
  })()`);
  await until(() => create.isDestroyed());
  const editableCatalog = await openCatalog("test new");
  const view = await childWith("aside strong", editableCatalog);
  await view.webContents.executeJavaScript(
    "setTimeout(()=>document.querySelector('footer button:last-child').click(),10);void 0",
  );
  await untilClosed(view);
  async function untilClosed(child: typeof win) {
    for (let i = 0; i < 200 && !child.isDestroyed(); i++) await wait(30);
    assert.ok(child.isDestroyed());
  }
  await untilClosed(editableCatalog);
  const editWin = await childWith("form");
  assert.equal(
    await editWin.webContents.executeJavaScript(
      "document.querySelector('[name=amount]').value",
    ),
    "12.5",
  );
  await editWin.webContents.executeJavaScript(
    "document.querySelector('[name=amount]').value='14';setTimeout(()=>document.querySelector('form').requestSubmit(),10);void 0",
  );
  await until(() => editWin.isDestroyed());
  const fresh = connectProjects(folder);
  try {
    const selection = {
      id: "personal:sheet",
      revision: 1,
      query: {},
      properties: ["Rm" as const],
    };
    const snapshot = decodeMaterialSnapshot(
      await fresh.request<string>({ kind: "materialSnapshot", selection }),
    );
    assert.equal(snapshot.citations[0]?.title, "První");
    assert.equal(snapshot.card.records.length, 1);
    assert.equal(snapshot.card.records[0]?.unit, "MPa");
    await assert.rejects(
      fresh.request({
        kind: "materialSnapshot",
        selection: { ...selection, properties: ["Z"] },
      }),
      /SNAPSHOT_UNREFERENCED/,
    );
    console.log(
      "MATERIAL SNAPSHOT WINDOWS OK · isolated reader, pinned citation, no implicit fallback",
    );
    const cards = await fresh.request<ReturnType<typeof materialIndex>>({
      kind: "materialIndex",
    });
    const created = cards.find((row) => row.name === "TEST NEW")!;
    assert.equal(created.revision, 2);
    for (const revision of [1, 2]) {
      const stored = await fresh.request<MaterialDetail>({
        kind: "materialDetail",
        id: created.id,
        revision,
      });
      assert.deepEqual(stored.card.records[0]?.value, {
        kind: "indicative",
        amount: revision === 1 ? 12.5 : 14,
      });
    }
  } finally {
    fresh.close();
  }
  console.log(
    "MATERIAL EDITOR WINDOWS OK · setup, archive, add, edit, independent process, history",
  );
  const revisions = await openCatalog("TEST NEW", true);
  for (let i = 0; i < 100; i++) {
    if (
      await revisions.webContents.executeJavaScript(
        "document.querySelector('form').hidden",
      )
    )
      break;
    await wait(50);
  }
  assert.equal(
    await revisions.webContents.executeJavaScript(
      "document.querySelectorAll('article').length",
    ),
    2,
  );
  await revisions.webContents.executeJavaScript(
    "document.querySelector('article:last-child button').click();void 0",
  );
  const previous = await childWith("aside strong", revisions);
  const old = await previous.webContents.executeJavaScript(
    "[document.querySelector('aside strong').textContent,document.querySelectorAll('footer button').length,typeof require]",
  );
  assert.deepEqual(old, ["12,5 MPa", 1, "undefined"]);
  previous.close();
  await untilClosed(previous);
  assert.ok(!revisions.isDestroyed());
  await revisions.webContents.executeJavaScript(
    "document.querySelector('section button').click();void 0",
  );
  for (let i = 0; i < 100; i++) {
    if (
      await revisions.webContents.executeJavaScript(
        "!document.querySelector('form').hidden",
      )
    )
      break;
    await wait(50);
  }
  assert.deepEqual(
    await revisions.webContents.executeJavaScript(
      "[document.querySelector('form').hidden,document.querySelector('input').value,document.querySelectorAll('article').length]",
    ),
    [false, "TEST NEW", 1],
  );
  revisions.close();
  await until(() => revisions.isDestroyed());
  assert.ok(!prompts.includes(t.failed));
  console.log(
    "MATERIAL BROWSER WINDOWS OK · filtered choice, exact historical value, read only",
  );
  win.destroy();
}
const timer = setTimeout(() => app.exit(2), 90000);
void verify()
  .then(() => {
    clearTimeout(timer);
    // Profil Chromium uvolní Windows až při ukončení procesu.
    app.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
