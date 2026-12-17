'use strict';
const waitingDelay=j=>j?.extensions?.find(x=>x.status==='Pending');
const opButton=(key,label,j,primary=false)=>`<button type="button" class="${primary?'primary':''}" data-op="${key}" data-job="${esc(j?.uid||'')}">${esc(label)}</button>`;
function findPackage(uid){
 for(const z of project.zones){
  const j=z.jobs.find(j=>j.uid===uid);if(j)return {j,z};
 }
 return {};
}
function openActivity(uid,code){
 const {j,z}=findPackage(uid);
 const target=z||project.zones.find(z=>z.code===code);
 if(!target)return;
 if(sheet.open)sheet.close();
 deskState.tab='work';selectZone(project,target);
 if(role==='Vendor'&&j?.vendorId===account.id)current=j.i;
 if(role==='Inspector'&&j)review=j.i;
 render();
 $('#view').scrollIntoView({block:'start'});
}
function operationsPanel(){
 const box=$('#operations');
 box.innerHTML='';
 if(!shared||role==='Citizen')return;
 const unread=project.inbox.filter(n=>!n.read).length;
 $('#inbox').textContent='Notifications'+(unread?' ('+unread+')':'');
 $('#inbox').classList.toggle('hasUnread',!!unread);
 $('#inbox').onclick=openInbox;
 if(role!=='Planner')return;
 const all=project.zones.flatMap(z=>z.jobs),live=all.filter(j=>j.state!=='Unscheduled');
 if(!live.length)return;
 const finish=live.map(j=>j.endDate).filter(Boolean).sort().at(-1);
 const updates=live.filter(j=>j.updates?.length);
 const today=updates.filter(j=>j.updates.at(-1).day===todayIST()).length;
 const offered=live.filter(j=>j.state==='Scheduled'&&!j.response).length;
 const actions=live.filter(j=>waitingDelay(j)||j.response?.status==='Declined');
 const rows=actions.map(j=>{
  const req=waitingDelay(j);
  return `<div class="reviewLine"><div><b>${esc(j.site+' · '+j.vendor+' · '+j.name)}</b><p>${req?'Extension requested · +'+dayText(req.days):'Declined'} · ${esc(req?.reason||j.response?.reason||'')}</p></div>
   ${req?opButton('reviewDelay','Review extension',j,true):opButton('reassign','Revise or reassign',j,true)}</div>`;
 }).join('');
 box.innerHTML=`<section class="panel crewDesk"><div class="flex between"><h2>Project activity</h2>${opButton('logbook','Daily log ('+updates.reduce((n,j)=>n+j.updates.length,0)+')')}</div>
 <div class="deskStats"><div><small>Scheduled finish</small><b>${finish?prettyDate(finish):'Dates needed'}</b></div><div><small>Awaiting acceptance</small><b>${offered}</b></div><div><small>Updated today</small><b>${today} ${today===1?'activity':'activities'}</b></div><div><small>Needs your decision</small><b>${actions.length}</b></div></div>${rows}</section>`;
}
function openInbox(){
 const feed=project.inbox;
 openSheet('Notifications',`<div class="flex between"><p>${feed.filter(n=>!n.read).length} unread · ${esc(account.label)}</p>${feed.some(n=>!n.read)?opButton('seen','Mark all as read'):''}</div>
 <div class="activityLog">${feed.map((n,i)=>{
  const {j}=findPackage(n.uid);
  const jump=j||!n.uid;
  return `<article class="logLine ${n.read?'':'unread'}"><small>${esc(n.zone)} · ${n.at?istDate(n.at):'Today · IST'}${n.read?'':' · Unread'}</small>
   <h3>${esc(n.title)}</h3><b>${esc(n.label)}</b><p>${esc(n.detail)}</p>
   ${jump?`<button data-notice="${i}" class="text">Open work</button>`:''}</article>`;
 }).join('')||'<p>No notifications yet.</p>'}</div><p id="planError" role="alert"></p>`);
 for(const b of sheet.querySelectorAll('[data-notice]'))b.onclick=()=>{
  const note=feed[+b.dataset.notice],{j}=findPackage(note.uid);
  if(role==='Planner'&&waitingDelay(j)){sheet.close();reviewDelay(j);}
  else openActivity(note.uid,note.zone);
 };
}
function responsePanel(j){
 if(!shared||j.state!=='Scheduled')return '';
 const reply=j.response;
 const vendor=role==='Vendor';
 if(!reply)return `<div class="note blue"><b>${vendor?'Confirm your assignment':'Awaiting vendor acceptance'}</b>${vendor?`<p>Review the dates, shift and contract check. Your start still needs site clearance.</p><div class="flex">${opButton('accept','Accept work',j,true)}${opButton('decline','Decline',j)}</div>`:''}</div>`;
 return `<div class="note ${reply.status==='Accepted'?'blue':'warn'}"><b>${esc(reply.status)}</b> · ${istDate(reply.at)}${reply.reason?'<p>'+esc(reply.reason)+'</p>':''}${vendor&&reply.status==='Declined'?'<p>The manager can revise or reassign this work.</p>':''}</div>`;
}
function activityTrail(j){
 if(!shared)return '';
 const n=(j.updates?.length||0)+(j.extensions?.length||0);
 const req=j.extensions?.at(-1);
 return (j.amount&&role==='Vendor'?'<div class="note blue">Milestone · '+cash(j.amount)+' · '+esc(j.gate||'Pending')+' · Simulated</div>':'')+responsePanel(j)+(req?`<div class="note ${req.status==='Pending'?'warn':'blue'}">Extension · ${req.status} · +${dayText(req.days)}${req.finding?'<p>'+esc(req.finding)+'</p>':''}</div>`:'')+
 (n?opButton('history','Activity history ('+n+')',j):'');
}
function vendorControls(j){
 const req=waitingDelay(j);
 return `<div class="flex space">${button('progress','Daily progress','primary','clock')}
 ${req?opButton('withdraw','Withdraw extension',j):opButton('extend','Request extension',j)}</div>
 ${req?'<p>Awaiting a decision for '+prettyDate(req.target)+'. You can log progress while the request is open. Resolve or withdraw it before submitting final evidence.</p>':''}`;
}
function declineForm(j){
 openSheet('Decline assignment',`<form id="declineForm"><p>${esc(j.name)} · ${slot(j)}</p><label>Why can’t you take this work?<textarea required maxlength="400" id="declineReason" placeholder="Explain the scheduling conflict or missing resources."></textarea></label>
 <p id="planError" role="alert"></p><button class="danger">Send decline</button></form>`);
 $('#declineForm').onsubmit=e=>{e.preventDefault();const reason=$('#declineReason').value.trim();if(!reason){$('#planError').textContent='Enter a reason.';return;}sendTeam('decline',{i:j.i,reason});};
}
function photoControls(required){
 return `<div class="fieldUpload"><label>Site photo · ${required?'Required':'Optional'}<input type="file" accept="image/jpeg,image/webp,image/png" id="dayFile"></label>
 ${project.rehearsal?'<button type="button" id="sampleField">Use rehearsal illustration</button>':''}
 <div id="fieldPreview"></div><p id="imageStatus" role="status" class="small"></p>
 <label id="sharingLabel" hidden><input type="checkbox" id="shareDay"> Share this photo with my vendor team, the Project Manager and inspector. Use non-sensitive test images only.</label></div>`;
}
async function compressField(file){
 if(!file||file.size>15000000)throw Error('Choose a photo under 15 MB.');
 const src=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=src;await im.decode();
  const c=document.createElement('canvas');
  for(const px of [1100,820,600,400]){
   const scale=Math.min(1,px/Math.max(im.width,im.height));
   c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
   c.getContext('2d').drawImage(im,0,0,c.width,c.height);
   const preview=c.toDataURL('image/jpeg',.74);
   if(preview.length<250000)return preview;
  }
 }finally{URL.revokeObjectURL(src);}
 throw Error('Choose a smaller photo.');
}
function connectPhoto(required){
 const input=$('#dayFile'),out=$('#fieldPreview'),status=$('#imageStatus'),consent=$('#shareDay'),label=$('#sharingLabel');
 let photo=null,loading=false,count=0;
 const choose=async sample=>{
  const seq=++count;
  out.replaceChildren();photo=null;consent.checked=false;label.hidden=true;status.textContent='';
  if(!sample&&!input.files.length){loading=false;return;}
  loading=true;status.textContent='Preparing preview…';
  try{
   const result=sample?'illustration':await compressField(input.files[0]);
   if(seq!==count)return;
   photo=result;label.hidden=false;
   const img=new Image();img.alt='Field preview';img.src=sample?roadScene(.5):photo;out.append(img);
   status.textContent=sample?'Rehearsal illustration':'Compressed preview · No public sharing';
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove photo';remove.onclick=()=>{input.value='';choose(false);};out.append(remove);
  }catch{if(seq===count){status.textContent='Choose a readable JPEG, PNG or WebP under 15 MB.';input.value='';}}
  finally{if(seq===count)loading=false;}
 };
 input.onchange=()=>choose(false);
 if($('#sampleField'))$('#sampleField').onclick=()=>{input.value='';choose(true);};
 return ()=>{
  if(loading)throw Error('Wait for the preview.');
  if(required&&!photo)throw Error('Attach a site photo to request an extension.');
  if(photo&&!consent.checked)throw Error('Confirm sharing for the attached photo.');
  return {photo,consent:consent.checked};
 };
}
async function displayFieldPhoto(id,node){
 try{
  const img=new Image();img.alt='Field evidence';
  img.src=id==='reference'?referencePhoto:id==='illustration'?roadScene(.5):(await requestTeam({op:'fieldPhoto',image:id})).content;
  await img.decode();node.replaceChildren(img);
  if(id==='illustration')node.append('Rehearsal illustration');
  if(id==='reference')node.insertAdjacentHTML('beforeend','<p>Training reference from a different site.</p><button data-desk="photo">Compare original and AI</button>');
 }catch{node.textContent='Could not open this photo. Close and retry.';}
}
function dailyHistory(single){
 const entries=(single?[single]:project.zones.flatMap(z=>z.jobs)).flatMap(j=>[
  ...(j.updates||[]).map(u=>({...u,j,type:'daily'})),...(single?j.extensions||[]:[]).map(r=>({...r,j,type:'extension'}))
 ]).sort((a,b)=>b.at.localeCompare(a.at));
 openSheet(single?'Activity history':'Project daily log',`<p>Newest first · IST · Crew estimates require inspection.</p><div class="activityLog">${entries.map((r,n)=>`<article class="logLine">
 <small>${r.captured?'Offline capture · '+istDate(r.captured)+' · Synced ':''}${istDate(r.at)} · ${esc(r.j.site)} · ${esc(r.j.vendor)}</small>
 <h3>${esc(r.j.name)}</h3>
 ${r.type==='daily'?`<b>${r.percent}% complete${r.delay?' · Delay reported':''}</b><progress value="${r.percent}" max="100"></progress><p>${esc(r.note)}</p>`:
 `<b>Extension · +${dayText(r.days)} · ${r.status}</b><p>${esc(r.reason)}</p><small>${prettyDate(r.original)} → ${prettyDate(r.target)}${r.decision?' · '+istDate(r.decision):''}</small><p>${esc(r.finding||'')}</p>`}
 ${r.photo?`<div class="dayEvidence"><button data-pic="${n}">View photo</button></div>`:''}</article>`).join('')||'<p>No daily updates yet.</p>'}</div>`);
 for(const el of sheet.querySelectorAll('[data-pic]'))el.onclick=()=>displayFieldPhoto(entries[+el.dataset.pic].photo,el.parentElement);
}

