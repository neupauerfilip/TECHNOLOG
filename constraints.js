const relations = {
  bridge:"Minimální můstek [mm]",coax:"Souosost otvorů",tangent:"Tečnost kruhových otvorů",
  parallel: "Rovnoběžnost",
  square: "Kolmost",
  angle: "Úhel [°]",
  distance: "Vzdálenost vrcholů [mm]",
  x: "Shodné X vrcholů",
  y: "Shodné Y vrcholů",
  edge: "Od spodního okraje [mm]",
};
function linked(p) {
  return p.link && !p.link.off;
}
function protectedGroup(z) {
  return z.parts.some((p) => p.locked || p.link);
}
function edgeAngle(i) {
  const a = G.outer[i],
    b = G.outer[(i + 1) % G.outer.length];
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
}
// One directed constraint per follower. Apply parent poses first.
function solveLinks(z) {
  const seen = new Set(),
    pending = new Set();
  function solve(i) {
    if (seen.has(i)) return;
    const p = z.parts[i];
    if (!p || pending.has(i)) throw Error("Vazby tvoří cyklus nebo chybí díl.");
    if (!linked(p)) return;
    pending.add(i);
    const { kind, parent, from, to, value } = p.link;
    const next = { ...p };
    if (kind === "edge") next.y = value;
    else {
      solve(parent);
      const base = z.parts[parent];
      if(["bridge","coax","tangent"].includes(kind))axisLink(next,p,base,kind,from,to,value);else if (["parallel","square","angle"].includes(kind)) {
        const angle = kind === "angle" ? value : kind === "square" ? 90 : 0;
        next.a =
          (((base.a + edgeAngle(from) - edgeAngle(to) + angle) % 360) + 360) %
          360;
      } else {
        const [x, y] = partAt(base.a,base.x,base.y,base.flip).p[from];
        const [u, v] = partAt(p.a,p.x,p.y,p.flip).p[to];
        if (kind === "x") next.x += x - u;
        if (kind === "y") next.y += y - v;
        if (kind === "distance") {
          const angle = Math.atan2(v - y, u - x);
          next.x += x + Math.cos(angle) * value - u;
          next.y += y + Math.sin(angle) * value - v;
        }
      }
    }
    if (
      p.locked &&
      ["x", "y", "a"].some((k) => Math.abs(p[k] - next[k]) > 1e-7)
    )
      throw Error("Vazba by změnila zamčený díl.");
    Object.assign(p, next);
    pending.delete(i);
    seen.add(i);
  }
  z.parts.forEach((_, i) => solve(i));
}
function removePart(z) {
  if (
    z.parts.some((t) => t.link?.parent === chosenPart && t.link.kind !== "edge")
  )
    return alert("Nejdříve odstraňte navázané vazby.");
  z.parts.splice(chosenPart, 1);
  for (const p of z.parts) if (p.link?.parent > chosenPart) p.link.parent--;
  chosenPart = 0;
}
function setLink() {
  const link = {
    kind: $("kind").value,
    parent: +$("parent").value,
    from: +$("from").value,
    to: +$("to").value,
    value: +$("relationValue").value,
  };
  if (link.kind !== "edge" && manual.parts.length < 2)
    return alert("Vyberte druhý díl.");
  if (link.kind !== "angle" && link.value < 0)
    return alert("Zadejte nezápornou hodnotu.");
  edit((z, p) => (p.link = link));
}
function linkPanel(z, p) {
  const l = p.link || {};
  const features = (id, title) =>
    `<label>${title}<select id="${id}">${G.outer.map((_, i) => `<option value="${i}" ${l[id] === i ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>`;
  return `<details id="links"><summary>Vazba dílu ${chosenPart + 1} · ${relations[l.kind] || "volný"} ${l.off ? "(potlačeno)" : ""}</summary>
 <p><small>Hrana začíná stejně očíslovaným vrcholem. U souososti a tečnosti vybírej čísla otvorů. Vazba může způsobit překrytí dílů. Na díl lze použít jednu vazbu.</small></p>
 <div class="fields"><label>Řídicí díl<select id="parent">${z.parts.map((_, i) => (i === chosenPart ? "" : `<option value="${i}" ${l.parent === i ? "selected" : ""}>${i + 1}</option>`)).join("")}</select></label>
 <label>Typ<select id="kind">${Object.entries(relations)
   .map(
     ([k, name]) =>
       `<option value="${k}" ${k === l.kind ? "selected" : ""}>${name}</option>`,
   )
   .join("")}</select></label>
 ${features("from", "Řídicí prvek")}${features("to", "Vázaný prvek")}
 <label>Hodnota<input type="number" step="any" id="relationValue" value="${esc(l.value ?? 0)}"></label><button onclick="setLink()">Použít</button>
 ${p.link ? `<button onclick="edit((z,p)=>p.link.off=!p.link.off)">${l.off ? "Obnovit" : "Potlačit"}</button><button onclick="edit((z,p)=>delete p.link)">Zrušit vazbu</button>` : ""}</div></details>`;
}
