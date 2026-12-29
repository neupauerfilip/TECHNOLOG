function stockFields() {
  const waste = (key, label) =>
    `<label>${label} [mm]<input type="number" min="0" step="any" value="${opts[key] || 0}" onchange="if(this.value&&+this.value>=0)opts.${key}=+this.value;suggestPlans();render()"></label>`;
  return (
    (stockMode === "sheet"
      ? `<label>Směr pásu<select onchange="opts.turn=this.value==='width';suggestPlans();render()"><option value="length">Po délce</option><option value="width" ${opts.turn ? "selected" : ""}>Po šířce</option></select></label>`
      : "") +
    (stockMode === "coil"
      ? ""
      : waste("startWaste", "Začátek") + waste("endWaste", "Konec")) +
    `<label>Re [MPa]<input type="number" min="0" value="${opts.re || ""}" onchange="opts.re=+this.value>0?+this.value:null;render()"></label><label>Zdroj materiálu<input value="${esc(opts.source || "")}" onchange="opts.source=this.value"></label>`
  );
}
function stockSummary() {
  const s = stock(current());
  const coilLength =
    opts.coilLength ||
    (opts.density && opts.coilMass
      ? (opts.coilMass * 1e9) / (opts.density * c.t * s.width)
      : 0);
  const extra =
    s.continuous && coilLength
      ? ` · přibližně ${Math.max(0,Math.floor((coilLength-endExtra(current())) / current().P)) * s.pieces} ks ze svitku bez koncových ztrát`
      : "";
  return `<p>${s.continuous ? "Svitek · využití na jednu periodu" : s.strips + " pásů × " + s.groups + " skupin × " + current().parts.length + " ks = <b>" + s.pieces + " ks</b> · odpad na koncích " + f(opts.startWaste || 0) + " + " + f(opts.endWaste || 0) + " mm"} · šířka polotovaru ${f(s.width)} mm${extra}</p>`;
}
function warnings() {
  const issues = planIssues();
  if (toolingIssue()) issues.push(toolingIssue());
  return (
    (issues.length
      ? `<p class="feedback bad">${esc(issues.join(" · "))}. Před výpočtem opravte zadání.</p>`
      : "") +
    (current().mode === "reverse"
      ? acrossRows(current()) ? "<p>Před druhým průchodem ověř ustavení otočeného pásu a dorazy.</p>" : "<p>Druhý průchod je orientační. Ověř ustavení otočeného pásu a kontakty dorazů. Síly odpovídají prvnímu průchodu.</p>"
      : "")
  );
}
function cycleControls() {
  const d = stops.find((t) => t.id === sel);
  return (
    warnings() +
    pinControls(d) +
    `<div class="row"><b>${contourStation() + 1} stanic · posuv ${f(layout().P)} mm</b>
 <button onclick="go(6)">Upravit operace</button>
 ${d && ["spring", "pilot"].includes(d.type) ? `<label>Ø čepu [mm]<input type="number" min=".01" step="any" value="${2 * d.r}" onchange="resizeStop(+this.value)"></label>` : ""}</div><p><small>Změna stanic obnoví cyklus. Kontrola 2D nenahrazuje ověření bezpečnosti nástroje.</small></p>`
  );
}
function paperControls() {
  const format = opts.paper === "A3" ? "A3" : "A4";
  return `<style>@page{size:${format};margin:12mm}</style><label>Formát tisku<select onchange="opts.paper=this.value;render()"><option>A4</option><option ${format === "A3" ? "selected" : ""}>A3</option></select></label>`;
}
function checkProject(o) {
  const positive = (n) => Number.isFinite(n) && n > 0;
  const nonnegative = (n) => Number.isFinite(n) && n >= 0;
  const requireValue = (v) => {
    if (!v) throw Error("Chybné údaje projektu");
  };
  const z = o.manual,
    k = o.c,
    t = o.opts;
  requireValue(
    ["sheet", "strip", "coil"].includes(o.stockMode) &&
      [k.L, k.W, k.t, k.rm, k.k, z.P, z.B, t.stripWidth, t.kv].every(positive),
  );
  requireValue(
    [k.b, k.m, k.trim, t.guide, t.feedError ?? 0, t.startWaste ?? 0, t.endWaste ?? 0].every(
      nonnegative,
    ),
  );
  requireValue(
    [0, 1, 2].includes(k.cutter) &&
      Number.isInteger(k.emptyStations ?? 0) &&
      (k.emptyStations ?? 0) >= 0 &&
      (k.emptyStations ?? 0) < 12 &&
      (!k.holeStations ||
        k.holeStations.every(
          (n) => Number.isInteger(n) && n >= 0 && n <= (k.emptyStations || 0),
        )) &&
      typeof k.material === "string",
  );
  requireValue(
    ["single", "double", "reverse"].includes(z.mode) &&
      z.parts.length &&
      z.parts.every((p) => [p.x, p.y, p.a].every(Number.isFinite)),
  );
  requireValue(
    (o.angleStep ?? 5) >= 0.1 &&
      (o.angleStep ?? 5) <= 180 &&
      positive(o.angleStep ?? 5) &&
      positive(o.moveStep ?? 1) &&
      nonnegative(o.cursor ?? 0),
  );
  requireValue(o.G.holes.every((h) => [h.x, h.y, h.r].every(Number.isFinite)));
  validateShape(o.G.outer, o.G.holes);
  requireValue(
    Array.isArray(t.library) &&
      Array.isArray(t.reportItems) &&
      o.stops.every(
        (d) =>
          ["side", "spring", "pilot", "fixed"].includes(d.type) &&
          positive(d.r) &&
          [d.id, d.x, d.y].every(Number.isFinite),
      ),
  );
  requireValue(
    o.actions.every(
      ([a, id]) =>
        ["cut", "feed"].includes(a) ||
        (["in", "out"].includes(a) && Number.isInteger(id)),
    ),
  );
  requireValue(o.actions.every(a=>a[2]==null||(Number.isFinite(a[2])&&a[2]>=0.1&&a[2]<=60)))
  requireValue(o.stops.every(d=>(d.length==null||positive(d.length))&&(d.stroke==null||positive(d.stroke))))
  if(t.savedPlans!=null)requireValue(Array.isArray(t.savedPlans)&&t.savedPlans.every(v=>["single","double","reverse"].includes(v.mode)&&positive(v.B)&&positive(v.P)&&Array.isArray(v.parts)&&v.parts.length&&v.parts.every(p=>[p.x,p.y,p.a].every(Number.isFinite))))
  if (t.strength)
    requireValue(
      Object.keys(t.strength).sort().join() === "E,L,allow,n" &&
        Object.values(t.strength).every(positive),
    );
  for(const key of ["dp","dm","feedError","stopError","skeleton","axisLimit","springs","press","punchMin","webMin","tipMin","toolShare","wearShare"])
    requireValue(t[key]==null||nonnegative(t[key]));
  for(const key of ["axisX","axisY"])requireValue(t[key]==null||Number.isFinite(t[key]));
  for(const key of ["returns","pressure","face","bend"])requireValue(t[key]==null||typeof t[key]==="boolean");
  for(const plan of [z,...(o.variants||[]),...(t.savedPlans||[])]){
    requireValue(plan.turn==null||Object.hasOwn(turns,plan.turn));
    requireValue(plan.endExtra==null||nonnegative(plan.endExtra));
  }
  for(const item of Object.values(t.dimensions||{})){
    requireValue(item && (!item.cut||["blank","pierce"].includes(item.cut)));
    requireValue(item.range==null||Array.isArray(item.range)&&item.range.length===2&&item.range.every(Number.isFinite)&&item.range[0]<=item.range[1]);
    requireValue(item.code==null||typeof item.code==="string");
  }
  requireValue(t.tolerance == null || nonnegative(t.tolerance));
  requireValue(t.re == null || positive(t.re));
  for(const key of ["stripAtFive","stripFactor","ejectFactor","workTravel","limit","shear","density"])requireValue(t[key]==null||positive(t[key]));
}
function practice() {
  return opts.formula === "check" || opts.formula === "manual";
}
function studyControls() {
  return `<div class="row"><label>Výpočty<select onchange="opts.formula=this.value;render()">
 <option value="auto">Automaticky</option><option value="check" ${opts.formula === "check" ? "selected" : ""}>Student · kontrola</option><option value="manual" ${opts.formula === "manual" ? "selected" : ""}>Student · ručně</option></select></label>
 ${opts.formula === "check" ? `<label>Tolerance [%]<input type="number" min="0" max="100" step="any" value="${opts.tolerance ?? 1}" onchange="if(this.value&&+this.value>=0&&+this.value<=100)opts.tolerance=+this.value;render()"></label>` : ""}</div><p><small>Cvičný režim se přepíná místně bez přihlášení. Výstup ve studentském režimu obsahuje vlastní odpovědi.</small></p>`;
}
function answerStatus(i, row) {
  const a = opts.answers?.[i];
  if (!a) return "Nevyplněno";
  if (opts.formula === "manual") return "Zapsáno";
  if(row[2]==null)return "Nelze ověřit bez vstupů";
  if (a.unit !== row[3]) return "Zkontrolujte jednotku";
  return Math.abs(a.value - row[2]) <=
    (Math.abs(row[2]) * (opts.tolerance ?? 1)) / 100 + 1e-9
    ? "Správně"
    : "Zkontrolujte výsledek";
}
function submitAnswer(i) {
  const value = $("answer" + i).value,
    unit = $("unit" + i).value.trim();
  if (!value || !Number.isFinite(+value) || !unit)
    return alert("Doplňte číslo a jednotku.");
  opts.answers ??= {};
  opts.answers[i] = {
    value: +value,
    unit,
    tries: (opts.answers[i]?.tries || 0) + 1,
  };
  render();
}
function answerTable(print = false) {
  const rows = calcRows();
  return (
    "<h3>Vlastní výpočty</h3><table><tr><th>Veličina</th><th>Odpověď</th><th>Stav</th></tr>" +
    rows
      .map((row, i) => {
        const a = opts.answers?.[i];
        const input = `<div class="row"><input aria-label="Hodnota ${i + 1}" type="number" step="any" id="answer${i}" value="${esc(a?.value ?? "")}"><input aria-label="Jednotka ${i + 1}" style="width:82px" id="unit${i}" value="${esc(a?.unit ?? "")}" placeholder="Jednotka"><button onclick="submitAnswer(${i})">${opts.formula === "check" ? "Ověřit" : "Zapsat"}</button></div>`;
        return `<tr><td>${row[0]}</td><td>${print ? (a ? esc(a.value) + " " + esc(a.unit) : "—") : input}</td><td>${answerStatus(i, row)} · pokusy ${esc(a?.tries || 0)}</td></tr>`;
      })
      .join("") +
    "</table>"
  );
}
function measurePoints() {
  const q = partAt(0, 0, 0);
  return [
    ...q.p.map(([x, y], i) => ({ x, y, label: "Vrchol " + (i + 1) })),
    ...q.h.map((h, i) => ({ ...h, label: "Střed otvoru " + (i + 1) })),
  ];
}
function measurePanel() {
  const points = measurePoints();
  const select = (id, index) =>
    `<label>${id}<select id="measure${id}" onchange="updateMeasure()">${points.map((p, i) => `<option value="${i}" ${i === index ? "selected" : ""}>${p.label} · ${f(p.x)}, ${f(p.y)}</option>`).join("")}</select></label>`;
  return `<details ontoggle="if(this.open)updateMeasure();else document.querySelector('#partPreview line')?.remove()"><summary>Měření a tolerance výstřižku</summary><p>Souřadnice v mm od levého dolního rohu obálky.</p><div class="row">${select("A", 0)}${select("B", 1)}</div><p id="measurement"></p></details>`;
}
function updateMeasure() {
  const pts = measurePoints(),
    a = pts[+$("measureA").value],
    b = pts[+$("measureB").value];
  const dx = b.x - a.x,
    dy = b.y - a.y;
  $("measurement").textContent =
    "ΔX " +
    f(dx) +
    " mm · ΔY " +
    f(dy) +
    " mm · vzdálenost " +
    f(Math.hypot(dx, dy)) +
    " mm";
  const svg = $("partPreview").querySelector("svg"),
    height = partAt(0, 0, 0).height;
  svg.querySelector("line")?.remove();
  svg.insertAdjacentHTML(
    "beforeend",
    `<line x1="${a.x}" y1="${height - a.y}" x2="${b.x}" y2="${height - b.y}" stroke="#c74a30" stroke-width="3" vector-effect="non-scaling-stroke"/>`,
  );
}
