// Keep the stored section name as a key for older .tech projects.
function reportTitle(name) {
  if(name===reportNames[7])return "Rozměry střižníků a střižnice";
  return name === reportNames[4] ? "Pracovní cyklus – důležité kroky" : name;
}

function cycleFrames() {
  const frames = new Map();
  const info = stock(current());
  const perStroke = feedPattern().tools.length;
  const lastStation = contourStation();
  let finished = 0, prior = "";
  for (let i=1; i<=actions.length && finished<2; i++) {
    if (actions[i-1][0] !== "cut") continue;
    const state = sim(i);
    if (state.error) break;
    const position = state.cuts.at(-1);
    const group = position - lastStation;
    if (!info.continuous && group >= info.groups) break;
    const setting = stops.filter(d=>d.type==="fixed" || state.up[d.id]>.99)
      .map(d=>"D"+d.id).join(" + ");
    // Show the actual contact at the stroke, not each intermediate movement.
    if (finished && setting === prior) break;
    const done = group >= 0;
    if (done) finished += perStroke;
    if (done || setting !== prior) {
      const result = !done ? "Rozběh" : perStroke>1 ? "Hotové kusy × "+finished
        : finished===1 ? "První hotový kus" : "Druhý hotový kus";
      frames.set(i, result+" · "+setting);
    }
    prior = setting;
  }
  for (const i of opts.extraSteps || []) {
    if (Number.isInteger(i) && i>=0 && i<=actions.length && !frames.has(i))
      frames.set(i,i ? labelA(actions[i-1]) : "Výchozí stav");
  }
  for (const i of opts.skipSteps || []) frames.delete(i);
  return frames;
}

function cycleReport() {
  const frames = cycleFrames();
  const end = sim(actions.length);
  const items = [...frames].sort(([a],[b])=>a-b).map(([i,title])=>
    `<div class="figure" data-action="${i}"><h4>Krok ${i} · ${esc(title)}</h4>${picture(i,false,1)}${strokeProtocol(i)}</div>`);
  if (end.error) {
    items.push(`<p>Kontrola cyklu${end.at?" · krok "+end.at:""} — ${esc(end.error)}</p>`);
  } else if (twoPassCycle() && !opts.hideTurn) {
    const registration = reverseRegistration(current());
    if (registration.error) items.push("<p>"+esc(registration.error)+"</p>");
    else items.push(`<div class="figure" data-turn=""><h4>Po otočení pásu o 180° · začátek 2. průchodu</h4>
      ${picture(0,false,2)}<p>Ustavení od opačného čela ${f(registration.second)} mm. Ověř dorazy pro druhý průchod.</p></div>`);
  }
  return items.join("");
}

