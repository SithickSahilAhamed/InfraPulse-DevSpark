import {observations,previousFeatures,workReview} from './review.js';
import {deviceFor,checkDevice,destination,testTransfer} from './assurance.js';
import {reservations,lockGuard} from './reservations.js';
import {planAccounts,hasMembership,vendorApi} from './accounts.js';
import {screenEvidence,briefData} from './metrics.js';
import {planSequence} from './sequence.js';
// The browser sends commands. Shared state, role checks and revision numbers live here.
const roles=['admin','vendora','vendorb','vendorc','inspector','citizen','finance','controller'];
const labels=['Project Manager','Vendor A','Vendor B','Vendor C','Inspector','Citizen','Finance','Administrator'];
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
const keyList=p=>[...coreRoles,...(p.controlled?['controller']:[]),...p.vendors.filter(v=>!v.username).map(v=>v.id)];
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
 return {uid:random(),i,name,amount:rupees(input.amount),short:name,checks:[metric+' confirmed on site','Contract check completed and records reviewed'],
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
  const input={name:w.name,amount:w.amount,needs:w.needs,auto:w.auto,startDate:first,endDate:new Date(last).toISOString().slice(0,10),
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
 const z={code,name:str(raw.name,32),lat:number(raw.lat,-85,85),lon:number(raw.lon,-180,180),radius:number(raw.radius,5,5000),strict:(p&&!p.rehearsal)||!!raw.strict,reports:[],jobs:[]};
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
 check(o&&typeof o==='object'&&!Array.isArray(o));
 const label=str(o.label,30);check(/^[a-z0-9 ]+$/i.test(label));
 return {label,...(label==='person'&&o.bright===true?{bright:true}:{}),score:number(o.score,0,1),x:number(o.x,0,100000),y:number(o.y,0,100000),r:number(o.r,0,100000),b:number(o.b,0,100000)};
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
 let tools;
 if(a.tools!=null){
  check(Array.isArray(a.tools)&&a.tools.length===3&&!images.includes('illustration'),'Use a complete scan of three site photos.');
  const supported=new Set(['shovel','pickaxe','hammer','power drill','jackhammer','wheelbarrow','excavator','road roller','concrete mixer','traffic cone','barricade','hard hat','safety vest']);
  tools=a.tools.map(group=>{
   check(Array.isArray(group)&&group.length<=24);
   return group.map(o=>{
    const item=safeObservation(o);
    check(supported.has(item.label)&&item.r>item.x&&item.b>item.y&&item.score>=.12);
    return item;
   });
  });
 }
 const quality=a.quality.map(photoMetrics);
 const geo=z.strict?locationCheck(z,a.geo):null;
 const times=b.receipts.stamps.length?b.receipts.stamps.map(t=>t.geo.captured||t.at):a.times.map(t=>new Date(t).toISOString());
 const screen=screenEvidence(quality,results,images.includes('illustration'));
 return {at:now(),rev:j.history.length+1,vendor:j.vendor,segment:z.code,activity:j.name,images,times,quality,analysis:observations(a.analysis,3),results,tools,geo,...b.receipts,screen,outcome:'In review',illustrated:images.includes('illustration')};
}
const assigned=j=>j.state!=='Unscheduled';
const occupies=j=>['Active','Rework','In review'].includes(j.state);
// The verified revision, work order and final bill must still agree at release.
function resetReview(j){
 delete j.bill;
 j.approval={phase:'Vendor review',rev:j.history.length,amount:j.amount,history:j.approval?.history||[]};
}
function financialCheck(p,z,j){
 const a=j.approval;
 check(settlementGate(z,j)==='Eligible'&&!j.paid,'Clear all holds and check the work order.');
 check(j.bill&&a.invoice&&j.bill.id===a.bill&&j.bill.amount===a.amount&&a.amount===j.amount&&j.bill.rev===a.rev&&a.rev===j.history.length,'Review the current revision and invoice.');
 const total=p.zones.flatMap(s=>s.jobs).reduce((sum,o)=>sum+(o.receipt?.amount||0),0);
 check(p.board?.budget==null||total+j.amount<=p.board.budget,'This invoice exceeds the remaining project budget.');
 check(costState(p).available>=j.bill.net+j.bill.retention,'Insufficient simulated escrow. Record a deposit first.');
}
function approvalStep(p,z,j,role,b,audit){
 const a=j?.approval;
 check(p.controlled&&a&&j.state==='Verified'&&a.rev===j.history.length&&b.rev===a.rev,'Review the latest signed inspection.');
 const rules={
  accept:[j.vendorId,'Vendor review','Manager review'],
  clarify:[j.vendorId,'Vendor review','Clarification'],
  dispute:[j.vendorId,'Vendor review','Disputed'],
  resolve:['admin','Disputed','Vendor review'],
  answer:['admin','Clarification','Vendor review'],
  endorse:['admin','Manager review','Vendor invoice'],
  returnReport:['admin','Manager review','Vendor review'],
  invoice:[j.vendorId,'Vendor invoice','Finance billing'],
  confirmNet:[j.vendorId,'Net confirmation','Finance review'],
  challengeNet:[j.vendorId,'Net confirmation','Disputed'],
  recommend:['finance','Finance review','Admin review'],
  decline:['finance','Finance review','Vendor invoice'],
  authorize:['controller','Admin review','Authorized'],
  reject:['controller','Admin review','Finance review'],
  reconcile:['finance','Recorded','Reconciled']
 };
 const rule=Object.hasOwn(rules,b.action)?rules[b.action]:null;
 check(rule&&role===rule[0],'Only the assigned reviewer can perform this action.',403);
 check(a.phase===rule[1]&&a.amount===j.amount,'Review the current approval step.');
 const note=str(b.note,400);
 check(!j.paid||b.action==='reconcile','Payment already recorded.');
 if(b.action==='reconcile')check(j.receipt&&j.receipt.ref===b.ref,'Check the receipt reference.');
 if(['accept','endorse','invoice'].includes(b.action))check(j.amount>0,'Ask the manager to set the contract amount.');
 if(b.action==='invoice'){
  const id=str(b.invoice,48).toUpperCase();
  check(/^[A-Z0-9][A-Z0-9/-]{1,47}$/.test(id)&&b.amount===j.amount,'Use a valid invoice number and the exact work order value.');
  check(!p.zones.some(s=>s.jobs.some(o=>o!==j&&o.approval?.history.some(h=>h.invoice===id))),'Duplicate project invoice number.');
  a.invoice=id;
 }
 if(['recommend','authorize'].includes(b.action))financialCheck(p,z,j);
 if(['challengeNet','decline'].includes(b.action)){delete j.bill;delete a.bill;delete a.invoice;}
 a.phase=rule[2];
 a.history.push({at:now(),role,action:b.action,note,phase:a.phase,rev:a.rev,invoice:a.invoice,amount:a.amount,bill:a.bill});
 const detail=b.action+' · '+note;
 notifyTeam(p,[j.vendorId,'finance','admin','controller'],z,j,a.phase,detail);
 return audit(a.phase,detail);
}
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
 case 'transfer':return handleTransfer(p,z,j,role,b,audit);
 case 'fund':{
  allow('finance');const amount=rupees(b.amount);check(amount);
  const current=costState(p);
  check(current.deposited+amount<=1e12,'Simulation balance limit reached.');
  p.funds??=[];p.funds.push({amount,at:now(),reason:str(b.reason,200)});
  return audit('Simulated deposit','₹'+amount+' · '+p.funds.at(-1).reason,null);
 }
 case 'enableReviews':{
  allow('admin');check(!p.controlled,'Approvals already enabled.');
  p.controlled=true;
  for(const site of p.zones)for(const job of site.jobs)if(!job.paid&&job.state==='Verified')resetReview(job);
  return audit('Approvals enabled','All unpaid milestones require independent approval.',null);
 }
 case 'approval':return approvalStep(p,z,j,role,b,audit);
 case 'bill':{
  if(p.controlled)check(j?.approval?.phase==='Finance billing','Complete the vendor and manager reviews first.');
  allow('finance');check(j&&!j.paid&&settlementGate(z,j)==='Eligible','Verification and all clearances are required before billing.');
  const penalty=number(b.penalty,0,j.amount-1),retention=number(b.retention,0,j.amount-penalty-1);
  check(Number.isSafeInteger(penalty)&&Number.isSafeInteger(retention),'Use whole rupees.');
  check(j.amount===b.amount,'Review the updated amount.',409);
  j.bill={id:'INV-'+random().slice(0,10).toUpperCase(),at:now(),amount:j.amount,penalty,retention,net:j.amount-penalty-retention,reason:str(b.reason,240),rev:j.history.length};
  if(p.controlled){
   const a=j.approval;
   a.bill=j.bill.id;a.phase='Net confirmation';
   a.history.push({...j.bill,role,phase:a.phase,action:'bill',note:j.bill.reason+' · Net ₹'+j.bill.net+' · Retention ₹'+retention+' · Penalty ₹'+penalty});
  }
  notifyTeam(p,['admin',j.vendorId],z,j,'Invoice prepared',j.bill.id+' · Check deductions and retention.');
  return audit('Invoice prepared',j.bill.id+' · Penalty ₹'+penalty+' · Retention ₹'+retention+' · '+j.bill.reason);
 }
 case 'retention':{
  allow('finance');const r=j?.receipt;
  check(r?.retention&&!r.released&&j.state==='Verified'&&!openDispute(z,j)&&!held(j).length,'Resolve all holds before releasing retained funds.');
  r.releaseNote=str(b.reason,240);r.released=now();
  notifyTeam(p,['admin',j.vendorId],z,j,'Retention released',r.ref+' · Simulation');
  return audit('Simulated retention released',r.ref+' · ₹'+r.retention+' · '+r.releaseNote);
 }
 case 'seen':{
  check(role!=='citizen','No team inbox.',403);
  const feed=inbox(p,role);
  p.seenDays??={};p.seenDays[role]=feed.filter(x=>x.reminder).map(x=>x.id);
  for(const item of p.notices?.[role]||[])item.read=true;
  return 'Notifications marked as read.';
 }
 case 'accept':case 'decline':{
  vendor();check(j.state==='Scheduled'&&!j.response,'This assignment is no longer awaiting a response.');
  const status=b.op==='accept'?'Accepted':'Declined';
  const reason=b.op==='decline'?str(b.reason,400):'';
  j.response={status,reason,at:now()};
  notifyTeam(p,['admin'],z,j,'Assignment '+status.toLowerCase(),j.vendor+' · '+(reason||windowLabel(j)));
  return audit('Assignment '+status.toLowerCase(),j.vendor+' · '+windowLabel(j));
 }
 case 'extension':{
  vendor();check(!pendingExtension(j),'An extension is already awaiting review.');
  const plan=extensionPlan(p,z,j,b.days);
  const photo=saveFieldPhoto(p,b,photos);
  check(photo,'Add a photo to support the extension.');
  const req={geo:z.strict?locationCheck(z,b.geo):null,id:random(),at:now(),status:'Pending',days:b.days,reason:str(b.reason,500),photo,original:j.endDate,target:plan.target};
  j.extensions??=[];j.extensions.push(req);
  notifyTeam(p,['admin'],z,j,'Extension requested',j.vendor+' · +'+req.days+' days · Review the schedule impact.');
  return audit('Extension requested','Finish requested for '+req.target+' · Pending manager review.');
 }
 case 'approveDelay':case 'rejectDelay':case 'withdrawDelay':{
  if(b.op==='withdrawDelay')vendor();else allow('admin');
  const req=j&&pendingExtension(j);check(req&&req.id===b.requestId,'This request is no longer open.');
  req.decision=now();
  req.finding=b.op==='rejectDelay'?str(b.finding,500):b.finding?.trim()?str(b.finding,500):'';
  if(b.op==='approveDelay'){
   const plan=extensionPlan(p,z,j,req.days);check(!plan.conflict,plan.conflict);
   check(JSON.stringify(plan)===JSON.stringify(b.preview),'Schedule changed. Reopen the impact preview.',409);
   for(const move of plan.moves){
    const target=jobs[move.i];
    target.startDate=move.startDate;target.endDate=move.endDate;
    audit('Schedule extended',move.from+' – '+move.to+' → '+move.startDate+' – '+move.endDate,target);
   }
   validateWindows(jobs);req.impact=plan;req.status='Approved';
   if(j.updates?.at(-1)?.delay)j.updates.at(-1).addressed=req.decision;
  }else req.status=b.op==='rejectDelay'?'Rejected':'Withdrawn';
  const summary='Extension '+req.status.toLowerCase();
  notifyTeam(p,b.op==='withdrawDelay'?['admin']:[j.vendorId,'inspector'],z,j,summary,j.vendor+' · Finish '+j.endDate+(req.finding?' · '+req.finding:''));
  return audit(summary,j.vendor+' · Finish '+j.endDate+(req.impact?' · Project forecast '+req.impact.forecast:''));
 }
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
   check(!openDispute(z,j),'Resolve the handover dispute before reassignment.');n.uid=j.uid;
   if(assigned(j)||input.amount===undefined)n.amount=j.amount;
   n.terms=j.terms;n.holds=j.holds;n.stop=j.stop;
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
  check(!openDispute(z,j),'Resolve the handover dispute first.');
  check(!jobs.some(o=>o.needs.includes(j.i)),'Edit the tasks that depend on this work before removing it.');
  check(!z.reports.some(r=>r.i===j.i)&&(!z.qr||jobs.length>1),'Keep reported work and the last activity on a published board.');
  const reason=assigned(j)?str(b.reason,300):'Draft removed';
  jobs.splice(j.i,1);
  for(const [idx,o] of jobs.entries()){o.i=idx;o.needs=o.needs.map(n=>n>j.i?n-1:n);}
  for(const r of z.reports)if(r.i>j.i)r.i--;
  return audit('Assignment removed',reason,j);
 }
 case 'plan':{
  allow('admin');const n=zoneOf(b.plan);if(!p.rehearsal)n.strict=true;dailyHours(p,n);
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
  allow('admin');check(jobs.length>=2&&jobs.every(assigned));return audit('Allocation refused',jobs[0].vendor+' holds '+windowLabel(jobs[0])+' on '+z.code+'. Keep '+jobs[1].vendor+' in its assigned slot '+windowLabel(jobs[1])+'. Required sign-offs still apply.',jobs[1]);
 case 'start':{
  vendor();check(j.state==='Scheduled','This package cannot be started now.');
  check(j.response?.status==='Accepted','Accept this assignment before requesting a start.');
  const gate=phase(p,j,istMinute());
  if(!['Open','Rehearsal'].includes(gate)){
   const reason={Upcoming:'The scheduled start is still ahead.',Expired:'The start window has closed. Ask the Project Manager to reschedule.', 'Off shift':'Outside daily working hours.', 'Dates needed':'Ask the Project Manager to set dates.'};
   return audit('Start refused',reason[gate]+' '+windowLabel(j));
  }
  if(needs(j)){
   const first=j.needs.map(n=>jobs[n]).find(o=>o.state!=='Verified'||needs(o));
   return audit('Start refused',j.vendor+' cannot start on '+z.code+' until the inspector clears '+first.vendor+'’s '+first.short+' and prerequisites.');
  }
  const unready=transfers(z,j).find(t=>t.state!=='Signed');
  if(unready)return audit('Start refused','Site handover required · '+unready.source+' · '+unready.state);
  if(j.needs.some(n=>held(jobs[n]).length))return audit('Start refused','Prerequisite investigation still open.');
  // Check every intersecting boundary even for legacy or imported zones.
  const occupied=p.zones.find(site=>(site===z||metres(site,z)<site.radius+z.radius)&&site.jobs.some(occupies));
  const other=occupied?.jobs.find(occupies);
  if(other)return audit('Start refused',other.vendor+' holds '+occupied.code+' until inspection.');
  if(z.strict)j.arrival=locationCheck(z,b.geo);
  notifyTeam(p,['admin','inspector'],z,j,'Work started',j.vendor+' · '+windowLabel(j));
  j.startedAt=now();j.state='Active';return audit('Started',j.vendor+' has exclusive access to '+z.code+'.');
 }
 case 'progress':{
  vendor();check(['Active','Rework'].includes(j.state),'Only an active crew can log field progress.');
  const note=str(b.note,400),percent=number(b.percent,0,100);
  check(Number.isInteger(percent),'Use a whole percentage.');
  const queued=b.offlineId!==undefined;
  if(queued){
   check(/^[a-f0-9-]{36}$/.test(b.offlineId)&&b.uid===j.uid&&j.history.length===b.rev&&Date.parse(b.captured)>=Date.parse(j.startedAt)-15000,'The offline update does not match this work revision.');
   if(j.updates?.some(x=>x.offlineId===b.offlineId))return 'Already synced.';
  }
  const entry={geo:queued?offlinePosition(z,b):z.strict&&b.photo?locationCheck(z,b.geo):null,note,percent,at:now(),day:istMinute().slice(0,10),delay:b.delay===true,photo:saveFieldPhoto(p,b,photos)};
  if(queued){
   entry.offlineId=b.offlineId;entry.captured=new Date(b.captured).toISOString();
   entry.day=new Date(Date.parse(entry.captured)+19800000).toISOString().slice(0,10);
  }
  notifyTeam(p,['admin','inspector'],z,j,entry.delay?'Delay reported':'Daily progress',j.vendor+' · '+percent+'% · '+entry.day);
  j.updates??=[];j.updates.push(entry);j.updates.sort((a,b)=>(a.captured||a.at).localeCompare(b.captured||b.at));
  return audit(entry.delay?'Delay reported':'Field update',percent+'% reported · '+entry.day);
 }
 case 'submit':{
  vendor();check(['Active','Rework'].includes(j.state),'Start the activity first.');
  check(!pendingExtension(j),'Withdraw the pending extension or wait for the Project Manager before submitting evidence.');
  const r=evidence(b,j,z,photos);r.scene=j.i%3;r.sharePublic=b.evidence.sharePublic===true||r.images.every(i=>i==='illustration');
  if(p.daily&&!p.rehearsal)check(!r.illustrated,'Field projects need three site photos. Use a rehearsal project for illustrations.');
  const matches=priorMatches(p,r);
  if(!r.illustrated&&previousFeatures(r.analysis.prints,p.zones.flatMap(site=>site.jobs.flatMap(o=>o.history.flatMap(x=>x.analysis?.prints||[])))))
   matches.push('Image features resemble an earlier submission. Check for cropping or editing.');
  if(matches.length){
   r.screen.reuse=matches;r.screen.warnings.push(...matches);
   if(r.screen.pass)r.screen.recommendation='Check possible reuse against the original files before signing.';
  }
  r.assessment=workReview(r,j);
  r.late=phase(p,j,istMinute())==='Expired';
  j.history.push(r);j.state='In review';
  notifyTeam(p,['admin','inspector'],z,j,'Inspection requested',j.vendor+' · Revision '+r.rev);
  return audit(r.late?'Evidence submitted late':'Evidence submitted','Revision '+r.rev+' sent to the inspector with three analyzed stages.');
 }
 case 'verify':case 'return':{
  allow('inspector');check(j?.state==='In review','No pending inspection.');
  const r=j.history.at(-1),ok=b.op==='verify';check(r.rev===b.rev,'Revision changed. Review the latest submission.');
  if(ok){
   check(b.checks===true,'Confirm both checks.');
   check(r.screen?.pass,'Evidence is below the review threshold. Return it for new photos.');
   check(b.safety===true,'Confirm the on-site safety and evidence checks.');
   if(r.stamps?.some(t=>t.geo.offline)){
    check(b.offlineChecked===true,'Verify the delayed upload against the daily records first.');r.offlineChecked=true;
   }
   if(r.screen.reuse?.length||r.screen.similar?.length||p.controlled&&!r.illustrated){
    check(typeof b.reuseNote==='string'&&b.reuseNote.trim().length>=8,'Document the original photo check or return the evidence.');
    r.reuseNote=str(b.reuseNote,400);
   }
   r.safety=true;
   number(b.value,j.minimum,j.unit==='%'?100:1000000);
   r.approvedPublic=!!r.sharePublic&&b.approvedPublic===true;
   r.value=b.value;r.reason=j.checks.join(' · ')+' · '+j.spec+' · '+b.value+' '+j.unit;
  }else r.reason=str(b.reason,600);
  j.state=ok?'Verified':'Rework';j.correction=ok?'':r.reason;
  r.decision=now();r.by=actor;r.outcome=ok?'Verified':'Returned for rework';
  if(ok&&p.controlled)resetReview(j);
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
  notifyTeam(p,[j.vendorId,'admin',ok?'finance':null],z,j,ok?'Inspection passed':'Rework required',ok?'Revision '+r.rev+' verified.':r.reason);
  if(ok)for(const o of jobs)if(o.state==='Scheduled'&&o.needs.includes(j.i)){
   if(o.vendorId!==j.vendorId)notifyTeam(p,[j.vendorId,o.vendorId],z,o,'Joint site walk required','Open Handovers to record both crews’ findings.');
   if(o.needs.every(k=>jobs[k].state==='Verified'))notifyTeam(p,[o.vendorId],z,o,'Prerequisites signed off','Check handovers and your shift before starting.');
  }
  return audit(r.outcome,j.vendor+' revision '+r.rev+' · '+r.reason);
 }
 case 'report':{
  allow('citizen');check(j?.state==='Verified'&&!j.paid,'This milestone is not available for reporting.');
  const n=z.reports.length;check(n<100,'Report limit reached for this demo.');
  const id=z.code+'-'+(101+n);
  z.reports.push({id,n,i:j.i,reason:str(b.reason,600),at:now(),rev:j.history.length});
  return audit('Discrepancy opened',id+' · Settlement on hold pending investigation.');
 }
 case 'compareReport':{
  allow('inspector');const report=z.reports[b.n];
  check(Number.isInteger(b.n)&&report?.public&&report.photo&&!report.closed&&j&&j.i===report.i,'Reopen the current citizen report.');
  const target=j.history[report.rev-1]||j.history.at(-1);
  check(target&&target.rev===b.rev&&!target.illustrated,'Use the matching vendor site photo.');
  const change=number(b.change,0,100);
  check(Number.isInteger(change)&&Number.isInteger(b.dark)&&b.dark>=0&&b.dark<=64);
  const result={rev:b.rev,at:now(),change,dark:b.dark,note:str(b.note,320),objects:str(b.objects,400)};
  report.comparisons??=[];check(report.comparisons.length<10,'Comparison log full.');
  report.comparisons.push(result);
  notifyTeam(p,['admin'],z,j,'Comparison logged',report.id+' · Inspector reviewed vendor revision '+b.rev);
  return audit('Citizen photo comparison',report.id+' · R'+b.rev+' · '+change+'% brightness difference · Advisory only');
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
   for(const next of jobs)for(const record of next.transfers||[])if(record.from===o.uid&&record.dispute&&!record.retired){
    record.retired={at:now(),by:actor,note:r.finding};record.result='repair';
   }
   r.repair=true;r.ordered=now();o.state='Rework';o.correction=[o.correction,r.finding].filter(Boolean).join(' · ');
   return audit('Correction ordered',r.id+' · '+r.finding,o);
  }
  r.closed=now();return audit('Report resolved',r.id+' · '+r.finding,o);
 }
 case 'award':{
  allow('admin');check(j&&!j.paid,'Settled amounts are locked.');
  const amount=rupees(b.amount);check(amount,'Enter the milestone value.');
  const reason=j.amount?str(b.reason,240):'Initial amount';
  j.terms??=[];j.terms.push({at:now(),prior:j.amount??null,amount,reason});j.amount=amount;delete j.bill;
  if(p.controlled&&j.state==='Verified')resetReview(j);
  notifyTeam(p,['finance',j.vendorId],z,j,'Milestone amount updated','₹'+amount+' · Simulation');
  return audit('Contract value updated','Amount saved in the project ledger.');
 }
 case 'freeze':case 'release':{
  allow('finance');check(j&&!j.paid,'Only unpaid milestones can be held.');
  check(!!j.stop===(b.op==='release'),'This hold status has changed.');
  const note=str(b.reason,240),hold={op:b.op,at:now(),note};
  j.holds??=[];j.holds.push(hold);j.stop=b.op==='freeze'?hold:null;
  const text=j.stop?'Finance hold placed':'Finance hold lifted';
  notifyTeam(p,['admin',j.vendorId],z,j,text,'Check the milestone ledger.');
  return audit(text,'Finance recorded a reason in the ledger.');
 }
 case 'settle':{
  allow('finance');check(j);
  const gate=settlementGate(z,j);
  if(gate!=='Eligible')return audit('Settlement refused',j.paid?'Duplicate blocked.':gate+' · Resolve the outstanding condition before settlement.');
  check(b.amount===j.amount,'Amount changed. Reopen the settlement review.',409);
  if(p.controlled){
   check(j.approval?.phase==='Authorized','Final administrator authorization is required.');
   financialCheck(p,z,j);
   j.approval.phase='Recorded';
  }
  const invoice=j.bill;
  check(invoice&&invoice.id===b.bill&&invoice.rev===j.history.length&&invoice.amount===j.amount,'Prepare and confirm a current invoice.');
  check(costState(p).available>=invoice.net+invoice.retention,'Insufficient simulated escrow. Record a deposit first.');
  j.paid=now();j.receipt={bill:invoice.id,net:invoice.net,retention:invoice.retention,penalty:invoice.penalty,ref:'SIM-'+random().slice(0,12).toUpperCase(),amount:j.amount,at:j.paid,rev:j.history.length};
  if(p.controlled)j.approval.history.push({at:j.paid,role,action:'settle',phase:'Recorded',note:j.receipt.ref,amount:j.receipt.net});
  notifyTeam(p,['admin',j.vendorId,p.controlled?'controller':null],z,j,'Simulated settlement recorded',j.receipt.ref+' · ₹'+j.amount+' · No funds moved.');
  return audit('Simulated settlement recorded',j.vendor+' · Revision '+j.history.length+' · '+j.receipt.ref+' · No funds moved.');
 }

 default:throw Object.assign(new Error('Unknown operation.'),{status:400});
 }
}


