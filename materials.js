const materialFields = {
  en: "Ověřené EN",
  condition: "Stav",
  shear: "Pevnost ve střihu [MPa]",
  density: "Hustota [kg/m³]",
  elongation: "Tažnost [%]",
  contraction: "Kontrakce [%]",
  minT: "Tloušťka od [mm]",
  maxT: "Tloušťka do [mm]",
};
function materialForm() {
  return `<h3>Vlastní materiály projektu</h3><div class="fields">${Object.entries(
    materialFields,
  )
    .map(
      ([k, label]) =>
        `<label>${label}<input type="${["en", "condition"].includes(k) ? "text" : "number"}" step="any" value="${esc(opts[k] ?? "")}" onchange="opts.${k}=this.type==='number'?(+this.value>0?+this.value:null):this.value;render()"></label>`,
    )
    .join("")}
 <label>E [MPa]<input type="number" value="${opts.strength.E}" onchange="if(+this.value>0)opts.strength.E=+this.value;render()"></label>
 <label>Součinitel k<input type="number" step="any" value="${c.k}" onchange="if(+this.value>0)c.k=+this.value;render()"></label></div>
 <p>Bez zadané pevnosti ve střihu se používá odhad 0,8 Rm. Výchozí hodnoty slouží k výuce. Ověřte je ve vlastních podkladech.</p>
 <button onclick="rememberMaterial()">Uložit materiál se zdrojem</button>
 ${(opts.materials || []).map((m, i) => `<button onclick="useMaterial(${i})">${esc(m.material)} · ${esc(m.values.condition || m.values.source)}</button>`).join("")}`;
}
function rememberMaterial() {
  if (!c.material.trim() || !opts.source?.trim())
    return alert("Doplňte označení a zdroj hodnot.");
  const values = Object.fromEntries(
    [...Object.keys(materialFields), "re", "source", "kv"].map((k) => [
      k,
      opts[k] ?? null,
    ]),
  );
  (opts.materials ??= []).push({
    material: c.material,
    rm: c.rm,
    E: opts.strength.E,
    values,
  });
  render();
}
function useMaterial(i) {
  const record = opts.materials[i];
  c.material = record.material;
  c.rm = record.rm;
  opts.strength.E = record.E;
  for (const k of [...Object.keys(materialFields), "re", "source", "kv"])
    opts[k] = record.values[k];
  render();
}
function stockExtras() {
  const input = (key, label) =>
    `<label>${label}<input type="number" step="any" min="0" value="${opts[key] || 0}" onchange="opts.${key}=Math.max(0,+this.value);suggestPlans();render()"></label>`;
  if (stockMode === "sheet") {
    const a = stock(manual, false),
      b = stock(manual, true);
    return `<h3>Dělení tabule</h3><div class="fields">${input("sheetTrim", "Ořez na každé straně [mm]")}${input("kerf", "Prořez mezi pásy [mm]")}</div>
 <p>Pro aktuální skupinu po délce ${a.pieces} ks · po šířce ${b.pieces} ks</p>
 <button onclick="opts.turn=${b.pieces > a.pieces};suggestPlans();render()">Použít výhodnější směr</button><p><small>Při předepsaném směru válcování zvolte směr ručně.</small></p>`;
  }
  if (stockMode === "coil")
    return `<div class="fields">${input("coilLength", "Délka svitku [mm]")}${input("coilMass", "Hmotnost svitku [kg]")}</div><small>Přednost má délka. Pro hmotnost doplňte hustotu.</small>`;
  return "";
}
function wasteView() {
  if (practice() || planIssues().length) return warnings();
  const z = current(),
    s = stock(z);
  const total = s.width * (s.continuous ? z.P : s.length);
  const useful = net() * s.pieces,
    holes = (area(G.outer) - net()) * s.pieces;
  const stripWidth = stockMode === "sheet" ? z.B : s.width;
  const trimmedLength = s.continuous ? z.P : s.length - 2 * s.trim;
  const stripArea = stripWidth * s.strips * trimmedLength;
  const usedLength=s.groups*z.P+(s.continuous?0:endExtra(z));
  const consumed = usedLength * stripWidth * s.strips;
  const edge = c.b * 2 * usedLength * s.strips;
  const trimWaste = c.cutter * c.trim * z.P * s.groups * s.strips;
  const values = {
    Ostřih: trimWaste,
    Výstřižky: useful,
    Otvory: holes,
    "Můstky a volná plocha v periodě":
      consumed - edge - useful - holes - trimWaste,
    "Okraje podle zadání": edge,
    "Konce a neúplná perioda": stripArea - consumed,
    "Zbytek tabule včetně ořezu a prořezu": total - stripArea,
  };
  return (
    "<details><summary>Bilance materiálu [mm²]</summary>" +
    Object.entries(values)
      .map(([name, value]) => `<p>${name} · ${f(value)}</p>`)
      .join("") +
    "</details>"
  );
}
function shearStress() {
  return opts.shear || 0.8 * c.rm;
}
