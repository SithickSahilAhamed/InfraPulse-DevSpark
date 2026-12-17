'use strict';
const fieldMode=()=>!!shared&&!project.rehearsal;
const dailyMode=()=>fieldMode()&&project.daily;
const istDate=iso=>new Date(iso).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false})+' IST';
const todayIST=()=>project?.clock?.slice(0,10)||defaultDate();
function fieldDefaults(z){
 // Reserve full shifts, beginning on the next working morning if today's shift has ended.
 const t=new Date(Date.now()+19800000).toISOString().slice(0,16);
 let next=t.slice(11)>='17:00'?datePlus(t.slice(0,10),1):t.slice(0,10);
 for(const j of z.jobs){
  j.startDate=next;j.endDate=datePlus(next,[2,1,0][j.i]);j.start='08:00';j.end='17:00';
  next=datePlus(j.endDate,1);
 }
 return z;
}
function gateStatus(j){
 if(!fieldMode()||j.state!=='Scheduled')return '';
 return ({'Dates needed':'Dates needed',Expired:'Missed start',Upcoming:'Upcoming','Off shift':'Off shift'})[j.phase]||'';
}
function gateMessage(j){
 if(!fieldMode())return '';
 if(j.state==='Scheduled'){
  if(j.phase==='Dates needed')return 'The Project Manager needs to set dates.';
  if(j.phase==='Expired')return 'Start window closed. The Project Manager must reschedule this assignment.';
  if(j.phase==='Upcoming')return 'Opens '+prettyDate(j.startDate)+' at '+j.start+' IST.';
  if(j.phase==='Off shift')return 'Outside daily hours. Next start at '+j.start+' IST on '+prettyDate(project.clock.slice(11)<j.start?todayIST():datePlus(todayIST(),1))+'.';
 }
 if(active(j)&&j.phase==='Expired')return 'Overdue. Log the delay and submit evidence when ready. The zone remains reserved.';
 if(active(j)&&j.phase==='Off shift')return 'Outside the daily shift. The zone remains reserved.';
 return '';
}
function workState(j){
 if(!fieldMode())return status(j);
 if(active(j)&&j.phase==='Expired')return 'Overdue';
 if(active(j)&&j.updates?.at(-1)?.delay)return 'Delayed';
 return status(j);
}
function actuals(j){
 if(!shared)return '';
 const r=j.history.at(-1),entry=j.updates?.at(-1);
 const rows=[];
 if(j.startedAt)rows.push('Started '+istDate(j.startedAt));
 if(entry)rows.push((entry.delay?'Delay reported':'Crew update')+' · '+entry.percent+'% · '+istDate(entry.at));
 if(r)rows.push((r.late?'Submitted late':'Submitted')+' '+istDate(r.at));
 if(r?.decision)rows.push((r.outcome==='Verified'?'Verified':'Returned')+' '+istDate(r.decision));
 if(!rows.length)return '';
 return '<div class="actuals">'+rows.map(s=>'<div>'+esc(s)+'</div>').join('')+(entry?'<p>'+esc(entry.note)+'</p>':'')+'</div>';
}
function progressForm(){
 const j=jobs[current];
 if(role!=='Vendor'||!active(j))return;
 openSheet('Log field progress',`<form id="progressForm"><p>${esc(j.vendor)} · ${scope()} · ${esc(j.name)}</p>
 <label>Work completed (%)<input type="number" id="pct" min="0" max="100" step="1" required value="${j.updates?.at(-1)?.percent??''}"></label>
 <label>Site update<textarea id="workNote" required maxlength="400" placeholder="Record quantities completed, blockers and the next task."></textarea></label>
 <label><input type="checkbox" id="delay"> Report a delay to the Project Manager</label>
 <p>This is a crew estimate. Inspection is still required to complete the milestone.</p><p id="planError" role="alert"></p>
 <button type="submit" class="primary space">Share update</button></form>`);
 $('#progressForm').onsubmit=e=>{
  e.preventDefault();
  const note=$('#workNote').value.trim();
  if(!note){$('#planError').textContent='Describe the progress or delay.';return;}
  sendTeam('progress',{i:j.i,note,percent:$('#pct').valueAsNumber,delay:$('#delay').checked});
 };
}
let viewWeek=null,weekKey='';
function showWeek(){
 const box=$('#weekly');
 if(!shared||!account||role==='Citizen'||role==='Finance'){box.hidden=true;return;}
 box.hidden=false;
 const tools=role==='Planner'?managerTools():'';
 if(!jobs.length){
  box.innerHTML=`<section class="panel shiftPanel"><div class="flex between"><h2>Work schedule · ${scope()}</h2>${tools}</div>
   <p class="space">${role==='Planner'?'Add a contractor or assign the first activity. Each vendor can handle multiple assignments.':'The project manager has not added work in this zone yet.'}</p></section>`;
  return;
 }
 const today=todayIST(),anchor=jobs.find(j=>j.state!=='Verified'&&j.startDate)?.startDate||jobs[0].startDate||today;
 const key=project.id+':'+zone.code;
 if(key!==weekKey){weekKey=key;viewWeek=null;}
 const first=viewWeek||(anchor>datePlus(today,6)||anchor<today?anchor:today);
 const days=Array.from({length:7},(_,i)=>datePlus(first,i)).filter(Boolean);
 const short=d=>new Date(d+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const time=project.clock?.slice(11)||'';
 const timeline=jobs.map(j=>{
  const state=workState(j);
  const entry=j.updates?.at(-1);
  const own=role==='Vendor'&&current===j.i;
  const extra=entry&&active(j)?' · '+entry.percent+'% reported':'';
  const shift=days.map((day,i)=>{
   const on=j.startDate&&day>=j.startDate&&day<=j.endDate;
   return `<div class="wday ${day===today?'wToday':''}" title="${esc(j.name+' · '+prettyDate(day)+(on?' · '+shiftText(j):' · Unassigned'))}">
    ${on?`<span class="workBar ${day===j.startDate||!i?'capL':''} ${day===j.endDate||i===days.length-1?'capR':''}"></span>`:''}</div>`;
  }).join('');
  const tint=['Missed start','Overdue','Delayed','Rework'].includes(state)?'amber':state==='Verified'?'green':j.state==='Unscheduled'?'gray':j.state==='In review'?'violet':'bluebar';
  return `<div class="weekRow ${tint} ${own?'mine':''}"><div class="who">${role==='Planner'&&canMove(j)?`<button class="text rowEdit" title="Edit assignment" data-fleet="assign" data-i="${j.i}">${esc(j.vendor)}</button>`:`<b>${esc(j.vendor)}</b>`}<span>${esc(j.name)}</span>${j.auto?'<small class="autoTag">Auto · '+dayText(dayCount(j.startDate,j.endDate))+'</small>':''}</div>${shift}<div class="weekState">${badge(state,style(state))}<small>${esc(extra.slice(3))}</small></div></div>`;
 }).join('');
 const warn=jobs.find(j=>['Missed start','Overdue','Delayed','Dates needed'].includes(workState(j)));
 const next=jobs.find(onSite)||jobs.find(j=>j.state==='Scheduled')||jobs[0];
 const issue=role==='Vendor'&&current>=0?jobs[current]:warn||next;
 const message=(issue.state==='Scheduled'&&issue.phase!=='Expired'&&prerequisite(issue))||gateMessage(issue)||((issue.updates?.at(-1)?.delay&&active(issue))?'Delay reported. Review the crew update.':'')||
 (issue.state==='In review'?'Evidence is awaiting inspection.':issue.state==='Verified'?(jobs.every(j=>j.state==='Verified')?'All milestones verified.':'Inspection passed.'):issue.state==='Unscheduled'?'Draft schedule. Review the shifts before assigning work.':active(issue)?'Work is in progress. The zone is reserved.':prerequisite(issue)||'The crew can request a start.');
 const upcoming=jobs.filter(canMove).length>0;
 const nav=`<div class="weekNav"><button type="button" aria-label="Previous seven days" id="backWeek">‹</button><button type="button" id="todayWeek">Today</button><button type="button" aria-label="Next seven days" id="nextWeek">›</button></div>`;
 box.innerHTML=`<section class="panel shiftPanel">
 <div class="flex between"><div><h2>Work schedule <span>· ${esc(zone.code)}</span></h2><p>${fieldMode()?'Field schedule':'Team rehearsal'} · ${prettyDate(today)} · ${time} IST</p></div>
 <div class="flex"><strong class="weekRange">${short(first)} – ${short(days.at(-1))}</strong>${nav}
 ${role==='Planner'&&upcoming?button('dates','Edit schedule','','clock'):''}
 ${role==='Planner'&&!assigned()?button('schedule','Schedule work','primary','Planner'):''}</div></div>
 ${tools}<div class="weekScroll"><div class="weekTable" style="--cols:${days.length}">
 <div class="weekRow weekHeader"><strong>Contractor</strong>${days.map(d=>`<div class="${d===today?'wToday':''}"><small>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(d).getUTCDay()]}</small>${short(d)}</div>`).join('')}<strong>Status</strong></div>
 ${timeline}</div></div>
 <div class="weekHint ${warn===issue?'attention':''}"><b>${esc(issue.vendor)}</b> · ${esc(message)}</div>
 </section>`;
 function move(target){if(target){viewWeek=target;showWeek();}}
 $('#backWeek').onclick=()=>move(datePlus(first,-7));
 $('#nextWeek').onclick=()=>move(datePlus(first,7));
 $('#todayWeek').onclick=()=>move(today);
}
