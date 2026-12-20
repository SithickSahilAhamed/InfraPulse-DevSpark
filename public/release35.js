'use strict';
// An independent, rewindable run of the server's domain rules.
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-tour]'))return;
 const dialog=document.createElement('dialog');dialog.id='tour35';dialog.setAttribute('aria-label','Guided project demo');
 document.body.append(dialog);
 dialog.innerHTML=`<div class="flex between"><b>InfraPulse &nbsp; / &nbsp; Guided demo</b><button id="exit35">Exit demo</button></div>
 <div id="tourBody" aria-live="polite"></div>`;
 dialog.showModal();dialog.onclose=()=>dialog.remove();
 $('#exit35').onclick=()=>dialog.close();
 const host=$('#tourBody');let data,index=0;
 async function load(days){
  host.textContent='Running the Fort Road scenario…';data=null;
  try{data=await requestTeam({op:'walkthrough',days},'');paint();}
  catch{host.innerHTML='<p>Could not load the project demo.</p><button id="retryDemo">Try again</button>';host.querySelector('button').onclick=()=>load(days);}
 }
 const current=()=>data.frames[index];
 function paint(){
  if(!dialog.open)return;
  const f=current(),n=data.frames.length,last=index===n-1;
  const day=s=>new Date(s).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short'});
  host.innerHTML=`<div class="tourMeter"><div style="width:${100*(index+1)/n}%"></div></div>
  <div class="tourHero"><div><b>${esc(f.actor)} &nbsp; / &nbsp; ${index+1} of ${n}</b><h2>${esc(f.title)}</h2><p>${esc(f.body)}</p></div>
  <img src="${roadScene(index<4?-1:index<7?2:3,index>=6,'A1')}" alt="Illustrated work zone"></div>
  <div class="tourNav"><button id="previous35" ${index?'':'disabled'}>Back</button>
  <select aria-label="Demo step" id="step35">${data.frames.map((m,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+(i+1)+' · '+esc(m.title)+'</option>').join('')}</select>
  <button id="next35" class="primary">${last?'Restart demo':'Next step'}</button></div>
  <div class="flex between"><b>Fort Road Renewal · Mumbai · A1</b>
  <label class="delay35">Rain delay <select id="rain35">${[1,2,3,5,7,14].map(d=>'<option value="'+d+'" '+(data.days===d?'selected':'')+'>'+d+' day'+(d===1?'':'s')+'</option>').join('')}</select></label></div>
  <div class="tourJobs">${f.jobs.map((j,i)=>`<article class="${i===f.i?'selected':''}"><b>${esc(j.name)}</b><small>${esc(j.vendor)} · ${day(j.start)} – ${day(j.end)}</small>
  <div class="flex">${coloured(j.state)}<span>${j.score!=null?'R'+j.revision+' · '+j.score+'/100':j.progress+'% logged'}</span></div>
  <small>${cash(j.amount)} · ${esc(j.gate)}</small></article>`).join('')}</div>
  <p class="tourWalk">${f.transfers.map((t,i)=>'Handover '+(i+1)+' · '+esc(t.certificate||t.state)).join(' &nbsp; / &nbsp; ')} &nbsp; / &nbsp; ${f.open} open reports</p>
  ${deskTiles([['Escrow deposit',cash(f.escrow.deposited)],['Released',cash(f.escrow.spent)],['Retained',cash(f.escrow.reserved)],['Available',cash(f.escrow.available)]])}
  <p class="log35"><b>${esc(f.event)}</b> · ${esc(f.detail)}</p>
  <small>Isolated scenario with fictional measurements, approvals and payments. Your shared project stays unchanged.</small>`;
  $('#next35').onclick=()=>go(last?0:index+1);
  $('#previous35').onclick=()=>go(index-1);
  $('#step35').onchange=e=>go(+e.target.value);
  $('#rain35').onchange=e=>{index=3;load(+e.target.value);};
 }
 function go(i){index=Math.max(0,Math.min(i,data.frames.length-1));paint();dialog.scrollTop=0;$('#next35').focus({preventScroll:true});}
 dialog.onkeydown=e=>{if(data&&e.target.tagName!=='SELECT'&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1));}};
 load(2);
});

