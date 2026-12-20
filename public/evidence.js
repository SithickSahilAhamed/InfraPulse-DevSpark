'use strict';
const EvidenceAI=(()=>{
 const exact=images=>new Set(images.map(s=>s.slice(s.indexOf(',')+1))).size!==images.length;
 async function inspect(images,progress,sample=false,files=[]){
  if(sample||exact(images))return {};
  const declared=[],gps=[],frames=[];
  for(const [i,src] of images.entries()){
   const im=new Image();im.src=src;await im.decode();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
   const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0,640,640);
   frames.push(ctx.getImageData(0,0,640,640));
   const head=src.split(',')[1];
   declared.push(/trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|C2PA.*generativeAI/i.test(atob(head.slice(0,262144))));
   try{
    const point=await exifr.gps(files[i]||src);
    if(Number.isFinite(point?.latitude)&&Number.isFinite(point?.longitude)&&zone){
     gps.push({i,inside:distance(zone,{lat:point.latitude,lon:point.longitude})<=zone.radius});
    }
   }catch{}
  }
  progress('Matching views with OpenCV…');
  return new Promise(resolve=>{
   let worker,timer;
   function finish(data={}){
    clearTimeout(timer);worker?.terminate();resolve({...data,declared,gps});
   }
   try{
    worker=new Worker('/evidence-worker.js');
    timer=setTimeout(()=>finish(),120000);
    worker.onerror=()=>finish();
    worker.onmessage=({data})=>{
     if(data.step)progress(data.step);
     if(data.result)finish(data.result);
    };
    worker.postMessage({images:frames,wasm:ort.env.wasm.wasmPaths['ort-wasm-simd.wasm']},frames.map(f=>f.data.buffer));
   }catch{finish()}
  });
 }
 function findings(record,job){
  if(record.illustrated||record.sample)return '';
  const rows=stageFindings(record,job);
  return '<div class="eOrigin"><b>Stage checks · '+esc(job?.name||record.activity||'Site review')+'</b>'+
   rows.map(r=>'<p><strong>'+r.stage+'</strong> · '+esc(r.note)+'</p>').join('')+
   '<small>Object matches are cues for inspection. Confirm measurements independently.</small></div>';
 }
 function card(record,job){
  const analysis=record.analysis||{};
  const report=record.assessment||workReview(record,job,exact(record.images));
  const suspect=report.flagged||report.decision==='Rejected';
  const gps=analysis.gps||[];
  const meta=gps.length?gps.map(g=>('Image '+(g.i+1)+(g.inside?' inside':' outside')+' selected zone')).join(' · ')+'. Editable file tags need corroboration.':'No verified file location metadata.';
  const names=record.images.length===3?['Before','During','After']:record.images.length===2?['Before','After']:['Image'];
  const scores=(analysis.scores||[]).map((n,i)=>Number.isFinite(n)?names[i]+' '+(100*n).toFixed(1)+'%':'').filter(Boolean);
  return `<section class="evidenceReview">
   <div class="flex between"><strong>Evidence review</strong><span class="eTag" data-state="${report.decision==='Rejected'?'Fail':''}">${report.decision}</span></div>
   <p>${esc(report.reason)}</p>
   <div class="eOrigin ${suspect?'eWarn':''}"><b>AI image screening</b><p>${esc(report.origin)}</p>
   ${scores.length?'<small>YOLO26 synthetic class scores · '+scores.join(' · ')+'. Experimental, uncalibrated. These scores cannot prove authorship.</small>':''}</div>
   <div data-stage-checks>${findings(record,job)}</div>
   ${report.rows.map(row=>`<div class="eCriterion"><strong>${esc(row.label)}</strong><span class="eTag" data-state="${row.status}">${row.status}</span><small>${esc(row.reason)}</small></div>`).join('')}
   ${!record.rev&&!record.illustrated?'<p class="small">'+esc(meta)+'</p>':''}
   <small>YOLOv8 · ${analysis.cv?'OpenCV ORB':'Alignment unavailable'} · Advisory checks only · <a href="/assets/Evidence-NOTICES.txt" target="_blank" rel="noopener">Models and source</a></small>
  </section>`;
 }
 function meter(text){
  // Only report completed inference stages, never a time estimate.
  const match=text.match(/Checking image origin · (\d+) of (\d+)/);
  const attrs=match?' max="'+match[2]+'" value="'+(Number(match[1])-1)+'"':'';

  return '<div class="eBusy"><progress'+attrs+' aria-label="Analysis in progress"></progress><span role="status">'+esc(text)+'</span></div>';
 }
 function copilot(){
  const host=$('#copilot');
  if(!host)return;
  const j=jobs[review],r=j.history.at(-1),tips=[];
  const value=siteReading($('#measured').value);
  if(!Number.isFinite(value)||value<j.minimum||value>((j.unit||metrics[j.i][1])==='%'?100:1000000))tips.push('Check the field reading against '+measurement(j)+'.');
  if(j.checks.some((_,i)=>!$('#check'+i).checked))tips.push('Confirm both inspection records.');
  if($('#safetyReview')&&!$('#safetyReview').checked)tips.push('Confirm safety and review all stages.');
  if($('#offlineChecked')&&!$('#offlineChecked').checked)tips.push('Verify delayed capture times.');
  if($('#reuseNote')&&$('#reuseNote').value.trim().length<8)tips.push('Record the source of your independent checks.');
  if(r.screen?.pass===false)tips.push('Replace weak images before verification.');
  if(r.assessment?.flagged)tips.push('Check the original files for synthetic content before signing.');
  host.innerHTML='<b>InfraPulse Copilot</b><p>'+(tips.join(' ')||'Checklist complete. Confirm the report against site records before signing.')+'</p>';
 }
 document.addEventListener('input',e=>{if(e.target.closest('#view')&&$('#copilot'))copilot()});
 document.addEventListener('click',e=>{
  if(!e.target.closest('[data-advice]'))return;
  const r=jobs[review]?.history.at(-1);
  if(!r)return;
  const report=r.assessment||workReview(r,jobs[review]);
  const promptText=$('#questionAI').value.trim();
  const rows=report.rows.filter(row=>promptText.toLowerCase().split(/\W+/).some(word=>word.length>3&&row.label.toLowerCase().includes(word)));
  $('#answerAI').textContent=/fake|synthetic|origin|generated/i.test(promptText)?report.origin:
   (rows.length?rows:report.rows.filter(x=>x.status!=='Pass')).map(row=>row.label+' · '+row.reason).join(' ');
 });
 return {inspect,findings,card,meter,copilot,exact};
})();
