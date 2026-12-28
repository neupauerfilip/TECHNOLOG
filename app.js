function field(k, label) {
  return `<label>${label}<input type="number" min="0.01" step="any" value="${c[k]}" onchange="if(+this.value>0)set('${k}',+this.value)"></label>`;
}
function go(i) {
  stopDraft=null;
  if(stripOverview){stripOverview=null;stripPass=1;cursor=0;}
  edgePick=null;
  cancelAnimationFrame(playing);
  playing = 0;

  tab = i;
  render();
}
function set(k, v) {
  c[k] = v;
  suggestPlans();
  render();
}
function renderFull() {
  $("nav").innerHTML = [
    ["Projekt", 0],
    ["Materiál", 7],
    ["Nástřih", 1],
    ["Operace", 6],
    ["Cyklus a dorazy", 2],
    ["Výpočty", 4],
    ["Konstrukce", 8],
    ["Výstupy", 5],
    ["Knihovna", 9],
  ]
    .map(
      ([n, i]) =>
        `<button class="${tab === i ? "primary" : ""}" onclick="go(${i})">${n}</button>`,
    )
    .join("");
  if (tab === 1) {
    if (!manual) optimize();
    nestRender();
  }
  if (tab === 6) $("content").innerHTML = operationsView();
  if (tab === 2 || tab === 3) {
    let v = sim(cursor);
    $("content").innerHTML =
      `<h2>Pracovní cyklus · ${Math.ceil(cursor)} / ${actions.length}</h2><div class="row">${cycleButtons()}<button onclick="$('catalog').hidden=!$('catalog').hidden">+ Přidat doraz</button></div><div id="catalog" hidden><button onclick="placing='side';render()">Boční posuvný</button><button onclick="placing='spring';render()">Spodní pružinový</button><button onclick="placing='pilot';render()">Přímý hledáček</button></div><p>${placing ? "Vyber kontaktní hranu ve výkresu." : ""}</p>${picture(cursor, true)}<p id="cycleStatus" style="color:${v.error ? "#a33" : "#365e82"}">${esc(stripOverview ? overviewFrame(stripOverview).title : v.error ? "Krok " + v.at + " · " + v.error : cycleCaption() + (cursor ? labelA(actions[Math.ceil(cursor) - 1]) : stripPass===2?"Otočený pás":"Čistý pás"))}</p><div class="row"><select onchange="sel=+this.value;render()">${stops.map((d) => `<option value="${d.id}" ${sel === d.id ? "selected" : ""}>D${d.id} ${d.type === "side" ? "boční" : d.type === "fixed" ? "pevný" : d.type === "pilot" ? "hledáček" : "pružinový"}</option>`).join("")}</select><select id="actionType"><option value="out">Vysunout</option><option value="in">Zasunout</option><option value="feed">Posun</option><option value="cut">Zdvih lisu</option></select><button onclick="addA()">+ Akce</button><button onclick="removeStop()">Odebrat doraz</button></div><h3>Animační podokno</h3>${actions.map((a, i) => `<div class="row"><button onclick="seekCycle(${i + 1})">${i + 1}. ${labelA(a)}</button><button onclick="moveA(${i},-1)">↑</button><button onclick="moveA(${i},1)">↓</button><button onclick="actions.splice(${i},1);cursor=0;render()">×</button></div>`).join("")}<p><button onclick="seekCycle(actions.length)">Prověřit celý cyklus</button></p><small>Pružinový doraz: pouze kontrola polohy vůči střižníkům, nikoli funkční simulace pružiny.</small>`;
  }
  if (tab === 4)
    $("content").innerHTML =
      "<h2>Výpočty</h2>" +
      (practice() ? "" : factorInputs()) +
      calcTable() +
      "<p>Odhady součinitelů nejsou ověřené normové hodnoty.</p>";
  if (tab === 0) {
    $("content").innerHTML = `
<div class="bar"><h2>Projekt</h2><div class="row"><label class="file">Otevřít projekt<input hidden id="projectOpen" type="file" accept=".tech,.json" onchange="load(this.files[0])"></label><button onclick="save()">Uložit projekt</button><button class="primary" onclick="go(1)">Nástřihový plán →</button></div></div>
${identification()}<div class="editor"><div><div class="bar"><b>${esc(G.name || "Ukázkový díl")}</b><span>${practice() ? "" : f(net()) + " mm² · "}${G.holes.length} otvorů</span></div><div id="partPreview">${partView()}</div>${measurePanel()}
<label class="upload">＋ Importovat výstřižek<input hidden type="file" accept=".dxf,.step,.stp,.iges,.igs,.sldprt" onchange="importPart(this.files[0]);this.value=''"><small>DXF · STEP · IGES · SolidWorks SLDPRT jako příloha</small></label><p id="cadStatus" role="status"></p>
<small>DXF přijímá úsečky, oblouky, uzavřené polyčáry a kružnice. Pro STEP a IGES vyberte rovinnou plochu. Ze SolidWorks exportujte rozvin. Po importu ověřte rozměry a tloušťku.</small></div>
<aside><h3>Vlastnosti dílu</h3><p>${esc(c.material || "Doplňte materiál")} · ${f(c.t)} mm</p><p>${G.outer.length} úseků obrysu</p><button onclick="go(7)">Materiál a polotovar →</button><p><button onclick="go(9)">Podklady (${opts.library.length})</button></p></aside></div>`;
  }
  if (tab === 7)
    $("content").innerHTML =
      warnings() +
      `<div class="editor"><div><h3>Materiál a polotovar</h3><div class="fields"><label>Materiál<input value="${esc(c.material)}" required onchange="c.material=this.value.trim();render()"></label>${field("t", "Tloušťka [mm]")}${field("rm", "Rm [MPa]")}${field("L", "Délka [mm]")}${field("W", "Tabule [mm]")}<label>Student <input value="${esc(opts.student)}" onchange="opts.student=this.value"></label><label>Vůle lišt [mm] <input type="number" value="${opts.guide}" min="0" onchange="if(this.value && +this.value>=0)opts.guide=+this.value;render()"></label><label>kv <input type="number" step=".01" value="${opts.kv}" min="0" onchange="if(+this.value>0)opts.kv=+this.value;render()"></label><label>Režim polotovaru <select onchange="stockMode=this.value;suggestPlans();render()"><option value="sheet" ${stockMode === "sheet" ? "selected" : ""}>Tabule</option><option value="strip" ${stockMode === "strip" ? "selected" : ""}>Pás</option><option value="coil" ${stockMode === "coil" ? "selected" : ""}>Svitek</option></select></label><label>Šířka pásu / svitku [mm] <input type="number" value="${followsLayout() ? current().B : opts.stripWidth}" onchange="if(+this.value>0)opts.fitStock=false,opts.stripWidth=+this.value;suggestPlans();render()"></label>${stockFields()}</div>${stockExtras()}${wasteView()}</div><aside>${materialForm()}</aside></div>`;
  if (tab === 8)
    $("content").innerHTML =
      "<h2>Konstrukční parametry</h2>" +
      (practice()
        ? "Vlastní výpočet v režimu studenta."
        : planIssues().length || toolingIssue()
          ? warnings()
          : G.holes.length
            ? reportBody(reportNames[7]) + strength28()
            : "Díl nemá kruhové otvory.");
  if (tab === 9) $("content").innerHTML = libraryView();
  if (tab === 5) {
    $("content").innerHTML =
      `<h2>Závěrečná dokumentace</h2>${exportControls()}<div class="row"><button onclick="opts.reportItems=[...reportNames];render()">Vše</button><button onclick="opts.reportItems=[];render()">Nic</button></div>${reportNames
        .filter((n, i) => !practice() || ![3, 7, 10].includes(i))
        .map(
          (n) =>
            `<p><label><input type="checkbox" ${opts.reportItems.includes(n) ? "checked" : ""} onchange="toggle27('${n}',this.checked)">${reportTitle(n)}</label></p>`,
        )
        .join(
          "",
        )}<label>Výpočty <select onchange="detail=this.value;render()"><option value="full" ${detail === "full" ? "selected" : ""}>Vzorce a výsledky</option><option value="summary" ${detail === "summary" ? "selected" : ""}>Souhrn</option></select></label><div class="row"><button onclick="document.getElementById('report').innerHTML=report()">Náhled</button><button onclick="printReport()">Tisk / PDF</button></div><div id="report"></div>`;
  }
  if (tab === 0) $("content").insertAdjacentHTML("afterbegin", warnings());
  if (tab === 2) $("content").insertAdjacentHTML("afterbegin", cycleControls());
  if (tab === 5) $("content").insertAdjacentHTML("afterbegin", paperControls());
  if (tab === 4) {
    $("content").insertAdjacentHTML("afterbegin", studyControls());
    if (practice() || toolingIssue() || planIssues().length || !G.holes.length)
      return;
  }
  if (tab === 4) {
    let a = opts.strength || { E: 210000, L: 20, n: 2, allow: 800 };
    opts.strength = a;
    $("content").innerHTML +=
      `<section><h3>Pevnostní kontrola</h3>${Object.entries(a)
        .map(
          ([k, v]) =>
            `<label>${{ E: "E [MPa]", L: "Účinná délka [mm]", n: "Bezpečnost", allow: "Dovolený tlak [MPa]" }[k]} <input type="number" min="0.01" value="${v}" onchange="if(+this.value>0){opts.strength.${k}=+this.value;render()}"></label>`,
        )
        .join("")}${strength28()}</section>`;
  }
}

optimize();
render();

const exampleView=new URLSearchParams(location.search).get("ukazka");
if (["otoceni","3d","doraz","vedeni","plan","zapadnuti"].includes(exampleView)) {
  welcome=false;
  partReady=true;
  materialReady=true;
  stockMode="strip";
  opts.fitStock=true;
  c.L=exampleView==="zapadnuti"?2000:740;
  suggestPlans();
  manual=plan("across",exampleView==="zapadnuti"?90:0);
  applyPlan();
  spatial=exampleView==="3d";
  if(exampleView==="zapadnuti")go(1);
  else if(exampleView==="plan"){manual=plan("single",0);manual.autoB=manual.autoP=true;applyPlan();go(1)}
  else {go(2);
  if(exampleView==="vedeni")beginStops();
  else if(exampleView==="doraz")seekCycle(actions.findIndex(a=>a[0]==="out"&&a[1]===sel)+1);
  else if(spatial){opts.speed=1;playCycle()}else showTurn();}
}
