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
      ? ` · přibližně ${Math.floor(coilLength / current().P) * s.pieces} ks ze svitku bez koncových ztrát`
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
      ? "<p>Druhý průchod je orientační. Cyklus a síly zobrazují první průchod po periodě skupiny. Registrace druhého průchodu není ověřená.</p>"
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
function activeLoads() {
  const step = layout().P,
    offset = contourStation() * step;
  const loads = [];
  const add = (name, length, x, y) =>
    loads.push({
      name,
      length,
      x,
      y,
      F: (c.k * c.t * shearStress() * length) / 1000,
    });
  geom().forEach((g, i) => {
    g.h.forEach((h, j) =>
      add(
        "D" + (i + 1) + " · otvor " + (j + 1),
        holeLength(h),
        h.x + stationOf(j) * step,
        h.y,
      ),
    );
    edges(g.p).forEach(([a, b], j) =>
      add(
        "D" + (i + 1) + " · hrana " + (j + 1),
        gap(a, b),
        offset + (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
      ),
    );
  });
  for (const t of trimEdges()) add(t.name, t.length, t.x, t.y);
  return loads;
}
function forcePlot() {
  const loads = activeLoads(),
    step = layout().P,
    offset = contourStation() * step;
  const rows = calcRows(),
    x = rows[9][2],
    y = rows[10][2],
    w = step + offset,
    h = layout().B,
    r = Math.max(w, h) / 80;
  return `<h3>Těžiště střižných sil · ustálený zdvih</h3><svg style="max-height:230px" viewBox="${-3 * r} ${-3 * r} ${w + 6 * r} ${h + 6 * r}"><rect width="${w}" height="${h}" fill="#eff6f8"/>${loads.map((t) => `<circle cx="${t.x}" cy="${h - t.y}" r="${r * 0.6}" fill="#007970"/>`).join("")}<circle cx="${x}" cy="${h - y}" r="${r * 1.6}" fill="#bf4930"/></svg><p>Výslednice (červeně) · X = ${f(x)} mm · Y = ${f(y)} mm. Počátek vlevo dole v první stanici.</p>
 <details ${tab === 5 && detail === "full" ? "open" : ""}><summary>Souřadnice aktivních hran a síly</summary><table><tr><th>Úsek</th><th>X [mm]</th><th>Y [mm]</th><th>F [kN]</th></tr>${loads.map((t) => `<tr><td>${t.name}</td><td>${f(t.x)}</td><td>${f(t.y)}</td><td>${f(t.F)}</td></tr>`).join("")}</table></details><p><small>Společný materiál a tloušťka. Síla je úměrná délce hrany. Odhady koeficientů nejsou ověřené normy.</small></p>`;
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
    [k.b, k.m, k.trim, t.guide, t.startWaste ?? 0, t.endWaste ?? 0].every(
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
  if (t.strength)
    requireValue(
      Object.keys(t.strength).sort().join() === "E,L,allow,n" &&
        Object.values(t.strength).every(positive),
    );
  requireValue(t.tolerance == null || nonnegative(t.tolerance));
  requireValue(t.re == null || positive(t.re));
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
  return `<details ontoggle="if(this.open)updateMeasure();else document.querySelector('#partPreview line')?.remove()"><summary>Měření a tolerance výstřižku</summary><p>Souřadnice v mm od levého dolního rohu obálky.</p><div class="row">${select("A", 0)}${select("B", 1)}</div><p id="measurement"></p>${dimTable(true)}</details>`;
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
function dimTable(editable) {
  const q = partAt(0, 0, 0);
  const dims = [
    ["Šířka", q.w],
    ["Výška", q.height],
    ...q.h.map((h, i) => [h.axis?"Šířka drážky "+(i+1):"Otvor " + (i + 1) + " Ø", 2 * h.r]),
  ];
  return (
    "<table><tr><th>Rozměr [mm]</th><th>Jmenovitý</th><th>± [mm]</th></tr>" +
    dims
      .map(([label, value], i) => {
        const t = opts.tolerances?.[i];
        return `<tr><td>${label}</td><td>${f(value)}</td><td>${editable ? `<input type="number" step="any" min="0" aria-label="Tolerance ${label}" value="${esc(t ?? "")}" onchange="opts.tolerances??={};if(this.value && +this.value>=0)opts.tolerances[${i}]=+this.value;else{delete opts.tolerances[${i}];this.value=''}">` : esc(t ?? "—")}</td></tr>`;
      })
      .join("") +
    "</table><small>Tolerance výstřižku zadává uživatel. Nezapočítávají se do rozměrů nástroje.</small>"
  );
}