async function tokens(p,secret){
 const id=p.id;
 return Object.fromEntries(await Promise.all(keyList(p).map(async r=>[r,id+'.'+r+'.'+await keyFor(secret,r)])));
}
async function response(p,version,role,message='',secret=null,env={}){
 if(!p.rehearsal&&role.startsWith('vendor')&&deviceFor(env,p,role)){
  p.deviceRequired=true;p.cameraRequired=true;
 }
 p.clock=istMinute();
 p.inbox=role==='citizen'?[]:inbox(p,role);
 const identity=role;
 if(role==='controller')role='finance';
 delete p.seenDays;delete p.notices;
 if(role==='admin'||role==='finance')p.escrow=costState(p);else delete p.funds;
 if(role==='citizen')p.vendors=[];
 if(role.startsWith('vendor'))p.vendors=p.vendors.filter(v=>v.id===role);
 if(role!=='admin'&&!role.startsWith('vendor'))for(const v of p.vendors){delete v.scope;delete v.username;}
 if(role==='citizen'||role.startsWith('vendor'))p.events=[];
 if(role==='inspector')p.events=p.events.filter(e=>!['Sandbox transfer','Simulated deposit','Simulated retention released','Invoice prepared','Simulated settlement recorded','Contract value updated','Finance hold placed','Finance hold lifted'].includes(e.stage));
 for(const z of p.zones){
  if(['admin','finance'].includes(role)||role.startsWith('vendor'))for(const o of z.jobs)if(role===o.vendorId||role==='admin'||role==='finance')o.gate=settlementGate(z,o);
  // Recompute on each read. This does not reserve funds or bypass finance.
  if(role==='finance'||role==='admin')for(const o of z.jobs){
   if(role==='finance'&&o.receipt&&destination(env,p,o))o.canTestTransfer=true;
   o.authorization=simulatedAuthorization(o,p.escrow.available);
   if(p.controlled&&o.gate==='Eligible'){
    o.releaseStatus=o.approval?.phase||'Review required';
    if(o.releaseStatus==='Authorized'){
     try{financialCheck(p,z,o);o.releaseStatus='Eligible';}
     catch{ o.releaseStatus='Check funding and invoice'; }
    }
   }
   if(o.releaseStatus&&o.releaseStatus!=='Eligible')o.authorization={status:o.releaseStatus};
  }
  if(!['citizen','finance'].includes(role))z.handover=z.jobs.filter(assigned).flatMap(j=>transfers(z,j).filter(t=>!role.startsWith('vendor')||t.origin===role||t.receiver===role));
  for(const r of z.reports)if(r.public){
   delete r.digest;delete r.nonce;delete r.ticket;
   if(role!=='inspector'){delete r.photo;delete r.location;}
   if(role!=='admin'&&role!=='inspector')delete r.comparisons;
   if(role==='finance'){delete r.reason;delete r.feedback;}
  }
  if(role==='citizen')z.reports=z.reports.filter(r=>!r.public).map(({id,i,closed,repair,reason})=>({id,i,closed,repair,reason}));
  if(role.startsWith('vendor'))z.reports=[];
  for(const j of z.jobs){
   const own=role===j.vendorId;
   if(!own&&!['admin','finance'].includes(role))delete j.approval;
   delete j.transfers;
   if(!['finance','admin'].includes(role)&&j.receipt)delete j.receipt.sandbox;
   if(!own&&!['admin','finance'].includes(role))delete j.bill;
   if(!['admin','finance'].includes(role)){delete j.holds;delete j.terms;delete j.stop;if(!own){delete j.receipt;delete j.amount;}}
   if(!own&&!['admin','inspector'].includes(role))delete j.arrival;
   j.phase=phase(p,j,p.clock);
   if(!own&&role!=='admin'&&role!=='inspector'){delete j.extensions;delete j.response;}
   if(role==='inspector'&&j.response)delete j.response.reason;
   if(!own&&!['admin','inspector'].includes(role))delete j.updates;
   if(role==='citizen'){
    j.reportable=j.state==='Verified'&&!j.paid;
    j.vendor='Work '+(j.i+1);delete j.vendorId;delete j.spec;delete j.minimum;
   }
   if(role==='citizen'||role.startsWith('vendor'))delete j.paid;
   if(!own&&role!=='inspector'){
    if(role==='citizen'||role.startsWith('vendor')){j.history=[];delete j.correction;}
    else for(const r of j.history){delete r.images;delete r.quality;delete r.tools;delete r.analysis;
     for(const receipt of r.stamps||[])if(receipt?.geo){delete receipt.geo.lat;delete receipt.geo.lon;delete receipt.geo.tilt;delete receipt.geo.keyId;}
     if(role!=='admin'){delete r.reuseNote;delete r.times;delete r.fingerprints;delete r.stamps;}}
   }
  }
 }
 return json({project:p,version,role:identity,message,links:role==='admin'&&secret?await tokens(p,secret):undefined});
}
export async function teamApi(request,db,env={}){
 try{
  check(request.method==='POST'&&request.headers.get('content-type')?.startsWith('application/json'),'Use JSON POST.',405);
  check(+request.headers.get('content-length')<1024000,'Upload is too large.',413);
  let b=await request.json();
  if(['vendorLogin','vendorProjects','vendorProfile','vendorLogout'].includes(b.op))return json(await vendorApi(db,request,b));
  if(b.op==='walkthrough')return json(walkthrough(b.days));
  const demo=b.op==='fortDemo';if(demo)b={...fortPlan(),op:'create'};
  if(typeof b.op==='string'&&b.op.startsWith('public'))return await communityApi(db,b);
  if(b.op==='create'){
   check(Array.isArray(b.zones)&&b.zones.length>=1&&b.zones.length<=2);
   const id=random(),secret=random(),p={id,...projectFields(b),controlled:b.controlled===true||b.cameraRequired===true,cameraRequired:b.cameraRequired===true&&b.rehearsal!==true,rehearsal:b.rehearsal===true,daily:b.rehearsal!==true,vendors:[],zones:[],events:[]};
   for(const input of b.zones){const z=zoneOf(input,p);dailyHours(p,z);separated(p.zones,z);p.zones.push(z);}
   p.events.push({at:now(),stage:'Project created',scope:p.pin,actor:labels[0],reason:p.road+' · '+p.zones.length+' work zones · '+(p.rehearsal?'Rehearsal':'Field schedule · IST')});
   if(b.vendors!==undefined){
    check(Array.isArray(b.vendors));addCrew(p,b.vendors);
   }
   if(demo)fillFort(p);
   const accountWrites=await planAccounts(db,p,b);
   check(new TextEncoder().encode(JSON.stringify(p)).length<1700000,'Demo project capacity reached.');
   const keys=await tokens(p,secret),access={};
   for(const r of keyList(p))access[r]=await hash(keys[r]);
   await db.batch([db.prepare('INSERT INTO ip_team (id,version,access,data,updated_at) VALUES (?,1,?,?,?)').bind(id,JSON.stringify(access),JSON.stringify(p),now()),...accountWrites]);
   return response(p,1,'admin','Save your Project Manager link before signing out.',secret);
  }
  const key=request.headers.get('x-infra-key')||'', [id,role,secret]=key.split('.');
  const denied='Invalid project invitation. Ask the Project Manager for your role link.';
  check(/^[a-f0-9]{32}\.(?:[a-z]{5,12}|vendor[a-f0-9]{16})\.[a-f0-9]{32}$/.test(key)&&(roles.includes(role)||/^vendor[a-f0-9]{16}$/.test(role)),denied,401);
  const match=await db.prepare('SELECT access,version FROM ip_team WHERE id=?').bind(id).first();
  check(match&&(JSON.parse(match.access)[role]===await hash(key)||
   (role.startsWith('vendor')&&await hasMembership(db,id,role,secret))),denied,401);
  if(b.op==='fieldPhoto'){
   const row=await db.prepare('SELECT data FROM ip_team WHERE id=?').bind(id).first();
   const project=normalize(JSON.parse(row.data)),image=str(b.image,32);
   const allowed=project.zones.some(z=>z.jobs.some(j=>(role==='admin'||role==='inspector'||role===j.vendorId)&&[...(j.extensions||[]),...(j.updates||[])].some(r=>r.photo===image)));
   check(allowed,'Restricted field photo.',403);
   const photo=await db.prepare('SELECT content FROM ip_photo WHERE id=? AND team=? AND slot=-2').bind(image,id).first();
   check(photo,'Restricted field photo.',403);
   return json({content:photo.content});
  }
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
  if(b.op==='summary')check(role==='admin',denied,403);
  if(['read','summary'].includes(b.op)&&match.version===b.version&&b.clock===istMinute())return json({unchanged:true});
  const row=await db.prepare('SELECT data,version FROM ip_team WHERE id=?').bind(id).first(),p=normalize(JSON.parse(row.data));
  if(role.startsWith('vendor'))check(p.vendors.some(v=>v.id===role),denied,401);
  if(b.op==='summary'){
   p.clock=istMinute();p.escrow=costState(p);
   return json({summary:briefData(p),id,version:row.version,clock:p.clock});
  }
  if(b.op==='read'&&row.version===b.version){
   const clock=istMinute();
   return json({unchanged:true,version:row.version,clock,inbox:role==='citizen'?[]:inbox(p,role),phases:p.zones.map(z=>z.jobs.map(j=>phase(p,j,clock)))});
  }
  if(b.op==='read')return response(p,row.version,role,'',secret,env);
  const device=!p.rehearsal&&role.startsWith('vendor')&&deviceFor(env,p,role);
  if(b.op==='capture')return await stampStage(p,role,b,JSON.parse(match.access).admin,device);
  const conflict='Someone else updated this project. Review the latest changes and try again.';
  check(match.version===row.version&&row.version===b.version,conflict,409);
  if(b.op==='impact'){
   const z=p.zones.find(v=>v.code===b.zone),j=z?.jobs[b.i];
   check(j&&(role==='admin'||role===j.vendorId),'Only the manager or assigned vendor can preview this extension.',403);
   return json(extensionPlan(p,z,j,b.days));
  }
  if(b.op==='submit'){
   const z=p.zones.find(z=>z.code===b.zone),j=z?.jobs[b.i];
   check(j&&role===j.vendorId,'Restricted evidence.',403);
   b.receipts=await checkBundle(p,z,j,b.evidence,JSON.parse(match.access).admin);
   if(device)check(b.receipts.stamps.length===3&&b.receipts.stamps.every(s=>s.geo.keyId===device.id),'Capture all stages using the enrolled security key.',403);
  }
  const before=JSON.parse(row.data);
  const photos=[];
  let message;
  if(b.op==='sandbox'){
   check(role==='finance','Only Finance can mirror settlements.',403);
   const z=p.zones.find(v=>v.code===b.zone),j=z?.jobs[b.i];
   check(j?.receipt&&j.receipt.ref===b.ref&&Number.isInteger(b.i),'Choose a settled receipt.');
   check(settlementGate(z,{...j,paid:false})==='Eligible','Resolve all holds before testing the payment.');
   if(j.receipt.sandbox)return response(p,row.version,role,'Test transfer already recorded.',null,env);
   j.receipt.sandbox=await testTransfer(env,p,j);
   message='Stripe test transfer recorded · '+j.receipt.sandbox.id+' · No real funds moved.';
   p.events.push({stage:'Sandbox transfer',actor:'Finance',scope:z.code,at:now(),reason:message});
  }else message=apply(p,role,b,photos);
  const accountWrites=role==='admin'&&['vendorAdd','vendorRemove','vendorRename','assign'].includes(b.op)?await planAccounts(db,p,b,normalize(before)):[];
  if(['approveDelay','assign','unassign','vendorAdd','schedule','dates','verify'].includes(b.op))assignmentChanges(p,normalize(before),b);
  const data=JSON.stringify(p);
  check(new TextEncoder().encode(data).length<1800000,'Demo project capacity reached. Export the audit log.');
  const rosterChange=role==='admin'&&['enableReviews','vendorAdd','vendorRemove','vendorRename','assign'].includes(b.op);
  const access=JSON.parse(match.access);
  if(rosterChange){
   const keys=await tokens(p,secret);
   for(const id of Object.keys(access))if(!keys[id])delete access[id];
   for(const [id,k] of Object.entries(keys))if(!access[id])access[id]=await hash(k);
  }
  const locks=reservations(p,before);
  const writes=[db.prepare('UPDATE ip_team SET data=?,access=?,version=version+1,updated_at=? WHERE id=? AND version=?'+(locks.length?lockGuard:''))
   .bind(data,JSON.stringify(access),now(),id,row.version,...(locks.length?[JSON.stringify(locks)]:[]))];
  for(const f of photos)writes.push(db.prepare('INSERT INTO ip_photo (id,team,slot,content) SELECT ?,?,?,? WHERE changes()=1').bind(f.id,id,f.slot,f.content));
  const [changed]=await db.batch([...writes,...accountWrites]);
  if(!changed.meta.changes&&locks.length){
   const current=await db.prepare('SELECT version FROM ip_team WHERE id=?').bind(id).first();
   check(current.version!==row.version,'Another field project reserves this area during the proposed shift. Choose a different location or time.',409);
  }
  check(changed.meta.changes===1,conflict,409);
  return response(p,row.version+1,role,message,rosterChange?secret:null,env);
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
    const held=!!j.stop||z.reports.some(r=>!r.closed&&r.i===j.i&&(!r.public||r.hold||r.repair));
    return {uid:j.uid,name:j.name,rev:j.history.length,state:j.state,shift:windowLabel(j),daily:!!p.daily,
     percent:passed?100:u?.percent,approved:passed?latest.decision:null,photos:released(j),held:!!held&&!j.paid,
     vendor:contractors?j.vendor:undefined,pay:payment?(j.paid?'Recorded':held?'Held':'Pending'):undefined,
     delay:passed?'':pendingExtension(j)||(u?.delay&&!u.addressed)?'Crew delay':phase(p,j,istMinute())==='Expired'?'Past scheduled end':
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
 if(b.op==='publicTrack'||b.op==='publicFeedback'){
  const ticket=await hash(str(b.ticket,32));
  for(const zone of zones){
   const r=zone.reports.find(r=>r.public&&r.ticket===ticket);
   if(r&&b.op==='publicFeedback'){
    check(r.closed&&!r.feedback,'Feedback has already been sent or the issue remains open.',409);
    check(['resolved','recheck'].includes(b.answer),'Select a resolution status.');
    r.feedback={answer:b.answer,note:str(b.note,360),at:now()};
    if(b.answer==='recheck'){
     r.previous={closed:r.closed,finding:r.finding,ordered:r.ordered};delete r.closed;delete r.repair;delete r.ordered;
     r.escalation=now();r.hold=now();
    }
    const target=zone.jobs[r.i],label=b.answer==='recheck'?'Citizen requested reinspection':'Resolution confirmed';
    notifyTeam(p,['admin','inspector'],zone,target,label,r.id);
    p.events.push({stage:label,at:now(),actor:'Public QR',scope:zone.code+' · '+target.name,reason:r.id});
    const data=JSON.stringify(p);check(new TextEncoder().encode(data).length<1800000,'Project capacity reached.');
    const change=await db.prepare('UPDATE ip_team SET data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(data,now(),id,row.version).run();
    check(change.meta.changes,'Refresh the report.',409);return json({ok:true});
   }
   if(r)return json({id:r.id,feedback:r.feedback?.answer,zone:zone.name,name:zone.jobs[r.i].name,at:r.at,hold:r.hold,ordered:r.ordered,closed:r.closed,escalated:!r.closed&&(!!r.escalation||Date.now()-Date.parse(r.at)>=2*DAY)});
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
 notifyTeam(p,['admin','inspector'],z,j,'Citizen report',r.id+' · '+category+' · Review requested.');
 p.events.push({stage:'Citizen report',at:r.at,actor:'Public QR',scope:z.code+' · '+j.name,reason:r.id+' · '+category+' · Awaiting inspector review'});
 const data=JSON.stringify(p);
 check(new TextEncoder().encode(data).length<1700000,'Project capacity reached.',413);
 const queries=[db.prepare('UPDATE ip_team SET data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(data,now(),id,row.version)];
 if(r.photo)queries.push(db.prepare('INSERT INTO ip_photo (id,team,slot,content) SELECT ?,?,?,? WHERE changes()=1').bind(r.photo,id,-1,b.photo));
 const [write]=await db.batch(queries);
 check(write.meta.changes===1,'Project changed. Please submit again.',409);
 return json({id:r.id,ticket});
}

// Per-role activity and date reminders. All dates come from the project clock.
function notifyTeam(p,recipients,z,j,title,detail=''){
 p.notices??={};
 for(const role of new Set(recipients.filter(Boolean))){
  const list=p.notices[role]??=[];
  list.unshift({id:random(),at:now(),zone:z.code,uid:j?.uid,label:j?.name||z.name,title,detail});
  if(list.length>80)list.length=80;
 }
}
function inbox(p,role){
 const today=istMinute().slice(0,10),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
 const seen=p.seenDays?.[role]||[];
 const items=[];
 if(['admin','inspector'].includes(role))for(const z of p.zones)for(const r of z.reports){
  if(!r.public||r.closed||Date.now()-Date.parse(r.at)<2*DAY)continue;
  const id='escalation-'+z.code+'-'+r.n;
  items.push({id,zone:z.code,uid:z.jobs[r.i].uid,title:'Overdue citizen report',detail:r.id+' · Open 48 hours or longer',label:z.name,read:seen.includes(id),reminder:true});
 }
 for(const z of p.zones)for(const j of z.jobs){
  if(role!==j.vendorId&&role!=='admin')continue;
  const accepted=j.response?.status==='Accepted';
  let title='';
  if(j.state==='Scheduled'&&!j.response)title='Awaiting vendor acceptance';
  else if(j.state==='Scheduled'&&accepted&&!p.rehearsal&&j.startDate===tomorrow)title='Starts tomorrow';
  else if(j.state==='Scheduled'&&accepted&&!p.rehearsal&&j.startDate===today)title='Scheduled today';
  else if(j.state==='Scheduled'&&accepted&&!p.rehearsal&&j.endDate<today)title='Start window missed';
  else if(['Active','Rework'].includes(j.state)&&j.updates?.at(-1)?.day!==today)title='Daily update due';
  if(!title)continue;
  const id=[today,j.uid,title,j.startDate].join('/');
  items.push({id,zone:z.code,uid:j.uid,label:j.name,title,detail:j.vendor+' · '+windowLabel(j),read:seen.includes(id),reminder:true});
 }
 const alerts=p.notices?.[role]||[];
 return [...items.filter(o=>!alerts.some(a=>a.uid===o.uid&&['Assignment offered','Revised assignment'].includes(a.title)&&new Date(Date.parse(a.at)+19800000).toISOString().slice(0,10)===today&&o.title==='Awaiting vendor acceptance')),...alerts];
}
function assignmentChanges(p,before,b){
 const current=new Map(p.zones.flatMap(z=>z.jobs.map(j=>[j.uid,{j,z}])));
 for(const z of before.zones)for(const old of z.jobs){
  const next=current.get(old.uid)?.j;
  if(old.state==='Scheduled'&&next?.vendorId!==old.vendorId)
   notifyTeam(p,[old.vendorId],z,old,'Assignment removed','This work is no longer assigned to you.');
 }
 const previous=new Map(before.zones.flatMap(z=>z.jobs.map(j=>[j.uid,j])));
 for(const {z,j} of current.values()){
  const old=previous.get(j.uid);
  if(j.state!=='Scheduled')continue;
  const offer=old?.state!=='Scheduled'||old.vendorId!==j.vendorId;
  const edit=b.op==='assign'&&b.zone===z.code&&b.i===j.i;
  if(offer||edit||windowLabel(old)!==windowLabel(j)){
   delete j.response;
   notifyTeam(p,[j.vendorId],z,j,offer?'Assignment offered':'Revised assignment',windowLabel(j)+' · Please confirm this work.');
  }
 }
}
function completionDate(p,zone,revised){
 return p.zones.flatMap(z=>(z===zone?revised:z.jobs).filter(assigned).map(j=>j.endDate)).filter(Boolean).sort().at(-1)||null;
}
function pendingExtension(j){return j.extensions?.find(x=>x.status==='Pending');}
function extensionPlan(p,z,j,days){
 check(j&&['Active','Rework'].includes(j.state)&&j.endDate,'Choose active work with a finish date.');
 check(Number.isInteger(days)&&days>=1&&days<=365,'Request 1 to 365 whole calendar days.');
 const t=Date.parse(j.endDate)+days*86400000;
 check(t<=Date.parse('9999-12-31'),'Finish date is outside the calendar.');
 const target=new Date(t).toISOString().slice(0,10);
 const affected=new Set([j.i]),only=new Set();
 const work=z.jobs.map(o=>{
  const copy={...o};
  if(o===j)copy.endDate=target;
  else if(o.state==='Scheduled'&&o.needs.some(n=>affected.has(n))){
   affected.add(o.i);only.add(o.i);copy.auto=true;
  }
  return copy;
 });
 const original=completionDate(p,z,z.jobs);
 let result;
 try{
  result=planSequence(work,{only,field:!p.rehearsal,clock:istMinute(),keepLater:true});
  validateWindows(result);
 }catch(e){
  return {original,target,conflict:'The extension conflicts with an existing booking. Adjust the conflicting dates first. '+e.message,moves:[]};
 }
 const moves=[];
 for(const [i,o] of result.entries()){
  const old=z.jobs[i];
  if(o.startDate!==old.startDate||o.endDate!==old.endDate)moves.push({i,uid:o.uid,vendor:o.vendor,name:o.name,from:old.startDate,to:old.endDate,startDate:o.startDate,endDate:o.endDate});
 }
 const conflict=!p.rehearsal&&target+'T'+j.end<=istMinute()?'The proposed finish has already passed. Request more days.':'';
 return {target,original,forecast:completionDate(p,z,result),moves,conflict};
}
function saveFieldPhoto(p,b,photos){
 if(!b.photo)return null;
 check(b.consent===true,'Confirm photo sharing with the manager and inspector.');
 if(b.photo==='illustration'){check(p.rehearsal,'Use a site photo for field projects.');return 'illustration';}
 check(typeof b.photo==='string'&&b.photo.length<250000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(b.photo),'Use a smaller JPEG preview.');
 const id=random();photos.push({id,slot:-2,content:b.photo});return id;
}

function locationCheck(z,g,allowOutside=false){
 check(g&&Number.isFinite(g.lat)&&Number.isFinite(g.lon)&&Number.isFinite(g.accuracy),'Allow location access and get a fresh GPS reading.');
 const age=Date.now()-Date.parse(g.at);
 check(age>=-15000&&age<=300000,'GPS reading expired. Check your location again.');
 const point={lat:number(g.lat,-90,90),lon:number(g.lon,-180,180)};
 const metresAway=metres(z,point),accuracy=number(g.accuracy,0,100000);
 const inside=metresAway+accuracy<=z.radius;
 check(inside||allowOutside,'Outside the zone or GPS uncertainty crosses the boundary. Move closer and retry.');
 return {ok:inside,metres:Math.round(metresAway),accuracy:Math.ceil(accuracy),at:new Date(g.at).toISOString(),
  msg:Math.round(metresAway)+' m from centre · ±'+Math.ceil(accuracy)+' m reported accuracy'};
}
async function sealSignature(secret,p,j,side,stamp){
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify([p.id,j.uid,j.vendorId,j.history.length+1,side,stamp.digest,stamp.at,stamp.geo]))));
}
async function stampStage(p,role,b,secret,device){
 const z=p.zones.find(z=>z.code===b.zone),j=z?.jobs[b.i];
 check(j&&role===j.vendorId&&['Active','Rework'].includes(j.state),'Start your assigned work before capturing evidence.',403);
 const camera=b.source==='camera';
 check(!p.cameraRequired||camera,'Use the in-app camera to capture this stage.');
 check((z.strict||camera)&&[0,1,2].includes(b.side)&&/^[a-f0-9]{64}$/.test(b.digest));
 const stamp={at:now(),geo:b.offlineStage===true?offlinePosition(z,{...b,photo:true}):locationCheck(z,b.geo,!z.strict),digest:b.digest};
 if(camera){
  const at=Date.parse(b.captured);
  check(stamp.geo&&Math.abs(at-Date.parse(b.geo.at))<=30000&&at>=Date.parse(j.startedAt)-15000,'Retake the photo with a fresh location reading.');
  if(!stamp.geo.offline)check(at<=Date.now()+15000&&Date.now()-at<120000,'Capture time expired. Retake the photo.');
  const tilt=b.geo.tilt;
  if(tilt!=null)stamp.geo.tilt={pitch:number(tilt.pitch,-180,180),roll:number(tilt.roll,-90,90)};
  Object.assign(stamp.geo,{source:'camera',captured:new Date(at).toISOString(),lat:b.geo.lat,lon:b.geo.lon});
 }
 if(stamp.geo.offline){
  check(b.uid===j.uid&&b.rev===j.history.length&&Date.parse(b.captured)>=Date.parse(j.startedAt)-15000,'This offline photo belongs to an earlier work revision.');
  stamp.geo.captured=new Date(b.captured).toISOString();
  stamp.geo.msg='Offline · device time only · '+stamp.geo.msg;
 }
 if(device){
  check(camera&&!stamp.geo.offline,'Use the online camera with your enrolled security key.');
  if(b.assertion){
   const age=Date.now()-Date.parse(b.issued);
   check(age>=0&&age<90000,'Device challenge expired. Retake the photo.');
   stamp.at=new Date(b.issued).toISOString();
  }
  const challenge=await hash('device/'+await sealSignature(secret,p,j,b.side,stamp));
  if(!b.assertion)return json({challenge,issued:stamp.at,id:device.id});
  await checkDevice(device,b.assertion,challenge);
  stamp.geo.keyId=device.id;
 }
 stamp.signature=await sealSignature(secret,p,j,b.side,stamp);
 return json(stamp);
}
async function checkBundle(p,z,j,a,secret){
 check(Array.isArray(a?.images)&&a.images.length===3&&a.images.every(x=>typeof x==='string'&&x.length<=250000),'Supply three compressed previews.');
 const hashes=await Promise.all(a.images.map(x=>x==='illustration'?null:hash(x)));
 check(p.rehearsal||!hashes.includes(null),'Field work needs three site photos.');
 check(!hashes.includes(null)||hashes.every(x=>x===null),'Use three real photos or the complete rehearsal set.');
 const previous=new Set();
 for(const site of p.zones)for(const job of site.jobs)for(const rev of job.history)for(const digest of rev.fingerprints||[])if(digest)previous.add(digest);
 const seals=[];
 for(const [i,digest] of hashes.entries()){
  if(!digest)continue;
  check(!previous.has(digest),'That photo has already been used in this project. Capture fresh evidence for each stage.');
  previous.add(digest);
  if(!z.strict&&!a.stamps?.some(t=>t?.geo?.source==='camera'))continue;
  const s=a.stamps?.[i];
  if(p.cameraRequired||!z.strict)check(s?.geo?.source==='camera','Use the in-app camera for all three stages.');
  check(s&&s.digest===digest&&s.signature===await sealSignature(secret,p,j,i,s),'Photo or location receipt changed. Capture the stage again.');
  check((!i||(s.geo.captured||s.at)>=(seals[i-1].geo.captured||seals[i-1].at))&&s.at<=now(),'Collect the stages in Before, During, After order.');
  seals.push({at:s.at,geo:s.geo});
 }
 return {fingerprints:hashes,stamps:seals};
}
function photoMetrics(q){
 check(!q.blank,'Replace blank images.');
 const {mean,contrast,focus,width,height,signature,grid}=q;
 check(Array.isArray(grid)&&grid.length===64&&grid.every(v=>Number.isInteger(v)&&v>=0&&v<=255)&&typeof signature==='string'&&/^[01]{64}$/.test(signature),'Run the latest image analysis before submitting.');
 const regions=Array.isArray(q.regions)?q.regions.slice(0,4).map(b=>({x:number(b.x,0,191),y:number(b.y,0,191),w:number(b.w,1,192-b.x),h:number(b.h,1,192-b.y),linear:b.linear===true})):[];
 return {barrier:typeof q.barrier==='boolean'?q.barrier:undefined,regions,blank:false,note:str(q.note,90),mean:number(mean,0,255),contrast:number(contrast,2,255),focus:number(focus,0,2000000),width:number(width,1,100000),height:number(height,1,100000),signature,grid};
}
function rupees(value){
 if(value===null||value===undefined)return null;
 check(Number.isSafeInteger(value)&&value>0&&value<=100000000000,'Enter a positive whole amount in rupees.');
 return value;
}
function simulatedAuthorization(j,available){
 if(j.gate!=='Eligible')return {status:j.gate};
 const r=j.history.at(-1),bill=j.bill;
 if(!r?.screen?.pass||r.screen.score<85||!r.safety)return {status:'Manual review'};
 if(!bill||bill.rev!==j.history.length||bill.amount!==j.amount)return {status:'Invoice needed'};
 if(available<bill.net+bill.retention)return {status:'Funding needed'};
 return {status:'Authorized',reference:'SIM-'+bill.id,revision:r.rev,net:bill.net,score:r.screen.score};
}
function settlementGate(z,j){
 if(j.paid)return 'Recorded';
 if(j.stop)return 'Finance hold';
 if(openDispute(z,j))return 'Handover hold';
 const seen=new Set(),stack=[j];
 while(stack.length){
  const o=stack.pop();
  if(seen.has(o.i))continue;seen.add(o.i);
  if(z.reports.some(r=>r.i===o.i&&!r.closed&&(!r.public||r.hold||r.repair)))return 'Report hold';
  if(o.state!=='Verified')return o===j?'Awaiting verification':'Prerequisite pending';
  const r=o.history.at(-1);
  if(!r||r.outcome!=='Verified'||r.value<o.minimum||!Number.isFinite(r.value)||r.screen&&!r.screen.pass||z.strict&&!r.geo?.ok)return 'Inspection hold';
  if(o!==j&&(o.stop||openDispute(z,o)))return 'Prerequisite hold';
  stack.push(...o.needs.map(n=>z.jobs[n]));
 }
 if(!j.amount)return 'Amount needed';
 return 'Eligible';
}

// A transfer belongs to one specific pair of jobs and one verified source revision.
function transferFor(z,j,a){
 const rev=a.history.length;
 const current=(j.transfers||[]).findLast(t=>t.from===a.uid&&t.rev===rev&&t.toVendor===j.vendorId&&!t.retired);
 const held=z.reports.some(r=>r.i===a.i&&!r.closed&&(!r.public||r.hold||r.repair));
 const state=a.state!=='Verified'?'Awaiting verification':current?.dispute?'Disputed':held?'Investigation hold':current?.certificate?'Signed':current?.release?'Awaiting receiver':'Awaiting release';
 return {uid:j.uid,from:a.uid,rev,state,held,record:current,previous:(j.transfers||[]).filter(x=>x.from===a.uid&&x.retired&&x.toVendor===j.vendorId),source:a.name,sourceVendor:a.vendor,origin:a.vendorId,receiver:j.vendorId,destination:j.name,company:j.vendor,zone:z.code};
}
function transfers(z,j){
 return j.needs.map(n=>z.jobs[n]).filter(a=>a.vendorId!==j.vendorId).map(a=>transferFor(z,j,a));
}
function handleTransfer(p,z,j,role,b,audit){
 check(j?.state==='Scheduled','Only pending assignments need a handover.');
 const a=z.jobs.find(o=>o.uid===b.from);
 check(a&&j.needs.includes(a.i)&&a.vendorId!==j.vendorId&&a.state==='Verified','Verify the preceding work first.');
 const t=transferFor(z,j,a);
 check(t.rev===b.rev,'The work revision changed.',409);
 const inspector=b.action==='clear'||b.action==='repair';
 check(inspector?role==='inspector':role===(b.action==='release'?a.vendorId:j.vendorId),'Only the designated participant may sign.',403);
 const entry={at:now(),by:inspector?'Inspector':role===a.vendorId?a.vendor:j.vendor,note:str(b.note,480)};
 if(!inspector){
  check(b.checked===true,'Confirm the joint site walk and safety check.');
  if(['release','receive'].includes(b.action)){
   check(b.walk?.access===true&&b.walk?.hazards===true&&b.walk?.scope===true,'Review access, site hazards and outstanding scope before signing.');
   entry.walk={access:true,hazards:true,scope:true};
  }
  if(z.strict)entry.geo=locationCheck(z,b.geo);
 }
 let record=t.record,title;
 if(b.action==='release'){
  check(t.state==='Awaiting release','Release unavailable.');
  record={from:a.uid,rev:t.rev,toVendor:j.vendorId,release:entry};
  j.transfers??=[];j.transfers.push(record);title='Site released for handover';
 }else if(inspector){
  check(t.state==='Disputed','This dispute has already been reviewed.');
  if(b.action==='repair'){
   check(!z.jobs.some(occupies),'Another crew occupies the zone.');
   a.state='Rework';a.correction=entry.note;
  }
  record.retired=entry;record.result=b.action;title=b.action==='clear'?'Repeat joint inspection':'Handover repair ordered';
 }else{
  check(t.state==='Awaiting receiver'&&['receive','dispute'].includes(b.action),'Wait for the outgoing crew to release the site.');
  if(b.action==='receive'){
   check(j.response?.status==='Accepted','Accept your assignment first.');
   record.receive=entry;record.certificate='HO-'+random().slice(0,12).toUpperCase();title='Handover signed';
  }else{record.dispute=entry;title='Handover disputed';}
 }
 notifyTeam(p,['admin','inspector',a.vendorId,j.vendorId],z,j,title,a.name+' / '+j.name);
 return audit(title,a.name+' · R'+t.rev+' · '+entry.note+(record.certificate?' · '+record.certificate:''));
}
// The request owns its parsed zones. Reuse the dispute index across gate checks.
const disputeIndex=new WeakMap();
function openDispute(z,j){
 let set=disputeIndex.get(z);
 if(!set){
  set=new Set();
  for(const o of z.jobs)for(const t of o.transfers||[])if(!t.retired&&t.dispute){set.add(o.uid);set.add(t.from);}
  disputeIndex.set(z,set);
 }
 return set.has(j.uid);
}
function costState(p){
 let deposited=p.funds?.reduce((s,x)=>s+x.amount,0)||0,spent=0,reserved=0;
 for(const z of p.zones)for(const j of z.jobs){
  if(!j.receipt?.bill)continue;
  spent+=j.receipt.net+(j.receipt.released?j.receipt.retention:0);
  if(!j.receipt.released)reserved+=j.receipt.retention;
 }
 return {deposited,spent,reserved,available:deposited-spent-reserved};
}
function offlinePosition(z,b){
 const time=Date.parse(b.captured),age=Date.now()-time;
 check(age>=-15000&&age<=7*DAY,'Offline updates must sync within seven days.');
 if(!z.strict||!b.photo)return null;
 const g=b.geo;
 check(g&&Math.abs(Date.parse(g.at)-time)<=300000,'Offline reading does not match capture time.');
 return {...locationCheck(z,{...g,at:now()}),at:new Date(g.at).toISOString(),offline:true};
}

// Rehearsal-only seed. Never grant a start or an inspection decision on a field job.
function fortPlan(){
 const day=n=>new Date(Date.parse(istMinute().slice(0,10))+n*DAY).toISOString().slice(0,10);
 const item=(vendor,name,metric,unit,minimum,spec,amount,start,end,needs=[])=>({vendor,name,metric,unit,minimum,spec,amount,startDate:day(start),endDate:day(end),start:'08:00',end:'17:00',needs,auto:!!needs.length});
 const jobs=[
  item('Harbour Roads · Demo','Road resurfacing','Compaction','%',95,'Review asphalt finish and compaction test results',240000,0,2),
  item('Clear Line · Demo','Road markings','Line width','mm',100,'Inspect alignment, width and visibility',45000,3,3,[0]),
  item('Fort Civil · Demo','Footpath reinstatement','Completion','%',100,'Check accessible edges and remove barriers after inspection',75000,4,5,[1])
 ];
 return {name:'Fort Road Renewal · Demo',pin:'400001',road:'Fort, Mumbai',rehearsal:true,zones:[
  {code:'A1',name:'Saint George Road',lat:18.93892,lon:72.83721,radius:75,jobs},
  {code:'A2',name:'Bora Bazaar Street',lat:18.93768,lon:72.83528,radius:60,jobs:[]}
 ]};
}
function fillFort(p){
 p.referenceDemo=true;
 const z=p.zones[0],first=z.jobs[0],args={zone:z.code,i:0};
 apply(p,'admin',{...args,op:'schedule',settings:{department:'Streets · Rehearsal',budget:400000,days:365}},[]);
 apply(p,first.vendorId,{...args,op:'accept'},[]);
 apply(p,first.vendorId,{...args,op:'start'},[]);
 apply(p,first.vendorId,{...args,op:'progress',percent:60,note:'Rehearsal · 60 m of the planned 100 m resurfaced. Compaction check pending. The photo is a training reference from a different site.'},[]);
 first.updates[0].photo='reference';
}

// Run only against a fresh in-memory fixture. No credentials, storage, or user records.
function walkthrough(days=2){
 check(Number.isInteger(days)&&days>=1&&days<=14,'Choose 1 to 14 days.');
 const plan=fortPlan(),p={id:random(),...projectFields(plan),rehearsal:true,daily:false,vendors:[],zones:[],events:[]};
 p.zones=plan.zones.map(raw=>zoneOf(raw,p));
 fillFort(p);
 const z=p.zones[0],jobs=z.jobs,frames=[];
 const call=(who,op,i=0,extra={})=>apply(p,who,{op,zone:z.code,i,...extra},[]);
 const vendor=(i,op,extra)=>call(jobs[i].vendorId,op,i,extra);
 function frame(actor,title,body,i=0){
  const item=jobs[i],ev=p.events.at(-1);
  frames.push({actor,title,body,i,event:ev.stage,detail:ev.reason,
   jobs:jobs.map(j=>({name:j.name,vendor:j.vendor,start:j.startDate,end:j.endDate,state:j.state,gate:settlementGate(z,j),amount:j.amount,progress:j.updates?.at(-1)?.percent||0,revision:j.history.length,score:j.history.at(-1)?.screen.score})),
   transfers:jobs.flatMap(j=>transfers(z,j).map(t=>({state:t.state,certificate:t.record?.certificate}))),
   open:z.reports.filter(r=>!r.closed).length,escrow:costState(p),ref:item.receipt?.ref});
 }
 const submit=(i,poor=false)=>{
  vendor(i,'progress',{percent:100,note:'Site work complete. Request inspection.'});
  const list=[0,1,2];
  vendor(i,'submit',{evidence:{images:list.map(()=> 'illustration'),times:list.map(now),results:[[],[],[]],
   quality:list.map(k=>({note:'Simulated sample',mean:120,focus:poor&&k===2?5:140,contrast:55,width:960,height:640,signature:'10'.repeat(32),grid:Array(64).fill(100+k*21)}))},
   receipts:{stamps:[],fingerprints:[null,null,null]}});
 };
 const verify=i=>call('inspector','verify',i,{rev:jobs[i].history.length,safety:true,checks:true,value:[97,110,100][i],approvedPublic:true});
 const pay=i=>{
  const j=jobs[i],amount=j.amount;
  call('finance','bill',i,{amount,penalty:i?0:4000,retention:amount*.05,reason:'Sample terms • 5% retention'+(i?'':' and ₹4,000 deduction for surface rectification')});
  call('finance','settle',i,{amount,bill:j.bill.id});
 };
 const sign=(i,action)=>vendor(action==='release'?i-1:i,'transfer',{i,action,from:jobs[i-1].uid,rev:jobs[i-1].history.length,checked:true,walk:{access:true,hazards:true,scope:true},note:action==='release'?'Crew cleared and surface checked.':'Access checked and accepted.'});
 frame('Project Manager','One road, three contracts','The asphalt crew holds A1. Resurfacing is 60% complete. Markings and footpath reinstatement must wait for clearance.');
 vendor(1,'accept');vendor(2,'accept');vendor(1,'start');
 frame('Clear Line','Early start blocked','The second vendor accepted the work. The system still refuses access while the first crew holds A1.',1);
 vendor(0,'extension',{days,photo:'illustration',consent:true,reason:'Rain stopped the roller. Allow the base to dry.'});
 const preview=extensionPlan(p,z,jobs[0],days);
 frame('Harbour Roads','Rain delay reported','The requested '+days+' extra days would move '+(preview.moves.length-1)+' dependent bookings. Existing dates stay in force until approval.');
 const baseline=structuredClone(p);
 call('admin','approveDelay',0,{preview,requestId:jobs[0].extensions[0].id,finding:'Weather log reviewed.'});
 assignmentChanges(p,baseline,{op:'approveDelay'});
 frame('Project Manager','Dependent dates updated','The manager accepted the extension. Both following activities moved automatically, preserving their original durations.');
 vendor(1,'accept');vendor(2,'accept');
 submit(0,true);
 frame('Harbour Roads','Three stages submitted','The final view is blurry. Even with a good average, a stage below 60 prevents approval. These are simulated image measurements.');
 call('inspector','return',0,{rev:1,reason:'Replace the blurred after photo and resubmit the surface test.'});
 frame('Inspector','Rework required','The first revision stays in the audit record. The zone and payment remain locked.');
 submit(0);verify(0);
 frame('Inspector','Second revision verified','The new photos pass screening. The inspector checks safety and records 97% compaction against the 95% minimum.');
 call('citizen','report',0,{reason:'Loose asphalt near the kerb.'});
 call('finance','settle',0,{amount:jobs[0].amount});
 frame('Citizen and Finance','Complaint blocks settlement','A resident reports loose material. The open investigation prevents settlement and handover.');
 call('inspector','resolve',0,{n:0,finding:'Walked the kerb with the crew. Sweeping debris removed. Surface intact.'});
 sign(1,'release');
 frame('Harbour Roads','Outgoing crew releases A1','The inspector closes the complaint after a site walk. Harbour Roads records the condition. Clear Line must still accept.');
 sign(1,'receive');
 frame('Clear Line','Joint handover signed','The receiving crew confirms access and hazards. The signed certificate identifies the verified revision.',1);
 call('finance','fund',0,{amount:400000,reason:'Demo project budget'});pay(0);
 frame('Finance','First payout recorded','₹2,40,000 gross less ₹4,000 in deductions and ₹12,000 retained gives ₹2,24,000 net. No money moves.');
 vendor(1,'start');submit(1);verify(1);sign(2,'release');sign(2,'receive');pay(1);
 frame('Inspector and Finance','Markings verified','The inspector records 110 mm against the 100 mm minimum. Fort Civil accepts the site. The second invoice settles.',1);
 vendor(2,'start');submit(2);verify(2);pay(2);
 frame('Fort Civil','Footpath reinstated','The crew completes the final package. All three milestones are signed off. Finance keeps 5% in reserve.',2);
 jobs.forEach(j=>call('finance','retention',j.i,{reason:'Simulated warranty review complete.'}));
 frame('Finance','Project reconciled','After a simulated warranty review, retained amounts are released. ₹3,56,000 paid plus ₹44,000 available matches the original deposit.',2);
 return {frames,days};
}

// Client visual signatures are advisory. Preserve exact hash rejection in checkBundle.
function priorMatches(p,r){
 if(r.illustrated)return [];
 const flags=[];
 for(const [stage,q] of r.quality.entries()){
  if(Math.max(...q.grid)-Math.min(...q.grid)<30)continue;
  let found=false;
  for(const site of p.zones)for(const job of site.jobs)for(const rev of job.history){
   if(found||rev.illustrated||!rev.quality)continue;
   for(const [k,prev] of rev.quality.entries()){
    if(!prev.signature||prev.grid?.length!==64)continue;
    const bits=[...prev.signature].filter((v,i)=>v!==q.signature[i]).length;
    const delta=q.grid.reduce((n,v,i)=>n+Math.abs(v-prev.grid[i]),0)/64;
    if(bits<=4&&delta<8){
     flags.push(['Before','During','After'][stage]+' resembles '+site.code+' activity '+(job.i+1)+' R'+rev.rev+' '+['before','during','after'][k]+'.');found=true;break;
    }
   }
  }
 }
 return flags;
}
