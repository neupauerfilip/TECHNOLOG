// Feed +X. The leading edge is already free. Each bite cuts one longitudinal
// edge and the rear transverse edge of the removed rectangle.
function trimEdges() {
  const { P, B } = layout(),
    t = c.trim;
  return Array.from({ length: c.cutter }, (_, i) => [
    {
      name: "Ostřih " + (i + 1) + " · podélně",
      length: P,
      x: P / 2,
      y: i ? t : B - t,
    },
    {
      name: "Ostřih " + (i + 1) + " · příčně",
      length: t,
      x: 0,
      y: i ? t / 2 : B - t / 2,
    },
  ]).flat();
}
function trimControls() {
  return `<div class="row"><label>Ostřihovač<select id="cutter" onchange="setTrim(+this.value,c.trim)">${["Bez ostřihu", "Horní okraj", "Oba okraje"].map((name, i) => `<option value="${i}" ${c.cutter === i ? "selected" : ""}>${name}</option>`).join("")}</select></label>
 <label>Hloubka [mm]<input type="number" step="any" min=".01" value="${c.trim}" onchange="setTrim(c.cutter,+this.value)"></label></div>
 <small>Obdélníkový ostřih přes jeden krok. Změna upraví pás a obnoví dorazy a akce. Rozměry jsou uživatelské.</small>`;
}
function setTrim(count, depth) {
  if (![0, 1, 2].includes(count) || !Number.isFinite(depth) || depth <= 0)
    return render();
  if (protectedGroup(manual) || manual.mode === "reverse") {
    alert(
      "Pro změnu ostřihu zvolte skupinu bez zámků a vazeb s jedním průchodem.",
    );
    return render();
  }
  const shift = (count === 2 ? depth : 0) - (c.cutter === 2 ? c.trim : 0);
  manual.B += count * depth - c.cutter * c.trim;
  for (const p of manual.parts) p.y += shift;
  c.cutter = count;
  c.trim = depth;
  clearHistory();
  suggestPlans();
  applyPlan();
  render();
}
function trimDrawing(v, X, Y, scale) {
  if (!c.cutter) return "";
  const { P, B } = layout();
  return Array.from({ length: c.cutter }, (_, i) => {
    const top = i ? c.trim : B;
    return (
      v.cuts
        .map(
          (j) =>
            `<rect x="${X(v.shift - j * P)}" y="${Y(top)}" width="${P * scale}" height="${c.trim * scale}" fill="white"/>`,
        )
        .join("") +
      `<rect x="${X(0)}" y="${Y(top)}" width="${P * scale}" height="${c.trim * scale}" stroke="#cb6419" fill="#ffb24a" fill-opacity=".26"/>`
    );
  }).join("");
}
function fixedContact(v) {
  const step = layout().P;
  return (
    c.cutter > 0 &&
    (v.shift === 0 || v.cuts.includes(Math.round(v.shift / step) - 1))
  );
}
