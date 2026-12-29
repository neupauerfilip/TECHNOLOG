// Nominal sizes in mm. IT6–IT14 in µm, lower bound exclusive.
// https://en.wikipedia.org/wiki/IT_Grade (ISO 286, table 1)
const itBands=[
 [3,6,10,14,25,40,60,100,140,250],
 [6,8,12,18,30,48,75,120,180,300],
 [10,9,15,22,36,58,90,150,220,360],
 [18,11,18,27,43,70,110,180,270,430],
 [30,13,21,33,52,84,130,210,330,520],
 [50,16,25,39,62,100,160,250,390,620],
 [80,19,30,46,74,120,190,300,460,740],
 [120,22,35,54,87,140,220,350,540,870],
 [180,25,40,63,100,160,250,400,630,1000],
 [250,29,46,72,115,185,290,460,720,1150],
 [315,32,52,81,130,210,320,520,810,1300],
 [400,36,57,89,140,230,360,570,890,1400],
 [500,40,63,97,155,250,400,630,970,1550]
];
function isoLimits(D,code){
 const match=/^(H|h|js|JS)([6-9]|1[0-4])$/.exec(code);
 const band=itBands.find(r=>D>0&&D<=r[0]);
 if(!match||!band)return null;
 const width=band[+match[2]-5]/1000;
 return match[1]==="H"?[0,width]:match[1]==="h"?[-width,0]:[-width/2,width/2];
}
function sizeResult(D,cut,range,t,kv,share=.1,tool=.1){
 const low=D+(range?.[0]??0),high=D+(range?.[1]??0),tv=high-low;
 const vs=t*kv,delta=tool*vs;
 if(!(low>0&&tv>=0&&vs>0&&share>=0&&share<=1&&tool>=0))return null;
 if(cut==="pitch")return {low,high,tv,centre:(low+high)/2};
 const blank=cut==="blank";
 const ce=blank?low+share*tv:high-share*tv+vs;
 return {low,high,tv,vs,delta,ce,ku:ce-vs,warn:!!range&&share*tv+delta>tv+1e-10};
}
const precise=n=>Number.isFinite(n)?n.toLocaleString("cs-CZ",{maximumFractionDigits:6}):"nezkontrolováno";
// An inward U with two perpendicular corners has the wear direction of a hole.
function rectangularNotches(poly){
 const n=poly.length,at=i=>poly[(n+i)%n];
 const orientation=Math.sign(poly.reduce((s,[x,y],i)=>s+x*at(i+1)[1]-y*at(i+1)[0],0));
 function inner(i){
   const a=at(i-1),b=at(i),c=at(i+1);
   const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];
   return orientation*(x*v-y*u)<0&&Math.abs(x*u+y*v)<1e-8*Math.hypot(x,y)*Math.hypot(u,v);
 }
 const result=[];
 for(let i=0;i<n;i++)if(inner(i)&&inner(i+1)){
   const [x,y]=at(i),[u,v]=at(i+1);
   result.push(["Zářez · hrana "+(i+1),Math.hypot(x-u,y-v)]);
 }
 return result;
}
function sizeList(){
 const q=partAt(0,0,0);
 const list=[["Šířka",q.w],["Výška",q.height],...q.h.map((h,i)=>[(h.axis?"Šířka drážky ":"Otvor Ø ")+(i+1),2*h.r])];
 for(let i=1;i<q.h.length;i++)list.push(["Rozteč 1–"+(i+1),Math.hypot(q.h[i].x-q.h[0].x,q.h[i].y-q.h[0].y)]);
 const start=list.length;
 list.push(...rectangularNotches(q.p));
 const lengths=list.length;
 q.h.forEach((h,i)=>{if(h.axis)list.push(["Délka drážky "+(i+1),2*h.r+span(h),i+2])});
 return list.map(([label,D,parent],i)=>{
   const notch=i>=start&&i<lengths,pitch=i<start&&i>=2+q.h.length;
   const data=opts.dimensions?.[i]||{};
   const legacy=opts.tolerances?.[i];
   const range=data.code?isoLimits(D,data.code):data.range??(legacy==null?null:[-legacy,legacy]);
   const cut=pitch?"pitch":(notch?opts.dimensions?.[0]?.cut||"blank":opts.dimensions?.[parent??i]?.cut)||(i<2?"blank":"pierce");
   return {i,label,D,parent,range,code:data.code,cut,pitch,notch,rule:notch?(cut==="blank"?"pierce":"blank"):cut};
 });
}
function pickSize(event,i){
 const panel=$("sizes");
 if(!panel)return;
 panel.open=true;
 for(const el of panel.querySelectorAll("[name=sizePick]")){
   if(+el.value===i||i===-1&&+el.value<2)el.checked=true;
   else if(!event.ctrlKey&&!event.shiftKey)el.checked=false;
 }
}
function applySizes(){
 const selected=Array.from(document.querySelectorAll("[name=sizePick]:checked")).map(el=>+el.value);
 if(!selected.length)return alert("Označ rozměr v tabulce nebo klikni na obrys.");
 const mode=$("sizeMode").value,cut=$("sizeCut").value;
 const number=id=>$(id).value.trim()?Number($(id).value.replace(",",".")):NaN;
 const list=sizeList(),next={...opts.dimensions};
 for(const i of selected){
   const {D,pitch,notch,parent}=list[i];
   const data={...next[i]};
   if(mode!=="keep"){
     delete data.code;
     if(mode==="iso")data.code=$("sizeCode").value.trim();
     const range=mode==="iso"?isoLimits(D,data.code):[number("lower"),number("upper")];
     if(mode!=="none"&&(!range||!range.every(Number.isFinite)||range[0]>range[1]||D+range[0]<=0))
       return alert("Nezkontrolováno. Ověř úchylky nebo dostupný rozsah polí ISO.");
     data.range=mode==="none"?null:range;
   }
   if(cut&&!pitch){
     if(i<2||notch)for(const j of [0,1])next[j]={...next[j],cut};
     if(parent!=null)next[parent]={...next[parent],cut};
     data.cut=cut;
   }
   next[i]=data;
 }
 opts.dimensions=next;
 if(mode!=="keep")for(const i of selected)delete opts.tolerances[i];
 if(opts.customCycle)opts.review=true;
 render();$("sizes").open=true;queueDraft();
}
function sizeEditor(){
 return `<details id="sizes"><summary>Tolerance a druh střihu</summary>
 <p>Klikni na obrys nebo označ více rozměrů.</p>${dimTable(true)}
 <div class="row"><label>Nastavení<select id="sizeMode"><option value="keep">Ponechat</option><option value="limits">Mezní úchylky</option><option value="iso">ISO 286</option><option value="none">Bez tolerance</option></select></label>
 <label>Dolní [mm]<input id="lower" onchange="$('sizeMode').value='limits'"></label>
 <label>Horní [mm]<input id="upper" onchange="$('sizeMode').value='limits'"></label>
 <label>Pole ISO<input id="sizeCode" placeholder="H12" onchange="$('sizeMode').value='iso'"></label>
 <label>Druh střihu<select id="sizeCut"><option value="">Ponechat</option><option value="blank">Vystřihování</option><option value="pierce">Děrování</option></select></label>
 <button class="primary" onclick="applySizes()">Použít na vybrané</button></div>
 <small>H, h, JS, js · IT6 až IT14 do 500 mm. <a href="https://en.wikipedia.org/wiki/IT_Grade" target="_blank" rel="noopener">Podklad ISO 286, tab. 1</a>. Změna operace ovlivní výpočet rozměrů nástroje.</small></details>`;
}
function dimTable(editable){
 return '<div style="overflow:auto"><table><tr><th>Rozměr</th><th>mm</th><th>Dolní / horní [mm]</th><th>Operace</th></tr>'+sizeList().map(d=>
 `<tr><td><label>${editable?`<input type="checkbox" name="sizePick" value="${d.i}">`:""}${d.label}</label></td><td>${precise(d.D)}</td><td>${esc(d.code||"")} ${d.range?d.range.map(precise).join(" / "):d.code?"nezkontrolováno":"bez tolerance"}</td><td>${d.pitch?"Střed":d.cut==="blank"?"Vystřihování":"Děrování"}</td></tr>`).join("")+'</table></div>';
}
function toolDimension(d,t,kv,share,tool){
 const s=sizeResult(d.D,d.rule,d.range,t,kv,share,tool);
 // At a concave feature the punch opening is wider than the die opening.
 if(d.notch&&s)[s.ce,s.ku]=[s.ku,s.ce];
 return s;
}
function sizeTable(){
 const rows=sizeList().map(d=>{
   const s=toolDimension(d,c.t,opts.kv,opts.wearShare,opts.toolShare);
   if(!s||d.code&&!d.range)return '<tr><td>'+d.label+'</td><td colspan="4">Nezkontrolováno</td></tr>';
   return `<tr><td>${d.label} · ${precise(d.D)}</td><td>${d.range?[s.low,s.high,s.tv].map(precise).join(" / "):"bez tolerance"}</td>
   ${d.pitch?`<td colspan="2">Střed ${precise(s.centre)}</td>`:`<td>${precise(s.ku)} (0 / −${precise(s.delta)})</td><td>${precise(s.ce)} (+${precise(s.delta)} / 0)</td>`}
   <td>${s.warn?"Překročena tolerance":s.ku<=s.delta?"Neplatný rozměr":d.pitch?"Rozteč":d.notch?"Opačné opotřebení":d.cut==="blank"?"Vystřihování":"Děrování"}</td></tr>`;
 }).join("");
 return `<p>${opts.kv<.05||opts.kv>.1?"Pozor, kv mimo 0,05 až 0,1. ":""}Rozměry v mm · vₛ = ${precise(opts.kv)} × ${precise(c.t)} = ${precise(opts.kv*c.t)} · na stranu ${precise(opts.kv*c.t/2)} · δ = ${precise(opts.toolShare??.1)} × vₛ</p>
 <div style="overflow:auto"><table><tr><th>Rozměr</th><th>DMRV / HMRV / Tv</th><th>Střižník</th><th>Střižnice</th><th>Kontrola</th></tr>${rows}</table></div>
 <small>Obálkové rozměry platí pro protilehlé hrany. Pravoúhlé zářezy se počítají opačně. Jiné zářezy a neoznačené prvky nejsou zkontrolovány. Dle zadání běžný nástroj IT12–14, se sloupky IT9–11, speciální IT6–8.</small>`;
}
function offsetProfile(poly,distance){
 if(!distance)return poly;
 const scale=1e5;
 const path=poly.map(([x,y])=>({X:Math.round(scale*x),Y:Math.round(scale*y)}));
 const co=new ClipperLib.ClipperOffset(2,Math.max(1,Math.min(50,Math.abs(distance)*scale/100)));
 co.AddPath(path,ClipperLib.JoinType.jtRound,ClipperLib.EndType.etClosedPolygon);
 const solution=[];
 co.Execute(solution,scale*distance);
 return solution.length===1&&solution[0].length>=3?solution[0].map(p=>[p.X/scale,p.Y/scale]):null;
}
function cuttingProfiles(){
 const dims=sizeList();
 const shapes=dims.map(d=>d.code&&!d.range?null:toolDimension(d,c.t,opts.kv,opts.wearShare,opts.toolShare));

 const q=partAt(0,0,0),vs=c.t*opts.kv;
 const invalid=error=>({q,shapes,vs,error,dims});
 if(!shapes[0]||!shapes[1])return invalid("Chybí rozměry.");
 const dx=(shapes[0].ce-q.w)/2,dy=(shapes[1].ce-q.height)/2;
 if(dims.some((d,i)=>d.notch&&(!shapes[i]||Math.abs(shapes[i].ce-d.D+2*dx)>1e-7)))
   return invalid("zářez vyžaduje samostatnou korekci hran.");
 if(Math.abs(dx-dy)>1e-7)return invalid("různé korekce šířky a výšky vyžadují přiřazení konkrétních hran.");
 const die=offsetProfile(q.p,dx),punch=offsetProfile(q.p,dx-vs/2);
 if(!die||!punch)return invalid("odsazení vytváří rozdělený nebo zaniklý obrys.");
 return {q,shapes,vs,punch,die,dims};
}
function toolProfiles(model){
 const {q,shapes,vs,punch,die,error,dims}=model;
 if(error)return "";
 const contour=(points,color)=>`<polygon points="${points.map(([x,y])=>[x,q.height-y]).join(" ")}" fill="none" stroke="${color}" stroke-width=".04"/>`;
 const holes=q.h.map((h,i)=>{
  const s=shapes[i+2];
  if(!s||s.ku<=0)return "";
  if(h.axis){
    const l=shapes[dims.findIndex(d=>d.parent===i+2)];
    if(!l||l.ku<=s.ku)return "";
    h={...h,axis:h.axis.map(v=>v*(l.ku-s.ku)/span(h))};
  }
  return [["#075baa",s.ce],["#a53b00",s.ku]].map(([color,d])=>holeSVG({...h,r:d/2},x=>x,y=>q.height-y,1,`fill="none" stroke="${color}" stroke-width=".04"`)).join("");
 }).join("");
 return `<details><summary>Obrysy obou řezných částí</summary><p>Modrá střižnice, oranžový střižník. Odsazení ${precise(vs/2)} mm. DXF křivky jsou aproximované.</p>
 <svg style="background:white;width:100%;max-height:360px" viewBox="-2 -2 ${q.w+4} ${q.height+4}">${contour(die,"#075baa")}${contour(punch,"#a53b00")}${holes}</svg></details>`;
}
