function pressCheck({F,strip,eject,springs,press,returns,x,y,axisX,axisY,limit}){
 const total=[F,strip,springs,...(returns?[eject]:[])].every(Number.isFinite)?
   F*(1+strip+(returns?eject:0))+springs:null;
 const offset=[x,y,axisX,axisY].every(Number.isFinite)?Math.hypot(x-axisX,y-axisY):null;
 const compare=(value,max)=>value==null||!Number.isFinite(max)?"nezkontrolováno":value>max+1e-8?"překročeno":"OK";
 return {total,offset,load:compare(total,press),axis:compare(offset,limit)};
}
function checkInput(key,label,initial=null,min=0){
 const value=opts[key]??initial;
 return `<label>${label}<input type="number" step="any" id="check-${key}" ${min==null?"":"min="+min}
 value="${Number.isFinite(value)?value:""}" onchange="if(this.value&&this.validity.valid)opts.${key}=+this.value;else if("${key}"==="kv")opts.kv=.05;else delete opts.${key};render();queueDraft()"></label>`;
}
function strengthData(){return opts.strength||{E:210000,L:20,n:2,allow:800}}
function strengthInputs(){
 const data=strengthData();
 const labels={E:"E [MPa]",L:"Účinná délka [mm]",n:"Bezpečnost",allow:"Dovolený tlak [MPa]"};
 return `<p>Výchozí hodnoty slouží k výuce. Ověř je podle konstrukce a materiálu nástroje.</p>
 <div class="fields">${Object.keys(labels).map(k=>`<label>${labels[k]}<input type="number" step="any" min="0.01" value="${Number(data[k])}"
 onchange="if(+this.value>0&&this.validity.valid){opts.strength={...strengthData(),${k}:+this.value};opts.strengthVerified=false;queueDraft()}render()"></label>`).join("")}</div>
 <label><input type="checkbox" ${opts.strengthVerified?"checked":""} onchange="opts.strengthVerified=this.checked;render();queueDraft()"> Ověřil jsem vstupy pevnostní kontroly</label>`;
}
function toolInputs(){
 return `<div class="fields">${checkInput("kv","Vůle kv · 0,05 až 0,1",.05,.001)}
 ${checkInput("wearShare","Podíl tolerance výrobku",.1)}${checkInput("toolShare","Podíl vůle pro δ",.1)}
 ${checkInput("webMin","Min. stěna matrice [mm]")}${checkInput("punchMin","Min. šířka razníku [mm]")}
 ${checkInput("tipMin","Min. šířka výběžku [mm]")}</div>`;
}
function pressInputs(){
 return `<details id="pressInputs" open><summary>Lis, pružiny a osa stopky</summary>
 <div class="fields">${field("k","Součinitel k · 1,3 až 1,6")}
 ${checkInput("shear","τ [MPa] · jinak 0,8 Rm",null,.001)}
 ${checkInput("springs","Součet sil pružin [N]")}${checkInput("press","Síla lisu [N]")}
 ${checkInput("axisX","Stopka X [mm]",null,null)}${checkInput("axisY","Stopka Y [mm]",null,null)}
 ${checkInput("axisLimit","Max. odchylka [mm]")}</div>
 <label><input id="returnBlank" type="checkbox" ${opts.returns?"checked":""} onchange="opts.returns=this.checked;render();queueDraft()">Vrátit výstřižek</label></details>`;
}
function pressTable(){
 if(practice()||planIssues().length||toolingIssue())return "";
 const r=resultant(activeLoads()),{strip,eject}=factors();
 const p=pressCheck({...opts,limit:opts.axisLimit,strip,eject,F:r.F*1000,x:r.x,y:r.y});
 const invalid=c.t===5||c.k<1.3||c.k>1.6||strip==null||c.t!==5&&(strip<(c.t<5?.02:.08)||strip>(c.t<5?.15:.2))||opts.returns&&(eject<.02||eject>.05);
 return `<h3>Kontrola lisu a stopky</h3>
 <p>Ft = ${precise(r.length)} × ${precise(c.t)} × ${precise(shearStress())} = ${precise(r.Ft*1000)} N · F = ${precise(c.k)} × Ft = ${precise(r.F*1000)} N</p>
 <p>${c.t===5?"Pro t = 5 mm zadání neurčuje rozsah stírání. ":""}Stírání ${precise(strip==null?null:strip*r.F*1000)} N · vracení ${precise(opts.returns?r.F*1000*eject:0)} N · pružiny ${precise(opts.springs)} N</p>
 <p>Součet při současném působení ${precise(p.total)} N · lis ${precise(opts.press)} N · <b>${invalid?"nezkontrolováno – ověř součinitele":p.load}</b></p>
 <p>X = Σ(Lᵢ xᵢ)/ΣLᵢ = ${precise(r.x)} mm · Y = ${precise(r.y)} mm · odchylka od osy ${precise(p.offset)} mm / ${precise(opts.axisLimit)} mm · ${p.axis}</p>`;
}
function toolWarnings(){
 const rows=[];
 const die=opts.webMin,punch=opts.punchMin,tip=opts.tipMin;
 let wall=Infinity;
 for(const [i,h] of G.holes.entries()){
   for(const other of G.holes.slice(i+1))if(stationOf(i)===stationOf(G.holes.indexOf(other)))
     wall=Math.min(wall,lineGap(spine(h),spine(other))-h.r-other.r-c.t*opts.kv);
 }
 const width=Math.min(...G.holes.map(h=>2*h.r));
 const sides=edges(G.outer);
 let thin=Infinity;
 for(let i=0;i<sides.length;i++)for(let j=i+2;j<sides.length;j++){
   if(!i&&j===sides.length-1)continue;
   thin=Math.min(thin,lineGap(sides[i],sides[j]));
 }
 for(const [name,value,min] of [["Stěna mezi děrovacími otvory téže stanice",wall,die],["Šířka děrovacího razníku",width,punch],["Nejbližší nesousední hrany obrysu",thin,tip]])
   rows.push(name+" · "+(!Number.isFinite(value)||min==null?"nezkontrolováno":precise(value)+" mm – "+(value<min?"pod mezí":"nad mezí nebo na mezi")));
 return "<p>"+rows.join("<br>")+"</p><small>Orientační geometrická kontrola. Ověř úzké výběžky, propad výstřižků a odpadu, průchod ve vedení a zvlnění pásu.</small>";
}
// A partial cut straddles either strip end. Count integral stroke indices
// in the two open intervals, merging overlaps for contours longer than L.
function endHits(origin,step,count,station,lo,hi,L){
 const range=edge=>[
   Math.max(0,Math.floor(station+(edge+1e-7-origin-hi)/step)+1),
   Math.min(count-1,Math.ceil(station+(edge-1e-7-origin-lo)/step)-1)
 ];
 const [a,b]=range(0),[c,d]=range(L);
 return Math.max(0,b-a+1)+Math.max(0,d-Math.max(c,b+1)+1);
}
function stripEnds(z){
 const s=stock(z);
 if(s.continuous||!s.groups)return "";
 const p=feedPattern(z),last=contourStation(),n=s.groups*z.parts.length/(p.tools.length*p.passes);
 const start=opts.startWaste||0,L=s.length-2*s.trim;
 let partial=0;
 // Check every nonempty station at entry and runout. Complete products
 // are counted separately from the cuts a non-retractable punch might make.

 const intervals=[];
 for(const a of geom()){
   intervals.push([last,Math.min(...a.p.map(v=>v[0])),Math.max(...a.p.map(v=>v[0]))]);
   a.h.forEach((h,i)=>intervals.push([stationOf(i),h.x-h.r-Math.abs(h.axis?.[0]||0),h.x+h.r+Math.abs(h.axis?.[0]||0)]));
 }
 const reg=p.passes===2?reverseRegistration(z):null;
 const runs=reg&&!reg.error?[start,reg.second]:[start];
 for(const origin of runs)for(const [station,lo,hi] of intervals)
   partial+=endHits(origin,p.step,n+last,station,lo,hi,L);
 return `<p>${n+last} zdvihů na průchod včetně doběhu · celé polohy ${s.pieces} ks · využití ${f(s.eta)} %</p>
 <p>Načínací dorazy ${stops.filter(d=>d.type==="side").map(d=>"D"+d.id).join(", ")||"nezkontrolováno"}. ${partial?"Pozor, jednostranný střih na kraji pásu ("+partial+" zásahů). Ověř začátek a doběh.":"Bez jednostranného zásahu v podélném modelu."}</p>`;
}
