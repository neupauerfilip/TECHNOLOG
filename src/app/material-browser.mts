import type { MaterialSummary } from "../storage/material.mts";
import type { csMaterial } from "../i18n/material.mts";
import type { csSources } from "../i18n/library.mts";
import type { csBrowser } from "../i18n/material-browser.mts";
import type { fold } from "../core/library.mts";

export type BrowserAction =
  | { kind: "open" | "history"; index: number }
  | { kind: "back" | "close" | "add" };

/** Jedno izolované okno. Index výběru odkazuje na původní snímek i po filtrování. */
export function renderCatalog(
  rows: MaterialSummary[],
  t: typeof csMaterial,
  s: typeof csSources,
  b: typeof csBrowser,
  addLabel: string,
  lang: string,
  normalize: typeof fold,
) {
  document.documentElement.lang = lang;
  document.title = b.title;
  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text = "",
    cls = "",
  ) {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = cls;
    return node;
  }
  const policy = el("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content =
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  document.head.append(policy);
  const style = el(
    "style",
    `
 :root{color-scheme:light dark;--bg:light-dark(#eef1f4,#191d21);--panel:light-dark(white,#22272d);--line:light-dark(#ccd3db,#414951);--muted:light-dark(#46505d,#b8c2ce);--accent:light-dark(#a34000,#ff913b);color:light-dark(#17222c,#f3f5f7);background:var(--bg);font:14px/1.45 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
 *{box-sizing:border-box;min-width:0}body{margin:0;height:100dvh;display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto;gap:16px;padding:0 24px 16px}
 header,footer,section,nav{display:flex;align-items:center;gap:12px}header{padding:14px 24px;background:var(--panel);margin-inline:-24px;border-bottom:1px solid var(--line)}header b{letter-spacing:1.6px}header b:before{content:"";display:inline-block;width:10px;height:12px;margin-right:10px;background:var(--accent);transform:skew(-15deg)}
 header span{color:var(--muted);border-left:1px solid var(--line);padding-left:12px}h1{font-size:22px;margin:0;overflow-wrap:anywhere}section button{margin-left:auto;background:#ff8b36;color:#15191c;border-color:#ff8b36;font-weight:600;flex-shrink:0}
 form{display:grid;grid-template-columns:1.5fr 1fr 1.2fr auto;gap:10px}
 input,select,button{padding:9px 12px;font:inherit;color:inherit;background:var(--panel);border:1px solid var(--line);border-radius:4px}button{cursor:pointer}button:disabled{opacity:.55;cursor:default}button:enabled:hover{border-color:var(--accent)}:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
 main{overflow:auto;border:1px solid var(--line);background:var(--panel);border-radius:5px}main p{padding:16px}
 article{display:flex;align-items:center;border-bottom:1px solid var(--line)}article>button:first-child{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;flex:1;gap:4px 12px;text-align:left;border:none;padding:14px 16px;overflow-wrap:anywhere}
 article>button:first-child:hover,article>button:first-child:focus{background:light-dark(#fff0e2,#3a3028);box-shadow:inset 3px 0 var(--accent)}
 article small{grid-column:1;color:var(--muted);font-size:13px}article span{grid-row:1/3;grid-column:2;color:var(--muted);font-size:13px}article>button+button{margin:0 14px;padding:6px 12px}footer{justify-content:space-between;flex-wrap:wrap}nav button{padding:6px 12px}output{color:var(--muted)}[hidden]{display:none!important}
 @media(max-width:720px){body{padding:0 12px 12px;gap:10px}header{padding:12px;margin-inline:-12px;font-size:12px}h1{font-size:17px}form{grid-template-columns:1fr 1fr;gap:6px}section button,input,select,button{font-size:13px;padding:8px}article>button:first-child{display:flex;flex-direction:column;align-items:stretch;padding:10px}article>button+button{margin:0 8px}footer,nav{gap:6px}footer{font-size:12px}}
 `,
  );
  document.head.append(style);
  const header = el("header"),
    section = el("section"),
    title = el("h1", b.title),
    action = el("button", "+ " + addLabel);
  header.append(el("b", "TECHNOLOG"), el("span", t.library));
  section.append(title, action);
  const form = el("form"),
    q = el("input"),
    system = el("select"),
    property = el("select"),
    reset = el("button", s.reset);
  q.type = "search";
  q.placeholder = b.search;
  q.setAttribute("aria-label", b.search);
  system.setAttribute("aria-label", b.systems);
  property.setAttribute("aria-label", b.filter);
  reset.type = "button";
  form.append(q, system, property, reset);
  form.onsubmit = (ev) => ev.preventDefault();
  const main = el("main"),
    footer = el("footer"),
    count = el("output"),
    nav = el("nav"),
    prev = el("button", "←"),
    next = el("button", "→"),
    page = el("output"),
    close = el("button", s.close);
  prev.setAttribute("aria-label", s.pageBack);
  next.setAttribute("aria-label", s.pageNext);
  nav.append(prev, page, next);
  footer.append(count, nav, close);
  document.body.append(header, section, form, main, footer);
  const clean = (str: string) => normalize(str).replace(/\s+/g, "");
  const systems = new Map<string, string>();
  const properties = new Set<MaterialSummary["properties"][number]>();
  const terms = rows.map((row) => {
    row.properties.forEach((p) => properties.add(p));
    return {
      name: clean(row.name),
      marks: row.designations.map((d) => {
        const key = clean(d.system);
        if (!systems.has(key)) systems.set(key, d.system);
        return { key, term: key + clean(d.code) };
      }),
    };
  });
  system.add(new Option(b.system, ""));
  property.add(new Option(b.property, ""));
  for (const [key, label] of [...systems].sort((a, c) =>
    a[1].localeCompare(c[1], lang),
  ))
    system.add(new Option(label, key));
  for (const key of [...properties].sort((a, c) =>
    t[a].localeCompare(t[c], lang),
  ))
    property.add(new Option(t[key], key));
  let matches: number[] = [],
    offset = 0,
    previous = 0,
    selected = 0,
    history: MaterialSummary[] | null = null;
  const size = 50;
  let resolve: ((a: BrowserAction) => void) | undefined;
  function send(a: BrowserAction) {
    if (!resolve) return;
    const done = resolve;
    resolve = undefined;
    done(a);
  }
  function update() {
    const term = clean(q.value);
    matches = [];
    terms.forEach((item, index) => {
      const row = rows[index]!;
      if (property.value && !row.properties.some((p) => p === property.value))
        return;
      const byName = item.name.includes(term);
      if (
        (!system.value && byName) ||
        item.marks.some(
          (m) =>
            (!system.value || m.key === system.value) &&
            (byName || m.term.includes(term)),
        )
      )
        matches.push(index);
    });
    offset = 0;
    draw();
  }
  function draw() {
    const total = history?.length ?? matches.length;
    const items = document.createDocumentFragment();
    for (let i = offset; i < Math.min(offset + size, total); i++) {
      const index = history ? i : matches[i]!;
      const row = (history ?? rows)[index]!;
      const line = el("article"),
        open = el("button");
      const marks =
        row.designations.map((d) => d.system + " " + d.code).join("  ·  ") ||
        b.noMark;
      open.append(
        el("b", row.name),
        el("small", marks),
        el("span", s.revision + " " + row.revision),
      );
      if (history)
        open.append(
          el(
            "small",
            (i ? b.older : b.current) +
              " · " +
              b.date +
              " " +
              row.created +
              " UTC",
          ),
        );
      open.onclick = () => send({ kind: "open", index });
      line.append(open);
      if (!history) {
        const button = el("button", b.history);
        button.onclick = () => {
          previous = offset;
          selected = i;
          send({ kind: "history", index });
        };
        line.append(button);
      }
      items.append(line);
    }
    main.replaceChildren(
      total ? items : el("p", rows.length ? b.empty : b.none),
    );
    main.scrollTop = 0;
    count.textContent = (history ? b.history : s.found) + " · " + total;
    reset.disabled = !system.value && !property.value && !q.value;
    nav.hidden = total <= size;
    prev.disabled = !offset;
    next.disabled = offset + size >= total;
    page.textContent = offset / size + 1 + " / " + Math.ceil(total / size);
  }
  function focus(index: number) {
    if (index < 0) {
      if (!history) q.focus();
      return;
    }
    if (index >= (history?.length ?? matches.length)) return;
    const start = Math.floor(index / size) * size;
    if (start !== offset) {
      offset = start;
      draw();
    }
    main.children[index - offset]?.querySelector("button")?.focus();
  }
  prev.onclick = () => focus(offset - size);
  next.onclick = () => focus(offset + size);
  q.oninput = system.onchange = property.onchange = update;
  reset.onclick = () => {
    system.value = property.value = q.value = "";
    update();
    q.focus();
  };
  action.onclick = () => send({ kind: history ? "back" : "add" });
  close.onclick = () => send({ kind: "close" });
  document.onkeydown = (ev) => {
    if (ev.key === "Escape") {
      send({ kind: history ? "back" : "close" });
      return;
    }
    const target = ev.target;
    const row =
      target instanceof HTMLButtonElement && main.contains(target)
        ? target.parentElement
        : null;
    if ((!row && target !== q) || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const i = row
      ? offset + Array.from(main.children).indexOf(row)
      : offset - 1;
    if (ev.key === "Enter" && !row) {
      ev.preventDefault();
      main.querySelector("button")?.click();
      return;
    }
    if (ev.key === "ArrowDown") focus(i + 1);
    else if (ev.key === "ArrowUp" && row) focus(i - 1);
    else if (ev.key === "PageDown") focus(offset + size);
    else if (ev.key === "PageUp") focus(Math.max(0, offset - size));
    else if (ev.key === "Home" && row) focus(0);
    else if (ev.key === "End" && row)
      focus((history?.length ?? matches.length) - 1);
    else return;
    ev.preventDefault();
  };
  update();
  q.focus();
  return (revisions?: MaterialSummary[] | null) =>
    new Promise<BrowserAction>((done) => {
      resolve = done;
      if (revisions === undefined) return;
      history = revisions;
      form.hidden = !!history;
      main.style.gridRow = history ? "3/5" : "4";
      title.textContent = history
        ? b.history + " · " + history[0]?.name
        : b.title;
      action.textContent = history ? b.back : "+ " + addLabel;
      offset = history ? 0 : previous;
      draw();
      focus(history ? 0 : selected);
    });
}
