'use strict';
let shared=null, syncing=false, writing=false, liveMap, editMap, joinRunning=false;
const authStorage='ip.team.session.v1';
const cacheImages=new Map();
function teamBoot(){
 $('#rejoinForm').onsubmit=e=>{
  e.preventDefault();
  const invitation=$('#rejoinKey').value;
  e.currentTarget.reset();
  joinProject(invitation);
 };
 if(location.hash.startsWith('#site='))return;
 let saved='';
 try{saved=sessionStorage.getItem(authStorage)||'';}catch{}
 if(location.hash.startsWith('#join=')){
  const key=location.hash.slice(6);history.replaceState(null,'',location.pathname);joinProject(key);
 }else if(saved&&!location.hash)joinProject(saved);
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#join='))location.reload();});
 setInterval(pollProject,2000);
 document.addEventListener('visibilitychange',pollProject);
 window.addEventListener('online',pollProject);
 window.addEventListener('offline',()=>syncLabel(false));
}
async function requestTeam(body,key=shared?.key){
 const reply=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json',...(key?{'X-Infra-Key':key}:{})},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});
 const result=await reply.json();
 if(!reply.ok)throw Object.assign(Error(result.error||'Connection failed.'),{status:reply.status});
 return result;
}
const friendlyError=e=>e.status||e.local?e.message:'Connection interrupted. Check your network and the latest project status before retrying.';
async function joinProject(raw){
 if(joinRunning||account)return;
 const [key,preferred]=raw.trim().split('#join=').at(-1).split('~');
 if(!/^[a-f0-9]{32}\.(?:[a-z]{5,12}|vendor[a-f0-9]{16})\.[a-f0-9]{32}$/.test(key)){
  $('#joinError').textContent='This invitation is incomplete. Ask your project manager for a new link.';return;
 }
 joinRunning=true;
 $('#joinError').textContent='Connecting…';
 for(const b of document.querySelectorAll('.loginContent button'))b.disabled=true;
 try{
  const data=await requestTeam({op:'read'},key);
  const token=key;
  shared={key:token,links:data.links,version:0,connected:true};
  try{sessionStorage.setItem(authStorage,token);}catch{}
  $('#joinError').textContent='';
  account=teamAccount(data.role,data.project);
  if(account.role!=='Planner')clearManagerList();
  if(account.role==='Vendor')loadBundle();
  $('#loginPage').hidden=true;$('#workspace').hidden=false;
  await adopt(data,preferred,true);
  await loadProfile();
  window.scrollTo(0,0);
 }catch(e){
  if(e.status===401)try{clearManagerList();sessionStorage.removeItem(authStorage);if(portalKey())loadVendorProjects();}catch{}
  if(shared){syncLabel(false);notice(friendlyError(e),true);}
  else {$('#joinError').textContent=friendlyError(e);$('#joinError').scrollIntoView({block:'nearest'});}
 }finally{
  joinRunning=false;
  for(const b of document.querySelectorAll('.loginContent button'))b.disabled=false;
 }
}
function syncLabel(ok){
 if(!shared)return;
 shared.connected=ok;
 if($('#sync')){$('#sync').textContent=ok?'Live · Revision '+shared.version:'Reconnecting…';$('#sync').className=ok?'live':'bad';}
}
function leaveTeam(){
 if(portalKey())return endVendorSession();
 clearManagerList();
 try{sessionStorage.removeItem(authStorage);}catch{}
 location.replace(location.pathname);
}
function invitation(r){
 const token=r===account.id?shared.key:shared.links?.[r];
 if(!token)return '';
 const destination=r.startsWith('vendor')&&!zone.jobs.some(j=>j.vendorId===r)?workFor(r)[0]?.site||zone.code:zone.code;
 return location.origin+'/#join='+token+'~'+destination;
}
function inviteTeam(){
 if(!shared?.links)return;
 const ids=['admin',...project.vendors.map(v=>v.id),'inspector','finance','citizen',...(project.controlled?['controller']:[])];
 openSheet('Invite your team',`<p><b>First, save your Project Manager link.</b> Then select Copy link beside each teammate’s role and send it privately. They can open it directly on their device. Anyone with the link can act in that role.</p>
 <div class="flex space"><button data-fleet="addVendor">+ Add vendor</button><button class="primary" data-fleet="assign">+ Assign work</button></div>
 <div class="inviteList">${ids.map(id=>{
  const a=teamAccount(id),list=workFor(id);
  const description=id==='admin'?'Your private access':a.role==='Vendor'?'Vendor · '+(contractorById(id).scope?contractorById(id).scope+' · ':'')+(list.map(j=>j.site+' · '+j.name).join(' / ')||'No assignments yet'):a.description;
  if(a.role==='Vendor'&&contractorById(id)?.username)return `<div class="inviteRow"><div><b translate="no">${esc(a.label)}</b><p translate="no">${esc(contractorById(id).username)}</p></div><span>Vendor sign-in</span></div>`;
  if(!invitation(id))return '';
  return `<div class="inviteRow"><div><b>${esc(a.label)}</b><p class="small">${esc(description)}</p></div><div class="flex">${a.role==='Vendor'?`<button data-fleet="assign" data-vendor="${id}" aria-label="Assign work to ${esc(a.label)}">Assign work</button>`:''}<button data-copy="${id}" aria-label="Copy ${esc(a.label)} link">Copy link</button></div></div>`;
 }).join('')}</div><div id="copyResult" role="status"></div>
 <p>Vendors with a username use Vendor sign-in. Other roles use their private link.</p>`);
 searchableRows('.inviteRow');
 for(const b of sheet.querySelectorAll('[data-copy]'))b.onclick=async()=>{
  const link=invitation(b.dataset.copy);
  if(!link)return;
  try{await navigator.clipboard.writeText(link);$('#copyResult').textContent='Private link copied for '+teamAccount(b.dataset.copy).label+'.';}
  catch{$('#copyResult').innerHTML='<label>Copy this private link<input readonly></label>';const field=$('#copyResult input');field.value=link;field.select();}
 };
}
async function hydrateTeam(p){
 for(const z of p.zones)for(const j of z.jobs){
  const prev=shared.version&&project?.zones.find(o=>o.code===z.code)?.jobs.find(o=>o.uid===j.uid&&o.vendorId===j.vendorId);
  j.draft=prev&&prev.state===j.state&&prev.history.length===j.history.length?prev.draft:draft();
  for(const r of j.history)if(r.images){
   r.images=await Promise.all(r.images.map(async (id,k)=>{
    if(id==='illustration')return roadScene((r.scene??j.i%3)+k*.5,r.rev>1);
    if(!cacheImages.has(id))cacheImages.set(id,(await requestTeam({op:'photo',image:id})).content);
    return cacheImages.get(id);
   }));
  }
 }
}
async function adopt(data,preferred,first=false,passive=false){
 if(data.version<=shared.version)return;
 await hydrateTeam(data.project);
 if(data.version<=shared.version||passive&&(writing||(sheet.open&&!$('.inviteList'))||jobs[current]?.draft.busy))return;
 const remember=passive?[...document.querySelectorAll('#view input[id],#view textarea[id],#view select[id]')].map(el=>({id:el.id,value:el.value,checked:el.checked,focus:document.activeElement===el})): [];
 const chosen=jobs?.[current]?.uid,oldJob=jobs?.[review]?.uid;
 const oldReview=review,oldRev=jobs?.[review]?.history.length;
 const p=data.project;
 const assignedSite=first&&data.role.startsWith('vendor')&&!p.zones.some(s=>s.code===preferred&&s.jobs.some(j=>j.vendorId===data.role))?
  p.zones.find(s=>s.jobs.some(j=>j.vendorId===data.role&&j.state!=='Verified'))||p.zones.find(s=>s.jobs.some(j=>j.vendorId===data.role)):null;
 const reviewSite=first&&!preferred&&data.role==='inspector'?p.zones.find(s=>s.jobs.some(j=>j.state==='In review')):null;
 const z=assignedSite||reviewSite||p.zones.find(o=>o.code===(first?preferred:preferred||zone.code))||p.zones[0];
 if(data.links)shared.links=data.links;
 account=teamAccount(data.role,p);
 projects=[p];selectZone(p,z);
 if(role==='Vendor'){
  const selected=jobs.find(j=>j.uid===chosen&&j.vendorId===account.id);
  if(selected)current=selected.i;
 }
 if(role==='Inspector'){
  const pending=jobs.find(j=>j.state==='In review');
  review=(!first&&jobs.find(j=>j.uid===oldJob))?.i??pending?.i??0;
  if(passive&&pending&&jobs[review].state!=='In review'&&!remember.some(o=>o.focus))review=pending.i;
 }
 shared.version=data.version;
 render();syncLabel(true);
 for(const o of remember){
  const el=document.getElementById(o.id);
  if(!el||el.type==='file'||el.id==='myWork'||el.id==='target'&&![...el.options].some(opt=>opt.value===o.value))continue;
  if(role==='Inspector'&&!o.id.startsWith('finding')&&(jobs[review]?.uid!==oldJob||review!==oldReview||oldRev!==jobs[review]?.history.length))continue;
  el.value=o.value;if(el.type==='checkbox')el.checked=o.checked;
  if(o.focus)el.focus({preventScroll:true});
 }
 if(role==='Inspector'&&$('#copilot'))EvidenceAI.copilot();
 const last=p.events.at(-1);
 if(data.message)notice(data.message,last?.stage?.includes('refused')||['The scheduled start','The start window','Outside daily','Ask the Project Manager'].some(s=>data.message.startsWith(s))||data.message.includes('cannot start')||data.message.includes('holds '));
 else if(passive&&displayPrefs.alerts)notice(last?last.actor+' · '+last.stage+' · '+last.scope:'Team update received. Check the latest work status.');
}
async function pollProject(){
 if(!shared||!account||syncing||writing||joinRunning||document.hidden||(sheet.open&&!$('.inviteList'))||jobs[current]?.draft.busy)return;
 syncing=true;
 try{
  const data=await requestTeam({op:'read',version:shared.version,clock:project.clock});
  if(data.unchanged&&data.phases&&data.version===shared.version&&!writing&&!sheet.open&&!jobs[current]?.draft.busy&&data.clock>project.clock&&data.phases.length===project.zones.length){
   if(data.inbox)project.inbox=data.inbox;
   project.clock=data.clock;
   let changed=false;
   project.zones.forEach((z,k)=>z.jobs.forEach((j,i)=>{
    if(j.phase!==data.phases[k][i])changed=true;
    j.phase=data.phases[k][i];
   }));
   if(changed&&(role==='Planner'||role==='Vendor'||role==='Citizen')){
    const saved=[...document.querySelectorAll('#view input[id],#view textarea[id],#view select[id]')].map(el=>[el.id,el.value,el.checked,document.activeElement===el]);
    render();
    for(const [id,val,flag,focused] of saved){
     const el=document.getElementById(id);if(!el)continue;
     el.value=val;if(el.type==='checkbox')el.checked=flag;
     if(focused)el.focus({preventScroll:true});
    }
   }
   else {showWeek();civicQueue();operationsPanel();renderDesk();}
  }
  if(!data.unchanged&&!writing)await adopt(data,null,false,true);
  syncLabel(true);
 }catch(e){syncLabel(false);if(e.status===401){try{clearManagerList();sessionStorage.removeItem(authStorage);}catch{}location.replace(location.pathname);}}
 finally{syncing=false;}
}
// A teammate can read an alert or change another activity while a form is open.
// Retry once only when the exact work package and its decisions are unchanged.
async function submitOperation(body){
 try{return await requestTeam(body);}
 catch(e){
  if(e.status!==409||!['progress','extension','impact','accept','decline','approveDelay','rejectDelay','withdrawDelay'].includes(body.op))throw e;
  const currentJob=p=>p.zones.find(z=>z.code===body.zone)?.jobs[body.i];
  const before=currentJob(project),snapshot=await requestTeam({op:'read',version:0}),after=currentJob(snapshot.project);
  const signature=j=>JSON.stringify([j.uid,j.vendorId,j.vendor,j.name,j.state,j.startDate,j.endDate,j.start,j.end,j.needs,j.spec,j.metric,j.minimum,j.unit,j.response,j.extensions,j.updates,j.history.length]);
  if(!before||!after||snapshot.version===body.version||signature(before)!==signature(after))throw e;
  return requestTeam({...body,version:snapshot.version});
 }
}
async function sendTeam(op,extra={}){
 if(writing)return;
 writing=true;
 const body={op,version:shared.version,zone:zone.code,...extra};
 try{
  if(zone.strict&&(op==='start'||(['extension','progress'].includes(op)&&body.photo))){
   try{body.geo=await getFix(zone);}catch(e){throw Object.assign(e,{local:true});}
  }
  const sending=op==='submit'?jobs[current]:null;
  if(sending)body.evidence=await shareEvidence(sending.draft);
  const data=await submitOperation(body);
  if(sending)removeFieldDraft(sending);
  if(['approval','compareReport','transfer','fund','bill','retention','award','settle','freeze','release','decline','extension','approveDelay','rejectDelay','withdrawDelay','seen','schedule','publish','plan','dates','progress','vendorAdd','vendorRename','vendorRemove','assign','unassign'].includes(op))sheet.close();
  const addedZone=op==='vendorAdd'&&body.vendors?.find(v=>v.work)?.work.zone;
  await adopt(data,body.plan?.code||addedZone);
  if(op==='seen')openInbox();
  if(['schedule','publish'].includes(op))sharedQR();
  if(['vendorAdd','vendorRename','vendorRemove'].includes(op)&&!addedZone)roster();
 }catch(e){
  if(e.status===409){sheet.close();writing=false;await pollProject();}
  if(!e.status&&!e.local)syncLabel(false);
  const err=friendlyError(e);
  if(sheet.open&&$('#planError'))$('#planError').textContent=err;
  else notice(err,true);
 }finally{writing=false;}
}
async function shareEvidence(d){
 const consent=$('#consent')?.checked===true;
 const results=structuredClone(d.results),tools=d.tools?structuredClone(d.tools):undefined,images=[];
 for(const [k,src] of d.images.entries()){
  if(src.startsWith('data:image/svg')){images.push('illustration');continue;}
  if(!consent)throw Object.assign(Error('Allow compressed previews to be shared before submitting.'),{local:true});
  const im=new Image();im.src=src;await im.decode();
  const c=document.createElement('canvas');
  let preview;
  for(const size of [1280,960,720,480]){
   const scale=Math.min(1,size/Math.max(im.width,im.height));
   c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
   c.getContext('2d').drawImage(im,0,0,c.width,c.height);
   preview=c.toDataURL('image/jpeg',0.77);
   if(preview.length<250000)break;
  }
  if(d.previews?.[k]){
   preview=d.previews[k];const sent=new Image();sent.src=preview;await sent.decode();
   c.width=sent.width;c.height=sent.height;
  }
  for(const o of [...results[k],...(tools?.[k]||[])]){o.x*=c.width/im.width;o.r*=c.width/im.width;o.y*=c.height/im.height;o.b*=c.height/im.height;}
  images.push(preview);
 }
 return {consent,analysis:d.analysis,sharePublic:$('#publicConsent')?.checked===true,images,results,tools,times:d.times,quality:d.quality,geo:d.geo,stamps:d.stamps};
}


