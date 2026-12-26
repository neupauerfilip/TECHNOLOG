const past = [],
  future = [];
let moveStep = 1;
function clearHistory() {
  past.length = future.length = 0;
}
function snapshot() {
  return structuredClone({
    manual,
    chosenPart,
    m: c.m,
    b: c.b,
    actions,
    stops,
    cursor,
  });
}
function remember(state) {
  past.push(state);
  if (past.length > 60) past.shift();
  future.length = 0;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const state = from.pop();
  ({ manual, chosenPart, actions, stops, cursor } = state);
  Object.assign(c, {
    m: state.m,
    b: state.b,
    a: manual.parts[0].a,
    mode: manual.mode,
  });
  suggestPlans();
  render();
}
function edit(change, reset = true) {
  remember(snapshot());
  change(manual, manual.parts[chosenPart]);
  if (reset) {
    if (manual.mode === "reverse" && manual.parts.length !== 2)
      manual.mode = "single";
    applyPlan();
  }
  render();
}
function selectPlan(i) {
  if (manual.parts.some((p) => p.locked)) return;
  edit(() => {
    manual = structuredClone(variants[i]);
    chosenPart = 0;
  });
}
function duplicate(z, p) {
  if (z.mode === "reverse") z.mode = "double";
  const q = partAt(p.a, 0, 0);
  const x = Math.max(...z.parts.map((t) => t.x + partAt(t.a, 0, 0).w)) + c.m;
  z.parts.push({ ...p, x, locked: false });
  z.P = Math.max(z.P, x + q.w + c.m / 2);
  chosenPart = z.parts.length - 1;
}
function fitGroup(z) {
  const parts = z.parts.map((t) => partAt(t.a, t.x, t.y));
  z.P =
    Math.max(...parts.map((p) => p.x + p.w)) +
    Math.max(0, c.m - Math.min(...parts.map((p) => p.x)));
  z.B =
    Math.max(...parts.map((p) => p.y + p.height)) +
    c.b +
    (c.cutter ? c.trim : 0);
}
function changeNumber(k, value) {
  if (!value || !Number.isFinite(+value) || Math.abs(+value) > 1e6)
    return render();
  const v = +value;
  if (
    (["P", "B", "move", "angle"].includes(k) && v < 0.01) ||
    (["m", "b"].includes(k) && v < 0)
  )
    return render();
  if (k === "move") {
    moveStep = v;
    return;
  }
  if (k === "angle") {
    angleStep = Math.min(180, Math.max(1, v));
    suggestPlans();
    return render();
  }
  edit((z, p) => {
    if (["m", "b"].includes(k)) {
      c[k] = v;
      suggestPlans();
    } else if (["P", "B"].includes(k)) z[k] = v;
    else if (!p.locked) p[k] = k === "a" ? ((v % 360) + 360) % 360 : v;
  });
}
function planIssues() {
  const z = current(),
    errors = validPlan();
  if (
    (stockMode === "strip" && z.B > opts.stripWidth) ||
    (stockMode === "sheet" && z.B > c.W)
  )
    errors.push("Pás je příliš široký");
  if (stockMode !== "coil" && z.P > c.L) errors.push("Perioda přesahuje délku");
  return errors;
}
function feedback() {
  const errors = planIssues(),
    z = current();
  return `<div class="feedback ${errors.length ? "bad" : ""}"><strong>${errors.length ? "⚠ " + errors.join(" · ") : "✓ Okraje a můstky v pořádku"}</strong><b>Využití &nbsp; ${errors.length ? "—" : f(score(z)) + " %"}</b></div>`;
}
function nestRender() {
  const z = current(),
    p = z.parts[chosenPart],
    locked = p.locked ? "disabled" : "",
    fixed = z.parts.some((t) => t.locked);
  const num = (k, label, value, disabled = "") =>
    `<label>${label}<input id="num-${k}" type="number" step="${k === "a" ? angleStep : ["x", "y"].includes(k) ? moveStep : "any"}" value="${+value.toFixed(5)}" ${disabled} onchange="changeNumber('${k}',this.value)"></label>`;
  $("content").innerHTML = `
 <div class="bar"><h2>Nástřihový plán</h2><div class="row"><button ${past.length ? "" : "disabled"} onclick="restore(past,future)">↶ Zpět</button><button ${future.length ? "" : "disabled"} onclick="restore(future,past)">↷ Znovu</button><button class="primary" onclick="save()">Uložit projekt</button></div></div>
 <div class="editor"><div><div class="bar"><b>${esc(G.name || "Ukázkový díl")} · ${z.parts.length} ks ve skupině</b><button onclick="fullNest=!fullNest;render()">${fullNest ? "Detail skupiny" : "Náhled pásu"}</button></div>
 ${nestSVG(fullNest)}<div id="feedback">${feedback()}</div>
 <small>Táhněte díl myší nebo prstem. Souřadnice určují levý dolní roh obálky v mm. Změna geometrie obnoví cyklus a dorazy.</small>
 <h3>Automatické varianty</h3>
 <div class="row">${variants.map((v, i) => `<button ${fixed ? "disabled" : ""} onclick="selectPlan(${i})">${["Jedna řada", "Dvě řady", "Druhý průchod 180°"][i]} · ${f(score(v))} %</button>`).join("")}<button ${fixed ? "disabled" : ""} onclick="edit(()=>{chosenPart=0;optimize()})">Nejlepší využití</button></div>
 <p><small>${fixed ? "Pro nahrazení skupiny odemkněte všechny díly. " : ""}Druhý průchod je orientační. Registrace po otočení není ověřená.</small></p></div>
 <aside><div class="bar"><select aria-label="Výstřižek" onchange="chosenPart=+this.value;render()">${z.parts.map((t, i) => `<option value="${i}" ${i === chosenPart ? "selected" : ""}>Díl ${i + 1}${t.locked ? " · zámek" : ""}</option>`).join("")}</select><button onclick="edit((z,p)=>p.locked=!p.locked,false)">${locked ? "Odemknout" : "Zamknout"}</button></div>
 <div class="fields">${num("x", "X [mm]", p.x, locked)}${num("y", "Y [mm]", p.y, locked)}${num("a", "Úhel [°]", p.a, locked)}<button ${locked} onclick="changeNumber('a',String(${p.a}+90))">↻ 90°</button>
 <button ${locked} onclick="changeNumber('a',String(Math.round(${p.a}/90)*90))">Na osy</button><button ${locked} onclick="changeNumber('y',String(c.b+(c.cutter===2?c.trim:0)))">K okraji</button>
 <button class="primary" onclick="edit(duplicate)">+ Kopie</button><button ${locked || z.parts.length === 1 ? "disabled" : ""} onclick="edit(z=>{z.parts.splice(chosenPart,1);chosenPart=0})">Odebrat</button></div>
 <h3>Pás a skupina</h3><div class="fields">${num("P", "Perioda [mm]", z.P)}${num("B", "Šířka [mm]", z.B)}${num("m", "Můstek [mm]", c.m)}${num("b", "Okraj [mm]", c.b)}${num("move", "Posuv [mm]", moveStep)}${num("angle", "Krok úhlu [°]", angleStep)}</div>
 <button onclick="edit(fitGroup)">Přizpůsobit pás skupině</button></aside></div>`;
  const svg = $("nestCanvas");
  let drag;
  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  }
  svg.onpointerdown = (e) => {
    const g = e.target.closest("[data-part]");
    if (!g || drag) return;
    const before = snapshot();
    chosenPart = +g.dataset.part;
    drag = { id: e.pointerId, start: point(e), before };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const t = z.parts[chosenPart],
      orig = drag.before.manual.parts[chosenPart];
    if (t.locked) return;
    const pt = point(e),
      snap = (d) => Math.round(d / moveStep) * moveStep;
    t.x = orig.x + snap(pt.x - drag.start.x);
    t.y = orig.y + snap(drag.start.y - pt.y);
    drag.changed = t.x !== orig.x || t.y !== orig.y;
    const tmp = document.createElement("div");
    tmp.innerHTML = nestSVG(fullNest);
    svg.innerHTML = tmp.firstChild.innerHTML;
    $("feedback").innerHTML = feedback();
    for (const k of ["x", "y", "a"]) $("num-" + k).value = +t[k].toFixed(5);
  };
  svg.onpointerup = svg.onpointercancel = (e) => {
    if (e.pointerId !== drag?.id) return;
    if (e.type === "pointercancel") manual = drag.before.manual;
    else if (drag.changed) {
      remember(drag.before);
      applyPlan();
    }
    drag = null;
    render();
  };
}
