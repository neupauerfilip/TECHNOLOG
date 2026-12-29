const assert=require("node:assert/strict"),ctx={};
require("node:vm").runInNewContext(require("node:fs").readFileSync(__dirname+"/tool-sizes.js","utf8"),ctx);
for(const [d,cut,range,ce,ku] of [[20,"blank",[-.1,.1],19.92,19.72],[10,"pierce",[-.1,.1],10.28,10.08],[20,"blank",null,20,19.8],[10,"pierce",null,10.2,10]]){
 const s=ctx.sizeResult(d,cut,range,2,.1);
 assert.ok(Math.abs(s.ce-ce)<1e-8&&Math.abs(s.ku-ku)<1e-8&&Math.abs(s.delta-.02)<1e-8);
}
assert.ok(Math.abs(ctx.sizeResult(10,"pitch",[-.1,.3],2,.1).centre-10.1)<1e-10);
assert.ok(ctx.sizeResult(10,"blank",[0,.01],2,.1).warn);
assert.equal(ctx.isoLimits(20,"h12")[0],-.21);
assert.equal(ctx.isoLimits(10,"H12")[1],.15);
assert.equal(ctx.isoLimits(20,"js12")[0],-.105);
assert.equal(ctx.isoLimits(501,"H12"),null);
console.log("Rozměry OK");
ctx.ClipperLib=require("./vendor/clipper.js");
const shape=ctx.offsetProfile([[0,0],[20,0],[20,10],[0,10]],-.1);
assert.ok(Math.abs(Math.max(...shape.map(p=>p[0]))-19.9)<1e-7);
assert.ok(Math.abs(Math.max(...shape.map(p=>p[1]))-9.9)<1e-7);
assert.equal(ctx.offsetProfile([[0,0],[2,0],[2,1],[0,1]],-1),null);
const U=[[0,0],[20,0],[20,20],[15,20],[15,10],[5,10],[5,20],[0,20]];
for(const p of [U,U.slice().reverse()]){
 ctx.partAt=()=>({w:20,height:20,h:[],p});
 ctx.opts={dimensions:{2:{range:[-.1,.1]}}};
 const notch=ctx.sizeList()[2];
 assert.equal(notch.D,10);
 assert.equal(notch.rule,"pierce");
 const s=ctx.toolDimension(notch,2,.1);
 assert.ok(Math.abs(s.ce-10.08)<1e-9&&Math.abs(s.ku-10.28)<1e-9);
}
