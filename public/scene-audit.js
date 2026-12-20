'use strict';
// Look for a rail with repeated alternating reflective and high-visibility
// stripes across adjacent scanlines. A candidate still needs human review.
function stripedBarrier(pixels,w,h){
 let prior=null,rows=0;
 for(let y=0;y<h;y++){
  let color=0,start=0,runs=[],best=null;
  for(let x=0;x<=w;x++){
   const k=4*(y*w+x),r=pixels[k],g=pixels[k+1],b=pixels[k+2];
   const next=x===w?0:r>140&&r>g*1.25&&r>b*1.6?1:
    Math.min(r,g,b)>160&&Math.max(r,g,b)-Math.min(r,g,b)<50?2:0;
   if(next===color)continue;
   const width=x-start;
   if(width>=3){
    if(!color||width>w*.22)runs=[];
    else{
     if(runs.at(-1)?.color===color)runs=[];
     runs.push({color,start,width});
     if(runs.length>4)runs.shift();
     const sizes=runs.map(v=>v.width);
     if(runs.length===4&&x-runs[0].start>=w*.16&&Math.max(...sizes)<=3*Math.min(...sizes))
      best={left:runs[0].start,right:x};
    }
   }
   start=x;color=next;
  }
  rows=best&&prior&&Math.abs(best.left-prior.left)<5&&Math.abs(best.right-prior.right)<5?rows+1:best?1:0;
  if(rows>=4)return true;
  prior=best;
 }
 return false;
}
// Relative inverse depth can flag perspective mismatches but has no metric
// units. A conservative warning suppresses comparisons across depth planes.
function compareReference(mm,unit,minimum,depth,points,w,h){
 if(unit==='%')return 'Compaction requires a density test. Use the recorded percentage.';
 if(!['mm','cm','m'].includes(unit))return 'Use a field instrument for this unit.';
 if(!Number.isFinite(mm))return '';
 if(depth){
  const sample=points.map(({x,y})=>depth.values[Math.min(depth.h-1,Math.floor(y*depth.h/h))*depth.w+Math.min(depth.w-1,Math.floor(x*depth.w/w))]);
  if(Math.max(...sample)-Math.min(...sample)>38)return 'AI depth varies across the points. Reframe with a parallel scale before comparison.';
 }
 const value=mm/{mm:1,cm:10,m:1000}[unit];
 return (depth?'Depth screened':'Scale only')+' · '+(value>=minimum?'At or above':'Below')+' contract minimum of '+minimum+' '+unit+'.';
}

