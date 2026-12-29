// Local cutting sections. One set of fixed punches serves both passes.
function punchSections({q,shapes,punch,error}){
 const count=feedPattern().tools.length;
 const items=[];
 function add(station,name,shape,note="",qty=count){
   items.push({station,name,shape,note,qty});
 }
 const warning=s=>s.warn?"Výrobní tolerance překračuje dostupnou toleranci dílu.":"";
 q.h.forEach((h,i)=>{
   const s=shapes[i+2],slot=span(h);
   const name=(slot?"Drážka ":"Kruhový otvor ")+(i+1);
   if(!s||!(s.ku>s.delta))return add(stationOf(i),name,null,"Neplatný nebo chybějící rozměr.");
   add(stationOf(i),name,{kind:slot?"slot":"circle",w:s.ku+slot,h:s.ku,delta:s.delta},
     [slot?"Rozteč středů "+precise(slot)+" mm je jmenovitá. Celková délka je odvozená.":"",warning(s)].join(" "));
 });
 if(!error){
   const b=bounds(punch);
   if([b.w,b.h].some((v,i)=>Math.abs(v-shapes[i].ku)>1e-4||v<=shapes[i].delta))
     error="Odsazený obrys neodpovídá oběma kótám. Ověř konkrétní hrany.";
 }
 add(contourStation(),"Obvodový střižník",error?null:{
   kind:"outer",w:shapes[0].ku,h:shapes[1].ku,delta:shapes[0].delta,points:punch
 },error||[...new Set(shapes.slice(0,2).map(warning))].join(" "));
 for(let i=0;i<c.cutter;i++)add(0,"Ostřihovač · "+(i?"dolní":"horní")+" okraj",
   {kind:"trim",w:layout().P,h:c.trim},"Pracovní záběr A × B. Výrobní tolerance nezadána.",1);
 items.sort((a,b)=>a.station-b.station);
 return `<h3>Průřezy střižníků · ${items.reduce((sum,t)=>sum+t.qty,0)} ks</h3>
 <p>Rozměry v mm v místních osách. Úchylky jsou uvedené u kót. Rozměry v závorkách jsou informativní.</p>
 <div class="punchSections">${items.map(({station,name,shape,note,qty})=>
   `<figure data-kind="${shape?.kind||"unknown"}"><figcaption>S${station+1} · ${name} <b>${qty} ks</b></figcaption>
   ${shape?sectionDrawing(shape,name):"<strong>Nezkontrolováno</strong>"}
   ${note.trim()?`<small>${note}</small>`:""}</figure>`).join("")}</div>`;
}
function sectionDrawing({kind,w,h,delta,points},name){
 const scale=Math.min(244/w,142/h),W=w*scale,H=h*scale;
 const x=171-W/2,y=148-H/2;
 const path=d=>`<path d="${d}" fill="none" stroke="#234867" stroke-width="1.15"/>`;
 // Dimension line in a local horizontal frame, with external arrows for short spans.
 function dim(X,Y,angle,len,offset,label,tol,other=offset){
   const dir=len<38?-1:1,over=dir<0?14:0;
   const side=Math.sign(offset);
   return `<g transform="translate(${X} ${Y}) rotate(${angle})">
   ${path(`M0 ${offset}V${-side*6}M${len} ${other}V${-side*6}M${-over} 0H${len+over}`)}
   <path d="M0 0l${dir*10} -3v6ZM${len} 0l${-dir*10} -3v6Z" fill="#234867"/>
   <g transform="translate(${len/2} ${-side*18})" fill="#0b314d">
   <text font-size="17" text-anchor="middle" x="${tol==null?0:-26}" y="6">${label}</text>
   ${tol==null?"":`<text x="${label.length*4.8-20}" y="-2" font-size="12">0<tspan x="${label.length*4.8-20}" dy="13">−${precise(tol)}</tspan></text>`}
   </g></g>`;
 }
 const round=kind==="circle"||kind==="slot";
 let profile,extra="",topLeft=y-45,topRight=y-45,rightTop=x+W-334,rightBottom=rightTop;
 if(points){
   const b=bounds(points);
   const screen=points.map(([u,v])=>[x+(u-b.x)*scale,y+H-(v-b.y)*scale]);
   profile=`<polygon points="${screen.map(p=>p.join(",")).join(" ")}"/>`;
   // Dimension the actual silhouette. Ignore closely spaced arc samples.
   const minAt=(axis,value,sign)=>Math.min(...screen.filter(p=>Math.abs(p[axis]-value)<.001).map(p=>sign*p[1-axis]));
   topLeft=minAt(0,x,1)-45;
   topRight=minAt(0,x+W,1)-45;
   rightTop=-minAt(1,y,-1)-334;
   rightBottom=-minAt(1,y+H,-1)-334;
   for(const axis of [0,1]){
     const sorted=screen.map(p=>p[axis]).sort((a,b)=>a-b);
     const levels=sorted.filter((v,i)=>!i||v-sorted[i-1]>1);
     if(levels.length<3||levels.length>12)continue;
     for(let i=1;i<levels.length;i++){
       const lo=levels[i-1],hi=levels[i],len=hi-lo;
       const label="("+f(len/scale)+")";
       if(len<Math.max(36,label.length*9+5))continue;
       if(axis===0)extra+=dim(lo,241,0,len,-minAt(0,lo,-1)-241,label,null,-minAt(0,hi,-1)-241);
       else extra+=dim(8,hi,-90,len,minAt(1,hi,1)-8,label,null,minAt(1,lo,1)-8);
     }
   }
 }else profile=`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${round?H/2:0}"/>`;
 const axes=round?`<g stroke-dasharray="14 3 2 3">${path(`M${x-10} 148h${W+20}M${x+H/2} ${y-9}v${H+18}M${x+W-H/2} ${y-9}v${H+18}`)}</g>`:"";
 const top=kind==="circle"?"Ø"+precise(w):kind==="slot"?"("+precise(w)+")":precise(w);
 return `<svg role="img" aria-label="${name}, ${top} × ${precise(h)} mm" viewBox="${points?"-26 0 412 282":"0 0 386 282"}">
 <g fill="#e1ecf3" stroke="#103e59" stroke-width="2">${profile}</g>${axes}
 ${dim(x,45,0,W,topLeft,top,kind==="slot"?null:delta,topRight)}
 ${kind==="circle"?"":dim(334,y+H,-90,H,rightBottom,precise(h),delta,rightTop)}
 ${kind==="slot"?dim(x+H/2,240,0,W-H,y+H-240,precise(w-h),null):""}
 ${extra}</svg>`;
}
