// Measurements refer to contours, not bounding rectangles. Separate distances
// within the repeat from those across the boundary to the next repeat.
function spacingValues(z){
  const shapes=z.parts.map(t=>partAt(t.a,t.x,t.y,t.flip));
  const selected=shapes[chosenPart];
  let pair=Infinity,other=-1,repeat=Infinity;
  for(const [i,p] of shapes.entries()){
    if(i!==chosenPart){
      const d=separation(selected.p,p.p);
      if(d<pair){pair=d;other=i}
    }
    const next=p.p.map(([x,y])=>[x+z.P,y]);
    for(const q of shapes){
      if(p.x+z.P-q.x-q.w>=repeat)continue;
      repeat=Math.min(repeat,separation(q.p,next));
    }
  }
  return {pair,other,repeat,border:measuredBorder(z)};
}
function spacingFields(z,num){
  const values=spacingValues(z),fixed=protectedGroup(z);
  const multiple=z.parts.length>1;
  const link=multiple&&!fixed&&!c.cutter&&(z.mode!=="reverse"||acrossRows(z));
  function field(key,title){
    const id="gap-"+key;
    const arrow=(direction,label,symbol)=>`<button type="button" id="${id}-${direction>0?"up":"down"}"
      aria-label="${label} o 0,1 mm – ${title}" aria-controls="${id}" ${fixed?"disabled":""}
      onpointerdown="event.preventDefault()" onclick="stepGap('${key}',${direction},this.id)">${symbol}</button>`;
    return `<div class="gapRow"><label for="${id}">${title}</label>
      <div class="gapStepper"><input id="${id}" type="text" inputmode="decimal"
        value="${f(values[key])}" ${fixed?"readonly":""}
        onkeydown="gapKey(event,'${key}')" onchange="setSpacing('${key}',this.value)">
        ${arrow(1,"Zvětšit","▲")}${arrow(-1,"Zmenšit","▼")}
      </div></div>`;
  }
  return `<div class="liveGaps">
    <h3>Můstky a okraje (mm)</h3>
    ${multiple?field("pair",z.parts.length===2?"Můstek mezi díly":"K nejbližšímu dílu"):field("repeat","Můstek mezi díly")}
    ${field("border","Okraj pásu")}
    ${fixed?"":`<label class="linkGaps"><input id="autoP" type="checkbox" ${z.autoP?"checked":""}
      onchange="${link?"toggleGaps(this.checked)":"edit(z=>z.autoP=this.checked)"}"> ${link?"Stejný můstek mezi kopiemi":"Automatický krok"}</label>`}
    ${multiple&&(!link||!z.autoP)?field("repeat","K další kopii"):""}
    <small>${fixed?"Pro úpravu uvolni zámky a vazby.":"Šipky mění rozměr o 0,1 mm. Vlastní hodnotu potvrď Enterem."}</small>
    <div role="status" id="gapError"></div>
    <details id="gapLimits"><summary>Bezpečnostní minima</summary>
      <small>Slouží ke kontrole rozměrů a k automatickému návrhu. Vůli vedení aplikace připočítá zvlášť.</small>
      ${num("m","Min. můstek",c.m)}${num("b","Min. okraj",c.b)}
      ${z.mode==="reverse"?railField("skeleton","Min. můstek kostry"):""}
    </details>
  </div>`;
}
function gapKey(event,key){
  if(event.key==="Enter")return event.target.blur();
  if(event.target.readOnly||!["ArrowUp","ArrowDown"].includes(event.key))return;
  event.preventDefault();
  stepGap(key,event.key==="ArrowUp"?1:-1,event.target.id);
}
function stepGap(key,direction,focusId){
  const field=$("gap-"+key);
  if(field.readOnly)return;
  const raw=field.value.replace(/\s/g,"").replace(",",".");
  const next=raw?(Number(raw)+direction*.1).toFixed(2):"";
  setSpacing(key,next);
  // Rendering replaces the editor. Keep the next keystroke on the same control.
  $(focusId)?.focus({preventScroll:true});
}
function refreshSpacing(z){
  if(!$("gap-border"))return;
  const values=spacingValues(z);
  for(const key of ["pair","repeat","border"]){
    const input=$("gap-"+key);
    if(input)input.value=f(values[key]);
  }
}
function centreSpacing(z,axis,size,padding){
  const boxes=z.parts.map(box);
  const low=Math.min(...boxes.map(p=>p[axis]));
  const high=Math.max(...boxes.map(p=>p[axis]+p[size]));
  for(const t of z.parts)t[axis]+=padding-low;
  return high-low;
}
function setSpacing(key,raw){
  const value=Number(raw.replace(/\s/g,"").replace(",","."));
  const z=structuredClone(manual);
  const min=key==="border"?borderLimit(z):bridgeLimit(z);
  function fail(message){
    refreshSpacing(manual);
    $("gapError").textContent=message;
  }
  if(protectedGroup(z))return fail("Nejdřív uvolni zámky a vazby.");
  if(!(value>0&&value<=1e6&&value>=min))
    return fail(`Zadej kladnou vzdálenost alespoň ${f(min)} mm.`);
  const bottom=c.cutter===2?c.trim:0;
  if(key==="border"){
    const height=centreSpacing(z,"y","h",bottom+value);
    z.B=height+2*value+c.cutter*c.trim;
    z.autoB=false;
  }else if(key==="repeat"){
    matchCopies(z,value);
    z.autoP=false;
  }else{
    const t=z.parts[chosenPart],neighbors=z.parts.filter(p=>p!==t);
    const b=box(t);
    const moves=[];
    for(const axis of ["x","y"]){
      for(const sign of [-1,1]){
        const orient=([x,y])=>axis==="x"?[sign*x,y]:[sign*y,x];
        const poly=partAt(t.a,t.x,t.y,t.flip).p.map(orient);
        let shift=-Infinity;
        for(const p of neighbors){
          const a=box(p);
          const size=axis==="x"?"w":"h";
          if(sign*(b[axis]+b[size]/2-a[axis]-a[size]/2)<0)continue;
          shift=Math.max(shift,horizontalOffset(partAt(p.a,p.x,p.y,p.flip).p.map(orient),poly,value));
        }
        if(Number.isFinite(shift))moves.push({axis,delta:sign*shift});
      }
    }
    // Prefer the smallest displacement, keeping the other coordinate.
    let found=false;
    for(const {axis,delta} of moves.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))){
      t[axis]+=delta;
      if(Math.abs(spacingValues(z).pair-value)<1e-6){found=true;break}
      t[axis]-=delta;
    }
    if(!found)return fail("Posuň díl blíž k sousednímu dílu a zkus to znovu.");
    if(z.mode==="reverse"){
      if(acrossRows(z))placeTurnedPair(z);
      else {
        const dx=z.parts[1].x-z.parts[0].x,dy=z.parts[1].y-z.parts[0].y;
        z.parts[0].x=(z.P+endExtra(z)-b.w-dx)/2;
        z.parts[0].y=(z.B-b.h-dy)/2;
        mirrorRow(z,0);
      }
    }else{
      if(z.autoP)matchCopies(z);
      if(z.autoB)z.B=centreSpacing(z,"y","h",bottom+c.b)+2*c.b+c.cutter*c.trim;
    }
  }
  const problem=validPlan(z)[0];
  if(problem||Math.abs(spacingValues(z)[key]-value)>1e-6)
    return fail((problem||"Mezeru nelze nastavit")+". Zkontroluj šířku pásu a krok.");
  remember(snapshot());
  manual=z;
  applyPlan();
  render();
  queueDraft();
}