const depthByPanel=new WeakMap();
function sceneOptions(record,job){
 const unit=job.unit||metrics[job.i][1];
 if(!record.images?.[2])return '';
 return `<details class="survey sceneAudit" data-unit="${esc(unit)}" data-minimum="${job.minimum}"><summary>AI scene review · Road mask and relative depth</summary>
 <p><b>${measurement(job)}</b> · ${esc(job.spec||job.name)}</p>
 <p>${unit==='%'?'Confirm compaction with the density test record.':'Run relative depth before using the ruler to flag possible perspective errors.'}</p>
 <p>${record.illustrated?'Practice illustration · Outputs have no field validity. ':''}Optional model downloads from Hugging Face. Image pixels stay in this browser. Results are temporary and do not approve work.</p>
 <div class="flex"><label>Image<select data-stage><option value="0">Before</option><option value="1">During</option><option value="2" selected>After</option></select></label>
 <button type="button" data-model="surface">Road mask · 4.4 MB</button>
 <button type="button" data-model="depth">Relative depth · 27 MB</button>
 <button type="button" data-scale>Measure with reference</button>
 <button type="button" data-cancel hidden>Cancel</button></div>
 <p role="status"></p><div data-result></div>
 <p class="small">Check barriers and material records separately. Use a calibrated depth gauge or density test for physical compliance.</p></details>`;
}
(()=>{
 const palette={0:[70,90,255],1:[0,200,140],4:[240,70,140],11:[255,177,24],12:[255,177,24]};
 function show(box,source,kind,{values,w,h}){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=source.naturalWidth;canvas.height=source.naturalHeight;
  const mask=document.createElement('canvas'),m=mask.getContext('2d');
  mask.width=w;mask.height=h;
  const pixels=m.createImageData(w,h);
  let road=0,fence=0;
  if(kind==='depth')depthByPanel.set(box,{values,w,h});
  values.forEach((v,i)=>{
   if(kind==='surface'){
    if(v===0)road++;
    if(v===4)fence++;
    if(palette[v])pixels.data.set([...palette[v],165],4*i);
   }else pixels.data.set([v,Math.round(v*.84),255-v,255],4*i);
  });
  m.putImageData(pixels,0,0);
  if(kind==='surface')ctx.drawImage(source,0,0);
  ctx.drawImage(mask,0,0,canvas.width,canvas.height);
  const label=kind==='surface'?'SegFormer · Blue road '+Math.round(100*road/values.length)+'% of frame · Green sidewalk · Amber person or rider. '+(fence>=values.length*.005?'Pink marks possible fencing. Confirm coverage on site.':'No clear fence mask. Check barriers on site.')+' Pixel share is not completed area.':
   'Depth Anything V2 · Yellow appears nearer, blue farther. Relative ordering within this photo only. No metric scale.';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);

  box.querySelector('[data-result]').replaceChildren(canvas);
  box.querySelector('[role=status]').textContent=label;
 }
 let cancel;
 document.addEventListener('change',e=>{
  if(!e.target.matches('.sceneAudit [data-stage]'))return;
  const box=e.target.closest('.sceneAudit');
  depthByPanel.delete(box);
  box.querySelector('[data-result]').replaceChildren();
  box.querySelector('[role=status]').textContent='';
 });
 document.addEventListener('click',async e=>{
  const btn=e.target.closest('.sceneAudit [data-model]');
  if(!btn)return;
  cancel?.();
  const box=btn.closest('.sceneAudit'),stage=box.querySelector('select'),status=box.querySelector('[role=status]');
  const img=box.parentElement.querySelectorAll('.preview img')[Number(stage.value)];
  const kind=btn.dataset.model,stop=box.querySelector('[data-cancel]');
  let worker,done=false;
  const controls=box.querySelectorAll('select,[data-model],[data-scale]');
  const observer=new MutationObserver(()=>{if(!box.isConnected)finish()});
  observer.observe(document.body,{subtree:true,childList:true});
  const timer=setTimeout(()=>finish('Model timed out. Retry or continue manual review.'),180000);
  function finish(message){
   if(done)return;
   done=true;clearTimeout(timer);observer.disconnect();worker?.terminate();
   cancel=null;stop.hidden=true;stop.onclick=null;
   controls.forEach(el=>el.disabled=false);
   if(message)status.textContent=message;
  }
  cancel=stop.onclick=()=>finish('Analysis cancelled.');
  controls.forEach(el=>el.disabled=true);stop.hidden=false;
  box.querySelector('[data-result]').replaceChildren();
  status.textContent='Loading model… You can continue reviewing the evidence.';
  const fail=()=>finish('Model unavailable. Check connectivity or continue manual review.');
  try{
   await img.decode();await loadBundle();await Vision.load();
   if(done)return;
   const size=kind==='depth'?392:512;
   const c=document.createElement('canvas');c.width=c.height=size;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0,size,size);
   const rgba=ctx.getImageData(0,0,size,size).data;
   worker=new Worker('/scene-worker.js');
   worker.onerror=fail;
   worker.onmessage=({data})=>{
    if(done)return;
    if(data.failed)return fail();
    if(data.running){status.textContent='Analyzing on device…';return}
    try{show(box,img,kind,data);finish()}catch{fail()}
   };
   worker.postMessage({kind,rgba,size,wasm:ort.env.wasm.wasmPaths['ort-wasm-simd.wasm']},[rgba.buffer]);
  }catch{fail()}
 });
})();

