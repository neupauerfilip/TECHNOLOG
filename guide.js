let guided = true,
  welcome = true,
  partReady = false,
  materialReady = false,
  customMaterial = false;
const pages = [0, 7, 1, 6, 2, 4, 5],
  names = [
    "Výstřižek",
    "Materiál",
    "Nástřihový plán",
    "Stříhání a těžiště",
    "Dorazy",
    "Výpočty",
    "Protokol",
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
 <button class="primary" id="start" onclick="welcome=false;go(0)">Střižník →</button> <label class="file">Otevřít projekt<input hidden type="file" accept=".tech" onchange="load(this.files[0])"></label></div><div class="drawing">${partView()}</div></div>`;
    return;
  }
  if (i < 0) {
    guided = false;
    return render();
  }
  $("steps").innerHTML =
    `<div class="bar"><small>KROK ${i + 1} ZE 7</small><div class="row"><button onclick="guided=false;go(9)">Knihovna</button>${partReady ? '<button onclick="save()">Uložit</button>' : ""}</div></div><div class="track">${names.map((n, j) => `<span class="${j <= i ? "active" : ""}" title="${n}"></span>`).join("")}</div><h2>${names[i]}</h2>`;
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
  if (tab === 2) root.innerHTML = guideCycle();
  if (tab === 4) {
    detail = "full";
    root.innerHTML = practice()
      ? calcTable()
      : factorInputs() +
        summaryRows() +
        "<details><summary>Jak se to počítá?</summary>" +
        calcTable() +
        "</details>";
  }
  if (tab === 5)
    root.innerHTML = `<h3>Ulož protokol jako PDF</h3><p>V okně tisku vyber Uložit jako PDF.</p><div class="row"><button class="primary" onclick="printReport(1)">Postup s obrázky</button><button onclick="printReport(2)">Výpočty</button><button onclick="guided=false;go(5)">Vybrat obsah</button></div><div id="report"></div>`;
  const reason = guideBlock();
  $("next").innerHTML =
    `<button onclick="welcome=${i === 0};go(${pages[i - 1] ?? 0})">← Zpět</button><span role="status">${esc(reason || "")}</span>${i < 6 ? `<button class="primary" id="forward" ${reason ? "disabled" : ""} onclick="go(${pages[i + 1]})">Dál →</button>` : '<button class="primary" onclick="save()">Uložit projekt</button>'}`;
}
function summaryRows() {
  if (planIssues().length || toolingIssue()) return warnings();
  return (
    "<table><tr><th>Veličina</th><th>Výsledek</th></tr>" +
    calcRows()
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
  const options = [0, 1].filter(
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
    manual.autoB = manual.autoP = i !== 2;
  });
}
function guidePlan(z, p, num) {
  const best = bestRow(),
    fixed = protectedGroup(z) ? "disabled" : "",
    locked = p.locked ? "disabled" : "";
  return `<div class="row"><label>Polotovar<select id="stock" onchange="stockMode=this.value;suggestPlans();render()">${["strip", "coil", "sheet"].map((m, i) => `<option value="${m}" ${stockMode === m ? "selected" : ""}>${["Pás", "Svitek", "Tabule"][i]}</option>`).join("")}</select></label>
 ${stockMode === "coil" ? "" : field("L", "Délka (mm)")}${stockMode === "sheet" ? field("W", "Šířka tabule (mm)") : ""}
 <label>Max. kusů na zdvih<input type="number" min="1" value="${opts.limit || 1}" onchange="if(+this.value>0&&Number.isInteger(+this.value))opts.limit=+this.value;render()"></label>
 <button class="primary" ${fixed} onclick="refineRows(()=>pickRow(bestRow()))">Najít nejlepší řadu</button><div id="searchStatus"></div></div>
 <div class="choices">${variants.map((v, i) => `<button ${fixed} onclick="pickRow(${i})">${nestSVG(false, v, true)}<span>${["Jedna řada", "Dvě řady", "Otočit pás · 2 průchody"][i]}<br><b>${!canUse(v) ? "Nevyhovuje" : practice() ? "" : f(score(v)) + " %"}</b> ${i === best && !practice() ? "✓ Doporučeno" : i === 2 ? "Pouze náhled" : toolingIssue(v) ? "Potřebuje 2 střižníky" : ""}</span></button>`).join("")}</div>
 <div class="editor"><div><div class="bar"><b>Uprav si rozložení</b><button onclick="fullNest=!fullNest;render()">${fullNest ? "Upravit skupinu" : "Ukázat celý pás"}</button></div>
 <small>${fullNest ? "Náhled má nejvýše 500 skupin, u svitku 12." : "Táhni díl. Modrým bodem ho otočíš. Změny obnoví dorazy."}</small>
 ${nestSVG(fullNest)}<div id="feedback">${feedback()}</div>
 <div class="row"><button onclick="edit(duplicate)">＋ Kopie</button><button ${locked || z.parts.length === 1 ? "disabled" : ""} onclick="edit(removePart)">Odebrat</button><button ${locked} onclick="changeNumber('a',String(${p.a}+90))">↻ 90°</button><button ${past.length ? "" : "disabled"} onclick="restore(past,future)">Zpět o úpravu</button></div></div>
 <aside><h3>Pás (mm)</h3><div class="fields">${num("B", "Šířka", z.B)}${num("P", z.P === feedPattern(z).step ? "Krok" : "Délka skupiny", z.P)}${num("m", "Min. můstek", c.m)}${num("b", "Min. okraj", c.b)}</div>
 ${["B", "P"].map((k, i) => `<p><label><input type="checkbox" ${z["auto" + k] ? "checked" : ""} onchange="edit(z=>z.auto${k}=this.checked)"> Automatická ${i ? "délka skupiny" : "šířka"}</label></p>`).join("")}
 ${trimControls()}<details><summary>Poloha a úhel</summary><div class="fields">${num("x", "X", p.x, locked)}${num("y", "Y", p.y, locked)}${num("a", "Úhel (°)", p.a, locked)}</div></details></aside></div>`;
}
function guideCycle() {
  const v = sim(cursor),
    n = Math.ceil(cursor);
  return `<div class="editor"><div><div class="row">${cycleButtons()}</div>${picture(cursor, true)}
 <p id="cycleStatus" role="status" class="${v.error ? "bad" : ""}">${esc(v.error || (n ? labelA(actions[n - 1]) : "Čistý pás"))}</p>
 <div class="row">${actions.map((a, i) => `<button class="${n === i + 1 ? "primary" : ""}" onclick="seekCycle(${i + 1})">${i + 1}. ${labelA(a)}</button>`).join("")}</div></div>
 <aside><h3>Přidej doraz</h3><small>Přetáhni na zelenou hranu nebo do vyznačeného otvoru. Můžeš také kliknout na typ a pak do obrázku.</small>
 ${["side", "spring", "pilot"].map((t, i) => `<button class="pick ${placing === t ? "primary" : ""}" style="touch-action:none" onpointerdown="stopDrag(event,'${t}')" onclick="placing='${t}';render()">${["▰  Boční doraz", "◉  Pružinový doraz", "◎  Hledáček"][i]}</button>`).join("")}
 ${placing && placing !== "side" && !existingHoles(v).length ? "<p>Nejdřív vyraz otvor.</p>" : ""}
 <small>Pevný doraz se přidá s ostřihovačem.</small><h3>Za krok ${n} vlož</h3>
 <select aria-label="Doraz" onchange="sel=+this.value;render()">${stops.map((d) => `<option value="${d.id}" ${sel === d.id ? "selected" : ""}>D${d.id} · ${v.up[d.id] || d.type === "fixed" ? "venku" : "uvnitř"}</option>`).join("")}</select>
 <select id="actionType" hidden>${["out", "in", "feed", "cut"].map((t) => "<option>" + t + "</option>").join("")}</select>
 <div class="row">${["Vysunout", "Zasunout", "Posunout pás", "Střih"].map((label, i) => `<button onclick="$('actionType').selectedIndex=${i};addA()">${label}</button>`).join("")}</div>
 <p><button ${n ? "" : "disabled"} onclick="actions.splice(${n - 1},1);seekCycle(${n - 1})">Smazat krok</button> <button onclick="removeStop()">Smazat doraz</button></p></aside></div>`;
}
function stopDrag(e, type) {
  if (playing) return;
  placing = type;
  $("cycle").outerHTML = picture(cursor, true);
  const node = e.currentTarget;
  node.setPointerCapture(e.pointerId);
  node.onpointerup = (ev) => {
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
