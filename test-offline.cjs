const assert=require("node:assert/strict");
const fs=require("node:fs");
const http=require("node:http");
const {chromium}=require("playwright");
let release="original";
const server=http.createServer((req,res)=>{
  if(req.url==="/observer"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><title>Observer</title>")};
  const path=req.url.split("?")[0].replace(/^\/TECHNOLOG\//,"")||"index.html";
  if(!/^(vendor\/)?[\w.-]+$/.test(path)||!fs.existsSync(__dirname+"/"+path)){
    res.writeHead(404);return res.end();
  }
  const type={js:"application/javascript",css:"text/css",html:"text/html",webmanifest:"application/manifest+json",png:"image/png"};
  res.setHeader("Content-Type",type[path.split(".").pop()]||"text/plain");
  res.setHeader("Cache-Control","no-store");
  let body=fs.readFileSync(__dirname+"/"+path);
  if(release!=="original" && path==="sw.js"){
    body+="\n// "+release;
    if(release==="quota") body+='\nCache.prototype.addAll=async()=>{throw new DOMException("Full","QuotaExceededError")};';
  }
  if(release!=="original" && path==="offline-assets.js")body=body.toString().replace(/const revision="[^"]+"/,'const revision="'+release+'"');
  if(release==="interrupted" && path==="editor.js")return res.destroy();
  if(release==="corrupt" && path==="editor.js")body+="\n// unexpected";
  res.end(body);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const root="http://127.0.0.1:"+server.address().port+"/TECHNOLOG/";
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
  try {
    for(const mobile of [false,true]){
      release="original";
      const ctx=await browser.newContext({viewport:{width:mobile?390:1320,height:840},isMobile:mobile,hasTouch:mobile});
      ctx.setDefaultTimeout(10000);
      // Outside the worker scope so this page never holds the previous version open.
      const observer=await ctx.newPage();
      await observer.goto(new URL("/observer",root).href);
      async function activateWaitingWorker(){
        await observer.evaluate(async scope=>{
          window.registration=await navigator.serviceWorker.getRegistration(scope);
        },root);
        await observer.waitForFunction(()=>!!window.registration.waiting,null,{polling:50});
        await observer.evaluate(()=>{window.targetWorker=window.registration.waiting});
        await ctx.setOffline(true);
        await p.close();
        await observer.waitForFunction(()=>window.targetWorker.state==="activated",null,{polling:50});
      }
      let p=await ctx.newPage();
      await p.goto(root);
      await p.waitForFunction(()=>navigator.serviceWorker.controller && document.querySelector("#offlineState").textContent.includes("Připraveno"));
      await ctx.setOffline(true);
      await p.close();
      p=await ctx.newPage();
      await p.goto(root+"?v=052&ukazka=zapadnuti");
      assert.equal(await p.inputValue("#num-B"),"159");
      await p.fill("#num-B","170");
      await p.locator("#num-B").blur();
      await p.evaluate(async()=>{opts.title="Offline test";await persistDraft()});
      const download=p.waitForEvent("download");
      await p.evaluate(()=>save());
      const file=await download;
      const bytes=fs.readFileSync(await file.path());
      await p.goto(root);
      await p.click("#localProjects summary");
      await p.click("#recent button");
      await p.waitForFunction(()=>partReady && manual.B===170);
      await p.reload();
      await p.setInputFiles("#openTech",{name:"offline.tech",mimeType:"application/zip",buffer:bytes});
      await p.waitForFunction(()=>partReady && manual.B===170);
      assert.ok(await p.evaluate(()=>forceCheck(calcRows()).status==="match" && report(2).includes("Výslednice")));
      await ctx.setOffline(false);
      for(release of ["interrupted","quota","corrupt","updated"]){
        const result=await p.evaluate(async()=>{
          const reg=await navigator.serviceWorker.ready;
          const state=new Promise(resolve=>reg.addEventListener("updatefound",()=>{
            const w=reg.installing;
            w.addEventListener("statechange",()=>{
              if(["installed","redundant"].includes(w.state))resolve(w.state);
            });
          },{once:true}));
          await reg.update();
          return Promise.race([state,new Promise(resolve=>setTimeout(()=>resolve("timeout"),8000))]);
        });
        assert.equal(result,release==="updated"?"installed":"redundant",release);
        assert.equal(await p.evaluate(()=>manual.B),170);
        console.log(mobile,release,result);
      }
      const original=await p.evaluate(async()=> (await caches.keys()).find(k=>!k.endsWith(":updated") && !k.endsWith(":corrupt") && !k.endsWith(":quota") && !k.endsWith(":interrupted")));
      assert.ok(original);
      await activateWaitingWorker();
      p=await ctx.newPage();
      await p.goto(root);
      await p.click("#localProjects summary");
      await p.click("#recent button");
      await p.waitForFunction(()=>partReady && manual.B===170);
      assert.deepEqual(await p.evaluate(()=>caches.keys().then(keys=>keys.sort())),[original,"technolog-shell:"+root+":updated"].sort());
      // Republish the previous worker with the original inventory.
      release="original";
      await ctx.setOffline(false);
      await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
      await p.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting);
      await activateWaitingWorker();
      p=await ctx.newPage();
      await p.goto(root);
      await p.click("#localProjects summary");
      await p.click("#recent button");
      await p.waitForFunction(()=>partReady && manual.B===170);
      assert.ok(await p.evaluate(async key=>(await caches.keys()).includes(key),original));
      console.log(mobile,"rollback OK");
      await ctx.close();
    }
  } finally {await browser.close()}
})().finally(()=>server.close()).catch(e=>{console.error(e);process.exitCode=1});
