'use strict';
const $ = selector => document.querySelector(selector);
const paths = {
  Planner:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',
  Vendor:'M3 16v-3a9 9 0 0 1 6-8m6 0a9 9 0 0 1 6 8v3M9 12V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8M2 16h20v4H2z',
  Inspector:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
  Citizen:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q6 3 0 6m1 4q5 0 5 7',
  Finance:'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  reset:'M4 10a8.5 8.5 0 1 1 0 5M4 4v6h6',
  audit:'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v5l4 2',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  arrow:'M4 12h16m-6-6 6 6-6 6', close:'M6 6l12 12M18 6 6 18',
  check:'M4 12l5 5L20 6', conflict:'M12 3 2 20h20ZM12 9v4m0 3v.2',
  A:'M2 20h20M5 16l6-6m2-2 4-4M14 3l4 4 3-3M10 11l3 3-5 4H3v-4l4-5z',
  B:'M3 15h12V8H7v7M9 8V4h6l3 7h3v4h-3M10 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0M22 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  C:'M8 3 3 21m13-18 5 18M12 4v2m0 4v3m0 4v4',
  camera:'M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.1'
};
const icon = key=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const escapeHTML = s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const roles=['Planner','Vendor','Inspector','Citizen','Finance'];
const button=(action,label,style='',symbol='',extra='')=>`<button data-act="${action}" class="${style}" ${extra}>${symbol?icon(symbol):''}${label}</button>`;
const badge=(label,style='')=>`<span class="badge ${style}">${label}</span>`;
const stamp=()=>new Date().toISOString();
const local=t=>new Date(t).toLocaleString('en-GB',{hour12:false,timeZone:'Asia/Kolkata'})+' IST';
const title=(name,sub,actions='')=>`<div class="title flex between"><div><h2>${name}</h2><p>${sub}</p></div><div class="flex">${actions}</div></div>`;
const specs=[
  ['Utility trenching','trenching',['Trench measurements match the work plan','Utility inspection records reviewed']],
  ['Road resurfacing','resurfacing',['Surface level and finish inspected','Compaction test records reviewed']],
  ['Road markings','markings',['Line alignment checked on site','Marking width and spacing confirmed']]
];

const esc=escapeHTML;
const draft=()=>({images:[null,null,null],times:[],results:null,test:false,busy:false,msg:'',error:false});
const planChecks=['Depth and cover recorded before backfill','Surface and compaction records signed','Width and spacing match the marking plan'];
let projects=[], project,zone,jobs,reports,events,current,review,role='Planner';
// Fixed training identities, intentionally visible to presenters.
// Vendor slots follow the three activities in each configurable work zone.
const accounts=[
 {id:'admin',label:'Project Manager',role:'Planner',description:'Register projects, assign crews and schedule work.'},
 {id:'inspector',label:'Inspector',role:'Inspector',description:'Review evidence, verify milestones and investigate reports.'},
 {id:'finance',label:'Finance',role:'Finance',description:'Check holds and record simulated settlements.'},
 {id:'citizen',label:'Citizen',role:'Citizen',description:'View community progress and report discrepancies.'},
 ...['A','B','C'].map((letter,i)=>({id:'vendor'+letter.toLowerCase(),label:'Vendor '+letter,role:'Vendor',slot:i}))
];
const demoPassword='demo123';
let account=null;
const accountFor=(name,index)=>accounts.find(a=>a.role===name&&(name!=='Vendor'||a.slot===index));
function selectAccount(a){
 $('#username').value=a.id;
 $('#password').value=demoPassword;
 $('#loginError').textContent='';
 for(const b of document.querySelectorAll('[data-user]'))b.setAttribute('aria-pressed',String(b.dataset.user===a.id));
 $('#accountHint').textContent=a.description||jobs[a.slot].name+' · '+jobs[a.slot].vendor+' · '+zone.code;
}
function showLogin(preferred=accounts[0]){
 if(sheet.open)sheet.close();
 const wasSignedIn=!!account;
 if(account){log('Signed out',zone.code,'Returned to demo sign-in.');save();}
 account=null;role=null;
 $('#workspace').hidden=true;
 $('#reset').hidden=true;
 $('#view').replaceChildren();
 $('#audit').replaceChildren();
 $('nav').replaceChildren();
 $('#toolbar').replaceChildren();
 sheet.replaceChildren();
 notice();
 $('#loginPage').hidden=false;
 $('#loginRoad').src=roadScene(-1,false,zone.code);
 $('#loginProject').textContent=project.name;
 $('#loginZone').textContent=project.road+' · '+siteLabel();
 $('#loginForm details').open=false;
 $('#password').type='password';
 $('#showPassword').textContent='Show';
 $('#showPassword').setAttribute('aria-pressed','false');
 $('#accountChoices').innerHTML=accounts.map(a=>`<button type="button" data-user="${a.id}">${icon(a.role)}${a.label}</button>`).join('');
 selectAccount(preferred);
 if(wasSignedIn)$('#loginTitle').focus();
 window.scrollTo(0,0);
}
function signIn(){
 const id=$('#username').value.trim().toLowerCase();
 const a=accounts.find(a=>a.id===id);
 if(!a||$('#password').value!==demoPassword){
  $('#loginError').textContent='Incorrect demo username or password. Choose an account above to refill both fields.';
  $('#password').focus();return;
 }
 loadBundle();
 account=a;
 current=a.slot??0;
 review=0;
 role=a.role;
 $('#password').value='';
 $('#loginPage').hidden=true;
 $('#workspace').hidden=false;
 log('Signed in',zone.code,'Demo account selected.');
 changeRole(a.role);
 window.scrollTo(0,0);
 $('#identity').focus({preventScroll:true});
}
function accountBar(){
 return '<div class="flex identity" id="identity" tabindex="-1">'+icon(account.role)+'<strong>'+account.label+'</strong><span class="muted">@'+account.id+'</span></div>'+
 '<div class="flex">'+button('switchUser','Switch account','','Vendor')+button('logout','Sign out')+'</div>';
}
const allowed={
 Planner:['dates','add','new','edit','planSummary','reportPrint','schedule','conflict','reset','clear','cancel','qr','export'],
 Vendor:['progress','start','pair','test','run','submit','locate','revision'],
 Inspector:['review','return','verify','fix','resolve','cert','revision','export'],
 Citizen:['qr','report','import'],
 Finance:['reportPrint','cert','settle','export']
};
function permitted(action){
 return account && account.role===role && (role!=='Vendor'||(shared?(current<0?['zone','logout','dismiss','closeSheet'].includes(action):jobs[current]?.vendorId===account.id):account.slot===current)) &&
  (['closeSheet','zone','print','dismiss','switchUser','logout','crew',...roles].includes(action)||allowed[role].includes(action));
}