function pairControls35(){
 const pair=$('#pairLab'),single=$('#singleLab');
 pair.innerHTML=`<div class="flex between"><p>Use matching camera angles. Analysis stays on this device.</p><button type="button" id="pairExample35">Try practice images</button></div>
 <form class="pairInput35"><label>Before photo<input type="file" required accept="image/jpeg,image/png,image/webp"></label><label>After photo<input type="file" required accept="image/jpeg,image/png,image/webp"></label><button class="primary">Compare photos</button></form>
 <p role="status"></p><div class="pairResults35"></div>`;
 const form=pair.querySelector('form'),status=pair.querySelector('[role=status]'),out=pair.querySelector('.pairResults35');
 const modes=document.querySelectorAll('[data-check-mode]');
 for(const b of modes)b.onclick=()=>{
  const two=b.dataset.checkMode==='two';
  pair.hidden=!two;single.hidden=two;$('#loadRoad').parentElement.hidden=two;
  for(const x of modes)x.setAttribute('aria-pressed',String(x===b));
 };
 form.onchange=()=>{out.replaceChildren();status.textContent='';if([...form.querySelectorAll('input')].every(x=>x.files.length))compare(false)};
 const demoButton=$('#pairExample35');
 demoButton.onclick=()=>{form.reset();compare(true);};
 form.onsubmit=e=>{e.preventDefault();compare(false);};
 async function compare(practice){
  out.replaceChildren();
  const files=[...form.querySelectorAll('input')].map(el=>el.files[0]);
  if(!practice&&files.some(f=>!f||!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>15000000)){status.textContent='Choose JPEG, PNG or WebP files up to 15 MB each.';return;}
  const inputs=[demoButton,...form.elements];inputs.forEach(x=>x.disabled=true);
  status.innerHTML=EvidenceAI.meter('Checking original files…');
  try{
   const images=practice?[roadScene(0),roadScene(2,true)]:await Promise.all(files.map(f=>new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(f);})));
   const quality=await Promise.all(images.map(qualityCheck));
   if(quality.some(q=>q.blank)){out.innerHTML=EvidenceAI.card({images,quality,results:[]});status.textContent='A uniform photo has too little detail for comparison. Replace it.';return;}
   const [a,b]=quality,delta=a.grid.map((v,i)=>b.grid[i]-v);
   const diff=delta.reduce((s,v)=>s+Math.abs(v),0)/64;
   const bits=[...a.signature].filter((v,i)=>v!==b.signature[i]).length;
   const same=images[0].split(',')[1]===images[1].split(',')[1],similar=bits<=4&&diff<8;
   const flag=same?'Duplicate file · choose distinct stages':similar?'Possible repeat view · check the originals':'Distinct views · confirm the work manually';
   const weakPair=quality.some(q=>q.focus<20||q.mean<40||q.mean>222||q.contrast<14||q.width<320||q.height<240);
   out.innerHTML=`${practice?'<p class="note blue">Practice illustrations only · No site evidence or approval.</p>':''}<div class="note ${similar||weakPair?'warn':'blue'}"><b>${flag}</b><p>${Math.round(diff*100/255)}% change in average cell brightness · ${delta.filter(v=>Math.abs(v)>55).length} of 64 cells changed substantially. This does not measure completion.</p>${weakPair?'Low quality detected. Check resolution, lighting and focus.':''}</div>
    <div class="reviewImages">${quality.map((q,i)=>'<figure><figcaption><b>'+(i?'After':'Before')+'</b><span>'+q.width+' × '+q.height+' · '+esc(q.note)+'</span></figcaption><div><img alt="'+(i?'After':'Before')+' original" src="'+images[i]+'"></div></figure>').join('')}</div>
    <div id="pairObjects35"></div>${surfaceView({screen:{},images:[images[0],null,images[1]],quality:[a,null,b],activity:'Site work'})}`;
   if(same){out.insertAdjacentHTML('afterbegin',EvidenceAI.card({images,quality,results:[]}));status.textContent='Analysis stopped. Identical image data.';return;}
   status.innerHTML=EvidenceAI.meter('Running YOLOv8 on both originals…');
   await loadBundle();
   const boxes=[await Vision.detect(images[0]),await Vision.detect(images[1])];
   if(!pair.isConnected)return;
   const imgs=out.querySelectorAll('figure img');
   await Promise.all([...imgs].map(img=>img.decode()));
   imgs.forEach((img,i)=>{
    const c=document.createElement('canvas');Vision.draw(c,img,boxes[i]);c.hidden=true;c.setAttribute('aria-label',img.alt+' with AI detections');img.after(c);
   });
   const summary=out.querySelector('#pairObjects35');
   summary.innerHTML='<div class="flex between space"><b>Before / after · '+esc(Vision.summary(boxes))+'</b><button type="button" aria-pressed="false">Show AI overlays</button></div>';
   const record={images,results:boxes,quality,illustrated:practice};
   record.analysis=await EvidenceAI.inspect(images,msg=>status.innerHTML=EvidenceAI.meter(msg),practice,files);
   const prior=(project?.zones||[]).flatMap(z=>z.jobs.flatMap(j=>j.history.flatMap(r=>r.analysis?.prints||[])));
   record.prior=previousFeatures(record.analysis.prints||[],prior);
   out.insertAdjacentHTML('afterbegin',EvidenceAI.card(record,jobs?.[role==='Inspector'?review:current]));
   summary.insertAdjacentHTML('beforeend',SiteReview.panel(record,['Before','After']));
   SiteReview.bind(summary,record,['Before','After'],[...imgs],scans=>imgs.forEach((img,i)=>{
    Vision.draw(img.nextElementSibling,img,[...boxes[i],...scans[i].map(o=>({...o,tool:true}))]);
   }));
   summary.querySelector('button').onclick=e=>{
    const b=e.currentTarget,show=b.getAttribute('aria-pressed')==='false';
    b.setAttribute('aria-pressed',String(show));b.textContent=show?'Show originals':'Show AI overlays';
    imgs.forEach(img=>{img.hidden=show;img.nextElementSibling.hidden=!show;});
   };
   status.textContent='Comparison complete. Object counts are estimates.';
  }catch{status.textContent='Could not complete the comparison. Check the image files and your connection.';}
  finally{inputs.forEach(x=>x.disabled=false);}
 };
}


