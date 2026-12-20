import {fixture} from './device.mjs';
import {teamApi} from '../worker/team.js';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const env={};
// Independent scenarios reuse the same GPS location with unfinished jobs.
let db;
function freshDatabase(){
 db?.close();
 db=new DatabaseSync(':memory:');
 db.exec(fs.readFileSync('./drizzle/0000_team.sql','utf8'));
 db.exec(fs.readFileSync('./drizzle/0001_vendor.sql','utf8'));
}
freshDatabase();
const shim={prepare(q){return {bind(...values){const stmt=db.prepare(q);return {first(){return stmt.get(...values)},run(){return {meta:stmt.run(...values)}}}}}},batch(a){return a.map(s=>s.run())}};
let version=1,keys={};
async function send(r,op,data={},status=200){
 const res=await teamApi(new Request('https://test/api/team',{method:'POST',headers:{'content-type':'application/json','x-infra-key':keys[r]||'unknown'},body:JSON.stringify({op,zone:'A1',version,...data})}),shim,env);
 const obj=await res.json();assert.equal(res.status,status,[op,r,obj.error].join(' '));if(obj.version)version=obj.version;return obj;
}
async function handover(a,b,i=1){
 const res=await send('admin','read',{version:0}),t=res.project.zones[0].handover.find(t=>t.uid===res.project.zones[0].jobs[i].uid);
 const info={i,from:t.from,rev:t.rev,note:'Walk completed, safe access',checked:true,walk:{access:true,hazards:true,scope:true},geo:gps()};
 await send(a,'transfer',{...info,action:'release'});
 return send(b,'transfer',{...info,action:'receive'});
}
async function invoice(i=0,amount=45000,penalty=0,retention=0){
 const draft=await send('finance','bill',{i,amount,penalty,retention,reason:'Trial contract'});
 const bill=draft.project.zones[0].jobs[i].bill.id;
 await send('finance','settle',{i,amount,bill},400);
 assert.equal(draft.project.zones[0].jobs[i].authorization.status,'Funding needed');
 const funded=await send('finance','fund',{amount,reason:'Demo balance'});
 const auth=funded.project.zones[0].jobs[i].authorization;
 assert.equal(auth.status,'Authorized');
 assert.equal(auth.reference,'SIM-'+bill);
 assert.equal(auth.net,amount-penalty-retention);
 assert.ok(auth.score>=85);
 return {i,amount,bill};
}
const zone={code:'A1',name:'Test zone',lat:10,lon:70,radius:75,jobs:[0,1,2].map(i=>({startDate:'2026-12-17',endDate:'2026-12-17',start:'1'+i+':00',end:'1'+(i+1)+':00',amount:45000,vendor:'Company '+i,needs:i?[i-1]:[],minimum:10,spec:'Test check'}))};
const created=await send('','create',{rehearsal:true,pin:'400001',name:'test',road:'test',zones:[zone]});
keys=created.links;
for(const r of Object.keys(keys)){
 const obj=await send(r,'read',{version:0});
 assert.equal(obj.role,r);assert.equal(!!obj.links,r==='admin');
}
await send('unknown','read',{},401);
await send('vendora','schedule',{},403);
await send('admin','plan',{mode:'add',plan:{...zone,code:'A2'}},400);
// Adjacent jobs can meet at the exact handover time.
await send('admin','schedule');
const windows=[{startDate:'2026-12-30',endDate:'2027-01-01',start:'11:00',end:'08:00'},
 {startDate:'2027-01-02',endDate:'2027-01-02',start:'09:00',end:'17:00'},
 {startDate:'2027-01-03',endDate:'2027-01-03',start:'09:00',end:'17:00'}];
await send('vendora','dates',{windows},403);
for(const issue of [{endDate:'2026-02-30'},{endDate:'2026-12-29'},{endDate:'2027-01-02',end:'09:01'},{startDate:'2027-01-04',endDate:'2027-01-05'},{startDate:'2027-01-01',end:'11:00'}]){
 await send('admin','dates',{windows:[{...windows[0],...issue},...windows.slice(1)]},400);
}
const updated=await send('admin','dates',{windows});
assert.match(updated.project.events.at(-3).reason,/3 days/);
const synced=await send('vendora','read',{version:0});
assert.equal(synced.project.zones[0].jobs[0].endDate,'2027-01-01');
await send('admin','conflict',{version:1},409);
await send('vendora','accept',{i:0});await send('vendorb','accept',{i:1});
await send('vendorb','start',{i:0},403);
assert.match((await send('vendorb','start',{i:1})).message,/cannot start/);
const same=version;
const race=await Promise.allSettled([send('vendora','start',{i:0,version:same}),send('vendora','start',{i:0,version:same})]);
assert.equal(race.filter(o=>o.status==='fulfilled').length,1);
assert.match(race.find(o=>o.status==='rejected').reason.message,/Someone else updated/);
await send('admin','dates',{windows},400);
const moved=await send('admin','dates',{windows:[null,windows[1],{...windows[2],endDate:'2027-01-06'}]});
assert.equal(moved.project.zones[0].jobs[0].state,'Active');
assert.equal(moved.project.zones[0].jobs[2].endDate,'2027-01-06');
console.log('PASS consecutive days, adjacent shifts, year boundary, validation, dependencies, role controls, rescheduling upcoming jobs and locking active jobs');
const evidence={images:['a','b','c'].map(s=>'data:image/jpeg;base64,/9j/'+s),times:Array(3).fill(new Date().toISOString()),quality:[0,1,2].map(i=>({note:'Usable contrast',mean:110+i*15,contrast:40,focus:350,width:640,height:480,grid:Array(64).fill(110+i*15),signature:'01'.repeat(32)})),results:[[],[],[]]};
await send('vendora','submit',{i:0,evidence},400);
evidence.consent=true;
const gps=()=>({lat:10,lon:70,accuracy:7,at:new Date(Date.now()).toISOString()});
async function sealed(role,i=0){
 const stamps=[];
 for(const [side,src] of evidence.images.entries()){
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src))).toString('hex');
  stamps.push(await send(role,'capture',{i,side,digest,geo:gps()}));
 }
 return {...evidence,geo:gps(),stamps};
}
const shovel={label:'shovel',score:.42,x:40,y:30,r:88,b:60};
for(const invalid of [[[]],[[{...shovel,label:'worker'}],[],[]],[[{...shovel,b:1}],[],[]],[[{...shovel,score:.01}],[],[]]]){
 await send('vendora','submit',{i:0,evidence:{...evidence,tools:invalid}},400);
}
const submission=await send('vendora','submit',{i:0,evidence:{...evidence,tools:[[shovel],[],[]]}});
assert.deepEqual(submission.project.zones[0].jobs[0].history[0].tools[0],[shovel]);
for(const reader of ['inspector','admin','finance']){
 const entry=(await send(reader,'read',{version:0})).project.zones[0].jobs[0].history[0];
 assert.deepEqual(entry.tools,reader==='inspector'?[[shovel],[],[]]:undefined);
}
console.log('PASS three-stage tool validation, inspector visibility and restricted role privacy.');
const image=submission.project.zones[0].jobs[0].history[0].images[2];
assert.equal((await send('inspector','photo',{image})).content,evidence.images[2]);
for(const r of ['admin','finance','citizen','vendorb','vendorc'])await send(r,'photo',{image},403);
const citizen=await send('citizen','read',{version:0});
assert.equal(citizen.project.zones[0].jobs[0].history.length,0);
await send('vendora','verify',{i:0},403);
await send('inspector','verify',{i:0,rev:1,checks:true,safety:true,value:2},400);
await send('inspector','verify',{i:0,rev:1,checks:true,safety:true,value:11});
assert.equal((await send('finance','read',{version:0})).project.zones[0].jobs[0].authorization.status,'Invoice needed');
await send('citizen','report',{i:0,reason:'Uneven'});
assert.equal((await send('finance','read',{version:0})).project.zones[0].jobs[0].authorization.status,'Report hold');
assert.equal((await send('citizen','read',{version:0})).project.zones[0].jobs[0].authorization,undefined);
assert.match((await send('finance','settle',{i:0,amount:45000})).message,/hold/);
await send('inspector','resolve',{n:0,finding:'Inspected'});
assert.match((await send('finance','settle',await invoice())).message,/No funds/);
assert.match((await send('finance','settle',{i:0,amount:45000})).message,/Duplicate/);
{
 const j=(await send('finance','read',{version:0})).project.zones[0].jobs[0];
 const input={i:0,ref:j.receipt.ref,amount:1,destination:'acct_wrong'};
 await send('citizen','sandbox',input,403);
 env.IP_TEST_ACCOUNTS=JSON.stringify({[created.project.id]:{vendora:'acct_Example'}});
 env.IP_STRIPE_TEST_KEY='sk_live_invalid';
 await send('finance','sandbox',input,503);
 const saved=globalThis.fetch;
 let calls=0,key;
 try{
  env.IP_STRIPE_TEST_KEY='sk_test_fixture';
  globalThis.fetch=async(url,req)=>{
   calls++;
   assert.equal(url,'https://api.stripe.com/v1/transfers');
   assert.equal(req.body.get('amount'),'4500000');
   assert.equal(req.body.get('destination'),'acct_Example');
   key??=req.headers['Idempotency-Key'];
   assert.equal(req.headers['Idempotency-Key'],key);
   return Response.json({object:'transfer',id:'tr_Test',livemode:calls===1,destination:'acct_Example',currency:'inr',amount:4500000});
  };
  await send('finance','sandbox',input,502);
  const result=await send('finance','sandbox',input);
  assert.equal(result.project.zones[0].jobs[0].receipt.sandbox.id,'tr_Test');
  await send('finance','sandbox',input);
  assert.equal(calls,2);
 }finally{globalThis.fetch=saved;delete env.IP_STRIPE_TEST_KEY;delete env.IP_TEST_ACCOUNTS}
 console.log('PASS sandbox permissions, live-mode rejection, server payment amount, duplicate protection and retry');
}

