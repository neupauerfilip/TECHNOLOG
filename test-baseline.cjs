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
  .listen(8462, "127.0.0.1");
const assert=require("node:assert/strict");
const fs = require("node:fs");
const close = (actual, expected) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-6,
    actual + " ≠ " + expected);

// §59. Délka a lokální střed hrany v mm, bez volání geometrie aplikace.
const inner = [[12*Math.PI,18,18],[10*Math.PI,44,44],[44+10*Math.PI,41,17]];
const outer = [[90,45,0],[25,90,12.5],[30,75,25],[35,60,42.5],
  [45,37.5,60],[15*Math.SQRT2,7.5,52.5],[45,0,22.5]];
function checkForce(actual, steady) {
  const edges = steady ? inner.concat(outer.map(([l,x,y])=>[l,x+93,y])) : inner;
  const length = edges.reduce((s,[l])=>s+l,0);
  close(actual.length,length);
  close(actual.Ft,length*1.2);
  close(actual.F,length*1.68);
  close(actual.x,1.5+edges.reduce((s,[l,x])=>s+l*x,0)/length);
  close(actual.y,3+edges.reduce((s,[l,,y])=>s+l*y,0)/length);
}


async function check(browser,width,height,v) {
  const file = __dirname + "/fixtures/v32-" + v + ".tech";
  const bytes = fs.readFileSync(file);
  const errors = [];
  let input = bytes.toString("base64"), previous;
  for (let pass=0; pass<2; pass++) {
    const page = await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});
    page.on("pageerror", e=>errors.push(e.message));
    page.on("dialog", d=>{errors.push(d.message()); return d.dismiss()});
    await page.goto("http://127.0.0.1:8462/index.html?ukazka=plan&moduly="+pass);
    const {saved,source,now,result,adapter} = await page.evaluate(async data=>{
      const file = new File([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],"ref.tech");
      const source = await unpack(file);
      await load(file);
      const now = JSON.parse(JSON.stringify(projectData()));
      const adapter = {enabled:!!technologModules};
      if (technologModules) {
        const snap = technologModules.read("cutting");
        adapter.ids=technologModules.ids;
        adapter.project=JSON.parse(JSON.stringify(snap.project));
        adapter.immutable=Object.isFrozen(snap) && Object.isFrozen(snap.project.opts.library[0])
          && !Reflect.set(snap.project.manual.parts[0],"x",-500);
        adapter.isolated=snap.project.manual!==manual && snap.project.G.outer[0]!==G.outer[0];
        try {technologModules.read("missing")} catch {adapter.unknown=true}
        adapter.same=JSON.stringify(projectData())===JSON.stringify(now);
      }
      const saved = btoa(String.fromCharCode(...archive()));
      const {shift,cuts,error} = sim(actions.length);
      const result = {
        shift,cuts,error,issues:planIssues(),stock:stock(manual),area:net(),
        first:resultant(activeLoads(0)),last:resultant(activeLoads()),
        comparison:forceCheck(calcRows()),
        stations:activeLoads().map(x=>x.station),
        waste:Array.from(new DOMParser().parseFromString(wasteView(),"text/html")
          .querySelectorAll("p"), p=>Number(p.textContent.split("·")[1].replace(/\s/g,"").replace(",","."))),
        invalid:[0,-1,null].map(t=>{
          const copy=structuredClone(now);
          copy.c.t=t;
          try { checkProject(copy); return false } catch { return true }
        })
      };
      manual.P=92;
      result.bridge=validPlan();
      result.blocked=projectData().calculations===null;
      return {saved,source,now,result,adapter};
    }, input);
    assert.deepEqual(adapter,pass ? {enabled:true,ids:["cutting"],project:now,
      immutable:true,isolated:true,unknown:true,same:true} : {enabled:false});
    await page.evaluate(()=>go(9));
    assert.equal(await page.locator("#moduleRead").count(),pass);
    if (pass) {
      await page.click("#moduleRead");
      assert.match(await page.locator("#moduleRead + output").innerText(),/Stříhání.*Přílohy 1/);
      assert.ok(await page.evaluate(()=>{
        const first=technologModules.read("cutting");
        const old=c.t;
        c.t+=1;
        const second=technologModules.read("cutting");
        c.t=old;
        return first.project.c.t===old && second.project.c.t===old+1;
      }));
    }
    if (!pass) {
      const library = await page.evaluate(async () => {
        const entries = fflate.unzipSync(archive());
        const snapshot = JSON.parse(fflate.strFromU8(entries["project.json"]));
        snapshot.opts.library = [undefined,"invalid","data:application/pdf;base64",
          "data:text/plain;charset=utf-8;base64"].map(prefix=>({...snapshot.opts.library[0],prefix}));
        entries["project.json"]=fflate.strToU8(JSON.stringify(snapshot));
        const legacy=await unpack(new Blob([fflate.zipSync(entries)]));
        opts.library=legacy.opts.library;
        const reloaded=await unpack(new Blob([archive()]));
        return reloaded.opts.library.map(d=>[d.prefix,d.data.split(",")[1]]);
      });
      const fallback="data:application/octet-stream;base64";
      assert.deepEqual(library.map(x=>x[0]),[fallback,fallback,"data:application/pdf;base64",
        "data:text/plain;charset=utf-8;base64"]);
      assert.ok(library.every(x=>x[1]===source.opts.library[0].data.split(",")[1]));
      const download=page.waitForEvent("download",{timeout:5000});
      await page.evaluate(()=>downloadDoc(2));
      assert.equal(fs.readFileSync(await (await download).path()).toString("base64"),library[2][1]);
    }
    await page.close();
    assert.deepEqual(errors,[]);
    // 0.58 keeps the old eject force but requires dp to verify the guide gap.
    if (source.opts.returns===undefined) {
      assert.equal(now.opts.returns,true);
      for(const row of source.calculations){
        if(row[0]==="Vyhazovací síla") row[0]="Vracení výstřižku";
        if(row[0]==="Mezera vodicích lišt")row.splice(1,2,"B + dp + vL",null);
      }
    }
    for (const k of ["G","manual","c","variants","actions","stops","calculations","stockMode"])
      assert.deepEqual(now[k],source[k],k);
    for(const k of ["source","materials","customCycle"])
      assert.deepEqual(now.opts[k],source.opts[k],k);
    const doc=now.opts.library[0];
    assert.equal(doc.name,"obrys.json");
    assert.equal(doc.original,true);
    assert.equal(doc.data,source.opts.library[0].data);
    assert.equal(Buffer.from(doc.data.split(",")[1],"base64").toString(),JSON.stringify(now.G));
    assert.equal(doc.prefix,"data:application/json;base64");
    assert.equal(doc.data.split(",")[0],doc.prefix);
    if (previous) assert.deepEqual(now,previous);
    previous=now;
    input=saved;
    const B=v===45?66:129, n=v===45?21:42, area=4237.5-86*Math.PI-220;
    assert.equal(now.manual.B,B);
    assert.equal(now.manual.P,93);
    assert.equal(v===45?now.manual.parts[0].locked:now.manual.autoB,true);
    assert.equal(now.actions[0][2],1.7);
    assert.deepEqual(result.issues,[]);
    assert.equal(result.error,"");
    assert.equal(result.shift,1953);
    assert.deepEqual(result.cuts,Array.from({length:22},(_,i)=>i));
    assert.deepEqual(result.stations,[0,0,0,1,1,1,1,1,1,1]);
    assert.deepEqual(result.invalid,[true,true,true]);
    assert.match(result.bridge.join(" "),/můstek/);
    assert.ok(result.blocked);
    assert.equal(result.stock.pieces,n);
    close(result.area,area);
    close(result.stock.eta,100*n*area/(B*2000));
    const waste=[0,n*area,n*(4237.5-area),1953*(B-6)-n*4237.5,6*1953,47*B,0];
    assert.deepEqual(result.waste,waste.map(x=>+x.toFixed(2)));
    checkForce(result.first,false);
    checkForce(result.last,true);
    assert.equal(result.comparison.status,"match");
    close(result.comparison.result.value,732.0502028287892);
  }
  assert.deepEqual(fs.readFileSync(file),bytes);
  console.log(width,height,v,"kontroly dokončeny");
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
  try {
    for(const [w,h] of [[1300,840],[390,840],[840,390]])
      for(const v of [45,46]) await check(browser,w,h,v);

  } finally { await browser.close() }
})().finally(()=>server.close()).catch(e=>{console.error(e);process.exitCode=1});
