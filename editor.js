const past = [],
  future = [];
let moveStep = 1;
function clearHistory() {
  selectedParts.clear()
  past.length = future.length = 0;
}
function snapshot() {
  return structuredClone({
    manual,
    chosenPart,
    guide: opts.guide,feedError:opts.feedError,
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
  const state = from.pop();
  if (state.stockChange) {
    to.push({...snapshot(),stockChange:coilSettings()});
    const {stockMode:mode,L,...settings}=state.stockChange;
    stockMode=mode;
    c.L=L;
    Object.assign(opts,settings);
    queueDraft();
  } else to.push(snapshot());
  ({ manual, chosenPart, actions, stops, cursor } = state);
  if(state.guide!=null)Object.assign(opts,{guide:state.guide,feedError:state.feedError});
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
  const previous = snapshot();
  try {
    change(manual, manual.parts[chosenPart]);
    solveLinks(manual);
    adjustEnvelope(manual,previous.manual)
    if(previous.manual.parts.length!==manual.parts.length)selectedParts.clear()

  } catch (e) {
    manual = previous.manual;
    chosenPart = previous.chosenPart;
    alert(e.message);
    render();
    return;
  }
  remember(previous);
  if (reset) {
    if (manual.mode === "reverse" && manual.parts.length !== 2)
      manual.mode = "single";
    applyPlan();
  }
  render();
}
function selectPlan(i) {
  if (protectedGroup(manual)) return;
  edit(() => {
    manual = structuredClone(variants[i]);
    chosenPart = 0;
  });
}
function duplicate(z, p) {
  if (z.mode === "reverse") z.mode = "double";
  const q = partAt(p.a,0,0,p.flip);
  const x = Math.max(...z.parts.map((t) => t.x + partAt(t.a,0,0,t.flip).w)) + c.m;
  z.parts.push({ x, y: p.y, a: p.a, locked: false });
  z.P = Math.max(z.P, x + q.w + c.m / 2);
  chosenPart = z.parts.length - 1;
}
function fitGroup(z) {
  const parts = z.parts.map((t) => partAt(t.a,t.x,t.y,t.flip));
  z.P =
    Math.max(...parts.map((p) => p.x + p.w)) +
    Math.max(0, Math.max(.001,c.m) - Math.min(...parts.map((p) => p.x)));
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
    angleStep = Math.min(180, Math.max(0.1, v));
    suggestPlans();
    return render();
  }
  edit((z, p) => {
    if (["m", "b"].includes(k)) {
      c[k] = v;
      suggestPlans();
    } else if (["P", "B"].includes(k)){ z[k] = v; z["auto"+k]=false }
    else if (!p.locked) p[k] = k === "a" ? ((v % 360) + 360) % 360 : v;
  });
}
function planIssues() {
  const z = current(),
    errors = validPlan();
  const available = stock(z);
  if (!available.strips&&!stripMismatch(z)) errors.push("Pás je příliš široký");
  if (!available.groups) errors.push("Po odečtení odpadu se skupina nevejde");
  if (!c.material?.trim()) errors.push("Doplňte materiál");
  if (z.mode === "reverse") {
    const r = reverseRegistration(z);
    if (r.error&&!errors.length) errors.push(r.error);
  }
  if ((opts.minT && c.t < opts.minT) || (opts.maxT && c.t > opts.maxT))
    errors.push("Tloušťka je mimo rozsah materiálu");
  return errors;
}
// Both editors use the same remedy. Keep the two poses exactly as drawn.
function coilOptions(z) {
  const count = feedPattern({...z, mode:"double"}).tools.length;
  const fixed = !opts.fitStock && Math.abs(opts.stripWidth-z.B)>1e-6;
  return `<div class="coilOptions">
    <strong>Svitek · 2 průchody</strong>
    <p>Po prvním průchodu je potřeba pás otočit o 180°. Jak budeš podávat plech?</p>
    <form class="row" onsubmit="event.preventDefault();resolveCoil(true)">
      <label>Délka jednoho pásu (mm) <input id="cutLength" type="number" step="any" min="0.01" required value="${c.L}"></label>
      <button class="primary" id="cutStrip">Použít pás šířky ${f(z.B)} mm · 2 průchody</button>
    </form>
    <small>Jedna sada střižníků. ${fixed?`Zadaná šířka svitku je ${f(opts.stripWidth)} mm. Potvrzením nastavíš šířku odděleného pásu na ${f(z.B)} mm. Ověř dostupnou šířku.`:"Zadej délku odstřiženého kusu, ne celého svitku."}</small>
    <p><button id="keepCoil" onclick="resolveCoil(false)">Nechat svitek · 1 průchod</button>
    ${count>1 ? "Obě polohy se stříhají současně. Povolíš 2 kusy na zdvih a dva obvodové střižníky." : "Jeden kus na zdvih bez otáčení pásu."}</p>
    <small>Rozmístění dílů zůstane stejné. ${opts.customCycle?"Ruční dorazy a časování zkontroluj po změně.":""}</small>
  </div>`;
}
function coilSettings() {
  return {stockMode,L:c.L,fitStock:opts.fitStock,limit:opts.limit,review:opts.review};
}
function resolveCoil(cut) {
  if (stockMode!=="coil" || manual.mode!=="reverse") return;
  const length=$("cutLength").valueAsNumber;
  if (cut && (!(length>0) || !Number.isFinite(length))) return;
  remember({...snapshot(),stockChange:coilSettings()});
  if (cut) {
    stockMode="strip";
    c.L=length;
    if (Math.abs(opts.stripWidth-manual.B)>1e-6) opts.fitStock=true;
  } else {
    manual.mode="double";
    delete manual.across;
    delete manual.rowGap;
    const tools=feedPattern(manual).tools.length;
    if (tools>(opts.limit||1)) opts.limit=tools;
  }
  suggestPlans();
  applyPlan();
  render();
  queueDraft();
}
function feedback() {
  const errors = planIssues(),
    z = current();
  if (stockMode==="coil" && z.mode==="reverse") {
    const other=errors.filter(message=>message!==reverseRegistration(z).error);
    return `<p>${patternSummary(z)} · nejmenší mezera ${f(nearestContours(z))} mm</p>
      ${other.length?`<p class="feedback bad">${esc(other.join(" · "))}</p>`:""}${coilOptions(z)}`;
  }
  return `${guideSummary(z)}${errors.length ? "" : stockSummary() + registrationText(z)}<p>${patternSummary(z)} · okraj ${f(measuredBorder(z))} mm · nejmenší mezera ${f(nearestContours(z))} mm</p>${toolingIssue(z) ? '<p class="feedback bad">' + toolingIssue(z) + "</p>" : ""}<div class="feedback ${errors.length ? "bad" : ""}"><strong>${errors.length ? "⚠ " + errors.join(" · ") : limits(z).missing.length?"Vedení nezkontrolováno":inspectStrip(z).warning?"Potvrzené varování":"✓ Okraje a můstky v pořádku"}</strong><b>Využití &nbsp; ${errors.length || practice() ? "—" : f(score(z)) + " %"}</b></div>`;
}
function nestRender() {
  const z = current()
  for(const i of selectedParts)if(!z.parts[i]||z.parts[i].locked)selectedParts.delete(i)
  const p = z.parts[chosenPart],
    locked = p.locked ? "disabled" : "",
    fixed = protectedGroup(z);
  const num = (k, label, value, disabled = "") =>
    `<label>${label}<input id="num-${k}" type="number" step="${k === "a" ? angleStep : ["x", "y"].includes(k) ? moveStep : "any"}" value="${+value.toFixed(5)}" ${disabled} onchange="changeNumber('${k}',this.value)"></label>`;
  $("content").innerHTML = `
 <div class="bar"><h2>Nástřihový plán</h2><div class="row"><button ${past.length ? "" : "disabled"} onclick="restore(past,future)">↶ Zpět</button><button ${future.length ? "" : "disabled"} onclick="restore(future,past)">↷ Znovu</button><button class="primary" onclick="save()">Uložit projekt</button></div></div>
 <div class="editor"><div><div class="bar"><b>${esc(G.name || "Ukázkový díl")} · ${z.parts.length} ks ve skupině</b><button onclick="fullNest=!fullNest;render()">${fullNest ? "Detail skupiny" : "Náhled pásu"}</button></div>
 <div class="row"><button onclick="zoomPlan(0.8)">＋</button><button onclick="zoomPlan(1.25)">−</button><button onclick="render()">Celý pohled</button><small>Posun tažením pozadí</small></div>
 ${selectionControls(z)}
 ${rowSwitch(z)}${pairTools(z)}${guideControls(z)}${spacingFields(z)}<div id="widthChoice">${widthChoice(z)}</div>${nestSVG(fullNest)}<div id="feedback">${feedback()}</div>${reversePreview(z)}
 <small>Táhněte díl myší nebo prstem. Souřadnice určují levý dolní roh obálky v mm. Změna geometrie obnoví cyklus a dorazy.</small>
 <p class="row"><label><input type="checkbox" ${opts.snap ? "checked" : ""} onchange="opts.snap=this.checked"> Přichytit obálky do 1 mm</label>
 <button ${z.mode === "reverse" || z.parts.every((t) => t.locked) ? "disabled" : ""} onclick="compact()">Přerovnat odemčené díly</button></p><h3>Automatické varianty</h3>${planOptions()}
 <div class="row">${variants.map((v, i) => `<button ${fixed || (stockMode==="coil" && v.mode==="reverse") ? "disabled" : ""} onclick="selectPlan(${i})">${["Jedna řada", "Dvě řady", "Otočení v jedné řadě", "Dvě řady · dva průchody"][i]} ${stockMode==="coil" && v.mode==="reverse" ? "· jen pro oddělený pás" : practice() ? "" : "· " + f(score(v)) + " %"}</button>`).join("")}<button ${fixed ? "disabled" : ""} onclick="edit(()=>{chosenPart=0;optimize()})">Doporučit podle limitu</button></div>
 <p><small>${fixed ? "Pro nahrazení skupiny odemkněte díly a zrušte vazby. " : ""}Druhý průchod je orientační. Registrace po otočení není ověřená.</small></p></div>
 <aside><div class="bar"><select aria-label="Výstřižek" onchange="chosenPart=+this.value;render()">${z.parts.map((t, i) => `<option value="${i}" ${i === chosenPart ? "selected" : ""}>Díl ${i + 1}${t.locked ? " · zámek" : ""}</option>`).join("")}</select><button onclick="edit((z,p)=>p.locked=!p.locked,false)">${locked ? "Odemknout" : "Zamknout"}</button></div>
 <div class="fields">${num("x", "X [mm]", p.x, locked)}${num("y", "Y [mm]", p.y, locked)}${num("a", "Úhel [°]", p.a, locked)}<button ${locked} onclick="changeNumber('a',String(${p.a}+90))">↻ 90°</button>
 <button ${locked} onclick="changeNumber('a',String(Math.round(${p.a}/90)*90))">Na osy</button><button ${locked} onclick="changeNumber('y',String(c.b+(c.cutter===2?c.trim:0)))">K okraji</button>
 <button class="primary" onclick="edit(duplicate)">+ Kopie</button><button ${locked || z.parts.length === 1 ? "disabled" : ""} onclick="edit(removePart)">Odebrat</button></div>
 ${linkPanel(z, p)}<h3>Pás a skupina</h3><div class="fields">${num("P", "Perioda [mm]", z.P)}${num("B", "Šířka [mm]", z.B)}${num("m", "Můstek [mm]", c.m)}${num("b", "Okraj [mm]", c.b)}${num("move", "Posuv [mm]", moveStep)}${num("angle", "Krok úhlu [°]", angleStep)}</div>
 <button onclick="edit(fitGroup)">Přizpůsobit pás skupině</button></aside></div>`;
  if(guided) $("content").innerHTML=guidePlan(z,p,num);
  const svg = $("nestCanvas");
  let drag;
  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  }
  svg.onpointerdown = (e) => {
    const g = e.target.closest("[data-part]");
    if (drag) return;
    if(e.target.closest("[data-width]")){
      if(z.mode==="reverse"&&protectedGroup(z))return alert("Nejdřív uvolni zámky a vazby.");
      drag={id:e.pointerId,width:true,startY:e.clientY,scale:svg.getScreenCTM().d,before:snapshot()};
      svg.setPointerCapture(e.pointerId);
      return;
    }
    if (!g) {
      drag = { id: e.pointerId, pan: true, x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
      return;
    }
    const index=+g.dataset.part
    if(e.ctrlKey||e.shiftKey){togglePart(index);return}
    if(!selectedParts.has(index))selectedParts.clear()
    const before = snapshot();
    chosenPart = index;
    drag = {
      id: e.pointerId,
      start: point(e),
      rotate: e.target.hasAttribute("data-rotate"),
      before,
    };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.pan) {
      const view = svg.viewBox.baseVal;
      view.x -= (e.clientX - drag.x) / svg.getScreenCTM().a;
      view.y -= (e.clientY - drag.y) / svg.getScreenCTM().d;
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }
    if(drag.width){
      const before=drag.before.manual;
      const next=Math.max(.01,before.B+(e.clientY-drag.startY)/drag.scale);
      Object.assign(z,structuredClone(before));
      if(Math.abs(next-before.B)>1e-7){
        z.B=next;
        z.autoB=false;
        if(z.mode==="reverse")mirrorRow(z,0);
      }
      drag.changed=z.B!==before.B;
      const tmp=document.createElement("div");
      tmp.innerHTML=nestSVG(false);
      svg.innerHTML=tmp.firstChild.innerHTML;
      svg.setAttribute("viewBox",tmp.firstChild.getAttribute("viewBox"));
      $("num-B").value=+z.B.toFixed(5);
      if($("autoB"))$("autoB").checked=!!z.autoB;
      refreshSpacing(z);
      $("feedback").innerHTML=feedback();
      if($("repeatPreview"))$("repeatPreview").innerHTML=groupStrip(z);
      return;
    }
    if((guided&&z.autoB)||acrossRows(z)) Object.assign(z,structuredClone(drag.before.manual))
    const t = z.parts[chosenPart],
      orig = drag.before.manual.parts[chosenPart];
    if (t.locked) return;
    const pt = point(e),
      snap = (d) => opts.freeMove?d:Math.round(d / moveStep) * moveStep;
    let snapped=false;
    if (drag.rotate) {
      const q = box(orig),
        cx = q.x + q.w / 2,
        cy = drag.before.manual.B - q.y - q.h / 2;
      const angle = (p) => Math.atan2(cy - p.y, p.x - cx);
      t.a =
        (orig.a + 720 + ((angle(pt) - angle(drag.start)) * 180) / Math.PI) %
        360;
      t.a=snapAngle(t.a,z,t)
      const rotated = box(t);
      t.x = cx - rotated.w / 2;
      t.y = drag.before.manual.B - cy - rotated.h / 2;
    } else {
      t.x = orig.x + snap(pt.x - drag.start.x);
      t.y = orig.y + snap(drag.start.y - pt.y);
      if(guided&&!opts.freeMove&&!acrossRows(z)){
        t.x=snap(t.x);t.y=snap(t.y)
      }
      if (guided?!opts.freeMove:opts.snap) {
        guides(z,t);
        snapped=snapPair(z,t,svg.getScreenCTM().a);
      }
      translateSelection(z,drag.before.manual,t.x-orig.x,t.y-orig.y,chosenPart)
    }
    let shiftY=0,shiftX=0
    try {
      solveLinks(z)
      shiftY=fitVertical(z)
      if(acrossRows(z)&&!protectedGroup(z)&&!drag.rotate){
        const x=t.x,y=t.y;
        placeTurnedPair(z);
        // Keep the grabbed point under the pointer while the strip origin moves.
        shiftX=x-t.x;
        shiftY=t.y-y;
      }else {
        const x=t.x;
        adjustEnvelope(z,drag.before.manual);
        if(z.mode!=="reverse")shiftX=x-t.x;
      }
    } catch {
      Object.assign(z,structuredClone(drag.before.manual))
    }
    drag.changed=JSON.stringify(z)!==JSON.stringify(drag.before.manual)
    const tmp = document.createElement("div");
    tmp.innerHTML = nestSVG(fullNest,z,false,1,snapped);
    const offset=drag.before.manual.B-z.B+shiftY
    svg.innerHTML = guided||acrossRows(z)?`<g transform="translate(${shiftX} ${offset})">${tmp.firstChild.innerHTML}${alignment(z,t)}</g>`:tmp.firstChild.innerHTML;
    for(const k of ['P','B'])$('num-'+k).value=+z[k].toFixed(5)
    refreshSpacing(z);
    $("feedback").innerHTML = feedback();
    if($("repeatPreview"))$("repeatPreview").innerHTML=groupStrip(current());
    for (const k of ["x", "y", "a"]) $("num-" + k).value = +z.parts[chosenPart][k].toFixed(5);
  };
  svg.onpointerup = svg.onpointercancel = (e) => {
    if (e.pointerId !== drag?.id) return;
    if (drag.pan) {
      drag = null;
      return;
    }
    if (e.type === "pointercancel") manual = drag.before.manual;
    else if (drag.changed) {
      remember(drag.before);
      applyPlan();
    }
    const view=svg.getAttribute("viewBox")
    const retain=z.P===drag.before.manual.P&&z.B===drag.before.manual.B
    drag=null;render()
    if(retain)$("nestCanvas").setAttribute("viewBox",view)
  };
}

