const {chromium}=require("playwright");

const server = require("http")
  .createServer((req, res) => {
    const path = req.url.split("?")[0].slice(1);
    if (!/^(vendor\/)?[\w.-]+$/.test(path) || !path.includes("."))
      return res.end();
    require("fs").readFile(__dirname + "/" + path, (err, data) =>
      res.end(data),
    );
  })
  .listen(8471, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for (const [width,height] of [[1725,945],[390,844],]){
   const mobile=width<1000;
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   page.on("pageerror",e=>{throw e});
   page.setDefaultTimeout(5000);
   await page.goto("http://127.0.0.1:8471/index.html?ukazka=plan");
   const geometry=require("node:fs").readFileSync(__dirname+"/fixtures/paka.dxf","utf8");
   await page.evaluate(text=>{
     G=readDXF(text);stockMode="strip";opts.fitStock=true;opts.limit=1;
     manual=plan("single",90);applyPlan();render();
   },geometry);
   await page.click("#rows2");await page.click("#passes2");
   const session=await page.context().newCDPSession(page);
   async function move(dx,dy){
     await page.locator("#nestCanvas").evaluate(el=>el.scrollIntoView({block:"center"}));
     const {x,y,s}=await page.evaluate(()=>{
       const m=$("nestCanvas").getScreenCTM(),t=manual.parts[1],b=box(t);
       const {x,y}=new DOMPoint(t.x+b.w/2,manual.B-t.y-b.h/2).matrixTransform(m);
       return {x,y,s:m.a};
     });
     if(mobile){
       for(const [type,k] of [["touchStart",0],["touchMove",.5],["touchMove",1],["touchEnd",1]])
         await session.send("Input.dispatchTouchEvent",{type,touchPoints:k===1&&type==="touchEnd"?[]:[{x:x+k*s*dx,y:y-k*s*dy}]});
     }else{
       await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+s*dx,y-s*dy,{steps:8});await page.mouse.up();
     }
   }
   const state=()=>page.evaluate(()=>{
     const [a,b]=manual.parts;
     return [b.x-a.x,b.y-a.y,manual.P,manual.B,feedPattern().passes,feedPattern().tools.length,planIssues()];
   });
   const initial=await state();
   await move(70,-initial[1]);
   const placed=await state();
   console.log(width,placed);
   assert.deepEqual(placed,[70,0,137,122,2,1,[]]);
   await move(-25,0);
   assert.ok((await state())[6].length);
   await page.click("button:text-is('Zpět o úpravu')");
   assert.deepEqual(await state(),placed);
   await page.click("button:text-is('Zpět o úpravu')");
   assert.deepEqual(await state(),initial);
   // Old project with a narrow, fixed pitch. Re-enable automatic spacing.
   await page.click("#autoP");
   await move(35,-25);
   assert.equal((await state())[2],initial[2]);
   assert.ok((await state())[6].length);
   await page.click("#autoP");
   const spread=await state();
   assert.equal(spread[0],35);
   assert.equal(spread[2],102);
   await move(35,-spread[1]);
   assert.deepEqual(await state(),placed);
   assert.ok(await page.evaluate(()=>!reverseRegistration(manual).error));
   const tap=selector=>mobile?page.tap(selector):page.click(selector);
   await tap("#stackPair");
   assert.deepEqual(await state(),[0,119,67,241,2,1,[]]);
   await tap("#closePair");
   assert.deepEqual((await state()).slice(4),[2,1,[]]);
   assert.equal((await state())[0],0);
   await tap("#sidePair");
   assert.deepEqual((await state()).slice(1),[0,120,122,2,1,[]]);
   await move(-12,41);
   const snapped=await state();
   assert.ok(Math.abs(snapped[0]-39.12)<.02);
   assert.equal(snapped[1],41);
   assert.deepEqual(snapped.slice(4),[2,1,[]]);
   await move(-10,0);
   assert.ok((await state())[6].length);
   await tap("#sidePair");
   await tap("#snapGuide");
   await move(-12,41);
   assert.ok(Math.abs((await state())[0]-41)<.1);
   await tap("#snapGuide");
   await tap("#sidePair");
   await move(-25,41);
   await tap("#closePair");
   const aligned=await state();
   console.log("close",aligned);
   assert.equal(aligned[1],41);
   assert.ok(aligned[0]<64);
   assert.deepEqual(aligned.slice(4),[2,1,[]]);
   assert.ok(await page.evaluate(()=>Math.abs(nearestContours(manual)-c.m)<.011));
   await page.evaluate(()=>{delete opts.fitStock;opts.stripWidth=1000;render()});
   assert.deepEqual(await state(),aligned);
   await page.evaluate(()=>{opts.fitStock=false;render()});
   assert.ok((await state())[6].length);
   await tap("#useFixedWidth");
   assert.equal((await state())[3],1000);
   assert.deepEqual((await state())[6],[]);
   await tap("button:text-is('Zpět o úpravu')");
   await tap("#usePlanWidth");
   assert.deepEqual(await state(),aligned);
   await page.evaluate(()=>{opts.stripWidth=90;opts.fitStock=false;render()});
   assert.equal(await page.locator("#useFixedWidth").count(),0);
   await tap("#usePlanWidth");
   assert.deepEqual(await state(),aligned);
   await page.evaluate(()=>{manual.mode="double";opts.limit=2;render()});
   await tap("#closePair");
   assert.deepEqual((await state()).slice(4),[1,2,[]]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.close();
 }
 }finally{await browser.close();server.close()}
})()
