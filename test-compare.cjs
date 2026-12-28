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
  .listen(8469, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for (const [width,height] of [[1725,945],[390,844],[844,390],[320,740]]){
   const mobile=width<1000;
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   page.on("pageerror",e=>{throw e});
   page.setDefaultTimeout(5000);
   await page.goto("http://127.0.0.1:8469/index.html?ukazka=plan");
   const geometry=require("node:fs").readFileSync(__dirname+"/fixtures/paka.dxf","utf8");
   const before=await page.evaluate(text=>{
     G=readDXF(text);stockMode="coil";opts.fitStock=false;opts.stripWidth=1000;opts.limit=1;
     manual=plan("double",90);applyPlan();suggestPlans();render();
     return JSON.stringify(manual);
   },geometry);
   const click=s=>mobile?page.tap(s):page.click(s);
   await click(".variants");
   if(process.env.UI_CAPTURE)await page.screenshot({path:process.env.UI_CAPTURE+"/compare"+width+".png"});
   assert.equal(await page.locator(".layoutOption").count(),4);
   assert.equal(await page.locator(".layoutOption .chooseLayout:disabled").count(),2);
   assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".layoutOption")].every(el=>{
     const drawing=el.querySelector("svg.mini"),r=drawing.getBoundingClientRect();
     const q=el.closest("dialog");
     return q.scrollWidth<=q.clientWidth+1 && el.scrollWidth<=el.clientWidth+1 &&
       r.width>=160 && r.height>=150 && drawing.querySelectorAll("polygon").length>=1 &&
       drawing.querySelector("polygon").getBoundingClientRect().height>35;
   })));
   await click(".layoutOption:last-child .layoutDrawing");
   assert.equal(await page.locator(".enlarged svg.mini").count(),1);
   await click(".enlarged button");
   await page.keyboard.press("Escape");
   await page.waitForSelector(".layoutCompare",{state:"detached"});
   assert.equal(await page.evaluate(()=>JSON.stringify(manual)),before);
   await click(".variants");
   await click(".layoutOption:first-child .chooseLayout");
   assert.equal(await page.evaluate(()=>manual.mode),"single");
   await page.close();
   console.log(width,"OK");
 }
 }finally{await browser.close();server.close()}
})()
