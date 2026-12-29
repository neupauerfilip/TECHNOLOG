async function addDocs(files, original = false) {
  for (let file of files) {
    let data = await new Promise((ok, no) => {
      let r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = no;
      r.readAsDataURL(file);
    });
    if (original) for (const doc of opts.library) doc.original = false;
    opts.library.push({ name: file.name, data, original });
  }
  if (!original) {
    render();
    queueDraft();
  }
}
const binaryPrefix = "data:application/octet-stream;base64";
function attachmentPrefix(value) {
  // FileReader MIME type, optional parameters, then base64. Older archives may omit it.
  const token = "[a-z0-9!#$%&'*+.^_`|~-]+";
  const pattern = new RegExp("^data:"+token+"/"+token+"(;"+token+"="+token+")*;base64$", "i");
  return typeof value === "string" && pattern.test(value) ? value : binaryPrefix;
}
function downloadDoc(i) {
  let a = document.createElement("a");
  // Download as bytes regardless of the archived media type.
  const data = opts.library[i].data;
  a.href = binaryPrefix + data.slice(data.indexOf(","));
  a.download = opts.library[i].name;
  a.click();
}
const initialModel = structuredClone({ c, G });
const identity = {
  title: "Název úlohy",
  school: "Škola",
  className: "Třída",
  drawing: "Číslo výkresu",
  date: "Datum",
  revision: "Revize",
  note: "Poznámka",
};
let fileName = "projekt.tech",
  lastSaved = "",
  draftKey = "",
  pendingSave;
