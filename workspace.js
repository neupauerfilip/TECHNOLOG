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
      const disabled =
        (j > 0 && !partReady) ||
        (j > 1 && needsMaterial) ||
        (j > 2 && issue) ||
        (j === 6 && invalid);
      return `<button data-page="${pages[j]}" ${disabled ? "disabled" : ""} title="${esc(disabled ? issue || invalid : label)}" aria-current="${index === j ? "page" : "false"}" onclick="placing='';go(${pages[j]})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[j]}"/></svg>${label}</button>`;
    })
    .join(
      "",
    )}</div><div class="bar"><h2>${names[index]}</h2><div class="row"><button onclick="guided=false;go(9)">Knihovna</button>${partReady ? '<button onclick="save()">Uložit</button>' : ""}</div></div>`;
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
 <div class="row parts">${z.parts.map((t, i) => `<button class="${i === chosenPart ? "primary" : ""}" onclick="selectedParts.clear();chosenPart=${i};render()">Díl ${i + 1} · ${f(t.a)}°</button>`).join("")}</div>`;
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