assert.match((await send('vendorb','start',{i:1})).message,/handover/);
await handover('vendora','vendorb');
assert.match((await send('vendorb','start',{i:1})).message,/exclusive access/);
console.log('PASS all 7 roles, missing or wrong access, map conflict, stale writes, concurrent start, photo permissions and consent, measurements, complaint hold, settlement and handover')

// Exercise actual gates using a fixed server clock. The request never supplies the clock.
const realNow=Date.now;
const setClock=ist=>{Date.now=()=>Date.parse(ist+':00+05:30');};
try{
 setClock('2026-12-16T11:00');
 const liveZone=structuredClone(zone);
 for(const [i,j] of liveZone.jobs.entries()){
  j.start='08:00';j.end='17:00';
  j.startDate=['2026-12-17','2026-12-20','2026-12-21'][i];
  j.endDate=['2026-12-19','2026-12-20','2026-12-21'][i];
 }
 const live=await send('','create',{pin:'400001',name:'Field test',road:'test',zones:[liveZone]});
 keys=live.links;
 assert.equal(live.project.rehearsal,false);
 assert.equal(live.project.zones[0].jobs[0].phase,'Upcoming');
 await send('admin','schedule');
await send('vendora','accept',{i:0});await send('vendorb','accept',{i:1});
 const early=await send('vendora','start',{geo:gps(),i:0,rehearsal:true,clock:'2026-12-17T10:00'});
 assert.equal(early.project.zones[0].jobs[0].state,'Scheduled');
 assert.match(early.message,/still ahead/);
 setClock('2026-12-17T17:00');
 assert.match((await send('vendora','start',{geo:gps(),i:0})).message,/Outside daily/);
 setClock('2026-12-18T08:00');
 assert.equal((await send('vendora','read')).phases[0][0],'Open');
 assert.equal((await send('vendora','start',{geo:gps(),i:0})).project.zones[0].jobs[0].state,'Active');
 await send('vendorb','progress',{i:0,note:'Example',percent:50},403);
 await send('vendora','progress',{i:0,note:'Example',percent:101},400);
 await send('vendora','progress',{i:0,note:'Waiting on clearance',delay:true,percent:60});
 const seen=await send('admin','read',{version:0});
 assert.equal(seen.project.zones[0].jobs[0].updates[0].delay,true);
 assert.equal((await send('citizen','read',{version:0})).project.zones[0].jobs[0].updates,undefined);
 await send('vendora','submit',{i:0,evidence:{...evidence,images:Array(3).fill('illustration')}},400);
 setClock('2026-12-19T17:00');
 assert.equal((await send('vendora','submit',{i:0,evidence:await sealed('vendora')})).project.zones[0].jobs[0].history[0].late,true);
 setClock('2026-12-20T09:00');
 assert.match((await send('vendorb','start',{geo:gps(),i:1})).message,/inspector/);
 await send('inspector','verify',{i:0,rev:1,checks:true,safety:true,value:11});
 setClock('2026-12-20T17:00');
 assert.match((await send('vendorb','start',{geo:gps(),i:1})).message,/closed/);
 const revised=[null,{...liveZone.jobs[1],end:'18:00'},liveZone.jobs[2]];
 await send('admin','dates',{windows:revised},400);
 await send('admin','dates',{windows:revised,reason:'Delayed site handover'});
await send('vendorb','accept',{i:1});
 await handover('vendora','vendorb');
 assert.match((await send('vendorb','start',{geo:gps(),i:1})).message,/exclusive access/);
 const late=await send('','create',{pin:'400001',name:'Late test',road:'test',zones:[liveZone]});
 keys=late.links;
 await send('admin','schedule',{},400);
 console.log('PASS IST boundaries, spoofed clock ignored, shifts, delay logs, photo policy, late evidence, expired starts and reschedule.');
}finally{Date.now=realNow;}

// Variable-length roster. No credential values appear in test output.
const emptyZone={...zone,jobs:[]};
const newTeam=await send('','create',{pin:'400001',name:'New project',road:'Test',rehearsal:true,zones:[emptyZone,{...emptyZone,code:'A2',lat:9}]});
keys=newTeam.links;
assert.equal(Object.keys(keys).length,4);
await send('admin','schedule',{},400);
const makeWork=(i,vendorId)=>({vendorId,amount:45000,name:'Activity '+i,needs:[],spec:'Verify measurement',minimum:125,metric:'Installed length',unit:'m',startDate:new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),endDate:new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),start:'08:00',end:'17:00'});
const vendorIds=[];
for(let i=0;i<9;i++){
 const result=await send('admin','assign',{work:{...makeWork(i),newVendor:'Crew '+i}});
 const v=result.project.vendors.at(-1);
 assert.equal(result.project.zones[0].jobs.length,i+1);
 assert.equal(result.project.zones[0].jobs[i].vendorId,v.id);
 vendorIds.push(v.id);
 if(i>0)assert.equal(keys[vendorIds[0]],result.links[vendorIds[0]]);
 keys=result.links;
}
const fourth=vendorIds[3],fifth=vendorIds[4];
await send('admin','vendorAdd',{name:'CREW 0'},400);
const spare=await send('admin','vendorAdd',{name:'Spare crew'});
const spareId=spare.project.vendors.at(-1).id;
keys=spare.links;
await send('admin','vendorRemove',{vendorId:spareId});
await send(spareId,'read',{version:0},401);
await send('admin','vendorRemove',{vendorId:fourth},400);
await send(fourth,'assign',{work:makeWork(10,fourth)},403);
await send('admin','assign',{work:makeWork(2,fourth)},400);
await send('admin','assign',{work:{...makeWork(9,fourth),needs:[3,8]}});
await send('admin','assign',{zone:'A2',work:makeWork(0,fourth)});
await send('admin','unassign',{i:8},400);
await send('admin','schedule');
await send('admin','assign',{i:4,work:makeWork(4,fourth),reason:'Crew availability'});
await send(fifth,'start',{i:4},403);
await send('admin','assign',{work:makeWork(11,fourth)});
await send(fourth,'accept',{i:4});
const start4=await send(fourth,'start',{i:4});
assert.equal(start4.project.zones[0].jobs[10].state,'Scheduled');
assert.equal(start4.project.zones[1].jobs[0].vendorId,fourth);
await send('admin','unassign',{i:4,reason:'test'},400);
await send('admin','assign',{i:4,work:makeWork(4,fifth),reason:'test'},400);
const evidence4=await send(fourth,'submit',{i:4,evidence});
const img4=evidence4.project.zones[0].jobs[4].history[0].images[1];
await send(fifth,'photo',{image:img4},403);
await send(fourth,'photo',{image:img4});
await send('admin','unassign',{i:0,reason:'Scope change'});
await send(fourth,'photo',{image:img4});
await send(vendorIds[2],'photo',{image:img4},403);
const verified4=await send('inspector','verify',{i:3,rev:1,checks:true,safety:true,value:130});
assert.match(verified4.project.zones[0].jobs[3].history[0].reason,/130 m/);
assert.equal((await send('citizen','read',{version:0})).project.vendors.length,0);
await send('citizen','report',{i:3,reason:'Inspect'});
assert.match((await send('finance','settle',{i:3,amount:45000})).message,/hold/);
await send('inspector','resolve',{n:0,finding:'Cleared'});
await send('finance','settle',await invoice(3));
console.log('PASS blank project, 9+ vendors, 11 assignments, multiple zones, reused links, reassignment, access revocation, photo isolation, custom measurement, reports and finance.');
// Old three-slot records should retain the same seven existing invitations.
const starter=await send('','create',{pin:'400001',name:'Migration',road:'Test',rehearsal:true,zones:[zone]});
keys=starter.links;
const before=db.prepare('SELECT data FROM ip_team WHERE id=?').get(starter.project.id);
const legacy=JSON.parse(before.data);delete legacy.vendors;
for(const j of legacy.zones[0].jobs){delete j.uid;delete j.vendorId;delete j.unit;delete j.metric;}
db.prepare('UPDATE ip_team SET data=? WHERE id=?').run(JSON.stringify(legacy),legacy.id);
const upgraded=await send('admin','read',{version:0});
assert.ok(Object.keys(keys).every(id=>keys[id]===upgraded.links[id]));
assert.equal(upgraded.project.vendors.length,3);
await send('admin','assign',{work:{...makeWork(20),newVendor:'Fourth crew'}});
await send('admin','schedule');
await send('vendora','accept',{i:0});
await send('vendora','start',{i:0});
console.log('PASS legacy credentials and roster migration.');

