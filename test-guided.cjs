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
  .listen(8422, "127.0.0.1");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium"});
 try{
 for(const [width,height] of [[1300,840],[390,840],[840,390]]){
 const mobile=width<1000;
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
 p.setDefaultTimeout(4000);
 p.on("pageerror",e=>{throw e});
 p.on("dialog",d=>d.accept());
 const click=selector=>mobile?p.tap(selector):p.click(selector);
 await p.goto("http://127.0.0.1:8422/index.html?ukazka=plan");
 const screen=async name=>p.screenshot({path:testDir + "/"+name+width+".png"});
 await screen("plan");
 for(const [button,mode,tools] of [["rows2","double",2],["passes2","across",1],["rows1","reverse",1],["passes1","single",1]]){
 await click("#"+button);
 assert.deepEqual(await p.evaluate(()=>[acrossRows(manual)?"across":manual.mode,feedPattern().tools.length,planIssues()]),[mode,tools,[]]);
 const initial=await p.evaluate(()=>manual.B);
 await p.fill("#num-B",String(initial+6.37));
 await p.locator("#num-B").blur();
 assert.deepEqual(await p.evaluate(()=>[manual.B,manual.autoB,planIssues()]),[initial+6.37,false,[]]);
 await click("#autoB");
 assert.equal(await p.evaluate(()=>manual.B),initial);
 await p.evaluate(()=>changeNumber("b","4.25"));
 assert.ok(await p.evaluate(()=>manual.B)>initial);
 await p.evaluate(()=>changeNumber("b","3"));
 assert.equal(await p.evaluate(()=>manual.B),initial);
 }
 await click("#addBlank");
 assert.equal(await p.locator("#repeatPreview polygon").count(),6);
 await click("button:text-is('Odebrat')");
 await click("#rows2");await click("#passes2");
 // 189 mm, okraj 18 mm. Výběžky přesahují do druhé řady o 27 mm.
 assert.deepEqual(await p.evaluate(()=>{
   const z=plan("across",90);
   z.B=189;z.parts[0].y=18;mirrorRow(z,0);
   const ok=[validPlan(z),reverseRegistration(z).error||"",stock(z).pieces];
   z.B=188.99;mirrorRow(z,0);
   return [...ok,!!reverseRegistration(z).error,validPlan(z).length>0];
 }),[[],"",22,true,true]);
 await click("button:text-is('↷ 90°')");
 assert.deepEqual(await p.evaluate(()=>[Math.round(manual.B),Math.round(manual.P),planIssues()]),[159,63,[]]);
 await p.fill("#num-B","200.25");
 await p.locator("#num-B").blur();
 assert.deepEqual(await p.evaluate(()=>[manual.B,manual.autoB]),[200.25,false]);
 await p.evaluate(()=>{manual.B=200;manual.parts[0].y=24;mirrorRow(manual,0);applyPlan();render()});
 assert.ok(await p.evaluate(()=>!!reverseRegistration(manual).error));
 await click("#fitRows");
 assert.deepEqual(await p.evaluate(()=>[Math.round(manual.B),manual.autoB,planIssues()]),[159,true,[]]);
 const handle=p.locator("[data-width] rect");
 await handle.scrollIntoViewIfNeeded();
 const b=await handle.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 if(mobile){
   const session=await p.context().newCDPSession(p);
   for(const [type,dy] of [["touchStart",0],["touchMove",27],["touchEnd",27]]){
     await session.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y:y+dy}]});
   }
 }else{
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+27,{steps:5});await p.mouse.up();
 }
 assert.ok(await p.evaluate(()=>manual.B>160&&!manual.autoB&&!planIssues().length));
 await click("button:text-is('Zpět o úpravu')");
 assert.ok(await p.evaluate(()=>Math.round(manual.B)===159&&manual.autoB));
 await click("button:text-is('Znovu')");
 assert.ok(await p.evaluate(()=>manual.B>160&&!manual.autoB));
 await click("#autoB");
 assert.ok(await p.evaluate(()=>Math.round(manual.B)===159&&manual.autoB));
 await click('[data-page="2"]');
 await screen("cycle");
 await click("#guidedStops");
 await screen("wizard");
 for(let i=0;i<3;i++)await click("#stopMap [data-target='0']");
 await click("#acceptStops");
 assert.deepEqual(await p.evaluate(()=>[stops.map(d=>d.type),sim(actions.length).error]),[["side","side","spring"],""]);
 assert.ok(await p.evaluate(async()=>{
    const expected=JSON.stringify([manual,actions,stops]);
    const file=new File([archive()],"width.tech");
    await newProject();
    await load(file);
    return expected===JSON.stringify([manual,actions,stops]);
 }));
 if(process.argv[2]){
   const bytes=require("fs").readFileSync(process.argv[2]).toString("base64");
   assert.ok(await p.evaluate(async encoded=>{
     const file=new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],"old.tech");
     const old=await unpack(file);
     await load(file);
     const data=await unpack(new File([archive()],"again.tech"));
     return ["G","manual","actions","stops"].every(k=>JSON.stringify(data[k])===JSON.stringify(old[k])) &&
       data.opts.library[0].data===old.opts.library[0].data;
   },bytes));
 }
 await p.goto("http://127.0.0.1:8422/index.html?ukazka=zapadnuti");
 assert.equal(await p.inputValue("#num-B"),"159");
 assert.deepEqual(await p.evaluate(()=>[
   c.L,stock(manual).pieces,Math.round(nearestContours(manual)*100),
   Math.round(measuredBorder(manual)*100),feedPattern().tools.length,
   +reverseRegistration(manual).second.toFixed(6),planIssues(),sim(actions.length).error,
 ]),[2000,62,300,300,1,47,[],""]);
 await screen("interlock");
 await click('[data-page="4"]');
 await click("[data-force-check] summary");
 const checkText=await p.locator("[data-force-check]").innerText();
 assert.match(checkText,/shodují/);
 assert.match(checkText,/732,0502/);
 assert.match(checkText,/τ je odhad/);
 assert.equal(await p.locator("[data-force-check]").count(),1);
 assert.ok(await p.evaluate(()=>{
   const before=JSON.stringify(projectData());
   const rows=calcRows();
   rows[11][2]+=1;
   const warning=forceCheckView(rows);
   return warning.includes('role="alert"') && warning.includes("tloušťku") &&
     before===JSON.stringify(projectData()) && report(2).includes("data-force-check") &&
     !report(1).includes("data-force-check");
 }));
 if(!mobile){
   await p.evaluate(()=>{go(5);$("report").innerHTML=report(2)});
   await p.pdf({path:testDir + "/technolog-050-force.pdf",format:"A4"});
 }
 await p.evaluate(()=>go(4));
 await click('[data-page="5"]');
 const summary=await p.evaluate(()=>{
   const before=JSON.stringify([actions,stops,cursor,stripPass]);
   const root=document.createElement("div");
   root.innerHTML=report(1);
   const titles=[...root.querySelectorAll(".figure h4")].map(h=>h.textContent);
   return [titles,root.querySelectorAll("[data-prior-row]").length>0,
     before===JSON.stringify([actions,stops,cursor,stripPass]),actions.length>100];
 });
 assert.deepEqual(summary,[["Krok 2 · Rozběh · D1","Krok 6 · První hotový kus · D2",
   "Krok 10 · Druhý hotový kus · D3","Po otočení pásu o 180° · začátek 2. průchodu"],true,true,true]);
 if(!mobile){
   await p.evaluate(()=>{ $("report").innerHTML=report(1) });
   await p.pdf({path:testDir + "/technolog-048.pdf",format:"A4"});
 }
 await click("button:text-is('Vybrat obsah')");
 await click("summary:text-is('Kroky cyklu pro tisk')");
 await click("input[onchange^='toggleStep(1,']");
 assert.equal(await p.evaluate(()=>cycleFrames().size),4);
 await click("button:text-is('Pouze důležité kroky')");
 assert.equal(await p.evaluate(()=>cycleFrames().size),3);
 assert.deepEqual(await p.evaluate(()=>{
   manual=plan("single",0);applyPlan();resetCycle();
   const single=cycleReport();
   c.cutter=1;manual=plan("single",0);applyPlan();resetCycle();
   const fixed=[...cycleFrames().values()];
   actions.push(["cut"]);
   return [single.includes("data-turn"),fixed,cycleReport().includes("Opakovaný zdvih")];
 }),[false,["Rozběh · D1","První hotový kus · D1"],true]);
 assert.ok(await p.evaluate(()=>{
   opts.shear=333;
   opts.revision="B";
   opts.source="<test>";
   opts.limit=2;
   for (const cutter of [0,1,2]) for(const mode of ["single","double"]){
     c.cutter=cutter;
     manual=plan(mode,45);
     const record=forceCheck(calcRows());
     if(record.status!=="match" || record.estimated || record.revision!=="B" ||
       !forceCheckView(calcRows()).includes("&lt;test&gt;")) return false;
   }
   opts.formula="check";
   return !calcTable().includes("data-force-check") && !report(2).includes("data-force-check");
 }));
 await p.close();console.log(width,height,"OK");
 }
 }finally{server.close();await browser.close()}
})()
