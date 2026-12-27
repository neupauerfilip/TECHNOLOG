const icons = [
  "M4 4h16v10h-6v6H4z M8 8h2v2H8z",
  "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5",
  "M2 5h20v14H2z M5 9h5v6H5z M14 9h5v6h-5z",
  "M12 2v20 M2 12h20 M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  "M3 13h18v7H3z M9 2h6v8H9z M12 10v6",
  "M5 2h14v20H5z M8 6h8 M9 11h1 M14 11h1 M9 16h1 M14 16h1",
  "M5 2h10l4 4v16H5z M14 2v5h5 M9 12h6 M9 16h6",
];
function workspaceTabs(index) {
  const needsMaterial =
    !materialReady || !c.material.trim() || !(c.t > 0 && c.rm > 0);
  const issue = !partReady
    ? "Vyber DXF nebo ukázku"
    : needsMaterial
      ? "Vyber materiál"
      : planIssues()[0] || toolingIssue();
  const invalid = !issue && sim(actions.length).error;
  return `<div class="worktabs" aria-label="Části projektu">${names
    .map((label, j) => {
      if (j === 1) return "";
      const disabled =
        j !== 8 &&
        ((j > 0 && !partReady) ||
          (j > 1 && needsMaterial) ||
          (j > 2 && issue) ||
          (j === 7 && invalid));
      return `<button data-page="${pages[j]}" ${disabled ? "disabled" : ""} title="${esc(disabled ? issue || invalid : label)}" aria-current="${(index === 1 ? 0 : index) === j ? "page" : "false"}" onclick="placing='';go(${pages[j]})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${j === 8 ? "M3 4h5v16H3z M9 4h5v16H9z M15 5l4-1 3 15-4 1z" : j === 7 ? icons[6] : j === 6 ? icons[1] : icons[j]}"/></svg>${label}</button>`;
    })
    .join(
      "",
    )}</div><div class="bar"><h2>${names[index]}</h2><div class="row"><button onclick="go(7)" ${partReady ? "" : "disabled"}>Materiál</button>${partReady ? '<button onclick="save()">Uložit</button>' : ""}</div></div>`;
}
function addBlank(above) {
  edit((z, p) => {
    duplicate(z, p);
    if (above) {
      const copy = z.parts.at(-1);
      copy.x = p.x;
      copy.y =
        Math.max(...z.parts.slice(0, -1).map((t) => t.y + box(t).h)) +
        Math.max(c.m, 0.001);
      fitGroup(z);
    }
  });
}
function blankTools(z, p) {
  const lock = p.locked ? "disabled" : "";
  return `<div class="row tools"><button class="primary" id="addBlank" onclick="addBlank(false)">＋ Vložit vedle</button><button onclick="addBlank(true)">＋ Nad díl</button><button ${lock} onclick="changeNumber('a',String(${p.a}-90))">↶ 90°</button><button ${lock} onclick="changeNumber('a',String(${p.a}+90))">↷ 90°</button>
 <button ${lock || z.parts.length === 1 ? "disabled" : ""} onclick="edit(removePart)">Odebrat</button>
 <button ${past.length ? "" : "disabled"} onclick="restore(past,future)">Zpět o úpravu</button><button ${future.length ? "" : "disabled"} onclick="restore(future,past)">Znovu</button></div>
 <div class="row parts">${edgeTools(z, p)}${z.parts.map((t, i) => `<button class="${i === chosenPart ? "primary" : ""}" onclick="selectedParts.clear();chosenPart=${i};render()">Díl ${i + 1} · ${f(t.a)}°</button>`).join("")}</div>`;
}
function selectStop(id) {
  placing = "";
  sel = id;
  seekCycle(Math.ceil(cursor));
}
function phases() {
  const up = new Set(),
    cols = [];
  let feeds = 0,
    cuts = 0;
  actions.forEach(([kind, id], at) => {
    if (kind === "out") up.add(id);
    else if (kind === "in") up.delete(id);
    else
      cols.push({
        at,
        up: new Set(up),
        label: kind === "feed" ? "Posun " + ++feeds : "Střih " + ++cuts,
      });
  });
  return cols;
}
function changeTiming(id, at) {
  flagCycle();
  const d = stops.find((s) => s.id === id);
  const col = phases().find((t) => t.at === at);
  if (!col || !d || d.type === "fixed") return;
  // Only replace this stop's commands between the surrounding machine events.
  const wasUp = col.up.has(id);
  let left = at,
    right = at + 1;
  const command = (a) => a && ["in", "out"].includes(a[0]);
  while (left && command(actions[left - 1])) left--;
  while (command(actions[right])) right++;
  const previous =
    phases()
      .filter((t) => t.at < at)
      .at(-1)
      ?.up.has(id) ?? false;
  const before = actions.slice(left, at).filter((a) => a[1] !== id);
  const after = actions.slice(at + 1, right);
  if (previous === wasUp) before.push([wasUp ? "in" : "out", id]);
  const following = after.findIndex((a) => a[1] === id);
  if (following < 0 && right < actions.length)
    after.unshift([wasUp ? "out" : "in", id]);
  else if (following >= 0 && (after[following][0] === "out") !== wasUp)
    after.splice(following, 1);
  actions.splice(left, right - left, ...before, actions[at], ...after);
  sel = id;
  placing = "";
  seekCycle(left + before.length + 1);
}
function timingGrid() {
  const cols = phases(),
    bad = sim(actions.length);
  return `<h3>Kdy má být doraz venku?</h3><small>Klikni na políčko pro změnu. Kliknutím na název kroku si zobrazíš polohu pásu.</small>
 <div class="timing"><table><thead><tr><th>Doraz</th>${cols.map((t) => `<th><button data-phase="${t.at}" class="${t.at + 1 === Math.ceil(cursor) ? "primary" : ""}" onclick="seekCycle(${t.at + 1})">${t.label}</button></th>`).join("")}</tr></thead>
 <tbody>${stops
   .map(
     (d) =>
       `<tr class="${sel === d.id ? "selected" : ""}"><th><button onclick="selectStop(${d.id})">D${d.id}</button></th>${cols
         .map((t) => {
           const up = t.up.has(d.id),
             fixed = d.type === "fixed";
           return `<td><button data-time="${d.id}-${t.at}" aria-pressed="${up || fixed}" ${fixed || playing ? "disabled" : ""} onclick="changeTiming(${d.id},${t.at})">${fixed ? "Pevný" : up ? "Venku" : "Uvnitř"}</button></td>`;
         })
         .join("")}</tr>`,
   )
   .join("")}</tbody></table></div>
 ${bad.error ? `<button class="bad" onclick="seekCycle(${bad.at})">⚠ Krok ${bad.at} · ${esc(bad.error)} →</button>` : ""}`;
}