const rename=await send('admin','vendorRename',{vendorId:'vendora',name:'Named supplier'});
assert.equal(rename.project.zones[0].jobs[0].vendor,'Named supplier');
assert.equal((await send('vendora','read',{version:0})).project.vendors[0].name,'Named supplier');
console.log('PASS renamed vendor keeps existing access.');

const trial=await send('','create',{pin:'400001',name:'Public trial',road:'Road',rehearsal:true,zones:[{...zone,jobs:[zone.jobs[0]]}]});
keys=trial.links;
const scheduled=await send('admin','schedule');
const {board,id:pid,zones:[first]}=scheduled.project;
const publicArgs={id:pid,key:board.key,area:first.qr,uid:first.jobs[0].uid,rev:0};
const visit=(op,args={},status)=>send('anonymous',op,{...publicArgs,...args},status);
await visit('publicView',{key:keys.citizen},404);
await send('citizen','publish',{},403);
const viewPublic=await visit('publicView');
assert.equal(viewPublic.zones[0].jobs[0].vendor,undefined);
assert.equal(viewPublic.events,undefined);
assert.equal(viewPublic.links,undefined);
await send('vendora','accept',{i:0});
await send('vendora','start',{i:0});
await send('vendora','submit',{i:0,evidence});
publicArgs.rev=1;
await send('inspector','verify',{i:0,rev:1,value:10,checks:true,safety:true,approvedPublic:true});
await visit('publicPhotos',{},403);
const issue={...await visit('publicCode'),category:'Damage',reason:'Damaged at west side',geo:{lat:10,lon:70,accuracy:5},photo:evidence.images[0]};
await visit('publicReport',{...issue,code:'000000'},403);
await visit('publicReport',issue,400);
issue.consent=true;
const receipt=await visit('publicReport',issue);
await visit('publicReport',issue,409);
await visit('publicReport',{...issue,...await visit('publicCode')},409);
await visit('publicTrack',{ticket:'missing'},404);
assert.equal((await visit('publicTrack',{ticket:receipt.ticket})).id,receipt.id);
const readAs=async role=>(await send(role,'read',{version:0})).project.zones[0].reports;
const [qrReport]=await readAs('inspector');
assert.equal(qrReport.location.near,true);
assert.equal(qrReport.location.lat,undefined);
assert.equal(qrReport.hold,undefined);
assert.equal(qrReport.ticket,undefined);
{
 const comparison={i:0,n:qrReport.n,rev:1,change:6,dark:2,note:'Shadow confirmed during site walk',objects:'person 1 to 0'};
 await send('admin','compareReport',comparison,403);
 await send('inspector','compareReport',{...comparison,rev:3},400);
 await send('inspector','compareReport',{...comparison,dark:65},400);
 await send('inspector','compareReport',comparison);
 assert.equal((await readAs('admin'))[0].comparisons[0].note,comparison.note);
 assert.equal((await readAs('finance'))[0].comparisons,undefined);
 assert.equal((await readAs('inspector'))[0].closed,undefined);
}
assert.equal((await readAs('finance'))[0].reason,undefined);
assert.equal((await readAs('admin'))[0].photo,undefined);
assert.equal((await readAs('citizen')).length,0);
assert.equal((await visit('publicView')).zones[0].reports,undefined);
assert.equal((await send('inspector','photo',{image:qrReport.photo})).content,issue.photo);
await send('vendora','photo',{image:qrReport.photo},403);
await send('admin','triage',{n:0},403);
await send('inspector','triage',{n:0});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).hold);
assert.equal((await send('finance','settle',{i:0,amount:45000})).project.zones[0].jobs[0].paid,false);
await send('inspector','fix',{n:0,finding:'Repair west side.'});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).ordered);
await send('vendora','submit',{i:0,evidence},400);
const repaired=evidence.images.map(img=>img+'zzz');
await send('vendora','submit',{i:0,evidence:{...evidence,images:repaired,sharePublic:true}});
await visit('publicPhotos',{},409);
publicArgs.rev=2;
await visit('publicPhotos',{},403);
await send('inspector','verify',{i:0,rev:2,value:10,checks:true,safety:true,approvedPublic:true});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).closed);
const pair=await visit('publicPhotos');
assert.deepEqual(pair.images,[repaired[0],repaired[2]]);
await visit('publicFeedback',{ticket:receipt.ticket,answer:'recheck',note:'Still a loose edge'});
assert.equal((await visit('publicTrack',{ticket:receipt.ticket})).escalated,true);
await send('inspector','read',{version:0});
await send('inspector','resolve',{n:0,finding:'Edge inspected again'});
await visit('publicFeedback',{ticket:receipt.ticket,answer:'resolved',note:'thanks'},409);
assert.ok((await send('finance','settle',await invoice())).project.zones[0].jobs[0].paid);
const clock=Date.now;
try{
 const expired=await visit('publicCode');
 Date.now=()=>clock()+86400000*2;
 assert.equal((await visit('publicView')).status,'Warranty');
 await visit('publicReport',{...issue,...expired},403);
 const later=await visit('publicReport',{...issue,...await visit('publicCode')});
 Date.now=()=>clock()+86400000*5;
 assert.equal((await visit('publicTrack',{ticket:later.ticket})).escalated,true);
 await readAs('inspector');
 await send('inspector','resolve',{n:1,finding:'Checked.'});
 const published=await send('admin','publish',{settings:{days:1,contractors:true}});
 assert.equal(published.project.board.key,board.key);
 assert.equal(published.project.zones[0].qr,first.qr);
 assert.equal((await visit('publicView')).status,'Archived');
 await visit('publicCode',{},403);
 assert.ok((await visit('publicTrack',{ticket:later.ticket})).closed);
}finally{Date.now=clock;}
console.log('PASS public projection, OTP expiry and replay, duplicate reporting, privacy, investigation, hold, rework, approved photos, warranty and archive.');

const custom={pin:'400001',name:'Drain network',road:'Example',rehearsal:true,zones:[emptyZone,{...emptyZone,code:'A2',lat:9}]};
const vendors=Array.from({length:6},(_,i)=>({name:'Company '+i,scope:'Scope '+i}));
await send('','create',{...custom,vendors:[...vendors,{name:' company 2 '}]},400);
const customStart=await send('','create',{...custom,vendors});
keys=customStart.links;
assert.equal(customStart.project.vendors.length,6);
assert.equal(customStart.project.zones[0].jobs.length,0);
const lead=customStart.project.vendors[2].id;
const own=(await send(lead,'read',{version:0})).project.vendors;
assert.equal(own.length,1);assert.equal(own[0].scope,'Scope 2');
const extras=[{name:'Drainage crew',scope:'Drain lining'},{name:'Survey crew'}];
await send(lead,'vendorAdd',{vendors:extras},403);
await send('admin','vendorAdd',{vendors:[...extras,...vendors]},400);
assert.equal((await send('admin','read',{version:0})).project.vendors.length,6);
await send('admin','assign',{work:makeWork(0,lead)});
await send('admin','schedule');
const more=await send('admin','vendorAdd',{vendors:extras});
assert.equal(more.project.vendors.length,8);
assert.equal(keys[lead],more.links[lead]);keys=more.links;
const drainage=more.project.vendors[6].id;
await send('admin','assign',{work:{...makeWork(1,drainage),needs:[0]}});
await send('admin','assign',{zone:'A2',work:makeWork(0,drainage)});
await send('admin','vendorRename',{vendorId:drainage,name:'Drainage crew',scope:'Roadside drains'});
const scopedResult=(await send(drainage,'read',{version:0})).project;
assert.equal(scopedResult.vendors[0].scope,'Roadside drains');
assert.equal(scopedResult.zones[0].jobs[1].name,'Activity 1');
assert.equal(scopedResult.zones[1].jobs[0].vendorId,drainage);
assert.equal((await send('finance','read',{version:0})).project.vendors[6].scope,undefined);
console.log('PASS custom project roster, manager-only bulk additions, duplicate rollback, stable invites, scope changes and cross-zone assignments.');

