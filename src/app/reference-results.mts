import type { fold, Area, ReferenceResult } from "../core/library.mts";
import type { csSources } from "../i18n/library.mts";

/** Izolované okno vrací pouze index vybraného záznamu. Obsah citací se vykresluje jako text. */
export function renderSearch(
  t: typeof csSources,
  labels: Record<Area, string>,
  lang: string,
  rows: ReferenceResult[],
  normalize: typeof fold,
  initialArea: Area | "" = "",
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
 nav{display:flex;align-items:center;gap:8px}nav[hidden]{display:none}nav button{padding:5px 12px;font-size:17px}button:disabled{opacity:.55;cursor:default}footer{flex-wrap:wrap}output{font-variant-numeric:tabular-nums}
 p{padding:10px}footer>button{padding-inline:12px;border-color:#ed832a}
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
  area.value = initialArea;
  filters.append(query, area);
  const list = make("main"),
    footer = make("footer"),
    count = make("output"),
    close = make("button", t.close);
  const pager = make("nav"),
    back = make("button", "←"),
    next = make("button", "→"),
    position = make("output");
  back.title = t.pageBack;
  next.title = t.pageNext;
  back.setAttribute("aria-label", t.pageBack);
  next.setAttribute("aria-label", t.pageNext);
  pager.append(back, position, next);
  footer.append(count, pager, close);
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
    const pageSize = 50;
    let offset = 0;
    const matches: number[] = [];
    function update() {
      const needle = normalize(query.value.trim());
      const category = area.value as Area | "";
      matches.length = 0;
      rows.forEach((row, index) => {
        if (category && !row.areas.includes(category)) return;
        if (!needle || row.terms.some((term) => term.includes(needle)))
          matches.push(index);
      });
      offset = 0;
      draw();
    }
    function draw() {
      const items = document.createDocumentFragment();
      const total = matches.length;
      const end = Math.min(total, offset + pageSize);
      for (let i = offset; i < end; i++) {
        const index = matches[i]!;
        const row = rows[index]!;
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
      }
      pager.hidden = total <= pageSize;
      back.disabled = offset === 0;
      next.disabled = end === total;
      position.textContent =
        offset / pageSize + 1 + " / " + Math.ceil(total / pageSize);
      list.replaceChildren(total ? items : make("p", t.empty));
      list.scrollTop = 0;
      count.textContent = t.found + " · " + total + " / " + rows.length;
      reset.disabled = !area.value && !query.value;
    }
    function focusResult(index: number) {
      if (index < 0) {
        query.focus();
        return;
      }
      if (index >= matches.length) return;
      const start = Math.floor(index / pageSize) * pageSize;
      if (start !== offset) {
        offset = start;
        draw();
      }
      const button = list.children[index - offset] as HTMLButtonElement;
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "nearest" });
    }
    back.onclick = () => focusResult(offset - pageSize);
    next.onclick = () => focusResult(offset + pageSize);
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
      const target = e.target;
      const inList =
        target instanceof HTMLButtonElement && list.contains(target);
      if (
        (target === query || inList) &&
        matches.length &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const index = inList
          ? offset + Array.from(list.children).indexOf(target)
          : offset - 1;
        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            focusResult(index + 1);
            return;
          case "ArrowUp":
            if (inList) {
              e.preventDefault();
              focusResult(index - 1);
            }
            return;
          case "PageDown":
            e.preventDefault();
            if (!next.disabled) focusResult(offset + pageSize);
            return;
          case "PageUp":
            e.preventDefault();
            if (!back.disabled) focusResult(offset - pageSize);
            return;
          case "Home":
            if (inList) {
              e.preventDefault();
              focusResult(0);
            }
            return;
          case "End":
            if (inList) {
              e.preventDefault();
              focusResult(matches.length - 1);
            }
            return;
        }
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
