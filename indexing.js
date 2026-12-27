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
    if(nx>=.85)walls.push({a,b,poly,nx,ny,l});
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
  const walls=geom().flatMap(g=>indexEdges(g.p.map(([x,y])=>[x+(station+1)*P,y])));
  for(const r of [Math.min(2,P/4),Math.min(1,P/8)]){
    for(const w of walls){
      for(const u of [.5,.3,.7]){
        const d={id,type:"spring",wall:true,indexPin:true,r,
          x:w.a[0]+u*(w.b[0]-w.a[0])+r*w.nx,
          y:w.a[1]+u*(w.b[1]-w.a[1])+r*w.ny};
        if(d.y<=r||d.y+r>=B||!onWall(d,w)||collision(d)||stops.some(o=>clash(d,o)))continue;
        stops.push(d);
        actions.push(["in",id-1]);
        // Keep the editable timeline bounded for very long coils.
        const limit=Math.min(count,60);
        for(let i=1;i<limit;i++){
          const duration=i<=2?1:.2;
          actions.push(["feed",null,duration],["out",id,duration],["cut",null,duration],["in",id,duration]);
        }
        sel=id;
        return;
      }
    }
  }
  actions.push(["in",id-1]);
}
function indexNote(){
  if(c.cutter||opts.customCycle)return "";
  const d=stops.find(t=>t.indexPin);
  const s=stock(current());
  if(!s.continuous&&s.groups<=1)return "";
  if(!d)return `<p class="bad">Jen rozběh. Pro spodní čep se nenašla vhodná hrana výřezu. Navrhni vlastní ustavení nebo použij ostřihovač.</p>`;
  const limit=s.continuous?"Ukázka čtyř poloh svitku.":s.groups>60?"Prvních 60 poloh, zbytek jen geometricky.":"";
  return `<p><b>D${d.id} · spodní pružinový doraz</b> Po posuvu se opře o hranu předchozího výřezu. Před dalším posuvem se zasune. ${limit}<br><small>Ø ${f(2*d.r)} mm je návrh podle obrysu. Ověř vůli, náběh, uvolnění čepu a vedení pásu.</small></p>`;
}