function sharedAction(action,i){
 if(action==='logout'){leaveTeam();return true;}
 if(['reset','clear','import'].includes(action))return true;
 if(writing&&action!=='dismiss'){notice('Saving your change…');return true;}
 switch(action){
 case 'progress':progressForm();break;
 case 'qr':sharedQR();break;
 case 'schedule':if(jobs.some(j=>!j.startDate))showDates();else boardSettings(true);break;
 case 'conflict':sendTeam(action);break;
 case 'start':sendTeam(action,{i:current});break;
 case 'settle':moneyForm(jobs[i],'settle');break;
 default:return false;
 }
 return true;
}
function sharedFrame(){
 try{sessionStorage.setItem(authStorage,shared.key+'~'+zone.code);}catch{}
 $('#storage').textContent='Online project · Updates every 2 seconds · Reopen with your private link or vendor account';
 for(const el of document.querySelectorAll('#workspace [data-act]')){
  if(['import'].includes(el.dataset.act))el.remove();
 }
 if(role==='Citizen')$('#view details')?.remove();
 if(role==='Vendor'&&queuedKeys().length&&!queueBusy)queueMicrotask(syncOutbox);
 $('#projectActions').innerHTML=(role!=='Citizen'?'<button id="inbox">Notifications</button>':'')+
  (role==='Planner'?'<button id="invite" class="primary">Invite team</button>':'');
 if($('#invite'))$('#invite').onclick=inviteTeam;
 if(sheet.open&&$('.inviteList')){sheet.close();inviteTeam();}
 syncLabel(shared.connected);showWeek();showMap();civicQueue();operationsPanel();renderDesk();
}
function buildMap(node,center,zoom){
 const m=L.map(node,{scrollWheelZoom:false,attributionControl:false}).setView(center,zoom);
 L.control.attribution({prefix:false}).addTo(m);
 InfraStreets.attach(m,node);
 L.control.scale({imperial:false}).addTo(m);
 return m;
}
// Display only. Keep workflow status, scheduling and selection in their existing handlers.
function mapZoneKind(z){
 if(z.jobs.some(j=>onSite(j)||(j.state==='Scheduled'&&j.phase==='Open'&&j.response?.status!=='Declined')))return 'booked';
 // Verified work alone does not establish an excavation restriction.
 if(z.digLock===true)return 'locked';
 return z.jobs.length&&z.jobs.every(j=>j.state==='Unscheduled')?'proposed':'idle';
}
function mapZoneIcon(code,focus=false){
 const label=document.createElement('span');
 label.textContent=code;
 return L.divIcon({className:'ipZonePin'+(focus?' ipZoneFocus':''),html:label,iconSize:[46,32],iconAnchor:[23,16]});
}
function showMap(){
 $('#mapPanel').hidden=false;sampleRibbon();
 const located=project.zones.filter(z=>Number.isFinite(z.lat)&&Number.isFinite(z.lon));
 const ready=located.includes(zone);
 $('#mapCoords').hidden=$('#workMap').hidden=$('#fit').hidden=!ready;
 $('#place').hidden=role!=='Planner'||assigned();
 if(!ready){
  $('#mapLabel').textContent=siteLabel()+' · No location saved';
  $('#zoneList').replaceChildren();return;
 }
 const center=[zone.lat,zone.lon],signature=JSON.stringify(project.zones.map(z=>[z.code,z.lat,z.lon,z.radius]));
 $('#mapLabel').textContent=(zone.sampleLocation?'Sample · Fort, Mumbai · ':'')+project.road+' · '+siteLabel()+' · PIN '+project.pin+' · '+zone.radius+' m radius · '+(zone.strict?'GPS required':'GPS optional');
 $('#mapCoords').textContent=zone.lat.toFixed(5)+', '+zone.lon.toFixed(5);
 $('#mapCoords').href='https://www.openstreetmap.org/?mlat='+zone.lat+'&mlon='+zone.lon+'#map=17/'+zone.lat+'/'+zone.lon;
 if(!liveMap){
  const map=buildMap($('#workMap'),center,16);
  liveMap={map,layer:L.layerGroup().addTo(map)};
  $('#fit').onclick=()=>map.fitBounds(project.zones.filter(z=>Number.isFinite(z.lat)&&Number.isFinite(z.lon)).reduce((bounds,z)=>bounds.extend(L.latLng(z.lat,z.lon).toBounds(2*z.radius)),L.latLngBounds([])),{padding:[45,45],maxZoom:17,animate:false});
 }
 const {map,layer}=liveMap;layer.clearLayers();
 located.forEach(z=>{
  const focus=z===zone,pos=[z.lat,z.lon],state=!z.jobs.length?'No work':z.jobs.every(j=>j.state==='Verified')?'Verified':z.jobs.some(onSite)?'Occupied':z.jobs[0].state==='Unscheduled'?'Unscheduled':'Scheduled';
  const kind=mapZoneKind(z);
  const choose=()=>{if(!focus&&!writing){selectZone(project,z);changeRole(role);}};
  L.circle(pos,{radius:z.radius,...InfraStreets.zoneStyle(kind,focus)}).addTo(layer).on('click',choose);
  const marker=mapZoneIcon(z.code,focus);
  L.marker(pos,{icon:marker,title:z.name+' · '+state,zIndexOffset:focus?500:0}).bindTooltip(esc(z.name)+' · '+state,{direction:'bottom',offset:[0,10]}).addTo(layer).on('click',choose);
 });
 InfraStreets.refresh(map);
 if(liveMap.signature!==signature){liveMap.fitOnOpen=true;if($('#workMap').offsetWidth)$('#fit').click();}
 else if(zone.code!==liveMap.code)map.panTo(center);
 liveMap.signature=signature;liveMap.code=zone.code;
 $('#zoneList').innerHTML=project.zones.map((z,i)=>button('zone',esc(z.code)+' · '+(!z.jobs.length?'No work':z.jobs.every(j=>j.state==='Verified')?'Verified':z.jobs.find(onSite)?.state||z.jobs[0].state),'','',ref(i)+' aria-pressed="'+(z===zone)+'"')).join('');
}
function mapEditor(z,mode){
 if(editMap)editMap.remove();
 const map=editMap=buildMap($('#editMap'),[z.lat??(mode==='new'?null:zone.lat)??18.93892,z.lon??(mode==='new'?null:zone.lon)??72.83721],16);
 if(mode!=='new')for(const other of project.zones)if(other!==z&&other.lat!=null&&other.lon!=null){
  const point=[other.lat,other.lon];
  L.circle(point,{radius:other.radius,...InfraStreets.zoneStyle(mapZoneKind(other)),interactive:false}).addTo(map);
  L.marker(point,{icon:mapZoneIcon(other.code),interactive:false,keyboard:false}).addTo(map);
 }
 InfraStreets.refresh(map);
 const inputs=['lat','lon','radius'].map(id=>$('#'+id));
 for(const el of inputs)el.required=true;
 const circle=L.circle(map.getCenter(),{radius:z.radius,...InfraStreets.zoneStyle('proposed',true),interactive:false});
 const code=$('#zoneCode');
 const pin=L.marker(map.getCenter(),{icon:mapZoneIcon(z.code,true),interactive:false});
 if(code)code.addEventListener('input',()=>pin.setIcon(mapZoneIcon(code.value.trim().slice(0,4)||z.code,true)));
 const message=$('#positionResult'),locate=$('#usePosition');
 let revision=0;
 function redraw(move){
  revision++;message.textContent='';
  const [lat,lon,radius]=inputs.map(el=>el.valueAsNumber);
  if(inputs.some(el=>!el.validity.valid)){circle.remove();pin.remove();InfraStreets.refresh(map);message.textContent='Select a site and enter a valid radius.';return;}
  pin.setLatLng([lat,lon]).addTo(map);
  circle.setLatLng([lat,lon]).setRadius(radius).addTo(map);
  InfraStreets.refresh(map);
  if(move)map.fitBounds(circle.getBounds(),{maxZoom:17,padding:[24,24],animate:false});
 }
 map.on('click',e=>{
  const pt=e.latlng.wrap();
  $('#lat').value=pt.lat.toFixed(6);$('#lon').value=pt.lng.toFixed(6);redraw(false);
 });
 for(const input of inputs)input.onchange=()=>redraw(true);
 locate.onclick=()=>{
  const ticket=++revision;
  const fail=()=>{locate.disabled=false;if(revision===ticket)message.textContent='GPS unavailable. Tap the map or enter the coordinates.';};
  if(!navigator.geolocation)return fail();
  locate.disabled=true;message.textContent='Finding your location…';
  navigator.geolocation.getCurrentPosition(pos=>{
   locate.disabled=false;
   if(ticket!==revision||map!==editMap||!sheet.open||!locate.offsetWidth)return;
   inputs[0].value=pos.coords.latitude.toFixed(6);inputs[1].value=pos.coords.longitude.toFixed(6);
   redraw(true);message.textContent='Device location · ±'+Math.round(pos.coords.accuracy)+' m. Check the pin before saving.';
  },fail,{enableHighAccuracy:true,timeout:12000,maximumAge:0});
 };
 if(z.lat!=null&&z.lon!=null)redraw(true);
 else message.textContent='Choose the centre of the work zone.';
}