// Never store or transmit a continuous location trail. Each field operation
// still obtains a fresh server-checked reading.
let tracker35=null;
function stopTrack35(reason){
 const t=tracker35;tracker35=null;
 if(!t)return;
 navigator.geolocation.clearWatch(t.id);
 clearTimeout(t.timeout);t.layer.remove();
 t.status.textContent=reason||'Tracking stopped. No location trail saved.';
 t.button.textContent='Start live GPS';t.button.setAttribute('aria-pressed','false');
}
window.addEventListener('pagehide',()=>stopTrack35());
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTrack35('Tracking paused. Start again when ready.');});
function trackControls35(tab){
 const host=$('#gps35'),show=tab==='map'&&['Planner','Vendor','Inspector'].includes(role);
 if(!show||tracker35?.code!==zone.code)stopTrack35();
 host.hidden=!show;
 if(!show||tracker35)return;
 host.innerHTML='<button type="button" aria-pressed="false">Start live GPS</button><span role="status">Follow your position in this zone on this device. Tracking stops when you leave this view.</span>';
 const button=host.querySelector('button'),status=host.querySelector('span');
 button.onclick=()=>{
  if(tracker35)return stopTrack35();
  if(!navigator.geolocation){status.textContent='Location unavailable. Use a device with GPS.';return;}
  const t=tracker35={code:zone.code,layer:L.layerGroup().addTo(liveMap.map),button,status};
  button.textContent='Stop live GPS';button.setAttribute('aria-pressed','true');status.textContent='Waiting for a precise reading…';
  t.id=navigator.geolocation.watchPosition(pos=>{
   if(tracker35!==t)return;
   const {latitude:lat,longitude:lon,accuracy}=pos.coords,dist=distance({lat,lon},zone);
   const inside=dist+accuracy<=zone.radius;
   const point=[lat,lon],color=inside?'#06745d':'#ab4411';
   t.layer.clearLayers();clearTimeout(t.timeout);
   if(Math.abs(Date.now()-pos.timestamp)>60000){status.textContent='Stale reading. Waiting for GPS.';return;}
   L.circle(point,{radius:accuracy,color,fillOpacity:.10,weight:1,interactive:false}).addTo(t.layer);
   L.circleMarker(point,{className:'gpsFix',radius:8,color:'white',fillColor:color,fillOpacity:1,interactive:false}).addTo(t.layer);
   const message=inside?'Inside zone':dist>zone.radius?'Outside zone':'Uncertain at boundary';
   status.textContent=message+' · '+Math.round(dist)+' m from centre · ±'+Math.ceil(accuracy)+' m · '+istDate(pos.timestamp)+(liveMap.map.getBounds().contains(point)?'':' · Beyond map view');
   t.timeout=setTimeout(()=>{if(t===tracker35){t.layer.clearLayers();status.textContent='No recent position. Waiting for GPS.';}},60000);
  },err=>{if(t===tracker35)stopTrack35(err.code===1?'Allow location in your browser to use GPS.':'No current GPS reading. Retry in an open area.');},
  {enableHighAccuracy:true,maximumAge:0,timeout:20000});
 };
}

