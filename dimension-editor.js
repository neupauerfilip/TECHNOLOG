function sizeTarget(i){
 return `data-size="${i}" onclick="editTolerance(${i})"`;
}
function sizePairs(ids,dims,shapes){
 if(!ids.length)return "";
 const result=(s,punch)=>!s||s.ku<=s.delta?"—":`<b>${precise(punch?s.ku:s.ce)}</b> <small>${punch?"0 / −"+precise(s.delta):"+"+precise(s.delta)+" / 0"}</small>`;
 return `<div class="sizePairs"><span>Výkres</span><span>Střižník</span><span>Střižnice</span>
 ${ids.map(i=>{
   const d=dims[i],s=shapes[i];
   const name=d.notch?d.label:i<2?d.label:d.parent!=null?"Délka":d.label.startsWith("Otvor")?"Ø":"Šířka";
   return `<button type="button" ${sizeTarget(i)} title="Upravit toleranci výrobku">${name} ${precise(d.D)}
   <small>${d.code?esc(d.code):d.range?d.range.slice().reverse().map(v=>(v>0?"+":"")+precise(v)).join(" / "):"+ tolerance"}</small></button>
   <div>${result(s,true)}</div><div>${result(s,false)}</div>`;
 }).join("")}</div>`;
}
function dimensionWorkspace(){
 const controls=`<label>Kótovat<select id="dimSide" onchange="updateDimensions()"><option value="ku">Střižníky</option><option value="ce">Střižnice</option></select></label>`;
 const input=(key,title,start,min,max)=>`<label>${title}<input type="number" step="0.01" min="${min}" max="${max}" id="check-${key}"
   value="${Number(opts[key]??start)}" oninput="updateDimensions()"></label>`;
 return `<div class="dimSettings">${controls}
 ${input("kv","Součinitel vůle kv",.05,.05,.1)}
 ${input("wearShare","Podíl tolerance výrobku",.1,0,1)}
 ${input("toolShare","Podíl vůle pro δ",.1,0,1)}
 <output id="dimStatus">${dimensionStatus()}</output></div>
 <p>Klikni na otvor, hranu nebo kótu a nastav toleranci výrobku. Vše v mm.</p>
 <div id="dimCards">${punchSections(cuttingProfiles(),true)}</div>`;
}
function dimensionStatus(){
 const vs=c.t*opts.kv;
 return `Celková vůle <b>${precise(vs)} mm</b> · δ <b>${precise((opts.toolShare??.1)*vs)} mm</b>`;
}
function updateDimensions(){
 const data={};
 for(const key of ["kv","wearShare","toolShare"]){
   const el=$("check-"+key),v=el.valueAsNumber;
   if(!Number.isFinite(v)||v<+el.min||v>+el.max){
     $("dimStatus").textContent=el.parentNode.firstChild.textContent+" · zadej "+precise(+el.min)+" až "+precise(+el.max)+".";
     $("dimCards").hidden=true;
     return;
   }
   data[key]=v;
 }
 Object.assign(opts,data);
 $("dimStatus").innerHTML=dimensionStatus();
 $("dimCards").innerHTML=punchSections(cuttingProfiles(),true,$("dimSide").value==="ce");
 $("dimCards").hidden=false;
 queueDraft();
}
function edgeSize(index){
 const p=G.outer,a=p[index],b=p[(index+1)%p.length];
 return {...opts.edgeLimits?.[index],label:"Délka hrany "+(index+1),D:Math.hypot(a[0]-b[0],a[1]-b[1]),rule:"pitch"};
}
function edgeNotes(interactive){
 const rows=Object.keys(opts.edgeLimits||{}).map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<G.outer.length).map(i=>{
   const d=edgeSize(i);
   const name=d.label+" · "+precise(d.D)+" mm ("+d.range.slice().reverse().map(precise).join(" / ")+")";
   return interactive?`<button onclick="editTolerance(0,${i},true)">${name}</button>`:name;
 });
 return rows.length?"<p>Výrobek · "+rows.join(" · ")+"<br>Pro místní délky ověř polohu sousedních hran nástroje v CAD.</p>":"";
}
function editOutline(axis,index){
 const model=cuttingProfiles();
 const points=model.error?model.q.p:$("dimSide").value==="ce"?model.die:model.punch;
 const a=points[index],b=points[(index+1)%points.length];
 const mid={x:(a[0]+b[0])/2,y:(a[1]+b[1])/2};
 let nearest=Infinity,edge;
 edges(model.q.p).forEach(([u,v],j)=>{
   const cross=(b[0]-a[0])*(v[1]-u[1])-(b[1]-a[1])*(v[0]-u[0]);
   const distance=dist(mid,u,v);
   if(Math.abs(cross)<1e-5&&distance<nearest){nearest=distance;edge=j}
 });
 const notch=model.dims.find(d=>d.notch&&d.label==="Zářez · hrana "+(edge+1));
 editTolerance(notch?.i??axis,nearest<=Math.max(model.vs,Math.abs(model.shapes[axis].ce-model.dims[axis].D))+.001?edge:undefined);
}
function editTolerance(i,edge,local=false){
 const d=local?edgeSize(edge):sizeList()[i],dialog=document.createElement("dialog");
 const [lo,hi]=d.range??[0,0];
 dialog.className="partTolerance";
 dialog.innerHTML=`<form>
 <h3>${d.label} · ${precise(d.D)} mm</h3>
 ${edge==null?"":`<button type="button" onclick="this.closest('dialog').close();editTolerance(${i},${edge},${!local})">Upravit místo toho · ${local?sizeList()[i].label:edgeSize(edge).label}</button>`}
 <label>Tolerance výrobku<select id="tolMode">
 <option value="limits">Horní a dolní úchylka</option>
 <option value="symmetric">Souměrná ±</option>
 <option value="iso">Pole ISO 286</option>
 <option value="none">Bez tolerance</option></select></label>
 <label>Horní [mm]<input id="tolHigh" value="${precise(hi)}"></label>
 <label>Dolní [mm]<input id="tolLow" value="${precise(lo)}"></label>
 <label>± [mm]<input id="tolBoth" inputmode="decimal" value="${precise(Math.abs(hi))}"></label>
 <label>Pole ISO<input id="tolCode" placeholder="H12" value="${esc(d.code||"")}"></label>
 <output id="tolResult" aria-live="polite"></output>
 <div class="row"><button type="button" onclick="this.closest('dialog').close()">Zrušit</button>
 <button class="primary" type="submit">Použít</button></div></form>`;
 document.body.append(dialog);
 dialog.onclose=()=>dialog.remove();
 const mode=$("tolMode");
 mode.value=d.code?"iso":d.range&&hi!==-lo?"limits":"symmetric";
 function preview(){
   const type=mode.value;
   for(const [id,m] of Object.entries({tolHigh:"limits",tolLow:"limits",tolBoth:"symmetric",tolCode:"iso"}))
     $(id).parentNode.hidden=m!==type;
   const val=id=>{
     const text=$(id).value.replace(/\s/g,"").replace(",",".").replace("−","-");
     return text?Number(text):NaN;
   };
   const code=$("tolCode").value.trim();
   const range=type==="iso"?isoLimits(d.D,code):type==="limits"?[val("tolLow"),val("tolHigh")]:
     type==="symmetric"?[-val("tolBoth"),val("tolBoth")]:null;
   const s=type!=="none"&&(!range||!range.every(Number.isFinite))?null:
     toolDimension({...d,range},c.t,opts.kv,opts.wearShare,opts.toolShare);
   const valid=s&&(local||s.ku>s.delta);
   dialog.querySelector("[type=submit]").disabled=!valid;
   $("tolResult").textContent=valid?
     (range?"Úchylky "+precise(range[1])+" / "+precise(range[0])+" mm · ":"")+
     (local?"Kóta výrobku. Pro nástroj je nutná kontrola navazujících hran.":"Střižník "+precise(s.ku)+" mm · Střižnice "+precise(s.ce)+" mm"):
     type==="iso"?"Zadej H, h, JS nebo js se stupněm 6–14 do 500 mm.":"Zkontroluj úchylky a výsledný rozměr.";
   return valid?{...opts.dimensions?.[i],range,code:type==="iso"?code:undefined}:null;
 }
 dialog.oninput=preview;
 dialog.onsubmit=e=>{
   e.preventDefault();
   const value=preview();
   if(!value)return;
   if(local){
     opts.edgeLimits??={};
     if(value.range)opts.edgeLimits[edge]={range:value.range,code:value.code};
     else delete opts.edgeLimits[edge];
   }else{
     opts.dimensions={...opts.dimensions,[i]:value};
     if(opts.tolerances)delete opts.tolerances[i];
   }
   if(opts.customCycle)opts.review=true;
   dialog.close();
   updateDimensions();
 };
 preview();
 dialog.showModal();
 dialog.querySelector("label:not([hidden]) input")?.select();
}
