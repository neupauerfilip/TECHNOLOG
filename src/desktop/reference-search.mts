import { BrowserWindow } from "electron";
import { fold, type Area, type ReferenceResult } from "../core/library.mts";
import type { csSources } from "../i18n/library.mts";

/** Izolované okno vrací pouze index vybraného záznamu. Obsah citací se vykresluje jako text. */
function renderSearch(
  t: typeof csSources,
  labels: Record<Area, string>,
  lang: string,
  rows: ReferenceResult[],
  normalize: typeof fold,
) {
  document.documentElement.lang = lang;
  document.title = t.search;
  const policy = document.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content =
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  document.head.append(policy);
  const style = document.createElement("style");
  style.textContent = `
 :root{color-scheme:light dark;font:14px "Segoe UI",sans-serif;--line:light-dark(#ccd3db,#434b54);--panel:light-dark(white,#262c33);background:light-dark(#f4f6f8,#1c2025);color:light-dark(#17202b,#f3f5f7)}
 *{box-sizing:border-box}body{display:grid;grid-template-rows:auto auto 1fr auto;height:100vh;gap:14px;margin:0;padding:20px}
 header,footer{display:flex;align-items:center;justify-content:space-between;gap:8px}h1{font-size:19px;margin:0}
 section{display:grid;grid-template-columns:1.35fr 1fr;gap:10px}input,select,button{font:inherit;color:inherit;background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:9px;min-width:0}button{cursor:pointer}
 :focus-visible{outline:2px solid #ff8b36;outline-offset:-2px}main{overflow:auto;min-height:0;border:1px solid var(--line);border-radius:5px;background:var(--panel)}
 main button{display:grid;grid-template-columns:1fr auto;gap:5px 12px;width:100%;text-align:left;padding:13px;border:0;border-bottom:1px solid var(--line);border-radius:0;overflow-wrap:anywhere}
 main button:hover{background:light-dark(#fff0df,#413126)}strong{grid-column:1}small{font-size:13px;opacity:.82;grid-column:1}span{grid-row:1;grid-column:2;font-size:12px}
 p{padding:10px}footer button{padding-inline:22px;border-color:#ed832a}
 @media(max-width:620px){section{grid-template-columns:1fr}body{padding:12px;gap:10px}main button{display:flex;flex-direction:column}}`;
  document.head.append(style);
  function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  const header = make("header"),
    reset = make("button", t.reset);
  header.append(make("h1", t.search), reset);
  const filters = make("section"),
    query = make("input"),
    area = make("select");
  query.type = "search";
  query.placeholder = t.searchHint;
  query.setAttribute("aria-label", t.searchHint);
  area.setAttribute("aria-label", t.area);
  area.add(new Option(t.allAreas, ""));
  for (const key of (Object.keys(labels) as Area[]).sort())
    area.add(new Option(labels[key], key));
  filters.append(query, area);
  const list = make("main"),
    footer = make("footer"),
    count = make("output"),
    close = make("button", t.close);
  footer.append(count, close);
  document.body.append(header, filters, list, footer);
  // Pořadí shodných názvů počítáme před filtrováním, aby se při psaní neměnilo.
  const groups = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const key = JSON.stringify([row.code, row.title]);
    const indices = groups.get(key) ?? [];
    indices.push(index);
    groups.set(key, indices);
  });
  const suffix = new Map<number, string>();
  for (const group of groups.values())
    if (group.length > 1)
      group.forEach((index, i) => suffix.set(index, " (" + (i + 1) + ")"));
  return new Promise<number | null>((resolve) => {
    function update() {
      const needle = normalize(query.value.trim());
      const items = document.createDocumentFragment();
      let total = 0;
      rows.forEach((row, index) => {
        if (area.value && !row.areas.includes(area.value as Area)) return;
        if (needle && !row.terms.some((term) => term.includes(needle))) return;
        total++;
        const button = make("button");
        const info = [
          row.publisher,
          row.year,
          row.edition && t.edition + " " + row.edition,
        ]
          .filter(Boolean)
          .join(" · ");
        button.append(
          make(
            "strong",
            row.code + " · " + row.title + (suffix.get(index) ?? ""),
          ),
          make(
            "span",
            (row.id.startsWith("base:") ? t.base : t.personal) +
              " · " +
              t.revision +
              " " +
              row.revision,
          ),
        );
        if (info) button.append(make("small", info));
        button.append(
          make("small", row.areas.map((key) => labels[key]).join(", ")),
        );
        button.onclick = () => resolve(index);
        items.append(button);
      });
      list.replaceChildren(total ? items : make("p", t.empty));
      list.scrollTop = 0;
      count.textContent = t.found + " · " + total + " / " + rows.length;
      reset.disabled = !area.value && !query.value;
    }
    query.oninput = area.onchange = update;
    reset.onclick = () => {
      query.value = area.value = "";
      update();
      query.focus();
    };
    close.onclick = () => resolve(null);
    document.onkeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        resolve(null);
      }
      if (e.key === "Enter" && e.target === query) {
        e.preventDefault();
        list.querySelector("button")?.click();
      }
    };
    update();
    query.focus();
  });
}

/** Výběr ze snímku aktuálních revizí bez přístupu k editoru nebo k databázi. */
export async function searchReferences(
  parent: BrowserWindow,
  t: typeof csSources,
  labels: Record<Area, string>,
  english: boolean,
  rows: ReferenceResult[],
) {
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 820,
    height: 610,
    minWidth: 370,
    minHeight: 380,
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
    const args = [t, labels, english ? "en" : "cs", rows]
      .map((x) => JSON.stringify(x))
      .join(",");
    const pending = page.executeJavaScript(
      `(${renderSearch.toString()})(${args},${fold.toString()})`,
    );
    win.show();
    const index: unknown = await Promise.race([pending, closed]);
    return typeof index === "number" && Number.isSafeInteger(index)
      ? rows[index]
      : undefined;
  } catch (error) {
    if (!win.isDestroyed()) throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
