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
  .listen(8481, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for (const [width,height] of [[1725,945],[390,844],]){
   const mobile=width<1000;
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   page.on("pageerror",e=>{throw e});
   page.setDefaultTimeout(5000);
   await page.goto("http://127.0.0.1:8481/index.html?ukazka=plan");
   await page.goto("http://127.0.0.1:8481/index.html?ukazka=zapadnuti");
   page.on('dialog',d=>d.accept());
   const run=fn=>page.evaluate(fn);
   const result=await run(()=>{
     Object.assign(opts,{dp:.2,dm:.2,guide:.2,feedError:0,stopError:0,skeleton:3,pressure:false});
     const before=inspectStrip(manual);
     if(!before.warning||!planIssues().length)throw Error("warning missing");
     acceptRails();
     if(!inspectStrip(manual).accepted)throw Error("confirmation failed");
     opts.feedError=10;
     let printed=false;
     const original=window.print;
     window.print=()=>printed=true;
     printReport(1);
     window.print=original;
     if(printed||!inspectStrip(manual).hard||inspectStrip(manual).accepted)throw Error("unsafe print");
     opts.feedError=0;
     repairStrip();
     const after=inspectStrip(manual);
     return [before.rows.map(r=>r.worst),after.rows.map(r=>r.worst),planIssues(),manual.P,manual.B];
   });
   console.log(width,result);
   assert.deepEqual(result[2],[]);
   const variants=await run(()=>Object.keys(turns).map(k=>{
     const z=turnCandidate(manual,k);
     return [k,z.P,z.B,reverseRegistration(z).error||"",inspectStrip(z).rows.map(r=>r.worst)];
   }));
   console.log(variants);
   assert.ok(variants.every(r=>!r[3]));
   await page.click('#railSettings summary');
   await page.click('[data-turn=longitudinal]');
   assert.equal(await run(()=>manual.turn),"longitudinal");
   await page.click('[data-turn=rotate]');
   await page.check('#rail-face');
   assert.equal(await page.locator('[data-turn=transverse]').count(),0);
   assert.ok(await run(()=>{const z=turnCandidate(manual,"transverse");return !!reverseRegistration(z).error}));
   await run(()=>go(0));
   await page.locator(".drawing svg g").first().click();
   await page.fill("#sizeCode","H12");
   await page.selectOption("#sizeMode","iso");
   await page.click('#sizes button');
   assert.equal(await run(()=>sizeList()[2].range[1]),.18);
   assert.ok(await run(async()=>{
     const data=await unpack(new File([archive()],"limits.tech"));
     return data.opts.dimensions[2].code==="H12"&&data.opts.dp===.2&&data.opts.face;
   }));
   await run(()=>go(8));
   assert.ok((await page.locator("#content").innerText()).includes("Střižnice"));
   await run(()=>go(4));
   assert.ok((await page.locator("#content").innerText()).includes("Kontrola lisu"));
   await page.close();
 }
 }finally{await browser.close();server.close()}
})()