// Candidate locations are based on bounding boxes. The final check uses contours.
function box(t) {
  const q = partAt(t.a,0,0,t.flip);
  return { ...t, w: q.w, h: q.height };
}
function guides(z, t) {
  const boxes = z.parts.filter((p) => p !== t).map(box),
    q = box(t);
  const xs = [c.m / 2, z.P - c.m / 2 - q.w];
  const ys = [
    c.b + (c.cutter === 2 ? c.trim : 0),
    z.B - c.b - (c.cutter ? c.trim : 0) - q.h,
  ];
  for (const b of boxes) {
    xs.push(b.x+(b.w-q.w)/2,b.x + b.w + c.m, b.x - c.m - q.w, b.x, b.x + b.w - q.w);
    ys.push(b.y+(b.h-q.h)/2,b.y + b.h + c.m, b.y - c.m - q.h, b.y, b.y + b.h - q.h);
  }
  for (const [key, values] of [
    ["x", xs],
    ["y", ys],
  ]) {
    const best = values.reduce((a, b) =>
      Math.abs(a - t[key]) < Math.abs(b - t[key]) ? a : b,
    );
    if (Math.abs(best - t[key]) <= 1) t[key] = best;
  }
}
function compact() {
  const z = current();
  if (z.mode === "reverse") return;
  if (z.parts.some((p) => p.link))
    return alert("Pro přerovnání nejprve zrušte vazby.");
  const wasValid = !planIssues().length;
  let best = wasValid ? z : null;
  for (const vertical of [false, true]) {
    const trial = structuredClone(z);
    const fixed = trial.parts.filter((t) => t.locked).map(box);
    const gapSize = Math.max(c.m, 0.0001);
    for (const p of trial.parts.filter((p) => !p.locked)) {
      const q = box(p);
      const xs = [gapSize / 2, ...fixed.map((t) => t.x + t.w + gapSize)];
      const ys = [
        c.b + (c.cutter === 2 ? c.trim : 0),
        ...fixed.map((t) => t.y + t.h + gapSize),
      ];
      xs.sort((a, b) => a - b);
      ys.sort((a, b) => a - b);
      search: for (const a of vertical ? xs : ys)
        for (const b of vertical ? ys : xs) {
          const x = vertical ? a : b,
            y = vertical ? b : a;
          if (
            fixed.some(
              (t) =>
                x < t.x + t.w + gapSize - 1e-8 &&
                x + q.w + gapSize > t.x + 1e-8 &&
                y < t.y + t.h + gapSize - 1e-8 &&
                y + q.h + gapSize > t.y + 1e-8,
            )
          )
            continue;
          p.x = x;
          p.y = y;
          fixed.push({ ...q, x, y });
          break search;
        }
    }
    fitGroup(trial);
    if (!c.m) trial.P += gapSize;
    if (validPlan(trial).length || !stock(trial).pieces) continue;
    if (
      !best ||
      score(trial) > score(best) ||
      (score(trial) === score(best) && trial.B * trial.P < best.B * best.P)
    )
      best = trial;
  }
  if (!best || best === z)
    return alert(
      "Při zachování úhlů a zámků se nepodařilo najít lepší řádkové ani sloupcové uspořádání.",
    );
  edit(() => {
    manual = best;
  });
}

