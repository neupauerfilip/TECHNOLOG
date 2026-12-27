let spatial=false, azimuth=24, elevation=36;
function cameraControls(){
  return `<button id="spatialView" aria-pressed="${spatial}" class="${spatial?"primary":""}" onclick="spatial=!spatial;showSection=false;placing='';render()">${spatial?"Zpět do půdorysu":"3D pohled"}</button>${spatial?`<label>Otočení <input type="range" min="-180" max="180" value="${azimuth}" oninput="azimuth=+this.value;redrawSpatial()"></label><label>Sklon <input type="range" min="12" max="80" value="${elevation}" oninput="elevation=+this.value;redrawSpatial()"></label>`:""}`;
}
function redrawSpatial(){
  if(!stripOverview&&spatial&&!placing)$("cycle").outerHTML=picture(cursor,true);
}
function spatialCycle(n,v,prior){
  const {P,B}=layout(),last=contourStation(),parts=geom();
  const a=azimuth*Math.PI/180,b=elevation*Math.PI/180;
  const co=Math.cos(a),si=Math.sin(a),s=Math.sin(b),cose=Math.cos(b);
  const unit=Math.max(B,P),H=unit*.32,T=Math.max(.001,+c.t||1);
  const left=-P,right=(last+2)*P,front=Math.min(right,P+v.shift);
  const mid=(left+right)/2;
  const width=right-left,height=B+unit*.55;
  const scale=Math.min(570/(width*Math.abs(co)+height*Math.abs(si)),285/((width*Math.abs(si)+height*Math.abs(co))*s+(2*H+T)*cose));
  const project=([x,y],z)=>[325+scale*((x-mid)*co-(y-B*.5)*si),186-scale*(((x-mid)*si+(y-B*.5)*co)*s+(z-H*.55)*cose)];
  const points=(p,z)=>p.map(q=>project(q,z).map(x=>x.toFixed(2)).join(",")).join(" ");
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const shift=(p,x)=>p.map(([u,y])=>[x+u,y]);
  function pin(h,x=0){
    const [u,w]=spine(h),t=Math.atan2(w[1]-u[1],w[0]-u[0]);
    return Array.from({length:26},(_,j)=>{
      const center=j<13?w:u,r=t-Math.PI/2+(j%13)*Math.PI/12+(j<13?0:Math.PI);
      return [x+center[0]+h.r*Math.cos(r),center[1]+h.r*Math.sin(r)];
    });
  }
  const poly=(p,z,fill)=>`<polygon points="${points(p,z)}" fill="${fill}"/>`;
  const solids=[],labels=[];
  function solid(p,z,h,color,tag){
    const box=bounds(p);
    let faces="";
    const sign=p.reduce((sum,[x,y],i)=>{const q=p[(i+1)%p.length];return sum+x*q[1]-y*q[0]},0);
    for(const [u,w] of edges(p)){
      const dx=w[0]-u[0],dy=w[1]-u[1];
      if((dx*co-dy*si)*sign<=0)continue;
      faces+=`<polygon points="${points([u,w],z)} ${points([w,u],z+h)}" fill="${color}"/><polygon points="${points([u,w],z)} ${points([w,u],z+h)}" fill="#102c48" opacity="${Math.abs(dx*co-dy*si)/(Math.hypot(dx,dy)||1)*.25+.12}"/>`;
    }
    solids.push({depth:(box.x+box.w/2)*si+(box.y+box.h/2)*co,html:`<g data-solid="${tag}" stroke="#243e59" stroke-width=".35">${faces}${poly(p,z+h,color)}</g>`});
  }
  let cuts="";
  const cutter=(i,x)=>rect(x,i?0:B-c.trim,P,c.trim);
  const info=stock(current());
  const tail=info.continuous?left:Math.max(left,P+v.shift-info.length+2*info.trim);
  for(let j=Math.max(0,Math.floor((v.shift-right)/P));j<=(v.shift-left)/P&&(info.continuous||j<info.groups);j++){
    const x=v.shift-j*P;
    if(prior&&j<stock(current()).groups)cuts+=poly(shift(prior.p,x),T,"black");
    for(const g of parts){
      if(v.cuts.includes(j+last))cuts+=poly(shift(g.p,x),T,"black");
      else g.h.forEach((h,i)=>{if(v.cuts.includes(j+stationOf(i)))cuts+=poly(pin(h,x),T,"black")});
    }
    if(v.cuts.includes(j))for(let i=0;i<c.cutter;i++)cuts+=poly(cutter(i,x),T,"black");
  }
  const i=Math.ceil(n)-1,t=n-i;
  const down=actions[i]?.[0]==="cut"&&!v.error?Math.min(t/.6,(1-t)/.4):0;
  const z=T+H*(1-down)-down*T;
  for(const g of parts){
    solid(shift(g.p,last*P),z,H,"#42b9a2","obrys");
    g.h.forEach((h,i)=>solid(pin(h,stationOf(i)*P),z,H,"#629be0","otvor"));
  }
  for(let k=0;k<c.cutter;k++)solid(cutter(k,0),z,H,"#d7825b","ostřih");
  for(const d of stops){
    const up=d.type==="fixed"?1:v.up[d.id]||0;
    const conflict=v.error&&(collision(d)||stops.some(o=>o!==d&&clash(d,o)));
    const color=conflict?"#e84848":"#ffbb51";
    let y=d.y;
    if(d.type==="side"){
      y+=(d.stroke??B-d.y)*(1-up);
      solid(rect(d.x,y,2*d.r,d.length||B-d.y+unit*.12),0,T+H*.23,color,"boční");
    }else if(d.type==="fixed")solid(rect(d.x,d.y-d.r,2*d.r,2*d.r),0,T+H*.23,color,"pevný");
    else if(up>0)solid(pin(d),0,up*(T+H*.25),color,"čep");
    const [tx,ty]=project([d.x,y],T+H*.25);
    labels.push(`<text x="${tx}" y="${ty-5}" text-anchor="middle" fill="${conflict?"#bb1c27":"#824400"}" stroke="white" stroke-width="3" paint-order="stroke">${conflict?"⚠ ":""}D${d.id}</text>`);
  }
  return `<svg id="cycle" data-spatial="" viewBox="0 0 650 380" role="img" aria-label="Prostorové schéma pracovního cyklu">
    <defs><mask id="stripCuts" maskUnits="userSpaceOnUse" x="0" y="0" width="650" height="380"><rect width="650" height="380" fill="white"/>${cuts}</mask></defs>
    ${poly(rect(left,0,right-left,B),0,"#405871")}
    <g mask="url(#stripCuts)" stroke="#819bb1">${poly(rect(tail,0,Math.max(0,front-tail),B),T,"#c1d5e3")}</g>
    ${solids.sort((a,b)=>b.depth-a.depth).map(o=>o.html).join("")}${labels.join("")}
    <text x="15" y="20" font-size="13" fill="#244465">${cycleCaption()}Posuv ${f(v.shift)} mm · schéma bez konstrukčních rozměrů</text>
    <g font-size="13" font-weight="600"><text x="18" y="368" fill="#265fa1">● Děrování</text><text x="132" y="368" fill="#007461">● Obrys</text><text x="230" y="368" fill="#965511">● Dorazy a hledáčky</text>${c.cutter?'<text x="405" y="368" fill="#a54313">● Ostřih</text>':""}</g></svg>`;
}