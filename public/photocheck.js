'use strict';
const referencePhoto='/assets/road-crew.jpg';
let photoTrial=null;
function sampleRibbon(){
 const strip=$('#sampleStrip'),a=project.zones[0].jobs[0];
 strip.hidden=!project.referenceDemo||!a;
 if(strip.hidden)return;
 const show=['Planner','Inspector','Vendor'].includes(role);
 strip.innerHTML=`<img src="${referencePhoto}" alt="Reference photograph of an asphalt crew"><div><b>${esc(a.site+' · '+a.name)} · ${esc(a.state)}</b>
 <p>${a.state==='Verified'?'Verified':a.updates?.length?a.updates.at(-1).percent+'% reported':'Demonstration'} · ${esc(rangeText(a))} · Reference photo</p></div>
 ${show?'<button class="primary" data-desk="photo">Verify a photo</button>':''}<button data-jump="${a.uid}">Open work</button>`;
}
function verificationPanel(inDialog=false){
 return `<div class="photoPage"><div class="flex between"><div>${inDialog?'':'<h2>Photo verification</h2>'}
 <p>Review the original beside the AI overlay. Check for people, vehicles, construction tools and signs of reuse.</p></div>
 <div class="flex"><button id="loadRoad">Use sample</button><button class="primary" id="chooseShot">Choose original photo</button><input type="file" hidden accept="image/jpeg,image/png,image/webp" id="localShot" aria-label="Original image"></div></div>
 <div class="switch35"><button aria-pressed="true" data-check-mode="one">Single photo</button><button aria-pressed="false" data-check-mode="two">Before and after</button></div>
 <section id="pairLab" hidden></section>
 <div id="singleLab"><p id="photostatus" role="status"></p><div id="photoOutput"></div></div>
 <p class="small">JPEG, PNG or WebP up to 15 MB. This check runs on your device. It does not submit photos, verify where they were taken or approve work.</p></div>`;
}
function photoResults(){
 const s=photoTrial,target=$('#photoOutput');
 if(!target||!s)return;
 const msg=$('#photostatus');msg.textContent=s.message;
 const img=s.image;
 if(!img){target.replaceChildren();return;}
 target.innerHTML=`<div class="reviewImages">
 <figure><figcaption><b>Original image</b><span>${img.naturalWidth} × ${img.naturalHeight}</span></figcaption><div id="rawShot"></div></figure>
 <figure><figcaption><b>AI overlay</b><span>YOLOv8n</span></figcaption><div id="markedShot">${s.error?'Analysis unavailable':s.results?'':'Analyzing the original…'}</div></figure>
 </div><div class="flex between sourceLine"><span>${s.file?'Local file · '+esc(s.file.name):'Training photo · <a href="https://commons.wikimedia.org/wiki/File:Road_Crew_Maintains_Asphalt.jpg" target="_blank" rel="noopener">Sgt. Christopher Ruano, 2014</a> · Different site'}</span>
 <a ${s.file?'download="original"':'target="_blank" rel="noopener"'} href="${esc(s.src)}">${s.file?'Save original':'View full resolution'}</a></div>`;
 $('#rawShot').append(img);
 if(!s.results)return;
 const canvas=document.createElement('canvas');
 const show=()=>Vision.draw(canvas,img,[...s.results,...(s.review.tools?.[0]||[]).map(o=>({...o,tool:true}))]);
 show();
 canvas.setAttribute('aria-label','YOLOv8 object boxes on a copy of the photo');canvas.setAttribute('role','img');
 $('#markedShot').replaceChildren(canvas);
 target.insertAdjacentHTML('beforeend',EvidenceAI.card({...s.review,images:[s.src]})+SiteReview.panel(s.review,['Photo']));
 SiteReview.bind(target,s.review,['Photo'],[img],show);
 const q=s.quality,list=s.results.slice().sort((a,b)=>b.score-a.score);
 const alerts=[];
 if(q.note!=='Usable contrast')alerts.push(q.note);
 if(q.width<320||q.height<240)alerts.push('Low image resolution');
 if(list.some(o=>o.label==='person')&&list.some(o=>['car','motorcycle','bus','truck'].includes(o.label)))alerts.push('People and vehicles in view. Check the work perimeter on site.');
 target.insertAdjacentHTML('beforeend',`<h3>Detected objects · ${list.length}</h3>
 <div class="objectsFound">${list.map(v=>'<span>'+esc(v.label)+' <strong>'+Math.round(v.score*100)+'%</strong></span>').join('')||'No supported objects detected.'}</div>
 <p>${alerts.length?esc(alerts.join(' · ')):'Usable image contrast'} · Light ${q.mean}/255 · Focus ${q.focus}</p>
 <p class="small">Percentages show the model’s confidence for each object. Check for missed objects and false detections. These results cannot confirm depth, compaction, authenticity or site safety.</p>`);
}
async function checkOriginal(file){
 if(file&&(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>15000000)){
  $('#photostatus').textContent='Choose a JPG, PNG or WebP under 15 MB.';return;
 }

 const s=photoTrial={file,src:referencePhoto,message:'Opening the original photo…'};
 photoResults();
 try{
  if(file){
   s.src=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
   });
   if(photoTrial!==s)return;
  }
  const img=new Image();img.alt='Original, no added annotations';img.src=s.src;
  await img.decode();if(photoTrial!==s)return;
  s.image=img;s.message='Running YOLOv8 locally…';photoResults();
  await loadBundle();
  if(photoTrial!==s)return;
  s.quality=await qualityCheck(s.src);
  s.results=await Vision.detect(s.src);
  s.review={sample:!file,results:[s.results],quality:[s.quality]};
  s.review.analysis=await EvidenceAI.inspect([s.src],msg=>{if(photoTrial===s&&$('#photostatus'))$('#photostatus').innerHTML=EvidenceAI.meter(msg)},!file,[file]);
  const prior=(project?.zones||[]).flatMap(z=>z.jobs.flatMap(j=>j.history.flatMap(r=>r.analysis?.prints||[])));
  s.review.prior=previousFeatures(s.review.analysis.prints||[],prior);
  s.message=file?'Local image · Analysis complete':'Example analysis · This photograph is not evidence for the Mumbai project.';
 }catch(e){
  s.error=true;s.message=s.image?'Could not run YOLOv8. Check your connection and reload the app.':'Unable to read this image. Select another file.';
 }
 if(photoTrial===s)photoResults();
}
function photoControls26(){
 pairControls35();
 $('#chooseShot').onclick=()=>$('#localShot').click();
 $('#localShot').onchange=e=>{const f=e.target.files[0];if(f)checkOriginal(f);};
 $('#loadRoad').onclick=()=>checkOriginal(null);
 if(photoTrial)photoResults();else checkOriginal(null);
}
function attachOverlay(d,root){
 if(!d?.results)return;
 const originals=[...root.querySelectorAll('.preview img')];
 const redraw=(canvas,img,i)=>Vision.draw(canvas,img,[...d.results[i],...(d.tools?.[i]||[]).map(o=>({...o,tool:true}))]);
 SiteReview.bind(root,d,reviewLabels,originals,()=>originals.forEach((img,i)=>{
  const layer=img.parentElement.querySelector('canvas');if(layer)redraw(layer,img,i);
 }));
 originals.forEach((img,i)=>{
  const box=img.parentElement,canvas=document.createElement('canvas');
  if(!d.results[i])return;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',img.alt+' with AI annotations');
  img.decode().then(()=>{
   if(!img.isConnected||!d.results?.[i])return;
   redraw(canvas,img,i);box.append(canvas);img.hidden=true;
   const options=document.createElement('div');options.className='photoModes';
   const source=d.rev&&!d.illustrated?'Unmarked preview':'Original';
   for(const [ai,name] of [[false,source],[true,'AI overlay']]){
    const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-pressed',String(ai));
    b.onclick=()=>{
     img.hidden=ai;canvas.hidden=!ai;
     for(const el of options.children)el.setAttribute('aria-pressed',String(el===b));
    };options.append(b);
   }
   box.after(options);
  }).catch(()=>{});
 });
}

