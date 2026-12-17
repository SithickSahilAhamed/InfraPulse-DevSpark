'use strict';
// Stable keys keep prerequisites attached to the same activity when rows are removed.
let crewLine=0;
function planningZones(){
 if(shared)return project.zones;
 const zones=example().zones;
 if($('#startPlan').value==='blank')for(const z of zones)z.jobs=[];
 else if($('#runMode').value==='field')zones.forEach(fieldDefaults);
 return zones;
}
const isFieldPlan=()=>shared?fieldMode():$('#runMode').value==='field';
const planningClock=()=>shared&&project.clock?project.clock:new Date(Date.now()+19800000).toISOString().slice(0,16);
function earliestDay(){
 const clock=planningClock();
 return datePlus(clock.slice(0,10),isFieldPlan()&&clock.slice(11)>='17:00'?1:0);
}
function addWorkControls(row,container){
 row.dataset.key='new'+(++crewLine);
 const target=container.lastElementChild?.querySelector('.crewZone')?.value||(shared?zone.code:'A1');
 row.insertAdjacentHTML('beforeend',`
 <label class="crewToggle"><input class="assignNow" type="checkbox" checked> Assign work now</label>
 <div class="crewWork">
  <label>Work zone<select class="crewZone">${planningZones().map(z=>`<option value="${z.code}" ${z.code===target?'selected':''}>${esc(z.code+' · '+z.name)}</option>`).join('')}</select></label>
  <div class="crewDeps"><b>Depends on</b><div class="crewChoice"></div>
   <label class="crewToggle"><input type="checkbox" class="autoDays" checked> Calculate start after dependencies</label></div>
  <div class="fields"><label>Start date<input class="crewStart" type="date" required min="0001-01-01" max="9999-12-31" value="${earliestDay()}"></label>
  <label>Number of days<input class="crewDays" type="number" step="1" min="1" value="1" required></label></div>
  <output class="crewResult" aria-live="polite"></output>
  <label>Milestone value (₹)<input type="number" min="1" step="1" max="100000000000" class="crewAmount" placeholder="Optional · set before settlement"></label>
  <details><summary>Shift & inspection · 08:00–17:00 IST</summary>
   <div class="fields"><label>Start time<input class="crewFrom" type="time" required value="08:00"></label>
   <label>End time<input class="crewTo" type="time" required value="17:00"></label></div>
   <label>Contract check<input class="crewSpec" maxlength="150" placeholder="Confirm work against the contract"></label>
   <div class="fields"><label>Measurement<input class="crewMetric" required maxlength="48" value="Completion"></label>
   <label>Minimum<input class="crewMin" type="number" min="0.01" max="100" required step="any" value="100"></label></div>
   <label>Unit<select class="crewUnit">${['%','mm','cm','m','km','m²','m³','kg','t','MPa','units','points'].map(x=>'<option>'+x+'</option>').join('')}</select></label>
  </details>
 </div>`);
 row.addEventListener('input',e=>{
  if(e.target.classList.contains('crewZone')){delete row.dataset.custom;row.querySelector('.autoDays').checked=true;}
  if(e.target.matches('.crewChoice input'))row.dataset.custom='true';
  if(e.target.matches('.crewStart'))row.dataset.explicit='true';
  planCrew(container);
 });
 row.addEventListener('invalid',e=>{const details=e.target.closest('details');if(details)details.open=true;},true);
}
function planCrew(container,submitting=false){
 if(!container.children.length)return true;
 const zones=planningZones().map(z=>({...z,jobs:z.jobs.map(j=>({...j,key:z.code+':'+j.i})),only:new Set()}));
 const field=isFieldPlan();
 let bad=null;
 function warn(row,message){
  const out=row.querySelector('.crewResult');out.textContent=message;out.classList.add('bad');bad??=row;
 }
 for(const row of container.children){
  const get=c=>row.querySelector('.'+c);
  if(!get('assignNow'))continue;
  const assign=get('assignNow').checked;
  get('trade').required=assign;
  get('tradeTitle').textContent=assign?'Work to assign':'Scope of work (optional)';
  get('crewWork').hidden=!assign;
  for(const input of get('crewWork').querySelectorAll('input,select'))input.disabled=!assign;
  row.work=null;
  if(!assign)continue;
  const z=zones.find(z=>z.code===get('crewZone').value),i=z.jobs.length;
  const choices=get('crewChoice'),selected=new Set([...choices.querySelectorAll('input:checked')].map(el=>el.value));
  const previousFocus=document.activeElement?.closest('.crewChoice')===choices?document.activeElement.value:null;
  const available=z.jobs.map((j,k)=>`<label><input type="checkbox" value="${j.key}" ${(row.dataset.custom?selected.has(j.key):k===i-1)?'checked':''}> ${k+1} · ${esc(j.vendor||'Vendor')} · ${esc(j.name||'Activity')}</label>`).join('');
  if(available!==choices.dataset.markup){
   choices.innerHTML=available;choices.dataset.markup=available;
   if(previousFocus)[...choices.querySelectorAll('input')].find(el=>el.value===previousFocus)?.focus({preventScroll:true});
  }
  get('crewDeps').hidden=!i;
  const picks=new Set([...choices.querySelectorAll('input:checked')].map(el=>el.value));
  const needs=z.jobs.flatMap((j,k)=>picks.has(j.key)?[k]:[]);
  const auto=needs.length>0&&get('autoDays').checked;
  get('autoDays').disabled=!needs.length;
  const first=get('crewStart');
  first.readOnly=auto;
  if(!needs.length&&!row.dataset.explicit&&!i&&first!==document.activeElement)first.value=earliestDay();
  const days=get('crewDays').valueAsNumber;
  const startDate=auto?earliestDay():first.value;
  const endDate=Number.isInteger(days)&&days>0&&startDate?datePlus(startDate,days-1):'';
  const start=get('crewFrom').value,end=get('crewTo').value,unit=get('crewUnit').value;
  get('crewMin').max=unit==='%'?'100':'1000000';
  get('crewWork').querySelector('summary').textContent='Shift & inspection · '+start+'–'+end+' IST';
  const work={zone:z.code,amount:get('crewAmount').value?get('crewAmount').valueAsNumber:null,name:get('trade').value.trim(),days,needs,auto,startDate,start,end,spec:get('crewSpec').value.trim(),metric:get('crewMetric').value.trim(),unit,minimum:get('crewMin').valueAsNumber};
  row.work=work;
  z.only.add(i);
  z.jobs.push({...work,i,site:z.code,endDate,key:row.dataset.key,state:'Unscheduled',vendor:get('company').value.trim(),row});
  if(!endDate)warn(row,'Enter a start date and a positive whole number of days.');
  else if(!start||!end||start>=end)warn(row,'Set a daily shift that ends after it starts.');
  else if(submitting&&(!work.name||!work.metric))warn(row,'Enter the work and inspection measurement.');
 }
 if(!bad)for(const z of zones){
  if(!z.only.size)continue;
  let result;
  try{result=planSequence(z.jobs,{field,clock:planningClock(),only:z.only});}
  catch(e){warn(z.jobs.find(j=>j.row).row,e.message);continue;}
  for(const j of result.filter(j=>j.row)){
   const row=j.row,out=row.querySelector('.crewResult');
   const conflict=result.find(o=>o.i!==j.i&&overlapping(o,j));
   if(j.auto)row.querySelector('.crewStart').value=j.startDate;
   row.work.startDate=j.startDate;
   out.classList.remove('bad');
   out.textContent=(j.auto?'Auto · ':'')+prettyDate(j.startDate)+' → '+prettyDate(j.endDate)+' · '+dayText(j.days)+(z.jobs.some(o=>o.state!=='Unscheduled')?' · Live on save':' · Draft');
   if(conflict)warn(row,'Overlaps '+(conflict.name||'another booking')+' in '+z.code+'. Choose another start or enable automatic dates.');
   else if(j.needs.some(n=>finishes(result[n])>starts(j)))warn(row,'Choose a date after all required work or enable automatic dates.');
  }
 }
 if(bad&&submitting)bad.querySelector('.crewResult').scrollIntoView({block:'center'});
 return !bad;
}
