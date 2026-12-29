const assert=require("node:assert/strict"),ctx={};
require("node:vm").runInNewContext(require("node:fs").readFileSync(__dirname+"/guidance.js","utf8"),ctx);
const opt={dp:.2,dm:.2,guide:.2,feedError:0,stopError:0};
for(const [pressure,turn,low,top,loss] of [[false,"rotate",.4,.4,.6],[true,"rotate",0,.2,.2],[true,"transverse",0,.2,0],[true,"longitudinal",0,.2,.2],[true,"offset",0,.2,0]]){
 const r=ctx.stripLimits(50,{...opt,pressure},turn);
 for(const [a,b] of [[r.A,50.4],[r.p,.6],[r.bottom,low],[r.top,top],[r.cross,loss]])assert.ok(Math.abs(a-b)<1e-8);
}
const r=ctx.stripLimits(50,{...opt,feedError:.1,stopError:.2,pressure:false});
assert.equal(r.same,.2);assert.ok(Math.abs(r.cross-Math.hypot(.6,.4))<1e-9);
for(const [d,expected] of [[0,"chyba"],[.1,"varování"],[3,"OK"]])assert.equal(ctx.riskLevel(d,3),expected);
console.log("Vedení OK");
