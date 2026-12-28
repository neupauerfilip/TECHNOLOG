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
  .listen(8455, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 const base="http://127.0.0.1:8455/index.html";
 for (const [width,height] of [[1366,850],[390,844],[768,1024],[844,390],[320,740]]) {
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<1100,isMobile:width<1100});
   page.on('pageerror',err=>{throw err});
   page.setDefaultTimeout(4500);
   async function capture(name) {
     if(process.env.UI_CAPTURE) await page.screenshot({path:require("node:path").join(process.env.UI_CAPTURE,name+width+".png")});
     const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
     assert.equal(size[0],size[1],name+width);
   }
   await page.goto(base);
   assert.equal(await page.inputValue("#theme"),"graphite");
   await capture("home");
   await page.focus("#theme");
   await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>document.activeElement.id),"start");
   await page.keyboard.press("Enter");
   assert.equal(await page.locator("#dxf").count(),1);
   await page.goto(base+"?ukazka=zapadnuti");
   await capture("layout");
   const style=()=>page.evaluate(()=>{
     const view=selector=>getComputedStyle(document.querySelector(selector));
     return [view("body").backgroundColor,view("#content").backgroundColor,view("#content").color,
       view("#nestCanvas").backgroundColor,document.querySelector("#nestCanvas").getAttribute("viewBox")];
   });
   const dark=await style();
   await page.emulateMedia({media:"print"});
   const printed=await style();
   await page.emulateMedia({media:"screen"});
   const before=await page.evaluate(()=>JSON.stringify(projectData()));
   await page.selectOption("#theme","light");
   await capture("light");
   const light=await style();
   assert.deepEqual(light.slice(3),dark.slice(3));
   assert.notEqual(light[0],dark[0]);
   await page.emulateMedia({media:"print"});
   assert.deepEqual(await style(),printed);
   await page.emulateMedia({media:"screen"});
   assert.equal(await page.evaluate(()=>JSON.stringify(projectData())),before);
   await page.reload();
   assert.equal(await page.inputValue("#theme"),"light");
   await page.selectOption("#theme","system");
   for(const colorScheme of ["dark","light"]){
     await page.emulateMedia({colorScheme});
     const bg=await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
     assert.equal(bg,colorScheme==="dark"?"rgb(24, 27, 31)":"rgb(237, 240, 243)");
   }
   await page.selectOption("#theme","graphite");
   for(const tab of [2,6,4,8,5,9,0]){
     await page.click('[data-page="'+tab+'"]');
     await capture("tab"+tab+"-");
   }
   await page.close();
   console.log(width,"OK");
 }
 }finally{await browser.close();server.close()}
})()
