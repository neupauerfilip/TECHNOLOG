function plan(mode, a) {
  let q = partAt(a, 0, 0),
    P = q.w + Math.max(0.001, c.m),
    B = q.height + 2 * c.b + c.cutter * c.trim,
    base = c.b + (c.cutter === 2 ? c.trim : 0),
    parts = [{ a, x: c.m / 2, y: base }];
  if (mode === "across") {
    const z=plan("double",a);
    z.mode="reverse"; z.across=true; z.autoB=z.autoP=true;
    if (!c.cutter) z.B = turnedWidth(z, a, c.m / 2);
    mirrorRow(z,0);
    return z;
  }
  if (mode === "double") {
    parts.push({ a, x: c.m / 2, y: base + q.height + Math.max(0.001, c.m) });
    B += q.height + Math.max(0.001, c.m);
  }
  if (mode === "reverse") {
    P *= 2;
    parts.push({ a: a + 180, x: P / 2 + c.m / 2, y: B - base - q.height });
  }
  return { mode, P, B, parts };
}
function suggestPlans() {
  variants = ["single", "double", "reverse", "across"].map((mode) => {
    let best = null;
    for (let a = 0; a < 180; a += angleStep) {
      let z = plan(mode, a);
      if (!best || score(z) > score(best)) best = z;
    }
    return best;
  });
}
function optimize() {
  if (!variants.length) suggestPlans();
  manual = structuredClone(
    variants
      .filter((v) => !toolingIssue(v) && v.mode !== "reverse")
      .reduce((a, b) => (score(a) >= score(b) ? a : b)),
  );
  applyPlan();
}
function applyPlan() {
  stripPass=1;
  c.mode = manual.mode;
  c.a = manual.parts[0].a;
  downstream();
}
function current() {
  return manual || plan(c.mode, c.a);
}
function nestSVG(full = false, z = current(), preview = false, repeats = 1, snapped = false) {
  const bad = new Set();
  validPlan(z, bad);
  let n = full
      ? stockMode === "coil"
        ? 12
        : Math.min(500, stock(z).groups)
      : preview ? repeats : 1,
    W = z.P * Math.max(1, n)+endExtra(z),
    h = "";
  for (let j = 0; j < Math.max(1, n); j++)
    z.parts.forEach((p, i) => {
      let q = partAt(p.a, p.x + j * z.P, p.y);
      h += `<g data-part="${i}" style="cursor:move"><polygon points="${q.p.map((v) => [v[0], z.B - v[1]].join(",")).join(" ")}" fill="${bad.has(i) ? "#ffb9ae" : (!preview&&tab===1&&selectedParts.has(i))?"#70afe8":acrossRows(z) ? (i ? "#89baff" : "#81e0cc") : i === chosenPart ? "#81e0cc" : "#dce8f0"}" stroke="#126b68" stroke-width=".6"/>${q.h.map(a=>holeSVG(a,x=>x,y=>z.B-y,1,'fill="white" stroke="#126b68" stroke-width=".5"')).join("")}</g>`;
    });
  if (!preview && !full && tab === 1) {
    const p = z.parts[chosenPart],
      q = box(p),
      x = p.x + q.w / 2,
      y = z.B - p.y - q.h;
    if (!p.locked)
      h += `<g data-part="${chosenPart}"><path d="M${x} ${y}v-5" stroke="#225f99" stroke-width=".5"/><circle data-rotate="" cx="${x}" cy="${y - 5}" r="2" fill="#225f99" stroke="white" stroke-width=".4" style="cursor:grab"><title>Otáčet</title></circle></g>`;
  }
  return `<svg ${preview ? 'class="mini"' : 'id="nestCanvas"'} viewBox="-5 -12 ${W + 10} ${z.B + 24}" style="max-height:420px;touch-action:none"><rect width="${W}" height="${z.B}" fill="#eef2f5" stroke="#718596" stroke-width=".5"/>${preview?"":canvasGrid(z)}${h}${!preview&&!full?edgeLayer(z)+bridgeDimension(z,snapped):""}<text x="0" y="-3" font-size="4">B = ${f(z.B)} mm · perioda ${f(z.P)} mm</text>${!preview&&!full&&tab===1?widthGrip(z):""}</svg>`;
}
function validPlan(z = current(), bad = new Set()) {
  let a = z.parts.map((p) => partAt(p.a, p.x, p.y)),
    err = [];
  if (!(z.P > 0 && z.B > 0)) return ["Neplatné rozměry"];
  for (let p of a)
    if (
      p.x < 0 ||
      p.x + p.w > z.P + endExtra(z) + 1e-7 ||
      p.y < c.b + (c.cutter === 2 ? c.trim : 0) - 1e-7 ||
      p.y + p.height > z.B - c.b - (c.cutter ? c.trim : 0) + 1e-7
    ) {
      bad.add(a.indexOf(p));
      err.push("Nedostatečný okraj");
    }
  for (let i = 0; i < a.length; i++)
    for (let j = i; j < a.length; j++)
      for (let k of [-1, 0, 1])
        if (
          (i !== j || k) &&
          a[i].x + a[i].w + c.m + 1e-7 >= a[j].x + k * z.P &&
          a[j].x + k * z.P + a[j].w + c.m + 1e-7 >= a[i].x &&
          a[i].y + a[i].height + c.m + 1e-7 >= a[j].y &&
          a[j].y + a[j].height + c.m + 1e-7 >= a[i].y
        )
          if (
            separation(
              a[i].p,
              a[j].p.map(([x, y]) => [x + k * z.P, y]),
            ) <
            Math.max(c.m, 1e-7) - 1e-8
          ) {
            bad.add(i);
            bad.add(j);
            err.push("Kolize nebo nedostatečný můstek");
          }
  if(endExtra(z)&&z.P<repeatPitch(z,Math.max(1e-7,c.m))-1e-7){
    z.parts.forEach((_,i)=>bad.add(i));
    err.push("Krok je příliš malý pro navazující díly");
  }
  return [...new Set(err)];
}
function followsLayout(){
  return opts.fitStock || (stockMode==="strip" && opts.fitStock==null && opts.stripWidth===defaultOptions.stripWidth);
}
function stripMismatch(z){
  return stockMode==="strip" && z.mode==="reverse" && !followsLayout() && Math.abs(z.B-opts.stripWidth)>1e-6;
}
function widthWarning(z){
  return `Zadaný pás má šířku ${f(opts.stripWidth)} mm. Na výkresu je ${f(z.B)} mm.`;
}
function stock(z, turn = opts.turn) {
  const sheet = stockMode === "sheet",
    continuous = stockMode === "coil";
  const length = sheet && turn ? c.W : c.L;
  const width = sheet ? (turn ? c.L : c.W) : followsLayout() ? z.B : opts.stripWidth;
  const trim = sheet ? opts.sheetTrim || 0 : 0,
    kerf = sheet ? opts.kerf || 0 : 0;
  const available =
    length - 2 * trim - (opts.startWaste || 0) - (opts.endWaste || 0);
  const strips = sheet
    ? Math.max(0, Math.floor((width - 2 * trim + kerf + 1e-8) / (z.B + kerf)))
    : Number(width + 1e-8 >= z.B);
  const groups = continuous
    ? 1
    : Math.max(0, Math.floor((available - endExtra(z) + 1e-8) / z.P));
  const pieces = groups * strips * z.parts.length;
  return {
    groups,
    trim,
    strips,
    pieces,
    width,
    length,
    continuous,
    eta: (100 * net() * pieces) / (width * (continuous ? z.P : length)),
  };
}
const score = (z) => stock(z).eta;

