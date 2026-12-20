'use strict';
const $ = selector => document.querySelector(selector);
// Lucide line icons. See assets/Lucide-LICENSE.txt.
const glyphs = {
  profile:'<path d="M17.925 20.056a6 6 0 0 0-11.851.001"></path><circle cx="12" cy="11" r="4"></circle><circle cx="12" cy="12" r="10"></circle>',
  settings:'<path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle>',
  signout:'<path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>',
  Planner:'<rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M16 2v3"></path><path d="M3 9h18"></path><path d="M8 2v3"></path><path d="M17 13h-6"></path><path d="M13 17H7"></path><path d="M7 13h.01"></path><path d="M17 17h.01"></path>',
  Vendor:'<path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"></path><path d="M14 6a6 6 0 0 1 6 6v3"></path><path d="M4 15v-3a6 6 0 0 1 6-6"></path><rect x="2" y="15" width="20" height="4" rx="1"></rect>',
  Inspector:'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path>',
  Citizen:'<path d="M18 21a8 8 0 0 0-16 0"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"></path>',
  Finance:'<path d="M10 18v-7"></path><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"></path><path d="M14 18v-7"></path><path d="M18 18v-7"></path><path d="M3 22h18"></path><path d="M6 18v-7"></path>',
  pin:'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle>',
  clock:'<circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path>',
  reset:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path>',
  audit:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path>',
  download:'<path d="M12 15V3"></path><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="m7 10 5 5 5-5"></path>',
  lock:'<circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path>',
  arrow:'<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
  close:'<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
  check:'<path d="M20 6 9 17l-5-5"></path>',
  conflict:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path>',
  A:'<path d="M21.56 4.56a1.5 1.5 0 0 1 0 2.122l-.47.47a3 3 0 0 1-4.212-.03 3 3 0 0 1 0-4.243l.44-.44a1.5 1.5 0 0 1 2.121 0z"></path><path d="M3 22a1 1 0 0 1-1-1v-3.586a1 1 0 0 1 .293-.707l3.355-3.355a1.205 1.205 0 0 1 1.704 0l3.296 3.296a1.205 1.205 0 0 1 0 1.704l-3.355 3.355a1 1 0 0 1-.707.293z"></path><path d="m9 15 7.879-7.878"></path>',
  B:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path><path d="M15 18H9"></path><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path><circle cx="17" cy="18" r="2"></circle><circle cx="7" cy="18" r="2"></circle>',
  C:'<path d="M12 13v8"></path><path d="M12 3v3"></path><path d="M18.172 6a2 2 0 0 1 1.414.586l2.06 2.06a1.207 1.207 0 0 1 0 1.708l-2.06 2.06a2 2 0 0 1-1.414.586H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"></path>',
  camera:'<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"></path><circle cx="12" cy="13" r="3"></circle>',
  info:'<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path>',
  handover:'<path d="m11 17 2 2a1 1 0 1 0 3-3"></path><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"></path><path d="m21 3 1 11h-2"></path><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"></path><path d="M3 4h8"></path>',
  kit:'<path d="M10 15h4"></path><path d="m14.817 10.995-.971-1.45 1.034-1.232a2 2 0 0 0-2.025-3.238l-1.82.364L9.91 3.885a2 2 0 0 0-3.625.748L6.141 6.55l-1.725.426a2 2 0 0 0-.19 3.756l.657.27"></path><path d="m18.822 10.995 2.26-5.38a1 1 0 0 0-.557-1.318L16.954 2.9a1 1 0 0 0-1.281.533l-.924 2.122"></path><path d="M4 12.006A1 1 0 0 1 4.994 11H19a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"></path>',
  command:'<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path>',
  present:'<path d="M2 3h20"></path><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"></path><path d="m7 21 5-5 5 5"></path>',
  map:'<path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0"></path><circle cx="12" cy="8" r="2"></circle><path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712"></path>',
  timeline:'<path d="M10 6h8"></path><path d="M12 16h6"></path><path d="M3 3v16a2 2 0 0 0 2 2h16"></path><path d="M8 11h7"></path>',
  delivery:'<circle cx="6" cy="19" r="3"></circle><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"></path><circle cx="18" cy="5" r="3"></circle>',
  work:'<path d="M13 5h8"></path><path d="M13 12h8"></path><path d="M13 19h8"></path><path d="m3 17 2 2 4-4"></path><path d="m3 7 2 2 4-4"></path>',
  photo:'<path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><path d="M7 12h10"></path>',
};
const icon = key=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[key]||glyphs.info}</svg>`;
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
const draft=()=>({images:[null,null,null],times:[],results:null,busy:false,msg:'',error:false});
const planChecks=['Depth and cover recorded before backfill','Surface and compaction records signed','Width and spacing match the marking plan'];
let projects=[], project,zone,jobs,reports,events,current,review,role='Planner';
// Fixed training identities, intentionally visible to presenters.
// Vendor slots follow the three activities in each configurable work zone.
const accounts=[
 {id:'admin',label:'Project Manager',role:'Planner',description:'Create shared projects, mark sites and schedule vendors.'},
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
 if(typeof stopTrack35==='function')stopTrack35();
 if(sheet.open)sheet.close();
 const wasSignedIn=!!account;
 photoTrial=null;
 if(account){log('Signed out',zone.code,'Returned to demo sign-in.');save();}
 account=null;role=null;
 if(wasSignedIn)loginPreferences();
 $('#workspace').hidden=true;
 $('#projectActions').replaceChildren();
 $('#view').replaceChildren();
 $('#audit').replaceChildren();
 $('#accountNav').replaceChildren();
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
 const detail=shared?'<span id="sync"></span>':'<span class="muted">@'+esc(account.id)+'</span>';
 return `<div class="identity" id="identity" tabindex="-1">${icon(account.role)}<div><strong>${esc(account.label)}</strong>${detail}</div></div>
 <div id="accountActions"><button type="button" id="profileButton">${icon('profile')}<span>Profile</span></button>
 <button type="button" id="settingsButton">${icon('settings')}<span>Settings</span></button>
 <button type="button" data-act="logout">${icon('signout')}<span>Sign out</span></button></div>`;
}
const allowed={
 Planner:['dates','add','new','edit','planSummary','reportPrint','schedule','conflict','reset','clear','cancel','qr','export'],
 Vendor:['progress','start','pair','run','submit','locate','revision'],
 Inspector:['review','return','verify','fix','resolve','cert','revision','export'],
 Citizen:['qr','report','import'],
 Finance:['reportPrint','cert','settle','export']
};
function permitted(action){
 return account && account.role===role && (role!=='Vendor'||(shared?(current<0?['zone','logout','dismiss','closeSheet'].includes(action):jobs[current]?.vendorId===account.id):account.slot===current)) &&
  (['closeSheet','zone','print','dismiss','logout'].includes(action)||allowed[role].includes(action));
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
 return {id:uid(),name:'DevSpark Road Restoration Demo',road:'Main Road',pin:'400001',zones:[{...makeZone('A1','East Lane'),lat:18.93892,lon:72.83721,sampleLocation:true},{...makeZone('A2','West Lane'),lat:18.93768,lon:72.83528,sampleLocation:true}],events:[]};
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
async function save(){
 if(shared)return;
 $('#storage').textContent='Saving practice changes…';
 try{
  if(!await PracticeStore.write({projects,p:project.id,z:zone.code})||shared)return;
  $('#storage').textContent='Saved in this tab · Reset clears all demo projects';
  $('#memoryWarning').hidden=true;
 }catch{
  $('#storage').textContent='Changes not saved · Keep this tab open';
  $('#memoryWarning').hidden=false;
 }
}
async function boot(){
 if(location.hash.startsWith('#site='))return publicSnapshot();
 try{
  const state=await PracticeStore.read();
  if(state){
   projects=state.projects;
   for(const p of projects)for(const z of p.zones)for(const j of z.jobs){
    if(j.draft.test)j.draft=draft();
    if(j.draft.busy){j.draft.busy=false;j.draft.msg='Analysis interrupted. Run again.';}
   }
   const p=projects.find(p=>p.id===state.p);selectZone(p,p.zones.find(z=>z.code===state.z));
  }
 }catch{project=null;$('#memoryWarning').hidden=false;$('#joinError').textContent='Practice storage unavailable. Check browser storage before continuing.';}
 if(!project)reset();
 for(const p of projects)if(p.name==='DevSpark Road Restoration Demo'&&p.pin==='400001'){
  for(const z of p.zones)if(z.lat==null&&!z.strict){
   const seed=example().zones.find(a=>a.code===z.code&&a.name===z.name);
   if(seed)Object.assign(z,{lat:seed.lat,lon:seed.lon,sampleLocation:true});
  }
 }
 showLogin(location.hash==='#citizen'?accountFor('Citizen'):accounts[0]);
}
// Allocations use a physical segment and half-open time intervals.

function schedule(){
 if(role!=='Planner'||assigned())return;
 if(jobs.some(j=>!j.startDate))return showDates();
 const problem=timingError(jobs);if(problem)return notice(problem,true);
 for(const j of jobs){j.state='Scheduled';log('Allocated',j,slot(j)+' · '+zone.name+' · '+j.spec);}
 current=jobs.find(j=>j.needs.length)?.i??0;
 update('Work scheduled for '+zone.code+'.');

}
function conflict(){
 const attempt={...jobs[1],startDate:jobs[0].startDate,endDate:jobs[0].endDate,start:jobs[0].start,end:jobs[0].end};
 const holder=jobs.find(j=>overlapping(attempt,j));
 if(holder)refuse('Allocation refused',attempt,attempt.vendor+' cannot book '+zone.code+'. '+holder.vendor+' holds '+slot(holder)+'. Keep '+attempt.vendor+' in its assigned slot '+slot(jobs[1])+'. Required sign-offs still apply.');
}
function pending(j,zoneJobs=jobs){
 const unresolved=[],seen=new Set(),remaining=[...j.needs];
 while(remaining.length){
  const n=remaining.pop();if(seen.has(n))continue;seen.add(n);
  const o=zoneJobs[n];if(o.state!=='Verified')unresolved.push(o);else for(const id of o.needs)remaining.push(id);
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
   ${!publicView?actuals(j):''}${shared&&!publicView&&canMove(j)?`<button class="text space" data-fleet="assign" data-i="${j.i}">Edit assignment</button>`:''}</article>`;
 }).join('')+'</div>';
}
function demoGuide(){
 if(shared)return '';
 const first=jobs[0],entry=first?.history.at(-1);
 const next=!first?'Add work in Edit plan':!assigned()?'Schedule work, then try a conflicting allocation':
  first.state==='In review'?'Inspector · Compare photos and confirm the site measurement':
  first.state!=='Verified'?first.vendor+' · Start work and analyze the three practice images':
  openReports(first).length?'Inspector · Review the open report before settlement':
  first.paid?'Continue with the next eligible activity':'Citizen · Report a discrepancy, then show the hold in Finance';
 return `<details class="note blue"><summary>Practice walkthrough · ${esc(zone.code)} · PIN ${esc(project.pin)}</summary>
 <p><b>Next step</b> · ${esc(next)}</p>
 <ol><li>Project Manager · Schedule one zone and test the clash. Check the reserved dates below.</li>
 <li>Vendor · Submit Before, During and After evidence. Sign out to change roles in this tab.</li>
 <li>Inspector · Check the 85/100 photo threshold and the contract minimum separately. Try a below-minimum reading first.</li>
 <li>Citizen · Report an issue before payment. Finance shows the hold until the inspector resolves it.</li></ol>
 <p>First milestone · ${esc(first?.state||'No work')} · ${entry?.screen?'Evidence '+entry.screen.score+'/100':'No score yet'}. Practice uses simulated settlement and permits starts outside field windows.</p></details>`;
}
function plannerView(){
 const action=!shared&&!assigned()?button('schedule','Schedule work','primary','Planner'):'';
 const open=reports.filter(r=>!r.closed).length;
 return title('Work sequence','Exclusive access on '+zone.code+' · Planned dates in IST',
   (!shared&&jobs.some(canMove)?button('dates','Edit schedule','','clock'):'')+
   (assigned()?button('planSummary','View plan')+(fieldMode()||jobs.length<2?'':button('conflict','Try conflicting allocation','','conflict')):button('edit',shared?'Edit zone':'Edit plan','','Planner'))+action)+
   demoGuide()+(open?'<div class="note warn flex between">'+open+' unresolved citizen report(s) on '+zone.code+'</div>':'')+cards()+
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
 const adding=mode==='add',z=adding?makeZone('A'+(project.zones.length+1),''):zone;
 if(adding&&dailyMode())fieldDefaults(z);
 const field=(id,label,value,attrs='required maxlength="48"')=>`<label>${label}<input id="${id}" value="${esc(value??'')}" ${attrs}></label>`;
 openSheet(adding?'Add work zone':shared?'Edit work zone':'Edit work plan',`<form id="plan" data-mode="${mode}">
 <p>Use fictional names. Each work zone has an independent schedule and inspection history.</p>
 <div class="fields">${field('zoneCode','Zone ID',z.code,'required pattern="[A-Za-z0-9]{1,4}" maxlength="4"') }${field('zoneName','Lane or section',z.name,'required maxlength="32"')}</div>
 ${locationFields(z)}
 <h3>Location check · ${fieldMode()?"required":"optional"}</h3>
 <p>GPS is checked at start, at each photo selection and on submission. Distance plus reported uncertainty must fit inside the circle. Browser GPS cannot prove where an image was originally taken.</p>
 <label><input type="checkbox" id="strict" ${fieldMode()?'checked disabled':z.strict?'checked':''}>Require location check</label>
${shared?'<p>Use Assign work on the schedule to manage contractors and their activities.</p>':` <h3 class="space">Activities and prerequisites</h3><p>Choose earlier activities that need sign-off. Work windows cannot overlap in this zone.</p>${timingIntro()}
 ${z.jobs.map((j,i)=>`<fieldset><legend>${i+1} · ${esc(j.name)}</legend>
 ${field('vendor'+i,'Contractor',j.vendor,'required maxlength="28"')}
 ${scheduleInputs(j,i)}
 ${field('min'+i,'Minimum '+metrics[i][0].toLowerCase()+' ('+metrics[i][1]+')',j.minimum,'type="number" min="0.01" step="any" required '+(i===1?'max="100"':''))}
 ${field('spec'+i,'Contract check',j.spec,'required maxlength="150"')}
 ${i?'<div class="flex"><b>Requires</b>'+z.jobs.slice(0,i).map(v=>`<label><input type="checkbox" data-needs="${i}" value="${v.i}" ${j.needs.includes(v.i)?'checked':''}>${v.name}</label>`).join('')+'</div>':''}</fieldset>`).join('')}
`}
 <p id="planError" role="alert"></p><div class="flex space"><button class="primary" type="submit">${adding?'Create zone':'Save work plan'}</button></div></form>`);
 if(!shared)wireDates(z.jobs);
 mapEditor(z,mode);
}
function applySetup(form){
 const mode=form.dataset.mode,editing=mode==='edit';
 if(role!=='Planner'||(editing&&assigned()))return;
 const val=id=>$('#'+id).value.trim(),fail=msg=>{$('#planError').textContent=msg;};
 const code=val('zoneCode').toUpperCase(),z=makeZone(code,val('zoneName'));
 if(!z.name)return fail('Enter a lane or section.');
 if(project.zones.some(o=>!(editing&&o===zone)&&o.code===code))return fail('Choose a unique zone ID.');
 if(!val('lat')||!val('lon')||!val('radius'))return fail('Set the site location and radius.');
 Object.assign(z,{strict:$('#strict').checked,lat:+val('lat'),lon:+val('lon'),radius:+val('radius')});
 if(editing&&zone.sampleLocation&&z.lat===zone.lat&&z.lon===zone.lon)z.sampleLocation=true;
 if(project.zones.some(o=>!(editing&&o===zone)&&o.strict&&distance(o,z)<o.radius+z.radius))return fail('Location circles overlap. Use distinct zones or a shared work plan.');
 if(shared)return sendTeam('plan',{mode,plan:{...z,jobs:[]}});
 for(const j of z.jobs){
  const i=j.i;
  j.minimum=+val('min'+i);j.vendor=val('vendor'+i);j.spec=val('spec'+i);Object.assign(j,readWindow(i));
  j.needs=Array.from(form.querySelectorAll('[data-needs="'+i+'"]:checked'),c=>+c.value);
  if(!j.vendor||!j.spec)return fail('Enter a contractor and contract check for '+j.name+'.');
 }
 const issue=timingError(z.jobs);if(issue)return fail(issue);
 if(new Set(z.jobs.map(j=>j.vendor.toLowerCase())).size<2)return fail('Use at least two independent contractors.');
 if(editing)project.zones[project.zones.indexOf(zone)]=z;else project.zones.push(z);
 selectZone(project,z);
 log('Work plan saved',z.code,z.name+' · '+z.jobs.map(j=>j.vendor+' / '+slot(j)).join(', '));
 sheet.close();update('Plan saved. Schedule the vendors to activate the work sequence.');
}
function distance(a,b){
 const rad=x=>x*Math.PI/180;
 const d=Math.sin(rad(a.lat-b.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(a.lon-b.lon)/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,d)));
}
function gpsOK(d){return !zone.strict||(d.geo?.ok&&Date.now()-Date.parse(d.geo.at)<300000);}
const stages=()=>['BEFORE','DURING','AFTER'];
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
  html+='<p>'+esc(!assigned()?'The Project Manager must schedule the packages.':[gateMessage(j),prerequisite(j)].filter(Boolean).join(' ')||'All prerequisites satisfied.')+'</p><div class="flex space">'+
   (assigned()?button('start','Request start','primary','Vendor',state!=='Ready'?'disabled':''):'')+'</div>';
 }else if(active(j)){
  if(state==='Rework')html+='<div class="note warn">Correction required · '+esc(j.correction)+'</div>';
  html+='<h3>Evidence · Revision '+(j.history.length+1)+'</h3><p>Record each stage before covering work. Use the in-app camera for a timestamp and geotag.</p>';
  if(!dailyMode()&&!project.cameraRequired)html+='<div class="flex space">'+button('pair',state==='Rework'?'Use corrected evidence':'Use illustrated evidence','','camera',d.busy?'disabled':'')+'</div>';
  if(shared&&zone.strict)html+='<div class="note blue">Use fresh photos in stage order. Photo fingerprints and GPS readings sync when connected. Save drafts before closing this tab. Offline photos require an extra inspection check. Changing an earlier stage clears the later ones.</div>';
  html+=photos(d,true,j);
  if(shared&&zone.strict)html+=draftControls(j);
  if(shared&&d.images.some(src=>src&&!src.startsWith('data:image/svg')))html+='<label><input type="checkbox" id="consent">Store compressed previews in this project for the inspector and users of my vendor link. Use only non-sensitive test images.</label><label><input type="checkbox" id="publicConsent">Allow public before and after photos if the inspector approves. Avoid faces, identifiers and private details.</label>';
  html+=zone.strict?'<div class="flex space">'+button('locate','Check device location','','pin')+'<span>'+esc(d.geo?.msg||'Required within five minutes of submission.')+'</span></div>':'<p class="small">Rehearsal · Zone enforcement is off. Camera photos still record GPS.</p>';
  if(d.busy&&d.msg)html+=EvidenceAI.meter(d.msg);
  html+='<div class="flex space">'+button('run',d.busy?'Analyzing…':d.error?'Retry analysis':'Run YOLOv8','primary','',d.busy||!d.images.every(Boolean)?'disabled':'')+
   button('submit','Submit evidence','','check',!d.results||d.busy||(shared&&waitingDelay(j))?'disabled':'')+
   '<span id="aiState" role="status" class="'+(d.error?'bad':'muted')+'">'+esc(d.busy?'':d.msg)+'</span></div>'+limits();
 }else{
  html+='<p>'+(state==='Verified'?'Inspector verified revision '+last.rev+'.':'Revision '+last.rev+' is awaiting inspection.')+'</p>';
 }
 return html+historyView(j)+'</section>';
}
const limits=()=>'<p class="small space">YOLOv8n · COCO · Local CPU. False detections are possible, especially on illustrations. Not detected does not mean absent. Object counts cannot certify depth, hidden work, compaction, materials, marking compliance or completion.</p>';
function photos(d,editable,job) {
  const pair=stages(d).map((side,i)=>{
    const boxes=d.results?.[i];
    const preview=d.images[i]?'<img alt="'+side+' preview" src="'+d.images[i]+'">':'Choose an image';
    return `<figure><strong>${side}</strong><div class="small muted">${d.images[i]?(d.images[i].startsWith('data:image/svg')?'Illustration':d.stamps?.[i]?.geo?.source==='camera'?'Camera frame':shared&&d.rev?'Shared preview':'Local image')+' · '+local(d.times[i]):'Awaiting image'}</div><div class="preview">${preview}</div>
      ${d.quality?.[i]?'<p class="small '+(d.quality[i].blank?'bad':'muted')+'">'+esc(d.quality[i].note)+'</p>':''}
      ${boxes?'<p class="small">'+(boxes.map(o=>o.label+' '+Math.round(o.score*100)+'%').join(' · ')||'No supported objects detected.')+'</p>':''}
      ${captureInfo(d,i)}${editable?captureTools(d,i,side):''}</figure>`;
  }).join('');
  return '<div class="pair triplet">'+pair+'</div>'+(d.results?'<div class="note blue"><b>Detected counts · '+stages(d).join(" → ")+'</b><br>'+Vision.summary(d.results)+'</div>':'')+(d.results?SiteReview.panel(d,reviewLabels):'')+(d.results||editable?captureNotes():'')+(d.results&&d.screen?EvidenceAI.card(d,job)+screenCard(d)+surfaceView(d)+sceneOptions(d,job):'');
}
function paintBoxes(d,root=$('#view')){attachOverlay(d,root);}
function historyView(j) {
  return j.history.map(r=>`<div class="row space"><div><b>Revision ${r.rev} · ${r.outcome}</b><p>${r.decision?('Inspector · '+local(r.decision)+' · '+escapeHTML(r.reason)):'Submitted '+local(r.at)}</p></div>${shared?reportButton(j,r):''}${button('revision','View evidence','text','',ref(r.rev-1))}</div>`).join('');
}
function useIllustrations() {
  const j=jobs[current];
  if(role!=='Vendor'||!active(j)||j.draft.busy) return;
  const d=j.draft=draft();
  d.illustrated=true;
  d.images=[0,.5,1].map(n=>roadScene(j.i%3+n,j.state==='Rework'));
  d.times=d.images.map(stamp);
  update();
}
async function selectImage(input) {
  const j=jobs[current], d=j.draft, side=Number(input.dataset.side), file=input.files[0];
  if(!file||role!=='Vendor'||!active(j)||d.busy) return;
  if(shared&&project.cameraRequired)return notice('Use the in-app camera for field evidence.',true);
  if(d.stamps?.some(t=>t?.geo?.source==='camera')){
   if(side!==0)return notice('Use the camera for all three stages, or upload a new Before file first.',true);
   Object.assign(d,draft(),{stamps:[],previews:[],geo:null});
  }
  if(shared&&zone.strict&&file.size>15000000)return notice('Choose a photo under 15 MB.',true);
  d.analysis=null;d.screen=null;d.quality=null;d.results=null;d.tools=null;d.msg='';d.error=false;d.images[side]=null;d.illustrated=false;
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
    if(window.localAssets && [localAssets.bus,localAssets.sport].includes(data)) throw Error('Choose a site image instead of a bundled example.');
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
  if(role==='Vendor'&&jobs[current]===j){update(error,!!error);if(!error&&d.images.every(Boolean))runAI()}else save();
}
async function runAI() {
  const j=jobs[current],d=j.draft;
  if(role!=='Vendor'||!active(j)||d.busy||!d.images.every(Boolean)) return;
  d.busy=true;d.error=false;d.results=null;d.tools=null;notice();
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
    d.illustrated=d.images.some(src=>src.startsWith('data:image/svg'));
    await progress('Matching the three stages…');
    d.analysis=await EvidenceAI.inspect(d.images,msg=>{d.msg=msg;if(visible())render()},d.illustrated);
    d.results=pair;
    d.screen=screenEvidence(d.quality,pair,d.illustrated);
    if(!d.illustrated){
     const history=project.zones.flatMap(z=>z.jobs.flatMap(job=>job.history.flatMap(r=>r.analysis?.prints||[])));
     d.prior=previousFeatures(d.analysis.prints||[],history);
     if(d.prior)d.screen.reuse=['Similar features found in previous submissions.'];
    }
    d.msg='Analysis complete · Inspector review required';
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
 if(role!=='Vendor'||!active(j)||d.busy||d.results?.length!==3)return;
 if(!gpsOK(d))return refuse('Evidence refused',j,'A fresh, accurate reading inside the zone is required. Check device location again.');
 if(d.quality?.some(x=>x.blank))return refuse('Evidence refused',j,'Replace blank or nearly uniform images, then rerun analysis.');
 if(shared&&d.stamps?.some(t=>t?.pending)){syncStages();return notice('Wait for photo receipts to sync. Check device location and submit again.',true);}
 if(shared)return sendTeam('submit',{i:current});
 const r={at:stamp(),rev:j.history.length+1,vendor:j.vendor,segment:j.site,activity:j.name,images:d.images,times:d.times,stamps:d.stamps,
  geo:d.geo,analysis:d.analysis,prior:d.prior,screen:d.screen,quality:d.quality,results:d.results,tools:d.tools,outcome:'In review',illustrated:d.images.some(src=>src.startsWith('data:image/svg'))};
 j.history.push(r);j.state='In review';review=j.i;j.draft=draft();
 log('Evidence submitted',j,'Revision '+r.rev+(r.illustrated?' · Includes illustration':' · Local images')+' · '+Vision.summary(r.results)+' · '+(r.geo?.msg||'Unverified location'));
 update('Revision '+r.rev+' submitted. Awaiting inspection.');
}
const metrics=[['Trench depth','mm',900],['Compaction','%',95],['Line width','mm',100]];
const measurement=j=>esc(j.metric||metrics[j.i][0])+' ≥ '+j.minimum+' '+esc(j.unit||metrics[j.i][1]);
function inspectorView(){
 const j=jobs[review],r=j.history.at(-1);
 let html=title('Inspector review','Confirm physical measurements independently of the AI.',tabs('review',review));
 html+=reports.filter(r=>!r.closed).map(r=>`<section class="panel"><h3>Investigate ${r.id} · ${esc(jobs[r.i].name)}</h3>
  ${r.public?civicReport(r):""}<p>${esc(r.reason)}</p>${r.repair?'<div class="note warn">Correction ordered · '+esc(r.finding)+'. Hold remains until a new revision passes inspection.</div>':
  `<label>Investigation finding<textarea id="finding${r.n}" required maxlength="600"></textarea></label>
  <div class="flex">${r.public&&jobs[r.i].state!=='Verified'?'':button('fix','Confirm defect & request correction','danger','',ref(r.n))}${button('resolve','Resolve without rework','','',ref(r.n))}</div>`}</section>`).join('');
 html+='<section class="panel">'+title(esc(j.vendor)+' · '+esc(j.name),scope()+' · '+slot(j)+(fieldMode()?'':' · Rehearsal'),badge(status(j),style(status(j))));
 html+=actuals(j);
 if(!r)return html+'<p>No submission yet. The contractor must start and submit evidence.</p></section>';
 html+='<b>Revision '+r.rev+' · Submitted '+local(r.at)+'</b><p>'+(r.illustrated?'Includes rehearsal illustrations':shared?'Shared previews':'Local photos')+' · '+esc(r.geo?.msg||'Location unverified')+'</p>'+photos(r,false,j)+limits();
 if(j.state==='In review'){
  html+='<h3 class="space">Inspector checklist</h3><p>'+esc(j.spec)+'</p>'+
   '<div class="note blue"><b>Contract minimum · '+measurement(j)+'</b><label>Recorded measurement ('+esc(j.unit||metrics[j.i][1])+')<input type="text" inputmode="decimal" autocomplete="off" id="measured" aria-describedby="readback" placeholder="Enter site record"></label><span class="small">Enter the site record. YOLOv8 cannot measure this.</span><span class="small" id="readback" role="status"></span></div>'+
   j.checks.map((check,i)=>'<label><input type="checkbox" id="check'+i+'">'+esc(check)+'</label>').join('')+
   (shared?'<label><input type="checkbox" id="safetyReview">I inspected site safety, checked each stage for reuse and reviewed all visual alerts.</label>':'')+
   (shared&&r.stamps?.some(t=>t.geo.offline)?'<label class="note warn"><input type="checkbox" id="offlineChecked"> I verified offline capture times against independent work records.</label>':'')+
   (shared&&(r.screen?.reuse?.length||r.screen?.similar?.length||project.controlled&&!r.illustrated)?'<label>Manual review · how did you verify the originals and work?<textarea id="reuseNote" minlength="8" maxlength="400" placeholder="Required for sign-off. Record the capture or field log you checked."></textarea></label>':'')+
   (shared&&r.sharePublic?'<label><input type="checkbox" id="releasePublic">Publish before and after on the public QR page. I checked both for sensitive details.</label>':'')+
   '<div class="eAssist"><div id="copilot" aria-live="polite"></div><details><summary>Ask about these findings</summary><label>Review topic<input id="questionAI" maxlength="120" placeholder="Image origin, duplicates, location…"></label><button type="button" data-advice>Check report</button><p role="status" id="answerAI"></p></details></div>'+
   '<label>Reason for rework<textarea maxlength="600" id="reason" placeholder="Required when returning work"></textarea></label><div class="flex">'+button('return','Return for rework','danger')+button('verify','Verify milestone','primary','check',shared&&!r.screen?.pass?'disabled':'')+'</div>';
 }else if(j.state==='Verified')html+='<div class="flex">'+button('cert','Print certificate','space','download',ref(j.i))+'</div>';
 return html+historyView(j)+'</section>';
}
function siteReading(raw){
 const text=raw.trim().replace(',','.');
 return /^(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(text)?Number(text):NaN;
}
document.addEventListener('input',e=>{
 if(e.target.id!=='measured')return;
 const j=jobs[review],v=siteReading(e.target.value),unit=j.unit||metrics[j.i][1];
 const valid=Number.isFinite(v)&&v<= (unit==='%'?100:1000000);
 $('#readback').textContent=valid?' Recorded '+v+' '+unit+' · '+(v>=j.minimum?'Meets':'Below')+' minimum of '+j.minimum+' '+unit:' Enter a valid measurement in '+unit+'.';
});
function decide(verify){
 const j=jobs[review],r=j.history.at(-1);
 if(role!=='Inspector'||j.state!=='In review'||!r)return;
 const reason=$('#reason').value.trim(),value=siteReading($('#measured').value);
 if(!verify&&!reason)return refuse('Return refused',j,'Enter the reason for rework.');
 if(verify&&!j.checks.every((_,i)=>$('#check'+i).checked))return refuse('Verification refused',j,'Confirm both inspector checks for revision '+r.rev+'.');
 if(verify&&(!Number.isFinite(value)||value>1000000||value<j.minimum||(j.unit||metrics[j.i][1])==='%'&&value>100))return refuse('Verification refused',j,'Check the recorded value against '+measurement(j)+'. Return noncompliant work for correction.');
 if(verify&&(shared||r.screen)&&!r.screen?.pass)return refuse('Verification refused',j,'Return the evidence for fresh photos. This submission did not pass screening.');
 if(shared&&verify&&!$('#safetyReview').checked)return refuse('Verification refused',j,'Confirm safety and evidence review.');
 if(verify&&$('#reuseNote')&&$('#reuseNote').value.trim().length<8)return refuse('Verification refused',j,'Record your independent evidence checks.');
 if(shared&&verify&&project.controlled&&!confirm('Sign revision '+r.rev+' of '+j.name+' at '+value+' '+j.unit+' and share the report with '+j.vendor+'?'))return;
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
 if(shared&&account.id==='controller')return ReviewQueue.panel();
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
function exportAudit(){
 const rows=[['Project','PIN','UTC timestamp','Actor','Decision','Segment and package','Reason'],...stageHistory(project,role).map(e=>[project.name,project.pin,e.at,e.actor,e.stage,e.scope,e.reason])];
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
 $('#projectActions').replaceChildren();
 $('#toolbar').innerHTML=`<div class="flex tabs">${projects.length>1?'<select aria-label="Project" id="projectSelect">'+projects.map((p,i)=>'<option value="'+i+'" '+(p===project?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>':''}
 ${project.zones.map((z,i)=>button('zone',esc(z.code+' · '+z.name),'','pin',ref(i)+' aria-pressed="'+(zone===z)+'"')).join('')}
 ${role==='Planner'?button('add','+ Zone','text'):''}</div>
 <div class="flex">${role==='Planner'?button('qr',shared&&!project.board&&project.zones.some(z=>z.jobs.some(j=>j.state!=='Unscheduled'))?'Publish site QR':'Site QR')+button('new','New project','primary','Planner'):''}</div>`;
 $('#accountNav').innerHTML=accountBar();
 if(!shared){
  const tools=$('#toolbar').lastElementChild;
  if(['Planner','Vendor','Inspector'].includes(role)){
   tools.insertAdjacentHTML('afterbegin','<button id="checkSitePhoto" type="button">'+icon('camera')+'<span>Photo verification</span></button>');
   $('#checkSitePhoto').onclick=()=>{openSheet('Photo verification',verificationPanel(true));photoControls26();};
  }
  if(role==='Planner')tools.insertAdjacentHTML('beforeend',button('reset','Reset demo','text','reset','id="reset"'));
 }
 const empty=shared&&role!=='Planner'&&(!jobs.length||role==='Vendor'&&current<0);
 const intro=shared&&role==='Vendor'?vendorSelector():'';
 $('#view').innerHTML=intro+(empty?'<section class="panel"><h2>No assignments in '+zone.code+'</h2><p>Choose another zone or wait for the Project Manager to assign work.</p></section>':({Planner:plannerView,Vendor:vendorView,Inspector:inspectorView,Citizen:citizenView,Finance:financeView})[role]());
 if(role==='Inspector'&&$('#copilot'))EvidenceAI.copilot();
 if(role==='Inspector'&&jobs[review])paintBoxes(jobs[review].history.at(-1));
 if(role==='Vendor'&&jobs[current])paintBoxes(jobs[current].draft);
 renderAudit();
 if(shared)sharedFrame();
 managerFrame();preferencesFrame();
}
function changeRole(next){
 if(!account||account.role!==next)return;
 role=next;
 if(role==='Inspector'){
  const q=jobs.find(j=>j.state==='In review');if(q)review=q.i;
 }
 update();
 if($('#topBar').getBoundingClientRect().bottom<0)window.scrollTo(0,0);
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
 switch(action){
  case 'new':newManagerProject();break;
  case 'add':case 'edit':showSetup(action);break;
  case 'zone':{const previous=role;selectZone(project,project.zones[i]);changeRole(previous);break;}
  case 'closeSheet':sheet.close();break;
  case 'reportPrint':printView();break;
  case 'cert':if(jobs[i].state==='Verified')printView(jobs[i]);break;
  case 'print':window.print();break;
  case 'qr':qrView();break;
  case 'revision':{
   const owner=jobs[role==='Vendor'?current:review],r=owner.history[i];
   openSheet('Revision '+r.rev+' · '+r.outcome,photos(r,false,owner)+'<p>'+esc(r.reason||'Awaiting review')+'</p>');paintBoxes(r,sheet);break;
  }
  case 'dates':showDates();break;
  case 'planSummary':planSummary();break;
  case 'locate':locate();break;
  case 'schedule':schedule();break;
  case 'conflict':conflict();break;
  case 'logout':showLogin();break;
  case 'review':review=i;update();break;
  case 'start':requestStart(jobs[current]);break;
  case 'pair':useIllustrations();break;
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
boot().then(()=>{initPreferences();portalBoot();teamBoot();});