{
 const row=(name,startDate,days,needs=[],zone='A1')=>({name,scope:name,work:{name:'Work '+name,zone,startDate,days,needs,auto:!!needs.length}});
 const first='2027-12-30';
 const getDates=result=>result.project.zones[0].jobs.map(j=>[j.startDate,j.endDate]);
 const batch=[row('Dig',first,3),row('Install',first,2,[0]),row('Pave',first,1,[0,1]),row('West',first,3,[],'A2')];
 const planned=await send('','create',{...custom,vendors:batch});keys=planned.links;
 assert.deepEqual(getDates(planned),[[first,'2028-01-01'],['2028-01-02','2028-01-03'],['2028-01-04','2028-01-04']]);
 assert.equal(planned.project.zones[1].jobs[0].startDate,first);
 const windows=planned.project.zones[0].jobs.map(j=>({...j}));
 windows[0].endDate='2028-01-03';
 const revised=await send('admin','dates',{windows});
 assert.deepEqual(getDates(revised).slice(1),[['2028-01-04','2028-01-05'],['2028-01-06','2028-01-06']]);
 const shortened=await send('admin','assign',{i:0,work:{...windows[0],endDate:first}});
 assert.deepEqual(getDates(shortened).slice(1),[['2027-12-31','2028-01-01'],['2028-01-02','2028-01-02']]);
 await send('admin','schedule');
 await send('admin','vendorAdd',{vendors:[row('New',first,5,[0]),row('Duplicate date',first,1)]},400);
 await send('admin','vendorAdd',{vendors:[row('Bad',first,1.5,[2])]},400);
 await send('admin','vendorAdd',{vendors:[row('Cycle',first,2,[3])]},400);
 const active=await send('admin','vendorAdd',{vendors:[row('New',first,2,[0])]});
 assert.deepEqual(getDates(active)[3],['2028-01-03','2028-01-04']);
 const added=active.project.zones[0].jobs[3];
 assert.equal(added.state,'Scheduled');
 keys=active.links;
await send(added.vendorId,'accept',{i:3});
 assert.match((await send(added.vendorId,'start',{i:3})).message,/inspector/);
 const branched=await send('','create',{...custom,vendors:[row('A','2028-02-27',1),row('B','2028-02-29',2),row('C','2028-02-27',2,[0]),row('D','2028-02-27',2,[2,1])]});
 assert.deepEqual(getDates(branched).slice(2),[['2028-03-02','2028-03-03'],['2028-03-04','2028-03-05']]);
 const original=Date.now;
 try{
  freshDatabase();setClock('2027-12-30T09:00');
  const trial=await send('','create',{...custom,rehearsal:false,vendors:[row('One',first,1),row('Two',first,2,[0]),row('Three',first,1,[1])]});
  keys=trial.links;
  const [a,b]=trial.project.vendors;
  await send('admin','schedule');await send(a.id,'accept',{i:0});await send(a.id,'start',{geo:gps(),i:0});
  await send(a.id,'submit',{i:0,evidence:await sealed(a.id)});
  setClock('2028-01-02T10:00');
  const signoff=await send('inspector','verify',{i:0,rev:1,value:100,checks:true,safety:true});
  assert.deepEqual(getDates(signoff).slice(1),[['2028-01-03','2028-01-04'],['2028-01-05','2028-01-05']]);
  await send(b.id,'accept',{i:1});
  assert.match((await send(b.id,'start',{geo:gps(),i:1})).message,/still ahead/);
  setClock('2028-01-03T08:00');await handover(a.id,b.id);
  assert.equal((await send(b.id,'start',{geo:gps(),i:1})).project.zones[0].jobs[1].state,'Active');
 }finally{Date.now=original;}
 console.log('PASS atomic vendor schedules, dependency chains, zone conflicts, calendar rollover, late inspection and live release.');
}

