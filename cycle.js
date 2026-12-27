function resetCycle() {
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
  }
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
  const issue = hardwareIssue();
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
  return v;
}
function picture(n, interactive = false, pass = interactive ? stripPass : 1) {
  const prior = pass===2 && acrossRows(current()) ? current().parts[1] : null;
  const previousShape = prior && partAt(prior.a,prior.x,prior.y);
  const available = prior ? stock(current()).groups : 0;
  let l = layout(),
    P = l.P,
    B = l.B,
    v = sim(n),
    s = Math.min(450 / ((contourStation() + 2) * P), 150 / B),
    X = (x) => 160 + x * s,
    Y = (y) => 200 - y * s,
    parts = geom();
  let h = `<rect x="10" y="${Y(B) - 12}" width="630" height="12" fill="#9aafbf"/><rect x="10" y="200" width="630" height="12" fill="#9aafbf"/><rect x="10" y="${Y(B)}" width="${Math.min(630, X(P + v.shift) - 10)}" height="${B * s}" fill="#d5e0e9" stroke="#718596"/>`;
  for (
    let j = 0;
    j <= Math.floor(v.shift / P) + Math.ceil(150 / (s * P)) &&
    j < actions.length + 2;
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
          : `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${d.r * s}" fill="${up ? (d.type === "pilot" ? "#729df5" : "#e6ad58") : "none"}" stroke="#8a602b" stroke-dasharray="3 2"/>`;
    h += `<text x="${X(d.x) + 9}" y="${Y(B) - 15}" font-size="11">D${d.id}</text>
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
  return `<svg ${interactive ? 'id="cycle" onclick="insertStop(event)"' : ""} viewBox="0 0 650 260">${h}</svg>`;
}
function insertStop(e, old) {
  if (!placing) return;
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
      if (!onWall(d, wall)) return alert("Čep se do výřezu nevejde.");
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
        return alert(e.message);
      }
    } else if (placing === "spring" && Math.abs(x - d.x) < 8) d.x += d.r;
    else return alert("Vyberte dříve vyražený otvor.");
  } else if (Math.abs(x - d.x) > 10) return alert("Vyber čelo pásu");

  if (stops.some((a) => a !== old && clash(a, d)))
    return alert("Obsazené místo");
  if (old) {
    for (const key of ["length", "stroke"])
      if (old[key] != null) d[key] = old[key];
    const original = sim(actions.length);
    const index = stops.indexOf(old);
    stops[index] = d;
    const result = sim(actions.length);
    if (
      collision(d) ||
      (result.error &&
        (!original.error ||
          result.at < original.at ||
          result.error !== original.error))
    ) {
      stops[index] = old;
      return alert(
        collision(d)
          ? "Doraz koliduje se střižníkem."
          : "Krok " + result.at + " · " + result.error,
      );
    }
  } else {
    const failure = verifyPlacement(d);
    if (failure) return alert(failure);
    stops.push(d);
  }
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
  if (cursor >= actions.length) cursor = 0;
  const origin = cursor,
    speed = opts.speed || 1;
  let start = performance.now();
  function tick(now) {
    cursor = Math.min(
      actions.length,
      advanceCycle(origin, (Math.max(0, now - start) * speed) / 1000),
    );
    let v = sim(cursor);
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
      Math.ceil(cursor) +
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
  cancelAnimationFrame(playing);
  playing = 0;
  cursor = Math.min(actions.length, Math.max(0, n));
  render();
}
function cycleButtons() {
  return `<button onclick="seekCycle(0)">Na začátek</button><button onclick="seekCycle(Math.ceil(cursor)-1)">◀ Předchozí</button><button onclick="seekCycle(Math.floor(cursor)+1)">Další ▶</button>
 <button class="primary" onclick="playCycle()">${playing ? "Pauza" : cursor && cursor < actions.length ? "Pokračovat" : "Přehrát cyklus"}</button>
 <button onclick="seekCycle(0)">Stop</button>
 <label>Rychlost<select onchange="seekCycle(cursor);opts.speed=+this.value">${[0.25, 0.5, 1, 2, 4].map((v) => `<option value="${v}" ${v === (opts.speed || 1) ? "selected" : ""}>${f(v)}×</option>`).join("")}</select></label>`;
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
  if(!acrossRows(current()))return "";
  return `<div class="row">${[1,2].map(n=>`<button class="${stripPass===n?'primary':''}" onclick="stripPass=${n};seekCycle(0)">${n}. průchod${n===2?' · otočeno o 180°':''}</button>`).join('')}</div>
  <small>${stripPass===2?'Bílé výřezy s modrým okrajem zůstaly po první řadě. ':' '}Stejné stanice a časování. Ověř nové ustavení čela a kontakty dorazů ve druhém průchodu.</small>`;
}
