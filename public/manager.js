'use strict';
// Project credentials stay in this tab. Never put access keys in picker options.
const managerListKey='ip.manager.tabs.v1';
function clearManagerList(){
 try{sessionStorage.removeItem(managerListKey);}catch{}
}
function managerFrame(){
 const manager=role==='Planner';
 $('#workspace').classList.toggle('pmHome',manager);
 if(!shared){
  $('#weekly').hidden=true;
  $('#mapPanel').hidden=!manager;
  if(manager)showMap();
  trackControls35(manager&&!$('#workMap').hidden?'map':'work');
 }
 if(!manager)return;
 if(shared){
  let list=[];
  try{
   list=JSON.parse(sessionStorage.getItem(managerListKey)||'[]');
   const item={id:project.id,key:shared.key,name:project.name,pin:project.pin};
   const index=list.findIndex(p=>p.id===project.id);
   if(index<0)list.push(item);else list[index]=item;
   sessionStorage.setItem(managerListKey,JSON.stringify(list));
  }catch{list=[];}
  const bar=document.createElement('div');
  bar.className='managerBar flex between';
  bar.innerHTML=`<div>${list.length>1?'<label>Project <select id="managerPick">'+list.map((p,i)=>'<option value="'+i+'" '+(p.id===project.id?'selected':'')+'>'+esc(p.name+' · '+p.pin+' · '+p.id.slice(0,5))+'</option>').join('')+'</select></label>':'<strong>Shared project</strong>'}<p>Save your manager link from Invite team before signing out or closing this tab.</p></div>`;
  $('#toolbar').prepend(bar);
  const pick=$('#managerPick');
  if(pick)pick.onchange=()=>{
   const next=list[+pick.value];
   pick.value=list.findIndex(p=>p.id===project.id);
   if(writing)return notice('Wait for the current save to finish.',true);
   if(next&&next.id!==project.id)enterManagerProject(next.key);
  };
 }else{
  $('#toolbar').insertAdjacentHTML('afterbegin','<div class="managerBar"><strong>Practice project</strong><p>Choose New project to map a site, add your own vendors and invite your team.</p></div>');
 }
 requestAnimationFrame(()=>{
  if(liveMap&&$('#workMap').offsetWidth){
   liveMap.map.invalidateSize({animate:false});
   if(liveMap.fitOnOpen){liveMap.fitOnOpen=false;$('#fit').click();}
  }
 });
}
function enterManagerProject(key){
 try{
  sessionStorage.setItem(authStorage,key);
  location.replace(location.pathname);
 }catch{location.hash='join='+key;}
}
function locationFields(z){
 return `<div class="flex between locationHeading"><h3>Site location</h3><button type="button" id="usePosition">${icon('pin')} Use my location</button></div>
 <p>Tap the map to place the pin or enter coordinates. The PIN code alone does not set the location.</p>
 <div id="editMap" aria-label="Choose the work zone centre"></div>
 <p id="positionResult" role="status"></p>
 <div class="fields three">
 <label>Latitude<input id="lat" value="${z.lat??''}" type="number" min="-85" max="85" step="any" required></label>
 <label>Longitude<input id="lon" value="${z.lon??''}" type="number" min="-180" max="180" step="any" required></label>
 <label>Radius (m)<input id="radius" value="${z.radius}" type="number" min="5" max="5000" required></label></div>`;
}
function newManagerProject(){
 if(!permitted('new'))return;
 const z={code:'A1',radius:75};
 openSheet('New project',`<form id="managerPlan" novalidate>
 <div id="newSite">
 <div class="stepTitle">1 of 2 · Project and location</div>
 <p>Create a shared demo project with its own team and timeline. Use fictional project and vendor names.</p>
 <label>Project name<input id="newName" required maxlength="64" placeholder="e.g. Fort road restoration"></label>
 <div class="fields"><label>Road or corridor<input id="newRoad" required maxlength="48" placeholder="e.g. Main Road"></label>
 <label>PIN code<input id="newPin" required inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" placeholder="400001"></label></div>
 <div class="fields"><label>First work zone · A1<input id="newLane" required maxlength="32" placeholder="e.g. East lane"></label>
 <label>Schedule<select id="newMode"><option value="demo">Rehearsal · GPS optional</option><option value="field">Field · Camera, GPS and IST shifts</option></select></label></div>
 ${locationFields(z)}
 <p>Start with A1. You can add more zones after creation.</p>
 <div class="flex between"><button type="button" id="samplePoint">Use Mumbai sample</button><button type="submit" class="primary">Next · Add vendors</button></div>
 </div>
 <div id="newVendors" hidden>
 <div class="stepTitle">2 of 2 · Vendors and schedule</div><h3 id="planHeading"></h3>
 <p>Add one company per entry. Each new activity starts after its prerequisites by default. Change the dependencies to match the project.</p>
 <div id="managerRows"></div>
 <button id="anotherCompany" type="button">+ Add another vendor</button>
 <p>Review the draft and release the schedule in the project workspace. Use Invite team to share private role links.</p>
 <div class="flex between"><button id="backToSite" type="button">Back to location</button><button id="createManaged" type="submit" class="primary">Create project</button></div>
 </div><p role="alert" id="managerError"></p>
 </form>`);
 const form=$('#managerPlan'),site=$('#newSite'),vendors=$('#newVendors'),rows=$('#managerRows'),error=$('#managerError');
 const val=id=>$('#'+id).value.trim();
 const refresh=()=>{numberVendorRows(rows);};
 mapEditor(z,'new');
 const map=editMap;
 $('#samplePoint').onclick=()=>{
  $('#lat').value='18.93892';$('#lon').value='72.83721';
  $('#lat').dispatchEvent(new Event('change'));
  $('#positionResult').textContent='Sample site · Fort, Mumbai';
 };
 $('#newMode').onchange=()=>{$('#samplePoint').hidden=val('newMode')==='field';};
 $('#anotherCompany').onclick=()=>appendVendorRow(rows,refresh);
 $('#backToSite').onclick=()=>{
  error.textContent='';vendors.hidden=true;site.hidden=false;sheet.scrollTop=0;map.invalidateSize();
 };
 let creating=false;
 form.onsubmit=async event=>{
  event.preventDefault();
  if(creating||!permitted('new'))return;
  error.textContent='';
  if(!site.hidden){
   for(const el of site.querySelectorAll('input,select')){
    if(el.type==='text')el.value=el.value.trim();
    if(!el.reportValidity())return;
   }
   site.hidden=true;vendors.hidden=false;
   $('#planHeading').textContent=val('newName')+' · A1 · '+val('newLane');
   for(const opt of rows.querySelectorAll('.crewZone option'))opt.textContent='A1 · '+val('newLane');
   if(!rows.children.length)appendVendorRow(rows,refresh);else refresh();
   sheet.scrollTop=0;return;
  }
  if(!rows.children.length){error.textContent='Add at least one vendor for this project.';return;}
  if(!form.reportValidity())return;
  const crew=readVendorRows(rows,[]);
  if(!crew)return;
  const rehearsal=val('newMode')==='demo';
  const body={op:'create',controlled:true,name:val('newName'),road:val('newRoad'),pin:val('newPin'),rehearsal,cameraRequired:!rehearsal,vendors:crew,
   zones:[{code:'A1',name:val('newLane'),lat:+val('lat'),lon:+val('lon'),radius:+val('radius'),strict:!rehearsal,jobs:[]}]};
  creating=true;
  sheet.oncancel=e=>e.preventDefault();
  const buttons=sheet.querySelectorAll('button');
  for(const button of buttons)button.disabled=true;
  $('#createManaged').textContent='Creating…';
  try{
   const data=await requestTeam(body,'');
   enterManagerProject(data.links.admin);
  }catch(e){
   creating=false;sheet.oncancel=null;
   for(const button of buttons)button.disabled=false;
   $('#createManaged').textContent='Create project';
   error.textContent=friendlyError(e);error.scrollIntoView({block:'nearest'});
  }
 };
}

