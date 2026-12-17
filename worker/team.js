import {planSequence} from './sequence.js';
// The browser sends commands. Shared state, role checks and revision numbers live here.
const roles=['admin','vendora','vendorb','vendorc','inspector','citizen','finance'];
const labels=['Project Manager','Vendor A','Vendor B','Vendor C','Inspector','Citizen','Finance'];
const work=['Utility trenching','Road resurfacing','Road markings'];
const checks=[['Trench measurements match the work plan','Utility inspection records reviewed'],['Surface level and finish inspected','Compaction test records reviewed'],['Line alignment checked on site','Marking width and spacing confirmed']];
const now=()=>new Date(Date.now()).toISOString();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const keyFor=async (key,role)=>role==='admin'?key:(await hash('ip-v1/'+role+'/'+key)).slice(0,32);
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
function check(condition,msg='Invalid project data.',status=400){
 if(!condition)throw Object.assign(new Error(msg),{status});
}
function str(s,n=80){check(typeof s==='string'&&s.trim()&&s.length<=n);return s.trim();}
function number(n,min,max){check(Number.isFinite(n)&&n>=min&&n<=max);return n;}
function parseDay(value){
 check(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&value>='0001-01-01'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,'Choose valid calendar dates.');
 return value;
}
function readWindow(j){
 const startDate=parseDay(j.startDate),endDate=parseDay(j.endDate),start=str(j.start,5),end=str(j.end,5);
 check([start,end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)),'Choose a valid start and end time.');
 check(startDate+'T'+start<endDate+'T'+end,'End must be after start.');
 return {startDate,endDate,start,end};
}
const begin=j=>j.startDate+'T'+j.start;
const finish=j=>j.endDate+'T'+j.end;
const istMinute=()=>new Date(Date.now()+19800000).toISOString().slice(0,16);
function phase(p,j,t){
 if(p.rehearsal)return 'Rehearsal';
 if(!j.startDate)return 'Dates needed';
 if(t<begin(j))return 'Upcoming';
 if(t>=finish(j))return 'Expired';
 if(p.daily&&(t.slice(11)<j.start||t.slice(11)>=j.end))return 'Off shift';
 return 'Open';
}
function validateRelease(p,jobs,t,only=null){
 if(p.rehearsal)return;
 for(const j of jobs){
  if(only&&!only.has(j.i))continue;
  if(!['Scheduled','Unscheduled'].includes(j.state))continue;
  check(phase(p,j,t)!=='Expired',j.name+' has already ended. Choose a current or future shift.');
 }
}
function dailyHours(p,z){
 if(p.daily)check(z.jobs.every(j=>!j.startDate||j.start<j.end),'Daily shifts must end after the start time on the same day.');
}
function validateWindows(jobs){
 for(const [i,j] of jobs.entries()){
  if(!j.startDate&&!['Scheduled','Unscheduled'].includes(j.state))continue; // Legacy work already under way
  readWindow(j);
  check(!jobs.slice(0,i).some(o=>o.startDate&&begin(j)<finish(o)&&begin(o)<finish(j)),'Vendor schedules overlap in this zone.');
  check(j.needs.every(n=>!jobs[n].endDate||finish(jobs[n])<=begin(j)),'Each prerequisite must finish before the next activity.');
 }
}
function windowLabel(j){
 if(!j.startDate)return j.start+' – '+j.end+' IST';
 const days=1+(Date.parse(j.endDate)-Date.parse(j.startDate))/86400000;
 return j.startDate+' '+j.start+' – '+j.endDate+' '+j.end+' IST · '+days+(days===1?' day':' days');
}
const coreRoles=['admin','inspector','citizen','finance'];
const legacyId=i=>'vendor'+'abc'[i];
const vendorKey=()=> 'vendor'+random().slice(0,16);
const units=['%','mm','cm','m','km','m²','m³','kg','t','MPa','units','points'];
const legacyMetric=i=>['Trench depth','Compaction','Line width'][i];
const keyList=p=>[...coreRoles,...p.vendors.map(v=>v.id)];
function normalize(p){
 if(p.vendors)return p;
 p.vendors=[];
 for(const zone of p.zones)for(const j of zone.jobs){
  for(const r of j.history)r.scene=j.i%3;
  j.vendorId=legacyId(j.i);j.uid=zone.code+'-'+j.i;
  j.metric=legacyMetric(j.i);j.unit=j.i===1?'%':'mm';
  if(!p.vendors.some(v=>v.id===j.vendorId))p.vendors.push({id:j.vendorId,name:j.vendor});
 }
 return p;
}
function scopeText(value){return value==null||value===''?'':str(value,80);}
function addVendor(p,name,scope){
 const clean=str(name,64);
 check(!p.vendors.some(v=>v.name.toLowerCase()===clean.toLowerCase()),'That vendor already exists. Choose it from the list.');
 const v={id:vendorKey(),name:clean,scope:scopeText(scope)};p.vendors.push(v);return v;
}
function activity(input,i,site,v){
 const needs=input.needs;
 check(Array.isArray(needs)&&needs.length<=i&&needs.every(n=>Number.isInteger(n)&&n>=0&&n<i),'Choose prerequisites from earlier assignments.');
 const name=str(input.name,80),metric=str(input.metric,48),unit=input.unit;
 check(units.includes(unit),'Select a measurement unit.');
 const spec=str(input.spec,150);
 return {uid:random(),i,name,short:name,checks:[metric+' confirmed on site','Contract check completed and records reviewed'],
   vendorId:v.id,vendor:v.name,site,...readWindow(input),metric,unit,minimum:number(input.minimum,0.01,unit==='%'?100:1000000),
   needs:[...new Set(needs)],auto:input.auto===true&&needs.length>0,spec,state:'Unscheduled',history:[],paid:false};
}
function reflow(p,z,only=null){
 const changes=[];
 let result;
 try{result=planSequence(z.jobs,{only,field:!p.rehearsal,clock:istMinute()});}
 catch(e){check(false,e.message);}
 for(const [i,n] of result.entries()){
  const j=z.jobs[i];
  if(j.startDate===n.startDate&&j.endDate===n.endDate)continue;
  const old=windowLabel(j);
  j.startDate=n.startDate;j.endDate=n.endDate;
  changes.push({job:j,reason:old+' → '+windowLabel(j)});
 }
 return changes;
}
function chain(jobs,root){
 const set=new Set([root]);
 for(const j of jobs)if(j.auto&&j.needs.some(n=>set.has(n)))set.add(j.i);
 return set;
}
// Create every vendor and its optional assignment in the same versioned write.
function addCrew(p,rows){
 const added=new Map();
 for(const row of rows){
  const v=addVendor(p,row.name,row.scope);
  const w=row.work;
  if(!w){
   p.events.push({at:now(),stage:'Vendor added',actor:labels[0],scope:p.pin,reason:v.name+' added to the project.'});
   continue;
  }
  const z=p.zones.find(o=>o.code===w.zone);
  check(z,'Choose a valid work zone.');
  check(Number.isInteger(w.days)&&w.days>0,'Enter a whole number of days, at least one.');
  const first=parseDay(w.startDate),last=Date.parse(first)+(w.days-1)*86400000;
  check(last<=Date.parse('9999-12-31'),'The end date is outside the supported calendar.');
  const input={name:w.name,needs:w.needs,auto:w.auto,startDate:first,endDate:new Date(last).toISOString().slice(0,10),
   start:w.start||'08:00',end:w.end||'17:00',spec:w.spec||'Confirm all assigned work is complete against the contract',
   metric:w.metric||'Completion',minimum:w.minimum??100,unit:w.unit||'%'};
  const j=activity(input,z.jobs.length,z.code,v);
  if(z.jobs.some(assigned))j.state='Scheduled';
  z.jobs.push(j);
  if(!added.has(z))added.set(z,new Set());
  added.get(z).add(j.i);
 }
 let count=0;
 for(const [z,only] of added){
  reflow(p,z,only);dailyHours(p,z);validateWindows(z.jobs);
  if(z.jobs.some(assigned))validateRelease(p,z.jobs,istMinute(),only);
  for(const i of only){
   count++;
   const j=z.jobs[i];
   p.events.push({stage:assigned(j)?'Allocated':'Assignment added',actor:labels[0],scope:z.code+' · '+j.vendor+' · '+j.name,at:now(),reason:windowLabel(j)+(j.auto?' · Automatic dates':'')});
  }
 }
 return count;
}
function zoneOf(raw,p){
 const code=str(raw.code,4);check(/^[A-Z0-9]+$/.test(code));
 const z={code,name:str(raw.name,32),lat:number(raw.lat,-85,85),lon:number(raw.lon,-180,180),radius:number(raw.radius,5,5000),strict:!!raw.strict,reports:[],jobs:[]};
 // The optional starter plan and older clients can include work at creation.
 if(p){
  check(Array.isArray(raw.jobs));
  for(const [i,input] of raw.jobs.entries()){
   const name=str(input.vendor,64);
   let v=p.vendors.find(v=>v.name.toLowerCase()===name.toLowerCase());
   if(!v){
    v={id:i<3&&!p.vendors.some(v=>v.id===legacyId(i))?legacyId(i):vendorKey(),name};p.vendors.push(v);
   }
   const j=activity({...input,name:input.name||work[i],metric:input.metric||legacyMetric(i)||'Completion',unit:input.unit||(i===1?'%':'mm')},i,code,v);
   if(work[i]===j.name){j.checks=checks[i];j.short=['trenching','resurfacing','markings'][i];}
   z.jobs.push(j);
  }
  reflow(p,z);validateWindows(z.jobs);
 }
 return z;
}
const projectFields=b=>{
 const name=str(b.name,64),road=str(b.road,48),pin=str(b.pin,6);
 check(/^[1-9]\d{5}$/.test(pin),'Enter a valid six-digit PIN.');
 return {name,road,pin};
};
function metres(a,b){
 const rad=x=>x*Math.PI/180;
 const h=Math.sin(rad(a.lat-b.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(a.lon-b.lon)/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
function separated(zones,zone,except){
 const other=zones.find(z=>z!==except&&(z.code===zone.code||metres(z,zone)<z.radius+zone.radius));
 check(!other,'Zone ID or map area conflicts with '+other?.code+'. Move the pin or change the radius.');
}
function safeObservation(o){
 const label=str(o.label,30);check(/^[a-z0-9 ]+$/i.test(label));
 return {label,score:number(o.score,0,1),x:number(o.x,0,100000),y:number(o.y,0,100000),r:number(o.r,0,100000),b:number(o.b,0,100000)};
}
function evidence(b,j,z,photos){
 const a=b.evidence;
 check(a&&a.results?.length===3&&a.images?.length===3&&a.times?.length===3&&a.quality?.length===3,'All three analyzed stages are required.');
 check([a.images,a.results,a.times,a.quality].every(Array.isArray));
 const images=a.images.map((src,k)=>{
  if(src==='illustration')return src;
  check(typeof src==='string'&&src.length<250000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(src),'Use smaller JPEG previews.');
  check(a.consent===true&&a.images.indexOf(src)===k,'Use distinct previews and allow sharing.');
  const id=random();photos.push({id,slot:j.i,content:src});return id;
 });
 const results=a.results.map(group=>{check(Array.isArray(group)&&group.length<=300);return group.map(safeObservation);});
 const quality=a.quality.map(q=>{check(!q.blank,'Replace blank images.');return {blank:false,note:str(q.note,60)};});
 const times=a.times.map(t=>new Date(t).toISOString());
 let geo=null;
 if(z.strict){
  const g=a.geo;
  check(Number.isFinite(g?.metres)&&Number.isFinite(g?.accuracy),'Check your device location first.');
  check(g?.ok&&g.metres>=0&&g.accuracy>=0&&g.metres+g.accuracy<=z.radius&&Math.abs(Date.now()-Date.parse(g.at))<300000,'Check your device location again.');
  geo={ok:true,msg:Math.round(g.metres)+' m from zone centre · ±'+Math.ceil(g.accuracy)+' m reported accuracy',at:new Date(g.at).toISOString()};
 }
 return {at:now(),rev:j.history.length+1,vendor:j.vendor,segment:z.code,activity:j.name,images,times,quality,results,geo,outcome:'In review',illustrated:images.includes('illustration')};
}
const assigned=j=>j.state!=='Unscheduled';
const occupies=j=>['Active','Rework','In review'].includes(j.state);
function apply(p,role,b,photos){
 const z=p.zones.find(o=>o.code===b.zone);check(z,'Choose an existing zone.');
 const jobs=z.jobs,j=Number.isInteger(b.i)?jobs[b.i]:null;
 const held=o=>z.reports.filter(r=>r.i===o.i&&!r.closed&&(!r.public||r.hold||r.repair));
 const pending=[];for(const o of jobs)pending[o.i]=o.needs.some(k=>jobs[k].state!=='Verified'||pending[k]);
 const needs=o=>pending[o.i];
 const actor=p.vendors.find(v=>v.id===role)?.name||labels[roles.indexOf(role)];
 function audit(stage,reason,target=j){
  p.events.push({stage,at:now(),actor,scope:z.code+(target?' · '+target.vendor+' · '+target.name:''),reason});
  return reason;
 }
 const allow=required=>check(role===required,'This invitation does not authorize that action.',403);
 const vendor=()=>{check(j);allow(j.vendorId);};
 switch(b.op){
 case 'vendorAdd':{
  allow('admin');
  const rows=b.vendors??[{name:b.name,scope:b.scope}];
  check(Array.isArray(rows)&&rows.length,'Enter at least one vendor.');
  const n=addCrew(p,rows);
  return (rows.length===1?'Vendor added.':rows.length+' vendors added.')+(n?' '+n+' assignment'+(n===1?'':'s')+' saved.':'');
 }
 case 'vendorRename':{
  allow('admin');const v=p.vendors.find(o=>o.id===b.vendorId),name=str(b.name,64);
  check(v,'Choose an existing vendor.');
  check(!p.vendors.some(o=>o!==v&&o.name.toLowerCase()===name.toLowerCase()),'This name belongs to another vendor.');
  const old=v.name;v.name=name;
  if(b.scope!==undefined)v.scope=scopeText(b.scope);
  for(const zone of p.zones)for(const job of zone.jobs)if(job.vendorId===v.id)job.vendor=name;
  return audit(old===name?'Vendor scope updated':'Vendor renamed',old===name?name:old+' → '+name,null);
 }
 case 'vendorRemove':{
  allow('admin');const v=p.vendors.find(o=>o.id===b.vendorId);
  check(v&&!p.zones.some(a=>a.jobs.some(o=>o.vendorId===v.id)),'Remove or reassign this vendor’s work first.');
  p.vendors=p.vendors.filter(o=>o!==v);return audit('Vendor removed',v.name+' removed. Previous link revoked.',null);
 }
 case 'assign':{
  allow('admin');
  const editing=b.i!==undefined;
  if(editing)check(j&&['Unscheduled','Scheduled'].includes(j.state),'Started work cannot be reassigned.');
  const input=b.work;
  const v=input.vendorId?p.vendors.find(v=>v.id===input.vendorId):addVendor(p,input.newVendor,input.name);
  check(v,'Select an existing vendor or enter a new one.');
  const n=activity(input,editing?j.i:jobs.length,z.code,v);
  const published=jobs.some(assigned);
  if(published)n.state='Scheduled';
  if(editing){
   check(!z.reports.some(r=>r.i===j.i&&!r.closed),'Resolve reports before changing the assignment.');
   n.uid=j.uid;
   if(n.name===j.name&&n.metric===j.metric&&n.unit===j.unit){n.checks=j.checks;n.short=j.short;}
   jobs[j.i]=n;
  }else jobs.push(n);
  const impacted=chain(jobs,n.i);
  for(const c of reflow(p,z,impacted))if(c.job!==n)audit('Dependent rescheduled',c.reason,c.job);
  validateWindows(jobs);dailyHours(p,z);
  if(published)validateRelease(p,jobs,istMinute(),impacted);
  const reason=editing&&published?str(b.reason,300):'';
  const previous=editing?j.vendor+' · '+j.name+' · '+windowLabel(j)+' → ':'';
  return audit(editing?'Assignment updated':published?'Allocated':'Assignment added',previous+n.vendor+' · '+n.name+' · '+windowLabel(n)+(reason?' · '+reason:''),n);
 }
 case 'unassign':{
  allow('admin');check(j&&['Scheduled','Unscheduled'].includes(j.state),'Started work cannot be removed.');
  check(!jobs.some(o=>o.needs.includes(j.i)),'Edit the tasks that depend on this work before removing it.');
  check(!z.reports.some(r=>r.i===j.i)&&(!z.qr||jobs.length>1),'Keep reported work and the last activity on a published board.');
  const reason=assigned(j)?str(b.reason,300):'Draft removed';
  jobs.splice(j.i,1);
  for(const [idx,o] of jobs.entries()){o.i=idx;o.needs=o.needs.map(n=>n>j.i?n-1:n);}
  for(const r of z.reports)if(r.i>j.i)r.i--;
  return audit('Assignment removed',reason,j);
 }
 case 'plan':{
  allow('admin');const n=zoneOf(b.plan);dailyHours(p,n);
  if(b.mode==='edit'){
   check(!jobs.some(assigned),'Schedule already active.');
   n.jobs=z.jobs;for(const job of n.jobs)job.site=n.code;
   separated(p.zones,n,z);p.zones[p.zones.indexOf(z)]=n;
  }else{
   check(b.mode==='add'&&p.zones.length<20,'This demo supports up to 20 zones.');
   separated(p.zones,n);p.zones.push(n);
  }
  return audit('Work plan saved',n.code+' · '+n.name+' · '+n.lat+', '+n.lon);
 }
 case 'dates':{
  allow('admin');
  check(Array.isArray(b.windows)&&b.windows.length===jobs.length);
  const original=jobs.map(o=>({label:windowLabel(o),auto:!!o.auto}));
  let changed=0;
  const revised=new Set();
  if(jobs.some(assigned)&&!p.rehearsal)check(typeof b.reason==='string'&&b.reason.trim(),'Enter the reason for changing the work schedule.');
  const explanation=jobs.some(assigned)&&!p.rehearsal?str(b.reason,300):'';
  for(const o of jobs){
   const w=b.windows[o.i];
   if(!['Scheduled','Unscheduled'].includes(o.state)){
    check(w===null,'Work already started. Only upcoming assignments can move.');continue;
   }
   Object.assign(o,readWindow(w));
   if(typeof w.auto==='boolean')o.auto=w.auto&&o.needs.length>0;
  }
  reflow(p,z);
  for(const o of jobs){
   const old=original[o.i];
   if(windowLabel(o)!==old.label||old.auto!==!!o.auto){
    revised.add(o.i);audit('Schedule updated',old.label+' → '+windowLabel(o)+(o.auto?' · Automatic dates':'')+(explanation?' · '+explanation:''),o);changed++;
   }
  }
  validateWindows(jobs);dailyHours(p,z);
  if(jobs.some(assigned))validateRelease(p,jobs,istMinute(),revised);
  check(jobs.some(o=>['Scheduled','Unscheduled'].includes(o.state)),'All work has started.');
  return (changed?'Vendor dates saved.':'Schedule unchanged.')+(jobs.some(assigned)?'':' Schedule the vendors to activate the work.');
 }
 case 'publish':
  allow('admin');check(p.zones.some(zone=>zone.jobs.some(assigned)),'Schedule work first.');
  publish(p,b.settings);
  return audit('Public board updated','Site QR settings saved.',null);
 case 'schedule':
  allow('admin');check(jobs.length,'Assign work before scheduling.');check(!jobs.some(assigned),'Zone already scheduled.');
  validateWindows(jobs);dailyHours(p,z);validateRelease(p,jobs,istMinute());
  for(const o of jobs){o.state='Scheduled';audit('Allocated',windowLabel(o)+' · '+z.name,o);}
  publish(p,b.settings);
  return jobs.length+' assignment'+(jobs.length===1?'':'s')+' scheduled on '+z.code+'.';
 case 'conflict':
  allow('admin');check(jobs.length>=2&&jobs.every(assigned));return audit('Allocation refused',jobs[0].vendor+' holds '+windowLabel(jobs[0])+' on '+z.code+'.',jobs[1]);
 case 'start':{
  vendor();check(j.state==='Scheduled','This package cannot be started now.');
  const gate=phase(p,j,istMinute());
  if(!['Open','Rehearsal'].includes(gate)){
   const reason={Upcoming:'The scheduled start is still ahead.',Expired:'The start window has closed. Ask the Project Manager to reschedule.', 'Off shift':'Outside daily working hours.', 'Dates needed':'Ask the Project Manager to set dates.'};
   return audit('Start refused',reason[gate]+' '+windowLabel(j));
  }
  if(needs(j)){
   const first=j.needs.map(n=>jobs[n]).find(o=>o.state!=='Verified'||needs(o));
   return audit('Start refused',j.vendor+' cannot start on '+z.code+' until the inspector clears '+first.vendor+'’s '+first.short+' and prerequisites.');
  }
  const other=jobs.find(occupies);
  if(other)return audit('Start refused',other.vendor+' holds '+z.code+' until inspection.');
  j.startedAt=now();j.state='Active';return audit('Started',j.vendor+' has exclusive access to '+z.code+'.');
 }
 case 'progress':{
  vendor();check(['Active','Rework'].includes(j.state),'Only an active crew can log field progress.');
  const note=str(b.note,400),percent=number(b.percent,0,100);
  check(Number.isInteger(percent),'Use a whole percentage.');
  const entry={note,percent,at:now(),delay:b.delay===true};
  j.updates??=[];j.updates.push(entry);
  return audit(entry.delay?'Delay reported':'Field update',percent+'% reported · '+note);
 }
 case 'submit':{
  vendor();check(['Active','Rework'].includes(j.state),'Start the activity first.');
  const r=evidence(b,j,z,photos);r.scene=j.i%3;r.sharePublic=b.evidence.sharePublic===true||r.images.every(i=>i==='illustration');
  if(p.daily&&!p.rehearsal)check(!r.illustrated,'Field projects need three site photos. Use a rehearsal project for illustrations.');
  r.late=phase(p,j,istMinute())==='Expired';
  j.history.push(r);j.state='In review';
  return audit(r.late?'Evidence submitted late':'Evidence submitted','Revision '+r.rev+' sent to the inspector with three analyzed stages.');
 }
 case 'verify':case 'return':{
  allow('inspector');check(j?.state==='In review','No pending inspection.');
  const r=j.history.at(-1),ok=b.op==='verify';check(r.rev===b.rev,'Revision changed. Review the latest submission.');
  if(ok){
   check(b.checks===true,'Confirm both checks.');
   number(b.value,j.minimum,j.unit==='%'?100:1000000);
   r.approvedPublic=!!r.sharePublic&&b.approvedPublic===true;
   r.value=b.value;r.reason=j.checks.join(' · ')+' · '+j.spec+' · '+b.value+' '+j.unit;
  }else r.reason=str(b.reason,600);
  j.state=ok?'Verified':'Rework';j.correction=ok?'':r.reason;
  r.decision=now();r.by=actor;r.outcome=ok?'Verified':'Returned for rework';
  if(ok&&!p.rehearsal){
   const affected=chain(jobs,j.i);
   // A late sign-off must still be recorded if a fixed downstream booking conflicts.
   const draft={jobs:jobs.map(o=>({...o}))};
   try{
    const moves=reflow(p,draft,affected);
    validateWindows(draft.jobs);
    for(const c of moves){
     const target=jobs[c.job.i];
     Object.assign(target,{startDate:c.job.startDate,endDate:c.job.endDate});
     audit('Dependent rescheduled',c.reason+' · Inspector sign-off',target);
    }
   }catch(error){
    if(error.status!==400)throw error;
    audit('Schedule review needed','A fixed booking prevents automatic handover. Review the remaining work.');
   }
  }
  if(ok)for(const report of held(j).filter(x=>x.repair)){report.closed=now();audit('Report resolved',report.id+' · Reinspection passed.');}
  return audit(r.outcome,j.vendor+' revision '+r.rev+' · '+r.reason);
 }
 case 'report':{
  allow('citizen');check(j?.state==='Verified'&&!j.paid,'This milestone is not available for reporting.');
  const n=z.reports.length;check(n<100,'Report limit reached for this demo.');
  const id=z.code+'-'+(101+n);
  z.reports.push({id,n,i:j.i,reason:str(b.reason,600),at:now(),rev:j.history.length});
  return audit('Discrepancy opened',id+' · Settlement on hold pending investigation.');
 }
 case 'triage':{
  allow('inspector');const r=z.reports[b.n];check(Number.isInteger(b.n)&&r?.public&&!r.closed&&!r.repair&&!r.hold);
  r.hold=now();return audit('Investigation opened',r.id+' · '+(jobs[r.i].paid?'Warranty review':'Settlement on hold'),jobs[r.i]);
 }
 case 'fix':case 'resolve':{
  allow('inspector');const r=z.reports[b.n];check(Number.isInteger(b.n)&&r&&!r.closed&&!r.repair,'This report is no longer open.');
  const o=jobs[r.i];r.finding=str(b.finding,600);
  if(b.op==='fix'){
   check(!r.public||o.state==='Verified','Request a correction after sign-off. For pending work use the inspection checklist to return evidence.');
   check(o.state!=='In review'&&!jobs.some(a=>a!==o&&occupies(a)),'Another review or active crew occupies this zone. The hold remains.');
   r.repair=true;r.ordered=now();o.state='Rework';o.correction=[o.correction,r.finding].filter(Boolean).join(' · ');
   return audit('Correction ordered',r.id+' · '+r.finding,o);
  }
  r.closed=now();return audit('Report resolved',r.id+' · '+r.finding,o);
 }
 case 'settle':
  allow('finance');check(j);
  if(j.paid||held(j).length||j.state!=='Verified'||needs(j))return audit('Settlement refused',j.paid?'Duplicate blocked.':held(j).length?'On hold until investigation is resolved.':'Verification required.');
  j.paid=now();return audit('Simulated settlement recorded',j.vendor+' · Revision '+j.history.length+' · No funds moved.');
 default:throw Object.assign(new Error('Unknown operation.'),{status:400});
 }
}


async function tokens(p,secret){
 const id=p.id;
 return Object.fromEntries(await Promise.all(keyList(p).map(async r=>[r,id+'.'+r+'.'+await keyFor(secret,r)])));
}
async function response(p,version,role,message='',secret=null){
 p.clock=istMinute();
 if(role==='citizen')p.vendors=[];
 if(role.startsWith('vendor'))p.vendors=p.vendors.filter(v=>v.id===role);
 if(role!=='admin'&&!role.startsWith('vendor'))for(const v of p.vendors)delete v.scope;
 if(role==='citizen'||role.startsWith('vendor'))p.events=[];
 for(const z of p.zones){
  for(const r of z.reports)if(r.public){
   delete r.digest;delete r.nonce;delete r.ticket;
   if(role!=='inspector'){delete r.photo;delete r.location;}
   if(role==='finance')delete r.reason;
  }
  if(role==='citizen')z.reports=z.reports.filter(r=>!r.public).map(({id,i,closed,repair,reason})=>({id,i,closed,repair,reason}));
  if(role.startsWith('vendor'))z.reports=[];
  for(const j of z.jobs){
   const own=role===j.vendorId;
   j.phase=phase(p,j,p.clock);
   if(!own&&!['admin','inspector'].includes(role))delete j.updates;
   if(role==='citizen'){
    j.reportable=j.state==='Verified'&&!j.paid;
    j.vendor='Work '+(j.i+1);delete j.vendorId;delete j.spec;delete j.minimum;
   }
   if(role==='citizen'||role.startsWith('vendor'))delete j.paid;
   if(!own&&role!=='inspector'){
    if(role==='citizen'||role.startsWith('vendor')){j.history=[];delete j.correction;}
    else for(const r of j.history){delete r.images;delete r.quality;delete r.times;}
   }
  }
 }
 return json({project:p,version,role,message,links:role==='admin'&&secret?await tokens(p,secret):undefined});
}
export async function teamApi(request,db){
 try{
  check(request.method==='POST'&&request.headers.get('content-type')?.startsWith('application/json'),'Use JSON POST.',405);
  check(+request.headers.get('content-length')<1024000,'Upload is too large.',413);
  const b=await request.json();
  if(typeof b.op==='string'&&b.op.startsWith('public'))return await communityApi(db,b);
  if(b.op==='create'){
   check(Array.isArray(b.zones)&&b.zones.length>=1&&b.zones.length<=2);
   const id=random(),secret=random(),p={id,...projectFields(b),rehearsal:b.rehearsal===true,daily:b.rehearsal!==true,vendors:[],zones:[],events:[]};
   for(const input of b.zones){const z=zoneOf(input,p);dailyHours(p,z);separated(p.zones,z);p.zones.push(z);}
   p.events.push({at:now(),stage:'Project created',scope:p.pin,actor:labels[0],reason:p.road+' · '+p.zones.length+' work zones · '+(p.rehearsal?'Rehearsal':'Field schedule · IST')});
   if(b.vendors!==undefined){
    check(Array.isArray(b.vendors));addCrew(p,b.vendors);
   }
   check(new TextEncoder().encode(JSON.stringify(p)).length<1700000,'Demo project capacity reached.');
   const keys=await tokens(p,secret),access={};
   for(const r of keyList(p))access[r]=await hash(keys[r]);
   await db.prepare('INSERT INTO ip_team (id,version,access,data,updated_at) VALUES (?,1,?,?,?)').bind(id,JSON.stringify(access),JSON.stringify(p),now()).run();
   return response(p,1,'admin','Save your Project Manager link before signing out.',secret);
  }
  const key=request.headers.get('x-infra-key')||'', [id,role,secret]=key.split('.');
  const denied='Invalid project invitation. Ask the Project Manager for your role link.';
  check(/^[a-f0-9]{32}\.(?:[a-z]{5,12}|vendor[a-f0-9]{16})\.[a-f0-9]{32}$/.test(key)&&(roles.includes(role)||/^vendor[a-f0-9]{16}$/.test(role)),denied,401);
  const match=await db.prepare('SELECT access,version FROM ip_team WHERE id=?').bind(id).first();
  check(match&&JSON.parse(match.access)[role]===await hash(key),denied,401);
  if(b.op==='photo'){
   check(role==='inspector'||role.startsWith('vendor'),'Restricted evidence.',403);
   const photo=await db.prepare('SELECT slot,content FROM ip_photo WHERE id=? AND team=?').bind(str(b.image,32),id).first();
   check(photo,'Restricted evidence.',403);
   if(role!=='inspector'){
    const row=await db.prepare('SELECT data,version FROM ip_team WHERE id=?').bind(id).first();
    const owns=normalize(JSON.parse(row.data)).zones.some(z=>z.jobs.some(j=>j.vendorId===role&&j.history.some(r=>r.images.includes(b.image))));
    check(owns,'Restricted evidence.',403);
   }
   return json({content:photo.content});
  }
  if(b.op==='read'&&match.version===b.version&&b.clock===istMinute())return json({unchanged:true});
  const row=await db.prepare('SELECT data,version FROM ip_team WHERE id=?').bind(id).first(),p=normalize(JSON.parse(row.data));
  if(role.startsWith('vendor'))check(p.vendors.some(v=>v.id===role),denied,401);
  if(b.op==='read'&&row.version===b.version){
   const clock=istMinute();
   return json({unchanged:true,version:row.version,clock,phases:p.zones.map(z=>z.jobs.map(j=>phase(p,j,clock)))});
  }
  if(b.op==='read')return response(p,row.version,role,'',secret);
  const conflict='Someone else updated this project. Review the latest changes and try again.';
  check(match.version===row.version&&row.version===b.version,conflict,409);
  const photos=[],message=apply(p,role,b,photos),data=JSON.stringify(p);
  check(new TextEncoder().encode(data).length<1800000,'Demo project capacity reached. Export the audit log.');
  const rosterChange=role==='admin'&&['vendorAdd','vendorRemove','assign'].includes(b.op);
  const access=JSON.parse(match.access);
  if(rosterChange){
   const keys=await tokens(p,secret);
   for(const id of Object.keys(access))if(!keys[id])delete access[id];
   for(const [id,k] of Object.entries(keys))if(!access[id])access[id]=await hash(k);
  }
  const writes=[db.prepare('UPDATE ip_team SET data=?,access=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(data,JSON.stringify(access),now(),id,row.version)];
  for(const f of photos)writes.push(db.prepare('INSERT INTO ip_photo (id,team,slot,content) SELECT ?,?,?,? WHERE changes()=1').bind(f.id,id,f.slot,f.content));
  const [changed]=await db.batch(writes);
  check(changed.meta.changes===1,conflict,409);
  return response(p,row.version+1,role,message,rosterChange?secret:null);
 }catch(e){
  if(e.status)return json({error:e.message},e.status);
  if(e instanceof TypeError||e instanceof SyntaxError||e instanceof RangeError)return json({error:'Invalid request. Check the project fields and try again.'},400);
  console.error('Team storage failure',e.name);
  return json({error:'Project storage unavailable. Please retry.'},503);
 }
}


// A permanent public address is independent of every role credential.
function publish(p,s=p.board||{}){
 const days=number(s.days??365,0,3650);check(Number.isInteger(days));
 p.board={key:p.board?.key||random(),since:p.board?.since||now(),days,
  department:s.department?str(s.department,70):'',budget:s.budget==null?null:number(s.budget,0,1e12),
  contractors:s.contractors===true,payment:s.payment===true};
 for(const zone of p.zones)if(zone.jobs.some(assigned))zone.qr??=random().slice(0,16);
}
const DAY=86400000;
function lifecycle(list,days){
 const all=list.flatMap(z=>z.jobs.filter(assigned));
 const done=all.filter(j=>j.state==='Verified');
 const progress=Math.round(done.length*100/all.length);
 if(done.length!==all.length)return {progress,status:all.some(j=>j.state!=='Scheduled')?'In progress':'Scheduled'};
 const end=Math.max(...done.map(j=>Date.parse(j.history.at(-1).decision)));
 const until=end+days*DAY;
 return {progress,status:Date.now()>=until?'Archived':Date.now()-end<DAY?'Completed':'Warranty',until:new Date(until).toISOString()};
}
const released=j=>j.state==='Verified'&&j.history.at(-1)?.approvedPublic===true&&j.history.at(-1)?.sharePublic===true;
function projection(p,zones,updated){
 const {department,budget,contractors,payment,days}=p.board;
 return {title:p.name,road:p.road,pin:p.pin,department,budget,days,updated,rehearsal:p.rehearsal,
  ...lifecycle(zones,days),zones:zones.map(z=>({
   code:z.code,name:z.name,lat:z.lat,lon:z.lon,radius:z.radius,qr:z.qr,...lifecycle([z],days),
   jobs:z.jobs.filter(assigned).map(j=>{
    const u=j.updates?.at(-1),latest=j.history.at(-1),passed=j.state==='Verified';
    const held=z.reports.some(r=>!r.closed&&r.i===j.i&&(!r.public||r.hold||r.repair));
    return {uid:j.uid,name:j.name,rev:j.history.length,state:j.state,shift:windowLabel(j),daily:!!p.daily,
     percent:passed?100:u?.percent,approved:passed?latest.decision:null,photos:released(j),held:!!held&&!j.paid,
     vendor:contractors?j.vendor:undefined,pay:payment?(j.paid?'Recorded':held?'Held':'Pending'):undefined,
     delay:passed?'':u?.delay?'Crew delay':phase(p,j,istMinute())==='Expired'?'Past scheduled end':
       j.needs.some(k=>z.jobs[k].state!=='Verified')?'Waiting for sign-off':''};
   })
  }))};
}
async function communityApi(db,b){
 const id=str(b.id,32),row=await db.prepare('SELECT data,version,access,updated_at FROM ip_team WHERE id=?').bind(id).first();
 const p=row&&normalize(JSON.parse(row.data)),board=p?.board;
 check(board&&board.key===b.key,'Public board unavailable.',404);
 const zones=p.zones.filter(z=>z.qr);
 if(b.op==='publicView')return json(projection(p,zones,row.updated_at));
 if(b.op==='publicTrack'){
  const ticket=await hash(str(b.ticket,32));
  for(const zone of zones){
   const r=zone.reports.find(r=>r.public&&r.ticket===ticket);
   if(r)return json({id:r.id,zone:zone.name,name:zone.jobs[r.i].name,at:r.at,hold:r.hold,ordered:r.ordered,closed:r.closed,escalated:!r.closed&&Date.now()-Date.parse(r.at)>=2*DAY});
  }
  check(false,'Tracking code not found on this project.',404);
 }
 const z=zones.find(z=>z.qr===b.area),j=z?.jobs.find(o=>o.uid===b.uid&&assigned(o));
 check(j,'Select a published activity.',404);
 check(j.history.length===b.rev,'A new revision is available. Refresh the activity.',409);
 if(b.op==='publicPhotos'){
  check(released(j),'Photos are private.',403);
  const r=j.history.at(-1);
  const images=await Promise.all([0,2].map(async i=>{
   if(r.images[i]==='illustration')return 'illustration';
   const photo=await db.prepare('SELECT content FROM ip_photo WHERE id=? AND team=?').bind(r.images[i],id).first();
   check(photo,'Photo unavailable.',404);return photo.content;
  }));
  return json({images,scene:r.scene??j.i%3,rev:r.rev});
 }
 check(lifecycle([z],board.days).status!=='Archived','Archived zone. Reporting is closed.',403);
 const sign=(nonce,expires,code)=>hash(JSON.stringify([JSON.parse(row.access).admin,id,z.qr,j.uid,b.rev,nonce,expires,code]));
 if(b.op==='publicCode'){
  const nonce=random(),expires=Date.now()+300000,code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
  return json({nonce,expires,code,signature:await sign(nonce,expires,code)});
 }
 check(b.op==='publicReport');
 const {nonce,expires,code,signature}=b;
 check(Number.isFinite(expires)&&expires>Date.now()&&signature===await sign(nonce,expires,code),'Invalid or expired demo code.',403);
 check(!z.reports.some(r=>r.nonce===nonce),'Demo code already used.',409);
 check(z.reports.filter(r=>r.public).length<100,'Demo report limit reached.',429);
 const category=str(b.category,30),reason=str(b.reason,600);
 check(['Safety','Quality','Delay','Damage','Other'].includes(category)&&reason.length>=6,'Add a short description of the issue.');
 check(b.photo==null||typeof b.photo==='string');
 const digest=b.photo?await hash(str(b.photo,249999)):null;
 const clean=t=>t.toLowerCase().replace(/\s+/g,' ');
 check(!z.reports.some(r=>r.public&&!r.closed&&r.i===j.i&&(clean(r.reason)===clean(reason)||digest&&digest===r.digest)),'An open report already has that description or photo.',409);
 const n=z.reports.length,ticket=random(),r={public:true,id:z.code+'-'+(101+n),n,i:j.i,rev:b.rev,at:now(),ticket:await hash(ticket),category,reason,nonce,digest};
 if(digest){
  check(b.consent===true&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(b.photo),'Use a JPEG preview and consent to sharing with the inspector.');
  r.photo=random();
 }
 if(b.geo){
  const a=number(b.geo.accuracy,0,1e6),d=metres(z,{lat:number(b.geo.lat,-90,90),lon:number(b.geo.lon,-180,180)});
  r.location={distance:Math.round(d),accuracy:Math.ceil(a),near:d+a<=z.radius};
 }
 z.reports.push(r);
 p.events.push({stage:'Citizen report',at:r.at,actor:'Public QR',scope:z.code+' · '+j.name,reason:r.id+' · '+category+' · Awaiting inspector review'});
 const data=JSON.stringify(p);
 check(new TextEncoder().encode(data).length<1700000,'Project capacity reached.',413);
 const queries=[db.prepare('UPDATE ip_team SET data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(data,now(),id,row.version)];
 if(r.photo)queries.push(db.prepare('INSERT INTO ip_photo (id,team,slot,content) SELECT ?,?,?,? WHERE changes()=1').bind(r.photo,id,-1,b.photo));
 const [write]=await db.batch(queries);
 check(write.meta.changes===1,'Project changed. Please submit again.',409);
 return json({id:r.id,ticket});
}
