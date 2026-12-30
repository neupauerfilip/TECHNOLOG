const testDir = process.env.TECHNOLOG_TEST_DIR || require("node:os").tmpdir();
const { chromium } = require("playwright");
const server = require("http")
  .createServer((req, res) => {
    const path = req.url.split("?")[0].slice(1);
    if (!/^(vendor\/)?[\w.-]+$/.test(path) || !path.includes("."))
      return res.end();
    require("fs").readFile(__dirname + "/" + path, (err, data) =>
      res.end(data),
    );
  })
  .listen(8412, "127.0.0.1");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const p = await b.newPage();
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("dialog", (d) => {
    console.log(d.message());
    d.accept();
  });
  await p.goto("http://127.0.0.1:8412/index.html?ukazka=vedeni");
  const source=await p.locator("#dragStop").boundingBox();
  const target=await p.locator("#stopMap [data-target]").first().boundingBox();
  await p.mouse.move(source.x+12,source.y+12);
  await p.mouse.down();
  await p.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:10});
  await p.mouse.up();
  await p.waitForFunction(()=>stopDraft.chosen.length===1);
  await p.locator("#stopMap [data-target]").first().click();
  await p.locator("#stopMap [data-target]").first().click();
  await p.click("#acceptStops");
  await p.evaluate(()=>{
    if(stopDraft||!stops[2].indexPin||sim(actions.length).error)throw Error("guided stop cycle");
    opts.customCycle=false;c.emptyStations=1;opts.pinClearance=.4;resetCycle();
    if(!stops.some(d=>d.contact)||sim(actions.length).error)throw Error("hole stop");
  });
  await p.goto("http://127.0.0.1:8412/index.html?ukazka=otoceni");
  await p.click("#showTurn");
  await p.waitForFunction(()=>stripOverview && overviewFrame(stripOverview).angle > 60 && document.querySelector("#cycle"));
  await p.waitForFunction(()=>stripPass===2);
  await p.evaluate(()=>seekCycle(0));
  await p.click("#cyclePrev");
  await p.waitForSelector('#cycle[aria-label*="180°"]');
  await p.click("#cycleNext");
  await p.waitForSelector("#cycle [data-prior-row]");
  await p.evaluate(function verify43(){
  const check=(v,m)=>{if(!v)throw Error(m)};
  const original=G.outer;
  const length=c.L;
  try{
    stockMode="strip";opts.fitStock=true;c.L=2000;
    G.outer=original.map(([x,y])=>[x*(126-c.m)/90,y]);
    manual=plan("across",0);applyPlan();resetCycle();
    const d=stops[2], n=stock(current()).groups;
    check(layout().P===126&&n===15,"pitch");
    check(d.indexPin&&d.type==="spring"&&!collision(d),"spring");
    check(!indexContact(d,sim(6))&&indexContact(d,sim(8)),"existing wall");
    const final=sim(actions.length);
    check(!final.error&&final.cuts.length===n+1&&!final.up[d.id],"full strip");
    check(strokeProtocol(actions.length-1).includes("Doběh"),"runout");
    for(let i=8;i<actions.length;i+=4){
      check(sim(i).up[d.id]!==1&&sim(i+1).up[d.id]===1&&sim(i+3).up[d.id]===0,"pin motion");
    }
    actions.splice(10,1);
    check(sim(actions.length).error.includes("blokuje posuv"),"jam");
    resetCycle();
    stops[2].x+=.5;
    check(!!sim(actions.length).error,"lost edge");
  }finally{
    G.outer=original;c.L=length;manual=plan("across",0);applyPlan();resetCycle();
  }
});
  await p.evaluate(function verify41(){
  stockMode="strip";opts.fitStock=true;manual=plan('across',0);applyPlan();tab=2;restartStrip();
  const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
  const z=plan("double",0);
  assert(bridgeDimension(z).includes(`data-bridge="${nearestContours(z)}"`),"width");
  z.parts[1].y=z.parts[0].y;
  assert(bridgeDimension(z).includes("Dotyk"),"overlap");
  showSection=true;
  for(let i=0;i<=actions.length*10;i++){
    const svg=picture(i/10,true);
    assert(svg.includes("data-section")&&!/NaN|Infinity|undefined/.test(svg),"section at "+i)
  }
  assert(picture(1.6,true)!==picture(1,true),"stroke");
  showSection=false;
  const before=JSON.stringify([stops,actions]);
  const l=layout(),s=Math.min(450/((contourStation()+2)*l.P),150/l.B);
  const event={currentTarget:{createSVGPoint:()=>({matrixTransform(){return this}}),getScreenCTM:()=>({inverse(){}})},clientX:160+l.P*s,clientY:200-stops[0].y*s};
  placing="side";
  assert(stopCandidate(event,stops[0])?.id===1,"move");
  assert(typeof stopCandidate(event)==="string","occupied");
  event.clientX=10;
  assert(typeof stopCandidate(event,stops[0])==="string","off strip");
  assert(before===JSON.stringify([stops,actions]),"mutation");
  placing="";
});
  await p.evaluate(function verify42(){
  const check=(v,m)=>{if(!v)throw Error(m)};
  spatial=true;
  const start=picture(0,true);
  check(start.includes('data-spatial')&&!picture(0,false).includes("data-spatial"),"view");
  check(picture(1,true)!==start&&picture(1.6,true)!==picture(1,true),"motion");
  check(strokeProtocol(2).includes("Rozběh")&&strokeProtocol(10).includes("Ustálený")&&!strokeProtocol(1),"report");
  for(const angle of [-180,-90,0,45,90,180]){
    azimuth=angle;
    for(let i=0;i<=actions.length*2;i++){
      const svg=picture(i/2,true);
      check(!/NaN|undefined|Infinity/.test(svg)&&svg.includes("data-solid"),"projection");
    }
  }
  check(start!==picture(0,true),"rotation");
  stripPass=2;
  check(picture(0,true).includes('fill="black"'),"prior cuts");
  stripPass=1;
  const saved=stops[1].x;
  stops[1].x=stops[0].x;
  check(picture(0,true).includes("⚠"),"clash");
  stops[1].x=saved;
  spatial=false;azimuth=24;
});
  await p.click("#spatialView");
  await p.waitForSelector("#cycle[data-spatial] [data-solid]");
  await p.click("#spatialView");
  await p.click("#sectionView");
  await p.waitForSelector("#cycle [data-section]");
  await p.click("#sectionView");
  await p.evaluate(function steps(){
for(const mode of ["reverse","across"]){
  stockMode="strip";opts.fitStock=true;manual=plan(mode,0);applyPlan();tab=2;restartStrip();
  const n=actions.length;
  function check(v,msg){if(!v)throw Error(mode+" "+msg)}
  for(let i=1;i<=n;i++){stepCycle(1);check(cursor===i,"action")}
  for(const a of [0,90,180]){
    stepCycle(1);check(Math.abs(overviewFrame(stripOverview).angle-a)<.001,"turn "+a)
  }
  stepCycle(1);check(stripPass===2&&!cursor&&picture(0,true).includes("data-prior-row"),"second")
  for(let i=0;i<=n;i++)stepCycle(1);
  check(stripOverview.done&&picture(n,true).includes('data-row="2"'),"end")
  for(let i=0;i<=n;i++)stepCycle(-1);
  for(const a of [180,90,0]){
    stepCycle(-1);check(Math.abs(overviewFrame(stripOverview).angle-a)<.001,"back "+a)
  }
  stepCycle(-1);check(cursor===n&&!stripOverview&&stripPass===1,"first")
}
});
  await p.goto("http://127.0.0.1:8412/index.html");
  await p.evaluate(function verifyRows(){
 const check=(v,m)=>{if(!v)throw Error(m)}
 stockMode="strip"; opts.fitStock=true;opts.limit=1; c.L=2000;
 suggestPlans()
 check(variants.length===4 && acrossRows(variants[3]),"fourth strategy")
 manual=plan("double",0);applyPlan()
 const double=resultant(activeLoads())
 check(feedPattern().tools.length===2&&!!toolingIssue(),"two punches")
 rowMode(true)
 const f2=resultant(activeLoads())
 check(acrossRows(manual)&&!planIssues().length&&!toolingIssue(),"manual two rows")
 check(feedPattern().passes===2&&layout().n===1&&layout().rows===2&&layout().count===42,"42 positions")
 check(Math.abs(double.F-2*f2.F)<1e-6&&Math.abs(f2.F-732.050202829)<1e-6,"force")
 check(Math.abs(f2.x-104.157403043)<1e-6&&Math.abs(f2.y-27.599637794)<1e-6,"centre")
 check(!picture(0,false,1).includes("data-prior-row")&&picture(0,false,2).includes("data-prior-row"),"prior cuts")
 check(forcePlot().includes("2. řada"),"loads")
 check(strategyCard(variants[3],3,bestRow(),"").includes("Dvě řady · dva průchody"),"card")
 const saved=structuredClone(manual)
 rowMode(false)
 check(feedPattern().tools.length===2,"back to simultaneous")
 for(const a of [0,5,45,90,160]){
   manual=plan("across",a)
   check(!reverseRegistration(manual).error&&!validPlan().length,"turn "+a)
   const series=[0,1].map(n=>resultant(activeLoads(n)))
   manual=plan("single",a)
   for(let i=0;i<2;i++)check(JSON.stringify(series[i])===JSON.stringify(resultant(activeLoads(i))),"one set "+a)
 }
 manual=saved
 manual.parts[1].x+=.4
 check(!!reverseRegistration(manual).error,"bad phase")
 mirrorRow(manual,1)
 check(!reverseRegistration(manual).error,"restored phase")
 stockMode="coil";check(!!reverseRegistration(manual).error,"coil")
 stockMode="strip"; c.cutter=1;check(!!reverseRegistration(manual).error,"trim")
 c.cutter=0
});
  await p.reload();
  await p.evaluate(()=>{
    welcome=false;partReady=materialReady=true;stockMode="strip";opts.fitStock=true;
    manual=plan("across",0);applyPlan();go(2);
    actions.forEach(a=>a[2]=.1);opts.speed=4;playCycle();
  });
  await p.waitForFunction(()=>stripOverview?.pass===1&&overviewFrame(stripOverview).angle>5);
  await p.evaluate(()=>{
    playCycle();
    if(playing||!document.querySelector("#cycle [data-row='1']"))throw Error("pause during turn");
    playCycle();
  });
  await p.waitForFunction(()=>stripPass===2&&stripOverview?.done);
  await p.evaluate(()=>{
    if(document.querySelectorAll("#cycle [data-row]").length!==2)throw Error("both rows");
    restartStrip();
    if(stripPass!==1||cursor||stripOverview)throw Error("restart strip");
  });
  await p.reload();
  p.setDefaultTimeout(3500);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: testDir + "/intro033.png" });
  if (await p.evaluate(() => document.documentElement.scrollWidth > 390))
    throw Error("phone welcome");
  await p.setViewportSize({ width: 1280, height: 840 });
  await p.click("#start");
  if (await p.isEnabled("#forward")) throw Error("DXF gate");
  await p.setInputFiles("#dxf", "fixtures/nastrojar_test_01.dxf");
  await p.click("#forward");
  await p.selectOption("#metal", "example");
  await p.click("#forward");
  await p.getByText("Navrhnout nejlepší variantu").click();
  await p.waitForFunction(() => !document.querySelector("progress"));
  await p.locator(".choices button").first().click();
  await p.evaluate(() => {
    if (stock(manual).width !== manual.B || !manual.autoB) throw Error("width");
  });
  await p.getByText("＋ Nad díl", { exact: true }).click();
  if (
    !(await p.evaluate(
      () => manual.parts[1].y > manual.parts[0].y && !validPlan().length,
    ))
  )
    throw Error("upper blank");
  await p.getByText("Zpět o úpravu", { exact: true }).click();
  await p.click("#addBlank");
  await p.getByText("Vazba hran", { exact: true }).click();
  await p
    .locator("#nestCanvas")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  for (const path of ["0-0", "1-0"]) {
    const { x, y } = await p
      .locator('[data-edge="' + path + '"]')
      .evaluate((el) => {
        const pt = el
          .getPointAtLength(el.getTotalLength() / 2)
          .matrixTransform(el.getScreenCTM());
        return { x: pt.x, y: pt.y };
      });
    await p.mouse.click(x, y);
  }
  await p.getByText("⊥ Kolmo").click();
  await p.evaluate(() => {
    if (manual.parts[1].link?.kind !== "square") throw Error("edge click");
    const z = structuredClone(manual);
    z.parts[0].a = 35;
    solveLinks(z);
    if (z.parts[1].a !== 125) throw Error("angle constraint");
    z.parts[1].link.kind = "parallel";
    solveLinks(z);
    if (z.parts[1].a !== 35) throw Error("parallel");
    if (snapAngle(34, z, z.parts[1]) !== 35) throw Error("angle snap");
    delete z.parts[1].link;
    z.parts[1].y = -22;
    adjustEnvelope(z);
    if (z.parts[1].y !== c.b || z.parts[0].y <= c.b) throw Error("below");
  });
  await p.getByText("Zpět o úpravu", { exact: true }).click();
  await p.getByText("↷ 90°", { exact: true }).click();
  if (
    !(await p.evaluate(
      () =>
        manual.parts.length === 2 && manual.parts[0].a !== manual.parts[1].a,
    ))
  )
    throw Error("rotate");
  await p.getByText("Zpět o úpravu", { exact: true }).click();
  await p.screenshot({ path: testDir + "/plan036.png", fullPage: true });
  await p.getByText("Odebrat", { exact: true }).click();
  await p.click('[data-page="2"]');
  await p.click('[data-stop="2"] circle');
  if (!(await p.evaluate(() => sel === 2))) throw Error("select stop");
  await p.click("#cycleDetails summary");
  const cell = p
    .locator(".timing tbody tr")
    .first()
    .locator("td button")
    .nth(1);
  await cell.click();
  if (
    !(await p.evaluate(
      () =>
        sim(actions.length).error &&
        phases()[1].up.has(1) &&
        !phases()[2].up.has(1),
    ))
  )
    throw Error("timing collision");
  await cell.click();
  if (await p.evaluate(() => sim(actions.length).error))
    throw Error("correction");
  await p.screenshot({ path: testDir + "/stops036.png", fullPage: true });
  await p.click('[data-page="1"]');
  await p.click('[data-page="2"]');
  if (!(await p.evaluate(() => cursor > 0))) throw Error("lost cycle");
  await p.getByText("Na začátek", { exact: true }).click();
  await p.click('[data-page="1"]');
  await p.screenshot({ path: testDir + "/guide.png", fullPage: true });
  await p.click("#forward");
  await p.click("#forward");
  await p.click("#advancedStops summary");
  await p.click("#manualStops");
  await p.locator(".pick").first().click();
  const origin = await p.locator(".pick").first().boundingBox();
  await p.mouse.move(origin.x + 20, origin.y + 16);
  await p.mouse.down();
  const dest = await p.evaluate(() => {
    const l = layout(),
      s = Math.min(450 / ((contourStation() + 2) * l.P), 150 / l.B);
    const { x, y } = new DOMPoint(
      160 + s * l.P,
      200 - s * (l.B - 8),
    ).matrixTransform($("cycle").getScreenCTM());
    return { x, y, count: stops.length };
  });
  await p.mouse.move(dest.x, dest.y, { steps: 10 });
  await p.mouse.up();
  if ((await p.evaluate(() => stops.length)) !== dest.count + 1)
    throw Error("drag stop");
  await p.getByText("Smazat doraz").click();
  await p.click("#manualStops");
  if (await p.evaluate(() => stops.length)) throw Error("manual");
  await p.click("#proposeStops");
  await p.click("#verify");
  if (!(await p.innerText("#checked")).includes("✓")) throw Error("auto");
  await p.getByText("Na začátek", { exact: true }).click();
  await p
    .locator("#cycle")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  Object.assign(
    dest,
    await p.evaluate(() => {
      const l = layout(),
        s = Math.min(450 / ((contourStation() + 2) * l.P), 150 / l.B);
      const { x, y } = new DOMPoint(
        160 + s * l.P,
        200 - s * (l.B - 8),
      ).matrixTransform($("cycle").getScreenCTM());
      return { x, y };
    }),
  );
  const src = await p.locator('[data-stop="1"] circle').first().boundingBox();
  const preserved = await p.evaluate(() => JSON.stringify(actions));
  await p.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await p.mouse.down();
  await p.mouse.move(dest.x, dest.y, { steps: 10 });
  await p.mouse.up();
  await p.evaluate((a) => {
    if (
      Math.abs(stops[0].y - layout().B + 8) > 1 ||
      JSON.stringify(actions) !== a
    )
      throw Error("move stop");
    const wall = blankWalls(sim(actions.length)).find(
      (w) => Math.abs(w.a[1] - w.b[1]) > 10,
    );
    if (
      !wall ||
      !onWall({ x: wall.a[0] + 2, y: (wall.a[1] + wall.b[1]) / 2, r: 2 }, wall)
    )
      throw Error("wall");
  }, preserved);
  await p.screenshot({ path: testDir + "/stops035.png", fullPage: true });
  await p.click('[data-page="1"]');
  await p.selectOption("#cutter", "1");
  await p.evaluate(() => {
    const old = layout().P;
    setBite(old + 5);
    if (
      stops[0].type !== "fixed" ||
      layout().P !== old + 5 ||
      sim(actions.length).error ||
      trimEdges()[0].length !== old + 5
    )
      throw Error("bite");
    setTrim(0, c.trim);
    if (stops[0].type !== "side") throw Error("no cutter");
  });
  await p.click('[data-page="2"]');
  await p.click("#forward");
  await p.click("#forward");
  await p.click("#forward");
  await p.evaluate(() => {
    window.print = () => {};
    printReport(1);
    if (!$("report").querySelector("svg")) throw Error("report");
  });
  await p.reload();
  await p.evaluate(() => {
    welcome = false;
    partReady = true;
    materialReady = true;
    manual = plan("single", 0);
    applyPlan();
    changeStations(2, 1, 1);
    opts.pinClearance = 0.4;
    opts.pinTolerance = 0.1;
    opts.tolerances[2] = 0.2;
    go(2);
    seekCycle(5);
  });
  await p.click("#advancedStops summary");
  await p.click("#partsMenu summary");
  await p.locator(".pick").nth(1).click();
  const pinPoint = await p.evaluate(() => {
    const svg = $("cycle");
    svg.scrollIntoView({ block: "center" });
    const l = layout(),
      s = Math.min(450 / ((contourStation() + 2) * l.P), 150 / l.B);
    const hole = existingHoles(sim(cursor))[0];
    const { x, y } = new DOMPoint(
      160 + s * hole.x,
      200 - s * hole.y,
    ).matrixTransform(svg.getScreenCTM());
    return { x, y };
  });
  await p.mouse.click(pinPoint.x, pinPoint.y);
  await p.evaluate(async () => {
    const d = stops.find((t) => t.id === sel);
    if (d.type !== "spring" || !contactValid(d, sim(cursor)))
      throw Error("pin click");
    actions[0][2] = 1.75;
    d.length = 22;
    const saved = archive();
    const previous = JSON.stringify([actions, stops, manual]);
    resetCycle();
    await load(new File([saved], "doraz.tech"));
    if (previous !== JSON.stringify([actions, stops, manual]))
      throw Error("reload pin, actions and layout");
  });
  await p.reload();
  await p.evaluate(() => {
    welcome = false;
    partReady = true;
    materialReady = true;
    const fail = (m) => {
      throw Error(m);
    };
    buildArray(2, 2);
    if (manual.parts.length !== 4 || feedPattern().tools.length !== 2)
      fail("array");
    saveLayout();
    manualStart();
    restoreLayout(0);
    if (manual.parts.length !== 4) fail("restore layout");
    manualStart();
    const z = plan("reverse", 0);
    const r = reverseRegistration(z);
    if (
      r.error ||
      !passFrame(z, r, r.groups + 1).includes("rotate(180)") ||
      !passFrame(z, r, 2 * r.groups + 1).includes("2. průchod")
    )
      fail("reverse replay");
    if (
      !clash(
        { type: "side", x: 12, y: 4, r: 2 },
        { type: "side", x: 13, y: 14, r: 2 },
      )
    )
      fail("body collision");
    if (!springSection(1).includes("pružinovým")) fail("section");
    if (!strategyCard(z, 2, 0, "").includes("průchody 2")) fail("card");
    const base = { a: 0, x: 0, y: 0 },
      t = { a: 0, x: 100, y: 0 };
    const moved = { ...t };
    axisLink(moved, t, base, "coax", 0, 0, 0);
    if (moved.x !== 0) fail("axis");
    Object.assign(moved, t);
    axisLink(moved, t, base, "tangent", 0, 0, 0);
    if (moved.x !== 12) fail("tangent");
    let blocked = false;
    try {
      axisLink(moved, base, base, "bridge", 0, 0, 3);
    } catch {
      blocked = true;
    }
    if (!blocked) fail("bridge");
    changeStations(2);
    shiftStation(0, 1);
    if (stationOf(0) !== 1) fail("station");
    shiftStation(1, -1);
    changeStations(1);
    go(2);
    editHardware(1, "length", 25);
    const saved = JSON.stringify(stops);
    downstream();
    if (!opts.review || saved !== JSON.stringify(stops)) fail("preserve");
    resetCycle();
    actions[0][2] = 2;
    if (advanceCycle(0, 1) !== 0.5) fail("duration");
    actions.forEach((a) => (a[2] = 0.1));
    opts.speed = 4;
    playCycle();
  });
  await p.waitForFunction(() => !playing && cursor === actions.length);
  await p.evaluate(() => {
    stops[1].x = stops[0].x;
    playCycle();
  });
  await p.waitForFunction(() => !playing && sim(cursor).error);
  await p.reload();
  await p.setViewportSize({ width: 390, height: 844 });
  const touch = await p.context().newCDPSession(p);
  await touch.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 1,
  });
  await p.click("#start");
  await p.getByText("Zkusit ukázku").click();
  await p.click("#forward");
  await p.selectOption("#metal", "example");
  await p.click('[data-page="1"]');
  await p.click("#addBlank");
  const point = await p.evaluate(() => {
    const svg = $("nestCanvas");
    svg.scrollIntoView({ block: "center" });
    const t = manual.parts[1],
      q = box(t);
    for (let i = 1; i < 9; i++)
      for (let j = 1; j < 9; j++) {
        const pt = new DOMPoint(
          t.x + (q.w * i) / 10,
          manual.B - t.y - (q.h * j) / 10,
        ).matrixTransform(svg.getScreenCTM());
        if (document.elementFromPoint(pt.x, pt.y)?.closest('[data-part="1"]'))
          return { x: pt.x, y: pt.y, B: manual.B };
      }
    throw Error("touch target");
  });
  for (const [type, dy] of [
    ["touchStart", 0],
    ["touchMove", 15],
    ["touchMove", 30],
    ["touchEnd", 0],
  ])
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: point.x, y: point.y + dy }],
    });
  await p.waitForFunction((old) => manual.B > old, point.B);
  await p.screenshot({ path: testDir + "/touch035.png", fullPage: true });
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await p.setViewportSize({ width: 1280, height: 840 });
  await p.reload();
  p.setDefaultTimeout(30000);
  await p.click("#mode");
  await p.evaluate(() => {
    go(2);
    seekCycle(3);
    playCycle();
  });
  await p.waitForFunction(() => cursor > 3.01);
  await p.evaluate(() => {
    playCycle();
    if (playing || cursor < 3) throw Error("pause");
    seekCycle(0);
    go(0);
  });
  await p.evaluate(() => {
    const check = (v, m) => {
      if (!v) throw Error(m);
    };
    go(1);
    selectPlan(0);
    const p = layout().P,
      force = calcRows()[2][2];
    go(7);
    opts.source = "Zkušební vstup";
    opts.shear = 333;
    rememberMaterial();
    opts.shear = 111;
    useMaterial(0);
    check(shearStress() === 333, "material");
    opts.kerf = 5;
    opts.sheetTrim = 4;
    check(
      stock(manual).strips === Math.floor((c.W - 8 + 5) / (manual.B + 5)),
      "kerf",
    );
    opts.kerf = 0;
    opts.sheetTrim = 0;
    opts.shear = null;
    go(8);
    go(9);
    go(1);
    check(!validPlan(interlock(0, 180, 0.25)).length, "interlock");
    edit(duplicate);
    check(
      Math.abs(layout().P - p) < 1e-6 &&
        geom().length === 1 &&
        Math.abs(force - calcRows()[2][2]) < 1e-6,
      "translation step",
    );
    const flipped = plan("reverse", 35);
    opts.startWaste = 4;
    opts.endWaste = 7;
    const registration = reverseRegistration(flipped);
    check(
      !registration.error && registration.second >= 7 - 1e-5,
      "finite strip registration",
    );
    flipped.parts[1].x += 0.2;
    check(!!reverseRegistration(flipped).error, "misregistered second pass");
    opts.startWaste = opts.endWaste = 0;
    const linkedPlan = structuredClone(manual);
    const [base, child] = linkedPlan.parts;
    for (const kind of [
      "parallel",
      "square",
      "angle",
      "distance",
      "x",
      "y",
      "edge",
    ]) {
      base.a += 10;
      base.x++;
      child.link = { kind, parent: 0, from: 0, to: 0, value: 15 };
      solveLinks(linkedPlan);
      const point = (p) => partAt(p.a, p.x, p.y).p[0];
      const x = point(base),
        y = point(child);
      if (kind === "distance")
        check(Math.abs(gap(x, y) - 15) < 1e-5, "distance");
      else if (kind === "edge") check(child.y === 15, "edge");
      else if (kind === "x" || kind === "y")
        check(
          Math.abs(x[+(kind === "y")] - y[+(kind === "y")]) < 1e-6,
          "alignment",
        );
      else
        check(
          Math.abs(
            child.a - base.a - { parallel: 0, square: 90, angle: 15 }[kind],
          ) < 1e-6,
          "angle",
        );
    }
    child.link.kind = "parallel";
    base.link = { ...child.link, parent: 1 };
    let cycle = false;
    try {
      solveLinks(linkedPlan);
    } catch {
      cycle = true;
    }
    check(cycle, "cyclic links");
    edit(
      (z, t) => (t.link = { kind: "y", parent: 0, from: 0, to: 0, value: 0 }),
    );
    chosenPart = 0;
    changeNumber("y", "9");
    check(manual.parts[1].y === 9, "persistent constraint");
    restore(past, future);
    restore(past, future);
    const view = $("nestCanvas").viewBox.baseVal,
      w = view.width;
    zoomPlan(0.8);
    check(view.width < w, "zoom");
    selectPlan(1);
    check(
      toolingIssue() && !calcTable().includes("Výslednice"),
      "two punches require approval",
    );
    opts.limit = 2;
    check(!toolingIssue() && geom().length === 2, "two punches allowed");
    opts.limit = 1;
    selectPlan(0);
    go(6);
    changeStations(2);
    changeStations(2, 1, 1);
    check(
      stops.length === 4 &&
        contourStation() === 2 &&
        !sim(actions.length).error,
      "station startup",
    );

    const plotBefore = forcePlot();
    const before = calcRows()[9][2];
    opts.pinClearance = 0.4;
    opts.pinTolerance = 0.1;
    opts.tolerances[2] = 0.2;
    const v = sim(5),
      h = existingHoles(v).find((t) => t.index === 0);
    const pin = fittedPin("spring", h);
    const later = {
      id: 99,
      type: "spring",
      x: geom()[0].h[0].x,
      y: geom()[0].h[0].y,
      r: 1,
    };
    check(
      verifyPlacement(later).startsWith("Krok 2"),
      "replay catches earlier collision",
    );
    for (const axis of [
      [11, 0],
      [0, 11],
      [7, 7],
    ]) {
      const slot = { x: 22, y: 15, r: 5, index: 2, axis };
      const q = fittedPin("spring", slot);
      check(
        Math.abs(dist(q, ...spine(slot)) + q.r - slot.r) < 1e-6,
        "full slot pin contact",
      );
    }
    check(
      Math.abs(pin.x - h.x + 0.35) < 1e-6 &&
        contactValid(pin, v) &&
        !contactValid(pin, sim(1)),
      "contact timing and offset",
    );
    check(fittedPin("pilot", h).x === h.x, "centred pilot");
    let rejected = false;
    try {
      fittedPin("spring", h, 2 * h.r);
    } catch {
      rejected = true;
    }
    check(rejected, "pin fit");
    stops.push({ ...pin, id: 5 });
    actions.splice(3, 3, ["feed"], ["out", 5], ["cut"]);
    check(
      !sim(6).error && sim(9).error,
      "spring registration and blocked feed",
    );
    changeStations(2, 1, 0);
    check(plotBefore !== forcePlot(), "station graph update");
    check(before > calcRows()[9][2], "hole offset in resultant");
    changeStations(1);
    const untrimmed = calcRows();
    setTrim(1, 3);
    check(
      stops[0].type === "fixed" && !sim(actions.length).error,
      "fixed registration",
    );
    check(
      Math.abs(calcRows()[1][2] - untrimmed[1][2] - layout().P - 3) < 1e-6,
      "trim length",
    );
    check(calcRows()[10][2] > untrimmed[10][2], "trim centre");
    actions.unshift(["feed"]);
    check(!!sim(1).error, "uncut edge");
    setTrim(2, 3);
    check(
      Math.abs(calcRows()[1][2] - untrimmed[1][2] - 2 * (layout().P + 3)) <
        1e-6,
      "double trim",
    );
    setTrim(0, 3);
    go(0);
  });
  await p.evaluate(() => {
    updateMeasure();
    if (!$("measurement").textContent.includes("vzdálenost"))
      throw Error("Measurement");
  });
  await p.evaluate(() => go(1));
  await p.evaluate(async () => {
    const score0 = score(variants[1]);
    await refineRows();
    if (score(variants[1]) < score0 || validPlan(variants[1]).length)
      throw Error("refinement");
  });
  await p.screenshot({ path: testDir + "/editor032.png", fullPage: true });
  await p.evaluate(() => go(0));
  await p.evaluate(() => {
    for (let i of [1, 2, 4, 5, 0]) go(i);
  });
  await p
    .locator('input[accept*="dxf"]')
    .setInputFiles(
      __dirname +
        "/node_modules/occt-import-js/test/testfiles/cube-units/cube-mm.step",
    );
  await p.getByLabel("Plocha CAD").selectOption("1");
  await p.getByText("Použít plochu").click();
  await p.waitForFunction(() => G.name === "cube-mm.step" && net() === 1000000);
  console.log(await p.evaluate(() => [G.name, net(), validPlan()]));
  const assert = require("node:assert/strict");
  const input = p.locator('input[accept*="dxf"]');
  await input.setInputFiles(
    __dirname +
      "/node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.igs",
  );
  await p.getByText("Použít plochu").click();
  await p.waitForFunction(
    () => G.name === "Cube 10x10.igs" && Math.abs(net() - 100) < 0.001,
  );
  console.log(await p.evaluate(() => G.name));
  await input.setInputFiles(__dirname + "/fixtures/nastrojar_test_01.dxf");
  await p.waitForFunction(() => G.name === "nastrojar_test_01.dxf", null, {
    timeout: 3500,
  });
  await p.evaluate(async () => {
    if(c.k!==1.3)throw Error("Výchozí součinitel DXF");
    // Preserve the published school reference case at k=1.4.
    c.k=1.4;
    go(9);
    const i = opts.library.findIndex((x) => x.original);
    updateSource(i, "document", "TEST-59");
    updateSource(i, "verified", true);
    $("findSource").value = "test-59";
    $("verifiedOnly").checked = true;
    filterSources();
    if (document.querySelectorAll("[data-source]:not([hidden])").length !== 1)
      throw Error("library filter");
    const o = await unpack(new Blob([archive()]));
    if (
      o.version !== 32 ||
      o.opts.library[i].meta.document !== "TEST-59" ||
      o.G.holes[2].axis.length !== 2
    )
      throw Error("slot and library archive");
    go(0);
  });
  const reference = await p.evaluate(() => {
    manual = plan("single", 0);
    applyPlan();
    const rows = calcRows();
    return [
      area(G.outer),
      net(),
      len(G.outer),
      G.holes.reduce((n, h) => n + holeLength(h), 0),
      rows[1][2],
      rows[2][2] / c.k,
      rows[2][2],
    ];
  });
  console.log("DXF 59", reference);
  await p.evaluate(() => {
    const near = (a, b) => {
      if (Math.abs(a - b) > 1e-6 || !Number.isFinite(a))
        throw Error(a + " != " + b);
    };
    const a = resultant(activeLoads(0)),
      b = resultant(activeLoads());
    near(a.F, 242.812021057);
    near(a.x, 37.15282894);
    near(a.y, 26.129683897);
    near(b.F, 732.050202829);
    near(b.x, 104.157403043);
    near(b.y, 27.599637794);
    go(4);
  });
  await p.locator("#forceStroke").selectOption("0");
  assert.match(await p.locator("#resultant").innerText(), /242,81/);
  await p.locator("#forceStroke").selectOption("1");
  assert.match(await p.locator("#resultant").innerText(), /732,05/);
  await p.locator("#content").screenshot({ path: testDir + "/forces032.png" });
  const bytes = await p.evaluate(() => {
    opts.source = "Zadání TECHNOLOG · bod 59";
    opts.title = "Kontrolní výstřižek 01";
    opts.library = opts.library.filter((t) => t.original);
    opts.materials = [];
    delete opts.stripAtFive;
    return Array.from(archive());
  });
  require("fs").writeFileSync(testDir + "/Referencni-032.tech", Buffer.from(bytes));
  await p.evaluate(async (bytes) => {
    await load(new File([new Uint8Array(bytes)], "kontrola.tech"));
    if (
      opts.library.length !== 1 ||
      opts.library[0].meta.document !== "TEST-59" ||
      span(G.holes[2]) !== 22
    )
      throw Error("project 32");
    const table = document.createElement("div");
    table.innerHTML = strength28();
    const cells = table.querySelectorAll("td");
    if (
      cells.length !== 8 ||
      cells[1].textContent !== f(560) ||
      cells[5].textContent !== f(672) ||
      cells[6].textContent !==
        f((Math.PI ** 3 * 210000 * 10000) / 64 / 400 / 2 / 1000) ||
      Math.abs(calcRows()[12][2] - 0.075) > 1e-8
    )
      throw Error("strength and clearance");
  }, bytes);
  await p.evaluate(() => {
    const check = (v, m) => {
      if (!v) throw Error(m);
    };
    const F = calcRows()[2][2];
    check(calcRows()[6][2] === null, "work needs h");
    opts.workTravel = 2;
    check(Math.abs(calcRows()[6][2] - 1.2 * F) < 1e-8, "work units");
    c.t = 5;
    check(calcRows()[3][2] === null, "5mm");
    opts.stripAtFive = 0.12;
    check(calcRows()[3][2] === calcRows()[2][2] * 0.12, "strip coefficient");
    c.t = 3;
    delete opts.workTravel;
    const copy = readDXF(geometryDXF());
    check(copy.holes.length === 3 && span(copy.holes[2]) === 22, "DXF export");
    const xml = new DOMParser().parseFromString(geometrySVG(), "image/svg+xml");
    check(
      xml.documentElement.getAttribute("width") === "92mm" &&
        xml.querySelectorAll("rect").length === 1,
      "SVG scale",
    );
    check(csvData().includes("732,05"), "CSV");
    opts.formula = "check";
    check(!csvData() && !report(2).includes("Výslednice"), "student exports");
    opts.formula = "auto";
    go(5);
    toggleStep(1, false);
    check(
      !report(1).includes("<h4>1.") &&
        !report(1).includes("Výslednice") &&
        report(2).includes("Výslednice") &&
        !report(2).includes("<h4>"),
      "split PDF",
    );
    toggleStep(1, true);
    $("report").innerHTML = report(1);
  });
  await p.pdf({
    path: testDir + "/01_Technologicky_navrh.pdf",
    preferCSSPageSize: true,
  });
  await p.evaluate(() => {
    $("report").innerHTML = report(2);
  });
  await p.pdf({
    path: testDir + "/02_Vypoctovy_protokol.pdf",
    preferCSSPageSize: true,
  });
  await p.evaluate(() => go(0));
  [4237.5, 3747.323, 291.213, 144.531, 435.744, 522.893, 732.05].forEach(
    (value, i) => assert(Math.abs(reference[i] - value) < 0.00051),
  );
  const dxf =
    "0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n70\n1\n10\n0\n20\n0\n10\n60\n20\n0\n10\n60\n20\n40\n10\n0\n20\n40\n0\nCIRCLE\n10\n10\n20\n10\n40\n4\n0\nENDSEC\n0\nEOF";
  await input.setInputFiles({
    name: "test.dxf",
    mimeType: "text/plain",
    buffer: Buffer.from(dxf),
  });
  await p.waitForFunction(() => G.name === "test.dxf");
  assert.equal(await p.evaluate(() => G.holes.length), 1);
  await p.evaluate(() => go(1));
  const click = (label) =>
    p.getByText(label, { exact: true }).first().click({ timeout: 1800 });
  await click(
    "Jedna řada · " + (await p.evaluate(() => f(score(variants[0])))) + " %",
  );
  await click("+ Kopie");
  assert.equal(await p.evaluate(() => manual.parts.length), 2);
  await click("↶ Zpět");
  assert.equal(await p.evaluate(() => manual.parts.length), 1);
  await click("↷ Znovu");
  await click("Zamknout");
  assert(await p.locator("#num-x").isDisabled());
  await click("Odemknout");
  await p.locator("#autoB").check();
  await p.locator("#autoP").check();
  await p.getByLabel("Posunout díl 1").check();
  await p.getByLabel("Posunout díl 2").check();
  const prior = await p.evaluate(() => ({
    ys: manual.parts.map((t) => t.y),
    B: manual.B,
    eta: score(manual),
  }));
  const box1 = await p.locator('[data-part="0"] polygon').first().boundingBox();
  await p.mouse.move(box1.x + box1.width / 2, box1.y + box1.height / 2);
  await p.mouse.down();
  await p.mouse.move(box1.x + box1.width / 2, box1.y + box1.height / 2 - 28);
  await p.mouse.up();
  assert(
    await p.evaluate(
      ({ ys, B, eta }) =>
        manual.parts.every((t, i) => t.y > ys[i]) &&
        manual.B > B &&
        score(manual) < eta &&
        Math.abs(nearestContours(manual) - c.m) < 1e-6,
      prior,
    ),
  );
  await click("Zrušit výběr");
  await click("↶ Zpět");
  await click("↶ Zpět");
  await click("↶ Zpět");
  await p.evaluate(() => {
    chosenPart = 1;
    manual.autoP = true;
    fullNest = true;
    render();
    const points = () =>
      Array.from(document.querySelectorAll('[data-part="1"] polygon'), (el) =>
        el.getAttribute("points"),
      );
    const old = points(),
      first = calcRows()[9][2];
    opts.limit = 2;
    changeNumber("x", String(manual.parts[chosenPart].x + 1));
    if (
      validPlan().length ||
      old.length < 2 ||
      points().some((v, i) => v === old[i]) ||
      Math.abs(calcRows()[9][2] - first) < 1e-5
    )
      throw Error("repeated group propagation");
    restore(past, future);
    manual.autoP = false;
    fullNest = false;
    opts.limit = 1;
    render();
  });
  const handle = await p.locator("[data-rotate]").boundingBox();
  const originalAngle = await p.evaluate(() => manual.parts[chosenPart].a);
  await p.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await p.mouse.down();
  await p.mouse.move(handle.x + 60, handle.y + 28);
  await p.mouse.up();
  assert.notEqual(
    await p.evaluate(() => manual.parts[chosenPart].a),
    originalAngle,
  );
  await click("↶ Zpět");
  assert.equal(
    await p.evaluate(() => manual.parts[chosenPart].a),
    originalAngle,
  );
  const rect = await p.locator('[data-part="1"]').first().boundingBox();
  await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width / 2 - 50, rect.y + rect.height / 2);
  await p.mouse.up();
  assert(await p.evaluate(() => validPlan().length > 0));
  await click("↶ Zpět");
  assert.equal(await p.evaluate(() => validPlan().length), 0);
  await p.evaluate(async () => {
    opts.title = "Zkouška";
    await persistDraft();
    if (!lastSaved.startsWith("Místní kopie")) throw Error(lastSaved);
  });
  const wait = p.waitForEvent("download");
  await click("Uložit projekt");
  const path = await (await wait).path();
  await click("Odebrat");
  await p.evaluate(() => go(0));
  await p.locator('input[accept*="tech"]').setInputFiles(path);
  await p.waitForFunction(() => manual.parts.length === 2);
  assert.equal(
    await p.evaluate(() =>
      atob(opts.library.find((t) => t.original).data.split(",")[1]),
    ),
    dxf,
  );
  assert.equal(await p.evaluate(() => opts.title), "Zkouška");
  await p.evaluate(() => go(1));
  await p.setViewportSize({ width: 390, height: 844 });
  console.log(
    await p.evaluate(() => [
      document.body.scrollWidth,
      $("content").scrollWidth,
      $("content").clientWidth,
    ]),
  );
  await p.setViewportSize({ width: 1280, height: 960 });
  await p.evaluate(() => {
    const verify = (ok, msg) => {
      if (!ok) throw Error(msg);
    };
    const arc = readDXF(
      "0\nSECTION\n2\nENTITIES\n0\nARC\n10\n0\n20\n0\n40\n10\n50\n0\n51\n180\n0\nLINE\n10\n10\n20\n0\n11\n-10\n21\n0\n0\nENDSEC",
    );
    verify(Math.abs(area(arc.outer) - 50 * Math.PI) < 0.1, "arc area");
    manual.parts[0].locked = true;
    const saved = JSON.stringify(manual.parts[0]);
    manual.parts[1].x = 0;
    compact();
    verify(
      saved === JSON.stringify(manual.parts[0]) && !validPlan().length,
      "lock",
    );
    const z = manual;
    stockMode = "strip";
    opts.stripWidth = 2 * z.B;
    c.L = z.P * 3;
    opts.startWaste = 1;
    opts.endWaste = 1;
    verify(
      stock(z).pieces === 4 &&
        Math.abs(score(z) - (400 * net()) / (c.L * opts.stripWidth)) < 1e-6,
      "strip width and waste",
    );
    stockMode = "sheet";
    c.W = z.B * 2;
    verify(stock(z).pieces === 8, "sheet");
    opts.turn = true;
    verify(stock(z).width === c.L, "orientation");
    opts.turn = false;
    resetCycle();
    actions.push(["feed", 1], ["cut", 1]);
    removeStop();
    verify(
      actions.at(-1)[0] === "cut" && actions.at(-2)[0] === "feed",
      "stop removal",
    );
    resetCycle();
    verify(
      !sim(actions.length).error,
      "standard sequence " + sim(actions.length).error,
    );
    actions.splice(1, 1);
    verify(!!sim(actions.length).error, "missing punch");
    resetCycle();
    c.emptyStations = 1;
    verify(
      contourStation() === 2 && picture(0).includes("Volná"),
      "empty station",
    );
    c.emptyStations = 0;
    go(4);
    verify($("content").innerText.includes("Výslednice"), "force plot");
    opts.formula = "check";
    render();
    $("answer0").value = String(net());
    $("unit0").value = "mm²";
    submitAnswer(0);
    verify(
      answerStatus(0, calcRows()[0]) === "Správně" &&
        !report().includes("Výslednice"),
      "practice",
    );
    opts.formula = "auto";
    G.holes = [];
    verify(
      contourStation() === 0 && !picture(0).includes("Děrování"),
      "no holes",
    );
    c.material = "";
    verify(
      planIssues().length && !calcTable().includes("Výslednice"),
      "missing material",
    );
    c.material = "test";
    go(5);
    verify(report().includes("Výslednice"), "report");
  });
  await p.evaluate(() => {
    $("report").innerHTML = report();
  });
  const pdf = await p.pdf({
    path: testDir + "/technolog032.pdf",
    preferCSSPageSize: true,
  });
  assert(pdf.length > 10000);
  await p.evaluate(async () => {
    go(0);
    opts.title = "Obnova projektu";
    await persistDraft();
    showRecent();
  });
  await p
    .locator("#recent button")
    .filter({ hasText: "Obnova projektu" })
    .first()
    .waitFor({ timeout: 3000 });
  await p.evaluate(() => {
    opts.title = "Jiný projekt";
  });
  await p
    .locator("#recent button")
    .filter({ hasText: "Obnova projektu" })
    .first()
    .click();
  await p.waitForFunction(() => opts.title === "Obnova projektu");
  await p.evaluate(async () => {
    const old = projectData();
    old.version = 30;
    old.opts.title = "Starší projekt";
    await load(new File([JSON.stringify(old)], "stary.tech"));
    if (opts.title !== "Starší projekt") throw Error("migration");
    newProject();
    if (c.material || opts.title || opts.library.length)
      throw Error("new project");
    go(1);
    angleStep = 0.1;
    const before = JSON.stringify(variants);
    const pending = refineRows();
    $("searchStatus").dataset.cancel = "1";
    await pending;
    if (JSON.stringify(variants) !== before) throw Error("cancel");
  });
  console.log("PASS");
  await b.close();
  server.close();
})().catch((e) => {
  console.log(e);
  process.exit(1);
});
