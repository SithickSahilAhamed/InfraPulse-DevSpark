'use strict';
let shared=null, syncing=false, writing=false, liveMap, editMap, joinRunning=false;
const authStorage='ip.team.session.v1';
const cacheImages=new Map();
function teamBoot(){
 if(location.hash.startsWith('#site='))return;
 const show=mode=>{
  const solo=mode==='solo',create=mode==='create',join=mode==='join';
  if(solo)loadBundle();
  $('#solo').hidden=!solo;$('#online').hidden=solo;
  $('#joinPanel').hidden=!join;$('#demoPanel').hidden=mode!=='demo';
  $('#createForm').hidden=$('#customFoot').hidden=$('#createHelp').hidden=!create;
  const tab=solo?'demo':mode;
  for(const [id,k] of [['teamTab','join'],['configure25','create'],['demo35','demo']]){
   $('#'+id).setAttribute('aria-pressed',String(k===tab));$('#'+id).onclick=()=>show(k);
  }
  $('#loginTitle').textContent=({join:'Join your team',create:'Create a project',demo:'Try InfraPulse',solo:'Choose a role'})[mode];
  $('#loginProject').textContent=solo?project.name:'One project for your whole team.';
  $('#loginZone').textContent=solo?project.road+' · '+siteLabel():'Plan work, check site photos and track payments together.';
  $('.demoLine').innerHTML='<i></i> '+(solo?'Practice on this device':create?'Project manager setup':join?'Shared project access':'Sample data only');
  $('#joinError').textContent='';
  if(!join){$('#joinKey').value='';$('#joinRole35').textContent='';}
  $('#joinKey').type='password';$('#peek35').textContent='Show';$('#peek35').setAttribute('aria-pressed','false');
 };
 $('#soloTab').onclick=()=>show('solo');
 $('#peek35').onclick=e=>{
  const field=$('#joinKey'),reveal=field.type==='password';field.type=reveal?'text':'password';
  e.currentTarget.textContent=reveal?'Hide':'Show';e.currentTarget.setAttribute('aria-pressed',String(reveal));
 };
 $('#joinKey').oninput=e=>{
  $('#joinError').textContent='';
  const raw=e.target.value.trim(),part=raw.split('#join=').at(-1).split('~')[0].split('.');
  const name=part[1]?.startsWith('vendor')?'Vendor':({admin:'Project Manager',inspector:'Inspector',finance:'Finance',citizen:'Citizen'})[part[1]];
  $('#joinRole35').textContent=typeof name==='string'&&part.length===3?'Invite for '+name+' · Access checked when you join.':'';
 };
 show(location.hash==='#citizen'?'solo':'join');
 $('#joinForm').onsubmit=e=>{e.preventDefault();joinProject($('#joinKey').value);};
 const fieldHelp=$('#modeHelp').textContent;
 $('#runMode').onchange=()=>{$('#modeHelp').textContent=$('#runMode').value==='field'?fieldHelp:'Practice the full sequence now with illustrated evidence. Inspection and handover rules still apply.';};
 setupVendorRows();
 $('#runMode').onchange();
 $('#openFort').onclick=()=>joinProject('',{op:'fortDemo'});
 $('#runSample').onclick=()=>{
  const zones=example().zones;
  zones.forEach((z,i)=>{Object.assign(z,{lat:18.9384,lon:i?72.834:72.837});for(const j of z.jobs)j.amount=[120000,240000,45000][j.i];});
  joinProject('',{op:'create',rehearsal:true,name:'DevSpark Road Restoration',road:'Main Road',pin:'400001',zones});
 };
 $('#createForm').onsubmit=e=>{
  e.preventDefault();
  const zones=example().zones;
  zones.forEach((z,i)=>Object.assign(z,{lat:18.9384,lon:i?72.834:72.837}));
  const rehearsal=$('#runMode').value==='rehearsal';
  if($('#startPlan').value==='sample')for(const z of zones)for(const j of z.jobs)j.amount=[120000,240000,45000][j.i];
  if($('#startPlan').value==='blank')for(const z of zones)z.jobs=[];
  else if(!rehearsal)for(const z of zones)fieldDefaults(z);
  const vendors=readVendorRows($('#initialRows'),$('#startPlan').value==='sample'?['Vendor A','Vendor B','Vendor C']:[]);
  if(!vendors)return;
  joinProject('',{op:'create',vendors,rehearsal,name:$('#teamName').value,road:$('#teamRoad').value,pin:$('#teamPin').value,zones});
 };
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
async function joinProject(raw,body={op:'read'}){
 if(joinRunning||account)return;
 const [key,preferred]=raw.trim().split('#join=').at(-1).split('~');
 if(body.op==='read'&&!/^[a-f0-9]{32}\.(?:[a-z]{5,12}|vendor[a-f0-9]{16})\.[a-f0-9]{32}$/.test(key)){
  $('#joinError').textContent='This link looks incomplete. Copy the full link from Invite team and paste it here.';return;
 }
 joinRunning=true;
 $('#joinError').textContent='Connecting…';
 for(const b of document.querySelectorAll('.loginContent button'))b.disabled=true;
 try{
  const data=await requestTeam(body,key);
  const token=key||data.links.admin;
  shared={key:token,links:data.links,version:0,connected:true};
  try{sessionStorage.setItem(authStorage,token);}catch{}
  $('#joinKey').value='';$('#joinError').textContent='';
  account=teamAccount(data.role,data.project);
  if(account.role==='Vendor')loadBundle();
  $('#loginPage').hidden=true;$('#workspace').hidden=false;
  if(body.op==='fortDemo')deskState.tab='map';
  await adopt(data,preferred,true);
  window.scrollTo(0,0);
  if(body.op==='create'){$('#initialRows').replaceChildren();$('#startPlan').onchange();inviteTeam();}
 }catch(e){
  if(e.status===401)try{sessionStorage.removeItem(authStorage);}catch{}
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
 const ids=['admin',...project.vendors.map(v=>v.id),'inspector','finance','citizen'];
 openSheet('Invite your team',`<p><b>First, save your Project Manager link.</b> Then select Copy link beside each teammate’s role and send it privately. They can open it directly on their device. Anyone with the link can act in that role.</p>
 <div class="flex space"><button data-fleet="addVendor">+ Add vendor</button><button class="primary" data-fleet="assign">+ Assign work</button></div>
 <div class="inviteList">${ids.map(id=>{
  const a=teamAccount(id),list=workFor(id);
  const description=id==='admin'?'Your private access':a.role==='Vendor'?'Vendor · '+(contractorById(id).scope?contractorById(id).scope+' · ':'')+(list.map(j=>j.site+' · '+j.name).join(' / ')||'No assignments yet'):a.description;
  if(!invitation(id))return '';
  return `<div class="inviteRow"><div><b>${esc(a.label)}</b><p class="small">${esc(description)}</p></div><div class="flex">${a.role==='Vendor'?`<button data-fleet="assign" data-vendor="${id}" aria-label="Assign work to ${esc(a.label)}">Assign work</button>`:''}<a target="_blank" rel="noopener noreferrer" aria-label="Open as ${esc(a.label)}" href="${invitation(id)}">Open</a><button data-copy="${id}" aria-label="Copy ${esc(a.label)} link">Copy link</button></div></div>`;
 }).join('')}</div><div id="copyResult" role="status"></div>
 <p>Vendors use the same link for all their assignments. They can see project schedules and act only on their own work.</p>`);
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
 const p=data.project,z=p.zones.find(o=>o.code===(first?preferred:preferred||zone.code))||p.zones[0];
 if(data.links)shared.links=data.links;
 account=teamAccount(data.role,p);
 projects=[p];selectZone(p,z);
 if(role==='Vendor'){
  const selected=jobs.find(j=>j.uid===chosen&&j.vendorId===account.id);
  if(selected)current=selected.i;
 }
 if(role==='Inspector'){
  const pending=jobs.find(j=>j.state==='In review');
  review=jobs.find(j=>j.uid===oldJob)?.i??pending?.i??0;
  if(passive&&pending&&jobs[review].state!=='In review'&&!remember.some(o=>o.focus))review=pending.i;
 }
 shared.version=data.version;
 render();syncLabel(true);
 for(const o of remember){
  const el=document.getElementById(o.id);
  if(!el||el.id==='myWork'||el.id==='target'&&![...el.options].some(opt=>opt.value===o.value))continue;
  if(role==='Inspector'&&!o.id.startsWith('finding')&&(review!==oldReview||oldRev!==jobs[review]?.history.length))continue;
  el.value=o.value;if(el.type==='checkbox')el.checked=o.checked;
  if(o.focus)el.focus({preventScroll:true});
 }
 const last=p.events.at(-1);
 if(data.message)notice(data.message,last?.stage?.includes('refused')||['The scheduled start','The start window','Outside daily','Ask the Project Manager'].some(s=>data.message.startsWith(s))||data.message.includes('cannot start')||data.message.includes('holds '));
 else if(passive)notice(last?last.actor+' · '+last.stage+' · '+last.scope:'Team update received. Check the latest work status.');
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
 }catch(e){syncLabel(false);if(e.status===401){try{sessionStorage.removeItem(authStorage);}catch{}location.replace(location.pathname);}}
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
  if(['compareReport','transfer','fund','bill','retention','award','settle','freeze','release','decline','extension','approveDelay','rejectDelay','withdrawDelay','seen','schedule','publish','plan','dates','progress','vendorAdd','vendorRename','vendorRemove','assign','unassign'].includes(op))sheet.close();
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
 const results=structuredClone(d.results),images=[];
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
  for(const o of results[k]){o.x*=c.width/im.width;o.r*=c.width/im.width;o.y*=c.height/im.height;o.b*=c.height/im.height;}
  images.push(preview);
 }
 return {consent,sharePublic:$('#publicConsent')?.checked===true,images,results,times:d.times,quality:d.quality,geo:d.geo,stamps:d.stamps};
}


