'use strict';
async function qualityCheck(src){
 const image=new Image();image.src=src;await image.decode();
 const c=document.createElement('canvas');c.width=c.height=192;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,192,192);
 const data=ctx.getImageData(0,0,192,192).data,y=new Float32Array(192*192),grid=Array(64).fill(0);
 let sum=0,squares=0,focus=0;
 for(let k=0;k<y.length;k++){
  const i=k*4,v=data[i]*.299+data[i+1]*.587+data[i+2]*.114;
  y[k]=v;sum+=v;squares+=v*v;grid[Math.floor(k/4608)*8+Math.floor(k%192/24)]+=v/576;
 }
 for(let r=1;r<191;r++)for(let col=1;col<191;col++){
  const i=r*192+col;
  focus+=(4*y[i]-y[i-1]-y[i+1]-y[i-192]-y[i+192])**2;
 }
 focus=Math.round(focus/36100);
 const mean=Math.round(sum/y.length),contrast=Math.round(Math.sqrt(Math.max(0,squares/y.length-(sum/y.length)**2)));
 const signature=grid.map((v,i)=>v>grid[i%8===7?i-1:i+1]?'1':'0').join('');
 const note=contrast<2?'Uniform · replace image':mean<40?'Dark · brighten the scene':mean>222?'Overexposed · reduce glare':focus<20?'Possible blur · refocus':'Usable contrast';
 return {barrier:stripedBarrier(data,192,192),regions:surfaceRegions(y),blank:contrast<2,mean,contrast,focus,note,width:image.width,height:image.height,signature,grid:grid.map(v=>Math.round(v))};
}
async function getFix(z,allowOutside=false){
 if(!navigator.geolocation)throw Error('GPS unavailable. Enable browser location access.');
 const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(Error('Location unavailable. Allow precise location and retry.')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}));
 const g={lat:pos.coords.latitude,lon:pos.coords.longitude,accuracy:pos.coords.accuracy,at:new Date(pos.timestamp).toISOString()};
 const m=distance(z,g),msg=Math.round(m)+' m from centre · ±'+Math.ceil(g.accuracy)+' m accuracy';
 if(!Number.isFinite(m)||!Number.isFinite(g.accuracy))throw Error('Set a valid site location and try again.');
 if(m+g.accuracy>z.radius&&allowOutside)return {...g,metres:m,ok:false,msg:'Outside or uncertain · '+msg};
 if(m+g.accuracy>z.radius)throw Error('GPS outside or too uncertain for the '+z.radius+' m boundary. '+msg);
 return {...g,metres:m,ok:true,msg:'Inside zone · '+msg};
}
async function locate(){
 const z=zone,j=jobs[current],d=j.draft;
 if(role!=='Vendor'||!active(j)||!z.strict||d.busy)return;
 d.geo=null;notice('Checking device location…');
 try{const g=await getFix(z);d.geo=g;if(jobs[current]===j)update(g.msg);}
 catch(e){if(jobs[current]===j)update(e.message,true);}
}
async function sealImage(j,d,side,file){
 if(side&& !d.stamps?.[side-1])throw Error('Collect the earlier stages first.');
 const z=zone;
 const [geo,jpeg]=await Promise.all([getFix(z),compressField(file)]);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(jpeg))),n=>n.toString(16).padStart(2,'0')).join('');
 let proof;
 try{
  if(!navigator.onLine)throw Error('Offline');
  proof=await requestTeam({op:'capture',zone:j.site,i:j.i,side,geo,digest});
 }catch(err){
  if(err.status)throw err;
  proof={pending:true,at:stamp(),geo,digest};
 }
 d.geo=geo;d.stamps??=[];d.previews??=[];
 d.stamps[side]=proof;d.previews[side]=jpeg;
 for(let k=side+1;k<3;k++){d.stamps[k]=null;d.previews[k]=null;d.images[k]=null;d.times[k]=null;}
 return proof.at;
}
const reviewLabels=['Before','During','After'];
function screenCard(r){
 if(!r?.screen)return '';
 const s=r.screen;
 const panels=s.regions.map(region=>`<div class="diffMini"><strong>${region.pair}</strong><span>${region.change}% brightness change</span><div class="heat" aria-label="${region.cells.length} darker areas">${Array.from({length:64},(_,i)=>'<span class="'+(region.cells.includes(i)?'heatOn':'')+'"></span>').join('')}</div></div>`).join('');
 return `<section class="screenCard">${r.reuseNote?'<p class="reviewFlag">Original file check · '+esc(r.reuseNote)+'</p>':''}${r.stamps?.some(t=>t?.geo?.offline)?'<p class="reviewFlag">Delayed upload · Offline capture times are reported by the device. Receipts show sync times.</p>':''}<div class="flex between"><div><b>Evidence quality · ${r.illustrated?'Rehearsal':'Photo screening'}</b>
 <p>Threshold 85/100 · Each stage ≥ 60 · Photo usability only</p><p>${esc(s.recommendation)}</p></div><strong class="screenScore ${s.pass?'ok':'attention'}">${s.score}/100</strong></div>
 <div class="stageScores">${s.scores.map((v,i)=>`<div><b>${reviewLabels[i]} · ${v}</b><progress max="100" value="${v}"></progress>${r.quality?.[i]?`<small>Light ${r.quality[i].mean} · Focus ${r.quality[i].focus}</small>`:''}</div>`).join('')}</div>
 ${r.quality?.some(v=>typeof v.barrier==='boolean')?'<p class="small">Striped barricade check · '+r.quality.map((v,i)=>reviewLabels[i]+' '+(v.barrier?'possible match':'unconfirmed')).join(' · ')+'. Verify placement, gaps and crew protection on site.</p>':''}
 ${[...s.findings,...s.warnings].map(w=>'<p class="reviewFlag">'+esc(w)+'</p>').join('')}
 <details><summary>Compare stages & see score rules</summary><div class="changeGrid">${panels}</div>
 <p class="small">Orange cells mark areas that darkened by over 55 grayscale levels. Lighting and camera angle can produce the same change as damage. YOLOv8 flags visible people near traffic in the same frame for review. Inspect potential defects on site.</p>
 <p class="small">Each stage starts at 100. Subtract 35 for extreme exposure, 35 for low focus, 20 for low contrast and 20 for small photos. The rounded average must reach 85, with every stage at least 60. Similar stages need human review. This measures photo usability only.</p></details>
 ${r.fingerprints?.some(Boolean)?`<details><summary>Photo receipts · SHA-256</summary>${r.fingerprints.map((f,i)=>`<p class="digest"><b>${reviewLabels[i]}</b> · ${r.stamps?.[i]?istDate(r.stamps[i].at)+' · '+esc(r.stamps[i].geo.msg):'No location receipt'}<br>${esc(f||'Illustration')}</p>`).join('')}</details>`:''}
 </section>`;
}
function saveLocalFile(name,type,data){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([data],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
async function inspectionFile(j,r){
 let images='';
 if(r.images){
  for(const [i,src] of r.images.entries()){
   const im=new Image();im.src=src;await im.decode();
   const canvas=document.createElement('canvas');Vision.draw(canvas,im,[...r.results[i],...(r.tools?.[i]||[]).map(o=>({...o,tool:true}))]);
   if(i===2){const ctx=canvas.getContext('2d');ctx.strokeStyle='#ffb122';ctx.lineWidth=3;for(const b of r.quality[i].regions||[])ctx.strokeRect(b.x*canvas.width/192,b.y*canvas.height/192,b.w*canvas.width/192,b.h*canvas.height/192);}
   images+=`<figure><b>${reviewLabels[i]}</b><img src="${canvas.toDataURL('image/jpeg',.82)}" alt="${reviewLabels[i]}"><figcaption>${esc(r.quality[i].note)} · ${istDate(r.times[i])}</figcaption></figure>`;
  }
 }
 const html=`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Inspection · ${esc(j.name)}</title>
 <style>body{font:15px/1.5 system-ui;color:#19344f;max-width:960px;margin:32px auto;padding:0 18px}h1{border-bottom:3px solid #087d66}small{display:block}figure{margin:4px}img{width:100%;display:block}.sceneStage{break-inside:avoid}.sceneStage dt{font-weight:600}.sceneHeading span{display:block;font-size:13px}.sceneStages,.figures,.stageScores,.changeGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.screenCard{background:#eff6f8;padding:16px;break-inside:avoid}.screenScore{font-size:26px}.reviewFlag{color:#934b0a}.digest{overflow-wrap:anywhere}.heat{display:none}progress{max-width:100%;display:block}@media(max-width:590px){.figures,.stageScores,.changeGrid{display:block}}@media print{button{display:none}}</style>
 <body><b>InfraPulse · Inspection record · ${project.rehearsal?'Rehearsal':'Field'} · Simulation</b><h1>${esc(project.name)}</h1>
 <h2>${esc(j.site+' · '+j.name+' · '+j.vendor)}</h2><p>Revision ${r.rev} · ${esc(r.outcome)} · ${istDate(r.at)}<br>${slot(j)} · ${esc(j.spec)}<br>Required · ${measurement(j)} · Recorded · ${r.value??'Pending'} ${esc(j.unit||'')}</p>
 <p>${esc(r.geo?.msg||'No GPS confirmation')} · ${r.safety?'Inspector safety review recorded':'Safety review unconfirmed'}</p>
 <div class="figures">${images}</div>${r.results?SiteReview.panel(r,reviewLabels,true):''}${r.images?.map((_,i)=>captureInfo(r,i)).join('')||''}<p>${(r.quality?.[2]?.regions||[]).map(b=>surfaceName(j.name,b)).join(' · ')} · Orange boxes are advisory contrast checks only.</p><p>${esc(Vision.summary(r.results))}</p>
 ${screenCard(r).replaceAll('<details>','<details open>')||'<p>Legacy evidence · No screening score</p>'}
 <p>${r.decision?esc(r.by+' · '+istDate(r.decision)+' · '+r.reason):'Awaiting inspector'}</p>
 <p>Private report. Evidence scoring and visual alerts are advisory. No financial or engineering authorization.</p></body></html>`;
 saveLocalFile('InfraPulse-'+j.site+'-'+j.uid.slice(0,7)+'-R'+r.rev+'.html','text/html;charset=utf-8',html);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-record]');if(!b||!shared)return;
 const {j}=findPackage(b.dataset.record),r=j?.history[b.dataset.rev-1];
 if(!r)return;
 b.disabled=true;try{await inspectionFile(j,r);}catch{notice('Could not prepare report. Retry after the photos load.',true);}finally{b.disabled=false;}
});
function reportButton(j,r){return `<button class="text" data-record="${esc(j.uid)}" data-rev="${r.rev}">Download inspection report</button>`;}

