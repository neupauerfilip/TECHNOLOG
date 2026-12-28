// Cross-check the summed forces using the original unrotated contour.
function forceCheck(rows) {
  const {tools,step} = feedPattern();
  const record = cuttingForce({
    outer:len(G.outer), inner:G.holes.reduce((sum,h)=>sum+holeLength(h),0),
    tools:tools.length, trim:c.cutter*(step+c.trim),
    thickness:c.t, shear:opts.shear, rm:c.rm, factor:c.k,
    source:opts.source, revision:opts.revision
  });
  return compareCalculation(record, {length:rows[1][2],Ft:rows[11][2],F:rows[2][2]});
}

function forceCheckView(rows, expanded=false) {
  if (new URLSearchParams(location.search).get("kontrola")==="0") return "";
  const check=forceCheck(rows);
  const number=n=>Number.isFinite(n)?n.toLocaleString("cs-CZ",{maximumSignificantDigits:10}):"—";
  if (check.status==="invalid")
    return `<p class="attention" role="alert">Střižnou sílu nelze porovnat. Zkontroluj vstup „${esc(check.reason)}“.</p>`;
  const mismatch=check.status==="mismatch";
  const {step,expected}=check.difference || {};
  const warning=mismatch ? `<p role="alert" class="attention">Výpočty se liší v kroku ${step.formula}.
    Původní hodnota ${esc(String(expected))} ${step.unit}, kontrolní hodnota ${step.value} ${step.unit}.
    V projektu zůstává původní výsledek. Zkontroluj ${{length:"délky hran a počet střižníků",Ft:"tloušťku a pevnost ve střihu",F:"součinitel k"}[step.key]}.</p>` : "";
  const steps=check.steps.map(s=>{
    const substitution=s.expression.replace(/\{(\d+)\}/g,(_,i)=>number(s.values[i]));
    return `<li>${s.formula}<br>${substitution} ≈ <strong>${number(s.value)} ${s.unit}</strong></li>`;
  }).join("");
  const body=`<p>${check.assumption}</p><p>${check.inputs.map(i=>
    i.label+" "+number(i.value)+(i.unit==="1"?"":" "+i.unit)).join(" · ")}</p>
    <ol>${steps}</ol><p>1 MPa = 1 N/mm². Dělením 1 000 převedeme N na kN.</p>
    <small>Metoda ${check.version} · ${check.source} · Revize projektu ${esc(check.revision || "neuvedena")}<br>
    Materiál · ${esc(check.materialSource || "zdroj neuveden")}. Součinitel k je vstup projektu. Shoda výpočtů nepotvrzuje správnost vstupů.</small>`;
  const title="Kontrola střižné síly · "+(mismatch?"neshoda":"výpočty se shodují")+
    (check.estimated?" · τ je odhad":"");
  return warning+(expanded ? `<section data-force-check><strong>${title}</strong>${body}</section>`
    : `<details data-force-check ${mismatch?"open":""}><summary>${title}</summary>${body}</details>`);
}