function layout() {
  const z = current(),
    n = feedPattern(z).tools.length;
  return {
    P: feedPattern(z).step,
    B: z.B,
    n,
    rows: acrossRows(z) ? 2 : n,
    eta: score(z),
    count: stock(z).pieces,
    mode: z.mode,
  };
}
function geom() {
  let z = current();
  return feedPattern(z).tools.map((p) => {
    let q = partAt(p.a, p.x, p.y);
    return { p: q.p, h: q.h };
  });
}

// Sample interlocking rows using exact polygon distances, including adjacent periods.
function interlock(a, flip, offset) {
  const z = plan("double", a),
    second = z.parts[1],
    q = partAt(a, 0, 0);
  second.a += flip;
  second.x += q.w * offset;
  z.P += q.w * offset;
  let low = z.parts[0].y,
    high = second.y;
  for (let iteration = 0; iteration < 10; iteration++) {
    const y = (high + low) / 2;
    second.y = y;
    if (validPlan(z).length) low = y;
    else high = y;
  }
  second.y = high;
  z.B = high + q.height + c.b + (c.cutter ? c.trim : 0);
  return z;
}
async function refineRows(done) {
  const panel = $("searchStatus");
  if (!panel || panel.dataset.running) return;
  panel.dataset.running = "1";
  panel.innerHTML =
    '<progress></progress> <button onclick="this.parentNode.dataset.cancel=1">Zastavit</button>';
  const bar = panel.firstChild;
  let best = variants[1];
  const angles = [];
  for (let a = 0; a < 180; a += angleStep) angles.push(a);
  // Evaluate every fourth sample first to give an early coarse result.
  const order = [
    ...angles.filter((_, i) => !(i % 4)),
    ...angles.filter((_, i) => i % 4),
  ];
  bar.max = order.length * 6;
  let clock = performance.now();
  for (const a of order)
    for (const flip of [0, 180])
      for (const offset of [0, 0.25, 0.5]) {
        if (panel.dataset.cancel || !panel.isConnected) {
          panel.textContent =
            "Hledání přerušeno. Původní varianta zůstala zachována.";
          delete panel.dataset.running;
          delete panel.dataset.cancel;
          return;
        }
        const candidate = interlock(a, flip, offset);
        if (score(candidate) > score(best) && !validPlan(candidate).length)
          best = candidate;
        bar.value++;
        if (performance.now() - clock > 35) {
          await new Promise((resolve) => setTimeout(resolve, 1));
          clock = performance.now();
        }
      }
  variants[1] = best;
  if(typeof done==="function") return done();
  render();
  queueDraft();
}

