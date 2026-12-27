const stopNames = {
  side: "Boční posuvný",
  spring: "Spodní pružinový",
  fixed: "Pevný",
  pilot: "Přímý hledáček",
};
function stopRect(d) {
  const top = d.type === "fixed" ? d.y + d.r : layout().B;
  const bottom = d.type === "fixed" ? d.y - d.r : d.y;
  return [
    [d.x, bottom],
    [d.x + 2 * d.r, bottom],
    [d.x + 2 * d.r, top],
    [d.x, top],
  ];
}
function clash(a, b) {
  const ra = ["side", "fixed"].includes(a.type),
    rb = ["side", "fixed"].includes(b.type);
  if (ra && rb) return separation(stopRect(a), stopRect(b)) < 1e-7;
  if (ra || rb) return hit(ra ? b : a, stopRect(ra ? a : b));
  return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
}
function hardwareIssue() {
  const { B, P } = layout();
  for (const [i, d] of stops.entries()) {
    if (
      d.type === "fixed" &&
      (!c.cutter ||
        Math.abs(d.x - P) > 0.001 ||
        d.y - d.r < B - c.trim ||
        d.y + d.r > B)
    )
      return `D${d.id} nedosedá do zářezu`;
    if (
      d.type === "side" &&
      (d.y < 0 ||
        d.y >= B ||
        (d.stroke != null && d.stroke < B - d.y - 0.00001))
    )
      return `D${d.id} nemá dostatečný zdvih nebo leží mimo pás`;
    if (d.length != null && d.stroke != null && d.length <= d.stroke)
      return `D${d.id} je kratší než potřebný zdvih`;
    const other = stops.slice(i + 1).find((t) => clash(d, t));
    if (other) return `D${d.id} a D${other.id} se překrývají`;
  }
  return "";
}
function editHardware(id, key, value) {
  const d = stops.find((t) => t.id === id);
  if (
    !d ||
    !Number.isFinite(value) ||
    value < 0 ||
    (["r", "length", "stroke"].includes(key) && value === 0)
  )
    return render();
  if (key === "r" && ["spring", "pilot"].includes(d.type)) {
    flagCycle();
    return resizeStop(value);
  }
  const old = { ...d };
  d[key] = key === "r" ? value / 2 : value;
  const issue =
    hardwareIssue() ||
    (d.type !== "fixed" && collision(d) ? "Doraz zasahuje do střižníku." : "");
  if (issue) {
    Object.assign(d, old);
    if (old[key] == null) delete d[key];
    alert(issue);
  } else flagCycle();
  render();
}
function stopPanel(v) {
  const d = stops.find((t) => t.id === sel);
  if (!d) return "";
  const field = (k, n, x) =>
    `<label>${n}<input type="number" step="any" min="0" value="${x == null ? "" : +x.toFixed(5)}" onchange="editHardware(${d.id},'${k}',+this.value)"></label>`;
  const type = d.type,
    pin = type === "spring" || type === "pilot";
  const contact = d.wall
    ? "Hrana výřezu"
    : d.contact
      ? "Otvor " + (d.contact.index + 1)
      : type === "fixed"
        ? "Zářez"
        : "Čelo pásu";
  return `<details id="hardware" ${d.indexPin?"open":""}><summary>D${d.id} · ${stopNames[type]}</summary><p>${contact} · ${type === "fixed" ? "pevný" : type === "side" ? "boční posuv" : "svislý pohyb"}</p>
 <div class="fields">${field("x", "X (mm)", d.x)}${field("y", "Y (mm)", d.y)}${field("r", pin ? "Ø (mm)" : "Šířka (mm)", 2 * d.r)}${type === "fixed" ? "" : field("stroke", "Zdvih (mm)", d.stroke ?? (type === "side" ? layout().B - d.y : null))}${field("length", "Délka (mm)", d.length)}</div>
 ${type === "spring" ? springSection(v.up[d.id] || 0) : ""}
 <small>Rozměry vedení a odchod odpadu ověř v CAD.</small></details>`;
}
function springSection(up) {
  return `<svg viewBox="0 0 180 140" aria-label="Řez pružinovým dorazem"><path d="M10 40h58v68H10zM112 40h58v68h-58z" fill="#b9ccdf"/><path d="M10 24H65V34H10ZM115 24h55v10h-55z" fill="#879bae"/><path d="M72 ${45 - 28 * up}l9-8h26v46H72z" fill="#e1ae67" stroke="#92510d"/><path d="M90 ${83 - 28 * up} ${Array.from({ length: 8 }, (_, i) => "L" + (i % 2 ? 75 : 105) + " " + (83 - 28 * up + ((45 + 28 * up) * (i + 1)) / 8)).join(" ")} M62 129h56" fill="none" stroke="#344e74" stroke-width="2"/></svg>`;
}
function timeline() {
  return `<details id="timeline"><summary>Časová posloupnost · ${actions.length} akcí</summary>${actions
    .map(
      (
        [kind, id, time],
        i,
      ) => `<div class="row"><button onclick="seekCycle(${i + 1})">${i + 1}. ${labelA(actions[i])}</button>
 ${
   ["in", "out"].includes(kind)
     ? `<select aria-label="Doraz pro akci ${i + 1}" onchange="actions[${i}][1]=+this.value;flagCycle();seekCycle(${i + 1})">${stops
         .filter((t) => t.type !== "fixed")
         .map(
           (t) =>
             `<option value="${t.id}" ${id === t.id ? "selected" : ""}>D${t.id}</option>`,
         )
         .join("")}</select>`
     : ""
 }
 <label>Čas (s)<input style="width:76px" type="number" step=".1" min=".1" max="60" value="${time ?? 1}" onchange="if(+this.value>=.1&&+this.value<=60){actions[${i}][2]=+this.value;flagCycle()}else render()"></label>
 <button onclick="moveA(${i},-1)">↑</button><button onclick="moveA(${i},1)">↓</button><button onclick="actions.splice(${i},1);flagCycle();seekCycle(${i})">×</button></div>`,
    )
    .join("")}</details>`;
}
function actionTime(n) {
  const t = actions[n]?.[2];
  return Number.isFinite(t) && t >= 0.1 && t <= 60 ? t : 1;
}
function advanceCycle(origin, elapsed) {
  let n = Math.floor(origin);
  elapsed += (origin - n) * actionTime(n);
  while (n < actions.length && elapsed+1e-9 >= actionTime(n)) {
    elapsed = Math.max(0,elapsed-actionTime(n));
    n++;
  }
  return n === actions.length ? n : n + elapsed / actionTime(n);
}
function fixedStop() {
  if (!c.cutter || stops.some((d) => d.type === "fixed")) return;
  const { P, B } = layout();
  sel = Math.max(0, ...stops.map((d) => d.id)) + 1;
  stops.push({
    id: sel,
    type: "fixed",
    x: P,
    y: B - c.trim / 2,
    r: Math.min(P / 6, c.trim / 3),
  });
  flagCycle();
  render();
}