function partView() {
  let q = partAt(0, 0, 0);
  return `<svg viewBox="-8 -8 ${q.w + 16} ${q.height + 20}"><polygon onclick="pickSize(event,-1)" style="cursor:pointer" points="${q.p.map(([x, y]) => [x, q.height - y].join(",")).join(" ")}" fill="#c9f4ed" stroke="#087e75" stroke-width=".5"/>${q.h
    .map(
      (h,i) =>
        `<g onclick="pickSize(event,${i+2})" style="cursor:pointer">${holeSVG(
          h,
          (x) => x,
          (y) => q.height - y,
          1,
          'fill="white" stroke="#087e75" stroke-width=".5"',
        )}<text text-anchor="middle" x="${h.x}" y="${q.height - h.y}" font-size="3">${holeLabel(h)}</text></g>`,
    )
    .join(
      "",
    )}<text x="0" y="${q.height + 6}" font-size="4">Obálka ${f(q.w)} × ${f(q.height)} mm</text></svg>`;
}
function reportBody(n) {
  let z = current(),
    l = layout();
  if (n === reportNames.at(-1)) return strength28();
  switch (n) {
    case reportNames[0]:
      return (
        Object.entries(identity)
          .filter(([k]) => opts[k])
          .map(([k, label]) => `<p>${label} · ${esc(opts[k])}</p>`)
          .join("") +
        `<p>${esc(opts.student)} · ${esc(c.material)} · Re ${opts.re || "neuvedeno"} · zdroj ${esc(opts.source || "neuveden")} · t=${c.t} mm · Rm=${c.rm} MPa · ${stockMode === "sheet" ? "Tabule " + f(c.L) + " × " + f(c.W) + " mm, pás po " + (opts.turn ? "šířce" : "délce") : stockMode === "strip" ? "Pás " + f(c.L) + " × " + f(stock(current()).width) + " mm" : "Svitek " + f(stock(current()).width) + " mm"}</p>`
      );
    case reportNames[1]:
      return partView() + dimTable(false);
    case reportNames[2]:
      return (
        nestSVG(true) + guideSummary(z,true) + stripEnds(z) +
        (planIssues().length ? "" : stockSummary() + registrationText(z)) +
        `<p>B=${f(z.B)} mm; krok=${f(feedPattern(z).step)} mm · perioda=${f(z.P)} mm; můstek=${c.m} mm; okraj=${c.b} mm; využití=${practice() ? "vlastní výpočet" : planIssues().length ? planIssues().join(", ") : f(score(z)) + " %"}</p>`
      );
    case reportNames[3]:
      return variants
        .map(
          (v) =>
            `<p>${acrossRows(v) ? "Dvě řady · dva průchody" : { single: "Jedna řada", double: "Dvě řady", reverse: "Otočení pásu" }[v.mode]} · ${v.mode === "reverse" && reverseRegistration(v).error ? reverseRegistration(v).error : f(score(v)) + " %"}</p>`,
        )
        .join("");
    case reportNames[4]:
      return cycleReport();
    case reportNames[5]:
      return stops
        .map(
          (d) =>
            `<p>D${d.id} · ${d.type === "side" ? "boční" : d.type === "fixed" ? "pevný" : d.type === "pilot" ? "hledáček" : "pružinový"} · X=${f(d.x)} Y=${f(d.y)} mm · ${d.type === "side" ? "šířka" : "Ø"}=${f(2 * d.r)} mm</p>`,
        )
        .join("");
    case reportNames[6]:
      return practice() && !planIssues().length
        ? answerTable(true)
        : calcTable("print")+pressTable();
    case reportNames[7]:{
      const model=cuttingProfiles();
      return punchSections(model)+sizeTable()+toolProfiles(model);
    }
    case reportNames[8]:
      return toolWarnings()+`<p>${esc(planIssues().join("; ") || "Geometrická kontrola nástřihu bez zjištěné chyby")} · ${esc(sim(actions.length).error || "Modelový cyklus bez zjištěné chyby")}</p><p>Prostorové kolize, registrace druhého průchodu, ostřihovače a pevnost nejsou ověřeny.</p>`;
    default:
      return (
        opts.library.map((x) => `<p>${esc(sourceLine(x))}</p>`).join("") ||
        "<p>Žádné připojené podklady.</p>"
      );
  }
}
function report(section = 0) {
  return (
    (section === 2
      ? "<h2>Výpočtový protokol</h2>"
      : "<h2>Technologický návrh střihadla</h2>") +
    warnings() +
    opts.reportItems
      .filter(
        (n) =>
          reportNames.includes(n) &&
          (!section ||
            (section === 1
              ? ![6, 10].includes(reportNames.indexOf(n))
              : [0, 6, 8, 9, 10].includes(reportNames.indexOf(n)))) &&
          (G.holes.length || n!==reportNames[10]) &&
          ((!planIssues().length && !toolingIssue()) ||
            ![7, 10].includes(reportNames.indexOf(n))) &&
          (!practice() || ![3, 7, 10].includes(reportNames.indexOf(n))),
      )
      .map((n) => `<article><h3>${reportTitle(n)}</h3>${reportBody(n)}</article>`)
      .join("")
  );
}
function toggle27(n, v) {
  if ($("report")) $("report").innerHTML = "";
  opts.reportItems = v
    ? [...new Set([...opts.reportItems, n])]
    : opts.reportItems.filter((x) => x !== n);
}

function strokeProtocol(i){
  if(!i||actions[i-1][0]!=="cut"||practice()||planIssues().length||toolingIssue(current()))return "";
  const v=sim(i);
  if(v.error||!v.cuts.length)return "";
  const position=v.cuts.at(-1);
  const info=stock(current());
  const loads=activeLoads(position).filter(t=>info.continuous||position-t.station<info.groups);
  const r=resultant(loads);
  if(!(r.F>0)||![r.F,r.x,r.y].every(Number.isFinite))return "";
  return `<div data-stroke-load=""><strong>${position<contourStation()?"Rozběh":!info.continuous&&position>=info.groups?"Doběh":"Ustálený zdvih"} · F = ${f(r.F)} kN</strong>
    ${forceTable(groupedForces(loads,"station"))}
    <p>Xₜ = ${f(r.Fx)} / ${f(r.F)} = ${f(r.x)} mm · Yₜ = ${f(r.Fy)} / ${f(r.F)} = ${f(r.y)} mm</p>
    ${twoPassCycle()?"<small>Hodnoty platí pro jeden zdvih společné sady střižníků. Síly obou průchodů se nesčítají.</small>":""}</div>`;
}