// Transform the actual finite strip, including unused length, back to first-pass coordinates.
function reverseRegistration(z) {
  const s = stock(z);
  if (s.continuous)
    return { error: "Svitek nelze otočit pro druhý průchod. V nástřihu zvol pás s délkou nebo jeden průchod ze svitku." };
  if (c.cutter) return { error: "Druhý průchod s ostřihem není podporován." };
  if (stripMismatch(z)) return {error:widthWarning(z)};
  if (!s.groups || !s.strips)
    return { error: "Na polotovar se nevejde úplná perioda." };
  if (c.b <= 0 || c.m <= 0)
    return { error: "Pro druhý průchod chybí souvislý okraj nebo můstek." };
  if (z.parts.length !== 2)
    return { error: "Pro dva průchody je nutná dvojice poloh." };
  if (acrossRows(z)) {
    const issue = validPlan(z)[0];
    if (issue) return { error: issue + ". Zkus „Přisunout řady“ nebo uprav krok." };
  }
  const length = s.length - 2 * s.trim,
    start = opts.startWaste || 0;
  const second = length - start - s.groups * z.P - endExtra(z);
  const [a, b] = z.parts,
    first = partAt(a.a, a.x, a.y),
    other = partAt(b.a, b.x, b.y);
  // Translational periodicity makes the coordinate error identical at every interior group.
  for (const j of [0, s.groups - 1]) {
    const front = second + j * z.P;
    const back = start + (s.groups - 1 - j) * z.P;
    const match = ([x, y], target) =>
      gap([length - front - x - back, z.B - y], target) < 1e-5;
    if (
      first.p.some((p, i) => !match(p, other.p[i])) ||
      first.h.some((h, i) => !match([h.x, h.y], [other.h[i].x, other.h[i].y]))
    )
      return {
        error:
          "Po otočení pásu nesouhlasí poloha obrysu nebo otvorů stejného nástroje.",
      };
  }
  return {
    start,
    second,
    length,
    phase: (((second - start) % z.P) + z.P) % z.P,
    groups: s.groups,
  };
}
function registrationText(z) {
  if (z.mode !== "reverse") return "";
  const r = reverseRegistration(z);
  if (r.error) return "<p>" + r.error + "</p>";
  return rowSummary(z)+`<p>Otočení pásu délky ${f(r.length)} mm o 180° · ustavení od čela v prvním průchodu ${f(r.start)} mm, od opačného čela ve druhém ${f(r.second)} mm · rozdíl modulo perioda ${f(r.phase)} mm · ${r.groups} poloh na průchod. Geometrický předpoklad bez ověření fyzických dorazů.</p>`;
}