function snapAngle(angle, z, part) {
  if (!guided || opts.freeMove) return angle;
  const candidates = [Math.round(angle / angleStep) * angleStep];
  for (const p of z.parts)
    if (p !== part)
      candidates.push(p.a + 180 * Math.round((angle - p.a) / 180));
  const closest = candidates.sort(
    (a, b) => Math.abs(a - angle) - Math.abs(b - angle),
  )[0];
  return Math.abs(closest - angle) <= 3 ? (closest + 360) % 360 : angle;
}
function fitVertical(z) {
  if (
    !guided ||
    !z.autoB ||
    z.parts.some(
      (t) =>
        t.locked ||
        (t.link && !["parallel", "square", "angle"].includes(t.link.kind)),
    ) ||
    z.mode === "reverse"
  )
    return 0;
  const offset =
    c.b + (c.cutter === 2 ? c.trim : 0) - Math.min(...z.parts.map((t) => t.y));
  for (const t of z.parts) t.y += offset;
  return offset;
}
function canvasGrid(z) {
  if (!guided || tab !== 1 || fullNest || opts.freeMove) return "";
  const step =
    moveStep * Math.max(1, Math.ceil(Math.max(z.P, z.B) / (90 * moveStep)));
  return `<defs><pattern id="gridMM" width="${step}" height="${step}" patternUnits="userSpaceOnUse" y="${z.B}"><circle r="${step * 0.12}" fill="#91abbd"/></pattern></defs><rect width="${z.P}" height="${z.B}" fill="url(#gridMM)" pointer-events="none"/>`;
}
function alignment(z, t) {
  if (opts.freeMove) return "";
  const lines = new Set();
  const b = box(t);
  for (const other of z.parts) {
    if (other === t) continue;
    const a = box(other);
    for (const x of [b.x, b.x + b.w / 2, b.x + b.w])
      if ([a.x, a.x + a.w / 2, a.x + a.w].some((v) => Math.abs(v - x) < 1e-6))
        lines.add(`M${x} 0v${z.B}`);
    for (const y of [b.y, b.y + b.h / 2, b.y + b.h])
      if ([a.y, a.y + a.h / 2, a.y + a.h].some((v) => Math.abs(v - y) < 1e-6))
        lines.add(`M0 ${z.B - y}h${z.P}`);
  }
  return `<path data-guides="" d="${[...lines].join(" ")}" fill="none" stroke="#ae38bd" stroke-width="2" vector-effect="non-scaling-stroke" stroke-dasharray="6 3" pointer-events="none"/>`;
}
function stopSetup(auto) {
  if (stops.length && !confirm("Nahradit dorazy a jejich časování?")) return;
  seekCycle(0);
  resetCycle();
  if (!auto) {
    flagCycle();
    stops = stops.filter((d) => d.type === "fixed");
    actions = actions.filter((a) => ["feed", "cut"].includes(a[0])).slice(0,2*contourStation()+3);
    sel = stops[0]?.id || 0;
  } else if (!c.cutter) {
    // Search for a spring pin in a previously punched opening before falling back to the leading edge.
    for (let i = 1; i < stops.length; i++) {
      if(stops[i].indexPin)continue;
      const at = actions.findIndex(
        (a) => a[0] === "out" && a[1] === stops[i].id,
      );
      const state = sim(at);
      state.shift += layout().P;
      for (const h of existingHoles(state)) {
        let pin;
        try {
          pin = {
            id: stops[i].id,
            ...fittedPin(
              "spring",
              h,
              undefined,
              opts.pinClearance,
              opts.pinTolerance ?? 0,
            ),
          };
        } catch {
          continue;
        }
        if (
          collision(pin) ||
          stops.some(
            (d, j) =>
              j !== i && Math.hypot(pin.x - d.x, pin.y - d.y) < pin.r + d.r,
          )
        )
          continue;
        const old = stops[i];
        stops[i] = pin;
        [actions[at], actions[at + 1]] = [actions[at + 1], actions[at]];
        if (!sim(actions.length).error) break;
        stops[i] = old;
        [actions[at], actions[at + 1]] = [actions[at + 1], actions[at]];
      }
    }
  }
  render();
  queueDraft();
}
function feedStrip() {
  let number = 0;
  const shift=sim(cursor).shift;
  return `<div class="row"><button id="proposeStops" class="primary" onclick="stopSetup(true)">Navrhnout dorazy</button><button id="manualStops" onclick="stopSetup(false)">Rozmístit ručně</button></div>
 <div class="row parts" style="flex-wrap:nowrap;overflow-x:auto;max-width:100%"><button class="${cursor === 0 ? "primary" : ""}" onclick="seekCycle(0)">Začátek</button>${phases()
   .filter((t) => actions[t.at][0] === "feed")
   .map(
     (t) =>
       `<button class="${Math.abs(shift - layout().P * (number + 1)) < 0.001 ? "primary" : ""}" onclick="seekCycle(${t.at + 1})">${++number}. posun · ${f(number * layout().P)} mm</button>`,
   )
   .join("")}</div>`;
}

