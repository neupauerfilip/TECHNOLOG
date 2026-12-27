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
 ${c.cutter ? `<label>A · délka (mm)<input type="number" id="trimA" min=".01" step="any" value="${layout().P}" onchange="setBite(+this.value)"></label>` : ""}
 <label>B · hloubka (mm)<input type="number" step="any" min=".01" value="${c.trim}" onchange="setTrim(c.cutter,+this.value)"></label></div>
 <small>Vlastní A × B. Délka A určuje krok. Změna obnoví dorazy.</small>`;
}
function setTrim(count, depth) {
  if (![0, 1, 2].includes(count) || !Number.isFinite(depth) || depth <= 0)
    return render();
  if (
    manual.parts.some(
      (p) =>
        p.locked ||
        (p.link && !["parallel", "square", "angle"].includes(p.link.kind)),
    ) ||
    manual.mode === "reverse"
  ) {
    alert(
      "Pro změnu ostřihu zvolte skupinu bez zámků a vazeb s jedním průchodem.",
    );
    return render();
  }
  const shift = (count === 2 ? depth : 0) - (c.cutter === 2 ? c.trim : 0);
  manual.B += count * depth - c.cutter * c.trim;
  for (const p of manual.parts) p.y += shift;
  if (opts.customCycle && count !== c.cutter) {
    if (!confirm("Změna ostřihovače obnoví dorazy a časování. Pokračovat?")) {
      manual.B -= count * depth - c.cutter * c.trim;
      for (const p of manual.parts) p.y -= shift;
      return render();
    }
    opts.customCycle = false;
  }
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

// A continuous rectangular notch must span exactly one feed.
function setBite(length) {
  const z = structuredClone(manual),
    { step, tools } = feedPattern(z);
  if (
    !Number.isFinite(length) ||
    length < 0.01 ||
    length > 1e6 ||
    z.mode === "reverse" ||
    protectedGroup(z)
  ) {
    alert("Zadej kladnou délku u volné skupiny s jedním průchodem.");
    return render();
  }
  const repetitions = z.parts.length / tools.length;
  for (const part of z.parts) {
    const origin = tools.find(
      (p) =>
        Math.abs(p.a - part.a) < 1e-6 &&
        Math.abs(p.y - part.y) < 1e-6 &&
        Math.abs((part.x - p.x) / step - Math.round((part.x - p.x) / step)) <
          1e-6,
    );
    if (origin)
      part.x += Math.round((part.x - origin.x) / step) * (length - step);
  }
  z.P = length * repetitions;
  z.autoP = false;
  if (
    validPlan(z).length ||
    Math.abs(feedPattern(z).step - length) > 1e-6 ||
    !stock(z).pieces
  ) {
    alert("Tento krok nevyhovuje. Zkontroluj můstek a délku pásu.");
    return render();
  }
  edit(() => (manual = z));
}
