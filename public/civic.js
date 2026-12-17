function boardSettings(schedule=false){
 const s=project.board||{};
 openSheet(schedule?'Schedule work & publish QR':'Public QR settings',`<form id="boardSettings">
 <p>Anyone who scans the code can see the project name, road, PIN, mapped zones, scheduled activities, dates and inspection status. Use only public information. These settings apply to all scheduled zones.</p>
 <label>Department (optional)<input id="agency" maxlength="70" value="${esc(s.department||'')}"></label>
 <label>Public project budget in ₹ (optional)<input id="budget" type="number" min="0" max="1000000000000" step=".01" value="${s.budget??''}"></label>
 <label>Warranty days after final zone sign-off<input type="number" id="days" required min="0" max="3650" value="${s.days??365}"></label>
 <label><input type="checkbox" id="contractors" ${s.contractors?'checked':''}>Show contractor names</label>
 <label><input type="checkbox" id="payment" ${s.payment?'checked':''}>Show simulated settlement status</label>
 <p>Public photos need vendor consent and inspector approval. After warranty, each zone becomes read-only.</p>
 <p id="planError" role="alert"></p><button class="primary">${schedule?'Schedule & generate QR':'Publish settings'}</button></form>`);
 $('#boardSettings').onsubmit=e=>{
  e.preventDefault();
  sendTeam(schedule?'schedule':'publish',{settings:{department:$('#agency').value.trim(),budget:$('#budget').value===''?null:$('#budget').valueAsNumber,days:$('#days').valueAsNumber,payment:$('#payment').checked,contractors:$('#contractors').checked}});
 };
}
function sharedQR(area=zone.qr||''){
 if(!project.board){
  if(role==='Planner'&&project.zones.some(z=>z.jobs.some(j=>j.state!=='Unscheduled')))return boardSettings();
  return openSheet('Site QR','<p>The Project Manager generates public codes when scheduling work.</p>');
 }
 const available=project.zones.filter(z=>z.qr);
 openSheet('Public site QR',`<div class="noPaper"><label>Choose a sign<select id="boardChoice"><option value="">Entire project</option>${available.map(z=>`<option value="${z.qr}">${z.code} · ${esc(z.name)}</option>`).join('')}</select></label></div><div id="sign"></div>`);
 const select=$('#boardChoice');select.value=area;
 (select.onchange=()=>{
  const z=available.find(z=>z.qr===select.value);
  const url=location.origin+'/p/'+project.id+'/'+project.board.key+(z?'/'+z.qr:'');
  const qr=qrcode(0,'M');qr.addData(url);qr.make();
  const svg=qr.createSvgTag(6,24);
  $('#sign').innerHTML=`<div class="siteSign"><strong>InfraPulse · ${z?z.code+' · '+esc(z.name):'All work zones'}</strong>
   <h2>${esc(project.name)}</h2>${esc(project.road)} · PIN ${project.pin}
   <p>${project.board.department?esc(project.board.department)+' · ':''}Project ${project.id.slice(0,8).toUpperCase()}</p><div class="qr">${svg}</div><b>Scan for progress or report a problem</b><p lang="ta">பணி விவரங்களைப் பார்க்க அல்லது புகார் அளிக்க ஸ்கேன் செய்யவும்</p><small>${location.host} · ${project.rehearsal?'Practice project · ':''}No login required</small></div>
   <div class="flex space noPaper"><a target="_blank" rel="noopener noreferrer" href="${url}">Open public page</a><button id="copyBoard">Copy public link</button><button id="saveQR">Download QR</button><button id="printBoard" class="primary">Print site board</button>${role==='Planner'?'<button id="editBoard">QR settings</button>':''}</div><p id="boardFeedback" class="noPaper" role="status"></p>`;
  $('#copyBoard').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('#boardFeedback').textContent='Public link copied.';}catch{$('#boardFeedback').textContent=url;}};
  $('#saveQR').onclick=()=>{const link=document.createElement('a');link.download='InfraPulse-'+(z?.code||'Project')+'.svg';link.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);};
  $('#printBoard').onclick=()=>window.print();
  if($('#editBoard'))$('#editBoard').onclick=()=>{sheet.close();boardSettings();};
 })();
}
function civicReport(r){
 const j=jobs[r.i];
 return `<p><b>${esc(r.category)} · ${local(r.at)}</b> · ${Date.now()-Date.parse(r.at)>=172800000?'Escalated · ':''}${r.repair?'Reinspection required':r.hold?'Investigating':'Awaiting review'} · ${j.paid?'Settlement already recorded':r.hold||r.repair?'Payment held':'No automatic hold'}</p>
 ${comparisonLog(r)}
 <p>${r.location?(r.location.near?'Near site':'Location unconfirmed')+' · '+r.location.distance+' m from centre · ±'+r.location.accuracy+' m reported accuracy':'GPS unavailable'}</p>
 <div class="flex">${r.photo?`<button data-evidence="${r.n}">View & compare photos</button>`:''}${!r.hold&&!r.repair?`<button data-hold="${r.n}">${j.paid?'Open warranty review':'Investigate & hold payment'}</button>`:''}</div>`;
}
document.addEventListener('click',async e=>{
 if(!shared||role!=='Inspector')return;
 const {hold,evidence}=e.target.dataset;
 if(hold!==undefined)return sendTeam('triage',{n:+hold});
 if(evidence===undefined)return;
 const r=reports[+evidence],j=jobs[r.i],record=j.history[r.rev-1]||j.history.at(-1);
 openSheet('Citizen evidence · '+r.id,'<div id="reportPair">Loading evidence…</div>');
 const el=$('#reportPair');
 try{
  const photo=(await requestTeam({op:'photo',image:r.photo})).content;
  const vendor=record?.images?.[2];
  el.innerHTML=`<p>${esc(j.name)} · ${esc(r.reason)}</p><div class="compareGrid"><div>${vendor?`<b>Vendor after · Rev ${record.rev}</b><img alt="Vendor after" src="${esc(vendor)}"><small>${esc(record.outcome)}${record.illustrated?' · Illustrated':''}${r.rev?'':' · Submitted after report'}</small>`:'No vendor evidence yet.'}</div>
  <div><b>Citizen submission</b><img alt="Citizen upload" src="${esc(photo)}"></div></div>
  ${vendor?'<button class="primary" id="runCompare">Run AI comparison</button><div class="note blue diffResult" role="status"></div>':''}`;
  if(vendor&&record.illustrated){
   $('#runCompare').remove();el.querySelector('.diffResult').textContent='A rehearsal drawing cannot be compared with a citizen photo. Review the report manually.';return;
  }
  if(vendor)$('#runCompare').onclick=async e=>{
   const button=e.currentTarget;button.disabled=true;
   el.querySelector('#saveCompare')?.remove();
   const result=await compareImages(vendor,photo,el.querySelector('.diffResult'));button.disabled=false;
   if(!result||!el.isConnected||r.closed)return;
   el.insertAdjacentHTML('beforeend','<form id="saveCompare"><label>Inspector finding<textarea required maxlength="320" id="compareNote" placeholder="Record what you checked on site"></textarea></label><p>This note is shared with the manager. The report stays open.</p><p role="alert" id="planError"></p><button class="primary">Save comparison</button></form>');
   $('#saveCompare').onsubmit=ev=>{ev.preventDefault();sendTeam('compareReport',{...result,zone:j.site,i:j.i,n:r.n,rev:record.rev,note:$('#compareNote').value});};
  };
 }catch{el.textContent='Unable to load evidence. Reopen to retry.';}
});
function civicQueue(){
 if(!['Inspector','Planner'].includes(role))return;
 $('#publicQueue')?.remove();
 const rows=project.zones.flatMap(z=>z.reports.filter(r=>r.public&&!r.closed).map(r=>({z,r})));
 if(!rows.length)return;
 const section=document.createElement('section');section.className='panel';section.id='publicQueue';
 section.innerHTML='<h3>Public reports · '+rows.length+' open</h3>'+rows.map(({z,r})=>`<div class="row"><b>${r.id} · ${esc(z.jobs[r.i].name)}</b><p>${esc(r.category)} · ${esc(r.reason)}</p>${r.feedback?'<p>Resident follow-up · '+esc(r.feedback.note)+'</p>':''}${r.escalation?'<strong>Reopened · </strong>':Date.now()-Date.parse(r.at)>=172800000?'<strong>Escalated · 48h+ · </strong>':''}${r.repair?'Correction ordered':r.hold?'Investigating':'Awaiting inspector'} · ${local(r.at)}</div>`).join('');
 if(role==='Inspector')section.innerHTML+='<p>Select the report’s work zone to review its evidence below.</p>';
 $('#view').prepend(section);
}
function comparisonLog(r){
 if(!r.comparisons?.length)return '';
 return '<details><summary>Inspector comparisons · '+r.comparisons.length+'</summary>'+r.comparisons.map(c=>'<p><b>Vendor R'+c.rev+' · '+istDate(c.at)+'</b><br>'+c.change+'% brightness difference · '+c.dark+' of 64 regions darker<br>'+esc(c.objects)+'<br>'+esc(c.note)+'</p>').join('')+'</details>';
}
