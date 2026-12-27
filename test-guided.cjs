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
  .listen(8422, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for(const mobile of [false,true]){
 const p=await browser.newPage({viewport:{width:mobile?390:1300,height:840},isMobile:mobile,hasTouch:mobile});
 p.setDefaultTimeout(4000);
 p.on("pageerror",e=>{throw e});
 p.on("dialog",d=>d.accept());
 const click=selector=>mobile?p.tap(selector):p.click(selector);
 await p.goto("http://127.0.0.1:8422/index.html?ukazka=plan");
 const screen=async name=>p.screenshot({path:"/tmp/"+name+mobile+".png"});
 await screen("plan");
 for(const [button,mode,tools] of [["rows2","double",2],["passes2","across",1],["rows1","reverse",1],["passes1","single",1]]){
 await click("#"+button);
 assert.deepEqual(await p.evaluate(()=>[acrossRows(manual)?"across":manual.mode,feedPattern().tools.length,planIssues()]),[mode,tools,[]]);
 }
 await click("#addBlank");
 assert.equal(await p.locator("#repeatPreview polygon").count(),6);
 await click("button:text-is('Odebrat')");
 await click("#rows2");await click("#passes2");
 await click('[data-page="2"]');
 await screen("cycle");
 await click("#guidedStops");
 await screen("wizard");
 for(let i=0;i<3;i++)await click("#stopMap [data-target='0']");
 await click("#acceptStops");
 assert.deepEqual(await p.evaluate(()=>[stops.map(d=>d.type),sim(actions.length).error]),[["side","side","spring"],""]);
 await p.close();console.log(mobile?"mobile OK":"desktop OK");
 }
 }finally{server.close();await browser.close()}
})()
