const assert=require("node:assert/strict"),ctx={};
require("node:vm").runInNewContext(require("node:fs").readFileSync(__dirname+"/checks.js","utf8"),ctx);
const base={F:1000,strip:.1,eject:.05,returns:true,springs:50,press:1200,axisX:0,axisY:0,x:3,y:4,limit:4};
const p=ctx.pressCheck(base);
assert.ok(Math.abs(p.total-1200)<1e-7);
assert.equal(p.load,"OK");
assert.equal(p.offset,5);
assert.equal(p.axis,"překročeno");
assert.equal(ctx.pressCheck({...base,returns:false}).total,1150);
assert.equal(ctx.pressCheck({...base,press:1199}).load,"překročeno");
assert.equal(ctx.pressCheck({...base,springs:null}).load,"nezkontrolováno");
console.log("Lis a stopka OK");
for(const origin of [-12,0,1.5,9,20])for(const hi of [2,10,26,60])for(const station of [0,1,3]){
 let expected=0;
 for(let i=0;i<8;i++){
   const x=origin+(i-station)*10;
   if([0,25].some(edge=>x<edge&&x+hi>edge))expected++;
 }
 assert.equal(ctx.endHits(origin,10,8,station,0,hi,25),expected);
}