{
 const crew=(name,i,days=2)=>({name,work:{zone:'A1',name:name+' task',startDate:'2027-01-02',days,needs:i?[i-1]:[],auto:!!i}});
 const rehearsal=await send('','create',{...custom,vendors:[crew('Pipes',0),crew('Asphalt',1),crew('Lines',2)]});
 keys=rehearsal.links;
 const [a,b,c]=rehearsal.project.vendors.map(v=>v.id);
 const read=async r=>(await send(r,'read',{version:0})).project;
 const at=(result,i)=>result.project.zones[0].jobs[i];
 await send(a,'accept',{i:0},400);
 await send('admin','schedule');
 assert.ok((await read(a)).inbox.some(n=>n.title==='Assignment offered'));
 await send(a,'start',{i:0},400);
 await send(b,'accept',{i:0},403);
 await send(c,'decline',{i:2,reason:''},400);
 await send(c,'decline',{i:2,reason:'Unavailable for these dates'});
 await send(c,'start',{i:2},400);
 assert.equal((await read('admin')).zones[0].jobs[2].response.status,'Declined');
 assert.equal((await read(a)).zones[0].jobs[2].response,undefined);
 await send(a,'accept',{i:0});await send(b,'accept',{i:1});
 await send(a,'accept',{i:0},400);
 await send(a,'start',{i:0});
 const photo=evidence.images[0],update={i:0,percent:25,note:'Quarter of pipe run installed',photo};
 await send(a,'progress',update,400);
 const progress=await send(a,'progress',{...update,consent:true});
 const entry=at(progress,0).updates.at(-1);
 assert.match(entry.day,/^\d{4}-\d\d-\d\d$/);
 for(const r of [a,'admin','inspector'])assert.equal((await send(r,'fieldPhoto',{image:entry.photo})).content,photo);
 for(const r of [b,'citizen','finance'])await send(r,'fieldPhoto',{image:entry.photo},403);
 await send('admin','fieldPhoto',{image},403);
 const request={i:0,days:3,reason:'Rain and groundwater',photo,consent:true};
 await send(a,'extension',{...request,photo:null},400);
 await send(a,'extension',{...request,days:1.2},400);
 await send(b,'extension',request,403);
 await send(c,'impact',{i:0,days:3},403);
 const pending=await send(a,'extension',request);
 const requestId=at(pending,0).extensions.at(-1).id;
 await send(a,'extension',request,400);
 await send(a,'submit',{i:0,evidence},400);
 const preview=await send('admin','impact',{i:0,days:3});
 assert.equal(preview.moves.length,3);
 assert.equal(preview.original,'2027-01-07');
 assert.equal(preview.forecast,'2027-01-10');
 assert.equal((await read('admin')).zones[0].jobs[0].endDate,'2027-01-03');
 await send(a,'approveDelay',{i:0,requestId,preview},403);
 await send('admin','approveDelay',{i:0,requestId,preview:{}},409);
 await send('admin','rejectDelay',{i:0,requestId},400);
 const rejected=await send('admin','rejectDelay',{i:0,requestId,finding:'Submit a recovery plan'});
 assert.equal(at(rejected,1).startDate,'2027-01-04');
 assert.equal(at(rejected,1).response.status,'Accepted');
 const second=await send(a,'extension',request);
 await send(a,'withdrawDelay',{i:0,requestId:at(second,0).extensions.at(-1).id});
 const third=await send(a,'extension',request);
 const args={i:0,requestId:at(third,0).extensions.at(-1).id,preview};
 const approved=await send('admin','approveDelay',args);
 await send('admin','approveDelay',args,400);
 assert.equal(at(approved,0).endDate,'2027-01-06');
 assert.equal(at(approved,1).startDate,'2027-01-07');
 assert.equal(at(approved,2).endDate,'2027-01-10');
 assert.equal(at(approved,1).response,undefined);
 assert.equal(at(approved,0).extensions.at(-1).status,'Approved');
 const next=await read(b);
 assert.ok(next.inbox.some(n=>n.title==='Revised assignment'));
 assert.equal(next.zones[0].jobs[0].extensions,undefined);
 assert.equal(next.notices,undefined);
 assert.ok((await read(a)).inbox.some(n=>n.title==='Extension approved'));
 assert.deepEqual((await read('citizen')).inbox,[]);
 assert.deepEqual((await read('finance')).inbox,[]);
 await send(b,'seen');
 assert.ok((await read(b)).inbox.every(n=>n.read));
 assert.ok((await read(a)).inbox.some(n=>!n.read));
 await send(b,'start',{i:1},400);
 await send(b,'accept',{i:1});
 await send(a,'submit',{i:0,evidence});
 assert.ok((await read('inspector')).inbox.some(n=>n.title==='Inspection requested'));
 await send('inspector','verify',{i:0,rev:1,checks:true,safety:true,value:100});
 assert.ok((await read(b)).inbox.some(n=>n.title==='Prerequisites signed off'));
 await handover(a,b);
 assert.equal(at(await send(b,'start',{i:1}),1).state,'Active');
 const fixed=crew('Fixed',0);
 fixed.work.startDate='2027-01-04';
 const conflict=await send('','create',{...custom,vendors:[crew('Road',0),fixed]});
 keys=conflict.links;
 const road=conflict.project.vendors[0].id;
 await send('admin','schedule');await send(road,'accept',{i:0});await send(road,'start',{i:0});
 const fixedReq=await send(road,'extension',request);
 const blocked=await send('admin','impact',{i:0,days:3});
 assert.ok(blocked.conflict);
 await send('admin','approveDelay',{i:0,preview:blocked,requestId:at(fixedReq,0).extensions[0].id},400);
 console.log('PASS vendor decisions, photo access, daily history, delay previews, rejection, withdrawal, approval, conflict protection, role inbox and read receipts.');
}
{
 const {deliveryModel,screenEvidence}=await import('../worker/metrics.js');
 const poor=evidence.quality.map(q=>({...q,focus:0}));
 assert.equal(screenEvidence(poor,evidence.results).pass,false);
 assert.equal(screenEvidence([evidence.quality[0],evidence.quality[0],evidence.quality[2]],[[{label:'person'},{label:'bus'}],[],[]]).similar.length,1);
 const orig=Date.now;
 try{
 freshDatabase();setClock('2027-02-02T10:00');
 const init=await send('','create',{...custom,rehearsal:false,zones:[{...zone,jobs:[{...zone.jobs[0],startDate:'2027-02-02',endDate:'2027-02-04',start:'08:00',end:'17:00',amount:null}]}]});keys=init.links;
 const job=res=>res.project.zones[0].jobs[0];
 await send('admin','schedule');await send('vendora','accept',{i:0});
 await send('vendora','start',{geo:{...gps(),lon:69},i:0},400);
 await send('vendora','start',{geo:{...gps(),accuracy:76},i:0},400);
 await send('vendora','start',{geo:gps(),i:0});
 await send('vendora','capture',{geo:{...gps(),at:'2027-01-01'},i:0,side:0,digest:'a'.repeat(64)},400);
 const bundle=await sealed('vendora');
 await send('vendora','submit',{i:0,evidence:{...bundle,images:bundle.images.map(x=>x+'a')}},400);
 const blurred=await send('vendora','submit',{i:0,evidence:{...bundle,quality:poor}});
 assert.equal(job(blurred).history[0].screen.score,65);
 const verify={i:0,rev:1,value:20,checks:true,safety:true};
 await send('inspector','verify',verify,400);
 await send('inspector','return',{i:0,rev:1,reason:'Please refocus'});
 assert.match((await send('vendora','submit',{i:0,evidence:await sealed('vendora')},400)).error,/already been used/);
 evidence.images=evidence.images.map(x=>x+'bbb');
 await send('vendora','submit',{i:0,evidence:await sealed('vendora')});
 await send('inspector','verify',{...verify,rev:2,safety:false},400);
 await send('inspector','verify',{...verify,rev:2});
 const read=async r=>job(await send(r,'read',{version:0}));
 assert.equal((await read('finance')).gate,'Amount needed');
 await send('finance','award',{i:0,amount:90000},403);
 await send('admin','award',{i:0,amount:90000});
 await send('finance','freeze',{i:0,reason:'Review invoice'});
 assert.match((await send('finance','settle',{i:0,amount:90000})).message,/Finance hold/);
 await send('finance','release',{i:0,reason:'Document checked'});
 await send('finance','settle',{i:0,amount:90001},409);
 const paid=job(await send('finance','settle',await invoice(0,90000,5000,10000)));
 assert.equal(paid.receipt.net,75000);
 assert.equal((await send('finance','retention',{i:0,reason:'Passed final checks'})).project.escrow.spent,85000);
 await send('finance','retention',{i:0,reason:'Duplicate'},400);
 assert.equal(paid.receipt.amount,90000);assert.match(paid.receipt.ref,/^SIM-/);
 await send('admin','award',{i:0,amount:10,reason:'test'},400);
 for(const who of ['inspector','citizen']){const js=await read(who);assert.equal(js.amount,undefined);assert.equal(js.receipt,undefined);}
 const p=(await send('admin','read',{version:0})).project;
 assert.equal(deliveryModel(p,'2027-02-03').vendors[0].score,60);
 const a=p.zones[0].jobs[0];
 Object.assign(a,{state:'Active',startedAt:'2027-02-02T07:00:00Z',updates:[{day:'2027-02-03',percent:25}]});
 p.zones[0].jobs.push({...a,name:'Surface',i:1,needs:[0],startDate:'2027-02-05',endDate:'2027-02-05',state:'Scheduled',updates:[]});
 const projection=deliveryModel(p,'2027-02-03').rows;
 assert.deepEqual(projection.map(r=>r.finish),['2027-02-09','2027-02-10']);
 assert.equal(projection[1].level,'High');
 console.log('PASS V12–V16 field receipts, blur, reuse, rework, safety, amount, holds, locked settlement, visibility, scoring and downstream forecasts.');
 }finally{Date.now=orig;}
}
{
 const vm=await import('node:vm');
 const saved=new Map(),events=[],messages=[];
 const fresh=()=>({images:[null,null,null],busy:false});
 const j={uid:'work1',vendorId:'test',history:[],draft:{...fresh(),images:['photo',null,null],previews:['compressed-image'],times:['time'],stamps:[{at:'time'}],geo:{lat:9}}};
 const env={crypto,TextEncoder,TextDecoder,btoa,atob,shared:{key:'role one'},role:'Vendor',zone:{strict:true},project:{id:'p'},jobs:[j],current:0,active:()=>true,draft:fresh,update:m=>messages.push(m),
  document:{addEventListener:(k,cb)=>events.push(cb)},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}};
 vm.createContext(env);vm.runInContext(fs.readFileSync('./public/inspection.js','utf8'),env);
 const click=action=>events.at(-1)({target:{closest:()=>({dataset:{stageAction:action}})}});
 await click('save');assert.equal(saved.size,1);assert.ok(![...saved.values()][0].includes('compressed-image'));
 j.draft=fresh();env.shared.key='different';await click('restore');assert.equal(j.draft.images[0],null);
 env.shared.key='role one';await click('restore');assert.equal(j.draft.images[0],'compressed-image');assert.equal(j.draft.geo,null);
 assert.equal(j.draft.stamps[0].at,'time');await click('delete');assert.equal(saved.size,0);
 console.log('PASS field draft encrypted storage, incorrect key, recovery, location reset and removal.');
}

