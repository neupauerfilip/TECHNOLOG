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
  .listen(8467, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for (const mobile of [false,true]){
   const page=await browser.newPage({viewport:{width:mobile?390:1400,height:840},isMobile:mobile,hasTouch:mobile});
   page.on("pageerror",e=>{throw e});
   page.setDefaultTimeout(5000);
   await page.goto("http://127.0.0.1:8467/index.html?ukazka=plan");
   const geometry=require("node:fs").readFileSync(__dirname+"/fixtures/paka.dxf","utf8");
   const poses=await page.evaluate(({geometry,mobile})=>{
     G=readDXF(geometry);
     guided=mobile;
     stockMode="coil"; opts.fitStock=false;opts.stripWidth=122;opts.limit=1;
     manual={mode:"reverse",P:126.5,B:122,autoB:true,autoP:false,
       parts:[{x:4.5,y:3,a:90},{x:58,y:3,a:270}]};
     applyPlan();opts.customCycle=true;render();
     return JSON.stringify([manual.parts,actions,stops]);
   },{geometry,mobile});
   const click=s=>mobile?page.tap(s):page.click(s);
   await page.fill("#cutLength","0");
   await click("#cutStrip");
   assert.equal(await page.evaluate(()=>stockMode),"coil");
   await page.fill("#cutLength","2000");
   await click("#cutStrip");
   const outcome=await page.evaluate(()=>[stockMode,planIssues(),layout().count,feedPattern().tools.length,
     nearestContours(manual),score(manual),reverseRegistration(manual).second]);
   console.log(outcome);
   assert.deepEqual(outcome.slice(0,4),["strip",[],30,1]);
   assert.equal(outcome[6],102.5);
   assert.equal(await page.evaluate(()=>JSON.stringify([manual.parts,actions,stops])),poses);
   await page.evaluate(()=>restore(past,future));
   await click("#keepCoil");
   assert.deepEqual(await page.evaluate(()=>[stockMode,planIssues(),toolingIssue()||"",feedPattern().tools.length,feedPattern().passes]),["coil",[],"",2,1]);
   assert.equal(await page.evaluate(()=>JSON.stringify([manual.parts,actions,stops])),poses);
   await page.evaluate(()=>restore(past,future));
   assert.deepEqual(await page.evaluate(()=>[opts.limit,stockMode,manual.mode]),[1,"coil","reverse"]);
   await page.evaluate(()=>restore(future,past));
   assert.equal(await page.evaluate(()=>opts.limit),2);
   await page.close();
 }
 }finally{await browser.close();server.close()}
})()
