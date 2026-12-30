function resetCycle() {
  stopDraft=null;
  stripOverview=null;stripPass=1;
  opts.customCycle = false;
  opts.review = false;
  sel = 1;
  placing = "";
  let P = layout().P;
  const count = Math.max(2, contourStation() + 2);
  stops = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    type: "side",
    x: P * (i + 1),
    y: layout().B - Math.min(2, c.b / 2 || 1),
    r: Math.min(2, P / 4),
  }));
  actions = stops.flatMap(({ id }) =>
    id === 1
      ? [["out", 1], ["cut"]]
      : [["in", id - 1], ["out", id], ["feed"], ["cut"]],
  );
  if (c.cutter) {
    stops = [
      {
        id: 1,
        type: "fixed",
        x: P,
        y: layout().B - c.trim / 2,
        r: Math.min(P / 6, c.trim / 3),
      },
    ];
    actions = Array.from({ length: count }, (_, i) =>
      i ? [["feed"], ["cut"]] : [["cut"]],
    ).flat();
  } else {planIndexStop();fitStartPins();}
  cursor = 0;
}
function labelA(a) {
  return {
    out: "Vysunout D" + a[1],
    in: "Zasunout D" + a[1],
    feed: "Posun o " + f(layout().P) + " mm",
    cut: "Pracovní zdvih",
  }[a[0]];
}
function contourStation() {
  return G.holes.length ? 1 + (c.emptyStations || 0) : 0;
}
function collision(d) {
  let P = layout().P;
  if (c.cutter && d.type !== "fixed") {
    const right = d.type === "side" ? d.x + 2 * d.r : d.x + d.r;
    if (
      right > 0 &&
      d.x - (d.type === "side" ? 0 : d.r) < P &&
      (d.type === "side" ||
        d.y + d.r >= layout().B - c.trim ||
        (c.cutter === 2 && d.y - d.r <= c.trim))
    )
      return true;
  }
  if (d.type === "side") {
    const top = layout().B;
    const rect = [
      [d.x, d.y],
      [d.x + 2 * d.r, d.y],
      [d.x + 2 * d.r, top],
      [d.x, top],
    ];
    return geom().some(
      (g) =>
        g.h.some((h, i) =>
          intersectsHole({ ...h, x: h.x + stationOf(i) * P }, rect),
        ) ||
        separation(
          rect,
          g.p.map(([x, y]) => [x + contourStation() * P, y]),
        ) < 1e-7,
    );
  }
  return geom().some(
    (g) =>
      g.h.some(
        (h, i) =>
          dist(d, ...spine({ ...h, x: h.x + stationOf(i) * P })) <= h.r + d.r,
      ) ||
      hit(
        d,
        g.p.map(([x, y]) => [x + contourStation() * P, y]),
      ),
  );
}
function sim(n) {
  let P = layout().P,
    v = { shift: 0, up: {}, cuts: [], error: "", at: 0 };
  const issue = (twoPassCycle()&&reverseRegistration(current()).error)||hardwareIssue();
  if (issue) return { ...v, error: issue };
  for (let i = 0; i < Math.ceil(n) && i < actions.length; i++) {
    let [a, id] = actions[i],
      q = Math.min(1, n - i),
      d = stops.find((s) => s.id === id);
    if (a === "out" || a === "in") {
      if (d?.type === "fixed") v.error = "Pevný doraz se nepohybuje";
      else if (!d) v.error = "Akce odkazuje na chybějící doraz";
      else v.up[id] = a === "out" ? q : 1 - q;
      if (a === "out" && d && d.type !== "side" && !contactValid(d, v))
        v.error = "Čep nemá odpovídající otvor nebo kontakt na čele pásu";
      if (a === "out" && d?.type === "side" && d.x < P + v.shift - 0.001)
        v.error = "Doraz zasahuje do pásu";
    }
    if (a === "feed") {
      let end = v.shift + P * q;
      if (
        stops.some((d) => d.type === "fixed") &&
        !v.cuts.includes(Math.round(v.shift / P))
      ) {
        end = v.shift;
        v.error = "Pevný doraz blokuje posuv bez zářezu";
      }
      for (let d of stops)
        if (v.up[d.id] > 0.01 && (d.type !== "side" || d.x < P + end - 0.001)) {
          end = d.type === "side" ? Math.max(v.shift, d.x - P) : v.shift;
          v.error = "D" + d.id + " blokuje posuv";
        }
      v.shift = end;
    }
    if (a === "cut") {
      for (let d of stops)
        if (
          (d.type === "spring" || d.type === "pilot" || v.up[d.id] > 0.01) &&
          collision(d)
        )
          v.error = "D" + d.id + " koliduje se střižníkem";
      if (
        !stops.some((d) =>
          d.type === "fixed"
            ? fixedContact(v)
            : v.up[d.id] > 0.99 &&
              (d.type === "side"
                ? Math.abs(d.x - P - v.shift) < 0.01
                : d.type === "spring" && contactValid(d, v)),
        )
      )
        v.error = v.error || "Pás není ustaven dorazem";
      if (q >= 0.6 && !v.error) {
        const position = Math.round(v.shift / P);
        if (v.cuts.includes(position)) v.error = "Opakovaný zdvih bez posuvu";
        else if (
          G.holes.length &&
          position >= contourStation() &&
          G.holes.some(
            (_, i) =>
              !v.cuts.includes(position - contourStation() + stationOf(i)),
          )
        )
          v.error = "Před střihem obrysu chybí děrování";
        else v.cuts.push(position);
      }
    }
    if (v.error) {
      v.at = i + 1;
      break;
    }
  }
  if (
    n === actions.length &&
    !v.error &&
    !v.cuts.some((i) => i >= contourStation())
  )
    v.error = "Cyklus neobsahuje dokončený střih obrysu";
  if(n===actions.length&&!v.error&&!opts.customCycle&&!c.cutter&&!stops.some(d=>d.indexPin)){
    const info=stock(current());
    if(info.continuous||info.groups>1){
      v.error="Po rozběhu chybí opakované ustavení pásu.";
      v.at=actions.length;
    }
  }
  return v;
}
function picture(n, interactive = false, pass = interactive ? stripPass : 1) {
  if(interactive && stripOverview && twoPassCycle(current()))return overviewSVG(stripOverview);
  const prior = pass===2 && twoPassCycle(current()) ? current().parts[1] : null;
  const previousShape = prior && partAt(prior.a,prior.x,prior.y,prior.flip);
  const available = prior ? stock(current()).groups : 0;
  let l = layout(),
    P = l.P,
    B = l.B,
    v = sim(n),
    s = Math.min(450 / ((contourStation() + 2) * P), 150 / B),
    X = (x) => 160 + x * s,
    Y = (y) => 200 - y * s,
    parts = geom();
  if(interactive && spatial && !placing)return spatialCycle(n,v,previousShape);
  const info=stock(current());
  const limit=info.continuous?Infinity:info.groups;
  const tail=Math.max(10,X(v.shift+P-info.length+2*info.trim));
  const stripLeft=info.continuous?10:tail;
  let h = `<rect x="10" y="${Y(B) - 12}" width="630" height="12" fill="#9aafbf"/><rect x="10" y="200" width="630" height="12" fill="#9aafbf"/><rect x="${stripLeft}" y="${Y(B)}" width="${Math.max(0,Math.min(640,X(P+v.shift))-stripLeft)}" height="${B * s}" fill="#d5e0e9" stroke="#718596"/>`;
  for (
    let j = 0;
    j <= Math.floor(v.shift / P) + Math.ceil(150 / (s * P)) &&
    j < limit && j < actions.length + 2;
    j++
  ) {
    let off = v.shift - j * P;
    if (X(off) < 10 || X(off + P) > 640) continue;
    if(previousShape && j<available) {
      h += `<polygon data-prior-row="" points="${previousShape.p.map(([x,y])=>[X(x+off),Y(y)].join(",")).join(" ")}" fill="white" stroke="#336fbd"/>`;
    }
    for (let g of parts) {
      let blank = v.cuts.includes(j + contourStation()),
        cut = v.cuts.includes(j);
      h += `<polygon points="${g.p.map(([x, y]) => [X(x + off), Y(y)].join(",")).join(" ")}" fill="${blank ? "white" : "none"}" stroke="#126b68" stroke-dasharray="${blank ? "none" : "5 3"}"/>`;
      if (!blank)
        for (const [i, a] of g.h.entries())
          h += holeSVG(
            a,
            (x) => X(x + off),
            Y,
            s,
            `fill="${v.cuts.includes(j + stationOf(i)) ? "white" : "none"}" stroke="#126b68"`,
          );
    }
  }
  for (let j = 0; j <= contourStation(); j++)
    h += `<path d="M${X(j * P)} 25V220" stroke="#8194a4" stroke-dasharray="8 4"/><text x="${X((j + 0.5) * P)}" y="18" text-anchor="middle" font-size="12">S${j + 1} ${j === contourStation() ? "Obrys" : G.holes.some((_, i) => stationOf(i) === j) ? "Děrování" : "Volná"}</text>`;
  h += trimDrawing(v, X, Y, s);
  for (const g of parts)
    for (const [i, hole] of g.h.entries())
      h += holeSVG(
        hole,
        (x) => X(x + stationOf(i) * P),
        Y,
        s,
        'fill="none" stroke="#007970" stroke-dasharray="3 2"',
      );
  for (let d of stops) {
    let up = d.type === "fixed" ? 1 : v.up[d.id] || 0;
    if (guided && interactive)
      h += `<g data-stop="${d.id}" style="cursor:pointer;touch-action:none" onpointerdown="moveStop(event,${d.id})" onclick="if(!placing){event.stopPropagation();selectStop(${d.id})}">`;
    const lift = (d.stroke ?? B - d.y) * (1 - up),
      endY = Y(d.y + lift);
    h +=
      d.type === "fixed"
        ? `<rect x="${X(d.x)}" y="${Y(d.y + d.r)}" width="${2 * d.r * s}" height="${2 * d.r * s}" fill="#bd7931" stroke="#78420a"/>`
        : d.type === "side"
          ? `<rect x="${X(d.x) - 4}" y="${Y(B) - 23}" width="${2 * d.r * s + 8}" height="19" fill="#b3c5d5" stroke="#77899a"/><rect x="${X(d.x)}" y="${endY - (d.length * s || 30 + (B - d.y) * s)}" width="${2 * d.r * s}" height="${d.length * s || 30 + (B - d.y) * s}" fill="#d9aa62" stroke="#8a602b"/>`
          : `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${d.r * s}" fill="${up ? (d.type === "pilot" ? "#729df5" : "#e6ad58") : "none"}" fill-opacity="${up}" stroke="#8a602b" stroke-dasharray="3 2"/>`;
    if (d.indexPin) {
      // Čep má vlastní popisku u otvoru. Poloha ve vedení může patřit bočnímu dorazu.
      const side = X(d.x) > 535 ? -1 : 1;
      const offset = Math.max(15, d.r * s + 5);
      const state = up > .99 ? "Vysunutý" : up > 0 ? "Pohyb" : "Zasunutý";
      h += `<path d="M${X(d.x)} ${Y(B)-12}V${Y(d.y)-6}" stroke="#8a602b" stroke-dasharray="3 3"/><text x="${X(d.x)+side*offset}" y="${Y(d.y)+4}" text-anchor="${side===1?"start":"end"}" font-size="11" fill="#84440d" stroke="white" stroke-width="3" paint-order="stroke">D${d.id} · ${state}</text>`;
    } else {
      h += `<text x="${X(d.x) + 9}" y="${Y(B) - 15}" font-size="11">D${d.id}</text>`;
    }
    h += `
${v.error.includes("D" + d.id + " ") ? `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${Math.max(9, d.r * s + 4)}" fill="none" stroke="#be3d25" stroke-width="3"/>` : ""}`;
    if (guided && interactive) {
      const cy = d.type === "side" ? Y(B) - 15 : Y(d.y);
      h += `<circle cx="${X(d.x)}" cy="${cy}" r="11" fill="transparent" stroke="${sel === d.id ? "#1262cc" : "transparent"}" stroke-width="2"/></g>`;
    }
  }
  if (interactive && placing === "spring")
    for (const { a, b } of blankWalls(v))
      h += `<path d="M${X(a[0])} ${Y(a[1])}V${Y(b[1])}" stroke="green" stroke-width="3"/>`;
  if (interactive && placing && placing !== "side")
    for (const hole of existingHoles(v))
      h += holeSVG(
        hole,
        X,
        Y,
        s,
        'fill="#86efac88" stroke="green" stroke-width="2"',
      );
  if (placing && interactive)
    h += `<path d="M${X(P + v.shift)} ${Y(B)}V200" stroke="green" stroke-width="3"/>`;
  h += `<text x="15" y="245" font-size="12">Posuv → ${f(v.shift)} mm · krok ${f(P)} mm</text>`;
  const expanded=interactive && showSection;
  if(expanded)h+=section(n,v,X,P,s);
  return `<svg ${interactive ? 'id="cycle" onclick="insertStop(event)"' : ""} viewBox="0 0 650 ${expanded?422:260}">${h}</svg>`;
}
function stopCandidate(e, old) {
  if (!placing || stripOverview) return;
  let l = layout(),
    s = Math.min(450 / ((contourStation() + 2) * l.P), 150 / l.B),
    p = e.currentTarget.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  p = p.matrixTransform(e.currentTarget.getScreenCTM().inverse());
  let x = (p.x - 160) / s,
    y = (200 - p.y) / s,
    v = sim(cursor),
    d = {
      id: old?.id ?? Math.max(0, ...stops.map((d) => d.id)) + 1,
      type: placing,
      x: l.P + v.shift,
      y: Math.max(1, Math.min(l.B - 1, y)),
      r: old?.r ?? 2,
    };
  if (placing === "spring" || placing === "pilot") {
    const h = existingHoles(v).find((t) => dist({ x, y }, ...spine(t)) <= t.r);
    const wall =
      placing === "spring" &&
      blankWalls(v).find((w) => dist({ x, y }, w.a, w.b) <= 6 / s);
    if (wall) {
      d.x = wall.a[0] + d.r;
      d.wall = true;
      if (!onWall(d, wall)) return String("Čep se do výřezu nevejde.");
    } else if (h) {
      try {
        Object.assign(
          d,
          fittedPin(
            placing,
            h,
            old ? 2 * old.r : undefined,
            old?.clearance ?? opts.pinClearance,
            opts.pinTolerance ?? 0,
          ),
        );
      } catch (e) {
        return String(e.message);
      }
    } else if (placing === "spring" && Math.abs(x - d.x) < 8) d.x += d.r;
    else return String("Vyberte dříve vyražený otvor.");
  } else if (Math.abs(x - d.x) > 10) return String("Vyber čelo pásu");

  if (stops.some((a) => a !== old && clash(a, d)))
    return String("Obsazené místo");
  if (old) {
    for (const key of ["length", "stroke"])
      if (old[key] != null) d[key] = old[key];
    const original = sim(actions.length);
    const index = stops.indexOf(old);
    stops[index] = d;
    let result;
    try { result = sim(actions.length); } finally { stops[index] = old; }
    if (
      collision(d) ||
      (result.error &&
        (!original.error ||
          result.at < original.at ||
          result.error !== original.error))
    ) {
      return String(
        collision(d)
          ? "Doraz koliduje se střižníkem."
          : "Krok " + result.at + " · " + result.error,
      );
    }
  } else {
    const failure = verifyPlacement(d);
    if (failure) return String(failure);

  }
  return d;
}
function insertStop(e, old){
  const d=stopCandidate(e,old);
  if(!d)return;
  if(typeof d==="string")return alert(d);
  if(old)stops[stops.indexOf(old)]=d;
  else stops.push(d);
  queueDraft();
  flagCycle();
  sel = d.id;
  placing = "";
  render();
}
function removeStop() {
  flagCycle();
  stops = stops.filter((d) => d.id !== sel);
  actions = actions.filter(
    ([a, id]) => id !== sel || !["out", "in"].includes(a),
  );
  sel = stops[0]?.id || 0;
  cursor = 0;
  render();
}
function addA() {
  flagCycle();
  let a = $("actionType").value;
  const needsStop = ["out", "in"].includes(a);
  if (needsStop && !stops.some((d) => d.id === sel && d.type !== "fixed"))
    return alert("Nejdřív vyberte doraz.");
  actions.splice(Math.ceil(cursor), 0, needsStop ? [a, sel] : [a]);
  cursor = Math.ceil(cursor) + 1;
  render();
}
function playCycle() {
  if (playing) {
    cancelAnimationFrame(playing);
    playing = 0;
    return render();
  }
  if(stripOverview && !stripOverview.done)return playOverview();
  if(stripOverview?.done){stripOverview=null;stripPass=1;cursor=0;}
  if (cursor >= actions.length) {
    if(twoPassCycle() && startOverview(sim(actions.length)))return playOverview();
    cursor = 0;
  }
  const origin = cursor,
    speed = opts.speed || 1;
  let start = performance.now();
  function tick(now) {
    cursor = Math.min(
      actions.length,
      advanceCycle(origin, (Math.max(0, now - start) * speed) / 1000),
    );
    let v = sim(cursor);
    if (!v.error && cursor>=actions.length && startOverview(v)) {
      playing=0;
      return playOverview();
    }
    if (v.error || cursor >= actions.length) {
      if (v.error && v.at && v.at < cursor) cursor = v.at;
      playing = 0;
      render();
      return;
    }
    let el = $("cycle");
    if (el) el.outerHTML = picture(cursor, true);
    if (guided) {
      const phase = phases().find((t) => t.at >= Math.floor(cursor));
      document
        .querySelectorAll("[data-phase]")
        .forEach((b) =>
          b.classList.toggle("primary", +b.dataset.phase === phase?.at),
        );
    }
    const pin = stops.find((d) => d.id === sel && d.type === "spring");
    if (pin && $("hardware")?.querySelector("svg"))
      $("hardware").querySelector("svg").outerHTML = springSection(
        v.up[sel] || 0,
      );
    $("cycleStatus").textContent =
      cycleCaption() + Math.ceil(cursor) +
      " / " +
      actions.length +
      " · " +
      labelA(actions[Math.floor(cursor)] || ["cut"]);
    playing = requestAnimationFrame(tick);
  }
  playing = requestAnimationFrame(tick);
  render();
}
function moveA(i, d) {
  flagCycle();
  let j = i + d;
  if (j >= 0 && j < actions.length)
    [actions[i], actions[j]] = [actions[j], actions[i]];
  cursor = 0;
  render();
}
function seekCycle(n) {
  stripOverview=null;
  cancelAnimationFrame(playing);
  playing = 0;
  cursor = Math.min(actions.length, Math.max(0, n));
  render();
}
function cycleButtons() {
  return `${twoPassCycle() ? `<strong>${stripOverview && stripPass===1?"Otočení pásu":stripPass+". průchod ze 2"}</strong>` : ""}${twoPassCycle(current())?'<button class="primary" id="showTurn" onclick="showTurn()">' + turnOf(current()).label + '</button>':'<a href="?v=046&ukazka=otoceni" target="_blank" rel="noopener">Ukázka otočení pásu o 180° ↗</a>'}<button onclick="restartStrip()">Na začátek</button><button id="cyclePrev" onclick="stepCycle(-1)">← Předchozí</button><button id="cycleNext" onclick="stepCycle(1)">Další →</button>
 <button class="primary" onclick="playCycle()">${playing ? "Pauza" : stripOverview?.done ? "Přehrát znovu" : stripOverview || cursor && cursor < actions.length ? "Pokračovat" : twoPassCycle(current()) && stripPass===1 ? "Přehrát oba průchody" : "Přehrát cyklus"}</button>
 <button onclick="restartStrip()">Stop</button>${stripOverview?'<button onclick="seekCycle(0)">Zpět k dorazům</button>':''}
 ${stripOverview?"":`${cameraControls()}<button id="sectionView" aria-pressed="${showSection}" class="${showSection?"primary":""}" onclick="spatial=false;showSection=!showSection;render()">Boční pohled</button>`} <label>Rychlost<select onchange="changeSpeed(+this.value)">${[0.25, 0.5, 1, 2, 4].map((v) => `<option value="${v}" ${v === (opts.speed || 1) ? "selected" : ""}>${f(v)}×</option>`).join("")}</select></label>`;
}
// Replay the entire timeline with the new hardware present from the start.
function verifyPlacement(d) {
  const previous = sim(actions.length);
  stops.push(d);
  try {
    const result = sim(actions.length);
    if (
      result.error &&
      (!previous.error ||
        result.at < previous.at ||
        result.error !== previous.error)
    )
      return "Krok " + result.at + " · " + result.error;
    if (collision(d))
      return "D" + d.id + " koliduje s pracovním prostorem střižníku.";
    if (
      previous.error &&
      previous.error !== "Pás není ustaven dorazem" &&
      previous.at <= cursor
    )
      return "Oprav nejprve krok " + previous.at;
    return "";
  } finally {
    stops.pop();
  }
}