function zoomPlan(factor) {
  const v = $("nestCanvas").viewBox.baseVal;
  v.x += (v.width * (1 - factor)) / 2;
  v.y += (v.height * (1 - factor)) / 2;
  v.width *= factor;
  v.height *= factor;
}

const selectedParts=new Set()
function togglePart(i){
 if(selectedParts.has(i))selectedParts.delete(i)
 else selectedParts.add(i)
 render()
}
// Keep the relative displacement. The midpoint must coincide with the
// centre of the repeat for the same punch to work on the return pass.
function placeTurnedPair(z){
 const [a,b]=z.parts, {w,h}=box(a);
 const dx=b.x-a.x,dy=b.y-a.y;
 if(z.autoP)matchCopies(z);
 if(z.autoB)z.B=h+Math.abs(dy)+2*borderLimit(z);
 a.x=(z.P+endExtra(z)-w-dx)/2;
 a.y=(z.B-h-dy)/2;
 mirrorRow(z,0);
 z.rowGap=dy-h;
}
function adjustEnvelope(z,before){
 if(z.mode==="reverse"&&z.parts.length===2&&!acrossRows(z)){
   const anchor=chosenPart===1?1:0;
   const p=z.parts[anchor],q=box(p);
   if(z.autoB&&!protectedGroup(z)){
     z.B=q.h+2*c.b;
     p.y=c.b;
   }
   mirrorRow(z,before&&before.B!==z.B&&!z.autoB?0:anchor);
   return;
 }
 if(acrossRows(z)){
   const anchor=chosenPart===1?1:0;
   const p=z.parts[anchor],q=box(p);
   const previous=before&&acrossRows(before)?before.parts[anchor]:null;
   if(previous&&!protectedGroup(z)&&p.a===previous.a&&
      (p.x!==previous.x||p.y!==previous.y||(!before.autoP&&z.autoP))){
     placeTurnedPair(z);
     return;
   }
   const resized=previous&&!z.autoB&&before.B!==z.B;
   if(z.autoB&&!protectedGroup(z)){
     if(z.autoP&&previous&&(p.a!==previous.a||bridgeLimit(z)+q.w>z.P+1e-7)){
       delete z.endExtra;
       z.P=q.w+Math.max(.001,bridgeLimit(z));
       p.x=bridgeLimit(z)/2;
     }
     const angle=anchor?(p.a+180)%360:p.a;
     const x=anchor?z.P+endExtra(z)-p.x-q.w:p.x;
     const minimum=turnedWidth(z,angle,x);
     z.B=z.rowGap==null?minimum:q.h+2*borderLimit(z)+Math.abs(q.h+z.rowGap);
     p.y=(anchor===1)!==(z.rowGap < -q.h)?z.B-borderLimit(z)-q.h:borderLimit(z);
   }
   mirrorRow(z,resized?0:anchor);
   if(z.autoP&&!protectedGroup(z)&&previous)matchCopies(z);
   return;
 }
 if(!z.autoP&&!z.autoB)return
 fitVertical(z)
 const fitted={...z}
 fitGroup(fitted)
 if(z.autoP){
   if(z.parts.length>1&&!protectedGroup(z)&&!c.cutter)matchCopies(z);
   else {z.P=Math.max(.01,fitted.P);delete z.endExtra}
 }
 if(z.autoB)z.B=Math.max(.01,fitted.B)
}
function selectionControls(z){
 return `<div class="row"><label><input id="autoP" type="checkbox" ${z.autoP?'checked':''} onchange="edit(z=>z.autoP=this.checked)">Automatická perioda</label>
 <label><input id="autoB" type="checkbox" ${z.autoB?'checked':''} onchange="setAutoWidth(this.checked)">Automatická šířka</label>
 <label><input type="checkbox" ${opts.freeMove?'':'checked'} onchange="opts.freeMove=!this.checked">Krok při tažení</label></div>
 ${z.parts.length>1?`<div class="row"><small>Společný posun · Ctrl nebo výběr</small>
 ${z.parts.map((t,i)=>`<label><input type="checkbox" aria-label="Posunout díl ${i+1}" onchange="togglePart(${i})" ${selectedParts.has(i)?'checked':''} ${t.locked?'disabled':''}>${i+1}</label>`).join('')}
 <button onclick="selectedParts.clear();render()">Zrušit výběr</button></div>`:''}`
}
function translateSelection(z,before,dx,dy,index){
 if(!selectedParts.has(index))return
 for(const i of selectedParts){
  if(i===index||!z.parts[i]||z.parts[i].locked)continue
  z.parts[i].x=before.parts[i].x+dx
  z.parts[i].y=before.parts[i].y+dy
 }
}
function nearestContours(z, witness){
 const parts=z.parts.map(t=>partAt(t.a,t.x,t.y,t.flip))
 let best=Infinity
 for(let i=0;i<parts.length;i++){
  const a=parts[i]
  for(let j=i;j<parts.length;j++){
   const b=parts[j]
   for(const k of i===j?[1]:[0,1,-1]){
    const x=b.x+k*z.P
    const dx=Math.max(0,x-a.x-a.w,a.x-x-b.w)
    const dy=Math.max(0,b.y-a.y-a.height,a.y-b.y-b.height)
    if(Math.hypot(dx,dy)>=best)continue
    const other=b.p.map(([x,y])=>[x+k*z.P,y])
    const distance=separation(a.p,other)
    if(distance<best){
      best=distance
      if(witness)Object.assign(witness,{a:a.p,b:other,k})
    }
    if(!best)return 0
   }
  }
 }
 return best
}