function delayTools35(tasks,rows){
 const active=tasks.filter(({j})=>['Active','Rework'].includes(j.state));
 if(!active.length)return '';
 return '<div class="plan35"><b>Delay impact</b><p>Test an extension against booked dates before a decision. Only an approved request moves the dependent crews.</p>'+
 active.map(({j})=>{
  const forecast=rows.get(j.uid),req=waitingDelay(j);
  return `<div class="flex between"><span>${esc(j.site+' · '+j.name)} · ${forecast.slip?'Forecast +'+forecast.slip+' days':'No forecast slip'}</span>
   <div class="flex"><button data-project-delay="${j.uid}">Preview delay</button>${req?'<button class="primary" data-decision35="'+j.uid+'">Review request</button>':''}</div></div>`;
 }).join('')+'</div>';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-project-delay],[data-decision35]');if(!b||role!=='Planner')return;
 const {j}=findPackage(b.dataset.projectDelay||b.dataset.decision35);if(!j)return;
 if(b.dataset.decision35)return reviewDelay(j);
 const r=deliveryModel(project,todayIST()).rows.find(o=>o.uid===j.uid);
 openSheet('Preview delay',`<p>${esc(j.site+' · '+j.vendor+' · '+j.name)} · Due ${formatDay(j.endDate)}</p>
 <form id="delayLab"><label>Extra calendar days<input type="number" step="1" min="1" max="365" required value="${Math.min(365,waitingDelay(j)?.days||r?.slip||1)}"></label><button class="primary">Recalculate dates</button></form>
 <div id="plan35" role="status"></div><p class="small">Preview only. No bookings or invitations will change.</p>`);
 const form=$('#delayLab'),host=$('#plan35');
 let ticket=0;
 const compute=async()=>{
  const current=++ticket;
  host.textContent='Checking dependencies…';
  try{
   const plan=await requestTeam({op:'impact',zone:j.site,i:j.i,days:form.querySelector('input').valueAsNumber,version:shared.version});
   if(!host.isConnected||current!==ticket)return;
   host.innerHTML=showImpact(plan);
   const overlaps=[];
   for(const move of plan.moves){
    const task=findPackage(move.uid).j;
    for(const other of allWork())if(other.site!==j.site&&other.vendorId===task.vendorId&&!['Unscheduled','Verified'].includes(other.state)&&other.startDate+other.start<move.endDate+task.end&&other.endDate+other.end>move.startDate+task.start)overlaps.push(move.vendor+' also has work in '+other.site+'. Confirm crew capacity.');
   }
   for(const line of new Set(overlaps))host.insertAdjacentHTML('beforeend','<p class="note warn">'+esc(line)+'</p>');
  }catch(error){if(ticket===current)host.textContent=friendlyError(error);}
 };
 form.oninput=()=>{ticket++;host.textContent='Recalculate to see the updated dates.';};
 form.onsubmit=ev=>{ev.preventDefault();compute();};compute();
});

function reconciliation35(list){
 const settled=list.filter(j=>j.receipt?.net!=null).map(j=>j.receipt);
 const total=k=>settled.reduce((v,r)=>v+(r[k]||0),0);
 const released=settled.reduce((v,r)=>v+(r.released?r.retention:0),0);
 const ready=list.filter(j=>paymentState(j)==='Eligible'&&j.bill?.rev===j.history.length&&j.bill);
 const required=ready.reduce((v,j)=>v+j.bill.net+j.bill.retention,0),gap=Math.max(0,required-project.escrow.available);
 return `<details class="plan35" open><summary>Invoice reconciliation · ${ready.length} ready</summary>
 <p>${cash(required)} needed for eligible invoices including retention · ${gap?cash(gap)+' funding gap':'Covered by available escrow'}</p>
 ${deskTiles([['Settled gross',cash(total('amount'))],['Deductions',cash(total('penalty'))],['Still retained',cash(total('retention')-released)],['Paid to vendors',cash(total('net')+released)]])}
 <small>Filtered invoices only. Escrow is shared across the project. Legacy entries without a net invoice are excluded.</small></details>`;
}

let showHeat35=true;
const riskColour35={High:'#bf301b',Watch:'#ac5a00','On track':'#02735c',Idle:'#506880'};
function riskLegend35(display){
 const zones=display.flatMap(s=>s.zones.map(z=>({...z,project:s.name})));
 const alerts=zones.filter(z=>['High','Watch'].includes(z.risk)).sort((a,b)=>a.risk.localeCompare(b.risk)||b.reports-a.reports);
 return `<div class="flex between space"><h3>Zone risk map</h3><button id="heat35" aria-pressed="${showHeat35}">${showHeat35?'Hide':'Show'} heatmap</button></div>
 <div class="flex legend35">${Object.entries(riskColour35).map(([label,color])=>'<span style="--dot:'+color+'">'+label+' · '+zones.filter(z=>z.risk===label).length+'</span>').join('')}</div>
 <details class="risk35" ${alerts.length?'open':''}><summary>${alerts.length} ${alerts.length===1?'zone needs':'zones need'} attention</summary>
 ${alerts.map(z=>'<p><b>'+esc(z.project+' · '+z.code)+'</b> · '+z.high+' high risk · '+z.watch+' on watch · '+z.reports+' open reports'+(z.disputed?' · Disputed handover':'')+'</p>').join('')}
 <small>High includes safety reports, handover disputes and high-risk activities. Watch includes other open reports and delivery warnings. Halos indicate alert volume, not physical boundaries.</small></details>`;
}
