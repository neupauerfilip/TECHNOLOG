// At the first pitch after blanking, the void has moved one station
// downstream. Only its trailing wall can arrest a strip moving towards +X.
function indexEdges(poly){
  const area=poly.reduce((sum,[x,y],i)=>{
    const q=poly[(i+1)%poly.length];
    return sum+x*q[1]-y*q[0];
  },0);
  const walls=[];
  for(const [a,b] of edges(poly)){
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(!l)continue;
    const nx=-dy*Math.sign(area)/l,ny=dx*Math.sign(area)/l;
    if(nx>=.7)walls.push({a,b,poly,nx,ny,l});
  }
  return walls.sort((u,v)=>v.nx-u.nx||v.l-u.l);
}
function indexContact(d,v){
  const P=layout().P,station=contourStation();
  // Check that this exact opening was cut on the preceding stroke.
  const shift=Math.round(v.shift/P);
  if(shift<=station||!v.cuts.includes(shift-1))return false;
  const offset=v.shift-(shift-1-station)*P;
  return geom().some(g=>indexEdges(g.p.map(([x,y])=>[x+offset,y])).some(w=>onWall(d,w)));
}
function planIndexStop(){
  const {P,B}=layout(), station=contourStation(), id=station+2;
  const stockInfo=stock(current());
  const count=stockInfo.continuous?4:stockInfo.groups;
  // Retain the start stops only through the first completed blank.
  stops.pop();
  actions.splice(-4);
  if(count<=1){
    actions.push(["in",id-1]);
    return;
  }
  const d=indexOptions(id)[0];
  actions.push(["in",id-1]);
  if(!d)return;
  stops.push(d);
  actions.push(...repeatIndex(d.id,count));
  sel=id;
}
function repeatIndex(id,count){
  const list=[];
  for(let i=1;i<Math.min(count,60);i++){
    const duration=i<=2?1:.2;
    list.push(["feed",null,duration],["out",id,duration],["cut",null,duration],["in",id,duration]);
  }
  return list;
}
function indexOptions(id){
  const {P,B}=layout(),station=contourStation(),options=[];
  const walls=geom().flatMap(g=>indexEdges(g.p.map(([x,y])=>[x+(station+1)*P,y])));
  for(const r of [Math.min(2,P/4),Math.min(1,P/8)]){
    for(const w of walls){
      for(const u of [.5,.3,.7]){
        const d={id,type:"spring",wall:true,indexPin:true,r,
          x:w.a[0]+u*(w.b[0]-w.a[0])+r*w.nx,
          y:w.a[1]+u*(w.b[1]-w.a[1])+r*w.ny};
        if(d.y<=r||d.y+r>=B||!onWall(d,w)||collision(d)||stops.some(o=>clash(d,o)))continue;
        if(options.every(o=>Math.hypot(o.x-d.x,o.y-d.y)>Math.max(3*r,B/8)))options.push(d);
        if(options.length===3)return options;
      }
    }
    if(options.length)break;
  }
  return options;
}
function indexNote(){
  if(c.cutter||opts.customCycle)return "";
  const d=stops.find(t=>t.indexPin);
  const s=stock(current());
  if(!s.continuous&&s.groups<=1)return "";
  if(!d)return `<p class="bad">Jen rozběh. Pro spodní čep se nenašla vhodná hrana výřezu. Navrhni vlastní ustavení nebo použij ostřihovač.</p>`;
  const limit=s.continuous?"Ukázka čtyř poloh svitku.":s.groups>60?"Prvních 60 poloh, zbytek jen geometricky.":"";
  return `<p><b>D${d.id} · spodní pružinový doraz</b> Po posuvu se opře o hranu předchozího výřezu. Před dalším posuvem se zasune. ${limit}<br><small>Ø ${f(2*d.r)} mm je návrh podle obrysu. Ověř vůli, náběh a uvolnění čepu. U šikmé hrany ověř také boční sílu ve vedení pásu.</small></p>`;
}
function fitStartPins(){
  if(!(opts.pinClearance>0))return;
    // Search for a spring pin in a previously punched opening before falling back to the leading edge.
    for (let i = 1; i < stops.length; i++) {
      if(stops[i].indexPin)continue;
      const at = actions.findIndex(
        (a) => a[0] === "out" && a[1] === stops[i].id,
      );
      const state = sim(at);
      state.shift += layout().P;
      for (const h of existingHoles(state)) {
        let pin;
        try {
          pin = {
            id: stops[i].id,
            ...fittedPin(
              "spring",
              h,
              undefined,
              opts.pinClearance,
              opts.pinTolerance ?? 0,
            ),
          };
        } catch {
          continue;
        }
        if (
          collision(pin) ||
          stops.some(
            (d, j) =>
              j !== i && Math.hypot(pin.x - d.x, pin.y - d.y) < pin.r + d.r,
          )
        )
          continue;
        const old = stops[i];
        stops[i] = pin;
        [actions[at], actions[at + 1]] = [actions[at + 1], actions[at]];
        if (!sim(actions.length).error) break;
        stops[i] = old;
        [actions[at], actions[at + 1]] = [actions[at + 1], actions[at]];
      }
    }
}