let edgePick = null;
function pickEdge(i, k) {
  if (!edgePick || edgePick.length === 2 || edgePick[0]?.i === i) edgePick = [];
  edgePick.push({ i, k });
  render();
}
function edgeLayer(z) {
  if (!guided || !edgePick || tab !== 1) return "";
  return z.parts
    .map((t, i) =>
      edges(partAt(t.a, t.x, t.y).p)
        .map(
          ([[x, y], [u, v]], k) =>
            `<path data-edge="${i}-${k}" d="M${x} ${z.B - y}L${u} ${z.B - v}" stroke="${edgePick.some((a) => a.i === i && a.k === k) ? "#e97b17" : "#1763c7"}" vector-effect="non-scaling-stroke" stroke-width="7" style="cursor:pointer" onpointerdown="event.stopPropagation();pickEdge(${i},${k})"/>`,
        )
        .join(""),
    )
    .join("");
}
function edgeTools(z, p) {
  if (!edgePick)
    return `<button ${z.parts.length < 2 ? "disabled" : ""} onclick="edgePick=[];render()">Vazba hran</button>${p.link ? `<button onclick="edit((z,t)=>delete t.link)">Zrušit · ${relations[p.link.kind]}</button>` : ""}`;
  return `<div class="row">${edgePick.length === 2 ? '<button onclick="bindEdges(0)">∥ Rovnoběžně</button><button onclick="bindEdges(1)">⊥ Kolmo</button>' : edgePick.length ? "Vyber hranu druhého dílu" : "Vyber první hranu"}<button onclick="edgePick=null;render()">Zrušit výběr</button></div>`;
}
function bindEdges(square) {
  const [a, b] = edgePick;
  edgePick = null;
  if (!manual.parts[a.i] || !manual.parts[b.i]) return render();
  if (manual.parts[b.i].link && !confirm("Nahradit vazbu druhého dílu?"))
    return render();
  chosenPart = b.i;
  edit(
    (z, t) =>
      (t.link = {
        kind: square ? "square" : "parallel",
        parent: a.i,
        from: a.k,
        to: b.k,
        value: 0,
      }),
  );
}
function checkPass() {
  const v = sim(actions.length);
  if (!v.error) opts.review = false;
  seekCycle(v.error ? v.at : actions.length);
  $("checked").className = v.error ? "bad" : "ok";
  $("checked").textContent = v.error
    ? "Krok " + v.at + " · " + v.error
    : "✓ Všech " + actions.length + " akcí prošlo kontrolou v půdorysu.";
}
function moveStop(e, id) {
  const d = stops.find((t) => t.id === id);
  if (!d || d.type === "fixed" || playing || placing) return;
  const svg = $("cycle");
  svg.setPointerCapture(e.pointerId);
  let moved = false, placingPreview=false;
  svg.onpointermove = (ev) => {
    if (
      !moved &&
      Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5
    )
      return;
    moved = true;
    placing = d.type;
    if(!placingPreview){
      const tmp=document.createElement("div");
      tmp.innerHTML=picture(cursor,true);
      svg.innerHTML=tmp.firstChild.innerHTML;
      placingPreview=true;
    }
    previewStop(svg,ev,d);
  };
  svg.onpointercancel = () => selectStop(id);
  svg.onpointerup = (ev) => {
    if (moved)
      insertStop(
        { currentTarget: svg, clientX: ev.clientX, clientY: ev.clientY },
        d,
      );
    selectStop(id);
  };
}
// A straight edge can seat a pin only on the already punched, upstream wall.
function blankWalls(v) {
  const walls = [];
  for (const cut of v.cuts) {
    const group = cut - contourStation();
    if (group < 0) continue;
    for (const g of geom()) {
      const poly = g.p.map(([x, y]) => [x + v.shift - group * layout().P, y]);
      for (const [a, b] of edges(poly)) {
        if (
          Math.abs(a[0] - b[0]) > 1e-6 ||
          !inside([a[0] + 1e-5, (a[1] + b[1]) / 2], poly)
        )
          continue;
        walls.push({ a, b, poly });
      }
    }
  }
  return walls;
}
function onWall(d, wall) {
  return (
    dist(d, wall.a, wall.b) <= d.r + 1e-6 &&
    inside([d.x, d.y], wall.poly) &&
    edges(wall.poly).every(([a, b]) => dist(d, a, b) >= d.r - 1e-6)
  );
}