function bridgeDimension(z,snapped=false){
  const pair={};
  let width;
  if(snapped){
    [pair.a,pair.b]=z.parts.map(p=>partAt(p.a,p.x,p.y,p.flip).p);
    width=separation(pair.a,pair.b);
  }else width=nearestContours(z,pair);
  if(!pair.a || !Number.isFinite(width))return "";
  const size=Math.max(z.P+10,z.B+24)/34;
  const color=width<=1e-7||width+1e-6<bridgeLimit(z)?"#bc272b":"#114e85";
  let best=Infinity,from,to;
  function project(p,a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    const q=[a[0]+t*dx,a[1]+t*dy];
    const d=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(d<best){best=d;from=p;to=q}
  }
  if(width>0){
    for(const [a,b] of edges(pair.a))for(const [r,t] of edges(pair.b)){
      project(a,r,t); project(r,a,b);
    }
  }
  let x=z.P/2,y=z.B/2,mark="";
  if(from){
    const [u,v]=from,[r,t]=to;
    x=(u+r)/2;y=z.B-(v+t)/2;
    mark=`<path d="M${u} ${z.B-v}L${r} ${z.B-t}" stroke="${color}" stroke-width="${size*.18}"/>`+
      [from,to].map(([a,b])=>`<circle cx="${a}" cy="${z.B-b}" r="${size*.25}"/>`).join("");
  }
  const label=snapped?`Mezera ${f(width)} mm`:width>0?`${f(width)} mm`:"Dotyk / překrytí";
  const tx=Math.max(0,Math.min(z.P,x)),ty=y<z.B/2?y+size*2:y-size*2;
  const ghost=pair.k?`<polygon points="${pair.b.map(([a,b])=>[a,z.B-b].join(",")).join(" ")}" fill="none" stroke="#69849a" stroke-dasharray="2 1" stroke-width=".35"/>`:"";
  return `<g data-bridge="${width}" pointer-events="none" fill="${color}">${ghost}${mark}<path d="M${x} ${y}L${tx} ${ty}" stroke="${color}" stroke-width="${size*.07}"/><text x="${tx}" y="${ty}" text-anchor="${tx<z.P*.25?"start":tx>z.P*.75?"end":"middle"}" font-size="${size}" font-weight="bold" stroke="white" stroke-width="${size*.24}" paint-order="stroke">${label}</text></g>`;
}

