// Fixed punches can repeat a sub-group only if translation reproduces every pose.
function feedPattern(z = current()) {
  const count = z.parts.length;
  if (z.mode === "reverse")
    return { step: z.P, tools: [z.parts[0]], passes: 2 };
  const sorted = [...z.parts].sort((a, b) => a.x - b.x || a.y - b.y);
  for (let tools = 1; tools < count; tools++) {
    if (count % tools) continue;
    const step = (z.P * tools) / count;
    if (
      sorted.every((p, i) => {
        const base = sorted[i % tools];
        return (
          Math.abs(p.x - base.x - step * Math.floor(i / tools)) < 1e-6 &&
          Math.abs(p.y - base.y) < 1e-6 &&
          Math.abs(Math.sin(((p.a - base.a) * Math.PI) / 360)) < 1e-8
        );
      })
    )
      return { step, tools: sorted.slice(0, tools), passes: 1 };
  }
  return { step: z.P, tools: sorted, passes: 1 };
}
function toolingIssue(z = current()) {
  const count = feedPattern(z).tools.length;
  return count > (opts.limit || 1)
    ? "Tento plán vyžaduje " +
        count +
        " obvodových střižníků na zdvih. Povolte vyšší počet v nástřihu nebo upravte skupinu."
    : "";
}
function stationOf(i) {
  return c.holeStations?.[i] ?? 0;
}
function changeStations(count, index, station) {
  if (!Number.isInteger(count) || count < 1 || count > 12) return;
  const assignments = G.holes.map((_, i) =>
    i === index ? station : stationOf(i),
  );
  if (assignments.some((n) => n >= count))
    return alert("Před odebráním přesuňte otvory z poslední děrovací stanice.");
  c.emptyStations = count - 1;
  c.holeStations = assignments;
  clearHistory();
  downstream();
  render();
}
function operationsView() {
  const last = contourStation(),
    step = layout().P;
  return `<h2>Pracovní operace</h2>${trimControls()}${warnings()}${rowSummary(current())}<p>Posuv doprava o ${f(step)} mm · perioda ${f(current().P)} mm · ${geom().length} ks na ustálený zdvih</p>
 ${last ? `<div class="row"><button onclick="changeStations(${last + 1})" ${last >= 12 ? "disabled" : ""}>+ Stanice před obrysem</button><button onclick="changeStations(${last - 1})" ${last <= 1 ? "disabled" : ""}>Odebrat poslední volnou</button></div><p>Změna operací obnoví dorazy a časování. Přiřazení platí pro všechny současné díly.</p>` : ""}
 ${stationBar(last)}${picture(0)}${practice()||planIssues().length?"":stripEnds(current())}
 <table><tr><th>Střižník</th><th>Stanice</th><th>Souřadnice X / Y [mm]</th></tr>
 ${G.holes
   .map(
     (h, i) =>
       `<tr><td>Otvor ${i + 1} · ${holeLabel(h)}</td><td><select aria-label="Otvor ${i + 1}" onchange="changeStations(${last},${i},+this.value)">${Array.from({ length: last }, (_, n) => `<option value="${n}" ${stationOf(i) === n ? "selected" : ""}>S${n + 1}</option>`).join("")}</select></td><td>${geom()
         .map((g) => f(g.h[i].x + stationOf(i) * step) + " / " + f(g.h[i].y))
         .join(" · ")}</td></tr>`,
   )
   .join("")}
 <tr><td>Vnější obrys</td><td>S${last + 1}</td><td>Počátek stanice ${f(last * step)} / 0</td></tr></table><button onclick="go(2)">Pracovní cyklus a dorazy →</button>`;
}
function patternSummary(z) {
  const p = feedPattern(z);
  return `Krok ${f(p.step)} mm · perioda ${f(z.P)} mm · šířka ${f(z.B)} mm · ${p.tools.length} ks/zdvih · průchody ${p.passes}`;
}
function planOptions() {
  return `<div class="row"><label>Maximum ks/zdvih<input type="number" min="1" step="1" value="${opts.limit || 1}" onchange="if(Number.isInteger(+this.value)&&+this.value>0)opts.limit=+this.value;render()"></label><button ${protectedGroup(manual) ? "disabled" : ""} onclick="edit(()=>{manual=plan('single',0);chosenPart=0})">Nová ruční skupina</button></div>
 <button onclick="refineRows()">Zpřesnit dvě řady podle obrysů</button><div id="searchStatus"></div><details><summary>Parametry variant</summary>${variants.map((v, i) => `${nestSVG(false, v, true)}<p><b>${["Jedna řada", "Dvě řady", "Dva průchody v řadě", "Dva průchody ve dvou řadách"][i]}</b> · ${v.parts.map((t) => f(t.a) + "°").join(" / ")} · ${patternSummary(v)} · ${stock(v).pieces} ks ${stockMode === "coil" ? "za periodu" : ""} ${toolingIssue(v)} ${i >= 2 ? "Registrace neověřena." : ""}</p>`).join("")}</details>`;
}

function shiftStation(i, delta) {
  const n = contourStation(),
    j = i + delta;
  if (i < 0 || j < 0 || i >= n || j >= n) return;
  c.holeStations = G.holes.map((_, k) =>
    stationOf(k) === i ? j : stationOf(k) === j ? i : stationOf(k),
  );
  clearHistory();
  downstream();
  render();
}
function stationBar(n) {
  return (
    '<div class="row">' +
    Array.from({ length: n }, (_, i) => {
      const holes = G.holes
        .map((_, k) => (stationOf(k) === i ? k + 1 : 0))
        .filter(Boolean);
      return `<div><b>S${i + 1} · ${holes.length ? "Otvory " + holes.join(", ") : "Prázdný krok"}</b><br><button ${i ? "" : "disabled"} onclick="shiftStation(${i},-1)">←</button><button ${i + 1 === n ? "disabled" : ""} onclick="shiftStation(${i},1)">→</button></div>`;
    }).join("") +
    `<b>S${n + 1} · Obrys</b></div>`
  );
}
