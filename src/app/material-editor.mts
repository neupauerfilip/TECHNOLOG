import type {
  MaterialCard,
  MaterialRecord,
  materialUnits,
  Property,
} from "../core/material.mts";
import type { csEditor } from "../i18n/material-editor.mts";
import type { csMaterial } from "../i18n/material.mts";
import type { csSources } from "../i18n/library.mts";
export type CitationOption = {
  id: string;
  revision: number;
  code: string;
  title: string;
};

/** Editor běží v izolovaném dokumentu. Do hlavního procesu vrací jen vyplněnou kartu. */
export function renderEditor(
  initial: MaterialCard | null,
  refs: CitationOption[],
  units: typeof materialUnits,
  t: typeof csMaterial,
  s: typeof csSources,
  e: typeof csEditor,
  lang: string,
) {
  document.documentElement.lang = lang;
  document.title = initial ? e.edit : e.add;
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
 *{box-sizing:border-box;min-width:0}body{margin:0}header,footer,.line{display:flex;align-items:center;gap:12px}header,footer{padding:14px 24px;background:var(--panel);border-bottom:1px solid var(--line)}header b{letter-spacing:1.6px}header b:before{content:"";display:inline-block;width:10px;height:12px;margin-right:10px;background:var(--accent);transform:skew(-15deg)}
 header span{color:var(--muted);border-left:1px solid var(--line);padding-left:12px}main{max-width:1300px;padding:20px 24px;margin:auto}section,aside,article{background:var(--panel);border:1px solid var(--line);border-radius:5px;padding:18px}h2{font-size:16px;margin:0}h3{font-size:12px;letter-spacing:1px;color:var(--muted);text-transform:uppercase;margin:16px 0 10px;border-top:1px solid var(--line);padding-top:14px}
 .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.workspace{display:grid;grid-template-columns:29% 1fr;gap:16px;align-items:start;margin-top:16px}.line>*{flex:1}.line button{flex:none}.line{align-items:end}label,summary,small{display:block;color:var(--muted);font-size:13px}
 input,select,button{padding:9px 10px;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:4px}input,select{width:100%;margin-top:5px;color:light-dark(#17222c,#f3f5f7);font-size:14px}button,summary{cursor:pointer}button:hover,input:focus,select:focus{border-color:var(--accent)}button:focus-visible,input:focus,select:focus{outline:1px solid var(--accent)}
 aside{padding:0;overflow:hidden}aside h2{padding:15px}nav button{display:block;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;padding:13px 15px;overflow-wrap:anywhere}nav button[aria-pressed=true]{background:light-dark(#fff0e2,#3a3028);box-shadow:inset 3px 0 var(--accent);color:var(--accent)}aside>button{margin:14px;width:calc(100% - 28px)}.link{color:var(--accent);border:0;background:none;padding:7px 0}article>.line{align-items:center;margin-bottom:14px}summary{display:list-item;padding:12px 0}footer{border-top:1px solid var(--line);justify-content:flex-end;flex-wrap:wrap}output{color:light-dark(#a12f15,#ffb192);margin-right:auto;flex:1}button[type=submit]{background:#ff8b36;color:#15191c;border-color:#ff8b36;font-weight:600}button:disabled{opacity:.6}.check{display:flex;gap:6px;align-items:center;margin-top:6px}.check input{width:auto;margin:0;accent-color:#ff8b36}p{color:var(--muted)}[hidden]{display:none!important}
 @media(max-width:720px){main,header,footer,article,section{padding:12px}.workspace,.grid{grid-template-columns:1fr}.line{flex-wrap:wrap;gap:7px}.line label{min-width:92px}output:not(:empty){flex-basis:100%}header{font-size:12px}aside h2{padding:10px}nav button{padding:9px 12px}}
 `,
  );
  document.head.append(style);
  const header = el("header");
  header.append(el("b", "TECHNOLOG"), el("span", document.title));
  const form = el("form"),
    main = el("main"),
    top = el("section"),
    workspace = el("div", "", "workspace"),
    aside = el("aside"),
    nav = el("nav"),
    panels = el("div"),
    empty = el("p", e.noRows),
    footer = el("footer"),
    output = el("output");
  document.body.append(header, form);
  form.append(main, footer);
  main.append(top, workspace);
  workspace.append(aside, panels);
  panels.append(empty);
  let dirty = false;
  form.oninput = () => {
    dirty = true;
    output.textContent = "";
  };
  function button(
    parent: HTMLElement,
    label: string,
    action: () => void,
    cls = "",
  ) {
    const b = el("button", label, cls);
    b.type = "button";
    b.onclick = action;
    parent.append(b);
    return b;
  }
  function field(
    parent: HTMLElement,
    label: string,
    key: string,
    value: string | number = "",
  ) {
    const wrap = el("label", label),
      input = el("input");
    input.name = key;
    input.value = String(value);
    wrap.append(input);
    parent.append(wrap);
    return input;
  }
  function select(
    parent: HTMLElement,
    label: string,
    key: string,
    options: Record<string, string>,
    value: string,
  ) {
    const wrap = el("label", label),
      node = el("select");
    node.name = key;
    for (const [k, v] of Object.entries(options)) node.add(new Option(v, k));
    node.value = value;
    wrap.append(node);
    parent.append(wrap);
    return node;
  }
  function numeric(
    parent: HTMLElement,
    label: string,
    key: string,
    value?: number | null,
  ) {
    const input = field(parent, label, key, value ?? "");
    input.inputMode = "decimal";
    return input;
  }
  function fail(input: HTMLElement, msg = e.invalid): never {
    for (const [tab, item] of rows)
      if (item.panel.contains(input)) activate(tab);
    const details = input.closest("details");
    if (details) details.open = true;
    output.textContent = msg;
    input.focus();
    if (
      input instanceof HTMLInputElement ||
      input instanceof HTMLSelectElement
    ) {
      input.setCustomValidity(msg);
      input.reportValidity();
      input.setCustomValidity("");
    }
    throw new Error("INVALID");
  }
  function required(input: HTMLInputElement) {
    return input.value.trim() || fail(input);
  }
  function amount(input: HTMLInputElement) {
    const raw = input.value.trim().replace(",", ".");
    if (!raw) return null;
    const n = Number(raw);
    if (
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
      !Number.isFinite(n)
    )
      fail(input, e.error);
    return n;
  }
  const identity = el("div", "", "grid"),
    marks = el("div");
  top.append(identity);
  const name = field(identity, s.title, "name", initial?.name);
  identity.append(marks);
  const codes = new Map<
    HTMLElement,
    () => MaterialCard["designations"][number]
  >();
  function mark(system = "", code = "") {
    const row = el("div", "", "line");
    marks.append(row);
    const a = field(row, e.system, "system", system),
      b = field(row, s.code, "code", code);
    button(row, "×", () => {
      row.remove();
      codes.delete(row);
      dirty = true;
    }).setAttribute("aria-label", e.remove);
    codes.set(row, () => ({ system: required(a), code: required(b) }));
    return a;
  }
  initial?.designations.forEach((d) => mark(d.system, d.code));
  button(
    top,
    e.mark,
    () => {
      dirty = true;
      mark().focus();
    },
    "link",
  );
  const rows = new Map<
    HTMLButtonElement,
    { panel: HTMLElement; read: () => MaterialRecord }
  >();
  function activate(b: HTMLButtonElement) {
    for (const [tab, r] of rows) {
      tab.setAttribute("aria-pressed", String(tab === b));
      r.panel.hidden = tab !== b;
    }
  }
  function add(row?: MaterialRecord) {
    empty.hidden = true;
    const panel = el("article"),
      title = el("div", "", "line"),
      grid = el("div", "", "grid"),
      heading = el("h2");
    panels.append(panel);
    panel.append(title, grid);
    title.append(heading);
    const tab = button(nav, "", () => {
      activate(tab);
      if (
        document.activeElement === tab &&
        matchMedia("(max-width:720px)").matches
      )
        panel.scrollIntoView({ block: "start" });
    });
    button(title, e.remove, () => {
      if (!confirm(e.deleteRow)) return;
      dirty = true;
      tab.remove();
      panel.remove();
      rows.delete(tab);
      const first = nav.querySelector("button");
      if (first) activate(first);
      else empty.hidden = false;
    });
    const property = select(
      grid,
      t.property,
      "property",
      Object.fromEntries(
        (Object.keys(units) as Property[]).map((k) => [
          k,
          t[k] + " · " + units[k],
        ]),
      ),
      row?.property ?? "Rm",
    );
    const kind = select(
      grid,
      t.kind,
      "kind",
      {
        indicative: t.indicative,
        guaranteed: t.guaranteed,
        typical: t.typical,
        experimental: t.experimental,
        model: t.model,
      },
      row?.value.kind ?? "indicative",
    );
    const v = row?.value;
    const single = numeric(
      grid,
      t.value,
      "amount",
      v?.kind !== "guaranteed" ? v?.amount : null,
    );
    const min = numeric(
        grid,
        e.lower,
        "min",
        v?.kind === "guaranteed" ? v.min : null,
      ),
      max = numeric(
        grid,
        e.upper,
        "max",
        v?.kind === "guaranteed" ? v.max : null,
      );
    const scope = row?.scope;
    const gauge = field(grid, t.gauge, "gauge", scope?.gauge);
    function update() {
      const p = property.value as Property;
      heading.textContent = t[p] + " · " + units[p];
      tab.textContent = t[p];
      single.parentElement!.hidden = kind.value === "guaranteed";
      min.parentElement!.hidden = max.parentElement!.hidden =
        kind.value !== "guaranteed";
      gauge.parentElement!.hidden = p !== "A" && !gauge.value;
    }
    property.onchange = kind.onchange = update;
    update();
    const conditions = el("div", "", "grid");
    panel.append(el("h3", t.conditions), conditions);
    const state = field(conditions, t.state, "state", scope?.state),
      stock = field(conditions, t.form, "form", scope?.form);
    const size = scope?.size;
    const dim = select(
      conditions,
      e.dimension,
      "dimension",
      {
        "": e.none,
        thickness: t.thickness,
        wallThickness: t.wallThickness,
        diameter: t.diameter,
        width: t.width,
      },
      size?.kind ?? "",
    );
    const bounds = el("div", "", "line");
    conditions.append(bounds);
    function bound(key: "lower" | "upper") {
      const wrap = el("div");
      bounds.append(wrap);
      const input = numeric(wrap, e[key] + " [mm]", key, size?.[key]?.mm);
      const checkbox = el("input");
      checkbox.type = "checkbox";
      checkbox.checked = size?.[key]?.inclusive ?? true;
      const label = el("label", e.inclusive, "check");
      label.prepend(checkbox);
      wrap.append(label);
      return () => {
        const mm = amount(input);
        if (mm === null) return null;
        if (mm < 0) fail(input, e.error);
        return { mm, inclusive: checkbox.checked };
      };
    }
    const lower = bound("lower"),
      upper = bound("upper");
    bounds.hidden = !dim.value;
    dim.onchange = () => {
      bounds.hidden = !dim.value;
    };
    const more = el("details"),
      advanced = el("div", "", "grid");
    more.append(el("summary", e.more), advanced);
    panel.append(more);
    const extra = (
      ["manufacturer", "variant", "orientation", "cycle"] as const
    ).map((k) => [k, field(advanced, t[k], k, scope?.[k])] as const);
    const temp = numeric(
      advanced,
      t.temperatureC + " [°C]",
      "temperatureC",
      scope?.temperatureC,
    );
    more.open = extra.some(([, input]) => input.value) || !!temp.value;
    const citation = el("div", "", "grid");
    panel.append(el("h3", t.source), citation);
    const filter = field(citation, e.find, "filter"),
      ref = select(citation, e.source, "source", {}, "");
    const hint = el("small");
    panel.append(hint);
    const location = field(
      panel,
      e.location,
      "location",
      row?.source?.location,
    );
    const options = refs.slice();
    let selected = options.findIndex(
      (r) => r.id === row?.source?.id && r.revision === row?.source?.revision,
    );
    if (selected < 0 && row?.source)
      selected =
        options.push({
          ...row.source,
          code: row.source.id,
          title: s.previous,
        }) - 1;
    function filterSources() {
      const fold = (x: string) =>
        x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      const needle = fold(filter.value.trim());
      ref.replaceChildren(new Option(t.unreferenced, "-1"));
      let count = 0;
      options.forEach((r, i) => {
        const label =
          r.code + " · " + r.title + " · " + s.revision + " " + r.revision;
        const match = fold(label).includes(needle);
        if (match) count++;
        if (i === selected || (match && count <= 50))
          ref.add(new Option(label, String(i)));
      });
      hint.textContent = count > 50 ? e.limit : "";
      ref.value = String(selected);
      location.parentElement!.hidden = selected < 0;
    }
    filter.oninput = filterSources;
    ref.onchange = () => {
      selected = Number(ref.value);
      filterSources();
    };
    filterSources();
    function read(): MaterialRecord {
      const p = property.value as Property;
      const check = (input: HTMLInputElement) => {
        const n = amount(input);
        if (
          n !== null &&
          (n < 0 ||
            (n === 0 && ["density", "E", "G"].includes(p)) ||
            (p === "Z" && n > 100))
        )
          fail(input, e.error);
        return n;
      };
      let value: MaterialRecord["value"];
      if (kind.value === "guaranteed") {
        const a = check(min),
          b = check(max);
        if ((a === null && b === null) || (a !== null && b !== null && a > b))
          fail(min, e.error);
        value = { kind: "guaranteed", min: a, max: b };
      } else
        value = {
          kind: kind.value as Exclude<
            MaterialRecord["value"]["kind"],
            "guaranteed"
          >,
          amount: check(single) ?? fail(single),
        };
      const data: MaterialRecord["scope"] = {};
      for (const [k, input] of [
        ...extra,
        ["state", state],
        ["form", stock],
        ["gauge", gauge],
      ] as const)
        if (input.value.trim()) data[k] = input.value.trim();
      if (p === "A" && !data.gauge) fail(gauge);
      const temperature = amount(temp);
      if (temperature !== null) {
        if (temperature < -273.15) fail(temp, e.error);
        data.temperatureC = temperature;
      }
      if (dim.value) {
        const a = lower(),
          b = upper();
        if (
          (!a && !b) ||
          b?.mm === 0 ||
          (a &&
            b &&
            (a.mm > b.mm || (a.mm === b.mm && !(a.inclusive && b.inclusive))))
        )
          fail(dim, e.error);
        data.size = {
          kind: dim.value as NonNullable<typeof data.size>["kind"],
          lower: a,
          upper: b,
        };
      }
      const r = options[selected];
      return {
        property: p,
        unit: units[p],
        value,
        scope: data,
        source: r
          ? { id: r.id, revision: r.revision, location: required(location) }
          : null,
      } as MaterialRecord;
    }
    rows.set(tab, { panel, read });
    activate(tab);
    return property;
  }
  aside.append(el("h2", t.properties), nav);
  button(aside, e.addRow, () => {
    dirty = true;
    add().focus();
  });
  initial?.records.forEach(add);
  nav.querySelector("button")?.click();
  footer.append(output);
  const save = el("button", initial ? s.saveRevision : e.save);
  save.type = "submit";
  const cancel = button(footer, s.cancel, () => stop());
  footer.append(save);
  let finish: (value: MaterialCard | null) => void;
  function stop() {
    if (!save.disabled && (!dirty || confirm(e.discard))) finish(null);
  }
  document.onkeydown = (ev) => {
    if (ev.key === "Escape") stop();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (save.disabled) return;
    try {
      const card: MaterialCard = {
        name: required(name),
        designations: Array.from(codes.values(), (f) => f()),
        records: [],
      };
      for (const item of rows.values()) card.records.push(item.read());
      save.disabled = cancel.disabled = true;
      finish(card);
    } catch (err) {
      if (!(err instanceof Error) || err.message !== "INVALID") throw err;
    }
  };
  return (message = "", copy = false) =>
    new Promise<MaterialCard | null>((resolve) => {
      finish = resolve;
      output.textContent = message;
      if (copy) save.textContent = s.saveCopy;
      save.disabled = cancel.disabled = false;
    });
}
