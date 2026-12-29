const turns={
 rotate:{x:-1,y:-1,label:"Otočit o 180°"},
 offset:{x:1,y:1,label:"Pouze přesadit"},
 longitudinal:{x:1,y:-1,label:"Převrátit přes podélnou osu"},
 transverse:{x:-1,y:1,label:"Převrátit přes příčnou osu"}
};
function turnOf(z){return turns[z.turn]??turns.rotate}
function stripLimits(B,{dp,dm,guide,pressure=true,feedError:dx,stopError:ds},turn="rotate"){
 const p=guide+dp+dm,A=B+dp+guide;
 const dy=pressure?(turns[turn].y<0?dm:0):p;
 const edge=(guide+dp)/2+dm;
 return {A,p,dy,bottom:pressure?0:edge,top:pressure?dm:edge,same:2*dx,cross:Math.hypot(dy,2*dx+ds)};
}
function limits(z){
 const fields=["dp","dm","guide","feedError"];
 if(z.mode==="reverse")fields.push("stopError","skeleton");
 const missing=fields.filter(k=>!Number.isFinite(opts[k]));
 // Missing quantities are omitted from the preview only. Never report a pass.
 const data={...opts};
 for(const k of missing)data[k]=0;
 const r=stripLimits(z.B,data,z.turn);
 return {...r,missing};
}
function bridgeLimit(z){
 const r=limits(z);
 return z.mode==="reverse"?Math.max(c.m+r.same,Math.max(c.m,opts.skeleton??0)+r.cross):c.m+r.same;
}
function borderLimit(z){
 const r=limits(z);
 return c.b+Math.max(r.bottom,r.top);
}
function riskLevel(worst,min){
 return worst<=1e-8?"chyba":worst<min-1e-7?"varování":"OK";
}
function inspectStrip(z){
 const r=limits(z),rows=[];
 const add=(name,nom,loss,min)=>{
   if(!Number.isFinite(nom))return;
   const worst=nom-loss;
   rows.push({name,nom,loss,min,worst,status:riskLevel(worst,min)});
 };
 const shapes=z.parts.map(t=>partAt(t.a,t.x,t.y,t.flip));
 const two=z.mode==="reverse";
 const low=c.cutter===2?c.trim:0,high=c.cutter?c.trim:0;
 let bottom=Infinity,top=Infinity,same=Infinity,cross=Infinity;
 for(const [i,a] of shapes.entries()){

   const lo=a.y-low,hi=z.B-a.y-a.height-high;
   bottom=Math.min(bottom,lo);
   top=Math.min(top,hi);
   for(const [j,b] of shapes.entries()){
     if(j<i)continue;
     // Test all copies whose X ranges could improve the current bound.
     // The first adjacent period bounds the remaining search.
     const inter=two&&i!==j;
     let best=inter?cross:same;
     const nearest=Math.round((a.x+a.w/2-b.x-b.w/2)/z.P);
     for(const k of [nearest,nearest-1,nearest+1]){
       if(i===j&&!k)continue;
       best=Math.min(best,separation(a.p,b.p.map(([x,y])=>[x+k*z.P,y])));
     }
     const start=Math.ceil((a.x-b.x-b.w-best)/z.P),end=Math.floor((a.x+a.w-b.x+best)/z.P);
     if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end-start>2000)best=0;
     else for(let k=start;k<=end;k++){
       if(Math.abs(k-nearest)<=1||i===j&&!k)continue;
       best=Math.min(best,separation(a.p,b.p.map(([x,y])=>[x+k*z.P,y])));
     }
     if(inter)cross=best;else same=best;
   }
 }
 add("U referenční lišty",bottom,r.bottom,c.b);
 add("U protější lišty",top,r.top,c.b);
 add("V jednom průchodu",same,r.same,c.m);
 if(two)add("Mezi průchody",cross,r.cross,Math.max(c.m,opts.skeleton??0));
 const warning=rows.some(v=>v.status==="varování"),hard=rows.find(v=>v.status==="chyba");
 const key=JSON.stringify([z,G.outer,G.holes,c.m,c.b,c.L,c.t,stockMode,rows,r.missing,opts.face,opts.startWaste,opts.endWaste]);
 return {rows,r,warning,hard,key,accepted:opts.railAccepted===key};
}
function railIssue(z){
 const {hard,warning,accepted}=inspectStrip(z);
 if(hard)return hard.name+" – nezbývá materiál pro okraj nebo můstek.";
 if(warning&&!accepted)return "Malý můstek nebo okraj. Uprav plán nebo potvrď varování.";
 if(z.mode==="reverse"&&opts.face&&turnOf(z).x!==turnOf(z).y)return "Lícový materiál nelze převrátit.";
 if(opts.dm>=z.B)return "Dolní úchylka je větší než šířka pásu.";
 return guideHoleIssue(z);
}
function guideHoleIssue(z){
 const loss=limits(z).same;
 if(!loss)return "";
  const edgesOfPart=edges(G.outer);
  for(const [i,h] of G.holes.entries()){
    if(edgesOfPart.some(e=>lineGap(spine(h),e)<=h.r+loss+1e-8))
      return "Otvor "+(i+1)+" může zasáhnout obvodový střih. Zpřesni vedení a ustavení pásu.";
    for(let j=0;j<i;j++){
      const other=G.holes[j];
      if(stationOf(i)!==stationOf(j)&&lineGap(spine(h),spine(other))<=h.r+other.r+loss+1e-8)
        return "Otvory "+(j+1)+" a "+(i+1)+" se při posunu mezi stanicemi mohou spojit.";
    }
  }
  return "";
}
const railField=(k,label)=>`<label>${label}<input type="number" step="any" min="0" id="rail-${k}" value="${opts[k]??""}" placeholder="doplnit" onchange="changeGuidance('${k}',this.value)"></label>`;
function guideControls(z){
 const field=railField;
 const check=(k,label)=>`<label><input id="rail-${k}" type="checkbox" ${(opts[k]??(k==="pressure"))?"checked":""} onchange="changeGuidance('${k}',this.checked)"> ${label}</label>`;
 const two=z.mode==="reverse";
 return `<details id="railSettings"><summary>Vedení pásu a přesnost · ${limits(z).missing.length?"doplnit údaje":"mm"}</summary>
 <div class="fields">${field("dp","Šířka +dp")}${field("dm","Šířka −dm (kladně)")}${field("guide","Celková vůle lišt vL")}${field("feedError","Chyba posuvu ±dx")}
 ${two?field("stopError","Chyba ustavení ds"):""}</div>
 <div class="row">${check("pressure","Boční přítlak")}${check("face","Materiál má líc")}${check("bend","Díl se bude ohýbat")}</div>
 <p>Vše v mm. Šavlovitost zahrň do vL. Střižná vůle se zadává zvlášť.</p>
 ${two?turnChoices(z):""}</details>`;
}
function guideSummary(z,print=false){
 const {r,rows,warning,hard,key,accepted}=inspectStrip(z);
 const state=hard?"Chyba":warning?(accepted?"Varování potvrzeno":"Varování"):r.missing.length?"Nezkontrolováno":"OK";
 const missing=r.missing.map(k=>({dp:"+dp",dm:"−dm",guide:"vL",feedError:"dx",stopError:"ds",skeleton:"minimum kostry"})[k]).join(", ");
 return `<div class="railResult"><strong>${state} · vedení pásu</strong>
 ${missing?`<p>Nezkontrolováno. Doplň ${missing}. Náhled zahrnuje jen známé úbytky.</p>`:""}
 <details ${print||hard||warning?"open":""}><summary>Okraje a můstky v mm</summary>
 <p>A = B + dp + vL = ${opts.dp==null?"nezkontrolováno":precise(r.A)} mm · p = vL + dp + dm = ${opts.dp==null||opts.dm==null?"nezkontrolováno":precise(r.p)} mm · ${opts.pressure===false?"bez přítlaku":"s přítlakem"}</p>
 ${z.mode==="reverse"?`<p>${turnOf(z).label} · dy = ${precise(r.dy)} mm · úbytek = √(dy² + (2dx + ds)²)</p>`:""}
 <div style="overflow:auto"><table><tr><th>Místo</th><th>Nominál</th><th>Úbytek</th><th>Zbývá</th><th>Min.</th><th>Stav</th></tr>
 ${rows.map(v=>`<tr><td>${v.name}</td>${[v.nom,v.loss,v.worst,v.min].map(x=>"<td>"+precise(x)+"</td>").join("")}<td>${missing&&v.status==="OK"?"nezkontrolováno":v.status}</td></tr>`).join("")}</table></div>
 <small>Zadání §3–5. Model rovnoběžného posuvu. Dorazy, zkosení a deformaci pásu ověř v nástroji.</small></details>
 ${opts.bend?"<p>Ověř směr vláken vůči ohybu a polohu otřepu vůči líci.</p>":""}
 ${print?"":`<div class="row"><button id="fitGuidance" ${protectedGroup(z)?"disabled":""} onclick="repairStrip()">Upravit na bezpečné</button>
 ${warning&&!hard&&!accepted?'<button id="acceptRails" onclick="acceptRails()">Potvrdit varování</button>':""}</div>`}</div>`;
}
function acceptRails(){
 const check=inspectStrip(manual);
 if(check.warning&&!check.hard&&confirm("Pokračovat i přes nedodržení minima? Varování zůstane v protokolu.")){
   opts.railAccepted=check.key;render();queueDraft();
 }
}
function changeGuidance(key,value){
 if(typeof value!=="boolean"&&value!==""&&(!Number.isFinite(+value)||+value<0||+value>1e6))return render();
 if(key==="guide"&&value==="")return render();
 if(key==="face"&&value&&manual.mode==="reverse"&&turnOf(manual).x!==turnOf(manual).y){
   alert("Nejdřív zvol otočení v rovině nebo přesazení.");return render();
 }
 if(value==="")delete opts[key];else opts[key]=typeof value==="boolean"?value:+value;
 delete opts.railAccepted;
 suggestPlans();render();const panel=$(key==="skeleton"?"gapLimits":"railSettings");if(panel)panel.open=true;queueDraft();
}
function repaired(z){
 const next=structuredClone(z), m=Math.max(.001,bridgeLimit(z)), border=Math.max(.001,borderLimit(z));
 const [a,b]=next.parts;
 if(next.parts.length===2){
   const pa=partAt(a.a,a.x,a.y,a.flip).p,pb=partAt(b.a,b.x,b.y,b.flip).p;
   if(separation(pa,pb)<m-1e-8){
     let best;
     for(const axis of ["x","y"]){
       if(axis==="y"&&next.mode==="reverse"&&turnOf(next).y>0)continue;
       const sign=b[axis]>=a[axis]?1:-1;
       const orient=([x,y])=>axis==="x"?[sign*x,y]:[sign*y,x];
       const d=horizontalOffset(pa.map(orient),pb.map(orient),m);
       if(d>0&&Number.isFinite(d)&&(!best||d<best.d))best={axis,d,sign};
     }
     if(best)b[best.axis]+=best.sign*best.d;
   }
 }
 const h=centreSpacing(next,"y","h",0);
 next.B=Math.max(next.B,h+2*border+c.cutter*c.trim);
 for(const p of next.parts)p.y+=(next.B-h-c.cutter*c.trim)/2+(c.cutter===2?c.trim:0);
 if(!c.cutter){
   matchCopies(next,m);
   const more=Math.max(0,z.P-next.P);
   next.P+=more;
   for(const p of next.parts)p.x+=more/2;
 }
 if(next.mode==="reverse")mirrorRow(next,0);
 if(acrossRows(next))next.rowGap=b.y-a.y-box(a).h;
 delete next.accepted;
 return next;
}
function repairStrip(){
 if(protectedGroup(manual))return;
 const z=repaired(manual);
 const issue=validPlan(z)[0]||railIssue(z);
 if(issue)return alert(issue+" Zkontroluj polohu dílů, zámky a ostřihovač.");
 if(!confirm("Použít šířku "+f(z.B)+" mm a periodu "+f(z.P)+" mm? Před výrobou ověř skutečný pás a dorazy."))return;
 remember(snapshot());manual=z;applyPlan();render();queueDraft();
}
function turnCandidate(z,kind){
 const q=structuredClone(z);
 q.turn=kind;
 q.across=turns[kind].y<0;
 q.parts[0].flip=false;
 const [a,b]=q.parts,w=box(a).w;
 if(!q.across){
   q.B=box(a).h+2*borderLimit(q);
   a.y=borderLimit(q);
   a.x=bridgeLimit(q)/2;
   q.P=2*(w+bridgeLimit(q));q.endExtra=0;
 }else if(!acrossRows(z)){
   q.B=2*(box(a).h+borderLimit(q))+bridgeLimit(q);
   q.P=w+bridgeLimit(q);a.x=bridgeLimit(q)/2;a.y=borderLimit(q);q.endExtra=0;
 }
 mirrorRow(q,0);
 return repaired(q);
}
function chooseTurn(kind){
 if(protectedGroup(manual)||!Object.hasOwn(turns,kind)||opts.face&&turns[kind].x!==turns[kind].y)return;
 const q=turnCandidate(manual,kind);
 remember(snapshot());manual=q;chosenPart=0;applyPlan();render();$("railSettings").open=true;queueDraft();
}
function turnChoices(z){
 if(protectedGroup(z))return "Před změnou průchodu uvolni zámky a vazby.";
 return '<p>Stejný nástroj · návrhy pro zvolené natočení dílu</p>'+Object.entries(turns).map(([key,t])=>{
   if(opts.face&&t.x!==t.y)return "";
   const q=turnCandidate(z,key),s=inspectStrip(q),issue=reverseRegistration(q).error;
   return `<p><button data-turn="${key}" onclick="chooseTurn('${key}')">${t.label}</button> ${issue?esc(issue):f(score(q))+" % · nejhorší můstek "+f(Math.min(...s.rows.slice(2).map(u=>u.worst)))+" mm"}${s.r.missing.length?" · nezkontrolováno":""}</p>`;
 }).join("");
}