const sessionKey='InfraPulse.FieldDemo.v2';
const assigned=()=>jobs.some(j=>j.state!=='Unscheduled');
const active=j=>['Active','Rework'].includes(j.state);
const actor=()=>account?account.label+' (@'+account.id+')':'Demo';
const ref=(i)=>'data-id="'+i+'"';
const siteLabel=()=>zone.code+' · '+zone.name;
const scope=()=>esc(siteLabel());
const uid=()=>crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
function makeZone(code,name){
 return {code,name,radius:75,lat:null,lon:null,strict:false,reports:[],jobs:specs.map(([name,short,checks],i)=>({
  name,short,checks,i,vendor:'Vendor '+'ABC'[i],startDate:defaultDate(i),endDate:defaultDate(i),start:['08:00','11:00','14:00'][i],end:['11:00','14:00','17:00'][i],
  needs:i?[i-1]:[],site:code,state:'Unscheduled',history:[],paid:false,draft:draft(),minimum:[900,95,100][i],spec:planChecks[i]
 }))};
}
function example(){
 return {id:uid(),name:'DevSpark Road Restoration Demo',road:'Main Road',pin:'400001',zones:[makeZone('A1','East Lane'),makeZone('A2','West Lane')],events:[]};
}
function selectZone(p,z){
 project=p;zone=z;jobs=z.jobs;reports=z.reports;events=p.events;
 current=account?.slot??0;review=0;role=account?.role??'Planner';
 if(shared&&role==='Vendor'){
  const mine=jobs.filter(j=>j.vendorId===account.id);
  current=(mine.find(j=>active(j))||mine.find(j=>j.state!=='Verified')||mine[0])?.i??-1;
 }
}
function reset(){
 projects=[example()];selectZone(projects[0],projects[0].zones[0]);
 log('Session opened',zone.code,'Two independent work zones. Choose a zone and schedule its crews.','Demo');
}
function log(stage,j,reason,who=actor()){
 if(shared)return;
 events.push({at:stamp(),actor:who,stage,scope:typeof j==='string'?j:j.site+' · '+j.vendor+' · '+j.name,reason});
}
function notice(message='',error=false){
 $('#notice').className=error?'bad':'good';
 $('#notice').innerHTML=message?'<span>'+esc(message)+'</span>'+button('dismiss',icon('close'),'','','aria-label="Dismiss message"'):'';
}
function update(message='',error=false){render();notice(message,error);save();}
function refuse(stage,j,why){log(stage,j,why);renderAudit();notice(why,true);save();}
function save(){
 if(shared)return;
 try {
  sessionStorage.setItem(sessionKey,JSON.stringify({projects,p:project.id,z:zone.code}));
  $('#storage').textContent='Saved in this tab · Reset clears all demo projects';
 } catch {
  // Avoid restoring an outdated approval after a large upload exceeds the tab quota.
  try{sessionStorage.removeItem(sessionKey);}catch{}
  $('#storage').textContent='Memory only · Refresh clears this session';
  $('#memoryWarning').hidden=false;
  return;
 }
 $('#memoryWarning').hidden=true;
}
function boot(){
 if(location.hash.startsWith('#site='))return publicSnapshot();
 try{
  const state=JSON.parse(sessionStorage.getItem(sessionKey));
  if(state){
   projects=state.projects;
   for(const p of projects)for(const z of p.zones)for(const j of z.jobs){
    if(j.draft.busy){j.draft.busy=false;j.draft.msg='Analysis interrupted. Run again.';}
   }
   const p=projects.find(p=>p.id===state.p);selectZone(p,p.zones.find(z=>z.code===state.z));
  }
 }catch{project=null;}
 if(!project)reset();
 showLogin(location.hash==='#citizen'?accountFor('Citizen'):accounts[0]);
}
// Allocations use a physical segment and half-open time intervals.

function schedule(){
 if(role!=='Planner'||assigned())return;
 if(jobs.some(j=>!j.startDate))return showDates();
 const problem=timingError(jobs);if(problem)return notice(problem,true);
 for(const j of jobs){j.state='Scheduled';log('Allocated',j,slot(j)+' · '+zone.name+' · '+j.spec);}
 current=jobs.find(j=>j.needs.length)?.i??0;
 update('All vendors scheduled on '+zone.code+'. '+(jobs[current].needs.length?'Try '+jobs[current].vendor+' early to see the dependency check.':'Request a start from Vendor.'));
}
function conflict(){
 const attempt={...jobs[1],startDate:jobs[0].startDate,endDate:jobs[0].endDate,start:jobs[0].start,end:jobs[0].end};
 const holder=jobs.find(j=>overlapping(attempt,j));
 if(holder)refuse('Allocation refused',attempt,attempt.vendor+' cannot book '+zone.code+'. '+holder.vendor+' holds '+slot(holder)+'. Choose another window or zone.');
}
function pending(j){
 const unresolved=[],seen=new Set(),remaining=[...j.needs];
 while(remaining.length){
  const n=remaining.pop();if(seen.has(n))continue;seen.add(n);
  const o=jobs[n];if(o.state!=='Verified')unresolved.push(o);else for(const id of o.needs)remaining.push(id);
 }
 return unresolved;
}
const openReports=j=>reports.filter(r=>r.i===j.i&&!r.closed&&(!r.public||r.hold||r.repair));

const onSite=j=>active(j)||j.state==='In review';
function prerequisite(j){
 const wait=pending(j);
 if(wait.length)return j.vendor+' cannot start on '+zone.code+' until the inspector verifies '+wait.map(v=>v.vendor+'’s '+v.short).join(' and ')+'.';
 const handoff=shared&&zone.handover?.find(t=>t.uid===j.uid&&t.state!=='Signed');
 if(handoff)return 'Site handover required · '+handoff.source+' · '+handoff.state;
 const occupied=jobs.find(o=>o!==j&&onSite(o));
 if(occupied)return occupied.vendor+' holds '+zone.code+' until inspection. The inspector must release the zone.';
 return '';
}
function status(j){
 if(j.state!=='Scheduled')return j.state;
 if(shared&&role!=='Citizen'&&j.response?.status==='Declined')return 'Declined';
 if(shared&&['Planner','Vendor','Inspector'].includes(role)&&(role!=='Vendor'||j.vendorId===account.id)&&!j.response)return 'Awaiting acceptance';
 const phase=gateStatus(j);
 if(['Missed start','Dates needed'].includes(phase))return phase;
 return prerequisite(j)?'Blocked':phase||'Ready';
}
function requestStart(j){
 if(role!=='Vendor'||j.state!=='Scheduled')return;
 const why=prerequisite(j);if(why)return refuse('Start refused',j,why);
 j.startedAt=stamp();j.state='Active';log('Started',j,'Prerequisites met. Exclusive access granted.');
 update(j.vendor+' started on '+zone.code+'. Record evidence at all three stages.');
}
function finance(j){
 if(shared&&j.gate)return j.gate;
 if(j.paid)return 'Simulated settlement recorded';
 if(openReports(j).length)return 'On hold';
 if(j.state!=='Verified'||pending(j).length)return 'Not eligible';
 return 'Eligible';
}
function settle(j){
 if(role!=='Finance')return;
 const state=finance(j);
 if(state!=='Eligible')return refuse('Settlement refused',j,j.paid?'Already recorded. Duplicate settlement blocked.':
  state==='On hold'?'On hold until the inspector resolves '+openReports(j).map(r=>r.id).join(', ')+'.':'Inspector verification and prerequisites are required.');
 j.paid=stamp();log('Simulated settlement recorded',j,'Revision '+j.history.length+' verified with no open reports. No funds moved.');
 update('Simulated settlement recorded for '+j.vendor+'. No funds moved.');
}
const style=s=>({'Awaiting acceptance':'blue',Declined:'bad','Extension pending':'warn','Missed start':'bad','Dates needed':'warn',Overdue:'bad',Delayed:'warn','Off shift':'warn',Upcoming:'blue',Verified:'good',Ready:'good',Blocked:'warn',Active:'blue','In review':'blue',Rework:'bad'})[s]||'';
function cards(publicView=false){
 return '<div class="grid">'+jobs.map((j,i)=>{
  const state=workState(j),need=j.needs.map(k=>jobs[k].vendor).join(' + ');
  const hint=({'Awaiting acceptance':'Waiting for vendor confirmation',Declined:'Revise the offer or choose another vendor','Extension pending':'Manager decision required'})[state]||gateMessage(j)||({Delayed:'Crew reported a delay',Ready:'Ready to request a start',Active:'Crew working on '+zone.code,'In review':'Awaiting inspector decision',Verified:'Inspector signed off',Rework:'Corrections required',
    Blocked:pending(j).length?'Waiting for '+pending(j).map(k=>k.vendor).join(' + '):'Zone occupied'})[state]||(need?'Requires '+need+' sign-off':'No prerequisites');
  return `<article class="card c${i%3}"><div class="flex between"><div class="icon">${icon('ABC'[i%3])}</div>${badge(state,style(state))}</div>
   <h3>${esc(j.vendor)}</h3><div class="activity">${esc(j.name)}</div><div class="clock">${icon('clock')}<span><b>${rangeText(j)}</b><br>${shiftText(j)}</span></div>
   <div class="hint">${icon(state==='Verified'?'check':state==='Blocked'||(need&&state==='Unscheduled')?'lock':'info')}${esc(hint)}</div>
   ${!publicView?actuals(j):''}${shared&&!publicView&&canMove(j)?`<button class="text space" data-fleet="assign" data-i="${j.i}">Edit assignment</button>`:''}${!publicView&&assigned()?button('crew','Open '+esc(j.vendor),'text space','',ref(i)):''}</article>`;
 }).join('')+'</div>';
}
function plannerView(){
 const next=jobs.find(onSite)||jobs.find(j=>status(j)==='Ready');
 const early=jobs.find(j=>j.state==='Scheduled'&&pending(j).length);
 const tryEarly=early&&!jobs.some(j=>j.state!=='Scheduled')&&!events.some(e=>e.stage==='Start refused'&&e.scope.startsWith(zone.code+' ·'));
 const action=shared?'':!assigned()?button('schedule','Schedule all three vendors','primary','Planner'):
  tryEarly?button('crew','Try '+esc(early.vendor)+' early','primary','Vendor',ref(early.i)):
  !next?button('Finance','View finance','primary','Finance'):
  next.state==='In review'?button('Inspector','Review evidence','primary','Inspector'):
  button('crew','Open '+esc(next.vendor),'primary','Vendor',ref(next.i));
 const open=reports.filter(r=>!r.closed).length;
 return title('Work sequence','Exclusive access on '+zone.code+' · Planned dates in IST',
   (!shared&&jobs.some(canMove)?button('dates','Edit schedule','','clock'):'')+
   (assigned()?button('planSummary','View plan')+(fieldMode()||jobs.length<2?'':button('conflict','Try conflicting allocation','','conflict')):button('edit',shared?'Edit zone':'Edit plan','','Planner'))+action)+
   (open?'<div class="note warn flex between">'+open+' unresolved citizen report(s) on '+zone.code+button('Inspector','Investigate')+'</div>':'')+cards()+
   '<section class="panel overview">'+title('Project overview',esc(project.road)+' · PIN '+project.pin,button('reportPrint','Print progress report','','download'))+
   project.zones.map((z,i)=>`<div class="flex between line"><b>${esc(z.code+' · '+z.name)}</b><span>${z.jobs.filter(j=>j.state==='Verified').length}/${z.jobs.length} verified</span><span>${esc(z.jobs.find(onSite)?.vendor||'No crew on site')}</span>${button('zone',z===zone?'Selected':'Open zone','text','',ref(i)+(z===zone?' disabled':''))}</div>`).join('')+'</section>';
}
function tabs(action,value){
 return '<div class="tabs flex">'+jobs.map(j=>button(action,esc(j.vendor+(shared?' · '+j.name:'')),'','',`aria-pressed="${j.i===value}" data-id="${j.i}"`)).join('')+'</div>';
}


