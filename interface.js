// Czech shell strings. Project names, keys and saved data stay independent of locale.
const uiText = {
  cs: {
    sections:["Projekt a výstřižek","Materiál","Nástřihový plán","Pracovní operace","Cyklus a dorazy","Výpočty a těžiště","Konstrukční parametry","Výstupy","Knihovna"],
    advanced:"Všechny nástroje", simple:"Jednoduchý režim", theme:"Vzhled",
    themes:{graphite:"Grafitový",light:"Světlý",system:"Podle systému"},
    title:"Stříhání", category:"Tváření za studena", start:"Nový projekt", open:"Otevřít projekt",
    intro:"Nahraj výkres výstřižku, sestav nástřihový plán a připrav protokol pro návrh střižníku.",
    examples:"Ukázkové projekty", samples:[
      ["zapadnuti","Nástřihový plán","Zapadající řady"],
      ["otoceni","Otočení pásu","Dva průchody"],
      ["vedeni","Rozmístění dorazů","Ruční nastavení"],
      ["doraz","Spodní doraz","Pružinový čep"],
      ["3d","Pracovní cyklus","Prostorový pohled"]
    ]
  }
}.cs;

function themeSelect(value) {
  const mode=Object.hasOwn(uiText.themes,value)?value:"graphite";
  document.documentElement.dataset.theme=mode;
  $("theme").value=mode;
}
const themeControl=$("theme");
themeControl.setAttribute("aria-label",uiText.theme);
for(const [id,title] of Object.entries(uiText.themes)) themeControl.add(new Option(title,id));
try {themeSelect(localStorage.getItem("technolog.theme"))} catch {themeSelect("graphite")}
themeControl.onchange=()=>{
  themeSelect(themeControl.value);
  try {localStorage.setItem("technolog.theme",themeControl.value)} catch {}
};

function toolIcon(path) {
  return `<svg class="uiIcon" aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
}

// Axonometric study of the example strip, separate from project geometry.
function stripStudy(){
  const blank="M0 0H90V25H60V60H15L0 45Z";
  const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
  const holes=circle(18,18,6)+circle(44,44,5)+"M30 12h22a5 5 0 0 1 0 10H30a5 5 0 0 1 0-10Z";
  const outline="M-112 -6H209V66H-112Z";
  const strip=outline+"M-100 0h90v25h-30v35h-45l-15-15Z"+blank+
    circle(118,18,6)+circle(144,44,5)+"M130 12h22a5 5 0 0 1 0 10h-22a5 5 0 0 1 0-10Z";
  const plate=(d,top,side,depth)=>Array.from({length:depth+1},(_,i)=>
    `<path transform="translate(0 ${depth-i}) matrix(1.48 -.69 1.16 .67 200 261)" d="${d}" fill-rule="evenodd" fill="${i===depth?top:side}" stroke="${i===depth?'#e7edf3':side}" stroke-width=".55"/>`).join("");
  return `<svg class="study" role="img" aria-label="Schéma oddělení výstřižku od pásu" viewBox="0 0 610 410">
    <defs>
      <linearGradient id="steel" x2="95%" y2="35%"><stop stop-color="#8996a3"/><stop offset=".37" stop-color="#dae0e5"/><stop offset=".64" stop-color="#99a6b0"/><stop offset="1" stop-color="#e0e6ea"/></linearGradient>
      <linearGradient id="copper" x2=".85" y2=".6"><stop stop-color="#ffb365"/><stop offset="1" stop-color="#ff761f"/></linearGradient>
    </defs>
    ${plate(strip,"url(#steel)","#56636e",6)}
    <g stroke="currentColor" opacity=".8" stroke-dasharray="5 5">${[[0,0],[90,0],[90,25],[60,60],[15,60],[0,45]].map(([x,y])=>`<path d="M${200+1.48*x+1.16*y} ${261-.69*x+.67*y}v-139"/>`).join("")}</g>
    <g transform="translate(0 -139)">${plate(blank+holes,"url(#copper)","#aa4716",7)}</g>
    <g fill="none" stroke="currentColor" stroke-width="1.2"><path d="M367 79l36-35h91M478 178l39 59h55M184 194l-111 52m6-11-6 11 13 1"/></g>
    <g fill="currentColor" font-family="monospace" font-size="13" letter-spacing="1"><circle cx="367" cy="79" r="3"/><circle cx="478" cy="178" r="3"/><text x="404" y="35">VÝSTŘIŽEK</text><text x="504" y="228">PÁS</text><text transform="translate(94 225) rotate(-25)">POSUV</text></g>
  </svg>`;
}

function startScreen(){
  const paths=[
    "M2 5h20v14H2zM5 8h5v4H8v4H5zM19 16h-5v-4h2V8h3z",
    "M20 9a8 8 0 1 0-1 8M20 3v6h-6M8 12h8",
    "M2 8h20v8H2zM6 4v8h3V4zM15 20v-8h3v8z",
    "M3 8h6V4h6v4h6M9 8v4h6V8M8 20h8M9 12l6 2-6 2 6 2-6 2",
    "M12 2l10 5v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10"
  ];
  return `<div class="startScreen"><div class="startPanel">
    <div class="startActions"><div class="discipline">${uiText.category}</div><h2>${uiText.title}</h2><p>${uiText.intro}</p>
    <div class="row"><button class="primary" id="start" onclick="welcome=false;go(0)">${toolIcon("M12 5v14M5 12h14")}${uiText.start}</button>
    <button onclick="$('openTech').click()">${toolIcon("M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z")}${uiText.open}</button>
    <input id="openTech" hidden type="file" accept=".tech" onchange="load(this.files[0])"></div>
    <details id="localProjects" ontoggle="if(this.open)showRecent()"><summary>Rozpracované projekty v tomto zařízení</summary>
      <div id="recent"></div><small>Pro trvalou zálohu ulož soubor .tech.</small></details></div>
    <div class="studyPanel">${stripStudy()}</div></div>
    <h3>${uiText.examples}</h3><div class="samples">${uiText.samples.map(([route,title,note],i)=>
      `<a href="?v=051&ukazka=${route}" target="_blank" rel="noopener">${toolIcon(paths[i])}<div><b>${title}</b><small>${note}</small></div><i aria-hidden="true">${toolIcon("M5 19 19 5M6 5h13v13")}</i></a>`).join("")}</div></div>`;
}
