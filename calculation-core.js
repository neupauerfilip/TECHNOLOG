// Value-only methods. No project, DOM, persistence or rounding dependencies.
function compareCalculation(record, reference, tolerance = 1e-6) {
  if (record.status === "invalid") return record;
  if (!Number.isFinite(tolerance) || tolerance < 0)
    return {...record,status:"invalid",reason:"Tolerance porovnání"};
  for (const step of record.steps) {
    if (!record.compareKeys.includes(step.key)) continue;
    if (!reference || !Object.hasOwn(reference,step.key))
      return {...record,status:"invalid",reason:"Chybí původní hodnota pro "+step.formula};
    const expected = reference[step.key];
    if (!Number.isFinite(expected) || Math.abs(step.value - expected) > tolerance)
      return {...record, status:"mismatch", difference:{step, expected, tolerance}};
  }
  return {...record, status:"match"};
}

function cuttingForce(input) {
  const {outer, inner, tools, trim, thickness, shear, rm, factor} = input;
  const estimated = shear == null;
  const inputs = [
    ["Vnější obrys", outer, "mm"], ["Otvory a drážky", inner, "mm"],
    ["Současně stříhané díly", tools, "ks"], ["Ostřih", trim, "mm"],
    ["Tloušťka", thickness, "mm"], ["Součinitel k", factor, "1"],
    estimated ? ["Pevnost v tahu", rm, "MPa"] : ["Pevnost ve střihu", shear, "MPa"]
  ].map(([label,value,unit])=>({label,value,unit}));
  const record = {
    method:"cutting.force", version:"1.0", revision:input.revision,
    source:"Zadání §59 · CALCULATIONS.md", materialSource:input.source,
    assumption:"Ustálený zdvih, rovné hrany v současném záběru. Každý průchod se počítá samostatně.",
    estimated, inputs, steps:[], compareKeys:["length","Ft","F"], result:null
  };
  const bad = inputs.find(({value},i)=>!Number.isFinite(value) ||
    ((i===1 || i===3) ? value<0 : value<=0) || (i===2 && !Number.isInteger(value)));
  if (bad) return {...record, status:"invalid", reason:bad.label};
  const tau = estimated ? 0.8*rm : shear;
  const length = tools*(outer+inner)+trim;
  const theoretical = length*thickness*tau/1000;
  const force = theoretical*factor;
  if (![tau,length,theoretical,force].every(n=>Number.isFinite(n) && n>0))
    return {...record, status:"invalid", reason:"Výsledek mimo číselný rozsah"};
  const step = (key,formula,expression,values,value,unit) =>
    record.steps.push({key,formula,expression,values,value,unit});
  if (estimated) step("tau","τ = 0,8 × Rm","0,8 × {0}",[rm],tau,"MPa");
  step("length","l = n × (lₒ + lᵢ) + l ostřihu","{0} × ({1} + {2}) + {3}",
    [tools,outer,inner,trim],length,"mm");
  step("Ft","Ft = l × t × τ / 1 000","{0} × {1} × {2} / 1 000",
    [length,thickness,tau],theoretical,"kN");
  step("F","F = k × Ft","{0} × {1}",[factor,theoretical],force,"kN");
  return {...record,status:"computed",result:{value:force,unit:"kN"}};
}