{
 const realNow=Date.now;
 try{
  freshDatabase();setClock('2028-03-01T09:00');
  const start=await send('','create',{...custom,rehearsal:false,zones:[{...zone,jobs:zone.jobs.map((j,i)=>({...j,startDate:'2028-03-0'+(i+1),endDate:'2028-03-0'+(i+1),start:'08:00',end:'17:00'}))}]});keys=start.links;
  const tasks=res=>res.project.zones[0].jobs;
  await send('admin','schedule');
  await send('vendora','accept',{i:0});await send('vendorb','accept',{i:1});
  const source=tasks(await send('vendora','start',{i:0,geo:gps()}))[0];
  const geo=gps(),captured=geo.at;
  const body={uid:source.uid,rev:0,captured,geo,offlineId:crypto.randomUUID(),i:0,percent:75,note:'offline daily log',photo:evidence.images[0],consent:true};
  setClock('2028-03-01T13:00');
  await send('vendora','progress',{...body,uid:'wrong-work'},400);
  await send('vendora','progress',{...body,geo:{...geo,accuracy:900}},400);
  const offline=tasks(await send('vendora','progress',body))[0].updates[0];
  assert.equal(offline.geo.offline,true);assert.equal(offline.geo.lat,undefined);
  assert.equal(tasks(await send('vendora','progress',body))[0].updates.length,1);
  const kit=await sealed('vendora');
  const args={i:0,geo,digest:kit.stamps[0].digest,uid:source.uid,rev:0,offlineStage:true,side:0,captured};
  await send('vendora','capture',{...args,rev:1},400);
  kit.stamps[0]=await send('vendora','capture',args);
  assert.equal(kit.stamps[0].geo.offline,true);
  assert.equal(kit.stamps[0].geo.captured,captured);
  await send('vendora','submit',{i:0,evidence:kit});
  const approval={i:0,rev:1,value:60,checks:true,safety:true};
  await send('inspector','verify',approval,400);
  await send('inspector','verify',{...approval,offlineChecked:true});
  const turn={i:1,from:source.uid,note:'Joint site walk',checked:true,walk:{access:true,hazards:true,scope:true},rev:1,geo:gps(),action:'release'};
  await send('vendorb','transfer',turn,403);
  await send('admin','transfer',turn,403);
  await send('vendora','transfer',{...turn,geo:{...gps(),lon:68}},400);
  await send('vendora','transfer',{...turn,walk:{...turn.walk,hazards:false}},400);
  await send('vendora','transfer',turn);
  await send('vendorb','transfer',{...turn,action:'dispute',note:'Uneven edge'});
  assert.equal(tasks(await send('finance','read',{version:0}))[0].gate,'Handover hold');
  await send('finance','bill',{i:0,amount:45000,penalty:0,retention:0,reason:'try'},400);
  setClock('2028-03-02T09:00');
  assert.match((await send('vendorb','start',{i:1,geo:gps()})).message,/Disputed/);
  await send('vendorb','transfer',{...turn,action:'clear'},403);
  await send('inspector','transfer',{...turn,action:'clear',note:'Inspect again'});
  const signed=await handover('vendora','vendorb');
  assert.ok(signed.project.zones[0].handover[0].record.certificate);
  assert.equal(signed.project.zones[0].handover[0].previous.length,1);
  assert.equal((await send('citizen','read',{version:0})).project.zones[0].handover,undefined);
  await send('vendorc','fund',{amount:15000,reason:'test'},403);
  await send('finance','fund',{amount:15000,reason:'secret finance memo'});
  const summary=await send('admin','summary');
  assert.equal(summary.summary.total,3);assert.equal(summary.summary.done,1);
  assert.equal(summary.links,undefined);assert.equal(JSON.stringify(summary).includes('secret finance memo'),false);
  assert.equal((await send('admin','summary',{clock:summary.clock})).unchanged,true);
  await send('vendorb','summary',{},403);
  const inspection=await send('inspector','read',{version:0});
  assert.equal(JSON.stringify(inspection).includes('secret finance memo'),false);
  assert.equal(tasks(await send('vendorb','start',{i:1,geo:gps()}))[1].state,'Active');
  console.log('PASS V25 offline field timestamps, sync replay, reviewer acknowledgement, handover roles, dispute, holds, certificate and financial privacy.');
 }finally{Date.now=realNow;}
}
{
 const vm=await import('node:vm');
 const ctx=vm.createContext({setInterval:()=>{},document:{addEventListener:()=>{}},dayCount:(a,b)=>(Date.parse(b)-Date.parse(a))/86400000+1});
 for(const f of ['outlook','survey'])vm.runInContext(fs.readFileSync('./public/'+f+'.js','utf8'),ctx);
 const testJob=(i,needs,endDate,vendorId)=>({i,needs,vendorId,startDate:'2028-01-01',start:'10:00',end:'17:00',endDate,state:'Scheduled'});
 const graph=ctx.criticalPlan({zones:[{jobs:[testJob(0,[],'2028-01-02','a'),testJob(1,[0],'2028-01-04','b')]},{jobs:[testJob(0,[],'2028-01-02','a')]}]});
 assert.equal(graph.duration,6);assert.equal(graph.collisions.length,1);assert.equal(graph.tasks[2].float,4);
 const luma=new Float32Array(192*192).fill(170);assert.equal(ctx.surfaceRegions(luma).length,0);
 for(let x=32;x<130;x++)luma[192*80+x]=20;
 const features=ctx.surfaceRegions(luma);assert.equal(features[0].linear,true);
 assert.match(ctx.surfaceName('Road',features[0]),/crack/);
 console.log('PASS CPM float and crew collisions, uniform image abstention and synthetic linear contrast regions.');
}

{
 const fort=await send('','fortDemo');keys=fort.links;
 const a=fort.project.zones[0];assert.equal(a.jobs.length,3);assert.ok(a.qr);
 assert.equal(a.jobs[0].state,'Active');assert.equal(a.jobs[0].updates[0].percent,60);
 assert.equal(a.jobs[0].updates[0].photo,'reference');
 const board=(await send('','publicView',{id:fort.project.id,key:fort.project.board.key}));
 assert.equal(board.zones[0].jobs[0].percent,60);assert.equal(board.zones[0].jobs[0].photos,false);
 assert.equal((await send('inspector','read',{version:0})).project.zones[0].jobs[0].history.length,0);
 console.log('PASS Fort sample, daily progress, role visibility and separation from inspection evidence.');
}
{
 const vm=await import('node:vm');
 for(const local of [true,false]){
  const n=256*2**16,x=(180+(local?72.83721:80.2))*n/360,y=n/2*(1-Math.asinh(Math.tan(18.93892*Math.PI/180))/Math.PI);
  let badge,lines=0,labels=0;
  const ctx=new Proxy({measureText:()=>({width:55}),lineTo(){lines++},fillText(){labels++}},{get:(o,k)=>o[k]||(()=>{})});
  const map={setMaxZoom(){},setMinZoom(){},getPane(){},on(){},getSize:()=>({x:820,y:350}),attributionControl:{addAttribution(){}},
   getZoom:()=>16,getPixelBounds:()=>({min:{x:x-410,y:y-175},max:{x:x+410,y:y+175}}),
   containerPointToLayerPoint(){},containerPointToLatLng:()=>({wrap:()=>({lat:18.93,lng:80.2})})};
  const L={DomUtil:{setPosition(){},create:()=>({style:{},setAttribute(){},getContext:()=>ctx})},control:()=>({addTo(){badge=this.onAdd()},getContainer(){return badge}})};
  let remote=0;
  const sandbox=vm.createContext({devicePixelRatio:1,TextDecoder,L,map,AbortSignal,window:{},fetch:async path=>{
   if(path.startsWith('/assets/fort/'))return new Response(fs.readFileSync('public'+path));
   remote++;return new Response('Access blocked',{status:403});
  }});
  for(const f of ['assets/vt','streets'])vm.runInContext(fs.readFileSync('public/'+f+'.js','utf8'),sandbox);
  vm.runInContext('InfraStreets.attach(map)',sandbox);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(badge.textContent,local?'Mumbai · Local streets':'GPS grid · Streets unavailable');
  assert.ok(labels>0);assert.ok(local?(lines>0&&remote===0):(lines===0&&remote===1));
 }
 console.log('PASS Local streets, map labels, no external dependency in Fort and grid on HTTP 403.');
}

{
 const count=()=>db.prepare('SELECT count(*) AS n FROM ip_team').get().n;
 const before=count();
 for(const days of [1,2,14]){
  const {frames}=await send('','walkthrough',{days});
  assert.equal(frames.length,14);
  assert.equal(frames[1].event,'Start refused');
  assert.equal(frames[1].jobs[1].state,'Scheduled');
  for(const i of [1,2])assert.equal(Date.parse(frames[3].jobs[i].start)-Date.parse(frames[2].jobs[i].start),days*86400000);
  assert.equal(frames[5].jobs[0].state,'Rework');
  assert.equal(frames[6].jobs[0].revision,2);
  assert.equal(frames[7].jobs[0].gate,'Report hold');
  assert.equal(frames[7].event,'Settlement refused');
  assert.equal(frames[8].transfers[0].state,'Awaiting receiver');
  assert.ok(frames[9].transfers[0].certificate);
  assert.equal(frames[10].escrow.spent,224000);
  const final=frames.at(-1);
  assert.deepEqual(final.escrow,{spent:356000,available:44000,deposited:400000,reserved:0});
  assert.ok(final.jobs.every(j=>j.state==='Verified'&&j.gate==='Recorded'));
  assert.ok(final.transfers.every(t=>t.state==='Signed'));
 }
 await send('','walkthrough',{days:0},400);
 assert.equal(count(),before);
 console.log('PASS V35 full simulated walkthrough, varied delays, 2 handovers, 3 settlements and database isolation.');
}
{
 const fort=await send('','fortDemo');keys=fort.links;
 const a=fort.project.zones[0].jobs[0].vendorId;
 const before=await send('admin','summary',{version:0});
 assert.equal(before.summary.zones[0].risk,'Watch');
 assert.equal(before.summary.zones[1].risk,'Idle');
 const sample={...evidence,quality:evidence.quality.map((q,k)=>({...q,grid:q.grid.map((v,i)=>v+i%6*10)}))};
 await send(a,'submit',{i:0,evidence:sample});
 await send('inspector','return',{i:0,rev:1,reason:'Resubmit actual images'});
 assert.equal((await send('admin','summary',{version:0})).summary.zones[0].risk,'High');
 const repeat=await send(a,'submit',{i:0,evidence:{...sample,images:sample.images.map(x=>x+'abc')}});
 assert.equal(repeat.project.zones[0].jobs[0].history[1].screen.reuse.length,3);
 const verify={i:0,rev:2,value:97,checks:true,safety:true};
 await send('inspector','verify',verify,400);
 const done=await send('inspector','verify',{...verify,reuseNote:'Confirmed distinct source files and site log.'});
 assert.ok(done.project.zones[0].jobs[0].history[1].reuseNote);
 console.log('PASS V27 reuse review, V30 joint checklist, V31 comparison visibility and V34 risk transitions.');
}

