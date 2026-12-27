function strategyCard(z, i, best, fixed) {
  const s = stock(z),
    p = feedPattern(z);
  const issue =
    validPlan(z)[0] ||
    (z.mode === "reverse" && reverseRegistration(z).error) ||
    (!s.pieces && "Nevychází ani jedna skupina.");
  const warning =
    issue ||
    toolingIssue(z) ||
    (i === best ? "✓ Doporučeno podle využití" : i >= 2 ? "Ověř druhé ustavení" : "");
  return `<button ${fixed} onclick="pickRow(${i})">${nestSVG(false, z, true)}<span>${["Jedna řada", "Dvě řady", "Jedna řada · dva průchody", "Dvě řady · dva průchody"][i]}<br><b>${issue ? "Nevyhovuje" : practice() ? "" : f(s.eta) + " %"}</b><br><small>Šířka ${f(z.B)} · krok ${f(p.step)} mm<br>${issue ? "—" : s.pieces} ks${s.continuous ? " / skupinu" : ""} · průchody ${p.passes}<br>Obvodové střižníky ${p.tools.length}</small><br>${esc(warning)}</span></button>`;
}
function reversePreview(z) {
  if (z.mode !== "reverse") return "";
  const r = reverseRegistration(z);
  if (r.error || validPlan(z).length) return "";
  return `<div class="replay"><strong>Dva průchody stejným nástrojem</strong><input aria-label="Poloha pásu" type="range" min="0" max="${2 * r.groups + 1}" value="0" oninput="showPass(+this.value)"><div id="passStage">${passFrame(z, r, 0)}</div></div>`;
}
function showPass(n) {
  $("passStage").innerHTML = passFrame(manual, reverseRegistration(manual), n);
}
function passFrame(z, r, n) {
  const flipped = n > r.groups,
    done = flipped ? n - r.groups - 1 : n;
  const tool = z.parts[0],
    shape = partAt(tool.a, tool.x, tool.y);
  // Reuse a single SVG outline, including the holes, for both feeds.
  const holes = shape.h
    .map((h) =>
      holeSVG(
        h,
        (x) => x,
        (y) => z.B - y,
        1,
        'fill="#dbe7f0"',
      ),
    )
    .join("");
  const run = (start, count, color) =>
    Array.from(
      { length: Math.min(count, 500) },
      (_, j) =>
        `<use href="#dieOutline" x="${start + j * z.P}" fill="${color}"/>`,
    ).join("");
  const old = flipped
    ? `<g transform="translate(${r.length} ${z.B}) rotate(180)">${run(r.start, r.groups, "white")}</g>`
    : "";
  return `<p>${flipped ? "2. průchod po otočení o 180°" : "1. průchod"} · ${done} / ${r.groups} · od čela ${f(flipped ? r.second : r.start)} mm${r.groups > 500 ? " · zobrazeno prvních 500 poloh na průchod" : ""}</p>
 <svg viewBox="0 0 ${r.length} ${z.B}"><defs><g id="dieOutline"><polygon points="${shape.p.map(([x, y]) => [x, z.B - y]).join(" ")}" stroke="#146088" stroke-width=".5"/>${holes}</g></defs><rect width="100%" height="100%" fill="#dbe7f0"/>${old}${run(flipped ? r.second : r.start, done, "#6ddbc0")}</svg>`;
}
function manualStart() {
  if (protectedGroup(manual) && !confirm("Začít novou skupinu bez vazeb?"))
    return;
  edit(() => {
    manual = plan("single", 0);
    manual.autoP = manual.autoB = true;
    chosenPart = 0;
    fullNest = false;
    selectedParts.clear();
  });
}
function measuredBorder(z) {
  const parts = z.parts.map((p) => box(p));
  return Math.min(
    ...parts.map((p) =>
      Math.min(
        p.y - (c.cutter === 2 ? c.trim : 0),
        z.B - p.y - p.h - (c.cutter ? c.trim : 0),
      ),
    ),
  );
}
function downstream() {
  if (opts.customCycle) {
    cursor = 0;
    placing = "";
    opts.review = true;
    return;
  }
  resetCycle();
}
function flagCycle() {
  opts.customCycle = true;
  queueDraft();
}
function axisLink(next, p, base, kind, from, to, value) {
  const a = partAt(base.a, base.x, base.y),
    b = partAt(p.a, p.x, p.y);
  if (kind === "bridge") {
    if (separation(a.p, b.p) + 1e-7 < Math.max(c.m, value))
      throw Error("Pohyb by porušil nastavený můstek.");
    return;
  }
  const h = a.h[from],
    k = b.h[to];
  if (!h || !k || h.axis || k.axis) throw Error("Zvol čísla kruhových otvorů.");
  const theta = Math.atan2(k.y - h.y, k.x - h.x);
  const r = kind === "tangent" ? h.r + k.r : 0;
  next.x += h.x + r * Math.cos(theta) - k.x;
  next.y += h.y + r * Math.sin(theta) - k.y;
}

