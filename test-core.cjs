const assert = require("node:assert/strict");
const vm = require("node:vm");
const core = {};
vm.runInNewContext(require("node:fs").readFileSync(__dirname+"/calculation-core.js","utf8"),core);
const input = Object.freeze({outer:100,inner:20,tools:2,trim:10,thickness:2,shear:400,factor:1.2});
const record = core.cuttingForce(input);
assert.equal(record.result.value,240);
assert.equal(record.result.unit,"kN");
assert.equal(record.estimated,false);
assert.equal(core.cuttingForce({...input,shear:null,rm:500}).result.value,240);
for(const [key,value] of [["outer",0],["inner",-1],["tools",1.5],["thickness",0],
  ["shear",NaN],["factor",Infinity],["trim",-2],["shear",null],["factor",Number.MAX_VALUE]]) {
  const r=core.cuttingForce({...input,[key]:value});
  assert.equal(r.status,"invalid");
  assert.equal(r.result,null);
}
const expected={length:250,Ft:200,F:240};
assert.equal(core.compareCalculation(record,expected).status,"match");
for (const key of Object.keys(expected)) {
  const changed=core.compareCalculation(record,{...expected,[key]:expected[key]+0.01});
  assert.equal(changed.status,"mismatch");
  assert.equal(changed.difference.step.key,key);
}
assert.equal(core.compareCalculation(record,{}).status,"invalid");
assert.equal(core.compareCalculation(record,expected,NaN).status,"invalid");
console.log("2C OK");
