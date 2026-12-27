// Nominal progressive feed. A station starts cutting when stock reaches it.
// Within a stroke all flat cutting edges act together. No previous stroke is added.
function activeLoads(stroke = contourStation()) {
  const step = layout().P,
    loads = [];
  function add(station, tool, edge, length, x, y) {
    if (station > stroke) return;
    const Ft = (length * c.t * shearStress()) / 1000,
      F = c.k * Ft;
    loads.push({
      station,
      tool,
      edge,
      length,
      x,
      y,
      Ft,
      F,
      Fx: F * x,
      Fy: F * y,
    });
  }
  geom().forEach((g, i) => {
    g.h.forEach((h, j) => {
      const s = stationOf(j);
      add(
        s,
        "D" + (i + 1) + " · " + (h.axis ? "drážka " : "otvor ") + (j + 1),
        "celý obvod",
        holeLength(h),
        h.x + s * step,
        h.y,
      );
    });
    const s = contourStation();
    edges(g.p).forEach(([a, b], j) =>
      add(
        s,
        "D" + (i + 1) + " · obrys",
        "hrana " + (j + 1),
        gap(a, b),
        (a[0] + b[0]) / 2 + s * step,
        (a[1] + b[1]) / 2,
      ),
    );
  });
  for (const t of trimEdges()) {
    const [tool, edge] = t.name.split(" · ");
    add(0, tool, edge, t.length, t.x, t.y);
  }
  return loads;
}
function resultant(loads) {
  const sum = (k) => loads.reduce((s, t) => s + t[k], 0);
  const F = sum("F"),
    Fx = sum("Fx"),
    Fy = sum("Fy");
  return {
    F,
    Ft: sum("Ft"),
    length: sum("length"),
    Fx,
    Fy,
    x: F ? Fx / F : null,
    y: F ? Fy / F : null,
  };
}
function groupedForces(loads, field) {
  const groups = new Map();
  for (const load of loads) {
    const key = load[field];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(load);
  }
  return Array.from(groups, ([key, group]) => ({
    name: field === "station" ? "S" + (key + 1) : key,
    ...resultant(group),
  }));
}
function forceDiagram(stroke, result, steady) {
  const { B, P } = layout(),
    last = contourStation(),
    W = P * (last + 1);
  const u = Math.max(W / 38, B / 15),
    size = u * 0.65;
  const line = (x, y, a, b, color, dash = "") =>
    `<path d="M${x},${B - y} L${a},${B - b}" stroke="${color}" stroke-width="${u * 0.045}" stroke-dasharray="${dash || "none"}"/>`;
  const text = (x, y, label, color = "#244863") =>
    `<text x="${x}" y="${B - y}" fill="${color}" font-size="${size}" text-anchor="middle">${label}</text>`;
  const mark = (x, y, color, r) =>
    `<circle cx="${x}" cy="${B - y}" r="${r * u}" fill="${color}"/>`;
  let h = `<rect width="${W}" height="${B}" fill="#f3f7fa"/>`;
  for (let i = 0; i <= last; i++) {
    h +=
      line(i * P, 0, i * P, B, "#9bafbf", u * 0.25 + " " + u * 0.25) +
      text((i + 0.5) * P, B + u, "S" + (i + 1));
  }
  for (const g of geom()) {
    if (stroke >= last)
      h += `<polygon points="${g.p.map(([x, y]) => [x + last * P, B - y]).join(" ")}" fill="#cfe5f6" stroke="#1b527e" stroke-width="${u * 0.07}"/>`;
    g.h.forEach((a, i) => {
      const s = stationOf(i);
      if (s <= stroke)
        h += holeSVG(
          a,
          (x) => x + s * P,
          (y) => B - y,
          1,
          `fill="#cfe5f6" stroke="#1b527e" stroke-width="${u * 0.07}"`,
        );
    });
  }
  for (const t of trimEdges()) {
    const dx = t.x ? t.length / 2 : 0,
      dy = t.x ? 0 : t.length / 2;
    h += line(t.x - dx, t.y - dy, t.x + dx, t.y + dy, "#b06103");
  }
  h +=
    line(0, 0, W + u, 0, "#173b57") +
    line(0, 0, 0, B + u, "#173b57") +
    text(W + 1.6 * u, 0, "X") +
    text(0, B + 1.5 * u, "Y") +
    text(-u, -u, "0");
  for (const t of groupedForces(activeLoads(stroke), "tool"))
    h += mark(t.x, t.y, "#087a72", 0.18);
  h += `<circle cx="${steady.x}" cy="${B - steady.y}" r="${u * 0.62}" stroke="#6945ad" stroke-width="${u * 0.1}" fill="none"/>`;
  if (result.F) {
    const { x, y } = result,
      dash = u * 0.4 + " " + u * 0.18;
    h +=
      line(x, -u, x, B, "#be3d25", dash) +
      line(-u, y, W, y, "#be3d25", dash) +
      mark(x, y, "#be3d25", 0.28) +
      text(x, -1.7 * u, "Xₜ " + f(x), "#be3d25") +
      text(-3.2 * u, y, "Yₜ " + f(y), "#be3d25");
  }
  return `<svg id="loadPlot" role="img" aria-label="Působiště sil a osa stopky v mm" viewBox="${-6.5 * u} ${-2.5 * u} ${W + 9 * u} ${B + 5 * u}">${h}</svg>`;
}
function forceTable(rows) {
  return `<div class="scrollTable"><table><thead><tr><th>Prvek</th><th>l [mm]</th><th>Ft [kN]</th><th>F [kN]</th><th>X [mm]</th><th>Y [mm]</th><th>F·X [kN·mm]</th><th>F·Y [kN·mm]</th></tr></thead><tbody>${rows.map((t) => `<tr><td>${t.name || "S" + (t.station + 1) + " · " + t.tool + " · " + t.edge}</td>${["length", "Ft", "F", "x", "y", "Fx", "Fy"].map((k) => `<td>${t[k] == null ? "—" : f(t[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function forcePlot() {
  const last = contourStation(),
    stroke =
      (tab === 4 || guided && tab === 6) && Number.isInteger(opts.forceStroke)
        ? Math.min(last, Math.max(0, opts.forceStroke))
        : last;
  const all = activeLoads(),
    loads = all.filter((t) => t.station <= stroke),
    result = resultant(loads),
    steady = resultant(all);
  const series = Array.from({ length: last + 1 }, (_, i) => ({
    name: i === last ? "Ustálený zdvih" : i + 1 + ". zdvih",
    ...resultant(all.filter((t) => t.station <= i)),
  }));
  const full = tab === 5 && detail === "full";
  return `<h3>Těžiště střižných sil</h3>${rowSummary(current())}
 ${(tab === 4 || guided && tab === 6) ? `<label>Zobrazený stav<select id="forceStroke" onchange="opts.forceStroke=+this.value===${last}?null:+this.value;render()">${series.map((r, i) => `<option value="${i}" ${stroke === i ? "selected" : ""}>${r.name}</option>`).join("")}</select></label>` : "<b>Ustálený zdvih</b>"}
 ${acrossRows(current()) && result.F ? `<table><tr><th>Průchod</th><th>F [kN]</th><th>Xₜ [mm]</th><th>Yₜ [mm]</th></tr>${[1,2].map(i=>`<tr><td>${i}. řada</td><td>${f(result.F)}</td><td>${f(result.x)}</td><td>${f(result.y)}</td></tr>`).join("")}</table>`:""}
 ${forceDiagram(stroke, result, steady)}
 <p id="resultant"><b>Výslednice ${f(result.F)} kN</b> · ${result.F ? "X = " + f(result.x) + " mm · Y = " + f(result.y) + " mm" : "Žádná aktivní hrana. Poloha není definována."}</p>
 <p><small>Červeně výslednice zvoleného zdvihu, zeleně působiště jednotlivých nástrojů. Fialový kruh označuje doporučenou osu stopky pro ustálený chod. Počátek je vlevo dole v první stanici.</small></p>
 <p>Maximum současných sil ${f(Math.max(...series.map((t) => t.F)))} kN · rovné hrany bez výškového odstupňování, úplný posuv bez vynechaných zdvihů.</p>
 ${forceTable(series)}
 <details ${full ? "open" : ""}><summary>Stanice, střižníky a momenty aktivních hran</summary>
 ${forceTable(groupedForces(loads, "station"))}${forceTable(groupedForces(loads, "tool"))}${forceTable(loads)}
 ${result.F ? `<p>Xₜ = Σ(Fᵢ Xᵢ) / ΣFᵢ = ${f(result.Fx)} / ${f(result.F)} = ${f(result.x)} mm<br>Yₜ = Σ(Fᵢ Yᵢ) / ΣFᵢ = ${f(result.Fy)} / ${f(result.F)} = ${f(result.y)} mm</p>` : ""}</details>
 <h3>Výpočty pro ustálený zdvih</h3>`;
}