function buildArray(rows, columns) {
  if (
    !Number.isInteger(rows) ||
    !Number.isInteger(columns) ||
    rows < 1 ||
    columns < 1 ||
    rows * columns > 100
  )
    return alert("Zadej 1 až 100 dílů celkem.");
  if (protectedGroup(manual)) return alert("Nejdřív uvolni vazby a zámky.");
  if (
    manual.parts.length > 1 &&
    !confirm("Přerovnat skupinu do pravidelných řad?")
  )
    return;
  edit((z, t) => {
    const base = plan("single", t.a),
      q = box(t);
    const parts = Array.from({ length: rows * columns }, (_, i) => ({
      a: t.a,
      x: c.m / 2 + Math.floor(i / rows) * base.P,
      y: base.parts[0].y + (i % rows) * (q.h + Math.max(0.001, c.m)),
    }));
    Object.assign(z, {
      mode: rows > 1 ? "double" : "single",
      parts,
      autoP: true,
      autoB: true,
    });
    chosenPart = 0;
    selectedParts.clear();
    edgePick = null;
    fullNest = false;
  });
}
function arrayControls(z) {
  const step = feedPattern(z).step;
  return `<details><summary>Řady, kopie a posuv</summary>
 <div class="fields"><label>Počet řad<input id="rows" type="number" step="1" min="1" value="1"></label><label>Dílů na řadu<input id="cols" type="number" step="1" min="1" value="${z.parts.length}"></label></div>
 <button onclick="buildArray(+$('rows').value,+$('cols').value)">Vytvořit pole</button>
 <label>Krok podávání (mm)<input type="number" min=".01" step="any" value="${step}" onchange="setBite(+this.value)"></label>
 <small>Krok platí pro shodné posunuté díly. Změní i délku skupiny.</small></details>`;
}
function saveLayout() {
  const z = structuredClone(manual);
  (opts.savedPlans ??= []).push(z);
  render();
  queueDraft();
}
function restoreLayout(i) {
  const z = opts.savedPlans[i];
  if (
    !z ||
    (protectedGroup(manual) && !confirm("Nahradit skupinu i s vazbami?"))
  )
    return;
  edit(() => {
    manual = structuredClone(z);
    chosenPart = 0;
    fullNest = false;
    edgePick = null;
    selectedParts.clear();
  });
}
function savedLayouts() {
  return `<details><summary>Moje varianty (${opts.savedPlans?.length || 0})</summary><button onclick="saveLayout()">Uložit rozložení</button>${(opts.savedPlans || []).map((z, i) => `<button onclick="restoreLayout(${i})">V${i + 1} · ${z.parts.length} ks · ${f(z.B)} mm ${practice() ? "" : canUse(z) ? f(score(z)) + " %" : "Nevyhovuje"}</button>`).join("")}</details>`;
}
