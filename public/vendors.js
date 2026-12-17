'use strict';
const contractorById=id=>project.vendors?.find(v=>v.id===id);
const workFor=id=>project.zones.flatMap(z=>z.jobs.filter(j=>j.vendorId===id));
const teamAccount=(id,p=project)=>{
 const v=p.vendors?.find(v=>v.id===id);
 if(v)return {id,label:v.name,role:'Vendor'};
 return accounts.find(a=>a.id===id&&a.role!=='Vendor');
};
const managerTools=()=>`<div class="flex peopleTools"><button data-fleet="vendors">Vendors (${project.vendors.length})</button><button data-fleet="addVendor">+ Add vendor</button><button data-fleet="assign" class="primary">+ Assign work</button></div>`;
function searchableRows(selector){
 const rows=Array.from(sheet.querySelectorAll(selector));
 if(rows.length<5)return;
 rows[0].parentElement.insertAdjacentHTML('beforebegin','<label>Find a vendor or activity<input type="search" id="vendorFilter" placeholder="Search by name, work or zone"></label><p id="filterInfo" role="status" class="small"></p>');
 $('#vendorFilter').oninput=e=>{
  const term=e.target.value.trim().toLowerCase();
  for(const row of rows)row.hidden=!row.textContent.toLowerCase().includes(term);
  $('#filterInfo').textContent=term?rows.filter(row=>!row.hidden).length+' matches':'';
 };
}
function roster(){
 openSheet('Project vendors',`<p>Each vendor has one private link for all their work across zones. Use Invite team to share it.</p>
 <div class="flex space"><button data-fleet="addVendor" class="primary">+ Add vendor</button><button data-fleet="invite">Invite team</button></div>
 <div class="vendorRows">${project.vendors.map(v=>{
  const list=workFor(v.id);
  return `<div class="vendorRow"><div><b>${esc(v.name)}</b>
  <p>${list.length?list.map(j=>esc(j.site+' · '+j.name+' · '+statusInZone(j))).join('<br>'):'No work assigned'}</p></div>
  <div class="flex"><button data-fleet="assign" data-vendor="${v.id}">Assign in ${zone.code}</button><button class="text" data-fleet="rename" data-vendor="${v.id}">Rename</button>${list.length?'':`<button class="text" data-fleet="removeVendor" data-vendor="${v.id}">Remove</button>`}</div></div>`;
 }).join('')||'<p class="space">Add your first contractor, then assign an activity.</p>'}</div>`);
 searchableRows('.vendorRow');
}
function statusInZone(j){return jobs.includes(j)?workState(j):j.state;}
function addVendorForm(previous=null){
 openSheet(previous?'Rename vendor':'Add vendor',`<form id="vendorEntry"><label>Vendor or company name<input id="vendorName" maxlength="64" required value="${esc(previous?.name||'')}" placeholder="e.g. Southline Utilities"></label>
 <p>${previous?'This updates the name across this project and keeps the same private link. To replace the contractor, create a new vendor and reassign upcoming work.':'Add the contractor once, then assign work in any project zone. Their private link will appear under Invite team.'}</p>
 <p id="planError" role="alert"></p><div class="flex space"><button type="submit" class="primary">${previous?'Save name':'Add vendor'}</button><button type="button" data-fleet="vendors">View vendors</button></div></form>`);
 $('#vendorEntry').onsubmit=e=>{
  e.preventDefault();const name=$('#vendorName').value.trim();
  if(!name){$('#planError').textContent='Enter a vendor name.';return;}
  if(previous)sendTeam('vendorRename',{vendorId:previous.id,name});else sendTeam('vendorAdd',{name});
 };
 $('#vendorName').focus();
}
function workForm(i,preferred){
 const old=Number.isInteger(i)?jobs[i]:null;
 if(old&&!canMove(old))return;
 const index=old?i:jobs.length,prev=jobs.slice(0,index);
 const base=prev.reduce((d,j)=>j.endDate>=d?datePlus(j.endDate,1):d,dailyMode()&&project.clock.slice(11)>='17:00'?datePlus(todayIST(),1):todayIST());
 const item=old||{i:index,state:'Unscheduled',startDate:base,endDate:base,start:'08:00',end:'17:00',name:'',metric:'Completion',unit:'%',minimum:100,spec:'',needs:index?[index-1]:[]};
 const selected=preferred||old?.vendorId||project.vendors[0]?.id||'';
 const live=assigned();
 const units=['%','mm','cm','m','km','m²','m³','kg','t','MPa','units','points'];
 openSheet((old?'Edit assignment':'Assign work')+' · '+scope(),`<form id="workEntry">
 <div class="fields">
 <label>Vendor<select id="pickVendor">${project.vendors.map(v=>`<option value="${v.id}" ${selected===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}<option value="" ${selected?'':'selected'}>+ New vendor</option></select></label>
 <label>Activity<input id="workName" maxlength="80" required value="${esc(item.name)}" placeholder="e.g. Stormwater drain installation"></label>
 </div><label id="newVendorLine">New vendor name<input id="newVendorName" maxlength="64" placeholder="Enter a company name"></label>
 <fieldset><legend>Schedule</legend>
 <p>${dailyMode()?'Daily shift in IST, including weekends.':'The first start and final end use IST.'} Dates reserve this zone through handover.</p>
 ${scheduleInputs(item,index)}<button type="button" id="consecutive" hidden></button>
 ${prev.length?`<b>Required sign-offs</b><p>Select earlier work that must be verified first.</p>
 <div class="requires">${prev.map(j=>`<label><input type="checkbox" name="needs" value="${j.i}" ${item.needs.includes(j.i)?'checked':''}> ${esc(j.name)} · ${esc(j.vendor)} · ${j.endDate?prettyDate(j.endDate):'Dates unset'}</label>`).join('')}</div>`:'<p>This is the first activity in this zone.</p>'}
 </fieldset>
 <fieldset><legend>Inspection requirements</legend>
 <label>Contract check<input id="workSpec" required maxlength="150" placeholder="e.g. Confirm installed length against the approved drawing" value="${esc(item.spec)}"></label>
 <div class="fields three"><label>Measurement<input id="workMetric" required maxlength="48" value="${esc(item.metric)}"></label>
 <label>Minimum<input id="workMin" required type="number" step="any" min="0.01" value="${item.minimum}"></label>
 <label>Unit<select id="workUnit">${units.map(u=>`<option ${u===item.unit?'selected':''}>${u}</option>`).join('')}</select></label></div></fieldset>
 ${live&&old?'<label>Reason for change<textarea id="workReason" required maxlength="300"></textarea></label>':''}
 <p>${live?'This change goes live when you save it.':'Review the plan, then schedule the work to let vendors start.'}</p>
 <p id="planError" role="alert"></p>
 <div class="flex space"><button class="primary" type="submit">${old?'Save changes':live?'Assign and schedule':'Add assignment'}</button>
 ${old?`<button type="button" class="danger" data-fleet="removeWork" data-i="${i}">Remove assignment</button>`:''}</div></form>`);
 const choose=()=>{$('#newVendorLine').hidden=!!$('#pickVendor').value;$('#newVendorName').required=!$('#pickVendor').value;};
 $('#pickVendor').onchange=choose;choose();
 const cap=()=>{$('#workMin').max=$('#workUnit').value==='%'?'100':'1000000';};
 $('#workUnit').onchange=cap;cap();
 wireDates([item]);
 $('#workEntry').onsubmit=e=>{
  e.preventDefault();
  const value=id=>$('#'+id).value.trim();
  const work={vendorId:value('pickVendor'),newVendor:value('newVendorName'),name:value('workName'),spec:value('workSpec'),metric:value('workMetric'),unit:value('workUnit'),minimum:+value('workMin'),...readWindow(index),needs:Array.from(document.querySelectorAll('#workEntry [name=needs]:checked'),x=>+x.value)};
  const list=jobs.slice();list[index]={...item,...work,site:zone.code};
  const issue=timingError(list);
  if(issue){$('#planError').textContent=issue;return;}
  if(!work.name||!work.spec||!work.metric||!(work.vendorId||work.newVendor)){$('#planError').textContent='Complete the assignment fields.';return;}
  sendTeam('assign',{...(old?{i}:{}),work,reason:$('#workReason')?.value.trim()});
 };
}
function removeForm(id,i){
 const person=id?contractorById(id):null,job=jobs[i];
 if(!person&&!job)return;
 openSheet(person?'Remove vendor?':'Remove assignment?',`<form id="removeEntry">
 <p>${person?esc(person.name)+' will lose access to this project.':esc(job.name)+' will be removed from '+scope()+'. The vendor stays on the project.'}</p>
 ${!person&&assigned()?'<label>Reason for removal<textarea id="removeReason" maxlength="300" required></textarea></label>':''}
 <p id="planError" role="alert"></p><div class="flex space"><button class="danger" type="submit">Confirm removal</button>${button('closeSheet','Cancel','','','type="button"')}</div></form>`);
 $('#removeEntry').onsubmit=e=>{e.preventDefault();if(person)sendTeam('vendorRemove',{vendorId:id});else sendTeam('unassign',{i,reason:$('#removeReason')?.value.trim()});};
}
function vendorSelector(){
 const own=project.zones.flatMap(z=>z.jobs.filter(j=>j.vendorId===account.id).map(j=>({z,j})));
 if(!own.length)return '<section class="panel"><h2>No work assigned yet</h2><p>Your Project Manager can assign work to this vendor. Updates appear here automatically.</p></section>';
 return `<div class="workPicker"><label>My assignments (${own.length})<select id="myWork">${current===-1?'<option value="">Choose your assignment</option>':''}${own.map(({z,j})=>`<option value="${j.uid}" ${z===zone&&j.i===current?'selected':''}>${esc(z.code+' · '+j.name+' · '+j.state)}</option>`).join('')}</select></label></div>`;
}
document.addEventListener('change',e=>{
 if(e.target.id!=='myWork'||!shared||role!=='Vendor')return;
 for(const z of project.zones){
  const j=z.jobs.find(o=>o.uid===e.target.value&&o.vendorId===account.id);
  if(j){selectZone(project,z);current=j.i;update();break;}
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-fleet]');
 if(!el||!shared||role!=='Planner'||writing)return;
 const {fleet,vendor,i}=el.dataset;
 if(sheet.open)sheet.close();
 switch(fleet){
  case 'invite':inviteTeam();break;
  case 'vendors':roster();break;
  case 'addVendor':addVendorForm();break;
  case 'rename':addVendorForm(contractorById(vendor));break;
  case 'assign':workForm(i===undefined?null:+i,vendor);break;
  case 'removeVendor':removeForm(vendor);break;
  case 'removeWork':removeForm(null,+i);break;
 }
});

