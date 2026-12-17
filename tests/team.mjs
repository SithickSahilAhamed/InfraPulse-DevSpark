import {teamApi} from '../worker/team.js';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync('./drizzle/0000_team.sql','utf8'));
const shim={prepare(q){return {bind(...values){const stmt=db.prepare(q);return {first(){return stmt.get(...values)},run(){return {meta:stmt.run(...values)}}}}}},batch(a){return a.map(s=>s.run())}};
let version=1,keys={};
async function send(r,op,data={},status=200){
 const res=await teamApi(new Request('https://test/api/team',{method:'POST',headers:{'content-type':'application/json','x-infra-key':keys[r]||'unknown'},body:JSON.stringify({op,zone:'A1',version,...data})}),shim);
 const obj=await res.json();assert.equal(res.status,status,[op,r,obj.error].join(' '));if(obj.version)version=obj.version;return obj;
}
const zone={code:'A1',name:'Test zone',lat:10,lon:70,radius:75,jobs:[0,1,2].map(i=>({startDate:'2026-12-17',endDate:'2026-12-17',start:'1'+i+':00',end:'1'+(i+1)+':00',vendor:'Company '+i,needs:i?[i-1]:[],minimum:10,spec:'Test check'}))};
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
const evidence={images:['a','b','c'].map(s=>'data:image/jpeg;base64,/9j/'+s),times:Array(3).fill(new Date().toISOString()),quality:Array(3).fill({note:'Usable contrast'}),results:[[],[],[]]};
await send('vendora','submit',{i:0,evidence},400);
evidence.consent=true;
const submission=await send('vendora','submit',{i:0,evidence});
const image=submission.project.zones[0].jobs[0].history[0].images[2];
assert.equal((await send('inspector','photo',{image})).content,evidence.images[2]);
for(const r of ['admin','finance','citizen','vendorb','vendorc'])await send(r,'photo',{image},403);
const citizen=await send('citizen','read',{version:0});
assert.equal(citizen.project.zones[0].jobs[0].history.length,0);
await send('vendora','verify',{i:0},403);
await send('inspector','verify',{i:0,rev:1,checks:true,value:2},400);
await send('inspector','verify',{i:0,rev:1,checks:true,value:11});
await send('citizen','report',{i:0,reason:'Uneven'});
assert.match((await send('finance','settle',{i:0})).message,/hold/);
await send('inspector','resolve',{n:0,finding:'Inspected'});
assert.match((await send('finance','settle',{i:0})).message,/No funds/);
assert.match((await send('finance','settle',{i:0})).message,/Duplicate/);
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
 const early=await send('vendora','start',{i:0,rehearsal:true,clock:'2026-12-17T10:00'});
 assert.equal(early.project.zones[0].jobs[0].state,'Scheduled');
 assert.match(early.message,/still ahead/);
 setClock('2026-12-17T17:00');
 assert.match((await send('vendora','start',{i:0})).message,/Outside daily/);
 setClock('2026-12-18T08:00');
 assert.equal((await send('vendora','read')).phases[0][0],'Open');
 assert.equal((await send('vendora','start',{i:0})).project.zones[0].jobs[0].state,'Active');
 await send('vendorb','progress',{i:0,note:'Example',percent:50},403);
 await send('vendora','progress',{i:0,note:'Example',percent:101},400);
 await send('vendora','progress',{i:0,note:'Waiting on clearance',delay:true,percent:60});
 const seen=await send('admin','read',{version:0});
 assert.equal(seen.project.zones[0].jobs[0].updates[0].delay,true);
 assert.equal((await send('citizen','read',{version:0})).project.zones[0].jobs[0].updates,undefined);
 await send('vendora','submit',{i:0,evidence:{...evidence,images:Array(3).fill('illustration')}},400);
 setClock('2026-12-19T17:00');
 assert.equal((await send('vendora','submit',{i:0,evidence})).project.zones[0].jobs[0].history[0].late,true);
 setClock('2026-12-20T09:00');
 assert.match((await send('vendorb','start',{i:1})).message,/inspector/);
 await send('inspector','verify',{i:0,rev:1,checks:true,value:11});
 setClock('2026-12-20T17:00');
 assert.match((await send('vendorb','start',{i:1})).message,/closed/);
 const revised=[null,{...liveZone.jobs[1],end:'18:00'},liveZone.jobs[2]];
 await send('admin','dates',{windows:revised},400);
 await send('admin','dates',{windows:revised,reason:'Delayed site handover'});
 assert.match((await send('vendorb','start',{i:1})).message,/exclusive access/);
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
const makeWork=(i,vendorId)=>({vendorId,name:'Activity '+i,needs:[],spec:'Verify measurement',minimum:125,metric:'Installed length',unit:'m',startDate:new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),endDate:new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),start:'08:00',end:'17:00'});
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
const verified4=await send('inspector','verify',{i:3,rev:1,checks:true,value:130});
assert.match(verified4.project.zones[0].jobs[3].history[0].reason,/130 m/);
assert.equal((await send('citizen','read',{version:0})).project.vendors.length,0);
await send('citizen','report',{i:3,reason:'Inspect'});
assert.match((await send('finance','settle',{i:3})).message,/hold/);
await send('inspector','resolve',{n:0,finding:'Cleared'});
await send('finance','settle',{i:3});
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
await send('vendora','start',{i:0});
await send('vendora','submit',{i:0,evidence});
publicArgs.rev=1;
await send('inspector','verify',{i:0,rev:1,value:10,checks:true,approvedPublic:true});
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
assert.equal((await readAs('finance'))[0].reason,undefined);
assert.equal((await readAs('admin'))[0].photo,undefined);
assert.equal((await readAs('citizen')).length,0);
assert.equal((await visit('publicView')).zones[0].reports,undefined);
assert.equal((await send('inspector','photo',{image:qrReport.photo})).content,issue.photo);
await send('vendora','photo',{image:qrReport.photo},403);
await send('admin','triage',{n:0},403);
await send('inspector','triage',{n:0});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).hold);
assert.equal((await send('finance','settle',{i:0})).project.zones[0].jobs[0].paid,false);
await send('inspector','fix',{n:0,finding:'Repair west side.'});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).ordered);
await send('vendora','submit',{i:0,evidence:{...evidence,sharePublic:true}});
await visit('publicPhotos',{},409);
publicArgs.rev=2;
await visit('publicPhotos',{},403);
await send('inspector','verify',{i:0,rev:2,value:10,checks:true,approvedPublic:true});
assert.ok((await visit('publicTrack',{ticket:receipt.ticket})).closed);
const pair=await visit('publicPhotos');
assert.deepEqual(pair.images,[evidence.images[0],evidence.images[2]]);
assert.ok((await send('finance','settle',{i:0})).project.zones[0].jobs[0].paid);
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