function identification() {
  return `<details><summary>Identifikace projektu · ${esc(opts.title || fileName)}</summary><div class="fields">${Object.entries(
    identity,
  )
    .map(
      ([k, label]) =>
        `<label>${label}<input type="${k === "date" ? "date" : "text"}" value="${esc(opts[k] || "")}" onchange="opts.${k}=this.value"></label>`,
    )
    .join(
      "",
    )}</div></details><div class="row"><button onclick="newProject()">Nový projekt</button><button onclick="save(true)">Uložit jako…</button><button onclick="showRecent()">Obnovit z prohlížeče</button><small id="draftStatus">${esc(lastSaved)}</small></div><div id="recent"></div>`;
}
function projectData() {
  return {
    version: 32,
    module: "cutting",
    angleStep,
    moveStep,
    variants,
    cursor,
    sel,
    fullNest,
    c,
    G,
    actions,
    stops,
    selectedSections,
    detail,
    manual,
    stockMode,
    opts,
    calculations:
      practice() || planIssues().length || toolingIssue() ? null : calcRows(),
  };
}
function archive() {
  const data = projectData(),
    entries = {};
  const library = opts.library.map((item, i) => {
    const path = "attachments/" + i;
    const [prefix, encoded] = item.data.split(",");
    entries[path] = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
    return {
      path,
      name: item.name,
      meta: item.meta,
      prefix,
      original: !!item.original,
    };
  });
  data.opts = { ...opts, library };
  entries["project.json"] = fflate.strToU8(JSON.stringify(data));
  return fflate.zipSync(entries, { level: 1 });
}
async function unpack(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 80) return JSON.parse(fflate.strFromU8(bytes));
  let size = 0;
  const entries = fflate.unzipSync(bytes, {
    filter: (entry) => {
      size += entry.originalSize;
      if (size > 256 * 1024 * 1024)
        throw Error("Rozbalený projekt přesahuje 256 MB.");
      return true;
    },
  });
  if (!entries["project.json"]) throw Error("Chybí project.json");
  const o = JSON.parse(fflate.strFromU8(entries["project.json"]));
  for (const item of o.opts.library) {
    const data = entries[item.path];
    if (!data) throw Error("Chybí příloha");
    let binary = "";
    for (let i = 0; i < data.length; i += 32768)
      binary += String.fromCharCode(...data.subarray(i, i + 32768));
    item.prefix = attachmentPrefix(item.prefix);
    item.data = item.prefix + "," + btoa(binary);
  }
  return o;
}
function save(as = false) {
  if (as) {
    const name = prompt("Název projektu", fileName);
    if (!name?.trim()) return;
    fileName = name.trim().replace(/\.tech$/i, "") + ".tech";
  }
  const a = document.createElement("a");
  try {
    a.href = URL.createObjectURL(
      new Blob([archive()], { type: "application/zip" }),
    );
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) {
    alert("Uložení selhalo. " + e.message);
  }
}
function openDrafts() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("technolog-drafts", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("projects");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function persistDraft() {
  clearTimeout(pendingSave);
  pendingSave = null;
  if (!draftKey) draftKey = Date.now() + "-" + Math.random();
  const key = draftKey;
  const value = structuredClone({
    time: Date.now(),
    fileName,
    data: projectData(),
  });
  try {
    const db = await openDrafts();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("projects", "readwrite");
      tx.objectStore("projects").put(value, key);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    lastSaved =
      "Místní kopie · " + new Date(value.time).toLocaleTimeString("cs-CZ");
  } catch {
    lastSaved = "Místní uložení selhalo. Stáhněte soubor .tech.";
  }
  if ($("draftStatus")) $("draftStatus").textContent = lastSaved;
}
function queueDraft() {
  clearTimeout(pendingSave);
  pendingSave = setTimeout(persistDraft, 750);
}
async function showRecent() {
  const target = $("recent");
  target.replaceChildren();
  try {
    const db = await openDrafts();
    const req = db.transaction("projects").objectStore("projects").getAll();
    req.onsuccess = () => {
      const rows = req.result.sort((a, b) => b.time - a.time);
      if (!rows.length)
        target.textContent = "Prohlížeč nemá žádné uložené projekty.";
      for (const row of rows.slice(0, 10)) {
        const btn = document.createElement("button");
        btn.textContent =
          (row.data.opts.title || row.fileName) +
          " · " +
          new Date(row.time).toLocaleString("cs-CZ");
        btn.onclick = () =>
          load(new File([JSON.stringify(row.data)], row.fileName));
        target.append(btn);
      }
      db.close();
    };
  } catch {
    target.textContent = "Úložiště není dostupné.";
  }
}
function newProject() {
  if (!confirm("Otevřít nový projekt s ukázkovou geometrií?")) return;
  if (pendingSave) persistDraft();
  draftKey = "";
  lastSaved = "";
  fileName = "projekt.tech";
  ({ c, G } = structuredClone(initialModel));
  opts = structuredClone(defaultOptions);
  c.material = "";c.k=1.3;
  partReady=materialReady=false;welcome=guided;
  chosenPart = 0;
  angleStep = 5;
  moveStep = 1;
  stockMode = "sheet";
  fullNest = false;
  detail = "full";
  clearHistory();
  suggestPlans();
  optimize();
  go(0);
}
document.addEventListener("keydown", (e) => {
  if (!e.ctrlKey || e.altKey) return;
  const fn = {
    s: () => save(e.shiftKey),
    n: newProject,
    o: () => {
      go(0);
      $("projectOpen").click();
    },
    p: () => {
      go(5);
      printReport();
    },
  }[e.key.toLowerCase()];
  if (fn) {
    e.preventDefault();
    fn();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.type !== "file") queueDraft();
});
document.addEventListener("click", (e) => {
  if (e.target.closest("button") && !e.target.closest("#recent")) queueDraft();
});
document.addEventListener(
  "pointerup",
  (e) => {
    if (e.target.closest("#nestCanvas")) queueDraft();
  },
  true,
);
async function load(file) {
  try {
    if (!file) return;
    let o = await unpack(file);
    if (![27, 30, 31, 32].includes(o.version)) {
      if (![10, 26].includes(o.version)) throw Error("Neznámá verze projektu");
      chosenPart = 0;
      clearHistory();
      opts = structuredClone(defaultOptions);
      angleStep = 5;
      moveStep = 1;
      fullNest = false;
      c = o.c;
      G = o.G;
      actions = o.actions || [];
      stops = o.stops || [];
      detail = o.detail || "full";
      selectedSections = o.selectedSections || sections.slice();
      manual = o.manual || plan(c.mode, c.a);
      stockMode = o.stockMode || "sheet";
      cursor = 0;
      sel = stops[0]?.id || 0;
      suggestPlans();
      render();
      return;
    }
    checkProject(o);
    if (pendingSave) persistDraft();
    draftKey = "";
    lastSaved = "";
    fileName = file.name.replace(/\.(tech|json)$/i, "") + ".tech";

    c = o.c;
    G = o.G;
    actions = o.actions;
    stops = o.stops;
    selectedSections = o.selectedSections;
    detail = o.detail;
    manual = o.manual;
    stockMode = o.stockMode;
    opts = { ...structuredClone(defaultOptions), returns:true, ...o.opts,customK:true };
    angleStep = o.angleStep || 5;
    moveStep = o.moveStep || 1;
    fullNest = !!o.fullNest;
    sel = stops.find((d) => d.id === o.sel)?.id || stops[0]?.id || 0;
    placing = "";
    clearHistory();
    suggestPlans();
    if (
      [31, 32].includes(o.version) &&
      Array.isArray(o.variants) &&
      [3,4].includes(o.variants.length) &&
      o.variants.every(
        (z, i) =>
          z.mode === variants[i].mode &&
          (i!==3 || acrossRows(z)) &&
          [z.P, z.B].every((n) => Number.isFinite(n) && n > 0) &&
          z.parts.length === variants[i].parts.length &&
          z.parts.every((p) => [p.x, p.y, p.a].every(Number.isFinite)) &&
          !validPlan(z).length,
      )
    )
      variants = [...o.variants,...variants.slice(o.variants.length)];
    stripPass=1;
    cursor = Math.min(actions.length, o.cursor || 0);
    partReady=true; materialReady=true; welcome=false;
    opts.customCycle=true;
    chosenPart = 0;
    render();
  } catch (e) {
    alert("Projekt nelze načíst: " + e.message);
  }
}
