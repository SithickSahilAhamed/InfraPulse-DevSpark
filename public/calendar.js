'use strict';
// Scheduling uses civil dates in India. UTC here is only for calendar arithmetic.
const dayMs=86400000;
const dayISO=ms=>new Date(ms).toISOString().slice(0,10);
const defaultDate=(offset=0)=>dayISO(Date.now()+330*60000+offset*dayMs);
function datePlus(day,offset){
 const ms=Date.parse(day)+offset*dayMs;
 return Number.isSafeInteger(offset)&&ms>=Date.parse('0001-01-01')&&ms<=Date.parse('9999-12-31')?dayISO(ms):'';
}
const dayCount=(first,last)=>1+(Date.parse(last)-Date.parse(first))/dayMs;
const dayText=n=>n+(n===1?' day':' days');
const prettyDate=day=>new Date(day+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const starts=j=>(j.startDate||'')+'T'+j.start;
const finishes=j=>(j.endDate||'')+'T'+j.end;
const rangeText=j=>!j.startDate?'Dates unset':prettyDate(j.startDate)+(j.startDate===j.endDate?'':' – '+prettyDate(j.endDate))+' · '+dayText(dayCount(j.startDate,j.endDate));
const shiftText=j=>j.start+' – '+j.end+' IST'+(dailyMode()?' daily':'');
const slot=j=>rangeText(j)+' · '+shiftText(j);
function overlapping(a,b){
 return a.site===b.site&&!!a.startDate===!!b.startDate&&starts(a)<finishes(b)&&starts(b)<finishes(a);
}
function timingError(list){
 for(const [i,j] of list.entries()){
  if(!j.startDate&&!j.endDate&&j.state&&!['Scheduled','Unscheduled'].includes(j.state))continue;
  if(!j.startDate||!j.endDate||!j.start||!j.end||finishes(j)<=starts(j))return 'Set an end after the start for '+j.name+'.';
  if(dailyMode()&&j.start>=j.end)return 'Daily shifts must end after the start time for '+j.name+'.';
  const prev=list.slice(0,i).find(o=>overlapping(o,j));
  if(prev)return j.name+' overlaps '+prev.name+'. Change the dates or times, or arrange consecutive days.';
  if(j.needs.some(n=>list[n].endDate&&finishes(list[n])>starts(j)))return 'Move '+j.name+' after its prerequisites.';
 }
 return '';
}
const canMove=j=>['Unscheduled','Scheduled'].includes(j.state);
function scheduleInputs(j,i){
 const a=j.startDate||defaultDate(i),b=j.endDate||a;
 const time=(key,label,value)=>`<label>${label}<input type="time" id="${key}${i}" required value="${value}"></label>`;
 return `<div class="datesGrid">
  <label>Start date<input id="startDate${i}" type="date" required min="0001-01-01" max="9999-12-31" value="${a}"></label>
  <label>End date<input id="endDate${i}" type="date" required min="0001-01-01" max="9999-12-31" value="${b}"></label>
  <label>Days<input id="days${i}" type="number" required min="1" step="1" value="${dayCount(a,b)}"></label>
  ${time('start','Start time',j.start)}${time('end','End time',j.end)}
  <output id="span${i}" aria-live="polite"></output></div>`;
}
const timingIntro=()=>`<p>${dailyMode()?'Each day uses the same IST shift, including weekends. The zone stays reserved through inspection.':'Days include both dates. Work runs from the first start to the last end, in IST.'}</p>
 <button type="button" class="text" id="consecutive">Arrange consecutive days</button>`;
function readWindow(i){
 return Object.fromEntries(['startDate','endDate','start','end'].map(k=>[k,$('#'+k+i).value]));
}
function wireDates(list){
 const movable=list.filter(canMove);
 function summarize(i){
  const j=readWindow(i),valid=j.startDate&&j.endDate&&j.start&&j.end&&starts(j)<finishes(j);
  const out=$('#span'+i);
  out.textContent=valid?dayText(dayCount(j.startDate,j.endDate))+' · IST':'Check dates and times';
  out.classList.toggle('bad',!valid);
 }
 for(const {i} of movable){
  const first=$('#startDate'+i),last=$('#endDate'+i),num=$('#days'+i);
  for(const el of [first,last,num,$('#start'+i),$('#end'+i)])el.addEventListener('input',()=>{
   if(el===last){
    const n=dayCount(first.value,last.value);
    num.value=n>=1?n:'';
   }else if(el===first||el===num){
    if(el===first&&!num.value)num.value=1;
    if(num.valueAsNumber>=1&&first.value)last.value=datePlus(first.value,num.valueAsNumber-1);
   }
   $('#planError').textContent='';summarize(i);
  });
  summarize(i);
 }
 $('#consecutive').hidden=movable.length<2;
 $('#consecutive').onclick=()=>{
  let prev=null;
  for(const j of list){
   if(!canMove(j)){prev=j.endDate||prev;continue;}
   const i=j.i;
   if(prev){
    const first=$('#startDate'+i),last=$('#endDate'+i);
    first.value=datePlus(prev,1);
    last.value=datePlus(first.value,$('#days'+i).valueAsNumber-1);
    summarize(i);
   }
   prev=$('#endDate'+i).value;
  }
  $('#planError').textContent='';
 };
}
function showDates(){
 if(role!=='Planner'||!jobs.some(canMove))return;
 openSheet('Vendor schedule · '+scope(),`<form id="calendar">${timingIntro()}
 ${fieldMode()?`<div class="movePlan"><label>Delay in days<input type="number" id="delayDays" min="1" step="1" value="1"></label>
 <button type="button" id="pushDays">Move remaining work</button><span id="moveResult" role="status">Only unstarted work will move. Review dates before saving.</span></div>`:''}
 ${jobs.map((j,i)=>`<fieldset><legend>${esc(j.vendor)} · ${esc(j.name)}</legend>${canMove(j)?scheduleInputs(j,i)+(shared&&j.needs.length?autoControl(j):''):'<p>'+j.state+' · '+slot(j)+' · Locked</p>'}</fieldset>`).join('')}
 ${fieldMode()&&assigned()?'<label>Reason for schedule change<textarea id="changeReason" maxlength="300" required placeholder="For example, access delayed by utility clearance"></textarea></label>':''}
 <p id="planError" role="alert"></p><button class="primary space" type="submit">Save schedule</button></form>`);
 wireDates(jobs);
 if($('#pushDays'))$('#pushDays').onclick=()=>{
  const offset=$('#delayDays').valueAsNumber,feedback=$('#moveResult');
  if(!Number.isSafeInteger(offset)||offset<1){feedback.textContent='Enter a positive whole number of days.';return;}
  const fields=jobs.filter(canMove).flatMap(j=>[$('#startDate'+j.i),$('#endDate'+j.i)]);
  const dates=fields.map(el=>datePlus(el.value,offset));
  if(dates.some(d=>!d)){feedback.textContent='Check each date and the number of days.';return;}
  fields.forEach((el,i)=>{el.value=dates[i];});
  for(const j of jobs.filter(canMove))$('#endDate'+j.i).dispatchEvent(new Event('input'));
  feedback.textContent='Moved '+jobs.filter(canMove).length+' assignment(s) by '+dayText(offset)+'. Save to share the change.';
 };
 if(shared)wireAutoCalendar();
 $('#calendar').onsubmit=e=>{
  e.preventDefault();
  const windows=jobs.map((j,i)=>canMove(j)?{...readWindow(i),auto:!!$('#auto'+i)?.checked}:null);
  const err=timingError(jobs.map((j,i)=>({...j,...windows[i]})));
  if(err){$('#planError').textContent=err;return;}
  if(shared)return sendTeam('dates',{windows,reason:$('#changeReason')?.value.trim()});
  for(const j of jobs)if(canMove(j)){Object.assign(j,windows[j.i]);log('Schedule updated',j,slot(j));}
  sheet.close();update('Vendor dates saved.'+(assigned()?'':' Schedule the vendors to activate the work.'));
 };
}

function autoControl(j){
 return `<label class="crewToggle"><input type="checkbox" id="auto${j.i}" ${j.auto?'checked':''}> Calculate start after dependencies</label>`;
}
function previewSequence(list,only){
 const days=planSequence(list,{only,field:fieldMode(),clock:planningClock()});
 for(const j of days.filter(canMove)){
  const first=$('#startDate'+j.i);
  if(!first)continue;
  first.readOnly=!!j.auto&&!!j.needs.length;
  if(first.readOnly){
   first.value=j.startDate;$('#endDate'+j.i).value=j.endDate;
   $('#span'+j.i).textContent='Auto · '+dayText(dayCount(j.startDate,j.endDate));
  }
 }
 return days;
}
function wireAutoCalendar(){
 const form=$('#calendar');
 const preview=()=>{
  const list=jobs.map(j=>canMove(j)?{...j,...readWindow(j.i),auto:!!$('#auto'+j.i)?.checked}:j);
  if(list.some(j=>canMove(j)&&(!j.startDate||!j.endDate||!$('#days'+j.i).validity.valid)))return;
  try{
   const planned=previewSequence(list);
   $('#planError').textContent=timingError(planned);
   for(const j of planned)if(canMove(j)&&!j.auto)$('#span'+j.i).textContent=dayText(dayCount(j.startDate,j.endDate))+' · IST';
  }catch(e){$('#planError').textContent=e.message;}
 };
 form.addEventListener('input',preview);
 for(const el of [$('#consecutive'),$('#pushDays')])if(el)el.addEventListener('click',preview);
 preview();
}
function wireWorkDependencies(item,old){
 const form=$('#workEntry'),index=item.i,toggle=$('#auto'+index);
 const preview=()=>{
  const needs=[...form.querySelectorAll('[name=needs]:checked')].map(el=>+el.value);
  if(toggle)toggle.disabled=!needs.length;
  const auto=!!toggle?.checked&&needs.length>0;
  $('#startDate'+index).readOnly=auto;
  const input=readWindow(index);
  if(!input.startDate||!input.endDate||!$('#days'+index).validity.valid)return;
  const list=jobs.slice();
  list[index]={...item,...input,name:$('#workName').value||'New activity',site:zone.code,needs,auto};
  const only=new Set([index]);
  for(const j of list)if(j.auto&&j.needs.some(n=>only.has(n)))only.add(j.i);
  try{
   const result=previewSequence(list,only);
   if(!auto)$('#span'+index).textContent=dayText(dayCount(input.startDate,input.endDate))+' · IST';
   const changed=result.filter(j=>old&&j.i!==index&&j.startDate!==jobs[j.i].startDate);
   $('#chainPreview').textContent=changed.length?'Also moves '+changed.map(j=>j.name+' · '+rangeText(j)).join(' / '):'';
   $('#planError').textContent=timingError(result);
   return result;
  }catch(e){$('#planError').textContent=e.message;}
 };
 form.addEventListener('input',preview);preview();
 return preview;
}