const sheet=$('#sheet');
function openSheet(heading,body){
 sheet.innerHTML=`<div class="flex between"><h2 id="sheetTitle">${heading}</h2>${button('closeSheet',icon('close'),'','','aria-label="Close"')}</div>${body}`;
 sheet.showModal();
}
function showSetup(mode){
 const fresh=mode==='new',adding=mode==='add', z=mode==='edit'?zone:makeZone(fresh?'A1':'A'+(project.zones.length+1),fresh?'East Lane':'');
 if(adding&&dailyMode())fieldDefaults(z);
 const field=(id,label,value,attrs='required maxlength="48"')=>`<label>${label}<input id="${id}" value="${esc(value??'')}" ${attrs}></label>`;
 openSheet(fresh?'Register project':adding?'Add work zone':shared?'Edit work zone':'Edit work plan',`<form id="plan" data-mode="${mode}">
 <p>Use fictional names. Each work zone has an independent schedule and inspection history.</p>
 ${fresh?field('pname','Project name','', 'required maxlength="64"')+'<div class="fields">'+field('roadName','Road or corridor','')+field('pinCode','PIN code','','required inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6"')+'</div>':''}
 <div class="fields">${field('zoneCode','Zone ID',z.code,'required pattern="[A-Za-z0-9]{1,4}" maxlength="4"') }${field('zoneName','Lane or section',z.name,'required maxlength="32"')}</div>
 ${shared?'<h3>Mark the work zone</h3><p>Tap the centre on the map or enter coordinates below. The PIN code does not position the marker.</p><div id="editMap"></div><p hidden>Street tiles unavailable. Enter coordinates below.</p>':''}
 <details ${shared||z.strict?'open':''}><summary>Location check · ${fieldMode()?"required":"optional"}</summary>
 <p>GPS is checked at start, at each photo selection and on submission. Distance plus reported uncertainty must fit inside the circle. Browser GPS cannot prove where an image was originally taken.</p>
 <label><input type="checkbox" id="strict" ${fieldMode()?'checked disabled':z.strict?'checked':''}>Require location check</label>
 <div class="fields three">${field('lat','Latitude',z.lat,'type="number" min="-85" max="85" step="any"') }${field('lon','Longitude',z.lon,'type="number" min="-180" max="180" step="any"') }${field('radius','Radius (m)',z.radius,'type="number" min="5" max="5000"')}</div></details>
${shared?'<p>Use Assign work on the schedule to manage contractors and their activities.</p>':` <h3 class="space">Activities and prerequisites</h3><p>Choose earlier activities that need sign-off. Work windows cannot overlap in this zone.</p>${timingIntro()}
 ${z.jobs.map((j,i)=>`<fieldset><legend>${i+1} · ${esc(j.name)}</legend>
 ${field('vendor'+i,'Contractor',j.vendor,'required maxlength="28"')}
 ${scheduleInputs(j,i)}
 ${field('min'+i,'Minimum '+metrics[i][0].toLowerCase()+' ('+metrics[i][1]+')',j.minimum,'type="number" min="0.01" step="any" required '+(i===1?'max="100"':''))}
 ${field('spec'+i,'Contract check',j.spec,'required maxlength="150"')}
 ${i?'<div class="flex"><b>Requires</b>'+z.jobs.slice(0,i).map(v=>`<label><input type="checkbox" data-needs="${i}" value="${v.i}" ${j.needs.includes(v.i)?'checked':''}>${v.name}</label>`).join('')+'</div>':''}</fieldset>`).join('')}
`}
 <p id="planError" role="alert"></p><div class="flex space"><button class="primary" type="submit">${fresh?'Create project':adding?'Create zone':'Save work plan'}</button></div></form>`);
 if(!shared)wireDates(z.jobs);
 mapEditor(z,mode);
}
function applySetup(form){
 const mode=form.dataset.mode,fresh=mode==='new',editing=mode==='edit';
 if(role!=='Planner'||(editing&&assigned()))return;
 const val=id=>$('#'+id).value.trim(),fail=msg=>{$('#planError').textContent=msg;};
 const code=val('zoneCode').toUpperCase(),z=makeZone(code,val('zoneName'));
 if(!z.name||fresh&&(!val('pname')||!val('roadName')))return fail('Enter a project, road and zone name.');
 if(!fresh&&project.zones.some(o=>!(editing&&o===zone)&&o.code===code))return fail('Choose a unique zone ID.');
 if(shared||$('#strict').checked){
  if(!val('lat')||!val('lon')||!val('radius'))return fail('Enter coordinates and a radius in Location check.');
  Object.assign(z,{strict:$('#strict').checked,lat:+val('lat'),lon:+val('lon'),radius:+val('radius')});
  if(!fresh&&project.zones.some(o=>!(editing&&o===zone)&&o.strict&&distance(o,z)<o.radius+z.radius))return fail('Location circles overlap. Use distinct zones or a shared work plan.');
 }
 if(shared)return sendTeam('plan',{mode,plan:{...z,jobs:[]}});
 for(const j of z.jobs){
  const i=j.i;
  j.minimum=+val('min'+i);j.vendor=val('vendor'+i);j.spec=val('spec'+i);Object.assign(j,readWindow(i));
  j.needs=Array.from(form.querySelectorAll('[data-needs="'+i+'"]:checked'),c=>+c.value);
  if(!j.vendor||!j.spec)return fail('Enter a contractor and contract check for '+j.name+'.');
 }
 const issue=timingError(z.jobs);if(issue)return fail(issue);
 if(new Set(z.jobs.map(j=>j.vendor.toLowerCase())).size<2)return fail('Use at least two independent contractors.');
 if(fresh){
  projects.push({id:uid(),name:val('pname'),road:val('roadName'),pin:val('pinCode'),zones:[z],events:[]});
  selectZone(projects.at(-1),z);
 }else{
  if(editing)project.zones[project.zones.indexOf(zone)]=z;else project.zones.push(z);
  selectZone(project,z);
 }
 log(fresh?'Project created':'Work plan saved',z.code,z.name+' · '+z.jobs.map(j=>j.vendor+' / '+slot(j)).join(', '));
 sheet.close();update('Plan saved. Schedule the vendors to activate the work sequence.');
}
function distance(a,b){
 const rad=x=>x*Math.PI/180;
 const d=Math.sin(rad(a.lat-b.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(a.lon-b.lon)/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,d)));
}
function gpsOK(d){return !zone.strict||(d.geo?.ok&&Date.now()-Date.parse(d.geo.at)<300000);}
const stages=d=>d.test?['BEFORE','AFTER']:['BEFORE','DURING','AFTER'];
function vendorView(){
 const j=jobs[current],d=j.draft,state=workState(j),last=j.history.at(-1);
 let html=title('Vendor workspace','Signed in for '+esc(j.name.toLowerCase())+' on '+zone.code+'.');
 html+='<section class="panel">'+title(esc(j.vendor)+' · '+esc(j.name),scope()+' · '+slot(j)+(fieldMode()?'':' · Rehearsal'),badge(state,style(state)))+
   '<div class="note blue"><b>Contract check</b> · '+esc(j.spec)+' · '+measurement(j)+'</div>';
 html+=actuals(j);
 if(shared)html+=walkNotice(j)+invoiceSummary(j);
 if(active(j)&&shared){
  if(gateMessage(j))html+='<div class="note warn">'+esc(gateMessage(j))+'</div>';
  html+=vendorControls(j);
 }
 if(['Unscheduled','Scheduled'].includes(j.state)){
  if(shared&&assigned()&&j.response?.status!=='Accepted'){
   if(prerequisite(j))html+='<p>'+esc(prerequisite(j))+'</p>';
   return html+'</section>';
  }
  const blocker=pending(j)[0]||jobs.find(onSite);
  html+='<p>'+esc(!assigned()?'The Project Manager must schedule the packages.':[gateMessage(j),prerequisite(j)].filter(Boolean).join(' ')||'All prerequisites satisfied.')+'</p><div class="flex space">'+
   (!assigned()?button('Planner','Go to Project Manager'):button('start','Request start','primary','Vendor',fieldMode()&&state!=='Ready'?'disabled':'')+(blocker?button('crew','Open '+esc(blocker.vendor),'','',ref(blocker.i)):''))+'</div>';
 }else if(active(j)){
  if(state==='Rework')html+='<div class="note warn">Correction required · '+esc(j.correction)+'</div>';
  html+='<h3>Evidence · Revision '+(j.history.length+1)+'</h3><p>Record all stages before covering work. JPG, PNG or WebP. Times show when images were added.</p>';
  if(!dailyMode())html+='<div class="flex space">'+button('pair',state==='Rework'?'Use corrected evidence':'Use illustrated evidence','','camera',d.busy?'disabled':'')+button('test','Model test only','','info',d.busy?'disabled':'')+'</div>';
  if(d.test)html+='<div class="note warn">Model test only · These photos cannot be submitted. Choose illustrated evidence to return.</div>';
  if(shared&&zone.strict)html+='<div class="note blue">Use fresh photos in stage order. Photo fingerprints and GPS readings sync when connected. Save drafts before closing this tab. Offline photos require an extra inspection check. Changing an earlier stage clears the later ones.</div>';
  html+=photos(d,!d.test);
  if(shared&&zone.strict&&!d.test)html+=draftControls(j);
  if(shared&&!d.test&&d.images.some(src=>src&&!src.startsWith('data:image/svg')))html+='<label><input type="checkbox" id="consent">Store compressed previews in this project for the inspector and users of my vendor link. Use only non-sensitive test images.</label><label><input type="checkbox" id="publicConsent">Allow public before and after photos if the inspector approves. Avoid faces, identifiers and private details.</label>';
  if(!d.test)html+=zone.strict?'<div class="flex space">'+button('locate','Check device location','','pin')+'<span>'+esc(d.geo?.msg||'Required within five minutes of submission.')+'</span></div>':'<p class="small">GPS check disabled for this zone</p>';
  html+='<div class="flex space">'+button('run',d.busy?'Analyzing…':d.error?'Retry analysis':'Run YOLOv8','primary','',d.busy||!d.images.every(Boolean)?'disabled':'')+
   button('submit','Submit evidence','','check',!d.results||d.busy||d.test||(shared&&waitingDelay(j))?'disabled':'')+
   '<span id="aiState" role="status" class="'+(d.error?'bad':'muted')+'">'+esc(d.msg)+'</span></div>'+limits();
 }else{
  html+='<p>'+(state==='Verified'?'Inspector verified revision '+last.rev+'.':'Revision '+last.rev+' is awaiting inspection.')+'</p>'+
  (state==='In review'?button('Inspector','Switch to Inspector','primary space','Inspector'):nextAction());
 }
 return html+historyView(j)+'</section>';
}
function nextAction(){
 const next=jobs.find(j=>status(j)==='Ready');
 return next?button('crew','Open '+esc(next.vendor),'primary space','Vendor',ref(next.i)):button('Citizen','Go to citizen view','primary space');
}