let stripPass = 1;
function passSelector(){
  if(!twoPassCycle(current()))return "";
  return `<div class="row">${[1,2].map(n=>`<button class="${stripPass===n?'primary':''}" onclick="stripPass=${n};seekCycle(0)">${n}. průchod${n===2?' · '+turnOf(current()).label:''}</button>`).join('')}</div>
  <small>${stripPass===2?'Bílé výřezy s modrým okrajem zůstaly po prvním průchodu. ':' '}Po zadaných krocích následuje zrychlený náhled zbytku pásu. Druhé ustavení a kontakty dorazů ověř zvlášť.</small>`;
}


// Only the programmed strokes are a simulation of the stops. The overview
// completes the remaining positions geometrically, outside the tool.
let stripOverview = null;
function startOverview(v) {
  const z = current();
  if (!twoPassCycle(z) || v.error || validPlan(z).length) return false;
  const r = reverseRegistration(z);
  if (r.error) return false;
  const completed = Math.min(r.groups, v.cuts.filter(i => i >= contourStation()).length);
  stripOverview = {
    pass: stripPass, completed, r, elapsed: 0,
    sweep: completed < r.groups ? 2.4 : 0,
    done: false
  };
  return true;
}
function overviewFrame(state) {
  const {pass, completed, elapsed, sweep, r} = state;
  const progress = sweep ? Math.min(1,elapsed/sweep) : 1;
  const count = completed + Math.floor((r.groups-completed)*progress);
  const u = pass===2 ? 1 : Math.max(0, Math.min(1,(elapsed-sweep-0.8)/3));
  const angle = 180*u*u*(3-2*u);
  const title = progress<1 ? `${pass}. průchod · ${count} / ${r.groups} poloh`
    : pass===2 ? `${acrossRows(current())?"Obě řady hotové":"Oba průchody hotové"} · ${2*r.groups} poloh`
    : u===0 ? "1. průchod dokončen · vyjmutí pásu"
    : u<1 ? `Otáčení celého pásu · ${Math.round(angle)}°`
    : "Otočeno o 180° · vložení druhým koncem";
  const kind=current().turn??"rotate";
  return {count,angle,title:kind!=="rotate"&&pass===1&&progress>=1?turnOf(current()).label:title};
}
function overviewSVG(state) {
  const z=current(), {pass,r}=state, {count,angle,title}=overviewFrame(state);
  const L=r.length, B=z.B, P=z.P;
  // Screen coordinates have Y pointing down. Feeding towards +X cuts
  // the rightmost position first. The same strip rotates about its centre.
  const radians=angle*Math.PI/180;
  const h=L*Math.abs(Math.sin(radians))+B*Math.abs(Math.cos(radians));
  const scale=Math.min(546/Math.hypot(L,B),180/h);
  function holes(i,n,color){
    if(!n)return "";
    const p=z.parts[i], q=partAt(p.a,p.x,p.y,p.flip);
    const start=L-r.start-(i===0||turnOf(z).x>0?n:r.groups)*P-endExtra(z)+p.x;
    const points=q.p.map(([x,y])=>[x-p.x,B-y].join(",")).join(" ");
    // Repeating SVG tiles avoid one DOM element per part on long strips.
    return `<defs><pattern id="rowTile${i}" x="${start}" y="0" width="${P}" height="${B}" patternUnits="userSpaceOnUse" viewBox="0 0 ${P} ${B}" preserveAspectRatio="none"><polygon points="${points}" fill="#fff" stroke="${color}" stroke-width="${Math.min(1.5,B/80)}"/></pattern></defs>
      <rect data-row="${i+1}" data-count="${n}" x="${start}" y="0" width="${(n-1)*P+q.w}" height="${B}" fill="url(#rowTile${i})"/>`;
  }
  const cap=12/scale,tr=turnOf(z);
  const transform=tr===turns.rotate?`rotate(${angle})`:`scale(${tr.x<0?Math.cos(radians):1} ${tr.y<0?Math.cos(radians):1})`;
  return `<svg id="cycle" viewBox="0 0 650 260" role="img" aria-label="${title}">
    <text x="325" y="21" text-anchor="middle" fill="#153d63" font-size="16" font-weight="600">${title}</text>
    <g transform="translate(325 128) ${transform} scale(${scale}) translate(${-L/2} ${-B/2})">
      <rect width="${L}" height="${B}" fill="#bbd1df" stroke="#52758b" vector-effect="non-scaling-stroke"/>
      ${holes(0,pass===1?count:r.groups,"#175998")}${holes(1,pass===2?count:0,"#00785e")}
      <path d="M0 0V${B}" stroke="#db7626" stroke-width="4" vector-effect="non-scaling-stroke"/>
      <path d="M${L} 0V${B}" stroke="#145aa1" stroke-width="4" vector-effect="non-scaling-stroke"/>
      <circle cx="${-cap*1.6}" cy="${B/2}" r="${cap}" fill="#db7626"/>
      <circle cx="${L+cap*1.6}" cy="${B/2}" r="${cap}" fill="#145aa1"/>
    </g>
    <text x="325" y="243" text-anchor="middle" fill="#365e82" font-size="13">Celý pás · ${f(L)} × ${f(B)} mm · posuv →</text>
  </svg>`;
}
function playOverview(){
  const state=stripOverview;
  const start=performance.now(), elapsed=state.elapsed, speed=opts.speed||1;
  function tick(now){
    if(stripOverview!==state)return;
    state.elapsed=elapsed+Math.max(0,now-start)*speed/1000;
    if(state.elapsed>=state.sweep+(state.pass===1?4.7:0.6)){
      playing=0;
      if(state.pass===1){
        stripOverview=null;
        stripPass=2;
        cursor=0;
        playCycle();
      }else{
        state.done=true;
        render();
      }
      return;
    }
    const svg=$("cycle");
    if(svg)svg.outerHTML=overviewSVG(state);
    if($("cycleStatus"))$("cycleStatus").textContent=overviewFrame(state).title;
    playing=requestAnimationFrame(tick);
  }
  playing=requestAnimationFrame(tick);
  render();
}
function restartStrip(){
  stripPass=1;
  seekCycle(0);
}
function changeSpeed(speed){
  const wasPlaying=!!playing;
  cancelAnimationFrame(playing);
  playing=0;
  opts.speed=speed;
  if(wasPlaying)playCycle();
  else render();
}

