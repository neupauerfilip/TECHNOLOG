function geometryDXF(shape=G){
 const lines=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 function add(type,...coordinates){lines.push(0,type,8,'0',...coordinates)}
 add('LWPOLYLINE',90,shape.outer.length,70,1)
 for(const [x,y] of shape.outer)lines.push(10,x,20,y)
 for(const h of shape.holes){
  if(!h.axis){add('CIRCLE',10,h.x,20,h.y,40,h.r);continue}
  const [a,b]=spine(h),angle=Math.atan2(h.axis[1],h.axis[0])
  for(const sign of [-1,1]){
   const dx=-sign*h.r*Math.sin(angle),dy=sign*h.r*Math.cos(angle)
   add('LINE',10,a[0]+dx,20,a[1]+dy,11,b[0]+dx,21,b[1]+dy)
  }
  for(const [i,[x,y]] of [a,b].entries()){
   const start=(angle*180/Math.PI+450+i*180)%360
   add('ARC',10,x,20,y,40,h.r,50,start,51,(start+180)%360)
  }
 }
 return [...lines,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
function geometrySVG(){
 const b=bounds(G.outer)
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${b.w+2}mm" height="${b.h+2}mm" viewBox="${b.x-1} ${-b.y-b.h-1} ${b.w+2} ${b.h+2}"><g fill="none" stroke="black" stroke-width="0.25" transform="scale(1 -1)"><polygon points="${G.outer.join(' ')}"/>${G.holes.map(h=>holeSVG(h,x=>x,y=>y,1,'')).join('')}</g></svg>`
}
function csvData(){
 if(practice()||planIssues().length||toolingIssue())return null
 const rows=[['Veličina','Hodnota','Jednotka'],...calcRows().map(([name,,value,unit])=>[name,value,unit]),[],['Stanice','Prvek','Úsek','Délka [mm]','Ft [kN]','F [kN]','X [mm]','Y [mm]','F·X [kN mm]','F·Y [kN mm]'],...activeLoads().map(t=>[t.station+1,t.tool,t.edge,t.length,t.Ft,t.F,t.x,t.y,t.Fx,t.Fy])]
 return '\uFEFF'+rows.map(row=>row.map(v=>typeof v==='number'?String(v).replace('.',','):v??'').join(';')).join('\r\n')
}
function downloadExport(type){
 const text=type==='dxf'?geometryDXF():type==='svg'?geometrySVG():csvData()
 if(!text)return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([text],{type:{svg:'image/svg+xml',dxf:'application/dxf',csv:'text/csv'}[type]}))
 link.download=(type==='csv'?'Vypocty':'Vystrizek')+'.'+type
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function exportControls(){
 const frames=cycleFrames()
 return `<div class="row"><button onclick="downloadExport('dxf')">Výstřižek DXF</button><button onclick="downloadExport('svg')">Výstřižek SVG 1:1</button>${practice()||toolingIssue()||planIssues().length?'':'<button onclick="downloadExport(\'csv\')">Výpočty CSV</button>'}</div>
 <p><small>DXF a SVG používají zpracovaný obrys v mm. Aproximované křivky zůstanou úsečkami.</small></p>
 <details><summary>Kroky cyklu pro tisk</summary><button onclick="delete opts.skipSteps;delete opts.extraSteps;delete opts.hideTurn;render()">Pouze důležité kroky</button>
 ${twoPassCycle()?`<label><input type="checkbox" ${opts.hideTurn?'':'checked'} onchange="opts.hideTurn=!this.checked;$('report').replaceChildren()">Po otočení pásu</label>`:""}${Array.from({length:actions.length+1},(_,i)=>`<label><input type="checkbox" ${frames.has(i)?'checked':''} onchange="toggleStep(${i},this.checked)">${i}. ${i?labelA(actions[i-1]):'Výchozí stav'}</label> `).join('')}</details>
 <div class="row"><button onclick="printReport(1)">01 · Návrh PDF</button><button onclick="printReport(2)">02 · Výpočty PDF</button></div>`
}
function toggleStep(i,on){
 const extra=new Set(opts.extraSteps||[])
 if(on)extra.add(i);else extra.delete(i)
 opts.extraSteps=[...extra]
 const set=new Set(opts.skipSteps||[])
 if(on)set.delete(i);else set.add(i)
 opts.skipSteps=[...set];$('report').replaceChildren()
}
function printReport(section=0){
 const issue=planIssues()[0];
 if(issue)return alert(issue);
 const html=report(section)
 if(!html.includes('<article>'))return alert("Pro tento dokument vyberte alespoň jednu dostupnou položku.")
 $('report').innerHTML=html
 const title=document.title
 document.title=['TECHNOLOG','01_Technologicky_navrh','02_Vypoctovy_protokol'][section]
 try{window.print()}finally{document.title=title}
}
