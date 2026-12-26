function calcRows() {
  const l = layout(),
    loads = activeLoads();
  const F = loads.reduce((sum, t) => sum + t.F, 0),
    length = loads.reduce((sum, t) => sum + t.length, 0);
  const centre = (key) => loads.reduce((sum, t) => sum + t.F * t[key], 0) / F;
  const r = [
    ["Plocha výstřižku", "S = Sₒ − Sᵢ", net(), "mm²"],
    ["Střižná délka", "l = lₒ + lᵢ + l ostřihu", length, "mm"],
    ["Střižná síla", "F = k·l·t·τ", F, "kN"],
    ["Stírací síla (odhad 10 %)", "0,1F", F * 0.1, "kN"],
    ["Vyhazovací síla (odhad 3 %)", "0,03F", F * 0.03, "kN"],
    ["Celková střižná vůle", "v = kv·t", opts.kv * c.t, "mm"],
  ];
  r.push(
    ["Střižná práce (odhad)", "W = 0,6·F·t", 0.6 * F * c.t, "J"],
    ["Mezera vodicích lišt", "B + vůle", l.B + opts.guide, "mm"],
    ["Využití materiálu", "η = S výrobků / S polotovaru", l.eta, "%"],
  );
  r.push(
    ["Těžiště sil X", "Σ(Fi·xi)/ΣFi", centre("x"), "mm"],
    ["Těžiště sil Y", "Σ(Fi·yi)/ΣFi", centre("y"), "mm"],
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
function calcTable() {
  if (planIssues().length || toolingIssue()) return warnings();
  if (practice()) return answerTable();
  let rows = calcRows();
  return (
    forcePlot() +
    `<table><tr><th>Veličina</th>${detail === "full" ? "<th>Vzorec / dosazení</th>" : ""}<th>Výsledek</th></tr>${rows.map((r, i) => `<tr><td>${r[0]}</td>${detail === "full" ? `<td>${r[1]}${i === 2 ? `<br>${c.k} × ${f(rows[1][2])} × ${c.t} × ${f(shearStress())} / 1000` : i === 5 ? `<br>${opts.kv} × ${c.t}` : i === 3 ? `<br>0,1 × ${f(rows[2][2])}` : i === 4 ? `<br>0,03 × ${f(rows[2][2])}` : ""}</td>` : ""}<td>${f(r[2])} ${r[3]}</td></tr>`).join("")}</table>`
  );
}
function strength28() {
  let a = opts.strength || { E: 210000, L: 20, n: 2, allow: 800 };
  return `<p>Model: kruhový střižník, kloubové uložení na obou koncích (účinná délka L). Vstupy musí ověřit konstruktér.</p><table><tr><th>Otvor</th><th>Tlak MPa</th><th>Eulerova síla / n [kN]</th><th>Kontrola</th></tr>${G.holes.filter(h=>!h.axis)
    .map((h) => {
      let d = 2 * h.r,
        F = c.k * c.t * shearStress() * Math.PI * d,
        p = F / ((Math.PI * d * d) / 4),
        crit = (Math.PI ** 2 * a.E * Math.PI * d ** 4) / 64 / a.L ** 2 / a.n;
      return `<tr><td>Ø${f(d)}</td><td>${f(p)}</td><td>${f(crit / 1000)}</td><td>${p <= a.allow && F <= crit ? "Vyhovuje modelu" : "Nevyhovuje"}</td></tr>`;
    })
    .join("")}</table>`;
}
