// The browser sends commands. Shared state, role checks and revision numbers live here.
const roles=['admin','vendora','vendorb','vendorc','inspector','citizen','finance'];
const labels=['Project Manager','Vendor A','Vendor B','Vendor C','Inspector','Citizen','Finance'];
const work=['Utility trenching','Road resurfacing','Road markings'];
const checks=[['Trench measurements match the work plan','Utility inspection records reviewed'],['Surface level and finish inspected','Compaction test records reviewed'],['Line alignment checked on site','Marking width and spacing confirmed']];
const now=()=>new Date().toISOString();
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
function zoneOf(raw){
 const code=str(raw.code,4);
 check(/^[A-Z0-9]+$/.test(code));
 const z={code,name:str(raw.name,32),lat:number(raw.lat,-85,85),lon:number(raw.lon,-180,180),radius:number(raw.radius,5,5000),strict:!!raw.strict,reports:[],jobs:[]};
 check(Array.isArray(raw.jobs)&&raw.jobs.length===3);
 for(let i=0;i<3;i++){
  const j=raw.jobs[i];
  check(Array.isArray(j.needs)&&j.needs.length<=i&&j.needs.every(n=>Number.isInteger(n)&&n>=0&&n<i),'Invalid prerequisites.');
  z.jobs.push({i,name:work[i],short:['trenching','resurfacing','markings'][i],checks:checks[i],vendor:str(j.vendor,28),site:code,...readWindow(j),
   minimum:number(j.minimum,0.01,i===1?100:1000000),needs:[...new Set(j.needs)],spec:str(j.spec,150),state:'Unscheduled',history:[],paid:false});
 }
 validateWindows(z.jobs);
 check(new Set(z.jobs.map(j=>j.vendor.toLowerCase())).size>=2,'Two independent vendors are required.');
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
 const held=o=>z.reports.filter(r=>r.i===o.i&&!r.closed);
 const needs=o=>o.needs.some(k=>jobs[k].state!=='Verified'||needs(jobs[k]));
 const actor=labels[roles.indexOf(role)];
 function audit(stage,reason,target=j){
  p.events.push({stage,at:now(),actor,scope:z.code+(target?' · '+target.vendor+' · '+target.name:''),reason});
  return reason;
 }
 const allow=required=>check(role===required,'This invitation does not authorize that action.',403);
 const vendor=()=>{check(j);allow('vendor'+'abc'[j.i]);};
 switch(b.op){
 case 'plan':{
  allow('admin');const n=zoneOf(b.plan);dailyHours(p,n);
  if(b.mode==='edit'){
   check(!jobs.some(assigned),'Schedule already active.');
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
  let changed=0;
  const revised=new Set();
  if(jobs.some(assigned)&&!p.rehearsal)check(typeof b.reason==='string'&&b.reason.trim(),'Enter the reason for changing the work schedule.');
  const explanation=jobs.some(assigned)&&!p.rehearsal?str(b.reason,300):'';
  for(const o of jobs){
   const w=b.windows[o.i];
   if(!['Scheduled','Unscheduled'].includes(o.state)){
    check(w===null,'Work already started. Only upcoming assignments can move.');continue;
   }
   const old=windowLabel(o);
   Object.assign(o,readWindow(w));
   if(windowLabel(o)!==old){
    revised.add(o.i);audit('Schedule updated',old+' → '+windowLabel(o)+(explanation?' · '+explanation:''),o);changed++;
   }
  }
  validateWindows(jobs);dailyHours(p,z);
  if(jobs.some(assigned))validateRelease(p,jobs,istMinute(),revised);
  check(jobs.some(o=>['Scheduled','Unscheduled'].includes(o.state)),'All work has started.');
  return (changed?'Vendor dates saved.':'Schedule unchanged.')+(jobs.some(assigned)?'':' Schedule the vendors to activate the work.');
 }
 case 'schedule':
  allow('admin');check(!jobs.some(assigned),'Zone already scheduled.');
  validateWindows(jobs);dailyHours(p,z);validateRelease(p,jobs,istMinute());
  for(const o of jobs){o.state='Scheduled';audit('Allocated',windowLabel(o)+' · '+z.name,o);}
  return 'All three crews scheduled on '+z.code+'.';
 case 'conflict':
  allow('admin');check(jobs.every(assigned));return audit('Allocation refused',jobs[0].vendor+' holds '+windowLabel(jobs[0])+' on '+z.code+'.',jobs[1]);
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
  const r=evidence(b,j,z,photos);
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
   number(b.value,j.minimum,j.i===1?100:1000000);
   r.value=b.value;r.reason=j.checks.join(' · ')+' · '+j.spec+' · '+b.value+[' mm','%',' mm'][j.i];
  }else r.reason=str(b.reason,600);
  j.state=ok?'Verified':'Rework';j.correction=ok?'':r.reason;
  r.decision=now();r.by=actor;r.outcome=ok?'Verified':'Returned for rework';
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
 case 'fix':case 'resolve':{
  allow('inspector');const r=z.reports[b.n];check(Number.isInteger(b.n)&&r&&!r.closed&&!r.repair,'This report is no longer open.');
  const o=jobs[r.i];r.finding=str(b.finding,600);
  if(b.op==='fix'){
   check(o.state!=='In review'&&!jobs.some(a=>a!==o&&occupies(a)),'Another review or active crew occupies this zone. The hold remains.');
   r.repair=true;o.state='Rework';o.correction=[o.correction,r.finding].filter(Boolean).join(' · ');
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


async function tokens(id,secret){
 return Object.fromEntries(await Promise.all(roles.map(async r=>[r,id+'.'+r+'.'+await keyFor(secret,r)])));
}
async function response(p,version,role,message='',secret=null){
 p.clock=istMinute();
 if(role==='citizen'||role.startsWith('vendor'))p.events=[];
 for(const z of p.zones){
  if(role==='citizen')z.reports=z.reports.map(({id,i,closed,repair,reason})=>({id,i,closed,repair,reason}));
  if(role.startsWith('vendor'))z.reports=[];
  for(const j of z.jobs){
   const own=role==='vendor'+'abc'[j.i];
   j.phase=phase(p,j,p.clock);
   if(!own&&!['admin','inspector'].includes(role))delete j.updates;
   if(role==='citizen'){
    j.reportable=j.state==='Verified'&&!j.paid;
    j.vendor='Vendor '+'ABC'[j.i];delete j.spec;delete j.minimum;
   }
   if(role==='citizen'||role.startsWith('vendor'))delete j.paid;
   if(!own&&role!=='inspector'){
    if(role==='citizen'||role.startsWith('vendor')){j.history=[];delete j.correction;}
    else for(const r of j.history){delete r.images;delete r.quality;delete r.times;}
   }
  }
 }
 return json({project:p,version,role,message,links:role==='admin'&&secret?await tokens(p.id,secret):undefined});
}
export async function teamApi(request,db){
 try{
  check(request.method==='POST'&&request.headers.get('content-type')?.startsWith('application/json'),'Use JSON POST.',405);
  check(+request.headers.get('content-length')<1024000,'Upload is too large.',413);
  const b=await request.json();
  if(b.op==='create'){
   check(Array.isArray(b.zones)&&b.zones.length>=1&&b.zones.length<=2);
   const id=random(),secret=random(),p={id,...projectFields(b),rehearsal:b.rehearsal===true,daily:b.rehearsal!==true,zones:[],events:[]};
   for(const input of b.zones){const z=zoneOf(input);dailyHours(p,z);separated(p.zones,z);p.zones.push(z);}
   p.events.push({at:now(),stage:'Project created',scope:p.pin,actor:labels[0],reason:p.road+' · '+p.zones.length+' work zones · '+(p.rehearsal?'Rehearsal':'Field schedule · IST')});
   const keys=await tokens(id,secret),access={};
   for(const r of roles)access[r]=await hash(keys[r]);
   await db.prepare('INSERT INTO ip_team (id,version,access,data,updated_at) VALUES (?,1,?,?,?)').bind(id,JSON.stringify(access),JSON.stringify(p),now()).run();
   return response(p,1,'admin','Save your Project Manager link before signing out.',secret);
  }
  const key=request.headers.get('x-infra-key')||'', [id,role,secret]=key.split('.');
  const denied='Invalid project invitation. Ask the Project Manager for your role link.';
  check(/^[a-f0-9]{32}\.[a-z]{5,12}\.[a-f0-9]{32}$/.test(key)&&roles.includes(role),denied,401);
  const match=await db.prepare('SELECT access,version FROM ip_team WHERE id=?').bind(id).first();
  check(match&&JSON.parse(match.access)[role]===await hash(key),denied,401);
  if(b.op==='photo'){
   check(role==='inspector'||role.startsWith('vendor'),'Restricted evidence.',403);
   const photo=await db.prepare('SELECT slot,content FROM ip_photo WHERE id=? AND team=?').bind(str(b.image,32),id).first();
   check(photo&&(role==='inspector'||role==='vendor'+'abc'[photo.slot]),'Restricted evidence.',403);
   return json({content:photo.content});
  }
  if(b.op==='read'&&match.version===b.version&&b.clock===istMinute())return json({unchanged:true});
  const row=await db.prepare('SELECT data,version FROM ip_team WHERE id=?').bind(id).first(),p=JSON.parse(row.data);
  if(b.op==='read'&&row.version===b.version){
   const clock=istMinute();
   return json({unchanged:true,version:row.version,clock,phases:p.zones.map(z=>z.jobs.map(j=>phase(p,j,clock)))});
  }
  if(b.op==='read')return response(p,row.version,role,'',b.version?null:secret);
  const conflict='Someone else updated this project. Review the latest changes and try again.';
  check(row.version===b.version,conflict,409);
  const photos=[],message=apply(p,role,b,photos),data=JSON.stringify(p);
  check(new TextEncoder().encode(data).length<1800000,'Demo project capacity reached. Export the audit log.');
  const writes=[db.prepare('UPDATE ip_team SET data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(data,now(),id,row.version)];
  for(const f of photos)writes.push(db.prepare('INSERT INTO ip_photo (id,team,slot,content) SELECT ?,?,?,? WHERE changes()=1').bind(f.id,id,f.slot,f.content));
  const [changed]=await db.batch(writes);
  check(changed.meta.changes===1,conflict,409);
  return response(p,row.version+1,role,message);
 }catch(e){
  if(e.status)return json({error:e.message},e.status);
  if(e instanceof TypeError||e instanceof SyntaxError||e instanceof RangeError)return json({error:'Invalid request. Check the project fields and try again.'},400);
  console.error('Team storage failure',e.name);
  return json({error:'Project storage unavailable. Please retry.'},503);
 }
}

