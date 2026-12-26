    function calcRows() {
      let l = layout(),
        outer = len(G.outer) * l.rows,
        inner = G.holes.reduce((s, h) => s + 2 * Math.PI * h.r, 0) * l.rows,
        F = (c.k * c.t * shearStress() * (outer + inner)) / 1000;
      const r=[
        ["Plocha výstřižku", "S = Sₒ − Sᵢ", net(), "mm²"],
        ["Střižná délka", "l = lₒ + lᵢ", outer + inner, "mm"],
        ["Střižná síla", "F = k·l·t·τ", F, "kN"],
        ["Stírací síla (odhad 10 %)", "0,1F", F * 0.1, "kN"],
        ["Vyhazovací síla (odhad 3 %)", "0,03F", F * 0.03, "kN"],
        ["Střižná vůle celková (kv 0,05)", "v = 0,05t", 0.05 * c.t, "mm"],
      ];
    const v=opts.kv*c.t;
      r[5] = ["Celková střižná vůle", "v = kv·t", v, "mm"];
      r.push(
        ["Střižná práce (odhad)", "W = 0,6·F·t", 0.6 * F * c.t, "J"],
        ["Mezera vodicích lišt", "B + vůle", l.B + opts.guide, "mm"],
        ["Využití materiálu", "η = S výrobků / S polotovaru", l.eta, "%"],
      );
      let sx = 0,
        sy = 0,
        L = 0;
      for (let g of geom()) {
        for (let [a, b] of edges(g.p)) {
          let w = Math.hypot(a[0] - b[0], a[1] - b[1]);
          L += w;
          sx += w * ((a[0] + b[0]) / 2 + contourStation() * l.P);
          sy += (w * (a[1] + b[1])) / 2;
        }
        for (const [i,h] of g.h.entries()) {
          let w = 2 * Math.PI * h.r;
          L += w;
          sx += w * (h.x+stationOf(i)*l.P);
          sy += w * h.y;
        }
      }
      if (L) {
        r.push(
          ["Těžiště sil X (bez ostřihu)", "Σ(li·xi)/Σli", sx / L, "mm"],
          ["Těžiště sil Y (bez ostřihu)", "Σ(li·yi)/Σli", sy / L, "mm"],
        );
      }
      return r;
    };
    function calcTable() {
      if (planIssues().length||toolingIssue()) return warnings();
      if (practice()) return answerTable();
      let rows = calcRows();
      return (
        forcePlot() +
        `<table><tr><th>Veličina</th>${detail === "full" ? "<th>Vzorec / dosazení</th>" : ""}<th>Výsledek</th></tr>${rows.map((r, i) => `<tr><td>${r[0]}</td>${detail === "full" ? `<td>${r[1]}${i === 2 ? `<br>${c.k} × ${f(rows[1][2])} × ${c.t} × ${f(shearStress())} / 1000` : i === 5 ? `<br>${opts.kv} × ${c.t}` : i === 3 ? `<br>0,1 × ${f(rows[2][2])}` : i === 4 ? `<br>0,03 × ${f(rows[2][2])}` : ""}</td>` : ""}<td>${f(r[2])} ${r[3]}</td></tr>`).join("")}</table>`
      );
    };
    function strength28() {
      let a = opts.strength || { E: 210000, L: 20, n: 2, allow: 800 };
      return `<p>Model: kruhový střižník, kloubové uložení na obou koncích (účinná délka L). Vstupy musí ověřit konstruktér.</p><table><tr><th>Otvor</th><th>Tlak MPa</th><th>Eulerova síla / n [kN]</th><th>Kontrola</th></tr>${G.holes
        .map((h) => {
          let d = 2 * h.r,
            F = c.k * c.t * shearStress() * Math.PI * d,
            p = F / ((Math.PI * d * d) / 4),
            crit =
              (Math.PI ** 2 * a.E * Math.PI * d ** 4) / 64 / a.L ** 2 / a.n;
          return `<tr><td>Ø${f(d)}</td><td>${f(p)}</td><td>${f(crit / 1000)}</td><td>${p <= a.allow && F <= crit ? "Vyhovuje modelu" : "Nevyhovuje"}</td></tr>`;
        })
        .join("")}</table>`;
    }