const limits=()=>'<p class="small space">YOLOv8n · COCO · Local CPU. False detections are possible, especially on illustrations. Not detected does not mean absent. Object counts cannot certify depth, hidden work, compaction, materials, marking compliance or completion.</p>';
function photos(d,editable=false) {
  const pair=stages(d).map((side,i)=>{
    const boxes=d.results?.[i];
    const preview=d.images[i]?'<img alt="'+side+' preview" src="'+d.images[i]+'">':'Choose an image';
    return `<figure><strong>${side}</strong><div class="small muted">${d.images[i]?(d.test?'Calibration':d.images[i].startsWith('data:image/svg')?'Illustration':shared&&d.rev?'Shared preview':'Local image')+' · '+local(d.times[i]):'Awaiting image'}</div><div class="preview">${preview}</div>
      ${d.quality?.[i]?'<p class="small '+(d.quality[i].blank?'bad':'muted')+'">'+esc(d.quality[i].note)+'</p>':''}
      ${boxes?'<p class="small">'+(boxes.map(o=>o.label+' '+Math.round(o.score*100)+'%').join(' · ')||'No supported objects detected.')+'</p>':''}
      ${editable?'<input aria-label="'+side+'" type="file" data-side="'+i+'" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" '+(shared&&zone.strict?'capture="environment" ':'')+(d.busy?'disabled':'')+'>':''}</figure>`;
  }).join('');
  return '<div class="pair '+(d.test?'':'triplet')+'">'+pair+'</div>'+(d.results?'<div class="note blue"><b>Detected counts · '+stages(d).join(" → ")+'</b><br>'+Vision.summary(d.results)+'</div>':'')+(shared&&d.results?surfaceView(d)+screenCard(d):'');
}
function paintBoxes(d,root=$('#view')){attachOverlay(d,root);}
function historyView(j) {
  return j.history.map(r=>`<div class="row space"><div><b>Revision ${r.rev} · ${r.outcome}</b><p>${r.decision?('Inspector · '+local(r.decision)+' · '+escapeHTML(r.reason)):'Submitted '+local(r.at)}</p></div>${shared?reportButton(j,r):''}${button('revision','View evidence','text','',ref(r.rev-1))}</div>`).join('');
}
function usePair(test) {
  if(test&&!window.localAssets)return notice('Model files are loading. Try again when the download links appear.',true);
  const j=jobs[current];
  if(role!=='Vendor'||!active(j)||j.draft.busy) return;
  const d=j.draft=draft();
  d.test=test; d.illustrated=!test;
  d.images=test?['bus','sport'].map(key=>'data:image/jpeg;base64,'+localAssets[key]):
    [0,.5,1].map(n=>roadScene(j.i%3+n,j.state==='Rework'));
  d.times=d.images.map(stamp);
  update();
}
async function selectImage(input) {
  const j=jobs[current], d=j.draft, side=Number(input.dataset.side), file=input.files[0];
  if(!file||role!=='Vendor'||!active(j)||d.test||d.busy) return;
  if(shared&&zone.strict&&file.size>15000000)return notice('Choose a photo under 15 MB.',true);
  d.screen=null;d.quality=null;d.results=null;d.msg='';d.error=false;d.images[side]=null;d.illustrated=false;
  d.busy=true;
  document.querySelectorAll('input[type=file]').forEach(el=>el.disabled=true);
  let error='';
  try {
    const type=file.type;
    if(!['image/jpeg','image/png','image/webp'].includes(type)) throw Error('Choose a JPG, PNG or WebP file.');
    const src=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('Could not read the file. Choose another image.'));
      reader.readAsDataURL(file);
    });
    const data=src.split(',')[1];
    if(window.ipReady)await window.ipReady;
    if(window.localAssets && [localAssets.bus,localAssets.sport].includes(data)) throw Error('Model test only. Choose a site image.');
    const header=atob(data.slice(0,24));
    const valid=type==='image/jpeg'?header.startsWith('\xff\xd8\xff'):type==='image/png'?header.startsWith('\x89PNG'):header.startsWith('RIFF')&&header.slice(8,12)==='WEBP';
    if(!valid) throw Error('Unreadable image. Choose a valid JPG, PNG or WebP.');
    const img=new Image();img.src=src;
    await img.decode().catch(()=>{throw Error('Unreadable image. Choose a different photo.');});
    if(d.images.includes(src))throw Error('Duplicate image. Choose a different image for each stage.');
    if(j.history.some(r=>r.images[side]===src)&&side===2)throw Error('Choose fresh AFTER evidence for the revised work.');
    if(shared&&zone.strict)d.times[side]=await sealImage(j,d,side,file);
    else d.times[side]=stamp();
    d.images[side]=src;
  } catch(e) {error=e.message;}
  d.busy=false;
  if(role==='Vendor'&&jobs[current]===j)update(error,!!error);else save();
}
async function runAI() {
  const j=jobs[current],d=j.draft;
  if(role!=='Vendor'||!active(j)||d.busy||!d.images.every(Boolean)) return;
  d.busy=true;d.error=false;d.results=null;notice();
  const visible=()=>role==='Vendor'&&jobs[current]===j;
  const progress=async msg=>{
    d.msg=msg;
    if(visible()) render();
    await new Promise(resolve=>setTimeout(resolve,45));
  };
  try {
    await progress('Loading YOLOv8n locally…');
    await Vision.load();
    const pair=[];d.quality=[];
    for (const [i,side] of stages(d).entries()) {
      await progress('Analyzing '+side+' · '+(i+1)+' of '+stages(d).length);
      d.quality.push(await qualityCheck(d.images[i]));
      pair.push(await Vision.detect(d.images[i]));
    }
    d.results=pair;
    if(shared&&!d.test)d.screen=screenEvidence(d.quality,pair,d.illustrated);
    d.msg=d.test?'Model test complete · Submission disabled':'Analysis complete · Inspector review required';
  } catch(error) {
    console.error(error);
    d.error=true;
    d.msg='Analysis failed. Retry or reopen the complete offline file in a current Chrome or Edge browser with WebAssembly enabled.';
  } finally {
    d.busy=false;
    if(visible())render();save();
  }
}

