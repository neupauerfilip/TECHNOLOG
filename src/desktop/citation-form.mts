import { BrowserWindow } from "electron";
import type { Area, Citation } from "../core/library.mts";
import type { csSources } from "../i18n/library.mts";

/** Izolovaný formulář. Přijímá překlady a pouze upravitelná pole citace. */
function render(
  t: typeof csSources,
  labels: Record<Area, string>,
  lang: string,
  initial: Citation | null,
) {
  document.documentElement.lang = lang;
  document.title = initial ? t.editTitle : t.add;
  const policy = document.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content =
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  document.head.append(policy);
  const style = document.createElement("style");
  style.textContent = `
 :root{color-scheme:light dark;font:14px "Segoe UI",sans-serif;background:light-dark(#f4f6f8,#1c2025);color:light-dark(#17202b,#f3f5f7)}
 body{margin:0;padding:20px 24px}form,fieldset,label{display:grid;gap:7px;min-width:0}form,fieldset{gap:13px}
 h1{font-size:19px;margin:0}label{font-weight:600}fieldset{border:0;padding:0;margin:0;grid-template-columns:2fr 1fr}
 input,select,button{box-sizing:border-box;font:inherit;font-weight:400;border:1px solid #78818d;border-radius:4px;padding:8px;min-width:0}
 :focus-visible{outline:2px solid #f88830;outline-offset:1px}button{padding:9px 16px;cursor:pointer}
 button[type=submit]{background:#ff8b36;color:#16191d;border-color:transparent;font-weight:600}
 footer{display:flex;justify-content:flex-end;gap:10px}p,h2{font-size:13px;margin:0;line-height:1.45}p{opacity:.85}
 h2{border-top:1px solid #80889266;padding-top:12px}output{color:light-dark(#9e2416,#ffb096)}output:empty{display:none}`;
  document.head.append(style);
  const form = document.createElement("form");
  form.autocomplete = "off";
  function heading(tag: string, value: string) {
    const el = document.createElement(tag);
    el.textContent = value;
    form.append(el);
  }
  heading("h1", document.title);
  function field(key: keyof Citation, max: number, parent: HTMLElement = form) {
    const label = document.createElement("label");
    label.textContent = t[key];
    const input = document.createElement("input");
    input.name = key;
    input.value = initial?.[key] ?? "";
    input.maxLength = max;
    if (key === "code" || key === "title") {
      input.required = true;
      input.pattern = ".*\\S.*";
    }
    label.append(input);
    parent.append(label);
    return input;
  }
  const code = field("code", 80);
  field("title", 240);
  const category = document.createElement("label");
  category.textContent = initial ? t.primary : t.area;
  const area = document.createElement("select");
  area.name = "area";
  area.required = true;
  area.add(new Option(t.choose, ""));
  for (const key of (Object.keys(labels) as Area[]).sort())
    area.add(new Option(labels[key], key));
  if (initial) area.value = initial.area;
  category.append(area);
  form.append(category);
  heading("h2", t.optional);
  const pair = document.createElement("fieldset");
  form.append(pair);
  field("edition", 100, pair);
  const year = field("year", 4, pair);
  year.inputMode = "numeric";
  year.pattern = "[1-9][0-9]{0,3}";
  field("publisher", 160);
  const url = field("url", 2048);
  url.type = "url";
  url.pattern = "[Hh][Tt][Tt][Pp][Ss]://.+";
  heading("p", initial ? t.editHint : t.hint);
  const status = document.createElement("output");
  status.setAttribute("role", "alert");
  form.append(status);
  const footer = document.createElement("footer");
  const cancel = document.createElement("button"),
    save = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = t.cancel;
  save.type = "submit";
  save.textContent = initial ? t.saveRevision : t.save;
  footer.append(cancel, save);
  form.append(footer);
  document.body.append(form);
  code.focus();
}

/** Po neúspěšném zápisu zachová všechny vyplněné hodnoty. */
function waitForInput(error: string, copyLabel: string) {
  const form = document.querySelector("form")!;
  const cancel = form.querySelector<HTMLButtonElement>("button[type=button]")!;
  const save = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  form.querySelector("output")!.textContent = error;
  if (copyLabel) save.textContent = copyLabel;
  save.disabled = false;
  cancel.disabled = false;
  return new Promise((resolve) => {
    const stop = () => resolve(null);
    cancel.onclick = stop;
    document.onkeydown = (e) => {
      if (e.key === "Escape") stop();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      document.onkeydown = null;
      cancel.disabled = true;
      save.disabled = true;
      resolve(Object.fromEntries(new FormData(form)));
    };
  });
}

/** Uzavření okna nebo Escape zruší zadání. Zápis provádí výhradně databázový proces. */
export async function collectCitation(
  parent: BrowserWindow,
  t: typeof csSources,
  labels: Record<Area, string>,
  english: boolean,
  save: (input: Citation) => Promise<unknown>,
  edit?: { initial: Citation; submit: (input: Citation) => Promise<unknown> },
) {
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 500,
    height: 720,
    minWidth: 360,
    minHeight: 420,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  win.removeMenu();
  const page = win.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (e) => e.preventDefault());
  const closed = new Promise<null>((resolve) =>
    win.once("closed", () => resolve(null)),
  );
  try {
    await win.loadURL("about:blank");
    const args = [t, labels, english ? "en" : "cs", edit?.initial ?? null]
      .map((x) => JSON.stringify(x))
      .join(",");
    await page.executeJavaScript(`(${render.toString()})(${args})`);
    let error = "";
    let copy = false;
    while (!win.isDestroyed()) {
      const pending = page.executeJavaScript(
        `(${waitForInput.toString()})(${JSON.stringify(error)},${JSON.stringify(copy ? t.saveCopy : "")})`,
      );
      if (!error) win.show();
      const input: Citation | null = await Promise.race([pending, closed]);
      if (!input || win.isDestroyed()) return false;
      try {
        if (edit && !copy) await edit.submit(input);
        else await save(input);
        return true;
      } catch (cause) {
        if (
          edit &&
          !copy &&
          cause instanceof Error &&
          cause.message === "REFERENCE_CONFLICT"
        ) {
          copy = true;
          error = t.conflict;
        } else error = t.saveFailed;
      }
    }
    return false;
  } catch (error) {
    if (win.isDestroyed()) return false;
    throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
