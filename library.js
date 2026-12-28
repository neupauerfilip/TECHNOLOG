const sourceFields = {
  document: "Číslo dokumentu",
  page: "Strana nebo snímek",
  edition: "Vydání",
  validity: "Platnost",
  note: "Poznámka",
};
function sourceLine(item) {
  return [
    item.name,
    ...Object.keys(sourceFields).map((k) =>
      item.meta?.[k] ? sourceFields[k] + " " + item.meta[k] : "",
    ),
    item.meta?.verified ? "Ověřeno uživatelem" : "Neověřeno",
  ]
    .filter(Boolean)
    .join(" · ");
}
function readModuleSummary(output) {
  try {
    const {name,project} = technologModules.read("cutting");
    output.textContent = [
      name, project.c.material, project.c.t + " mm",
      "Šířka pásu " + f(project.manual.B) + " mm",
      "Dorazy " + project.stops.length,
      "Přílohy " + project.opts.library.length,
    ].join(" · ");
  } catch {
    output.textContent = "Přehled modulu nelze načíst. Projekt zůstává otevřený.";
  }
}
function libraryView() {
  return `<h2>Knihovna projektu</h2>
 ${typeof technologModules !== "undefined" && technologModules ?
   '<div class="row"><button id="moduleRead" onclick="readModuleSummary(this.nextElementSibling)">Načíst přehled modulu</button><output aria-live="polite"></output></div>' : ""}<p>Podklady jsou uloženy v projektu. Před sdílením ověřte práva k přílohám.</p>
 <div class="row"><input aria-label="Přidat podklady" type="file" multiple onchange="addDocs(this.files)">
 <input id="findSource" type="search" placeholder="Název, dokument, poznámka" oninput="filterSources()">
 <label><input id="verifiedOnly" type="checkbox" onchange="filterSources()">Ověřené uživatelem</label></div>
 ${opts.library
   .map(
     (
       item,
       i,
     ) => `<details data-source="${i}"><summary>${esc(item.name)} ${item.original ? "· geometrie projektu" : ""}</summary>
 <div class="fields">${Object.entries(sourceFields)
   .map(
     ([k, label]) =>
       `<label>${label}<input value="${esc(item.meta?.[k] || "")}" onchange="updateSource(${i},'${k}',this.value)"></label>`,
   )
   .join("")}
 <label><input type="checkbox" ${item.meta?.verified ? "checked" : ""} onchange="updateSource(${i},'verified',this.checked)">Ověřil jsem podklad</label></div>
 <button onclick="downloadDoc(${i})">Stáhnout kopii</button></details>`,
   )
   .join("")}`;
}
function updateSource(i, key, value) {
  const item = opts.library[i];
  item.meta ??= {};
  item.meta[key] = value;
  filterSources();
}
function filterSources() {
  const query = $("findSource").value.toLocaleLowerCase("cs");
  for (const row of document.querySelectorAll("[data-source]")) {
    const item = opts.library[row.dataset.source];
    row.hidden =
      ($("verifiedOnly").checked && !item.meta?.verified) ||
      !sourceLine(item).toLocaleLowerCase("cs").includes(query);
  }
}