function submit(){
 const j=jobs[current],d=j.draft;
 if(role!=='Vendor'||!active(j)||d.test||d.busy||d.results?.length!==3)return;
 if(!gpsOK(d))return refuse('Evidence refused',j,'A fresh, accurate reading inside the zone is required. Check device location again.');
 if(d.quality?.some(x=>x.blank))return refuse('Evidence refused',j,'Replace blank or nearly uniform images, then rerun analysis.');
 if(shared&&d.stamps?.some(t=>t?.pending)){syncStages();return notice('Wait for photo receipts to sync. Check device location and submit again.',true);}
 if(shared)return sendTeam('submit',{i:current});
 const r={at:stamp(),rev:j.history.length+1,vendor:j.vendor,segment:j.site,activity:j.name,images:d.images,times:d.times,
  geo:d.geo,quality:d.quality,results:d.results,outcome:'In review',illustrated:d.images.some(src=>src.startsWith('data:image/svg'))};
 j.history.push(r);j.state='In review';review=j.i;j.draft=draft();
 log('Evidence submitted',j,'Revision '+r.rev+(r.illustrated?' · Includes illustration':' · Local images')+' · '+Vision.summary(r.results)+' · '+(r.geo?.msg||'Unverified location'));
 update('Revision '+r.rev+' submitted. Switch to Inspector for independent review.');
}
const metrics=[['Trench depth','mm',900],['Compaction','%',95],['Line width','mm',100]];
const measurement=j=>esc(j.metric||metrics[j.i][0])+' ≥ '+j.minimum+' '+esc(j.unit||metrics[j.i][1]);
function inspectorView(){
 const j=jobs[review],r=j.history.at(-1);
 let html=title('Inspector review','Confirm physical measurements independently of the AI.',tabs('review',review));
 html+=reports.filter(r=>!r.closed).map(r=>`<section class="panel"><h3>Investigate ${r.id} · ${esc(jobs[r.i].name)}</h3>
  ${r.public?civicReport(r):""}<p>${esc(r.reason)}</p>${r.repair?'<div class="note warn">Correction ordered · '+esc(r.finding)+'. Hold remains until a new revision passes inspection.</div>'+button('crew','Open contractor','text','',ref(r.i)):
  `<label>Investigation finding<textarea id="finding${r.n}" required maxlength="600"></textarea></label>
  <div class="flex">${r.public&&jobs[r.i].state!=='Verified'?'':button('fix','Confirm defect & request correction','danger','',ref(r.n))}${button('resolve','Resolve without rework','','',ref(r.n))}</div>`}</section>`).join('');
 html+='<section class="panel">'+title(esc(j.vendor)+' · '+esc(j.name),scope()+' · '+slot(j)+(fieldMode()?'':' · Rehearsal'),badge(status(j),style(status(j))));
 html+=actuals(j);
 if(!r)return html+'<p>No submission yet. The contractor must start and submit evidence.</p></section>';
 html+='<b>Revision '+r.rev+' · Submitted '+local(r.at)+'</b><p>'+(r.illustrated?'Includes rehearsal illustrations':shared?'Shared previews':'Local photos')+' · '+esc(r.geo?.msg||'Location unverified')+'</p>'+photos(r)+limits();
 if(j.state==='In review'){
  html+='<h3 class="space">Inspector checklist</h3><p>'+esc(j.spec)+'</p>'+
   '<div class="note blue"><b>Contract minimum · '+measurement(j)+'</b><label>Recorded measurement ('+esc(j.unit||metrics[j.i][1])+')<input type="number" min="0" step="any" id="measured" placeholder="Enter site record"></label><span class="small">Enter the site record. YOLOv8 cannot measure this.</span></div>'+
   j.checks.map((check,i)=>'<label><input type="checkbox" id="check'+i+'">'+esc(check)+'</label>').join('')+
   (shared?'<label><input type="checkbox" id="safetyReview">I inspected site safety, checked each stage for reuse and reviewed all visual alerts.</label>':'')+
   (shared&&r.stamps?.some(t=>t.geo.offline)?'<label class="note warn"><input type="checkbox" id="offlineChecked"> I verified offline capture times against independent work records.</label>':'')+
   (shared&&(r.screen?.reuse?.length||r.screen?.similar?.length)?'<label>Possible reuse · how did you verify the originals?<textarea id="reuseNote" minlength="8" maxlength="400" placeholder="Required for sign-off. Record the capture or field log you checked."></textarea></label>':'')+
   (shared&&r.sharePublic?'<label><input type="checkbox" id="releasePublic">Publish before and after on the public QR page. I checked both for sensitive details.</label>':'')+
   '<label>Reason for rework<textarea maxlength="600" id="reason" placeholder="Required when returning work"></textarea></label><div class="flex">'+button('return','Return for rework','danger')+button('verify','Verify milestone','primary','check',shared&&!r.screen?.pass?'disabled':'')+'</div>';
 }else if(j.state==='Verified')html+='<div class="flex">'+nextAction()+button('cert','Print certificate','space','download',ref(j.i))+'</div>';
 else html+=button('crew','Back to '+esc(j.vendor),'primary space','','data-id="'+review+'"');
 return html+historyView(j)+'</section>';
}
function decide(verify){
 const j=jobs[review],r=j.history.at(-1);
 if(role!=='Inspector'||j.state!=='In review'||!r)return;
 const reason=$('#reason').value.trim(),value=$('#measured').valueAsNumber;
 if(!verify&&!reason)return refuse('Return refused',j,'Enter the reason for rework.');
 if(verify&&!j.checks.every((_,i)=>$('#check'+i).checked))return refuse('Verification refused',j,'Confirm both inspector checks for revision '+r.rev+'.');
 if(verify&&(!Number.isFinite(value)||value<j.minimum||(j.unit||metrics[j.i][1])==='%'&&value>100))return refuse('Verification refused',j,'Check the recorded value against '+measurement(j)+'. Return noncompliant work for correction.');
 if(shared&&verify&&!r.screen?.pass)return refuse('Verification refused',j,'Return the evidence for fresh photos. This submission did not pass screening.');
 if(shared&&verify&&!$('#safetyReview').checked)return refuse('Verification refused',j,'Confirm safety and evidence review.');
 if(shared)return sendTeam(verify?'verify':'return',{i:review,rev:r.rev,value,reason,reuseNote:$('#reuseNote')?.value,safety:verify,offlineChecked:$('#offlineChecked')?.checked===true,approvedPublic:$('#releasePublic')?.checked===true,checks:verify});
 r.reason=verify?j.checks.join(' · ')+' · '+j.spec+' · '+metrics[j.i][0]+' '+value+' '+metrics[j.i][1]:reason;
 r.outcome=verify?'Verified':'Returned for rework';r.decision=stamp();r.by=actor();r.value=value;
 j.state=verify?'Verified':'Rework';j.correction=verify?'':reason;
 log(r.outcome,j,'Revision '+r.rev+' · '+r.reason);
 if(verify)for(const report of openReports(j).filter(r=>r.repair)){
  report.closed=stamp();log('Report resolved',j,report.id+' · Correction verified in revision '+r.rev+'. '+report.finding);
 }
 const ready=jobs.filter(o=>status(o)==='Ready').map(o=>o.vendor);
 update(verify?j.vendor+' verified. '+(ready.length?ready.join(' and ')+' can request a start.':'Zone milestones verified.'):'Returned to '+j.vendor+' for rework. The zone remains reserved.');
}
function citizenView(){
 const choices=jobs.filter(j=>shared?j.reportable:j.state==='Verified'&&!j.paid);
 let html=title('Community progress',esc(project.road)+' · '+scope(),button('qr','Site QR code','','pin'))+cards(true);
 if(shared&&zone.qr)html+=`<section class="panel"><h2>Citizen photo reports</h2><p>Compare your photo with approved vendor evidence, report issues and track a private receipt.</p><a href="/p/${project.id}/${project.board.key}/${zone.qr}" target="_blank" rel="noopener noreferrer">Open public page</a></section>`;
 html+='<section class="panel"><h2>'+(shared?'Team discrepancy report':'Report a discrepancy')+'</h2>';
 if(shared)html+='<p>For invited reviewers. Filing this report immediately holds simulated settlement.</p>';
 if(choices.length)html+='<label>Verified milestone &nbsp;<select id="target">'+choices.map(j=>'<option value="'+j.i+'">'+esc(j.name)+'</option>').join('')+'</select></label>'+
  '<label>What did you observe on '+zone.code+'?<textarea maxlength="600" id="report" placeholder="Describe the location and issue" required></textarea></label>'+button('report','File report','primary')+
  '<details><summary>Import a report from a QR visitor</summary><label>Paste the visitor’s report code<textarea id="remote" maxlength="4000"></textarea></label>'+button('import','Import report')+'</details>';
 else html+='<p>No verified milestone is open for reporting.</p>';
 return html+reports.map(r=>`<div class="row space"><div><b>${r.id} · ${esc(jobs[r.i].name)}</b><p>${esc(r.reason)}</p></div>${badge(r.closed?'Resolved':r.repair?'Correction required':'Open',r.closed?'good':'warn')}</div>`).join('')+'</section>';
}
function fileReport(fromQR=false){
 if(role!=='Citizen')return;
 let j=jobs[Number($('#target').value)],reason=$('#report').value.trim(),ticket;
 if(fromQR){
  try{
   const [p,z,i,rev,msg,id]=unpackCode($('#remote').value.trim());
   if(p!==project.id||z!==zone.code||!Number.isInteger(i)||jobs[i]?.history.length!==rev||typeof msg!=='string'||typeof id!=='string'||!id||reports.some(r=>r.ticket===id))throw Error();
   j=jobs[i];reason=msg.trim();ticket=id;
  }catch{return notice('Invalid, duplicate or outdated report code. Check the project, zone and revision.',true);}
 }
 if(!reason||reason.length>600)return notice('Enter a description of up to 600 characters.',true);
 if(!j||j.state!=='Verified'||j.paid)return notice('Choose an unsettled, verified milestone.',true);
 if(shared)return sendTeam('report',{i:j.i,reason});
 const n=reports.length,id=zone.code+'-'+(101+n);
 reports.push({id,n,i:j.i,reason,ticket,at:stamp(),rev:j.history.length});
 log('Discrepancy opened',j,id+' · '+reason);
 update('Report '+id+' is open for inspector investigation.');
}
function resolveReport(n,fix){
 const r=reports[n];
 if(role!=='Inspector'||!r||r.closed||r.repair)return;
 const j=jobs[r.i],text=$('#finding'+n).value.trim();
 if(!text)return refuse('Resolution refused',j,'Record an investigation finding for '+r.id+'.');
 if(shared)return sendTeam(fix?'fix':'resolve',{n,finding:text});
 if(fix){
  const busy=jobs.find(o=>o!==j&&onSite(o));
  if(j.state==='In review')return refuse('Correction deferred',j,'Complete the pending inspection first.');
  if(busy)return refuse('Correction deferred',j,busy.vendor+' occupies this zone. Complete its review before assigning a repair. The hold remains.');
  r.repair=true;r.finding=text;j.state='Rework';j.correction=(j.correction?j.correction+' · ':'')+text;review=j.i;
  log('Correction ordered',j,r.id+' · '+text);update('Correction required. New evidence and reinspection are mandatory.');return;
 }
 r.finding=text;r.closed=stamp();
 const result=openReports(j).length?'Other reports remain open.':'Hold cleared. Finance must record settlement separately.';
 log('Report resolved',j,r.id+' · '+text+' · '+result);update(r.id+' resolved. '+result);
}
function financeView(){
 if(shared)return settlementList();
 return title('Settlement eligibility','Simulation only. No payments are sent.',button('reportPrint','Print progress report','','download'))+'<div class="grid">'+jobs.map(j=>{
  const state=finance(j);
  return `<article class="card"><h3>${esc(j.vendor)}</h3><p>${zone.code} · ${esc(j.name)}</p><p>${slot(j)}</p><div class="space">${badge(state,j.paid?'blue':state==='Eligible'?'good':state==='On hold'?'warn':'')}</div>
  <p>${j.paid?local(j.paid):state==='On hold'?'Investigation required · '+openReports(j).map(r=>r.id).join(', '):state==='Eligible'?'Verified with no open reports.':'Awaiting verification.'}</p>
  ${button('settle',j.paid?'Test duplicate prevention':'Record simulated settlement',state==='Eligible'?'primary space':'space','','data-id="'+j.i+'"')}
  ${j.state==='Verified'?button('cert','Print certificate','text space','download',ref(j.i)):''}</article>`;
 }).join('')+'</div>';
}


