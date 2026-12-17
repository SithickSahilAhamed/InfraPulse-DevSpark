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
