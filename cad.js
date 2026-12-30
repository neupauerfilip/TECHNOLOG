const invalid = (
  msg = "Očekávám jeden uzavřený obrys a kruhové otvory nebo přímé drážky.",
) => {
  throw Error(msg);
};
const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
function loops(segments) {
  const result = [];
  while (segments.length) {
    const chain = segments.pop();
    while (gap(chain[0], chain.at(-1)) > 1e-5) {
      const i = segments.findIndex((s) =>
        s.some((p) => gap(p, chain.at(-1)) <= 1e-5),
      );
      if (i < 0) invalid();
      const [a, b] = segments.splice(i, 1)[0];
      chain.push(gap(a, chain.at(-1)) <= 1e-5 ? b : a);
    }
    chain.pop();
    result.push(chain);
  }
  return result;
}
function validateShape(outer, holes) {
  if (
    outer.length < 3 ||
    outer.length > 1000 ||
    !outer.flat().every(Number.isFinite) ||
    !(area(outer) > 0)
  )
    invalid("Neplatný nebo příliš složitý obrys (3–1000 vrcholů).");
  const sides = edges(outer);
  for (const [i, [a, b]] of sides.entries()) {
    if (gap(a, b) < 1e-7) invalid();
    for (let j = i + 2; j < sides.length; j++) {
      if (!i && j === sides.length - 1) continue;
      const [u, v] = sides[j];
      if (
        (cross(a, b, u) * cross(a, b, v) < 0 &&
          cross(u, v, a) * cross(u, v, b) < 0) ||
        [a, b].some(([x, y]) => dist({ x, y }, u, v) < 1e-7) ||
        [u, v].some(([x, y]) => dist({ x, y }, a, b) < 1e-7)
      )
        invalid("Obrys se protíná.");
    }
  }
  for (const h of holes) {
    if (
      !(h.r > 0) ||
      !inside([h.x, h.y], outer) ||
      (h.axis&&(!Array.isArray(h.axis)||h.axis.length!==2||!h.axis.every(Number.isFinite)||!span(h)))||sides.some((s) => lineGap(spine(h),s) <= h.r) ||
      holes.some(
        (k) => k !== h && lineGap(spine(h),spine(k)) <= h.r + k.r,
      )
    )
      invalid("Zkontrolujte polohu a rozměry otvorů.");
  }
  return { outer, holes };
}
function arcEdges(out, x, y, r, start, sweep) {
  if (!(
    r > 0 &&
    Number.isFinite(sweep) &&
    Math.abs(sweep) <= 2 * Math.PI + 1e-9 &&
    Math.abs(sweep) > 0
  ))
    invalid();
  if(Math.abs(Math.abs(sweep)-Math.PI)<1e-8)(out.caps??=[]).push({x,y,r})
  const n = Math.ceil(
    Math.abs(sweep) /
      Math.min(Math.PI / 64, 2 * Math.acos(Math.max(-1, 1 - 0.02 / r))),
  );
  if (n + out.length > 1000) invalid("Příliš mnoho hran po převodu oblouků.");
  const point = (i) => [
    x + r * Math.cos(start + (sweep * i) / n),
    y + r * Math.sin(start + (sweep * i) / n),
  ];
  for (let i = 0; i < n; i++) out.push([point(i), point(i + 1)]);
}
function readDXF(source) {
  const lines = source
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim());
  let active = false,
    entity,
    scale = 1;
  const list = [],
    segments = [],
    circles = [];
  for (let i = 0; i < lines.length; i += 2) {
    let k = +lines[i],
      v = lines[i + 1];
    if (k === 9 && v === "$INSUNITS")
      scale = { 0: 1, 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }[lines[i + 3]];
    if (k === 2 && v === "ENTITIES") {
      active = true;
      continue;
    }
    if (!active) continue;
    if (k === 0) {
      if (v === "ENDSEC" || v === "EOF") break;
      entity = { type: v, p: [], bulges: [] };
      list.push(entity);
    } else if (entity) {
      if (k === 10) entity.p.push([+v * scale, NaN]);
      if (k === 20) entity.p.at(-1)[1] = +v * scale;
      if ((k === 230 && +v !== 1) || ((k === 210 || k === 220) && +v))
        invalid("Exportujte rovinný DXF v rovině XY.");
      if (k === 42) entity.bulges[entity.p.length - 1] = +v;
      entity[k] = +v;
    }
  }
  if (!scale) invalid("Nepodporované jednotky DXF.");
  for (const e of list) {
    if (e.type === "LINE")
      segments.push([e.p[0], [e[11] * scale, e[21] * scale]]);
    else if (e.type === "LWPOLYLINE") {
      if (gap(e.p[0], e.p.at(-1)) < 1e-6) e.p.pop();
      else if (!(e[70] & 1)) invalid();
      edges(e.p).forEach(([a, b], i) => {
        const t = e.bulges[i];
        if (!t) {
          segments.push([a, b]);
          return;
        }
        const factor = (1 - t * t) / (4 * t);
        const x = (a[0] + b[0]) / 2 - (b[1] - a[1]) * factor,
          y = (a[1] + b[1]) / 2 + (b[0] - a[0]) * factor;
        arcEdges(
          segments,
          x,
          y,
          gap(a, [x, y]),
          Math.atan2(a[1] - y, a[0] - x),
          4 * Math.atan(t),
        );
      });
    } else if (e.type === "ARC") {
      arcEdges(
        segments,
        ...e.p[0],
        e[40] * scale,
        (e[50] * Math.PI) / 180,
        (((e[51] - e[50] + 360) % 360) * Math.PI) / 180,
      );
    } else if (e.type === "CIRCLE")
      circles.push({ x: e.p[0][0], y: e.p[0][1], r: e[40] * scale });
    else
      invalid(
        "Nepodporovaná entita DXF: " +
          e.type +
          ". Exportujte pouze LINE, ARC, LWPOLYLINE a CIRCLE.",
      );
  }
  if (segments.length > 1000) invalid("Příliš mnoho hran.");
  const contours = loops(segments);
  if (!contours.length && circles.length) {
    const { x, y, r } = circles.sort((a, b) => b.r - a.r).shift();
    contours.push(
      Array.from({ length: 128 }, (_, i) => [
        x + r * Math.cos((i * Math.PI) / 64),
        y + r * Math.sin((i * Math.PI) / 64),
      ]),
    );
  }
  if(!contours.length)invalid()
  contours.sort((a,b)=>area(b)-area(a))
  for(const loop of contours.slice(1)){
    const caps=(segments.caps||[]).filter(c=>loop.filter(p=>Math.abs(gap(p,[c.x,c.y])-c.r)<1e-6).length>=8)
    if(caps.length!==2||Math.abs(caps[0].r-caps[1].r)>1e-7)invalid()
    const [a,b]=caps,h={x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:a.r,axis:[(b.x-a.x)/2,(b.y-a.y)/2]}
    if(loop.some(([x,y])=>Math.abs(dist({x,y},...spine(h))-h.r)>1e-6)||Math.abs(len(loop)-holeLength(h))>holeLength(h)*.0002)invalid()
    circles.push(h)
  }
  return validateShape(contours[0], circles);
}
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const unit = (a) => a.map((v) => v / Math.hypot(...a));
const normal = ([x, y, z], [a, b, c]) => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
];
function planarFace(mesh, face) {
  const ids = mesh.index.array.slice(3 * face.first, 3 * (face.last + 1));
  if (ids.length < 3) return;
  const xyz = (i) =>
    Array.from(mesh.attributes.position.array.slice(3 * i, 3 * i + 3));
  const origin = xyz(ids[0]),
    u = unit(sub(xyz(ids[1]), origin)),
    n = unit(normal(u, sub(xyz(ids[2]), origin))),
    v = normal(n, u);
  const points = new Map(),
    border = new Map();
  for (const id of new Set(ids)) {
    const d = sub(xyz(id), origin);
    if (!(Math.abs(dot(d, n)) < 1e-5)) return;
    points.set(id, [dot(d, u), dot(d, v)]);
  }
  let size = 0;
  for (let i = 0; i < ids.length; i += 3) {
    const tri = Array.from(ids.slice(i, i + 3));
    size += area(tri.map((id) => points.get(id)));
    for (const [a, b] of edges(tri)) {
      const key = [Math.min(a, b), Math.max(a, b)].join(",");
      if (!border.delete(key)) border.set(key, [points.get(a), points.get(b)]);
    }
  }
  return { size, border };
}
let engine;
async function readSolid(file, iges) {
  engine ??= occtimportjs({
    wasmBinary: Uint8Array.from(atob(window.cadBytes), (x) => x.charCodeAt(0)),
  });
  const cad = await engine;
  const result = await cad[iges ? "ReadIgesFile" : "ReadStepFile"](
    new Uint8Array(await file.arrayBuffer()),
    {
      linearUnit: "millimeter",
      linearDeflectionType: "absolute_value",
      linearDeflection: 0.02,
      angularDeflection: 0.15,
    },
  );
  if (!result.success || result.meshes.length !== 1)
    invalid("Exportujte jeden plochý díl bez sestavy.");
  const mesh = result.meshes[0];
  const faces = mesh.brep_faces
    .map((face, i) => {
      const plane = planarFace(mesh, face);
      return plane && { ...plane, number: i + 1 };
    })
    .filter((p) => p?.size > 0 && p.border.size <= 3000)
    .sort((a, b) => b.size - a.size);
  if (!faces.length) invalid("Vhodná rovinná plocha nenalezena.");
  return chooseFace(faces);
}
function chooseFace(faces) {
  const dialog = document.createElement("dialog");
  dialog.innerHTML = `<h2>Rovinná plocha výstřižku</h2><select aria-label="Plocha CAD">${faces.map((p, i) => `<option value="${i}">Plocha ${p.number} · ${f(p.size)} mm²</option>`).join("")}</select>
 <div class="face"></div><form method="dialog" class="row"><button value="cancel">Zrušit</button><button class="primary" value="select">Použít plochu</button></form>`;
  document.body.append(dialog);
  const select = dialog.querySelector("select"),
    preview = dialog.querySelector(".face");
  let shape;
  select.onchange = () => {
    try {
      const face = faces[+select.value];
      shape = { ...faceProfile(face), face: face.number };
      const b = bounds(shape.outer),
        pad = Math.max(b.w, b.h) * 0.06;
      preview.innerHTML = `<svg viewBox="${b.x - pad} ${-b.y - b.h - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}"><g transform="scale(1 -1)"><polygon points="${shape.outer.join(" ")}" fill="#91bddc"/>${shape.holes.map((h) => `<circle cx="${h.x}" cy="${h.y}" r="${h.r}" fill="white"/>`).join("")}</g></svg><p>${f(b.w)} × ${f(b.h)} mm · otvorů ${shape.holes.length}</p>`;
    } catch (e) {
      shape = null;
      preview.textContent = e.message;
    }
    dialog.querySelector(".primary").disabled = !shape;
  };
  select.onchange();
  return new Promise((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "select" ? shape : null);
    };
    dialog.showModal();
  });
}
function faceProfile(best) {
  const [outer, ...inner] = loops([...best.border.values()]).sort(
    (a, b) => area(b) - area(a),
  );
  const holes = inner.map((poly) => {
    if (poly.length < 12) invalid();
    const a = poly[0],
      b = sub(poly[Math.floor(poly.length / 3)], a),
      d = sub(poly[Math.floor((poly.length * 2) / 3)], a);
    const det = 2 * (b[0] * d[1] - b[1] * d[0]);
    const x = a[0] + (dot(b, b) * d[1] - dot(d, d) * b[1]) / det,
      y = a[1] + (dot(d, d) * b[0] - dot(b, b) * d[0]) / det,
      r = gap(a, [x, y]);
    if (poly.some((p) => Math.abs(gap(p, [x, y]) - r) > 0.001)) invalid();
    return { x, y, r };
  });
  return validateShape(outer, holes);
}
async function importPart(file) {
  if (!file) return;
  const ext = file.name.split(".").pop().toLowerCase();
  try {
    if (ext === "sldprt") {
      await addDocs([file]);
      alert(
        "Originál je v podkladech. Pro geometrii exportujte rozvin do DXF nebo STEP. Výstřižek zůstal beze změny.",
      );
      return;
    }
    $("cadStatus").textContent = "Načítám geometrii…";
    if (!["dxf", "step", "stp", "igs", "iges"].includes(ext))
      invalid("Nepodporovaný formát.");
    const shape =
      ext === "dxf"
        ? readDXF(await file.text())
        : await readSolid(file, ext.startsWith("i"));
    if (!shape) return;
    const b = bounds(shape.outer);
    if (
      !(guided && !partReady) && !confirm(
        file.name +
          " · " +
          f(b.w) +
          " × " +
          f(b.h) +
          " mm · otvorů " +
          shape.holes.length +
          "\n" +
          (ext === "dxf"
            ? "Bez jednotek předpokládám mm. Oblouky a kružnice na obvodu jsou aproximované."
            : "Aproximace vybrané rovinné plochy bez rozvinutí ohybů. Zkontrolujte otvory, orientaci a tloušťku.") +
          "\nNahradit díl, nástřih a pracovní cyklus?",
      )
    )
      return;
    await addDocs([file], true);
    if(!opts.customK)c.k=1.3;
    G = { ...shape, name: file.name };
    opts.customCycle=false;opts.review=false;
    opts.savedPlans=[];
    if(guided) startPart();
    queueDraft();
    opts.answers = {};
    c.holeStations = [];
    c.emptyStations = 0;
    opts.tolerances = {};opts.dimensions={};opts.edgeLimits={};
    chosenPart = 0;
    clearHistory();
    suggestPlans();
    optimize();
    render();
  } catch (e) {
    alert("Import se nezdařil. " + e.message);
  } finally {
    if ($("cadStatus")) $("cadStatus").textContent = "";
  }
}
