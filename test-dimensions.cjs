const testDir = process.env.TECHNOLOG_TEST_DIR || require("node:os").tmpdir();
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
  .listen(8483, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for(const width of [1440,390]){
 const page=await b.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
 page.setDefaultTimeout(4500);
 page.on("pageerror",e=>{throw e});
 await page.goto("http://127.0.0.1:8483/index.html?ukazka=rozmery");
 await page.screenshot({path:testDir + "/params"+width+".png"});
 const hole=page.locator("[data-kind=circle]").first(),outer=page.locator("[data-kind=outer]");
 await page.fill("#check-kv","0.1");
 assert.match(await outer.locator("svg").textContent(),/89,7/);
 assert.match(await hole.locator("svg").textContent(),/0,03/);
 await page.selectOption("#dimSide","ce");
 assert.match(await hole.locator("svg").textContent(),/12,3.*\+0,03/s);
 await page.selectOption("#dimSide","ku");
 await hole.locator("svg rect[rx]").click();
 await page.fill("#tolBoth","0,1");
 await page.click("dialog [type=submit]");
 assert.match(await hole.locator("svg").textContent(),/12,08/);
 assert.match(await hole.locator(".sizePairs").innerText(),/12,38/);
 await page.fill("#check-wearShare","0.2");
 assert.match(await hole.locator("svg").textContent(),/12,06/);
 await page.fill("#check-toolShare","0.2");
 assert.match(await hole.locator("svg").textContent(),/0,06/);
 await page.locator("[data-kind=slot] button").last().click();
 await page.selectOption("#tolMode","iso");
 await page.fill("#tolCode","H12");
 await page.click("dialog [type=submit]");
 assert.match(await page.locator("[data-kind=slot] svg").textContent(),/32,2/);
 const edge=await outer.locator(".pickEdge[data-size='0']").evaluateAll(nodes=>nodes.map((n,i)=>[i,n.getTotalLength()]).sort((a,b)=>b[1]-a[1])[0][0]);
 const vertical=outer.locator(".pickEdge[data-size='0']").nth(edge);
 await vertical.click();
 await page.locator("dialog button").first().click();
 await page.fill("#tolBoth","0,2");
 await page.click("dialog [type=submit]");
 assert.match(await page.locator("#dimCards").innerText(),/Délka hrany/);
 await vertical.click();
 await page.fill("#tolBoth","0,1");
 await page.click("dialog [type=submit]");
 assert.ok(await page.evaluate(async()=>{const saved=await unpack(new File([archive()],"test.tech"));return saved.opts.dimensions[0].range[1]===.1&&saved.opts.dimensions[2].range[0]===-.1}));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(width,"OK");
 await page.close();
 }
 }finally{await b.close();server.close()}
})();
