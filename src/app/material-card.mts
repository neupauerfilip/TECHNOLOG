import type { MaterialDetail } from "../storage/material.mts";
import type { csMaterial } from "../i18n/material.mts";
import type { csSources } from "../i18n/library.mts";

/** Izolovaný detail jedné revize. Uživatelská data vkládá výhradně jako text. */
export function renderMaterial(
  detail: MaterialDetail,
  t: typeof csMaterial,
  s: typeof csSources,
  lang: string,
  editable = false,
) {
  const { card, revision, sources } = detail;
  document.documentElement.lang = lang;
  document.title = card.name;
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content =
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  document.head.append(meta);
  const style = document.createElement("style");
  style.textContent = `
 :root{color-scheme:light dark;--bg:light-dark(#eef1f4,#191d21);--panel:light-dark(#fff,#22272d);--line:light-dark(#d5dce3,#39414b);--muted:light-dark(#51606c,#acb9c6);--accent:light-dark(#a34000,#ff913b);color:light-dark(#17222c,#f3f5f7);background:var(--bg);font:14px/1.45 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
 *{box-sizing:border-box}body{margin:0;overflow-wrap:anywhere}header,footer,.title{display:flex;align-items:center;gap:12px}header{padding:14px 24px;border-bottom:1px solid var(--line);background:var(--panel)}header b{letter-spacing:1.6px}header b:before{content:"";display:inline-block;width:10px;height:12px;margin-right:10px;background:var(--accent);transform:skew(-15deg)}
 header span:before{content:"/";margin-right:12px;color:var(--muted)}header small,footer button{margin-left:auto}
 main{padding:24px;max-width:1450px;margin:auto}h1,h2,h3,p{margin:0}h1{font-size:25px;line-height:1.3}small,span,dt,p{color:var(--muted)}small{font-size:13px}h2{font-size:16px}h3{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--muted);margin:18px 0 10px}
 .title{margin-bottom:22px}.title p{margin-top:5px}.title small{margin-left:auto;white-space:nowrap}
 article{display:grid;grid-template-columns:1.85fr 1fr;gap:16px;align-items:start}
 section,aside{background:var(--panel);border:1px solid var(--line);border-radius:5px;min-width:0}section h2,aside h2{padding:16px 18px;border-bottom:1px solid var(--line)}aside h2{border-left:3px solid var(--accent)}
 .row{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.05fr) minmax(0,.65fr) minmax(0,1.3fr);gap:10px;align-items:center;padding:15px 18px;width:100%;text-align:left}
 .row>:nth-child(2){text-align:right}.head{font-size:12px;color:var(--muted);padding-block:10px;background:var(--bg)}
 button{font:inherit;color:inherit;cursor:pointer;background:transparent;border:0;border-top:1px solid var(--line)}button:hover{background:light-dark(#f4f7fa,#2d343b)}button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
 button[aria-pressed=true]{box-shadow:inset 3px 0 var(--accent);background:light-dark(#fff0e2,#3a3028)}button[aria-pressed=true] b,aside strong{color:var(--accent)}
 aside div{padding:0 18px 18px}aside strong{display:block;font-size:26px;margin-top:14px}dl{display:grid;grid-template-columns:auto 1fr;gap:9px;margin:0}dd{text-align:right;margin:0}aside h3:last-of-type{border-top:1px solid var(--line);padding-top:16px}aside p{margin-top:5px}footer{margin-top:18px}footer button{border:1px solid var(--line);border-radius:4px;padding:8px 22px;background:var(--panel)}
 @media(max-width:850px){article{grid-template-columns:1fr}main{padding:14px}header{padding:12px 14px}header small{display:none}.row{padding:12px;gap:6px}h1{font-size:20px}}
 @media(max-width:560px){.head{display:none}button.row{grid-template-columns:1fr auto auto}button.row small{grid-column:1/-1}.title{align-items:start}header{font-size:12px}}
 `;
  document.head.append(style);
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  const number = (n: number) =>
    String(n).replace(".", lang === "cs" ? "," : ".");
  const header = el("header");
  header.append(
    el("b", "TECHNOLOG"),
    el("span", t.menu),
    el("small", t.library),
  );
  const main = el("main"),
    title = el("div"),
    identity = el("div");
  title.className = "title";
  identity.append(el("h1", card.name));
  if (card.designations.length)
    identity.append(
      el(
        "p",
        card.designations.map((d) => d.system + " " + d.code).join("   ·   "),
      ),
    );
  title.append(identity, el("small", s.revision + " " + revision));
  const article = el("article"),
    table = el("section"),
    aside = el("aside"),
    head = el("div");
  head.className = "row head";
  head.append(
    ...[t.property, t.value, t.unit, t.kind].map((h) => el("span", h)),
  );
  table.append(el("h2", t.properties + " · " + card.records.length), head);
  aside.setAttribute("aria-live", "polite");
  const footer = el("footer"),
    close = el("button", s.close);
  footer.append(el("small", editable ? t.library : t.view), close);
  const edit = el("button", s.edit);
  if (editable) footer.append(edit);
  article.append(table, aside);
  main.append(title, article, footer);
  document.body.append(header, main);
  if (!card.records.length) {
    aside.hidden = true;
    table.append(el("h2", t.empty));
  }
  const buttons: HTMLButtonElement[] = [];
  card.records.forEach((row, i) => {
    const { value: v, property, unit, scope, source } = row;
    const value =
      v.kind !== "guaranteed"
        ? number(v.amount)
        : v.min === null
          ? "≤ " + number(v.max!)
          : v.max === null
            ? "≥ " + number(v.min)
            : number(v.min) + " – " + number(v.max);
    const label =
      t[property] +
      (["shearStrength", "density"].includes(property)
        ? ""
        : " (" + (property === "Rp02" ? "Rp" + number(0.2) : property) + ")");
    const button = el("button");
    button.className = "row";
    button.append(
      el("div", label),
      el("b", value),
      el("span", unit),
      el("small", t[v.kind]),
    );
    table.append(button);
    buttons.push(button);
    button.onclick = () => {
      buttons.forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      const info = el("div"),
        dl = el("dl");
      const pair = (key: string, data: string) =>
        dl.append(el("dt", key), el("dd", data));
      for (const k of [
        "manufacturer",
        "variant",
        "form",
        "state",
        "orientation",
        "cycle",
        "gauge",
        "temperatureC",
      ] as const) {
        const data = scope[k];
        if (data !== undefined)
          pair(t[k], typeof data === "number" ? number(data) + " °C" : data);
      }
      if (scope.size) {
        const { kind, lower, upper } = scope.size;
        const limits = [];
        if (lower)
          limits.push((lower.inclusive ? "≥ " : "> ") + number(lower.mm));
        if (upper)
          limits.push((upper.inclusive ? "≤ " : "< ") + number(upper.mm));
        pair(
          t[kind],
          lower && upper
            ? number(lower.mm) +
                (lower.inclusive ? " ≤ " : " < ") +
                (kind === "diameter" ? "d" : kind === "width" ? "b" : "t") +
                (upper.inclusive ? " ≤ " : " < ") +
                number(upper.mm) +
                " mm"
            : limits.join("") + " mm",
        );
      }
      info.append(
        el("strong", value + " " + unit),
        el("span", t[v.kind]),
        el("h3", t.conditions),
        dl.childElementCount ? dl : el("p", t.unspecified),
        el("h3", t.source),
      );
      const ref = sources[i]!;
      if (ref.status === "found" && source) {
        info.append(
          el("b", ref.code + " · " + ref.title),
          el(
            "p",
            [
              ref.edition,
              ref.year,
              s.revision + " " + source.revision,
              source.location,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
          el("p", s[ref.verification]),
        );
      } else info.append(el("p", source ? t.missing : t.unreferenced));
      aside.replaceChildren(el("h2", label), info);
      if (
        matchMedia("(max-width:850px)").matches &&
        document.activeElement === button
      )
        aside.scrollIntoView({ block: "nearest" });
    };
  });
  buttons[0]?.click();
  return new Promise<boolean>((resolve) => {
    edit.onclick = () => resolve(true);
    close.onclick = () => resolve(false);
    document.onkeydown = (e) => {
      if (e.key === "Escape") resolve(false);
    };
  });
}
