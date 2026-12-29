function compareLayouts() {
  const best=bestRow(), fixed=protectedGroup(manual) ? "disabled" : "";
  const dialog=document.createElement("dialog");
  dialog.className="layoutCompare";
  dialog.setAttribute("aria-labelledby","comparisonTitle");
  dialog.innerHTML=`<div class="compareHead"><h2 id="comparisonTitle">Porovnat rozložení</h2>
    <button autofocus onclick="this.closest('dialog').close()">Zavřít ×</button></div>
    <p>${fixed?"Pro výběr nejdřív uvolni zámky a vazby. ":""}Kliknutím zvětšíš výkres. Náhledy ukazují opakování skupiny. ${stockMode==="coil"?"Využití se počítá pro jednu periodu svitku.":""}</p>
    <div class="choices">${variants.map((v,i)=>strategyCard(v,i,best,fixed)).join("")}</div>`;
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
function enlargeLayout(button) {
  const zoom=document.createElement("dialog");
  zoom.className="layoutCompare enlarged";
  const name=button.closest("article").querySelector("h3").textContent;
  zoom.setAttribute("aria-label",name);
  zoom.innerHTML=`<div class="compareHead"><h2>${esc(name)}</h2><button autofocus onclick="this.closest('dialog').close()">Zpět k porovnání</button></div>`;
  zoom.append(button.querySelector("svg").cloneNode(true));
  zoom.onclose=()=>zoom.remove();
  document.body.append(zoom);
  zoom.showModal();
}
function strategyCard(z, i, best, fixed) {
  const s=stock(z), p=feedPattern(z);
  const title=["Jedna řada","Dvě řady","Jedna řada · dva průchody","Dvě řady · dva průchody"][i];
  const issue=validPlan(z)[0] ||
    (z.mode==="reverse" && (s.continuous ? "Pro otočení zvol pás s délkou místo svitku." : reverseRegistration(z).error)) ||
    (!s.pieces && "Nevychází ani jedna skupina.");
  const limit=toolingIssue(z);
  const recommended=!issue && !limit && i===best && !practice();
  const note=issue || (limit ? "Zvyš limit na "+p.tools.length+" ks za zdvih." :
    recommended ? "Doporučeno podle využití" : i>=2 ? "Ověř druhé ustavení" : "");
  const repeats=Math.min(6,Math.max(1,Math.round(1.35*z.B/z.P)),s.continuous?6:Math.max(1,s.groups));
  return `<article class="layoutOption ${recommended?"recommended":""}">
    <h3>${title}</h3>
    <div class="layoutInfo">
      ${issue?'<strong class="problem">Nevyhovuje</strong>':practice()?"":`<div><strong>${f(s.eta)} %</strong> využití</div>`}
      <div>Šířka ${f(z.B)} mm · krok ${f(p.step)} mm</div>
      <div>${issue?"":s.pieces+(s.continuous?" ks ve skupině":" ks celkem")+" · "}průchody ${p.passes}</div>
      <div>Obvodové střižníky ${p.tools.length}</div>
      <small class="${issue||limit?"problem":""}">${esc(note)}</small>
      <button class="chooseLayout ${recommended?"primary":""}" ${fixed||issue?"disabled":""}
        onclick="this.closest('dialog').close();pickRow(${i})">Vybrat rozložení</button>
    </div>
    <button class="layoutDrawing" aria-label="Zvětšit náhled – ${title}" onclick="enlargeLayout(this)">
      ${nestSVG(false,z,true,repeats)}
      <span aria-hidden="true">${toolIcon("M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8M10 6v8")}</span>
    </button>
  </article>`;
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
    shape = partAt(tool.a,tool.x,tool.y,tool.flip);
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
  const tr=turnOf(z);
  const change=tr===turns.rotate?`translate(${r.length} ${z.B}) rotate(180)`:`translate(${tr.x<0?r.length:0} ${tr.y<0?z.B:0}) scale(${tr.x} ${tr.y})`;
  const old = flipped
    ? `<g transform="${change}">${run(r.start, r.groups, "white")}</g>`
    : "";
  return `<p>${flipped ? "2. průchod · "+turnOf(z).label : "1. průchod"} · ${done} / ${r.groups} · od čela ${f(flipped ? r.second : r.start)} mm${r.groups > 500 ? " · zobrazeno prvních 500 poloh na průchod" : ""}</p>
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
  const a = partAt(base.a,base.x,base.y,base.flip),
    b = partAt(p.a,p.x,p.y,p.flip);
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
 <div class="fields"><label>Počet řad<input id="rows" type="number" step="1" min="1" value="${rowCount(z)}"></label><label>Dílů na řadu<input id="cols" type="number" step="1" min="1" value="${Math.ceil(z.parts.length/rowCount(z))}"></label></div>
 <button onclick="buildArray(+$('rows').value,+$('cols').value)">Srovnat do řad pro 1 průchod</button>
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

// Rows are counted across the strip. A second pass may use the same row.
function rowCount(z){
  if(z.mode==="reverse")return acrossRows(z)?2:1;
  let end=-Infinity,rows=0;
  for(const p of [...z.parts].sort((a,b)=>a.y-b.y)){
    if(p.y>=end-1e-6)rows++;
    end=Math.max(end,p.y+box(p).h);
  }
  return rows;
}
function choosePattern(rows,passes){
  if(protectedGroup(manual))return alert("Nejdřív uvolni zámky a vazby.");
  if(passes===2&&(stockMode==="coil"||c.cutter))return alert("Pro otočení zvol konečný pás bez ostřihovače.");
  const mode=passes===2?(rows===2?"across":"reverse"):(rows===2?"double":"single");
  const next=plan(mode,manual.parts[0].a);
  if(manual.parts.length>2&&!confirm("Rozmístit díly znovu? Původní skupinu obnovíš tlačítkem Zpět o úpravu."))return;
  edit(()=>{
    manual=next;
    manual.autoB=true;
    manual.autoP=passes===1||acrossRows(manual);
    chosenPart=0;
    selectedParts.clear();
    edgePick=null;
    fullNest=false;
  });
}
function patternPicker(z){
  const n=rowCount(z),p=feedPattern(z),k=p.passes;
  function choices(title,kind,current){
    return `<div><strong>${title}</strong><div class="segments">${[1,2].map(i=>{
      const rows=kind==="rows"?i:n,passes=kind==="passes"?i:k;
      return `<button id="${kind}${i}" aria-pressed="${i===current}" ${i===current||rows>2||passes===2&&(stockMode==="coil"||c.cutter)?"disabled":""} onclick="choosePattern(${rows},${passes})">${kind==="rows"?(i===1?"1 řada":"2 řady"):(i===1?"1 průchod":"2 průchody")}</button>`;
    }).join("")}</div></div>`;
  }
  const msg=k===2?(n===2?"Nejdřív zelený díl. "+turnOf(z).label+" a stříhat modrý díl stejným nástrojem.":"Nejdřív každý druhý díl. Po otočení pásu se vystřihnou mezery."):n===1?"Díly jdou za sebou v jedné řadě.":n+" řady se stříhají současně.";
  const tools=p.tools.length;
  return `<div class="patternPicker">${choices("Kolik řad?","rows",n)}${choices("Kolik průchodů?","passes",k)}
  <div><b>${tools} ks na zdvih</b><br>${msg}
  ${stockMode==="coil"||c.cutter?"<br>Otočit lze jen konečný pás bez ostřihovače.":""}
  ${toolingIssue(z)?`<button onclick="opts.limit=${tools};render()">Povolit ${tools} ks na zdvih</button>`:""}</div></div>`;
}
function groupStrip(z){
  if(fullNest)return "";
  const parts=z.parts.map(t=>partAt(t.a,t.x,t.y,t.flip));
  const drawings=Array.from({length:3},(_,j)=>`<g transform="translate(${j*z.P} 0)" opacity="${j?0.48:1}">
    <rect width="${z.P}" height="${z.B}" fill="${j?'none':'#e0f6f1'}" stroke="#718fad" vector-effect="non-scaling-stroke" />
    ${parts.map((p,i)=>`<polygon points="${p.p.map(([x,y])=>x+','+(z.B-y)).join(' ')}" fill="${z.mode==="reverse"&&i?'#3775bf':'#148474'}" stroke="white" vector-effect="non-scaling-stroke"/>`).join("")}</g>`).join("");
  return `<div class="repeatStrip"><svg viewBox="0 0 ${3*z.P+endExtra(z)} ${z.B}" aria-label="Skupina a dvě ukázkové kopie">${drawings}</svg><small>Táhni díl, modrým bodem ho otočíš. ${z.parts.length===1?"Tento díl":"Tyto díly tvoří skupinu. Celé rozmístění"} se na pásu opakuje každých ${f(z.P)} mm. Světlé kopie se mění automaticky.</small></div>`;
}