function previewStop(svg,event,old){
  const {clientX,clientY}=event;
  const d=stopCandidate({currentTarget:svg,clientX,clientY},old);
  if(!d)return;
  const ok=typeof d!=="string";
  const color=ok?"#097652":"#b52632";
  const p=new DOMPoint(clientX,clientY).matrixTransform(svg.getScreenCTM().inverse());
  const l=layout(),s=Math.min(450/((contourStation()+2)*l.P),150/l.B);
  const x=ok?160+d.x*s:p.x,y=ok?200-d.y*s:p.y;
  const msg=ok?`D${d.id} · X ${f(d.x)} · Y ${f(d.y)} mm · Pusť pro umístění`:d;
  svg.querySelector("[data-candidate]")?.remove();
  svg.insertAdjacentHTML("beforeend",`<g data-candidate="${ok}" pointer-events="none" fill="${color}">
    ${ok&&d.type==="side"?`<rect x="${x}" y="${200-l.B*s-18}" width="${2*d.r*s}" height="${18+(l.B-d.y)*s}" opacity=".8"/>`:`<circle cx="${x}" cy="${y}" r="${ok?Math.max(3,d.r*s):7}" fill-opacity=".55" stroke="${color}" stroke-width="2"/>`}
    <rect x="4" y="226" width="642" height="31" rx="5"/><text x="325" y="246" text-anchor="middle" fill="white" font-size="12">${esc(msg)}</text></g>`);
}

function designChecks(){
  const z=current(),issues=planIssues(),tool=toolingIssue(z),v=sim(actions.length);
  const rows=[];
  function row(tab,title,error,ok,at){
    const jump=at==null?`go(${tab})`:`seekCycle(${at})`;
    rows.push(`<button style="text-align:left;color:${error?"#a42727":"#096756"}" onclick="${jump}">${error?"⚠":"✓"} ${title} · ${esc(error||ok)} →</button>`);
  }
  row(1,"Nástřih",issues.join(" · "),"Můstky a okraje vyhovují");
  row(6,"Operace",tool,"Rozložení střižníků");
  row(2,"Cyklus",v.error?`Krok ${v.at} · ${v.error}`:"",`${actions.length} akcí v půdorysu`,v.error?v.at:0);
  if(!practice()){
    const r=resultant(activeLoads());
    const valid=!issues.length&&!tool&&r.F>0&&[r.F,r.x,r.y].every(Number.isFinite);
    row(4,"Ustálený zdvih",valid?"":"Ověř vstupy a nástřih",valid?`${f(r.F)} kN · Xₜ ${f(r.x)} mm · Yₜ ${f(r.y)} mm`:"");
  }
  return `<div style="display:grid;gap:5px;margin:6px 0">${rows.join("")}</div><small>${twoPassCycle()?"Druhé ustavení ověř samostatně. ":""}Kontrola půdorysu nezahrnuje pevnost ani prostorové kolize.</small>`;
}
