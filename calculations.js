function calcRows() {
  const l = layout(),
    loads = activeLoads();
  const { F, Ft, length, x, y } = resultant(loads);
  const { strip, eject, h } = factors();
  const r = [
    ["Plocha výstřižku", "S = Sₒ − Sᵢ", net(), "mm²"],
    ["Střižná délka", "l = lₒ + lᵢ + l ostřihu", length, "mm"],
    ["Střižná síla", "F = k·l·t·τ", F, "kN"],
    [
      "Stírací síla při návratu",
      "Fst = kst·F",
      strip == null ? null : F * strip,
      "kN",
    ],
    ["Vracení výstřižku", "Fv = kvyh·F", opts.returns?F * eject:0, "kN"],
    ["Celková střižná vůle", "v = kv·t", opts.kv * c.t, "mm"],
  ];
  r.push(
    [
      "Střižná práce (odhad)",
      "W = 0,6·Fmax·h",
      h == null ? null : 0.6 * F * h,
      "J",
    ],
    ["Mezera vodicích lišt", "B + dp + vL", opts.dp==null?null:limits(current()).A, "mm"],
    ["Využití materiálu", "η = S výrobků / S polotovaru", l.eta, "%"],
  );
  r.push(
    ["Těžiště sil X", "Σ(Fi·xi)/ΣFi", x, "mm"],
    ["Těžiště sil Y", "Σ(Fi·yi)/ΣFi", y, "mm"],
  );
  r.push(
    ["Teoretická síla Ft", "Ft = l·t·τ / 1000", Ft, "kN"],
    ["Radiální vůle", "v / 2", (opts.kv * c.t) / 2, "mm"],
  );
  if (c.cutter)
    r.push([
      "Síla ostřihu zahrnutá v součtu",
      "k·τ·t·Σl ostřihu",
      trimEdges().reduce(
        (s, e) => s + (e.length * c.k * c.t * shearStress()) / 1000,
        0,
      ),
      "kN",
    ]);
  return r;
}
function factors() {
  const strip = c.t === 5 ? opts.stripAtFive : (opts.stripFactor ?? 0.1);
  return {
    strip: strip ?? null,
    eject: opts.ejectFactor ?? 0.03,
    h: opts.workTravel ?? null,
  };
}
function factorInputs() {
  const { strip, eject, h } = factors();
  const input = (key, label, value) =>
    `<label>${label}<input type="number" step="any" min="0" value="${value ?? ""}" onchange="opts.${key}=+this.value>0?+this.value:null;render()"></label>`;
  const range = c.t < 5 ? [0.02, 0.15] : [0.08, 0.2];
  return `<details ${!strip || !h ? "open" : ""}><summary>Stírání, vyhazování a práce</summary>
 <div class="row">${input(c.t === 5 ? "stripAtFive" : "stripFactor", "Stírání při návratu", strip)}${input("ejectFactor", "Vracení", eject)}${input("workTravel", "Pracovní dráha h [mm]", h)}
 <label>Zdroj<input value="${esc(opts.workSource || "")}" onchange="opts.workSource=this.value"></label></div>
 <p>${c.t === 5 ? "Pro 5 mm zvolte součinitel stírání ručně." : "Orientační rozsah stírání " + range.map(f).join(" až ") + (strip < range[0] || strip > range[1] ? " · mimo rozsah" : "")} · vracení 0,02 až 0,05 ${eject < 0.02 || eject > 0.05 ? " · mimo rozsah" : ""}</p>
 <small>Zadání §32–33. Kontrola lisu zahrnuje stírání, zvolené vracení i síly pružin. Dráhu h ověřte podle metodiky. Nezadávejte celý zdvih lisu.</small></details>`;
}
function calcTable(mode = "screen") {
  if (planIssues().length || toolingIssue()) return warnings();
  if (practice()) return answerTable();
  const rows = calcRows(),
    { strip, eject, h } = factors();
  const vals = [
    null,
    null,
    [c.k, rows[11][2]],
    [strip, rows[2][2]],
    [opts.returns?eject:0, rows[2][2]],
    [opts.kv, c.t],
    [0.6, rows[2][2], h],
    null,
    null,
    null,
    null,
    [rows[1][2], c.t, shearStress(), 0.001],
    [opts.kv, c.t, 0.5],
  ];
  return (
    (mode==="nested" ? "" : (mode==="screen"?pressInputs()+pressTable():"")+forceCheckView(rows, mode==="print" && detail==="full")) +
    forcePlot() +
    `<p>τ = ${f(shearStress())} MPa · ${opts.shear ? "vstup uživatele" : "odhad 0,8 Rm"} · ${esc(opts.source || "zdroj materiálu nedoplněn")}<br>Součinitele a práce · ${esc(opts.workSource || "orientačně dle zadání §32–33, ověřte metodiku")}</p>
 <table><tr><th>Veličina</th>${detail === "full" ? "<th>Vzorec / dosazení</th>" : ""}<th>Výsledek</th></tr>${rows.map(([name, formula, value, unit], i) => `<tr><td>${name}</td>${detail === "full" ? `<td>${i===2?"F = k × Ft":formula}${vals[i] && value != null ? "<br>" + vals[i].map((n) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 5 })).join(" × ") : ""}</td>` : ""}<td>${value == null ? "Doplňte vstup" : value.toLocaleString("cs-CZ", { maximumFractionDigits: 4 }) + " " + unit}</td></tr>`).join("")}</table>`
  );
}
function strength28() {
  const a = strengthData();
  return `<p>Model: kruhový střižník, kloubové uložení na obou koncích (účinná délka L). Vstupy musí ověřit konstruktér.</p><table><tr><th>Otvor</th><th>Tlak MPa</th><th>Eulerova síla / n [kN]</th><th>Kontrola</th></tr>${G.holes
    .filter((h) => !h.axis)
    .map((h) => {
      let d = 2 * h.r,
        F = c.k * c.t * shearStress() * Math.PI * d,
        p = F / ((Math.PI * d * d) / 4),
        crit = (Math.PI ** 2 * a.E * Math.PI * d ** 4) / 64 / a.L ** 2 / a.n;
      return `<tr><td>Ø${f(d)}</td><td>${f(p)}</td><td>${f(crit / 1000)}</td><td>${!opts.strengthVerified ? "Nezkontrolováno" : p <= a.allow && F <= crit ? "Vyhovuje modelu" : "Nevyhovuje"}</td></tr>`;
    })
    .join("")}</table>`;
}
