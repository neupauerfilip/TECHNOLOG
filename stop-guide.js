let stopDraft=null;
function beginStops(){
  cancelAnimationFrame(playing);playing=0;stripOverview=null;placing="";
  stopDraft={chosen:[],clearance:opts.pinClearance,targets:[]};
  render();
}
function withDraft(fn){
  const saved=[stops,actions,stripPass,spatial,showSection,opts.customCycle];
  try{
    stops=stopDraft.chosen.slice();actions=[];stripPass=1;spatial=showSection=false;opts.customCycle=true;
    const info=stock(current()),count=info.continuous?4:info.groups;
    for(const d of stops){
      if(d.indexPin)actions.push(...repeatIndex(d.id,count));
      else{
        const feed=actions.length>0;
        if(feed&&d.type!=="side")actions.push(["feed"]);
        actions.push(["out",d.id]);
        if(feed&&d.type==="side")actions.push(["feed"]);
        actions.push(["cut"],["in",d.id]);
      }
    }
    const done=stops.length>=contourStation()+1+Number(count>1);
    if(!done&&actions.length)actions.push(["feed"]);
    return fn(done);
  }finally{[stops,actions,stripPass,spatial,showSection,opts.customCycle]=saved}
}
function guideTargets(v){
  const id=stops.length+1,{P,B}=layout();
  if(stops.length>contourStation())return indexOptions(id);
  const items=[];
  for(const h of existingHoles(v)){
    if(!(stopDraft.clearance>0))break;
    try{
      const pin={id,...fittedPin("spring",h,undefined,stopDraft.clearance,opts.pinTolerance??0)};
      if(!collision(pin)&&!stops.some(o=>clash(pin,o)))items.push(pin);
    }catch{continue}
  }
  for(const y of [B-Math.min(2,c.b/2||1),B*.65,B*.32]){
    const d={id,type:"side",x:P+v.shift,y,r:Math.min(2,P/4)};
    if(!collision(d)&&!stops.some(o=>clash(d,o)))items.push(d);
  }
  return items;
}
function chooseTarget(i){
  const d=stopDraft?.targets[i];
  if(!d)return;
  stopDraft.chosen.push(d);
  render();
}
function commitStops(){
  const data=withDraft(done=>done&&!sim(actions.length).error&&{stops,actions});
  if(!data)return;
  if((stops.length||actions.length)&&!confirm("Nahradit dosavadní dorazy a časování tímto návrhem?"))return;
  stops=data.stops;actions=data.actions;sel=stops.at(-1).id;
  if(stopDraft.clearance>0)opts.pinClearance=stopDraft.clearance;
  stopDraft=null;opts.review=false;stripPass=1;cursor=0;flagCycle();render();
}
function dragTarget(e){
  const node=e.currentTarget,svg=$("stopMap");
  node.setPointerCapture(e.pointerId);
  let nearest=-1;
  function move(ev){
    const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const ghost=$("movingStop");
    const targets=Array.from(svg.querySelectorAll("[data-target]"));
    let best=32;nearest=-1;
    targets.forEach((g,i)=>{
      const dist=Math.hypot(p.x-Number(g.dataset.x),p.y-Number(g.dataset.y));
      if(dist<best){best=dist;nearest=i}
    });
    const target=targets[nearest];
    ghost.setAttribute("transform",`translate(${target?.dataset.x??p.x} ${target?.dataset.y??p.y})`);
    ghost.setAttribute("fill",target?"#069565":"#2762b0");
    $("placeHelp").textContent=target?"Pusť doraz na značce "+(nearest+1):"Táhni na zelené číslo nebo na něj klepni.";
  }
  node.onpointermove=move;
  node.onpointercancel=()=>render();
  node.onpointerup=ev=>{move(ev);if(nearest>=0)chooseTarget(nearest);else render()};
}
function simpleStops(){
  return withDraft(done=>{
    const v=sim(actions.length),n=stops.length,l=layout();
    const scale=Math.min(450/((contourStation()+2)*l.P),150/l.B);
    const error=v.error==="Cyklus neobsahuje dokončený střih obrysu"&&!done?"":v.error;
    const targets=stopDraft.targets=done||error?[]:guideTargets(v);
    const repeat=n>contourStation();
    const dots=targets.map((d,i)=>{
      const x=160+d.x*scale,y=200-d.y*scale;
      return `<g data-target="${i}" data-x="${x}" data-y="${y}" transform="translate(${x} ${y})" style="cursor:pointer" onclick="chooseTarget(${i})"><circle r="13" fill="#00835f" stroke="white" stroke-width="2"/><text text-anchor="middle" y="5" font-size="15" fill="white">${i+1}</text></g>`;
    }).join("");
    const focus=targets.length&&innerWidth<600&&Math.max(...targets.map(t=>Math.abs(t.x-targets[0].x)*scale))<135?Math.min(330,Math.max(0,scale*targets[0].x)):null;
    const svg=picture(done?actions.length-1:actions.length,false).replace("0 0 650 260",focus==null?"0 0 650 260":focus+" 0 320 260").replace('x="15" y="245"', 'x="'+((focus??0)+15)+'" y="245"').replace("<svg ", '<svg id="stopMap" ').replace("</svg>",dots+'<circle id="movingStop" r="9" transform="translate(-30 -30)" pointer-events="none"/></svg>');
    const help=done?"Zkontroluj návrh a ulož ho.":repeat?"Klepni do výřezu. Tady se čep vysune po každém posunu.":n?"Pás se posunul. Klepni na další zelené místo.":"Klepni na zelené číslo na předním okraji pásu.";
    return `<section style="max-width:980px;margin:auto"><div class="row"><strong>${done?"Hotovo":"Doraz D"+(n+1)} · ${help}</strong><button onclick="stopDraft=null;render()">Zrušit</button></div>
      ${targets.length?`<div class="row"><button id="dragStop" class="primary" style="touch-action:none;cursor:grab;min-height:48px" onpointerdown="dragTarget(event)" onclick="if(!event.detail)chooseTarget(0)">✥ Přetáhni D${n+1}</button><span id="placeHelp" role="status">Nebo zvol místo tlačítkem dole.</span></div>`:""}
      ${svg}
      ${error?`<p class="bad">${esc(error)}</p>`:done?`<button id="acceptStops" class="primary" onclick="commitStops()">Použít dorazy a časování</button>`:targets.length?`
      <div class="row">${targets.map((d,i)=>`<button onclick="chooseTarget(${i})" class="${i===0?"primary":""}">${i+1} · ${d.indexPin?"Spodní do výřezu":d.contact?"Spodní do otvoru "+(d.contact.index+1):"Boční na čelo"}${i===0?" ✓ doporučeno":""}</button>`).join("")}</div>`:"<p>Žádné vhodné místo. Vrať se o krok nebo zkus ostřihovač v nástřihu.</p>"}
      ${!done&&!repeat&&existingHoles(v).length?`<details><summary>Chci použít vyražený otvor</summary><label>Pro čep do otvoru zadej průměrovou vůli [mm] <input type="number" min="0" step="any" value="${esc(stopDraft.clearance??"")}" onchange="stopDraft.clearance=+this.value;render()"></label><small>Čep nabídnu jen tam, kde se vejde a nezasáhne střižník.</small></details>`:""}
      <div class="row"><button ${n?"":"disabled"} onclick="stopDraft.chosen.pop();render()">↶ O krok zpět</button>${stops.map(d=>`<span>D${d.id} · ${d.indexPin?"výřez":d.contact?"otvor":"čelo"}</span>`).join("")}</div>
      <small>Po umístění doplním časování. ${stockMode==="coil"?"Ukázka čtyř poloh.":stock(current()).groups>60?"Krokování prvních 60 poloh.":""} Vedení a uvolnění čepu ověř v CAD.</small></section>`;
  });
}