{
 const vm=await import('node:vm');
 const ctx=vm.createContext({});
 vm.runInContext(fs.readFileSync('public/manager.js','utf8'),ctx);
 const app=fs.readFileSync('public/app.js','utf8');
 vm.runInContext(app.slice(app.indexOf('function pending('),app.indexOf('const openReports=')),ctx);
 const makePlan=(name,lat,vendors)=>({name,road:'Sample road',pin:'400001',rehearsal:true,
  zones:[{code:'A1',name:'East',lat,lon:72.83721,radius:75,jobs:[]}],
  vendors:vendors.map((vendor,i)=>({name:vendor,scope:'Works',work:{zone:'A1',name:vendor+' work',days:3,startDate:'2027-01-04',auto:i>0,needs:i?[i-1]:[]}}))});
 const roads=await send('','create',makePlan('Roads',18.93892,['Dig','Pave']));
 const lights=await send('','create',makePlan('Lighting',18.936,['Electric']));
 keys=roads.links;
 const first=(await send('admin','read',{version:0})).project;
 assert.equal(first.zones[0].lat,18.93892);
 assert.equal(first.zones[0].jobs[1].startDate,'2027-01-07');
 assert.equal(ctx.stageHistory(first,'Planner').length,3);
 const scheduled=(await send('admin','schedule')).project;
 const z=scheduled.zones[0],second=z.jobs[1];
 assert.equal(ctx.activityStage(z,second,'Planner',true),'Awaiting acceptance');
 second.response={status:'Accepted'};
 assert.equal(ctx.activityStage(z,second,'Planner',true),'Waiting for Dig work');
 keys=lights.links;
 const other=(await send('admin','read',{version:0})).project;
 assert.equal(other.zones[0].lat,18.936);
 assert.deepEqual(other.vendors.map(v=>v.name),['Electric']);
 assert.equal(other.zones[0].jobs[0].state,'Unscheduled');
 other.events.push(...['Signed in','Session opened','Signed out','Start refused','Public board updated'].map(stage=>({stage})));
 assert.deepEqual(ctx.stageHistory(other,'Planner').map(e=>e.stage),['Project created','Assignment added']);
 assert.ok(!JSON.stringify(other.events).includes('Pave'));
 console.log('PASS manager maps, automatic dates, dependency stages, session filtering and project isolation for the same PIN.');
}

{
 const projectPlan=(name,user,mode='new')=>({name,road:'Office Road',pin:'400001',rehearsal:true,
  zones:[{code:'A1',name:'Office',lat:18.937,lon:72.83,radius:60,jobs:[]}],
  vendors:[{name:'Vendor team',scope:'Drainage',login:{mode,username:user,...(mode==='new'?{password:temp}:{})},
   work:{zone:'A1',name:'Drainage',days:3,startDate:'2027-03-01',needs:[]}}]});
 const temp=crypto.randomUUID(),personal=crypto.randomUUID(),user='road.vendor';
 const a=await send('','create',projectPlan('Road A',user));
 const b=await send('','create',projectPlan('Road B',user,'existing'));
 const c=await send('','create',projectPlan('Road C','separate.vendor'));
 const aRole=a.project.vendors[0].id;
 assert.equal(a.links[aRole],undefined);
 assert.ok(!JSON.stringify(a).includes(temp));
 await send('','create',projectPlan('Duplicate',user),400);
 await send('','create',projectPlan('Unknown','unknown.vendor','existing'),400);
 await send('','vendorLogin',{username:user,password:'invalid'},401);
 const activate=await send('','vendorLogin',{username:user,password:temp});
 assert.deepEqual(activate,{activate:true});
 const login=await send('','vendorLogin',{username:user,password:temp,nextPassword:personal});
 assert.deepEqual(login.projects.map(o=>o.name).sort(),['Road A','Road B']);
 assert.deepEqual(login.projects[0].jobs.map(o=>o.name),['Drainage']);
 await send('','vendorLogin',{username:user,password:temp},401);
 const key=(project,session)=>[project.id,project.vendors[0].id,session].join('.');
 keys={admin:a.links.admin,portal:login.session,a:key(a.project,login.session),b:key(b.project,login.session),c:key(c.project,login.session)};
 assert.equal((await send('a','read',{version:0})).project.name,'Road A');
 assert.equal((await send('b','read',{version:0})).project.name,'Road B');
 await send('c','read',{version:0},401);
 await send('a','schedule',{},403);
 await send('admin','schedule');
 for(const op of ['verify','return','settle','vendorAdd','plan','report'])await send('a',op,{i:0},403);
 await send('portal','vendorProfile',{profile:{lang:'ta',theme:'dark',name:'Test',role:'admin'}});
 const again=await send('','vendorLogin',{username:user,password:personal});
 assert.equal(again.profile.lang,'ta');assert.equal(again.profile.theme,'dark');assert.equal(again.profile.role,undefined);
 await send('portal','vendorLogout');
 await send('a','read',{version:0},401);
 await send('portal','vendorProjects',{},401);
 keys.another=key(a.project,again.session);
 assert.equal((await send('another','read',{version:0})).role,aRole);
 const stored=db.prepare('SELECT * FROM ip_accounts WHERE username=?').get(user);
 for(const secret of [temp,personal,login.session])assert.ok(!JSON.stringify(stored).includes(secret));
 console.log('PASS vendor activation, scoped multi-project access, role enforcement, profile sync and logout.');
}
{
 const vm=await import('node:vm');
 const source=fs.readFileSync('public/languages.js','utf8');
 const catalog=vm.runInNewContext(source.slice(0,source.indexOf('let uiLang'))+';[...dictionary.values()]');
 assert.ok(catalog.length>90);
 for(const row of catalog)assert.ok(row.length===6&&row.every(x=>x.trim().length),row[0]);
 const client=fs.readFileSync('public/app.js','utf8');
 assert.doesNotMatch(client,/model test only|usePair\(|switch to|switch account|switchUser|button\('(Inspector|Planner|Finance|Citizen|Vendor|crew)'/i);
 console.log('PASS six-language catalogue and isolated role controls.');
}

{
 const orig=Date.now;
 try{
  freshDatabase();setClock('2027-02-02T10:00');
  const init=await send('','create',{...custom,cameraRequired:true,rehearsal:false,zones:[{...zone,jobs:[{...zone.jobs[0],startDate:'2027-02-02',endDate:'2027-02-04',start:'08:00',end:'17:00'}]}]});
  keys=init.links;
  await send('admin','schedule');await send('vendora','accept',{i:0});await send('vendora','start',{geo:gps(),i:0});
  const shot={i:0,side:0,geo:{...gps(),tilt:{pitch:32,roll:-8}},source:'camera',captured:gps().at,digest:'a'.repeat(64)};
  await send('vendora','capture',{...shot,source:'file'},400);
  await send('vendora','capture',{...shot,captured:'2026-12-01'},400);
  await send('vendora','capture',{...shot,geo:{...gps(),lon:69}},400);
  await send('inspector','capture',shot,403);
  await send('vendora','capture',{...shot,geo:{...gps(),tilt:{pitch:181,roll:0}}},400);
  const ordinary=await send('vendora','capture',shot);
  assert.ok(ordinary.signature);assert.equal(ordinary.geo.keyId,undefined);
  const stamps=[],token=fixture();
  env.IP_FIELD_KEYS=JSON.stringify({[init.project.id]:{vendora:token.key}});
  for(const [side,src] of evidence.images.entries()){
   const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src))).toString('hex');
   const input={...shot,side,digest};
   const {challenge,issued}=await send('vendora','capture',input);
   assert.ok(challenge);
   await send('vendora','capture',{...input,issued,assertion:fixture().assertion(challenge)},403);
   await send('vendora','capture',{...input,issued,assertion:token.assertion(challenge,1)},403);
   await send('vendora','capture',{...input,issued:new Date(Date.now()-91000).toISOString(),assertion:token.assertion(challenge)},400);
   await send('vendora','capture',{...input,issued,assertion:token.assertion(challenge,13)},403);
   await send('vendora','capture',{...input,issued,side:(side+1)%3,assertion:token.assertion(challenge)},403);
   const stamp=await send('vendora','capture',{...input,issued,assertion:token.assertion(challenge)});
   assert.equal(stamp.geo.keyId,token.key.id);
   assert.equal(stamp.geo.source,'camera');assert.equal(stamp.geo.lat,10);
   stamps.push(stamp);
  }
  const bundle={...evidence,geo:gps(),stamps};
  const changed=structuredClone(bundle);
  changed.stamps[0].geo.tilt.roll=10;
  await send('vendora','submit',{i:0,evidence:changed},400);
  changed.stamps[0].geo.tilt.roll=-8;
  changed.stamps[0].geo.lat=11;
  await send('vendora','submit',{i:0,evidence:changed},400);
  const changedImage=structuredClone(bundle);changedImage.images[1]+='x';
  await send('vendora','submit',{i:0,evidence:changedImage},400);
  await send('vendora','submit',{i:0,evidence:bundle});
  const record=async r=>(await send(r,'read',{version:0})).project.zones[0].jobs[0].history[0];
  assert.deepEqual((await record('inspector')).stamps[1].geo.tilt,{pitch:32,roll:-8});
  assert.equal((await record('admin')).stamps[1].geo.tilt,undefined);
  assert.equal((await record('inspector')).stamps[1].geo.lon,70);
  assert.equal((await record('admin')).stamps[1].geo.lon,undefined);
  assert.equal((await record('finance')).stamps,undefined);
  assert.equal((await record('citizen')),undefined);
  console.log('PASS in-app camera receipts, altered images, geotag privacy, stale timestamp and out-of-zone rejection.');
 }finally{Date.now=orig;}
}