// The scope is the active project across all of its zones, never account activity.
function stageHistory(p,viewer){
 return p.events.filter(e=>{
  if(/refused|signed (in|out)|session|login|demo reset/i.test(e.stage))return false;
  if(viewer==='Inspector'&&/settlement|finance|invoice|retention|contract value/i.test(e.stage))return false;
  return /^(Project created|Work plan|Vendor (added|removed|scope)|Assignment |Allocated|Schedule |Dependent rescheduled|Started|Field update|Delay |Extension |Evidence |Verified|Returned for rework|Rework|Correction |Investigation |Discrepancy |Citizen report|Report resolved|Invoice |Finance hold|Simulated (settlement|retention))|handover/i.test(e.stage);
 });
}
function activityStage(z,j,viewer,online){
 if(j.state==='Unscheduled')return 'Draft';
 if(j.state==='Verified'){
  if(viewer==='Inspector')return 'Verified';
  if(j.paid)return 'Settlement recorded';
  if(j.gate&&j.gate!=='Eligible')return 'Verified · '+j.gate;
  if(z.reports.some(r=>r.i===j.i&&!r.closed&&(!r.public||r.hold||r.repair)))return 'Verified · On hold';
  return j.bill?'Invoice prepared':'Verified · Awaiting settlement';
 }
 if(j.extensions?.some(x=>x.status==='Pending'))return 'Extension pending';
 if(j.state==='Active'){
  const entry=j.updates?.at(-1);
  const title=j.phase==='Expired'?'Overdue':entry?.delay&&!entry.addressed?'Delayed':'In progress';
  return title+(entry?' · '+entry.percent+'%':'');
 }
 if(j.state!=='Scheduled')return j.state==='In review'?'Inspection pending':j.state;
 if(j.response?.status==='Declined')return 'Declined';
 if(online&&viewer!=='Finance'&&!j.response)return 'Awaiting acceptance';
 const depends=pending(j,z.jobs);
 if(depends.length)return 'Waiting for '+depends.map(k=>k.name).join(', ');
 const walk=z.handover?.find(t=>t.uid===j.uid&&t.state!=='Signed');
 if(walk)return 'Handover · '+walk.state;
 if(z.jobs.some(o=>o!==j&&onSite(o)))return 'Waiting for zone release';
 if(j.phase==='Expired')return 'Reschedule needed';
 if(['Upcoming','Off shift','Dates needed'].includes(j.phase))return j.phase;
 return 'Ready to start';
}
function renderAudit(){
 const el=$('#audit'),expanded=el.querySelector('details')?.open;
 el.hidden=role==='Citizen'||role==='Vendor';
 if(el.hidden){el.replaceChildren();return;}
 const history=stageHistory(project,role);
 const stages=project.zones.map(z=>{
  const verified=z.jobs.filter(j=>j.state==='Verified').length;
  return `<section class="flowZone"><h3>${esc(z.code+' · '+z.name)} <small>${verified} / ${z.jobs.length} verified</small></h3>
   <ol>${z.jobs.map(j=>`<li class="${j.state==='Verified'?'complete':j.state==='Unscheduled'?'draftStage':'inProcess'}">
    <div><strong>${esc(j.name)}</strong><p>${esc(j.vendor)}${j.startDate?' · '+esc(prettyDate(j.startDate)+(j.endDate!==j.startDate?' – '+prettyDate(j.endDate):'')):''}</p></div>
    <span>${esc(activityStage(z,j,role,!!shared))}</span></li>`).join('')}</ol>
    ${z.jobs.length?'':'<p>No work assigned yet.</p>'}</section>`;
 }).join('');
 el.innerHTML=`<div class="flex between"><div><h2 class="flex">${icon('audit')}Decision timeline</h2>
 <p>${esc(project.name)} · All work zones</p></div>${history.length?button('export','Export history','','download'):''}</div>
 <div class="flowZones">${stages}</div>
 ${history.length?`<details ${expanded?'open':''}><summary>Stage history (${history.length})</summary><div class="log">${history.reverse().map(e=>`<div class="row">${icon('check')}<div><b>${esc(e.stage)}</b> · ${esc(e.actor)} · ${esc(e.scope)}<p>${esc(e.reason)}</p></div><time>${local(e.at)}</time></div>`).join('')}</div></details>`:''}`;
}