function showTurn() {
  const v = sim(actions.length);
  if (v.error) {
    seekCycle(v.at || 0);
    return alert(v.error);
  }
  cancelAnimationFrame(playing);
  playing = 0;
  stripPass = 1;
  stripOverview = null;
  cursor = actions.length;
  placing = "";
  if (!startOverview(v)) {
    render();
    return alert("Zkontroluj nástřih a ustavení druhého průchodu.");
  }
  stripOverview.sweep = 0;
  stripOverview.completed = stripOverview.r.groups;
  playOverview();
  document.getElementById("cycle")?.scrollIntoView?.({block:"center"});
}


function twoPassCycle(z=current()){
  return z.mode==="reverse";
}
function cycleCaption(){
  return twoPassCycle() ? `${stripPass}. průchod · ` : "";
}
// The turn belongs to the strip, never to the editable tool actions.
// Use the same clock as playback so a paused turn can be stepped or resumed.
function stepCycle(direction){
  const n=actions.length;
  const next=direction>0;
  const target=next?Math.floor(cursor)+1:Math.ceil(cursor)-1;
  if(!twoPassCycle())return seekCycle(target);
  const state=stripOverview;
  if(!state && target>=0 && target<=n)return seekCycle(target);
  if(!state && !next && stripPass===1)return seekCycle(0);
  cancelAnimationFrame(playing);
  playing=0;
  if(state && state.pass===2){
    if(!next)return seekCycle(n);
    state.done=true;
    state.elapsed=state.sweep+0.6;
    return render();
  }
  const moments=[0,2.3,4];
  let index=0;
  if(state){
    const t=state.elapsed-state.sweep;
    index=next?moments.filter(m=>m<=t+1e-6).length:moments.filter(m=>m<t-1e-6).length-1;
    if(index<0)return seekCycle(n);
    if(index===moments.length){
      stripPass=2;
      return seekCycle(0);
    }
  }else if(!next)index=2;
  const v=sim(n);
  if(v.error){
    seekCycle(v.at||0);
    return alert(v.error);
  }
  const previous=stripPass;
  if(!next)stripPass=1;
  if(!startOverview(v)){
    stripPass=previous;
    render();
    return alert(reverseRegistration(current()).error||"Zkontroluj nástřih a můstky před otočením.");
  }
  cursor=n;
  if(stripPass===2){
    stripOverview.done=true;
    stripOverview.elapsed=stripOverview.sweep+0.6;
  }else{
    stripOverview.elapsed=stripOverview.sweep+moments[index];
  }
  render();
}

