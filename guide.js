let guided = true,
  welcome = true,
  partReady = false,
  materialReady = false,
  customMaterial = false;
const pages = [0, 7, 1, 6, 2, 4, 8, 5, 9],
  names = [
    "Projekt a výstřižek",
    "Materiál",
    "Nástřihový plán",
    "Pracovní operace",
    "Cyklus a dorazy",
    "Výpočty a těžiště",
    "Konstrukční parametry",
    "Výstupy",
    "Knihovna",
  ];
function switchMode() {
  guided = !guided;
  if (guided) {
    welcome = false;
    if (!pages.includes(tab) || !partReady) tab = 0;
    else if (!materialReady) tab = 7;
  }
  go(tab);
}
function startPart() {
  partReady = true;
  materialReady = false;
  customMaterial = false;
  stockMode = "strip";
  opts.fitStock = true;
  fullNest = false;
  suggestPlans();
  optimize();
  manual.autoB = manual.autoP = true;
}
function guideBlock() {
  if (tab === 0 && !partReady) return "Nejdřív vyber DXF.";
  if (
    tab === 7 &&
    (!materialReady || !c.material.trim() || !(c.t > 0 && c.rm > 0))
  )
    return "Vyber materiál a zadej tloušťku.";
  if (tab === 1 || tab === 6) return planIssues()[0] || toolingIssue();
  if ([4, 8].includes(tab) && sim(actions.length).error)
    return "Nejdřív oprav časování dorazů.";
  if (tab === 2)
    return playing
      ? "Počkej na konec nebo přehrávání zastav."
      : sim(actions.length).error;
}
function render() {
  document.body.classList.toggle("guided", guided);
  $("mode").textContent = guided ? "Všechny nástroje" : "Jednoduchý režim";
  $("nav").hidden = guided;
  $("next").innerHTML = $("steps").innerHTML = "";
  if (!guided) return renderFull();
  const root = $("content"),
    i = pages.indexOf(tab);
  if (welcome) {
    root.innerHTML = `<div class="welcome"><div><small>TECHNOLOG  /  DÍLNA</small><h2>Co chceš navrhnout?</h2><p>Začni výkresem a krok za krokem vytvoř protokol.</p>
 <button class="primary" id="start" onclick="welcome=false;go(0)">Střižník →</button> <a href="?v=046&ukazka=otoceni" target="_blank" rel="noopener">Ukázka otočení pásu o 180° ↗</a> <a href="?v=046&ukazka=vedeni" target="_blank" rel="noopener">Rozmístit dorazy ↗</a> <a href="?v=046&ukazka=doraz" target="_blank" rel="noopener">Spodní doraz ↗</a> <a href="?v=046&ukazka=3d" target="_blank" rel="noopener">3D pracovní cyklus ↗</a> <label class="file">Otevřít projekt<input hidden type="file" accept=".tech" onchange="load(this.files[0])"></label></div><div class="drawing">${partView()}</div></div>`;
    return;
  }
  if (i < 0) {
    guided = false;
    return render();
  }
  $("steps").innerHTML = workspaceTabs(i);
  const activeTab=document.querySelector(".worktabs [aria-current=page]");
  if(activeTab)activeTab.parentElement.scrollLeft=activeTab.offsetLeft-activeTab.parentElement.offsetLeft-90;
  if (tab === 0)
    root.innerHTML = `<div class="welcome"><div><h3>${partReady ? esc(G.name || "Ukázkový díl") : "Nahraj obrys výstřižku"}</h3><p>${partReady ? f(bounds(G.outer).w) + " × " + f(bounds(G.outer).h) + " mm · Otvory: " + G.holes.length : "Vyber soubor DXF z počítače nebo telefonu."}</p><label class="file primary">↑ ${partReady ? "Změnit DXF" : "Vybrat DXF"}<input hidden type="file" id="dxf" accept=".dxf" onchange="importPart(this.files[0])"></label> <span id="cadStatus"></span>${partReady ? "" : '<button onclick="startPart();render()">Zkusit ukázku</button>'}</div><div class="drawing">${partReady ? partView() : "<strong>DXF</strong>"}</div></div>`;
  if (tab === 7) root.innerHTML = guideMaterial();
  if (tab === 1) nestRender();
  if (tab === 6)
    root.innerHTML =
      operationsView()
        .replace("<h2>Pracovní operace</h2>", "")
        .replace(trimControls(), "")
        .replace(/<button onclick="go\(2\)".*$/, "") +
      (practice() || guideBlock() ? "" : forcePlot());
  if (tab === 2) {
    const keep = ["timeline", "hardware", "partsMenu","advancedStops","cycleDetails","feedDetails"].filter(
      (id) => $(id)?.open,
    );
    root.innerHTML = guideCycle();
    if(!stopDraft) $("advancedStops").ontoggle=()=>{if($("advancedStops")?.open && innerWidth>780 && !playing && $("cycle")?.getBoundingClientRect().bottom<100)$("cycle").scrollIntoView({block:"center"})};
    keep.forEach((id) => {
      if ($(id)) $(id).open = true;
    });
  }
  if (tab === 4) {
    detail = "full";
    root.innerHTML = practice()
      ? calcTable()
      : factorInputs() +
        summaryRows() +
        "<details><summary>Jak se to počítá?</summary>" +
        calcTable("nested") +
        "</details>";
  }
  if (tab === 8)
    root.innerHTML = practice()
      ? "Samostatná práce"
      : warnings() + reportBody(reportNames[7]) + strength28();
  if (tab === 9) root.innerHTML = libraryView();
  if (tab === 5)
    root.innerHTML = `<h3>Ulož protokol jako PDF</h3><p>Do postupu se vyberou důležitá ustavení dorazů a první hotové kusy.${twoPassCycle()?" Po otočení pásu se přidá jeden obrázek.":""} V okně tisku vyber Uložit jako PDF.</p><div class="row"><button class="primary" onclick="printReport(1)">Postup s obrázky</button><button onclick="printReport(2)">Výpočty</button><button onclick="guided=false;go(5)">Vybrat obsah</button></div><div id="report"></div>`;
  if (opts.review && [1, 6, 2].includes(tab))
    root.insertAdjacentHTML(
      "afterbegin",
      '<p class="attention">Geometrie se změnila. Ruční dorazy a časování zůstaly uložené. V Dorazech ověř celý cyklus.</p>',
    );
  if(tab===2&&stopDraft)return;
  const reason = guideBlock();
  $("next").innerHTML =
    `<button onclick="welcome=${i === 0};go(${tab === 9 && !partReady ? 0 : (pages[i - 1] ?? 0)})">← Zpět</button><span role="status">${esc(reason || "")}</span>${i < 7 ? `<button class="primary" id="forward" ${reason ? "disabled" : ""} onclick="go(${pages[i + 1]})">Dál →</button>` : '<button class="primary" onclick="save()">Uložit projekt</button>'}`;
}
function summaryRows() {
  if (planIssues().length || toolingIssue()) return warnings();
  const rows=calcRows();
  return (
    forceCheckView(rows) +
    "<table><tr><th>Veličina</th><th>Výsledek</th></tr>" +
    rows
      .map(
        ([n, , v, u]) =>
          `<tr><td>${n}</td><td>${v == null ? "Chybí vstup" : f(v) + " " + u}</td></tr>`,
      )
      .join("") +
    "</table>"
  );
}
function chooseMaterial(v) {
  customMaterial = v === "own";
  materialReady = true;
  if (v === "current") return render();
  if (+v >= 0) return useMaterial(+v);
  for (const k of [...Object.keys(materialFields), "re", "source"])
    delete opts[k];
  c.material = customMaterial ? "" : "11 525";
  c.rm = customMaterial ? 0 : 500;
  if (!customMaterial) opts.source = "Výukový příklad ze zadání 59";
  render();
}
function guideMaterial() {
  return `<div class="editor"><div><h3>Z čeho bude výstřižek?</h3><div class="fields"><label>Materiál<select id="metal" onchange="chooseMaterial(this.value)"><option disabled selected>${materialReady ? esc(c.material || "Vlastní materiál") : "Vyber materiál"}</option><option value="example">11 525 · školní příklad</option>${(opts.materials || []).map((m, i) => `<option value="${i}">${esc(m.material)}</option>`).join("")}<option value="own">Vlastní materiál</option></select></label>${field("t", "Tloušťka plechu (mm)")}${customMaterial ? `<label>Název<input value="${esc(c.material)}" onchange="c.material=this.value;render()"></label>${field("rm", "Pevnost v tahu (MPa)")}` : ""}</div></div><aside><h3>Vlastnosti plechu</h3>${
    materialReady && c.rm
      ? `<p>Pevnost v tahu <b>${f(c.rm)} MPa</b></p><p>Pevnost ve střihu <b>${f(shearStress())} MPa</b> ${opts.shear ? "" : "(odhad)"}</p>${[
          ["re", "Mez kluzu", "MPa"],
          ["density", "Hustota", "kg/m³"],
          ["elongation", "Tažnost", "%"],
        ]
          .map(([k, n, u]) => (opts[k] ? `<p>${n} ${f(opts[k])} ${u}</p>` : ""))
          .join("")}<small>${esc(opts.source || "Vlastní zadání")}</small>`
      : "Po výběru se tu ukážou hodnoty."
  }</aside></div>`;
}
function canUse(z) {
  return (
    stock(z).pieces > 0 &&
    !validPlan(z).length &&
    !(z.mode === "reverse" && reverseRegistration(z).error)
  );
}
function bestRow() {
  const options = [0, 1, 3].filter(
    (i) => canUse(variants[i]) && !toolingIssue(variants[i]),
  );
  return options.sort((a, b) => score(variants[b]) - score(variants[a]))[0];
}
function pickRow(i) {
  if (i == null)
    return alert("Žádná řada se nevejde. Zkontroluj délku a šířku pásu.");
  if (protectedGroup(manual)) return;
  fullNest = false;
  edit(() => {
    chosenPart = 0;
    manual = structuredClone(variants[i]);
    manual.autoB = true;
    manual.autoP = i < 2 || acrossRows(manual);
  });
}
function guidePlan(z, p, num) {
  const best = bestRow(),
    fixed = protectedGroup(z) ? "disabled" : "",
    locked = p.locked ? "disabled" : "";
  return `${patternPicker(z)}<div class="editor"><div><div class="bar"><b>${fullNest?"Celý pás":"Skupina · "+z.parts.length+" ks"}</b><button onclick="fullNest=!fullNest;render()">${fullNest ? "Upravit skupinu" : "Ukázat celý pás"}</button></div>
 <div class="widthBar">${num("B","Šířka pásu (mm)",z.B)}
 <label><input id="autoB" type="checkbox" ${z.autoB?"checked":""} onchange="setAutoWidth(this.checked)"> Automaticky</label>
 ${acrossRows(z)?'<button id="fitRows" onclick="setAutoWidth(true)">Přisunout řady</button>':""}</div>
 ${nestSVG(fullNest)}<div id="repeatPreview">${groupStrip(z)}</div>${fullNest ? "" : blankTools(z,p)}<div id="feedback">${feedback()}</div>${reversePreview(z)}
<div class="row"><button onclick="zoomPlan(.8)">＋ Přiblížit</button><button onclick="zoomPlan(1.25)">− Oddálit</button><button onclick="edit((z,p)=>p.locked=!p.locked,false)">${p.locked ? "Odemknout" : "Zamknout"}</button></div>
 </div>
 <aside><div class="row"><label>Polotovar<select id="stock" onchange="stockMode=this.value;suggestPlans();render()">${["strip", "coil", "sheet"].map((m, i) => `<option value="${m}" ${stockMode === m ? "selected" : ""}>${["Pás", "Svitek", "Tabule"][i]}</option>`).join("")}</select></label>
 ${stockMode === "coil" ? "" : field("L", "Délka (mm)")}${stockMode === "sheet" ? field("W", "Šířka tabule (mm)") : ""}
 <label>Max. kusů na zdvih<input type="number" min="1" value="${opts.limit || 1}" onchange="if(+this.value>0&&Number.isInteger(+this.value))opts.limit=+this.value;render()"></label>
 <button onclick="manualStart()">Vlastní plán</button><button class="primary" ${fixed} onclick="refineRows(()=>{render();document.querySelector('.variants').open=true})">Navrhnout nejlepší variantu</button><div id="searchStatus"></div></div>
 <details class="variants"><summary>Porovnat rozložení</summary><div class="choices">${variants.map((v, i) => strategyCard(v, i, best, fixed)).join("")}</div></details>
 <label><input type="checkbox" id="snapGuide" ${opts.freeMove ? "" : "checked"} onchange="opts.freeMove=!this.checked;render()"> Přichytit k mřížce a dílům</label><h3>Pás (mm)</h3><div class="fields">${num("P", z.P === feedPattern(z).step ? "Krok" : "Délka skupiny", z.P)}${num("m", "Min. můstek", c.m)}${num("b", "Min. okraj", c.b)}</div>
 ${acrossRows(z) ? "<small>Přisunout řady využije výřezy obou dílů. Šířku můžeš také zadat nad výkresem.</small>" : ["P"].map((k, i) => `<p><label><input type="checkbox" ${z["auto" + k] ? "checked" : ""} onchange="edit(z=>z.auto${k}=this.checked)"> Automatická délka skupiny</label></p>`).join("")}
 ${arrayControls(z)}${savedLayouts()}${trimControls()}${linkPanel(z, p)}<details><summary>Poloha a úhel</summary><div class="fields">${num("move", "Posun (mm)", moveStep)}${num("angle", "Úhlový krok", angleStep)}${num("x", "X", p.x, locked)}${num("y", "Y", p.y, locked)}${num("a", "Úhel (°)", p.a, locked)}</div></details></aside></div>`;
}
function guideCycle() {
  if(stopDraft)return simpleStops();
  const v = sim(cursor),
    n = Math.ceil(cursor);
  return `<div class="simpleCycle"><div>${stripOverview?"":feedStrip()}${picture(cursor, true)}<div class="row playBar">${cycleButtons()}</div>
 <div class="row"><button id="verify" onclick="checkPass()">Ověřit celý cyklus</button><span id="checked" role="status"></span></div>
 <details><summary style="cursor:pointer;font-weight:600;padding:8px" onclick="if(!this.parentElement.open)$('designChecks').innerHTML=designChecks()">Zkontrolovat návrh</summary><div id="designChecks"></div></details>
 <small class="attention">Vedení, pružiny a odchod odpadu ověř v CAD.</small><p id="cycleStatus" role="status" class="${v.error ? "bad" : ""}">${stripOverview ? overviewFrame(stripOverview).title : cycleCaption()+n+" / "+actions.length+" · "+esc(v.error || (n ? labelA(actions[n - 1]) : stripPass===2?"Otočený pás":"Čistý pás"))}</p>
 ${stripOverview?"":indexNote()+"<details id=cycleDetails><summary>Upravit časování a kroky</summary>"+passSelector()+timingGrid()+timeline()+"</details>"}</div><details id="advancedStops" ${placing?"open":""}><summary>Pokročilé úpravy dorazů</summary><button id="manualStops" onclick="stopSetup(false)">Začít bez dorazů</button>
 <aside ${stripOverview?"inert":""}>${stopPanel(v)}<details id="partsMenu" ${placing || !stops.length ? "open" : ""}><summary>＋ Přidat doraz</summary><small>Chyť doraz a přetáhni ho na zelenou hranu či otvor.</small>
 ${["side", "spring", "pilot"].map((t, i) => `<button class="pick ${placing === t ? "primary" : ""}" style="touch-action:none" onpointerdown="stopDrag(event,'${t}')" onclick="placing='${t}';render()">${["▰  Boční doraz", "◉  Pružinový doraz", "◎  Hledáček"][i]}</button>`).join("")}
 <button class="pick" ${!c.cutter || stops.some((d) => d.type === "fixed") ? "disabled" : ""} onclick="fixedStop()">▣ Pevný do zářezu</button></details>
 ${placing && placing !== "side" && !existingHoles(v).length ? "<p>Nejdřív vyraz otvor.</p>" : ""}
 ${pinControls(stops.find((d) => d.id === sel))}
 <small>Pevný doraz se přidá s ostřihovačem.</small><h3>Za krok ${n} vlož</h3>
 <select aria-label="Doraz" onchange="selectStop(+this.value)">${stops.map((d) => `<option value="${d.id}" ${sel === d.id ? "selected" : ""}>D${d.id} · ${v.up[d.id] || d.type === "fixed" ? "venku" : "uvnitř"}</option>`).join("")}</select>
 <select id="actionType" hidden>${["out", "in", "feed", "cut"].map((t) => "<option>" + t + "</option>").join("")}</select>
 <div class="row">${["Vysunout", "Zasunout", "Posunout pás", "Střih"].map((label, i) => `<button onclick="$('actionType').selectedIndex=${i};addA()">${label}</button>`).join("")}</div>
 <p><button ${n ? "" : "disabled"} onclick="flagCycle();actions.splice(${n - 1},1);seekCycle(${n - 1})">Smazat krok</button> <button onclick="removeStop()">Smazat doraz</button></p></aside></details></div>`;
}
function stopDrag(e, type) {
  if (playing) return;
  placing = type;
  $("cycle").outerHTML = picture(cursor, true);
  const node = e.currentTarget;
  node.setPointerCapture(e.pointerId);
  node.onpointermove = ev=>{
    if(node.hasPointerCapture(ev.pointerId))previewStop($("cycle"),ev);
  };
  node.onpointercancel=()=>{placing="";render()};
  node.onpointerup = (ev) => {
    $("cycle").querySelector("[data-candidate]")?.remove();
    const svg = $("cycle");
    if (svg.contains(document.elementFromPoint(ev.clientX, ev.clientY))) {
      insertStop({
        currentTarget: svg,
        clientX: ev.clientX,
        clientY: ev.clientY,
      });
      node.onclick = null;
    }
  };
}