function progressForm(){
 const j=jobs[current];
 if(role!=='Vendor'||!active(j))return;
 openSheet('Daily progress',`<form id="progressForm"><p>${esc(j.vendor)} · ${scope()} · ${esc(j.name)} · ${prettyDate(todayIST())}</p>
 <label>Work completed (%)<input type="number" id="pct" min="0" max="100" step="1" required value="${j.updates?.at(-1)?.percent??''}"></label>
 <label>Site update<textarea id="workNote" required maxlength="400" placeholder="Completed quantities, blockers and next steps"></textarea></label>
 ${photoControls(false)}
 <label><input type="checkbox" id="delay"> Flag a delay for the project manager</label>
 <p>This adds a dated entry. Request an extension separately to change the deadline. Inspection is required for completion.</p>
 <p id="planError" role="alert"></p><div class="flex"><button class="primary">Share update</button><button value="queue">Save &amp; sync automatically</button></div><p>Offline? Save here with an optional photo. Use this private device to sync within seven days. Keep the workspace open or return using the same link.</p></form>`);
 const photo=connectPhoto(false);
 $('#progressForm').onsubmit=async e=>{
  e.preventDefault();
  try{
   const note=$('#workNote').value.trim();if(!note)throw Error('Enter a progress note.');
   const data={i:j.i,note,percent:$('#pct').valueAsNumber,delay:$('#delay').checked,...photo()};
   if(e.submitter?.value==='queue'||!navigator.onLine){
    for(const b of e.target.querySelectorAll('button'))b.disabled=true;
    try{await saveQueued(j,data);}finally{for(const b of e.target.querySelectorAll('button'))b.disabled=false;}
   }else sendTeam('progress',data);
  }catch(error){$('#planError').textContent=error.message;}
 };
}
function showImpact(plan){
 return `<div class="changeBox"><div class="flex between"><b>Schedule impact</b><span>Requested finish · ${prettyDate(plan.target)}</span></div>
 ${plan.conflict?`<div class="note warn">${esc(plan.conflict)}</div>`:''}
 ${plan.forecast?`<p>Project finish · ${prettyDate(plan.original)} → <b>${prettyDate(plan.forecast)}</b></p>`:''}
 ${plan.moves.map(m=>`<div class="moveLine"><b>${esc(m.vendor)} · ${esc(m.name)}</b><small>${prettyDate(m.from)} – ${prettyDate(m.to)} → <strong>${prettyDate(m.startDate)} – ${prettyDate(m.endDate)}</strong></small></div>`).join('')}
 <small>Only approval changes the schedule. Affected vendors must confirm revised work.</small></div>`;
}
async function reviewDelay(j){
 const req=waitingDelay(j);
 if(!req)return;
 openSheet('Review extension',`<div id="delayReview"><p>${esc(j.site+' · '+j.vendor+' · '+j.name)}</p><h3>+${dayText(req.days)} · ${istDate(req.at)}</h3>
 <p>${esc(req.reason)}</p><div class="dayEvidence" id="proof">Opening site photo…</div>
 <div id="impact" role="status">Checking available dates…</div>
 <label>Decision note<textarea id="decisionNote" maxlength="500" placeholder="Required when rejecting"></textarea></label>
 <p id="planError" role="alert"></p><div class="flex"><button id="grantDelay" class="primary" disabled>Approve extension</button><button class="danger" id="denyDelay">Reject extension</button></div></div>`);
 displayFieldPhoto(req.photo,$('#proof'));
 const out=$('#impact'),ok=$('#grantDelay'),no=$('#denyDelay'),zoneCode=j.site;
 let preview;
 const decide=approve=>{
  const finding=$('#decisionNote').value.trim();
  if(!approve&&!finding){$('#planError').textContent='Explain why the extension is being rejected.';return;}
  sendTeam(approve?'approveDelay':'rejectDelay',{i:j.i,zone:zoneCode,requestId:req.id,finding,preview});
 };
 ok.onclick=()=>decide(true);no.onclick=()=>decide(false);
 try{
  preview=await submitOperation({op:'impact',i:j.i,days:req.days,zone:zoneCode,version:shared.version});
  out.innerHTML=showImpact(preview);ok.disabled=!!preview.conflict;
 }catch(e){out.textContent=friendlyError(e);}
}
function requestDelay(j){
 openSheet('Request extension',`<form id="extensionForm"><p>${esc(j.site+' · '+j.name)} · Current finish ${prettyDate(j.endDate)}</p>
 <label>Additional calendar days<input type="number" id="extraDays" min="1" max="365" step="1" value="1" required></label>
 <div id="impact" role="status"></div>
 <label>Reason for delay<textarea id="extraNote" maxlength="500" required placeholder="Describe the cause and the recovery plan"></textarea></label>
 ${photoControls(true)}<p id="planError" role="alert"></p>
 <button class="primary" id="sendDelay" disabled>Submit request</button></form>`);
 const out=$('#impact'),days=$('#extraDays'),button=$('#sendDelay'),photo=connectPhoto(true);
 let serial=0;
 const checkPlan=async()=>{
  const ticket=++serial;button.disabled=true;
  if(!days.validity.valid){out.textContent='Enter 1 to 365 whole days.';return;}
  out.textContent='Checking dates…';
  try{
   const result=await submitOperation({op:'impact',zone:j.site,i:j.i,days:days.valueAsNumber,version:shared.version});
   if(ticket!==serial)return;
   out.innerHTML=showImpact(result);button.disabled=false;
  }catch(e){if(ticket===serial)out.textContent=friendlyError(e);}
 };
 days.oninput=checkPlan;checkPlan();
 $('#extensionForm').onsubmit=e=>{
  e.preventDefault();if(button.disabled)return;
  try{
   const reason=$('#extraNote').value.trim();
   if(!reason)throw Error('Enter the reason for the extension.');
   sendTeam('extension',{i:j.i,days:days.valueAsNumber,reason,...photo()});
  }catch(e){$('#planError').textContent=e.message;}
 };
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-op]');
 if(!el||!shared||writing)return;
 const {op,job}=el.dataset,{j}=findPackage(job);
 if(op==='seen')return sendTeam('seen');
 if(op==='logbook'&&role==='Planner')return dailyHistory();
 if(!j)return;
 if(op==='history')return dailyHistory(j);
 if(role==='Planner'){
  if(op==='reviewDelay')return reviewDelay(j);
  if(op==='reassign'){openActivity(j.uid,j.site);workForm(j.i,j.vendorId);}
  return;
 }
 if(role!=='Vendor'||j.vendorId!==account.id||jobs[current]!==j)return;
 if(op==='accept')return sendTeam('accept',{i:j.i});
 if(op==='decline')return declineForm(j);
 if(op==='extend')return requestDelay(j);
 if(op==='withdraw'){
  const req=waitingDelay(j);
  openSheet('Withdraw extension?',`<p>Keep the existing finish of ${prettyDate(j.endDate)}. The manager will receive an update.</p><button id="confirmWithdraw">Withdraw request</button><p id="planError" role="alert"></p>`);
  $('#confirmWithdraw').onclick=()=>sendTeam('withdrawDelay',{i:j.i,requestId:req.id});
 }
});