// Review output must distinguish actual people from unverified construction clues.
{
 const {runInNewContext}=await import('node:vm');
 const previous={images:[evidence.images[0]]};
 const project={zones:[{jobs:[{history:[previous]}]}]};
 const sr=runInNewContext(fs.readFileSync('public/site-review.js','utf8')+';SiteReview',{crypto,TextEncoder,project,esc:String});
 const people=[{label:'person'},{label:'truck'}];
 const uncertain=sr.describe(people);
 assert.equal(uncertain.people,1);
 assert.match(uncertain.status,/cannot confirm/);
 assert.match(sr.describe([{label:'person',bright:true},people[1]]).status,/Possible work zone/);
 const raw={label:'construction excavator',score:.55,box:{xmin:-.1,ymin:.1,xmax:.5,ymax:.4}};
 const detected=sr.normalise([raw,{...raw,score:.42},{...raw,label:'labourer'},{...raw,score:.08},null],600,400);
 assert.equal(detected.length,1);
 assert.equal(detected[0].x,0);
 assert.equal(detected[0].r,300);
 assert.equal(detected[0].b,160);
 assert.equal(sr.describe(people,detected).plant,'1 × excavator');
 const weak=[{...detected[0],score:.17}];
 assert.equal(sr.describe(people,weak).plant,'');
 assert.equal(sr.describe(people,weak).status,uncertain.status);
 assert.match(sr.panel({results:[people],tools:[weak]},['Site']),/weak, excluded/);
 assert.doesNotMatch(sr.panel({results:[people],illustrated:true},['Site']),/data-tool-scan/);
 assert.match(sr.integrity({stamps:[{geo:{source:'camera'}}]},0),/device record only/);
 assert.match(sr.integrity({stamps:[{pending:true,geo:{source:'camera'}}]},0),/pending/);
 assert.match(sr.integrity({},0),/unknown/);
 const target={classList:{toggle:(_,value)=>target.flag=value}};
 await sr.compare({results:[[]]},previous.images,target);
 assert.match(target.textContent,/matches prior evidence/);
 await sr.compare({results:[[],[]]},[evidence.images[1],evidence.images[1]],target);
 assert.match(target.textContent,/Repeated image/);
 await sr.compare({results:[[],[]],quality:[evidence.quality[0],evidence.quality[0]]},evidence.images.slice(1),target);
 assert.match(target.textContent,/Nearly identical/);
 await sr.compare({results:[[]],fingerprints:['changed']},[evidence.images[2]],target);
 assert.match(target.textContent,/differs from/);
 await sr.compare({results:[[]]},[evidence.images[2]],target);
 assert.equal(target.flag,false);
 assert.match(target.textContent,/No exact match/);
 console.log('PASS scene classification, weak signals, box suppression, camera origin and repeated image warnings.');
}

{
 const add=async(lat,start,end)=>send('','create',{...custom,rehearsal:false,zones:[{...zone,lat,jobs:[{...zone.jobs[0],startDate:'2090-01-02',endDate:'2090-01-04',start,end}]}]});
 const book=team=>teamApi(new Request('https://test/api/team',{method:'POST',headers:{'content-type':'application/json','x-infra-key':team.links.admin},body:JSON.stringify({op:'schedule',zone:'A1',version:team.version})}),shim);
 const a=await add(14,'09:00','11:00'),b=await add(14.0005,'10:00','12:00');
 const results=await Promise.all([book(a),book(b)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.match((await results.find(r=>r.status===409).json()).error,/Another field project/);
 assert.equal((await book(await add(14,'12:00','14:00'))).status,200);
 assert.equal((await book(await add(15,'09:00','11:00'))).status,200);
 console.log('PASS concurrent cross-project locks, touching shifts and distant sites');
}

freshDatabase();
keys=(await send('','create',{controlled:true,rehearsal:true,pin:'400001',name:'Approvals',road:'test',zones:[zone]})).links;
assert.ok(keys.controller);
await send('admin','schedule');
await send('vendora','accept',{i:0});
await send('vendora','start',{i:0});
await send('vendora','submit',{i:0,evidence:{...evidence,analysis:{scores:[1,.02,.01]}}});
const reloadJob=async role=>(await send(role,'read',{version:0})).project.zones[0].jobs[0];
const pendingJob=await reloadJob('inspector');
assert.equal(pendingJob.state,'In review');
assert.equal(pendingJob.history.length,1);
assert.equal((await send('inspector','photo',{image:pendingJob.history[0].images[2]})).content,evidence.images[2]);
assert.equal((await reloadJob('finance')).gate,'Awaiting verification');
const sign={i:0,rev:1,checks:true,safety:true,value:11};
await send('inspector','verify',sign,400);
const signed=await send('inspector','verify',{...sign,reuseNote:'Site visit and original files checked'});
assert.equal(signed.project.zones[0].jobs[0].history[0].assessment.flagged,true);
assert.equal((await reloadJob('finance')).releaseStatus,'Vendor review');
assert.equal((await reloadJob('vendora')).history[0].outcome,'Verified');
const billInput={i:0,amount:45000,penalty:100,retention:0,reason:'Terms checked'};
await send('finance','bill',billInput,400);
const act=(r,action,status=200,extra={})=>send(r,'approval',{i:0,rev:1,action,note:'Independent review',...extra},status);
await act('vendorb','accept',403);
await act('vendora','dispute');
await act('admin','endorse',400);
await act('admin','resolve');
await act('vendora','accept');
await act('admin','endorse');
await act('vendora','invoice',400,{invoice:'INV1',amount:45001});
await act('vendora','invoice',200,{invoice:'INV1',amount:45000});
const invoiced=await send('finance','bill',billInput);
const payment={i:0,amount:45000,bill:invoiced.project.zones[0].jobs[0].bill.id};
await act('finance','recommend',400);
await act('vendora','confirmNet');
await act('finance','recommend',400);
await send('finance','fund',{amount:45000,reason:'Demo deposit'});
await act('finance','recommend');
await act('finance','authorize',403);
await act('admin','authorize',403);
await send('finance','settle',payment,400);
assert.equal((await act('controller','authorize')).role,'controller');
assert.equal((await reloadJob('finance')).releaseStatus,'Eligible');
await send('controller','settle',payment,403);
const paidJob=(await send('finance','settle',payment)).project.zones[0].jobs[0];
assert.equal(paidJob.receipt.net,44900);
await act('finance','reconcile',200,{ref:paidJob.receipt.ref});
assert.equal((await send('citizen','read',{version:0})).project.zones[0].jobs[0].approval,undefined);
assert.equal((await reloadJob('finance')).approval.phase,'Reconciled');
assert.equal((await reloadJob('admin')).receipt.ref,paidJob.receipt.ref);
console.log('PASS vendor disputes, invoice and escrow checks, separate authorization, settlement and reconciliation');

freshDatabase();
keys=(await send('','create',{rehearsal:true,pin:'400001',name:'Opt in',road:'test',zones:[zone]})).links;
assert.ok(!keys.controller);
await send('finance','enableReviews',{},403);
keys=(await send('admin','enableReviews')).links;
assert.equal((await send('controller','read',{version:0})).project.controlled,true);
console.log('PASS opt-in approval upgrade and independent administrator invitation');

// Book two non-overlapping shifts, then overrun the first in a different
// project. A later shift cannot gain entry until physical occupancy clears.
{
 const original=Date.now;
 try{
  freshDatabase();setClock('2029-01-02T07:00');
  const makeShift=async(start,end,lat)=>{
   const team=await send('','create',{...custom,rehearsal:false,zones:[{...zone,lat,jobs:[{...zone.jobs[0],startDate:'2029-01-02',endDate:'2029-01-02',start,end}]}]});
   keys=team.links;
   await send('admin','schedule');
   const vendorView=await send('vendora','read',{version:0});
   assert.equal(vendorView.project.zones[0].jobs[0].state,'Scheduled');
   await send('vendora','accept',{i:0});
   return team.links;
  };
  const early=await makeShift('08:00','10:00',10);
  const later=await makeShift('10:00','12:00',10.0005);
  keys=early;setClock('2029-01-02T09:00');
  await send('vendora','read',{version:0});
  await send('vendora','start',{i:0,geo:gps()});
  keys=later;setClock('2029-01-02T10:05');
  await send('vendora','read',{version:0});
  const failure=await send('vendora','start',{i:0,geo:{...gps(),lat:10.0005}},409);
  assert.match(failure.error,/Another field project/);
  assert.equal((await send('admin','read',{version:0})).project.zones[0].jobs[0].state,'Scheduled');
  console.log('PASS actual start blocked during adjacent shift overrun in overlapping field projects');
 }finally{Date.now=original}
}