// A pitch can be shorter than the envelope. Reserve the overhang only
// once per finite strip, never once for every repeat.
function endExtra(z){
  return Number.isFinite(z.endExtra)&&z.endExtra>0?z.endExtra:0;
}
function repeatPitch(z,requested){
  const shapes=z.parts.map(t=>partAt(t.a,t.x,t.y,t.flip));
  let gap=requested;
  if(gap==null){
    let nearest=Infinity;
    for(let i=0;i<shapes.length;i++)for(let j=0;j<i;j++)
      nearest=Math.min(nearest,separation(shapes[i].p,shapes[j].p));
    gap=Math.max(.001,bridgeLimit(z),Number.isFinite(nearest)?nearest:0);
  }
  let pitch=0;
  for(const a of shapes)for(const b of shapes){
    if(a.x+a.w+gap-b.x<=pitch)continue;
    pitch=Math.max(pitch,horizontalOffset(a.p,b.p,gap));
  }
  return pitch;
}
function matchCopies(z,requested){
  const pitch=repeatPitch(z,requested);
  if(!(pitch>0&&Number.isFinite(pitch)))throw Error("Nelze určit krok.");
  const span=centreSpacing(z,"x","w",0);
  z.P=pitch;
  z.endExtra=Math.max(0,span+Math.max(.001,bridgeLimit(z))-pitch);
  for(const t of z.parts)t.x+=(pitch+z.endExtra-span)/2;
}

function toggleGaps(enabled){
  const z=structuredClone(manual);
  z.autoP=enabled;
  if(enabled)matchCopies(z);
  remember(snapshot());
  manual=z;
  applyPlan();
  render();
  queueDraft();
}