function sharedAction(action,i){
 if(action==='logout'){leaveTeam();return true;}
 if(['switchUser','crew','new','reset','clear','import',...roles].includes(action))return true;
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
 $('#reset').hidden=true;
 $('#storage').textContent='Online project · Updates every 2 seconds · Drafts stay on this device';
 for(const el of document.querySelectorAll('#workspace [data-act]')){
  if(['switchUser','crew','new','import',...roles].includes(el.dataset.act))el.remove();
 }
 if(role==='Citizen')$('#view details')?.remove();
 if(role==='Vendor'&&queuedKeys().length&&!queueBusy)queueMicrotask(syncOutbox);
 $('nav').innerHTML=`<div class="flex identity" id="identity" tabindex="-1">${icon(account.role)}<strong>${esc(account.label)}</strong><span id="sync"></span></div><div class="flex">${role!=='Citizen'?'<button id="inbox">Notifications</button>':''}${role==='Planner'?'<button id="invite" class="primary">Invite team</button>':''}${button('logout','Sign out')}</div>`;
 if($('#invite'))$('#invite').onclick=inviteTeam;
 if(sheet.open&&$('.inviteList')){sheet.close();inviteTeam();}
 syncLabel(shared.connected);showWeek();showMap();civicQueue();operationsPanel();renderDesk();
}
function buildMap(node,center,zoom){
 const m=L.map(node,{scrollWheelZoom:false,attributionControl:false}).setView(center,zoom);
 L.control.attribution({prefix:false}).addTo(m);
 InfraStreets.attach(m);
 L.control.scale({imperial:false}).addTo(m);
 return m;
}
function showMap(){
 $('#mapPanel').hidden=false;sampleRibbon();
 const center=[zone.lat,zone.lon],signature=JSON.stringify(project.zones.map(z=>[z.code,z.lat,z.lon,z.radius]));
 $('#mapLabel').textContent=siteLabel()+' · '+zone.radius+' m radius · '+(zone.strict?'GPS required':'GPS off');
 $('#mapCoords').textContent=zone.lat.toFixed(5)+', '+zone.lon.toFixed(5);
 $('#mapCoords').href='https://www.openstreetmap.org/?mlat='+zone.lat+'&mlon='+zone.lon+'#map=17/'+zone.lat+'/'+zone.lon;
 $('#place').hidden=role!=='Planner'||assigned();
 if(!liveMap){
  const map=buildMap($('#workMap'),center,16);
  liveMap={map,layer:L.layerGroup().addTo(map)};
  $('#fit').onclick=()=>map.fitBounds(project.zones.reduce((bounds,z)=>bounds.extend(L.latLng(z.lat,z.lon).toBounds(2*z.radius)),L.latLngBounds([])),{padding:[45,45],maxZoom:17,animate:false});
 }
 const {map,layer}=liveMap;layer.clearLayers();
 project.zones.forEach((z,i)=>{
  const focus=z===zone,pos=[z.lat,z.lon],state=!z.jobs.length?'No work':z.jobs.every(j=>j.state==='Verified')?'Verified':z.jobs.some(onSite)?'Occupied':z.jobs[0].state==='Unscheduled'?'Unscheduled':'Scheduled';
  const color=state==='Verified'?'#047354':state==='Occupied'?'#a64608':focus?'#155ee7':'#43566e';
  const choose=()=>{if(!focus&&!writing){selectZone(project,z);changeRole(role);}};
  L.circle(pos,{radius:z.radius,color,weight:focus?3:2,fillOpacity:.16}).addTo(layer).on('click',choose);
  const marker=L.divIcon({className:'sitePin',html:`<span style="background:${color}">${esc(z.code)}</span>`,iconSize:[48,30],iconAnchor:[24,15]});
  L.marker(pos,{icon:marker,title:z.name+' · '+state,zIndexOffset:focus?500:0}).bindTooltip(esc(z.name)+' · '+state).addTo(layer).on('click',choose);
 });
 if(liveMap.signature!==signature){liveMap.fitOnOpen=true;if($('#workMap').offsetWidth)$('#fit').click();}
 else if(zone.code!==liveMap.code)map.panTo(center);
 liveMap.signature=signature;liveMap.code=zone.code;
 $('#zoneList').innerHTML=project.zones.map((z,i)=>button('zone',esc(z.code)+' · '+(!z.jobs.length?'No work':z.jobs.every(j=>j.state==='Verified')?'Verified':z.jobs.find(onSite)?.state||z.jobs[0].state),'','',ref(i)+' aria-pressed="'+(z===zone)+'"')).join('');
}
function mapEditor(z,mode){
 if(!shared)return;
 if(editMap)editMap.remove();
 const map=editMap=buildMap($('#editMap'),[z.lat??zone.lat,z.lon??zone.lon],16);
 for(const other of project.zones)if(other!==z)L.circle([other.lat,other.lon],{radius:other.radius,color:'#697985',interactive:false}).addTo(map).bindTooltip(esc(other.code),{permanent:true});
 const inputs=['lat','lon','radius'].map(id=>$('#'+id));
 for(const el of inputs)el.required=true;
 const circle=L.circle(map.getCenter(),{radius:z.radius,color:'#155ee7',interactive:false});
 function redraw(move){
  const [lat,lon,radius]=inputs.map(el=>el.valueAsNumber);
  if(inputs.some(el=>!el.validity.valid))return;
  circle.setLatLng([lat,lon]).setRadius(radius).addTo(map);
  if(move)map.panTo([lat,lon]);
 }
 map.on('click',e=>{
  const pt=e.latlng.wrap();
  $('#lat').value=pt.lat.toFixed(6);$('#lon').value=pt.lng.toFixed(6);redraw(false);
 });
 for(const input of inputs)input.onchange=()=>redraw(true);
 redraw(false);
}

