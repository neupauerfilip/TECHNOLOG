function existingHoles(v) {
  const holes = [],
    step = layout().P;
  geom().forEach((g, tool) =>
    g.h.forEach((h, index) => {
      for (const stroke of v.cuts) {
        const group = stroke - stationOf(index);
        if (group >= 0 && (stockMode==="coil"||group<stock(current()).groups) && !v.cuts.includes(group + contourStation()))
          holes.push({ ...h, x: h.x + v.shift - group * step, index, tool });
      }
    }),
  );
  return holes;
}
// All tolerances and clearance are diametral. Feed is positive X.
function fittedPin(
  type,
  h,
  diameter,
  clearance = opts.pinClearance,
  pinTolerance = opts.pinTolerance,
) {

  const holeTolerance = opts.tolerances?.[2 + h.index] ?? 0;
  if (
    ![clearance, pinTolerance, holeTolerance].every(Number.isFinite) ||
    clearance <= 0 ||
    pinTolerance < 0 ||
    holeTolerance < 0
  )
    throw Error("Zadejte kladnou průměrovou vůli a nezápornou toleranci čepu.");
  const max = 2 * h.r - holeTolerance - clearance - pinTolerance;
  const d = diameter ?? max;
  if (!(d > 0 && d <= max + 1e-8))
    throw Error("Čep nevyhovuje mezním rozměrům otvoru a zadané vůli.");
  // Intersect the inward offset of the slot with the feed line through its centre.
  let travel=h.r-d/2
  if(h.axis){
    const L=span(h)/2,cos=Math.abs(h.axis[0])/L,sin=Math.abs(h.axis[1])/L
    travel=travel*cos<=L*sin?travel/sin:L*cos+Math.sqrt(Math.max(0,travel**2-(L*sin)**2))
  }
  return {
    type,
    r: d / 2,
    x: h.x - (type === "spring" ? travel : 0),
    y: h.y,
    contact: { ...h },
    clearance,
    pinTolerance,
  };
}
function contactValid(d, v) {
  if(d.indexPin)return indexContact(d,v)
  if(d.wall)return blankWalls(v).some(w=>onWall(d,w))
  if (!d.contact)
    return (
      d.type === "spring" && Math.abs(d.x - d.r - layout().P - v.shift) < 1e-5
    );
  return existingHoles(v).some((h) => {
    if (h.index !== d.contact.index || h.tool !== d.contact.tool) return false;
    try {
      const pin = fittedPin(d.type, h, 2 * d.r, d.clearance, d.pinTolerance);
      return Math.hypot(pin.x - d.x, pin.y - d.y) < 1e-5;
    } catch {
      return false;
    }
  });
}
function pinControls(d) {
  return `<details ${placing && placing !== "side" ? "open" : ""}><summary>Ustavení v otvoru · parametry nového čepu</summary>
 <div class="row"><label>Průměrová vůle [mm]<input type="number" step="any" min="0" value="${esc(opts.pinClearance ?? "")}" onchange="opts.pinClearance=+this.value"></label>
 <label>± Ø čepu [mm]<input type="number" step="any" min="0" value="${esc(opts.pinTolerance ?? 0)}" onchange="opts.pinTolerance=+this.value"></label></div>
 <small>Vyberte již vyražený otvor v neodděleném dílu. Bez zadané tolerance otvoru počítám se jmenovitým průměrem. Doraz dosedá vlevo, hledáček je soustředný a nenahrazuje doraz.</small></details>
 ${d?.contact ? `<p>Otvor ${d.contact.index + 1} · Ø ${f(2 * d.contact.r)} mm · posun X ${f(d.x - d.contact.x)} mm · vůle ${f(d.clearance)} mm</p>` : ""}`;
}
function resizeStop(diameter) {
  const d = stops.find((t) => t.id === sel);
  try {
    if (!d || !(diameter > 0)) throw Error("Neplatný průměr");
    const q = d.contact
      ? {
          ...d,
          ...fittedPin(
            d.type,
            d.contact,
            diameter,
            d.clearance,
            d.pinTolerance,
          ),
        }
      : { ...d, x: d.x - d.r + diameter / 2, r: diameter / 2 };
    if (
      collision(q) ||
      stops.some((t) => t !== d && Math.hypot(t.x - q.x, t.y - q.y) < t.r + q.r)
    )
      throw Error("Kolize čepu");
    Object.assign(d, q);
  } catch (e) {
    alert(e.message);
  }
  render();
}