// A rotation about the centre of one pitch reproduces the same die after
// turning the strip end for end. The residual length is handled by reverseRegistration.
function acrossRows(z) {
  return z.mode === "reverse" && z.across === true && z.parts.length === 2;
}
// A point (x,y) of the lower contour meets its turned neighbour at
// (k*P-x, B-y). Find first contact as B decreases, including clearance.
// Vertex/edge pairs suffice in both directions by half-turn symmetry.
function turnedWidth(z, angle, x) {
  const part = partAt(angle, x, c.b);
  const m = Math.max(c.m, 0.001);
  const segments = edges(part.p);
  let width = part.height + 2*c.b;
  for (const [px,py] of part.p) {
    for (const k of [0,1,2]) {
      const u = k*z.P-px;
      if (u <= x-m+1e-9 || u >= x+part.w+m-1e-9) continue;
      for (const [[ax,ay],[bx,by]] of segments) {
        if (py+Math.max(ay,by)+m <= width) continue;
        if (u <= Math.min(ax,bx)-m+1e-9 || u >= Math.max(ax,bx)+m-1e-9) continue;
        // Top of the segment expanded by a disk of radius m.
        const dx = bx-ax, dy = by-ay;
        const t = dx ? Math.max(0, Math.min(1,
          (u-ax + Math.sign(dx)*m*dy/Math.hypot(dx,dy))/dx)) : Number(by>ay);
        const d = u-ax-t*dx;
        width = Math.max(width, py+ay+t*dy+Math.sqrt(Math.max(0,m*m-d*d)));
      }
    }
  }
  return Math.ceil((width-1e-9)*100)/100;
}

function mirrorRow(z, anchor) {
  const part = z.parts[anchor], q = partAt(part.a,0,0);
  const target = z.parts[1-anchor];
  const pose = {
    a: (part.a+180)%360,
    x: z.P+endExtra(z)-part.x-q.w,
    y: z.B-part.y-q.height
  };
  if (target.locked || target.link || part.link) {
    if (Math.abs(target.x-pose.x)>1e-6 || Math.abs(target.y-pose.y)>1e-6 ||
        Math.abs(Math.sin((target.a-pose.a)*Math.PI/360))>1e-7)
      throw Error("Nejdřív uvolni zámek nebo vazbu druhé řady.");
    return;
  }
  Object.assign(target,pose);
}
function rowMode(twoPass){
  if(protectedGroup(manual))return alert("Pro změnu průchodů nejdřív uvolni zámky a vazby.");
  const z=structuredClone(manual);
  if(z.parts.length!==2)return;
  if(twoPass){
    if(c.cutter)return alert("Pro otočení pásu nejdřív vypni ostřihovač.");
    if(stockMode==="coil")return alert("Zvol konečnou délku pásu. Celý svitek nelze otočit.");
    z.parts.sort((a,b)=>a.y-b.y);
    z.mode="reverse";
    z.across=true;
    z.autoP=false; z.autoB=true;
    z.rowGap=Math.max(c.m,z.parts[1].y-z.parts[0].y-box(z.parts[0]).h);
    mirrorRow(z,0);
    const error=validPlan(z)[0]||reverseRegistration(z).error;
    if(error)return alert(error+" Uprav šířku, krok nebo polohu první řady.");
  }else{
    z.mode="double";
    delete z.across;
  }
  edit(()=>{
    manual=z;
    selectedParts.clear();
    chosenPart=0;
  });
}
function rowSwitch(z){
  if(z.parts.length!==2||z.mode==="reverse"&&!acrossRows(z))return "";
  const two=acrossRows(z);
  return `<div class="row"><strong>Dvě řady</strong>
    <button id="rowPass" onclick="rowMode(${!two})">${two?"Stříhat obě současně":"Otočit pás · jedna sada střižníků"}</button></div>
    <small>${two?"První řada je zelená, druhá modrá. Posunutí nebo otočení dílu upraví i protější řadu.":"Při dvou průchodech se druhá poloha odvodí otočením celého pásu o 180° podle spodní řady."}</small>`;
}
function rowSummary(z){
  if(!acrossRows(z))return "";
  const r=reverseRegistration(z);
  if(r.error||validPlan(z).length)return "";
  return `<p><b>Dvě řady · dva průchody · jedna sada střižníků</b><br>
    ${r.groups} + ${r.groups} = ${2*r.groups} poloh na pásu. Po rozběhu 1 kus na zdvih.
    Ve druhém průchodu je pás otočený o 180°. Střižníky zůstávají na stejném místě.
    Síla a těžiště pro odpovídající zdvih jsou v souřadnicích nástroje v obou průchodech shodné.</p>`;
}