// Only an explicit action saves a local draft. A pending offline fix is encrypted until the draft is removed.
const fieldDraftId=j=>['ip.stage',project.id,j.vendorId,j.uid,j.history.length+1].join('.');
function removeFieldDraft(j){try{localStorage.removeItem(fieldDraftId(j));}catch{}}
function draftControls(j){
 let saved=false;
 try{saved=!!localStorage.getItem(fieldDraftId(j));}catch{}
 const d=j.draft;
 return `<div class="note blue"><b>Continuing another day?</b><p>Save unsubmitted stages here before refreshing or signing out. Submitted evidence is saved to the project automatically.</p><p>${d.stamps?.some(t=>t?.pending)?'<b>Waiting for receipt sync. Keep this page open or restore the draft within seven days.</b> ':''}Save compressed photos, receipts and pending offline GPS readings on this browser. Use the same vendor link to restore them. Submit or delete to remove this browser’s copy. Use a private device.</p>
 <div class="flex"><button type="button" data-stage-action="save" ${d.busy||!d.images[0]||!d.stamps?.[0]?'disabled':''}>Save on this device</button>
 ${saved?'<button type="button" data-stage-action="restore" '+(d.busy||d.images.some(Boolean)?'disabled':'')+'>Restore saved stages</button><button type="button" data-stage-action="delete">Delete saved copy</button>':''}</div></div>`;
}
async function stageKey(){
 const buffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ip.local.v16/'+shared.key));
 return crypto.subtle.importKey('raw',buffer,'AES-GCM',false,['encrypt','decrypt']);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-stage-action]');
 if(!b||!shared||role!=='Vendor'||!zone.strict)return;
 const j=jobs[current],d=j.draft,action=b.dataset.stageAction;
 if(d.busy||!active(j))return;
 const id=fieldDraftId(j),display=(msg,error=false)=>{if(jobs[current]===j)update(msg,error);};
 if(action==='delete'){removeFieldDraft(j);display('Saved draft cleared. Current photos stay in this tab.');return;}
 b.disabled=true;
 try{
  const key=await stageKey(),aad=new TextEncoder().encode(id);
  if(action==='save'){
   const images=d.images.map((img,i)=>img&&d.stamps?.[i]?d.previews[i]:null);
   const data=new TextEncoder().encode(JSON.stringify({images,stamps:d.stamps,times:d.times}));
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,data));
   let bytes='';for(let k=0;k<cipher.length;k+=16384)bytes+=String.fromCharCode(...cipher.subarray(k,k+16384));
   localStorage.setItem(id,JSON.stringify({iv:[...iv],data:btoa(bytes)}));
   display('Saved on this device. Save again after adding another stage.');
  }else if(action==='restore'&&!d.images.some(Boolean)){
   const saved=JSON.parse(localStorage.getItem(id));
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(saved.iv),additionalData:aad},key,Uint8Array.from(atob(saved.data),s=>s.charCodeAt(0)));
   const {images,times,stamps}=JSON.parse(new TextDecoder().decode(plain));
   if(d.busy||d.images.some(Boolean))return;
   Object.assign(d,draft(),{images,times,stamps,previews:images.slice(),geo:null,screen:null});
   display('Draft restored. Complete all stages, check your location and run YOLOv8 again.');
  }
 }catch{display('Local draft unavailable. Check this browser’s storage and use the same vendor link.',true);}
 finally{b.disabled=false;}
});
