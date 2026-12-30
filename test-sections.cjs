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
  .listen(8482, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
 page.on("pageerror",e=>{throw e});
 await page.goto("http://127.0.0.1:8482/index.html?ukazka=plan");
 await page.evaluate(()=>go(8));
 const cards=page.locator("#content .punchSections");
 assert.equal(await cards.locator("svg").count(),4);
 await cards.screenshot({path:testDir + "/sections-"+width+".png"});
 assert.equal(await cards.locator('[data-kind=circle]').count(),2);
 assert.match(await cards.locator('[data-kind=slot]').innerText(),/22 mm/);
 assert.match(await cards.locator('[data-kind=outer] svg').textContent(),/89,85/);
 assert.match(await cards.locator('[data-kind=slot] svg').textContent(),/−0,015/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.evaluate(()=>{opts.dimensions={2:{range:[-.1,.1]}};c.t=2;opts.kv=.1;render()});
 assert.match(await cards.locator('[data-kind=circle] svg').first().textContent(),/12,08/);
 await page.evaluate(()=>{manual=plan("double",0);opts.limit=2;c.cutter=2;render()});
 assert.equal(await cards.locator('[data-kind=trim]').count(),2);
 assert.match(await cards.locator('[data-kind=outer] figcaption').innerText(),/2 ks/);
 await page.evaluate(()=>{c.cutter=0;manual=plan("across",0);render()});
 assert.match(await cards.locator('[data-kind=outer] figcaption').innerText(),/1 ks/);
 assert.ok(await page.evaluate(()=>reportBody(reportNames[7]).includes('punchSections')));
 await page.evaluate(()=>{opts.dimensions[0]={range:[-.2,.2]};render()});
 assert.equal(await cards.locator('[data-kind=unknown]').count(),1);
 console.log(width,"OK");
 await page.close();
 }
 }finally{await browser.close();server.close()}
})();