function setAutoWidth(enabled){
  if(enabled&&manual.mode==="reverse"&&protectedGroup(manual)){
    alert("Nejdřív uvolni zámky a vazby.");
    return render();
  }
  edit(z=>{
    z.autoB=enabled;
    if(enabled)delete z.rowGap;
  });
}
function widthGrip(z){
  const size=Math.min(z.P*.7,Math.max(5,z.B*.22));
  return `<g data-width="" transform="translate(${z.P/2} ${z.B})" style="cursor:ns-resize;touch-action:none">
    <title>Táhni pro ruční změnu šířky pásu</title>
    <path d="M${-z.P/2} 0H${z.P/2}" stroke="#1262cc" stroke-width="3" vector-effect="non-scaling-stroke"/>
    <rect x="${-size/2}" width="${size}" height="7" rx="2" fill="#1262cc"/>
    <path d="M${-size*.3} 3.5h${size*.6}" stroke="white" stroke-width="1.3"/>
    <path d="M${-z.P/2} 2H${z.P/2}" stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"/>
  </g>`;
}
// Minimum horizontal offset reached when approaching from the right.
// Check each vertex against the opposing segments expanded by the bridge.
// Swapping the polygons and reversing X also covers edge/vertex contacts.
function horizontalOffset(left,right,exact) {
  const m=exact??Math.max(.001,c.m);
  let offset=-Infinity;
  function contact(vertices,segments,sign){
    for(const [x,y] of vertices){
      for(const [[ax,ay],[bx,by]] of segments){
        if(y<=Math.min(ay,by)-m||y>=Math.max(ay,by)+m)continue;
        const dx=bx-ax,dy=by-ay;
        const t=dy?Math.min(1,Math.max(0,
          (y-ay-sign*Math.sign(dy)*m*dx/Math.hypot(dx,dy))/dy)):Number(sign*dx<0);
        const delta=y-ay-t*dy;
        if(Math.abs(delta)>m)continue;
        offset=Math.max(offset,sign*(x-ax-t*dx)+Math.sqrt(Math.max(0,m*m-delta*delta)));
      }
    }
  }
  contact(left,edges(right),1);
  contact(right,edges(left),-1);
  return exact==null?Math.ceil((offset-1e-9)*100)/100:offset;
}

