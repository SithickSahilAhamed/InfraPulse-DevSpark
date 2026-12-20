'use strict';
// Construction indicators are advisory. They never change the work or payment gates.
const SiteReview=(()=>{
 const prompts={
  'shovel':'shovel','pickaxe':'pickaxe','hammer':'hammer','power drill':'power drill','jackhammer':'jackhammer',
  'wheelbarrow':'wheelbarrow','construction excavator':'excavator','road roller':'road roller','concrete mixer':'concrete mixer',
  'traffic cone':'traffic cone','construction barricade':'barricade','hard hat':'hard hat','reflective safety vest':'safety vest'
 };
 const vehicles=new Set(['truck','bus','motorcycle','car','bicycle']);
 const plant=new Set(['excavator','road roller','concrete mixer']);
 const safety=new Set(['hard hat','safety vest','traffic cone','barricade']);
 const countList=items=>{
  const names=new Map();
  for(const {label} of items)names.set(label,(names.get(label)||0)+1);
  return Array.from(names,([name,n])=>n+' × '+name).join(', ');
 };
 // A display threshold for triage only. The model score is not a calibrated probability.
 const weak=o=>o.score<.25;
 function describe(boxes,extra){
  const candidates=(extra||[]).filter(o=>!weak(o));
  const people=boxes.filter(x=>x.label==='person'),traffic=boxes.filter(x=>vehicles.has(x.label));
  const machinery=candidates.filter(x=>plant.has(x.label)),protection=candidates.filter(x=>safety.has(x.label));
  const tools=candidates.filter(x=>!plant.has(x.label)&&!safety.has(x.label));
  const bright=people.filter(p=>p.bright).length;
  let status='Construction activity unclear';
  if(tools.length||machinery.length)status=people.length?'People and possible construction equipment':'Possible construction equipment';
  else if(protection.length||bright&&traffic.length)status='Possible work zone · check the scene';
  else if(people.length||traffic.length)status='People or traffic alone cannot confirm construction';
  return {people:people.length,bright,traffic:countList(traffic),tools:countList(tools),plant:countList(machinery),safety:countList(protection),status};
 }
 function normalise(boxes,w,h){
  const kept=[];
  const clamp=n=>Math.max(0,Math.min(1,n));
  for(const obj of boxes.filter(o=>Number.isFinite(o?.score)).sort((a,b)=>b.score-a.score)){
   if(!Object.hasOwn(prompts,obj.label)||!(obj.score>=.12&&obj.score<=1)||!obj.box)continue;
   const {xmin,ymin,xmax,ymax}=obj.box;
   if(![xmin,ymin,xmax,ymax].every(Number.isFinite))continue;
   const x=clamp(xmin)*w,y=clamp(ymin)*h,r=clamp(xmax)*w,b=clamp(ymax)*h;
   const area=(r-x)*(b-y);
   if(r<=x||b<=y||area<.00025*w*h||area>.98*w*h)continue;
   if(kept.some(k=>{
    const overlap=Math.max(0,Math.min(k.r,r)-Math.max(k.x,x))*Math.max(0,Math.min(k.b,b)-Math.max(k.y,y));
    return overlap/(area+(k.r-k.x)*(k.b-k.y)-overlap)>.5;
   }))continue;
   kept.push({label:prompts[obj.label],score:obj.score,x,y,r,b});
   if(kept.length===24)break;
  }
  return kept;
 }
 function integrity(d,i){
  if(d.illustrated||d.sample)return d.sample?'Sample photograph':'Practice illustration';
  const s=d.stamps?.[i];
  if(s?.geo?.source==='camera'){
   if(s.pending)return 'Camera · server receipt pending';
   if(!s.signature&&!d.fingerprints?.[i])return 'Camera · device record only';
   return (s.geo.offline?'Offline camera':'Camera')+' · '+(d.fingerprints?.[i]?'receipt matched':'receipt issued')+' · '+(s.geo.ok?'inside zone':'location uncertain');
  }
  return d.rev?'Uploaded preview · origin unknown':'File · origin unknown';
 }
 function panel(d,names,print=false){
  const rows=d.results.map((group,i)=>{
   const scan=d.tools?.[i],e=describe(group,scan),unknown=scan?(scan.some(weak)?'No clear match':'None detected'):'Not scanned';
   return `<section class="sceneStage"><div class="sceneHeading"><b>${esc(names[i])}</b><span>${esc(integrity(d,i))}</span></div>
    <p>${d.illustrated?'Illustration · no site conclusion':esc(e.status)}</p>
    <dl><dt>People</dt><dd>${e.people}${e.bright?' · '+e.bright+' with bright orange or yellow areas':''}</dd>
    <dt>Vehicles</dt><dd>${esc(e.traffic||'None detected')}</dd>
    <dt>Tools</dt><dd>${esc(e.tools||unknown)}</dd>
    <dt>Machinery</dt><dd>${esc(e.plant||unknown)}</dd>
    <dt>Safety items</dt><dd>${esc(e.safety||unknown)}</dd></dl>
    ${scan?.length?'<small>Candidate scores · '+esc(scan.map(o=>o.label+' '+Math.round(o.score*100)+'%'+(weak(o)?' (weak, excluded)':'')).join(' · '))+'</small>':''}</section>`;
  }).join('');
  const scanned=d.tools?.length===names.length;
  return `<section class="siteReview"><div class="flex between"><h3>Construction photo review</h3><small>${scanned?'YOLOv8 + OWL-ViT':'YOLOv8'}</small></div>
   <div class="sceneStages">${rows}</div>
   <p class="sourceCheck" role="status">${d.illustrated?'Sample images are excluded from originality checks.':''}</p>
   ${!print&&!d.illustrated&&!scanned?`<div class="scanLine"><button type="button" class="primary" data-tool-scan>Scan tools & machinery</button>
    <small>Optional local analysis · downloads a 155 MB model plus runtime on first use. Photos stay on this device during analysis.</small></div>
    <p role="status" class="scanStatus"></p>`:''}
   <small>${scanned?'Amber boxes show possible matches. Scores below 25% are excluded from counts. ':''}Counts are per image. Confirm workers, tools and protective equipment visually. Neither the scene nor a file fingerprint proves authenticity.</small></section>`;
 }
 async function digest(src){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function compare(d,images,target){
  if(d.illustrated||d.sample){target.textContent=d.sample?'Sample photo · no project origin claim.':'Sample images are excluded from originality checks.';return;}
  try{
   if(!images.length||images.length!==d.results.length||images.some(src=>!src.startsWith('data:image/')))throw Error('No original data');
   const previous=new Set();
   for(const z of project.zones)for(const j of z.jobs)for(const rev of j.history||[]){
    if(rev===d)continue;
    for(const hash of rev.fingerprints||[])if(hash)previous.add(hash);
    for(const src of rev.images||[])if(src?.startsWith('data:image/'))previous.add(src);
   }
   const matches=[],seen=new Set();
   for(let i=0;i<images.length;i++){
    const src=images[i],hash=await digest(src);
    if(d.fingerprints?.[i]&&hash!==d.fingerprints[i])matches.push('Image '+(i+1)+' differs from its saved fingerprint');
    if(seen.has(hash))matches.push('Repeated image in this set');
    else if(previous.has(hash)||previous.has(src))matches.push('Image '+(i+1)+' matches prior evidence');
    seen.add(hash);
    const q=d.quality?.[i];
    if(!q?.signature||!q.grid)continue;
    for(const old of d.quality.slice(0,i)){
     if(!old?.signature||!old.grid)continue;
     const bits=[...q.signature].filter((v,k)=>old.signature[k]!==v).length;
     if(bits<=3&&q.grid.reduce((s,x,k)=>s+Math.abs(x-old.grid[k]),0)/64<6)matches.push('Nearly identical stages');
    }
   }
   target.textContent=matches.length?[...new Set(matches)].join(' · '):'No exact match in the available images and fingerprints. Resized or edited copies can be missed.';
   target.classList.toggle('reviewFlag',!!matches.length);
  }catch{target.textContent='File comparison unavailable.';}
 }
 function runWorker(worker,img,progress){
  return new Promise((resolve,reject)=>{
   const canvas=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight;
   const scale=Math.min(1,1100/Math.max(w,h));
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const rgb=new Uint8ClampedArray(canvas.width*canvas.height*3);
   for(let i=0,k=0;i<rgba.length;i+=4){rgb[k++]=rgba[i];rgb[k++]=rgba[i+1];rgb[k++]=rgba[i+2];}
   const timer=setTimeout(()=>reject(Error('timeout')),180000);
   const fail=()=>{clearTimeout(timer);reject(Error('unavailable'));};
   worker.onerror=fail;worker.onmessageerror=fail;
   worker.onmessage=({data})=>{
    if(data.failed)return fail();
    if(data.ready)return progress('Checking the photo…');
    if(data.progress!==undefined)return progress('Loading tool model · '+data.progress+'%');
    if(!Array.isArray(data.boxes))return fail();
    clearTimeout(timer);resolve(normalise(data.boxes,w,h));
   };
   worker.postMessage({width:canvas.width,height:canvas.height,pixels:rgb.buffer,labels:Object.keys(prompts)},[rgb.buffer]);
  });
 }
 function bind(root,d,names,imgs,draw){
  const wrap=root.querySelector('.siteReview');
  if(!wrap)return;
  const inputs=imgs.map(im=>im.src);
  compare(d,inputs,wrap.querySelector('.sourceCheck'));
  if(imgs.length!==names.length){
   wrap.querySelector('.scanLine')?.remove();return;
  }
  const btn=wrap.querySelector('[data-tool-scan]');
  if(!btn)return;
  const message=wrap.querySelector('.scanStatus');
  btn.onclick=async()=>{
   if(btn.disabled)return;
   btn.disabled=true;message.textContent='Loading the construction tool model…';
   const results=d.results;
   let worker;
   try{
    worker=new Worker('/tool-scan.js',{type:'module'});
    const scans=[];
    for(const [i,img] of imgs.entries()){
     await img.decode();
     if(!wrap.isConnected||d.results!==results)return;
     scans.push(await runWorker(worker,img,txt=>{message.textContent=names[i]+' · '+txt;}));
    }
    if(!wrap.isConnected||d.results!==results)return;
    d.tools=scans;
    const panelRoot=wrap.closest('.pairResults35,#singleLab,#view')||root;
    const findings=panelRoot.querySelector('[data-stage-checks]');
    if(findings)findings.innerHTML=EvidenceAI.findings(d,d.activity?{name:d.activity}:jobs?.[role==='Inspector'?review:current]);
    if(!d.rev&&role==='Vendor'&&jobs[current]?.draft===d)save();
    draw(scans);
    wrap.outerHTML=panel(d,names);
    compare(d,inputs,root.querySelector('.siteReview .sourceCheck'));
   }catch{
    message.textContent='Tool scan unavailable. Check connectivity and device memory, then retry. Tool presence needs manual review.';
    btn.disabled=false;
   }finally{worker?.terminate();}
  };
 }
 return {panel,bind,normalise,describe,integrity,compare};
})();