let showSection=false;
function section(n,v,X,P,s){
  const i=Math.ceil(n)-1;
  const t=n-i;
  const depth=actions[i]?.[0]==="cut"&&!v.error?Math.min(t/.6,(1-t)/.4):0;
  const front=Math.min(640,X(P+v.shift));
  let h=`<g data-section="" pointer-events="none"><rect x="5" y="264" width="640" height="154" rx="6" fill="#f3f7fb"/>
    <text x="15" y="282" fill="#325171" font-size="12">Boční pohled · schéma zdvihu a posuvu</text>
    <rect x="10" y="353" width="630" height="24" fill="#98acbc"/>
    <rect x="10" y="344" width="${front-10}" height="8" fill="#608bb0"/>`;
  for(let x=front;x>10 && P*s>0.1;x-=P*s)h+=`<path d="M${x} 344v8" stroke="#fff"/>`;
  for(const g of geom()){
    const tool=(x,w,color)=>{
      const width=Math.max(2,w*s);
      h+=`<rect x="${X(x)}" y="353" width="${width}" height="24" fill="#f3f7fb"/>
        <rect data-depth="${depth}" x="${X(x)}" y="${291+36*depth}" width="${width}" height="28" fill="${color}" stroke="#264e71"/>`;
    };
    const b=bounds(g.p);
    tool(b.x+contourStation()*P,b.w,"#249784");
    g.h.forEach((a,j)=>{
      const [u,v]=spine(a);
      tool(Math.min(u[0],v[0])-a.r+stationOf(j)*P,Math.abs(u[0]-v[0])+2*a.r,"#4474b2");
    });
  }
  for(const d of stops){
    const up=d.type==="fixed"?1:v.up[d.id]||0;
    const x=X(d.x);
    if(d.type==="side"||d.type==="fixed"){
      h+=`<rect x="${x}" y="334" width="${Math.max(3,2*d.r*s)}" height="18" fill="#c68121" opacity="${up}" />`;
    }else{
      const y=357-18*up;
      h+=`<path d="M${x-4} ${y+22}v-18l3-4h5v22z" fill="#de9b33" stroke="#905a16"/>
        <path d="M${x} ${y+22}${Array.from({length:6},(_,k)=>`L${x+(k%2?4:-4)} ${y+22+(395-y-22)*(k+1)/6}`).join("")}" fill="none" stroke="#344e74"/>`;
    }
    h+=`<text x="${x}" y="410" text-anchor="middle" font-size="11" fill="${up?"#965511":"#687789"}">D${d.id}</text>`;
  }
  return h+"</g>";
}