const packCode=data=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))));
const unpackCode=code=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code),c=>c.charCodeAt(0))));
const host='https://infrapulse-devspark-a1-85d498.mastermind-i-6484.chatgpt.site/';
function qrView(){
 const data=[project.id,project.name,project.road,project.pin,zone.code,zone.name,stamp(),jobs.map(j=>[j.name,status(j),j.history.length,j.state==='Verified'&&!j.paid]),reports.slice(-12).map(r=>[r.id,r.closed?'Resolved':'Open'])];
 const url=host+'#site='+packCode(data);
 const qr=qrcode(0,'L');qr.addData(url);qr.make();
 openSheet('Citizen site QR',`<div class="qr">${qr.createSvgTag(4,16)}</div><p>Scan for a snapshot of ${scope()}. Refresh the code after status changes. No photos, contractor names or financial records are shared.</p>
 <p>Visitors send a report code to the presenter. Import it in Citizen to open the report. Online access is required on the scanning device.</p>
 <div class="flex space"><a href="${url}" target="_blank" rel="noopener">Open citizen snapshot</a>${button('print','Print QR','','download')}</div>`);
}
function publicSnapshot(){
 const view=document.createElement('main');view.className='wrap public';document.body.replaceChildren(view);
 try{
  if(location.hash.length>4000)throw Error();
  const [p,name,road,pin,z,lane,at,items,list]=unpackCode(location.hash.slice(6));
  if(items.length!==3||!Array.isArray(list))throw Error();
  view.innerHTML=`<div class="brand">InfraPulse · Citizen</div><section class="panel"><h1>${esc(name)}</h1>
  <p>${esc([road,pin,z,lane].join(' · '))}</p><p>Demo snapshot · ${local(at)} · Scan an updated code for changes.</p>
  ${items.map(([activity,state])=>`<div class="flex between line"><b>${esc(activity)}</b>${badge(esc(state),'blue')}</div>`).join('')}
  ${list.map(([id,state])=>`<p>${esc(id)} · ${esc(state)}</p>`).join('')}</section>`;
  if(items.some(it=>it[3])){
   view.insertAdjacentHTML('beforeend',`<section class="panel"><h2>Report a discrepancy</h2><label>Activity <select>${items.map((it,i)=>it[3]?`<option value="${i}">${esc(it[0])}</option>`:'').join('')}</select></label>
   <label>What did you observe?<textarea maxlength="600"></textarea></label><button class="primary">Prepare report code</button>
   <p>Send this code to the presenter. The report opens when they import it in Citizen. Avoid personal information.</p><div id="prepared"></div></section>`);
   $('button').onclick=()=>{
    const i=Number($('select').value),msg=$('textarea').value.trim();
    $('#prepared').innerHTML=msg?'<label>Copy this report code<textarea readonly>'+packCode([p,z,i,items[i][2],msg,uid()])+'</textarea></label>':'Enter an observation first.';
   };
  }
 }catch{view.textContent='This snapshot is unreadable. Ask for an updated QR code.';}
}
function printView(j){
 const target=j?[j]:project.zones.flatMap(z=>z.jobs);
 const rows=target.map(o=>{
  const r=o.history.at(-1),z=project.zones.find(v=>v.jobs.includes(o)),open=z.reports.filter(s=>s.i===o.i&&!s.closed);
  return `<section class="record"><div class="flex between"><h3>${esc(o.site+' · '+o.name)}</h3>${badge(o.state,style(o.state))}</div>
   <p>${esc(o.vendor)} · ${slot(o)} · ${esc(o.spec)} · ${measurement(o)}</p>
   ${actuals(o)}${shared&&o.amount?'<p>Milestone · '+cash(o.amount)+' · '+esc(o.gate||o.state)+'</p>':''}${r?.screen?'<p>Evidence · '+r.screen.score+'/100 · '+esc(r.screen.recommendation)+'</p>':''}${r?`<p>Revision ${r.rev} · Submitted ${local(r.at)} · ${r.illustrated?'Illustrations':shared?'Shared previews':'Local photos'}</p>
    <p>${r.decision?esc(r.by+' · '+local(r.decision)+' · '+r.reason):'Pending review'}</p>
    <p>${esc(r.geo?.msg||'Location unverified')} · YOLOv8n · ${esc(Vision.summary(r.results))}</p>`:''}
   <p><b>${open.length?'Open reports · '+open.map(s=>s.id).join(', '):'No open reports'}</b> · ${o.paid?'Simulated settlement '+local(o.paid):'Settlement not recorded'}</p></section>`;
 }).join('');
 openSheet(j?'Milestone certificate':'Project progress report',`<div class="note blue">InfraPulse · Demonstration only · ${local(stamp())}</div>
  <h3>${esc(project.name)}</h3><p>${esc(project.road)} · PIN ${project.pin} · ${esc(project.id)}</p>${rows}<p>Simulation for training only. No engineering or financial authorization.</p>${button('print','Print / Save PDF','primary space','download')}`);
}
function renderAudit(){
 const el=$('#audit');el.hidden=role==='Citizen'||role==='Vendor';
 if(el.hidden){el.innerHTML='';return;}
 el.innerHTML='<div class="flex between"><h2 class="flex">'+icon('audit')+'Decision timeline</h2>'+button('export','Export CSV','','download')+'</div><div class="log">'+
 events.slice().reverse().map(e=>`<div class="row">${icon(e.stage.includes('refused')?'conflict':'check')}<div><b>${esc(e.stage)}</b> · ${esc(e.actor)} · ${esc(e.scope)}<p>${esc(e.reason)}</p></div><time datetime="${e.at}">${local(e.at)}</time></div>`).join('')+'</div>';
}
function exportAudit(){
 const rows=[['Project','PIN','UTC timestamp','Actor','Decision','Segment and package','Reason'],...events.map(e=>[project.name,project.pin,e.at,e.actor,e.stage,e.scope,e.reason])];
 const quote=value=>'"'+value.replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
 const csv=rows.map(row=>row.map(quote).join(',')).join('\r\n');
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
 link.download='InfraPulse-'+project.pin+'-audit.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
function planSummary(){
 const detail=jobs.map(j=>'<section class="record"><h3>'+esc(j.vendor)+' · '+esc(j.name)+'</h3><p>'+slot(j)+' · Requires '+(j.needs.map(i=>esc(jobs[i].name)).join(' + ')||'no earlier work')+'</p><p>'+esc(j.spec)+' · '+measurement(j)+'</p></section>').join('');
 openSheet('Work plan · '+scope(),'<p>'+esc(project.name)+' · PIN '+project.pin+'</p><p class="note blue">'+(zone.strict?'Device location required within '+zone.radius+' m of the configured centre.':'Location check disabled for this simulation.')+'</p>'+detail);
}
function render(){
 if(!account)return;
 const count=jobs.filter(j=>j.state==='Verified').length;
 $('#workspace h1').textContent=project.name;
 $('#road').src=roadScene(-1,false,zone.code);
 $('#road').alt='Schematic of '+siteLabel();
 $('#location').innerHTML=icon('pin')+esc(project.road)+' <b>·</b> '+scope()+' <b>·</b> PIN '+project.pin;
 $('#count').textContent=jobs.length?count+' of '+jobs.length+' milestones verified':'No assignments yet';
 $('#meter').hidden=!jobs.length;
 $('#meter').style.gap=jobs.length>25?'1px':'5px';
 $('#meter').innerHTML=jobs.map(j=>'<span class="'+(j.state==='Verified'?'done':'')+'"></span>').join('');
 $('#reset').hidden=role!=='Planner';
 $('#toolbar').innerHTML=`<div class="flex tabs">${projects.length>1?'<select aria-label="Project" id="projectSelect">'+projects.map((p,i)=>'<option value="'+i+'" '+(p===project?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>':''}
 ${project.zones.map((z,i)=>button('zone',esc(z.code+' · '+z.name),'','pin',ref(i)+' aria-pressed="'+(zone===z)+'"')).join('')}
 ${role==='Planner'?button('add','+ Zone','text'):''}</div>
 <div class="flex">${role==='Planner'?button('qr',shared&&!project.board&&project.zones.some(z=>z.jobs.some(j=>j.state!=='Unscheduled'))?'Publish site QR':'Site QR')+button('new','New project','','Planner'):''}</div>`;
 $('nav').innerHTML=accountBar();
 const empty=shared&&role!=='Planner'&&(!jobs.length||role==='Vendor'&&current<0);
 const intro=shared&&role==='Vendor'?vendorSelector():'';
 $('#view').innerHTML=intro+(empty?'<section class="panel"><h2>No assignments in '+zone.code+'</h2><p>Choose another zone or wait for the Project Manager to assign work.</p></section>':({Planner:plannerView,Vendor:vendorView,Inspector:inspectorView,Citizen:citizenView,Finance:financeView})[role]());
 if(role==='Inspector'&&jobs[review])paintBoxes(jobs[review].history.at(-1));
 if(role==='Vendor'&&jobs[current])paintBoxes(jobs[current].draft);
 renderAudit();
 if(shared)sharedFrame();else $('#weekly').hidden=true;
}
function changeRole(next){
 if(!account||account.role!==next)return;
 role=next;
 if(role==='Inspector'){
  const q=jobs.find(j=>j.state==='In review');if(q)review=q.i;
 }
 update();
 if($('nav').getBoundingClientRect().top<0)$('nav').scrollIntoView();
}
document.addEventListener('submit',e=>{
 if(e.target.id==='loginForm'){e.preventDefault();if(!account)signIn();return;}
 if(e.target.id!=='plan'||!permitted('edit'))return;
 e.preventDefault();applySetup(e.target);
});
document.addEventListener('change',e=>{
 if(!account)return;
 if(e.target.hasAttribute('data-side')&&permitted('pair'))selectImage(e.target);
 if(e.target.id==='projectSelect'){
  const p=projects[+e.target.value];selectZone(p,p.zones[0]);update();
 }
});
document.addEventListener('click',event=>{
 const choice=event.target.closest('[data-user]');
 if(choice&&!account){selectAccount(accounts.find(a=>a.id===choice.dataset.user));return;}
 if(event.target.id==='showPassword'&&!account){
  const show=$('#password').type==='password';
  $('#password').type=show?'text':'password';
  event.target.textContent=show?'Hide':'Show';event.target.setAttribute('aria-pressed',String(show));return;
 }
 const el=event.target.closest('[data-act]');if(!el)return;
 const action=el.dataset.act,i=Number(el.dataset.id);
 if(!permitted(action))return;
 if(shared&&sharedAction(action,i))return;
 if(roles.includes(action)){showLogin(accountFor(action,current));return;}
 switch(action){
  case 'add':case 'new':case 'edit':showSetup(action);break;
  case 'zone':{const previous=role;selectZone(project,project.zones[i]);changeRole(previous);break;}
  case 'closeSheet':sheet.close();break;
  case 'reportPrint':printView();break;
  case 'cert':if(jobs[i].state==='Verified')printView(jobs[i]);break;
  case 'print':window.print();break;
  case 'qr':qrView();break;
  case 'revision':{
   const r=jobs[role==='Vendor'?current:review].history[i];
   openSheet('Revision '+r.rev+' · '+r.outcome,photos(r)+'<p>'+esc(r.reason||'Awaiting review')+'</p>');paintBoxes(r,sheet);break;
  }
  case 'dates':showDates();break;
  case 'planSummary':planSummary();break;
  case 'locate':locate();break;
  case 'schedule':schedule();break;
  case 'conflict':conflict();break;
  case 'crew':showLogin(accountFor('Vendor',i));break;
  case 'switchUser':showLogin(account);break;
  case 'logout':showLogin();break;
  case 'review':review=i;update();break;
  case 'start':requestStart(jobs[current]);break;
  case 'pair':usePair(false);break;
  case 'test':usePair(true);break;
  case 'run':runAI();break;
  case 'submit':submit();break;
  case 'return':case 'verify':decide(action==='verify');break;
  case 'report':fileReport();break;
  case 'import':fileReport(true);break;
  case 'fix':case 'resolve':resolveReport(i,action==='fix');break;
  case 'settle':settle(jobs[i]);break;
  case 'dismiss':notice();break;
  case 'export':exportAudit();break;
  case 'reset':$('dialog').showModal();break;
  case 'cancel':$('dialog').close();break;
  case 'clear':$('dialog').close();reset();changeRole('Planner');window.scrollTo(0,0);break;
 }
});
$('#username').addEventListener('input',e=>{
 const selected=accounts.find(a=>a.id===e.target.value.trim().toLowerCase());
 for(const b of document.querySelectorAll('[data-user]'))b.setAttribute('aria-pressed',String(b.dataset.user===selected?.id));
 $('#accountHint').textContent=selected?.description||(selected?jobs[selected.slot].name:'Use a demo username from the list above.');
});
$('#reset').insertAdjacentHTML('afterbegin',icon('reset'));
boot();
teamBoot();