function pairTools(z){
  if(fullNest||z.parts.length!==2||(z.mode==="reverse"&&!acrossRows(z)))return "";
  if(protectedGroup(z))return "<small>Pro společné zarovnání odemkni oba díly a uvolni vazby.</small>";
  return `<div class="row"><button id="sidePair" ontouchend="tapHistory(event)" onclick="alignPair('side')">Vedle sebe</button>
    <button id="stackPair" ontouchend="tapHistory(event)" onclick="alignPair('stack')">Nad sebe</button>
    <button class="primary" id="closePair" ontouchend="tapHistory(event)" onclick="alignPair('close')">Přisunout k sobě</button>
    <small>${opts.freeMove?"Přichycení je vypnuté.":`Táhni díl k druhému. Přichytí se na mezeru ${f(bridgeLimit(z))} mm. Tažením dál ho uvolníš.`}</small></div>`;
}

function alignPair(kind){
  const z=structuredClone(manual);
  if(z.parts.length!==2||protectedGroup(z)||z.mode==="reverse"&&!acrossRows(z))return;
  const [a,b]=z.parts;
  const q=box(a),r=box(b),m=Math.max(.001,bridgeLimit(z));
  const base=borderLimit(z)+(c.cutter===2?c.trim:0);
  const [left,right]=a.x<=b.x?[a,b]:[b,a];
  if(kind==="close"&&Math.max(a.y,b.y)>=Math.min(a.y+q.h,b.y+r.h)
     &&Math.max(a.x,b.x)<Math.min(a.x+q.w,b.x+r.w)){
    const [bottom,top]=a.y<=b.y?[a,b]:[b,a];
    const transpose=t=>partAt(t.a,t.x,0,t.flip).p.map(([x,y])=>[y,x]);
    const dy=horizontalOffset(transpose(bottom),transpose(top),m);
    const shift=m/2-Math.min(a.x,b.x);
    a.x+=shift;
    b.x+=shift;
    bottom.y=base;
    top.y=base+Math.max(0,dy);
  }else if(kind==="stack"){
    const [bottom,top]=a.y<=b.y?[a,b]:[b,a];
    bottom.y=base;
    top.y=base+box(bottom).h+m;
    for(const t of z.parts)t.x=m/2+(Math.max(q.w,r.w)-box(t).w)/2;
  }else{
    const shift=base-Math.min(a.y,b.y);
    a.y+=shift;
    b.y+=shift;
    if(kind==="side"||Math.max(a.y,b.y)>=Math.min(a.y+q.h,b.y+r.h)){
      a.y=base+(Math.max(q.h,r.h)-q.h)/2;
      b.y=base+(Math.max(q.h,r.h)-r.h)/2;
    }
    left.x=m/2;
    const dx=horizontalOffset(partAt(left.a,0,left.y,left.flip).p,partAt(right.a,0,right.y,right.flip).p,m);
    right.x=left.x+Math.max(0,dx);
  }
  z.autoP=z.autoB=true;
  if(acrossRows(z))placeTurnedPair(z);
  else {fitGroup(z);if(!c.cutter)matchCopies(z);}
  const issue=validPlan(z)[0];
  if(issue)return alert(issue+". Zkus jiné natočení dílů.");
  remember(snapshot());
  manual=z;
  applyPlan();
  render();
}