// An independent, user-calibrated estimate. Never populate the site record.
function referenceLength(points,mm){
 if(points.length!==4||!Number.isFinite(mm)||mm<=0)return null;
 const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const ref=length(points[0],points[1]),target=length(points[2],points[3]);
 if(ref<10||target<2)return null;
 const result=target*mm/ref;
 return Number.isFinite(result)?result:null;
}
document.addEventListener('click',async e=>{
 const control=e.target.closest('.sceneAudit [data-scale]');
 if(!control)return;
 const box=control.closest('.sceneAudit'),out=box.querySelector('[data-result]');
 const stage=box.querySelector('select').value;
 const img=box.parentElement.querySelectorAll('.preview img')[Number(stage)];
 const status=box.querySelector('[role=status]');
 try{await img.decode()}catch{status.textContent='Wait for the preview to load and retry.';return}
 if(!box.isConnected||stage!==box.querySelector('select').value||control.disabled)return;
 status.textContent='Use a visible ruler parallel to the target in the same plane. Perspective can distort this estimate.';
 out.innerHTML=`<label>Known length (mm)<input inputmode="decimal" type="text" autocomplete="off"></label>
 <p>Mark both ends of the ruler, then both ends of the target. Tap the image or move the crosshair with arrow keys and press Enter. Shift moves ten pixels.</p>
 <canvas tabindex="0" aria-label="Measure image. Arrows move, Enter marks a point."></canvas>
 <div class="flex"><button type="button" data-undo>Undo point</button><button type="button" data-clear>Clear</button></div>
 <p role="status"></p>`;
 const canvas=out.querySelector('canvas'),ctx=canvas.getContext('2d'),field=out.querySelector('input');
 const w=canvas.width=img.naturalWidth,h=canvas.height=img.naturalHeight;
 const cursor={x:Math.floor(w/2),y:Math.floor(h/2)},points=[];
 function draw(){
  ctx.drawImage(img,0,0);
  ctx.lineWidth=Math.max(2,w/230);
  points.forEach(({x,y},i)=>{
   ctx.fillStyle=ctx.strokeStyle=i<2?'#ffbd39':'#34e6ff';
   ctx.beginPath();ctx.arc(x,y,ctx.lineWidth*2,0,Math.PI*2);ctx.fill();
   if(i%2){ctx.beginPath();ctx.moveTo(points[i-1].x,points[i-1].y);ctx.lineTo(x,y);ctx.stroke()}
  });
  if(document.activeElement===canvas){
   const {x,y}=cursor,r=ctx.lineWidth*5;
   ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);
   ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);ctx.stroke();
  }
  const estimate=referenceLength(points,siteReading(field.value));
  out.querySelector('[role=status]').textContent=points.length<4?
   ['Mark ruler start','Mark ruler end','Mark target start','Mark target end'][points.length]:
   estimate==null?'Enter a positive length. Use at least 10 pixels for the ruler and 2 for the target.':
   'Photo estimate ≈ '+estimate.toFixed(1)+' mm · '+compareReference(estimate,box.dataset.unit,Number(box.dataset.minimum),depthByPanel.get(box),points,w,h)+' Confirm with an independent field reading.';
 }
 function mark(){if(points.length<4)points.push({...cursor});draw()}
 canvas.onclick=event=>{
  const rect=canvas.getBoundingClientRect();
  cursor.x=(event.clientX-rect.left)*w/rect.width;
  cursor.y=(event.clientY-rect.top)*h/rect.height;mark();
 };
 canvas.onkeydown=event=>{
  if(event.key==='Enter'){event.preventDefault();mark();return}
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(!dir)return;
  event.preventDefault();
  const step=event.shiftKey?10:1;
  cursor.x=Math.min(w-1,Math.max(0,cursor.x+dir[0]*step));
  cursor.y=Math.min(h-1,Math.max(0,cursor.y+dir[1]*step));draw();
 };
 canvas.onfocus=canvas.onblur=field.oninput=draw;
 out.querySelector('[data-undo]').onclick=()=>{points.pop();draw()};
 out.querySelector('[data-clear]').onclick=()=>{points.length=0;draw()};
 draw();
});