function widthChoice(z){
  if(!stripMismatch(z))return "";
  const fixed=opts.stripWidth;
  return `<div class="row"><strong>${widthWarning(z)}</strong>
    <button class="primary" id="usePlanWidth" onclick="resolveStripWidth(true)">Použít pás podle dílů · ${f(z.B)} mm</button>
    ${!protectedGroup(z)&&fixed>=z.B?`<button id="useFixedWidth" onclick="resolveStripWidth(false)">Vycentrovat na pásu ${f(fixed)} mm</button>`:""}
    </div>`;
}
function resolveStripWidth(fit){
  if(!stripMismatch(manual))return;
  if(!fit&&(protectedGroup(manual)||opts.stripWidth<manual.B))return;
  remember({...snapshot(),stockChange:coilSettings()});
  if(fit)opts.fitStock=true;
  else{
    for(const p of manual.parts)p.y+=(opts.stripWidth-manual.B)/2;
    manual.B=opts.stripWidth;
    manual.autoB=false;
  }
  suggestPlans();
  applyPlan();
  render();
  queueDraft();
}

// Capture only within a small screen-space band. The next pointer event
// always starts from the original pose, so the user can drag through it.
function snapPair(z,t,scale){
  if(z.parts.length!==2||protectedGroup(z)||selectedParts.size>1||
     (z.mode==="reverse"&&!acrossRows(z))||!(bridgeLimit(z)>0))return false;
  const other=z.parts.find(p=>p!==t);
  const a=partAt(other.a,other.x,other.y,other.flip),b=partAt(t.a,t.x,t.y,t.flip);
  let limit=Math.min(5,10/scale),best=null;
  if(Math.max(a.x-b.x-b.w,b.x-a.x-a.w,a.y-b.y-b.height,b.y-a.y-a.height)>limit+bridgeLimit(z))return false;
  for(const key of ["x","y"]){
    const sign=(key==="x"?b.x+b.w/2-a.x-a.w/2:b.y+b.height/2-a.y-a.height/2)>=0?1:-1;
    const orient=([x,y])=>key==="x"?[sign*x,y]:[sign*y,x];
    const delta=horizontalOffset(a.p.map(orient),b.p.map(orient),bridgeLimit(z));
    if(Math.abs(delta)<limit){
      best={key,shift:sign*delta};
      limit=Math.abs(delta);
    }
  }
  if(!best)return false;
  if(acrossRows(z)){
    const dx=b.x-a.x+(best.key==="x"?best.shift:0);
    const dy=b.y-a.y+(best.key==="y"?best.shift:0);
    if((!z.autoP&&Math.abs(dx)+a.w>z.P+endExtra(z)+1e-7)||(!z.autoB&&Math.abs(dy)+a.height+2*borderLimit(z)>z.B+1e-7))return false;
  }
  t[best.key]+=best.shift;
  return true;
}
